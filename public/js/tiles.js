/* tiles.js — scroll-driven tile field painted on each panel's <canvas>.
 *
 * Each panel tiles itself with the grid that matches its shape, aligned so the shape's edges ARE grid lines:
 *   Projects   → triangular lattice   (the triangle's three sides lie on lattice lines)
 *   Essays     → polar grid           (rings × sectors around the circle's centre; the circle is a ring boundary)
 *   Miscellany → square grid          (the square's four sides lie on grid lines)
 * Cell size never changes. The field reveals cell by cell, then each cell flips from a softened noise colour to its
 * target colour at its own random moment, so the shape emerges at the resolution it started with.
 *
 * Rendering: a per-pixel map says which cell each pixel belongs to (computed analytically, once per size).
 * Each frame only recolours the cells and copies colours through that map — cheap for any cell shape.
 * Frames during the animation use a 1× map; the finished image is rendered once at full device resolution.
 */
(function () {
  'use strict';

  var CONFIG = {
    size: { tri: 7, polar: 5, square: 4 },       // cell size in CSS px: triangle side, ring width, square side
    targetShare: 0.28,                            // share of cells that already carry the target colour
    noiseScaleWeights: [0.45, 0.30, 0.17, 0.08], // noise clusters at 1×, 2×, 4×, 8× the cell size
    soften: { noise: 0.40, shape: 0.12 },        // how far each colour is mixed toward the panel colour
    // timeline, in scroll progress 0..1
    gridIn: [0.04, 0.12],
    reveal: [0.12, 0.34],
    converge: [0.40, 0.80],
    lineX: 0.82,        // shared vertical line, as a fraction of panel width (panels are stacked and equal, so it runs through all three)
    shapeX: 0.62,       // shape centre, as a fraction of panel width (title sits on the left)
    narrow: { aspect: 2.6, shapeX: 0.68, lineX: 0.88 },   // panels narrower than 2.6:1 (tablet portrait, phones)
    seeds: { p: 13, e: 7, m: 29 }
  };

  var PAL = ['#fbfbfc', '#141416', '#0000FF', '#088F8F', '#0a0a0a', '#4d4dff', '#a3a4ff', '#5fbcbc', '#c7c7cc', '#6e6e73', '#f4f4f5', '#a1a1a6'];
  var NOISE = [0, 1, 2, 3, 5, 6, 7, 8, 9];
  // p = Projects (coal, teal triangle) · e = Essays (paper, blue circle) · m = Miscellany (steel, white square)
  var PANELS = {
    p: { bg: 1, line: 10, shape: 3, kind: 'triangle', grid: [255, 255, 255, 14] },
    e: { bg: 0, line: 4, shape: 2, kind: 'circle', grid: [0, 0, 0, 14] },
    m: { bg: 11, line: 4, shape: 0, kind: 'square', grid: [0, 0, 0, 14] }
  };

  function sm(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function hash(a, b, c) {   // deterministic 0..1 from three integers
    var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function rgb(hx) { return [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)]; }
  var LE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  function pack(r, g, b, a) { return LE ? ((a << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | a) >>> 0; }
  function mix32(a, b, t) {
    var A = rgb(a), B = rgb(b);
    return pack(Math.round(A[0] + (B[0] - A[0]) * t), Math.round(A[1] + (B[1] - A[1]) * t), Math.round(A[2] + (B[2] - A[2]) * t), 255);
  }

  /* ---------- shape geometry (same placement as before) ---------- */
  function geometry(k, W, H) {
    var P = PANELS[k], mn = Math.min(W, H), N = W / H < CONFIG.narrow.aspect ? CONFIG.narrow : CONFIG;
    var g = { lx: N.lineX * W, cx: N.shapeX * W, cy: 0.5 * H };
    var room = g.lx - g.cx - 12;
    if (P.kind === 'circle') g.r = Math.min(0.32 * mn, room);
    else if (P.kind === 'square') g.h = Math.min(0.28 * mn, room);
    else {
      g.cy = 0.56 * H; var s = Math.min(0.80 * mn, 2 * room), th = s * 0.866;
      g.A = [g.cx, g.cy - 2 * th / 3]; g.B = [g.cx - s / 2, g.cy + th / 3]; g.D = [g.cx + s / 2, g.cy + th / 3];
    }
    return g;
  }
  function sg(px, py, p2, p3) { return (px - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (py - p3[1]); }
  function inTri(g, x, y) {
    var d1 = sg(x, y, g.A, g.B), d2 = sg(x, y, g.B, g.D), d3 = sg(x, y, g.D, g.A);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
  }
  function target(P, g, x, y) {          // the vertical line is not part of the cell grid: see drawLine()
    if (P.kind === 'circle') { var dx = x - g.cx, dy = y - g.cy; return dx * dx + dy * dy < g.r * g.r ? P.shape : P.bg; }
    if (P.kind === 'square') return Math.abs(x - g.cx) < g.h && Math.abs(y - g.cy) < g.h ? P.shape : P.bg;
    return inTri(g, x, y) ? P.shape : P.bg;
  }

  /* ---------- lattices: key(x, y) → integer cell key; cen(key) → cell centre ---------- */
  function lattice(P, g) {
    var TAU = Math.PI * 2;
    if (P.kind === 'triangle') {                      // apex on a lattice vertex, side = whole number of cells
      var S = g.D[0] - g.B[0], n = Math.max(2, Math.round(S / CONFIG.size.tri)), s = S / n, h = s * Math.sqrt(3) / 2, ax = g.A[0], ay = g.A[1];
      return {
        size: s,
        key: function (x, y) {
          var t = (y - ay) / h, j = Math.floor(t), v = t - j, u = (x - ax) / s + j / 2, i = Math.round(u);
          var c = Math.abs(u - i) <= v / 2 ? 2 * i : 2 * Math.floor(u) + 1;    // upward : downward triangle
          return (j + 4096) * 65536 + (c + 32768);
        },
        cen: function (k) {
          var j = Math.floor(k / 65536) - 4096, c = (k % 65536) - 32768;
          return c % 2 === 0 ? [ax + (c / 2 - j / 2) * s, ay + (j + 2 / 3) * h] : [ax + ((c - 1) / 2 + 0.5 - j / 2) * s, ay + (j + 1 / 3) * h];
        }
      };
    }
    if (P.kind === 'circle') {                        // centred on the circle, radius = whole number of rings
      var dr = g.r / Math.max(1, Math.round(g.r / CONFIG.size.polar)), cx = g.cx, cy = g.cy, cell = CONFIG.size.polar;
      var nk = function (k) { return Math.max(3, Math.round(TAU * (k + 0.5) * dr / cell)); };
      return {
        size: dr,
        key: function (x, y) {
          var dx = x - cx, dy = y - cy, k = Math.floor(Math.sqrt(dx * dx + dy * dy) / dr), n = nk(k), th = Math.atan2(dy, dx);
          if (th < 0) th += TAU;
          var m = Math.floor(th / TAU * n + k * 0.618) % n;                    // stagger seams ring to ring
          return k * 65536 + m;
        },
        cen: function (key) {
          var k = Math.floor(key / 65536), m = key % 65536, n = nk(k), r = (k + 0.5) * dr, t = (m + 0.5 - k * 0.618) / n * TAU;
          return [cx + r * Math.cos(t), cy + r * Math.sin(t)];
        }
      };
    }
    // square: side = whole number of cells, grid origin on the square's corner
    var q = CONFIG.size.square, side = Math.max(q, Math.round(2 * g.h / q) * q);
    g.h = side / 2;
    var ox = ((g.cx - g.h) % q + q) % q, oy = ((g.cy - g.h) % q + q) % q;
    return {
      size: q,
      key: function (x, y) { return (Math.floor((y - oy) / q) + 2) * 65536 + (Math.floor((x - ox) / q) + 2); },
      cen: function (k) { return [ox + ((k % 65536) - 2 + 0.5) * q, oy + (Math.floor(k / 65536) - 2 + 0.5) * q]; }
    };
  }

  /* ---------- per-panel field ---------- */
  function build(k, W, H, dpr) {
    var P = PANELS[k], g = geometry(k, W, H), L = lattice(P, g), seed = CONFIG.seeds[k];
    var bg = PAL[P.bg];
    var F = {
      W: W, H: H, dpr: dpr, P: P, g: g, L: L, seed: seed, kind: P.kind,
      index: new Map(), T: [], Fc: [], rv: [], cv: [], col: new Uint32Array(0),
      noiseCol: PAL.map(function (c) { return mix32(c, bg, CONFIG.soften.noise); }),
      shapeCol: PAL.map(function (c) { return mix32(c, bg, CONFIG.soften.shape); }),
      gridCol: pack(P.grid[0], P.grid[1], P.grid[2], P.grid[3])
    };
    var lc = rgb(PAL[P.line]), bc = rgb(bg), t = CONFIG.soften.shape;
    F.lineCss = 'rgb(' + [0, 1, 2].map(function (i) { return Math.round(lc[i] + (bc[i] - lc[i]) * t); }).join(',') + ')';
    var w = CONFIG.noiseScaleWeights, acc = 0; F.cum = w.map(function (x) { return (acc += x); }); F.acc = acc;
    F.lo = buildMap(F, 1);
    return F;
  }
  function addCell(F, key) {
    var c = F.L.cen(key), x = c[0], y = c[1], id = F.T.length, s = F.L.size;
    var kx = Math.floor(key / 65536), ky = key % 65536;
    var t = target(F.P, F.g, x, y), col;
    if (hash(kx, ky, F.seed) < CONFIG.targetShare) col = t;
    else {                                                     // clustered noise: same colour across a 2^n block
      var u = hash(ky, kx, F.seed + 1) * F.acc, n = 0; while (n < F.cum.length - 1 && u > F.cum[n]) n++;
      var B = s * (1 << n);
      col = NOISE[Math.floor(hash(Math.floor(x / B), Math.floor(y / B), F.seed * 31 + n) * NOISE.length)];
    }
    F.T.push(t); F.Fc.push(col); F.rv.push(hash(kx, ky, F.seed + 2)); F.cv.push(hash(kx, ky, F.seed + 3));
    F.index.set(key, id);
    return id;
  }
  function buildMap(F, sc) {
    var w = Math.max(1, Math.round(F.W * sc)), h = Math.max(1, Math.round(F.H * sc)), idx = new Int32Array(w * h), L = F.L, index = F.index;
    for (var py = 0; py < h; py++) {
      var y = (py + 0.5) / sc;
      for (var px = 0; px < w; px++) {
        var key = L.key((px + 0.5) / sc, y), id = index.get(key);
        if (id === undefined) id = addCell(F, key);
        idx[py * w + px] = id;
      }
    }
    // grid overlay: pixels where the cell changes to the right or below
    var gc = document.createElement('canvas'); gc.width = w; gc.height = h;
    var gctx = gc.getContext('2d'), gimg = gctx.createImageData(w, h), gb = new Uint32Array(gimg.data.buffer);
    for (var p = 0; p < w * h; p++) {
      var x0 = p % w;
      if ((x0 < w - 1 && idx[p] !== idx[p + 1]) || (p + w < w * h && idx[p] !== idx[p + w])) gb[p] = F.gridCol;
    }
    gctx.putImageData(gimg, 0, 0);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(w, h);
    return { w: w, h: h, idx: idx, grid: gc, canvas: cv, ctx: ctx, img: img, buf: new Uint32Array(img.data.buffer), last: '' };
  }
  function render(F, M, f, q) {
    var key = f.toFixed(4) + '/' + q.toFixed(4); if (key === M.last) return; M.last = key;
    var N = F.T.length; if (F.col.length < N) F.col = new Uint32Array(N);
    var col = F.col, rv = F.rv, cv = F.cv, T = F.T, Fc = F.Fc, sc = F.shapeCol, nc = F.noiseCol;
    for (var i = 0; i < N; i++) col[i] = rv[i] < f ? (cv[i] < q ? sc[T[i]] : nc[Fc[i]]) : 0;
    var b = M.buf, idx = M.idx, n = b.length;
    for (var p = 0; p < n; p++) b[p] = col[idx[p]];
    M.ctx.putImageData(M.img, 0, 0);
  }

  // The shared vertical line has its own fine square grid (it crosses three different lattices, so it can't follow
  // any of them). Its 4px blocks appear at random moments during the convergence, like the cells, and end solid.
  var LINE = { w: 10, block: 4 };
  function drawLine(x, F, q, dpr) {
    if (q <= 0) return;
    var g = F.g, rows = Math.ceil(F.H / LINE.block), x0 = Math.round((g.lx - LINE.w / 2) * dpr), w = Math.round(LINE.w * dpr);
    x.fillStyle = F.lineCss;
    if (q >= 1) { x.fillRect(x0, 0, w, Math.round(F.H * dpr)); return; }
    for (var r = 0; r < rows; r++) {
      if (hash(r, 7, F.seed + 5) < q) {
        var y0 = Math.round(r * LINE.block * dpr), y1 = Math.round((r + 1) * LINE.block * dpr);
        x.fillRect(x0, y0, w, y1 - y0);
      }
    }
  }

  /** Paint one panel's canvas for scroll progress p (0..1). Rebuilds itself when the canvas size changes. */
  function paint(state, k, canvas, p) {
    var W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), F = state[k];
    if (!F || F.W !== W || F.H !== H || F.dpr !== dpr) F = state[k] = build(k, W, H, dpr);
    var dw = Math.round(W * dpr), dh = Math.round(H * dpr);
    if (canvas.width !== dw || canvas.height !== dh) { canvas.width = dw; canvas.height = dh; }

    var x = canvas.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, dw, dh);
    var gA = sm(CONFIG.gridIn[0], CONFIG.gridIn[1], p); if (gA <= 0) return;
    var f = Math.max(0, Math.min(1, (p - CONFIG.reveal[0]) / (CONFIG.reveal[1] - CONFIG.reveal[0])));
    var q = sm(CONFIG.converge[0], CONFIG.converge[1], p);
    var M = F.lo;
    if (f >= 1 && q >= 1 && dpr > 1) M = F.hi || (F.hi = buildMap(F, dpr));   // finished: sharp, full resolution
    x.imageSmoothingEnabled = false;
    if (f > 0) { render(F, M, f, q); x.drawImage(M.canvas, 0, 0, dw, dh); }
    x.globalAlpha = gA; x.drawImage(M.grid, 0, 0, dw, dh); x.globalAlpha = 1;
    drawLine(x, F, q, dpr);
  }

  /** Text for the header readout at progress p (state = all panels' fields). */
  function readout(state, p) {
    var n = 0, any = false;
    for (var k in state) if (state[k]) { n += state[k].T.length; any = true; }
    if (!any) return '';
    if (p >= CONFIG.converge[1]) return 'LINE · TRIANGLE · CIRCLE · SQUARE';
    return 'TRIANGULAR · POLAR · SQUARE GRID · ' + n.toLocaleString('en') + ' CELLS';
  }

  window.TileField = { CONFIG: CONFIG, paint: paint, readout: readout, sm: sm };
})();
