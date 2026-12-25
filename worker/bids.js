// The bids typed on /hq/value/. A bid is a number, the work it is for and the right it is for; nothing about the visitor is kept.
//   GET  /api/bids   {"total": 3, "best": {"SITE": {"ownership": 120000}, …}}   the highest bid for each right, in US cents
//   POST /api/bids   {"work": "SITE" or a work ID, "right": "service", "price": 1200}   → {"n": 4, …the same}
import {DurableObject} from 'cloudflare:workers';

const RIGHTS = ['service', 'ip', 'goodwill', 'ownership'];
const STRUCK = [];   // the numbers of bids that Parkus has taken off the book, such as [12, 40]
const HOUR = 3600e3, MOST = 1e9;

export class Bids extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS bids (n INTEGER PRIMARY KEY AUTOINCREMENT, work TEXT NOT NULL, claim TEXT NOT NULL, cents INTEGER NOT NULL, at INTEGER NOT NULL)');
    this.recent = new Map();   // address → times of its bids in the last hour; only in memory, to stop a machine from filling the book
  }
  book() {
    if (this.kept) return this.kept;
    const off = STRUCK.length ? `WHERE n NOT IN (${STRUCK.map(Number).join()})` : '', best = {};
    let total = 0;
    for (const r of this.sql.exec(`SELECT work, claim, MAX(cents) AS cents, COUNT(*) AS bids FROM bids ${off} GROUP BY work, claim`)) {
      (best[r.work] ??= {})[r.claim] = r.cents;
      total += r.bids;
    }
    return this.kept = {total, best};
  }
  add(address, work, claim, cents) {
    const now = Date.now();
    for (const [a, times] of this.recent) if (now - times.at(-1) > HOUR) this.recent.delete(a);
    const times = (this.recent.get(address) ?? []).filter(t => now - t < HOUR);
    if (times.length >= 30 || now - (times.at(-1) ?? 0) < 1000) return {error: 'slow'};
    if (this.sql.exec('SELECT COUNT(*) AS n FROM bids WHERE at > ?', now - 24 * HOUR).one().n >= 3000) return {error: 'full'};
    this.recent.set(address, [...times, now]);
    const {n} = this.sql.exec('INSERT INTO bids (work, claim, cents, at) VALUES (?, ?, ?, ?) RETURNING n', work, claim, cents, now).one();
    this.kept = null;
    return {n, ...this.book()};
  }
}

const HEADERS = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'};
const say = (error, status) => Response.json({error}, {status, headers: HEADERS});

export async function bids(request, env) {
  const url = new URL(request.url), book = env.BIDS.get(env.BIDS.idFromName('book'));
  if (request.method === 'GET' || request.method === 'HEAD') return Response.json(await book.book(), {headers: HEADERS});
  if (request.method !== 'POST') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD, POST'}});
  // Only the site's own page may send a bid.
  let from = '';
  try { from = new URL(request.headers.get('Origin')).host; } catch {}
  if (from !== url.host || !request.headers.get('Content-Type')?.startsWith('application/json')) return say('Send the bid from the price page.', 403);
  let bid;
  try {
    const text = await request.text();
    if (text.length < 500) bid = JSON.parse(text);
  } catch {}
  const {work, right, price} = bid ?? {}, cents = Math.round(price * 100);
  if (typeof price !== 'number' || !(cents >= 1) || price > MOST) return say('Type a price between 0.01 and 1,000,000,000 US dollars.', 400);
  if (!RIGHTS.includes(right) || typeof work !== 'string' || !/^[A-Z0-9-]{4,60}$/.test(work)) return say('Choose a work and a right.', 400);
  if (work !== 'SITE') {
    const catalog = await (await env.ASSETS.fetch(new URL('/catalog.xml', url))).text();
    if (!catalog.includes(`<work id="${work}"`)) return say('This work is not in the catalogue.', 400);
  }
  const answer = await book.add(request.headers.get('CF-Connecting-IP') ?? 'local', work, right, cents);
  if (answer.error) return say(answer.error === 'slow' ? 'That was quick. Wait a moment and bid again.' : 'The book is full for today. Bid again tomorrow.', 429);
  return Response.json(answer, {status: 201, headers: HEADERS});
}
