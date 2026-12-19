'use strict'
const {create,run}=require('../app/square.js')
const test=require('node:test'),assert=require('node:assert/strict')
const meal={op:'publish',kind:'meal',auto:true,food:'牛肉面',canteen:'东区食堂',place:'3号楼南门',dorm:'3号楼',time:'12:30',fee:5,building:true}
function campus(){
 const db=create()
 return [1,2,3,4].map(n=>(op='list',id,fields={})=>{
  const data=typeof op==='object'?{...op}:{op,id,...fields}
  // 11-A 起服务端要求当前版本号。这里沿用原有用例语义，按订单当前版本自动补齐。
  if(data.id&&data.rev==null&&data.op!=='rate'){const o=db.orders.find(x=>x.id===data.id);if(o)data.rev=o.rev}
  // 12-1 起确认类操作需要本次明确同意，原有用例一律视为已同意。
  if(['publish','counter','accept'].includes(data.op)&&data.agree==null)data.agree=true
  return run(db,String(n).padStart(32,'0'),data)
 })
}
test('11 单人议价、签收、互评，后来者看不到旧单，跑腿共用余额和广场',()=>{
 const [a,b]=campus(),sent=a(meal),id=sent.createdId,o=sent.orders[0]
 assert.equal(o.virtualOnly,true)
 assert.equal(o.stage,'offered')
 assert.equal(o.proposal.fee,7)
 assert.equal(o.events.filter(e=>e.type==='ASK'&&e.to.startsWith('V')).length,20)
 assert.equal(o.events.at(-1).payload.fee,6)
 assert(!b().orders.some(x=>x.id===id))
 assert.throws(()=>b('offer',id))
 assert.equal(a('counter',id,{fee:6}).orders[0].proposal.fee,6)
 a('accept',id);a('simulateDeliver',id);a('receive',id)
 const done=a('rate',id,{stars:5})
 assert.equal(done.balance,294)
 assert.equal(done.held,0)
 assert.equal(done.orders[0].stage,'done')
 assert.equal(Object.keys(done.orders[0].ratings).length,2)
 const errand=a({...meal,kind:'errand',auto:false,food:'教材',pickup:'图书馆',canteen:''})
 assert.equal(errand.balance,289)
 assert.equal(errand.orders[0].invited.length,0)
 assert.equal(b().orders[0].pickup,'图书馆')
 b('offer',errand.createdId);a('accept',errand.createdId)
 b('deliver',errand.createdId)
 assert.equal(a('receive',errand.createdId).balance,289)
 assert.equal(b().balance,305)
})
test('11 三人在线，真人回应，过期确认与模拟冒领无效',()=>{
 const [a,b,c,d]=campus()
 a();b();c()
 assert.throws(()=>a({...meal,virtualOnly:true}))
 const sent=a({...meal,virtualOnly:false}),id=sent.createdId
 assert.deepEqual(sent.orders[0].invited.slice().sort(),['D01','D02'])
 assert(!d().orders.some(o=>o.id===id))
 assert.throws(()=>d('offer',id))
 assert.throws(()=>a('simulate',id,{helper:'D01'}))
 c('pass',id);b('offer',id,{fee:7})
 assert.equal(a().orders[0].events.at(-1).type,'SUGGEST')
 a('counter',id,{fee:6});b('offer',id,{fee:6});a('accept',id)
 assert.throws(()=>a('simulateDeliver',id))
 b('deliver',id);a('receive',id)
 assert.equal(a().balance,294)
 assert.equal(b().balance,306)
 assert.equal(c().balance,300)
})
