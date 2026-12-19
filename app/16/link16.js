// 整合版专用。只读互助单，不写日程、伙伴或独立日记数据。
;(() => {
 'use strict'
 const appRoot=document.getElementById('app')
 if(!appRoot||document.getElementById('linked16'))return
 function read(){
  try{
   const r=JSON.parse(localStorage.getItem('tunt.journal'))
   if(r?.task&&typeof r.task==='object'&&[6,7].includes(+r.stage)&&(r.source==='square'||r.status==='已放款'))return r
  }catch{}
  return null
 }
 const node=(tag,text='',id='',cls='')=>{
  const el=document.createElement(tag)
  el.textContent=text
  if(id)el.id=id
  if(cls)el.className=cls
  return el
 }
 function state(r){
  if(r.status==='人工复核')return '争议复核中'
  if(+r.stage===8)return '已退回积分'
  if(r.status==='人工放款')return '复核放款'
  return ({3:'待主人确认',4:'约好待碰面',5:'到达待签收',6:'已签收',7:'已完成互评'})[r.stage]||'协商中'
 }
 const panel=node('dialog','','linked16')
 panel.style.cssText='width:min(94vw,435px);max-height:91dvh;padding:18px;border:none;background:#fffdf8;color:#372d26;overflow:auto;overflow-wrap:anywhere;border-radius:24px;box-shadow:0 12px 80px #372b2940'
 document.body.append(panel)
 const link=node('button','','','ping inv')
 link.dataset.linked=''
 let round=0
 panel.addEventListener('close',()=>{round++})
 panel.addEventListener('click',e=>e.stopPropagation())
 link.addEventListener('click',e=>{e.stopPropagation();open()})
 function mount(){
  const r=read()
  if(!r){link.remove();return}
  if(!appRoot.firstElementChild || appRoot.querySelector('[data-linked]'))return
  const at=appRoot.querySelector('.nav')||appRoot.firstElementChild
  const label=node('span')
  label.append(node('b','互助单日记'),node('small',String(r.task.food||'带饭互助')+' · '+state(r)))
  link.replaceChildren(label,node('b','查看 ›'))
  link.style.cssText='display:flex;justify-content:space-between;align-items:center;gap:10px;margin:8px 0 12px'
  at.after(link)
 }
 async function open(){
  const r=read()
  if(!r){mount();return}
  const rev=++round,progress=state(r),t=r.task
  const o=typeof pet!=='undefined'&&pet?{...pet}:{s:3,i:0,n:'小满',vector:false}
  const peer=String(r.peer||'伙伴'),stamp=String(r.date||new Date().toLocaleDateString('zh-CN'))
  const moodType=['元气','温柔','理性','幽默','傲娇','松弛'][o.i]||'元气'
  const name=String(t.food||'带饭互助'),where=String(t.place||'地点待定'),when=String(t.time||'时间待定')
  const story=[['记下来啦！','悄悄记下，','任务记录，','今天的午餐小剧场，','才没忘呢，','慢慢记一笔，'][o.i]+'这次的委托是'+name+'。',peer+'提议在 '+when+' 前到'+where+'，酬谢 '+(t.fee??'待定')+' 积分。','互助进度：'+progress+'。']
  const title=node('div','','','flex')
  const close=node('button','关闭','linked16-close','bare')
  close.onclick=()=>panel.close()
  title.append(node('b','互助单日记'),close)
  const head=node('div',stamp+'　·　'+progress)
  head.style.cssText='color:var(--sea);font-size:13px;margin:10px 0'
  const image=node('img','','linked16-image')
  image.style.cssText='display:block;width:100%;border-radius:17px'
  image.alt=story.join('')
  const tools=node('div','','','row actions')
  const logButton=node('button','协商记录','linked16-log')
  const save=node('button','保存分享图','linked16-save','hot')
  save.disabled=true;tools.append(logButton,save)
  const log=node('div','','linked16-history')
  log.hidden=true
  for(const line of (Array.isArray(r.log)?r.log:[])){
   const row=node('div')
   row.style.cssText='padding:9px 12px;background:#edf3ee;margin-bottom:8px;border-radius:12px;font-size:14px'
   row.append(node('b',String(line?.[0]||'系统')),node('div',String(line?.[1]||'')))
   log.append(row)
  }
  if(!log.childElementCount)log.textContent='暂无协商记录'
  logButton.onclick=()=>{log.hidden=!log.hidden;logButton.textContent=log.hidden?'协商记录':'收起记录';if(!log.hidden)log.scrollIntoView({block:'nearest'})}
  panel.replaceChildren(title,head,image,tools,log)
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  async function paint(lines){
   const data=await poster({o,vals:[name,where,when],stamp,decision:[4,5,6,7].includes(+r.stage),story:lines,outcome:progress,clock:when,buddy:{n:peer}})
   if(round!==rev)return
   image.src=data
   save.disabled=false
   save.onclick=()=>{const a=document.createElement('a');a.href=data;a.download='豚豚日记-带饭互助.png';a.click()}
  }
  try{await paint(story)}catch{
   image.replaceWith(node('p',story.join('')))
   save.textContent='图片生成失败'
  }
 }
 function refresh(){
  link.remove()
  if(panel.open)panel.close()
  mount()
 }
 new MutationObserver(mount).observe(appRoot,{childList:true})
 addEventListener('storage',e=>{if(e.key==='tunt.journal'||!e.key)refresh()})
 addEventListener('pageshow',e=>{if(e.persisted)refresh();else mount()})
 addEventListener('focus',()=>{if(!panel.open&&!link.isConnected)mount()})
 mount()
})()

