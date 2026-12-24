import { P, COLS } from './data.js';
import { N } from '../data.js';
import { ROWS } from '../alliances/data.js';
const $ = s => document.querySelector(s), rows = $('#rows'), cols = $('#cols'), board = $('#board'), main = $('main'), narrow = matchMedia('(max-width:1180px)');
const by = Object.fromEntries(P.map(p => [p.id, p])), key = c => c.toLowerCase(), year = s => (s.y < 1400 ? 'about ' : '') + s.y, place = s => key(s.f) + ', ' + year(s), title = p => p.title || p.name.join(' or ').replace(/ or ./, m => m.toLowerCase());
let me = null; const ally = Object.fromEntries(ROWS.filter(r => r[4]).map(r => [r[4], r[2]]));

// ================================================================ the table of disputes and fields
const row = {}, head = {};
COLS.forEach((c, i) => { const b = head[key(c)] = document.createElement('button'); b.textContent = c === 'Mathematics' ? 'Maths' : c; b.style.left = (i + .5) / COLS.length * 100 + '%'; b.onclick = () => open(key(c)); cols.append(b); });
for (const p of P) {
  const e = row[p.id] = document.createElement('div'); e.className = 'row';
  e.innerHTML = `<button class="name"><span>${(p.name || [p.title]).map(n => `<em>${n}</em>`).join('')}<small>${[...new Set(p.stops.map(s => s.f))].join(', ')}</small></span></button><svg aria-hidden="true"></svg>` + p.stops.map((s, i) => `<button class="dot${s.how && s.how[0] !== null ? '' : ' start'}" data-i="${i}" title="${s.f}, ${year(s)}" aria-label="${title(p)}: ${s.f}, ${year(s)}"><i>${i + 1}</i></button>`).join('');
  e.onclick = v => { const d = v.target.closest('.dot'); open(p.id, d ? +d.dataset.i : null); }; rows.append(e);
}
function draw() {
  if (narrow.matches) return; const left = cols.offsetLeft - rows.offsetLeft, w = cols.offsetWidth / COLS.length, Y = 27;
  for (const p of P) {
    const xs = p.stops.map((s, i) => { const same = p.stops.map((t, j) => j).filter(j => p.stops[j].f === s.f); return left + (COLS.indexOf(s.f) + .5) * w + (same.indexOf(i) - (same.length - 1) / 2) * 22; });
    row[p.id].querySelectorAll('.dot').forEach((d, i) => { d.style.left = xs[i] + 'px'; d.style.top = Y + 'px'; });
    row[p.id].querySelector('svg').innerHTML = p.stops.map((s, i) => { if (!s.how || s.how[0] === null) return ''; const a = xs[s.how[0]], b = xs[i], h = Math.min(30, 13 + Math.abs(a - b) * .055); return `<path class="${s.how[1]}" d="M${a} ${Y - 5}C${a + (b - a) * .18} ${Y - h} ${b - (b - a) * .18} ${Y - h} ${b} ${Y - 5}"/>`; }).join('');
  }
}

// ================================================================ the board
const HOW = { b: 'From', d: 'Compare' };
const side = ([n, t, who], c) => `<div class="${c}"><h4>${n}</h4><p>${t}</p>${who ? `<p class="who">${who}</p>` : ''}</div>`;
const stop = (p, s, i, field) => {
  const [from, kind, text] = s.how || [];
  const how = !s.how ? '' : from === null ? `<p class="how o"><b>${text.split('. ')[0]}.</b> ${text.split('. ').slice(1).join('. ')}</p>` : `<p class="how ${kind}"><b>${HOW[kind]} <button data-to="${p.id}-${from + 1}">${place(p.stops[from])}</button></b> ${text}</p>`;
  return `<section class="stop" id="${p.id}-${i + 1}">${field ? '' : how}<p class="f">${field ? `${year(s)[0].toUpperCase() + year(s).slice(1)}, <button data-to="${p.id}-${i + 1}">${title(p)}</button>` : `${s.f}, ${year(s)}`}</p><h3 tabindex="-1">${s.q}</h3><div class="sides">${side(s.l, 'l')}${side(s.r, 'r')}</div><p class="w"><a href="${s.w[1]}" target="_blank" rel="noopener">${s.w[0]}</a>${s.idea ? `<a href="../#${s.idea}">Its argument: ${N[s.idea][0]}</a>` : ''}${ally[`${p.id}-${i + 1}`] ? `<a href="../alliances/#${ally[`${p.id}-${i + 1}`]}">What goes with each side</a>` : ''}</p></section>`;
};
function open(id, i = null, still) {
  me = id; const p = by[id], f = p ? null : COLS.find(c => key(c) === id), list = p ? null : P.flatMap(q => q.stops.map((s, k) => [q, s, k])).filter(([, s]) => s.f === f).sort((a, b) => a[1].y - b[1].y);
  main.classList.add('pick'); for (const k in head) head[k].setAttribute('aria-pressed', k === id);
  for (const q of P) { row[q.id].classList.toggle('on', q === p); row[q.id].querySelectorAll('.dot').forEach((d, k) => d.classList.toggle('on', q === p || q.stops[k].f === f)); }
  board.innerHTML = p ? `<h2 tabindex="-1">${p.name ? `<span class="l">${p.name[0]}</span><span class="r">${p.name[1]}</span>` : p.title}</h2><p class="q">${p.q}</p><p class="lead">${p.lead}</p>` + p.stops.map((s, k) => stop(p, s, k)).join('')
    : `<h2 tabindex="-1">${f}</h2><p class="lead">${list.length} questions in order of time. Pick a name to follow the dispute into other fields.</p>` + list.map(([q, s, k]) => stop(q, s, k, true)).join('');
  if (narrow.matches) (p ? row[id] : cols).after(board); else if (board.parentElement !== main) main.append(board);
  if (still) return; history.replaceState(null, '', '#' + id + (i === null ? '' : '-' + (i + 1)));
  if (i !== null) go(i); else if (narrow.matches) (p ? row[id] : board).scrollIntoView({ block: 'start' }); else if (board.getBoundingClientRect().top < 0) main.scrollIntoView({ block: 'start' });
}
const go = i => { const s = $(`#${me}-${i + 1}`); if (!s) return; s.querySelector('h3').focus({ preventScroll: true }); s.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
const read = h => { const [, id, n] = h.match(/^#?([a-z]+)(?:-(\d+))?$/) || []; return by[id] || head[id] ? [id, n && by[id] && by[id].stops[n - 1] ? n - 1 : null] : null; };
board.onclick = e => { const t = e.target.dataset.to; if (t) { const [id, i] = read(t); if (id === me) go(i); else open(id, i); } };
document.addEventListener('keydown', e => { const d = (e.key === 'ArrowDown') - (e.key === 'ArrowUp'); if (!d || narrow.matches || !e.target.classList?.contains('name')) return; const i = P.findIndex(p => p.id === me) + d; if (P[i]) { e.preventDefault(); open(P[i].id); row[P[i].id].querySelector('.name').focus({ preventScroll: true }); } });
let w = innerWidth; addEventListener('resize', () => { if (w === innerWidth) return; w = innerWidth; draw(); if (me) open(me, null, true); });
draw(); document.fonts?.ready.then(draw);
const h = read(location.hash); if (h) open(...h); else if (!narrow.matches) open('internalism', null, true);
addEventListener('hashchange', () => { const n = read(location.hash); if (n) open(...n); });
