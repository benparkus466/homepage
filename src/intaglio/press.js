/* Intaglio Press: turns a picture into engraved lines whose weight follows its tone. Everything runs in the browser.
   build.py inlines this file into public/intaglio/index.html (template: src/intaglio/index.html). */
{
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const out = $('out'), orig = $('orig'), busy = $('busy'), stat = $('stat');
const inputs = [...document.querySelectorAll('#panel input, #panel select')].filter(e => e.id && e.type !== 'file' && !e.closest('#typeTools'));
const P = {}, C = {}, DEF = {};
const KEY = 'line-engraver-v1', ADV = 'line-engraver-adv';
// Sample photos in the picker; the files sit next to the page (public/intaglio/samples/).
const SAMPLES = {
  fireworks: {name: 'Fireworks', src: 'samples/fireworks.jpg'},
  portrait: {name: 'Portrait', src: 'samples/portrait.jpg'},
  pomeranian: {name: 'Pomeranian', src: 'samples/pomeranian.jpg'},
};
const START = 'portrait';
const INKS = {black: ['#121212', '#ffffff'], green: ['#1d4733', '#f6f7f0'], blue: ['#16325c', '#f7f7f3'], red: ['#8e1f1b', '#fbf8f4'], sepia: ['#3a2416', '#f5eee1'],
  teal:['#005a60','#eef9f5'], violet:['#552877','#fcf4ff'], ochre:['#9d5213','#fff5dc'],
  rose:['#b31950','#fff5f7'], indigo:['#242449','#f2efff'], ivory:['#fcf3da','#242421'], cobalt:['#0000cd','#fafafa']};
const BASE = {mode: 'flow', spacing: 5, angle: 35, bend: 0.6, relief: 2, fmethod: 'st', fsmooth: 9, ffall: 0.15, foff: 0, cx: 0.5, cy: 0.45,
  amp: 0, wlen: 48, tamp: 0, bright: 0, contrast: 1.15, mid: 1, detail: 0.5, maxw: 0.8, hair: 0.3, cut: 0.06, smooth: 0.3, taper: true,
  cross: true, cang: 55, ct: 0.55, dots: false, dt: 0.65, dsz: 0.45, outline: false, ostr: 0.5, ow: 1, frame: 'none', ink: 'black'};
const PRESETS = {
  bank: {mode: 'clean', angle: 20, bend: 0.65, relief: 2.5, fsmooth: 14, ffall: 0.2, spacing: 4.5, maxw: 0.85, hair: 0.35, cut: 0, smooth: 1.2, cang: 60, ct: 0.6, contrast: 1.2, detail: 0.6, frame: 'bank', ink: 'green'},
  stamp: {mode: 'clean', angle: -30, bend: 0.5, relief: 1.5, fsmooth: 12, ffall: 0.2, spacing: 4, maxw: 0.8, hair: 0.3, cut: 0.02, smooth: 1, cang: 70, ct: 0.55, dots: true, dt: 0.75, dsz: 0.4, contrast: 1.2, frame: 'stamp', ink: 'red'},
  hedcut: {mode: 'hedcut', angle: 20, bend: 0.9, relief: 0, fmethod: 'etf', fsmooth: 8, ffall: 0.2, spacing: 6, maxw: 0.85, hair: 0.3, cut: 0.08, contrast: 1.35, mid: 1.15, detail: 0.9, ct: 0.72, outline: true, ostr: 0.55, ow: 1},
  durer: {},
  copper: {mode: 'straight', angle: -30, spacing: 4.5, maxw: 0.75, hair: 0.25, cut: 0.04, cang: 65, ct: 0.45, dots: true, dt: 0.6, dsz: 0.4, detail: 0.6},
  wavy: {mode: 'straight', angle: 0, spacing: 6, amp: 2.5, wlen: 48, maxw: 0.95, hair: 0.2, cut: 0.02, cross: false, detail: 0.3, smooth: 0.6},
};

const val = e => e.type === 'checkbox' ? e.checked : e.type === 'range' ? +e.value : e.value;
const setVal = (e, v) => { if (e.type === 'checkbox') e.checked = !!v; else e.value = v; };
function fmt(e) { const v = +e.value, u = e.dataset.u || ''; return u === '%' ? Math.round(v * 100) + '%' : +v.toFixed(2) + u; }
function showOut(e) { const o = e.parentElement.querySelector('output'); if (o) o.textContent = fmt(e); }
function readParams() { for (const e of inputs) P[e.id] = val(e); }
function syncVis() {
  const m = $('mode').value;
  $('accent').disabled = $('cadence').value === '0';
  $('cut').closest('label').hidden = m !== 'hedcut' && $('continuous').checked;
  document.querySelectorAll('[data-m]').forEach(el => { el.dataset.hm = el.dataset.m.split(' ').includes(m) ? '' : '1'; });
  document.querySelectorAll('[data-if]').forEach(el => { el.dataset.hi = $(el.dataset.if).checked ? '' : '1'; });
  document.querySelectorAll('[data-m],[data-if]').forEach(el => { el.hidden = el.dataset.hm === '1' || el.dataset.hi === '1'; });
}
function syncButtons() {
  document.querySelectorAll('#styles button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === $('style').value)));
  document.querySelectorAll('#inks button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ink === $('ink').value)));
}
let toastTimer = 0;
function toast(t) {
  const el = $('toast');
  el.textContent = t; el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}

/* ---------- blur, sampling ---------- */
function boxesForGauss(sigma, n) {
  let wl = Math.floor(Math.sqrt(12 * sigma * sigma / n + 1)); if (wl % 2 === 0) wl--;
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4));
  return Array.from({length: n}, (_, i) => i < m ? wl : wl + 2);
}
function boxH(s, d, w, h, r) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w; let acc = 0;
    for (let i = -r; i <= r; i++) acc += s[o + clamp(i, 0, w - 1)];
    for (let x = 0; x < w; x++) { d[o + x] = acc * k; acc += s[o + Math.min(x + r + 1, w - 1)] - s[o + Math.max(x - r, 0)]; }
  }
}
function boxV(s, d, w, h, r) {
  const k = 1 / (2 * r + 1);
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += s[clamp(i, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) { d[y * w + x] = acc * k; acc += s[Math.min(y + r + 1, h - 1) * w + x] - s[Math.max(y - r, 0) * w + x]; }
  }
}
function gauss(a, w, h, sigma) {
  const s = Float32Array.from(a);
  if (sigma < 0.4) return s;
  const t = new Float32Array(a.length);
  for (const b of boxesForGauss(sigma, 3)) { const r = (b - 1) >> 1; if (r >= 1) { boxH(s, t, w, h, r); boxV(t, s, w, h, r); } }
  return s;
}
function smooth1d(a, r) {
  if (r < 1 || a.length < 3) return;
  const n = a.length, t = new Float32Array(n), k = 1 / (2 * r + 1);
  for (let pass = 0; pass < 2; pass++) {
    const s = pass ? t : a, d = pass ? a : t;
    let acc = 0;
    for (let i = -r; i <= r; i++) acc += s[clamp(i, 0, n - 1)];
    for (let i = 0; i < n; i++) { d[i] = acc * k; acc += s[Math.min(i + r + 1, n - 1)] - s[Math.max(i - r, 0)]; }
  }
}
function sampler(a, W, H) {
  return (x, y) => {
    x = clamp(x - 0.5, 0, W - 1.001); y = clamp(y - 0.5, 0, H - 1.001);
    const x0 = x | 0, y0 = y | 0, ax = x - x0, ay = y - y0, i = y0 * W + x0;
    const dx = x0 + 1 < W ? 1 : 0, dy = y0 + 1 < H ? W : 0;
    return (a[i] * (1 - ax) + a[i + dx] * ax) * (1 - ay) + (a[i + dy] * (1 - ax) + a[i + dy + dx] * ax) * ay;
  };
}
function quantile(a, q) {
  const st = Math.max(1, (a.length / 20000) | 0), arr = [];
  for (let i = 0; i < a.length; i += st) arr.push(a[i]);
  arr.sort((x, y) => x - y);
  return arr[Math.min(arr.length - 1, (q * arr.length) | 0)];
}
function downsample(a, W, H, w, h) {
  const o = new Float32Array(w * h), fx = W / w, fy = H / h;
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y * fy), y1 = Math.min(H, Math.max(y0 + 1, Math.floor((y + 1) * fy)));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x * fx), x1 = Math.min(W, Math.max(x0 + 1, Math.floor((x + 1) * fx)));
      let sum = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { sum += a[yy * W + xx]; n++; }
      o[y * w + x] = n ? sum / n : 0;
    }
  }
  return o;
}
const growArr = (a, n) => { const b = new a.constructor(n); b.set(a); return b; };

/* ---------- stage 1: image → luminance ---------- */
let src = null, srcId = 0;
function prep() {
  const key = srcId + '|' + P.res;
  if (C.prep && C.prep.key === key) return C.prep;
  const sc = +P.res / Math.max(src.width, src.height);
  const W = Math.max(8, Math.round(src.width * sc)), H = Math.max(8, Math.round(src.height * sc));
  orig.width = W; orig.height = H;
  const cx = orig.getContext('2d', {willReadFrequently: true});
  cx.imageSmoothingQuality = 'high';
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, W, H);
  cx.drawImage(src, 0, 0, W, H);
  const d = cx.getImageData(0, 0, W, H).data, lum = new Float32Array(W * H);
  for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (0.2126 * d[j] + 0.7152 * d[j + 1] + 0.0722 * d[j + 2]) / 255;
  return C.prep = {key, W, H, lum, rgb:d};
}

/* ---------- stage 2: tone (darkness map) ---------- */
function tone(pr) {
  const key = [pr.key, P.bright, P.contrast, P.mid, P.detail, P.spacing].join('|');
  if (C.tone && C.tone.key === key) return C.tone;
  const {W, H, lum} = pr;
  const v = gauss(lum, W, H, Math.max(0.6, P.spacing * 0.22));
  if (P.detail > 0) {
    const b = gauss(v, W, H, Math.max(6, P.spacing * 4));
    for (let i = 0; i < v.length; i++) v[i] += P.detail * (v[i] - b[i]);
  }
  const g = 1 / P.mid, dark = new Float32Array(W * H);
  for (let i = 0; i < v.length; i++) dark[i] = 1 - Math.pow(clamp((v[i] - 0.5) * P.contrast + 0.5 + P.bright, 0, 1), g);
  return C.tone = {key, at: sampler(dark, W, H)};
}

/* ---------- stage 3: direction field (doubled-angle form) ---------- */
function etf(gx, gy, mag, g0, w, h, sig) {
  // Kang, Lee, Chui 2007: edge tangent flow, separable passes (Kang 2009)
  const n = w * h, g = new Float32Array(n), soft = new Float32Array(n);
  const mx = quantile(mag, 0.99) || 1, a0 = P.angle * Math.PI / 180;
  for (let i = 0; i < n; i++) soft[i] = mag[i] / (mag[i] + g0);
  let tx = new Float32Array(n), ty = new Float32Array(n), nx = new Float32Array(n), ny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    g[i] = Math.min(1, mag[i] / mx);
    if (mag[i] > 1e-4 * mx) { tx[i] = -gy[i] / mag[i]; ty[i] = gx[i] / mag[i]; } else { tx[i] = Math.cos(a0); ty[i] = Math.sin(a0); }
  }
  const r = Math.max(2, Math.round(sig));
  for (let it = 0; it < 3; it++) for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, ax = tx[i], ay = ty[i], gi = g[i];
      let sx = 0, sy = 0;
      for (let k = -r; k <= r; k++) {
        let j;
        if (pass === 0) { if (x + k < 0 || x + k >= w) continue; j = i + k; }
        else { if (y + k < 0 || y + k >= h) continue; j = i + k * w; }
        const d = ax * tx[j] + ay * ty[j], wm = 0.5 * (1 + Math.tanh(g[j] - gi));
        sx += tx[j] * d * wm; sy += ty[j] * d * wm;
      }
      const m = Math.hypot(sx, sy);
      if (m > 1e-9) { nx[i] = sx / m; ny[i] = sy / m; } else { nx[i] = ax; ny[i] = ay; }
    }
    [tx, nx] = [nx, tx]; [ty, ny] = [ny, ty];
  }
  const conf = gauss(soft, w, h, sig), A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { A[i] = (tx[i] * tx[i] - ty[i] * ty[i]) * conf[i]; B[i] = 2 * tx[i] * ty[i] * conf[i]; }
  return [A, B];
}
function field(pr) {
  const key = [pr.key, P.fmethod, P.fsmooth, P.ffall, P.angle].join('|');
  if (C.field && C.field.key === key) return C.field;
  const f = Math.max(1, Math.max(pr.W, pr.H) / 480);
  const w = Math.max(2, Math.round(pr.W / f)), h = Math.max(2, Math.round(pr.H / f)), n = w * h;
  const L = gauss(downsample(pr.lum, pr.W, pr.H, w, h), w, h, 1);
  const gx = new Float32Array(n), gy = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const ym = Math.max(y - 1, 0) * w, y0 = y * w, yp = Math.min(y + 1, h - 1) * w;
    for (let x = 0; x < w; x++) {
      const xm = Math.max(x - 1, 0), xp = Math.min(x + 1, w - 1);
      gx[y0 + x] = (L[ym + xp] + 2 * L[y0 + xp] + L[yp + xp]) - (L[ym + xm] + 2 * L[y0 + xm] + L[yp + xm]);
      gy[y0 + x] = (L[yp + xm] + 2 * L[yp + x] + L[yp + xp]) - (L[ym + xm] + 2 * L[ym + x] + L[ym + xp]);
    }
  }
  const sig = P.fsmooth / f, gm = new Float32Array(n);
  for (let i = 0; i < n; i++) gm[i] = Math.hypot(gx[i], gy[i]);
  // soft weight: gentle shading still steers the lines, noise and flat areas do not
  const g0 = 0.03 * (quantile(gm, 0.99) || 1) + 1e-6;
  let A, B;
  if (P.fmethod === 'etf') [A, B] = etf(gx, gy, gm, g0, w, h, sig);
  else {
    // smoothed structure tensor; tangent = minor eigenvector (Kyprianidis & Döllner 2008)
    A = new Float32Array(n); B = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const m = gm[i]; if (m < 1e-9) continue;
      const k = 1 / (m * (m + g0));
      A[i] = (gy[i] * gy[i] - gx[i] * gx[i]) * k; B[i] = -2 * gx[i] * gy[i] * k;
    }
    A = gauss(A, w, h, sig); B = gauss(B, w, h, sig);
  }
  const a0 = 2 * P.angle * Math.PI / 180, dc = Math.cos(a0) * P.ffall, ds = Math.sin(a0) * P.ffall;
  const c = new Float32Array(n), s = new Float32Array(n), q = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    q[i] = Math.min(1, Math.hypot(A[i], B[i]) * 1.5);
    const a = A[i] + dc, b = B[i] + ds, m = Math.hypot(a, b) || 1;
    c[i] = a / m; s[i] = b / m;
  }
  return C.field = {key, w, h, f, c, s, q};
}
function fieldSampler(F, arr) {
  const {w, h, f} = F;
  return (x, y) => {
    const fx = clamp(x / f - 0.5, 0, w - 1.001), fy = clamp(y / f - 0.5, 0, h - 1.001);
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, i = y0 * w + x0;
    return (arr[i] * (1 - ax) + arr[i + 1] * ax) * (1 - ay) + (arr[i + w] * (1 - ax) + arr[i + w + 1] * ax) * ay;
  };
}
function dirSampler(F, rotDeg) {
  const cs = fieldSampler(F, F.c), ss = fieldSampler(F, F.s), a = 2 * rotDeg * Math.PI / 180, rc = Math.cos(a), rs = Math.sin(a);
  return (x, y, o) => {
    const cc = cs(x, y), sv = ss(x, y), C2 = cc * rc - sv * rs, S2 = cc * rs + sv * rc, m = Math.hypot(C2, S2);
    if (m < 1e-6) { o[0] = 1; o[1] = 0; return; }
    const cn = C2 / m;
    o[0] = Math.sqrt(Math.max(0, (1 + cn) / 2));
    o[1] = (S2 < 0 ? -1 : 1) * Math.sqrt(Math.max(0, (1 - cn) / 2));
  };
}

/* ---------- stage 4a: simple line families ---------- */
function collector(W, H, lines) {
  let xs = [], ys = [], us = [];
  return {
    add(x, y, u) {
      if (x < -2 || y < -2 || x > W + 2 || y > H + 2) { this.flush(); return; }
      xs.push(x); ys.push(y); us.push(u);
    },
    flush() {
      if (xs.length > 2) lines.push({x: Float32Array.from(xs), y: Float32Array.from(ys), u: Float32Array.from(us), taper: false, h: 1.5});
      xs = []; ys = []; us = [];
    }
  };
}
const corners = (W, H) => [[0, 0], [W, 0], [0, H], [W, H]];
function genStraight(W, H, s, deg) {
  const a = deg * Math.PI / 180, tx = Math.cos(a), ty = Math.sin(a), nx = -ty, ny = tx;
  const pn = corners(W, H).map(p => p[0] * nx + p[1] * ny), pt = corners(W, H).map(p => p[0] * tx + p[1] * ty);
  const n1 = Math.max(...pn), t0 = Math.min(...pt) - 3, t1 = Math.max(...pt) + 3;
  const lines = [], col = collector(W, H, lines);
  for (let o = Math.floor(Math.min(...pn) / s) * s + s / 2; o < n1; o += s) {
    for (let t = t0; t <= t1; t += 1.5) col.add(tx * t + nx * o, ty * t + ny * o, t);
    col.flush();
  }
  return lines;
}
function genConcentric(W, H, s, cx, cy, wlen) {
  const R = Math.max(...corners(W, H).map(p => Math.hypot(p[0] - cx, p[1] - cy))), lines = [];
  for (let r = s / 2; r < R + s; r += s) {
    const circ = 2 * Math.PI * r, nw = Math.max(1, Math.round(circ / wlen)), N = Math.max(12, Math.ceil(circ / 1.5));
    const segs = []; let cur = null;
    for (let i = 0; i <= N; i++) {
      const th = i / N * 2 * Math.PI, x = cx + r * Math.cos(th), y = cy + r * Math.sin(th);
      if (x >= -2 && y >= -2 && x <= W + 2 && y <= H + 2) {
        if (!cur) { cur = {x: [], y: [], u: [], s: i, e: i}; segs.push(cur); }
        cur.x.push(x); cur.y.push(y); cur.u.push(nw * th * wlen / (2 * Math.PI)); cur.e = i;
      } else cur = null;
    }
    if (segs.length > 1 && segs[0].s === 0 && segs[segs.length - 1].e === N) {
      const a = segs.pop(), b = segs[0], off = nw * wlen;
      segs[0] = {x: a.x.concat(b.x.slice(1)), y: a.y.concat(b.y.slice(1)), u: a.u.concat(b.u.slice(1).map(u => u + off))};
    }
    for (const g of segs) if (g.x.length > 2) lines.push({x: Float32Array.from(g.x), y: Float32Array.from(g.y), u: Float32Array.from(g.u), taper: false, h: 1.5, rank: Math.floor(r / s)});
  }
  return lines;
}
function genSpiral(W, H, s, cx, cy) {
  const R = Math.max(...corners(W, H).map(p => Math.hypot(p[0] - cx, p[1] - cy)));
  const lines = [], col = collector(W, H, lines), thMax = 2 * Math.PI * (R / s + 1);
  let th = 0, arc = 0, px = cx, py = cy;
  while (th < thMax) {
    const r = s * th / (2 * Math.PI), x = cx + r * Math.cos(th), y = cy + r * Math.sin(th);
    arc += Math.hypot(x - px, y - py); px = x; py = y;
    col.add(x, y, arc);
    th += 1.5 / Math.max(r, 2);
  }
  col.flush();
  return lines;
}

/* ---------- stage 4b: Jobard & Lefer 1997 evenly spaced streamlines ---------- */
function streamlines(W, H, dsep, dir) {
  const h = Math.min(1.5, dsep / 3), dtest = dsep * 0.6, skip = Math.ceil(3 * dsep / h);
  const minN = Math.ceil(2.5 * dsep / h), maxN = Math.ceil(3 * (W + H) / h);
  const cs = dsep, gw = Math.ceil(W / cs) + 1, gh = Math.ceil(H / cs) + 1, head = new Int32Array(gw * gh).fill(-1);
  let cap = 1 << 16, np = 0;
  let PX = new Float32Array(cap), PY = new Float32Array(cap), PL = new Int32Array(cap), PI = new Int32Array(cap), NX = new Int32Array(cap);
  const cell = (x, y) => clamp((y / cs) | 0, 0, gh - 1) * gw + clamp((x / cs) | 0, 0, gw - 1);
  function add(x, y, l, i) {
    if (np === cap) { cap *= 2; PX = growArr(PX, cap); PY = growArr(PY, cap); PL = growArr(PL, cap); PI = growArr(PI, cap); NX = growArr(NX, cap); }
    const c = cell(x, y);
    PX[np] = x; PY[np] = y; PL[np] = l; PI[np] = i; NX[np] = head[c]; head[c] = np; np++;
  }
  function pop() { np--; head[cell(PX[np], PY[np])] = NX[np]; }
  function near(x, y, r, l, i) {
    const cx = (x / cs) | 0, cy = (y / cs) | 0, r2 = r * r;
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(gh - 1, cy + 1); gy++)
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(gw - 1, cx + 1); gx++)
        for (let p = head[gy * gw + gx]; p >= 0; p = NX[p]) {
          const dx = PX[p] - x, dy = PY[p] - y;
          if (dx * dx + dy * dy < r2 && !(PL[p] === l && Math.abs(PI[p] - i) < skip)) return true;
        }
    return false;
  }
  const v = [0, 0];
  function trace(sx, sy, l) {
    const start = np, fx = [], fy = [], bx = [], by = [];
    add(sx, sy, l, 0);
    dir(sx, sy, v);
    const d0x = v[0], d0y = v[1];
    for (const sg of [1, -1]) {
      const ax = sg > 0 ? fx : bx, ay = sg > 0 ? fy : by;
      let x = sx, y = sy, px = d0x * sg, py = d0y * sg;
      for (let k = 1; k < maxN; k++) {
        dir(x, y, v); let dx = v[0], dy = v[1];
        if (dx * px + dy * py < 0) { dx = -dx; dy = -dy; }
        dir(x + dx * h * 0.5, y + dy * h * 0.5, v); let ex = v[0], ey = v[1];
        if (ex * dx + ey * dy < 0) { ex = -ex; ey = -ey; }
        if (ex * px + ey * py < 0.8) break;
        const nx = x + ex * h, ny = y + ey * h;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || near(nx, ny, dtest, l, sg * k)) break;
        add(nx, ny, l, sg * k); ax.push(nx); ay.push(ny);
        x = nx; y = ny; px = ex; py = ey;
      }
    }
    const n = 1 + fx.length + bx.length;
    if (n < minN) { while (np > start) pop(); return null; }
    const X = new Float32Array(n), Y = new Float32Array(n), U = new Float32Array(n);
    let q = 0;
    for (let k = bx.length - 1; k >= 0; k--, q++) { X[q] = bx[k]; Y[q] = by[k]; }
    X[q] = sx; Y[q] = sy; q++;
    for (let k = 0; k < fx.length; k++, q++) { X[q] = fx[k]; Y[q] = fy[k]; }
    for (let k = 0; k < n; k++) U[k] = k * h;
    return {x: X, y: Y, u: U, taper: true, h};
  }
  const lines = [];
  function seed(x, y) {
    if (x < 0 || y < 0 || x >= W || y >= H || near(x, y, dsep * 0.98, -1, 0)) return null;
    const ln = trace(x, y, lines.length);
    if (ln) lines.push(ln);
    return ln;
  }
  function spread(first) {
    const q = [first];
    for (let qi = 0; qi < q.length; qi++) {
      const ln = q[qi], n = ln.x.length, st = Math.max(1, Math.round(dsep * 0.5 / h));
      for (let i = 0; i < n; i += st) {
        const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
        let tx = ln.x[b] - ln.x[a], ty = ln.y[b] - ln.y[a];
        const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
        for (const sg of [1, -1]) { const nl = seed(ln.x[i] - ty * dsep * sg, ln.y[i] + tx * dsep * sg); if (nl) q.push(nl); }
      }
    }
  }
  const s0 = seed(W / 2, H / 2);
  if (s0) spread(s0);
  for (let y = dsep / 2; y < H; y += dsep) for (let x = dsep / 2; x < W; x += dsep) { const nl = seed(x, y); if (nl) spread(nl); }
  return lines;
}

/* ---------- stage 4c: phase fields (banknote lines, hedcut grid) ---------- */
// least-squares integration of a target gradient field, coarse-to-fine SOR
function poisson(GX, GY, w, h) {
  const n = w * h, coarse = Math.min(w, h) > 20;
  let phi;
  if (coarse) {
    const cw = Math.ceil(w / 2), ch = Math.ceil(h / 2), CX = new Float32Array(cw * ch), CY = new Float32Array(cw * ch);
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      let sx = 0, sy = 0, c = 0;
      for (let dj = 0; dj < 2; dj++) for (let di = 0; di < 2; di++) {
        const x = 2 * i + di, y = 2 * j + dj;
        if (x < w && y < h) { sx += GX[y * w + x]; sy += GY[y * w + x]; c++; }
      }
      CX[j * cw + i] = 2 * sx / c; CY[j * cw + i] = 2 * sy / c;
    }
    const cp = poisson(CX, CY, cw, ch);
    phi = new Float32Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = Math.min(i / 2, cw - 1.001), y = Math.min(j / 2, ch - 1.001), x0 = x | 0, y0 = y | 0, a = x - x0, b = y - y0, k = y0 * cw + x0;
      phi[j * w + i] = (cp[k] * (1 - a) + cp[k + 1] * a) * (1 - b) + (cp[k + cw] * (1 - a) + cp[k + cw + 1] * a) * b;
    }
  } else phi = new Float32Array(n);
  const ex = new Float32Array(n), ey = new Float32Array(n);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    if (i < w - 1) ex[k] = (GX[k] + GX[k + 1]) / 2;
    if (j < h - 1) ey[k] = (GY[k] + GY[k + w]) / 2;
  }
  const iters = coarse ? 50 : 800;
  for (let it = 0; it < iters; it++) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = j * w + i; let s = 0, d = 0;
      if (i > 0) { s += phi[k - 1] + ex[k - 1]; d++; }
      if (i < w - 1) { s += phi[k + 1] - ex[k]; d++; }
      if (j > 0) { s += phi[k - w] + ey[k - w]; d++; }
      if (j < h - 1) { s += phi[k + w] - ey[k]; d++; }
      phi[k] += 1.8 * (s / d - phi[k]);
    }
  }
  return phi;
}
// marching squares at levels k + 0.5, segments linked into polylines (node coordinates)
function contours(phi, w, h) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < phi.length; i++) { const v = phi[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
  const base = Math.ceil(lo - 0.5), E = w * h, E2 = 2 * E;
  const kA = [], kB = [], ax = [], ay = [], bx = [], by = [];
  const cx = [0, 0, 0, 0], cy = [0, 0, 0, 0], ck = [0, 0, 0, 0];
  const seg = (p, q) => { kA.push(ck[p]); kB.push(ck[q]); ax.push(cx[p]); ay.push(cy[p]); bx.push(cx[q]); by.push(cy[q]); };
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, v00 = phi[a], v10 = phi[a + 1], v01 = phi[a + w], v11 = phi[a + w + 1];
    const mn = Math.min(v00, v10, v01, v11), mx = Math.max(v00, v10, v01, v11);
    for (let k = Math.ceil(mn - 0.5); k + 0.5 <= mx; k++) {
      const L = k + 0.5, lk = (k - base) * E2;
      let c = 0;
      if ((v00 < L) !== (v10 < L)) { cx[c] = i + (L - v00) / (v10 - v00); cy[c] = j; ck[c] = lk + a; c++; }
      if ((v10 < L) !== (v11 < L)) { cx[c] = i + 1; cy[c] = j + (L - v10) / (v11 - v10); ck[c] = lk + E + a + 1; c++; }
      if ((v01 < L) !== (v11 < L)) { cx[c] = i + (L - v01) / (v11 - v01); cy[c] = j + 1; ck[c] = lk + a + w; c++; }
      if ((v00 < L) !== (v01 < L)) { cx[c] = i; cy[c] = j + (L - v00) / (v01 - v00); ck[c] = lk + E + a; c++; }
      if (c === 2) seg(0, 1);
      else if (c === 4) {
        if (((v00 + v10 + v01 + v11) / 4 >= L) === (v00 >= L)) { seg(0, 1); seg(2, 3); } else { seg(0, 3); seg(1, 2); }
      }
    }
  }
  const ns = kA.length, m1 = new Map(), m2 = new Map();
  for (let s = 0; s < ns; s++) for (const key of [kA[s], kB[s]]) { if (m1.has(key)) m2.set(key, s); else m1.set(key, s); }
  const other = (key, s) => { const a = m1.get(key); if (a !== undefined && a !== s) return a; const b = m2.get(key); return b !== undefined && b !== s ? b : -1; };
  const used = new Uint8Array(ns), res = [];
  for (let s0 = 0; s0 < ns; s0++) {
    if (used[s0]) continue;
    used[s0] = 1;
    const fx = [ax[s0], bx[s0]], fy = [ay[s0], by[s0]], rx = [], ry = [];
    for (const [key0, X, Y] of [[kB[s0], fx, fy], [kA[s0], rx, ry]]) {
      let key = key0, cur = s0;
      for (;;) {
        const nx = other(key, cur);
        if (nx < 0 || used[nx]) break;
        used[nx] = 1;
        if (kA[nx] === key) { X.push(bx[nx]); Y.push(by[nx]); key = kB[nx]; } else { X.push(ax[nx]); Y.push(ay[nx]); key = kA[nx]; }
        cur = nx;
      }
    }
    rx.reverse(); ry.reverse();
    res.push([rx.concat(fx), ry.concat(fy)]);
  }
  return res;
}
function chaikin(xs, ys, it) {
  for (let t = 0; t < it && xs.length > 2; t++) {
    const n = xs.length, nx = [xs[0]], ny = [ys[0]];
    for (let i = 0; i < n - 1; i++) {
      nx.push(0.75 * xs[i] + 0.25 * xs[i + 1], 0.25 * xs[i] + 0.75 * xs[i + 1]);
      ny.push(0.75 * ys[i] + 0.25 * ys[i + 1], 0.25 * ys[i] + 0.75 * ys[i + 1]);
    }
    nx.push(xs[n - 1]); ny.push(ys[n - 1]);
    xs = nx; ys = ny;
  }
  return [xs, ys];
}
function resample(xs, ys, step) {
  const ox = [xs[0]], oy = [ys[0]], ou = [0];
  let acc = 0, total = 0;
  for (let i = 1; i < xs.length; i++) {
    let x0 = xs[i - 1], y0 = ys[i - 1], seg = Math.hypot(xs[i] - x0, ys[i] - y0);
    while (seg > 1e-9 && acc + seg >= step) {
      const t = (step - acc) / seg;
      x0 += (xs[i] - x0) * t; y0 += (ys[i] - y0) * t;
      seg = Math.hypot(xs[i] - x0, ys[i] - y0); total += step; acc = 0;
      ox.push(x0); oy.push(y0); ou.push(total);
    }
    acc += seg;
  }
  if (acc > step * 0.3) { ox.push(xs[xs.length - 1]); oy.push(ys[ys.length - 1]); ou.push(total + acc); }
  return {x: Float32Array.from(ox), y: Float32Array.from(oy), u: Float32Array.from(ou)};
}
function phaseField(pr, rot, relief) {
  const {W, H} = pr, s = P.spacing, F = field(pr), f = F.f;
  const gw = Math.max(3, Math.round(W / f) + 1), gh = Math.max(3, Math.round(H / f) + 1), n = gw * gh;
  const fx = W / (gw - 1), fy = H / (gh - 1);
  const dir = dirSampler(F, P.foff + rot), q = fieldSampler(F, F.q), v = [0, 0];
  const tb = (P.angle + rot) * Math.PI / 180, n0x = -Math.sin(tb), n0y = Math.cos(tb);
  const GX = new Float32Array(n), GY = new Float32Array(n);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * fx, y = j * fy, k = j * gw + i;
    dir(x, y, v);
    let nx = -v[1], ny = v[0], dd = nx * n0x + ny * n0y;
    if (dd < 0) { nx = -nx; ny = -ny; dd = -dd; }
    // fade the bend out where the flow turns perpendicular to the base, so the sign flip leaves no crease
    const a = P.bend * q(x, y) * Math.min(1, dd * 2), mx = n0x * (1 - a) + nx * a, my = n0y * (1 - a) + ny * a, m = Math.hypot(mx, my) || 1;
    GX[k] = mx / m * fx / s; GY[k] = my / m * fy / s;
  }
  const phi = poisson(GX, GY, gw, gh);
  if (relief > 0) {
    const Lb = sampler(gauss(pr.lum, W, H, Math.max(2, s * 1.5)), W, H), R = new Float32Array(n);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) R[j * gw + i] = Lb(i * fx, j * fy);
    let gmax = 1e-6;
    for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) {
      const k = j * gw + i;
      gmax = Math.max(gmax, Math.hypot((R[k + 1] - R[k - 1]) / (2 * fx), (R[k + gw] - R[k - gw]) / (2 * fy)));
    }
    const A = Math.min(relief, 0.7 / gmax);
    for (let k = 0; k < n; k++) phi[k] += A * R[k] / s;
  }
  const at = (x, y) => {
    const gx = clamp(x / fx, 0, gw - 1.001), gy = clamp(y / fy, 0, gh - 1.001), x0 = gx | 0, y0 = gy | 0, a = gx - x0, b = gy - y0, k = y0 * gw + x0;
    return (phi[k] * (1 - a) + phi[k + 1] * a) * (1 - b) + (phi[k + gw] * (1 - a) + phi[k + gw + 1] * a) * b;
  };
  const grad = (x, y) => Math.hypot(at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)) / 2;
  return {phi, gw, gh, fx, fy, at, grad};
}
function phaseContours(pf, s) {
  const lines = [];
  for (const [cxs, cys] of contours(pf.phi, pf.gw, pf.gh)) {
    const [sx, sy] = chaikin(cxs.map(x => x * pf.fx), cys.map(y => y * pf.fy), 2);
    const r = resample(sx, sy, 1.5), m = r.x.length;
    if (m < 4) continue;
    const ws = new Float32Array(m);
    for (let i = 0; i < m; i++) ws[i] = clamp(1 / (s * Math.max(pf.grad(r.x[i], r.y[i]), 1e-6)), 0.35, 2);
    // Pieces of one phase contour must share a rank even if the image edge splits them.
    const rank = Math.floor(pf.at(cxs[0] * pf.fx, cys[0] * pf.fy));
    lines.push({x: r.x, y: r.y, u: r.u, taper: false, h: 1.5, ws, rank});
  }
  return lines;
}
// Son, Lee, Kang, Lee 2011: structure grid = lines along the flow crossed by lines across it
function hedcutGrid(pr) {
  const s = P.spacing, A = phaseField(pr, 0, P.relief), B = phaseField(pr, 90, 0), pts = [];
  for (const ln of phaseContours(A, s)) {
    const n = ln.x.length;
    let g0 = B.at(ln.x[0], ln.y[0]) - 0.5;
    for (let i = 0; i < n - 1; i++) {
      const g1 = B.at(ln.x[i + 1], ln.y[i + 1]) - 0.5, f0 = Math.floor(g0), f1 = Math.floor(g1);
      if (f0 !== f1) {
        const t = (Math.max(f0, f1) - g0) / (g1 - g0), x = ln.x[i] + (ln.x[i + 1] - ln.x[i]) * t, y = ln.y[i] + (ln.y[i + 1] - ln.y[i]) * t;
        let tx = ln.x[i + 1] - ln.x[i], ty = ln.y[i + 1] - ln.y[i];
        const m = Math.hypot(tx, ty) || 1;
        tx /= m; ty /= m;
        const a = s * (ln.ws[i] + (ln.ws[i + 1] - ln.ws[i]) * t), b = s * clamp(1 / (s * Math.max(B.grad(x, y), 1e-6)), 0.35, 2);
        pts.push(x, y, tx, ty, a, b);
      }
      g0 = g1;
    }
  }
  return Float32Array.from(pts);
}
function geometry(pr) {
  const m = P.mode, s = P.spacing, W = pr.W, H = pr.H;
  const fk = m === 'flow' || m === 'clean' || m === 'hedcut' ? [P.fmethod, P.fsmooth, P.ffall, P.foff, P.bend, P.relief].join() : '';
  const key = [pr.key, m, s, P.angle, P.cx, P.cy, P.wlen, P.cross, P.cang, fk].join('|');
  if (C.geo && C.geo.key === key) return C.geo;
  let l1 = [], l2 = null, grid = null;
  if (m === 'hedcut') grid = hedcutGrid(pr);
  else if (m === 'clean') {
    l1 = phaseContours(phaseField(pr, 0, P.relief), s);
    if (P.cross) l2 = phaseContours(phaseField(pr, P.cang, P.relief), s);
  } else if (m === 'flow') {
    const F = field(pr);
    l1 = streamlines(W, H, s, dirSampler(F, P.foff));
    if (P.cross) l2 = streamlines(W, H, s, dirSampler(F, P.foff + P.cang));
  } else {
    const cx = P.cx * W, cy = P.cy * H;
    l1 = m === 'straight' ? genStraight(W, H, s, P.angle) : m === 'concentric' ? genConcentric(W, H, s, cx, cy, P.wlen) : genSpiral(W, H, s, cx, cy);
    if (P.cross) l2 = genStraight(W, H, s, P.angle + P.cang);
  }
  return C.geo = {key, l1, l2, grid};
}

/* ---------- outlines: flow-smoothed difference of Gaussians (Kang et al. 2007) ---------- */
function outlineMap(pr) {
  const F = field(pr), key = [pr.key, F.key, P.ow, P.ostr].join('|');
  if (C.ol && C.ol.key === key) return C.ol;
  const {W, H, lum} = pr, se = P.ow, n = W * H, g1 = gauss(lum, W, H, se), g2 = gauss(lum, W, H, se * 1.6), E = new Float32Array(n);
  for (let i = 0; i < n; i++) E[i] = g2[i] - g1[i];
  const Es = sampler(E, W, H), dir = dirSampler(F, 0), v = [0, 0], steps = Math.max(2, Math.round(se * 3)), s2 = 2 * (steps / 2) ** 2;
  const wk = Array.from({length: steps + 1}, (_, k) => Math.exp(-(k * k) / s2)), S = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let sum = E[y * W + x], ws = 1;
    for (const sg of [1, -1]) {
      let px = x + 0.5, py = y + 0.5;
      dir(px, py, v);
      let tx = v[0] * sg, ty = v[1] * sg;
      for (let k = 1; k <= steps; k++) {
        px += tx; py += ty;
        if (px < 0 || py < 0 || px >= W || py >= H) break;
        sum += Es(px, py) * wk[k]; ws += wk[k];
        dir(px, py, v);
        if (v[0] * tx + v[1] * ty < 0) { tx = -v[0]; ty = -v[1]; } else { tx = v[0]; ty = v[1]; }
      }
    }
    S[y * W + x] = sum / ws;
  }
  const thr = Math.max(0.012, quantile(S, 0.97) * (1.5 - P.ostr));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    S[i] = x === 0 || y === 0 || x === W - 1 || y === H - 1 ? -0.49 : clamp(S[i] / thr - 0.5, -0.49, 0.99);
  }
  const polys = [], minSize = 4 * se + 2;
  for (const [xs, ys] of contours(S, W, H)) {
    if (xs.length < 4) continue;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < xs.length; i++) { x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); y0 = Math.min(y0, ys[i]); y1 = Math.max(y1, ys[i]); }
    if (Math.max(x1 - x0, y1 - y0) < minSize) continue;
    const p = new Float32Array(xs.length * 2);
    for (let i = 0; i < xs.length; i++) { p[2 * i] = xs[i] + 0.5; p[2 * i + 1] = ys[i] + 0.5; }
    polys.push(p);
  }
  return C.ol = {key, polys};
}

/* ---------- stage 5: widths, ribbons, dots, hedcut marks ---------- */
function normals(X, Y, NX, NY) {
  const n = X.length;
  for (let i = 0; i < n; i++) {
    const a = i > 0 ? i - 1 : i, b = i < n - 1 ? i + 1 : i;
    const tx = X[b] - X[a], ty = Y[b] - Y[a], m = Math.hypot(tx, ty) || 1;
    NX[i] = -ty / m; NY[i] = tx / m;
  }
}
function ribbon(X, Y, NX, NY, Wd, i, j) {
  const m = j - i, p = new Float32Array(m * 4);
  for (let k = 0; k < m; k++) {
    const q = i + k, hw = Wd[q] / 2, r = 2 * (2 * m - 1 - k);
    p[2 * k] = X[q] + NX[q] * hw; p[2 * k + 1] = Y[q] + NY[q] * hw;
    p[r] = X[q] - NX[q] * hw; p[r + 1] = Y[q] - NY[q] * hw;
  }
  return p;
}
function capsule(x, y, tx, ty, w, l) {
  const r = w / 2, n = r < 1 ? 5 : r < 2.5 ? 8 : 12, nx = -ty, ny = tx, hx = tx * l / 2, hy = ty * l / 2, p = new Float32Array(4 * (n + 1));
  let q = 0;
  for (const [sg, a0] of [[1, -Math.PI / 2], [-1, Math.PI / 2]]) {
    for (let k = 0; k <= n; k++) {
      const a = a0 + Math.PI * k / n, c = Math.cos(a) * r, sn = Math.sin(a) * r;
      p[q++] = x + sg * hx + tx * c + nx * sn; p[q++] = y + sg * hy + ty * c + ny * sn;
    }
  }
  return p;
}
function widthFn(layer, s) {
  const cut = P.cut, hair = P.hair, wmax = Math.max(hair, s * P.maxw);
  if (layer === 1 && P.continuous) {
    // Keep a hairline even at zero darkness (clipped white). Only shadow hatching may drop out.
    return d => hair + (wmax - hair) * clamp(d, 0, 1);
  }
  if (layer === 1) return d => d <= cut ? 0 : hair + (wmax - hair) * Math.min(1, (d - cut) / (1 - cut));
  const ct = P.ct, w2 = s * P.maxw * 0.85;
  return d => d <= ct ? 0 : w2 * Math.pow(Math.min(1, (d - ct) / (1 - ct)), 0.8);
}
// A softened, scale-normalised luminance gradient distinguishes the main
// contours from flat passages without moving or splitting any stroke.
function contourStrength(pr) {
  const key = pr.key + '|' + P.spacing;
  if (C.strength?.key === key) return C.strength.at;
  const {W, H} = pr, radius = Math.max(1, P.spacing * .52);
  const light = gauss(pr.lum, W, H, radius), mag = new Float32Array(W*H);
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const dx = light[x < W-1 ? i+1 : i] - light[x ? i-1 : i];
    const dy = light[y < H-1 ? i+W : i] - light[y ? i-W : i];
    mag[i] = Math.sqrt(dx*dx + dy*dy);
  }
  const peak = Math.max(.08 / radius, quantile(mag, .965));
  for (let i = 0; i < mag.length; i++) mag[i] = Math.min(1, mag[i] / peak);
  const at = sampler(gauss(mag,W,H,radius*.7),W,H);
  C.strength = {key, at};
  return at;
}
function lineFactor(T, x, y, rhythm) {
  const edge = T.edge ? T.edge(x,y) : 0;
  return rhythm * (1 + P.edgeWeight * (edge * .95 - .16));
}
function build(lines, layer, s, T) {
  const polys = [], keep = [], wf = widthFn(layer, s), k = 2 * Math.PI / P.wlen, tl = s * 1.5;
  // The SVG grid is 0.1 px. Stay above its diagonal after local spacing correction,
  // but before intentional tapering at the ends of hand-cut strokes.
  const floor = layer === 1 && P.continuous ? 0.18 : 0;
  const wave = P.amp > 0 || P.tamp > 0;
  const period = P.weighted && ['clean','straight','concentric'].includes(P.mode) ? +P.cadence : 0;
  for (let index = 0; index < lines.length; index++) {
    const ln = lines[index];
    // Balance each accent by distributing the lost weight over the other lines.
    const rhythm = period ? 1 + P.accent * ((ln.rank ?? index) % period === 0 ? 1 : -1/(period-1)) : 1;
    const n = ln.x.length;
    let X = ln.x, Y = ln.y;
    const NX = new Float32Array(n), NY = new Float32Array(n), Wd = new Float32Array(n), D = new Float32Array(n);
    normals(X, Y, NX, NY);
    if (wave) {
      X = new Float32Array(n); Y = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const o = (P.amp + P.tamp * T.at(ln.x[i], ln.y[i])) * Math.sin(k * ln.u[i]);
        X[i] = ln.x[i] + NX[i] * o; Y[i] = ln.y[i] + NY[i] * o;
      }
      normals(X, Y, NX, NY);
    }
    for (let i = 0; i < n; i++) D[i] = T.at(X[i], Y[i]);
    if (P.smooth > 0) smooth1d(D, Math.round(P.smooth * s / ln.h));
    const taper = ln.taper && P.taper;
    for (let i = 0; i < n; i++) {
      let w = wf(D[i]);
      if (P.weighted && w > 0) {
        w = layer === 1 ? Math.min(.97*s, w * lineFactor(T,X[i],Y[i],rhythm)) : w * P.secondary;
      }
      if (ln.ws) w *= ln.ws[i];
      w = Math.max(floor, w);
      if (taper && w > 0) { const e = Math.min(i, n - 1 - i) * ln.h; if (e < tl) w *= Math.sin(Math.PI / 2 * e / tl); }
      Wd[i] = w;
    }
    for (let i = 0; i < n;) {
      while (i < n && Wd[i] <= 0.02) i++;
      let j = i;
      while (j < n && Wd[j] > 0.02) j++;
      if (j - i >= 2) polys.push(ribbon(X, Y, NX, NY, Wd, i, j));
      i = j;
    }
    keep.push({X, Y, NX, NY, Wd, h: ln.h});
  }
  return {polys, keep};
}
// hedcut: each grid point becomes a dot, then a dash, then a solid line as the tone darkens
function hedcutMarks(grid, T) {
  const L1 = [], L2 = [], minD = Math.max(0.5, P.hair * 2);
  for (let k = 0; k < grid.length; k += 6) {
    const x = grid[k], y = grid[k + 1], tx = grid[k + 2], ty = grid[k + 3], a = grid[k + 4], b = grid[k + 5], d = T.at(x, y);
    if (d <= P.cut) continue;
    const area = (d - P.cut) / (1 - P.cut);
    const A = (P.weighted ? Math.min(1,area * lineFactor(T,x,y,1)) : area) * a * b;
    const wmax = a * P.maxw, w1 = Math.min(wmax, 0.7 * Math.min(a, b));
    let w = 2 * Math.sqrt(A / Math.PI), l = 0;
    if (w > w1) {
      w = w1; l = (A - Math.PI * w1 * w1 / 4) / w1;
      if (l > b) { l = b; w = Math.min(wmax, Math.max(w1, A / b)); }
    }
    if (w < minD * 0.6) continue;
    L1.push(capsule(x, y, tx, ty, Math.max(w, minD), l));
    if (P.cross && d > P.ct) {
      const w2 = b * P.maxw * 0.7 * Math.pow((d - P.ct) / (1 - P.ct), 0.8);
      if (w2 > 0.3) L2.push(capsule(x, y, -ty, tx, w2 * (P.weighted ? P.secondary : 1), a));
    }
  }
  return {L1: {polys: L1, keep: []}, L2: {polys: L2, keep: []}};
}
function makeDots(pr, L1, L2, s, T) {
  if (!P.dots || P.mode === 'hedcut') return [];
  const {W, H} = pr, cs = s, gw = Math.ceil(W / cs) + 1, gh = Math.ceil(H / cs) + 1;
  const cell = (x, y) => clamp((y / cs) | 0, 0, gh - 1) * gw + clamp((x / cs) | 0, 0, gw - 1);
  const all = L1.keep.concat(L2.keep);
  let total = 0;
  for (const k of all) total += k.X.length;
  const head = new Int32Array(gw * gh).fill(-1), IX = new Float32Array(total), IY = new Float32Array(total), IR = new Float32Array(total), NXT = new Int32Array(total);
  let n = 0;
  for (const k of all) for (let i = 0; i < k.X.length; i++) {
    if (k.Wd[i] <= 0.02) continue;
    const c = cell(k.X[i], k.Y[i]);
    IX[n] = k.X[i]; IY[n] = k.Y[i]; IR[n] = k.Wd[i] / 2; NXT[n] = head[c]; head[c] = n; n++;
  }
  const clearance = (x, y) => {
    const cx = (x / cs) | 0, cy = (y / cs) | 0; let best = s;
    for (let gy = Math.max(0, cy - 1); gy <= Math.min(gh - 1, cy + 1); gy++)
      for (let gx = Math.max(0, cx - 1); gx <= Math.min(gw - 1, cx + 1); gx++)
        for (let p = head[gy * gw + gx]; p >= 0; p = NXT[p]) best = Math.min(best, Math.hypot(IX[p] - x, IY[p] - y) - IR[p]);
    return best;
  };
  const cand = [];
  for (const k of L1.keep) {
    const st = Math.max(1, Math.round(0.5 * s / k.h));
    for (let i = 0; i < k.X.length; i += st) for (const sg of [1, -1]) {
      const x = k.X[i] + k.NX[i] * sg * s * 0.5, y = k.Y[i] + k.NY[i] * sg * s * 0.5;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const t = (T.at(x, y) - P.dt) / (1 - P.dt);
      if (t <= 0) continue;
      const r = s * P.dsz * 0.5 * Math.sqrt(Math.min(1, t)), cl = clearance(x, y);
      if (r > 0.25 && cl >= r + 0.1 * s) cand.push([x, y, r, cl - r]);
    }
  }
  cand.sort((a, b) => b[3] - a[3]);
  const dh = new Int32Array(gw * gh).fill(-1), dn = new Int32Array(cand.length), dots = [];
  for (const c of cand) {
    const cx = (c[0] / cs) | 0, cy = (c[1] / cs) | 0; let ok = true;
    for (let gy = Math.max(0, cy - 1); ok && gy <= Math.min(gh - 1, cy + 1); gy++)
      for (let gx = Math.max(0, cx - 1); ok && gx <= Math.min(gw - 1, cx + 1); gx++)
        for (let p = dh[gy * gw + gx]; p >= 0; p = dn[p]) {
          const o = dots[p];
          if (Math.hypot(o[0] - c[0], o[1] - c[1]) < Math.max(0.6 * s, o[2] + c[2] + 0.2 * s)) { ok = false; break; }
        }
    if (!ok) continue;
    const ci = cell(c[0], c[1]);
    dn[dots.length] = dh[ci]; dh[ci] = dots.length; dots.push(c);
  }
  return dots;
}

/* ---------- frames: guilloché band, stamp perforation ---------- */
function rrect(x0, y0, x1, y1, r) {
  const w = x1 - x0 - 2 * r, h = y1 - y0 - 2 * r, q = Math.PI * r / 2, len = 2 * w + 2 * h + 4 * q;
  const arc = (cx, cy, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a), Math.cos(a), Math.sin(a)];
  return {len, at(t) {
    t = ((t % len) + len) % len;
    if (t < w) return [x0 + r + t, y0, 0, -1]; t -= w;
    if (t < q) return arc(x1 - r, y0 + r, -Math.PI / 2 + t / r); t -= q;
    if (t < h) return [x1, y0 + r + t, 1, 0]; t -= h;
    if (t < q) return arc(x1 - r, y1 - r, t / r); t -= q;
    if (t < w) return [x1 - r - t, y1, 0, 1]; t -= w;
    if (t < q) return arc(x0 + r, y1 - r, Math.PI / 2 + t / r); t -= q;
    if (t < h) return [x0, y1 - r - t, -1, 0]; t -= h;
    return arc(x0 + r, y0 + r, Math.PI + t / r);
  }};
}
function offsetLoop(rr, base, fn) {
  const n = Math.ceil(rr.len / 1.2), p = new Float32Array(2 * (n + 1));
  for (let i = 0; i <= n; i++) {
    const t = i / n * rr.len, [x, y, nx, ny] = rr.at(t), o = base + (fn ? fn(t) : 0);
    p[2 * i] = x + nx * o; p[2 * i + 1] = y + ny * o;
  }
  return p;
}
const rectLoop = (x0, y0, x1, y1) => Float32Array.from([x0, y0, x1, y0, x1, y1, x0, y1, x0, y0]);
function frameSpec(W, H) {
  const m = Math.min(W, H), lw = clamp(m * 0.0009, 0.45, 1.4);
  if (P.frame === 'bank') {
    const o = 0.025 * m, B = 0.08 * m, g = 0.022 * m, M = o + B + g, TW = W + 2 * M, TH = H + 2 * M;
    const cen = rrect(o + B / 2, o + B / 2, TW - o - B / 2, TH - o - B / 2, B * 0.9), strokes = [];
    for (const off of [B / 2, -B / 2, B / 2 + 0.008 * m, -B / 2 - 0.008 * m]) strokes.push(offsetLoop(cen, off));
    const K = 7, a = B * 0.4, N = Math.max(8, Math.round(cen.len / (B * 1.25)));
    for (let k = 0; k < K; k++) strokes.push(offsetLoop(cen, 0, t => a * Math.sin(2 * Math.PI * N * t / cen.len + 2 * Math.PI * k / K)));
    const r0 = M - g * 0.45;
    strokes.push(rectLoop(r0, r0, TW - r0, TH - r0));
    return {M, TW, TH, strokes, lw, holes: null};
  }
  if (P.frame === 'stamp') {
    const M = 0.09 * m, TW = W + 2 * M, TH = H + 2 * M, hr = clamp(0.016 * m, 3, 30), pitch = hr * 2.7, holes = [];
    const nx = Math.max(2, Math.round(TW / pitch)), ny = Math.max(2, Math.round(TH / pitch));
    for (let i = 0; i < nx; i++) { const x = (i + 0.5) * TW / nx; holes.push([x, 0, hr], [x, TH, hr]); }
    for (let j = 0; j < ny; j++) { const y = (j + 0.5) * TH / ny; holes.push([0, y, hr], [TW, y, hr]); }
    const g = 0.014 * m, i2 = hr + 0.022 * m;
    return {M, TW, TH, holes, lw: lw * 1.4, strokes: [rectLoop(M - g, M - g, TW - M + g, TH - M + g), rectLoop(i2, i2, TW - i2, TH - i2)]};
  }
  return {M: 0, TW: W, TH: H, strokes: [], lw, holes: null};
}

/* ---------- draw & export ---------- */
function tracePolys(ctx, polys) {
  for (const p of polys) {
    ctx.moveTo(p[0], p[1]);
    for (let k = 2; k < p.length; k += 2) ctx.lineTo(p[k], p[k + 1]);
    ctx.closePath();
  }
}
function fillPolys(ctx, polys) {
  for (let a = 0; a < polys.length; a += 400) { ctx.beginPath(); tracePolys(ctx, polys.slice(a, a + 400)); ctx.fill(); }
}
let last = null;
function render() {
  if (!src) return;
  const t0 = performance.now();
  readParams();
  const pr = prep(), s = P.spacing, g = geometry(pr);
  const T = {...tone(pr), edge: P.weighted && P.edgeWeight ? contourStrength(pr) : null};
  let L1, L2;
  if (g.grid) ({L1, L2} = hedcutMarks(g.grid, T));
  else { L1 = build(g.l1, 1, s, T); L2 = g.l2 ? build(g.l2, 2, s, T) : {polys: [], keep: []}; }
  const dots = makeDots(pr, L1, L2, s, T), outl = P.outline ? outlineMap(pr).polys : [], fr = frameSpec(pr.W, pr.H);
  const k = Math.min(2, 2400 / Math.max(fr.TW, fr.TH)), [ink, paper] = P.ink === 'custom' ? [P.custom0, P.custom1] : INKS[P.ink] || INKS.black;
  out.width = Math.round(fr.TW * k); out.height = Math.round(fr.TH * k);
  const ctx = out.getContext('2d');
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = paper; ctx.fillRect(0, 0, fr.TW, fr.TH);
  if (fr.holes) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    for (const [x, y, r] of fr.holes) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = ink; ctx.lineWidth = fr.lw; ctx.lineJoin = 'round';
  for (const p of fr.strokes) {
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(fr.M, fr.M);
  ctx.beginPath(); ctx.rect(0, 0, pr.W, pr.H); ctx.clip();
  ctx.fillStyle = ink;
  fillPolys(ctx, L1.polys); fillPolys(ctx, L2.polys);
  ctx.beginPath();
  for (const [x, y, r] of dots) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 2 * Math.PI); }
  ctx.fill();
  if (outl.length) { ctx.beginPath(); tracePolys(ctx, outl); ctx.fill('evenodd'); }
  ctx.restore();
  Object.assign(orig.style, {left: fr.M / fr.TW * 100 + '%', top: fr.M / fr.TH * 100 + '%', width: pr.W / fr.TW * 100 + '%', height: pr.H / fr.TH * 100 + '%'});
  last = {pr, L1, L2, dots, outl, ink, paper, fr};
  const parts = g.grid ? [`${(L1.polys.length + L2.polys.length).toLocaleString()} marks`] : [`${(g.l1.length + (g.l2 ? g.l2.length : 0)).toLocaleString()} lines`];
  if (dots.length) parts.push(`${dots.length.toLocaleString()} dots`);
  stat.textContent = `${pr.W}×${pr.H} · ${parts.join(' · ')} · ${Math.round(performance.now() - t0).toLocaleString()} ms`;
}
function plateSVG() {
  if (last.svg) return last.svg;
  const {pr, L1, L2, dots, outl, ink, paper, fr} = last, f = v => Math.round(v * 10) / 10, path = p => {
    const a = [];
    for (let k = 2; k < p.length; k += 2) a.push(f(p[k]), f(p[k + 1]));
    return `M${f(p[0])} ${f(p[1])}L${a.join(' ')}`;
  };
  const parts = L1.polys.concat(L2.polys).map(p => path(p) + 'Z');
  for (const [x, y, r] of dots) parts.push(`M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`);
  const TW = f(fr.TW), TH = f(fr.TH), M = f(fr.M);
  const bg = fr.holes
    ? `<mask id="perf"><rect width="${TW}" height="${TH}" fill="#fff"/><g fill="#000">${fr.holes.map(([x, y, r]) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`).join('')}</g></mask><rect width="${TW}" height="${TH}" fill="${paper}" mask="url(#perf)"/>`
    : `<rect width="${TW}" height="${TH}" fill="${paper}"/>`;
  const strokes = fr.strokes.length ? `<path fill="none" stroke="${ink}" stroke-width="${fr.lw.toFixed(2)}" stroke-linejoin="round" d="${fr.strokes.map(path).join('')}"/>` : '';
  const ol = outl.length ? `<path fill="${ink}" fill-rule="evenodd" d="${outl.map(p => path(p) + 'Z').join('')}"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TW} ${TH}" width="${Math.round(fr.TW)}" height="${Math.round(fr.TH)}">${bg}${strokes}<clipPath id="img"><rect x="${M}" y="${M}" width="${pr.W}" height="${pr.H}"/></clipPath><g clip-path="url(#img)"><g transform="translate(${M} ${M})"><path fill="${ink}" d="${parts.join('')}"/>${ol}</g></g></svg>`;
}

/* Extra processes share the resized RGB input, never the engraved canvas.
   This function also runs inside a worker. Keep it independent of the DOM. */
function printPlate({W, H, rgb, p, process}) {
  const clip = x => Math.min(1, Math.max(0, x));
  const colour = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const svg = (body, width = W, height = H) => ({
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="isolation:isolate">${body}</svg>`,
    width, height
  });
  const background = fill => `<rect width="100%" height="100%" fill="${fill}"/>`;
  const lum = i => (.2126 * rgb[i] + .7152 * rgb[i + 1] + .0722 * rgb[i + 2]) / 255;
  function halftone() {
    const pitch = p.pitch, limit = Math.hypot(W, H) / 2 + pitch;
    let body = background(p.processColour4);
    // Invert the area of a circle within a square cell, including overlapped dot edges.
    const radii = new Float64Array(1025);
    for (let i = 0; i <= 1024; i++) {
      let lo = 0, hi = Math.SQRT1_2;
      for (let j = 0; j < 13; j++) {
        const r = (lo + hi) / 2;
        const segment = r <= .5 ? 0 : r*r * Math.acos(.5/r) - .5 * Math.sqrt(r*r - .25);
        if (Math.PI*r*r - 4 * segment < i/1024) lo = r; else hi = r;
      }
      radii[i] = Math.round(hi * pitch * 100) / 100;
    }
    for (const [index, angle] of [15, 75, 0, 45].entries()) {
      const a = (angle + p.rotation) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
      const dots = [];
      for (let v = 0; v <= 2*limit; v += pitch) {
        for (let u = 0; u <= 2*limit; u += pitch) {
          const x = W/2 + (u-limit)*cos - (v-limit)*sin;
          const y = H/2 + (u-limit)*sin + (v-limit)*cos;
          if (x < -pitch || x > W+pitch || y < -pitch || y > H+pitch) continue;
          const sums = [0, 0, 0];
          for (let j = -1.5; j <= 1.5; j++) for (let i = -1.5; i <= 1.5; i++) {
            const X = Math.max(0, Math.min(W-1, Math.floor(x + (i*cos-j*sin)*pitch/4)));
            const Y = Math.max(0, Math.min(H-1, Math.floor(y + (j*cos+i*sin)*pitch/4)));
            for (let c = 0; c < 3; c++) sums[c] += rgb[(Y*W+X)*4+c];
          }
          const k = p.blackShare * (1 - Math.max(...sums)/4080);
          const t = index === 3 ? k : (1 - sums[index]/4080 - k) / Math.max(1e-6, 1-k);
          const radius = radii[Math.round(1024*clip(t + p.gain * 4*t*(1-t)))];
          if (radius < .08) continue;
          const left = +(x-radius).toFixed(2), cy = +y.toFixed(2);
          dots.push(`M${left} ${cy}a${radius} ${radius} 0 1 0 ${2*radius} 0a${radius} ${radius} 0 1 0 -${2*radius} 0z`);
        }
      }
      body += `<path id="${'CMYK'[index]}" fill="${p['processColour'+index]}" style="mix-blend-mode:multiply" d="${dots.join('')}"/>`;
    }
    return svg(body);
  }

  function dither() {
    const colours = {
      print: ['#141827','#005fa3','#00b8cc','#318947','#d42538','#ed5790','#ffdb32','#fffdf0'],
      risograph: ['#221947','#2055c9','#12a990','#ff5440','#ffc432','#fff9e9'],
      game: ['#0c352d','#346856','#88a858','#e0f5ad'],
      mono: ['#000000','#ffffff'],
      custom: [0,1,2,3].map(c => p['ditherColour'+c])
    }[p.palette];
    const inks = colours.map(colour), size = p.blockSize;
    const w = Math.ceil(W/size), h = Math.ceil(H/size), data = new Float32Array(w*h*3);
    const chosen = new Uint8Array(w*h);
    const ordered = p.diffusion === 'bayer';
    const kernel = p.diffusion === 'atkinson'
      ? [[1,0,2],[2,0,2],[-1,1,2],[0,1,2],[1,1,2],[0,2,2]]
      : [[1,0,7],[-1,1,3],[0,1,5],[1,1,1]];
    // Recursive 8x8 Bayer matrix.
    const matrix = Array.from({length:64}, (_, i) => {
      let x = i % 8, y = i >> 3, rank = 0;
      for (let b = 0; b < 3; b++, x >>= 1, y >>= 1) rank = 4*rank + [0,2,3,1][(x&1)+2*(y&1)];
      return (rank + .5) / 64 - .5;
    });
    for (let y = 0; y < h; y++) {
      const dir = y % 2 ? -1 : 1;
      for (let x = dir > 0 ? 0 : w-1; x >= 0 && x < w; x += dir) {
        const pos = (y*w+x)*3, sum = [0,0,0];
        let count = 0;
        for (let Y = y*size; Y < Math.min((y+1)*size,H); Y++) {
          for (let X = x*size; X < Math.min((x+1)*size,W); X++,count++) {
            for (let c = 0; c < 3; c++) sum[c] += rgb[(Y*W+X)*4+c];
          }
        }
        const perturb = ordered ? p.amount * 255 * matrix[(y%8)*8+x%8] : 0;
        for (let c = 0; c < 3; c++) data[pos+c] += sum[c]/count + perturb;
        let best = Infinity, which = 0;
        for (let i = 0; i < inks.length; i++) {
          const cost = 3*(data[pos]-inks[i][0])**2 + 5*(data[pos+1]-inks[i][1])**2 + 2*(data[pos+2]-inks[i][2])**2;
          if (cost < best) { best = cost; which = i; }
        }
        chosen[y*w+x] = which;
        if (!ordered) for (const [dx,dy,weight] of kernel) {
          const X = x + dx*dir, Y = y + dy;
          if (X < 0 || X >= w || Y >= h) continue;
          for (let c = 0; c < 3; c++) data[3*(Y*w+X)+c] += (data[pos+c]-inks[which][c]) * weight/16 * p.amount;
        }
      }
    }
    // Merge adjacent pixels of one ink into a single run.
    const runs = inks.map(() => []);
    for (let y = 0; y < h; y++) for (let x = 0; x < w;) {
      const start = x, which = chosen[y*w+x++];
      while (x < w && chosen[y*w+x] === which) x++;
      runs[which].push(`M${start*size} ${y*size}h${(x-start)*size}v${size}H${start*size}Z`);
    }
    return svg('<g shape-rendering="crispEdges">' + runs.map((d,i) =>
      `<path fill="${colours[i]}" d="${d.join('')}"/>`).join('') + '</g>');
  }

  function munker() {
    const {illusionColour0: a, illusionColour1: b, illusionColour2: target, stripe, unmask} = p;
    const vertical = p.axis === 'vertical';
    if (p.target === 'discs') {
      const width = Math.max(W,H), height = Math.round(width * .61), radius = width * .194;
      const discs = [0,1].map(i => `<circle cx="${width*(i ? .745 : .255)}" cy="${height/2}" r="${radius}" fill="${target}"/>`);
      if (unmask) return svg(background('#eeeeee') + discs.join(''), width, height);
      // In each half one family of bands crosses the target, the other goes behind it.
      let body = background(b);
      const bars = (offset, fill) => {
        const paths = [];
        for (let t = offset; t < (vertical ? width : height); t += stripe*2) {
          paths.push(vertical ? `M${t} 0h${stripe}v${height}h-${stripe}z` : `M0 ${t}h${width}v${stripe}H0z`);
        }
        return `<path fill="${fill}" d="${paths.join('')}"/>`;
      };
      const top = bars(0,a), bottom = bars(stripe,b);
      body += top + discs.join('');
      for (const [i, bands] of [top,bottom].entries()) {
        body += `<clipPath id="side${i}"><rect x="${i*width/2}" width="${width/2}" height="${height}"/></clipPath><g clip-path="url(#side${i})">${bands}</g>`;
      }
      return svg(body, width, height);
    }
    const pixels = new Uint8ClampedArray(8*W*H), inks = [a,b,target].map(colour);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const line = Math.floor((vertical ? x : y)/stripe) % 2;
      const v = lum(4*(y*W+x));
      for (let side = 0; side < 2; side++) {
        const k = 4*(y*2*W + side*W+x);
        for (let c = 0; c < 3; c++) pixels[k+c] = (!unmask && side === line)
          ? inks[side][c] : v * (inks[2][c] * .67 + 84);
        pixels[k+3] = 255;
      }
    }
    return {pixels, width: 2*W, height: H};
  }
  return {halftone,dither,munker}[process]();
}

/* Only the current job can publish a preview or a download. */
const processNames = {engrave:'Engrave', halftone:'Halftone', dither:'Dither', munker:'Munker–White'};
let process = 'engrave', version = 0, job = null, workerURL = '';
const plateKeys = new Set(inputs.filter(el => el.closest('#plates')).map(el => el.id));
function showColours() {
  // Cap each screen at 250 cells across to limit SVG parsing and rasterisation costs.
  const pitch = $('pitch');
  pitch.min = Math.max(4, Math.ceil(+$('res').value / 250));
  if (+pitch.value < +pitch.min) pitch.value = pitch.min;
  showOut(pitch);
  $('cmpBtn').hidden = process === 'munker' && $('target').value === 'discs';
  if ($('cmpBtn').hidden) {
    orig.hidden = true;
    $('cmpBtn').setAttribute('aria-pressed','false');
  }
  document.querySelectorAll('.colours input').forEach(e => {
    e.parentElement.querySelector('output').textContent = e.value;
  });
  $('ditherSwatches').hidden = $('palette').value !== 'custom';
}
function selectProcess() {
  const hash = location.hash.slice(1);
  process = Object.hasOwn(processNames,hash) ? hash : 'engrave';
  document.querySelectorAll('#processes a').forEach(a => {
    if (a.hash === '#' + process) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  $('plates').hidden = process === 'engrave';
  $('engraveControls').hidden = process !== 'engrave';
  document.querySelectorAll('[data-plate]').forEach(el => { el.hidden = el.dataset.plate !== process; });
  $('panel').scrollTop = 0;
  orig.hidden = true;
  $('cmpBtn').setAttribute('aria-pressed','false');
  showColours();
  schedule(0);
}
function exportState(ready) {
  const vector = !(process === 'munker' && $('target').value === 'photo');
  for (const key of ['svgBtn','copyBtn']) $(key).hidden = !vector;
  for (const key of ['svgBtn','copyBtn','pngBtn','copyImgBtn']) $(key).disabled = !ready;
  $('formatHint').hidden = vector;
  $('formatHint').textContent = vector ? '' : 'This continuous-tone print is available as a PNG.';
  if (!ready) $('svgBox').hidden = true;
}
function runPlate(data) {
  if (!window.Worker) return Promise.resolve(printPlate(data));
  if (!workerURL) {
    const code = printPlate.toString() + '\nself.onmessage = ({data}) => { const result = printPlate(data); self.postMessage(result, result.pixels ? [result.pixels.buffer] : []); };';
    workerURL = URL.createObjectURL(new Blob([code], {type:'text/javascript'}));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(workerURL);
    function finish() { worker.terminate(); if (job === cancel) job = null; }
    function cancel() { finish(); resolve(null); }
    job = cancel;
    worker.onmessage = e => { finish(); resolve(e.data); };
    worker.onerror = e => { finish(); reject(new Error(e.message || 'Print failed')); };
    worker.postMessage(data);
  });
}
async function renderPlate(id) {
  const t0 = performance.now(), pr = prep();
  const result = await runPlate({process, p:{...P}, W:pr.W, H:pr.H, rgb:pr.rgb});
  if (id !== version || !result) return;
  const {width, height, svg, pixels} = result;
  if (svg) {
    const img = new Image(), url = URL.createObjectURL(new Blob([svg], {type:'image/svg+xml'}));
    try {
      img.src = url;
      await img.decode();
      if (id !== version) return;
      const k = Math.min(2, 2400/Math.max(width,height));
      out.width = Math.round(width*k); out.height = Math.round(height*k);
      out.getContext('2d').drawImage(img, 0, 0, out.width, out.height);
    } finally { URL.revokeObjectURL(url); }
  } else {
    out.width = width; out.height = height;
    out.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
  }
  Object.assign(orig.style,{left:'0',top:'0',width:'100%',height:'100%',objectFit:'contain',background:'var(--bg)'});
  last = {svg, width, height};
  stat.textContent = `${out.width}×${out.height} PNG · ${processNames[process]} · ${Math.round(performance.now()-t0)} ms`;
}

/* ---------- scheduling ---------- */
let timer = 0;
function schedule(delay) {
  const id = ++version;
  clearTimeout(timer);
  if (job) job();
  exportState(false);
  if (!src) return;
  busy.textContent = process === 'engrave' ? 'Engraving…' : 'Printing…';
  busy.hidden = false;
  timer = setTimeout(() => requestAnimationFrame(() => setTimeout(async () => {
    if (id !== version) return;
    try {
      readParams();
      if (process === 'engrave') render();
      else await renderPlate(id);
      if (id === version) { drawType(); exportState(!loading); }
    } catch (e) {
      if (id === version) { stat.textContent = 'Error: ' + e.message; console.error(e); }
    } finally { if (id === version) busy.hidden = true; }
  }, 0)), delay);
}
function saveParams() { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} }

/* ---------- getting images in: open, drop, paste ---------- */
let sourceRequest = 0, loading = false;
function readImage(url, name, sample, revoke = false) {
  const request = ++sourceRequest, img = new Image();
  loading = true; exportState(false);
  stat.textContent = 'Loading image…';
  if (!revoke) img.crossOrigin = 'anonymous';
  function finish(ok) {
    if (revoke) URL.revokeObjectURL(url);
    if (request !== sourceRequest) return;
    loading = false;
    try {
      if (ok && fromImage(img, name, sample)) return;
    } catch (e) { console.error(e); }
    toast("Couldn't open the image. Try dropping a local file.");
    stat.textContent = 'Image unavailable';
    if (src) schedule(0);
  }
  img.onload = () => finish(true);
  img.onerror = () => finish(false);
  img.src = url;
}
function setSource(c, name, sample) {
  if (process === 'munker' && (src || !sample)) {
    $('target').value = 'photo';
    showColours(); readParams(); saveParams();
  }
  src = c; srcId++;
  $('src').textContent = name;
  document.querySelectorAll('#samples button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === sample)));
  schedule(0);
}
function fromImage(img, name, sample) {
  const sc = Math.min(1, 2400 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
  const cx = c.getContext('2d');
  cx.drawImage(img, 0, 0, c.width, c.height);
  try { cx.getImageData(0, 0, 1, 1); }
  catch (e) { toast("That site doesn't allow its images to be reused. Save the image to your computer, then drop the file."); return; }
  setSource(c, name, sample);
  return true;
}
function loadFile(file) {
  if (!file || !/^image\//.test(file.type)) { toast('Only image files can be opened.'); return; }
  readImage(URL.createObjectURL(file), file.name || 'Pasted image', null, true);
}
function loadURL(url) {
  if (!/^(https?:\/\/|data:image\/|blob:)/i.test(url)) return false;
  let name = url.startsWith('data:') ? 'Pasted image' : 'Image from the web';
  if (/^https?:/i.test(url)) {
    try { name = decodeURIComponent(new URL(url).pathname.split('/').pop()) || name; } catch (e) {}
  }
  readImage(url, name);
  return true;
}
// files first, then image items, then a dragged or pasted image link
function takeImage(dt) {
  if (!dt) return false;
  const files = [...(dt.files || [])], file = files.find(f => /^image\//.test(f.type));
  if (file) { loadFile(file); return true; }
  const item = [...(dt.items || [])].find(i => i.kind === 'file' && /^image\//.test(i.type));
  if (item) { loadFile(item.getAsFile()); return true; }
  if (files.length) { toast('Only image files can be opened.'); return true; }
  const uri = (dt.getData('text/uri-list') || '').split(/\r?\n/).map(s => s.trim()).find(s => s && s[0] !== '#');
  if (uri && loadURL(uri)) return true;
  const m = (dt.getData('text/html') || '').match(/<img[^>]+src=["']([^"']+)["']/i);
  if (m && loadURL(m[1].replace(/&amp;/g, '&'))) return true;
  const text = (dt.getData('text/plain') || '').trim();
  return /^https?:\/\/\S+$/i.test(text) && /\.(png|jpe?g|gif|webp|bmp|svg)(\?|#|$)/i.test(text) ? loadURL(text) : false;
}
const dropEl = $('drop');
let dragDepth = 0;
const dragsImage = e => { const t = e.dataTransfer && [...e.dataTransfer.types]; return !!t && (t.includes('Files') || t.includes('text/uri-list') || t.includes('text/html')); };
window.addEventListener('dragenter', e => { if (!dragsImage(e)) return; e.preventDefault(); dragDepth++; dropEl.hidden = false; });
window.addEventListener('dragover', e => { if (!dragsImage(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
window.addEventListener('dragleave', e => { if (!dragsImage(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) dropEl.hidden = true; });
window.addEventListener('drop', e => {
  if (!dragsImage(e)) return;
  e.preventDefault(); dragDepth = 0; dropEl.hidden = true;
  if (!takeImage(e.dataTransfer)) toast("That doesn't look like an image.");
});
window.addEventListener('paste', e => {
  if (e.target.closest && e.target.closest('textarea, input[type=text], input[type=search], [contenteditable]')) return;
  if (takeImage(e.clipboardData)) e.preventDefault();
});
$('pasteBtn').addEventListener('click', async () => {
  try {
    if (!navigator.clipboard || !navigator.clipboard.read) throw new Error('no clipboard');
    for (const it of await navigator.clipboard.read()) {
      const t = it.types.find(x => x.startsWith('image/'));
      if (t) { loadFile(new File([await it.getType(t)], 'Pasted image', {type: t})); return; }
    }
    toast("There's no image on the clipboard.");
  } catch (e) { toast('Clipboard access was blocked. Press Ctrl+V (⌘V on a Mac) to paste instead.'); }
});
$('openBtn').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', e => { loadFile(e.target.files[0]); e.target.value = ''; });
function loadSample(id) {
  const s = SAMPLES[id];
  if (!s) return;
  readImage(s.src, 'Sample · ' + s.name, id);
}
$('samples').addEventListener('click', ev => { const b = ev.target.closest('button[data-s]'); if (b) loadSample(b.dataset.s); });

/* ---------- controls ---------- */
function applyPreset(name) {
  const p = PRESETS[name] || {};
  for (const e of inputs) {
    if (e.closest('#hierarchy') || (e.id === 'ink' && e.value === 'custom') || e.id === 'continuous' || e.id === 'res' || plateKeys.has(e.id) || e.type === 'color') continue;
    setVal(e, e.id === 'style' ? name : e.id in p ? p[e.id] : e.id in BASE ? BASE[e.id] : DEF[e.id]);
    if (e.type === 'range') showOut(e);
  }
  syncInk(); syncVis(); syncButtons(); readParams(); saveParams(); schedule(0);
}
const HEAVY = new Set(['mode', 'spacing', 'fmethod', 'fsmooth', 'ffall', 'foff', 'bend', 'relief', 'angle', 'res', 'cross', 'cang', 'ow', 'ostr']);
for (const e of inputs) {
  DEF[e.id] = val(e);
  if (e.type === 'range') showOut(e);
  e.addEventListener('input', () => {
    if (e.type === 'range') showOut(e);
    if (e.id === 'custom0' || e.id === 'custom1') { $('ink').value = 'custom'; syncButtons(); }
    syncVis(); showColours(); readParams(); saveParams();
    schedule(HEAVY.has(e.id) ? 350 : 120);
  });
}
document.querySelectorAll('#inks button').forEach(b => { b.querySelector('i').style.background = INKS[b.dataset.ink][0]; });
$('inks').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-ink]');
  if (!b) return;
  $('ink').value = b.dataset.ink; syncInk();
  syncButtons(); readParams(); saveParams(); schedule(0);
});
$('styles').addEventListener('click', ev => { const b = ev.target.closest('button[data-p]'); if (b) applyPreset(b.dataset.p); });
$('cmpBtn').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', String(on));
  orig.hidden = !on;
});
function syncInk() {
  const pair = INKS[$('ink').value];
  if (Array.isArray(pair)) [$('custom0').value, $('custom1').value] = pair;
  showColours();
}
$('resetPlate').addEventListener('click', () => {
  for (const e of inputs) {
    if (e.closest('[data-plate]')?.dataset.plate !== process) continue;
    setVal(e, DEF[e.id]);
    if (e.type === 'range') showOut(e);
  }
  showColours(); readParams(); saveParams(); schedule(0);
});
window.addEventListener('hashchange', selectProcess);
function setAdv(open) {
  $('advBtn').setAttribute('aria-expanded', String(open));
  $('adv').hidden = !open;
  try { localStorage.setItem(ADV, open ? '1' : '0'); } catch (e) {}
}
$('advBtn').addEventListener('click', () => setAdv($('adv').hidden));

/* Editable type is separate from the plate, so dragging never runs the renderer.
   Keep the words in memory only. SVG, PNG and the preview share one text tree. */
const lettering = $('lettering'), textLayers = [];
const typeFaces = {
  serif: 'Georgia, "Times New Roman", "Noto Serif CJK KR", serif',
  sans: 'Arial, Helvetica, "Noto Sans CJK KR", sans-serif',
  mono: 'Consolas, "Courier New", monospace'
};
const typeKeys = ['Content','Face','Align','Bold','Italic','Size','Angle','X','Y','Ink','Halo','Stroke'];
let selected = -1, drag = null;

function drawType() {
  const w = out.width, h = out.height;
  lettering.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
  lettering.replaceChildren();
  $('svgBox').hidden = true;
  for (const [index, t] of textLayers.entries()) {
    if (!t.Content.trim()) continue;
    const size = t.Size * Math.min(w,h);
    const group = document.createElementNS(lettering.namespaceURI, 'g');
    const attrs = {
      'data-layer': index, transform: 'translate(' + (w*t.X) + ' ' + (h*t.Y) + ') rotate(' + t.Angle + ')',
      'text-anchor': t.Align, 'font-family': typeFaces[t.Face], 'font-size': size,
      'font-weight': t.Bold ? '700' : '400', 'font-style': t.Italic ? 'italic' : 'normal',
      fill: t.Ink, stroke: t.Stroke ? t.Halo : 'none', 'stroke-width': size*t.Stroke,
      'paint-order':'stroke fill', 'stroke-linejoin':'round'
    };
    for (const [key, value] of Object.entries(attrs)) group.setAttribute(key,value);
    const rows = t.Content.split('\n');
    rows.forEach((str,i) => {
      const node = document.createElementNS(lettering.namespaceURI,'text');
      node.setAttribute('y', size*((i-(rows.length-1)*.5)*1.18 + .34));
      node.setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
      node.textContent = str.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
      group.append(node);
    });
    lettering.append(group);
  }
}
function layerName(t,i) {
  return (i+1) + ' · ' + (t.Content.trim().replace(/\s+/g, ' ').slice(0,26) || 'Text');
}
function typeReadout(el) {
  if (el.type === 'range') {
    const unit = el.dataset.u;
    el.parentElement.querySelector('output').textContent = +(el.value*(unit === '%' ? 100 : 1)).toFixed(1) + unit;
  }
  if (el.type === 'color') el.parentElement.querySelector('output').textContent = el.value;
}
function selectType(i) {
  selected = i;
  const list = $('typeLayer');
  list.replaceChildren(...textLayers.map((t,k) => new Option(layerName(t,k), k)));
  list.hidden = $('typeFields').hidden = i < 0;
  if (i < 0) return;
  list.value = i;
  for (const key of typeKeys) {
    const el = $('type' + key);
    setVal(el, textLayers[i][key]);
    typeReadout(el);
  }
}
function addType(t) {
  textLayers.push(t);
  selectType(textLayers.length-1);
  orig.hidden = true;
  $('cmpBtn').setAttribute('aria-pressed','false');
  drawType();
  $('typeContent').focus();
  $('typeContent').select();
}
$('addType').addEventListener('click', () => addType({
  Content:'Your text', Face:'serif', Align:'middle', Bold:true, Italic:false, Size:.08,
  Angle:0, X:.5, Y:.78 - (textLayers.length%5)*.12, Stroke:.12,
  Ink:process === 'engrave' ? $('custom0').value : '#121212',
  Halo:process === 'engrave' ? $('custom1').value : '#ffffff'
}));
$('duplicateType').addEventListener('click', () => {
  const t = textLayers[selected];
  addType({...t, Y:t.Y > .8 ? t.Y-.1 : t.Y+.1});
});
$('removeType').addEventListener('click', () => {
  textLayers.splice(selected,1);
  selectType(Math.min(selected,textLayers.length-1));
  drawType();
});
$('typeLayer').addEventListener('change', e => selectType(+e.target.value));
for (const key of typeKeys) {
  $('type'+key).addEventListener('input', e => {
    const t = textLayers[selected];
    t[key] = val(e.target);
    typeReadout(e.target);
    if (key === 'Content') $('typeLayer').options[selected].text = layerName(t,selected);
    drawType();
  });
}
lettering.addEventListener('pointerdown', e => {
  const target = e.target.closest('[data-layer]');
  if (!target || e.button !== 0 || drag) return;
  e.preventDefault();
  selectType(+target.dataset.layer);
  const t = textLayers[selected];
  drag = {id:e.pointerId, x:e.clientX, y:e.clientY, X:t.X, Y:t.Y};
  lettering.setPointerCapture(e.pointerId);
  lettering.classList.add('moving');
});
lettering.addEventListener('pointermove', e => {
  if (drag?.id !== e.pointerId) return;
  const r = lettering.getBoundingClientRect();
  const t = textLayers[selected];
  t.X = clamp(drag.X+(e.clientX-drag.x)/r.width,0,1);
  t.Y = clamp(drag.Y+(e.clientY-drag.y)/r.height,0,1);
  for (const key of ['X','Y']) {
    const el = $('type'+key);
    el.value = t[key];
    typeReadout(el);
  }
  drawType();
});
lettering.addEventListener('lostpointercapture', () => {
  drag = null;
  lettering.classList.remove('moving');
});

function svgText() {
  const svg = plateSVG();
  if (!lettering.childElementCount) return svg;
  const w = last.fr?.TW ?? last.width, h = last.fr?.TH ?? last.height;
  const serializer = new XMLSerializer();
  const labels = Array.from(lettering.children, child => serializer.serializeToString(child)).join('');
  const group = '<g id="lettering" transform="scale(' + w/out.width + ' ' + h/out.height + ')">' + labels + '</g>';
  return svg.slice(0,-6) + group + '</svg>';
}
async function pngBlob() {
  let surface = out;
  if (lettering.childElementCount) {
    surface = document.createElement('canvas');
    surface.width = out.width; surface.height = out.height;
    const ctx = surface.getContext('2d');
    ctx.drawImage(out,0,0);
    const layer = lettering.cloneNode(true);
    layer.setAttribute('width',surface.width);
    layer.setAttribute('height',surface.height);
    const xml = new XMLSerializer().serializeToString(layer);
    const img = new Image(), url = URL.createObjectURL(new Blob([xml],{type:'image/svg+xml'}));
    try {
      img.src = url;
      await img.decode();
      ctx.drawImage(img,0,0);
    } finally { URL.revokeObjectURL(url); }
  }
  return new Promise((resolve,reject) => surface.toBlob(b => b ? resolve(b) : reject(new Error('PNG encoding failed')), 'image/png'));
}

/* ---------- export ---------- */
function saveFile(name, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], {type})), a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('Downloading ' + name + '.');
}
$('pngBtn').addEventListener('click', () => { if (!last) return;
  const name = process === 'engrave' ? 'engraving.png' : process + '.png';
  pngBlob().then(b => saveFile(name, b, 'image/png')).catch(() => toast("Couldn't make the PNG.")); });
$('svgBtn').addEventListener('click', () => { if (last) saveFile(process === 'engrave' ? 'engraving.svg' : process + '.svg', svgText(), 'image/svg+xml'); });
$('copyImgBtn').addEventListener('click', async () => {
  try {
    if (!window.ClipboardItem || !navigator.clipboard || !navigator.clipboard.write) throw new Error('no clipboard');
    await navigator.clipboard.write([new ClipboardItem({'image/png': pngBlob()})]);
    toast('Image copied. Paste it anywhere.');
  } catch (e) { toast('This browser blocked copying the image. Use Download PNG instead.'); }
});
$('copyBtn').addEventListener('click', async () => {
  if (!last) return;
  const text = svgText(), box = $('svgBox');
  try { await navigator.clipboard.writeText(text); box.hidden = true; toast('SVG code copied. Save it as an .svg file.'); }
  catch (e) {
    box.value = text; box.hidden = false; box.focus(); box.select();
    toast('Automatic copying is blocked here. Select the code below and press Ctrl+C (⌘C).');
  }
});

/* ---------- theme: light by default, the same switch and key as parkuslabs.com ---------- */
function applyTheme(dark) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('themeBtn').setAttribute('aria-pressed', String(dark));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
}
applyTheme(document.documentElement.dataset.theme === 'dark');
$('themeBtn').addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  applyTheme(dark);
  try { localStorage.setItem('parkus-theme', dark ? 'dark' : 'light'); } catch (e) {}
});

/* ---------- start ---------- */
let saved = null, advOpen = false;
try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); advOpen = localStorage.getItem(ADV) === '1'; } catch (e) {}
setAdv(advOpen);
if (saved && typeof saved === 'object' && 'outline' in saved) {
  for (const e of inputs) if (e.id in saved) setVal(e, saved[e.id]);
  inputs.forEach(e => { if (e.type === 'range') showOut(e); });
  syncVis(); syncButtons(); readParams(); schedule(0);
} else applyPreset(saved && PRESETS[saved.style] ? saved.style : 'bank');
syncInk(); selectProcess(); loadSample(START);
}
