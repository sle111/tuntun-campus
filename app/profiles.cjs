const colors=['#1c7ada','#13a08c','#8060d9','#ee8641','#318ab2']
const roster='小禾 阿柚 七喜 北辰 栗子 小澄 安安 豆包 糖豆 小树 云朵 林间 叶子 小白 南风 小池 岚岚 山竹 波波 果果 星河'.split(' ').map((name,i)=>({id:'D'+String(i).padStart(2,'0'),name,style:['细致','爽快','温和','活泼','沉稳'][i%5],building:1+(i*3+1)%7,start:[0,10,11,10,6,0,16][i%7],end:[24,15,20,19,23,24,22][i%7],min:[0,2,1,6,3,0,4][i%7],color:colors[i%5]}))
const example='帮我带一份牛肉面，送到3号楼南门，12:30前到，跑腿费5积分'
function parse(line){
 const s=line.replace(/[零一二三四五六七八九十两]+(?=点|时|元|块|积分|号楼)/g,a=>{let ns='零一二三四五六七八九';a=a.replaceAll('两','二');if(!a.includes('十'))return a.length===1?ns.indexOf(a):a;const [x,y]=a.split('十');return (x?ns.indexOf(x):1)*10+(y?ns.indexOf(y):0)}).replace(/：/g,':').replace(/，/g,',')
 const when=s.match(/(\d{1,2})(?::|点|时)(半|\d{1,2})?/)
 const fee=s.match(/(?:跑腿费|小费|辛苦费|愿意付|给你|给|付|奖励|报酬)\s*(\d+(?:\.\d+)?)/)||s.match(/(\d+(?:\.\d+)?)\s*(?:积分|元|块|分报酬)/)
 const place=s.match(/(?:送到|送至|带到|拿到|放在|送来|到)\s*([^,。!！\s]+?)(?=,|。|！|\s|$|\d{1,2}[:点时]|跑腿费)/)||s.match(/([一二三四五六七八九十\d]+号?楼(?:下|[东南西北]门|门口)?)/)
 let food=s.match(/(?:带|买|要|来|取)(?:一下|个|一份|一杯|一碗|份)?\s*([^,。!！]+?)(?=送到|送至|带到|拿到|放在|跑腿费|,|。|！|$)/)?.[1]||s.split(',')[0]
 let hour=when?+when[1]:0
 if(hour<12&&/下午|晚/.test(s))hour+=12
 food=food.replace(/(?:到)?\d+号楼.*$/,'').replace(/\d+[:点时].*$/,'').trim();return {food,place:place?.[1]||'',time:when?String(hour).padStart(2,'0')+':'+String(when[2]==='半'?30:+when[2]||0).padStart(2,'0'):'',fee:fee?+fee[1]:''}
}

module.exports={roster,example,parse}
