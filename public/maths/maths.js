import { T, F, refs } from './data.js?v=1';
import { D } from './demos.js?v=1';
const $ = s => document.querySelector(s), ids = Object.keys(F), map = $('#map'), web = $('#web'), narrow = matchMedia('(max-width:820px)');
$('#refs').innerHTML = refs.map(([a, t, d]) => `<li>${a}. <a href="https://doi.org/${d}" target="_blank" rel="noopener">${t}</a></li>`).join('');

// The map. Lines start where a name ends, so they move aside for the short explanations
const nf = {}, nt = {}, names = f => Object.keys(F[f][1]).map(t => T[t][0]).join(', ');
for (const f of ids) { const b = nf[f] = document.createElement('button'); b.innerHTML = `${F[f][0]} <small></small>`; b.onclick = () => go(f, 1); b.onpointerenter = b.onfocus = () => pick(f); $('#F').append(b); }
for (const t in T) { const b = nt[t] = document.createElement('button'); b.innerHTML = `${T[t][0]} <small></small>`; b.onpointerenter = b.onfocus = () => pick(null, t); b.onclick = () => { pick(null, t); held = held === t ? null : t; }; $('#T').append(b); }
let held = null, now = null;
function wires() {
  if (narrow.matches) return; const m = map.getBoundingClientRect(); web.setAttribute('viewBox', `0 0 ${m.width} ${m.height}`); let s = '', on = '';
  const at = Object.fromEntries([...Object.entries(nf).map(([k, b]) => { const r = b.getBoundingClientRect(); return [k, [r.right - m.left + 12, r.top + r.height / 2 - m.top]]; }), ...Object.entries(nt).map(([k, b]) => { const r = b.getBoundingClientRect(); return ['T' + k, [r.left - m.left - 12, r.top + r.height / 2 - m.top]]; })]);
  for (const f of ids) for (const t in F[f][1]) { const [x, y] = at[f], [u, v] = at['T' + t], c = (u - x) * .5, o = nf[f].classList.contains('on') && nt[t].classList.contains('on') && (nf[f].classList.contains('me') || nt[t].classList.contains('me')); const p = `<path${o ? ' class="on"' : ''} d="M${x} ${y}C${x + c} ${y} ${u - c} ${v} ${u} ${v}"/>`; o ? on += p : s += p; }
  web.innerHTML = s + on;
}
function pick(f, t) {
  if (narrow.matches) return; map.classList.toggle('pick', !!(f || t));
  for (const k of ids) { const on = f ? k === f : !!(t && F[k][1][t]); nf[k].classList.toggle('on', on); nf[k].classList.toggle('me', k === f); nf[k].lastChild.textContent = t && on ? F[k][1][t] : ''; }
  for (const k in T) { const on = f ? !!F[f][1][k] : k === t; nt[k].classList.toggle('on', on); nt[k].classList.toggle('me', k === t); nt[k].lastChild.textContent = f && on ? F[f][1][k] : k === t ? T[k][1] : ''; }
  wires();
}
map.onpointerleave = () => pick(null, held);
const fit = () => { if (narrow.matches) for (const f of ids) nf[f].lastChild.textContent = names(f); else pick(null, held); };

// The model
const cv = $('#cv'), g = cv.getContext('2d'); let S = null, d = null, dirty = true, last = 0, vis = true;
function size() { const r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); cv.width = r.width * q; cv.height = r.height * q; g.setTransform(q, 0, 0, q, 0, 0); S.W = r.width; S.H = r.height; }
function go(id, move) {
  if (S && d.stop) d.stop(S); now = id; d = D[id]; const [name, th] = F[id];
  for (const f of ids) nf[f].classList.toggle('now', f === id);
  $('.where').innerHTML = `${name}, <b>${T[d.th][0]}</b>`; $('main h2').textContent = d.q; $('.how').textContent = d.t; $('.eq').innerHTML = d.e;
  const more = Object.keys(th).filter(t => t !== d.th); $('.also').textContent = 'Also at work: ' + more.map(t => `${T[t][0]} ${th[t]}`).join('. ') + '.';
  const k = ids.indexOf(id), a = ids[(k + ids.length - 1) % ids.length], b = ids[(k + 1) % ids.length]; $('#prev').innerHTML = `<small>Previous</small>${F[a][0]}`; $('#next').innerHTML = `<small>Next</small>${F[b][0]}`; $('#prev').onclick = () => go(a, 1); $('#next').onclick = () => go(b, 1);
  S = { cv, g, p: {}, say: s => { if (S.last !== s) $('#say').innerHTML = S.last = s; }, touch: () => dirty = true }; cv.setAttribute('aria-label', 'Model: ' + d.q); cv.setAttribute('role', 'img'); cv.classList.toggle('still', !d.tap); $('#say').innerHTML = '';
  const ui = $('#ui'); ui.innerHTML = '';
  if (d.o) { const [k, L, i] = d.o; S.p[k] = L[i]; const e = document.createElement('div'); e.className = 'opt'; L.forEach(l => { const b = document.createElement('button'); b.textContent = l; b.setAttribute('aria-pressed', l === S.p[k]); b.onclick = () => { S.p[k] = l; e.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); d.set?.(S, k); dirty = true; }; e.append(b); }); ui.append(e); }
  for (const [k, l, lo, hi, st, v, fm] of d.c || []) { S.p[k] = v; const e = document.createElement('label'); e.innerHTML = `${l}<output></output><input type="range" min="${lo}" max="${hi}" step="${st}" value="${v}">`; const o = e.querySelector('output'), i = e.querySelector('input'), w = () => o.textContent = fm ? fm(S.p[k]) : S.p[k]; w(); i.oninput = () => { S.p[k] = +i.value; w(); d.set?.(S, k); dirty = true; }; ui.append(e); }
  if (d.b) { const e = document.createElement('div'); e.className = 'btn'; for (const [l, f, i] of d.b) { const b = document.createElement('button'); b.textContent = l; if (i) b.id = i; b.onclick = () => f(S); e.append(b); } ui.append(e); }
  size(); d.init?.(S); dirty = true; if (move) { history.replaceState(null, '', '#' + id); $('#demo').scrollIntoView(); $('main h2').focus({ preventScroll: true }); }
}
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let down = false;
cv.onpointerdown = e => { if (!d.tap) return; down = true; cv.setPointerCapture(e.pointerId); d.tap(S, ...pos(e), true); };
cv.onpointermove = e => { if (down) d.tap(S, ...pos(e), false); };
cv.onpointerup = cv.onpointercancel = () => { if (down) d.up?.(S); down = false; };
new IntersectionObserver(E => vis = E[0].isIntersecting).observe(cv);
function tick(t) { requestAnimationFrame(tick); t /= 1000; const dt = Math.min(.05, t - last); last = t; if (!vis || !S || !(dirty || d.live)) return; const f = dirty; dirty = false; g.clearRect(0, 0, S.W, S.H); g.globalAlpha = 1; d.draw(S, t, f, dt); }
let w = innerWidth; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; fit(); go(now); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (F[h] && h !== now) go(h, 1); });
const h = location.hash.slice(1); fit(); go(F[h] ? h : 'scan', F[h] ? 1 : 0); document.fonts?.ready.then(wires); requestAnimationFrame(tick);
