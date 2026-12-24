import { PIECES as FREE } from './pieces.js';
import { ITALIAN } from './italian.js';
import { CONCERTO } from './concerto.js';
import { ARIOSO } from './arioso.js';
import { AIR } from './air.js';
import { INST, strip, play, warm, fetchSound, fits, kit, beats } from './synth.js';
const $ = s => document.querySelector(s), U = 96, ink = '#111', COL = ['#257de0', '#f47230', '#00a888', '#d99400', '#e0558f', '#008a17', '#7d55d6'];
const PIECES = [...FREE.slice(0, 3), ...ITALIAN, ...FREE.slice(3), ...CONCERTO, ...ARIOSO, AIR];
for (const p of PIECES) {
  p.v = p.v.map(a => { const n = []; for (let k = 0, t = 0; k < a.length; k += 3) { t += a[k]; n.push({ t: t / U, e: (t + a[k + 1]) / U, p: a[k + 2] }); } n.lo = Math.min(...n.map(x => x.p)); n.hi = Math.max(...n.map(x => x.p)); n.long = Math.max(...n.map(x => x.e - x.t)); n.mean = n.reduce((s, x) => s + x.p, 0) / n.length; return n; }); p.lo = Math.min(...p.v.map(v => v.lo)); p.hi = Math.max(...p.v.map(v => v.hi)); p.drums = beats(p); p.kicks = p.drums.filter(e => e.n === 'kick').map(e => e.b);
  // beats to seconds, with the slower places
  const cut = [0, ...p.slow.flatMap(s => s.slice(0, 2)), p.end].sort((a, b) => a - b); p.map = [[0, 0]]; for (let i = 1; i < cut.length; i++) { if (cut[i] === cut[i - 1]) continue; const m = (cut[i] + cut[i - 1]) / 2, f = p.slow.find(s => s[0] <= m && m < s[1])?.[2] || 1, l = p.map.at(-1); p.map.push([cut[i], l[1] + (cut[i] - l[0]) * 60 / p.bpm * f]); } p.sec = p.map.at(-1)[1];
}
const via = (m, x, a, b) => { let i = 1; while (i < m.length - 1 && m[i][a] < x) i++; const p = m[i - 1], q = m[i]; return p[b] + (x - p[a]) * (q[b] - p[b]) / (q[a] - p[a]); }, secAt = b => via(P.map, b, 0, 1), beatAt = s => via(P.map, s, 1, 0);

// ================================================================ two ways in: classical instruments, or synthesizers with drums. The holy piece is only in the first
const WAYS = { orthodox: { first: 'jesu', set: 'As written' }, blasphemous: { first: 'it3', set: 'Mixed' } }, of = w => PIECES.filter(p => w === 'orthodox' || !p.holy); let way = null;
const OWN = { kc: ['violin', 'violin', 'viola', 'cello', 'harpsichord', 'harpsichord'], ario: ['cello', 'piano', 'piano'], air: ['violin', 'violin', 'viola', 'cello'] }; // what the music was written for, everything else is for harpsichord

// ================================================================ sets of sounds: the highest voice, those between, the lowest
const SETS = { Mixed: 0, 'Big room': ['saw', 'stab', 'reese'], Trance: ['pluck', 'gate', 'donk'], House: ['stab', 'pluck', 'donk'], Acid: ['acid', 'pluck', 'acid'], Hardstyle: ['hard', 'hoover', 'sub'], Dubstep: ['vox', 'stab', 'wobble'], Chiptune: ['square', 'square', 'square'] };
const FAMILY = { 'As written': 0, Strings: { violin: 71, viola: 61, cello: 49 }, Winds: { flute: 78, oboe: 71, clarinet: 63, bassoon: 48 }, Brass: { trumpet: 71, horn: 58, trombone: 46 }, Harpsichord: { harpsichord: 60 }, Piano: { piano: 60 }, 'Pipe organ': { organ: 60 } }; // each voice gets the member that lies nearest
const all = k => [k, k, k], SACRED = { Mixed: 0, Piano: all('piano'), 'Pipe organ': all('organ'), Choir: all('choir'), Bells: all('bells') }, sets = () => P.holy ? SACRED : way === 'orthodox' ? FAMILY : SETS, setOf = name => { if (sets() === FAMILY && !FAMILY[name]) return OWN[P.id] || P.v.map(() => 'harpsichord'); const f = sets() === FAMILY && FAMILY[name]; if (f) return P.v.map(n => Object.keys(f).filter(k => fits(k, n)).sort((a, b) => Math.abs(f[a] - n.mean) - Math.abs(f[b] - n.mean))[0] || 'piano'); const s = sets()[name]; if (!s) return P.mix; const o = P.v.map((v, i) => i).sort((a, b) => P.v[b].mean - P.v[a].mean); return P.v.map((v, i) => s[i === o[0] ? 0 : i === o.at(-1) ? 2 : 1]); };

let P, V, ctx, bus, duck, room, hall, echo, tap, box, drumBus, on = false, pos = 0, t0 = 0, s0 = 0, speed = 1, timer, di = 0, soft = true, drums = false; const live = new Set;
function audio(c) {
  if (ctx) return; ctx = c || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' });
  const end = ctx.createWaveShaper(), lim = ctx.createDynamicsCompressor(), main = ctx.createGain(); end.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = i / 2048 - 1; return Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .27 * Math.tanh((Math.abs(x) - .7) / .27)); }); lim.threshold.value = -9; lim.ratio.value = 5; lim.knee.value = 6; lim.attack.value = .006; lim.release.value = .11; main.gain.value = .44; main.connect(lim).connect(end).connect(ctx.destination);
  duck = ctx.createGain(); duck.connect(main); bus = ctx.createGain(); bus.connect(duck); drumBus = ctx.createGain(); drumBus.gain.value = drums ? .72 : 0; drumBus.connect(main);
  const space = (len, wait, fall, much) => { const r = ctx.createConvolver(), n = ctx.sampleRate * len | 0, b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate; y += (.7 * Math.exp(-t * 2) + .1) * ((Math.random() * 2 - 1) - y); d[i] = t < wait ? 0 : y * Math.exp(-t * fall); } } r.buffer = b; const g = ctx.createGain(); g.gain.value = much; r.connect(g).connect(duck); return r; }; room = space(1.7, .014, 3.8, .5); hall = space(4.6, .03, 1.45, .5);
  echo = ctx.createGain(); const l = ctx.createDelay(2), r = ctx.createDelay(2), f = ctx.createGain(), m = ctx.createChannelMerger(2); f.gain.value = .36; echo.connect(l); l.connect(r); r.connect(f).connect(l); l.connect(m, 0, 0); r.connect(m, 0, 1); m.connect(duck); tap = [l, r]; box = kit(ctx);
}
const unit = () => P.dr.k * 60 / P.bpm / speed, hz = p => 440 * 2 ** ((p - 69) / 12), keep = x => { if (!x) return; live.add(x); x.src[0].addEventListener('ended', () => live.delete(x)); };
function hit(e, w) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = box[e.n]; g.gain.value = e.v * ({ kick: 1, clap: .62, hat: .3, open: .34, crash: .42, boom: .6 })[e.n]; s.connect(g).connect(drumBus); s.start(w); keep({ src: [s], amp: g });
  if (e.n === 'kick' && drums) { const u = unit(); duck.gain.setTargetAtTime(P.calm ? .6 : .36, w, .003); duck.gain.setTargetAtTime(1, w + Math.min(.07, u * .16), u * .2); } }
const heard = () => on ? Math.max(s0, here() - (ctx.outputLatency || ctx.baseLatency || 0) * speed) : here(); // what the listener hears now
const here = () => on ? Math.min(P.sec, s0 + Math.max(0, ctx.currentTime - t0) * speed) : pos, clock = b => t0 + (secAt(b) - s0) / speed;
function tick() {
  if (!on) return; const now = ctx.currentTime, till = now + (document.hidden ? 1.7 : .26), u = unit();
  for (const v of V) while (v.i < v.n.length) {
    const n = v.n[v.i], w = clock(n.t); if (w > till) break; const x = v.n[++v.i], late = Math.max(0, now + .015 - w); let d = clock(n.e) - w - late; if (d < .025) continue; const next = x && x.t - n.e < .02 && x.t > n.t;
    if (soft) d += next ? .04 : 0; else d -= Math.min(.03, d * .16); const x2 = n.t / P.dr.k % 1 < .01; keep(play(ctx, v.strip, hz(n.p), w + late, d, x2 ? 1 : .84, soft, u, P.dr.sub === 3 ? 3 : 4));
  }
  while (di < P.drums.length) { const e = P.drums[di], w = clock(e.b); if (w > till) break; di++; if (w > now - .02) hit(e, Math.max(now, w)); }
  if (here() >= P.sec) { stop(); pos = 0; draw(); }
}
function start(at) { s0 = at; t0 = ctx.currentTime + .08; const b = beatAt(at); for (const v of V) { v.i = v.n.findIndex(n => n.e > b + .05); if (v.i < 0) v.i = v.n.length; } di = P.drums.findIndex(e => e.b >= b - .01); if (di < 0) di = P.drums.length; const e = Math.min(1.9, unit() * (P.dr.sub === 3 ? 2 / 3 : .75)); for (const d of tap) d.delayTime.value = e; on = true; clearInterval(timer); timer = setInterval(tick, 50); tick(); $('#play').textContent = 'Pause'; requestAnimationFrame(frame); }
function level() { duck.gain.cancelScheduledValues(ctx.currentTime); duck.gain.setTargetAtTime(1, ctx.currentTime, .02); }
function hush() { const t = ctx.currentTime; for (const { src, amp } of live) { amp.gain.cancelScheduledValues(t); amp.gain.setTargetAtTime(0, t, .015); for (const o of src) try { o.stop(t + .12); } catch { } } live.clear(); level(); }
function stop() { pos = here(); on = false; clearInterval(timer); hush(); $('#play').textContent = 'Play'; }
let waits = false; async function toggle() { if (on) { stop(); return draw(); } if (waits) return; audio(); wire(); const p = P; waits = true; $('#play').textContent = 'Loading'; try { await ctx.resume(); await Promise.all(V.map(v => fetchSound(ctx, v.k))); } catch { } waits = false; $('#play').textContent = 'Play'; if (p === P && !on) start(pos >= P.sec - .05 ? 0 : pos); }
function seek(s) { s = Math.max(0, Math.min(P.sec - .05, s)); if (on) { hush(); start(s); } else { pos = s; draw(); } }

// ================================================================ the score
const mix = (c, k) => { const n = parseInt(c.slice(1), 16); return `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(x => Math.round(x + (255 - x) * k)).join()})`; }, LINE = COL.map(c => mix(c, .66));
const score = $('#score'), whole = $('#whole'); let still;
function fit(c) { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return [g, w, h]; }
const quiet = v => v.mute || V.some(x => x.solo) && !v.solo;
function overview() { const [g, w, h] = fit(whole); still = document.createElement('canvas'); still.width = whole.width; still.height = whole.height; const s = still.getContext('2d'), d = whole.width / w, pad = 32 * Math.min(1, w / 900); s.scale(d, d); whole.pad = pad; const X = b => pad + secAt(b) / P.sec * (w - 2 * pad), Y = p => h - 9 - (p - P.lo) / (P.hi - P.lo) * (h - 18); V.forEach((v, i) => { s.fillStyle = quiet(v) ? '#e6e6e6' : COL[i]; for (const n of v.n) { const x = X(n.t); s.fillRect(x, Y(n.p) - 1.1, Math.max(1, X(n.e) - x - .3), 2.2); } }); }
function draw() {
  const sec = heard(), b = beatAt(sec), [g, w, h] = fit(score), phone = w < 700, px = P.px * (phone ? .72 : 1), x0 = w * (phone ? .3 : .36), rows = P.hi - P.lo + 5, rh = h / rows, th = Math.min(11, Math.max(5, rh * .92)), X = t => x0 + (t - b) * px, Y = p => h - (p - P.lo + 2.2) * rh, from = b - x0 / px, to = b + (w - x0) / px;
  let kick = 0; if (on && drums) { let l = 0, r = P.kicks.length; while (l < r) { const m = l + r >> 1; if (P.kicks[m] <= b) l = m + 1; else r = m; } if (l) kick = Math.exp(-(sec - secAt(P.kicks[l - 1])) / speed * 9); }
  g.clearRect(0, 0, w, h); g.fillStyle = ink; g.fillRect(x0 - .75 - kick, 0, 1.5 + 2 * kick, h); g.font = `${phone ? 13 : 14.5}px Helvetica,Arial,sans-serif`; g.textBaseline = 'alphabetic'; const names = [];
  V.forEach((v, i) => {
    let k = 0, hiK = v.n.length; while (k < hiK) { const m = k + hiK >> 1; if (v.n[m].t < from - v.n.long) k = m + 1; else hiK = m; } const dim = quiet(v); let sounds = false;
    g.strokeStyle = dim ? '#eee' : LINE[i]; g.lineWidth = 1.4; g.beginPath(); for (let j = k; j < v.n.length - 1 && v.n[j].t < to; j++) { const a = v.n[j], c = v.n[j + 1]; if (c.t >= a.e - .02 && c.t - a.e < .3) { g.moveTo(X(a.e) - 2, Y(a.p)); g.lineTo(X(c.t) + 1, Y(c.p)); } } g.stroke();
    for (let j = k; j < v.n.length && v.n[j].t < to; j++) { const n = v.n[j], x = X(n.t), l = Math.max(2, (n.e - n.t) * px - 1.5), now = on && n.t <= b && n.e > b && !dim; if (now) sounds = true; const t = now ? th + 6 + 8 * kick : th; g.fillStyle = dim ? '#e4e4e4' : COL[i]; g.fillRect(x, Y(n.p) - t / 2, l, t); if (now) { g.strokeStyle = ink; g.lineWidth = 2; g.strokeRect(x, Y(n.p) - t / 2, l, t); } }
    if (b < .01 && !on && v.n[0].t < 4) names.push([v.name, Y(v.n[0].p) + 5]);
    if (v.lit !== sounds) { v.lit = sounds; v.el.classList.toggle('on', sounds); }
  });
  g.textAlign = 'right'; g.fillStyle = ink; let low = 0; for (const [t, y] of names.sort((a, c) => a[1] - c[1])) { low = Math.max(low + 17, y); g.fillText(t, x0 - 12, Math.min(low, h - 4)); } g.textAlign = 'left';
  const [o, ow, oh] = fit(whole); o.clearRect(0, 0, ow, oh); if (still?.width) o.drawImage(still, 0, 0, ow, oh); const pd = whole.pad, xx = pd + sec / P.sec * (ow - 2 * pd); o.fillStyle = ink; o.fillRect(xx - 1, 0, 2, oh);
  const f = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, 0)}`; $('#time').textContent = `${f(sec / speed)} / ${f(P.sec / speed)}`; whole.setAttribute('aria-valuemax', Math.round(P.sec)); whole.setAttribute('aria-valuenow', Math.round(sec)); whole.setAttribute('aria-valuetext', $('#time').textContent);
}
function frame() { if (!on) return; draw(); requestAnimationFrame(frame); }
let drag; score.onpointerdown = e => { drag = { x: e.clientX, b: beatAt(here()), was: on, moved: false }; score.setPointerCapture(e.pointerId); };
score.onpointermove = e => { if (!drag) return; const d = e.clientX - drag.x; if (!drag.moved && Math.abs(d) < 5) return; if (!drag.moved) { drag.moved = true; if (on) stop(); } const b = Math.max(0, Math.min(P.end - .1, drag.b - d / (P.px * (score.clientWidth < 700 ? .72 : 1)))); pos = secAt(b); draw(); };
score.onpointerup = score.onpointercancel = e => { const d = drag; drag = null; if (!d) return; if (d.moved) { if (d.was) start(pos); } else if (e.type === 'pointerup') toggle(); };
const spot = e => seek((e.clientX - whole.getBoundingClientRect().left - whole.pad) / (whole.clientWidth - 2 * whole.pad) * P.sec); let slide = false; whole.onpointerdown = e => { slide = true; whole.setPointerCapture(e.pointerId); spot(e); }; whole.onpointermove = e => { if (slide) spot(e); }; whole.onpointerup = whole.onpointercancel = () => slide = false;
whole.onkeydown = e => { const d = { ArrowLeft: -5, ArrowRight: 5, PageDown: -20, PageUp: 20 }[e.key]; if (e.key === 'Home') seek(0); else if (d) seek(here() + d); else return; e.preventDefault(); };
addEventListener('keydown', e => { if (e.key === ' ' && way && !e.target.closest('button,select,input,a')) { e.preventDefault(); toggle(); } });

// ================================================================ voices and pieces
function gains() { V.forEach(v => { const q = quiet(v); if (v.gain) v.gain.gain.setTargetAtTime(q ? 0 : 1, ctx.currentTime, .02); v.el.classList.toggle('off', q); v.el.querySelector('.s').setAttribute('aria-pressed', !!v.solo); v.el.querySelector('.m').setAttribute('aria-pressed', !!v.mute); }); overview(); if (!on) draw(); }
// a recording that is still on its way leaves the old sound playing until it is there
function use(v) { if (!v.gain || v.strip?.k === v.k) return; const k = v.k, swap = () => { if (v.k !== k || v.strip?.k === k || !V.includes(v)) return; const old = v.strip; v.strip = strip(ctx, k, v.gain, v.room, v.echo); if (old) setTimeout(() => old.end(), 1500); }; warm(k, v.n.lo, v.n.hi, ctx.sampleRate); const f = fetchSound(ctx, k); if (f.then && v.strip) f.then(swap, swap); else { f.catch?.(() => { }); swap(); } }
function wire() { if (!ctx) return; V.forEach((v, i) => { if (!v.gain) { const lane = to => { const g = ctx.createGain(); g.connect(to); return g; }; v.out = ctx.createGain(); v.gain = v.out; const pan = ctx.createStereoPanner?.(); if (pan) { const low = P.v[i].mean === Math.min(...P.v.map(x => x.mean)); pan.pan.value = low || V.length < 3 ? 0 : (i / (V.length - 1) - .5) * .7; v.gain.connect(pan).connect(bus); } else v.gain.connect(bus); v.room = lane(P.holy ? hall : room); v.echo = lane(echo); } use(v); }); bus.gain.value = 1.8 * (P.vol || 1) / Math.sqrt(V.length); }
function same() { const is = n => { const s = setOf(n); return V.every((v, i) => v.k === s[i]); }, all = Object.keys(sets()), last = WAYS[way].set, now = all.includes(last) && is(last) ? last : all.find(is); for (const b of $('#sets').children) b.setAttribute('aria-pressed', b.textContent === now); }
function choose(ks) { V.forEach((v, i) => { if (v.k !== ks[i]) { v.k = ks[i]; v.el.querySelector('select').value = v.k; use(v); } }); same(); }
// every piece keeps its own setting. Soft start is on at first, except in the pieces marked crisp
function gentle(x) { P.gentle = soft = x; $('#soft').setAttribute('aria-pressed', x); }
function beat(x) { drums = x; $('#drums').setAttribute('aria-pressed', x); if (ctx) { drumBus.gain.setTargetAtTime(x ? .72 : 0, ctx.currentTime, .01); if (!x) level(); } if (!on && P) draw(); }
const opt = ([k, I]) => `<option value="${k}">${I.n}</option>`, list = Object.entries(INST), HOLY = ['piano', 'organ', 'choir', 'bells'].map(k => opt([k, INST[k]])).join(''), opts = n => [...new Set(list.map(x => x[1].t).filter(Boolean))].map(t => [t, list.filter(x => x[1].t === t && !!x[1].smp === (way === 'orthodox') && fits(x[0], n)).map(opt).join('')]).filter(x => x[1]).map(([t, o]) => `<optgroup label="${t}">${o}</optgroup>`).join('');
function open(p, stay) {
  if (on) stop(); const old = V; if (old && ctx) setTimeout(() => { for (const v of old) { v.strip?.end(); for (const g of [v.gain, v.room, v.echo]) g?.disconnect(); } }, 300); P = p; pos = 0; $('#voices').innerHTML = ''; const last = WAYS[way].set, ks = setOf(last in sets() ? last : Object.keys(sets())[0]); V = p.v.map((n, i) => ({ n, name: p.names[i], k: ks[i], i: 0 }));
  V.forEach((v, i) => { const e = v.el = document.createElement('div'); e.className = 'v'; e.style.setProperty('--c', COL[i]); e.innerHTML = `<i></i><span>${v.name}</span><select aria-label="Sound of: ${v.name}">${p.holy ? HOLY : opts(v.n)}</select><button class="s">Solo</button><button class="m">Mute</button>`; const s = e.querySelector('select'); s.value = v.k; s.onchange = () => { v.k = s.value; use(v); same(); }; e.querySelector('.s').onclick = () => { v.solo = !v.solo; if (v.solo) v.mute = false; gains(); }; e.querySelector('.m').onclick = () => { v.mute = !v.mute; if (v.mute) v.solo = false; gains(); }; $('#voices').append(e); });
  $('#sets').innerHTML = Object.keys(sets()).map(x => `<button>${x}</button>`).join(''); $('#drums').hidden = way === 'orthodox'; gentle(p.gentle ??= !p.crisp); if (ctx) wire(); for (const b of $('#pieces').children) b.setAttribute('aria-pressed', b.dataset.i === p.id); $('#text').innerHTML = `<h2>${p.title}</h2><p class="o">${p.opus}</p><p>${p.text}</p>`; same(); gains(); if (!stay) history.replaceState(null, '', `#${way}/${p.id}`);
}
// the address says which way and which piece: #orthodox/jesu. Without it the page shows the two ways
function route() {
  const [w, id] = location.hash.slice(1).split('/'), old = way; if (!(w in WAYS)) { if (on) stop(); way = null; delete document.body.dataset.way; return; }
  const ps = of(w), p = ps.find(p => p.id === id) || ps.find(p => p === P) || ps.find(p => p.id === WAYS[w].first); if (w === old && p === P) return history.replaceState(null, '', `#${w}/${p.id}`);
  if (w !== old) { if (on) stop(); way = w; document.body.dataset.way = w; for (const a of document.querySelectorAll('#way a')) a.hash === '#' + w ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); $('#pieces').innerHTML = ps.map(p => `<button data-i="${p.id}">${p.tab}<small>${p.sub}</small></button>`).join(''); if (w === 'orthodox') beat(false); if (!old) scrollTo(0, 0); }
  open(p);
}
$('#pieces').onclick = e => { const b = e.target.closest('button'); if (b) open(PIECES.find(p => p.id === b.dataset.i)); };
$('#sets').onclick = e => { const b = e.target.closest('button'); if (b) { WAYS[way].set = b.textContent; choose(setOf(b.textContent)); } };
$('#play').onclick = toggle; $('#drums').onclick = () => beat(!drums); $('#soft').onclick = () => gentle(!soft); $('#tempo input').oninput = e => { const s = here(); speed = e.target.value / 100; $('#tempo output').textContent = e.target.value + '%'; if (on) { hush(); start(s); } else draw(); };
document.addEventListener('visibilitychange', tick); new ResizeObserver(() => { if (way) { overview(); draw(); } }).observe(score); addEventListener('hashchange', route); route();
export const player = { get now() { return { way, on, sec: here(), heard: heard(), live: live.size, ctx, V, P, soft, drums, bus }; }, open, choose, setOf, seek, toggle, secAt, beatAt, PIECES, INST, COL, LINE, sets, quiet, fetchSound }; // for the console
