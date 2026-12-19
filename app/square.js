// 同一套状态机用于 Node 临时广场与单机演示。服务端只返回当前参与者的视图。
;(function(root, factory){
  if(typeof module === 'object' && module.exports) module.exports=factory(root)
  else root.MealSquare=factory(root)
})(typeof globalThis==='object'?globalThis:self,function(root){
  'use strict'
  // 12-1 / 12-3：授权开关、同意指纹和套话识别共用 12 号的纯函数。浏览器未加载时只做结构校验，服务端始终完整校验。
  const Classmates=typeof module==='object'&&module.exports?require('./classmates.cjs'):null
  const Talk=typeof module==='object'&&module.exports?require('./talk11.cjs'):null
  const Rank11=typeof module==='object'&&module.exports?require('./15/rank.js'):root.rank
  const Time=typeof module==='object'&&module.exports?require('./timetable.js'):root.CampusTime
  const Guard=typeof module==='object'&&module.exports?require('./12/guard.js'):root.Guard12
  // 13-x：流水、限额、超时与争议的判定共用 13 号的纯账本。主账记在 db.ledger，演练余额不进入这里。
  const Book=typeof module==='object'&&module.exports?require('./13/ledger.js'):root.Ledger13
  const Proto=typeof module==='object'&&module.exports?require('./protocol11.js'):root.Protocol11
  // 14-x：信用表由服务端按全部订单统一计算，与调用者看到的订单范围无关。
  const Credit=typeof module==='object'&&module.exports?require('./14/engine.js'):root
  // 15-1/15-2：带饭自动委托与顺路匹配共用四维打分、每轮 3 人和 60 秒等待规则。
  const Rounds=typeof module==='object'&&module.exports?require('./15/rounds.js'):root.Rounds15
  const people='小禾 阿柚 七喜 北辰 栗子 小澄 安安 豆包 糖豆 小树 云朵 林间 叶子 小白 南风 小池 岚岚 山竹 波波 果果 星河'.split(' ').map((name,i)=>({
    id:'D'+String(i).padStart(2,'0'),name,building:i===0?3:1+(i*3+1)%7,style:['细致','爽快','温和','活泼','沉稳'][i%5],
    start:[0,10,11,10,6,0,16][i%7],end:[24,15,20,19,23,24,22][i%7],min:[0,2,1,6,3,0,4][i%7]
  }))
  const baseCount=people.length
  for(let i=baseCount;i<100;i++){
    people.push({id:'D'+i,name:'伙伴'+i,building:i%7+1,style:'随和',start:0,end:24,min:0})
  }
  // 虚拟同学没有登录席位，V 为接单身份，A 为自动发单身份。
  const virtuals="晨星 雨桐 子墨 若溪 景行 清欢 云舒 南乔 思远 语宁 乐川 书瑶 知夏 听澜 予安 沐辰 望舒 青岚 嘉树 晚舟".split(" ").map((name,i)=>({id:`V${String(i+1).padStart(2,"0")}`,name,style:["开朗","安静","细心","爽朗","温和"][i%5],building:i%7+1,start:[14,12,10,13][i%4],end:[18,15,14,16][i%4],min:i%9,distance:i%5,enabled:i%8!==0,today:0,maxDaily:5,virtual:true}));
  Object.assign(virtuals.at(-1),{start:0,end:24,min:0,distance:6,maxDaily:20})
  // V01–V20 为虚构同学。空闲窗口外分配课程，周末不排课。
  virtuals.forEach((p,i)=>{
    const end=p.end*60,start=p.start*60
    const classes=Array.from({length:7},(_,d)=>d<5&&(i+d)%3!==1&&start>=600?[[480,575]]:[])
    p.plan={classes,free:Array.from({length:7},(_,d)=>[[start,end-(i===19?0:(i+d)%3*10)]])}
    p.types11=i===19||i%4!==0?'带饭':'取件'
    p.interest=p.types11;p.willing=[94,65,82,91,75][i%5]
  })
  const ids=new Map([...people,...virtuals].map(p=>[p.id,p]))
  const idle=2*60*60*1000, life=24*60*60*1000, maxOrders=200
  // 12-2：设置页按“每小时邀请上限”展示，这里与之一致，用滚动 60 分钟窗口计数。
  const RATE_WINDOW=60*60*1000
  const copy=value=>JSON.parse(JSON.stringify(value))
  const check=(ok,reason='订单状态已变化，请刷新')=>{if(!ok)throw Error(reason)}
  const open=o=>o.stage!=='cancelled'&&o.stage!=='done'
  function make(db,owner,ownerName,terms,target,now,seed=false){
    return {id:'SQ-'+db.start+'-'+(++db.seq),owner,ownerName,target,helper:'',helperName:'',
      ...terms,stage:'open',refused:[],proposal:null,ratings:{},events:[],seed,simulated:false,
      auto:false,invited:[],asked:[],round:0,created:now,rev:0,quoteFloor:0,timeMode:'demo',blocked:[],stars:[],building:!!terms.dorm}
  }
  function event(o,type,from,to,label,payload={},at=Date.now()){
    const row={version:'1.0',taskId:o.id,id:o.id+'-'+(o.events.length+1),at:new Date(at).toISOString(),type,from,to,label,payload}
    o.events.push(row)
    return row
  }
  // 复核席凭证由服务启动方持有，普通用户拿不到；未配置时裁决接口关闭。凭证不会出现在任何视图里。
  function create({reviewKey=''}={}){
    const now=Date.now(),db={start:now.toString(36),seq:0,next:0,seats:{},orders:[],ledger:Book?Book.create():{entries:[]},reviewKey}
    ;[['青柠','热干面','东区食堂 → 3号楼南门','3号楼','12:30',5],
      ['桃酥','取快递','5号楼门厅','5号楼','12:50',8,'东区驿站'],
      ['小满','取教材','1号楼东门','1号楼','13:10',6,'教材中心'],
      ['知夏','豆浆和饭团','西区食堂 → 6号楼北门','6号楼','08:40',4],
      ['江江','取打印资料','图书馆门口','','16:30',7,'文印店'],
      ['栗米','酸汤米线','三食堂 → 2号楼南门','2号楼','18:10',9]
    ].forEach(([name,food,place,dorm,time,fee,pickup],i)=>{
      const [where,point]=place.split(' → ')
      const canteen=!pickup&&canteens.includes(where)?where:''
      if(canteen)place=point
      const o=make(db,'S0'+(i+1),name,{food,place,dorm,time,fee,canteen,kind:pickup?'errand':'meal',pickup:pickup||''},'',now-i*60000,true)
      event(o,'PUBLISH',o.owner,'square',name+(pickup?'发布了顺路请求。':'发布了带饭请求。'))
      db.orders.push(o)
    })
    return db
  }
  function text(v,n,optional=false){
    check(typeof v==='string'&&v.trim().length<=n&&(optional||v.trim()),'请检查餐品、交接地点及文字长度')
    const s=v.normalize('NFKC').trim()
    check(s.length<=n&&!/[<>\u0000-\u001f\u200b-\u200f\u202a-\u202e\ufeff]/.test(s),'请使用普通文字')
    // 12-3：广场、指定邀请和改约的文字走同一套套话识别，拒绝时不回显原文。
    if(Guard){const hit=Guard.inspect(s);check(!hit.stop,hit.stop)}
    return s
  }
  // 12-1：席位隐私设置。未上报过的席位按全部开启处理，兼容旧页面。
  function privacyOf(db,id){return db.seats[id]?.privacy||Guard.normalizePrivacy({})}
  function setPrivacy(db,me,raw){
    if(!Guard||raw==null)return
    const before=privacyOf(db,me),next={...Guard.normalizePrivacy(raw),share:Guard.sharing(raw)}
    const old=Guard.sharing(before)
    for(const q of db.inquiries||[]){
      if((q.to===me&&(old[q.field]!==next.share[q.field]||next.blocked.includes(q.from)))||
          (q.from===me&&next.blocked.includes(q.to))){
        q.status='private';delete q.answer
      }
    }
    db.seats[me].privacy=next
  }
  function authorize(db,me,terms,role,d){
    if(!Guard)return
    const verdict=Guard.authorize({privacy:privacyOf(db,me),terms,role,agree:d.agree===true})
    check(verdict.ok,verdict.reason)
  }
  // 未开启见面或交接地点授权的伙伴，不向其发出邀请，也不向其披露约定。
  function willing(db,o,p){
    const privacy=db.seats[p.id]?.privacy
    if(privacy?.blocked?.includes(o.owner)||o.student&&privacy?.blocked?.includes(o.student))return false
    return !Guard||!privacy||Guard.required(o,'helper').every(id=>privacy[id]!==false)
  }
  // 13-4：每笔资金变动都以“订单号 + 事件号”为唯一标识记一次流水，重复提交不会重复记账。
  function book(db,o,e,type,seat,other,amount){
    if(!Book||(o.seed&&!o.student)||!(amount>0))return
    Book.post(db.ledger,{orderId:o.id,eventId:e.id,type,seat,other,amount,at:Date.parse(e.at)||Date.now()})
  }
  // 虚拟账号只参与结算，不分配登录令牌，也不借用同名真人席位。
  const virtualPeer=o=>o.student?o.owner:o.simulated&&ids.get(o.helper)?.virtual?o.helper:null
  function wallet(db,id,now){
    check(/^[AV][0-9]{2}$/.test(id),'虚拟身份无效')
    db.virtualAccounts??={}
    return db.virtualAccounts[id]??={balance:300,since:now}
  }
  function reserveStudent(db,o,fee,now){
    if(o.virtualFunded)return
    const account=wallet(db,o.owner,now)
    check(account.balance>=fee,'这位同学的积分已不足，请换一单')
    const e=o.events.find(e=>e.type==='AGREED')
    book(db,o,e,'FREEZE',o.owner,'escrow',fee)
    account.balance-=fee
    o.virtualFunded=true
  }
  function creditPair(db,o){
    const table=Credit.creditTable(db.orders)
    return {[o.owner]:table[o.owner]??null,[o.helper]:table[o.helper]??null}
  }
  // 13-3：今日已用额度 = 今日冻结与补扣 − 今日退差与退款，退款后额度自动恢复。
  function spentToday(db,me,now){
    if(!Book||!db.ledger)return 0
    const day=Book.dayKey(now),sign={FREEZE:1,TOPUP:1,REFUND_DIFF:-1,REFUND:-1}
    return Math.max(0,db.ledger.entries.reduce((n,e)=>n+(e.seat===me&&Book.dayKey(e.at)===day?(sign[e.type]||0)*e.amount:0),0))
  }
  // 13-5：每个席位可自设单笔与每日限额，未设置时按账本默认 50/150；只向本人下发。
  function limitsOf(db,me){return {...(db.seats[me]?.limits||Book?.LIMITS||{order:50,daily:150})}}
  function setLimits(db,me,raw){
    check(Book,'当前版本未启用限额设置')
    db.seats[me].limits=Book.limits(raw)
  }
  // 冻结与补差都按席位限额走主账校验。
  function withinLimit(db,me,fee,now,frozen=0){
    if(!Book)return
    const verdict=Book.canSpend({fee,dailySpent:Math.max(0,spentToday(db,me,now)-frozen),limits:db.seats[me]?.limits})
    check(verdict.ok,verdict.reason)
  }
  const waiting=o=>['open','offered','counter'].includes(o.stage)
  // 撤销、超时与争议退回共用：退回当前冻结金额，订单了结。
  function close(db,o,type,to,label,at=Date.now()){
    delete o.talk;delete o.negotiation;delete o.otherTalks
    o.stage='cancelled'
    const e=event(o,type,o.owner,to,label,{},at)
    if(o.virtualFunded)wallet(db,o.owner,at).balance+=o.fee
    else if(db.seats[o.owner])db.seats[o.owner].balance+=o.fee
    book(db,o,e,'REFUND',o.owner,'escrow',o.fee)
    return e
  }
  // 13-1：每次请求先处理到期单。只有仍在等待接单的订单会超时，重复触发不会重复退款。
  function studentLife(db,now){
    if(!Classmates||!db.classmates)return
    const expired=new Set()
    for(const o of db.orders){
      if(!o.student)continue
      if(o.stage==='open'&&(!o.talk&&(db.seats[o.student]||o.expires<=now)||o.expires+180000<=now)){
        expired.add(o.id)
      }else if(o.stage==='delivered'&&o.signAt<=now){
        receive(db,o,now);o.rev++
      }
    }
    if(expired.size){
      db.orders=db.orders.filter(o=>!expired.has(o.id))
      for(const k of Object.keys(db.messages||{}))if(expired.has(k.split(':')[0]))delete db.messages[k]
    }
    if(db.orders.length>=maxOrders-10)return
    const proposal=Classmates.nextOrder(db,people.slice(1,baseCount),now)
    if(!proposal)return
    const {person,terms,policy,delay}=proposal
    // A 编号独立于 D 登录编号，模拟单不会被新登录的同名同学接管。
    const owner='A'+person.id.slice(1)
    if((db.virtualAccounts?.[owner]?.balance??300)<terms.fee)return
    const o=make(db,owner,person.name,terms,'',now,true)
    o.timeMode=terms.timeMode;o.studentPolicy=policy;o.signDelay=delay
    event(o,'PUBLISH',o.owner,'square',person.name+'（虚拟同学）发布了互助请求。',{},now)
    db.orders.unshift(o)
    routeNearby(db,o,'normal',now)
  }
  function sweep(db,now,expireOnly=false){
    studentLife(db,now)
    if(!Book)return
    for(const o of db.orders){
      if(!expireOnly&&o.talk&&(o.seed||!Book.shouldTimeout(o,now)))advanceTalks(db,o,now)
      if(o.urgency&&o.auto&&o.stage==='open'&&!Book.shouldTimeout(o,now)){
        // 即使发单人离开页面也按服务端时间推进。已有有效同意时保留原协商。
        if(o.exhausted&&o.round<3&&o.urgency==='urgent'&&db.classmates&&!o.rechecked&&now-db.seats[o.owner]?.seen<15000){
          o.rechecked=true;invite(db,o,now);o.rev++
        }else if(o.waiting){
          if(now-o.lastAskAt>=5000)invite(db,o,now)
        }else if(!o.exhausted&&!lanes(o).some(x=>x.talk.yes.includes(x.talk.peer))&&now-o.lastAskAt>=Rounds.WAIT_MS){
          event(o,'ROUND_END',o.owner,o.owner,'本轮等待已满，尚无人接单。',{},now)
          delete o.talk;delete o.negotiation;delete o.otherTalks
          invite(db,o,now);o.rev++;o.quoteFloor=o.rev
        }
      }
      if(o.seed){
        if(o.talk&&now-(db.seats[o.talk.peer]?.seen||0)>90000){
          delete o.talk;delete o.negotiation;delete o.otherTalks;o.rev++;o.quoteFloor=o.rev
        }
        continue
      }
      if(!expireOnly&&(!o.urgency||!o.auto)&&o.talk&&o.stage==='open'&&!o.talk.yes.includes(o.talk.peer)&&now-o.lastAskAt>=60000&&!Book.shouldTimeout(o,now)&&now-(db.seats[o.talk.peer]?.seen||0)>=60000){
        stopTalk(db,o,o.talk.peer,'伙伴已离开，结束本次询问。',true);o.rev++
      }
      // 在线派单由服务端推进，发单人离开详情页也能继续。协商生成中或接单人已同意时不抢走订单。
      if(!o.urgency&&!expireOnly&&o.stage==='open'&&o.auto&&!o.virtualOnly&&!o.target&&!Book.shouldTimeout(o,now)){
        const t=o.talk
        if((!t||t.ready&&!t.yes.includes(t.peer))&&now-(t?.readyAt||o.lastAskAt)>=60000){
          if(t){
            event(o,'ROUND_END',o.owner,t.peer,'本轮等待超时，继续匹配。')
            delete o.talk;delete o.negotiation;delete o.otherTalks
          }
          invite(db,o);o.rev++;o.quoteFloor=o.rev
        }
      }
      if(!Book.shouldTimeout(o,now))continue
      delete o.talk;delete o.negotiation;delete o.otherTalks
      const act=Book.timeoutAction(o)
      o.proposal=null;o.helper='';o.helperName='';o.simulated=false
      o.stage='cancelled'
      close(db,o,'TIMEOUT',o.target||'square',act.note,now)
      o.rev++
    }
  }
  function safe(value,building){
    const s=value.normalize('NFKC').replace(/[\s\-—()·._,，、:：]/g,'')
    check(!/(?:[0-9零〇一二三四五六七八九幺]{7}|手机|电话|课表|微信|学号|身份证|住址|宿舍号|寝室号|房间号|门牌|床位|楼层|[0-9]{3,}|[零〇一二三四五六七八九]{3,}室|[0-9]+(?:室|寝|层|单元|床|房)|(?:宿舍|寝室|公寓|楼|栋)[0-9]+(?!号楼)|@)/.test(s),'仅限虚拟楼栋和公共交接点，请移除个人信息')
    check(building||!/(楼|栋|宿舍|寝室|公寓)/.test(s),'楼栋分享已关闭，本次申请已拒绝，请改用公共地点')
    for(const m of s.matchAll(/([0-9零一二三四五六七八九十]+)号?(?:楼|栋)/g)){
      check(/^[1-7一二三四五六七]$/.test(m[1]),'只可选用 1 至 7 号虚拟楼栋')
    }
  }
  function card(data,building){
    check(canteens.includes(data.canteen??''),'请选择有效的食堂')
    const v={canteen:data.canteen??'',food:text(data.food,80),place:text(data.place,50),dorm:text(data.dorm??'',8,true),time:data.time,fee:data.fee}
    check(typeof v.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time),'请填写送达时间')
    check(Number.isInteger(v.fee)&&v.fee>=0&&v.fee<=50,'跑腿费限 0 至 50 整积分')
    check(!v.dorm||/^[1-7]号楼$/.test(v.dorm),'只可选用 1 至 7 号虚拟楼栋')
    safe(v.food+' '+v.place,building)
    check(!v.dorm||building,'楼栋分享已关闭，本次申请已拒绝，请改用公共地点')
    return v
  }
  function seat(db,token,now){
    check(typeof token==='string'&&/^[\da-f]{32}$/i.test(token),'广场身份无效，请重新进入')
    // 先清理旧身份及相关私单，再回收对应虚拟编号。
    for(const [id,p] of Object.entries(db.seats)){
      if(db.durable||now-p.seen<idle&&now-p.since<life)continue
      delete db.seats[id]
      if(db.daily)delete db.daily[id]
      db.orders=db.orders.filter(o=>{
        if([o.owner,o.target,o.helper].includes(id)){
          // 对方席位过期：未了结的委托原路退回，同样留下一笔可追溯的退款流水。
          if(o.owner!==id&&open(o)&&(db.seats[o.owner]||o.virtualFunded)){
            o.stage='cancelled'
            close(db,o,'CANCEL',id,'对方已离开广场，退回 '+o.fee+' 积分。',now)
          }
          return false
        }
        if(o.talk?.peer===id){stopTalk(db,o,id,'伙伴离开，结束本次询问。',true);o.rev++}
        if(o.auto){
          o.invited=o.invited.filter(x=>x!==id)
          o.audience=o.audience.filter(x=>x!==id)
          o.stars=(o.stars||[]).filter(x=>x!==id)
          if(o.stage==='open'&&!o.talk&&o.invited.every(x=>o.refused.includes(x)))invite(db,o)
        }
        o.refused=o.refused.filter(x=>x!==id)
        return true
      })
    }
    for(const [id,p] of Object.entries(db.seats))if(p.key===token){p.seen=now;return id}
    for(let i=0;i<people.length;i++){
      const {id}=people[i<baseCount?(db.next+i)%baseCount:i]
      if(db.seats[id])continue
      // 收回的编号或模拟拒接的编号，不能继承旧的私单。
      for(const o of db.orders)if(o.target===id&&!open(o))o.privateClosed=true
      if(i<baseCount)db.next=(db.next+i+1)%baseCount
      db.seats[id]={key:token,since:now,seen:now,balance:300,contacts:{}}
      return id
    }
    throw Error('广场席位已满，请稍后再试')
  }
  function available(db,id){
    return ids.has(id)&&!ids.get(id).virtual&&(Number(id.slice(1))<baseCount||!!db.seats[id])
  }
  const canteens=['','东区食堂','西区食堂','一食堂','二食堂','三食堂']
  function settings(d){
    const s={}
    for(const [key,min,max] of [['building',1,7],['start',0,23],['end',1,24],['min',0,50],['maxDaily',1,20],['distance',0,6]]){
      check(Number.isInteger(d[key])&&d[key]>=min&&d[key]<=max,'请检查楼栋、时间、最低积分、接单上限和楼距')
      s[key]=d[key]
    }
    check(s.start<s.end,'结束时间应晚于开始时间')
    check(typeof d.enabled==='boolean','请确认是否开启接单')
    if(d.interest!==undefined){
     check(['带饭','取件','捎物','陪伴'].includes(d.interest),'检查接单偏好')
     s.interest=d.interest
    }
    if(d.willing!==undefined){
     check(Number.isInteger(d.willing)&&d.willing>=0&&d.willing<=100,'检查接单意愿')
     s.willing=d.willing
    }
    return {...s,enabled:d.enabled}
  }
  function day(now){return Math.floor((now+8*3600000)/86400000)}
  function profile(db,p,now){
    const seat=db.seats[p.id],count=db.daily?.[p.id]
    return {...p,enabled:true,distance:6,maxDaily:10,...seat?.settings,
      types11:seat?.types11??p.types11,...(seat?.plan?{plan:seat.plan,busy:Time.busy(db.orders,p.id)}:{}),
      today:count?.day===day(now)?count.n:0,registered:!!seat,online:!!seat&&now-seat.seen<15000}
  }
  function profiles(db){
    const now=Date.now()
    return people.filter(p=>available(db,p.id)).map(p=>profile(db,p,now))
  }
  function range(o,p){
    const nums=Array.from((o.place||'')+' '+(o.dorm||''),c=>'一二三四五六七'.includes(c)?String('一二三四五六七'.indexOf(c)+1):c).join('')
    const buildings=Array.from(nums.matchAll(/([1-7])号?(?:楼|栋)/g),m=>+m[1])
    return buildings.length?Math.max(...buildings.map(n=>Math.abs(n-p.building))):0
  }
  function why(p,o){
    if(!p)return '该伙伴暂不可用'
    const conflict=Time?.reason(p,o)
    if(conflict)return conflict
    if(o.kind==='errand'&&!o.auto&&!p.plan&&!p.types11&&!p.registered)return ''
    if(o.owner===p.id)return '不能接自己的请求'
    if(o.target&&o.target!==p.id)return '仅限指定伙伴'
    if(o.blocked?.includes(p.id))return '该伙伴已被拉黑'
    if(o.refused?.includes(p.id))return '该伙伴已拒绝'
    if(p.enabled===false||p.willing===0)return '已暂停接单'
    if(p.types11&&Rank11&&!Rank11.choices(p.types11).includes(Rank11.category(o)))return '不在接单偏好内'
    if(p.today>=p.maxDaily)return '今日接单已达上限'
    const h=Number(String(o.time).split(':')[0])
    if(!Number.isFinite(h)||!p.plan&&(h<p.start||h>=p.end))return '送达时间不在接单时段内'
    if(o.fee<p.min)return '低于最低跑腿费 '+p.min+' 积分'
    if(range(o,p)>p.distance)return '超出可接楼距 '+p.distance+' 栋'
    return ''
  }
  function reason(state,o,id){
    return why(state.people.find(p=>p.id===id),o)
  }
  function ensureFit(db,o,id){
    const error=why(profile(db,ids.get(id),Date.now()),o)
    check(!error,error)
  }
  // 同一订单各自保存协商上下文。一次状态转换只处理一位，成交后清除其他方案。
  const lanes=o=>o.talk?[{talk:o.talk,negotiation:o.negotiation},...(o.otherTalks||[])]:[]
  function selectTalk(o,key){
    if(o.talk?.key===key)return
    const i=o.otherTalks?.findIndex(x=>x.talk.key===key)??-1
    check(i>=0,'协商方案已更新，请查看新方案')
    const next=o.otherTalks[i]
    o.otherTalks[i]={talk:o.talk,negotiation:o.negotiation}
    Object.assign(o,next)
  }
  function advanceTalks(db,o,now){
    const keys=lanes(o).map(x=>x.talk.key)
    for(const k of keys){
      if(!lanes(o).some(x=>x.talk.key===k))continue
      selectTalk(o,k);tickTalk(db,o,now)
    }
    if(lanes(o).some(x=>x.talk.key===keys[0]))selectTalk(o,keys[0])
  }
  const isVirtual=(o,p)=>o.urgency==='urgent'&&o.auto&&p?.virtual&&o.invited.includes(p.id)
  function helperPolicy(db,o,p){
    if(!isVirtual(o,p))return db.seats[p.id]?.talkPolicy||Talk.policy()
    const i=Number(p.id.slice(1))
    return Talk.policy({target:o.fee+i%3,strategy:i%2?'收益':'顺路'},i%6)
  }
  function samplePolicy(o){
    return o.student?Talk.policy(o.studentPolicy,o.studentPolicy.tone):Talk.policy({extra:0,late:0})
  }
  function planFor(db,o,p,skip=[]){
    if(!p||!isVirtual(o,p)&&(!p.online||!db.seats[p.id])||p.id===o.owner||!willing(db,o,p)||
       privacyOf(db,o.owner).blocked.includes(p.id))return null
    // Samples use a fixed virtual budget. No human seat or ledger entry is fabricated.
    const a=o.seed?samplePolicy(o):db.seats[o.owner].talkPolicy||Talk.policy()
    const b=helperPolicy(db,o,p)
    if(o.seed)return Talk.propose(o,p,a,b,v=>!why(p,{...o,...v})&&willing(db,{...o,...v},p),skip)
    const acct=db.seats[o.owner],limits=limitsOf(db,o.owner),held=o.consent?o.fee:0
    const cap=Math.min(o.fee+a.extra,acct.balance+held,limits.order,limits.daily-Math.max(0,spentToday(db,o.owner,Date.now())-held))
    if(cap<o.fee)return null
    return Talk.propose(o,p,{...a,extra:cap-o.fee},b,t=>{
      const proposal={...o,...t}
      return !ownerBusy(db,proposal)&&!why(p,proposal)&&willing(db,proposal,p)
    },skip)
  }
  function ownerBusy(db,o){
    const slot=Time.slot(o)
    return db.seats[o.owner]?.plan?.classes[slot.weekday].some(([a,b])=>a<=slot.end&&slot.end<b)
  }
  function openTalk(db,o,p,previous=[]){
    const plan=planFor(db,o,p,previous)
    if(!plan||previous.length>1)return false
    if(o.talk&&o.talk.peer!==p.id){
      ;(o.otherTalks??=[]).push({talk:o.talk,negotiation:o.negotiation})
    }
    o.roundKey=(o.roundKey||0)+1
    const live=typeof process!=='undefined'&&process.env.TUNT_ONLINE==='1'
    o.talk={peer:p.id,round:previous.length+1,key:o.roundKey,yes:[],ready:false,live,fromFind:!!o.talk?.fromFind}
    if(isVirtual(o,p))Object.assign(o.talk,{virtual:true,peerName:p.name,fromFind:true})
    o.negotiation={steps:plan.turns,prior:previous,alternative:plan.alternative,next:Date.now()+(live?0:800),deal:plan.deal}
    return true
  }
  function seekTalk(db,o,me){
    check(Talk&&o.stage==='open'&&o.owner!==me&&!o.virtualOnly&&!o.simulated,'这单现在无法协商')
    const active=db.orders.flatMap(lanes).filter(x=>x.talk.peer===me)
    check(!active.some(x=>!x.talk.ready)&&active.length<3,'请先处理上一份协商方案')
    check(o.events.length<380,'该单协商次数过多')
    const now=Date.now(),peer=profile(db,ids.get(me),now)
    check(!o.refused.includes(me)&&!o.blocked.includes(me)&&(!o.target||o.target===me)&&(!o.auto||o.invited.includes(me)),'该单当前不适合你')
    check(o.seed||db.seats[o.owner],'发单方已离开')
    check(!o.student||now<o.expires,'这位同学已停止找人')
    validWindow(o,o.time)
    ensureFit(db,o,me)
    check(willing(db,o,peer)&&!privacyOf(db,o.owner).blocked.includes(me),'双方授权不允许协商')
    const first=o.talk?.key
    if(!openTalk(db,o,peer)){
      if(!o.urgency||!o.auto)throw Error('双方时段或预算不合适，暂时谈不拢')
      event(o,'DECLINE',me,o.owner,'条件未谈妥')
      o.refused.push(me);o.rev++
      if(o.invited.every(id=>o.refused.includes(id)))invite(db,o)
      return
    }
    o.talk.fromFind=true
    if(!o.urgency||!o.auto)o.lastAskAt=now
    o.rev++;o.quoteFloor=o.rev
    o.negotiation.next=now
    tickTalk(db,o,now)
    if(first&&lanes(o).some(x=>x.talk.key===first))selectTalk(o,first)
  }
  function dealIssue(db,o,p,terms){
    if(!isVirtual(o,p)&&!db.seats[p.id]||(!o.seed&&!db.seats[o.owner]))return '伙伴已离开'
    const a=o.seed?samplePolicy(o):db.seats[o.owner].talkPolicy||Talk.policy()
    const b=helperPolicy(db,o,p),wait=Time.minute(terms.time)-Time.minute(o.time)
    if(terms.fee>o.fee+a.extra||wait>a.late||wait<b.delay||
      (terms.place!==o.place&&(!a.move||!terms.place.endsWith(b.gate))))return '偏好已变，请再商量'
    const proposed={...o,...terms}
    if(privacyOf(db,o.owner).blocked.includes(p.id)||!willing(db,proposed,p))return '授权或接单状态已变化'
    if(ownerBusy(db,proposed))return '交接时间与课表冲突，请再商量'
    return why(p,proposed)?'接单条件已改变，请重新协商':''
  }
  function tickTalk(db,o,now){
    const t=o.talk,n=o.negotiation
    if(o.stage!=='open'||!t||!n)return
    // Legacy sessions marked the card ready on a timer, even if both AI replies failed.
    // Retain event IDs, terms, votes and escrow. Only recover missing replies for this round.
    if(t.live==null&&typeof process!=='undefined'&&process.env.TUNT_ONLINE==='1'){
      const start=o.events.findLastIndex(e=>e.type==='INVITE'||e.type==='REVISE')
      const bids=o.events.slice(start+1).filter(e=>e.type==='BID'&&e.payload?.round===t.round&&
        [e.from,e.to].includes(t.peer)&&[e.from,e.to].includes(o.owner))
      for(const e of bids)e.payload.key=t.key
      t.live=true;t.ready=false;delete t.terms;delete t.pending
      n.recover=bids.map(e=>e.id);n.next=now
      o.rev++
    }
    if(t.ready)return
    // Skip an unsent third line in older saved conversations, retaining the original event log.
    if(n.steps.at(-1)?.type==='DRAFT')n.steps.pop()
    if(t.pending&&o.events.some(e=>e.id===t.pending&&e.type==='DRAFT')){delete t.pending;o.rev++}
    // An online draft can advance only after the preceding agent response is validated and stored.
    if(t.pending){
      if(!db.messages?.[o.id+':'+t.pending])return
      delete t.pending
      o.rev++
      n.next=now
    }
    if(n.recover){
      while(n.recover.length){
        const id=n.recover.shift()
        if(!db.messages?.[o.id+':'+id]){t.pending=id;return}
      }
      delete n.recover
    }
    while(n.steps.length&&n.next<=now){
      const e=n.steps.shift(),to=e.sender===o.owner?t.peer:o.owner
      const tone=o.student&&e.sender===o.owner?o.studentPolicy.tone:db.seats[e.sender]?.talkPolicy?.tone??0
      const turn=event(o,e.type,e.sender,to,e.text,{...e.terms,tone:Talk.tones[tone],round:t.round,key:t.key},n.next)
      n.next+=1550
      o.rev++
      if(t.live){t.pending=turn.id;return}
    }
    if(!n.steps.length){
      // Do not send a third message. Only a valid counteroffer may reach the owners.
      const p=profile(db,ids.get(t.peer),now),terms=n.deal
      if(dealIssue(db,o,p,terms)){
        stopTalk(db,o,t.peer,'这次条件没谈拢，结束本次协商。',true)
        o.rev++;o.quoteFloor=o.rev
        return
      }
      t.ready=true;t.readyAt=now;t.terms=terms;t.canContinue=!o.seed&&t.round===1&&!!n.alternative
    }
  }
  function stopTalk(db,o,who,message,moveOn){
    const fromFind=o.talk?.fromFind
    const peer=o.talk?.peer||o.invited[0]
    event(o,'DECLINE',who,who===o.owner?peer:o.owner,message)
    if(peer&&!o.refused.includes(peer))o.refused.push(peer)
    if(moveOn&&o.otherTalks?.length){
      o.invited=o.invited.filter(id=>id!==peer)
      Object.assign(o,o.otherTalks.shift())
      return
    }
    delete o.talk;delete o.negotiation;delete o.otherTalks
    if(fromFind&&moveOn&&!o.target){
      // A declined public match leaves the original order and its escrow intact.
      if(o.auto){
        o.invited=o.invited.filter(id=>id!==peer&&!o.refused.includes(id))
        if(!o.invited.length)invite(db,o)
      }
      return
    }
    o.invited=[]
    if(moveOn&&o.auto)invite(db,o)
    else cancel(db,o)
  }
  function answer(db,o,me,d){
    const t=o.talk,n=o.negotiation
    check(t&&o.stage==='open'&&[t.peer,o.owner].includes(me)&&d.key===t.key,'协商方案已更新，请查看新方案')
    check(['yes','again','no','next'].includes(d.choice),'请选择本人意见')
    if(d.choice==='next'){
      check(!o.target&&me===o.owner&&(o.auto||t.fromFind),'仅公开或自动匹配的发单方可换人')
      stopTalk(db,o,me,'未选择'+ids.get(t.peer).name+'。',true)
      return
    }
    if(d.choice==='no'){
      if(me!==o.owner)declineReceipt(db,o,me)
      const tone=db.seats[me]?.talkPolicy?.tone??0
      stopTalk(db,o,me,me===o.owner?'发起方取消了这次委托。':[
        '这趟赶不上啦，快问问下一位吧！','抱歉呀，这次不太方便，别耽误你吃饭。','本次无法接单，请继续匹配。','这趟脚力不够，换位伙伴吧。','这单我先不接了。','这次先不了，下次顺路再带。'
      ][tone],me!==o.owner)
      return
    }
    check(t.ready,'双方还在商量')
    const p=profile(db,ids.get(t.peer),Date.now())
    if(d.choice==='again'){
      check(t.canContinue&&t.round===1&&!o.seed,'本次协商已结束，请换一位伙伴')
      const prior=[...n.prior,n.deal]
      event(o,'REVISE',me,me===o.owner?t.peer:o.owner,'想换个方案，上一版确认已作废。')
      if(!openTalk(db,o,p,prior))stopTalk(db,o,t.peer,'没有其他合适的方案了。',true)
      else o.lastAskAt=Date.now()
      return
    }
    check(d.agree===true&&!t.yes.includes(me),'请核对本次约定，勿重复确认')
    const terms=n.deal
    const issue=dealIssue(db,o,p,terms)
    check(!issue,issue)
    authorize(db,me,terms,me===o.owner?'owner':'helper',d)
    validWindow(o,terms.time)
    if(t.yes.length){
      authorize(db,o.owner,terms,'owner',{agree:true})
      authorize(db,t.peer,terms,'helper',{agree:true})
      check(db.seats[o.owner].balance+o.fee>=terms.fee,'可用积分不足')
      withinLimit(db,o.owner,terms.fee,Date.now(),o.fee)
    }
    if(me===o.owner)check(!o.otherTalks?.some(x=>x.talk.yes.includes(me)),'已有确认中的方案，先结束该方案')
    t.yes.push(me)
    event(o,'CONSENT',me,me===o.owner?t.peer:o.owner,ids.get(me).name+'已同意这份方案。',{...terms,round:t.round,key:t.key})
    if(t.yes.length===2||o.seed||t.virtual){
      o.helper=t.peer;o.helperName=p.name;o.proposal={...terms};o.simulated=!!t.virtual
      if(t.virtual)o.simHelp=true
      accept(db,o)
      delete o.talk;delete o.negotiation;delete o.otherTalks
    }
  }


  function contactBook(db,o){
    if(!o.student)return db.seats[o.owner].contacts
    db.classmates.contacts??={}
    return db.classmates.contacts[o.student]??={}
  }
  function pool(db,o){
    const contacts=contactBook(db,o),now=Date.now()
    const candidates=o.virtualOnly?virtuals.map(p=>profile(db,p,now)):profiles(db)
    return candidates.filter(p=>(!o.urgency||p.online&&p.id!==o.owner&&p.id!==o.student&&!privacyOf(db,o.owner).blocked.includes(p.id))&&
      (o.bot11?!!planFor(db,o,p):!why(p,o))&&!o.asked.includes(p.id)&&willing(db,o,p)&&
      (!o.auto||o.virtualOnly||p.online&&(o.urgency||o.audience.includes(p.id)))&&
      (contacts[p.id]||[]).filter(t=>now-t<RATE_WINDOW).length<Math.min(o.limit,privacyOf(db,p.id).limit))
      .sort((a,b)=>Number(b.online)-Number(a.online)||range(o,a)-range(o,b)||a.min-b.min||a.id.localeCompare(b.id))
  }
  // 15-1：真人在线时先按四维统一打分排序，再取每轮 3 人；黑名单、已问过、已拒绝仍先剔除。
  function rankedPool(db,o){
    const list=pool(db,o).map(p=>{
      const i=Number(p.id.slice(1))
      return {...p,willing:p.willing??55+i*7%36,interest:p.interest||['带饭','取件','捎物','陪伴'][i%4]}
    })
    if(!Rounds?.order)return list
    const scores=Rounds.order(list.map(p=>{
      const terms=o.bot11?planFor(db,o,p)?.deal:null
      const t=terms?.time||o.time
      const span=Time.slot({...o,time:t})
      const window=p.plan?.free[span.weekday]?.find(([l,r])=>l<=span.start&&span.end<=r)
      return {...p,...(window?{start:0,end:24,availableUntil:window[1]}:{}),...(o.bot11?{qualified:true}:{})}
    }),
      {food:o.food,place:(o.place||'')+' '+(o.dorm||''),time:o.time,fee:o.fee,kind:o.kind},
      {credit:Credit?.creditTable?Credit.creditTable(db.orders):{},blocked:o.blocked||[]})
    const weight=new Map(scores.map((p,i)=>[p.id,i]))
    for(const item of list){const match=scores.find(x=>x.id===item.id);if(match){
        item.gap=match.distance
        item.explain=[match.distance===null?'距离待核':match.distance===0?'同区':match.distance<=2?'距离较近':'在可接范围内',match.spare>=30?'时段合适，余量充足':'时段合适',match.willing>=90?'接单意愿很高':match.willing>=80?'接单意愿高':match.willing>=50?'接单意愿适中':'接单意愿较低',Credit.publicCredit(match.credit).label].join(' · ')
      }}
    return list.slice().sort((a,b)=>(weight.get(a.id)??1e6)-(weight.get(b.id)??1e6)||String(a.id).localeCompare(String(b.id)))
  }
  // 派单结束只改变可见范围，沿用同一笔冻结和原始超时期限。
  function toPublic(o){
    if(!o.auto||o.virtualOnly||o.target||o.stage!=='open'||o.talk)return
    o.auto=false;o.bot11=false;o.invited=[];o.audience=[];o.stars=[]
    delete o.waiting;delete o.exhausted
    o.publicAt=Date.now()
    event(o,'PUBLIC',o.owner,o.owner,(o.urgency==='urgent'?'主人选择公开':!o.round?'附近暂无合适的在线伙伴':o.round>=3?'三轮未接单':'附近一轮无人接单')+'，转入广场，等待其他豚豚来谈。')
  }
  function declineReceipt(db,o,id){
    const seat=db.seats[id]
    if(!seat)return
    // 仅保留本人点击拒绝时的摘要，不复用后来对其他人的报价或位置。
    seat.declined=[{id:o.id,food:o.food,at:Date.now(),seed:!!o.seed,student:o.student},...(seat.declined||[]).filter(x=>x.id!==o.id)].slice(0,12)
  }
  // 同一份任务只冻结一次。第 15 题负责筛选和排序，第 11 题逐人投递，各自协商，只有最终成交的方案能结算。
  function routeNearby(db,o,urgency,now){
    Object.assign(o,{auto:true,urgency,virtualOnly:false,bot11:false,audience:[],limit:o.limit??5})
    invite(db,o,now)
  }
  function nearbyRound(db,o,now){
    const urgent=o.urgency==='urgent'
    if(!urgent&&o.round)return toPublic(o)
    let list=o.round<3?rankedPool(db,o):[]
    if(urgent&&!list.length&&o.round<3&&db.classmates&&process.env.TUNT_CLASSMATES!=='0'){
      const profiles=virtuals.map(p=>profile(db,p,now)).filter(p=>!o.asked.includes(p.id)&&!why(p,o)&&
        (contactBook(db,o)[p.id]||[]).filter(t=>now-t<RATE_WINDOW).length<o.limit)
      const scores=Credit.creditTable(db.orders)
      list=Rounds.order(profiles.map(p=>({...p,qualified:true,credit:scores[p.id]??(80+Number(p.id.slice(1))*7%18)})),o)
        .map(p=>({...p,gap:p.distance,explain:[p.near,'时段合适',p.willing>=80?'接单意愿高':'愿意考虑',Credit.publicCredit(p.credit).label].join(' · ')}))
    }
    const star=p=>!o.round&&o.stars.includes(p.id)
    // 已知楼距从近到远，跳过空圈。没有楼号的公共地点按其他三维排序。
    let radius=Math.min(6,Math.max(o.radius||0,2*(o.round+1)))
    const within=p=>star(p)||p.gap==null||p.gap<=radius
    while(urgent&&list.length&&radius<6&&!list.some(within))radius+=2
    const stars=list.filter(star)
    const chosen=(stars.length?stars:list.filter(within)).slice(0,Rounds.PER_ROUND)
    if(!chosen.length){
      if(!urgent)return toPublic(o)
      o.invited=[];o.lastAskAt=now
      if(o.round<3&&now-o.created<180000){
        if(!o.waiting)event(o,'WAIT',o.owner,o.owner,'暂无新候选，继续等附近合适的豚豚上线。',{},now)
        o.waiting=true
      }else{
        delete o.waiting;o.exhausted=true;o.rev++;o.quoteFloor=o.rev
        event(o,'UNMATCHED',o.owner,o.owner,'急单暂无人接。可转到广场或撤回退分。',{},now)
      }
      return
    }
    delete o.exhausted
    if(o.waiting){delete o.waiting;o.rev++;o.quoteFloor=o.rev}
    o.round++;o.radius=radius;o.lastAskAt=now
    o.invited=chosen.map(p=>p.id);o.asked.push(...o.invited)
    const scope=stars.length?'星标优先':chosen.every(p=>p.gap==null)?'校内公共地点':'附近 '+radius+' 栋内'
    const label='第 '+o.round+' 轮 · '+scope+' · '+chosen.map(p=>p.name).join('、')
    event(o,'ROUND',o.owner,o.owner,label,{round:o.round,scope,ids:[...o.invited],
      ranked:chosen.map(p=>({id:p.id,...(p.virtual?{virtual:true,name:p.name}:{}),reason:(star(p)?'星标朋友 · ':'')+p.explain}))},now)
    const contacts=contactBook(db,o)
    for(const p of chosen){
      contacts[p.id]=[...(contacts[p.id]||[]).filter(t=>now-t<RATE_WINDOW),now]
      const payload={food:o.food,kind:o.kind,pickup:o.pickup||o.canteen||'',canteen:o.canteen||'',place:o.place,dorm:o.dorm||'',
        time:o.time,timeMode:o.timeMode,fee:o.fee,urgency:o.urgency,round:o.round,virtual:!!(o.student||p.virtual)}
      event(o,'INVITE',o.owner,p.id,'已向'+p.name+'的豚豚发出互助邀请。',payload,now)
    }
    if(chosen[0].virtual){
      for(const p of chosen){
        const candidate=profile(db,ids.get(p.id),now)
        if(p.willing<65||!openTalk(db,o,candidate)){
          event(o,'DECLINE',p.id,o.owner,'条件未谈妥',{},now);o.refused.push(p.id)
        }
      }
      if(!o.talk)return nearbyRound(db,o,now)
      const best=lanes(o).find(x=>x.talk.peer===o.invited.find(id=>!o.refused.includes(id)))
      if(best)selectTalk(o,best.talk.key)
    }
  }
  function invite(db,o,nowAt=Date.now()){
    if(o.urgency)return nearbyRound(db,o,nowAt)
    if(o.auto&&!o.virtualOnly&&o.round>=3)return toPublic(o)
    let list=rankedPool(db,o)
    // 星标：首轮只问合规且在线的星标伙伴（仍至多 3 人）；无人合规则按原顺序，拒绝或期满后再按原顺序扩围。
    if((!o.round||o.bot11)&&o.stars?.length){const starred=list.filter(p=>o.stars.includes(p.id));if(starred.length)list=starred}
    list=list.slice(0,o.virtualOnly||o.bot11?1:3)
    if(!list.length&&o.auto&&!o.virtualOnly)return toPublic(o)
    o.invited=list.map(p=>p.id)
    if(!list.length){
      o.auto?cancel(db,o):event(o,'ROUND',o.owner,o.owner,'附近合适的伙伴都问过了，继续在广场等一等。')
      return
    }
    o.round++
    o.asked.push(...o.invited)
    const now=Date.now(),contacts=db.seats[o.owner].contacts
    o.lastAskAt=now
    event(o,'ROUND',o.owner,o.owner,'第 '+o.round+' 轮，我来问问'+list.map(p=>p.name).join('、')+'。',{round:o.round,ids:o.invited,
      ranked:list.map(p=>({id:p.id,online:!!p.online,...(p.virtual?{minimum:p.min}:{}),reason:(p.explain||'').replace(/信用\s*\d+/g,'信用档位已核对')}))})
    for(const p of list){
      if(o.bot11&&!openTalk(db,o,p))return toPublic(o)
      contacts[p.id]=[...(contacts[p.id]||[]).filter(t=>now-t<RATE_WINDOW),now]
      event(o,'INVITE',o.owner,p.id,o.bot11?Talk.invite(o,db.seats[o.owner].talkPolicy?.tone??0):p.name+'，方便在 '+o.time+' 前捎一份'+o.food+'到'+o.place+'吗？',{food:o.food,canteen:o.canteen,place:o.place,dorm:o.dorm,time:o.time,fee:o.fee,virtual:!!p.virtual})
    }
  }
  function offerTerms(o,d){
    const t=o.stage==='counter'||d.op==='counter'?o.proposal:o
    const proposal=card({food:o.food,canteen:o.canteen,place:d.place??t.place,dorm:o.dorm,time:d.time??t.time,fee:d.fee??t.fee},o.building)
    if(o.kind==='errand'){
      check(!/取件码|验证码|口令|提货码|开柜码/.test(proposal.place),'请勿填写取件码')
      proposal.pickup=o.pickup
    }
    return {...proposal,kind:o.kind}
  }
  // 校园按东八区核对当天截止时间。虚拟校园独立于当前墙上时间。
  function validWindow(o,time,now=Date.now()){
    if(o.timeMode!=='today')return
    const local=new Date(now+8*3600000).toISOString().slice(11,16)
    check(day(o.created)===day(now)&&time>local,'今日送达时间已过，请重新约定')
  }
  // 仅把虚拟匹配作为发起人自己的预演记录，不能据此代替真人应答。
  function previewRounds(raw,owner,target){
    if(!target||!Array.isArray(raw)||raw.length>7)return []
    const seen=new Set([owner]),out=[]
    let chosen=''
    for(const group of raw){
      if(!Array.isArray(group)||!group.length||group.length>3||chosen)return []
      const list=[]
      for(const p of group){
        if(!p||!/^D(?:0[1-9]|1\d|20)$/.test(p.id)||seen.has(p.id)||
          !['婉拒','已婉拒','未回应','已关闭','接单'].includes(p.reply))return []
        seen.add(p.id)
        if(p.reply==='接单'){if(chosen)return [];chosen=p.id}
        list.push({id:p.id,reply:p.reply})
      }
      out.push(list)
    }
    return chosen===target?out:[]
  }
  function publish(db,me,d,now){
    // 15-3：同一份草稿的重复确认、匹配页往返和失败重试只创建一次订单、只冻结一次。
    const requestId=typeof d.requestId==='string'&&/^[\da-f]{8,64}$/.test(d.requestId)?d.requestId:''
    const again=requestId&&db.orders.find(o=>o.owner===me&&o.requestId===requestId)
    if(again)return {order:again,again:true}
    const urgency=d.urgency
    check(urgency==null||['normal','urgent'].includes(urgency)&&!d.target,'请选择普通或急需')
    if(urgency)d={...d,auto:true}
    check(d.timeMode==null||['demo','today'].includes(d.timeMode),'请选择有效的用餐时段')
    const target=d.target??'',building=d.building===true&&Guard.sharing(db.seats[me]?.privacy).building!=='private'
    const terms=card(d,building),p=db.seats[me]
    check(d.kind==null||d.kind==='meal'||d.kind==='errand','请选择委托类型')
    terms.kind=d.kind||'meal'
    if(terms.kind==='meal')check(!/快递|教材|包裹|打印|取件码/.test(terms.food),'取件或打印请使用顺路匹配')
    if(terms.kind==='errand'){
      check(typeof d.pickup==='string'&&d.pickup.trim(),'请填写公共取件点')
      terms.pickup=text(d.pickup,48)
      safe(terms.pickup,building)
      check(!/取件码|验证码|口令|提货码|开柜码/.test(terms.food+terms.pickup+terms.place),'请勿填写取件码')
    }
    validWindow({timeMode:d.timeMode,created:now},terms.time,now)
    const blocked=[...new Set([...privacyOf(db,me).blocked,...(Array.isArray(d.blocked)?people.filter(({id})=>d.blocked.includes(id)).map(x=>x.id):[])])]
    // 星标：自动委托首轮优先。只收字符串编号，名单留在服务端，不进任何视图。
    check(d.stars==null||d.auto!==true||Array.isArray(d.stars)&&d.stars.every(id=>typeof id==='string'),'星标名单应为伙伴编号数组')
    const starred=d.auto===true&&Array.isArray(d.stars)?[...new Set(d.stars)]:[]
    const stars=people.filter(({id})=>starred.includes(id)).map(x=>x.id)
    check(target===''||available(db,target)&&target!==me,'请指定其他伙伴')
    check(!target||!db.seats[target]?.privacy?.blocked?.includes(me),'该伙伴暂时无法邀请')
    check(!blocked.includes(target),'该伙伴已被拉黑')
    check(!(d.auto&&target),'指定伙伴与自动委托不能同时开启')
    if(target&&terms.kind==='meal'&&!(Talk&&d.negotiate11===true))ensureFit(db,{...terms,owner:me,target,blocked,timeMode:d.timeMode},target)
    check(p.balance>=terms.fee,'可用积分不足')
    withinLimit(db,me,terms.fee,now)
    const current=db.orders.filter(o=>o.owner===me&&open(o))
    check(current.length<6,'请先完成或撤销已有请求')
    check(!current.some(o=>o.target===target&&(urgency&&o.urgency||o.auto===(d.auto===true))&&Object.keys(terms).every(k=>o[k]===terms[k])),'已有相同请求，请勿重复发布')
    const scope=target||'square',recent=(p.contacts[scope]||[]).filter(t=>now-t<RATE_WINDOW)
    const limit=Math.min(privacyOf(db,me).limit,Number.isInteger(d.limit)?Math.max(1,Math.min(20,d.limit)):privacyOf(db,me).limit)
    check(recent.length<(target?Math.min(limit,privacyOf(db,target).limit):limit),'请求过于频繁，请稍后再试')
    if(db.orders.length>=maxOrders){
      const idx=db.orders.findLastIndex(o=>!open(o))
      check(idx>=0,'广场请求已满，请稍后再试')
      db.orders.splice(idx,1)
    }
    const live=d.auto===true?profiles(db).filter(x=>x.id!==me&&x.online):[]
    if(!urgency&&d.auto===true&&terms.kind==='errand')check(live.length>0,'顺路委托暂无在线伙伴')
    if(!urgency&&d.auto===true&&d.virtualOnly!==undefined)
      check(d.virtualOnly===(live.length===0),'在线伙伴已变化，请重新确认邀请对象')
    // 12-1：未获本次同意、或对方未开启相应授权时，不建单、不发邀请、不冻结。
    authorize(db,me,terms,'owner',d)
    if(target&&db.seats[target])check(willing(db,terms,profile(db,ids.get(target),now)),'对方未开启约见面或交接地点授权，暂时无法邀请')
    const o=make(db,me,ids.get(me).name,terms,target,now)
    o.bot11=!!(!urgency&&Talk&&d.negotiate11===true&&terms.kind==='meal'&&(d.auto===true||target))
    if(o.bot11){
      o.lastAskAt=now
      check(target||live.length,'暂无在线伙伴')
      if(target){
        const peer=profile(db,ids.get(target),now)
        check(openTalk(db,o,peer),'对方当前没有合适时段或条件，请换一位伙伴')
        o.invited=[target]
      }
    }
    o.consent=Guard?{key:Guard.termsKey(terms),at:now}:{}
    o.timeMode=d.timeMode||'demo'
    o.requestId=requestId
    o.blocked=blocked;o.stars=stars;o.building=building;o.auto=d.auto===true;o.limit=limit
    p.contacts[scope]=[...recent,now];p.balance-=terms.fee
    const frozen=event(o,'AUTHORIZE','owner:'+me,me,'已确认交接地点和积分，冻结 '+o.fee+' 积分。',{...terms,timeMode:o.timeMode})
    book(db,o,frozen,'FREEZE',me,'escrow',o.fee)
    if(terms.kind==='errand')previewRounds(d.preview,me,target).forEach((peers,i)=>{
      event(o,'MATCH_PREVIEW',me,me,'',{simulated:true,round:i+1,peers})
    })
    event(o,target?'INVITE':'PUBLISH',me,target||'square',target&&o.bot11?Talk.invite(o,p.talkPolicy?.tone??0):target?'已邀请'+ids.get(target).name+'接单。':o.auto?'已发布，正在预筛并邀请同行者。':'已发布到请求广场。',terms)
    if(urgency)routeNearby(db,o,urgency,now)
    else if(o.auto){
      o.virtualOnly=live.length===0
      const humans=live.filter(p=>!blocked.includes(p.id))
      o.audience=humans.map(p=>p.id)
      const a=terms.kind==='errand'?humans:[...virtuals.map(p=>profile(db,p,now)),...humans]
      const total=a.length,virtualTotal=a.length-humans.length,realTotal=humans.length
      let eligible=0,virtualFit=0,realFit=0
for(const p of a){const r=(o.bot11&&!p.virtual?(planFor(db,o,p)?'':'条件不合适'):why(p,o))||(!willing(db,o,p)?'未通过授权':(db.seats[me].contacts[p.id]||[]).filter(t=>now-t<RATE_WINDOW).length>=Math.min(o.limit,privacyOf(db,p.id).limit)?'已达邀请上限':'') ,v=!!p.virtual;event(o,'ASK',me,p.id,'',terms);event(o,r?'PASS':'ELIGIBLE',p.id,me,'',{reason:v?r:(r?'当前条件不合适':''),name:p.name,style:p.style,...(v?{building:p.building,start:p.start,end:p.end,distance:range(o,p)}:{}),...(v?{min:p.min}:{}),virtual:v});if(!r){eligible++;v?virtualFit++:realFit++}}
event(o,'SCREEN',me,me,'预筛完成',{total,eligible,virtualTotal,virtualFit,realTotal,realFit,virtualOnly:o.virtualOnly});invite(db,o)
    }
    db.orders.unshift(o)
    return {order:o,again:false}
  }
  function cancel(db,o,at=Date.now(),label='委托已结束，退回 '+o.fee+' 积分。'){
    o.stage='cancelled'
    close(db,o,'CANCEL',o.helper||o.target||'square',label,at)
  }
  function accept(db,o){
    const t=o.proposal
    validWindow(o,t.time)
    ensureFit(db,{...o,...t},o.helper)
    if(o.student)check((db.virtualAccounts?.[o.owner]?.balance??300)>=t.fee,'这位同学的积分已不足，请换一单')
    if(!o.seed){
      const account=db.seats[o.owner]
      check(account.balance+o.fee>=t.fee,'改价后可用积分不足')
      // 13-3：加价同样占用今日额度，本单已冻结的部分不重复计算。
      withinLimit(db,o.owner,t.fee,Date.now(),o.fee)
      account.balance+=o.fee-t.fee
    }
    const base=o.fee
    if(!o.student){
      const date=day(Date.now())
      db.daily??={}
      const previous=db.daily[o.helper]
      db.daily[o.helper]={day:date,n:(previous?.day===date?previous.n:0)+1}
    }
    Object.assign(o,t);o.stage='accepted'
    const agreed=event(o,'AGREED',o.owner,o.helper,'说好了，'+t.time+' 前在'+t.place+'交接，跑腿费 '+t.fee+' 积分。',t)
    // 自动发单在双方确认时按最终费用冻结，未接下的邀请不占用余额。
    if(o.student)return reserveStudent(db,o,t.fee,Date.now())
    // 11-B / 13-4：只记录金额差与方向。补扣记 TOPUP，退差记 REFUND_DIFF，不变不记账。
    book(db,o,agreed,t.fee>base?'TOPUP':'REFUND_DIFF',o.owner,'escrow',Math.abs(t.fee-base))
  }
  function rate(o,from,stars,note){
    check(!o.ratings[from],'本单已评价')
    check(Number.isInteger(stars)&&stars>=1&&stars<=5,'请选择 1 至 5 星')
    safe(note,false)
    const to=from===o.owner?o.helper:o.owner
    const r={target:to,stars,note,at:new Date().toISOString()}
    o.ratings[from]=r
    event(o,'RATED',from,to,'已评价 '+stars+' 星。',r)
  }
  function virtualReview(o,at){
    const peer=virtualPeer(o)
    if(!peer||o.ratings[peer])return
    const arrived=Date.parse(o.events.find(e=>e.type==='ARRIVED')?.at)||at
    if(o.student){
      const late=o.timeMode==='today'&&arrived>Time.slot(o).at+1200000
      rate(o,peer,late?4:5,late?'已收到，下次希望能按约定时间交接。':'按约定送到了，谢谢你！')
    }else{
      const waited=at-arrived>10*60000
      rate(o,peer,waited?4:5,waited?'顺利交接了，签收等了一会儿。':'交接顺利，签收很及时！')
    }
  }
  function receive(db,o,at=Date.now()){
    check(o.stage==='delivered','请勿重复签收')
    const peer=virtualPeer(o)
    if(peer){
      // 兼容升级前已接单、但尚未签收的虚拟发单。
      if(o.student)reserveStudent(db,o,o.fee,at)
      o.creditBefore=creditPair(db,o)
    }
    const paid=event(o,'RECEIVED',o.owner,o.helper,o.student?'虚拟同学已签收，获得 '+o.fee+' 积分。':'已签收，向'+o.helperName+'放款 '+o.fee+' 积分。',{},at)
    book(db,o,paid,'RELEASE',o.owner,o.helper,o.fee)
    if(!o.simulated)db.seats[o.helper].balance+=o.fee
    else if(peer)wallet(db,peer,at).balance+=o.fee
    o.stage='done'
    if(peer){
      o.virtualPaid=true
      virtualReview(o,at)
    }else if(o.seed||o.simulated)rate(o,o.seed?o.owner:o.helper,5,'谢谢你，合作愉快！')
  }
  // 订单页和协议导出保留完整历史，日记只取签收双方最终达成的协商。
  function journalEvents(o,me){
    if(o.stage!=='done'||!o.helper||!party(o,me)||o.seed&&!o.student||!Array.isArray(o.events))return []
    const pair=e=>e.from===o.owner&&e.to===o.helper||e.from===o.helper&&e.to===o.owner
    const end=o.events.findIndex(e=>e.type==='RECEIVED'&&pair(e))
    if(end<0)return []
    const events=o.events.slice(0,end+1)
    const key=events.findLast(e=>e.type==='CONSENT'&&pair(e))?.payload?.key
    return events.filter(e=>{
      if(e.type==='PUBLISH')return e.from===o.owner
      if(!pair(e))return false
      if(['BID','DRAFT','CONSENT'].includes(e.type))return key==null||e.payload?.key===key
      return ['INVITE','OFFER','COUNTER','AGREED','ARRIVED','RECEIVED'].includes(e.type)
    })
  }
  function party(o,id){
    return o.owner===id||(!o.simulated&&o.helper===id)
  }
  function visible(o,id,db){
    if(party(o,id))return true
    if(o.student&&(id===o.student||db?.seats[id]?.privacy?.blocked?.includes(o.student)))return false
    if(db?.seats[id]?.privacy?.blocked?.includes(o.owner))return false
    if(db?.seats[o.owner]?.privacy?.blocked?.includes(id))return false
    if(o.talk&&o.talk.peer!==id&&!(o.urgency&&o.auto&&o.invited.includes(id)))return false
    if(o.auto&&(!o.invited.includes(id)||o.urgency&&o.refused.includes(id)))return false
    if(o.privateClosed||o.blocked.includes(id)||o.simulated&&o.helper===id)return false
    return o.target?o.target===id:['open','offered','counter'].includes(o.stage)
  }
  // 只容许跨过普通候选人的婉拒；新报价、重新开放、手动换组等均使旧表单失效。
  function canQuote(o,rev){
    return rev===o.rev||(o.stage==='open'&&Number.isSafeInteger(rev)&&rev>=(o.quoteFloor??o.rev)&&rev<o.rev)
  }
  // 复核凭证：resolve 与 reviewQueue 共用同一道校验，凭证不符一律按普通用户拒绝。
  function reviewer(db,key){
    check(Book&&db.reviewKey&&typeof key==='string'&&key===db.reviewKey,'普通用户不能自行裁决')
  }
  // 13-2：待裁决队列只列持有凭证的复核席可以裁决的单，按提交先后排列，只带裁决要用的字段与当前版本号。
  function reviewQueue(db,me,key){
    reviewer(db,key)
    return db.orders.filter(o=>Book.canResolve(o,me,'reviewer').ok)
      .sort((a,b)=>(Date.parse(a.dispute.at)||0)-(Date.parse(b.dispute.at)||0))
      .map(o=>({id:o.id,food:o.food,fee:o.fee,stage:o.stage,reason:o.dispute.reason,rev:o.rev}))
  }
  function update(db,me,d){
    const o=db.orders.find(row=>row.id===d.id)
    check(o&&(visible(o,me,db)||d.op==='resolve'),'请求不存在或已结束')
    // 评价与版本无关：双方可基于同一签收状态各评一次。
    // 报价前也能单独跳过一位。用邀请编号绑定对象，其他人报价引起的版本变化不影响本次选择。
    if(d.op==='skipInvite'){
      const peer=d.peer
      check(me===o.owner&&o.auto&&o.urgency&&o.stage==='open'&&!o.seed,'只有发单人能处理待回应的邀请')
      const msg=o.events.find(e=>e.id===d.inviteId&&e.type==='INVITE'&&e.to===peer)
      check(msg&&msg.payload.round===o.round&&o.invited.includes(peer)&&!o.refused.includes(peer),'该邀请已结束')
      check(!lanes(o).some(x=>x.talk.peer===peer),'对方已回应，请核对当前方案')
      event(o,'DECLINE',me,peer,'未选择'+ids.get(peer).name+'。')
      o.refused.push(peer)
      o.invited=o.invited.filter(id=>!o.refused.includes(id))
      if(!o.invited.length)invite(db,o)
      o.rev++;o.quoteFloor=o.rev;return
    }
    if(d.op==='joinTalk'){
      check(o.urgency&&o.auto&&!o.seed&&o.stage==='open'&&!lanes(o).some(x=>x.talk.peer===me),'邀请已更新')
      const msg=Proto.redact(Proto.messages(o)).findLast(m=>m.type==='INVITE'&&m.to===me)
      check(Proto.validInvite(msg,o,me)&&d.inviteId===msg.msgId,'本轮邀请已变化，请重新查收')
      seekTalk(db,o,me);return
    }
    if(o.talk){
      check(d.op==='talkVote'||d.op==='cancel'&&me===o.owner,'请在双方确认卡上操作')
      if(d.op==='talkVote'){
        check(lanes(o).some(x=>x.talk.key===d.key&&[o.owner,x.talk.peer].includes(me)),'协商方案已更新，请查看新方案')
        selectTalk(o,d.key)
        answer(db,o,me,d)
        o.rev++;o.quoteFloor=o.rev;return
      }
    }
    if(o.urgency&&o.auto)check(!['offer','simulate','simulatePass'].includes(d.op),'请通过邀请协商后双方确认')
    if(o.student)check(!['offer','simulate','simulatePass'].includes(d.op),'请先让豚豚协商模拟单')
    const proposal=['offer','simulate'].includes(d.op)
    // 11-A：其余操作必须带当前版本号。缺号、旧号一律拒绝，只有普通候选人的婉拒不使在填的报价失效。
    check(d.op==='rate'||Number.isSafeInteger(d.rev)&&d.rev===o.rev||proposal&&canQuote(o,d.rev),'约定已变更，请重新核对')
    if(d.op==='seekTalk'){
      if(o.auto&&o.urgency){
        const message=Proto.redact(Proto.messages(o)).findLast(m=>m.type==='INVITE'&&m.to===me)
        check(Proto.validInvite(message,o,me),'本轮邀请已变化，请重新查收')
      }
      seekTalk(db,o,me)
      return
    }
    const simplePass=o.stage==='open'&&!o.target&&['pass','simulatePass'].includes(d.op)
    o.quoteFloor??=o.rev
    const owner=me===o.owner,helper=me===o.helper&&!o.simulated
    if(['deliver','receive','simulateDeliver'].includes(d.op))check(!o.dispute||o.dispute.resolution,'争议复核中，暂不能交接或签收')
    if(o.auto&&['simulate','simulatePass'].includes(d.op))check(o.virtualOnly,'真人邀请须由本人回应')
    if(d.op==='makePublic'){
      check(owner&&o.auto&&o.stage==='open'&&o.urgency==='urgent'&&(o.waiting||o.exhausted),'本轮询问尚未结束')
      toPublic(o)
    }else if(d.op==='next'){
      check(!o.urgency,'附近邀请会按轮次自动推进')
      check(o.auto&&owner&&o.stage==='open','只能在自动委托等待接单时换组')
      // 15-2：立即连点换组不能扩围；上一轮全部拒绝或等满 60 秒才进入下一轮。
      // 候选全集与 invite() 同源，避免按原始 audience 计划到已被过滤掉的人。
      const eligible=rankedPool(db,o).map(p=>p.id)
      const state={order:eligible,asked:o.asked||[],refused:o.refused||[],
        round:o.round||0,lastAskAt:o.lastAskAt||0,accepted:false,replies:{}}
      const plan=Rounds?.next?Rounds.next(state,{now:Date.now()}):{ask:[1],done:false}
      check(plan.ask.length||plan.done,'等待本轮回应')
      if(plan.done&&!plan.ask.length&&!o.virtualOnly)toPublic(o)
      else invite(db,o)
    }else if(['offer','simulate','pass','simulatePass'].includes(d.op)){
      const sim=d.op==='simulate'||d.op==='simulatePass',candidate=sim?(d.helper||o.helper):me
      const counter=o.stage==='counter'
      check((o.stage==='open'||counter&&candidate===o.helper&&sim===o.simulated)&&owner===sim,'当前无法接单')
      const virtual=!!(o.auto&&o.virtualOnly&&sim&&ids.get(candidate)?.virtual)
      check((virtual||available(db,candidate))&&candidate!==o.owner&&(!o.target||o.target===candidate),'该邀请不属于此伙伴')
      check(!sim||counter||!db.seats[candidate],'该伙伴已加入广场，请等待本人回应')
      check(!o.blocked.includes(candidate)&&!o.refused.includes(candidate)&&(!o.auto||(!sim||virtual)&&o.invited.includes(candidate)),'该伙伴不能接此单')
      if(d.op==='pass'||d.op==='simulatePass'){
        if(!sim)declineReceipt(db,o,candidate)
        o.refused.push(candidate)
        event(o,'DECLINE',candidate,o.owner,ids.get(candidate).name+'说，这次不太方便，先问问其他伙伴吧。')
        if(o.target)cancel(db,o)
        else{
          if(counter){
            o.stage='open';o.proposal=null;o.helper='';o.helperName='';o.simulated=false
          }
          if(o.auto&&o.invited.length&&o.invited.every(id=>o.refused.includes(id)))invite(db,o)
        }
      }else{
        check(o.events.length<400,'协商轮次已满，请撤销后重新发布')
        const t=offerTerms(o,d)
        validWindow(o,t.time)
        if(o.seed)check(['fee','place','time'].every(k=>o[k]===t[k]),'示例单请按原约定接单')
        if(!counter)ensureFit(db,o,candidate)
        ensureFit(db,{...o,...t},candidate)
        // 接单人提交的约定就是本人的明确同意，但仍须其授权开关处于开启状态。
        if(!sim)authorize(db,candidate,t,'helper',{agree:true})
        const prior11=o.proposal;o.proposal=t;o.simulated=sim;o.helper=candidate;o.helperName=ids.get(candidate).name;o.stage='offered'
        event(o,'OFFER',candidate,o.owner,(counter&&t.time===prior11?.time&&t.fee===prior11?.fee&&t.place===prior11?.place?'好，就按 '+t.fee+' 积分，'+t.time+' 前送到'+t.place+'。':'我可以在 '+t.time+' 前送到'+t.place+'，'+t.fee+' 积分可以吗？'),t)
        // 发起方豚豚仅拟一份草案。对方仍须明确回应，草案本身无资金和派单副作用。
        if(!o.seed){
          const base=counter?o.events.filter(e=>e.type==='COUNTER').at(-1)?.payload.fee??o.fee:o.fee
          const mid=Math.floor((base+t.fee)/2)
          if(t.fee-base>=2&&db.seats[o.owner].balance+o.fee>=mid&&
             !why(profile(db,ids.get(candidate),Date.now()),{...o,...t,fee:mid})){
            event(o,'SUGGEST',o.owner,'owner:'+o.owner,'双方相差 '+(t.fee-base)+' 积分，取中间价 '+mid+' 积分再问问？',
              {base,offer:t.fee,fee:mid,place:t.place,time:t.time,forOffer:o.events.at(-1).id})
          }
        }
        if(o.seed)accept(db,o)
      }
    }else if(d.op==='counter'){
      check(owner&&o.stage==='offered','等待伙伴报价后才能还价')
      check(o.events.length<399,'协商轮次已满，请确认或撤销')
      const t=offerTerms(o,d)
      validWindow(o,t.time)
      check(db.seats[me].balance+o.fee>=t.fee,'可用积分不足')
      withinLimit(db,me,t.fee,Date.now(),o.fee)
      if(o.virtualOnly){
        check(o.events.length<396,'协商轮次已满，请确认或撤销')
        ensureFit(db,{...o,...t},o.helper)
      }
      // 12-1：改价、换地点或改时间都是新的约定，必须重新明确同意。
      authorize(db,me,t,'owner',d)
      o.proposal=t;o.stage='counter'
      event(o,'COUNTER',me,o.helper,'我可以等到 '+t.time+'，在'+t.place+'碰面，'+t.fee+' 积分行吗？',t)
    }else if(d.op==='accept'||d.op==='reject'){
      check(owner&&o.stage==='offered')
      if(d.op==='accept'){
        if(!o.simulated)check(willing(db,{...o,...o.proposal},profile(db,ids.get(o.helper),Date.now()))&&!privacyOf(db,me).blocked.includes(o.helper),'对方授权已变化')
        // 11-A：确认前按发起人当前的授权开关重验，同意只对眼前的这份约定有效。
        authorize(db,me,o.proposal,'owner',d)
        accept(db,o)
      }
      else{
        event(o,'DECLINE',o.owner,o.helper,'发起人未确认本次约定。')
        if(o.auto)o.refused.push(o.helper)
        o.proposal=null;o.helper='';o.helperName='';o.stage='open';o.simulated=false
        if(o.auto&&o.invited.every(id=>o.refused.includes(id)))invite(db,o)
      }
    }else if(d.op==='cancel'){
      check(owner&&['open','offered','counter'].includes(o.stage),'已确认的约定无法撤销')
      cancel(db,o);delete o.talk;delete o.negotiation;delete o.otherTalks
    }else if(d.op==='deliver'||d.op==='simulateDeliver'){
      check(o.stage==='accepted'&&(d.op==='deliver'?helper:owner&&o.simulated))
      o.stage='delivered'
      event(o,'ARRIVED',o.helper,o.owner,o.helperName+'已到达交接点。')
      if(o.student)o.signAt=Date.now()+o.signDelay
      else if(o.seed)receive(db,o)
    }else if(d.op==='receive'){
      check(owner&&o.stage==='delivered')
      receive(db,o)
    }else if(d.op==='rate'){
      check(o.stage==='done'&&(owner||helper))
      const peer=virtualPeer(o)
      const before=peer&&!o.creditBefore?creditPair(db,o):null
      rate(o,me,d.stars,text(d.note??'',70,true))
      if(peer){
        if(before)o.creditBefore=before
        wallet(db,peer,Date.now())
        // 历史单可补评，保留原退款或模拟积分流水，不追扣、不重复支付。
        virtualReview(o,Date.parse(o.events.find(e=>e.type==='RECEIVED')?.at)||o.created)
        o.creditAfter=creditPair(db,o)
      }
    }else if(d.op==='dispute'){
      check(!o.simHelp,'模拟互助不进入复核')
      // 13-2：已接未签收时，双方本人可提交一次争议；复核期间资金保持冻结。
      check(!o.student,'模拟单不进入担保复核')
      const verdict=Book?Book.canOpenDispute(o,me):{ok:false,reason:'当前版本未启用争议复核'}
      check(verdict.ok,verdict.reason)
      if(Guard)check(!Guard.inspect(d.reason).stop,'请移除敏感信息')
      o.dispute={by:me,at:new Date().toISOString(),reason:text(d.reason??'',80)}
      event(o,'DISPUTE',me,me===o.owner?o.helper:o.owner,'已提交争议，等待复核，积分保持冻结。',{reason:o.dispute.reason})
    }else if(d.op==='resolve'){
      reviewer(db,d.reviewKey)
      const verdict=Book.canResolve(o,me,'reviewer')
      check(verdict.ok,verdict.reason)
      const refund=Book.resolve(o,d.decision).refund
      const fault=d.fault??'none'
      check(['none','owner','helper'].includes(fault),'请选择有效的违约责任')
      const note=text(d.note??'',80,true)
      if(fault!=='none'){
        check(!o.seed&&!o.simulated&&o.helper&&o.owner!==o.helper,'此订单不支持责任认定')
        check(note.trim()&&(!Guard||!Guard.inspect(note).stop),'请填写不含敏感信息的认定依据')
      }
      o.dispute.resolution={decision:refund?'refund':'release',by:me,at:new Date().toISOString(),note,
        ...(fault==='none'?{}:{defaulter:fault==='owner'?o.owner:o.helper})}
      if(refund)close(db,o,'DISPUTE_RESOLVED',o.owner,'复核裁定退回，'+o.fee+' 积分已退回发起人。')
      else{
        if(!o.simulated)db.seats[o.helper].balance+=o.fee
        o.stage='done'
        const paid=event(o,'DISPUTE_RESOLVED',o.owner,o.helper,'复核裁定放款，'+o.fee+' 积分已支付给接单人。')
        book(db,o,paid,'RELEASE',o.owner,o.helper,o.fee)
      }
    }else throw Error('未知的广场操作')
    o.rev++
    if(!simplePass)o.quoteFloor=o.rev
  }
  function infoInbox(db,me,now){
    db.inquiries=(db.inquiries||[]).filter(x=>now-x.at<15*60000&&db.seats[x.from]?.since===x.fromSince&&db.seats[x.to]?.since===x.toSince)
    const rows=[]
    for(const q of db.inquiries){
      if(q.from!==me&&q.to!==me)continue
      if(privacyOf(db,q.to).blocked.includes(q.from)||privacyOf(db,q.from).blocked.includes(q.to)||Guard.sharing(db.seats[q.to].privacy)[q.field]==='private'){
       q.status='private';delete q.answer
      }
      rows.push({id:q.id,from:q.from,to:q.to,field:q.field,status:q.status,answer:q.status==='shared'?q.answer:undefined})
    }
    return rows
  }
  function requestInfo(db,me,d,now){
    infoInbox(db,me,now)
    const to=d.to
    check(typeof to==='string'&&to!==me&&ids.has(to)&&!!db.seats[to]&&now-db.seats[to].seen<15000,'仅可向在线伙伴询问')
    const who=db.seats[to],owner=privacyOf(db,to),asker=db.seats[me]
    check(Guard.fields.some(f=>f.key===d.field),'请选择资料类别')
    check(!owner.blocked.includes(me)&&!privacyOf(db,me).blocked.includes(to),'无法向该伙伴发送请求')
    check(!db.inquiries.some(q=>q.from===me&&q.to===to&&q.field===d.field&&q.status==='pending'),'正在等对方确认')
    const recent=(asker.contacts[to]||[]).filter(t=>now-t<RATE_WINDOW)
    check(recent.length<Math.min(owner.limit,privacyOf(db,me).limit),'超过每小时邀请上限，请稍后再试')
    asker.contacts[to]=[...recent,now]
    const mode=Guard.sharing(who.privacy)[d.field]
    const q={id:'F'+(db.infoSeq=(db.infoSeq||0)+1),from:me,to,fromSince:asker.since,toSince:who.since,field:d.field,at:now,status:mode==='allow'?'shared':mode==='ask'?'pending':'private'}
    if(mode==='allow')q.answer=Guard.infoValue(d.field,profile(db,ids.get(to),now))
    db.inquiries.unshift(q)
  }
  function replyInfo(db,me,d,now){
    infoInbox(db,me,now)
    const q=db.inquiries.find(q=>q.id===d.id&&q.to===me&&q.status==='pending')
    check(q&&typeof d.approve==='boolean','申请已结束或无权处理')
    q.status=d.approve?'shared':'private'
    if(d.approve)q.answer=Guard.infoValue(q.field,profile(db,ids.get(me),now))
  }


  function view(db,me,now,slot){
    const orders=db.orders.filter(o=>visible(o,me,db)).map(o=>{
      const {otherTalks,rechecked,studentPolicy,signDelay,negotiation,roundKey,blocked,building,privateClosed,asked,limit,audience,requestId,consent,privacy,dispute,stars,...row}=o
      if(party(o,me))row.dispute=dispute||null
      // 11-B：只提供金额差与方向数据，不改任何文案和布局。
      const base=o.events?.find(e=>e.type==='AUTHORIZE')?.payload?.fee
      if(Proto&&party(o,me)&&Number.isSafeInteger(base)&&base!==o.fee)row.adjust={base,final:o.fee,...Proto.amountDiff(base,o.fee)}
      row.canteen??=''
      row.auto=!!o.auto;row.round=o.round||0
      row.invited=me===o.owner?(o.invited||[]):(o.invited||[]).filter(id=>id===me)
      row.more=!!(!o.urgency&&!o.talk&&me===o.owner&&o.auto&&o.stage==='open'&&o.round<3&&pool(db,o).length)
      if(o.urgency&&o.auto&&o.talk&&me!==o.owner&&me!==o.talk.peer){
        row.talk=otherTalks?.find(x=>x.talk.peer===me)?.talk
        if(!row.talk){delete row.talk;row.onHold=true}
      }else if(o.owner===me&&o.talk&&otherTalks?.length){
        row.options=lanes(o).map(x=>x.talk)
      }
      if(!party(o,me)){
        row.proposal=null;row.helper='';row.helperName='';row.simulated=false
        row.ratings={};row.events=o.events.filter(e=>o.stage==='open'&&(o.target===me||o.invited.includes(me)||o.talk?.peer===me)&&
          (e.type==='INVITE'&&e.to===me||o.talk&&['BID','DRAFT','REVISE','CONSENT'].includes(e.type)&&[e.from,e.to].includes(me)))
      }else if(me!==o.owner){
        // 退款流水的收款方是发单人。接单人同样要收到本单的复核结论。
        row.events=row.events.filter(e=>e.from===me||e.to===me||e.type==='PUBLISH'||
          (o.helper===me&&e.type==='DISPUTE_RESOLVED'))
      }
      const peer=me===o.owner?o.helper:o.owner
      row.peerRated=party(o,me)&&!!o.ratings[peer]
      if(party(o,me)&&!(o.ratings[o.owner]&&o.ratings[o.helper])){
        row.ratings=o.ratings[me]?{[me]:o.ratings[me]}:{}
        row.events=row.events.filter(e=>e.type!=='RATED'||e.from===me)
      }
      // 14-3：再按统一盲评规则过滤一次，避免嵌套事件、文案或分享字段带出星数与评语。
      if(Credit?.visibleRatings){
        const visible=Credit.visibleRatings({...o,events:row.events},me)
        const rated=e=>e.type==='RATED'||Number.isInteger(e.payload?.stars)||'note' in (e.payload||{})
        row.ratings=visible.ratings
        // 保持原有事件顺序，只替换评价事件本身；不按事件号字符串排序（10 会排在 2 前面）。
        const visibleById=new Map(visible.events.filter(rated).map(e=>[e.id,e]))
        row.events=row.events.map(e=>rated(e)?visibleById.get(e.id)||e:e)
      }
      if(Proto&&o.stage==='open'&&(o.target===me||o.invited.includes(me))&&!o.refused.includes(me)){
        const packet=Proto.redact(Proto.messages(row)).findLast(m=>m.type==='INVITE'&&m.to===me)
        if(Proto.validInvite(packet,o,me))row.inbox11=packet
      }
      if(me!==o.owner)row.refused=row.refused.filter(id=>id===me)
      // 排序解释只给发布者。公共订单和邀请均不能携带第三方的偏好或时段。
      if(me!==o.owner)row.events=row.events.filter(e=>!['ASK','PASS','ELIGIBLE','SCREEN','ROUND','MATCH_PREVIEW'].includes(e.type))
      if(!row.options&&row.talk?.live&&row.talk.pending){
        const pos=row.events.findIndex(e=>e.id===row.talk.pending)
        if(pos>=0)row.events=row.events.filter((e,i)=>i<=pos||!['BID','DRAFT'].includes(e.type))
      }
      if(db.messages)row.events=row.events.map(e=>{
        const reply=db.messages[o.id+':'+e.id]
        return reply&&['BID','DRAFT'].includes(e.type)?{...e,agentText:reply}:e
      })
      return row
    })
    // 14-1：全员信用由服务端统一计算。伙伴只展示互助总分与档位，明细限本人。
    const {personal,scores}=Credit?.creditView?.(db.orders,me,orders)||{scores:null}
    for(const o of orders){
      const id=virtualPeer(o)
      if(id)o.virtualScore=scores?.[id]??null
    }
    const known=new Set(people.slice(0,baseCount).map(p=>p.id))
    for(const o of db.orders)if(!o.seed&&!o.simHelp&&o.stage==='done'){known.add(o.owner);known.add(o.helper)}
    const all=profiles(db).map(p=>{
      const scored=known.has(p.id)&&Number.isFinite(scores?.[p.id])
      const x={...p,credit:scored?Credit.publicCredit(scores[p.id]).label:'暂无记录',helpScore:scored?scores[p.id]:null}
      if(p.id!==me){
        delete x.min;delete x.building;delete x.interest;delete x.willing;delete x.plan;delete x.busy;delete x.types11
        if(typeof slot==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(slot)&&Time){
          const query={time:slot,created:now},span=Time.slot(query)
          const taken=Time.busy(db.orders,p.id).some(b=>span.date===b.date&&b.start<span.end&&span.start<b.end)
          const ready=p.enabled&&p.today<p.maxDaily&&!privacyOf(db,p.id).blocked.includes(me)&&
            (p.plan?!Time.reason(p,query,now):span.start>=p.start*60&&span.end<=p.end*60)
          x.slotStatus=Guard.sharing(db.seats[p.id]?.privacy).free==='allow'&&!privacyOf(db,p.id).blocked.includes(me)?(taken?1:ready?0:2):3
        }
        delete x.start;delete x.end;delete x.distance;delete x.today;delete x.maxDaily
      }
      return x
    })
    const held=orders.reduce((n,o)=>n+(o.owner===me&&open(o)?o.fee:0),0)
    // 13-4：签收使用同一账本，流水只向当事人展示。
    const account=Book?Book.sums(db.ledger,me):null
    const ledger=db.ledger?db.ledger.entries.filter(e=>e.seat===me||e.other===me).slice(-200):[]
    return copy({me,practicePoints:db.seats[me].practicePoints||0,declined:db.seats[me].declined||[],privacy:{...privacyOf(db,me),share:Guard.sharing(privacyOf(db,me))},people:all,inquiries:infoInbox(db,me,now),orders,balance:db.seats[me].balance,held,account,ledger,
      creditScores:scores?{[me]:scores[me]}:{},creditMe:scores?{...personal,score:scores[me],...Credit.publicCredit(scores[me])}:null,
      simulated:Book?Book.sums(db.ledger,me,{simulated:true}):null,limits:limitsOf(db,me)})
  }
  // 13-4：供测试与复核调用的对账入口，不经过任何席位视图。开场示例单没有真实资金，不参与对账。
  function audit(db){return Book?{...Book.reconcile(db.ledger,db.orders.filter(o=>!o.seed||o.virtualFunded)),entries:db.ledger?.entries.length||0}:{ok:false,problems:['账本不可用'],entries:0}}
  function run(db,token,data){
    check(data&&typeof data==='object'&&!Array.isArray(data),'请检查广场操作')
    const now=Date.now(),me=seat(db,token,now)
    db.ledger??=Book?Book.create():{entries:[]}
    setPrivacy(db,me,data.privacy)
    if(Talk&&data.talkPolicy)db.seats[me].talkPolicy=Talk.policy(data.talkPolicy,data.voice?.i)
    if(data.plan&&Time)db.seats[me].plan=Time.normalize(data.plan)
    if(data.types11!=null&&Rank11){
      const selected=Rank11.types(data.types11)
      check(selected,'请至少选择一种有效的接单类型')
      db.seats[me].types11=selected
    }
    sweep(db,now)
    let made,queue
    if(data.op==='requestInfo')requestInfo(db,me,data,now)
    else if(data.op==='replyInfo')replyInfo(db,me,data,now)
    else if(data.op==='settings')db.seats[me].settings=settings(data)
    else if(data.op==='limits')setLimits(db,me,data)
    else if(data.op==='publish')made=publish(db,me,data,now)
    else if(data.op==='reviewQueue')queue=reviewQueue(db,me,data.reviewKey)
    else if(data.op!=='list')update(db,me,data)
    // 单人委托由服务端模拟回应。后加入的真人不接管旧单，主人仍须确认报价。
    if(!made?.again&&['publish','counter','reject'].includes(data.op)){
      const o=data.op==='publish'?made.order:db.orders.find(x=>x.id===data.id)
      if(o?.virtualOnly&&o.owner===me&&(o.stage==='open'||o.stage==='counter')){
        // 13-5：模拟报价的补差同样受本人限额约束，先按单笔上限与今日剩余额度封顶，避免建单后才被主账拒绝。
        const cap=limitsOf(db,me),spent=Math.max(0,spentToday(db,me,now)-o.fee)
        const fee=o.stage==='counter'?o.proposal.fee:Math.min(cap.order,o.fee+2,db.seats[me].balance+o.fee,cap.daily-spent)
        update(db,me,{op:'simulate',id:o.id,rev:o.rev,helper:o.invited[0],fee})
      }
    }
    const result=view(db,me,now,data.slot)
    if(data.op==='publish')result.createdId=made.order.id
    if(queue)result.queue=queue
    return result
  }
  // 12-3：checkTerms 与服务端发布、报价、改约用的是同一个函数，页面提交前可先按同一规则自检。
  function preflight(db,now=Date.now()){
    const wanted=['D00','D01','D02']
    return wanted.map(id=>{
      const seat=db.seats[id]
      if(!seat)return {id,ok:false,missing:['尚未加入']}
      const p=profile(db,ids.get(id),now),priv=privacyOf(db,id)
      const contacts=Object.values(seat.contacts).map(xs=>xs.filter(t=>now-t<RATE_WINDOW).length)
      const limits=limitsOf(db,id),test={time:'12:30',created:now,food:'牛肉面',fee:5,place:'图书馆南门',kind:'meal',auto:true}
      const checks={'邀请余量':priv.limit-Math.max(0,...contacts)>=10,'接单余量':p.maxDaily-p.today>=10,
        '积分余额':seat.balance>=70,'支出限额':limits.order>=7&&limits.daily-spentToday(db,id,now)>=70,
        '空闲时段':p.plan?!Time.reason(p,test,now):p.start<=12&&p.end>=13,
        '接单意愿':p.enabled&&p.willing!==0&&p.min<=5&&(!p.types11||p.types11==='不限类型'||p.types11.includes('带饭')),
        '黑名单':!wanted.some(k=>priv.blocked.includes(k)),'在线':p.online,'授权':priv.spend&&priv.place&&priv.meet}
      return {id,ok:Object.values(checks).every(Boolean),missing:Object.keys(checks).filter(k=>!checks[k])}
    })
  }
  return Object.freeze({journalEvents,auditProfile12:(db,id)=>profile(db,ids.get(id),Date.now()),preflight,fictional:()=>copy(virtuals),create,run,reason,canQuote,checkTerms:card,audit,expire:(db,now=Date.now())=>sweep(db,now,true)})
})


