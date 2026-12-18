'use strict'

const {randomBytes}=require('node:crypto')
const {createEngine}=require('./meal.cjs')

const MAX_ROOMS=100, IDLE=2*60*60*1000, LIFETIME=24*60*60*1000, ONLINE=10000
const rooms=new Set(), sessions=new Map(), invitations=new Map()
function secret(){
 let key
 do {key=randomBytes(24).toString('base64url')} while(sessions.has(key)||invitations.has(key))
 return key
}
function expired(room,now){
 return now-room.last>=IDLE || now-room.created>=LIFETIME
}
function drop(room){
 rooms.delete(room)
 for(const token of room.tokens)if(token)sessions.delete(token)
 for(const key of room.invites)if(key)invitations.delete(key)
}
function sweep(now){
 for(const room of rooms){
  if(expired(room,now))drop(room)
  else room.engine.tick()
 }
}
// 整个服务只使用一个房间维护计时器；从集合删除后，不会有单独定时器保留该房间。
setInterval(()=>sweep(Date.now()),1000).unref()

function join(room,role,now){
 const token=secret()
 room.tokens[role]=token
 room.seen[role]=room.last=now
 sessions.set(token,{room,role})
 return token
}
function create(){
 const now=Date.now()
 sweep(now)
 if(rooms.size>=MAX_ROOMS)throw Error('临时房间已达上限，请稍后再试')
 const room={created:now,last:now,seen:[null,null,null],tokens:[],invites:[],engine:createEngine()}
 rooms.add(room)
 const token=join(room,0,now)
 for(let role=1;role<=2;role++){
  const key=secret()
  room.invites.push(key)
  invitations.set(key,{room,role})
 }
 return {token,invites:room.invites.slice()}
}
function claim(invite){
 const row=invitations.get(invite), now=Date.now()
 if(!row)throw Error('邀请无效、已使用或已过期')
 const {room,role}=row
 if(expired(room,now)){drop(room);throw Error('邀请已过期，请重新创建房间')}
 // 同步核销；在发出角色凭证前删除原邀请。
 invitations.delete(invite)
 room.invites[role-1]=null
 const token=join(room,role,now)
 return {token,role}
}
function session(token,now){
 const row=sessions.get(token)
 if(!row)throw Error('凭证无效或房间已过期，请重新加入')
 if(expired(row.room,now)){
  drop(row.room)
  throw Error('房间已过期，请重新加入')
 }
 return row
}
function object(data){
 if(!data || typeof data!=='object' || Array.isArray(data))throw Error('操作内容无效')
 return data
}
function restrict(view,role){
 // 伙伴仅看本人席位，不回传另一个候选人的档案、拒绝记录或协商结果。
 if(role){
  view.members=view.me?[view.me]:[]
  view.refused=view.refused.filter(id=>id===view.me?.id)
  if(view.chosen!==view.me?.id){view.helper=null;view.chosen=0;view.caseNote=false}
 }
 return structuredClone(view)
}
// 门面只捕获不透明凭证与角色，不持有引擎引用，过期后的旧门面也不能继续读写。
function scoped(token,role){
 function access(expected){
  if(expected!==role)throw Error('无权操作其他席位')
  return session(token,Date.now()).room.engine
 }
 return Object.freeze({
  view(as=role){return restrict(access(as).view(role),role)},
  act(as,data){
   const engine=access(as)
   object(data)
   if(typeof data.action!=='string')throw Error('操作类型无效')
   if(role && !['offer','pass','deliver','rate'].includes(data.action))throw Error('该操作仅限发起人')
   return restrict(engine.act(role,data),role)
  },
  summary(){return structuredClone(access(0).summary())},
  admin(data){return access(0).admin(structuredClone(object(data)))},
  reset(){return access(0).reset()}
 })
}
function get(token){
 const now=Date.now(), {room,role}=session(token,now)
 room.seen[role]=room.last=now
 return {
  role,engine:scoped(token,role),
  online:room.seen.map(t=>t!==null&&now-t<ONLINE),
  invites:role?[]:room.invites.slice()
 }
}
module.exports={create,claim,get}
