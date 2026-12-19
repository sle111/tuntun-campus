'use strict'
// 主负责人合并用例（第二批：广场担保和账务）。全部使用虚拟席位与虚拟积分，时钟按需固定。
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {run,create,audit}=require('../app/square.js')
const token=i=>i.toString(16).padStart(32,'0')
const order={op:'publish',agree:true,food:'热干面',building:true,dorm:'3号楼',place:'3号楼南门',time:'12:30',fee:5}
const KEY='test-review-key'
function rig(opts){
 const db=create(opts)
 const seat=(i,data={})=>{
  const d={op:'list',...data}
  if(d.id&&d.rev==null&&d.op!=='rate'){const o=db.orders.find(x=>x.id===d.id);if(o)d.rev=o.rev}
  // 确认类操作需要本次明确同意，本文件默认视为已点击确认。
  if(['publish','counter','accept'].includes(d.op)&&d.agree==null)d.agree=true
  return run(db,token(i),d)
 }
 const row=id=>db.orders.find(o=>o.id===id)
 const entries=id=>db.ledger.entries.filter(e=>e.orderId===id)
 // 走到“已接单”：发布 → 按报价接单 → 发起人确认。
 const accepted=(fee=order.fee,offer=fee)=>{
  const id=seat(0,{...order,fee}).createdId
  seat(1,{op:'offer',id,fee:offer})
  seat(0,{op:'accept',id})
  return id
 }
 return {db,seat,row,entries,accepted,audit:()=>audit(db)}
}

test('13-4 同一主订单：冻结、补扣、放款各记一次流水，本人、对方与冻结资金对平',()=>{
 const {seat,row,entries,audit}=rig()
 const id=seat(0,order).createdId,owner=seat(0).me,helper=seat(1).me
 assert.deepEqual(entries(id).map(e=>e.type+':'+e.amount),['FREEZE:5'])
 seat(1,{op:'offer',id,fee:7})
 seat(0,{op:'counter',id,fee:6,agree:true})
 seat(1,{op:'offer',id,fee:6})
 assert.equal(seat(0,{op:'accept',id,agree:true}).balance,294)
 assert.deepEqual(entries(id).map(e=>e.type+':'+e.amount),['FREEZE:5','TOPUP:1'])
 seat(1,{op:'deliver',id})
 const done=seat(0,{op:'receive',id})
 assert.deepEqual(entries(id).map(e=>e.type+':'+e.amount),['FREEZE:5','TOPUP:1','RELEASE:6'])
 assert.deepEqual(done.account,{frozen:0,spent:6,received:0})
 const paid=seat(1)
 assert.deepEqual(paid.account,{frozen:0,spent:0,received:6})
 assert.equal(paid.balance,306)
 assert.equal(done.balance,294)
 assert.equal(audit().ok,true,audit().problems.join('；'))
 assert.equal(new Set(entries(id).map(e=>e.eventId)).size,3)
})

test('13-4 改价退差与撤销退款可追溯；重复请求不重复记账；失败操作不留半笔流水',()=>{
 const {seat,row,entries,audit}=rig()
 const id=seat(0,order).createdId
 seat(1,{op:'offer',id,fee:4})
 seat(0,{op:'accept',id,agree:true})
 assert.deepEqual(entries(id).map(e=>e.type+':'+e.amount),['FREEZE:5','REFUND_DIFF:1'])
 assert.equal(row(id).events.at(-1).id,entries(id).at(-1).eventId)
 // 已确认的约定不能撤销，账本条目不变。
 assert.throws(()=>seat(0,{op:'cancel',id}))
 assert.equal(entries(id).length,2)
 assert.throws(()=>seat(0,{op:'receive',id}))
 assert.throws(()=>seat(2,{op:'accept',id,agree:true}))
 assert.equal(entries(id).length,2)
 assert.equal(audit().ok,true)
 const second=seat(0,{...order,food:'牛肉面',canteen:'东区食堂'}).createdId
 seat(0,{op:'cancel',id:second})
 assert.throws(()=>seat(0,{op:'cancel',id:second}))
 assert.deepEqual(entries(second).map(e=>e.type+':'+e.amount),['FREEZE:5','REFUND:5'])
 assert.equal(seat(0).balance,296)
 assert.equal(audit().ok,true,audit().problems.join('；'))
})

test('11-B 仅提供金额差与方向：原冻结 5 改 6 补 1，改 4 退 1，仍为 5 不变',()=>{
 const {seat,accepted}=rig()
 const up=seat(0,order).createdId
 seat(1,{op:'offer',id:up,fee:7})
 seat(0,{op:'counter',id:up,fee:6,agree:true})
 seat(1,{op:'offer',id:up,fee:6})
 const raised=seat(0,{op:'accept',id:up,agree:true}).orders.find(o=>o.id===up)
 assert.deepEqual(raised.adjust,{base:5,final:6,delta:1,direction:'topup'})
 const down=accepted(5,4)
 assert.deepEqual(seat(0).orders.find(o=>o.id===down).adjust,{base:5,final:4,delta:1,direction:'refund'})
 const same=accepted(5,5)
 assert.equal(seat(0).orders.find(o=>o.id===same).adjust,undefined)
 // 分别核对：发单人支出与接单人收入以账户汇总为准，第三方看不到调整数据。
  assert.deepEqual(seat(0).account,{frozen:15,spent:0,received:0})
  // 接单人是当事人，能看到同一份金额差；第三人看不到。
  assert.deepEqual(seat(1).orders.find(o=>o.id===up).adjust,{base:5,final:6,delta:1,direction:'topup'})
  assert.ok(!JSON.stringify(seat(2)).includes('adjust'))
})

test('13-3 单笔默认上限 50、每日 150：等于上限允许，超过一分拒绝，退款后额度恢复，跨日重新计算',()=>{
 const {seat,db}=rig(),real=Date.now
 const pub={...order,limit:20,privacy:{limit:20}}
 // 东八区 23:58 起步，3 分钟后进入次日，既跨日又不触发 15 分钟超时。
 const start=Date.parse('2026-12-18T15:58:00.000Z')
 let now=start
 try{
  Date.now=()=>now
  assert.throws(()=>seat(0,{...pub,fee:51}),/0 至 50/)
  // 餐名不带数字，避免与楼号连在一起被当成楼栋。
  const food=n=>'饭团'+String.fromCharCode(0x7530+n)
  const [a,b,c]=['甲','乙','丙'].map((_,n)=>seat(0,{...pub,fee:40,food:food(n+1)}).createdId)
  assert.equal(seat(0).balance,180)
  const d=seat(0,{...pub,fee:30,food:food(4)}).createdId
  // 等于上限允许，超过一分拒绝。
  assert.equal(seat(0).balance,150)
  assert.throws(()=>seat(0,{...pub,fee:1,food:'豆浆'}),/超过每日 150 积分上限/)
  // 加价同样占用额度：已用 150 时不能把其中一单加到 50。
  seat(1,{op:'offer',id:a,fee:40})
  assert.throws(()=>seat(0,{op:'counter',id:a,fee:50,agree:true}),/超过每日/)
  assert.equal(seat(0).balance,150)
  // 退款后额度恢复，同样的加价即可通过。
  seat(0,{op:'cancel',id:d})
  assert.equal(seat(0).balance,180)
  // 还价只更新约定，确认时才结算补扣；此刻今日已用 120，再下 30 恰好到上限。
  assert.equal(seat(0,{...pub,fee:30,food:'豆浆'}).balance,150)
  assert.throws(()=>seat(0,{...pub,fee:1,food:'牛奶'}),/超过每日 150 积分上限/)
  now=start+3*60000
  assert.equal(seat(0,{...pub,fee:50,food:food(5)}).balance,100)
  // 零积分规则保留。
  assert.equal(seat(0,{...pub,fee:0,food:'顺路带一下'}).balance,100)
  assert.equal(db.orders.filter(o=>o.fee===0&&!o.seed).length,1)
 }finally{Date.now=real}
})

test('13-1 仅对截止时仍无人接单的请求执行一次超时退款：过期前后、并发接单、重复刷新、已接单不误退',()=>{
 const {seat,row,entries,audit}=rig(),real=Date.now
 let now=Date.parse('2026-12-18T04:00:00.000Z')
 try{
  Date.now=()=>now
  const open=seat(0,order).createdId,pending=seat(0,{...order,food:'牛肉面',canteen:'东区食堂'}).createdId
  seat(1,{op:'offer',id:pending,fee:5})
  const taken=seat(0,{...order,food:'饭团'}).createdId
  seat(1,{op:'offer',id:taken,fee:5})
  seat(0,{op:'accept',id:taken,agree:true})
  now+=15*60000-1000
  seat(2)
  assert.ok(['open','offered'].includes(row(open).stage))
  now+=2000
  seat(2)
  assert.equal(row(open).stage,'cancelled')
  assert.equal(row(pending).stage,'cancelled')
  assert.equal(row(taken).stage,'accepted')
  assert.equal(row(open).events.at(-1).type,'TIMEOUT')
  assert.match(row(pending).events.at(-1).label,/未确认的报价一并作废/)
  assert.deepEqual(entries(open).map(e=>e.type+':'+e.amount),['FREEZE:5','REFUND:5'])
  assert.deepEqual(entries(taken).map(e=>e.type+':'+e.amount),['FREEZE:5'])
  assert.equal(seat(0).balance,295)
  // 过期后到达的接单与重复刷新都不会再改变结果。
  assert.throws(()=>seat(1,{op:'offer',id:open,fee:5}))
  seat(1);seat(2);seat(0)
  assert.deepEqual(entries(open).map(e=>e.type),['FREEZE','REFUND'])
  assert.equal(seat(0).balance,295)
  assert.equal(audit().ok,true,audit().problems.join('；'))
 }finally{Date.now=real}
})

test('13-2 已接未签收可提交争议，资金保持冻结；普通用户不能裁决；复核席二选一；重复裁决失败',()=>{
 const {seat,row,entries,audit,accepted,db}=rig({reviewKey:KEY})
 const refund=accepted()
 assert.equal(seat(0,{op:'dispute',id:refund,reason:'送到时已经洒了'}).orders.find(o=>o.id===refund).dispute.by,seat(0).me)
 assert.throws(()=>seat(0,{op:'dispute',id:refund,reason:'再说一次'}),/已有争议/)
 assert.throws(()=>seat(2,{op:'dispute',id:refund,reason:'我是路人'}),/只有本单的发起人和接单人|请求不存在或已结束/)
 assert.throws(()=>seat(1,{op:'deliver',id:refund}),/争议复核中/)
 assert.throws(()=>seat(0,{op:'receive',id:refund}),/争议复核中/)
 const judge={op:'resolve',id:refund,decision:'refund',note:'核实后同意退回'}
 assert.throws(()=>seat(3,judge),/普通用户不能自行裁决/)
 assert.throws(()=>seat(3,{...judge,reviewKey:'wrong'}),/普通用户不能自行裁决/)
 assert.throws(()=>seat(1,{...judge,reviewKey:KEY}),/复核席不能是本单当事人/)
 assert.throws(()=>seat(3,{...judge,reviewKey:KEY,decision:'split'}),/只能是退回或放款/)
 assert.equal(entries(refund).length,1)
 assert.equal(seat(0).balance,295)
 const closed=seat(3,{...judge,reviewKey:KEY}).orders.some(o=>o.id===refund)
 assert.equal(closed,false,'复核席不是当事人，裁决后该单不出现在其视图中')
 assert.equal(row(refund).stage,'cancelled')
 for(const index of [0,1]){
   const messages=seat(index).orders.find(o=>o.id===refund).events
   assert.equal(messages.at(-1).type,'DISPUTE_RESOLVED','双方的最新消息都应是裁决结果')
   assert.match(messages.at(-1).label,/已退回发起人/)
   assert.equal(messages.filter(e=>e.type==='DISPUTE_RESOLVED').length,1)
 }
 assert.deepEqual(row(refund).dispute.resolution,{decision:'refund',by:seat(3).me,at:row(refund).dispute.resolution.at,note:'核实后同意退回'})
 assert.equal(row(refund).dispute.resolution.by,seat(3).me)
 assert.equal(seat(0).balance,300)
 assert.deepEqual(entries(refund).map(e=>e.type+':'+e.amount),['FREEZE:5','REFUND:5'])
 assert.throws(()=>seat(3,{...judge,reviewKey:KEY}),/不能重复裁决/)
 assert.equal(entries(refund).length,2)
 // 裁定放款：接单人收到积分，订单完成，可以互评。
 const release=accepted()
 seat(1,{op:'dispute',id:release,reason:'对方一直不签收'})
 seat(3,{op:'resolve',id:release,decision:'release',note:'已核实送达',reviewKey:KEY})
 assert.equal(row(release).stage,'done')
 assert.equal(seat(1).balance,305)
 assert.equal(seat(0).balance,295)
 assert.deepEqual(entries(release).map(e=>e.type+':'+e.amount),['FREEZE:5','RELEASE:5'])
 assert.equal(seat(1,{op:'rate',id:release,stars:5}).orders.find(o=>o.id===release).ratings[seat(1).me].stars,5)
 assert.equal(audit().ok,true,audit().problems.join('；'))
 // 复核凭证与流水不会进入无关席位的视图。
 const stranger=JSON.stringify(seat(2))
 assert.ok(!stranger.includes(KEY)&&!stranger.includes('"ledger":[{"')&&stranger.includes('"ledger":[]'))
 assert.ok(!JSON.stringify(db.orders).includes(KEY))
})

test('13-4 模拟伙伴的订单不产生模拟流水；演练余额与广场主账分开',()=>{
 const {seat,entries,audit}=rig()
 const id=seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true}).createdId
 assert.equal(seat(0).orders.find(o=>o.id===id).virtualOnly,true)
 seat(0,{op:'accept',id,agree:true})
 seat(0,{op:'simulateDeliver',id})
 const done=seat(0,{op:'receive',id})
 assert.equal(seat(0).balance,293)
 // 单人委托由服务端自动补一轮报价 5→7，补扣 2 分后放款 7 分；演练资金与广场主账同账本、单列统计。
 assert.deepEqual(entries(id).map(e=>e.type+':'+e.amount),['FREEZE:5','TOPUP:2','RELEASE:7'])
 assert.deepEqual(done.account,{frozen:0,spent:7,received:0})
 assert.deepEqual(done.simulated,{frozen:0,spent:0,received:0})
 assert.equal(done.held,0)
 assert.equal(audit().ok,true,audit().problems.join('；'))
})
