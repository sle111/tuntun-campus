(()=>{
'use strict'
const $=id=>document.getElementById(id),app=$('app')
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
const read=(key,fallback)=>{try{return JSON.parse(spLocal.getItem(key))??fallback}catch{return fallback}}
const write=(key,value)=>spLocal.setItem(key,JSON.stringify(value))
const here=location.protocol==='file:',sessionKey='meal11.session.v1',dbKey='meal11.square.v1'
const nonce=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('')
let token=spSession.getItem(sessionKey)||nonce()
spSession.setItem(sessionKey,token)
let state,tab='home',page='main',filter='fit',section='free',limit=5,term='',sort='smart',zone='',orderId='',form=null,quote=null,sim='',round=0,timer,pending=false,seq=0,stamp='',originTab='home'
const example='帮我从东区食堂带一份牛肉面，送到3号楼南门，12:30前到，跑腿费5积分'
const params=new URL(location.href)
let line=spSession.getItem('tunt.compose')||params.searchParams.get('task')?.slice(0,220)||example
spSession.removeItem('tunt.compose')
if(params.searchParams.has('task')){params.searchParams.delete('task');history.replaceState(null,'',params.href)}
const incoming=spSession.getItem('meal11.draft')
if(incoming){spSession.removeItem('meal11.draft');try{const info=JSON.parse(incoming);if(info.food)form=info;else if(info.line)line=info.line}catch{}}
const notify=t=>{clearTimeout(timer);$('msg').textContent=t;timer=setTimeout(()=>$('msg').textContent='',3000)}
const prefs=()=>{const p=read('tunt.privacy',{});return {blocked:Array.isArray(p.blocked)?p.blocked:[],building:p.building!==false,limit:Math.max(1,Math.min(20,+p.limit||5)),credit:read('tunt.credit',{})}}
// 12-1：每次请求随带本席位的隐私开关、黑名单与邀请上限。设置来源仍是 tunt.privacy，服务端据此拒绝或放行。
const privacyNow=()=>{const p=read('tunt.privacy',{});return {share:Campus.sharing(p),spend:p.spend!==false,meet:p.meet!==false,building:p.building!==false,place:p.place!==false,blocked:Array.isArray(p.blocked)?p.blocked:[],limit:Math.max(1,Math.min(20,+p.limit||5))}}
// 15-3：同一份草稿在成功发出前共用一个请求号，重复确认、失败重试和匹配页往返都不会重复建单。
const pendingKey='campus.pending.publish.v2'
let pendingDraft=null
function clearDraftId(){
 pendingDraft=null
 try{spSession.removeItem(pendingKey)}catch{}
}
function draftId(data){
 // 同一席位仅缓存未收到确认的随机请求号与摘要，不保存表单正文。
 let a=2166136261,b=5381
 for(const ch of JSON.stringify([token,data])){
  const n=ch.codePointAt(0)
  a=Math.imul(a^n,16777619);b=Math.imul(b,33)^n
 }
 const signature=(a>>>0).toString(16)+'-'+(b>>>0).toString(16)
 let old=pendingDraft
 if(!old)try{old=JSON.parse(spSession.getItem(pendingKey))}catch{}
 if(old?.signature===signature&&/^[a-f0-9]{32}$/.test(old.id))return old.id
 const id=nonce()
 pendingDraft={signature,id}
 try{spSession.setItem(pendingKey,JSON.stringify(pendingDraft))}catch{}
 return id
}
const byId=id=>state.people.find(p=>p.id===id)
const person=id=>byId(id)?.name||'同学'
const owner=o=>o.ownerName||person(o.owner)
const helper=o=>(o.helperName||person(o.helper))+(o.virtualOnly?'（虚拟）':'')
const mine=o=>o.owner===state.me
const active=o=>!['done','cancelled'].includes(o.stage)
const involved=o=>mine(o)||invitesMe(o)||o.talk?.peer===state.me||o.helper===state.me
const getOrder=id=>state.orders.find(o=>o.id===id)
function status(o){
 if(o.refused?.includes(state.me))return '已拒绝'
 if(o.dispute){
   const result=o.dispute.resolution
   return !result?'等待人工复核':result.decision==='refund'?'已裁决 · 已退款':'已裁决 · 已放款'
 }
 if(o.stage==='cancelled'&&o.events?.some(e=>e.type==='TIMEOUT'))return '超时已退款'
 if(o.talk?.ready)return o.talk.yes.includes(state.me)?'已同意，等对方确认':'待核对'
 return ({open:o.target?'等待回应':'待接单',counter:'等待接单人回应',offered:'待发起人确认',accepted:'已接单',delivered:'待签收',done:'已完成',cancelled:o.refused?.includes(o.target)?'已拒绝':'已撤回'})[o.stage]||'已结束'
}
const row=(left,right='')=>`<div class="mr">${left}${right}</div>`
const small=t=>`<small>${esc(t)}</small>`
const btn=(text,key,id='',cls='plain')=>`<button type="button" class="${cls}" data-do="${key}" data-id="${esc(id)}">${esc(text)}</button>`
const chips=(items,now,op)=>`<div class="choices">${items.map(([id,title])=>btn(title,op,id,id===now?'current':'')).join('')}</div>`
const empty=text=>`<div class="empty11">${esc(text)}</div>`
const loc=o=>o.dorm?'宿舍区 · '+o.dorm:'公共区域'
const fee=t=>`<span class="pay">+${esc(t.fee)} <small>积分</small></span>`
const icons={pin:'M12 21S4.5 14 4.5 9a7.5 7.5 0 1 1 15 0C19.5 14 12 21 12 21Zm0-9a3 3 0 1 1 0-6 3 3 0 0 1 0 6Z',time:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 6v6l4 2',house:'M3 21h18M5 21V4h14v17M9 8h1m4 0h1M9 12h1m4 0h1M10 21v-5h4v5'}
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`
const details=o=>`<div class="route11"><span>${icon('pin')}${o.pickup||o.canteen?esc(o.pickup||o.canteen)+' → ':''}${esc(o.place)}</span><span>${icon('house')}${esc(loc(o))}</span><span>${icon('time')}${esc(o.time)} 前</span></div>`
function personIcon(id){if(window.Spring)return Spring.iconFor(id,42);return `<span class="dot11 tint${Number(id?.slice(1)||0)%4}">${esc(person(id)[0])}</span>`}
function decodeDorm(place){const n=String(place||'').match(/([1-7])\s*号?(?:楼|栋)/);return n?n[1]+'号楼':''}
function draftFrom(t){return {...t,dorm:t.dorm??decodeDorm(t.place)}}
function invalid(t){
 if(!t.food||!t.place||!t.time||t.fee===''||!Number.isInteger(t.fee)||t.fee<0||t.fee>50)throw Error('请填齐内容、地点、时间及 0–50 整数积分')
 // 12-3：提交前先按服务端发布、报价、改约用的同一个函数自检，避免两套规则各说各话。
 window.MealSquare?.checkTerms?.({canteen:t.canteen??'',food:t.food,place:t.place,dorm:t.dorm??'',time:t.time,fee:t.fee},prefs().building)
 const text=t.place+' '+t.food+' '+(t.pickup||'')
 if(!prefs().building&&(t.dorm||/楼|栋|寝室|宿舍|公寓/.test(text)))throw Error('楼栋分享已关闭，请改用公共交接点')
 if(/(?:\d[ -]?){7}|房间号|宿舍号|手机号|课表|微信|寝室号|(?:楼|栋|寝室|宿舍)\s*[-—]?\d{2,4}|\d{3,4}室/.test(text))throw Error('请用公共交接点，不要填写房间号或联系方式')
}
function payloadFor(data){
 return {...data,generation:window.campusGeneration,...(spLocal.getItem('campus.talkStars')?{journalStars:read('campus.talkStars',[]).slice(-100)}:{}),...Campus.context(),...(data.op==='settings'&&data.types11?{types11:data.types11}:{}),privacy:privacyNow(),talkPolicy:read('tunt.talk11',{}),voice:read('tunt.profile',null)}
}
async function request(data){
 // 主动操作不复用导航快照。让之前的轮询失效，避免旧状态覆盖处理结果。
 ++seq
 return sendPayload(payloadFor(data))
}
async function sendPayload(payload){
 if(here){
  const db=read(dbKey,null)||MealSquare.create()
  const result=MealSquare.run(db,token,payload)
  write(dbKey,db)
  return result
 }
 const r=await fetch('/api/square',{method:'POST',headers:{'Content-Type':'application/json',...(window.Spring?deskHeader:{}),'X-Meal-Seat':token},body:JSON.stringify(payload),signal:AbortSignal.timeout(window.tuntOnline?22000:8500)})
 const out=await r.json()
 if(!r.ok)throw Error(out.error||'请刷新重试')
 return out
}
window.auxiliary?.bind(request)
const fingerprint=s=>JSON.stringify([s.me,s.practicePoints,s.declined,s.preflight,s.appointments?.map(r=>[r.id,r.rev,r.state,r.log?.length]),s.balance,s.held,s.people,s.inquiries,s.creditScores,s.creditMe,s.orders.map(o=>[o.id,o.rev,o.creditFlags,o.stage,o.helper,o.refused,o.ratings,o.talk?.ready,o.talk?.yes,o.talk?.pending])])
function setState(s,fromRefresh=false){
 // 用户操作已经返回时，丢弃在它完成前发出的旧轮询。
 if(!fromRefresh)++seq
 if(!s.appointments&&s.me===state?.me)s.appointments=state.appointments
 if(state&&s.appointments?.some(r=>r.state==='wait'&&!r.votes[r.me]&&!state.appointments?.some(t=>t.id===r.id&&t.rev===r.rev)))notify('收到校园邀约，去消息查看')
 const hash=fingerprint(s),changed=stamp!==hash
 const prev=state
 if(prev&&!location.hash.startsWith('#order-')&&s.orders.some(o=>o.talk?.ready&&!o.talk.yes.includes(s.me)&&!prev.orders.some(x=>x.id===o.id&&x.talk?.key===o.talk.key&&x.talk.ready)))notify('豚豚谈好了，请核对方案')
 if(prev&&s.orders.some(o=>o.stage==='open'&&o.invited?.includes(s.me)&&!prev.orders.some(x=>x.id===o.id)))notify('收到新的互助邀请')
 const send=app.querySelector('[data-do="publish"]')
 if(send&&kind==='meal'&&auto&&send.textContent!==sendLabel11(s)){
   send.textContent=sendLabel11(s)
   if($('approve'))$('approve').checked=false
 }
 if($('pairStatus'))$('pairStatus').textContent=pairText(s)
 state=s;stamp=hash
 if(changed){
  remember(s)
  const brief=state.orders.filter(involved).sort((a,b)=>b.created-a.created)
  const o=brief.find(o=>!o.seed&&o.stage!=='cancelled')||brief.find(o=>o.stage!=='cancelled')
  if(o)saveLocal(o)
  for(const completed of brief.filter(x=>(!x.seed||x.student)&&x.stage==='done'&&x.id!==o?.id))saveRatings(completed)
  creditModel=campusCredit(s);
  // 仅本人的信用汇总可写入偏好缓存。伙伴分数只用于当前互助界面与排序。
  if(s.creditScores)write('tunt.credit',s.creditScores)
  const num=brief.filter(o=>invitesMe(o)&&!o.refused.includes(s.me)&&o.stage==='open'||o.stage==='counter'&&o.helper===s.me||mine(o)&&['offered','delivered'].includes(o.stage)).length
  const link=document.querySelector('#nav a[href="#inbox"]')
  if(link){const count=num+(s.appointments||[]).filter(r=>r.state==='wait'&&!r.votes[r.me]).length+(s.inquiries||[]).filter(q=>q.to===s.me&&q.status==='pending').length;link.dataset.notice=count?String(count):''}
 }
 Campus.sync(s,changed)
 if(window.Spring)for(const o of s.orders)if(o.talk?.pending||o.options)Spring.driveTalk(o)
 return changed
}
function saveLocal(o){
 const stage={open:2,counter:3,offered:3,accepted:4,delivered:5,done:Object.keys(o.ratings||{}).length>=2?7:6}[o.stage]
 const card={id:o.id,food:o.food,fee:o.fee,time:o.time,place:o.place}
 write('tunt.task',card)
 const signed=MealSquare.journalEvents(o,state.me)
 if(!signed.length)return
 const peer=mine(o)?helper(o):owner(o)
 const log=signed.filter(e=>e.label).map(e=>[e.from===state.me?'我':peer,e.diaryTurn||e.label])
 write('tunt.journal',{id:o.id,source:'square',task:card,stage,status:status(o),peer,log,date:new Date(signed.at(-1).at).toLocaleDateString('zh-CN')})
 if(stage>=6&&(!o.seed||o.student))saveRatings(o)
}
function saveRatings(o){
 if(!o.ratings||!o.ratings[o.owner]||!o.ratings[o.helper])return
 if(Object.keys(o.ratings||{}).length){
  const old=read('tunt.ratings',[]).filter(v=>v.id!==o.id)
  for(const [from,r] of Object.entries(o.ratings||{}))old.push({id:o.id,from,to:r.target,stars:r.stars,note:r.note,at:typeof r.at==='number'?new Date(r.at).toISOString():r.at})
  write('tunt.ratings',old.slice(-400))
  // 信用重算由 setState 在 saveRatings 循环结束后统一执行
 }
}
// 仅在当前页面、相同席位和相同请求参数下合并列表读取。手动刷新始终向服务端核对。
let loading=null,lastRead=null
const refreshPage=()=>refresh(false,true)
async function refresh(force=false,reuse=false){
 if(pending)return state
 const payload=payloadFor({op:'list'}),key=JSON.stringify(payload)
 if(loading?.id===seq&&loading.key===key){
  if(force)loading.force=true
  return loading.promise
 }
 if(reuse&&state&&lastRead?.id===seq&&lastRead.key===key&&performance.now()-lastRead.at<1100)return state
 const job={id:++seq,key,force}
 loading=job
 job.promise=loadSnapshot(job,payload)
 try{return await job.promise}
 finally{if(loading===job)loading=null}
}
async function loadSnapshot(job,payload){
 try{
  const next=await sendPayload(payload)
  if(job.id!==seq)return state
  const changed=setState(next,true)
  if(window.Spring)Spring.sync(next,changed)
  if(location.hash==='#diary'){
   if(!changed)remember(next)
   window.Diary16?.schedule()
  }
  if(!app.hidden&&!$('springPop')?.open&&(job.force||changed)&&(!app.children.length||!['quote','compose','pick','ask','location','pref'].includes(page)&&!document.activeElement.matches('input,textarea,select')))render()
  else if(!app.hidden){updateRoute();showGPS()}
  lastRead={id:job.id,key:job.key,at:performance.now()}
 }catch(e){
  if(job.id!==seq)return state
  if(!state&&!app.hidden)app.innerHTML=empty('广场暂时无法连接')+btn('重新连接','refresh','','primary wide')
  if(job.force||!state)notify(e.message)
 }
 return state
}
async function act(op,fields={},message='已更新'){
 if(pending){notify('上一项操作尚未完成，请稍后重试');return}
 pending=true
 try{
  // 12-1：发布页的授权勾选、确认按钮和发出新提议，就是本次动作的明确同意，随请求交给服务端核对。
  const payload={op,id:orderId,...fields}
  if(['publish','counter','accept'].includes(op))payload.agree=true
  const route=location.hash,result=await request(payload)
  if(op==='publish'){clearDraftId();matchPreview=null;spSession.removeItem(resume15)}
  if(location.hash!==route){setState(result);return result}
  setState(result)
  if(op==='publish'){orderId=result.createdId||state.orders.find(o=>mine(o)&&o.stage==='open')?.id;form=null;auto=kind==='meal';round=0;line=samples[kind];drafts[kind]={line,form:null};originTab='home';tab='home'}
  page='order';sim='';quote=null;editingCounter=false;fromRoute=false
  if(!getOrder(orderId)){
   if(window.Spring&&location.hash.startsWith('#order-')){location.hash='inbox';if(message)notify(message);return result}
   page='main'
  }
  render(true);if(message)notify(message);return result
 }catch(e){notify(e.message);try{if(setState(await request({op:'list'}))&&!['compose','quote'].includes(page))render()}catch{}}
 finally{pending=false}
}
function card(o){
 if(o.kind!=='errand')return mealCard11(o)
 const title=mine(o)?(o.target?'指定 '+person(o.target):'我的发布'):owner(o)+' 的委托'
 const stateText=o.refused?.includes(state.me)?'已拒绝':status(o)
 const can=o.stage==='open'&&!mine(o)&&!o.refused?.includes(state.me)
 return `<article class="mealCard">${row('<span class="by11">'+(o.kind==='errand'?'顺路 · ':'带饭 · ')+esc(title)+(o.seed?' · 模拟':'')+'</span>','<small class="flag">'+esc(stateText)+'</small>')}${row('<strong>'+esc(o.food)+'</strong>',fee(o))}${details(o)}${row(small(o.helper?'接单人 · '+helper(o):o.target?'指定邀请':'广场请求'),navActions11(o,btn(can?'接单 ↗':'查看详情 ›',can?'take':'detail',o.id,can?'primary':'plain')))}</article>`
}
let panel='',scope='all'
const personalOrders=()=>state.orders.filter(o=>involved(o)&&!o.refused.includes(state.me)).sort((a,b)=>b.created-a.created)
const stamp11=o=>new Date(o.events.at(-1)?.at||o.created).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})
let crTab='pending',creditModel;
function renderReviews(list){
 const m=creditModel||(creditModel=campusCredit(state)),me=state.me,s=m.stats[me]||{},tabs=[['pending','互评'],['detail','明细'],['audit','复核'],['rules','规则']];
 if(state.creditMe)Object.assign(s,state.creditMe)
 const stat=(k,v)=>`<div><b style="font-size:18px">${esc(v)}</b><br>${small(k)}</div>`;
 const head=row(btn('‹ 我的','mine'),`<b>${esc(person(state.me))}</b>`)+`<div class="welcome11" style="background:#e7f0e5;color:#173f32;padding:10px 4px;border-radius:16px;margin:10px 0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));text-align:center;gap:4px"><div style="min-width:0;background:#fff;border-radius:12px;padding:6px 0;box-shadow:0 1px 5px rgba(23,63,50,.12)">${stat('信用分',s.score??0)}</div>${stat('履约率',(Number(s.rate??0)*100).toFixed(1).replace(/\.0$/,'')+'%')}${stat('有效星级',s.avg==null||s.avg===''?'—':Number(s.avg).toFixed(2))}${stat('有效评价',s.count??0)}</div>`+chips(tabs,crTab,'crTab');
 if(crTab!=='pending')return head+renderCreditDetail(m,crTab);
 const os=list.filter(o=>o.stage==='done');
 if(!os.length)return head+`<div class="sheet11" style="padding:24px 14px;text-align:center">${empty('暂无已完成订单')}<div style="display:flex;justify-content:center;margin:12px 0"><a class="primary" href="#square" style="display:inline-block;background:#2f7a55;color:#fff;border-radius:999px;padding:10px 22px;text-decoration:none;white-space:nowrap">去请求广场</a></div><div style="margin-top:12px">${small('242 笔模拟基准')}</div></div>`;
 return head+os.map(o=>{const mine=!!(o.ratings&&o.ratings[me]),peer=!!o.peerRated,progress=mine?(peer?'双方已评，互评可见':'你已评，待对方评价'):(peer?'对方已评，待你评价':'双方待评价');return `<article class="sheet11" style="padding:12px;margin:10px 0;border:1px solid #dce5d8">${row(`<b>${esc(o.food)}</b>${o.student||o.simHelp||o.virtualPaid?small(' · '+esc(o.student?o.ownerName:o.helperName)+'（虚拟）'):o.seed?small(' · 样例不计分'):''}`,btn(mine?'查看':'去评价','detail',o.id,'primary'))}<div style="color:#587064">${small(progress)}</div></article>`;}).join('');
}
function renderCreditDetail(model,crTab){
  const me=state.me,R=model.records||[],E=model.events||[],s=(model.stats&&model.stats[me])||{};
  const css='color:#173f35;background:#fffdf7;padding:14px;border-radius:16px;line-height:1.55;font-size:14px';
  if(crTab==='detail'){
    const list=R.filter(r=>r.from===me||r.to===me).map(r=>{
      const got=E.filter(e=>e.id===r.id&&e.open&&e.to===me);
      const stars=got.length?got.map(e=>`${esc(e.stars)}星${(e.reasons||[]).length?`<br>异常：${e.reasons.map(esc).join('、')}`:''}`).join('<br>'):(r.complete||r.fulfilled)?'待双评／无收评':'不参与互评';
      const status=r.defaulter?(r.defaulter===me?'本人违约':r.fulfilled===me?'已履约 · 对方违约':'对方违约'):r.complete?'已履约':'待履约';
      return row(`<b>${esc(r.item)}</b><br>${small(`#${esc(r.id)} · ${r.external?'广场':'模拟'} · ${status}`)}`,`<div style="text-align:right">${stars}</div>`);
    }).join('');
    return `<div class="sheet11" style="${css}"><b>本人订单（全部）</b><div style="margin-top:8px">${list||empty('暂无本人订单')}</div></div>`;
  }
  if(crTab==='audit'){
    const hits=E.filter(e=>e.open&&(e.reasons||[]).length);
    const list=hits.map(e=>{const r=R.find(x=>x.id===e.id);return row(`<b>#${esc(e.id)}</b><br>${small(`${r&&r.external?'广场':'模拟'} · ${esc(e.from)}→${esc(e.to)} · ${esc(e.stars)}星`)}`,small(e.reasons.map(esc).join('、')));}).join('');
    return `<div class="sheet11" style="${css}"><b>异常复核</b><p>${small('仅展示模拟基准和本人双评。标记的星级不计分，履约记录保留。')}</p>${list||empty('暂无已公开命中事件')}</div>`;
  }
  const good=Number(s.good)||0,bad=Number(s.bad)||0,n=Number(s.count)||0,sum=Number(s.sum)||0,den=good+bad;
  return `
<section class="sheet11">
  <div class="welcome11">
    <h3>信用分规则</h3>
    <strong>当前 ${s.score} 分</strong>
    <p>60 × 履约率 + 8 × 有效平均星级，仅最后四舍五入</p>
  </div>
  <h4>本人数字代入</h4>
  <p>履约 ${good}/${den}，完成 ${good} 单，本人违约 ${bad} 单，分母为 0 时履约率按 0</p>
  <p>有效收评 ${n} 份共 ${sum} 星，须双方已评且未命中异常，无有效收评按 3 星</p>
  <p>60 × ${den ? good + '/' + den : '0'} + 8 × ${n ? sum + '/' + n : '3'}，最终 ${s.score} 分</p>
  <h4>履约与违约</h4>
  <p>签收后双方各记一次履约。复核员明确认定违约时，责任方只记一次违约。另一方在放款时记履约，退款时不计。撤单、无人接单和超时均不自动记违约。</p>
  <h4>同伴互刷</h4>
  <p>同一对同伴同一方向，7 天内第 4 次提交起算异常</p>
  <h4>短时密评</h4>
  <p>同一人 10 分钟内第 4 次提交起算异常</p>
  <h4>复制好评</h4>
  <p>同一人 24 小时内相同五星评语，第 3 次提交起算异常。先去除空白和标点，英文忽略大小写，处理后至少 6 字符才比对</p>
  <p>均按提交时间滚动且含边界，重叠只排除一次，不扣履约</p>
  <p>242 笔模拟基准与本场互助记录，仅用于校园互助。80 分起优良，60 分起良好，40 分起一般，低于 40 分待提升。互助伙伴可见分数和档位，单方评语不公开。虚拟同学互助参与计分，预置演示单不计分。</p>
</section>`;
}
function records(){

 const list=personalOrders(),header=row(btn('‹ 我的','mine'),small(list.length&&panel==='history'?list.length+' 条记录':''))
 if(panel==='history'){
  const groups={all:()=>true,sent:mine,taken:o=>o.helper===state.me,done:o=>o.stage==='done'}
  return header+chips([['all','全部'],['sent','我发布的'],['taken','我接的'],['done','已完成']],scope,'scope')+
   (list.filter(groups[scope]).map(o=>`<div class="past11">${small(stamp11(o))}${card(o)}</div>`).join('')||empty('还没有互助记录'))
 }
 if(panel==='points'){
    if(window.auxiliary)return window.auxiliary.points(state,request)
  const rows=list.filter(o=>mine(o)||o.stage==='done'&&o.helper===state.me)
  return row(btn('‹ 我的','mine'),'<button type="button" class="plain" onclick="flow()">状态流转图 ↗</button>')+`<div class="welcome11">${row('<b>可用 '+state.balance+' 积分</b>',small('冻结 '+state.held+' 积分'))}</div><a href="/13/settle.html" class="sheet11" style="display:flex;align-items:center;justify-content:space-between;gap:8px;color:var(--sea)"><b>担保演练 ›</b><small>独立模拟积分</small></a>`+
   (rows.map(o=>{
    const label=o.stage==='cancelled'?'已退回 ':active(o)?'冻结 ':mine(o)?'支出 −':'收入 +'
    return `<section class="sheet11">${row('<b>'+esc(o.food)+'</b>','<b class="value11">'+label+o.fee+' 积分</b>')}${row(small(stamp11(o)),btn('查看详情 ›','detail',o.id))}</section>`
   }).join('')||empty('暂无积分明细'))
 }
 return window.auxiliary?window.auxiliary.reviews(renderReviews(list),state,crTab):renderReviews(list);
}
function messages(){
 const stamp=o=>Date.parse(o.events.at(-1)?.at)||o.created
 if(!personalOrders().some(o=>!o.talk)&&personalOrders().length)return ''
 return personalOrders().filter(o=>!o.talk).sort((a,b)=>stamp(b)-stamp(a)).map(o=>{
  const tip=o.student?'虚拟同学 · '+o.ownerName+' · '+status(o):o.refused.includes(state.me)?'已拒绝':invitesMe(o)&&!o.refused.includes(state.me)&&o.stage==='open'?owner(o)+' 邀请你接单':o.events.at(-1)?.label||status(o)
  return `<button type="button" class="sheet11 notice11" data-do="detail" data-id="${esc(o.id)}">${row('<b>'+esc(o.food)+'</b>',small(stamp11(o)))}<span>${esc(tip)}</span>${row(small(status(o)),o.refused.includes(state.me)?'已拒绝':o.stage==='accepted'?'核对':'查看详情 ›')}</button>`
 }).join('')||empty('还没有互助消息')
}


let auto=true,editingCounter=false,quoteRev=null,fromRoute=false
const settingsKey='meal11.skipped.'+token
let skipped=new Set(JSON.parse(spSession.getItem(settingsKey)||'[]'))
const gps=Route11.device(()=>{if(!state)return;updateRoute();showGPS()})
const myInfo=()=>byId(state.me)
const invitesMe=o=>o.target===state.me||o.invited?.includes(state.me)
const rule=(o,id=state.me)=>MealSquare.reason(state,o,id)
const selector=(id,label,items,selected)=>`<label>${esc(label)}<select id="${id}">${items.map(([k,v])=>`<option value="${esc(k)}" ${String(k)===String(selected)?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`
const places=Route11.names.map(n=>[n,n])
const canteenSelect=current=>selector('canteen','取餐食堂',[['','不限食堂'],...places],current)
const range=(a,b,unit)=>Array.from({length:b-a+1},(_,i)=>[a+i,(a+i)+unit])
function settings(){
 const p=myInfo()
 return row(location.hash==='#prefs'?'':btn('‹ 返回','locBack'),small('今日已接 '+p.today+' 单'))+`<section class="compose11 form11">
 <button type="button" data-sp="talkPrefs" class="light">协商偏好 · 性格</button>
 <label class="consent11"><input type="checkbox" id="enabled11"  ${p.enabled?'checked':''}>接受互助邀请和顺路提醒</label>
 <div class="pair11">${selector('building11','我的宿舍楼',range(1,7,' 号楼'),p.building)}${selector('distance11','最多相隔',[ [0,'仅限同楼'],...range(1,6,' 栋') ],p.distance)}</div>
 <a class="bare" href="#week">我的课表与可接单时间 ›</a>
 <div class="pair11">${selector('min11','最低跑腿费',range(0,50,' 积分'),p.min)}${selector('maxDaily11','每日上限',range(1,20,' 单'),p.maxDaily)}</div>
 ${Campus.typePicker('interest11',p.types11||read('tunt.find.types',p.interest||'带饭、取件'))}<div>${selector('willing11','接单意愿',[[40,'较低'],[65,'一般'],[85,'积极']],p.willing??65)}</div>
 ${btn('保存偏好','savePref','','primary wide')}</section>`+row('<h2>顺路提醒</h2>',btn('食堂定位 ›','locate'))+routeStatus()
}
const campusTime11=()=>new Date(Date.now()+8*3600000).toISOString().slice(11,16)
function clock(){
 return gps.status.mode==='gps'?campusTime11():''
}
const matched=()=>Route11.matches(state,gps.status.name,MealSquare.reason,clock())
const keyOf=o=>o.id+'@'+gps.status.name
function routeStatus(){
 const p=myInfo(),g=gps.status
 const count=g.name&&p.enabled?matched().length:0
 const msg=!p.enabled?'接单已暂停':!g.name?g.message:count?'有 '+count+' 笔同楼待接单':'暂无同楼待接单'
 return `<div id="routeStatus" aria-live="polite">${esc(msg)}</div>`
}

// 地图只使用固定的校园示意坐标。预览终点不会更改本人的接单偏好。
let previewDorm11=''
const campusSites11=[[294,43],[64,43],[62,110],[180,95],[298,110]]
const campusDorms11=[[48,195],[136,195],[224,195],[312,195],[78,263],[180,263],[282,263]]
function campusEntry11(){
 return `<button type="button" data-do="locate" class="mapEntry11">
 <svg viewBox="0 0 82 44" aria-hidden="true"><rect width="82" height="44" rx="10" fill="#c1ddaa"/><path d="M-1 16H83M26 0V45M55 0V45M0 33H82" stroke="#fff8da" stroke-width="5"/><path d="M6 35Q14 23 22 34T48 52H0Z" fill="#80c9cb"/><path d="M21 28H54V12" fill="none" stroke="#22745a" stroke-width="3" stroke-dasharray="5 2"/><circle cx="21" cy="28" r="5" fill="#287962" stroke="white" stroke-width="2"/><path d="M54 22Q38 4 54 3Q70 4 54 22" fill="#bc592f"/><circle cx="54" cy="10" r="3" fill="#fff"/></svg>
 <b>地图</b><small aria-hidden="true">›</small></button>`
}

function navButton11(o){
  return `<button type="button" class="navGo11" data-do="nav11" data-id="${esc(o.id)}">${icon('pin')}导航</button>`;
}

function showNav11(t){
  const d=document.createElement('dialog');
  d.id='navMap11';
  d.innerHTML=`<header><b>地图</b><button type="button" data-close>返回</button></header>${navigationMap11(t)}`;
  d.addEventListener('click',e=>{
    e.preventDefault();
    e.stopPropagation();
    if(e.target.closest('[data-close]'))return d.close();
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
  });
  d.addEventListener('close',()=>d.remove(),{once:true});
  app.append(d);
  d.showModal();
}


// 只预览订单地点。校内公共取件点固定在主路上，未知地点只显示原文。
function navigationMap11(t){
 const origin=t.pickup||t.canteen||'',end=t.place||''
 const points=[['东区驿站',312,/驿站|快递站|快递柜/],['教材中心',132,/教材中心|教材站/],['图书馆',224,/图书馆/],['文印店',48,/文印|打印店|打印中心/]]
 const poi=text=>points.find(([,x,rule])=>rule.test(text))
 const canteen=Route11.names.find(n=>origin.includes(n))||''
 const dorm=decodeDorm(end)
 const startLandmark=canteen?null:poi(origin)
 const endLandmark=dorm?null:poi(end)
 const a=canteen||startLandmark?.[0]||'',b=dorm||endLandmark?.[0]||''
 const marks=[]
 if(startLandmark)marks.push({x:startLandmark[1],name:a,from:true})
 if(endLandmark&&b!==a)marks.push({x:endLandmark[1],name:b,from:false})
 const path=Route11.campusPath(canteen,dorm)
 let line=path
 if(!path&&a&&b&&a!==b){
   const first=canteen?Route11.campusPath(canteen,'1号楼').split('V153')[0]+'V153':'M'+startLandmark[1]+' 153'
   const last=dorm?Route11.campusPath('一食堂',dorm).split('V153')[1]:'H'+endLandmark[1]
   line=first+last
 }
 const summary='<div class="navTrip11"><b>'+esc(t.food)+'</b><small>'+esc(t.time)+' 前</small></div>'
 const label='<div class="mapLegend11"><span>'+esc(origin||'取餐点待定')+'</span><i>→</i><span>'+esc(end||'交接点待定')+'</span></div>'
 return summary+label+campusScene11(a,b,'view',{line,marks})+
   (!line&&a!==b?'<small class="routeMissing11">部分地点未标注，暂无完整路线</small>':!a?'<small class="routeMissing11">地点未标注</small>':'')
}
function navActions11(o,action){
 return '<div class="navActions11">'+(active(o)?navButton11(o):'')+action+'</div>'
}

function campusScene11(canteen,dorm,mode,plan=null){
 const path=plan?plan.line:Route11.campusPath(canteen,dorm)
 const pin=(xy,name,food)=>{
   const [x,y]=xy,active=name===(food?canteen:dorm)
   const action=mode==='pick'?(food?'pickFood11':'pickDorm11'):(food?'demoGPS':'mapDorm11')
   const cls=`class="mapSpot11 ${food?'eat11':'bed11'}" style="left:${x/3.6}%;top:${y/3}%"`
   const label=`<i aria-hidden="true"></i>${name}`
   return mode==='view'?`<span ${cls} data-on="${active}">${label}</span>`:
    `<button type="button" ${cls} data-do="${action}" data-id="${name}" aria-label="${mode==='pick'?(food?'取餐':'送到'):(food?'模拟到达':'预览路线至')}${name}" aria-pressed="${active}">${label}</button>`
 }
 const trees=[[9,18],[20,22],[110,18],[117,34],[243,42],[253,15],[346,21],[13,92],[102,127],[134,101],[221,110],[255,133],[351,94],[14,171],[87,177],[170,213],[267,178],[346,207],[36,246],[19,254],[138,268],[126,290],[235,246],[338,281],[350,265]]
 const buildings=[...campusSites11,...campusDorms11].map(([x,y],i)=>`<g transform="translate(${x-20} ${y-27})"><rect x="2" y="4" width="40" height="15" rx="3" fill="#769376" opacity=".27"/><rect width="40" height="14" rx="3" fill="${i<5?'#db9663':'#76a9a1'}" stroke="#fffcdf" stroke-width="1.6"/><path d="M4 6h32" stroke="#ffffff" opacity=".6" stroke-width="2"/></g>`).join('')
 return `<div class="campus11" role="group" aria-label="地图">
 <svg viewBox="0 0 360 300" aria-hidden="true">
 <rect width="360" height="300" fill="#e1edcf"/>
 <path fill="#c9e1b5" d="M0 0H360V56Q272 92 230 61T90 52T0 80ZM0 212Q50 185 120 246T300 253L360 214V300H0Z"/>
 <path d="M-5 76H365M116 76V153M244 76V153M64 0V76M294 0V76M62 110V153M180 95V153M298 110V153M-5 153H365M-5 230H365M48 153V195M136 153V195M224 153V195M312 153V195M92 153V230M180 153V230M268 153V230M78 230V300M180 230V300M282 230V300" stroke="#fffbed" stroke-width="9" fill="none"/>
 <path d="M0 153H360" stroke="#fffbed" stroke-width="16"/>
 <path d="M0 153H360" stroke="#d9cdb3" stroke-width="1.5" stroke-dasharray="5 5"/>
 <path d="M130 22C136 4 164 11 180 15S218 6 226 22S218 54 199 50S161 64 145 54S121 45 130 22Z" fill="#93d1cf" stroke="#f7fbdf" stroke-width="3"/>
 <path d="M141 27h16m-8 6h9m40 5h12" stroke="#e0f6eb" stroke-width="2.2" stroke-linecap="round"/>
 <path d="M176 6V59" stroke="#fff3c4" stroke-width="8"/><path d="M176 6V59" stroke="#be9463" stroke-width="6" stroke-dasharray="2 1"/>
 ${trees.map(([x,y],i)=>`<g transform="translate(${x} ${y})"><circle cx="2" cy="3" r="7" fill="#588760" opacity=".35"/><circle r="7" fill="${i%3?'#81b67b':'#aac86f'}"/><circle cx="-2" cy="-2" r="3" fill="#e5f6b4" opacity=".6"/></g>`).join('')}
 ${buildings}
 ${path?`<path d="${path}" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round"/><path d="${path}" fill="none" stroke="#23745d" stroke-width="4.5" stroke-linejoin="round" stroke-linecap="round"/>`:''}
 </svg>
 ${campusSites11.map((xy,i)=>pin(xy,Route11.names[i],true)).join('')}
 ${campusDorms11.map((xy,i)=>pin(xy,(i+1)+'号楼',false)).join('')}
 ${plan?plan.marks.map(p=>pin([p.x,153],p.name,p.from)).join(''):''}
 </div>`
}
function mapPanel11(t,mode){
 const food=Route11.names.includes(t.canteen)?t.canteen:''
 const dorm=mode==='loc'?t.dorm:decodeDorm(t.place)
 const dest=dorm||t.place||'交接点'
 return `<div class="mapLegend11"><span>${esc(food||(mode==='loc'?'选择食堂':'不限食堂'))}</span><i>→</i><span>${esc(dest)}</span></div>`+campusScene11(food,dorm,mode)
}
function taskMap11(t,edit=false){
 return `<details class="mapFold11" data-proof="campus"><summary>${icon('pin')}地图</summary><div id="taskMap11">${mapPanel11(t,edit?'pick':'view')}</div></details>`
}

function locationPage(){
 return row(btn('‹ 返回','locBack'),btn('关闭定位','stopGPS'))+
 `<section class="sheet11"><div id="gpsState"></div>${row('<b>我的宿舍 · '+myInfo().building+' 号楼</b>',btn('接单设置 ›','pref'))}</section>
 ${row('<h2>地图</h2>',btn('食堂外','demoGPS','食堂外'))}<div id="campusLocation11"></div>
 <h2>现场定位</h2><section class="sheet11 form11">
 <div class="pair11">${selector('site11','食堂',places,gps.status.name)}${selector('radius11','范围',[[50,'50 米'],[80,'80 米'],[120,'120 米']],80)}</div>
 ${btn('标定当前位置','calibrate','','plain wide')}<div id="sites11"></div>${btn('开启设备定位','watchGPS','','primary wide')}</section>`
}
function showGPS(){
 if(!$('gpsState'))return
 const g=gps.status
 const campus=$('campusLocation11')
 const dest=previewDorm11||myInfo().building+'号楼'
 const key=[g.name,dest].join('/')
 if(campus&&campus.dataset.route!==key){
   campus.innerHTML=mapPanel11({canteen:g.name,dorm:dest},'loc')
   campus.dataset.route=key
 }
 $('gpsState').innerHTML='<b>'+esc(g.mode==='demo'?'演示 · '+g.message:g.message)+'</b>'+(g.name?routeStatus():'')
 $('sites11').innerHTML=Route11.names.filter(n=>g.sites[n]).map(n=>row(small(n+' · '+g.sites[n].radius+' 米'),btn('移除','removeSite',n))).join('')
 document.querySelectorAll('[data-do="demoGPS"]').forEach(b=>b.setAttribute('aria-pressed',String(g.mode==='demo'&&b.dataset.id===g.message)))
}
function updateRoute(){
 if(!state)return
 const g=gps.status,p=myInfo(),all=matched(),list=all.filter(o=>!skipped.has(keyOf(o)))
 const mount=$('route11')||$('gpsState')
 if(mount?.id==='route11'){
  const label=g.mode==='demo'?'演示 · '+g.message:g.mode==='gps'?g.name||g.message:'食堂定位'
  const summary=!p.enabled?'已暂停':g.name?(list.length?'同楼 '+list.length+' 单':all.length?'已跳过匹配单':'同楼暂无待接单'):g.mode==='off'?'开启顺路提醒':''
  mount.innerHTML=`<button type="button" data-do="locate" class="gpsBar">${icon('pin')}<b>${esc(label)}</b><small>${esc(summary)}</small> ›</button>`
 }
 const host=$('routeAsk');if(!host)return
 if(mount&&mount.nextElementSibling!==host)mount.after(host)
 const current=list[0]
 const hide=app.hidden||!mount||!current||document.hidden||page!=='location'&&(page!=='main'||panel||tab==='mine')||$('petChooser')?.open||document.activeElement.matches('input,select,textarea')
 if(hide){host.hidden=true;host.replaceChildren();return}
 if(!host.hidden&&host.dataset.match===keyOf(current)&&host.childElementCount&&host.dataset.rev===String(current.rev))return
 host.hidden=false;host.dataset.match=keyOf(current);host.dataset.rev=current.rev
 const o=current
 host.innerHTML=`<div class="routeTop"><b>顺路带一份？</b><small>${g.mode==='demo'?'模拟定位 · ':''}${esc(g.name)} · ${p.building} 号楼</small></div>
 <p>${esc(owner(o))}想吃${esc(o.food)}，${o.timeMode==="today"?"今日":"模拟"} ${esc(o.time)} 前送到${esc(o.place)}，跑腿费 <b>${o.fee} 积分</b>。${o.seed?'（模拟单）':''}</p>
 <div class="routeButtons">${btn('这单跳过','skipRoute',o.id)}${navButton11(o)}${btn('去确认接单 ↗','seeRoute',o.id,'primary')}</div>`
}

// 所有统计取自当前席位获准查看的事件，候选排序使用发邀请时的快照。
function screening11(o){
 const ev=o.events||[],screen=ev.find(e=>e.type==='SCREEN')?.payload
 if(!screen||!mine(o))return ''
 if(screen.virtualTotal){
 const a=ev.filter(e=>(e.type==='PASS'||e.type==='ELIGIBLE')&&e.payload),v=a.filter(e=>e.payload.virtual),r=a.filter(e=>!e.payload.virtual),iv=new Set(ev.filter(e=>e.type==='INVITE').map(e=>String(e.to))),rf=new Set([].concat(o.refused||[]).map(String)),st={offered:'报价中',counter:'协商中',accepted:'已接受',delivered:'已送达',done:'已完成',cancelled:'已取消'},x=s=>esc(String(s??'—')),bad={};
 v.filter(e=>e.type!=='ELIGIBLE').forEach(e=>{let s=String(e.payload.reason||''),k=/时段|时间|空闲/.test(s)?'时段':/楼|距离/.test(s)?'楼距':/积分/.test(s)?'积分':/暂停/.test(s)?'暂停':'其他';bad[k]=(bad[k]||0)+1});
 const status=e=>{let p=e.payload,id=String(e.from);if(e.type!=='ELIGIBLE')return'筛选不符：'+(p.reason||'未通过');if(rf.has(id))return'已婉拒';if(!iv.has(id))return'符合筛选 · 未邀请';return String(o.helper||'')===id&&st[o.stage]?st[o.stage]:(o.stage!=='open'?'本轮结束':'已邀请 · 等待回应')};
 return`<section class="agents11"><header><b>豚豚预筛 · 虚构同学</b></header><div class="flowNums11"><span><b>${x(screen.virtualTotal)}</b><small>已筛</small></span><span><b>${x(screen.virtualFit)}</b><small>符合</small></span><span><b>${x(screen.virtualTotal-screen.virtualFit)}</b><small>未通过</small></span></div><div class="reasons11">未通过原因：${x(Object.keys(bad).length?Object.entries(bad).map(([k,n])=>k+' '+n).join(' · '):'无')}</div><header><b>${o.virtualOnly?'虚拟同学邀请':'真人邀请'}</b><small>符合 ${x(o.virtualOnly?screen.virtualFit:screen.realFit)}/${x(o.virtualOnly?screen.virtualTotal:screen.realTotal)} · 已邀请 ${iv.size} · 婉拒 ${rf.size}</small></header><div class="shortlist11" style="grid-template-columns:1fr 1fr">${(o.virtualOnly?v.filter(e=>iv.has(e.from)):r).map(e=>{let p=e.payload;return`<div><b>${x(p.name||e.from)}</b><small>${x(p.building)}号楼 · ${x(p.style)}</small><em>${x(status(e))}</em></div>`}).join('')}</div><details class="proof11" data-proof="rules"><summary>虚构档案 · ${x(screen.virtualTotal)} 人</summary><div class="evidence11">${v.map(e=>{let p=e.payload;return`<div><b>${x(p.name||e.from)}</b><span>${x(p.style)} · ${x(p.building)}号楼 · 空闲 ${x(p.start)}–${x(p.end)} · 最低 ${x(p.min)} 积分 · ${x(e.type==='ELIGIBLE'?'符合':p.reason||'未通过')}</span></div>`}).join('')}</div></details></section>`;
}
 const failed=ev.filter(e=>e.type==='PASS'),counts=new Map()
 for(const {payload:{reason:r}} of failed){
  const k=r.includes('时段')?'时段不合':r.includes('跑腿费')?'酬谢偏低':r.includes('楼距')?'太远':r.includes('暂停')?'暂停接单':r.includes('上限')?'达到上限':'其他'
  counts.set(k,(counts.get(k)||0)+1)
 }
 const round=ev.filter(e=>e.type==='ROUND'&&e.payload.ids).at(-1)?.payload
 const ids=round?.ids||[],waiting=o.stage==='open',all=ev.filter(e=>e.type==='ROUND'&&e.payload.ids)
 const reply=id=>o.refused.includes(id)?'婉拒':id===o.helper?({offered:'已报价',counter:'待回应',accepted:'已接单',delivered:'已送达',done:'已完成',cancelled:'已结束'})[o.stage]:!waiting?'已停止':o.invited.includes(id)?'等回复':'已询问'
 const chips=ids.map(id=>{
  const p=round.ranked?.find(v=>v.id===id)
  const d=p?.distance??ev.find(e=>e.type==='ELIGIBLE'&&e.from===id)?.payload?.distance
  const dist=d==null||!o.dorm&&!/[1-7]号楼/.test(o.place)?'时段匹配':d===0?'同楼':'差'+d+'栋'
  return `<div><b>${esc(person(id))}</b><small>${p?.online?'在线 · ':''}${dist}</small><em class="${o.refused.includes(id)?'declined':''}">${reply(id)}</em></div>`
 }).join('')
 const candidates=ev.filter(e=>['ELIGIBLE','PASS'].includes(e.type)).sort((a,b)=>Number(a.type==='PASS')-Number(b.type==='PASS'))
 const names=all.map(t=>`<p>第 ${t.payload.round} 轮　${esc(t.payload.ids.map(person).join('、'))}</p>`).join('')
 const info=`<details class="proof11" data-proof="rules"><summary>筛选明细 · ${screen.total} 人</summary>
 ${names}
 <div class="evidence11">${candidates.map(e=>`<div><b>${esc(person(e.from))}</b><span>${esc(e.payload.reason||'符合接单条件')}</span></div>`).join('')}</div></details>`
 const breakdown=Array.from(counts,([k,v])=>k+' '+v+' 人').join(' · ')
 const head=`<div class="flowNums11"><b>${screen.total} <small>已筛选</small></b><i>›</i><b>${screen.eligible} <small>符合</small></b><i>›</i><b>${o.invited.length} <small>本轮邀请</small></b></div>`
 if(!waiting)return `<details class="recap11" data-proof="recap"><summary>预筛 ${screen.total} 人 · ${screen.eligible} 人符合 · 共邀 ${ev.filter(e=>e.type==='INVITE').length} 人</summary>${head}<div class="shortlist11">${chips}</div>${info}</details>`
 return `<section class="agents11"><header><b>${esc(owner(o))}的豚豚 · 自动预筛</b><small>${ids.length?'第 '+round.round+' 轮':'等待合适伙伴'}</small></header>${head}
 ${breakdown?`<div class="reasons11">${failed.length} 人未通过　${esc(breakdown)}</div>`:''}
 ${chips?`<div class="agentsCaption11">已向伙伴的豚豚发出邀请</div><div class="shortlist11">${chips}</div>`:''}
 <footer>${info}${o.more?btn('换一组 ›','expand'):''}</footer></section>`
}
function suggestion11(o){
 if(!mine(o)||o.stage!=='offered')return null
 const last=o.events.at(-1)
 return last?.type==='SUGGEST'&&last.payload.forOffer===o.events.at(-2)?.id?last.payload:null
}
function talks11(o){
 if(!mine(o)&&o.helper!==state.me)return ''
 const events=(o.events||[]).filter(e=>['AUTHORIZE','PUBLISH','INVITE','OFFER','COUNTER','AGREED'].includes(e.type))
 let first=events.find(e=>e.type==='AUTHORIZE')||events.find(e=>['INVITE','PUBLISH'].includes(e.type))
 const seedPublish=events.find(e=>e.type==='PUBLISH')
 if(first&&first===seedPublish){
  const p=first.payload&&typeof first.payload==='object'?first.payload:{}
  if(p.fee==null||p.place==null||p.time==null){
   first=Object.assign({},first,{
    payload:Object.assign({},p,{
     fee:p.fee==null?o.fee:p.fee,
     place:p.place==null?o.place:p.place,
     time:p.time==null?o.time:p.time
    })
   })
  }
 }
 const bids=events.filter(e=>['OFFER','COUNTER'].includes(e.type))
 if(!bids.length)return ''
 const list=first?[first,...bids]:bids
 const agreed=events.find(e=>e.type==='AGREED')
 const makeRow=(e,k)=>{
  const v=e.payload,prev=list[k-1]?.payload
  const label=e===first?'发起':e.type==='COUNTER'?'还价':list[k-1]?.type==='COUNTER'&&prev.fee===v.fee&&prev.place===v.place&&prev.time===v.time?'同意':'报价'
  const place=!prev||v.place!==prev.place||v.time!==prev.time
  return `<div class="term11"><span>${esc(e===first?owner(o):o.virtualOnly&&e.from.startsWith('V')?(o.events.find(x=>x.type==='ELIGIBLE'&&x.from===e.from)?.payload.name||'同学')+'（虚拟）':person(e.from))} · ${label}</span><small>${place?esc(v.place)+' · '+esc(v.time):'时间地点不变'}</small><b>${v.fee} 分</b></div>`
 }
 const history=list.length>4?`<details data-proof="history"><summary>更早的 ${list.length-3} 次约定</summary>${list.slice(0,-3).map(makeRow).join('')}</details>`:''
 const title=agreed?'双方已确认':o.stage==='cancelled'?'协商已结束':o.stage==='open'?'上轮未达成':owner(o)+'的豚豚 ⇄ '+helper(o)+'的豚豚'
 const next=agreed?'':o.stage==='counter'?'等'+helper(o)+'回应':o.stage==='offered'?'等'+owner(o)+'确认':''
 return `<section class="agents11 talks11"><header><b>${esc(title)}</b><small>${esc(agreed?agreed.payload.fee+' 积分 · '+agreed.payload.place:next)}</small></header>
 ${history}${list.map(makeRow).slice(history?-3:0).join('')}</section>`
}
function timeline11(o,e){
 if(o.timeMode==='today')return new Date(e.at).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hour12:false})
 const seconds=Math.max(0,Math.floor((Date.parse(e.at)-o.created)/1000))
 return seconds<1?'发单时':seconds<60?'+'+seconds+' 秒':'+'+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒'
}
function export11(o){
 // 14-3：双评完成前不得导出对方星数、评语或藏在事件里的评价文案。
 if(window.assertNoRatingLeak){
  const check=assertNoRatingLeak(o,state.me)
  if(!check.ok)throw Error('评价尚未双方公开，暂不能导出')
 }
 const list=window.Protocol11.redact(window.Protocol11.messages(o))
 if(!window.Protocol11.validate(list).ok)throw Error('消息未通过协议校验，已中止导出')
 const raw=JSON.stringify(list,null,2)
 const dlg=document.createElement('dialog')
 dlg.id='json11'
 const dismiss=()=>dlg.close()
 window.addEventListener('hashchange',dismiss,{once:true})
 dlg.addEventListener('close',()=>window.removeEventListener('hashchange',dismiss),{once:true})
 dlg.innerHTML=`<header><b>协商消息 · ${o.events.length} 条</b><button type="button" data-close>关闭</button></header><textarea readonly aria-label="订单 JSON" spellcheck="false"></textarea><div><button data-copy>复制全部</button><button data-save>下载 JSON</button></div><small role="status"></small>`
 const box=dlg.querySelector('textarea'),note=dlg.querySelector('[role=status]')
 box.value=raw
 function save(){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  a.href=url;a.download=o.id+'.json';dlg.append(a)
  try{a.click();note.textContent=''}catch{note.textContent='当前浏览器不支持下载，请复制消息。'}
  finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 }
 dlg.querySelector('[data-close]').onclick=()=>dlg.close()
 dlg.querySelector('[data-save]').onclick=save
 dlg.querySelector('[data-copy]').onclick=async()=>{
  try{await navigator.clipboard.writeText(raw);note.textContent='已复制全部 '+o.events.length+' 条消息'}
  catch{box.focus();box.select();box.setSelectionRange(0,raw.length);note.textContent='已全选，长按文本或按 Ctrl+C 复制。'}
 }
 dlg.onclose=()=>dlg.remove()
 document.body.append(dlg);dlg.showModal();save()
}

function journalHTML(journal,o){
 const visible=journal.slice().reverse().filter(e=>e.label&&!['ASK','ELIGIBLE','PASS'].includes(e.type))
 return `<section class="sheet11 chats11">${row('<h2>协商消息</h2>',btn('导出消息 JSON','export'))}${visible.map(e=>{
 const from=String(e.from).replace('owner:',''),self=state.me===from
 const name=self?(String(e.from).startsWith('owner:')?'我':'我的豚豚'):from===o.owner?owner(o)+'的豚豚':from===o.helper?helper(o)+'的豚豚':byId(from)?person(from)+'的豚豚':'互助进度'
 return `<div class="chat11 ${self?'self11':''}"><small>${esc(name)}　${timeline11(o,e)}</small><p>${esc(e.label)}</p></div>`
 }).join('')}</section>`
}
function missing(t){
 if(!t.food||/^(饭|份饭|午饭|晚饭|吃的|一份饭)$/.test(t.food))return ['food','想吃点什么？','例如，热干面']
 if(!t.place)return ['place','在哪里碰面呢？','例如，3号楼南门']
 if(!t.time)return ['time','几点前送到？','例如，十二点三十分']
 if(t.fee===''||t.fee==null)return ['fee','愿意给多少跑腿积分？','例如，5 积分']
}
function askMissing(){
 const [field,q,tip]=missing(form)
 return row(btn('‹ 返回修改','editRaw'),small('补充委托'))+`<div class="compose11 form11"><p>${esc(line)}</p><h2>${q}</h2><input id="reply11" aria-label="${q}" placeholder="${tip}" maxlength="70">${btn('告诉豚豚','answer',field,'primary wide')}${btn('直接填卡','manual','','plain wide')}</div>`
}
function reply(field){
 const v=$('reply11').value.trim()
 if(!v||/(?:\d[ -]?){7}|电话|微信|宿舍号|寝室号|房间号|课表/.test(v))throw Error('请使用虚拟信息补充委托')
 const parsed=MealParser.parse(field==='fee'?'跑腿费'+v:field==='place'?'送到'+v:field==='food'?'带一份'+v:v)
 const value=parsed[field]
 if(!value&&value!==0)throw Error('没听清，请换个说法或直接填卡')
 form[field]=value
 if(parsed.canteen)form.canteen=parsed.canteen
 if(field==='place')form.dorm=decodeDorm(value)
 for(const k of ['place','time','fee'])if((form[k]===''||form[k]==null)&&parsed[k]!==''&&parsed[k]!=null)form[k]=parsed[k]
 form.dorm=decodeDorm(form.place)
 page=missing(form)?'ask':'compose';render(true)
}
function openPref(){page='pref';render(true)}
async function savePref(){
 const cat=Campus.readTypes($('interest11'))
 if(!cat)return
 const data={op:'settings',types11:cat,interest:cat==='不限类型'?myInfo().interest||'带饭':cat.split('、')[0],willing:Number($('willing11').value),enabled:$('enabled11').checked}
 for(const k of ['building','min','maxDaily','distance'])data[k]=Number($(k+'11').value)
 data.start=0;data.end=24
 pending=true
 try{const updated=await request(data);write('tunt.find.types',cat);setState(updated);if(location.hash==='#prefs'){location.hash=$('springBack')?.hash||'mine';return}page='location';previewDorm11='';render(true);notify('接单偏好已保存')}finally{pending=false}
}



function steps11(stage,autoMatch=true){
 const step=({open:1,offered:2,counter:2,accepted:3,delivered:3,done:3})[stage]||0
 if(stage==='cancelled')return ''
 return '<ol class="steps11">'+['一句话委托',autoMatch?'豚豚预筛':'等待接单','双方确认','签收互评'].map((v,i)=>`<li class="${i<step||stage==='done'?'past':i===step?'now':''}"><i>${i<step||stage==='done'?'✓':i+1}</i>${v}</li>`).join('')+'</ol>'
}
const peers11=(s=state)=>(s?.people||[]).filter(p=>p.online&&p.id!==s?.me)
function pairText(s=state){const on=peers11(s);return on.length?'在线伙伴 · '+on.map(p=>p.name).join('、'):'虚拟同学 · 20 人'}
const sendLabel11=()=>auto?'急需 · 立即派单':'普通 · 先问附近同学'
function mealCard11(o){
 const title=mine(o)?(o.target?'指定 '+person(o.target):'我的发布'):owner(o)+' 的委托'
 const stateText=o.refused?.includes(state.me)?'已拒绝':status(o)
 const can=o.stage==='open'&&!mine(o)&&!o.refused?.includes(state.me)&&!rule(o)
 return `<article class="mealCard">${row('<span class="by11">'+esc(title)+(o.seed?' · 模拟':'')+'</span>','<small class="flag">'+esc(stateText)+'</small>')}${row('<strong>'+esc(o.food)+'</strong>',fee(o))}${details(o)}${row(small(o.helper?'接单人 · '+helper(o):o.target?'指定邀请':o.auto?'豚豚委托':'广场请求'),navActions11(o,btn(can?(invitesMe(o)?'回应邀请 ›':'接单 ↗'):'查看详情 ›',can&&!invitesMe(o)?'take':'detail',o.id,can?'primary':'plain')))}</article>`
}

let rankForm,rankList=[],matchPreview=null
const resume15='campus.return15'
app.addEventListener('input',e=>{if(kind==='errand'&&e.target.id!=='approve')spSession.removeItem(resume15)})
let reload15=window.performance?.getEntriesByType?.('navigation')?.[0]?.type==='reload'&&location.hash==='#errand'
function home(){
 if(kind==='meal'){
   const list=personalOrders().filter(o=>o.kind!=='errand'&&(mine(o)||o.helper===state.me?active(o)||o.stage==='done'&&!o.ratings[state.me]:o.stage==='open'&&!o.refused.includes(state.me)))
   const first=list[0]
   return `<div class="intro11"><h2>今天想吃点什么？</h2><small>${clock()?'今日 · 设备时间':'模拟时段'}</small></div>
   <div class="compose11"><textarea id="raw" aria-label="带饭委托" rows="3" maxlength="220" placeholder="餐品、地点、时间和跑腿费">${esc(line)}</textarea>
   <div class="choices">${btn('午餐','sample',example)}${btn('饮品','sample','帮我从一食堂带一杯冰美式，送到图书馆东门，16:30前到，跑腿费3积分')}${btn('早餐','sample','帮我从西区食堂带一份豆浆油条，送到1号楼南门，07:40前到，跑腿费3积分')}</div>
   ${modes()}${btn('整理任务卡 ↗','parse','','primary wide')}</div>`+
   campusEntry11()+(gps.status.mode!=='off'?'<div id="route11"></div>':'')+
   (first?steps11(first.stage,first.auto)+'<h2>待跟进 · '+list.length+'</h2>'+card(first)+(list.length>1?btn('全部互助进度 ›','progress','','plain wide'):''):steps11('',auto)+row('',btn('查看互助进度 ›','progress')))
 }

 const e=kind==='errand',open=state.orders.filter(o=>(o.kind||'meal')===kind&&involved(o)&&active(o))
 const a=e?[['快递','驿站公共柜台取快递，送到3号楼南门，今天18:00前，4积分，取件信息当面核对'],['教材','图书馆服务台取预约教材，送到2号楼南门，今天19:00前，4积分'],['打印','文印店取打印好的两份课件，送到图书馆东门，今天17:30前，5积分']]:[['午餐','二食堂一荤一素，送到3号楼南门，今天18:00前，5积分'],['饮品','一杯冰美式，送到图书馆东门，今天16:30前，2积分'],['早餐','一份豆浆油条，送到1号楼南门，明早07:40前，3积分']]
 return (e?row('<h2>顺路帮忙办件事</h2>',btn('分轮匹配 ↗','match15','','primary')):row('<h2>今天想吃点什么？</h2>'))+
 `<div class="compose11"><textarea id="raw" aria-label="${e?'顺路跑腿委托':'带饭委托'}" rows="2" maxlength="220" placeholder="${e?'事项、取件点、交接点、时间和积分；勿填真实取件码':'餐品、地点、时间和积分'}">${esc(line)}</textarea><div class="choices">${a.map(x=>btn(x[0],'sample',x[1])).join('')}</div>${modes()}${btn('整理任务卡 ↗','parse','','primary wide')}</div>`+
 row('<h2>进行中</h2>')+(open.length?open.map(card).join(''):`<div class="welcome11">${row('<span>'+(e?'顺路帮同学搭把手':'顺路帮同学带份饭')+'</span>',btn('去接单 ›','square'))}</div>`)
}
function modes(){
 return chips([['auto','急需 · 分轮扩圈'],['public','普通 · 无人接进广场']],auto?'auto':'public','mode')
}
function fields(t,offer=false){
 if((offer?getOrder(orderId)?.kind:kind)!=='errand')return mealFields11(t,offer)
 const e=(offer?t.kind:kind)==='errand',input=(label,id,type,value,attrs='')=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value)}" ${attrs}></label>`
 return `<div class="form11">${offer?'<strong>'+esc(t.food)+'</strong>'+(t.pickup?small('取件点 · '+t.pickup):''):input(e?'事项 / 物品':'餐品','food','text',t.food,`maxlength="60" placeholder="${e?'如 快递、教材或打印文件':'如 一荤一素，少辣'}"`)}${e&&!offer?input('取件点 · 必填公共地点','pickup','text',t.pickup||'','required maxlength="48" placeholder="如 驿站公共柜台，禁止真实取件码"'):''}${input('目标地点 · 公共交接点','place','text',t.place,'maxlength="48" placeholder="如 3 号楼南门"')}${offer?small(loc(t)):`<label>宿舍位置<select id="dorm"><option value="">不展示楼栋</option>${Array.from({length:7},(_,k)=>`<option value="${k+1}号楼" ${t.dorm===(k+1)+'号楼'?'selected':''}>${k+1} 号楼</option>`).join('')}</select></label>`}<div class="pair11">${input(e?'最晚完成':'最晚送达','time','time',t.time)}${input(e?'谢礼 · 积分':'跑腿费 · 积分','fee','number',t.fee,'min="0" max="50" step="1"')}</div></div>`
}
function mealFields11(t,offer=false){
 const input=(label,id,type,value,attrs='')=>`<label>${label}<input id="${id}" type="${type}" value="${esc(value)}" ${attrs}></label>`
 return `<div class="form11">${offer?'<strong>'+esc(t.food)+'</strong>':input('餐品','food','text',t.food,'maxlength="60"')}${offer?small(t.canteen||'不限食堂'):canteenSelect(t.canteen)}${input('目标地点 · 公共交接点','place','text',t.place,'maxlength="48" placeholder="如 3 号楼南门"')}${offer?small(loc(t)):`<label>宿舍位置<select id="dorm"><option value="">不展示楼栋</option>${Array.from({length:7},(_,k)=>`<option value="${k+1}号楼" ${t.dorm===(k+1)+'号楼'?'selected':''}>${k+1} 号楼</option>`).join('')}</select></label>`}<div class="pair11">${input((offer?getOrder(orderId)?.timeMode==='today':clock())?'今日最晚送达':'模拟最晚送达','time','time',t.time)}${input('跑腿费 · 积分','fee','number',t.fee,'min="0" max="50" step="1"')}</div></div>`
}
function compose(){
 const e=kind==='errand'
 if(e&&rankForm!==form){
  rankForm=form
  const ok=r=>{const p=byId(r.id)||r;return r.id!==state.me&&p.available!==false&&p.free!==false&&!p.unavailable&&!p.busy&&p.status!=='busy'}
  rankList=(window.rank(form,prefs())||[]).filter(ok).slice(0,3)
 }
 const rec=e?`<section class="sheet11">${row('<h3>顺路伙伴</h3>',btn('刷新推荐','rerank'))}${rankList.length?rankList.map(r=>row('<span>'+esc(r.name)+' '+small(r.near+' · '+r.score+'分')+'</span>',btn(Spring.partners.starred(r.id)?'已星标':'星标','pick',r.id))).join(''):empty('暂无可用伙伴')}${btn('分轮询问 · 每轮最多 3 人 ↗','match15','','plain wide')}</section>`:''
 return row('<h2>'+(e?'核对顺路跑腿':'核对带饭请求')+'</h2>',btn('返回修改','back'))+`<div class="compose11">${modes()}${fields(form)}${e?rec:taskMap11(form,true)}<label class="consent11"><input id="approve" type="checkbox">同意共享上述地点、约定见面并冻结积分</label>${btn(sendLabel11(),'publish','','primary wide')}</div>`
}

function peerScore(id){
 const score=Spring.partners.creditText(state.people.find(p=>p.id===id))
 return score?'<span class="trust14">信用 '+score+'</span>':''
}
function mailbox(){
 const rows=state.inquiries||[],invites=window.Diary16?.pending(state.appointments)||''
 if(!rows.length)return invites
 return invites+'<section class="mail12"><h3>资料问询</h3>'+rows.map(q=>{
 const received=q.to===state.me,other=received?q.from:q.to
 const who=person(other),key=Guard12.fields.find(f=>f.key===q.field)?.label
 const response=q.status==='pending'?(received?'<div class="flex"><small>仅本次 · '+esc(Guard12.infoValue(q.field,state.people.find(p=>p.id===state.me)))+'</small>'+btn('保密','declineInfo',q.id)+btn('同意','allowInfo',q.id,'primary')+'</div>':'<small>待对方确认</small>'):'<p>'+esc(q.status==='private'?'不透露':q.answer)+'</p>'
 return '<article><b>'+esc(received?who+' 想知道你的'+key:'询问 '+who+' 的'+key)+'</b>'+response+'</article>'
 }).join('')+'</section>'
}
let picked=null,picking=false,priority='少绕路'
const taskKey=o=>o.id+'@'+o.rev
function pickControl(list){
 return '<div class="pick14"><select id="pickPriority" aria-label="挑单偏好">'+['少绕路','积分优先','偏好优先'].map(k=>'<option '+(priority===k?'selected':'')+'>'+k+'</option>').join('')+'</select>'+btn(picking?'正在挑选…':'让豚豚挑一单','pickOne','','primary')+'</div>'
}
async function pickOne(){
 if(picking)return
 const items=smartList().filter(x=>!zone||x.o.dorm===zone).slice(0,12)
 if(!items.length)return notify('当前没有可选请求')
 priority=$('pickPriority').value
 picking=true;picked=null;render()
 const choice=priority
 try{
 const result=await Spring.choose({kind:'pick',priority:choice,orders:items.map(x=>x.summary)})
 if(choice!==priority||filter!=='fit'||tab!=='square')return
 const selected=items[result.index],key=taskKey(selected.o)
 const fresh=await request({op:'list'})
 setState(fresh)
 if(!smartList().some(m=>taskKey(m.o)===key))throw Error('订单状态有变化，请重新选择')
 await Campus.negotiate(selected.o)
 }finally{picking=false;if(tab==='square'&&page==='main')render()}
}


function smartList(){
 const me=state?.people?.find(p=>p.id===state.me)
 if(!me)return []
 const privacy=privacyNow()
 return state.orders.filter(o=>(!o.seed||o.student)&&!o.talk&&(!o.onHold||!o.seed)&&o.owner!==state.me&&o.stage==='open'&&!o.refused.includes(state.me)&&!privacy.blocked.includes(o.owner)&&
 (!o.target||o.target===state.me)&&(!o.auto||invitesMe(o))&&
 (!(o.target||o.auto)||(Protocol11.validInvite(o.inbox11,o,state.me)))&&!MealSquare.reason(state,{...o,auto:true},state.me)&&Guard12.required(o,'helper').every(k=>privacy[k]!==false))
 .map(o=>{
 const info=rank.score({...me,interest:Guard12.infoValue('likes',me),willing:me.willing??55+Number(me.id.slice(1))*7%36},o,{credit:state.creditScores})
 const trust=state.people.find(p=>p.id===(o.student||o.owner))?.helpScore
 const score=info.parts[0]+info.parts[1]+info.parts[2]+(Number.isFinite(trust)?Math.round(trust/5):0)
 const why=[info.near,'时段合适',info.like?'符合偏好':o.fee+' 积分达标',Number.isFinite(trust)?'对方信用 '+trust+' 分':''].filter(Boolean).join(' · ')
 return {o,score,why,summary:{category:rank.category(o),fee:o.fee,like:info.like,distance:info.distance===null?'未知':info.distance<2?'近':info.distance<4?'中':'远'}}
 }).sort((a,b)=>b.score-a.score||b.o.created-a.o.created)
}
function square(){
 const s=state
 const sets={all:o=>!mine(o)&&!o.target&&!o.auto&&o.stage==='open'&&!o.refused?.includes(s.me),invite:invitesMe,sent:mine,taken:o=>o.helper===s.me}
 const matched=smartList()
 let list=(filter==='fit'?matched.map(m=>m.o):s.orders.filter(sets[filter])).filter(o=>!zone||o.dorm===zone)
 if(filter!=='fit'||sort!=='smart')list.sort((a,b)=>sort==='fee'?b.fee-a.fee:sort==='time'?a.time.localeCompare(b.time):b.created-a.created)
 if(filter==='fit'&&picked)list.sort((a,b)=>Number(taskKey(b)===picked.key)-Number(taskKey(a)===picked.key))
 const head='<div class="fitTitle"><b>按我的接单偏好</b><a href="#prefs">调整偏好 ›</a></div>'
 return '<div id="route11"></div>'+chips([['fit','适合我'],['all','公开'],['invite','邀请'],['sent','我发的'],['taken','我接的']],filter,'filter')+
 (filter==='fit'?head+(list.length?pickControl(list):''):'')+
  `<div class="filters11"><select id="zone" aria-label="宿舍位置"><option value="">全部楼栋</option>${Array.from({length:7},(_,k)=>`<option value="${k+1}号楼" ${zone===k+1+'号楼'?'selected':''}>${k+1} 号楼</option>`).join('')}</select><select id="sort11" aria-label="排序">${[...(filter==='fit'?[['smart','匹配优先']]:[]),['recent','最新发布'],['time','送达时间'],['fee','跑腿费优先']].map(([k,t])=>`<option value="${k}" ${sort===k?'selected':''}>${t}</option>`).join('')}</select></div>`+
 (list.length?list.map(o=>{
 const why=filter==='fit'?matched.find(x=>x.o===o)?.why:''
 return why?'<section class="fitOrder"><div class="fitWhy">'+(picked?.key===taskKey(o)?'<b>Agent 推荐 · '+esc(picked.choice)+'</b><br>':'')+esc(why)+'</div>'+card(o)+'</section>':card(o)
 }).join(''):empty(filter==='fit'?'暂时没有符合偏好的请求':'这里暂时没有请求'))
}


function parse(line){
 const s=line.replace(/[零一二三四五六七八九十两]+(?=点|时|元|块|积分|号楼)/g,a=>{let ns='零一二三四五六七八九';a=a.replaceAll('两','二');if(!a.includes('十'))return a.length===1?ns.indexOf(a):a;const [x,y]=a.split('十');return (x?ns.indexOf(x):1)*10+(y?ns.indexOf(y):0)}).replace(/：/g,':').replace(/，/g,',')
 const when=s.match(/(\d{1,2})(?::|点|时)(半|\d{1,2})?/)
 const fee=s.match(/(?:跑腿费|小费|辛苦费|愿意付|给你|给|付|奖励|报酬)\s*(\d+(?:\.\d+)?)/)||s.match(/(\d+(?:\.\d+)?)\s*(?:积分|元|块|分报酬)/)
 const place=s.match(/(?:送到|送至|带到|拿到|放在|送来|到)\s*([^,。!！\s]+?)(?=,|。|！|\s|$|\d{1,2}[:点时]|跑腿费)/)||s.match(/([一二三四五六七八九十\d]+号?楼(?:下|[东南西北]门|门口)?)/)
 let food=s.match(/(?:带|买|要|来|取)(?:一下|个|一份|一杯|一碗|份)?\s*([^,。!！]+?)(?=送到|送至|带到|拿到|放在|跑腿费|,|。|！|$)/)?.[1]||s.split(',')[0]
 let hour=when?+when[1]:0
 if(hour<12&&/下午|晚/.test(s))hour+=12
 food=food.replace(/(?:到)?\d+号楼.*$/,'').replace(/\d+[:点时].*$/,'').trim();return {food,place:place?.[1]||'',time:when?String(hour).padStart(2,'0')+':'+String(when[2]==='半'?30:+when[2]||0).padStart(2,'0'):'',fee:fee?+fee[1]:''}
}


function memberState(p){
 const history=state.orders.filter(involved)
 if(history.some(o=>o.helper===p.id&&['accepted','delivered'].includes(o.stage)))return 'taken'
 if(history.some(o=>o.refused?.includes(p.id)))return 'passed'
 if(history.some(o=>o.helper===p.id&&o.stage==='done'))return 'taken'
 return 'free'
}
function members(pick=false){
 const people=state.people.filter(p=>p.id!==state.me&&!prefs().blocked.includes(p.id)).sort((a,b)=>Number(b.online)-Number(a.online))
 const groups=[['free','可接单'],['taken','已接单'],['passed','拒绝接单']]
 const shown=people.filter(p=>(term?p.name.includes(term)||p.id.includes(term.toUpperCase()):memberState(p)===section))
 return (pick?row('<h2>星标朋友</h2>',btn('返回','finishPick')):'')+
 chips(groups.map(([k,t])=>[k,t+' '+people.filter(p=>memberState(p)===k).length]),section,'section')+
 `<input type="search" autocomplete="off" id="query11" placeholder="搜索所有伙伴的昵称" aria-label="搜索所有伙伴的昵称" value="${esc(term)}"><div class="roster11">`+
 (shown.slice(0,limit).map(p=>`<div class="mr member">${personIcon(p.id)}<div class="stretch"><strong>${esc(p.name)}</strong> ${peerScore(p.id)}<br>${small((p.online?'在线':p.registered?'离线':p.style+'型')+' · '+p.min+' 分起')}</div>${btn(Spring.partners.starred(p.id)?'已星标':'星标',pick?'pick':'invite',p.id,'plain')}${!pick&&p.online?'<div class="ask12"><select id="ask-'+esc(p.id)+'" aria-label="询问'+esc(p.name)+'的资料">'+Guard12.fields.map(f=>'<option value="'+f.key+'">'+f.label+'</option>').join('')+'</select>'+btn('问一问','askInfo',p.id)+'</div>':''}</div>`).join('')||empty(term?'没有找到这位伙伴':section==='taken'?'还没有伙伴接单':section==='passed'?'暂时没有人拒单':'暂无可接单的伙伴'))+
 (shown.length>limit?btn('展开更多','more','','plain wide'):'')+'</div>'
}
function candidates(o){
 if(o.kind!=='errand')return mealCandidates11(o)
 const blocked=prefs().blocked
 const ranked=window.rank(o,prefs())
 const pool=state.people.filter(p=>p.id!==state.me&&!p.registered&&!blocked.includes(p.id)&&(!o.target||p.id===o.target)&&!o.refused.includes(p.id))
 const sorted=pool.filter(p=>p.start<=+o.time.slice(0,2)&&p.end>+o.time.slice(0,2)&&p.min<=o.fee)
 const order=p=>{const i=ranked.findIndex(r=>r.id===p.id);return i<0?1000:i}
 return sorted.sort((a,b)=>order(a)-order(b))
}
function mealCandidates11(o){
 const blocked=prefs().blocked
 return state.people.filter(p=>p.id!==state.me&&!p.registered&&!blocked.includes(p.id)&&(!o.target||p.id===o.target)&&!o.refused.includes(p.id)&&(!o.auto||o.invited.includes(p.id))&&!rule(o,p.id))
 .sort((a,b)=>Math.abs(a.building-parseInt(o.dorm||0))-Math.abs(b.building-parseInt(o.dorm||0)))
}
function simulated(o){
 const list=candidates(o)
 if(!list.length){
  if(o.target&&byId(o.target)?.registered)return empty('等待'+person(o.target)+'回应')
  if(o.target)return row(small('不符合对方设定的时段或积分'),btn('模拟拒单','declineSim',o.target))
  return ''
 }
 if(round*3>=list.length)round=0
 const batch=list.slice(round*3,round*3+3)
 return `<section class="sheet11">${row('<h2>模拟接单</h2>',list.length>3?btn('换一组 ›','next'):small('虚拟伙伴'))}${batch.map(p=>row(personIcon(p.id)+'<div class="stretch"><b>'+esc(p.name)+'</b><br>'+small(p.building+' 号楼 · '+p.min+' 积分起')+'</div>',btn('拒绝','declineSim',p.id)+btn('接单','sim',p.id,'primary'))).join('')}</section>`
}
function quoteForm(o){
 return row('<h2>'+(editingCounter?'修改约定':sim?esc(person(sim))+' · 模拟接单':'确认接单')+'</h2>',btn('返回','orderBack'))+
 `<section class="compose11">${small(owner(o)+' 的委托') }${o.seed?'<h2>'+esc(o.food)+'</h2>'+details(o)+fee(o):fields(quote,true)}${navButton11(o)}${btn(editingCounter?'确认新地点、时间和积分，发回协商':o.seed?'确认见面与积分，接下此单':'同意交接与积分，发送约定','offer','','primary wide')}</section>`
}
function mealOrder11(o){
 if(!o)return empty('请求已结束或已被接走')+btn('返回','back','','plain wide')
 const isOwner=mine(o),isHelper=o.helper===state.me
 let actions=''
 if(o.stage==='open'){
  if(isOwner)actions=btn('撤回请求并退回积分','cancel','','plain wide')
  else if(o.refused.includes(state.me))actions=empty('已拒绝接单')
  else actions=(rule(o)?'<p class="rule11">'+esc(rule(o))+'</p>'+btn('调整接单设置','pref','','plain wide'):btn('接单','take',o.id,'primary wide'))+btn('拒绝接单','pass','','plain wide')
 }
 if(o.stage==='open'&&!isOwner&&invitesMe(o)&&!o.refused.includes(state.me)&&!rule(o)){
   actions=`<div class="idea11"><b>${esc(person(state.me))}的豚豚</b>　已核对你的接单时段、楼距和最低积分。愿意帮${esc(owner(o))}带一份吗？</div>`+actions
 }
 if(o.stage==='offered'&&isOwner)actions=`<section class="sheet11"><b>${esc(helper(o))} 的约定</b>${details({...o.proposal,timeMode:o.timeMode})}${fee(o.proposal)}${btn('确认时间、见面地点和积分','accept','','primary wide')}${btn('再商量一下','counterEdit','','plain wide')}${btn(o.virtualOnly?'换一位虚拟同学':'不同意，返回待接单','reject','','plain wide')}</section>`
 if(o.stage==='counter'){
  actions=`<section class="sheet11"><b>${esc(owner(o))} 的新提议</b>${details({...o.proposal,timeMode:o.timeMode})}${fee(o.proposal)}${isHelper||isOwner&&o.simulated?btn(o.simulated?'模拟伙伴回复':'回应新提议','revise','','primary wide')+btn('不方便接单',o.simulated?'declineSim':'pass',o.helper,'plain wide'):small(' 等待回应')}</section>`
 }
 if(isOwner&&['counter','offered'].includes(o.stage))actions+=btn('撤回并退回积分','cancel','','plain wide')
 if(o.stage==='accepted'&&(isHelper||o.simulated&&isOwner))actions=btn(isHelper?'我已送达':'模拟伙伴送达',isHelper?'deliver':'simulateDeliver','','primary wide')
 if(o.stage==='delivered'&&isOwner)actions=btn('确认签收并支付 '+o.fee+' 积分','receive','','primary wide')
 if(o.stage==='done'&&(isOwner||isHelper)){
  actions=`<a class="diaryLink" href="#diary/${encodeURIComponent(o.id+'@'+state.me)}">查看豚豚日记 ›</a><section class="sheet11"><h2>双方互评</h2>${Object.entries(o.ratings).map(([k,v])=>row('<b>'+esc(k===state.me?'我':(isOwner?helper(o):owner(o)))+'</b>',esc('★'.repeat(v.stars)+' '+v.note))).join('')}`+
  (o.ratings[state.me]?'':`<select id="stars11" aria-label="评分">${[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' 星</option>').join('')}</select><input id="note11" maxlength="70" placeholder="写下评价">${btn('提交评价','rate','','primary wide')}`)+'</section>'
  actions+='<div class="choices">'+btn('查看互评信用 ›','crOpen')+'</div>'+(o.ratings[state.me]&&o.peerRated?'':small('双方提交后互相可见'));
 }
 const journal=(o.events||[]).filter(e=>e.label)
 const screen=screening11(o),talks=talks11(o)
 const advice=suggestion11(o)
 const prompt=advice?`<div class="idea11"><b>豚豚建议</b>　${advice.base} 和 ${advice.offer} 分取中间价${btn('拟一份 '+advice.fee+' 分还价 ›','suggest',advice.forOffer)}</div>`:''
 const offered=['offered','counter'].includes(o.stage)
 const agreed=['accepted','delivered','done'].includes(o.stage)
 return row(btn('‹ 返回','back'),small(status(o)))+steps11(o.stage,!!o.auto)+
  `<article class="mealCard orderBrief11">${row('<strong>'+esc(o.food)+'</strong>',fee(o))}${details(o)}<small>${esc(owner(o))} · ${agreed?'已约定':offered?'原委托':o.target?'指定 '+esc(person(o.target)):o.auto?'豚豚委托':'请求广场'}${o.helper?'　接单人 '+esc(helper(o)):''}</small></article>`+
  (active(o)&&!isOwner?'<div class="navDetail11">'+navButton11(o)+'</div>':taskMap11(o))+
  (offered?talks+prompt+actions+screen:agreed?actions+talks+screen:screen+talks+
  (isOwner&&o.stage==='open'&&!o.auto?simulated(o):'')+actions)+
 (journal.length?journalHTML(journal,o):'')
}
function order(o){
 if(o?.kind!=='errand')return mealOrder11(o)
 if(!o)return empty('请求已结束或已被接走')+btn('返回','back','','plain wide')
 const isOwner=mine(o),isHelper=o.helper===state.me
 let actions=''
 if(o.stage==='open'){
  if(isOwner)actions=btn('撤回请求并退回积分','cancel','','plain wide')
  else if(o.refused.includes(state.me))actions=empty('已拒绝接单')
  else actions=btn('接单','take',o.id,'primary wide')+btn('拒绝接单','pass','','plain wide')
 }
 if(o.stage==='offered'&&isOwner)actions=`<section class="sheet11"><b>${esc(helper(o))} 的约定</b>${details(o.proposal)}${fee(o.proposal)}${btn('确认时间、见面地点和积分','accept','','primary wide')}${btn('不同意，返回待接单','reject','','plain wide')}</section>`
 if(o.stage==='accepted'&&(isHelper||o.simulated&&isOwner))actions=btn(isHelper?'我已送达':'模拟伙伴送达',isHelper?'deliver':'simulateDeliver','','primary wide')
 if(o.stage==='delivered'&&isOwner)actions=btn('确认签收并支付 '+o.fee+' 积分','receive','','primary wide')
 if(o.stage==='done'&&(isOwner||isHelper)){
  actions=`<a class="diaryLink" href="#diary/${encodeURIComponent(o.id+'@'+state.me)}">查看豚豚日记 ›</a><section class="sheet11"><h2>双方互评</h2>${Object.entries(o.ratings).map(([k,v])=>row('<b>'+esc(k===state.me?'我':(isOwner?helper(o):owner(o)))+'</b>',esc('★'.repeat(v.stars)+' '+v.note))).join('')}`+
  (o.ratings[state.me]?'':`<select id="stars11" aria-label="评分">${[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' 星</option>').join('')}</select><input id="note11" maxlength="70" placeholder="写下评价">${btn('提交评价','rate','','primary wide')}`)+'</section>'
  actions+='<div class="choices">'+btn('查看互评信用 ›','crOpen')+'</div>'+(o.ratings[state.me]&&o.peerRated?'':small('双方提交后互相可见'));
 }
 const journal=(o.events||[]).filter(e=>e.label)
 return row(btn('‹ 返回','back'),small(status(o)))+`<article class="mealCard">${row('<b>'+esc(owner(o))+' 的委托</b>',small(o.target?'指定 '+person(o.target):'请求广场'))}${row('<strong>'+esc(o.food)+'</strong>',fee(o))}${details(o)}${o.helper?row(small('接单人'),esc(helper(o))):''}${isOwner&&o.refused.length?row(small('拒绝接单'),esc(o.refused.map(person).join('、'))):''}</article>`+(active(o)?'<div class="navDetail11">'+navButton11(o)+'</div>':'')+actions+
 (isOwner&&o.stage==='open'?simulated(o):'')+
 (journal.length?`<section class="sheet11">${row('<h2>互助进度</h2>',btn('导出 JSON','export'))}${journal.slice().reverse().map(e=>row(small(new Date(e.at).toTimeString().slice(0,5)),'<span class="stretch">'+esc(e.label)+'</span>')).join('')}</section>`:'')
}
function capture(){
 if($('raw'))line=$('raw').value
 const t=page==='quote'?quote:form
 if(t&&$('place')){
  if($('canteen'))t.canteen=$('canteen').value
  if($('pickup'))t.pickup=$('pickup').value.trim()
  if($('food'))t.food=$('food').value.trim()
  if($('dorm'))t.dorm=$('dorm').value
  t.place=$('place').value.trim();t.time=$('time').value;t.fee=$('fee').value===''?'':Number($('fee').value)
 }
}
let kind='meal'
const samples={meal:example,errand:'教材中心取教材，送到图书馆门口，16:30前到，跑腿费5积分'},drafts={meal:{line,form},errand:{line:samples.errand,form:null}}
function remember(s){window.captureJournal?.(s)}
window.syncJournal=async()=>{
 await refreshPage()
 if(location.hash==='#diary')window.Diary16?.schedule()
}
function render(top=false){
 if($('navMap11')?.open&&!top)return
 if(!state||app.hidden)return
 const orderRow=getOrder(orderId)
 document.querySelectorAll('[data-meal-tab]').forEach(b=>{const on=b.dataset.mealTab===tab;b.classList.toggle('active',on);b.setAttribute('aria-selected',String(on))})
 const expanded=top?[]:Array.from(app.querySelectorAll('details[data-proof][open]'),d=>d.dataset.proof)
 document.body.classList.toggle('roomPage',!!(window.Spring&&page==='order'&&orderRow))
 if(page==='main'&&['week','privacy','square','people','log'].includes(tab)){
   Campus.mount(app,tab,tab==='log'?mailbox()+(personalOrders().length?messages():''):'')
   if(top)window.scrollTo(0,0)
   return
 }
 Campus.leave()
 if(window.Spring&&page==='order'&&orderRow) {
   Spring.order(app,orderRow,state,{btn,navButton11,screening11,rule,export11,status,top})
   return
 }
 if(page==='location')app.innerHTML=locationPage()
 else if(page==='pref')app.innerHTML=settings()
 else if(page==='ask')app.innerHTML=askMissing()
 else if(page==='order')app.innerHTML=window.Spring&&!orderRow?empty('这轮已结束，感谢回应')+'<a class="bare" href="#inbox">返回消息 ›</a>':order(orderRow)
 else if(page==='quote')app.innerHTML=orderRow&&['open','counter','offered'].includes(orderRow.stage)&&MealSquare.canQuote(orderRow,quoteRev)?quoteForm(orderRow):order(orderRow)
 else if(page==='compose')app.innerHTML=compose()
 else if(page==='pick')app.innerHTML=members(true)
 else if(tab==='people')app.innerHTML=members()
 else if(tab==='square')app.innerHTML=square()
 else if(tab==='log')app.innerHTML=mailbox()+messages()
 else if(tab==='mine'){if(['history','points','reviews'].includes(panel))app.innerHTML=records()}
 else app.innerHTML=home()
 for(const d of app.querySelectorAll('details[data-proof]'))d.open=expanded.includes(d.dataset.proof)
 if($('route11')||$('gpsState')){app.insertAdjacentHTML('beforeend','<aside id="routeAsk" aria-live="polite" hidden></aside>');showGPS();updateRoute()}
 if(window.Spring)Spring.decorate(app,page,tab,state)
 if(top)window.scrollTo(0,0)
}
function navigate(k,skip){
 if(!skip)capture()
 page='main';panel='';scope='all';tab=k;term='';section='free';limit=5;filter='fit';sort='smart';zone=''
 if(k==='mine')location.hash='mine'
 else if(k==='square')location.hash='square'
 else if(k==='home')location.hash=kind
 render(true)
}
window.mealTab=navigate
window.openOrders=key=>{
 key=String(key||kind)
 const order=/^order-.+/.test(key),mine=['history','points','reviews'].includes(key),valid=order||mine||['week','privacy','prefs','meal','errand','square','people','inbox'].includes(key),drafting=page==='compose'
 if(drafting){capture();drafts[kind]={line,form}}
 if(key!=='square')picked=null
 if(!valid){Campus.leave();app.hidden=true;app.replaceChildren();return false}
 app.hidden=false
 page='main';panel='';scope='all';term='';section='free';limit=5;filter='fit';sort='smart';zone='';orderId='';quote=null;sim='';round=0
 if(key!=='errand'){reload15=false;spSession.removeItem(resume15)}
 if(key==='meal'||key==='errand'){
  tab='home'
  if(kind!==key){if(!drafting)drafts[kind]={line,form};kind=key;line=drafts[kind].line;form=drafts[kind].form}
  auto=kind==='meal'
  spSession.removeItem('campus.invitee')
  if(key==='errand'){
   try{
    const saved=reload15?JSON.parse(spSession.getItem(resume15)):null
    const source=JSON.parse(spSession.getItem('campus.match15'))||saved?.source
    const r=JSON.parse(spSession.getItem('campus.from15'))||saved?.r
    spSession.removeItem(resume15)
    if(source?.draft&&source.expires>Date.now()){
     line=source.line||line
     form=source.compose?draftFrom(source.draft):null
     if(r?.task&&r.key===source.key&&/^D\d{2}$/.test(r.id)&&!prefs().blocked.includes(r.id)){
      form=draftFrom(r.task);auto=true
      matchPreview={rounds:r.rounds,who:r.id,data:JSON.stringify(form)}
     }
     rankForm=null;drafts.errand={line,form}
     if(form)page='compose'
     spSession.setItem(resume15,JSON.stringify({source,r}))
    }
   }catch{}finally{
    reload15=false
    spSession.removeItem('campus.from15')
    spSession.removeItem('campus.match15')
   }
  }
 }else if(key==='prefs'){tab='people';page='pref'}else if(order){tab='square';page='order';originTab='square';orderId=key.slice(6)}
 else if(['square','people','week','privacy'].includes(key))tab=key
 else if(key==='inbox')tab='log'
 else if(mine){tab='mine';panel=key}
 else tab='home'
 if(state)render(true)
 else if(page==='compose')app.replaceChildren()
 else app.innerHTML='<p>加载中…</p>'
 void refreshPage()
 return true
}
function goOrder(id){
 originTab=tab;orderId=id;page='order';round=0;render(true)
}
async function click(action,id,viaRoute=false){
 if(['askInfo','allowInfo','declineInfo'].includes(action)){
   pending=true
   try{
    const result=await request(action==='askInfo'?{op:'requestInfo',to:id,field:$('ask-'+id).value}:{op:'replyInfo',id,approve:action==='allowInfo'})
    setState(result)
    if(action==='askInfo')location.hash='inbox'
    else render(true)
   }finally{pending=false}
   return
 }
 if(action==='pickOne')return pickOne()
 if(action==='nav11'){
   const item=getOrder(id)
   if(!item)throw Error('订单已更新，请重新查看')
   const draft=page==='quote'&&orderId===id?quote:null
   const trip=draft?{...item,...draft,place:$('place')?.value.trim()??draft.place,time:$('time')?.value||draft.time}:item
   showNav11(trip)
   return
 }
 capture()
 if(kind==='errand'&&['pick','back','mode','choose','sample','parse'].includes(action))spSession.removeItem(resume15)
 if(action==='crTab'){crTab=id;render(true);return;}
 if(action==='crOpen'){crTab='pending';if(location.hash==='#reviews')return window.openOrders('reviews');location.hash='reviews';return;}

 if(action==='sample'){line=id;form=null;if($('raw'))$('raw').value=line;notify('已填范例，请修改后整理');return}
 if(action==='match15'&&kind==='errand'){
  const t=page==='compose'?form:parse(line)
  const pickup=page==='compose'?form.pickup:line.match(/^(?:请|帮我|麻烦|到|去|从|在)*([^，,。]{2,18}?)(?:取|拿|领取)/)?.[1]
  const draft={food:t.food||'',place:t.place||'',fee:t.fee,time:t.time||'',pickup:pickup||''}
  const text=[line,...Object.values(draft)].join(' ').normalize('NFKC')
  if(/(?:\d[ -]?){7}|学号|房间号|宿舍号|手机|课表|微信|寝室号|(?:楼|栋|寝室|宿舍)\s*[-—]?\d{2,4}|\d{3,4}室|取件码/.test(text))throw Error('请移除个人信息或取件码')
  spSession.setItem('campus.match15',JSON.stringify({me:state.me,draft,line,compose:page==='compose',key:nonce(),expires:Date.now()+3600000}))
  location.assign('/15/match.html');return
 }
 if(action==='rerank'&&kind==='errand'&&form){rankForm=null;render();notify('推荐已刷新，请重新勾选授权');return}
 const o=getOrder(orderId)
 if(action==='pref')return openPref()
 if(action==='savePref')return savePref()
 if(action==='locate'){previewDorm11='';page='location';render(true);return}
 if(action==='locBack'){if(location.hash==='#prefs'){location.hash=$('springBack')?.hash||'mine';return}page='main';render(true);return}
 if(action==='demoGPS'){
   gps.simulate(id)
   if(gps.status.name&&$('site11'))$('site11').value=id
   return
 }
 if(action==='mapDorm11'){
   previewDorm11=id
   showGPS()
   return
 }
 if(action==='pickFood11'||action==='pickDorm11'){
   if(page!=='compose'||!form)return
   if(action==='pickFood11')$('canteen').value=id
   else{
     if(!prefs().building)throw Error('楼栋分享已关闭，请改用公共交接点')
     $('dorm').value=id
     if(decodeDorm($('place').value)!==id)$('place').value=id+'南门'
   }
   $('approve').checked=false
   capture()
   $('taskMap11').innerHTML=mapPanel11(form,'pick')
   return
 }
 if(action==='stopGPS'){gps.off();return}
 if(action==='watchGPS'){gps.start();return}
 if(action==='calibrate'){gps.mark($('site11').value,+$('radius11').value);return}
 if(action==='removeSite'){gps.remove(id);return}
 if(action==='skipRoute'){
  const item=getOrder(id)
  if(item){skipped.add(keyOf(item));spSession.setItem(settingsKey,JSON.stringify([...skipped].slice(-200)))}
  updateRoute();return
 }
 if(action==='seeRoute'){
  await refresh()
  if(!matched().some(r=>r.id===id))throw Error('已不符合顺路条件，换一单看看')
  return click('take',id,true)
 }
 if(action==='answer')return reply(id)
 if(action==='editRaw'){form=null;return navigate('home')}
 if(action==='manual'){page='compose';render(true);return}
 if(action==='mode'){auto=id==='auto';render();return}
 if(action==='progress'){location.hash='inbox';return}
 if(action==='square')return navigate('square')
 if(action==='personal'){
  panel=['sent','taken','done'].includes(id)?'history':id
  scope=panel==='history'&&id!=='history'?id:'all'
  render(true);return
 }
 if(action==='mine')return navigate('mine')
 if(action==='scope'){scope=id;render(true);return}
 if(action==='new'){location.hash='post';return}
 if(action==='back'){if(page==='order'&&location.hash.startsWith('#order-')){location.hash='square';return}if(page==='compose'){form=null;return navigate('home')}tab=originTab;page='main';render(true);return}
 if(action==='refresh')return refresh(true)
 if(action==='filter'){picked=null;filter=id;sort=id==='fit'?'smart':'recent';render();refresh();return}
 if(action==='section'){term='';section=id;limit=5;render();return}
 if(action==='more'){limit+=5;render();return}
 if(action==='parse'){
  if(kind==='meal'&&/快递|教材|包裹|打印|取件码/.test(line))throw Error('取件或打印请使用顺路匹配')
  if(!line.trim())throw Error('请写下需求和交接点')
  if(/(?:\d[ -]?){7}|课表|电话|微信|宿舍号|房间号|寝室号|\d{3,4}室/.test(line))throw Error('请移除真实个人信息')
  if(kind==='meal'){
    form=draftFrom(MealParser.parse(line.trim()))
    page=missing(form)?'ask':'compose'
    render(true);return
  }
  const raw=line.trim(),source=kind,next=await readCard(raw);if(app.hidden||source!==kind||tab!=='home')return
  form=draftFrom(next);if(kind==='errand')form.pickup=raw.match(/^(?:请|帮我|麻烦|到|去|从|在)*([^，,。]{2,18}?)(?:取|拿|领取)/)?.[1]||'';page='compose';render(true);return
 }
 if(action==='pick'||action==='invite'){
  Spring.partners.toggle(id);auto=true;render();return
 }
 if(action==='publish'){
  invalid(form)
  if(!$('approve').checked)throw Error('请先确认地点、见面和积分授权')
  const {building,blocked,limit}=prefs()
  if(kind==='errand'&&!form.pickup)throw Error('请填写取件点')
  const urgency=auto?'urgent':'normal',stars=Spring.partners.favorites()
  await act('publish',{...form,kind,auto:true,urgency,target:'',stars,timeMode:clock()?'today':'demo',building,blocked,limit,requestId:draftId([kind,urgency,stars,form])},'委托已提交');return
 }
 if(action==='detail'&&window.Spring){location.hash='order-'+id;return}
 if(action==='detail')return goOrder(id)
 if(action==='suggest'){
  const hint=o&&suggestion11(o)
  if(!hint||id!==hint.forOffer)throw Error('报价已变化，请重新核对')
  editingCounter=true;fromRoute=false;sim='';quoteRev=o.rev
  quote={...o.proposal,fee:hint.fee,canteen:o.canteen,dorm:o.dorm}
  page='quote';render(true);return
 }
 if(action==='counterEdit'||action==='revise'){
  if(!o?.proposal)return
  fromRoute=false;editingCounter=action==='counterEdit';sim=o.simulated&&!editingCounter?o.helper:''
  quote={...o.proposal,canteen:o.canteen,dorm:o.dorm};quoteRev=o.rev;page='quote';render(true);return
 }
 if(action==='take'||action==='sim'){
  if(action==='take'&&window.Spring)return Campus.negotiate(getOrder(id))
  if(action==='take'){originTab=tab;orderId=id}
  const req=getOrder(orderId)
  if(!req||req.stage!=='open')return goOrder(orderId)
  sim=action==='sim'?id:''
  if(rule(req,sim||state.me))throw Error(rule(req,sim||state.me))
  editingCounter=false;fromRoute=viaRoute;quoteRev=req.rev
  quote={kind:req.kind,pickup:req.pickup,canteen:req.canteen,food:req.food,place:req.place,time:req.time,fee:req.fee,dorm:req.dorm}
  page='quote';render(true);return
 }
 if(!o){navigate(tab);throw Error('已被接走或撤回，请重新选择')}
 if(action==='orderBack'){fromRoute=false;return goOrder(o.id)}
 if(action==='makePublic')return act('makePublic',{rev:o.rev},'已转入广场')
 if(action==='expand')return act('next',{rev:o.rev},'已询问下一组伙伴')
 if(action==='next'){round++;render();return}
 if(action==='offer'){
  if(!MealSquare.canQuote(o,quoteRev)){goOrder(o.id);throw Error('约定已变更，请重新核对')}
  if(fromRoute&&!matched().some(i=>i.id===o.id)){goOrder(o.id);throw Error('当前已不符合顺路条件，请重新核对')}
  invalid(quote)
  if(editingCounter)return act('counter',{...quote,rev:quoteRev},'已发出新提议')
  return act(sim?'simulate':'offer',{...quote,helper:sim,rev:quoteRev},o.seed?'接单成功':'约定已发出')}
 if(action==='declineSim')return act('simulatePass',{helper:id,rev:o.rev},person(id)+' 已拒绝接单')
 if(action==='rate')return act('rate',{stars:+$('stars11').value,note:$('note11').value.trim(),rev:o.rev},'评价已保存')
 if(action==='export')return export11(o)
 if(['accept','reject','deliver','receive','simulateDeliver','cancel','pass'].includes(action)){
  if(action==='accept')invalid(o.proposal)
  return act(action,{rev:o.rev},({pass:'已拒绝接单',cancel:'已撤回并退回积分',receive:'签收成功，已支付 '+o.fee+' 积分',simulateDeliver:'模拟已送达',deliver:o.student?'已送达，等待虚拟同学签收':o.seed?'已签收，积分已到账':'已通知发起人'})[action]||'已更新')
 }
}
app.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(!b||pending)return;click(b.dataset.do,b.dataset.id).catch(err=>notify(err.message))})
app.addEventListener('input',e=>{
 if(e.target.id==='query11'){
  const cursor=e.target.selectionStart;term=e.target.value;limit=5
  if(e.isComposing)return
  render();$('query11').focus();$('query11').setSelectionRange(cursor,cursor)
 }else if(e.target.id==='raw'){line=e.target.value;form=null}
 else if($('approve')&&e.target.id!=='approve'){
   $('approve').checked=false
   if($('taskMap11')&&['canteen','place','dorm'].includes(e.target.id)){
     capture()
     $('taskMap11').innerHTML=mapPanel11(form,'pick')
   }
 }
})
app.addEventListener('compositionend',e=>{if(e.target.id==='query11')e.target.dispatchEvent(new Event('input',{bubbles:true}))})
app.addEventListener('change',e=>{
 if(e.target.id==='zone'){zone=e.target.value;render()}
 if(e.target.id==='pickPriority'){priority=e.target.value;picked=null;render()}
 if(['zone','sort11'].includes(e.target.id))picked=null
 if(e.target.id==='sort11'){sort=e.target.value;render()}
})
if(location.hash==='#square')tab='square'
if(location.hash==='#mine')tab='mine'
if(location.hash==='#log')tab='log'
if(form){form=draftFrom(form);page='compose'}
function readCard(raw){
 const fallback=()=>parse(raw)
 if(!window.Worker)return Promise.resolve(fallback())
 return new Promise(resolve=>{
  let worker,src,timeout
  function done(value){clearTimeout(timeout);worker?.terminate();if(src)URL.revokeObjectURL(src);resolve(value)}
  try{
   src=URL.createObjectURL(new Blob([parse.toString(),'\nonmessage=e=>postMessage(parse(e.data))'],{type:'text/javascript'}))
   worker=new Worker(src);worker.onmessage=e=>done(e.data);worker.onerror=e=>{e.preventDefault();done(fallback())}
   timeout=setTimeout(()=>done(fallback()),900);worker.postMessage(raw)
  }catch{done(fallback())}
 })
}



Campus.bind({data:()=>state,notify,smartList,read,write,privacyNow,refresh,
 async send(data){
   if(pending)throw Error('请稍后再试')
   pending=true
   try{const next=await request(data);setState(next);return next}
   finally{pending=false}
 }})
if(window.Spring)Spring.bind({
 request, prefs, smartList, invalid, setState, decodeDorm, draftId, clearDraftId,
 data:()=>state, notify, act, click, refreshPage,
 show:()=>render(), refresh,
 settings(){tab='people';page='pref';render(true)}
})
const tick=()=>{if(!pending&&!document.hidden)void refreshPage()}
document.addEventListener('visibilitychange',()=>{updateRoute();tick()})
app.addEventListener('focusin',()=>updateRoute())
app.addEventListener('focusout',()=>setTimeout(updateRoute,50))
setInterval(tick,3200)
addEventListener('focus',tick)
})()
