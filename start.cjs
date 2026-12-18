'use strict'
const {spawn}=require('node:child_process')
const url='http://127.0.0.1:8431'
function show(){
 console.log('浏览器打开 '+url)
 if(!process.argv.includes('--no-open')){
  const isWin=process.platform==='win32'
  const browser=spawn(isWin?'rundll32.exe':'xdg-open',isWin?['url.dll,FileProtocolHandler',url]:[url],{stdio:'ignore',windowsHide:true,detached:true})
  browser.on('error',()=>{});browser.unref()
 }
}
async function boot(){
 try{
 const check=await fetch(url+'/healthz',{signal:AbortSignal.timeout(1500)})
 if(check.ok&&(await check.json()).ok&&(await (await fetch(url+'/home.js')).text()).includes('tunt.profile')){show();return}
 }catch{}
 process.env.HOST='127.0.0.1';process.env.PORT='8431'
 const server=require('./app/public.cjs')
 server.once('listening',show)
 server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'8431 端口被占用，请关闭冲突的服务。':e.message);process.exitCode=1})
}
boot()
