/* A foreign-stock position: several purchases, each at its own exchange rate, against one sale.
   Everything is worked out in the reader's own currency (KRW on the Korean page, USD on the English page). */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ko = document.documentElement.lang === 'ko';
  const t = (en,kr) => ko ? kr : en;
  const HOME=ko?'KRW':'USD', KEY='parkus-fx-position-'+HOME;
  const view=$('stocks-view');
  let data=null, state=null;

  const num=(v,d)=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
  const sign=(v,d)=>Number.isFinite(v)?(v>0?'+':v<0?'−':'')+num(Math.abs(v),d):'—';
  const money=v=>Number.isFinite(v)?(v>0?'+':v<0?'−':'')+(ko?'₩':'$')+num(Math.abs(v),ko?0:2):'—';
  const digits=n=>n<1?5:n<10?4:n<100?3:2;
  const row=code=>data?.rows.find(r=>r.code===code);
  const unit=code=>row(code)?.unit||1;
  const market=code=>{ const m=row(code)?.market?.price; return m?Number(m.toFixed(digits(m))):NaN; };
  // One unit of the stock's currency in the reader's currency. KRW rates are won per unit, USD rates are units per dollar.
  const worth=(rate,code)=>ko?rate/unit(code):1/rate;
  const pair=code=>ko?(unit(code)===100?'100 ':'')+code+' / KRW':'USD / '+code;

  function example(code){
    const m=market(code), at=f=>Number((m*f).toFixed(digits(m)));
    return {code,lots:[{q:10,p:200,e:at(ko?.97:1.03)},{q:5,p:230,e:at(ko?1.04:.96)}],s:240,x:m,follow:true,fee:0};
  }
  const good=n=>Number.isFinite(n)&&n>0;
  function restore(){
    try{
      const old=JSON.parse(localStorage.getItem(KEY));
      if(row(old.code)&&Array.isArray(old.lots)&&old.lots.length&&old.lots.length<=20)return old;
    }catch{}
    return null;
  }
  function save(){ try{localStorage.setItem(KEY,JSON.stringify(state))}catch{} }

  function result(){
    const {code,s,x,fee}=state;
    const lots=state.lots.filter(l=>good(l.q)&&good(l.p)&&good(l.e));
    if(!lots.length||!good(s)||!good(x)||!(fee>=0&&fee<50))return null;
    const f=fee/100, now=worth(x,code);
    let shares=0, paid=0, cost=0;
    for(const l of lots){ shares+=l.q; paid+=l.q*l.p; cost+=l.q*l.p*worth(l.e,code); }
    const value=shares*s*now;
    const stock=(shares*s-paid)*now, fx=paid*now-cost, fees=f*(cost+value);
    const even=cost*(1+f)/(shares*s*(1-f));           // worth of one unit at which the sale only pays back the cost
    const quote=w=>ko?w*unit(code):1/w;
    return {lots,shares,paid,cost,value,stock,fx,fees,total:value-cost-fees,percent:100*(value-cost-fees)/(cost*(1+f)),
      average:quote(cost/paid),even:quote(even)};
  }

  // Purchase rates and the selling rate on one scale.
  function ruler(r){
    const rates=[...r.lots.map(l=>l.e),r.average,r.even,state.x];
    const w=Math.max(260,$('sp-ruler').clientWidth), h=126, side=8, y=66;
    let low=Math.min(...rates), high=Math.max(...rates);
    const room=(high-low||high*.02)*.12; low-=room; high+=room;
    const at=v=>side+(v-low)/(high-low)*(w-2*side), d=digits(state.x);
    const label=(v,text,ly,color)=>{
      const x=at(v), wide=text.length*8.3, ax=Math.min(w-wide/2-2,Math.max(wide/2+2,x));
      return '<text x="'+ax.toFixed(1)+'" y="'+ly+'" text-anchor="middle"'+(color?' style="fill:'+color+'"':'')+'>'+text+'</text>';
    };
    const most=Math.max(...r.lots.map(l=>l.q*l.p*worth(l.e,state.code)));
    let art='<defs><pattern id="sp-hatch" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="var(--company-color)" opacity=".5" stroke-width=".9"/></pattern></defs>';
    const a=at(r.average), b=at(state.x);
    art+='<rect x="'+Math.min(a,b).toFixed(1)+'" y="'+(y-9)+'" width="'+Math.abs(a-b).toFixed(1)+'" height="18" fill="url(#sp-hatch)"/>'+
      '<path d="M'+side+' '+y+'H'+(w-side)+'" stroke="var(--ink)" stroke-width="1.5"/>';
    for(const l of r.lots){
      const x=at(l.e), k=5+6*Math.sqrt(l.q*l.p*worth(l.e,state.code)/most);
      art+='<path d="M'+x.toFixed(1)+' '+(y-k*1.7)+'l'+(-k)+' '+k*1.7+'h'+2*k+'z" fill="var(--company-color)" opacity=".85"><title>'+num(l.q,0)+' × '+num(l.p,2)+' · '+num(l.e,d)+'</title></path>';
    }
    art+='<path d="M'+a.toFixed(1)+' '+(y-34)+'V'+(y+9)+'" stroke="var(--company-color)" stroke-width="2"/>'+
      '<path d="M'+at(r.even).toFixed(1)+' '+(y-9)+'V'+(y+40)+'" stroke="var(--muted)" stroke-width="1.5" stroke-dasharray="3 3"/>'+
      '<circle cx="'+b.toFixed(1)+'" cy="'+y+'" r="6.5" fill="var(--bg)" stroke="var(--ink)" stroke-width="2.4"/>'+
      label(r.average,t('Average bought ','평균 매수 ')+num(r.average,d),y-42,'var(--company-color)')+
      label(state.x,t('Sold ','매도 ')+num(state.x,d),y+27,'var(--ink)')+
      label(r.even,t('Break-even ','손익분기 ')+num(r.even,d),y+53);
    return '<svg viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="'+t('Exchange rates of the purchases and the sale','매수 환율과 매도 환율')+'">'+art+'</svg>';
  }

  function answer(quiet=true){
    const r=result(), d=ko?0:2;
    for(const [i,l] of state.lots.entries()){
      const gap=good(l.e)&&good(state.x)?100*(worth(state.x,state.code)/worth(l.e,state.code)-1):NaN;
      const cell=view.querySelector('[data-gap="'+i+'"]');
      if(cell){ cell.textContent=Number.isFinite(gap)?sign(gap,2)+'%':'—'; cell.classList.toggle('is-down',gap<0); }
    }
    const put=(id,text)=>{ $(id).textContent=text; };
    put('sp-total',r?money(r.total):'—');
    put('sp-percent',r?sign(r.percent,2)+'%':'—');
    put('sp-stock',r?money(r.stock):'—');
    put('sp-fx',r?money(r.fx):'—');
    put('sp-fees',r?money(-r.fees):'—');
    put('sp-average',r?num(r.average,digits(r.average)):'—');
    put('sp-even',r?num(r.even,digits(r.even)):'—');
    put('sp-paid',r?(ko?'₩':'$')+num(r.cost,d):'—');
    $('sp-ruler').innerHTML=r?ruler(r):'';
    window.fxFlap(view,quiet);
    save();
  }

  const input=(attrs,value,name)=>'<input type="number" inputmode="decimal" min="0" step="any" '+attrs+' aria-label="'+name+'" value="'+(Number.isFinite(value)?value:'')+'">';
  function draw(quiet=true){
    const c=state.code;
    view.innerHTML='<div class="sp-top"><label>'+t('Stock currency','주식 통화')+' <select id="sp-code">'+
        data.rows.map(r=>'<option'+(r.code===c?' selected':'')+'>'+r.code+'</option>').join('')+'</select></label>'+
        '<button type="button" id="sp-clear">'+t('Clear','모두 지우기')+'</button></div>'+
      '<div class="sp-grid"><div class="sp-form">'+
      '<div class="sp-row sp-head"><span>'+t('Shares','수량')+'</span><span>'+t('Bought at ','매수가 ')+c+'</span><span>'+t('Rate ','매수 환율 ')+'<small>'+pair(c)+'</small></span><span>'+t('Since','환율 변동')+'</span><span></span></div>'+
      state.lots.map((l,i)=>'<div class="sp-row" data-lot="'+i+'">'+input('data-f="q"',l.q,t('Shares','수량'))+input('data-f="p"',l.p,t('Purchase price','매수가'))+
        input('data-f="e"',l.e,t('Purchase exchange rate','매수 환율'))+'<b data-gap="'+i+'"></b>'+
        '<button type="button" data-drop="'+i+'" aria-label="'+t('Remove this purchase','이 매수 삭제')+'"'+(state.lots.length<2?' disabled':'')+'>×</button></div>').join('')+
      '<button type="button" id="sp-add">+ '+t('Add a purchase','매수 추가')+'</button>'+
      '<div class="sp-row sp-head sp-sale"><span></span><span>'+t('Sold at ','매도가 ')+c+'</span><span>'+t('Rate','매도 환율')+'</span><span></span><span></span></div>'+
      '<div class="sp-row"><strong>'+t('Sale','매도')+'</strong>'+input('id="sp-s"',state.s,t('Selling price','매도가'))+input('id="sp-x"',state.x,t('Selling exchange rate','매도 환율'))+
        '<button type="button" id="sp-now" aria-pressed="'+!!state.follow+'">'+t('Market','시장가')+'</button><span></span></div>'+
      '<label class="sp-fee">'+t('Fee each way','수수료 (매수·매도 각각)')+' '+input('id="sp-fee"',state.fee,t('Fee','수수료'))+' %</label>'+
      '</div><div class="sp-result" aria-live="polite">'+
      '<span class="fx-label">'+t('Profit in USD','원화 손익')+'</span><strong id="sp-total" data-flap="sp:total"></strong><b id="sp-percent" data-flap="sp:percent"></b>'+
      '<dl><div><dt class="high">'+t('From the stock','주가 손익')+'</dt><dd id="sp-stock"></dd></div>'+
      '<div><dt class="low">'+t('From the exchange rate','환차손익')+'</dt><dd id="sp-fx"></dd></div>'+
      '<div><dt class="base">'+t('Fees','수수료')+'</dt><dd id="sp-fees"></dd></div>'+
      '<div><dt class="none">'+t('Paid in','매수 금액')+'</dt><dd id="sp-paid"></dd></div>'+
      '<div><dt class="none">'+t('Average rate','평균 매수 환율')+'</dt><dd id="sp-average"></dd></div>'+
      '<div><dt class="none">'+t('Break-even rate','손익분기 환율')+'</dt><dd id="sp-even"></dd></div></dl></div></div>'+
      '<div id="sp-ruler"></div>';
    answer(quiet);
  }

  view.addEventListener('input',e=>{
    const el=e.target, v=el.value===''?NaN:el.valueAsNumber;
    const lot=el.closest('[data-lot]');
    if(lot&&el.dataset.f)state.lots[lot.dataset.lot][el.dataset.f]=v;
    else if(el.id==='sp-s')state.s=v;
    else if(el.id==='sp-x'){ state.x=v; state.follow=false; $('sp-now').setAttribute('aria-pressed','false'); }
    else if(el.id==='sp-fee')state.fee=v;
    else return;
    answer();
  });
  view.addEventListener('change',e=>{
    if(e.target.id!=='sp-code')return;
    state=example(e.target.value);
    draw();
    $('sp-code').focus();
  });
  view.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.drop)state.lots.splice(Number(b.dataset.drop),1);
    else if(b.id==='sp-add')state.lots.push({q:NaN,p:NaN,e:state.x});
    else if(b.id==='sp-clear'){ state.lots=[{q:NaN,p:NaN,e:NaN}]; state.s=NaN; state.fee=0; state.x=market(state.code); state.follow=true; }
    else if(b.id==='sp-now'){ state.x=market(state.code); state.follow=true; }
    else return;
    draw();
    if(b.id==='sp-add')view.querySelector('[data-lot="'+(state.lots.length-1)+'"] input').focus();
  });
  document.addEventListener('fx-stocks',e=>{
    data=e.detail;
    if(!state) state=restore()||example(ko?'USD':'EUR');
    const code=state.code;
    if(state.follow&&Number.isFinite(market(code)))state.x=market(code);
    // A refresh must not take the field out from under someone who is typing.
    if(view.contains(document.activeElement)&&$('sp-x')) {
      if(state.follow&&document.activeElement!==$('sp-x'))$('sp-x').value=state.x;
      answer(false);
    } else draw(false);
  });
  new ResizeObserver(()=>{ if(state&&data&&$('sp-ruler')){ const r=result(); $('sp-ruler').innerHTML=r?ruler(r):''; } }).observe(view);
})();
