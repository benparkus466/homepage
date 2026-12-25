// The valuation book (hq/value/). The asks are Parkus's, from the catalogue; the bids are the visitors', from
// worker/bids.js. A price that nobody has named is a dash. ?of=WORK-ID in the address chooses the work.
(() => {
  const desk = document.querySelector('.desk');
  if (!desk) return;
  const $ = s => desk.querySelector(s), $$ = s => [...desk.querySelectorAll(s)];
  // The tabs carry the four rights, from RIGHTS in build.py: {U: {right: 'service', name, covers, site?}, …}
  const RIGHTS = Object.fromEntries($$('.desk__tabs button').map(tab => [tab.dataset.letter, tab.dataset]));
  const DAY = 864e5, KST = 324e5, lines = $$('.desk__table tbody tr'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const money = cents => (cents / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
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
  function chart() {
    const plane = $('.desk__plane'), w = plane.clientWidth, h = plane.clientHeight, end = Date.now(), asksNow = asked(), bidsNow = trail();
    if (!w) return;
    const midnight = t => Math.floor((t + KST) / DAY) * DAY - KST, prices = [...asksNow, ...bidsNow].map(p => p[1]), most = Math.max(...prices, 1000) * 1.06, least = Math.min(...prices, most) * .9;
    const start = Math.min(midnight(end) - 29 * DAY, ...[...asksNow, ...bidsNow].map(p => midnight(p[0]))), SPAN = Math.round((midnight(end) - start) / DAY) + 1;   // never less than thirty days
    const rough = (most - least) / 5, power = 10 ** Math.floor(Math.log10(rough)), step = [1, 2, 2.5, 5, 10].find(n => n * power >= rough) * power;
    const low = Math.floor(least / step) * step, high = Math.ceil(most / step) * step;
    const edge = w - Math.max(64, money(high).length * 8.2 + 16), topY = 8, foot = h - 26, bottom = foot - 44;
    const x = t => +((t - start) / (end - start) * edge).toFixed(1), y = v => +(bottom - (v - low) / (high - low) * (bottom - topY)).toFixed(1);
    let s = '<defs><pattern id="desk-hatch" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M-1 1L1 -1M0 5L5 0M4 6L6 4"/></pattern></defs>';
    if (prices.length) for (let v = low; v <= high + step / 2; v += step) s += `<path class="grid" d="M0 ${y(v)}H${edge}"/><text class="price" x="${edge + 8}" y="${y(v)}" dy=".35em">${money(v)}</text>`;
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
    for (const [side, price, at] of flags) s += `<path class="flag flag--${side}" d="M${edge} ${at}l6 -10H${w}v20H${edge + 6}z"/><text x="${edge + 8}" y="${at}" dy=".35em">${money(price)}</text>`;
    s += `<g class="cursor" visibility="hidden"><path d="M0 ${topY}V${foot}"/><path class="flag" d="M-24 ${foot + 5}h48v20h-48z"/><text y="${h - 7}" text-anchor="middle"></text></g>`;
    plane.querySelector('svg').innerHTML = s;
    for (const t of plane.querySelectorAll('.price')) if (flags.some(f => Math.abs(f[2] - t.getAttribute('y')) < 18)) t.remove();   // under a flag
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

  function show() { board(); ticket(); run(); stop = null; chart(); }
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
    history.replaceState(null, '', '?of=' + work);
    show();
    load();
  }
  $('.desk__table').addEventListener('click', e => { const line = e.target.closest('tbody tr'); if (line) choose(line.dataset.work); });
  $('.desk__table').addEventListener('keydown', e => {
    const move = {ArrowDown: 1, ArrowUp: -1}[e.key], line = move && lines[lines.indexOf(e.target.closest('tr')) + move];
    if (line) { e.preventDefault(); choose(line.dataset.work); line.querySelector('button').focus(); }
  });
  $('.desk__tabs').addEventListener('click', e => { const tab = e.target.closest('button'); if (tab) { letter = tab.dataset.letter; show(); } });

  const form = $('.desk__order'), field = form.elements.price, stub = $('.desk__stub');
  const typed = () => Number(field.value.replace(/[\s,$]|USD/gi, ''));
  $('.desk__fill').addEventListener('click', e => {
    const at = e.target.closest('button')?.dataset.at;
    if (at) { field.value = money(at === 'bid' ? bidOf() : at === 'ask' ? askOf() : Math.round((bidOf() + askOf()) / 2)); field.focus(); }
  });
  field.addEventListener('blur', () => { if (typed() > 0) field.value = money(Math.round(typed() * 100)); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const price = typed(), cents = Math.round(price * 100), before = bidOf(), ask = askOf(), of = work, on = name(), button = form.querySelector('[type="submit"]');
    if (!(price > 0)) { stub.textContent = 'Type a number, such as 40 or 1,200.'; field.focus(); return; }
    button.disabled = true;
    stub.textContent = 'Sending';
    try {
      const answer = await fetch('/api/bids', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({work: of, right: claim(), price})});
      const taken = await answer.json();
      if (!answer.ok) throw taken;
      const place = ask && cents >= ask ? 'At the asked price' : before === null || cents > before ? 'Highest bid' : cents === before ? 'Joins the highest bid' : 'Below the highest bid', at = Date.now();
      stub.textContent = `No. ${taken.n} · ${on} · Buy · ${money(cents)}\n${date(at)} ${clock(at, true)}\n${place}`;
      field.value = '';
      await load();
    } catch (error) { stub.textContent = error?.error ?? 'The bid was not sent. Try again later.'; }
    button.disabled = false;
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
  new ResizeObserver(chart).observe(plane);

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
  stub.textContent = 'Buy · Limit\nOnly the number and the time are kept: no name, no address.';
  show();
  load();
})();
