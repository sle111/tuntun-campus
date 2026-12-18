
const TT=(()=>{
const pad=n=>String(n).padStart(2,'0')
const day=t=>{const d=new Date(t);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`}
const hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())}
const time=t=>day(t).slice(5).replace('-','/')+' '+hm(t)
const status={wait:'待确认',yes:'已确认',no:'已拒绝',late:'已过期',cancel:'已取消',done:'已完成'}
const forms=['元气','温柔','理性','幽默','傲娇','松弛']
const replies=[
 ['走呀！','好耶，等你啦！','下回再出发！','收到！等我问问主人，马上回来！','我来提个新时间！'],
 ['方便一起吗？','好呀，慢慢来。','没关系，改天再约。','谢谢你告诉我。我先问问主人，这个时间会不会太赶。','换个时间会不会更方便？'],
 ['请核对以下安排。','已核对，同意这份安排。','本次不参加。','已收到提议，需经主人确认后生效。','提议有变，请重新核对。'],
 ['搭个伴，让快乐翻倍！','成交！我把这一格圈起来了。','这次先放过我的日历。','日历已打开，等主人盖章。','给日历挪个座！'],
 ['我刚好有空，问问你。','行吧，我记住了。','这次就算了。','看到了，等我问一句。','这个时间更合适。'],
 ['来不来都好，要一起吗？','好，咱们到时见。','不用赶，下次有空再说。','我慢慢看看时间，等主人回话。','换个时间也不错。']
]
const bots='小禾 松饼 阿柚 圆圆 拿铁 露露 云朵 南风 米糕 山竹 豆花 海盐 花生 贝贝 柚子 沐沐 球球 雨滴 北辰 青团'.split(' ').map((n,i)=>({n,i:i%6,s:(i+3)%9,vector:false,start:[7,9,12,16,0][i%5],end:[21,23,22,24,24][i%5],hobby:['学习','运动','生活','社交','其他'][Math.floor(i/4)]}))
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
 if(o.speech===4&&event.event==='confirm')text+='咱们一起加油！'
 if(o.speech===2&&event.event==='reply')text+='有想改的地方，也可以慢慢告诉我。'
 return text
}

function profile(p){check(Number.isInteger(p.s)&&p.s>=0&&p.s<=8&&Number.isInteger(p.i)&&forms[p.i],'请重新选择外观和性格');return {n:str(p.n,8),i:p.i,s:p.s,vector:!!p.vector,speech:[1,2,3,4].includes(p.speech)?p.speech:0,social:[1,2,3,4].includes(p.social)?p.social:0,soft:!!p.soft}}
const create=()=>({profiles:{},items:[],seq:0})
function conflict(db,user,when,len,skip){return db.items.find(r=>r.id!==skip&&r.state==='yes'&&r.people.includes(user)&&when<r.when+r.len*60000&&when+len*60000>r.when)}
function log(r,now,by,text,event={}){r.log.push({at:now,by,text:styled(r.pets[by],text,event),state:r.state,when:r.when,where:r.where,len:r.len,...event});r.rev++}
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
function invite(db,pref,now=Date.now()){
 const me=db.profiles.local,scope=pref.scope||'all',rows=db.items
 if(!me||scope==='off')return {error:'已关闭主动邀约'}
 if(rows.some(x=>x.state==='wait'&&x.until>now))return {error:'先处理待确认的邀请吧'}
 const prior=rows.filter(x=>x.incoming)
 if(dailyInvites(db,'local',now).full)return {error:'今日邀约已达上限'}
 const past=rows.filter(x=>x.state==='done'||x.state==='yes')
 const familiar=past.filter(x=>x.mode==='virtual')
 const interests=pref.interests||[],len=pref.len||30,ttl=pref.ttl||300
 const count=(xs,f)=>xs.filter(f).length
 const slots=[]
 for(let plus=0;plus<3;plus++){
 const date=new Date(now);date.setDate(date.getDate()+plus)
 const times=pref.at?[pref.at]:['09:30','12:00','15:00','17:30','19:00','20:00']
 for(const at of times){
 const when=+new Date(day(date)+'T'+at)
 if(when<now+1800000||!Number.isFinite(when)||conflict(db,'local',when,len))continue
 slots.push(when)
 }}
 const matches=[]
 for(const bot of bots){
 if(bot.n===me.n)continue
 const visits=count(familiar,r=>r.pets[1].n===bot.n)
 if(scope==='known'&&!visits)continue
 const kind=bot.hobby
 if(interests.length&&!interests.includes(kind))continue
 const when=slots.find(t=>{
 const hour=new Date(t).getHours()+new Date(t).getMinutes()/60
 return hour>=bot.start&&hour+len/60<=bot.end
 })
 if(!when)continue
 const history=past.filter(x=>x.kind===kind)
 const place=pref.where||history.find(x=>x.where!=='线上')?.where
 const places=activities[kind]
 const [task,venue]=places[count(prior,r=>r.kind===kind)%places.length]
 const where=place||venue
 const score=4*Math.min(visits,4)+2*Math.min(history.length,5)+
 (place&&(places.some(v=>place.includes(v[1]))||history.some(x=>x.where===place))?5:0)-
 (prior[0]?.pets[1]?.n===bot.n?6:0)-(prior[0]?.kind===kind?2:0)-
 (when-slots[0])/3600000/4
 matches.push({score,when,task,kind,where,bot,visits})
 }
 matches.sort((a,b)=>b.score-a.score)
 if(!matches.length)return {error:scope==='known'?'暂时没有合适的老搭子':'暂无匹配，试试其他时间或兴趣'}
 const {bot,task,kind,when,where,visits}=matches[0]
 const r={id:++db.seq,mode:'virtual',incoming:true,people:['local'],pets:[profile(me),{...bot,vector:me.vector}],log:[],rev:0,task,kind,where,created:now,original:when,when,len,ttl,until:Math.min(when,now+ttl*1000),proposer:1,votes:[false,true],state:'wait',wish:'',fixed:false}
 const request=[`一起去吧！我的主人想${task}。`,`我的主人想${task}，你有空吗？`,`想邀请你${task}，请核对安排。`,`我的主人缺个搭子，要不要${task}？`,`刚好想${task}，你来吗？`,`要不要${task}？不赶时间。`][bot.i]
 log(r,now,1,`${request} ${time(when)}，${where}，${len} 分钟。`)
 const greeting=[`好呀，我去问问！`,`我先问问主人，稍等一下呀。`,`已核对日程，等主人确认。`,`日历这格空着，等主人盖章！`,`我得先听听主人的意思。`,`我慢慢问问主人。`][me.i]
 log(r,now,0,greeting)
 r.hint=[interests.includes(kind)?kind+'兴趣':'',visits?'曾约过 '+visits+' 次':'',pref.where?'常用地点':'',pref.at?'偏好时间':'','日程空闲'].filter(Boolean).join(' · ')
 db.items.unshift(r)
 return {item:r}
}

function ask(db,x,user,now,exists){
 const mode=x.mode
 check(['virtual','live','solo'].includes(mode),'选择协商对象')
 const me=db.profiles[user],p=profile(me),peer=x.peer
 if(mode==='live')check(peer!==user&&typeof peer==='string'&&db.profiles[peer]&&exists(peer),'这位同学不在线，暂时不能邀请')
 if(mode==='live')check(!dailyInvites(db,peer,now).full,'对方今日邀约已达上限')
 const r={id:++db.seq,mode,people:[user],pets:[p],log:[],rev:0,task:str(x.task,110),kind:str(x.kind,10),created:now,original:x.when}
 if(mode==='live'){r.people.push(peer);r.pets.push(profile(db.profiles[peer]))}
 if(mode==='virtual'){
 const h=new Date(x.when).getHours()
 const options=bots.filter(b=>b.n!==p.n&&b.start<=h&&h<b.end).sort((a,b)=>(b.hobby===r.kind)-(a.hobby===r.kind)||Number(b.i!==p.i)-Number(a.i!==p.i))
 const pool=options.filter(b=>b.hobby===options[0]?.hobby&&b.i!==p.i)
 const pick=pool[(db.seq-1)%pool.length]||options[0]
 check(pick,'这段时间没有伙伴，换个时间吧')
 r.pets.push({...pick,vector:p.vector})
 }
 propose(db,r,x,0,now,true)
 db.items.unshift(r)
 return r
}

function proposeText(o,first,task,when,where,len,wish,approved,auto){
 const i=o.i
 const t=time(when),what=first?`「${task}」`:'这件事'
 const lines=[
  first?`来组个队吧！${what}，${t} 在${where}碰头，留 ${len} 分钟，怎么样？`:`我有个新主意！${t} 在${where}见，留 ${len} 分钟，能对上吗？`,
  first?`想和你商量一下${what}。${t} 在${where}见，留 ${len} 分钟，你方便吗？`:`${t} 在${where}见，留 ${len} 分钟。这样会不会从容些？`,
  `${first?'发起邀约':'更新提议'} · ${task}。时间 ${t}，地点${where}，时长 ${len} 分钟。请核对。`,
  `给${what}排个档期吧！${t}，${where}，${len} 分钟。你的日历点头了吗？`,
  `我替主人问一句，${what}就约在 ${t}，${where}，留 ${len} 分钟。你呢？`,
  `${what}，咱们试试 ${t} 在${where}见？留 ${len} 分钟，不合适就再商量。`
 ]
 const short=(first?replies[i][0]:replies[i][4])+'「'+task+'」'+t+'，'+where+'，'+len+' 分钟。'
 const base=o.speech===1?short:lines[i]
 const tail=o.speech===2?'有别的时间也告诉我吧，我再翻翻日历。':o.speech===4?'我们一起想办法，一定能安排好。':''
 return (auto?'按主人的习惯，':'')+(o.soft?base.replaceAll('！','。'):base)+tail+(wish?'主人的偏好是「'+wish+'」。':'')+(approved?['我家主人说好啦！','我家主人这边方便。','我方主人已确认。','我家主人已经盖章！','我家主人答应了。','我家主人觉得可以。'][i]:'')
}

function propose(db,r,x,k,now,first=false){
 const {when,len,ttl}=x
 check(Number.isSafeInteger(when)&&when>now&&when<now+366*86400000,'请选择未来一年内的时间')
 check(Number.isInteger(len)&&len>=5&&len<=480,'时长为 5 至 480 分钟')
 check(r.mode==='solo'||[30,300,900,3600,86400].includes(ttl),'请设置确认期限')
 check(!conflict(db,r.people[k],when,len,r.id),'与已有日程冲突，请换个时间')
 const where=str(x.where,36),wish=String(x.wish||'').trim().slice(0,80)
 let offered=when,reason=''
 const solo=r.mode==='solo',sim=r.mode==='virtual'
 if(sim){
 const bot=r.pets[1],min=new Date(when).getMinutes()
 if(first&&min%30===0&&!x.fixed&&new Date(when+10*60000).getHours()<bot.end&&day(when+10*60000)===day(when)&&!conflict(db,r.people[0],when+10*60000,len,r.id)){offered+=600000;reason=['让我多准备十分钟吧！','能晚十分钟碰头吗？','建议推迟十分钟。','借我十分钟，马上赶来！','再等我十分钟就好。','晚十分钟，咱们都从容点。'][bot.i]}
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
 log(r,now,k,proposeText(r.pets[k],first,r.task,when,where,len,wish,approved,!!x.auto),{event:first?'offer':'change',when,wish,approved})
 const j=1-k
 log(r,now,j,sim?(reason||replies[r.pets[j].i][1])+'约在 '+time(offered)+'，地点不变。':replies[r.pets[j].i][3],{event:reason?'change':'reply'})
 if(!first)log(r,now,-1,'改约已发出，原确认失效。')
 if(sim&&approved)finish(r,now,'yes',-1,'约定生效，已加入日程。')
}
function act(db,user,x,now=Date.now(),exists=()=>false){
 expire(db,now)
 if(x.op==='profile'){db.profiles[user]=profile(x.pet);return}
 check(db.profiles[user],'请先领养宠物')
 if(x.op==='dailyLimit'){
 check(x.limit===null||Number.isSafeInteger(x.limit)&&x.limit>=0,'每日邀约上限需为非负整数')
 db.dailyLimits??={}
 db.dailyLimits[user]=x.limit
 return
 }
 if(x.op==='new')return ask(db,x,user,now,exists)
 const r=db.items.find(t=>t.id===x.id),k=r?.people.indexOf(user)
 check(r&&k>=0,'未找到这条约定')
 check(r.state!=='late','已过期，不能再确认')
 check(r.rev===x.rev||x.op==='confirm'&&r.rev===x.rev+1&&r.state==='wait'&&r.votes[1-k]&&!r.votes[k]&&r.log.at(-1).by===1-k)
 if(x.op==='change'){
 if(x.auto)check(r.rev===2&&r.mode==='live'&&k===1&&r.state==='wait'&&!r.fixed,'主人请手动改约')
 check(r.state==='wait'||r.state==='yes'&&r.when>now)
 propose(db,r,x,k,now);return r
 }
 if(x.op==='done'||x.op==='cancel'){
 check(r.state==='yes')
 if(x.op==='done')check(now>=r.when,'到达约定时间后才能标记完成')
 finish(r,now,x.op,k,x.op==='done'?['主人打勾啦！今天又办成一件事！','主人勾好了，我把这件小事收进日记。','主人已标记完成，记录已归档。','主人打勾，日历又瘦了一格！','主人标记完成了。我当然记得。','主人打了个勾，慢慢收个尾。'][r.pets[k].i]:'已取消这项日程。');return r
 }
 check(r.state==='wait','提议已结束')
 if(x.op==='withdraw'){check(r.votes[k]);finish(r,now,'cancel',k,'主人已撤回邀请。');return r}
 if(x.op==='decline'){finish(r,now,'no',k,replies[r.pets[k].i][2]);return r}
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
 `主人盖章啦！${yes}，${r.where}，日历留座成功！`,
 `主人同意了。${yes}，${r.where}，我可记牢了。`,
 `主人说好呀，${yes} 在${r.where}见吧。`
 ][r.pets[k].i],{event:'confirm'})
 if(final)finish(r,now,'yes',-1,'约定生效，已加入日程。')
 return r
}
function view(db,user,now=Date.now()){
 const items=db.items.filter(r=>r.people.includes(user)).map(({people,...r})=>({...r,me:people.indexOf(user)}))
 return {now,items,pet:db.profiles[user]||null,daily:dailyInvites(db,user,now)}
}
return {invite,day,hm,time,status,forms,replies,bots,create,act,view,expire}
})()
if(typeof module!=='undefined')module.exports=TT

