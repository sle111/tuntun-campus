'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {create,run}=require('../app/square.js')
const {messages,validate,redact,example,amountDiff}=require('../app/protocol11.js')
const token=i=>i.toString(16).padStart(32,'0')
const dir=path.join(__dirname,'..','docs','acceptance','11-带饭协商验收'),file=path.join(dir,'A2A协商示例-脱敏.json')
const hex32=/\b[0-9a-f]{32}\b/i,leak=/"(stars|note|credit|score)"\s*:/
const FIXED=Date.UTC(2025,0,6,4,0,0)
// 固定时钟：示例文件可按同一虚拟时间重新生成，不依赖运行时刻。
function withClock(ms,fn){
 const Real=Date
 const Fake=class extends Real{constructor(...a){super(...(a.length?a:[ms]))}static now(){return ms}}
 global.Date=Fake
 try{return fn()}finally{global.Date=Real}
}
// 三个 token：1 发起人，2 第三方候选（婉拒），3 广场报价者（最终成为接单人）。
// 主链要求每次操作携带当前订单版本 rev，step 先查询再提交。
function negotiate(){
 const db=create(),act=(i,op,d={})=>run(db,token(i),{op,...d})
 const id=act(1,'publish',{agree:true,food:'热干面',canteen:'东区食堂',place:'3号楼南门',dorm:'3号楼',building:true,time:'12:30',fee:5}).createdId
 const step=(i,op,d={})=>act(i,op,{id,rev:act(i,'list').orders.find(o=>o.id===id).rev,...d})
 step(2,'pass')
 step(3,'offer',{agree:true,fee:7,place:'3号楼东门'})
 step(1,'counter',{agree:true,fee:6})
 step(3,'offer',{agree:true,fee:6})
 step(1,'accept',{agree:true})
 step(3,'deliver')
 step(1,'receive')
 step(1,'rate',{stars:5,note:'准时送到，谢谢'})
 step(3,'rate',{stars:4})
 return db.orders.find(o=>o.id===id)
}
test('三人协商事件转为 A2A 消息：字段齐全、角色正确、版本按序号递增并通过 validate',()=>{
 const order=negotiate(),list=messages(order)
 assert.ok(validate(list).ok,JSON.stringify(validate(list).errors))
 assert.deepEqual(list.map(m=>m.type),['AUTHORIZE','PUBLISH','DECLINE','OFFER','SUGGEST','COUNTER','OFFER','AGREED','ARRIVED','RECEIVED','RATED','RATED'])
 assert.deepEqual([...new Set(list.map(m=>m.role))].sort(),['candidate','helper','owner'])
 assert.equal(list[0].role,'owner');assert.equal(list[2].role,'candidate')
 assert.equal(list.filter(m=>m.type==='OFFER')[0].role,'helper')
 list.forEach((m,i)=>{
  assert.equal(m.version,'1.0');assert.equal(m.taskId,order.id);assert.equal(m.msgId,order.id+'-'+(i+1))
  assert.equal(m.rev,i);assert.equal(m.at,order.events[i].at);assert.equal(typeof m.payload,'object')
 })
 assert.equal(list[0].from,'owner:'+order.owner);assert.equal(list[1].to,'square')
 assert.deepEqual(list[5].payload.fee,6)
 assert.equal(list.filter(m=>m.type==='RATED')[0].payload.stars,5)
})
test('validate 拒绝重复 msgId 与结构错误，并逐条给出原因',()=>{
 const list=messages(negotiate())
 const dup=validate([...list,list[0]])
 assert.equal(dup.ok,false);assert.equal(dup.errors.length,1);assert.match(dup.errors[0],/msgId.*重复/)
 assert.equal(validate([]).ok,true)
 assert.equal(validate(null).ok,false)
 const bad=validate([{...list[1],at:'昨天中午'},{...list[1],msgId:'SQ-x-9',role:'admin'},null,{...list[1],rev:-1,payload:[]}])
 assert.equal(bad.ok,false)
 for(const part of [/重复/,/msgId 应为/,/role 应为/,/必须是对象/,/rev 应为/,/payload 应为/,/at 应为/])assert.ok(bad.errors.some(e=>part.test(e)),String(part))
 assert.ok(bad.errors.some(e=>e==='第 3 条：必须是对象'))
 assert.match(bad.errors.at(-1),/^第 4 条（SQ-[^）]+）：payload 应为/)
 assert.equal(validate(list).errors.length,0)
})
test('redact 移除星数、评语、信用分与席位令牌，保留协商字段且不改动输入',()=>{
 const list=messages(negotiate())
 const seat=token(9),inner=token(8)
 list.push({...list[1],msgId:list[1].taskId+'-99',type:'RATED',payload:{seat,credit:120,score:98.5,stars:5,note:'内部评语',nested:[{note:'私密',xMealSeat:inner}],keep:'3号楼南门',fee:6,text:'凭证 '+token(7)+' 已嵌入'}})
 const out=redact(list),text=JSON.stringify(out)
 assert.ok(!leak.test(text),text);assert.ok(!hex32.test(text),text)
 assert.ok(JSON.stringify(list).includes(seat));assert.ok(JSON.stringify(list).includes('内部评语'))
 const extra=out.at(-1).payload
 assert.deepEqual(extra.keep,'3号楼南门');assert.equal(extra.fee,6);assert.equal(extra.nested.length,1);assert.equal(Object.keys(extra.nested[0]).length,0)
 assert.equal(extra.text,'凭证 [已脱敏] 已嵌入')
 const rated=out.filter(m=>m.type==='RATED')
 assert.equal(rated.length,3);assert.ok(rated.every(m=>!('stars'in m.payload)&&!('note'in m.payload)))
 assert.deepEqual(Object.keys(rated[0].payload).sort(),['at','target'])
 assert.deepEqual(out[5].payload,out[5].payload&&list[5].payload)
 assert.equal(out[2].type,'DECLINE');assert.equal(out[2].from,list[2].from)
})
test('example() 返回三人脱敏示例，通过 validate 且不含敏感键与令牌',()=>{
 const ex=example(),text=JSON.stringify(ex)
 assert.ok(validate(ex).ok,JSON.stringify(validate(ex).errors))
 assert.deepEqual([...new Set(ex.map(m=>m.role))].sort(),['candidate','helper','owner'])
 assert.ok(!leak.test(text));assert.ok(!hex32.test(text))
 assert.ok(ex.some(m=>m.type==='AUTHORIZE')&&ex.some(m=>m.type==='DECLINE')&&ex.some(m=>m.type==='COUNTER')&&ex.some(m=>m.type==='AGREED'))
 assert.ok(ex.every(m=>m.taskId===ex[0].taskId&&m.version==='1.0'))
})
test('示例 JSON 文件存在、可解析、通过 validate 且不含令牌',()=>{
 assert.ok(fs.existsSync(file))
 const list=JSON.parse(fs.readFileSync(file,'utf8'))
 assert.ok(validate(list).ok,JSON.stringify(validate(list).errors))
 const text=JSON.stringify(list)
 assert.ok(!hex32.test(text));assert.ok(!leak.test(text))
 for(const t of [1,2,3])assert.ok(!text.includes(token(t)))
 for(const type of ['PUBLISH','DECLINE','OFFER','COUNTER','AGREED','ARRIVED','RECEIVED'])assert.ok(list.some(m=>m.type===type),type)
 assert.ok(list.every(m=>m.taskId===list[0].taskId))
})
test('示例文件可由当前 square.js 实现重新生成，固定时钟下与文件逐字节一致',()=>{
 const list=withClock(FIXED,()=>redact(messages(negotiate())))
 assert.equal(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'),JSON.stringify(list,null,2)+'\n')
 assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),list)
 assert.ok(fs.readFileSync(file,'utf8').endsWith(']\n'))
})
test('amountDiff 区分补扣、退差与不变，并拒绝非整数或负数',()=>{
 assert.deepEqual(amountDiff(5,6),{delta:1,direction:'topup'})
 assert.deepEqual(amountDiff(5,4),{delta:1,direction:'refund'})
 assert.deepEqual(amountDiff(5,5),{delta:0,direction:'none'})
 assert.deepEqual(amountDiff(0,50),{delta:50,direction:'topup'})
 assert.deepEqual(amountDiff(50,0),{delta:50,direction:'refund'})
 assert.deepEqual(amountDiff(0,0),{delta:0,direction:'none'})
 for(const bad of [5.5,-1,'5',NaN,Infinity,undefined,null])assert.throws(()=>amountDiff(bad,6),Error)
 for(const bad of [5.5,-1,'6',NaN,Infinity,undefined,null])assert.throws(()=>amountDiff(5,bad),Error)
})
