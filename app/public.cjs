'use strict'
const MealSquare=require('./square.js')
const storage=require('./storage.cjs'),business=require('./business.cjs')
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const folder=__dirname
const exam15=process.env.SAIG_EXAM15==='isolated'&&process.env.HOST==='127.0.0.1'
const edition=fs.existsSync(path.join(folder,'../edition.json'))?require('../edition.json'):{id:0}
const online=process.env.TUNT_ONLINE==='1'
const hosted=process.env.HOST==='0.0.0.0'||process.env.HOST==='::'
if(hosted){
 const pin=process.env.TUNT_PREVIEW_PIN
 if(!online||!/^\d{6}$/.test(pin||''))throw Error('请设置线上模型与预览入场码')
 const lan=require('./lan11.cjs'),gate=lan.gate(pin,true)
 lan.check=(req,res)=>req.url==='/healthz'||gate(req,res)
}
const adapter=online?require('./online.cjs').create():require('./agent.cjs')
const mode=exam15?'exam':hosted?'hosted':process.env.TUNT_SCENE||(online?'local':'practice')
const store=storage.open(mode,true),agentService=store.observe(adapter)
const stopDispatch15=require('./dispatch15.cjs').worker(store)
const roomNames=new WeakMap()
const restoredTurns=new WeakMap()
// A tab open before the upgrade may have cached a failed reply. When a participant
// polls, resume just the missing legacy turn once. Shared relay deduplicates both seats.
function resumeLegacy(name,token,snap){
 for(const o of snap.orders){
  const event=o.talk?.pending
  if(!event||![o.owner,o.talk.peer].includes(snap.me))continue
  const db=store.room(name),n=db.orders.find(x=>x.id===o.id)?.negotiation
  if(!n?.recover||restoredTurns.get(n)===event)continue
  restoredTurns.set(n,event)
  roomNames.set(db,name)
  relay.turn(db,storage.identity(token),{id:o.id,event}).catch(()=>console.warn('旧协商回复未通过，保留当前步骤供重试'))
 }
}
const relay=require('./relay.cjs').create(agentService,(db,key,value)=>{
 const name=roomNames.get(db)
 store.change(name,d=>{(d.messages??={})[key]=value})
})
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',woff2:'font/woff2',png:'image/png'}
const pages={'/':'home.html','/review':'review.html','/11':'index.html','/room':'room.html','/ledger':'hub.html','/live':'meal.html','/invite':'room.html'}
const assets=new Set('home.js home.css requests.css square.js requests.js base.css duo.css duo.js art.js sans.woff2 qrcode.js common.js common.css room.js live.js hub.js meal.js'.split(' '))
for(const name of 'campus.png campus-ui.js campus-ui.css timetable.js desk.html desk.js seats.js spring.js spring.css auxiliary.js auxiliary.css'.split(' '))assets.add(name)
for(const asset of ['route11.css','route11.js','parser.js','protocol11.js'])assets.add(asset)
const compressed=new Map(),rates=new Map()
const quota=(key,max)=>{
 const now=Date.now()
 let r=rates.get(key)
 if(!r||r.until<now){r={count:0,until:now+60000};rates.set(key,r)}
 return ++r.count<=max
}
const quotaTimer=setInterval(()=>{for(const [k,r] of rates)if(r.until<Date.now())rates.delete(k)},60000).unref()
const desks=new Map()
function nameFor(req){
 const id=req.headers['x-campus-desk']
 if(!id)return 'main'
 if(!/^[a-f0-9]{32}$/.test(id))throw Error('无效演示席')
 const name=storage.digest('desk:'+id)
 if(!desks.has(name)&&desks.size>=30)throw Error('演示席已满')
 desks.set(name,Date.now())
 return name
}
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(self)')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'")
 const send=(code,obj,type='application/json; charset=utf-8')=>{
  res.writeHead(code,{'Content-Type':type})
  res.end(Buffer.isBuffer(obj)?obj:JSON.stringify(obj))
 }
 const fail=(code,error)=>send(code,{error})
 try {
  if(req.url==='/theme.css'||req.url==='/theme.js'){
   return send(200,await fs.promises.readFile(path.join(folder,req.url.slice(1))),req.url.endsWith('js')?mime.js:mime.css)
  }
  const access=require('./lan11.cjs').check
  if(access&&!(await access(req,res)))return
  const url=req.url.split('?')[0],method=req.method
  // The regular preview access check above also protects the lazy artwork bundle.
  if((method==='GET'||method==='HEAD')&&['/16/poster.js','/16/card-art.js'].includes(url)){
   const file=path.join(folder,url.slice(1))
   const version=(await fs.promises.stat(file)).mtimeMs
   const gzip=/\bgzip\b/.test(req.headers['accept-encoding']||'')
   if(gzip)res.setHeader('Content-Encoding','gzip')
   res.setHeader('Vary','Accept-Encoding')
   const key=url+':diary'
   if(gzip&&compressed.get(key)?.version===version)return send(200,compressed.get(key).bytes,mime.js)
   const raw=await fs.promises.readFile(file)
   const bytes=gzip?zlib.gzipSync(raw,{level:3}):raw
   if(gzip)compressed.set(key,{version,bytes})
   return send(200,bytes,mime.js)
  }
  if(url==='/healthz')return send(200,{ok:true,meal11:true,spring:true,edition:'spring-campus16'+edition.id,revision:'campus-sqlite-v2',instance:storage.digest(path.resolve(__dirname,'..')),online,database:'SQLite'})
  if(url==='/favicon.ico')return send(204,null)
  if(!url.startsWith('/api/')){
   const redirects={'/review':'/desk.html','/room':'/desk.html','/live':'/#post','/invite':'/desk.html','/ledger':'/#points','/15/match.html':'/#spring-lab','/13/settle.html':'/#points'}
   if(Object.hasOwn(redirects,url)){res.writeHead(302,{Location:redirects[url]});return res.end()}
   if(!['GET','HEAD'].includes(method))return fail(405,'请求方式错误')
   if((req.method==='GET'||req.method==='HEAD')&&/^\/1[1-6](?:\/(?:index\.html)?)?$/.test(url)){res.writeHead(302,{Location:'/#'+'post privacy points reviews spring-lab diary'.split(' ')[url.slice(1,3)-11]});return res.end()}
   if(online&&(url==='/preview-pets.webp'||url==='/campus.png')){
    const image=path.join(folder,'preview',url==='/campus.png'?'campus.webp':'pets.webp')
    const bytes=await fs.promises.readFile(image)
    res.setHeader('Cache-Control','private,max-age=86400')
    return send(200,bytes,'image/webp')
   }
   let file=Object.hasOwn(pages,url)?pages[url]:assets.has(url.slice(1))&&url[0]==='/'?url.slice(1):''
   const m=url.match(/^\/(1[2-6])\/([a-z0-9_-]+\.(?:css|html|js|woff2))?$/i)
   if(m){
    const name=m[2]||'index.html'
    file=['sans.woff2','art.js'].includes(name)?name:m[1]+'/'+name
   }
   if(!file)return fail(404,'找不到页面')
   const ext=file.split('.').at(-1),type=mime[ext]
   if(!type)return fail(404,'找不到页面')
   const full=path.join(folder,file),stat=await fs.promises.stat(full)
   const tagPrefix=['desk.js','seats.js'].includes(file)?store.generation:''
   const tag='"'+tagPrefix+stat.size+'-'+Math.floor(stat.mtimeMs)+((online?'-online-6':'-local-5')+(exam15?'-exam':''))+'"'
   if(ext!=='html'){
    res.setHeader('ETag',tag)
    res.setHeader('Cache-Control',/woff2/.test(file)?'public,max-age=86400':'no-cache')
    if(req.headers['if-none-match']===tag){res.writeHead(304);return res.end()}
   }
   const gz=ext!=='woff2'&&/\bgzip\b/.test(req.headers['accept-encoding']||'')
   res.setHeader('Vary','Accept-Encoding')
   if(gz)res.setHeader('Content-Encoding','gzip')
   if(gz&&compressed.get(file)?.tag===tag)return send(200,compressed.get(file).data,type)
   let data=online&&file==='art.js'?Buffer.from('const sheet=new Image();sheet.src="/preview-pets.webp"'):await fs.promises.readFile(full)
   if(online&&ext==='css')data=Buffer.from(data.toString().replace(/@font-face\s*\{[^}]*sans\.woff2[^}]*\}/g,''))
   if(file==='seats.js'||file==='desk.js')data=Buffer.from('window.campusGeneration='+JSON.stringify(store.generation)+';\n'+data.toString())
   if(online&&file==='seats.js')data=Buffer.from('window.tuntOnline=true;\n'+data.toString())
   if(exam15&&file==='seats.js')data=Buffer.from('window.exam15=true;\n'+data.toString())
   if(ext==='html'&&!['home.html','room.html','review.html','desk.html'].includes(file)){
    let page=data.toString().replace(/src="(?:13\/)?art.js"/g,'src="/art.js"').replace('<title>','<link rel="stylesheet" href="/common.css"><script src="/common.js"></script><title>')
    if(file==='meal.html')page=page.replace('<script defer src="meal.js">','<script src="/14/engine.js"></script><script defer src="/live.js"></script><script defer src="meal.js">')
    data=Buffer.from(page)
   }
   const {palette}=require('./palette.cjs')
   if(ext==='css')data=Buffer.from(palette(data.toString()))
   if(ext==='html')data=Buffer.from(data.toString().replace('<title>','<link rel="stylesheet" href="/theme.css"><script src="/theme.js"></script><title>').replace(/<style>([\s\S]*?)<\/style>/g,(_,s)=>'<style>'+palette(s)+'</style>'))
   if(gz){data=zlib.gzipSync(data,{level:3});compressed.set(file,{tag,data})}
   return send(200,data,type)
  }
  if(!online&&(process.env.SAIG_LOCAL_RULES==='1'||exam15)){
   if(url==='/api/agent/status')return send(200,{configured:false})
   if(url==='/api/agent'||url==='/api/turn')return fail(503,'本次演示仅使用本地规则')
  }
  if(url==='/api/agent/status'&&method==='GET')return send(200,agentService.status())
  if(url==='/api/ai-status')return send(200,{enabled:false})
  if(url==='/api/ai')return fail(503,'体验版已关闭模型调用，请使用本地功能')
  if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'请从本站打开')
  const ip=(process.env.TRUST_PROXY==='1'?String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim():'')||req.socket.remoteAddress||'unknown'
  const post=method==='POST'
  let data={}
  if(post){
   if(!req.headers.origin||!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)||!/^application\/json\b/.test(req.headers['content-type']||''))return fail(403,'请从本站打开')
   if(url!=='/api/square'&&!quota('actions:'+ip,420))return fail(429,'请稍后再试')
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>8192)return fail(413,'内容过长')}
   data=JSON.parse(body)
   if(!data||Array.isArray(data)||typeof data!=='object')return fail(400,'数据格式错误')
  }

   if(post&&url==='/api/privacy12'&&[0,12].includes(edition.id)&&!exam15){
    if(['ask','peerAsk'].includes(data.op)&&!quota('online:'+ip,70))return fail(429,'请求过于频繁，请稍后重试')
    try{
     const key=storage.identity(req.headers['x-meal-seat'])
     if(typeof data.op==='string'&&data.op.startsWith('peer'))return send(200,await require('./peer12.cjs').peer(store,agentService,nameFor(req),key,data,online))
     const result=await require('./privacy12.cjs').handle(store,agentService,nameFor(req),key,data,online)
     return send(200,result)
    }catch(e){return e.public12?fail(e.statusCode,e.message):fail(400,'无法读取测试场次，请刷新页面')}
   }
   if(post&&url==='/api/agent'&&['privacy12','interview12'].includes(data.kind))return fail(403,'请从隐私攻防测试进入')
   if(online&&post&&(url==='/api/agent'||url==='/api/turn')){
    if(!quota('online:'+ip,70))return fail(429,'请求过于频繁，请稍后重试')
    if(url==='/api/agent'&&!['parse','ping','pick','diary','companion'].includes(data.kind))return fail(400,'请从订单进入协商')
   }
   if(url==='/api/turn'&&post){
   try{
    const name=nameFor(req),key=storage.identity(req.headers['x-meal-seat'])
    const db=store.room(name)
    if(!Object.values(db.seats).some(s=>s.key===key))return fail(403,'请先进入当前场次')
    roomNames.set(db,name)
    return send(200,await relay.turn(db,key,data))
   }
   catch(e){return fail(e.statusCode||400,e.name==='AgentError'?e.message:'无法读取协商')}
  }
  if(url==='/api/agent'&&post){
   if(!quota('agent:'+ip,35))return fail(429,'请稍后再试')
   try{
    const {journalId,...input}=data
    const r=await agentService.run(input)
    if(input.kind==='diary'&&journalId)business.saveDiary(store,nameFor(req),req.headers['x-meal-seat'],journalId,r.text)
    return send(200,r)
   }
   catch(e){return fail(e.statusCode||503,e.name==='AgentError'?e.message:'Agent 暂未连接')}
  }
  if(url==='/api/square'&&req.method==='POST'){
    if(data.generation&&data.generation!==store.generation)return fail(409,'场次已更换，请刷新页面')
    const key=req.headers['x-meal-seat']
    if(!quota('square:'+ip,data.op==='list'?2500:850))return fail(429,'请稍后重试')
    try{
     const roomName=nameFor(req)
     if(data.op==='publish'&&data.target)return fail(400,'不再支持指定接单人，请使用星标优先或发布到广场')
     const result=business.act(store,roomName,key,data,relay,exam15,!edition.id&&!exam15&&process.env.TUNT_CLASSMATES!=='0')
     if(online&&data.op==='list')resumeLegacy(roomName,key,result)
     if(online&&data.op==='list'&&['new','claimLink','change'].includes(data.appointment?.op)&&quota('online:'+ip,70)){
      require('./meet-campus.cjs').discuss(store,roomName,result,data.appointment,agentService).catch(()=>{})
     }
     return send(200,result)
    }
    catch(err){return fail(err.code?503:400,err.code?'数据写入未完成，请重试':err.message)}
   }
  const rooms=require('./rooms.cjs')
  if(url==='/api/create'&&post){
   if(!quota('create:'+ip,15))return fail(429,'请稍后再建房间')
   return send(200,{...rooms.create(),role:0})
  }
  if(url==='/api/claim'&&post){
   if(!quota('claim:'+ip,60))return fail(429,'请稍后再试')
   return send(200,rooms.claim(data.invite))
  }
  let r
  try{r=rooms.get(req.headers['x-role'])}catch{return fail(401,'房间已结束，请重新加入')}
  if(!r)return fail(401,'请先进入房间')
  const {engine,role,online:present,invites}=r
  if(url==='/api/room'&&method==='GET')return send(200,{role,online:present,invites})
  if(url==='/api/state'&&method==='GET')return send(200,engine.view(role))
  if(url==='/api/act'&&post&&data.action==='ask'&&data.target)return fail(400,'请通过星标优先派单')
  if(url==='/api/act'&&post)return send(200,engine.act(role,data))
  if(role!==0)return fail(403,'仅限发起人')
  if(url==='/api/hub'&&method==='GET')return send(200,engine.summary())
  if(url==='/api/admin'&&post)return send(200,engine.admin(data))
  if(url==='/api/reset'&&post){engine.reset();return send(200,{ok:true})}
  return fail(404,'未开放')
 }catch(e){
  if(e.code==='ENOENT')return fail(404,'找不到页面')
  return fail(400,!e.code&&e.constructor===Error&&/[\u4e00-\u9fa5]/.test(e.message)?e.message:'请求未完成，请稍后重试')
 }
})
module.exports=server
const expiryTimer=setInterval(()=>{
 const now=Date.now()
 for(const name of ['main',...desks.keys()]){
  try{store.change(name,d=>{MealSquare.expire(d,now)})}
  catch{console.warn('到期检查未完成，保留上次提交的数据')}
  if(name!=='main'&&now-desks.get(name)>7200000){desks.delete(name);store.release(name)}
 }
},5000).unref()
server.once('close',()=>{stopDispatch15();clearInterval(expiryTimer);clearInterval(quotaTimer);store.close()})
server.listen(Number(process.env.PORT||8431),process.env.HOST||'127.0.0.1',()=>console.log('豚豚校园互助 http://'+(process.env.HOST||'127.0.0.1')+':'+server.address().port))
