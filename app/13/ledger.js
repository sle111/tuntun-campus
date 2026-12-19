// 13 号「担保结算」的纯账本：流水记账、对账、限额、超时与争议裁决的判定。
// 只做计算，不碰余额、不读写 localStorage/document，时间与订单数据全部由调用方传入。
;(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory()
  else root.Ledger13=factory()
})(globalThis,function(){
  'use strict'
  const LIMITS=Object.freeze({order:50,daily:150})
  const TTL_OPEN_MS=15*60*1000,ROUND_MS=60*1000
  const TYPES=['FREEZE','TOPUP','REFUND_DIFF','REFUND','RELEASE']
  // 进入/退出托管的流水记在发起人席位上，对方固定为 escrow；放款记在发起人席位上，对方为接单人席位。
  const ESCROW_TYPES=['FREEZE','TOPUP','REFUND_DIFF','REFUND']
  const FINAL_TYPES=['REFUND','RELEASE']
  const WAITING=['open','offered','counter']
  const check=(ok,reason)=>{if(!ok)throw Error(reason)}
  const keyOf=e=>e.orderId+'|'+e.eventId+'|'+e.type+'|'+e.seat
  const text=(v,what)=>check(typeof v==='string'&&v.trim(),what+'不能为空')
  const total=(list,type,pick)=>list.filter(e=>e.type===type&&(!pick||pick(e))).reduce((n,e)=>n+e.amount,0)
  function create(){return {entries:[]}}
  // 记一笔；key 重复返回 false 且不写入。校验全部通过后才写入，不会留下半笔。
  function post(ledger,entry){
    check(ledger&&Array.isArray(ledger.entries),'账本无效')
    check(entry&&typeof entry==='object','流水无效')
    text(entry.orderId,'订单编号');text(entry.eventId,'事件编号');text(entry.seat,'记账席位')
    check(TYPES.includes(entry.type),'未知的流水类型')
    text(entry.other,'对方')
    check(Number.isFinite(entry.at),'记账时间无效')
    check(Number.isInteger(entry.amount)&&entry.amount>0,'记账金额必须为正整数')
    if(ESCROW_TYPES.includes(entry.type))check(entry.other==='escrow',entry.type+' 的对方应为托管 escrow')
    else check(entry.other!=='escrow'&&entry.other!==entry.seat,entry.type+' 的对方应为对方席位')
    const same=ledger.entries.filter(e=>e.orderId===entry.orderId&&e.simulated===!!entry.simulated)
    if(same.some(e=>e.key===keyOf(entry)))return false
    check(!same.some(e=>FINAL_TYPES.includes(e.type)),'该单已了结，不能再记账')
    ledger.entries.push({key:keyOf(entry),orderId:entry.orderId,eventId:entry.eventId,type:entry.type,seat:entry.seat,
      other:entry.other,amount:entry.amount,at:entry.at,simulated:!!entry.simulated})
    return true
  }
  // frozen：该席位仍在托管中的净额；spent：实际付给对方的总额；received：实际收到的总额。
  function sums(ledger,seat,{simulated=false}={}){
    const mine=ledger.entries.filter(e=>e.seat===seat&&e.simulated===simulated)
    return {
      frozen:total(mine,'FREEZE')+total(mine,'TOPUP')-total(mine,'REFUND_DIFF')-total(mine,'REFUND')-total(mine,'RELEASE'),
      spent:total(mine,'RELEASE'),
      received:total(ledger.entries.filter(e=>e.simulated===simulated),'RELEASE',e=>e.other===seat)
    }
  }
  function reconcile(ledger,orders){
    const problems=[]
    for(const o of orders||[]){
      if(!o||o.simulated&&!o.virtualPaid)continue
      const list=ledger.entries.filter(e=>e.orderId===o.id&&!e.simulated)
      const frozenIn=total(list,'FREEZE')+total(list,'TOPUP'),diff=total(list,'REFUND_DIFF'),refunded=total(list,'REFUND')
      const released=total(list,'RELEASE'),net=frozenIn-diff-refunded-released
      const done=o.stage==='done'||o.stage==='cancelled'
      if(done&&net!==0)problems.push(o.id+'：已了结单冻结净额应为 0，实际 '+net)
      if(!done&&net!==o.fee)problems.push(o.id+'：进行中单冻结净额应为 '+o.fee+'，实际 '+net)
      if(released!==total(list,'RELEASE',e=>e.other===o.helper))problems.push(o.id+'：放款对象与接单人不一致')
      if(o.stage==='cancelled'&&refunded+diff!==frozenIn)
        problems.push(o.id+'：撤销单退款 '+(refunded+diff)+' 应等于冻结与补扣总额 '+frozenIn)
      if(o.stage==='cancelled'&&released)problems.push(o.id+'：已撤销单不应放款')
      if(o.virtualPaid&&released!==o.fee)problems.push(o.id+'：虚拟互助实付金额不符')
      if(o.stage==='done'&&refunded)problems.push(o.id+'：已完成单不应撤销退款')
    }
    return {ok:problems.length===0,problems}
  }
  function dayKey(now){
    check(Number.isFinite(now),'时间无效')
    return String(Math.floor((now+8*3600000)/86400000))
  }
  // 13-5：席位自设限额是否合法：单笔 1–50、每日 1–150 的整数，且每日不低于单笔。
  function validLimits(l){
    return !!l&&Number.isInteger(l.order)&&l.order>=1&&l.order<=LIMITS.order&&
      Number.isInteger(l.daily)&&l.daily>=1&&l.daily<=LIMITS.daily&&l.daily>=l.order
  }
  // 校验并返回新的 {order,daily}；不合格直接抛错，调用方不会留下半份设置。
  function limits(raw){
    check(validLimits(raw),'单笔限额须为 1 至 '+LIMITS.order+'、每日限额须为 1 至 '+LIMITS.daily+' 的整数，且每日不低于单笔')
    return {order:raw.order,daily:raw.daily}
  }
  // 余额是否足够由调用方判断；这里只看单笔与每日上限，等于上限允许。未传席位限额时按默认 50/150。
  function canSpend({fee,dailySpent=0,limits:own}={}){
    check(Number.isInteger(dailySpent)&&dailySpent>=0,'今日已用额度无效')
    // 传了席位限额就必须合法，脏数据不能把额度放宽。
    check(own===undefined||validLimits(own),'限额设置无效')
    const cap=own===undefined?LIMITS:own
    if(!Number.isInteger(fee)||fee<0)return {ok:false,reason:'跑腿费须为 0 至 '+cap.order+' 的整数积分'}
    if(fee>cap.order)return {ok:false,reason:'超过单笔 '+cap.order+' 积分上限'}
    if(dailySpent+fee>cap.daily)return {ok:false,reason:'超过每日 '+cap.daily+' 积分上限'}
    return {ok:true,reason:''}
  }
  // 只有仍在等待接单（尚无已接受的约定）的订单会超时；已接受的一律不退。
  function shouldTimeout(order,now){
    return !!order&&WAITING.includes(order.stage)&&Number.isFinite(now)&&Number.isFinite(order.created)&&now-order.created>=TTL_OPEN_MS
  }
  function timeoutAction(order){
    const pending=!!order&&(order.stage==='offered'||order.stage==='counter')
    return {refund:true,note:pending
      ?'等待接单已超时，退回冻结的积分并结束委托；到期时未确认的报价一并作废。'
      :'等待接单已超时且无人接单，退回冻结的积分并结束委托。'}
  }
  function canOpenDispute(order,me){
    const o=order||{},party=me===o.owner||!!o.helper&&me===o.helper
    if(!party)return {ok:false,reason:'只有本单的发起人和接单人可以提出争议'}
    if(o.stage!=='accepted'&&o.stage!=='delivered')return {ok:false,reason:'只有已接单且未签收的委托可以提出争议'}
    if(o.dispute)return {ok:false,reason:'本单已有争议，请等待复核'}
    return {ok:true,reason:''}
  }
  // dispute.resolution 存在即视为已裁决（由调用方在 resolve 后记录）。
  function canResolve(order,me,role){
    const o=order||{}
    if(role!=='reviewer')return {ok:false,reason:'普通用户不能自行裁决'}
    if(!o.dispute)return {ok:false,reason:'本单没有待复核的争议'}
    if(o.dispute.resolution)return {ok:false,reason:'该争议已裁决，不能重复裁决'}
    if(me===o.owner||me===o.helper)return {ok:false,reason:'复核席不能是本单当事人'}
    return {ok:true,reason:''}
  }
  function resolve(order,decision){
    if(decision==='refund')return {refund:true}
    if(decision==='release')return {refund:false}
    throw Error('裁决只能是退回或放款')
  }
  return Object.freeze({LIMITS,TTL_OPEN_MS,ROUND_MS,TYPES,create,post,sums,reconcile,dayKey,limits,canSpend,
    shouldTimeout,timeoutAction,canOpenDispute,canResolve,resolve})
})
