// All delivery times use the campus clock (UTC+8). No course titles leave the browser.
;(function(root){
 'use strict'
 const DAY=86400000,offset=8*3600000
 const day=t=>Math.floor((t+offset)/DAY)
 const weekday=d=>(d+3)%7
 const minute=s=>Number(s.slice(0,2))*60+Number(s.slice(3))
 function slot(o,now=Date.now()){
   const created=o.created||now,end=minute(o.time)
   const base=day(created),stamp=base*DAY-offset+end*60000
   const date=base+Number(o.timeMode!=='today'&&stamp-1200000<created)
   return {date,weekday:weekday(date),start:end-20,end,at:date*DAY-offset+(end-20)*60000}
 }
 function label(date,now=Date.now()){
   const diff=date-day(now),d=new Date(date*DAY)
   return diff===0?'今天':diff===1?'明天':(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日'
 }
 function normalize(raw){
   function read(xs){
     if(!Array.isArray(xs)||xs.length!==7)throw Error('请检查每周课表')
     return xs.map(row=>{
       if(!Array.isArray(row)||row.length>72)throw Error('请检查每日时段')
       let last=0
       return row.map(pair=>{
         if(!Array.isArray(pair)||pair.length!==2||!pair.every(Number.isInteger)||pair[0]<last||pair[0]>=pair[1]||pair[1]>1440)throw Error('请检查接单时段')
         last=pair[1]
         return pair.slice()
       })
     })
   }
   const free=read(raw.free),classes=read(raw.classes)
   if(free.some((row,i)=>row.some(([x,y])=>classes[i].some(([a,b])=>a<y&&x<b))))throw Error('接单时间和课程重叠')
   return {free,classes}
 }
 function busy(orders,id){
   return orders.filter(o=>o.helper===id&&['offered','accepted','delivered'].includes(o.stage))
    .map(o=>({id:o.id,...slot({...o,time:o.proposal?.time||o.time})}))
 }
 function reason(person,order,now=Date.now()){
   if(!person.plan||!order.time)return ''
   const {date,weekday,start,end,at}=slot(order,now)
   if(at<now)return '已过出发时间'
   if(person.busy?.some(b=>b.id!==order.id&&b.date===date&&start<b.end&&end>b.start))return '已有接单'
   return person.plan.free[weekday].some(([a,b])=>a<=start&&b>=end)?'':'不在可接单时间'
 }
 const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
 const summary=rows=>rows.map((row,i)=>row.length?'周'+'一二三四五六日'[i]+' '+row.map(([a,b])=>fmt(a)+'–'+fmt(b)).join('、'):'').filter(Boolean).join('；')||'暂无安排'
 const api={day,weekday,minute,slot,label,normalize,busy,reason,summary}
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.CampusTime=api
})(globalThis)

