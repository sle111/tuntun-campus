const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const token=Campus.seat?.token||''
let s,hold=false,timer
const btn=(text,op,primary=true)=>'<button class="full '+(primary?'hot':'')+'" data-op="'+op+'">'+text+'</button>'
const details=t=>'<div class="sum"><b>'+esc(t.food)+'</b><br>'+esc(t.place)+'　'+esc(t.time)+' 前　'+esc(t.fee)+' 积分</div>'
const fields=(t,lock=false)=>'<div class="grid">'+['food','place','time','fee'].map((key,i)=>'<label>'+['餐品','交接地点','送达期限','虚拟积分'][i]+'<input id="'+key+'" type="'+['text','text','time','number'][i]+'" value="'+esc(t[key])+'" maxlength="'+[80,50,5,2][i]+'" '+(lock&&!i?'readonly':'')+'></label>').join('')+'</div>'
const person=r=>'<div class="slot"><b>'+r.name+'</b>　'+r.style+'型'+(r.building?' · '+r.building+' 号楼':'')+'<br><small>'+r.start+':00 – '+r.end+':00　'+r.min+' 积分起</small></div>'
let activeMealTab='home',group='ready',selected='',seat=1,query=''
const peoplePage=document.createElement('section')
peoplePage.id='mealPeople'
peoplePage.hidden=true
$('workArea').append(peoplePage)
const look=document.createElement('style')
look.textContent='#mealPeople [role=tablist]{display:flex;gap:3px;background:#f1ede4;border-radius:22px;padding:4px;margin:10px 0 14px}#mealPeople [role=tab]{flex:1;border:0;padding:7px 0;color:#786c60;background:transparent;font:500 13px N;border-radius:21px}#mealPeople [role=tab][aria-selected=true]{color:var(--sea);background:white;box-shadow:0 1px 5px #49301114}#mealPeople .mate{background:white;border:1px solid var(--line);padding:14px;border-radius:17px;margin:8px 0}#mealPeople .mate .tiny{color:var(--sea);background:var(--pale);border:0}#mealPeople .mate b{margin-right:7px}#mealPeople .mate .who{flex:1;min-width:120px}#mealPeople .hint{padding:26px 0;text-align:center;color:var(--sub);font-size:14px}#mealPeople input{padding:9px 14px;background:#fffefa;margin-bottom:4px}.liveRoute{display:grid;grid-template-columns:1fr 1fr;gap:8px}.liveRoute button{font-size:14px;color:var(--sea);padding:11px 4px}.liveRoute button[aria-pressed=true]{border-color:var(--sea);background:var(--pale)}#mealTarget{padding:12px 14px;background:#fff5e4;border-radius:15px}#mealTarget button{font-size:13px;color:var(--sea)}#mealTarget select{font-size:13px;padding:6px 10px}'
document.head.append(look)
const selectedMate=()=>s.roster.find(r=>r.id===selected)
const readCard=()=>({food:$('food').value,place:$('place').value,time:$('time').value,fee:$('fee').valueAsNumber})
function changeTab(key){
 const tab=document.querySelector('[data-meal-tab="'+key+'"]')
 if(tab)tab.click()
 else window.mealTab(key)
}
function updateTarget(){
 const box=$('mealTarget'),r=selectedMate()
 if(!box)return
 box.hidden=!r
 if(r)box.innerHTML='<div class="flex"><b>'+esc(r.name)+'</b><select id="seatChoice" aria-label="指定接单席位"><option value="1">伙伴 A 确认</option><option value="2">伙伴 B 确认</option></select><button class="bare" data-op="unselect">改回匹配</button></div>'
 if(r)$('seatChoice').value=String(seat)
 const ask=document.querySelector('#app [data-op=ask]')
 if(ask)ask.textContent=r?'确认交接与积分，仅邀请'+r.name:ask.dataset.label
 const picker=document.querySelector('#app [data-op=choose]')
 if(picker){picker.textContent=r?'更换指定伙伴':'指定伙伴';picker.setAttribute('aria-pressed',String(!!r))}
}
function routeOptions(){
 return '<div class="liveRoute"><button data-op="publish">发布到广场 ↗</button><button data-op="choose">指定伙伴</button></div><div id="mealTarget" hidden></div>'
}
function listPeople(){
 if(!s||activeMealTab!=='people')return
 const people=s.role?(s.me?[s.me]:[]):s.roster.slice(1)
 const active=s.chosen&&s.stage>=3&&s.stage<=7?s.chosen:''
 const refused=new Set([...(s.declined||[]),...s.refused])
 const task=$('time')&&$('fee')?readCard():s.task
 const groups={ready:[],declined:[],accepted:[]}
 const filtered=[]
 for(const r of people){
  const key=r.id===active?'accepted':refused.has(r.id)?'declined':'ready'
  if(key==='ready'&&task&&task.time&&(+task.time.slice(0,2)<r.start||+task.time.slice(0,2)>=r.end||task.fee<r.min))filtered.push(r)
  else groups[key].push(r)
 }
 if(filtered.length)groups.filtered=filtered
 if(!groups[group])group='ready'
 const selectedGroup=groups[group]
 const filter=selectedGroup.filter(r=>(r.name+' '+r.id+' '+(r.building||'')+'号楼').toLowerCase().includes(query.trim().toLowerCase()))
 const box=$('mateList')
 if(!box)return
 $('mealFilters').innerHTML=Object.entries({ready:'可接单',declined:'拒绝接单',accepted:'已接单',filtered:'不匹配'}).filter(([key])=>groups[key]).map(([key,label])=>'<button role="tab" aria-selected="'+(key===group)+'" data-group="'+key+'">'+label+' '+groups[key].length+'</button>').join('')
 const body=filter.map(r=>{
  const incompatible=group==='filtered'
  const waiting=s.stage===2&&s.members.some(m=>m.id===r.id)
  const status=group==='declined'?'已婉拒':group==='accepted'?['待确认','配送中','已送到','互评中','已完成'][s.stage-3]:waiting?'待回复':incompatible?'条件不符':'可接单'
  const pick=!s.role&&s.stage<2&&group==='ready'&&!incompatible
  return '<div class="flex mate"><div class="who"><b>'+esc(r.name)+'</b><small>'+esc(r.style)+'型'+(r.building?' · '+r.building+' 号楼':'')+'</small><br><small>'+r.start+':00 – '+r.end+':00　'+r.min+' 积分起</small></div>'+(pick?'<button class="tiny" data-pick="'+r.id+'">'+(r.id===selected?'已指定':'指定邀请')+'</button>':'<small>'+status+'</small>')+'</div>'
 }).join('')
 box.innerHTML=body||'<p class="hint">'+(query?'没有匹配的伙伴':s.role&&!s.me?'暂无邀请':group==='accepted'?'还没有人接单':group==='declined'?'还没有人拒绝':'暂无可接单伙伴')+'</p>'
}
const minePage=document.createElement('section')
minePage.hidden=true
$('workArea').append(minePage)
function myRoom(){
 if(activeMealTab!=='mine'||!s)return
 const title=s.me?.name||(s.role?'伙伴 '+(s.role===1?'A':'B'):'小禾')
 const log=s.events.filter(e=>e.label).slice().reverse().map(e=>'<div class="bubble"><small>'+new Date(e.at).toTimeString().slice(0,5)+'</small><span>'+esc(e.label)+'</span></div>').join('')
 const reviews=Object.entries(s.ratings).map(([id,r])=>'<p>'+esc(id===s.me?.id?'我给出的':'我收到的')+'　'+'★'.repeat(r.stars)+' '+esc(r.note)+'</p>').join('')
 minePage.innerHTML='<section class="mine11">'+window.mealPet.header(esc(title))+'</section><section class="box"><div class="flex"><h2>本单记录</h2>'+(s.events.length?'<button class="tiny" data-op="download">导出 JSON</button>':'')+'</div>'+(s.task?details(s.task):'')+(log||'<small>暂无协商记录</small>')+'</section>'+(reviews?'<section class="box"><h2>我的评价</h2>'+reviews+'</section>':'')
 window.mealPet.draw()
}


window.mealTab=key=>{
 if(!['people','home','mine'].includes(key))return
 activeMealTab=key
 const isPeople=key==='people'
 $('petStage').hidden=key!=='home';$('app').hidden=key!=='home';peoplePage.hidden=!isPeople
 minePage.hidden=key!=='mine'
 const head=document.querySelector('#petHead strong')
 if(head)head.textContent=key==='mine'?'我的':key==='people'?'我的伙伴':s?.role?(s.me?.name||'伙伴')+' · 接单':'豚豚带饭'
 if(key==='mine'){myRoom();window.scrollTo(0,0);return}
 if(isPeople){
  if(s?.role&&s.me)group=s.chosen===s.me.id?'accepted':s.refused.includes(s.me.id)?'declined':'ready'
  peoplePage.innerHTML='<div class="flex"><h2>我的伙伴</h2><button class="bare" data-op="toMeal">返回带饭 ›</button></div><div role="tablist" id="mealFilters"></div><input type="search" aria-label="搜索伙伴" placeholder="名字或楼栋" id="mateSearch" maxlength="24"><div id="mateList"></div>'
  $('mateSearch').value=query
  $('mateSearch').oninput=e=>{query=e.target.value;listPeople()}
  listPeople()
 }else updateTarget()
 window.scrollTo(0,0)
}
peoplePage.onclick=e=>{
 const b=e.target.closest('button');if(!b||!s)return
 if(b.dataset.group){group=b.dataset.group;query='';$('mateSearch').value='';listPeople()}
 if(b.dataset.pick&&s.stage<2&&!s.role){selected=b.dataset.pick;changeTab('home')}
}
$('app').addEventListener('change',e=>{if(e.target.id==='seatChoice')seat=+e.target.value})
function form(){
 if(s.caseNote)return '<b>人工复核中 · 积分保持冻结</b>'
 if(s.stage===8)return '<b>争议已处理 · 已退回积分</b>'
 const {stage:k,role,task,proposal,chosen,me,helper,ratings}=s
 if(role){
  if(k<2||!me)return '<h2>待接单</h2>'
  if(k===2){
   if(s.refused.includes(me.id))return '已婉拒'
   return '<h2>小禾想请你带饭</h2>'+fields(task,true)+btn('确认接单并发回约定','offer')+btn('暂时不便','pass',false)
  }
  if(chosen!==me.id)return '其他伙伴已回应'
  if(k===3)return details(proposal)+'待小禾确认'
  if(k===4)return details(task)+btn('我已到达交接点','deliver')
  if(k===5)return details(task)+'已送达 · 待签收'
 }else{
  if(k===0)return '<div class="flex intro"><h2>今天想吃点什么？</h2><button class="bare" data-op="people">我的伙伴</button></div><div class="write"><textarea aria-label="委托" id="line" rows="2" maxlength="220">'+esc(s.example)+'</textarea><div class="flex" id="mealAct"><button class="hot" data-op="parse">整理任务卡 ↗</button></div></div><div class="snacks">'+['热干面','鸡腿饭','水果沙拉','鲜豆浆'].map(food=>'<button data-dish="'+food+'">'+food+'</button>').join('')+'</div>'+routeOptions()
  if(k===1)return '<h2>核对任务卡</h2>'+fields(task)+routeOptions()+btn('同意见面、共享交接点并冻结积分','ask')
  if(k===2)return details(task)+'<h2>'+(s.target?'指定邀请':'第 '+(s.round+1)+' 轮候选')+'</h2>'+s.members.map((r,i)=>'<div><small>伙伴 '+((s.target?s.seat===2:i)?'B':'A')+(s.refused.includes(r.id)?' · 已婉拒':' · 待回复')+'</small>'+person(r)+'<small>'+esc(s.rank.find(x=>x.id===r.id)?.reason)+'</small></div>').join('')+(s.more?btn('换一组','next',false):'')+btn(s.target?'更换伙伴或修改委托':'修改委托','edit',false)
  if(k===3)return '<small>原要求</small>'+details(task)+'<b>'+helper.name+' 的提议</b>'+details(proposal)+btn('同意见面时间、地点及积分','accept')+btn('不同意，返回候选','reject',false)
  if(k===4)return details(task)+helper.name+' · 配送中'
  if(k===5)return details(task)+btn('确认收到餐品','receive')
 }
 return details(task)+Object.entries(ratings).map(([id,r])=>'<div class="stamp">'+(id==='D00'?'小禾':helper.name)+'　'+'★'.repeat(r.stars)+'<br>'+esc(r.note)+'</div>').join('')+(ratings[me.id]?(k===7?'双方已完成评价':'等待对方评价'):'<select aria-label="评分" id="stars">'+[5,4,3,2,1].map(i=>'<option value="'+i+'">'+i+' 星</option>').join('')+'</select><input id="note" maxlength="70" placeholder="评价">'+btn('提交评价','rate'))
}
function render(){
 const labels=['顺路带一份','核对午餐计划','问问谁顺路','核对新约定','午餐在路上','到楼下啦','互相评一评','午餐有着落','争议已处理']
 const who=s.me?s.me.name:s.role===1?'伙伴 A':'伙伴 B'
 const slot=document.querySelector('#petHead strong')
 if(slot)slot.textContent=activeMealTab==='mine'?'我的':activeMealTab==='people'?'我的伙伴':s.role?who+' · 接单':'豚豚带饭'
 $('app').innerHTML='<div class="box stack">'+form()+'</div>'+(s.events.length?'<div class="box"><div class="flex"><b>协商记录</b><button class="tiny" data-op="log">消息 '+s.events.length+'</button></div>'+s.events.filter(e=>e.label).reverse().map(e=>'<div class="bubble"><small>'+new Date(e.at).toTimeString().slice(0,5)+'</small><span>'+esc(e.label)+'</span></div>').join('')+'</div>':'')
 const ask=document.querySelector('#app [data-op=ask]')
 if(ask)ask.dataset.label=ask.textContent
 updateTarget();listPeople();myRoom()
}
async function sync(action){
 if(hold){
  if(!action||hold!=='poll')return
  const id=s?.id,rev=s?.rev
  while(hold==='poll')await new Promise(resolve=>setTimeout(resolve,30))
  if(hold||s?.id!==id||s?.rev!==rev)return
 }
 hold=action?'act':'poll'
 try{
  const data={action,id:s?.id,rev:s?.rev}
  if(action==='parse')data.line=$('line').value
  if(['offer','ask'].includes(action))data.card=readCard()
  if(action==='ask'&&selected){data.target=selected;data.seat=seat}
  if(action==='rate'){data.stars=+$('stars').value;data.note=$('note').value}
  if(!s||action)await window.syncOwner()
  const r=await fetch(action?'/api/act':'/api/state',{method:action?'POST':'GET',headers:{'X-Role':token,'Content-Type':'application/json'},body:action?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5500)})
  if(r.status===401){sessionStorage.removeItem('tunt.seat');location.replace('/room');return}
  const x=await r.json()
  if(!r.ok)throw Error(x.error||'请重新扫码')
  $('link').textContent='已连接'
  if(x.rev!==s?.rev||x.id!==s?.id){
   const keep=s?.stage===x.stage&&s.id===x.id&&s.me?.id===x.me?.id?[...document.querySelectorAll('#app input,#app select')].map(e=>[e.id,e.value]):[]
   if(x.id!==s?.id){group='ready';query='';if($('mateSearch'))$('mateSearch').value=''}
   if(x.id!==s?.id||x.stage===2||x.stage===1&&s?.stage>=2){selected='';seat=1}
   s=x;render();window.syncOwner().catch(()=>{});for(const [id,v] of keep)if($(id))$(id).value=v
  }
 }catch(e){
  if(action){$('error').textContent=e.message;clearTimeout(timer);timer=setTimeout(()=>$('error').textContent='',3000)}
  else $('link').textContent=e.message.includes('入口')?e.message:'连接中断，重试中'
 }finally{hold=false}
}
document.onclick=e=>{
 const dish=e.target.closest('[data-dish]')?.dataset.dish
 if(dish&&$('line')){$('line').value='帮我带一份'+dish+'，送到3号楼南门，12:30前到，跑腿费5积分';return}
 const a=e.target.closest('[data-op]')?.dataset.op
 if(!a)return
 if(!s)return
 if(a==='people'||a==='choose'){
  if(a==='choose'){group='ready';query=''}
  return changeTab('people')
 }
 if(a==='toMeal')return changeTab('home')
 if(a==='unselect'){selected='';return updateTarget()}
 if(a==='publish')return window.openMealSquareDraft(s.stage===0?{line:$('line').value}:readCard())
 if(a==='panel')return $('app').scrollIntoView({block:'start'})
 if(a==='close')return $('dlg').close()
 if(a==='download'){
  const el=document.createElement('a');el.download=s.id+'.json';el.href=URL.createObjectURL(new Blob([JSON.stringify(s.events,null,2)],{type:'application/json'}));el.click();setTimeout(()=>URL.revokeObjectURL(el.href),8000);return
 }
 if(a==='log'){
  $('dlg').innerHTML='<div class="flex"><b>协议记录</b><button data-op="close">关闭</button></div>'+btn('下载 JSON','download')+'<pre>'+esc(JSON.stringify(s.events,null,2))+'</pre>'
  $('dlg').showModal();return
 }
 sync(a)
}
addEventListener('storage',e=>{if(['tunt.privacy','tunt.credit'].includes(e.key))window.syncOwner().catch(()=>{})});sync();setInterval(()=>sync(),1000)

