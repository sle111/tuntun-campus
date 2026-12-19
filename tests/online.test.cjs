'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {setTimeout:delay}=require('node:timers/promises')
const {queued,create}=require('../app/online.cjs')
const {gate}=require('../app/lan11.cjs')
test('在线模式缺少有效配置时拒绝启动，不降级',()=>{
 const k='TUNT_AGENT_URL',prev=process.env[k]
 try{
  process.env[k]=''
  assert.throws(()=>create(),{statusCode:503})
 }finally{if(prev===undefined)delete process.env[k];else process.env[k]=prev}
})
test('同机多服务共用单并发，失败释放排队，返回值可按席位区分',async()=>{
 let running=0,peak=0
 const fake={status:()=>({configured:true}),run:async({n})=>{
  peak=Math.max(peak,++running)
  await delay(8)
  running--
  if(n===2)throw Error('test failure')
  return {n}
 }}
 const a=queued(fake,'demo'),b=queued(fake,'demo')
 const out=await Promise.allSettled([1,2,3,4].map(n=>(n===4?b:a).run({kind:'ping',n})))
 assert.equal(peak,1)
 assert.equal(out[1].reason.message,'test failure')
 const ok=out.filter(r=>r.status==='fulfilled').map(r=>r.value)
 assert.deepEqual(ok.map(v=>v.n),[1,3,4])
 assert.equal(new Set(ok.map(v=>v.ref)).size,3)
 assert.deepEqual(a.status(),{configured:true,online:true,model:'demo'})
})
test('评委入口拦截未入场请求，六个入口按题跳转，凭证不跨场次',async()=>{
 const open=gate('123456',true),next=gate('123456',true)
 const check=async(handler,url,cookie='',pin='')=>{
  const req={method:pin?'POST':'GET',headers:{cookie},url,socket:{remoteAddress:'127.0.0.1'},async *[Symbol.asyncIterator](){yield 'pin='+pin}}
  const res={writeHead(code,h){this.code=code;this.h=h},end(){}}
  res.allowed=await handler(req,res)
  return res
 }
 assert.equal((await check(open,'/api/agent')).code,403)
 assert.equal((await check(open,'/','','111111')).allowed,false)
 for(const [i,page] of ['post','privacy','points','reviews','spring-lab','diary'].entries()){
  const r=await check(open,'/enter/'+(11+i),'','123456')
  assert.equal(r.code,303)
  assert.equal(r.h.Location,'/#'+page)
  const set=r.h['Set-Cookie']
  assert.match(set,/HttpOnly; Path=\/; SameSite=Strict; Secure/)
  assert.equal((await check(open,'/api/agent',set.split(';')[0])).allowed,true)
  assert.equal((await check(next,'/api/agent',set.split(';')[0])).code,403)
 }
})
