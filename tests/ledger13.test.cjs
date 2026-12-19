'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const L=require('../app/13/ledger.js')
const T=1750000000000
const OWNER='D00',HELPER='D01'
// 与 square.js 事件对应的流水：eventId 取事件 id 或固定动作名，at 由调用方传入。
const entry=(orderId,type,seat,other,amount,eventId=type,at=T)=>({orderId,eventId,type,seat,other,amount,at,simulated:false})
// 调用方按东八区日键累计今日已冻结净额（退款即恢复额度）。
const spentToday=(l,seat,now)=>l.entries.filter(e=>e.seat===seat&&!e.simulated&&L.dayKey(e.at)===L.dayKey(now))
 .reduce((n,e)=>n+(e.type==='FREEZE'?e.amount:e.type==='REFUND'?-e.amount:0),0)

test('13-4 · 限额与超时常量固定，空账本可 JSON 往返',()=>{
 assert.deepEqual(L.create(),{entries:[]})
 assert.deepEqual(JSON.parse(JSON.stringify(L.create())),{entries:[]})
 assert.deepEqual(L.LIMITS,{order:50,daily:150})
 assert.equal(L.TTL_OPEN_MS,15*60*1000)
 assert.equal(L.ROUND_MS,60*1000)
 for(const name of ['create','post','sums','reconcile','dayKey','canSpend','shouldTimeout','timeoutAction','canOpenDispute','canResolve','resolve'])
  assert.equal(typeof L[name],'function',name)
})

test('13-4 · 下单冻结、改价补扣、签收放款后对账通过，各方金额归位',()=>{
 const l=L.create()
 assert.equal(L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',5)),true)
 assert.equal(l.entries[0].key,'SQ-1|FREEZE|FREEZE|D00')
 const order={id:'SQ-1',owner:OWNER,helper:'',fee:5,stage:'open',simulated:false}
 assert.deepEqual(L.reconcile(l,[order]),{ok:true,problems:[]})
 assert.deepEqual(L.sums(l,OWNER),{frozen:5,spent:0,received:0})
 // 对方报价 7 积分，发起人确认：补扣差价 2
 assert.equal(L.post(l,entry('SQ-1','TOPUP',OWNER,'escrow',2,'accept')),true)
 Object.assign(order,{helper:HELPER,fee:7,stage:'accepted'})
 assert.deepEqual(L.sums(l,OWNER),{frozen:7,spent:0,received:0})
 assert.equal(L.reconcile(l,[order]).ok,true)
 assert.deepEqual(L.reconcile(l,[{...order,fee:5}]),{ok:false,problems:['SQ-1：进行中单冻结净额应为 5，实际 7']})
 assert.deepEqual(L.reconcile(l,[{...order,stage:'done'}]),{ok:false,problems:['SQ-1：已了结单冻结净额应为 0，实际 7']})
 // 签收放款 7 给接单人
 assert.equal(L.post(l,entry('SQ-1','RELEASE',OWNER,HELPER,7,'receive')),true)
 order.stage='done'
 assert.deepEqual(L.reconcile(l,[order]),{ok:true,problems:[]})
 assert.deepEqual(L.sums(l,OWNER),{frozen:0,spent:7,received:0})
 assert.deepEqual(L.sums(l,HELPER),{frozen:0,spent:0,received:7})
 assert.deepEqual(JSON.parse(JSON.stringify(l)),l)
})

test('13-4 · 重复流水按 key 去重返回 false 且总额不变，非法金额抛错不留半笔',()=>{
 const l=L.create()
 assert.equal(L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',5)),true)
 const before=JSON.stringify(l)
 assert.equal(L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',5)),false)
 assert.equal(JSON.stringify(l),before)
 for(const amount of [0,-1,1.5,'3',NaN,undefined])
  assert.throws(()=>L.post(l,entry('SQ-1','TOPUP',OWNER,'escrow',amount,'x')),/正整数/,'amount='+String(amount))
 assert.throws(()=>L.post(l,entry('SQ-1','FREEZE',OWNER,HELPER,1,'x')),/托管/)
 assert.throws(()=>L.post(l,entry('SQ-1','RELEASE',OWNER,'escrow',1,'x')),/对方/)
 assert.throws(()=>L.post(l,{...entry('SQ-1','FREEZE',OWNER,'escrow',1,'x'),at:'now'}),/时间/)
 assert.throws(()=>L.post(l,entry('SQ-1','PAY',OWNER,'escrow',1,'x')),/类型/)
 assert.equal(l.entries.length,1)
 assert.deepEqual(L.sums(l,OWNER),{frozen:5,spent:0,received:0})
})

test('13-2 · 撤销退款、超时退款、争议退款、争议放款四种终态各只有一次资金去向',()=>{
 const base=()=>({id:'SQ-1',owner:OWNER,helper:HELPER,fee:6,stage:'accepted',simulated:false})
 const flows={
  '撤销退款':o=>{o.stage='cancelled';return entry(o.id,'REFUND',OWNER,'escrow',6,'cancel')},
  '超时退款':o=>{
   Object.assign(o,{stage:'open',helper:'',created:T})
   assert.equal(L.shouldTimeout(o,T+L.TTL_OPEN_MS),true)
   const act=L.timeoutAction(o);assert.equal(act.refund,true)
   o.stage='cancelled';return entry(o.id,'REFUND',OWNER,'escrow',6,'timeout')
  },
  '争议退款':o=>{
   assert.equal(L.canOpenDispute(o,OWNER).ok,true);o.dispute={by:OWNER,at:T,reason:'送错地点'}
   assert.equal(L.canResolve(o,'D02','reviewer').ok,true)
   assert.equal(L.resolve(o,'refund').refund,true)
   o.dispute.resolution={decision:'refund',by:'D02',at:T};o.stage='cancelled'
   return entry(o.id,'REFUND',OWNER,'escrow',6,'dispute')
  },
  '争议放款':o=>{
   assert.equal(L.canOpenDispute(o,HELPER).ok,true);o.dispute={by:HELPER,at:T,reason:'对方不确认'}
   assert.equal(L.canResolve(o,'D02','reviewer').ok,true)
   assert.equal(L.resolve(o,'release').refund,false)
   o.dispute.resolution={decision:'release',by:'D02',at:T};o.stage='done'
   return entry(o.id,'RELEASE',OWNER,HELPER,6,'dispute')
  }
 }
 for(const [name,make] of Object.entries(flows)){
  const o=base(),l=L.create(),final=make(o)
  assert.equal(L.post(l,entry(o.id,'FREEZE',OWNER,'escrow',6)),true)
  assert.equal(L.post(l,final),true,name)
  const finals=l.entries.filter(e=>['REFUND','RELEASE'].includes(e.type))
  assert.equal(finals.length,1,name)
  assert.deepEqual(L.sums(l,OWNER),{frozen:0,spent:o.stage==='done'?6:0,received:0},name)
  assert.deepEqual(L.sums(l,HELPER),{frozen:0,spent:0,received:o.stage==='done'?6:0},name)
  assert.deepEqual(L.reconcile(l,[o]),{ok:true,problems:[]},name)
  // 同一动作重放：key 相同被去重；换个事件名再记一笔也会被拒绝
  assert.equal(L.post(l,final),false,name)
  assert.throws(()=>L.post(l,entry(o.id,'RELEASE',OWNER,HELPER,6,'again')),/已了结/,name)
  assert.throws(()=>L.post(l,entry(o.id,'REFUND',OWNER,'escrow',6,'again')),/已了结/,name)
  assert.equal(l.entries.length,2,name)
 }
})

test('13-3 · 限额或余额不足的改价在记账前被拒绝，账本条目数不变',()=>{
 const l=L.create()
 assert.equal(L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',5)),true)
 const before=l.entries.length
 // 调用方接入时的顺序：先限额、再余额，通过后才 post
 const reprice=(o,newFee,balance,dailySpent)=>{
  const diff=newFee-o.fee
  if(diff>0){
   const r=L.canSpend({fee:diff,dailySpent})
   if(!r.ok)return r
   if(balance<diff)return {ok:false,reason:'可用积分不足'}
   L.post(l,entry(o.id,'TOPUP',OWNER,'escrow',diff,'accept'))
  }else if(diff<0)L.post(l,entry(o.id,'REFUND_DIFF',OWNER,'escrow',-diff,'accept'))
  else return {ok:true,reason:''}
  o.fee=newFee
  return {ok:true,reason:''}
 }
 const o={id:'SQ-1',fee:5}
 const limited=reprice(o,50,300,148)
 assert.equal(limited.ok,false);assert(limited.reason.includes('每日 150'))
 assert.equal(l.entries.length,before)
 const poor=reprice(o,10,2,0)
 assert.equal(poor.ok,false);assert.equal(poor.reason,'可用积分不足')
 assert.equal(l.entries.length,before)
 assert.equal(reprice(o,5,0,0).ok,true)
 assert.equal(l.entries.length,before,'改价不变不记账')
 assert.equal(reprice(o,8,300,0).ok,true)
 assert.equal(l.entries.length,before+1)
 assert.deepEqual(L.sums(l,OWNER),{frozen:8,spent:0,received:0})
 // 还价降价退差
 assert.equal(reprice(o,6,0,0).ok,true)
 assert.equal(l.entries.length,before+2)
 assert.deepEqual(L.sums(l,OWNER),{frozen:6,spent:0,received:0})
})

test('13-3 · 单笔与每日限额的边界、东八区日键、退款后额度恢复',()=>{
 assert.deepEqual(L.canSpend({fee:50,dailySpent:100}),{ok:true,reason:''})
 assert.equal(L.canSpend({fee:0,dailySpent:150}).ok,true,'零积分允许')
 assert.equal(L.canSpend({fee:0}).ok,true)
 const daily=L.canSpend({fee:50,dailySpent:101})
 assert.equal(daily.ok,false);assert(daily.reason.includes('每日 150'))
 assert.equal(L.canSpend({fee:1,dailySpent:150}).ok,false)
 const single=L.canSpend({fee:51,dailySpent:0})
 assert.equal(single.ok,false);assert(single.reason.includes('单笔 50'))
 for(const fee of [-1,2.5,'5',NaN,undefined])assert.equal(L.canSpend({fee}).ok,false,'fee='+String(fee))
 assert.throws(()=>L.canSpend({fee:1,dailySpent:-1}),/额度/)
 // 东八区自然日：UTC 15:59:59 是北京 23:59:59，再过一秒进入次日
 const t=Date.UTC(2024,0,1,15,59,59)
 assert.equal(L.dayKey(t),String(Math.floor((t+8*3600000)/86400000)))
 assert.equal(L.dayKey(t),L.dayKey(t-8*3600000+1))
 assert.notEqual(L.dayKey(t),L.dayKey(t+1000))
 // 退款后额度由调用方按日键重新累计：当日已冻结 120，再花 31 超限；退回后恢复到可花满 50
 const l=L.create()
 L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',120,'publish',t-3600000))
 L.post(l,entry('SQ-0','FREEZE',OWNER,'escrow',40,'publish',t-86400000))
 assert.equal(spentToday(l,OWNER,t),120)
 assert.equal(L.canSpend({fee:30,dailySpent:spentToday(l,OWNER,t)}).ok,true)
 assert.equal(L.canSpend({fee:31,dailySpent:spentToday(l,OWNER,t)}).ok,false)
 assert.equal(L.canSpend({fee:50,dailySpent:spentToday(l,OWNER,t)}).ok,false)
 L.post(l,entry('SQ-1','REFUND',OWNER,'escrow',120,'cancel',t))
 assert.equal(spentToday(l,OWNER,t),0)
 assert.equal(L.canSpend({fee:50,dailySpent:spentToday(l,OWNER,t)}).ok,true)
 assert.equal(L.canSpend({fee:50,dailySpent:spentToday(l,OWNER,t+8*3600000)}).ok,true,'次日重新计算')
})

test('13-1 · 等待接单满 15 分钟才超时，已接单不误退，重复判断与重复退款幂等',()=>{
 const o={id:'SQ-1',created:T,stage:'open',fee:4}
 assert.equal(L.shouldTimeout(o,T),false)
 assert.equal(L.shouldTimeout(o,T+L.TTL_OPEN_MS-1),false)
 assert.equal(L.shouldTimeout(o,T+L.TTL_OPEN_MS),true)
 assert.equal(L.shouldTimeout(o,T+L.TTL_OPEN_MS),true)
 for(const stage of ['offered','counter'])assert.equal(L.shouldTimeout({...o,stage},T+L.TTL_OPEN_MS),true,stage)
 for(const stage of ['accepted','delivered','done','cancelled'])assert.equal(L.shouldTimeout({...o,stage},T+10*L.TTL_OPEN_MS),false,stage)
 const pending=L.timeoutAction({...o,stage:'counter'})
 assert.equal(pending.refund,true);assert(pending.note.includes('到期时未确认的报价一并作废'))
 const plain=L.timeoutAction(o)
 assert.equal(plain.refund,true);assert(!plain.note.includes('一并作废'))
 // 超时处理两次：第二次 shouldTimeout 为 false（已结束），同 key 退款也被去重
 const l=L.create(),now=T+L.TTL_OPEN_MS+1
 L.post(l,entry('SQ-1','FREEZE',OWNER,'escrow',4))
 assert.equal(L.shouldTimeout(o,now),true)
 L.post(l,entry('SQ-1','REFUND',OWNER,'escrow',4,'timeout',now))
 o.stage='cancelled'
 assert.equal(L.shouldTimeout(o,now),false)
 assert.equal(L.post(l,entry('SQ-1','REFUND',OWNER,'escrow',4,'timeout',now)),false)
 assert.equal(l.entries.length,2)
 assert.deepEqual(L.sums(l,OWNER),{frozen:0,spent:0,received:0})
 assert.deepEqual(L.reconcile(l,[{...o,owner:OWNER,helper:'',simulated:false}]),{ok:true,problems:[]})
})

test('13-2 · 争议仅限双方在已接未签收时开启一次；裁决仅限非当事人复核席且不可重复',()=>{
 const o={id:'SQ-1',owner:OWNER,helper:HELPER,stage:'accepted'}
 const stranger=L.canOpenDispute(o,'D02')
 assert.equal(stranger.ok,false);assert(stranger.reason)
 assert.equal(L.canOpenDispute({...o,stage:'open'},OWNER).ok,false)
 assert.equal(L.canOpenDispute({...o,stage:'open',helper:HELPER},HELPER).ok,false)
 assert.equal(L.canOpenDispute({...o,stage:'done'},HELPER).ok,false)
 assert.equal(L.canOpenDispute({...o,stage:'cancelled'},OWNER).ok,false)
 assert.deepEqual(L.canOpenDispute(o,OWNER),{ok:true,reason:''})
 assert.deepEqual(L.canOpenDispute(o,HELPER),{ok:true,reason:''})
 assert.equal(L.canOpenDispute({...o,stage:'delivered'},HELPER).ok,true)
 o.dispute={by:OWNER,at:T,reason:'送错地点'}
 const again=L.canOpenDispute(o,HELPER)
 assert.equal(again.ok,false);assert(again.reason.includes('已有争议'))
 // 裁决权限
 const user=L.canResolve(o,HELPER,'user')
 assert.equal(user.ok,false);assert.equal(user.reason,'普通用户不能自行裁决')
 assert.equal(L.canResolve(o,'D02').ok,false)
 assert.equal(L.canResolve({id:'SQ-2',owner:OWNER,helper:HELPER,stage:'accepted'},'D02','reviewer').ok,false)
 assert.deepEqual(L.canResolve(o,'D02','reviewer'),{ok:true,reason:''})
 for(const me of [OWNER,HELPER]){const r=L.canResolve(o,me,'reviewer');assert.equal(r.ok,false);assert(r.reason.includes('当事人'))}
 assert.deepEqual(L.resolve(o,'refund'),{refund:true})
 assert.deepEqual(L.resolve(o,'release'),{refund:false})
 assert.throws(()=>L.resolve(o,'split'),/退回或放款/)
 assert.throws(()=>L.resolve(o),/退回或放款/)
 assert.equal(o.dispute.resolution,undefined,'resolve 不改订单，由调用方记录')
 // 调用方记录结果后不可重复裁决
 o.dispute.resolution={decision:'refund',by:'D02',at:T,note:'核对聊天记录后退回'}
 const twice=L.canResolve(o,'D02','reviewer')
 assert.equal(twice.ok,false);assert(twice.reason.includes('已裁决'))
})

test('13-4 · 对账发现少记、多记、放错对象与撤销后放款',()=>{
 const l=L.create()
 // SQ-a 已接单却整单漏记冻结
 L.post(l,entry('SQ-b','FREEZE',OWNER,'escrow',5))
 L.post(l,entry('SQ-b','RELEASE',OWNER,'D09',5))
 L.post(l,entry('SQ-c','FREEZE',OWNER,'escrow',5))
 L.post(l,entry('SQ-c','REFUND',OWNER,'escrow',4,'cancel'))
 // 撤销后退款的账本拒绝再放款，所以「撤销后放款」用另一单构造
 L.post(l,entry('SQ-d','FREEZE',OWNER,'escrow',5))
 L.post(l,entry('SQ-d','RELEASE',OWNER,HELPER,5))
 // 完成单只应放款，不应出现撤销退款。post 本身拒绝这种顺序，只能来自被改动过的账本，这里直接塞入原始条目模拟
 L.post(l,entry('SQ-e','FREEZE',OWNER,'escrow',5))
 L.post(l,entry('SQ-e','RELEASE',OWNER,HELPER,3))
 l.entries.push({...entry('SQ-e','REFUND',OWNER,'escrow',2,'cancel'),key:'SQ-e|cancel|REFUND|D00'})
 assert.throws(()=>L.post(l,entry('SQ-c','RELEASE',OWNER,HELPER,1)),/已了结/)
 const orders=[['SQ-a','accepted'],['SQ-b','done'],['SQ-c','cancelled'],['SQ-d','cancelled'],['SQ-e','done']]
  .map(([id,stage])=>({id,owner:OWNER,helper:HELPER,fee:5,stage,simulated:false}))
 const r=L.reconcile(l,orders)
 assert.equal(r.ok,false)
 assert.deepEqual(r.problems,[
  'SQ-a：进行中单冻结净额应为 5，实际 0',
  'SQ-b：放款对象与接单人不一致',
  'SQ-c：已了结单冻结净额应为 0，实际 1',
  'SQ-c：撤销单退款 4 应等于冻结与补扣总额 5',
  'SQ-d：撤销单退款 0 应等于冻结与补扣总额 5',
  'SQ-d：已撤销单不应放款',
  'SQ-e：已完成单不应撤销退款'
 ])
 assert.deepEqual(L.reconcile(l,[...orders.map(o=>({...o,simulated:true}))]),{ok:true,problems:[]},'模拟单不参与对账')
 assert.deepEqual(L.reconcile(l,[]),{ok:true,problems:[]})
})
