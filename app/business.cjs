'use strict'
const square=require('./square.js'),meet=require('./meet-campus.cjs')
const {identity}=require('./storage.cjs')
function syncJournal(d,snap,stars){
 const seat=d.seats[snap.me],book=seat.journal??={}
 for(const o of snap.orders){
  const events=square.journalEvents(o,snap.me)
  if(!events.length)continue
  const key=o.id+'@'+snap.me
  const entry=book[key]??={kind:o.kind||'meal',star:false}
  entry.at=Date.parse(events.at(-1).at)||o.created
  // 旧摘要可能混入其他候选人的报价。重新生成时只发最终双方的消息。
  if(entry.successVersion!==1){
   if(entry.text)entry.needsRefresh=true
   entry.successVersion=1
  }
  for(const event of events){
   const value=d.messages?.[o.id+':'+event.id]
   if(value&&[event.from,event.to].includes(snap.me)&&[event.from,event.to].every(id=>id===o.owner||id===o.helper))event.diaryTurn=value
  }
 }
 for(const a of snap.appointments||[]){
  if(a.state==='done'&&a.pets.length===2){
   const entry=book['meet-'+a.created+'-'+a.id+'@'+snap.me]??={kind:'activity',star:false}
   entry.at=a.log.at(-1).at
  }
 }
 if(Array.isArray(stars))for(const [k,v] of Object.entries(book))v.star=stars.includes(k)
 snap.journal=Object.fromEntries(Object.entries(book).map(([id,entry])=>{
  if(!entry.needsRefresh)return [id,entry]
  const {text,needsRefresh,...visible}=entry
  return [id,visible]
 }))
}
function act(store,name,token,data,relay,exam,simulateStudents=false){
 const key=identity(token)
 if(data.trialTasks!==undefined)throw Error('已关闭批量测算，请在现场逐条发布')
 if(data.op==='dispatch15')return require('./dispatch15.cjs').handle(store,name,key,data)
 return store.change(name,d=>{
  if(simulateStudents&&!exam&&data.op==='list')require('./classmates.cjs').enable(d)
  const result=square.run(d,key,data)
  if(data.op==='list')meet.attach(d,result,data)
  const seat=d.seats[result.me]
  if(data.voice)seat.voice={prompt:require('./agent.cjs').voicePrompt(data.voice.prompt),i:Number.isInteger(data.voice.i)&&data.voice.i>=0&&data.voice.i<=8?data.voice.i:0,s:Number.isInteger(data.voice.s)&&data.voice.s>=0&&data.voice.s<=8?data.voice.s:3}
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
  delete seat.journal[id].needsRefresh
 })
}
module.exports={act,saveDiary}
