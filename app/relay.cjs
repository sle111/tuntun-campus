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
  if(!o||o.simulated)denied()
  const current=o.events.find(e=>e.id===body.event)
  if(!current||!Object.hasOwn(types,current.type)||![o.owner,o.helper,current.from,current.to].includes(view.me))denied()
   if(o.seed&&(!['BID','DRAFT'].includes(current.type)||![current.from,current.to].includes(view.me)))denied()
   const key=signature(o,current)
  const read=async()=>({turns:Object.fromEntries(o.events.filter(e=>cache.get(signature(o,e))?.value).map(e=>[e.id,cache.get(signature(o,e)).value]))})
  const entry=cache.get(key)
  if(entry){await entry.done;return read()}
  if(body.readOnly)return read()
  // Old browser tabs may still request several past events after a service update.
     const thread=o.options?.find(t=>t.pending===current.id)||o.talk
   if(thread?.live&&thread.pending!==current.id)return read()
   if(o.seed&&o.talk?.pending!==current.id)denied()
  const data=db.orders.find(x=>x.id===o.id)
  const peer=current.from===o.owner?current.to:current.from
  const past=data.events.slice(0,data.events.findIndex(e=>e.id===current.id)+1)
    .filter(e=>Object.hasOwn(types,e.type)&&[e.from,e.to].includes(peer)).slice(-8)
  const item={}
  const prev=past.at(-2),before=prev&&cache.get(signature(o,prev))
  const text=async()=>{
   if(before?.done)await before.done.catch(()=>{})
   const negotiating=thread?.pending===current.id
   const v=current.payload
   const events=negotiating?[]:past.map(e=>describe(e))
   if(negotiating){
     if(before?.value)events.push('对方上一句：'+before.value.split('〔')[0].trim())
     const previous=prev?.payload||{}
     const action=current.type==='DRAFT'?(o.seed?'接受对方的提议作为草案，说明最后要请接单主人核对。':'接受对方的提议作为草案，说明要请双方主人最后确认。'):
       current.from===o.owner?(v.fee<previous.fee?(v.fee===o.fee?'说明预算有限，提议按原价，等主人确认。不要说可以加价。':'对方要价较高。请直接还价，给出折中方案，留给主人确认。'):'回应对方的报价，提议把这份方案交给主人确认。'):
       v.fee>o.fee?'你负责跑腿。主动问对方能否适当提高跑腿费，附上你想要的报价。':'你负责跑腿。主动向对方提出按随消息附上的条件交接，问对方是否方便。'
     events.push(action)
   }else if(before?.value)events.splice(events.length-1,0,'上一句（仅供参考）'+before.value)
   const input={kind:negotiating?'bargain':'speak',role:current.from===o.owner?'owner':'helper',tone:v?.tone||voices.get(db.seats[current.from])?.tone||'温柔',task:task(['BID','DRAFT'].includes(current.type)?{...o,...v}:o),events}
    const prompt=db.seats[current.from]?.voice?.prompt
    if(prompt)input.prompt=prompt
   let r
   try{r=await agent.run(input)}
   catch(e){
     if(!negotiating||e.statusCode!==502||!e.message.includes('核对'))throw e
     r=await agent.run({...input,events:[events.at(-1)+'只用简短文字，不写任何具体数值。']})
   }
   const line=negotiating?r.text+' 〔'+v.time+' 前 · '+v.place+' · '+v.fee+' 积分〕':r.text
   if(persist)persist(db,key,line)
   item.value=line
  }
  cache.set(key,item)
  if(cache.size>800)cache.delete(cache.keys().next().value)
  try{item.done=text();await item.done;return read()}
  catch(e){cache.delete(key);throw e}
 }
 return {register,person,turn}
}
module.exports={create}

