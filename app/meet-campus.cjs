'use strict'
// 共用总项目的在线席位，日程状态沿用 16 号邀约引擎，积分账本不接收邀约。
const TT=require('./activity16.cjs')
const rooms=new WeakMap()
const tasks=['一起自习','互练英语口语','羽毛球','校园散步','一起吃饭','社团排练']
const places=['图书馆','外语楼','体育馆','操场','一食堂','学生活动中心']
const check=(ok,msg)=>{if(!ok)throw Error(msg)}
function attach(db,snap,data,now=Date.now()){
 let room=rooms.get(db)
 if(!room){
  const state=db.meetState||TT.create()
  if(db.durable)db.meetState=state
  room={state,ids:new Map(Object.keys(state.profiles).map(id=>[id,db.seats[id]]))}
  rooms.set(db,room)
 }
 const {state,ids}=room,me=snap.me
 for(const [id,seat] of ids)if(db.seats[id]!==seat){
   state.items=state.items.filter(x=>!x.people.includes(id))
   ids.delete(id);delete state.profiles[id]
 }
 ids.set(me,db.seats[me])
 const v=data.voice||{},person=snap.people.find(p=>p.id===me)
 TT.act(state,me,{op:'profile',pet:{i:TT.tone(Number.isInteger(v.i)?v.i:0),s:Number.isInteger(v.s)&&v.s>=0&&v.s<=8?v.s:3,n:person.name}},now)
 const available=id=>ids.has(id)&&id!==me&&snap.people.some(p=>p.id===id&&p.online)
 const x=data.appointment
 if(x){
  check(['new','change','confirm','decline','withdraw','done','cancel'].includes(x.op),'邀约操作无效')
  const fresh=x.op==='new',edit=fresh||x.op==='change'
  const row=fresh?null:state.items.find(r=>r.id===x.id&&r.people.includes(me))
  check(fresh||row,'未找到我的邀约')
  const other=fresh?x.peer:row.people.find(id=>id!==me)
  if(fresh)check(available(other),'请选择在线伙伴')
  const action={op:x.op,id:x.id,rev:x.rev}
  if(edit||x.op==='confirm'){
    for(const id of [me,other]){
     const privacy=db.seats[id].privacy
     check(!privacy?.blocked?.includes(id===me?other:me)&&privacy?.meet!==false&&privacy?.place!==false,'约见或地点授权未通过')
     const when=edit?x.when:row.when,len=edit?x.len:row.len
     check(Number.isSafeInteger(when)&&[15,30,60,90].includes(len),'请检查邀约时间')
     const t=new Date(when+8*3600000),start=t.getUTCHours()*60+t.getUTCMinutes()
     check(start+len<=1440&&!db.seats[id].plan?.classes[(t.getUTCDay()+6)%7].some(([a,b])=>start<b&&a<start+len),'这个时段有课或跨天，请换一个时间')
    }
  }
  if(edit){
   check(places.includes(x.where)&&(!fresh||tasks.includes(x.task)),'请使用校园公共地点和活动')
   check(fresh||row.log.length<60,'本次改约次数已满')
   Object.assign(action,{mode:'live',peer:other,task:x.task,kind:'校园邀约',when:x.when,len:x.len,where:x.where,ttl:900,approved:false})
  }
  if(fresh){
   const recent=state.items.filter(r=>r.people[0]===me&&r.people[1]===other&&now-r.created<3600000)
   check(recent.length<Math.min(5,db.seats[other].privacy?.limit??5),'邀请过于频繁，请稍后再试')
   check(!recent.some(r=>r.state==='wait'),'请先处理与这位伙伴的上一份邀约')
   check(state.items.length<500,'本次演示的邀约已满')
  }
  TT.act(state,me,action,now,available)
 }
 snap.appointments=TT.view(state,me,now).items.slice(0,60).map(({id,me:k,pets,log,task,when,len,where,rev,state,votes,until,created})=>({id,me:k,pets,log,task,when,len,where,rev,state,votes,until,created}))
 return snap
}
module.exports={attach}

