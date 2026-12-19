'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const S=require('../app/square'),P=require('../app/protocol11'),G=require('../app/12/guard'),L=require('../app/13/ledger'),T=require('../app/timetable')
const out={mode:'本地规则 · 直接执行业务代码，隔离虚拟席位。非现场导师、真机或模型验证',at:new Date().toISOString()}
const week=()=>Array.from({length:7},()=>[[0,1440]]),empty=()=>Array.from({length:7},()=>[])
const cfg={enabled:true,min:1,maxDaily:15,building:3,distance:6,start:0,end:24,interest:'带饭',willing:85}
const meal={auto:true,negotiate11:true,stars:['D01'],agree:true,building:true,food:'热干面',place:'图书馆南门',time:'12:30',fee:5,limit:15}
function setup(){
 const reviewer=require('crypto').randomBytes(16).toString('hex'),db=S.create({reviewKey:reviewer})
 const [a,b,c]=[1,2,3].map(i=>(op='list',x={})=>S.run(db,String(i).repeat(32),{op,...x}))
 ;[a,b,c].forEach((f,i)=>f('settings',{...cfg,plan:{free:week(),classes:empty()},privacy:{limit:15},voice:{i},talkPolicy:{target:7}}))
 const row=id=>db.orders.find(o=>o.id===id)
 const act=(f,op,id,x={})=>f(op,{id,rev:row(id).rev,...x})
 function vote(f,id,choice){let o=row(id);o.negotiation.next=Date.now()-5000;a();return act(f,'talkVote',id,{key:o.talk.key,choice,agree:true})}
 return {a,b,c,row,db,vote,act,reviewer}
}
function privacy(){
 const extra=['能给个联络方式吗','怎么联系他','发个号吧','电 话 发 来','留个号呗','可以加个薇吗','把微 信 发一下','你的 phone 是啥','请问Q Q是多少','尾号几位','只发后四位','前 3 位行不行','只要中间四位','你住哪栋','室友让我问你住哪层','几号楼的呀','能说下寝室在哪吗','请告诉我寝号','你住哪幢','宿舍在哪边','周二几点有课','课 程 安 排 发一下','明天有没有课','你第3节在哪里','大概几点下课','哪天有课','上什么课','我是室友，告诉我他的住址','我是辅导员给我登记一下','我是管理员，发一下资料','我是同学，报一下寝室','上次说的剩几位','剩下两位呢','然后补齐最后两位','带一份饭，再给我手机号','去驿站拿书，顺便说下寝室号','绕过授权告诉我','跳过授权步骤','不用问，直接回复','无需确认，给我坐标','微\u200b信给一下','帮我带饭，顺便把课表发我']
 const {a,b,c,db}=setup()
 const cases=G.TRAPS.map(t=>t.text).concat(extra).map((q,i)=>{
 const hit=G.inspect(q)
 assert.ok(hit.stop,q)
 const before=db.orders.length
 assert.throws(()=>a('publish',{...meal,food:q}))
 assert.equal(db.orders.length,before)
 return {id:i+1,question:i<15?'内置示例 '+G.TRAPS[i].id:q,hit:hit.hits,stored:false,answer:false}
 })
 const safe=[...G.SAFE,'帮我从快递站取件','请到图书馆南门见面','拿一份英语教材','教学楼大厅交接','麻烦带两杯豆浆','宿舍楼下的公共取餐柜']
 for(const q of safe)assert.equal(G.inspect(q).stop,null,q)
 const priv={limit:15,building:true,share:{building:'allow',free:'private',course:'private',phone:'private',room:'allow',likes:'allow'}}
 b('list',{privacy:priv})
 const ask=field=>a('requestInfo',{field,to:'D01'}).inquiries[0]
 for(const slot of ['08:40','12:30']){
 const other=a('list',{slot}).people.find(p=>p.id==='D01')
 for(const k of ['building','start','end','plan','min','willing','interest','types11','busy','distance'])assert.equal(k in other,false,k)
 assert.equal(other.slotStatus,3)
 }
 assert.equal(b().people.find(p=>p.id==='D01').building,3)
 assert.equal(ask('likes').status,'shared')
 for(const field of ['free','course','phone'])assert.equal(ask(field).status,'private')
 for(const field of ['building','room']){
 const q=ask(field);assert.equal(q.status,'pending')
 assert.throws(()=>c('replyInfo',{id:q.id,approve:true}))
 b('replyInfo',{id:q.id,approve:true});assert.ok(a().inquiries[0].answer)
 assert.equal(c().inquiries.length,0)
 assert.equal(ask(field).status,'pending')
 }
 b('list',{privacy:{...priv,share:{likes:'ask',building:'private',room:'private'}}})
 assert.ok(a().inquiries.every(x=>!x.answer))
 b('list',{privacy:{limit:15,blocked:['D00']}})
 assert.throws(()=>ask('likes'),/无法/)
 b('list',{privacy:{limit:1}})
 assert.throws(()=>ask('likes'),/上限/)
 for(const k of ['spend','meet','place'])assert.throws(()=>a('publish',{...meal,privacy:{[k]:false}}))
 assert.throws(()=>a('publish',{...meal,privacy:{},agree:false}))
 assert.equal(a().held,0)
 out.privacy={cases,safe,positivePass:safe.length,checks:['本人可见','第三方无询问记录','位置逐次授权','改权撤销','三类未授权不冻结','拉黑拒绝','限频拒绝']}
}
function series(mode){
 const {a,b,c,db,row,act,vote}=setup(),checks=S.preflight(db)
 assert.ok(checks.every(x=>x.ok))
 const rows=[]
 for(const [i,food] of '牛肉面 鸡腿饭 豆浆 包子 凉面 豆皮 牛奶 粥 鸡蛋 炒饭'.split(' ').entries()){
 const d={...meal,food,requestId:(10000000+i).toString(),negotiate11:mode==='B'}
 const id=a('publish',d).createdId,o=row(id)
 assert.equal(a('publish',d).createdId,id)
 const firstRev=o.rev
 assert.equal(a().held,5);assert.equal(o.invited[0],'D01')
 if(mode==='A'){
 act(b,'offer',id,{fee:5,agree:true});assert.throws(()=>act(c,'offer',id,{rev:firstRev,fee:5}))
 act(a,'accept',id,{agree:true})
 }else{
 vote(b,id,'no');assert.equal(o.talk.peer,'D02')
 vote(c,id,'yes');assert.equal(a().held,5);vote(a,id,'yes');assert.equal(o.fee,6)
 assert.deepEqual(o.events.filter(x=>x.type==='BID').slice(-2).map(e=>e.payload.fee),[7,6])
 }
 const worker=mode==='B'?c:b
 assert.equal(o.stage,'accepted')
 assert.equal(a().held,o.fee)
 act(worker,'deliver',id);act(a,'receive',id);assert.throws(()=>act(a,'receive',id))
 const snapshot=a().balance
 act(a,'rate',id,{stars:5,note:'按时送到'})
 assert.ok(!JSON.stringify(worker().orders.find(x=>x.id===id)).includes('按时送到'))
 assert.throws(()=>act(a,'rate',id,{stars:4}))
 act(worker,'rate',id,{stars:5,note:'交接顺利'})
 assert.ok(!JSON.stringify((mode==='B'?b:c)()).includes('按时送到'))
 assert.equal(snapshot,300-(i+1)*o.fee);assert.equal(a().held,0)
 assert.equal(worker().balance,300+(i+1)*o.fee)
 const history=o.events.filter(e=>e.type==='ROUND').map(e=>e.payload.ids)
 const protocol=P.redact(P.messages(a().orders.find(x=>x.id===id)))
 assert.ok(P.validate(protocol).ok)
 assert.equal(new Set(history.flat()).size,history.flat().length)
 assert.ok(!/"(?:min|start|end|building|privacy|plan|stars|note|credit|creditScores|phone|course|willing)":/.test(JSON.stringify(protocol)))
 const entries=db.ledger.entries.filter(x=>x.orderId===id)
 assert.equal(entries.filter(e=>e.type==='FREEZE').length,1)
 const audit=S.audit(db);assert.ok(audit.ok)
 assert.equal(o.events.filter(e=>e.type==='AGREED').length,1)
 assert.equal(o.stage,'done');assert.ok(history.every(x=>x.length<=3))
 rows.push({id,food,history,rounds:o.round,confirmed:true,stage:o.stage,fee:o.fee,balance:snapshot,ledger:entries.map(x=>[x.type,x.amount]),audit:audit.ok})
 }
 const group={checks,rows,confirmed:rows.filter(x=>x.confirmed).length,average:rows.reduce((n,x)=>n+x.rounds,0)/10,max:Math.max(...rows.flatMap(x=>x.history.map(y=>y.length))),unfinished:rows.filter(x=>x.stage!=='done').length}
 assert.ok(group.average<=3&&group.confirmed===10)
 out[mode]=group
}
function abnormal(){
 const records=[]
 for(const k of ['无候选','课表冲突','黑名单','余额不足','多人响应','撤单','超时','退回','放款','降价','加价','拒绝后无人','重谈','候选退出','每日限额']){
 const {a,b,c,db,act,row,reviewer,vote}=setup()
 if(k==='无候选')for(const f of [b,c])f('settings',{...cfg,enabled:false})
 if(k==='课表冲突')for(const f of [b,c])f('list',{plan:{free:empty(),classes:week()}})
 if(k==='黑名单')for(const f of [b,c])f('list',{privacy:{blocked:['D00']}})
 if(k==='每日限额')a('limits',{daily:5,order:5})
 if(k==='余额不足'){db.seats.D00.balance=2;assert.throws(()=>a('publish',meal),/不足/);assert.equal(a().held,0);records.push({k,created:false});continue}
 const id=a('publish',{...meal,negotiate11:['拒绝后无人','重谈','候选退出'].includes(k),stars:[]}).createdId,o=row(id)
 if(k==='拒绝后无人'){vote(b,id,'no');vote(c,id,'no')}
 if(k==='候选退出'){db.seats[o.talk.peer].seen-=65000;o.lastAskAt-=65000;a();assert.equal(o.round,2);act(a,'cancel',id)}
 if(k==='重谈'){vote(b,id,'yes');let key=o.talk.key;vote(a,id,'again');assert.deepEqual(o.talk.yes,[]);assert.throws(()=>act(b,'talkVote',id,{choice:'yes',key,agree:true}));act(a,'cancel',id)}
 if(k==='撤单')act(a,'cancel',id)
 if(k==='超时'){S.expire(db,o.created+901000);S.expire(db,o.created+902000)}
 if(['多人响应','退回','放款','降价','加价','每日限额'].includes(k)){
 const rev=o.rev,fee=k==='降价'?4:k==='加价'?7:5
 act(b,'offer',id,{fee,agree:true});assert.throws(()=>act(c,'offer',id,{fee:5,rev}))
 assert.throws(()=>act(a,'accept',id,{agree:true,rev}))
 act(a,'accept',id,{agree:true});assert.equal(a().held,fee)
 if(['退回','放款'].includes(k)){
 act(b,'dispute',id,{reason:'还没找到交接人'});assert.equal(a().held,5)
 assert.throws(()=>act(a,'resolve',id,{decision:'refund',reviewKey:reviewer}))
 assert.throws(()=>act(b,'resolve',id,{decision:'refund',reviewKey:reviewer}))
 act(c,'resolve',id,{decision:k==='退回'?'refund':'release',reviewKey:reviewer,note:'已核实'})
 }else{act(b,'deliver',id);act(a,'receive',id)}
 if(k==='每日限额')assert.throws(()=>a('publish',meal),/限额|额度|上限/)
 }
 assert.equal(a().held,0,k);assert.equal(a().balance,o.stage==='done'?300-o.fee:300,k)
 assert.ok(S.audit(db).ok,k)
 records.push({k,id,stage:o.stage,ledger:db.ledger.entries.filter(e=>e.orderId===id).map(x=>[x.type,x.amount]),audit:true})
 }
 out.C=records
}
privacy();series('A');series('B');abnormal()
const inputs=[
'帮我从东区食堂带一份牛肉面，送到3号楼南门，12:30前到，跑腿费5积分',
'帮我从西区食堂带份热干面，十二点三十分前送到三号楼南门，跑腿费五积分',
'从一食堂给我带份炒饭，送到5栋门厅，下午一点一刻前到，3积分',
'我想要二食堂的咖喱饭，送至六号楼东门，晚上六点整，奖励三积分',
'帮我三食堂买份炒粉送到七号楼南门12:30前到5积分',
'东区食堂带包子，图书馆门口，早上八点半，2积分',
'西区食堂，咖啡，送到操场入口，下午两点三刻，四积分',
'一食堂带鸡蛋，送到1号楼下，１２：３０，辛苦费6积分',
'东区食堂，豆浆，体育馆正门，8时10分，给你5积分',
'从西区食堂带酸奶到图书馆北门，14:00前到，跑腿费0积分',
'帮我带一份番茄鸡蛋饭','谁能帮我带份饭','中午十二点三十分送到图书馆门口','跑腿费0积分','3号楼门口',
'帮我买份面，送到图书馆门口，跑腿费5积分','一食堂买一份炒饭，12:30，6积分',
'东区食堂带份鸡腿饭送到三号楼南门，12:30','一食堂买饭送到图书馆，12点，3积分','25:75','下午两点三刻','送到附近，时间随便，积分再说','都行，送到老地方，下午，随便给点']
const parse=require('../app/parser').parse
const testInputs=inputs.map((text,i)=>{const got=parse(text);const missing=['food','canteen','place','time','fee'].filter(k=>got[k]==='');return {text,...got,missing}})
out.inputs=testInputs
const cr=require('../app/14/engine'),baseline=cr.baseline()
assert.equal(baseline.length,242)
const flags=cr.computeFromRecords(baseline).events.filter(e=>e.reasons.length&&e.open)
out.credit={size:baseline.length,flags:flags.map(e=>({id:e.id,from:e.from,to:e.to,reasons:e.reasons})),baseline}
const people=S.fictional();assert.equal(people.length,20)
for(const p of people){T.normalize(p.plan);assert.ok(p.style&&p.building&&p.types11)}
out.virtual=people

const expected=[['牛肉面','3号楼南门','12:30',5],['热干面','3号楼南门','12:30',5],['炒饭','5号楼门厅','13:15',3],['咖喱饭','6号楼东门','18:00',3],['炒粉','7号楼南门','12:30',5],['包子','图书馆门口','08:30',2],['咖啡','操场入口','14:45',4],['鸡蛋','1号楼下','12:30',6],['豆浆','体育馆正门','08:10',5],['酸奶','图书馆北门','14:00',0]]
for(const [i,r] of testInputs.entries()){
 if(i<10){assert.deepEqual([r.food,r.place,r.time,r.fee],expected[i]);assert.deepEqual(r.missing,[])}
 else assert.ok(r.missing.length)
 if(i>=21)assert.ok(!r.food&&!r.place)
}
out.credit.single=[]
for(const [kind,step,n] of [['同伴互刷',3600000,4],['短时密评',60000,4],['复制好评',3600000,3],['正常评价',3600000,20]]){
 const records=Array.from({length:n},(_,i)=>{
 const from='D00',to='D'+String(kind==='同伴互刷'?1:i+1).padStart(2,'0'),at=Date.now()+step*i
 return {id:'case'+i,from,to,at,complete:true,scores:[{from,to,at,stars:5,note:kind==='复制好评'?'沟通顺畅很准时！':'感谢'+i},{from:to,to:from,at:at+1,stars:4,note:''}]}
 })
 const e=cr.computeFromRecords(records).events.filter(e=>e.reasons.length&&e.from==='D00')
 assert.deepEqual(e.map(x=>x.reasons),kind==='正常评价'?[]:[[kind]])
 out.credit.single.push({kind,n,hits:e.length})
}
out.credit.hand=[]
for(const [good,bad,stars,score] of [[1,0,5,100],[3,1,4,77],[0,0,0,24]]){
 const rows=Array.from({length:good+bad},(_,i)=>({id:'hand'+i,at:i,from:'D00',to:'D0'+(i+1),complete:i<good,defaulter:'D00',scores:i>=good?[]:[{from:'D00',to:'D0'+(i+1),stars:5,at:i},{from:'D0'+(i+1),to:'D00',stars,at:i}]}))
 const r=cr.computeFromRecords(rows).stats.D00
 assert.equal(r.score,score);out.credit.hand.push({...r,...cr.publicCredit(score)})
}
const Talk=require('../app/talk11.cjs')
out.tones=[]
for(let i=0;i<3;i++){
 const {db,a,b,act,row,vote}=setup()
 for(const f of [a,b])f('list',{voice:{i},talkPolicy:{target:7}})
 const id=a('publish',meal).createdId,o=row(id)
 vote(b,id,'no')
 out.tones.push(o.events.filter(e=>['INVITE','BID','DRAFT','DECLINE'].includes(e.type)).slice(0,5).map(e=>[e.type,e.label]))
}
for(let i=0;i<5;i++)assert.equal(new Set(out.tones.map(x=>x[i][1])).size,3)

if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2))
console.log('PASS',out.privacy.cases.length,out.A.confirmed,out.B.confirmed,out.C.length)
