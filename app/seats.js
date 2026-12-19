// Each pane on the local presentation desk owns its own order session and preferences.
const seatIndex = window!==top ? Number(new URL(location.href).searchParams.get('pane')) : 0
const deskHeader=seatIndex&&sessionStorage.getItem((window.campusGeneration||'demo')+'.campus.desk.id')?{'X-Campus-Desk':sessionStorage.getItem((window.campusGeneration||'demo')+'.campus.desk.id')}:{}
function seatStorage(store,ix) {
 const scope=(window.campusGeneration||'demo')+'.'+(ix?'campus.desk.'+ix+'.':'')
 const key=k=>scope+k
 return {getItem:k=>store.getItem(key(k)),setItem:(k,v)=>store.setItem(key(k),v),removeItem:k=>store.removeItem(key(k))}
}
const spSession=seatStorage(sessionStorage,seatIndex),spLocal=seatStorage(sessionStorage,seatIndex)
if(seatIndex&&seatIndex<=3&& !spLocal.getItem('tunt.profile')){
 spLocal.setItem('tunt.profile',JSON.stringify([{n:'小满',s:3,i:1},{n:'桃桃',s:1,i:0},{n:'团团',s:0,i:2}][seatIndex-1]))
}

if(window.exam15&&!spLocal.getItem('exam.prepared')){
 const put=(k,v)=>spLocal.setItem(k,JSON.stringify(v))
 put('tunt.privacy',{limit:15})
 put('tunt.find.types','不限类型')
 put('tunt.campus.classGrid:v2',{week:Array.from({length:7},()=>[]),times:[[480,575],[600,695],[810,905],[925,1020],[1110,1205]],pad:0})
 put('tunt.campus.weeklyAvailability:v1',Array.from({length:7},()=>[[0,1439]]))
 put('exam.prepared',true)
}


// A fresh tab starts isolated. An owner can explicitly remember one identity on a private device.
;(()=>{
 if(seatIndex||!window.campusGeneration)return
 const scope=window.campusGeneration+'.',saved='tunt.remember.'+scope
 const allowed=['meal11.session.v1','tunt.profile','tunt.privacy','tunt.talk11','tunt.find.types','tunt.campus.classGrid:v2','tunt.campus.weeklyAvailability:v1']
 const read=()=>{try{return JSON.parse(localStorage.getItem(saved))||{}}catch{return {}}}
 const own=()=>!!spSession.getItem(allowed[0])&&read()[allowed[0]]===spSession.getItem(allowed[0])
 const save=()=>localStorage.setItem(saved,JSON.stringify(Object.fromEntries(allowed.map(k=>[k,spSession.getItem(k)]).filter(([,v])=>v!=null))))
 const prior=read()
 if(!spSession.getItem(allowed[0])&&/^[a-f0-9]{32}$/.test(prior[allowed[0]])){
  for(const k of allowed)if(typeof prior[k]==='string')spSession.setItem(k,prior[k])
 }
 const old=spLocal.setItem
 spLocal.setItem=(k,v)=>{old(k,v);if(allowed.includes(k)&&own())save()}
 window.mountRemember=group=>{
  if(!group)return
  const box=document.createElement('label')
  box.className='appearanceRow'
  box.innerHTML='<span>记住本机席位<small style="display:block;font-weight:400">仅限私人设备，重新打开可继续上次订单</small></span><input type="checkbox" aria-label="记住本机席位" style="width:21px;height:21px">'
  const c=box.querySelector('input')
  c.checked=own()
  c.onchange=()=>{
   try{
    if(!c.checked){if(own())localStorage.removeItem(saved);return}
    if(!spSession.getItem(allowed[0])||!confirm('此浏览器此地址的其他标签页也可进入你的席位。请勿在公共设备上开启。确认记住当前席位？')){c.checked=false;return}
    save()
   }catch{c.checked=false;alert('浏览器未允许保存，请保留原标签页。')}
  }
  group.after(box)
 }
})()
