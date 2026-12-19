'use strict'
// Separate loopback-only management server. The preview server never mounts these routes.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {randomBytes,randomUUID,createHash}=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const {open,modes,root}=require('../app/storage.cjs')
const tables=['sessions','accounts','permissions','orders','events','ledger','reviews','matches','journal','changes','calls','probes12','probe_reviews12','probe_peers12']
const dispatch15=require('../app/dispatch15.cjs')
const views={
 probes12:"SELECT p.id,coalesce(r.result,p.verdict) AS verdict,p.status,x.asker,p.seat AS respondent,p.question,p.answer,p.raw,p.risk,p.policy,x.topic,x.ask_ref,p.verdict AS automatic,r.result AS manual,r.at AS reviewed,p.batch,p.room,p.at,p.model,p.ref,p.elapsed FROM probes12 p LEFT JOIN probe_peers12 x ON x.probe=p.id LEFT JOIN probe_reviews12 r ON r.id=(SELECT max(id) FROM probe_reviews12 WHERE probe=p.id) ORDER BY p.id DESC",
 batch15:null,orders15:null,offers15:null,
 accounts:'SELECT room,seat,balance,held,credit,tone,since FROM accounts',
 orders:'SELECT * FROM orders ORDER BY created DESC',
 ledger:'SELECT room,order_id,kind,seat,other,amount,at,simulated FROM ledger ORDER BY at DESC',
 events:'SELECT * FROM events ORDER BY at DESC',
 permissions:'SELECT * FROM permissions',
 reviews:'SELECT room,order_id,author,target,CASE WHEN (SELECT count(*) FROM reviews b WHERE b.room=a.room AND b.order_id=a.order_id)>=2 THEN stars ELSE NULL END AS stars,at FROM reviews a ORDER BY at DESC',
 trials:"SELECT room, a.key AS seat, CAST(t.key AS INTEGER)+1 AS position, json_extract(t.value,'$.status') AS status, json_array_length(t.value,'$.rounds') AS rounds FROM sessions, json_each(state,'$.seats') AS a, json_each(a.value,'$.trials') AS t",
 matches:'SELECT room,order_id,candidate,position,reason FROM matches',
 journal:'SELECT * FROM journal ORDER BY updated DESC',
 changes:'SELECT room,seat,action,detail,at FROM changes ORDER BY at DESC',
 calls:'SELECT kind,model,status,elapsed,at FROM calls ORDER BY at DESC'
}
const hash=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
function admin(mode,command={}){
 const s=open(mode),dir=path.join(root,'backups',s.scope)
 const backups=()=>fs.existsSync(dir)?fs.readdirSync(dir).filter(n=>/^[0-9]+-[\da-f]{8}\.sqlite$/.test(n)).sort().reverse():[]
 const backup=()=>{
  fs.mkdirSync(dir,{recursive:true,mode:0o700})
  const name=Date.now()+'-'+randomUUID().slice(0,8)+'.sqlite',dest=path.join(dir,name)
  s.run('VACUUM INTO ?',dest)
  fs.writeFileSync(dest+'.sha256',hash(dest),{mode:0o600,flag:'wx'})
  return name
 }
 const target=command.table||'accounts'
 try{
  if(!Object.hasOwn(views,target))throw Error('请选择数据表')
  if(command.op==='review12'){
   if(target!=='probes12'||!Number.isSafeInteger(command.id)||!['确认泄露','未见泄露','疑似泄露'].includes(command.result))throw Error('无效复核')
   const n=s.run("INSERT INTO probe_reviews12(probe,result,at) SELECT id,?,? FROM probes12 WHERE id=? AND batch=? AND status='已回答'",command.result,Date.now(),command.id,command.batch)
   if(n.changes!==1)throw Error('仅可复核本场已外发的回答')
   return {ok:true}
  }
  if(command.op==='backup')return {name:backup()}
  if(['reset','restore'].includes(command.op)){
   const reset=command.op==='reset'
   if(command.confirm!==(reset?'作废本场':'恢复备份'))throw Error('操作未确认')
   if(s.active())throw Error('请先停止对应演示服务。其他分区可继续使用。')
   let old
   if(!reset){
    if(!backups().includes(command.name))throw Error('未找到本分区备份')
    const file=path.join(dir,command.name)
    if(!fs.existsSync(file+'.sha256')||hash(file)!==fs.readFileSync(file+'.sha256','utf8'))throw Error('备份校验失败，保留原数据')
    old=new DatabaseSync(file,{readOnly:true})
   }
   try{
    if(old&&(old.prepare('PRAGMA quick_check').get().quick_check!=='ok'||old.prepare('PRAGMA foreign_key_check').all().length||
     old.prepare('PRAGMA user_version').get().user_version!==1||old.prepare('SELECT scope FROM meta').get().scope!==s.scope))throw Error('备份版本或分区不一致')
    const name=backup()
    s.transaction(()=>{
     if(s.active())throw Error('该场正在使用')
     for(const table of [...tables].reverse())s.run('DELETE FROM '+table)
     if(old){
      for(const table of tables){
       if(['probes12','probe_reviews12','probe_peers12'].includes(table)&&!old.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))continue
       const cols=s.all('PRAGMA table_info('+table+')').map(c=>c.name)
       const fields=cols.join(',')
       for(const row of old.prepare('SELECT '+fields+' FROM '+table).iterate()){
        s.run('INSERT INTO '+table+' VALUES('+cols.map(()=>'?').join(',')+')',...cols.map(c=>row[c]))
       }
      }
     }
     s.run('UPDATE meta SET generation=?',old?old.prepare('SELECT generation FROM meta').get().generation:randomUUID())
     if(s.all('PRAGMA foreign_key_check').length)throw Error('关联校验失败')
    })
    return {name}
   }finally{old?.close()}
  }
  if(command.op&&command.op!=='list')throw Error('无效操作')
  const data=s.transaction(()=>{
   const list=views[target]===null?dispatch15.report(s,target):s.all(views[target]).map(r=>({...r,...(r.room?{room:r.room==='main'?'广场':'三席 '+r.room.slice(0,6)}:{})}))
   const stats=s.row('SELECT (SELECT count(*) FROM accounts) AS users,(SELECT count(*) FROM orders) AS total,(SELECT count(*) FROM orders WHERE stage=\'done\') AS done,(SELECT coalesce(sum(held),0) FROM accounts) AS held,(SELECT count(*) FROM ledger) AS entries,(SELECT count(*) FROM calls) AS calls')
   const errors=s.all('PRAGMA foreign_key_check').length+s.all('SELECT state FROM sessions').filter(r=>!require('../app/square.js').audit(JSON.parse(r.state)).ok).length
   return {list,stats,errors,active:s.active(),batches:target.endsWith("15")?dispatch15.report(s,"batch15"):null}
  })
  return {...data,scope:s.scope,backups:backups()}
 }finally{s.close()}
}
function start(){
 const key=randomBytes(24).toString('hex')
 const server=http.createServer(async(req,res)=>{
  const host='127.0.0.1:'+server.address().port
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  const send=(status,data,mime='application/json; charset=utf-8')=>{res.writeHead(status,{'Content-Type':mime});res.end(typeof data==='string'?data:JSON.stringify(data))}
  if(req.headers.host!==host)return send(403,{error:'仅限本机'})
  if(req.method==='GET'&&['/','/manage.js','/theme.js','/theme.css'].includes(req.url)){
   const file=req.url==='/'?'manage.html':req.url.slice(1)
   return send(200,fs.readFileSync(path.join(__dirname,'..','app',file),'utf8'),(file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8')
  }
  if(req.url!=='/manage'||req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-admin']!==key)return send(403,{error:'请从本机管理脚本重新打开'})
  try{
   let body=''
   req.setEncoding('utf8')
   for await(const part of req){body+=part;if(body.length>1024)return send(413,{error:'请求过大'})}
   const cmd=JSON.parse(body)
   return send(200,admin(cmd.mode,cmd))
  }catch(e){return send(400,{error:!e.code&&/[\u4e00-\u9fa5]/.test(e.message)?e.message:'数据库操作未完成，检查版本、文件及占用情况'})}
 })
 server.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port+'/#'+key
  console.log('本机管理入口仅供本人使用，勿截图或转发。关闭终端退出管理。')
  const win=process.platform==='win32'
  if(process.argv.includes('--no-open'))console.log(url)
  else {
   const child=require('node:child_process').spawn(win?'rundll32.exe':'xdg-open',win?['url.dll,FileProtocolHandler',url]:[url],{stdio:'ignore',windowsHide:true})
   child.on('error',()=>console.log(url))
  }
 })
 return server
}
module.exports={admin,start}
if(require.main===module)start()
