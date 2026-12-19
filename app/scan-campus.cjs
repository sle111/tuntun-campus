'use strict'
const http=require('node:http'), path=require('node:path'), fs=require('node:fs')
const {randomInt,createHash,randomBytes}=require('node:crypto')
const {once}=require('node:events'),{spawn}=require('node:child_process')
const {setTimeout:pause}=require('node:timers/promises')
const sameWifi=process.argv.includes('--wifi')
// Rehearse the full project on a separate board without replacing the judges' active QR.
const rehearsal16=process.argv.includes('--rehearsal16')&&!sameWifi
if(rehearsal16)process.env.TUNT_DATA_DIR=path.join(__dirname,'../data/rehearsal16')
const boardPort=rehearsal16?18646:sameWifi?18637:18636
const local='http://127.0.0.1:'+boardPort
const cloudURL=/^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/
function qr(url){
 const q=require('./qrcode.js')(0,'M');q.addData(url);q.make()
 const {crc32,deflateSync}=require('node:zlib')
 function word(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
 function chunk(t,b){const d=Buffer.concat([Buffer.from(t),b]);return Buffer.concat([word(b.length),d,word(crc32(d))])}
 const n=q.getModuleCount(),unit=12,w=(n+8)*unit,raw=Buffer.alloc((w+1)*w,255)
 for(let i=0;i<w;i++)raw[i*(w+1)]=0
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))for(let i=0;i<unit;i++){
  const start=((y+4)*unit+i)*(w+1)+1+(x+4)*unit;raw.fill(0,start,start+unit)
 }
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',Buffer.concat([word(w),word(w),Buffer.from([8,0,0,0,0])])),chunk('IDAT',deflateSync(raw)),chunk('IEND',Buffer.alloc(0))])
}
function guarded(pin,marker,ip){
 // Only this child process serves the temporary public demonstration.
 process.env.PORT='0';process.env.HOST=ip||'127.0.0.1';process.env.TRUST_PROXY=ip?'0':'1'
 process.env.TUNT_SCENE=ip?'wifi':'public';process.env.TUNT_ONLINE='1';delete process.env.SAIG_LOCAL_RULES
 delete process.env.TUNT_REVIEW_KEY
 const lan=require('./lan11.cjs'),unlock=lan.gate(pin,!ip)
 lan.check=async(req,res)=>{
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  res.setHeader('Cache-Control','no-store')
  const url=req.url.split('?')[0]
  if(url==='/'&&req.method==='GET'){req.url='/';res.setHeader('X-Tunt-Campus',marker)}
  if(['/room','/review','/invite'].includes(url)||url==='/desk.html'||url==='/desk.js'||req.headers['x-campus-desk']!==undefined||
   url.startsWith('/api/')&&!['/api/square','/api/agent/status','/api/agent','/api/turn'].includes(url)){
   res.writeHead(403);res.end();return false
  }
  return unlock(req,res)
 }

 return require('./public.cjs')
}
function display(url,pin,topic=''){
 const list=['完整演示','11 带饭','12 授权','13 担保','14 互评','15 匹配','16 日记']
 const menu='<nav style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;padding:12px 0">'+list.map((v,i)=>'<a style="color:#215442" href="/'+(i?'?topic='+(10+i):'')+'">'+v+'</a>').join('')+'</nav>'
 const route=topic?'/enter/'+topic:'/'
 const src=topic?'/code-'+topic+'.png':'/code.png'
 return '<!doctype html><html lang="zh"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/theme.css"><script src="/theme.js"></script><title>豚豚校园 · 扫码体验</title><style>*{box-sizing:border-box}body{margin:0;background:#f8f6eb;text-align:center;color:#234d3b;font:16px/1.45 system-ui}main{max-width:450px;margin:4vh auto;padding:24px 20px;background:white;border:1px solid #ede6d7;border-radius:30px}h1{margin:6px 0 0;font-size:26px}img{width:min(72vw,38vh,320px);display:block;margin:auto}strong{letter-spacing:5px;font-size:28px;padding-left:12px}p{margin:5px 0 16px}small,a{color:#206d55;overflow-wrap:anywhere}a{display:block;padding:8px}a.go{background:#197553;color:white;text-decoration:none;border-radius:16px;margin:0 auto;width:80%;padding:12px}footer{margin:16px;color:#786e60;font-size:14px}html[data-theme=dark] body{background:#10201c;color:#edf5ea}html[data-theme=dark] main,html[data-theme=dark] input{background:#20332c;color:#edf5ea}html[data-theme=dark] a:not(.go),html[data-theme=dark] small,html[data-theme=dark] footer{color:#aae5c7!important}</style><main><select data-mode aria-label="外观模式"><option value="auto">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select><br><small>校园互助　·　11–16 号</small><h1>豚豚校园 · '+list[topic?Number(topic)-10:0]+'</h1>'+menu+'<img src="'+src+'" alt="扫码进入同一场演示"><p>入场码<strong>'+pin+'</strong></p><a class="go" href="'+url+route+'" target="_blank" rel="noopener">我也进入</a><a href="'+src+'" download="豚豚校园-'+(topic||'总项目')+'.png">保存二维码</a><small>'+url+route+'</small></main><footer>'+(sameWifi?'请连接同一可信热点 · ':'公网扫码 · ')+'已验证在线模型 · 请只输入虚构数据</footer></html>'
}
function openBrowser(){
 if(process.argv.includes('--no-open'))return
 const win=process.platform==='win32'
 const c=spawn(win?'rundll32.exe':'xdg-open',win?['url.dll,FileProtocolHandler',local]:[local],{detached:true,windowsHide:true,stdio:'ignore'})
 c.on('error',()=>console.log('请手动打开 '+local));c.unref()
}
async function edgeRoute(){
 if(process.platform!=='win32')return []
 const ip=Object.entries(require('node:os').networkInterfaces()).filter(([name])=>!/tun|clash|virtual|loopback|vEthernet|vmware|vpn|wsl/i.test(name))
   .flatMap(([,v])=>v).find(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address
 if(!ip)return []
 try{
  const domain='region1.v2.argotunnel.com'
  const {address}=await require('node:dns').promises.lookup(domain,{family:4})
  if(!/^28\.|^198\.1[89]\./.test(address))return []
  const r=await fetch('https://dns.google/resolve?name='+domain+'&type=A',{signal:AbortSignal.timeout(5000)})
  const ips=(await r.json()).Answer.filter(x=>x.type===1&&x.name.replace(/\.$/,'')===domain&&/^198\.41\.(192|200)\.\d{1,3}$/.test(x.data))
  if(ips.length)return ['--edge-ip-version','4','--edge-bind-address',ip,...ips.slice(0,3).flatMap(x=>['--edge',x.data+':7844'])]
 }catch{}
 // Last resolved region1.v2.argotunnel.com edge addresses. Keep cloudflared TLS validation.
 return ['--edge-ip-version','4','--edge-bind-address',ip,...['198.41.192.7','198.41.192.67','198.41.192.167'].flatMap(x=>['--edge',x+':7844'])]
}
async function main(){
 if(process.argv.includes('--stop')){
  const r=await fetch(local+'/stop',{method:'POST',headers:{'X-Stop-11':'yes'},signal:AbortSignal.timeout(2000)})
  if(!r.ok)throw Error('没有运行中的 总项目扫码入口')
  console.log('已停止11–16 号扫码演示');return
 }
 try{
  const check=await fetch(local+'/id',{signal:AbortSignal.timeout(1200)})
  if(await check.text()==='tuntun-campus-sqlite-2'){console.log('扫码页正在运行 '+local);openBrowser();return}
 }catch{}
 const probe=require('./online.cjs').create()
 await probe.run({kind:'ping'})
 console.log('真实模型已响应',probe.status().model)
 const win=process.platform==='win32',exe=win?path.resolve(__dirname,'../..','05-公网演示','cloudflared.exe'):'cloudflared'
 if(!sameWifi&&win&&(!fs.existsSync(exe)||createHash('sha256').update(fs.readFileSync(exe)).digest('hex')!=='6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'))throw Error('请在原比赛目录内启动，未找到已核验的 cloudflared.exe')
 const pin=String(randomInt(100000,1000000)),marker=randomBytes(10).toString('hex')
 let base='',png,cf,ready=false
 const board=http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'")
  if(req.headers.host!=='127.0.0.1:'+boardPort){res.writeHead(403);return res.end()}
  if(req.url==='/theme.css'||req.url==='/theme.js'){
   res.setHeader('Content-Type',req.url.endsWith('js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8')
   return res.end(fs.readFileSync(path.join(__dirname,req.url.slice(1))))
  }
  if(req.url==='/id')return res.end('tuntun-campus-sqlite-2')
  if(req.url==='/stop'&&req.method==='POST'&&req.headers['x-stop-11']==='yes'&&!req.headers.origin){
    res.end('ok');setTimeout(()=>process.exit(0),200);return
  }
  if(req.url==='/code.png'&&ready){res.setHeader('Content-Type','image/png');return res.end(png)}
  const image=/^\/code-(1[1-6])\.png$/.exec(req.url)?.[1]
  if(image&&ready){res.setHeader('Content-Type','image/png');return res.end(qr(base+'/enter/'+image))}
  const topic=/^\/\?topic=(1[1-6])$/.exec(req.url)?.[1]
  if(req.url!=='/'&&!topic){res.writeHead(404);return res.end()}
  res.setHeader('Content-Type','text/html; charset=utf-8')
  res.end(ready?display(base,pin,topic):'<meta http-equiv="refresh" content="3">正在检查 总项目公网连接…')
 })
 board.listen(boardPort,'127.0.0.1');await once(board,'listening')
 if(rehearsal16)setTimeout(()=>process.exit(0),48*3600000).unref()
 if(sameWifi){
   const ip=Object.entries(require('node:os').networkInterfaces()).filter(([name])=>!/tun|clash|virtual|loopback|vEthernet|vmware|vpn|wsl/i.test(name))
     .flatMap(([,v])=>v).find(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address
   if(!ip)throw Error('请先连接可信热点')
   const service=guarded(pin,marker,ip);await once(service,'listening')
   base='http://'+ip+':'+service.address().port
   png=qr(base+'/');ready=true
   console.log('同网扫码已启动，请连接同一可信热点。电脑展示页 '+local)
   openBrowser();return
 }
 const app=guarded(pin,marker);await once(app,'listening')
 const addr='http://127.0.0.1:'+app.address().port
 const edge=await edgeRoute();console.log('专用网络路由',edge.length>0)
 cf=spawn(exe,['tunnel',...edge,'--no-autoupdate','--protocol','http2','--metrics','127.0.0.1:0','--url',addr],{windowsHide:true,stdio:['ignore','pipe','pipe']})
 cf.on('error',()=>{console.error('无法运行 cloudflared');process.exit(1)})
 cf.on('exit',()=>{if(!ready)console.error(buf.slice(-620).replace(/https:\/\/[^\s]+/g,'[URL]'));console.log('总项目公网连接已结束');process.exit(ready?0:1)})
 process.on('exit',()=>{if(!cf.killed)cf.kill()})
 process.on('SIGINT',()=>process.exit(0))
 process.on('SIGTERM',()=>process.exit(0))
 let buf=''
 function read(c){if(/Registered tunnel connection/.test(c))console.log('临时隧道已连接');if(/ ERR /.test(c))console.log('隧道状态',String(c).match(/(?:TLS handshake timeout|connection refused|lookup|timed out|connection reset|no such host|i\/o timeout|context deadline exceeded|certificate|failed to dial)/i)?.[0]||String(c).replace(/https?:\/\/\S+|[a-zA-Z0-9_\-]{16,}/g,'…').slice(0,130));buf=(buf+c).slice(-8192);if(!base)base=buf.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0]||''}
 cf.stderr.on('data',read);cf.stdout.on('data',read)
 console.log('正在为 总项目申请独立临时地址…')
 for(let i=0;i<80&&!base;i++)await pause(1000)
 if(!cloudURL.test(base))throw Error('未获取到临时地址')
 for(let i=0;i<15;i++){
  try{
   const r=await fetch(base+'/',{redirect:'error',signal:AbortSignal.timeout(4500)})
   if(i%4===0)console.log('公网探测',r.status)
   if(r.ok&&r.headers.get('x-tunt-campus')===marker&&(await r.text()).includes('入场码')){
    png=qr(base+'/')
    try{
     const out=path.resolve(__dirname,rehearsal16?'../../04-验收资料/16-协商日记合并/扫码':'../../04-验收资料/总项目扫码')
     fs.mkdirSync(out,{recursive:true})
     fs.writeFileSync(path.join(out,'11-16-豚豚校园.png'),png)
     const old=path.join(out,rehearsal16?'入口':'../公网体验')
     const labels=['00-完整项目','11-豚豚带饭','12-主人授权','13-担保结算','14-互评信用','15-需求匹配','16-豚豚日记']
     fs.mkdirSync(old,{recursive:true})
     labels.forEach((name,i)=>fs.writeFileSync(path.join(old,name+'.png'),i?qr(base+'/enter/'+(10+i)):png))
     fs.writeFileSync(path.join(old,'体验地址.txt'),labels.map((name,i)=>name+'  '+base+(i?'/enter/'+(10+i):'/')).join('\n'))
    }catch{console.log('可在电脑展示页保存本次二维码')}
    ready=true;break
   }
  }catch(e){if(i%4===0)console.log('探测异常',e.cause?.code||e.name)}
  await pause(1800)
 }
 if(!ready)throw Error('未能验证公网入口，已停止本次连接')
 console.log('已验证11–16 号入口。仅在电脑上打开 '+local+' 查看二维码和入场码。保持电脑联网，按 Ctrl+C 停止。')
 openBrowser()
}
module.exports={guarded,qr,display,main}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exit(1)})

