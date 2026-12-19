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
