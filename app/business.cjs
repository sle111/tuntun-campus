'use strict'
const square=require('./square.js'),meet=require('./meet-campus.cjs')
const {identity}=require('./storage.cjs')
function syncJournal(d,snap,stars){
 const seat=d.seats[snap.me],book=seat.journal??={}
 const items=snap.orders.filter(o=>o.stage==='done'&&!o.seed&&[o.owner,o.helper].includes(snap.me))
 for(const o of items){
  const key=o.id+'@'+snap.me
  book[key]??={kind:o.kind||'meal',at:Date.parse(o.events.at(-1)?.at)||o.created,star:false}
 }
 for(const a of snap.appointments||[]){
  if(a.state==='done')book['meet-'+a.created+'-'+a.id+'@'+snap.me]??={kind:'activity',at:a.created,star:false}
 }
 if(Array.isArray(stars))for(const [k,v] of Object.entries(book))v.star=stars.includes(k)
 snap.journal=book
}
function act(store,name,token,data,relay,exam){
 const key=identity(token)
 return store.change(name,d=>{
  if(exam&&data.op==='list'&&!Object.values(d.seats).some(s=>s.key===key)){
   square.run(d,key,{op:'settings',start:0,end:24,min:1,maxDaily:15,building:3,enabled:true,distance:6,interest:'带饭',willing:90})
  }
  const result=square.run(d,key,data)
  if(exam&&!d.orders.some(o=>!o.seed))result.preflight=square.preflight(d)
  if(data.op==='list')meet.attach(d,result,data)
  const seat=d.seats[result.me]
  if(data.voice)seat.voice={i:Number.isInteger(data.voice.i)&&data.voice.i>=0&&data.voice.i<=8?data.voice.i:0,s:Number.isInteger(data.voice.s)&&data.voice.s>=0&&data.voice.s<=8?data.voice.s:3}
  if(data.trialTasks!==undefined){
   const guard=require('./12/guard.js'),rank=require('./15/rank.js')
   if(!Array.isArray(data.trialTasks)||data.trialTasks.length>10)throw Error('每轮最多测算十单')
   seat.trials=data.trialTasks.map(({food,place,time,fee})=>{
    if([food,place].some(x=>typeof x!=='string'||!x.trim()||x.length>38)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||typeof time!=='string'||guard.inspect(food+' '+place).stop||!Number.isInteger(fee)||fee<0||fee>50)throw Error('请使用虚构需求及公共地点')
    return rank.simulate({food,place,time,fee},{blocked:seat.privacy?.blocked||[],credit:result.creditScores||{}})
   })
  }
  if(data.trialTasks||data.wantTrials)result.trials=seat.trials||[]
  relay.register(d,result,seat.voice)
  syncJournal(d,result,data.journalStars)
  return relay.person(d,result)
 })
}
function saveDiary(store,name,token,id,text){
 const key=identity(token)
 store.change(name,d=>{
  const seat=Object.values(d.seats).find(s=>s.key===key)
  if(!seat?.journal||typeof id!=='string'||!Object.hasOwn(seat.journal,id))throw Error('当前席位无权更新这篇日记')
  seat.journal[id].text=text
 })
}
module.exports={act,saveDiary}
