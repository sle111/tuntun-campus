const el=id=>document.getElementById(id),frame=el('frame')
const tabs={11:'互助接单',12:'隐私授权',13:'担保结算',14:'互评信用',15:'需求匹配',16:'豚豚日记'}
const statusNames=['待委托','核对任务卡','匹配中','待确认提议','带饭中','待签收','互评中','互助完成','已退回']
let admin,snapshot,tab=11,version='',lastPrefs='',timer,busy=false,ledgerKey=''
function notify(t){clearTimeout(timer);el('notify').textContent=t;timer=setTimeout(()=>el('notify').textContent='',3500)}
const api=Campus.api
async function push(){
 const privacy=getJSON('tunt.privacy',{}),credit=getJSON('tunt.credit',{})
 const prefs=JSON.stringify({type:'prefs',...privacy,credit})
 if(prefs!==lastPrefs){await api('admin',JSON.parse(prefs));lastPrefs=prefs}
}
function record(s,bank){
 const t=s.task
 if(!s.stage)return
 if(t)writeJSON('tunt.task',{...t,id:s.id})
 else localStorage.removeItem('tunt.task')
 if(s.stage>=3&&s.helper){
  const card=s.stage===3?s.proposal:t
  const log=s.events.filter(e=>e.label&&!['PARSE','ROUND'].includes(e.type)).map(e=>{
   const sender=e.from.split(':').at(-1),name=s.roster.find(x=>x.id===sender)?.name||'系统'
   return [sender==='D00'?'我':name,e.label.startsWith(name+'：')?e.label.slice(name.length+1):e.label]
  })
  if(s.stage===8||bank.status==='人工放款')log.push(['复核席',bank.status])
  writeJSON('tunt.journal',{id:s.id,task:card,stage:s.stage,status:bank.status,peer:s.helper.name,log,date:new Date().toLocaleDateString('zh-CN')})
 }
 if(s.stage===7){
  const old=getJSON('tunt.ratings',[]).filter(x=>x.id!==s.id)
  for(const [from,r] of Object.entries(s.ratings)){
   const ev=s.events.find(e=>e.type==='RATED'&&e.from===from)
   old.push({from,to:r.target,id:s.id,stars:r.stars,note:r.note,at:ev.at})
  }
  writeJSON('tunt.ratings',old.slice(-400));compute(getJSON('tunt.local14',{}))
 }
}
function ledger(){
 const {s,bank:b,used}=snapshot
 el('due').textContent=b.deadline?'剩余 '+Math.max(0,Math.ceil((b.deadline-Date.now())/1000))+' 秒':'总计 '+(b.user+b.peer+b.hold)+' 积分 · 今日累计 '+used
 const key=s.id+'-'+s.rev+'-'+b.status+'-'+b.day+'-'+b.each+'-'+b.seconds
 if(key===ledgerKey)return
 ledgerKey=key
 el('order').textContent=b.status+'　'+s.id.slice(0,8)
 el('deal').textContent=(s.task?[s.task.food,s.task.time,s.task.place,s.task.fee+' 积分'].join('　'):'尚未创建任务')+(b.caseNote?' · '+b.caseNote:'')
 el('case').hidden=![4,5].includes(s.stage);el('issue').hidden=!!b.caseNote
 el('pay').hidden=el('refund').hidden=!b.caseNote
 for(const k of ['each','day','seconds'])el(k).value=b[k]
 el('totals').innerHTML=['小禾可用','平台冻结','伙伴可用'].map((name,j)=>'<div class="box">'+name+'<b>'+[b.user,b.hold,b.peer][j]+'</b></div>').join('')
 const names={user:'小禾',peer:'伙伴',hold:'冻结户'}
 el('journal').replaceChildren(...b.entries.map(e=>{
 const div=document.createElement('div');div.className='event'
 div.textContent=[new Date(e.at).toLocaleTimeString(),e.id.slice(0,8),names[e.from]+' → '+names[e.to],e.n+' 积分',e.why,'转后余额 '+e.after.join(' / ')].join('　');return div}))
}
async function update(){
 if(busy)return
 busy=true
 try{
  await push()
  snapshot=await api('hub')
  const {s,bank}=snapshot
  el('stage').textContent=bank.caseNote?'争议中':statusNames[s.stage]
  el('balance').textContent='冻结 '+bank.hold+' 积分'
  const key=s.id+'-'+s.rev
  if(key!==version){
   record(s,bank);version=key
   
  }
  ledger()
 }catch(e){el('stage').textContent='连接中断 · 请刷新'}finally{busy=false}
}
el('round').onclick=async()=>{if(!confirm('新建一单？未结清积分将退回。'))return;try{await api('reset',{});location.assign('/live')}catch(e){notify(e.message)}}
el('sandbox').onclick=()=>window.open('/13/settle.html','_blank','noopener')
el('dump').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot.bank,null,2)]));a.download='互助账本.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000)}
for(const op of ['apply','issue','pay','refund'])el(op).onclick=async()=>{
 try{
 const s=snapshot.s
 await api('admin',op==='apply'?{type:'limits',each:+el('each').value,day:+el('day').value,seconds:+el('seconds').value}:{type:op,id:s.id,rev:s.rev,note:el('reason').value})
 el('reason').value='';await update();notify('已更新')
 }catch(e){notify(e.message)}
}
window.addEventListener('storage',e=>{if(e.key==='tunt.privacy'||e.key==='tunt.credit')push().catch(e=>notify(e.message))})
update();setInterval(update,2000)
