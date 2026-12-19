'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {layout,scene}=require('../app/16/poster.js')
const book={pet:{n:'小满',s:3,i:1},buddy:{s:5},peer:'阿柚',kind:'errand',title:'帮忙取教材',date:'2026-12-18',time:'16:30',arrivalClock:'16:27',dayOfArrival:'2026-12-18',place:'图书馆东门',fee:4,beats:[{type:'ARRIVED'}]}
test('三个场景及通用画面按实际任务选择，忽略地点中的误导词',()=>{
 assert.equal(scene(book),0)
 assert.equal(scene({...book,title:'带一份热干面'}),1)
 assert.equal(scene({...book,title:'取快递'}),2)
 assert.equal(scene({...book,title:'捡到的雨伞',place:'图书馆快递柜'}),3)
 assert.equal(scene({...book,title:'一起自习',kind:'activity'}),3)
})
test('双方 9 种外观独立选择，接单人有自己的叙述视角',()=>{
 for(let s=0;s<9;s++)for(let other=0;other<9;other++){
  const v=layout({...book,pet:{s},buddy:{s:other}})
  assert.deepEqual([v.first,v.second],[s,other])
 }
 assert.match(layout({...book,actor:'helper'}).phrase,/我早到了三分钟/)
 assert.equal(layout(book).phrase,'说好四点半，阿柚早到了三分钟。')
 assert.doesNotMatch(layout({...book,beats:[]}).phrase,/早到/)
 assert.doesNotMatch(layout({...book,dayOfArrival:'2026-12-17'}).phrase,/早到/)
})
test('隐藏详情时不含精确资料，完全隐藏时也不暴露场景和双方形象',()=>{
 const a=layout(book,true),b=layout(book,true,true)
 for(const v of [a,b]){
  assert.doesNotMatch(JSON.stringify(v),/教材|小满|阿柚|16:30|16:27|图书馆|4 积分|2026/)
 }
 assert.equal(a.index,0)
 assert.deepEqual(b,layout({...book,pet:{s:6,i:1},buddy:{s:1},title:'帮忙取件',peer:'同学乙'},true,true))
 assert.equal(b.index,3)
 assert.equal(layout({...book,kind:'activity',fee:null}).fee,'')
})

test('分享句子使用改约时间或本单交接地点，不凭空补写早到',()=>{
 assert.equal(layout({...book,title:'热干面',initialTime:'16:00'}).phrase,'改约到 16:30，阿柚把面送到了。')
 assert.equal(layout({...book,title:'快递',place:'操场北门'}).phrase,'在操场北门，接过了阿柚带来的包裹。')
})
