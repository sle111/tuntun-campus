const $=id=>document.getElementById(id),safe=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const star=n=>'★'.repeat(n)+'☆'.repeat(5-n)
const stamp=n=>new Date(n).toLocaleString('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
const display=o=>o.external?'联动 · '+safe(o.id.slice(4,15)):o.id
const tag=(s,w='')=>'<span class="tag '+w+'">'+s+'</span>'
const btn=(act,name,id='',cl='light')=>'<button data-act="'+act+'" data-id="'+safe(id)+'" class="'+cl+'">'+name+'</button>'
const labels=['待互评','互助明细','异常复核','计分规则']
const policy=[['同伴互刷','同向同伴 · 7 天 ≥ 4 次'],['短时密评','同一评价人 · 10 分钟 ≥ 4 次'],['复制好评','同一评价人 · 相同五星评语 ≥ 6 字 · 24 小时 ≥ 3 次']]
let person='D00',tab=0,flag=-1,limit=12,filter='全部订单',q='',chosen=0,editing=null,local=getJSON('tunt.local14',{}),model=compute(local)
const matches=o=>[o.to,o.from].includes(person)
const openOrders=()=>model.records.filter(o=>o.complete&&o.scores.length<2)
const anomalies=()=>model.events.filter(e=>e.open&&e.reasons.length)
const idToOrder=id=>model.records.find(o=>o.id===id)
const counterpart=o=>o.from===person?o.to:o.from
let timer
function toast(line){clearTimeout(timer);$('notice').textContent=line;timer=setTimeout(()=>$('notice').textContent='',2800)}
function modal(title,body){$('inner').innerHTML='<div class="row"><h2>'+title+'</h2>'+btn('close','关闭')+'</div>'+body;if(!$('modal').open)$('modal').showModal()}
function calc(t){return '<div class="rule"><b>信用分 = 60 × 履约率 + 8 × 有效平均星级</b><br>60 × '+t.good+' / '+(t.good+t.bad)+' + 8 × '+(t.count?t.sum+' / '+t.count:'3')+' ≈ <b>'+t.score+' 分</b></div>'}
function syncCreditNav(){
 document.querySelectorAll('#nav button[data-act="tab"]').forEach(el=>{el.classList.toggle('active',Number(el.dataset.id)===tab)})
}
document.addEventListener('DOMContentLoaded',syncCreditNav)
function render(){
 const t=model.stats[person],pending=openOrders(),risks=anomalies()
 $('overview').innerHTML=`<div class="scoreCard block">
 <div class="row"><select aria-label="选择虚拟身份" id="person">${ids.map(id=>'<option value="'+id+'" '+(id===person?'selected':'')+'>'+users[id]+' · '+id+'</option>').join('')}</select>${btn('mine','查明细','', 'bare')}</div>
 <div class="marks"><button type="button" data-act="calc" class="credit"><small>我的信用分 ↗</small><strong>${t.score}</strong></button><div><small>履约率</small><strong>${+(100*t.rate).toFixed(1)}%</strong></div><div><small>有效星级</small><strong>${t.avg.toFixed(2)}</strong></div></div>
 <div class="totals">履约 ${t.good}　违约 ${t.bad}　有效评价 ${t.count}</div></div>`
 $('person').onchange=e=>{person=e.target.value;render()}
 syncCreditNav()
 $('foot').textContent=''+seedRows.length+' 笔模拟订单　/　'+(model.records.length-seedRows.length)+' 笔联动订单'
 if(!tab){
 $('page').innerHTML='<div class="row titles"><h2>待互评</h2><small>'+pending.length+' 笔</small></div><div class="tiles">'+pending.map(o=>{
 const left=[o.from,o.to].filter(id=>!o.scores.some(s=>s.from===id))
 const writer=left.includes(person)?person:left[0]
 return '<article class="block"><div class="row"><small>'+display(o)+'</small>'+tag(left.length===2?'双方待评':'已评 1 / 2',left.length===2?'grey':'')+'</div><div class="mates"><span class="initial">'+users[o.to][0]+'</span><div><h3>'+o.item+'</h3><div class="sub">'+users[o.from]+'　→　'+users[o.to]+'</div></div>'+(o.external?btn('detail','带饭端互评',o.id):btn('rate',users[writer]+'评价 ↗',o.id,'hot'))+'</div></article>'
 }).join('')+'</div>'+(!pending.length?'<div class="block empty">互评完成　'+btn('mine','查看明细')+'</div>':'')
 }else if(tab===1){
 const options=['全部订单','我的互助','已互评','待互评','违约','联动订单']
 $('page').innerHTML='<div class="row titles"><h2>订单流水</h2><div class="filters"><select id="filter" aria-label="订单筛选">'+options.map(v=>'<option '+(filter===v?'selected':'')+'>'+v+'</option>').join('')+'</select><input id="search" type="search" placeholder="姓名、编号、任务" aria-label="搜索订单" value="'+safe(q)+'"></div></div><div id="rows"></div>'
 $('filter').onchange=e=>{filter=e.target.value;limit=12;rows()}
 $('search').oninput=e=>{q=e.target.value.trim();limit=12;rows()}
 rows()
 }else if(tab===2){
 $('page').innerHTML='<div class="row titles"><h2>异常复核</h2>'+btn('clear','全部 '+risks.length)+'</div><div class="signals">'+issues.map((v,i)=>btn('flag',v+'<b>'+risks.filter(e=>e.reasons.includes(v)).length+'</b>',i,flag===i?'selected':'')).join('')+'</div><div class="list block">'+risks.filter(e=>flag===-1||e.reasons.includes(issues[flag])).map(e=>'<div class="entry"><div><b>'+users[e.from]+' → '+users[e.to]+'　'+e.stars+' 星</b><small>'+display(idToOrder(e.id))+'</small></div><div class="tags">'+e.reasons.map(v=>tag(v,'warn')).join('')+'</div><small class="when">'+stamp(e.at)+'</small>'+btn('detail','查原因',e.id)+'</div>').join('')+'</div>'
 }else $('page').innerHTML='<div class="row titles"><h2>公开计分规则</h2></div><div class="block rules">'+calc(t)+'<div><h3>履约率</h3><p>完成数 ÷（完成数 + 违约数）</p></div><div><h3>有效平均星级</h3><p>有效星级合计 ÷ 有效评价数　·　默认 3 星</p></div>'+policy.map(([a,b])=>'<div><h3>'+a+'</h3><p>'+b+'</p></div>').join('')+'</div>' 
}
function rows(){
 const items=model.records.filter(o=>({'全部订单':true,'我的互助':matches(o),'已互评':o.scores.length===2,'待互评':o.complete&&o.scores.length<2,'违约':!o.complete,'联动订单':o.external})[filter]&&[o.id,users[o.from],users[o.to],o.from,o.to,o.item].join(' ').toLowerCase().includes(q.toLowerCase()))
 $('rows').innerHTML='<div class="summary sub">'+items.length+' 笔订单</div><div class="list block">'+(items.slice(0,limit).map(o=>'<div class="entry"><div><b>'+o.item+'</b><small>'+display(o)+'　'+users[o.from]+' → '+users[o.to]+'</small></div><div>'+(!o.complete?tag(users[o.defaulter]+'违约','warn'):o.scores.length===2?tag('已互评'):tag('已完成 · 待评','grey'))+'</div><small class="when">'+stamp(o.at)+'</small>'+btn('detail','详情',o.id)+'</div>').join('')||'<div class="empty">没有匹配的订单</div>')+'</div>'+(items.length>limit?btn('more','再看 12 笔','','full'):'')
}
function showDetail(o){
 const events=model.events.filter(e=>e.id===o.id)
 const detail=events.map(e=>'<div class="line"><b>'+users[e.from]+' → '+users[e.to]+'</b>　'+(e.reasons.length?tag('未计分','warn'):tag('计入星级'))+'<p class="stars">'+star(e.stars)+'</p><p>'+safe(e.note||'未写评语')+'</p><small>'+stamp(e.at)+'</small>'+e.reasons.map(reason=>'<div class="highlight compact"><b>'+reason+'</b><p>'+policy[issues.indexOf(reason)][1]+'</p></div>').join('')+'</div>').join('')
 modal(o.item,'<small>'+display(o)+'　'+users[o.from]+' → '+users[o.to]+'</small>'+(!o.complete?'<p>'+users[o.defaulter]+'违约，不能评价。</p>':events.length===2?detail:'<p>已提交 '+events.length+' / 2 份评价</p>'+(o.external?'<b>请在带饭端继续操作</b>':btn('rate','切换评价身份',o.id,'hot'))))
}
function edit(o){
 if(!o||!o.complete||o.external)return
 const left=[o.from,o.to].filter(k=>!o.scores.some(s=>s.from===k))
 if(!left.length)return
 if(!left.includes(person))person=left[0]
 editing=o;chosen=0
 modal('互助评价','<div class="highlight">'+display(o)+'　'+o.item+'</div><label>评价身份　<select id="writer">'+left.map(id=>'<option value="'+id+'" '+(id===person?'selected':'')+'>'+users[id]+' → '+users[o.from===id?o.to:o.from]+'</option>').join('')+'</select></label><div class="choose">'+[1,2,3,4,5].map(i=>'<button aria-label="'+i+' 星" data-act="star" data-id="'+i+'">★</button>').join('')+'</div><small id="ratingLabel">评分</small><label>互助感受<textarea id="review" rows="3" maxlength="80" placeholder="评价"></textarea></label><button class="hot" id="submit" data-act="submit" disabled>确认提交</button>')
 $('writer').onchange=()=>{chosen=0;$('review').value='';setStars()}
}
function setStars(){document.querySelectorAll('.choose button').forEach((b,i)=>b.classList.toggle('yes',i<chosen));$('ratingLabel').textContent=['评分','很不满意','有待改善','一般','满意','非常满意'][chosen];$('submit').disabled=!chosen}
function reload(){local=getJSON('tunt.local14',{});model=compute(local);render()}
document.onclick=e=>{
 const b=e.target.closest('[data-act]');if(!b)return
 const {act:a,id}=b.dataset
 if(a==='tab'){tab=+id;flag=-1;limit=12;filter='全部订单';q='';render()}
 if(a==='mine'){tab=1;filter='我的互助';q='';limit=12;render()}
 if(a==='flag'||a==='clear'){flag=a==='clear'||flag===+id?-1:+id;render()}
 if(a==='more'){limit+=12;rows()}
 if(a==='close')$('modal').close()
 if(a==='calc'){
 const t=model.stats[person]
 modal(users[person]+'的计分明细',calc(t)+'<div class="row"><span>履约 / 违约</span><b>'+t.good+' / '+t.bad+'</b></div><div class="row"><span>有效星级合计 / 份数</span><b>'+t.sum+' / '+t.count+'</b></div><div class="row"><span>已排除异常评价</span><b>'+t.blocked+' 份</b></div>'+btn('rules','查看公开规则','','hot'))
 }
 if(a==='rules'){$('modal').close();tab=3;render()}
 if(a==='detail')showDetail(idToOrder(id))
 if(a==='rate')edit(idToOrder(id))
 if(a==='star'){chosen=+id;setStars()}
 if(a==='submit'&&chosen&&editing){
 const o=editing,writer=$('writer').value,key=o.id+'-'+writer
 if(![o.from,o.to].includes(writer)||local[key]||o.scores.some(s=>s.from===writer))return
 local[key]={stars:chosen,note:$('review').value.trim(),at:Date.now()}
 const ok=writeJSON('tunt.local14',local)
 person=writer;model=compute(local);editing=null;$('modal').close();render()
 const next=idToOrder(o.id)
 if(next.scores.length===2)showDetail(next)
 else modal('已提交，等待另一方',''+btn('rate','切换到'+users[counterpart(o)]+'继续互评',o.id,'hot'))
 if(!ok)toast('仅本次浏览有效')
 }
 if(a==='reset')modal('清除本机模拟评价？',''+btn('yes','重置模拟评价','','hot'))
 if(a==='yes'){local={};writeJSON('tunt.local14',local);model=compute(local);person='D00';tab=0;$('modal').close();render();toast('已恢复初始记录')}
}
window.addEventListener('storage',e=>{if(['tunt.local14','tunt.ratings'].includes(e.key)){if($('modal').open)$('modal').close();reload()}})
window.addEventListener('pageshow',e=>{if(e.persisted)reload()})
render()
