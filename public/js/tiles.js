/* tiles.js — scroll-driven tile field painted on each panel's <canvas>.
 *
 * Pipeline (built once per panel size, then only composited on scroll):
 *   1. target(x, y, cell)  : rasterises the final shape (triangle / circle / square + one line) at any cell size
 *   2. base field (level 0): 28% of cells = target colour, the rest = multi-scale clustered noise
 *   3. coarse-graining     : each 2x2 block -> plurality colour + a growing bias toward the target
 *                            (block-spin / majority-rule renormalisation, rigged to converge)
 *   4. pre-rendered level images + a crisp vector image; paint() only cross-fades them by progress p
 */
(function () {
  'use strict';

  var CONFIG = {
    cell: 6,            // base tile size in CSS px (level 0)
    levels: 4,          // 6 -> 12 -> 24 -> 48 px
    targetShare: 0.28,  // share of level-0 cells that already carry the target colour
    noiseScaleWeights: [0.45, 0.30, 0.17, 0.08], // how often noise comes from 1x1, 2x2, 4x4, 8x8 clusters
    bias: [0, 0.8, 2.2, 4.5], // target bias per merge level (4.5 > 4 => last level is exactly the target)
    // timeline, in scroll progress 0..1
    gridIn: [0.04, 0.12],
    reveal: [0.12, 0.34],
    merges: [[0.40, 0.46], [0.52, 0.58], [0.64, 0.70]],
    crisp: [0.78, 0.88],
    lineX: 0.82,        // shared vertical line, as a fraction of panel width (panels are stacked and equal, so it runs through all three)
    shapeX: 0.62,       // shape centre, as a fraction of panel width (title sits on the left)
    narrow: { aspect: 2.6, shapeX: 0.68, lineX: 0.88 },   // panels narrower than 2.6:1 (tablet portrait, phones)
    seeds: { p: 13, e: 7, m: 29 }
  };

  // palette indices
  var PAL = ['#fbfbfc', '#141416', '#0000FF', '#088F8F', '#0a0a0a', '#4d4dff', '#a3a4ff', '#5fbcbc', '#c7c7cc', '#6e6e73', '#f4f4f5', '#a1a1a6'];
  var NOISE = [0, 1, 2, 3, 5, 6, 7, 8, 9];
  // p = Projects (coal, teal triangle) · e = Essays (paper, blue circle) · m = Miscellany (steel, white square)
  var PANELS = {
    p: { bg: 1, line: 10, shape: 3, kind: 'triangle', grid: 'rgba(255,255,255,0.09)' },
    e: { bg: 0, line: 4, shape: 2, kind: 'circle', grid: 'rgba(0,0,0,0.10)' },
    m: { bg: 11, line: 4, shape: 0, kind: 'square', grid: 'rgba(0,0,0,0.10)' }
  };

  function sm(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0; var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function geometry(k, W, H) {
    var P = PANELS[k], mn = Math.min(W, H), N = W / H < CONFIG.narrow.aspect ? CONFIG.narrow : CONFIG;
    var g = { lx: N.lineX * W, cx: N.shapeX * W, cy: 0.5 * H };
    var room = g.lx - g.cx - 12;   // shape never reaches the line (and so stays clear of the title on the left)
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
  function target(P, g, x, y, c) {
    if (Math.abs(x - g.lx) <= Math.max(5, c / 2)) return P.line;   // line thickens with the cell so it survives merging
    if (P.kind === 'circle') { var dx = x - g.cx, dy = y - g.cy; return dx * dx + dy * dy < g.r * g.r ? P.shape : P.bg; }
    if (P.kind === 'square') return Math.abs(x - g.cx) < g.h && Math.abs(y - g.cy) < g.h ? P.shape : P.bg;
    return inTri(g, x, y) ? P.shape : P.bg;
  }

  function build(k, W, H, dpr) {
    var P = PANELS[k], g = geometry(k, W, H), rnd = rng(CONFIG.seeds[k]);
    var cs = CONFIG.cell, NL = CONFIG.levels, m = 1 << (NL - 1);
    var C = Math.ceil(W / (cs * m)) * m, R = Math.ceil(H / (cs * m)) * m;

    // multi-scale noise
    var noise = [], i, x, y;
    for (var n = 0; n < NL; n++) {
      var nc = C >> n, nr = R >> n, a = new Uint8Array(nc * nr);
      for (i = 0; i < a.length; i++) a[i] = NOISE[(rnd() * NOISE.length) | 0];
      noise.push({ a: a, c: nc });
    }
    var w = CONFIG.noiseScaleWeights, cum = [], acc = 0;
    for (i = 0; i < w.length; i++) { acc += w[i]; cum.push(acc); }

    // level 0
    var F0 = new Uint8Array(C * R), rv = new Float32Array(C * R);
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) {
      var col, idx = y * C + x;
      if (rnd() < CONFIG.targetShare) col = target(P, g, (x + 0.5) * cs, (y + 0.5) * cs, cs);
      else {
        var u = rnd() * acc, kk = 0; while (kk < cum.length - 1 && u > cum[kk]) kk++;
        var nz = noise[kk]; col = nz.a[(y >> kk) * nz.c + (x >> kk)];
      }
      F0[idx] = col; rv[idx] = rnd();
    }

    // coarse-graining
    var lv = [F0], sc = new Float32Array(PAL.length);
    for (var l = 1; l < NL; l++) {
      var c = C >> l, rr = R >> l, pc = C >> (l - 1), prev = lv[l - 1], out = new Uint8Array(c * rr), bs = cs << l;
      for (var by = 0; by < rr; by++) for (var bx = 0; bx < c; bx++) {
        sc.fill(0);
        var r0 = (2 * by) * pc + 2 * bx, r1 = r0 + pc;
        sc[prev[r0]] += 1; sc[prev[r0 + 1]] += 1; sc[prev[r1]] += 1; sc[prev[r1 + 1]] += 1;
        sc[target(P, g, (bx + 0.5) * bs, (by + 0.5) * bs, bs)] += CONFIG.bias[l];
        var best = 0, bv = -1;
        for (var q = 0; q < sc.length; q++) if (sc[q] > 0) { var v = sc[q] + rnd() * 0.01; if (v > bv) { bv = v; best = q; } }
        out[by * c + bx] = best;
      }
      lv.push(out);
    }

    function mk() {
      var cv = document.createElement('canvas');
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      var ctx = cv.getContext('2d'); ctx.scale(dpr, dpr); return [cv, ctx];
    }
    function lines(ctx, step) {
      ctx.fillStyle = P.grid;
      for (var gx = 0; gx <= W; gx += step) ctx.fillRect(gx, 0, 1, H);
      for (var gy = 0; gy <= H; gy += step) ctx.fillRect(0, gy, W, 1);
    }

    var imgs = lv.map(function (arr, l) {
      var o = mk(), ctx = o[1], bs = cs << l, c = C >> l, rr = R >> l, bev = Math.max(1, Math.round(bs * 0.1));
      for (var by = 0; by < rr; by++) for (var bx = 0; bx < c; bx++) {
        ctx.fillStyle = PAL[arr[by * c + bx]]; ctx.fillRect(bx * bs, by * bs, bs, bs);
        if (l > 0) { // tiny plastic bevel on merged tiles
          ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(bx * bs, by * bs, bs, bev);
          ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(bx * bs, by * bs + bs - bev, bs, bev);
        }
      }
      lines(ctx, bs);
      return o[0];
    });

    var go = mk(); lines(go[1], cs);

    var co = mk(), c2 = co[1];
    c2.fillStyle = PAL[P.bg]; c2.fillRect(0, 0, W, H);
    c2.fillStyle = PAL[P.shape]; c2.beginPath();
    var hr;
    if (P.kind === 'circle') { c2.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); hr = g.r; }
    else if (P.kind === 'square') { c2.rect(g.cx - g.h, g.cy - g.h, 2 * g.h, 2 * g.h); hr = g.h * 1.2; }
    else { c2.moveTo(g.A[0], g.A[1]); c2.lineTo(g.B[0], g.B[1]); c2.lineTo(g.D[0], g.D[1]); c2.closePath(); hr = (g.D[0] - g.B[0]) * 0.5; }
    c2.fill();
    var hl = c2.createRadialGradient(g.cx - hr * 0.35, g.cy - hr * 0.45, 0, g.cx, g.cy, hr * 1.1);
    hl.addColorStop(0, 'rgba(255,255,255,0.30)'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    c2.fillStyle = hl; c2.fill();
    c2.fillStyle = PAL[P.line]; c2.fillRect(g.lx - 5, 0, 10, H);

    return { W: W, H: H, dpr: dpr, C: C, R: R, cs: cs, F0: F0, rv: rv, img: imgs, grid: go[0], crisp: co[0] };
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

    if (p < CONFIG.reveal[1]) {
      var gA = sm(CONFIG.gridIn[0], CONFIG.gridIn[1], p); if (gA <= 0) return;
      var f = Math.max(0, Math.min(1, (p - CONFIG.reveal[0]) / (CONFIG.reveal[1] - CONFIG.reveal[0])));
      if (f > 0) {
        x.setTransform(dpr, 0, 0, dpr, 0, 0);
        var C = F.C, N = F.C * F.R, cs = F.cs;
        for (var i = 0; i < N; i++) if (F.rv[i] < f) { x.fillStyle = PAL[F.F0[i]]; x.fillRect((i % C) * cs, ((i / C) | 0) * cs, cs, cs); }
        x.setTransform(1, 0, 0, 1, 0, 0);
      }
      x.globalAlpha = gA; x.drawImage(F.grid, 0, 0);
      return;
    }

    var S = CONFIG.merges, l = 0, a = 0;
    for (var j = 0; j < S.length; j++) {
      if (p >= S[j][1]) l = j + 1;
      else { if (p > S[j][0]) { l = j; a = sm(S[j][0], S[j][1], p); } break; }
    }
    x.drawImage(F.img[l], 0, 0);
    if (a > 0) { x.globalAlpha = a; x.drawImage(F.img[l + 1], 0, 0); x.globalAlpha = 1; }
    var z = sm(CONFIG.crisp[0], CONFIG.crisp[1], p);
    if (z > 0) { x.globalAlpha = z; x.drawImage(F.crisp, 0, 0); }
  }

  /** Text for the header readout at progress p. */
  function readout(F, p) {
    if (!F) return '';
    if (p >= (CONFIG.crisp[0] + CONFIG.crisp[1]) / 2) return 'LINE · TRIANGLE · CIRCLE · SQUARE';
    var l = 0, S = CONFIG.merges;
    for (var j = 0; j < S.length; j++) if (p >= (S[j][0] + S[j][1]) / 2) l = j + 1;
    return 'GRID ' + (F.C >> l) + ' × ' + (F.R >> l) + ' · TILE ' + (F.cs << l) + 'px';
  }

  window.TileField = { CONFIG: CONFIG, paint: paint, readout: readout, sm: sm };
})();
