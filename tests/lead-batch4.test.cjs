'use strict'
// 主负责人合并用例（第四批：同一订单贯通）。全部使用虚拟席位与虚拟积分。
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {run,create}=require('../app/square.js')
const token=i=>i.toString(16).padStart(32,'0')
const order={op:'publish',agree:true,food:'取教材',kind:'errand',pickup:'教材中心',building:true,dorm:'1号楼',place:'1号楼东门',time:'13:10',fee:6}
function rig(){
 const db=create()
 const seat=(i,data={op:'list'})=>run(db,token(i),{op:'list',...data})
 return {db,seat}
}

test('15-3 同一草稿的重复确认、重试与往返只创建一次订单、只冻结一次，且不重复发出邀请',()=>{
 const {db,seat}=rig()
 const draft={...order,requestId:'a1b2c3d4e5f60718'}
 const first=seat(0,draft)
 assert.equal(first.balance,300-6)
 assert.equal(first.orders.filter(o=>!o.seed).length,1)
 const id=first.createdId
 for(let i=0;i<3;i++){
  const again=seat(0,{...draft,target:db.seats[seat(1).me]?'':''})
  assert.equal(again.createdId,id)
  assert.equal(again.balance,300-6)
 }
 assert.equal(db.orders.filter(o=>!o.seed).length,1)
 assert.equal(db.orders.find(o=>o.id===id).events.filter(e=>e.type==='PUBLISH'||e.type==='INVITE').length,1)
 // 换一份草稿（新的请求号）才是新订单。
 const other=seat(0,{...order,requestId:'ffffffffffffffff',food:'取快递',pickup:'东区驿站'})
 assert.notEqual(other.createdId,id)
 assert.equal(other.balance,300-12)
 // 非法请求号不参与去重，也不会被写进订单。
 const view=JSON.stringify(seat(0))
  assert.ok(!view.includes('a1b2c3d4e5f60718'))
})

test('15-1/15-2 服务端自动委托：每轮最多 3 人、连点换组不扩围、全拒或满 60 秒才换组，不混入模拟候选',()=>{
 const Rounds=require('../app/15/rounds.js')
 const db=create()
 const seat=(i,data={})=>{
  const d={op:'list',...data}
  if(d.id&&d.rev==null&&d.op!=='rate'){const o=db.orders.find(x=>x.id===d.id);if(o)d.rev=o.rev}
  if(['publish','counter','accept'].includes(d.op)&&d.agree==null)d.agree=true
  return run(db,token(i),d)
 }
 const ids=[0,1,2,3,4,5].map(i=>seat(i).me)
 const sent=seat(0,{op:'publish',agree:true,kind:'meal',auto:true,virtualOnly:false,food:'牛肉面',canteen:'东区食堂',place:'3号楼南门',dorm:'3号楼',time:'12:30',fee:5,building:true})
 const id=sent.createdId,order=()=>db.orders.find(o=>o.id===id)
 assert.equal(order().virtualOnly,false)
 assert.ok(order().invited.length>0&&order().invited.length<=3)
 assert.ok(order().invited.every(p=>ids.includes(p)),'真人在线时不能把模拟候选混入邀约')
 const first=order().invited.slice()
 assert.throws(()=>seat(0,{op:'next',id}),/等待本轮回应/)
 assert.deepEqual(order().invited,first)
 // 首轮全部婉拒后允许立即扩围，已问过的人不会重复。
 for(const who of first){
  const i=ids.indexOf(who)
  seat(i,{op:'pass',id})
 }
 assert.equal(order().round,2)
 assert.ok(order().invited.every(p=>ids.includes(p)&&!first.includes(p)))
 assert.deepEqual(order().asked,first.concat(order().invited))
 // 未到等待期限时连点换组仍被拒绝。
 assert.throws(()=>seat(0,{op:'next',id}),/等待本轮回应/)
 const real=Date.now,now=Date.now()
 try{
  Date.now=()=>now+61000
  const before=order().asked.length
  // 服务端轮询负责超时推进。此时 5 名候选均已问过，不能再邀请或退款。
  const owner=seat(0)
  assert.equal(order().stage,'open')
  assert.equal(order().auto,false)
  assert.equal(order().asked.length,before)
  assert.equal(order().events.at(-1).type,'PUBLIC')
  assert.equal(owner.held,5)
  assert.throws(()=>seat(0,{op:'next',id}))
  assert.equal(order().asked.length,new Set(order().asked).size,'已问过的不重复')
 }finally{Date.now=real}
 // 四维排序对相同输入稳定。
 const t={food:'牛肉面',place:'3号楼南门',time:'12:30',fee:5}
 const people=Rounds.order([{id:'D01',building:3,start:0,end:24,min:0,willing:70},{id:'D02',building:5,start:0,end:24,min:0,willing:90},{id:'D03',building:3,start:0,end:24,min:0,willing:70}],t)
 const shuffled=Rounds.order(people.slice().reverse(),t)
 assert.deepEqual(people.map(p=>p.id),shuffled.map(p=>p.id))
})

const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const rank15=require('../app/15/rank.js'),rounds15=require('../app/15/rounds.js')

test('浏览器入口按真实顺序加载广场及授权、账本、协议、信用和排序依赖',()=>{
 for(const file of ['home.html','index.html']){
  const app=path.join(__dirname,'../app')
  const page=fs.readFileSync(path.join(app,file),'utf8'),env=vm.createContext({structuredClone})
  for(const [,src] of page.matchAll(/<script defer src="\/?([^"]+\.js)"/g)){
   if(!['14/engine.js','15/rank.js','15/rounds.js','protocol11.js','13/ledger.js','12/guard.js','square.js'].includes(src))continue
   vm.runInContext(fs.readFileSync(path.join(app,src),'utf8'),env,{filename:src})
   if(src==='square.js')break
  }
  for(const key of ['Guard12','Ledger13','Protocol11','Rounds15','MealSquare','campusCredit']) assert.ok(env[key],file+' '+key)
  const db=env.MealSquare.create()
  const view=env.MealSquare.run(db,'a'.repeat(32),{op:'list'})
  assert.ok(view.orders.length)
  assert.ok(env.Rounds15.order(env.rank.profiles,{food:'教材',time:'12:30',place:'图书馆',fee:5}).length)
 }
})

test('15-1 两个入口对相同候选和条件的排序、理由及四项分值完全一致（144 组）',()=>{
 let count=0
 for(const food of ['午餐','快递','教材','打印'])
 for(const place of ['图书馆','2号楼','3号楼','6号楼'])
 for(const time of ['12:30','16:30','18:00'])
 for(const fee of [3,5,8]){
  const task={food,place,time,fee}
  const a=rank15(task),b=rounds15.order([...rank15.profiles].reverse(),task)
  assert.ok(a.length)
  assert.deepEqual(b,a)
  assert.ok(a.every(p=>p.score<=100&&p.parts[2]<=20&&p.parts[3]<=20))
  count++
 }
 assert.equal(count,144)
})

test('顺路真人分轮同单扩围，重复提交只冻结一次，签收只结算一次',()=>{
 const {db,seat}=rig()
 const users=Array.from({length:8},(_,i)=>seat(i).me)
 const draft={...order,auto:true,virtualOnly:false,requestId:'a9'.repeat(16)}
 assert.throws(()=>seat(0,{...draft,agree:false}))
 assert.equal(seat(0).held,0)
 const id=seat(0,draft).createdId,o=db.orders.find(x=>x.id===id)
 const act=(from,op)=>seat(users.indexOf(from),{op,id,rev:o.rev,agree:true})
 assert.equal(o.invited.length,3)
 assert.equal(seat(0,draft).createdId,id)
 assert.equal(seat(0).held,6)
 const first=[...o.invited]
 assert.throws(()=>act(o.owner,'next'))
 for(const who of first)act(who,'pass')
 assert.equal(o.round,2)
 assert.ok(o.invited.length&&o.invited.every(x=>!first.includes(x)&&users.includes(x)))
 assert.equal(o.events.filter(x=>x.type==='DECLINE').length,3)
 const helper=o.invited[0]
 act(helper,'offer');act(o.owner,'accept');act(helper,'deliver');act(o.owner,'receive')
 assert.equal(o.stage,'done')
 assert.equal(seat(0).held,0)
 assert.equal(seat(0).balance,294)
 assert.equal(seat(users.indexOf(helper)).balance,306)
 assert.ok(o.events.every(e=>e.taskId===id))
 assert.equal(o.events.filter(e=>e.type==='AUTHORIZE').length,1)
 assert.equal(o.events.filter(e=>e.type==='RECEIVED').length,1)
 assert.ok(!o.events.some(e=>e.to.startsWith('V')))
})

test('预演仅本人可见，不计入真人接单、拒绝或信用',()=>{
 const {db,seat}=rig()
 seat(0)
 const target=seat(1).me
 const preview=[[{id:'D02',reply:'已婉拒'},{id:target,reply:'接单'}]]
 const id=seat(0,{...order,target,preview}).createdId
 const o=db.orders.find(o=>o.id===id)
 assert.equal(o.events.filter(e=>e.type==='MATCH_PREVIEW').length,1)
 assert.deepEqual(o.refused,[])
 assert.equal(o.stage,'open')
 assert.ok(!seat(1).orders.find(x=>x.id===id).events.some(e=>e.type==='MATCH_PREVIEW'))
 seat(1,{op:'offer',id,rev:o.rev})
 assert.ok(!seat(1).orders.find(x=>x.id===id).events.some(e=>e.type==='MATCH_PREVIEW'))
})
