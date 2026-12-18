
async function poster(r,privacy=false){
 const {o,vals,when,decision,stamp}=r
 const can=document.createElement('canvas'),c=can.getContext('2d')
 can.width=1080;can.height=1440
 const accent=accents[o.s],ink='#322c2b',muted='#675d53',cream=['#ffeada','#fbe7ed','#e8e4fa','#e0f0e2','#e1efff','#f9ead9','#e4efe9','#e5edff','#f2e9ff'][o.s]
 await document.fonts.load('36px N').catch(()=>{})
 const line=(t,x,y,size,fill=ink,bold=false,align='left',max=952)=>{
 c.font=(bold?'bold ':'')+size+'px N';c.textAlign=align;c.fillStyle=fill;c.fillText(t,x,y,max)
 }
 function rule(x,y,w,color,width=2){c.fillStyle=color;c.fillRect(x,y,w,width)}
 function star(x,y,d,fill){c.fillStyle=fill;c.beginPath();for(let i=0;i<8;i++){let t=i*Math.PI/4,a=d*(i%2?.28:1);c.lineTo(x+Math.cos(t)*a,y+Math.sin(t)*a)}c.fill()}
 c.fillStyle=cream;c.fillRect(0,0,1080,1440)
 c.globalAlpha=.13
 for(let i=38;i<1080;i+=40)for(let j=180;j<670;j+=40){c.fillStyle=accent;c.beginPath();c.arc(i,j,2,0,7);c.fill()}
 c.globalAlpha=1;rule(0,0,1080,accent,15)
 line('豚 豚 日 记',64,102,48,accent,true)
 if(r.sample)line('样例',359,98,29,muted)
 line(stamp.replaceAll('/',' . '),1014,99,33,muted,false,'right')
 rule(65,130,950,accent+'45')
 c.save()
 c.translate(544,410);c.rotate([-.065,.05,-.04][o.i%3])
 c.fillStyle='#ffffff';c.shadowColor='#61390927';c.shadowBlur=25;c.shadowOffsetY=12;c.fillRect(-248,-244,496,498);c.shadowColor='transparent'
 c.fillStyle='#fff6e7';c.fillRect(-227,-224,454,452)
 if(o.vector){
 const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(vector(o.s,decision?0:2));await im.decode()
 c.drawImage(im,-224,-201,448,402)
 }else{
 await sheet.decode()
 drawSprite(c,o.s,-227,-224,454,452)
 }
 c.save();c.translate(0,-245);c.rotate(-.035);c.fillStyle=accent+'ba';c.fillRect(-96,-21,192,42)
 for(let i=-86;i<88;i+=18)rule(i,-20,5,'#ffffff4a',41)
 c.restore();c.restore()
 ;[[145,346,28],[216,260,11],[884,342,20],[916,278,11],[912,549,29],[200,468,13]].forEach(([x,y,r],i)=>star(x,y,r,i%2?accent:'#e6a641'))
 c.save();c.translate(173,552);c.rotate(-.16)
 c.fillStyle='#fffdfa';c.strokeStyle=accent;c.lineWidth=3;c.beginPath();c.arc(0,0,80,0,Math.PI*2);c.fill();c.stroke()
 c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.stroke();line('江  城',0,-12,24,accent,true,'center');rule(-47,0,94,accent)
 line(types[o.i]+'型',0,36,25,accent,true,'center');c.restore()
 c.fillStyle='#fffdf8';c.beginPath();c.moveTo(0,688)
 for(let x=0;x<1080;x+=36)c.lineTo(x+18,677),c.lineTo(x+36,688)
 c.lineTo(1080,1440);c.lineTo(0,1440);c.fill()
 const n=privacy?'我的小豚':o.n
 line(`${n}  /  ${['今天的小任务','悄悄记下','今日备忘','搭子趣事','才没忘呢','慢慢记一笔'][o.i]}`,65,754,32,accent,true,'left',945)
 const title=privacy?'今天的委托':shorten(vals[0],19)
 let sz=65;c.font='bold '+sz+'px N'
 while(c.measureText(title).width>945&&sz>40)c.font='bold '+(--sz)+'px N'
 line(title,62,852,sz,ink,true)
 let body=r.story.slice()
 if(privacy)body=[r.safe,r.outcome]
 function layout(size){
 c.font=size+'px N'
 const rows=[]
 for(const t of body){
 let v=''
 for(const word of t.match(/\d\d:\d\d|\d+|./gu)||[]){
 if(v&&c.measureText(v+word).width>898&&!/^[。？！、，：；”]/.test(word)){rows.push(v);v=''}
 v+=word
 }
 if(v)rows.push(v)
 }
 return rows
 }
 let fs=42,rows=layout(fs)
 while(rows.length>7&&fs>30)rows=layout(--fs)
 const step=Math.min(83,Math.floor(365/rows.length))
 rows.forEach((t,i)=>line(t,65,941+step*i,Math.min(fs,step-6),ink))
 c.setLineDash([6,7]);c.strokeStyle='#d0bfa6';c.lineWidth=2;c.beginPath();c.moveTo(64,1272);c.lineTo(1016,1272);c.stroke()
 line(r.outcome,64,1346,36,accent,true)
 line(privacy?'':r.clock,1015,1346,34,ink,true,'right',475)
 line(privacy?'私密版 · 已隐藏昵称、地点与委托':o.n+(r.buddy?'   ×   '+r.buddy.n:''),64,1403,26,muted,false,'left',545)
 line(label(o),1016,1403,25,muted,false,'right')
 return can.toDataURL('image/png')
}

