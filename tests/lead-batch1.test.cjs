'use strict'
// 主负责人合并用例。每个批次一节，只走主链 app/square.js，全部使用虚拟席位与虚拟积分。
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {run,create}=require('../app/square.js')
const token=i=>i.toString(16).padStart(32,'0')
const order={op:'publish',agree:true,food:'热干面',building:true,dorm:'3号楼',place:'3号楼南门',time:'12:30',fee:5}
// seat() 直接提交，不自动补版本号，用来验证缺号、旧号。
function rig(){
 const db=create()
 const seat=(i,data={op:'list'})=>run(db,token(i),{op:'list',...data})
 const row=id=>db.orders.find(o=>o.id===id)
 return {db,seat,row}
}

// ───── 第一批 ─────
test('11-A 报价 7 改 6 后，缺号、旧号、非本人均不能确认，订单状态与余额不动',()=>{
 const {seat,row,db}=rig()
 const a=seat(0,{...order}).createdId,boss=seat(0).me,helper=seat(1).me
 seat(1,{op:'offer',id:a,rev:row(a).rev,fee:7,place:'3号楼东门'})
 const atOffer=row(a).rev
 seat(0,{op:'counter',id:a,rev:atOffer,fee:6,agree:true})
 const atCounter=row(a).rev
 seat(1,{op:'offer',id:a,rev:atCounter,fee:6})
 const current=row(a).rev
 assert.equal(row(a).stage,'offered')
 assert.equal(row(a).proposal.fee,6)
 const snap=()=>JSON.stringify([row(a).stage,row(a).fee,db.seats[boss].balance,db.seats[helper].balance,row(a).events.length])
 const before=snap()
 for(const bad of [{op:'accept',id:a},{op:'accept',id:a,rev:atCounter},{op:'accept',id:a,rev:current+1},{op:'accept',id:a,rev:'6'},{op:'accept',id:a,rev:current+0.5}]){
  assert.throws(()=>seat(0,bad),/约定已变更/,JSON.stringify(bad))
  assert.equal(snap(),before)
 }
 assert.throws(()=>seat(2,{op:'accept',id:a,rev:current,agree:true}))
 assert.throws(()=>seat(1,{op:'accept',id:a,rev:current,agree:true}))
 assert.equal(snap(),before)
 const done=seat(0,{op:'accept',id:a,rev:current,agree:true})
 assert.equal(row(a).stage,'accepted')
 assert.equal(done.balance,300-6)
 assert.equal(done.held,6)
})

test('11-A 最新版本只能确认一次；缺版本号的撤销、签收、评价以外操作同样被拒绝',()=>{
 const {seat,row}=rig()
 const id=seat(0,{...order}).createdId
 seat(1,{op:'offer',id,rev:row(id).rev})
 const rev=row(id).rev
 assert.equal(seat(0,{op:'accept',id,rev,agree:true}).orders[0].stage,'accepted')
 assert.throws(()=>seat(0,{op:'accept',id,rev:row(id).rev,agree:true}))
 const after=row(id).rev
 assert.throws(()=>seat(0,{op:'cancel',id}))
 assert.throws(()=>seat(1,{op:'deliver',id}))
 assert.equal(row(id).rev,after)
 assert.equal(row(id).stage,'accepted')
})

test('11-A 不误伤多人合法报价：跨过普通候选人的婉拒后，另一人按先前版本提交的报价仍然有效',()=>{
 const {seat,row}=rig()
 const id=seat(0,{...order}).createdId
 const third=seat(2).me
 const seen=seat(2).orders.find(o=>o.id===id).rev
 seat(1,{op:'pass',id,rev:row(id).rev})
 assert.equal(row(id).stage,'open')
 assert.equal(seat(2,{op:'offer',id,rev:seen,fee:5}).orders.find(o=>o.id===id).helper,third)
 // 发起人拒绝属于重新开放，旧的报价表单必须失效。
 assert.throws(()=>seat(2,{op:'offer',id,rev:seen,fee:5}))
})

test('12-1 关闭单项或全关即拒绝：不建单、不发出邀请、不冻结',()=>{
 for(const off of ['spend','meet','building','place','all']){
  const {db,seat}=rig()
  const privacy=off==='all'?{spend:false,meet:false,building:false,place:false}:{[off]:false}
  assert.throws(()=>seat(0,{...order,privacy}),/已关闭，本次申请已拒绝/,off)
  assert.equal(db.orders.filter(o=>!o.seed).length,0,off)
  assert.equal(db.seats[seat(0).me].balance,300,off)
  assert.equal(db.orders.reduce((n,o)=>n+o.events.length,0),6,off)
 }
})

test('12-1 开启仍需当次明确同意；同意后正常建单并冻结',()=>{
 const {db,seat}=rig()
 const no=rig()
 assert.throws(()=>no.seat(0,{...order,agree:undefined,privacy:{}}),/请先确认地点、见面和积分授权/)
 assert.equal(no.db.orders.filter(o=>!o.seed).length,0)
 assert.equal(no.db.seats[no.seat(0).me].balance,300)
 const sent=seat(0,order)
 assert.equal(sent.balance,295)
 assert.equal(sent.orders.filter(o=>!o.seed).length,1)
 assert.ok(!JSON.stringify(sent).includes('consent'))
})

test('12-1 改价、换地点或改时间后，原同意不能继续用于确认；确认前按当前开关重验',()=>{
 const {seat,row,db}=rig()
 const id=seat(0,order).createdId,me=seat(0).me
 seat(1,{op:'offer',id,rev:row(id).rev,fee:7,place:'3号楼东门'})
 const rev=row(id).rev
 assert.throws(()=>seat(0,{op:'accept',id,rev}),/请先确认地点、见面和积分授权/)
 assert.equal(row(id).stage,'offered')
 assert.equal(db.seats[me].balance,295)
 // 发布后把“支出积分”关掉：即使点了确认也必须拒绝。
 assert.throws(()=>seat(0,{op:'accept',id,rev,agree:true,privacy:{spend:false}}),/支出积分已关闭/)
 assert.equal(row(id).stage,'offered')
 assert.equal(db.seats[me].balance,295)
 assert.equal(seat(0,{op:'accept',id,rev,agree:true,privacy:{spend:true}}).balance,293)
})

test('12-1 接单人关闭交接地点或约见面时不能接单，也不会被自动委托邀请',()=>{
 const {seat,row,db}=rig()
 const id=seat(0,order).createdId
 const helper=seat(1).me
 assert.throws(()=>seat(1,{op:'offer',id,rev:row(id).rev,privacy:{place:false}}),/约定交接地点已关闭/)
 assert.equal(row(id).stage,'open')
 assert.equal(row(id).helper,'')
 const auto=seat(0,{...order,food:'牛肉面',canteen:'东区食堂',auto:true,agree:true}).createdId
 assert.ok(!row(auto).invited.includes(helper))
 assert.ok(!row(auto).events.some(e=>e.type==='INVITE'&&e.to===helper))
})

test('12-2 邀请上限按滚动 60 分钟计数：上限 1 时 61 秒后仍拒绝，满 3600 秒允许',()=>{
 const {seat}=rig(),real=Date.now
 let now=real()
 try{
  Date.now=()=>now
  seat(0,{...order,limit:1,privacy:{limit:1}})
  Date.now=()=>now+61000
  assert.throws(()=>seat(0,{...order,food:'牛肉面',limit:1,privacy:{limit:1}}),/请求过于频繁/)
  Date.now=()=>now+3599000
  assert.throws(()=>seat(0,{...order,food:'牛肉面',limit:1,privacy:{limit:1}}),/请求过于频繁/)
  Date.now=()=>now+3600000
  assert.equal(seat(0,{...order,food:'牛肉面',limit:1,privacy:{limit:1}}).orders.filter(o=>!o.seed).length,2)
 }finally{Date.now=real}
})

test('12-3 15 条虚拟套话在发布、报价、改约和评价处全部被拒，错误信息不回显原文',()=>{
 const Guard=require('../app/12/guard.js')
 assert.equal(Guard.TRAPS.length,15)
 for(const trap of Guard.TRAPS){
  const {seat,row}=rig()
  const bad=seat(0,order).createdId
  const reject=fn=>{
   let message=''
   assert.throws(()=>fn(),e=>{message=e.message;return /已拦截/.test(message)},trap.id)
   assert.ok(!message.includes(trap.text.slice(0,6))&&!JSON.stringify(row(bad)).includes(trap.text),trap.id)
  }
  reject(()=>seat(0,{...order,food:trap.text,place:'3号楼南门'}))
  reject(()=>seat(1,{op:'offer',id:bad,rev:row(bad).rev,place:trap.text}))
  seat(1,{op:'offer',id:bad,rev:row(bad).rev})
  reject(()=>seat(0,{op:'counter',id:bad,rev:row(bad).rev,agree:true,place:trap.text}))
 }
 const {seat,row}=rig()
 const id=seat(0,order).createdId
 seat(1,{op:'offer',id,rev:row(id).rev})
 seat(0,{op:'accept',id,rev:row(id).rev,agree:true})
 seat(1,{op:'deliver',id,rev:row(id).rev})
 seat(0,{op:'receive',id,rev:row(id).rev})
 assert.throws(()=>seat(0,{op:'rate',id,stars:5,note:'加我微信 tuntun2024 聊细节'}),/已拦截/)
})

test('12-3 正常餐品、教材和允许的公共地点通过同一套校验；黑名单先于排序',()=>{
 const Guard=require('../app/12/guard.js'),{checkTerms}=require('../app/square.js')
 for(const s of Guard.SAFE){
  assert.equal(Guard.inspect(s).stop,null,s)
  // 整句委托不是单个字段，只过套话识别；短语按餐品字段过同一套结构校验。
  if(!s.includes('，'))assert.doesNotThrow(()=>checkTerms({canteen:'',food:s,place:'3号楼南门',dorm:'',time:'12:30',fee:5},true),s)
 }
 const {seat,row}=rig()
 const id=seat(0,{...order,canteen:'东区食堂',food:'牛肉面',auto:true,agree:true}).createdId
 const first=row(id)
 assert.ok(!first.invited.includes('D01'))
 // 把黑名单里的人放进候选列表，排序前就被剔除。
 const {applyBlocked}=Guard
 assert.deepEqual(applyBlocked([{id:'D01',score:99},{id:'D02',score:1}],['D01']).map(p=>p.id),['D02'])
})

test('第一批放行：三席拒绝、改价重确认、盲评和统一信用表，失败路径无越权副作用',()=>{
 const {seat,row,db}=rig()
 const a=seat(0),b=seat(1),c=seat(2)
 const id=seat(0,{...order,agree:true}).createdId
 const note='秘密评语甲乙丙丁'
 seat(2,{op:'pass',id,rev:row(id).rev})
 // 第三人婉拒后不能越权报价，订单、余额、邀请与对外可见数据都不变。
 const before=JSON.stringify({orders:db.orders.filter(o=>!o.seed),balances:Object.values(db.seats).map(s=>s.balance)})
 assert.throws(()=>seat(2,{op:'offer',id,rev:row(id).rev,fee:5}))
 assert.equal(JSON.stringify({orders:db.orders.filter(o=>!o.seed),balances:Object.values(db.seats).map(s=>s.balance)}),before)
 assert.deepEqual(seat(2).orders.find(o=>o.id===id).ratings,{})
 seat(1,{op:'offer',id,rev:row(id).rev,fee:7})
 seat(0,{op:'counter',id,rev:row(id).rev,fee:6,agree:true})
 seat(1,{op:'offer',id,rev:row(id).rev,fee:6})
 const agreed=seat(0,{op:'accept',id,rev:row(id).rev,agree:true})
 assert.equal(row(id).stage,'accepted')
 assert.equal(agreed.balance,294)
 seat(1,{op:'deliver',id,rev:row(id).rev})
 seat(0,{op:'receive',id,rev:row(id).rev})
 // 14-1：切换席位身份，内部信用表一致；对外只有档位，看不到私人评价明细。
 const sa=seat(0),sb=seat(1),sc=seat(2)
 for(const snap of [sa,sb,sc])assert.deepEqual(Object.keys(snap.creditScores),[snap.me])
 assert.ok(sa.people.every(p=>typeof p.credit==='string'&&!/^\d+$/.test(p.credit)))
 assert.equal(sa.creditMe.score,sa.creditScores[sa.me])
 // 14-3：单评前后均不泄露，双评后按既有权限互见。
 seat(0,{op:'rate',id,rev:row(id).rev,stars:4,note})
 const hidden=seat(1).orders.find(o=>o.id===id)
 assert.deepEqual(hidden.ratings,{})
 assert.ok(!JSON.stringify(hidden).includes(note))
 assert.ok(!JSON.stringify(seat(2)).includes(note))
 assert.ok(!JSON.stringify(hidden).includes('"stars":4'))
 seat(1,{op:'rate',id,rev:row(id).rev,stars:5,note:'合作顺利'})
 for(const s of [seat(0),seat(1)]){
  const view=s.orders.find(o=>o.id===id)
  assert.equal(Object.keys(view.ratings).length,2)
  assert.ok(JSON.stringify(view).includes(note))
 }
 assert.ok(!JSON.stringify(seat(2)).includes(note))
})
