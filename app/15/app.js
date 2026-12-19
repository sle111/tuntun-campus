'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';')
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('tunt.'+k))??d}catch{return d}}
let source={}
try{source=JSON.parse(sessionStorage.getItem('campus.match15'))||{}}catch{}
const me=/^D\d{2}$/.test(source.me)?source.me:'D00'
const config=()=>{
 const p=get('privacy',{})||{}
 return {credit:get('credit',{})||{},blocked:[...new Set([me,...(Array.isArray(p.blocked)?p.blocked:[])])]}
}
const privateText=t=>/(?:\d[\s-]?){7}|学号|手机号|取件码|房间号|微信|电话|寝室号|宿舍号|课表|(?:楼|栋|寝室|宿舍)\s*[-—]?\d{2,4}|\d{3,4}室/.test([t?.food,t?.place,t?.pickup].join(' ').normalize('NFKC'))
const initial={food:'带一份热干面',place:'3号楼南门',time:'12:30',fee:5}
const fields=['food','place','time','fee']
let task,ordered,round,stage,answers,history,winner,environment,tests,report,timer
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function modal(title,html){$('heading').textContent=title;$('modal').innerHTML=html;$('dlg').showModal();$('dlg').scrollTop=0}
const valid=t=>t&&!privateText(t)&&t.food?.length<=60&&t.place?.length<=48&&typeof t.food==='string'&&t.food.trim()&&typeof t.place==='string'&&t.place.trim()&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)&&Number.isInteger(t.fee)&&t.fee>=0&&t.fee<=50
function set(t){for(const k of fields)$(k).value=t[k]}
function loadTask(){
 const t=get('task',null)
 $('import').hidden=!valid(t)
 if(valid(t))$('import').textContent='载入互助单 · '+t.food.slice(0,20)
 return t
}
function read(){return Object.fromEntries(fields.map(k=>[k,k==='fee'?$('fee').valueAsNumber:$(k).value.trim()]))}
function changed(){return fields.some(k=>read()[k]!==task[k])||JSON.stringify(config())!==JSON.stringify(environment)}

// 这里只保留当前标签页的现场询问记录，批量模拟单独存放。
const key15='campus15.live.v2.'+me
let live=[],running=null,batchIndex=0
try{
 const snap=JSON.parse(sessionStorage.getItem(key15)||'[]')
 if(Array.isArray(snap)&&snap.every(v=>valid(v?.task)&&Array.isArray(v.rounds)))live=snap
}catch{}
const currentSeries=()=>Math.max(0,Math.ceil(live.length/10)-1)
const series=i=>live.slice(i*10,i*10+10)
const header=()=>{
 const n=series(currentSeries()).length
 $('progress').textContent='现场记录 '+n+' / 10 ›'
}
function persist(){
 try{sessionStorage.setItem(key15,JSON.stringify(live))}catch{toast('此页记录暂时无法保存，请及时导出')}
 header()
}
function entry(){
 if(!running){
  running={task,sourceKey:source.key,mode:'手动回应',rounds:[],accepted:null,status:'询问中',startedAt:new Date().toISOString()}
  live.push(running)
 }
 return running
}
function finish(status){
 const row=entry()
 row.status=status
 row.accepted=winner?.name||null
 row.finishedAt=new Date().toISOString()
 running=null
 persist()
}
function abandon(){
 if(!running)return true
 if(!confirm('当前求助还有伙伴未回复。结束询问并记为未接单？'))return false
 for(const p of running.rounds.at(-1))if(!p.reply)p.reply='已结束'
 finish('中止')
 return true
}
function start(scroll=false,explicit=false){
 const data=read()
 if(!valid(data))return toast(privateText(data)?'仅限虚拟求助，请移除个人信息或取件码':'请填齐需求、地点、时间和 0–50 整数积分')
 if(!abandon())return
 task=data;environment=config();ordered=rank(task,environment);round=1;stage=ordered.length?'ready':'empty';answers={};history=[];winner=null
 if(explicit&&stage==='empty')finish('无匹配')
 $('job').hidden=false
 $('extra').open=false
 render()
 if(scroll)$('result').scrollIntoView({block:'start'})
}
const group=()=>ordered.slice((round-1)*3,round*3)
const {snapshot,simulate,stats}=rank
const labels=['距离','空闲','意愿','信用'],maxima=[35,25,20,20]
function peer(p,i){
 const answer=answers[p.id],prev=ordered[(round-1)*3+i-1],tie=prev?.score===p.score
 const why=[p.near,p.start+':00–'+p.end+':00',p.willing,p.credit]
 const points=labels.map((name,j)=>'<div><small>'+name+'</small><b>'+why[j]+'</b></div>').join('')
 const breakdown=labels.map((name,j)=>'<span>'+name+' <b>'+p.parts[j]+' / '+maxima[j]+'</b></span>').join('')
 const detail=(p.like?'偏好相符，意愿加 16':'通常愿意'+p.interest+'，本单无偏好加分')+' · 酬谢加 '+Math.min(8,task.fee-p.min)
 const response=answer?'<small class="answered">'+answer+'</small>':stage==='asking'?'<div class="actions"><button data-pass="'+p.id+'">婉拒</button><button class="fill hot" data-accept="'+p.id+'">'+p.name+' 接单</button></div>':''
 return '<article class="peer"><details><summary aria-label="'+p.name+' · 查看分项"><span class="peerline"><b class="ordinal">'+((round-1)*3+i+1)+'</b><strong>'+p.name+'</strong><small>'+p.building+' 号楼'+(tie?' · 同分按'+(prev.credit===p.credit?'编号':'信用'):'')+'</small><b class="score">'+p.score+' 分</b><span class="caret">⌄</span></span><span class="points">'+points+'</span><small class="because">'+(p.like?'偏好'+p.interest+' · ':'')+'空闲余量 '+p.spare+' 分钟 · '+p.min+' 积分起</small></summary><div class="expand"><div class="metric">'+breakdown+'</div><small>'+detail+'</small></div></details>'+response+'</article>'
}
function render(){
 const list=group(),asking=stage==='asking',done=stage==='done',expired=changed()
 const active=stage==='asking'||stage==='next'||stage==='exhausted'||done||round>1
 const title=({ready:'推荐伙伴',asking:'等待回应',next:'本轮无人接单',done:'已接单',empty:'暂无合适伙伴',exhausted:'无人接单'})[stage]
 $('singleTitle').textContent=active?'现场求助':'需求匹配'
 if(expired&&!active){
  $('result').innerHTML=''
  return
 }
 let html=active?'<div class="jobnote"><strong>'+esc(task.food)+'</strong><div class="sub">'+esc(task.place)+' · '+task.time+' 前 · '+task.fee+' 积分</div></div>':''
 const button=(id,label,classes='hot')=>'<button id="'+id+'" class="'+classes+'">'+label+'</button>'
 html+='<div class="flex title"><h2>'+title+'</h2>'+(list.length?'<span class="tag">第 '+round+' 轮 · '+(stage==='ready'?'待询问 ':'已询问 ')+list.length+' 人</span>':'')+'</div>'
 if(expired&&!done)html+='<div class="notice">条件已变化，请重新匹配</div>'+button('restart','重新匹配')
 else if(done)html+='<section class="end"><small>第 '+round+' 轮 · 共询问 '+history.flat().length+' 人</small><h2>'+winner.name+' · 模拟接单</h2><p class="sub">'+esc(winner.reason)+'</p></section>'+button('new','下一条求助')+button('viewLive','查看现场记录 ›','bare')+button('transfer','带回委托，核对后邀请 '+winner.name+' ›','bare')
 else if(stage==='empty'||stage==='exhausted')html+='<div class="foot">'+button('edit','修改求助')+button('new','下一条求助','')+'</div>'+button('viewLive','查看现场记录 ›','bare')
 else if(stage==='next')html+=button('next','扩大到下一组 →')+button('end','结束询问','bare')
 else{
  if(stage==='ready')html+='<div class="ask15">'+(round===1?button('auto15','虚拟伙伴自动回应'):'')+button('invite','手动询问 '+list.length+' 人',round===1?'soft15':'hot')+'</div>'
  if(asking)html+='<div class="flex respond"><small>虚拟伙伴 · 手动回应</small>'+button('skip','其余未回应','bare')+'</div>'
  html+=list.map(peer).join('')
 }
 if(history.length)html+='<details class="log" '+(done||stage==='next'||stage==='exhausted'?'open':'')+'><summary>询问记录</summary>'+history.map((g,n)=>'<div class="logLine"><small>第 '+(n+1)+' 轮</small>'+g.map(p=>'<span>'+p.name+' · '+(p.reply||'等待回应')+'</span>').join('')+'</div>').join('')+'</details>'
 if(active&&stage!=='exhausted')html+=button('edit','修改求助','bare')
 $('result').innerHTML=html
}
function roster(){
 const b=environment.blocked,hr=Number(task.time.split(':')[0])
 const gone=rank.profiles.filter(p=>!ordered.some(x=>x.id===p.id))
 modal('筛选记录 · '+ordered.length+' 人符合','<small>'+esc(task.food)+' · '+esc(task.place)+' · '+task.time+' · '+task.fee+' 积分</small>'+ordered.map((p,j)=>'<div class="entry"><b>'+(j+1)+'　'+p.name+'　'+p.score+' 分</b><br>'+p.reason+'</div>').join('')+'<h3>已排除 '+gone.length+' 人</h3>'+gone.map(p=>'<div class="entry">'+p.id+'　'+p.name+'　'+(Array.isArray(b)&&b.includes(p.id)?(p.id===me?'当前用户':'已屏蔽'):hr<p.start||hr>=p.end?'不在空闲时段':'未达 '+p.min+' 积分门槛')+'</div>').join(''))
}
function compose(t){
 if(!abandon())return
 set(t)
 start()
 tab(false)
 window.scrollTo(0,0)

}
function blank(){
 if(!abandon())return
 set(initial);start()
 $('food').value=''
 $('result').innerHTML=''
 tab(false);window.scrollTo(0,0);$('food').focus()
}
$('result').onclick=e=>{
 const el=e.target.closest('button');if(!el)return
 if(el.id==='new')return blank()
 if(el.id==='edit'||el.id==='restart')return compose(task)
 if(el.id==='viewLive')return tab(true)
 if(el.id==='transfer'&&winner&&stage==='done'){
  if(config().blocked.includes(winner.id))return toast('此伙伴已屏蔽，请重新匹配')
  const pickup=source.draft?.food===task.food?source.draft.pickup||'':''
  sessionStorage.setItem('campus.from15',JSON.stringify({key:source.key,id:winner.id,task:{...task,pickup},rounds:history.map(group=>group.map(({id,reply})=>({id,reply})))}))
  location.assign('/#errand');return
 }
 if(changed()){render();return toast('请先重新匹配')}
 const list=group()
 if(el.id==='auto15'&&stage==='ready'&&round===1){
  const outcome=simulate(task,environment)
  history=outcome.rounds;round=history.length
  winner=ordered.find(p=>p.name===outcome.accepted)
  stage=winner?'done':'exhausted'
  const r=entry();r.mode='自动回应';r.rounds=history
  finish(outcome.status)
  $('job').hidden=true;$('extra').open=false
 }else if(el.id==='invite'&&stage==='ready'){
  stage='asking'
  $('job').hidden=true
  $('extra').open=false
  history.push(list.map(p=>({...snapshot(p),reply:''})))
  entry().rounds=history
  persist()
 }else if(el.id==='next'&&stage==='next'&&round*3<ordered.length){
  round++;stage='ready';answers={}
 }else if(el.id==='end'&&stage==='next'){
  stage='exhausted';finish('无人接单')
 }else if(stage==='asking'){
  const id=el.dataset.pass||el.dataset.accept
  const target=list.find(p=>p.id===id)
  if(target&&!answers[id]){
   if(el.dataset.accept){stage='done';winner=target;answers[id]='接单'}
   else answers[id]='已婉拒'
  }else if(el.id==='skip'){
   for(const p of list)if(!answers[p.id])answers[p.id]='未回应'
  }
  for(const row of history.at(-1))row.reply=answers[row.id]||(winner?'已关闭':'')
  if(winner)finish('已接单')
  else if(list.every(p=>answers[p.id])){
   stage=round*3<ordered.length?'next':'exhausted'
   if(stage==='exhausted')finish('无人接单')
  }
  persist()
 }
 render()
 if(stage!=='asking'||el.id==='invite')window.scrollTo(0,0)
}
$('job').onsubmit=e=>{e.preventDefault();start(true,true)}
$('job').oninput=render
$('fresh').onclick=()=>compose(initial)
$('import').onclick=()=>{const t=loadTask();if(valid(t))compose(t)}
$('all').onclick=roster
$('weights').onclick=()=>modal('排序规则','<div class="entry">先排除已屏蔽、不在空闲时段、酬谢低于门槛的伙伴。</div><div class="entry"><b>距离　35</b>　同楼满分，每隔一栋减 5 分，最低 0 分。未知地点取 17 分。</div><div class="entry"><b>空闲　25</b>　基础 5 分，截止时间到空闲结束每余 3 分钟加 1 分。</div><div class="entry"><b>意愿　20</b>　偏好相符加 16，酬谢超过门槛的部分最多加 8。意愿值最高 100，除以 5 后四舍五入。</div><div class="entry"><b>信用　20</b>　信用分除以 5 后四舍五入。</div><div class="entry">总分从高到低，同分先看信用，再按编号。楼号估距，公共区域按样例地图计算。</div><div class="entry">每轮最多问 3 人，全部婉拒或未回应才换下一组。自动回应按各虚拟伙伴的意愿门槛判断，首位愿意接单即停止。未全接不计算平均轮次。</div>')
$('close').onclick=()=>$('dlg').close()
const examples=[['带一份热干面','3号楼南门','12:30',5],['快递代取','6号楼','13:15',3],['一起自习','图书馆','18:30',2],['带杯豆浆','7号楼','08:30',2],['取包裹','驿站','16:40',4],['带雨伞','1号楼','21:30',0],['带咖啡','食堂','10:30',3],['拿书','5号楼','09:40',4],['一起跑步','操场','17:50',4],['带文具','2号楼','14:10',1]]

function samples(){
 $('inputs').innerHTML=examples.map((row,i)=>'<div class="testrow"><b>'+(i+1)+'</b>'+row.map((v,j)=>'<input type="'+['text','text','time','number'][j]+'" value="'+v+'" aria-label="第'+(i+1)+'条'+['需求','地点','时间','积分'][j]+'" maxlength="'+(j===1?28:48)+'" '+(j===3?'min="0" max="50"':'')+'>').join('')+'</div>').join('')
 clearReport()
}
function clearReport(){$('report').innerHTML='';$('save').hidden=true;report=null}
$('inputs').oninput=clearReport
$('samples').onclick=samples
function renderReport(rows,sim=false){
 const s=stats(rows)
 const avg=s.averageRounds!=null?s.averageRounds.toFixed(1):!rows.length||rows.some(r=>r.status==='询问中')?'—':'未全接'
 const n=rows.length
 const summary='<div class="summary"><div><small>'+(sim?'模拟接单':'现场接单')+'</small><strong>'+s.accepted+' / '+n+'</strong></div><div><small>平均轮次</small><strong>'+avg+'</strong></div><div><small>单轮最多</small><strong>'+s.maxAskedPerRound+' 人</strong></div></div>'
 const bar='<div class="series" aria-label="本组进度 '+n+' / 10">'+Array.from({length:10},(_,i)=>'<span class="'+(i>=n?'':rows[i].accepted?'ok':'miss')+'"></span>').join('')+'</div>'
 const check=n===10&&!sim?'<div class="verdict">'+(rows.some(r=>r.status==='询问中')?'本组尚有待回应的求助':s.verified?'本组达标 · 10 单共 '+s.totalRounds+' 轮，单轮不超过 3 人':'本组未达标 · 请检查接单数和轮次')+'</div>':''
 return summary+bar+check+(n?rows.map((r,j)=>'<details class="record"><summary><span class="line15"><b>'+String(j+1).padStart(2,'0')+'</b><span>'+esc(r.task.food)+'</span><small>'+r.rounds.length+' 轮</small><b>'+esc(r.accepted?r.accepted+' 接单':r.status)+'</b></span></summary><small>'+esc(r.mode||'批量模拟')+' · '+esc(r.task.place)+' · '+esc(r.task.time)+' 前 · '+r.task.fee+' 积分</small>'+r.rounds.map((g,idx)=>'<div class="round15">第 '+(idx+1)+' 轮 · '+g.length+' 人</div>'+g.map(p=>'<div class="reply"><b>'+esc(p.name)+' · '+p.score+' 分</b>　'+esc(p.reply||'等待回应')+'<br><small>'+esc(p.reason)+(Number.isFinite(p.threshold)?' · 接单门槛 '+p.threshold:'')+'</small></div>').join('')).join('')+'</details>').join(''):'<p class="empty15">还没有现场询问记录</p>')
}
function saveReport(rows,sim){
 const a=document.createElement('a')
 const mode=sim?'虚拟伙伴模拟':'现场输入 · 虚拟伙伴，回应方式逐条标明'
 // 14-2：导出逐条脱敏，移除个人信用、分项与含信用数值的理由；页面上的排序逻辑不变。
 const clean=rows.map(r=>({...r,rounds:(r.rounds||[]).map(g=>rank.redactAll(g))}))
 const data={mode,source:sim?'批量模拟':'现场逐单',weights:{distance:35,availability:25,willing:20,credit:20},exportedAt:new Date().toISOString(),summary:stats(rows),report:clean}
 a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
 a.download=sim?'十单模拟.json':'现场记录-第'+(batchIndex+1)+'组.json'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('run').onclick=()=>{
 tests=[...document.querySelectorAll('.testrow')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map((x,i)=>[fields[i],i===3?x.valueAsNumber:x.value.trim()])))
 const f=tests.findIndex(x=>!valid(x))
 if(f>=0){$('drafts').open=true;$('inputs').children[f].scrollIntoView({block:'center'});return toast('请检查第 '+(f+1)+' 条需求'+(privateText(tests[f])?'，请移除个人信息或取件码':''))}
 const cfg=config()
 report=tests.map(t=>simulate(t,cfg))
 $('report').innerHTML=renderReport(report,true)
 $('save').hidden=false
 $('drafts').open=false
 window.scrollTo(0,0)
}
$('save').onclick=()=>{if(report)saveReport(report,true)}
function refreshLive(){
 const rows=series(batchIndex)
 $('seriesTitle').textContent='第 '+(batchIndex+1)+' 组 · '+rows.length+' / 10 单'
 $('liveSave').hidden=!rows.length
 $('clearWrap').hidden=!rows.length
 $('clearWrap').open=false
 const pages=currentSeries()?'<div class="flex"><button class="bare" id="prevGroup" '+(batchIndex?'':'disabled')+'>‹ 上一组</button><button class="bare" id="nextGroup" '+(batchIndex===currentSeries()?'disabled':'')+'>下一组 ›</button></div>':''
 $('liveReport').innerHTML=pages+renderReport(rows)
 $('continue').textContent=running?'继续本单':!rows.length?'发起现场求助':series(currentSeries()).length===10?'开始下一组':'下一条求助'
}
$('liveReport').onclick=e=>{
 if(e.target.id==='prevGroup'||e.target.id==='nextGroup'){
  batchIndex+=e.target.id==='prevGroup'?-1:1
  refreshLive()
 }
}
$('liveSave').onclick=()=>saveReport(series(batchIndex),false)
$('resetLive').onclick=()=>{
 if(running)return toast('请先完成当前询问')
 if(!confirm('清空当前标签页所有组的现场记录？清空后无法恢复。'))return
 live=[];batchIndex=0;persist();refreshLive()
 set(initial);start()
}
$('continue').onclick=()=>{
 if(running||!live.length){tab(false);window.scrollTo(0,0)}
 else blank()
}
function mode(sim){
 $('liveTab').setAttribute('aria-pressed',String(!sim))
 $('simTab').setAttribute('aria-pressed',String(sim))
 $('manual').hidden=sim
 $('simulation').hidden=!sim
 if(!sim)refreshLive()
}
$('liveTab').onclick=()=>mode(false)
$('simTab').onclick=()=>mode(true)
function tab(batch){
 $('single').hidden=batch;$('trials').hidden=!batch
 $('dispatch').setAttribute('aria-pressed',String(!batch));$('batch').setAttribute('aria-pressed',String(batch))
 if(batch){batchIndex=currentSeries();mode(false)}
 window.scrollTo(0,0)
}
$('progress').onclick=()=>tab(true)
$('dispatch').onclick=()=>tab(false)
$('batch').onclick=()=>tab(true)
window.addEventListener('storage',e=>{
 if(e.key==='tunt.task'||e.key===null)loadTask()
 if(e.key===null||['tunt.privacy','tunt.credit'].includes(e.key)){
  if(changed())render()
  clearReport()
 }
})
loadTask()
const incoming=source.draft
if(valid(incoming))set(incoming)
samples();start();tab(false);header()
if(incoming&&!valid(incoming)&&!privateText(incoming)){set(incoming);$('result').innerHTML=''}
const recent=live.at(-1)
if(recent?.status==='询问中'&&(!incoming||recent.sourceKey===source.key)){
 set(recent.task);start()
 const frozen=recent.rounds.flat()
 if(frozen.length&&frozen.every((p,i)=>p.id===ordered[i]?.id&&p.score===ordered[i]?.score)){
  running=recent
  history=recent.rounds
  round=history.length
  answers=Object.fromEntries(history.at(-1).map(p=>[p.id,p.reply]))
  stage=history.at(-1).every(p=>p.reply)?'next':'asking'
  $('job').hidden=true
  render()
 }else{
  recent.status='条件变化'
  persist()
 }
}
