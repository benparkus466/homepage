// The hills of the map, drawn as hachures: short strokes down the slope, closer and heavier where it is steeper. Runs beside the page.
let H, HW = 4096, HH = 2048;
const RAD = Math.PI / 180;
onmessage = async ({data}) => {
  if (data.url) {
    const bitmap = await createImageBitmap(await (await fetch(data.url)).blob(), {colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const c = new OffscreenCanvas(HW, HH).getContext('2d', {willReadFrequently: true});
    c.drawImage(bitmap, 0, 0);
    H = new Float32Array(HW * HH);
    for (let y = 0; y < HH; y += 256) { const d = c.getImageData(0, y, HW, 256).data; for (let i = 0; i < HW * 256; i++) { const v = d[i * 4] / 3; H[y * HW + i] = v * v; } }
    postMessage({ready: true});
    return;
  }
  const {p, w, h, id} = data, m = .22, C = 2, x0 = -w * m, y0 = -h * m, nx = Math.ceil(w * (1 + 2 * m) / C), ny = Math.ceil(h * (1 + 2 * m) / C);
  const n = Math.sin(p.phi * RAD), cot = 1 / Math.tan(p.phi * RAD), base = cot + (p.phi - p.lat) * RAD, s = Math.sign(n);
  const inv = (x, y) => { const X = (x - p.x) / p.k, Y = base - (p.y - y) / p.k; return [p.lon + Math.atan2(s * X, s * Y) / n / RAD, (cot + p.phi * RAD - s * Math.hypot(X, Y)) / RAD]; };
  let F = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [lo, la] = inv(x0 + i * C, y0 + j * C); if (la > 89.9 || la < -89.9) { F[j * nx + i] = la > 0 ? 0 : H[(HH - 1) * HW]; continue; }
    const u = ((lo + 540) % 360) / 360 * HW - .5, v = (90 - la) / 180 * HH - .5, a = Math.floor(u), b = Math.floor(v), fu = u - a, fv = v - b, a0 = (a + HW) % HW, a1 = (a + 1) % HW, b1 = Math.min(b + 1, HH - 1) * HW, b0 = b * HW;
    F[j * nx + i] = (H[b0 + a0] * (1 - fu) + H[b0 + a1] * fu) * (1 - fv) + (H[b1 + a0] * (1 - fu) + H[b1 + a1] * fu) * fv;
  }
  const soft = () => { const G = new Float32Array(F.length); for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; G[q] = (F[q] * 4 + (F[q - 1] + F[q + 1] + F[q - nx] + F[q + nx]) * 2 + F[q - nx - 1] + F[q - nx + 1] + F[q + nx - 1] + F[q + nx + 1]) / 16; } F = G; };
  const perHeight = p.k * RAD * 360 / HW;   // px of the page for one step of the heights
  for (let i = 0; i < 1 + Math.min(3, Math.round(perHeight / C)); i++) soft();
  const kmPx = 6371 / p.k, GX = new Float32Array(F.length), GY = new Float32Array(F.length);
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (F[q] <= 0) continue; GX[q] = (F[q + 1] - F[q - 1]) / (2 * C * kmPx); GY[q] = (F[q + nx] - F[q - nx]) / (2 * C * kmPx); }
  // Metres of height for each kilometre of the ground: strokes from FROM, at their heaviest at FULL.
  const FROM = 9 - Math.min(4, 40 / p.k), FULL = 62, ow = Math.ceil(nx * C), oh = Math.ceil(ny * C), used = new Uint8Array(ow * oh), out = [];
  const grad = (x, y) => { const q = (y / C | 0) * nx + (x / C | 0); return [GX[q], GY[q]]; };
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const step = 1.7, order = [];
  for (let y = 4; y < oh - 6; y += step) for (let x = 4; x < ow - 6; x += step) order.push(x + rnd() * 1.2, y + rnd() * 1.2);
  for (let o = 0; o < order.length; o += 2) {
    const x = order[o], y = order[o + 1], [gx, gy] = grad(x, y), g = Math.hypot(gx, gy);
    if (g < FROM) continue;
    const t = Math.min(1, (g - FROM) / (FULL - FROM)), ux = gx / g, uy = gy / g, gap = 2.8 - 1.35 * Math.sqrt(t);
    let free = true;
    for (let d = -gap; d <= gap && free; d += .8) if (used[(y + ux * d | 0) * ow + (x - uy * d | 0)]) free = false;
    if (!free) continue;
    const reach = 2.2 + 2.6 * t, line = [[x, y]];
    for (const dir of [1, -1]) {
      let px = x, py = y;
      for (let l = 0; l < reach; l += 1) {
        const [a, b] = grad(px, py), e = Math.hypot(a, b); if (e < FROM * .8) break;
        const qx = px + dir * a / e, qy = py + dir * b / e; if (qx < 4 || qy < 4 || qx > ow - 5 || qy > oh - 5 || used[(qy | 0) * ow + (qx | 0)]) break;
        px = qx; py = qy; dir > 0 ? line.push([px, py]) : line.unshift([px, py]);
      }
    }
    if (line.length < 3) continue;
    for (const [a, b] of line) used[(b | 0) * ow + (a | 0)] = 1;
    const A = line.at(-1), M = line[line.length >> 1], B = line[0];   // from the top to the foot
    const dark = Math.max(.12, Math.min(1, .2 + .8 * t + .22 * (-ux - uy) * .7));   // light from the north-west
    out.push(...inv(A[0] + x0, A[1] + y0), ...inv(M[0] + x0, M[1] + y0), ...inv(B[0] + x0, B[1] + y0), dark);
  }
  const a = new Float32Array(out); postMessage({id, strokes: a}, [a.buffer]);
};
