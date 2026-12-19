// Diary PNG compositor. Only the three public artwork atlases are fetched.
// Guest names, timestamps, text and the finished PNG never go to an image service.
;(function(root){
'use strict'
const validSkin=x=>Number.isInteger(x)&&x>=0&&x<=8
const clean=(value,n=24)=>Array.from(String(value??'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').trim()).slice(0,n).join('')
const num=n=>n<10?'零一二三四五六七八九'[n]:n<100?(n<20?'':num(Math.floor(n/10)))+'十'+(n%10?num(n%10):''):String(n)
function scene(record){
 const t=clean(record.title,100)
 if(/快递|驿站|包裹|取件码|取件柜/.test(t))return 2
 if(/教材|课本|书籍|领书|取书|借书|送书|还书|教科书/.test(t))return 0
 if(/热干面|牛肉面|[拌汤炒拉]面|米线|饭|早餐|午餐|晚餐|带餐|打包餐|盖浇|馄饨|饺子|麻辣烫|粉面|鸡腿|食堂打包/.test(t))return 1
 return 3
}
function detail(r,index){
 const peer=clean(r.peer||r.buddy?.n,8)||'伙伴',help=r.actor==='helper'
 const arrived=r.beats?.findLast(e=>e.type==='ARRIVED')
 const time=String(r.time||'').match(/^([01]\d|2[0-3]):([0-5]\d)$/)
 if(index===1&&time&&/^([01]\d|2[0-3]):[0-5]\d$/.test(r.initialTime||'')&&r.initialTime!==r.time){
  const meal=/热干面/.test(r.title)?'面':'饭'
  return '改约到 '+r.time+'，'+(help?'我':peer)+'把'+meal+'送到了。'
 }
 if(index===2&&r.place&&r.kind!=='activity'){
  const place=clean(r.place,12)
  return help?'我把包裹送到了'+place+'。':'在'+place+'，接过了'+peer+'带来的包裹。'
 }
 if(arrived&&time&&r.dayOfArrival===r.date&&/^\d\d:\d\d$/.test(r.arrivalClock)){
  const [h,m]=time.slice(1).map(Number)
  const [ah,am]=r.arrivalClock.split(':').map(Number)
  const diff=(h-ah)*60+m-am
  const hour=h%12||12
  const spoken=h===0?time[0]:m===30?num(hour)+'点半':m===0?num(hour)+'点':time[0]
  if(diff>0&&diff<=60)return '说好'+spoken+'，'+(help?'我':peer)+'早到了'+num(diff)+'分钟。'
  if(diff===0)return '约好'+spoken+'，'+(help?'我':peer)+'准时到了。'
 }
 if(r.kind==='activity')return '和'+peer+'一起，把约好的事做完了。'
 if(help)return ['我把书交到了','我把这份餐送到了','我把包裹递给了','这次我帮到了'][index]+peer+['手里。','手里。','。','。'][index]
 return ['谢谢'+peer+'帮我把书带来。','这份餐，是'+peer+'帮我带的。','谢谢'+peer+'帮我跑了一趟。','今天的这件小事，多亏了'+peer+'。'][index]
}
function layout(r,hide=false,secret=false){
 const i=secret?3:scene(r),helper=r.actor==='helper',title=clean(r.title,48)
 const who=validSkin(r.pet?.s)?r.pet.s:3
 const other=validSkin(r.buddy?.s)?r.buddy.s:(who+1)%9
 const style=[0,1,2,0,2,1][r.pet?.i]??0
 const names=[/教材/.test(title)?'教材':'书',/热干面/.test(title)?'热干面':'饭',/包裹/.test(title)?'包裹':'快递']
 const item=names[i]
 let heading=i===3?(title||'今天的校园小记'):helper?
  ['今天帮忙送了'+item,item+'送到啦！','帮忙取了'+item][i]:
  ['今天拿到'+item+'啦！',item+'到手啦！','今天收到'+item+'啦！'][i]
 if(style===2&&i!==3)heading=item+(helper?'已送达':'已签收')
 if(r.kind==='activity')heading=title||'今天的校园邀约'
 if(i===0&&/借书|还书/.test(title))heading=title
 if(hide)heading=['今天的书本小记','一餐暖心的饭','今天的包裹小记','今天的小小约定'][i]
 const phrase=hide?['又一件小事，一起办好啦！','有人一起搭把手，真好。','今天的约定，已经完成。'][style]:detail(r,i)
 const meta=hide?'把这一天，悄悄收藏': [clean(r.time,16),clean(r.place,28)].filter(Boolean).join('  ·  ')
 return {index:i,first:secret?3:who,second:secret?4:other,heading,phrase,meta,
  date:hide?'':clean(r.date,10).replaceAll('-','.'),
  label:r.sample?'样例':r.simulated?'虚拟记录':'',
  fee:!hide&&Number.isFinite(r.fee)?r.fee+' 积分':'',private:hide}
}
let images
function load(){
 if(images)return images
 images=new Promise((resolve,reject)=>{
  if(root.DiaryArt16)return resolve(root.DiaryArt16)
  const script=document.createElement('script')
  script.onload=()=>{script.remove();resolve(root.DiaryArt16)}
  script.onerror=()=>{script.remove();reject(Error('分享素材未能加载'))}
  script.src='/16/card-art.js'
  document.head.append(script)
 }).then(files=>Promise.all(files.map(src=>{
  const img=new Image()
  img.src=src
  return img.decode().then(()=>img)
 }))).catch(error=>{images=null;delete root.DiaryArt16;throw error})
 return images
}
// Rects isolate the individual silhouettes, including the sprout, tails and cap.
const bodies=[[27,11,405,398],[434,14,389,397],[832,14,398,397],
 [29,414,404,407],[435,441,388,380],[827,429,404,392],
 [27,829,409,407],[437,840,383,395],[825,828,419,410]]
const props=[[72,104,523,476],[658,79,516,497],[76,692,509,473],[700,648,457,555]]
function shadow(c,x,y,w,h,a){
 c.save();c.translate(x,y);c.scale(w,h)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'rgba(82,43,16,'+a+')');g.addColorStop(1,'rgba(100,47,7,0)')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function compose(c,[bg,pets,items],v){
 const i=v.index
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high'
 c.drawImage(bg,(i%2)*701+3,Math.floor(i/2)*561+3,695,555,0,118,1080,869)
 const haze=c.createLinearGradient(0,65,0,230)
 haze.addColorStop(0,'#e8f2df');haze.addColorStop(.32,'#eef4e4');haze.addColorStop(1,'rgba(250,250,235,0)')
 c.fillStyle=haze;c.fillRect(0,0,1080,234)
 function pet(k,flip){
  c.save()
  if(flip){c.translate(1080,0);c.scale(-1,1)}
  const box=bodies[k],w=490,h=w*box[3]/box[2],x=8,y=885-h
  shadow(c,279,870,245,45,.39)
  shadow(c,279,870,158,21,.48)
  c.drawImage(pets,...box,x,y,w,h)
  c.restore()
 }
 pet(v.first,false);pet(v.second,true)
 const w=[313,276,294,208][i],h=w*props[i][3]/props[i][2]
 c.save()
 c.translate(540,[687,688,689,681][i])
 c.rotate([.045,-.045,-.05,.1][i])
 c.shadowColor='rgba(88,43,11,.22)';c.shadowBlur=18;c.shadowOffsetY=12
 c.drawImage(items,...props[i],-w/2,-h/2,w,h)
 c.restore()
}
function paper(c){
 c.fillStyle='#fffaf0';c.beginPath();c.moveTo(0,980)
 for(let x=0;x<1080;x+=36)c.lineTo(x+18,970),c.lineTo(x+36,980)
 c.lineTo(1080,1440);c.lineTo(0,1440);c.fill()
 let seed=321
 const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 c.fillStyle='rgba(128,86,40,.048)'
 for(let n=0;n<52000;n++){
  const x=rand()*1080,y=rand()*620
  c.fillRect(x,y<148?y:y+829,rand()*3,rand()*2)
 }
}
async function render(r,hide=false,secret=false){
 const v=layout(r,hide,secret)
 const [art]=await Promise.all([load(),document.fonts.load('40px N').catch(()=>{})])
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1440
 const c=canvas.getContext('2d')
 compose(c,art,v);paper(c)
 function text(s,x,y,size,max,color,bold=false,right=false){
  const type=bold?'"STKaiti","KaiTi","Kaiti SC",N,sans-serif':'N,"Microsoft YaHei",sans-serif'
  c.textAlign=right?'right':'left';c.fillStyle=color
  const font=()=>{c.font=(bold?'bold ':'')+size+'px '+type}
  font()
  while(size>36&&c.measureText(s).width>max){size-=2;font()}
  if(c.measureText(s).width>max){
   let a=Array.from(s)
   while(a.length&&c.measureText(a.join('')+'…').width>max)a.pop()
   s=a.join('')+'…'
  }
  c.fillText(s,x,y,max)
 }
 const green='#114438',pine='#104522'
 text('豚豚日记',62,92,60,310,green,true)
 if(v.label)text(v.label,350,87,30,180,'#496459')
 text(v.date,1017,90,44,385,green,false,true)
 text(v.heading,60,1144,102,963,pine,true)
 text(v.phrase,65,1244,49,950,'#604b39')
 c.fillStyle='#aac5ab';c.fillRect(65,1300,950,3)
 text(v.meta,65,1384,44,v.fee?743:949,'#1f6644')
 text(v.fee,1016,1384,44,175,'#1f6644',false,true)
 return canvas.toDataURL('image/png')
}
const api={layout,render,scene}
if(typeof module==='object'&&module.exports)module.exports=api
else root.DiaryPoster16=api
})(globalThis)
