// When to get up: McCall's search (1970) with AI models for offers. A model is counted by what a budget brings with it, 1 for today's best.
//   y[t] = G[t] x                          a model that comes out in month t, with the chance p: x is lognormal, G grows by g a year for T years
//   m[t] = max(m[t-1], y[t])               the best one out. An old model can still be used, so an offer once made stays
//   V[t](m) = q E max(m', V[t+1](m'))      what it is worth to sleep on, m' being the best one out next month
//   R[t] = V[t](R[t])                      the least model worth getting up for
const {exp, log, max, min, abs, sqrt, ceil, round} = Math;
export const SPREAD = .3;                  // two of three models of a month lie within a third of its usual one
const cdf = z => { const t = 1 / (1 + .2316419 * abs(z)), p = exp(-z * z / 2) / 2.5066282746310002 * t * (.31938153 + t * (-.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - p : p; };
// How far the usual model of a month is behind the best one out, in the long run at this pace: today's best is then the best as it usually is.
export function behind(g, p, s = SPREAD) { const pace = log(1 + g) / 12, beaten = d => { let l = 0; for (let k = 0; k < 6000; k++) { const c = p * cdf(-(k * pace + d) / s); if (c < 1e-9) break; l += log(1 - c); } return 1 - exp(l); }; let a = -3 * s, b = 6 * s; for (let i = 0; i < 40; i++) { const d = (a + b) / 2; beaten(d) > .5 ? a = d : b = d; } return (a + b) / 2; }
export function world({g, T, every}) { const p = 1 / every, d = g > 0 ? behind(g, p) : Infinity; return {p, d, G: t => (1 + g) ** (min(t, T * 12) / 12)}; }
export function solve(set, {step = .02, after = 300} = {}) {   // set: g growth a year, T years of it, r the loss for a year of waiting, every so many months a model
  const {g, T, r} = set, {p, d, G} = world(set), q = (1 - r) ** (1 / 12), end = round(T * 12), last = end + after, n = ceil((log(G(end)) + 5 * SPREAD) / step) + 2;
  const m = Float64Array.from({length: n}, (_, i) => exp(i * step)), R = new Float64Array(last + 1).fill(1); if (!(g > 0)) return {R, G, p, d, q, value: q};   // nothing better comes
  const chances = t => { const h = new Float64Array(n), l = log(G(t)); for (let i = 0; i < n; i++) h[i] = 1 - p * cdf((l - d - i * step) / SPREAD); h[n - 1] = 1; return h; };   // that no model of month t beats m[i]
  let j = Float64Array.from(m), flat = chances(end), v; for (let t = last; t >= 0; t--) { const h = t + 1 >= end ? flat : chances(t + 1); v = new Float64Array(n); let up = 0; v[n - 1] = q * j[n - 1]; for (let i = n - 2; i >= 0; i--) { up += (h[i + 1] - h[i]) * (j[i] + j[i + 1]) / 2; v[i] = q * (h[i] * j[i] + up); }
    let i = 0; while (v[i] > m[i]) i++; if (i) { const a = v[i - 1] - m[i - 1], b = m[i] - v[i]; R[t] = exp((i - 1 + a / (a + b)) * step); } j = v.map((x, k) => max(x, m[k])); }
  return {R, G, p, d, q, value: v[0]}; }                                   // value: what the budget brings on average if one sleeps today and keeps to the rule, after the cost of waiting
export const luck = (months, random = Math.random) => Array.from({length: months + 1}, () => [random(), sqrt(-2 * log(1 - random())) * Math.cos(2 * Math.PI * random())]);   // drawn beforehand: every rule meets the same models
export const releases = ({G, p, d}, draws) => draws.map(([u, z], t) => t && u < p ? G(t) * exp(SPREAD * z - d) : 0);   // 0: a month without one
export const best = models => { let m = 1; return models.map(y => m = max(m, y)); };
export const wake = (R, tops) => tops.findIndex((m, t) => m >= R[t]);
export function asleep({R, G, p, d}, months = 480) {   // the share still asleep after each month
  if (!isFinite(d)) return new Float64Array(months); const step = .02, n = ceil((log(max(...R)) + .1) / step) + 2; let f = new Float64Array(n); f[0] = 1; const out = [];
  for (let t = 0; t < months; t++) { if (t) { const l = log(G(t)), h = Float64Array.from({length: n}, (_, i) => 1 - p * cdf((l - d - i * step) / SPREAD)); let c = 0, was = 0; const nf = new Float64Array(n); for (let i = 0; i < n; i++) { c += f[i]; const now = c * h[i]; nf[i] = now - was; was = now; } f = nf; }
    const line = log(R[min(t, R.length - 1)]) / step; let sum = 0; for (let i = 0; i < n; i++) { f[i] *= i ? 1 - max(0, min(1, i - line)) : line > 0 ? 1 : 0; sum += f[i]; } out.push(sum); } return out; }
