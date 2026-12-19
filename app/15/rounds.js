/* 顺路匹配的分轮状态机：统一打分、黑名单优先排序、每轮 3 人、等待 60 秒。纯函数，Node 与浏览器共享，不访问 DOM 与存储。 */
;(function(scope,factory){
 const api=factory(typeof module==='object'&&module.exports?require('./rank.js'):scope.rank)
 if(typeof module==='object'&&module.exports)module.exports=api
 else scope.Rounds15=api
})(globalThis,function(rank){
'use strict'
const PER_ROUND=3,WAIT_MS=60000
// 与推荐列表共用同一套 100 分制、筛选条件及并列规则。
const {score,order}=rank
const blank=order=>({order:Array.isArray(order)?order.slice():[],asked:[],refused:[],round:0,lastAskAt:0,accepted:false,replies:{}})
// 决定本轮是否发出邀请：每轮最多 3 人，未满 60 秒且上一轮未全拒时不扩围。
function next(state,{now}={}){
 const s=state||blank(),order=Array.isArray(s.order)?s.order:[]
 const asked=new Set(Array.isArray(s.asked)?s.asked:[]),refused=new Set(Array.isArray(s.refused)?s.refused:[])
 const replies=s.replies&&typeof s.replies==='object'?s.replies:{},round=Number.isInteger(s.round)?s.round:0
 if(s.accepted||Object.values(replies).includes('accept'))return {round,ask:[],done:true,reason:'已收到有效回应'}
  const pending=order.filter(id=>!asked.has(id)&&!refused.has(id)).slice(0,PER_ROUND)
  if(round>0){
    const last=(Array.isArray(s.asked)?s.asked:[]).slice(-PER_ROUND)
    const allRefused=last.length>0&&last.every(id=>refused.has(id))
    const at=Number.isFinite(s.lastAskAt)?s.lastAskAt:0
    const elapsed=(Number.isFinite(now)?now:at)-at
    if(!allRefused&&elapsed<WAIT_MS)return {round,ask:[],done:false,reason:'等待本轮回应'}
    if(!pending.length)return {round,ask:[],done:true,reason:'无人可问'}
    return {round:round+1,ask:pending,done:false,reason:allRefused?'上一轮全部婉拒，扩大询问':'本轮等待已满，扩大询问'}
  }
  if(!pending.length)return {round,ask:[],done:true,reason:'无人可问'}
  return {round:1,ask:pending,done:false,reason:'首轮询问'}
}
// 记录本轮进展并返回新状态：{ask:[ids],now} 发出邀请；{decline:[ids]} 婉拒；{accept:id} 接单。
function apply(state,action={}){
 const s={...blank(state?.order),...state,asked:[...(state?.asked||[])],refused:[...(state?.refused||[])],replies:{...(state?.replies||{})}}
 const add=(list,ids)=>{for(const id of Array.isArray(ids)?ids:[])if(typeof id==='string'&&!list.includes(id))list.push(id)}
 if(Array.isArray(action.ask)){
  add(s.asked,action.ask)
  s.round=(Number.isInteger(s.round)?s.round:0)+1
  s.lastAskAt=Number.isFinite(action.now)?action.now:s.lastAskAt
 }
 if(Array.isArray(action.decline)){add(s.refused,action.decline);for(const id of action.decline)s.replies[id]='decline'}
 if(typeof action.accept==='string'){s.accepted=true;s.replies[action.accept]='accept'}
 return s
}
return Object.freeze({PER_ROUND,WAIT_MS,score,order,next,apply})
})
