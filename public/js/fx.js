(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const ko = document.documentElement.lang === 'ko';
  const t = (en, kr) => ko ? kr : en;
  const money = new Intl.NumberFormat('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const integer = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0});
  const quote = n => money.format(n / 100);
  const pct = row => 100 * row.gap / row.base;
  const iso = day => day.replaceAll('-', '.');
  const plot = $('plot');
  const chart = plot.querySelector('svg');
  const state = {currency: 'USD', method: 'cash', period: '3M', view: 'rates'};
  const cash = () => state.method === 'cash';
  const unit = () => state.currency === 'JPY' ? 100 : 1;
  const label = () => cash() ? t('Cash','현찰') : t('Transfer','송금');
  let series, rows, index, xs;

  // All monetary data stays in hundredths of a won until display.
  function unpack([day, base, buy, sell, send, receive]) {
    const high = cash() ? buy : send;
    const low = cash() ? sell : receive;
    return {day, base, high, low, gap: high - low};
  }

  function since(day) {
    const d = new Date(day + 'T00:00:00Z');
    if (state.period === '1W') {
      d.setUTCDate(d.getUTCDate() - 7);
    } else {
      const n = d.getUTCDate();
      d.setUTCMonth(d.getUTCMonth() - (state.period === '1M' ? 1 : 3), 1);
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      d.setUTCDate(Math.min(n, end.getUTCDate()));
    }
    return d.toISOString().slice(0, 10);
  }

  function calculate() {
    const raw = $('amount').value.trim();
    const amount = Number(raw.replaceAll(',', ''));
    const valid = /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(raw) && amount > 0 && amount <= 1e10;
    const remaining = 100 - Number($('discount').value);
    $('discount-value').textContent = (100 - remaining) + '%';
    $('amount-error').hidden = valid;
    $('amount').setAttribute('aria-invalid', String(!valid));
    const row = rows[index];
    const cost = rate => Math.round(amount * (100 * row.base + remaining * (rate - row.base)) / (10000 * unit()));
    const pay = cost(row.high), get = cost(row.low);
    for (const [key, n] of Object.entries({pay, get, diff: pay-get})) {
      $(key).textContent = valid ? '₩' + integer.format(n) : '—';
    }
  }

  function compare(day) {
    const values = Object.keys(series).map(code => {
      const r = series[code].find(row => row[0] === day);
      return r ? pct(unpack(r)) : null;
    });
    const limit = Math.ceil(Math.max(...values)) || 1;
    $('compare-day').textContent = label() + ' · ' + iso(day);
    Array.from($('compare').children).forEach((button, i) => {
      const n = values[i];
      button.querySelector('b').textContent = n === null ? '—' : n.toFixed(2) + '%';
      button.querySelector('i').style.width = (100 * n / limit) + '%';
      button.setAttribute('aria-pressed', String(button.dataset.key === state.currency));
      button.disabled = n === null;
    });
  }

  function select(i) {
    index = Math.min(rows.length - 1, Math.max(0, i));
    const r = rows[index];
    $('day').dateTime = r.day;
    $('day').textContent = iso(r.day);
    $('gap').textContent = '₩' + quote(r.gap);
    $('percent').textContent = pct(r).toFixed(2) + '%';
    $('buy').textContent = quote(r.high);
    $('sell').textContent = quote(r.low);
    $('base').textContent = quote(r.base);
    $('prev').disabled = index === 0;
    $('next').disabled = $('latest').disabled = index === rows.length-1;
    $('calc-day').textContent = label() + ' · ' + iso(r.day);
    plot.setAttribute('aria-valuenow', index);
    plot.setAttribute('aria-valuetext', [r.day, $('quote-title').textContent, $('gap').textContent,
      $('percent').textContent, $('buy-label').textContent, quote(r.high),
      $('sell-label').textContent, quote(r.low)].join(', '));
    const x = xs[index];
    $('cursor').setAttribute('transform', 'translate(' + x + ' 0)');
    const dateX = Math.min(x, plot.clientWidth - 34);
    $('date-tag').setAttribute('transform', 'translate(' + dateX + ' ' + (plot.clientHeight - 10) + ')');
    $('date-tag').querySelector('text').textContent = iso(r.day).slice(5);
    for (const tick of chart.querySelectorAll('[data-x]')) {
      tick.setAttribute('visibility', Math.abs(Number(tick.dataset.x) - dateX) < 54 ? 'hidden' : 'visible');
    }
    for (const marker of $('cursor').querySelectorAll('[data-series]')) {
      marker.setAttribute('transform', 'translate(0 ' + r.y[marker.dataset.series] + ')');
    }
    calculate();
    compare(r.day);
  }

  function draw() {
    const w = plot.clientWidth, h = plot.clientHeight;
    if (!w || !h) return;
    const band = state.view === 'rates';
    const keys = band ? ['high', 'base', 'low'] : ['gap'];
    const values = rows.flatMap(r => keys.map(k => r[k] / 100));
    const min = Math.min(...values), max = Math.max(...values);
    const step = Math.max((max-min)/4, .01);
    const power = 10 ** Math.floor(Math.log10(step));
    const tick = [1,1.5,2,2.5,3,4,5,6,8,10].find(n => n * power >= step) * power;
    const first = Math.floor(min / tick), last = Math.ceil(max / tick);
    const low = first * tick, high = Math.max(last, first+1) * tick;
    const top = 16, bottom = h - 31, right = w - 13;
    const format = n => n.toLocaleString('en-US', {maximumFractionDigits: 2});
    const left = Math.max(42, format(high).length * 8 + 10, format(low + tick).length * 8 + 10);
    const y = n => (top + (high - n/100) / (high-low) * (bottom-top)).toFixed(2);
    xs = rows.map((r, i) => {
      r.y = Object.fromEntries(keys.map(k => [k, y(r[k])]));
      return +(left + i * (right-left) / Math.max(1, rows.length-1)).toFixed(2);
    });
    const coords = k => rows.map((r,i) => xs[i] + ',' + r.y[k]);
    let s = '<defs><pattern id="hatch" patternUnits="userSpaceOnUse" width="5" height="5">' +
      '<path d="M-1 1L1 -1M0 5L5 0M4 6L6 4" stroke="var(--company-color)" opacity=".31" stroke-width=".9"/></pattern></defs>';
    for (let i = first; i <= Math.max(last,first+1); i++) {
      const pos = y(i * tick * 100);
      s += '<path d="M' + left + ' ' + pos + 'H' + right + '" stroke="var(--rule)"/>' +
        '<text x="' + (left-9) + '" y="' + pos + '" dy=".35em" text-anchor="end">' + format(i * tick) + '</text>';
    }
    const count = Math.min(rows.length, Math.max(3, Math.floor((right-left)/78) + 1));
    for (let j = 0; j < count; j++) {
      const i = Math.round(j * (rows.length-1) / (count-1));
      const anchor = j === count-1 ? 'end' : 'middle';
      s += '<path d="M' + xs[i] + ' ' + bottom + 'v5" stroke="var(--ink)"/>' +
        '<text data-x="' + (xs[i] - (anchor === 'end' ? 20 : 0)) + '" x="' + xs[i] + '" y="' + (h-5) + '" text-anchor="' + anchor + '">' +
        rows[i].day.slice(5).replace('-', '.') + '</text>';
    }
    const area = band ? coords('high').concat(coords('low').reverse()) :
      coords('gap').concat([right + ',' + bottom, left + ',' + bottom]);
    s += '<polygon points="' + area.join(' ') + '" fill="url(#hatch)"/>';
    for (const k of keys) {
      s += '<polyline class="track ' + k + '" points="' + coords(k).join(' ') + '"/>';
    }
    s += '<g id="cursor"><path d="M0 ' + (top-7) + 'V' + bottom + '" stroke="var(--ink)" stroke-dasharray="2 3"/>';
    for (const k of keys) {
      const marker = k === 'low' ? '<circle r="4" fill="var(--bg)" stroke="var(--ink)" stroke-width="2"/>' :
        k === 'base' ? '<rect x="-3" y="-3" width="6" height="6" fill="var(--muted)"/>' :
        '<path d="M0 -6L-6 4H6Z" fill="var(--company-color)"/>';
      s += '<g data-series="' + k + '">' + marker + '</g>';
    }
    chart.innerHTML = s + '</g><g id="date-tag"><rect x="-26" y="-10" width="52" height="20" fill="var(--company-color)"/>' +
      '<text y="5" text-anchor="middle" style="fill:var(--bg)"></text></g>';
    select(index);
  }
  function render(day) {
    const history = series[state.currency];
    const start = since(history.at(-1)[0]);
    rows = history.filter(r => r[0] >= start).map(unpack);
    index = rows.findIndex(r => r.day === day);
    if (index < 0) index = rows.length - 1;
    plot.setAttribute('aria-valuemax', rows.length-1);
    for (const [id,value] of Object.entries(state)) {
      for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.key === value));
    }
    $('quote-title').textContent = state.currency + ' / KRW';
    $('unit').textContent = t('Spread per ', '스프레드 · ') + unit() + ' ' + state.currency + t('', ' 기준');
    $('chart-group').setAttribute('aria-label', [state.currency + ' / KRW', label(),
      state.view === 'rates' ? t('Rates','환율') : t('Spread','스프레드')].join(' · '));
    $('buy-label').textContent = $('pay-label').textContent = cash() ? t('You buy','살 때') : t('You send','보낼 때');
    $('sell-label').textContent = $('get-label').textContent = cash() ? t('You sell','팔 때') : t('You receive','받을 때');
    $('code').textContent = state.currency;
    draw();
  }

  function start(data) {
    series = data.series;
    $('as-of').dateTime = data.asOf;
    const updateTime = () => { $('as-of').textContent = data.asOf.includes('T') ? window.fxClock(Date.parse(data.asOf)/1000) : data.asOf.slice(5).replace('-','.'); };
    updateTime();
    document.addEventListener('fx-zone', updateTime);
    for (const code of Object.keys(series)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.key = code;
      button.innerHTML = '<span>' + code + '</span><b></b><i aria-hidden="true"></i>';
      $('compare').append(button);
    }
    for (const id of [...Object.keys(state), 'compare']) {
      $(id).addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        state[id === 'compare' ? 'currency' : id] = b.dataset.key;
        render(rows[index].day);
        if (id === 'compare') $('currency').querySelector('[aria-pressed="true"]').focus();
      });
    }
    $('prev').onclick = () => select(index - 1);
    $('next').onclick = () => select(index + 1);
    $('latest').onclick = () => select(rows.length - 1);
    $('amount').addEventListener('input', calculate);
    $('amount').addEventListener('focus', event => {
      const input = event.target;
      if ($('amount-error').hidden) input.value = input.value.replaceAll(',', '');
      input.select();
    });
    $('amount').addEventListener('blur', () => {
      if ($('amount-error').hidden) $('amount').value = Number($('amount').value.replaceAll(',', '')).toLocaleString('en-US');
    });
    $('discount').addEventListener('input', calculate);
    plot.addEventListener('keydown', e => {
      const keys = {ArrowLeft: index-1, ArrowRight: index+1, ArrowDown: index-1, ArrowUp: index+1,
                    Home: 0, End: rows.length-1};
      if (Object.hasOwn(keys, e.key)) {
        e.preventDefault();
        select(keys[e.key]);
      }
    });
    function scrub(e) {
      if (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons) return;
      const x = e.clientX - plot.getBoundingClientRect().left;
      const i = Math.round((x-xs[0]) / (xs.at(-1)-xs[0]) * (xs.length-1));
      if (index !== i) select(i);
    }
    plot.addEventListener('pointerdown', scrub);
    plot.addEventListener('pointermove', scrub);
    $('fx-content').hidden = false;
    render();
    new ResizeObserver(draw).observe(plot);
    $('fx-loading').hidden = true;
  }

  // The relay adds the days since the saved file was made. Without it the saved file still draws.
  const saved = new URL('../1co/fx/rates.json', document.currentScript.src);
  fetch('/api/bank-history', {signal: AbortSignal.timeout(15000)})
    .then(response => response.ok ? response : fetch(saved), () => fetch(saved))
    .then(response => {
      if (!response.ok) throw new Error(response.status);
      return response.json();
    })
    .then(start)
    .catch(error => {
      console.error(error);
      $('fx-content').hidden = true;
      $('fx-loading').textContent = t('Could not load exchange rates. Please reload this page.',
        '고시 환율을 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
    });
})();
