'use strict'
const {test,beforeEach}=require('node:test')
// Keep the 12:30 and 12:45 demo windows on the same day, also when CI runs at 12:10–12:25.
beforeEach(ctx=>ctx.mock.method(Date,'now',()=>Date.parse('2026-12-19T10:00:00+08:00')))
const assert=require('node:assert/strict')
const S=require('../app/square.js'),P=require('../app/protocol11.js'),Talk=require('../app/talk11.cjs')
function setup(config={}){
 const db=S.create()
 const user=n=>(op='list',fields={})=>S.run(db,String(n).repeat(32),{op,...fields})
 const a=user(1),b=user(2),c=user(3)
 const balance=a('list',{voice:{i:1},talkPolicy:{move:true,...config.owner}}).balance
 const settings={enabled:true,min:2,maxDaily:5,building:3,distance:6,start:0,end:24}
 b('settings',{...settings,voice:{i:0},talkPolicy:{target:7,delay:15,gate:'东门',...config.helper},...config.b})
 c('settings',{...settings,voice:{i:2},talkPolicy:{target:5,delay:0},...config.c})
 if(config.limit)a('limits',{order:config.limit,daily:100})
 const draft={kind:'meal',auto:true,virtualOnly:false,negotiate11:true,stars:['D01'],agree:true,building:true,
 food:'牛肉面',dorm:'3号楼',place:'3号楼南门',canteen:'东区食堂',time:'12:30',fee:5,...config.draft}
 const id=a('publish',draft).createdId
 const order=()=>db.orders.find(o=>o.id===id)
 const view=(seat=a)=>seat().orders.find(o=>o.id===id)
 const ready=()=>{order().negotiation.next=Date.now()-5000;return view().talk}
 const vote=(seat,choice,key=order().talk?.key)=>seat('talkVote',{id,key,choice,agree:choice==='yes'})
 return {db,a,b,c,id,order,view,ready,vote,balance}
}
test('双方仅确认同一版，补差一次，送达签收后双方互评',()=>{
 const {db,a,b,c,id,view,ready,vote,balance}=setup()
 assert.equal(view().talk.peer,'D01')
 assert.equal(view(c),undefined)
 assert.throws(()=>vote(c,'yes'))
 assert.throws(()=>vote(a,'yes'))
 assert.throws(()=>b('offer',{id,rev:view().rev,agree:true}))
 const t=ready()
 assert.deepEqual(t,view(b).talk)
 assert.deepEqual([t.terms.place,t.terms.time,t.terms.fee],['3号楼东门','12:45',6])
 assert.deepEqual(view().events.filter(e=>e.type==='BID').map(e=>e.payload.tone),['元气','温柔'])
 assert.ok(P.validate(P.messages(view(b))).ok)
 assert.ok(!JSON.stringify(view(b)).includes('negotiation'))
 assert.ok(!JSON.stringify(view()).includes('talkPolicy'))
 assert.equal(a().people.find(p=>p.id==='D01').min,undefined)
 vote(b,'yes')
 assert.equal(view().stage,'open')
 assert.equal(a().balance,balance-5)
 assert.throws(()=>vote(b,'yes'))
 vote(a,'yes')
 assert.equal(view().stage,'accepted')
 assert.equal(a().balance,balance-6)
 assert.equal(view().events.filter(e=>e.type==='AGREED').length,1)
 assert.throws(()=>vote(a,'yes',1))
 b('deliver',{id,rev:view(b).rev})
 a('receive',{id,rev:view().rev})
 for(const f of [b,a])f('rate',{id,stars:5,note:'准时'})
 assert.equal(view().stage,'done')
 assert.equal(Object.keys(view().ratings).length,2)
 assert.ok(S.audit(db).ok)
})
test('仅主动继续谈一次，旧版无法投票，可换人',()=>{
 const {a,b,c,ready,vote,view}=setup()
 const old=ready();vote(a,'yes');vote(b,'again')
 assert.deepEqual(view().talk.yes,[])
 const next=ready()
 assert.ok(!Talk.same(old.terms,next.terms))
 assert.throws(()=>vote(b,'yes',old.key))
 assert.equal(next.round,2)
 assert.throws(()=>vote(a,'again'))
 vote(a,'next')
 assert.equal(view(b),undefined)
 assert.equal(view(c).talk.peer,'D02')
 assert.equal(view(c).talk.round,1)
 assert.ok(!view(c).events.some(e=>[e.from,e.to].includes('D01')))
 assert.throws(()=>vote(a,'yes',old.key))
})
test('星标条件不符就跳过，候选用尽转广场，主动撤销后退款',()=>{
 for(const config of [{b:{min:9}},{owner:{late:0}},{b:{enabled:false}},{b:{privacy:{blocked:['D00']}}}]){
  const {a,b,c,view,vote,balance}=setup(config)
  assert.equal(view(b),undefined)
  assert.equal(view(c).talk.peer,'D02')
  vote(c,'no')
  assert.equal(view().stage,'open')
  assert.equal(view().auto,false)
  assert.ok(view().publicAt)
  assert.equal(a().balance,balance-5)
  assert.equal(c().declined[0].id,view().id)
  a('cancel',{id:view().id,rev:view().rev})
  assert.equal(a().balance,balance)
 }
})
test('指定伙伴不扩围，地点固定、单笔封顶，撤回后不扣款',()=>{
 const {a,b,c,ready,vote,view,balance}=setup({owner:{move:false},limit:5,draft:{target:'D01',auto:false}})
 const t=ready()
 assert.equal(t.terms.place,'3号楼南门')
 assert.equal(t.terms.fee,5)
 vote(a,'yes');vote(b,'no')
 assert.equal(view().stage,'cancelled')
 assert.ok(!view(c))
 assert.equal(a().balance,balance)
})
test('接单时段与课表、改动后的偏好在最后一步仍有效',()=>{
 const plan={classes:Array.from({length:7},()=>[[730,780]]),free:Array.from({length:7},()=>[[690,730]])}
 const {a,b,c,ready,vote,view}=setup({b:{plan}})
 assert.equal(view(b),undefined)
 ready();vote(c,'yes')
 a('list',{privacy:{blocked:['D02']}})
 assert.throws(()=>vote(a,'yes'))
 assert.notEqual(view().stage,'accepted')
})
test('六种性格都能独立发出邀请和报价，不能突破预算',()=>{
 const o={food:'米线',place:'3号楼南门',time:'12:30',fee:5}
 const calls=Talk.tones.map((_,i)=>Talk.invite(o,i))
 const offers=Talk.tones.map((_,i)=>Talk.propose(o,{id:'D01',min:0,enabled:true},Talk.policy({extra:0}),Talk.policy({},i),()=>true))
 assert.equal(new Set(calls).size,6)
 assert.equal(new Set(offers.map(x=>x.turns[0].text)).size,6)
 assert.ok(offers.every(x=>x.deal.fee===5))
})
test('网页 Agent 链路使用双方性格和本轮条件，单条消息去重，不向模型传私有规则',async()=>{
 const {db,id,ready,view}=setup();ready()
 const requests=[]
 const agent=require('../app/agent.cjs').createAgent({
 env:{TUNT_AGENT_KEY:'test-not-a-key',TUNT_AGENT_MODEL:'mock-model',TUNT_AGENT_URL:'https://example.invalid/v1/chat/completions'},
 request:async(_url,opt)=>{
  requests.push(JSON.parse(JSON.parse(opt.body).messages[1].content))
  return Response.json({choices:[{message:{content:JSON.stringify({text:requests.at(-1).task.time+requests.at(-1).task.place+'，'+requests.at(-1).task.fee+'积分，我去问问主人。'})}}]})
 }})
 const relay=require('../app/relay.cjs').create(agent)
 for(const e of view().events.filter(e=>['BID','DRAFT'].includes(e.type))){
   await Promise.all(['1','2'].map(n=>relay.turn(db,n.repeat(32),{id,event:e.id})))
 }
 assert.equal(requests.length,2)
 assert.deepEqual(requests.map(r=>r.tone),['元气','温柔'])
 assert.deepEqual(requests.map(r=>r.task.fee),[7,6])
 assert.doesNotMatch(JSON.stringify(requests),/talkPolicy|negotiation|test-not-a-key|3号楼/)
 assert.equal(view().stage,'open')
})


test('首轮可直接换伙伴，不必再谈，指定伙伴不可改派',()=>{
 const {a,b,c,view,vote,ready}=setup()
 const first=ready()
 assert.equal(first.round,1)
 assert.equal(view().events.filter(e=>e.type==='DRAFT').length,0)
 assert.throws(()=>vote(b,'next'))
 vote(a,'next')
 assert.equal(view(b),undefined)
 assert.equal(view(c).talk.peer,'D02')
 const single=setup({draft:{target:'D01',auto:false}})
 single.ready()
 assert.throws(()=>single.vote(single.a,'next'))
 assert.equal(single.view().talk.peer,'D01')
})
