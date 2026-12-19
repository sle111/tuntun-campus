'use strict'
// Shared preview adapter. The key is never placed in a child environment or returned to the page.
const path=require('node:path'),fs=require('node:fs'),net=require('node:net'),https=require('node:https')
const {setTimeout:sleep}=require('node:timers/promises')
const provider='https://llm.markyin.com/v1/chat/completions'
const issue=(statusCode,message)=>Object.assign(new Error(message),{name:'AgentError',statusCode})
function credentials(){
 const names=['TUNT_AGENT_URL','TUNT_AGENT_KEY','TUNT_AGENT_MODEL']
 if(names.some(k=>k in process.env))return Object.fromEntries(names.map(k=>[k,process.env[k]]))
 const file=path.resolve(__dirname,'../agent.local.env')
 if(fs.existsSync(file))return require('node:util').parseEnv(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''))
 // Only enabled by the organizer's local workstation marker, outside any submission.
 const base=[1,3,4].map(n=>path.resolve(__dirname,'../'.repeat(n+1))).find(p=>path.basename(p)==='000-豚豚当前版'&&fs.existsSync(path.join(p,'00-启用比赛模型.json')))
 if(!base||process.platform!=='win32')return {}
 const ps=path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
 const script="$env:PSModulePath=Join-Path $PSHOME 'Modules';$ErrorActionPreference='Stop';$s=(Get-Content -LiteralPath (Join-Path $env:LOCALAPPDATA 'SAIG/key.dpapi') -Raw).Trim() | ConvertTo-SecureString;[Console]::Write(([Net.NetworkCredential]::new('',$s)).Password)"
 const r=require('node:child_process').spawnSync(ps,['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,encoding:'utf8',timeout:8000})
 if(r.status!==0||!r.stdout?.trim())throw issue(503,'无法读取本机比赛凭证，请在比赛电脑上启动')
 return {TUNT_AGENT_URL:provider,TUNT_AGENT_MODEL:'deepseek-v4.1-flash-1214',TUNT_AGENT_KEY:r.stdout.trim()}
}
function saigRequest(url,options){
 if(url!==provider)return fetch(url,options)
 const payload=JSON.parse(options.body)
 payload.thinking={type:'disabled'};payload.enable_thinking=false;payload.temperature=0.2;payload.max_tokens=1600
 const ip=Object.entries(require('node:os').networkInterfaces()).filter(([name])=>!/tun|clash|virtual|loopback|vEthernet|vmware|vpn|wsl/i.test(name))
   .flatMap(([,v])=>v).find(x=>x.family==='IPv4'&&!x.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))?.address
 // Same route as the competition client. Keep TLS SNI and normal certificate validation.
 return new Promise((resolve,reject)=>{
  const q=https.request(url,{method:'POST',headers:options.headers,signal:options.signal,agent:false,
   ...(ip?{family:4,localAddress:ip,lookup:(_h,_o,cb)=>cb(null,'8.136.177.116',4)}:{})},r=>{
    if(r.statusCode!==200)r.resume()
    resolve({ok:r.statusCode===200,status:r.statusCode,body:r})
  })
  q.on('error',reject);q.end(JSON.stringify(payload))
 })
}
// The OS releases this loopback-only lock on exit, including abnormal exits.
async function lock(until){
 for(;;){
  if(Date.now()>until)throw issue(429,'模型排队超时，请稍后重试')
  const s=net.createServer(socket=>socket.destroy())
  try{
   await new Promise((ok,fail)=>s.once('error',fail).listen({host:'127.0.0.1',port:18639,exclusive:true},ok))
   return ()=>s.close()
  }catch(e){if(e.code!=='EADDRINUSE')throw issue(503,'模型队列不可用');await sleep(110)}
 }
}
function queued(adapter,model){
 let tail=Promise.resolve(),waiting=0
 const status=()=>({...adapter.status(),online:true,model})
 function run(data){
  if(waiting>=16)return Promise.reject(issue(429,'模型队列已满，请稍后再试'))
  waiting++
  const until=Date.now()+65000
  const job=tail.then(async()=>{
   const release=await lock(until)
   try{
    const out=await adapter.run(data)
    const ref=require('node:crypto').randomUUID().slice(0,8)
    console.log('[Agent]',model,data.kind,ref,'已验证响应')
    return {...out,model,ref}
   }finally{release()}
  }).finally(()=>{waiting--})
  tail=job.catch(()=>{})
  return job
 }
 return {run,status}
}
function create(){
 const env=credentials()
 const adapter=require('./agent.cjs').createAgent({env,request:saigRequest,timeout:30000})
 if(!adapter.status().configured)throw issue(503,'真实模型未配置。请在服务端配置 Agent 后再启动线上预览。')
 return queued(adapter,env.TUNT_AGENT_MODEL)
}
module.exports={queued,create}
