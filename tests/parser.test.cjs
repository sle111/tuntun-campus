'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {parse,example}=require('../app/parser.js')
const empty={food:'',place:'',time:'',fee:'',canteen:''}
test('示例及常见委托',()=>{
 assert.deepEqual(parse(example),{food:'牛肉面',place:'3号楼南门',time:'12:30',fee:5,canteen:'东区食堂'})
 assert.deepEqual(parse('帮我从西区食堂带份热干面，十二点三十分前送到三号楼南门，跑腿费五积分'),{food:'热干面',place:'3号楼南门',time:'12:30',fee:5,canteen:'西区食堂'})
 assert.deepEqual(parse('从一食堂给我带份炒饭，送到5栋门厅，下午一点一刻前到，3积分'),{food:'炒饭',place:'5号楼门厅',time:'13:15',fee:3,canteen:'一食堂'})
 assert.deepEqual(parse('我想要二食堂的咖喱饭，送至六号楼东门，晚上六点整，奖励三积分'),{food:'咖喱饭',place:'6号楼东门',time:'18:00',fee:3,canteen:'二食堂'})
 assert.deepEqual(parse('帮我三食堂买份炒粉送到七号楼南门12:30前到5积分'),{food:'炒粉',place:'7号楼南门',time:'12:30',fee:5,canteen:'三食堂'})
})
test('时间及缺项不会被误认为积分或餐品',()=>{
 for(const time of ['十二点三十分','中午十二点半','12点30分','１２：３０','12时30分'])assert.deepEqual(parse(time),{...empty,time:'12:30'})
 assert.deepEqual(parse('下午两点三刻'),{...empty,time:'14:45'})
 assert.deepEqual(parse('12点10积分'),{...empty,time:'12:00',fee:10})
 assert.deepEqual(parse('3号楼门口'),{...empty,place:'3号楼门口'})
 assert.deepEqual(parse('跑腿费0积分'),{...empty,fee:0})
 assert.deepEqual(parse('帮我带一份番茄鸡蛋饭'),{...empty,food:'番茄鸡蛋饭'})
 assert.deepEqual(parse('中午十二点三十分送到图书馆门口'),{...empty,place:'图书馆门口',time:'12:30'})
 assert.deepEqual(parse(''),empty)
 assert.deepEqual(parse('25:75'),empty)
})

test('口语委托只提取餐品，缺失餐品先追问',()=>{
 assert.deepEqual(parse('中午想吃东区食堂的番茄鸡蛋面，麻烦帮我送到3号楼南门，十二点半之前到，给5积分跑腿费。'),{food:'番茄鸡蛋面',place:'3号楼南门',time:'12:30',fee:5,canteen:'东区食堂'})
 assert.equal(parse('我想吃一碗西区食堂的热干面').food,'热干面')
 assert.equal(parse('麻烦你顺路帮带杯豆浆').food,'豆浆')
 assert.equal(parse('谁能帮我带份饭').food,'')
 assert.equal(parse('我想喝一杯柠檬茶').food,'柠檬茶')
})
