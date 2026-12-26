// Every letter in every line of signs must be named in the lexicon of that line
import {BELIEFS, SIGNS, LEXICON, parts} from '../../public/maths/logic.js';
const need = {...SIGNS}; BELIEFS.forEach((b, i) => { need[i] = b.f; need[i + ' now'] = b.g; for (const k in b.hit) need[i + ' ' + k] = b.hit[k][1].join(' '); });
let bad = 0; const say = (...a) => { bad++; console.log(...a); };
for (const k in need) if (!(k in LEXICON)) say('no lexicon', k); for (const k in LEXICON) if (!(k in need)) say('no line', k);
for (const k in need) { const keys = (LEXICON[k] + '; ' + (k.endsWith(' now') ? LEXICON[k[0]] : '')).split('; ').map(e => e.slice(0, Math.max(0, e.lastIndexOf(': ')))).join(' '); const miss = [...new Set(parts(need[k]).flatMap(p => p.i ? [...p.t] : /^[A-Za-z]/.test(p.t) ? [p.t] : []))].filter(c => !keys.includes(c) && !(c === 'd' && /d[τtAQ]/.test(need[k])) && c !== 'max'); if (miss.length) say(k, '|', need[k], '| not named:', miss.join(' ')); }
console.log(Object.keys(need).length, 'lines,', bad, 'faults');
