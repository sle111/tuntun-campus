'use strict'
const $=s=>document.querySelector(s),key=location.hash.slice(1)||sessionStorage.getItem('admin')
if(key)sessionStorage.setItem('admin',key)
history.replaceState(null,'','/')
const titles={accounts:'用户与积分',orders:'订单',events:'订单事件',ledger:'积分流水',permissions:'授权',reviews:'互评',changes:'变更记录',matches:'匹配',trials:'十单测算',journal:'日记',calls:'模型调用'}
const labels={seat:'席位',balance:'可用积分',held:'冻结积分',since:'加入时间',credit:'信用分',tone:'性格编号',room:'房间',order_id:'订单号',id:'编号',owner:'发起人',helper:'接单人',kind:'类型',stage:'状态',revision:'版本',at:'时间',simulated:'模拟',other:'对方',fee:'积分',created:'创建时间',stars:'星级',author:'评价方',target:'被评方',updated:'更新时间',candidate:'候选',reason:'原因',policy:'授权范围',position:'序号',rounds:'轮数',item:'日记编号',favorite:'收藏',has_ai:'AI 回顾',action:'操作',detail:'记录',elapsed:'用时 (ms)',status:'结果',model:'模型',amount:'积分',sender:'发出方',receiver:'接收方'}
const names={open:'待接单',counter:'协商中',accepted:'已接单',delivered:'已送达',done:'已完成',cancelled:'已取消',disputed:'争议中',meal:'带饭',errand:'跑腿',activity:'约见面',FREEZE:'冻结',TOPUP:'补扣',RELEASE:'放款',REFUND:'退回',REFUND_DIFF:'退差',parse:'拆单',speak:'协商',pick:'挑单',diary:'日记',ping:'连通测试'}
const pretty=(k,x)=>x==null||x===''?'—':['since','created','updated','at'].includes(k)?new Date(x).toLocaleString('zh-CN',{hour12:false}):['simulated','favorite','has_ai'].includes(k)?(x?'是':'否'):Object.hasOwn(names,x)?names[x]:String(x)
const create=(name,t)=>{const n=document.createElement(name);n.textContent=t;return n}
let table='accounts',list=[],page=0,seq=0,busy=false
const mode=()=>$('#mode').value
const rows=()=>list.filter(r=>Object.entries(r).some(([k,v])=>(pretty(k,v)+' '+v).toLowerCase().includes($('#filter').value.trim().toLowerCase())))
function draw(){
 const data=rows(),cols=Object.keys(list[0]||{})
 page=Math.max(0,Math.min(page,Math.ceil(data.length/40)-1))
 $('#title').textContent=titles[table]
 for(const n of document.querySelectorAll('nav button'))n.setAttribute('aria-current',n.textContent===titles[table])
 const header=create('tr','');header.append(...cols.map(k=>create('th',labels[k]||k)))
 $('thead').replaceChildren(header)
 $('tbody').replaceChildren(...data.slice(page*40,page*40+40).map(r=>{const tr=create('tr','');tr.append(...cols.map(k=>create('td',pretty(k,r[k]))));return tr}))
 $('#empty').hidden=!!data.length
 $('#foot').textContent='共 '+data.length+' 条 · 第 '+(page+1)+' 页　只展示业务摘要，导出遵循当前筛选'
 $('#prev').disabled=!page;$('#next').disabled=(page+1)*40>=data.length
}
function tell(text,bad=false){$('#status').textContent=text;$('#status').dataset.error=String(bad)}
async function query(op='list'){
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
 else {list=[];draw()}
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
  list=v.list
  tell(v.scope+'.sqlite　·　'+(v.active?'服务运行中':'演示服务已停止')+'　·　'+(v.errors?'对账异常 '+v.errors+' 项':'外键与流水对账通过')+'　·　'+new Date().toLocaleTimeString(),!!v.errors)
  $('#summary').replaceChildren(...['席位','订单','已完成','冻结积分','流水','模型请求'].map((k,i)=>{const n=create('article','');n.append(create('small',k),create('b',Object.values(v.stats)[i]));return n}))
  $('#snap').replaceChildren(...v.backups.map(name=>{const o=create('option',new Date(+name.split('-')[0]).toLocaleString());o.value=name;return o}))
  draw()
 }catch(e){if(seq===id)tell(e.message,true)}finally{if(id===seq&&busy){unlock();draw()}}
}
function unlock(){busy=false;for(const e of document.querySelectorAll('button,select'))e.disabled=false}
for(const [k,label] of Object.entries(titles)){
 const b=create('button',label);b.onclick=()=>{table=k;page=0;$('#filter').value='';query()};$('nav').append(b)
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
$('#mode').onchange=()=>{page=0;$('#filter').value='';$('#summary').replaceChildren();$('#snap').replaceChildren();query()}
$('#refresh').onclick=()=>query()
for(const op of ['backup','restore','reset'])$('#'+op).onclick=()=>query(op)
for(const fmt of ['csv','json'])$('#'+fmt).onclick=()=>download(fmt)
query()
