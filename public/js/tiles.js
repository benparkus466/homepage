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
        path: function (key) {
          var direction = key % 2 === 0 ? 1 : -1, path = new Path2D();
          path.moveTo(0, -direction * 2 * h / 3); path.lineTo(s / 2, direction * h / 3);
          path.lineTo(-s / 2, direction * h / 3); path.closePath(); return path;
        },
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
        path: function (key, center) {
          var ring = Math.floor(key / 65536), sectors = nk(ring);
          var start = ((key % 65536) - ring * 0.618) * TAU / sectors, end = start + TAU / sectors;
          var x = cx - center[0], y = cy - center[1], path = new Path2D();
          path.arc(x, y, (ring + 1) * dr, start, end);
          if (ring) path.arc(x, y, ring * dr, end, start, true);
          else path.lineTo(x, y);
          path.closePath(); return path;
        },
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
      path: function () { var path = new Path2D(); path.rect(-q / 2, -q / 2, q, q); return path; },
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

  /* ---------- Projects note, sampled on the very same triangles as the panel ---------- */
  function drawPaperclip(x, left, cardTop, paperTop, scale) {
    var wire = Math.max(0.8, 1.28 * scale);
    var length = (paperTop - cardTop + 35 * scale) * Math.SQRT2;
    var half = (length / 6.5 - wire) / 2, end = half * 0.56;
    var crown = cardTop - half * 1.5, angle = Math.PI / 4;
    var steel = x.createLinearGradient(left - length, crown + length, left + half, crown);
    steel.addColorStop(0, '#a6afb4'); steel.addColorStop(0.55, '#e8edef'); steel.addColorStop(1, '#bac1c4');
    function strokeWire() {
      x.lineCap = 'butt'; x.lineJoin = 'round';
      x.shadowColor = '#0006'; x.shadowBlur = 1.15; x.shadowOffsetX = 0.45; x.shadowOffsetY = 0.7;
      x.lineWidth = wire; x.strokeStyle = '#555b60'; x.stroke();
      x.shadowColor = 'transparent';
      x.lineWidth = wire * 0.51; x.strokeStyle = steel; x.stroke();
    }

    // The back of the clip stays fixed behind the card.
    x.save();
    x.beginPath(); x.rect(left - length - 8, -4, length * 2 + 16, cardTop + 4); x.clip();
    x.translate(left, crown); x.rotate(angle);
    x.beginPath(); x.moveTo(half, length * 0.78); x.lineTo(half, half); strokeWire();
    x.restore();

    x.save();
    x.translate(left, crown); x.rotate(angle);
    var lower = length - (half + end) / 2, neck = length * 0.30;
    x.beginPath(); x.moveTo(half, half);
    x.bezierCurveTo(half, -half / 3, -half, -half / 3, -half, half);
    x.lineTo(-half, lower);
    x.bezierCurveTo(-half, length + half / 4, end, length + half / 4, end, lower);
    x.lineTo(end, neck);
    x.bezierCurveTo(end, neck - end * 1.3, -end, neck - end * 1.3, -end, neck);
    x.lineTo(-end, length * 0.72);
    strokeWire();
    x.restore();
  }

  function drawSlit(x, centerX, centerY, angle, cut, size) {
    x.save(); x.translate(centerX, centerY); x.rotate(angle);
    var half = cut / Math.SQRT2 + 11 * size;
    var shade = x.createLinearGradient(0, 0, 0, 5 * size);
    shade.addColorStop(0, '#1716148c'); shade.addColorStop(1, '#17161400');
    x.beginPath(); x.moveTo(-half, 0); x.lineTo(half, 0);
    x.quadraticCurveTo(0, 9 * size, -half, 0); x.fillStyle = shade; x.fill();

    var lip = x.createLinearGradient(0, -2 * size, 0, 2.6 * size);
    lip.addColorStop(0, '#141416'); lip.addColorStop(0.28, '#3a3a3d');
    lip.addColorStop(0.52, '#08080a'); lip.addColorStop(1, '#101012');
    x.beginPath(); x.moveTo(-half, 0);
    x.quadraticCurveTo(0, -3 * size, half, 0); x.quadraticCurveTo(0, 4.5 * size, -half, 0);
    x.fillStyle = lip; x.fill();
    var edge = x.createLinearGradient(-half, 0, half, 0);
    edge.addColorStop(0, '#6e6e7300'); edge.addColorStop(0.24, '#6e6e7390');
    edge.addColorStop(0.78, '#6e6e736a'); edge.addColorStop(1, '#6e6e7300');
    x.beginPath(); x.moveTo(-half, 0); x.quadraticCurveTo(0, -3.15 * size, half, 0);
    x.lineWidth = 0.78 * size; x.strokeStyle = edge; x.stroke(); x.restore();
  }

  var vellumTexture;
  function vellumGrain() {
    if (vellumTexture) return vellumTexture;
    var tileSize = 192, cloudSize = 24, cloudCount = tileSize / cloudSize;
    vellumTexture = document.createElement('canvas'); vellumTexture.width = vellumTexture.height = tileSize;
    var x = vellumTexture.getContext('2d'), img = x.createImageData(tileSize, tileSize);
    // Wrap the soft mottling across the texture edges so it repeats seamlessly.
    for (var row = 0; row < tileSize; row++) {
      var cy = Math.floor(row / cloudSize), nextY = (cy + 1) % cloudCount;
      var ty = sm(0, 1, (row % cloudSize) / cloudSize);
      for (var col = 0; col < tileSize; col++) {
        var cx = Math.floor(col / cloudSize), nextX = (cx + 1) % cloudCount;
        var tx = sm(0, 1, (col % cloudSize) / cloudSize);
        var upper = hash(cx, cy, 47) * (1 - tx) + hash(nextX, cy, 47) * tx;
        var lower = hash(cx, nextY, 47) * (1 - tx) + hash(nextX, nextY, 47) * tx;
        var cloud = upper * (1 - ty) + lower * ty;
        var p = (row * tileSize + col) * 4, fleck = hash(col, row, 82);
        var grey = fleck > 0.58 ? 255 : 142;
        img.data[p] = grey; img.data[p + 1] = grey; img.data[p + 2] = grey;
        img.data[p + 3] = Math.round(3 + cloud * 18 + Math.abs(fleck - 0.58) * 22);
      }
    }
    x.putImageData(img, 0, 0);
    x.strokeStyle = '#7d7e8128'; x.lineWidth = 0.5; x.lineCap = 'round';
    for (var i = 0; i < 260; i++) {
      var a = hash(i, 7, 38) * tileSize, b = hash(i, 3, 57) * tileSize;
      var angle = hash(i, 6, 88) * Math.PI * 2, length = 0.8 + hash(i, 8, 41) * 2.3;
      x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(angle) * length, b + Math.sin(angle) * length); x.stroke();
    }
    return vellumTexture;
  }

  function centerNoteLine(x, text, width, baseline, maxWidth) {
    x.textAlign = 'center';
    var bounds = x.measureText(text);
    var correction = (bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2;
    x.fillText(text, width / 2 + correction * Math.min(1, maxWidth / bounds.width), baseline, maxWidth);
  }

  /* Copy given as data-head / data-sub (the Korean note): each line is sized to fit the paper instead of being
     squeezed, and a long subhead breaks at the space nearest its middle. Heading in Apple's Korean type, subhead in the page's. */
  function noteFonts() {
    var css = getComputedStyle(document.documentElement);
    var ko = function (name, fallback) { return (css.getPropertyValue(name) || '').trim() || fallback; };
    return { sans: '"Space Grotesk", ' + ko('--font-ko-sans', '"Apple SD Gothic Neo", "Malgun Gothic"') + ', system-ui, sans-serif',
             // the heading in Apple's Korean web type: SF Pro KR (Apple's own site font), else Apple's system font, else Malgun Gothic
             apple: '"SF Pro KR", "SF Pro Display", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Apple Gothic", "Malgun Gothic", sans-serif' };
  }
  function fitSize(x, font, lines, cap, maxWidth) {
    x.font = font(100);
    var widest = Math.max.apply(null, lines.map(function (l) { return x.measureText(l).width; }));
    return Math.min(cap, 100 * maxWidth / Math.max(1, widest));
  }
  function noteCopyFitted(x, box, width, maxText, type) {
    var F = noteFonts();
    var head = function (px) { return '600 ' + px + 'px ' + F.apple; };
    var sub = function (px) { return '700 ' + px + 'px ' + F.sans; };
    var headSize = fitSize(x, head, [box.head], type * 0.62, maxText);
    var subCap = Math.min(31, box.h * 0.16, headSize * 0.8), lines = [box.sub];
    var subSize = fitSize(x, sub, lines, subCap, maxText);
    if (subSize < subCap * 0.85 && box.sub.indexOf(' ') > 0) {   // too small on one line: two lines
      var mid = box.sub.length / 2, at = -1;
      for (var i = 0; i < box.sub.length; i++) if (box.sub[i] === ' ' && (at < 0 || Math.abs(i - mid) < Math.abs(at - mid))) at = i;
      lines = [box.sub.slice(0, at), box.sub.slice(at + 1)];
      subSize = fitSize(x, sub, lines, subCap, maxText);
    }
    var gap = headSize * 0.42, lead = subSize * 1.32;
    var total = headSize + gap + subSize + lead * (lines.length - 1);
    var headBase = (box.h - total) / 2 + headSize * 0.9 + box.h * 0.03;
    var ink = x.createLinearGradient(0, headBase - headSize, 0, headBase);
    ink.addColorStop(0, '#103d88'); ink.addColorStop(0.7, '#0044a5'); ink.addColorStop(1, '#133b78');
    x.fillStyle = ink; x.font = head(headSize);
    centerNoteLine(x, box.head, width, headBase, maxText);
    x.fillStyle = '#141416'; x.font = sub(subSize);
    lines.forEach(function (l, i) { centerNoteLine(x, l, width, headBase + gap + subSize + lead * i, maxText); });
  }

  function noteArt(x, box, motion) {
    var lift = sm(0, 1, motion);
    var size = Math.min(1.35, box.w / 255, box.h / 132), cut = 26 * size;
    var shift = 4 * size * sm(0.06, 0.90, motion), rise = 15 * size * sm(0.06, 1, motion);
    var upperFree = sm(0.10, 0.79, motion), lowerFree = sm(0.22, 0.95, motion);
    // The paper slides across the fixed slits and flexes out of each one in turn.
    var upperCut = Math.max(0, cut * (1 - 1.56 * upperFree) - shift + rise);
    var lowerCut = Math.max(0, cut * (1 - 1.22 * lowerFree) + shift - rise);
    var left = box.left + shift, right = left + box.w;
    var top = box.top - rise, bottom = top + box.h - 2;
    var slitRight = box.left + box.w, slitBottom = box.top + box.h - 2;
    var gutter = Math.max(9, 23 * size), clipScale = Math.max(0.55, Math.min(1.25, size));
    var clipX = box.left + Math.max(cut + 12, 49 * size) + box.top - box.cardTop + 12 * size;
    function upperSlit() {
      drawSlit(x, box.left + cut / 2, box.top + cut / 2, -Math.PI / 4, cut, size);
    }
    function lowerSlit() {
      drawSlit(x, slitRight - cut / 2, slitBottom - cut / 2, 3 * Math.PI / 4, cut, size);
    }
    if (lift > 0) { upperSlit(); lowerSlit(); }
    drawPaperclip(x, clipX, box.cardTop, box.top, clipScale);
    x.save();
    x.beginPath();
    x.moveTo(left + upperCut, top);
    x.quadraticCurveTo(left + box.w * 0.38, top - Math.sin(Math.PI * upperFree) * 3 * size, right, top);
    x.lineTo(right, bottom - lowerCut); x.lineTo(right - lowerCut, bottom);
    x.quadraticCurveTo(right - box.w * 0.38, bottom + Math.sin(Math.PI * lowerFree) * 2 * size, left, bottom);
    x.lineTo(left, top + upperCut); x.closePath();

    var paper = x.createLinearGradient(left, top, right, bottom);
    paper.addColorStop(0, '#fffffffe'); paper.addColorStop(0.54, '#fffffffa'); paper.addColorStop(1, '#fffffff3');
    x.fillStyle = paper; x.shadowColor = '#000c'; x.shadowOffsetY = 3 + lift * 7; x.shadowBlur = 7 + lift * 8;
    x.fill(); x.shadowColor = 'transparent'; x.clip();
    x.save();
    x.translate(left, top);
    var width = right - left, height = bottom - top;
    x.fillStyle = x.createPattern(vellumGrain(), 'repeat'); x.fillRect(0, 0, width, height);

    var maxText = box.w - gutter * 2, type = Math.min(84, box.h * 0.40, maxText / 4.28);
    if (box.head) { noteCopyFitted(x, box, width, maxText, type); x.restore(); }
    else {
    var split = box.copy.indexOf(' ');
    var heading = box.copy.slice(0, split), subhead = box.copy.slice(split + 1);
    var baseline = box.h * 0.56;
    var titleBaseline = baseline - 4;
    var titleInk = x.createLinearGradient(0, titleBaseline - type, 0, titleBaseline);
    titleInk.addColorStop(0, '#103d88'); titleInk.addColorStop(0.7, '#0044a5'); titleInk.addColorStop(1, '#133b78');
    x.fillStyle = titleInk;
    x.font = '700 ' + type + 'px "Times New Roman", Times, serif';
    centerNoteLine(x, heading, width, titleBaseline, maxText);
    var subSize = Math.min(31, box.h * 0.18, maxText / 11.6);
    x.fillStyle = '#141416';
    x.font = 'italic 700 ' + subSize + 'px "Space Grotesk", system-ui, sans-serif';
    centerNoteLine(x, subhead, width, baseline + subSize * 1.3 + 5, maxText);
    x.restore();
    }
    // Only the part in front of the paper disappears behind it as the sheet lifts.
    var clipFront = 1 - sm(0.14, 0.52, motion);
    if (clipFront > 0) {
      x.globalAlpha = clipFront;
      drawPaperclip(x, clipX, box.cardTop, box.top, clipScale);
    }
    x.restore();
    x.save();
    if (upperCut > 0) { x.globalAlpha = 1 - upperFree; upperSlit(); }
    if (lowerCut > 0) { x.globalAlpha = 1 - lowerFree; lowerSlit(); }
    x.restore();
  }

  function buildNote(F, left, top, w, h, box) {
    var start = document.createElement('canvas'), ids = new Int32Array(w * h), M = F.lo;
    start.width = Math.round(w * F.dpr); start.height = Math.round(h * F.dpr);
    var art = start.getContext('2d');
    art.scale(start.width / w, start.height / h); noteArt(art, box, 0);
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d'); ctx.drawImage(start, 0, 0, w, h);
    var a = ctx.getImageData(0, 0, w, h);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var px = left + x, py = top + y, p = y * w + x;
        if (px >= 0 && px < M.w && py >= 0 && py < M.h) ids[p] = M.idx[py * M.w + px];
        else {  // the note's overhang continues the same lattice
          var key = F.L.key(px + 0.5, py + 0.5), id = F.index.get(key);
          ids[p] = id === undefined ? addCell(F, key) : id;
        }
      }
    }
    var counts = new Uint16Array(F.T.length), sums = new Float32Array(F.T.length * 4), used = [];
    for (var p = 0; p < ids.length; p++) {
      var id = ids[p]; if (!counts[id]++) used.push(id);
      var j = p * 4, k = id * 4, alpha = a.data[j + 3] / 255;
      for (var c = 0; c < 3; c++) sums[k + c] += a.data[j + c] * alpha;
      sums[k + 3] += alpha;
    }
    var noise = new Uint32Array(F.T.length);
    used.forEach(function (id) {
      var k = id * 4, alpha = sums[k + 3]; if (!alpha) return;
      var shade = (hash(id, 17, F.seed) - 0.48) * 74;
      var tint = function (v) { return Math.max(0, Math.min(255, Math.round(v + shade))); };
      noise[id] = pack(tint(sums[k] / alpha), tint(sums[k + 1] / alpha), tint(sums[k + 2] / alpha), Math.round(255 * alpha / counts[id]));
    });
    var img = ctx.createImageData(w, h);
    return { x: left, y: top, w: w, h: h, start: start, cv: cv, ctx: ctx, img: img, ids: ids,
      original: new Uint32Array(a.data.buffer), noise: noise, buf: new Uint32Array(img.data.buffer), last: '' };
  }

  function drawNote(F, el, f, q, lift) {
    if (!el) return;
    if (q >= 1) { if (!el.hidden) el.hidden = true; return; }
    if (el.hidden) el.hidden = false;
    if (el.inert !== (f >= 1)) el.inert = f >= 1;
    var art = el.querySelector('.panel__note-art'), noteTop = el.offsetTop;
    // The loop rises above the panel by up to a third of the paper inset, plus the wire and its shadow.
    var artTop = Math.max(72, Math.ceil(noteTop * 4 / 3 + 24)) + 'px';
    if (art.style.getPropertyValue('--note-art-top') !== artTop) art.style.setProperty('--note-art-top', artTop);
    var w = art.clientWidth, h = art.clientHeight;
    if (!w || !h) return;
    var box = { left: -art.offsetLeft, top: -art.offsetTop, cardTop: -art.offsetTop - noteTop,
      w: el.clientWidth, h: el.clientHeight, copy: el.getAttribute('aria-label'),
      head: el.getAttribute('data-head') || '', sub: el.getAttribute('data-sub') || '' };
    var left = el.offsetLeft - box.left, top = noteTop - box.top, N = F.note;
    if (!N || N.x !== left || N.y !== top || N.w !== w || N.h !== h) N = F.note = buildNote(F, left, top, w, h, box);
    if (art.width !== N.start.width || art.height !== N.start.height) { art.width = N.start.width; art.height = N.start.height; }
    var x = art.getContext('2d');
    x.clearRect(0, 0, art.width, art.height); x.imageSmoothingEnabled = false;
    if (f <= 0 && lift > 0) {
      x.save(); x.scale(art.width / w, art.height / h); noteArt(x, box, lift); x.restore();
      return;
    }
    if (f <= 0) { x.drawImage(N.start, 0, 0); return; }
    var key = f.toFixed(4) + '/' + q.toFixed(4);
    if (key !== N.last) {
      N.last = key;
      for (var p = 0; p < N.ids.length; p++) {
        var id = N.ids[p];
        // A converged cell shows the panel's settled colour through the note.
        N.buf[p] = F.cv[id] < q ? 0 : F.rv[id] < f ? N.noise[id] : N.original[p];
      }
      N.ctx.putImageData(N.img, 0, 0);
    }
    x.drawImage(N.cv, 0, 0, art.width, art.height);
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
  function paint(state, k, canvas, p, note, lift) {
    var W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1), F = state[k];
    if (!F || F.W !== W || F.H !== H || F.dpr !== dpr) F = state[k] = build(k, W, H, dpr);
    var dw = Math.round(W * dpr), dh = Math.round(H * dpr);
    if (canvas.width !== dw || canvas.height !== dh) { canvas.width = dw; canvas.height = dh; }

    var x = canvas.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, dw, dh);
    drawNote(F, note, sm(0.045, 0.145, p), sm(0.12, 0.22, p), lift);
    var gA = sm(CONFIG.gridIn[0], CONFIG.gridIn[1], p);
    if (gA <= 0) return;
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

  window.TileField = { CONFIG: CONFIG, paint: paint, readout: readout, sm: sm, hash: hash, lineWidth: LINE.w };
})();
