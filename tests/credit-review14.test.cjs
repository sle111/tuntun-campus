'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const Square=require('../app/square.js')
const campusCredit=vm.runInNewContext(fs.readFileSync(require.resolve('../app/14/engine.js'),'utf8')+'\n;campusCredit',{structuredClone})
const key='test-only-judge'
function setup(){
 const db=Square.create({reviewKey:key})
 const call=(n,op='list',id,fields={})=>Square.run(db,n.toString(16).padStart(32,'0'),{op,id,agree:true,rev:db.orders.find(x=>x.id===id)?.rev,...fields})
 const order=()=>call(0,'publish',null,{food:'热干面',building:true,dorm:'3号楼',place:'3号楼南门',time:'12:30',fee:5}).createdId
 const dispute=()=>{
  const id=order()
  call(1,'offer',id,{fee:5})
  call(0,'accept',id)
  call(0,'dispute',id,{reason:'未按约交接'})
  return id
 }
 return {db,call,order,dispute}
}
test('退款与认责独立，普通撤单不扣分，非当事复核员有依据才可判责',()=>{
 const {call,order,dispute}=setup(),a=call(0).creditMe,b=call(1).creditMe
 call(0,'cancel',order())
 const first=dispute()
 const refund={decision:'refund',reviewKey:key,note:'核对记录'}
 call(2,'resolve',first,refund)
 assert.deepEqual(call(0).creditMe,a)
 assert.deepEqual(call(1).creditMe,b)
 const id=dispute(),decision={...refund,fault:'helper'}
 assert.throws(()=>call(2,'resolve',id,{...decision,reviewKey:''}))
 assert.throws(()=>call(0,'resolve',id,decision))
 assert.throws(()=>call(2,'resolve',id,{...decision,note:''}))
 assert.throws(()=>call(2,'resolve',id,{...decision,fault:'D01'}))
 call(2,'resolve',id,decision)
 assert.throws(()=>call(2,'resolve',id,decision))
 const s=call(1)
 assert.equal(s.creditMe.bad,b.bad+1)
 assert.equal(s.creditMe.good,b.good)
 assert.equal(s.creditMe.rate,b.good/(b.good+b.bad+1))
 assert.equal(s.creditMe.score,Math.round(60*s.creditMe.rate+8*b.avg))
 assert.equal(campusCredit(s).records.find(x=>x.id===id).defaulter,s.me)
 assert.deepEqual(call(0).creditMe,a)
 assert.ok(!call(2).orders.some(o=>o.id===id))
})
test('复核放款并认定发单人违约，责任方不重复记履约，接单人记一次履约',()=>{
 const {call,dispute}=setup(),a=call(0).creditMe,b=call(1).creditMe,id=dispute()
 call(2,'resolve',id,{decision:'release',fault:'owner',reviewKey:key,note:'已送达，发单人未按约交接'})
 assert.equal(call(0).creditMe.bad,a.bad+1)
 assert.equal(call(0).creditMe.good,a.good)
 assert.equal(call(1).creditMe.good,b.good+1)
 assert.equal(call(1).creditMe.bad,b.bad)
})
for(const [kind,n,span] of [['同伴互刷',4,604800000],['短时密评',4,600000],['复制好评',3,86400000]]){
 test(kind+'：边界与超窗对照，双方复核一致且不暴露第三人记录',()=>{
  const {db,call}=setup()
  const [me,peer,third]=[0,1,2].map(i=>call(i).me)
  const start=Date.parse('2027-02-01T08:00:00Z')
  const rows=Array.from({length:n},(_,i)=>{
   const helper=kind==='同伴互刷'||i===n-1?peer:'D'+(50+i)
   const created=start+Math.round(span*i/(n-1)),at=new Date(created).toISOString()
   return {...structuredClone(db.orders[0]),id:'SQ-check-'+i,seed:false,stage:'done',owner:me,helper,created,events:[],ratings:{
    [me]:{target:helper,stars:5,note:kind==='复制好评'?(i?'送达OK很准时':'送达 ok， 很准时！'):'好',at},
    [helper]:{target:me,stars:4,note:'收到',at}
   }}
  })
  db.orders.unshift(...rows)
  const last=rows.at(-1)
  const flags=(s)=>campusCredit(s).events.find(e=>e.id===last.id&&e.from===me).reasons.join(',')
  const receiver=call(1)
  assert.equal(flags(receiver),kind)
  assert.equal(flags(call(0)),kind)
  if(kind!=='同伴互刷')assert.ok(!JSON.stringify(receiver).includes(rows[0].id))
  assert.ok(!JSON.stringify(call(2)).includes(last.id))
  last.ratings[me].at=new Date(start+span+1).toISOString()
  const normal=call(1)
  assert.equal(flags(normal),'')
  assert.equal(normal.creditMe.count,receiver.creditMe.count+1)
  assert.equal(normal.creditMe.good,receiver.creditMe.good)
  last.ratings[me].at=new Date(start+span).toISOString()
  delete last.ratings[peer]
  assert.equal(call(1).orders.find(o=>o.id===last.id).creditFlags,undefined)
 })
}
