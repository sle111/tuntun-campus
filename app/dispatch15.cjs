'use strict'
// One batch per operator at a time. Only the server writes invitations and decisions.
const {randomUUID}=require('node:crypto')
const rank=require('./15/rank.js'),guard=require('./12/guard.js')
const id=()=>randomUUID().replaceAll('-','').slice(0,12)
const tag=p=>'V'+p.id.slice(1)
const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
// Minutes on one simulated campus day. Other exercises keep their own availability.
const schedule=require('./schedule15.json')
const people=rank.profiles.map(p=>{
 const slots=schedule[p.id].map(range=>range.split('-').map(minutes))
 return {...p,slots}
})
function onDuty(p,time){
 const when=minutes(time)
 const slot=p.slots.find(([start,end])=>start<=when&&when<end)
 if(!slot)return null
 // The ranker uses availableUntil for both spare time and its score.
 return {...p,availableUntil:slot[1],qualified:true}
}
// Fixed, fictional, multi-select preferences for this exercise only. They do not
// depend on the order count, category in demand, previous refusals or pass rate.
// Extra choices apply only with a full 30-minute buffer after travel and handoff.
const extraInterests={
 D01:['捎物'],D02:['取件','陪伴'],D03:['取件'],D04:['取件','陪伴'],
 D06:['带饭'],D07:['带饭','捎物'],D08:['取件','捎物'],D09:['陪伴'],D10:['取件'],
 D11:['取件'],D12:['捎物','陪伴'],D13:['捎物','带饭'],D14:['带饭','取件'],
 D16:['取件'],D17:['捎物','陪伴'],D18:['陪伴','带饭'],D20:['捎物']
}
const pending=new WeakMap()
const travel=x=>5+3*(x.distance??3)
function matchingTask(t){
 // Keep the student's original request intact in all records.
 return rank.interest(t.food)==='捎物'&&/豆浆|三明治|饺子|馄饨|汉堡|馒头|寿司|盒餐/.test(t.food)
  ?{...t,food:'餐食'}:t
}
function profileFor(p,t){
 const interest=rank.interest(t.food)
 if(!extraInterests[p.id]?.includes(interest))return p
 const x=rank.score(p,t)
 if(x.spare<travel(x)+30)return p
 return {...p,interest,additional:true}
}
function validate(t){
 const {food,place,time,fee}=t||{}
 if([food,place].some(s=>typeof s!=='string'||!s.trim()||s.length>38)||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isInteger(fee)||fee<0||fee>50)throw Error('请填写需求、公共地点、24 小时时间及 0–50 整数积分')
 if(guard.inspect(food+' '+place).stop)throw Error('请使用虚构需求和校园公共地点，不要填写个人信息')
 return {food:food.trim(),place:place.trim(),time,fee}
}
function stats(b){
 const orders=b?.orders||[],count=orders.length,accepted=orders.filter(o=>o.helper).length
 const rounds=orders.reduce((n,o)=>n+o.rounds.length,0)
 const max=Math.max(0,...orders.flatMap(o=>o.rounds.map(r=>r.invites.length)))
 const average=count&&accepted===count?rounds/count:null
 const finished=count===10&&orders.every(o=>o.closed)
 return {count,accepted,rounds,max,average,finished,pass:finished&&accepted===10&&rounds<=30&&max<=3&&orders.every(o=>o.rounds.length&&o.rounds.every(r=>r.invites.length))}
}
function eligible(p,task,blocked){
 if(!p)return '时段不符'
 if(blocked.includes(p.id))return '已屏蔽'
 if(task.fee<p.min)return '低于最低积分'
 const x=rank.score(p,task)
 if(x.spare<travel(x))return '路程时间不足'
 return ''
}
const clash=(a,t)=>Math.abs(minutes(a.task.time)-minutes(t.time))<15
function occupancy(orders,t){
 const taken=new Set(),waiting=new Set()
 for(const a of orders){
  if(!clash(a,t))continue
  if(a.helper)taken.add(a.helper)
  if(!a.closed)for(const e of a.rounds.at(-1)?.invites||[])if(!e.at)waiting.add(e.student)
 }
 return {taken,waiting}
}
function describe(p){
 const spare='空闲至'+String(Math.floor(p.availableUntil/60)).padStart(2,'0')+':'+String(p.availableUntil%60).padStart(2,'0')
 const preference=p.additional?'可兼接'+p.interest:p.like?'偏好'+p.interest:'意愿'+(p.willing>=90?'很高':p.willing>=80?'较高':p.willing>=65?'一般':'较低')
 return [p.near,spare,preference,'信用'+(p.credit>=90?'优秀':p.credit>=80?'良好':'一般')].join(' · ')
}
function explain(group){
 const [first,second]=group
 if(!second)return '此刻只有'+first.name+'可询问'
 const count=group.length===3?'三人':'两人'
 const near=group.every(p=>p.distance===0)?'都在'+(first.near==='同楼'?'同一栋楼':'同一区域'):group.every(p=>p.distance!=null&&p.distance<=1)?'最远只隔一栋楼':''
 const lead=near?count+near+'，都有空。':''
 const tied=group.filter(p=>p.score===first.score)
 if(tied.length>1){
  const tie=tied.length===group.length?['','','两人','三人'][tied.length]:'前两人'
  return lead+(lead&&tied.length===group.length?'综合':tie)+'同分，'+(first.credit===second.credit?'前两位信用相同，按编号排序':first.name+'信用更高，优先询问')
 }
 const labels=['离得更近','空闲更充足','接单意愿更高','信用更好']
 const gains=first.parts.map((n,i)=>n-second.parts[i])
 const best=gains.indexOf(Math.max(...gains))
 return lead+first.name+'比'+second.name+labels[best]+'，排第一'
}
function priority(t,blocked=[],orders=[],asked=new Set()){
 const excluded={},pool=[]
 const task=matchingTask(t)
 const {taken,waiting}=occupancy(orders,t)
 // Only reuse a personal refusal for an equivalent request in this batch.
 // A closed invite, a timing conflict or a change in terms cannot count as a refusal.
 const refused=new Set()
 for(const a of orders){
  if(a.task.time!==t.time||a.task.place!==t.place||a.task.fee!==t.fee||rank.interest(matchingTask(a.task).food)!==rank.interest(task.food))continue
  for(const r of a.rounds)for(const e of r.invites)if(e.reply==='婉拒'&&e.preferenceDecline)refused.add(e.student)
 }
 let pendingCount=0
 for(const p of people){
  const code=tag(p)
  if(asked.has(code))continue
  const active=onDuty(p,t.time)
  const reason=eligible(active,t,blocked)||(taken.has(code)?'时间冲突':refused.has(code)?'同条件已婉拒':'')
  if(reason)excluded[reason]=(excluded[reason]||0)+1
  else if(waiting.has(code))pendingCount++
  else pool.push(profileFor(active,task))
 }
 const ranked=rank.order(pool,task)
 const queue=ranked.map((p,i)=>({
  student:tag(p),position:asked.size+i+1,name:p.name,reason:describe(p)
 }))
 return {excluded,queue,pendingCount,why:ranked.length?explain(ranked.slice(0,3)):''}
}
// Recheck at each round. Pending invitations reserve the slot until declined or closed.
// Waiting without sending does not count as a round or exhaust a candidate.
function invite(o,b,now,blocked){
 const asked=new Set(o.rounds.flatMap(r=>r.invites.map(v=>v.student)))
 const plan=priority(o.task,blocked,b.orders,asked)
 const {queue,excluded,why,pendingCount}=plan
 delete o.queue
 if(!o.rounds.length){
  o.eligible=queue.length
  o.excluded=excluded
 }
 const peers=queue.slice(0,3)
 if(!peers.length){
  if(pendingCount){o.status='等待空闲人选';return}
  o.status=asked.size?'无人接单':'无可用候选'
  o.closed=now
  return
 }
 o.status='询问中'
 o.rounds.push({number:o.rounds.length+1,at:now,why,conflicts:excluded['时间冲突']||0,pendingCount,declined:excluded['同条件已婉拒']||0,
  invites:peers.map(p=>({...p,reply:'待回应'}))})
}
// Each virtual student evaluates the invitation against their own rules at reply time.
// A prior commitment within 15 minutes in the same batch occupies that student.
function decide(p,o,b,blocked){
 const t=o.task,active=onDuty(p,t.time),deny=eligible(active,t,blocked)
 if(deny)return deny
 if(b.orders.some(a=>a.helper===tag(p)&&clash(a,t)))return '已有相邻时段的委托'
 const task=matchingTask(t)
 const x=rank.score(profileFor(active,task),task)
 const threshold=p.minAccept-(x.like?5:0)
 if(x.willing<threshold)return {preference:true,detail:'意愿 '+x.willing+'，未达个人门槛 '+threshold}
 return ''
}
function advance(b,o,now,blocked){
 const r=o.rounds.at(-1)
 if(o.closed)return
 if(!r||o.status==='等待空闲人选')return invite(o,b,now,blocked)
 const v=r.invites.find(e=>!e.at)
 if(!v)throw Error('本轮状态异常')
 const p=people.find(p=>tag(p)===v.student)
 const refusal=decide(p,o,b,blocked)
 v.at=now
 v.reply=refusal?'婉拒':'接单'
 if(refusal?.preference)v.preferenceDecline=true
 v.detail=refusal?.detail||refusal||'时间合适，积分和意愿均达标'
 if(!refusal){
  o.helper=v.student;o.closed=now;o.status='已接单'
  for(const e of r.invites)if(!e.at){e.at=now;e.reply='邀请已关闭';e.detail='同轮已有同学接单'}
 }else if(r.invites.every(e=>e.reply==='婉拒'))invite(o,b,now,blocked)
}
function view(b){
 return {batch:b?.batch||'',stats:stats(b),orders:(b?.orders||[]).map(({queue,rid,...o})=>({...o,eligible:o.eligible??queue?.length??0}))}
}
function handle(store,name,key,data){
 const d=store.room(name)
 const me=Object.keys(d.seats).find(k=>d.seats[k].key===key)
 if(!me)throw Error('请先进入自己的席位')
 const history=d.dispatch15||[]
 const last=history.findLast(b=>b.seat===me)
 if(data.action==='read')return view(last)
 if(data.action!=='publish'||data.confirmed!==true)throw Error('请核对并确认本次询问')
 if(typeof data.rid!=='string'||!/^[a-f0-9-]{16,48}$/i.test(data.rid))throw Error('缺少有效的请求编号')
 const task=validate(data.task)
 const before=history.find(b=>b.seat===me&&b.orders.some(o=>o.rid===data.rid))
 if(before){
  if(JSON.stringify(before.orders.find(o=>o.rid===data.rid).task)!==JSON.stringify(task))throw Error('同一请求不能更改内容')
  return view(before)
 }
 // Concurrent first submissions may all have seen the same empty screen.
 const initial=!data.batch&&last&&last.orders.length<10&&history.filter(b=>b.seat===me).length===1
 if(!initial&&(data.batch||'')!==(last?.batch||''))throw Error('场次已变化，请刷新核对')
 if(last?.orders.length===10&&!stats(last).finished)throw Error('本场仍有同学在回应')
 if(last?.orders.length===10&&!data.newBatch)throw Error('本场已满，请确认新开一场')
 const batch=last&&last.orders.length<10?last:{batch:id(),seat:me,orders:[]}
 const now=Date.now()
 const order={id:'Q'+id(),rid:data.rid,task,created:now,status:'询问中',rounds:[]}
 invite(order,batch,now,d.seats[me].privacy?.blocked||[])
 store.change(name,state=>{
  if(batch!==last)(state.dispatch15??=[]).push(batch)
  batch.orders.push(order)
 })
 if(!order.closed)pending.get(store)?.add(name)
 return view(batch)
}
function worker(store){
 const names=new Set()
 pending.set(store,names)
 for(const row of store.all("SELECT room FROM sessions WHERE json_type(state,'$.dispatch15')='array'"))names.add(row.room)
 const timer=setInterval(()=>{
  for(const name of names)try{
   let more=false
   store.change(name,d=>{
    for(const b of d.dispatch15||[])for(const o of b.orders){
     if(o.closed)continue
     // A real response takes at least one tick. Do not settle the first request
     // in the middle of a simultaneous burst simply due to the timer phase.
     const now=Date.now()
     if(now-o.created<220){more=true;continue}
     advance(b,o,now,d.seats[b.seat]?.privacy?.blocked||[])
     if(!o.closed)more=true
    }
   })
   if(!more)names.delete(name)
  }catch{console.warn('第 15 题派单未写入，将从已提交状态重试')}
 },220)
 timer.unref()
 return ()=>{clearInterval(timer);pending.delete(store)}
}
function report(store,table){
 const rows=[]
 for(const {room,state} of store.all("SELECT room,json_extract(state,'$.dispatch15') state FROM sessions WHERE json_type(state,'$.dispatch15')='array'")){
  for(const b of JSON.parse(state)){
   const base={batch:b.batch,room:room==='main'?'广场':'三席 '+room.slice(0,6),seat:b.seat}
   const s=stats(b)
   if(table==='batch15')rows.push({...base,count:s.count,accepted15:s.accepted,rounds:s.rounds,avg15:s.average,max15:s.max,status:s.finished?(s.pass?'达标':'未达标'):'未完成',created:b.orders[0].created})
   for(const [i,o] of b.orders.entries()){
    const info={...base,position:i+1,order_id:o.id}
    if(table==='orders15')rows.push({...info,food:o.task.food,time:o.task.time,fee:o.task.fee,status:o.status,helper:o.helper||null,rounds:o.rounds.length,sizes:o.rounds.map(r=>r.invites.length).join(' / '),created:o.created,elapsed:o.closed?o.closed-o.created:null,excluded:Object.entries(o.excluded).map(([k,v])=>k+' '+v).join('、')})
    if(table==='offers15')for(const r of o.rounds)for(const e of r.invites)rows.push({...info,round:r.number,size:r.invites.length,candidate:e.student+' '+e.name,status:e.reply,detail:e.detail||null,reason:[r.why,e.reason].filter(Boolean).join('。'),created:r.at,at:e.at||null})
   }
  }
 }
 return rows.sort((a,b)=>b.created-a.created)
}
module.exports={handle,worker,report,stats,advance,priority}
