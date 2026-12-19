const {test}=require('node:test')
const assert=require('node:assert/strict')
const S=require('../app/square.js')
const key=n=>String(n).repeat(32)
const meal={op:'publish',agree:true,building:true,food:'牛肉面',canteen:'东区食堂',time:'12:30',place:'3号楼南门',fee:5}
test('本人拉黑后，不接收该伙伴的指定或自动请求，广场也不展示',()=>{
 const db=S.create(),a=key(1),b=key(2),c=key(3)
 const owner=S.run(db,a,{op:'list'}).me
 const peer=S.run(db,b,{op:'list',privacy:{blocked:[owner]}}).me
 const other=S.run(db,c,{op:'list'}).me
 assert.throws(()=>S.run(db,a,{...meal,target:peer}))
 const snap=S.run(db,a,{...meal,auto:true,virtualOnly:false,stars:[peer]})
 assert.deepEqual(snap.orders.find(o=>o.id===snap.createdId).invited,[other])
 const posted=S.run(db,a,{...meal,food:'拌面'})
 assert(!S.run(db,b,{op:'list'}).orders.some(o=>o.id===posted.createdId))
})
test('未配置时网页只返回状态和明确错误，不能直接访问服务器配置',async()=>{
 process.env.PORT='0'
 process.env.HOST='127.0.0.1'
 process.env.TUNT_AGENT_KEY=''
 const server=require('../app/public.cjs')
 try{
 if(!server.listening)await new Promise(r=>server.once('listening',r))
 const u='http://127.0.0.1:'+server.address().port
 assert.deepEqual(await(await fetch(u+'/api/agent/status')).json(),{configured:false})
 for(const f of ['agent.local.env','app/agent.cjs','agent.cjs','setup-agent.cjs','agent.example.env','secrets.env'])assert.equal((await fetch(u+'/'+f)).status,404)
 const ask=async(origin)=>fetch(u+'/api/agent',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({kind:'ping'})})
 assert.equal((await ask('https://example.invalid')).status,403)
 assert.equal((await ask(u)).status,503)
 }finally{server.close()}
})
