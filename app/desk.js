const nav=document.querySelector('nav'),area=document.querySelector('section')
const labels=['发起人','伙伴一','伙伴二']
async function start(){
 const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
 const desk=sessionStorage.getItem((window.campusGeneration||'demo')+'.campus.desk.id')||random()
 sessionStorage.setItem((window.campusGeneration||'demo')+'.campus.desk.id',desk)
 for(const [i,name] of labels.entries()){
 const key=(window.campusGeneration||'demo')+'.campus.desk.'+(i+1)+'.meal11.session.v1'
 const token=sessionStorage.getItem(key)||random()
 sessionStorage.setItem(key,token)
 const res=await fetch('/api/square',{method:'POST',headers:{'Content-Type':'application/json','X-Campus-Desk':desk,'X-Meal-Seat':token},body:JSON.stringify({op:'list',generation:window.campusGeneration})})
 if(!res.ok){document.querySelector('small').textContent='连接失败，请重试';return}
 
 const b=document.createElement('button'),f=document.createElement('iframe')
 const init=await res.json()
 b.innerHTML='<em>'+name+'</em><b></b><i></i>'
 b.querySelector('b').textContent=init.people.find(x=>x.id===init.me)?.name||'进入中'
 f.title=name;f.src='/?pane='+(i+1)+(i?'#inbox':'#home')
 b.onclick=()=>{for(const el of nav.children)el.classList.toggle('on',el===b);for(const el of area.children)el.classList.toggle('on',el===f)}
 nav.append(b)
 const ready=new Promise(ok=>{f.onload=ok})
 area.append(f);if(!i)b.click()
 await ready
 await new Promise(ok=>setTimeout(ok,240))
 }
}
const seen=new Map()
function presence(){
 const n=[...seen.values()].filter(at=>Date.now()-at<15000).length
 document.getElementById('online11').textContent=n+' / 3 在线'
}
setInterval(presence,1000)
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.data?.type!=='room-seat')return
 const i=Array.from(area.children).findIndex(f=>f.contentWindow===e.source)
 if(i<0)return
 seen.set(i,Date.now());presence()
 nav.children[i].querySelector('b').textContent=e.data.name+' · '+e.data.pet
 nav.children[i].querySelector('i').textContent=e.data.events?e.data.events+' 待处理':''
})
fetch('/api/agent/status').then(r=>r.json()).then(d=>document.getElementById('net').textContent=d.configured?'Agent 已配置':'本地规则模式')
start()
