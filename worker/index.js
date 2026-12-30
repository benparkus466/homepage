// The price relay for /1co/fx/ and /ko/1co/fx/, the bids of /hq/value/ (bids.js), and the messages of /hq/contact/ (letters.js). Every other address is a static file in public/.
import {bids} from './bids.js';
import {letters} from './letters.js';
export {Bids} from './bids.js';
// Readers never reach the sources: each answer is kept for a set time and shared by everyone.
const MINUTE = 55, DAY = 86400;
const OECD = {USD:'US', EUR:'AT BE EE FI FR DE GR IE IT LV LT LU NL PT SK SI ES', JPY:'JP', GBP:'GB', CHF:'CH', CAD:'CA',
  AUD:'AU', NZD:'NZ', SEK:'SE', NOK:'NO', DKK:'DK', MXN:'MX', PLN:'PL', CZK:'CZ', HUF:'HU', TRY:'TR', ILS:'IL', ISK:'IS',
  CLP:'CL', COP:'CO', CRC:'CR'};
const COUNTRIES = {...OECD, CNY:'CN', HKD:'HK', SGD:'SG', TWD:'TW', THB:'TH', INR:'IN', IDR:'ID', VND:'VN', MYR:'MY',
  PHP:'PH', BRL:'BR', ZAR:'ZA', AED:'AE', SAR:'SA', RUB:'RU'};
const MAJORS = ['USD', 'EUR', 'JPY', 'GBP', 'CNY'];
const CODES = [...MAJORS, ...Object.keys(COUNTRIES).filter(c => !MAJORS.includes(c))];
const OTHERS = CODES.filter(c => !MAJORS.includes(c));
const USD_CODES = [...CODES.filter(c => c !== 'USD'), 'KRW'];
const UNITS = Object.fromEntries(CODES.map(c => [c, ['JPY', 'IDR', 'VND'].includes(c) ? 100 : 1]));
const BANK = ['USD', 'JPY', 'EUR', 'GBP', 'CNY', 'AUD', 'CAD', 'CHF'];
const ASSETS = {BTC:'XBT', ETH:'ETH', USDT:'USDT', USDC:'USDC'};

const seconds = () => Math.floor(Date.now() / 1000);
const seoul = () => new Date(Date.now() + 9 * 3600e3).toISOString();   // read as Korean wall-clock time
const num = raw => { const n = Number(String(raw ?? '').replaceAll(',', '') || NaN); return n > 0 && n < 1e8 ? n : null; };
function stamp(at) {
  at = Math.trunc(at);
  if (!(at > 0 && at <= Date.now() / 1000 + 120)) throw new Error('Invalid time');
  return at;
}
async function text(url) {
  const r = await fetch(url, {headers: {'User-Agent': 'Mozilla/5.0 (compatible; FX-Spread/1.0)', Accept: '*/*'}, signal: AbortSignal.timeout(9000)});
  if (!r.ok) { await r.body?.cancel(); throw new Error('HTTP ' + r.status); }
  return r.text();
}
const json = async url => JSON.parse(await text(url));

/* Sources */

async function wise(code) {
  const r = await json(`https://wise.com/rates/live?source=${code}&target=KRW`);
  if (r.source !== code || r.target !== 'KRW' || !num(r.value)) throw new Error('Wrong pair');
  return {[code]: {price: num(r.value) * UNITS[code], time: stamp(r.time / 1000), source: 'Wise'}};
}

// The last point is the live price whatever the interval, and 15m is a twelfth of the size of 1m.
async function spark(codes) {
  const feed = await json('https://query1.finance.yahoo.com/v8/finance/spark?symbols=' + codes.map(c => c + '%3DX').join() + '&range=1d&interval=15m');
  const last = {};
  for (const c of codes) {
    const row = feed[c + '=X'];
    for (let i = (row?.timestamp && row.close?.length || 0) - 1; i >= 0; i--)
      if (num(row.close[i]) && row.timestamp[i]) { last[c] = {price: num(row.close[i]), time: stamp(row.timestamp[i]), source: 'Yahoo Finance'}; break; }
  }
  if (!Object.keys(last).length) throw new Error('No prices');
  return last;
}
// A closed market keeps its last price of the day, and the page prints how old it is.
async function wonSpark(codes) {
  const {KRW, ...last} = await spark(['KRW', ...codes]), out = {};
  for (const [c, q] of Object.entries(last))
    if (Math.abs(q.time - KRW.time) <= DAY) out[c] = {price: KRW.price / q.price * UNITS[c], time: Math.min(KRW.time, q.time), source: q.source};
  return out;
}

// Won bid and ask cross opposite sides of the two quotes they are made of.
async function liveRates() {
  const pairs = {};
  for (const r of await json('https://www.live-rates.com/rates')) {
    const bid = num(r?.bid), ask = num(r?.ask);
    if (bid && ask && bid <= ask) try { pairs[r.currency] = [bid, ask, stamp(Number(r.timestamp) / 1000)]; } catch {}
  }
  if (!pairs['USD/KRW']) throw new Error('No won price');
  const [kb, ka, kt] = pairs['USD/KRW'], out = {USD: {bid: kb, ask: ka, time: kt}};
  for (const c of CODES) {
    if (c === 'USD') continue;
    let b, a, at;
    if (pairs[c + '/USD']) [b, a, at] = pairs[c + '/USD'];
    else if (pairs['USD/' + c]) { const [x, y, z] = pairs['USD/' + c]; b = 1 / y; a = 1 / x; at = z; }
    else continue;
    if (Math.abs(kt - at) <= 900) out[c] = {bid: kb * b * UNITS[c], ask: ka * a * UNITS[c], time: Math.min(at, kt)};
  }
  return out;
}
function dollarBook(table) {
  const usd = table.USD, out = {KRW: usd};
  for (const [c, r] of Object.entries(table))
    if (c !== 'USD') out[c] = {bid: usd.ask * UNITS[c] / r.ask, ask: usd.bid * UNITS[c] / r.bid, time: r.time};
  return out;
}

const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
function tables(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  const cells = (part, tag) => [...part.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => plain(m[1]));
  return {values: cells(html, 'dd'), rows: html.split(/<tr\b/).slice(1).map(r => cells(r, 'td')).filter(r => r.length)};
}
// Null before the bank's first posting of the day, when its table is still empty.
async function posting() {
  const {values, rows} = tables(await text('https://spib.wooribank.com/pib/Dream?withyou=CMCOM0295')), quotes = {};
  if (!/^\d{4}\.\d\d\.\d\d \d\d:\d\d:\d\d$/.test(values[0])) return null;
  const at = values[0].replace(' ', 'T').replaceAll('.', '-') + '+09:00';
  for (const r of rows) {
    const [buy, sell, base] = [r[4], r[6], r[9]].map(num);
    if (r.length >= 10 && COUNTRIES[r[0]] && buy && sell && base && sell <= base && base <= buy)
      quotes[r[0]] = {buy, sell, base, send: num(r[2]), receive: num(r[3])};
  }
  if (!quotes.USD) throw new Error('Missing bank prices');
  return {time: stamp(Date.parse(at) / 1000), read: seconds(), asOf: at, quotes, status: 'posted'};
}

function objectAt(s, from) {
  for (let i = from, depth = 0, quoted = false; i < s.length; i++) {
    const c = s[i];
    if (quoted) { if (c === '\\') i++; else if (c === '"') quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === '{') depth++;
    else if (c === '}' && !--depth) return JSON.parse(s.slice(from, i + 1));
  }
  throw new Error('Unfinished object');
}
// The shop's own list, never the online or reservation list. MoneyBox publishes the dealer's sides.
async function shop(code) {
  // The page is large and its data is quoted inside a script, so unquote only the branch's own part.
  const raw = await text('https://m-box.com/branch/' + code), mark = '"branch":', quote = raw.includes('\\"exchangeRates\\":') ? s => s.replaceAll('"', '\\"') : s => s;
  const start = raw.lastIndexOf(quote(mark), raw.indexOf(quote('"exchangeRates":')));
  if (start < 0) throw new Error('Missing branch');
  const page = raw.slice(start, start + 60000).replaceAll('\\"', '"'), at = 0;
  const o = objectAt(page, at + mark.length), hours = o.businessHours ?? {}, day = hours.allDays, clock = seoul();
  if (o.code !== code) throw new Error('Unexpected branch');
  let status = 'unknown';
  if (hours.type === 'ALL_DAYS_SAME' && day?.openTime) {
    status = day.openTime <= clock.slice(11, 16) && clock.slice(11, 16) < day.closeTime ? 'open' : 'closed';
    if (day.breakTimes?.length || JSON.stringify(o.holidays ?? '').includes(clock.slice(0, 10))) status = 'unknown';
  }
  if (o.operationStatus !== 'OPERATING') status = 'closed';
  const quotes = {};
  for (const r of o.exchangeRates) {
    const c = r.currencyCode, sell = num(r.buyRate), buy = num(r.sellRate);
    if (UNITS[c] && sell && buy && sell <= buy && !r.excludedFromSale && !r.excludedFromPurchase)
      quotes[c] = {buy: buy * UNITS[c], sell: sell * UNITS[c], available: !(r.sameDayPickupUnavailable || o.sameDayPickupSuspended)};
  }
  if (!quotes.USD) throw new Error('Missing branch prices');
  return {time: seconds(), quotes, status};
}

const perDollar = (pair, bid, ask) => pair.endsWith('USD') ? {bid: 1 / ask, ask: 1 / bid} : {bid, ask};
// What a customer of the entry tier pays at Swissquote. Each pair is an address of its own.
const SWISSQUOTE = ['EUR/USD', 'GBP/USD', 'AUD/USD', 'NZD/USD', ...['JPY', 'CHF', 'CAD', 'SEK', 'NOK', 'DKK', 'MXN', 'PLN', 'CZK', 'HUF', 'TRY', 'ILS', 'HKD', 'SGD', 'ZAR'].map(c => 'USD/' + c)];
async function swissquote() {
  const quotes = {};
  await Promise.all(SWISSQUOTE.map(async pair => {
    try {
      const found = (await json('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/' + pair))
        .map(s => ({...s.spreadProfilePrices.find(p => p.spreadProfile === 'standard'), ts: s.ts})).filter(p => num(p.bid) && num(p.ask) && p.bid <= p.ask);
      const last = found.sort((a, b) => b.ts - a.ts)[0];
      quotes[pair.replace(/USD|\//g, '')] = {...perDollar(pair, last.bid, last.ask), time: stamp(last.ts / 1000)};
    } catch (e) { console.warn('Swissquote', pair, e.message); }
  }));
  if (!Object.keys(quotes).length) throw new Error('Missing Swissquote prices');
  return quotes;
}
// Indicative prices for the pairs that neither desk quotes. AwesomeAPI answers for all of them at once.
const AWESOME = ['KRW', 'CNY', 'TWD', 'THB', 'INR', 'IDR', 'VND', 'MYR', 'PHP', 'BRL', 'CLP', 'COP', 'ISK', 'RUB'];
async function awesome() {
  const quotes = {};
  for (const r of Object.values(await json('https://economia.awesomeapi.com.br/json/last/' + AWESOME.map(c => 'USD-' + c).join()))) {
    const bid = num(r.bid), ask = num(r.ask);
    if (r.code === 'USD' && bid && ask && bid <= ask) try { quotes[r.codein] = {bid, ask, time: stamp(Number(r.timestamp))}; } catch {}
  }
  if (!Object.keys(quotes).length) throw new Error('Missing AwesomeAPI prices');
  return quotes;
}
// The China Foreign Exchange Trade System prints the yuan's own market, in Beijing time.
async function cfets() {
  const {data, records} = await json('https://www.chinamoney.com.cn/r/cms/www/chinamoney/data/fx/rfx-sp-quot.json');
  const r = records.find(r => r.ccyPair === 'USD/CNY'), bid = num(r?.bidPrc), ask = num(r?.askPrc);
  if (!bid || !ask || bid > ask) throw new Error('Missing CFETS price');
  return {CNY: {bid, ask, time: stamp(Date.parse(data.showDateCN.replace(' ', 'T') + '+08:00') / 1000)}};
}
// A pair that hardly trades there has a price nobody would deal at, so it needs some volume in the last 24 hours.
const THIN = 100000;
async function krakenFx() {
  const {result = {}} = await json('https://api.kraken.com/0/public/Ticker?pair=EURUSD,GBPUSD,AUDUSD,USDCAD,USDCHF,USDJPY'), quotes = {};
  for (const [pair, r] of Object.entries(result)) {
    const code = ['EUR', 'GBP', 'AUD', 'CAD', 'CHF', 'JPY'].find(c => pair.includes(c)), bid = num(r.b[0]), ask = num(r.a[0]);
    if (code && bid && ask && bid <= ask && Number(r.v[1]) >= THIN) quotes[code] = {...perDollar(pair, bid, ask), time: seconds()};
  }
  if (!Object.keys(quotes).length) throw new Error('Missing Kraken prices');
  return quotes;
}

function twoSides(asks, bids, at) {
  const side = (list, sign) => list.map(([p, n]) => [num(p), num(n)]).filter(([p, n]) => p && n).sort((a, b) => sign * (a[0] - b[0]));
  asks = side(asks, 1); bids = side(bids, -1);
  if (!asks.length || !bids.length || bids[0][0] > asks[0][0]) throw new Error('Unusable order book');
  return {asks, bids, time: stamp(at)};
}
async function upbit() {
  const out = {};
  for (const r of await json('https://api.upbit.com/v1/orderbook?markets=' + Object.keys(ASSETS).map(c => 'KRW-' + c).join() + '&count=30'))
    out[r.market.slice(4)] = twoSides(r.orderbook_units.map(x => [x.ask_price, x.ask_size]), r.orderbook_units.map(x => [x.bid_price, x.bid_size]), r.timestamp / 1000);
  return out;
}
async function kraken(symbol) {
  const data = await json(`https://api.kraken.com/0/public/Depth?pair=${symbol}USD&count=50`), [book] = Object.values(data.result ?? {});
  if (data.error?.length || !book) throw new Error('Kraken book unavailable');
  return twoSides(book.asks, book.bids, seconds());
}
// Coinbase turns away some requests that come from shared addresses such as Cloudflare's.
// It has two public doors, so knock on both, twice, before giving up.
async function coinbase(code) {
  const doors = [
    async () => {
      const {pricebook: book} = await json(`https://api.coinbase.com/api/v3/brokerage/market/product_book?product_id=${code}-EUR&limit=50`);
      return twoSides(book.asks.map(x => [x.price, x.size]), book.bids.map(x => [x.price, x.size]), seconds());
    },
    async () => {
      const book = await json(`https://api.exchange.coinbase.com/products/${code}-EUR/book?level=2`);
      return twoSides(book.asks.slice(0, 50), book.bids.slice(0, 50), seconds());
    }];
  for (const wait of [0, 0, 350, 0]) {
    if (wait) await new Promise(done => setTimeout(done, wait));
    try { return await doors[0](); } catch (e) { console.warn('Coinbase', code, e.message); doors.reverse(); }
  }
  throw new Error('Coinbase book unavailable');
}

/* Keeping: ask a source again only after `ttl` seconds, and fall back on its last good answer. */

function keeper(request, ctx) {
  const url = key => new URL('/api/kept/2/' + key, request.url).href;
  const put = (key, entry, keep) => caches.default.put(url(key), new Response(JSON.stringify(entry), {headers: {'Cache-Control': 'max-age=' + keep}}));
  // onFail hears of a failure. `quota` counts the attempt itself, for a source that limits them.
  // `later` answers with the old value at once and refreshes it behind the reader's back.
  return async function kept(key, ttl, get, {keep = DAY, quota = false, later = false, onFail} = {}) {
    const read = async () => (await caches.default.match(url(key)))?.json();
    let old = await read();
    // Another reader is asking a limited source for the first time right now: wait for that answer.
    for (let i = 0; i < 8 && quota && old?.data === null && !old.gone && Date.now() / 1000 - old.at < 10; i++) { await new Promise(r => setTimeout(r, 1000)); old = await read(); }
    if (old && Date.now() / 1000 - old.at < ttl) {
      if (old.data === null && quota) { onFail?.(key); throw new Error(key + ' pending'); }
      return old.data;
    }
    const refresh = async () => {
      if (quota) await put(key, {at: seconds(), data: old?.data ?? null}, keep);
      const data = await get(old?.data);
      await put(key, {at: seconds(), data}, keep);
      return data;
    };
    if (later && old) { ctx.waitUntil(refresh().catch(e => console.warn(key, e.message))); return old.data; }
    try { return await refresh(); }
    catch (e) {
      console.warn(key, e.message);
      onFail?.(key);
      if (old?.data) return old.data;
      if (quota) await put(key, {at: seconds(), data: null, gone: true}, keep);
      throw e;
    }
  };
}
async function settle(jobs) {
  const names = Object.keys(jobs), done = await Promise.allSettled(Object.values(jobs));
  return Object.fromEntries(names.flatMap((k, i) => done[i].status === 'fulfilled' ? [[k, done[i].value]] : []));
}

/* Answers */

const PUBLISHED = /^[\d,]+\.\d\d$/;
function bankRow(day, cells) {   // hundredths of a won per unit, per 100 for the yen
  const row = cells.map(x => x?.split(' ')[0]), [base, buy, sell, send, receive] = row.map(x => PUBLISHED.test(x) ? Number(x.replace(/[,.]/g, '')) : NaN);
  if (!(0 < sell && sell <= base && base <= buy && 0 < receive && receive <= base && base <= send && buy < 2 * base)) throw new Error('Unusable bank row ' + day);
  return [day, base, buy, sell, send, receive];
}
// The saved file, plus the bank's monthly tables from its last day on, plus today's posting.
const lastPosting = (o, onFail) => o.kept('posting', MINUTE, async old => await posting() ?? old ?? null, {keep: 7 * DAY, onFail}).catch(() => null);
async function bankHistory(o) {
  const {env, request} = o;
  const saved = await (await env.ASSETS.fetch(new URL('/1co/fx/rates.json', request.url))).json();
  const today = seoul().slice(0, 10), start = new Date(Date.parse(today) - 94 * DAY * 1e3).toISOString().slice(0, 10), months = [];
  const first = [BANK.reduce((d, c) => { const last = saved.series[c].at(-1)[0]; return last < d ? last : d; }, today), start].sort()[1];
  for (let [y, m] = first.split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= today.slice(0, 7); m === 12 ? (y++, m = 1) : m++)
    months.push(`${y}${String(m).padStart(2, '0')}`);
  const now = await lastPosting(o), series = {};
  await Promise.all(BANK.map(async code => {
    const days = new Map(saved.series[code].map(r => [r[0], r]));
    for (const rows of await Promise.all(months.map(async ym => tables(await text(`https://spot.wooribank.com/pot/Dream?withyou=CMCOM0298&INQ_DIS=${code}&INQ_DIS_K=${code}&BAS_DT=${ym}`)).rows)))
      for (const r of rows) if (/^\d{4}\.\d\d\.\d\d$/.test(r[0])) { const day = r[0].replaceAll('.', '-'); days.set(day, bankRow(day, [6, 3, 4, 1, 2].map(i => r[i]))); }
    const q = now?.quotes[code], day = now?.asOf.slice(0, 10);
    if (q && (day === today || !days.has(day))) {   // for a past day the monthly table has the closing rate
      const row = [day, ...[q.base, q.buy, q.sell, q.send, q.receive].map(n => Math.round(n * 100))], last = [...days.values()].at(-1);
      if (Math.abs(row[1] / last[1] - 1) > .1) throw new Error(code + ': daily and monthly units disagree');
      days.set(day, row);
    }
    series[code] = [...days.values()].filter(r => r[0] >= start && r[0] <= today).sort((a, b) => a[0] < b[0] ? -1 : 1);
    if (!series[code].length) throw new Error(code + ': no days');
  }));
  const row = series.USD.at(-1), last = row[0], same = saved.series.USD.at(-1).join() === row.join();
  // The monthly table gives the day without a time, so say no more than the day.
  return {series, asOf: now && now.asOf.slice(0, 10) === last && Math.round(now.quotes.USD.base * 100) === row[1] ? now.asOf : same ? saved.asOf : last};
}
const history = o => o.kept('bank-history', 3 * 3600, () => bankHistory(o), {keep: 7 * DAY, later: true})
  .catch(async () => (await o.env.ASSETS.fetch(new URL('/1co/fx/rates.json', o.request.url))).json());

// Today's posting, or before the first one of the day the latest that is known.
async function bank(o, onFail) {
  const now = await lastPosting(o, onFail), today = seoul().slice(0, 10);
  if (now?.asOf.startsWith(today)) return {...now, seen: now.read};   // a posted price holds until the next one
  const {series, asOf} = await history(o), day = asOf.slice(0, 10);
  if (now && now.asOf.slice(0, 10) > day) return now;
  if (Date.now() - Date.parse(day) > 10 * DAY * 1e3) throw new Error('Bank prices too old');
  const quotes = Object.fromEntries(BANK.map(c => {
    const [base, buy, sell, send, receive] = series[c].at(-1).slice(1).map(n => n / 100);
    return [c, {buy, sell, base, send, receive}];
  }));
  return {time: Date.parse(asOf.includes('T') ? asOf : day + 'T00:00:00+09:00') / 1000, asOf, ...(asOf === day && {day}), quotes, status: 'posted'};
}

async function won(o) {
  const failed = [], onFail = k => failed.push(k), ask = (k, ttl, get, more) => o.kept(k, ttl, get, {onFail, ...more});
  const parts = await settle({
    bank: bank(o, () => failed.push('bank')),
    book: ask('book', 1260, liveRates, {quota: true}),
    'myeongdong-main': ask('myeongdong-main', MINUTE, () => shop('myeongdong-main')),
    hongdae: ask('hongdae', MINUTE, () => shop('hongdae')),
    ...Object.fromEntries(MAJORS.map(c => [c, ask(c, MINUTE, () => wise(c))])),
    batch0: ask('batch0', MINUTE, () => wonSpark(OTHERS.slice(0, 18))),
    batch18: ask('batch18', MINUTE, () => wonSpark(OTHERS.slice(18))),
  });
  const market = Object.assign({}, ...[...MAJORS, 'batch0', 'batch18'].map(k => parts[k]));
  const rows = CODES.map(code => {
    const book = parts.book?.[code] ?? null;
    let ref = market[code] ?? null;
    if (book && (!ref || book.time - ref.time > 180)) ref = {price: (book.bid + book.ask) / 2, time: book.time, source: 'Live-Rates'};
    return {code, countries: COUNTRIES[code].split(' '), oecd: code in OECD, unit: UNITS[code], market: ref, book};
  });
  const desks = Object.fromEntries(['myeongdong-main', 'hongdae', 'bank'].filter(k => parts[k]).map(k => [k, parts[k]]));
  if (!rows.some(r => r.market)) throw new Error('No prices');
  return {checked: seconds(), rows, desks, failed};
}

// Seconds in which a price may be compared, and in which it still counts as the market. Wider or farther than 1% is a mistake.
const FRESH = 180, CURRENT = 600, OUTLIER = .01;
const SOURCES = {swissquote: 'Swissquote', cfets: 'CFETS', awesome: 'AwesomeAPI', book: 'Live-Rates'};
async function dollar(o) {
  const failed = [], onFail = k => failed.push(k), ask = (k, ttl, get, more) => o.kept(k, ttl, get, {onFail, ...more});
  const parts = await settle({
    swissquote: ask('swissquote', MINUTE, swissquote), kraken: ask('kraken', MINUTE, krakenFx),
    cfets: ask('cfets', MINUTE, cfets), awesome: ask('awesome', MINUTE, awesome),
    book: ask('book', 1260, liveRates, {quota: true}).then(dollarBook),
    usd0: ask('usd0', MINUTE, () => spark(USD_CODES.slice(0, 18))), usd18: ask('usd18', MINUTE, () => spark(USD_CODES.slice(18))),
  });
  // Nobody deals at the last three. Each fills a gap that those before it leave, and is never compared.
  const desks = Object.fromEntries(['swissquote', 'kraken', 'cfets', 'awesome', 'book'].map((k, i) => [k, {quotes: {}, status: i < 2 ? 'posted' : 'snapshot'}]));
  const refs = {...parts.usd0, ...parts.usd18};
  const rows = USD_CODES.map(code => {
    let ref = refs[code] ?? null;
    const live = [];
    let book = null, source = null;
    for (const k in desks) {
      const b = parts[k]?.[code];
      const snapshot = desks[k].status === 'snapshot';
      if (!b || snapshot && source || b.ask / b.bid - 1 > OUTLIER || seconds() - b.time > 4 * DAY) continue;
      if (ref && Math.abs((b.bid + b.ask) / 2 / ref.price - 1) > OUTLIER) continue;
      desks[k].quotes[code] = {buy: b.ask, sell: b.bid, time: b.time};
      if (!source && k !== 'kraken') [book, source] = [b, SOURCES[k]];
      if (!snapshot && !failed.includes(k) && seconds() - b.time <= FRESH) live.push(b);
    }
    // The market is the middle of the best ask and the best bid, so it always lies between the two that are printed.
    if (live.length) ref = {price: (Math.min(...live.map(b => b.ask)) + Math.max(...live.map(b => b.bid))) / 2, time: Math.min(...live.map(b => b.time)), source: 'Best quotes'};
    else if (book && (!ref || book.time >= Math.min(ref.time, seconds() - CURRENT))) ref = {price: (book.bid + book.ask) / 2, time: book.time, source};
    return {code, countries: (COUNTRIES[code] ?? 'KR').split(' '), oecd: code in OECD || code === 'KRW', unit: 1, market: ref, book, source};
  });
  if (!rows.some(r => r.market)) throw new Error('No prices');
  return {checked: seconds(), rows, desks, failed};
}

async function books(homeKey, homeBook) {   // the coin's price at home and on Kraken, side by side
  const jobs = {};
  for (const [code, symbol] of Object.entries(ASSETS))
    jobs[code] = Promise.all([homeBook(code), kraken(symbol)]).then(([a, usd]) => ({[homeKey]: a, usd}));
  const found = await settle(jobs);
  if (!Object.keys(found).length) throw new Error('No order books');
  return {checked: seconds(), books: found};
}
async function dollarHistory() {
  const day = back => new Date(Date.now() - back * DAY * 1e3).toISOString().slice(0, 10);
  const r = await json(`https://api.frankfurter.dev/v1/${day(94)}..${day(0)}?from=USD&to=EUR,GBP,JPY,CAD,CHF,AUD,KRW,CNY`);
  if (r.base !== 'USD' || !r.rates) throw new Error('Missing history');
  return {checked: seconds(), rates: r.rates};
}

const ANSWERS = {
  '/api/fx': o => o.kept('answer-fx', MINUTE, () => won(o), {keep: 600}),
  '/api/usd': o => o.kept('answer-usd', MINUTE, () => dollar(o), {keep: 600}),
  '/api/transfers': o => o.kept('answer-transfers', 25, () => { const all = upbit(); return books('krw', async c => (await all)[c] ?? Promise.reject(new Error(c))); }, {keep: 600}),
  '/api/usd-transfers': o => o.kept('answer-usd-transfers', 25, () => books('eur', coinbase), {keep: 600}),
  '/api/usd-history': o => o.kept('answer-usd-history', 3600, dollarHistory, {keep: 7 * DAY}),
  '/api/bank-history': history,
};

export default {
  async fetch(request, env, ctx) {
    const {pathname} = new URL(request.url);
    if (pathname === '/api/bids') {
      try { return await bids(request, env); }
      catch (e) { console.error(pathname, e.message); return Response.json({error: 'The book cannot be reached for the moment.'}, {status: 503, headers: {'Cache-Control': 'no-store'}}); }
    }
    if (pathname === '/api/letters') {
      try { return await letters(request, env); }
      catch (e) { console.error(pathname, e.message); return Response.json({error: 'down'}, {status: 503, headers: {'Cache-Control': 'no-store'}}); }
    }
    const answer = Object.hasOwn(ANSWERS, pathname) && ANSWERS[pathname];
    if (!answer) return pathname.startsWith('/api/') ? new Response('Not found', {status: 404}) : env.ASSETS.fetch(request);
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
    const headers = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'};
    try { return Response.json(await answer({request, env, kept: keeper(request, ctx)}), {headers}); }
    catch (e) {
      console.error(pathname, e.message);
      return Response.json({error: 'Prices are unavailable for the moment.'}, {status: 503, headers});
    }
  },
};
