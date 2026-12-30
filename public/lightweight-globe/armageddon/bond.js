// The money of the campaign: the bond, the prices, the buildings that pay, the people who cost, and the contracts. No page and no pictures, so that a whole
// game can be played without a browser. The state s is plain data and can be written down as JSON.
import { asteroid, reach, MT } from './physics.js';
import { FEATS } from './feats.js';
const RE = 6371.0088, RAD = Math.PI / 180, cosOf = m => Math.cos(Math.min(Math.PI, m / 1e3 / RE)), vec = (lo, la) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];

// ---- the bond: 100 to begin with, and every fourth strike a coupon is due. Whoever cannot pay it gets a new bond at a worse rating
export const FACE = 100, QUARTER = 4, RATING = [['A', 4], ['BBB', 6], ['BB', 8], ['B', 12], ['CCC', 16], ['CC', 20], ['C', 24]], GOOD = 4;   // GOOD: coupons in a row for a better rating
export const coupon = s => RATING[s.r][1], rating = s => RATING[s.r][0];
export const fresh = () => ({ v: 1, cash: FACE, n: 0, q: 0, k: 0, r: 2, row: 0, broke: 0, earned: 0, own: ['rock20'], deals: [], done: [], past: [], down: 0, dead: 0, moon: 1, pot: 0, fine: 0, won: 0, over: null });

// ---- the Moon. The Anti-Humanity Institution Defensive Act is dropping it on the Earth, because without an Earth the Institute has no work left.
// Every strike brings it closer, and the people who are harmed bring it faster: moon is the share of the way that is left
export const FAR = 384400, TIME = 165, HASTE = .25;
export const away = s => Math.round(FAR * s.moon / 100) * 100;

// ---- the technology. The trunk is the size of the rock; from each step one branch leaves
export const KINDS = [1000, 3000, 7800];   // ice, stone, iron, in kg per cubic metre
export const TREE = [
  { id: 'rock20', n: '20 m', L: 20, price: 0, what: 'Bursts high in the air and breaks windows.' },
  { id: 'rock50', n: '50 m', L: 50, price: 40, after: ['rock20'], what: 'Bursts low enough to knock down houses.' },
  { id: 'rock100', n: '100 m', L: 100, price: 80, after: ['rock50'], what: 'Too large for the air to stop it.' },
  { id: 'rock220', n: '220 m', L: 220, price: 160, after: ['rock100'], what: 'Flattens a small country.' },
  { id: 'rock500', n: '500 m', L: 500, price: 350, after: ['rock220'], what: 'Flattens a larger one and raises the first dust.' },
  { id: 'rock1000', n: '1 km', L: 1e3, price: 600, after: ['rock500'], what: 'Its dust dims the Sun, and harvests fail far away.' },
  { id: 'rock10000', n: '10 km', L: 1e4, price: 1600, after: ['rock1000'], what: 'On the Earth it would starve everybody. It is meant for the Moon.' },
  { id: 'moon', n: 'Stop the Moon', price: 3200, after: ['rock10000', 'engine2'], what: 'Throw the 10 km rock at it. NASA moved the small moon Dimorphos in this way in 2022.' },
  { id: 'siren', n: 'Siren', price: 60, after: ['rock20'], side: true, what: 'A telescope sees the rock coming, and people leave. A large, bright, slow rock gives them more days. A crowded city needs more of them.' },
  { id: 'iron', n: 'Iron', kind: 2, price: 60, after: ['rock50'], side: true, what: 'Heavy and strong. It comes through the air where stone bursts.' },
  { id: 'steer', n: 'Steering', price: 80, after: ['rock100'], side: true, what: 'Any angle from 10° to 90°. The flatter the path, the higher a rock bursts.' },
  { id: 'engine', n: 'Engine', v: 40, price: 150, after: ['rock220'], side: true, what: 'A reactor heats hydrogen and blows it out at 8 km/s. Any speed from 11.2 to 40 km/s, but every km/s multiplies the fuel.' },
  { id: 'ice', n: 'Ice', kind: 0, price: 150, after: ['rock500'], side: true, what: 'A comet. It comes at 50 km/s by itself, and it is so weak that it bursts in the air. Black as coal, so it is seen late.' },
  { id: 'shelter', n: 'Shelter', price: 400, after: ['rock1000', 'siren'], side: true, what: 'Withstands a pressure of 1 bar. Nine in ten of those who stay find room and live, except right under the blow.' },
  { id: 'engine2', n: 'Ion engine', v: 72, price: 600, after: ['rock10000', 'engine'], side: true, what: 'Throws out xenon at 30 km/s. Up to 72 km/s with little fuel.' }];
const node = id => TREE.find(t => t.id === id), has = (s, id) => s.own.includes(id);
export const open = (s, t) => (t.after || []).every(id => has(s, id));
// Whatever is bought, enough must stay for one more strike. Once the Moon is stopped, none is needed
export const can = (s, id) => { const t = node(id); return !!t && !has(s, id) && open(s, t) && s.cash >= t.price + (id === 'moon' ? 0 : LAST) && !s.over; };
export const buy = (s, id) => { if (!can(s, id)) return false; s.cash -= node(id).price; s.own.push(id); if (id === 'moon') { s.over = 'saved'; s.won++; } return true; };
export const repay = s => { if (s.over || s.cash < FACE) return false; s.cash -= FACE; s.over = 'repaid'; return true; };
// what the dials may do now. ve is the speed at which the engine throws its fuel out
export const limits = s => { const own = TREE.filter(t => has(s, t.id)); return { L: Math.max(...own.map(t => t.L || 0)), v: Math.max(0, ...own.map(t => t.v || 0)), steer: has(s, 'steer'), kinds: [1, ...own.filter(t => t.kind !== undefined).map(t => t.kind)].sort(), siren: has(s, 'siren'), shelter: has(s, 'shelter'), ve: has(s, 'engine2') ? 30 : 8.1 }; };
// ---- what a rock costs. A stone or a piece of iron comes at 18 km/s by itself, a comet of ice at 50. The pull of the Earth gives 11.2 to anything that falls,
// the rest is its own. To arrive faster or slower it must burn fuel, and by the rocket equation of Tsiolkovsky every further km/s multiplies the mass to be moved
export const FREE = [50, 18, 18], FALL = 11.2, RARE = 2.2, BULK = .26;   // a rock of 20 m costs 12, ten times the mass costs 1.8 times as much, and comets are rare
const own_ = v => Math.sqrt(Math.max(0, v * v - FALL * FALL));
export const fuel = (p, k) => Math.exp(Math.abs(own_(p.v ?? FREE[p.kind]) - own_(FREE[p.kind])) / (k?.ve || 8.1)) - 1;   // tonnes of fuel for each tonne of rock
export const price = (p, k) => Math.max(1, Math.round(12 * (p.kind ? 1 : RARE) * (KINDS[p.kind] / 3e3 * (p.L / 20) ** 3 * (1 + fuel(p, k))) ** BULK));
const stone = L => price({ L, kind: 1 });
export const LAST = stone(20);

// ---- the buildings and the people. The lights in a picture of the Earth at night, a million parts in all, share out the 2.75 billion buildings
// of the world (Zhu and others, GlobalBuildingAtlas, 2025). Where houses fall, KILL of the people die. Windows hurt as many as at Chelyabinsk
export const ALL = 2.75e9, HOME = ALL / 1e6, KILL = .6, HURT = .0013;
const TALL = v => Math.max(0, Math.min(1, (v - 120) / 120));   // how much of a point of light is concrete: none of a village, all of the heart of a city and of an oil field
const DARK = 12, HOUSE = .85, PANE = .6;   // what is missing after another quarter: people rebuild houses slowly and windows quickly
export class Lights {
  constructor(px, W, H) { Object.assign(this, { px, W, H }); let sum = 0; this.km = new Float64Array(H); for (let y = 0; y < H; y++) { this.km[y] = 2 * Math.PI * RE / W * Math.PI * RE / H * Math.cos((90 - (y + .5) / H * 180) * RAD); for (let x = 0; x < W; x++) sum += Math.max(0, px[y * W + x] - DARK) * this.km[y]; }
    this.one = 1e6 / sum; const c = []; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { let l = 0, t = 0; for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = Math.max(0, px[(y + j) * W + x + i] - DARK), q = v * this.km[y + j]; l += q; t += q * TALL(v); } if (l) c.push([l * this.one, (x + 1) / W * 360 - 180, 90 - (y + 1) / H * 180, t / l]); }
    c.sort((a, b) => b[0] - a[0]); const n = c.length; this.n = n; this.at = c.map(k => [k[1], k[2]]); this.l = Float32Array.from(c, k => k[0]); this.t = Float32Array.from(c, k => k[3]); this.x = new Float32Array(n); this.y = new Float32Array(n); this.z = new Float32Array(n); c.forEach((k, i) => { [this.x[i], this.y[i], this.z[i]] = vec(k[1], k[2]); }); this.on = new Float32Array(n).fill(1); this.tow = new Float32Array(n).fill(1); this.pane = new Float32Array(n).fill(1); this.old = []; this.left = 1; }
  // who lives there. Every country has its people: those of its cities around each city, by its light, and all others over the lit land,
  // where a place twice as bright has less than twice as many. m is people for each part of light. C countries, P cities, at finds a country
  folk({ C, P, at }) { const { W, H, n } = this, w = W / 2, h = H / 2, cell = new Int32Array(w * h).fill(-1), of = new Uint8Array(n), men = new Float64Array(n), km = Math.PI * RE / h, near = [[0, 0], [.17, 0], [-.17, 0], [0, .17], [0, -.17]];
    for (let i = 0; i < n; i++) { const [lo, la] = this.at[i]; cell[Math.floor((90 - la) / 180 * h) * w + Math.floor((lo + 180) / 360 * w)] = i; for (const [a, b] of near) if (of[i] = at(lo + a, la + b)) break; }
    const town = new Float64Array(C.length + 1), rest = new Float64Array(C.length + 1); for (const p of P) town[p.c] += p.pop; const some = C.map(c => Math.min(1, .85 * c.pop / (town[c.id] || 1))); some.unshift(0);
    for (const p of P) { const s = 20 + 35 * Math.sqrt(p.pop / 35e6), pop = p.pop * some[p.c], y0 = Math.floor((90 - p.la) / 180 * h), x0 = Math.floor((p.lo + 180) / 360 * w), k = Math.cos(p.la * RAD), ry = Math.ceil(2.2 * s / km), rx = Math.ceil(ry / Math.max(k, .1)), l = []; let sum = 0; for (let y = Math.max(0, y0 - ry); y <= Math.min(h - 1, y0 + ry); y++) for (let x = x0 - rx; x <= x0 + rx; x++) { const i = cell[y * w + (x % w + w) % w]; if (i < 0) continue; const d = Math.hypot((y - y0) * km, (x - x0) * km * k), v = this.l[i] * Math.exp(-d * d / s / s); if (v > 0) { l.push([i, v]); sum += v; } } if (sum) for (const [i, v] of l) men[i] += pop * v / sum; else town[p.c] -= p.pop; }
    const wide = i => Math.sqrt(this.l[i] * Math.cos(this.at[i][1] * RAD)); for (let i = 0; i < n; i++) rest[of[i]] += wide(i); for (let i = 0; i < n; i++) { const c = of[i]; if (c) men[i] += Math.max(0, C[c - 1].pop - town[c] * some[c]) * wide(i) / rest[c]; }
    this.cell = cell; this.m = Float32Array.from(men, (v, i) => v / this.l[i]); this.men = men.reduce((a, b) => a + b, 0); return this; }
  // how much still burns after everything that has come down
  look(past, now) { this.old = past.map(([lo, la, h, g, q, t]) => [...vec(lo, la), h > 0 ? cosOf(h) : 2, g > 0 ? cosOf(g) : 2, 1 - HOUSE ** (now - q), 1 - .7 * PANE ** (now - q), t > 0 ? cosOf(t) : 2]); let left = 0;
    for (let i = 0; i < this.n; i++) { const [a, b, c] = this.burns(this.x[i], this.y[i], this.z[i]); this.on[i] = a; this.pane[i] = b; this.tow[i] = c; left += this.l[i] * (a * (1 - this.t[i]) + c * this.t[i]); } this.left = left / 1e6; return this.left; }
  burns(x, y, z) { let a = 1, b = 1, c = 1; for (const [X, Y, Z, h, g, u, w, t] of this.old) { const d = x * X + y * Y + z * Z; if (d >= h) a *= u; if (d >= g) b *= w; if (d >= t) c *= u; } return [a, a * b, c]; }
  // the light inside a circle of R metres, and the people who live by it: kind 0 houses, 1 windows, 2 concrete. A small circle is read from the picture itself, a large one from the cells
  inside(ll, R, kind = 0) { if (!(R > 0)) return [0, 0]; const km = R / 1e3, [lo, la] = ll, part = t => kind === 1 ? 1 : kind ? t : 1 - t; let s = 0, m = 0; if (km < 60) { const n = 240, w = this.W / 2, h = this.H / 2; for (let i = 0; i < n; i++) { const r = km * Math.sqrt((i + .5) / n), t = i * 2.39996, b = Math.max(-89.9, Math.min(89.9, la + r * Math.cos(t) / 111.195)), a = lo + r * Math.sin(t) / (111.195 * Math.cos(b * RAD)), y = Math.min(this.H - 1, Math.floor((90 - b) / 180 * this.H)), x = ((Math.floor((a + 180) / 360 * this.W) % this.W) + this.W) % this.W, v = this.px[y * this.W + x] - DARK; if (v > 0) { const q = v * part(TALL(v)) * this.burns(...vec(a, b))[kind], c = this.cell[(y >> 1) * w + (x >> 1)]; s += q; if (c >= 0) m += q * this.m[c]; } } const k = Math.PI * km * km * this.one / n; return [s * k, m * k]; }
    const [X, Y, Z] = vec(lo, la), c = cosOf(R), k = [this.on, this.pane, this.tow][kind]; for (let i = 0; i < this.n; i++) if (this.x[i] * X + this.y[i] * Y + this.z[i] * Z >= c) { const q = this.l[i] * k[i] * part(this.t[i]); s += q; m += q * this.m[i]; } return [s, m]; }
  // Both sums grow much more slowly than the damage, or one large rock would buy everything: a hundred times the buildings bring ten times the
  // money, and a hundred times the dead cost ten times as much. So what counts is how many people live by each building. FAIR is where nothing
  // is left, against the average of the world. A great city lies above that, oil fields, farms and motorways lie below. Windows break over half
  // a continent, so there the average itself is the measure
  // k is what the Institute has: with a siren people leave at the pace of the roads out of the circle, for as many days as the rock is seen before.
  // In a shelter one survives wherever the pressure stays below 1 bar. Dust over the whole Earth starves people who never saw the rock
  worth(ll, p, r, k = {}, get = this.around(ll)) { const one = this.men / 1e6, [low, m0] = get(r.houses, 0), [tall, m2] = get(tower(r), 2), out = low + tall, [panes, near] = get(r.glass, 1), all = m0 + get(r.houses, 2)[1], T = k.siren ? days(p) : 0, gone = T && all > 0 ? LEAVE * (1 - Math.exp(-ROADS * r.houses * T / all)) : 0; let stay = (m0 + m2) * (1 - gone); if (k.shelter && stay > 0) { const c = core(r), under = Math.min(stay, (get(c, 0)[1] + get(c, 2)[1]) * (1 - gone)); stay = under + .1 * (stay - under); }
    const far = this.men * famine(r), by = near * (k.siren ? .1 : 1), dead = KILL * stay + far, fled = all * gone, gain = Math.round(GAIN * Math.sqrt(out) + PANES * Math.cbrt(panes)), loss = Math.round(GAIN * Math.sqrt((dead / KILL + MOVE * fled) / FAIR / one) + PANES * Math.cbrt(by / one)); return { down: Math.round(out * HOME), tall: out ? tall / out : 0, dead: Math.round(dead), far: Math.round(far), hurt: Math.round(HURT * by), fled: Math.round(fled), gone, gain, loss, pay: gain - loss }; }
  // the same sums for every radius at once, so that thousands of rocks can be tried on one place: read on a ladder of radii and joined by straight lines
  around(ll) { const n = STEPS.length, sum = [0, 1, 2].map(() => [new Float64Array(n), new Float64Array(n)]), [X, Y, Z] = vec(...ll); for (let i = 0; i < this.n; i++) { const d = RE * Math.acos(Math.min(1, this.x[i] * X + this.y[i] * Y + this.z[i] * Z)), b = d <= STEPS[0] ? 0 : Math.ceil(Math.log(d / STEPS[0]) / GROW - 1e-9); if (b < n) { const l = this.l[i], m = this.m[i], t = this.t[i], q = [l * this.on[i] * (1 - t), l * this.pane[i], l * this.tow[i] * t]; for (let j = 0; j < 3; j++) { sum[j][0][b] += q[j]; sum[j][1][b] += q[j] * m; } } }
    for (let j = 0; j < 3; j++) { for (const a of sum[j]) for (let i = 1; i < n; i++) a[i] += a[i - 1]; for (let i = 0; i < n && STEPS[i] < 60; i++) [sum[j][0][i], sum[j][1][i]] = this.inside(ll, STEPS[i] * 1e3, j); }
    return (R, j) => { const km = R / 1e3, a = sum[j]; if (!(km > 0)) return [0, 0]; if (km <= STEPS[0]) { const k = (km / STEPS[0]) ** 2; return [a[0][0] * k, a[1][0] * k]; } const u = Math.log(km / STEPS[0]) / GROW, i = Math.min(n - 2, Math.floor(u)), f = Math.min(1, u - i); return a.map(b => b[i] + (b[i + 1] - b[i]) * f); }; }
  // the best that these parts can do at a place, among some thousand combinations. only(o, cost) may rule some of them out
  best(ll, k, only, cash = 1e9, every = 1) { const get = this.around(ll), all = builds(k); let top = null; for (let i = 0; i < all.length; i += every) { const [p, r] = all[i], cost = price(p, k); if (cost > cash) continue; const o = this.worth(ll, p, r, k, get), net = o.pay - cost; if ((!top || net > top.net) && (!only || only(o, cost))) top = { p, r, cost, net, ...o }; } return top; }
  // how crowded it is around each cell, against FAIR: above 1 the dead cost more than the buildings bring
  crowd() { const w = this.W / 2, h = this.H / 2, o = new Float32Array(this.n); for (let i = 0; i < this.n; i++) { const [lo, la] = this.at[i], y0 = Math.floor((90 - la) / 180 * h), x0 = Math.floor((lo + 180) / 360 * w); let a = 0, b = 0; for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y0 + 1); y++) for (let x = x0 - 1; x <= x0 + 1; x++) { const c = this.cell[y * w + (x + w) % w]; if (c >= 0) { a += this.l[c]; b += this.l[c] * this.m[c]; } } o[i] = b / a / (FAIR * this.men / 1e6); } return o; } }
export const GAIN = 7.5, PANES = 4.5, FAIR = .25;
const GROW = .16, STEPS = Array.from({ length: 58 }, (_, i) => Math.exp(GROW * i));
// how many days before the blow a rock is seen. The ATLAS telescopes give a week for 45 m and three weeks for 140 m: at 18 km/s both come to 240,000 km for
// every metre. Light falls off with the square of the distance, so this holds for any size, up to about 60 million km. The core of a comet is
// six times as dark as stone (4% against 25% of the light) and is seen at two fifths of the distance
export const days = p => Math.min(6e7, 2.4e5 * p.L * (p.kind === 0 ? Math.sqrt(.04 / .25) : 1)) / p.v / 86400;
const LEAVE = .8, MOVE = .35;   // two in ten do not leave whatever they are told, as in New Orleans in 2005. Whoever leaves costs money too, less than a death
const ROADS = 1.2e6 / 5e4;   // people a day for each metre of radius: before hurricane Rita in 2005 about 2.5 million left the 50 km around Houston in two days
export const tower = r => r.tower ??= reach(69e3, r.blow, r.zb), core = r => r.core ??= reach(1e5, r.blow, r.zb);   // houses fall at 0.35 bar, concrete at 0.7, and a Swiss shelter is built for 1
// the share of mankind that starves. Dust shuts out the Sun: a quarter die for a stone of 1.5 km, 220,000 megatons (Chapman and Morrison, 1994). A rock that bursts in
// the air raises no dust, but the air it heats turns into nitric oxide, which eats the ozone (Toon and others, 1997). That is taken as half as bad
const famine = r => { const x = ((r.air ? r.E / 2 : r.hit) / MT / 2.2e5) ** 3; return x / (x + 3); };
// all the rocks that can be built from a set of parts, on a net of sizes, speeds and angles
const made = new Map(); export function builds(k) { const key = [k.L, k.v, k.steer, k.kinds].join(); if (made.has(key)) return made.get(key); const o = [], top = Math.min(k.L, 1e3), n = Math.max(1, Math.round(Math.log(top / 20) / .28)); for (let i = 0; i <= n; i++) { const L = 20 * (top / 20) ** (i / n); for (const kind of k.kinds) for (const v of [11.5, 14, 18, 23, 30, 40, 50, 60, 72]) if (v === FREE[kind] || v <= k.v) for (const ang of k.steer ? [10, 14, 20, 28, 38, 45, 60, 90] : [45]) o.push([{ L, v, ang, kind }, asteroid({ L, v: v * 1e3, ang, rho: KINDS[kind] })]); if (top <= 20) break; } made.set(key, o); return o; }

// ---- luck. No two rocks are equally strong: among those that were seen to break up in the air the strength runs from 0.1 to 10 MPa (Popova and others, 2011).
// Iron comes in one piece and differs least. Wind and warm layers of air carry a blast a tenth further or less far. a and b are drawn from the bell curve
const SPREAD = [.5, .4, .12], bell = rnd => { const r = Math.sqrt(-2 * Math.log(1 - rnd())), t = 2 * Math.PI * rnd(); return [r * Math.cos(t), r * Math.sin(t)]; };
export const cast = (p, [a, b] = [0, 0]) => asteroid({ L: p.L, v: p.v * 1e3, ang: p.ang, rho: KINDS[p.kind], weak: 10 ** (SPREAD[p.kind] * a), gust: Math.exp(.3 * b) }), luck = (rnd = Math.random) => bell(rnd);
const TRIES = Array.from({ length: 60 }, (_, i) => { let k = 0; return bell(() => k++ ? (i * .754877666 + .5) % 1 : (i + .5) / 60); });   // the same sixty rocks every time, so that a chance changes only when the dials do
// ---- the bookmaker. For every place there are three lines: so many buildings or more, and no more dead than about the best combination costs. The bookmaker lets
// thirty-six good combinations fall twenty times each. The first line is what the surest of them reaches 17 times in 20, the second what one still reaches 10 times and the
// third 5 times. The harder the line, the more it pays: to whoever finds that very combination a little more than the stakes, to an ordinary stone less.
// A win stays on the table and may be bet again, up to a limit
const LINES = [16, 9, 4], EDGE = 1.3, CUT = .92; export const LIMIT = 1500;
export function study(lights, ll, k) { const get = lights.around(ll), look = (p, r) => lights.worth(ll, p, r, k, get), best = lights.best(ll, k), t = { ll, k, best, look, lines: [] }; if (!best?.down) return t;
  const throws = p => TRIES.filter((_, i) => i % 3 === 0).map(z => look(p, cast(p, z))), dead = round2(1.25 * throws(best.p).map(o => o.dead).sort((a, b) => a - b)[15] + 20);
  const good = builds(k).map(([p, r]) => [p, look(p, r)]).filter(([, o]) => o.down && o.dead <= 1.3 * dead).sort((a, b) => b[1].down - a[1].down), n = Math.min(36, good.length), all = [best.p, ...Array.from({ length: n }, (_, i) => good[Math.floor((i / n) ** 1.5 * good.length)][0])].map(throws), rate = (a, l) => a.filter(o => hits(l, o)).length / a.length, plain = throws({ L: best.p.L, v: 18, ang: 45, kind: 1 });
  for (const q of LINES) { const l = { down: floor2(Math.max(...all.map(a => a.map(o => o.dead <= dead ? o.down : 0).sort((a, b) => b - a)[q]))), dead }, top = Math.max(...all.map(a => rate(a, l))), x = Math.floor(10 * Math.min(EDGE / top, CUT / Math.max(rate(plain, l), .01))) / 10; if (l.down > (t.lines.at(-1)?.down || 0) && x > (t.lines.at(-1)?.x || 1.1)) t.lines.push({ ...l, x: x > 3 ? Math.floor(2 * x) / 2 : x }); } return t; }
export const hits = (l, o) => o.down >= l.down && o.dead <= l.dead;
// what a combination may be expected to do at a place that has been studied: the middle eight in ten of sixty rocks, the chance of every line, and how near it comes to the best
export function expect(t, p) { const cost = price(p, t.k), r = cast(p), o = t.look(p, r), all = TRIES.map(z => t.look(p, cast(p, z))), span = f => { const v = all.map(f).sort((a, b) => a - b); return [v[6], v[53]]; }; return { ...o, r, cost, net: o.pay - cost, downs: span(o => o.down), deads: span(o => o.dead), nets: span(o => o.pay - cost), odds: t.lines.map(l => all.filter(o => hits(l, o)).length / all.length), share: t.best && t.best.net > 0 ? Math.max(0, Math.min(1, (o.pay - cost) / t.best.net)) : null }; }
export const stake = (s, p) => s.pot || price(p, limits(s));
export const take = s => { const v = s.pot; s.cash += v; s.pot = 0; return v; };

// ---- the contracts: tasks from the hundred achievements, and two kinds that never run out
const PLACES = ['sequel', 'twice', 'null', 'wrongpole', 'found', 'case', 'deep', 'everest', 'ness', 'statues', 'pieces', 'poke', 'atlantis', 'yesterday'];
// [achievement, technology it needs, the size that does it, how many times its price it pays, the largest rock at which it is still offered]
const JOBS = [['tiny', [], 5, 3, 50], ['villain', [], 20, 1, 50], ['tunguska', ['rock100'], 60, 3, 1e3], ['barringer', ['rock100'], 90, 4, 1e4], ['snowball', ['ice'], 200, 4, 1e4], ['rude', ['engine2', 'iron', 'steer'], 200, 8, 1e4]];
const feat = key => FEATS.find(f => f.key === key), STAY = 3;   // a contract that nobody fulfils is withdrawn after three quarters
const round = v => v >= 1e4 ? Math.round(v / 1e3) * 1e3 : v >= 1e3 ? Math.round(v / 100) * 100 : Math.round(v / 10) * 10;
const two = f => v => { const k = 10 ** Math.max(0, Math.floor(Math.log10(v || 1)) - 1); return f(v / k + 1e-9) * k; }, round2 = two(Math.round), floor2 = two(Math.floor);
export function offer(s, lights, rnd = Math.random) { const k = limits(s), top = Math.min(500, k.L), pick = l => l[Math.floor(rnd() * l.length)], busy = new Set([...s.deals.map(d => d.key), ...s.done.slice(-6)]), until = s.q + STAY, all = [];
  const jobs = JOBS.filter(j => j[1].every(id => has(s, id)) && k.L <= j[4] && !busy.has(j[0])); if (jobs.length) all.push(() => { const [key, , L, k] = pick(jobs); return { key, pay: Math.round(k * stone(L)), until }; });
  const far = PLACES.filter(k => !busy.has(k)); all.push(() => ({ key: pick(far), min: top, pay: Math.round(1.8 * stone(top)), until }));
  if (top >= 220 && !busy.has('made')) all.push(() => { const from = Math.max(130, top / 4), L = from * (top / from) ** rnd(); return { key: 'made', D: round(asteroid({ L, v: 18e3, ang: 45, rho: 3e3 }).crater.D), pay: Math.round(2.5 * stone(L)), until }; });
  // measured at the best that these parts can do at the best of some places
  const good = n => { let best = null; for (let i = 0; i < n; i++) { const b = lights.best(lights.at[Math.floor(rnd() * Math.min(4e3, lights.n))], k, null, 1e9, 1 + 2 * Math.floor(builds(k).length / 1200)); if (b && (!best || b.pay > best.pay)) best = b; } return best; };
  if (lights && !busy.has('aim')) all.push(() => ({ key: 'aim', goal: Math.max(5, Math.floor(.8 * good(6).pay)), pay: Math.round(.6 * stone(top)), until }));
  if (lights && top >= 50 && !busy.has('clean')) all.push(() => { const b = good(6); return b.down ? { key: 'clean', down: round2(.7 * b.down), dead: round2(1.4 * b.dead + 10), pay: Math.round(1.2 * stone(top)), until } : { key: 'aim', goal: Math.max(5, Math.floor(.8 * b.pay)), pay: Math.round(.6 * stone(top)), until }; });
  return pick(all)(); }
export const fill = (s, lights, rnd) => { if (!s.n && !s.deals.length) s.deals.push({ key: 'tiny', pay: 15, until: STAY }, { key: 'sequel', min: 20, pay: 26, until: STAY }); while (s.deals.length < 3) s.deals.push(offer(s, lights, rnd)); };
export const fulfils = (d, e, o) => d.key === 'clean' ? o.down >= d.down && o.dead <= d.dead : d.key === 'made' ? !!e.r.crater && Math.abs(e.r.crater.D / d.D - 1) <= .1 : d.key === 'aim' ? o.pay >= d.goal : (!d.min || e.p.L >= d.min * .995) && !!feat(d.key).test(e, { by: {}, won: {}, spots: [], land: [], last: {}, kt: {} });
// 340, 12,300, 1.24 million
export const many = v => { const k = v >= 1e9 ? [1e9, ' billion'] : v >= 1e6 ? [1e6, ' million'] : null; if (k) return +(v / k[0]).toPrecision(3) + k[1]; const q = 10 ** Math.max(0, Math.floor(Math.log10(v || 1)) - 2); return (Math.round(v / q) * q).toLocaleString('en-US'); };
const wide = m => m >= 1e3 ? `${+(m / 1e3).toFixed(1)} km` : `${m} m`;
export const words = d => d.key === 'made' ? { name: 'Made to Measure', how: `Dig a crater ${wide(d.D)} wide, a tenth more or less.` } : d.key === 'aim' ? { name: 'Performance Review', how: `Earn ${d.goal} or more with the buildings of one strike.` } : d.key === 'clean' ? { name: 'Nobody Home', how: `Destroy ${many(d.down)} buildings with one strike and kill no more than ${many(d.dead)} people.` } : { name: feat(d.key).name, how: feat(d.key).how + (d.min ? ` Use a rock of ${wide(d.min)}.` : '') };

// ---- one strike, from the bill to the end of the quarter
export const FINE = .95, pays = (s, p, bet) => s.cash >= price(p, limits(s)) + (bet && !s.pot ? stake(s, p) : 0) && !s.over;
// e.bet is one of the lines of the place, e.share how near the combination came to the best
export function settle(s, lights, e, rnd = Math.random) { const bet = e.bet && { ...e.bet, stake: stake(s, e.p), ride: s.pot > 0 }; if (bet && !s.pot) s.cash -= bet.stake; const o = { cost: price(e.p, limits(s)), ...lights.worth(e.ll, e.p, e.r, limits(s)), done: [] }; o.near = Math.min(s.moon, (1 + HASTE * o.loss / o.cost) / TIME); s.moon -= o.near; s.cash += o.pay - o.cost; s.earned += o.pay; s.down += o.down; s.dead += o.dead; s.n++; s.k++; if (e.share >= FINE) { s.fine++; o.fine = true; }
  if (bet) { o.bet = bet; bet.won = hits(bet, o); s.pot = bet.won ? Math.min(LIMIT, Math.round(bet.stake * bet.x)) : 0; }
  s.deals = s.deals.filter(d => { if (!fulfils(d, e, o)) return true; o.done.push(d); s.cash += d.pay; s.earned += d.pay; s.done.push(d.key); return false; });
  if (e.r.houses > 0 || e.r.glass > 0) s.past.push([+e.ll[0].toFixed(3), +e.ll[1].toFixed(3), Math.round(e.r.houses), Math.round(e.r.glass), s.q, Math.round(tower(e.r))]);
  if (s.k >= QUARTER) { s.k = 0; s.q++; s.past = s.past.filter(h => HOUSE ** (s.q - h[4]) > .03); if (s.cash < coupon(s)) take(s); if (s.cash >= coupon(s)) { o.coupon = coupon(s); s.cash -= o.coupon; if (++s.row >= GOOD) { s.row = 0; if (s.r > 0) { s.r--; o.better = rating(s); } } } else ruin(s, o); }
  if (s.cash < LAST) take(s); if (!o.broke && s.cash < LAST) ruin(s, o);
  if (s.moon < 1e-9) { s.moon = 0; s.over = 'moon'; }
  s.deals = s.deals.filter(d => d.until > s.q); lights.look(s.past, s.q); fill(s, lights, rnd); return o; }
// the technology stays, the money is gone, and the next bond costs more
function ruin(s, o) { o.broke = true; s.broke++; s.cash = FACE; s.k = 0; s.row = 0; s.r = Math.min(s.r + 1, RATING.length - 1); }
