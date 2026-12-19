'use strict'
const {test,after}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campus-t-'))
process.env.TUNT_DATA_DIR=dir
const {open,identity}=require('../app/storage.cjs')
const {act,saveDiary}=require('../app/business.cjs')
const relay=require('../app/relay.cjs').create()
const token=n=>String(n).repeat(32)
const meal={op:'publish',food:'热干面',time:'12:30',fee:5,building:true,dorm:'3号楼',place:'3号楼南门',agree:true,requestId:'43d5bbad'}
const run=(s,n,x={op:'list'},name='main')=>act(s,name,token(n),x,relay)
after(()=>fs.rmSync(dir,{recursive:true,force:true}))
test('提交后重开 SQLite 保留余额、流水和授权，同一请求不再次冻结',()=>{
 let s=open('practice',true)
 try{
  run(s,1,{op:'list',privacy:{limit:3},voice:{s:2,i:1}})
  const first=run(s,1,meal)
  assert.equal(first.balance,295)
  s.close();s=open('practice',true)
  const view=run(s,1,meal)
  assert.equal(view.createdId,first.createdId);assert.equal(view.balance,295)
  assert.equal(view.privacy.limit,3)
  assert.equal(s.row('SELECT count(*) n FROM ledger').n,1)
  assert.equal(s.row('SELECT tone FROM accounts').tone,1)
  assert.ok(!s.row('SELECT state FROM sessions').state.includes(token(1)))
  assert.ok(!s.row('SELECT state FROM sessions').state.includes('"reviewKey"'))
  assert.throws(()=>open('practice',true),/运行/)
  assert.equal(run(s,1,{op:'list'},'desk').balance,300)
 }finally{s.close()}
})
test('账本投影失败时整单回滚，不留下冻结、订单或事件',()=>{
 const s=open('wifi',true)
 try{
  run(s,1);s.sql.exec("CREATE TRIGGER break_write BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT,'injected');END")
  assert.throws(()=>run(s,1,meal),/injected/)
  assert.equal(run(s,1).balance,300)
  for(const name of ['orders','ledger','events'])assert.equal(s.row('SELECT COUNT(*) n FROM '+name).n,0)
  s.sql.exec('DROP TRIGGER break_write')
  assert.equal(run(s,1,meal).balance,295)
 }finally{s.close()}
})
test('跨重启完成改价、交付、互评和日记，仅当事人可写，重复签收不重复放款',()=>{
 let s=open('local',true)
 try{
  const a=run(s,1),b=run(s,2)
  const id=run(s,1,meal).createdId
  const doIt=(n,op,v={})=>run(s,n,{op,id,agree:true,rev:s.room('main').orders.find(o=>o.id===id).rev,...v})
  doIt(2,'offer',{fee:7,place:'3号楼东门'});doIt(1,'accept')
  s.close();s=open('local',true)
  doIt(2,'deliver');doIt(1,'receive')
  assert.throws(()=>doIt(1,'receive'))
  assert.equal(run(s,2).balance,307)
  doIt(1,'rate',{stars:4,note:'准时'});doIt(2,'rate',{stars:5})
  const item=id+'@'+a.me
  saveDiary(s,'main',token(1),item,'测试日记')
  assert.throws(()=>saveDiary(s,'main',token(2),item,'越权写入'))
  run(s,1,{op:'list',journalStars:[item]})
  s.close();s=open('local',true)
  assert.equal(run(s,1).journal[item].text,'测试日记')
  assert.equal(run(s,1).journal[item].star,true)
  assert.ok(!(item in run(s,2).journal))
  assert.equal(s.row('SELECT COUNT(*) n FROM reviews').n,2)
  assert.equal(s.row("SELECT COUNT(*) n FROM ledger WHERE kind='RELEASE'").n,1)
  assert.equal(s.all('PRAGMA foreign_key_check').length,0)
  assert.ok(require('../app/square.js').audit(s.room('main')).ok)
 }finally{s.close()}
})
test('邀请候选、授权变更与模型调用摘要可以核对，日志不保存模型输入',async()=>{
 const s=open('lan',true)
 try{
  const first=run(s,1),other=run(s,2)
  run(s,1,{...meal,auto:true,virtualOnly:false,stars:[other.me]})
  assert.ok(s.row('SELECT count(*) n FROM matches').n)
  run(s,1,{op:'list',privacy:{share:{building:'private'}}})
  assert.ok(s.row('SELECT count(*) n FROM changes').n)
  const agent=s.observe({status:()=>({model:'probe'}),async run(){throw Error('private-input')}})
  await assert.rejects(agent.run({kind:'parse',text:'private-input'}))
  assert.ok(!JSON.stringify(s.all('SELECT * FROM calls')).includes('private-input'))
 }finally{s.close()}
})


const dispatch=require('../app/dispatch15.cjs')
const admin15=table=>require('../scripts/manager.cjs').admin('exam',{table}).list
const query15=(s,i=1)=>run(s,i,{op:'dispatch15',action:'read'})
const req15=(n,batch='',fields={})=>({op:'dispatch15',action:'publish',batch,confirmed:true,rid:String(n).padStart(20,'0'),task:{food:'热干面',place:'图书馆北门',time:'12:30',fee:5,...fields}})
async function settle(s){
 for(let i=0;i<120;i++){
  if(!query15(s).orders.some(o=>!o.closed))return
  await new Promise(r=>setTimeout(r,100))
 }
 assert.fail('未在时限内完成派单')
}
test('现场派单只能逐条确认，首轮先入库，恢复后继续处理，跨席位隔离',async()=>{
 let s=open('exam',true),stop=()=>{}
 try{
  run(s,1);run(s,2)
  assert.throws(()=>run(s,1,{op:'list',trialTasks:[]}),/关闭批量/)
  assert.throws(()=>run(s,1,{...req15(1),confirmed:false}),/核对/)
  assert.throws(()=>run(s,1,req15(1,'',{time:'26:00'})))
  assert.throws(()=>run(s,1,req15(1,'',{food:'电话13812345678'})))
  const first=run(s,1,{...req15(1),helper:'伪造接单人',rounds:[],pass:true})
  assert.equal(first.orders[0].helper,undefined)
  assert.equal(first.orders[0].rounds[0].invites.length,3)
  assert.equal(admin15('offers15').filter(e=>e.status==='待回应').length,3)
  assert.equal(run(s,1,req15(1)).stats.count,1)
  assert.throws(()=>run(s,1,req15(1,'',{time:'13:25'})))
  assert.equal(query15(s,2).stats.count,0)
  s.close();s=open('exam',true);stop=dispatch.worker(s)
  await settle(s)
  const o=query15(s).orders[0]
  assert.match(o.helper,/^V\d\d$/)
  assert.equal(admin15('offers15').filter(e=>e.status==='接单').length,1)
  assert.equal(admin15('orders15')[0].helper,o.helper)
  assert.equal(admin15('batch15')[0].status,'未完成')
 }finally{stop();s.close()}
})
test('同一批十条均保留，无人接不得剔除，整轮拒绝后换人，零候选不造接单',async()=>{
 const s=open('exam',true),stop=dispatch.worker(s)
 try{
  const key=query15(s).batch
  for(let n=2;n<=10;n++)run(s,1,req15(n,key,n===10?{time:'23:59'}:{}))
  await settle(s)
  const {orders,stats}=query15(s)
  assert.equal(stats.count,10);assert.equal(stats.finished,true)
  assert.equal(stats.pass,false);assert.equal(stats.average,null)
  assert.equal(admin15('orders15').length,10)
  assert.ok(orders.some(o=>o.rounds.length>1))
  for(const o of orders){
   const seen=new Set()
   for(const [j,r] of o.rounds.entries()){
    assert.ok(r.invites.length>0&&r.invites.length<=3)
    if(j)assert.ok(o.rounds[j-1].invites.every(e=>e.reply==='婉拒'&&e.at<=r.at))
    for(const e of r.invites){assert.ok(!seen.has(e.student));seen.add(e.student)}
   }
  }
  assert.ok(!orders.at(-1).helper)
  assert.throws(()=>run(s,1,req15(11,key)))
  const next=run(s,1,{...req15(11,key,{fee:0,time:'23:59'}),newBatch:true})
  assert.notEqual(next.batch,key);assert.equal(admin15('batch15').length,2)
  await settle(s)
  assert.equal(dispatch.priority({food:'取件',time:'10:10',fee:4,place:'2号楼'},Array.from({length:20},(_,i)=>'D'+String(i+1).padStart(2,'0'))).queue.length,0)
 }finally{stop();s.close()}
})

test('虚拟同学收取 5 分，重启后双评、账户、信用和两笔流水一致',()=>{
 const name='virtual-credit',send=(op='list',extra={})=>run(s,1,{op,...extra},name)
 let s=open('practice',true)
 try{
  send('limits',{order:5,daily:100})
  const id=send('publish',{...meal,auto:true,food:'牛肉面',canteen:'东区食堂'}).createdId
  const get=()=>send().orders.find(x=>x.id===id)
  const step=(op,extra={})=>send(op,{id,rev:get().rev,agree:true,...extra})
  const peer=get().helper
  assert.match(peer,/^V/)
  step('accept')
  step('simulateDeliver')
  const done=step('receive')
  assert.equal(done.balance,295)
  assert.equal(done.held,0)
  assert.deepEqual(get().ratings,{})
  assert.equal(get().peerRated,true)
  s.close();s=open('practice',true)
  assert.throws(()=>step('receive'))
  step('rate',{stars:1,note:'送达不够及时'})
  s.close();s=open('practice',true)
  assert.equal(send().balance,295)
  assert.equal(get().virtualScore,68)
  const account=s.row('SELECT * FROM accounts WHERE room=? AND seat=?',name,peer)
  assert.equal(account.balance,305)
  assert.equal(account.credit,68)
  assert.equal(s.row('SELECT count(*) n FROM reviews WHERE room=?',name).n,2)
  assert.equal(s.row('SELECT count(*) n FROM ledger WHERE room=?',name).n,2)
  assert.throws(()=>step('rate',{stars:5,note:''}))
 }finally{s.close()}
})
