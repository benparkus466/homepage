(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ko = document.documentElement.lang === 'ko';
  const t = (en, kr) => ko ? kr : en;
  const currencyName = new Intl.DisplayNames([ko ? 'ko' : 'en'], {type:'currency'});
  const countryName = new Intl.DisplayNames([ko ? 'ko' : 'en'], {type:'region'});
  const detail=ko?'korea':'quotes';
  const names = {
    book:'Live-Rates', swissquote:'Swissquote', kraken:'Kraken', cfets:'CFETS', awesome:'AwesomeAPI',
    'myeongdong-main':t('MoneyBox Myeongdong','머니박스 명동'),
    hongdae:t('MoneyBox Hongdae','머니박스 홍대'),
    bank:t('Woori Bank','우리은행')
  };
  const short = {...names, hongdae:t('Hongdae','홍대'), 'myeongdong-main':t('Myeongdong','명동')};
  const endpoint = ko?'/api/fx':'/api/usd';
  let relay, data, view, busy=false, failed=false, chosen=ko?'USD':'EUR', mode='all', sort='code', reverse=false;
  const now = () => Date.now()/1000;
  const clock = window.fxClock;
  const signed = (n,places=2) => (n>0?'+':n<0?'−':'') + Math.abs(n).toFixed(places);
  const pct = (n,m) => (n/m-1)*100;
  const digits = n => n<1 ? 5 : n<10 ? 4 : n<100 ? 3 : 2;
  const price = (n,d=digits(n)) => n == null ? '—' : n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const unit = row => (row.unit===100 ? '100 ' : '') + row.code;
  const ageOk = time => time > 0 && Math.abs(now()-time) <= 180;
  // A time is printed only when it differs from the one in the corner of the board.
  const older = time => time && now()-time > 600 ? clock(time) : '';
  // In a narrow place, a time of today goes without its date.
  const hour = time => { const [day,at]=clock(time).split(' '); return clock(now()).startsWith(day) ? at : day+' '+at; };
  const flap = (key,text) => '<b data-flap="'+key+'">'+text+'</b>';
  const pair = r => ko ? unit(r)+' / KRW' : 'USD / '+r.code;
  const focusCodes = ko?['USD','EUR','JPY','CNY']:['EUR','JPY','GBP','CHF'];
  // The bank's discount is a part of the distance between its posted rate and its base rate.
  const discount=()=>{ const off=$('bank-discount')?.valueAsNumber; return off>0&&off<=100?off/100:0; };
  // The relay leaves these pairs open. AwesomeAPI turns it away, so the reader's own browser asks, without cookies or a referrer.
  const WIDE=ko?[]:['KRW','CNY','TWD','THB','INR','IDR','VND','MYR','PHP','BRL','CLP','COP','ISK','RUB'];
  let wide=null, again=true;
  async function askWide() {
    try {
      const r=await fetch('https://economia.awesomeapi.com.br/json/last/'+WIDE.map(c=>'USD-'+c).join(),
        {credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(9000)});
      if(!r.ok)throw new Error(r.status);
      const quotes={};
      for(const {code,codein,...q} of Object.values(await r.json())) {
        const bid=Number(q.bid), ask=Number(q.ask), time=Number(q.timestamp);
        if(code==='USD'&&bid>0&&ask>=bid&&ask/bid<=1.01&&time>0)quotes[codein]={bid,ask,time};
      }
      if(!Object.keys(quotes).length)throw new Error('Missing prices');
      wide={quotes,failed:false};
      // After a quiet spell it hands out its last answer, hours old, and only then looks for a new one. Ask once more for that.
      if(again&&now()-Math.max(...Object.values(quotes).map(q=>q.time))>600)setTimeout(askWide,4000);
      again=false;
    } catch { wide={quotes:wide?.quotes??{},failed:true}; }
    if(data) { fill(); paint(); }
  }
  // Same rules as the relay: nothing older than four days or farther than 1% from the market, and a price of the last ten minutes is the market.
  // It starts from the relay's own answer each time, so a price that is dropped leaves nothing behind.
  function fill() {
    data=structuredClone(relay);
    if(!wide)return;
    const quotes={}, others=Object.entries(data.desks).filter(([key])=>key!=='awesome'&&key!=='book');
    for(const row of data.rows) {
      const q=WIDE.includes(row.code)&&wide.quotes[row.code], ref=row.market;
      if(!q||now()-q.time>4*86400||others.some(([,d])=>d.quotes[row.code]))continue;
      const mid=(q.bid+q.ask)/2;
      if(ref&&Math.abs(mid/ref.price-1)>.01)continue;
      quotes[row.code]={buy:q.ask,sell:q.bid,time:q.time};
      delete data.desks.book?.quotes[row.code];
      Object.assign(row,{book:q,source:'AwesomeAPI'});
      if(!ref||q.time>=Math.min(ref.time,now()-600))row.market={price:mid,time:q.time,source:'AwesomeAPI'};
    }
    data.desks.awesome={quotes,status:'snapshot'};
    data.failed=data.failed.filter(key=>key!=='awesome').concat(wide.failed?'awesome':[]);
  }
  function analyse(row) {
    const desks=[], off=discount();
    for(const [key,d] of Object.entries(data.desks)) {
      let q=d.quotes[row.code];
      if (!q) continue;
      if (key==='bank'&&off) q={...q,buy:q.base+(q.buy-q.base)*(1-off),sell:q.base-(q.base-q.sell)*(1-off)};
      const stamp=q.time??d.time;
      const eligible = ageOk(q.time??d.seen??d.time) && !data.failed.includes(key) &&
        (d.status==='open'||d.status==='posted') && q.available!==false;
      desks.push({...q,key,status:d.status,time:stamp,eligible});
    }
    const legs=desks.filter(q=>q.eligible);
    // Old prices are shown only when there is nothing newer to show.
    const shown=legs.length?[...legs]:desks;
    const best=side=>shown.reduce((v,q)=> !v || (side==='buy'?q.buy<v.buy:q.sell>v.sell) ? q : v,null);
    const book=row.book, buy=best('buy'), sell=best('sell');
    const width=book?20000*(book.ask-book.bid)/(book.ask+book.bid):null;
    let cross=null;
    const cost=$('cost').valueAsNumber;
    if(!failed && ageOk(data.checked) && cost>=0 && cost<=99) {
      for(const a of legs) for(const b of legs) {
        if(a.key===b.key) continue;
        const net=pct(b.sell,a.buy)-cost;
        if(!cross||net>cross.net) cross={from:a.key,to:b.key,net};
      }
    }
    return {...row,desks,buy,sell,cross,
      alert:!!cross&&cross.net>=.10-1e-9, mid:row.market?.price,
      width,
      // Dollar rows print the best ask and the best bid of all sources, so their spread is the distance between those two.
      // Below zero, one source buys for more than another sells: the gain that the arbitrage column counts before costs.
      // Won rows print the shops beside the market, and their spread is the market's own.
      gap:!ko&&buy&&sell?20000*(buy.buy-sell.sell)/(buy.buy+sell.sell):width};
  }

  function sellBuy(q,side,r,detail=false) {
    const key=side+':'+r.code+(detail?':'+q?.key:'');
    if(!q) return '<span>—</span>';
    const n=q[side];
    const diff=r.mid ? signed(pct(n,r.mid))+'%' : '—';
    const amount=detail && r.mid ? signed(n-r.mid,digits(r.mid))+' · ' : '';
    // The board names the source of each price, and an old price says its time instead of its distance.
    const from=detail?'':short[q.key]+' ', note=!detail&&(q.status==='snapshot'?hour(q.time):!q.eligible&&older(q.time))||amount+diff;
    return '<span>'+flap(key,price(n,digits(r.mid??n)))+'<small>'+from+note+'</small></span>';
  }

  function ticker(rows) {
    return focusCodes.map(c=>{
      const r=rows.find(x=>x.code===c);
      return '<a href="#'+detail+'/'+c+'" '+(view===detail&&chosen===c?'aria-current="true"':'')+'><span>'+
        pair(r)+'</span><b class="tiles" data-flap="top:'+c+'">'+price(r.mid)+'</b><small>'+older(r.market?.time)+'</small></a>';
    }).join('');
  }
  const columns = [
    ['code',t('Currency','통화')],['mid',t('Market','시장가')],['gap',t('Spread','시장 호가 폭')],
    ['buy',t('Ask','살 때')],['sell',t('Bid','팔 때')],['cross',t('Arbitrage','무위험차익')]
  ];
  function overview(rows) {
    const q=$('find-currency').value.trim().toLowerCase();
    const alerts=rows.filter(r=>r.alert).length;
    // Only a pair with two fresh prices can be compared. Without one, zero would be a false answer.
    const compared=rows.filter(r=>r.cross).length;
    $('alert-filter').textContent=t('Arbitrage ','무위험차익 ')+(compared?alerts+'/'+compared:t('n/a','비교 불가'));
    $('alert-filter').classList.toggle('has-alerts',!!alerts);
    const list=rows.filter(r=>{
      const terms=[r.code,currencyName.of(r.code),...r.countries,...r.countries.map(c=>countryName.of(c))];
      return (mode==='all'||(mode==='alert'?r.alert:r.oecd)) && terms.join(' ').toLowerCase().includes(q);
    });
    if(sort!=='code'||reverse) {
      const get=r=>sort==='cross'?r.cross?.net:['sell','buy'].includes(sort)?
        (r[sort]&&r.mid?pct(r[sort][sort],r.mid):null):r[sort];
      list.sort((a,b)=>{
        const x=get(a),y=get(b);
        if(x==null||y==null) return (x==null)-(y==null);
        const order=typeof x==='string'?x.localeCompare(y):x-y;
        return (reverse?-1:1)*order;
      });
    } else list.sort((a,b)=>Number(b.alert)-Number(a.alert));
    let html='<div class="world-grid market-head">'+columns.map(([key,name])=>'<button type="button" data-sort="'+key+'">'+
      name+(sort===key&&key!=='code'?(reverse?' ↓':' ↑'):'')+'</button>').join('')+'</div>';
    if(!list.length) html+='<p class="board-empty">'+(mode==='alert'?!compared?t('No pair has two fresh prices to compare.','비교할 수 있는 가격이 두 곳 이상 없습니다.'):t('No arbitrage right now.','지금은 무위험차익이 없습니다.'):t('No matching currencies.','검색 결과가 없습니다.'))+'</p>';
    for(const r of list) {
      const cross=r.cross;
      html+='<a class="world-grid market-row'+(r.alert?' signal':'')+'" href="#'+detail+'/'+r.code+'">'+
        '<span><b>'+(ko?unit(r):'USD/'+r.code)+'</b><small>'+currencyName.of(r.code)+'</small></span>'+
        '<span>'+flap('mid:'+r.code,price(r.mid))+'<small>'+older(r.market?.time)+'</small></span>'+
        '<span><b>'+(r.gap==null?'—':price(r.gap,1).replace('-','−')+' bp')+'</b><small></small></span>'+
        sellBuy(r.buy,'buy',r)+sellBuy(r.sell,'sell',r)+
        '<span class="net"><b>'+(cross?(r.alert?'▲ ':'')+signed(cross.net)+'%':'—')+'</b><small>'+
        (cross?short[cross.from]+' → '+short[cross.to]:'')+'</small></span></a>';
    }
    $('quotes').innerHTML=html;
    window.fxFlap($('quotes'));
  }

  function quoteDetail(r) {
    const amount=$('cash-amount').valueAsNumber;
    const total=n=>amount>0&&amount<=1e9?(ko?'₩':'')+price(n*amount/r.unit,ko?0:2):'—';
    const header='<div class="cash-grid market-head"><span>'+t('Source','환전처')+'</span><span>'+t('Ask','살 때')+
      '</span><span>'+t('Bid','팔 때')+'</span><span>'+t('Buy USD','살 때 총액')+'</span><span>'+t('Sell USD','팔 때 총액')+'</span></div>';
    let html='<div class="market-focus"><div><h2>'+pair(r)+'</h2><small>'+older(r.market?.time)+
      '</small></div><strong class="tiles" data-flap="focus:'+r.code+'">'+price(r.mid)+'</strong></div>';
    if(r.book) html+='<div class="book-line"><span>'+(r.source||'Live-Rates')+' '+(older(r.book.time)&&older(r.book.time)+' ')+t('bid / ask','매수 / 매도')+' <b>'+
      price(r.book.bid,digits(r.book.bid)+1)+' / '+price(r.book.ask,digits(r.book.bid)+1)+'</b></span><span>'+
      price(r.width,1)+' bp</span></div>';
    html+=header;
    for(const d of r.desks) {
      html+='<div class="cash-grid cash-row"><span><strong>'+names[d.key]+'</strong><small>'+(d.day?d.day.slice(5).replace('-','.'):d.status==='snapshot'?clock(d.time):older(d.time))+'</small></span>'+
        sellBuy(d,'buy',r,true)+sellBuy(d,'sell',r,true)+
        '<span><small>'+t('Buy USD','살 때 총액')+'</small>'+total(d.buy)+'</span><span><small>'+t('Sell USD','팔 때 총액')+'</small>'+total(d.sell)+'</span></div>';
    }
    if(!r.desks.length) html+='<p>'+t('No quote','고시가 없음')+'</p>';
    if(r.cross) html+='<p class="route'+(r.alert?' signal':'')+'">'+(r.alert?'▲ ':'')+names[r.cross.from]+' → '+names[r.cross.to]+
      ' '+signed(r.cross.net)+'%</p>';
    $('quotes').innerHTML=html;
    window.fxFlap($('quotes'));
  }
  function paint() {
    if(!data||view==='history')return;
    if(view==='stocks') { document.dispatchEvent(new CustomEvent('fx-stocks',{detail:data})); return; }
    const rows=data.rows.map(analyse);
    const row=rows.find(r=>r.code===chosen)||rows[0];
    chosen=row.code;
    const transfers=view==='transfers';
    for(const id of ['market-tools','ticker','quotes']) $(id).hidden=transfers;
    $('transfer-view').hidden=!transfers;
    document.dispatchEvent(new CustomEvent('fx-data',{detail:{data,view}}));
    if(!transfers) { $('ticker').innerHTML=ticker(rows); window.fxFlap($('ticker')); }
    $('world-tools').hidden=view!=='overview';
    $('korea-tools').hidden=view!==detail;
    $('choose-currency').value=chosen;
    // In dollars, a source that only fills gaps is missed only where its pairs are. Live-Rates stands by for the last few of them.
    const gap=!ko&&{book:view===detail&&!row.desks.length,cfets:view==='overview'||view===detail&&chosen==='CNY',
      awesome:view==='overview'||view===detail&&WIDE.includes(chosen)};
    const warnings=data.failed.filter(key=>gap&&key in gap?gap[key]:view==='overview'||key in names||
      (transfers?key==='USD':key==='book'||key===chosen||(key.startsWith('batch')&&!['USD','EUR','JPY','GBP','CNY'].includes(chosen))));
    const providers=[...new Set(warnings.map(k=>names[k]||(k==='book'?'Live-Rates':k.startsWith('batch')?'Yahoo Finance':'Wise')))];
    $('live-state').hidden=!failed&&!providers.length;
    $('live-state').textContent=failed?t('Refresh failed. Showing the last available prices.','갱신 실패로 이전 조회 가격을 표시합니다.'):
      providers.join(' · ')+t(' · delayed',' · 지연');
    if(transfers)return;
    if(view==='overview')overview(rows);
    else quoteDetail(row);
  }

  function stampUpdated() {
    $('updated').dataset.flap='updated';
    $('updated').textContent=data?clock(data.checked):t('Offline','연결 안 됨');
    window.fxFlap($('updated'));
  }

  let refreshTimer;
  async function refresh() {
    if(busy||view==='history'||document.hidden)return;
    clearTimeout(refreshTimer);
    busy=true;
    $('refresh').disabled=true;
    if(WIDE.length)askWide();
    try {
      const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(26000)});
      if(!response.ok)throw new Error(response.status);
      const fresh=await response.json();
      if(!fresh.rows?.some(r=>r.market))throw new Error('Missing prices');
      relay=fresh;
      fill();
      failed=false;
      if(!$('choose-currency').options.length) {
        for(const r of data.rows) $('choose-currency').add(new Option(unit(r),r.code));
      }
    } catch(e) {
      failed=true;
      $('live-state').hidden=false;
      $('live-state').textContent=t('Prices unavailable.','조회 실패');
    } finally {
      busy=false;
      // Wait a full minute after the response so a slow first load cannot reuse the previous cache.
      refreshTimer=setTimeout(refresh,60000);
      $('refresh').disabled=false;
      stampUpdated();
      paint();
    }
  }

  function navigate() {
    const [page,code]=location.hash.slice(1).split('/');
    view=['overview',detail,'transfers','history','stocks'].includes(page)?page:
      ['korea','quotes'].includes(page)?detail:ko?detail:'overview';
    if(view===detail&&/^[A-Z]{3}$/.test(code))chosen=code;
    for(const link of document.querySelectorAll('.market-nav a')) {
      if(link.hash==='#'+view)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
    const history=view==='history';
    $('bank-history').hidden=$('history-notes').hidden=!history;
    $('stocks-view').hidden=view!=='stocks';
    $('live-board').hidden=history||view==='stocks';
    document.querySelector('.board-sync').hidden=history;
    $('market-notes').hidden=history||view==='transfers'||view==='stocks';
    $('transfer-notes').hidden=view!=='transfers';
    if(history) { document.dispatchEvent(new Event('fx-history')); return; }
    paint();
    if(!data||now()-data.checked>55)refresh();
    else if(!busy) {
      clearTimeout(refreshTimer);
      refreshTimer=setTimeout(refresh, Math.max(1000,(61-(now()-data.checked))*1000));
    }
  }
  document.addEventListener('fx-zone',()=>{
    if(data) stampUpdated();
    paint();
  });
  $('refresh').onclick=refresh;
  $('choose-currency').onchange=e=>location.hash=detail+'/'+e.target.value;
  for(const id of ['cost','bank-discount','find-currency','cash-amount'])$(id)?.addEventListener('input',paint);
  $('region').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    mode=b.dataset.mode;
    for(const btn of $('region').children)btn.setAttribute('aria-pressed',String(btn===b));
    paint();
  });
  $('quotes').addEventListener('click',e=>{
    const button=e.target.closest('button[data-sort]');
    if(button) {
      const key=button.dataset.sort;
      reverse=key===sort?!reverse:key!=='code';
      sort=key;
      paint();
      $('quotes').querySelector('[data-sort="'+key+'"]').focus({preventScroll:true});
    }
  });
  addEventListener('hashchange',()=>{
    navigate();
    if(document.querySelector('.market-nav').getBoundingClientRect().top<80)
      document.querySelector('.market-nav').scrollIntoView({block:'start'});
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)navigate();
  });
  setInterval(()=>{if(!document.hidden&&view!=='history'&&data&&$('quotes').querySelector('.signal'))paint();},5000);
  navigate();
})();
