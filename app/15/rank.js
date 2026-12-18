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
function rank(task,{credit={},blocked=[]}={}){
 if(!task||!/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time)||!Number.isInteger(task.fee)||task.fee<0||task.fee>50)return []
 const [hour,mins]=task.time.split(':').map(Number),b=building(task.place)
 const interest=/快递|取件|包裹|代取/.test(task.food)?'取件':/自习|陪|一起|搭子/.test(task.food)?'陪伴':/饭|粥|茶|面|奶|水|咖啡|餐|饼|粉|包子/.test(task.food)?'带饭':'捎物'
 return profiles.filter(p=>!(Array.isArray(blocked)&&blocked.includes(p.id))&&hour>=p.start&&hour<p.end&&p.min<=task.fee).map(p=>{
  const distance=b===null?null:Math.abs(b-p.building)
  const spare=(p.end-hour)*60-mins
  const creditScore=Number.isFinite(credit?.[p.id])?Math.max(0,Math.min(100,credit[p.id])):p.credit
  const like=interest===p.interest
  const willing=Math.min(100,p.willing+(like?16:0)+Math.min(8,task.fee-p.min))
  const parts=[distance===null?17:Math.max(0,35-distance*5),Math.min(25,5+Math.floor(spare/3)),Math.round(willing/5),Math.round(creditScore/5)]
  const score=parts.reduce((a,b)=>a+b,0)
  const near=distance===null?'地点待核':distance===0?'同楼':('相距 '+distance+' 栋')
  const reason=near+'，'+p.start+'–'+p.end+' 时有空，'+(like?'偏好'+interest+'，':'')+'意愿 '+willing+'，信用 '+creditScore
  return {...p,credit:creditScore,willing,like,reason,distance,near,parts,score,spare}
 }).sort((a,b)=>b.score-a.score||b.credit-a.credit||a.id.localeCompare(b.id))
}
rank.profiles=profiles;rank.building=building
if(typeof module==='object'&&module.exports)module.exports=rank
else scope.rank=rank
})(globalThis)

