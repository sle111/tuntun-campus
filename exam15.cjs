'use strict'
// 本机临时实例。使用全新端口和独立内存账本，退出即结束。
process.env.HOST='127.0.0.1'
process.env.PORT='0'
process.env.SAIG_EXAM15='isolated'
process.env.TUNT_ONLINE='1'
delete process.env.SAIG_LOCAL_RULES
const server=require('./app/public.cjs')
server.once('listening',()=>console.log('十单预检 · 用三个独立浏览器会话依次打开 http://127.0.0.1:'+server.address().port+'/#spring-lab'))
