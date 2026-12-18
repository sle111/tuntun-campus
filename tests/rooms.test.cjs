'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const rooms=require('../app/rooms.cjs')
const legacy=require('../app/meal.cjs')

function start(){
 const {token,invites}=rooms.create()
 const clients=[token,...invites.map(k=>rooms.claim(k).token)]
 return clients.map(k=>{
  const {role,engine}=rooms.get(k)
  const read=()=>engine.view(role)
  const run=(action,extra={})=>{
   const {id,rev}=read()
   return engine.act(role,{id,rev,action,...extra})
  }
  return {role,engine,read,run}
 })
}
function ask(owner){
 const v=owner.run('parse',{line:owner.read().example})
 return owner.run('ask',{card:v.task})
}
function nowTest(fn){
 const original=Date.now
 let now=Date.now()
 Date.now=()=>now
 try{fn(ms=>{now+=ms})}finally{Date.now=original}
}

test('三席独立凭证、一次性邀请、十秒在线状态与脱敏',()=>nowTest(advance=>{
 const {token,invites}=rooms.create()
 assert.equal(new Set([token,...invites]).size,3)
 for(const value of [token,...invites])assert.match(value,/^[a-zA-Z0-9_-]{32}$/)
 assert.throws(()=>rooms.claim(token),/邀请/)
 assert.throws(()=>rooms.get(invites[0]),/凭证/)
 assert.deepEqual(rooms.get(token).online,[true,false,false])
 const second=rooms.claim(invites[1])
 assert.equal(second.role,2)
 assert.throws(()=>rooms.claim(invites[1]),/已使用/)
 assert.deepEqual(rooms.get(second.token).invites,[])
 const owner=rooms.get(token)
 assert.deepEqual(owner.invites,[invites[0],null])
 owner.invites[0]='changed'
 assert.equal(rooms.claim(rooms.get(token).invites[0]).role,1)
 assert.deepEqual(rooms.get(token).online,[true,true,true])
 assert.deepEqual(rooms.get(token).invites,[null,null])
 advance(10001)
 assert.deepEqual(rooms.get(second.token).online,[false,false,true])
}))
test('不同房间、默认单机实例及账本互不影响；拒绝过期快照和越权',()=>{
 const [owner,a,b]=start(),[other]=start(), original=legacy.summary()
 const otherId=other.read().id
 assert.notEqual(owner.read().id,otherId)
 assert.throws(()=>a.engine.view(0),/无权/)
 assert.throws(()=>b.engine.act(1,{}),/无权/)
 assert.throws(()=>a.engine.summary(),/无权/)
 assert.throws(()=>a.engine.reset(),/无权/)
 assert.throws(()=>b.engine.admin({type:'limits'}),/无权/)
 assert.throws(()=>a.run('parse',{line:'测试'}),/仅限/)
 assert.throws(()=>a.engine.act(1,undefined),/无效/)
 const task=ask(owner)
 assert.throws(()=>other.engine.act(0,{id:task.id,rev:0,action:'parse',line:'模拟'}),/进度/)
 const snapshot=owner.engine.summary()
 snapshot.bank.entries.length=0
 snapshot.s.roster[0].name='改动'
 assert.equal(owner.engine.summary().bank.entries.length,1)
 assert.equal(owner.read().roster[0].name,'小禾')
 assert.equal(other.read().roster[0].name,'小禾')
 assert.equal(a.read().roster.length,0)
 assert.equal(a.read().members.length,1)
 assert.equal(other.engine.summary().bank.hold,0)
 assert.equal(legacy.summary().bank.hold,original.bank.hold)
 assert.equal(legacy.summary().s.id,original.s.id)
 const {id,rev}=a.read()
 a.run('pass')
 assert.throws(()=>b.engine.act(2,{id,rev,action:'pass'}),/进度/)
 owner.engine.reset()
 assert.equal(owner.engine.summary().bank.hold,0)
 assert.equal(other.read().id,otherId)
})
test('询问 → 婉拒、改价 → 主人接受 → 交接 → 双方评分',()=>{
 const [owner,a,b]=start()
 const v=ask(owner)
 assert.equal(v.members.length,2)
 assert.equal(owner.engine.summary().bank.hold,5)
 b.run('pass')
 assert.throws(()=>b.run('offer',{card:v.task}))
 a.run('offer',{card:{...v.task,fee:6}})
 assert.equal(b.read().proposal,null)
 assert.equal(b.read().task,null)
 assert.equal(b.read().helper,null)
 assert.throws(()=>a.run('accept'))
 owner.run('accept')
 assert.equal(owner.engine.summary().bank.hold,6)
 assert.throws(()=>b.run('deliver'))
 a.run('deliver')
 assert.throws(()=>b.run('receive'))
 owner.run('receive')
 const {user,hold,peer}=owner.engine.summary().bank
 assert.deepEqual([user,hold,peer],[294,0,106])
 const rating={stars:5,note:'准时'}
 assert.throws(()=>b.run('rate',rating))
 a.run('rate',rating)
 assert.throws(()=>a.run('rate',rating))
 owner.run('rate',rating)
 assert.equal(owner.read().stage,7)
 assert.deepEqual(b.read().ratings,{})
 assert.equal(owner.read().events.filter(e=>e.type==='RATED').length,2)
})
test('偏好、超时退款与争议只影响当前房间',()=>nowTest(advance=>{
 const [owner,a]=start(),[other]=start()
 owner.engine.admin({type:'prefs',building:false})
 const v=owner.run('parse',{line:owner.read().example})
 assert.throws(()=>owner.run('ask',{card:v.task}),/楼栋/)
 ask(other)
 owner.engine.admin({type:'prefs',building:true})
 owner.engine.admin({type:'limits',each:10,day:20,seconds:5})
 owner.run('ask',{card:v.task})
 advance(5100)
 assert.equal(owner.read().stage,1)
 assert.equal(owner.engine.summary().bank.hold,0)
 assert.equal(other.engine.summary().bank.hold,5)
 owner.run('ask',{card:v.task})
 a.run('offer',{card:v.task})
 owner.run('accept')
 function review(type){const {id,rev}=owner.read();owner.engine.admin({id,rev,type,note:'模拟复核'})}
 review('issue')
 assert.throws(()=>a.run('deliver'),/争议/)
 review('refund')
 assert.equal(owner.read().stage,8)
 assert.equal(owner.engine.summary().bank.user,300)
 assert.equal(other.engine.summary().bank.hold,5)
}))
test('过期自动回收邀请与凭证，旧门面不可访问；房间容量有上限',()=>nowTest(advance=>{
 const {token,invites}=rooms.create(),owner=rooms.get(token)
 advance(7200001)
 assert.throws(()=>owner.engine.view(0),/过期/)
 assert.throws(()=>rooms.get(token),/过期/)
 assert.throws(()=>rooms.claim(invites[0]),/过期/)
 const active=rooms.create()
 for(let h=1;h<24;h++){advance(3600000);rooms.get(active.token)}
 advance(3600000)
 assert.throws(()=>rooms.get(active.token),/过期/)
 for(let i=0;i<100;i++)rooms.create()
 assert.throws(()=>rooms.create(),/上限/)
 advance(7200001)
 assert.doesNotThrow(()=>rooms.create())
}))
