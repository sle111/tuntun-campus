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
function compute(local){
 const records=structuredClone(seedRows).concat(readExternal())
 for(const o of records){
  if(o.external||!o.complete||o.scores.length)continue
  for(const from of [o.from,o.to]){
   const r=local[o.id+'-'+from]
   if(r&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5&&Number.isFinite(r.at))o.scores.push({from,to:from===o.from?o.to:o.from,stars:r.stars,note:String(r.note||'').slice(0,100),at:r.at})
  }
 }
 const stats=Object.fromEntries(ids.map(id=>[id,{good:0,bad:0,count:0,sum:0,blocked:0}]))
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
 for(const id of ids){
  const t=stats[id]
  t.rate=t.good/(t.good+t.bad||1)
  t.avg=t.count?t.sum/t.count:3
  t.score=Math.round(60*t.rate+8*t.avg)
 }
 writeJSON('tunt.credit',Object.fromEntries(ids.map(k=>[k,stats[k].score])))
 return {stats,events:events.reverse(),records:records.sort((a,b)=>b.at-a.at)}
}
