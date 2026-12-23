// The ground seen from close by: Sentinel-2 cloudless by EOX, 10 m to a pixel, fetched as small tiles side by side and laid together on one canvas.
const N = z => 2 ** z, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const again = async f => { for (let i = 0; ; i++) try { return await f(); } catch (e) { if (i > 1) throw e; await new Promise(r => setTimeout(r, 500 + 900 * i + 400 * Math.random())); } };
export async function ground([w, s, e, n], px, log, bright) { // box in degrees (may run past 180), width of the picture in pixels
  const z = clamp(Math.ceil(Math.log2(px * 180 / 256 / (e - w)) - .35), 0, 13), d = 180 / N(z), x0 = Math.floor((w + 180) / d), x1 = Math.floor((e + 180) / d - 1e-9), y0 = clamp(Math.floor((90 - n) / d), 0, N(z) - 1), y1 = clamp(Math.floor((90 - s) / d - 1e-9), 0, N(z) - 1);
  if ((x1 - x0 + 1) * (y1 - y0 + 1) > 150) return null;
  const W = Math.min(px, Math.round((e - w) / d * 256)), H = Math.max(1, Math.round(W * (n - s) / (e - w))), c = new OffscreenCanvas(W, H), q = c.getContext('2d'), k = W / (e - w), all = []; if (bright && 'filter' in q) q.filter = bright; q.imageSmoothingQuality = 'high'; let got = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) all.push(again(() => fetch(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless/default/WGS84/${z}/${y}/${(x % (2 * N(z)) + 2 * N(z)) % (2 * N(z))}.jpg`, { referrerPolicy: 'no-referrer' }).then(r => r.ok ? r.blob() : Promise.reject())).then(f => { log?.('ground', f.size); return createImageBitmap(f, { colorSpaceConversion: 'none' }); }).then(i => { const X = Math.round((x * d - 180 - w) * k), Y = Math.round((n - 90 + y * d) * k), X2 = Math.round(((x + 1) * d - 180 - w) * k), Y2 = Math.round((n - 90 + (y + 1) * d) * k); q.drawImage(i, X, Y, X2 - X, Y2 - Y); got++; }).catch(() => 0));
  await Promise.all(all); return got > all.length * .6 ? c : null;
}
