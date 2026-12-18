(()=>{
const api=Campus.api
let lastPrefs='',rev=''
async function push(){
 const privacy=getJSON('tunt.privacy',{}),credit=getJSON('tunt.credit',{})
 const prefs=JSON.stringify({type:'prefs',...privacy,credit})
 if(prefs!==lastPrefs){await api('admin',JSON.parse(prefs));lastPrefs=prefs}
}
function record(s,bank){
 const t=s.task
 if(!s.stage)return
 if(t)writeJSON('tunt.task',{...t,id:s.id})
 else localStorage.removeItem('tunt.task')
 if(s.stage>=3&&s.helper){
  const card=s.stage===3?s.proposal:t
  const log=s.events.filter(e=>e.label&&!['PARSE','ROUND'].includes(e.type)).map(e=>{
   const sender=e.from.split(':').at(-1),name=s.roster.find(x=>x.id===sender)?.name||'系统'
   return [sender==='D00'?'我':name,e.label.startsWith(name+'：')?e.label.slice(name.length+1):e.label]
  })
  if(s.stage===8||bank.status==='人工放款')log.push(['复核席',bank.status])
  writeJSON('tunt.journal',{id:s.id,task:card,stage:s.stage,status:bank.status,peer:s.helper.name,log,date:new Date().toLocaleDateString('zh-CN')})
 }
 if(s.stage===7){
  const old=getJSON('tunt.ratings',[]).filter(x=>x.id!==s.id)
  for(const [from,r] of Object.entries(s.ratings)){
   const ev=s.events.find(e=>e.type==='RATED'&&e.from===from)
   old.push({from,to:r.target,id:s.id,stars:r.stars,note:r.note,at:ev.at})
  }
  writeJSON('tunt.ratings',old.slice(-400));compute(getJSON('tunt.local14',{}))
 }
}

window.syncOwner=async()=>{
 if(Campus.seat?.role!==0)return
 await push()
 const {s,bank}=await api('hub')
 if(rev!==s.id+'-'+s.rev){record(s,bank);rev=s.id+'-'+s.rev}
}
})()
