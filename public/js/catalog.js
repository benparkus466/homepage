/* catalog.js — behaviour for the HTML that build.py pre-renders from catalog.xml. No fetch, no dependencies.
 * Every list, spec sheet and concept link is already in the page; this file only adds:
 *
 *   [data-tree]       search box + category chips filter the rows; URL #CAT, #CAT.SUB or #CAT.SUB.TOPIC
 *                     scrolls to (and filters to) that section
 *   [data-concepts]   the Wiki: #concept-id highlights that entry
 *   a.term            concept link: hover or focus shows a card built from its data-en / data-ko / data-gloss / data-n
 *   [data-copy]       copy-to-clipboard buttons (IDs, citations)
 *   details.menu      the header menu: closes on Escape, on a click outside it, and after a link is chosen
 *   a[href="#top"]    back to top: scrolls the page to 0 (the sticky header can't be a jump target)
 *   [data-site]       a work that is a web page of its own: one click opens that page in a new tab, and this tab
 *                     goes on to the work's record
 *   --header-h        the header's real height (it wraps on narrow screens)
 *   ?names            shows the names of the parts on the page (js/names.js, from src/parts.xml)
 */
(function () {
  'use strict';

  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var KO = document.documentElement.lang === 'ko' || location.pathname.indexOf('/ko/') === 0;
  var T = KO ? { copied: '복사됨', wiki: '누르면 위키 항목', works: function (n) { return n + '편에 나옴'; } }
             : { copied: 'Copied', wiki: 'Click for the Wiki entry', works: function (n) { return 'In ' + n + ' work' + (n > 1 ? 's' : ''); } };
  function target() {
    try { return document.getElementById(decodeURIComponent(location.hash.slice(1))); }
    catch (error) { return null; }
  }

  var themeToggle = document.querySelector('[data-theme-toggle]');
  if (themeToggle) {
    var dark = false;
    try { dark = localStorage.getItem('parkus-theme') === 'dark'; } catch (error) {}
    function applyTheme() {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      themeToggle.setAttribute('aria-pressed', String(dark));
      var themeColor = document.querySelector('meta[name="theme-color"]');
      if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    }
    applyTheme();
    themeToggle.hidden = false;
    themeToggle.addEventListener('click', function () {
      dark = !dark;
      applyTheme();
      try { localStorage.setItem('parkus-theme', dark ? 'dark' : 'light'); } catch (error) {}
    });
  }

  /* ---------- header height → --header-h ---------- */
  function syncHeader() { var h = document.querySelector('.top'); if (h) document.documentElement.style.setProperty('--header-h', h.offsetHeight + 'px'); }
  syncHeader(); window.addEventListener('resize', syncHeader);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHeader);

  if (new URLSearchParams(location.search).has('names')) {
    var names = document.createElement('script');
    names.src = document.currentScript.src.replace(/catalog\.js.*$/, 'names.js');
    document.body.appendChild(names);
  }

  /* ---------- the Index tree: search, chips, #place ---------- */
  each(document.querySelectorAll('[data-tree]'), function (el) {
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
      var t = target(); if (!t || !el.contains(t)) return;
      var chip = el.querySelector('.chip[data-f="' + t.id.split('.')[0] + '"]');
      if (chip) chip.click();
      each(el.querySelectorAll('.is-target'), function (x) { x.classList.remove('is-target'); });
      t.classList.add('is-target'); t.scrollIntoView();
    }
    window.addEventListener('hashchange', goHash);
    goHash();
  });

  /* ---------- the Wiki: highlight #concept ---------- */
  function goConcept() {
    var t = target(); if (!t || !t.classList.contains('concept')) return;
    each(document.querySelectorAll('.concept.is-target'), function (x) { x.classList.remove('is-target'); });
    t.classList.add('is-target'); t.scrollIntoView();
  }
  if (document.querySelector('[data-concepts]')) { window.addEventListener('hashchange', goConcept); goConcept(); }

  /* ---------- concept links: hover / focus card ---------- */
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
  function show(a) {
    var k = ensureCard(), d = a.dataset, n = +d.n || 0; clearTimeout(hideT);
    k.innerHTML = '<p class="termcard__terms"><strong>' + esc(d.en) + '</strong>' + (d.ko && location.pathname.startsWith('/ko/') ? '<span lang="ko">' + esc(d.ko) + '</span>' : '') + '</p>' +
      '<p class="termcard__gloss">' + esc(d.gloss) + '</p>' +
      '<p class="termcard__foot">' + (n ? T.works(n) + ' · ' : '') + T.wiki + '</p>';
    k.hidden = false; a.setAttribute('aria-describedby', 'termcard');
    var r = a.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    var x = Math.min(Math.max(8, r.left), vw - k.offsetWidth - 8), y = r.bottom + 8;
    if (y + k.offsetHeight > window.innerHeight - 8) y = r.top - k.offsetHeight - 8;
    k.style.left = (x + window.scrollX) + 'px'; k.style.top = (y + window.scrollY) + 'px';
  }
  function hide() { clearTimeout(hideT); hideT = setTimeout(function () { if (card) card.hidden = true; }, 140); }
  each(document.querySelectorAll('a.term[data-gloss]'), function (a) {
    a.addEventListener('mouseenter', function () { show(a); });
    a.addEventListener('focus', function () { show(a); });
    a.addEventListener('mouseleave', hide);
    a.addEventListener('blur', hide);
  });

  /* ---------- header menu ---------- */
  each(document.querySelectorAll('details.menu'), function (menu) {
    function close() { if (menu.open) menu.open = false; }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.open) { close(); menu.querySelector('summary').focus(); }
    });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target)) close(); });
    menu.addEventListener('click', function (e) { if (e.target.closest('.menu__panel a')) close(); });
  });

  /* ---------- what is behind a header link: css/style.css opens the panel while a mouse rests on the link ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') each(document.querySelectorAll('.peek:hover'), function (peek) {
      peek.classList.add('is-shut');
      peek.addEventListener('mouseleave', function () { peek.classList.remove('is-shut'); }, { once: true });
    });
  });
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) each(document.querySelectorAll('details.menu'), function (menu) {
    var timer, rested = false;   // opened by resting on it: the first click then keeps it open
    menu.addEventListener('mouseenter', function () {
      clearTimeout(timer);
      if (!menu.open) timer = setTimeout(function () { menu.open = rested = true; }, 120);
    });
    menu.addEventListener('mouseleave', function () { clearTimeout(timer); if (rested) timer = setTimeout(function () { menu.open = rested = false; }, 180); });
    menu.querySelector('summary').addEventListener('click', function (e) { clearTimeout(timer); if (rested) { e.preventDefault(); rested = false; } });
  });

  /* ---------- cash value: the highest bids on this work (worker/bids.js) ---------- */
  var cells = document.querySelectorAll('[data-bids]');
  if (cells.length) fetch('/api/bids').then(function (r) { return r.json(); }).then(function (book) {
    var names = { service: 'Usage License', ip: 'IP License (Derivative)', goodwill: 'Brand &amp; Endorsement', ownership: 'Outright Assignment' };
    each(cells, function (cell) {
      var bids = book.best[cell.getAttribute('data-bids')] || {}, known = Object.keys(names).filter(function (k) { return bids[k]; });
      if (cell.classList.contains('worth')) {   // the line under a project: the right that has an ask, or else the first with a bid
        var right = cell.getAttribute('data-right') || known[0];
        if (!bids[right]) return;
        if (!cell.hasAttribute('data-right')) cell.href += '&for=' + right;
        cell.querySelector('[data-side="bid"]').textContent = (bids[right] / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
      } else if (known.length) cell.innerHTML = known.map(function (k) {
        return 'USD ' + (bids[k] / 100).toLocaleString('en-US', { minimumFractionDigits: bids[k] % 100 ? 2 : 0 }) + ' <small>' + names[k] + '</small>';
      }).join(', ');
    });
  }).catch(function () {});

  /* ---------- the bookshelf: a mouse takes hold of it anywhere, on a book too, and pulls. A finger scrolls it anyway ---------- */
  each(document.querySelectorAll('.shelf__row'), function (row) {
    var held = null, rest = 0, still = window.matchMedia('(prefers-reduced-motion: reduce)');
    function room() { row.classList.toggle('is-long', row.scrollWidth > row.clientWidth + 1); }
    function settle() { clearTimeout(rest); row.classList.remove('is-moving'); }
    new ResizeObserver(room).observe(row);
    row.addEventListener('dragstart', function (e) { e.preventDefault(); });
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button || e.offsetY > row.clientHeight && e.target === row) return;   // the scroll bar has its own hand
      held = { x: e.clientX, left: row.scrollLeft, id: e.pointerId, moved: false, trail: [[e.timeStamp, e.clientX]] };
    });
    row.addEventListener('pointermove', function (e) {
      if (!held || !held.moved && Math.abs(e.clientX - held.x) < 5) return;
      if (!held.moved) { held.moved = true; settle(); row.setPointerCapture(held.id); row.classList.add('is-held', 'is-moving'); }
      row.scrollLeft = held.left - (e.clientX - held.x);
      held.trail.push([e.timeStamp, e.clientX]);
      while (held.trail.length > 2 && e.timeStamp - held.trail[0][0] > 90) held.trail.shift();
    });
    function drop(e) {
      if (!held) return;
      var was = held;
      setTimeout(function () { held = null; });   // the click of this pull comes first
      if (!was.moved) return;
      row.classList.remove('is-held');
      // It runs on a little, and stops with a book at the edge.
      var first = was.trail[0], fast = e.timeStamp - first[0] < 140 ? (first[1] - e.clientX) / Math.max(e.timeStamp - first[0], 16) : 0;
      var end = row.scrollWidth - row.clientWidth, aim = Math.min(Math.max(row.scrollLeft + fast * 260, 0), end), edge = row.firstElementChild.offsetLeft, to = end;
      each(row.children, function (book) { var at = Math.min(book.offsetLeft - edge, end); if (Math.abs(at - aim) < Math.abs(to - aim)) to = at; });
      row.scrollTo({ left: to, behavior: still.matches ? 'instant' : 'smooth' });
      rest = setTimeout(settle, 700);
    }
    row.addEventListener('pointerup', drop);
    row.addEventListener('pointercancel', drop);
    row.addEventListener('scrollend', function () { if (!held) settle(); });
    row.addEventListener('click', function (e) { if (held && held.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  });

  /* ---------- language switch: slide the knob, then go to the other language's page ---------- */
  each(document.querySelectorAll('a.langswitch'), function (sw) {
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches, initial = sw.getAttribute('aria-checked');
    window.addEventListener('pageshow', function (e) { if (e.persisted) sw.setAttribute('aria-checked', initial); });   // back from the other page
    sw.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;   // new tab: plain link
      e.preventDefault();
      sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
      setTimeout(function () { location.href = sw.href; }, still ? 0 : 120);
    });
    sw.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); sw.click(); } });
  });

  /* ---------- back to top: the header is sticky (always "in view"), so scroll the page itself ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#top"]'); if (!a) return;
    e.preventDefault();
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' });
    var logo = document.querySelector('.top .logo'); if (logo) logo.focus({ preventScroll: true });
  });

  /* ---------- a work that is a web page of its own ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[data-site]');
    if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    window.open(a.dataset.site, '_blank', 'noopener');
  });

  /* ---------- copy buttons ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b || !navigator.clipboard) return;
    if (!b.dataset.label) b.dataset.label = b.textContent;
    navigator.clipboard.writeText(b.getAttribute('data-copy')).then(function () {
      b.textContent = T.copied;
      setTimeout(function () { b.textContent = b.dataset.label; }, 1200);
    }, function () {});
  });
})();
