// The electronic sounds, the choir and the bells are made here, in the browser. The classical instruments are recordings, see sounds.js.
import { SOUNDS } from './sounds.js';
// holy: offered only in the pieces that are marked holy, and nothing else is offered there
// name, group, oscillators [cents, side], filter [start, rest, seconds] as multiples of the note, and so on
const S7 = [[-23, 0], [-7, 0], [13, 0], [-13, 1], [7, 1], [24, 1], [0, 2]], S3 = [[-9, 0], [9, 1], [0, 2]], S2 = [[-14, 0], [14, 1]];
export const INST = {
  saw: { n: 'Supersaw', t: 'Leads', o: S7, f: [16, 7, .14], q: .9, min: 2200, s: .7, d: .14, r: .07, zap: 1700, click: .5, drive: 1.6, hp: 150, verb: .3, echo: .22, g: 1.43 },
  hoover: { n: 'Hoover', t: 'Leads', o: [[-16, 0], [15, 1], [-1200, 2], [-1212, 0], [4, 1]], sq: 1, f: [13, 6, .2], q: 1.6, min: 1500, s: .8, d: .2, r: .06, bend: -700, bt: .022, vib: 14, click: .3, drive: 2.6, hp: 120, verb: .25, echo: .15, g: 0.79 },
  hard: { n: 'Hardstyle lead', t: 'Leads', o: S3, f: [22, 9, .1], q: 5, min: 2600, s: .85, d: .12, r: .05, bend: 500, bt: .018, click: .8, drive: 9, hp: 260, verb: .35, echo: .25, g: 0.36 },
  square: { n: 'Square lead', t: 'Leads', w: 'square', o: [[-4, 0], [4, 1], [1200, 2]], f: [18, 10, .08], q: .7, min: 3000, s: .6, d: .09, r: .03, zap: 1200, click: .2, vib: 10, drive: 1.1, hp: 140, verb: .12, echo: .2, g: 0.95 },
  vox: { n: 'Vocal chop', t: 'Leads', o: S3, form: [[700, 1180, 2700], [420, 1750, 2600]], s: .85, d: .3, r: .08, bend: -350, bt: .028, vib: 16, click: .3, drive: 1.8, hp: 160, verb: .4, echo: .3, g: 1.5 },
  pluck: { n: 'Pluck', t: 'Plucks', o: S3, f: [20, 2.6, .055], q: 2.2, min: 500, s: .16, d: .11, r: .09, zap: 1900, click: .6, drive: 1.5, hp: 120, verb: .3, echo: .32, g: 1.75 },
  stab: { n: 'Rave stab', t: 'Plucks', o: [[-11, 0], [11, 1], [1200, 2], [-1200, 2]], f: [15, 4, .09], q: 1.4, min: 900, s: .22, d: .13, r: .06, zap: 2400, click: .8, drive: 3, hp: 150, verb: .3, echo: .15, g: 1.2 },
  acid: { n: 'Acid', t: 'Plucks', o: [[0, 2]], two: 1, f: [16, 2.4, .1], q: 13, min: 260, s: .7, d: .2, r: .035, click: .25, drive: 4, hp: 70, verb: .12, echo: .22, g: 0.29 },
  glass: { n: 'Glass bell', t: 'Plucks', fm: [3.5, 5, .12, 1.1], o: [[-3, 0], [3, 1]], s: .12, d: .32, r: .25, click: .3, drive: 1, hp: 180, verb: .45, echo: .3, g: 1.1 },
  gate: { n: 'Trance gate', t: 'Pads', o: S7, f: [9, 6, .3], q: 1, min: 1600, s: .95, d: .3, r: .06, chop: 1, click: .2, drive: 1.4, hp: 160, verb: .4, echo: .25, g: 1.6 },
  reese: { n: 'Reese bass', t: 'Basses', o: [[-15, 0], [15, 1], [-6, 1], [6, 0]], f: [14, 5, .12], q: 1.2, min: 420, sub: .6, s: .85, d: .15, r: .05, zap: 1500, click: .5, drive: 3.4, hp: 28, verb: .04, echo: 0, g: 0.54 },
  wobble: { n: 'Wobble bass', t: 'Basses', w: 'sawtooth', sq: 1, o: [[-8, 0], [8, 1], [0, 2]], f: [9, 5, .2], q: 7, min: 380, lfo: 1900, sub: .8, s: .95, d: .2, r: .05, click: .4, drive: 4.5, hp: 28, verb: .05, echo: 0, g: 0.36 },
  donk: { n: 'Donk bass', t: 'Basses', fm: [1, 7, .05, .7], o: [[0, 2]], sub: .55, s: .45, d: .13, r: .045, zap: 1200, click: .7, drive: 2.4, hp: 28, verb: .06, echo: 0, g: 0.6 },
  sub: { n: '808', t: 'Basses', w: 'sine', o: [[0, 2]], sub: .8, s: .7, d: .5, r: .09, zap: 3000, zt: .012, click: .6, drive: 3.2, hp: 24, verb: 0, echo: 0, g: 0.36 },
  choir: { n: 'Choir', holy: 1, sing: 1, o: [[-14, 0], [9, 0], [2, 0], [15, 1], [-10, 1], [-6, 1], [-3, 2], [6, 2]], form: [[760, 1160, 2850], [380, 820, 2700]], slow: .13, s: .92, d: .5, a: .085, r: .2, drive: .3, hp: 110, verb: .6, echo: 0, g: 2.8 },
  bells: { n: 'Bells', holy: 1, bell: [[1, 1, 1.3], [2, .4, .8], [3, .3, .55], [4.12, .14, .3], [5.43, .12, .16], [.5, .22, 1.5]], s: 1, d: 1, r: .55, click: .12, drive: .1, hp: 80, verb: .55, echo: 0, g: 1.55 },
};
// the recorded instruments: name, group, attack and release in seconds
const REC = { violin: ['Violin', 'Strings', .02, .09], viola: ['Violas', 'Strings', .025, .1], cello: ['Cellos', 'Strings', .02, .1], bass: ['Double bass', 'Strings', .02, .1], harp: ['Harp', 'Strings', .002, .35], recorder: ['Recorder', 'Winds', .015, .06], flute: ['Flute', 'Winds', .018, .07], oboe: ['Oboe', 'Winds', .015, .06], clarinet: ['Clarinet', 'Winds', .015, .06], bassoon: ['Bassoon', 'Winds', .015, .06], sax: ['Saxophone', 'Winds', .015, .07], trumpet: ['Trumpet', 'Brass', .012, .07], horn: ['Horn', 'Brass', .018, .08], trombone: ['Trombone', 'Brass', .015, .07], harpsichord: ['Harpsichord', 'Keyboards', .002, .07], piano: ['Piano', 'Keyboards', .002, .2], organ: ['Pipe organ', 'Keyboards', .012, .1], marimba: ['Marimba', 'Mallets', .002, .4], vibes: ['Vibraphone', 'Mallets', .002, .18] };
for (const [k, [n, t, a, r]] of Object.entries(REC)) INST[k] = { n, t, holy: k === 'piano' || k === 'organ', smp: SOUNDS[k].s, s: 1, d: 1, a, r, drive: .1, hp: 30, verb: .34, echo: 0, g: .77 * SOUNDS[k].g };
// can this sound play these notes? A recording may be stretched a little, and a few notes a little more
export const fits = (k, n) => { const s = INST[k].smp; if (!s) return true; const a = s[0][0], z = s.at(-1)[0]; return n.lo > a - 8.5 && n.hi < z + 6 && n.filter(x => x.p < a - 2.6 || x.p > z + 3.6).length < n.length * .1; };
const curves = {}, curve = k => curves[k] ||= Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * k) / Math.tanh(k));
const waves = new WeakMap, noise = ctx => { let b = waves.get(ctx); if (!b) { b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; waves.set(ctx, b); } return b; };

// Several detuned oscillators cost a lot for every note, so each mixture is made once as a loop of two seconds, one for every five semitones, and then replayed.
const bank = {}, FRESH = {}, base = p => 33 + 5 * Math.round((p - 33) / 5), level = I => (I.w === 'sine' ? 1 : .62) / Math.sqrt(I.o.length), shape = (I, i) => I.sq && i % 2 ? 'square' : I.w || 'sawtooth';
function wave(k, p, sr) {
  const I = INST[k], b = base(p), key = k + b + sr, len = I.sing ? 4 : 2; if (!I.o || I.fm || I.w === 'sine') return; if (bank[key]) return bank[key]; if (FRESH[key]) return;
  const O = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, sr * len, sr), hz = 440 * 2 ** ((b - 69) / 12), m = O.createChannelMerger(2), lv = level(I), G = v => { const g = O.createGain(); g.gain.value = v; return g; }, L = G(lv * 1.25), R = G(lv * 1.25), C = G(lv), S = G((I.sub || 0) * .7), turn = f => Math.round(f * len) / len; m.connect(O.destination); L.connect(m, 0, 0); R.connect(m, 0, 1); for (const g of [C, S]) { g.connect(m, 0, 0); g.connect(m, 0, 1); }
  const add = (type, f, to, i) => { const o = O.createOscillator(); o.type = type; o.frequency.value = turn(f); o.connect(to); if (I.sing) { const l = O.createOscillator(), d = G(f * .006); l.frequency.value = 4.5 + i * 3 % 8 / 4; l.connect(d).connect(o.frequency); l.start(); } o.start(); }; I.o.forEach(([c, s], i) => add(shape(I, i), hz * 2 ** (c / 1200), [L, R, C][s], i)); if (I.sub && hz > 62) add('sine', hz / 2, S);
  FRESH[key] = new Promise(done => { O.oncomplete = e => { bank[key] = e.renderedBuffer; done(); }; O.startRendering(); });
}
export const warm = (k, lo, hi, sr) => { for (let p = lo; p <= hi; p++) wave(k, p, sr); return Promise.all(Object.values(FRESH)); };

const files = {}; let asking = {};
// the recordings are fetched when a piece needs them
export const fetchSound = (ctx, k) => !INST[k].smp || files[k] || (asking[k] ||= (async () => { try { const r = await fetch(new URL(`sound/${k}.mp3`, import.meta.url)); if (!r.ok) throw r.status; const b = await ctx.decodeAudioData(await r.arrayBuffer()), d = b.getChannelData(0); let m = 0; for (let i = 0, e = b.sampleRate * .14; i < e; i++) if (Math.abs(d[i]) > Math.abs(d[m])) m = i; files[k] = { b, off: m / b.sampleRate - .05 }; } finally { delete asking[k]; } })());

// the fixed part behind one voice: distortion, low cut, and what goes to the room and to the echo
export function strip(ctx, k, out, room, echo) {
  const I = INST[k], i = ctx.createWaveShaper(), h = ctx.createBiquadFilter(), g = ctx.createGain(), a = ctx.createGain(), b = ctx.createGain(); i.curve = curve(I.drive); i.oversample = '2x';
  h.type = 'highpass'; h.frequency.value = I.hp; h.Q.value = .6; g.gain.value = I.g; a.gain.value = I.verb; b.gain.value = I.echo; i.connect(h).connect(g).connect(out); g.connect(a).connect(room); g.connect(b).connect(echo);
  return { k, in: i, end() { for (const n of [i, h, g, a, b]) n.disconnect(); } };
}
// one note. hard: a zap in the pitch, a click and an open filter. soft: the sound swells instead
export function play(ctx, st, hz, when, dur, vel, soft, unit, sub) {
  const I = INST[st.k]; if (I.smp && !files[st.k]) return; const src = [], nodes = [], end = when + dur, amp = ctx.createGain(), top = .34 * vel * (soft && I.s < .3 ? .7 : 1), a = soft ? I.smp ? Math.min(.09, Math.max(.035, dur * .35)) : Math.min(.16, Math.max(.045, dur * .6)) : Math.min(I.a || .0025, dur * .4), G = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); nodes.push(g); return g; };
  const osc = (type, f, c, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = c; o.connect(to); src.push(o); return o; };
  const s = soft ? Math.max(I.s, .55) : I.s, d = soft ? I.d * 2.2 : I.d, r = soft ? I.r * 1.8 : I.r, rest = top * (s + (1 - s) * Math.exp(-Math.max(0, dur - a) / d));
  amp.gain.setValueAtTime(0, when); amp.gain.linearRampToValueAtTime(top, when + a); amp.gain.setTargetAtTime(top * s, when + a, d); amp.gain.setValueAtTime(rest, Math.max(end, when + a + .002)); amp.gain.setTargetAtTime(0, Math.max(end, when + a + .002), r);
  let to = amp, last = st.in; if (I.chop) { const c = ctx.createGain(), q = unit / sub; nodes.push(c); c.connect(last); last = c; for (let t = when; t < end - .01; t += q) { c.gain.setTargetAtTime(1, t, soft ? .02 : .002); c.gain.setTargetAtTime(soft ? .4 : .05, t + q * .55, soft ? .04 : .012); } } amp.connect(last);
  const lp = x => { const f = ctx.createBiquadFilter(), lim = v => Math.min(17000, Math.max(I.min * .6, v)); f.type = 'lowpass'; f.Q.value = x ? I.q * .35 : I.q; const hi = lim(Math.max(I.min * 2, hz * I.f[0])), lo = lim(Math.max(I.min, hz * I.f[1])); if (soft) { f.frequency.setValueAtTime(lim(lo * .3), when); f.frequency.linearRampToValueAtTime(lo * .8, when + a * 1.4); } else { f.frequency.setValueAtTime(hi, when); f.frequency.setTargetAtTime(lo, when + .004, I.f[2]); } f.connect(to); nodes.push(f); to = f; return f; };
  if (I.form) { const m = ctx.createGain(); nodes.push(m); I.form[0].forEach((f0, i) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = [5, 9, 10][i]; b.frequency.setValueAtTime(I.form[soft ? 0 : 1][i], when); b.frequency.setTargetAtTime(f0, when, I.slow || .035); m.connect(b); b.connect(G([2.4, 1.7, .9][i], amp)); nodes.push(b); }); m.connect(G(.12, amp)); to = m; }
  else if (I.f) { const f = lp(); if (I.two) lp(1); if (I.lfo) { const l = osc('sine', sub === 3 ? 3 / unit : 2 / unit, 0, G(I.lfo, f.detune)); if (dur < unit * .4) l.frequency.value = 1 / dur; } }
  const pitch = 69 + 12 * Math.log2(hz / 440), W = wave(st.k, pitch, ctx.sampleRate);
  if (I.smp) {
    const { b, off } = files[st.k], z = I.smp.reduce((a, c) => Math.abs(c[0] - pitch) < Math.abs(a[0] - pitch) ? c : a), o = ctx.createBufferSource(); o.buffer = b; o.playbackRate.value = 2 ** ((pitch - z[0]) / 12); if (z.length > 3) { o.loop = true; o.loopStart = z[2] + off; o.loopEnd = z[3] + off; } o.connect(to); o.at = z[1] + off; if (z.length < 4) o.most = z[2] - z[1]; src.push(o);
  } else if (I.bell) for (const [x, v, t] of I.bell) { const g = G(v * .6, to); g.gain.setValueAtTime(v * .6, when); g.gain.setTargetAtTime(0, when, t * (1.5 - pitch / 110)); osc('sine', hz * x, 0, g); }
  else if (W) {
    const o = ctx.createBufferSource(), v = hz / (440 * 2 ** ((base(pitch) - 69) / 12)); o.buffer = W; o.loop = true; o.playbackRate.value = v; o.connect(to); o.at = I.sing ? Math.random() * 3.9 : soft ? Math.random() * 1.9 : .001 + Math.random() * .01; src.unshift(o);
    if (!soft && (I.zap || I.bend)) { o.playbackRate.setValueAtTime(v * 2 ** ((I.zap || I.bend) / 1200), when); o.playbackRate.setTargetAtTime(v, when, I.zap ? I.zt || .005 : I.bt); }
    if (I.vib && dur > .35) { const l = osc('sine', 5.6, 0, G(0, o.playbackRate)), m = nodes.at(-1); m.gain.setValueAtTime(0, when); m.gain.setTargetAtTime(v * I.vib / 1731, when + .22, .15); }
  } else {
  const mg = ctx.createChannelMerger(2); mg.connect(to); nodes.push(mg); const lv = I.fm ? 1 / Math.sqrt(I.o.length) : level(I), L = G(lv * 1.25, mg), R = ctx.createGain(), C = ctx.createGain(); R.gain.value = lv * 1.25; C.gain.value = lv; R.connect(mg, 0, 1); C.connect(mg, 0, 0); C.connect(mg, 0, 1); nodes.push(R, C); const side = [L, R, C];
  const pitched = []; I.o.forEach(([c, sd], i) => { const o = osc(I.fm ? 'sine' : shape(I, i), hz, c, side[sd]); pitched.push([o, c]); if (I.fm) { const m = ctx.createGain(), x = I.fm[1] * hz * vel; m.gain.setValueAtTime(soft ? x * .15 : x, when); m.gain.setTargetAtTime(hz * I.fm[3], when, I.fm[2]); m.connect(o.frequency); nodes.push(m); osc('sine', hz * I.fm[0], c, m); } });
  if (I.sub && hz > 62) { const o = osc('sine', hz / 2, 0, G(I.sub * .7, to)); pitched.push([o, 0]); }
  if (!soft) for (const [o, c] of pitched) { if (I.zap) { o.detune.setValueAtTime(c + I.zap, when); o.detune.setTargetAtTime(c, when, I.zt || .005); } else if (I.bend) { o.detune.setValueAtTime(c + I.bend, when); o.detune.setTargetAtTime(c, when, I.bt); } }
  if (I.vib && dur > .35) { const l = ctx.createOscillator(), m = ctx.createGain(); l.frequency.value = 5.6; m.gain.setValueAtTime(0, when); m.gain.setTargetAtTime(I.vib, when + .22, .15); l.connect(m); for (const [o] of pitched) m.connect(o.detune); src.push(l); nodes.push(m); }
  }
  const off = end + r * 7 + .02; for (const o of src) { if (o.most) o.start(when, o.at, o.most); else if (o.at) o.start(when, o.at); else o.start(when); o.stop(off); }
  if (I.click && !soft) { const b = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(); b.buffer = noise(ctx); f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = .5; g.gain.setValueAtTime(I.click * top * 1.5, when); g.gain.setTargetAtTime(0, when + .002, .0045); b.connect(f).connect(g).connect(st.in); b.start(when, Math.random() * .8, .05); src.push(b); nodes.push(f, g); }
  src[0].onended = () => { amp.disconnect(); for (const n of nodes) n.disconnect(); }; return { src, amp };
}
// the drum kit, drawn sample by sample
export function kit(ctx) {
  const sr = ctx.sampleRate, R = () => Math.random() * 2 - 1, make = (len, f) => { const n = len * sr | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = f(i / sr, i) * Math.min(1, (n - i) / (.004 * sr)); return b; }, hp = c => { let y = 0, l = 0; const a = Math.exp(-6.283 * c / sr); return x => { y = a * (y + x - l); l = x; return y; }; }, lp = c => { let y = 0; const a = 1 - Math.exp(-6.283 * c / sr); return x => y += a * (x - y); };
  const tone = (f, w = 1) => { let p = 0; return t => { p += f(t) / sr; return Math.sin(6.28318 * p) * w; }; }, kick = tone(t => 47 + 290 * Math.exp(-t / .011) + 70 * Math.exp(-t / .05)), h1 = hp(900), l1 = lp(5200), sh = hp(1500), sl = lp(8000), body = tone(t => 178 + 160 * Math.exp(-t / .012)), hh = hp(7500), ho = hp(6500), cr = hp(3800), boom = tone(t => 36 + 60 * Math.exp(-t / .12));
  const bursts = t => { let v = 0; for (const o of [0, .011, .021]) if (t >= o) v = Math.exp(-(t - o) / .0045); return Math.max(v, t > .03 ? .75 * Math.exp(-(t - .03) / .075) : 0); };
  return {
    kick: make(.4, t => Math.tanh(2.6 * (kick(t) / (1 + Math.exp((t - .215) / .034)) + R() * .55 * Math.exp(-t / .0022))) * .98),
    clap: make(.4, t => Math.tanh(1.9 * l1(h1(R())) * bursts(t)) * .9),
    hat: make(.07, t => hh(R()) * Math.exp(-t / .013) * .8), open: make(.3, t => ho(R()) * Math.exp(-t / .075) * .7),
    crash: make(2.2, t => cr(R()) * Math.exp(-t / .5) * .6), boom: make(1.3, t => Math.tanh(1.8 * boom(t)) * Math.exp(-t / .42)),
  };
}
// when the drums play: section by section, levels 0 to 4. The beat stays even throughout
export function beats(p) {
  const { k, bar, sub, half, s } = p.dr, E = [], add = (b, n, v) => E.push({ b, n, v });
  s.forEach(([b0, lv, bb = bar], i) => {
    const b1 = s[i + 1]?.[0] ?? p.end, was = s[i - 1]?.[1] ?? 0, N = Math.round((b1 - b0) / k); if (lv === 3 && was < 3) { add(b0, 'crash', .8); add(b0, 'boom', .7); }
    for (let u = 0; u < N; u++) {
      const t = b0 + u * k;
      if (lv === 4) { if (u % 2 === 0) { add(t, 'kick', 1); add(t, 'clap', .75); } if (u % 8 === 0) { add(t, 'crash', .7); add(t, 'boom', .8); } }
      else if (half) { const q = u % 8; if (lv >= 2) { if (q === 0 || q === 5) add(t, 'kick', q ? .8 : 1); if (q === 2 || q === 6) add(t, 'clap', .75); if (q === 3) add(t + k / 2, 'kick', .7); } if (lv) for (let j = 0; j < sub; j++) add(t + j * k / sub, 'hat', [.55, .25, .42, .25][j] * (lv > 1 ? 1 : .7)); }
      else {
        if (lv >= 2) add(t, 'kick', lv === 3 ? 1 : .85); if (lv === 1 && u % bb === 0) add(t, 'kick', .7);
        if (lv === 3 && (bb === 3 ? u % 6 % 2 === 1 : u % 2 === 1)) add(t, 'clap', .8);
        if (lv) for (let j = 0; j < sub; j++) { const mid = j * 2 === sub || sub === 3 && j === 2; if (mid && lv > 1) add(t + j * k / sub, 'open', lv === 3 ? .55 : .4); else if (j || lv > 1) add(t + j * k / sub, 'hat', (j ? .4 : .28) * (lv === 1 ? .7 : 1)); }
      }
    }
  });
  return E.sort((a, b) => a.b - b.b);
}
