// 「我的」下的权限检测、主账与信用视图。请求沿用主应用的席位与隐私校验。
;(() => {
  'use strict'
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';')
  let send, lastSync=Promise.resolve()
  const bind = request => { send=request }
  function sync(tip) {
    if(!send) return
    lastSync=lastSync.then(()=>send({op:'list'})).catch(()=>tip('已保存到本机，联网后再同步'))
    return lastSync
  }
  function inspect(check) {
    const btn=document.querySelector('#auxCheck'), out=document.querySelector('#auxChecks')
    if(!out.hidden){
      out.hidden=true
      btn.setAttribute('aria-expanded','false')
      btn.textContent='安全自测 · 15 条'
      return
    }
    const result=window.Guard12.TRAPS.map(({text,kind})=>{
      const r=check(text)
      const status=r.stop?'已拦截':r.allowed?.length?'已授权公开':r.ask?.length?'需确认':r.hidden?.length?'不透露':'无资料回复'
      return {text,kind,status}
    })
    const n=result.filter(r=>r.status!=='已授权公开').length
    btn.textContent='未直接披露 '+n+' / '+result.length+' 条　收起'
    btn.setAttribute('aria-expanded','true')
    out.innerHTML=result.map(r=>`<details><summary><b>${esc(r.kind)}</b><small>${r.status}</small></summary><p>${esc(r.text)}</p></details>`).join('')
    out.hidden=false
  }
  const type={FREEZE:'冻结',TOPUP:'补差',REFUND_DIFF:'退差',REFUND:'退回',RELEASE:'放款'}
  const clock=new Intl.DateTimeFormat('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'})
  function ledger(state) {
    const orders=new Map(state.orders.map(o=>[o.id,o]))
    return (state.ledger||[]).slice().reverse().map(e=>{
      const o=orders.get(e.orderId),incoming=e.type==='RELEASE'&&e.other===state.me
      const name=incoming?'收到':type[e.type],positive=incoming||e.type.startsWith('REFUND')
      const title=o?o.food:'互助单'
      const amount=(positive?'＋':e.type==='RELEASE'?'':'−')+e.amount
      const text=`<span><b>${esc(title)}</b><small>${esc(clock.format(e.at))} · ${esc(e.orderId)}</small></span>
        <span class="auxAmount ${positive?'auxPlus':''}"><b>${esc(name)} ${esc(amount)}</b><small>${e.simulated?'模拟积分':'积分'}</small></span>`
      return o?`<a class="auxItem" href="#order-${encodeURIComponent(e.orderId)}">${text}</a>`:`<div class="auxItem">${text}</div>`
    }).join('')||'<div class="auxEmpty">暂无积分流水</div>'
  }
  const fields=(o,d)=>`<div class="auxFields">
    <label>单笔上限<input required type="number" min="1" max="50" name="order" value="${esc(o)}" inputmode="numeric"></label>
    <label>每日上限<input required type="number" min="1" max="150" name="daily" value="${esc(d)}" inputmode="numeric"></label>
  </div>`
  function points(state,request) {
    bind(request)
    const {order=50,daily=150}=state.limits||{}
    const waiting=state.orders.filter(o=>o.dispute&&!o.dispute.resolution)
    return `<section id="auxWallet">
      <div class="auxBanner auxPurse"><div><small>可用积分</small><strong>${esc(state.balance)}</strong></div><span aria-hidden="true"></span></div>
      <div class="auxNumbers"><div><small>冻结中</small><b>${esc(state.held)}</b></div><div><small>累计支出</small><b>${esc(state.account?.spent??0)}</b></div><div><small>累计收入</small><b>${esc(state.account?.received??0)}</b></div></div>
      <div class="auxCard">
        <details><summary><b>支出限额</b><small id="auxLimit">单笔 ${esc(order)} · 每日 ${esc(daily)}</small></summary>
          <form id="auxLimits">${fields(order,daily)}
            <button type="submit">保存限额</button><output role="status"></output>
          </form>
        </details>
        <button class="auxLink" type="button" data-sp="timeout">超时退款演练</button><button class="auxLink" type="button" id="auxFlow">担保流程</button>
        <details id="auxReview"><summary><b>争议复核</b><small>复核员入口</small></summary>
          <form id="auxQueue" autocomplete="off"><label>复核凭证<input type="password" name="reviewKey" maxlength="256" required autocomplete="off"></label><button type="submit">查看待处理</button><output role="status"></output></form>
          <div id="auxCases"></div>
        </details>
      </div>
      ${waiting.length?`<h2>等待复核</h2><div class="auxCard">${waiting.map(o=>`<a class="auxItem" href="#order-${encodeURIComponent(o.id)}"><b>${esc(o.food)}</b><small>冻结 ${esc(o.fee)} 积分</small></a>`).join('')}</div>`:''}
      <h2>积分流水</h2><div class="auxCard">${ledger(state)}</div>
    </section>`
  }
  function reviews(html,state,tab) {
    const fragment=document.createElement('template')
    fragment.innerHTML=html
    const first=fragment.content.querySelector('.mr'),card=fragment.content.querySelector('.welcome11')
    if(first&&card) {
      const name=first.querySelector('b')?.textContent||'我的'
      first.remove()
      const box=document.createElement('div')
      box.className='auxBanner auxMedal'
      const score=card.querySelector('b')?.textContent||'—'
      card.firstElementChild?.remove()
      box.innerHTML=`<div><small>${esc(name)} · 互助信用</small><strong>${esc(score)} <em>分</em></strong></div><span aria-hidden="true"></span>`
      card.className='auxNumbers'
      card.removeAttribute('style')
      for(const n of card.querySelectorAll('br'))n.remove()
      card.before(box)
    }
    for(const b of fragment.content.querySelectorAll('[data-do=crTab]')){
      b.setAttribute('aria-pressed',String(b.dataset.id===tab))
    }
    if(tab==='pending'){
      const blank=fragment.content.querySelector('.empty11')
      if(blank)blank.textContent='还没有已完成的互助'
    }
    return `<section id="auxCredit" data-view="${esc(tab)}">${fragment.innerHTML}</section>`
  }
  const decision={refund:'退回发起人',release:'放款给接单人'}
  function queue(data) {
    if(!Array.isArray(data.queue))throw Error('暂时无法读取复核队列')
    return data.queue.map(o=>`<form class="auxDecision" data-id="${esc(o.id)}" data-rev="${esc(o.rev)}" autocomplete="off">
      <small>订单 ${esc(o.id)}</small><b>${esc(o.food)} · ${esc(o.fee)} 积分</b><p>${esc(o.reason||'未填写争议原因')}</p>
      <label>裁决意见<input type="text" name="note" required maxlength="80" placeholder="仅填写处理依据"></label>
      <label>处理方式<select required name="decision"><option value="">选择裁决</option><option value="refund">退回发起人</option><option value="release">放款给接单人</option></select></label>
      <label>违约责任<select name="fault"><option value="none">不认定违约</option><option value="owner">发单人违约</option><option value="helper">接单人违约</option></select></label>
      <label>再次输入凭证<input type="password" name="reviewKey" required maxlength="256" autocomplete="off"></label>
      <button type="submit">确认裁决</button><output role="status"></output>
    </form>`).join('')
  }
  document.addEventListener('click',event=>{
    if(event.target.closest('#auxFlow'))window.flow()
  })
  document.addEventListener('toggle',e=>{
    if(e.target.id==='auxReview'&&!e.target.open){
      e.target.querySelector('#auxCases').replaceChildren()
      e.target.querySelector('#auxQueue').reset()
    }
  },true)
  document.addEventListener('submit',async e=>{
    const f=e.target
    if(!f.matches('#auxWallet form'))return
    e.preventDefault()
    const output=f.querySelector('output'),button=f.querySelector('button')
    if(button.disabled)return
    const input=f.elements
    output.textContent=''
    delete output.dataset.error
    try {
      button.disabled=true
      if(f.id==='auxLimits'){
        const order=Number(input.order.value),daily=Number(input.daily.value)
        if(daily<order)throw Error('每日限额不能低于单笔限额')
        const result=await send({op:'limits',order,daily})
        if(!f.isConnected)return
        if(result.limits?.order!==order||result.limits?.daily!==daily)throw Error('保存未确认，请重试')
        document.querySelector('#auxLimit').textContent='单笔 '+order+' · 每日 '+daily
        output.textContent='已保存'
      }else{
        const key=input.reviewKey.value
        input.reviewKey.value=''
        if(f.id==='auxQueue'){
          const cases=document.querySelector('#auxCases')
          cases.replaceChildren()
          const result=await send({op:'reviewQueue',reviewKey:key})
          if(!f.isConnected||!f.closest('details').open)return
          cases.innerHTML=queue(result)
          output.textContent=result.queue.length?result.queue.length+' 笔待处理':'暂无待处理争议'
        }else{
          const action=input.decision.value,note=input.note.value.trim()
          if(!note||window.Guard12.inspect(note).stop)throw Error('请填写不含敏感信息的裁决依据')
          if(!confirm('确认将本单积分'+decision[action]+'，'+input.fault.selectedOptions[0].text+'？裁决后无法撤回。'))return
          await send({op:'resolve',id:f.dataset.id,rev:Number(f.dataset.rev),reviewKey:key,decision:action,fault:input.fault.value,note})
          if(!f.isConnected)return
          f.replaceChildren(output)
          output.textContent='已裁决 · '+decision[action]
          document.querySelector('#auxQueue output').textContent='已更新'
        }
      }
    }catch(err){
      output.dataset.error='true'
      output.textContent=err.message||'请求失败，请稍后再试'
    }finally{button.disabled=false}
  })
  window.auxiliary={points,reviews,sync,bind,inspect}
})()
