'use strict'
const {spawn}=require('node:child_process')
const {randomBytes}=require('node:crypto')
const {existsSync,readFileSync}=require('node:fs')
const {join}=require('node:path')
const file=join(__dirname,'edition.json')
const edition=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{id:0,start:'#home'}
const useOnline=process.env.SAIG_LOCAL_RULES!=='1'
process.env.TUNT_ONLINE=useOnline?'1':'0'
process.env.TUNT_SCENE=useOnline?'local':'practice'
const initial=Number(process.env.PORT||18500+edition.id)
const version='spring-campus16'+edition.id
const requested=process.argv.includes('--desk')?'desk.html':edition.start
function show(url){
 console.log(useOnline?'在线模型 · SQLite':'本地规则排练 · SQLite · 不调用模型')
 console.log('本机浏览器  '+url+requested)
 if(!edition.id||edition.id===11)console.log('三席同屏    '+url+'desk.html')
 if(!process.argv.includes('--no-open')){
  const win=process.platform==='win32'
  const child=spawn(win?'rundll32.exe':'xdg-open',win?['url.dll,FileProtocolHandler',url+requested]:[url+requested],{stdio:'ignore',windowsHide:true,detached:true})
  child.on('error',()=>{});child.unref()
 }
}
async function boot(port=initial){
 const url='http://127.0.0.1:'+port+'/'
 try{
 const r=await fetch(url+'healthz',{signal:AbortSignal.timeout(900)})
 const running=r.ok?await r.json():null
 if(running?.edition===version&&running?.revision==='campus-sqlite-v2'&&running?.online===useOnline&&running.instance===require('./app/storage.cjs').digest(__dirname)){console.log('已复用运行中的服务，复核码在首次启动窗口中。');show(url);return}
 if(port<initial+8)return boot(port+1)
 throw Error('端口冲突')
 }catch(e){if(!e.cause&&e.name!=='TimeoutError')throw e}
 process.env.HOST='127.0.0.1';process.env.PORT=String(port)
 const custom=!!process.env.TUNT_REVIEW_KEY
 if(!custom)process.env.TUNT_REVIEW_KEY=randomBytes(6).toString('hex')
 const server=require('./app/public.cjs')
 server.once('listening',()=>{
  if(!custom&&(!edition.id||edition.id===13))console.log('本次人工复核码（仅交给复核人） '+process.env.TUNT_REVIEW_KEY)
  console.log('关闭本窗口将停止服务，订单和积分保存在本工程 data 目录的 SQLite 数据库。')
  show(url)
 })
 server.on('error',e=>{console.error(e.message);process.exitCode=1})
}
boot().catch(e=>{
 console.error(e.message)
 if(e.statusCode===503)console.error('在线模式需要服务端模型。请在项目根目录运行 npm run setup，或执行 npm run practice 检查数据库与手动流程。')
 process.exitCode=1
})

