/* catalog.js — reads catalog.xml and renders everything that depends on it. No build step, no dependencies.
 *
 *   [data-menu="CATEGORY"]                  header dropdown: the category's subcategories and topics
 *   [data-tree] (+data-shelf, data-search, data-filters)
 *                                           the Index: category › subcategory › topic, with works and cross-listings;
 *                                           optional search box and category chips. URL #CAT, #CAT.SUB or #CAT.SUB.TOPIC
 *                                           scrolls to (and filters to) that section.
 *   [data-concepts]                         the Wiki (glossary)
 *   [data-meta="updated"|"count"]           small facts (count: data-shelf, default all)
 *   <pv-work id="ID"></pv-work>             a work's spec sheet: ID, title, place, kind, date, version, status, scope,
 *                                           concepts and a ready-to-copy citation
 *   <pv-term ref="concept-id">text</pv-term>
 *                                           inline concept link: blue, hover/focus shows a short card, click opens the
 *                                           Wiki entry. A ref that is not in catalog.xml renders grey and dashed.
 */
(function () {
  'use strict';

  var me = document.currentScript;
  var ROOT = me && me.src ? new URL('../', me.src) : new URL('./', location.href);
  function url(p) { return new URL(p, ROOT).href; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function txt(el, tag) { var n = el.getElementsByTagName(tag)[0]; return n ? n.textContent.trim() : ''; }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function kids(el, tag) { return Array.prototype.filter.call(el.children, function (c) { return c.tagName === tag; }); }
  function ymd(s) { return s.slice(0, 4) + '-' + s.slice(4, 6) + '-' + s.slice(6, 8); }
  var ID_RE = /^([A-Z0-9]+)-([A-Z0-9]+)-(\d{8})$/;   // CATEGORY-SUBCATEGORY-YYYYMMDD

  /* ---------- header height → --header-h (the header wraps to two rows on narrow screens) ---------- */
  function syncHeader() { var h = document.querySelector('.top'); if (h) document.documentElement.style.setProperty('--header-h', h.offsetHeight + 'px'); }
  syncHeader(); window.addEventListener('resize', syncHeader);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHeader);

  /* ---------- catalog.xml → model ---------- */
  function parse(xml) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('catalog.xml is not well-formed XML');
    var root = doc.documentElement;
    var M = { updated: root.getAttribute('updated') || '', author: root.getAttribute('author') || 'PARKUS', cats: [], cat: {}, works: [], concepts: {}, conceptList: [] };

    kids(root, 'category').forEach(function (c, i) {
      var cat = { code: c.getAttribute('code'), title: c.getAttribute('title'), shelf: c.getAttribute('shelf') || 'work', idx: String(i + 1).padStart(2, '0'), subs: [], sub: {} };
      kids(c, 'sub').forEach(function (s) {
        var sub = { code: s.getAttribute('code'), title: s.getAttribute('title'), shelf: s.getAttribute('shelf') || cat.shelf, cat: cat, topics: [], topic: {} };
        kids(s, 'topic').forEach(function (t) {
          var top = { code: t.getAttribute('code'), title: t.getAttribute('title'), sub: sub };
          sub.topics.push(top); sub.topic[top.code] = top;
        });
        cat.subs.push(sub); cat.sub[sub.code] = sub;
      });
      M.cats.push(cat); M.cat[cat.code] = cat;
    });

    function place(path) {   // "CAT.SUB[.TOPIC]" → {cat, sub, topic}
      var p = (path || '').split('.'), cat = M.cat[p[0]], sub = cat && cat.sub[p[1]], topic = sub && p[2] ? sub.topic[p[2]] : null;
      return sub ? { cat: cat, sub: sub, topic: topic || null } : null;
    }

    kids(root, 'work').forEach(function (w) {
      var id = w.getAttribute('id') || '', m = ID_RE.exec(id), cat = m && M.cat[m[1]], sub = cat && cat.sub[m[2]];
      if (!sub) { console.warn('catalog.xml: ID does not match CATEGORY-SUBCATEGORY-YYYYMMDD or uses an undeclared code:', id); return; }
      var o = {
        id: id, cat: cat, sub: sub, topic: sub.topic[w.getAttribute('topic')] || null, shelf: sub.shelf, date: ymd(m[3]),
        status: w.getAttribute('status') || 'planned', version: w.getAttribute('version') || '',
        title: txt(w, 'title'), kind: txt(w, 'kind'), scope: txt(w, 'scope'), note: txt(w, 'note'), uses: [], listed: []
      };
      each(w.getElementsByTagName('uses'), function (u) { o.uses.push(u.getAttribute('ref')); });
      each(w.getElementsByTagName('listed'), function (l) { var pl = place(l.getAttribute('in')); if (pl) o.listed.push(pl); else console.warn('catalog.xml: unknown place in <listed>:', l.getAttribute('in')); });
      o.href = o.shelf === 'letters' ? url('letters/w/' + id + '.html')
             : o.shelf === 'archive' ? url('archive/' + id + '/index.html')
             : url('w/' + id + '.html');
      M.works.push(o);
    });

    kids(root, 'concept').forEach(function (c) {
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
  function path(c, s, t) { return [c.code, s && s.code, t && t.code].filter(Boolean).join('.'); }
  function sectionHref(c, s, t) { return (c.shelf === 'letters' ? url('letters/index.html') : url('index/index.html')) + '#' + path(c, s, t); }

  /* ---------- header dropdowns ---------- */
  function renderMenus(M) {
    each(document.querySelectorAll('[data-menu]'), function (g) {
      var c = M.cat[g.getAttribute('data-menu')], top = g.querySelector('.nav__top'); if (!c || !top) return;
      top.insertAdjacentHTML('beforeend', '<span class="nav__caret" aria-hidden="true"></span>');
      g.insertAdjacentHTML('beforeend', '<div class="nav__menu"><ul>' + c.subs.map(function (s) {
        return '<li><a href="' + sectionHref(c, s) + '">' + esc(s.title) + '</a>' +
          (s.topics.length ? '<ul>' + s.topics.map(function (t) { return '<li><a href="' + sectionHref(c, s, t) + '">' + esc(t.title) + '</a></li>'; }).join('') + '</ul>' : '') +
          '</li>';
      }).join('') + '</ul></div>');
    });
  }

  /* ---------- the Index tree ---------- */
  function rowHtml(w, via) {
    var hay = (w.id + ' ' + w.title + ' ' + w.kind + ' ' + w.scope + ' ' + w.cat.title + ' ' + w.sub.title + ' ' + (w.topic ? w.topic.title : '')).toLowerCase();
    return '<li data-text="' + esc(hay) + '"><a class="row" href="' + w.href + '">' +
      '<span class="row__id">' + w.id + '</span>' +
      '<span class="row__title">' + esc(w.title) + (via ? '<em class="row__via">→ ' + esc(w.cat.title) + ' › ' + esc(w.sub.title) + '</em>' : '') +
        (w.note ? '<small>' + esc(w.note) + '</small>' : '') + '</span>' +
      '<span class="row__kind">' + esc(w.kind) + '</span>' +
      '<span class="row__date">' + w.date + '</span>' +
      '<span class="row__ver">' + (w.version ? 'v' + esc(w.version) : '—') + '</span>' +
      '<span class="row__status">' + badge(w.status) + '</span></a></li>';
  }
  function rowsAt(M, c, s, t) {
    var own = M.works.filter(function (w) { return w.cat === c && w.sub === s && (t ? w.topic === t : !w.topic); });
    var via = M.works.filter(function (w) { return w.listed.some(function (l) { return l.cat === c && l.sub === s && (t ? l.topic === t : !l.topic); }); });
    return own.map(function (w) { return rowHtml(w, false); }).concat(via.map(function (w) { return rowHtml(w, true); }));
  }
  function list(rows) { return rows.length ? '<ol class="cat__rows">' + rows.join('') + '</ol>' : '<p class="tree__empty">No entries yet.</p>'; }

  function renderTree(el, M) {
    var shelf = el.getAttribute('data-shelf') || 'all';
    var cats = M.cats.map(function (c) {
      return { c: c, subs: c.subs.filter(function (s) { return shelf === 'all' || s.shelf === shelf; }) };
    }).filter(function (x) { return x.subs.length; });
    var h = '';
    if (el.hasAttribute('data-search')) {
      h += '<div class="tree__tools"><label class="search"><span class="search__label">Find</span>' +
        '<input type="search" placeholder="Title, ID, kind…" autocomplete="off" spellcheck="false" aria-label="Find articles"></label>';
      if (el.hasAttribute('data-filters') && cats.length > 1) {
        h += '<div class="chips" role="group" aria-label="Filter by category"><button type="button" class="chip" aria-pressed="true" data-f="*">All</button>' +
          cats.map(function (x) { return '<button type="button" class="chip" aria-pressed="false" data-f="' + x.c.code + '">' + esc(x.c.title) + '</button>'; }).join('') + '</div>';
      }
      h += '</div><p class="tree__none" hidden>Nothing matches.</p>';
    }
    h += '<div class="cat__head" aria-hidden="true"><span>ID</span><span>Title</span><span>Kind</span><span>Date</span><span>Ver.</span><span>Status</span></div>';
    h += cats.map(function (x) {
      var c = x.c;
      return '<section class="tree__cat" id="' + path(c) + '" data-cat="' + c.code + '">' +
        '<h2 class="cat__title"><span class="cat__idx">' + c.idx + '</span>' + esc(c.title) + '</h2>' +
        x.subs.map(function (s) {
          var own = rowsAt(M, c, s, null), showOwn = own.length || !s.topics.length;
          return '<section class="tree__sub" id="' + path(c, s) + '">' +
            '<h3 class="tree__subtitle">' + esc(s.title) + '<code>' + c.code + '-' + s.code + '</code></h3>' +
            (showOwn ? list(own) : '') +
            s.topics.map(function (t) {
              return '<section class="tree__topic" id="' + path(c, s, t) + '"><h4 class="tree__topictitle">' + esc(t.title) + '</h4>' + list(rowsAt(M, c, s, t)) + '</section>';
            }).join('') + '</section>';
        }).join('') + '</section>';
    }).join('');
    el.innerHTML = h;

    var input = el.querySelector('input[type=search]'), none = el.querySelector('.tree__none'), cat = '*';
    function apply() {
      var q = input ? input.value.trim().toLowerCase() : '', any = false;
      each(el.querySelectorAll('.tree__cat'), function (sec) {
        var catOk = cat === '*' || sec.getAttribute('data-cat') === cat, hits = 0;
        each(sec.querySelectorAll('li[data-text]'), function (li) { var ok = catOk && (!q || li.getAttribute('data-text').indexOf(q) !== -1); li.hidden = !ok; if (ok) hits++; });
        each(sec.querySelectorAll('.tree__empty'), function (p) { p.hidden = !!q; });
        each(sec.querySelectorAll('.tree__sub, .tree__topic'), function (s) { s.hidden = !!q && !s.querySelector('li[data-text]:not([hidden])'); });
        sec.hidden = !catOk || (!!q && !hits);
        if (!sec.hidden) any = true;
      });
      if (none) none.hidden = any;
    }
    if (input) input.addEventListener('input', apply);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      cat = b.getAttribute('data-f');
      each(el.querySelectorAll('.chip'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      apply();
    });
    function goHash() {
      var id = decodeURIComponent(location.hash.slice(1)).replace(/^c-/, ''), target = id && document.getElementById(id);
      if (!target || !el.contains(target)) return;
      var code = id.split('.')[0], chip = el.querySelector('.chip[data-f="' + code + '"]');
      if (chip) chip.click();
      each(el.querySelectorAll('.is-target'), function (t) { t.classList.remove('is-target'); });
      target.classList.add('is-target'); target.scrollIntoView();
    }
    window.addEventListener('hashchange', goHash);
    goHash();
  }

  /* ---------- spec sheet ---------- */
  function cell(k, v, wide) { return '<div class="spec__cell' + (wide ? ' spec__cell--wide' : '') + '"><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function renderWork(el, M) {
    var id = el.getAttribute('id'), w = M.works.filter(function (x) { return x.id === id; })[0];
    if (!w) { el.innerHTML = '<p class="spec__id"><span>' + esc(id) + '</span></p><p class="empty">This ID is not in the catalogue.</p>'; return; }
    var home = w.shelf === 'letters' ? ['Miscellany', url('letters/index.html')]
             : w.shelf === 'archive' ? ['Archives', url('archive/index.html')]
             : ['Index', url('index/index.html')];
    var where = esc(w.cat.title) + ' › ' + esc(w.sub.title) + (w.topic ? ' › ' + esc(w.topic.title) : '');
    var also = w.listed.map(function (l) { return '<a href="' + sectionHref(l.cat, l.sub, l.topic) + '">' + esc(l.cat.title) + ' › ' + esc(l.sub.title) + (l.topic ? ' › ' + esc(l.topic.title) : '') + '</a>'; }).join(', ');
    var cite = M.author + '. “' + w.title + '.” ' + w.id + (w.version ? ', v' + w.version : '') + ', ' + w.date + '. ' + w.href;
    document.body.setAttribute('data-cat', w.cat.code);
    el.innerHTML =
      '<nav class="crumb" aria-label="Breadcrumb"><a href="' + home[1] + '">' + home[0] + '</a><span aria-hidden="true">/</span>' +
        '<a href="' + sectionHref(w.cat) + '">' + esc(w.cat.title) + '</a><span aria-hidden="true">/</span>' +
        '<a href="' + sectionHref(w.cat, w.sub) + '">' + esc(w.sub.title) + '</a>' +
        (w.topic ? '<span aria-hidden="true">/</span><a href="' + sectionHref(w.cat, w.sub, w.topic) + '">' + esc(w.topic.title) + '</a>' : '') + '</nav>' +
      '<p class="spec__id"><span>' + w.id + '</span><button type="button" class="btn" data-copy="' + w.id + '">Copy ID</button></p>' +
      '<h1>' + esc(w.title) + '</h1><div class="bar"></div>' +
      '<dl class="spec">' +
        cell('Place', where) +
        cell('Kind', esc(w.kind) || '—') +
        cell('Date', w.date) +
        cell('Version', w.version ? 'v' + esc(w.version) : '—') +
        cell('Status', badge(w.status)) +
        cell('Scope', esc(w.scope) || '—', true) +
        (also ? cell('Also listed in', also, true) : '') +
        (w.uses.length ? cell('Concepts', w.uses.map(function (r) {
          return '<pv-term ref="' + esc(r) + '">' + esc(M.concepts[r] ? label(M.concepts[r]) : r) + '</pv-term>';
        }).join(', '), true) : '') +
        cell('Cite as', '<code class="cite">' + esc(cite) + '</code><button type="button" class="btn" data-copy="' + esc(cite) + '">Copy</button>', true) +
      '</dl>';
  }

  /* ---------- the Wiki ---------- */
  function renderConcepts(el, M) {
    if (!M.conceptList.length) { el.innerHTML = '<p class="empty">No entries yet.</p>'; return; }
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
      '<p class="termcard__foot">' + (c.usedBy.length ? 'In ' + c.usedBy.length + ' work' + (c.usedBy.length > 1 ? 's' : '') + ' · ' : '') + 'Click for the Wiki entry</p>';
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
      a.href = url('wiki/index.html#' + encodeURIComponent(r));
      while (el.firstChild) a.appendChild(el.firstChild);
      el.appendChild(a);
      if (!c) { a.title = 'Not in the Wiki yet: ' + r; return; }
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
      renderMenus(M);
      each(document.querySelectorAll('pv-work'), function (el) { renderWork(el, M); });
      each(document.querySelectorAll('[data-tree]'), function (el) { renderTree(el, M); });
      each(document.querySelectorAll('[data-concepts]'), function (el) { renderConcepts(el, M); });
      each(document.querySelectorAll('[data-meta]'), function (el) {
        var k = el.getAttribute('data-meta');
        if (k === 'updated') el.textContent = M.updated ? ymd(M.updated) : '';
        if (k === 'count') { var s = el.getAttribute('data-shelf') || 'all'; el.textContent = M.works.filter(function (w) { return s === 'all' || w.shelf === s; }).length; }
      });
      upgradeTerms(M);
      syncHeader();
      window.PARKUS = { catalog: M };
    })
    .catch(function (err) {
      console.error(err);
      each(document.querySelectorAll('[data-tree],[data-concepts],pv-work'), function (el) {
        el.insertAdjacentHTML('beforeend', '<p class="empty">The catalogue could not be loaded.</p>');
      });
    });
})();
