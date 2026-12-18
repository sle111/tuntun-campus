
const $=id=>document.getElementById(id),app=$('app'),types=TT.forms
const voice=['好耶！今天一起去哪儿？','慢慢说，我在听呢。','今天的安排，我们逐项核对。','今天也来点快乐的正事？','才没在等你呢，说吧。','不着急，今天想做点什么？']
const {hm,day,time}=TT,slot=+location.hash[1]||0,token=location.hash.slice(3),online=false
const key='tt16.v3.'+(online?'seat'+slot:'local'),modes={invite:'约同学',solo:'自己记'}
let box=JSON.parse(localStorage.getItem(key)||'{}')
box={uid:Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join(''),prefs:{len:30,ttl:300},stars:{},notes:{},db:TT.create(),...box}
TT.act(box.db,'local',{op:'profile',pet:{...box.db.profiles.local,...Campus.profile()}})
const save=()=>localStorage.setItem(key,JSON.stringify(box))
save()
const randomName=old=>{let list='桃酥 小满 乌龙 阿橘 星河 圆宝 麦麦 椰果 江江 吱吱 芝麻 云吞 果冻 团子 蓝莓 糖糕 小雨 栗子 皮皮 泡芙 荔枝 初七'.split(' ').filter(v=>v!==old);return list[Math.floor(Math.random()*list.length)]}
let pet=null,editing={s:slot,i:slot,n:randomName(),vector:false},m=0,page='',items=[],peers=[],offset=0,busy=false,timer,chosen='invite',task='',kind='学习',current,backTo='inbox',draft,privacy=false,change=null,filterDay='',needle='',onlyStar=false,tag='',month='',week=false,selectedDay='',linkOK=true
const now=()=>Date.now()+offset,today=()=>day(now()),tomorrow=(n=1,base=now())=>{let d=new Date(base);d.setDate(d.getDate()+n);return day(d)}
function note(v){clearTimeout(timer);$('error').textContent=v;timer=setTimeout(()=>$('error').textContent='',3100)}
const shorten=(s,n)=>[...s].length>n?[...s].slice(0,n-1).join('')+'…':s
const topics={
 学习:['约人一起自习','找口语搭子','复习高数','互改论文','组队做项目','练习答辩'],
 运动:['约羽毛球','操场夜跑','骑行东湖','一起健身','练八段锦','约乒乓球'],
 生活:['帮我带饭','帮忙取快递','借一把伞','拼车回校','一起买菜','借充电宝'],
 社交:['找饭搭子','去看展','约拍毕业照','社团排练','周末桌游','一起逛夜市'],
 其他:['交换闲书','帮忙搬宿舍','一起做志愿者','帮忙喂猫','找人测小程序','提醒我交材料']
}
const classify=t=>Object.keys(topics).find(k=>topics[k].some(x=>t.includes(x)))||(/自习|学习|作业|考试|图书馆|背书|论文/.test(t)?'学习':/球|健身|操场|运动|跑步/.test(t)?'运动':/吃饭|食堂|快递|带饭|借/.test(t)?'生活':/约拍|桌游|电影|排练/.test(t)?'社交':'其他')
function parse(t){
 const pref=box.prefs,ref=new Date(now()),def=new Date(Math.ceil((now()+1800000)/1800000)*1800000)
 let d=/大后天/.test(t)?tomorrow(3):t.includes('后天')?tomorrow(2):t.includes('明天')?tomorrow():t.includes('今天')||t.includes('今晚')?today():''
 const wk=t.match(/(下)?(?:周|星期)([一二三四五六日天])/),date=t.match(/(?:(\d{4})[-年])?(\d{1,2})[月/-](\d{1,2})/)
 if(wk){let diff=('日一二三四五六天'.indexOf(wk[2])||7)-(ref.getDay()||7);d=tomorrow(diff+(wk[1]||diff<0?7:0))}
 if(date)d=day(new Date(+(date[1]||ref.getFullYear()),+date[2]-1,+date[3]))
 let txt=t.replace(/([一二两三四五六七八九十]{1,3})(?=[点时])/g,(_,s)=>{const val=x=>'零一二三四五六七八九'.indexOf(x.replace('两','二'));let [l,r]=s.split('十');return r===undefined?val(l):10*(l?val(l):1)+(r?val(r):0)})
 const found=txt.replace(/\d+小时/g,'').match(/(\d{1,2})\s*(?:[:：点]|时(?!长|间))\s*(半|\d{1,2})?/),period=txt.match(/凌晨|明早|早上|上午|中午|下午|晚上|今晚|明晚|傍晚/)
 if(t.includes('明晚'))d=tomorrow()
 if(t.includes('明早'))d=tomorrow()
 let at=pref.at||hm(def)
 if(found||period){
 let h=found?+found[1]:/早|上午/.test(txt)?9:/中午/.test(txt)?12:/下午/.test(txt)?15:19
 if(h<12&&(/下午|晚/.test(txt)||/中午/.test(txt)&&h<5))h+=12
 at=String(h).padStart(2,'0')+':'+String(found?.[2]==='半'?30:+found?.[2]||0).padStart(2,'0')
 }
 if(!d)d=new Date(today()+'T'+at).getTime()<=now()?tomorrow():today()
 let place=t.match(/(?:在|到|去)([^，。！、,\s]{1,16}?)(?:碰头|见面|见|一起|集合|自习|打球|吃饭|读书|学习|[，。！、,\s]|$)/)?.[1]||t.match(/图书馆(?:[东南西北]?门口)?|操场|体育馆|[一二三]?食堂|篮球场|校门口/)?.[0]
 const len=t.match(/(\d+)\s*(分钟|小时)/)
 return {task:t,kind:classify(t),mode:chosen,peer:'',date:d,at,where:place||pref.where||'线上',len:len?+len[1]*(len[2]==='小时'?60:1):pref.len,ttl:pref.ttl,fixed:!!(pref.fixed||found),wish:pref.wish||'',share:false}
}
function byName(r,k){return k===-1?'日程':r.pets[k].n}
function buddy(r){return r.pets[1-r.me]}
const titleOf=r=>(r.incoming?'模拟邀约':modes[r.mode==='solo'?'solo':'invite'])+(buddy(r)?' · '+buddy(r).n:'')
const badgeOf=r=>r.state==='wait'&&r.votes[r.me]?'等对方确认':r.state==='wait'&&r.prior?'改约待确认':TT.status[r.state]
function learned(){
 const groups=new Map()
 for(let r of items.filter(r=>['yes','done'].includes(r.state))){const k=r.where+' '+hm(r.when);groups.set(k,(groups.get(k)||0)+1);if(groups.get(k)>=2)return r}
}

function narrative(r){
 const o=r.pets[r.me],other=buddy(r),b=other?.n
 const first=r.log[0],last=r.log.at(-1),i=o.i,us=r.me===0&&!r.incoming
 const moment=t=>day(t)===day(last.at)?hm(t):time(t)
 const started=moment(r.created),end=hm(last.at),initial=moment(r.original),final=moment(r.when)
 const confirmed=r.log.findLast(l=>l.state==='yes'&&l.by===-1)
 const agreed=confirmed?moment(confirmed.at):''
 const who=last.by===r.me?'你':byName(r,last.by)+'的主人'
 const edits=r.log.filter(l=>l.event==='change')
 const originalPlace=first.where||r.where
 const changed=r.original!==r.when||originalPlace!==r.where||first.len!==r.len
 const adjust=edits.at(-1)
 const fromMe=adjust?adjust.by===r.me:null
 const speaker=edits.length>1||fromMe===null?'我们':fromMe?'我':b
 const change=[]
 if(r.original!==r.when)change.push(`时间从 ${initial} 改到 ${final}`)
 if(originalPlace!==r.where)change.push(`地点从${originalPlace}换到${r.where}`)
 if(first.len!==r.len)change.push(`时长从 ${first.len} 改为 ${r.len} 分钟`)
 const topic=shorten(r.task,30),target=`${final}，${r.where}，${r.len} 分钟`
 const settled=`${agreed}，约定生效`
 const diff=Math.round((r.when-r.original)/60000)
 const shift=diff&&Math.abs(diff)<1440?(diff>0?'推迟 ':'提前 ')+Math.abs(diff)+' 分钟':''
 const intro=us?[
  `${started}，接到「${topic}」这件差事，我就冲去找${b}啦！`,
  `${started}，你托我问问「${topic}」的事。我轻声问${b}，${initial} 方便吗？`,
  `${started}，我向${b}发出「${topic}」邀约。原定 ${initial}，${originalPlace}，${first.len} 分钟。`,
  `${started}，我带着你的委托，去敲了敲${b}的日历。`,
  `${started}，我替你问了${b}。原定 ${initial}，我记得清清楚楚。`,
  `${started}，我和${b}慢慢聊起你的安排，先提了 ${initial}。`
 ]:[
  `${started}，${b}来约你啦！我赶紧接住这份邀请。`,
  `${started}，${b}来问你有没有空。原先想约在 ${initial}，我先替你记下了。`,
  `${started}，收到${b}的邀请。原定 ${initial}，${originalPlace}，${first.len} 分钟。`,
  `${started}，${b}给你的日历递来一张小纸条。`,
  `${started}，${b}来约你了。我可没替你擅自答应。`,
  `${started}，${b}想约你，咱们就慢慢商量。`
 ]
 const ending=[
  `${end}，${who}打了个勾。好耶，这一格要画颗大星星！`,
  `${end}，${who}轻轻打了个勾。我把这段小小的约定夹在今天这一页。`,
  `${end}，${who}标记完成。时间记录已归档。`,
  `${end}，${who}打勾。这件事从日程搬进日记，搬家成功！`,
  `${end}，${who}打勾了。好吧，这一页我会好好留着。`,
  `${end}，${who}打了个勾。合上这一页，歇一会儿吧。`
 ][i]
 const delta=change.join('，')
 const source=edits.length>1?`我们来回调整了 ${edits.length} 次`:fromMe===true?'我提了个新安排':fromMe===false?`${b}提了个新安排`:'我们又商量了一下'
 const justTime=change.length===1&&shift&&fromMe===false&&edits.length===1
 const replyTime=adjust&&edits.length===1?moment(adjust.at)+'，':''
 const revised=changed?[
  justTime?`${replyTime}${b}想${shift}，${initial} 变成了 ${final}。我差点就喊“好呀”，又把小鳍收了回来。得先问你！`:`${source}，${delta}。我赶紧把旧安排划掉，免得跑错啦！`,
  justTime?`${replyTime}${b}想${shift}。我怕你赶得太急，先把 ${final} 这个时间带回来，等你点头。`:`${source}，${delta}。我把两份安排又对了一遍，怕你白跑一趟。`,
  `${replyTime}${speaker}${edits.length>1?`共调整 ${edits.length} 次`:'提出调整'}。${delta}${justTime?`，${shift}`:''}。`,
  `${source}，${delta}。好，橡皮擦今天也上班了！`,
  `${source}，${delta}。旧的那一版可不能算数。`,
  `${source}，${delta}。这样也好，咱们就照新的来。`
 ]:[
  `嘿，${initial} 这个点定下来了！`, `最后还是约在 ${initial}，我把地点也一起记好了。`,
  `最终时间、地点和时长与最初提议一致。`, `日历里的 ${initial} 这一格，顺利拿下！`,
  `最后就定在 ${initial}。瞧，我没记错吧。`, `时间定在 ${initial}，就按原来的节奏。`
 ]
 const outcome=[
  `${agreed}，约好啦！${r.where}，${r.len} 分钟，我把它圈进日历。`,
  `${agreed}，这才约定下来。我在日历上留出 ${r.len} 分钟，记好碰头的地方是${r.where}。`,
  `${settled}。${target}。`,
  `${agreed}，日历盖章！${r.where}，${r.len} 分钟，安排得明明白白。`,
  `${agreed} 才算约好。${r.where}，${r.len} 分钟，我已经圈好了。`,
  `${agreed}，这件事定下来了。${r.where}，留出 ${r.len} 分钟就好。`
 ]
 const solo=[
  `${started}，你交给我一件事。我把「${topic}」在日历上圈了起来！`,
  `${started}，你想记下「${topic}」。我给它留了一个安安静静的位置。`,
  `${started}，我录入个人日程「${topic}」。`,
  `${started}，「${topic}」在你的日历里领到了座位。`,
  `${started}，你说要记下「${topic}」。我当然没忘。`,
  `${started}，我们把「${topic}」放进了日历。`
 ]
 const request=first.wish&&us?'「'+shorten(first.wish,24)+'」':''
 const extra=request?[`还有${request}，我也捎上啦！`,`你说的${request}，我也特意提了。`,`附加偏好为${request}。`,`小纸条上还写了${request}。`,`${request}，没忘。`,`也提了一句${request}。`][i]:''
 const moved=other&&us&&originalPlace!==r.where&&change.length===1
 const opening=moved?[
  `${started}，我一见到「${topic}」就来劲了！先问${b}，${initial} 在${originalPlace}见好不好？`,
  `${started}，我替你问${b}，${initial} 去${originalPlace}方不方便。`,
  `${started}，我向${b}提交了「${topic}」安排。时间 ${initial}，地点${originalPlace}，时长 ${first.len} 分钟。`,
  `${started}，我把「${topic}」这张小纸条递给${b}，上面写着 ${initial}，${originalPlace}。`,
  `${started}，我替你和${b}约「${topic}」。我记得，最初写的是 ${initial}，${originalPlace}。`,
  `${started}，我和${b}聊起「${topic}」。先问了问 ${initial} 去${originalPlace}怎么样。`
 ][i]:intro[i]
 const closing=moved?[
  `${end}，${who}打勾啦！嘿，今天最要紧的就是记牢那个新地点！`,
  `${end}，${who}打了个勾。这下，我可以放心把这一页收好了。`,
  `${end}，${who}标记完成。本次只调整了地点，时间和时长不变。`,
  `${end}，${who}打了勾。地点搬了家，时间倒是一步没挪。`,
  `${end}，${who}打勾了。你看，我就说新地点忘不了吧。`,
  `${end}，${who}打了个勾。换个地方也好，今天就记到这里吧。`
 ][i]:ending
 const story=other?[opening+extra,revised[i],outcome[i],closing]:[solo[i],...(changed?[delta+'。']:[]),`安排在 ${target}。`,ending]
 const d=(r.sample?box.personal:box.byEntry?.[r.id+':'+r.created])||{}
 const {address}=interpret(d)
 if(o.speech===1){
  story[0]=started+'，'+(other?(us?'我约了'+b:b+'约我'):'记下')+'「'+topic+'」。'+extra
  if(other)story[1]=changed?delta+'。':'安排没变。'
  story[story.length-2]=(other?settled+'。':'')+target+'。'
 }
 if(address)story[0]=address+'，'+story[0]
 story[story.length-1]=say(o,story.at(-1),d,true)
 const safe=[
  '今天又收下一颗小星星！这件事已经打勾啦。','这件小事已经做完了。我想把它轻轻收好。','事项已完成，记录已归档。','日历瘦了一格，日记厚了一页。','哼，完成的这一页我才不会忘。','今天的事慢慢做完了，可以歇一会儿了。'
 ][i]
 return {o,buddy:other,sample:r.sample,stamp:day(last.at).replaceAll('-','/'),vals:[r.task],decision:true,story,outcome:badgeOf(r),safe,clock:time(last.at)}
}

// Preview the selected pet's voice without adding events to the user's schedule.
let previewKey='',previews=[]
function diaryExamples(){
 if(!pet)return []
 const k=JSON.stringify(pet)
 if(k===previewKey)return previews
 if(!box.sampleDay){box.sampleDay=tomorrow(-1);save()}
 const clock=at=>+new Date(box.sampleDay+'T'+at)
 const scenes=[
  {task:'图书馆自习',kind:'学习',where:'图书馆南门',time:'15:00',newTime:'15:20',len:60,at:'13:05',friend:'阿柚',s:3,i:2},
  {task:'羽毛球练习',kind:'运动',where:'东区体育馆',time:'18:30',newPlace:'西区球馆',len:45,at:'16:40',friend:'小禾',s:2,i:0}
 ]
 previews=scenes.map((scene,index)=>{
  const db=TT.create(),at=clock(scene.at)
  const peer={n:scene.friend===pet.n?'松饼':scene.friend,s:scene.s===pet.s?(scene.s+1)%9:scene.s,i:scene.i,vector:pet.vector}
  TT.act(db,'me',{op:'profile',pet},at)
  TT.act(db,'peer',{op:'profile',pet:peer},at)
  const offer={op:'new',mode:'live',peer:'peer',task:scene.task,kind:scene.kind,where:scene.where,when:clock(scene.time),len:scene.len,ttl:900,approved:true}
  const r=TT.act(db,'me',offer,at,()=>true)
  TT.act(db,'peer',{...offer,op:'change',id:r.id,rev:r.rev,when:clock(scene.newTime||scene.time),where:scene.newPlace||scene.where},at+120000)
  TT.act(db,'me',{op:'confirm',id:r.id,rev:r.rev},at+240000)
  TT.act(db,'me',{op:'done',id:r.id,rev:r.rev},r.when+r.len*60000)
  return {...TT.view(db,'me').items[0],sample:true,id:-index-1}
 })
 previewKey=k
 return previews
}

const chip=(v,att,sel)=>`<button ${att} aria-pressed="${sel}" class="${sel?'sel':''}">${v}</button>`
const label=o=>o.vector?'矢量插画':'毛绒插画 · AI 生成'

let personalDraft={},personalOpen=false
const ways=['随性格','简洁','话痨','爱用表情','喜欢鼓励'],manners=['随性格','主动','慢热','谨慎','热情']
function interpret(d){
 const t=d.desc||''
 const speech=d.speech||(/简洁|简短|少说|短句|精简/.test(t)?1:/话痨|多聊|多说|多讲|健谈/.test(t)?2:/鼓励|打气|加油/.test(t)?4:/表情|可爱|emoji/i.test(t)?3:0)
 const social=d.social||(/主动|积极/.test(t)?1:/慢热|害羞|内向/.test(t)?2:/谨慎|小心|稳重/.test(t)?3:/热情|热心|外向/.test(t)?4:0)
 const noEmoji=/(?:不要|不用|不加|别用|少用|不要用|不带|不发|少发|不喜欢|不要加)(?:任何)?(?:表情|emoji)/i.test(t)
 return {speech:noEmoji&&speech===3?0:speech,social,soft:/少用感叹号|不用感叹号|不要感叹号|别用感叹号|语气平静/.test(t),address:d.address||t.match(/叫我[「“]?([\u4e00-\u9fa5a-zA-Z0-9]{1,8})/)?.[1]||'',ending:d.ending||t.match(/(?:句尾加|口头禅是)[「“"]([^」”"]{1,12})[」”"]/)?.[1]||''}
}
function say(o,line,d=box.personal||{},diary=false){
 const style=interpret(d),s=o.speech??style.speech
 if(!diary&&s===1)line=line.split(/(?<=[。！？])/)[0]
 if(s===2)line+=diary?'我还想再翻一遍这一页。':'你的小事，我也想多听一点。'
 if(s===4)line+=diary?'今天的你也很棒！':'我给你加油！'
 if(style.soft)line=line.replaceAll('！','。')
 return (style.address&&!diary?style.address+'，':'')+line+(style.ending?' '+style.ending:'')+(s===3?' 🐬':'')
}
function personalPanel(){
 const d=personalDraft
 const pick=(id,name,values)=>`<label>${name}<select id="${id}">${values.map((v,j)=>`<option value="${j}" ${d[id]===j?'selected':''}>${v}</option>`).join('')}</select></label>`
 return `<details class=personal id=personal ${personalOpen?'open':''}><summary>个性化设定</summary><div>
 ${pick('speech','说话习惯',ways)}${pick('social','社交风格',manners)}
 <label>怎么称呼你<input id=address maxlength=8 placeholder="小满" value="${esc(d.address||'')}"></label>
 <label>专属口头禅<input id=ending maxlength=12 placeholder="冒个泡呀！" value="${esc(d.ending||'')}"></label>
 <label>补充描述<textarea id=desc rows=2 maxlength=100 placeholder="例如：慢热，多鼓励我，少用感叹号">${esc(d.desc||'')}</textarea></label>
 </div></details>`
}
function personalizedPet(){
 const {speech,social,soft}=interpret(personalDraft)
 return {...editing,speech,social,soft}
}
function previewLine(){
 const o=personalizedPet()
 const greet=['','让我先来安排。','我先听听你的想法。','咱们先核对一下时间吧。','真高兴见到你！'][o.social]
 return say(o,o.speech===1&&greet?greet:voice[o.i]+greet,personalDraft)
}
function readPersonal(){
 personalOpen=$('personal').open
 personalDraft={speech:+get('speech'),social:+get('social'),address:get('address'),ending:get('ending'),desc:get('desc')}
 $('previewLine').textContent=previewLine()
}

function adopt(){
 const o=editing
 return `<div class="flex nav"><strong>豚豚日记</strong>${pet?'<button data-go=mine class=bare>取消</button>':''}</div>
 <div class="flex intro"><h1>${pet?'小豚设定':'领一只小江豚'}</h1><div class=switch>${chip('毛绒','data-art=0',!o.vector)}${chip('矢量','data-art=1',o.vector)}</div></div>
 <div class=pets>${pets.map((name,k)=>chip(`${portrait({...o,s:k})}`,'data-skin='+k,o.s===k)).join('')}</div>
 <div class="flex sub"><small>${label(o)}</small><small>0${o.s+1} / 09</small></div>
 <div class=nickname><label for=nickname>昵称</label><input id=nickname maxlength=8 value="${esc(o.n)}" placeholder="最多 8 个字"><button class=bare id=rename>随机取名</button></div>
 <div class=traitTitle>性格</div><div class=types role="group" aria-label="小豚性格">${types.map((v,k)=>chip(v,'data-type='+k,o.i===k)).join('')}</div>
 ${personalPanel()}<p id=previewLine class=phrase>${esc(previewLine())}</p><button id=adopt class="hot full">${pet?'保存设定':'带它回家'}</button>`
}

let pats=0
const responses=[
 ['好痒呀，再来一下！','嗯，你的手暖暖的。','摸摸已收到，心情加一分。','噗！我差点吐了个泡泡。','哼，另一边也要摸。','嗯……这样待着就好。'],
 ['哎呀，脸热热的！','小声告诉你，我也喜欢你。','脸颊温度有点高。','糟糕，脸红藏不住了。','谁、谁害羞了？','让我躲你手心一会儿。'],
 ['有你在，我好多啦！','可以再陪我一小会儿吗？','谢谢，正在慢慢缓过来。','借你的袖口擦擦眼泪。','就靠一下，别笑我。','就这样靠一会儿吧。'],
 ['有啦！灵感冒泡了！','我们一起慢慢想吧。','先把最重要的事挑出来。','刚想到哪儿啦？','嘘，我快想到了。','不急，想法会自己游过来。'],
 ['呼……梦里也在游泳！','晚安呀，梦里见。','休息中，稍后再聊。','在梦里抓到一朵云……','我才没睡着……','呼……再眯五分钟。']
]
const extraPats=[
 ['给你一个小小的拥抱。','来，跟我的小鳍击个掌！'],
 ['别看我，先看那朵云。','悄悄给你一颗小心心。'],
 ['我想挨着你坐。','抱一下就够啦。'],
 ['脑袋里的小齿轮在转呢。','让我再琢磨一会儿。'],
 ['唔……被子别拿走。','梦见你也会游泳了……']
]
function patLine(){
 const index=(pats-1)%3
 return index===0?responses[m][pet.i]:extraPats[m][index-1]
}
function pat(){
 pats++
 $('petLine').textContent=say(pet,patLine())
 const host=$('touch')
 host.querySelectorAll('.bubbles').forEach(el=>el.remove())
 const group=document.createElement('span')
 group.className='bubbles';group.setAttribute('aria-hidden','true')
 group.innerHTML=[1,m,0].map(i=>emblem(i).replace('class=spark','class=bubble')).join('')
 host.append(group)
 setTimeout(()=>group.remove(),1250)
}

function stage(){
 const lines=[voice[pet.i],['嘿嘿，再摸一下嘛！','谢谢你喜欢我呀。','收到夸奖，心情很好。'][pet.i],['有点泄气，抱抱就好！','今天想靠着你待一会儿。','让我安静一小会儿。'][pet.i],['让我转转小脑瓜！','别急，我陪你想想。','我在核对今天的安排。'][pet.i],['电量用光啦，打个盹！','晚安，做个甜甜的梦。','进入休息模式。'][pet.i]]
 return `<button id=touch aria-label="摸摸${esc(pet.n)}">${portrait(pet,m,'large')}${emblem(m)}</button><b>${esc(pet.n)} <small>· ${types[pet.i]}型</small></b><p aria-live="polite" id=petLine>${esc(say(pet,pats?patLine():lines[m]||['','再摸一下吧！','今天想被抱抱。','让我想想。','晚安啦。'][m]))}</p><div class=moods>${mood.map((v,k)=>chip(v,'data-mood='+k,m===k)).join('')}</div>`
}

