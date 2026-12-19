'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const rank=require('../app/15/rank.js')
const base={food:'代取快递',place:'5号楼西门',time:'13:20',fee:4}
test('第15题 · 先过滤时段、积分和屏蔽，再按四项得分、信用和编号排序',()=>{
 const cfg={blocked:['D01','D02'],credit:{D05:12}}
 const rows=rank(base,cfg)
 assert.equal(rows.find(x=>x.id==='D05').credit,12)
 assert(rows.length>3)
 rows.forEach((p,i)=>{
  assert(!cfg.blocked.includes(p.id)&&p.start<=13&&p.end>13&&p.min<=4)
  assert.equal(p.parts.length,4)
  assert.equal(p.score,p.parts.reduce((a,b)=>a+b,0))
  assert(p.reason.includes('信用')&&p.reason.includes('意愿')&&p.reason.includes('有空'))
  if(i){const prev=rows[i-1];assert(prev.score>p.score||prev.score===p.score&&(prev.credit>p.credit||prev.credit===p.credit&&prev.id<p.id))}
 })
 assert.equal(rank({...base,time:'24:00'}).length,0)
 assert.equal(rank({...base,fee:-1}).length,0)
 assert(rank({...base,place:'校园公共交接点'}).every(p=>p.distance===null))
})
test('第15题 · 多时段与不同积分的分轮询问不重复，首位同意就停止',()=>{
 for(const food of ['拿书','代取快递','一起跑步','带面包'])for(const h of [0,6,11,13,18,22,23])for(const fee of [0,1,4,6,50]){
  const t={...base,food,time:String(h).padStart(2,'0')+':30',fee}
  const rows=rank(t),report=rank.simulate(t),asked=report.rounds.flat()
  assert(report.rounds.every(g=>g.length>0&&g.length<=3))
  assert.equal(asked.length,new Set(asked.map(p=>p.id)).size)
  const first=rows.findIndex(x=>x.willing>=x.minAccept)
  assert.equal(report.accepted,rows[first]?.name||null)
  assert.equal(report.rounds.length,first<0?Math.ceil(rows.length/3):Math.floor(first/3)+1)
  assert.deepEqual(asked.map(p=>p.id),rows.slice(0,asked.length).map(p=>p.id))
  assert(report.rounds.slice(0,-1).flat().every(p=>p.reply==='婉拒'))
 }
})
test('第15题 · 无匹配、无人接单、未满十条和超限均不报达标',()=>{
 const ids=rank.profiles.map(p=>p.id)
 const empty=rank.simulate(base,{blocked:ids})
 assert.equal(empty.status,'无匹配')
 const decline=rank(base).find(p=>p.willing<p.minAccept)
 const refused=rank.simulate(base,{blocked:ids.filter(k=>k!==decline.id)})
 assert.equal(refused.status,'无人接单')
 const success=rank.simulate(base)
 const ten=Array(10).fill(success)
 assert(rank.stats(ten).verified)
 assert(!rank.stats(ten.slice(1)).verified)
 for(const bad of [empty,refused]){
  const result=rank.stats([...ten.slice(1),bad])
  assert(!result.verified)
  assert.equal(result.averageRounds,null)
 }
 assert(!rank.stats(Array(10).fill({accepted:'示例',rounds:[[1,2,3,4]]})).verified)
 assert(!rank.stats(Array(10).fill({accepted:'示例',rounds:[[1],[2],[3],[4]]})).verified)
})
