/* 纯函数，Node 与浏览器共享。所有同学均为虚构，地点按校园楼号估距。 */
;(function(scope){
'use strict'
const profiles='小禾 阿柚 七喜 北辰 栗子 小澄 安安 豆包 糖豆 小树 云朵 林间 叶子 小白 南风 小池 岚岚 山竹 波波 果果 星河'.split(' ').map((name,i)=>({
 id:'D'+String(i).padStart(2,'0'),name,building:1+(i*3+1)%7,start:[0,10,11,10,6,0,16][i%7],end:[24,15,20,19,23,24,22][i%7],min:[0,2,1,6,3,0,4][i%7],
 credit:76+i*11%24,willing:55+i*7%36,interest:['带饭','取件','捎物','陪伴'][i%4],minAccept:76+i*9%19
})).slice(1)
function building(place){
 const x=String(place||'').replace(/[一二三四五六七八九]/g,a=>'零一二三四五六七八九'.indexOf(a))
 const n=x.match(/(\d+)\s*(?:号|栋|楼|舍)/)?.[1]
 if(n)return +n
 if(/图书馆|自习|书屋/.test(x))return 4
 if(/快递|驿站/.test(x))return 6
 if(/操场|体育/.test(x))return 7
 if(/食堂|餐厅/.test(x))return 2
 return null
}
const interestOf=food=>/快递|取件|包裹|代取/.test(food)?'取件':/自习|陪|一起|搭子/.test(food)?'陪伴':/饭|粥|茶|面|奶|水|咖啡|餐|饼|粉|包子/.test(food)?'带饭':'捎物'
const categories=['带饭','取件','捎物','陪伴']
function choices(raw){
 const requested=Array.isArray(raw)?raw:typeof raw==='string'?raw.split('、'):[]
 if(requested.length===1&&requested[0]==='不限类型')return categories.slice()
 if(requested.some(t=>!categories.includes(t)))return []
 return categories.filter(t=>requested.includes(t))
}
function types(raw){
 const list=choices(raw)
 return list.length===categories.length?'不限类型':list.join('、')
}
const category=t=>t.kind==='meal'?'带饭':interestOf(t.food)
const nearOf=(place,distance)=>distance===null?'距离待核':distance===0?(/\d|[一二三四五六七八九]/.test(place)?'同楼':'同区'):('相距 '+distance+' 栋')
function score(p,task,{credit={}}={}){
 const [hour,mins]=task.time.split(':').map(Number),b=building(task.place)
 const distance=b===null||!Number.isFinite(p.building)?null:Math.abs(b-p.building)
 const spare=(p.availableUntil??p.end*60)-hour*60-mins
 const points=Math.max(0,Math.min(100,Number.isFinite(credit?.[p.id])?credit[p.id]:Number(p.credit)||0))
 const interest=category(task),like=choices(p.types11||p.interest).includes(interest)
 const willing=Math.max(0,Math.min(100,(Number(p.willing)||0)+(like?16:0)+Math.max(0,Math.min(8,task.fee-(p.min||0)))))
 const parts=[distance===null?17:Math.max(0,35-distance*5),Math.max(0,Math.min(25,5+Math.floor(spare/3))),Math.round(willing/5),Math.round(points/5)]
 const near=nearOf(task.place,distance)
 const reason=near+'，'+p.start+':00–'+p.end+':00 有空，'+(like?'偏好'+interest+'，':'')+'意愿 '+willing+'，信用 '+points
 return {credit:points,willing,like,reason,distance,near,parts,score:parts.reduce((a,b)=>a+b,0),spare}
}
function order(candidates,task,{credit={},blocked=[]}={}){
 if(!Array.isArray(candidates)||!task||!/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)||!Number.isInteger(task.fee)||task.fee<0||task.fee>50)return []
 const hour=Number(task.time.split(':')[0])
 return candidates.filter(p=>p&&typeof p.id==='string'&&!(Array.isArray(blocked)&&blocked.includes(p.id))&&p.enabled!==false&&!(Number(p.today)>=Number(p.maxDaily))&&(p.qualified===true||hour>=p.start&&hour<p.end&&p.min<=task.fee))
  .map(p=>({...p,...score(p,task,{credit})}))
  .sort((a,b)=>b.score-a.score||b.credit-a.credit||a.id.localeCompare(b.id))
}
function rank(task,cfg){return order(profiles,task,cfg)}
rank.score=score;rank.order=order
const snapshot=p=>({name:p.name,id:p.id,score:p.score,parts:p.parts,reason:p.reason,willing:p.willing})
function simulate(t,cfg){
 const list=rank(t,cfg),rounds=[]
 for(let i=0;i<list.length;i+=3){
  const peers=list.slice(i,i+3)
  const found=peers.find(p=>p.willing>=p.minAccept)
  rounds.push(peers.map(p=>({...snapshot(p),threshold:p.minAccept,reply:p===found?'接单':found&&peers.indexOf(p)>peers.indexOf(found)?'已关闭':'婉拒'})))
  if(found)return {task:t,rounds,accepted:found.name,status:'已接单'}
 }
 return {task:t,rounds,accepted:null,status:rounds.length?'无人接单':'无匹配'}
}
function stats(rows){
 const accepted=rows.filter(r=>r.accepted).length
 const avg=rows.length&&accepted===rows.length?Number((rows.reduce((sum,r)=>sum+r.rounds.length,0)/rows.length).toFixed(1)):null
 const max=Math.max(0,...rows.flatMap(r=>r.rounds.map(g=>g.length)))
 const verified=rows.length===10&&rows.every(r=>r.accepted&&r.rounds.length&&r.rounds.every(g=>g.length>0&&g.length<=3))&&avg!==null&&avg<=3
 return {totalRounds:rows.reduce((sum,r)=>sum+r.rounds.length,0),count:rows.length,accepted,averageRounds:avg,maxAskedPerRound:max,verified}
}
rank.simulate=simulate;rank.stats=stats;rank.snapshot=snapshot
// 对外报告只保留展示字段；信用仅用于内部排序，不随报告导出（14-2）。
const REPORT_KEYS=['id','name','near','willing','reply','threshold','distance','reason']
function redact(row){
 if(!row||typeof row!=='object')return null
 const out={}
 for(const k of REPORT_KEYS)if(row[k]!==undefined)out[k]=row[k]
 if(typeof out.reason==='string')out.reason=out.reason.replace(/信用\s*\d+/g,'信用档位已核对')
 return out
}
function redactAll(rows){return Array.isArray(rows)?rows.map(redact):[]}
rank.redact=redact;rank.redactAll=redactAll
rank.categories=Object.freeze(categories);rank.choices=choices;rank.types=types;rank.category=category
rank.profiles=profiles;rank.building=building;rank.interest=interestOf;rank.near=nearOf
if(typeof module==='object'&&module.exports)module.exports=rank
else scope.rank=rank
})(globalThis)

