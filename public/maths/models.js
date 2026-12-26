import { T, F, refs } from './data.js?v=1';
import { D } from './demos.js?v=2';
const $ = s => document.querySelector(s), ids = Object.keys(F);
$('#refs').innerHTML = refs.map(([a, t, d]) => `<li>${a}. <a href="https://doi.org/${d}" target="_blank" rel="noopener">${t}</a></li>`).join('');

const nf = {}; for (const f of ids) { const b = nf[f] = document.createElement('button'); b.type = 'button'; b.textContent = F[f][0]; b.onclick = () => go(f); $('#uses').append(b); }
let now = null;

// The model
const cv = $('#cv'), g = cv.getContext('2d'); let S = null, d = null, dirty = true, last = 0, vis = true;
function size() { const r = cv.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1); cv.width = r.width * q; cv.height = r.height * q; g.setTransform(q, 0, 0, q, 0, 0); S.W = r.width; S.H = r.height; }
function go(id, move) {
  if (S && d.stop) d.stop(S); now = id; d = D[id]; const [name, th] = F[id];
  for (const f of ids) nf[f].setAttribute('aria-pressed', f === id);
  $('.where').innerHTML = `${name}, <b>${T[d.th][0]}</b>`; $('main h2').textContent = d.q; $('.how').textContent = d.t; $('.eq').innerHTML = d.e;
  const more = Object.keys(th).filter(t => t !== d.th); $('.also').textContent = 'Also at work: ' + more.map(t => `${T[t][0]} ${th[t]}`).join('. ') + '.';
  S = { cv, g, p: {}, say: s => { if (S.last !== s) $('#say').innerHTML = S.last = s; }, touch: () => dirty = true }; cv.setAttribute('aria-label', 'Model: ' + d.q); cv.setAttribute('role', 'img'); cv.classList.toggle('still', !d.tap); $('#say').innerHTML = '';
  const ui = $('#ui'); ui.innerHTML = '';
  if (d.o) { const [k, L, i] = d.o; S.p[k] = L[i]; const e = document.createElement('div'); e.className = 'opt'; L.forEach(l => { const b = document.createElement('button'); b.textContent = l; b.setAttribute('aria-pressed', l === S.p[k]); b.onclick = () => { S.p[k] = l; e.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); d.set?.(S, k); dirty = true; }; e.append(b); }); ui.append(e); }
  for (const [k, l, lo, hi, st, v, fm] of d.c || []) { S.p[k] = v; const e = document.createElement('label'); e.innerHTML = `${l}<output></output><input type="range" min="${lo}" max="${hi}" step="${st}" value="${v}">`; const o = e.querySelector('output'), i = e.querySelector('input'), w = () => o.textContent = fm ? fm(S.p[k]) : S.p[k]; w(); i.oninput = () => { S.p[k] = +i.value; w(); d.set?.(S, k); dirty = true; }; ui.append(e); }
  if (d.b) { const e = document.createElement('div'); e.className = 'btn'; for (const [l, f, i] of d.b) { const b = document.createElement('button'); b.textContent = l; if (i) b.id = i; b.onclick = () => f(S); e.append(b); } ui.append(e); }
  cv.style.height = d.h || ''; size(); d.init?.(S); dirty = true; if (move) { history.replaceState(null, '', '#' + id); $('#demo').scrollIntoView(); $('main h2').focus({ preventScroll: true }); }
}
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }; let down = false;
cv.onpointerdown = e => { if (!d.tap) return; down = true; cv.setPointerCapture(e.pointerId); d.tap(S, ...pos(e), true); };
cv.onpointermove = e => { if (down) d.tap(S, ...pos(e), false); };
cv.onpointerup = cv.onpointercancel = () => { if (down) d.up?.(S); down = false; };
new IntersectionObserver(E => vis = E[0].isIntersecting).observe(cv);
function tick(t) { requestAnimationFrame(tick); t /= 1000; const dt = Math.min(.05, t - last); last = t; if (!vis || !S || !(dirty || d.live)) return; const f = dirty; dirty = false; g.clearRect(0, 0, S.W, S.H); g.globalAlpha = 1; d.draw(S, t, f, dt); }
let w = innerWidth; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; go(now); });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (F[h]) go(h, 1); });
const h = location.hash.slice(1); go(F[h] ? h : 'scan', F[h] ? 1 : 0); requestAnimationFrame(tick);
