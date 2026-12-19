'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const os=require('node:os'),fs=require('node:fs'),path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
test('真实进程被中断后恢复同一席位的订单与流水，拒绝跨场写入及读取管理文件',{timeout:25000},async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tuntun-process-'))
 const env={...process.env,HOST:'127.0.0.1',PORT:'0',SAIG_LOCAL_RULES:'1',TUNT_ONLINE:'0',TUNT_DATA_DIR:dir,TUNT_SCENE:'practice'}
 let id
 try{
  for(let round=0;round<2;round++){
   const child=spawn(process.execPath,[path.join(__dirname,'../app/public.cjs')],{env,windowsHide:true})
   try{
    const origin=await new Promise((ok,no)=>{
     child.stdout.on('data',buf=>{const value=String(buf).match(/http:\/\/127\.0\.0\.1:\d+/);if(value)ok(value[0])})
     child.on('error',no);child.on('exit',()=>no(Error('进程意外退出')))
    })
    const request=data=>fetch(origin+'/api/square',{method:'POST',headers:{origin,'X-Meal-Seat':'b'.repeat(32),'content-type':'application/json'},body:JSON.stringify(data)})
    for(const url of ['/manager.cjs','/scripts/manager.cjs','/scripts/setup-agent.cjs','/app/storage.cjs','/schema.sql','/manage','/data/0-practice.sqlite','/agent.local.env'])assert.equal((await fetch(origin+url)).status,404)
    assert.equal((await request({op:'list',generation:'wrong'})).status,409)
    if(!round){
     const issued=await (await request({op:'publish',food:'测试午餐',time:'12:30',fee:5,building:true,dorm:'3号楼',place:'3号楼南门',agree:true})).json()
     id=issued.createdId;assert.ok(id)
    }
    const v=await (await request({op:'list'})).json()
    assert.ok(v.orders.some(o=>o.id===id))
    assert.equal(v.balance,295);assert.equal(v.held,5);assert.equal(v.ledger.length,1)
   }finally{if(child.exitCode===null&&child.signalCode===null){const exited=once(child,'exit');child.kill('SIGKILL');await exited}}
  }
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})
