'use strict'
// 批次 B（GLM 5.4）：席位限额、自动委托星标优先、复核待裁决队列。全部使用虚拟席位与虚拟积分。
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {run,create,audit,reason}=require('../app/square.js')
const Book=require('../app/13/ledger.js')
const token=i=>i.toString(16).padStart(32,'0')
const order={op:'publish',agree:true,food:'热干面',building:true,dorm:'3号楼',place:'3号楼南门',time:'12:30',fee:5}
// 同一席位多次发布：放宽每小时请求频率。
const pub={...order,limit:20,privacy:{limit:20}}
// 真人在线时的自动委托。
const auto={op:'publish',agree:true,kind:'meal',auto:true,virtualOnly:false,food:'牛肉面',canteen:'东区食堂',place:'3号楼南门',dorm:'3号楼',time:'12:30',fee:5,building:true}
const KEY='glm-review-key'
// 餐名不带数字，避免与楼号连在一起被当成楼栋。
const food=n=>'饭团'+String.fromCharCode(0x7530+n)
function rig(opts){
 let db=create(opts)
 // 版本号按订单当前版本自动补齐；确认类操作默认视为已同意。
 const seat=(i,data={})=>{
  const d={op:'list',...data}
  if(d.id&&d.rev==null&&d.op!=='rate'){const o=db.orders.find(x=>x.id===d.id);if(o)d.rev=o.rev}
  if(['publish','counter','accept'].includes(d.op)&&d.agree==null)d.agree=true
  return run(db,token(i),d)
 }
 const row=id=>db.orders.find(o=>o.id===id)
 const entries=id=>db.ledger.entries.filter(e=>e.orderId===id)
 const refresh=()=>{db=JSON.parse(JSON.stringify(db))}
 return {get db(){return db},seat,row,entries,refresh,audit:()=>audit(db)}
}
// n 个席位在线（刚刷新过），0 号是发起人。
function arena(n){
 const r=rig(),ids=Array.from({length:n},(_,i)=>r.seat(i).me)
 return {...r,ids}
}

test('13-5 账本：默认 50/150；席位限额须为 1–50、1–150 的整数且每日不低于单笔；canSpend 按传入限额判定',()=>{
 assert.deepEqual(Book.LIMITS,{order:50,daily:150})
 const raw={order:5,daily:20},out=Book.limits(raw)
 assert.deepEqual(out,{order:5,daily:20})
 assert.notEqual(out,raw)
 raw.order=9
 assert.equal(out.order,5,'返回新对象，不与入参共用引用')
 for(const bad of [null,undefined,{},'x',{order:0,daily:20},{order:51,daily:150},{order:-1,daily:20},{order:5,daily:0},{order:5,daily:151},
   {order:30,daily:20},{order:2.5,daily:20},{order:'5',daily:20},{order:5,daily:'20'},{order:NaN,daily:20},{order:Infinity,daily:150},{order:5},{daily:20}]){
  assert.throws(()=>Book.limits(bad),/限额/,JSON.stringify(bad)||String(bad))
 }
 assert.throws(()=>Book.limits({order:30,daily:20}),/每日不低于单笔/)
 // 未传席位限额时仍是默认口径。
 assert.deepEqual(Book.canSpend({fee:50,dailySpent:100}),{ok:true,reason:''})
 assert.equal(Book.canSpend({fee:51,dailySpent:0}).reason,'超过单笔 50 积分上限')
 assert.equal(Book.canSpend({fee:1,dailySpent:150}).reason,'超过每日 150 积分上限')
 // 传入后按席位限额判定，等于上限允许。
 assert.deepEqual(Book.canSpend({fee:5,dailySpent:15,limits:{order:5,daily:20}}),{ok:true,reason:''})
 assert.equal(Book.canSpend({fee:6,dailySpent:0,limits:{order:5,daily:20}}).reason,'超过单笔 5 积分上限')
 assert.equal(Book.canSpend({fee:5,dailySpent:16,limits:{order:5,daily:20}}).reason,'超过每日 20 积分上限')
 assert.equal(Book.canSpend({fee:5,dailySpent:20,limits:{order:20,daily:20}}).ok,false)
 // 脏限额不能把额度放宽。
 assert.throws(()=>Book.canSpend({fee:1,limits:{order:60,daily:150}}),/限额/)
 assert.throws(()=>Book.canSpend({fee:1,limits:null}),/限额/)
})

test('13-5 席位限额：默认 50/150，设置后只对本人生效、只向本人下发，JSON 往返后保持',()=>{
 const r=rig()
 assert.deepEqual(r.seat(0).limits,{order:50,daily:150})
 assert.deepEqual(r.seat(1).limits,{order:50,daily:150})
 assert.deepEqual(r.seat(0,{op:'limits',order:5,daily:20}).limits,{order:5,daily:20})
 assert.deepEqual(r.seat(0,{op:'limits',order:3,daily:8}).limits,{order:3,daily:8},'可以再次修改')
 assert.deepEqual(r.seat(0,{op:'limits',order:5,daily:20}).limits,{order:5,daily:20})
 assert.deepEqual(r.seat(1).limits,{order:50,daily:150},'各席互不影响')
 r.refresh()
 assert.deepEqual(r.seat(0).limits,{order:5,daily:20})
 // 他人视图与人群资料里都没有本人的限额。
 assert.ok(!JSON.stringify(r.seat(1)).includes('"order":5,"daily":20'))
 assert.ok(r.seat(1).people.every(p=>!('limits' in p)))
 // 他席仍按默认 50/150；本人超过单笔 5 即被拒。
 assert.equal(r.seat(2,{...pub,food:'牛肉面',fee:50}).balance,250)
 assert.throws(()=>r.seat(0,{...pub,food:food(1),fee:6}),/超过单笔 5 积分上限/)
 assert.equal(r.seat(0).balance,300)
 assert.equal(r.audit().ok,true,r.audit().problems.join('；'))
})

test('13-5 非法限额被拒绝且不改变原设置；已用额度高于新限额时允许下调，退回后恢复',()=>{
 const r=rig()
 r.seat(0,{op:'limits',order:5,daily:20})
 for(const bad of [{order:0,daily:20},{order:51,daily:150},{order:5,daily:0},{order:5,daily:151},{order:30,daily:20},{order:2.5,daily:20},
   {order:'5',daily:20},{order:5,daily:'20'},{order:5},{daily:20},{order:NaN,daily:20},{order:1.5,daily:150},{}]){
  assert.throws(()=>r.seat(0,{op:'limits',...bad}),/限额/,JSON.stringify(bad))
  assert.deepEqual(r.seat(0).limits,{order:5,daily:20},JSON.stringify(bad))
 }
 r.seat(0,{op:'limits',order:10,daily:20})
 const big=r.seat(0,{...pub,food:food(1),fee:8}).createdId,small=r.seat(0,{...pub,food:food(2),fee:6}).createdId
 assert.equal(r.seat(0).balance,286)
 // 今日已用 14 高于新的每日 10：允许下调，此后新的冻结一律被拒。
 assert.deepEqual(r.seat(0,{op:'limits',order:10,daily:10}).limits,{order:10,daily:10})
 assert.throws(()=>r.seat(0,{...pub,food:'顺路带一下',fee:0}),/超过每日 10 积分上限/)
 assert.equal(r.seat(0).balance,286)
 // 退回一单后额度恢复到 8，再冻结 2 恰好到上限。
 r.seat(0,{op:'cancel',id:small})
 assert.equal(r.seat(0).balance,292)
 assert.equal(r.seat(0,{...pub,food:food(3),fee:2}).balance,290)
 assert.ok(big&&small)
 assert.equal(r.audit().ok,true,r.audit().problems.join('；'))
})

test('13-5 冻结与补差按席位限额走主账校验：等于上限允许，超出即拒且不留流水',()=>{
 const r=rig()
 r.seat(0,{op:'limits',order:5,daily:12})
 assert.throws(()=>r.seat(0,{...pub,food:food(1),fee:6}),/超过单笔 5 积分上限/)
 const a=r.seat(0,{...pub,food:food(1),fee:5}).createdId,b=r.seat(0,{...pub,food:food(2),fee:5}).createdId
 assert.equal(r.seat(0).balance,290)
 assert.throws(()=>r.seat(0,{...pub,food:food(3),fee:5}),/超过每日 12 积分上限/)
 const c=r.seat(0,{...pub,food:food(4),fee:2}).createdId
 assert.equal(r.seat(0).balance,288,'今日已用 12 恰好等于上限，允许')
 assert.throws(()=>r.seat(0,{...pub,food:'豆浆',fee:1}),/超过每日 12 积分上限/)
 assert.equal(r.db.orders.filter(o=>!o.seed).length,3)
 r.seat(0,{op:'cancel',id:c})
 r.seat(0,{...pub,food:food(5),fee:2})
 assert.equal(r.seat(0).balance,288,'退回后额度恢复')
 // 补差：报价、还价后的总额同样受单笔与每日限额约束，被拒时订单与余额不动。
 r.seat(0,{op:'limits',order:10,daily:14})
 r.seat(1,{op:'offer',id:a,fee:11})
 assert.throws(()=>r.seat(0,{op:'accept',id:a}),/超过单笔 10 积分上限/)
 assert.equal(r.row(a).stage,'offered')
 assert.equal(r.seat(0).balance,288)
 assert.throws(()=>r.seat(0,{op:'counter',id:a,fee:9,agree:true}),/超过每日 14 积分上限/)
 assert.equal(r.row(a).stage,'offered')
 r.seat(0,{op:'counter',id:a,fee:7,agree:true})
 r.seat(1,{op:'offer',id:a,fee:7})
 assert.equal(r.seat(0,{op:'accept',id:a}).balance,286)
 assert.deepEqual(r.entries(a).map(e=>e.type+':'+e.amount),['FREEZE:5','TOPUP:2'])
 assert.equal(r.audit().ok,true,r.audit().problems.join('；'))
})

test('13-5 单人委托的模拟报价按本人限额封顶，不再建单后才被主账拒绝；默认限额下仍加 2 分',()=>{
 const tight=rig()
 tight.seat(0,{op:'limits',order:5,daily:150})
 const sent=tight.seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true})
 const o=tight.row(sent.createdId)
 assert.equal(o.virtualOnly,true)
 assert.equal(o.stage,'offered')
 assert.equal(o.proposal.fee,5,'单笔上限 5 时模拟报价不再加到 7')
 assert.equal(tight.seat(0,{op:'accept',id:o.id}).balance,295)
 assert.equal(tight.audit().ok,true,tight.audit().problems.join('；'))
 const daily=rig()
 daily.seat(0,{op:'limits',order:12,daily:12})
 const third=daily.seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true,fee:11}).createdId
 assert.equal(daily.row(third).proposal.fee,12,'只加到今日剩余额度')
 assert.equal(daily.seat(0,{op:'accept',id:third}).balance,288)
 const loose=rig()
 const plain=loose.seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true}).createdId
 assert.equal(loose.row(plain).proposal.fee,7,'默认限额下保持原有的加 2 分')
})

test('星标：自动委托首轮只邀请合规且在线的星标伙伴（至多 3 人）并优先于原排序，全部拒绝后再按原顺序扩围',()=>{
 const plain=arena(9)
 const base=plain.row(plain.seat(0,{...auto}).createdId)
 assert.equal(base.invited.length,3)
 const people=plain.seat(0).people
 // 合规：通过全部筛选且在线，发起人除外。
 const fit=id=>id!==plain.ids[0]&&!!people.find(p=>p.id===id)?.online&&reason({people},base,id)===''
 const compliant=plain.ids.filter(fit)
 assert.ok(compliant.length>=5,'本用例至少需要 5 名合规伙伴')
 assert.ok(base.invited.every(fit))
 // 把未进首轮的合规伙伴全部设为星标：首轮必须只问星标，原排序靠前的未星标伙伴排到后面。
 const star=arena(9),stars=compliant.filter(id=>!base.invited.includes(id))
 const id=star.seat(0,{...auto,stars}).createdId,o=star.row(id),first=o.invited.slice()
 assert.equal(o.round,1)
 assert.equal(first.length,Math.min(3,stars.length))
 assert.ok(first.every(x=>stars.includes(x)),'首轮只有星标')
 assert.ok(first.every(x=>!base.invited.includes(x)),'未星标的高分伙伴首轮不问')
 assert.deepEqual(o.asked,first)
 assert.equal(o.events.filter(e=>e.type==='ROUND').length,1)
 // 本轮未结束不能换组；全部婉拒后立即扩围，已问过的不再重复。
 assert.throws(()=>star.seat(0,{op:'next',id}),/等待本轮回应/)
 for(const who of first)star.seat(star.ids.indexOf(who),{op:'pass',id})
 assert.equal(o.round,2)
 assert.ok(o.invited.length>0&&o.invited.length<=3)
 assert.ok(o.invited.every(x=>!first.includes(x)))
 assert.deepEqual(o.asked.slice(0,first.length),first)
 assert.deepEqual(o.refused.slice().sort(),first.slice().sort())
})

test('星标：只有部分星标合规时首轮不补位；无合规星标或空名单时与未星标完全一致',()=>{
 const few=arena(9)
 // D03 最低跑腿费 6、D06 不在接单时段、D00 是发起人、X99 不存在，均不合规。
 const id=few.seat(0,{...auto,stars:['D07','D08','D03','D06','X99','D00','D07']}).createdId,o=few.row(id)
 assert.deepEqual([...o.invited].sort(),['D07','D08'])
 assert.equal(o.round,1)
 few.seat(few.ids.indexOf('D07'),{op:'pass',id})
 assert.equal(o.round,1,'只拒一人，本轮未结束不扩围')
 assert.deepEqual([...o.invited].sort(),['D07','D08'])
 few.seat(few.ids.indexOf('D08'),{op:'pass',id})
 assert.equal(o.round,2)
 assert.ok(o.invited.length>0&&o.invited.every(x=>!['D07','D08'].includes(x)))
 const plain=arena(9),blank=arena(9),bogus=arena(9)
 const first=plain.row(plain.seat(0,{...auto}).createdId).invited
 assert.equal(first.length,3)
 assert.deepEqual(blank.row(blank.seat(0,{...auto,stars:[]}).createdId).invited,first)
 assert.deepEqual(bogus.row(bogus.seat(0,{...auto,stars:['X99','D00','D03','D06']}).createdId).invited,first)
})

test('星标名单不泄露：任何席位的视图都没有 stars 字段，受邀者只看到发给自己的邀请，未受邀者看不到该单',()=>{
 const r=arena(9)
 const id=r.seat(0,{...auto,stars:['D07','D08','D01']}).createdId,o=r.row(id),first=o.invited.slice()
 assert.deepEqual(o.stars.slice().sort(),['D01','D07','D08'])
 assert.equal(first.length,3)
 const noStars=()=>{for(let i=0;i<9;i++)assert.ok(!/"stars"\s*:/.test(JSON.stringify(r.seat(i))),'席位 '+i)}
 noStars()
 assert.ok(!('stars' in r.seat(0).orders.find(x=>x.id===id)))
 for(const who of first){
  const view=r.seat(r.ids.indexOf(who)).orders.find(x=>x.id===id)
  assert.deepEqual(view.invited,[who])
  assert.ok(view.events.length>0&&view.events.every(e=>e.type==='INVITE'&&e.to===who))
  assert.equal(view.proposal,null)
 }
 for(const who of r.ids.slice(1))if(!first.includes(who))assert.ok(!r.seat(r.ids.indexOf(who)).orders.some(x=>x.id===id),who)
 // 扩围之后同样不出现。
 for(const who of first)r.seat(r.ids.indexOf(who),{op:'pass',id})
 assert.equal(o.round,2)
 noStars()
})

test('星标：自动委托下的非法名单整单拒绝、不建单不冻结；非自动发布忽略该字段；同一草稿重复提交只建一单',()=>{
 for(const bad of ['D01',[1,2],['D01',2],[null],{},5,true]){
  const r=arena(4)
  assert.throws(()=>r.seat(0,{...auto,stars:bad}),/星标/,JSON.stringify(bad))
  assert.equal(r.db.orders.filter(o=>!o.seed).length,0,JSON.stringify(bad))
  assert.equal(r.db.orders.reduce((n,o)=>n+o.events.length,0),6,'不建单、不发邀请')
  assert.equal(r.seat(0).balance,300)
 }
 const r=arena(3)
 const manual=r.seat(0,{...order,stars:'bad'}).createdId
 assert.ok(r.row(manual))
 assert.ok(!('stars' in r.seat(0).orders.find(x=>x.id===manual)))
 const empty=r.seat(0,{...auto,stars:[]}).createdId
 assert.ok(r.row(empty).invited.length>0&&r.row(empty).invited.length<=3)
 // 同一份草稿重复提交：同一订单、同一轮邀请，只冻结一次。
 const draft={...auto,food:'牛肉粉',stars:['D01','D02'],requestId:'b7c1'.repeat(4)}
 const once=r.seat(0,draft),twice=r.seat(0,draft)
 assert.equal(twice.createdId,once.createdId)
 assert.equal(r.db.orders.filter(o=>!o.seed).length,3)
 assert.equal(r.row(once.createdId).events.filter(e=>e.type==='ROUND').length,1)
 assert.equal(r.seat(0).balance,285)
 // 只有发起人在线时走单人委托，星标不参与也不报错。
 const solo=rig()
 const sim=solo.seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true,stars:['D01']}).createdId
 assert.equal(solo.row(sim).virtualOnly,true)
 assert.equal(solo.row(sim).stage,'offered')
})

test('13-2 reviewQueue：仅复核凭证校验通过后返回 queue，条目只含 id、food、fee、stage、reason、rev',()=>{
 const r=rig({reviewKey:KEY})
 for(const bad of [{},{reviewKey:''},{reviewKey:'wrong'},{reviewKey:null},{reviewKey:1},{reviewKey:['x']}])
  assert.throws(()=>r.seat(3,{op:'reviewQueue',...bad}),/普通用户不能自行裁决/,JSON.stringify(bad))
 // 未配置复核凭证的广场，带任何凭证都拒绝。
 const open=rig()
 assert.throws(()=>open.seat(3,{op:'reviewQueue',reviewKey:KEY}),/普通用户不能自行裁决/)
 // 走到“已接单”：发布 → 1 号接单 → 发起人确认。
 const accepted=(name,fee=5)=>{
  const id=r.seat(0,{...pub,food:name,fee}).createdId
  r.seat(1,{op:'offer',id})
  r.seat(0,{op:'accept',id})
  return id
 }
 const x=accepted('热干面'),y=accepted(food(1),6),z=accepted(food(3)),w=accepted(food(4))
 r.seat(0,{op:'dispute',id:x,reason:'送到时已经洒了'})
 r.seat(1,{op:'deliver',id:y})
 r.seat(1,{op:'dispute',id:y,reason:'对方一直不签收'})
 r.seat(0,{op:'dispute',id:z,reason:'餐品送错'})
 r.seat(3,{op:'resolve',id:z,decision:'release',note:'已核实送达',reviewKey:KEY})
 // 复核席（3 号）自己也是当事人的单。
 const v=r.seat(0,{...pub,food:food(5),fee:6}).createdId
 r.seat(3,{op:'offer',id:v})
 r.seat(0,{op:'accept',id:v})
 r.seat(0,{op:'dispute',id:v,reason:'迟到了半小时'})

 const view=r.seat(3,{op:'reviewQueue',reviewKey:KEY})
 assert.ok(Array.isArray(view.queue))
 const pick=id=>view.queue.find(q=>q.id===id)
 // 只含 x 与 y：已裁决的 z、无争议的 w、示例单，以及复核席自己是当事人的 v 都不在队列里。
 assert.deepEqual(view.queue.map(q=>q.id).sort(),[x,y].sort())
 for(const id of [x,y])assert.deepEqual(Object.keys(pick(id)),['id','food','fee','stage','reason','rev'])
 assert.deepEqual(pick(x),{id:x,food:'热干面',fee:5,stage:'accepted',reason:'送到时已经洒了',rev:r.row(x).rev})
 assert.deepEqual(pick(y),{id:y,food:food(1),fee:6,stage:'delivered',reason:'对方一直不签收',rev:r.row(y).rev})
 // 按提交先后排列。
 const ats=view.queue.map(q=>r.row(q.id).dispute.at)
 assert.deepEqual(ats,ats.slice().sort())
 // 待裁决单本身不进入复核席的订单视图，凭证不出现在返回里。
 assert.ok(!view.orders.some(o=>[x,y].includes(o.id)))
 assert.ok(!JSON.stringify(view).includes(KEY))
 // 其他操作即使带对凭证也不返回 queue。
 assert.equal(r.seat(3,{reviewKey:KEY}).queue,undefined)
 assert.equal(r.seat(3,{op:'list',reviewKey:KEY}).queue,undefined)
 // 凭 queue 的 rev 直接裁决；resolve 原有校验保持不变。
 const rev=pick(x).rev
 assert.throws(()=>r.seat(3,{op:'resolve',id:x,decision:'refund',reviewKey:'wrong',rev}),/普通用户不能自行裁决/)
 assert.throws(()=>r.seat(3,{op:'resolve',id:x,decision:'split',reviewKey:KEY,rev}),/只能是退回或放款/)
 assert.throws(()=>r.seat(0,{op:'resolve',id:x,decision:'refund',reviewKey:KEY}),/复核席不能是本单当事人/)
 assert.equal(r.row(x).stage,'accepted')
 const done=r.seat(3,{op:'resolve',id:x,decision:'refund',note:'核实后退回',reviewKey:KEY,rev})
 assert.equal(done.queue,undefined,'resolve 的返回不带 queue')
 assert.equal(r.row(x).stage,'cancelled')
 assert.throws(()=>r.seat(3,{op:'resolve',id:x,decision:'refund',reviewKey:KEY}),/不能重复裁决/)
 assert.deepEqual(r.seat(3,{op:'reviewQueue',reviewKey:KEY}).queue.map(q=>q.id),[y])
 // 另一位持凭证的复核席看得到当事人复核席自己的那一单。
 assert.ok(r.seat(4,{op:'reviewQueue',reviewKey:KEY}).queue.some(q=>q.id===v))
 assert.equal(r.audit().ok,true,r.audit().problems.join('；'))
})
