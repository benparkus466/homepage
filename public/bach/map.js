import { player } from './bach.js';
import { MAP } from './map-data.js';
const $ = s => document.querySelector(s), cv = $('#map'), TAU = 2 * Math.PI, ink = '#111', blue = '#1f4bff', { COL, LINE, secAt, quiet } = player;
const HOW = {
  chords: 'Every dot is a chord. Close relatives lie next to each other, and the home chord is at the top. The bigger the dot, the longer the piece stays there. The coloured marks at the edge are the notes that sound now. Click a chord to jump to the next place where it sounds. Every harmony is rounded to the nearest of 24 chords.',
  returns: 'The whole piece runs once around the circle, starting at the top. A band joins two passages that are the same, at the same height or moved up or down. While one of them plays, a dot runs along in the other. Click a band to jump from one passage to the other.' };
const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'], FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'], MINOR = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
let view = 'chords', P, M, S = 0, d = 1, g, size = '', seen = '', hits = [], rings;
const major = c => c < 12 ? c : (c + 3) % 12, fifth = r => ((r - major(M.home)) * 7 % 12 + 12) % 12, label = c => c > 11 ? MINOR[c - 12] + 'm' : (M.flat ? FLAT : c === 1 || c === 6 ? SHARP : FLAT)[c], full = c => label(c).replace('m', '') + (c > 11 ? ' minor' : ' major');
const at = (r, a) => [S / 2 + r * Math.cos(a), S / 2 + r * Math.sin(a)], clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, 0)}`, dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };

// what a piece needs once: how long it stays on each chord, and how often it goes from one to another
function prepare() {
  M = { ...MAP[P.id] }; M.flat = [5, 10, 3, 8, 1].includes(major(M.home)); M.seg = M.chords.map(([b, c], i) => ({ b, e: M.chords[i + 1]?.[0] ?? P.end, c, s: secAt(b), z: secAt(M.chords[i + 1]?.[0] ?? P.end) }));
  M.time = Array(24).fill(0); M.count = Array(24).fill(0); M.way = {}; M.seg.forEach((x, i) => { M.time[x.c] += x.z - x.s; M.count[x.c]++; if (i) { const k = [M.seg[i - 1].c, x.c].sort((a, b) => a - b).join(); M.way[k] = (M.way[k] || 0) + 1; } }); M.most = Math.max(...M.time);
  M.bands = M.back.map(([a, b, l, up]) => ({ a, b, l, up })); rings = null;
}
function fit() { const w = cv.clientWidth; d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d)) { cv.width = cv.height = Math.round(w * d); rings = null; } S = w; g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, S, S); }

// ================================================================ chords: 24 places, and the way of the music between them
const place = c => at(S * (c < 12 ? S < 480 ? .33 : .35 : .205), fifth(major(c)) / 12 * TAU - TAU / 4), radius = s => s ? Math.max(3.5, Math.sqrt(s / M.most) * S * .042) : 0;
const bend = (a, b) => { const [x, y] = place(a), [u, v] = place(b), m = .45; return [x, y, S / 2 + ((x + u) / 2 - S / 2) * m, S / 2 + ((y + v) / 2 - S / 2) * m, u, v]; };
const curve = (a, b) => { const [x, y, p, q, u, v] = bend(a, b); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(p, q, u, v); g.stroke(); };
function chords(b, sec) {
  let i = M.seg.findIndex(x => b < x.e); if (i < 0) i = M.seg.length - 1; const now = M.seg[i], next = M.seg[i + 1], been = Array(24).fill(0); M.seg.forEach((x, k) => { if (k <= i) been[x.c] += Math.min(sec, x.z) - x.s; });
  g.lineCap = 'round'; for (const [k, n] of Object.entries(M.way)) { const [a, c] = k.split(',').map(Number); g.strokeStyle = '#e7e7e7'; g.lineWidth = 1 + Math.sqrt(n) * 1.1; curve(a, c); }
  for (let k = Math.max(1, i - 11); k <= i; k++) { const f = 1 - (i - k) / 12; g.strokeStyle = `rgba(31,75,255,${(f * f * .85).toFixed(3)})`; g.lineWidth = 1.5 + 2.5 * f; curve(M.seg[k - 1].c, M.seg[k].c); }
  g.font = `${S < 480 ? 13 : 16}px Helvetica,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; hits = [];
  for (let c = 0; c < 24; c++) {
    const [x, y] = place(c), R = radius(M.time[c]), on = c === now.c, a = fifth(major(c)) / 12 * TAU - TAU / 4, far = (c < 12 ? 1 : -1) * (Math.max(R, 4) + (S < 480 ? 11 : 15)); if (R) dot(x, y, R, '#d9d9d9'); else dot(x, y, 2, '#ddd'); if (been[c]) dot(x, y, Math.sqrt(been[c] / M.time[c]) * R, on ? blue : ink);
    if (on) { g.strokeStyle = blue; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R + 4, 0, TAU); g.stroke(); } g.fillStyle = on ? blue : R ? ink : '#bbb'; if (on || c === M.home) g.font = g.font.replace(/^(bold )?/, 'bold '); g.fillText(label(c), x + far * Math.cos(a), y + far * Math.sin(a)); g.font = g.font.replace('bold ', ''); if (R) hits.push([x, y, Math.max(R + 6, 16), c]);
  }
  // the traveller leaves shortly before the next chord
  let head = place(now.c); if (next) { const t = Math.min(.42, (now.z - now.s) * .5), f = Math.max(0, (sec - (now.z - t)) / t), e = f * f * (3 - 2 * f), [x, y, p, q, u, v] = bend(now.c, next.c); head = [(1 - e) ** 2 * x + 2 * e * (1 - e) * p + e * e * u, (1 - e) ** 2 * y + 2 * e * (1 - e) * q + e * e * v]; } dot(...head, 7, '#fff'); dot(...head, 5, blue);
  // the notes that sound now
  g.strokeStyle = '#ddd'; g.lineWidth = 1; g.beginPath(); g.arc(S / 2, S / 2, S * .452, 0, TAU); g.stroke(); const here = {};
  player.now.V.forEach((v, k) => { if (quiet(v)) return; for (const n of v.n) { if (n.t > b) break; if (n.e > b && (player.now.on || n.t === b)) { const q = n.p % 12, j = here[q] = (here[q] ?? -1) + 1; dot(...at(S * (.452 + .017 * j), fifth(q) / 12 * TAU - TAU / 4), S * .0095 + 2, COL[k]); } } });
  const visit = M.seg.filter((x, k) => k <= i && x.c === now.c).length; return `<b>${full(now.c)}</b>${now.c === M.home ? ', home' : ''}<br>Visit ${visit} of ${M.count[now.c]}`;
}

// ================================================================ returns: the piece bent into a circle
const GAP = .05, turn = s => -TAU / 4 + GAP + s / P.sec * (TAU - 2 * GAP), r0 = () => S * .315, r1 = () => S * .485;
function ring(pale) { const c = document.createElement('canvas'); c.width = c.height = cv.width; const o = c.getContext('2d'); o.scale(d, d); o.lineWidth = Math.max(1.6, (r1() - r0()) / (P.hi - P.lo + 1) * .85); player.now.V.forEach((v, k) => { o.strokeStyle = quiet(v) ? '#e6e6e6' : pale ? LINE[k] : COL[k]; for (const n of v.n) { const a = turn(secAt(n.t)), z = turn(secAt(n.e)); o.beginPath(); o.arc(S / 2, S / 2, r0() + 5 + (n.p - P.lo) / (P.hi - P.lo) * (r1() - r0() - 8), a, Math.max(a + .0012, z - .0008)); o.stroke(); } }); return c; }
function band(x) { const a0 = turn(secAt(x.a)), a1 = turn(secAt(Math.min(P.end, x.a + x.l))), b0 = turn(secAt(x.b)), b1 = turn(secAt(Math.min(P.end, x.b + x.l))), R = r0() - 3, p = new Path2D, pull = R * Math.max(0, 1 - Math.abs(Math.sin((b0 + b1 - a0 - a1) / 4)) * 1.15), m = (u, v) => at(pull, (u + v) / 2); p.arc(S / 2, S / 2, R, a0, a1); p.quadraticCurveTo(...m(a1, b0), ...at(R, b0)); p.arc(S / 2, S / 2, R, b0, b1); p.quadraticCurveTo(...m(b1, a0), ...at(R, a0)); p.closePath(); return p; }
function returns(b, sec) {
  const muted = player.now.V.map(v => +quiet(v)).join(''); if (!rings || rings.muted !== muted) rings = { muted, pale: ring(true), deep: ring(false), bands: M.bands.map(band) };
  const live = []; M.bands.forEach((x, i) => { const inA = b >= x.a && b < x.a + x.l, inB = b >= x.b && b < x.b + x.l; if (inA || inB) live.push([x, i, inA ? x.b + b - x.a : x.a + b - x.b]); else { g.fillStyle = `rgba(17,17,17,${((x.up ? .05 : .11) * Math.min(1, 16 / M.bands.length)).toFixed(3)})`; g.fill(rings.bands[i]); } });
  for (const [x, i] of live) { g.fillStyle = `rgba(31,75,255,${(.24 / Math.sqrt(live.length)).toFixed(3)})`; g.fill(rings.bands[i]); g.strokeStyle = blue; g.lineWidth = 1.2; g.stroke(rings.bands[i]); }
  const a = turn(sec); g.drawImage(rings.pale, 0, 0, S, S); g.save(); g.beginPath(); g.moveTo(S / 2, S / 2); g.arc(S / 2, S / 2, S, -TAU / 4, a); g.closePath(); g.clip(); g.drawImage(rings.deep, 0, 0, S, S); g.restore();
  g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(...at(r0() - 8, a)); g.lineTo(...at(S * .496, a)); g.stroke(); const other = []; for (const [, , o] of live) { const s = secAt(Math.min(P.end, o)); if (other.some(q => Math.abs(q - s) < 1)) continue; other.push(s); dot(...at(r0() - 3, turn(s)), 6, blue); } dot(...at(r0() - 3, a), 6, ink);
  const v = player.now.V[0] && $('#tempo input').value / 100, t = other.sort((p, q) => p - q).map(s => clock(s / v)); return t.length ? `<b>The same passage</b><br>also sounds at ${t.length > 5 ? t.slice(0, 5).join(', ') + ' and ' + (t.length - 5) + ' more' : t.length > 1 ? t.slice(0, -1).join(', ') + ' and ' + t.at(-1) : t[0]}` : '<b>New</b><br>This passage does not come back';
}

function frame() {
  requestAnimationFrame(frame); const n = player.now; if (!n.P || !n.way) return; if (n.P !== P) { P = n.P; prepare(); seen = ''; } const sec = Math.min(P.sec, n.heard), key = [P.id, sec.toFixed(4), n.on, view, cv.clientWidth, n.V.map(v => +quiet(v)).join(''), $('#tempo input').value].join(); if (key === seen || !cv.clientWidth) return; seen = key;
  fit(); const say = (view === 'chords' ? chords : returns)(player.beatAt(sec), sec); if ($('#say').innerHTML !== say) { $('#say').innerHTML = say; }
}
function show(v) { view = v; seen = ''; for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.v === v); $('#how').textContent = HOW[v]; }
$('#views').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
cv.onclick = e => {
  const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, sec = player.now.heard, b = player.beatAt(sec);
  if (view === 'chords') { const h = hits.filter(h => Math.hypot(h[0] - x, h[1] - y) < h[2]).sort((p, q) => Math.hypot(p[0] - x, p[1] - y) - Math.hypot(q[0] - x, q[1] - y))[0]; if (!h) return; const to = M.seg.find(s => s.c === h[3] && s.b > b + .01) || M.seg.find(s => s.c === h[3]); return player.seek(to.s + .001); }
  const R = Math.hypot(x - S / 2, y - S / 2); if (R > r0() - 4) { const a = ((Math.atan2(y - S / 2, x - S / 2) + TAU / 4) % TAU + TAU) % TAU; return player.seek((a - GAP) / (TAU - 2 * GAP) * P.sec); }
  const i = rings.bands.map((p, i) => i).filter(i => g.isPointInPath(rings.bands[i], x * d, y * d)).sort((p, q) => { const on = k => { const m = M.bands[k]; return b >= m.a && b < m.a + m.l || b >= m.b && b < m.b + m.l ? 0 : 1; }; return on(p) - on(q) || M.bands[p].l - M.bands[q].l; })[0]; if (i === undefined) return;
  const m = M.bands[i]; player.seek(secAt(b >= m.a && b < m.a + m.l ? m.b + b - m.a : b >= m.b && b < m.b + m.l ? m.a + b - m.b : m.a));
};
show('chords'); requestAnimationFrame(frame);
export const map = { get now() { return { view, M, P, hits, rings, S }; }, show }; // for the console
