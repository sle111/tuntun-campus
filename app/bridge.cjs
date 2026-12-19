// 共享任务的积分账本，只有本机控制台可以处理争议、设置额度。
const rank=require('./15/rank.js')
// 每个临时房间独立持有账本、偏好与限频窗口。
function createBridge(){
const bank={user:300,hold:0,peer:100,each:50,day:150,seconds:300,entries:[],status:'待发布',caseNote:'',deadline:0}
let prefs={credit:{},blocked:[],limit:5,building:true}
const visits=new Map()
function check(ok,msg){if(!ok)throw Error(msg)}
const used=()=>bank.entries.filter(e=>e.day===new Date().toDateString()&&e.from==='user').reduce((n,e)=>n+e.n,0)
function move(s,from,to,n,why){
 check(Number.isSafeInteger(n)&&n>=0&&bank[from]>=n,'虚拟积分余额不足')
 bank[from]-=n;bank[to]+=n
 bank.entries.unshift({id:s.id,at:new Date().toISOString(),day:new Date().toDateString(),from,to,n,why,after:[bank.user,bank.hold,bank.peer]})
}
function adjust(s,t){
 const delta=t.fee-bank.hold
 check(t.fee<=bank.each,'超出单笔额度，请调整')
 if(delta>0){
  check(used()+delta<=bank.day,'超过今日上限')
  move(s,'user','hold',delta,bank.hold?'改价补冻':'授权冻结')
 }
 if(delta<0)move(s,'hold','user',-delta,'退回差额')
}
function refund(s,reason){
 if(bank.hold)move(s,'hold','user',bank.hold,reason)
 bank.status='已退回';bank.deadline=0
}
function expire(s){
 if(bank.deadline&&Date.now()>=bank.deadline&&[2,3].includes(s.stage)){
  refund(s,'超时无人确认');s.stage=1;s.slots=[];s.chosen=0;s.proposal=null;s.rev++
 }
}
function safe(t){
 check(!/(?:楼|栋|寝室|宿舍|公寓)[\s-]*\d{3,4}|(?:室|寝室|宿舍|房间)\s*\d+/u.test(t.place+t.food),'请只填写公共交接点')
 check(!/(?:\d[ -]?){7}|宿舍号|手机号|课表|房间号|寝室号|\d{3,4}室|微信号/.test(t.place+t.food),'请只填虚拟资料和公共交接点')
 check(prefs.building||!/(楼|栋|宿舍|寝室|公寓)/.test(t.place+t.food),'楼栋分享已关闭，请改用公共地点')
}
function begin(s,t,target){
 safe(t)
 const list=rank(t,prefs).filter(p=>(!target||target===p.id)&&(visits.get(p.id)||[]).filter(t=>Date.now()-t<60000).length<prefs.limit)
 check(list.length,target?'该伙伴当前不可接单，请更换伙伴或调整时段、积分与授权':'暂无合适人选，请调整时段、积分或授权')
 adjust(s,t);bank.status='待接单';bank.deadline=Date.now()+bank.seconds*1000
 s.rank=list;s.pool=list.map(p=>p.id)
}
function contact(s){
 for(const id of s.slots){
  const v=(visits.get(id)||[]).filter(t=>Date.now()-t<60000);v.push(Date.now());visits.set(id,v)
 }
}
function guard(s,k,id,x){
 expire(s)
 check(!bank.caseNote,'争议处理中，请先由电脑端复核')
 if(k==='parse'||k==='rate')check(!/(?:\d[ -]?){7}|宿舍号|手机号|课表|房间号|寝室号|\d{3,4}室|微信号/.test(k==='parse'?x.line:x.note),'仅用虚拟资料演示')
 if(k==='offer'||k==='accept'){
  check(!prefs.blocked.includes(k==='offer'?id:s.chosen),'该伙伴已被拉黑，请重新匹配')
  if(k==='accept'&&s.stage===3){safe(s.proposal)}
 }
}
function settle(s){
 move(s,'hold','peer',bank.hold,'确认收餐 · 放款');bank.status='已放款'
}
function admin(s,o){
 expire(s)
 if(o.type==='prefs'){
  prefs={building:o.building!==false,blocked:Array.isArray(o.blocked)?o.blocked:[],credit:o.credit||{},limit:Math.max(1,Math.min(20,Number(o.limit)||5))}
  if([2,3].includes(s.stage)&&(s.slots.some(id=>prefs.blocked.includes(id))||!prefs.building&&/楼|栋|宿舍|寝室|公寓/.test(s.task.place+s.task.food))){
   refund(s,'权限变更，撤回询问');s.stage=1;s.chosen=0;s.slots=[];s.proposal=null;s.rev++
  }
 }else if(o.type==='limits'){
  check(Number.isInteger(o.each)&&o.each>=1&&o.each<=50&&Number.isInteger(o.day)&&o.day>=1&&o.day<=99999&&Number.isInteger(o.seconds)&&o.seconds>=5&&o.seconds<=3600,'请检查限额与时长')
  Object.assign(bank,{each:o.each,day:o.day,seconds:o.seconds})
 }else{
  check(o.id===s.id&&o.rev===s.rev,'订单已变化，请重试')
  check([4,5].includes(s.stage)&&typeof o.note==='string'&&o.note.trim()&&o.note.length<=120,'请填写处理依据')
  if(o.type==='issue'&&!bank.caseNote){bank.caseNote=o.note;bank.status='人工复核'}
  else if(bank.caseNote&&['refund','pay'].includes(o.type)){
   const msg='复核 '+bank.caseNote+' / '+o.note
   if(o.type==='pay'){move(s,'hold','peer',bank.hold,msg);s.stage=6;bank.status='人工放款'}
   else{refund(s,msg);s.stage=8}
   bank.caseNote=''
  }else throw Error('当前不能进行此操作')
  s.rev++
 }
 return {ok:true}
}
function reset(s){
 if(s){check(!bank.caseNote,'请先完成复核');refund(s,'重置撤单退回')}
 bank.status='待发布'
}
return {begin,admin,reset,expire,contact,guard,adjust,safe,refund,settle,bank,used,buildingAllowed:()=>prefs.building}
}
module.exports={...createBridge(),createBridge}
