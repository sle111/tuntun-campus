'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const window={}
vm.runInNewContext(fs.readFileSync(require.resolve('../app/16/journal.js'),'utf8'),{window,document:{addEventListener(){}}})
const {agenda,pending}=window.Diary16
const now=Date.parse('2026-12-21T01:00:00+08:00')
const meal={id:'SQ-1',created:now,food:'牛肉面',time:'11:30',place:'东门',owner:'D00',helper:'D01',helperName:'七喜',ownerName:'小禾',stage:'accepted'}
const meet={id:6,when:now+10*3600000,state:'yes',me:0,pets:[{n:'小禾'},{n:'七喜'}],task:'自习',where:'图书馆',votes:[true,true]}
test('日程按校园时间混排邀约、我发的与我接的互助，支持直达原单',()=>{
 const job={...meal,id:'SQ-2',time:'10:00',owner:'D02',helper:'D00',food:'取书'}
 const html=agenda({me:'D00',appointments:[meet],orders:[meal,job]},now)
 assert.match(html,/3 项待完成.*取书.*我接的.*待送达.*自习.*已约好.*牛肉面.*我发的.*等送达/)
 assert.match(html,/href="#order-SQ-2"/)
 assert.match(html,/data-sp="meetView:6"/)
 assert.doesNotMatch(html,/聊一聊|领取邀约|约同学|邀约设置/)
 assert.match(agenda({me:'D00',orders:[{...meal,stage:'delivered'}]},now),/待签收/)
 assert.match(agenda({me:'D01',orders:[{...meal,stage:'delivered'}]},now),/等签收/)
})
test('未确认、他人的订单、取消和已完成的事项不进日程，待确认的邀约仍可在消息操作',()=>{
 const appointments=['wait','done','cancel','late'].map(state=>({...meet,state,votes:[false,true]}))
 const orders=['open','offered','done','cancelled'].map(stage=>({...meal,stage}))
 orders.push({...meal,owner:'D02'})
 assert.match(agenda({me:'D00',orders,appointments},now),/暂无待完成的日程/)
 assert.equal(pending(appointments).match(/meetView:/g).length,1)
 assert.match(pending(appointments),/去确认/)
})
test('较早接受且仍未完成的邀约不被最近一百条历史挤掉',()=>{
 const {attach}=require('../app/meet-campus.cjs'),TT=require('../app/activity16.cjs')
 const db={durable:true,seats:{D00:{},D01:{}},meetState:TT.create()}
 const row={...meet,mode:'live',people:['D00','D01'],log:[]}
 db.meetState.items=[...Array.from({length:101},(_,i)=>({...row,id:100+i,state:'done'})),row]
 const snap=attach(db,{me:'D00',people:[{id:'D00',name:'小禾'}]},{},now)
 assert.equal(snap.appointments.filter(r=>r.state==='yes').length,1)
})
