import { shell, calm, $, $$, num, pct, clamp, phone, el } from '../shell.js';
const STORY = [
  ['NOR', 'From 0.3% of new cars in 2010 to 97% in 2025. No other country has come this far.'],
  ['CHN', 'Six in ten of the world’s electric cars are sold here, 13.3 million in 2025.'],
  ['NPL', 'Petrol cars are taxed at up to 317%, electric ones far less. The share went from 10% to 74% within three years.'],
  ['VNM', 'Almost none in 2021, two in five new cars in 2025.'],
  ['ISL', 'In 2024 the tax exemption ended and a fee for each kilometre began. The share fell from 71% to 43%.'],
  ['KOR', 'The share fell two years in a row, then reached 11%, the highest so far.'],
];
const LIM = [0, 1, 5, 20, 50, 100], RAMP = [[.075, .115, .105], [.075, .20, .155], [.08, .30, .20], [.12, .47, .29], [.32, .72, .44], [.74, .97, .74]];
const ramp = v => { let i = 0; while (i < 4 && v > LIM[i + 1]) i++; const f = clamp((v - LIM[i]) / (LIM[i + 1] - LIM[i]), 0, 1); return RAMP[i].map((k, j) => k + (RAMP[i + 1][j] - k) * f).concat(.95); };
const X = await shell({ set: { english: true, mode: 2, day: 'fixed', lights: false, rivers: false, plain: true }, view: { lo: 88, la: 30 }, names: { small: 12, large: 34 } }), { G, S } = X; X.foot = 90;
const load = src => { const i = new Image(); i.src = src; i.onload = X.ask; return i; }, BIG = load('car.webp'), SMALL = load('car-small.webp');
await X.facts; const EV = X.EV, W = EV.OWID_WRL, E = Object.keys(EV).map(a => X.C.filter(c => c.a3 === a).sort((a, b) => b.pop - a.pop)[0]).filter(Boolean);
let v = 15, year = 15, pick = null, all = false;
const val = (r, t = v) => { if (!r) return null; const i = Math.min(15, Math.floor(t)), a = r[i], b = r[Math.min(15, i + 1)]; return a == null ? (t % 1 > .5 ? b : null) : b == null ? a : a + (b - a) * (t - i); };
const MAX = 13.3e6, size = n => Math.max(24, 180 * Math.sqrt(n / MAX)) * Math.sqrt(clamp(2.7 / G.view.range, 1, 5)) * (phone() ? .62 : 1);
const paint = () => X.tint(c => { const s = EV[c.a3]?.share && val(EV[c.a3].share); return s == null ? [.17, .18, .20, .72] : ramp(s); });
// ---- the cars stand on the globe, the large ones behind the small ones
let boxes = [];
X.over = () => { const P = X.pen, list = E.map(c => [c, val(EV[c.a3].sales)]).filter(k => k[1] > 0).sort((a, b) => b[1] - a[1]); boxes = [];
  for (const [c, n] of list) { const q = G.project(c.lo, c.la); if (!q.front || q.depth < .05) continue; const w = size(n) * clamp(q.depth * 3 + .3, 0, 1), im = w > 120 ? BIG : SMALL; if (!im.naturalWidth) continue; const h = w * im.naturalHeight / im.naturalWidth, t = S.names && G.nameAt?.get(c.id), x = q.x - w / 2, y = (t ? q.y - t[3] * .8 : q.y + h * .08) - h; P.globalAlpha = clamp(q.depth * 6, 0, 1); P.drawImage(im, x, y, w, h); P.globalAlpha = 1; boxes.push([c, x, y, w, h]); } };
const row = (a, b) => b == null ? '' : `<dt>${a}</dt><dd>${b}</dd>`, order = () => E.map(c => [c, EV[c.a3].share?.[year]]).filter(k => k[1] != null).sort((a, b) => b[1] - a[1]);
function bars(e) { return `<div class="bars" role="group" aria-label="Electric share of new cars by year">${e.share.map((q, i) => `<button type="button" data-y="${i}" style="--h:${((q || 0) / 100).toFixed(4)}"${i === year ? ' aria-current="true"' : ''} title="${2010 + i}: ${q == null ? 'no figure' : pct(q)}" aria-label="${2010 + i}: ${q == null ? 'no figure' : pct(q)}"></button>`).join('')}</div><p class="ends"><span>2010</span><span>Electric share of new cars</span><span>2025</span></p>`; }
function card() { const e = pick ? EV[pick.a3] : W, q = e?.share?.[year], o = order(), r = pick ? o.findIndex(k => k[0] === pick) + 1 : 0;
  $('#card').innerHTML = `<div class="name"><h2>${pick ? pick.s : 'World'}</h2>${pick ? `<span>${!S.english && pick.own && pick.own !== pick.s ? pick.own : ''}</span><button type="button" class="other" data-world>World</button>` : ''}</div>` + (e ? `<div class="big"><b>${q == null ? 'No figure' : pct(q)}</b><span>${q == null ? `for ${2010 + year}` : `of new cars in ${2010 + year} were electric`}</span></div>${bars(e)}<dl class="facts">${row('Electric cars sold', e.sales?.[year] == null ? null : num(e.sales[year]))}${row('Rank', r ? `${r} of ${o.length}` : null)}${row('Share of all cars in use', e.stock?.[year] == null ? null : pct(e.stock[year]))}</dl>` : '<p class="lead">The agency has no figures for this country.</p>'); }
function rank() { const o = order(), top = o[0][1]; $('#ranked').textContent = `Highest share in ${2010 + year}`; $('#rank').innerHTML = o.slice(0, all ? 99 : 10).map(([c, q]) => `<li><button type="button" data-id="${c.id}"${c === pick ? ' aria-pressed="true"' : ''}><b>${c.s}</b><span>${pct(q)}</span><i style="width:${(q / Math.max(top, 1) * 100).toFixed(1)}%"></i></button></li>`).join(''); $('#more').textContent = all ? 'Show ten' : `Show all ${o.length}`; $('#more').hidden = o.length <= 10; }
const hash = () => history.replaceState(null, '', `#${2010 + year}${pick ? '/' + pick.a3 : ''}`);
$('#own').onchange = e => { X.english(!e.target.checked); card(); };
const T = X.timeline({ min: 0, max: 15, step: 'any', value: 15, name: 'Year', speed: 1.5, ticks: 15, format: t => String(2010 + Math.round(t)), change: t => { v = t; paint(); const y = Math.round(t); if (y !== year) { year = y; card(); rank(); hash(); } } });
$('input', T.el).addEventListener('change', () => T.set(Math.round(T.value))); $('.play', T.el).addEventListener('click', () => { if (!T.on) T.set(Math.round(T.value)); });
function choose(c, fly) { pick = c; S.sel = c?.id || 0; card(); rank(); hash(); X.ask(); if (fly && c) X.fly(c.lo, c.la, clamp(c.r * .05, .55, 1.9)); }
X.click = (ll, x, y) => { const b = [...boxes].reverse().find(b => x > b[1] && x < b[1] + b[3] && y > b[2] && y < b[2] + b[4]); const c = b ? b[0] : ll && X.C[X.country(...ll) - 1]; const e = c && E.find(k => k.a3 === c.a3) || c; choose(e && e !== pick ? e : null); };
$('.side').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.y) { T.stop(); T.set(+b.dataset.y); } else if ('world' in b.dataset) { choose(null); X.ease({ range: X.fit(), tilt: 0, yaw: 0 }, 900); } else if (b.dataset.id) choose(X.C[b.dataset.id - 1], true); else if (b.dataset.a) { choose(E.find(c => c.a3 === b.dataset.a), true); T.set(0); T.play(); if (phone()) scrollTo({ top: 0, behavior: 'smooth' }); } else if (b.id === 'more') { all = !all; rank(); } });
$('#stories').innerHTML = STORY.map(([a, t]) => `<li><button type="button" data-a="${a}"><b>${X.by[a].s}</b><em>${t}</em></button></li>`).join('');
$('#scale').innerHTML = `<i style="background:linear-gradient(90deg, ${RAMP.map(c => `rgb(${c.map(k => Math.round(k * 255)).join(' ')})`).join()})"></i><p>${LIM.map(k => `<span>${k}</span>`).join('')}</p><p>Electric cars among all new cars, in %. Grey means no figure.</p>`;
const m = location.hash.match(/^#(\d{4})(?:\/(\w+))?/); if (m) { year = v = clamp(m[1] - 2010, 0, 15); pick = E.find(c => c.a3 === m[2]) || null; if (pick) Object.assign(G.view, { lo: pick.lo, la: pick.la }); S.sel = pick?.id || 0; } if (!m) { v = 0; year = 0; } T.set(v, true); paint(); card(); rank(); if (!m && !calm) setTimeout(() => { if (!T.on && v === 0) T.play(); }, 1600);
