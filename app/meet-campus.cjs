'use strict'
const TT=require('./activity16.cjs')
const rooms=new WeakMap()
const categories={学习:['一起自习','互练英语口语','一起复习功课','练习答辩'],运动:['羽毛球','校园散步','一起慢跑','打篮球'],生活:['一起吃饭','逛校园集市','去买水果'],社交:['社团排练','玩桌游','拍校园照片'],其他:['交换闲书','志愿服务','画速写']}
const places=['图书馆','外语楼','体育馆','操场','一食堂','学生活动中心','教学楼','校园超市','南门广场','湖边茶室']
const kind=task=>Object.keys(categories).find(k=>categories[k].includes(task))
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
function attach(db,snap,data,now=Date.now()){
 let room=rooms.get(db)
 if(!room||db.durable&&db.meetState!==room.state){
  const state=db.meetState||TT.create()
  if(db.durable)db.meetState=state
  room={state,ids:new Map(Object.keys(state.profiles).map(id=>[id,db.seats[id]]))}
  rooms.set(db,room)
 }
 const {state,ids}=room,me=snap.me
 for(const [id,seat] of ids)if(!db.seats[id]||db.seats[id]!==seat&&!db.durable){
   state.items=state.items.filter(x=>!x.people.includes(id))
   ids.delete(id);delete state.profiles[id]
   delete state.matching?.[id];delete state.dailyLimits?.[id];delete state.preferences?.[id]
   for(const [key,ticket] of Object.entries(state.tickets||{}))if(ticket.owner===id)delete state.tickets[key]
 }
 ids.set(me,db.seats[me])
 const v=data.voice||{},person=snap.people.find(p=>p.id===me)
 TT.act(state,me,{op:'profile',pet:{i:TT.tone(Number.isInteger(v.i)?v.i:0),s:Number.isInteger(v.s)&&v.s>=0&&v.s<=8?v.s:3,n:person.name,vector:v.vector===true}},now)
 const available=id=>ids.has(id)&&id!==me&&snap.people.some(p=>p.id===id&&p.online)
 const x=data.appointment
 const allowed=(id,other)=>{
  const p=db.seats[id]?.privacy
  return !!db.seats[id]&&!p?.blocked?.includes(other)&&p?.meet!==false&&p?.place!==false
 }
 const free=(id,when,len)=>{
  const t=new Date(when+8*3600000),start=t.getUTCHours()*60+t.getUTCMinutes()
  return start+len<=1440&&!(db.seats[id].plan?.classes?.[(t.getUTCDay()+6)%7]||[]).some(([a,b])=>start<b&&a<start+len)&&!TT.conflict(state,id,when,len)
 }
 function validPair(owner,peer,when,len,skip){
  for(const [id,other] of [[owner,peer],[peer,owner]]){
   if(!id)continue
   check(allowed(id,other),'约见或地点授权未通过')
   check(Number.isSafeInteger(when)&&[15,30,60,90].includes(len),'请检查邀约时间')
   const t=new Date(when+8*3600000),start=t.getUTCHours()*60+t.getUTCMinutes()
   check(start+len<=1440&&!(db.seats[id].plan?.classes?.[(t.getUTCDay()+6)%7]||[]).some(([a,b])=>start<b&&a<start+len),'这个时段有课或跨天，请换一个时间')
   check(!TT.conflict(state,id,when,len,skip),'与已有日程冲突')
  }
 }
 const rate=(owner,peer)=>{
  const recent=state.items.filter(r=>r.people[0]===owner&&r.people[1]===peer&&now-r.created<3600000)
  return recent.length<Math.min(5,db.seats[peer].privacy?.limit??5)&&!recent.some(r=>r.state==='wait')
 }
 function invite(x){
  check(state.items.length<500,'本次演示的邀约已满')
  if(x.op==='campus'){
   const pref=state.preferences?.[me]||{}
   if(pref.off||!allowed(me))return
   const other=Object.keys(categories).filter(k=>k===state.matching?.[me]?.interest)
   const test=structuredClone(state)
   const row=TT.act(test,me,{op:'campus',scope:'all',interests:other,exclude:[me,...snap.people.filter(p=>p.online).map(p=>p.id),...(db.seats[me].privacy?.blocked||[])]},now)
   if(!row||!free(me,row.when,row.len)||!allowed(me,row.pets[1].id)||row.pets[1].id===me||snap.people.some(p=>p.online&&p.id===row.pets[1].id))return
   state.items.unshift(row);state.seq=test.seq;return
  }
  if(x.op==='claimLink'){
   const ticket=typeof x.ticket==='string'&&Object.hasOwn(state.tickets||{},x.ticket)&&state.tickets[x.ticket]
   check(ticket&&ticket.owner!==me&&ticket.exp>now,'请检查邀约码，或让朋友领取')
   validPair(ticket.owner,me,ticket.when,ticket.len)
   check(rate(ticket.owner,me),'请先处理上一份邀约或稍后再试')
   const row=TT.act(state,me,{op:'claimLink',ticket:x.ticket},now,id=>id===me)
   row.votes=[false,false]
   return
  }
  check(places.includes(x.where)&&kind(x.task),'请使用校园公共地点和活动')
  validPair(me,null,x.when,x.len)
  const action={op:x.op,task:x.task,kind:kind(x.task),when:x.when,len:x.len,where:x.where,ttl:900,fixed:false,approved:false,mode:'live'}
  if(x.op==='makeLink'){
   snap.invitationCode=TT.act(state,me,action,now).id;return
  }
  let peer=x.peer
  if(x.match===true){
   check(['东校区','西校区','南校区','北校区','主校区'].includes(x.area),'请选择校区')
   const can=id=>available(id)&&allowed(me,id)&&allowed(id,me)&&free(id,x.when,x.len)&&rate(me,id)
   return TT.act(state,me,{...action,match:true,area:x.area},now,can)
  }
  check(available(peer),'请选择在线伙伴')
  validPair(me,peer,x.when,x.len)
  check(rate(me,peer),'请先处理上一份邀约或稍后再试')
  TT.act(state,me,{...action,peer},now,available)
 }
 if(x){
  if(x.op==='prefs'){
   check(['东校区','西校区','南校区','北校区','主校区'].includes(x.area),'请选择校区')
   check(x.limit===null||Number.isInteger(x.limit)&&x.limit>=0&&x.limit<=99,'每日上限为 0 至 99')
   TT.act(state,me,{op:'matching',area:x.area,on:x.on,interest:x.interest,at:x.at},now)
   TT.act(state,me,{op:'dailyLimit',limit:x.limit},now)
   ;(state.preferences??={})[me]={off:x.off===true}
  }else if(['new','makeLink','claimLink','campus'].includes(x.op)){
   check(!x.mode||x.mode==='live','只能邀请真人同学')
   invite(x)
  }else{
   check(['change','confirm','decline','withdraw','done','cancel'].includes(x.op),'邀约操作无效')
   const row=state.items.find(r=>r.id===x.id&&r.people.includes(me))
   check(row,'未找到我的邀约')
   const other=row.people.find(id=>id!==me)
   const action={op:x.op,id:x.id,rev:x.rev}
   if(x.op==='change'||x.op==='confirm'){
    const editing=x.op==='change'
    if(row.incoming)check(allowed(me,row.pets[1].id),'约见或地点授权未通过')
    validPair(me,other,editing?x.when:row.when,editing?x.len:row.len,row.id)
    if(editing){
     check(!row.incoming&&places.includes(x.where),'请选择可改约的公共地点')
     check(row.log.length<60,'本次改约次数已满')
     Object.assign(action,{when:x.when,len:x.len,where:x.where,ttl:900,approved:false})
    }
   }
   TT.act(state,me,action,now,available)
  }
 }
 const view=TT.view(state,me,now)
 snap.meetPrefs={...view.matching,...state.preferences?.[me],daily:view.daily}
 snap.appointments=view.items.filter((r,i)=>i<100||r.state==='yes'||r.state==='wait').map(({id,me:k,pets,log,task,when,len,where,rev,state,votes,until,created,incoming})=>({id,me:k,pets,log,task,when,len,where,rev,state,votes,until,created,incoming:!!incoming}))
 return snap
}
// The model may append dialogue. Never send user profiles, issue votes or change terms.
async function discuss(store,name,snap,action,agent){
 const row=action.op==='change'?snap.appointments.find(x=>x.id===action.id):snap.appointments[0]
 if(!row||row.incoming||row.state!=='wait')return false
 const by=action.op==='claimLink'?0:row.me
 const {lines}=await agent.run({kind:'meeting',activity:row.task,from:TT.forms[row.pets[by].i],to:TT.forms[row.pets[1-by].i]})
 return store.change(name,db=>{
  const r=db.meetState?.items.find(x=>x.id===row.id&&x.created===row.created)
  const now=Date.now()
  if(!r||r.rev!==row.rev||r.state!=='wait'||r.until<=now||r.mode!=='live'||r.people[row.me]!==snap.me||r.log.at(-1)?.agent)return false
  for(const [i,text] of lines.entries()){
   r.log.push({text,agent:true,at:now,by:i?1-by:by,event:'discussion',state:r.state,when:r.when,where:r.where,len:r.len})
  }
  return true
 })
}
module.exports={attach,discuss}

