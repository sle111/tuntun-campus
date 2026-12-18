;(function(){
'use strict'
const $=id=>document.getElementById(id),box=$('homeView')
const traits=['元气','温柔','理性','幽默','傲娇','松弛']
const headings={home:'豚豚小窝',help:'互助',inbox:'消息',mine:'我的',edit:'我的伙伴'}
const routes=[
 ['/11','委托带饭','发布委托，确认交接','M4 10h16q-1 9-8 9T4 10M8 21h8M7 7l3-4m1 4 3-4m1 4 3-4'],
 ['/15','找顺路的伙伴','按地点、时间和偏好匹配','M15 15l6 6M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M7 10h6m-3-3v6'],
 ['/12','授权与隐私','信息权限和防打扰','M12 3 4 6v6q0 6 8 9 8-3 8-9V6ZM8 12l3 3 5-6'],
 ['/13','积分担保','冻结、退回与争议处理','M3 6h17v14H3zM3 6l13-4v4m5 5h-7v5h7z'],
 ['/14','互评与信用','查看履约记录和信用规则','M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'],
 ['/16','豚豚日记','约同学，收藏今天的故事','M5 3h15v18H5zM3 8h4m-4 8h4m4-7h5m-5 5h4'],
 ['/room','多人互助','一起接单，看联机进度','M9 4a3 3 0 1 0 0 6 3 3 0 1 0 0-6M2 20q0-7 7-7t7 7m0-15q6 2 0 5m1 3q5 1 5 7'],
 ['/ledger','联机账本','查看互助单的积分流水','M4 3h16v18l-4-2-4 2-4-2-4 2zM8 8h8m-8 4h5']
]
const tabs=[
 ['home','小窝','M3 11 12 3 21 11V21H15V14H9V21H3Z'],
 ['help','互助','M3 8h16l-4-4M21 16H5l4 4'],
 ['inbox','消息','M3 4H21V18H10L5 21V18H3ZM7 9H17M7 13H13'],
 ['book','日记',routes[5][3]],['mine','我的','M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3M4 21C4 11 20 11 20 21Z']
]
const ideas=[
 ['带饭',['带份热干面','捎杯豆浆','带一碗牛肉面','买个饭团']],
 ['取件',['取个快递','帮取资料','带回打印件']],
 ['跑腿',['送把伞','捎本书','买瓶水']],
 ['饮品',['带杯奶茶','买杯咖啡','带杯柠檬茶']],
 ['其他',['借个充电宝','买支笔','捎个文件袋']]
]
const lines=['好耶！今天一起去哪儿？','慢慢说，我在听呢。','今天想先安排哪件事？','小跑腿已就位，等你发令！','刚好有空，听你说说吧。','不着急，咱们慢慢来。']
const icon=d=>'<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const get=k=>{try{return JSON.parse(localStorage.getItem('tunt.'+k))}catch{return null}}
function load(){
 const p=get('profile')
 return {n:typeof p?.n==='string'&&p.n.trim()?Array.from(p.n.trim()).slice(0,8).join(''):'小满',s:Number.isInteger(p?.s)&&skins[p.s]?p.s:3,i:Number.isInteger(p?.i)&&traits[p.i]?p.i:0,vector:p?.vector===true}
}
let pet=load(),draft,topic=0,feeling=0,task='',timer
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
const entries=(ids,short=false)=>'<div class="group">'+ids.map(k=>{
 const [url,title,line,path]=routes[k]
 return '<a class="entry" href="'+url+'"><span class="symbol">'+icon(path)+'</span><span><b>'+title+'</b>'+(short?'':'<small>'+line+'</small>')+'</span><span class="end">›</span></a>'
}).join('')+'</div>'
function record(){
 const t=get('task'),r=get('journal')
 if(!r?.task?.food)return null
 if(t?.id&&r.id&&t.id!==r.id)return null
 const label=r.status==='人工复核'?'争议复核中':r.status==='人工放款'?'复核放款':({3:'待主人确认',4:'约好待碰面',5:'到达待签收',6:'已签收',7:'已完成互评',8:'已退回积分'})[r.stage]||'协商中'
 return {url:r.stage>=6||!sessionStorage.getItem('tunt.seat')?'/16':'/live',label,food:r.task.food,date:r.date||'',peer:r.peer||''}
}
function notice(r){
 if(!r)return ''
 return '<a class="ping" href="'+r.url+'">'+portrait(pet)+'<span><b>'+esc(r.label)+' · '+esc(r.food)+'</b><small>'+esc([r.date,r.peer].filter(Boolean).join(' · '))+'</small></span><span class="end">›</span></a>'
}
function stage(){
 const text=[lines[pet.i],'被你发现啦。','让我靠一会儿吧。','嗯，换条路会更快吗？','呼……再睡五分钟。'][feeling]
 $('stage').innerHTML='<button id="touch" aria-label="摸摸伙伴">'+portrait(pet,feeling,'large')+emblem(feeling)+'</button><b>'+esc(pet.n)+'</b><small>　·　'+traits[pet.i]+'型</small><p>'+text+'</p><div class="moods">'+mood.map((m,k)=>'<button data-mood="'+k+'" class="'+(k===feeling?'on':'')+'">'+m+'</button>').join('')+'</div>'
 paint()
}
function choices(){
 $('choices').innerHTML='<div class="topics">'+ideas.map(([label],i)=>'<button data-topic="'+i+'" class="'+(i===topic?'on':'')+'">'+label+'</button>').join('')+'</div><div id="ideas">'+ideas[topic][1].map((title,k)=>'<button data-idea="'+k+'">'+title+'</button>').join('')+'</div>'
}
function home(){
 box.innerHTML=notice(record())+'<div id="stage"></div><div class="flex intro"><h2>想让我做什么？</h2><a class="bare" href="/12">我的授权</a></div><form id="compose" class="write"><textarea id="task" aria-label="委托" rows="2" maxlength="110" placeholder="帮我带份热干面，12 点前送到 3 号楼">'+esc(task)+'</textarea><div class="flex"><a class="bare" href="/15">找顺路伙伴 ›</a><button class="hot" id="ask">交给'+esc(pet.n)+' ↗</button></div></form><div id="choices"></div>'
 stage();choices()
 $('task').oninput=e=>task=e.target.value
 $('compose').onsubmit=e=>{
  e.preventDefault()
  const text=$('task').value.trim()
  if(!text){$('task').focus();return tip('先写下想委托的事')}
  sessionStorage.setItem('tunt.compose',text);location.assign('/11')
 }
}
function profile(){
 box.innerHTML='<div class="headerPet">'+portrait(pet)+'<div><strong>'+esc(pet.n)+'</strong><small>'+skins[pet.s]+' · '+traits[pet.i]+'型</small></div><button id="edit" class="bare">编辑伙伴 ›</button></div><h2>校园互助</h2>'+entries([0,4,2,3,1,5],true)+'<h2>多人联机</h2>'+entries([6,7],true)
}
function picker(){
 $('pets').innerHTML=skins.map((label,s)=>'<button data-skin="'+s+'" type="button" class="'+(s===draft.s?'on':'')+'">'+portrait({...draft,s})+label+'</button>').join('')
 $('types').innerHTML=traits.map((label,i)=>'<button data-type="'+i+'" type="button" class="'+(i===draft.i?'on':'')+'">'+label+'型</button>').join('')
 paint()
}
function edit(){
 draft={...pet}
 box.innerHTML='<form id="prefs"><div class="flex intro"><h2>伙伴名字</h2><button type="button" id="switch" class="bare">'+(draft.vector?'换成毛绒':'换成插画')+'</button></div><input id="nickname" class="nickname" aria-label="伙伴名字" maxlength="8" required value="'+esc(draft.n)+'"><h2>形象</h2><div class="pets" id="pets"></div><h2>性格</h2><div class="types" id="types"></div><button id="saveProfile" class="hot full">保存伙伴</button></form>'
 picker()
 $('prefs').onsubmit=e=>{
  e.preventDefault()
  const n=$('nickname').value.trim()
  if(!n){$('nickname').focus();return tip('给伙伴起个名字吧')}
  try{localStorage.setItem('tunt.profile',JSON.stringify({...draft,n}))}catch{return tip('浏览器存储不可用')}
  pet=load();feeling=0;location.hash='mine';tip('伙伴已更新')
 }
}
function draw(){
 const key=location.hash.slice(1)
 const page=Object.hasOwn(headings,key)?key:'home'
 $('title').textContent=document.title=headings[page]
 $('shortcut').textContent=page==='edit'?'取消':'多人互助 ↗'
 $('shortcut').href=page==='edit'?'#mine':'/room'
 $('nav').innerHTML=tabs.map(([k,name,path])=>'<a href="'+(k==='book'?'/16':'#'+k)+'"'+(k===(page==='edit'?'mine':page)?' aria-current="page"':'')+'>'+icon(path)+name+'</a>').join('')
 if(page==='home')home()
 if(page==='help')box.innerHTML=entries([0,1,6])+'<h2>我的互助</h2>'+entries([7,3,4,2])
 if(page==='inbox'){
  const r=record()
  box.innerHTML=(r?notice(r):'<div class="empty">'+portrait(pet,4)+'<p>还没有互助消息</p></div>')+entries([6,7])
 }
 if(page==='mine')profile()
 if(page==='edit')edit()
 paint();window.scrollTo(0,0)
}
box.onclick=e=>{
 const b=e.target.closest('button');if(!b)return
 const d=b.dataset
 if(b.id==='touch'||d.mood!==undefined){feeling=d.mood!==undefined?+d.mood:(feeling+1)%5;stage()}
 else if(d.topic!==undefined){topic=+d.topic;choices()}
 else if(d.idea!==undefined){task=$('task').value=ideas[topic][1][+d.idea];$('task').focus()}
 else if(b.id==='edit')location.hash='edit'
 else if(d.skin!==undefined){draft.s=+d.skin;picker()}
 else if(d.type!==undefined){draft.i=+d.type;picker()}
 else if(b.id==='switch'){draft.vector=!draft.vector;b.textContent=draft.vector?'换成毛绒':'换成插画';picker()}
}
window.addEventListener('hashchange',draw)
window.addEventListener('pageshow',e=>{if(e.persisted){pet=load();draw()}})
window.addEventListener('storage',e=>{if(['tunt.profile','tunt.journal'].includes(e.key)&&location.hash!=='#edit'){pet=load();draw()}})
draw()
})()
