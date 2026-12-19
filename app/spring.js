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
function route(t){return '<div class="route"><i class="pin from"></i><small>取</small><b>'+s(t.pickup)+'</b></div><div class="route"><i class="pin to"></i><small>送</small><b>'+s(t.place)+'</b></div>'}
const colorsA=['#f8e6dc','#fbe9eb','#e9e7f6','#e2f0e5','#e5edf5','#faefd8','#efefea','#eef0ee','#f1e8ff']
const stampArt=cl=>'<span aria-hidden="true" class="cut '+cl+'"></span>'
const foodArt=t=>stampArt(/快递|包裹|教材|书|资料|打印/.test(t.food)?'map':'noodle')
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
let api,profile,root,raw=read('raw',samples[0]),task=read('task',null),mode=read('mode','auto'),pin=read('pin',''),pref=read('pref',true),count=0,connected=false,busy=false
const names='小满 桃桃 团团 糖糖 叮叮 泡泡 松饼 豆乳 小月 可可 栗宝 雪梨 星星 圆仔 芝麻 米米 花卷 朵朵 乐乐 阿布 果冻'.split(' ')
const skins=[3,1,0,6,4,2,5,7,8,0,2,1,4,6,8,7,1,0,2,4,5]
const tones=['元气','温柔','理性','幽默','傲娇','松弛']
function own(){try{return JSON.parse(spLocal.getItem('tunt.profile'))||{n:'小满',s:3,i:0}}catch{return {n:'小满',s:3,i:0}}}
const self=()=>api.data()?.me
const by=id=>{
 const p=api.data()?.people.find(p=>p.id===id)||{},idx=Number(id?.slice(1))||0,me=id===self()
 return {...p,id,name:p.name||'伙伴',skin:me?own().s:p.skin??skins[idx%21],pet:me?own().n:names[idx%21]}
}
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
const storeTask=()=>{keep('task',task);keep('mode',mode);keep('pin',pin);keep('pref',pref)}
const to=k=>{if(location.hash==='#'+k) redraw();else location.hash=k}
const wrap=html=>'<div class="spring">'+html+'</div>'
const redo=()=>{if($('springMain'))redraw();else api.show()}
async function agent(payload){
 const r=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')||''},body:JSON.stringify(payload),signal:AbortSignal.timeout(99000)})
 const d=await r.json()
 if(!r.ok)throw Error(d.error||'Agent 暂未连接')
 return d
}
async function status(){
 try{const info=await (await fetch('/api/agent/status')).json();connected=!!info.configured;Spring.model=info.model||''}catch{connected=false}
 return connected
}
function nearby(){
 const list=api.smartList().slice(0,2).map(m=>m.o)
 return list.map(o=>'<a class="person" href="#order-'+s(o.id)+'">'+foodArt(o)+'<span class="grow"><b>'+s(o.food)+(o.seed?' <small>· 样例</small>':'')+'</b><small>'+s(o.pickup||o.canteen||'校内')+' → '+s(o.place)+'</small></span><b class="amt">+'+cost(o)+'</b></a>').join('')||'<p class="sub">暂时没有符合偏好的互助</p>'
}
function starRow(){
 const people=favorites().map(by),p=people[0]
 const hist=p&&api.data().orders.filter(o=>o.owner===self()&&o.helper===p.id&&o.stage==='done')
 return '<button class="favline" data-sp="stars">'+(p?face(p.id,55):stampArt('medal'))+'<span class="grow"><span class="row"><b>'+(p?s(p.name)+(people.length>1?' 等 '+people.length+' 人':''):'添加星标伙伴')+'</b>'+(p&&pref?tag('优先询问','amber'):'')+'</span><span class="sub">'+(!p?'下次先问你选中的伙伴':people.length>1?s(people.map(x=>x.name).join('、')):hist.length?'上次帮忙带了'+s(hist.at(-1).food):s(p.pet)+' · 信用 '+s(api.data().people.find(x=>x.id===p.id)?.credit||'—')+'')+'</span></span>'+(p?'<span class="times">'+(p.online?'在线':'暂时离线')+'</span>':'')+go+'</button>'
}
function dashboard(){
 const me=by(self()),data=api.data(),all=data.people.filter(p=>p.id!==me.id),now=data.orders.find(o=>!['done','cancelled'].includes(o.stage)&&[o.owner,o.helper,...o.invited].includes(me.id))
 return '<section class="sky"><div class="scenery"></div><div class="wash"></div><div class="bar"><div class="title">'+stampArt('logo')+'<h1>豚豚校园</h1></div><a href="#points" class="balance">'+stampArt('coin')+data.balance+' 积分</a></div>'+
 '<button id="pet" data-sp="pet" aria-label="摸摸伙伴">'+(own().s===3&&!own().vector?'':portrait(own(),0,'large'))+'</button><div class="salute"><h2>你好呀，'+s(me.name)+'</h2><p id="greet">今天想托我办什么？</p><span class="swoop"><svg width="133" height="12"><path d="M3 9Q40 0 107 6T124 7" fill="none" stroke="#f6bd63" stroke-linecap="round" stroke-width="3"/></svg></span></div></section>'+
 inputCard()+ruleLink11()+(now?'<a class="running between row" href="#order-'+s(now.id)+'"><b>'+s(now.food)+'</b>查看进度 '+go+'</a>':'')+
 '<section class="friends">'+heading('<span class="miniStar">'+ic('star')+'</span>星标伙伴',btn('stars','管理 '+go,'link'))+starRow()+'</section>'+
 '<div class="tiles">'+btn('people','<span><b>我的伙伴</b><small>'+all.length+' 位同学 '+go+'</small></span><span class="duet">'+avatar(by('D05'),42)+avatar(by('D01'),42)+'</span>','tile people')+btn('diary','<span><b>豚豚日记</b><small>'+count+' 篇记录 '+go+'</small></span>'+stampArt('book'),'tile diary')+'</div>'+
 heading('适合我的互助',btn('square','查看全部 '+go,'link'))+nearby()
}

const examples=['牛肉面','英语教材','取快递','拿书','鸡腿饭','代取包裹','打印讲义','热干面','取文件','豆浆']
const demoTasks=examples.map((food,i)=>({food,place:['图书馆北门','3号楼南门','东区食堂','操场门口'][i%4],time:['12:30','14:20','16:50','17:30'][i%4],fee:5+i%4}))
function liveSummary(){
 const rows=(api.data()?.orders||[]).filter(o=>o.owner===self()&&o.auto&&!o.seed&&!o.simulated&&!o.virtualOnly).slice(0,10).map(o=>{
 const sizes=o.events.filter(e=>e.type==='ROUND'&&e.payload?.ids).map(e=>e.payload.ids.length)
 return {rounds:o.round||0,sizes,confirmed:o.events.some(e=>e.type==='AGREED')}
 })
 const confirmed=rows.filter(r=>r.confirmed)
 const average=confirmed.length?Math.round(confirmed.reduce((n,r)=>n+r.rounds,0)*100/confirmed.length)/100:null
 const max=Math.max(0,...rows.flatMap(r=>r.sizes))
 return {rows,confirmed:confirmed.length,average,max,passed:confirmed.length===10&&max<=3&&max>0&&average<=3}
}
function livePanel(){
 const x=liveSummary()
 const check=api.data()?.preflight
 const banner=check?'<div class="paper"><b>十单预检 · 12:30</b>'+check.map(x=>'<p>'+s(x.id)+'　'+s(x.ok?'已就绪':x.missing.join('、'))+'</p>').join('')+'</div>':''
 return banner+'<details class="labResult" id="liveMatches" '+(x.rows.length?'open':'')+'><summary>在线互助 · 已确认 '+x.confirmed+' / '+x.rows.length+' 单</summary><p class="sub">最近 10 单 · 仅统计本人分轮发布</p>'+
 (x.rows.length?'<p>确认平均 '+(x.average??'—')+' 轮　单轮最多 '+x.max+' 人</p>'+x.rows.map((r,i)=>'<div class="person"><span class="grow">第 '+(x.rows.length-i)+' 单　'+r.rounds+' 轮</span><small>'+(r.sizes.length?'每轮 '+r.sizes.join(' / ')+' 人':'尚未邀请')+'</small>'+tag(r.confirmed?'已确认':'未确认',r.confirmed?'':'amber')+'</div>').join(''):'')+btn('post','发起互助','link')+'</details>'
}


function lab(){
 const checked=read('runs',[]),stats=rank.stats(checked)
 const t=task||demoTasks[checked.length%10]
 const last=checked.at(-1)
 const entry=(k,l,type='text')=>'<label>'+l+'<input name="'+k+'" required maxlength="38" type="'+type+'" '+(k==='fee'?'min="0" max="50" step="1"':'')+' value="'+s(t[k])+'"></label>'
 return headingBar('分轮匹配','mine',btn('clearRuns','重置','link'))+livePanel()+
 '<div class="labScore"><p>虚构候选 · 规则测算</p><div class="between row">'+[['已测',checked.length+' / 10'],['命中',stats.accepted],['平均轮次',stats.averageRounds??'—'],['单轮最多',stats.maxAskedPerRound]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')+'</div></div>'+
 '<p class="sub">距离 35%　空闲 25%　意愿 20%　信用 20%</p>'+
 '<form id="rankForm"  class="editSlip">'+entry('food','互助需求')+entry('place','送到哪里')+'<div class="row">'+entry('time','时间','time')+entry('fee','积分','number')+'</div>'+
 (checked.length>=10?btn('clearRuns','重新测试','btn full'):'<button class="btn full">匹配第 '+(checked.length+1)+' 单</button>')+'</form>'+
 '<div class="row between">'+btn('runSamples','用 10 条样例复测','link')+btn('downloadRuns','导出脱敏记录','link')+'</div>'+
 checked.slice().reverse().map((r,i)=>'<details class="labResult" '+(!i?'open':'')+'><summary>'+s(r.task.food)+' · '+r.rounds.length+' 轮 · '+s(r.accepted||'未匹配')+'</summary><p class="sub">'+s(r.task.place)+' · '+s(r.task.time)+' · '+cost(r.task)+'</p>'+
 r.rounds.map((g,j)=>'<h3>第 '+(j+1)+' 轮</h3>'+g.map((p,idx)=>'<div class="person">'+face(p.id,42)+'<span class="grow"><b>'+s(p.name)+' · 第 '+(idx+1)+' 位 · '+p.score+' 分</b><small>'+s(p.reason.replace(/信用\s*\d+/g,'信用档位已核对'))+'</small><span class="fitSub">距离 '+p.parts[0]+'　空闲 '+p.parts[1]+'　意愿 '+p.parts[2]+'　含信用权重</span></span>'+tag(p.reply==='接单'?'符合':p.reply==='婉拒'?'未达标':'已结束',p.reply==='接单'?'':'amber')+'</div>').join('')).join('')+'</details>').join('')
}
async function runTests(items,replace=false){
 const list=replace?[]:read('runs',[])
 for(const t of items){
 if(list.length>=10)break
 if(!t.food.trim()||!t.place.trim()||Guard12.inspect(t.food+' '+t.place).stop||!Number.isInteger(t.fee)||t.fee<0||t.fee>50)throw Error('请核对需求，只用校园公共地点')
 list.push(rank.simulate(t,{blocked:api.prefs().blocked,credit:api.data().creditScores||{}}))
 }
 const saved=await api.request({op:'list',trialTasks:list.map(r=>r.task)})
 keep('runs',saved.trials||list);redraw()
}
function downloadRuns(){
 const src=read('runs',[]),out={online:liveSummary(),sample:'虚构候选规则测算，非本人接单',stats:rank.stats(src),results:src.map(r=>({task:r.task,rounds:r.rounds.map(g=>rank.redactAll(g)),accepted:r.accepted}))}
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}))
 link.download='分轮匹配测评.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2500)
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
 return headingBar('星标伙伴',read('last','home'))+list.map(p=>'<button class="person starFriend" data-sp="fav:'+p.id+'">'+face(p.id,47)+'<span class="grow"><b>'+s(p.name)+'</b><small>'+s(by(p.id).pet)+' · 信用 '+s(api.data().people.find(x=>x.id===p.id)?.credit||'—')+''+'</small></span><span class="'+(starred(p.id)?'miniStar':'soft')+'">'+ic('star')+'</span></button>').join('')
}
function modes(){
 const options=api.data().people.filter(p=>p.id!==self()&&!api.prefs().blocked.includes(p.id))
 return '<details class="alternatives" '+(mode==='auto'?'':'open')+'><summary>'+(mode==='auto'?'其他邀请方式':mode==='square'?'发布到广场':'指定伙伴')+'</summary><select id="spMode" aria-label="邀请方式">'+[['auto','豚豚分轮询问'],['square','发布到广场'],...options.map(p=>[p.id,'指定 '+p.name+(p.online?' · 在线':'')])].map(([k,n])=>'<option value="'+k+'" '+(k===(mode==='pin'?pin:mode)?'selected':'')+'>'+s(n)+'</option>').join('')+'</select></details>'
}
function meetDialog(id,editing=false){
 const data=api.data(),r=data.appointments?.find(x=>x.id===+id)
 if(id&&!r)return api.notify('邀约已更新')
 const peers=data.people.filter(p=>p.id!==self()&&p.online&&!api.prefs().blocked.includes(p.id))
 const when=new Date((r?.when||Math.ceil((Date.now()+600000)/300000)*300000)+8*3600000).toISOString().slice(0,16)
 const select=(key,label,opts,def)=>'<label>'+label+'<select id="meet_'+key+'">'+opts.map(([v,n])=>'<option value="'+s(v)+'" '+(def===v?'selected':'')+'>'+s(n)+'</option>').join('')+'</select></label>'
 const act=(op,name,c='btn')=>btn('meetAct:'+op+':'+(id||0)+':'+(r?.rev||0),name,c)
 if(!r||editing){
  if(!r&&!peers.length)return openDialog('约同学','<p>暂无在线伙伴，等同学扫码进入后再邀请吧。</p>')
  const opts=a=>a.map(x=>[x,x])
  openDialog(r?'改约':'约同学','<div class="prefsTalk meetForm">'+
    (r?'':select('peer','在线伙伴',peers.map(p=>[p.id,p.name]))+
    select('task','一起做什么',opts(['一起自习','互练英语口语','羽毛球','校园散步','一起吃饭','社团排练'])))+
    '<label>开始时间（北京时间）<input type="datetime-local" id="meet_when" required value="'+when+'"></label>'+
    '<div class="talkGrid">'+select('where','见面地点',opts(['图书馆','外语楼','体育馆','操场','一食堂','学生活动中心']),r?.where)+select('len','时长',[15,30,60,90].map(x=>[x,x+' 分钟']),r?.len||30)+'</div>'+
    act(r?'change':'new',r?'发出改约':'让豚豚去邀请','btn full')+'</div>')
  return
 }
 const k=r.me,wait=r.state==='wait',plan=r.state==='yes'
 const who=i=>i<0?'日程':i===k?own().n:r.pets[i].n+'的豚豚'
 const ready=Date.now()>=r.when
 openDialog(r.task,'<div class="meetForm"><b>'+when.replace('T',' ')+' · '+r.len+' 分钟 · '+s(r.where)+'</b>'+
 r.log.map(e=>'<div class="meetNote '+(e.by===k?'mine':'')+'"><small>'+s(who(e.by))+'</small><div>'+s(e.text)+'</div></div>').join('')+
 (wait?'<small>请在 '+new Date(r.until+28800000).toISOString().slice(11,16)+' 前确认</small><div class="row">'+(r.votes[k]?act('withdraw','撤回','light'):act('decline','婉拒','light'))+btn('meetEdit:'+id,'改约','light')+(r.votes[k]?'<b>等对方确认</b>':act('confirm','同意'))+'</div>':
 plan?'<div class="row">'+act('cancel','取消约定','light')+(ready?act('done','标记完成'):btn('meetEdit:'+id,'改约'))+'</div>':'')+'</div>')
 const dialog=$('springPop');dialog.dataset.invite=String(r.id);dialog.dataset.revision=String(r.rev);const list=dialog.querySelector('.spList');if(list)list.scrollTop=list.scrollHeight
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


let manual11=false
const bot11=()=>task?.kind==='meal'&&mode!=='square'&&!manual11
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
 if(task.kind!=='meal'||mode==='square')return ''
 const p=rules11()
 return '<div class="terms11">'+(manual11?'':ruleLink11()+'<div>最多 '+Math.min(50,task.fee+p.extra)+' 积分 · 可晚 '+p.late+' 分钟 · '+(p.move?'同楼可换门':'不换地点')+'</div>')+
 btn('manual11',manual11?'切换为豚豚协商':'改用手动协商','link')+'</div>'
}
function card11(o){
 const t=o.talk,m=self(),owner=o.owner===m,mine=t.yes.includes(m)
 const action=(choice,label,c)=>btn('vote11:'+choice+':'+t.key+':'+o.id,label,c)
 const no=action('no',owner?'撤回委托':'婉拒','link')
 const head='<div class="row between"><b>第 '+t.round+' 轮 · '+(!t.ready?'豚豚商量中':mine?'等对方主人同意':t.yes.length?'对方已同意':'等两位主人确认')+'</b>'+no+'</div>'
 if(!t.ready)return '<div class="talkCard">'+head+'</div>'
 const v=t.terms
 const item=(label,key,unit)=>'<div><small>'+label+'</small><strong>'+s(v[key])+unit+'</strong>'+(o[key]!==v[key]?'<del>'+s(o[key])+unit+'</del>':'')+'</div>'
 const again=t.round===3?(o.auto?'换一位伙伴':'结束协商'):'让豚豚再谈谈'
 return '<div class="talkCard">'+head+'<div class="quote11">'+item('跑腿费','fee',' 积分')+item(CampusTime.label(CampusTime.slot({...o,time:v.time}).date)+'送达','time',' 前')+item('交接点','place','')+'</div>'+
 '<div class="row dealBtns">'+action('again',again,'light')+(mine?'<b class="status">我已同意</b>':action('yes','同意方案','btn'))+'</div></div>'
}


function review(){
 const data=api.data(),me=by(self()),active=data.people.filter(p=>p.id!==me.id&&p.online&&!api.prefs().blocked.includes(p.id))
 const preferred=active.filter(p=>pref&&starred(p.id)&&!MealSquare.reason(data,{...task,auto:true},p.id))
 const first=mode==='pin'?by(pin):mode==='auto'&&preferred.length?by(preferred[0].id):null
 const title=mode==='auto'?'星标伙伴优先':mode==='pin'?'只问指定伙伴':'请求广场'
 const hint=mode==='pin'?'仅向'+first.name+'发送邀请':mode==='square'?'向广场展示本次互助需求':!active.length?'暂无在线伙伴。可邀请同学进入，或改发到广场。':first?'先问'+preferred.slice(0,3).map(x=>x.name).join('、')+'，没空再找其他伙伴。':'按距离、时间、意愿和信用分轮询问。'
 return headingBar('核对互助单','post',tag('虚拟积分'))+
 (read('parsed11','')?'<div class="request11"><b>我的需求</b><small>'+s(window.tuntOnline&&read('source11','')?' · AI 拆单 '+read('source11',''):'')+'</small><p>'+s(read('parsed11',''))+'</p></div>':'')+'<div class="slip">'+ticket(task)+
 '<div class="pair"><button class="toggle" data-sp="priority" '+(mode!=='auto'?'disabled':'')+'><strong class="row"><span class="miniStar">'+ic('star')+'</span>'+title+'</strong>'+(mode==='auto'?'<span role="switch" aria-checked="'+pref+'" class="switch '+(pref?'on':'')+'"></span>':'')+'</button>'+
 '<div class="pairBody"><span class="pairArt">'+avatar(me,51)+'<span class="pathDot"><i></i></span>'+(first?face(first.id,51):stampArt('map'))+'</span><div class="grow"><b>'+s(me.pet)+(first?'和'+s(first.pet):mode==='auto'?' · '+active.length+' 位在线':'')+'</b><p>'+s(hint)+'</p>'+''+'</div></div>'+modes()+'</div></div>'+
 summary11()+'<div class="authBox"><label class="auth"><input type="checkbox" id="spAuth"><span>'+(bot11()?'同意分享取送地点，双方确认后接单。先冻结 ':'同意本次分享取送地点、约定见面，并冻结 ')+'<b>'+cost(task)+'</b></span></label>'+
 btn('send',mode==='square'?'确认发布到广场':'让'+s(me.pet)+'去商量 '+ic('send'),'btn full').replace('<button','<button disabled')+'</div>'
}
function form(){
 const t=task||{kind:'meal',time:mode==='pin'?spSession.getItem('campus.inviteTime')||'':''}
 const field=(key,name,n,type='text')=>key==='pickup'&&t.kind==='meal'?'<label>食堂<select required name="pickup"><option value="" disabled '+(!t.pickup?'selected':'')+'>请选择食堂</option>'+['东区食堂','西区食堂','一食堂','二食堂','三食堂'].map(n=>'<option '+(t.pickup===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label>':'<label>'+name+'<input required name="'+key+'"  maxlength="'+n+'" type="'+type+'" '+(key==='fee'?'min="0" max="50" step="1"':'')+' value="'+s(t[key]??'')+'"></label>'
 return headingBar('填写互助单',task?'spring-review':'post')+'<form class="editSlip" id="spEdit"><label>类型<select name="kind"><option value="meal">带饭</option><option value="errand" '+(t.kind==='errand'?'selected':'')+'>快递、教材及其他物品</option></select></label>'+field('food','需要什么',80)+field('pickup','取件点或食堂',48)+field('place','公共交接地点',48)+'<div class="row">'+field('time','送达时间',5,'time')+field('fee','跑腿积分',2,'number')+'</div><button class="btn full">核对互助单</button></form>'
}
function post(){
 return headingBar('发起互助','home',btn('agent',connected?s(Spring.model||'Agent 已配置'):'Agent 未连接','link'))+
 (mode==='pin'?'<p class="sub">邀请 '+s(by(pin).name)+' · '+s(spSession.getItem('campus.inviteTime')||'')+'</p>':'')+'<div class="postArt">'+avatar(by(self()),88)+'<h2>'+s(by(self()).pet)+'在听</h2></div>'+inputCard()+
 '<div class="between row postTools">'+btn('manual','手动填写','link')+btn('stars','星标伙伴 '+go,'link')+'</div>'+
 (task?btn('draft','继续核对上次的互助单 '+go,'light full'):'')
}
function redraw(){
 const box=$('springMain')
 if(!box||!api.data())return
 const k=document.body.dataset.page
 const page=k==='home'?dashboard():k==='spring-lab'?lab():k==='spring-stars'?board():k==='spring-edit'?form():k==='spring-review'&&task?review():post()
 box.innerHTML=page
 if($('rankForm'))$('rankForm').onsubmit=e=>{e.preventDefault();try{const t=Object.fromEntries(new FormData(e.target));t.fee=Number(t.fee);runTests([t]).catch(err=>api.notify(err.message))}catch(err){api.notify(err.message)}}
 const c=$('spEdit')
 if(c)c.onsubmit=e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(c));for(const k in v)v[k]=v[k].trim();v.fee=Number(v.fee);check(v);task=v;storeTask();to('spring-review')}catch(e){api.notify(e.message)}}
 repaint()
}
Spring.page=async(box,k,p,n)=>{
 root=box;profile=p;count=n
 box.innerHTML='<div class="spring" id="springMain"><p class="sub">正在连接校园…</p></div>'
 const who=spSession.getItem('campus.invitee')
 if(who){keep('parsed11','');mode='pin';pin=who;task=null;spSession.removeItem('campus.invitee');storeTask()}
 if(k==='home'||k==='post')keep('last',k)
 const current=$('springMain')
 try{
 const [data]=await Promise.all([api.request({op:'list',wantTrials:document.body.dataset.page==='spring-lab'}),status()])
 if(data.trials)keep('runs',data.trials)
 if(!current.isConnected)return
 api.setState(data);Spring.sync(data,false);redraw()
 }catch(e){if(current.isConnected)current.innerHTML='<p>'+s(e.message)+'</p>'+btn('reload','重试')}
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
 const {building,blocked,limit}=api.prefs(),auto=mode==='auto',target=mode==='pin'?pin:''
 const payload={...task,negotiate11:bot11(),auto,building,limit,blocked,target,agree:true,stars:pref?favorites():[],dorm:api.decodeDorm(task.place),canteen:task.kind==='meal'?task.pickup:'',timeMode:'demo',...(auto?{virtualOnly:false}:{})}
 if(auto&&!api.data().people.some(p=>p.online&&p.id!==self()&&!blocked.includes(p.id)))throw Error('暂无在线伙伴，请另开伙伴席或改发广场')
 const result=await api.request({op:'publish',...payload,requestId:api.draftId(payload)})
 manual11=false;api.clearDraftId();keep('parsed11','');api.setState(result);task=null;raw=samples[0];keep('raw',raw);mode='auto';pin='';storeTask()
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
 if(o.seed||o.simulated||!events.length)return
 const last=events.at(-1)
 if(!speakTypes.includes(last.type))return
 const key=last.id
 if(latest.has(key)){if(!latest.get(key))fillSpeech(key);return}
 if(jobs.has(key))return
 
 
 const target=document.querySelector('[data-turn="'+CSS.escape(key)+'"]')
 if(!target)return
 jobs.set(key,true)
 void (async()=>{
 try{
 if(!await status()){if(window.tuntOnline)throw Error('模型未连接');return}
 target.classList.add('writing');target.querySelector('small').textContent='AI 排队或生成中…'
 const res=await fetch('/api/turn',{method:'POST',headers:{'Content-Type':'application/json',...deskHeader,'X-Meal-Seat':spSession.getItem('meal11.session.v1')},body:JSON.stringify({id:o.id,event:key}),signal:AbortSignal.timeout(99000)})
 const d=await res.json()
 if(!res.ok)throw Error(d.error||'模型连接失败')
 for(const [k,text] of Object.entries(d.turns)){latest.set(k,text);fillSpeech(k)}
 }catch(e){speechErrors.set(key,e.name==='TimeoutError'?'模型排队超时':e.message);latest.set(key,null)}
 finally{
 jobs.delete(key)
 if(latest.has(key))fillSpeech(key)
 }
 })()
}
function fillSpeech(key){
 const target=document.querySelector('[data-turn="'+CSS.escape(key)+'"]')
 if(!target)return
 target.classList.remove('writing')
 const value=latest.get(key)
 if(value){target.querySelector('.bubble').textContent=value;target.querySelector('small').textContent=(by(target.dataset.from).tone||'豚豚')+' · Agent · '+by(target.dataset.from).name}
 else {target.querySelector('small').textContent='订单事件 · '+(speechErrors.get(key)||'Agent 未回复')
 if(!target.querySelector('[data-sp=retryAgent]'))target.querySelector('.text').insertAdjacentHTML('beforeend',btn('retryAgent','重试 Agent','link'))}
}
function eventHTML(o,e){
 const peer=by(e.from),me=peer.id===self(),p=e.payload||{}
 if(e.type==='SCREEN')return '<div class="section">在线伙伴 '+p.realTotal+' 人，'+p.realFit+' 人通过预筛</div>'
 if(e.type==='ROUND')return '<div class="section">'+(p.ids?.some(starred)?'<span class="rTitle">'+ic('star','s')+'星标优先</span>':'第 '+p.round+' 轮')+' · '+s(p.ids?.map(id=>by(id).name).join('、')||'寻找伙伴')+'</div>'+(p.ranked?.length?'<details class="rankHint"><summary>为什么先问他们</summary>'+p.ranked.map(x=>'<p><b>'+s(by(x.id).name)+'</b>　'+s(x.reason)+' · 信用 '+(api.data().creditScores?.[x.id]??'—')+' 分</p>').join('')+'</details>':'')
 if(!speakTypes.includes(e.type))return '<div class="section">'+s(e.label)+'</div>'
 const value=latest.get(e.id)
 return '<div class="speech '+(me?'own':'other')+'" data-turn="'+s(e.id)+'" data-from="'+s(e.from)+'">'+face(peer.id,47)+'<div class="text"><div class="name"><b>'+s(peer.pet)+'</b><small>'+((p.tone||peer.tone)?s(p.tone||peer.tone)+' · ':'')+(value?'AI 回复 · ':window.tuntOnline?(latest.has(e.id)?'订单事件 · 未生成 · ':'订单事件 · '):'')+s(peer.name)+'</small></div><div class="bubble">'+s(value||e.label)+'</div></div></div>'
}
function deal(o,state,h){
 if(o.talk)return card11(o)
 const {btn:b,rule}=h,owner=self()===o.owner,helper=self()===o.helper
 const a=(label,act,c='btn',id='')=>b(label,act,id,c),cancel=a('撤回','cancel','light')
 const props=o.proposal,who=by(o.helper)
 if(o.dispute&&!o.dispute.resolution)return '<b>等待人工复核</b><p class="sub">积分仍在冻结 · '+s(o.dispute.reason)+'</p>'
 if(o.stage==='open'){
 if(owner)return '<div class="row between"><span class="status">'+(o.auto?'等待伙伴回应':o.target?'已发出邀请':'已发到广场')+'</span><div class="row">'+(o.more?a('换一组','expand','link'):'')+cancel+'</div></div>'
 if(o.refused.includes(self()))return '已婉拒'
 const why=rule(o)
 return (why?'<p class="sub">'+s(why)+'</p>':'')+'<div class="row dealBtns">'+a('暂时没空','pass','light')+(why?a('接单设置','pref'):a('核对接单','take','btn',o.id))+'</div>'
 }
 if(o.stage==='offered'&&owner){
 return '<div class="dealTop"><span>'+s(who.name)+'愿意帮忙</span>'+cancel+'</div><div class="dealNums">'+(props.time!==o.time?'<span>'+s(o.time)+'</span>'+ic('arrow'):'')+'<b>'+s(props.time)+'</b><small>'+s(props.place)+' · '+cost(props)+'</small></div><div class="row dealBtns">'+a('换人','reject','light')+a('再商量','counterEdit','light')+a('同意见面及积分','accept')+'</div>'
 }
 if(o.stage==='counter'&&helper)return '<div class="row dealBtns">'+a('婉拒','pass','light',o.helper)+a('回应新约定','revise')+'</div>'
 if(o.stage==='counter'||o.stage==='offered')return '<div class="between row">等待对方确认'+(owner?cancel:'')+'</div>'
 if(['accepted','delivered'].includes(o.stage)&&(owner||helper)){
 const action=helper&&o.stage==='accepted'?a('确认送达','deliver'):owner&&o.stage==='delivered'?a('签收并支付 '+cost(o),'receive'):'<b>'+(helper?'等待签收':'等待送达')+'</b>'
 return '<div class="between row dealBtns">'+btn('dispute','申请复核','link')+action+'</div>'
 }
 if(o.stage==='done'&&(owner||helper)){
 const id=owner?o.helper:o.owner
 const rating=o.ratings[self()]
 return '<div class="row between">'+btn('fav:'+id,ic('star')+(starred(id)?'已星标':'星标伙伴'),starred(id)?'link marked':'link')+'<a class="link" href="#diary/'+encodeURIComponent(o.id+'@'+self())+'">豚豚日记 '+go+'</a></div>'+
 (rating?'<p>'+s('★'.repeat(rating.stars))+' · '+(o.peerRated?'双方已评价':'待对方评价后公开')+'</p>'+(o.ratings[id]?'<p>对方 '+s('★'.repeat(o.ratings[id].stars))+' '+s(o.ratings[id].note)+'</p>':''):'<div class="row rateLine"><select id="stars11" aria-label="星级">'+[5,4,3,2,1].map(n=>'<option value="'+n+'">'+n+' 星</option>').join('')+'</select><input id="note11" maxlength="70" placeholder="写下评价">'+a('评价','rate')+'</div>')
 }
 return '<div class="row between">'+s(h.status(o))+btn('post','再发一单','link')+'</div>'
}
let expansion=null
function startExpansion(o){
 clearTimeout(expansion)
 const delay=Math.max(1200,Number(o.lastAskAt||Date.now())+60600-Date.now())
 expansion=setTimeout(async()=>{
 if(!document.querySelector('#spFeed')||current?.o.id!==o.id||current.o.rev!==o.rev||current.o.stage!=='open'||document.hidden)return
 await api.act('next',{rev:o.rev},'已扩大询问范围')
 },delay)
}
let current=null
Spring.order=(app,o,data,h)=>{
 current={o,data,h}
 const prev=$('spFeed'),oldScroll=prev?.scrollTop,offset=prev&&prev.scrollHeight-prev.scrollTop-prev.clientHeight
 clearTimeout(expansion)
 const events=o.events.filter(e=>e.label&&![ 'ASK','ELIGIBLE','PASS','SUGGEST','PUBLISH','AUTHORIZE','RATED'].includes(e.type))
 const modelEvents=events.filter(e=>speakTypes.includes(e.type))
 const room=h.status(o)
 const prevRound=events.findLastIndex(e=>e.type==='ROUND')
 const screen=prevRound>0?[...events.filter(e=>e.type==='SCREEN'),...events.slice(prevRound)]:events
 const previous=prevRound>0?events.slice(0,prevRound).filter(e=>e.type!=='SCREEN'):[]
 const rejected=previous.filter(e=>e.type==='DECLINE').map(e=>by(e.from).name)
 const back=previous.length?'<button data-sp="detail" class="trail row between"><span class="rTitle">'+ic('star','s')+s(rejected.length?rejected.join('、')+' 已婉拒':'前一轮')+' · 已转问其他伙伴</span><span>前轮记录 '+go+'</span></button>':''
 
 app.innerHTML='<div class="spring chat">'+headingBar('豚豚协商室','leave',btn('detail',ic('time','s')+' 询问记录','link'))+mini(taskData(o))+
 back+'<section class="thread" id="spFeed" aria-live="polite">'+(screen.map(e=>eventHTML(o,e)).join('')||'<div class="emptyTalk">'+face(o.owner,76)+'<h2>'+s(o.ownerName)+'的互助单</h2><p>'+s(room)+'</p></div>')+'</section><div class="footchat">'+deal(o,data,h)+'</div></div>'
 const feed=$('spFeed')
 feed.scrollTop=feed.scrollHeight-(h.top||!prev||offset<30?0:offset)
 if(!h.top&&prev&&offset>30)feed.scrollTop=oldScroll
 if(o.auto&&o.owner===self()&&o.stage==='open'&&o.more)startExpansion(o)
 
 repaint()
 if(o.owner===self()||o.helper===self()||o.invited.includes(self())||o.target===self()){
   if(o.bot11&&o.talk)modelEvents.slice(-4).forEach(e=>agentSpeech(o,[e]))
   else agentSpeech(o,modelEvents)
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
 const {o,h}=current
 const rounds=o.events.filter(e=>e.type==='ROUND')
 const rows=rounds.map(e=>'<h3>'+s(e.label)+'</h3>'+(e.payload.ranked||[]).map(p=>{
 const person=by(p.id)
 return '<div class="person">'+face(p.id,38)+'<div><b>'+s(person.name)+'</b><small>信用 '+s(api.data().people.find(x=>x.id===p.id)?.credit||'—')+' · '+s(p.reason||'接单时段、地点与价格合适')+'</small></div></div>'
 }).join('')).join('')
 openDialog('询问记录',ticket(taskData(o),false)+rows+'<div class="orderLog">'+o.events.filter(e=>e.label).map(e=>'<p>'+s(e.label)+(latest.get(e.id)?'<br><b>Agent</b> '+s(latest.get(e.id)):'')+'</p>').join('')+'</div>'+btn('export','导出协议 JSON','btn full'))
}
function agentPanel(){
 openDialog('网页 Agent','<section class="agentInfo"><p>'+(connected?s(Spring.model||'已配置')+' · 可检测连接':'尚未配置 Agent')+'</p><p class="sub">'+(connected?'使用虚拟内容检测服务':'在电脑上打开「配置Agent」，完成后重新检测。')+'</p><output id="spPing"></output>'+btn('ping','检测连接','btn full')+'</section>')
}
Spring.diary=(el,r)=>{
 const target=document.createElement('div');target.className='agentNote'
 const key=(window.tuntOnline?'ai.story.':'story.')+r.id+'.'+r.pet.i
 const prev=read(key,'')||window.journalCache?.[r.id]?.text||''
 target.innerHTML='<b>'+s(r.pet.n)+(window.tuntOnline?'的 AI 回顾':'的回顾')+'</b><p>'+s(prev)+'</p><button type="button" class="bare">'+(prev?'重新整理':'用 Agent 整理')+'</button>'
 const b=target.querySelector('button')
 b.onclick=async()=>{
 b.disabled=true;b.textContent='整理中…'
 try{
 const d=await agent({kind:'diary',journalId:r.id,tone:tones[r.pet.i],role:r.actor||'owner',task:{food:r.title,pickup:'',place:r.place,time:r.time,fee:r.fee,kind:r.kind},events:r.log.map(x=>x.text).filter(x=>x&&!/评级|信用|星级|评价|评语/.test(x)).slice(-24)})
 keep(key,d.text);target.querySelector('p').textContent=d.text;b.textContent='重新整理'
 }catch(e){b.textContent='重新整理';target.querySelector('p').textContent='AI 整理失败，请重试';api.notify(e.message)}finally{b.disabled=false}
 }
 el.querySelector('.story')?.before(target)
 if(window.tuntOnline&&!prev&&!r.simulated&&target.isConnected&&!read('attempt.'+key,false)){keep('attempt.'+key,true);b.click()}
}
Spring.mine=box=>{
 const group=box.querySelector('.group')
 group?.insertAdjacentHTML('afterend','<label class="appearanceRow">外观模式<select data-mode aria-label="外观模式"><option value="auto">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label>')
 window.mountRemember?.(group)
 window.paintAppearance?.()
 group?.insertAdjacentHTML('beforeend','<a class="entry" href="#week">我的课表</a><a class="entry" href="#spring-stars">星标伙伴</a><a class="entry" href="#prefs">接单偏好</a><a class="entry" href="#spring-lab">分轮匹配测评</a><button class="entry" data-sp="agent">网页 Agent</button><a class="entry" href="/desk.html" target="_blank" rel="noopener">多人体验</a>')
 const art=['duo','book','book','shield','wallet','medal','book','star','rice','map','logo','duo']
 group?.querySelectorAll('.entry').forEach((a,i)=>a.insertAdjacentHTML('afterbegin','<span class="spring">'+(i===0||i===11?avatar({skin:i===11?2:1},29):i===7?'<span class="miniStar">'+ic('star')+'</span>':stampArt(art[i]))+'</span>'))
 const head=box.querySelector('.headerPet')
 if(head)head.insertAdjacentHTML('afterend','<p id="whoami"></p>')
 api.request({op:'list'}).then(data=>{if($('whoami'))$('whoami').textContent=data.people.find(x=>x.id===data.me)?.name+' · '+data.balance+' 积分'}).catch(()=>{})
}
Spring.sync=(d,changed)=>{
 const dialog=$('springPop')
 if(dialog?.open&&dialog.dataset.invite){
  const row=d.appointments?.find(r=>r.id===Number(dialog.dataset.invite))
  if(row&&row.rev!==Number(dialog.dataset.revision))meetDialog(dialog.dataset.invite)
 }
 if(!spLocal.getItem('tunt.profile')){
   const i=Number(d.me.slice(1))%21
   spLocal.setItem('tunt.profile',JSON.stringify({n:names[i],s:skins[i],i:[1,0,2,3,4,5][i%6]}))
 }
 const person=d.people.find(x=>x.id===d.me)
 if(window!==top&&person)parent.postMessage({type:'room-seat',name:person.name,pet:own().n,events:document.querySelector('[href="#inbox"]')?.dataset.notice||''},location.origin)
 if(!changed||$('springPop')?.open)return
 if($('springMain')&&document.body.dataset.page==='home'&&!document.activeElement.matches('textarea,input,select'))redraw()
 if($('spAuth')&&!$('spAuth').checked&&!document.querySelector('.alternatives[open]'))redraw()
}
Spring.choose=async data=>{
 if(!await status()){agentPanel();throw Error('Agent 未连接，未替你挑单')}
 return agent(data)
}
Spring.bind=a=>{api=a;status()}
Spring.partners={by,starred,toggle,own,connected:()=>connected}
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
 if(e.target.id==='spMode'){const k=e.target.value;mode=k.startsWith('D')?'pin':k;pin=mode==='pin'?k:'';storeTask();redraw()}
})
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-sp]');if(!b||busy)return
 const [k,id]=b.dataset.sp.split(':'),base=location.hash
 if(k==='meetNew'){meetDialog();return}
 if(k==='meetEdit'||k==='meetView'){meetDialog(id,k==='meetEdit');return}
 if(k==='meetAct'){await meetAct(b);return}
 if(k==='talkPrefs'){prefs11();return}
 if(k==='manual11'){manual11=!manual11;redraw();return}
 if(k==='save11'){try{await save11()}catch(err){api.notify(err.message)}return}
 if(k==='vote11'){
   const [,choice,key,order]=b.dataset.sp.split(':')
   if(current?.o.id!==order||current.o.talk?.key!==Number(key)){api.notify('方案已更新');return}
   await api.act('talkVote',{id:order,key:Number(key),choice,agree:choice==='yes'},choice==='yes'?'已确认本轮方案':choice==='again'?'正在重新匹配':'已结束本轮')
   return
 }
 if(k==='retryAgent'){const key=b.closest('[data-turn]').dataset.turn;latest.delete(key);speechErrors.delete(key);agentSpeech(current.o,current.o.events.filter(e=>e.id===key));return}
 if(k==='pet'){ $('greet').textContent='今天也一起加油呀！';return }
 if(k==='sample'){raw=samples[+id];keep('raw',raw);redraw();return}
 if(k==='close'){$('springPop')?.close();if(document.body.classList.contains('roomPage'))api.show();return}
 if(k==='detail')return detail()
 if(k==='export'){$('springPop')?.close();return current.h.export11(current.o)}
 if(k==='leave'){location.hash='inbox';if(base==='#inbox')window.openOrders('inbox');return}
 if(k==='fav'){toggle(id);redo();return}
 if(k==='stars'){to('spring-stars');return}
 if(k==='priority'){pref=!pref;storeTask();redraw();return}
 if(k==='edit'||k==='manual'){if(k==='manual')keep('parsed11','');to('spring-edit');return}
 if(k==='draft'){to('spring-review');return}
 if(k==='reload'){location.reload();return}
 if(k==='agent'){await status();return agentPanel()}
 if(k==='clearRuns'){await runTests([],true);return}
 if(k==='runSamples')return await runTests(demoTasks,true)
 if(k==='downloadRuns')return downloadRuns()
 if(k==='timeout')return timeoutLab()
 if(k==='dispute')return openDialog('申请人工复核','<label>情况说明<textarea maxlength="80" id="spReason" placeholder="请勿填写个人信息"></textarea></label>'+btn('file','提交复核','btn full'))
 if(['people','diary','square','home','post','mine'].includes(k)){to(k);return}
 busy=true;b.disabled=true
 try{
 if(k==='parse11'){
   const text=raw.trim()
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
 keep('parsed11',raw);keep('source11',d.model?d.model+' · '+d.ref:'');task=d.task;storeTask()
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

