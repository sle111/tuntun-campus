'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const rank=require('../app/15/rank.js')
const Rounds=require('../app/15/rounds.js')
const base={food:'带一份热干面',place:'3号楼南门',time:'12:30',fee:5}
const samples=JSON.parse(fs.readFileSync(path.join(__dirname,'..','docs','acceptance','15-需求匹配验收','十单复测-虚拟数据.json'),'utf8')).report.map(r=>r.task)
const LEAK=/信用\s*\d+/,KEYS=/"(?:credit|parts|score|creditScore|minAccept)"\s*:/
const copy=p=>({...p})

test('第15题 · 报告脱敏：排名与分轮结果都不含信用分和可反推分值',()=>{
 assert.equal(samples.length,10)
 for(const t of samples){
  for(const rows of [rank(t),rank.simulate(t).rounds.flat()]){
   const before=JSON.stringify(rows)
   const text=JSON.stringify(rank.redactAll(rows))
   assert(!KEYS.test(text),t.food+' 仍含敏感键名')
   assert(!LEAK.test(text),t.food+' 仍含信用数值')
 const ALLOWED=['id','name','near','willing','reply','threshold','distance','reason']
   for(const [row,src] of rank.redactAll(rows).map((r,i)=>[r,rows[i]])){
   assert(Object.keys(row).every(k=>ALLOWED.includes(k)))
   assert(['id','name','willing','reason'].every(k=>k in row))
   for(const k of ['near','distance','reply','threshold'])assert.equal(k in row,k in src,k+' 应与来源行一致')
   assert(row.reason.includes('信用档位已核对'))
 }
   assert.equal(JSON.stringify(rows),before,'脱敏不得改动内部排序结果')
   assert(rows.every(p=>Array.isArray(p.parts)&&Number.isFinite(p.score)))
  }
 }
 assert.deepEqual(rank.redact(rank(base)[0]),rank.redactAll(rank(base))[0])
 assert.equal(rank.redact(null),null)
})

test('第15题 · 统一排序：黑名单优先、条件筛选、打乱后顺序一致、同分按编号稳定',()=>{
 const star={id:'T00',name:'高分',building:3,start:0,end:24,min:0,credit:100,willing:100,interest:'带饭',minAccept:0}
 const pool=[...rank.profiles.map(copy),star]
 assert.equal(Rounds.order(pool,base)[0].id,'T00')
 const banned=['T00','D01','D02']
 const kept=Rounds.order(pool,base,{blocked:banned})
 assert(!kept.some(p=>banned.includes(p.id)),'黑名单成员不得出现，无论分数多高')
 const only=rank.profiles.map(copy)
 const sorted=Rounds.order(only,base,{blocked:banned}).map(p=>p.id)
 let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647
 for(let k=0;k<5;k++){
  for(let i=only.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[only[i],only[j]]=[only[j],only[i]]}
  assert.deepEqual(Rounds.order(only,base,{blocked:banned}).map(p=>p.id),sorted)
 }
 kept.forEach((p,i)=>{
  assert(!banned.includes(p.id)&&p.start<=12&&p.end>12&&p.min<=5)
  if(i){const q=kept[i-1];assert(q.score>p.score||q.score===p.score&&(q.credit>p.credit||q.credit===p.credit&&q.id<p.id))}
 })
 const tie=[{id:'T02',building:3,start:0,end:24,min:0,credit:80,willing:60,interest:'带饭'},{id:'T01',building:3,start:0,end:24,min:0,credit:80,willing:60,interest:'带饭'}]
 assert.deepEqual(Rounds.order(tie,base).map(p=>p.id),['T01','T02'])
 assert.deepEqual(Rounds.order([{...tie[0],id:'T03',credit:90},...tie],base).map(p=>p.id),['T03','T01','T02'])
 const off={id:'X1',building:3,start:0,end:24,min:0,credit:90,willing:90,interest:'带饭'}
 assert.equal(Rounds.order([{...off,enabled:false}],base).length,0)
 assert.equal(Rounds.order([{...off,today:5,maxDaily:5}],base).length,0)
 assert.equal(Rounds.order([{...off,start:13}],base).length,0)
 assert.equal(Rounds.order([{...off,min:6}],base).length,0)
 assert.equal(Rounds.order([{...off,today:4,maxDaily:5}],base).length,1)
 assert.equal(Rounds.order([{...off},{...off,id:'X0'}],{...base,time:'24:00'}).length,0)
 assert.equal(Rounds.order([{...off}],{...base,fee:-1}).length,0)
 const one=Rounds.order([{...off}],base)[0]
 const s=Rounds.score(off,base)
 assert.equal(one.score,s.score)
 assert.deepEqual(one.parts,s.parts)
 assert.equal(s.parts.length,4)
 assert.equal(s.parts[2],Math.round(s.willing/5))
 assert(s.parts[3]>=0&&s.parts[3]<=20&&s.score===s.parts[0]+s.parts[1]+s.parts[2]+s.parts[3])
 assert.equal(Rounds.score({...off,building:6},base).distance,3)
 assert.equal(Rounds.score({...off,building:3},{...base,place:'校园公共交接点'}).distance,null)
 assert.equal(Rounds.score(off,base,{credit:{X1:20}}).parts[3],4)
})

const mk=order=>({order,asked:[],refused:[],round:0,lastAskAt:0,accepted:false,replies:{}})
test('第15题 · 分轮询问：首轮 3 人，未满 60 秒不扩围，全拒或期满才换组且不重复',()=>{
 const ids=rank(base).map(p=>p.id)
 assert(ids.length>=6)
 const first=Rounds.next(mk(ids),{now:0})
 assert.deepEqual(first,{round:1,ask:ids.slice(0,3),done:false,reason:first.reason})
 assert.equal(first.ask.length,3)
 let s=Rounds.apply(mk(ids),{ask:first.ask,now:0})
 assert.deepEqual(s.asked,ids.slice(0,3));assert.equal(s.round,1);assert.equal(s.lastAskAt,0)
 for(const now of [1,1e3,Rounds.WAIT_MS-1]){
  assert.deepEqual(Rounds.next(s,{now}),{round:1,ask:[],done:false,reason:'等待本轮回应'})
 }
 s=Rounds.apply(s,{decline:first.ask})
 const second=Rounds.next(s,{now:1})
 assert.equal(second.done,false);assert.equal(second.round,2)
 assert.deepEqual(second.ask,ids.slice(3,6))
 assert(!second.ask.some(id=>first.ask.includes(id)))
 s=Rounds.apply(s,{ask:second.ask,now:1})
 const all=[...s.asked]
 assert.equal(all.length,new Set(all).size)
 const few=Rounds.apply(Rounds.apply(mk(ids),{ask:first.ask,now:0}),{decline:first.ask.slice(0,2)})
 assert.deepEqual(Rounds.next(few,{now:Rounds.WAIT_MS-1}).ask,[])
 const late=Rounds.next(few,{now:Rounds.WAIT_MS})
 assert.deepEqual(late.ask,ids.slice(3,6))
 assert(!late.ask.includes(first.ask[2]),'已问过未回应的人不重复')
 const fresh=mk(ids)
 const frozen=JSON.stringify(fresh)
 Rounds.apply(fresh,{accept:ids[0]});Rounds.apply(fresh,{decline:ids});Rounds.apply(fresh,{ask:ids.slice(0,3),now:5})
 assert.equal(JSON.stringify(fresh),frozen,'apply 不得修改入参')
 assert.deepEqual(Rounds.apply(mk(ids),{decline:[ids[0],ids[0]]}).refused,[ids[0]])
})

test('第15题 · 有效回应即停止扩围，无人可问时结束',()=>{
 const ids=rank(base).map(p=>p.id)
 const done=Rounds.next(Rounds.apply(mk(ids),{accept:ids[0]}),{now:0})
 assert.deepEqual(done,{round:0,ask:[],done:true,reason:'已收到有效回应'})
 assert.equal(Rounds.next({...mk(ids),replies:{[ids[1]]:'accept'}},{now:1e9}).reason,'已收到有效回应')
 assert.deepEqual(Rounds.next(mk([]),{now:0}),{round:0,ask:[],done:true,reason:'无人可问'})
 let s=mk(ids.slice(0,2))
 s=Rounds.apply(s,{ask:Rounds.next(s,{now:0}).ask,now:0})
 assert.equal(s.round,1)
 s=Rounds.apply(s,{decline:ids.slice(0,2)})
 assert.deepEqual(Rounds.next(s,{now:0}),{round:1,ask:[],done:true,reason:'无人可问'})
 assert.equal(Rounds.next(s,{now:1e9}).done,true)
})

test('第15题 · 十条虚拟求助重放：每轮全拒直到有人愿意接，十单均接单且平均轮数不超过 3',()=>{
 const rows=samples.map(task=>{
  const ordered=Rounds.order(rank.profiles.map(copy),task)
  const byId=Object.fromEntries(ordered.map(p=>[p.id,p]))
  let state=mk(ordered.map(p=>p.id)),now=0,winner=null,rounds=0
  for(;;){
   const r=Rounds.next(state,{now})
   assert(!r.done,'无人可接：'+task.food)
   rounds++
   assert(rounds<=10)
   assert(r.ask.length>=1&&r.ask.length<=Rounds.PER_ROUND)
   state=Rounds.apply(state,{ask:r.ask,now})
   const hit=r.ask.map(id=>byId[id]).find(p=>p.willing>=p.minAccept)
   if(hit){state=Rounds.apply(state,{accept:hit.id});winner=hit}
   else state=Rounds.apply(state,{decline:r.ask})
   now+=Rounds.WAIT_MS
   if(winner)break
  }
  assert.equal(Rounds.next(state,{now}).reason,'已收到有效回应')
  return {task,candidates:ordered.length,rounds,winner:winner.name}
 })
 assert.equal(rows.length,10)
 assert(rows.every(r=>r.winner),'任何一条无人接单即失败')
 const avg=rows.reduce((n,r)=>n+r.rounds,0)/rows.length
 assert(avg<=3,'平均轮数 '+avg)
 assert.equal(rows.filter(r=>r.candidates===0).length,0)
})
