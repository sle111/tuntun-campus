'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {run,create}=require('../app/square.js')
const token=i=>i.toString(16).padStart(32,'0')
const order={op:'publish',agree:true,food:'热干面',building:true,dorm:'3号楼',place:'3号楼南门',time:'12:30',fee:5}
function setup(){
 let db=create()
 // 11-A 起服务端要求当前版本号。这里沿用原有用例语义，按订单当前版本自动补齐。
 const act=(i,op='list',options={})=>{
  const data=typeof op==='string'?{op,...options}:{...op}
  if(data.id&&data.rev==null&&data.op!=='rate'){const o=db.orders.find(x=>x.id===data.id);if(o)data.rev=o.rev}
  // 12-1 起确认类操作需要本次明确同意，原有用例一律视为已同意。
  if(['publish','counter','accept'].includes(data.op)&&data.agree==null)data.agree=true
  return run(db,token(i),data)
 }
 const person=n=>(...args)=>act(n,...args)
 const [a,b,c]=[0,1,2].map(person)
 const refresh=()=>{db=JSON.parse(JSON.stringify(db))}
 return {a,b,c,act,refresh}
}
test('21 个虚拟档案、六条公开示例与积分结算',()=>{
 const {a,b,refresh}=setup()
 const v=a()
 assert.equal(v.people.length,21)
 assert.equal(v.orders.length,6)
 assert(v.orders.every(o=>o.seed&&o.ownerName))
 const id=v.orders[0].id
 assert.equal(a('offer',{id}).orders[0].stage,'accepted')
 assert(!b().orders.some(o=>o.id===id))
 refresh()
 const v2=a('deliver',{id})
 assert.equal(v2.balance,300+v.orders[0].fee)
 assert.equal(v2.orders[0].stage,'done')
 assert.throws(()=>a('deliver',{id}))
 assert.equal(a().balance,v2.balance)
})
test('广场三端公开浏览、改价、确认、签收与双方互评，不支持抢单或重复放款',()=>{
 const {a,b,c,refresh}=setup()
 const pub=a(order),id=pub.createdId
 assert.equal(pub.balance,295);assert.equal(pub.held,5)
 assert.equal(b().orders[0].id,id)
 assert.equal(c().orders[0].id,id)
 assert.throws(()=>a('offer',{id}))
 b('offer',{id,fee:7,place:'3号楼东门'})
 const third=c().orders[0]
 assert.equal(third.proposal,null)
 assert.equal(third.helper,'')
 assert.deepEqual(third.events,[])
 assert.throws(()=>c('offer',{id}))
 assert.throws(()=>b('accept',{id}))
 refresh()
 const confirmed=a('accept',{id})
 assert.equal(confirmed.balance,293)
 assert.equal(confirmed.held,7)
 assert.throws(()=>a('receive',{id}))
 b('deliver',{id})
 assert.equal(a('receive',{id}).held,0)
 assert.equal(b().balance,307)
 assert.throws(()=>a('receive',{id}))
 a('rate',{id,stars:4,note:'准时'})
 assert.throws(()=>a('rate',{id,stars:1,note:'重复'}))
 const result=b('rate',{id,stars:5})
 assert.equal(Object.keys(result.orders[0].ratings).length,2)
 assert(!JSON.stringify(result).includes(token(0)))
 assert(!JSON.stringify(result).includes(token(1)))
 assert.equal(result.balance,307)
})
test('指定伙伴的请求对第三方不可见；拒绝时退积分；公开的拒绝仅本人和发起人可见',()=>{
 const {a,b,c}=setup()
 const id=a({...order,target:'D01'}).createdId
 assert.equal(b().orders[0].target,'D01')
 assert(!c().orders.some(o=>o.id===id))
 assert.throws(()=>c('offer',{id}))
 b('pass',{id})
 assert.equal(a().balance,300)
 const second=a(order).createdId
 b('pass',{id:second})
 assert.deepEqual(a().orders[0].refused,['D01'])
 assert.deepEqual(c().orders[0].refused,[])
 assert.throws(()=>b('offer',{id:second}))
 c('offer',{id:second})
 a('reject',{id:second})
 assert.equal(a('cancel',{id:second}).balance,300)
})
test('模拟操作限尚无真人会话的伙伴；模拟接单后新会话不能冒用',()=>{
 const {a,b,c}=setup()
 const id=a(order).createdId
 b()
 assert.throws(()=>a('simulate',{id,helper:'D01'}))
 assert.deepEqual(a('simulatePass',{id,helper:'D03'}).orders[0].refused,['D03'])
 assert.throws(()=>a('simulate',{id,helper:'D03'}))
 a('simulate',{id,helper:'D02'})
 assert.equal(c().me,'D02')
 assert(!c().orders.some(o=>o.id===id))
 a('accept',{id})
 assert.throws(()=>c('deliver',{id}))
 a('simulateDeliver',{id})
 const result=a('receive',{id})
 assert.equal(result.orders[0].peerRated,true)
 assert.deepEqual(result.orders[0].ratings,{})
 const afterRate=a('rate',{id,stars:4})
 assert.equal(afterRate.orders[0].ratings.D02.stars,5)
 assert.equal(Object.keys(afterRate.orders[0].ratings).length,2)
 assert.equal(c().balance,300)
})
test('隐私、授权、骚扰限制和虚拟积分上限',()=>{
 const {a,b}=setup()
 for(const bad of [{building:false},{dorm:'8号楼'},{place:'3号楼301室'},{food:'138 2222 1111'},{place:'301寝室'},{target:'D00'},{target:'D01',blocked:['D01']},{fee:51},{fee:-1},{fee:0.1},{time:'25:33'}]){
  assert.throws(()=>a({...order,...bad}))
 }
 assert.equal(a().balance,300)
 const id=a({...order,target:'D01',limit:1}).createdId
 assert.throws(()=>b('offer',{id,place:'宿舍号307'}))
 assert.throws(()=>a({...order,food:'牛肉面',target:'D01',limit:1}))
})
test('会话凭证验证、临时扩容与过期席位回收',()=>{
 const {a,act}=setup()
 assert.throws(()=>run(create(),'invalid',{op:'list'}))
 const old=Date.now,now=old()
 try{
  Date.now=()=>now
  const id=a({...order,target:'D02'}).createdId
  for(let i=1;i<100;i++)assert.equal(act(i).me,'D'+String(i).padStart(2,'0'))
  assert.throws(()=>act(101))
  Date.now=()=>now+3*60*60*1000
  const next=act(101)
  assert.equal(next.people.length,21)
  assert(!next.orders.some(o=>o.id===id))
 }finally{Date.now=old}
})


test('双方基于同一签收状态各评价一次，第二次提交被拒绝',()=>{
 const {a,b,c}=setup(),id=a(order).createdId
 b('offer',{id})
 a('accept',{id})
 b('deliver',{id})
 const rev=a('receive',{id}).orders[0].rev
 b('rate',{id,rev,stars:5})
 assert.equal(Object.keys(a('rate',{id,rev,stars:4}).orders[0].ratings).length,2)
 assert.throws(()=>a('rate',{id,rev,stars:1}))
 assert.throws(()=>c('rate',{id,rev,stars:1}))
})

test('首次评价对未评者保密，双评后互见且拒绝重复与第三人',()=>{
 const {a,b,c}=setup(),id=a(order).createdId
 b('offer',{id})
 a('accept',{id})
 b('deliver',{id})
 const rev=a('receive',{id}).orders[0].rev
 const note='首评秘密评语甲乙丙',note2='次评公开评语丁戊己'
 a('rate',{id,rev,stars:4,note})
 const first=a().orders.find(o=>o.id===id)
 assert.equal(first.peerRated,false)
 assert.equal(Object.keys(first.ratings).length,1)
 assert.equal(Object.values(first.ratings)[0].stars,4)
 assert.equal(Object.values(first.ratings)[0].note,note)
 assert.equal(first.events.filter(e=>e.type==='RATED').length,1)
 assert.ok(JSON.stringify(first).includes(note))
 const hidden=b(),other=hidden.orders.find(o=>o.id===id)
 assert.equal(other.peerRated,true)
 assert.deepEqual(other.ratings,{})
 assert.ok(other.events.every(e=>e.type!=='RATED'))
 assert.ok(!JSON.stringify(hidden).includes(note))
 const unlocked=b('rate',{id,rev,stars:5,note:note2}).orders.find(o=>o.id===id)
 assert.equal(Object.keys(unlocked.ratings).length,2)
 for(const res of [a(),b()]){
  const row=res.orders.find(o=>o.id===id)
  assert.equal(row.peerRated,true)
  assert.equal(Object.keys(row.ratings).length,2)
  assert.equal(row.events.filter(e=>e.type==='RATED').length,2)
  const text=JSON.stringify(row)
  assert.ok(text.includes(note)&&text.includes(note2))
 }
 assert.throws(()=>a('rate',{id,rev,stars:1}))
 assert.throws(()=>b('rate',{id,rev,stars:1}))
 assert.throws(()=>c('rate',{id,rev,stars:1}))
})
