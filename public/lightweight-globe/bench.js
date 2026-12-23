// The measurement behind the article. One globe, one set of maps, one tone function, two ways to spend the work:
// "lines" evaluates the tone at the samples of the engraved strips, "pixels" evaluates it at every pixel of the disc.
import { Globe } from './engine.js';
const BASE = new URL('data/', import.meta.url).href;
const wait = ms => new Promise(r => setTimeout(r, ms)), median = a => a.slice().sort((x, y) => x - y)[a.length >> 1];
export async function bench({ css = 540, scales = [1, 2, 3, 4], rounds = 7, onrow, onstep } = {}) {
  const canvas = document.createElement('canvas'), G = new Globe(canvas, { width: css, height: css, dpr: 1, focal: 1.7, pitch: 2.8 }), gl = G.gl, out = [];
  await Promise.all([G.image('uDay', BASE + 'day-1k.webp', { mip: true }), G.image('uNight', BASE + 'night-2k.webp', { mip: true, one: true }), G.image('uHeight', BASE + 'height-1k.webp', { one: true })]);
  const info = gl.getExtension('WEBGL_debug_renderer_info'), timer = gl.getExtension('EXT_disjoint_timer_query_webgl2'), px = new Uint8Array(4);
  G.setSun(Date.UTC(2026, 11, 23, 5)); Object.assign(G.view, { lo: 100, la: 20, range: 3, yaw: 0, tilt: 0 });
  const draw = kind => { G.view.lo = (G.view.lo + 3) % 360; G.begin(); kind === 'lines' ? G.engrave() : G.perPixel(); }, sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // wall clock for a run of frames, forced to finish by reading one pixel back; the run is long enough for the clock
  const run = (kind, n) => { sync(); const t = performance.now(); for (let i = 0; i < n; i++) draw(kind); sync(); return (performance.now() - t) / n; };
  const gpu = async kind => { if (!timer) return null; const v = []; for (let i = 0; i < 15; i++) { const q = gl.createQuery(); gl.beginQuery(timer.TIME_ELAPSED_EXT, q); draw(kind); gl.endQuery(timer.TIME_ELAPSED_EXT); gl.flush(); let k = 0; while (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) && k++ < 200) await wait(1); if (k < 200 && !gl.getParameter(timer.GPU_DISJOINT_EXT)) v.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q); } return v.length > 5 ? median(v) : null; };
  for (const k of scales) {
    if (css * k > gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) break;
    G.o.dpr = k; G.resize(); const row = { scale: k, size: css * k };
    for (const kind of ['lines', 'pixels']) { onstep?.(row.size, kind); run(kind, 3); const n = Math.min(120, Math.max(3, Math.ceil(25 / run(kind, 3)))), v = [];
      for (let i = 0; i < rounds; i++) { v.push(run(kind, n)); await wait(0); } row[kind] = median(v); row[kind + 'Gpu'] = await gpu(kind); }
    G.view.lo = 127; G.begin(); G.engrave(); row.samples = G.stats.samples; const c = G.cam, r = c.F / Math.sqrt(c.D * c.D - 1); row.disc = Math.round(Math.PI * r * r);
    out.push(row); onrow?.(row);
  }
  // Do the two pictures say the same thing? Average both over squares of 12 CSS pixels and compare.
  G.o.dpr = 2; G.resize(); G.view.lo = 100; const grab = kind => { G.begin(); kind === 'lines' ? G.engrave() : G.perPixel(); const u = new Uint8Array(G.W * G.H * 4); gl.readPixels(0, 0, G.W, G.H, gl.RGBA, gl.UNSIGNED_BYTE, u); return u; };
  const A = grab('lines'), B = grab('pixels'), q = 24, c = G.cam, R = c.F / Math.sqrt(c.D * c.D - 1) - q; let n = 0, err = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let y = 0; y + q <= G.H; y += q) for (let x = 0; x + q <= G.W; x += q) { if (Math.hypot(x + q / 2 - G.W / 2, y + q / 2 - G.H / 2) > R) continue; let a = 0, b = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const o = 4 * ((y + j) * G.W + x + i); a += .2126 * A[o] + .7152 * A[o + 1] + .0722 * A[o + 2]; b += .2126 * B[o] + .7152 * B[o + 1] + .0722 * B[o + 2]; } a /= q * q * 255; b /= q * q * 255; n++; err += Math.abs(a - b); sa += a; sb += b; aa += a * a; bb += b * b; ab += a * b; }
  const same = { squares: n, error: err / n, meanLines: sa / n, meanPixels: sb / n, r: (n * ab - sa * sb) / Math.sqrt((n * aa - sa * sa) * (n * bb - sb * sb)) };
  const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown'; gl.getExtension('WEBGL_lose_context')?.loseContext();
  return { renderer: name, rows: out, same };
}
