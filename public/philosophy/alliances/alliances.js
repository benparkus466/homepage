import { A, ROWS, W } from './data.js';
import { C, L } from './survey.js';
import { N } from '../data.js';
const $ = s => document.querySelector(s), ids = Object.keys(A), card = $('#card'), main = $('main'), narrow = matchMedia('(max-width:1060px)'), kids = id => ids.filter(k => A[k].up === id);
const rowOf = {}, other = {}; for (const r of ROWS) { other[r[2]] = r[3]; other[r[3]] = r[2]; } const top = id => A[id].up ? top(A[id].up) : id; for (const id of ids) rowOf[id] = ROWS.find(r => r[2] === top(id) || r[3] === top(id));
let me = null;

// ================================================================ what follows, what is ruled out, what is held together
const under = (id, all) => kids(id).flatMap(k => all || A[k].sure ? [k, ...under(k, all)] : []);
const commits = id => { const out = new Set([id]); for (const k of out) { if (A[k].up && A[k].sure) out.add(A[k].up); for (const [a, t, b] of W) if (a === k && t === 'yes') out.add(b); } return out; };
const COM = Object.fromEntries(ids.map(id => [id, commits(id)])), NO = W.filter(w => w[1] === 'no');
const clash = (a, b) => [...COM[a]].some(s => COM[b].has(other[s]) || NO.some(([x, , y]) => x === s && COM[b].has(y) || y === s && COM[b].has(x)));
function both(a, b) { // the survey: correlation, share of b among those who hold a and among the others
  const p = A[a].key, q = A[b].key; if (!p || !q) return null; const k = p.replace('-', ''), l = q.replace('-', ''); if (k === l) return null;
  let r, n; if (C[`${k} ${l}`]) { const [c, w, x, y, z] = C[`${k} ${l}`]; r = c; n = [[z, x], [y, w]]; } else if (C[`${l} ${k}`]) { const [c, w, x, y, z] = C[`${l} ${k}`]; r = c; n = [[z, y], [x, w]]; } else return null; // n[a holds][b holds]
  if (p[0] === '-') { r = -r; n = [n[1], n[0]]; } if (q[0] === '-') { r = -r; n = n.map(([x, y]) => [y, x]); }
  return { r, of: n[1][1] / (n[1][0] + n[1][1]), rest: n[0][1] / (n[0][0] + n[0][1]), n: n.flat().reduce((x, y) => x + y) };
}
function tie(a, b) { // the class of box b when a is picked
  if (a === b) return 'me'; if (COM[a].has(b)) return 'yes'; if (clash(a, b)) return 'no';
  const s = both(a, b), v = s ? Math.abs(s.r) : 0, w = W.find(([x, t, y]) => (t === 'for' || t === 'not') && (x === a && y === b || x === b && y === a));
  if (v >= .1) return (s.r > 0 ? 'b' : 'r') + (v >= .3 ? 3 : v >= .2 ? 2 : 1); return !s && w ? (w[1] === 'for' ? 'b1' : 'r1') : '';
}

// ================================================================ the boxes
const box = {};
const make = id => { const e = box[id] = document.createElement('div'); e.dataset.i = id; e.innerHTML = `<button>${A[id].name}</button>`; for (const k of kids(id)) e.append(make(k)); return e; };
ROWS.forEach((r, i) => { const e = document.createElement('div'); e.className = 'row' + (ROWS[i - 1]?.[0] !== r[0] ? ' new' : ''); e.innerHTML = `<p>${ROWS[i - 1]?.[0] !== r[0] ? r[0] : ''}</p>`; e.append(make(r[2]), make(r[3])); $('#rows').append(e); });
$('#rows').onclick = e => { const b = e.target.closest('.box'); if (b) open(b.dataset.i); };

// ================================================================ the two directions
const spot = ids.filter(id => A[id].key && L[A[id].key.replace('-', '')]).map(id => { const s = A[id].key[0] === '-' ? -1 : 1, [x, y] = L[A[id].key.replace('-', '')]; return { id, x: x * s, y: y * s }; });
function chart() {
  const small = innerWidth < 560, W0 = $('#chart').clientWidth, H = small ? 560 : Math.min(720, Math.max(520, W0 * .52)), fs = small ? 12.5 : 15, sx = (W0 / 2 - (small ? 62 : 150)) / .72, sy = (H / 2 - 34) / .7, X = x => W0 / 2 + x * sx, Y = y => H / 2 - y * sy;
  const done = [[W0 / 2 - 90, 0, 180, 18], [W0 / 2 - 90, H - 18, 180, 18]], hit = r => done.some(d => r[0] < d[0] + d[2] && d[0] < r[0] + r[2] && r[1] < d[1] + d[3] && d[1] < r[1] + r[3]), cx = document.createElement('canvas').getContext('2d');
  const list = spot.filter(p => !small || !A[p.id].up); for (const p of list) done.push([X(p.x) - 6, Y(p.y) - 6, 12, 12]);
  const g = list.sort((a, b) => !!A[a.id].up - !!A[b.id].up || Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y)).map(p => {
    const kid = !!A[p.id].up; cx.font = `${kid ? 13.5 : fs}px Helvetica,Arial`; const w = cx.measureText(A[p.id].name).width + 5, h = fs + 3, x = X(p.x), y = Y(p.y), right = [x + 9, y - h / 2, w, h, 'start', x + 9], left = [x - 9 - w, y - h / 2, w, h, 'end', x - 9], mid = d => [x - w / 2, y + d - h / 2, w, h, 'middle', x], sh = (r, d) => [r[0], r[1] + d, ...r.slice(2)];
    const base = p.x >= 0 ? [right, left] : [left, right], all = [...base, mid(-16), mid(16), ...[9, -9, 14, -14].flatMap(d => base.map(r => sh(r, d))), mid(-27), mid(27)], r = all.find(r => r[0] > -4 && r[0] + r[2] < W0 + 4 && !hit(r)); if (!r) return kid ? '' : `<g data-i="${p.id}"><circle cx="${x}" cy="${y}" r="4.5"/><title>${A[p.id].name}</title></g>`; done.push(r);
    return `<g data-i="${p.id}" class="${kid ? 'kid' : ''}"><circle cx="${x}" cy="${y}" r="4.5"/><text x="${r[5]}" y="${r[1] + h * .77}" text-anchor="${r[4]}">${A[p.id].name}</text></g>`;
  }).join('');
  $('#chart').innerHTML = `<svg viewBox="0 0 ${W0} ${H}" role="img" aria-label="Positions arranged by who holds them"><path class="ax" d="M0 ${H / 2}H${W0}M${W0 / 2} 22V${H - 22}"/><line class="op"/>${small ? '' : `<text class="end" x="0" y="${H / 2 - 8}">Facts of every kind</text><text class="end" x="${W0}" y="${H / 2 - 8}" text-anchor="end">Nature is enough</text>`}<text class="end" x="${W0 / 2}" y="13" text-anchor="middle">Inside the person</text><text class="end" x="${W0 / 2}" y="${H - 4}" text-anchor="middle">Outside the person</text>${g}</svg>`;
  chart.at = Object.fromEntries(list.map(p => [p.id, [X(p.x), Y(p.y)]])); paint();
}
$('#chart').onclick = e => { const g = e.target.closest('g'); if (g) open(g.dataset.i, true); };
function paint() {
  for (const id of ids) box[id].className = ('box ' + (A[id].up && !A[id].sure ? 'half ' : '') + (me ? tie(me, id) : '')).trim();
  document.querySelectorAll('#chart g').forEach(g => { const t = me ? tie(me, g.dataset.i) : ''; g.setAttribute('class', (A[g.dataset.i].up ? 'kid ' : '') + (t === 'me' ? 'c-me' : t === 'yes' || t[0] === 'b' ? 'c-b' : t === 'no' || t[0] === 'r' ? 'c-r' : '')); });
  const a = me && chart.at?.[me], b = me && chart.at?.[other[top(me)]], l = $('#chart .op'); if (l) { if (a && b && !A[me].up) { l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]); l.style.display = ''; } else l.style.display = 'none'; }
}

// ================================================================ the card
const link = id => `<button data-i="${id}">${A[id].name}</button>`, and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1), pc = x => Math.round(x * 100) + '%';
function open(id, still) {
  me = id; const a = A[id], [field, q, , , stop] = rowOf[id], sub = kids(id), sure = sub.filter(k => A[k].sure), some = sub.filter(k => !A[k].sure), mine = COM[id];
  const follow = [...mine].filter(k => k !== id).map(k => [k, W.find(w => w[1] === 'yes' && w[2] === k && mine.has(w[0]))?.[3]]).filter(([, y]) => y), out = ROWS.flatMap(r => [r[2], r[3]]).filter(k => clash(id, k));
  const talk = W.filter(([x, t, y]) => (t === 'for' || t === 'not') && (x === id || y === id)).sort((x, y) => (x[1] === 'not') - (y[1] === 'not'));
  const kin = new Set([...mine, ...under(id, true), a.up]), held = ids.filter(k => !kin.has(k) && !clash(id, k)).map(k => [k, both(id, k)]).filter(([, s]) => s && s.r >= .1).sort((x, y) => y[1].r - x[1].r).slice(0, 8);
  card.innerHTML = `<p class="f">${field}. ${q}</p><h2 tabindex="-1">${a.name}</h2><p class="c">${a.claim}</p>`
    + (a.up || sub.length ? '<h3>Kinds</h3>' + (a.up ? `<p class="n">${a.sure ? 'It is' : 'It is usually, but not by definition,'} a kind of ${link(a.up)}.</p>` : '') + (sure.length ? `<p class="n">It includes ${and(sure.map(link))}.</p>` : '') + (some.length ? `<p class="n">${sure.length ? 'Usually also' : 'It usually includes'} ${and(some.map(link))}, though not by definition.</p>` : '') : '')
    + (follow.length || out.length ? '<h3>What follows</h3>' + follow.map(([k, y]) => `<p class="e"><span class="b">Then also</span> ${link(k)}. ${y}</p>`).join('') + (out.length ? `<p class="e"><span class="x">Rules out</span> ${and(out.map(link))}.</p>` : '') : '')
    + (talk.length ? '<h3>What speaks for what</h3>' + talk.map(([x, t, y, why]) => `<p class="e">${t === 'not' ? `<span class="x">Hard to combine with</span> ${link(x === id ? y : x)}` : x === id ? `<span class="b">Speaks for</span> ${link(y)}` : `<span class="b">Supported by</span> ${link(x)}`}. ${why}</p>`).join('') : '')
    + (a.key ? '<h3>What the same people believe</h3>' + (held.length ? `<p class="s"><i class="dotm"></i>of those who hold it, <i class="doto"></i>of the others</p>` + held.map(([k, s]) => `<div class="m">${link(k)}<span class="scale" title="${pc(s.of)} of those who hold it, ${pc(s.rest)} of the others. ${s.n.toLocaleString('en')} answers."><u style="left:${Math.min(s.of, s.rest) * 100}%;width:${Math.abs(s.of - s.rest) * 100}%"></u><i class="o" style="left:${s.rest * 100}%"></i><i style="left:${s.of * 100}%"></i></span><b>${pc(s.of)}</b><small>${pc(s.rest)}</small></div>`).join('') : '<p class="s">Those who hold it do not stand out in any other dispute on this page.</p>') : '<h3>What the same people believe</h3><p class="s">The survey did not ask about this position.</p>')
    + (stop || a.idea ? `<p class="go">${a.idea ? `<a href="../#${a.idea}">Its argument: ${N[a.idea][0]}</a>` : ''}${stop ? `<a href="../positions/#${stop}">The two sides of this dispute</a>` : ''}</p>` : '');
  if (narrow.matches) { box[id].closest('.row').after(card); if (!still) box[id].closest('.row').scrollIntoView({ block: 'start' }); } else if (card.parentElement !== main) main.append(card);
  paint(); if (still !== 'start') history.replaceState(null, '', '#' + id);
}
card.onclick = e => { const i = e.target.dataset.i; if (!i) return; open(i); if (!narrow.matches) { $('#card h2').focus({ preventScroll: true }); if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' }); } };
let w = innerWidth; addEventListener('resize', () => { if (w === innerWidth) return; w = innerWidth; chart(); if (me) open(me, 'start'); });
const h = location.hash.slice(1); chart(); document.fonts?.ready.then(chart); if (A[h]) open(h); else if (!narrow.matches) open('mreal', 'start'); else paint(); addEventListener('hashchange', () => { const i = location.hash.slice(1); if (A[i] && i !== me) open(i); });
