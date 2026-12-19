'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const {attach}=require('../app/meet-campus.cjs')
const base=Date.parse('2026-12-21T02:00:00Z'),when=base+7200000
function setup(){
 const people=['小禾','阿柚','七喜'].map((name,i)=>({name,id:'D0'+i,online:true}))
 const db={seats:Object.fromEntries(people.map(p=>[p.id,{}]))}
 const [a,b,c]=people.map(p=>(appointment,now=base)=>attach(db,{me:p.id,people},{voice:{s:3,i:1},appointment},now).appointments)
 a();b();c()
 const x={op:'new',peer:'D01',task:'一起自习',where:'图书馆',when,len:30}
 return {a,b,c,db,x}
}
test('16 号校园邀约共用同学身份、改约和双确认，完成后只对双方可见',()=>{
 const {a,b,c,x}=setup()
 const [r]=a(x)
 assert.equal(c().length,0)
 assert.throws(()=>c({op:'confirm',id:r.id,rev:r.rev}))
 const yes={op:'confirm',id:r.id,rev:r.rev}
 const [v]=a(yes)
 assert.equal(v.state,'wait')
 const [change]=b({...x,op:'change',id:v.id,rev:v.rev,when:when+60000})
 assert.deepEqual(change.votes,[false,false])
 assert.throws(()=>a(yes))
 a({...yes,rev:change.rev})
 const [approved]=b({...yes,rev:change.rev})
 assert.equal(approved.state,'yes')
 const done={op:'done',id:approved.id,rev:approved.rev}
 assert.throws(()=>a(done))
 assert.equal(b(done,when+65000)[0].state,'done')
 assert.equal(a(undefined,when+65000)[0].state,'done')
 assert.equal(c().length,0)
})
test('16 号邀约检查拉黑、地点授权、课表与过期',()=>{
 const {a,b,db,x}=setup()
 db.seats.D01.privacy={blocked:['D00']};assert.throws(()=>a(x))
 db.seats.D01.privacy={place:false};assert.throws(()=>a(x))
 db.seats.D01.privacy={};db.seats.D01.plan={classes:Array.from({length:7},()=>[[700,740]])}
 assert.throws(()=>a(x))
 delete db.seats.D01.plan
 a(x)
 assert.equal(b(undefined,base+901000)[0].state,'late')
})
