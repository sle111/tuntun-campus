
const tabs={home:'小窝',inbox:'消息',agenda:'日程',book:'日记',mine:'我的'}
const paths=['M3 11 12 3 21 11V21H15V14H9V21H3Z','M3 4H21V18H10L5 21V18H3ZM7 9H17M7 13H13','M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H11','M5 3H20V21H5ZM3 8H7M3 16H7M11 9H16M11 13H14','M12 3A4 4 0 1 0 12 11A4 4 0 1 0 12 3M4 21C4 11 20 11 20 21Z']
const pending=()=>items.filter(r=>r.state==='wait'&&r.until>now()&&!r.votes[r.me])
function nav(){return `<nav>${Object.keys(tabs).map((k,i)=>`<button class="${page===k?'active':''}" data-go="${k}"><svg viewBox="0 0 24 24"><path d="${paths[i]}"/></svg>${tabs[k]}${i===1?'<em id=count></em>':''}</button>`).join('')}</nav>`}
const head=(title,extra='')=>`<div class="flex nav"><strong>${title}</strong>${extra}</div>`
const bar=(title,to)=>`<div class="flex nav"><button data-go="${to}" class=bare>‹ 返回</button><b>${title}</b><span></span></div>`
const option=(v,name,sel)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(name)}</option>`
const input=(id,title,value,type='text',extra='')=>`<label>${title}<input type="${type}" id="${id}" value="${esc(value)}" ${extra}></label>`
const check=(id,t,v)=>`<label class="check"><input id="${id}" type=checkbox ${v?'checked':''}>${t}</label>`
const duration=d=>input('len','时长（分钟）',d.len,'number','min=5 max=480')
const limits=d=>`<label>确认期限<select id=ttl>${[30,300,900,3600,86400].map((v,i)=>option(v,['30 秒','5 分钟','15 分钟','1 小时','24 小时'][i],d.ttl===v)).join('')}</select></label>`
const empty=t=>`<div class=empty>${portrait(pet,4)}<p>${t}</p></div>`
const switches=d=>`<div class="row modes">${Object.entries(modes).map(([k,t])=>chip(t,`data-mode=${k}`,d===k)).join('')}</div>`
function choices(){return `<div class=row>${Object.keys(topics).map(k=>chip(k,'data-kind='+k,kind===k)).join('')}</div><div class="row tags">${topics[kind].map((t,i)=>`<button data-idea=${i}>${t}</button>`).join('')}</div>`}

function invitationPrefs(d){
 if(online)return ''
 return `<div class=invprefs><label>接收模拟邀约<select id=scope>${[['all','所有同学'],['known','仅约过的同学'],['off','关闭']].map(([v,name])=>option(v,name,(d.scope||'all')===v)).join('')}</select></label>
 <div class=flex><small>我的兴趣</small><small id=rangeHint>${d.interests?.length?'可多选':'不限'}</small></div>
 <div class="row interests">${Object.keys(topics).map(t=>chip(t,'data-interest='+t,!!d.interests?.includes(t))).join('')}</div></div>`
}
function homeNotice(){
 const pendingList=pending(),n=pendingList.length,r=pendingList[0]
 if(!n)return ''
 if(r.incoming&&r.proposer===1)return `<button class="ping inv" data-go=inbox>${portrait(buddy(r))}<span><b>${esc(buddy(r).n)} 约你${esc(r.task)}</b><small>${time(r.when)} · ${esc(r.where)} · 模拟邀约</small></span>›</button>`
 return `<button class=ping data-go=inbox>${n} 条提议等你确认　›</button>`
}

function home(){
 const next=upcoming()[0]
 return head('豚豚日记',`<small id=net></small>`)+
 homeNotice()+
 `<div id=stage>${stage()}</div>
 <div class="flex intro"><h2>想让我做什么？</h2><button class=bare data-go=mine>我的习惯</button></div>
 <div class=write><textarea id=task maxlength=110 rows=2 placeholder="明天下午三点，图书馆自习">${esc(task)}</textarea>
 <div class=flex><button class=bare id=cycle>${modes[chosen]} ⌄</button><button id=ask class=hot>交给${esc(pet.n)} ↗</button></div></div>
 <div id=choices>${choices()}</div>${next?`<h2>下一项日程</h2>${entry(next)}`:''}`
}
function peerOptions(){
 let html=peers.map(p=>option(p.id,`${p.n} · 席位 ${'ABC'[p.seat-1]} · ${types[p.i]}`,p.id===draft.peer)).join('')
 return `<label>邀请谁<select id=peer>${option('',peers.length?'选择同学':'等待同学加入',!peers.some(p=>p.id===draft.peer))}${html}</select></label>`
}
function compose(){
 const d=draft,solo=d.mode==='solo'
 return bar(solo?'我的日程':change?'重新商量':'核对委托',change?backTo:'home')+
 (change?`<h2>${esc(d.task)}</h2>${solo?'':'<p class=context>改约后原安排失效，需重新确认</p>'}`:switches(d.mode)+`<div id=peers>${online&&d.mode==='invite'?peerOptions():''}</div>`)+
 `<section>${change?'':`<label>委托内容<textarea id=subject rows=2 maxlength=110>${esc(d.task)}</textarea></label>`}
 <div class=pair>${input('date','日期',d.date,'date')}${input('at','开始时间',d.at,'time')}</div>
 ${input('where','地点',d.where,'text','maxlength=36')}
 ${solo?duration(d):`<div class=pair>${duration(d)}${limits(d)}</div>`}
 ${d.mode!=='solo'?check('fixed','固定时间和地点',d.fixed)+input('wish','偏好',d.wish,'text','maxlength=80 placeholder="安静的座位"')+check('share','随邀请发送',d.share):''}
 </section><button id=send class="full hot">${solo?(change?'保存修改':'加入日程'):change?'确认新安排并发送':'确认时间并邀请'}</button>`
}
function dailySetting(){
 return `<div class="daily"><div><label for="dailyLimit">每日邀约上限</label><small id="dailyUsed" aria-live="polite"></small></div>
 <div class="step"><button data-step="-1" aria-label="减少每日邀约上限">−</button><input id="dailyLimit" type="text" inputmode="numeric" autocomplete="off" placeholder="不限" value="${daily.limit??''}"><button data-step="1" aria-label="增加每日邀约上限">＋</button></div></div>`
}
function mine(){
 let d=box.prefs,r=learned()
 return head('我的小豚')+`<button class=entry data-go=edit>${portrait(pet)}<span>${esc(pet.n)}<small>${types[pet.i]}型 · ${label(pet)}</small></span>性格与外观 ›</button>
 <h2>主人的习惯</h2>${r?`<button class=ping id=learn>常约 ${esc(r.where)} · ${hm(r.when)}　记住 ›</button>`:''}
 <section><div class=pair>${input('at','偏好时间',d.at,'time')}${duration(d)}</div>
 ${input('where','常用地点',d.where,'text','maxlength=36 placeholder="不指定"')}${input('wish','协商偏好',d.wish,'text','maxlength=80 placeholder="优先室内"')}
 ${check('fixed','默认保持原定时间',d.fixed)}
 ${dailySetting()}
 ${online?check('auto','按偏好自动回提一次',d.auto):invitationPrefs(d)}
 <div class=pair>${limits(d)}<label>页面内提醒<select id=remind>${[0,5,10,30].map(v=>option(v,v?'提前 '+v+' 分钟':'关闭',v===(d.remind??10))).join('')}</select></label></div>
 <button id=savePref class="hot full">保存习惯</button></section>`
}

const finishedAt=r=>r.log.at(-1).at
const journal=()=>[...items.filter(r=>r.state==='done'),...diaryExamples()].sort((a,b)=>finishedAt(b)-finishedAt(a))
const finishedDay=r=>day(finishedAt(r))
function entry(r,daykey=''){
 const done=r.state==='done',star=done&&box.stars[r.id]?'★ ':''
 if(r.sample){
 const o=r.pets[r.me]
 return `<button class="entry demoEntry" data-id="${r.id}">${portrait(o)}<span>${esc(r.task)}<small>${hm(finishedAt(r))} 完成 · ${esc(o.n)} · ${types[o.i]}型</small></span><small>样例</small>›</button>`
 }
 const info=done?`${daykey?hm(finishedAt(r)):time(finishedAt(r))} 完成 · ${esc(r.where)}`:`${time(r.when)} · ${esc(r.where)} · ${badgeOf(r)}`
 return `<button class=entry data-id="${r.id}" data-day="${daykey}">${portrait(r.pets[r.me])}<span>${star}${esc(shorten(r.task,28))}<small>${info}</small></span>›</button>`
}
function action(r,op,t,hot=false){return `<button class="${hot?'hot':''}" data-op=${op} data-id=${r.id} data-rev=${r.rev}>${t}</button>`}
function card(r){
 const changed=r.prior&&(r.prior.when!==r.when||r.prior.where!==r.where||r.prior.len!==r.len)
 const incoming=r.incoming&&r.proposer===1,speaker=incoming?1:1-r.proposer
 const wait=r.state==='wait',yes=r.state==='yes',d=box.prefs
 const clash=wait&&items.some(x=>x.state==='yes'&&r.when<x.when+x.len*60000&&r.when+r.len*60000>x.when)
 const diff=wait&&r.mode==='live'&&r.proposer!==r.me&&(d.at&&d.at!==hm(r.when)||d.where&&d.where!==r.where)
 return `<section class="ticket ${r.state}" ${yes&&r.when>now()?`data-start="${r.when}"`:''}><div class=flex><small>${esc(titleOf(r))}</small><b>${badgeOf(r)}</b></div>
 <h2>${esc(r.task)}</h2>
 <p><b>${day(r.when)}　${hm(r.when)}</b> · ${r.len} 分钟</p><p>${esc(r.where)}</p>
 ${wait&&r.mode!=='solo'?'<div class="reply">'+portrait(r.pets[speaker])+'<div><small>'+esc(r.pets[speaker].n)+'</small><p>'+esc(r.log.findLast(l=>l.by===speaker&&l.event!=='confirm'&&!l.text.startsWith('主人确认'))?.text||'')+'</p></div></div>':''}
    ${wait&&incoming?'<small class=reason>'+esc(r.hint)+'</small>':''}
 ${r.wish?`<p>提议方偏好 · ${esc(r.wish)}</p>`:''}
 ${wait&&changed?`<p class=context>原安排　${time(r.prior.when)} · ${esc(r.prior.where)} · ${r.prior.len} 分钟</p>`:r.when!==r.original?`<small>最初提议 ${time(r.original)}</small>`:''}
 ${wait?`<div class=limit data-until="${r.until}"></div>`:''}
 ${clash?'<p class=context>日程冲突</p>':''}
 ${diff?`<button data-habit="${r.id}" class="bare full">按习惯提议 ${esc(d.at||hm(r.when))} · ${esc(d.where||r.where)} ›</button>`:''}
 <div class="row actions">
 ${wait?action(r,'decline',r.votes[r.me]?'撤回':changed?'不继续':'拒绝'):''}
 ${yes?action(r,'cancel','取消日程'):''}
 ${wait||yes&&r.when>now()?action(r,'change',r.mode==='solo'?'编辑':'改约'):''}
 ${yes&&r.when<=now()?action(r,'done','标记完成',true):''}
 ${wait&&!r.votes[r.me]&&!clash?action(r,'confirm',changed?'接受改约':'确认',true):''}
 </div><button class="bare" data-id="${r.id}">${r.state==='done'?'日记详情':'安排详情'} ↗</button></section>`
}
function inbox(){
 const wait=items.filter(r=>r.state==='wait').sort((a,b)=>Number(a.votes[a.me])-Number(b.votes[b.me])||b.log.at(-1).at-a.log.at(-1).at),past=items.filter(r=>r.state!=='wait'&&r.mode!=='solo').sort((a,b)=>b.log.at(-1).at-a.log.at(-1).at)
 return head('消息',!online&&box.prefs.scope!=='off'&&!wait.length?(daily.full?'<button class=bare data-go=mine>今日已达上限 ›</button>':'<button class=bare id=tryInvite>体验邀约 ↗</button>'):`<small>待我确认 ${pending().length}</small>`)+(wait.map(card).join('')||(!past.length?empty('暂无消息'):''))+(past.length?'<h2>历史通知</h2>'+past.map(r=>r.state==='yes'?entry(r):card(r)).join(''):'')
}
const upcoming=()=>items.filter(r=>r.state==='yes'&&r.when+r.len*60000>now()).sort((a,b)=>a.when-b.when)
function agenda(){
 const list=items.filter(r=>r.state==='yes'||r.state==='done').sort((a,b)=>a.when-b.when)
 return head('我的日程',`<button class=bare data-go=home>＋ 新安排</button>`)+(list.length?groups(list, r=>day(r.when),card):empty('暂无日程'))
}
function groups(list,key,fn){return [...new Set(list.map(key))].map(k=>`<h2>${k===today()?'今天 · ':k===tomorrow()?'明天 · ':''}${k}</h2>`+list.filter(x=>key(x)===k).map(x=>fn(x,k)).join('')).join('')}
function calendar(){
 const date=new Date(month+'-01T12:00'),start=(date.getDay()+6)%7,count=new Date(date.getFullYear(),date.getMonth()+1,0).getDate(),days=new Set(journal().map(finishedDay))
 return `<section class=calendar><div class=flex><button class=bare data-shift=-1>‹ 上月</button><b>${month}</b><button class=bare data-shift=1>下月 ›</button></div>
 <div class=grid>${[...'一二三四五六日'].map(v=>`<small>${v}</small>`).join('')}${'<i></i>'.repeat(start)}${Array.from({length:count},(_,i)=>{let d=tomorrow(i,date);return `<button class="${d===filterDay?'sel':''} ${days.has(d)?'dot':''} ${d===today()?'today':''}" data-daypick="${d}">${i+1}</button>`}).join('')}</div></section>`
}

function results(){
 const list=journal().filter(r=>{
 if(onlyStar&&(r.sample||!box.stars[r.id])||tag&&r.kind!==tag||filterDay&&finishedDay(r)!==filterDay)return false
 return [finishedDay(r),r.task,r.where,r.sample?'样例':'',types[r.pets[r.me].i],...r.pets.map(o=>o.n),box.notes[r.id],...r.log.map(l=>hm(l.at)+' '+l.text)].join(' ').toLowerCase().includes(needle.toLowerCase())
 })
 return groups(list,finishedDay,entry)||empty('暂无日记')
}
function book(){
 month=month||today().slice(0,7)
 return head('豚豚日记')+`<input id=query type=search placeholder="搜索日记" value="${esc(needle)}">`+calendar()+`<div class="row filters">${chip('全部','id=all',!filterDay&&!onlyStar&&!tag)}${chip('★ 收藏','id=stars',onlyStar)}
 <select id=tag>${['',...Object.keys(topics)].map(k=>option(k,k||'分类',k===tag)).join('')}</select><button data-go=summary>回顾 ↗</button></div><div id=results>${results()}</div>`
}

function recap(){
 const end=filterDay||today(),start=tomorrow(week?-6:0,new Date(end+'T12:00'))
 const list=journal().filter(r=>!r.sample&&finishedDay(r)>=start&&finishedDay(r)<=end)
 return bar('我的回顾','book')+`<div class=row>${chip('当天','data-week=0',!week)}${chip('近七天','data-week=1',week)}</div><h2>${week?start+' 至 ':''}${end}</h2><section>完成 ${list.length} 项日程</section>`+list.map(r=>entry(r)).join('')
}

function detail(){
 const r=current,o=r.pets[r.me],done=r.state==='done'
 const diary=done?`<section class=story>${narrative(r).story.map(t=>`<p>${esc(t)}</p>`).join('')}</section>
 <button class="hot full" data-go=share>生成分享图 ↗</button>
 ${r.sample?'':`<input id=memo maxlength=180 placeholder="写点什么…" value="${esc(box.notes[r.id])}">`}`:''
 return bar(r.sample?'样例日记':done?'日记详情':'安排详情',backTo)+`<div class="authorLine">${portrait(o)}<b>${esc(o.n)} · ${types[o.i]}</b>${r.sample||!done?'':`<button class=bare id=star>${box.stars[r.id]?'★ 已收藏':'☆ 收藏'}</button>`}</div>
 <h2>${esc(r.task)}</h2><small>${r.sample?day(r.created)+' · 与'+esc(buddy(r).n)+'商量':esc(titleOf(r))} · ${badgeOf(r)}</small>
 ${diary}
 <h2>完整记录</h2>`+groups(r.log,l=>day(l.at),l=>l.by<0?`<p class=context>${hm(l.at)}　${esc(l.text)}</p>`:`<div class=talk>${portrait(r.pets[l.by])}<div><small>${esc(byName(r,l.by))} · ${hm(l.at)}</small><p>${esc(l.text)}</p></div></div>`)
}
const views={home,edit:adopt,compose,mine,agenda,inbox,book,summary:recap,detail,share:()=>bar('分享日记','detail')+`<div id=paper></div>${check('privacy','隐藏昵称、委托、时间和地点',privacy)}<button id=download class="hot full">分享 / 保存 PNG</button>`}

