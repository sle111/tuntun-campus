;(function(){
'use strict'
const $=id=>document.getElementById(id)
const labels=['发起人','伙伴 A','伙伴 B']
const key='tunt.seat',isInvite=location.pathname==='/invite'
const code=isInvite?location.hash.slice(1):''
const valid=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{16,128}$/.test(k)
let seat,version=0,refreshing=false,changing=false,lastInvites='',toastTimer
try{
 const current=JSON.parse(sessionStorage.getItem(key))
 if(valid(current?.token)&&[0,1,2].includes(current.role))seat=current
}catch{}
function say(text,bad=false){
 $('state').textContent=text
 $('state').classList.toggle('fail',bad)
}
function tip(text){
 clearTimeout(toastTimer);$('tip').textContent=text
 toastTimer=setTimeout(()=>$('tip').textContent='',2400)
}
function picture(i){
 const el=document.createElement('div')
 if(typeof portrait==='function')el.innerHTML=portrait({s:[3,1,7][i],vector:false})
 return el.firstElementChild||el
}
function paint(){
 if(typeof sheet==='undefined'||typeof paintPets!=='function')return
 if(sheet.complete&&sheet.naturalWidth)paintPets()
 else if(!sheet.complete)sheet.addEventListener('load',paintPets,{once:true})
}
function usableStorage(){
 try{sessionStorage.setItem('tunt.seat_test','1');sessionStorage.removeItem('tunt.seat_test');return true}
 catch{return false}
}
function hero(title,intro,mode){
 $('current').hidden=true
 $('hero').hidden=false
 $('heroTitle').textContent=title
 $('heroText').textContent=intro
 $('claim').hidden=mode!=='claim'
 $('create').hidden=mode!=='create'
 $('goRoom').hidden=!isInvite
 $('goRoom').textContent=seat?'返回我的房间 ›':'去创建房间 ›'
 $('renew').hidden=true
 $('retry').hidden=true
 $('mascot').replaceChildren(picture(mode==='claim'?1:0))
 paint()
}
function resetInvitations(){
 $('invites').replaceChildren()
 $('manual').value=''
 $('fallback').hidden=true
 lastInvites=''
}
function expired(){
 version++
 seat=null
 try{sessionStorage.removeItem(key)}catch{}
 resetInvitations()
 say('')
 hero('房间已过期','重新建房，或使用伙伴的新邀请。','create')
 $('create').textContent='重新创建房间'
}
async function api(route,body){
 const write=body!==undefined,ctl=new AbortController()
 const timeout=setTimeout(()=>ctl.abort(),9000)
 try{
  const resp=await fetch('/api/'+route,{
   method:write?'POST':'GET',
   headers:write?{'Content-Type':'application/json'}:{'X-Role':seat.token},
   body:write?JSON.stringify(body):undefined,
   cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:ctl.signal
  })
  const json=await resp.json()
  if(!resp.ok){
   const err=new Error(typeof json?.error==='string'?json.error:'操作未完成')
   err.status=resp.status
   throw err
  }
  return json
 }finally{clearTimeout(timeout)}
}
function makeSeat(role,online,used){
 const tile=document.createElement('div'),name=document.createElement('b'),status=document.createElement('small')
 const own=role===seat.role
 tile.className='person'+(own?' me':'')
 name.textContent=labels[role]+(own?' · 我':'')
 status.className=online?'active':''
 status.textContent=online?'在线':used?'离线':seat.role?'未在线':'待加入'
 tile.append(picture(role),name,status)
 return tile
}
async function copy(url,card){
 try{
  if(!navigator.clipboard?.writeText)throw Error()
  await navigator.clipboard.writeText(url);tip('已复制邀请链接')
 }catch{
  if(!card.isConnected)return
  $('fallback').hidden=false;$('manual').value=url
  $('manual').focus();$('manual').select()
  let ok=false
  try{ok=document.execCommand('copy')}catch{}
  if(ok){$('manual').value='';$('fallback').hidden=true;tip('已复制邀请链接')}
  else tip('请手动复制选中的链接')
 }
}
function ticket(k,i){
 const card=document.createElement('div'),title=document.createElement('b'),button=document.createElement('button'),a=document.createElement('a')
 const preview=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
 const link=location.origin+'/invite#'+k
 card.className='ticket';title.textContent=labels[i+1];card.append(title)
 try{
  if(preview)throw Error('local')
  const qr=qrcode(0,'M');qr.addData(link);qr.make()
  const pic=document.createElement('div')
  pic.innerHTML=qr.createSvgTag(6,24)
  pic.setAttribute('role','img');pic.setAttribute('aria-label',title.textContent+' 的一次性二维码')
  card.append(pic)
 }catch{
  const hint=document.createElement('small');hint.textContent=preview?'本机体验':'请使用邀请链接';card.append(hint)
 }
 button.textContent='复制邀请链接';button.dataset.copy=String(i+1)
 if(preview)button.hidden=true
 button.onclick=()=>copy(link,card)
 a.textContent='新标签页体验 ↗';a.className='bare';a.target='_blank';a.rel='noopener noreferrer';a.href=link
 card.append(button,a)
 return card
}
function render(data){
 const {role,online,invites}=data
 if(role!==seat.role||!Array.isArray(online)||online.length!==3)throw Error()
 const host=role===0
 $('hero').hidden=true;$('current').hidden=false
 $('share').hidden=$('ledger').hidden=!host
 $('identity').textContent=host?'我的互助房间':'我在'+labels[role]+' 席'
 $('status').textContent=online.filter(Boolean).length+' / 3 在线'
 $('retry').hidden=true;$('renew').hidden=false
 $('seats').replaceChildren(...online.map((v,i)=>makeSeat(i,v,i===0||host&&!invites?.[i-1])))
 paint()
 if(!host)return
 const sig=JSON.stringify(invites)
 if(sig===lastInvites)return
 resetInvitations();lastInvites=sig
 if(Array.isArray(invites))invites.slice(0,2).forEach((k,i)=>{if(valid(k))$('invites').append(ticket(k,i))})
 const count=$('invites').childElementCount
 $('inviteHeading').textContent=count?'邀请伙伴':'伙伴已全部加入'
 $('notice').textContent=count?'每个邀请仅可使用一次，加入后请保留当前标签页。':''
 $('local').hidden=!count||!['127.0.0.1','localhost','[::1]','0.0.0.0'].includes(location.hostname)
}
async function refresh(){
 if(!seat||changing||refreshing||isInvite)return
 const stamp=version
 refreshing=true
 try{
  const next=await api('room')
  if(stamp!==version)return
  render(next);say('')
 }catch(e){
  if(stamp!==version)return
  if(e.status===401||/过期|房间已结束/.test(e.message))return expired()
  say(e.status?e.message:'暂时无法连接，正在重试',true)
  $('retry').hidden=false;$('status').textContent='连接中断'
 }finally{refreshing=false}
}
async function enter(join){
 if(changing)return
 if(join&&!valid(code))return
 if(!usableStorage()){say('当前浏览器不支持会话存储，请换用其他浏览器。',true);return}
 if(seat&&!window.confirm('此标签页将切换房间，原席位可能无法找回。继续吗？'))return
 changing=true;version++
 const actions=[$('claim'),$('create'),$('renew')]
 actions.forEach(b=>b.disabled=true)
 say(join?'加入中…':'创建中…')
 try{
  const x=await api(join?'claim':'create',join?{invite:code}:{})
  if(!valid(x.token)||!(join?[1,2]:[0]).includes(x.role))throw Error()
  const next={role:x.role,token:x.token}
  sessionStorage.setItem(key,JSON.stringify(next));seat=next
  resetInvitations()
  if(join){
   history.replaceState(null,'','/invite')
   location.replace('/live')
   return
  }
  render({...x,online:[true,false,false]});say('')
 }catch(e){
  if(join&&e.status===400){
   hero('邀请不可用',e.message,'invalid');say('')
   history.replaceState(null,'','/invite')
  }else say(e.status?e.message:'连接失败，请稍后重试',true)
 }finally{
  changing=false
  actions.forEach(b=>b.disabled=false)
 }
}
$('create').onclick=$('renew').onclick=()=>enter(false)
$('claim').onclick=()=>enter(true)
$('refresh').onclick=$('retry').onclick=refresh
if(isInvite){
 window.addEventListener('hashchange',()=>location.reload())
 if(valid(code))hero('伙伴向你发来邀请','加入房间，一起完成校园互助。','claim')
 else hero('邀请链接不完整','请向发起人索取新的邀请。','invalid')
}else{
 if(seat){say('正在连接…');refresh()}
 else hero('一起搭把手','邀请两位伙伴，一起完成一单互助。','create')
 setInterval(()=>{if(!document.hidden)refresh()},3000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
})()

