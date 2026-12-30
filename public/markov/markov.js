const ko = document.documentElement.lang === 'ko', say = (en, kr) => ko ? kr : en;   // both languages stand side by side here; /ko/markov/ is the Korean page
const $ = s => document.querySelector(s), A = '#1f4bff', B = '#ff5a1f', calm = matchMedia('(prefers-reduced-motion:reduce)').matches, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), pc = (x, d = 0) => (100 * x).toFixed(d) + '%';

// ================================================================ the examples
// s: names, P: chances, at: places on the picture, from: where the two halves start
const web = (L, n = L.length) => L.map(l => L.map((_, j) => .15 / n + (l.includes(j) ? .85 / l.length : 0)));
const K = {
  weather: { n: say('Weather', '날씨'), s: say(['Sunny', 'Cloudy', 'Rainy'], ['맑음', '흐림', '비']), P: [[.70, .25, .05], [.30, .40, .30], [.20, .45, .35]], at: [[.22, .27], [.78, .27], [.5, .76]], from: [0, 2], t: say('Each dot is one place on Earth. Tomorrow’s weather depends only on today’s. The blue half starts in the sun, the orange half in the rain.', '점 하나가 지구의 한 곳입니다. 내일 날씨는 오늘 날씨에만 달려 있습니다. 파란 절반은 맑은 날에서, 주황 절반은 비 오는 날에서 출발합니다.') },
  letters: { n: say('Pushkin’s letters', '푸시킨의 글자'), s: say(['Vowel', 'Consonant'], ['모음', '자음']), P: [[.128, .872], [.663, .337]], at: [[.25, .5], [.75, .5]], from: [0, 1], t: say('Each dot reads a Russian poem letter by letter. After a vowel there is almost always a consonant. These are the chances that Markov counted in 1913.', '점마다 러시아 시를 한 글자씩 읽습니다. 모음 다음에는 거의 언제나 자음이 옵니다. 마르코프가 1913년에 센 확률입니다.') },
  doors: { n: say('Two rooms', '두 방'), s: say(['Room A', 'Room B'], ['A방', 'B방']), P: [[0, 1], [1, 0]], at: [[.25, .5], [.75, .5]], from: [0, 1], t: say('Everybody changes rooms at every step, so the halves swap for ever. Give Room A a small chance to stay, 5% is enough, and the swinging dies out. The table below has that number.', '모두가 매번 방을 옮기므로 두 절반은 영원히 자리를 맞바꿉니다. A방에 머물 확률을 조금만 주면, 5%면 충분한데, 흔들림이 잦아듭니다. 이 숫자는 아래 표에서 바꿀 수 있습니다.') },
  ruin: { n: say('Gambler’s ruin', '도박꾼의 파산'), s: say(['Broke', '1 coin', '2 coins', '3 coins', '4 coins'], ['빈털터리', '1개', '2개', '3개', '4개']), P: [[1, 0, 0, 0, 0], [.5, 0, .5, 0, 0], [0, .5, 0, .5, 0], [0, 0, .5, 0, .5], [0, 0, 0, 0, 1]], at: [[.12, .27], [.31, .75], [.5, .27], [.69, .75], [.88, .27]], from: [1, 3], t: say('Heads wins a coin, tails loses one. The game ends at nothing or at four coins, and nobody leaves these two places again. Here the start is never forgotten.', '앞면이면 동전 하나를 따고 뒷면이면 하나를 잃습니다. 빈털터리가 되거나 네 개를 모으면 게임이 끝나고, 아무도 그 두 자리를 다시 떠나지 않습니다. 여기서는 출발점이 결코 잊히지 않습니다.') },
  pages: { n: say('Web pages', '웹 페이지'), s: say(['News', 'Shop', 'Blog', 'Maps', 'Forum'], ['뉴스', '쇼핑', '블로그', '지도', '게시판']), P: web([[1, 2], [0], [0, 4], [0, 1], [2, 0]]), at: [[.5, .17], [.87, .43], [.73, .83], [.27, .83], [.13, .43]], from: [3, 1], t: say('Each dot is a reader who follows a link at random and now and then jumps to any page. The more readers a page holds in the long run, the higher it ranks. That was the first idea behind Google.', '점 하나가 독자 한 명입니다. 링크를 아무거나 따라가다가 가끔 아무 페이지로나 건너뜁니다. 오래 지났을 때 독자가 많이 머무는 페이지일수록 순위가 높습니다. 구글의 첫 아이디어입니다.') }
};

// ================================================================ the calculation
let k, P, n, N = innerWidth < 700 ? 600 : 1000, dots = [], step = 0, th = [], seen = [], long = [], on = false;
const mul = v => P[0].map((_, j) => v.reduce((s, x, i) => s + x * P[i][j], 0)), tv = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / 2, unit = i => P.map((_, j) => +(i === j));
function study() {
  let a = unit(k.from[0]), b = unit(k.from[1]); th = [[a, b]]; for (let i = 0; i < 400; i++) { a = mul(a); b = mul(b); th.push([a, b]); }
  const settle = v => { let u = v; for (let i = 0; i < 20000; i++) { u = mul(v); if (tv(u, v) < 1e-9) return [u, true]; v = u; } return [v.map((x, i) => (x + mul(v)[i]) / 2), false]; };
  const [x, p] = settle(a), [y, q] = settle(b); long = [x, y]; const same = tv(x, y) < .005, when = th.findIndex(([a, b]) => tv(a, b) < .01), list = v => k.s.map((s, i) => [v[i], s]).filter(q => q[0] >= .005).sort((a, b) => b[0] - a[0]).map(q => `${q[1]} ${pc(q[0])}`).join(', ');
  $('#say').innerHTML = !p || !q ? say('This chain never settles. The two halves keep changing places, and only their average over time stays the same.', '이 사슬은 결코 가라앉지 않습니다. 두 절반이 계속 자리를 바꾸고, 시간에 대한 평균만 그대로입니다.')
    : same ? say(`<b>The start is forgotten${when > 0 ? ` after ${when} ${when === 1 ? 'step' : 'steps'}` : ''}.</b> From then on the halves differ by less than 1%, and both end at the same mixture. ${list(x)}.`, `<b>${when > 0 ? `${when}걸음 만에 ` : ''}출발점이 잊힙니다.</b> 그때부터 두 절반의 차이는 1%보다 작고, 둘 다 같은 비율로 끝납니다. ${list(x)}.`)
    : say(`<b>The start matters for ever.</b> Blue ends as ${list(x)}. Orange ends as ${list(y)}.`, `<b>출발점이 영원히 남습니다.</b> 파란 쪽의 끝은 ${list(x)}. 주황 쪽의 끝은 ${list(y)}.`);
}
function setP(i, j, v) {
  const r = P[i], o = 1 - r[j], w = 1 - v; if (v === r[j]) return;
  for (let m = 0; m < n; m++) if (m !== j) r[m] = o > 1e-9 ? r[m] * w / o : w / (n - 1); r[j] = v; study(); table(i, j); chart(); bars();
}

// ================================================================ the walkers
let W = 1, H = 1, R = 60, C = [], cd = 3, T0 = 0; const cv = $('#cv'), g = cv.getContext('2d'), DUR = 1050;
function size() {
  cv.style.height = innerWidth <= 820 ? (n === 2 ? '66vw' : '') : n === 2 ? 'min(460px,60vh)' : ''; const r = cv.getBoundingClientRect(), q = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * q; cv.height = H * q; g.setTransform(q, 0, 0, q, 0, 0); C = k.at.map(([x, y]) => [x * W, y * H]);
  R = 150; for (let i = 0; i < n; i++) { R = Math.min(R, H * .5 - Math.abs(C[i][1] - H / 2) - 50, W * .5 - Math.abs(C[i][0] - W / 2) - 2); for (let j = 0; j < i; j++) R = Math.min(R, Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1]) * (n === 2 ? .29 : .325)); }
  cd = (R - 3) / Math.sqrt(N); for (const d of dots) { [d.x, d.y] = slot(d); d.go = null; }
}
const slot = d => { const r = cd * Math.sqrt(d.k + .5), a = d.k * 2.399963; return [C[d.s][0] + r * Math.cos(a), C[d.s][1] + r * Math.sin(a)]; };
function rank() { const q = P.map(() => []); for (const d of dots) q[d.s].push(d); for (const l of q) l.sort((a, b) => a.o - b.o).forEach((d, i) => d.k = i); }
function start() { step = 0; dots = Array.from({ length: N }, (_, i) => ({ c: i % 2, s: k.from[i % 2], k: 0, o: Math.random(), x: 0, y: 0 })); rank(); for (const d of dots) [d.x, d.y] = slot(d); seen = [tally()]; note(); }
const tally = () => { const t = [P.map(() => 0), P.map(() => 0)]; for (const d of dots) t[d.c][d.s] += 2 / N; return t; };
function walk(t) {
  for (const d of dots) { let u = Math.random(), j = 0; while (j < n - 1 && (u -= P[d.s][j]) >= 0) j++; while (!P[d.s][j]) j--; d.f = d.s; d.o = d.s === j ? d.k : 5000 + Math.random(); d.s = j; }
  rank(); for (const d of dots) { const [x, y] = slot(d), b = d.f === d.s ? [(d.x + x) / 2, (d.y + y) / 2] : bend(d.f, d.s); d.go = [d.x, d.y, b[0] + (Math.random() - .5) * R * .35, b[1] + (Math.random() - .5) * R * .35, x, y, t + Math.random() * DUR * .25, d.f === d.s ? DUR * .4 : DUR * .6]; }
  step++; seen.push(tally()); note(); T0 = t; go();
}
// The middle point that bends the way from i to j
const bend = (i, j) => { const [a, b] = C[i], [c, d] = C[j], f = n === 2 ? .42 : .3; return [(a + c) / 2 + (d - b) * f, (b + d) / 2 - (c - a) * f]; };
const curve = (a, b, c, t) => (1 - t) * (1 - t) * a + 2 * t * (1 - t) * b + t * t * c;

// ================================================================ the picture
let hot = null, hits = [];
function arrows() {
  hits = []; g.lineCap = 'butt'; const mid = [C.reduce((s, c) => s + c[0], 0) / n, C.reduce((s, c) => s + c[1], 0) / n];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const p = P[i][j], me = hot && hot[0] === i && hot[1] === j; if (p < .0495 && !me) continue; const w = 1 + 9 * p, col = me ? '#111' : '#c9c9c9'; g.strokeStyle = g.fillStyle = col; g.lineWidth = w; let lx, ly;
    if (i === j) {
      let a = Math.atan2(C[i][1] - mid[1], C[i][0] - mid[0]); if (n === 5 && k.at[i][0] === .5) a = -Math.PI / 2; const up = Math.sin(a) < 0, q = up ? -Math.PI / 2 : Math.PI / 2, r = 15, qq = n === 2 ? -Math.PI / 2 : q, X = C[i][0], Y = C[i][1] + Math.sin(qq) * (R + r * .62);
      g.beginPath(); g.arc(X, Y, r, qq - 2.2, qq + 2.2); g.stroke(); lx = X; ly = Y + Math.sin(qq) * (r + w / 2 + 12);
    } else {
      const [a, b] = C[i], [e, f] = C[j], [u, v] = bend(i, j); let s = 0, t = 1; while (Math.hypot(curve(a, u, e, s) - a, curve(b, v, f, s) - b) < R + 5) s += .01; const tip = 7 + w; while (Math.hypot(curve(a, u, e, t) - e, curve(b, v, f, t) - f) < R + 5) t -= .01; let h = t; const tx = curve(a, u, e, t), ty = curve(b, v, f, t); while (h > s && Math.hypot(curve(a, u, e, h) - tx, curve(b, v, f, h) - ty) < tip) h -= .01;
      g.beginPath(); for (let q = 0; q <= 16; q++) { const z = s + (h - s) * q / 16; g.lineTo(curve(a, u, e, z), curve(b, v, f, z)); } g.stroke(); const hx = curve(a, u, e, h), hy = curve(b, v, f, h), L = Math.hypot(tx - hx, ty - hy) || 1, nx = (hy - ty) / L * tip * .55, ny = (tx - hx) / L * tip * .55; g.beginPath(); g.moveTo(tx, ty); g.lineTo(hx + nx, hy + ny); g.lineTo(hx - nx, hy - ny); g.fill();
      const z = s + (h - s) * (cv.clientWidth < 520 ? .32 : .5); lx = curve(a, u, e, z); ly = curve(b, v, f, z);
    }
    hits.push([lx, ly, i, j]);
  }
}
function labels() {
  g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [x, y, i, j] of hits) { const s = pc(P[i][j]), me = hot && hot[0] === i && hot[1] === j; g.font = '500 14px "IBM Plex Mono",Consolas,monospace'; const w = g.measureText(s).width + 12; g.fillStyle = me ? '#111' : '#fff'; g.fillRect(x - w / 2, y - 11, w, 22); g.fillStyle = me ? '#fff' : '#111'; g.fillText(s, x, y + 1); }
  g.font = '700 18px "Helvetica Neue",Helvetica,Arial,sans-serif'; g.fillStyle = '#111';
  for (let i = 0; i < n; i++) { const w = g.measureText(k.s[i]).width; g.fillStyle = 'rgba(255,255,255,.86)'; g.fillRect(C[i][0] - w / 2 - 6, C[i][1] - 13, w + 12, 26); g.fillStyle = '#111'; g.fillText(k.s[i], C[i][0], C[i][1] + 1); }
}
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
function draw(t) {
  g.clearRect(0, 0, W, H); arrows(); g.strokeStyle = '#111'; g.lineWidth = 1; for (const [x, y] of C) { g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); }
  let busy = false; const r = Math.max(.9, cd * .47), Z = [[], []];
  for (const d of dots) { if (d.go) { const [a, b, u, v, x, y, t0, len] = d.go, q = clamp((t - t0) / len, 0, 1), e = ease(q); d.x = curve(a, u, x, e); d.y = curve(b, v, y, e); if (q === 1) d.go = null; else busy = true; } Z[d.c].push(d); }
  Z.forEach((l, c) => { g.fillStyle = c ? B : A; g.beginPath(); for (const d of l) { g.moveTo(d.x + r, d.y); g.arc(d.x, d.y, r, 0, 7); } g.fill(); }); labels(); return busy;
}
let raf = 0, seenAt = true; const go = () => { raf ||= requestAnimationFrame(tick); };
function tick(t) { raf = 0; if (on && seenAt && t - T0 > DUR) { walk(t); if (step >= 200) run(false); } const b = draw(t); if (b || on) go(); }
new IntersectionObserver(E => { seenAt = E[0].isIntersecting; go(); }).observe(cv);

// ================================================================ numbers beside it
function bars() {
  const [a, b] = seen[seen.length - 1], same = tv(...long) < .005;
  $('#bars').innerHTML = k.s.map((s, i) => `<div><span>${s}</span><span class="bar"><i style="transform:scaleX(${a[i]})"></i><i style="transform:scaleX(${b[i]})"></i>${same ? `<u style="left:${long[0][i] * 100}%;top:-3px;height:28px"></u>` : `<u style="left:${long[0][i] * 100}%;top:-3px;height:13px"></u><u style="left:${long[1][i] * 100}%;top:12px;height:13px"></u>`}</span><b>${pc((a[i] + b[i]) / 2)}</b></div>`).join('') + `<p class="key"><s style="background:var(--a)"></s><span>${say('Blue half', '파란 절반')}</span><s style="background:var(--b)"></s><span>${say('Orange half', '주황 절반')}</span><q></q><span>${say('Long run', '긴 시간 뒤')}</span></p>`;
}
function chart() {
  const M = Math.max(12, step + 2), x = i => 34 + (344 * i) / M, y = v => 8 + 88 * (1 - v), pts = seen.map(([a, b], i) => [x(i), y(tv(a, b))]);
  $('#gap').innerHTML = [0, .5, 1].map(v => `<path d="M34 ${y(v)}H380" stroke="#e6e6e6"/><text x="28" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('') + `<path fill="none" stroke="#999" stroke-width="1.5" d="M${th.slice(0, M + 1).map(([a, b], i) => x(i) + ' ' + y(tv(a, b)).toFixed(1)).join('L')}"/>` + pts.map(([a, b]) => `<circle cx="${a}" cy="${b.toFixed(1)}" r="${M > 60 ? 1.6 : 3}" fill="#111"/>`).join('') + `<text x="34" y="114">${say('Step 0', '0걸음')}</text><text x="378" y="114" text-anchor="end">${M}</text>`;
}
function note() { $('#n').textContent = step; bars(); chart(); cv.setAttribute('aria-label', say(`${N} dots after ${step} steps: `, `점 ${N}개, ${step}걸음 뒤: `) + k.s.map((s, i) => `${s} ${pc((seen[step]?.[0][i] + seen[step]?.[1][i]) / 2)}`).join(', ')); }
function table(i, j) {
  const box = $('#table'); if (i === undefined) box.innerHTML = `<table><tr><th>${say('From', '출발')}</th>${k.s.map(s => `<th>${say('to ' + s, '→ ' + s)}</th>`).join('')}</tr>${P.map((r, a) => `<tr><td>${k.s[a]}</td>${r.map((v, b) => `<td><input type="number" min="0" max="100" step="1" data-a="${a}" data-b="${b}" aria-label="${say(`${k.s[a]} to ${k.s[b]}, percent`, `${k.s[a]}에서 ${k.s[b]}, 퍼센트`)}"></td>`).join('')}</tr>`).join('')}</table>`;
  for (const e of box.querySelectorAll('input')) if (e !== document.activeElement) e.value = +(100 * P[e.dataset.a][e.dataset.b]).toFixed(1);
}
$('#table').oninput = e => { const v = +e.target.value; if (e.target.value === '' || isNaN(v)) return; setP(+e.target.dataset.a, +e.target.dataset.b, clamp(v / 100, 0, 1)); go(); }; $('#table').onfocusout = () => setTimeout(table, 0, 0);

// ================================================================ controls
const run = v => { on = v; $('#play').textContent = v ? say('Pause', '멈춤') : step ? say('Go on', '계속') : say('Start', '시작'); T0 = v ? performance.now() - DUR : T0; go(); };
function open(id) {
  k = K[id]; P = k.P.map(r => [...r]); n = P.length; C = k.at.map(() => [0, 0]); on = false; hot = null; $('#what').textContent = k.t; $('#tabs').innerHTML = Object.entries(K).map(([i, q]) => `<button data-i="${i}" aria-pressed="${i === id}">${q.n}</button>`).join('');
  study(); start(); size(); table(); run(false);
}
$('#tabs').onclick = e => { const i = e.target.dataset.i; if (i) { open(i); $(`#tabs [data-i=${i}]`).focus({ preventScroll: true }); run(true); } };
$('#play').onclick = () => run(!on); $('#one').onclick = () => { run(false); walk(performance.now()); $('#play').textContent = say('Go on', '계속'); }; $('#again').onclick = () => { start(); run(false); };
const find = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let m = null, q = e.pointerType === 'touch' ? 34 : 24; for (const h of hits) { const d = Math.hypot(h[0] - x, h[1] - y); if (d < q) { q = d; m = h; } } return m && [m[2], m[3]]; }; let hold = null;
cv.onpointerdown = e => { const h = find(e); if (h) { hold = [e.clientX, P[h[0]][h[1]]]; hot = h; cv.setPointerCapture(e.pointerId); go(); } };
cv.onpointermove = e => { if (hold) setP(...hot, clamp(Math.round(100 * (hold[1] + (e.clientX - hold[0]) / 260)) / 100, 0, 1)); else { const h = find(e); if (String(h) === String(hot)) return; hot = h; cv.classList.toggle('grab', !!h); } go(); };
cv.onpointerup = cv.onpointercancel = e => { hold = null; if (e.pointerType === 'touch') hot = null; go(); }; cv.onpointerleave = () => { if (!hold) { hot = null; go(); } };
let ww = innerWidth; addEventListener('resize', () => { if (innerWidth !== ww) { ww = innerWidth; size(); go(); } });
open('weather'); document.fonts?.ready.then(go);

// ================================================================ the poem
{
  const V = 'аеёиоуыэюяй', isL = c => /[а-яё]/.test(c) && c !== 'ъ' && c !== 'ь'; let s = null, i = 0, c = [0, 0, 0], last = null, live = false, line = [], pts = [];
  const show = (max = 9) => { $('#poem').innerHTML = '<div>' + line.slice(-max).map(l => [...l].map(q => V.includes(q.toLowerCase()) ? `<b>${q}</b>` : q.replace('<', '&lt;')).join('')).join('\n') + '</div>'; };
  const put = () => { $('#c0').textContent = c[0].toLocaleString('en'); $('#c1').textContent = c[1].toLocaleString('en'); $('#c2').textContent = c[2].toLocaleString('en'); $('#c3').textContent = c[1] ? pc(c[2] / c[1], 1) : ''; $('#c4').textContent = c[0] > c[1] ? pc((c[1] - c[2]) / (c[0] - c[1]), 1) : ''; };
  const plot = () => { const w = Math.max(300, $('#share').clientWidth || 640), x = q => 40 + (w - 40) * q / 20000, y = v => 10 + 130 * (.6 - v) / .3; $('#share').setAttribute('viewBox', `0 0 ${w} 170`); $('#share').innerHTML = [.3, .4, .5, .6].map(v => `<path d="M40 ${y(v)}H${w}" stroke="#e6e6e6"/><text x="33" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join('') + `<path d="M40 ${y(.4319)}H${w}" stroke="#111" stroke-dasharray="3 4"/><text x="${w}" y="${y(.4319) - 7}" text-anchor="end">${say('Markov, 43.2% vowels', '마르코프, 모음 43.2%')}</text>` + (pts.length ? `<path fill="none" stroke="${A}" stroke-width="2" d="M${pts.map(([q, v]) => x(q).toFixed(1) + ' ' + y(clamp(v, .28, .62)).toFixed(1)).join('L')}"/>` : '') + `<text x="40" y="164">${say('0 letters', '0글자')}</text><text x="${w}" y="164" text-anchor="end">20,000</text>`; };
  const eat = m => { while (m > 0 && c[0] < 20000 && i < s.length) { const q = s[i++]; if (q === '\n') line.push(''); else line[line.length - 1] += q; const l = q.toLowerCase(); if (!isL(l)) continue; const v = V.includes(l); c[0]++; if (v) { c[1]++; if (last) c[2]++; } last = v; m--; if (c[0] % (c[0] < 400 ? 10 : 100) === 0) pts.push([c[0], c[1] / c[0]]); } if (line.length > 40) line = line.slice(-12); };
  const loop = () => { if (!live) return; eat(c[0] < 300 ? 3 : c[0] < 1500 ? 14 : 45); show(); put(); plot(); if (c[0] >= 20000 || i >= s.length) { live = false; $('#read').textContent = say('Count again', '다시 세기'); } else requestAnimationFrame(loop); };
  const load = async () => s ??= await (await fetch(new URL('onegin.txt', import.meta.url))).text();
  $('#read').onclick = async () => { await load(); if (live) { live = false; $('#read').textContent = say('Go on', '계속'); return; } if (c[0] >= 20000) { i = 0; c = [0, 0, 0]; last = null; pts = []; line = ['']; } live = true; if (calm) { eat(1e9); } $('#read').textContent = say('Pause', '멈춤'); loop(); };
  plot(); new IntersectionObserver(async (E, o) => { if (!E[0].isIntersecting) return; o.disconnect(); await load(); if (i) return; const first = s.split('\n').slice(0, 9); line = first; show(); line = ['']; }, { rootMargin: '300px' }).observe($('#onegin'));
}

// ================================================================ the writer
{
  let book = '', txt = '', m = 3, live = false, L = 0, best = 0; const out = $('#out'), esc = q => q.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  // What comes next after the last m letters, counted in the book on the spot
  const next = () => { let q = m ? txt.slice(-m) : ''; const t = new Map(); let s = 0; while (true) { if (!q) { for (let i = 0; i < book.length; i++) t.set(book[i], (t.get(book[i]) || 0) + 1); s = book.length; break; } for (let i = book.indexOf(q); i >= 0; i = book.indexOf(q, i + 1)) { const c = book[i + q.length]; if (c === undefined) break; t.set(c, (t.get(c) || 0) + 1); s++; } if (s) break; q = q.slice(1); } return [[...t].sort((a, b) => b[1] - a[1]), s, q]; };
  let zero = null; const look = () => m ? next() : zero ??= next();
  const add = c => { txt += c; L++; while (L && !book.includes(txt.slice(-L))) L--; best = Math.max(best, L); };
  function paint() {
    const [t, s, q] = look(), a = txt.slice(-900), h = q ? a.slice(0, -q.length) : a; out.innerHTML = `<span>${esc(h)}${q ? `<mark>${esc(q)}</mark>` : ''}</span>`; const top = t.slice(0, innerWidth < 700 ? 7 : 14);
    $('#next').innerHTML = `<p>${q ? say(`<b>“${esc(q.replace(/ /g, '␣'))}”</b> stands ${s.toLocaleString('en')} ${s === 1 ? 'time' : 'times'} in the book. Next comes`, `책에 <b>“${esc(q.replace(/ /g, '␣'))}”</b> 자리가 ${s.toLocaleString('en')}곳 있습니다. 그다음에 오는 글자`) : say('Without memory, only the frequency of the letters counts', '기억이 없으면 글자의 빈도만 남습니다')}</p><div>${top.map(([c, v]) => `<button data-c="${esc(c).replace(/"/g, '&quot;')}" aria-label="${say(`Write ${c === ' ' ? 'a space' : esc(c)}`, `${c === ' ' ? '빈칸' : esc(c)} 쓰기`)}"><i style="height:${Math.max(2, 46 * v / s)}px"></i>${c === ' ' ? '␣' : esc(c)}<small>${pc(v / s)}</small></button>`).join('')}</div>`;
    $('#copy').innerHTML = txt.length > 30 ? best > Math.max(24, m * 3) ? say(`Longest piece copied word for word from the book, <b>${best} letters</b>. With a long memory the chain mostly repeats what it has read.`, `책을 그대로 베낀 가장 긴 부분은 <b>${best}글자</b>입니다. 기억이 길면 사슬은 읽은 것을 거의 그대로 되풀이합니다.`) : say(`Longest piece copied word for word from the book, <b>${best} letters</b>.`, `책을 그대로 베낀 가장 긴 부분은 <b>${best}글자</b>입니다.`) : '';
  }
  const roll = () => { const [t, s] = look(); let u = Math.random() * s; for (const [c, v] of t) if ((u -= v) < 0) return c; return t[0][0]; };
  const seed = () => { const i = book.indexOf('. ', Math.random() * book.length * .9 | 0) + 2; txt = book.slice(i, i + 8); L = best = 0; }, run2 = v => { live = v; $('#go').textContent = v ? say('Pause', '멈춤') : say('Write', '쓰기'); if (v) beat(); };
  function beat() { if (!live) return; for (let i = 0; i < (calm ? 300 : 2); i++) add(roll()); paint(); if (calm || txt.length > 6000) return run2(false); setTimeout(beat, 34); }
  const word = say(['none', '1 letter'], ['없음']); const memo = () => $('#memo').textContent = word[m] || m + say(' letters', '글자');
  $('#mem').oninput = e => { m = +e.target.value; memo(); best = L = 0; if (book) paint(); }; memo();
  const load = async () => { if (!book) { book = await (await fetch(new URL('alice.txt', import.meta.url))).text(); seed(); paint(); } };
  $('#go').onclick = async () => { await load(); run2(!live); }; $('#wipe').onclick = async () => { await load(); run2(false); seed(); paint(); };
  $('#next').onclick = e => { const b = e.target.closest('button'); if (b) { run2(false); add(b.dataset.c); paint(); } };
  $('#own').oninput = e => { const v = e.target.value.replace(/\s+/g, ' ').trim(); if (v.length < 200) return; book = v.slice(0, 2e6); zero = null; run2(false); seed(); if (txt.length < 8) txt = book.slice(0, 8); paint(); };
  new IntersectionObserver((E, o) => { if (E[0].isIntersecting) { o.disconnect(); load(); } }, { rootMargin: '300px' }).observe($('#write'));
}
