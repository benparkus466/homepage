// The messages from the form Talk to us on /hq/contact/. They are kept beside the bids (table "letters" in worker/bids.js) and are never
// given out: Parkus reads them in the Cloudflare dashboard.
//   GET  /api/letters   {"key": "…"}   the public key of Cloudflare's check for people (Turnstile), or null when it is not set up
//   POST /api/letters   {"first", "last", "email", "organization", "website", "about", "check"}   → {"n": 4}, or {"error": "form" | "mail" | "human" | "slow" | "full"}
// The check needs TURNSTILE_SITE in wrangler.jsonc and the secret TURNSTILE_SECRET in the dashboard. On this computer .dev.vars holds Cloudflare's own test keys.
import {EMAIL} from './bids.js';
const HEADERS = {'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex'};
const say = (error, status) => Response.json({error}, {status, headers: HEADERS});
const FIELDS = {first: 80, last: 80, email: 254, organization: 120, website: 200, about: 4000};

async function person(env, token, address) {
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({secret: env.TURNSTILE_SECRET, response: token, remoteip: address}), signal: AbortSignal.timeout(9000)});
  return (await r.json()).success === true;
}

export async function letters(request, env) {
  if (request.method === 'GET' || request.method === 'HEAD') return Response.json({key: env.TURNSTILE_SECRET && env.TURNSTILE_SITE || null}, {headers: HEADERS});
  if (request.method !== 'POST') return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD, POST'}});
  let from = '', sent;   // only the site's own page may send a message
  try { from = new URL(request.headers.get('Origin')).host; } catch {}
  if (from !== new URL(request.url).host || !request.headers.get('Content-Type')?.startsWith('application/json')) return say('form', 403);
  try {
    const text = await request.text();
    if (text.length < 24000) sent = JSON.parse(text);
  } catch {}
  if (!sent || typeof sent !== 'object') return say('form', 400);
  const letter = {};
  for (const [name, most] of Object.entries(FIELDS)) {
    const value = typeof sent[name] === 'string' ? sent[name].trim() : '';
    if (value.length > most || !value && name !== 'website') return say(name === 'email' ? 'mail' : 'form', 400);
    letter[name] = value;
  }
  if (!EMAIL.test(letter.email)) return say('mail', 400);
  const address = request.headers.get('CF-Connecting-IP') ?? 'local';
  if (env.TURNSTILE_SECRET && env.TURNSTILE_SITE && (typeof sent.check !== 'string' || !sent.check || !await person(env, sent.check, address))) return say('human', 403);
  if (sent.fax) return Response.json({n: 0}, {status: 201, headers: HEADERS});   // a machine filled in the field that nobody sees; nothing is kept
  const answer = await env.BIDS.get(env.BIDS.idFromName('book')).letter(address, letter);
  return answer.error ? say(answer.error, 429) : Response.json(answer, {status: 201, headers: HEADERS});
}
