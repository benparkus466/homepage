const F = ['Euclidean geometry', 'Similarity geometry', 'Affine geometry', 'Projective geometry', 'Topology', 'Set theory'], KEPT = ['size', 'angles', 'parallels', 'straight lines', 'holes', 'number of points'];
document.querySelector('#kept').innerHTML = F.map((n, i) => `<li><b>${n.replace(' ', '<br>') + (n.includes(' ') ? '' : '<br>&nbsp;')}</b>${KEPT.map((k, j) => `<span${j < i ? ' style="visibility:hidden"' : ''}>${k}</span>`).join('')}</li>`).join('');
const cv = document.querySelector('#plates'), g = cv.getContext('2d'), INK = '#111', BLUE = '#1f4bff'; let W, H, S, d = [0, 0], hand = null, touched = false;
// the plate: a square with a round hole, and the same plate as loose points
const edge = [], hole = [], dots = []; for (const [x0, y0, x1, y1] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]]) for (let i = 0; i < 60; i++) edge.push([x0 + (x1 - x0) * i / 60, y0 + (y1 - y0) * i / 60]);
for (let i = 0; i < 120; i++) hole.push([.42 * Math.cos(i / 60 * Math.PI), .42 * Math.sin(i / 60 * Math.PI)]);
for (let i = 0; i <= 18; i++) for (let j = 0; j <= 18; j++) { const x = -1 + i / 9, y = -1 + j / 9; if (Math.hypot(x, y) > .42) dots.push([x, y]); }
const C = [1, -1], far = (t, ok) => { let a = 0, b = 1; if (ok(t)) return t; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; ok([t[0] * m, t[1] * m]) ? a = m : b = m; } return [t[0] * a, t[1] * a]; };   // as far as the pull can go before the plate folds over
const WAYS = [
  // turned and moved, never stretched
  t => { const p = [C[0] + t[0], C[1] + t[1]], r = Math.hypot(...p), a = Math.atan2(p[1], p[0]) - Math.atan2(C[1], C[0]), c = Math.cos(a), s = Math.sin(a), m = 1 - Math.SQRT2 / r; return ([x, y]) => [x * c - y * s + p[0] * m, x * s + y * c + p[1] * m]; },
  // made larger or smaller about the opposite corner
  t => { const u = (t[0] * 2 - t[1] * 2) / 8 + 1, v = (t[0] * 2 + t[1] * 2) / 8; return ([x, y]) => { const a = x + 1, b = y - 1; return [-1 + a * u - b * v, 1 + a * v + b * u]; }; },
  // the foot stays, and what was parallel stays parallel
  t => { t = far(t, q => q[1] < 1.4); return ([x, y]) => { const h = (1 - y) / 2; return [x + t[0] * h, y + t[1] * h]; }; },
  // one corner moves and three stay: the picture of the plate from another place
  t => { t = far(t, ([a, b]) => { const p = [1 + a, -1 + b]; return p[0] > -.75 && p[1] < .75 && p[0] - p[1] > .5; }); const q = [[-1, -1], [1 + t[0], -1 + t[1]], [1, 1], [-1, 1]], dx1 = q[1][0] - q[2][0], dx2 = q[3][0] - q[2][0], dy1 = q[1][1] - q[2][1], dy2 = q[3][1] - q[2][1], sx = q[0][0] - q[1][0] + q[2][0] - q[3][0], sy = q[0][1] - q[1][1] + q[2][1] - q[3][1], D = dx1 * dy2 - dx2 * dy1, G = (sx * dy2 - dx2 * sy) / D, K = (dx1 * sy - sx * dy1) / D; return ([x, y]) => { const u = (x + 1) / 2, v = (y + 1) / 2, w = G * u + K * v + 1; return [((q[1][0] - q[0][0] + G * q[1][0]) * u + (q[3][0] - q[0][0] + K * q[3][0]) * v + q[0][0]) / w, ((q[1][1] - q[0][1] + G * q[1][1]) * u + (q[3][1] - q[0][1] + K * q[3][1]) * v + q[0][1]) / w]; }; },
  // only what lies near the hand gives way: many small pushes, each too small to tear
  t => ([x, y]) => { for (let i = 0; i < 40; i++) { const px = C[0] + t[0] * i / 40, py = C[1] + t[1] * i / 40, e = Math.exp(-((x - px) ** 2 + (y - py) ** 2) / .42); x += t[0] / 40 * e; y += t[1] / 40 * e; } return [x, y]; },
  // every point is on its own
  t => ([x, y]) => x === 1 && y === -1 ? [x + t[0], y + t[1]] : [x, y]];
let spot = []; const at = i => spot[i];
function size() { const r = cv.getBoundingClientRect(), q = devicePixelRatio || 1; W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; g.setTransform(q, 0, 0, q, 0, 0); const L = [...document.querySelectorAll('#kept li')].map(e => [e, e.getBoundingClientRect()]), fig = parseFloat(getComputedStyle(L[0][0]).paddingTop); spot = L.map(([, b]) => [b.left - r.left + b.width / 2, b.top - r.top + fig * .5]); S = Math.min(L[0][1].width * .242, fig * .236); }
function draw() {
  g.clearRect(0, 0, W, H);
  WAYS.forEach((way, i) => {
    const [ox, oy] = at(i), to = way(d), put = p => { const [x, y] = to(p); return [ox + x * S, oy + y * S]; }, path = list => { list.forEach((p, k) => k ? g.lineTo(...put(p)) : g.moveTo(...put(p))); g.closePath(); };
    g.fillStyle = INK;
    if (i < 5) { g.beginPath(); path(edge); path(hole); g.fill('evenodd'); } else for (const p of dots) { const [x, y] = put(p); g.beginPath(); g.arc(x, y, S * .036, 0, 7); g.fill(); }
    const [x, y] = put(C); g.fillStyle = BLUE; g.beginPath(); g.arc(x, y, Math.max(6, S * .085), 0, 7); g.fill();
  });
}
const corner = (i, e) => { const r = cv.getBoundingClientRect(), [ox, oy] = at(i), [x, y] = WAYS[i](d)(C); return [e.clientX - r.left - ox - x * S, e.clientY - r.top - oy - y * S]; }, hit = e => { let best = -1, n = 26; for (let i = 0; i < 6; i++) { const l = Math.hypot(...corner(i, e)); if (l < n) { n = l; best = i; } } return best; };
cv.onpointerdown = e => { const i = hit(e); if (i < 0) return; touched = true; hand = [e.clientX, e.clientY, ...d]; cv.setPointerCapture(e.pointerId); cv.className = 'grabbing'; };
cv.onpointermove = e => { if (!hand) { cv.className = hit(e) < 0 ? '' : 'grab'; return; } d = [hand[2] + (e.clientX - hand[0]) / S, hand[3] + (e.clientY - hand[1]) / S]; const l = Math.hypot(...d); if (l > .85) d = d.map(v => v * .85 / l); draw(); };
cv.onpointerup = cv.onpointercancel = () => { hand = null; cv.className = ''; };
addEventListener('resize', () => { size(); draw(); }); size();
// until a hand comes, the corner is pulled round slowly
let seen = true; new IntersectionObserver(E => seen = E[0].isIntersecting).observe(cv); cv.addEventListener('touchstart', e => { if (hit(e.touches[0]) >= 0) e.preventDefault(); }, {passive: false});
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (calm) { d = [.5, -.32]; draw(); } else { const go = t => { if (touched) return; requestAnimationFrame(go); if (!seen) return; const a = t / 1500; d = [.52 * Math.sin(a), .5 * Math.sin(a * .73) * Math.cos(a * .31)]; draw(); }; requestAnimationFrame(go); }
window.fig = {set: v => { touched = true; d = v; draw(); }};
