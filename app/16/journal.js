// 16 号使用总项目的身份、订单和数据库。这里只保留当前标签页的聊天草稿。
;(function(){
'use strict'
const q=id=>document.getElementById(id)
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const tones=['元气','温柔','理性','幽默','傲娇','松弛']
const areas=['主校区','东校区','西校区','南校区','北校区']
const places=['图书馆','外语楼','体育馆','操场','一食堂','学生活动中心','教学楼','校园超市','南门广场','湖边茶室']
const tasks=['一起自习','互练英语口语','一起复习功课','练习答辩','羽毛球','校园散步','一起慢跑','打篮球','一起吃饭','逛校园集市','去买水果','社团排练','玩桌游','拍校园照片','交换闲书','志愿服务','画速写']
const date=t=>new Date(+t+28800000).toISOString().slice(0,16)
const stamp=t=>t?date(t).replace('T',' ').slice(5):''
const select=(id,label,items,current)=>'<label>'+label+'<select id="'+id+'">'+items.map(it=>{const [v,t]=Array.isArray(it)?it:[it,it];return '<option value="'+esc(v)+'" '+(v===current?'selected':'')+'>'+esc(t)+'</option>'}).join('')+'</select></label>'
const button=(key,label,cl='')=>'<button type="button" class="d16button '+cl+'" data-d16="'+key+'">'+label+'</button>'
let api,chat=[],draft='',lastId='',timer,scheduledFor=''
function sync(s){
 if(lastId!==s.me){lastId=s.me;chat=[];draft='';scheduledFor=''}
 if(s.meetPrefs)api.prefs=s.meetPrefs
}
// 订单的约定时间是发布当天的校园时间，邀约则保存完整时间戳。
function agenda(s,now=Date.now()){
 const today=date(now).slice(0,10),tomorrow=date(now+86400000).slice(0,10)
 const items=[]
 for(const r of s.appointments||[]){
  if(r.state!=='yes'||!r.pets[1-r.me])continue
  items.push({meet:r.id,when:r.when,title:r.task,place:r.where,peer:r.pets[1-r.me].n,role:'邀约',sim:r.incoming,
   status:now>=r.when?'待完成':'已约好'})
 }
 for(const o of s.orders||[]){
  const own=o.owner===s.me
  if(!o.helper||!['accepted','delivered'].includes(o.stage)||!own&&(o.helper!==s.me||o.simulated))continue
  const when=Date.parse(date(o.created).slice(0,10)+'T'+o.time+':00+08:00')
  items.push({order:o.id,when,title:o.food,place:o.place,peer:own?o.helperName:o.ownerName,role:own?'我发的':'我接的',sim:o.seed||o.student||o.simulated,
   status:o.dispute?'复核中':o.stage==='delivered'?(own?'待签收':'等签收'):(own?'等送达':'待送达')})
 }
 const rows=items.sort((a,b)=>a.when-b.when).map(item=>{
  const t=Number.isFinite(item.when)?date(item.when):'',d=t.slice(0,10)
  const day=d===today?'今天':d===tomorrow?'明天':d.slice(5).replace('-','/')
  const tag=item.order?'a':'button',action=item.order?'href="#order-'+encodeURIComponent(item.order)+'"':'type="button" data-sp="meetView:'+esc(item.meet)+'"'
  return '<'+tag+' class="agendaItem" '+action+'><span class="agendaWhen">'+day+'<time>'+(t.slice(11)||'待定')+'</time></span>'+
   '<span class="agendaBody"><b>'+esc(item.title)+'</b><small>'+esc([item.role,item.peer,item.place,item.sim?'模拟':''].filter(Boolean).join(' · '))+'</small></span>'+
   '<span class="agendaState">'+item.status+'</span></'+tag+'>'
 }).join('')
 const icon='<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4m10-4v4M3 10h18m-13 5 3 2 5-4"/></svg>'
 return '<section class="agenda16" aria-label="日程"><div class="agendaHead">'+icon+'<b>日程</b><small>'+items.length+' 项待完成</small></div>'+
  (rows||'<p>暂无待完成的日程</p>')+'</section>'
}
function pending(rows=[]){
 const waiting=rows.filter(r=>r.state==='wait'&&r.pets[1-r.me])
 if(!waiting.length)return ''
 return '<section class="mail12"><h3>校园邀约</h3>'+waiting.map(r=>'<article><b>'+esc(r.task)+' · '+esc(r.pets[1-r.me].n)+(r.incoming?' · 模拟':'')+'</b><div class="flex"><small>'+stamp(r.when)+' · '+esc(r.where)+'</small><button data-sp="meetView:'+esc(r.id)+'">'+(r.votes[r.me]?'等对方确认':'去确认')+'</button></div></article>').join('')+'</section>'
}
function replay(r){
 const other=r.buddy||{s:(r.pet.s+1)%9,vector:r.pet.vector}
 const lines=r.log.filter(e=>e.text&&!e.private)
 return '<section class="d16replay"><div class="d16row"><a href="#diary/'+encodeURIComponent(r.id)+'">‹ 回到日记</a><b>'+esc(r.title)+'</b></div><div class="d16thread">'+lines.map(e=>{
 const t=esc(stamp(e.at))
 if(e.system)return '<div class="d16system"><time>'+t+'</time> '+esc(e.text)+'</div>'
 return '<div class="d16line '+(e.mine?'self':'')+'">'+portrait(e.mine?r.pet:other)+'<div><small>'+esc(e.name)+' · '+t+(e.agent?' · AI 原话':'')+'</small><p>'+esc(e.text)+'</p></div></div>'
 }).join('')+'</div></section>'
}
function panel(title,html){
 api.dialog(title,'<div class="d16panel">'+html+'<output id="d16status" role="status"></output></div>')
}
function feedback(m){if(q('d16status'))q('d16status').textContent=m;else api.notify(m)}
function setting(){
 const p=api.prefs||{},d=p.daily||{}
 panel('邀约设置','<label class="d16opt"><input id="d16on" type="checkbox" '+(p.on?'checked':'')+'>接收同校区同行邀约</label>'+select('d16area','校区',areas,p.area)+select('d16like','兴趣',['不限','学习','运动','生活','社交','其他'],p.interest)+'<label>偏好时间<input type="time" id="d16time" value="'+esc(p.at)+'"></label><label>每日邀约上限<input type="number" min="0" max="99" id="d16limit" placeholder="不限" value="'+(d.limit??'')+'"></label><label class="d16opt"><input id="d16npc" type="checkbox" '+(p.off?'':'checked')+'>接收虚拟同学邀约 · 每天最多一条</label>'+button('save','保存','main'))
}
function form(peers,when){
 const first=peers.length?'direct':'share'
 const routes=[['direct','指定同学'],['match','匹配同行'],['share','分享给朋友']]
 panel('约同学','<div class="meetForm"><div class="d16draft"><input id="d16draft" aria-label="一句话邀约" maxlength="110" placeholder="明天下午三点去图书馆自习">'+button('parse','填入')+'</div>'+
 select('d16route','邀请方式',routes,first)+'<div id="d16direct">'+select('meet_peer','邀请谁',peers.length?peers.map(p=>[p.id,p.name]):[['','暂无同学在线']])+'</div><div id="d16match">'+select('d16region','同校区',areas,api.prefs?.area)+'</div><div class="d16grid">'+select('meet_task','一起做什么',tasks)+select('meet_where','地点',places)+'</div><label>开始时间（北京时间）<input type="datetime-local" id="meet_when" required value="'+when+'"></label>'+select('meet_len','时长',[15,30,60,90].map(n=>[n,n+' 分钟']),30)+button('send','确认并邀请','main')+'</div>')
 const route=q('d16route')
 route.onchange=()=>{
  q('d16direct').hidden=route.value!=='direct';q('d16match').hidden=route.value!=='match'
  document.querySelector('[data-d16="send"]').textContent={direct:'确认并邀请',share:'生成邀约码',match:'匹配并邀请'}[route.value]
 }
 route.onchange()
}
function parse(){
 const s=q('d16draft').value.trim()
 if(!s||/自己记|提醒我|记一下/.test(s))return feedback('请填写想和同学一起做的事')
 const types=[[/自习|看书/,'一起自习'],[/口语/,'互练英语口语'],[/复习/,'一起复习功课'],[/羽毛球/,'羽毛球'],[/散步/,'校园散步'],[/夜跑|跑步/,'一起慢跑'],[/吃饭|午饭|晚饭/,'一起吃饭'],[/篮球/,'打篮球'],[/拍照/,'拍校园照片']]
 const task=tasks.find(t=>s.includes(t))||types.find(([re])=>re.test(s))?.[1]
 const place=places.find(t=>s.includes(t))
 const minutes=s.match(/(15|30|60|90)\s*分钟/)
 const t=s.replace(/十二/g,'12').replace(/十一/g,'11').replace(/十/g,'10').replace(/[一二两三四五六七八九]/g,c=>'01223456789'['零一二两三四五六七八九'.indexOf(c)]).match(/(\d{1,2})\s*[:：点时](半|\d{1,2})?/)
 if(task)q('meet_task').value=task
 if(place)q('meet_where').value=place
 if(minutes||/一小时/.test(s))q('meet_len').value=minutes?.[1]||'60'
 if(t){
  let h=+t[1],m=t[2]==='半'?30:+t[2]||0
  if(/下午|晚上|傍晚/.test(s)&&h<12)h+=12
  if(h>23||m>59)return feedback('请核对时间')
  const today=Date.now(),day=/后天/.test(s)?2:/明天|明晚/.test(s)?1:0
  q('meet_when').value=date(today+day*86400000).slice(0,10)+'T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')
 }
 feedback(task?'请核对安排后再发送':'请选择活动并核对时间')
}
function talk(){
 panel('和'+api.pet().n+'聊一聊','<div id="d16chat"></div><div class="d16draft"><input aria-label="聊天内容" maxlength="110" id="d16text" placeholder="说点什么…" value="'+esc(draft)+'">'+button('say','发送','main')+'</div>')
 q('d16text').oninput=e=>draft=e.target.value
 q('d16text').onkeydown=e=>{if(!e.isComposing&&e.key==='Enter')document.querySelector('[data-d16="say"]')?.click()}
 renderTalk()
}
function renderTalk(){
 const el=q('d16chat');if(!el)return
 const pet=api.pet()
 el.innerHTML=chat.length?chat.map((t,i)=>'<p class="'+(i%2?'':'self')+'">'+esc(t)+'</p>').join(''):'<div class="d16row">'+portrait(pet)+'<b>'+esc(pet.n)+'在听</b></div>'
 el.scrollTop=el.scrollHeight
}
async function post(item){
 const data=await api.request({op:'list',appointment:item})
 api.setState(data);window.captureJournal(data)
 return data
}
function schedule(){
 if(!api||scheduledFor===lastId||!lastId||api.prefs?.off||api.prefs?.daily?.full)return
 const id=lastId
 scheduledFor=id;clearTimeout(timer)
 timer=setTimeout(async()=>{
  if(document.hidden||location.hash!=='#diary'||lastId!==id||q('springPop')||api.prefs?.off){scheduledFor='';return}
  try{await post({op:'campus'})}catch{scheduledFor=''}
 },16000)
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-d16]');if(!b||!api||b.disabled)return
 const op=b.dataset.d16
 if(op==='invites'){
  b.disabled=true
  try{api.setState(await api.request({op:'list'}))}
  catch(err){return api.notify(err.message||'请稍后再试')}
  finally{b.disabled=false}
  if(!b.isConnected)return
  return panel('校园邀约','<div class="d16grid">'+button('chat','聊一聊')+button('receive','领取邀约')+'<button class="d16button main" data-sp="meetNew">约同学</button>'+button('settings','邀约设置')+'</div>')
 }
 if(op==='settings')return setting()
 if(op==='chat')return talk()
 if(op==='parse')return parse()
 if(op==='receive')return panel('领取邀约','<label>朋友发来的邀约码<input maxlength="60" id="d16ticket" autocomplete="off"></label>'+button('claim','领取并核对','main'))
 b.disabled=true
 const dlg=q('springPop')
 try{
  if(op==='say'){
   const text=draft.trim();if(!text)return
   const input=q('d16text');input.disabled=true;feedback('小豚正在想…')
   try{
    const answer=await api.agent({kind:'companion',tone:tones[api.pet().i],text,history:chat.slice(-4)})
    if(dlg!==q('springPop'))return
    chat.push(text,answer.text);chat=chat.slice(-16);draft='';input.value='';renderTalk();feedback('')
   }finally{input.disabled=false}
  }else if(op==='save'){
   const limit=q('d16limit').value
   await post({op:'prefs',on:q('d16on').checked,off:!q('d16npc').checked,limit:limit===''?null:+limit,area:q('d16area').value,interest:q('d16like').value,at:q('d16time').value})
   dlg.close();scheduledFor='';schedule();api.notify('已保存邀约设置')
  }else if(op==='copy'){
   const input=q('d16out');input.select()
   try{await navigator.clipboard.writeText(input.value);feedback('已复制邀约码')}catch{feedback('已选中，请复制邀约码')}
  }else if(op==='claim'||op==='send'){
   const claim=op==='claim',route=claim?'':q('d16route').value
   if(!claim&&!q('meet_when').reportValidity())return
   const item=claim?{op:'claimLink',ticket:q('d16ticket').value.trim()}:{op:route==='share'?'makeLink':'new',match:route==='match',area:q('d16region').value,peer:q('meet_peer').value,task:q('meet_task').value,where:q('meet_where').value,when:Date.parse(q('meet_when').value+':00+08:00'),len:+q('meet_len').value}
   const data=await post(item)
   if(dlg!==q('springPop'))return
   if(data.invitationCode){
    panel('分享给朋友','<b>'+esc(item.task)+' · '+stamp(item.when)+'</b><p>朋友进入同一场，在「我的 → 校园邀约」点「领取邀约」。15 分钟内有效。</p><input id="d16out" readonly value="'+esc(data.invitationCode)+'">'+button('copy','复制邀约码','main'))
   }else{dlg.close();api.meet(String(data.appointments[0].id))}
  }
 }catch(err){if(dlg===q('springPop'))feedback(err.message||'稍后再试')}
 finally{b.disabled=false}
})
window.Diary16={bind:a=>{api=a},sync,agenda,pending,replay,form,schedule}
})()

