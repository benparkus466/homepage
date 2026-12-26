import D from './fields.js?v=4';
const f = D.f, ids = Object.keys(f), $ = q => document.querySelector(q), map = $('#map'), TOP = 42, NS = 'http://www.w3.org/2000/svg';
const make = (tag, at = {}, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
map.setAttribute('preserveAspectRatio', 'xMinYMin'); map.setAttribute('viewBox', `0 0 ${D.W} ${Math.max(...ids.map(k => f[k].y)) + TOP + 20}`);
const scale = make('g', {class: 'scale'}); D.X.forEach((x, i) => scale.append(make('text', {x, y: 12}, i === 0 ? 'Use' : i === 1 ? '1 thing left out' : i)));
const lines = make('g', {class: 'lines'}), names = make('g'); map.append(scale, lines, names); lines.style.cursor = names.style.cursor = 'default';
const down = {}; for (const k of ids) for (const p in f[k].up) (down[p] ??= []).push(k);
for (const k of ids) {
  const o = f[k], x = D.X[o.lev], h = o.size * 1.04, g = o.g = make('g', {tabindex: 0, role: 'button', 'aria-label': o.name}), top = o.y + TOP - (o.rows.length - 1) * h / 2 + o.size * .35;
  const t = make('text', {class: 'name' + (o.size >= 24 ? ' big' : ''), 'font-size': o.size}); o.rows.forEach((r, i) => t.append(make('tspan', {x, y: top + i * h}, r))); g.append(t); names.append(g); const b = t.getBBox(); o.wide = b.width; o.box = b;
}
// a line runs from a field to the field that is left when something is taken away. Lines to the same far field share one lane
const edges = [];
for (const k of ids) for (const p in f[k].up) {
  const a = f[k], b = f[p]; let x = D.X[a.lev] + a.wide + 9, y = a.y + TOP, d = `M${x} ${y}`; const to = (u, v) => { const c = (u - x) * .5; d += `C${x + c} ${y} ${u - c} ${v} ${u} ${v}`; x = u; y = v; };
  for (let l = a.lev + 1; l < b.lev; l++) { const v = D.lane[p + '@' + l] + TOP, room = Math.max(...ids.filter(i => f[i].lev === l && Math.abs(f[i].y + TOP - v) < 60).map(i => f[i].wide), 40); to(D.X[l] - 6, v); d += `H${x = D.X[l] + room}`; }
  to(D.X[b.lev] - 9, b.y + TOP); const e = make('path', {d}); lines.append(e); edges.push({from: k, to: p, e});
}
// the way turns back: a dashed arrow runs from a field to the field in which it is explained itself
const arrow = (d, x, y, a) => { const e = make('g', {class: 'told'}), p = t => `${x - 9 * Math.cos(a + t)} ${y - 9 * Math.sin(a + t)}`; e.append(make('path', {d: `M${d}${x} ${y}`}), make('path', {d: `M${p(.42)}L${x} ${y}L${p(-.42)}`})); return e; };
{ const {cat, logic, set} = f, r = b => b.x + b.width, C = cat.box, L = logic.box, S = set.box, ly = logic.y + TOP - 6;
  for (const [k, p, ...a] of [['cat', 'logic', `${C.x + 70} ${C.y - 4}C${C.x + 70} ${L.y - 40} ${r(L) + 130} ${ly} `, r(L) + 10, ly, Math.PI], ['logic', 'set', `${L.x + 46} ${L.y - 2}C${L.x + 40} ${L.y - 40} ${S.x + 84} ${S.y - 50} `, S.x + 60, S.y - 1, Math.atan2(49, -24)]]) { const e = arrow(...a); lines.append(e); edges.push({from: k, to: p, e, told: true}); }
  const key = make('g', {class: 'key'}), x = D.X[7], y = map.viewBox.baseVal.height - 46; key.append(make('path', {d: `M${x} ${y}h44`}), make('text', {x: x + 56, y: y + 5}, 'something is left out'), arrow(`${x} ${y + 26}L`, x + 44, y + 26, 0), make('text', {x: x + 56, y: y + 31}, 'is itself explained in')); map.append(key); }
const TOLD = {cat: 'Its own rules are sentences of logic, so the way does not end here.', logic: 'When a sentence is true is explained with sets, so the way does not end here either.', set: 'Its own rules are sentences of logic.'};
const climb = (k, s = new Set([k])) => { for (const p in f[k].up) if (!s.has(p)) { s.add(p); climb(p, s); } return s; }, sink = (k, s = new Set([k])) => { for (const c of down[k] ?? []) if (!s.has(c)) { s.add(c); sink(c, s); } return s; };
const long = (a, b, seen = {}) => a === b ? [a] : seen[a] !== undefined ? seen[a] : seen[a] = Object.keys(f[a].up).map(p => long(p, b, seen)).filter(Boolean).sort((p, q) => q.length - p.length).map(w => [a, ...w])[0] ?? null;   // the way with the most steps from one field to another
const best = l => l.filter(Boolean).sort((a, b) => b.length - a.length)[0], ends = ids.filter(k => !Object.keys(f[k].up).length), starts = ids.filter(k => !down[k]);
const onward = k => long(k, 'cat') ?? best(ends.map(e => long(k, e))), through = k => [...(down[k] ? best(starts.map(s => long(s, k))) : [k]).slice(0, -1), ...onward(k)];
const lower = s => s[0].toLowerCase() + s.slice(1), all = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
let held = null, last = null;
function tell(way, me) {   // the way under the map, each step under its own column
  const z = map.getBoundingClientRect().width / D.W, s = Math.min(z, map.getBoundingClientRect().height / map.viewBox.baseVal.height);
  $('#way').replaceChildren(...way.map((k, i) => { const l = f[k].lev, next = way[i + 1] ? f[way[i + 1]].lev : D.X.length, e = document.createElement('div'), from = way[i - 1], u = from && f[from].up[k]; e.style.left = D.X[l] * s + 'px'; e.style.width = ((D.X[next] ?? D.W + 8) - D.X[l]) * s - 16 + 'px'; if (k === me) e.className = 'me';
    e.innerHTML = `<b>${f[k].name}</b>` + (Array.isArray(u) ? `<i>without ${u[0]}</i>keeps ${u[1]}<span>now also ${u[2]}</span>` : u ? u : f[k].lev ? f[k].what ?? '' : `<a href="#${k}">Try it</a>`); return e; }));
}
const narrow = matchMedia('(max-width:820px)');
function show(k) {
  last = k; map.classList.toggle('pick', !!k); for (const i of ids) f[i].g.classList.remove('on', 'me', 'way'); edges.forEach(e => e.e.classList.remove('on', 'way')); const say = $('#fields .say');
  if (!k) { say.textContent = 'Each line leaves something out. The further to the right, the less a field assumes, and the larger its name, the more of the uses on the left it covers.'; $('#way').innerHTML = '<div>Point at a name to follow it to the right, one step at a time.</div>'; return; }
  let on, me = [k], way;
  const line = held && held !== k ? long(held, k) ?? long(k, held) : null;
  if (held && held !== k && !line) {   // where two of them meet: the first field that covers both
    const a = climb(held), b = climb(k), both = [...a].filter(i => b.has(i)); let other;
    if (!both.length) { on = new Set([...a, ...b]); me = [held, k]; say.innerHTML = `<b>${f[held].name}</b> and <b>${lower(f[k].name)}</b> do not meet on this map.`; way = onward(held); tell(way, held); other = onward(k); }
    else { me = both.filter(i => f[i].lev === Math.min(...both.map(j => f[j].lev))); on = new Set([...a, ...b].filter(i => me.some(m => climb(i).has(m))));
    say.innerHTML = `${f[held].name} and ${lower(f[k].name)} first meet in <b>${all(me.map(i => lower(f[i].name)))}</b>.`; way = [...long(held, me[0]), ...onward(me[0]).slice(1)]; tell(way, me[0]); way = [...way.slice(0, way.indexOf(me[0]) + 1)]; other = long(k, me[0]); }
    edges.forEach(e => { const i = other.indexOf(e.from); if (i >= 0 && other[i + 1] === e.to && !e.told) e.e.classList.add('way'); }); other.forEach(i => f[i].g.classList.add('way'));
  } else {
    on = new Set([...climb(k), ...sink(k)]); const n = [...sink(k)].filter(i => !f[i].lev && i !== k).length;
    way = line ? [...(f[k].lev > f[held].lev ? line : through(k).slice(0, through(k).indexOf(k) + 1)), ...onward(line.at(-1)).slice(1)] : through(k); if (line && f[k].lev < f[held].lev) way = [...line, ...onward(line.at(-1)).slice(1)];
    say.innerHTML = f[k].lev ? `<b>${f[k].name}</b> looks at ${f[k].what}. ${n ? n === 18 ? 'It covers all 18 uses.' : `It covers ${n} of the 18 uses.` : 'None of the 18 uses needs it yet.'} ${TOLD[k] ?? ''}` : held === k ? `<b>${f[k].name}</b> is held. Point at another name to see where the two first meet, or along its lines to change the way.` : narrow.matches ? 'Choose a use. Each step leaves something out, and so reaches further.' : `<b>${f[k].name}</b>, and the longest way from there to the right. Click to hold the name and compare it with another.`; tell(way, k);
  }
  for (const i of on) f[i].g.classList.add('on'); way.forEach(i => f[i].g.classList.add('way')); me.forEach(i => f[i].g.classList.add('me'));
  for (const e of edges) { const i = way.indexOf(e.from); if (e.told ? me.includes(k) && (e.from === k || e.to === k) && (f[e.from].g.classList.add('on'), f[e.to].g.classList.add('on'), true) : on.has(e.from) && on.has(e.to)) { e.e.classList.add('on'); lines.append(e.e); } if (!e.told && i >= 0 && way[i + 1] === e.to) { e.e.classList.add('on', 'way'); } } lines.append(...edges.filter(e => e.e.classList.contains('way')).map(e => e.e));
}
for (const k of ids) { const g = f[k].g; g.onpointerenter = g.onfocus = () => show(k); g.onclick = e => { e.stopPropagation(); if (held) f[held].g.classList.remove('held'); held = held === k ? null : k; if (held) g.classList.add('held'); show(k); }; g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); g.onclick(e); } }; }
for (const k of ids) f[k].g.onpointerleave = () => { if (held && last !== held) show(held); };
const clear = () => { if (held) f[held].g.classList.remove('held'); held = null; show(null); };
map.onclick = clear; addEventListener('keydown', e => { if (e.key === 'Escape') clear(); }); addEventListener('resize', () => show(last)); show(null);
const which = $('#which'); for (const k of starts) if (!f[k].lev) which.append(new Option(f[k].name, k)); which.onchange = () => show(which.value); if (narrow.matches) show(which.value = 'scan');
window.map_ = {show, f, through, hold: k => { held = k; }};
