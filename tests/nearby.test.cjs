'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict'),Square=require('../app/square.js'),Proto=require('../app/protocol11.js')
const pub={op:'publish',urgency:'urgent',food:'鸡蛋面',canteen:'东区食堂',kind:'meal',place:'1号楼南门',building:true,time:'12:30',fee:8,agree:true}
function scene(n=9){
 const db=Square.create()
 const act=(i,x={})=>Square.run(db,i.toString(16).padStart(32,'0'),{op:'list',...x})
 const join=(i,fields={})=>act(i,{op:'settings',min:0,building:i<=3?1:i<=6?4:7,start:0,end:24,distance:6,enabled:true,maxDaily:10,types11:'不限类型',...fields})
 for(let i=0;i<=n;i++)join(i)
 const post=(fields={},i=0)=>{const id=act(i,{...pub,...fields}).createdId;return db.orders.find(o=>o.id===id)}
 const view=(i,o)=>act(i).orders.find(x=>x.id===o.id)
 const send=(i,o,op,x={})=>act(i,{op,id:o.id,rev:o.rev,...x})
 return {db,act,join,post,view,send}
}
test('急需按 2、4、6 栋扩围，每轮三封独立邀请，三轮无人接由主人决定是否公开',()=>{
 const {db,post,view,send,act}=scene()
 const o=post()
 for(let r=0;r<3;r++){
  const ids=[1,2,3].map(i=>i+3*r)
  assert.equal(o.round,r+1)
  assert.deepEqual(new Set(o.invited),new Set(ids.map(i=>'D0'+i)))
  if(r<2)assert.equal(view(9,o),undefined)
  for(const i of ids){
   const v=view(i,o)
   assert.equal(v.inbox11.to,'D0'+i)
   assert.equal(v.inbox11.from,'D00')
   assert.equal(v.inbox11.payload.urgency,'urgent')
   assert.ok(Proto.validate([v.inbox11]).ok)
   assert.deepEqual(v.events.map(e=>e.type),['INVITE'])
   assert.equal(o.round,r+1)
   send(i,o,'pass')
  }
 }
 assert.equal(o.events.filter(e=>e.type==='INVITE').length,9)
 assert.equal(o.events.filter(e=>e.type==='ROUND').flatMap(e=>e.payload.ranked).filter(x=>/时段合适.*信用/.test(x.reason)).length,9)
 assert.ok(o.exhausted&&o.auto&&!o.publicAt)
 assert.throws(()=>send(1,o,'makePublic'))
 send(0,o,'makePublic')
 assert.ok(!o.auto&&o.publicAt);assert.equal(act(0).held,8)
 send(0,o,'cancel');assert.equal(act(0).balance,300)
 assert.ok(Square.audit(db).ok)
})
test('普通取件双向投递和超时转广场，楼距外不提前收到，保留同一笔担保',()=>{
 const {db,post,view,act}=scene(4)
 const o=post({urgency:'normal',food:'取快递',pickup:'东区驿站',kind:'errand',canteen:''},1)
 assert.equal(view(0,o).inbox11.payload.pickup,'东区驿站')
 assert.equal(view(4,o),undefined)
 Square.expire(db,o.lastAskAt+59999);assert.ok(o.auto)
 Square.expire(db,o.lastAskAt+60000);assert.ok(!o.auto)
 assert.equal(view(4,o).inbox11,undefined)
 assert.equal(act(1).held,8)
 assert.equal(o.events.filter(e=>e.type==='PUBLIC').length,1)
 assert.equal(o.events.filter(e=>e.type==='AUTHORIZE').length,1)
})
test('未加入协商的同轮候选人看不到报价，拒绝后留给同轮其余人，双确认后停止匹配',()=>{
 const {db,post,view,send,act}=scene(5)
 const o=post()
 send(1,o,'seekTalk')
 assert.ok(view(2,o).onHold&&!view(2,o).talk)
 assert.deepEqual(view(2,o).events.map(e=>e.type),['INVITE'])
 assert.throws(()=>send(2,o,'seekTalk'))
 send(1,o,'talkVote',{key:o.talk.key,choice:'no'})
 assert.equal(o.round,1)
 send(2,o,'seekTalk')
 o.negotiation.next-=9000;act(0)
 send(2,o,'talkVote',{key:o.talk.key,choice:'yes',agree:true})
 Square.expire(db,Date.now()+65000);assert.equal(o.round,1)
 send(0,o,'talkVote',{key:o.talk.key,choice:'yes',agree:true})
 assert.equal(o.stage,'accepted');assert.equal(o.helper,'D02')
 assert.equal(view(3,o),undefined);assert.ok(Square.audit(db).ok)
})
test('无人时急单等待新上线的合适同学，拒收类型、屏蔽、暂停接单均不邀请',()=>{
 const {post,join,act,view}=scene(0)
 join(1,{types11:'取件'});join(2,{enabled:false});join(3,{privacy:{blocked:['D00']}})
 const o=post()
 assert.ok(o.waiting&&!o.publicAt)
 join(4);o.lastAskAt-=5500;act(0)
 assert.equal(view(4,o).inbox11.type,'INVITE');assert.equal(o.round,1)
 assert.deepEqual(o.asked,['D04'])
})
test('星标只优先一轮，超时后重新按当前在线状态筛选，重复发布不重复冻结',()=>{
 const {post,act,view}=scene(6)
 const req={stars:['D05'],requestId:'a'.repeat(18)}
 const o=post(req);assert.equal(post(req).id,o.id)
 assert.deepEqual(o.invited,['D05'])
 o.lastAskAt-=61000;act(0)
 assert.equal(o.round,2);assert.equal(o.invited.length,3)
 assert.equal(view(5,o),undefined);assert.equal(act(0).held,8)
})

test('虚拟同学主动发来协议邀请，错席、过期轮次和改价包均不可用',()=>{
 const now=Date.now
 try{
  Date.now=()=>Date.parse('2026-12-19T12:00:00+08:00')
  const {db,act}=scene(0)
  require('../app/classmates.cjs').enable(db)
  let packet
  for(let id=0;id<40&&!packet;id++){
   db.classmates.rng=id;db.classmates.next=0
   const v=act(0).orders.find(x=>x.student&&x.inbox11)
   if(v)packet=v
   else db.orders=db.orders.filter(x=>!x.student)
  }
  assert.ok(packet)
  const m=packet.inbox11
  assert.equal(m.payload.virtual,true)
  assert.ok(Proto.validInvite(m,packet,'D00'))
  assert.equal(Proto.validInvite(m,packet,'D01'),false)
  assert.equal(Proto.validInvite(m,{...packet,round:2},'D00'),false)
  assert.equal(Proto.validInvite({...m,payload:{...m.payload,fee:m.payload.fee+1}},packet,'D00'),false)
 }finally{Date.now=now}
})
test('模型未回复也不会让急单停在首轮，旧邀请失效',()=>{
 const {db,post,view,send}=scene(6)
 const o=post()
 send(1,o,'seekTalk')
 Square.expire(db,o.lastAskAt+61000)
 assert.equal(o.round,2)
 assert.equal(o.talk,undefined)
 assert.equal(view(1,o),undefined)
 assert.equal(o.invited.length,3)
})

test('两位同学分别回应，报价和确认按人隔离，不能成交两次',()=>{
 const {post,view,send,act,db}=scene(3)
 const o=post()
 const join=i=>send(i,o,'joinTalk',{inviteId:view(i,o).inbox11.msgId})
 join(1);join(2)
 for(const lane of [o,...o.otherTalks])lane.negotiation.next-=8000
 const owner=view(0,o)
 assert.equal(owner.options.length,2)
 for(const i of [1,2]){
   const v=view(i,o)
   assert.equal(v.talk.peer,'D0'+i)
   assert.ok(v.talk.ready&&!v.options&&!v.otherTalks)
   assert.ok(v.events.every(e=>[e.from,e.to].includes(v.talk.peer)))
 }
 assert.ok(!view(3,o).talk)
 const vote=(i,key)=>send(i,o,'talkVote',{choice:'yes',agree:true,key})
 const [one,two]=owner.options
 assert.throws(()=>vote(2,one.key))
 vote(1,one.key);vote(2,two.key)
 vote(0,two.key)
 assert.equal(o.helper,'D02');assert.equal(o.stage,'accepted')
 assert.equal(view(1,o),undefined)
 assert.throws(()=>vote(0,one.key))
 assert.equal(o.events.filter(e=>e.type==='AGREED').length,1)
 assert.ok(Square.audit(db).ok)
})
test('牛肉面首位超时后切换到虚拟同学，自动恢复旧单，签收支付并双盲互评',()=>{
 const {post,view,send,act,db}=scene(1)
 const o=post({food:'牛肉面',place:'3号楼南门',fee:5})
 send(1,o,'seekTalk')
 o.lastAskAt-=61000
 require('../app/classmates.cjs').enable(db)
 act(0)
 assert.equal(o.round,2)
 assert.ok(o.invited.length>0&&o.invited.length<=3&&o.invited.every(id=>id.startsWith('V')))
 assert.equal(view(1,o),undefined)
 o.exhausted=true;o.round=1;o.invited=[];o.asked=['D01']
 delete o.talk;delete o.otherTalks;delete o.negotiation
 act(0)
 assert.ok(o.talk.virtual&&!o.exhausted&&o.round===2)
 for(const lane of [o,...o.otherTalks||[]])lane.negotiation.next-=8000
 const chosen=view(0,o).talk
 send(0,o,'talkVote',{choice:'yes',agree:true,key:chosen.key})
 assert.equal(o.helper,chosen.peer);assert.ok(o.simHelp)
 send(0,o,'simulateDeliver')
 const res=send(0,o,'receive')
 assert.equal(res.balance,300-o.fee);assert.equal(res.held,0)
 assert.equal(res.ledger.filter(x=>x.type==='FREEZE').length,1)
 assert.equal(res.ledger.filter(x=>x.type==='REFUND').length,0)
 assert.deepEqual(res.ledger.filter(x=>x.type==='RELEASE').map(x=>[x.other,x.amount]),[[chosen.peer,o.fee]])
 assert.equal(db.virtualAccounts[chosen.peer].balance,300+o.fee)
 assert.equal(view(0,o).peerRated,true)
 assert.deepEqual(view(0,o).ratings,{})
 assert.ok(!view(0,o).events.some(e=>e.type==='RATED'))
 assert.throws(()=>send(0,o,'receive'))
 const result=send(0,o,'rate',{stars:2,note:'送达慢了点'})
 const card=view(0,o)
 assert.equal(card.ratings[chosen.peer].stars,5)
 assert.equal(card.ratings.D00.stars,2)
 assert.equal(card.virtualScore,76)
 assert.equal(card.creditAfter.D00,result.creditMe.score)
 assert.equal(card.creditAfter[chosen.peer],card.virtualScore)
 assert.throws(()=>send(0,o,'rate',{stars:3,note:''}),/已评价/)
 assert.equal(act(0).balance,res.balance)
 assert.ok(Square.audit(db).ok)
})

test('三人分别回应，发单人只拒绝其中一位，其他两人的报价、同意和担保均保留',()=>{
 const {db,act,post,view,send}=scene(6)
 const o=post()
 for(const i of [1,2,3])send(i,o,'joinTalk',{inviteId:view(i,o).inbox11.msgId})
 for(const x of [o,...o.otherTalks])x.negotiation.next-=6500
 const before=view(0,o)
 assert.equal(before.options.length,3)
 const key=i=>before.options.find(t=>t.peer==='D0'+i).key
 const vote=(me,i,choice)=>send(me,o,'talkVote',{key:key(i),choice,agree:true})
 vote(3,3,'yes')
 vote(0,2,'next')
 const after=view(0,o)
 assert.equal(after.round,1)
 assert.deepEqual(after.refused,['D02'])
 assert.equal(view(2,o),undefined)
 assert.equal(after.options.length,2)
 for(const i of [1,3]){
   const t=after.options.find(t=>t.key===key(i))
   assert.deepEqual(t.terms,before.options.find(t=>t.key===key(i)).terms)
   assert.deepEqual(t.yes,i===3?['D03']:[])
 }
 assert.throws(()=>vote(0,2,'yes'))
 assert.equal(act(0).held,8)
 vote(0,3,'yes')
 assert.equal(o.helper,'D03')
 assert.equal(o.stage,'accepted')
 assert.ok(Square.audit(db).ok)
})
test('只关闭指定邀请，逐一不选到最后才换人，过期操作不影响新候选',()=>{
 const {post,view,send,act}=scene(6)
 const o=post()
 const args=i=>({peer:'D0'+i,inviteId:view(i,o).inbox11.msgId})
 const a=args(1),b=args(2),c=args(3)
 assert.throws(()=>send(2,o,'skipInvite',a))
 assert.throws(()=>send(0,o,'skipInvite',{...b,peer:a.peer}))
 send(1,o,'joinTalk',a)
 assert.throws(()=>send(0,o,'skipInvite',a))
 send(0,o,'skipInvite',b)
 assert.equal(o.round,1);assert.equal(o.talk.peer,'D01')
 send(0,o,'talkVote',{choice:'next',key:o.talk.key})
 assert.equal(o.round,1);assert.deepEqual(o.invited,['D03'])
 send(0,o,'skipInvite',c)
 assert.equal(o.round,2)
 assert.deepEqual(new Set(o.invited),new Set(['D04','D05','D06']))
 assert.throws(()=>send(0,o,'skipInvite',c))
 assert.equal(act(0).held,8)
 assert.equal(o.events.filter(e=>e.type==='AUTHORIZE').length,1)
})

test('互助日记只在签收后生成，双方只看到最终协商，拒绝和未入选的同学均无记录',()=>{
 const {post,view,send}=scene(3),o=post()
 for(const i of [1,2,3])send(i,o,'joinTalk',{inviteId:view(i,o).inbox11.msgId})
 for(const lane of [o,...o.otherTalks])lane.negotiation.next-=8000
 const keys=new Map(view(0,o).options.map(t=>[t.peer,t.key]))
 const vote=(i,id,choice)=>send(i,o,'talkVote',{choice,key:keys.get(id),agree:true})
 vote(0,'D01','next')
 vote(2,'D02','yes')
 vote(0,'D02','yes')
 assert.deepEqual(Square.journalEvents(o,'D00'),[])
 send(2,o,'deliver')
 assert.deepEqual(Square.journalEvents(o,'D02'),[])
 send(0,o,'receive')
 for(const i of [0,2]){
  const events=Square.journalEvents(view(i,o),'D0'+i)
  assert.equal(events.at(-1).type,'RECEIVED')
  assert.equal(events.filter(e=>e.type==='BID').length,2)
  assert.ok(!events.some(e=>['D01','D03'].includes(e.from)||['D01','D03'].includes(e.to)||e.type==='DECLINE'))
 }
 for(const id of ['D01','D03'])assert.deepEqual(Square.journalEvents(o,id),[])
 assert.ok(o.events.some(e=>e.type==='DECLINE'))
})
test('退款、仅有完成状态但缺少签收凭据和预置样例均不生成互助日记',()=>{
 const o={owner:'D00',helper:'D01',stage:'done',events:[{type:'AGREED',from:'D01',to:'D00'}]}
 assert.deepEqual(Square.journalEvents(o,'D00'),[])
 o.events.push({type:'RECEIVED',from:'D00',to:'D01'})
 assert.deepEqual(Square.journalEvents({...o,stage:'cancelled'},'D00'),[])
 assert.deepEqual(Square.journalEvents({...o,seed:true},'D00'),[])
})
