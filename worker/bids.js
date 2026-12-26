// The bids typed on /hq/value/. A bid is a number, the work and the right it is for, and the email of the visitor, so that Parkus can
// answer. The email is only written here: no address of this server gives it out. Parkus reads it in the Cloudflare dashboard.
//   GET  /api/bids   {"total": 3, "best": {"SITE": {"ownership": 120000}, …}}   the highest bid for each right, in US cents
//        ?of=SITE, BOOK or a work ID adds, for the whole book, "count" (bids for each right) and "tape" (the last 30 bids: work, right, cents,
//        second, the highest bid before it or null), and for that work "trail" (each time the highest bid went up: second, cents),
//        "levels" (the five highest prices of a right: cents, bids, second of the last) and "days" (bids a day in Korean time: days
//        since 1970, bids). Every second is rounded down to the minute.
//   POST /api/bids   {"work": "SITE", "BOOK" or a work ID, "right": "service", "price": 1200, "email": "a@b.com"}   → {"n": 4, "total": 4, "best": …}
import {DurableObject} from 'cloudflare:workers';

const RIGHTS = ['service', 'ip', 'goodwill', 'ownership'];
const STRUCK = [];   // the numbers of bids that Parkus has taken off the book, such as [12, 40]
const HOUR = 3600e3, MOST = 1e9, WORK = /^[A-Z0-9-]{4,60}$/;
export const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;

export class Bids extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS bids (n INTEGER PRIMARY KEY AUTOINCREMENT, work TEXT NOT NULL, claim TEXT NOT NULL, cents INTEGER NOT NULL, at INTEGER NOT NULL, email TEXT)');
    // The bids before 26 December 2026 have no email.
    if (![...this.sql.exec('PRAGMA table_info(bids)')].some(c => c.name === 'email')) this.sql.exec('ALTER TABLE bids ADD COLUMN email TEXT');
    this.sql.exec('CREATE TABLE IF NOT EXISTS letters (n INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, first TEXT NOT NULL, last TEXT NOT NULL, email TEXT NOT NULL, organization TEXT NOT NULL, website TEXT NOT NULL, about TEXT NOT NULL)');
    this.writers = new Map();   // the same for the messages of worker/letters.js
    this.recent = new Map();   // address → times of its bids in the last hour; only in memory, to stop a machine from filling the book
  }
  book(of) {
    if (!this.kept) this.kept = this.read();
    const {total, best, trails} = this.kept;
    if (!of) return {total, best};
    const off = STRUCK.length ? `n NOT IN (${STRUCK.map(Number).join()})` : '1', kept = this.kept, count = {}, levels = {}, days = {};
    if (!kept.tape) {
      for (const r of this.sql.exec(`SELECT work, claim, COUNT(*) AS bids FROM bids WHERE ${off} GROUP BY work, claim`)) (count[r.work] ??= {})[r.claim] = r.bids;
      kept.count = count;
      kept.tape = [...this.sql.exec(`SELECT work, claim, cents, at, (SELECT MAX(cents) FROM bids AS b WHERE b.work = a.work AND b.claim = a.claim AND b.n < a.n AND b.${off === '1' ? 'n > 0' : off}) AS before
        FROM bids AS a WHERE a.${off === '1' ? 'n > 0' : off} ORDER BY n DESC LIMIT 30`)].map(r => [r.work, r.claim, r.cents, Math.floor(r.at / 6e4) * 60, r.before]);
    }
    for (const r of this.sql.exec(`SELECT * FROM (SELECT claim, cents, COUNT(*) AS bids, MAX(at) AS at, ROW_NUMBER() OVER (PARTITION BY claim ORDER BY cents DESC) AS place
      FROM bids WHERE work = ? AND ${off} GROUP BY claim, cents) WHERE place <= 5 ORDER BY place`, of)) (levels[r.claim] ??= []).push([r.cents, r.bids, Math.floor(r.at / 6e4) * 60]);
    for (const r of this.sql.exec(`SELECT claim, (at + 32400000) / 86400000 AS day, COUNT(*) AS bids FROM bids WHERE work = ? AND ${off} GROUP BY claim, day ORDER BY day`, of))
      (days[r.claim] ??= []).push([Math.floor(r.day), r.bids]);
    return {total, best, trail: trails[of] ?? {}, count: kept.count, tape: kept.tape, levels, days};
  }
  read() {
    const off = STRUCK.length ? `WHERE n NOT IN (${STRUCK.map(Number).join()})` : '', best = {}, trails = {};
    let total = 0;
    for (const r of this.sql.exec(`SELECT work, claim, MAX(cents) AS cents, COUNT(*) AS bids FROM bids ${off} GROUP BY work, claim`)) {
      (best[r.work] ??= {})[r.claim] = r.cents;
      total += r.bids;
    }
    // A bid is on the trail when no earlier one was as high. A trail longer than 400 is thinned; its last bid always stays.
    for (const r of this.sql.exec(`SELECT work, claim, cents, at FROM (SELECT *, MAX(cents) OVER (PARTITION BY work, claim ORDER BY n
      ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS before FROM bids ${off}) WHERE before IS NULL OR cents > before ORDER BY n`))
      ((trails[r.work] ??= {})[r.claim] ??= []).push([Math.floor(r.at / 6e4) * 60, r.cents]);
    for (const rights of Object.values(trails)) for (const [claim, t] of Object.entries(rights)) {
      const every = Math.ceil(t.length / 400);
      rights[claim] = t.filter((_, i) => i % every === 0 || i === t.length - 1);
    }
    return {total, best, trails};
  }
  add(address, work, claim, cents, email) {
    const now = Date.now();
    for (const [a, times] of this.recent) if (now - times.at(-1) > HOUR) this.recent.delete(a);
    const times = (this.recent.get(address) ?? []).filter(t => now - t < HOUR);
    if (times.length >= 30 || now - (times.at(-1) ?? 0) < 1000) return {error: 'slow'};
    if (this.sql.exec('SELECT COUNT(*) AS n FROM bids WHERE at > ?', now - 24 * HOUR).one().n >= 3000) return {error: 'full'};
    this.recent.set(address, [...times, now]);
    const {n} = this.sql.exec('INSERT INTO bids (work, claim, cents, at, email) VALUES (?, ?, ?, ?, ?) RETURNING n', work, claim, cents, now, email).one();
    this.kept = null;
    return {n, ...this.book()};
  }
  letter(address, {first, last, email, organization, website, about}) {   // from worker/letters.js; `at` is Korean time
    const now = Date.now(), at = new Date(now + 9 * HOUR).toISOString().slice(0, 19).replace('T', ' ');
    for (const [a, times] of this.writers) if (now - times.at(-1) > HOUR) this.writers.delete(a);
    const times = (this.writers.get(address) ?? []).filter(t => now - t < HOUR);
    if (times.length >= 5 || now - (times.at(-1) ?? 0) < 3000) return {error: 'slow'};
    if (this.sql.exec('SELECT COUNT(*) AS n FROM letters WHERE at > ?', new Date(now - 15 * HOUR).toISOString().slice(0, 19).replace('T', ' ')).one().n >= 300) return {error: 'full'};
    this.writers.set(address, [...times, now]);
    return {n: this.sql.exec('INSERT INTO letters (at, first, last, email, organization, website, about) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING n', at, first, last, email, organization, website, about).one().n};
  }
}

const HEADERS = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'};
const say = (error, status) => Response.json({error}, {status, headers: HEADERS});

export async function bids(request, env) {
  const url = new URL(request.url), book = env.BIDS.get(env.BIDS.idFromName('book'));
  if (request.method === 'GET' || request.method === 'HEAD') {
    const of = url.searchParams.get('of') ?? '';
    return Response.json(await book.book(WORK.test(of) ? of : ''), {headers: HEADERS});
  }
  if (request.method !== 'POST') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD, POST'}});
  // Only the site's own page may send a bid.
  let from = '';
  try { from = new URL(request.headers.get('Origin')).host; } catch {}
  if (from !== url.host || !request.headers.get('Content-Type')?.startsWith('application/json')) return say('Send the bid from the price page.', 403);
  let bid;
  try {
    const text = await request.text();
    if (text.length < 800) bid = JSON.parse(text);
  } catch {}
  const {work, right, price, email} = bid ?? {}, cents = Math.round(price * 100);
  if (typeof price !== 'number' || !(cents >= 1) || price > MOST) return say('Type a price between 0.01 and 1,000,000,000 US dollars.', 400);
  if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email)) return say('Write an email that we can answer.', 400);
  if (!RIGHTS.includes(right) || typeof work !== 'string' || !WORK.test(work)) return say('Choose a work and a right.', 400);
  if (work !== 'SITE' && work !== 'BOOK') {   // the whole site, and this book itself
    const catalog = await (await env.ASSETS.fetch(new URL('/catalog.xml', url))).text();
    const line = catalog.match(new RegExp(`<work id="${work}"[^>]*>`))?.[0];
    if (!line || line.includes(' in="')) return say('This work is not in the catalogue.', 400);   // a piece is not sold by itself
  }
  const answer = await book.add(request.headers.get('CF-Connecting-IP') ?? 'local', work, right, cents, email);
  if (answer.error) return say(answer.error === 'slow' ? 'That was quick. Wait a moment and bid again.' : 'The book is full for today. Bid again tomorrow.', 429);
  return Response.json(answer, {status: 201, headers: HEADERS});
}
