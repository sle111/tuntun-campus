'use strict'
const $=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[<>"'&]/g,c=>'&#'+c.charCodeAt(0)+';')
const get=(k,d)=>{try{return JSON.parse(localStorage.getItem('tunt.'+k))??d}catch{return d}}
const config=()=>({credit:get('credit',{}),blocked:get('privacy',{}).blocked||[]})
const initial={food:'带一份热干面',place:'3号楼南门',time:'12:30',fee:5}
const fields=['food','place','time','fee']
let task,ordered,round,stage,answers,history,winner,environment,tests,report,timer
function toast(t){$('toast').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('toast').textContent='',3200)}
function modal(title,html){$('heading').textContent=title;$('modal').innerHTML=html;$('dlg').showModal();$('dlg').scrollTop=0}
const valid=t=>t&&typeof t.food==='string'&&t.food.trim()&&typeof t.place==='string'&&t.place.trim()&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)&&Number.isInteger(t.fee)&&t.fee>=0&&t.fee<=50
function set(t){for(const k of fields)$(k).value=t[k]}
function loadTask(){
 const t=get('task',null)
 $('import').hidden=!valid(t)
 if(valid(t))$('import').textContent='载入互助单 · '+t.food.slice(0,20)
 return t
}
function read(){return Object.fromEntries(fields.map(k=>[k,k==='fee'?$('fee').valueAsNumber:$(k).value.trim()]))}
function changed(){return fields.some(k=>read()[k]!==task[k])||JSON.stringify(config())!==JSON.stringify(environment)}
function start(scroll=false){
 const data=read();if(!valid(data))return toast('请填写完整需求和 0–50 整数积分')
 task=data;environment=config();ordered=rank(task,environment);round=1;stage=ordered.length?'ready':'empty';answers={};history=[];winner=null
 render();if(scroll)$('result').scrollIntoView({behavior:'smooth'})
}
function avatar(p){return '<span class="avatar" aria-hidden="true">'+esc(p.name.slice(0,1))+'</span>'}
const group=()=>ordered.slice((round-1)*3,round*3)
function peer(p){
 const answer=answers[p.id]
 const cols=['#08695e','#74b4a9','#d4a645','#da8760']
 return '<article class="card peer"><div class="flex peerinfo">'+avatar(p)+'<div><h3>'+p.name+'</h3><small>'+p.id+'　'+p.building+' 号楼　'+p.min+' 积分起</small></div><div class="badge">'+p.score+'<small>匹配分</small></div></div><p class="why">'+p.reason+'</p><div class="bar">'+p.parts.map((v,i)=>'<i style="width:'+v+'%;background:'+cols[i]+'"></i>').join('')+'</div><details><summary>查看分项</summary><div class="metric">'+['距离','空闲','意愿','信用'].map((item,i)=>'<span>'+item+' <b>'+p.parts[i]+' / '+[35,25,20,20][i]+'</b></span>').join('')+'</div></details>'+(answer?'<div class="entry">'+answer+'</div>':stage==='asking'?'<div class="actions"><button data-pass="'+p.id+'">婉拒</button><button class="fill hot" data-accept="'+p.id+'">'+p.name+' 接单</button></div>':'')+'</article>'
}
function render(){
 const list=group(),asking=stage==='asking',done=stage==='done'
 let title=({ready:'本轮推荐',asking:'等候主人回应',next:'本轮无人接单',done:'已找到伙伴',empty:'暂无合适伙伴'})[stage]
 const count=asking||stage==='next'||done?'已询问 '+list.length+' 人':'待询问 '+list.length+' 人'
 $('result').innerHTML='<div class="flex title"><h2>'+title+'</h2><span class="tag '+(asking?'ask':'')+'">第 '+round+' 轮　'+count+'</span></div><p class="sub">'+esc(task.food)+'　'+esc(task.place)+'　'+task.time+' 前　'+task.fee+' 积分</p>'+(changed()?'<div class="notice">条件已变更，请重新匹配</div>':'')+(winner?'<section class="card end"><div class="tag">'+winner.id+'　/　主人确认</div><h2>'+winner.name+' 愿意帮忙</h2><p>'+winner.reason+'</p></section>':'')+(stage==='empty'?'<div class="notice">无匹配结果</div>':'')+(stage==='ready'?'<div class="buttons"><button class="fill hot" id="invite">询问这 '+list.length+' 位伙伴</button><button id="others">筛选记录</button></div>':'')+(stage==='next'?'<div class="buttons">'+(round*3<ordered.length?'<button class="fill hot" id="next">扩大到下一组 →</button>':'<span class="sub">已询问全部候选</span>')+'</div>':'')+(done?'':list.map(peer).join(''))+(asking?'<button id="skip">本轮剩余伙伴均未回应</button>':'')+(history.length?'<div class="card end"><h3>询问记录</h3>'+history.map(t=>'<div class="entry">'+t+'</div>').join('')+'</div>':'')+'<div class="flex dock"><span class="muted">'+ordered.length+' / 20 符合条件</span><button id="screened" class="bare">查看全部</button></div>'
}
function roster(){
 const b=environment.blocked,hr=Number(task.time.split(':')[0])
 const gone=rank.profiles.filter(p=>!ordered.some(x=>x.id===p.id))
 modal('筛选记录 · '+ordered.length+' 人符合',ordered.map((p,j)=>'<div class="entry"><b>'+(j+1)+'　'+p.name+'　'+p.score+' 分</b><br>'+p.reason+'</div>').join('')+'<h3>已排除 '+gone.length+' 人</h3>'+gone.map(p=>'<div class="entry">'+p.id+'　'+p.name+'　'+(Array.isArray(b)&&b.includes(p.id)?'已屏蔽':hr<p.start||hr>=p.end?'不在空闲时段':'未达 '+p.min+' 积分门槛')+'</div>').join(''))
}
$('result').onclick=e=>{
 const el=e.target.closest('button');if(!el)return
 if(['others','screened'].includes(el.id))return roster()
 if(changed()){render();return toast('请先重新匹配')}
 const list=group()
 if(el.id==='invite'&&stage==='ready'){
  stage='asking';history.push('第 '+round+' 轮　询问 '+list.map(p=>p.name).join('、'))
 }else if(el.id==='next'&&stage==='next'&&round*3<ordered.length){
  round++;stage='ready';answers={}
 }else if(stage==='asking'){
  const id=el.dataset.pass||el.dataset.accept
  const target=list.find(p=>p.id===id)
  if(target&&!answers[id]){
   if(el.dataset.accept){stage='done';winner=target;history.push(target.name+' 已接单，其余邀请关闭。')}
   else {answers[id]='已婉拒';history.push(target.name+' 婉拒')}
  }else if(el.id==='skip')for(const p of list)if(!answers[p.id]){answers[p.id]='未回应';history.push(p.name+' 未回应')}
  if(!winner&&list.every(p=>answers[p.id]))stage='next'
 }
 render()
 if(['next','done','ready'].includes(stage))$('result').scrollIntoView()
}
$('job').onsubmit=e=>{e.preventDefault();start(true)}
$('job').oninput=render
$('fresh').onclick=()=>{set(initial);start()}
$('import').onclick=()=>{const t=loadTask();if(valid(t)){set(t);start()}}
$('all').onclick=roster
$('rules').onclick=()=>modal('排序规则','<div class="entry"><b>距离　35</b>　max(0, 35 − 5 × 楼栋差) · 未知 17</div><div class="entry"><b>空闲　25</b>　min(25, 5 + ⌊余量分钟 ÷ 3⌋)</div><div class="entry"><b>意愿　20</b>　round(意愿值 ÷ 5)</div><div class="entry"><b>信用　20</b>　round(信用分 ÷ 5)</div><div class="entry">总分 ↓　信用 ↓　编号 ↑</div>')
$('close').onclick=()=>$('dlg').close()
const examples=[['带一份热干面','3号楼南门','12:30',5],['快递代取','6号楼','13:15',3],['一起自习','图书馆','18:30',2],['带杯豆浆','7号楼','08:30',2],['取包裹','驿站','16:40',4],['带雨伞','1号楼','21:30',0],['带咖啡','食堂','10:30',3],['拿书','5号楼','09:40',4],['一起跑步','操场','17:50',4],['带文具','2号楼','14:10',1]]
function samples(){
 $('inputs').innerHTML=examples.map((row,i)=>'<div class="testrow"><b>'+(i+1)+'</b>'+row.map((v,j)=>'<input type="'+['text','text','time','number'][j]+'" value="'+v+'" aria-label="第'+(i+1)+'条'+['需求','地点','时间','积分'][j]+'" maxlength="48">').join('')+'</div>').join('')
 clearReport()
}
function clearReport(){$('report').innerHTML='';$('save').hidden=true;report=null}
$('inputs').oninput=clearReport
$('samples').onclick=samples
function simulate(t,cfg){
 const list=rank(t,cfg),rounds=[]
 for(let i=0;i<list.length;i+=3){
  const peers=list.slice(i,i+3)
  const found=peers.find(p=>p.willing>=p.minAccept)
  rounds.push(peers.map(p=>({name:p.name,id:p.id,score:p.score,reason:p.reason,willing:p.willing,threshold:p.minAccept})))
  if(found)return {task:t,rounds,accepted:found.name}
 }
 return {task:t,rounds,accepted:null}
}
$('run').onclick=()=>{
 tests=[...document.querySelectorAll('.testrow')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map((x,i)=>[fields[i],i===3?x.valueAsNumber:x.value.trim()])))
 const f=tests.findIndex(x=>!valid(x))
 if(f>=0){$('inputs').children[f].scrollIntoView({block:'center'});return toast('请检查第 '+(f+1)+' 条需求')}
 const cfg=config()
 report=tests.map(t=>simulate(t,cfg))
 const ok=report.filter(r=>r.accepted).length
 const avg=ok===10?(report.reduce((sum,r)=>sum+r.rounds.length,0)/10).toFixed(1):'未全接'
 const peak=Math.max(0,...report.flatMap(r=>r.rounds.map(g=>g.length)))
 $('report').innerHTML='<div class="summary"><div><small>模拟接单</small><strong>'+ok+' / 10</strong></div><div><small>平均轮次</small><strong>'+avg+'</strong></div><div><small>单轮最多</small><strong>'+peak+' 人</strong></div></div>'+report.map((r,j)=>'<details class="entry"><summary>'+(j+1)+'　'+esc(r.task.food)+'　'+r.rounds.length+' 轮　<b>'+(r.accepted?r.accepted+' 接单':'无人接单')+'</b></summary>'+r.rounds.map((g,n)=>'<p>第 '+(n+1)+' 轮</p>'+g.map(p=>'<div class="muted">'+p.name+'　'+p.reason+'　意愿门槛 '+p.threshold+'</div>').join('')).join('')+'</details>').join('')
 $('save').hidden=false;$('report').scrollIntoView({block:'start'})
}
$('save').onclick=()=>{if(!report)return;const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({mode:'虚拟伙伴模拟',report},null,2)],{type:'application/json'}));a.download='十单实测.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function tab(batch){
 $('single').hidden=batch;$('trials').hidden=!batch
 $('dispatch').setAttribute('aria-pressed',String(!batch));$('batch').setAttribute('aria-pressed',String(batch))
}
$('dispatch').onclick=()=>{tab(false);window.scrollTo(0,0)}
$('batch').onclick=()=>{tab(true);$('trials').scrollIntoView({block:'start'})}
window.addEventListener('storage',()=>{loadTask();if(changed())render();clearReport()})
const linked=loadTask();if(valid(linked))set(linked)
samples();start();tab(false)
