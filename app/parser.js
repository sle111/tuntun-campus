// 11 号本地规则解析。缺少的内容留空，由发起人核对后再发单。
;(function(root){
 'use strict'
 const example='帮我从东区食堂带一份牛肉面，送到3号楼南门，12:30前到，跑腿费5积分'
 const digits='零一二三四五六七八九'
 function number(v){
  v=v.replace(/[〇○]/g,'零').replace(/两/g,'二')
  if(/^\d+$/.test(v))return Number(v)
  if(v.includes('十')){
   const [t,u]=v.split('十')
   return (t?digits.indexOf(t):1)*10+(u?digits.indexOf(u):0)
  }
  return Number(Array.from(v,c=>digits.indexOf(c)).join(''))
 }
 function clock(period,h,m){
  let hour=number(h)
  const minute=({'半':30,'一刻':15,'三刻':45,'整':0})[m]??number(m||'0')
  if(hour>23||hour<0||minute>59||minute<0||!Number.isInteger(minute))return ''
  if((/^(下午|晚上|傍晚|晚间|晚)$/.test(period)&&hour<12)||period==='中午'&&hour>=1&&hour<=3)hour+=12
  if(/^(凌晨|午夜)$/.test(period)&&hour===12)hour=0
  return String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0')
 }
 function parse(line){
  let s=String(line??'').normalize('NFKC').replace(/\s+/g,'').replace(/[。！!？?；;、]/g,',')
  const result={food:'',place:'',time:'',fee:'',canteen:''}
  const booth=/(东区|西区|东|西|第?[一二三123](?:号)?)食堂/
  s=s.replace(booth,(_,v)=>{
   result.canteen=v.startsWith('东')?'东区食堂':v.startsWith('西')?'西区食堂':v.replace(/[第号]/g,'').replace(/[123]/g,n=>digits[+n])+'食堂'
   return '§'
  })
  const time=/(?:今天|明天)?(?:最迟|最晚|赶在|希望在|请在)?(上午|中午|下午|傍晚|晚上|晚间|凌晨|午夜|早上|早晨|晚)?([零〇○一二两三四五六七八九十\d]{1,3})(?:[:点时])(?:钟)?(半|一刻|三刻|整|[零〇○一二两三四五六七八九十\d]{1,3}(?![零〇○一二两三四五六七八九十\d]|积分|元|块))?(?:分(?!报酬))?(?:以?前|之[前内]|左右|准时)?(?:送达|送到(?=$|,)|到(?=$|,))?/
  s=s.replace(time,(_,period,h,m)=>{
   result.time=clock(period,h,m)
   return ','
  })
  const fee=/(?:跑腿费|跑腿|小费|辛苦费|酬谢|愿意付|给你|报酬|悬赏|奖励|给|付|费用|积分)(?:是|为|共|[:=])?(-?(?:\d+(?:\.\d+)?|[零一二两三四五六七八九十]{1,3}))(?:个)?(?:积分|元|块钱?|分报酬|分)?|(-?(?:\d+(?:\.\d+)?|[零一二两三四五六七八九十]{1,3}))(?:个)?(?:积分|元|块钱?|分报酬)/
  s=s.replace(fee,(_,v,w)=>{
   const val=v||w
   result.fee=/^-?\d/.test(val)?Number(val):number(val)
   return ','
  })
  s=s.replace(/(?:第)?([一二两三四五六七八九十\d]{1,3})号?(?:宿舍楼|公寓楼|楼|栋)/g,(_,n)=>number(n)+'号楼')
  const to=/(?:送到|送至|带到|拿到|放在|交到|送来|交接点[:：]?|地点[:：]?|送往|到)(?!§)([^,§]{1,50})/
  const site=/(?:宿舍区|公寓区)?\d+号楼(?:下|[东西南北正]门(?:口)?|门厅|门口|大厅|大堂|前台|外|入口)?|(?:图书馆|教学楼|操场|体育馆|校门|快递站|驿站|宿舍区|宿舍楼|宿舍)(?:下|[东西南北正]门(?:口)?|门厅|门口|大厅|大堂|前台|口|入口)?/
  const point=s.match(to)
  if(point){
   const p=point[1].replace(/(?:之前|以前|见面|等你|交接|谢谢|就行|可以吗|好吗|吧|哦|哈|呀|啦)+$/,'')
   if(!/带|捎|买/.test(p)){
    result.place=p
    s=s.replace(point[0],',')
   }
  }
  if(!result.place)s=s.replace(site,p=>{result.place=p;return ','})
  s=s.replace(/(?:从|在|到|去)?§(?:的)?/g,'').replace(/(?:我?想吃点儿?|我?想吃|我?要吃|我?想来|我?想点|我?想喝|想麻烦你|麻烦你|谢谢|麻烦了|拜托了|可以吗|好吗|就行|帮忙|请问|谁能|有谁|有没有人|能不能|麻烦|请|帮我|给我|帮咱|替我|我要|我想要|我想|本人|今天|明天|中午|晚上|早上|午饭时间|辛苦了)/g,'')
  const food=s.split(',').map(f=>f.replace(/^(?:(?:帮)?(?:顺便|顺路|帮带|帮买|帮捎|带回|带来|带|捎|代买|买|打包|取|点|要|来|餐品[:：]?)(?:一下)?(?:个|一份|一杯|一碗|一盒|份|碗|杯|盒)?|一份|一碗|一杯|一盒|我|去|从|在|给|能|想|需要|送|前到|前)+/,'').replace(/(?:送|送来|之前|前|送到|到|回来|过来|一下|吧|哦|哈|呀|啦|呢|吗)+$/,'')).filter(Boolean)
  result.food=food.find(f=>!/^(?:早|中|晚|上午|下午|左右|到|前|最晚|最迟|在|即可|现金|愿意|顺路|酬谢|跑腿费|辛苦费|报酬|小费|[0-9:.]+)$/.test(f))||''
  if(/^(?:早|午|晚)?(?:饭|餐|吃的|东西|点东西)$/.test(result.food))result.food=''
  if(/^(?:随便|都行|随意|随便吃点|时间随便|积分再说|到时候再说|看着办|都可以|不知道|老样子|随便来点|帮个忙)$/.test(result.food))result.food=''
  if(/^(附近|老地方|老位置|那里|随便|我这|我这里|宿舍|寝室|学校|家里|楼下)$/.test(result.place))result.place=''
  return result
 }
 const api=Object.freeze({parse,example})
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.MealParser=api
})(globalThis)
