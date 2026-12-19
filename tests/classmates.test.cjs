'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const Square=require('../app/square.js'),life=require('../app/classmates.cjs')
const Credit=require('../app/14/engine.js'),rank=require('../app/15/rank.js')
const token='a'.repeat(32),peer='b'.repeat(32)
const day=Date.parse('2026-12-19T00:00:00+08:00')
function clock(t,cb){
 const now=Date.now
 let when=day+t*60000
 Date.now=()=>when
 try{return cb(ms=>when+=ms)}finally{Date.now=now}
}
const get=(db,data={},key=token)=>Square.run(db,key,{op:'list',...data})
test('互助伙伴分数与全量计分规则一致，第三人看不到明细与偏好',()=>{
 const db=Square.create()
 const a=get(db,{types11:'带饭、陪伴'})
 const b=get(db,{},peer)
 const table=Credit.creditTable(db.orders)
 const rows=a.people.filter(p=>p.id!==a.me)
 assert.equal(rows.length,20)
 assert.ok(new Set(rows.map(p=>p.helpScore)).size>5)
 for(const p of rows){assert.equal(p.helpScore,table[p.id]);assert.equal(p.credit,Credit.publicCredit(table[p.id]).label)}
 assert.equal(b.people.find(x=>x.id===a.me).types11,undefined)
 assert.deepEqual(Object.keys(b.creditScores),[b.me])
})
test('15 种非空偏好组合逐一筛选，旧偏好和全选均兼容',()=>{
 const db=Square.create()
 const tasks=[{kind:'meal',food:'馄饨'},{kind:'errand',food:'取快递'},{kind:'errand',food:'取教材'},{kind:'errand',food:'一起自习'}]
 assert.deepEqual(tasks.map(t=>rank.category(t)),rank.categories)
 for(let mask=1;mask<16;mask++){
  const selected=rank.categories.filter((_,i)=>mask&(1<<i))
  const s=get(db,{types11:[...selected].reverse()}),p=s.people.find(x=>x.id===s.me)
  assert.equal(p.types11,mask===15?'不限类型':selected.join('、'))
  for(let i=0;i<4;i++){
    const task={...tasks[i],owner:'D01',place:'图书馆',time:'12:30',fee:8}
    assert.equal(!Square.reason(s,task,s.me),!!(mask&(1<<i)))
    assert.equal(rank.score(p,task).like,!!(mask&(1<<i)))
  }
 }
 assert.equal(rank.types('带饭、取件'),'带饭、取件')
 assert.throws(()=>get(db,{types11:[]}),/至少/)
 assert.throws(()=>get(db,{types11:'带饭、非法类型'}),/至少/)
})
test('虚拟同学按作息错峰发单，席位共享、并发有界，全天覆盖 20 人',()=>clock(0,advance=>{
 const db=Square.create();db.durable=true;life.enable(db)
 db.classmates.rng=93273
 get(db)
 const seen=new Map(),last=new Map(),kinds=new Set(),types=new Set()
 for(let t=0;t<24*60;t++){
  const now=Date.now()
  db.seats.D00.seen=now
  Square.expire(db,now);Square.expire(db,now)
  const active=db.orders.filter(o=>o.student)
  assert.ok(active.length<=4)
  assert.equal(new Set(active.map(o=>o.student)).size,active.length)
  for(const o of active){
   if(seen.has(o.id))continue
   assert.ok(t>=390&&t<1350)
   assert.ok(now-(last.get(o.student)||0)>=45*60000)
   assert.ok(o.seed&&o.owner!==o.student&&o.fee>0&&o.expires>now)
   assert.ok(/^\d\d:\d\d$/.test(o.time))
   seen.set(o.id,o);last.set(o.student,now);kinds.add(o.kind);types.add(rank.category(o))
   assert.equal(o.timeMode,t<1200?'today':'demo')
   if(rank.category(o)==='陪伴')assert.ok(o.pickup&&o.pickup!==o.place)
  }
  advance(60000)
 }
 assert.deepEqual(types,new Set(rank.categories))
 assert.equal(last.size,20);assert.equal(kinds.size,2);assert.ok(seen.size<=80)
 assert.equal(db.orders.filter(o=>o.student).length,0)
}))
test('虚拟发单按最终报价冻结，延迟签收只支付一次，互评计入双方信用且不挤占真人接单量',()=>clock(700,advance=>{
 const db=Square.create();life.enable(db)
 const s=get(db,{types11:'不限类型'})
 const o=s.orders.find(x=>x.student)
 assert.ok(o);assert.equal(o.studentPolicy,undefined)
 assert.equal(get(db).orders.filter(x=>x.student).length,1)
 const id=o.id,raw=()=>db.orders.find(x=>x.id===id)
 get(db,{op:'seekTalk',id,rev:o.rev})
 advance(6000)
 const talk=get(db).orders.find(x=>x.id===id).talk
 assert.equal(talk.ready,true)
 get(db,{op:'talkVote',key:talk.key,choice:'yes',agree:true,id})
 assert.equal(raw().stage,'accepted')
 get(db,{op:'deliver',id,rev:raw().rev})
 assert.equal(raw().stage,'delivered')
 advance(11000)
 const result=get(db)
 assert.equal(raw().stage,'done')
 assert.equal(result.practicePoints,0)
 assert.equal(result.balance,s.balance+raw().fee)
 assert.equal(db.virtualAccounts[o.owner].balance,300-raw().fee)
 assert.equal(result.account.received,raw().fee)
 assert.deepEqual(db.ledger.entries.filter(x=>x.orderId===id).map(e=>e.type),['FREEZE','RELEASE'])
 assert.equal(get(db).balance,result.balance)
 const before=result.orders.find(x=>x.id===id)
 assert.ok(before.peerRated)
 assert.deepEqual(before.ratings,{})
 const scored=get(db,{op:'rate',id,stars:4,note:'沟通顺利'})
 const card=scored.orders.find(x=>x.id===id)
 assert.equal(card.virtualScore,92)
 assert.equal(card.creditAfter[s.me],scored.creditMe.score)
 assert.equal(card.ratings[s.me].stars,4)
 assert.equal(card.ratings[o.owner].stars,5)
 assert.equal(scored.creditMe.count,s.creditMe.count+1)
 assert.equal(scored.creditMe.good,s.creditMe.good+1)
 assert.throws(()=>get(db,{op:'rate',id,stars:5,note:''}),/已评价/)
 assert.equal(result.people.find(x=>x.id===s.me).today,0)
 assert.ok(Square.audit(db).ok)
}))
test('无人活动不发单，屏蔽生效，真人入场不会继承同名虚拟单',()=>clock(730,advance=>{
 const db=Square.create();life.enable(db)
 Square.expire(db)
 assert.equal(db.orders.some(o=>o.student),false)
 const o=get(db).orders.find(x=>x.student)
 assert.ok(o)
 assert.ok(!get(db,{privacy:{blocked:[o.student]}}).orders.some(x=>x.id===o.id))
 db.next=Number(o.student.slice(1))
 const joined=get(db,{},peer)
 assert.equal(joined.me,o.student)
 assert.ok(!joined.orders.some(x=>x.id===o.id))
 assert.ok(!db.orders.some(x=>x.id===o.id))
 advance(1800000);Square.expire(db)
 assert.equal(db.orders.some(o=>o.student),false)
}))
