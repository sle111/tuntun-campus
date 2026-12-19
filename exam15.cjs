'use strict'
// 本机临时实例。动态端口，现场匹配记录保存在独立 SQLite 验收分区。
process.env.HOST='127.0.0.1'
process.env.PORT='0'
process.env.SAIG_EXAM15='isolated'
process.env.TUNT_ONLINE='1'
delete process.env.SAIG_LOCAL_RULES
const server=require('./app/public.cjs')
server.once('listening',()=>console.log('第 15 题 · 导师逐条发布，后台选择「十单验收」分区。请在同一标签页打开 http://127.0.0.1:'+server.address().port+'/#spring-lab'))
