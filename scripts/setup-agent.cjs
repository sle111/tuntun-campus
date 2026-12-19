'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { Writable } = require('node:stream')
const { createInterface } = require('node:readline/promises')
const { parseEnv } = require('node:util')
const { randomUUID } = require('node:crypto')
const { createAgent } = require('../app/agent.cjs')
const file = path.join(__dirname, '..', 'agent.local.env')
const vars = ['TUNT_AGENT_URL', 'TUNT_AGENT_MODEL', 'TUNT_AGENT_KEY']

function format(url, model, key) {
  const values = [url, model, key]
  if (values.some(v => !v || /[\s'"\\]/.test(v))) throw Error('invalid')
  const data = vars.map((name, i) => name + '="' + values[i] + '"').join('\n') + '\n'
  const env = parseEnv(data)
  if (values.some((v, i) => env[vars[i]] !== v) || !createAgent({env}).status().configured) throw Error('invalid')
  return data
}
function existing(target) {
  const stat = fs.lstatSync(target, { throwIfNoEntry: false })
  if (!stat) return null
  if (!stat.isFile() || stat.isSymbolicLink()) throw Error('unsafe file')
  return fs.readFileSync(target)
}
function save(target, data, approved) {
  const prev = existing(target)
  if (!prev) {
    if (approved !== null) throw Error('changed')
    fs.writeFileSync(target, data, { flag:'wx', mode:0o600 })
    return
  }
  if (!Buffer.isBuffer(approved) || !prev.equals(approved)) throw Error('confirmation required')
  const backup = target + '.' + Date.now() + '.bak'
  fs.writeFileSync(backup, prev, { flag:'wx', mode:0o600 })
  if (!prev.equals(fs.readFileSync(backup))) throw Error('backup failed')
  const tmp = target + '.' + randomUUID() + '.tmp'
  fs.writeFileSync(tmp, data, { flag:'wx', mode:0o600 })
  try {
    if (!prev.equals(existing(target))) throw Error('changed')
    fs.renameSync(tmp, target)
  } catch (err) {
    fs.unlinkSync(tmp)
    throw err
  }
  return path.basename(backup)
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('请在本机交互终端内运行，禁止通过管道传入密钥。')
    process.exitCode = 1
    return
  }
  let hide = false
  const output = new Writable({
    write(chunk, enc, done) {
      if (hide) done()
      else process.stdout.write(chunk, enc, done)
    }
  })
  const rl = createInterface({input:process.stdin, output, terminal:true, historySize:0})
  const ask = async prompt => (await rl.question(prompt)).trim()
  rl.once('SIGINT', () => { rl.close(); console.log('\n已取消。') })
  try {
    for (;;) {
      let agent
      try { agent = require('../app/online.cjs').create() } catch {}
      const external = vars.some(v => process.env[v] !== undefined)
      console.log('\n豚豚校园  ·  Agent 配置')
      console.log('当前配置' + (agent ? '已加载 ' + agent.status().model + '，可选 2 测试。' : '缺失或格式不正确。'))
      if (external) console.log('当前优先使用进程环境变量。若要改用本机文件，请先移除三项环境变量。')
      const menu = await ask('1 配置本机接口    2 发送一次连通测试（消耗额度）    0 退出\n请选择 > ')
      if (!menu || menu === '0') return
      if (menu === '2') {
        try {
          if (!agent) { console.log('当前没有可用配置。'); continue }
          await agent.run({kind:'ping'})
          console.log('连通测试通过，Agent 已按约定回复。')
        } catch (err) {
          console.log(err?.name === 'AgentError' ? err.message : '连接失败，请检查网络及服务端配置。')
        }
        continue
      }
      if (menu !== '1' || external) continue
      const prev = existing(file)
      if (prev && await ask('本机已有配置。将先备份再替换，确认请输入 YES > ') !== 'YES') continue
      const url = await ask('输入可信服务的完整 HTTPS 地址，结尾为 /chat/completions > ')
      const model = await ask('模型 ID > ')
      try { format(url, model, 'validate-only') }
      catch { console.log('地址或模型格式不正确，未写入。'); continue }
      process.stdout.write('输入 API Key（不回显，按回车保存）> ')
      let key
      hide = true
      try { key = await ask('') } finally { hide = false; console.log('') }
      let data
      try { data = format(url, model, key) }
      catch { console.log('密钥格式不正确，未写入。'); continue }
      const backup = save(file, data, prev)
      if (backup) console.log('旧配置备份到 ' + backup)
      console.log('已保存到 agent.local.env。请勿分享配置及备份文件。重启预览服务后生效。')
    }
  } finally { rl.close() }
}
module.exports = { format, existing, save }
if (require.main === module) main().catch(() => {
  process.exitCode = 1
  console.error('无法完成配置，请检查当前目录权限及文件状态。')
})
