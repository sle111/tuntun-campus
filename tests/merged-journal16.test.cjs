'use strict'
const {test,after}=require('node:test'),assert=require('node:assert/strict')
const {attach}=require('../app/meet-campus.cjs')
const base=Date.parse('2026-12-21T02:00:00Z'),when=base+7200000
const x={op:'new',peer:'D01',task:'一起自习',where:'图书馆',when,len:30}
const prefs={op:'prefs',on:true,off:false,area:'东校区',interest:'学习',at:'12:00',limit:2}
function setup(){
 const people=['小禾','阿柚','七喜'].map((name,i)=>({name,id:'D0'+i,online:true}))
 const db={durable:true,seats:Object.fromEntries(people.map(p=>[p.id,{}]))}
 const sessions=people.map(p=>(appointment,now=base)=>attach(db,{me:p.id,people},{voice:{s:3,i:1},appointment},now))
 sessions.forEach(run=>run())
 return sessions
}
test('校园邀约只接真人，匹配只选同区域主动接收的同学',()=>{
 const [a,b,c]=setup()
 assert.throws(()=>a({...x,mode:'solo'}))
 assert.throws(()=>a({...x,mode:'virtual'}))
 assert.throws(()=>a({...x,peer:'D06'}))
 b({...prefs,area:'西校区'});c(prefs)
 assert.throws(()=>a({...x,match:true,area:'南校区'}))
 const [r]=a({...x,match:true,area:'东校区'}).appointments
 assert.equal(r.pets[1].n,'七喜');assert.equal(b().appointments.length,0)
 assert.equal(c().appointments[0].state,'wait')
})
test('领取不等于确认，第三人不可领取同一个码，过期不能领',()=>{
 const [a,b,c]=setup()
 const ticket=a({...x,op:'makeLink'}).invitationCode
 assert.throws(()=>a({op:'claimLink',ticket}))
 const [r]=b({op:'claimLink',ticket}).appointments
 assert.deepEqual(r.votes,[false,false]);assert.equal(r.state,'wait')
 assert.throws(()=>c({op:'claimLink',ticket}))
 const expired=a({...x,op:'makeLink'}).invitationCode
 assert.throws(()=>c({op:'claimLink',ticket:expired},base+901000))
})
test('虚拟同学单向主动邀请，限额、拒绝、完成与过期',()=>{
 const [a,b,c]=setup()
 const ask={op:'campus'}
 a({...prefs,off:true});assert.equal(a(ask).appointments.length,0)
 a({...prefs,limit:0});assert.equal(a(ask).appointments.length,0)
 a(prefs)
 const [r]=a(ask).appointments
 assert.ok(r.incoming);assert.notEqual(r.pets[1].id,'D01')
 assert.equal(a(ask).appointments.length,1)
 assert.equal(b().appointments.length,0)
 assert.throws(()=>b({op:'confirm',id:r.id,rev:r.rev}))
 const [yes]=a({op:'confirm',id:r.id,rev:r.rev}).appointments
 assert.equal(yes.state,'yes')
 assert.equal(a({op:'done',id:r.id,rev:yes.rev},r.when).appointments[0].state,'done')
 const [rb]=b(ask).appointments
 assert.equal(b({op:'decline',id:rb.id,rev:rb.rev}).appointments[0].state,'no')
 assert.equal(b(ask).appointments.length,1)
 const [rc]=c(ask).appointments
 assert.throws(()=>c({op:'confirm',id:rc.id,rev:rc.rev},rc.until))
 assert.equal(c(null,rc.until).appointments[0].state,'late')
})
const fs=require('node:fs'),os=require('node:os'),path=require('node:path')
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'journal16-'))
process.env.TUNT_DATA_DIR=tmp
const {open}=require('../app/storage.cjs')
const {act}=require('../app/business.cjs')
after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
test('真实订单以签收时间归档，只向协商双方返回已保存的模型原话',()=>{
 const s=open('practice',true)
 try{
  const relay=require('../app/relay.cjs').create()
  const run=(n,input={op:'list'})=>act(s,'main',String(n).repeat(32),input,relay)
  const mine=run(1);run(2);run(3)
  const id=run(1,{op:'publish',food:'热干面',time:'12:30',fee:5,building:true,dorm:'3号楼',place:'3号楼南门',agree:true,requestId:'43d5bbad'}).createdId
  const order=()=>s.room('main').orders.find(o=>o.id===id)
  const go=(n,op,v={})=>run(n,{op,id,agree:true,rev:order().rev,...v})
  go(2,'offer',{fee:7,place:'3号楼东门'});go(1,'accept')
  const e=order().events.find(x=>x.type==='OFFER')
  const msg='只属于本次协商的原话'
  s.change('main',d=>{(d.messages??={})[id+':'+e.id]=msg})
  assert.ok(!JSON.stringify(run(1).journal).includes(id+'@'))
  go(2,'deliver');go(1,'receive')
  for(const i of [1,2])assert.ok(run(i).orders.find(o=>o.id===id).events.some(x=>x.diaryTurn===msg))
  assert.ok(!JSON.stringify(run(3)).includes(msg))
  assert.equal(run(1).journal[id+'@'+mine.me].at,Date.parse(order().events.find(x=>x.type==='RECEIVED').at))
 }finally{s.close()}
})
test('AI 对话只补充本轮双方记录，异步返回不能越过确认、改约或重复写入',async()=>{
 const {discuss}=require('../app/meet-campus.cjs')
 const stamp=Date.now(),stage={id:7,me:0,created:stamp,rev:2,state:'wait',task:'一起自习',pets:[{i:2,n:'发起方'},{i:1,n:'接收方'}],until:stamp+900000,people:['D01','D02'],votes:[false,false],mode:'live',log:[]}
 const snap={me:'D01',appointments:[structuredClone(stage)]}
 const store={change:(room,f)=>f({meetState:{items:[stage]}})}
 const write=()=>discuss(store,'main',snap,{op:'new'},{run:async q=>{
  assert.deepEqual(q,{kind:'meeting',activity:'一起自习',from:'理性',to:'温柔'})
  return {lines:['先各自列清单好吗？','我问问主人。']}
 }})
 assert.equal(await write(),true)
 assert.equal(await write(),false)
 assert.deepEqual(stage.votes,[false,false])
 assert.deepEqual(stage.log.map(x=>x.by),[0,1])
 assert.equal(stage.rev,2)
 stage.log.push({by:1,event:'change'});stage.rev++
 assert.equal(await write(),false)
 assert.equal(stage.log.length,3)
 stage.rev--;stage.state='yes'
 assert.equal(await write(),false)
})
