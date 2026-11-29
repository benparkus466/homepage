/* catalog.js — reads catalog.xml and renders everything that depends on it. No build step, no dependencies.
 *
 *   [data-catalog="work|letters|archive"]  grouped list of the works on that shelf ([data-filters] adds category chips)
 *   [data-concepts]                         the glossary
 *   [data-meta="updated"]                   catalogue date
 *   [data-meta="count" data-shelf="…"]      number of works on a shelf
 *   [data-sub="CATEGORY" data-shelf="…"]    titles of that category's works (front-page panels)
 *   #c-CATEGORY in the URL                  filters the catalogue to that category and scrolls to it
 *   <pv-work id="ID"></pv-work>             a work's spec sheet: ID, title, category, kind, date, version, status,
 *                                           scope, concepts and a ready-to-copy citation
 *   <pv-term ref="concept-id">text</pv-term>
 *                                           inline concept link: blue, hover/focus shows a short card, click opens the
 *                                           glossary entry. A ref that is not in catalog.xml renders grey and dashed.
 */
(function () {
  'use strict';

  var me = document.currentScript;
  var ROOT = new URL('../', me ? me.src : location.href);   // js/ sits at the site root
  function url(p) { return new URL(p, ROOT).href; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(el, tag) { var n = el.getElementsByTagName(tag)[0]; return n ? n.textContent.trim() : ''; }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function ymd(s) { return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
  var ID_RE = /^([A-Z0-9]+)-([A-Z0-9]+)-(\d{8})$/;   // CATEGORY-SUBCATEGORY-YYYYMMDD

  /* ---------- catalog.xml → model ---------- */
  function parse(xml) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('catalog.xml is not well-formed XML');
    var root = doc.documentElement;
    var M = { updated: root.getAttribute('updated') || '', author: root.getAttribute('author') || 'PARKUS', cats: [], cat: {}, works: [], concepts: {}, conceptList: [] };

    each(root.getElementsByTagName('category'), function (c, i) {
      var cat = { code: c.getAttribute('code'), title: c.getAttribute('title'), shelf: c.getAttribute('shelf') || 'work', idx: String(i + 1).padStart(2, '0'), sub: {} };
      each(c.getElementsByTagName('sub'), function (s) {
        cat.sub[s.getAttribute('code')] = { code: s.getAttribute('code'), title: s.getAttribute('title'), shelf: s.getAttribute('shelf') || cat.shelf };
      });
      M.cats.push(cat); M.cat[cat.code] = cat;
    });

    each(root.getElementsByTagName('work'), function (w) {
      var id = w.getAttribute('id') || '', m = ID_RE.exec(id), cat = m && M.cat[m[1]], sub = cat && cat.sub[m[2]];
      if (!sub) { console.warn('catalog.xml: ID does not match CATEGORY-SUBCATEGORY-YYYYMMDD or uses an undeclared code:', id); return; }
      var o = {
        id: id, cat: cat, sub: sub, shelf: sub.shelf, date: ymd(m[3]),
        status: w.getAttribute('status') || 'planned', version: w.getAttribute('version') || '',
        title: txt(w, 'title'), kind: txt(w, 'kind'), scope: txt(w, 'scope'), note: txt(w, 'note'), uses: []
      };
      each(w.getElementsByTagName('uses'), function (u) { o.uses.push(u.getAttribute('ref')); });
      o.href = o.shelf === 'letters' ? url('letters/w/' + id + '.html')
             : o.shelf === 'archive' ? url('archive/' + id + '/index.html')
             : url('w/' + id + '.html');
      M.works.push(o);
    });

    each(root.getElementsByTagName('concept'), function (c) {
      var o = { id: c.getAttribute('id'), terms: {}, gloss: txt(c, 'gloss'), usedBy: [] };
      each(c.getElementsByTagName('term'), function (t) { o.terms[t.getAttribute('lang') || 'en'] = t.textContent.trim(); });
      M.concepts[o.id] = o; M.conceptList.push(o);
    });
    M.works.forEach(function (w) { w.uses.forEach(function (r) { if (M.concepts[r]) M.concepts[r].usedBy.push(w); }); });
    M.conceptList.sort(function (a, b) { return label(a).localeCompare(label(b)); });
    return M;
  }
  function label(c) { return c.terms.en || c.terms.ko || c.id; }
  function badge(s) { return '<span class="status status--' + esc(s) + '">' + esc(s) + '</span>'; }

  /* ---------- lists ---------- */
  function renderList(el, M) {
    var shelf = el.getAttribute('data-catalog');
    var works = M.works.filter(function (w) { return w.shelf === shelf; });
    if (!works.length) { el.innerHTML = '<p class="empty">Nothing catalogued here yet.</p>'; return; }
    var groups = M.cats.map(function (c) { return { cat: c, items: works.filter(function (w) { return w.cat === c; }) }; })
                       .filter(function (g) { return g.items.length; });
    var h = '';
    if (el.hasAttribute('data-filters') && groups.length > 1) {
      h += '<div class="chips" role="group" aria-label="Filter by category">' +
        '<button type="button" class="chip" aria-pressed="true" data-f="*">All <span>' + works.length + '</span></button>' +
        groups.map(function (g) {
          return '<button type="button" class="chip" aria-pressed="false" data-f="' + g.cat.code + '">' + esc(g.cat.title) + ' <span>' + g.items.length + '</span></button>';
        }).join('') + '</div>';
    }
    h += '<div class="cat__head" aria-hidden="true"><span>ID</span><span>Title</span><span>Kind</span><span>Date</span><span>Ver.</span><span>Status</span></div>';
    h += groups.map(function (g) {
      return '<section class="cat__group" data-cat="' + g.cat.code + '">' +
        '<h2 class="cat__title"><span class="cat__idx">' + g.cat.idx + '</span>' + esc(g.cat.title) + '</h2>' +
        '<ol class="cat__rows">' + g.items.map(function (w) {
          return '<li><a class="row" href="' + w.href + '">' +
            '<span class="row__id">' + w.id + '</span>' +
            '<span class="row__title">' + esc(w.title) + (w.note ? '<small>' + esc(w.note) + '</small>' : '') + '</span>' +
            '<span class="row__kind">' + esc(w.kind) + '</span>' +
            '<span class="row__date">' + w.date + '</span>' +
            '<span class="row__ver">' + (w.version ? 'v' + esc(w.version) : '—') + '</span>' +
            '<span class="row__status">' + badge(w.status) + '</span></a></li>';
        }).join('') + '</ol></section>';
    }).join('');
    el.innerHTML = h;
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      var f = b.getAttribute('data-f');
      each(el.querySelectorAll('.chip'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      each(el.querySelectorAll('.cat__group'), function (g) { g.hidden = f !== '*' && g.getAttribute('data-cat') !== f; });
    });
  }

  /* ---------- spec sheet ---------- */
  function cell(k, v, wide) { return '<div class="spec__cell' + (wide ? ' spec__cell--wide' : '') + '"><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function renderWork(el, M) {
    var id = el.getAttribute('id'), w = M.works.filter(function (x) { return x.id === id; })[0];
    if (!w) { el.innerHTML = '<p class="spec__id"><span>' + esc(id) + '</span></p><p class="empty">This ID is not in the catalogue.</p>'; return; }
    var home = w.shelf === 'letters' ? ['Letters', url('letters/index.html')]
             : w.shelf === 'archive' ? ['Archive', url('archive/index.html')]
             : ['Catalogue', url('index.html')];
    var cite = M.author + '. “' + w.title + '.” ' + w.id + (w.version ? ', v' + w.version : '') + ', ' + w.date + '. ' + w.href;
    document.body.setAttribute('data-cat', w.cat.code);
    el.innerHTML =
      '<nav class="crumb" aria-label="Breadcrumb"><a href="' + home[1] + '">' + home[0] + '</a><span aria-hidden="true">/</span><span>' +
        esc(w.cat.title) + '</span><span aria-hidden="true">/</span><span>' + esc(w.sub.title) + '</span></nav>' +
      '<p class="spec__id"><span>' + w.id + '</span><button type="button" class="btn" data-copy="' + w.id + '">Copy ID</button></p>' +
      '<h1>' + esc(w.title) + '</h1><div class="bar"></div>' +
      '<dl class="spec">' +
        cell('Category', esc(w.cat.title) + ' › ' + esc(w.sub.title)) +
        cell('Kind', esc(w.kind) || '—') +
        cell('Date', w.date) +
        cell('Version', w.version ? 'v' + esc(w.version) : '—') +
        cell('Status', badge(w.status)) +
        cell('Scope', esc(w.scope) || '—', true) +
        (w.uses.length ? cell('Concepts', w.uses.map(function (r) {
          return '<pv-term ref="' + esc(r) + '">' + esc(M.concepts[r] ? label(M.concepts[r]) : r) + '</pv-term>';
        }).join(', '), true) : '') +
        cell('Cite as', '<code class="cite">' + esc(cite) + '</code><button type="button" class="btn" data-copy="' + esc(cite) + '">Copy</button>', true) +
      '</dl>';
  }

  /* ---------- glossary ---------- */
  function renderConcepts(el, M) {
    if (!M.conceptList.length) { el.innerHTML = '<p class="empty">No concepts yet.</p>'; return; }
    el.innerHTML = '<dl class="glossary">' + M.conceptList.map(function (c) {
      return '<div class="concept" id="' + esc(c.id) + '">' +
        '<dt><span class="concept__en">' + esc(c.terms.en || c.id) + '</span>' +
          (c.terms.ko ? '<span class="concept__ko" lang="ko">' + esc(c.terms.ko) + '</span>' : '') +
          '<a class="concept__anchor" href="#' + esc(c.id) + '" aria-label="Link to ' + esc(label(c)) + '">#</a></dt>' +
        '<dd class="concept__gloss">' + esc(c.gloss || 'Definition pending.') + '</dd>' +
        '<dd class="concept__uses">' + (c.usedBy.length
          ? 'Appears in ' + c.usedBy.map(function (w) { return '<a href="' + w.href + '">' + w.id + '</a>'; }).join(', ')
          : 'Not yet cited in any work.') + '</dd></div>';
    }).join('') + '</dl>';
    var t = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (t) { t.classList.add('is-target'); t.scrollIntoView(); }
  }

  /* ---------- inline concept links + hover card ---------- */
  var card = null, hideT = 0;
  function ensureCard() {
    if (card) return card;
    card = document.createElement('div');
    card.className = 'termcard'; card.id = 'termcard'; card.setAttribute('role', 'tooltip'); card.hidden = true;
    card.addEventListener('mouseenter', function () { clearTimeout(hideT); });
    card.addEventListener('mouseleave', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') card.hidden = true; });
    document.body.appendChild(card);
    return card;
  }
  function show(a, c) {
    var k = ensureCard(); clearTimeout(hideT);
    k.innerHTML = '<p class="termcard__terms"><strong>' + esc(c.terms.en || c.id) + '</strong>' + (c.terms.ko ? '<span lang="ko">' + esc(c.terms.ko) + '</span>' : '') + '</p>' +
      '<p class="termcard__gloss">' + esc(c.gloss || 'Definition pending.') + '</p>' +
      '<p class="termcard__foot">' + (c.usedBy.length ? 'In ' + c.usedBy.length + ' work' + (c.usedBy.length > 1 ? 's' : '') + ' · ' : '') + 'Click for the full entry</p>';
    k.hidden = false; a.setAttribute('aria-describedby', 'termcard');
    var r = a.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    var x = Math.min(Math.max(8, r.left), vw - k.offsetWidth - 8), y = r.bottom + 8;
    if (y + k.offsetHeight > window.innerHeight - 8) y = r.top - k.offsetHeight - 8;
    k.style.left = (x + window.scrollX) + 'px'; k.style.top = (y + window.scrollY) + 'px';
  }
  function hide() { clearTimeout(hideT); hideT = setTimeout(function () { if (card) card.hidden = true; }, 140); }
  function upgradeTerms(M) {
    each(document.querySelectorAll('pv-term:not([data-up])'), function (el) {
      el.setAttribute('data-up', '');
      var r = el.getAttribute('ref') || '', c = M.concepts[r], a = document.createElement('a');
      a.className = 'term' + (c ? '' : ' term--missing');
      a.href = url('concepts.html#' + encodeURIComponent(r));
      while (el.firstChild) a.appendChild(el.firstChild);
      el.appendChild(a);
      if (!c) { a.title = 'Not defined yet: ' + r; return; }
      a.addEventListener('mouseenter', function () { show(a, c); });
      a.addEventListener('focus', function () { show(a, c); });
      a.addEventListener('mouseleave', hide);
      a.addEventListener('blur', hide);
    });
  }

  /* ---------- copy buttons ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b || !navigator.clipboard) return;
    if (!b.dataset.label) b.dataset.label = b.textContent;
    navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function () {
      b.textContent = 'Copied';
      setTimeout(function () { b.textContent = b.dataset.label; }, 1200);
    }, function () {});
  });

  /* ---------- go ---------- */
  fetch(url('catalog.xml'), { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('catalog.xml: HTTP ' + r.status); return r.text(); })
    .then(parse)
    .then(function (M) {
      each(document.querySelectorAll('pv-work'), function (el) { renderWork(el, M); });
      each(document.querySelectorAll('[data-catalog]'), function (el) { renderList(el, M); });
      each(document.querySelectorAll('[data-concepts]'), function (el) { renderConcepts(el, M); });
      each(document.querySelectorAll('[data-meta]'), function (el) {
        var k = el.getAttribute('data-meta');
        if (k === 'updated') el.textContent = M.updated ? ymd(M.updated) : '';
        if (k === 'count') { var s = el.getAttribute('data-shelf') || 'work'; el.textContent = M.works.filter(function (w) { return w.shelf === s; }).length; }
      });
      // front-page panels: small line listing what each category holds on a shelf
      each(document.querySelectorAll('[data-sub]'), function (el) {
        var code = el.getAttribute('data-sub'), shelf = el.getAttribute('data-shelf');
        var ws = M.works.filter(function (w) { return w.cat.code === code && (!shelf || w.shelf === shelf); });
        if (el.tagName === 'UL') el.innerHTML = ws.map(function (w) {
          return '<li><a href="' + w.href + '"><span>' + esc(w.title) + '</span><small>' + w.id + '</small></a></li>';
        }).join('');
        else el.textContent = ws.map(function (w) { return w.title; }).join(' · ');
      });
      upgradeTerms(M);
      // "#c-PROJECTS" → filter the catalogue to that category and scroll to it
      function applyHash() {
        var m = /^#c-([A-Z0-9]+)$/.exec(location.hash), list = document.querySelector('[data-catalog][data-filters]');
        if (!m || !list) return;
        var chip = list.querySelector('.chip[data-f="' + m[1] + '"]');
        if (chip) chip.click();
        (document.getElementById('catalogue') || list).scrollIntoView();
      }
      window.addEventListener('hashchange', applyHash);
      applyHash();
      window.PARKUS = { catalog: M };
    })
    .catch(function (err) {
      console.error(err);
      each(document.querySelectorAll('[data-catalog],[data-concepts],pv-work'), function (el) {
        el.insertAdjacentHTML('beforeend', '<p class="empty">The catalogue could not be loaded.</p>');
      });
    });
})();
