'use strict'
const time=require('./timetable.js')
const tones=['元气','温柔','理性','幽默','傲娇','松弛']
const gates=['原地点','东门','南门','西门','北门']
function policy(raw={},tone=0){
 const n=(x,max,f)=>Number.isInteger(x)&&x>=0&&x<=max?x:f
 return {extra:n(raw.extra,50,3),late:n(raw.late,60,20),target:n(raw.target,50,7),delay:n(raw.delay,60,0),
   gate:gates.includes(raw.gate)?raw.gate:'东门',move:raw.move===true,
   priority:raw.priority==='准时'?'准时':'省积分',strategy:raw.strategy==='收益'?'收益':'顺路',
   tone:n(tone,5,0)}
}
const hhmm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const same=(a,b)=>a.place===b.place&&a.fee===b.fee&&a.time===b.time
function say(tone,part,t){
 const at=t.time+' 前在'+t.place,fee=t.fee+' 积分'
 const words=[
 ['好呀！我这边'+at+'碰面，'+fee+'可以吗？','那就'+at+'见，'+fee+'，怎么样？','太好啦！我去问问主人。'],
 ['如果方便的话，'+at+'交接，给'+fee+'可以吗？','辛苦你啦。'+at+'见，'+fee+'你看合适吗？','听起来合适，我先问问主人愿不愿意。'],
 ['可行方案是'+at+'交接，费用'+fee+'。','我核对过了，建议'+at+'交接，'+fee+'。','条件一致，等两位主人确认。'],
 ['给这份餐安排一趟顺风车吧！'+at+'见，'+fee+'怎么样？','这份餐有着落啦！'+at+'碰头，'+fee+'行吗？','先把这趟顺风车记在草稿上，等主人点头。'],
 ['刚好顺路而已。'+at+'见，'+fee+'，行不行？','那就再商量一下，'+at+'碰面，'+fee+'如何？','条件倒是挺合适，等我问过主人再说。'],
 ['我这边时间还行，'+at+'碰个头，'+fee+'怎么样？','要不就'+at+'见，'+fee+'？','听着挺顺路，先让主人看看吧。']
 ]
 return words[tone][part]
}
function propose(o,p,a,b,permitted,skip=[]){
 // 独立保留双方策略，线上消息只含本次报价。交接点仅能在同一栋楼的公共门口切换。
 const cap=Math.min(50,o.fee+a.extra),floor=p.min,ask=Math.max(floor,b.target,o.fee)
 if(floor>cap||!p.enabled)return null
 const alt=a.move&&b.gate!=='原地点'&&/^[1-7一二三四五六七]\s*号楼[东西南北]门$/.test(o.place)?o.place.slice(0,-2)+b.gate:o.place
 const places=[...new Set([alt,o.place])]
 const base=time.minute(o.time),options=[]
 for(let wait=b.delay;wait<=a.late&&base+wait<1440;wait+=5){
   for(const place of places){
     const when=hhmm(base+wait)
     if(time.slot({...o,time:when}).date!==time.slot(o).date)continue
     const quote={kind:'meal',food:o.food,canteen:o.canteen,dorm:o.dorm,place,time:when,fee:ask}
     if(!permitted(quote))continue
     const midpoint=Math.ceil((ask+o.fee)/2)
     const bid=b.strategy==='收益'?ask:b.tone===1||b.tone===5?Math.floor((ask+o.fee)/2):midpoint
     const settled=Math.min(cap,Math.max(floor,o.fee,a.priority==='准时'&&wait===b.delay?ask:bid))
     for(const price of new Set([settled,Math.max(o.fee,floor,settled-1),Math.min(ask,cap,settled+1)])){
       const deal={...quote,fee:price}
       if(skip.some(prev=>same(prev,deal))||!permitted(deal))continue
       const cost=a.priority==='准时'?wait*4+price:price*3+wait
       const detour=place===alt?0:b.strategy==='顺路'?8:2
       options.push({deal,quote,score:cost+detour+Math.abs(price-settled)*6})
     }
   }
 }
 options.sort((l,r)=>l.score-r.score)
 if(!options.length)return null
 const {deal}=options[0]
 const quote=options.find(x=>x.quote.place===deal.place&&b.strategy==='顺路'&&
   time.minute(x.quote.time)===base+b.delay+15&&time.minute(x.quote.time)>=time.minute(deal.time))?.quote||options[0].quote
 return {deal,turns:[
   {type:'BID',sender:p.id,terms:quote,text:say(b.tone,0,quote)},
   {type:'BID',sender:o.owner,terms:deal,text:say(a.tone,1,deal)},
   {type:'DRAFT',sender:p.id,terms:deal,text:say(b.tone,2,deal)}
 ]}
}
function invite(o,tone){
 const when=o.time+' 前',where=o.place,fee=o.fee+' 积分'
 return [
  '嗨！能顺路捎份'+o.food+'吗？'+when+'送到'+where+'，给 '+fee+'！',
  '想麻烦你帮忙带份'+o.food+'，'+when+'送到'+where+'，给 '+fee+'，方便吗？',
  o.food+'一份，'+when+'送到'+where+'，跑腿费 '+fee+'。时间合适吗？',
  '能给'+o.food+'搭个便车吗？目的地是'+where+'，'+when+'到，车票 '+fee+'！',
  '要是顺路就帮忙带份'+o.food+'吧。'+when+'到'+where+'，'+fee+'，不勉强哦。',
  '刚好路过的话，帮捎份'+o.food+'呗？'+when+'到'+where+'，'+fee+'怎么样？'
 ][tone]
}
module.exports={policy,propose,same,tones,invite}

