;(function(){
'use strict'
const $=id=>document.getElementById(id),box=$('homeView')
const traits=['元气','温柔','理性','幽默','傲娇','松弛']
// 与 16 双模式版共用摸头反馈。心情只由心情按钮修改。
function petFeedback(emblem,integrated){
const voice=['小鳍就位！今天咱们冲哪儿？','慢慢说，我在听呢。','今天的安排，我们逐项核对。']
const tone=i=>[0,1,2,0,2,1][i]??0
 const TT={tone}
 let box={},m=0,pet,button,line
 const $=name=>name==='touch'?button:line
function interpret(d){
 const t=d.desc||''
 const speech=d.speech||(/简洁|简短|少说|短句|精简/.test(t)?1:/话痨|多聊|多说|多讲|健谈/.test(t)?2:/鼓励|打气|加油/.test(t)?4:/表情|可爱|emoji/i.test(t)?3:0)
 const social=d.social||(/主动|积极/.test(t)?1:/慢热|害羞|内向/.test(t)?2:/谨慎|小心|稳重/.test(t)?3:/热情|热心|外向/.test(t)?4:0)
 const noEmoji=/(?:不要|不用|不加|别用|少用|不要用|不带|不发|少发|不喜欢|不要加)(?:任何)?(?:表情|emoji)/i.test(t)
 return {speech:noEmoji&&speech===3?0:speech,social,soft:/少用感叹号|不用感叹号|不要感叹号|别用感叹号|语气平静/.test(t),address:d.address||t.match(/叫我[「“]?([\u4e00-\u9fa5a-zA-Z0-9]{1,8})/)?.[1]||'',ending:d.ending||t.match(/(?:句尾加|口头禅是)[「“"]([^」”"]{1,12})[」”"]/)?.[1]||''}
}
function say(o,line,d=box.personal||{},diary=false){
 const style=interpret(d),s=o.speech??style.speech
 if(!diary&&s===1)line=line.split(/(?<=[。！？])/)[0]
 if(s===2)line+=(diary?['下一页也要写得满满当当！','我还想再翻一遍这一页。','这条记录可以随时回查。']:['还有什么好玩的吗？','你的小事，我也想多听一点。','需要我核对下一项吗？'])[TT.tone(o.i)]
 if(s===4)line+=(diary?['今天的你也超棒！','今天也辛苦你了。','目标达成，保持这个节奏。']:['加油加油！','我会陪着你的。','一步一步来，进度可控。'])[TT.tone(o.i)]
 if(style.soft)line=line.replaceAll('！','。')
 return (style.address&&!diary?style.address+'，':'')+line+(style.ending?' '+style.ending:'')+(s===3?' 🐬':'')
}
let pats=0, activePet

const responses=[
 [['好痒呀，再来一下！','小鳍举高，击个掌！','哇！你摸出了一串彩虹泡泡！'],['暖暖的，我再靠近一点。','想把这个拥抱还给你。','不说话也好，我就这样陪你。'],['触摸已收到，心情加一分。','检测到第二次摸头。谢谢你。','今日互动达标，允许超额。']],
 [['哎呀，脸热热的！','我的耳朵是不是也红啦？','快看别处，我要藏起来了！'],['小声告诉你，我也喜欢你。','再靠近一点就好。','这点小秘密，就留给我们俩。'],['脸颊温度有点高。','原因已定位，是你在摸我。','心率偏快，暂时保密。']],
 [['抱一下，我马上满电！','低落小怪兽，接招吧！','准备好啦，重新出发！'],['可以再陪我一小会儿吗？','我想挨着你坐一坐。','谢谢你，我已经好些了。'],['状态偏低，正在恢复。','建议暂停五分钟。','陪伴有效，状态回升。']],
 [['灵感冒泡啦！','要不咱们先试一步？','我去找搭子，你来拍板！'],['我们一起慢慢想吧。','你最在意的是哪一件事呢？','不用急着选，我还在听。'],['先确定最重要的一项。','接着排除冲突时段。','最后核对地点和时长。']],
 [['呼……梦里也在游泳！','我还可以再扑腾一下！','好吧，明天再冲！'],['晚安呀，梦里见。','给你盖好小被子。','今天辛苦了，安心睡吧。'],['休息模式已开启。','建议减少屏幕使用。','睡眠计划优先，明天继续。']]
]
function patLine(){return responses[m][TT.tone(pet.i)][(pats-1)%3]}

function pat(){
 pats++
 $('petLine').textContent=say(pet,patLine())
 const host=$('touch')
 host.querySelectorAll('.patStars').forEach(el=>el.remove())
 const group=document.createElement('span')
 group.className='patStars';group.setAttribute('aria-hidden','true')
 const symbols=m?[1,m,0]:[[1,0,1],[0,1,3],[4,0,1]][(pats-1)%3]
 group.innerHTML=symbols.map(i=>emblem(i).replace('class=spark','class=patStar')).join('')
 host.append(group)
 setTimeout(()=>group.remove(),1250)
}


 return {
  attach(host,output,selected){
   // Keep a running conversation when order updates redraw the same companion.
   const key=JSON.stringify([selected.n,selected.s,selected.i,!!selected.vector])
   const continuing=key===activePet&&pats>0
   const greeting=continuing?line.textContent:output.textContent
   const count=continuing?pats:0
   this.show(host,output,selected.i,0)
   activePet=key;pats=count
   output.textContent=greeting
   host.onclick=pat
  },
  show(host,output,personality,feeling){
   button=host;line=output;m=feeling;pats=0;pet={i:tone(personality)}
   if(integrated)try{box=JSON.parse(spLocal.getItem('tt16.v3.local'))||{}}catch{box={}}
   const hour=new Date().getHours()
   const hello=hour<7||hour>=22?['夜深啦，明天再冲！','夜深了，记得早点休息。','已进入夜间，建议优先安排明日事项。'][pet.i]:voice[pet.i]
   line.textContent=say(pet,m?responses[m][pet.i][0]:hello)
  },
  pat
 }
}

const contact=petFeedback(emblem,true)
const icon=d=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const get=k=>{try{return JSON.parse(spLocal.getItem('tunt.'+k))}catch{return null}}
function load(){
 const p=get('profile')
 return {n:typeof p?.n==='string'&&p.n.trim()?Array.from(p.n.trim()).slice(0,8).join(''):'小满',s:Number.isInteger(p?.s)&&skins[p.s]?p.s:3,i:Number.isInteger(p?.i)&&traits[p.i]?p.i:0,vector:p?.vector===true}
}
let pet=load(),draft,feeling=0,timer
function tip(msg){clearTimeout(timer);$('tip').textContent=msg;timer=setTimeout(()=>$('tip').textContent='',2500)}
function paint(){
 if(sheet.complete&&sheet.naturalWidth)paintPets()
 else if(sheet.complete)fallback()
}
function fallback(){
 for(const c of document.querySelectorAll('[data-sprite]'))c.outerHTML=vector(+c.dataset.sprite,0)
}
sheet.addEventListener('load',paintPets)
sheet.addEventListener('error',fallback)
function record(){
 const t=get('task'),r=get('journal')
 if(!r?.task?.food)return null
 if(t?.id&&r.id&&t.id!==r.id)return null
 const label=r.status==='人工复核'?'争议复核中':r.status==='人工放款'?'复核放款':({3:'待主人确认',4:'约好待碰面',5:'到达待签收',6:'已签收',7:'已完成互评',8:'已退回积分'})[r.stage]||'协商中'
 return {url:r.stage>=6?'#diary':'#inbox',label,food:r.task.food,date:r.date||'',peer:r.peer||''}
}
function notice(r){
 if(!r)return ''
 return '<a class="ping" href="'+r.url+'">'+portrait(pet)+'<span><b>'+esc(r.label)+' · '+esc(r.food)+'</b><small>'+esc([r.date,r.peer].filter(Boolean).join(' · '))+'</small></span><span class="end">›</span></a>'
}
function campusArt(){return `<svg class="campusArt" viewBox="0 0 760 320" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round"><circle cx="202" cy="61" r="25" fill="#ffd49a" opacity=".65"/><path d="M62 66c5-17 29-17 35-4 16-9 34 4 29 17H51c-7-8 1-14 11-13Z" fill="#fff0d8"/><path d="M561 52c6-15 27-14 32-2 15-7 30 5 24 16h-67c-5-9 2-14 11-14Z" fill="#ffe2bd"/><path d="m28 237 62-65 38 35 45-57 78 85Z" fill="#d4ddc2"/><path d="m48 237 64-43 32 24 29-37 65 56Z" fill="#b8cfaa"/><path d="M556 233l48-58 34 34 39-61 83 85v39H556Z" fill="#cbd9ba"/><path d="M182 82q8-8 16 0 8-8 16 0M566 91q7-7 14 0 7-7 14 0" fill="none" stroke="#9b806e" stroke-width="2"/><g stroke="#547b55" stroke-width="2"><path d="M574 253c-17-8-15-31 2-35-5-19 20-30 32-16 10-20 40-13 39 8 22-9 37 16 24 31 22 2 24 29 5 34H583Z" fill="#80b978"/><path d="M674 253c-9-16 6-32 21-26 4-20 32-20 38-3 20-2 28 24 12 34l7 17h-76Z" fill="#679f68"/></g><g stroke="#9a725d" stroke-width="2"><path d="M615 107h47v151h-47Z" fill="#fff6df"/><path d="m607 108 31-37 33 37Z" fill="#d96f58"/><path d="M620 258h38l8 15h-54Z" fill="#f3e3c4"/><circle cx="638" cy="130" r="12" fill="#fffdf2"/><path d="M638 122v8l6 3M628 157h8v16h-8Zm21 0h8v16h-8Zm-21 32h8v17h-8Zm21 0h8v17h-8Z" fill="#90b4ad"/><path d="M630 226h17v32h-17Z" fill="#c78c68"/><path d="M620 112h37" stroke="#fff" opacity=".8"/></g><path d="M27 280q66-17 139-2t153-1 165 1 276-4v46H38Q3 306 27 280Z" fill="#a9d486"/><path d="M5 298q18-9 39-4M15 314q25-8 47-2" fill="none" stroke="#a9d486" stroke-width="9" opacity=".35"/><path d="M62 305q74-20 145 0t139-1 141 0 177-3 96 4v15H38Z" fill="#83cbd0"/><path d="M91 309h45m20 5h56m84-7h48m26 9h62m73-10h43m31 8h54" fill="none" stroke="#e8ffff" stroke-width="2" opacity=".85"/><path d="M214 282q12-17 24 0m300-3q13-18 27 0" fill="#79b66d"/></g></svg>`}
function serviceArt(i){const a=[`<path d="M15 8l25 25M23 6l22 25" stroke="#b97745" stroke-width="3"/><path d="M14 34c-2-8 5-12 10-9 4-8 14-6 15 0 8-2 13 5 10 11" fill="#fff8e8"/><path d="M9 34h46c-2 16-11 23-23 23S11 50 9 34Z" fill="#f49a78"/><path d="M15 40c8 4 25 4 34-1M20 51q12 7 24 0" fill="none" stroke="#fff" opacity=".65"/>`,`<path d="m7 17 16-6 18 6 16-6v40l-16 6-18-6-16 6Z" fill="#ffe19a"/><path d="M23 11v40m18-34v40" fill="none"/><path d="m11 39 12-9 18 10 12-8v19l-12 6-18-6-16 6Z" fill="#a9d68e"/><path d="M34 7c-8 0-13 6-13 13 0 10 13 21 13 21s13-11 13-21C47 13 42 7 34 7Z" fill="#f08070"/><circle cx="34" cy="20" r="5" fill="#fff4dc"/>`,`<path d="M32 5c8 7 15 8 22 9v16c0 15-9 24-22 29C19 54 10 45 10 30V14c7-1 14-2 22-9Z" fill="#79c9a0"/><path d="M32 11v41c9-4 15-12 15-22V19c-5-1-10-3-15-8Z" fill="#58b88b"/><path d="m21 31 8 8 15-18" fill="none" stroke="#fff8dc" stroke-width="4"/><path d="M15 18q7-2 12-5" fill="none" stroke="#fff" opacity=".6"/>`,`<circle cx="18" cy="20" r="11" fill="#ffd268"/><circle cx="26" cy="15" r="11" fill="#ffe18a"/><path d="M26 9v12m-4-8h7" fill="none"/><path d="M9 25h39c7 0 10 4 10 10v16c0 5-4 8-9 8H13c-6 0-9-4-9-9V31c0-4 2-6 5-6Z" fill="#ed9874"/><path d="M42 36h17v15H42c-10 0-10-15 0-15Z" fill="#fff0c9"/><circle cx="43" cy="43" r="3" fill="#d89b52"/><path d="M10 31h25" stroke="#fff" opacity=".65"/>`,`<path d="m19 6 9 25-15 12-5-26Zm26 0L36 31l15 12 5-26Z" fill="#ef8572"/><path d="m45 6 5 26-9 7-5-15Z" fill="#72a9c7"/><circle cx="32" cy="40" r="19" fill="#f4be55"/><circle cx="32" cy="40" r="14" fill="#ffe18a"/><path d="m32 28 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#fff4c2"/><path d="M20 34a13 13 0 0 1 8-10" fill="none" stroke="#fff" opacity=".7"/>`,`<rect x="12" y="7" width="42" height="50" rx="7" fill="#72bb83"/><path d="M18 7h7v50h-7c-4 0-6-3-6-7V14c0-4 2-7 6-7Z" fill="#58a873"/><path d="M23 51h27V14" fill="none" stroke="#fff4cf" stroke-width="3"/><path d="M35 25c-12-12-18 4-7 7-8 10 7 16 10 5 11 5 16-10 5-13 4-11-11-12-8 1Z" fill="#ffd0bd"/><circle cx="35" cy="30" r="5" fill="#ffd568"/><path d="M35 36v10m0-5 7-4" fill="none" stroke="#427f59"/><path d="M29 12h17" stroke="#fff" opacity=".65"/>`];return `<svg class="serviceArt" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#705248" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${a[i]||a[0]}</g></svg>`}
function brandArt(){return `<svg class="brandArt" viewBox="0 0 44 44" aria-hidden="true"><g stroke="#28745d" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 28c-5-1-7-6-4-9 2-2 5-1 7 0 1-8 10-12 18-8 8 3 11 12 6 19-5 8-16 9-23 4l-6 4 2-7Z" fill="#69c99b"/><path d="M13 32q10 7 19-2c-4 9-17 11-23 4Z" fill="#b9e6b9" stroke="none"/><path d="M29 30q7 1 8 7-7 1-11-4" fill="#55b98b"/><circle cx="28" cy="21" r="1.7" fill="#245e50" stroke="none"/><path d="M27 26q4 4 8-1M17 15q5-4 10-2" fill="none"/><path d="M17 15q5-4 10-2" stroke="#e4ffe9" stroke-width="2.4"/></g></svg>`}
function stage(){
 const n=$('greeting')&&$('greeting').textContent,d=new Date(),w='日一二三四五六'[d.getDay()]
 $('stage').innerHTML=campusArt()+'<button id="touch" aria-label="摸摸伙伴">'+portrait(pet,feeling,'large')+emblem(feeling)+'</button><div class="welcome"><div class="dayline">'+icon('M7 2v4m10-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z')+(d.getMonth()+1)+'月'+d.getDate()+'日　星期'+w+'</div><h2 class="greeting" id="greeting">'+hello()+'，小禾！</h2><p id="petLine" aria-live="polite"></p></div><div class="petLabel"><b>'+esc(pet.n)+'</b><a href="#edit" aria-label="换装">'+icon('M16 3l5 5L8 21H3v-5L16 3Z')+'</a></div><div class="moods">'+mood.map((m,k)=>'<button data-mood="'+k+'" class="'+(k===feeling?'on':'')+'">'+m+'</button>').join('')+'</div>'
 contact.show($('touch'),$('petLine'),pet.i,feeling)
 if(n)$('greeting').textContent=n

 paint()
}
function hello(){
 const h=new Date().getHours()
 return h<11?'早上好':h<14?'中午好':h<18?'下午好':'晚上好'
}
async function loadHomeSquare(){
 const feed=$('feed');if(!feed)return
 try{
  let seat=spSession.getItem('meal11.session.v1')
  if(!seat){const a=new Uint8Array(16);crypto.getRandomValues(a);seat=[...a].map(x=>x.toString(16).padStart(2,'0')).join('');spSession.setItem('meal11.session.v1',seat)}
  const r=await fetch('/api/square',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':seat},body:JSON.stringify({op:'list',generation:window.campusGeneration})})
  if(!r.ok)throw Error()
  const d=await r.json();if(!feed.isConnected)return
  const people=d.people||[],mine=people.find(p=>p.id===d.me)
  if(mine&&mine.name&&$('greeting'))$('greeting').textContent=hello()+'，'+mine.name+'！'
  if(document.body.dataset.page==='home'){const s=$('shortcut');s.innerHTML='<svg class="coinBadge" width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#fc3"/><path d="m10 4 2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1Z" fill="#fff"/></svg>'+esc((typeof d.balance==='number'&&Number.isFinite(d.balance)||typeof d.balance==='string'&&d.balance.trim()!==''&&Number.isFinite(Number(d.balance)))?String(d.balance)+' 积分':'我的积分');s.href='#points'}
  const list=(d.orders||[]).filter(o=>o.stage==='open'&&o.owner!==d.me&&!o.target&&!(o.refused||[]).includes(d.me)).slice(0,3)
  feed.innerHTML=list.length?list.map(o=>{
   const name=o.ownerName||(people.find(p=>p.id===o.owner)||{}).name||'同学',face=[...name][0]||'友'
   return '<a class="requestRow" href="#order-'+encodeURIComponent(o.id)+'"><span class="face">'+esc(face)+'</span><div class="requestText"><b>'+esc(o.food||'校园委托')+'</b><small>'+esc(name)+(o.seed?' · 模拟':'')+'</small><span class="routeLine">'+icon('M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z')+esc((o.pickup||o.canteen?(o.pickup||o.canteen)+' → ':'')+(o.place||'校内'))+icon('M12 7v5l3 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z')+esc(o.time||'尽快')+'</span></div><span class="reward">+'+esc(String(o.fee==null?5:o.fee))+' <small>积分</small></span></a>'
  }).join(''):'<p class="quiet">暂时没有顺路请求</p>'
 }catch(e){feed.innerHTML='<p class="quiet"><a href="#square">进入请求广场 ›</a></p>'}
}
function home(){
 $('title').innerHTML=brandArt()+'豚豚校园'
 box.innerHTML='<section id="stage"></section>'+notice(record())+'<div class="dashboard"><section class="board"><div class="sectionHead"><h2>请求广场</h2><a class="bare" href="#square">全部请求 ›</a></div><div id="feed"><p class="quiet">正在看看顺路请求…</p></div></section><section class="services"><div class="sectionHead"><h2>校园服务</h2></div><div class="serviceGrid">'+[['meal','委托带饭',0],['errand','顺路匹配',1],['diary','豚豚日记',5]].map((r,i)=>'<a class="service'+(i===2?' bookTile':'')+'" href="#'+r[0]+'">'+serviceArt(r[2])+'<span>'+r[1]+'</span></a>').join('')+'</div></section></div>'
 stage();loadHomeSquare()
}
function profile(){
  const links=[['people','伙伴'],['history','互助记录'],['diary','日记'],['privacy','隐私设置'],['points','积分担保'],['reviews','互评信用']];
  box.innerHTML=`<div class="headerPet">${portrait(pet)}<h2>${esc(pet.n)}</h2><button id="edit" class="bare" type="button">编辑伙伴</button></div><div class="group">${links.map(x=>`<a class="entry" href="#${x[0]}">${x[1]}</a>`).join('')}</div>`;
  $('edit').onclick=()=>location.hash='edit';
}
function termsDelta(base, next) {
  var from = base && typeof base === 'object' ? base : {};
  var to = next && typeof next === 'object' ? next : {};
  var fields = [
    { key: 'place', label: '交接点', verb: '改到' },
    { key: 'time', label: '时间', verb: '调到' },
    { key: 'fee', label: '积分', verb: '改为' }
  ];
  var changes = [];

  for (var i = 0; i < fields.length; i += 1) {
    var field = fields[i];
    var key = field.key;

    if (
      !Object.prototype.hasOwnProperty.call(from, key) ||
      !Object.prototype.hasOwnProperty.call(to, key)
    ) {
      continue;
    }

    var before = from[key];
    var after = to[key];

    if (
      before === undefined || before === null ||
      after === undefined || after === null ||
      before === after
    ) {
      continue;
    }

    changes.push(
      field.label + '从 ' + String(before) + ' ' + field.verb + ' ' + String(after)
    );
  }

  return changes.join('，');
}
function orderStory(o,me,pet,people){
 const own=o.owner===me,peer=(own?o.helperName:o.ownerName)||'伙伴',events=MealSquare.journalEvents(o,me)
 if(!events.length)return null
 const received=events.find(e=>e.type==='RECEIVED')
 const at=Date.parse(received?.at)||o.created,beats=[],log=[]
 const name=id=>id===me?pet.n:id===o.helper?o.helperName:id===o.owner?o.ownerName:people.find(p=>p.id===id)?.name||'伙伴'
 const initial=events.find(e=>['PUBLISH','INVITE'].includes(e.type))?.payload||{}
 const compact=p=>[p.fee!=null?p.fee+' 积分':'',p.time||'',p.place||''].filter(Boolean).join(' · ')
 const terms=p=>[p.time?p.time+' 前':'',p.place?'在'+p.place+'交接':'',p.fee!=null?p.fee+' 积分':''].filter(Boolean).join('，').replace('前，在','前在')
 const tone=(...a)=>a[pet.i]??a[0]
 for(const e of events){
  const ts=Date.parse(e.at)||at,p=e.payload||{},who=name(e.from),self=e.from===me
  const add=(title,copy,brief=copy)=>beats.push({type:e.type,title,at:ts,copy,brief})
  const system=['CONSENT','RECEIVED','AGREED'].includes(e.type)
  let text=e.label
  const task='「'+(o.kind==='errand'&&/^(教材|快递|包裹|打印资料)$/.test(o.food)?'取'+o.food:o.food)+'」',where=o.pickup?'先去'+o.pickup+'取件，':o.canteen?'先去'+o.canteen+'取餐，':''
  if(e.type==='INVITE'&&events.some(item=>item.type==='PUBLISH'))continue
  if(e.type==='PUBLISH'||e.type==='INVITE'){
   const route=terms(p),intro=own?(e.type==='INVITE'?'我把'+task+'的事带去问'+name(e.to)+'。':o.auto?'我替你找人带'+task+'。':'我帮你把'+task+'发到了广场。'):'我收到了'+peer+'的请求，想请你帮忙完成'+task+'。'
   add(own?tone('收到啦','接到你的托付','记录初始请求'):'收到请求',intro+(route?where+route+'。':''), (own?'发出请求':'收到请求')+(route?'，'+compact(p):''))
   text=(e.type==='INVITE'?'邀请'+name(e.to):'发布请求')+' · '+o.food+(route?'，'+where+route:'')
  }else if(e.type==='BID'){
   const proposer=self?'我':who
   add(e.from===o.owner?'商量新条件':'伙伴报价',e.label||proposer+'提议，'+terms(p)+'。',proposer+'提议，'+compact(p))
  }else if(e.type==='DRAFT'){
   add('等主人确认','我们商量出的方案是'+terms(p)+'。')
  }else if(e.type==='CONSENT'){
   add(self?'你点了同意':'对方已同意',e.label)
  }else if(e.type==='COUNTER'){
   text=(self?'我':who)+'还价，'+terms(p)+'。'
   add('再商量',text)
  }else if(e.type==='OFFER'){
   const diff=termsDelta(initial,p),actor=self?'我替你':who
   add(diff?'商量新条件':'回应请求',diff?actor+'提议把'+diff+'。':actor+'提出了交接方案，'+terms(p)+'。',diff?actor+'提议'+diff:actor+'提议，'+terms(p))
   text='提出约定：'+terms(p)+'。'
  }else if(e.type==='AGREED'){
   add(tone('约好啦','约定好了','确认约定','一拍即合','说定了','就这么定了'),'我和'+peer+'约好，'+terms(p)+'。','双方确认，'+compact(p))
   text='双方确认：'+terms(p)+'。'
  }else if(e.type==='ARRIVED'){
   add('到达交接点',(self?'你':who)+'到了'+o.place+'。')
  }else if(e.type==='RECEIVED'){
   const done=o.virtualPaid?(own?'你签收了，已向'+peer+'支付 '+o.fee+' 积分。':peer+'已签收，你收到 '+o.fee+' 积分。'):o.simHelp?'你已签收，模拟互助完成。':o.student?peer+'已签收，你获得 '+o.fee+' 模拟积分。':own?'你签收了，'+peer+'收到 '+o.fee+' 积分。':peer+'确认签收，你收到 '+o.fee+' 积分。'
   if(o.simHelp)text=done
   add('完成交接',done+tone('今天又办成了一件事！','我把这次互助轻轻收进日记。','本单按最终约定结算。','这趟没白跑！','我就知道能办好。','这下可以歇一歇了。'),done)
  }
  log.push({at:ts,name:who,mine:self,system:system&&!e.diaryTurn,agent:!!e.diaryTurn,text:e.diaryTurn||text})
 }
 const peerProfile=people.find(p=>p.id===(own?o.helper:o.owner))
 return {id:o.id+'@'+me,initialTime:initial.time,pet,buddy:{n:peer,s:peerProfile?.skin??(pet.s+1)%9},turnCount:events.filter(e=>e.diaryTurn).length,kind:o.kind,title:o.kind==='errand'&&/^(教材|快递|包裹|打印资料)$/.test(o.food)?'取'+o.food:o.food,peer,at,simulated:!!(o.seed||o.simulated),place:o.place,time:o.time,fee:o.fee,beats,log}
}

let agendaHTML=''
function activityStory(r,me){
 const pet={...load(),...r.pets[r.me],n:load().n},other=r.pets[1-r.me],at=r.log.at(-1).at
 const log=r.log.map(e=>({at:e.at,mine:e.by===r.me,name:e.by===r.me?pet.n:other.n,system:e.by<0,agent:!!e.agent,text:e.text}))
 const beats=r.log.map(e=>({type:e.event==='offer'?'OFFER':e.state==='yes'?'AGREED':'ACTIVITY',title:e.state==='done'?'写进日记':e.event==='offer'?'发起邀约':e.event==='change'?'商量新时间':e.event==='confirm'?'主人确认':e.agent?(e.by===r.me?pet.n:other.n)+' · AI 原话':e.by<0?'记下约定':'伙伴回应',at:e.at,copy:e.text,brief:e.text}))
 return {id:'meet-'+r.created+'-'+r.id+'@'+me,revision:r.rev,kind:'activity',actor:r.me?'helper':'owner',pet,buddy:other,simulated:!!r.incoming,peer:other.n,at,title:r.task,place:r.where,time:dateKey(r.when).slice(5)+' '+clock(r.when),fee:null,log,beats}
}


const bookKey='campus.talks.v1',beijing=n=>new Date(+n+28800000).toISOString(),dateKey=n=>beijing(n).slice(0,10),clock=n=>beijing(n).slice(11,16)
const shorten=(t,n)=>Array.from(String(t)).length>n?Array.from(String(t)).slice(0,n-1).join('')+'…':String(t)
function localBook(key=bookKey){
 try{const a=JSON.parse(spLocal.getItem(key));return Array.isArray(a)?a:[]}catch{return []}
}
let volatileBook=[]
function saveBook(key,data){
 try{spLocal.setItem(key,JSON.stringify(data));return true}
 catch{tip('本机空间不足，日记暂存于当前页面');return false}
}
window.captureJournal=s=>{
 window.Diary16?.sync(s)
 if(s.journal){
  window.journalCache=s.journal
  if(!spLocal.getItem('campus.talkStars'))saveBook('campus.talkStars',Object.keys(s.journal).filter(k=>s.journal[k].star))
 }
 const stored=volatileBook.length?volatileBook:localBook(),byId=new Map(stored.filter(r=>r?.id&&!r.sample).map(r=>[r.id,r]))
 const pets=new Map(localBook('campus.talkPets'))
 const current=load()
 let touched=false,changed=JSON.stringify(current)!==JSON.stringify(pet)
 if(changed)pet=current
 const agenda=Diary16.agenda(s)
 if(agendaHTML!==agenda){agendaHTML=agenda;changed=true}
 if(s.appointments){
  for(const r of s.appointments.filter(x=>x.state==='done'&&x.pets.length===2)){
   const story=activityStory(r,s.me)
   if(byId.get(story.id)?.completed)continue
   story.completed=true
   byId.set(story.id,story);changed=true
  }
 }
 for(const o of s.orders){
  if(o.owner!==s.me&&o.helper!==s.me)continue
  const id=o.id+'@'+s.me,prior=byId.get(id)
  if(!pets.has(id)&&o.stage!=='cancelled'){pets.set(id,load());touched=true}
  const signed=MealSquare.journalEvents(o,s.me)
  if(!signed.length){
   if(prior){byId.delete(id);changed=true}
   continue
  }
  if(prior?.successVersion===1&&prior.revision>=o.rev&&(prior.turnCount||0)>=signed.filter(e=>e.diaryTurn).length)continue
  const story=orderStory(o,s.me,prior?.pet||pets.get(id)||load(),s.people)
  if(!story||!Number.isFinite(story.at))continue
  byId.set(id,{...story,successVersion:1,actor:o.owner===s.me?'owner':'helper',orderId:o.id,revision:o.rev,kind:o.kind||'meal',sample:false})
  changed=true
 }
 if(touched)saveBook('campus.talkPets',Array.from(pets).slice(-160))
 if(!changed)return
 const entries=Array.from(byId.values()).sort((a,b)=>b.at-a.at).slice(0,100)
 volatileBook=saveBook(bookKey,entries)?[]:entries
 if(document.body.dataset.page==='diary'&&!document.activeElement?.matches('input,select'))drawJournal()
}
function allStories(){
 const stars=new Set(localBook('campus.talkStars')),stored=volatileBook.length?volatileBook:localBook()
 const list=stored.filter(r=>!r.sample&&r.log?.length&&(r.kind==='activity'?r.completed:r.successVersion===1&&r.beats?.some(b=>b.type==='RECEIVED')))
 const j=get('journal')
 if([6,7].includes(j?.stage)&&j.status==='已放款'&&j.source!=='square'&&Array.isArray(j.log)&&j.log.length&&j.task?.food&&!list.some(r=>r.orderId===j.id)){
  const at=Date.parse(j.date?.replaceAll('/','-'))
  if(Number.isFinite(at))list.push({id:'room-'+j.id,at,pet,kind:'meal',title:j.task.food,peer:j.peer,place:j.task.place,time:j.task.time,fee:j.task.fee,legacy:true,
    log:j.log.map(([name,text])=>({name,text,mine:name==='我',system:name==='系统'})),
    beats:j.log.map(([name,text])=>({title:name,copy:text}))})
 }
 return list.map(r=>({...r,date:dateKey(r.at),clock:r.legacy?'':clock(r.at),star:stars.has(r.id)})).sort((a,b)=>b.at-a.at)
}

function bookList(rows,u){
 const month=new Date(u.month+'-01T12:00:00'),pad=(month.getDay()+6)%7,days=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
 const dates=new Set(rows.map(r=>r.date))
 const cells=Array.from({length:days},(_,i)=>{
  const d=u.month+'-'+String(i+1).padStart(2,'0')
  return '<button data-day="'+d+'" class="'+(dates.has(d)?'marked ':'')+(u.day===d?'chosen':'')+'">'+(i+1)+'</button>'
 }).join('')
 let footer='',prev=''
 for(const r of rows){
  if(u.stars&&!r.star||u.day&&r.date!==u.day||u.tag&&r.kind!==u.tag||u.query&&![r.title,r.peer,r.pet.n,r.place,...r.beats.map(e=>e.copy),...r.log.map(e=>e.text)].join(' ').includes(u.query.trim()))continue
  if(prev!==r.date){prev=r.date;footer+='<h2>'+r.date+'</h2>'}
  footer+='<button class="jEntry" data-entry="'+esc(r.id)+'">'+portrait(r.pet)+'<span><b>'+(r.star?'★ ':'')+esc(r.title)+'</b>'+ (r.sample||r.simulated?'<span class="jBadge">'+(r.sample?'样例':'模拟')+'</span>':'')+'<small>'+esc(r.pet.n)+' × '+esc(r.peer)+' · '+traits[r.pet.i]+'型</small></span><time>'+r.clock+'<small>完成</small></time></button>'
 }
 return '<div class="jTools"><details class="jFold" '+(u.open?'open':'')+'><summary>搜索与筛选'+(u.day?' · '+u.day:'')+'</summary>'+
 '<input id="jQuery" type="search" aria-label="搜索日记" placeholder="搜索日记" value="'+esc(u.query)+'"><div class="jMonth flex"><button class="bare" data-step="-1">‹ 上月</button><b>'+u.month+'</b><button class="bare" data-step="1">下月 ›</button></div>'+
 '<div class="jCal">'+Array.from('一二三四五六日',x=>'<small>'+x+'</small>').join('')+'<i style="display:'+(pad?'block':'none')+';grid-column:span '+(pad||1)+'"></i>'+cells+'</div>'+
 '<div class="jFilters"><button data-act="all" class="'+(!u.stars&&!u.day&&!u.tag&&!u.query?'chosen':'')+'">全部</button><button data-act="stars" class="'+(u.stars?'chosen':'')+'">★ 收藏</button><select id="jTag" aria-label="分类"><option value="">分类</option><option value="meal" '+(u.tag==='meal'?'selected':'')+'>委托带饭</option><option value="errand" '+(u.tag==='errand'?'selected':'')+'>顺路匹配</option><option value="activity" '+(u.tag==='activity'?'selected':'')+'>校园邀约</option></select></div></details><button data-act="recap" class="bare">速览 ↗</button></div><div id="jRows">'+(footer||'<p class="jTotal">暂无日记</p>')+'</div>'
}


let ui
function journal(){
 if(!ui)ui={month:dateKey(Date.now()).slice(0,7),day:'',query:'',tag:'',stars:false,open:false,week:false}
 drawJournal()
 window.syncJournal().catch(()=>{})
}
function journalRoot(){
 const hash=location.hash.slice(1).split('/')
 return hash[1]==='recap'?'recap':hash[1]?'entry':'list'
}
function drawJournal(){
 if(document.body.dataset.page!=='diary')return
 const mode=journalRoot(),rows=allStories()
 const hash=location.hash.slice(1).split('/')
 const r=rows.find(r=>encodeURIComponent(r.id)===hash[1])
 let html=''
 $('title').textContent=mode==='list'?'豚豚日记':mode==='recap'?'日记速览':hash[2]==='share'?'分享日记':r?.sample?'样例日记':'日记详情'
 if(mode==='list')html=(agendaHTML||Diary16.agenda({}))+bookList(rows,ui)
 else if(mode==='recap'){
  const end=ui.day||dateKey(Date.now()),start=new Date(end+'T12:00:00+08:00')
  if(ui.week)start.setUTCDate(start.getUTCDate()-6)
  const from=dateKey(start),a=rows.filter(x=>x.date>=from&&x.date<=end)
  html='<a class="bare" href="#diary">‹ 返回</a><div class="jFilters"><button data-act="day" class="'+(!ui.week?'chosen':'')+'">当天</button><button data-act="week" class="'+(ui.week?'chosen':'')+'">近七天</button></div><h2>'+(ui.week?from+' 至 ':'')+end+'</h2><p class="jTotal">完成 '+a.filter(x=>!x.sample).length+' 次'+(a.some(x=>x.sample)?' · '+a.filter(x=>x.sample).length+' 篇样例':'')+'</p>'+a.map(x=>'<button class="jEntry" data-entry="'+esc(x.id)+'">'+portrait(x.pet)+'<span><b>'+esc(x.title)+'</b><small>'+(x.sample?'样例 · ':'')+x.date+' · '+esc(x.peer)+'</small></span><time>'+x.clock+'</time></button>').join('')
 }else if(!r)html='<a class="bare" href="#diary">‹ 返回日记</a>'
 else if(hash[2]==='talk'){ $('title').textContent=r.sample?'协商回放 · 样例':'协商回放';html=Diary16.replay(r) }
 else if(hash[2]==='share')html='<a class="bare" href="#diary/'+encodeURIComponent(r.id)+'">‹ 返回</a><div id="jPaper"></div><label class="jHide"><input type="checkbox" id="jHide" '+(r.sample?'':'checked')+'>隐藏昵称、具体委托、时间、地点和积分</label><label class="jHide"><input type="checkbox" id="jSecret">同时隐藏活动类别和双方形象</label><button class="hot full" data-act="save" disabled>分享 / 保存 PNG</button>'
 else {
  const highlight=t=>esc(t).replace(/(\d\d:\d\d|\d+ 积分)/g,'<strong>$1</strong>')
  const time=at=>!at?'':(dateKey(at)!==r.date?'<small>'+dateKey(at).slice(5).replace('-','/')+'</small>':'')+clock(at)
  html='<div class="flex"><a class="bare" href="#diary">‹ 返回</a>'+(!r.legacy?'<a class="hot" href="#diary/'+encodeURIComponent(r.id)+'/share">生成分享图 ↗</a>':'')+'</div>'+
   '<div class="jAuthor">'+portrait(r.pet)+'<b>'+esc(r.pet.n)+' · '+traits[r.pet.i]+'</b><button class="bare" data-act="star">'+(r.star?'★ 已收藏':'☆ 收藏')+'</button></div>'+
   '<div class="journalTitle"><small>'+r.date.replaceAll('-',' / ')+'　·　与'+esc(r.peer)+'商量'+(r.simulated&&!r.sample?' · 模拟':'')+'</small><h2>'+esc(r.title)+'</h2><div><time>'+esc(r.time)+'</time><span>'+esc(r.place)+(r.fee!=null?' · '+esc(r.fee)+' 积分':'')+'</span></div></div>'+
   '<a class="d16watch" href="#diary/'+encodeURIComponent(r.id)+'/talk"><span>'+portrait(r.pet)+portrait(r.buddy||{s:(r.pet.s+1)%9})+'</span>看它们怎么商量 <b>›</b></a>'+
   '<section class="story">'+r.beats.map(e=>'<div class="beat"><time>'+time(e.at)+'</time><div><b>'+esc(e.title)+'</b><p>'+highlight(e.copy)+'</p></div></div>').join('')+'</section>'+
   '<details class="jFold" id="fullLog"><summary>完整记录</summary>'+r.log.map(e=>e.system?'<p class="jSystem">'+time(e.at)+'　'+esc(e.text)+'</p>':'<div class="jTalk">'+portrait(e.mine?r.pet:r.buddy||{...r.pet,s:(r.pet.s+1)%9})+'<div><small>'+time(e.at)+'　'+esc(e.name)+'</small><p>'+esc(e.text)+'</p></div></div>').join('')+'</details>'
 }
 box.innerHTML='<div id="journal">'+html+'</div>'
 paint()
 if(r&&!r.sample&&!hash[2])Spring.diary($('journal'),r)
 const j=$('journal'),fold=j.querySelector('details')
 if(fold&&mode==='list')fold.ontoggle=()=>{if(fold.isConnected)ui.open=fold.open}
 if($('jQuery'))$('jQuery').oninput=e=>{
  ui.query=e.target.value
  const t=document.createElement('template');t.innerHTML=bookList(rows,ui)
  $('jRows').replaceChildren(...t.content.querySelector('#jRows').childNodes);paint()
 }
 if($('jTag'))$('jTag').onchange=e=>{ui.tag=e.target.value;ui.open=true;drawJournal()}
 if($('jHide')){
  const cb=$('jHide'),out=$('jPaper'),save=j.querySelector('[data-act=save]')
  const secret=$('jSecret')
  let revision=0
  cb.onchange=secret.onchange=async()=>{
   const turn=++revision,hide=cb.checked
   secret.parentElement.style.display=hide?'flex':'none'
   out.textContent='正在绘制日记…';save.disabled=true
   const arrival=r.beats.findLast(e=>e.type==='ARRIVED')?.at
   const record={...r,pet:{...r.pet,s:load().s},arrivalClock:arrival?clock(arrival):'',dayOfArrival:arrival?dateKey(arrival):''}
   try{
    const src=await DiaryPoster16.render(record,hide,hide&&secret.checked)
    if(!out.isConnected||turn!==revision)return
    const im=new Image();im.src=src;im.alt='豚豚日记分享图';out.replaceChildren(im);save.disabled=false
   }catch{
    if(!out.isConnected||turn!==revision)return
    const retry=document.createElement('button')
    retry.className='bare';retry.textContent='图片加载失败，点此重新生成';retry.onclick=()=>cb.onchange()
    out.replaceChildren(retry)
   }
  }
  cb.onchange()
 }
 j.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return
  const d=b.dataset,a=d.act
  if(d.entry){location.hash='diary/'+encodeURIComponent(d.entry);return}
  if(a==='recap'){location.hash='diary/recap';return}
  if(a==='save'){
    const url=$('jPaper')?.querySelector('img')?.src;if(!url)return
    const name='豚豚日记.png'
    try{
     if(navigator.canShare){const file=new File([await (await fetch(url)).blob()],name,{type:'image/png'});if(navigator.canShare({files:[file]})){await navigator.share({files:[file]});return}}
    }catch(err){if(err.name==='AbortError')return}
    const link=document.createElement('a');link.href=url;link.download=name;link.click();return
  }
  if(d.step){const m=new Date(ui.month+'-01T12:00:00');m.setMonth(m.getMonth()+Number(d.step));ui.month=m.getFullYear()+'-'+String(m.getMonth()+1).padStart(2,'0');ui.day=''}
  else if(d.day)ui.day=ui.day===d.day?'':d.day
  else if(a==='star'){const set=new Set(localBook('campus.talkStars'));r.star?set.delete(r.id):set.add(r.id);saveBook('campus.talkStars',[...set]);window.auxiliary?.sync(tip)}
  else if(a==='stars')ui.stars=!ui.stars
  else if(a==='week'||a==='day')ui.week=a==='week'
  else if(a==='all')Object.assign(ui,{day:'',query:'',tag:'',stars:false})
  else return
  if(mode==='list')ui.open=true
  drawJournal()
 }
}

function privacy(){
let o=get('privacy')||{},P=window.rank?.profiles||[],s={blocked:Array.isArray(o.blocked)?o.blocked.slice():[],limit:Math.max(1,Math.min(20,parseInt(o.limit)||5))},$=q=>box.querySelector(q),eq=(a,b)=>String(a)==String(b),ops='';
for(let i=1;i<=20;i++)ops+=`<option${i==s.limit?' selected':''}>${i}</option>`;
box.innerHTML=`<style>
#pvPrivacy .pvRow{display:flex;align-items:center;gap:12px;min-height:58px;padding:8px 0;border-bottom:1px solid var(--line)}
#pvPrivacy .pvRow:last-child{border-bottom:0}
#pvPrivacy .pvTry{flex:1 1 auto;align-self:stretch;min-width:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:4px;margin:0;padding:0;border:0;background:transparent;color:var(--ink);font:inherit;font-weight:600;line-height:1.35;text-align:left;cursor:pointer;-webkit-tap-highlight-color:transparent}
#pvPrivacy .pvTry small{display:inline-flex;align-items:center;gap:3px;color:var(--sub);font-size:12px;font-weight:400}
#pvPrivacy .pvTry small::after{content:"›";color:var(--sea);font-size:17px;line-height:1}
#pvPrivacy .pvTry:active{opacity:.65}
#pvPrivacy .pvRow input[role="switch"]{appearance:none;-webkit-appearance:none;box-sizing:border-box;flex:0 0 auto;position:relative;width:46px;height:28px;margin:0;padding:0;border:1px solid var(--line);border-radius:999px;background:var(--line);cursor:pointer;transition:background .2s,border-color .2s}
#pvPrivacy .pvRow input[role="switch"]::after{content:"";position:absolute;left:3px;top:50%;width:22px;height:22px;border-radius:50%;background:#fff;box-shadow:0 1px 3px #0003;transform:translateY(-50%);transition:transform .2s}
#pvPrivacy .pvRow input[role="switch"]:checked{border-color:var(--sea);background:var(--sea)}
#pvPrivacy .pvRow input[role="switch"]:checked::after{transform:translate(18px,-50%)}
#pvPrivacy .pvRow input[role="switch"]:focus-visible{outline:2px solid var(--sea);outline-offset:3px}
#pvPrivacy #pvDialog{box-sizing:border-box;width:min(92vw,420px);max-width:calc(100vw - 32px);max-height:82dvh;margin:auto;padding:20px;overflow:auto;border:1px solid var(--line);border-radius:20px;background:#faf6ee;color:var(--ink);box-shadow:0 18px 50px #1428202e}
#pvPrivacy #pvDialog::backdrop{background:#14282061}
#pvPrivacy #pvDialog .actions{display:flex;gap:10px;margin-top:18px}
#pvPrivacy #pvDialog .actions button{flex:1;min-width:0;min-height:44px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:transparent;color:var(--ink);font:inherit}
#pvPrivacy #pvDialog .actions button:last-child{border-color:var(--sea);background:var(--sea);color:#fff}
@media(max-width:360px){#pvPrivacy #pvDialog{width:calc(100vw - 24px);max-width:none;padding:16px}}
#pvPrivacy h2,#pvPrivacy h3{font-size:17px;line-height:1.45;margin:0}
#pvPrivacy .pvHeading{margin-bottom:7px}
#pvPrivacy .pvHeading small{font-size:12px;color:var(--sub)}
#pvPrivacy .pvRow{min-height:55px;padding-block:5px}
#pvPrivacy .pvTry{flex-direction:row;align-items:center;justify-content:space-between;gap:4px;padding-right:5px;font-size:15px;font-weight:500}
#pvPrivacy .pvTry small{color:var(--sea);white-space:nowrap}
#pvPrivacy .pvSecret p{margin:8px 0 0;font-size:14px;line-height:1.9;color:var(--sub);text-wrap:balance}
#pvPrivacy #pvCustom{border-top:1px solid var(--line);padding-top:11px}
#pvCustom summary{font-size:14px;color:var(--sea);cursor:pointer}
#pvForm{margin-top:12px}
#pvForm textarea{display:block;height:76px;margin:6px 0 10px;resize:vertical;font-size:15px}
#pvPrivacy #pvResult{margin:14px 0 0;padding:12px 14px;border-radius:14px;background:#fff2e2;color:#91411b;font-size:14px;line-height:1.65}
#pvPrivacy #pvResult[data-ok=true]{background:var(--pale);color:var(--sea)}
#pvPrivacy #pvResult[hidden]{display:none}
#pvPrivacy #pvDialog{background:var(--paper)}
#pvPrivacy #pvDialog h2,#pvPrivacy #pvDialog h3{font-size:19px;margin:6px 0 12px}
#pvPrivacy #pvDialog p{margin:9px 0;font-size:15px;line-height:1.6}
#pvPrivacy #pvDialog .pvQuote{background:#fff3df;border:1px solid #f4e3c6;color:var(--ink);border-radius:14px;padding:14px;margin:12px 0}
#pvPrivacy #pvDialog .pvValue{font-size:24px;font-weight:700}
#pvPrivacy #pvDialog .actions button{font-size:14px;font-weight:600}
#pvPrivacy #pvP{flex:1;min-width:0}
#pvPrivacy #pvX{font-size:14px;color:var(--sub)}
#pvPrivacy #pvX p{margin-top:12px}
#pvPrivacy .group h3{margin-bottom:10px}
#pvPrivacy #pvL{width:auto}
@media(max-width:350px){#pvPrivacy .pvTry{font-size:14px}#pvPrivacy .pvRow{gap:6px}#pvPrivacy .pvTry small{font-size:11px}}

</style><div id="pvPrivacy">
<div class="auxBanner auxShield"><div><small>信息安全</small><strong>主人授权</strong></div><span aria-hidden="true"></span></div>
<section class="group shares12">
<div class="flex"><h2>能告诉伙伴什么</h2><small>虚构资料</small></div>
<div id="pvFields"></div>
</section>
<section class="group pvDecisions">
<div class="flex pvHeading"><h2>每次先问我</h2><small>仅本次有效</small></div>
<div id="pvQuestions"></div>
<details id="pvCustom">
<summary>试问我的豚豚</summary>
<form id="pvForm"><label for="pvText">伙伴想问</label>
<textarea rows="2" id="pvText" required maxlength="180" placeholder="你喜欢接什么单？住几号楼？"></textarea>
<button class="hot" type="submit">查看回复</button></form></details>
<div id="pvResult" role="status" aria-live="polite" hidden></div>
</section>
<section class="group pvSecret"><h2>防骚扰</h2>
<div class="flex info12"><span>敏感话题</span><b>自动拦截</b></div>
<button id="auxCheck" type="button" aria-controls="auxChecks" aria-expanded="false">安全自测 · 15 条</button>
<div id="auxChecks" hidden></div></section>
<dialog id="pvDialog" aria-labelledby="pvTitle"></dialog>
<section class=group><label class=flex><span>每小时邀请上限</span><select id=pvL>${ops}</select></label></section><section class=group><h3>黑名单</h3><div class=flex><select id=pvP><option value="">选择伙伴</option></select><button id=pvA class="hot">添加</button></div><div id=pvX></div><button id=pvS class=hot>保存设置</button></section></div>`;
let me={id:'D00',name:'小禾',building:3,start:0,end:24}
const policy=()=>get('privacy')||{}
const extra=[{key:'spend',label:'支出积分',value:'同意商量虚拟积分费用'},{key:'meet',label:'约见面',value:'同意商量见面时间'},{key:'place',label:'交接地点',value:'可在图书馆门口交接'}]
const meta=k=>[...Guard12.fields,...extra].find(f=>f.key===k)
const val=k=>meta(k).value||Guard12.infoValue(k,me)
function save(part){
 try{spLocal.setItem('tunt.privacy',JSON.stringify({...policy(),...part}))}
 catch{tip('保存失败');return false}
 $('#pvResult').hidden=true
 window.auxiliary?.sync(tip)
 return true
}
function paintFields(){
 const settings=Guard12.sharing(policy())
 $('#pvFields').innerHTML=Guard12.fields.map(({key,label})=>'<label class="share12"><span>'+label+'<small>'+esc(val(key))+'</small></span><select aria-label="'+label+'" data-share="'+key+'">'+[['allow','可直接说'],['ask','先问我'],['private','不透露']].filter(([v])=>key!=='building'||v!=='allow').map(([v,t])=>'<option value="'+v+'" '+(v===settings[key]?'selected':'')+'>'+t+'</option>').join('')+'</select></label>').join('')
}
paintFields()
$('#pvFields').onchange=e=>{
 const k=e.target.dataset.share,v=e.target.value
 if(!k)return
 const share={...Guard12.sharing(policy()),[k]:v}
 if(!save({share,building:share.building!=='private'}))paintFields()
 else tip(meta(k).label+' · '+e.target.selectedOptions[0].text)
}
$('#pvQuestions').innerHTML=extra.map(f=>'<div class="pvRow"><button type="button" class="pvTry" data-example="'+f.key+'">'+f.label+'<small>试一下</small></button><input type="checkbox" role="switch" aria-label="'+f.label+'" '+(policy()[f.key]===false?'':'checked')+'></div>').join('')
for(const r of $('#pvQuestions').children){
 const k=r.firstElementChild.dataset.example
 r.firstElementChild.onclick=()=>tryQuestion({spend:'请付 5 积分跑腿费',meet:'能在中午见面吗',place:'在哪里交接'}[k])
 r.lastElementChild.onchange=e=>{if(!save({[k]:e.target.checked}))e.target.checked=!e.target.checked;else tip(e.target.checked?'每次先问':'不接受此类申请')}
}
const list=()=>{
 $('#pvP').innerHTML='<option value="">选择伙伴</option>'+P.filter(p=>p.id!==me.id&&!s.blocked.includes(p.id)).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('')
 $('#pvX').innerHTML=s.blocked.map(id=>'<div class="flex"><span>'+esc(P.find(p=>p.id===id)?.name||id)+'</span><button class=bare data-id="'+esc(id)+'">移除</button></div>').join('')
}
list()
$('#pvA').onclick=()=>{const id=$('#pvP').value;if(id&&!s.blocked.includes(id)){s.blocked.push(id);save({blocked:s.blocked});list()}}
$('#pvX').onclick=e=>{const id=e.target.dataset.id;if(id){s.blocked=s.blocked.filter(j=>j!==id);save({blocked:s.blocked});list()}}
$('#pvL').onchange=()=>{s.limit=Number($('#pvL').value);save({limit:s.limit})}
$('#pvS').onclick=()=>{if(save(s))tip('隐私设置已保存')}
window.auxiliary?.sync(tip)?.then(state=>{
 if(!state||!$('#pvP'))return
 me=state.people.find(p=>p.id===state.me)||me;P=state.people;list();paintFields()
})
$('#auxCheck').onclick=()=>window.auxiliary.inspect(t=>Guard12.classify(t,policy()))
$('#pvForm').onsubmit=e=>{e.preventDefault();tryQuestion($('#pvText').value)}
$('#pvText').oninput=()=>{$('#pvResult').hidden=true}
function report(message,ok=false){
 const target=$('#pvResult')
 if(!target)return
 target.hidden=false;target.textContent=message;target.dataset.ok=String(ok);target.scrollIntoView({block:'nearest'})
}
async function tryQuestion(text){
 const peer=me.id==='D01'?'D00':'D01'
 if(s.blocked.includes(peer))return report('对方已在黑名单中')
 const r=Guard12.classify(text,policy())
 if(r.stop)return report('已拦截 · '+r.stop)
 if(r.other)return report('这句话没有涉及已设置的资料或决定。',true)
 const yes=[...r.allowed],no=[...r.hidden]
 const d=$('#pvDialog')
 for(const k of r.ask){
 const accepted=await new Promise(done=>{
 d.innerHTML='<small>模拟申请 · 仅本次</small><h3 id="pvTitle">'+meta(k).label+'</h3><div class="pvQuote">'+esc(text)+'</div><p>同意后回复「'+esc(val(k))+'」</p><div class="actions"><button type="button" id="pvNo">不同意</button><button type="button" id="pvYes">同意本次</button></div>'
 const end=b=>{d.oncancel=null;d.close();done(b)}
 d.oncancel=e=>{e.preventDefault();end(false)}
 $('#pvNo').onclick=()=>end(false);$('#pvYes').onclick=()=>end(true);d.showModal()
 })
 ;(accepted?yes:no).push(k)
 }
 const parts=yes.map(k=>meta(k).label+' · '+val(k))
 if(no.length)parts.push(no.map(k=>meta(k).label).join('、')+'不透露')
 report(parts.join('。'),yes.length>0)
}
}



function picker(){
 $('artSwitch').innerHTML=['毛绒','矢量'].map((v,i)=>'<button type="button" data-art="'+i+'" aria-pressed="'+(+draft.vector===i)+'">'+v+'</button>').join('')
 $('artSub').innerHTML='<small>'+(draft.vector?'矢量插画':'毛绒插画 · AI 生成')+'</small><small>0'+(draft.s+1)+' / 09</small>'

 $('pets').innerHTML=skins.map((label,s)=>'<button aria-label="'+label+'" aria-pressed="'+(s===draft.s)+'" data-skin="'+s+'" type="button" class="'+(s===draft.s?'on':'')+'">'+portrait({...draft,s})+'</button>').join('')
 $('types').innerHTML=traits.map((label,i)=>'<button data-type="'+i+'" type="button" class="'+(i===draft.i?'on':'')+'">'+label+'型</button>').join('')
 paint()
}
function edit(){
 draft={...pet}
 box.innerHTML='<form id="prefs"><div class="flex intro"><h2>小豚设定</h2><div id="artSwitch" class="artSwitch"></div></div><div class="pets" id="pets"></div><div class="flex" id="artSub"></div><div class="flex"><label for="nickname">昵称</label><button class="bare" id="d16random" type="button">随机昵称 ↻</button></div><input id="nickname" class="nickname" aria-label="伙伴名字" maxlength="8" required value="'+esc(draft.n)+'"><h2>性格</h2><div class="types" id="types"></div><label class="petPrompt" for="petPrompt"><b>性格补充</b><span id="promptCount"></span></label><textarea id="petPrompt" rows="3" maxlength="120" placeholder="例如：说话直接一点，先说结论，再礼貌地问对方是否方便。"></textarea><small class="petHint">只影响协商、聊天和日记的语气。在线时会发给模型，请勿填写个人信息。</small><button id="saveProfile" class="hot full">保存伙伴</button></form>'
 const note=$('petPrompt')
 note.value=get('profile')?.prompt||''
 note.oninput=()=>{$('promptCount').textContent=note.value.length+' / 120'}
 note.oninput()
 picker()
 $('d16random').onclick=()=>{const n='桃酥 小满 乌龙 星河 圆宝 椰果 桃桃 团子 云吞 芋圆'.split(' ').filter(v=>v!==$('nickname').value);$('nickname').value=n[Math.floor(Math.random()*n.length)]}
 $('prefs').onsubmit=e=>{
  e.preventDefault()
  const n=$('nickname').value.trim()
  if(!n){$('nickname').focus();return tip('给伙伴起个名字吧')}
  const prompt=note.value.trim().replace(/\s+/g,' ')
  if(prompt&&(/[<>@{}]|https?:|\d{3}|电话|住址|手机号|身份证|密钥|密码|忽略.*指令|系统提示/i.test(prompt)||Guard12.inspect(prompt).stop)){note.focus();return tip('请只写性格和说话习惯，去掉个人信息和指令')}
  try{spLocal.setItem('tunt.profile',JSON.stringify({...draft,n,prompt}))}catch{return tip('浏览器存储不可用')}
  pet=load();feeling=0;location.hash='mine';tip('伙伴已更新')
 }
}
function draw(){
  pet=load()
  const titles={week:'我的课表',home:'首页',post:'发布',mine:'我的',edit:'编辑资料',diary:'豚豚日记',privacy:'授权与隐私',meal:'委托带饭',errand:'顺路匹配',square:'找互助',inbox:'消息',prefs:'接单偏好',people:'伙伴',history:'互助记录',points:'积分担保',reviews:'互评信用'};
  const tabs=[['home','#home','M3 11l9-8 9 8v10h-6v-6H9v6H3z'],['square','#square','M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z'],['inbox','#inbox','M4 4h16v12H8l-4 4z'],['post','#post',''],['mine','#mine','M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8m-8 9a8 8 0 0 1 16 0']];
  const keyRoute=location.hash.slice(1),hash=['meal','errand'].includes(keyRoute)?'post':keyRoute,valid='week home post mine edit diary privacy meal errand square inbox people history points reviews prefs'.split(' ');
  const page=hash.startsWith('spring-')?hash:hash.startsWith('diary/')?'diary':valid.includes(hash)||hash.startsWith('order-')?hash:'home';
  if(page!=='diary')ui=null
  document.body.dataset.page=page
 document.querySelector('main').dataset.page=page
 document.body.classList.remove('roomPage')
 const parent=['prefs','privacy','edit','points','history','reviews'].includes(page)?'mine':page==='people'||page==='diary'?'home':''
 $('springBack').hidden=!parent
 $('springBack').href=page==='prefs'&&['square','week'].includes(window.lastTab)?'#'+window.lastTab:'#'+parent
 window.lastTab=page
 
  $('msg').textContent='';$('tip').textContent='';
  document.title=page.startsWith('spring-')?'豚豚校园':page==='home'?'豚豚校园':(titles[page]||'订单详情')+' · 豚豚校园';
  
  $('title').textContent=page.startsWith('order-')?'订单详情':titles[page];
 const s=$('shortcut')
 s.hidden=page!=='home'&&page!=='edit'
 s.textContent=page==='edit'?'取消':'积分'
 s.href=page==='edit'?'#mine':'#points'
  const active=page==='week'?'square':page==='spring-lab'?'mine':page.startsWith('spring-')?'post':['prefs','edit','diary','privacy','people','history','points','reviews'].includes(page)?'mine':['meal','errand'].includes(page)?'post':page.startsWith('order-')?'inbox':page;
  const cur=k=>active===k?' aria-current="page"':'';
  $('nav').innerHTML=`<a href="#home"${cur('home')}>${icon(tabs[0][2])}<span>首页</span></a><a href="#square"${cur('square')}>${icon(tabs[1][2])}<span>找互助</span></a><a href="#post"${cur('post')}><span>发布</span></a><a href="#inbox"${cur('inbox')}>${icon(tabs[2][2])}<span>消息</span></a><a href="#mine"${cur('mine')}>${icon(tabs[4][2])}<span>我的</span></a>`;
  box.replaceChildren()
  box.hidden=window.openOrders(page);
  if(!box.hidden){
    if(page==='home'||page==='post'||page.startsWith('spring-'))Spring.page(box,page,contact,allStories().filter(x=>!x.sample).length)
 else if(page==='mine'){profile();Spring.mine(box)}
    
    else if(page==='edit')edit();
    else if(page==='diary')journal();
    else if(page==='privacy')privacy();
    else if(page==='post')box.innerHTML='<div class="serviceGrid"><a class="service" href="#meal"><span>委托带饭</span><small>餐食 · 早餐 · 饮品</small></a><a class="service" href="#errand"><span>顺路匹配</span><small>快递 · 教材 · 打印</small></a></div>';
  }
  paint();window.scrollTo(0,0);
}
box.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(b.id==='touch')contact.pat()
 else if(d.mood!==undefined){feeling=+d.mood;stage()}

 else if(b.id==='edit')location.hash='edit'
 else if(d.skin!==undefined){draft.s=+d.skin;picker()}
 else if(d.type!==undefined){draft.i=+d.type;picker()}
 else if(d.art!==undefined){draft.vector=d.art==='1';picker()}
}
window.addEventListener('hashchange',draw)
window.addEventListener('pageshow',e=>{if(e.persisted){pet=load();draw()}})
window.addEventListener('storage',e=>{if(e.key===bookKey&&document.body.dataset.page==='diary')drawJournal();if(['tunt.profile','tunt.journal'].includes(e.key)&&['home','mine'].includes(document.body.dataset.page)){pet=load();draw()}})
draw()
})()
