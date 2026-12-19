
const TT=(()=>{
const pad=n=>String(n).padStart(2,'0')
const day=t=>new Date(+t+28800000).toISOString().slice(0,10)
const hm=t=>new Date(+t+28800000).toISOString().slice(11,16)
const time=t=>day(t).slice(5).replace('-','/')+' '+hm(t)
const status={wait:'待确认',yes:'已确认',no:'已拒绝',late:'已过期',cancel:'已取消',done:'已完成'}
const forms=['元气','温柔','理性']
const tone=i=>[0,1,2,0,2,1][i]??0
const replies=[
 ['走呀！','好耶，等你啦！','下回再出发！','收到！等我问问主人，马上回来！','我来提个新时间！'],
 ['方便一起吗？','好呀，慢慢来。','没关系，改天再约。','谢谢你告诉我。我先问问主人，这个时间会不会太赶。','换个时间会不会更方便？'],
 ['请核对以下安排。','已核对，同意这份安排。','本次不参加。','已收到提议，需经主人确认后生效。','提议有变，请重新核对。'],

]
const bots='小禾 阿柚 七喜 北辰 栗子 小澄 安安 豆包 糖豆 小树 云朵 林间 叶子 小白 南风 小池 岚岚 山竹 波波 果果 星河'.split(' ').map((n,j)=>({n,id:'D'+String(j).padStart(2,'0'),style:['细致','爽快','温和','活泼','沉稳'][j%5],building:1+(j*3+1)%7,start:[0,10,11,10,6,0,16][j%7],end:[24,15,20,19,23,24,22][j%7],min:[0,2,1,6,3,0,4][j%7],i:[2,0,1,0,2][j%5],s:(j+3)%9,vector:false,hobby:['学习','运动','生活','社交','其他'][(j+Math.floor((j-1)/5)+5)%5]})).slice(1)
function check(v,msg='提议已更新，请核对后重试'){if(!v)throw Error(msg)}
function str(v,max){check(typeof v==='string'&&v.trim()&&v.length<=max,'请补全内容并检查长度');return v.trim()}

function styled(o,text,event){
 if(!o)return text
 if(event.event==='offer'||event.event==='change'){
  const lead=['','我先提个方案。','那个，方便聊聊吗？','先核对一下双方的空档。','嗨，很高兴和你商量！'][o.social]||''
  text=lead+text
 }
 if(o.soft&&!event.when)text=text.replaceAll('！','。')
 if(o.speech===3)text+=' 🐬'
 if(o.speech===4&&event.event==='confirm')text+=['咱们一起加油！','我会一直陪着你。','祝你按计划顺利完成。'][tone(o.i)]
 if(o.speech===2&&event.event==='reply')text+='有想改的地方，也可以慢慢告诉我。'
 return text
}

function profile(p){check(Number.isInteger(p.s)&&p.s>=0&&p.s<=8&&Number.isInteger(p.i)&&forms[p.i],'请重新选择外观和性格');return {n:str(p.n,8),i:tone(p.i),s:p.s,vector:!!p.vector,speech:[1,2,3,4].includes(p.speech)?p.speech:0,social:[1,2,3,4].includes(p.social)?p.social:0,soft:!!p.soft}}
const create=()=>({profiles:{},items:[],seq:0})
function conflict(db,user,when,len,skip){return db.items.find(r=>r.id!==skip&&r.state==='yes'&&r.people.includes(user)&&when<r.when+r.len*60000&&when+len*60000>r.when)}
function log(r,now,by,text,event={}){r.log.push({at:now,by,text:event.agent?text:styled(r.pets[by],text,event),state:r.state,when:r.when,where:r.where,len:r.len,...event});r.rev++}
function finish(r,now,k,by,text){r.state=k;log(r,now,by,text)}
function expire(db,now){
 let changed=false
 for(const r of db.items)if(r.state==='wait'&&r.until<=now){finish(r,r.until,'late',-1,'确认超时，提议已过期。');changed=true}
 return changed
}

const activities={
 学习:[['一起自习','图书馆'],['互练英语口语','外语楼'],['一起复习功课','江边书屋']],
 运动:[['一起散步','操场'],['一起慢跑','东湖绿道'],['一起做拉伸','体育馆']],
 生活:[['一起吃饭','一食堂'],['一起逛校园集市','南门广场'],['一起去买水果','校园超市']],
 社交:[['一起拍校园照片','樱花大道'],['一起玩桌游','学生活动中心'],['一起喝杯茶','湖边茶室']],
 其他:[['交换闲书','图书馆'],['一起做志愿服务','青年之家'],['一起画速写','湖边长廊']]
}
function dailyInvites(db,user,now){
 const limit=Object.hasOwn(db.dailyLimits||{},user)?db.dailyLimits[user]:(user==='local'?1:null)
 const date=day(now)
 const used=db.items.filter(r=>(r.incoming&&r.people[0]===user||r.mode==='live'&&r.people[1]===user)&&day(r.created)===date).length
 return {limit,used,date,full:limit!==null&&used>=limit}
}
function invite(db,pref,now=Date.now(),user='local'){
user=user===true?'local':user
const me=db.profiles[user]&&{...db.profiles[user],i:tone(db.profiles[user].i)},scope=pref.scope||'all',rows=db.items.filter(r=>r.people&&(r.people[0]===user||(r.mode==='live'&&r.people.includes(user))))
if(!me||scope==='off')return {error:'已关闭主动邀约'}
 if(rows.some(x=>x.state==='wait'&&x.until>now))return {error:'先处理待确认的邀请吧'}
 const prior=rows.filter(x=>x.incoming)
 if(dailyInvites(db,user,now).full)return {error:'今日邀约已达上限'}
 const past=rows.filter(x=>x.state==='done'||x.state==='yes')
 const familiar=past.filter(x=>x.mode==='virtual')
 const interests=pref.interests||[],len=pref.len||30,ttl=pref.ttl||300
 const count=(xs,f)=>xs.filter(f).length
 const slots=[]
 for(let plus=0;plus<3;plus++){
 const date=now+plus*86400000
 const times=pref.at?[pref.at]:['09:30','12:00','15:00','17:30','19:00','20:00']
 for(const at of times){
 const when=+new Date(day(date)+'T'+at+'+08:00')
 if(when<now+1800000||!Number.isFinite(when)||conflict(db,user,when,len))continue
 slots.push(when)
 }}
 const matches=[]
 for(const bot of bots){
 if(bot.n===me.n||pref.exclude?.includes(bot.id))continue
 const visits=count(familiar,r=>r.pets[1].n===bot.n)
 if(scope==='known'&&!visits)continue
 const kind=bot.hobby
 if(interests.length&&!interests.includes(kind))continue
 const when=slots.find(t=>{
 const hour=new Date(t+28800000).getUTCHours()+new Date(t+28800000).getUTCMinutes()/60
 return hour>=bot.start&&hour+len/60<=bot.end
 })
 if(!when)continue
 const history=past.filter(x=>x.kind===kind)
 const place=pref.where||history.find(x=>x.where!=='线上'&&!pref.ignored?.includes('where:'+x.where))?.where
 const places=activities[kind]
 const [task,venue]=places[count(prior,r=>r.kind===kind)%places.length]
 const where=place||venue
 const score=(bot.n===pref.buddy?24:0)+4*Math.min(visits,4)+2*Math.min(history.length,5)+
 (place&&(places.some(v=>place.includes(v[1]))||history.some(x=>x.where===place))?5:0)-
 (prior[0]?.pets[1]?.n===bot.n?6:0)-(prior[0]?.kind===kind?2:0)-
 (when-slots[0])/3600000/4
 matches.push({score,when,task,kind,where,bot,visits})
 }
 matches.sort((a,b)=>b.score-a.score)
 if(!matches.length)return {error:scope==='known'?'暂时没有合适的老搭子':'暂无匹配，试试其他时间或兴趣'}
 const {bot,task,kind,when,where,visits}=matches[0]
 const r={id:++db.seq,mode:'virtual',incoming:true,people:[user],pets:[profile(me),{...bot,vector:me.vector}],log:[],rev:0,task,kind,where,created:now,original:when,when,len,ttl,until:Math.min(when,now+ttl*1000),proposer:1,votes:[false,true],state:'wait',wish:'',fixed:false}
 const request=[`一起去吧！我的主人想${task}。`,`我的主人想${task}，你有空吗？`,`想邀请你${task}，请核对安排。`][bot.i]
 log(r,now,1,`${request} ${time(when)}，${where}，${len} 分钟。`)
 const greeting=[`好呀，我去问问！`,`我先问问主人，稍等一下呀。`,`已核对日程，等主人确认。`][me.i]
 log(r,now,0,greeting)
 r.hint=[interests.includes(kind)?kind+'兴趣':'',visits?'曾约过 '+visits+' 次':'',pref.where?'常用地点':'',pref.at?'偏好时间':'','日程空闲'].filter(Boolean).join(' · ')
 db.items.unshift(r)
 return {item:r}
}

function ask(db,x,user,now,exists,plan){
 const mode=x.mode
check(mode==='live','请选择真人同学')
 const me=db.profiles[user],p=profile({...me,i:tone(me.i)}),peer=x.peer
 if(mode==='live')check(peer!==user&&typeof peer==='string'&&db.profiles[peer]&&exists(peer),'这位同学不在线，暂时不能邀请')
 if(mode==='live')check(!dailyInvites(db,peer,now).full,'对方今日邀约已达上限')
 const r={id:++db.seq,mode,people:[user],pets:[p],log:[],rev:0,task:str(x.task,110),kind:str(x.kind,10),created:now,original:x.when}
 if(mode==='live'){r.people.push(peer);r.pets.push(profile({...db.profiles[peer],i:tone(db.profiles[peer].i)}))}
 propose(db,r,x,0,now,true,plan)
 db.items.unshift(r)
 return r
}

function proposeText(o,first,task,when,where,len,wish,approved,auto){
 const i=tone(o.i)
 const t=time(when),what=first?`「${task}」`:'这件事'
 const lines=[
  first?`来组个队吧！${what}，${t} 在${where}碰头，留 ${len} 分钟，怎么样？`:`我有个新主意！${t} 在${where}见，留 ${len} 分钟，能对上吗？`,
  first?`想和你商量一下${what}。${t} 在${where}见，留 ${len} 分钟，你方便吗？`:`${t} 在${where}见，留 ${len} 分钟。这样会不会从容些？`,
  `${first?'发起邀约':'更新提议'} · ${task}。时间 ${t}，地点${where}，时长 ${len} 分钟。请核对。`,

 ]
 const short=(first?replies[i][0]:replies[i][4])+'「'+task+'」'+t+'，'+where+'，'+len+' 分钟。'
 const base=o.speech===1?short:lines[i]
 const tail=o.speech===2?'有别的时间也告诉我吧，我再翻翻日历。':o.speech===4?'我们一起想办法，一定能安排好。':''
 return (auto?'按主人的习惯，':'')+(o.soft?base.replaceAll('！','。'):base)+tail+(wish?'主人的偏好是「'+wish+'」。':'')+(approved?['我家主人说好啦！','我家主人这边方便。','我方主人已确认。'][i]:'')
}

function propose(db,r,x,k,now,first=false,plan){
 const {when,len,ttl}=x
 check(Number.isSafeInteger(when)&&when>now&&when<now+366*86400000,'请选择未来一年内的时间')
 check(Number.isInteger(len)&&len>=5&&len<=480,'时长为 5 至 480 分钟')
 check(r.mode==='solo'||[30,300,900,3600,86400].includes(ttl),'请设置确认期限')
 check(!conflict(db,r.people[k],when,len,r.id),'与已有日程冲突，请换个时间')
 const where=str(x.where,36),wish=String(x.wish||'').trim().slice(0,80)
 let offered=when,reason=false
 const solo=r.mode==='solo',sim=r.mode==='virtual'
 if(plan&&!solo){
  // Only the server supplies this argument. No client field can inject votes or turns.
  const selected=plan.selected,changed=selected.when!==when||selected.where!==where
  check(!changed||!x.fixed)
  check(selected.when>now&&day(selected.when)===day(when),'时间有变化，请重新核对')
  check(r.people.every(u=>!conflict(db,u,selected.when,len,r.id)),'已有日程冲突，请调整时间')
  const old=first?null:{when:r.when,where:r.where,len:r.len}
  r.prior=changed?{when,where,len}:old
  Object.assign(r,{when,where,len,wish,ttl,fixed:!!x.fixed,state:'wait',agent:true,proposer:k,votes:[false,sim]})
  if(!changed&&!plan.handoff&&x.approved===true)r.votes[k]=true
  if(!first)log(r,now,-1,'改约已发出，原确认失效。')
  for(const [i,line] of plan.lines.entries()){
   const event=i===0?(first?'offer':'change'):line.counter?'change':i===1?'reply':'review'
   if(line.counter){r.when=selected.when;r.where=selected.where;r.proposer=1-k}
   log(r,now,line.by,line.text,{event,agent:true,when:r.when,where:r.where,auto:!!line.counter,wish:i?'':wish})
  }
  r.until=Math.min(now+ttl*1000,selected.when)
  if(sim&&r.votes[0])finish(r,now,'yes',-1,'约定生效，已加入日程。')
  return
 }
 r.agent=false
 if(sim){
 const bot=r.pets[1],min=new Date(when).getMinutes()
 if(first&&min%30===0&&!x.fixed&&new Date(when+10*60000).getHours()<bot.end&&day(when+10*60000)===day(when)&&!conflict(db,r.people[0],when+10*60000,len,r.id)){offered+=600000;reason=true}
 }
 r.prior=first?(when!==offered?{when,where,len}:null):{when:r.when,where:r.where,len:r.len}
 if(solo){
 Object.assign(r,{when,len,where,wish:'',ttl:null,until:null,proposer:k,votes:[true],state:'yes'})
 log(r,now,-1,`${first?'已加入日程':'已更新日程'} · ${time(when)} · ${where} · ${len} 分钟`)
 return
 }
 r.when=offered;r.len=len;r.where=where;r.wish=wish;r.ttl=ttl;r.until=Math.min(now+ttl*1000,offered)
 r.fixed=!!x.fixed;r.state='wait';r.votes=[false,sim];r.proposer=k
 const approved=x.approved===true&&!x.auto&&offered===when
 r.votes[k]=approved
 log(r,now,k,proposeText(r.pets[k],first,r.task,when,where,len,wish,approved,!!x.auto),{event:first?'offer':'change',when,wish,approved,auto:!!x.auto})
 const j=1-k

 if(sim){
  const peerTone=tone(r.pets[j].i),myTone=tone(r.pets[k].i)
  if(reason){
   const why=['我还得收拾一下书包，晚十分钟见行吗？','路上想留一点余量，可以晚十分钟吗？','预计需要 10 分钟准备，建议顺延。'][peerTone]
   log(r,now,j,why+`改到 ${time(offered)}，地点不变。`,{event:'change',when:offered})
   log(r,now,k,[`我查过啦，${hm(offered)} 这格还空着！先让我问问主人。`,`我看过日程了，${hm(offered)} 没有冲突。等主人点头再定，好吗？`,`已核对 ${hm(offered)} 起的 ${len} 分钟，无日程冲突。等待主人确认。`][myTone],{event:'review'})
  }else{
   const response=[`一起去！${hm(when)}，${where}见！`,`好呀，我会把 ${hm(when)} 留出来。咱们在${where}见。`,`核对完成。接受 ${time(when)}、${where}、${len} 分钟的安排。`][peerTone]
   log(r,now,j,response,{event:'reply'})
  }
 }else log(r,now,j,replies[tone(r.pets[j].i)][3],{event:'reply'})

 if(!first)log(r,now,-1,'改约已发出，原确认失效。')
 if(sim&&approved)finish(r,now,'yes',-1,'约定生效，已加入日程。')
}
function act(db,user,x,now=Date.now(),exists=()=>false,plan){
 expire(db,now)
 if(x.op==='profile'){db.profiles[user]=profile(x.pet);return}
 check(db.profiles[user],'请先领养宠物')
if(x.op==='campus'){
if(x.scope==='off')return;
if(db.items.some(r=>r.incoming&&r.people&&r.people[0]===user&&day(r.created)===day(now)))return
const scope=['all','known','off'].includes(x.scope)?x.scope:'all',interests=Array.isArray(x.interests)?x.interests.filter(k=>Object.keys(activities).includes(k)):[]
return invite(db,{scope,interests,exclude:x.exclude,ttl:900,len:30},now,user).item
}
 if(x.op==='dailyLimit'){
 check(x.limit===null||Number.isSafeInteger(x.limit)&&x.limit>=0,'每日邀约上限需为非负整数')
 db.dailyLimits??={}
 db.dailyLimits[user]=x.limit
 return
 }
if(x.op==='makeLink'||x.op==='claimLink'){
  const ts=db.tickets??={};
  for(const [id,t] of Object.entries(ts))if(t.exp<=now)delete ts[id];
  if(x.op==='makeLink'){
    check(Object.values(ts).filter(t=>t.owner===user).length<5,'已有五份待领取的邀约，请稍后再试');
    const task=str(x.task,110),kind=str(x.kind,10),where=str(x.where,36);
    const {when,len,ttl}=x;
    check(Number.isInteger(when)&&when>now&&when<=now+31536000000,'请选择未来一年内的时间');
    check(Number.isInteger(len)&&len>=5&&len<=480,'请填写5至480分钟的时长');
    check([30,300,900,3600,86400].includes(ttl),'请选择有效期');
    check(typeof x.fixed==='boolean','请选择是否固定');
    const id=crypto.randomUUID();
    ts[id]={owner:user,task,kind,where,when,len,ttl,fixed:x.fixed,approved:false,mode:'live',exp:Math.min(when,now+ttl*1000)};
    return {id};
  }
  const id=x.ticket;
  check(typeof id==='string'&&/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(id)&&Object.hasOwn(ts,id),'请检查邀约码，链接可能已过期或已领取');
  const t=ts[id];
  check(t.exp>now,'请使用未过期票据');
  check(t.owner!==user,'请让朋友领取这份邀约');
  check(!conflict(db,t.owner,t.when,t.len)&&!conflict(db,user,t.when,t.len),'请更换无冲突的时间');
  const {owner,exp,...a}=t; const r=ask(db,{...a,peer:user},owner,now,exists);
  delete ts[id];
  return r;
}
if(x.op==='matching'){
 const area=str(x.area,20),at=x.at?str(x.at,5):'';
 check(['不限','学习','运动','生活','社交','其他'].includes(x.interest),'请选择兴趣');
 check(!at||/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(at),'请填写有效的偏好时间');
 return(db.matching??={})[user]={on:x.on===true,area,interest:x.interest,at};
}
if(x.op==='new'&&x.match===true){
 check(x.mode==='live','请选择真人邀约');
 const M=db.matching||{},area=str(x.area,20),mins=s=>+s.slice(0,2)*60+ +s.slice(3),t=mins(hm(x.when));
 let top=-Infinity,c=[];
 for(const id of x.matchId?[x.matchId]:Object.keys(M)){
  const m=M[id];
  if(id===user||!m?.on||!db.profiles[id]||m.area!==area||!exists(id)||dailyInvites(db,id,now).full||conflict(db,id,x.when,x.len)||db.items.some(i=>['done','wait','yes'].includes(i.state)&&i.people.includes(user)&&i.people.includes(id)))continue;
  const s=(m.interest===x.kind?2880:m.interest==='不限'?1440:0)-(m.at?Math.abs(mins(m.at)-t):720);
  if(s>top){top=s;c=[id]}else if(s===top)c.push(id);
 }
 check(c.length,'未找到合适的同行同学，请换个时间或稍后再试');
 return ask(db,{...x,peer:c[Math.random()*c.length|0]},user,now,exists,plan);
}
if(x.op==='new')return ask(db,x,user,now,exists,plan)
 const r=db.items.find(t=>t.id===x.id),k=r?.people.indexOf(user)
 check(r&&k>=0,'未找到这条约定')
 check(r.state!=='late','已过期，不能再确认')
 check(r.rev===x.rev||x.op==='confirm'&&r.rev===x.rev+1&&r.state==='wait'&&r.votes[1-k]&&!r.votes[k]&&r.log.at(-1).by===1-k)
 if(x.op==='change'){
check(r.mode!=='virtual','选择协商对象')
 if(x.auto)check(r.rev===2&&r.mode==='live'&&k===1&&r.state==='wait'&&!r.fixed,'主人请手动改约')
 check(r.state==='wait'||r.state==='yes'&&r.when>now)
 propose(db,r,x,k,now,false,plan);return r
 }
 if(x.op==='done'||x.op==='cancel'){
 check(r.state==='yes')
 if(x.op==='done')check(now>=r.when,'到达约定时间后才能标记完成')
 finish(r,now,x.op,k,x.op==='done'?['主人打勾啦！今天又办成一件事！','主人勾好了，我把这件小事收进日记。','主人已标记完成，记录已归档。'][tone(r.pets[k].i)]:'已取消这项日程。');return r
 }
 check(r.state==='wait','提议已结束')
 if(x.op==='withdraw'){check(r.votes[k]);finish(r,now,'cancel',k,'主人已撤回邀请。');return r}
 if(x.op==='decline'){finish(r,now,'no',k,replies[tone(r.pets[k].i)][2]);return r}
 check(x.op==='confirm'&&!r.votes[k],'请勿重复确认')
 check(!conflict(db,user,r.when,r.len,r.id),'日程冲突，请重新协商')
 const final=r.mode!=='live'||r.votes[1-k]
 if(final)check(r.people.every(u=>!conflict(db,u,r.when,r.len,r.id)),'一方已有其他安排，请重新协商')
 r.votes[k]=true
 const yes=time(r.when)
 log(r,now,k,r.mode==='solo'?'主人确认了备忘。':[
 `好耶，主人点头啦！${yes}，${r.where}见！`,
 `刚问过主人，${yes} 可以的。我们在${r.where}见，慢慢来。`,
 `主人已确认。最终安排为 ${yes}，${r.where}，${r.len} 分钟。`,

 ][tone(r.pets[k].i)],{event:'confirm'})
 if(final)finish(r,now,'yes',-1,'约定生效，已加入日程。')
 return r
}
function view(db,user,now=Date.now()){
 const items=db.items.filter(r=>r.mode!=='solo'&&r.pets.length===2&&r.people.includes(user)).map(({people,...r})=>({...r,me:people.indexOf(user)}))
return {now,items,pet:db.profiles[user]||null,daily:dailyInvites(db,user,now),matching:db.matching?.[user]||null}
}
return {conflict,tone,invite,day,hm,time,status,forms,replies,bots,create,act,view,expire}
})()
if(typeof module!=='undefined')module.exports=TT

