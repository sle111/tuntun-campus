;(()=>{
'use strict'
window.Spring={}
const glyph={back:'M15 5l-7 7 7 7',go:'M9 5l7 7-7 7',star:'M12 2l3.1 6.5 7 .9-5 5 1.2 7.1L12 18l-6.3 3.5L7 14.4l-5.1-5 7-.9z',time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',send:'M3 4l18 8-18 8 3-8zM6 12h15',people:'M11 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M1 20c0-8 12-8 12 0m2-16c5 0 5 8 0 8m2 3c4 0 5 3 5 5',book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',close:'M5 5l14 14M19 5L5 19',check:'M4 12l5 5L20 6',shield:'M4 5l8-3 8 3v6q0 7-8 11-8-4-8-11zM8 12l3 3 5-6',edit:'M15 5l4 4M4 20l1-5L17 3a3 3 0 0 1 4 4L9 19z',cal:'M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z',arrow:'M4 12h16m-6-6 6 6-6 6',chat:'M4 4h16v13H10l-6 4zM8 9h8m-8 4h5',swap:'M3 8h17l-4-4m5 12H4l4 4',play:'M6 4l13 8-13 8z',pause:'M8 5v14m8-14v14',flower:'M12 1Q14 10 23 12Q14 14 12 23Q10 14 1 12Q10 10 12 1Z'}
const ic=(n,cl='')=>'<svg viewBox="0 0 24 24" class="i '+cl+'" aria-hidden="true"><path d="'+glyph[n]+'"/></svg>'
const s=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const btn=(act,label,c='btn')=>'<button type="button" data-sp="'+act+'" class="'+c+'">'+label+'</button>'
const avatar=(p,size=44,mark=false)=>'<span class="avatar" style="--sz:'+size+'px;--tint:'+colorsA[p.skin]+'"><canvas width="220" height="220" data-sprite="'+p.skin+'"></canvas>'+(mark?'<span class="badge">'+ic('star','s')+'</span>':'')+'</span>'
const heading=(t,r='')=>'<div class="heading"><h2>'+t+'</h2>'+r+'</div>'
const tag=(t,cl='')=>'<span class="tag '+cl+'">'+t+'</span>',starTag=tag(ic('star')+'星标','amber')
const samples=['帮我从东区食堂带一份牛肉面，12:30 前送到 3 号楼南门，给 5 积分。','帮我从南区驿站取快递，12:40 前送到图书馆西门，给 6 积分。','帮我从教材中心取高数教材，14:30 前送到 3 号楼南门，给 5 积分。']
const walking=t=>rank.category(t)==='陪伴'
function route(t){return '<div class="route"><i class="pin from"></i><small>'+(walking(t)?'集合':'取')+'</small><b>'+s(t.pickup)+'</b></div><div class="route"><i class="pin to"></i><small>'+(walking(t)?'终点':'送')+'</small><b>'+s(t.place)+'</b></div>'}
const colorsA=['#f8e6dc','#fbe9eb','#e9e7f6','#e2f0e5','#e5edf5','#faefd8','#efefea','#eef0ee','#f1e8ff']
const stampArt=cl=>'<span aria-hidden="true" class="cut '+cl+'"></span>'
const foodArt=t=>stampArt(walking(t)||/快递|包裹|教材|书|资料|打印/.test(t.food)?'map':'noodle')
function inputCard(){
 return '<section class="ask"><textarea id="springRaw" aria-label="互助需求" maxlength="120" placeholder="想让小满帮你做点什么？">'+s(raw)+'</textarea><div class="between row"><div class="quick">'+['带饭','快递','教材'].map((x,i)=>btn('sample:'+i,stampArt(['rice','map','book'][i])+x,raw===samples[i]?'sel':'')).join('')+'</div>'+btn((connected||window.tuntOnline)?'review':'parse11',(window.tuntOnline?'AI 拆单':connected?'发起互助':'本地拆单')+' '+ic('send','s'),'btn mini')+'</div></section>'
}
function ticket(t,edit=true){
 return '<div class="ticket"><div class="tTop"><div class="row">'+foodArt(t)+'<div class="grow"><small>校园互助单</small><h2>'+s(t.food)+'</h2></div>'+(edit?btn('edit',ic('edit','s')+' 修改','link'):'')+'</div>'+route(t)+'</div><div class="tear"></div><div class="tNums"><div><small>'+CampusTime.label(CampusTime.slot(t).date)+'送达时间</small><b>'+s(t.time)+'<em> 前</em></b></div><div><small>跑腿费</small><b>'+stampArt('coin')+t.fee+'<em> 积分</em></b></div></div></div>'
}
function mini(t){
 return '<button class="micro" data-sp="detail">'+foodArt(t)+'<span class="grow"><span class="row"><b>'+s(t.food)+'</b><span>'+CampusTime.label(CampusTime.slot(t).date)+' '+s(t.time)+' 前</span></span><small>'+s(t.pickup)+' → '+s(t.place)+'</small></span><span class="amt">'+stampArt('coin')+t.fee+' 积分</span>'+go+'</button>'
}

const $=id=>document.getElementById(id),go=ic('go','chev'),read=(k,d)=>{try{return JSON.parse(spSession.getItem('sp.'+k))??d}catch{return d}}
const keep=(k,v)=>spSession.setItem('sp.'+k,JSON.stringify(v))
let api,feedback,raw=read('raw',samples[0]),task=read('task',null),mode=read('mode','normal')==='urgent'?'urgent':'normal',count=0,connected=false,busy=false
const names='小满 桃桃 团团 糖糖 叮叮 泡泡 松饼 豆乳 小月 可可 栗宝 雪梨 星星 圆仔 芝麻 米米 花卷 朵朵 乐乐 阿布 果冻'.split(' ')
const skins=[3,1,0,6,4,2,5,7,8,0,2,1,4,6,8,7,1,0,2,4,5]
const tones=['元气','温柔','理性','幽默','傲娇','松弛']
function own(){try{return JSON.parse(spLocal.getItem('tunt.profile'))||{n:'小满',s:3,i:0}}catch{return {n:'小满',s:3,i:0}}}
const self=()=>api.data()?.me
const by=id=>{
 const p=api.data()?.people.find(p=>p.id===id)||(id?.startsWith('V')?MealSquare.fictional().find(x=>x.id===id):null)||{},idx=Number(id?.slice(1))||0,me=id===self()
 return {...p,id,name:p.name||'伙伴',skin:me?own().s:p.skin??skins[idx%21],pet:me?own().n:names[idx%21]}
}
const creditText=p=>Number.isFinite(p?.helpScore)?p.helpScore+' 分 · '+p.credit.replace(/^信用/,''):'暂无记录'
const markKey=()=> 'tunt.favorites.v2.'+self()
function favorites(){
 try{const list=JSON.parse(spLocal.getItem(markKey()))
 return (Array.isArray(list)?list:self()==='D00'?['D01']:[]).filter(id=>id!==self()&&by(id).style&&!api.prefs().blocked.includes(id))}catch{return []}
}
const starred=id=>favorites().includes(id)
function toggle(id){
 const list=favorites()
 spLocal.setItem(markKey(),JSON.stringify(list.includes(id)?list.filter(x=>x!==id):[id,...list]))
}
const face=(id,size=48)=>avatar(by(id),size,starred(id))
const repaint=()=>{if(typeof paintPets==='function'&&typeof sheet!=='undefined'&&sheet.complete&&sheet.naturalWidth)paintPets()}
const headingBar=(title,to='home',more='')=>'<div class="bar"><div class="title">'+btn(to,ic('back'),'back')+'<h1>'+title+'</h1></div>'+more+'</div>'
const cost=t=>s(t.fee)+' 积分'
const taskData=o=>({created:o.created,timeMode:o.timeMode,food:o.food,pickup:o.pickup||o.canteen||'',place:o.place,fee:o.fee,time:o.time,kind:o.kind||'meal'})
const storeTask=()=>{keep('task',task);keep('mode',mode)}
const to=k=>{if(location.hash==='#'+k) redraw();else location.hash=k}
const wrap=html=>'<div class="spring">'+html+'</div>'
const redo=()=>{if($('springMain'))redraw();else api.show()}
async function agent(payload){
 if(['companion','diary'].includes(payload.kind))payload={...payload,prompt:own().prompt||''}
 const r=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')||''},body:JSON.stringify(payload),signal:AbortSignal.timeout(99000)})
 const d=await r.json()
 if(!r.ok)throw Object.assign(Error(d.error||'Agent 暂未连接'),{status:r.status})
 return d
}
let checkingStatus,statusAt=-Infinity
function status(reuse=false){
 if(checkingStatus)return checkingStatus
 if(reuse&&performance.now()-statusAt<30000)return Promise.resolve(connected)
 checkingStatus=fetch('/api/agent/status',{signal:AbortSignal.timeout(8000)})
  .then(r=>r.json()).then(info=>{connected=!!info.configured;Spring.model=info.model||''})
  .catch(()=>{connected=false})
  .finally(()=>{
   statusAt=performance.now()
   checkingStatus=null
   const label=document.querySelector('#springMain [data-sp="agent"]')
   if(label)label.textContent=connected?(Spring.model||'Agent 已配置'):'Agent 未连接'
  }).then(()=>connected)
 return checkingStatus
}
function nearby(){
 const {orders,declined=[],me}=api.data()
 const list=orders.filter(o=>(!o.seed||o.student)&&(o.talk?.peer===me&&o.talk.ready||o.helper===me&&['accepted','delivered','offered','counter'].includes(o.stage)))
 const score=o=>o.talk?.ready&&!o.talk.yes.includes(me)?0:o.talk?1:2
 const cards=list.sort((a,b)=>score(a)-score(b)||b.created-a.created).map(o=>{
  const t=o.talk,v=t?.terms||o.proposal||o
  const label=t?(t.yes.includes(me)?'已同意，等发单人确认':'已谈妥，等你确认'):({accepted:'已接单',delivered:walking(o)?'已到达，等对方确认':'已送达，等对方签收',offered:'已报价，等发单人确认',counter:'有新报价，等你回应'})[o.stage]
  return '<a class="jobProgress" href="#order-'+s(o.id)+'">'+foodArt(o)+'<span class="grow"><b>'+s(o.food)+(o.student?' · 模拟':'')+'</b><small>'+s(v.time)+' 前 · '+s(v.place)+' · '+cost(v)+'</small><small>'+label+'</small></span><span class="decision">核对</span></a>'
 })
 for(const rec of declined.filter(x=>!x.seed||x.student).slice(0,3)){
  cards.push('<div class="jobProgress declined"><span class="grow">'+s(rec.food)+(rec.student?' · 模拟':'')+'</span><span class="decision">已拒绝</span></div>')
 }
 return cards.join('')||'<div class="jobEmpty">'+(orders.some(o=>(!o.seed||o.student)&&o.talk?.peer===me)?'豚豚正在协商，谈好后会把方案放在这里。':'还没有谈好的单。去找互助，让豚豚从公开请求里找一单。')+'</div>'
}
function starRow(){
 const people=favorites().map(by),p=people[0]
 const hist=p&&api.data().orders.filter(o=>o.owner===self()&&o.helper===p.id&&o.stage==='done')
 return '<button class="favline" data-sp="stars">'+(p?face(p.id,55):stampArt('medal'))+'<span class="grow"><span class="row"><b>'+(p?s(p.name)+(people.length>1?' 等 '+people.length+' 人':''):'添加星标伙伴')+'</b>'+(p?tag('优先询问','amber'):'')+'</span><span class="sub">'+(!p?'下次先问你选中的伙伴':people.length>1?s(people.map(x=>x.name).join('、')):hist.length?'上次帮忙带了'+s(hist.at(-1).food):s(p.pet)+' · 信用 '+s(creditText(by(p.id)))+'')+'</span></span>'+(p?'<span class="times">'+(p.online?'在线':'暂时离线')+'</span>':'')+go+'</button>'
}
function dashboard(selected){
 const me=by(self()),data=api.data(),all=data.people.filter(p=>p.id!==me.id),now=data.orders.find(o=>!['done','cancelled'].includes(o.stage)&&o.owner===me.id)
 return '<section class="sky"><div class="scenery"></div><div class="wash"></div><div class="bar"><div class="title">'+stampArt('logo')+'<h1>豚豚校园</h1></div><a href="#points" class="balance">'+stampArt('coin')+data.balance+' 积分</a></div>'+
 '<button id="pet" type="button" aria-label="摸摸伙伴">'+portrait(selected,0,'large')+'</button><div class="salute"><h2>你好呀，'+s(me.name)+'</h2><p id="greet" aria-live="polite" aria-atomic="true">今天想托我办什么？</p><span class="swoop"><svg width="133" height="12"><path d="M3 9Q40 0 107 6T124 7" fill="none" stroke="#f6bd63" stroke-linecap="round" stroke-width="3"/></svg></span></div></section>'+
 inputCard()+ruleLink11()+(now?'<a class="running between row" href="#order-'+s(now.id)+'"><b>'+s(now.food)+'</b>查看进度 '+go+'</a>':'')+
 '<section class="friends">'+heading('<span class="miniStar">'+ic('star')+'</span>星标伙伴',btn('stars','管理 '+go,'link'))+starRow()+'</section>'+
 '<div class="tiles">'+btn('people','<span><b>我的伙伴</b><small>'+all.length+' 位同学 '+go+'</small></span><span class="duet">'+avatar(by('D05'),42)+avatar(by('D01'),42)+'</span>','tile people')+btn('diary','<span><b>豚豚日记</b><small>'+count+' 篇记录 '+go+'</small></span>'+stampArt('book'),'tile diary')+'</div>'+
 heading('找单进度',btn('square','找互助 '+go,'link'))+nearby()
}

function lab(){
 const field=(name,label,type='text')=>'<label>'+label+'<input name="'+name+'" required maxlength="38" type="'+type+'" '+(name==='fee'?'min="0" max="50" step="1"':'')+'></label>'
 return headingBar('十单现场派单','home')+
 '<div id="live15" aria-live="polite"></div>'+
 '<details class="labResult"><summary>20 位虚拟同学如何接单？</summary><p>先排除时间冲突、时段不符、积分不足和已屏蔽的同学。交接相差不足 15 分钟不能兼接，正在回应的同学暂不打扰。同场同类求助的时间、地点和积分都相同时，不重复询问已因意愿不足而婉拒的同学。距离占 35%，空闲占 25%，意愿和信用各占 20%。同分先看信用，再按编号。每轮最多问 3 人，全拒才换人。</p><p>这里只匹配接单意向，不扣款，也不替真人同意见面。</p></details>'+
 '<form id="rankForm" class="editSlip">'+
 (window.tuntOnline?'<details><summary>用在线模型整理一句话</summary><textarea id="parse15" maxlength="120" placeholder="只填虚构需求和校园公共地点"></textarea><button type="button" id="extract15" class="link">AI 提取，核对后再发</button></details>':'')+
 field('food','现场求助')+field('place','校园公共地点')+'<div class="row">'+field('time','交接时间','time')+field('fee','虚拟积分','number')+'</div>'+
 '<button type="submit" id="send15" class="btn full" disabled>正在读取场次</button></form>'+
 '<p id="err15" role="alert"></p><div id="list15"></div>'
}
function attach15(form){
 const submit=form.querySelector('#send15'),err=$('err15'),live=$('live15'),list=$('list15')
 let report,seq=0,rid='',lastBody='',busy=false
 const clock=t=>new Date(t).toLocaleTimeString('zh-CN',{hour12:false})
 const response=e=>{
  const status=e.reply==='邀请已关闭'?'已关闭':e.reply
  const state=e.reply==='接单'?'accepted':e.reply==='婉拒'?'declined':'pending'
  return '<div class="pick15"><div><b>'+s(e.name)+'</b><span class="answer15 '+state+'">'+s(status)+'</span></div>'+
   '<p>'+s(e.reason)+'</p>'+(e.reply==='婉拒'?'<small>'+s(e.detail)+'</small>':'')+'</div>'
 }
 const roundHTML=r=>{
  const skip=[r.conflicts?'已避开 '+r.conflicts+' 人的时间冲突':'',r.pendingCount?r.pendingCount+' 人正在回应其他单':'',r.declined?'同条件已婉拒 '+r.declined+' 人':''].filter(Boolean)
  return '<section class="turn15"><h3>第 '+r.number+' 轮 · 询问 '+r.invites.length+' 人</h3>'+
   (r.why?'<p class="why15">'+s(r.why)+'</p>':'')+
   r.invites.map(response).join('')+(skip.length?'<small>'+skip.join(' · ')+'</small>':'')+'</section>'
 }
 const orderHTML=(o,i)=>{
  const chosen=o.rounds.flatMap(r=>r.invites).find(e=>e.student===o.helper)
  const result=chosen?chosen.name+'接单':o.status
  const excluded=Object.entries(o.excluded).map(([k,v])=>s(k)+' '+v+' 人').join('、')
  return '<details class="labResult" data-id="'+s(o.id)+'"><summary>第 '+(i+1)+' 条 · '+s(o.task.food)+'　'+s(result)+' · '+o.rounds.length+' 轮</summary>'+
   '<p class="task15">'+s(o.task.time)+' · '+s(o.task.place)+' · '+o.task.fee+' 积分</p>'+
   o.rounds.map(roundHTML).join('')+
   (!o.rounds.length&&excluded?'<p>'+excluded+'</p>':'')+
   '<details class="trace15"><summary>查看筛选和询问记录</summary><p>'+s(o.id)+' · '+clock(o.created)+(o.closed?' · 用时 '+((o.closed-o.created)/1000).toFixed(2)+' 秒':'')+'</p>'+
   '<p>首轮可询问 '+o.eligible+' / 20'+(excluded?' · '+excluded:'')+'</p>'+
   o.rounds.map(r=>'<p>第 '+r.number+' 轮 · '+clock(r.at)+'</p>'+r.invites.map(e=>'<p>'+s(e.student)+' '+s(e.name)+' · '+s(e.detail||'待回应')+(e.at?' · '+clock(e.at):'')+'</p>').join('')).join('')+'</details></details>'
 }
 function draw(v){
  const x=v.stats
  const newItem=report?.orders.at(-1)?.id!==v.orders.at(-1)?.id
  const expanded=new Set([...list.querySelectorAll('.labResult[open]')].map(e=>e.dataset.id))
  const traces=new Set([...list.querySelectorAll('.trace15[open]')].map(e=>e.parentElement.dataset.id))
  report=v
  live.innerHTML='<div class="labScore"><p>'+(v.batch?'场次 '+s(v.batch):'尚未发单')+'　·　'+(x.finished?x.pass?'本场达标':'本场未达标':'现场逐条发布')+'</p><div class="between row">'+
   [['已发',x.count+' / 10'],['已接',x.accepted],['平均轮次',x.average==null?'—':Number(x.average.toFixed(2))],['单轮最多',x.max+' 人']].map(([k,val])=>'<div><small>'+k+'</small><strong>'+val+'</strong></div>').join('')+'</div></div>'+
   '<p class="sub">有未接单时不计算均值。10 条全接、平均 ≤ 3 轮且每轮 ≤ 3 人才达标。</p>'
  submit.disabled=busy||x.count===10&&!x.finished
  submit.textContent=x.finished?'保留本场，新开一场并发第 1 条':x.count===10?'等待本场回应':'确认并发布第 '+(x.count+1)+' 条求助'
  list.innerHTML=v.orders.map(orderHTML).reverse().join('')
  for(const el of list.children){
   el.open=expanded.has(el.dataset.id)||(newItem&&el===list.firstElementChild)
   if(traces.has(el.dataset.id))el.querySelector('.trace15').open=true
  }
 }
 async function update(payload){
  const tick=++seq
  const v=await api.request({op:'dispatch15',...payload})
  if(tick!==seq||!form.isConnected)return
  err.textContent=''
  draw(v)
  if(v.orders.some(o=>!o.closed))setTimeout(()=>{if(form.isConnected&&tick===seq&&!busy)update({action:'read'}).catch(show)},450)
 }
 function show(e){err.textContent=e.message+'。可刷新页面核对场次。'}
 const parse=form.querySelector('#extract15')
 if(parse)parse.onclick=async()=>{
  const text=$('parse15').value.trim()
  if(!text)return
  parse.disabled=true;submit.disabled=true
  try{
   const {task}=await agent({kind:'parse',text})
   for(const k of ['food','place','time','fee'])form.elements[k].value=task[k]??''
   err.textContent='请核对提取的地点、时间和积分。'
  }catch(e){show(e)}finally{parse.disabled=false;submit.disabled=!report||busy}
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(!report||busy||parse?.disabled)return
  if(report.stats.finished&&!confirm('上一场将保留在管理端，确定另开一场？'))return
  const task=Object.fromEntries(new FormData(form));task.fee=Number(task.fee)
  const body=JSON.stringify(task)
  if(body!==lastBody||!rid)rid=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
  lastBody=body;busy=true;submit.disabled=true
  try{
   await update({action:'publish',task,rid,confirmed:true,batch:report.batch,newBatch:report.stats.finished})
   form.reset();rid='';form.elements.food.focus()
  }catch(e){show(e)}finally{busy=false;submit.disabled=report.stats.count===10&&!report.stats.finished}
 }
 update({action:'read'}).catch(show)
}

function timeoutLab(){
 const db=MealSquare.create(),key='9'.repeat(32)
 const original=MealSquare.run(db,key,{op:'list'})
 const order=MealSquare.run(db,key,{op:'publish',food:'食堂午餐',canteen:'东区食堂',place:'图书馆',time:'12:40',fee:5,kind:'meal',building:true,agree:true})
 db.orders.find(o=>o.id===order.createdId).created-=1000*60*16
 const again=MealSquare.run(db,key,{op:'list'})
 const result=MealSquare.audit(db)
 openDialog('超时退款 · 独立沙盒','<div class="labScore">时间推进 16 分钟 · '+(result.ok&&again.balance===original.balance&&again.held===0?'对账一致':'需核对')+'</div>'+[['发布前',original],['已冻结',order],['无人接单 · 超时',again]].map(([name,d])=>'<div class="person"><b>'+name+'</b><span class="grow">可用 '+d.balance+'</span>冻结 '+d.held+'</div>').join('')+again.ledger.map(e=>'<p class="sub">'+e.type+' · '+e.amount+' 积分</p>').join(''))
}


function board(){
 const list=api.data().people.filter(x=>x.id!==self()&&!api.prefs().blocked.includes(x.id)).sort((a,b)=>Number(starred(b.id))-Number(starred(a.id))||Number(b.online)-Number(a.online))
 return headingBar('星标伙伴',read('last','home'))+list.map(p=>'<button class="person starFriend" data-sp="fav:'+p.id+'">'+face(p.id,47)+'<span class="grow"><b>'+s(p.name)+'</b><small>'+s(by(p.id).pet)+' · 信用 '+s(creditText(by(p.id)))+''+'</small></span><span class="'+(starred(p.id)?'miniStar':'soft')+'">'+ic('star')+'</span></button>').join('')
}
function urgencyOf(text){
 return /不急|不用急|不着急|不赶|不紧急|不加急|不需要加急/.test(text)?'normal':/急需|加急|着急|紧急|赶时间|马上|立刻|尽快|急单/.test(text)?'urgent':'normal'
}
function modes(){
 return '<div id="spMode" class="dispatchChoice" role="group" aria-label="紧急程度">'+[['normal','普通','先问附近，再进广场'],['urgent','急需','立即派单，分轮扩圈']].map(([key,title,hint])=>'<button type="button" data-sp="priority:'+key+'" aria-description="'+hint+'" aria-pressed="'+(mode===key)+'"><b>'+title+'</b></button>').join('')+'</div>'
}
function meetDialog(id,editing=false){
 const data=api.data()||{people:[]},r=data.appointments?.find(x=>x.id===+id)
 if(id&&!r)return api.notify('邀约已更新')
 const peers=data.people.filter(p=>p.id!==self()&&p.online&&!api.prefs().blocked.includes(p.id))
 const when=new Date((r?.when||Math.ceil((Date.now()+600000)/300000)*300000)+8*3600000).toISOString().slice(0,16)
 const select=(key,label,opts,def)=>'<label>'+label+'<select id="meet_'+key+'">'+opts.map(([v,n])=>'<option value="'+s(v)+'" '+(def===v?'selected':'')+'>'+s(n)+'</option>').join('')+'</select></label>'
 const act=(op,name,c='btn')=>btn('meetAct:'+op+':'+(id||0)+':'+(r?.rev||0),name,c)
 if(!r||editing){
  if(!r)return Diary16.form(peers,when)
  const opts=a=>a.map(x=>[x,x])
  openDialog(r?'改约':'约同学','<div class="prefsTalk meetForm">'+
    (r?'':select('peer','在线伙伴',peers.map(p=>[p.id,p.name]))+
    select('task','一起做什么',opts(['一起自习','互练英语口语','羽毛球','校园散步','一起吃饭','社团排练'])))+
    '<label>开始时间（北京时间）<input type="datetime-local" id="meet_when" required value="'+when+'"></label>'+
    '<div class="talkGrid">'+select('where','见面地点',opts(['图书馆','外语楼','体育馆','操场','一食堂','学生活动中心','教学楼','校园超市','南门广场','湖边茶室']),r?.where)+select('len','时长',[15,30,60,90].map(x=>[x,x+' 分钟']),r?.len||30)+'</div>'+
    act(r?'change':'new',r?'发出改约':'让豚豚去邀请','btn full')+'</div>')
  return
 }
 const k=r.me,wait=r.state==='wait',plan=r.state==='yes'
 const who=i=>i<0?'日程':i===k?own().n:r.pets[i].n+'的豚豚'
 const ready=Date.now()>=r.when
 openDialog((r.incoming?'虚拟同学 · ':'')+r.task,'<div class="meetForm"><b>'+when.replace('T',' ')+' · '+r.len+' 分钟 · '+s(r.where)+'</b>'+
 r.log.map(e=>'<div class="meetNote '+(e.by===k?'mine':'')+'"><small>'+s(who(e.by))+(e.agent?' · AI 原话':'')+'</small><div>'+s(e.text)+'</div></div>').join('')+
 (wait?'<small>请在 '+new Date(r.until+28800000).toISOString().slice(11,16)+' 前确认</small><div class="row">'+(r.votes[k]?act('withdraw','撤回','light'):act('decline','婉拒','light'))+(r.incoming?'':btn('meetEdit:'+id,'改约','light'))+(r.votes[k]?'<b>等对方确认</b>':act('confirm','同意'))+'</div>':
 plan?'<div class="row">'+act('cancel','取消约定','light')+(ready?act('done','标记完成'):r.incoming?'':btn('meetEdit:'+id,'改约'))+'</div>':'')+'</div>')
 const dialog=$('springPop');dialog.dataset.invite=String(r.id);dialog.dataset.revision=String(r.rev);dialog.dataset.lines=String(r.log.length);dialog.dataset.ready=String(ready);const list=dialog.querySelector('.spList');if(list)list.scrollTop=list.scrollHeight
}
async function meetAct(button){
 const [,op,id,rev]=button.dataset.sp.split(':')
 const item={op,id:+id,rev:+rev}
 if(op==='new'||op==='change'){
   const val=key=>$('meet_'+key)?.value
   if(!$('meet_when').reportValidity())return
   Object.assign(item,{task:val('task'),peer:val('peer'),when:Date.parse(val('when')+':00+08:00'),where:val('where'),len:+val('len')})
 }
 button.disabled=true
 try{
  const data=await api.request({op:'list',appointment:item})
  api.setState(data);$('springPop')?.close();$('springPop')?.remove()
  if(op==='done')location.hash='diary'
  else if(op==='new'||op==='change')meetDialog(String(+id||data.appointments[0].id))
  else api.notify(op==='confirm'?'已确认邀约':'已更新邀约')
 }catch(e){
  button.disabled=false
  const box=button.closest('.meetForm')
  if(!box)return
  let message=box.querySelector('output')
  if(!message){message=document.createElement('output');box.append(message)}
  message.textContent=e.message;message.scrollIntoView({block:'nearest'})
 }
}



function rules11(){
 let p={}
 try{p=JSON.parse(spLocal.getItem('tunt.talk11'))||{}}catch{}
 return {extra:3,late:20,move:false,priority:'省积分',strategy:'顺路',target:7,delay:0,gate:'东门',...p}
}
function ruleLink11(){
 return btn('talkPrefs',ic('chat','s')+'协商偏好<span>'+s(tones[own().i])+'型 '+go+'</span>','talkLink')
}
function prefs11(){
 const p=rules11(),who=by(self())
 const select=(key,title,arr,value,unit='')=>'<label>'+title+'<select id="tp_'+key+'">'+arr.map(x=>'<option '+(value===x?'selected':'')+' value="'+s(x)+'">'+s(x)+unit+'</option>').join('')+'</select></label>'
 const num=(key,title,value)=>'<label>'+title+'<input id="tp_'+key+'" type="number" inputmode="numeric" min="0" max="50" step="1" required value="'+s(value)+'"></label>'
 const mins=[0,5,10,15,20,25,30,40,45,60]
 openDialog('协商偏好','<div class="prefsTalk"><div class="row">'+avatar(who,55)+select('tone',s(who.pet)+'的说话风格',tones,tones[own().i])+'</div>'+
 '<h3>我请人带饭</h3><div class="talkGrid">'+num('extra','最多加几积分',p.extra)+select('late','最多可晚',mins,p.late,' 分钟')+
 select('priority','优先考虑',['省积分','准时'],p.priority)+select('move','交接地点',['不换地点','同楼可换门'],p.move?'同楼可换门':'不换地点')+'</div>'+
 '<h3>我帮人带饭</h3><div class="talkGrid">'+num('target','期望积分',p.target)+select('delay','至少需顺延',mins,p.delay,' 分钟')+
 select('strategy','优先考虑',['顺路','收益'],p.strategy)+select('gate','偏好交接点',['原地点','东门','南门','西门','北门'],p.gate)+'</div>'+
 '<p class="sub">最低 '+s(who.min??0)+' 积分 · 沿用接单时段和课表</p>'+btn('save11','保存偏好','btn full')+'</div>')
}
async function save11(){
 const val=k=>$('tp_'+k).value
 for(const i of document.querySelectorAll('.prefsTalk input'))if(!i.reportValidity())return
 const p={extra:+val('extra'),late:+val('late'),priority:val('priority'),move:val('move')==='同楼可换门',
 target:+val('target'),delay:+val('delay'),strategy:val('strategy'),gate:val('gate')}
 const v={...own(),i:tones.indexOf(val('tone'))}
 spLocal.setItem('tunt.talk11',JSON.stringify(p))
 spLocal.setItem('tunt.profile',JSON.stringify(v))
 api.setState(await api.request({op:'list'}))
 $('springPop')?.close()
 if(['home','spring-review'].includes(document.body.dataset.page))redraw()
 api.notify('已保存协商偏好')
}
function summary11(){
 const p=rules11()
 return '<div class="terms11">'+ruleLink11()+'<div>最多 '+Math.min(50,task.fee+p.extra)+' 积分 · 可晚 '+p.late+' 分钟 · '+(p.move?'同楼可换门':'不换地点')+'</div></div>'
}
function card11(o){
 const t=o.talk,m=self(),owner=o.owner===m,mine=t.yes.includes(m)
 if(window.tuntOnline&&!t.live)return '<div class="talkCard"><b>当前预览服务版本过旧</b><p>请更新服务并刷新页面，核对双方回复后再确认。</p></div>'
 const action=(choice,label,c)=>btn('vote11:'+choice+':'+t.key+':'+o.id,label,c)
 const canNext=owner&&!o.target&&(o.auto||t.fromFind)
 const next=canNext?action('next','不选'+s(by(t.peer).name),'light'):!owner?action('no','拒绝','light'):''
 const more=t.ready&&t.canContinue&&!mine?action('again','继续谈','link moreTalk11'):''
 const status=!t.ready?'协商中':mine?(owner?'已同意，等接单人确认':'已同意，等发单人确认'):t.virtual?'虚拟同学 · 待确认':o.student?'虚拟同学已同意，等你确认':o.seed?'示例单 · 等你确认':t.yes.length?'对方已同意':'待双方确认'
 const head='<div class="row between"><b>'+status+'</b><div class="row">'+more+(owner?action('no','撤回委托','link'):'')+'</div></div>'
 if(!t.ready)return '<div class="talkCard">'+head+'<div class="row between">'+next+'</div></div>'
 const v=t.terms
 const item=(label,key,unit)=>'<div><small>'+label+'</small><strong>'+s(v[key])+unit+'</strong>'+(o[key]!==v[key]?'<del>'+s(o[key])+unit+'</del>':'')+'</div>'
 const first=o.events.find(e=>e.type==='BID'&&e.from===t.peer&&e.payload?.key===t.key)?.payload
 const recap=first&&(first.fee!==o.fee||v.fee!==o.fee)?'<p class="sub">原单 '+o.fee+' 积分 · 接单方报价 '+first.fee+' · 拟定 '+v.fee+' 积分</p>':''
 return '<div class="talkCard">'+head+recap+'<div class="quote11">'+item('跑腿费','fee',' 积分')+item(CampusTime.label(CampusTime.slot({...o,time:v.time}).date)+(walking(o)?'到达':'送达'),'time',' 前')+item(walking(o)?'终点':'交接点','place','')+'</div>'+
 '<div class="row dealBtns">'+next+(mine?'<b class="status">已核对</b>':action('yes',o.student?'确认接单':o.seed?'确认接示例单':owner?(t.virtual?'选'+s(by(t.peer).name)+' · 模拟':'选'+s(by(t.peer).name)):'同意接单','btn'))+'</div></div>'
}


function review(){
 const data=api.data(),me=by(self()),active=data.people.filter(p=>p.id!==me.id&&p.online&&!api.prefs().blocked.includes(p.id))
 const preferred=active.filter(p=>starred(p.id))
 const first=preferred.length?by(preferred[0].id):null
 const urgent=mode==='urgent'
 const title=urgent?'急需 · 立即派单':'普通 · 附近优先'
 return headingBar('核对互助单','post',tag('虚拟积分'))+
 (read('parsed11','')?'<div class="request11"><b>我的需求</b><small>'+s(window.tuntOnline&&read('source11','')?' · AI 拆单 '+read('source11',''):'')+'</small><p>'+s(read('parsed11',''))+'</p></div>':'')+'<div class="slip">'+ticket(task)+
 '<div class="pair"><div class="toggle"><strong class="row"><span class="miniStar">'+ic('star')+'</span>'+title+'</strong>'+btn('stars','管理星标','link')+'</div>'+
 '<div class="pairBody"><span class="pairArt">'+avatar(me,51)+'<span class="pathDot"><i></i></span>'+(first?face(first.id,51):stampArt('map'))+'</span><div class="grow"><b>'+s(me.pet)+(first?'和'+s(first.pet):' · '+active.length+' 位在线')+'</b></div></div>'+modes()+'</div></div>'+
 summary11()+'<div class="authBox"><label class="auth"><input type="checkbox" id="spAuth"><span>同意分享取送地点，双方确认后接单。先冻结 <b>'+cost(task)+'</b></span></label>'+
 btn('send',(urgent?'立即派单':'先问附近同学')+' '+ic('send'),'btn full').replace('<button','<button disabled')+'</div>'
}
function form(){
 const t=task||{kind:'meal',time:''}
 const field=(key,name,n,type='text')=>key==='pickup'&&t.kind==='meal'?'<label>食堂<select required name="pickup"><option value="" disabled '+(!t.pickup?'selected':'')+'>请选择食堂</option>'+['东区食堂','西区食堂','一食堂','二食堂','三食堂'].map(n=>'<option '+(t.pickup===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'<label>'+name+'<input required name="'+key+'"  maxlength="'+n+'" type="'+type+'" '+(key==='fee'?'min="0" max="50" step="1"':'')+' value="'+s(t[key]??'')+'"></label>'
 return headingBar('填写互助单',task?'spring-review':'post')+'<form class="editSlip" id="spEdit"><label>类型<select name="kind"><option value="meal">带饭</option><option value="errand" '+(t.kind==='errand'?'selected':'')+'>快递、教材及其他物品</option></select></label>'+field('food','需要什么',80)+field('pickup','取件点或食堂',48)+field('place','公共交接地点',48)+'<div class="row">'+field('time','送达时间',5,'time')+field('fee','跑腿积分',2,'number')+'</div><button class="btn full">核对互助单</button></form>'
}
function post(){
 return headingBar('发起互助','home',btn('agent',connected?s(Spring.model||'Agent 已配置'):checkingStatus?'正在检查连接…':'Agent 未连接','link'))+
 '<div class="postArt">'+avatar(by(self()),88)+'<h2>'+s(by(self()).pet)+'在听</h2></div>'+inputCard()+
 '<div class="between row postTools">'+btn('manual','手动填写','link')+btn('stars','星标伙伴 '+go,'link')+'</div>'+
 (task?btn('draft','继续核对上次的互助单 '+go,'light full'):'')
}
function redraw(){
 const box=$('springMain')
 if(!box||!api.data())return
 const k=document.body.dataset.page
 const selected=k==='home'?own():null
 const page=k==='home'?dashboard(selected):k==='spring-lab'?lab():k==='spring-stars'?board():k==='spring-edit'?form():k==='spring-review'&&task?review():post()
 box.innerHTML=page
 if(selected)feedback?.attach($('pet'),$('greet'),selected)
 if($('rankForm'))attach15($('rankForm'))
 const c=$('spEdit')
 if(c)c.onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(c));for(const k in v)v[k]=v[k].trim();v.fee=Number(v.fee);check(v);task=v;storeTask();to('spring-review')}catch(e){api.notify(e.message)}}
 repaint()
}
Spring.page=async(box,k,contact,n)=>{
 count=n;feedback=contact
 box.innerHTML='<div class="spring" id="springMain"></div>'
 spSession.removeItem('campus.invitee');spSession.removeItem('campus.inviteTime')
 if(k==='home'||k==='post')keep('last',k)
 const current=$('springMain')
 // 先用内存中的当前席位绘制，状态检查不阻塞切页，后台同步不重建正在编辑的表单。
 if(api.data())redraw()
 else current.innerHTML='<p class="sub" data-loading>正在连接校园…</p>'
 void status(true)
 await api.refreshPage()
 if(!current.isConnected||!current.querySelector('[data-loading]'))return
 if(api.data())redraw()
 else current.innerHTML='<p>校园暂时无法连接</p>'+btn('reload','重试')
}
function check(t){
 if(!['meal','errand'].includes(t.kind))throw Error('请选择类型')
 if(!t.pickup?.trim())throw Error('请填写取件点或食堂')
 if(t.kind==='meal'&&!['东区食堂','西区食堂','一食堂','二食堂','三食堂'].includes(t.pickup))throw Error('请选择东区食堂、西区食堂或一至三食堂')
 api.invalid({...t,canteen:t.kind==='meal'?t.pickup:''})
}
async function submit(){
 if(!$('spAuth')?.checked)throw Error('请先确认这次授权')
 check(task)
 const {building,blocked,limit}=api.prefs()
 const payload={...task,target:'',urgency:mode,auto:true,building,limit,blocked,agree:true,stars:favorites(),dorm:api.decodeDorm(task.place),canteen:task.kind==='meal'?task.pickup:'',timeMode:'demo'}
 const result=await api.request({op:'publish',...payload,requestId:api.draftId(payload)})
 api.clearDraftId();keep('parsed11','');api.setState(result);task=null;raw=samples[0];keep('raw',raw);mode='normal';storeTask()
 to('order-'+result.createdId)
}


const speakTypes=['BID','DRAFT','INVITE','OFFER','COUNTER','DECLINE','AGREED','ARRIVED','RECEIVED']
function fact(e){
 const p=e.payload||{}
 const action={BID:'提出方案',DRAFT:'协商草案',REVISE:'重新协商',CONSENT:'本人确认',INVITE:'发起邀请',OFFER:'对方提出约定',DECLINE:'婉拒',COUNTER:'主人提出改约',AGREED:'已确认',ARRIVED:'送达',RECEIVED:'已签收放款',ROUND:'第'+p.round+'轮'}[e.type]
 return [action,p.time,p.place,p.fee!=null?p.fee+'积分':''].filter(Boolean).join(' ')
}
const latest=new Map(), jobs=new Map(), speechErrors=new Map()
function agentSpeech(o,events){
 if((o.seed&&!o.talk?.pending)||o.simulated||!events.length)return
 const last=events.at(-1)
 if(!speakTypes.includes(last.type)||last.agentText||o.talk&&o.talk.pending!==last.id)return
 const key=last.id
 if(latest.has(key)){if(!latest.get(key))fillSpeech(key);return}
 if(jobs.has(key))return
 
 
 const target=document.querySelector('[data-turn="'+CSS.escape(key)+'"]')
 const autonomous=o.talk?.pending===key
 if(!target&&!autonomous)return
 jobs.set(key,true)
 void (async()=>{
 try{
 if(!await status()){if(window.tuntOnline)throw Error('模型未连接');return}
 if(target){target.classList.add('writing');target.querySelector('small').textContent='AI 排队或生成中…'}
 const res=await fetch('/api/turn',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')},body:JSON.stringify({id:o.id,event:key}),signal:AbortSignal.timeout(99000)})
 const d=await res.json()
 if(!res.ok)throw Error(d.error||'模型连接失败')
 for(const [k,text] of Object.entries(d.turns)){latest.set(k,text);speechErrors.delete(k);fillSpeech(k)}
 if(autonomous&&!d.turns[key])throw Error('方案已更新，请刷新')
 if(autonomous)void api.refresh()
 }catch(e){
   const fresh=api.data()?.orders?.find(x=>x.id===o.id)
   const stored=fresh?.events.find(x=>x.id===key)?.agentText
   if(stored){latest.set(key,stored);speechErrors.delete(key)}
   else if(!latest.get(key)&&(!autonomous||fresh?.talk?.pending===key||fresh?.options?.some(t=>t.pending===key))){
     speechErrors.set(key,e.name==='TimeoutError'?'模型排队超时':e.message)
     latest.set(key,null)
   }
 }
 finally{
 jobs.delete(key)
 if(latest.has(key))fillSpeech(key)
 if(autonomous&&speechErrors.has(key)&&api.data()?.orders?.some(x=>x.id===o.id&&x.talk?.pending===key)){api.notify('协商暂时中断，请打开协商室重试');window.Campus?.redrawTalk?.()}
 }
 })()
}
Spring.driveTalk=o=>{
 if(document.hidden||!window.tuntOnline)return
 for(const t of o.options||[o.talk]){
   if(!t?.pending)continue
   const event=o.events.find(e=>e.id===t.pending)
   if(event&&!event.agentText)agentSpeech({...o,talk:t},[event])
 }
}
Spring.talkFailed=id=>speechErrors.has(id)
function messageLine(text){
 const i=text.lastIndexOf('〔')
 if(i<0||!text.endsWith('〕'))return s(text)
 return s(text.slice(0,i).trim())+'<strong class="offerLine">'+s(text.slice(i+1,-1))+'</strong>'
}
function fillSpeech(key){
 const target=document.querySelector('[data-turn="'+CSS.escape(key)+'"]')
 if(!target)return
 target.classList.remove('writing')
 const value=latest.get(key)
 if(value){target.querySelector('[data-sp=retryAgent]')?.remove();target.querySelector('.bubble').innerHTML=messageLine(value);target.querySelector('small').textContent='AI 回复 · '+by(target.dataset.from).name}
 else {
 const pending=current?.o.talk?.pending===key
 if(!pending){
   const event=current?.o.events.find(e=>e.id===key)
   if(!event)return
   target.querySelector('.bubble').innerHTML=messageLine(event.agentText||event.label)
   target.querySelector('small').textContent=event.agentText?'AI 回复':'订单记录 · AI 补充说明未生成'
   target.querySelector('[data-sp=retryAgent]')?.remove()
   return
 }
 const error=speechErrors.get(key)||'Agent 未回复'
 target.querySelector('.bubble').textContent=error.includes('核对')?'这句回复没通过核对，请重试。':'暂未收到回复，请重试。'
 target.querySelector('small').textContent=error.includes('核对')?'协商暂停 · 未接单':'协商暂停 · '+error
 if(!target.querySelector('[data-sp=retryAgent]'))target.querySelector('.text').insertAdjacentHTML('beforeend',btn('retryAgent','重试 Agent','link'))}
}
function eventHTML(o,e){
 const peer=by(o.student&&e.from===o.owner?o.student:e.from),me=peer.id===self(),p=e.payload||{}
 if(e.type==='SCREEN')return '<div class="section">在线伙伴 '+p.realTotal+' 人，'+p.realFit+' 人通过预筛</div>'
 if(e.type==='ROUND'&&p.scope)return '<div class="section">'+s(e.label)+'</div><details open class="rankHint"><summary>为什么选这几位</summary>'+p.ranked.map((x,i)=>'<p><b>'+(i+1)+' · '+s(by(x.id).name)+'</b>　'+s(x.reason.replace(/信用[^·]+$/,'信用 '+creditText(by(x.id))))+'</p>').join('')+'</details>'
 if(e.type==='INVITE'&&o.urgency)return '<div class="section">'+s(o.owner===self()?e.label:o.ownerName+'的豚豚发来'+(o.urgency==='urgent'?'急需':'附近')+'邀请')+' · 协议 '+s(e.version)+'</div>'
 if(e.type==='ROUND')return '<div class="section">'+(p.ids?.some(starred)?'<span class="rTitle">'+ic('star','s')+'星标优先</span>':'第 '+p.round+' 轮')+' · '+s(p.ids?.map(id=>by(id).name).join('、')||'寻找伙伴')+'</div>'+(p.ranked?.length?'<details class="rankHint"><summary>为什么先问他们</summary>'+p.ranked.map(x=>'<p><b>'+s(by(x.id).name)+'</b>　'+s(x.reason)+' · 信用 '+s(creditText(by(x.id)))+'</p>').join('')+'</details>':'')
 if(!speakTypes.includes(e.type))return '<div class="section">'+s(e.label)+'</div>'
 if(e.agentText){latest.set(e.id,e.agentText);speechErrors.delete(e.id)}
 const value=latest.get(e.id)
 const phase=e.type==='DRAFT'?'拟定方案':e.type==='BID'?(e.from===o.owner?'发单方回应':'接单方报价'):''
 const waiting=o.talk?.pending===e.id&&!value
 const nickname=o.seed&&e.from===o.owner?o.ownerName+'的豚豚':peer.virtual?peer.name+'的豚豚':peer.pet
 return '<div class="speech '+(me?'own':'other')+'" data-turn="'+s(e.id)+'" data-from="'+s(e.from)+'">'+face(peer.id,47)+'<div class="text"><div class="name"><b>'+s(nickname)+'</b><small>'+(phase?phase+' · ':'')+(value?'AI 回复':waiting?'正在商量':window.tuntOnline?'订单事件':'排练')+(!phase?' · '+s(peer.name):'')+'</small></div><div class="bubble">'+messageLine(value||(waiting?'正在回复…':e.label))+'</div></div></div>'
}
function missedDeparture(o){
 const end=o.events.findLast(e=>e.type==='DECLINE'&&e.label==='这次条件没谈拢，结束本次协商。')
 if(!end||o.stage!=='cancelled'||o.events.at(-2)?.id!==end.id)return ''
 const bid=o.events.findLast(e=>e.type==='BID'&&e.from===o.owner)
 if(!bid?.payload?.time)return ''
 const at=CampusTime.slot({...o,time:bid.payload.time}).at
 if(!(at<Date.parse(end.at)))return ''
 const start=new Date(at+8*3600000).toISOString().slice(11,16)
 return '已过 '+start+' 出发时间，原定 '+bid.payload.time+' 送达。'
}
function deal(o,state,h,peer){
 if(o.talk)return card11(o)
 const {btn:b,rule}=h,owner=self()===o.owner,helper=self()===o.helper
 const a=(label,act,c='btn',id='')=>b(label,act,id,c),cancel=a('撤回','cancel','light')
 const props=o.proposal,who=by(o.helper)
 if(o.dispute&&!o.dispute.resolution)return '<b>等待人工复核</b><p class="sub">积分仍在冻结 · '+s(o.dispute.reason)+'</p>'
 if(o.stage==='open'){
 if(o.onHold&&o.seed)return '<b>已有豚豚在协商，等候本轮结果</b>'
 if(owner&&o.auto&&o.urgency){
   const pending=peer&&o.events.findLast(e=>e.type==='INVITE'&&e.to===peer&&e.payload.round===o.round)
   if(pending)return '<div class="row between"><b>'+s(by(peer).name)+' · 等待回应</b>'+cancel+'</div><div class="row dealBtns">'+btn('skipInvite:'+peer+':'+pending.id,'不选'+s(by(peer).name),'light')+'</div>'
   const status=o.exhausted?'暂无人接':o.waiting?'继续找人中':'等待回应'
   return '<div class="row between"><b>'+(o.urgency==='urgent'?'急需':'普通')+' · '+status+'</b>'+cancel+'</div>'+((o.exhausted||o.waiting)?a('转入广场','makePublic','btn full'):'')
 }
 if(owner)return '<div class="row between"><span class="status">'+(o.auto?'等待回应':o.publicAt?'已转入广场':o.target?'已发出邀请':'已发到广场')+'</span><div class="row">'+(o.more?a('换一组','expand','link'):'')+cancel+'</div></div>'
 if(o.refused.includes(self()))return '已拒绝'
 const why=rule(o)
 return (why?'<p class="sub">'+s(why)+'</p>':'')+'<div class="row dealBtns">'+a('暂时没空','pass','light')+(why?a('接单设置','pref'):a('让豚豚先谈谈','take','btn',o.id))+'</div>'
 }
 if(o.stage==='offered'&&owner){
 return '<div class="dealTop"><span>'+s(who.name)+'愿意帮忙</span>'+cancel+'</div><div class="dealNums">'+(props.time!==o.time?'<span>'+s(o.time)+'</span>'+ic('arrow'):'')+'<b>'+s(props.time)+'</b><small>'+s(props.place)+' · '+cost(props)+'</small></div><div class="row dealBtns">'+a('换人','reject','light')+a('再商量','counterEdit','light')+a('同意见面及积分','accept')+'</div>'
 }
 if(o.stage==='counter'&&helper)return '<div class="row dealBtns">'+a('婉拒','pass','light',o.helper)+a('回应新约定','revise')+'</div>'
 if(o.stage==='counter'||o.stage==='offered')return '<div class="between row">等待对方确认'+(owner?cancel:'')+'</div>'
 if(['accepted','delivered'].includes(o.stage)&&(owner||helper)){
 if(o.simulated&&owner)return '<div class="row between"><b>'+s(o.helperName)+' · 模拟</b>'+(o.stage==='accepted'?a('模拟送达','simulateDeliver'):a('签收并支付 '+cost(o),'receive'))+'</div>'
 const action=helper&&o.stage==='accepted'?a(walking(o)?'确认到达':'确认送达','deliver'):owner&&o.stage==='delivered'?a('签收并支付 '+cost(o),'receive'):'<b>'+(helper?'等待签收':'等待送达')+'</b>'
 return '<div class="between row dealBtns"><b>'+(o.stage==='accepted'?'已接单':walking(o)?'已到达':'已送达')+'</b>'+(o.student?'':btn('dispute','申请复核','link'))+action+'</div>'
 }
 if(o.stage==='done'&&(owner||helper)){
 const id=owner?o.helper:o.owner
 const rating=o.ratings[self()]
 const virtual=!!(o.student||o.simHelp||o.virtualPaid)
 const peerName=owner?o.helperName:o.ownerName
 const paid=o.virtualPaid?(owner?'已支付 ':'已收到 ')+cost(o):o.student?'历史订单 · 已获模拟积分':'历史订单 · 积分已退回'
 const change=key=>{
   const before=o.creditBefore?.[key],after=o.creditAfter?.[key]
   return (Number.isFinite(before)&&before!==after?before+' → ':'')+after+' 分'
 }
 const credit=virtual&&o.creditAfter?'<p class="virtualCredit">我的信用 '+change(self())+' · '+s(peerName)+' '+change(id)+'</p>':''
 const summary=virtual?'<b>'+paid+'</b>':btn('fav:'+id,ic('star')+(starred(id)?'已星标':'星标伙伴'),starred(id)?'link marked':'link')
 return '<div class="row between">'+summary+'<a class="link" href="#diary/'+encodeURIComponent(o.id+'@'+self())+'">豚豚日记 '+go+'</a></div>'+credit+
 (virtual&&!rating?'<p>'+s(peerName)+(o.peerRated?'已评价 · 互评后可见':' · 待互评')+'</p>':'')+
 (rating?'<p>我 '+s('★'.repeat(rating.stars))+(rating.note?' '+s(rating.note):'')+' · '+(o.peerRated?'双方已评价':'待对方评价后公开')+'</p>'+(o.ratings[id]?'<p>'+s(peerName)+' '+s('★'.repeat(o.ratings[id].stars))+' '+s(o.ratings[id].note)+'</p>':''):'<div class="row rateLine"><select id="stars11" aria-label="星级">'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' 星</option>').join('')+'</select><input id="note11" maxlength="70" placeholder="写下评价">'+a('提交评价','rate')+'</div>')
 }
 const missed=missedDeparture(o)
 return (missed?'<p class="sub">'+s(missed)+'请改选较晚的时段。</p>':'')+
 '<div class="row between">'+s(h.status(o))+btn('post','再发一单','link')+'</div>'
}
let current=null
const choices=new Map()
function visitors(o){
 if(!o.urgency||o.owner!==self())return []
 if(o.stage!=='open')return o.helper?[o.helper]:[]
 return [...new Set([...(o.invited||[]),...(o.options||[o.talk]).filter(Boolean).map(t=>t.peer)])].filter(id=>!o.refused.includes(id))
}
function decision(o,id){
 const e=o.events.findLast(e=>e.type==='DECLINE'&&[e.from,e.to].includes(id))
 return e?.from===o.owner?'未选':e?'已拒绝':'未谈妥'
}
function conversations(o,peers,selected,status){
 if(!peers.length)return ''
 const group=o.auto&&o.stage==='open'?o.events.findLast(e=>e.type==='ROUND'&&e.payload.round===o.round)?.payload.ids:null
 const tabs=group?.filter(id=>peers.includes(id)||o.refused.includes(id))||peers
 return '<div class="peers11" role="group" aria-label="协商对象">'+tabs.map(id=>{
   const p=by(id),t=(o.options||[o.talk]).find(t=>t?.peer===id)
   const skipped=!peers.includes(id)
   const state=skipped?decision(o,id):o.stage!=='open'?status(o):!t?'等待回复':t.yes.includes(self())?'已选':t.yes.includes(id)?'已同意':t.ready?t.terms.fee+' 积分':'协商中'
   return '<button type="button" data-sp="peerTalk:'+s(id)+'" '+(skipped?'disabled ':'')+'aria-pressed="'+(selected===id)+'">'+face(id,29)+'<span><b>'+s(p.name)+'</b><small>'+(p.virtual?'模拟 · ':'')+state+'</small></span></button>'
 }).join('')+'</div>'
}
Spring.order=(app,source,data,h)=>{
 const peers=visitors(source),saved=choices.get(source.id)
 const peer=peers.includes(saved)?saved:source.talk?.peer||peers[0]
 if(peer&&source.talk)choices.set(source.id,peer)
 else if(!peer)choices.delete(source.id)
 const talk=source.options?.find(t=>t.peer===peer)||(source.talk?.peer===peer?source.talk:null)
 const o=peers.length?{...source,talk}:source
 const switched=current?.o.id!==o.id||current?.peer!==peer
 current={o,data,h,source,app,peer}
 const prev=$('spFeed'),oldScroll=prev?.scrollTop,offset=prev&&prev.scrollHeight-prev.scrollTop-prev.clientHeight
 const events=o.events.filter(e=>e.label&&e.type!=='DRAFT'&&![ 'ASK','ELIGIBLE','PASS','SUGGEST','PUBLISH','AUTHORIZE','RATED'].includes(e.type))
 const modelEvents=events.filter(e=>speakTypes.includes(e.type)&&!(o.urgency&&['INVITE','DECLINE'].includes(e.type)))
 const room=o.onHold&&!o.seed?'收到邀请':h.status(o)
 const screen=events.filter(e=>{
   if(['ROUND','ROUND_END','SCREEN','WAIT','UNMATCHED','INVITE','PUBLIC'].includes(e.type))return false
   if(o.dispute?.resolution&&e.type==='DISPUTE')return false
   if(e.type==='DISPUTE_RESOLVED'||e.type==='TIMEOUT')return true
   if(o.urgency&&['DECLINE','CANCEL'].includes(e.type))return false
   if(o.owner!==self())return true
   if(!peer)return !o.urgency||!['BID','CONSENT','REVISE'].includes(e.type)
   return e.from===peer||e.to===peer
 })
 const idle=peer?(by(peer).name+' · '+(talk?'协商中':'等待回复')):o.exhausted?'暂无人接':o.waiting?'继续找人中':o.publicAt?'已转入广场':room
 const placeholder='<div class="emptyTalk">'+face(peer||o.student||o.owner,68)+'<p>'+s(idle)+'</p></div>'
 app.innerHTML='<div class="spring chat">'+headingBar(o.student?'虚拟同学互助':'豚豚协商室','leave',btn('detail',ic('time','s')+' 询问记录','link'))+mini(taskData(o))+
 ((o.student||o.simHelp||o.virtualPaid)?'<small class="simNote">'+s(o.student?o.ownerName:o.helperName)+' · 虚拟同学'+(Number.isFinite(o.virtualScore)?' · 信用 '+o.virtualScore+' 分':'')+'</small>':'')+
 conversations(source,peers,peer,h.status)+'<section class="thread" id="spFeed" aria-live="polite">'+(screen.map(e=>eventHTML(o,e)).join('')||placeholder)+'</section><div class="footchat">'+deal(o,data,h,peer)+'</div></div>'
 const feed=$('spFeed')
 feed.scrollTop=feed.scrollHeight-(h.top||!prev||offset<30?0:offset)
 if(!switched&&!h.top&&prev&&offset>30)feed.scrollTop=oldScroll
 if(switched)feed.scrollTop=feed.scrollHeight

 
 repaint()
 if(o.talk){
   Spring.driveTalk(source)
   if(o.talk.pending&&speechErrors.has(o.talk.pending))fillSpeech(o.talk.pending)
 }else if(o.owner===self()||o.helper===self()||o.invited.includes(self())||o.target===self()){
   if(!source.talk)agentSpeech(o,modelEvents)
 }
}
function openDialog(title,body){
 if($('springPop')){$('springPop').close();$('springPop')?.remove()}
 const d=document.createElement('dialog')
 d.id='springPop';d.className='spring'
 d.innerHTML='<div class="between row"><h2>'+s(title)+'</h2>'+btn('close','关闭','link')+'</div><div class="spList">'+body+'</div>'
 document.body.append(d);d.onclose=()=>d.remove();d.showModal();repaint()
}
function detail(){
 const o=current.source
 const invites=o.events.filter(e=>e.type==='INVITE')
 const people=[...new Set(invites.map(e=>e.to))]
 const rows=people.map(id=>{
   const p=by(id),record=o.events.flatMap(e=>e.type==='ROUND'?e.payload.ranked||[]:[]).find(x=>x.id===id)
   const msgs=o.events.filter(e=>[e.from,e.to].includes(id)&&['BID','OFFER','COUNTER','CONSENT','DECLINE'].includes(e.type))
   const t=(o.options||[o.talk]).find(t=>t?.peer===id)
   const status=o.helper===id?current.h.status(o):o.refused.includes(id)||msgs.some(e=>e.type==='DECLINE')?decision(o,id):t?.ready?'已报价':t?'协商中':o.invited.includes(id)&&o.stage==='open'?'已邀请':'已结束'
   const reason=record?.reason||''
   return '<details class="personLog11"><summary>'+face(id,36)+'<b>'+s(p.name)+(p.virtual?' · 模拟':'')+'</b><span>'+status+'</span></summary>'+
    (reason?'<small>'+s(reason)+'</small>':'')+msgs.map(e=>'<p><b>'+s(e.from===o.owner?o.ownerName:p.name)+'</b>　'+s(e.agentText||latest.get(e.id)||e.label)+'</p>').join('')+'</details>'
 }).join('')
 const log=o.events.filter(e=>e.label&&!['ROUND','ROUND_END','WAIT','UNMATCHED','SCREEN','PUBLISH','INVITE','ASK','PASS','ELIGIBLE','AUTHORIZE','DRAFT','MATCH_PREVIEW'].includes(e.type)&&!people.some(id=>[e.from,e.to].includes(id)&&['BID','OFFER','COUNTER','DECLINE','CONSENT'].includes(e.type)))
 openDialog('询问记录',ticket(taskData(o),false)+rows+'<div class="orderLog">'+log.map(e=>'<p>'+s(e.agentText||latest.get(e.id)||e.label)+'</p>').join('')+'</div>'+btn('export','导出协议 JSON','btn full'))
}
function agentPanel(){
 openDialog('网页 Agent','<section class="agentInfo"><p>'+(connected?s(Spring.model||'已配置')+' · 可检测连接':'尚未配置 Agent')+'</p><p class="sub">'+(connected?'使用虚拟内容检测服务':'在电脑上打开「配置Agent」，完成后重新检测。')+'</p><output id="spPing"></output>'+btn('ping','检测连接','btn full')+'</section>')
}
Spring.diary=(el,r)=>{
 const target=document.createElement('div');target.className='agentNote'
 const key=(window.tuntOnline?'ai.story.':'story.')+(r.successVersion?'signed.':'')+r.id+'.'+r.pet.i+'.'+(r.turnCount||0)
 const prev=read(key,'')||(r.successVersion&&window.journalCache?.[r.id]?.successVersion!==1?'':window.journalCache?.[r.id]?.text)||''
 target.innerHTML='<b>'+s(r.pet.n)+(window.tuntOnline?'的 AI 回顾':'的回顾')+'</b><p>'+s(prev)+'</p><button type="button" class="bare">'+(prev?'重新整理':'用 Agent 整理')+'</button>'
 const b=target.querySelector('button')
 let saved=prev
 async function summarize(payload){
   try{return await agent(payload)}
   catch(error){
     if(error.status!==502||!target.isConnected)throw error
     b.textContent='正在重新核对…'
     return agent(payload)
   }
 }
 b.onclick=async()=>{
 b.disabled=true;b.textContent='整理中…'
 if(!saved)target.querySelector('p').textContent='正在回看这次商量…'
 try{
 const d=await summarize({kind:'diary',journalId:r.id,tone:tones[r.pet.i],role:r.actor||'owner',task:{food:r.title,pickup:'',place:r.place,time:r.kind==='activity'?r.time.slice(-5):r.time,fee:r.fee??'',kind:r.kind},events:r.log.filter(x=>x.text&&(r.kind!=='activity'||!x.system)&&!/评级|信用|星级|评价|评语/.test(x.text)).slice(-20).map(x=>((x.system?'事件':x.mine?'我方':'对方')+' · '+(r.kind==='activity'?x.text.replace(/\d{2}\/\d{2}\s+(?=\d{2}:\d{2})/g,''):x.text)).slice(0,106)).concat(r.kind==='activity'&&!r.simulated?['双方确认约定，活动已标记完成。']:[])})
 saved=d.text;keep(key,saved);target.querySelector('p').textContent=saved;b.textContent='重新整理'
 }catch(e){b.textContent='重新整理';target.querySelector('p').textContent=saved||'AI 整理失败，请重试';api.notify(e.message)}finally{b.disabled=false}
 }
 el.querySelector('.story')?.before(target)
 if(window.tuntOnline&&!prev&&!r.simulated&&target.isConnected&&!read('attempt.'+key,false)){keep('attempt.'+key,true);b.click()}
}
function paintAccount(data){
 const label=$('whoami')
 if(label&&data)label.textContent=data.people.find(x=>x.id===data.me)?.name+' · '+data.balance+' 积分'
}
Spring.mine=box=>{
 const group=box.querySelector('.group')
 group?.insertAdjacentHTML('afterend','<label class="appearanceRow">外观模式<select data-mode aria-label="外观模式"><option value="auto">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>')
 window.mountRemember?.(group)
 window.paintAppearance?.()
 group?.insertAdjacentHTML('beforeend','<a class="entry" href="#week">我的课表</a><a class="entry" href="#spring-stars">星标伙伴</a><a class="entry" href="#prefs">接单偏好</a><a class="entry" href="#spring-lab">分轮匹配测评</a><button class="entry" data-sp="agent">网页 Agent</button><a class="entry" href="/desk.html" target="_blank" rel="noopener">多人体验</a><button class="entry" data-d16="invites">校园邀约</button>')
 const art=['duo','book','book','shield','wallet','medal','book','star','rice','map','logo','duo','book']
 group?.querySelectorAll('.entry').forEach((a,i)=>a.insertAdjacentHTML('afterbegin','<span class="spring">'+(i===0||i===11?avatar({skin:i===11?2:1},29):i===7?'<span class="miniStar">'+ic('star')+'</span>':stampArt(art[i]))+'</span>'))
 const head=box.querySelector('.headerPet')
 if(head)head.insertAdjacentHTML('afterend','<p id="whoami"></p>')
 paintAccount(api.data())
 void api.refreshPage()
}
Spring.sync=(d,changed)=>{
 paintAccount(d)
 const dialog=$('springPop')
 if(dialog?.open&&dialog.dataset.invite){
  const row=d.appointments?.find(r=>r.id===Number(dialog.dataset.invite))
  if(row&&(row.rev!==Number(dialog.dataset.revision)||row.log.length!==Number(dialog.dataset.lines)||row.state==='yes'&&dialog.dataset.ready!==String(Date.now()>=row.when)))meetDialog(dialog.dataset.invite)
 }
 if(!spLocal.getItem('tunt.profile')){
   const i=Number(d.me.slice(1))%21
   spLocal.setItem('tunt.profile',JSON.stringify({n:names[i],s:skins[i],i:[1,0,2,3,4,5][i%6]}))
 }
 const person=d.people.find(x=>x.id===d.me)
 if(window!==top&&person)parent.postMessage({type:'room-seat',name:person.name,pet:own().n,events:document.querySelector('[href="#inbox"]')?.dataset.notice||''},location.origin)
 if(!changed||$('springPop')?.open)return
 if($('springMain')&&document.body.dataset.page==='home'&&!document.activeElement.matches('textarea,input,select'))redraw()
 if($('spAuth')&&!$('spAuth').checked&&document.activeElement!==$('spMode'))redraw()
}
Spring.choose=async data=>{
 if(!await status()){agentPanel();throw Error('Agent 未连接，未替你挑单')}
 return agent(data)
}
Spring.bind=a=>{api=a;Diary16.bind({request:a.request,setState:a.setState,notify:a.notify,agent,pet:own,dialog:openDialog,meet:meetDialog});status()}
Spring.partners={by,creditText,starred,toggle,favorites,own,connected:()=>connected}
Spring.iconFor=(id,size)=>wrap(face(id,size))
Spring.decorate=(app,page,tab,data)=>{
 if(page==='main'&&tab==='people'){
 app.querySelectorAll('.member').forEach(m=>{
 const id=m.querySelector('[data-do="invite"]')?.dataset.id
 if(id)m.insertAdjacentHTML('beforeend',wrap(btn('fav:'+id,ic('star'),starred(id)?'miniStar':'soft')))
 })
 }
 app.querySelectorAll('.mealCard').forEach(card=>{
 const food=card.querySelector('strong')
 if(food)food.insertAdjacentHTML('beforebegin',wrap(foodArt({food:food.textContent})))
 })
 app.querySelectorAll('.notice11').forEach(el=>{
 const o=data.orders.find(x=>x.id===el.dataset.id)
 if(o)el.insertAdjacentHTML('afterbegin',wrap(face(o.owner===data.me?o.helper||o.invited[0]||o.owner:o.owner,44)))
 })
 repaint()
}
document.addEventListener('input',e=>{
 if(e.target.id==='springRaw'){raw=e.target.value;keep('raw',raw);document.querySelectorAll('.quick button').forEach((b,i)=>b.classList.toggle('sel',raw===samples[i]))}
 if(e.target.id==='spAuth')document.querySelector('[data-sp=send]').disabled=!e.target.checked
})
document.addEventListener('change',e=>{
 if(e.target.name==='kind'&&e.target.form?.id==='spEdit'&&e.target.value==='errand'&&e.target.form.elements.pickup.tagName==='SELECT'){
 e.target.form.elements.pickup.closest('label').outerHTML='<label>取件点<input name="pickup" required maxlength="48"></label>'
 }
 if(e.target.name==='kind'&&e.target.form?.id==='spEdit'&&e.target.value==='meal'&&e.target.form.elements.pickup.tagName==='INPUT'){
   e.target.form.elements.pickup.closest('label').outerHTML='<label>食堂<select required name="pickup"><option value="" disabled '+(!task?.pickup?'selected':'')+'>请选择食堂</option>'+['东区食堂','西区食堂','一食堂','二食堂','三食堂'].map(n=>'<option>'+n+'</option>').join('')+'</select></label>'
 }

})
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-sp]');if(!b||busy)return
 const [k,id]=b.dataset.sp.split(':'),base=location.hash
 if(k==='meetNew'){meetDialog();return}
 if(k==='meetEdit'||k==='meetView'){meetDialog(id,k==='meetEdit');return}
 if(k==='meetAct'){await meetAct(b);return}
 if(k==='talkPrefs'){prefs11();return}
 if(k==='priority'){mode=id==='urgent'?'urgent':'normal';storeTask();redraw();return}
 if(k==='save11'){try{await save11()}catch(err){api.notify(err.message)}return}
 if(k==='peerTalk'&&current){
   choices.set(current.o.id,id)
   Spring.order(current.app,current.source,current.data,current.h)
   return
 }
 if(k==='skipInvite'&&current){
   const [,peer,inviteId]=b.dataset.sp.split(':')
   if(peer!==current.peer)return
   b.disabled=true
   try{
     const result=await api.act('skipInvite',{id:current.o.id,peer,inviteId},'')
     if(result)api.notify('未选'+by(peer).name)
   }finally{b.disabled=false}
   return
 }
 if(k==='vote11'){
   const [,choice,key,order]=b.dataset.sp.split(':')
   if(current?.o.id!==order||current.o.talk?.key!==Number(key)){api.notify('方案已更新');return}
   const prior=current.o
   b.disabled=true
   try{
     const result=await api.act('talkVote',{id:order,key:Number(key),choice,agree:choice==='yes'},'')
     if(!result)return
     const row=result.orders.find(o=>o.id===order)
     if(choice==='yes')api.notify(row?.simHelp?'已选择模拟互助':row?.stage==='accepted'?'双方已确认，已接单':prior.owner===self()?'已同意，等接单人确认':'已同意，等发单人确认')
     else if(choice==='no'&&self()!==prior.owner){
       api.notify('已拒绝')
       if(location.hash==='#order-'+order)location.hash='inbox'
     }else api.notify(choice==='no'?'已撤回':choice==='again'?'正在重谈':row?.publicAt?'已转入广场':'未选'+by(prior.talk.peer).name)
   }finally{b.disabled=false}
   return
 }
 if(k==='retryAgent'){const key=b.closest('[data-turn]').dataset.turn;latest.delete(key);speechErrors.delete(key);b.remove();agentSpeech(current.o,current.o.events.filter(e=>e.id===key));return}
 if(k==='sample'){raw=samples[+id];keep('raw',raw);redraw();return}
 if(k==='close'){$('springPop')?.close();if(document.body.classList.contains('roomPage'))api.show();return}
 if(k==='detail')return detail()
 if(k==='export'){$('springPop')?.close();return current.h.export11(current.o)}
 if(k==='leave'){location.hash='inbox';if(base==='#inbox')window.openOrders('inbox');return}
 if(k==='fav'){toggle(id);redo();return}
 if(k==='stars'){to('spring-stars');return}
 if(k==='edit'||k==='manual'){if(k==='manual')keep('parsed11','');to('spring-edit');return}
 if(k==='draft'){to('spring-review');return}
 if(k==='reload'){location.reload();return}
 if(k==='agent'){await status();return agentPanel()}
 if(k==='timeout')return timeoutLab()
 if(k==='dispute')return openDialog('申请人工复核','<label>情况说明<textarea maxlength="80" id="spReason" placeholder="请勿填写个人信息"></textarea></label>'+btn('file','提交复核','btn full'))
 if(['people','diary','square','home','post','mine'].includes(k)){to(k);return}
 busy=true;b.disabled=true
 try{
 if(k==='parse11'){
   const text=raw.trim();mode=urgencyOf(text)
   if(!text)throw Error('请说说你需要什么')
   if(Guard12.inspect(text).stop)throw Error('请用公共地点，移除敏感信息')
   if(/快递|教材|取件|打印/.test(text)){task={kind:'errand',food:'',time:'',fee:'',place:'',pickup:''};storeTask();to('spring-edit');return}
   keep('parsed11',text);const r=MealParser.parse(text)
   task={kind:'meal',food:r.food||'',pickup:r.canteen||'',place:r.place||'',time:r.time||'',fee:r.fee??''}
   storeTask()
   if(!task.food||!task.place||!task.pickup||!task.time||task.fee===''){to('spring-edit');return}
   check(task);to('spring-review');return
 }
 if(k==='review'){
 if(!raw.trim())throw Error('说说你想请伙伴帮什么忙')
 if(!await status()){agentPanel();return}
 const pr=JSON.parse(spLocal.getItem('tunt.privacy')||'{}')
 if(pr.place===false||(!api.prefs().building&&/楼|宿舍|寝室|栋/.test(raw)))throw Error('请先核对位置授权')
 const old=b.innerHTML;b.textContent='整理中…'
 try{
 const d=await agent({kind:'parse',text:raw})
 if(base!==location.hash)return
 mode=urgencyOf(raw);keep('parsed11',raw);keep('source11',d.model?d.model+' · '+d.ref:'');task=d.task;storeTask()
 try{check(task);to('spring-review')}catch{to('spring-edit')}
 }finally{b.innerHTML=old}
 }else if(k==='file'){
 const reason=$('spReason').value.trim()
 if(!reason||Guard12.inspect(reason).stop)throw Error('请填写不含敏感信息的情况说明')
 await api.act('dispute',{reason,rev:current.o.rev},'已提交人工复核');$('springPop')?.close()
 }else if(k==='send'){await submit()}
 else if(k==='ping'){
 const out=$('spPing');out.textContent='检测中…'
 try{await agent({kind:'ping'});out.textContent='Agent 已响应'}catch(e){out.textContent=e.message}
 }
 }catch(err){api.notify(err.message)}finally{busy=false;b.disabled=false}
})
window.addEventListener('hashchange',()=>{$('springPop')?.close()})
})()

