// Language routing for parkuslabs.com. Everything else is served straight from public/ (env.ASSETS).
//
//   1. ?lang=en|ko         the reader pressed the EN/한 switch: remember it in a cookie, then drop the query.
//   2. preferred language  the cookie if there is one, otherwise Korean for visitors in South Korea (Cloudflare's
//                          request.cf.country === 'KR'), English for everyone else.
//   3. Korean preferred    an English page that has a Korean twin under /ko/ (front page, Index, Wiki, Contact,
//                          Recruiters) redirects there with a 302. Works, letters and archives have no twin and stay.
//   Korean pages never redirect to English: a /ko/ link opened from abroad stays Korean.

const COOKIE = 'lang';
const YEAR = 60 * 60 * 24 * 365;

function cookieLang(request) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)lang=(en|ko)(?:;|$)/);
  return m ? m[1] : null;
}

function redirect(location, setLang) {
  const headers = { Location: location, 'Cache-Control': 'private, no-store', Vary: 'Cookie' };
  if (setLang) headers['Set-Cookie'] = `${COOKIE}=${setLang}; Path=/; Max-Age=${YEAR}; SameSite=Lax; Secure`;
  return new Response(null, { status: 302, headers });
}

// "/", "/index.html" → "/"; "/wiki/index.html" → "/wiki/"; anything that is not a page → null
function pageDir(path) {
  if (path === '/' || path === '/index.html') return '/';
  const m = path.match(/^\/([a-z0-9-]+)\/(?:index\.html)?$/);
  return m ? `/${m[1]}/` : null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'GET' && request.method !== 'HEAD') return env.ASSETS.fetch(request);

    const asked = url.searchParams.get('lang');
    if (asked === 'en' || asked === 'ko') {
      url.searchParams.delete('lang');
      return redirect(url.pathname + url.search + url.hash, asked);
    }

    const country = request.cf && request.cf.country;
    const lang = cookieLang(request) || (country === 'KR' ? 'ko' : 'en');
    const dir = pageDir(url.pathname);

    if (lang === 'ko' && dir && dir !== '/ko/') {
      const twin = '/ko' + dir;
      const probe = await env.ASSETS.fetch(new Request(new URL(twin, url), { method: 'HEAD' }));
      if (probe.status === 200) return redirect(twin + url.search);
    }
    return env.ASSETS.fetch(request);
  },
};
