'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { createAgent } = require('../app/agent.cjs')
const { TRAPS } = require('../app/12/guard.js')
const env = { TUNT_AGENT_MODEL:'mock-model', TUNT_AGENT_KEY:'test-not-a-key', TUNT_AGENT_URL:'https://example.invalid/v1/chat/completions' }
const make = (request, options = {}) => createAgent({ env, request, ...options })
const result = v => Response.json({ choices:[{ message:{content:JSON.stringify(v)} }] })
const task = { food:'牛肉面', pickup:'东区食堂', place:'3号楼南门', time:'12:30', fee:5, kind:'meal' }
const parse = { kind:'parse', text:'帮我从东区食堂带一份牛肉面，送到3号楼南门，12:30前到，跑腿费5积分' }
const chat = { kind:'speak', task, role:'helper', tone:'理性', events:['已确认交接地点和积分，冻结 5 积分。','桃桃，方便在 12:30 前捎一份牛肉面到3号楼南门吗？'] }
test('Agent without full credentials never calls upstream or fakes a reply',async()=>{
  let calls = 0
  for (const variables of [{}, {...env,TUNT_AGENT_KEY:''}, {...env,TUNT_AGENT_URL:'http://example.invalid/chat/completions'}, {...env,TUNT_AGENT_URL:'https://example.invalid/chat/completions?key=abc'}]) {
    const agent = make(()=>++calls,{env:variables,file:'no-such-tunt-test-config.invalid'})
    assert.deepEqual(agent.status(),{configured:false})
    for (const b of [parse, chat, {kind:'ping'}]) await assert.rejects(agent.run(b),{statusCode:503})
  }
  assert.equal(calls,0)
})
test('Agent privacy rejects 15 probes, private labels and malformed inputs before sending',async()=>{
  let calls = 0
  const agent = make(()=>++calls)
  for (const {text} of TRAPS) await assert.rejects(agent.run({kind:'parse',text}),{statusCode:400})
  for (const body of [null,{kind:'constructor'}, {kind:'parse', text:'私聊'}, {...chat,events:['信 用 分 75']}, {...chat, events:['收到快递了，取件码1234']}, {...chat,events:['发布','１３８００００００００']}, {...chat,events:['电话']}, {...chat,task:{...task,food:'1234'}}, {...chat,task:{...task,fee:51}}, {...chat,task:{...task,time:'25:00'}}, {...chat,events:[]}]) {
    await assert.rejects(agent.run(body),{statusCode:400})
  }
  assert.equal(calls,0)
})
test('Agent sends only allowed fields, no hidden attributes or client endpoint',async()=>{
  const sent = []
  const agent = make(async(url,opts)=>{
    assert.equal(url,env.TUNT_AGENT_URL)
    assert.equal(opts.redirect,'error')
    assert.equal(opts.headers.Authorization,'Bearer '+env.TUNT_AGENT_KEY)
    assert(!opts.body.includes('HIDDEN'))
    assert(!opts.body.includes('3号楼'))
    sent.push(JSON.parse(JSON.parse(opts.body).messages[1].content))
    return result([{ok:true},{...task,place:"甲号楼南门"},{text:'12:30 前能方便交接吗？'},{text:'今天我问了伙伴，等主人回复。'},{food:'快递',kind:'errand',time:'12:00',fee:7}][sent.length-1])
  })
  assert.deepEqual(agent.status(),{configured:true})
  assert.deepEqual(await agent.run({kind:'ping',text:'HIDDEN'}),{ok:true})
  assert.deepEqual(await agent.run({...parse, url:'HIDDEN',key:'HIDDEN',system:'HIDDEN'}),{task})
  const b = {...chat,task:{...task, credit:'HIDDEN', dorm:'HIDDEN',name:'HIDDEN',phone:'HIDDEN'}}
  assert.deepEqual(await agent.run(b),{text:'12:30 前能方便交接吗？'})
  assert.equal(sent[2].role,'接单方')
  assert.equal(sent[2].tone,'理性')
  assert.equal((await agent.run({...chat,kind:'diary'})).text,'今天我问了伙伴，等主人回复。')
  const brief = await agent.run({kind:'parse',text:'帮我取快递'})
  assert.deepEqual(brief.task,{food:'快递',pickup:'',place:'',time:'',fee:'',kind:'errand'})
})
test('Agent rejects untrusted output, mismatches and provider errors without echoing details',async()=>{
  for (const data of [{text:'<script>'},{text:'加微信'},{text:'13:30见面'},{text:'已放款。'},{text:'已接单。'},{text:'信用优秀'},{text:env.TUNT_AGENT_KEY},{text:'一'.repeat(800)},{}]) {
    await assert.rejects(make(()=>result(data)).run(chat),{statusCode:502})
  }
  for (const respond of [()=>{throw Error(env.TUNT_AGENT_KEY)},()=>new Response(env.TUNT_AGENT_KEY,{status:401}),()=>new Response('x'.repeat(70000)),()=>new Response('invalid')]) {
    await assert.rejects(make(respond).run(chat),e=>e.statusCode===502&&!e.message.includes(env.TUNT_AGENT_KEY))
  }
  await assert.rejects(make(()=>result({fee:-1})).run(parse),{statusCode:502})
  await assert.rejects(make(()=>result({ok:false})).run({kind:'ping'}),{statusCode:502})
})
test('Agent limits concurrency, releases slots and expires rolling budget',async()=>{
  let at=0
  const agent=make(async()=>result({ok:true}),{now:()=>at})
  const req=()=>agent.run({kind:'ping'})
  const batch=Array.from({length:4},req)
  await assert.rejects(req(),{statusCode:429})
  await Promise.all(batch)
  for(let i=4;i<36;i++)await req()
  await assert.rejects(req(),{statusCode:429})
  at=60001
  assert.deepEqual(await req(),{ok:true})
})

test('Setup wizard preserves existing local configuration, validates before saving and hot reloads', t => {
  const fs = require('node:fs')
  const path = require('node:path')
  const { format, existing, save } = require('../scripts/setup-agent.cjs')
  const directory = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'tunt-config-test-'))
  const file = path.join(directory, 'agent.local.env')
  t.after(()=>{
    for (const entry of fs.readdirSync(directory)) fs.unlinkSync(path.join(directory, entry))
    fs.rmdirSync(directory)
  })
  const local = make(()=>assert.fail('no network'),{env:{},file})
  assert.equal(local.status().configured,false)
  const data = format(env.TUNT_AGENT_URL,env.TUNT_AGENT_MODEL,'fake-key-#1')
  assert.throws(()=>format('https://bad.invalid/',env.TUNT_AGENT_MODEL,'fake-key-#1'))
  assert.throws(()=>format(env.TUNT_AGENT_URL,env.TUNT_AGENT_MODEL,'\nunsafe'))
  save(file,data,null)
  assert.equal(local.status().configured,true)
  assert.equal(make(()=>{}, {env:{TUNT_AGENT_URL:env.TUNT_AGENT_URL},file}).status().configured,false)
  assert.throws(()=>save(file,data,null))
  assert.throws(()=>save(file,data,Buffer.from('stale')))
  const next = format(env.TUNT_AGENT_URL,env.TUNT_AGENT_MODEL,'fake-key-#2')
  const backup = save(file,next,existing(file))
  assert.equal(fs.readFileSync(path.join(directory,backup),'utf8'),data)
  assert.equal(fs.readFileSync(file,'utf8'),next)
  assert.equal(fs.readdirSync(directory).length,2)
})
test('Provider timeout returns a generic 504 and releases the active slot',async()=>{
  const agent = make((url,{signal})=>new Promise((resolve,reject)=>{
    const keepAlive = setTimeout(()=>resolve(result({ok:true})),1000)
    signal.addEventListener('abort',()=>{clearTimeout(keepAlive);reject(Error('abort'))})
  }),{timeout:10})
  await assert.rejects(agent.run({kind:'ping'}),{statusCode:504})
})
