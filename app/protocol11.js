// 11 号 A2A 消息协议：把主链订单事件整理成可校验、可脱敏的协商消息。
// 纯函数，不触碰时间源与平台 API；当前实现以 app/square.js 的事件为准。
;(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory()
  else root.Protocol11=factory()
})(globalThis,function(){
  'use strict'
  const VERSION='1.0',roles=['owner','helper','candidate','system']
  const check=(ok,reason)=>{if(!ok)throw Error(reason)}
  const copy=value=>JSON.parse(JSON.stringify(value))
  // 席位凭证形如 32 位十六进制（x-meal-seat 令牌），连同更长的十六进制串一律视为凭证。
  const hasToken=/\b[0-9a-f]{32,}\b/i,allTokens=/\b[0-9a-f]{32,}\b/gi
  const secretKey=/^(?:building|start|end|plan|busy|free|room|course|phone|privacy|inquiries|interest|min|minimum|willing|creditScores|creditMe|share|stars?|notes?|credits?|scores?|ratings?|token|seat|seatId|seatKey|key)$/i
  const secretName=/(?:token|secret|passw(?:or)?d|credential|x-meal-seat)/i
  const iso=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/

  // from 相对订单的角色：发起人（含 owner: 前缀的授权通道）、接单人、其他参与者为候选，square 与空串为系统。
  function role(o,from){
    const who=typeof from==='string'&&from.startsWith('owner:')?from.slice(6):from
    if(who===o.owner)return 'owner'
    if(who&&who===o.helper)return 'helper'
    if(who&&who!=='square'&&(o.events||[]).some(e=>e.from===from||e.from===who||e.to===who))return 'candidate'
    return 'system'
  }
  // 事件按序号转为消息：第 1 条 rev 为 0，之后每条 +1。界面文案 label 不进入协议。
  function messages(order){
    check(order&&typeof order==='object'&&typeof order.id==='string'&&order.id&&Array.isArray(order.events),'订单缺少编号或事件列表')
    return order.events.map((e,i)=>({version:VERSION,msgId:e.id,taskId:order.id,type:e.type,role:role(order,e.from),
      from:e.from,to:e.to,at:e.at,rev:i,payload:copy(e.payload??{})}))
  }
  function validate(list){
    const errors=[],seen=new Map()
    if(!Array.isArray(list))return {ok:false,errors:['消息列表必须是数组']}
    list.forEach((m,i)=>{
      const at=(n,t)=>`第 ${i+1} 条${t?`（${t}）`:''}：${n}`
      if(!m||typeof m!=='object'||Array.isArray(m))return errors.push(at('必须是对象'))
      const tag=typeof m.msgId==='string'?m.msgId:''
      if(m.version!==VERSION)errors.push(at(`version 应为 ${VERSION}`,tag))
      if(typeof m.msgId!=='string'||!m.msgId)errors.push(at('缺少 msgId'))
      else if(seen.has(m.msgId))errors.push(at(`msgId 与第 ${seen.get(m.msgId)+1} 条重复，同一请求只处理一次`,tag))
      else seen.set(m.msgId,i)
      if(typeof m.taskId!=='string'||!m.taskId)errors.push(at('缺少 taskId',tag))
      else if(tag&&!tag.startsWith(m.taskId+'-'))errors.push(at('msgId 应为 taskId 加连字符再加序号',tag))
      if(typeof m.type!=='string'||!/^[A-Z][A-Z_]*$/.test(m.type))errors.push(at('type 应为大写事件名',tag))
      if(!roles.includes(m.role))errors.push(at(`role 应为 ${roles.join(' / ')}`,tag))
      for(const k of ['from','to'])if(typeof m[k]!=='string')errors.push(at(`${k} 应为字符串`,tag))
      if(typeof m.at!=='string'||!iso.test(m.at)||Number.isNaN(Date.parse(m.at)))errors.push(at('at 应为 UTC ISO 8601 时间',tag))
      if(!Number.isSafeInteger(m.rev)||m.rev<0)errors.push(at('rev 应为非负整数',tag))
      if(!m.payload||typeof m.payload!=='object'||Array.isArray(m.payload))errors.push(at('payload 应为对象',tag))
    })
    return {ok:errors.length===0,errors}
  }
  function validInvite(m,o,me){
    if(!m||m.type!=='INVITE'||m.role!=='owner'||m.taskId!==o.id||m.from!==o.owner||m.to!==me||!validate([m]).ok)return false
    if(!o.urgency)return true
    const v=m.payload
    return o.auto&&o.stage==='open'&&o.invited.includes(me)&&!o.refused.includes(me)&&
      v.round===o.round&&v.urgency===o.urgency&&v.kind===o.kind&&v.food===o.food&&v.fee===o.fee&&
      v.time===o.time&&v.timeMode===o.timeMode&&v.place===o.place&&v.pickup===(o.pickup||o.canteen||'')
  }
  // 脱敏：按字段名移除星数、评语、信用分与凭证；整串即凭证的字段整个删除，嵌入文本中的凭证替换为 [已脱敏]。
  function scrub(v){
    if(Array.isArray(v))return v.map(scrub)
    if(v&&typeof v==='object'){
      const out={}
      for(const [k,x] of Object.entries(v)){
        if(secretKey.test(k)||secretName.test(k))continue
        const value=scrub(x)
        if(value!==undefined)out[k]=value
      }
      return out
    }
    if(typeof v==='string'&&hasToken.test(v))return /^[0-9a-f]{32,}$/i.test(v)?undefined:v.replace(allTokens,'[已脱敏]')
    return v
  }
  function redact(list){
    return scrub(copy(list))
  }
  // 三人协商的脱敏示例：发起人、接单人与婉拒的第三方候选，全部为虚拟数据，时间取固定虚拟时刻。
  function example(){
    const at=n=>'2025-01-01T04:00:'+String(n).padStart(2,'0')+'.000Z'
    const terms={canteen:'东区食堂',food:'热干面',place:'3号楼南门',dorm:'3号楼',time:'12:30',fee:5,kind:'meal'}
    const offered={...terms,place:'3号楼东门',fee:7},agreed={...offered,fee:6}
    const o={id:'SQ-demo-1',owner:'D00',helper:'D02',events:[
      {id:'SQ-demo-1-1',at:at(0),type:'AUTHORIZE',from:'owner:D00',to:'D00',payload:{...terms,timeMode:'demo'}},
      {id:'SQ-demo-1-2',at:at(1),type:'PUBLISH',from:'D00',to:'square',payload:terms},
      {id:'SQ-demo-1-3',at:at(2),type:'DECLINE',from:'D01',to:'D00',payload:{}},
      {id:'SQ-demo-1-4',at:at(3),type:'OFFER',from:'D02',to:'D00',payload:offered},
      {id:'SQ-demo-1-5',at:at(4),type:'SUGGEST',from:'D00',to:'owner:D00',payload:{base:5,offer:7,fee:6,place:'3号楼东门',time:'12:30',forOffer:'SQ-demo-1-4'}},
      {id:'SQ-demo-1-6',at:at(5),type:'COUNTER',from:'D00',to:'D02',payload:{...agreed,time:'12:20'}},
      {id:'SQ-demo-1-7',at:at(6),type:'OFFER',from:'D02',to:'D00',payload:agreed},
      {id:'SQ-demo-1-8',at:at(7),type:'AGREED',from:'D00',to:'D02',payload:agreed},
      {id:'SQ-demo-1-9',at:at(8),type:'ARRIVED',from:'D02',to:'D00',payload:{}},
      {id:'SQ-demo-1-10',at:at(9),type:'RECEIVED',from:'D00',to:'D02',payload:{}},
      {id:'SQ-demo-1-11',at:at(10),type:'RATED',from:'D00',to:'D02',payload:{target:'D02',stars:5,note:'准时送到，谢谢',at:at(10)}},
      {id:'SQ-demo-1-12',at:at(11),type:'RATED',from:'D02',to:'D00',payload:{target:'D00',stars:4,note:'',at:at(11)}}
    ]}
    return redact(messages(o))
  }
  // 11-B：原金额与新金额的差额。需补扣 topup、需退差 refund、不变 none。
  function amountDiff(base,next){
    for(const [name,v] of [['原金额',base],['新金额',next]])check(Number.isSafeInteger(v)&&v>=0,`${name}必须是非负整数`)
    const delta=next-base
    return {delta:Math.abs(delta),direction:delta>0?'topup':delta<0?'refund':'none'}
  }
  return Object.freeze({VERSION,messages,validate,validInvite,redact,example,amountDiff})
})
