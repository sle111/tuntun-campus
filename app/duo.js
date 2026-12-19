(()=>{
const id=Number(document.currentScript.dataset.order||'11'),hub=document.getElementById('board')
const by=k=>document.getElementById(k)
const role=id===11?Number(location.hash[1])||0:0
const name=['豚豚带饭','豚豚守护','豚豚担保','豚豚互评','豚豚顺路'][id-11]
const art16=(()=>{

const pets=['团团','糯糯','酷酷','芽芽','豚豚','吐司','熊仔','米粒','星眠']
const skins=['红帽','兔耳','耳机','小芽','铃铛','面包','熊猫','眼镜','月亮']
const colors=['#668fde','#efabbc','#5e6189','#83bb92','#8da5df','#eab180','#8e9aab','#9294c5','#bf9fe4']
const accents=['#b74424','#ae3f65','#453c8e','#27745e','#215b9a','#8b4a25','#354f41','#4a4b88','#72509a']
const mood=['开心','害羞','委屈','思考','睡觉']
const esc=x=>String(x??'').replace(/[<>&"']/g,k=>'&#'+k.charCodeAt(0)+';')
function vector(s,m){
 const color=colors[s],ink='#30304a'
 const deco=[
 '<path fill="#e84e34" d="M58 49C58 -8 153 -3 155 50Z"/><path fill="#a32d25" d="M57 46Q6 60 53 62L121 48Z"/><path fill="#ffd878" d="M101 14l4 9h10l-8 6 3 10-9-6-9 6 3-10-8-6h10Z"/>',
 '<g fill="#fff7ef" stroke="#e491a1" stroke-width="4"><ellipse cx="73" cy="37" rx="18" ry="34" transform="rotate(-29 73 37)"/><ellipse cx="138" cy="37" rx="18" ry="34" transform="rotate(29 138 37)"/></g><path fill="none" stroke="#ffc6d4" stroke-width="13" stroke-linecap="round" d="M64 18l12 20m73-20-12 20"/>',
 '<path fill="none" stroke="#383051" stroke-width="12" d="M42 92C42 -4 166 -4 166 92"/><g fill="#a37af3" stroke="#3d3158" stroke-width="4"><rect x="29" y="69" width="23" height="45" rx="11"/><rect x="157" y="69" width="23" height="45" rx="11"/></g>',
 '<path fill="#459569" d="M106 39Q60 31 74 9Q110 9 106 39M106 39Q114 -3 143 8Q139 37 106 39"/><ellipse cx="107" cy="39" rx="42" ry="14" fill="#ffce56"/>',
 '<path d="M58 125Q100 146 150 124L109 159Z" fill="#ed5146"/><circle cx="107" cy="149" r="11" fill="#ffbf3e" stroke="#a66d1f" stroke-width="3"/><path d="M103 150h8m-4 0v6" stroke="#9a5e32" stroke-width="3"/>',
 '<path d="M45 93Q20 71 37 47C63 14 159 16 176 51Q188 79 168 86" stroke="#ca7a36" stroke-width="18" fill="none"/><path d="M45 93Q20 71 37 47C63 14 159 16 176 51Q188 79 168 86" stroke="#ffdfac" stroke-width="10" fill="none"/>',
 '<g fill="#30384e"><circle cx="55" cy="41" r="21"/><circle cx="151" cy="41" r="21"/></g><path d="M40 80C32 0 173 0 165 80Q97 12 40 80" fill="#fffdf8"/>',
 '<g stroke="#33304a" stroke-width="4" fill="#ffffff20"><circle cx="78" cy="89" r="22"/><circle cx="132" cy="89" r="22"/><path d="M100 88h10M56 85l-14 -4m113 4 13-4"/></g><path fill="#314578" d="M82 132l23 11 23-11v23l-23-9-23 9Z"/>',
 '<path fill="#7c6bb3" d="M50 58Q88 -32 181 44L189 75Q167 48 142 55Z"/><path stroke="#fff" stroke-width="14" stroke-linecap="round" d="M50 56Q100 33 152 55" fill="none"/><circle cx="185" cy="74" r="12" fill="#ffca47"/>'
 ]
 const eye=x=>m===4||m===1?`<path d="M${x-9} 89q9 ${m===4?8:-13} 18 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`:`<ellipse cx="${x+(m===3?3:0)}" cy="${m===3?83:89}" rx="8" ry="10" fill="${ink}"/><circle cx="${x+2}" cy="${m===3?79:85}" r="3.5" fill="white"/>`
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 188" width="840" height="752"><ellipse cx="106" cy="171" rx="67" ry="6" fill="#57373314"/>
 <path fill="${color}" d="M127 123Q174 163 183 121Q150 109 171 96Q182 92 190 110Q210 88 207 113Q205 120 194 125Q189 169 121 160Z"/>
 <path fill="${color}" d="M109 30C26 24 16 137 67 156C98 172 157 171 167 121C177 73 152 31 109 30Z"/>
 <ellipse cx="106" cy="135" rx="49" ry="29" fill="#fff9ed"/><g fill="${color}" stroke="#36244625" stroke-width="2"><ellipse rx="13" ry="26" cx="57" cy="123" transform="rotate(-43 57 123)"/><ellipse rx="13" ry="26" cx="153" cy="123" transform="rotate(43 153 123)"/></g>
 <g fill="#ff917f" opacity="${m===1?1:.72}"><ellipse cx="68" cy="105" rx="11" ry="5"/><ellipse cx="142" cy="105" rx="11" ry="5"/></g>${eye(78)}${eye(132)}
 ${m===2?'<path d="M96 114q9-12 18 0" stroke="#322748" stroke-width="4" fill="none"/><path d="M77 100Q61 119 77 118Q92 119 77 100" fill="#c4f1ff"/>':m===3?'<circle fill="#663552" cx="106" cy="106" r="5"/>':m===0?'<path d="M91 100Q106 106 120 100Q106 131 91 100" fill="#962f41"/>':'<path d="M96 103q9 10 18 0" fill="none" stroke="#4a3752" stroke-width="4" stroke-linecap="round"/>'}
 ${deco[s]}</svg>`
}
const bounds=[[6,7,411,400],[421,8,818,409],[851,13,1248,413],[5,407,410,816],[415,425,820,817],[835,423,1249,814],[5,822,413,1229],[419,828,811,1229],[814,819,1242,1232]]
function drawSprite(ctx,k,x,y,w,h){
 const [l,t,r,b]=bounds[k],rw=r-l,rh=b-t,z=Math.min(w/rw,h/rh)
 ctx.drawImage(sheet,l,t,rw,rh,x+(w-rw*z)/2,y+(h-rh*z)/2,z*rw,z*rh)
}
function portrait(o,m=0,cl=''){
 return `<span class="portrait ${cl} move${m}" role="img" aria-label="${skins[o.s]}江豚·${mood[m]}">${o.vector?vector(o.s,m):`<canvas data-sprite="${o.s}" width="480" height="480"></canvas>`}</span>`
}
function paintPets(){
 for(const c of document.querySelectorAll('canvas[data-sprite]'))drawSprite(c.getContext('2d'),+c.dataset.sprite,0,0,c.width,c.height)
}
function emblem(m){
const f=['<path d="M21 1l5 14 15 1-12 9 4 15-12-9-13 9 4-15-12-9 15-1Z" fill="#f8b336"/>','<path d="M21 38C-24 9 14 -7 21 12C29 -7 66 9 21 38" fill="#e67085"/>','<path d="M21 1Q-9 39 21 41Q50 39 21 1" fill="#65b9f0"/><path d="M14 22q-4 8 2 10" fill="none" stroke="#fff" stroke-width="3"/>','<g fill="#65749f"><circle cx="7" cy="36" r="3"/><circle cx="14" cy="26" r="5"/><circle cx="27" cy="12" r="11"/></g>','<path d="M30 2A20 20 0 1 0 41 28Q12 34 30 2" fill="#e5ad2b"/>']
return `<svg viewBox="0 0 42 42" class=spark aria-hidden="true">${f[m]}</svg>`
}


return {pets,skins,portrait,paintPets,emblem,mood}
})()
const userPet=Campus.profile()
let look=userPet.s,isVector=userPet.vector,m=0
const remember=()=>Campus.save({...Campus.profile(),s:look,vector:isVector})
const moods=art16.mood,file=location.pathname==='/live'
const draw=()=>{if(sheet.naturalWidth)art16.paintPets()}
sheet.addEventListener('load',draw,{once:true})
const paths=['M3 10L12 3L21 10V21H4V10M10 21v-7h5v7','M3 4h18v13H9l-6 4ZM7 9h10M7 13h6','M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2','M4 3h15v18H4zM4 17h15M9 7h6','M12 11A4 4 0 1 0 12 3M4 21C4 11 20 11 20 21Z']
paths.push('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z')
paths.push('M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0H4Z')
if(id===11)paths[4]='M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM2 20a7 6 0 0 1 14 0H2ZM16 5a3 3 0 0 1 0 6M17 14q5 1 5 6h-3'
const boardPath=location.pathname==='/live'?'/11':'index.html'
if(file)window.openMealSquareDraft=draft=>{
 if(draft)sessionStorage.setItem('meal11.draft',JSON.stringify(draft))
 window.location.assign(boardPath+(draft?'':'#square'))
}
const items={
11:[['带饭',0,'data-meal-tab="home"'],['广场',5,'data-meal-tab="square"'],['伙伴',4,'data-meal-tab="people"'],['消息',1,'data-meal-tab="log" data-op="log"'],['我的',6,'data-meal-tab="mine"']],
12:[['请求',0,'data-page="inbox" aria-selected="true"'],['隐私',2,'data-page="rules"'],['记录',3,'data-page="log"'],['换装',4,'data-style-open']],
13:hub?[['账本',0,'data-home'],['额度',2,'data-anchor="limits"'],['流水',3,'data-anchor="journal"'],['沙盒',4,'id="sandbox"']]:[['担保',0,'data-home'],['订单',1,'data-anchor="leftList"'],['流水',3,'data-anchor="history"'],['额度',2,'data-limits'],['换装',4,'data-style-open']],
14:['互评','明细','复核','规则'].map((a,i)=>[a,i,'data-act="tab" data-id="'+i+'"']).concat([['换装',4,'data-style-open']]),
15:[['匹配',0,'id="dispatch" aria-pressed="true"'],['实测',2,'id="batch"'],['伙伴',4,'id="all"'],['规则',3,'id="rules"'],['换装',1,'data-style-open']]
}[id]
by('petHead').innerHTML='<div class="petBar"><strong>'+name+'</strong>'+(id===11&&file?'<small id="link"></small>':'')+'</div><div id="petStage"><button type="button" id="petTouch" aria-label="摸摸小豚"></button><b id="petName"></b><p id="petLine" aria-live="polite"></p><div class="moods">'+moods.map((a,i)=>'<button data-feel="'+i+'">'+a+'</button>').join('')+'</div></div>'
by('petNav').innerHTML='<nav id="'+(hub?'bookBar':'nav')+'">'+items.map(([title,icon,attr],i)=>'<button type="button" '+attr+' class="'+(!i&&[11,13].includes(id)?'active':'')+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[icon]+'"/></svg>'+title+'</button>').join('')+'</nav>'
// 与 16 双模式版共用摸头反馈。心情只由心情按钮修改。
function petFeedback(emblem,integrated){
const voice=['小鳍就位！今天咱们冲哪儿？','慢慢说，我在听呢。','今天的安排，我们逐项核对。']
const tone=i=>[0,1,2,0,2,1][i]??0
 const TT={tone}
 let box={},m=0,pet,button,line
 const $=name=>name==='touch'?button:line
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
 if(s===2)line+=(diary?['下一页也要写得满满当当！','我还想再翻一遍这一页。','这条记录可以随时回查。']:['还有什么好玩的吗？','你的小事，我也想多听一点。','需要我核对下一项吗？'])[TT.tone(o.i)]
 if(s===4)line+=(diary?['今天的你也超棒！','今天也辛苦你了。','目标达成，保持这个节奏。']:['加油加油！','我会陪着你的。','一步一步来，进度可控。'])[TT.tone(o.i)]
 if(style.soft)line=line.replaceAll('！','。')
 return (style.address&&!diary?style.address+'，':'')+line+(style.ending?' '+style.ending:'')+(s===3?' 🐬':'')
}
let pats=0

const responses=[
 [['好痒呀，再来一下！','小鳍举高，击个掌！','哇！你摸出了一串彩虹泡泡！'],['暖暖的，我再靠近一点。','想把这个拥抱还给你。','不说话也好，我就这样陪你。'],['触摸已收到，心情加一分。','检测到第二次摸头。谢谢你。','今日互动达标，允许超额。']],
 [['哎呀，脸热热的！','我的耳朵是不是也红啦？','快看别处，我要藏起来了！'],['小声告诉你，我也喜欢你。','再靠近一点就好。','这点小秘密，就留给我们俩。'],['脸颊温度有点高。','原因已定位，是你在摸我。','心率偏快，暂时保密。']],
 [['抱一下，我马上满电！','低落小怪兽，接招吧！','准备好啦，重新出发！'],['可以再陪我一小会儿吗？','我想挨着你坐一坐。','谢谢你，我已经好些了。'],['状态偏低，正在恢复。','建议暂停五分钟。','陪伴有效，状态回升。']],
 [['灵感冒泡啦！','要不咱们先试一步？','我去找搭子，你来拍板！'],['我们一起慢慢想吧。','你最在意的是哪一件事呢？','不用急着选，我还在听。'],['先确定最重要的一项。','接着排除冲突时段。','最后核对地点和时长。']],
 [['呼……梦里也在游泳！','我还可以再扑腾一下！','好吧，明天再冲！'],['晚安呀，梦里见。','给你盖好小被子。','今天辛苦了，安心睡吧。'],['休息模式已开启。','建议减少屏幕使用。','睡眠计划优先，明天继续。']]
]
function patLine(){return responses[m][TT.tone(pet.i)][(pats-1)%3]}

function pat(){
 pats++
 $('petLine').textContent=say(pet,patLine())
 const host=$('touch')
 host.querySelectorAll('.patStars').forEach(el=>el.remove())
 const group=document.createElement('span')
 group.className='patStars';group.setAttribute('aria-hidden','true')
 group.innerHTML=[1,m,0].map(i=>emblem(i).replace('class=spark','class=patStar')).join('')
 host.append(group)
 setTimeout(()=>group.remove(),1250)
}


 return {
  show(host,output,personality,feeling){
   button=host;line=output;m=feeling;pats=0;pet={i:tone(personality)}
   if(integrated)try{box=JSON.parse(localStorage.getItem('tt16.v3.local'))||{}}catch{box={}}
   const hour=new Date().getHours()
   const hello=hour<7||hour>=22?['夜深啦，明天再冲！','夜深了，记得早点休息。','已进入夜间，建议优先安排明日事项。'][pet.i]:voice[pet.i]
   line.textContent=say(pet,m?responses[m][pet.i][0]:hello)
  },
  pat
 }
}

const contact=petFeedback(art16.emblem,true)
function syncAvatar(){
 for(const el of document.querySelectorAll('[data-my-pet]'))el.innerHTML=art16.portrait({s:look,vector:isVector},m)
 draw()
}
if(id===11){
 window.mealPet={draw:syncAvatar,header:who=>'<div class="mineTop11"><div data-my-pet></div><div class="user11"><b>'+who+'</b><small>'+String(by('petName').firstChild.textContent).trim().replace(/[<>&]/g,k=>'&#'+k.charCodeAt(0)+';')+' 的小窝</small></div><button type="button" data-style-open><svg class="shirt11" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3 2 6l2 5 3-1v11h10V10l3 1 2-5-6-3a4 4 0 0 1-8 0Z"/></svg>换装</button></div>'}
 by('workArea').addEventListener('click',e=>{if(e.target.closest('[data-style-open]'))styles()})
}
function paint(){
 const nickname=userPet.n
 by('petTouch').innerHTML=art16.portrait({s:look,vector:isVector},m,'large')+art16.emblem(m)
 syncAvatar()
 by('petTouch').setAttribute('aria-label','摸摸'+nickname)
 by('petName').textContent=nickname+' ';const subtype=document.createElement('small');subtype.textContent='· '+['元气','温柔','理性','幽默','傲娇','松弛'][userPet.i]+'型';by('petName').append(subtype)
 contact.show(by('petTouch'),by('petLine'),userPet.i,m)
 by('petHead').querySelectorAll('[data-feel]').forEach((b,j)=>{b.classList.toggle('sel',j===m);b.setAttribute('aria-pressed',String(j===m))})
}
paint()
const dlg=document.createElement('dialog');dlg.id='petChooser';by('petHead').append(dlg)
function styles(){
 dlg.innerHTML='<div class="wardrobeTop"><strong>小豚设定</strong><div class="switch">'+['毛绒','矢量'].map((v,i)=>'<button type="button" data-art="'+i+'" aria-pressed="'+(Number(isVector)===i)+'" class="'+(Number(isVector)===i?'sel':'')+'">'+v+'</button>').join('')+'</div><button type="button" data-cancel>关闭</button></div>'+
 '<div class="petGrid">'+art16.skins.map((v,i)=>'<button type="button" class="'+(look===i?'sel':'')+'" aria-label="'+v+'" aria-pressed="'+(look===i)+'" data-pet-choice="'+i+'">'+art16.portrait({s:i,vector:isVector})+'</button>').join('')+'</div>'+
 '<div class="wardrobeSub"><small>'+(isVector?'矢量插画':'毛绒插画 · AI 生成')+'</small><small>0'+(look+1)+' / 09</small></div>'
 if(!dlg.open)dlg.showModal()
 draw()
}
by('petHead').addEventListener('click',e=>{
 const target=e.target.closest('button');if(!target)return
 const a=target.dataset
 if(a.feel!=null){m=Number(a.feel);paint()}
 if(target.id==='petTouch')contact.pat()
 if(a.art!=null){isVector=a.art==='1';remember();paint();styles()}
 if(a.petChoice!=null){look=Number(a.petChoice);remember();dlg.close();dlg.replaceChildren();paint()}
 if(a.cancel!=null){dlg.close();dlg.replaceChildren()}
})
by('petNav').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return
 const x=b.dataset
 if(x.styleOpen!=null)return styles()
 if(x.home!=null)window.scrollTo({top:0})
 if(x.anchor)by(x.anchor)?.scrollIntoView({block:'center'})
 if(x.limits!=null)window.limits()
 if(id===11&&x.mealTab){
  if(file&&x.mealTab==='log')return
  e.stopPropagation()
  if(file&&x.mealTab==='square'){window.openMealSquareDraft();return}
  for(const v of by('petNav').querySelectorAll('button')){
   v.classList.toggle('active',v===b)
   v.setAttribute('aria-selected',String(v===b))
  }
  window.mealTab?.(x.mealTab);window.scrollTo(0,0);return
 }
 if(id===13&&(x.home!=null||x.anchor))for(const v of by('petNav').querySelectorAll('button'))v.classList.toggle('active',v===b)
 if((x.page&&x.page!=='inbox')||(x.act==='tab'&&x.id!=='0')||b.id==='batch')requestAnimationFrame(()=>by('workArea').scrollIntoView({block:'start'}))
 if(x.page==='inbox'||b.id==='dispatch'||x.id==='0')window.scrollTo(0,0)
})
})()
