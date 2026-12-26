import D from './fields.js?v=4'; import N from './places.js?v=4'; import {BELIEFS as B, SIGNS, LOGIC, html, parts, lexicon} from './logic.js?v=2';
const f = D.f, ids = Object.keys(f), $ = q => document.querySelector(q), net = $('#net'), NS = 'http://www.w3.org/2000/svg', make = (tag, at = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
net.setAttribute('viewBox', `0 0 ${N.box[0]} ${N.box[1] + 40}`); const lines = make('g'), grips = make('g'), names = make('g'); net.append(lines, grips, names);
const V = {}; for (const k of ids) { const [x, y] = N.pos[k], z = N.size[k], o = f[k], g = make('g', {tabindex: 0, class: o.lev ? '' : 'use'}), t = make('text', {class: 'name' + (z >= 20 ? ' big' : ''), 'font-size': z}); o.rows.forEach((r, i) => t.append(make('tspan', {x: 0, y: (i - (o.rows.length - 1) / 2) * z * 1.05 + z * .34}, r))); const note = make('text', {class: 'note'}), signs = make('g', {class: 'signs'}); signs.append(make('text', {class: 'halo'}), make('text')); g.append(t, note, signs); names.append(g); V[k] = {x, y, hx: x, hy: y, vx: 0, vy: 0, g, note, signs, foot: (o.rows.length - 1) / 2 * z * 1.05 + z * .34 + 16, held: !o.lev}; }
const L = []; const tie = (a, b, kind, text, by) => { const e = L.find(l => kind === 'told' && l.kind === kind && l.a === b && l.b === a)?.e ?? make('line', {class: kind}); lines.append(e); const p = V[a], q = V[b]; L.push({a, b, kind, text, by, e, p, q, rest: Math.hypot(p.x - q.x, p.y - q.y)}); };
for (const k of ids) for (const p in f[k].up) tie(k, p, 'less'); for (const [a, b, t, w] of N.theorems) tie(a, b, 'tie', t, w); for (const [a, b, t, w] of N.told) tie(a, b, 'told', t, w);
const edge = (v, dx, dy) => Math.min(dx > 0 ? v.r / dx : dx < 0 ? v.l / dx : 1, dy > 0 ? v.b / dy : dy < 0 ? v.t / dy : 1, 1);   // a line ends where a name begins
const paint = () => { for (const l of L) { const {p, q} = l, dx = q.x - p.x, dy = q.y - p.y, a = edge(p, dx, dy), b = 1 - edge(q, -dx, -dy), on = b > a ? 1 : 0; const at = [p.x + dx * a * on, p.y + dy * a * on, on ? p.x + dx * b : p.x, on ? p.y + dy * b : p.y]; for (const e of l.grip ? [l.e, l.grip] : [l.e]) ['x1', 'y1', 'x2', 'y2'].forEach((n, i) => e.setAttribute(n, at[i])); } for (const k of ids) V[k].g.setAttribute('transform', `translate(${V[k].x} ${V[k].y})`); };
// every line is a thread that resists being stretched or slackened, and no two names stand on the same place. The uses are fastened to the world and do not move
let hand = null, awake = 0, still = 0;
const size = k => { const v = V[k], b = v.g.getBBox(); v.l = b.x - 5; v.r = b.x + b.width + 5; v.t = b.y - 1; v.b = b.y + b.height + 1; }; ids.forEach(size);
function step() {
  let far = 0; for (const k of ids) { V[k].ox = V[k].x; V[k].oy = V[k].y; }
  for (const l of L) { const dx = l.q.x - l.p.x, dy = l.q.y - l.p.y, n = Math.hypot(dx, dy) || 1, s = (n - l.rest) / n * (l.kind === 'less' ? .035 : .05), x = dx * s, y = dy * s; l.p.vx += x; l.p.vy += y; l.q.vx -= x; l.q.vy -= y; }
  for (const k of ids) { const v = V[k]; if (v.held) { v.vx = v.vy = 0; continue; } if (hand?.k === k) { v.x = hand.x; v.y = hand.y; v.vx = v.vy = 0; continue; } v.vx = (v.vx + (v.hx - v.x) * .012) * .84; v.vy = (v.vy + (v.hy - v.y) * .012) * .84; v.x += v.vx; v.y += v.vy; }
  for (let n = 0; n < 3; n++) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const a = V[ids[i]], b = V[ids[j]], fa = a.held || hand?.k === ids[i], fb = b.held || hand?.k === ids[j]; if (fa && fb) continue;
    const x = Math.min(a.x + a.r - b.x - b.l, b.x + b.r - a.x - a.l), y = Math.min(a.y + a.b - b.y - b.t, b.y + b.b - a.y - a.t); if (x <= 0 || y <= 0) continue;
    const u = fa ? 0 : fb ? 1 : .5; if (y < x) { const d = a.y + a.t + a.b < b.y + b.t + b.b ? -y : y; a.y += d * u; b.y -= d * (1 - u); } else { const d = a.x + a.l + a.r < b.x + b.l + b.r ? -x : x; a.x += d * u; b.x -= d * (1 - u); } }
  for (const k of ids) far = Math.max(far, Math.abs(V[k].x - V[k].ox) + Math.abs(V[k].y - V[k].oy)); return far;
}
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function run() { step(); const d = step(); paint(); still = d < .03 && !hand ? still + 1 : 0; awake = still < 12 ? requestAnimationFrame(run) : 0; }
const wake = () => { still = 0; if (calm && !hand) { for (let i = 0; i < 400; i++) step(); paint(); } else awake ||= requestAnimationFrame(run); };
let given = null;
// a line that says something can be pointed at
for (const l of L) if (l.text && !L.some(o => o.e === l.e && o.grip)) { const e = l.grip = make('line', {class: 'grip', tabindex: 0, role: 'img', 'aria-label': L.filter(o => o.e === l.e).map(o => o.text).join('. ')}); e.onpointerenter = e.onfocus = () => { if (!hand && given === null) show(null, l.e); }; e.onpointerleave = e.onblur = () => { if (!hand) show(null); }; grips.append(e); }
// a belief, in words and below them in signs
B.forEach((b, i) => { const e = b.e = document.createElement('button'); e.type = 'button'; e.innerHTML = `<span>${b.t}</span>${html(b.f)}${lexicon(i)}`; e.setAttribute('aria-pressed', false); e.onclick = () => { given = given === i ? null : i; kind = null; tell(); show(null); wake(); }; $('#beliefs').append(e); });
$('#signs').innerHTML = LOGIC.map(([a, b]) => `<li>${html(a)} ${b}</li>`).join('');
// the three kinds of line. Pointing at one shows all of its kind
const KINDS = [['less', 'something is left out', 'Toward the middle something is left out, as on the map above. The lines from the edge say which fields a use needs.'], ['tie', 'a theorem needs both fields', 'Seventeen theorems that need both of the fields they join. Point at a black line to read one.'], ['told', 'each explains the other', '']]; let kind = null;
KINDS.forEach(([k, t]) => { const li = document.createElement('li'); li.innerHTML = `<button type="button" aria-pressed="false"><svg viewBox="0 0 44 8" aria-hidden="true"><line x1="0" y1="4.5" x2="44" y2="4.5"/></svg>${t}</button>`; const b = li.firstChild; b.onpointerenter = b.onfocus = () => { kind = k; show(null); }; b.onpointerleave = b.onblur = () => { kind = null; show(null); }; $('#lines').append(li); });
function tell() {   // what each field answers stands under its name, and the web makes room for it
  for (const i of ids) { const v = V[i], hit = given !== null && B[given].hit[i], [w, z] = hit || [[], []]; v.note.replaceChildren(...w.map((t, n) => make('tspan', {x: 0, y: v.foot + n * 14.5}, t)));
    for (const e of v.signs.children) e.replaceChildren(...z.map((t, n) => { const row = make('tspan', {x: 0, y: v.foot + w.length * 14.5 + 4 + n * 16}); let up = 0; for (const p of parts(t)) { const e = make('tspan', {dy: (up - p.up) * 4.5, ...(p.i && {'font-style': 'italic'}), ...(p.up && {'font-size': 10.5})}, p.t); up = p.up; row.append(e); } return row; })); size(i); }
}
const line = l => `${l.text}. <i class="by">${l.by}</i>`, full = l => `${line(l)}<span class="to">${html(SIGNS[l.a + ' ' + l.b])}</span>${lexicon(l.a + ' ' + l.b)}`;
function show(k, one) {
  for (const i of ids) V[i].g.classList.remove('on', 'me'); L.forEach(l => l.e.classList.remove('on')); B.forEach((b, i) => b.e.setAttribute('aria-pressed', i === given)); net.classList.toggle('pick', !!k || !!one || !!kind || given !== null); const say = $('#web .say'); say.className = 'say';
  const light = l => { l.e.classList.add('on'); lines.append(l.e); V[l.a].g.classList.add('on'); V[l.b].g.classList.add('on'); };
  if (one) {   // one line by itself, in words, in signs and with the lexicon
    const mine = L.filter(l => l.e === one); mine.forEach(light); say.classList.toggle('list', mine.length > 1); say.innerHTML = mine.map(l => `<span>${full(l)}</span>`).join('');
  } else if (k) {
    const mine = L.filter(l => l.a === k || l.b === k), hit = given !== null && B[given].hit[k]; V[k].g.classList.add('me'); mine.forEach(light);
    const said = mine.filter(l => l.text); if (hit) { const w = hit[0].join(' '); say.innerHTML = `<b>${f[k].name}.</b> ${w[0].toUpperCase() + w.slice(1)}. <span class="to">${hit[1].map(html).join(' ')}</span>${lexicon(given + ' ' + k)}`; return; }
    say.classList.toggle('list', said.length > 1); say.innerHTML = said.length ? said.map(l => `<span><b>${f[l.a === k ? l.b : l.a].name}.</b> ${line(l)}</span>`).join('') : `<b>${f[k].name}</b> hangs on ${mine.length} thread${mine.length > 1 ? 's' : ''}.${f[k].lev ? '' : ' It is fastened to the world, and so it does not move.'}`;
  } else if (kind) {
    const mine = L.filter(l => l.kind === kind); mine.forEach(light); say.classList.toggle('list', kind === 'told'); say.innerHTML = kind === 'told' ? mine.map(l => `<span>${line(l)}</span>`).join('') : KINDS.find(q => q[0] === kind)[2];
  } else if (given !== null) {
    const b = B[given]; for (const i in b.hit) { V[i].g.classList.add('on', 'me'); names.append(V[i].g); } L.forEach(l => { if (b.hit[l.a] && b.hit[l.b]) l.e.classList.add('on'); });
    say.innerHTML = `<b>${b.t}.</b> ${b.by} The first to feel it are in blue.<span class="to"><s>${html(b.f)}</s> ${html(b.g)}</span>${lexicon(given + ' now')}`;
  } else say.textContent = 'Quine saw knowledge as a web that touches the world only at its edge. Logic and mathematics hang in the middle. They hold because so much hangs on them, not because they are beyond doubt. Pull a name, point at a black line, or give up a belief.';
}
const narrow = matchMedia('(max-width:820px)'), at = e => { const m = net.getScreenCTM().inverse(); return [e.clientX * m.a + m.e, e.clientY * m.d + m.f]; };
for (const k of ids) { const g = V[k].g; g.onpointerenter = () => { if (!hand) show(k); }; g.onpointerleave = () => { if (!hand) show(null); }; g.onfocus = () => show(k); g.onblur = () => show(null);
  g.onpointerdown = e => { if (V[k].held || narrow.matches) return; e.preventDefault(); const [x, y] = at(e); hand = {k, x: V[k].x, y: V[k].y, dx: V[k].x - x, dy: V[k].y - y}; g.setPointerCapture(e.pointerId); wake(); };
  g.onpointermove = e => { if (hand?.k === k) { const [x, y] = at(e); hand.x = x + hand.dx; hand.y = y + hand.dy; } }; g.onpointerup = g.onpointercancel = () => { if (hand) { hand = null; wake(); } }; }
paint(); show(null); if (narrow.matches) { const n = net.parentElement; n.scrollLeft = (n.scrollWidth - n.clientWidth) / 2; } document.fonts?.ready.then(() => { ids.forEach(size); paint(); }); window.web_ = {show, V, L, B, ids, busy: () => awake, give: i => B[i].e.click()};
