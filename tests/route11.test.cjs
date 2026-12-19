'use strict'
const test=require('node:test'),assert=require('node:assert/strict')
const {matches,locate}=require('../app/route11.js')
const {create,run,reason}=require('../app/square.js')
const center={latitude:30.5,longitude:114.3,accuracy:8},site={...center,radius:80},east='东区食堂'
test('进出食堂、模糊定位和重叠范围',()=>{
 const saved={[east]:site}
 assert.equal(locate(center,saved).name,east)
 for(const p of [{latitude:30.501},{latitude:30.50065},{accuracy:55},{longitude:NaN}])assert.equal(locate({...center,...p},saved).name,'')
 assert(!locate(center,{...saved,一食堂:site}).name)
 assert(!locate(center,{}).name)
})
test('异楼、异食堂、已报价、撤回、自己发布、无楼栋、未标明食堂和过期请求都不提醒',()=>{
 const s=run(create(),'1'.repeat(32),{op:'list'})
 const orig=s.orders[0]
 assert.equal(matches(s,east,reason).length,1)
 assert.equal(matches(s,east,reason,'12:30').length,0)
 assert.equal(matches(s,'',reason).length,0)
 for(const change of [{stage:'accepted'},{stage:'offered'},{stage:'cancelled'},{helper:'D01'},{refused:[s.me]},{owner:s.me},{target:'D01'},{canteen:''},{canteen:'西区食堂'},{dorm:'5号楼'},{place:'四号楼门口'},{dorm:''}]){
  assert.deepEqual(matches({...s,orders:[{...orig,...change}]},east,reason),[],JSON.stringify(change))
 }
})
test('同食堂同宿舍的新单会提示，第三人抢先报价后撤下，不自动接单或动用接单人积分',()=>{
 const db=create()
 // 11-A/12-1 起服务端要求当前版本号与本次明确同意；沿用原有用例语义，按订单当前版本自动补齐。
 const call=n=>(op='list',d={})=>{
  if(d.id&&d.rev==null&&op!=='rate'){const o=db.orders.find(x=>x.id===d.id);if(o)d.rev=o.rev}
  if(['publish','counter','accept'].includes(op)&&d.agree==null)d.agree=true
  return run(db,String(n).repeat(32),{op,...d})
 }
 const a=call(1),b=call(2),c=call(3)
 a();b();c()
 const cfg={enabled:true,building:3,start:0,end:24,min:0,distance:6,maxDaily:5}
 const data={canteen:east,place:'3号楼南门',food:'牛肉面',dorm:'3号楼',building:true,time:'12:30',fee:5,auto:true}
 const id=a('publish',data).createdId
 const show=()=>matches(b(),east,reason).filter(o=>o.id===id).length
 assert.equal(show(),0)
 b('settings',cfg);assert.equal(show(),1)
 b('settings',{...cfg,enabled:false});assert.equal(show(),0)
 b('settings',{...cfg,min:8});assert.equal(show(),0)
 b('settings',cfg);assert.equal(show(),1)
 assert.equal(b().balance,300)
 const o=a().orders[0]
 assert.equal(o.stage,'open')
 assert.equal(o.events.filter(e=>e.type==='ASK'&&e.to.startsWith('V')).length,20)
 assert.equal(o.events.filter(e=>e.type==='ASK'&&e.to.startsWith('D')).length,2)
 assert(o.events.some(e=>e.type==='SCREEN'))
 c('offer',{id});assert.equal(show(),0)
 assert.throws(()=>b('offer',{id}))
 a('reject',{id});assert.equal(show(),1)
 a('cancel',{id});assert.equal(show(),0)
})


const campusPath = require('../app/route11.js').campusPath;

test('campusPath builds all 35 canteen-to-dorm paths', () => {
  const canteenRoutes = [
    ['东区食堂', 'M294 43V76H244V153'],
    ['西区食堂', 'M64 43V76H116V153'],
    ['一食堂', 'M62 110V153'],
    ['二食堂', 'M180 95V153'],
    ['三食堂', 'M298 110V153']
  ];
  const dormRoutes = [
    ['1号楼', 'H48V195'],
    ['2号楼', 'H136V195'],
    ['3号楼', 'H224V195'],
    ['4号楼', 'H312V195'],
    ['5号楼', 'H92V230H78V263'],
    ['6号楼', 'H180V230H180V263'],
    ['7号楼', 'H268V230H282V263']
  ];

  let count = 0;
  for (const [canteen, prefix] of canteenRoutes) {
    for (const [dorm, suffix] of dormRoutes) {
      assert.equal(
        campusPath(canteen, dorm),
        `${prefix}${suffix}`,
        `${canteen} -> ${dorm}`
      );
      count += 1;
    }
  }

  assert.equal(count, 35);
});

test('campusPath returns an empty string for invalid input', () => {
  const invalidInputs = [
    ['北区食堂', '1号楼'],
    ['东区食堂', '0号楼'],
    ['东区食堂', '8号楼'],
    ['', '1号楼'],
    ['东区食堂', ''],
    ['东区食堂', '1'],
    ['东区食堂', 1],
    ['东区食堂', '1号楼 '],
    [null, '1号楼'],
    ['东区食堂', null],
    [undefined, undefined],
    [0, 0]
  ];

  for (const [canteen, dorm] of invalidInputs) {
    assert.equal(
      campusPath(canteen, dorm),
      '',
      `${String(canteen)} -> ${String(dorm)}`
    );
  }
});
