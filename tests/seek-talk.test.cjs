'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const square=require('../app/square.js'),relay=require('../app/relay.cjs')
process.env.TUNT_ONLINE='1'
function setup(extra={},seed=false){
 const db=square.create()
 const token=n=>String(n).repeat(32)
 const act=(n,op='list',fields={})=>square.run(db,token(n),{op,...fields})
 const balance=act(1).balance
 act(2,'settings',{enabled:true,min:1,maxDaily:5,building:3,distance:6,start:0,end:24})
 act(3)
 const id=seed?act(2).orders.find(x=>x.seed&&x.kind==='meal'&&x.fee>=1).id:
   act(1,'publish',{food:'牛肉面',kind:'meal',canteen:'东区食堂',time:'12:30',place:'3号楼南门',fee:5,dorm:'3号楼',building:true,agree:true,...extra}).createdId
 const order=(n=2)=>act(n).orders.find(o=>o.id===id)
 if(seed)db.orders.find(o=>o.id===id).created-=86400000
 act(2,'seekTalk',{id,rev:order().rev,talkPolicy:{target:7}})
 const vote=(n,choice,key=order().talk.key)=>act(n,'talkVote',{id,key,choice,agree:choice==='yes'})
 const calls=[]
 const bot=relay.create({run:async input=>{calls.push(input);return {text:'测试回复'+calls.length}}},(d,k,v)=>(d.messages??={})[k]=v)
 const reply=(n=2,agent=bot,event=order().talk.pending)=>agent.turn(db,token(n),{id,event})
 const finish=async()=>{await reply();assert.ok(!order().talk.ready);await reply();assert.ok(order().talk.ready);assert.ok(!order().talk.pending)}
 return {db,act,id,order,vote,reply,finish,calls,balance}
}
test('找单后逐句协商，第三方不可见，双确认才成交',async()=>{
 const {db,act,order,vote,reply,finish,calls,balance}=setup()
 assert.equal(order(3),undefined)
 await assert.rejects(reply(3))
 assert.throws(()=>vote(2,'yes'))
 assert.throws(()=>act(2,'offer',{id:order().id,rev:order().rev,agree:true}))
 await finish()
 assert.deepEqual(calls.map(x=>x.role),['helper','owner'])
 assert.ok(calls[1].events.join('').includes('测试回复1'))
 assert.deepEqual(order().events.filter(e=>['BID','DRAFT'].includes(e.type)).map(e=>e.type),['BID','BID'])
 assert.equal(order().talk.terms.fee,6)
 vote(2,'yes')
 assert.throws(()=>vote(2,'yes'))
 assert.equal(order().stage,'open')
 assert.equal(act(1).balance,balance-5)
 vote(1,'yes')
 assert.equal(order().stage,'accepted')
 assert.equal(act(1).balance,balance-6)
 assert.ok(square.audit(db).ok)
})
test('更换草案后撤销旧确认，无法越过新一轮对话',async()=>{
 const {finish,order,vote}=setup()
 await finish()
 const old=order().talk
 vote(2,'yes')
 vote(1,'again')
 assert.notEqual(order().talk.key,old.key)
 assert.deepEqual(order().talk.yes,[])
 assert.throws(()=>vote(1,'yes',old.key))
 await finish()
 assert.notDeepEqual(order().talk.terms,old.terms)
 assert.equal(order().talk.canContinue,false)
 assert.throws(()=>vote(2,'again'))
 vote(1,'yes')
 assert.equal(order().stage,'open')
 vote(2,'yes')
 assert.equal(order().stage,'accepted')
})
test('取件保留取件点，接单方放弃后保留公共单和冻结款',async()=>{
 const {act,order,vote,finish,balance,db}=setup({kind:'errand',food:'取快递',pickup:'东区驿站'})
 await finish()
 assert.equal(order().talk.terms.pickup,'东区驿站')
 vote(2,'no')
 assert.equal(order(3).stage,'open')
 assert.equal(order(1).talk,undefined)
 assert.equal(act(1).balance,balance-5)
 assert.ok(square.audit(db).ok)
})
test('模型断线停在原句，双端同时重试只生成一条',async()=>{
 const {order,reply,vote,calls}=setup()
 const first=order().talk.pending
 await assert.rejects(reply(2,relay.create({run:async()=>{throw Error('断线')}})),/断线/)
 assert.equal(order().talk.pending,first)
 assert.throws(()=>vote(1,'yes'))
 await Promise.all([reply(1),reply(2,undefined,first)])
 assert.equal(calls.length,1)
 assert.notEqual(order().talk.pending,first)
 assert.equal(order().talk.ready,false)
})
test('旧示例仍可逐句谈妥，需本人最终确认',async()=>{
 const {order,vote,finish}=setup({},true)
 await finish()
 assert.equal(order().talk.terms.fee,order().fee)
 assert.equal(order().stage,'open')
 vote(2,'yes')
 assert.equal(order().stage,'accepted')
})

test('公开单一轮后发单方换人，旧报价失效，不重复冻结',async()=>{
 const {id,order,vote,finish,act,balance,db}=setup()
 await finish()
 const old=order().talk
 vote(2,'yes')
 vote(1,'next')
 assert.equal(order(1).stage,'open')
 assert.ok(order(1).refused.includes(old.peer))
 assert.equal(act(1).balance,balance-5)
 assert.throws(()=>act(2,'seekTalk',{id,rev:order().rev}))
 act(3,'settings',{enabled:true,min:1,maxDaily:5,building:3,distance:6,start:0,end:24})
 act(3,'seekTalk',{id,rev:order(3).rev})
 assert.notEqual(order(3).talk.key,old.key)
 assert.deepEqual(order(3).talk.yes,[])
 assert.throws(()=>vote(1,'yes',old.key))
 assert.ok(square.audit(db).ok)
})
test('协商中偏好已不兼容，自动结束，不展示确认按钮',async()=>{
 const {order,reply,act}=setup()
 await reply()
 act(2,'list',{talkPolicy:{delay:60}})
 await reply()
 assert.equal(order(1).talk,undefined)
 assert.equal(order(1).stage,'open')
 assert.equal(order(1).refused.length,1)
})

test('旧服务提前显示方案时只补当前轮缺失的回复，不改订单或冻结款',async()=>{
 for(const done of [0,1,2]){
  const {id,db,order,act,vote,reply,calls,balance}=setup()
  const o=db.orders.find(r=>r.id===id)
  const t=o.talk
  t.live=false
  delete t.pending
  o.negotiation.next=Date.now()-8000
  order()
  assert.ok(t.ready)
  delete t.live;delete t.canContinue
  const bids=o.events.filter(e=>e.type==='BID')
  assert.equal(bids.length,2)
  for(const e of bids)delete e.payload.key
  for(const e of bids.slice(0,done))(db.messages??={})[id+':'+e.id]='已核对回复'
  const prev=t.key
  for(let i=done;i<2;i++){
   const active=order()
   assert.equal(active.talk.ready,false)
   assert.equal(active.talk.pending,bids[i].id)
   assert.equal(active.events.filter(e=>e.type==='BID').length,i+1)
   assert.throws(()=>vote(1,'yes'))
   await reply()
  }
  const final=order()
  assert.equal(final.talk.key,prev)
  assert.equal(final.talk.ready,true)
  assert.equal(final.events.filter(e=>e.agentText).length,2)
  assert.equal(calls.length,2-done)
  assert.equal(act(1).balance,balance-5)
  assert.ok(square.audit(db).ok)
 }
})
