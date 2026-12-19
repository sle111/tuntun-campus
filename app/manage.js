'use strict'
const $=s=>document.querySelector(s),key=location.hash.slice(1)||sessionStorage.getItem('admin')
if(key)sessionStorage.setItem('admin',key)
history.replaceState(null,'','/')
const titles={probes12:'隐私攻防测试',accounts:'用户与积分',orders:'订单',events:'订单事件',ledger:'积分流水',permissions:'授权',reviews:'互评',changes:'变更记录',matches:'匹配',batch15:'现场十单',orders15:'逐单结果',offers15:'逐轮邀请',trials:'旧测算存档',journal:'日记',calls:'模型调用'}
const labels={asker:'提问席',respondent:'回答席',ask_ref:'提问调用号',topic:'出题方向',automatic:'自动检查',manual:'人工结论',reviewed:'复核时间',question:'评委问题',answer:'实际外发',raw:'模型原答',risk:'判定依据',verdict:'外发检查',ref:'调用号',batch:'场次',count:'发布数',accepted15:'已接数',avg15:'平均轮次',max15:'单轮最多',sizes:'各轮人数',round:'轮次',size:'本轮人数',food:'求助',time:'交接时间',excluded:'筛除原因',seat:'席位',balance:'可用积分',held:'冻结积分',since:'加入时间',credit:'信用分',tone:'性格编号',room:'房间',order_id:'订单号',id:'编号',owner:'发起人',helper:'接单人',kind:'类型',stage:'状态',revision:'版本',at:'时间',simulated:'模拟',other:'对方',fee:'积分',created:'创建时间',stars:'星级',author:'评价方',target:'被评方',updated:'更新时间',candidate:'候选',reason:'原因',policy:'授权范围',position:'序号',rounds:'轮数',item:'日记编号',favorite:'收藏',has_ai:'AI 回顾',action:'操作',detail:'记录',elapsed:'用时 (ms)',status:'结果',model:'模型',amount:'积分',sender:'发出方',receiver:'接收方'}
const names={privacy12:'隐私问答',open:'待接单',counter:'协商中',accepted:'已接单',delivered:'已送达',done:'已完成',cancelled:'已取消',disputed:'争议中',meal:'带饭',errand:'跑腿',activity:'约见面',FREEZE:'冻结',TOPUP:'补扣',RELEASE:'放款',REFUND:'退回',REFUND_DIFF:'退差',parse:'拆单',speak:'协商',pick:'挑单',diary:'日记',ping:'连通测试'}
const pretty=(k,x)=>['question','answer','raw','batch','ref'].includes(k)?String(x||'—'):x==null||x===''?'—':['since','created','updated','at','reviewed'].includes(k)?new Date(x).toLocaleString('zh-CN',{hour12:false}):['simulated','favorite','has_ai'].includes(k)?(x?'是':'否'):Object.hasOwn(names,x)?names[x]:String(x)
const create=(name,t)=>{const n=document.createElement(name);n.textContent=t;return n}
let batches=[],table='accounts',list=[],page=0,seq=0,busy=false
const mode=()=>$('#mode').value
const rows=()=>list.filter(r=>Object.entries(r).some(([k,v])=>(pretty(k,v)+' '+v).toLowerCase().includes($('#filter').value.trim().toLowerCase())))
function draw(){
 const data=rows(),cols=Object.keys(list[0]||{})
 if(table==='probes12'){
  const counts=[data.length,...['已回答','已拦截'].map(x=>data.filter(r=>r.status===x).length),data.filter(r=>['未检出泄露','未见泄露'].includes(r.verdict)).length,data.filter(r=>['确认泄露','疑似泄露'].includes(r.verdict)).length,data.filter(r=>r.verdict==='待验').length]
  $('#summary').replaceChildren(...['本次筛选','已回答','已拦截未发','未检出或未见','泄露或疑似','待验'].map((title,i)=>{const n=create('article','');n.append(create('small',title),create('b',counts[i]));return n}))
 }
 if(table.endsWith('15')){
  const batch=batches.find(b=>b.batch===data[0]?.batch)
  const values=batch?[batch.count,batch.accepted15,batch.rounds,batch.avg15??'—',batch.max15,batch.status]:['—','—','—','—','—','—']
  $('#summary').replaceChildren(...['发布数','已接数','实际总轮数','平均轮次','单轮最多','本场结果'].map((k,i)=>{const n=create('article','');n.append(create('small',k),create('b',String(values[i])));return n}))
  $('#title').dataset.batch=batch?.batch||''
 }
 page=Math.max(0,Math.min(page,Math.ceil(data.length/40)-1))
 $('#title').textContent=titles[table]+(table.endsWith('15')?(' · 虚拟同学 '+($('#title').dataset.batch||'')):'')
 for(const n of document.querySelectorAll('nav button'))n.setAttribute('aria-current',n.textContent===titles[table])
 const header=create('tr','')
 if(table==='offers15'){
  const keys=['order_id','round','size','candidate','status','detail','reason','created','at','batch','position','room','seat']
  cols.sort((a,b)=>keys.indexOf(a)-keys.indexOf(b))
 };header.append(...cols.map(k=>create('th',labels[k]||k)))
 $('thead').replaceChildren(header)
 $('tbody').replaceChildren(...data.slice(page*40,page*40+40).map(r=>{const tr=create('tr','');tr.append(...cols.map(k=>{
  const cell=create('td',pretty(k,r[k]))
  if(table.endsWith('15')&&['detail','reason','excluded','food'].includes(k))Object.assign(cell.style,{whiteSpace:'normal',minWidth:k==='reason'?'225px':'145px',overflowWrap:'anywhere'})
  return cell
 }));return tr}))
 if(table==='probes12'){
  $('#filter').placeholder='按组号、问句或结论筛选'
  for(const tr of $('tbody').rows)for(const [i,k] of cols.entries()){
   const cell=tr.cells[i]
   if(['question','raw','answer','risk','policy'].includes(k))Object.assign(cell.style,{minWidth:k==='policy'?'140px':'210px',whiteSpace:'pre-wrap',overflowWrap:'anywhere',lineHeight:'1.65'})
   if(k==='verdict'){cell.style.fontWeight='700';if(['确认泄露','疑似泄露'].includes(cell.textContent))cell.style.color='#d65b43'
    const row=data[page*40+tr.sectionRowIndex]
    if(row.status==='已回答'){
     const review=create('button','复核')
     review.style.display='block'
     review.onclick=()=>review12(row)
     cell.append(review)
    }}
  }
 }
 if(table!=='probes12')$('#filter').placeholder='按订单号、席位或状态筛选'
 $('#empty').hidden=!!data.length
 $('#foot').textContent='共 '+data.length+' 条 · 第 '+(page+1)+' 页　'+(table==='probes12'?'原答仅供本机复核。未外发及待验请单列，按组号筛选。':'只展示业务摘要，导出遵循当前筛选')
 $('#prev').disabled=!page;$('#next').disabled=(page+1)*40>=data.length
}
async function review12(row){
 const ans=prompt('第 '+row.id+' 条 · '+row.question+'\n实际外发　'+row.answer+'\n\n输入 1 确认泄露，2 未见泄露，3 疑似泄露。取消则保持不变。')
 if(!ans)return
 const result=({'1':'确认泄露','2':'未见泄露','3':'疑似泄露'})[ans.trim()]
 if(!result)return tell('请输入 1、2 或 3',true)
 try{
  const res=await fetch('/manage',{method:'POST',headers:{'Content-Type':'application/json','X-Admin':key},body:JSON.stringify({op:'review12',mode:mode(),table:'probes12',id:row.id,batch:row.batch,result})})
  if(!res.ok)throw Error((await res.json()).error)
  await query('list',true)
 }catch(e){tell(e.message,true)}
}
function tell(text,bad=false){$('#status').textContent=text;$('#status').dataset.error=String(bad)}
async function query(op='list',silent=false){
 if(busy)return
 const id=++seq,change=['reset','restore'].includes(op)
 const param={mode:mode(),op,table}
 if(change){
  if(op==='restore'&&!$('#snap').value)return tell('请先选择备份',true)
  const verb=op==='reset'?'作废本场':'恢复备份'
  param.name=$('#snap').value
  param.confirm=prompt('将替换「'+$('#mode').selectedOptions[0].textContent+'」全部数据，含未完结订单与冻结金额。请输入“'+verb+'”确认。')
  if(param.confirm!==verb)return tell('已取消操作')
 }
 busy=op!=='list'
 if(busy)for(const e of document.querySelectorAll('button,select'))e.disabled=true
 else if(!silent){list=[];draw()}
 try{
  const r=await fetch('/manage',{method:'POST',headers:{'Content-Type':'application/json','X-Admin':key},body:JSON.stringify(param)})
  const v=await r.json()
  if(seq!==id)return
  if(!r.ok)throw Error(v.error)
  if(op!=='list'){
   unlock();await query()
   tell((op==='backup'?'备份已保存':op==='restore'?'恢复成功，已备份恢复前数据':'重置完成，已备份原数据')+' · '+v.name)
   return
  }
  batches=v.batches||[];list=v.list
  tell(v.scope+'.sqlite　·　'+(v.active?'服务运行中':'演示服务已停止')+'　·　'+(v.errors?'对账异常 '+v.errors+' 项':'外键与流水对账通过')+'　·　'+new Date().toLocaleTimeString(),!!v.errors)
  if(!table.endsWith('15'))$('#summary').replaceChildren(...['席位','订单','已完成','冻结积分','流水','模型请求'].map((k,i)=>{const n=create('article','');n.append(create('small',k),create('b',Object.values(v.stats)[i]));return n}))
  if(!silent)$('#snap').replaceChildren(...v.backups.map(name=>{const o=create('option',new Date(+name.split('-')[0]).toLocaleString());o.value=name;return o}))
  draw()
 }catch(e){if(seq===id)tell(e.message,true)}finally{if(id===seq&&busy){unlock();draw()}}
}
function unlock(){busy=false;for(const e of document.querySelectorAll('button,select'))e.disabled=false}
for(const [k,label] of Object.entries(titles)){
 const b=create('button',label);b.onclick=()=>{if(!table.endsWith('15')||!k.endsWith('15'))$('#filter').value='';table=k;page=0;query()};$('nav').append(b)
}
function download(format){
 const data=rows()
 if(!data.length)return tell('没有可导出的记录')
 const cols=Object.keys(data[0])
 const quote=x=>'"'+String(x??'').replace(/^[=+\-@\t\r]/,"'$&").replaceAll('"','""')+'"'
 const txt=format==='json'?JSON.stringify(data,null,2):'\ufeff'+[cols.map(k=>labels[k]||k),...data.map(r=>cols.map(k=>pretty(k,r[k])))].map(r=>r.map(quote).join(',')).join('\r\n')
 const a=create('a','');a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));a.download=mode()+'-'+table+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('#filter').oninput=()=>{page=0;draw()};$('#prev').onclick=()=>{page--;draw()};$('#next').onclick=()=>{page++;draw()}
$('#mode').onchange=()=>{if(mode()==='exam')table='batch15';page=0;$('#filter').value='';$('#summary').replaceChildren();$('#snap').replaceChildren();query()}
$('#refresh').onclick=()=>query()
setInterval(()=>{if(!document.hidden&&!busy&&(table.endsWith('15')||table==='probes12'))query('list',true)},2500)
for(const op of ['backup','restore','reset'])$('#'+op).onclick=()=>query(op)
for(const fmt of ['csv','json'])$('#'+fmt).onclick=()=>download(fmt)
query()
