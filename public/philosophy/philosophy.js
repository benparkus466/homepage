import { F, N, E, R } from './data.js';
import { P } from './positions/data.js';
const $ = s => document.querySelector(s), ids = Object.keys(N), map = $('#map'), web = $('#web'), card = $('#card'), narrow = matchMedia('(max-width:960px)');
$('#many').textContent = ids.length; const YEAR = [[1890, 0], [1910, .075], [1935, .13], [1948, .21], [1960, .41], [1970, .56], [1982, .79], [1990, .88], [2008, 1]];
const at = y => { let i = 1; while (YEAR[i][0] < y) i++; const [a, p] = YEAR[i - 1], [b, q] = YEAR[i]; return p + (q - p) * (y - a) / (b - a); };
let me = null, road = null, who = '', pos = {};

// ================================================================ the map
const lane = {}, btn = {};
for (const f in F) { const e = lane[f] = document.createElement('section'); e.className = 'lane'; e.innerHTML = `<h2>${F[f]}</h2>`; map.append(e); }
for (const id of ids.sort((a, b) => N[a][1] - N[b][1])) { const [n, y, a, f] = N[id], b = btn[id] = document.createElement('button'); b.innerHTML = `<i></i><span>${n}</span><small>${y}</small>`; b.title = `${a}, ${y}`; b.onclick = () => open(id); b.onpointerenter = () => { if (!narrow.matches) light(id); }; b.onpointerleave = () => { if (!narrow.matches) light(me); }; lane[f].append(b); }
function place() {
  if (narrow.matches) { for (const id of ids) btn[id].removeAttribute('style'); return; }
  const W = map.clientWidth, H = 25; let top = $('#years').offsetHeight; pos = {};
  for (const f in F) {
    const rows = []; for (const id of ids.filter(i => N[i][3] === f)) {
      const b = btn[id]; b.classList.remove('r'); const w = b.offsetWidth, x = 4 + at(N[id][1]) * (W - 12), r = x + w > W; b.classList.toggle('r', r); const l = r ? x + 8 - w : x, e = l + w; let k = 0; while ((rows[k] || []).some(([a, c]) => l < c + 16 && e > a - 16) || (k === 0 && l < 130)) k++; (rows[k] ||= []).push([l, e]);
      b.style.left = l + 'px'; b.style.top = 12 + k * H + 'px'; pos[id] = [x + 4, 12 + k * H + 12.5];
    }
    const h = 12 + rows.length * H + 14; lane[f].style.height = h + 'px'; for (const id of ids) if (N[id][3] === f) pos[id][1] += top; top += h + 1;
  }
  $('#years').innerHTML = [1900, 1920, 1940, 1950, 1960, 1970, 1980, 1990, 2000].map(y => `<span style="left:${8 + at(y) * (W - 12)}px">${y}</span>`).join(''); web.setAttribute('viewBox', `0 0 ${W} ${map.clientHeight}`); light(me);
}
const wire = ([a, b, t], on) => { const [x, y] = pos[a], [u, v] = pos[b], d = x - u, c = Math.abs(y - v) < 6 ? `M${x} ${y}C${x - d * .3} ${y - 14 - d * .06} ${u + d * .3} ${v - 14 - d * .06} ${u} ${v}` : `M${x} ${y}C${x - Math.max(30, d * .45)} ${y} ${u + Math.max(30, d * .45)} ${v} ${u} ${v}`; return `<path${on ? ` class="${t}"` : ''} d="${c}"/>`; };
function light(id) {
  const near = new Map(), path = road !== null ? R[road][1] : null; let on;
  if (id && !(path && id === me)) { on = E.filter(e => e[0] === id || e[1] === id); for (const [a, b, t] of on) near.set(a === id ? b : a, t); }
  else if (path) { on = E.filter(e => path.includes(e[0]) && path.includes(e[1])); for (const i of path) near.set(i, ''); }
  else if (who) { const own = ids.filter(i => N[i][2].includes(who)); on = E.filter(e => own.includes(e[0]) || own.includes(e[1])); for (const [a, b, t] of on) near.set(own.includes(a) ? b : a, t); for (const i of own) near.set(i, 'me'); }
  else on = [];
  map.classList.toggle('pick', !!(id || path || who)); map.classList.toggle('road', !!(path || who));
  for (const i of ids) { btn[i].className = (btn[i].classList.contains('r') ? 'r ' : '') + (i === id || (i === me && path) ? 'on me' : near.has(i) ? 'on ' + near.get(i) : ''); }
  if (!narrow.matches && pos[ids[0]]) web.innerHTML = E.filter(e => !on.includes(e)).map(e => wire(e)).join('') + on.map(e => wire(e, 1)).join('');
}

// ================================================================ the card
const sides = {}; for (const p of P) p.stops.forEach((s, i) => { if (s.idea) (sides[s.idea] ||= []).push([p, s, i]); });
const SAY = { x: ['Against', 'Against it'], b: ['Builds on', 'Built on it'], d: ['Differs from', 'Differs from it'] };
function open(id, still) {
  me = id; const [n, y, a, f, c, steps, work, link] = N[id], old = E.filter(e => e[0] === id), late = E.filter(e => e[1] === id).sort((p, q) => N[p[0]][1] - N[q[0]][1]), row = (e, k) => `<p class="e"><span class="${e[2]}">${SAY[e[2]][k]}</span> <button data-i="${e[k ? 0 : 1]}">${N[e[k ? 0 : 1]][0]}</button> ${N[e[k ? 0 : 1]][1]}. ${e[3]}</p>`;
  const path = road !== null ? R[road][1] : null, i = path ? path.indexOf(id) : -1;
  card.innerHTML = (i >= 0 ? `<div class="walk"><span>${i + 1} of ${path.length}</span><div><button data-go="${i - 1}"${i ? '' : ' disabled'}>Back</button><button data-go="${i + 1}"${i < path.length - 1 ? '' : ' disabled'}>Next</button></div></div>` : '') + `<p class="f">${F[f]}</p><h2 tabindex="-1">${n}</h2><p class="a">${a}, ${y}</p><p class="c">${c}</p><ol>${steps.map(s => `<li>${s}</li>`).join('')}</ol><p class="w"><a href="${link}" target="_blank" rel="noopener">${work}</a></p>` + (old.length ? '<h3>What it answers</h3>' + old.map(e => row(e, 0)).join('') : '') + (late.length ? '<h3>What came after</h3>' + late.map(e => row(e, 1)).join('') : '')
    + (sides[id] ? '<h3>The two sides</h3>' + sides[id].map(([p, s, i]) => `<p class="e"><a href="positions/#${p.id}-${i + 1}">${p.title || p.name.join(' and ').replace(/ and ./, m => m.toLowerCase())}</a> ${s.q}</p>`).join('') : '');
  if (narrow.matches) { btn[id].after(card); if (!still) btn[id].scrollIntoView({ block: 'start' }); } else if (card.parentElement !== $('main')) $('main').append(card);
  light(id); if (!still) history.replaceState(null, '', '#' + id);
}
card.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go !== undefined) open(R[road][1][+b.dataset.go]); else { const i = b.dataset.i; if (road !== null && !R[road][1].includes(i)) debate(null, i); else open(i); } if (!narrow.matches) { $('#card h2').focus({ preventScroll: true }); if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start' }); } };
function debate(k, id) { road = k; if (k !== null) { who = ''; $('#who').value = ''; } $('#routes').innerHTML = `<button data-k="" aria-pressed="${k === null}">All ideas</button>` + R.map(([t], i) => `<button data-k="${i}" aria-pressed="${k === i}">${t}</button>`).join(''); if (k !== null) open(R[k][1][0], narrow.matches); else if (id) open(id); else light(me); }
$('#routes').onclick = e => { const k = e.target.dataset.k; if (k === undefined) return; debate(k === '' ? null : +k); $(`#routes [data-k="${k}"]`).focus({ preventScroll: true }); };
const count = {}; for (const i of ids) for (const a of N[i][2].split(' and ')) (count[a] ||= []).push(i);
for (const a of Object.keys(count).filter(a => count[a].length > 1).sort((a, b) => a.split(' ').pop().localeCompare(b.split(' ').pop()))) $('#who').add(new Option(`${a} (${count[a].length})`, a));
$('#who').onchange = e => { who = e.target.value; const w = who; debate(null); who = w; if (who) { open(count[who][0], narrow.matches); me = null; light(null); } else light(me); };
document.addEventListener('keydown', e => { if (road === null || e.target.matches?.('select')) return; const i = R[road][1].indexOf(me) + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'); if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && R[road][1][i]) open(R[road][1][i]); });
let w = innerWidth; const fit = () => { place(); if (me && narrow.matches !== (card.parentElement !== $('main'))) open(me, true); }; addEventListener('resize', () => { if (w !== innerWidth) { w = innerWidth; fit(); } });
const h = location.hash.slice(1); debate(null); if (!narrow.matches || N[h]) open(N[h] ? h : 'sense', !N[h]); place(); document.fonts?.ready.then(place); addEventListener('hashchange', () => { const i = location.hash.slice(1); if (N[i] && i !== me) open(i); });
