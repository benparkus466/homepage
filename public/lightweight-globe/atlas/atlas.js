// A map in the way of a Victorian atlas, after the maps of Keith Johnston. Nothing on it is a picture: the frame, the letters, the names and the scales are worked out
// for the part of the world that is on the sheet.
//   the frame   the degrees are ruled off along the edge, black and white in turn, and the letters name the columns and the rows
//   the letters capitals for a capital city, roman for land, blue italic for water, open letters for a sea
//   the hills   strokes down the slope (hills.js)
//   the title   named after what is on the sheet, and put where the sheet is emptiest
//   the names   in English, or each in the language of its own country (own.json)
//   the years   the borders of a day in the past in place of today's (years/)
const RAD = Math.PI / 180, INK = '#2a2520', BLUE = '#28549a', PAPER = '#f3ead6', WASH = ['#dd5580', '#dba22c', '#5e9c68', '#4a86bb', '#d8743c', '#9670b4', '#a8963a'];
const SERIF = '"Old Standard TT", "Times New Roman", serif', OPEN = 'italic 700 %px "Libre Bodoni", "Old Standard TT", serif';
const FACE = {ko: 'Noto Serif KR', ja: 'Noto Serif JP', zh: 'Noto Serif SC', zht: 'Noto Serif TC', ar: 'Noto Naskh Arabic', fa: 'Noto Naskh Arabic', ur: 'Noto Naskh Arabic', he: 'Noto Serif Hebrew', hi: 'Noto Serif Devanagari', ne: 'Noto Serif Devanagari', bn: 'Noto Serif Bengali', th: 'Noto Serif Thai', lo: 'Noto Serif Lao', km: 'Noto Serif Khmer', my: 'Noto Serif Myanmar', ka: 'Noto Serif Georgian', hy: 'Noto Serif Armenian', am: 'Noto Serif Ethiopic', ti: 'Noto Serif Ethiopic', si: 'Noto Serif Sinhala', dz: 'Noto Serif Tibetan', dv: 'Noto Sans Thaana', el: 'GFS Didot'};
const face = lang => FACE[lang] ? `"${FACE[lang]}", ${SERIF}` : SERIF, JOINED = new Set(['ar', 'fa', 'ur', 'hi', 'ne', 'bn', 'my', 'km', 'si', 'dz', 'dv']), RTL = new Set(['ar', 'fa', 'ur', 'he', 'dv']);
const caps = (text, lang) => lang === 'ka' ? text : text.toLocaleUpperCase(lang);
const readers = {}, parts = (text, lang) => { const list = JOINED.has(lang) ? text.split(/( )/) : window.Intl?.Segmenter ? [...(readers[lang] ??= new Intl.Segmenter(lang, {granularity: 'grapheme'})).segment(text)].map(s => s.segment) : [...text]; return RTL.has(lang) ? list.reverse() : list; };   // a word is taken apart only where its letters stand apart
const $ = q => document.querySelector(q), calm = matchMedia('(prefers-reduced-motion: reduce)');
const cv = $('#map'), g = cv.getContext('2d', {alpha: false}), rim = Object.assign(document.createElement('canvas'), {ariaHidden: 'true'}), f = rim.getContext('2d'), sketch = new OffscreenCanvas(8, 8), sk = sketch.getContext('2d', {willReadFrequently: true});
rim.style.pointerEvents = 'none'; cv.after(rim);
const cart = $('.cartouche'), small = () => innerWidth <= 960;

// ----- the data: every line is kept once, and a country is a list of lines
const pack = (a, from = 0) => { const o = new Float32Array(a.length - from); let x = 0, y = 0; for (let i = from; i < a.length; i += 2) { o[i - from] = (x += a[i]) / 100; o[i - from + 1] = (y += a[i + 1]) / 100; } return o; };
const bounds = list => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const p of list) for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } return {lon: (a + b) / 2, half: (b - a) / 2, low: c, high: d}; };
// The letters are awaited along with the data, before anything can be pressed or pulled: a hand on a sheet that has no size yet would lose its place for good
const [D] = await Promise.all([fetch('data.json').then(r => r.json()), ...[`700 20px ${SERIF}`, `400 20px ${SERIF}`, `italic 400 20px ${SERIF}`, OPEN.replace('%', 20), '400 20px Bevan'].map(s => document.fonts.load(s).catch(() => {}))]);
const arcs = D.arcs.map(a => { const pts = pack(a, 1); return {land: a[0], pts, ...bounds([pts]), at: new Float32Array(pts.length), stamp: -1, off: 0}; });
const seam = (p, i, j) => Math.abs(p[i]) === 180 && Math.abs(p[j]) === 180 || p[i + 1] === -90 && p[j + 1] === -90;   // the seam of the data at 180°, and the pole drawn as a line, are not coasts
const rings = [], lands = D.countries.map(([name, continent, region, ink, lon, lat, rank, list], id) => { const c = {name, continent, region, ink, lon, lat, rank, id, rings: []}; for (const refs of list) { const r = {refs, ...bounds(refs.map(i => arcs[Math.abs(i) - 1].pts))}; c.rings.push(r); rings.push(r); } c.seam = c.rings.some(r => r.refs.some(i => { const p = arcs[Math.abs(i) - 1].pts; for (let k = 2; k < p.length; k += 2) if (seam(p, k, k - 2)) return true; })); c.area = c.rings.reduce((sum, r) => { const y = la => Math.sin(la * RAD) / RAD; let a = 0; for (const i of r.refs) { const p = arcs[Math.abs(i) - 1].pts; let b = 0; for (let k = 2; k < p.length; k += 2) b += p[k - 2] * y(p[k + 1]) - p[k] * y(p[k - 1]); a += i > 0 ? b : -b; } return sum + Math.abs(a / 2); }, 0); return c; });
const lines = list => list.map(a => { const pts = pack(a.at(-1)); return {name: a[0], rank: a[1], lake: a[2], pts, ...bounds([pts])}; });
const rivers = lines(D.rivers), lakes = lines(D.lakes);
const seas = D.seas.map(([name, rank, kind, polys]) => ({name: name.replace(/^(North|South) (?=Atlantic|Pacific)/, ''), rank, kind, polys: polys.map(p => { const pts = pack(p); return {pts, ...bounds([pts])}; })}));
const towns = D.towns.map(([name, lon, lat, rank, cap, state]) => ({name, lon: lon / 100, lat: lat / 100, rank, cap, state: D.states[state].replace('United States of America', 'United States')}));

// ----- the projection: a simple conic that touches the globe at the middle of the sheet, so the meridians are straight and lean together. Near a pole the cone opens out flat, and the meridians run round it
let W = 0, H = 0, DPR = 1, B = {}, F = {}, frame = 0;
const P = {lon: 13, lat: 53, phi: 53, k: 0, x: 0, y: 0};
let n, cot, sg, base, X = 0, Y = 0;
const wrap = d => ((d + 540) % 360 + 360) % 360 - 180;
function touch() {
  if (Math.abs(P.lat) < .6) P.lat = P.lat < 0 ? -.6 : .6;
  const south = P.lat < 0 ? -1 : 1, half = B.h / 2 / P.k / RAD; P.lat = south * Math.min(90 + half * .92, Math.abs(P.lat));   // past 90 the sheet has gone over the pole, which still stays on it
  const far = (90 - Math.abs(P.lat)) / half, t = Math.max(0, Math.min(1, (1.35 - far) / .33)), e = t * t * (3 - 2 * t);
  P.phi = P.lat + (south * 90 - P.lat) * e; n = Math.sin(P.phi * RAD); cot = 1 / Math.tan(P.phi * RAD); base = cot + (P.phi - P.lat) * RAD; sg = Math.sign(n); frame++;
}
function put(rel, lat) { const r = cot + (P.phi - lat) * RAD, t = n * rel * RAD; X = P.x + P.k * r * Math.sin(t); Y = P.y - P.k * (base - r * Math.cos(t)); }
const to = (lon, lat) => { put(wrap(lon - P.lon), lat); return [X, Y]; };
const from = (x, y) => { const a = (x - P.x) / P.k, b = base - (P.y - y) / P.k; return [P.lon + Math.atan2(sg * a, sg * b) / n / RAD, P.phi + (cot - sg * Math.hypot(a, b)) / RAD]; };
const lean = lon => n * wrap(lon - P.lon) * RAD;
let V = {};
function look() {   // what is on the sheet
  let half = 0, low = 90, high = -90;
  for (let i = 0; i <= 24; i++) for (const [x, y] of [[B.x + B.w * i / 24, B.y], [B.x + B.w * i / 24, B.y + B.h], [B.x, B.y + B.h * i / 24], [B.x + B.w, B.y + B.h * i / 24]]) { const [a, b] = from(x, y); half = Math.max(half, Math.abs(a - P.lon)); low = Math.min(low, b); high = Math.max(high, b); }
  const py = P.y - P.k * base, pole = Math.abs(P.phi) > 89.99 && py > B.y && py < B.y + B.h ? sg : 0;
  V = pole ? {pole, half: 180, low: pole > 0 ? low - 1 : -90, high: pole > 0 ? 90 : high + 1} : {pole, half: Math.min(180, half + 1), low: low - 1, high: high + 1};
}
const seen = o => o.high > V.low && o.low < V.high && Math.abs(wrap(o.lon - P.lon)) - o.half < V.half;
const turn = lon => 360 * Math.round((P.lon - lon) / 360) - P.lon;
function lay(a, off) { if (a.stamp === frame && a.off === off) return a.at; a.stamp = frame; a.off = off; for (let i = 0; i < a.pts.length; i += 2) { put(a.pts[i] + off, a.pts[i + 1]); a.at[i] = X; a.at[i + 1] = Y; } return a.at; }
let span = null;   // how far a line reaches on the sheet, while that is asked
const widen = (x, y) => { if (x < span[0]) span[0] = x; if (y < span[1]) span[1] = y; if (x > span[2]) span[2] = x; if (y > span[3]) span[3] = y; };
function trace(c, r, open) {   // one outline of a country, or the pen's way round it. It is not closed: what is filled or cut out closes of itself, and to close it by hand takes longer than to draw it
  const off = turn(r.lon); let first = true;
  for (const i of r.refs) { const a = arcs[Math.abs(i) - 1], p = lay(a, off), by = i > 0 ? 2 : -2; if (span) for (let k = 0; k < p.length; k += 2) widen(p[k], p[k + 1]); for (let k = (i > 0 ? 0 : p.length - 2) + (first ? 0 : by); k >= 0 && k < p.length; k += by) first || open && seam(a.pts, k, k - by) ? (c.moveTo(p[k], p[k + 1]), first = false) : c.lineTo(p[k], p[k + 1]); }
}
function run(c, o, cut = false) {   // an open line
  const off = turn(o.lon), p = o.pts; let pen = false;
  if (o.at) { const at = lay(o, off); for (let i = 0; i < p.length; i += 2) { pen && !(cut && seam(p, i, i - 2)) ? c.lineTo(at[i], at[i + 1]) : c.moveTo(at[i], at[i + 1]); pen = true; } }
  else for (let i = 0; i < p.length; i += 2) { put(p[i] + off, p[i + 1]); if (span) widen(X, Y); pen && !(cut && seam(p, i, i - 2)) ? c.lineTo(X, Y) : c.moveTo(X, Y); pen = true; }
}

// ----- the drawing
let strokes = new Float32Array(0), names = [], found = null, era = null, own = false;   // the year of the borders, when it is not today's; whether each name is in its own language
const pick = (list, size) => list.find(s => s * RAD * P.k >= size) ?? list.at(-1);
const steps = () => { if (V.pole) return {G: 15, m: 3, R: pick([1, 2, 5, 10], 60)}; const G = pick([1, 2, 5, 10, 15], small() ? 84 : 105); return {G, m: {1: 1 / 6, 2: .5, 5: 1, 10: 2, 15: 3}[G], R: G}; };
// Two ways to draw the same sheet. Where it lies still, every letter is drawn at its own angle. While it is moved (quick), the letters are printed from types that were cut once
function draw(quick) {
  touch(); look();
  g.setTransform(DPR, 0, 0, DPR, 0, 0); g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.save(); g.beginPath(); g.rect(B.x, B.y, B.w, B.h); g.clip(); g.lineJoin = 'round'; g.lineCap = 'butt';
  const near = P.k * RAD, on = lands.filter(c => c.on = (c.show = c.rings.filter(seen)).length), ground = new Path2D(); on.forEach(c => { c.path = new Path2D(); c.show.forEach(r => trace(c.path, r)); ground.addPath(c.path); });
  // hills
  g.save(); g.clip(ground, 'evenodd'); g.strokeStyle = '#3c3228'; hatch(); g.restore();
  // water
  g.strokeStyle = BLUE;
  for (const [low, high, wide] of [[0, 4, 1], [5, 6, .7], [7, 20, .5]]) { g.beginPath(); for (const r of rivers) if (r.rank >= low && r.rank <= Math.min(high, near < 9 ? 4 : near < 15 ? 6 : 20) && seen(r)) run(g, r); g.lineWidth = wide; g.stroke(); }
  g.fillStyle = '#c5d2dc'; g.lineWidth = .7; g.beginPath();
  for (const l of lakes) if (l.rank <= (near < 14 ? 1 : near < 24 ? 3 : 9) && l.half * near > .8 && seen(l)) run(g, l);
  g.fill(); g.stroke();
  // the lines of the globe
  const {G, R} = steps(), cross = (a, b, count) => { for (let i = 0; i <= count; i++) { put(a[0] + (b[0] - a[0]) * i / count, a[1] + (b[1] - a[1]) * i / count); i ? g.lineTo(X, Y) : g.moveTo(X, Y); } };
  g.beginPath(); g.lineWidth = .6;
  for (let v = Math.ceil((P.lon - V.half) / G) * G; v <= P.lon + V.half; v += G) { const tip = V.pole && v % 90 ? 90 - R : 90; cross([v - P.lon, Math.max(-tip, V.low)], [v - P.lon, Math.min(tip, V.high)], 1); }
  for (let v = Math.ceil(Math.max(-90, V.low) / R) * R; v <= Math.min(90, V.high); v += R) if (Math.abs(v) < 90) cross([-V.half, v], [V.half, v], V.pole ? 180 : 90);
  g.globalAlpha = .75; g.stroke(); g.globalAlpha = 1;
  // the colours, laid by hand along the inside of each country
  g.globalCompositeOperation = 'multiply';
  const wide = Math.min(13, 6 + near * .2), wash = (p, ink) => { g.strokeStyle = WASH[ink - 1]; g.globalAlpha = .26; g.lineWidth = wide; g.stroke(p); g.globalAlpha = .42; g.lineWidth = wide * .5; g.stroke(p); };
  if (era) { g.save(); g.clip(ground, 'evenodd');   // a state of the past has the coast of today and the borders of its year
    for (const s of era.states) { s.show = s.rings.filter(seen); if (!s.show.length) continue; g.save(); const p = new Path2D(), e = new Path2D(); s.show.forEach(r => run(p, r)); g.clip(p); for (const a of s.edge) if (seen(a)) run(e, a, true); wash(e, s.ink); g.restore(); }
    g.restore(); }
  else for (const c of on) { g.save(); let e = c.path; if (c.seam) { e = new Path2D(); c.show.forEach(r => trace(e, r, true)); } g.clip(c.path, 'evenodd'); wash(e, c.ink); g.restore(); }
  g.globalCompositeOperation = 'source-over';
  // coasts and borders
  g.beginPath(); for (const a of arcs) if (!a.land && seen(a)) run(g, a, true); g.strokeStyle = '#26406f'; g.lineWidth = .8; g.stroke();
  g.strokeStyle = INK; g.lineWidth = 1.1;
  if (era) { g.save(); g.clip(ground, 'evenodd'); for (const known of [1, 2, 3]) { g.beginPath(); for (const l of era.lines) if (l.known === known && seen(l)) run(g, l, true); g.setLineDash([1.1, [0, 5.4, 3.6, 2.2][known]]); g.stroke(); } g.restore(); }   // the less is known of a border, the thinner its dots
  else { g.beginPath(); for (const a of arcs) if (a.land && seen(a)) run(g, a, true); g.setLineDash([1.1, 2.2]); g.stroke(); }
  g.setLineDash([]);
  // names
  for (const t of names) if (t.dot) { const [x, y] = to(t.lon, t.lat); g.beginPath(); g.arc(x, y, t.cap ? 2.1 : 1.5, 0, 7); g.fillStyle = t.cap ? INK : PAPER; g.fill(); g.strokeStyle = INK; g.lineWidth = .8; g.stroke(); }
  g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; if (quick) cast();
  for (const ink of [false, true]) for (const t of names) {   // first the paper around the letters, then the letters
    if (!ink && t.water) continue;
    if (t.dot) { put(wrap(t.lon - P.lon), t.lat); quick ? print(t.type, X + t.dx, Y + t.dy, 0, ink) : write(g, t, t.text, X + t.dx, Y + t.dy, 0, t.align, ink); continue; }
    for (const l of t.letters) { put(wrap(l.lon - P.lon), l.lat); if (X > B.x - 40 && X < B.x + B.w + 40 && Y > B.y - 40 && Y < B.y + B.h + 40) quick ? print(l.type, X, Y, l.turn - lean(l.lon), ink) : write(g, t, l.ch, X, Y, l.turn - lean(l.lon), 'center', ink); }
  }
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (found) { const [x, y] = to(found.lon, found.lat); g.beginPath(); g.arc(x, y, 8, 0, 7); g.strokeStyle = '#c22f45'; g.lineWidth = 1.8; g.stroke(); }
  g.restore();
  edge(); if (scaled !== P.k) scales();
}
function write(g, t, text, x, y, angle, align, ink) {
  g.save(); g.translate(x, y); if (angle) g.rotate(angle); g.font = t.font; g.textAlign = align;
  const drop = align === 'center' && !t.dot ? t.size * .34 : 0;
  if (!ink) { g.strokeStyle = PAPER; g.lineWidth = 2.6; g.globalAlpha = .85; g.strokeText(text, 0, drop); }
  else if (t.open) { const d = t.size / 13; g.fillStyle = BLUE; for (let i = 1; i <= 3; i++) g.fillText(text, d * i / 3, drop + d * i / 5); g.fillStyle = PAPER; g.fillText(text, 0, drop); g.strokeStyle = BLUE; g.lineWidth = .7; g.strokeText(text, 0, drop); }
  else { g.fillStyle = t.water ? BLUE : INK; g.fillText(text, 0, drop); }
  g.restore();
}

// ----- the types: each letter, and each name of a town, cut once upright and twice as fine as the sheet, and set at any angle after that
let tray = null, fine = 1;
function cast() {
  if (tray?.of === names && tray.dpr === DPR) return;
  const WIDE = 4096, q = fine = DPR < 2 ? DPR * 2 : DPR, c = new OffscreenCanvas(WIDE, 8), k = c.getContext('2d'), cut = new Map(), jobs = []; let x = 0, y = 0, tall = 0;
  const type = (t, text, align) => {
    const key = `${t.font}|${text}|${t.open ? 1 : t.water ? 2 : t.dot ? align : 0}`; if (cut.has(key)) return cut.get(key);
    k.font = t.font; k.textAlign = align; const m = k.measureText(text), drop = align === 'center' && !t.dot ? t.size * .34 : 0, edge = 3 + (t.open ? t.size / 13 : 0), l = Math.ceil((m.actualBoundingBoxLeft + edge) * q), r = Math.ceil((m.actualBoundingBoxRight + edge) * q), up = Math.ceil((m.actualBoundingBoxAscent + edge - drop) * q), down = Math.ceil((m.actualBoundingBoxDescent + edge + drop) * q), o = {l, up, w: l + r, h: up + down, at: []};
    for (const ink of t.water ? [true] : [false, true]) { if (x + o.w > WIDE) { x = 0; y += tall; tall = 0; } o.at[+ink] = [x, y]; jobs.push([t, text, align, ink, x + l, y + up]); x += o.w; tall = Math.max(tall, o.h); }
    cut.set(key, o); return o;
  };
  for (const t of names) if (t.dot) t.type = type(t, t.text, t.align); else for (const l of t.letters) l.type = type(t, l.ch, 'center');
  c.height = y + tall + 1; k.textBaseline = 'alphabetic'; k.lineJoin = 'round';
  for (const [t, text, align, ink, a, b] of jobs) { k.setTransform(q, 0, 0, q, a, b); write(k, t, text, 0, 0, 0, align, ink); }
  tray?.sheet.close(); tray = {of: names, dpr: DPR, sheet: c.transferToImageBitmap()};
}
function print(o, x, y, angle, ink) { const at = o.at[+ink], z = DPR / fine, c = Math.cos(angle) * z, s = Math.sin(angle) * z; g.setTransform(c, s, -s, c, x * DPR, y * DPR); g.drawImage(tray.sheet, at[0], at[1], o.w, o.h, -o.l, -o.up, o.w, o.h); }

// ----- the strokes of the hills, gathered in plots. While the sheet is moved a plot is moved as one piece: over so small a piece the bend of the globe is less than a quarter of a pixel
const PLOT = 128; let plots = [], plotted = null;
function gather() {
  const all = new Map(); plotted = {of: strokes, k: P.k, phi: P.phi};
  for (let i = 0; i < strokes.length; i += 7) {
    put(wrap(strokes[i + 2] - P.lon), strokes[i + 3]); const mx = X, my = Y, a = Math.floor(mx / PLOT), b = Math.floor(my / PLOT), key = a * 4096 + b; let o = all.get(key);
    if (!o) { const x = (a + .5) * PLOT, y = (b + .5) * PLOT, h = PLOT / 2; all.set(key, o = {x, y, sides: [from(x - h, y), from(x + h, y), from(x, y - h), from(x, y + h)], paths: [], of: []}); }
    o.of.push(i); stroke(o.paths, i, mx, my);
  }
  plots = [...all.values()];
}
function stroke(paths, i, mx, my) {   // one stroke of a hill, from its top to its foot
  const [whole, top] = paths[Math.min(3, strokes[i + 6] * 4 | 0)] ??= [new Path2D(), new Path2D()];
  put(wrap(strokes[i] - P.lon), strokes[i + 1]); whole.moveTo(X, Y); whole.lineTo(mx, my); top.moveTo(X, Y); top.lineTo(mx, my);
  put(wrap(strokes[i + 4] - P.lon), strokes[i + 5]); whole.lineTo(X, Y);
}
function hatch() {
  if (plotted?.of !== strokes || Math.abs(plotted.phi - P.phi) > 4) gather();
  const z = P.k / plotted.k, reach = PLOT * z, show = [];
  for (const o of plots) {
    const [l, r, t, b] = o.sides.map(p => to(...p)), x = (l[0] + r[0] + t[0] + b[0]) / 4, y = (l[1] + r[1] + t[1] + b[1]) / 4, a = (r[0] - l[0]) / PLOT, c = (r[1] - l[1]) / PLOT, d = (b[0] - t[0]) / PLOT, e = (b[1] - t[1]) / PLOT, size = (a * e - c * d) / z / z;
    if (size > .8 && size < 1.25) { if (x > B.x - reach && x < B.x + B.w + reach && y > B.y - reach && y < B.y + B.h + reach) show.push({z, paths: o.paths, at: [DPR * a, DPR * c, DPR * d, DPR * e, DPR * (x - a * o.x - d * o.y), DPR * (y - c * o.x - e * o.y)]}); }
    else { const paths = []; for (const i of o.of) { put(wrap(strokes[i + 2] - P.lon), strokes[i + 3]); stroke(paths, i, X, Y); } show.push({z: 1, paths, at: [DPR, 0, 0, DPR, 0, 0]}); }   // where the globe is cut open, behind the pole, a plot has not kept its form
  }
  for (let i = 0; i < 4; i++) { g.globalAlpha = .55 + i * .12; for (const [part, wide] of [[0, .42 + i * .13], [1, .62 + i * .24]]) for (const s of show) if (s.paths[i]) { g.setTransform(...s.at); g.lineWidth = wide / s.z; g.stroke(s.paths[i][part]); } }
}

// ----- the frame
let pointer = null, cells = null;
function along(side, axis, step) {   // where the lines of the globe meet one edge of the map
  const flat = side === 'top' || side === 'bottom', len = flat ? B.w : B.h, turns = 360 / step, at = s => { const [a, b] = flat ? from(B.x + s, side === 'top' ? B.y : B.y + B.h) : from(side === 'left' ? B.x : B.x + B.w, B.y + s); return (axis ? b : a) / step; }, out = [];
  let last = at(0);
  for (let s = 4; s <= len + 3.9; s += 4) { const e = Math.min(s, len); let v = at(e); if (!axis) v += Math.round((last - v) / turns) * turns; if (Math.floor(v) !== Math.floor(last) && Math.abs(v - last) < 6) { const up = v > last; for (let q = up ? Math.floor(last) + 1 : Math.floor(last); up ? q <= Math.floor(v) : q > Math.floor(v); q += up ? 1 : -1) out.push([s - 4 + (e - s + 4) * (q - last) / (v - last), q]); } last = v; }
  return {cuts: out, at, len};
}
const plate = document.createElement('canvas');   // the part of the frame that stays the same for as long as the sheet has its size
function engrave() {
  plate.of = B; plate.dpr = DPR; plate.width = rim.width; plate.height = rim.height; const f = plate.getContext('2d'); f.scale(DPR, DPR);
  const {band, strip, out} = F, box = d => f.strokeRect(B.x - d, B.y - d, B.w + 2 * d, B.h + 2 * d); f.strokeStyle = INK;
  // the tint of the band
  const o = strip + band, x0 = B.x - o, y0 = B.y - o, x1 = B.x + B.w + o, y1 = B.y + B.h + o; f.beginPath(); f.lineWidth = .55;
  for (let x = x0 + 2.5; x < x1; x += 2.5) { const a = Math.min(band, x - x0, x1 - x); f.moveTo(x, y0); f.lineTo(x, y0 + a); f.moveTo(x, y1); f.lineTo(x, y1 - a); }
  for (let y = y0 + 2.5; y < y1; y += 2.5) { const a = Math.min(band, y - y0, y1 - y); f.moveTo(x0, y); f.lineTo(x0 + a, y); f.moveTo(x1, y); f.lineTo(x1 - a, y); }
  f.globalAlpha = .62; f.stroke(); f.globalAlpha = 1;
  f.lineWidth = .8; box(0); box(strip); box(o); f.lineWidth = out > 8 ? 4 : 2.6; box(o + out * .5); f.lineWidth = .7; box(o + out);
}
function edge() {
  if (plate.of !== B || plate.dpr !== DPR) engrave();
  f.setTransform(1, 0, 0, 1, 0, 0); f.globalCompositeOperation = 'copy'; f.drawImage(plate, 0, 0); f.globalCompositeOperation = 'source-over'; f.setTransform(DPR, 0, 0, DPR, 0, 0);
  const {G, m} = steps(), {pole} = V, {band, strip} = F;
  // the degrees, black and white in turn
  const top = along('top', 0, G), bottom = along('bottom', 0, G), left = along('left', pole ? 0 : 1, G), right = along('right', pole ? 0 : 1, G);
  const cols = [top, bottom].flatMap(s => [Math.floor(s.at(1)), Math.floor(s.at(s.len - 1))]), rows = [left, right].flatMap(s => [Math.floor(s.at(1)), Math.floor(s.at(s.len - 1))]);
  cells = {G, pole, west: Math.min(...cols), north: Math.max(...rows)}; const round = c => ((c % 24) + 24) % 24;
  const here = pointer && from(pointer[0], pointer[1]), hot = here && [pole ? round(Math.floor(here[0] / G)) : Math.floor(here[0] / G), Math.floor(here[1] / G)], size = band * .62;
  for (const [side, s, axis] of [['top', top, 0], ['bottom', bottom, 0], ['left', left, pole ? 0 : 1], ['right', right, pole ? 0 : 1]]) {
    const flat = side === 'top' || side === 'bottom', fine = along(side, axis, m), place = (p, d) => flat ? [B.x + p, side === 'top' ? B.y - d : B.y + B.h + d] : [side === 'left' ? B.x - d : B.x + B.w + d, B.y + p];
    f.fillStyle = INK; const stops = [0, ...fine.cuts.map(c => c[0]), fine.len];
    for (let i = 1; i < stops.length; i++) { const a = stops[i - 1], b = stops[i]; if (Math.floor(fine.at((a + b) / 2)) % 2 === 0) continue; const [x, y] = place(a, side === 'top' || side === 'left' ? strip * .8 : strip * .2); flat ? f.fillRect(x, y, b - a, strip * .6) : f.fillRect(x, y, strip * .6, b - a); }
    f.textAlign = 'center'; f.textBaseline = 'alphabetic';
    const label = (text, p) => { const [x, y] = place(p, strip + band / 2); f.save(); f.translate(x, y); if (pole && !flat) f.rotate(side === 'left' ? -Math.PI / 2 : Math.PI / 2); f.font = `700 ${size}px ${SERIF}`; f.lineWidth = 3.4; f.strokeStyle = PAPER; f.lineJoin = 'round'; f.strokeText(text, 0, size * .34); f.fillStyle = INK; f.fillText(text, 0, size * .34); f.restore(); };
    let past = -99; for (const [p, v] of s.cuts) if (p > band && p < s.len - band && p - past > band * 1.35) { past = p; const d = axis ? v * G : wrap(v * G); label(Math.abs(d) + (pole && d % 180 ? d < 0 ? ' W.' : ' E.' : ''), p); }
    // a letter for each column and each row
    const ends = [0, ...s.cuts.map(c => c[0]), s.len];
    for (let i = 1; i < ends.length; i++) {
      const a = ends[i - 1], b = ends[i], mid = (a + b) / 2, cell = pole ? round(Math.floor(s.at(mid))) : Math.floor(s.at(mid)), i2 = pole ? cell : axis ? cells.north - cell : cell - cells.west; if (b - a < band * (pole ? 3.2 : 2.1) || i2 < 0 || i2 > 25) continue;
      const [x, y] = place(mid, strip + band / 2), w = band * .44, h = band * .5, r = band * .13, lit = hot && hot[axis] === cell;
      f.beginPath(); f.moveTo(x - w + r, y - h); f.lineTo(x + w - r, y - h); f.arc(x + w, y - h, r, Math.PI, Math.PI / 2, true); f.lineTo(x + w, y + h - r); f.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true); f.lineTo(x - w + r, y + h); f.arc(x - w, y + h, r, 0, -Math.PI / 2, true); f.lineTo(x - w, y - h + r); f.arc(x - w, y - h, r, Math.PI / 2, 0, true); f.closePath();
      f.fillStyle = lit ? INK : PAPER; f.fill(); f.lineWidth = .7; f.strokeStyle = INK; f.stroke(); f.fillStyle = lit ? PAPER : INK; f.font = `700 ${size * (axis ? 1.08 : .92)}px ${SERIF}`; f.fillText((axis ? 'abcdefghijklmnopqrstuvwxyz' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')[i2], x, y + size * .32);
    }
    // where the pointer is, read off on the edge
    if (here) {
      const want = here[axis]; let best = null; for (let p = 0; p < s.len; p += 2) { const e = Math.abs(axis ? s.at(p) * G - want : wrap(s.at(p) * G - want)); if (!best || e < best[1]) best = [p, e]; }
      if (best[1] < G * .2) { const [x, y] = place(best[0], 0), d = side === 'top' || side === 'left' ? -1 : 1; f.fillStyle = '#c22f45'; f.beginPath(); flat ? (f.moveTo(x, y), f.lineTo(x - 4, y + d * (strip + 3)), f.lineTo(x + 4, y + d * (strip + 3))) : (f.moveTo(x, y), f.lineTo(x + d * (strip + 3), y - 4), f.lineTo(x + d * (strip + 3), y + 4)); f.fill(); }
    }
  }
}

// ----- the scales: one length on the sheet, measured in the units of four countries, as in the atlas
let scaled = 0, given = 'cm';
const CM = 96 / 2.54, cm = $('#cm'), km = $('#km'), short = v => String(+v.toPrecision(v >= 1000 ? 4 : 3)), read = i => { const v = parseFloat(i.value.replace(/[,\s]/g, '')); return v > 0 && v < 1e6 ? v : 0; };
const UNITS = [['Geographical & Italian Miles, 60=1 degree.', 60], ['French Kilometres, 111·307=1 degree.', 111.307], ['German Geog. & Hanoverian Miles, 15=1 degree.', 15], ['English Statute Miles, 69·16=1 degree.', 69.16]];
function scales() {
  scaled = P.k; const deg = P.k * RAD, inch = 96 / deg, ratio = Math.round(111195 * 39.3701 / deg * 96 / 1000) * 1000;
  $('.natural').textContent = `Natural Scale 1:${ratio.toLocaleString('en')} or ${+(inch * 69.16).toPrecision(3)} Miles to an Inch`;
  measure();
  const w = 330, row = 25, few = small() ? UNITS.slice(1, 4).filter((u, i) => i !== 1) : UNITS; let s = '';
  few.forEach(([label, per], i) => {
    const one = deg / per * (w / cart.clientWidth), unit = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(u => u * one >= 42) ?? 5000, u = unit * one, count = Math.max(1, Math.floor((w - 16 - u) / u)), a = (w - u * (count + 1)) / 2, z = a + u, end = z + u * count, y = i * row + 14, parts = unit === 1 ? 4 : unit % 5 === 0 ? 5 : 4;
    s += `<text x="${w / 2}" y="${y - 3}" class="u">${label.replace('&', '&amp;')}</text><path d="M${a} ${y}H${end}M${a} ${y + 3}H${end}"/><path class="k" d="M${z} ${y + 3}H${end}"/>`;
    for (let j = 0; j < parts; j += 2) s += `<path class="k" d="M${a + u * j / parts} ${y + 1.5}H${a + u * (j + 1) / parts}"/>`;
    for (let j = -1; j <= count; j++) s += `<path d="M${z + u * j} ${y - 1.5}V${y + 4.5}"/><text x="${z + u * j}" y="${y + 10.5}">${j < 0 ? unit : j * unit}</text>`;
  });
  $('.scales').innerHTML = `<svg viewBox="0 0 ${w} ${few.length * row + 3}" aria-hidden="true">${s}</svg>`;
}
function measure() {   // centimetres of the sheet into kilometres of the ground, and back: the number that was typed last stands
  const per = 111.195 / (P.k * RAD) * CM; if (given === 'cm') { const v = read(cm); km.value = v ? short(v * per) : ''; } else { const v = read(km); cm.value = v ? short(v / per) : ''; }
  for (const i of [cm, km]) i.style.width = Math.max(2, i.value.length) + .6 + 'ch';
  const long = read(cm) * CM, room = cart.clientWidth - 12; $('.length').innerHTML = long > 1 && long <= room ? `<svg width="${long + 2}" height="7" aria-hidden="true"><path d="M1 3.5H${long + 1}M1 0V7M${long + 1} 0V7"/></svg>` : '';
}
for (const i of [cm, km]) { i.oninput = () => { given = i.id; measure(); }; i.onfocus = () => i.select(); i.onblur = () => { if (!read(i)) { given = 'cm'; cm.value = '1'; } measure(); }; }
$('.measure').onsubmit = e => { e.preventDefault(); document.activeElement.blur(); };
let titled = '';
function title(name, lang = 'en') {
  if (era) name += ` in ${era.year}`; name = caps(name, lang); if (name === titled) return; titled = name;
  const plain = /^[\u0000-\u024f\u1e00-\u1eff’ʻ]*$/.test(name), whole = JOINED.has(lang), type = plain ? '400 52px Bevan, serif' : `700 52px ${face(lang)}`.replace(/"/g, "'");
  const size = 52, c = f; c.save(); c.font = type; const gap = whole ? 0 : size * .2, wide = whole ? c.measureText(name).width : [...name].reduce((a, ch) => a + c.measureText(ch).width + gap, -gap); c.restore();
  const t = (cls, d = 0) => `<text x="${8 + d}" y="${size + d * .8}" class="${cls}" direction="ltr">${name}</text>`;
  $('.cartouche h1').innerHTML = `<svg viewBox="0 0 ${wide + 20} ${size + (plain ? 12 : 22)}" width="${Math.min(wide + 20, 400) * .74}" role="img" aria-label="${name}"><defs><pattern id="rule" width="4" height="2.9" patternUnits="userSpaceOnUse"><path d="M0 1H4" stroke="${INK}" stroke-width="1.75"/></pattern><filter id="core" x="-5%" y="-5%" width="110%" height="110%"><feMorphology operator="erode" radius="3.3"/></filter></defs><style>.t{font:${type};letter-spacing:${gap}px}.sh{fill:${INK}}.pa{fill:${PAPER};stroke:${INK};stroke-width:1.3}.ru{fill:url(#rule)}.co{fill:${PAPER};stroke:${PAPER};stroke-width:.6}</style>${[4.6, 3.8, 3, 2.2, 1.4].map(d => t('t sh', d)).join('')}${t('t pa')}${t('t ru')}<g filter="url(#core)">${t('t co')}</g></svg>`;
}

// ----- the compositor: finds room for every name once the sheet stands still
const C = 6;
function region(paint, blocked, rule = 'evenodd') {   // the cells of the sheet that belong to one country or one sea, and how far each is from its edge
  const w = sketch.width, h = sketch.height; sk.setTransform(1, 0, 0, 1, 0, 0); sk.clearRect(0, 0, w, h); sk.setTransform(1 / C, 0, 0, 1 / C, -B.x / C, -B.y / C); sk.beginPath(); span = [1e9, 1e9, -1e9, -1e9]; paint(sk); sk.fillStyle = '#000'; sk.fill(rule);
  const cell = (v, from, most) => Math.max(0, Math.min(most, Math.floor((v - from) / C))), left = cell(span[0], B.x, w - 1), right = cell(span[2], B.x, w - 1), up = cell(span[1], B.y, h - 1), down = cell(span[3], B.y, h - 1), wide = right - left + 1; span = null;
  const d = new Uint32Array(sk.getImageData(left, up, wide, down - up + 1).data.buffer), m = new Float32Array(w * h); let count = 0, all = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = up, j = 0; y <= down; y++) for (let x = left, i = y * w + x; x <= right; x++, i++, j++) if (d[j] && d[j] >>> 24 > 120) { all++; if (!blocked?.[i]) { m[i] = 99; count++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } }
  if (count) { const S = 1.414;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (!m[i]) continue; m[i] = Math.min(m[i], (x ? m[i - 1] : 0) + 1, (y ? m[i - w] : 0) + 1, (x && y ? m[i - w - 1] : 0) + S, (y && x < w - 1 ? m[i - w + 1] : 0) + S); }
    for (let y = y1; y >= y0; y--) for (let x = x1; x >= x0; x--) { const i = y * w + x; if (!m[i]) continue; m[i] = Math.min(m[i], (x < w - 1 ? m[i + 1] : 0) + 1, (y < h - 1 ? m[i + w] : 0) + 1, (x < w - 1 && y < h - 1 ? m[i + w + 1] : 0) + S, (y < h - 1 && x ? m[i + w - 1] : 0) + S); } }
  return {m, count, all, x0, x1, y0, y1};
}
function fit({m, count, x0, x1, y0, y1}, text, {sizes, font, angles, wide, lang = 'en'}) {   // the largest letters, on the longest line that stays inside
  const w = sketch.width, h = sketch.height, cand = [], every = Math.max(1, Math.round(Math.sqrt(count / 150)));
  for (let y = Math.ceil(y0 / every) * every; y <= y1; y += every) for (let x = Math.ceil(x0 / every) * every; x <= x1; x += every) if (m[y * w + x] > 1) cand.push([x, y, m[y * w + x]]);
  f.save(); f.font = font.replace('%', 100); const list = parts(text, lang), bends = list.length > 2 ? [0, .006, -.006, .014, -.014] : [0], units = list.map(ch => ch === ' ' ? .34 : f.measureText(ch).width / 100); f.restore();
  const need = units.reduce((a, b) => a + b, 0) + .1 * (units.length - 1);
  const ways = angles.map(deg => [deg, Math.cos(deg * RAD), Math.sin(deg * RAD), Math.abs(deg) * .006]);
  for (const size of sizes) {
    const r = size * .5 / C + .4, min = need * size / 2 / C, cap = min * wide, least = Math.max(1, Math.ceil(min)), most = Math.floor(cap) / min; let best = null;
    const out = (cx, cy, c, s, q, v) => { const b = q * v * v, x1 = cx + v * c - b * s | 0, y1 = cy + v * s + b * c | 0, x2 = cx - v * c - b * s | 0, y2 = cy - v * s + b * c | 0; return x1 < 0 || x2 < 0 || y1 < 0 || y2 < 0 || x1 >= w || x2 >= w || y1 >= h || y2 >= h || m[y1 * w + x1] < r || m[y2 * w + x2] < r || v > cap; };
    for (const [cx, cy, d] of cand) { if (d < r) continue;
      for (const [deg, c, s, bent] of ways) for (const q of bends) {
        if (best && most + d * .035 - bent - Math.abs(q) * 6 <= best.score || out(cx, cy, c, s, q, least)) continue;   // it could not be better, or the name does not even fit
        let u = 0; while (!out(cx, cy, c, s, q, u + 1)) u++;
        if (u < min) continue; const score = u / min + d * .035 - bent - Math.abs(q) * 6; if (!best || score > best.score) best = {score, u, cx, cy, deg, q, c, s}; } }
    if (!best) continue;
    const {u, cx, cy, deg, q, c, s} = best, gap = (2 * u * C / size - need) / Math.max(1, units.length - 1) + .1, letters = []; let at = -u;
    list.forEach((ch, i) => { const half = units[i] * size / C / 2, v = at + half; at += half * 2 + gap * size / C; if (ch === ' ') return; const x = B.x + (cx + v * c - q * v * v * s) * C, y = B.y + (cy + v * s + q * v * v * c) * C, [lon, lat] = from(x, y); letters.push({ch, lon, lat, x, y, turn: deg * RAD + Math.atan(2 * q * v) + lean(lon)}); });
    return {letters, size, font: font.replace('%', size)};
  }
}
const spot = ['right:bottom', 'left:bottom', 'left:top', 'right:top']; let stand = '';
const said = o => own && o.own || [o.name, 'en'], slant = lang => FACE[lang] ? 'normal' : 'italic';   // a name and its language
function compose() {
  touch(); look(); sketch.width = Math.ceil(B.w / C); sketch.height = Math.ceil(B.h / C);
  const w = sketch.width, h = sketch.height, near = P.k * RAD, on = lands.filter(c => (c.show = c.rings.filter(seen)).length), list = [], boxes = [];
  const land = region(c => on.forEach(l => l.show.forEach(r => trace(c, r))));
  // the title goes to the emptiest corner
  const cw = cart.offsetWidth, ch = cart.offsetHeight, inset = small() ? 12 : 26, corner = s => [s.startsWith('right') ? B.x + B.w - cw - inset : B.x + inset, s.endsWith('top') ? B.y + inset : B.y + B.h - ch - inset];
  const cost = s => { const [x, y] = corner(s); let a = 0; for (let j = Math.floor((y - B.y) / C); j < (y - B.y + ch) / C; j++) for (let i = Math.floor((x - B.x) / C); i < (x - B.x + cw) / C; i++) if (i >= 0 && j >= 0 && i < w && j < h && land.m[j * w + i]) a++; return a * (s === stand ? .75 : 1) + spot.indexOf(s); };
  const best = spot.map(s => [cost(s), s]).sort((a, b) => a[0] - b[0])[0][1], move = () => { const [x, y] = corner(best); cart.style.left = x + 'px'; cart.style.top = y + 'px'; };
  if (best !== stand) { if (stand) { cart.classList.add('is-away'); setTimeout(() => { move(); cart.classList.remove('is-away'); }, 260); } else move(); stand = best; } else move();
  const [tx, ty] = corner(best), shut = new Uint8Array(w * h); boxes.push([tx - 24, ty - 22, tx + cw + 24, ty + ch + 22]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = B.x + i * C, y = B.y + j * C; if (x > tx - 24 && x < tx + cw + 24 && y > ty - 22 && y < ty + ch + 22) shut[j * w + i] = 1; }
  const free = (x0, y0, x1, y1) => boxes.every(b => x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3]), holdName = l => { f.font = l.font; l.letters.forEach(({ch, x, y, turn, lon}) => { const half = [...ch].length > 2 ? f.measureText(ch).width / 2 : 0, a = turn - lean(lon), c = Math.abs(Math.cos(a)) * half, s = Math.abs(Math.sin(a)) * half, e = l.size * .42; boxes.push([x - Math.max(e, c), y - Math.max(e, s), x + Math.max(e, c), y + Math.max(e, s)]); }); };
  if (V.pole) for (let v = steps().R; v < 90; v += steps().R) for (const turn of [0, 180]) {   // the parallels carry their numbers where the pole is on the sheet
    const lon = 90 * Math.round(P.lon / 90) + turn, lat = V.pole * (90 - v), [x, y] = to(lon, lat); if (x < B.x + 12 || x > B.x + B.w - 12 || y < B.y + 12 || y > B.y + B.h - 12 || !free(x - 9, y - 7, x + 9, y + 7)) continue;
    const l = {letters: [{ch: String(90 - v), lon, lat, x, y, turn: lean(lon)}], size: 10, font: `700 10px ${SERIF}`}; list.push(l); holdName(l); }
  // seas
  const dry = shut.slice(); for (let i = 0; i < dry.length; i++) if (land.m[i]) dry[i] = 1;
  const taken = new Set(), weigh = [];
  for (const s of seas) {
    if (s.rank > (near < 9 ? 2 : near < 14 ? 3 : near < 26 ? 5 : 9)) continue; const show = s.polys.filter(seen); if (!show.length || taken.has(s.name)) continue;
    const every = own && s.own || [[s.name, 'en']], at = every.map(o => to(o[2], o[3])); let set = false;
    for (const [who, [text, lang]] of every.entries()) {   // a sea has the name of each of its coasts, and each stands on its own side
    const r = region(c => show.forEach(p => run(c, p)), every.length > 1 ? dry.map((d, i) => { if (d) return d; const x = B.x + i % w * C, y = B.y + (i / w | 0) * C, near = at.map(([a, b]) => Math.hypot(a - x, b - y)); return near[who] > Math.min(...near) ? 1 : 0; }) : dry); if (!who) weigh.push([r.all, s]); if (r.count < 10) continue;
    const ocean = s.kind === 'ocean', name = caps(text, lang), open = FACE[lang] || /[^\u0000-\u024f\u1e00-\u1eff]/.test(text) ? `700 %px ${face(lang)}` : OPEN, top = ocean ? 34 : s.rank < 2 ? 24 : s.rank < 4 ? 17 : 13, big = [top, top * .82, top * .66, top * .53].map(v => Math.round(v)).filter(v => v >= (FACE[lang] ? 17 : 12)), all = [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60];
    let l = big.length && fit(r, name, {sizes: big, font: open, angles: all, wide: ocean ? 3.2 : 2.2, lang}); if (l) l.open = true;
    else l = fit(r, text, {sizes: [13, 11.5, 10], font: `${slant(lang)} 400 %px ${face(lang)}`, angles: [...all, 75, -75], wide: 1.12, lang});
    if (l) { l.water = true; list.push(l); holdName(l); set = true;   // no other sea is written across it
      for (const p of l.letters) { const e = l.size * .6 / C + 1, a = (p.x - B.x) / C, b = (p.y - B.y) / C; for (let j = Math.max(0, b - e | 0); j <= Math.min(h - 1, b + e); j++) for (let i = Math.max(0, a - e | 0); i <= Math.min(w - 1, a + e); i++) dry[j * w + i] = 1; } } }
    if (set) taken.add(s.name);
  }
  // countries
  const tally = [], label = (r, text, lang, font, folk) => { const top = Math.min(folk ? 14 : 24, 9 + Math.sqrt(r.count) * .22), l = fit(r, text, {sizes: [top, top * .8, top * .64].filter(v => v >= 9.5), font, angles: [0, -10, 10, -20, 20, -32, 32], wide: folk ? 1.3 : 2.6, lang}); if (l) { list.push(l); holdName(l); } };
  for (const c of on) {
    const r = region(k => c.show.forEach(q => trace(k, q)), shut); tally.push([r.all, c]); if (r.count < 14) continue;
    if (!era) { const [text, lang] = said(c); label(r, caps(text, lang), lang, `700 %px ${face(lang)}`); }
  }
  if (era) { const wet = shut.slice(); for (let i = 0; i < wet.length; i++) if (!land.m[i]) wet[i] = 1;
    for (const s of era.states) { s.show = s.rings.filter(seen); if (s.show.reduce((a, r) => a + r.half * 2 * Math.cos((r.low + r.high) / 2 * RAD) * (r.high - r.low), 0) * (near / C) ** 2 < 14) continue;
      const r = region(k => s.show.forEach(q => run(k, q)), wet, 'nonzero'); if (r.count < 14) continue;
      const [text, lang] = own && past[s.name] || [s.name, 'en']; label(r, caps(text, lang), lang, `700 %px ${face(lang)}`); }
    for (const s of era.peoples) if (seen(s)) { const r = region(k => run(k, s), wet); if (r.count > 6) label(r, s.name, 'en', `italic 400 %px ${SERIF}`, true); } }   // a people without a state has its name, and no border
  // the name of the sheet
  tally.sort((a, b) => b[0] - a[0]); const sum = tally.reduce((a, t) => a + t[0], 0), [much, first] = tally[0] ?? [0], east = P.lon > 55 || P.lon < -30;
  const share = key => { const o = {}; for (const [v, c] of tally) { const k = c.name === 'Russia' && east ? {continent: 'Asia', region: 'Northern Asia'}[key] : c[key]; o[k] = (o[k] ?? 0) + v; } return Object.entries(o).sort((a, b) => b[1] - a[1])[0]; };
  if (V.pole && Math.abs(90 - Math.abs(P.lat)) < 15) V.pole > 0 ? title(...(own ? ['Oceanus Arcticus', 'la'] : ['Arctic Ocean'])) : title('Antarctica');
  else if (much > sum * .9 && sum > w * h * .3 || much > sum * .7 && much * (C / near) ** 2 > first.area * .8) title(...(era ? [first.name] : said(first)));   // the country is nearly all on the sheet, or fills it
  else if (sum < w * h * .12 && weigh.length) { const s = weigh.sort((a, b) => b[0] - a[0])[0][1]; title(...(own && s.own ? s.own[0].slice(0, 2) : [s.name])); }
  else if (sum) { const r = share('region'); title(r[1] > sum * .82 ? r[0] : share('continent')[0]); }
  // towns
  const most = B.w * B.h / (small() ? 7000 : 7600), lead = found?.town ? [found.town] : []; let count = 0;
  for (const t of era ? lead : [...lead, ...towns]) {   // the towns are of today, and stay off a sheet of the past
    if (count > most) break; if (t.rank > (near < 10 ? 3 : near < 16 ? 6 : near < 30 ? 8 : 12) && !lead.includes(t)) continue; if (t.lat < V.low || t.lat > V.high || Math.abs(wrap(t.lon - P.lon)) > V.half) continue;
    const [x, y] = to(t.lon, t.lat); if (x < B.x + 8 || x > B.x + B.w - 8 || y < B.y + 8 || y > B.y + B.h - 8 || !free(x - 3, y - 3, x + 3, y + 3)) continue;
    const size = t.cap ? 11.5 : t.rank <= 2 ? 12.5 : t.rank <= 5 ? 11 : 10, [word, lang] = said(t), font = `${t.cap ? 700 : 400} ${size}px ${face(lang)}`, text = t.cap ? caps(word, lang) : word; f.font = font; const wide = f.measureText(text).width;
    for (const [dx, dy, align] of [[5, size * .3, 'left'], [-5, size * .3, 'right'], [0, -5, 'center'], [0, size + 1, 'center']]) {
      const a = x + dx - (align === 'right' ? wide : align === 'center' ? wide / 2 : 0), b = y + dy - size * .75; if (a < B.x + 3 || a + wide > B.x + B.w - 3 || b < B.y + 3 || !free(a - 2, b - 1, a + wide + 2, b + size * .95)) continue;
      list.push({dot: true, lon: t.lon, lat: t.lat, text, font, size, dx, dy, align, cap: t.cap}); boxes.push([a - 2, b - 1, a + wide + 2, b + size * .95], [x - 3, y - 3, x + 3, y + 3]); count++; break;
    }
  }
  // rivers, their names written along them
  const done = new Set();
  for (const r of rivers) {
    const [text, lang] = said(r); if (!text || done.has(text) || r.rank > (near < 12 ? 3 : near < 20 ? 5 : 9) || !seen(r)) continue; const size = 10, font = `${slant(lang)} 400 ${size}px ${face(lang)}`, chars = parts(text, lang), pts = []; f.font = font;
    const off = turn(r.lon); for (let i = 0; i < r.pts.length; i += 2) { put(r.pts[i] + off, r.pts[i + 1]); pts.push([X, Y]); } if (pts[0][0] > pts.at(-1)[0]) pts.reverse();
    const sum = [0]; for (let i = 1; i < pts.length; i++) sum.push(sum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const total = sum.at(-1), w1 = chars.map(c => f.measureText(c).width + .8), len = w1.reduce((a, b) => a + b, 0); if (total < len * 1.4) continue;
    const spotAt = s => { let i = 1; while (i < sum.length - 1 && sum[i] < s) i++; const q = (s - sum[i - 1]) / (sum[i] - sum[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * q, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * q]; };
    for (let s0 = (total - len) * .5, k = 0; k < 9; k++, s0 = (total - len) * [.5, .35, .65, .2, .8, .1, .9, .05, .95][Math.min(8, k)]) {
      let s = s0, last = null, ok = true; const letters = [];
      for (let i = 0; i < w1.length && ok; i++) { const a = spotAt(Math.max(0, s - 5)), b = spotAt(Math.min(total, s + w1[i] + 5)), m = spotAt(s + w1[i] / 2), turnAt = Math.atan2(b[1] - a[1], b[0] - a[0]), x = m[0] + Math.sin(turnAt) * 6, y = m[1] - Math.cos(turnAt) * 6; s += w1[i];
        if (Math.abs(turnAt) > 1.5 || last !== null && Math.abs(turnAt - last) > .34 || x < B.x + 8 || x > B.x + B.w - 8 || y < B.y + 8 || y > B.y + B.h - 8 || !free(x - 3.5, y - 4, x + 3.5, y + 4)) ok = false; last = turnAt; const [lon, lat] = from(x, y); letters.push({ch: chars[i], lon, lat, x, y, turn: turnAt + lean(lon)}); }
      if (ok) { const l = {letters: letters.filter(l => l.ch !== ' '), size, font, water: true}; list.push(l); holdName(l); done.add(text); break; }
    }
  }
  names = list;
}

// ----- the hills are drawn beside the page
const cutter = new Worker('hills.js'); let ready = false, order = 0;
cutter.onmessage = ({data}) => { if (data.ready) { ready = true; hills(); } else if (data.id === order) { strokes = data.strokes; ask(!rest && !fly.stop); } };
cutter.postMessage({url: new URL('height.webp', location).href});
const hills = () => ready && B.w && cutter.postMessage({p: {...P, x: P.x - B.x, y: P.y - B.y}, w: B.w, h: B.h, id: ++order});

// ----- moving the sheet
let asked = 0, rest = 0, idle = 0, still = false;   // `rest` is the clock that runs while the sheet is moved
const ask = (at = false) => { still = at; asked ||= requestAnimationFrame(() => { asked = 0; draw(!still); if (still) { clearTimeout(idle); idle = setTimeout(() => rest || fly.stop || cast(), 80); } }); };   // the types are cut while nothing moves, ready for the next pull
const settle = (wait = 160) => { clearTimeout(rest); rest = setTimeout(() => { rest = 0; compose(); hills(); ask(true); pole.ariaPressed = String(above()); if (own) letterpress(); if (location.hash !== '#' + where()) history.replaceState(null, '', '#' + where()); }, wait); };
const where = () => `${P.lon.toFixed(2)},${P.lat.toFixed(2)},${(P.k * RAD).toFixed(1)}${era ? ',' + era.year : ''}${own ? ',own' : ''}`;
const least = () => Math.min(B.h / 62, B.w / 50) / RAD, most = 110 / RAD;
function hold(x, y, lon, lat) {   // brings one place of the ground under one point of the sheet
  touch();
  if (Math.abs(P.phi) > 89.99) {   // round a pole the place keeps its distance from it, and the pole its line
    const r = (90 - sg * lat) * RAD * P.k, py = P.y - P.k * base, dx = x - P.x, dy = Math.sqrt(Math.max(0, r * r - dx * dx)), to = Math.abs(y - dy - py) < Math.abs(y + dy - py) ? y - dy : y + dy;
    P.lat = sg * 90 - (P.y - to) / P.k / RAD; touch(); P.lon = wrap(P.lon + wrap(lon - from(x, y)[0]));
  } else for (let i = 0; i < 4; i++) { const [a, b] = from(x, y); P.lon = wrap(P.lon + wrap(lon - a)); P.lat += lat - b; touch(); }
  touch();
}
const zoom = (x, y, by) => { touch(); const [a, b] = from(x, y); P.k = Math.max(least(), Math.min(most, P.k * by)); hold(x, y, a, b); ask(); settle(); };
const hands = new Map(); let grip = null;
const middle = () => { const p = [...hands.values()]; return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length, p.length > 1 ? Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) : 0]; };
const take = () => { if (!hands.size) return grip = null; const [x, y, d] = middle(); touch(); grip = {at: from(x, y), d, k: P.k}; };
cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); hands.set(e.pointerId, [e.clientX, e.clientY]); fly.stop?.(); take(); };
cv.onpointermove = e => {
  pointer = e.pointerType === 'mouse' && e.clientX > B.x && e.clientX < B.x + B.w && e.clientY > B.y && e.clientY < B.y + B.h ? [e.clientX, e.clientY] : null;
  if (!hands.has(e.pointerId)) { touch(); edge(); return; }
  hands.set(e.pointerId, [e.clientX, e.clientY]); const [x, y, d] = middle(); if (grip.d) P.k = Math.max(least(), Math.min(most, grip.k * d / grip.d)); hold(x, y, ...grip.at); ask(); settle();
};
cv.onpointerup = cv.onpointercancel = e => { hands.delete(e.pointerId); take(); };
cv.onpointerleave = () => { pointer = null; edge(); };
cv.addEventListener('wheel', e => { e.preventDefault(); fly.stop?.(); zoom(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? .05 : e.ctrlKey ? .01 : .0016))); }, {passive: false});
cv.ondblclick = e => zoom(e.clientX, e.clientY, 1.7);
cv.onkeydown = e => { const d = 60, m = {ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d]}[e.key]; if (m) { e.preventDefault(); fly.stop?.(); touch(); if (V.pole) { P.lon = wrap(P.lon + m[0] / 6); P.lat -= m[1] / P.k / RAD; } else { const [a, b] = from(P.x + m[0], P.y + m[1]); hold(P.x, P.y, a, b); } ask(); settle(); } else if (e.key === '+' || e.key === '=' || e.key === '-') zoom(P.x, P.y, e.key === '-' ? 1 / 1.35 : 1.35); };
function fly(lon, lat, k) {
  fly.stop?.(); k = Math.max(least(), Math.min(most, k)); const a = {...P}, dx = wrap(lon - a.lon), far = Math.hypot(dx * Math.cos(lat * RAD), lat - a.lat) * RAD * Math.min(a.k, k) / Math.hypot(B.w, B.h), dip = Math.min(1.5, Math.log(1 + far)), t0 = performance.now(), time = calm.matches ? 0 : 700 + 420 * dip; let on = true;
  fly.stop = () => { on = false; fly.stop = null; settle(0); };
  const go = now => { if (!on) return; const t = time ? Math.min(1, (now - t0) / time) : 1, e = t * t * (3 - 2 * t); P.lon = wrap(a.lon + dx * e); P.lat = t < 1 ? a.lat + (lat - a.lat) * e : lat; P.k = Math.max(least(), Math.exp(Math.log(a.k) * (1 - e) + Math.log(k) * e - dip * 4 * e * (1 - e))); draw(true); t < 1 ? requestAnimationFrame(go) : fly.stop(); };
  requestAnimationFrame(go);
}

// ----- the index: every place has its letters, as at the back of the atlas
const find = $('#find'), results = $('#found'), plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const gazetteer = [...lands.map(c => ({name: c.name, of: '', lon: c.lon, lat: c.lat, land: c})), ...towns.map(t => ({name: t.name, of: t.state, lon: t.lon, lat: t.lat, town: t}))].map(p => ({...p, key: plain(p.name)})), self = p => (p.land ?? p.town).own;
let hits = [], chosen = 0;
function letters({lon, lat}) {
  const [x, y] = to(lon, lat);
  if (cells?.pole) { if (x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h) return `${'ABCDEFGHIJKLMNOPQRSTUVWX'[Math.floor(((lon + 360) % 360) / 15)]} ${Math.abs(Math.round(lat))}°`; }
  else if (cells && x > B.x && x < B.x + B.w && y > B.y && y < B.y + B.h) { const c = Math.floor((P.lon + wrap(lon - P.lon)) / cells.G) - cells.west, r = cells.north - Math.floor(lat / cells.G); if (c >= 0 && c < 26 && r >= 0 && r < 26) return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[c] + ' ' + 'abcdefghijklmnopqrstuvwxyz'[r]; }
  return `${Math.abs(Math.round(lat))}° ${lat < 0 ? 'S.' : 'N.'} ${Math.abs(Math.round(lon))}° ${lon < 0 ? 'W.' : 'E.'}`;
}
function list() {
  const q = plain(find.value.trim()); if (q && /[^\u0000-\u024f]/.test(q) && !tongues.done) tongues().then(list);
  hits = q ? [...gazetteer.filter(p => p.key.startsWith(q) || (p.other ??= self(p) && plain(self(p)[0]))?.startsWith(q)), ...gazetteer.filter(p => !p.key.startsWith(q) && p.key.includes(' ' + q))].slice(0, small() ? 6 : 9) : []; chosen = Math.min(chosen, Math.max(0, hits.length - 1));
  results.replaceChildren(...hits.map((p, i) => { const li = document.createElement('li'), b = Object.assign(document.createElement('button'), {type: 'button', className: i === chosen ? 'is-on' : '', onclick: () => go(p)}); b.append(p.name); const beside = [self(p)?.[0], p.of !== p.name && p.of].filter(Boolean).join(', '); if (beside) b.append(Object.assign(document.createElement('i'), {textContent: beside})); b.append(Object.assign(document.createElement('b'), {textContent: letters(p)})); li.append(b); return li; }));
}
function go(p) { found = p.town ? p : null; find.value = p.name; results.replaceChildren(); hits = []; find.blur(); const r = p.land && p.land.rings.reduce((a, b) => (b.high - b.low) * b.half > (a.high - a.low) * a.half ? b : a); fly(r ? r.lon : p.lon, r ? (r.high + r.low) / 2 : p.lat, r ? Math.min(B.h / (r.high - r.low), B.w / (2 * r.half * Math.cos((r.high + r.low) / 2 * RAD))) * .72 / RAD : Math.max(P.k, 34 / RAD)); }
find.oninput = () => { chosen = 0; list(); }; find.onfocus = () => { find.select(); list(); };
find.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); chosen = (chosen + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % Math.max(1, hits.length); list(); } else if (e.key === 'Escape') { results.replaceChildren(); find.blur(); } };
$('.index').onsubmit = e => { e.preventDefault(); if (hits[chosen]) go(hits[chosen]); };
addEventListener('pointerdown', e => { if (!e.target.closest('.index')) { results.replaceChildren(); find.blur(); } });

// ----- the sheet
function size(first) {
  const s = small(), side = s ? 10 : 30, over = 42, under = s ? 74 : 32; F = s ? {band: 16, strip: 4, out: 5} : {band: 25, strip: 6, out: 9}; const o = F.band + F.strip + F.out;
  const mid = !first && B.w && from(P.x, P.y); W = innerWidth; H = innerHeight; DPR = Math.min(2.5, devicePixelRatio || 1);
  for (const c of [cv, rim]) { c.width = W * DPR; c.height = H * DPR; }
  B = {x: side + o, y: over + o, w: W - 2 * (side + o), h: H - over - under - 2 * o}; P.x = B.x + B.w / 2; P.y = B.y + B.h / 2;
  if (first) { const m = location.hash.slice(1).split(',').slice(0, 3).map(Number); if (m.length === 3 && m.every(Number.isFinite)) { P.lon = m[0]; P.lat = m[1]; P.k = m[2] / RAD; } else P.k = Math.max(B.h / 41, B.w / 74) / RAD; }
  P.k = Math.max(least(), Math.min(most, P.k)); scaled = 0; ruler();
}

// ----- each country in its own language: the names are fetched when they are first asked for, and the types of their letters when they are first on the sheet
let past = {};   // the states of the past, as they called themselves
const types = new Map(), tongues = () => tongues.asked ??= fetch('own.json').then(r => r.json()).then(o => {
  lands.forEach((c, i) => { if (o.lands[i]) c.own = [o.lands[i], o.langs[i]]; }); towns.forEach((t, i) => { if (o.towns[i]) t.own = [o.towns[i], o.states[D.towns[i][5]]]; }); seas.forEach((s, i) => { if (o.seas[i]) s.own = o.seas[i]; }); rivers.forEach((r, i) => { if (o.rivers[i]) r.own = o.rivers[i]; }); past = o.past; tongues.done = true;
});
async function letterpress() {   // brings the types that the sheet needs, then sets the names again
  const need = {}; for (const l of names) for (const ch of l.dot ? [l.text] : l.letters.map(l => l.ch)) { const m = l.font.match(/"(Noto [^"]+)"/); if (m) need[m[1]] = (need[m[1]] ?? '') + ch; }
  const fresh = Object.entries(need).filter(([name, text]) => [...text].some(ch => !(types.get(name)?.has(ch)))); if (!fresh.length) return;
  await Promise.all(fresh.map(async ([name, text]) => {
    if (!types.has(name)) { types.set(name, new Set()); await new Promise(done => { const l = Object.assign(document.createElement('link'), {rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:wght@400;700&display=swap`, onload: done, onerror: done}); document.head.append(l); }); }
    [...text].forEach(ch => types.get(name).add(ch)); await Promise.all([400, 700].map(w => document.fonts.load(`${w} 20px "${name}"`, text))).catch(() => {});
  }));
  titled = ''; compose(); ask(!rest && !fly.stop); letterpress();
}
const tongue = $('#tongue');
async function speak(on) { tongue.ariaPressed = String(on); if (on) await tongues(); own = on; titled = ''; settle(0); }
tongue.onclick = () => speak(!own);

// ----- the borders of the past: a rule of years under the map
const YEARS = [1279, 1500, 1530, 1600, 1650, 1700, 1783, 1815, 1880, 1900, 1914, 1923, 1939, 1945, 1949, 1953, 1960, 1975, 1991, 'Today'], year = $('#year'), book = new Map(); year.max = year.value = YEARS.length - 1;
function ruler() {
  const w = $('.years').clientWidth, a = 18, u = (w - 2 * a) / (YEARS.length - 1), on = +year.value, few = u < 34 ? 2 : 1; let s = '';
  YEARS.forEach((y, i) => { const x = a + u * i; s += `<path d="M${x} 7V14"/>`; if (i === on || !((YEARS.length - 1 - i) % few) && !(few > 1 && Math.abs(i - on) === 1)) s += `<text x="${x}" y="25"${i === on ? ' class="on"' : ''}>${y}</text>`; if (i % 2 === 0 && i < YEARS.length - 1) s += `<path class="k" d="M${x} 10.5H${x + u}"/>`; });
  const x = a + u * on; $('.years svg').innerHTML = `<path d="M${a} 9H${w - a}M${a} 12H${w - a}"/>${s}<path class="now" d="M${x} 8L${x - 4} 1H${x + 4}Z"/>`; year.ariaValueText = String(YEARS[on]);
}
function sheet(y, d) {   // the states of one day, each with the coasts and the borders that lie about it. Two neighbours share the line between them
  const all = d.arcs.map(a => { const pts = pack(a, 1); return {known: a[0], pts, ...bounds([pts])}; }), shores = arcs.filter(a => !a.land), touches = (a, r) => a.low < r.high && a.high > r.low && Math.abs(wrap(a.lon - r.lon)) < a.half + r.half;
  const round = refs => { const o = []; for (const i of refs) { const p = all[Math.abs(i) - 1].pts, by = i > 0 ? 2 : -2; for (let k = i > 0 ? 0 : p.length - 2; k >= 0 && k < p.length; k += by) o.push(p[k], p[k + 1]); } return {pts: Float32Array.from(o), ...bounds([o])}; };
  const states = d.states.map(([name, ink, list]) => { const rings = list.map(round); return {name, ink, rings, edge: [...shores.filter(a => rings.some(r => touches(a, r))), ...new Set(list.flat().map(i => all[Math.abs(i) - 1]).filter(a => a.known))]}; });
  const peoples = d.peoples.map(([name, ...v]) => { const [lon, lat, w, h] = v.map(x => x / 100), pts = new Float32Array(48); for (let i = 0; i < 24; i++) { pts[2 * i] = lon + w * Math.cos(i / 12 * Math.PI); pts[2 * i + 1] = lat + h * Math.sin(i / 12 * Math.PI); } return {name, pts, ...bounds([pts])}; });
  return {year: y, states, peoples, lines: all.filter(a => a.known)};
}
async function turnTo(y) {
  const i = YEARS.indexOf(y); if (i < 0) return; year.value = i; ruler();
  if (y !== 'Today' && !book.has(y)) book.set(y, sheet(y, await (await fetch(`years/${y}.json`)).json())); if (+year.value !== i) return;
  era = book.get(y) ?? null; $('.past').hidden = !era; $('.past span').textContent = {1914: 'of July 1914', 1939: 'of August 1939'}[y] ?? `at the end of ${y}`; settle(0);
}
year.oninput = () => turnTo(YEARS[year.value]);

// ----- the Arctic Ocean, seen from above the pole
const pole = $('#pole'); let before = null;
const above = () => V.pole > 0 && Math.abs(90 - P.lat) < 12;
pole.onclick = () => { if (above()) { const b = before ?? [13, 53, B.h / 41 / RAD]; before = null; fly(...b); } else { before = [P.lon, P.lat, P.k]; fly(P.lon, 90, Math.max(least(), Math.min(B.w, B.h) / 58 / RAD)); } };
{ const more = location.hash.slice(1).split(',').slice(3); size(true); if (more.includes('own')) { tongue.ariaPressed = 'true'; await tongues(); own = true; } const y = more.map(Number).find(v => YEARS.includes(v)); if (y) await turnTo(y); }
touch(); title('Europe'); scales(); compose(); draw(); hills(); if (own) letterpress();
addEventListener('resize', () => { size(); stand = ''; ask(); settle(80); });
// on paper the sheet keeps the size and the arrangement it has on screen
const paper = document.head.appendChild(document.createElement('style')), widths = [...$('link[href="atlas.css"]').sheet.cssRules].filter(r => r.media?.mediaText.includes('max-width')).map(r => [r.media, r.media.mediaText]);
addEventListener('beforeprint', () => { paper.textContent = `@page { size: ${innerWidth}px ${innerHeight}px; margin: 0; }`; for (const [m, was] of widths) m.mediaText = matchMedia(was).matches ? 'all' : 'not all'; });
addEventListener('afterprint', () => { for (const [m, was] of widths) m.mediaText = was; });
window.atlas = {P, draw, compose, fly, get names() { return names; }, get era() { return era; }, get V() { return V; }, turnTo, speak, hold, get strokes() { return strokes.length / 7; }, get ready() { return strokes.length > 0; }};
