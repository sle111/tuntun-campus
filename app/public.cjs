'use strict'
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const folder=__dirname
const mime={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'text/javascript; charset=utf-8',woff2:'font/woff2',png:'image/png'}
const pages={'/':'home.html','/review':'review.html','/11':'index.html','/room':'room.html','/ledger':'hub.html','/live':'meal.html','/invite':'room.html'}
const assets=new Set('home.js home.css base.css duo.css duo.js art.js sans.woff2 qrcode.js common.js common.css room.js live.js hub.js meal.js'.split(' '))
const compressed=new Map(),rates=new Map()
const quota=(key,max)=>{
 const now=Date.now()
 let r=rates.get(key)
 if(!r||r.until<now){r={count:0,until:now+60000};rates.set(key,r)}
 return ++r.count<=max
}
setInterval(()=>{for(const [k,r] of rates)if(r.until<Date.now())rates.delete(k)},60000).unref()
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'")
 const send=(code,obj,type='application/json; charset=utf-8')=>{
  res.writeHead(code,{'Content-Type':type})
  res.end(Buffer.isBuffer(obj)?obj:JSON.stringify(obj))
 }
 const fail=(code,error)=>send(code,{error})
 try {
  const url=req.url.split('?')[0],method=req.method
  if(url==='/healthz')return send(200,{ok:true})
  if(url==='/favicon.ico')return send(204,null)
  if(!url.startsWith('/api/')){
   if(!['GET','HEAD'].includes(method))return fail(405,'请求方式错误')
   if(/^\/1[2-6]$/.test(url)){res.writeHead(302,{Location:url+'/'});return res.end()}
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
   const tag='"'+stat.size+'-'+Math.floor(stat.mtimeMs)+'-3"'
   if(ext!=='html'){
    res.setHeader('ETag',tag)
    res.setHeader('Cache-Control',/woff2|art\.js/.test(file)?'public,max-age=86400':'no-cache')
    if(req.headers['if-none-match']===tag){res.writeHead(304);return res.end()}
   }
   const gz=ext!=='woff2'&&/\bgzip\b/.test(req.headers['accept-encoding']||'')
   res.setHeader('Vary','Accept-Encoding')
   if(gz)res.setHeader('Content-Encoding','gzip')
   if(gz&&compressed.get(file)?.tag===tag)return send(200,compressed.get(file).data,type)
   let data=await fs.promises.readFile(full)
   if(ext==='html'&&!['home.html','room.html','review.html'].includes(file)){
    let page=data.toString().replace(/src="(?:13\/)?art.js"/g,'src="/art.js"').replace('<title>','<link rel="stylesheet" href="/common.css"><script src="/common.js"></script><title>')
    if(file==='meal.html')page=page.replace('<script defer src="meal.js">','<script src="/14/engine.js"></script><script defer src="/live.js"></script><script defer src="meal.js">')
    data=Buffer.from(page)
   }
   if(gz){data=zlib.gzipSync(data,{level:3});compressed.set(file,{tag,data})}
   return send(200,data,type)
  }
  if(url==='/api/ai-status')return send(200,{enabled:false})
  if(url==='/api/ai')return fail(503,'体验版已关闭模型调用，请使用本地功能')
  if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'请从本站打开')
  const ip=(process.env.TRUST_PROXY==='1'?String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim():'')||req.socket.remoteAddress||'unknown'
  const post=method==='POST'
  let data={}
  if(post){
   if(!req.headers.origin||!['http://'+req.headers.host,'https://'+req.headers.host].includes(req.headers.origin)||!/^application\/json\b/.test(req.headers['content-type']||''))return fail(403,'请从本站打开')
   if(!quota('actions:'+ip,420))return fail(429,'请稍后再试')
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>8192)return fail(413,'内容过长')}
   data=JSON.parse(body)
   if(!data||Array.isArray(data)||typeof data!=='object')return fail(400,'数据格式错误')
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
  const {engine,role,online,invites}=r
  if(url==='/api/room'&&method==='GET')return send(200,{role,online,invites})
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
server.listen(Number(process.env.PORT||8431),process.env.HOST||'127.0.0.1',()=>console.log('豚豚校园互助 http://127.0.0.1:'+server.address().port))

