'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const S=require('../app/square.js'),P=require('../app/protocol11.js')
function setup(){
 const db=S.create()
 const seat=n=>(op='list',info={})=>S.run(db,String(n).repeat(32),{op,...info})
 const a=seat(1),b=seat(2),c=seat(3)
 a();b();c()
 const draft={auto:true,agree:true,virtualOnly:false,food:'牛肉面',kind:'meal',canteen:'东区食堂',dorm:'3号楼',place:'3号楼南门',building:true,time:'12:30',fee:5,stars:['D01']}
 return {a,b,c,draft}
}
const plan={free:Array.from({length:7},()=>[[700,800]]),classes:Array.from({length:7},()=>[])}
const settings={start:0,end:24,enabled:true,distance:6,building:5,min:0,maxDaily:5}
for(const [name,change] of [
 ['接单类型',{types11:'取件'}],['最低积分',{min:6}],['暂停接单',{enabled:false}],['楼距',{distance:1}],
 ['上课时间',{plan:{free:plan.classes,classes:plan.free}}],['黑名单',{privacy:{blocked:['D00']}}]
]){
 test('星标不能绕过'+name+'，仅向下一位合规者投递协议邀请',()=>{
  const {a,b,c,draft}=setup()
  b('settings',{...settings,plan,types11:'带饭',...change})
  c('settings',{...settings,plan,types11:'带饭'})
  const id=a('publish',draft).createdId
  assert.ok(!b().orders.find(o=>o.id===id))
  const order=c().orders.find(o=>o.id===id)
  assert.ok(P.validate([order.inbox11]).ok)
  assert.equal(order.inbox11.type,'INVITE')
  assert.equal(order.inbox11.to,'D02')
  assert.equal(order.stage,'open')
  assert.equal(order.helper,'')
 })
}
test('未获主人确认不得冻结或同意改价',()=>{
 const {a,b,draft}=setup()
 assert.throws(()=>a('publish',{...draft,agree:false}))
 assert.equal(a().held,0)
 const id=a('publish',draft).createdId
 b('offer',{id,rev:0,time:'12:45',fee:7})
 assert.throws(()=>a('accept',{id,rev:1,agree:false}))
 assert.equal(a().held,5)
 assert.equal(a().orders.find(o=>o.id===id).stage,'offered')
})

