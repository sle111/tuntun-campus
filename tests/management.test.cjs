'use strict'
const {test,after}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campus-admin-'))
process.env.TUNT_DATA_DIR=dir
const {admin}=require('../scripts/manager.cjs')
const {open}=require('../app/storage.cjs')
const {act}=require('../app/business.cjs')
const relay=require('../app/relay.cjs').create()
after(()=>fs.rmSync(dir,{recursive:true,force:true}))
test('持有冻结金额时先备份，在线禁止重置，离线确认作废再恢复，损坏备份不覆盖',()=>{
 const s=open('local',true),user='1'.repeat(32)
 const post={op:'publish',food:'热干面',time:'12:30',fee:5,building:true,dorm:'3号楼',place:'3号楼南门',agree:true}
 const reset={op:'reset',confirm:'作废本场'}
 let name
 try{
  act(s,'main',user,post,relay)
  assert.throws(()=>admin('local',reset),/停止/)
  name=admin('local',{op:'backup'}).name
  const status=admin('local',{table:'orders'})
  assert.equal(status.stats.held,5);assert.equal(status.errors,0)
  assert.ok(!JSON.stringify(status).includes(user))
  assert.ok(!JSON.stringify(status).includes(post.place))
  assert.throws(()=>admin('local',{table:'sessions'}))
 }finally{s.close()}
 const restore={op:'restore',name,confirm:'恢复备份'}
 assert.throws(()=>admin('practice',restore))
 assert.throws(()=>admin('local',{op:'reset'}))
 admin('local',reset)
 assert.equal(admin('local').stats.total,0)
 admin('local',restore)
 assert.equal(admin('local').stats.held,5)
 fs.truncateSync(path.join(dir,'backups',s.scope,name),42)
 assert.throws(()=>admin('local',restore),/校验/)
 assert.equal(admin('local').stats.held,5)
})
test('两个独立分区同时写入，重置一场不会影响另一场',()=>{
 const a=open('public',true),b=open('wifi',true)
 try{
  act(a,'main','1'.repeat(32),{op:'list'},relay)
  act(b,'main','2'.repeat(32),{op:'list'},relay)
 }finally{a.close();b.close()}
 admin('public',{op:'reset',confirm:'作废本场'})
 assert.equal(admin('public').stats.users,0)
 assert.equal(admin('wifi').stats.users,1)
})
