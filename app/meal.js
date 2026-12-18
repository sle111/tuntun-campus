const $=id=>document.getElementById(id),esc=x=>String(x??'').replace(/[<>&"']/g,c=>'&#'+c.charCodeAt(0)+';')
const token=Campus.seat?.token||''
let s,hold=false,timer
const btn=(text,op,primary=true)=>'<button class="full '+(primary?'hot':'')+'" data-op="'+op+'">'+text+'</button>'
const details=t=>'<div class="sum"><b>'+esc(t.food)+'</b><br>'+esc(t.place)+'　'+esc(t.time)+' 前　'+esc(t.fee)+' 积分</div>'
const fields=(t,lock=false)=>'<div class="grid">'+['food','place','time','fee'].map((key,i)=>'<label>'+['餐品','交接地点','送达期限','虚拟积分'][i]+'<input id="'+key+'" type="'+['text','text','time','number'][i]+'" value="'+esc(t[key])+'" maxlength="'+[80,50,5,2][i]+'" '+(lock&&!i?'readonly':'')+'></label>').join('')+'</div>'
const person=r=>'<div class="slot"><b>'+r.name+'</b>　'+r.style+'型 · '+r.building+' 号楼<br><small>'+r.start+':00 – '+r.end+':00　'+r.min+' 积分起</small></div>'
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
  if(k===0)return '<div class="flex intro"><h2>今天想吃点什么？</h2><button class="bare" data-op="people">我的伙伴</button></div><div class="write"><textarea aria-label="委托" id="line" rows="2" maxlength="220">'+esc(s.example)+'</textarea><div class="flex" id="mealAct"><button class="hot" data-op="parse">整理任务卡 ↗</button></div></div><div class="snacks">'+['热干面','鸡腿饭','水果沙拉','鲜豆浆'].map(food=>'<button data-dish="'+food+'">'+food+'</button>').join('')+'</div>'
  if(k===1)return '<h2>核对任务卡</h2>'+fields(task)+btn('同意见面、共享交接点并冻结积分','ask')
  if(k===2)return details(task)+'<h2>第 '+(s.round+1)+' 轮候选</h2>'+s.members.map((r,i)=>'<div><small>伙伴 '+(i?'B':'A')+(s.refused.includes(r.id)?' · 已婉拒':' · 待回复')+'</small>'+person(r)+'<small>'+esc(s.rank.find(x=>x.id===r.id)?.reason)+'</small></div>').join('')+(s.more?btn('换一组','next',false):'')+btn('修改委托','edit',false)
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
 if(slot)slot.textContent=s.role?who+' · 接单':'豚豚带饭'
 $('app').innerHTML='<div class="box stack">'+form()+'</div>'+(s.events.length?'<div class="box"><div class="flex"><b>协商记录</b><button class="tiny" data-op="log">消息 '+s.events.length+'</button></div>'+s.events.filter(e=>e.label).reverse().map(e=>'<div class="bubble"><small>'+new Date(e.at).toTimeString().slice(0,5)+'</small><span>'+esc(e.label)+'</span></div>').join('')+'</div>':'')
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
  if(['offer','ask'].includes(action))data.card={food:$('food').value,place:$('place').value,time:$('time').value,fee:$('fee').valueAsNumber}
  if(action==='rate'){data.stars=+$('stars').value;data.note=$('note').value}
  if(!s||action)await window.syncOwner()
  const r=await fetch(action?'/api/act':'/api/state',{method:action?'POST':'GET',headers:{'X-Role':token,'Content-Type':'application/json'},body:action?JSON.stringify(data):undefined,signal:AbortSignal.timeout(5500)})
  if(r.status===401){sessionStorage.removeItem('tunt.seat');location.replace('/room');return}
  const x=await r.json()
  if(!r.ok)throw Error(x.error||'请重新扫码')
  $('link').textContent='已连接'
  if(x.rev!==s?.rev||x.id!==s?.id){
   const keep=s?.stage===x.stage&&s.id===x.id&&s.me?.id===x.me?.id?[...document.querySelectorAll('#app input,#app select')].map(e=>[e.id,e.value]):[]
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
 if(a==='panel')return $('app').scrollIntoView({block:'start'})
 if(a==='close')return $('dlg').close()
 if(a==='download'){
  const el=document.createElement('a');el.download=s.id+'.json';el.href=URL.createObjectURL(new Blob([JSON.stringify(s.events,null,2)],{type:'application/json'}));el.click();setTimeout(()=>URL.revokeObjectURL(el.href),8000);return
 }
 if(['people','log'].includes(a)){
  $('dlg').innerHTML='<div class="flex"><b>'+(a==='people'?'伙伴名册':'协议记录')+'</b><button data-op="close">关闭</button></div>'+(a==='people'?s.roster.map(person).join(''):btn('下载 JSON','download')+'<pre>'+esc(JSON.stringify(s.events,null,2))+'</pre>')
  $('dlg').showModal();return
 }
 sync(a)
}
addEventListener('storage',e=>{if(['tunt.privacy','tunt.credit'].includes(e.key))window.syncOwner().catch(()=>{})});sync();setInterval(()=>sync(),1000)

