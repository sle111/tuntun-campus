'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const dispatch=require('../app/dispatch15.cjs')
const task={food:'带牛肉面',time:'12:10',place:'3号楼南门',fee:5}
function room(){
 const d={seats:{D00:{key:'sender'}}},store={room:()=>d,change:(_,fn)=>fn(d)}
 const request=data=>dispatch.handle(store,'test','sender',data)
 const post=(i,t=task,batch='')=>request({action:'publish',confirmed:true,rid:String(i).padStart(20,'0'),task:t,batch})
 const read=()=>request({action:'read'})
 function tick(){
  const b=d.dispatch15[0]
  let at=Date.now()
  for(let n=0;n<100&&!dispatch.stats(b).finished;n++){
   at+=220
   for(const o of b.orders)dispatch.advance(b,o,at,[])
   const busy=new Set()
   for(const o of b.orders){
    const holding=o.helper?[o.helper]:(o.rounds.at(-1)?.invites||[]).filter(e=>!e.at).map(e=>e.student)
    for(const id of holding){assert.ok(!busy.has(id),'同一时段重叠占用 '+id);busy.add(id)}
   }
  }
  return read()
 }
 return {post,read,tick}
}
test('15 · 交接差 14 分钟先排除，恰好 15 分钟可再询问；待回应的同学释放后能重新入选',()=>{
 const best=dispatch.priority(task).queue[0].student
 const check=(orders,t='12:10')=>dispatch.priority({...task,time:t},[],orders).queue.some(e=>e.student===best)
 const order={task,helper:best,closed:1,rounds:[]}
 assert.equal(check([order],'12:24'),false)
 assert.equal(check([order],'11:56'),false)
 assert.equal(check([order],'12:25'),true)
 const invite={student:best,reply:'待回应'}
 const other={task,rounds:[{invites:[invite]}]}
 assert.equal(check([other]),false)
 invite.reply='邀请已关闭';invite.at=1
 assert.equal(check([other]),true)
 invite.reply='婉拒';invite.preferenceDecline=true
 assert.equal(check([other]),false)
 assert.equal(check([other],'12:11'),true)
 assert.equal(dispatch.priority({...task,fee:6},[],[other]).queue[0].student,best)
})
test('15 · 并发第一批不重复占用，等候不计轮，关闭邀请能释放，接单后不重复问',()=>{
 const {post,tick,read}=room()
 const foods=['牛肉面','热干面','豆浆','米粉','三明治','米饭','饺子','粥','奶茶','包子']
 for(const [i,f] of foods.entries())post(i,{...task,food:'带'+f})
 assert.equal(post(0).orders.length,10)
 assert.ok(read().orders.some(o=>!o.rounds.length&&!o.closed))
 const {orders,stats}=tick()
 assert.ok(stats.pass,JSON.stringify(stats))
 assert.equal(new Set(orders.map(o=>o.helper)).size,10)
 assert.ok(stats.rounds<=30&&stats.max<=3)
 assert.match(orders[0].rounds[0].why,/同分.*信用/)
 for(const o of orders){
  const seen=new Set()
  for(const [i,r] of o.rounds.entries()){
   assert.ok(r.invites.length>0&&r.invites.length<=3)
   if(i)assert.ok(o.rounds[i-1].invites.every(e=>e.reply==='婉拒'))
   for(const v of r.invites){
    assert.ok(!seen.has(v.student));seen.add(v.student)
    assert.ok(v.reason.includes('信用'));assert.doesNotMatch(v.reason,/信用\s*\d+|加权后/)
    assert.ok(!orders.some(other=>other.helper===v.student&&other.closed<r.at))
   }
  }
 }
})
test('15 · 供给不足保留未接结果，不编造轮次、接单和平均值',()=>{
 const {post,tick}=room()
 for(let i=0;i<10;i++)post(i,{...task,time:'23:59'})
 const {orders,stats}=tick()
 assert.ok(stats.finished&&!stats.pass)
 assert.equal(stats.average,null)
 assert.equal(stats.rounds,0)
 assert.ok(orders.every(o=>o.status==='无可用候选'&&o.excluded['路程时间不足']>0))
})

test('15 · 相同地点时间十单同时确认，每人只接一单，记录实际婉拒和备选偏好',()=>{
 for(const food of ['带牛肉面','代取快递','捎本书','陪我自习']){
  const {post,tick}=room()
  for(let i=0;i<10;i++)post(i,{...task,food})
  const {orders,stats}=tick()
  assert.ok(stats.pass&&stats.average<=3&&stats.max<=3,food+JSON.stringify(stats))
  assert.equal(new Set(orders.map(o=>o.helper)).size,10)
  const replies=orders.flatMap(o=>o.rounds.flatMap(r=>r.invites))
  assert.equal(replies.filter(e=>e.reply==='接单').length,10)
  assert.ok(replies.some(e=>e.reply==='接单'&&e.reason.includes('可兼接')))
  assert.ok(replies.some(e=>e.reply==='婉拒'&&e.preferenceDecline))
  for(const o of orders){
   assert.equal(o.task.food,food)
   assert.ok(o.rounds.slice(0,-1).every(r=>r.invites.every(e=>e.reply==='婉拒')))
  }
 }
})
test('15 · 同地点逐条发布，低积分允许无人接，不能按目标补足',()=>{
 for(const fee of [5,0]){
  const {post,tick,read}=room()
  for(let i=0;i<10;i++){
   post(i,{...task,fee},read().batch)
   assert.ok(tick().orders.every(o=>o.closed))
  }
  const {stats,orders}=read()
  assert.ok(stats.finished)
  if(fee===5)assert.ok(stats.pass&&stats.average<=3)
  else{
   assert.ok(!stats.pass&&stats.accepted<10&&orders.some(o=>!o.helper))
   assert.equal(stats.average,null)
  }
 }
})
test('15 · 兼接要求路程及交接后余量至少 30 分钟，屏蔽优先，餐品归类一致',()=>{
 const reason=(time,food,blocked=[])=>dispatch.priority({...task,time,food},blocked).queue.find(e=>e.student==='V14')?.reason
 for(const food of ['带豆浆','带饺子','带三明治','带牛肉面']){
  assert.match(reason('23:22',food),/可兼接带饭/)
  assert.doesNotMatch(reason('23:23',food),/可兼接/)
  assert.equal(reason('23:22',food,['D14']),undefined)
 }
 assert.match(reason('23:23','捎本书'),/偏好捎物/)
})

test('15 · 晚间允许已选带饭的同学兼接，早课前供给不足不可借用不在岗者',()=>{
 for(const [time,place] of [['18:00','6号楼大厅'],['07:00','食堂门口']]){
  const {post,tick}=room()
  const t={...task,time,place}
  const pool=dispatch.priority(t).queue
  for(let i=0;i<10;i++)post(i,t)
  const {orders,stats}=tick()
  assert.ok(stats.finished)
  assert.ok(orders.every(o=>!o.helper||pool.some(p=>p.student===o.helper)))
  if(time==='18:00')assert.ok(stats.pass)
  else assert.ok(pool.length<10&&stats.accepted<=pool.length&&!stats.pass&&stats.average===null)
 }
})

test('15 · 20 份独立作息，每段可用时间有效，互不重叠',()=>{
 const schedule=require('../app/schedule15.json')
 assert.deepEqual(Object.keys(schedule).sort(),Array.from({length:20},(_,i)=>'D'+String(i+1).padStart(2,'0')))
 assert.equal(new Set(Object.values(schedule).map(v=>v.join())).size,20)
 for(const ranges of Object.values(schedule)){
  let last=''
  assert.ok(ranges.length>=2)
  for(const range of ranges){
   assert.match(range,/^(?:[01][0-9]|2[0-3]):[0-5][0-9]-(?:(?:[01][0-9]|2[0-3]):[0-5][0-9]|24:00)$/)
   const [from,to]=range.split('-')
   assert.ok(last<from&&from<to);last=to
  }
 }
})
test('15 · 只看当前空档，按分钟处理起止、赶路、下课再进入和最低积分',()=>{
 const lookup=(time,fee=5)=>dispatch.priority({...task,time,fee,place:'7号楼门口'}).queue.find(p=>p.student==='V04')
 assert.equal(lookup('06:39'),undefined)
 assert.match(lookup('06:40').reason,/空闲至09:00/)
 assert.ok(lookup('08:55'))
 for(const t of ['08:56','09:00','11:29'])assert.equal(lookup(t),undefined)
 assert.match(lookup('11:30').reason,/空闲至13:50/)
 assert.equal(lookup('11:30',2),undefined)
 assert.equal(dispatch.priority({...task,time:'05:30'}).queue.length,0)
})
test('15 · 早中晚固定餐品、积分、地点，各十单并发，每人同场只接一单，允许婉拒',()=>{
 for(const time of ['07:30','08:00','08:30','11:45','12:10','12:45','17:30','18:00','18:30']){
  const {post,tick}=room()
  const t={...task,time,place:'食堂门口'}
  const pool=new Set(dispatch.priority(t).queue.map(e=>e.student))
  for(let i=0;i<10;i++)post(i,t)
  const {stats,orders}=tick()
  assert.ok(stats.pass&&stats.max<=3&&stats.average<=3,time+JSON.stringify(stats))
  assert.equal(new Set(orders.map(o=>o.helper)).size,10)
  const invites=orders.flatMap(o=>o.rounds.flatMap(r=>r.invites))
  assert.ok(invites.every(e=>pool.has(e.student)))
  if(['08:00','12:10','18:00'].includes(time))assert.ok(invites.some(e=>e.reply==='婉拒'))
 }
})
