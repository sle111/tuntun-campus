(function () {
  function $(id) {
    return document.getElementById(id);
  }

  function ensureModal() {
    var m = $('modal');
    if (m) return m;

    m = document.createElement('dialog');
    m.id = 'modal';
    (document.body || document.documentElement).appendChild(m);
    return m;
  }

function flowView(){
  return `<style>
#modal.f13m{box-sizing:border-box;width:min(98vw,580px);width:min(98vw,580px,max(365px,calc(64dvh - 40px)));max-width:98vw;max-height:96vh;max-height:96dvh;margin:auto;padding:0;border:0;border-radius:12px;background:#fbf8f1;color:#206b57;font-family:N,sans-serif;overflow-x:hidden;overflow-y:auto}
#modal.f13m::backdrop{background:#173c3266}
#modal.f13m .f13bar{position:sticky;top:0;z-index:2;display:flex;gap:3px;box-sizing:border-box;width:100%;padding:8px;background:#fffcf6;border-bottom:1px solid #206b5730}
#modal.f13m .f13b{appearance:none;-webkit-appearance:none;flex:1 1 0;min-width:0;margin:0;padding:10px 2px;border:0;border-radius:12px;background:transparent;color:#464437;font:500 14px/1.4 N,sans-serif;text-align:center;white-space:nowrap;cursor:pointer}
#modal.f13m .f13b[aria-pressed="true"]{background:#206b57;color:#fff}
#modal.f13m .f13b[data-f13x]{margin-left:6px;background:#f3eddf;color:#655944}
#modal.f13m .f13b[data-flow="timeout"][aria-pressed=true]{background:#934a24}
#modal.f13m .f13b[data-flow="dispute"][aria-pressed=true]{background:#634f8e}
#modal.f13m .f13art{width:100%;min-width:0;line-height:0}
#modal.f13m .f13art>svg{display:block;width:100%!important;max-width:100%;height:auto!important;margin:0}
</style><div class="f13bar" role="group" aria-label="路径切换"><button type="button" class="f13b" data-flow="" aria-pressed="true">全部</button><button type="button" class="f13b" data-flow="pay" aria-pressed="false">放款</button><button type="button" class="f13b" data-flow="timeout" aria-pressed="false">超时</button><button type="button" class="f13b" data-flow="dispute" aria-pressed="false">争议</button><button type="button" class="f13b" data-f13x>关闭</button></div><div class="f13art"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1096" width="720" height="1096" role="img" aria-labelledby="flow13title flow13desc" style="display:block;width:100%;height:auto">
<title id="flow13title">互助单担保结算状态流转图</title>
<desc id="flow13desc">校验单笔、每日限额和可用余额。未通过不冻结。通过后冻结跑腿费，超时无人接单原路退回。接单后确认收到则放款，有争议则保持冻结，由人工复核决定退回或放款。</desc>
<rect width="720" height="1096" fill="#FFFCF6"/>
<g font-family="N, Noto Sans SC, sans-serif" text-anchor="middle" font-size="24" fill="#253831">
<g transform="translate(32 24)">
<rect width="59" height="59" rx="18" fill="#166448"/>
<path d="M29.5 10 46 16V28Q46 41 29.5 49Q13 41 13 28V16Z" fill="none" stroke="#FFF9DF" stroke-width="3.4" stroke-linejoin="round"/>
<path d="m22 28 5 5 10-11" fill="none" stroke="#F9CF78" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>
</g>
<text x="108" y="66" text-anchor="start" font-size="35" font-weight="700" fill="#184B3D">互助单担保结算</text>
<rect x="538" y="32" width="150" height="44" rx="22" fill="#F3EDDF"/>
<text x="613" y="62" font-size="22" fill="#655944" font-weight="500">虚拟积分</text>
<path d="M32 106H688" stroke="#E5DDCF" stroke-width="2"/>
<g stroke="#386555" fill="none" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">
<path d="M240 197V234m-8-9 8 9 8-9"/>
<path d="M240 370V428m-8-9 8 9 8-9"/>
<path d="M448 302H536m-9-8 9 8-9 8" stroke="#8A8377"/>
</g>
<rect x="90" y="135" width="300" height="62" rx="31" fill="#E6F1E8" stroke="#70A78B" stroke-width="2"/>
<text x="240" y="176" font-size="28" font-weight="700" fill="#195642">发起互助单</text>
<path d="M34 302 240 236 446 302 240 368Z" stroke-linejoin="round" stroke-width="3" stroke="#58816E" fill="#FFF"/>
<text x="240" y="295" font-weight="700" font-size="25">额度与余额</text>
<text x="240" y="326" font-size="24">校验通过？</text>
<text x="490" y="284" fill="#766D5E" font-size="22">否</text>
<text x="268" y="408" fill="#28624D" font-size="22">是</text>
<rect x="544" y="258" width="154" height="88" rx="20" fill="#F3EFE7" stroke="#D3C9B9" stroke-width="2"/>
<text x="621" y="295" font-size="25" font-weight="700" fill="#5B5347">下单失败</text>
<text x="621" y="326" font-size="22" fill="#706756">不冻结</text>
<rect x="44" y="435" width="392" height="108" rx="26" fill="#1B674E"/>
<g transform="translate(81 459)" stroke="#FAE8AF" stroke-width="4.5" fill="none" stroke-linejoin="round" stroke-linecap="round">
<path d="M10 24V15a14 14 0 1 1 28 0v9"/>
<rect x="1" y="24" width="46" height="34" rx="8"/><path d="M24 38v7"/>
</g>
<text x="265" y="480" font-weight="700" font-size="30" fill="#FFFFFF">待接单</text>
<text x="265" y="519" fill="#E7F6E9" font-size="24">跑腿费已冻结</text>
<g data-route="timeout">
<path d="M436 489H607Q622 489 622 504V944m-9-10 9 10 9-10" fill="none" stroke="#AD592C" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="546" y="571" width="152" height="126" rx="22" fill="#FFF0DD" stroke="#E8BD95" stroke-width="2"/>
<g stroke="#A35223" stroke-width="3" stroke-linecap="round" fill="none"><circle cx="622" cy="601" r="15"/><path d="M622 592v10l7 4"/></g>
<text x="622" y="648" font-size="25" fill="#88451F" font-weight="700">超时</text>
<text x="622" y="679" font-size="25" fill="#88451F" font-weight="700">无人接单</text>
</g>
<g data-route="pay dispute">
<path d="M240 543V614m-8-9 8 9 8-9" fill="none" stroke="#386555" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<text x="261" y="586" fill="#355C4F" text-anchor="start" font-size="23">阿柚接单</text>
<rect x="44" y="620" width="392" height="82" rx="22" fill="#E8F2EA" stroke="#75A389" stroke-width="2"/>
<text x="240" y="671" font-size="29" font-weight="700" fill="#22563F">互助进行中</text>
</g>
<g data-route="pay">
<path d="M105 702V944m-9-10 9 10 9-10" fill="none" stroke="#197253" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<rect x="18" y="781" width="174" height="86" rx="18" fill="#E7F3E9"/>
<text x="105" y="816" fill="#16573F" font-size="24" font-weight="700">小禾</text>
<text x="105" y="849" fill="#16573F" font-size="24" font-weight="700">确认收到</text>
</g>
<g data-route="dispute">
<path d="M366 702V768m-8-9 8 9 8-9" fill="none" stroke="#6B5797" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
<text x="388" y="742" text-anchor="start" fill="#634F8E" font-size="23">提出争议</text>
<rect x="210" y="774" width="312" height="100" rx="23" fill="#F2EEF9" stroke="#A897C7" stroke-width="2"/>
<text x="366" y="815" font-size="28" font-weight="700" fill="#594282">人工复核</text>
<text x="366" y="851" font-size="23" fill="#66518E">复核期间保持冻结</text>
<path d="M260 874V944m-8-9 8 9 8-9M472 874V944m-8-9 8 9 8-9" fill="none" stroke="#6B5797" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<text x="238" y="918" text-anchor="end" font-size="23" fill="#634F8E">裁定放款</text>
<text x="493" y="918" text-anchor="start" font-size="23" fill="#634F8E">裁定退回</text>
</g>
<g data-route="pay dispute">
<rect x="22" y="950" width="320" height="116" rx="28" fill="#146549"/>
<path d="m83 989 9 9 17-19" stroke="#C1E6D2" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5"/>
<text x="202" y="1001" font-weight="700" fill="#FFFFFF" font-size="30">已放款</text>
<text x="182" y="1041" fill="#F1FAF2" font-size="25">阿柚收到跑腿费</text>
</g>
<g data-route="timeout dispute">
<rect x="378" y="950" width="320" height="116" rx="28" fill="#934A24"/>
<path d="M445 978l-10 10 10 10m-8-10h16q12 0 12 13" stroke="#FFE0AE" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"/>
<text x="558" y="1001" font-weight="700" fill="#FFFFFF" font-size="30">已退回</text>
<text x="538" y="1041" fill="#FFF5E6" font-size="25">小禾收回跑腿费</text>
</g>
</g>
</svg></div>`;
}

function flow(branch){
  const m=$('modal'),oldLabel=m.getAttribute('aria-label');
  branch=['pay','timeout','dispute'].includes(branch)?branch:'';
  const cleanup=()=>{
    m.classList.remove('f13m');
    m.innerHTML='';
    if(oldLabel===null)m.removeAttribute('aria-label');
    else m.setAttribute('aria-label',oldLabel);
  };
  m.classList.add('f13m');
  m.innerHTML=flowView();
  m.setAttribute('aria-label','状态流转图');
  m.addEventListener('close',cleanup,{once:true});
  const bs=[...m.querySelectorAll('[data-flow]')];
  const gs=[...m.querySelectorAll('g[data-route]')];
  const paint=()=>{
    bs.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.flow===branch)));
    gs.forEach(g=>g.style.opacity=branch&&!g.dataset.route.split(/\s+/).includes(branch)?'.23':'1');
  };
  bs.forEach(b=>b.addEventListener('click',()=>{branch=b.dataset.flow;paint();}));
  m.querySelector('[data-f13x]').addEventListener('click',()=>m.close());
  paint();
  m.showModal();
}


  var originalFlow = flow;

  window.flow = function () {
    ensureModal();
    return originalFlow.apply(this, arguments);
  };

  function closeFlowModal() {
    var m = $('modal');
    if (!m || !m.classList.contains('f13m') || !m.open) return;

    if (typeof m.close === 'function') m.close();
    else m.removeAttribute('open');
  }

  window.addEventListener('hashchange', closeFlowModal);
  window.addEventListener('popstate', closeFlowModal);
})();
