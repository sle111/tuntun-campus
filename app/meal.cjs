const bridge=require('./bridge.cjs')
const {roster,example,parse}=require('./profiles.cjs')
const {randomUUID}=require('node:crypto')
// 旧局域网服务继续使用默认单例，临时房间使用独立引擎和账本。
function createEngine(B=bridge.createBridge()){
let state
function reset(){
 B.reset(state)
 state={id:randomUUID(),rev:0,stage:0,task:null,proposal:null,chosen:0,ratings:{},events:[],slots:[],invited:[],pool:[],refused:[],declined:[],round:0,target:null,seat:1}
}
reset()
function ensure(ok,text='进度已变化，请刷新后重试'){if(!ok)throw Error(text)}
function str(s,max){ensure(typeof s==='string'&&s.length<=max,'请检查输入长度');return s.trim()}
function card(x){
 ensure(x&&typeof x==='object','请填写任务卡')
 const t={food:str(x.food,80),place:str(x.place,50),time:str(x.time,5),fee:x.fee}
 ensure(t.food&&t.place&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)&&Number.isInteger(t.fee)&&t.fee>=0&&t.fee<=50,'请填齐餐品、地点、时间及 0–50 整数积分')
 return t
}
function log(type,from,to,payload,label=''){
 const {events,id}=state
 events.push({version:'1.0',taskId:id,id:id+'-'+(events.length+1),at:new Date().toISOString(),type,from,to,payload,label})
}
const agents=roster.map(profile=>({
 profile,
 receive(from,type,t){
  const {id,start,end,building,min}=profile
  log(type,from,id,t)
  if(type==='PARSE'){
   const data=parse(t.line);log('CARD',id,from,data,'小禾的豚豚整理了任务卡。');return data
  }
  if(type==='ASK'){
   const hour=Number(t.time.slice(0,2)),dist=Math.abs(building-Number(t.place.match(/\d+/)?.[0]||3))
   const reason=hour<start||hour>=end?'时段不合':t.fee<min?'低于预设积分':''
   log(reason?'PASS':'ELIGIBLE',id,from,{reason,dist})
   return reason?null:{id,dist}
  }
  const [ack,to]=({OWNER_OFFER:['OFFER','D00'],ACCEPT:['AGREED','D00'],DELIVER:['ARRIVED','D00'],RECEIVE:['RECEIVED',state.chosen],SCORE:['RATED',t.target]})[type]
  log(ack,id,to,t)
 }
}))
const agent=id=>agents[Number(id.slice(1))],who=id=>agent(id).profile.name
function pickTarget(x){
 const target=x.target??null
 ensure(target===null||roster.slice(1).some(r=>r.id===target),'请选择有效伙伴')
 const seat=x.seat??1
 ensure(!target||seat===1||seat===2,'请选择接单席位')
 return {target,seat:target?seat:1}
}
function identity(s,role){
 if(!role)return 'D00'
 return s.target?(s.seat===role?s.slots[0]:undefined):s.slots[role-1]
}
function invite(){
 const s=state
 s.slots=s.pool.slice(s.round*2,s.round*2+2);s.refused=[];s.roundStart=s.events.length;B.contact(s);for(const id of s.slots)agent(id).receive("D00","ASK",s.task)
 log('ROUND','D00','owner:D00',{round:s.round+1,ids:s.slots},s.target?'仅邀请 '+who(s.target)+'，请伙伴 '+(s.seat===1?'A':'B')+' 确认。':'20 位伙伴已预筛，'+s.pool.length+' 位合适。'+(s.slots.length?'正在问'+s.slots.map(who).join('、')+'。':'请调整时间或积分。'))
 for(const id of s.slots)log('INVITE','D00','owner:'+id,s.task)
}
function view(role){
 B.expire(state)
 const s=state,id=identity(s,role)
 const members=role?(id?[agent(id).profile]:[]):s.slots.map(id=>agent(id).profile)
 // 候选更换席位后，仅向伙伴返回当前轮本人的消息，避免跨席泄露旧提议。
 const latestInvite=s.roundStart??0
 return {caseNote:!!B.bank.caseNote,rank:role?[]:(s.rank||[]).filter(p=>s.slots.includes(p.id)).map(({id,reason})=>({id,reason})),id:s.id,rev:s.rev,stage:s.stage,task:role&&(!id||s.stage<2||s.chosen&&id!==s.chosen)?null:s.task,proposal:role&&s.chosen!==id?null:s.proposal,target:role&&!id?null:s.target,seat:role&&!id?null:s.seat,declined:role?[]:s.declined,chosen:role&&s.chosen!==id?0:s.chosen,ratings:role&&s.chosen!==id?{}:s.ratings,refused:role?s.refused.filter(k=>k===id):s.refused,round:s.round,more:s.pool.length>(s.round+1)*2,members,role,me:id?agent(id).profile:null,helper:s.chosen&&(!role||s.chosen===id)?agent(s.chosen).profile:null,example,roster:role?[]:roster.map(p=>B.buildingAllowed()?p:{...p,building:null}),
 events:role&&!id?[]:role?s.events.slice(latestInvite).filter(e=>[id,'owner:'+id].includes(e.to)||[id,'owner:'+id].includes(e.from)):s.events}
}
function act(role,x){
 const s=state,k=x.action,id=identity(s,role)
 B.guard(s,k,id,x);ensure(x.id===s.id&&x.rev===s.rev)
 const owner='owner:'+id
 if(k==='parse'){
  ensure(!role&&s.stage===0)
  const line=str(x.line,220);ensure(line,'先写下要带的餐品')
  s.task=agents[0].receive(owner,'PARSE',{line});s.stage=1
 }else if(k==='ask'){
  ensure(!role&&s.stage===1)
  const t=card(x.card)
  const {target,seat}=pickTarget(x)
  B.begin(s,t,target);s.task=t
  log('AUTHORIZE',owner,id,s.task,'小禾同意见面、公开交接点与积分冻结。')
  s.target=target;s.seat=seat;s.round=0;invite();s.stage=2
 }else if(k==='edit'||k==='next'){
  ensure(!role&&s.stage===2)
  if(k==='next')ensure(s.pool.length>(s.round+1)*2)
  for(const c of s.slots)log('CANCEL','D00',c,{})
  if(k==='edit'){B.refund(s,'修改前退回');s.stage=1;s.slots=[]}else{s.round++;invite()}
 }else if(k==='offer'||k==='pass'){
  ensure(role&&id&&s.stage===2&&!s.refused.includes(id))
  if(k==='pass'){s.refused.push(id);if(!s.declined.includes(id))s.declined.push(id);log('DECLINE',owner,'D00',{},who(id)+' 暂不方便。')}
  else{
   const t=card(x.card)
   ensure(t.food===s.task.food,'不能替发起人更换餐品')
   B.safe(t);s.chosen=id;s.proposal=t
   agent(id).receive(owner,'OWNER_OFFER',t)
   log('NOTICE',id,'owner:D00',t,who(id)+'：我可以顺路带，'+t.time+' 前在'+t.place+'见，'+t.fee+' 积分好吗？')
   s.stage=3
  }
 }else if(k==='accept'||k==='reject'){
  ensure(!role&&s.stage===3)
  if(k==='reject'){log('DECLINE',owner,s.chosen,{},'小禾未同意，重新询问。');s.stage=2;s.chosen=0;s.proposal=null}
  else{
   B.adjust(s,s.proposal);B.bank.status='进行中';B.bank.deadline=0;s.task=s.proposal;log('APPROVE',owner,id,s.task,'小禾确认了见面地点、时间和积分。')
   agent(s.chosen).receive('D00','ACCEPT',s.task)
   for(const c of s.slots)if(c!==s.chosen)log('CANCEL','D00',c,{})
   s.stage=4
  }
 }else if(k==='deliver'||k==='receive'){
  const delivery=k==='deliver'
  ensure(delivery?s.stage===4&&id===s.chosen:s.stage===5&&!role)
  if(!delivery)B.settle(s)
  agent(id).receive(owner,delivery?'DELIVER':'RECEIVE',s.task)
  log('NOTICE',id,delivery?'D00':s.chosen,s.task,delivery?who(id)+'：我到啦，记得来取餐。':'小禾：收到了，谢谢你！');s.stage++
 }else if(k==='rate'){
  ensure(s.stage===6&&(id===s.chosen||!role)&&!s.ratings[id])
  ensure(Number.isInteger(x.stars)&&x.stars>=1&&x.stars<=5)
  const r={stars:x.stars,note:str(x.note,70),target:role?'D00':s.chosen}
  s.ratings[id]=r;agent(id).receive(owner,'SCORE',r)
  if(Object.keys(s.ratings).length===2)s.stage=7
 }else throw Error('操作无效')
 s.rev++;return view(role)
}
return {view,act,reset,tick:()=>B.expire(state),admin:data=>B.admin(state,data),summary:()=>({s:view(0),bank:B.bank,used:B.used()})}
}
const legacy=createEngine(bridge)
setInterval(legacy.tick,1000).unref()
module.exports={...legacy,createEngine}
