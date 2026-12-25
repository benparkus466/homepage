import { shell, studio, sun, wrap, clamp, phone, calm, $, $$ } from './shell.js';
// ---- the list: the band under the pointer is enlarged, and near the top and bottom edge the list runs by itself
const list = $('.icons'), items = $$('li', list), main = $('main'); let on = -1, mouse = null, run = 0, was = 0, at = 0;
const film = (li, play) => { const v = $('video', li); if (!v || calm) return; if (!play) return v.pause(); if (!v.src) { v.src = v.dataset.src; v.onplaying = () => { li.dataset.live = ''; }; } v.play().catch(() => {}); };
const show = i => { i = clamp(i, 0, items.length - 1); if (i !== on) { on = i; items.forEach((k, j) => { k.className = j < i ? 'up' : j > i ? 'down' : 'on'; film(k, j === i); }); } };
const band = y => { const r = items[0].getBoundingClientRect(); return Math.floor((y - r.top) / r.height); };
const top = () => phone() ? $('#stage').offsetHeight : 0;
const edge = () => { if (mouse == null) return 0; const a = top(), h = innerHeight, z = (h - a) * .27, d = mouse > h - z ? (mouse - h + z) / z : mouse < a + z ? (mouse - a - z) / z : 0; return Math.sign(d) * Math.min(1, Math.abs(d)) ** 1.35 * h * 1.9; };
function flow(now) {
  const dt = clamp((now - was) / 1000, 0, .04), v = edge(), end = Math.max(main.offsetHeight - innerHeight, scrollY); was = now; if (Math.abs(at - scrollY) > 2) at = scrollY; const to = clamp(at + v * dt, 0, end);
  if (!v || (dt && to === at)) { run = 0; return; } at = to; scrollTo({ top: to, behavior: 'instant' }); show(band(mouse)); run = requestAnimationFrame(flow);
}
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const side = e.target.closest?.('.side'); mouse = side ? e.clientY : null; if (!side) return; show(band(mouse)); if (!run && edge()) { was = performance.now(); at = scrollY; run = requestAnimationFrame(flow); } });
document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
const middle = () => { if (mouse != null) return show(band(mouse)); if (!phone() && !matchMedia('(hover: none)').matches) return; const a = top(), k = clamp(scrollY / Math.max(1, main.offsetHeight - innerHeight), 0, 1); show(band(a + (innerHeight - a) * (.28 + .5 * k))); };
addEventListener('scroll', middle, { passive: true });
list.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) { const i = items.indexOf(e.target.closest('li')); show(i); items[i].scrollIntoView({ block: 'center' }); } });
show(0);
// ---- the globe
const X = await shell({ sky: studio(), skyK: .5, shift: (w, h) => phone() ? [0, -4] : [-w * .235, -h * .01], set: { clouds: true, names: false } });
const G = X.G, fit = () => { const w = phone() ? innerWidth : innerWidth * .5, h = X.stage.clientHeight; return Math.sqrt((X.focal() / (Math.min(h * .41, w * .455))) ** 2 + 1) - 1; };
// open on the visitor's side of the Earth, turned towards the sun so that the edge of the day is in view
const s = sun(Date.now()), home = -new Date().getTimezoneOffset() / 4, to = { lo: wrap(s.lo + clamp(wrap(home - s.lo), -48, 48)), la: 16, range: fit() };
// The Moon has a place of its own beside the Earth, chosen so that it stands in the upper right corner of the opening view.
// From then on it is a body in space: it turns with the view, grows with it and disappears behind the globe.
const hang = () => { const v = { ...G.view }; Object.assign(G.view, to, { tilt: 0, yaw: 0 }); G.resize(); G.off = phone() ? [0, -4] : [-innerWidth * .235, -X.stage.clientHeight * .01]; G.camera(); const c = G.cam, w = X.stage.clientWidth, h = X.stage.clientHeight, d = G.dpr, [x, y, r] = phone() ? [w * .86, h * .24, 15] : [w * .435, h * .15, Math.min(34, h * .042)];
  const q = [(x - w / 2) * d - c.off[0], (h / 2 - y) * d - c.off[1]], D = 7, u = [0, 1, 2].map(i => (c.R[i] * q[0] + c.U[i] * q[1]) / c.F - c.B[i]), l = Math.hypot(...u), n = u.map(k => k / l), b = c.C.reduce((s, k, i) => s + k * n[i], 0), t = -b + Math.sqrt(b * b - c.D * c.D + D * D); X.S.moon = { at: c.C.map((k, i) => k + n[i] * t), r: r * d * (t / l) / c.F }; Object.assign(G.view, v); };
hang(); G.image('uMoon', new URL('./data/moon.webp', import.meta.url).href, {}).then(X.ask);
Object.assign(G.view, to); addEventListener('resize', () => { if (!X.moved) { to.range = G.view.range = fit(); hang(); X.ask(); } });
if (!calm) { Object.assign(G.view, { lo: wrap(to.lo - 60), range: to.range * 1.25 }); X.ready.then(() => X.ease(to, 2200)); }
X.note = () => document.body.classList.toggle('near', G.view.range < to.range * .62);
X.click = ll => { const c = ll && X.country(...ll); X.S.sel = X.S.sel === c ? 0 : c; X.ask(); };
// the atlas opens where the globe has been turned to, at the same scale
$('#atlas').addEventListener('click', e => { if (X.moved) e.currentTarget.href = `atlas/#${G.view.lo.toFixed(2)},${G.view.la.toFixed(2)},${(X.focal() / G.view.range * Math.PI / 180).toFixed(1)}`; });
$('#names').onchange = e => X.names(e.target.checked);
