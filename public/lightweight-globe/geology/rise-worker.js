// For every point of the map: how high must the sea stand before water from the open sea reaches it?
// The answer is the lowest pass on the best way in from the coast. A flood that starts at the sea and always goes on
// from its lowest point finds it in one sweep (priority flood, Barnes and others 2014). After that the slider only compares numbers.
onmessage = e => {
  const { w, h, E, water, sea, key } = e.data, n = w * h, P = new Float32Array(n).fill(200), Q = 20, top = 80 * Q, drawer = Array.from({ length: top + 1 }, () => []), done = new Uint8Array(n), DX = [-1, 0, 1, -1, 1, -1, 0, 1], DY = [-1, -1, -1, 0, 0, 1, 1, 1];
  for (let k = 0; k < n; k++) if (sea[k]) { P[k] = 0; drawer[0].push(k); }
  for (let b = 0; b <= top; b++) { const d = drawer[b]; while (d.length) { const k = d.pop(); if (done[k]) continue; done[k] = 1; const x = k % w, y = (k - x) / w, p = P[k];
    for (let i = 0; i < 8; i++) { const a = x + DX[i], c = y + DY[i]; if (a < 0 || c < 0 || a >= w || c >= h) continue; const m = c * w + a; if (done[m]) continue; const q = Math.max(p, E[m]); if (q < P[m]) { P[m] = q; if (q <= 80) drawer[Math.max(b, Math.ceil(q * Q))].push(m); } } } }
  const o = new Float32Array(4 * n); for (let k = 0; k < n; k++) { o[4 * k] = P[k]; o[4 * k + 1] = water[k] ? 0 : 1; o[4 * k + 2] = Math.min(200, E[k]); } postMessage({ o, w, h, key }, [o.buffer]);
};
