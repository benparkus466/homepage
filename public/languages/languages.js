const $ = s => document.querySelector(s), get = async (u, d) => { try { return await (await fetch(u)).json(); } catch { return d; } }, NS = n => document.createElementNS('http://www.w3.org/2000/svg', n), n1 = x => Math.round(x * 10) / 10;
const [D, LAND, VOICE] = await Promise.all([get('words.json'), get('land.json', []), get('sounds.json', {})]);
const L = D.langs, HUE = ['#1f4bff', '#e2401f', '#00935a', '#c98a00', '#a13bd1'], REST = '#8a8a8a', NONE = '#c4c4c4', still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const KNOWN = ['English', 'German', 'Dutch', 'Swedish', 'Danish', 'Icelandic', 'Gothic', 'Latin', 'French', 'Spanish', 'Catalan', 'Portuguese', 'Italian', 'Romanian', 'Irish', 'Welsh', 'Breton (Treger)', 'Gaulish', 'Russian', 'Ukrainian', 'Polish', 'Czech', 'Bulgarian', 'Serbo-Croatian', 'Old Church Slavonic', 'Lithuanian', 'Latvian', 'Greek', 'Ancient Greek', 'Armenian', 'Albanian', 'Persian', 'Pashto', 'Northern Kurdish', 'Ossetic (Iron)', 'Vedic Sanskrit', 'Hindi', 'Urdu', 'Bengali', 'Marathi', 'Punjabi', 'Nepali', 'Sinhalese', 'Hittite', 'Tocharian B'];
const at = n => L.findIndex(l => l[0] === n), BRANCH = ['Germanic', 'Italic', 'Celtic', 'Balto-Slavic', 'Hellenic', 'Indo-Iranic'], many = n => n.toLocaleString('en'), ago = t => t < 25 ? 'Today' : `${many(Math.round(t / 50) * 50)} years ago`;
const S = { word: 'water', me: at('English'), base: at('English'), root: null, t: 0, view: 'tree', show: innerWidth < 960 ? 'known' : 'all', zoom: 0 }; S.me = -1;

// ================================================================ the word
let rows, main, color, order; // rows of the word, main row per language, colour per root
function setWord(w) {
  S.word = w; S.root = null; rows = D.words[w]; main = {}; const c = {};
  for (const r of rows) main[r[0]] ??= r; for (const i in main) if (inTree.has(+i)) c[main[i][4]] = (c[main[i][4]] || 0) + 1;
  order = Object.entries(c).filter(([r]) => r >= 0).sort((a, b) => b[1] - a[1]); color = {}; order.forEach(([r, n], i) => color[r] = i < 5 && n > 1 ? HUE[i] : REST);
}
const hue = r => r === undefined || r < 0 ? NONE : color[r] || REST, short = s => { s = s.split(/\s*[\/,;~|]\s*/)[0].replace(/\s*\([^)]*\)/g, ''); return s.length > 15 ? s.slice(0, 14) + '…' : s; };
const voice = i => VOICE[S.word]?.[i];

// ================================================================ the tree
const inTree = new Set(); let whole;
(function read() { const go = x => x.length === 2 ? (inTree.add(x[0]), { l: x[0], a: x[1], n: 1, x: L[x[0]][3] }) : (() => { const k = x[0].map(go), n = k.reduce((s, c) => s + c.n, 0); return { k, a: x[1], r: x[2], p: x[3], n, x: k.reduce((s, c) => s + c.x * c.n, 0) / n }; })(); whole = go(D.tree); const sort = x => { if (x.k) { x.k.sort((a, b) => a.x - b.x); x.k.forEach(sort); } }; sort(whole); })();
const prune = keep => { const go = x => { if (!x.k) return keep(x.l) ? { ...x } : null; const k = x.k.map(go).filter(Boolean); return !k.length ? null : k.length === 1 ? k[0] : { ...x, k }; }; return go(whole); };
let T, tips, nodes, geo, MAX = 8116; // MAX: how far back the picture goes
function tree() {
  T = S.show === 'all' ? prune(() => true) : S.show === 'known' ? prune(i => KNOWN.includes(L[i][0]) || i === S.me) : prune(i => L[i][1] === S.show); tips = []; nodes = [];
  const walk = (x, up) => { x.up = up; nodes.push(x); if (x.k) { x.k.forEach(c => walk(c, x)); x.u = (x.k[0].u + x.k.at(-1).u) / 2; x.m = x.k.reduce((s, c) => s + c.m, 0); } else { x.u = tips.length; x.m = 1; tips.push(x); } }; walk(T, null);
  MAX = BRANCH.includes(S.show) ? T.a : 8116; const r = $('#t'); r.max = Math.ceil(MAX / 50) * 50; S.t = Math.min(S.t, MAX); r.value = r.max - S.t; $('#when').textContent = ago(S.t);
}
// Which root did an ancestor use? The simplest guess (Fitch 1971).
function guess() {
  const down = x => { if (!x.k) { const r = main[x.l]?.[4]; x.s = r >= 0 ? new Set([r]) : null; x.c = r >= 0 ? { [r]: 1 } : {}; return; } x.k.forEach(down); x.c = {}; for (const k of x.k) for (const r in k.c) x.c[r] = (x.c[r] || 0) + k.c[r]; const v = x.k.map(k => k.s).filter(Boolean); if (!v.length) { x.s = null; return; } const both = {}; for (const s of v) for (const r of s) both[r] = (both[r] || 0) + 1; const m = Math.max(...Object.values(both)); x.s = new Set(Object.keys(both).filter(r => both[r] === m).map(Number)); };
  const up = x => { x.g = !x.s ? undefined : x.up && x.s.has(x.up.g) ? x.up.g : [...x.s].sort((a, b) => (x.c[b] || 0) - (x.c[a] || 0))[0]; x.k?.forEach(up); }; down(T); up(T);
}
function draw() {
  const fig = $('#fig'), W = fig.clientWidth, round = W >= 700, N = tips.length; guess();
  let H, P, line, R0, C, fs, gap = .2, ang;
  const svg = NS('svg');
  if (round) {
    const room = N > 100 ? 150 : 165; H = Math.min(W, 1060); C = [W / 2, H / 2]; R0 = H / 2 - room; const top = -Math.PI / 2; ang = u => top + gap / 2 + (Math.PI * 2 - gap) * (u + .5) / N; const step = (Math.PI * 2 - gap) * R0 / N; fs = Math.min(15, Math.max(9.5, step * .92));
    const rad = a => 14 + (R0 - 14) * (1 - a / MAX); P = (u, a) => [C[0] + rad(a) * Math.cos(ang(u)), C[1] + rad(a) * Math.sin(ang(u))]; geo = { round, C, rad, R0, inv: r => Math.max(0, Math.min(MAX, MAX * (1 - (r - 14) / (R0 - 14)))) };
    line = (x, y) => { const p = P(x.u, x.a), q = P(y.u, x.a), e = P(y.u, y.a), r = rad(x.a); return `M${n1(p[0])} ${n1(p[1])}A${n1(r)} ${n1(r)} 0 0 ${y.u > x.u ? 1 : 0} ${n1(q[0])} ${n1(q[1])}L${n1(e[0])} ${n1(e[1])}`; };
  } else {
    const row = 27, x1 = W * .42; H = N * row + 30; fs = 15; const X = a => 4 + (x1 - 10) * (1 - a / MAX), Y = u => 26 + (u + .5) * row; P = (u, a) => [X(a), Y(u)]; geo = { round, X, H, x1 }; line = (x, y) => `M${n1(X(x.a))} ${n1(Y(x.u))}V${n1(Y(y.u))}H${n1(X(y.a))}`;
  }
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', `Family tree with the word for “${S.word}”`);
  const paths = nodes.filter(x => x.up).map(x => `<path class="br${x.up.p < 50 && x.k && x.up.up !== undefined && weak(x) ? ' un' : ''}" stroke="${hue(x.g)}" d="${line(x.up, x)}"/>`).join('');
  const leads = tips.filter(x => x.a > 60).map(x => { const p = P(x.u, x.a), q = P(x.u, 0); return `<path class="lead" d="M${n1(p[0])} ${n1(p[1])}L${n1(q[0])} ${n1(q[1])}"/>`; }).join('');
  const label = tips.map((x, i) => {
    const r = main[x.l], w = r ? short(r[1]) : '', flip = round && Math.cos(ang(x.u)) < 0, q = P(x.u, 0), d = round ? ang(x.u) * 180 / Math.PI + (flip ? 180 : 0) : 0, tf = round ? `translate(${n1(C[0] + (R0 + 7) * Math.cos(ang(x.u)))} ${n1(C[1] + (R0 + 7) * Math.sin(ang(x.u)))}) rotate(${n1(d)})` : `translate(${n1(geo.x1)} ${n1(q[1])})`;
    const a = `<tspan class="w" fill="${r ? hue(r[4]) : NONE}">${w || '–'}</tspan>`, b = `<tspan class="n">${L[x.l][0]}${voice(x.l) ? ' ▸' : ''}</tspan>`;
    return `<g class="tip${L[x.l][4] ? ' old' : ''}" data-i="${x.l}" tabindex="0" role="button" aria-label="${L[x.l][0]}, ${w}" transform="${tf}">${round ? '' : `<rect x="-6" y="-13" width="${W - geo.x1}" height="26" fill="transparent"/>`}<text font-size="${n1(fs)}" dy=".34em" text-anchor="${flip ? 'end' : 'start'}">${flip ? `${b}  ${a}` : `${a}  ${b}`}</text></g>`;
  }).join('');
  svg.innerHTML = `<defs><clipPath id="cut">${round ? `<circle cx="${C[0]}" cy="${C[1]}" r="${R0}"/>` : `<rect x="0" y="0" width="${W}" height="${H}"/>`}</clipPath></defs>${leads}<g class="faint">${paths}</g><g clip-path="url(#cut)">${paths}<path class="way" id="way" d=""/></g><g id="marks"></g>` + (round ? [1, 2, 3, 4, 5].map(k => k * (MAX > 5000 ? 2000 : MAX > 2500 ? 1000 : MAX > 1200 ? 500 : 200)).filter(a => a < MAX * .85).map(a => `<text class="tick" text-anchor="middle" x="${C[0]}" y="${n1(C[1] - geo.rad(a) + 4)}">${many(a)}</text>`).join('') + `<circle id="ring" cx="${C[0]}" cy="${C[1]}" r="${R0}"/><circle id="grip" cx="${C[0]}" cy="${C[1] - R0}" r="9"/><text class="age" id="age" text-anchor="middle" x="${C[0]}" y="0"></text>` : [0, MAX > 5000 ? 4000 : MAX > 2500 ? 2000 : 1000, 8000].filter(a => a < MAX).map(a => `<text class="tick" text-anchor="${a ? 'start' : 'end'}" x="${n1(geo.X(a) - (a ? 2 : -4))}" y="12">${a ? many(a) : 'now'}</text>`).join('') + `<line id="ring" x1="0" x2="0" y1="18" y2="${H}"/>`) + label;
  fig.replaceChildren(svg); geo.line = line; geo.P = P; time(S.t); pick();
  if (round) { const move = e => { const b = svg.getBoundingClientRect(), k = W / b.width; setT(geo.inv(Math.hypot((e.clientX - b.left) * k - C[0], (e.clientY - b.top) * k - C[1]))); }; const g = $('#grip'); g.style.touchAction = 'none'; svg.onpointerdown = e => { if (e.target.closest('.tip') || (e.pointerType === 'touch' && e.target !== g)) return; stop(); svg.setPointerCapture(e.pointerId); move(e); svg.onpointermove = move; }; svg.onpointerup = svg.onpointercancel = () => svg.onpointermove = null; }
}
const weak = x => x.p < 50; // a group found in fewer than half of the trees
const alive = t => nodes.filter(x => x.up && x.up.a > t && x.a <= t);
function time(t) {
  if (S.view !== 'tree') return; const cut = $('#cut').firstElementChild, ring = $('#ring'), now = alive(t);
  if (geo.round) { const r = geo.rad(t); cut.setAttribute('r', r + .5); ring.setAttribute('r', r); ring.style.display = t < 25 ? 'none' : ''; $('#grip').setAttribute('cy', geo.C[1] - r); const a = $('#age'); a.textContent = t < 25 ? '' : ago(t); a.setAttribute('y', geo.C[1] - r - 16); for (const k of document.querySelectorAll('#fig .tick')) k.style.opacity = Math.abs(+k.getAttribute('y') - 4 - geo.C[1] + r) < 34 ? 0 : 1; }
  else { const x = geo.X(t); cut.setAttribute('width', x + .5); ring.setAttribute('x1', x); ring.setAttribute('x2', x); ring.style.display = t < 25 ? 'none' : ''; }
  $('#marks').innerHTML = t < 25 ? '' : now.map(x => { const p = geo.P(x.u, t); return `<circle class="mark" cx="${n1(p[0])}" cy="${n1(p[1])}" r="${n1(3 + Math.sqrt(x.m) * .9)}" fill="${hue(x.g)}"/>`; }).join('');
  for (const g of document.querySelectorAll('#fig .tip')) { const x = tips.find(x => x.l == g.dataset.i); g.classList.toggle('off', t >= 25 && x.a + 25 < t); }
}
const line = i => { const a = []; for (let x = tips.find(t => t.l === i); x; x = x.up) a.push(x); return a; };
function pick() {
  for (const g of document.querySelectorAll('#fig .tip')) { const i = +g.dataset.i; g.classList.toggle('me', i === S.me || (S.me >= 0 && i === S.base)); g.classList.toggle('dim', S.root !== null && main[i]?.[4] !== S.root); }
  for (const g of document.querySelectorAll('#fig .spot')) g.style.opacity = S.root !== null && main[g.dataset.i]?.[4] !== S.root ? .15 : 1;
  if (S.view === 'tree') { let d = ''; if (S.me >= 0 && S.me !== S.base) { const a = line(S.me), b = line(S.base), m = a.find(x => b.includes(x)); if (m) for (const p of [a, b]) for (const x of p) { if (x === m) break; d += geo.line(x.up, x); } } $('#way').setAttribute('d', d); }
}

// ================================================================ the map
const rd = Math.PI / 180, cone = (() => { const a = 36 * rd, b = 60 * rd, t = p => Math.tan(Math.PI / 4 + p / 2), n = Math.log(Math.cos(a) / Math.cos(b)) / Math.log(t(b) / t(a)), F = Math.cos(a) * t(a) ** n / n; return (lon, lat) => { const r = F / t(Math.max(-20, lat) * rd) ** n, h = n * (lon - 45) * rd; return [r * Math.sin(h), r * Math.cos(h)]; }; })();
const ZOOM = [['Everything', -14, 90, 14, 62], ['Europe', -11, 34, 36, 63], ['Iran and India', 40, 92, 8, 44]];
function frame([, a, b, c, d], W, H) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (let i = 0; i <= 12; i++) for (const p of [[a + (b - a) * i / 12, c], [a + (b - a) * i / 12, d], [a, c + (d - c) * i / 12], [b, c + (d - c) * i / 12]]) { const [x, y] = cone(...p); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } H ||= Math.min(W * 1.15, W * (y1 - y0) / (x1 - x0)); const k = Math.min(W / (x1 - x0), H / (y1 - y0)), ox = (W - k * (x1 - x0)) / 2, oy = (H - k * (y1 - y0)) / 2; return { H, p: (lon, lat) => { const [x, y] = cone(lon, lat); return [ox + (x - x0) * k, oy + (y - y0) * k]; } }; }
const coast = p => LAND.map(r => { let s = ''; for (let i = 0; i < r.length; i += 2) { const [x, y] = p(r[i] / 100, r[i + 1] / 100); s += (i ? 'L' : 'M') + n1(x) + ' ' + n1(y); } return s + 'Z'; }).join('');
let clip = 0; const world = (p, W, H) => { const id = 'c' + clip++; return `<defs><clipPath id="${id}"><rect width="${W}" height="${H}"/></clipPath></defs><path class="land" fill-rule="evenodd" clip-path="url(#${id})" d="${coast(p)}"/>`; };
function chart() {
  const fig = $('#fig'), W = fig.clientWidth, { H, p } = frame(ZOOM[S.zoom], W, 0), svg = NS('svg'), fs = W < 700 ? 12 : 14, box = [];
  svg.setAttribute('viewBox', `0 0 ${W} ${n1(H)}`); const set = new Set(S.show === 'all' ? inTree : tips.map(t => t.l)), all = [...set].map(i => ({ i, q: p(L[i][3], L[i][2]) })).filter(({ q: [x, y] }) => x > 0 && x < W && y > 0 && y < H), rank = i => i === S.me ? -2 : KNOWN.includes(L[i][0]) ? 0 : L[i][4] ? 2 : 1;
  const free = b => !box.some(c => b[0] < c[2] && b[2] > c[0] && b[1] < c[3] && b[3] > c[1]); all.sort((a, b) => rank(a.i) - rank(b.i)); let tags = '';
  for (const { i, q: [x, y] } of all) box.push([x - 3, y - 3, x + 3, y + 3]);
  for (const { i, q: [x, y] } of all) { const r = main[i]; if (!r) continue; const w = short(r[1]), wd = w.length * fs * .56 + 4; for (const [tx, an, b] of [[x + 8, 'start', [x + 6, y - fs / 2, x + 8 + wd, y + fs / 2]], [x - 8, 'end', [x - 8 - wd, y - fs / 2, x - 6, y + fs / 2]]]) if (b[0] > 0 && b[2] < W && free(b)) { box.push(b); tags += `<text class="tag" font-size="${fs}" x="${n1(tx)}" y="${n1(y)}" dy=".34em" text-anchor="${an}" fill="${hue(r[4])}">${w}</text>`; break; } }
  svg.innerHTML = world(p, W, H) + all.reverse().map(({ i, q: [x, y] }) => `<circle class="spot tip" data-i="${i}" tabindex="0" role="button" aria-label="${L[i][0]}" cx="${n1(x)}" cy="${n1(y)}" r="${i === S.me ? 8 : 5}" fill="${hue(main[i]?.[4])}"><title>${L[i][0]}, ${main[i] ? short(main[i][1]) : 'no word'}</title></circle>`).join('') + `<g pointer-events="none">${tags}</g>`;
  const z = document.createElement('div'); z.className = 'zoom'; z.innerHTML = ZOOM.map((v, k) => `<button data-z="${k}" aria-pressed="${k === S.zoom}">${v[0]}</button>`).join(''); fig.replaceChildren(z, svg); pick();
}

// ================================================================ the card
const from = r => { const [f, l, g, b] = D.roots[r]; return { form: f || 'unknown', lang: b ? `borrowed from ${l || 'another language'}` : l, gloss: g }; };
function card() {
  const n = tips.length, seen = order.slice(0, 5).filter(([, k]) => k > 1), rest = order.slice(seen.length).reduce((s, [, k]) => s + k, 0); let h = `<h2>${S.word}</h2>`;
  if (S.t < 25) h += `<ul class="roots">${seen.map(([r, k]) => { const f = from(r); return `<li><button data-r="${r}" aria-pressed="${S.root == r}"><i style="background:${hue(+r)}"></i><span><b>${f.form}</b> <small>${f.lang}</small></span><span>${k}</span></button></li>`; }).join('')}${rest ? `<li><button disabled><i style="background:${REST}"></i><span>Other roots</span><span>${rest}</span></button></li>` : ''}</ul>`;
  else { const a = alive(S.t).sort((x, y) => y.m - x.m), b = a.filter(x => x.m > 1); h += `<p>${ago(S.t)} the ancestors of these ${n} languages were ${a.length === 1 ? 'a single language' : `still ${a.length} languages`}.</p><ul class="then">${b.slice(0, 7).map(x => { const l = []; (function f(y) { y.k ? y.k.forEach(f) : l.push(y.l); })(x); const o = KNOWN.map(at).filter(i => l.includes(i)), s = [...new Set([...o, ...l])].slice(0, 3).map(i => L[i][0]); return `<li>${s.join(', ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''} were one language.</li>`; }).join('')}</ul>`; }
  if (S.me >= 0 && S.t < 25) {
    const r = main[S.me], l = L[S.me], more = rows.filter(x => x[0] === S.me).slice(1), v = voice(S.me); h += `<div id="one"><h3>${l[0]}</h3>`;
    if (r) { const f = r[4] >= 0 ? from(r[4]) : null, c = r[4] >= 0 ? order.find(o => o[0] == r[4])?.[1] : 0; h += `<p class="big" style="color:${hue(r[4])}">${r[1]}${r[2] ? `<small lang="">${r[2]}</small>` : ''}</p>${r[3] ? `<p class="ipa">[${r[3]}]</p>` : ''}${v ? `<button class="go" data-say>Listen</button><p class="quiet">Read by <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(v[3].replace(/ /g, '_'))}">${v[1]}</a>, ${v[2]}</p><p id="lost" hidden>The recording cannot be loaded right now.</p>` : ''}${f ? `<p>${f.lang.startsWith('borrowed') ? 'B' + f.lang.slice(1) : 'From ' + f.lang} <b>${f.form}</b>${f.gloss ? ` “${f.gloss}”` : ''}. ${c > 1 ? `Words from this root are used in ${c} of 159 languages.` : 'No other language here uses this root.'}</p>` : ''}${more.length ? `<p class="quiet">Also ${more.map(x => x[1]).join(', ')}.</p>` : ''}`; } else h += '<p>No word for this meaning has come down to us.</p>';
    const T0 = whole, up = i => { const a = []; (function f(x) { if (!x.k) return x.l === i; if (x.k.some(f)) { a.push(x); return true; } return false; })(T0); return a; }, m = S.base !== S.me ? up(S.me).find(x => up(S.base).includes(x)) : null;
    h += `<div class="cmp"><label>Compared with <select id="base">${[...inTree].sort((a, b) => L[a][0].localeCompare(L[b][0])).map(i => `<option value="${i}"${i === S.base ? ' selected' : ''}>${L[i][0]}</option>`).join('')}</select></label>${m ? `<p>They were last one language about <b>${many(Math.round(m.a / 100) * 100)} years ago</b>.</p><p class="quiet">Most of the trees put it between ${many(Math.round(m.r[0] / 100) * 100)} and ${many(Math.round(m.r[1] / 100) * 100)} years ago.${m.p < 50 ? ' Which branch split off first is not known.' : ''}</p>` : ''}</div></div>`;
  } else if (S.t < 25) h += `<p class="quiet">Click a language to see its word${VOICE[S.word] ? ' and to hear it' : ''}.</p>`;
  if (VOICE[S.word] && S.t < 25) h += `<button class="go" id="all">${chain ? 'Stop' : 'Hear them one after another'}</button>`;
  $('#card').innerHTML = h; const m = $('#mini'), r = main[S.me]; m.hidden = !(S.me >= 0 && S.t < 25); m.innerHTML = m.hidden ? '' : `<b style="color:${hue(r?.[4])}">${r ? short(r[1]) : '–'}</b> <span>${L[S.me][0]}</span> <u>More</u>`;
}

// ================================================================ voices
const player = new Audio(); let chain = 0;
const say = (w, i) => { const v = VOICE[w]?.[i]; if (!v) return Promise.resolve(); const f = encodeURIComponent(v[3].replace(/ /g, '_')); player.src = `https://upload.wikimedia.org/wikipedia/commons/transcoded/${v[0]}/${f}/${f}.mp3`; return new Promise(ok => { player.onended = ok; player.onerror = () => { const p = $('#lost'); if (p) p.hidden = false; ok(); }; player.play().catch(ok); }); };
async function tour() { if (chain) { chain = 0; player.pause(); card(); return; } const me = chain = Date.now(), list = S.view === 'map' || S.show !== 'all' ? tips.map(t => t.l).filter(voice) : tips.map(t => t.l).filter(voice); for (const i of list) { if (chain !== me) return; S.me = i; if (S.view === 'map') chart(); pick(); card(); await say(S.word, i); await new Promise(f => setTimeout(f, 220)); } if (chain === me) { chain = 0; card(); } }

// ================================================================ controls
const quiet = () => { if (chain) { chain = 0; player.pause(); } };
const paint = () => { $('#time').style.display = S.view === 'tree' ? '' : 'none'; S.view === 'tree' ? draw() : chart(); card(); };
function setT(t) { S.t = t < 25 ? 0 : t; $('#t').value = $('#t').max - S.t; $('#when').textContent = ago(S.t); time(S.t); card(); }
const LIST = Object.keys(VOICE).length ? Object.keys(VOICE) : ['three', 'water', 'name', 'night', 'heart', 'hand', 'tooth', 'dog', 'fish', 'star'];
function menu() { $('#words').innerHTML = LIST.map(w => `<button data-w="${w}" aria-pressed="${w === S.word}">${w}</button>`).join('') + `<select id="more" aria-label="All 170 words"><option value="">All 170 words</option>${Object.keys(D.words).sort().map(w => `<option${w === S.word && !LIST.includes(w) ? ' selected' : ''}>${w}</option>`).join('')}</select>`; }
const choose = w => { quiet(); setWord(w); menu(); setT(0); paint(); };
$('#words').onclick = e => { if (e.target.dataset.w) { choose(e.target.dataset.w); $(`#words [data-w="${S.word}"]`).focus({ preventScroll: true }); } }; $('#words').onchange = e => { if (e.target.value) choose(e.target.value); };
$('#views').onclick = e => { const v = e.target.dataset.v; if (!v) return; stop(); S.view = v; if (v === 'map') { S.t = 0; $('#t').value = $('#t').max; $('#when').textContent = 'Today'; } for (const b of $('#views').children) b.setAttribute('aria-pressed', b.dataset.v === v); paint(); };
$('#show').innerHTML = [['all', `all ${inTree.size} languages`], ['known', 'the best known']].concat(BRANCH.map(b => [b, `${b} only`])).map(([v, t]) => `<option value="${v}"${v === S.show ? ' selected' : ''}>${t}</option>`).join(''); $('#show').onchange = e => { quiet(); S.show = e.target.value; tree(); paint(); };
const select = i => { quiet(); S.me = i; if (S.t) setT(0); if (S.view === 'map') chart(); pick(); card(); say(S.word, i); };
$('#mini').onclick = () => $('#one').scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
$('#fig').onclick = e => { const z = e.target.dataset?.z, g = e.target.closest('[data-i]'); if (z !== undefined) { S.zoom = +z; chart(); } else if (g) select(+g.dataset.i); }; $('#fig').onkeydown = e => { const g = e.target.closest?.('[data-i]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(+g.dataset.i); } };
$('#card').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'all') tour(); else if (b.dataset.say !== undefined) say(S.word, S.me); else if (b.dataset.r) { S.root = S.root === +b.dataset.r ? null : +b.dataset.r; pick(); card(); } }; $('#card').onchange = e => { if (e.target.id === 'base') { S.base = +e.target.value; if (S.view === 'tree' && !tips.some(t => t.l === S.base)) { S.show = 'all'; $('#show').value = 'all'; tree(); draw(); } pick(); card(); } };
let run = 0; const stop = () => { cancelAnimationFrame(run); run = 0; $('#play').textContent = 'Play'; }; function play(ms) { stop(); quiet(); const t0 = performance.now(); $('#play').textContent = 'Stop'; const f = t => { const k = Math.min(1, (t - t0) / ms); setT(MAX * (1 - k)); if (k < 1) run = requestAnimationFrame(f); else stop(); }; run = requestAnimationFrame(f); }
$('#play').onclick = () => run ? stop() : play(12000); $('#t').oninput = e => { stop(); quiet(); setT(e.target.max - e.target.value); };
let w0 = innerWidth; addEventListener('resize', () => { if (w0 !== innerWidth) { w0 = innerWidth; paint(); } });

// ================================================================ sound rules
const LAW = [
  ['Latin and English', ['Latin', 'English'], 'Latin kept the old consonants here. In the language from which English and German come, they changed some 2,500 years ago. Jacob Grimm described the pattern in 1822, and it is named after him.', [
    ['p', 'f', [['*p*iscis', '*f*ish', 'fish'], ['*p*ēs', '*f*oot', 'foot'], ['*p*ater', '*f*ather']]], ['t', 'th', [['*t*rēs', '*th*ree', 'three'], ['*t*enuis', '*th*in'], ['*t*ū', '*th*ou']]], ['c', 'h', [['*c*or', '*h*eart', 'heart'], ['*c*ornū', '*h*orn'], ['*c*entum', '*h*undred']]], ['d', 't', [['*d*uo', '*t*wo', 'two'], ['*d*ēns', '*t*ooth', 'tooth'], ['*d*ecem', '*t*en']]], ['g', 'k', [['*g*enū', '*k*nee'], ['*g*enus', '*k*in'], ['a*g*er', 'a*c*re']]]]],
  ['English and German', ['English', 'German'], 'German went through a second change, roughly 1,500 to 1,200 years ago. English did not take part in it.', [
    ['t', 'z, ss', [['*t*wo', '*z*wei', 'two'], ['*t*ooth', '*Z*ahn', 'tooth'], ['wa*t*er', 'Wa*ss*er', 'water']]], ['p', 'pf, f', [['a*pp*le', 'A*pf*el'], ['shee*p*', 'Scha*f*'], ['*p*i*p*e', '*Pf*ei*f*e']]], ['k', 'ch', [['ma*k*e', 'ma*ch*en'], ['wee*k*', 'Wo*ch*e'], ['mil*k*', 'Mil*ch*']]], ['d', 't', [['*d*ay', '*T*ag'], ['*d*oor', '*T*ür'], ['re*d*', 'ro*t*']]], ['th', 'd', [['*th*ree', '*d*rei', 'three'], ['*th*in', '*d*ünn'], ['bro*th*er', 'Bru*d*er']]]]],
  ['Latin and its daughters', ['Latin', 'Italian', 'Spanish', 'French'], 'The daughters of Latin each found their own way with the same groups of sounds. The Latin words stand in the form from which the later ones come.', [
    ['ct', '', [['no*ct*em', 'no*tt*e', 'no*ch*e', 'nu*it*', 'night'], ['o*ct*ō', 'o*tt*o', 'o*ch*o', 'hu*it*'], ['la*ct*em', 'la*tt*e', 'le*ch*e', 'la*it*']]], ['cl, pl', '', [['*cl*āvem', '*chi*ave', '*ll*ave', '*cl*ef'], ['*pl*ēnum', '*pi*eno', '*ll*eno', '*pl*ein'], ['*pl*uviam', '*pi*oggia', '*ll*uvia', '*pl*uie']]], ['f', '', [['*f*acere', '*f*are', '*h*acer', '*f*aire'], ['*f*arīnam', '*f*arina', '*h*arina', '*f*arine'], ['*f*olia', '*f*oglia', '*h*oja', '*f*euille']]]]],
  ['West and east', ['Latin', 'Lithuanian', 'Russian', 'Vedic Sanskrit'], 'The old language had a sound close to k that became a kind of s in the east. Latin wrote it with the letter c. Linguists used to divide the whole family by this one sound.', [
    ['c', 's, š, ś', [['*c*entum', '*š*imtas', '*s*to', '*ś*atám', '', 'hundred'], ['de*c*em', 'de*š*imt', 'dé*s*jat’', 'dá*ś*a', '', 'ten'], ['o*c*tō', 'a*š*tuonì', 'vó*s*em’', 'a*ṣ*ṭáu', '', 'eight']]]]]
];
let pair = 0; function laws() {
  $('#pairs').innerHTML = LAW.map((l, i) => `<button data-p="${i}" aria-pressed="${i === pair}">${l[0]}</button>`).join(''); const [, who, text, rules] = LAW[pair], b = s => s.replace(/\*([^*]+)\*/g, '<b>$1</b>');
  $('#law').className = who.length === 2 ? 'two' : ''; $('#law').innerHTML = `<p>${text}</p>` + rules.map(([a, z, list]) => `<div class="rule"><h3>${a}${z ? ` <span>→ ${z}</span>` : ''}</h3><table><tr>${who.map(w => `<th scope="col">${w}</th>`).join('')}${list[0][who.length + 1] ? '<th></th>' : ''}</tr>${list.map(r => `<tr>${who.map((w, i) => { const m = r[who.length], ok = m && VOICE[m]?.[at(w)]; return `<td>${ok ? `<button data-m="${m}" data-l="${at(w)}" title="Listen">${b(r[i])}</button>` : b(r[i])}</td>`; }).join('')}${r[who.length + 1] ? `<td class="g">${r[who.length + 1]}</td>` : ''}</tr>`).join('')}</table></div>`).join('');
}
$('#pairs').onclick = e => { if (e.target.dataset.p) { pair = +e.target.dataset.p; laws(); $(`#pairs [data-p="${pair}"]`).focus({ preventScroll: true }); } }; $('#law').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { quiet(); say(b.dataset.m, b.dataset.l); } };

// ================================================================ the first home
const HOME = [
  ['The steppe', 'About 6,000 to 6,500 years ago', 'Herders north of the Black Sea and the Caspian Sea spread the language with their wagons and horses.', 'Ancient DNA shows that many people moved from there into Europe about 5,000 years ago. Most branches also share words for the wheel and the axle, and the oldest wheels are not much more than 5,500 years old.', 'Hittite was spoken in Anatolia, but the people there show hardly any ancestry from the steppe.', [46, 48], [[[46, 48], [30, 53], [12, 51]], [[46, 48], [66, 47], [76, 29]], [[46, 48], [70, 54], [87, 46]], [[46, 48], [30, 44], [34, 40]]]],
  ['Anatolia', 'About 8,000 to 9,500 years ago', 'The first farmers took the language along when they spread out from what is now Turkey.', 'Farming did reach Europe from there, and the farmers came with it. A computer study from 2012 also pointed to this place.', 'Later people from the steppe changed the population of Europe once more. The shared words for wheels would be far too old.', [33, 38.5], [[[33, 38.5], [22, 41], [10, 49]], [[33, 38.5], [20, 38], [-3, 40]], [[33, 38.5], [55, 37], [75, 28]]]],
  ['South of the Caucasus', 'About 8,100 years ago', 'The language began between Anatolia and Iran. One group later went north to the steppe, and from there to Europe.', 'This fits the dates in the tree on this page. People from this area are among the ancestors of both the steppe herders and the Anatolians.', 'The dates are disputed, and other studies of the same kind of data arrive at the time of the steppe.', [43, 38], [[[43, 38], [40, 39.5], [33, 39.5]], [[43, 38], [58, 35], [75, 28]], [[43, 38], [50, 43], [46, 48]], [[46, 48], [30, 53], [12, 51]], [[46, 48], [70, 54], [87, 46]]]]
];
function homes() {
  $('#homes').innerHTML = HOME.map(([n, y, a, pro, con, o, ways]) => { const W = 480, { H, p } = frame(['', -10, 92, 16, 60], W, 300), pt = q => p(...q).map(n1), [x, y0] = pt(o); return `<article><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${n} as the first home, with the routes from there">${world(p, W, H)}${ways.map(w => { const [a, b, c] = w.map(pt), d = Math.atan2(c[1] - b[1], c[0] - b[0]), h = s => `${n1(c[0] - 11 * Math.cos(d + s))} ${n1(c[1] - 11 * Math.sin(d + s))}`; return `<path d="M${a}Q${b} ${c}M${h(.5)}L${c}L${h(-.5)}" fill="none" stroke="#1f4bff" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`; }).join('')}<circle cx="${x}" cy="${y0}" r="13" fill="#1f4bff"/></svg><h3>${n}</h3><p class="y">${y}</p><p>${a}</p><p><b>For it.</b> ${pro}</p><p><b>Against it.</b> ${con}</p></article>`; }).join('');
}
$('#voices ul').innerHTML = Object.entries(VOICE).flatMap(([w, v]) => Object.entries(v).map(([i, r]) => `<li><a href="https://commons.wikimedia.org/wiki/${'File:' + encodeURIComponent(r[3].replace(/ /g, '_'))}">${L[i][0]}, ${w}</a>. ${r[1]}, ${r[2]}</li>`)).join('');
const seen = decodeURIComponent(location.hash.slice(1)); setWord(D.words[seen] ? seen : 'water'); menu(); tree(); paint(); laws(); homes(); if (!still) play(4200);
