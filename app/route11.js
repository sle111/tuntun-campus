// 位置只留在设备，广场不接收坐标。距离和精度以米为单位。
;(function(root,factory){
 const api=factory()
 if(typeof module==='object')module.exports=api
 else root.Route11=api
})(globalThis,()=>{
 'use strict'
 const names=['东区食堂','西区食堂','一食堂','二食堂','三食堂']
 const rad=n=>n*Math.PI/180
 const valid=p=>p&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180&&Number.isFinite(p.accuracy)&&p.accuracy>=0
 function distance(p,q){
  const a=Math.sin(rad(p.latitude-q.latitude)/2)**2+Math.cos(rad(p.latitude))*Math.cos(rad(q.latitude))*Math.sin(rad(p.longitude-q.longitude)/2)**2
  return 12742000*Math.asin(Math.min(1,Math.sqrt(a)))
 }
 function locate(p,sites){
  if(!valid(p)||p.accuracy>45)return {name:'',message:'信号较弱，等待更准确的位置'}
  const near=names.filter(name=>valid(sites[name])&&distance(p,sites[name])<=sites[name].radius+p.accuracy+sites[name].accuracy)
  if(!near.length)return {name:'',message:'不在已标定食堂内'}
  const name=near[0],q=sites[name]
  if(near.length!==1||distance(p,q)+p.accuracy+q.accuracy>q.radius)return {name:'',message:'靠近边界，暂不推荐'}
  return {name,message:'已检测到 '+name}
 }
 function matches(s,name,reason,clock){
  if(!s||!names.includes(name))return []
  const p=s.people.find(x=>x.id===s.me)
  if(!p||p.enabled===false)return []
  return s.orders.filter(o=>{
   if(o.stage!=='open'||o.owner===s.me||o.helper||o.proposal||o.refused?.includes(s.me)||o.target&&o.target!==s.me)return false
   const sender=s.people.find(x=>x.id===o.owner)
   if(sender?.building!=null&&sender.building!==p.building)return false
   if(o.canteen!==name||o.dorm!==p.building+'号楼'||clock&&o.time<=clock||reason(s,o,s.me))return false
   const dest=String(o.place).match(/([1-7一二三四五六七])号?(?:楼|栋)/)
   if(dest&&(+dest[1]||'〇一二三四五六七'.indexOf(dest[1]))!==p.building)return false
   return true
  }).sort((a,b)=>Number(a.seed)-Number(b.seed)||a.time.localeCompare(b.time)||b.fee-a.fee)
 }
 function device(onChange){
  const key='meal11.local.sites.v1'
  let sites={},mode='off',name='',message='未开启',watch=null,generation=0,deadline,calibrating=false
  try{sites=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{}
  const geo=navigator.geolocation
  const params={enableHighAccuracy:true,timeout:18000,maximumAge:5000}
  function emit(n,msg){name=n;message=msg;onChange()}
  function stop(){
   generation++;clearTimeout(deadline)
   if(watch!==null)geo?.clearWatch(watch)
   watch=null;calibrating=false;name='';mode='off'
  }
  const fail=e=>{stop();emit('',e.code===1?'没有定位权限，可切换虚拟校园':'定位不可用，可重新检测')}
  function ok(){
   if(!window.isSecureContext||!geo){emit('','当前环境不支持定位，请用 HTTPS 或本机地址');return false}
   return true
  }
  function start(initial){
   stop()
   if(!Object.keys(sites).length){emit('','请先在食堂现场标定');return}
   if(!ok())return
   mode='gps';emit('','正在检测位置…')
   const gen=generation
   const assess=pos=>{
    if(gen!==generation||document.hidden)return
    const found=locate(pos.coords,sites)
    clearTimeout(deadline)
    if(Date.now()-pos.timestamp>90000)return emit('','定位已过期，请重新检测')
    deadline=setTimeout(()=>{if(gen===generation)start()},90000)
    emit(found.name,found.message)
   }
   if(initial)assess(initial)
   watch=geo.watchPosition(assess,e=>{
    if(gen!==generation)return
    if(e.code===1)return fail(e)
    clearTimeout(deadline)
    emit('','信号中断，正在重新定位…')
    deadline=setTimeout(()=>{if(gen===generation)start()},4000)
   },params)
  }
  function mark(site,radius){
   stop()
   if(!ok()||!names.includes(site)||![50,80,120].includes(radius))return
   const gen=generation
   calibrating=true;emit('','正在标定 '+site+'…')
   geo.getCurrentPosition(pos=>{
    if(gen!==generation)return
    calibrating=false
    const {latitude,longitude,accuracy}=pos.coords
    if(!valid(pos.coords)||accuracy>Math.min(30,radius/2)||Date.now()-pos.timestamp>30000)return emit('','定位精度不足，请移到信号好的位置重试')
    const next={...sites,[site]:{latitude,longitude,accuracy,radius}}
    try{localStorage.setItem(key,JSON.stringify(next));sites=next}catch{return emit('','此浏览器无法保存标定点')}
    start(pos)
   },e=>{if(gen===generation)fail(e)},params)
  }
  function simulate(site){stop();mode='demo';emit(names.includes(site)?site:'',names.includes(site)?site:'食堂外')}
  function off(){stop();emit('','未开启')}
  function remove(site){
   delete sites[site];localStorage.setItem(key,JSON.stringify(sites))
   if(mode==='gps'&&Object.keys(sites).length)start();else off()
  }
  document.addEventListener('visibilitychange',()=>{
   if(mode!=='gps')return
   if(document.hidden){stop();mode='gps';emit('','暂停检测')}else start()
  })
  window.addEventListener('pagehide',()=>{if(mode==='gps'||calibrating)stop()})
  return {start,mark,simulate,off,remove,get status(){return {sites,mode,name,message,calibrating}}}
 }

function campusPath(canteen, dorm) {
  const canteenIndex = names.indexOf(canteen);
  const dormNames = ['1号楼', '2号楼', '3号楼', '4号楼', '5号楼', '6号楼', '7号楼'];
  const dormIndex = dormNames.indexOf(dorm);

  if (canteenIndex === -1 || dormIndex === -1) {
    return '';
  }

  const canteenPoints = [
    [294, 43],
    [64, 43],
    [62, 110],
    [180, 95],
    [298, 110]
  ];
  const dormPoints = [
    [48, 195],
    [136, 195],
    [224, 195],
    [312, 195],
    [78, 263],
    [180, 263],
    [282, 263]
  ];
  const lowerGaps = [92, 180, 268];

  const [startX, startY] = canteenPoints[canteenIndex];
  const [endX, endY] = dormPoints[dormIndex];
  const commands = [`M${startX} ${startY}`];

  if (canteenIndex < 2) {
    commands.push(
      'V76',
      `H${canteenIndex === 0 ? 244 : 116}`,
      'V153'
    );
  } else {
    commands.push('V153');
  }

  if (dormIndex < 4) {
    commands.push(`H${endX}`, `V${endY}`);
  } else {
    commands.push(
      `H${lowerGaps[dormIndex - 4]}`,
      'V230',
      `H${endX}`,
      `V${endY}`
    );
  }

  return commands.join('');
}

 return {names,matches,locate,distance,device,campusPath}
})

