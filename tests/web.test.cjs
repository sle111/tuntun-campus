'use strict'
const assert=require('node:assert/strict')
const {test,after}=require('node:test')
process.env.PORT='0'
process.env.HOST='127.0.0.1'
const server=require('../app/public.cjs')
const online=new Promise(resolve=>server.once('listening',()=>resolve('http://127.0.0.1:'+server.address().port)))
after(()=>server.close())
test('主页、验收入口、六题、字体与角色素材全部可加载',async()=>{
 const host=await online
 for(const path of ['/','/review','/11','/12','/13','/14','/15','/15/match.html','/16','/room','/live','/ledger','/invite']){
  const page=await fetch(host+path)
  assert.equal(page.status,200,path)
  const html=await page.text()
  for(const m of html.matchAll(/(?:script[^>]+src|link[^>]+href)="([^"]+)"/g)){
   const url=new URL(m[1],page.url)
   assert.equal(url.origin,host)
   const file=await fetch(url,{method:'HEAD'})
   assert.equal(file.status,200,url.pathname)
  }
 }
 assert.equal((await fetch(host+'/sans.woff2',{method:'HEAD'})).status,200)
})
test('席位只能访问本房间的功能，演示版不接模型',async()=>{
 const host=await online
 const call=(path,token,data)=>fetch(host+'/api/'+path,{method:data?'POST':'GET',headers:{'X-Role':token||'',Origin:host,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined})
 const hostSeat=await (await call('create','',{})).json()
 const guest=await (await call('claim','',{invite:hostSeat.invites[0]})).json()
 assert.equal(guest.role,1)
 assert.equal((await call('claim','',{invite:hostSeat.invites[0]})).status,400)
 assert.equal((await call('hub',guest.token)).status,403)
 assert.equal((await call('reset',guest.token,{})).status,403)
 assert.equal((await call('hub',hostSeat.token)).status,200)
 assert.deepEqual((await (await call('room',hostSeat.token)).json()).online,[true,true,false])
 assert.equal((await call('state')).status,401)
 assert.equal((await call('ai',hostSeat.token,{})).status,503)
 for(const path of ['/server.cjs','/12/kimi.cjs','/public.cjs','/.env','/16/README.md'])
  assert.equal((await fetch(host+path)).status,404)
})

