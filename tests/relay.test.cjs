const {test}=require('node:test'),assert=require('node:assert/strict'),Square=require('../app/square.js'),Relay=require('../app/relay.cjs')
test('一条协商消息只生成一次，双方看到相同内容，第三席不能读取',async()=>{
 const db=Square.create(),a='a'.repeat(32),b='b'.repeat(32),c='c'.repeat(32)
 const run=(key,op='list',arg={})=>Square.run(db,key,{op,...arg})
 const p=run(a),q=run(b),w=run(c),calls=[]
 const relay=Relay.create({async run(d){calls.push(d);return {text:'校园消息'+calls.length}}})
 relay.register(db,q,{s:1,i:2})
 const result=run(a,'publish',{target:q.me,food:'包子',canteen:'一食堂',time:'12:30',place:'图书馆',fee:5,agree:true})
 const o=result.orders.find(o=>o.id===result.createdId),first={id:o.id,event:o.events.at(-1).id}
 const [x,y]=await Promise.all([relay.turn(db,a,first),relay.turn(db,b,first)])
 assert.deepEqual(x,y);assert.equal(calls.length,1)
 await assert.rejects(relay.turn(db,c,first))
 const order=run(b,'offer',{rev:o.rev,id:o.id,fee:5,time:'12:40',place:o.place}).orders.find(x=>x.id===o.id)
 await relay.turn(db,a,{id:o.id,event:order.events.at(-1).id})
 assert.equal(calls[1].tone,'理性')
 assert(calls[1].events.some(x=>x.includes('校园消息1')))
 assert(!JSON.stringify(calls).includes(p.me))
 assert.equal(run(a).held,5)
})

