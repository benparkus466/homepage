// Preliminary Reference Earth Model (Dziewonski and Anderson 1981): density, P speed and S speed as polynomials of x = r / 6371 km.
const L = [
  [1221.5, 'Inner core', [13.0885, 0, -8.8381], [11.2622, 0, -6.3640], [3.6678, 0, -4.4475]],
  [3480, 'Outer core', [12.5815, -1.2638, -3.6426, -5.5281], [11.0487, -4.0362, 4.8023, -13.5732], [0]],
  [3630, 'Lower mantle', [7.9565, -6.4761, 5.5283, -3.0807], [15.3891, -5.3181, 5.5242, -2.5514], [6.9254, 1.4672, -2.0834, .9783]],
  [5600, 'Lower mantle', [7.9565, -6.4761, 5.5283, -3.0807], [24.9520, -40.4673, 51.4832, -26.6419], [11.1671, -13.7818, 17.4575, -9.2777]],
  [5701, 'Lower mantle', [7.9565, -6.4761, 5.5283, -3.0807], [29.2766, -23.6027, 5.5242, -2.5514], [22.3459, -17.2473, -2.0834, .9783]],
  [5771, 'Transition zone', [5.3197, -1.4836], [19.0957, -9.8672], [9.9839, -4.9324]],
  [5971, 'Transition zone', [11.2494, -8.0298], [39.7027, -32.6166], [22.3512, -18.5856]],
  [6151, 'Upper mantle', [7.1089, -3.8045], [20.3926, -12.2569], [8.9496, -4.4597]],
  [6346.6, 'Upper mantle', [2.6910, .6924], [4.1875, 3.9382], [2.1519, 2.3481]],
  [6356, 'Lower crust', [2.9], [6.8], [3.9]], [6371, 'Upper crust', [2.6], [5.8], [3.2]]];
const poly = (p, x) => p.reduceRight((s, k) => s * x + k, 0), G = 6.6743e-11;
export const at = (r, up) => { let i = 0; while (i < L.length - 1 && (up ? r >= L[i][0] : r > L[i][0])) i++; const l = L[i], x = r / 6371; return { name: l[1], rho: poly(l[2], x), vp: poly(l[3], x), vs: poly(l[4], x), layer: i }; };
// add up shells of 1 km: mass, moment of inertia, gravity and, from the top down, pressure
const N = 6371, m = new Float64Array(N + 1), g = new Float64Array(N + 1), p = new Float64Array(N + 1); let I = 0;
for (let i = 1; i <= N; i++) { const r = (i - .5) * 1e3, d = at(i - .5).rho * 1e3, s = 4 * Math.PI * d * 1e3; m[i] = m[i - 1] + s * r * r; I += s * r ** 4 * 2 / 3; g[i] = G * m[i] / (i * 1e3) ** 2; }
for (let i = N; i > 0; i--) p[i - 1] = p[i] + at(i - .5).rho * 1e3 * (g[i] + g[i - 1]) / 2 * 1e3;
export const MASS = m[N], INERTIA = I / (m[N] * 6371e3 ** 2), GRAVITY = g[N];
export const state = depth => { const r = Math.max(0, Math.min(N, N - depth)), i = Math.round(r), T = [[0, 15], [25, 550], [100, 1330], [410, 1560], [660, 1640], [2600, 2350], [2891, 3780], [4000, 4950], [5150, 5960], [6371, 6100]]; let k = 0; while (k < T.length - 2 && depth > T[k + 1][0]) k++; const f = (depth - T[k][0]) / (T[k + 1][0] - T[k][0]); return { ...at(Math.max(r, .5)), g: g[i], p: p[i] / 1e9, T: T[k][1] + (T[k + 1][1] - T[k][1]) * f }; };
// one seismic ray from the surface: Snell's law in a sphere keeps p = r sin(i) / v constant all the way down
export function ray(sinI, s) { const v0 = s ? 3.2 : 5.8, P = 6371 * sinI / v0, down = [[0, 6371, 0]]; let a = 0, t = 0, r = 6371; const dr = 5;
  // inside each shell of 5 km the speed is constant and the path is a straight chord, so the lowest point needs no special case
  while (r > dr) { const c = at(r - dr / 2), v = s ? c.vs : c.vp; if (s && !v) return { pts: down, stop: true, t, a }; const b = P * v, o = r - dr; if (b >= r) break; const x = Math.sqrt(r * r - b * b); if (b > o) { a += Math.acos(b / r); t += x / v; r = b; down.push([a, r, t]); break; } a += Math.acos(b / r) - Math.acos(b / o); t += (x - Math.sqrt(o * o - b * b)) / v; r = o; down.push([a, r, t]); }
  const up = down.slice(0, -1).reverse().map(k => [2 * a - k[0], k[1], 2 * t - k[2]]); return { pts: down.concat(up), a: 2 * a, t: 2 * t, low: r }; }
