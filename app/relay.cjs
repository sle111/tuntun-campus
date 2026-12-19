'use strict'
// Only a participant with a visible event may request a turn. Dialogue cannot mutate the ledger.
const square=require('./square.js')
const types={BID:'提出方案，主人还未确认',DRAFT:'条件拟定，等双方主人确认',INVITE:'发出邀请',OFFER:'接单方提出约定',DECLINE:'婉拒',COUNTER:'发起方提出改约',AGREED:'双方确认约定',ARRIVED:'已到达',RECEIVED:'已签收放款'}
const tones=['元气','温柔','理性','幽默','傲娇','松弛']
const task=o=>({food:o.food,pickup:o.pickup||o.canteen||'',place:o.place,time:o.time,fee:o.fee,kind:o.kind})
function describe(e){
 const p=e.payload||{}
 return [types[e.type],p.time,p.place,p.fee!=null?p.fee+'积分':''].filter(Boolean).join(' · ')
}
function create(agent,persist){
 const caches=new WeakMap(),voices=new WeakMap()
 const signature=(o,e)=>o.id+':'+e.id
 function register(db,snap,settings){
  const seat=db.seats[snap.me]
  if(!seat||!settings)return
  voices.set(seat,{tone:tones[settings.i]||tones[0],skin:Number.isInteger(settings.s)&&settings.s>=0&&settings.s<=8?settings.s:3})
 }
 function person(db,snap){
  snap.people.forEach(p=>{
   const profile=db.seats[p.id]?.voice
   const voice=voices.get(db.seats[p.id])||(profile&&{tone:tones[profile.i]||tones[0],skin:profile.s})
   if(voice){p.tone=voice.tone;p.skin=voice.skin}
  })
  return snap
 }
 async function turn(db,token,body){
  if(!caches.has(db))caches.set(db,new Map(Object.entries(db.messages||{}).map(([id,value])=>[id,{value}])))
  const cache=caches.get(db)
  const view=square.run(db,token,{op:'list'})
  const o=view.orders.find(x=>x.id===body.id)
  const denied=()=>{throw Object.assign(Error('该对话不可用'),{name:'AgentError',statusCode:403})}
  if(!o||o.seed||o.simulated)denied()
  const current=o.events.find(e=>e.id===body.event)
  if(!current||!Object.hasOwn(types,current.type)||![o.owner,o.helper,current.from,current.to].includes(view.me))denied()
  const key=signature(o,current)
  const read=async()=>({turns:Object.fromEntries(o.events.filter(e=>cache.get(signature(o,e))?.value).map(e=>[e.id,cache.get(signature(o,e)).value]))})
  const entry=cache.get(key)
  if(entry){await entry.done;return read()}
  if(body.readOnly)return read()
  const data=db.orders.find(x=>x.id===o.id)
  const peer=current.from===o.owner?current.to:current.from
  const past=data.events.slice(0,data.events.findIndex(e=>e.id===current.id)+1)
    .filter(e=>Object.hasOwn(types,e.type)&&[e.from,e.to].includes(peer)).slice(-8)
  const item={}
  const prev=past.at(-2),before=prev&&cache.get(signature(o,prev))
  const text=async()=>{
   if(before?.done)await before.done.catch(()=>{})
   const events=past.map(e=>describe(e))
   if(before?.value)events.splice(events.length-1,0,'上一句（仅供参考）'+before.value)
   const r=await agent.run({kind:'speak',role:current.from===o.owner?'owner':'helper',tone:current.payload?.tone||voices.get(db.seats[current.from])?.tone||'温柔',task:task(['BID','DRAFT'].includes(current.type)?{...o,...current.payload}:o),events})
   if(persist)persist(db,key,r.text)
   item.value=r.text
  }
  cache.set(key,item)
  if(cache.size>800)cache.delete(cache.keys().next().value)
  try{item.done=text();await item.done;return read()}
  catch(e){cache.delete(key);throw e}
 }
 return {register,person,turn}
}
module.exports={create}

