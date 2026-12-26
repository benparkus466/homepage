// The valuation book (hq/value/). The asks are ours, from the catalogue; the bids are the visitors', from
// worker/bids.js. A price that nobody has named is a dash. ?of=WORK-ID in the address chooses the work, and &in=KRW the currency.
// The book is kept in US cents. Every price on the page is written by money(), which works it out in the chosen currency or coin.
(() => {
  const desk = document.querySelector('.desk');
  if (!desk) return;
  const $ = s => desk.querySelector(s), $$ = s => [...desk.querySelectorAll(s)];
  // The tabs carry the four rights, from RIGHTS in build.py: {U: {right: 'service', name, covers, site?}, …}
  const RIGHTS = Object.fromEntries($$('.desk__tabs button').map(tab => [tab.dataset.letter, tab.dataset]));
  const DAY = 864e5, KST = 324e5, lines = $$('.desk__table tbody tr'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The exchange: {KRW: {unit, name, places, entry}, …}. places = decimals of a price on the page, entry = of one that is typed.
  const UNITS = Object.fromEntries($$('.desk__exchange button').map(b => [b.dataset.unit, b.dataset])), decimals = (n, places) => n.toLocaleString('en-US', {minimumFractionDigits: places, maximumFractionDigits: places});
  let unit = 'USD', rates = {USD: {per: 1}};
  const amount = cents => cents / 100 * rates[unit].per, print = v => decimals(v, +UNITS[unit].places), money = cents => print(amount(cents));
  // Days are Korean days everywhere on this page, as in the book of bids.
  const iso = t => new Date(t + KST).toISOString(), date = t => iso(t).slice(0, 10).replaceAll('-', '.'), clock = (t, seconds) => iso(t).slice(11, seconds ? 19 : 16);
  const letterOf = claim => Object.keys(RIGHTS).find(l => RIGHTS[l].right === claim), lineOf = work => lines.find(l => l.dataset.work === work);
  const asks = Object.fromEntries(lines.map(l => [l.dataset.work, Object.fromEntries(Object.entries(JSON.parse(l.dataset.asks))
    .map(([claim, list]) => [claim, list.map(([day, cents]) => [Date.parse(day + 'T00:00+09:00'), cents]).filter(p => p[0] <= Date.now())]))]));
  let book = {best: {}, count: {}, tape: [], trail: {}, levels: {}, days: {}};
  let work = lineOf(new URLSearchParams(location.search).get('of'))?.dataset.work ?? 'SITE', letter = 'U', stop = null, scale = null;

  const claim = () => RIGHTS[letter].right, name = () => lineOf(work).dataset.symbol + '.' + letter;
  const known = (list, t) => list.findLast(p => p[0] <= t)?.[1] ?? null;
  const asked = () => asks[work][claim()] ?? [], trail = () => (book.trail[claim()] ?? []).map(([s, cents]) => [Math.min(s * 1000, Date.now()), cents]);
  const askOf = (t = Infinity) => known(asked(), t), bidOf = (t = Infinity) => known(trail(), t);

  function set(cell, text) {
    if (cell.textContent === text) return;
    const had = cell.textContent;
    cell.textContent = text;
    if (had && !still) { cell.classList.remove('is-new'); void cell.offsetWidth; cell.classList.add('is-new'); }
  }
  function board() {
    for (const line of lines) {
      const w = line.dataset.work, bid = book.best[w]?.[claim()], ask = asks[w][claim()]?.at(-1)?.[1], count = book.count[w]?.[claim()], cells = line.cells;
      set(cells[2], bid ? money(bid) : '—');
      set(cells[3], ask ? money(ask) : '—');
      set(cells[4], bid && ask ? money(ask - bid) : '—');
      set(cells[5], count ? String(count) : '—');
      line.classList.toggle('is-on', line.dataset.work === work);
      line.querySelector('button').setAttribute('aria-pressed', String(line.dataset.work === work));
    }
    for (const tab of $$('.desk__tabs button')) tab.setAttribute('aria-pressed', String(tab.dataset.letter === letter));
  }
  function ticket() {
    const bid = bidOf(), ask = askOf(), rows = book.levels[claim()] ?? [], all = rows.reduce((n, l) => n + l[1], 0);
    $('.desk__name code').textContent = name();
    $('.desk__name strong').textContent = lineOf(work).querySelector('button').textContent;
    $('.desk__name p').textContent = RIGHTS[letter].name + '. ' + (work === 'SITE' && RIGHTS[letter].site || RIGHTS[letter].covers);
    set($('[data-side="bid"]'), bid ? money(bid) : '—');
    set($('[data-side="ask"]'), ask ? money(ask) : '—');
    set($('[data-side="spread"]'), bid && ask ? money(ask - bid) : '—');
    set($('[data-side="percent"]'), bid && ask ? (100 * bid / ask).toFixed(1) + '%' : '—');
    let sum = 0;
    $('.desk__depth tbody').innerHTML = Array.from({length: 5}, (_, i) => {
      if (!rows[i]) return '<tr><td>—</td><td>—</td><td>—</td></tr>';
      const [cents, n, second] = rows[i];
      sum += n;
      return `<tr><td style="--size:${(sum / all).toFixed(3)}"><b>${n}</b></td><td>${money(cents)}</td><td>${date(second * 1000).slice(5)} ${clock(second * 1000)}</td></tr>`;
    }).join('');
    for (const b of $$('.desk__fill button')) b.disabled = !(b.dataset.at === 'bid' ? bid : b.dataset.at === 'ask' ? ask : bid && ask);
  }
  function run() {
    const text = book.tape.map(([w, c, cents, , before]) => {
      const move = before === null ? 'first' : cents === before ? 'unch' : (cents < before ? '−' : '+') + money(Math.abs(cents - before));
      return lineOf(w) ? `<span>${lineOf(w).dataset.symbol}.${letterOf(c)}  ${money(cents)}  ${move}</span>` : '';
    }).join('') || '<span>No bids on book</span>', tape = $('.desk__tape p');
    tape.innerHTML = text;
    const runs = !still && tape.offsetWidth > $('.desk__tape').clientWidth;   // a tape shorter than the page stands still
    tape.classList.toggle('is-still', !runs);
    if (runs) tape.innerHTML = text + text;
  }

  /* The chart */
  function chart(plane = $('.desk__plane'), zoom = 1) {   // `zoom`: on paper the type is smaller, and the chart is drawn as if the paper were larger
    const sheet = plane.ownerDocument !== document, w = plane.clientWidth / zoom, h = plane.clientHeight / zoom, end = Date.now(), [asksNow, bidsNow] = [asked(), trail()].map(line => line.map(([t, cents]) => [t, amount(cents)]));
    if (!w) return;
    const midnight = t => Math.floor((t + KST) / DAY) * DAY - KST, prices = [...asksNow, ...bidsNow].map(p => p[1]), most = Math.max(...prices, amount(1000)) * 1.06, least = Math.min(...prices, most) * .9;
    const start = Math.min(midnight(end) - 29 * DAY, ...[...asksNow, ...bidsNow].map(p => midnight(p[0]))), SPAN = Math.round((midnight(end) - start) / DAY) + 1;   // never less than thirty days
    const rough = (most - least) / 5, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].find(n => n * power >= rough) * power;
    const low = Math.floor(least / step) * step, high = Math.ceil(most / step) * step;
    const edge = w - Math.max(64, print(high).length * 8.2 + 16), topY = 8, foot = h - 26, bottom = foot - 44;
    const x = t => +((t - start) / (end - start) * edge).toFixed(1), y = v => +(bottom - (v - low) / (high - low) * (bottom - topY)).toFixed(1);
    let s = '<defs><pattern id="desk-hatch" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4"/></pattern></defs>';
    if (prices.length) for (let v = low; v <= high + step / 2; v += step) s += `<path class="grid" d="M0 ${y(v)}H${edge}"/><text class="price" x="${edge + 8}" y="${y(v)}" dy=".35em">${print(v)}</text>`;
    s += `<path d="M0 ${bottom + .5}H${edge}M0 ${foot + .5}H${edge}M${edge + .5} ${topY}V${foot}"/><text x="${edge + 8}" y="${foot - 6}">Bids</text>`;
    const ticks = Math.max(2, Math.floor(edge / 110));
    for (let i = 0; i < ticks; i++) { const t = start + (i + .5) / ticks * (end - start); s += `<path d="M${x(t)} ${foot}v5"/><path class="grid" d="M${x(t)} ${topY}V${bottom}"/><text x="${x(t)}" y="${h - 4}" text-anchor="middle">${date(t).slice(5)}</text>`; }
    const days = Array(SPAN).fill(0), first = Math.round((start + KST) / DAY);
    for (const [day, n] of book.days[claim()] ?? []) if (days[day - first] !== undefined) days[day - first] = n;
    const busiest = Math.max(3, ...days), bar = Math.max(2, Math.min(14, edge / SPAN - 3));
    if (!prices.length) s += `<text x="${edge / 2}" y="${(topY + bottom) / 2}" text-anchor="middle">NO QUOTES ON BOOK</text>`;
    days.forEach((n, i) => { if (n) s += `<path class="volume" d="M${Math.min(edge - bar, x(start + i * DAY) + 1)} ${foot}v${-(n / busiest * 36).toFixed(1)}h${bar.toFixed(1)}V${foot}z"/>`; });
    // A line holds its price until the next one.
    const corners = (line, from) => { const held = line.filter(p => p[0] <= from).at(-1); return [...[[x(from), y(held[1])]], ...line.filter(p => p[0] > from).flatMap((p, i, a) => [[x(p[0]), y((i ? a[i - 1] : held)[1])], [x(p[0]), y(p[1])]]), [edge, y(line.at(-1)[1])]]; };
    if (bidsNow.length && asksNow.length) { const from = Math.max(bidsNow[0][0], asksNow[0][0]); s += `<path class="spread" d="M${[...corners(asksNow, from), ...corners(bidsNow, from).reverse()].join('L')}Z"/>`; }
    const flags = [];
    for (const [side, line] of [['ask', asksNow], ['bid', bidsNow]]) if (line.length) { s += `<path class="${side}" d="M${corners(line, line[0][0]).join('L')}"/>`; flags.push([side, line.at(-1)[1], y(line.at(-1)[1])]); }
    if (flags.length === 2 && Math.abs(flags[0][2] - flags[1][2]) < 21) { const mid = (flags[0][2] + flags[1][2]) / 2; flags[0][2] = mid - 10.5; flags[1][2] = mid + 10.5; }
    for (const [side, price, at] of flags) s += `<path class="flag flag--${side}" d="M${edge} ${at}l6 -10H${w}v20H${edge + 6}z"/><text x="${edge + 8}" y="${at}" dy=".35em">${print(price)}</text>`;
    s += `<g class="cursor" visibility="hidden"><path d="M0 ${topY}V${foot}"/><path class="flag" d="M-24 ${foot + 5}h48v20h-48z"/><text y="${h - 7}" text-anchor="middle"></text></g>`;
    const svg = plane.querySelector('svg'); svg.innerHTML = s; svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    for (const t of plane.querySelectorAll('.price')) if (flags.some(f => Math.abs(f[2] - t.getAttribute('y')) < 18)) t.remove();   // under a flag
    if (sheet) { svg.style.setProperty('--fs-detail', getComputedStyle($('.desk__reading')).fontSize); return; }
    plane.setAttribute('aria-valuemax', SPAN - 1);
    scale = {right: edge, x, end, start, SPAN, days};
    point(stop);
  }
  function point(day) {
    stop = day;
    const {start, SPAN, days} = scale, t = day === null ? Infinity : Math.min(scale.end, start + (day + 1) * DAY - 1), bid = bidOf(t), ask = askOf(t), cursor = $('.desk__plane .cursor');
    const count = day === null ? days.reduce((a, b) => a + b, 0) : days[day];
    $('.desk__reading').innerHTML = [['', name()], ['Day', day === null ? date(start) + ' – ' + date(scale.end).slice(5) : date(t)], ['Bid', bid ? money(bid) : '—'], ['Asked', ask ? money(ask) : '—'],
      ['Spread', bid && ask ? money(ask - bid) : '—'], ['Bids', count]].map(([k, v]) => `<span>${k ? `<b>${k}</b> ` : ''}${v}</span>`).join('');
    cursor.setAttribute('visibility', day === null ? 'hidden' : 'visible');
    if (day !== null) { cursor.setAttribute('transform', `translate(${Math.min(scale.right, scale.x(t))} 0)`); cursor.querySelector('text').textContent = date(t).slice(5); }
    $('.desk__plane').setAttribute('aria-valuenow', day ?? SPAN - 1);
    $('.desk__plane').setAttribute('aria-valuetext', $('.desk__reading').textContent);
  }

  function show() { board(); ticket(); run(); stop = null; chart(); }   // the ticket itself changes only with the work or the right (head)
  async function load() {
    const of = work;
    try {
      const answer = await fetch('/api/bids?of=' + of);
      if (!answer.ok) throw 0;
      const next = await answer.json();
      if (of === work) { book = next; show(); }
    } catch { stub.textContent = 'The bids cannot be read for the moment. Try again later.'; }
  }
  function choose(next) {
    if (next === work) return;
    work = next;
    book = {...book, trail: {}, levels: {}, days: {}};
    address();
    show();
    head();
    load();
  }
  const address = () => history.replaceState(null, '', '?of=' + work + (unit === 'USD' ? '' : '&in=' + unit));

  /* The exchange: the rates come from the same server as those of FX Spread */
  function exchange() {
    for (const b of $$('.desk__exchange button')) {
      const code = b.dataset.unit, r = rates[code], coin = b.textContent.startsWith(code + '/'), v = r && (coin ? 1 / r.per : r.per);
      if (code === 'USD') continue;
      b.disabled = !r;
      set(b.querySelector('b'), r ? decimals(v, v < 10 ? 4 : 2) : '—');
      b.title = r ? `${coin ? '1 ' + code : '1 USD'} = ${decimals(v, v < 10 ? 4 : 2)} ${coin ? 'USD' : code}, ${r.source}, ${date(r.time * 1000).slice(5)} ${clock(r.time * 1000)}` : 'No rate at the moment';
    }
    for (const b of $$('.desk__exchange button')) b.setAttribute('aria-pressed', String(b.dataset.unit === unit));
    for (const el of $$('span[data-name]')) el.textContent = UNITS[unit].name;
    $('#desk-rate').textContent = unit === 'USD' ? '' : $(`.desk__exchange [data-unit="${unit}"]`).title;
  }
  async function quote() {
    try {
      const answer = await fetch('/api/rates');
      if (!answer.ok) throw 0;
      const next = (await answer.json()).rates, wanted = new URLSearchParams(location.search).get('in');
      if (!next[unit]) return;
      rates = next;
      exchange();
      if (wanted !== unit && UNITS[wanted] && rates[wanted]) turn(wanted); else if (unit !== 'USD') show();
    } catch { if (!rates.KRW) exchange(); }
  }
  function turn(next) {   // to another currency; a price that is being written goes along
    const dollars = typed() / rates[unit].per, copy = form.classList.contains('is-copy');
    unit = next;
    if (dollars > 0 && !copy) field.value = plain(dollars * rates[unit].per);
    exchange();
    address();
    show();
    head();
    write();
  }
  $('.desk__exchange').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.unit !== unit) turn(b.dataset.unit); });
  $('.desk__table').addEventListener('click', e => { const line = e.target.closest('tbody tr'); if (line) choose(line.dataset.work); });
  $('.desk__table').addEventListener('keydown', e => {
    const move = {ArrowDown: 1, ArrowUp: -1}[e.key], line = move && lines[lines.indexOf(e.target.closest('tr')) + move];
    if (line) { e.preventDefault(); choose(line.dataset.work); line.querySelector('button').focus(); }
  });
  $('.desk__tabs').addEventListener('click', e => { const tab = e.target.closest('button'); if (tab) { letter = tab.dataset.letter; show(); head(); } });

  /* The ticket (css/value.css says whose hand is whose). The figures are strokes, so a pen can write them. */
  const FIGURES = ['M11 4C5 4 3 10 3 16S6 27 10 27 17 21 17 14 14 4 10 4.5', 'M6 9C8 8 10 6 11.5 3.5 11 11 10.5 19 10 27', 'M4 9C5 4 9 3 12 4.5 16 7 14.5 12 11.5 16 9 19.500 6.500 22.500 4 25.5 8 24.5 12 26 17 25',
    'M5 6C8 3 14 3 14 8 14 12 10 14 8 14 13 13.5 16.5 17 15.5 21.5 14 27 7 28 3.5 24', 'M12.5 3.5C9 9 6 14 3.5 18.5 8 18 13 18 17.5 17.5M13.5 11C13 17 12.5 22 12 28',
    'M15.5 4.5C12 4.5 9 4.5 6.5 5 6 8 5.500 11 5 13.5 9 11 15.5 12.5 15.5 19 15.5 26 8 28.5 3.5 25', 'M14 3.5C8 7 4 14 4 20.5 4 25 7 27.5 10.5 27 15 26.5 17 21.5 14.5 18 12 15 6.5 16 4.5 20',
    'M3.5 5.5C8 5 12 5 16.5 4.5 13 11 9.5 19 8 27.5M6.5 15.5C9 15 11.5 15 14 14.5', 'M14.5 7.5C13 3 5.5 3 5.5 8 5.5 13.5 15.5 15 15.5 21.5 15.5 28 4.5 28.5 4.5 21.5 4.5 15.5 14 12.5 14.5 7.5',
    'M15 8.5C13 3 5 4 4.5 10 4.5 15.5 12 16 15 9.5 15 16 14 22 11.5 28'];
  const LETTERS = {a: 'M15 14.5C11 11.5 4.5 14 4.5 20.5 4.5 28 12 28 14.5 20L15 13.5C14.5 20 14.5 25 17 27', b: 'M5.5 4C5 12 5 20 5.5 27M5.3 19C7 13 15.5 12 15.5 19.5 15.5 28 7 29 5.4 23',
    c: 'M15 15.5C12 11.5 4.5 14 4.5 20.5 4.5 28 12 28.5 15.5 25', d: 'M14.5 19C12.5 12.5 4.5 14 4.5 21 4.5 28.5 12.5 28.5 14.5 21M15 4C14.5 12 14.5 22 16 27', e: 'M5 20.5C10 20.5 15 19.5 14.5 16 13.5 12 4.5 13 4.5 20.5 4.5 28.5 12 28.5 16 24.5',
    f: 'M15.5 6C12 2.5 9 5 9 10 9 17 9 22 8.5 27.5M4.5 14.5C8 14.2 11 14 14 13.6', g: 'M14.5 15C11 11.5 4.5 14 4.5 20 4.5 27 12.5 27 14.5 19L14.8 14C15 22 15 28 14 32 12.5 37 6.5 37 4.5 33.5', h: 'M5.5 4C5.2 12 5 20 5 27.5 5.5 20 8 14 11.5 14 15.5 14 14.5 21 15.5 27.5',
    i: 'M10 14C9.8 19 9.5 24 11.5 27M10.2 7.5L10.5 8.3', j: 'M11.5 14C11.8 22 12 28 11 32 10 36 6.5 36.5 4.5 34M11.5 7.5L11.8 8.3', k: 'M5.5 4C5.2 12 5 20 5 27.5M14.5 14C11 17 8 19.5 5.5 21 9 22 12 25 15.5 27.5', l: 'M9.5 4C9.3 12 8.5 20 9.5 25 10 27.5 12 27.5 13.5 26',
    m: 'M3 14.5C3.5 19 3.3 23 3.2 27.5 3.5 20 5 14 7.5 14 10.3 14 10 20 10 27 10.2 20 12 14 14.5 14 17.5 14 16.5 21 17.5 27.5', n: 'M5 14.5C5.4 19 5.2 23 5 27.5 5.5 20 8 14 11.5 14 15.5 14 14.5 21 15.5 27.5', o: 'M11 13.5C6 13 4 17.5 4.2 21.5 4.5 26 7 28 10 27.5 14.5 27 16.3 23 15.8 19 15.3 15 12.5 13 9.5 14',
    p: 'M5 14.5C5.3 21 5.2 29 5 36M5.2 20C7 12.5 15.8 12.5 15.8 19.5 15.8 28 7.5 28.5 5.3 23.5', q: 'M14.5 15C11 11.5 4.5 14 4.5 20 4.5 27.5 12.5 27.5 14.5 19L14.8 14C14.8 22 14.8 29 15 35.5L17.5 33', r: 'M6 14.5C6.4 19 6.3 23 6 27.5 6.5 20 9 13.5 15 15',
    s: 'M14.5 15.5C12 12.5 6 13 6 16.5 6 20.5 14.5 20 14.5 24 14.5 28.5 7 28.5 4.5 25.5', t: 'M10 6.5C9.5 13 8.5 20 9.5 25 10.2 28 13.5 27.8 15 25.8M4.5 14C8 13.7 11.5 13.5 15 13.2', u: 'M5 14C4.7 19 4.5 27.5 9 27.5 13 27.5 14.5 20 14.8 14 14.6 20 14.8 25 16.5 27.5', v: 'M4.5 14C6 19 8 23.5 10 27.5 12 23 14 18.5 15.8 13.5',
    w: 'M3 14C3.8 19 5 23.5 6.5 27.5 8 23.5 9.3 20 10.2 16.5 11 20 12.2 23.5 13.8 27.5 15.3 23 16.5 18.5 17.3 13.5', x: 'M5 14C8.5 18.5 12 23 15.5 27.5M15 13.5C11.5 18.5 8 23 4.5 27.8', y: 'M5 14C5 19 6 24.5 9.5 24.5 12.8 24.5 14.5 19 14.8 14 15 22 15 28 14 32 12.5 37 6.5 37 4.5 33.5', z: 'M5 14.5C8.5 14.2 12 14 15 13.8 11.5 18.5 8 23 4.5 27.3 8.5 27 12 27 16 26.8',
    '@': 'M13.5 15.5C10.5 12.5 6.8 15 6.8 19.5 6.8 24.5 11.5 24.5 13 19L13.6 15C13 20 13 23.5 15 23.5 18.5 23.5 18.5 9.5 10.5 9.5 2.5 9.5 1.500 22 4 27 6 31.5 12 32.5 16 30', '.': 'M10 26.3C9.2 26.3 9.2 27.6 10 27.6 10.8 27.6 10.8 26.3 10 26.3',
    '-': 'M5 20.5C8.5 20.2 11.5 20 15 19.8', _: 'M3 30.5C8 30.2 12 30.2 17 30', '+': 'M10 13.5C10 18 9.9 22.5 9.8 27M4 20.5C8 20.2 12 20 16 19.8', ...FIGURES};
  const CROSS = 'M3 4C7 8 11 13 17 18.5M16.5 2.5C12 8 7 13 3 19';
  const pen = (path, i, fresh) => `<svg class="pen${fresh ? ' is-wet' : ''}" viewBox="0 0 20 ${path === CROSS ? 20 : 30}" focusable="false"><path pathLength="1" transform="rotate(${[-3, 2, -1, 4, 0, -4, 3][i % 7]} 10 15)" d="${path}"/></svg>`;
  const form = $('.slip'), field = form.elements.price, email = form.elements.email, line = $('.slip__email span'), stub = $('.desk__stub'), comb = $('.slip__comb'), hand = form.querySelector('[type="submit"]'), BLANK = $('.slip__stamp').innerHTML;
  const TERMS = 'Only we see the email, and only to answer this bid. Not a sale: both sides must agree in writing.';
  let shown = '', crossed = '', signed = '';
  $('.slip__rights').innerHTML = $$('.desk__tabs button').map(tab => `<button type="button" data-letter="${tab.dataset.letter}"><i></i>${tab.textContent}</button>`).join('');

  const typed = () => Number(field.value), entry = () => +UNITS[unit].entry;
  const plain = (v, up) => { const p = entry(), s = up ? (Math.ceil(v * 10 ** p - 1e-6) / 10 ** p).toFixed(p) : v.toFixed(p); return p > 2 ? s.replace(/\.?0+$/, '') : s; };
  function write() {   // the price into the boxes; only a figure that was not there before is written, the others are moved
    const p = entry(), [dollars = '', cents = ''] = field.value.split('.'), n = Math.max(p ? Math.max(3, 10 - p) : 10, dollars.length), dot = field.value.includes('.'), added = field.value.length === shown.length + 1 && field.value.startsWith(shown);
    comb.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))` + (p ? ` 5px repeat(${p}, minmax(0, 1fr))` : '');
    let i = 0;
    const box = (figure, name) => { i++; return `<i class="${name}">${figure === undefined ? '' : pen(FIGURES[figure], i + +figure, added ? i === last : field.value !== shown)}</i>`; };
    const last = dot ? n + cents.length : n;
    comb.innerHTML = Array.from({length: n}, (_, k) => box(dollars[k - n + dollars.length], (n - k) % 3 === 0 && k ? 'is-thousand' : k === n - 1 && !dot ? 'is-next' : '')).join('')
      + (p ? '<b></b>' + Array.from({length: p}, (_, k) => box(cents[k], dot && k === Math.min(p - 1, cents.length) ? 'is-next' : '')).join('') : '');
    shown = field.value;
  }
  function sign(fresh) {   // the email on its line; a letter the pen does not know is printed
    const text = email.value, one = fresh && text.length === signed.length + 1 ? [...text].findIndex((c, i) => c !== signed[i]) : -1;
    const tilt = i => `translate(${20 * i} 0) rotate(${[-3, 2, -1, 3, 0, -2, 2][i % 7]} 10 20)`;
    line.innerHTML = text && `<svg class="pen" viewBox="0 0 ${20 * text.length} 40" preserveAspectRatio="xMinYMid" focusable="false">${[...text].map((c, i) => LETTERS[c]
      ? `<path pathLength="1" transform="${tilt(i)}" d="${LETTERS[c]}"${i === one ? ' class="is-wet"' : ''}/>` : `<text x="${20 * i}" y="27">&#${c.codePointAt()};</text>`).join('')}</svg>`;
    signed = text;
    lay();
  }
  function lay() {   // under the caret while it is written; afterwards a long one is made to fit the line
    const svg = line.firstChild, on = document.activeElement === email;
    if (!svg) return;
    svg.style.width = `calc(${signed.length} * .6em)`;
    svg.style.maxWidth = on ? 'none' : '100%';
    svg.style.translate = on ? -email.scrollLeft + 'px' : '';
  }
  email.addEventListener('input', e => {
    if (!e.isComposing && email.value !== email.value.toLowerCase().replace(/\s/g, '')) {
      const at = email.selectionStart - (email.value.slice(0, email.selectionStart).match(/\s/g)?.length ?? 0);
      email.value = email.value.toLowerCase().replace(/\s/g, '');
      email.setSelectionRange(at, at);
    }
    sign(true);
  });
  for (const type of ['scroll', 'keyup', 'select', 'pointerup', 'focus', 'blur', 'change']) email.addEventListener(type, () => { if (email.value !== signed) sign(); else requestAnimationFrame(lay); });

  function blank() {   // the next ticket on the pad; the email is written on it already
    form.classList.remove('is-copy', 'is-stamped');
    $('.slip__sheet').textContent = 'Original';
    $('.slip__no b').textContent = '';
    $('.slip__stamp').innerHTML = BLANK;
    stub.textContent = TERMS;
    hand.textContent = 'Bid';
    field.readOnly = email.readOnly = false;
    field.value = '';
    write();
  }
  function head() {   // the printed name and the cross for the right
    if (form.classList.contains('is-copy')) blank();
    $('[data-slip="work"]').textContent = lineOf(work).querySelector('button').textContent;
    for (const b of $$('.slip__rights button')) {
      const on = b.dataset.letter === letter;
      b.setAttribute('aria-pressed', String(on));
      b.firstChild.innerHTML = on ? pen(CROSS, 1, crossed && crossed !== letter) : '';
    }
    crossed = letter;
  }
  $('.slip__rights').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { letter = b.dataset.letter; show(); head(); } });
  $('.desk__fill').addEventListener('click', e => {
    const at = e.target.closest('button')?.dataset.at;
    if (!at) return;
    if (form.classList.contains('is-copy')) blank();
    field.value = plain(amount(at === 'bid' ? bidOf() : at === 'ask' ? askOf() : Math.round((bidOf() + askOf()) / 2)), true);   // never a hair below the price it takes
    write();
    field.focus();
  });
  field.addEventListener('input', () => {
    const [dollars, ...rest] = field.value.replace(/[^\d.]/g, '').split('.');
    field.value = dollars.replace(/^0+(?=\d)/, '').slice(0, 13) + (rest.length && entry() ? '.' + rest.join('').slice(0, entry()) : '');
    write();
  });
  field.addEventListener('blur', () => { if (typed() > 0) { field.value = plain(typed()); write(); } });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (form.classList.contains('is-copy')) { blank(); field.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(email.value)) { stub.textContent = 'Write your email first, so that we can answer the bid.'; email.focus(); return; }
    const price = typed(), before = bidOf(), ask = askOf(), of = work, side = letter;
    if (!(price > 0)) { stub.textContent = 'Write a price in the boxes first.'; field.focus(); return; }
    field.value = plain(price);
    write();
    stub.textContent = TERMS;
    hand.disabled = true;
    field.readOnly = email.readOnly = true;
    let taken;
    try {
      const answer = await fetch('/api/bids', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({work: of, right: RIGHTS[side].right, price, email: email.value, ...(unit !== 'USD' && {unit, per: rates[unit].per})})});
      taken = await answer.json();
      if (!answer.ok) throw taken;
    } catch (error) {   // no stamp: the ticket stays on the pad as it was written
      stub.textContent = error?.error ?? 'The bid was not sent. Try again later.';
      hand.disabled = field.readOnly = email.readOnly = false;
      return;
    }
    const at = Date.now(), {cents} = taken, dollars = unit === 'USD' ? '' : ` Entered in the book as ${decimals(cents / 100, 2)} US dollars.`;
    $('.slip__no b').textContent = String(taken.n).padStart(6, '0');
    $('.slip__stamp').innerHTML = BLANK + `<b><small>Received</small>${date(at)}<span>${clock(at, true)}</span></b>`;
    form.classList.add('is-stamped');
    await new Promise(r => setTimeout(r, still ? 0 : 1000));
    if (!still) {   // the original is torn off and goes to the board
      const gone = form.cloneNode(true);
      gone.classList.remove('is-stamped');
      gone.classList.add('slip--gone');
      gone.inert = true;
      gone.setAttribute('aria-hidden', 'true');
      for (const el of [gone, ...gone.querySelectorAll('[id], [role], [name]')]) for (const name of ['id', 'role', 'name']) el.removeAttribute(name);
      Object.assign(gone.style, {left: form.offsetLeft + 'px', top: form.offsetTop + 'px', width: form.offsetWidth + 'px'});
      form.after(gone);
      gone.addEventListener('animationend', a => { if (a.target === gone) gone.remove(); });
    }
    form.classList.remove('is-stamped');
    form.classList.add('is-copy');
    $('.slip__sheet').textContent = 'Duplicate';
    stub.innerHTML = `${ask && cents >= ask ? 'At the asked price' : before === null || cents > before ? 'Highest bid' : cents === before ? 'Joins the highest bid' : 'Below the highest bid'}.${dollars} We can now write to you about No. ${taken.n}. To have the email deleted, <a href="../contact/">write to us</a> with this number.`;
    hand.textContent = 'New ticket';
    hand.disabled = false;
    setTimeout(load, still ? 0 : 650);   // the board changes when the ticket gets there
  });

  const plane = $('.desk__plane');
  const move = e => { const box = plane.getBoundingClientRect(); point(Math.min(scale.SPAN - 1, Math.max(0, Math.floor((e.clientX - box.left) / scale.right * (scale.end - scale.start) / DAY)))); };
  plane.addEventListener('pointermove', move);
  plane.addEventListener('pointerdown', move);
  plane.addEventListener('pointerleave', () => point(null));
  plane.addEventListener('blur', () => point(null));
  plane.addEventListener('keydown', e => {
    const last = scale.SPAN - 1, at = stop ?? last, to = {ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: last}[e.key];
    if (to !== undefined) { e.preventDefault(); point(Math.min(last, Math.max(0, to))); }
  });
  new ResizeObserver(() => chart()).observe(plane);
  document.querySelector('main').addEventListener('press', e => {   // the sheets of the press (js/press.js)
    const paper = e.detail.querySelector('.desk__plane'), root = el => parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize);
    chart(paper, root(paper) / root(plane));
  });

  /* The engraving: rosettes and a braid of fine lines, the kind that is hard to copy by hand and so marks a security. */
  function engrave() {
    const TAU = 2 * Math.PI, path = (count, at, width) => `<path stroke-width="${width}" d="M${Array.from({length: count + 1}, (_, i) => at(i / count).map(n => n.toFixed(1)).join(' ')).join('L')}"/>`;
    let s = '';
    for (let k = 0; k < 22; k++) s += path(420, t => { const a = t * TAU, swell = 26 + 30 * Math.abs(Math.sin(a * 3)); return [1200 * t, 66 + swell * Math.sin(a * 15 + k / 22 * TAU) * Math.cos(a * 1.5 + k / 22 * Math.PI)]; }, .55);
    for (const cx of [104, 1096]) for (let k = 0; k < 16; k++) s += path(260, t => { const a = t * TAU, r = 22 + k * 2.6 + (9 + k * .55) * Math.cos(12 * a + k * .42); return [cx + r * Math.cos(a), 66 + r * Math.sin(a)]; }, .6);
    return s;
  }
  $('.desk__engraving').innerHTML = engrave();
  const tick = () => { $('#desk-time').textContent = date(Date.now()) + ' ' + clock(Date.now()); };
  tick();
  setInterval(tick, 2e4);
  blank();
  head();
  show();
  Parkus.busy = Promise.all([load(), quote()]);   // the press waits for the numbers
  setInterval(() => { if (!document.hidden) quote(); }, 12e4);
})();
