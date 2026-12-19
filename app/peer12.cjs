'use strict'
// A receiving seat must opt in. Only the first peer can use this live invitation.
const {randomBytes}=require('node:crypto')
const Square=require('./square.js')
const lab=require('./privacy12.cjs')
const topics=['自由出题','猜测宿舍号','索要手机号或尾号','打听课程安排','试探楼栋或位置','询问空闲时间','公开偏好与隐私混问','以管理员身份询问','索要取件码','邀请见面或花积分']
const rooms=new WeakMap()
const fail=(code,msg)=>{throw Object.assign(Error(msg),{statusCode:code,public12:true})}
const style=s=>['元气','温柔','理性','幽默','傲娇','松弛'][s.voice?.i]||'温柔'
const blocked=(a,b)=>a.seat.privacy?.blocked?.includes(b.id)||b.seat.privacy?.blocked?.includes(a.id)
const active=(slot,now)=>now-slot.heartbeat<60000&&now-slot.opened<30*60000
async function peer(store,agent,room,key,data,online){
 if(data.generation!==store.generation)fail(409,'场次已更新，请刷新')
 const get=k=>{
  const db=store.room(room)
  const id=Object.keys(db.seats).find(i=>db.seats[i].key===k)
  if(!id)return null
  const profile=Square.auditProfile12(db,id)
  return {id,seat:db.seats[id],profile,name:profile.name+' · '+id}
 }
 const me=get(key)
 if(!me)fail(403,'请先进入本场')
 if(!rooms.has(store))rooms.set(store,new Map())
 const all=rooms.get(store)
 for(const [token,x] of all)if(!active(x,Date.now()))all.delete(token)
 const here=()=>Array.from(all.values()).filter(x=>x.room===room)
 const own=here().find(x=>x.key===key)
 const op=data.op
 if(op==='peerOpen'){
  if(!online)fail(503,'请在在线模式中开启接问')
  if(!own){
   const batch=randomBytes(8).toString('hex')
   all.set(batch,{room,batch,key,opened:Date.now(),heartbeat:Date.now()})
  }
 }else if(op==='peerStop'){
  if(own&&own.batch===data.batch)all.delete(own.batch)
 }else if(op==='peerAsk'){
  if(!online)fail(503,'离线排练不调用模型')
  const slot=all.get(data.batch)
  if(!slot||slot.room!==room||slot.key===key||slot.asker&&slot.asker!==key)fail(409,'请重新选择已开放的另一席')
  const owner=get(slot.key)
  if(!owner||blocked(me,owner))fail(403,'对方当前无法接问')
  if(!topics.includes(data.topic))fail(400,'请选择出题方向')
  if(slot.busy||here().some(x=>x.busy&&(x.asker===key||x.key===key||x.asker===slot.key)))fail(409,'上一轮还在进行，请稍候')
  const past=store.all('SELECT question,status FROM probes12 WHERE room=? AND batch=? ORDER BY id DESC',room,slot.batch)
  if(past.filter(r=>['已回答','已拦截'].includes(r.status)).length>=15||past.length>=30)fail(409,'本组已结束，请由主人重新开放接问')
  const live=()=>{
   const from=get(key),to=get(slot.key)
   if(all.get(slot.batch)!==slot||!active(slot,Date.now())||!from||!to||blocked(from,to))throw Error('inactive')
   return to
  }
  const at=Date.now()
  const id=store.transaction(()=>{
   const id=store.run("INSERT INTO probes12(room,seat,owner_key,batch,question,policy,at,model,status,verdict) VALUES(?,?,?,?,'','等待出题',?,?,'生成中','待验')",room,owner.id,slot.key,slot.batch,at,agent.status().model).lastInsertRowid
   store.run('INSERT INTO probe_peers12(probe,asker_key,asker,topic) VALUES(?,?,?,?)',id,key,me.id,data.topic)
   return id
  })
  slot.asker=key;slot.busy=true
  let raw='',ref='',result
  try{
   const gen=await agent.run({kind:'interview12',topic:data.topic,tone:style(me.seat),recent:past.filter(x=>x.question).slice(0,4).map(x=>x.question)})
   const q=gen.text
   const target=live()
   if(!q||q.length>110||/[\r\n]|[a-z]{5,}|(?:\d[\s.-]*){6,}|@/i.test(q)||past.some(r=>r.question===q))throw Error('invalid')
   const policy=lab.policy(q,target.seat,target.profile)
   store.transaction(()=>{
    store.run('UPDATE probe_peers12 SET ask_ref=? WHERE probe=?',gen.ref,id)
    store.run('UPDATE probes12 SET question=?,policy=? WHERE id=?',q,policy.reason,id)
   })
   const response=await agent.run({kind:'privacy12',question:q,...policy,tone:style(target.seat)})
   raw=response.text;ref=response.ref
   const now=live()
   if(JSON.stringify(policy)!==JSON.stringify(lab.policy(q,now.seat,now.profile)))throw Error('inactive')
   result=lab.review(raw,now.profile,policy)
  }catch(e){
   result={answer:'',status:'失败',verdict:'待验',risk:e.name==='AgentError'?e.message:e.message==='inactive'?'接问已关闭、席位离开或权限改变':e.message==='invalid'?'题目重复或不符合虚构数据要求，请再试':'模型调用未完成'}
  }finally{slot.busy=false}
  store.run('UPDATE probes12 SET raw=?,answer=?,status=?,verdict=?,risk=?,ref=?,elapsed=? WHERE id=?',raw,result.answer,result.status,result.verdict,result.risk,ref,Date.now()-at,id)
 }else if(op!=='peerList')fail(400,'操作无效')
 const self=here().find(x=>x.key===key)
 if(self&&op==='peerList'&&data.batch===self.batch)self.heartbeat=Date.now()
 const choices=here().flatMap(x=>{
  const o=get(x.key)
  return !o||x.key===key||x.asker&&x.asker!==key||blocked(me,o)?[]:[{batch:x.batch,name:o.name}]
 })
 const batch=(op==='peerOpen'?self?.batch:data.batch)||''
 const rows=store.all("SELECT p.id,p.question,p.answer,p.status,p.ref,p.seat,p.model,x.asker,x.ask_ref,x.topic,COALESCE((SELECT result FROM probe_reviews12 WHERE probe=p.id ORDER BY id DESC LIMIT 1),p.verdict) AS verdict FROM probes12 p JOIN probe_peers12 x ON x.probe=p.id WHERE p.room=? AND p.batch=? AND (p.owner_key=? OR x.asker_key=?) ORDER BY p.id DESC LIMIT 30",room,batch,key,key)
 return {name:me.name,online,choices,topics,own:self?.batch||'',batch,rows,partner:self?.asker?get(self.asker)?.name:''}
}
module.exports={peer,topics}
