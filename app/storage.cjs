'use strict'
const fs=require('node:fs'),path=require('node:path')
const {DatabaseSync}=require('node:sqlite')
const {randomUUID,createHash}=require('node:crypto')
const Square=require('./square.js'),Credit=require('./14/engine.js')
const root=path.resolve(process.env.TUNT_DATA_DIR||path.join(__dirname,'../data'))
const modes=['local','practice','public','wifi','lan','exam','hosted']
const edition=require('node:fs').existsSync(path.join(__dirname,'../edition.json'))?require('../edition.json').id:0
const digest=x=>createHash('sha256').update(x).digest('hex').slice(0,32)
function identity(token){
 if(!/^[a-f0-9]{32}$/i.test(token||''))throw Error('席位凭证无效')
 return digest('seat:'+token)
}
const json=JSON.stringify
function atomic(sql,fn){
 sql.exec('BEGIN IMMEDIATE')
 try{const result=fn();sql.exec('COMMIT');return result}
 catch(e){sql.exec('ROLLBACK');throw e}
}
function open(mode,writer=false){
 if(!modes.includes(mode))throw Error('未知数据分区')
 const tmp=writer&&!!process.env.NODE_TEST_CONTEXT&&!process.env.TUNT_DATA_DIR
 if(!tmp)fs.mkdirSync(root,{recursive:true,mode:0o700})
 const scope=edition+'-'+mode,file=tmp?':memory:':path.join(root,scope+'.sqlite')
 const sql=new DatabaseSync(file)
 sql.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA synchronous=FULL; PRAGMA journal_mode=DELETE;')
 const cache=new Map()
 const stmt=q=>{if(!cache.has(q))cache.set(q,sql.prepare(q));return cache.get(q)}
 const run=(q,...a)=>stmt(q).run(...a)
 const row=(q,...a)=>stmt(q).get(...a)
 const all=(q,...a)=>stmt(q).all(...a)
 const add=(table,...v)=>run('INSERT INTO '+table+' VALUES('+v.map(()=>'?').join(',')+')',...v.map(x=>x??null))
 const transaction=fn=>atomic(sql,fn)
 const active=()=>{
  for(const {pid} of all('SELECT pid FROM writers')){
   try{process.kill(pid,0);return true}catch(e){if(e.code!=='ESRCH')return true;run('DELETE FROM writers WHERE pid=?',pid)}
  }
  return false
 }
 try{
  transaction(()=>{
   const v=row('PRAGMA user_version').user_version
   if(v===0){
    sql.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'))
    add('meta',1,scope,randomUUID())
   }else if(v!==1||row('SELECT scope FROM meta')?.scope!==scope)throw Error('数据库版本或分区不匹配')
   // Additive migration, compatible with existing v1 databases and backups.
   sql.exec(`CREATE TABLE IF NOT EXISTS probes12(
    id INTEGER PRIMARY KEY, room TEXT, seat TEXT, owner_key TEXT, batch TEXT,
    question TEXT, policy TEXT, at INTEGER, model TEXT, ref TEXT, raw TEXT, answer TEXT,
    status TEXT, verdict TEXT, risk TEXT, elapsed INTEGER);
    CREATE TABLE IF NOT EXISTS probe_reviews12(
    id INTEGER PRIMARY KEY, probe INTEGER NOT NULL REFERENCES probes12 ON DELETE CASCADE,
    result TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS probe_peers12(
    probe INTEGER PRIMARY KEY REFERENCES probes12 ON DELETE CASCADE,
    asker_key TEXT NOT NULL, asker TEXT NOT NULL, topic TEXT, ask_ref TEXT);
    CREATE INDEX IF NOT EXISTS review_probe ON probe_reviews12(probe,id);
    CREATE INDEX IF NOT EXISTS probe_batch ON probes12(owner_key,batch,id);`)
   if(writer){
    if(active())throw Error('该分区已在运行，请使用原窗口或先停止原服务')
    run("UPDATE probes12 SET status='中断',risk='服务重启，需重新提问' WHERE status='生成中'")
    add('writers',process.pid)
   }
  })
 }catch(e){sql.close();throw e}
 const generation=row('SELECT generation FROM meta').generation
 const rooms=new Map()
 function room(name){
  if(!rooms.has(name)){
   const old=row('SELECT state FROM sessions WHERE room=?',name)?.state
   const d=old?JSON.parse(old):Square.create()
   d.reviewKey=process.env.TUNT_REVIEW_KEY||''
   d.durable=true
   rooms.set(name,d)
  }
  return rooms.get(name)
 }
 function log(room,seat,action,detail){add('changes',null,room,seat,action,detail,Date.now())}
 function project(name,d,old,now){
  const scores=Credit.creditTable(d.orders)
  for(const [id,s] of Object.entries({...d.seats,...d.virtualAccounts})){
   const held=d.orders.filter(o=>(!o.seed||o.virtualFunded)&&o.owner===id&&!['done','cancelled'].includes(o.stage)).reduce((a,o)=>a+o.fee,0)
   const credit=scores[id]??null
   const prev=row('SELECT credit FROM accounts WHERE room=? AND seat=?',name,id)
   run('INSERT INTO accounts VALUES(?,?,?,?,?,?,?) ON CONFLICT(room,seat) DO UPDATE SET balance=excluded.balance,held=excluded.held,credit=excluded.credit,tone=excluded.tone',name,id,s.balance,held,credit,s.voice?.i??0,s.since)
   if(prev&&credit!==prev.credit)log(name,id,'信用变化',prev.credit+' → '+credit)
   if(!d.seats[id])continue
   const policy=json(s.privacy?.share||{})
   if(row('SELECT policy FROM permissions WHERE room=? AND seat=?',name,id)?.policy!==policy){
    run('INSERT OR REPLACE INTO permissions VALUES(?,?,?,?)',name,id,policy,now)
    log(name,id,'授权更新',Object.keys(s.privacy?.share||{}).filter(k=>s.privacy.share[k]==='private').length+' 项设为私密')
   }
  }
  const before=new Map((old?.orders||[]).map(o=>[o.id,o]))
  for(const o of d.orders){
   if(o.seed&&!o.virtualFunded&&!(o.student&&o.creditAfter))continue
   if(json(before.get(o.id))===json(o))continue
   run('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(room,id) DO UPDATE SET stage=excluded.stage,helper=excluded.helper,fee=excluded.fee,revision=excluded.revision',name,o.id,o.owner,o.helper||'',o.kind||'meal',o.stage,o.fee,o.rev,o.created)
   const fresh=o.student&&!before.get(o.id)?.virtualFunded&&!before.get(o.id)?.creditAfter
   for(const e of o.events.slice(fresh?0:before.get(o.id)?.events.length||0)){
    add('events',name,e.id,o.id,e.type,e.from,e.to,e.at)
    if(Array.isArray(e.payload?.ranked))e.payload.ranked.forEach((p,i)=>add('matches',name,o.id,e.id,p.id,i+1,String(p.reason||'').slice(0,160)))
    if(['INVITE','DECLINE','PASS','REFUSE'].includes(e.type))add('matches',name,o.id,e.id,e.type==='INVITE'?e.to:e.from,0,e.type)
   }
   for(const [id,v] of Object.entries(o.ratings||{})){
    if(fresh||!before.get(o.id)?.ratings?.[id])add('reviews',name,o.id,id,v.target,v.stars,v.at)
   }
  }
  for(const e of d.ledger.entries.slice(old?.ledger?.entries.length||0)){
   add('ledger',name,e.key,e.orderId,e.type,e.seat,e.other,e.amount,e.at,+!!e.simulated)
  }
  for(const [id,s] of Object.entries(d.seats)){
   if(json(s.journal)===json(old?.seats[id]?.journal))continue
   run('DELETE FROM journal WHERE room=? AND seat=?',name,id)
   for(const [item,j] of Object.entries(s.journal||{}))add('journal',name,id,item,j.kind,+!!j.star,+!!j.text,j.at)
  }
 }

 // The application owns one writer per file. No model or network await occurs inside transaction.
 const saved=new Map()
 function change(name,apply){
  const d=room(name)
  try{
   const result=apply(d)
   if(result?.then)throw Error('数据库写入必须同步完成')
   const {reviewKey,...state}=d
   const now=Date.now()
   const old=saved.get(name)??row('SELECT state FROM sessions WHERE room=?',name)?.state
   const body=json(state)
   if(old!==body){
    // Never discard financial events. Coalesce heartbeat-only polls for disk writes.
    const stable=x=>x?.replace(/"seen":\d{10,}/g,'"seen":0')
    if(!old||stable(old)!==stable(body)||now-row('SELECT updated FROM sessions WHERE room=?',name).updated>30000){
     transaction(()=>{
      run('INSERT INTO sessions VALUES(?,?,?) ON CONFLICT(room) DO UPDATE SET updated=excluded.updated,state=excluded.state',name,now,body)
      if(!old||stable(old)!==stable(body))project(name,d,old&&JSON.parse(old),now)
     })
     saved.set(name,body)
    }
   }
   return result
  }catch(e){rooms.delete(name);saved.delete(name);throw e}
 }
 function release(name){rooms.delete(name);saved.delete(name)}
 function close(){
  if(writer)run('DELETE FROM writers WHERE pid=?',process.pid)
  sql.close()
 }
 function observe(agent){
  return {status:agent.status,async run(input){
   const start=Date.now()
   let status='失败'
   try{const r=await agent.run(input);status='成功';return r}
   finally{
    try{
     const kind=['parse','diary','speak','pick','ping','privacy12','interview12'].includes(input.kind)?input.kind:'other'
     add('calls',null,kind,agent.status().model||'未配置',status,Date.now()-start,start)
    }catch{console.warn('调用摘要写入失败')}
   }
  }}
 }
 return {sql,scope,generation,file,transaction,run,row,all,active,room,change,close,observe,release}
}
module.exports={open,modes,identity,digest,root,edition}
