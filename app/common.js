(()=>{
 const path=location.pathname,live=path==='/live',ledger=path==='/ledger'
 const read=(store,k)=>{try{return JSON.parse(store.getItem(k))}catch{return null}}
 const seat=read(sessionStorage,'tunt.seat')
 const profile=()=>{
  const p=read(localStorage,'tunt.profile')||{}
  return {s:Number.isInteger(p.s)&&p.s>=0&&p.s<9?p.s:3,i:Number.isInteger(p.i)&&p.i>=0&&p.i<6?p.i:0,n:typeof p.n==='string'&&p.n.trim()?p.n.trim().slice(0,8):'小满',vector:!!p.vector}
 }
 const save=p=>localStorage.setItem('tunt.profile',JSON.stringify({s:p.s,i:p.i,n:p.n,vector:!!p.vector}))
 if(live&&!seat?.token) location.replace('/room')
 if(ledger&&(!seat?.token||seat.role!==0))location.replace('/room')
 const api=async(name,data)=>{
  const r=await fetch('/api/'+name,{method:data?'POST':'GET',headers:{'X-Role':seat?.token||'','Content-Type':'application/json'},body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(10000)})
  if(r.status===401){sessionStorage.removeItem('tunt.seat');location.replace('/room');throw Error('请重新加入')}
  const result=await r.json()
  if(!r.ok)throw Error(result.error||'连接暂时中断')
  return result
 }
 window.Campus={profile,save,seat,api}
 window.addEventListener('DOMContentLoaded',()=>{
  const bar=document.createElement('div')
  bar.id='campusBar'
  const links=[['/','‹ 小窝']]
  if(live||ledger)links.push(['/room','联机房间'])
  if(live&&seat?.role===0)links.push(['/ledger','本单账本'])
  if(ledger)links.push(['/live','返回订单'])
  if(path==='/11')links.push(['/room','多人互助 ↗'])
  if(path==='/13/settle.html')links.push(['/#points','积分担保'])
  if((path==='/13/'||path==='/13/settle.html')&&seat?.role===0)links.push(['/ledger','本单账本'])
  if(!live&&!ledger&&path!=='/11')links.push(['/#mine','我的'])
  for(const [url,text] of links){const a=document.createElement('a');a.href=url;a.textContent=text;bar.append(a)}
  document.body.prepend(bar)
 })
})()

