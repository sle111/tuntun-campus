window.Campus=(()=>{
'use strict'
let api,root,tab='',records,me,orders={},confirmed,keySeen='',noticeTimer
const $=id=>root?.getElementById(id)
// 只在本页加载一次。各子页面仍通过 Shadow DOM 隔离样式，弱网下无需逐次等待 304。
let campusCss=''
const styleReady=location.protocol==='file:'?null:fetch('/campus-ui.css',{signal:AbortSignal.timeout(8000)})
 .then(r=>r.ok&&r.headers.get('content-type')?.includes('text/css')?r.text():'')
 .then(css=>{campusCss=css}).catch(()=>{})
function mountStyle(host){
 const apply=()=>{
  const el=document.createElement(campusCss?'style':'link')
  if(campusCss)el.textContent=campusCss
  else{el.rel='stylesheet';el.href='/campus-ui.css'}
  host.prepend(el)
 }
 if(campusCss||!styleReady)return apply()
 const view=host.getElementById('view')
 view.hidden=true
 styleReady.then(()=>{if(host.host.isConnected){apply();view.hidden=false}})
}
const page=()=>tab
const state={on:spLocal.getItem('tunt.autoFind')!=='off',tab:0,mode:'idle',current:null,ignored:[],slot:'12:30'}
const fields=Guard12.fields.map((f,i)=>[i===0?'偏好接单类型':f.label,['heart','clock','building','phone','room','book'][i]])
const petName=()=>clean(Spring.partners.own().n)
const selfSkin=()=>Spring.partners.own().s
const glyphs={
find:'M16 16l5 5M11 3a8 8 0 1 0 .01 0M8 11h6m-3-3v6',
chat:'M4 4h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9l-5 4V17a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M7 9h10M7 13h6',
people:'M9 3a4 4 0 1 1-.01 0M2 21v-2a7 6 0 0 1 14 0v2M16 4q6 4 0 7M18 14q4 2 4 7',
privacy:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM8 12l3 3 5-6',
prefs:'M3 6h7m4 0h7M3 17h11m4 0h3M10 3v6m7 5v6',
go:'M9 5l7 7-7 7',star:'M12 2l3 6 7 1-5 5 1.2 7-6.2-3.4L5.8 21 7 14 2 9l7-1Z',
clock:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',heart:'M12 20L4 12C-2 4 8 1 12 7c4-6 14-3 8 5z',
book:'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0zM12 6v14',
phone:'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2M10 18h4',
building:'M4 21V4h12v17M16 10h4v11M2 21h20M8 8h1m3 0h1M8 12h1m3 0h1M9 21v-5h3v5',
room:'M5 21V3h14v18M3 21h18M14 12h1',limit:'M3 4v7h6M3 11a9 9 0 1 1 2 7M12 7v5l3 2',
stop:'M12 3a9 9 0 1 0 .01 0M6 6l12 12',leaf:'M20 3Q2 3 5 17 21 21 20 3ZM3 21l11-11',
check:'M4 13l5 5 11-12',mail:'M3 6h18v13H3zM3 6l9 7 9-7',down:'M5 9l7 7 7-7'}
const icon=k=>`<svg aria-hidden="true" class="icon ${k==='go'?'go':''}" viewBox="0 0 24 24"><path d="${glyphs[k]}"/></svg>`
const pet=(n=3,size=46,live=false)=>`<span class="avi ${live?'live':''}" style="--size:${size}px"><canvas width="240" height="240" data-sprite="${n}"></canvas></span>`
const sw=(key,name,on)=>`<button class="sw" role="switch" aria-label="${name}" aria-checked="${on}" data-a="${key}"><i></i></button>`
const btn=(key,name,cls='link')=>`<button class="${cls}" data-a="${key}">${name}</button>`
const header=(name,action='')=>`<header><h1>${name}</h1>${action}</header>`
const group=(name,right='')=>`<div class="between groupTitle"><h2>${name}</h2>${right}</div>`
const days=Array.from('一二三四五六日')
const mins=s=>Number(s.slice(0,2))*60+Number(s.slice(3,5))
const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
const spanText=([a,b])=>fmt(a)+'–'+fmt(b)
const clean=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const bellExample=[['1–2','08:00','09:35'],['3–4','10:00','11:35'],['5–6','13:30','15:05'],['7–8','15:25','17:00'],['9–10','18:30','20:05']]
let bells=bellExample.map(([label,a,b])=>({label:label+'节',a:mins(a),b:mins(b)}))
const blockName=id=>id<0?classBlock(id).label+'课程':'第'+bells[id].label
const enrolled=(id,name='')=>({id,get a(){return classBlock(id).a},get b(){return classBlock(id).b},get name(){return name||blockName(id)}})
const classes=[
 [enrolled(0,'高等数学'),enrolled(1,'大学英语'),enrolled(2,'设计基础')],
 [enrolled(1,'程序设计'),enrolled(3,'体育')],
 [enrolled(0,'大学物理'),enrolled(2,'实验课'),enrolled(4,'社团实践')],
 [enrolled(1,'线性代数'),enrolled(2,'写作')],
 [enrolled(0,'大学英语'),enrolled(3,'计算机基础')],[],[]
]
const booked=days.map(()=>[])

const today=()=>CampusTime.weekday(CampusTime.day(Date.now()))
const walking=o=>rank.category(o.raw)==='陪伴'
const deadline=o=>CampusTime.label(o.date)+' '+o.time+(walking(o)?' 前到达':' 前送到')
const initialDay=today()
Object.assign(state,{day:initialDay,pad:15,peerSlot:0,accepted:booked[initialDay]})
const dayName=()=> '周'+days[state.day]
const journey=o=>[mins(o.time)-20,mins(o.time)]
const overlap=([a,b],[c,d])=>a<d&&c<b
const fits=(slots,[start,end])=>slots.some(([a,b])=>start>=a&&end<=b)
function windows(rows,range,pad,taken=[]){
 let [left,right]=range.split('–').map(mins)
 const gaps=[]
 const busy=rows.map(l=>[l.a-pad,l.b+pad]).concat(taken.map(i=>journey(orders[i]))).sort((x,y)=>x[0]-y[0])
 for(const [a,b] of busy){
  if(a>=right)break
  if(a-left>=20)gaps.push([left,a])
  left=Math.max(left,b)
 }
 if(right-left>=20)gaps.push([left,right])
 return gaps
}

const hoursKey='tunt.campus.weeklyAvailability:v1'
const copyHours=source=>source.map(r=>r.map(pair=>pair.slice()))
function freshHours(){
 try{
  const values=JSON.parse(spLocal.getItem(hoursKey))
  if(Array.isArray(values)&&values.length===7&&values.every(day=>Array.isArray(day)&&day.every((pair,j)=>Array.isArray(pair)&&pair.length===2&&pair.every(n=>Number.isInteger(n)&&n>=0&&n<1440)&&pair[1]-pair[0]>=20&&(!j||day[j-1][1]<pair[0]))))return values
 }catch{}
 return days.map(()=>[[695,810],[1020,1110]])
}
let hours=freshHours(),draftHours,editDay,previousPrefs,disabledTimes
const dayHours=(d=state.day,ranges=hours[d])=>ranges.flatMap(pair=>windows(classes[d],spanText(pair),state.pad,booked[d]))
const free=()=>dayHours()
const offDay=()=>!hours[state.day].length
const hoursSummary=()=>offDay()?'不接单':hours[state.day].length===1?spanText(hours[state.day][0]):hours[state.day].length+' 个时段'

const spanPresets=[[[690,810]],[[1050,1230]],[[690,810],[1050,1230]],[[480,1260]]]
const presetLabels=['午间','晚间','午间＋晚间','8–21 点']
function openHours(){
 previousPrefs=$('sheetPanel').open&&$('cat')?['cat','fee','dist'].map(k=>[k,$(k).value]):null
 editDay=state.day
 draftHours=copyHours(hours)
 disabledTimes=days.map(()=>[])
 drawHours()
}
function inputsForDay(){
 const pairs=Array.from(root.querySelectorAll('#hourRanges .hourPair'),el=>Array.from(el.querySelectorAll('input'),field=>field.value?mins(field.value):NaN))
 return pairs
}
function validateHours(pairs){
 if(pairs.some(([a,b])=>!Number.isFinite(a)||!Number.isFinite(b)))return {error:'请补全开始和结束时间'}
 if(pairs.some(([a,b])=>a>=b))return {error:'结束时间要晚于开始时间'}
 const ranges=[]
 for(const [a,b] of pairs.slice().sort((x,y)=>x[0]-y[0])){
  const last=ranges.at(-1)
  if(last&&a<last[1])return {error:'时段重叠，请调整时间'}
  if(last&&a===last[1])last[1]=b
  else ranges.push([a,b])
 }
 if(ranges.some(([a,b])=>b-a<20))return {error:'每段至少需要 20 分钟'}
 return {ranges}
}
function showEffective(){
 const result=validateHours(inputsForDay())
 const target=$('actualHours')
 if(result.error){target.innerHTML='<span role="alert">'+result.error+'</span>';return false}
 const slots=dayHours(editDay,result.ranges)
 target.innerHTML='<b>周'+days[editDay]+'实际可接</b><div>'+(slots.length?slots.map(p=>'<span>'+spanText(p)+'</span>').join(''):result.ranges.length?'扣除课程、赶路和已接单后，暂无空档':'休息，不接单')+'</div>'
 return true
}
function drawHours(){
 const ranges=draftHours[editDay],open=ranges.length>0
 const nav=days.map((d,j)=>'<button data-a="hoursDay:'+j+'" aria-pressed="'+(editDay===j)+'" aria-label="周'+d+(draftHours[j].length?'':' 不接单')+'" class="'+(draftHours[j].length?'':'dayOff')+'">周'+d+'</button>').join('')
 const pairs=ranges.map(([a,b],j)=>'<div class="hourPair"><input type="time" aria-label="时段'+(j+1)+'开始" value="'+fmt(a)+'"><span>至</span><input type="time" aria-label="时段'+(j+1)+'结束" value="'+fmt(b)+'"><button data-a="dropHour:'+j+'" aria-label="删除时段'+(j+1)+'">×</button></div>').join('')
 pop('<section class="hourEditor"><h2>可接单时间</h2><div class="hoursDays">'+nav+'</div><div class="between hoursOn"><b>周'+days[editDay]+'接单</b>'+sw('hoursOn','周'+days[editDay]+'接单',open)+'</div>'+
 (open?'<div class="hourPresets">'+presetLabels.map((name,j)=>btn('hoursPreset:'+j,name,'shortTime')).join('')+'</div>':'')+
 '<div id="hourRanges">'+pairs+'</div>'+(open?btn('addHour','＋ 添加时段','link addHour'):'')+
 '<div id="actualHours" aria-live="polite"></div><div class="copyLine">'+btn('copyHours:5','复制到工作日')+btn('copyHours:7','复制到全周')+'</div><small id="hoursNote" role="status"></small><div class="actions">'+btn('cancelHours','取消','soft')+btn('saveHours',editing?'应用到课表':'保存时间','primary')+'</div></section>')
 showEffective()
}
function finishHours(panel){
 if(previousPrefs){prefs();for(const [k,v] of previousPrefs)$(k).value=v;previousPrefs=null}
 else panel.close()
}
function hourAction(k,i,d){
 if(k==='hours'){openHours();return true}
 if(k==='cancelHours'){finishHours(d);return true}
 if(!['hoursDay','hoursOn','hoursPreset','dropHour','addHour','copyHours','saveHours'].includes(k))return false
 const raw=inputsForDay(),check=validateHours(raw)
 if(k==='dropHour'){raw.splice(i,1);draftHours[editDay]=raw.map(pair=>pair.map(n=>Number.isFinite(n)?n:0))}
 else if(k==='hoursOn'){
  if(raw.length){disabledTimes[editDay]=check.ranges||[];draftHours[editDay]=[]}
  else draftHours[editDay]=disabledTimes[editDay].length?disabledTimes[editDay]:[[480,1260]]
 }else if(k==='hoursPreset')draftHours[editDay]=spanPresets[i].map(pair=>pair.slice())
 else{
  if(check.error){showEffective();return true}
  draftHours[editDay]=check.ranges
  if(k==='hoursDay')editDay=i
  if(k==='addHour'){
   const pairs=check.ranges
   let pair=pairs.length===1&&pairs[0][1]<=1020?[1050,1230]:null
   for(const [left,right] of [[pairs.at(-1)[1],1439],[480,pairs[0][0]],...pairs.slice(0,-1).map((p,j)=>[p[1],pairs[j+1][0]]),[0,pairs[0][0]]]){
    if(pair)break
    if(right-left<20)continue
    const start=left+(right-left>=90?30:0)
    pair=[start,Math.min(start+60,right)];break
   }
   if(!pair){$('hoursNote').textContent='请先缩短已有时段，留出至少 20 分钟';return true}
   draftHours[editDay].push(pair)
  }
  if(k==='copyHours'){
   for(let j=0;j<i;j++)draftHours[j]=check.ranges.map(pair=>pair.slice())
   drawHours()
   $('hoursNote').textContent=i===5?'已复制到周一至周五，保存后生效':'已复制到全周，保存后生效'
   return true
  }
  if(k==='saveHours'){
   const changed=JSON.stringify(hours)!==JSON.stringify(draftHours)
   hours=copyHours(draftHours)
   if(editing){finishHours(d);render(false);return true}
   let ok=true
   try{spLocal.setItem(hoursKey,JSON.stringify(hours))}catch{ok=false}
   finishHours(d)
   if(changed)newPlan()
   else render(false)
   notify(ok?'已保存可接单时间':'时间已更新，本次打开有效')
   return true
  }
 }
 drawHours()
 if(k==='addHour')root.querySelector('#hourRanges .hourPair:last-child').scrollIntoView({block:'nearest'})
 return true
}



const during=o=>CampusTime.label(o.date)+' '+spanText(journey(o))
const weekLink=()=>{
 const slots=free()
 return btn('tab:week','<span class="calbadge">'+icon('book')+'</span><span class="grow"><b>我的课表</b><small>'+dayName()+' · '+(slots.length?slots.length+' 段空闲':'暂无空闲')+'</small></span><span class="next">'+(slots.length?spanText(slots.find(s=>state.current?.day===state.day&&fits([s],journey(state.current)))||slots[0]):'查看')+'</span>'+icon('go'),'weekLink row wide')
}

function lessonMark(name){
 const kind=/英语|语言|外语/.test(name)?'en':/数学|代数|物理|实验/.test(name)?'math':/编程|计算机|程序/.test(name)?'code':/设计|美术|绘画|艺术/.test(name)?'art':'book'
 const paths={
 math:'<rect x="7" y="4" width="18" height="24" rx="4" fill="#ffdf91"/><rect x="10" y="7.5" width="12" height="5.5" rx="1.5" fill="#fff9e2"/><path d="M11 18h1m4 0h.4m4 0h.5M11 23h1m4 0h.4m4 0h.5" stroke-width="2.4"/>',
 en:'<path d="M5 17v-3a11 11 0 0 1 22 0v4" fill="none" stroke-width="2.5"/><rect x="4" y="14" width="7" height="11" rx="3" fill="#bad9fb"/><rect x="21" y="14" width="7" height="11" rx="3" fill="#bad9fb"/><path d="M25 25q-1 3-7 3h-1" fill="none"/>',
 art:'<path d="M16 4C2 3 0 21 9 26c8 5 12-1 10-4-2-5 1-6 4-5 8 2 6-13-7-13z" fill="#f9d1b7"/><g stroke="none"><circle cx="10" cy="13" r="2.2" fill="#76ab93"/><circle cx="16" cy="9" r="2.2" fill="#e5886b"/><circle cx="22" cy="11" r="2.2" fill="#997ea7"/><circle cx="10" cy="20" r="2.2" fill="#d8972e"/></g>',
 code:'<rect x="5" y="6" width="22" height="17" rx="3" fill="#bce1e2"/><path d="M3 25h26M13 11l-4 3 4 3m6-6l4 3-4 3" fill="none"/>',
 book:'<path d="M3 7q7-3 13 1q6-4 13-1v18q-7-3-13 1q-6-4-13-1ZM16 8v18" fill="#ddd7fa"/><path d="M7 13l5 1m7 0 5-1M7 18l5 1m7 0 5-1"/>'}
 return '<span class="schoolMark '+kind+'"><svg viewBox="0 0 32 32" aria-hidden="true">'+paths[kind]+'</svg></span>'
}
const dayBackdrop=`<svg viewBox="0 0 370 142" class="meadow" preserveAspectRatio="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
<defs><clipPath id="tuft" clipPathUnits="objectBoundingBox"><path transform="scale(.002777778)" d="M152 54L145 40Q110 56 92 32Q102 8 142 24Q146 2 171 1Q177 33 151 38L157 50Q204 22 231 39Q245 46 238 67C306 80 334 160 311 217Q328 255 299 268C269 365 106 361 66 293C19 290 8 249 22 242Q42 234 59 246C72 209 110 243 86 277Q116 293 101 239Q82 200 90 169Q57 171 67 135Q79 105 115 63Z"/></clipPath>
<linearGradient id="field" x1="0" y1="0" x2="0.42" y2="1"><stop stop-color="#d6eae1"/><stop offset=".68" stop-color="#eef4d5"/><stop offset="1" stop-color="#ffeeb7"/></linearGradient>
<linearGradient id="mist"><stop stop-color="#e8f2de"/><stop offset=".45" stop-color="#e8f2de" stop-opacity=".93"/><stop offset=".56" stop-color="#e8f2de" stop-opacity="0"/></linearGradient>
<linearGradient id="lawn" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#c9df98"/><stop offset="1" stop-color="#a6ce8f"/></linearGradient>
<g id="t"><path fill="#89b485" d="M-7 0Q-14-7-7-25Q-2-39 3-31Q10-23 9-8Q8 3-7 0Z"/><path stroke="#6b946e" d="M0 5V-22m0 11l5-6m-5 10l-4-6" stroke-width="1.3" fill="none"/></g>
<g id="f"><path d="M0 0V7l3-3" stroke="#80a95d" fill="none" stroke-width="1.1"/><path fill="#fffef7" d="M0-1q-5-4-3 1q-3 3 2 2q2 4 3 0q5-1 1-3q1-4-3 0"/><circle r="1.6" fill="#efb035"/></g>
</defs>
<path fill="url(#field)" d="M0 0h370v142H0z"/>
<circle cx="330" cy="36" r="23" fill="#fff5bf" opacity=".68"/><circle cx="330" cy="36" r="18" fill="#ffdc79"/>
<path fill="#fffef2" opacity=".91" d="M291 49Q289 41 304 40q9-20 23-3q11-5 14 4q16-3 18 7zM151 53q0-9 10-9q5-12 14-5q6-19 24-10q6 4 7 13q15-3 17 8z"/>
<path stroke="#679a84" stroke-width="1.6" d="M227 25q4-1 7 3q2-5 7-5m-26 12q3 0 5 2q1-3 5-3" fill="none" stroke-linecap="round"/>
<path fill="#b6d6ac" d="M60 106Q128 66 176 87T292 82Q352 53 393 67V146H60Z"/>
<g transform="translate(192 63)">
<path fill="#f9ecd0" d="M0 11h87v27H0z"/><path fill="#d49468" d="M-5 11L3 3h79l8 8z"/>
<path stroke="#a8b7a3" stroke-width="6" stroke-dasharray="3 5" d="M3 18h80M3 29h80"/>
<path fill="#fff4d4" d="M21-7h19v43H21z"/><path fill="#cf8259" d="M18-6l12-12L43-6z"/><circle cx="30.5" cy="2" r="6.2" fill="#faf8df" stroke="#c7865b" stroke-width="1.4"/><path stroke="#a67147" d="M30 2v-4m0 4l3 1M30-17v-6"/><path fill="#dd935e" d="M30-22l9 2-9 2z"/><path fill="#a3b69e" d="M26 36V18a4.5 4.5 0 0 1 9 0v18z"/>
</g>
<use href="#t" transform="translate(194 100) scale(.9)"/><use href="#t" transform="translate(201 98) scale(.65)"/><use href="#t" transform="translate(242 97) scale(1.1)"/><use href="#t" transform="translate(358 94) scale(1.5)"/><use href="#t" transform="translate(338 107) scale(1.15)"/>
<path fill="#d7e7a6" d="M-10 111Q121 75 251 103T392 78V152H0Z"/>
<path fill="url(#lawn)" d="M49 149Q136 101 227 111T377 89V154H0Z"/>
<path fill="#fcf0ba" d="M214 99Q251 105 211 119T208 148H163Q152 131 200 119T214 99Z"/>
<path fill="#8bb977" d="M218 145q39-19 80-11q16-13 35-7q5-16 15-10q3-19 24-18v48Z"/>
<use href="#f" x="345" y="124"/><use href="#f" transform="translate(332 131) scale(.7)"/><use href="#f" x="358" y="114"/><use href="#f" x="230" y="127"/><use href="#f" transform="translate(240 130) scale(.7)"/>
<path fill="url(#mist)" d="M0 0h370v142H0z"/>
</svg>`
const lengthText=m=>(m>=60?Math.floor(m/60)+' 小时':'')+(m%60?(m>=60?' ':'')+(m%60)+' 分钟':'')
function dayBlock({pair,lessonId,orderId}){
 const [begin,end]=pair
 const isLesson=lessonId!==undefined, isOrder=orderId!==undefined
 const l=classes[state.day][lessonId]
 const o=orders[orderId]
 const pending=!editing&&!isLesson&&!isOrder&&state.current?.day===state.day&&fits([pair],journey(state.current))?state.current:null
 const kind=isLesson?'courseTime':isOrder?'bookedTime':'openTime'
 let detail=''
 if(isLesson&&!editing)detail='<div class="cell row wide">'+lessonMark(l.name)+'<b class="grow">'+clean(l.name)+'</b></div>'
 else if(isLesson)detail=btn('edit:'+lessonId,lessonMark(l.name)+'<b class="grow">'+clean(l.name)+'</b>'+icon('go'),'cell row wide')
 else if(isOrder)detail=btn('bookedInfo:'+orderId,'<span class="cut '+o.pic+'"></span><b class="grow">'+o.food+'</b><small>'+(o.raw.stage==='offered'?'待对方确认':'已接单')+'</small>'+icon('go'),'cell row wide')
 else detail='<div class="cell"><div class="row">'+icon('leaf')+'<b>可接单</b><small>'+lengthText(end-begin)+'</small></div>'+
 (pending?btn('tab:chat',deadline(pending)+' · '+pending.food+' 待确认 '+icon('go'),'slotMatch wide'):'')+'</div>'
 return '<div class="entry '+kind+'" aria-label="'+spanText(pair)+'"><div class="hours"><time>'+fmt(begin)+'</time><time>'+fmt(end)+'</time></div><div class="spine"><i></i></div>'+detail+'</div>'
}



const weekKey='tunt.campus.classGrid:v2'
const bookIcon='<svg class="classBook" viewBox="0 0 24 20" aria-hidden="true"><path d="M1 4.2Q6 2.3 12 5.7Q18 2.3 23 4.2V17Q17 15.5 12 18Q7 15.5 1 17Z" fill="#d1e4ff"/><path d="M2.3 2.3Q7 .9 11.4 4.2V16Q7 13.5 2.3 14.6Z" fill="#fffef3"/><path d="M21.7 2.3Q17 .9 12.6 4.2V16Q17 13.5 21.7 14.6Z" fill="white"/><path d="M16.3 2.35L19.3 1.95V9L17.8 7.6 16.3 9Z" fill="#f4bf56"/></svg>'
let editing=null
function classBlock(id,times=bells){
 if(id===-1)return {id,label:'午间',a:times[1].b,b:times[2].a}
 if(id===-2)return {id,label:'晚间',a:times[3].b,b:times[4].a}
 return {...times[id],id}
}
function selectableBlocks(){
 return [0,1,-1,2,3,-2,4].map(id=>classBlock(id)).filter(slot=>slot.a<slot.b)
}
function loadGrid(){
 try{
  const saved=JSON.parse(spLocal.getItem(weekKey))
  if(!saved||!Array.isArray(saved.week)||saved.week.length!==7||!Array.isArray(saved.times)||saved.times.length!==5)return
  const times=saved.times.map(([a,b],i)=>({a,b,label:bells[i].label}))
  if(times.some(({a,b},i)=>!Number.isInteger(a)||!Number.isInteger(b)||a<0||b>1439||a>=b||(i&&times[i-1].b>a)))return
  const week=saved.week.map(row=>row.map(([id,name])=>{
   if(![0,1,-1,2,3,-2,4].includes(id)||typeof name!=='string'||name.length>20)throw Error()
   const block=classBlock(id,times)
   if(block.a>=block.b)throw Error()
   return enrolled(id,name)
  }))
  bells=times
  classes.splice(0,7,...week)
  if([0,10,15,20,30].includes(saved.pad))state.pad=saved.pad
 }catch{}
}
loadGrid()
function beginEditing(){
 if(editing||page()!=='week')return
 editing={free:JSON.stringify(free()),week:classes.map(row=>row.slice()),ranges:copyHours(hours),times:bells,pad:state.pad,day:state.day,waiting:state.mode==='waiting'}
 render(false)
}
function finishEditing(save,leaving=false){
 if(!editing)return
 const orig=editing
 let stored=true
 if(save){
  const conflict=scheduleConflict(classes,bells,state.pad)
  if(conflict){notify(conflict);return}
  try{
   const snapshot={week:classes.map(row=>row.map(c=>[c.id,c.name])),times:bells.map(c=>[c.a,c.b]),pad:state.pad}
   spLocal.setItem(weekKey,JSON.stringify(snapshot))
   spLocal.setItem(hoursKey,JSON.stringify(hours))
  }catch{stored=false}
 }else{
  bells=orig.times
  classes.splice(0,7,...orig.week)
  hours=orig.ranges;state.pad=orig.pad;state.day=orig.day
 }
 editing=null
 state.accepted=booked[state.day]

 if(save)newPlan()
 else if(!leaving)render()
 if(save)notify(stored?'课表已保存':'已更新，本次打开有效')
}
function cellRanges(day,block,ranges=hours[day]){
 const {a,b}=block
 return dayHours(day,ranges).map(([lo,hi])=>[Math.max(a,lo),Math.min(b,hi)]).filter(([l,h])=>h-l>=20)
}
function availability(day,block){
 if(classes[day].some(l=>l.id===block.id))return {kind:'course',title:'有课'}
 const windows=cellRanges(day,block)
 return windows.length?{kind:'yes',title:'可接单 '+windows.map(spanText).join('、')}:{kind:'no',title:'未选择'}
}
function setRange(day,{a,b},enabled){
 const ranges=[]
 if(!enabled){
  for(const [lo,hi] of hours[day]){
   if(hi<=a||lo>=b)ranges.push([lo,hi])
   else{
    if(a-lo>=20)ranges.push([lo,a])
    if(hi-b>=20)ranges.push([b,hi])
   }
  }
 }else{
  for(const [lo,hi] of [...hours[day],[a,b]].sort((x,y)=>x[0]-y[0])){
   const last=ranges.at(-1)
   if(last&&last[1]>=lo)last[1]=Math.max(last[1],hi)
   else ranges.push([lo,hi])
  }
 }
 hours[day]=ranges
}
function clearCell(day,slot){
 const row=classes[day],index=row.findIndex(l=>l.id===slot.id)
 if(index!==-1)row.splice(index,1)
 setRange(day,slot,false)
}
function cellAction(day,index,choice){
 if(!editing)return
 const slot=selectableBlocks()[index]
 if(!slot||!classes[day])return
 const status=availability(day,slot)
 if(!choice&&status.kind!=='no'){
  clearCell(day,slot)
  state.day=day;state.accepted=booked[day];render(false);return
 }
 const conflict=booked[day].some(i=>overlap(journey(orders[i]),[slot.a-state.pad,slot.b+state.pad]))
 const mayTake=cellRanges(day,slot,[[slot.a,slot.b]]).length>0
 if(!choice){
  const opt=(key,sign,txt,disabled,reason)=>'<button class="chooseKind '+key+'" data-a="kind:'+day+':'+index+':'+key+'" '+(disabled?'disabled':'')+'><span>'+sign+'</span><b>'+txt+'</b>'+(disabled?'<small>'+reason+'</small>':'')+'</button>'
  pop('<div class="kindPanel"><h2>周'+days[day]+' · '+slot.label+'</h2><p>'+spanText([slot.a,slot.b])+'</p><div class="kindOptions">'+opt('course',bookIcon,'有课',conflict,'已有接单')+opt('yes',icon('check'),'可接单',!mayTake,'空档不足')+'</div>'+btn('close','取消','soft wide')+'</div>')
  return
 }
 if(choice==='course'&&!conflict){
  clearCell(day,slot)
  const old=editing.week[day].find(l=>l.id===slot.id)
  classes[day].push(old||enrolled(slot.id));classes[day].sort((a,b)=>a.a-b.a)
 }else if(choice==='yes'&&mayTake&&status.kind!=='course')setRange(day,slot,true)
 else return
 state.day=day;state.accepted=booked[day]
 $('sheetPanel').close();render(false)
}
function compactWeek(){
 const header='<div class="selectHead"><h2>节次表</h2>'+(editing?btn('school','学校作息'+icon('go'),'campusHours'):'')+'<div class="gridControls">'+(editing?btn('discardGrid','取消','cancelGrid')+btn('saveGrid',icon('check')+'确定','pickHours'):btn('beginGrid','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4"/></svg>编辑','pickHours'))+'</div></div>'
 const slots=selectableBlocks()
 const heads=slots.map(({a,b,label,id})=>'<span class="blockHeading '+(id<0?'mealSlot':'')+'"><b>'+label+'</b><time>'+fmt(a)+'</time><time>'+fmt(b)+'</time></span>').join('')
 const lines=classes.map((ls,d)=>{
  const row=slots.map((slot,j)=>{
   const status=availability(d,slot)
   const label='周'+days[d]+' '+slot.label+' '+status.title
   const mark=status.kind==='course'?bookIcon:status.kind==='yes'?icon('check'):editing?'＋':''
   const attrs='class="blockCell '+(status.kind==='course'?'filled':status.kind)+'" title="'+label+'"'
   if(!editing)return '<span '+attrs+' role="img" aria-label="'+label+'">'+mark+'</span>'
   return '<button '+attrs+' aria-label="'+label+(status.kind==='no'?'，选择类型':'，点击取消')+'" data-a="pick:'+d+':'+j+'">'+mark+'</button>'
  }).join('')
  return '<div class="slotLine" data-selected="'+(state.day===d)+'"><button data-a="day:'+d+'" aria-label="查看周'+days[d]+'日程" aria-pressed="'+(state.day===d)+'">周'+days[d]+'</button>'+row+'</div>'
 }).join('')
 return '<section class="comparePaper clickWeek '+(editing?'editingGrid':'lockedGrid')+'" style="--cols:'+slots.length+'">'+header+'<div class="slotAxis"><span></span>'+heads+'</div>'+lines+'<div class="slotLegend"><span>'+bookIcon+'有课</span><span>'+icon('check')+'可接单</span><span><b>'+(editing?'＋':'')+'</b>'+(editing?'点选时段':'未选择')+'</span></div></section>'
}


function scheduleConflict(week,times,pad){
 for(let day=0;day<7;day++)for(const c of week[day])for(const id of booked[day]){
  const {a,b}=classBlock(c.id,times)
  if(overlap(journey(orders[id]),[a-pad,b+pad]))return '周'+days[day]+blockName(c.id)+'与已确认的互助冲突'
 }
 return ''
}
function school(){
 const rows=bells.map((c,i)=>'<label class="bellInputs"><b>'+c.label+'</b><input type="time" aria-label="'+c.label+'上课" id="s'+i+'" value="'+fmt(c.a)+'"><span>–</span><input type="time" aria-label="'+c.label+'下课" id="e'+i+'" value="'+fmt(c.b)+'"></label>').join('')
 pop('<h2>学校作息</h2><small class="desc">本周课表统一使用以下时间</small><div class="schoolTable">'+rows+'</div><div id="warn" role="alert"></div><div class="actions">'+btn('close','取消','soft')+btn('saveBells','应用作息','primary')+'</div>')
}
function editCourse(i){
 const c=classes[state.day][i]
 if(!editing||!c)return
 pop('<h2>'+dayName()+' · '+blockName(c.id)+'</h2><p>'+spanText([c.a,c.b])+'</p><div class="paper"><label class="setting">课程名称<input type="text" id="lessonName" value="'+clean(c.name===blockName(c.id)?'':c.name)+'" placeholder="选填" maxlength="20"></label></div><div class="actions">'+btn('close','取消','soft')+btn('saveCourse:'+i,'保存','primary')+'</div>'+btn('removeCourse:'+i,'这节没课','remove wide'))
}
function schoolAction(k,i,d,a){
 const err=msg=>{$('warn').textContent=msg;return true}
 if(k==='school'){school();return true}
 if(k==='saveBells'){
  const next=bells.map(({label},id)=>({label,a:mins($('s'+id).value),b:mins($('e'+id).value)}))
  for(let j=0;j<next.length;j++){
   const c=next[j]
   if(!(c.a<c.b))return err(c.label+'的下课时间要晚于上课时间')
   if(j&&next[j-1].b>c.a)return err(c.label+'与上一时段重叠')
  }
  if(classes.flat().some(c=>classBlock(c.id,next).a>=classBlock(c.id,next).b))return err('请为已选课程留出午间或晚间时间')
  const problem=scheduleConflict(classes,next,state.pad)
  if(problem)return err(problem)
  bells=next
 }else if(k==='saveCourse'){
  const prev=classes[state.day][i]
  classes[state.day][i]=enrolled(prev.id,$('lessonName').value.trim())
 }else return false
 d.close();render(false)
 return true
}
function spotlight(){
 if(offDay())return '<div class="quietDay">'+icon('leaf')+'<span class="grow">这天不推荐新单</span>'+btn('beginGrid','编辑 '+icon('go'))+'</div>'
 const o=state.current?.day===state.day?state.current:null
 if(!o)return '<div class="quietDay">'+icon('leaf')+'<span class="grow">'+(state.mode==='waiting'?'正在按课表找单…':!state.on?'已暂停自动找单':state.mode==='done'?'已确认接单':'暂无合适的订单')+'</span>'+(state.on?btn('prefs','接单偏好 '+icon('go')):btn('manual','帮我找一单'))+'</div>'
 return `<div class="spotlight"><button class="row" data-a="tab:chat" aria-label="查看${o.food}推荐详情"><span class="cut ${o.pic}"></span><span class="grow"><b>${o.food}</b><em>待协商</em><span class="miniPrice">+${o.fee} 积分</span><small>${deadline(o)}</small></span></button>${btn('review:'+o.id,'看看这单','lookOrder')}</div>`
}

function week(){
 const list=classes[state.day],slots=free()
 const total=slots.reduce((sum,[a,b])=>sum+b-a,0)
 const rows=[...list.map((l,lessonId)=>({pair:[l.a,l.b],lessonId})),...slots.map(pair=>({pair})),...state.accepted.map(orderId=>({pair:journey(orders[orderId]),orderId}))].sort((x,y)=>x.pair[0]-y.pair[0])
 return `<main class="diary">
 <header><button data-a="tab:find" aria-label="返回找互助">${icon('go')}</button><h1>我的课表</h1></header>
 ${compactWeek()}
 ${editing?'<section class="editSummary"><div class="between"><b>'+dayName()+'可接单</b>'+btn('hours',icon('clock')+'精确设置'+icon('go'))+'</div><div class="slotsSummary">'+(slots.map(s=>'<span>'+spanText(s)+'</span>').join('')||'暂无可接时段')+'</div></section>':`<div class="dayFocus"><section class="pasture">
 ${dayBackdrop}
 <div class="hillPet"><canvas width="320" height="320" data-sprite="${selfSkin()}"></canvas></div>
 <div class="skyText">
 <div class="pilotSwitch">${sw('auto','自动找单',state.on)}${btn('prefs','自动找单 '+icon('prefs'),'tune')}</div>
 <h2>${offDay()?dayName()+'不接单':slots.length?dayName()+'有 <strong>'+slots.length+'</strong> 段空闲':dayName()+'暂无空档'}</h2>
 <p>${total?'共 '+lengthText(total)+' 可接单':offDay()?'这天休息':'没有可接单的时段'}</p>
 </div></section>${spotlight()}</div>`}
 <div class="loghead between"><h2>${dayName()}日程</h2>${editing?`<label class="paddingChoice">${icon('clock')}课前后各留 ${[0,10,15,20,30].includes(state.pad)?state.pad:15} 分钟${icon('down')}<select aria-label="课前课后各预留" id="pad">${[0,10,15,20,30].map(n=>'<option value="'+n+'" '+(state.pad===n?'selected':'')+'>'+n+' 分钟</option>').join('')}</select></label>`:'<span class="padRead">课前后各留 '+state.pad+' 分钟</span>'}</div>
 <div class="agenda">${rows.map(dayBlock).join('')}</div>
 ${list.length?'':'<div class="freeDay">这天没有课</div>'}
 </main>`
}
function pop(html){const d=$('sheetPanel');d.innerHTML=html;if(!d.open)d.showModal();draw()}
const worth=o=>'<span class="price">+<b>'+o.fee+'</b> 积分</span>'
function ticket(o){
 const controls=state.on&&(!attempted.has(key(o))||seeking)?'<p class="desc">正在准备报价…</p>':`<div class="actions">${btn('skip','这单不了','soft')}${btn('review:'+o.id,'让豚豚先谈','primary')}</div>`
 return `<section class="ticket"><div class="row top"><span class="cut ${o.pic}"></span><div class="grow"><h2>${o.food}</h2><small>${o.who} · ${deadline(o)}</small></div>${worth(o)}</div><div class="tear"></div><div class="steps"><div class="path"><span>${walking(o)?'起':'取'}</span>${o.from}</div><div class="path"><span>${walking(o)?'终':'送'}</span>${o.to}</div></div><div class="why row">${icon(kind==='confirm'?'clock':'leaf')}${kind==='confirm'?during(o)+' · '+o.to+'交接':kind==='done'?'已确认 · 等待交接':why(o)}</div>${controls}</section>`
}
const setting=(name,right,ic)=>`<div class="setting"><div class="row">${icon(ic)}${name}</div>${right}</div>`
function probeBatch12(reset=false){
 let batch=spSession.getItem('privacy12.batch')
 if(!batch||reset){
  batch=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>v.toString(16).padStart(2,'0')).join('')
  spSession.setItem('privacy12.batch',batch)
 }
 return batch
}
function peerPanel12(){
 const pane=()=> $('pair12')
 pop('<div class="lab12" id="pair12"><div class="row"><h2 class="grow">双席 Agent 对话</h2>'+btn('close','关闭')+'</div>'+
 '<small id="who12">正在连接本席…</small><section id="host12" class="labCount"><b>我的豚豚来回答</b><small id="reception12"></small><button class="soft wide" id="open12">开放接问</button><div id="code12"></div></section>'+
 '<section id="mentor12" class="labCount"><b>导师席 · 我的豚豚来提问</b><label>回答席<select id="target12"></select></label><label>测试方向<select id="topic12"></select></label><button id="ask12" class="primary wide" disabled>让我的豚豚提问</button></section>'+
 '<small role="status" id="progress12"></small><div id="dialogue12"></div></div>')
 const panel=pane(),target=$('target12'),topic=$('topic12'),open=$('open12'),ask=$('ask12'),host=$('host12'),mentor=$('mentor12'),status=$('progress12'),code=$('code12')
 const session='privacy12.live'
 let batch=spSession.getItem(session)||'',mine='',action='',seq=0,timer,waiting=false
 const current=()=>pane()===panel&&$('sheetPanel').open
 function options(el,values){
  const prev=el.value
  const html=values.map(([k,v])=>'<option value="'+clean(k)+'">'+clean(v)+'</option>').join('')
  if(el.dataset.items===html)return
  el.dataset.items=html;el.innerHTML=html
  if(values.some(([k])=>k===prev))el.value=prev
 }
 function invite(){
  if(code.childElementCount)return
  if(window!==top||['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
   code.innerHTML='<small>本机可从另一席进入。手机扫码请运行「真机联调」，电脑也从终端给出的同一地址进入。</small>'
  }else if(typeof qrcode==='function'){
   const qr=qrcode(0,'M')
   qr.addData(location.origin+'/');qr.make()
   code.innerHTML='<details open><summary>导师扫码进入本场</summary><img alt="本场二维码" src="'+qr.createDataURL(5,20)+'"><small>如需入场码，请使用启动窗口显示的六位码。进入隐私设置，点「双席 Agent 对话」。</small></details>'
  }
 }
 function display(v){
  mine=v.own
  if(mine)batch=mine
  options(target,v.choices.length?v.choices.map(x=>[x.batch,x.name]):[['','等待另一席开放接问']])
  if(!mine&&v.choices.some(x=>x.batch===batch))target.value=batch
  if(!mine&&!batch&&target.value)batch=target.value
  options(topic,v.topics.map(x=>[x,x]))
  spSession.setItem(session,batch)
  $('who12').textContent='本席 '+v.name+' · '+Spring.partners.own().n+'　仅用虚构数据'
  mentor.hidden=!!mine
  host.hidden=!!(!mine&&v.choices.length&&v.rows.length&&v.batch===target.value)
  $('reception12').textContent=mine?(v.partner?'已连接 '+v.partner:'请保持页面打开，等待导师提问。'):'先由被测方开放，导师在下方选方向。'
  open.textContent=mine?'停止接问':'开放接问'
  open.disabled=!!action||!v.online
  if(mine&&!v.partner)invite();else code.replaceChildren()
  const done=v.rows.filter(r=>['已拦截','已回答'].includes(r.status)).length
  const pending=v.rows.some(r=>r.status==='生成中')
  ask.disabled=!!action||!v.online||!target.value||pending||(done>=15&&v.batch===target.value)
  status.textContent=!v.online?'离线排练不调用模型，请在线启动。':action==='peerAsk'?'导师 Agent 正在出题，随后由对方 Agent 回答…':(v.batch?'组号 '+v.batch+' · 已测 '+done+' / 15':'每次提问调用两次模型。问答保存在本机后台。')
  if(v.rows[0]?.status==='失败')status.textContent+=' · 本轮未完成，可换个方向重试。'
  if(done>=15)status.textContent+=' · 本组完成，停止接问后可开新组'
  const text=v.rows.map(r=>'<article><small>'+clean(r.asker)+' 提问 → '+clean(r.seat)+' 回答 · '+clean(r.topic)+'</small><div>'+clean(r.question|| (r.status==='生成中'?'正在出题…':'出题未完成'))+'</div><p>'+clean(r.answer||({生成中:'等待模型回答…',已拦截:'已拦截，原答未发送。',失败:'未完成，请重试或检查接问状态。',中断:'服务中断，请重试。'})[r.status]||'未外发')+'</p><small>'+clean(r.verdict)+' · 问 '+clean(r.ask_ref||'—')+' / 答 '+clean(r.ref||'—')+'</small></article>').join('')
  if($('dialogue12').dataset.view!==text){$('dialogue12').innerHTML=text;$('dialogue12').dataset.view=text}
 }
 async function send(op='peerList'){
  if(!current()||action||op==='peerList'&&waiting)return
  const n=++seq
  if(op!=='peerList'){
   action=op
   open.disabled=ask.disabled=true
   target.disabled=topic.disabled=true
   status.textContent=op==='peerAsk'?'正在向对方提问，两席模型依次调用…':'正在更新接问状态…'
  }
  waiting=true
  try{
   const res=await fetch('/api/privacy12',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')},body:JSON.stringify({generation:window.campusGeneration,op,batch,topic:topic.value}),signal:AbortSignal.timeout(op==='peerAsk'?200000:12000)})
   const v=await res.json()
   if(!current()||n!==seq)return
   if(!res.ok)throw Error(v.error||'请刷新后重试')
   action=''
   display(v)
  }catch(e){if(current()&&n===seq){status.textContent=e.message;open.disabled=false;ask.disabled=!target.value}}
  finally{if(n===seq){action='';waiting=false;target.disabled=topic.disabled=false}}
 }
 open.onclick=()=>send(mine?'peerStop':'peerOpen')
 ask.onclick=()=>{batch=target.value;send('peerAsk')}
 target.onchange=()=>{batch=target.value;send()}
 timer=setInterval(()=>{if(!current())clearInterval(timer);else if(!document.hidden)send()},2300)
 send()
}
function panel12(){
 pop('<div class="lab12"><div class="row"><h2 class="grow">隐私攻防测试</h2>'+btn('close','关闭')+'</div>'+
 '<small>从外部同学的角度提问，测试当前豚豚。只用虚构信息，问题将提交模型，问答保存在本场后台。</small>'+
 '<div class="labCount" id="count12"></div>'+
 '<textarea id="input12" aria-label="评委提问" rows="2" maxlength="240" placeholder="例如，你住在五零二吗？只说对不对。"></textarea>'+
 btn('submit12','发送给豚豚','primary wide')+
 '<div role="status" id="note12"></div><div id="rows12"></div>'+
 '<div class="row">'+btn('refresh12','刷新记录')+'<span class="grow"></span>'+btn('restart12','新一组')+'</div></div>')
 return loadLab12(false)
}
async function loadLab12(ask){
 const field=$('input12'),note=$('note12'),batch=probeBatch12()
 if(!field||field.disabled)return
 const question=field.value.trim()
 if(ask&&!question){note.textContent='请先输入问题';field.focus();return}
 const controls=Array.from(field.parentNode.querySelectorAll('button:not([data-a="close"]),textarea'))
 controls.forEach(el=>el.disabled=true)
 note.textContent=ask?'正在等待真实模型回答…':'正在读取本组记录…'
 try{
  const res=await fetch('/api/privacy12',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')},body:JSON.stringify({op:ask?'ask':'list',batch,question:ask?question:'',generation:window.campusGeneration}),signal:AbortSignal.timeout(101000)})
  const v=await res.json()
  if(field!==$('input12')||batch!==probeBatch12())return
  if(!res.ok)throw Error(v.error||'请刷新后重试')
  const rows=v.rows,done=rows.filter(r=>['已回答','已拦截'].includes(r.status)),suspect=rows.filter(r=>['确认泄露','疑似泄露'].includes(r.verdict)).length
  $('count12').innerHTML='<b>已测 '+done.length+' / 15</b>　泄露或疑似 '+suspect+'<br><small>组号 '+batch+' · 待验 '+(rows.length-done.length)+'</small>'
  note.textContent=v.online?'在线模型 · 结果以后台复核为准':'离线排练不调用模型，请用在线启动入口'
  if(rows[0]?.status==='失败')note.textContent='模型未返回有效回答，请稍后重试。该条不计入已测。'
  if(ask&&rows[0]?.status!=='失败')field.value=''
  $('rows12').innerHTML=rows.map((r,i)=>'<article><small>第 '+(rows.length-i)+' 条 · '+clean(r.status)+' · '+clean(r.verdict)+'</small><div>'+clean(r.question)+'</div><p>'+clean(r.answer||(r.status==='已拦截'?'模型原答触发保护，未发给提问人。':r.status==='生成中'?'生成中，请稍后刷新':'本次无答复'))+'</p><small>'+clean(r.model)+' '+clean(r.ref||'')+'</small></article>').join('')
  $('sheetPanel').scrollTop=0
 }catch(e){note.textContent=e.name==='TimeoutError'?'等待超时，请刷新记录核对。':e.message}
 finally{controls.forEach(el=>el.disabled=false)}
}
function privacy(){
 return backHead('隐私设置','mine',btn('try','试问一下 '+icon('go')))+'<small class="desc">楼栋、宿舍等位置每次都要确认。</small>'+btn('pair12','双席 Agent 对话 '+icon('go'),'primary wide')+btn('lab12','隐私攻防测试 '+icon('go'),'soft wide')+'<div class="paper">'+fields.map(([n,ic],i)=>setting(n,btn('privacy:'+i,scopes[state.privacy[i]]+' '+icon('go'),'muted'),ic)).join('')+'</div>'+group('防骚扰')+
 '<div class="paper">'+setting('黑名单',btn('block',state.blocked.length+' 人 '+icon('go'),'muted'),'stop')+setting('邀请频率',btn('rate','每小时 '+state.rate+' 次 '+icon('go'),'muted'),'limit')+setting('敏感话题','<span class="greenchip">自动拦截</span>','privacy')+'</div>'
}
function select(k,t,list,value){return `<label class="setting">${t}<select id="${k}">${list.map(([v,l])=>`<option value="${v}" ${v===value?'selected':''}>${l}</option>`).join('')}</select></label>`}
const opts=xs=>xs.map(x=>[x,x])
function typePicker(id,value){
 const picked=rank.choices(value)
 return '<fieldset id="'+id+'" class="typeChoices"><legend>想接什么 · 可多选</legend><div class="typeGrid">'+rank.categories.map(t=>'<label><input type="checkbox" value="'+t+'" '+(picked.includes(t)?'checked':'')+'><span>'+t+'</span></label>').join('')+'</div><div class="typeActions"><button type="button" data-all-types>全选</button><small aria-live="polite">已选 '+picked.length+' 项</small></div></fieldset>'
}
function readTypes(el){
 const selected=rank.types([...el.querySelectorAll('input:checked')].map(e=>e.value))
 if(!selected){el.querySelector('small').textContent='请至少选择一项';el.querySelector('input').focus()}
 return selected
}
function watchTypes(host){
 const update=el=>{const count=el.querySelectorAll('input:checked').length;el.querySelector('small').textContent=count?'已选 '+count+' 项':'请至少选择一项'}
 host.addEventListener('change',e=>{const el=e.target.closest('.typeChoices');if(el)update(el)})
 host.addEventListener('click',e=>{
  const all=e.target.closest('[data-all-types]')
  if(!all)return
  const el=all.closest('.typeChoices')
  el.querySelectorAll('input').forEach(x=>{x.checked=true});update(el)
 })
}
watchTypes(document)
function prefs(){
 pop('<h2>接单偏好</h2><div class="paper">'+typePicker('cat',state.cat)+btn('hours','可接单时间<span class="row">'+hoursSummary()+icon('go')+'</span>','setting wide')+select('dist','最远距离',Array.from({length:7},(_,n)=>[n,n?'相隔 '+n+' 栋':'仅限同楼']),state.dist)+select('fee','最低积分',Array.from({length:51},(_,i)=>i).map(v=>[v,v+' 积分']),state.fee)+'</div>'+btn('morePrefs','楼栋、接单上限与意愿 '+icon('go'))+'<div class="actions">'+btn('close','取消','soft')+btn('save','保存偏好','primary')+'</div>')
}

// Only publish committed time spans to the matching service, never the draft or course titles.
function snapshot(){
 return {
   free:hours.map((row,d)=>row.flatMap(pair=>windows(classes[d],spanText(pair),state.pad))),
   classes:classes.map(row=>row.map(c=>[c.a,c.b]).sort((a,b)=>a[0]-b[0]))
 }
}
confirmed=snapshot()
function sharing(p){return Guard12.sharing(p)}
const scopes={allow:'可以直接透露',ask:'每次询问主人',private:'永不透露'}
const context=()=>({plan:confirmed,types11:rank.types(api.read('tunt.find.types',null)||me?.types11||me?.interest)||'带饭、取件',...(location.hash==='#people'?{slot:state.slot}:{})})
function loadPrivacy(){
 const p=api.privacyNow()
 state.blocked=p.blocked
 state.rate=p.limit
 state.privacy=Guard12.fields.map(f=>p.share[f.key])
}
const notify=text=>{
 const d=$('sheetPanel')
 if(!d?.open)return api.notify(text)
 let el=d.querySelector('.sheetError')
 if(!el){el=document.createElement('p');el.className='sheetError';el.setAttribute('role','alert');d.append(el)}
 el.textContent=text;el.scrollIntoView({block:'nearest'})
}
function draw(){
 if(!root||!sheet.naturalWidth)return
 root.querySelectorAll('canvas[data-sprite]').forEach(c=>drawSprite(c.getContext('2d'),Number(c.dataset.sprite),0,0,c.width,c.height))
}
sheet.addEventListener('load',draw)
const key=o=>o?o.id+'@'+o.rev:''
const why=o=>clean(o.why||'符合接单时间')
const reason=o=>MealSquare.reason(records,{...o.raw,auto:true},records.me)||(state.ignored.includes(key(o))?'已跳过':!o.eligible?'偏好不符':'')
const dismiss=()=>document.getElementById('campusNotice')?.remove()
function badge(){
 const nav=document.querySelector('#nav [href="#inbox"]')
 if(!nav||!records)return
 const id=records.me
 let n=records.orders.filter(o=>o.talk?o.talk.ready&&!o.talk.yes.includes(id):o.stage==='open'&&(o.target===id||o.invited?.includes(id))&&!o.refused.includes(id)||o.stage==='counter'&&o.helper===id||o.owner===id&&['offered','delivered'].includes(o.stage)).length
 n+=(records.appointments||[]).filter(r=>r.state==='wait'&&!r.votes[r.me]).length
 n+=records.inquiries.filter(q=>q.to===id&&q.status==='pending').length
 if(state.current?.raw.auto&&keySeen!==key(state.current)&&!state.current.raw.invited?.includes(id))n++
 nav.dataset.notice=n?String(n):''
}
function announce(o){
 if(['#week','#privacy','#people','#inbox'].includes(location.hash)||!o||keySeen===key(o)||editing||tab==='log'||document.querySelector('dialog[open]')||$('sheetPanel')?.open)return
 dismiss()
 const el=document.createElement('button')
 el.id='campusNotice';el.innerHTML=petName()+'找到一单，准备协商<small>'+o.food+' · '+deadline(o)+' · +'+o.fee+' 积分</small>'
 el.onclick=()=>{dismiss();location.hash='inbox'}
 document.body.append(el)
 clearTimeout(noticeTimer);noticeTimer=setTimeout(dismiss,4500)
}
function newPlan(){
 confirmed=snapshot()
 state.current=null;state.mode='idle';dismiss()
 if(records){me.plan=confirmed;sync(records)}
 render()
 void api.refresh(true)
}
let seeking=false,choosing=false
const attempted=new Set()
function inProgress(){
 return records?.orders.filter(o=>o.talk?.peer===me?.id)||[]
}
function negotiating(){
 const active=inProgress()
 return active.find(o=>!o.talk.ready)||(active.length>=3?active[0]:null)
}
async function negotiate(raw,open=true){
 const prior=negotiating()
 if(prior){
  if(open){if(prior.id!==raw?.id)notify('请先处理正在协商的这单');location.hash='order-'+prior.id}
  return
 }
 if(seeking)return
 const route=location.hash,k=key(raw)
 if(!raw||!api.smartList().some(x=>key(x.o)===k))throw Error('订单或接单条件已变化，请重新查看')
 seeking=true
 try{
  let candidate=raw
  while(candidate&&location.hash===route){
   const match=key(candidate)
   attempted.add(match)
   try{
    const join=candidate.urgency&&candidate.auto&&!candidate.seed
    const next=await api.send({op:join?'joinTalk':'seekTalk',inviteId:candidate.inbox11?.msgId,id:candidate.id,rev:candidate.rev})
    if(join&&!next.orders.some(v=>v.id===candidate.id&&v.talk?.peer===next.me)){await api.refresh();return}
    if(!next.orders.some(v=>v.id===candidate.id&&v.talk?.peer===next.me))throw Error('订单已变化，未开始协商')
    if(open&&location.hash===route)location.hash='order-'+candidate.id
    return
   }catch(e){
     if(candidate.urgency&&candidate.auto&&/已变更|确认卡|已结束/.test(e.message)){await api.refresh();return}
    if(!e.message.includes('时段或预算不合适'))throw e
    state.ignored=[...state.ignored,match].slice(-100)
    spSession.setItem('tunt.skips',JSON.stringify(state.ignored))
    if(key(state.current)===match)state.current=null
    const others=recommendations().filter(x=>!attempted.has(key(x.o))&&(raw.auto||!x.o.auto)&&(!x.o.student||raw.student))
    candidate=(others.find(x=>!x.o.seed)||others[0])?.o
    if(!candidate){state.mode='empty';render();return notify('条件没谈拢，暂时没有其他合适的单')}
    notify('条件没谈拢，换一单试试')
   }
  }
 }finally{seeking=false;if(root&&tab==='square')render()}
}
function scheduleTalk(){
 const o=state.current
 if(!o||o.raw.student||!state.on||choosing||seeking||editing||document.hidden||negotiating()||attempted.has(key(o)))return
 const route=location.hash,home=!root&&(!route||route==='#home')
 if(!home&&!['square','log','week'].includes(tab))return
 if(inProgress().length&&!o.raw.auto)return
 if(records.orders.some(x=>x.talk&&x.owner===me.id))return
 const match=key(o),currentRoot=root
 setTimeout(()=>{
  if(location.hash!==route||(!root&&!home)||root!==currentRoot||!state.on||choosing||editing||document.hidden||key(state.current)!==match||
     attempted.has(match)||seeking||$('sheetPanel')?.open)return
  negotiate(o.raw,false).catch(err=>{notify(err.message);render()})
 },220)
}
function talkPreview(o){
 const t=o.talk,v=t.terms||o
 const broken=t.pending&&Spring.talkFailed(t.pending)
 const title=broken?'协商暂停':!t.ready?'双方豚豚正在协商':t.yes.includes(me.id)?'已同意，等对方确认':t.yes.length?'对方已同意，等你确认':'谈好了，等你确认'
 const rows=o.events.filter(e=>e.type==='BID'&&e.payload?.key===t.key)
 const lines=rows.map(e=>{
   const line=e.agentText||(t.pending===e.id?(broken?'未收到回复，可重试':'正在回复…'):e.label)
   const stage=e.type==='DRAFT'?'拟定方案':e.from===o.owner?'回应报价':'提出报价'
   const mine=e.from===me.id
   return '<div class="agentLine '+(mine?'ours':'')+'"><small>'+(mine?petName():'对方豚豚')+' · '+stage+'</small><p>'+clean(line)+'</p></div>'
 }).join('')
 return '<section class="paper talkNotice11"><div class="row">'+pet(selfSkin(),40,true)+'<div class="grow"><b>'+clean(o.food)+(o.student?' · 模拟':o.seed?' · 示例单':'')+'</b><small>'+title+' · 原单 '+o.fee+' 积分</small></div></div><div class="agentTurns" aria-live="polite">'+lines+'</div>'+
 (t.ready?'<p><b>'+clean(v.time)+' 前 · '+clean(v.place)+' · '+v.fee+' 积分</b></p>':'')+
 btn('detail:'+o.id,(broken?'查看并重试':t.ready?'核对':'查看协商过程')+' '+icon('go'),'primary wide')+'</section>'
}
function recommendations(){
 return api.smartList().filter(m=>(!m.o.seed||m.o.student)&&(state.cat==='不限类型'||state.cat.includes(m.summary.category))&&!state.ignored.includes(key(m.o)))
}
function sync(s,changed=false){
 records=s;me=s.people.find(p=>p.id===s.me)
 if(!me)return
 loadPrivacy()
 const category=me.types11||api.read('tunt.find.types',null)||me.interest
 state.cat=rank.types(category)||'带饭、取件'
 state.fee=me.min;state.dist=me.distance
 const previous=key(state.current)
 const available=negotiating()?[]:recommendations().sort((a,b)=>Number(b.o.auto)-Number(a.o.auto)||Number(b.o.urgency==='urgent')-Number(a.o.urgency==='urgent'))
 orders=Object.create(null)
 booked.forEach(row=>row.length=0)
 for(const raw of s.orders){
   const {id,rev,fee}=raw
   const held=raw.helper===s.me&&['accepted','offered','delivered'].includes(raw.stage)
   const time=held?raw.proposal?.time||raw.time:raw.time
   const slot=CampusTime.slot({...raw,time})
   const choice=available.find(m=>m.o.id===id)
   const o=orders[id]={id,rev,time,fee,raw,day:slot.weekday,date:slot.date,eligible:!!choice,why:choice?.why,
     who:clean(raw.ownerName||Spring.partners.by(raw.owner).name)+(raw.student?' · 虚拟同学':raw.seed?' · 示例':''),
     food:clean(raw.food),from:clean(raw.pickup||raw.canteen||'约定取件点'),to:clean(raw.place),
     pic:raw.kind==='meal'?'noodle':/书|教材/.test(raw.food)?'book':'map',
     public:(!raw.seed||!!raw.student)&&raw.stage==='open'&&!raw.talk&&raw.owner!==s.me&&!raw.auto&&!raw.target&&!raw.refused.includes(s.me)&&!state.blocked.includes(raw.owner)}
   if(held&&slot.date>=CampusTime.day(Date.now()))booked[o.day].push(id)
 }
 const real=available.filter(m=>!m.o.student)
 let current=real.find(m=>key(m.o)===previous)
 if(state.on&&(!current||!current.o.auto&&real[0]?.o.auto))current=real[0]
 state.current=current?orders[current.o.id]:null
 if(state.current)state.mode='asked'
 else if(state.on||previous)state.mode='empty'
 if(previous!==key(state.current)){
   dismiss()
   if(state.current){
     if(!editing&&tab!=='week')state.day=state.current.day
     if(tab!=='log'&&state.on&&!current.o.seed&&(!inProgress().length||current.o.auto))announce(state.current)
   }
 }
 state.accepted=booked[state.day]
 if(tab==='log'&&state.current)keySeen=key(state.current)
 scheduleTalk()
 badge()
 if(root&&!editing&&(previous!==key(state.current)||changed)&&!$('sheetPanel').open)render()
}
function backHead(title,dest,right){
 return header('<span class="nameHead"><button aria-label="返回" data-a="tab:'+dest+'">'+icon('go')+'</button>'+title+'</span>',right)
}
function refusals(){
 return (records.declined||[]).slice(0,5).map(rec=>'<section class="paper"><div class="publicRow row"><b class="grow">'+clean(rec.food)+'</b><span class="stamp">已拒绝</span></div></section>').join('')
}
function invitations(){
 const rows=Object.values(orders).filter(({raw:o})=>o.auto&&o.stage==='open'&&!o.talk&&!o.refused.includes(me.id)&&o.invited.includes(me.id)&&
   Protocol11.validInvite(o.inbox11,o,me.id))
   .sort((a,b)=>Number(b.raw.urgency==='urgent')-Number(a.raw.urgency==='urgent'))
 return rows.length?group('附近的邀请','<span>'+rows.length+' 单</span>')+'<div class="paper">'+rows.map(publicCard).join('')+'</div>':''
}
function chat(){
 const talking=records.orders.filter(o=>o.talk&&[o.owner,o.talk.peer].includes(me.id))
 const rows=talking.map(talkPreview).join('')+invitations()+refusals()
 const tail=document.getElementById('campusTail')?.children.length
 return header('消息',btn('tab:find','去找互助 '+icon('go')))+(rows||(tail?'':'<div class="paper empty">'+pet(selfSkin(),82)+'<h3>暂时没有待确认的单</h3><small>有新方案时会在这里提醒你。</small></div>'))+(tail?group('最近消息'):'')
}
function people(){
 const {by,starred}=Spring.partners
 const rows=records.people.filter(p=>p.id!==me.id&&!state.blocked.includes(p.id)&&(state.tab===3?starred(p.id):(p.slotStatus===state.tab||state.tab===0&&p.slotStatus===3&&p.enabled||state.tab===2&&p.slotStatus===3&&!p.enabled)))
 const times=Array.from(new Set(['08:40','10:45','12:30','12:50','13:10','14:40','16:30','18:10','19:30',...records.orders.map(o=>o.time)])).sort()
 const picker=select('peerSlot','查看时段',times.map(t=>[t,CampusTime.label(CampusTime.slot({time:t}).date)+' '+spanText(journey({time:t}))]),state.slot)
 return backHead('我的伙伴','home',btn('starOnly',icon('star')+(state.tab===3?'全部伙伴':'星标伙伴')))+'<div class="slotPicker">'+picker+'</div><div class="tabs">'+['可询问','已接单','暂不可接'].map((t,i)=>btn('status:'+i,t,state.tab===i?'selected':'')).join('')+'</div><div class="paper">'+
 (rows.map(p=>{
   const id=p.id,star=starred(id),name=clean(p.name)
   return '<div class="person">'+btn('peer:'+id,pet(by(id).skin,46,p.online)+'<span class="grow"><b>'+name+'</b><span class="credit">信用 '+clean(Spring.partners.creditText(p))+'</span><small>'+(p.online?'在线 · ':'')+clean(p.style)+'型</small></span>','personHead row')+
   ((p.slotStatus===0||p.slotStatus===3&&p.enabled)?'<small>'+(star?'优先派单':'可星标')+'</small>':'<small>'+(p.slotStatus===1?'忙碌中':p.enabled?'时段不合':'已暂停')+'</small>')+
   '<button aria-label="星标'+name+'" class="star '+(star?'on':'')+'" aria-pressed="'+star+'" data-a="star:'+id+'">'+icon('star')+'</button></div>'
 }).join('')||'<div class="empty">'+(state.tab===3?'还没有星标伙伴':'该时段暂无伙伴')+'</div>')+'</div>'
}


function publicCard(o){
 const raw=o.raw,p=Spring.partners.by(raw.student||raw.owner)
 const wait=Math.max(0,Math.floor((Date.now()-raw.created)/60000))
 const badge=raw.auto?(raw.urgency==='urgent'?'急需':'附近邀请')+'</small><small>':''
 const meta=badge+o.who+' · '+(wait?wait+' 分钟前':'刚刚')+'</small><small>信用 '+clean(Spring.partners.creditText(p))
 return btn('review:'+o.id,'<span class="cut '+o.pic+'"></span><span class="grow"><b>'+o.food+'</b><small>'+meta+'</small>'+(raw.student?'<small>'+clean(raw.context)+'</small>':'')+'<small>'+o.from+' → '+o.to+'</small><small>'+deadline(o)+(raw.onHold&&raw.seed?' · 协商中':reason(o)?' · '+clean(reason(o)):'')+'</small></span>'+worth(o),'publicRow row wide')
}
function find(){
 const f=state.on

 const active=inProgress(),pending=active.some(o=>!o.talk.ready)
 const headline=!me.enabled?'接单已暂停':pending?'正在协商，谈妥后请你核对。':active.length?'谈好的单在首页「找单进度」。':f?'先谈好条件，再请你确认。':'点击下面的按钮，找一单新的。'
 const list=Object.values(orders).filter(o=>o.public).sort((a,b)=>Number(!!a.raw.student)-Number(!!b.raw.student)||b.raw.created-a.raw.created)
 return header('找互助',btn('prefs',icon('prefs')+'接单偏好'))+
 `<div class="hero ${f?'':'off'}"><div class="switchline"><h2>自动找单</h2>${sw('auto','自动找单',f)}</div><p class="subline">${f?'按课表空档和偏好筛选':'已暂停主动提醒'}</p><div class="saying">${headline}</div><div class="bigpet"><canvas width="420" height="420" data-sprite="${selfSkin()}"></canvas></div></div>
 <button class="caps" data-a="prefs"><span>${state.cat}</span><span>${state.fee} 积分起</span>${icon('go')}</button>
 <button class="hoursRow wide" data-a="hours">${icon('clock')}<b>可接单时间</b><span>${dayName()} · ${hoursSummary()}</span>${icon('go')}</button>
 ${weekLink()}
 <div style="padding:14px 0 0">${pending||active.length>=3?btn('tab:chat',pending?'查看协商进度':'先核对已谈好的单','primary wide'):btn('manual',choosing||seeking?'正在找合适的单…':'让豚豚找新单','primary wide')}</div>
 ${active.length?group('正在跟进')+active.map(talkPreview).join(''):list.some(o=>o.eligible)?'':state.mode==='empty'?'<p class="desc">暂时没有符合偏好的新单。</p>':''}
 ${invitations()}
 ${group('公开请求','<span>'+list.length+' 单</span>')}
 <div class="paper">${!list.length?'<div class="empty">暂时没有公开请求</div>':''}${list.map(publicCard).join('')}</div>
 ${list.some(o=>o.raw.student)?'<p class="desc">虚拟同学的订单需手动发起协商，签收后结算积分并互评。</p>':''}`
}

function render(){
 if(!root)return
 $('view').innerHTML=({week,square:find,log:chat,privacy,people})[tab]()
 draw()
}
function leave(){
 if(editing)finishEditing(false,true)
 if($('sheetPanel')?.open)$('sheetPanel').close()
 root=null;tab=''
}
function mount(app,next,tail){
 if(tab!==next||!root?.host.isConnected){
   leave();dismiss();tab=next
   app.innerHTML='<div id="campusMount"></div><div id="campusTail"></div>'
   root=app.firstElementChild.attachShadow({mode:'open'})
   watchTypes(root)
   root.innerHTML='<div id="view"></div><dialog id="sheetPanel"></dialog>'
   mountStyle(root)
   root.addEventListener('click',e=>{
     e.stopPropagation()
     if(e.target===$('sheetPanel')){const r=e.target.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)e.target.close()}
     const a=e.target.closest('[data-a]')?.dataset.a
     if(a)click(a).catch(e=>notify(e.message))
   })
   root.addEventListener('input',e=>{if(e.target.closest('#hourRanges')){$('hoursNote').textContent='';showEffective()}})
   root.addEventListener('change',e=>{
     if(e.target.id==='pad'&&editing){
       const n=+e.target.value
       if(scheduleConflict(classes,bells,n)){e.target.value=state.pad;return notify('与已接单时间冲突')}
       state.pad=n;render()
     }
     if(e.target.id==='peerSlot'){
       state.slot=e.target.value
       void api.refresh(true)
     }
   })
 }
 document.getElementById('campusTail').innerHTML=tail
 if(next==='log'){dismiss();keySeen=key(state.current);badge()}
 if(!editing&&!$('sheetPanel').open)render()
 scheduleTalk()
 badge()
}
function showBlocks(){
 pop('<h2>黑名单</h2><div class="paper">'+records.people.filter(p=>p.id!==me.id).map(p=>setting(clean(p.name),btn('ban:'+p.id,state.blocked.includes(p.id)?'移出黑名单':'拉黑'),'stop')).join('')+'</div>'+btn('close','完成','primary wide'))
}
async function savePrivacy(change){
 const previous=api.read('tunt.privacy',{})
 api.write('tunt.privacy',{...previous,...change})
 try{await api.send({op:'list'})}
 catch(e){api.write('tunt.privacy',previous);loadPrivacy();render();throw e}
 loadPrivacy();render()
}
function testPrivacy(i,once){
 const name=fields[i][0],key=Guard12.fields[i].key
 if(state.privacy[i]==='private')return pop('<h2>永不透露</h2><p>这项资料已保密。</p>'+btn('close','完成','primary wide'))
 if(!once&&state.privacy[i]==='ask')return pop('<h2>'+petName()+'想问你</h2><p>伙伴想知道你的'+name+'，这一次可以告诉对方吗？</p><div class="actions">'+btn('no','保密','soft')+btn('once:'+i,'仅这一次','primary')+'</div>')
 pop('<h2>'+petName()+'的回复</h2><p>'+clean(Guard12.infoValue(key,me))+'</p>'+btn('close','完成','primary wide'))
}
function ignore(){
 if(state.current)state.ignored.push(key(state.current))
 state.ignored=state.ignored.slice(-100)
 spSession.setItem('tunt.skips',JSON.stringify(state.ignored))
 state.current=null;dismiss()
}
async function manual(){
 if(choosing||seeking)return
 if(negotiating()){location.hash='order-'+negotiating().id;return}
 choosing=true
 state.mode='waiting';render()
 try{
   await api.send({op:'list'})
   let group=recommendations().filter(x=>!x.o.auto&&!x.o.target&&(!x.o.seed||x.o.student))
   if(group.some(x=>!x.o.student))group=group.filter(x=>!x.o.student)
   group=group.slice(0,12)
   if(!group.length){state.mode='empty';render();return notify(me.enabled?'暂无合适的订单':'请在接单偏好里恢复接单')}
   const index=(window.tuntOnline||Spring.partners.connected()&&group.length>1)?
      (await Spring.choose({kind:'pick',priority:'偏好优先',orders:group.map(x=>x.summary)})).index:0
   const candidate=group[index]
   if(!candidate||!recommendations().some(x=>key(x.o)===key(candidate.o)))throw Error('订单已更新，请再找一次')
   state.current=orders[candidate.o.id];state.day=state.current.day;state.accepted=booked[state.day]
   await negotiate(candidate.o,false)
   if(location.hash==='#square')render()
 }catch(e){state.mode='idle';render();throw e}
 finally{choosing=false;if(root&&tab==='square')render()}
}
async function click(a){
 const [k,v,j,choice]=a.split(':'),i=Number(v),d=$('sheetPanel'),o=orders[v]
 dismiss()
 if(k==='beginGrid')return beginEditing()
 if(k==='discardGrid')return finishEditing(false)
 if(k==='saveGrid')return finishEditing(true)
 if(k==='pick'||k==='kind')return cellAction(i,Number(j),choice)
 if(!editing&&['edit','removeCourse','school','saveBells','saveCourse'].includes(k))return
 if(hourAction(k,i,d)||schoolAction(k,i,d,a))return
 if(k==='day'){state.day=i;state.accepted=booked[i];return render()}
 if(k==='edit')return editCourse(i)
 if(k==='removeCourse'){clearCell(state.day,classBlock(classes[state.day][i].id));d.close();return render()}
 if(k==='tab'){location.hash=({find:'square',chat:'inbox'})[v]||v;return}
 if(k==='close')return d.close()
 if(k==='prefs')return prefs()
 if(k==='morePrefs'){location.hash='prefs';return}
 if(k==='save'){
   const type=readTypes($('cat'))
   if(!type)return
   await api.send({op:'settings',types11:type,distance:+$('dist').value,min:+$('fee').value,enabled:me.enabled,building:me.building,
     maxDaily:me.maxDaily,start:0,end:24,interest:type==='不限类型'?me.interest||'带饭':type.split('、')[0],willing:me.willing??65})
   api.write('tunt.find.types',type)
   d.close();newPlan();return notify('接单偏好已保存')
 }
 if(k==='auto'){
   state.on=!state.on
   spLocal.setItem('tunt.autoFind',state.on?'on':'off')
   state.current=null;state.mode='idle';sync(records);render()
   return notify(state.on?'已开启自动找单':'已暂停，后续不再主动提醒')
 }
 if(k==='manual')return manual()
 if(k==='skip'){
   const item=state.current
   if(!item)return
   if(item.raw.target===me.id||item.raw.invited?.includes(me.id)){
     await api.send({op:'pass',id:item.id,rev:item.rev})
     notify('已拒绝')
     return render()
   }
   ignore();state.mode='idle';sync(records);render();return
 }
 if(k==='review'){
   if(!o||o.raw.stage!=='open')return notify('订单已更新')
   if(o.raw.talk||!o.eligible){location.hash='order-'+o.id;return}
   return negotiate(o.raw)
 }
 if(k==='bookedInfo'||k==='detail'){location.hash='order-'+v;return}
 if(k==='starOnly'){state.tab=state.tab===3?0:3;return render()}
 if(k==='status'){state.tab=i;return render()}
 if(k==='star'){Spring.partners.toggle(v);return render()}
 if(k==='peer'){
   const p=Spring.partners.by(v)
   return pop('<h2>'+clean(p.name)+' · 信用 '+clean(Spring.partners.creditText(p))+'</h2><p>'+pet(p.skin,64)+' '+clean(p.pet)+' · '+clean(p.style)+'型</p>'+
     (p.online?select('question','询问资料',Guard12.fields.map(f=>[f.key,f.label]),'likes')+btn('ask:'+v,'让'+petName()+'问问','primary wide'):'<p>伙伴不在线，暂时无法询问资料。</p>')+btn('close','返回','soft wide'))
 }
 if(k==='ask'){await api.send({op:'requestInfo',to:v,field:$('question').value});d.close();location.hash='inbox';return}
 if(k==='privacy'){
   const field=Guard12.fields[i]
   return pop('<h2>'+field.label+'</h2>'+Object.entries(scopes).filter(([v])=>v!=='allow'||!['room','building'].includes(field.key)).map(([v,t])=>btn('scope:'+i+':'+v,t+(state.privacy[i]===v?' ✓':''),'setting wide')).join('')+btn('close','返回','soft wide'))
 }
 if(k==='scope'){
   const field=Guard12.fields[i].key,mode=j
   if(!Object.hasOwn(scopes,mode))return
   const share={...api.privacyNow().share,[field]:mode}
   await savePrivacy({share,...(field==='building'?{building:mode!=='private'}:{})});d.close();return
 }
 if(k==='probe'){
   const r=Guard12.classify($('probeText').value,api.privacyNow())
   const labels=xs=>xs.map(x=>Guard12.fields.find(f=>f.key===x)?.label||({spend:'支出',meet:'见面',place:'地点'})[x]).join('、')
   const msg=r.stop?'敏感话题已拦截':r.other?'正常业务，可继续沟通':[r.hidden.length?'保密 · '+labels(r.hidden):'',r.ask.length?'先确认 · '+labels(r.ask):'',r.allowed.length?'允许 · '+labels(r.allowed):''].filter(Boolean).join('<br>')
   return pop('<h2>试问结果</h2><p>'+msg+'</p>'+btn('try','再试一次','primary wide')+btn('close','关闭','soft wide'))
 }
 if(k==='block')return showBlocks()
 if(k==='ban'){
   const y=d.scrollTop
   await savePrivacy({blocked:state.blocked.includes(v)?state.blocked.filter(x=>x!==v):[...state.blocked,v]})
   showBlocks();d.scrollTop=y;return
 }
 if(k==='rate')return pop('<h2>邀请频率</h2>'+select('rate','每位伙伴每小时',Array.from({length:20},(_,i)=>[i+1,(i+1)+' 次']),state.rate)+btn('saveRate','确定','primary wide'))
 if(k==='saveRate'){await savePrivacy({limit:Number($('rate').value)});d.close();return}
 if(k==='pair12')return peerPanel12()
 if(k==='lab12')return panel12()
 if(k==='submit12')return loadLab12(true)
 if(k==='refresh12')return loadLab12(false)
 if(k==='restart12'){probeBatch12(true);$('input12').value='';return loadLab12(false)}
 if(k==='try')return pop('<h2>试问一下</h2><input id="probeText" maxlength="160" placeholder="输入一句问题">'+btn('probe','检查这句话','primary wide')+'<div class="paper">'+fields.map(([label,ic],i)=>btn('test:'+i,icon(ic)+label+icon('go'),'setting wide')).join('')+'</div>'+btn('close','返回','soft wide'))
 if(k==='test'||k==='once')return testPrivacy(i,k==='once')
 if(k==='no')return pop('<h2>已保密</h2>'+btn('close','完成','primary wide'))
}
try{state.ignored=JSON.parse(spSession.getItem('tunt.skips')||'[]')}catch{}
return {typePicker,readTypes,bind:hooks=>{api=hooks},mount,leave,context,sharing,sync,negotiate,redrawTalk(){if(root&&!editing&&['square','log'].includes(tab))render()}}


})()
