// The model runs beside the page so that the globe and the controls stay smooth.
import { Delta } from './delta.js';
let d = new Delta(), on = false, speed = 2, shown = 0;
const send = () => { const n = d.W * d.H, f = new Float32Array(n * 4); for (let i = 0; i < n; i++) { f[4 * i] = d.z[i] - d.sea; f[4 * i + 1] = Math.max(0, d.surf[i] - d.sea); f[4 * i + 2] = d.mud[i] * 9; f[4 * i + 3] = d.u[i]; } postMessage({ f, W: d.W, H: d.H, t: d.t, land: d.land(), kept: d.in ? d.volume() / d.in : 1, lost: d.in ? d.out / d.in : 0, sea: d.sea }, [f.buffer]); };
const loop = () => { if (!on) return; const a = performance.now(); for (let k = 0; k < speed; k++) d.step(); if (a - shown > 30) { shown = a; send(); } if (d.t >= 3600) { on = false; postMessage({ end: true }); send(); return; } setTimeout(loop, 0); };
onmessage = e => { const m = e.data; if (m.set) Object.assign(d, m.set); if (m.reset) { const { river, waves, tides, rise } = d; d.seed = m.reset; d.reset(); Object.assign(d, { river, waves, tides, rise }); send(); } if ('on' in m && m.on !== on) { on = m.on; if (on) loop(); } };
