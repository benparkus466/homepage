import {solve, luck, releases, best, wake, asleep} from './model.js';
const $ = q => document.querySelector(q), {min, max, round, floor, abs} = Math, still = matchMedia('(prefers-reduced-motion:reduce)'), narrow = matchMedia('(max-width:820px)');
const ko = document.documentElement.lang === 'ko', say = (en, kr) => ko ? kr : en;   // both languages stand side by side here; /ko/sleep/ is the Korean page
const wide = s => ko ? [...s].reduce((n, c) => n + (c > 'ᄀ' ? 1.7 : 1), 0) : s.length;   // the width of a text, in letters
const MONTHS = 120, EVERY = [1, 2, 3, 4, 6, 12], clamp = (v, a, b) => min(max(v, a), b), sum = a => a.reduce((s, v) => s + v, 0);
const n1 = v => (v >= 10 ? round(v).toLocaleString('en') : (round(v * 10) / 10).toString()), some = (v, unit) => say(`${n1(v)} ${unit}${n1(v) === '1' ? '' : 's'}`, n1(v) + (unit === 'month' ? '개월' : '년'));
const tm = v => v < 9.95 ? v.toFixed(1) : round(v).toLocaleString('en');   // so many times what the budget brings today
const times = v => say(`${tm(v)} times`, `${tm(v)}배`);
const span = m => m < 23.5 ? some(round(m), 'month') : some(m / 12, 'year');
let set, rule, wait, crowd;                // the sliders, the rule for them, the sleep on average, and what sleeping brings when 0 to 100 of 100 sleep

// ---- the plate: ten years from left to right, the models upwards
function draw(box, {models, up = -1, now = MONTHS, hill = true, mark = -1}) {   // up: the month of getting up, -1 for not yet; mark: the month in which the rule gets up
  const W = box.clientWidth, H = box.clientHeight, thin = narrow.matches, side = thin ? 18 : 32, foot = 34, bar = 34, top = 34, base = H - foot - bar - 3, k = (W - (thin ? 6 : 0)) / MONTHS, {R, G} = rule, tops = best(models);
  const end = up < 0 ? now : min(up, now), high = (hill ? max(...R.slice(0, MONTHS), up < 0 ? 1 : tops[up]) * 1.16 : G(MONTHS) * 1.9), y = v => base - v / high * (base - top), f = v => v.toFixed(1), lw = max(k * .22, 1); let o = '', land = '', passed = '', others = '', later = '';
  const step = [.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find(s => high / s <= 5) ?? 10000, scale = []; for (let v = step; v < high; v += step) scale.push(v);
  for (let t = 0; t < min(now, MONTHS); t++) { const x = f((t + .5) * k), v = models[t]; if (t < end) land += `M${f(t * k - .3)} ${f(base)}V${f(y(R[t]))}H${f(t * k + k + .3)}V${f(base)}Z`;
    if (!v) continue; const line = `M${x} ${f(base)}V${f(max(y(v), 0))}`; if (up >= 0 && t > up) later += v > tops[up] ? `M${x} ${f(y(tops[up]))}V${f(max(y(v), 0))}` : ''; else if (t < end || up < 0) v >= tops[t] ? passed += line : others += line; }
  let stair = `M0 ${f(y(1))}`; for (let t = 1; t < end; t++) if (tops[t] !== tops[t - 1]) stair += `H${f((t + .5) * k)}V${f(y(tops[t]))}`; stair += `H${f(end * k)}`;
  const ink = hill ? '#fff' : '#000', cut = now * k, on = up >= 0 && up < now, a = up * k; let words = '';
  if (hill) o += `<path d="${land}"/>`;
  o += `<path d="${others}" stroke="${hill ? '#8c8c8c' : '#b5b5b5'}" stroke-width="${f(lw)}"/><path d="${passed}" stroke="${ink}" stroke-width="${f(lw)}"/><path d="${stair}" fill="none" stroke="${ink}" stroke-width="1.5"/>`;
  if (on) o += `<rect x="${f(a)}" y="${f(y(tops[up]))}" width="${f(cut - a)}" height="${f(base - y(tops[up]))}" fill="#ffd400"/><path d="${later}" stroke="#000" stroke-width="${f(lw)}"/>`;
  const put = (x, v, s, cls, more = '') => words += `<text class="${cls}" x="${f(x)}" y="${f(v)}" ${more}>${s}</text>`, halo = c => `stroke="${c}" stroke-width="7" stroke-linejoin="round" paint-order="stroke"`;
  if (on) { const t = times(tops[up]), room = wide(t) * (thin ? 9 : 12.5) + 20; if (room < cut - a && base - y(tops[up]) > 34) put(a + 10, y(tops[up]) + 27, t, 'loud', halo('#ffd400')); }
  let said = -99; if (hill && now > 12 && R[0] > 1 && end > 0) { const t = say(`Below ${tm(R[0])} times, sleep on`, `${tm(R[0])}배보다 못하면 계속 잔다`), over = Math.ceil((side + wide(t) * (thin ? 7.4 : 9)) / k), at = y(max(...R.slice(0, over))) - 12; if (at > 12 && (up < 0 || up > over)) { said = at; put(side, at, t, 'word', halo('#fff')); } }
  const free = scale.filter(v => abs(y(v) - 6 - said) > 20 && !(hill && end > 2 && v < R[Math.ceil((side + 30) / k)]) && !(on && up * k < side + 200 && v < tops[up] * 1.02));   // figures that nothing covers; the lowest one says what is counted
  const grid = scale.map(v => `<path d="M0 ${f(y(v))}H${W}" stroke="#d9d9d9"/>`).join(''); words += free.map((v, i) => `<text x="${side}" y="${f(y(v) - 6)}" ${halo('#fff')}>${i ? v.toLocaleString('en') : say(`${v.toLocaleString('en')} time${v === 1 ? '' : 's'}${thin ? '' : ' today’s best model'}`, `${thin ? '' : '오늘 최고 모델의 '}${v.toLocaleString('en')}배`)}</text>`).join('');
  if (hill && mark >= 0 && mark !== up && mark < now) { const x = (mark + .5) * k, right = x > W - 170; o += `<path d="M${f(x)} ${f(base)}V${top - 22}" stroke="#000" stroke-width="3"/>`; put(x + (right ? -9 : 9), top - 10, say('the rule gets up', '규칙은 여기서 일어난다'), 'word', `text-anchor="${right ? 'end' : 'start'}" ` + halo('#fff')); }
  const strip = (from, to, fill, c, long) => { if (to <= from) return ''; const x0 = from * k, w = (to - from) * k, t = long.find(t => wide(t) * (thin ? 7.6 : 9.2) + 14 < w - (from ? 0 : side - 10)) ?? ''; return `<rect x="${f(x0)}" y="${f(base + 3)}" width="${f(w)}" height="${bar}" fill="${fill}"/><text class="word" x="${f(x0 + (from ? 10 : side))}" y="${f(base + 3 + bar / 2 + 6)}" fill="${c}">${t}</text>`; };
  o += strip(0, end, '#000', '#fff', [say(`asleep ${span(end)}`, `${span(end)} 동안 잠`), say('asleep', '잠'), span(end)]) + (on ? strip(up, now, '#ffd400', '#000', [say('at work', '일하는 중'), '']) : '');
  if (now < MONTHS && !on) o += `<path d="M${f(cut)} ${top - 16}V${H - foot}" stroke="#000" stroke-width="2"/>`;
  box.innerHTML = `<svg role="img" aria-label="${box.closest('section').querySelector('.find').textContent}">${grid}${o}${words}${years(W, H, k, side)}</svg>`;
}
const years = (W, H, k, side) => { let o = `<text x="${side}" y="${H - 9}">${say('today', '오늘')}</text>`; for (let t = 12; t < MONTHS; t += 12) if ((!narrow.matches || t % 24 === 0) && t * k > side + 74) o += `<path d="M${(t * k).toFixed(1)} ${H - 34}v8" stroke="#000"/><text text-anchor="middle" x="${(t * k).toFixed(1)}" y="${H - 9}">${some(t / 12, 'year')}</text>`; return o; };

// ---- 1  a sleeper who keeps to the rule
const one = {box: $('#one .plate'), draws: luck(MONTHS), now: still.matches ? MONTHS : 0,
  paint() { const models = releases(rule, this.draws); draw(this.box, {models, up: wake(rule.R, best(models)), now: this.now}); },
  words() { $('#one .find').textContent = wait < .5 ? say('Waiting costs more than it brings. Get up and start today.', '기다리면 얻는 것보다 잃는 것이 많습니다. 오늘 일어나서 시작하세요.') : say(`Do no research today. Sleep for about ${span(wait)}.`, `오늘은 연구하지 마세요. 약 ${span(wait)} 동안 주무세요.`);
    $('#one .more').textContent = wait < .5 ? '' : say(`On average that brings ${tm(rule.value)} times what it brings today, even after the cost of waiting.`, `그러면 기다린 비용을 빼고도 평균적으로 오늘 시작할 때의 ${tm(rule.value)}배를 얻습니다.`); },
  run() { cancelAnimationFrame(this.raf); if (still.matches) { this.now = MONTHS; return this.paint(); } const t0 = performance.now(), f = t => { this.now = clamp(floor((t - t0) / 5200 * MONTHS), 0, MONTHS); this.paint(); if (this.now < MONTHS) this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); },
  stop() { cancelAnimationFrame(this.raf); this.now = MONTHS; }};
$('#one button').onclick = () => { one.draws = luck(MONTHS); one.run(); };

// ---- 2  the visitor sleeps, and the models come out one after another
const two = {box: $('#two .plate'), key: $('#two .big'), t: -1, up: -1, draws: luck(MONTHS), games: [],
  get models() { return releases(rule, this.draws); },
  worth(up) { const tops = best(this.models), t = up < 0 ? MONTHS : up; return up < 0 ? 0 : tops[t] * rule.q ** t; },
  get over() { return this.up >= 0 || this.t >= MONTHS; },
  paint() { const {over} = this; draw(this.box, {models: this.models, up: this.up, now: over ? MONTHS : this.t + 1, hill: over, mark: over ? wake(rule.R, best(this.models)) : -1}); },
  tell() { const {key, t, over} = this, on = t >= 0 && !over, m = on && best(this.models)[t], head = $('#two .find'), games = this.games.length, mean = i => tm(sum(this.games.map(g => g[i])) / games);
    key.textContent = t < 0 ? say('Go to bed', '잠들기') : over ? say('Sleep again', '다시 자기') : say(`Get up for ${tm(m)} times`, `${tm(m)}배에 일어나기`);
    $('#two .score').textContent = over && games > 1 ? say(`In ${games} nights you got ${mean(0)} times on average, and the rule ${mean(1)}.`, `${games}번 자는 동안 평균 ${mean(0)}배를 얻었고, 규칙은 ${mean(1)}배를 얻었습니다.`) : over ? (this.up < 0 ? '' : say(`You got up after ${span(this.up)}.`, `${span(this.up)} 만에 일어났습니다.`)) : say('If you do nothing, you sleep on.', '가만히 있으면 계속 잡니다.');
    if (t < 0) head.textContent = say('One budget, ten years. Get up when a model is good enough.', '예산은 하나, 시간은 10년입니다. 충분히 좋은 모델이 나오면 일어나세요.'); else if (on) head.textContent = say(`Month ${t}. The best model out is ${tm(m)} times as good as today’s.`, `${t}개월째입니다. 지금까지 나온 가장 좋은 모델은 오늘 모델의 ${tm(m)}배입니다.`);
    else { const [me, it] = this.games.at(-1); head.textContent = me ? say(`After the cost of waiting you got ${tm(me)} times, the rule ${tm(it)}, and starting today 1.0.`, `기다린 비용을 빼면 ${tm(me)}배를 얻었습니다. 규칙은 ${tm(it)}배, 오늘 시작했다면 1.0배입니다.`) : say(`You slept for ten years and got nothing. The rule got ${tm(it)} times.`, `10년을 자고 아무것도 얻지 못했습니다. 규칙은 ${tm(it)}배를 얻었습니다.`); } },
  next() { clearTimeout(this.clock); if (this.over) return; this.t++; if (this.t >= MONTHS) this.end(); this.tell(); this.paint(); if (!this.over) this.clock = setTimeout(() => this.next(), 320); },
  end() { this.games.push([this.worth(this.up), this.worth(wake(rule.R, best(this.models)))]); },
  press() { clearTimeout(this.clock); if (this.t < 0 || this.over) { this.t = this.up = -1; this.draws = luck(MONTHS); return this.next(); } this.up = this.t; this.end(); this.tell(); this.paint(); },
  reset() { clearTimeout(this.clock); this.t = this.up = -1; this.games = []; this.tell(); this.paint(); }};
two.key.onclick = () => two.press();

// ---- 3  a hundred people, some of them asleep
const three = {box: $('#three .plate'), at: null,
  worth(n) { const i = min(floor(n / 5), 19); return crowd[i] + (crowd[i + 1] - crowd[i]) * (n / 5 - i); },
  paint() { const {box, most} = this, W = box.clientWidth, H = box.clientHeight, thin = narrow.matches, side = thin ? 18 : 32, base = H - 34, top = 40, high = max(crowd[0], 1.6), x = n => n / 100 * W, y = v => base - v / high * (base - top), f = v => v.toFixed(1); let edge = `M0 ${base}V${f(y(crowd[0]))}`, o = '';
    for (let n = 5; n < most; n += 5) edge += `L${f(x(n))} ${f(y(crowd[n / 5]))}`; if (most) o += `<path d="${edge}L${f(x(most))} ${f(y(1))}V${base}Z"/>`; o += `<rect x="${f(x(most))}" y="${f(y(1))}" width="${f(W - x(most))}" height="${f(base - y(1))}" fill="#ffd400"/>`;
    const put = (at, v, s, cls, c, end) => `<text class="${cls}" x="${f(at)}" y="${f(v)}" fill="${c}" text-anchor="${end ? 'end' : 'start'}">${s}</text>`, n = this.at ?? most, right = x(n) > W * .62, sleepers = round(n), here = max(this.worth(n), 1), black = n < most;
    if (this.at === null) { if (most > 12) o += put(x(most) - 14, base - 18, thin ? say(`${round(most)} asleep`, `${round(most)}명 잠`) : say(`${round(most)} of 100 can sleep`, `100명 중 ${round(most)}명은 자도 된다`), 'loud', '#fff', true); if (W - x(most) > (thin ? 100 : 260)) o += put(x(most) + 14, base - 18, thin ? say(`${100 - round(most)} awake`, `${100 - round(most)}명 깸`) : most < 1 ? say('all 100 get up today', '100명 모두 오늘 일어난다') : say(`${100 - round(most)} have to stay awake`, `${100 - round(most)}명은 깨어 있어야 한다`), 'loud', '#000'); if (most > 12) o += put(side, y(crowd[0]) - 12, say(`${tm(crowd[0])} times, if you alone sleep`, `혼자만 자면 ${tm(crowd[0])}배`), 'word', '#000'); }
    else o += `<path d="M${f(x(n))} ${f(y(here))}V${base}" stroke="${black ? '#fff' : '#000'}" stroke-width="2"/><path d="M${f(x(n))} ${f(y(here))}V${top - 30}" stroke="#000" stroke-width="2"/>` + put(x(n) + (right ? -12 : 12), top - 12, black ? say(`${sleepers} asleep: sleeping brings ${tm(here)} times`, `${sleepers}명이 잘 때, 자면 ${tm(here)}배`) : say(`${sleepers} asleep: getting up today brings more`, `${sleepers}명이 잘 때, 오늘 일어나는 쪽이 낫다`), 'word', '#000', right);
    let foot = ''; for (const v of [0, 25, 50, 75, 100]) foot += `<text x="${f(v === 0 ? side : v === 100 ? W - side : x(v))}" y="${H - 9}" text-anchor="${v === 0 ? 'start' : v === 100 ? 'end' : 'middle'}">${v === 0 ? say('nobody asleep', '아무도 안 잠') : v === 100 ? (thin ? '100' : say('all 100 asleep', '100명 모두 잠')) : thin && v === 25 ? '' : v}</text>` + (v % 100 ? `<path d="M${f(x(v))} ${H - 34}v8" stroke="#000"/>` : '');
    box.innerHTML = `<svg role="img" aria-label="${$('#three .find').textContent}">${o}${foot}</svg>`; },
  words() { const awake = 100 - round(this.most); $('#three .find').textContent = awake === 100 ? say('But here nobody should. Getting up today brings the most.', '그런데 이 조건에서는 아무도 자면 안 됩니다. 오늘 일어나는 쪽이 가장 많이 얻습니다.') : say(`Then no better model comes out. ${awake ? `${awake} of 100 ${awake === 1 ? 'has' : 'have'}` : 'Somebody has'} to stay awake.`, `그러면 더 좋은 모델이 나오지 않습니다. ${awake ? `100명 중 ${awake}명은` : '누군가는'} 깨어 있어야 합니다.`); }};
three.box.addEventListener('pointermove', e => { three.at = clamp(e.offsetX / three.box.clientWidth * 100, 0, 100); three.paint(); }); three.box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { three.at = null; three.paint(); } });

function read() { set = {g: $('#g').value / 100, T: +$('#T').value, r: $('#r').value / 100, every: EVERY[$('#e').value]}; rule = solve(set); wait = sum(asleep(rule)); const share = n => solve({...set, g: set.g * (1 - n / 100)}, {step: .04, after: 120}).value; crowd = Array.from({length: 21}, (_, i) => share(i * 5));
  let a = 0, b = 100; if (crowd[0] <= 1) b = 0; else for (let i = 0; i < 9; i++) share((a + b) / 2) > 1 ? a = (a + b) / 2 : b = (a + b) / 2; three.most = b;   // so many can sleep before getting up is worth as much
  $('#gv').textContent = say(`${round(set.g * 100)} % a year`, `1년에 ${round(set.g * 100)} %`); $('#Tv').textContent = some(set.T, 'year'); $('#rv').textContent = `${round(set.r * 100)} %`; $('#ev').textContent = set.every === 1 ? say('month', '한 달') : some(set.every, 'month'); }
const all = () => { read(); one.words(); three.words(); two.tell(); one.paint(); two.paint(); three.paint(); };
for (const i of ['#g', '#T', '#r', '#e']) $(i).addEventListener('input', () => { if (one.ran) one.stop(); two.reset(); all(); });
all(); document.fonts.load('900 18px Besley').finally(() => { let w = 0; new ResizeObserver(() => { if (innerWidth !== w) { w = innerWidth; all(); } }).observe(document.body);
  const o = new IntersectionObserver(l => { if (l.some(e => e.isIntersecting)) { o.disconnect(); one.ran = true; one.run(); } }, {threshold: .5}); o.observe(one.box); });
window.sleep_ = {one, two, three, all};
