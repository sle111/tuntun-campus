'use strict'
// 只在手动启动局域网演示时启用。绑定一张私网网卡，不开放公网监听。
const {randomInt,randomBytes}=require('node:crypto')
const privateIP=s=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(s)
function gate(pin,publicRoom=false){
 const cookie='tunt_demo='+randomBytes(24).toString('hex')
 const attempts=new Map()
 return async(req,res)=>{
  const topic=/^\/enter\/(1[1-6])$/.exec(req.url)?.[1]
  const dest=topic?'/#'+['post','privacy','points','reviews','spring-lab','diary'][Number(topic)-11]:'/#home'
  if((req.headers.cookie||'').split(/;\s*/).includes(cookie)){
   if(!topic)return true
   res.writeHead(303,{Location:dest});res.end();return false
  }
  if((!topic&&req.url!=='/')||!['GET','POST'].includes(req.method)){res.writeHead(403);res.end();return false}
  let msg=publicRoom?'请向演示者获取六位入场码':'请在电脑启动窗口查看入场码'
  if(req.method==='POST'){
   const ip=publicRoom?(req.headers['cf-connecting-ip']||req.socket.remoteAddress):req.socket.remoteAddress
   let a=attempts.get(ip)
   if(!a||Date.now()>a.until){if(attempts.size>=5000)for(const [k,v] of attempts)if(Date.now()>v.until)attempts.delete(k);a={n:0,until:Date.now()+60000};attempts.set(ip,a)}
   if(a.n>=10){res.writeHead(429);res.end();return false}
   let body=''
   for await(const chunk of req){
    body+=chunk
    if(body.length>100){res.writeHead(413);res.end();return false}
   }
   if(new URLSearchParams(body).get('pin')===pin){
    res.writeHead(303,{'Set-Cookie':cookie+'; HttpOnly; Path=/; SameSite=Strict'+(publicRoom?'; Secure':''),Location:dest})
    res.end();return false
   }
   a.n++;msg='入场码不正确，请重试'
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
  res.end('<!doctype html><html lang="zh"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/theme.css"><script src="/theme.js"></script><title>豚豚互助</title><style>body{margin:12vh auto;max-width:320px;background:#fcf9f1;color:#215340;font:16px system-ui;padding:24px}input,button{width:100%;padding:14px;border-radius:14px;font-size:18px;box-sizing:border-box;border:1px solid #dadcd0}button{background:#197553;color:white;margin-top:16px}html[data-theme=dark] body{background:#10201c;color:#edf5ea}html[data-theme=dark] main,html[data-theme=dark] input{background:#20332c;color:#edf5ea}html[data-theme=dark] a:not(.go),html[data-theme=dark] small,html[data-theme=dark] footer{color:#aae5c7!important}</style><h2>豚豚互助</h2><p>'+msg+'</p><small>本场使用在线 AI。请只输入虚构任务和公共交接地点。</small><select data-mode aria-label="外观模式"><option value="auto">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select><form method="post"><input name="pin" inputmode="numeric" maxlength="6" placeholder="6 位入场码" required><button>进入</button></form></html>')
  return false
 }
}
async function start(){
 process.env.TUNT_SCENE='lan';process.env.TUNT_ONLINE='1'
 delete process.env.SAIG_LOCAL_RULES
 await require('./online.cjs').create().run({kind:'ping'})
 console.log('已实测模型连接，进入后会使用比赛额度。')
 const list=Object.entries(require('node:os').networkInterfaces()).flatMap(([name,items])=>items.filter(i=>i.family==='IPv4'&&!i.internal&&privateIP(i.address)).map(i=>({name,ip:i.address})))
 if(!list.length)throw Error('请连接个人热点或可信局域网后重试。')
 console.log('仅在可信网络中使用。请使用虚拟数据，已启用在线模型。')
 let ix=0
 if(list.length>1){
  list.forEach(({name,ip},i)=>console.log(i+1,name,ip))
  const rl=require('node:readline/promises').createInterface({input:process.stdin,output:process.stdout})
  try{ix=Number(await rl.question('输入手机可连通的网卡序号 '))-1}finally{rl.close()}
  if(!list[ix])throw Error('网卡无效')
 }
 process.env.HOST=list[ix].ip
 process.env.PORT='0'
 const pin=String(randomInt(100000,1000000))
 module.exports.check=gate(pin)
 const server=require('./public.cjs')
 server.once('listening',()=>{
  console.log('电脑和手机请打开同一地址  http://'+process.env.HOST+':'+server.address().port+'/')
  console.log('本次入场码  '+pin)
  console.log('请保持本窗口运行。关闭后入场码失效，订单保存在本机 SQLite。')
 })
 server.on('error',e=>console.error(e.message))
}
module.exports={gate,check:null}
if(require.main===module)start().catch(e=>{console.error(e.message);process.exitCode=1})

