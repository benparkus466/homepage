/* Daily ECB reference rates, in units per dollar. The English page only. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const box=$('bank-history');
  const CODES=['EUR','JPY','GBP','CNY','AUD','CAD','CHF','KRW'];
  const PERIODS={'3M':94,'1M':31,'1W':7};
  const state={currency:'EUR',period:'3M'};
  const endpoint='/api/usd-history';
  let table=null, rows=[], index=0, xs=[], busy=false;

  const digits=n=>n<10?4:2;
  const num=(n,d=digits(n))=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n).toFixed(2)+'%';
  const iso=day=>day.replaceAll('-','.');
  const tabs=(id,label,keys)=>'<div id="'+id+'" class="fx-tabs" role="group" aria-label="'+label+'">'+
    keys.map(k=>'<button type="button" data-key="'+k+'" aria-pressed="'+(state[id]===k)+'">'+k+'</button>').join('')+'</div>';

  box.innerHTML='<p id="fx-loading" role="status">Loading reference rates…</p><div id="fx-content" hidden>'+
    '<div class="fx-controls">'+tabs('currency','Currency',CODES)+tabs('period','Period',Object.keys(PERIODS))+'</div>'+
    '<div class="fx-board"><div class="fx-chart"><div id="plot" role="slider" tabindex="0" aria-valuemin="0" aria-label="Day. Use the arrow keys."><svg aria-hidden="true"></svg></div></div>'+
    '<section class="fx-quote" aria-labelledby="quote-title"><div class="fx-quote-head"><h2 id="quote-title"></h2><time class="fx-label" id="day"></time></div>'+
    '<div class="fx-total"><strong id="rate"></strong> <span class="fx-label" id="percent"></span></div>'+
    '<dl><div><dt class="high">High</dt><dd id="high"></dd></div><div><dt class="base">Average</dt><dd id="mean"></dd></div><div><dt class="low">Low</dt><dd id="low"></dd></div></dl>'+
    '<div class="fx-dates"><button type="button" id="prev" aria-label="Previous day">←</button><button type="button" id="latest">Latest</button><button type="button" id="next" aria-label="Next day">→</button></div></section></div>'+
    '<section class="fx-comparison" aria-labelledby="compare-title"><div class="section-heading"><h2 id="compare-title">Dollar against</h2><span class="fx-label" id="compare-day"></span></div><div id="compare">'+
    CODES.map(c=>'<button type="button" data-key="'+c+'"><span>'+c+'</span><b></b><i aria-hidden="true"></i></button>').join('')+'</div></section></div>';
  const plot=$('plot'), chart=plot.querySelector('svg');

  function since(){
    const days=Object.keys(table).sort();
    const first=new Date(Date.parse(days.at(-1))-PERIODS[state.period]*864e5).toISOString().slice(0,10);
    return days.filter(d=>d>=first);
  }
  function select(i){
    index=Math.min(rows.length-1,Math.max(0,i));
    const r=rows[index], change=100*(r.v/rows[0].v-1);
    $('day').dateTime=r.day; $('day').textContent=iso(r.day);
    $('rate').textContent=num(r.v); $('percent').textContent=sign(change);
    $('prev').disabled=index===0; $('next').disabled=$('latest').disabled=index===rows.length-1;
    plot.setAttribute('aria-valuenow',index);
    plot.setAttribute('aria-valuetext',r.day+', '+num(r.v)+' '+state.currency+' per dollar');
    $('cursor').setAttribute('transform','translate('+xs[index]+' 0)');
    $('cursor').querySelector('[data-dot]').setAttribute('transform','translate(0 '+r.y+')');
    const x=Math.min(xs[index],plot.clientWidth-34);
    $('date-tag').setAttribute('transform','translate('+x+' '+(plot.clientHeight-10)+')');
    $('date-tag').querySelector('text').textContent=iso(r.day).slice(5);
    for(const tick of chart.querySelectorAll('[data-x]'))tick.setAttribute('visibility',Math.abs(tick.dataset.x-x)<54?'hidden':'visible');
    $('compare-day').textContent=iso(rows[0].day)+' → '+iso(r.day);
    const from=table[rows[0].day], to=table[r.day];
    const moves=CODES.map(c=>from[c]&&to[c]?100*(to[c]/from[c]-1):null), most=Math.max(.01,...moves.map(m=>Math.abs(m??0)));
    [...$('compare').children].forEach((b,k)=>{
      b.querySelector('b').textContent=moves[k]==null?'—':sign(moves[k]);
      b.querySelector('i').style.width=100*Math.abs(moves[k]??0)/most+'%';
      b.setAttribute('aria-pressed',String(CODES[k]===state.currency));
    });
  }
  function draw(){
    const w=plot.clientWidth, h=plot.clientHeight;
    if(!w||!h||!rows.length)return;
    const values=rows.map(r=>r.v), min=Math.min(...values), max=Math.max(...values);
    const step=Math.max((max-min)/4,max*1e-4), power=10**Math.floor(Math.log10(step));
    const k=[1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*power>=step), tick=k*power;
    const first=Math.floor(min/tick), last=Math.max(first+1,Math.ceil(max/tick));
    const low=first*tick, high=last*tick, top=16, bottom=h-31, right=w-13;
    const text=n=>num(n,Math.max(0,(k%1?1:0)-Math.round(Math.log10(power))));
    let left=42;
    for(let i=first;i<=last;i++)left=Math.max(left,text(i*tick).length*8+10);
    const y=v=>+(top+(high-v)/(high-low)*(bottom-top)).toFixed(2);
    xs=rows.map((r,i)=>{ r.y=y(r.v); return +(left+i*(right-left)/Math.max(1,rows.length-1)).toFixed(2); });
    const line=rows.map((r,i)=>xs[i]+','+r.y);
    let s='<defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="var(--company-color)" opacity=".31" stroke-width=".9"/></pattern></defs>';
    for(let i=first;i<=last;i++){
      const at=y(i*tick);
      s+='<path d="M'+left+' '+at+'H'+right+'" stroke="var(--rule)"/><text x="'+(left-9)+'" y="'+at+'" dy=".35em" text-anchor="end">'+text(i*tick)+'</text>';
    }
    const count=Math.min(rows.length,Math.max(3,Math.floor((right-left)/78)+1));
    for(let j=0;j<count;j++){
      const i=Math.round(j*(rows.length-1)/(count-1)), end=j===count-1;
      s+='<path d="M'+xs[i]+' '+bottom+'v5" stroke="var(--ink)"/><text data-x="'+(xs[i]-(end?20:0))+'" x="'+xs[i]+'" y="'+(h-5)+'" text-anchor="'+(end?'end':'middle')+'">'+iso(rows[i].day).slice(5)+'</text>';
    }
    s+='<polygon points="'+line.join(' ')+' '+right+','+bottom+' '+left+','+bottom+'" fill="url(#hatch)"/><polyline class="track high" points="'+line.join(' ')+'"/>'+
      '<g id="cursor"><path d="M0 '+(top-7)+'V'+bottom+'" stroke="var(--ink)" stroke-dasharray="2 3"/><g data-dot><path d="M0 -6L-6 4H6Z" fill="var(--company-color)"/></g></g>'+
      '<g id="date-tag"><rect x="-26" y="-10" width="52" height="20" fill="var(--company-color)"/><text y="5" text-anchor="middle" style="fill:var(--bg)"></text></g>';
    chart.innerHTML=s;
    select(index);
  }
  function render(keep){
    rows=since().map(day=>({day,v:table[day][state.currency]})).filter(r=>r.v);
    index=keep?rows.findIndex(r=>r.day===keep):-1;
    if(index<0)index=rows.length-1;
    plot.setAttribute('aria-valuemax',rows.length-1);
    for(const id of ['currency','period'])for(const b of $(id).children)b.setAttribute('aria-pressed',String(b.dataset.key===state[id]));
    $('quote-title').textContent='USD / '+state.currency;
    const values=rows.map(r=>r.v);
    $('high').textContent=num(Math.max(...values));
    $('low').textContent=num(Math.min(...values));
    $('mean').textContent=num(values.reduce((a,b)=>a+b)/values.length);
    draw();
  }
  for(const id of ['currency','period','compare'])$(id).addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    state[id==='compare'?'currency':id]=b.dataset.key;
    render(rows[index].day);
  });
  $('prev').onclick=()=>select(index-1);
  $('next').onclick=()=>select(index+1);
  $('latest').onclick=()=>select(rows.length-1);
  plot.addEventListener('keydown',e=>{
    const to={ArrowLeft:index-1,ArrowDown:index-1,ArrowRight:index+1,ArrowUp:index+1,Home:0,End:rows.length-1}[e.key];
    if(to===undefined)return;
    e.preventDefault();
    select(to);
  });
  const scrub=e=>{
    if(!xs.length||(e.type==='pointermove'&&e.pointerType!=='mouse'&&!e.buttons))return;
    const i=Math.round((e.clientX-plot.getBoundingClientRect().left-xs[0])/(xs.at(-1)-xs[0]||1)*(xs.length-1));
    if(i!==index)select(i);
  };
  plot.addEventListener('pointerdown',scrub);
  plot.addEventListener('pointermove',scrub);
  new ResizeObserver(draw).observe(plot);

  document.addEventListener('fx-history',async()=>{
    if(table||busy)return;
    busy=true;
    $('fx-loading').hidden=false;
    $('fx-loading').textContent='Loading reference rates…';
    try{
      const r=await fetch(endpoint,{signal:AbortSignal.timeout(20000)});
      if(!r.ok)throw new Error(r.status);
      table=(await r.json()).rates;
      $('fx-loading').hidden=true;
      $('fx-content').hidden=false;
      render();
    }catch(e){ table=null; $('fx-loading').textContent='Reference rates are unavailable right now.'; }
    finally{ busy=false; }
  });
})();
