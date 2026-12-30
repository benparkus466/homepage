const ko = document.documentElement.lang === 'ko', say = (en, kr) => ko ? kr : en;   // both languages stand side by side here; /ko/myths/ is the Korean page
const { S, P } = await import(ko ? './data-ko.js?v=1' : './data.js?v=1');
const R = await (await fetch(new URL('refs.json', import.meta.url))).json(), $ = (s, e = document) => e.querySelector(s), list = $('#list'), still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const erf = x => { const t = 1 / (1 + .3275911 * Math.abs(x)), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x); return x < 0 ? -y : y; };
const ahead = d => 50 * (1 + erf(d / 2));                       // chance that a random treated person beats a random untreated one: Φ(d/√2)
const num = x => Math.abs(x) >= 1 || x === 0 ? Math.round(x).toLocaleString('en') : String(+x.toFixed(2)), minus = s => String(s).replace('-', '−');

// 1,000 people as dots: first scattered at random, then sorted so that the groups can be compared
function dots(cv, n, k) {
  const cols = n === 1000 ? 40 : 10, rows = n / cols, W = cv.clientWidth, s = W / cols, d = devicePixelRatio || 1, H = s * rows;
  cv.width = W * d; cv.height = H * d; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.scale(d, d);
  const from = [...Array(n).keys()]; let a = 7 + k; for (let i = n - 1; i > 0; i--) { a = a * 16807 % 2147483647; const j = a % (i + 1); [from[i], from[j]] = [from[j], from[i]]; }
  const t0 = performance.now(), T = 1100, wait = 700, r = s * (n === 1000 ? .34 : .36);
  const draw = t => {
    const u = still ? 1 : Math.min(1, Math.max(0, (t - t0 - wait) / T)), e = u * u * (3 - 2 * u); g.clearRect(0, 0, W, H);
    for (let i = n - 1; i >= 0; i--) { const f = from[i], x = (f % cols) * (1 - e) + (i % cols) * e, y = (f / cols | 0) * (1 - e) + (i / cols | 0) * e; g.fillStyle = i < k ? '#d22f27' : '#cfcfcf'; g.beginPath(); g.arc((x + .5) * s, (y + .5) * s, r, 0, 7); g.fill(); }
    if (u < 1) requestAnimationFrame(draw);
  }; draw(t0);
}
const bell = (d, w = 220, h = 74) => {
  const sx = x => (x + 3) / 6.8 * w, c = m => { let s = ''; for (let x = -3; x <= 3.8; x += .1) s += (s ? 'L' : 'M') + sx(x).toFixed(1) + ' ' + (h - 2 - Math.exp(-((x - m) ** 2) / 2) * (h - 6)).toFixed(1); return s; };
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${c(0)}L${w} ${h}L0 ${h}Z" fill="#dcdcdc"/><path d="${c(d)}" fill="none" stroke="#d22f27" stroke-width="2.5"/><path d="M0 ${h}H${w}" stroke="#999"/></svg>`;
};
const seen = new IntersectionObserver(E => E.forEach(e => { if (e.isIntersecting) { seen.unobserve(e.target); dots(e.target, +e.target.dataset.n, +e.target.dataset.k); } }), { threshold: .3 });
const V = {
  dots: v => `<div class="groups${v.b === undefined ? ' one' : ''}">${[[v.la, v.a], [v.lb, v.b]].filter(x => x[1] !== undefined).map(([l, k]) => `<div><b>${k}<small>${say(`of ${v.n.toLocaleString('en')}`, `${v.of || '명'} / ${v.n.toLocaleString('en')}${v.of || '명'}`)}</small></b><p>${l}<span>${v.w}</span></p><canvas data-n="${v.n}" data-k="${k}" role="img" aria-label="${say(`${k} of ${v.n}`, `${v.n} 중 ${k}`)}"></canvas></div>`).join('')}</div>`,
  bars: v => v.rows.map(([l, x, hi]) => `<div class="row"><p><span>${l}</span><b>${v.unit === '%' ? num(x) + '%' : num(x) + (v.unit ? (/^[가-힣]/.test(v.unit) ? '' : ' ') + v.unit.split(' ')[0] : '')}</b></p><div class="bar${hi || v.rows.length === 1 ? ' hi' : ''}"><i style="width:${x / v.max * 100}%"></i></div></div>`).join(''),
  ratio: v => {
    const W = 560, x = q => (q - 30) / 140 * W, h = 74, H = v.rows.length * h + 46;
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${say('Cases for every 100 in the comparison group', '비교 집단 100명당 수')}"><text x="${x(100)}" y="13" text-anchor="middle" font-size="14" class="s">${v.base} = 100</text><path d="M${x(100)} 22V${H}" stroke="#111"/>`;
    v.rows.forEach(([l, m, a, b], i) => { const y = 62 + i * h; s += `<text x="0" y="${y - 16}" font-size="15" style="paint-order:stroke;stroke:#fff;stroke-width:6">${l}</text><path d="M0 ${y + 6}H${W}" stroke="#eee"/>${a ? `<path d="M${x(a)} ${y + 6}H${x(b)}" stroke="#d22f27" stroke-width="2"/>` : ''}<circle cx="${x(m)}" cy="${y + 6}" r="7" fill="#d22f27" stroke="#fff" stroke-width="2"/><text x="${W}" y="${y - 16}" text-anchor="end" class="m" font-size="18" font-weight="500">${m}</text>`; });
    return s + '</svg>';
  },
  curve: v => v.rows.map(([y, t, d, a, b]) => `<div class="pair"><div><p>${y}<span>${t}</span></p><b>${Math.round(ahead(d))}%</b><em>${a === undefined ? '' : say(`between ${Math.round(ahead(a))} and ${Math.round(ahead(b))}%, `, `${Math.round(ahead(a))}~${Math.round(ahead(b))}%, `)}${say('effect', '효과 크기')} ${minus(d)}</em></div>${bell(d)}</div>`).join('') + `<p class="note">${say('The number says how often the person with the treatment is ahead when two people are picked at random. A coin gives 50%. Grey is the group without the treatment, red the group with it.', '아무나 두 사람을 골랐을 때 처치를 받은 쪽이 앞설 확률입니다. 동전 던지기는 50%입니다. 회색은 처치를 받지 않은 집단, 빨간색은 받은 집단입니다.')}</p>`,
  table: v => `<table><thead><tr>${v.head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${v.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`
};
const ref = k => { const [a, y, t, j, d] = R[k]; return `<li>${a}, ${y}. <a href="https://doi.org/${d}" target="_blank" rel="noopener">${t}</a>. ${j}</li>`; };
const quest = m => m.q ? `<p>${m.q.t}</p><div class="num"><span>${(m.q.max + m.q.min) / 2 % 1 && m.q.step === 1 ? Math.round((m.q.max + m.q.min) / 2) : num2((m.q.max + m.q.min) / 2, m.q)}</span><small>${m.q.unit}</small></div><input type="range" aria-label="${say('Your guess', '내 추측')}" min="${m.q.min}" max="${m.q.max}" step="${m.q.step}" value="${(m.q.max + m.q.min) / 2}"><button class="go">${say('Show the result', '결과 보기')}</button>`
  : `<p>${say('Do you think this is true?', '이 말이 맞다고 생각하세요?')}</p><button class="go" data-a="yes">${say('Yes', '네')}</button><button class="go" data-a="no">${say('No', '아니요')}</button><button class="go" data-a="unsure">${say('Not sure', '모르겠어요')}</button>`;
function num2(x, q) { return minus(q.step < 1 ? (+x).toFixed(q.step < .1 ? 2 : 1) : String(Math.round(x))); }
function said(m, g) {
  if (g === undefined) return '';
  if (!m.q) return say({ yes: 'You said yes. ', no: 'You said no. ', unsure: 'You were not sure. ' }, { yes: '맞다고 답했습니다. ', no: '아니라고 답했습니다. ', unsure: '모르겠다고 답했습니다. ' })[g] + say(['The studies say no.', 'The studies say only a little.', 'Researchers still argue about it.'], ['연구 결과는 아니라고 합니다.', '연구 결과는 조금만 맞다고 합니다.', '연구자들은 아직 논쟁하고 있습니다.'])[m.v];
  const q = m.q, u = q.unit === '%' ? '%' : '', lo = q.lo ?? q.ans, off = g < lo ? lo - g : g > q.ans ? g - q.ans : 0, near = off <= (q.max - q.min) * .05, range = q.lo ? say(`${q.lo} to ${q.ans}`, `${q.lo}~${q.ans}`) : num2(q.ans, q) + u;
  if (ko) return `추측은 <b>${num2(g, q)}${q.u}</b>, 답은 <b>${q.lo ? range : num2(q.ans, q)}${q.u}</b>입니다.${near ? ' 거의 맞혔습니다.' : ''}`;
  return `You said <b>${num2(g, q)}${u}</b>. The answer is <b>${range}</b>${q.unit && !u && !/^(of|per) /.test(q.unit) ? ' ' + q.unit : ''}.${near ? ' That was close.' : ''}`;
}
let tab = 's', all = false; const state = {};
const items = () => tab === 's' ? S : P;
function draw() {
  list.innerHTML = items().map(m => `<article id="${m.id}" class="v${m.v}"><h2><button aria-expanded="false"><span class="c">${m.c}</span></button></h2><p class="tag">${m.tag}</p><div class="body"></div></article>`).join('');
  for (const m of items()) if (state[m.id]) $('#' + m.id).classList.add('done');
}
function fill(m) {
  const el = $('#' + m.id), b = $('.body', el), g = state[m.id];
  if (!g) {
    b.innerHTML = `<div class="ask">${quest(m)}</div>`; const i = $('input', b);
    if (i) i.oninput = () => $('.num span', b).textContent = num2(i.value, m.q);
    b.querySelectorAll('.go').forEach(x => x.onclick = () => { state[m.id] = { g: i ? +i.value : x.dataset.a }; fill(m); $('h2 button', el).focus({ preventScroll: true }); }); return;
  }
  const s = said(m, g.g);
  b.innerHTML = `<div class="res"><div class="vis">${s ? `<p class="said">${s}</p>` : ''}${V[m.vis.k](m.vis)}${m.vis.note ? `<p class="note">${m.vis.note}</p>` : ''}</div><div class="txt"><h3>${say('What was found', '연구 결과')}</h3><p>${m.f}</p><h3>${say('Why so many believe it', '많은 사람이 믿는 이유')}</h3><p>${m.y}</p>${m.h ? `<h3>${say('What is true', '맞는 부분')}</h3><p>${m.h}</p>` : ''}<ul class="refs">${m.r.map(ref).join('')}</ul></div></div>`;
  requestAnimationFrame(() => { el.classList.add('done'); b.querySelectorAll('canvas').forEach(c => { c.style.aspectRatio = c.dataset.n === '100' ? '1' : '1.6'; seen.observe(c); }); });
}
function open(m, on, move) {
  const el = $('#' + m.id); el.classList.toggle('open', on); $('h2 button', el).setAttribute('aria-expanded', on);
  if (on) { fill(m); history.replaceState(null, '', '#' + m.id); if (move) el.scrollIntoView({ block: 'start' }); } else { $('.body', el).innerHTML = ''; if (location.hash === '#' + m.id) history.replaceState(null, '', location.pathname); }
}
list.onclick = e => { const h = e.target.closest('h2 button'); if (!h) return; const m = items().find(x => x.id === h.closest('article').id); open(m, h.getAttribute('aria-expanded') !== 'true'); };
const sel = t => { tab = t; document.querySelectorAll('nav [data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); draw(); };
document.querySelectorAll('nav [data-t]').forEach(b => b.onclick = () => { sel(b.dataset.t); if (all) mark(); });
const mark = () => { for (const m of items()) { state[m.id] ??= {}; const el = $('#' + m.id); if (el.classList.contains('open')) fill(m); requestAnimationFrame(() => el.classList.add('done')); } };
$('#all').onclick = () => { all = true; mark(); $('#all').hidden = true; };
const go = () => { const id = location.hash.slice(1), t = S.some(m => m.id === id) ? 's' : P.some(m => m.id === id) ? 'p' : ''; if (!t) return; if (t !== tab) sel(t); open(items().find(m => m.id === id), true, true); };
draw(); go(); addEventListener('hashchange', go);
let w = innerWidth; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; document.querySelectorAll('.groups canvas').forEach(c => dots(c, +c.dataset.n, +c.dataset.k)); sim(false); });

// 400 honest studies of the same question. Only clear results (p < 0.05, in the expected direction) get printed
const cv = $('#sim'), iD = $('#i-d'), iN = $('#i-n'); let Z = [];
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.283185 * Math.random());
function sim(fresh) {
  if (fresh || !Z.length) Z = Array.from({ length: 400 }, gauss);
  const d = +iD.value, n = +iN.value, se = Math.sqrt(2 / n), cut = 1.96 * se, W = cv.clientWidth, H = cv.clientHeight, q = devicePixelRatio || 1, g = cv.getContext('2d');
  $('#o-d').textContent = d.toFixed(2); $('#o-n').textContent = n; cv.width = W * q; cv.height = H * q; g.scale(q, q); g.clearRect(0, 0, W, H);
  const lo = -1.3, hi = 2.1, X = v => (v - lo) / (hi - lo) * W, base = H - 34, r = W < 500 ? 2.6 : 3.8, bin = {}, red = []; g.font = '14px "IBM Plex Mono",monospace';
  for (const e of Z.map(z => d + z * se).sort((a, b) => a - b)) { const k = Math.round(X(e) / (r * 2.2)), j = bin[k] = (bin[k] ?? -1) + 1, p = e > cut; if (p) red.push(e); g.fillStyle = p ? '#d22f27' : '#cfcfcf'; const y = base - 6 - j * r * 2.2; if (y < 30) continue; g.beginPath(); g.arc(k * r * 2.2, y, r, 0, 7); g.fill(); }
  g.strokeStyle = '#999'; g.beginPath(); g.moveTo(0, base + .5); g.lineTo(W, base + .5); g.stroke(); g.fillStyle = '#666'; g.textAlign = 'center';
  for (const v of [-1, -.5, 0, .5, 1, 1.5, 2]) g.fillText(minus(v), X(v), H - 12);
  const line = (v, t, c, y) => { g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(X(v), y + 6); g.lineTo(X(v), base); g.stroke(); g.textAlign = v > 1.2 ? 'right' : 'left'; g.fillText(t, X(v) + (v > 1.2 ? -4 : 0), y); };
  line(d, say('truth', '진짜'), '#111', 12); const avg = red.reduce((a, b) => a + b, 0) / red.length;
  if (red.length) line(avg, say('printed', '발표'), '#d22f27', avg - d < .35 ? 30 : 12);
  $('#simt').innerHTML = red.length ? say(`<b>${red.length}</b> of 400 studies get printed. Their average is <b>${avg.toFixed(2)}</b>, the truth is <b>${d.toFixed(2)}</b>.`, `연구 400개 중 <b>${red.length}</b>개가 발표됩니다. 발표된 연구의 평균은 <b>${avg.toFixed(2)}</b>, 진짜 효과는 <b>${d.toFixed(2)}</b>입니다.`) : say('None of the 400 studies gets printed this time.', '이번에는 연구 400개 중 하나도 발표되지 않습니다.');
}
iD.oninput = iN.oninput = () => sim(false); $('#again').onclick = () => sim(true); sim(true);
