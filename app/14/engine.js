// 所有身份均为虚拟同学。每个订单最多保留两个相反方向的评价。
const users=Object.fromEntries('小禾 阿柚 七喜 北辰 栗子 小澄 安安 豆包 糖豆 小树 云朵 林间 叶子 小白 南风 小池 岚岚 山竹 波波 果果 星河'.split(' ').map((n,i)=>['D'+String(i).padStart(2,'0'),n]))
const ids=Object.keys(users),issues=['同伴互刷','短时密评','复制好评'],tasks=['带一份热干面','顺路取快递','交换自习笔记','帮带打印资料','送还图书','帮取羽毛球拍']
const start=new Date(2026,11,17,18).getTime(),min=60000,day=1440*min
function generate(){
 let seed=937
 const rand=n=>{seed=Math.imul(seed,1664525)+1013904223>>>0;return Math.floor(seed/4294967296*n)}
 const records=[]
 function add(a,b,at,complete=true,preset=null,index=records.length){
  const from=ids[a],to=ids[b]
  const order={id:'HU-'+String(records.length+1).padStart(3,'0'),from,to,at,complete,item:tasks[index%tasks.length],scores:[]}
  if(!complete)order.defaulter=rand(2)?from:to
  else if(preset!=='empty')for(const author of [from,to]){
    const stars=preset&&author===from?5:[1,2,3,4,4,4,5,5,5,5,5,5][rand(12)]
    const note=preset&&author===from?preset:['','临时改了时间','让人等了很久','顺利交接','沟通很顺畅','谢谢，到了就联系我'][stars]
    order.scores.push({from:author,to:author===from?to:from,at:at+(author===from?1:2)*min,stars,note})
  }
  records.push(order)
 }
 for(let i=0;i<228;i++){
  const a=rand(21),b=(a+1+rand(20))%21
  add(a,b,start-(240-i)*4*60*min,rand(100)>11)
 }
 for(let i=0;i<4;i++)add(2,3,start-(1680-i*120)*min)
 for(let i=0;i<4;i++)add(4,5+i,start-(63-i*2)*min)
 for(let i=0;i<3;i++)add(9,11+i,start-(460-i*20)*min,true,'又快又轻松，满分好评！')
 for(let i=0;i<3;i++)add(i===1?2:0,i===1?0:i+1,start+i*30*min,true,'empty',i)
 return records
}
const seedRows=generate()
function getJSON(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function writeJSON(key,data){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}}
function readExternal(){
 const input=getJSON('tunt.ratings',[]),map=new Map()
 for(const r of Array.isArray(input)?input:[]){
  if(!r||typeof r!=='object'||!ids.includes(r.from)||!ids.includes(r.to)||r.from===r.to||!Number.isInteger(r.stars)||r.stars<1||r.stars>5||!Number.isFinite(Date.parse(r.at)))continue
  const code=r.taskId||r.id
  if(typeof code!=='string'||!code||code.length>180)continue
  const id='LAN-'+code,at=Date.parse(r.at)
  if(!map.has(id))map.set(id,{id,at,from:r.from,to:r.to,item:'带饭互助',complete:true,scores:[],external:true})
  const o=map.get(id)
  if(![o.from,o.to].includes(r.from)||![o.from,o.to].includes(r.to)||o.scores.some(s=>s.from===r.from))continue
  o.at=Math.min(at,o.at)
  o.scores.push({from:r.from,to:r.to,stars:r.stars,note:String(r.note||'').slice(0,100),at})
 }
 return [...map.values()]
}
function compute(local,external=readExternal()){
  const records=structuredClone(seedRows).concat(external)
 for(const o of records){
  if(o.external||!o.complete||o.scores.length)continue
  for(const from of [o.from,o.to]){
   const r=local[o.id+'-'+from]
   if(r&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5&&Number.isFinite(r.at))o.scores.push({from,to:from===o.from?o.to:o.from,stars:r.stars,note:String(r.note||'').slice(0,100),at:r.at})
  }
 }
 const stats=Object.fromEntries(Array.from({length:100},(_,i)=>['D'+String(i).padStart(2,'0'),{good:0,bad:0,count:0,sum:0,blocked:0}]))
 const events=[]
 for(const o of records){
  if(o.complete){stats[o.from].good++;stats[o.to].good++}else stats[o.defaulter].bad++
  for(const score of o.scores)events.push({...score,id:o.id,open:o.scores.length===2,pair:[o.from,o.to].sort().join('-'),text:score.note.replace(/[\s\p{P}]/gu,'').toLowerCase()})
 }
 events.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
 const recent=new Map()
 function threshold(key,time,range,total){
  const queue=recent.get(key)||[]
  while(queue.length&&time-queue[0]>range)queue.shift()
  queue.push(time);recent.set(key,queue);return queue.length>=total
 }
 for(const e of events){
  const reasons=[]
  if(threshold('p'+e.pair+e.from,e.at,7*day,4))reasons.push(issues[0])
  if(threshold('r'+e.from,e.at,10*min,4))reasons.push(issues[1])
  if(e.stars===5&&e.text.length>=6&&threshold('t'+e.from+':'+e.text,e.at,day,3))reasons.push(issues[2])
  e.reasons=reasons
  if(!e.open)continue
  const t=stats[e.to]
  if(reasons.length)t.blocked++
  else{t.sum+=e.stars;t.count++}
 }
 for(const id of Object.keys(stats)){
  const t=stats[id]
  t.rate=t.good/(t.good+t.bad||1)
  t.avg=t.count?t.sum/t.count:3
  t.score=Math.round(60*t.rate+8*t.avg)
 }
 // 浏览器不持久化全员分值。
 return {stats,events:events.reverse(),records:records.sort((a,b)=>b.at-a.at)}
}

function campusCredit(state){
  const me=state.me,seen=new Set(),external=[],valid=id=>/^D\d{2}$/.test(id)
  for(const o of state.orders||[]){
    if(o.seed||o.stage!=='done'||seen.has(o.id)||(o.owner!==me&&o.helper!==me))continue
    if(!valid(o.owner)||!valid(o.helper)||o.owner===o.helper)continue
    seen.add(o.id)
    const scores=[]
    for(const [from,r] of Object.entries(o.ratings||{})){
      if(!r)continue
      const at=Date.parse(r.at)
      if(!Number.isInteger(r.stars)||r.stars<1||r.stars>5||!Number.isFinite(at))continue
      if(!((from===o.owner&&r.target===o.helper)||(from===o.helper&&r.target===o.owner)))continue
      scores.push({from,to:r.target,stars:r.stars,note:String(r.note??'').slice(0,100),at})
    }
    external.push({id:o.id,from:o.owner,to:o.helper,item:o.food,at:o.created,external:true,complete:true,scores})
  }
  return compute({},external)
}

// ---- 以下为服务端与 Node 共用的纯函数：不读写 localStorage，浏览器 <script> 与 require 均可用 ----
// 与 compute 相同的计分核心，只基于传入记录计算：不合并 242 条模拟基线，不写入 localStorage，不改动入参。
function scoreRecords(list){
  const records=list.slice(),stats=Object.fromEntries(Array.from({length:100},(_,i)=>['D'+String(i).padStart(2,'0'),{good:0,bad:0,count:0,sum:0,blocked:0}]))
  const stat=id=>stats[id]||(stats[id]={good:0,bad:0,count:0,sum:0,blocked:0})
  const events=[]
  for(const o of records){
    if(o.complete){stat(o.from).good++;stat(o.to).good++}else stat(o.defaulter).bad++
    for(const score of o.scores)events.push({...score,id:o.id,open:o.scores.length===2,pair:[o.from,o.to].sort().join('-'),text:String(score.note||'').replace(/[\s\p{P}]/gu,'').toLowerCase()})
  }
  events.sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id))
  const recent=new Map()
  function threshold(key,time,range,total){
    const queue=recent.get(key)||[]
    while(queue.length&&time-queue[0]>range)queue.shift()
    queue.push(time);recent.set(key,queue);return queue.length>=total
  }
  for(const e of events){
    const reasons=[]
    if(threshold('p'+e.pair+e.from,e.at,7*day,4))reasons.push(issues[0])
    if(threshold('r'+e.from,e.at,10*min,4))reasons.push(issues[1])
    if(e.stars===5&&e.text.length>=6&&threshold('t'+e.from+':'+e.text,e.at,day,3))reasons.push(issues[2])
    e.reasons=reasons
    if(!e.open)continue
    const t=stat(e.to)
    if(reasons.length)t.blocked++
    else{t.sum+=e.stars;t.count++}
  }
  for(const id of Object.keys(stats)){
    const t=stats[id]
    t.rate=t.good/(t.good+t.bad||1)
    t.avg=t.count?t.sum/t.count:3
    t.score=Math.round(60*t.rate+8*t.avg)
  }
  return {stats,events:events.reverse(),records:records.sort((a,b)=>b.at-a.at)}
}
// 只基于传入的记录数组计分，返回 {stats, events, records}
function computeFromRecords(records){
  const list=(Array.isArray(records)?records:[]).filter(o=>o&&typeof o==='object').map(o=>({...o,scores:Array.isArray(o.scores)?o.scores.slice():[]}))
  return scoreRecords(list)
}
// 把 square 订单转成与 campusCredit 相同结构的记录；me 为空表示不按席位裁剪。
function orderRecords(allOrders,me){
  const seen=new Set(),external=[],valid=id=>/^D\d{2}$/.test(id)
  for(const o of Array.isArray(allOrders)?allOrders:[]){
    if(!o||o.seed||o.stage!=='done'||seen.has(o.id)||(me&&(o.owner!==me&&o.helper!==me)))continue
    if(!valid(o.owner)||!valid(o.helper)||o.owner===o.helper)continue
    seen.add(o.id)
    const scores=[]
    for(const [from,r] of Object.entries(o.ratings||{})){
      if(!r)continue
      const at=Date.parse(r.at)
      if(!Number.isInteger(r.stars)||r.stars<1||r.stars>5||!Number.isFinite(at))continue
      if(!((from===o.owner&&r.target===o.helper)||(from===o.helper&&r.target===o.owner)))continue
      scores.push({from,to:r.target,stars:r.stars,note:String(r.note??'').slice(0,100),at})
    }
    external.push({id:o.id,from:o.owner,to:o.helper,item:o.food,at:o.created,external:true,complete:true,scores})
  }
  return external
}
// 服务端用全部已签收订单统一计算，返回 {[seatId]: score}；与调用者身份无关。
function creditTable(allOrders){
  const {stats}=scoreRecords(structuredClone(seedRows).concat(orderRecords(allOrders,'')))
  return Object.fromEntries(Object.keys(stats).map(k=>[k,stats[k].score]))
}
// 外部席位只能得到档位。本人可复算自己的汇总。
function ownSummary(orders,id){
 const {stats}=scoreRecords(structuredClone(seedRows).concat(orderRecords(orders,'')))
 return stats[id]
}
function publicCredit(score){
  const n=Number(score),level=!Number.isFinite(n)||n<40?'D':n<60?'C':n<80?'B':'A'
  return {level,label:{A:'信用优良',B:'信用良好',C:'信用一般',D:'信用待提升'}[level]}
}
const ratingLike=e=>!!e&&typeof e==='object'&&(e.type==='RATED'||Number.isInteger(e.payload?.stars)||'note'in(e.payload||{})||/已评价\s*\d\s*星/.test(String(e.label||'')))
// 盲评：双评完成前任何一方只能看到自己提交的那条及其 RATED 事件；第三方得到空对象与空数组。
function visibleRatings(order,viewer){
  const o=order||{},ratings=o.ratings||{},events=Array.isArray(o.events)?o.events:[]
  if(!viewer||!(o.owner===viewer||(!o.simulated&&o.helper===viewer)))return {ratings:{},events:[]}
  if(ratings[o.owner]&&ratings[o.helper])return {ratings:Object.fromEntries([o.owner,o.helper].filter(id=>ratings[id]).map(id=>[id,{...ratings[id]}])),events:events.map(e=>({...e,payload:e&&e.payload?{...e.payload}:e&&e.payload}))}
  return {ratings:ratings[viewer]?{[viewer]:{...ratings[viewer]}}:{},events:events.filter(e=>e&&(!ratingLike(e)||e.from===viewer)).map(e=>({...e,payload:e.payload?{...e.payload}:e.payload}))}
}
// 导出、日记、分享前的自检：视图里不得残留非本人评价的星数、评语、RATED 事件或“已评价 N 星”文案。
// 浏览者取第二参数，或视图自带的 me / viewer 字段；无法确定身份时不放行。
// 只有浏览者是订单当事人且双方都已提交（视图里 owner 与 helper 的评价都在）时，对方评价才允许出现。
function assertNoRatingLeak(orderView,viewer){
  const view=orderView,me=viewer||(view&&typeof view==='object'?(view.me??view.viewer):''),leaks=[]
  if(!view||typeof view!=='object')return {ok:true,leaks}
  if(!me)return {ok:false,leaks:['缺少浏览者身份（me），无法判定评价可见性']}
  const party=view.owner===me||(!view.simulated&&view.helper===me),ratings=view.ratings||{}
  const allowed=from=>from===me||(party&&!!(ratings[view.owner]&&ratings[view.helper])&&(from===view.owner||from===view.helper))
  let own=0
  ;(function scan(node,path){
    if(!node||typeof node!=='object')return
    if(Array.isArray(node)){node.forEach((v,i)=>scan(v,path+'['+i+']'));return}
    if(ratingLike(node)){
      if(allowed(node.from))own++
      else leaks.push(path+' 非本人评价的星数或评语')
      return
    }
    for(const [k,v] of Object.entries(node)){
      if(k==='ratings'&&v&&typeof v==='object'){
        for(const id of Object.keys(v))if(v[id]&&!allowed(id))leaks.push(path+'.ratings.'+id+' 非本人评价')
        continue
      }
      scan(v,path+'.'+k)
    }
  })(view,'$')
  let text=''
  try{text=JSON.stringify(view)}catch(e){leaks.push('视图无法序列化：'+e.message)}
  const hits=(text.match(/已评价\s*\d\s*星/g)||[]).length
  // 日记式文案里以“我”署名的本人评价不计入泄漏
  own+=(text.match(/"我","已评价\s*\d\s*星/g)||[]).length
  if(hits>own)leaks.push('$ 文案中出现非本人的“已评价 N 星”')
  return {ok:!leaks.length,leaks}
}
if(typeof module==='object'&&module.exports)module.exports={ownSummary,baseline:()=>structuredClone(seedRows),computeFromRecords,creditTable,publicCredit,visibleRatings,assertNoRatingLeak,orderRecords}
