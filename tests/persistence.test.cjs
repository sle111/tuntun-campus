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

test('十单测算来自本席位，跨重启重读，清除测算不修改订单',()=>{
 let s=open('exam',true)
 try{
  const tasks=Array.from({length:10},()=>({food:'牛肉面',place:'东区食堂',time:'12:30',fee:5}))
  const rows=run(s,1,{op:'list',trialTasks:tasks}).trials
  assert.equal(rows.length,10)
  assert.ok(rows.every(x=>x.rounds.every(a=>a.length<=3)))
  s.close();s=open('exam',true)
  assert.equal(run(s,1,{op:'list',wantTrials:true}).trials.length,10)
  assert.equal(run(s,2,{op:'list',wantTrials:true}).trials.length,0)
  assert.equal(require('../manager.cjs').admin('exam',{table:'trials'}).list.length,10)
  run(s,1,{op:'list',trialTasks:[]})
  assert.equal(run(s,1,{op:'list',wantTrials:true}).trials.length,0)
 }finally{s.close()}
})
