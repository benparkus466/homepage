/* Send a fixed amount through two exchanges and see what arrives, beside the bank, cash and the market rate. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ko = document.documentElement.lang === 'ko';
  const t = (en,kr) => ko ? kr : en;
  const assets=['USDT','USDC','ETH','BTC'];
  // home → away is the first direction. Each side is [currency, exchange, key in the order books, decimals].
  const HOME=ko?['KRW','Upbit','krw',0]:['USD','Kraken','usd',2];
  const AWAY=ko?['USD','Kraken','usd',2]:['EUR','Coinbase','eur',2];
  const START=ko?{out:'1,000,000',back:'1,000'}:{out:'1,000',back:'1,000'};
  // Taker fees of the entry tier, in per cent. Kraken charges pairs with a stablecoin less.
  const TAKER={Upbit:'0.05',Kraken:'0.80',Coinbase:'0.60'}, KRAKEN_STABLE='0.20';
  // Kraken's withdrawal fees on Ethereum and Bitcoin, in coins (its table of 2 December 2026).
  const KRAKEN_OUT={USDT:'0.444',USDC:'0.4494',ETH:'0.00015',BTC:'0.000015'};
  const endpoint=ko?'/api/transfers':'/api/usd-transfers';
  let market, books, busy=false, timer, visible=false, error=false, better=true;
  const num=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
  const sign=(v,d=2)=>Number.isFinite(v)?(v>0?'+':v<0?'−':'')+num(Math.abs(v),d):'—';
  const field=(name,label,initial='',max=1e8)=>'<label>'+label+
    '<input id="tx-'+name+'" type="number" inputmode="decimal" min="0" step="any" max="'+max+
    '" placeholder="—" value="'+initial+'"></label>';
  const panel=$('transfer-view');
  const other=HOME[1]==='Kraken'?AWAY[1]:HOME[1];
  panel.innerHTML='<div class="tx-toolbar"><label class="tx-send"><span id="tx-unit"></span>'+
    '<input type="text" inputmode="decimal" id="tx-budget" maxlength="17" value="'+START.out+'"></label>'+
    '<div class="fx-tabs" role="group" aria-label="'+t('Direction','송금 방향')+'">'+
    '<button type="button" id="tx-out" aria-pressed="true">'+HOME[0]+' → '+AWAY[0]+'</button>'+
    '<button type="button" id="tx-in" aria-pressed="false">'+AWAY[0]+' → '+HOME[0]+'</button></div></div>'+
    '<div id="tx-comparison"></div>'+
    '<details id="tx-settings"><summary>'+t('Fees','수수료')+'</summary>'+
    '<div class="tx-fields">'+field('other',other+' %',TAKER[other],99)+field('spot','Kraken BTC · ETH %',TAKER.Kraken,99)+
    field('stable','Kraken USDT · USDC %',KRAKEN_STABLE,99)+'</div>'+
    '<div class="tx-fields tx-assets">'+assets.map(a=>field(a,t('Withdraw ','출금 ')+a)).join('')+'</div>'+
    '<div class="tx-fields">'+(ko?field('bank','<span id="tx-bank-label"></span>'):'')+field('payout','<span id="tx-payout-label"></span>')+'</div></details>';
  const value=id=>{
    const el=$('tx-'+id);
    return !el?0:el.validity.valid?Number(el.value):NaN;
  };
  const outward=()=>$('tx-out').getAttribute('aria-pressed')==='true';
  const budget=()=>{
    const raw=$('tx-budget').value.trim();
    return /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(raw)?Number(raw.replaceAll(',','')):NaN;
  };
  // For a purchase, spend quoted currency. For a sale, consume base units.
  function fill(levels,input,buy) {
    if(!(input>0))return null;
    let amount=0,left=input;
    for(const [price,size] of levels){
      const take=Math.min(left,buy?price*size:size);
      amount+=buy?take/price:take*price;
      left-=take;
      if(left<=input*1e-12)return amount;
    }
    return null;
  }
  const taker=(exchange,symbol)=>(exchange!=='Kraken'?value('other'):value(symbol.startsWith('USD')?'stable':'spot'))/100;

  // The other direction is worked out with its own default fees, for the summary line.
  const withdrawal=(symbol,out)=>out===outward()?$('tx-'+symbol).value:(out?HOME:AWAY)[1]==='Kraken'?KRAKEN_OUT[symbol]:'';
  const payout=out=>out===outward()?value('payout'):ko&&!out?1000:0;

  function simulate(symbol,size,out){
    const [from,to]=out?[HOME,AWAY]:[AWAY,HOME];
    const pair=books?.books[symbol];
    const missing=msg=>({name:symbol,kind:msg,crypto:true});
    if(!books&&!error)return missing(t('Checking…','조회 중…'));
    if(!pair||error)return missing(t('No quote','호가 없음'));
    const source=pair[from[2]], dest=pair[to[2]];
    const stamp=Math.min(source.time,dest.time);
    if(Math.abs(Date.now()/1000-stamp)>100||Math.abs(source.time-dest.time)>30)
      return missing(t('Stale quote','호가 지연'));
    const acquired=fill(source.asks,size/(1+taker(from[1],symbol)),true);
    if(!acquired)return missing(t('Too large for the order book','호가 잔량 부족'));
    const coins=acquired-(out===outward()?value(symbol):Number(withdrawal(symbol,out)));
    const gross=coins>0?fill(dest.bids,coins,false):0;
    if(gross===null)return missing(t('Too large for the order book','호가 잔량 부족'));
    const received=gross*(1-taker(to[1],symbol))-payout(out);
    if(!(received>0))return missing(t('Below the fees','수수료 미달'));
    const priced=withdrawal(symbol,out)!=='';
    return {name:symbol,received,crypto:true,priced,
      kind:from[1]+' → '+to[1]+(priced?'':t(' · before withdrawal fee',' · 출금 수수료 전'))};
  }

  function paint(quiet){
    if(!market)return;
    const out=outward(), [from,to]=out?[HOME,AWAY]:[AWAY,HOME];
    const size=budget();
    const mid=market.rows.find(r=>r.code===(ko?'USD':'EUR'))?.market?.price;
    const turn=(amount,rate,out)=>amount>0&&rate>0?((ko===out)?amount/rate:amount*rate):null;
    const convert=(amount,rate)=>turn(amount,rate,out);
    const fair=convert(size,mid);
    const rate=v=>v>0?((ko===out)?size/v:v/size):NaN;
    const gain=v=>v>0&&fair?100*(v/fair-1):NaN;
    const valid=size>0&&size<=1e12&&panel.querySelectorAll('input:invalid').length===0;
    const crypto=assets.map(a=>valid?simulate(a,size,out):{name:a,crypto:true});
    $('tx-unit').textContent=t('Send ','보낼 금액 ')+from[0];
    if(ko)$('tx-bank-label').textContent='은행 송금 '+from[0];
    $('tx-payout-label').textContent=to[1]+t(' cash-out ',' 현금 출금 ')+to[0];
    const signal=r=>r.crypto&&r.priced&&gain(r.received)>=.10-1e-9;
    $('transfer-line').hidden=visible;
    if(!visible){
      const ways=[true,false].map(way=>{
        const start=way===out&&valid?size:Number((way?START.out:START.back).replaceAll(',','')), par=turn(start,mid,way);
        const list=assets.map(a=>{ const r=simulate(a,start,way); return {...r,gain:r.received&&par?100*(r.received/par-1):NaN}; });
        return {way,start,list,best:Math.max(-1e9,...list.map(r=>r.gain).filter(Number.isFinite))};
      });
      const show=ways[1].best>ways[0].best?ways[1]:ways[0], [a,b]=show.way?[HOME,AWAY]:[AWAY,HOME];
      better=show.way;
      $('transfer-line').innerHTML='<strong>'+t('Crypto transfer','가상화폐 송금')+' →<small>'+num(show.start,0)+' '+a[0]+' → '+b[0]+'</small></strong>'+
        show.list.map(r=>{
          const hit=r.priced&&r.gain>=.10-1e-9;
          return '<span'+(hit?' class="signal"':'')+'>'+r.name+' <b data-flap="line:'+show.way+r.name+'">'+(Number.isFinite(r.gain)?sign(r.gain)+'%':'—')+'</b></span>';
        }).join('');
      window.fxFlap($('transfer-line'),quiet);
      return;
    }
    if(!valid) {
      $('tx-comparison').textContent=t('Check the amount and fees.','금액과 수수료를 확인하세요.');
      return;
    }
    const rows=[...crypto];
    if(ko) {
      const bank=market.desks.bank?.quotes.USD;
      rows.push({name:'우리은행',kind:'송금',received:convert(size-value('bank'),out?bank?.send:bank?.receive)});
      for(const [key,name] of [['myeongdong-main','머니박스 명동'],['hongdae','머니박스 홍대'],['bank','우리은행']]) {
        const q=market.desks[key]?.quotes.USD;
        if(q)rows.push({name,kind:'현찰',received:convert(size,out?q.buy:q.sell)});
      }
    }
    rows.sort((a,b)=>(b.received||0)-(a.received||0));
    const labels=[t('Route','방식'),t('USD / EUR','USD / KRW'),t('You receive','수령액'),t('vs market','시장가 대비')];
    const line=(r,i)=>'<div class="tx-row'+(r.fair?' tx-base':'')+(signal(r)?' signal':'')+'"><span><b>'+r.name+'</b><small>'+(r.kind??'')+'</small></span>'+
      '<span><small>'+labels[1]+'</small>'+num(rate(r.received),ko?2:4)+'</span>'+
      '<span><small>'+labels[2]+'</small><b data-flap="tx:'+from[0]+':'+r.name+(r.kind==='현찰'?':cash':'')+'">'+num(r.received,to[3])+'</b> '+to[0]+'</span>'+
      '<span class="net"><small>'+labels[3]+'</small><b>'+(r.fair?'0.00%':(signal(r)?'▲ ':'')+(r.received?sign(gain(r.received))+'%':'—'))+'</b></span></div>';
    $('tx-comparison').innerHTML='<div class="tx-head tx-row">'+labels.map(v=>'<span>'+v+'</span>').join('')+'</div>'+
      line({name:t('Market rate','시장가'),fair:true,received:fair})+rows.map(line).join('');
    window.fxFlap($('tx-comparison'),quiet);
  }
  async function fetchOrders(){
    if(busy||document.hidden||!$('live-board').offsetParent)return;
    clearTimeout(timer);
    busy=true;
    try {
      const r=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(18000)});
      if(!r.ok)throw new Error(r.status);
      books=await r.json();
      error=!Object.keys(books.books).length;
    } catch(e) {error=true;}
    finally {
      busy=false;
      paint();
      timer=setTimeout(fetchOrders,30000);
    }
  }
  // The default fees belong to the exchange the coins leave.
  function defaults(out){
    const kraken=(out?HOME:AWAY)[1]==='Kraken';
    for(const a of assets)$('tx-'+a).value=kraken?KRAKEN_OUT[a]:'';
    $('tx-payout').value=ko&&!out?'1000':'';
    if(ko)$('tx-bank').value='';
  }
  function changeDirection(out){
    if(out===outward())return;
    $('tx-out').setAttribute('aria-pressed',String(out));
    $('tx-in').setAttribute('aria-pressed',String(!out));
    $('tx-budget').value=out?START.out:START.back;
    defaults(out);
    paint();
  }
  defaults(true);
  $('tx-out').onclick=()=>changeDirection(true);
  $('tx-in').onclick=()=>changeDirection(false);
  $('transfer-line').addEventListener('click',()=>changeDirection(better));
  $('tx-budget').onfocus=e=>{e.target.value=e.target.value.replaceAll(',','');e.target.select();};
  $('tx-budget').onblur=e=>{if(budget()>0)e.target.value=budget().toLocaleString('en-US',{maximumFractionDigits:2});};
  panel.addEventListener('input',()=>paint(true));
  $('refresh').addEventListener('click',fetchOrders);
  document.addEventListener('fx-data',e=>{
    market=e.detail.data;
    visible=e.detail.view==='transfers';
    paint();
    if(!books||Date.now()/1000-books.checked>=30)fetchOrders();
  });
})();
