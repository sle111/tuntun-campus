'use strict'
const MealSquare=require('./square.js'),squareDB=MealSquare.create(process.env.TUNT_REVIEW_KEY?{reviewKey:process.env.TUNT_REVIEW_KEY}:{})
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
const agentService=online?require('./online.cjs').create():require('./agent.cjs'),relay=require('./relay.cjs').create(agentService)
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
function dbFor(req){
 const id=req.headers['x-campus-desk']
 if(!id)return squareDB
 if(!/^[a-f0-9]{32}$/.test(id))throw Error('无效演示席')
 const now=Date.now()
 for(const [k,v] of desks)if(now-v.touched>2*3600000)desks.delete(k)
 if(!desks.has(id)){
   if(desks.size>=30)throw Error('演示席已满')
   desks.set(id,{data:MealSquare.create({reviewKey:process.env.TUNT_REVIEW_KEY||''})})
 }
 const room=desks.get(id);room.touched=now
 return room.data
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
  const access=require('./lan11.cjs').check
  if(access&&!(await access(req,res)))return
  const url=req.url.split('?')[0],method=req.method
  if(url==='/healthz')return send(200,{ok:true,meal11:true,spring:true,edition:'spring-campus16'+edition.id,revision:'campus-preview-3',online})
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
   const tag='"'+stat.size+'-'+Math.floor(stat.mtimeMs)+((online?'-online-5':'-local-4')+(exam15?'-exam':''))+'"'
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
   if(online&&file==='seats.js')data=Buffer.from('window.tuntOnline=true;\n'+data.toString())
   if(exam15&&file==='seats.js')data=Buffer.from('window.exam15=true;\n'+data.toString())
   if(ext==='html'&&!['home.html','room.html','review.html','desk.html'].includes(file)){
    let page=data.toString().replace(/src="(?:13\/)?art.js"/g,'src="/art.js"').replace('<title>','<link rel="stylesheet" href="/common.css"><script src="/common.js"></script><title>')
    if(file==='meal.html')page=page.replace('<script defer src="meal.js">','<script src="/14/engine.js"></script><script defer src="/live.js"></script><script defer src="meal.js">')
    data=Buffer.from(page)
   }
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

   if(online&&post&&(url==='/api/agent'||url==='/api/turn')){
    if(!quota('online:'+ip,70))return fail(429,'请求过于频繁，请稍后重试')
    if(url==='/api/agent'&&!['parse','ping','pick','diary'].includes(data.kind))return fail(400,'请从订单进入协商')
   }
   if(url==='/api/turn'&&post){
   try{return send(200,await relay.turn(dbFor(req),req.headers['x-meal-seat'],data))}
   catch(e){return fail(e.statusCode||400,e.name==='AgentError'?e.message:'无法读取协商')}
  }
  if(url==='/api/agent'&&post){
   if(!quota('agent:'+ip,35))return fail(429,'请稍后再试')
   try{return send(200,await agentService.run(data))}
   catch(e){return fail(e.statusCode||503,e.name==='AgentError'?e.message:'Agent 暂未连接')}
  }
  if(url==='/api/square'&&req.method==='POST'){
    const key=req.headers['x-meal-seat']
    if(!quota('square:'+ip,data.op==='list'?2500:850))return fail(429,'请稍后重试')
    try{
     const db=dbFor(req)
     const fresh=exam15&&data.op==='list'&&!Object.values(db.seats).some(s=>s.key===key)
     if(fresh)MealSquare.run(db,key,{op:'settings',start:0,end:24,min:1,maxDaily:15,building:3,enabled:true,distance:6,interest:'带饭',willing:90})
     const result=MealSquare.run(db,key,data)
     if(exam15&&!db.orders.some(o=>!o.seed))result.preflight=MealSquare.preflight(db)
     if(data.op==='list')require('./meet-campus.cjs').attach(db,result,data)
     relay.register(db,result,data.voice)
     return send(200,relay.person(db,result))
    }
    catch(err){return send(400,{error:err.constructor===Error?err.message:'请求未完成，请重试'})}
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
 MealSquare.expire(squareDB,now)
 for(const [id,r] of desks){
   MealSquare.expire(r.data,now)
   if(now-r.touched>7200000)desks.delete(id)
 }
},5000).unref()
server.once('close',()=>{clearInterval(expiryTimer);clearInterval(quotaTimer)})
server.listen(Number(process.env.PORT||8431),process.env.HOST||'127.0.0.1',()=>console.log('豚豚校园互助 http://'+(process.env.HOST||'127.0.0.1')+':'+server.address().port))
