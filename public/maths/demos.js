// One small working model for every field. S: canvas state {g,W,H,p (settings),say(text)}. draw runs every frame if live, otherwise after a change
const B = '#1f4bff', K = '#111', G = '#c9c9c9', L = '#ececec', M = '#666', TAU = 6.283185307, { sin, cos, sqrt, abs, PI, min, max, round, floor, ceil, exp, log, random } = Math;
const gauss = () => sqrt(-2 * log(1 - random())) * cos(TAU * random()), n0 = x => round(x).toLocaleString('en');
const mi = x => `<mi>${x}</mi>`, mo = x => `<mo>${x}</mo>`, mn = x => `<mn>${x}</mn>`, row = (...a) => `<mrow>${a.join('')}</mrow>`, sup = (a, b) => `<msup>${a}${b}</msup>`, sub = (a, b) => `<msub>${a}${b}</msub>`, fr = (a, b) => `<mfrac>${a}${b}</mfrac>`, fn = x => `<mo lspace=".18em" rspace=".18em">${x}</mo>`, eq = (...a) => `<math display="block">${a.join('')}</math>`;
const txt = (g, s, x, y, c = K, a = 'left', f = 15) => { g.fillStyle = c; g.textAlign = a; g.font = `${f}px "IBM Plex Mono",monospace`; g.fillText(s, x, y); };
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
const line = (g, P, c, w = 2) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const image = (S, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); return { c, x, d: x.createImageData(w, h) }; };
const put = (S, I, x, y, w, h, smooth = true) => { I.x.putImageData(I.d, 0, 0); S.g.imageSmoothingEnabled = smooth; S.g.drawImage(I.c, x, y, w, h); };

// CT: shadows of a photograph of a real head, then filtered back projection, one direction after another as the scanner turns. Both pictures are engraved point by point: a line swells where the slice is dark
let head; const slice = () => head ||= new Promise((ok, no) => { const i = new Image(); i.onerror = no; i.src = 'head.webp'; i.onload = () => ok(i); });
const scan = {
  q: 'How does a scanner look inside the body?', th: 'integral', h: 'min(760px,76vh,66vw)',
  t: 'An X-ray picture is only a shadow. Every point in it adds up all the tissue along one ray. In 1917 Johann Radon proved that the shadows from all directions together contain the whole slice. Computed tomography turned his formula into a machine in 1971. The slice here is a photograph of a real head, and dark counts as dense. Drag on it to put a small ball inside.',
  e: eq(mi('R'), mo('('), mi('θ'), mo(','), mi('s'), mo(')'), mo('='), sub(mo('∫'), mi('ray')), mi('f'), mo('('), mi('x'), mo(','), mi('y'), mo(')'), mi('dl')),
  c: [['n', 'Directions', 2, 360, 1, 180]],
  init(S) { S.ball = [.2, -.42]; S.calm = matchMedia('(prefers-reduced-motion:reduce)').matches; slice().then(i => { S.pic = i; S.touch(); }); },
  set(S) { S.calm = true; S.job = null; },
  draw(S, t, dirty) {
    if (!S.pic) return;
    const asp = S.pic.width / S.pic.height, h = floor(min(S.H - 34, (S.W - 24) / 2 / asp)), w = h * asp, y0 = 30, x2 = min(S.W - w, w * 1.16), q = min(2, devicePixelRatio || 1), W = round(w * q), H = round(h * q), Q = 401, ds = 2 / (Q - 1), BR = .062, BZ = .55;
    if (S.W0 !== W) {   // the slice at the points of this screen, and where the lines run
      S.W0 = W; const read = (a, b) => { const c = document.createElement('canvas'); c.width = a; c.height = b; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(S.pic, 0, 0, a, b); const d = x.getImageData(0, 0, a, b).data, v = new Float32Array(a * b); for (let i = 0; i < v.length; i++) v[i] = max(0, 1 - d[i * 4] / 255 - .012); return v; };
      S.L = read(W, H); const a = round(700 * asp), b = 700, v = read(a, b), P = []; for (let j = 0, k = 0; j < b; j++) for (let i = 0; i < a; i++, k++) if (v[k] > .01) P.push(((i + .5) / a * 2 - 1) * asp, (j + .5) / b * 2 - 1, v[k] * 2 / b * 2 / b / ds); S.P = new Float32Array(P);
      const pitch = S.pitch = max(3, round(2.3 * q)); S.F1 = new Float32Array(W * H); S.F2 = new Float32Array(W * H);
      const f = u => abs(u - pitch * round(u / pitch)); for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { S.F1[k] = f(j * .94 + i * .34); S.F2[k] = f(j * -.5 + i * .866); }
      S.R = Array.from({ length: H }, (_, j) => { const y = (j + .5) / H * 2 - 1, x = min(1, sqrt(1 - y * y) * .995 / asp); return [ceil((1 - x) / 2 * W), floor((1 + x) / 2 * W)]; }); S.inside = S.R.reduce((a, [b, c]) => a + c - b, 0);   // what the ring of the scanner surrounds
      S.A = image(S, W, H); S.B = image(S, W, H); S.V = new Float32Array(W * H); S.job = null; S.ready = false;
    }
    const cut = (I, V, bx, by) => { const D = I.d.data, p = S.pitch / 2, r = BR * H / 2, cx = bx / asp * W / 2 + W / 2, cy = by * H / 2 + H / 2; for (let j = 0, k = 0; j < H; j++) for (let i = 0; i < W; i++, k++) { let v = V[k]; if (r && (i - cx) * (i - cx) + (j - cy) * (j - cy) < r * r) v += BZ; let c = 0; if (v > .02) { v = v > 1 ? 1 : v; const e = p * min(.97, .06 + v * .86), d = S.F1[k]; c = min(d + .5, e) - max(d - .5, -e); if (c < 0) c = 0; if (v > .52) { const f = p * (v - .52) * 1.5, g = S.F2[k]; let o = min(g + .5, f) - max(g - .5, -f); if (o > 0) c += o * (1 - c); } } D[k * 4] = D[k * 4 + 1] = D[k * 4 + 2] = 17; D[k * 4 + 3] = c * 255; } };
    const N = S.p.n; if (dirty) { cut(S.A, S.L, ...S.ball); }
    const key = N + ' ' + S.ball; if (!S.job && S.key !== key) { S.key = key; if (S.N !== N) { S.N = N; S.p0 = []; } S.job = { a: 0, V: new Float32Array(W * H), b: S.ball }; }
    const J = S.job; if (J) { const step = max(1, ceil(N / 150));
      const h = S.h ||= (() => { const h = new Float32Array(Q); h[0] = 1 / (4 * ds * ds); for (let k = 1; k < Q; k += 2) h[k] = -1 / (PI * PI * k * k * ds * ds); return h.map((v, k) => v * .5 + (k ? h[k - 1] : h[1]) * .25 + (h[k + 1] || 0) * .25); })(), go = performance.now(), slow = !S.calm;
      do {
        const th = J.a / N * PI, c = cos(th), s = sin(th); let p = S.p0[J.a]; if (!p) { p = S.p0[J.a] = new Float32Array(Q + 1); const P = S.P; for (let k = 0; k < P.length; k += 3) { const r = (P[k] * c + P[k + 1] * s + 1) / ds, m = r | 0, f = r - m; if (r < 0 || m >= Q) continue; p[m] += P[k + 2] * (1 - f); p[m + 1] += P[k + 2] * f; } }
        const o = J.b[0] * c + J.b[1] * s, y = p.slice(); for (let k = max(0, ceil((o - BR + 1) / ds)); k < Q; k++) { const r = k * ds - 1 - o; if (r > BR) break; y[k] += 2 * BZ * sqrt(max(0, BR * BR - r * r)); }
        const u = new Float32Array(Q + 1); for (let k = 0; k < Q; k++) { let v = y[k] * h[0]; for (let m = 0; m < Q; m++) if (m !== k) v += y[m] * h[abs(k - m)]; u[k] = v * ds * PI / N; }
        const V = J.V, dx = 2 / H * c / ds; for (let j = 0; j < H; j++) { const Y = (j + .5) / H * 2 - 1; const [i0, i1] = S.R[j]; let r = (((i0 + .5) / W * 2 - 1) * asp * c + Y * s + 1) / ds; for (let k = j * W + i0, e = j * W + i1; k < e; k++, r += dx) { const m = r | 0; V[k] += u[m] + (u[m + 1] - u[m]) * (r - m); } }
        J.a++;
      } while (J.a < N && (slow ? J.a % step : performance.now() - go < 13));
      S.th = (J.a - 1) / N * PI; if (slow || J.a === N) { cut(S.B, J.V, 9, 9); S.shown = J.a; } if (J.a === N) { S.job = null; S.calm = true; }
      S.say(`${S.shown || J.a} shadows give <b>${n0((S.shown || J.a) * Q)}</b> numbers for <b>${n0(S.inside)}</b> points.`);
    }
    const g = S.g; put(S, S.A, 0, y0, w, h); put(S, S.B, x2, y0, w, h); const f = min(15, w / 12.8); txt(g, 'The slice', 0, y0 - 10, M, 'left', f); txt(g, 'What the scanner sees', x2, y0 - 10, M, 'left', f);
    const a = S.th || 0, cx = w / 2, cy = y0 + h / 2; g.save(); g.beginPath(); g.rect(0, y0, w, h); g.clip(); g.globalAlpha = .5; for (let k = -6; k <= 6; k++) { const o = k * h / 13; line(g, [[cx + cos(a) * o - sin(a) * h, cy + sin(a) * o + cos(a) * h], [cx + cos(a) * o + sin(a) * h, cy + sin(a) * o - cos(a) * h]], B, 1); } g.restore(); S.box = [0, y0, w, h];
  }, live: 1,
  tap(S, x, y) { const [a, b, w, h] = S.box || []; if (!w) return; const u = ((x - a) / w * 2 - 1) * w / h, v = (y - b) / h * 2 - 1; if (u * u / .36 + v * v / .72 < 1) { S.ball = [u, v]; S.calm = true; S.touch(); } }
};
// JPEG: 8x8 cosine transform, keep the first k numbers in zigzag order
const ZZ = [...Array(64).keys()].sort((a, b) => { const A = (a >> 3) + (a & 7), C = (b >> 3) + (b & 7); return A - C || (A & 1 ? (a >> 3) - (b >> 3) : (b >> 3) - (a >> 3)); }), DC = Array.from({ length: 64 }, (_, i) => { const u = i >> 3, x = i & 7; return (u ? .5 : sqrt(1 / 8)) * cos((2 * x + 1) * u * PI / 16); });
const photos = {
  q: 'Why does a photo fit into a tenth of its size?', th: 'fourier',
  t: 'JPEG cuts a photo into blocks of 8 by 8 pixels and writes each one as a sum of 64 wave patterns, from smooth to fine. Most of the fine ones hardly matter to the eye. The file keeps the coarse ones and drops the rest.',
  e: eq(sub(mi('F'), mi('u')), mo('='), sub(mi('c'), mi('u')), mo('∑'), sub(mi('f'), mi('x')), fn('cos'), fr(row(mo('('), mn('2'), mi('x'), mo('+'), mn('1'), mo(')'), mi('u'), mi('π')), mn('16'))),
  c: [['k', 'Patterns kept in each block, of 64', 1, 64, 1, 4]],
  async init(S) { const i = new Image(); i.src = 'photo.png'; await i.decode(); const I = image(S, 256, 256); I.x.drawImage(i, 0, 0); S.src = I.x.getImageData(0, 0, 256, 256); S.A = image(S, 256, 256); S.A.d.data.set(S.src.data); S.I = I; const D = S.co = [0, 1, 2].map(() => new Float32Array(65536)), t = new Float32Array(64); for (let c = 0; c < 3; c++) for (let b = 0; b < 1024; b++) { const X = (b & 31) * 8, Y = (b >> 5) * 8; for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) { let s = 0; for (let x = 0; x < 8; x++) s += DC[u * 8 + x] * S.src.data[((Y + y) * 256 + X + x) * 4 + c]; t[y * 8 + u] = s; } for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let s = 0; for (let y = 0; y < 8; y++) s += DC[v * 8 + y] * t[y * 8 + u]; D[c][b * 64 + v * 8 + u] = s; } } S.touch(); },
  draw(S) {
    if (!S.co) return; const k = S.p.k, on = new Uint8Array(64); for (let i = 0; i < k; i++) on[ZZ[i]] = 1; const d = S.I.d.data, t = new Float32Array(64);
    for (let c = 0; c < 3; c++) for (let b = 0; b < 1024; b++) { const X = (b & 31) * 8, Y = (b >> 5) * 8, D = S.co[c]; for (let v = 0; v < 8; v++) for (let x = 0; x < 8; x++) { let s = 0; for (let u = 0; u < 8; u++) if (on[v * 8 + u]) s += DC[u * 8 + x] * D[b * 64 + v * 8 + u]; t[v * 8 + x] = s; } for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { let s = 0; for (let v = 0; v < 8; v++) s += DC[v * 8 + y] * t[v * 8 + x]; const o = ((Y + y) * 256 + X + x) * 4; d[o + c] = s; d[o + 3] = 255; } }
    const g = S.g, w = min((S.W - 24) / 2, S.H - 150), y = 28, x2 = S.W - w; put(S, S.A, 0, y, w, w); put(S, S.I, x2, y, w, w); txt(g, 'Original', 0, 18, M); txt(g, 'Rebuilt', x2, 18, M);
    const z = min(11, (S.H - y - w - 20) / 8), m = min(z, S.W / 70); for (let i = 0; i < 64; i++) { g.fillStyle = on[i] ? B : L; g.fillRect((i & 7) * z, y + w + 20 + (i >> 3) * z, z - 1.5, z - 1.5); } txt(g, 'blue patterns are kept', 8 * z + 14, y + w + 20 + 8 * z - 6, M);
    S.say(`The picture on the right is made of <b>${round(k / 64 * 100)}%</b> of the numbers.`);
  }
};
// Fourier series of a drawn wave, and its sound
const music = {
  q: 'What makes a violin sound different from a flute?', th: 'fourier',
  t: 'Both can play the same note. They differ in how much of every overtone they add to it. Joseph Fourier claimed in 1807 that any repeating wave is a sum of pure sine waves. Draw a wave with your finger or mouse and listen to it.',
  e: eq(mi('f'), mo('('), mi('t'), mo(')'), mo('='), mo('∑'), sub(mi('a'), mi('n')), fn('cos'), mi('n'), mi('t'), mo('+'), sub(mi('b'), mi('n')), fn('sin'), mi('n'), mi('t')),
  c: [['n', 'Sine waves added', 1, 40, 1, 5]], b: [['Flute', S => S.set([1, .25, .08])], ['Clarinet', S => S.set([1, .05, .6, .04, .35, .03, .2, .02, .1])], ['Violin', S => S.set(Array.from({ length: 30 }, (_, i) => 1 / (i + 1)))], ['Listen', S => S.play(), 'snd']],
  init(S) {
    S.w = new Float32Array(256); S.set = a => { for (let i = 0; i < 256; i++) S.w[i] = a.reduce((s, v, k) => s + v * sin((k + 1) * TAU * i / 256), 0); const m = max(...S.w.map(abs)); S.w.forEach((v, i) => S.w[i] = v / m * .9); S.touch(); S.tune?.(); }; S.set(Array.from({ length: 30 }, (_, i) => 1 / (i + 1)));
    S.play = () => { const b = document.querySelector('#snd'); if (S.o) { S.o.stop(); S.o = null; b.textContent = 'Listen'; return; } S.ac ??= new AudioContext(); S.ac.resume(); const o = S.o = S.ac.createOscillator(), v = S.ac.createGain(); v.gain.value = .12; o.frequency.value = 220; o.connect(v).connect(S.ac.destination); S.tune(); o.start(); b.textContent = 'Stop'; };
    S.tune = () => { if (S.o && S.F) S.o.setPeriodicWave(S.ac.createPeriodicWave(Float32Array.from([0, ...S.F.map(f => f[0])]), Float32Array.from([0, ...S.F.map(f => f[1])]))); };
  },
  stop(S) { S.o?.stop(); S.o = null; S.ac?.close(); },
  draw(S) {
    const g = S.g, N = S.p.n, h = S.H * .62, m = h / 2, F = S.F = []; for (let n = 1; n <= N; n++) { let a = 0, b = 0; for (let i = 0; i < 256; i++) { a += S.w[i] * cos(n * TAU * i / 256); b += S.w[i] * sin(n * TAU * i / 256); } F.push([a / 128, b / 128]); }
    line(g, [[0, m], [S.W, m]], L, 1); line(g, Array.from(S.w, (v, i) => [i / 255 * S.W, m - v * m * .9]), G, 5); line(g, Array.from({ length: 512 }, (_, i) => { const t = i / 511 * TAU; return [i / 511 * S.W, m - F.reduce((s, [a, b], k) => s + a * cos((k + 1) * t) + b * sin((k + 1) * t), 0) * m * .9]; }), B, 2.5);
    const y = S.H - 28, w = S.W / 40, A = F.map(([a, b]) => sqrt(a * a + b * b)), t = max(.001, ...A); for (let i = 0; i < 40; i++) { g.fillStyle = i < N ? B : L; const q = i < N ? A[i] / t * (S.H * .26) : 2; g.fillRect(i * w, y - max(2, q), w - 3, max(2, q)); } txt(g, 'loudness of every sine wave, from low to high', 0, S.H - 6, M, 'left', 13); S.tune();
    S.say(`Grey is the wave, blue the sum of <b>${N}</b> sine ${N > 1 ? 'waves' : 'wave'}.`);
  },
  tap(S, x, y, first) { const m = S.H * .31, i = max(0, min(255, round(x / S.W * 255))), v = max(-1, min(1, (m - y) / m / .9)); if (y > S.H * .64) return; const a = first ? i : S.li, b = first ? v : S.lv, n = max(1, abs(i - a)); for (let k = 0; k <= n; k++) S.w[round(a + (i - a) * k / n)] = b + (v - b) * k / n; S.li = i; S.lv = v; S.touch(); }
};
// Extended Hamming code on 16 bits: the numbers of all cells holding a 1, added without carrying, name the broken cell
const repair = {
  q: 'Why does a scratched disc still play?', th: 'algebra',
  t: 'Of these 16 digits, 11 carry the message and five only check it. Each of the four small squares asks whether its blue half holds an even number of ones. A broken digit changes some of the answers, and together they point to its place. Click a digit to break it. Break a second one and the code notices, but can no longer repair it.',
  e: eq(mi('H'), mi('r'), mo('='), mn('0')),
  b: [['Repair', S => { if (S.bad === 1) { S.b[S.at] ^= 1; S.touch(); } }], ['New message', S => S.fresh()]],
  init(S) { S.fresh = () => { S.b = Array.from({ length: 16 }, () => random() < .5 ? 1 : 0); for (const i of [0, 1, 2, 4, 8]) S.b[i] = 0; const x = S.b.reduce((s, v, i) => v ? s ^ i : s, 0); for (const i of [1, 2, 4, 8]) if (x & i) S.b[i] = 1; S.b[0] = S.b.reduce((s, v) => s ^ v, 0); S.o = [...S.b]; S.touch(); }; S.fresh(); S.b[6] ^= 1; },
  draw(S) {
    const g = S.g, b = S.b, x = b.reduce((s, v, i) => v ? s ^ i : s, 0), par = b.reduce((s, v) => s ^ v, 0); S.at = x; S.bad = par ? 1 : x ? 2 : 0;
    const w = min(S.W * .62, S.H - 20), c = w / 4, y0 = 10; S.box = [y0, c]; g.textBaseline = 'middle'; for (let i = 0; i < 16; i++) { const X = (i & 3) * c, Y = y0 + (i >> 2) * c, hit = S.bad === 1 && i === x; g.fillStyle = hit ? B : [0, 1, 2, 4, 8].includes(i) ? L : '#fff'; g.fillRect(X, Y, c, c); g.strokeStyle = '#999'; g.lineWidth = 1; g.strokeRect(X + .5, Y + .5, c, c); txt(g, b[i], X + c / 2, Y + c / 2 + 2, hit ? '#fff' : K, 'center', c * .46); }
    const q = min((S.H - 90) / 4, S.W * .2), r = q / 4, X0 = w + (S.W - w) * .2; [1, 2, 4, 8].forEach((m, k) => { const Y = y0 + k * (q + 22), odd = b.reduce((s, v, i) => i & m ? s ^ v : s, 0); for (let i = 0; i < 16; i++) { g.fillStyle = i & m ? (odd ? B : '#a9b9ff') : L; g.fillRect(X0 + (i & 3) * r, Y + (i >> 2) * r, r - 1, r - 1); } if (S.W > 560) txt(g, odd ? 'odd, wrong' : 'even, fine', X0 + q + 12, Y + q / 2, odd ? B : M); }); g.textBaseline = 'alphabetic';
    S.say(S.bad === 1 ? `One digit is wrong. The checks point to row <b>${(x >> 2) + 1}</b>, column <b>${(x & 3) + 1}</b>.` : S.bad ? 'Two digits are wrong. The code sees it, but cannot say which.' : 'All checks agree. The message is intact.');
  },
  tap(S, x, y, first) { if (!first) return; const [o, c] = S.box, i = floor(x / c), j = floor((y - o) / c); if (i >= 0 && i < 4 && j >= 0 && j < 4) { S.b[j * 4 + i] ^= 1; S.touch(); } }
};
// RSA with two small primes, drawn as jumps around a circle
const PR = [5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41], gcd = (a, b) => b ? gcd(b, a % b) : a, pw = (m, e, n) => { let r = 1; while (e) { if (e & 1) r = r * m % n; m = m * m % n; e >>= 1; } return r; };
const secret = {
  q: 'How can strangers share a secret in public?', th: 'number',
  t: 'Anyone may know the product of two primes and use it to lock a message. Only someone who knows the two primes can open it. The computer multiplies the message by itself again and again and keeps only the remainder, which jumps around the circle. Multiplying two primes is easy. Splitting a long product is so slow that banks and browsers rely on it.',
  e: eq(mi('c'), mo('='), sup(mi('m'), mi('e')), fn('mod'), mi('n'), mo(','), mi('m'), mo('='), sup(mi('c'), mi('d')), fn('mod'), mi('n')),
  c: [['a', 'First prime', 0, 10, 1, 4, v => PR[v]], ['b', 'Second prime', 0, 10, 1, 6, v => PR[v]], ['m', 'Message', 2, 34, 1, 8]],
  draw(S, t) {
    const g = S.g, p = PR[S.p.a], q = PR[S.p.b]; if (p === q) { S.say('The two primes have to differ.'); return; } const n = p * q, f = (p - 1) * (q - 1), m = S.p.m % n; let e = 3; while (gcd(e, f) > 1) e += 2; let d = 1; while (d * e % f !== 1) d++; const c = pw(m, e, n);
    const r = min(S.W, S.H) / 2 - 34, cx = S.W / 2, cy = S.H / 2, P = k => { const a = k / n * TAU - PI / 2; return [cx + cos(a) * r, cy + sin(a) * r]; }; for (let i = 0; i < n; i++) dot(g, ...P(i), n > 500 ? 1 : 2, G);
    const back = [c]; for (let i = 1; i < d; i++) back.push(back[i - 1] * c % n); line(g, back.map(P), '#a9b9ff', 1); const go = [m]; for (let i = 1; i < e; i++) go.push(go[i - 1] * m % n); line(g, go.map(P), K, 1.5);
    const lab = (k, s, col) => { const [x, y] = P(k), a = k / n * TAU - PI / 2; dot(g, x, y, 7, col); txt(g, s, x + cos(a) * 22, y + sin(a) * 18 + 5, col, 'center'); }; lab(m, m, K); if (c !== m) lab(c, c, B);
    S.say(`${p} × ${q} = <b>${n}</b>. The message ${m} becomes <b>${c}</b> after ${e} steps. With the secret number ${d} it turns back into <b>${pw(c, d, n)}</b>.`);
  }
};
// Wallpaper groups: whatever is drawn is repeated by every symmetry of the group
const GR = { 'Shifts only': [0, 1, 0], 'Quarter turns': [0, 4, 0], 'Quarter turns and mirrors': [0, 4, 1], 'Third turns': [1, 3, 0], 'Sixth turns': [1, 6, 0], 'Sixth turns and mirrors': [1, 6, 1] };
const crystals = {
  q: 'How many kinds of wallpaper are there?', th: 'algebra',
  t: 'Exactly 17, and nobody will ever find another. In 1891 Evgraf Fedorov proved that a repeating pattern can combine turns, mirrors and shifts in no other way. In space there are 230 ways, and every crystal belongs to one of them. Draw something and change the symmetry.',
  e: eq(mn('2'), fn('cos'), fr(row(mn('2'), mi('π')), mi('n')), mo('∈'), mi('ℤ'), mo('⇒'), mi('n'), mo('='), mn('1'), mo(','), mn('2'), mo(','), mn('3'), mo(','), mn('4'), mo(','), mn('6')),
  o: ['s', Object.keys(GR), 5], b: [['Clear', S => { S.k = []; S.touch(); }]],
  init(S) { S.k = [[]]; for (let i = 0; i <= 40; i++) { const t = i / 40; S.k[0].push([8 + 46 * t, 6 + 26 * sin(t * PI) * t]); } S.k.push([]); for (let i = 0; i <= 30; i++) { const a = i / 30 * TAU * .8; S.k[1].push([34 + cos(a) * (9 - i * .22), 8 + sin(a) * (9 - i * .22)]); } },
  draw(S) {
    const g = S.g, [hex, n, mir] = GR[S.p.s], a = 128, v = hex ? [a / 2, a * sqrt(3) / 2] : [0, a], P = S.k.map(k => { const q = new Path2D(); k.forEach(([x, y], i) => i ? q.lineTo(x, y) : q.moveTo(x, y)); return q; }), cx = S.W / 2, cy = S.H / 2, N = 9; g.lineWidth = 2; g.lineCap = 'round'; let c = 0;
    for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) { const x = cx + i * a + j * v[0], y = cy + j * v[1]; if (x < -a || y < -a || x > S.W + a || y > S.H + a) continue; for (let r = 0; r < n; r++) for (let m = 0; m <= mir; m++) { g.save(); g.translate(x, y); g.rotate(r * TAU / n); if (m) g.scale(1, -1); g.strokeStyle = i || j ? K : B; P.forEach(q => g.stroke(q)); g.restore(); c++; } }
    S.say(`Every line you draw appears <b>${c}</b> times. The blue ones are the ${n * (mir + 1)} copies around one point.`);
  },
  tap(S, x, y, first) { const p = [x - S.W / 2, y - S.H / 2]; if (first) S.k.push([]); S.k.at(-1).push(p); S.touch(); }
};
// Shortest path: Dijkstra looks everywhere, A* prefers cells that lie towards the goal
const route = {
  q: 'How does a map find the way in no time?', th: 'graph',
  t: 'For the computer a city is a set of points joined by lines. In 1956 Edsger Dijkstra worked out how to find the shortest way over a cup of coffee. His method spreads in all directions like water. Adding a rough guess of the distance still to go saves most of the search. Draw walls and watch.',
  e: eq(mi('f'), mo('('), mi('n'), mo(')'), mo('='), mi('g'), mo('('), mi('n'), mo(')'), mo('+'), mi('h'), mo('('), mi('n'), mo(')')),
  o: ['s', ['Aim at the goal', 'Look everywhere'], 1], b: [['Clear the walls', S => { S.w.clear(); S.touch(); }]], live: 1,
  init(S) { S.nx = S.W > 560 ? 46 : 26; S.ny = floor(S.nx * S.H / S.W); S.w = new Set(); const { nx, ny } = S; for (let j = 0; j < ny * .72; j++) S.w.add(j * nx + floor(nx * .36)); for (let j = ceil(ny * .3); j < ny; j++) S.w.add(j * nx + floor(nx * .62)); S.a = floor(ny / 2) * nx + 2; S.z = floor(ny / 2) * nx + nx - 3; },
  draw(S, t, dirty) {
    const g = S.g, { nx, ny } = S, s = S.W / nx, zx = S.z % nx, zy = floor(S.z / nx);
    if (dirty) { const D = new Map([[S.a, 0]]), from = {}, Q = [[0, S.a]], seen = S.seen = [], done = new Set(), h = c => S.p.s === 'Look everywhere' ? 0 : abs(c % nx - zx) + abs(floor(c / nx) - zy); while (Q.length) { let b = 0; for (let i = 1; i < Q.length; i++) if (Q[i][0] < Q[b][0]) b = i; const c = Q.splice(b, 1)[0][1]; if (done.has(c)) continue; done.add(c); seen.push(c); if (c === S.z) break; const x = c % nx; for (const [o, ok] of [[1, x < nx - 1], [-1, x > 0], [nx, c < nx * (ny - 1)], [-nx, c >= nx]]) { const e = c + o; if (!ok || S.w.has(e)) continue; const d = D.get(c) + 1; if (d < (D.get(e) ?? 1e9)) { D.set(e, d); from[e] = c; Q.push([d + h(e) * 1.001, e]); } } } S.path = []; if (done.has(S.z)) for (let c = S.z; c !== undefined; c = from[c]) S.path.push(c); S.t0 = t; }
    const k = min(S.seen.length, floor((t - S.t0) * S.seen.length / 2.2)); S.seen.slice(0, k).forEach((c, i) => { g.fillStyle = i > k - 25 && k < S.seen.length ? '#8fa5ff' : '#dfe5ff'; g.fillRect((c % nx) * s, floor(c / nx) * s, s - 1, s - 1); }); g.fillStyle = K; for (const c of S.w) g.fillRect((c % nx) * s, floor(c / nx) * s, s, s);
    const P = c => [(c % nx + .5) * s, (floor(c / nx) + .5) * s]; if (k === S.seen.length && S.path.length) line(g, S.path.map(P), B, 5); dot(g, ...P(S.a), s * .55, K); dot(g, ...P(S.z), s * .55, B);
    if (k === S.seen.length) S.say(S.path.length ? `The way is <b>${S.path.length - 1}</b> steps long. The search looked at <b>${n0(S.seen.length)}</b> places.` : 'There is no way through.'); else S.say(`Looking at place <b>${n0(k)}</b>.`);
  },
  tap(S, x, y, first) { const s = S.W / S.nx, c = floor(y / s) * S.nx + floor(x / s); if (c === S.a || c === S.z || c >= S.nx * S.ny || c < 0) return; if (first) S.er = S.w.has(c); S.w[S.er ? 'delete' : 'add'](c); S.touch(); }
};
// Travelling salesman: random reversals, accepted by the rule of simulated annealing
const deliver = {
  q: 'In which order should a van visit its customers?', th: 'opt',
  t: 'Nobody can try every order, even with a few dozen stops. The program reverses a random piece of the tour and keeps the change if the tour gets shorter. At the start it also accepts some longer ones, so that it does not get stuck. The rule comes from physics, from metal that cools slowly. Tap to add a stop.',
  e: eq(mi('P'), mo('='), sup(mi('e'), row(mo('−'), mi('Δ'), mo('/'), mi('T')))),
  c: [['n', 'Stops', 5, 200, 1, 70]], b: [['Start again', S => S.go(1)]], live: 1,
  init(S) { S.go = keep => { if (!keep) S.c = Array.from({ length: S.p.n }, () => [16 + random() * (S.W - 32), 16 + random() * (S.H - 32)]); for (let i = S.c.length - 1; i > 0; i--) { const j = floor(random() * (i + 1)); [S.c[i], S.c[j]] = [S.c[j], S.c[i]]; } S.T = S.W / 5; S.first = S.len(); }; S.len = () => S.c.reduce((s, a, i) => { const b = S.c[(i + 1) % S.c.length]; return s + Math.hypot(a[0] - b[0], a[1] - b[1]); }, 0); S.go(); },
  set(S) { S.go(); },
  draw(S) {
    const c = S.c, n = c.length, D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); if (S.T > .05) for (let q = 0; q < 60 * n && q < 9000; q++) { let i = floor(random() * n), j = floor(random() * n); if (i > j) [i, j] = [j, i]; if (i === j || (i === 0 && j === n - 1)) continue; const a = c[(i + n - 1) % n], b = c[(j + 1) % n], d = D(a, c[j]) + D(c[i], b) - D(a, c[i]) - D(c[j], b); if (d < 0 || random() < exp(-d / S.T)) { for (let x = i, y = j; x < y; x++, y--) [c[x], c[y]] = [c[y], c[x]]; } } S.T *= .975;
    line(S.g, [...c, c[0]], S.T > .05 ? '#8fa5ff' : B, 2); c.forEach(p => dot(S.g, ...p, n > 120 ? 3 : 4.5, K)); let e = 0; for (let i = 2; i < n; i++) e += Math.log10(i); e -= Math.log10(2);
    S.say(`The tour is <b>${round(S.len() / S.first * 100)}%</b> as long as the first one. There are ${e < 6 ? n0(10 ** e) : `about 10<sup>${round(e)}</sup>`} possible tours.`);
  },
  tap(S, x, y, first) { if (first) { S.c.splice(floor(random() * S.c.length), 0, [x, y]); S.T = max(S.T, S.W / 60); } }
};
// Network 2-16-16-1, trained with Adam while you watch
const ai = {
  q: 'How does a machine learn from its mistakes?', th: 'calc',
  t: 'This small network has 337 adjustable numbers and has never seen the points before. It guesses, compares, and works out for every number in which direction the error shrinks. That is the chain rule, taught in the first year. Large language models learn in the same way, with billions of numbers.',
  e: eq(mi('w'), mo('←'), mi('w'), mo('−'), mi('η'), fr(row(mo('∂'), mi('E')), row(mo('∂'), mi('w')))),
  o: ['s', ['Rings', 'Moons', 'Spiral'], 2], c: [['r', 'Size of each step', -3.5, -.5, .1, -2, v => (10 ** v).toPrecision(1)]], b: [['Forget everything', S => S.go()]], live: 1,
  init(S) {
    const L = [2, 16, 16, 1]; S.go = () => { S.n = 0; S.net = L.slice(1).map((o, l) => ({ i: L[l], o, w: Float32Array.from({ length: (L[l] + 1) * o }, () => gauss() * sqrt(1 / L[l])), m: new Float32Array((L[l] + 1) * o), v: new Float32Array((L[l] + 1) * o), d: new Float32Array((L[l] + 1) * o) })); };
    S.data = () => { const k = S.p.s; S.x = Array.from({ length: 240 }, (_, i) => { const c = i & 1, u = random(); if (k === 'Rings') { const a = u * TAU, r = (c ? .75 : .3) + gauss() * .06; return [cos(a) * r, sin(a) * r, c]; } if (k === 'Moons') { const a = u * PI; return [(c ? cos(a) - .5 : .5 - cos(a)) * .55 + gauss() * .05, (c ? sin(a) - .25 : .25 - sin(a)) * .8 + gauss() * .05, c]; } const a = u * 9 + .6, r = a / 10.5; return [cos(a + c * PI) * r + gauss() * .015, sin(a + c * PI) * r + gauss() * .015, c]; }); }; S.data(); S.go(); S.I = image(S, 60, 60);
    S.f = x => { S.h = [x]; for (const [l, N] of S.net.entries()) { const y = new Float32Array(N.o), a = S.h[l]; for (let o = 0; o < N.o; o++) { let s = N.w[(N.i + 1) * o + N.i]; for (let i = 0; i < N.i; i++) s += N.w[(N.i + 1) * o + i] * a[i]; y[o] = l < 2 ? Math.tanh(s) : 1 / (1 + exp(-s)); } S.h.push(y); } return S.h[3][0]; };
  },
  set(S, k) { if (k === 's') { S.data(); S.go(); } },
  draw(S) {
    const lr = 10 ** S.p.r, box = min(S.W, S.H), x0 = (S.W - box) / 2;
    for (let q = 0; q < 8; q++) { S.n++; S.net.forEach(N => N.d.fill(0)); for (let b = 0; b < 32; b++) { const p = S.x[floor(random() * S.x.length)]; let e = [S.f([p[0] * 2, p[1] * 2]) - p[2]]; for (let l = 2; l >= 0; l--) { const N = S.net[l], a = S.h[l], z = new Float32Array(N.i); for (let o = 0; o < N.o; o++) { const k = (N.i + 1) * o; for (let i = 0; i < N.i; i++) { N.d[k + i] += e[o] * a[i]; z[i] += e[o] * N.w[k + i]; } N.d[k + N.i] += e[o]; } if (l) for (let i = 0; i < N.i; i++) z[i] *= 1 - a[i] * a[i]; e = z; } } for (const N of S.net) for (let i = 0; i < N.w.length; i++) { const d = N.d[i] / 32; N.m[i] = .9 * N.m[i] + .1 * d; N.v[i] = .999 * N.v[i] + .001 * d * d; N.w[i] -= lr * N.m[i] / (1 - .9 ** S.n) / (sqrt(N.v[i] / (1 - .999 ** S.n)) + 1e-8); } }
    const d = S.I.d.data; for (let j = 0, k = 0; j < 60; j++) for (let i = 0; i < 60; i++, k += 4) { const v = S.f([(i / 59 * 2 - 1) * 2, (j / 59 * 2 - 1) * 2]); d[k] = 240 - v * 71; d[k + 1] = 240 - v * 55; d[k + 2] = 240 + v * 15; d[k + 3] = 255; } put(S, S.I, x0, 0, box, box);
    let bad = 0; for (const [x, y, c] of S.x) { if ((S.f([x * 2, y * 2]) > .5) !== !!c) bad++; const X = x0 + (x + 1) / 2 * box, Y = (y + 1) / 2 * box; dot(S.g, X, Y, 5.5, '#fff'); dot(S.g, X, Y, 4, c ? B : K); }
    S.say(`After <b>${n0(S.n)}</b> corrections it gets <b>${bad}</b> of ${S.x.length} points wrong.`);
  }
};
// Voters and candidates on a map; the same ballots counted in four ways
const CC = ['#1f4bff', '#e8710a', '#0a8f6a', '#c2188f'], NM = 'ABCD';
const count = (V, C) => {
  const R = V.map(v => [0, 1, 2, 3].sort((a, b) => Math.hypot(v[0] - C[a][0], v[1] - C[a][1]) - Math.hypot(v[0] - C[b][0], v[1] - C[b][1]))), top = a => a.indexOf(max(...a)), f = [0, 0, 0, 0], bo = [0, 0, 0, 0], beat = (a, b) => R.filter(r => r.indexOf(a) < r.indexOf(b)).length * 2 > R.length;
  R.forEach(r => { f[r[0]]++; r.forEach((c, i) => bo[c] += 3 - i); }); const [a, b] = [0, 1, 2, 3].sort((x, y) => f[y] - f[x]), cond = [0, 1, 2, 3].find(x => [0, 1, 2, 3].every(y => y === x || beat(x, y)));
  return { R, f, w: [top(f), beat(a, b) ? a : b, top(bo), cond] };
};
const election = {
  q: 'Can the same votes elect different people?', th: 'game',
  t: 'Every small dot is a voter who ranks the four candidates by distance. The ballots stay the same and only the counting changes. In 1950 Kenneth Arrow proved that with three or more candidates no way of turning rankings into a result can meet a handful of plain demands of fairness at once. Drag the candidates.',
  e: eq(mi('F'), mo('('), sub(mi('R'), mn('1')), mo(','), mo('…'), mo(','), sub(mi('R'), mi('n')), mo(')'), mo('='), mi('R')),
  b: [['Find a dispute', S => S.dispute()], ['New voters', S => { S.vote(); S.touch(); }]],
  init(S) { S.vote = () => { const c = Array.from({ length: 4 }, () => [.2 + random() * .6, .2 + random() * .6]); S.v = Array.from({ length: 301 }, () => { const k = c[floor(random() * 4)]; return [max(.02, min(.98, k[0] + gauss() * .13)), max(.02, min(.98, k[1] + gauss() * .13))]; }); S.r = [...c]; }; S.dispute = () => { let best = 0; for (let i = 0; i < 1500 && best < 3; i++) { S.vote(); const C = S.v.slice(0, 4).map(() => [.15 + random() * .7, .15 + random() * .7]), k = new Set(count(S.v, C).w).size; if (k > best) { best = k; S.C = C; S.bv = S.v; } } S.v = S.bv; S.touch(); }; S.dispute(); },
  draw(S) {
    const g = S.g, h = S.H - 132, { R, f, w } = count(S.v, S.C); S.h = h; S.v.forEach((v, i) => dot(g, v[0] * S.W, v[1] * h, 3.2, CC[R[i][0]])); S.C.forEach((c, i) => { dot(g, c[0] * S.W, c[1] * h, 17, '#fff'); dot(g, c[0] * S.W, c[1] * h, 14, CC[i]); g.textBaseline = 'middle'; txt(g, NM[i], c[0] * S.W, c[1] * h + 1, '#fff', 'center'); g.textBaseline = 'alphabetic'; });
    ['Most first places', 'Run-off between two', 'Points for every rank', 'Wins every duel'].forEach((s, i) => { const y = h + 38 + i * 29, k = w[i]; g.fillStyle = L; g.fillRect(0, y - 21, S.W, 1); txt(g, s, 0, y, K); if (k === undefined) txt(g, 'nobody', S.W, y, M, 'right'); else { dot(g, S.W - 34, y - 5, 8, CC[k]); txt(g, NM[k], S.W, y, K, 'right', 18); } });
    const k = new Set(w).size; S.say(k > 1 ? `The same ballots give <b>${k}</b> different results.` : 'All four ways of counting agree this time.');
  },
  tap(S, x, y, first) { const p = [x / S.W, y / S.h]; if (first) { S.d = S.C.map(c => Math.hypot((c[0] - p[0]) * S.W, (c[1] - p[1]) * S.h)); S.i = S.d.indexOf(min(...S.d)); if (S.d[S.i] > 40) S.i = -1; } if (S.i >= 0) { S.C[S.i] = [max(.03, min(.97, p[0])), max(.04, min(.96, p[1]))]; S.touch(); } }
};
// Bayes with 1,000 people
const test = {
  q: 'The test is positive. How likely am I to be ill?', th: 'prob',
  t: 'Less likely than most people think, if the illness is rare. Then the many healthy people produce more false alarms than the few ill ones produce true ones. Thomas Bayes left the rule for this in his papers. It was published in 1763, two years after his death.',
  e: eq(mi('P'), mo('('), mi('ill'), mo('|'), mo('+'), mo(')'), mo('='), fr(row(mi('P'), mo('('), mo('+'), mo('|'), mi('ill'), mo(')'), mi('P'), mo('('), mi('ill'), mo(')')), row(mi('P'), mo('('), mo('+'), mo(')')))),
  c: [['p', 'People who are ill, of 1,000', 1, 500, 1, 10], ['s', 'Ill people the test finds', 50, 100, 1, 90, v => v + '%'], ['f', 'False alarms among the healthy', 0, 30, 1, 5, v => v + '%']],
  draw(S) {
    const { p, s, f } = S.p, tp = round(p * s / 100), fp = round((1000 - p) * f / 100), g = S.g, n = S.W > 560 ? 40 : 25, q = min(S.W / n, (S.H - 40) / (1000 / n)); for (let i = 0; i < 1000; i++) { const x = (i % n + .5) * q, y = (floor(i / n) + .5) * q; dot(g, x, y, q * .36, i < tp ? B : i < tp + fp ? '#a9b9ff' : i < fp + p ? K : '#e2e2e2'); }
    let x = 0; const y = S.H - 8; for (const [c, l] of [[B, `ill, found ${tp}`], ['#a9b9ff', `false alarm ${fp}`], [K, `ill, missed ${p - tp}`]]) { dot(g, x + 6, y - 5, 6, c); txt(g, l, x + 18, y, M, 'left', S.W > 560 ? 14 : 11); x += g.measureText(l).width + (S.W > 560 ? 44 : 30); }
    S.say(`<b>${tp + fp}</b> people have a positive test and <b>${tp}</b> of them are ill. That is <b>${tp + fp ? round(tp / (tp + fp) * 100) : 0}%</b>.`);
  }
};
// Option price: average of random paths against the formula of Black and Scholes, without interest
const cdf = x => { const t = 1 / (1 + .2316419 * abs(x)), d = .3989423 * exp(-x * x / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - d : d; };
const finance = {
  q: 'What is the right price for a bet on a share?', th: 'stoch',
  t: 'An option pays if a share stands above an agreed price on a certain day. Nobody knows the path of the share, but its restlessness can be estimated, and that is enough. Fischer Black, Myron Scholes and Robert Merton found the formula in 1973. The simulation needs hundreds of paths to come close to it.',
  e: eq(mi('dS'), mo('='), mi('μ'), mi('S'), mi('dt'), mo('+'), mi('σ'), mi('S'), mi('dW')),
  c: [['v', 'Restlessness in a year', 5, 80, 1, 30, v => v + '%'], ['k', 'Agreed price', 60, 160, 1, 110], ['d', 'Days to go', 10, 365, 5, 180]], b: [['Draw 400 new paths', S => { S.fresh(); S.touch(); }]],
  init(S) { S.fresh = () => S.z = Array.from({ length: 400 }, () => Array.from({ length: 60 }, gauss)); S.fresh(); },
  draw(S) {
    const g = S.g, v = S.p.v / 100, k = S.p.k, T = S.p.d / 365, dt = T / 60, w = S.W * .76, top = max(k * 1.15, 100 * exp(v * sqrt(T) * 2.6), 125), bot = min(80, 100 * exp(-v * sqrt(T) * 2.4)), Y = p => 14 + (top - p) / (top - bot) * (S.H - 40), H = {}; let pay = 0;
    S.z.forEach((z, i) => { let x = 0; const P = [[0, Y(100)]]; for (let j = 0; j < 60; j++) { x += -v * v / 2 * dt + v * sqrt(dt) * z[j]; P.push([(j + 1) / 60 * w, Y(100 * exp(x))]); } const e = 100 * exp(x), on = e > k; pay += max(0, e - k); if (i < 160) { g.globalAlpha = .4; line(g, P, on ? B : '#aaa', 1); g.globalAlpha = 1; } const b = round(Y(e) / 9); (H[b] ??= [0, on])[0]++; });
    for (const b in H) { g.fillStyle = H[b][1] ? B : G; g.fillRect(w + 8, b * 9 - 4, H[b][0] / 60 * (S.W - w - 8), 8); } g.setLineDash([5, 5]); line(g, [[0, Y(k)], [S.W, Y(k)]], K, 1.5); g.setLineDash([]); txt(g, `agreed price ${k}`, 6, Y(k) - 8); txt(g, 'today', 0, S.H - 4, M); txt(g, `${S.p.d} days`, w, S.H - 4, M, 'right');
    const s = v * sqrt(T), d1 = (log(100 / k) + s * s / 2) / s, bs = 100 * cdf(d1) - k * cdf(d1 - s); S.say(`The share stands at 100 today. The paths pay <b>${(pay / 400).toFixed(2)}</b> on average. The formula says <b>${bs.toFixed(2)}</b>.`);
  }
};
// SIR
const epidemic = {
  q: 'When does an outbreak stop by itself?', th: 'ode',
  t: 'Three groups are enough for a first model: people who can still fall ill, people who are ill, and people who are immune. William Kermack and Anderson McKendrick wrote down in 1927 how they turn into each other. An outbreak shrinks as soon as one ill person infects fewer than one other.',
  e: eq(fr(row(mi('dI')), row(mi('dt'))), mo('='), mi('β'), mi('S'), mi('I'), mo('−'), mi('γ'), mi('I')),
  c: [['r', 'People infected by one person', .5, 15, .1, 3, v => (+v).toFixed(1)], ['d', 'Days a person is infectious', 1, 20, 1, 7], ['v', 'Vaccinated beforehand', 0, 95, 1, 0, v => v + '%']],
  draw(S) {
    const g = S.g, { r, d, v } = S.p, V = v / 100, h = S.H - 30, dt = .1, X = 180; let s = 1 - V - .0005, i = .0005; const A = [], C = []; let pk = 0, pd = 0; for (let t = 0; t <= X; t += dt) { const n = r / d * s * i * dt; s -= n; i += n - i / d * dt; if (i > pk) { pk = i; pd = t; } A.push([t / X * S.W, i]); C.push([t / X * S.W, s]); }
    const area = (P, Q, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], k) => g[k ? 'lineTo' : 'moveTo'](x, h - y * h)); [...Q].reverse().forEach(([x, y]) => g.lineTo(x, h - y * h)); g.fill(); }, z = A.map(p => [p[0], 0]); area(C.map((p, k) => [p[0], p[1] + A[k][1]]), z, '#e4e9ff'); area(A, z, B); if (V) area(z.map(p => [p[0], 1]), z.map(p => [p[0], 1 - V]), L);
    txt(g, 'can still fall ill', S.W * .02, h - max(.12, (1 - V) * .5) * h, M); txt(g, 'immune', S.W - 4, 22 + V * h, M, 'right'); for (let t = 0; t <= X; t += 30) txt(g, t || 'day 0', t / X * S.W, S.H - 6, M, t === 0 ? 'left' : t === X ? 'right' : 'center', 13);
    const all = 1 - V - s; S.say(r * (1 - V) <= 1 ? `Nothing happens. With <b>${v}%</b> vaccinated, one person infects ${(r * (1 - V)).toFixed(1)} others and the outbreak dies out.` : `On day <b>${round(pd)}</b>, <b>${round(pk * 100)}%</b> are ill at once. In the end ${round(all * 100)}% have been ill. With <b>${ceil((1 - 1 / r) * 100)}%</b> immune it would never have started.`);
  }
};
// Lorenz: two forecasts that start almost alike
const weather = {
  q: 'Why does nobody know the weather in a month?', th: 'dyn',
  t: 'In 1961 Edward Lorenz typed a number into his weather model again, rounded to three digits. The new forecast soon had nothing to do with the old one. The equations are exact and nothing in them is random. Still, any difference at the start grows until it covers everything. Real forecasts reach about two weeks.',
  e: eq(mi('ẋ'), mo('='), mi('σ'), mo('('), mi('y'), mo('−'), mi('x'), mo(')')) + eq(mi('ẏ'), mo('='), mi('x'), mo('('), mi('ρ'), mo('−'), mi('z'), mo(')'), mo('−'), mi('y')) + eq(mi('ż'), mo('='), mi('x'), mi('y'), mo('−'), mi('β'), mi('z')),
  c: [['e', 'Difference at the start', -9, -1, 1, -4, v => (10 ** v).toFixed(max(0, -v))]], b: [['Start again', S => S.go()]], live: 1,
  init(S) { S.go = () => { S.a = [1, 1, 20]; S.b = [1 + 10 ** S.p.e, 1, 20]; S.A = []; S.C = []; S.k = 0; S.split = 0; }; S.go(); }, set(S) { S.go(); },
  draw(S) {
    const f = ([x, y, z]) => [10 * (y - x), x * (28 - z) - y, x * y - 8 / 3 * z], st = (p, h = .005) => { const a = f(p), q = p.map((v, i) => v + a[i] * h / 2), b = f(q); return p.map((v, i) => v + b[i] * h); }, max_ = 7200; if (S.k < max_) for (let q = 0; q < 8; q++) { S.a = st(S.a); S.b = st(S.b); S.k++; if (S.k % 2 === 0) { S.A.push(S.a); S.C.push(S.b); } if (!S.split && abs(S.a[0] - S.b[0]) > 4) S.split = S.k * .005; }
    const g = S.g, h = S.H * .58, X = p => S.W / 2 + p[0] * min(S.W / 46, h / 40), Y = p => h - 6 - p[2] * (h - 12) / 50, tail = P => P.slice(-1500).map(p => [X(p), Y(p)]); line(g, tail(S.A), '#bbb', 1); line(g, tail(S.C), '#a9b9ff', 1); dot(g, X(S.a), Y(S.a), 6, K); dot(g, X(S.b), Y(S.b), 6, B);
    const m = h + (S.H - h) * .55, q = P => P.filter((_, i) => i % 3 === 0).map((p, i) => [i * 6 / max_ * S.W, m - p[0] * (S.H - h) / 50]); line(g, q(S.A), K, 1.5); line(g, q(S.C), B, 1.5); txt(g, 'time', S.W, S.H - 4, M, 'right', 13); if (S.split) line(g, [[S.split / .005 / max_ * S.W, h + 24], [S.split / .005 / max_ * S.W, S.H - 18]], M, 1);
    S.say(S.split ? `The two forecasts parted after <b>${S.split.toFixed(1)}</b> units of time.` : `Still the same after <b>${(S.k * .005).toFixed(1)}</b> units of time.`);
  }
};
// Gray-Scott reaction and diffusion
const SK = { Leopard: [.0367, .0649], Zebra: [.029, .057], Fish: [.046, .063], Coral: [.0545, .062] };
const skin = {
  q: 'How does the leopard get its spots?', th: 'pde',
  t: 'Alan Turing, known for breaking codes, asked this in 1952. Two substances spread through the skin, one faster than the other. One feeds on the other. That is enough to turn an even grey into spots or stripes, without any plan. Which pattern appears depends on two numbers. Tap to disturb the skin.',
  e: eq(fr(row(mo('∂'), mi('v')), row(mo('∂'), mi('t'))), mo('='), mi('D'), sup(mo('∇'), mn('2')), mi('v'), mo('+'), mi('u'), sup(mi('v'), mn('2')), mo('−'), mo('('), mi('F'), mo('+'), mi('k'), mo(')'), mi('v')),
  o: ['s', Object.keys(SK), 0], b: [['Start again', S => S.go()]], live: 1,
  init(S) { S.nx = 200; S.ny = round(200 * S.H / S.W); if (S.H > S.W) { S.nx = 130; S.ny = round(130 * S.H / S.W); } const n = S.nx * S.ny; S.I = image(S, S.nx, S.ny); S.go = () => { S.u = new Float32Array(n).fill(1); S.v = new Float32Array(n); S.a = new Float32Array(n); S.b = new Float32Array(n); S.k = 0; for (let q = 0; q < 26; q++) S.drop(random() * S.nx, random() * S.ny); }; S.drop = (x, y) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const c = ((round(y) + j + S.ny) % S.ny) * S.nx + (round(x) + i + S.nx) % S.nx; S.u[c] = .5; S.v[c] = .25 + random() * .05; } }; S.go(); },
  set(S) { S.go(); },
  draw(S) {
    const [F, k] = SK[S.p.s], { nx, ny } = S; for (let q = 0; q < 16; q++) { const { u, v, a, b } = S; for (let y = 0; y < ny; y++) { const up = (y ? y - 1 : ny - 1) * nx, dn = (y < ny - 1 ? y + 1 : 0) * nx, r = y * nx; for (let x = 0; x < nx; x++) { const l = x ? x - 1 : nx - 1, e = x < nx - 1 ? x + 1 : 0, c = r + x, U = u[c], V = v[c], w = U * V * V; a[c] = U + .19 * (u[up + x] + u[dn + x] + u[r + l] + u[r + e] - 4 * U) - w + F * (1 - U); b[c] = V + .095 * (v[up + x] + v[dn + x] + v[r + l] + v[r + e] - 4 * V) + w - (F + k) * V; } } S.u = a; S.v = b; S.a = u; S.b = v; S.k++; }
    const d = S.I.d.data; for (let c = 0; c < nx * ny; c++) { const v = max(0, min(1, (S.v[c] - .08) * 6)); d[c * 4] = 255 - v * 224; d[c * 4 + 1] = 255 - v * 180; d[c * 4 + 2] = 255; d[c * 4 + 3] = 255; } put(S, S.I, 0, 0, S.W, S.H); S.say(`Step <b>${n0(S.k)}</b> on ${n0(nx * ny)} cells, with F = ${F} and k = ${k}.`);
  },
  tap(S, x, y) { S.drop(x / S.W * S.nx, y / S.H * S.ny); }
};
// Building with six floors, steady state under a shaking ground; a complex linear system for every frequency
const sway = (f, damper) => {
  const n = 7, k = 169.8, w = TAU * f, A = Array.from({ length: n }, () => Array.from({ length: n + 1 }, () => [0, 0])), add = (i, j, r, m) => { A[i][j][0] += r; A[i][j][1] += m; }, kd = .3 * (TAU * .462) ** 2, cd = 2 * .13 * .3 * TAU * .462;
  for (let i = 0; i < 6; i++) { add(i, i, k - w * w, k * .03); if (i < 5) { add(i, i, k, k * .03); add(i, i + 1, -k, -k * .03); add(i + 1, i, -k, -k * .03); } } A[0][n] = [k, k * .03]; if (damper) { add(5, 5, kd, w * cd); add(5, 6, -kd, -w * cd); add(6, 5, -kd, -w * cd); add(6, 6, kd - .3 * w * w, w * cd); } else add(6, 6, 1, 0);
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div = (a, b) => { const q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; };
  for (let i = 0; i < n; i++) for (let r = 0; r < n; r++) if (r !== i && (A[r][i][0] || A[r][i][1])) { const q = div(A[r][i], A[i][i]); for (let c = i; c <= n; c++) { const m = mul(q, A[i][c]); A[r][c] = [A[r][c][0] - m[0], A[r][c][1] - m[1]]; } } return A.map((r, i) => div(r[n], r[i]));
};
const tower = {
  q: 'Why does one rhythm shake a tower and another not?', th: 'lin',
  t: 'A tower with six floors has six rhythms of its own. They are the eigenvalues of a table that says how the floors pull on each other. If the ground shakes in one of them, every push comes at the right moment. A heavy pendulum near the top can take up the slowest rhythm. In Taipei 101 it weighs 660 tonnes.',
  e: eq(mi('K'), mi('x'), mo('='), sup(mi('ω'), mn('2')), mi('M'), mi('x')),
  c: [['f', 'Shakes per second', .1, 3.6, .01, .5, v => (+v).toFixed(2)]], b: [['Hang up the pendulum', S => { S.d = !S.d; document.querySelector('#pen').textContent = S.d ? 'Take the pendulum away' : 'Hang up the pendulum'; S.touch(); }, 'pen']], live: 1,
  init(S) { S.ph = 0; },
  draw(S, t, dirty, dt) {
    if (dirty) { S.x = sway(S.p.f, S.d); S.c = [0, 1].map(d => Array.from({ length: 350 }, (_, i) => Math.hypot(...sway(.1 + i * .01, d)[5]))); } S.ph += dt * TAU * S.p.f; const g = S.g, w = S.W * .44, bw = min(130, w * .52), a = min(11, (w - bw) / 2 / max(...S.x.slice(0, 6).map(q => Math.hypot(...q)), 5)), D = i => i < 0 ? cos(S.ph) * a : (S.x[i][0] * cos(S.ph) - S.x[i][1] * sin(S.ph)) * a, by = S.H - 40, fh = (by - 50) / 6, cx = w / 2;
    for (let i = 0; i <= 6; i++) { const x = cx + D(i - 1), y = by - i * fh; g.fillStyle = K; g.fillRect(x - bw / 2, y - 4, bw, 8); if (i) { const x0 = cx + D(i - 2); for (const s of [-1, 1]) line(g, [[x0 + s * (bw / 2 - 5), y + fh - 4], [x + s * (bw / 2 - 5), y + 4]], K, 4); } } g.fillStyle = G; g.fillRect(cx - bw * .7 + D(-1), by + 6, bw * 1.4, 5); if (S.d) { const x = cx + D(5), p = cx + max(-w / 2, min(w / 2, D(6))); line(g, [[x, by - 6 * fh], [p, by - 5.45 * fh]], B, 2); dot(g, p, by - 5.45 * fh, 13, B); }
    const X = f => w + 20 + (f - .1) / 3.5 * (S.W - w - 24), Y = v => by - min(1, v / 24) * (by - 40), C = S.c[+!!S.d]; if (S.d) line(g, S.c[0].map((v, i) => [X(.1 + i * .01), Y(v)]), G, 1.5); line(g, C.map((v, i) => [X(.1 + i * .01), Y(v)]), B, 2.5); line(g, [[w + 20, by], [S.W, by]], '#999', 1); const v = Math.hypot(...S.x[5]); dot(g, X(S.p.f), Y(v), 7, K); txt(g, 'sway of the roof', w + 20, 20, M, 'left', 13); for (const q of [1, 2, 3]) txt(g, q, X(q), by + 20, M, 'center', 13); txt(g, 'per second', S.W, S.H - 2, M, 'right', 13);
    S.say(`The roof moves <b>${v < 1 ? v.toFixed(1) : round(v)}</b> times as far as the ground.`);
  }
};
// Torus knot turned by one matrix
const film = {
  q: 'How does a computer turn a thing that does not exist?', th: 'lin',
  t: 'Every object in a game is a net of corners, and every corner is three numbers. To turn the object, the computer multiplies each corner by the same small table. The light on each face is one more multiplication. Graphics cards were built to do this billions of times a second. They turned out to be right for machine learning too. Drag the shape.',
  e: eq(sup(mi('x'), mo('′')), mo('='), mi('R'), mi('x')),
  c: [['n', 'Corners along the knot', 12, 260, 2, 150]], live: 1,
  init(S) { S.R = [1, 0, 0, 0, 1, 0, 0, 0, 1]; S.vx = .5; S.vy = .25; },
  set() {},
  draw(S, t, dirty, dt) {
    const mm = (a, b) => [0, 1, 2].flatMap(i => [0, 1, 2].map(j => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j])), a = S.vx * dt, b = S.vy * dt; S.R = mm([1, 0, 0, 0, cos(b), -sin(b), 0, sin(b), cos(b)], mm([cos(a), 0, sin(a), 0, 1, 0, -sin(a), 0, cos(a)], S.R)); if (!S.hold) { S.vx += (.5 - S.vx) * dt; S.vy += (.25 - S.vy) * dt; } else { S.vx *= .6; S.vy *= .6; }
    const N = S.p.n, m = 12; if (S.nn !== N) { S.nn = N; const c = u => { const r = 2 + cos(3 * u); return [r * cos(2 * u), r * sin(2 * u), -sin(3 * u) * 1.1]; }, cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], no = p => { const l = Math.hypot(...p); return p.map(v => v / l); }; S.V = []; for (let i = 0; i < N; i++) { const u = i / N * TAU, p = c(u), q = c(u + .01), T_ = no(q.map((v, k) => v - p[k])), A = no(cr(T_, p)), C = cr(T_, A); for (let j = 0; j < m; j++) { const w = j / m * TAU; S.V.push(p.map((v, k) => v + .55 * (cos(w) * A[k] + sin(w) * C[k]))); } } }
    const R = S.R, s = min(S.W, S.H) * (S.W < 560 ? .14 : .15), P = S.V.map(([x, y, z]) => [R[0] * x + R[1] * y + R[2] * z, R[3] * x + R[4] * y + R[5] * z, R[6] * x + R[7] * y + R[8] * z]), Q = [], g = S.g; for (let i = 0; i < N; i++) for (let j = 0; j < m; j++) { const a = P[i * m + j], b = P[(i + 1) % N * m + j], c = P[(i + 1) % N * m + (j + 1) % m], d = P[i * m + (j + 1) % m]; Q.push([a[2] + c[2], a, b, c, d]); } Q.sort((a, b) => a[0] - b[0]);
    for (const [, a, b, c, d] of Q) { const u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, q = max(0, (abs(n[2]) * .75 + (n[2] > 0 ? 1 : -1) * (-n[0] * .35 - n[1] * .5)) / l); g.fillStyle = g.strokeStyle = `rgb(${31 + q * 190},${50 + q * 178},${190 + q * 65})`; g.lineWidth = 1; g.beginPath(); for (const p of [a, b, c, d]) { const z = 9 / (9 - p[2]); g.lineTo(S.W / 2 + p[0] * s * z, S.H / 2 + (S.W < 560 ? 26 : 0) + p[1] * s * z); } g.closePath(); g.fill(); g.stroke(); }
    for (let i = 0; i < 9; i++) txt(g, (R[i] < 0 ? '−' : ' ') + abs(R[i]).toFixed(2), (i % 3) * 62, 20 + floor(i / 3) * 22, K, 'left', 15); S.say(`<b>${n0(N * m)}</b> corners take <b>${(N * m * 9 * 60 / 1e6).toFixed(2)}</b> million multiplications a second.`);
  },
  tap(S, x, y, first) { if (!first) { S.vx = (x - S.lx) * .6; S.vy = -(y - S.ly) * .6; } S.lx = x; S.ly = y; S.hold = 1; }, up(S) { S.hold = 0; }
};
// Three satellites and one bad clock
const gps = {
  q: 'How does a phone know where it is?', th: 'geom',
  t: 'Each satellite sends the time. The delay gives the distance, and each distance gives a circle. A phone has only a cheap clock, so all the circles are wrong by the same amount. There is only one correction that makes them meet. Find it. The satellites need Einstein as well. Their clocks gain 38 millionths of a second a day, which is 11 kilometres of light.',
  e: eq(mo('|'), mi('x'), mo('−'), sub(mi('s'), mi('i')), mo('|'), mo('='), mi('c'), mo('('), sub(mi('t'), mi('i')), mo('−'), mi('b'), mo(')')),
  c: [['b', 'Correction of the clock', -15, 15, .1, 0, v => (v > 0 ? '+' : '') + (+v).toFixed(1).replace('-', '−') + ' ms']], b: [['Another place', S => { S.fresh(); S.touch(); }]],
  init(S) { S.fresh = () => { S.x = .25 + random() * .5; do S.e = round((random() * 24 - 12) * 10) / 10; while (abs(S.e) < 4); }; S.fresh(); },
  draw(S) {
    const g = S.g, r = max(S.W, S.H) * .62, cx = S.W / 2, cy = S.H + r * .66, km = r / 6371 * .55, a0 = (S.x - .5) * .9, P = [cx + sin(a0) * r, cy - cos(a0) * r], T_ = [[S.W * .1, 46], [S.W * .55, 26], [S.W * .93, 70]], err = (S.e - S.p.b) * 299.79 * km; g.fillStyle = L; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    const ok = abs(S.e - S.p.b) < .15, D = T_.map(s => Math.hypot(P[0] - s[0], P[1] - s[1]) + err); T_.forEach((s, i) => { g.strokeStyle = ok ? B : ['#111', '#666', '#999'][i]; g.lineWidth = 2; g.beginPath(); g.arc(...s, max(0, D[i]), 0, 7); g.stroke(); g.fillStyle = K; g.fillRect(s[0] - 6, s[1] - 6, 12, 12); g.fillStyle = B; g.fillRect(s[0] - 22, s[1] - 4, 13, 8); g.fillRect(s[0] + 9, s[1] - 4, 13, 8); }); if (ok) { dot(g, ...P, 9, B); txt(g, 'you are here', P[0] + 16, P[1] + 26, B); }
    S.say(ok ? `They meet. The clock was wrong by <b>${abs(S.e).toFixed(1)}</b> thousandths of a second.` : `Every distance is still wrong by <b>${n0(abs(S.e - S.p.b) * 299.79)}</b> kilometres.`);
  }
};
export const D = { scan, photos, music, repair, secret, crystals, route, deliver, ai, election, test, finance, epidemic, weather, skin, tower, film, gps };
