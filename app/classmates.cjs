'use strict'
// 校园时钟为 UTC+8。每间广场各自调度，不使用浏览器的时间或席位令牌。
const Time=require('./timetable.js')
const minute=60000
const food={
 breakfast:['热干面和豆浆','鸡蛋饼','包子和牛奶','小米粥','鲜肉包'],
 lunch:['番茄牛腩饭','牛肉面','鸡腿饭','三鲜米粉','鱼香肉丝盖饭','青菜豆腐套餐'],
 dinner:['酸汤米线','鸡丝凉面','咖喱鸡肉饭','馄饨','蔬菜拌饭'],
 drink:['少糖奶茶','冰美式咖啡','柠檬茶','热牛奶','桂花乌龙茶']
}
const errands=[['取快递','东区驿站'],['取小包裹','西区驿站'],['取打印资料','文印店'],['取教材','教材中心'],['取快递','北门驿站']]
const walks=[
 ['一起去图书馆','一教大厅','图书馆南门','准备去自习，想找个同路的搭子'],
 ['一起去操场','学生活动中心','操场东门','想找同学一起走过去热身'],
 ['一起去社团活动','二教南门','学生活动中心','第一次参加活动，希望有同学一起去']
]
const places=['图书馆南门','体育馆门口','一教大厅','学生活动中心','校园书店门口','二教南门']
const canteens=['东区食堂','西区食堂','一食堂','二食堂','三食堂']
const hhmm=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
function nextOrder(db,people,now){
 const life=db.classmates
 if(process.env.TUNT_CLASSMATES==='0'||!life||now<life.next||!Object.values(db.seats).some(p=>now-p.seen<60000))return
 const day=Time.day(now),clock=Math.floor((now+8*3600000)%86400000/minute)
 const weekend=Time.weekday(day)>=5
 if(clock<390||clock>=1350)return
 if(life.day!==day){life.day=day;life.counts={}}
 const current=db.orders.filter(o=>o.student&&!['done','cancelled'].includes(o.stage))
 const morning=clock<550,lunch=clock>=640&&clock<790,dinner=clock>=985&&clock<1100
 const peak=morning||lunch||dinner
 if(current.filter(o=>o.stage==='open').length>=(peak?4:3)||current.length>=8)return
 const rand=n=>{
  life.rng=(Math.imul(life.rng,1664525)+1013904223)>>>0
  return Math.floor(life.rng/4294967296*n)
 }
 const pool=[]
 for(const p of people){
  const i=Number(p.id.slice(1))
  if(db.seats[p.id]||current.some(o=>o.student===p.id)||life.counts[p.id]>=4)continue
  if(now-(life.last[p.id]||0)<(45+i%5*9)*minute)continue
  // 早八、实验课和午后课程错开。周末晚起，自习和取件比例更高。
  const lateRiser=i%4===1
  if((lateRiser||weekend&&i%3)&&clock<505)continue
  const classes=weekend?[]:[i%2?[480,575]:[600,690],i%3?[840,935]:[955,1050]]
  if(classes.some(([a,b])=>clock>=a&&clock<b))continue
  const need=classes.some(([a])=>a-clock>=30&&a-clock<=85)
  const weight=(life.counts[p.id]||0)*100+rand(45)-(need?14:0)-(peak&&i%3===0?9:0)
  pool.push({p,i,classes,need,weight})
 }
 if(!pool.length){life.next=now+minute;return}
 pool.sort((a,b)=>a.weight-b.weight)
 const {p,i,classes,need}=pool[0]
 const open=current.filter(o=>o.stage==='open')
 const deadline=(t)=>Math.ceil(t/5)*5
 let item,where,kind,time,walk,mode='today'
 for(let attempt=0;attempt<12;attempt++){
  const pick=rand(100)
  walk=clock>=540&&clock<1190&&pick>=100-(peak?5:weekend?25:16)?walks[(i+rand(walks.length))%walks.length]:null
  const parcel=clock>=535&&clock<1170&&pick<(peak?14:weekend?65:54)+(i%5===0?12:0)
  const later=clock>=1200
  let meal=morning||later?'breakfast':lunch?'lunch':dinner?'dinner':'drink'
  if(!peak&&!later&&pick>65&&clock<780)meal='lunch'
  if(!peak&&!later&&pick>65&&clock>=790&&clock<1060)meal='dinner'
  let due=deadline(clock+30+rand(need?11:36))
  if(peak&&!open.length)due=deadline(clock+30+rand(6))
  if(later){due=455+5*rand(4);mode='demo'}
  else if(!walk&&!parcel&&meal==='lunch'&&!lunch)due=Math.max(due,710+rand(10)*5)
  else if(!walk&&!parcel&&meal==='dinner'&&!dinner)due=Math.max(due,1040+rand(12)*5)
  if(!later)for(const [a,b] of classes)if(due>=a&&due<b)due=b+5+rand(4)*5
  time=hhmm(due)
  if(walk){
   ;[item,where]=walk;kind='errand'
  }else if(parcel){
   const options=clock>=1080?errands.filter(([_,spot])=>spot.includes('驿站')):errands
   ;[item,where]=options[(i+rand(options.length))%options.length];kind='errand'
  }else{
   const choices=food[meal]
   item=choices[(i+rand(choices.length))%choices.length]
   where=canteens[(i+rand(2))%canteens.length];kind='meal'
  }
  if(item!==life.previous[p.id]&&!open.some(o=>o.food===item))break
  item=null
 }
 if(!item){life.next=now+minute;return}
 const dorm=walk?'':i%3===0||rand(3)===0?p.building+'号楼':''
 const place=walk?walk[2]:dorm?dorm+['南门','东门','门厅'][i%3]:places[(i+rand(3))%places.length]
 const fee=3+(i%4)+rand(3)+(need?2:0)+(kind==='errand'?1:0)
 const budget=i%3,late=need?0:(i%3)*5
 life.last[p.id]=now;life.previous[p.id]=item
 life.counts[p.id]=(life.counts[p.id]||0)+1
 life.next=now+1000*(peak?55+rand(85):130+rand(175))
 return {person:p,terms:{student:p.id,food:item,place,dorm,kind,fee,time,timeMode:mode,
   canteen:kind==='meal'?where:'',pickup:kind==='errand'?where:'',
   context:walk?walk[3]:mode==='demo'?'明早有安排，提前约早餐':need?'快上课了，想请人顺路带一下':kind==='meal'?(i%2?'在自习，想请人帮带':'不方便去排队'):i%2?'下课后在教学楼交接':'想请顺路的同学帮忙取件',
   expires:now+(8+rand(8))*minute},policy:{extra:budget,late,tone:i%6},delay:3500+rand(6000)}
}
function enable(db,now=Date.now()){
 db.classmates??={next:0,rng:(now^0xcafef00d)>>>0,last:{},previous:{},counts:{}}
}
module.exports={enable,nextOrder}
