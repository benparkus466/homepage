/* site.js — the site map, in one place.
 *
 * SITE below is the only list of sections and pages. From it this script renders:
 *   [data-nav]      header menu with a dropdown per section (hover or keyboard focus opens it)
 *   [data-sitemap]  the sitemap footer (after the intro on home, at the bottom of every other page)
 *   [data-list]     the item list on a section page
 *   [data-pager]    previous / next links on an item page
 *   [data-sub]      the small item line on each home panel
 *
 * To add a page: add an entry to SITE, then copy any item page (e.g. essays/aesthetics.html) to <section>/<slug>.html
 * and change its <title>, data-page and <h1>. No build step.
 */
(function () {
  'use strict';

  var SITE = [
    { id: 'projects', idx: '01', title: 'Projects', items: [
      { slug: 'vpms', title: 'VPMS Project' },
      { slug: 'narrative-ai', title: 'Narrative AI Idea Proposal' },
      { slug: 'economics-papers', title: 'Economics Papers' }
    ]},
    { id: 'essays', idx: '02', title: 'Essays', items: [
      { slug: 'philosophical-groundings', title: 'Philosophical Groundings on Projects' },
      { slug: 'aesthetics', title: 'Aesthetics' }
    ]},
    { id: 'misc', idx: '03', title: 'Miscellany', full: 'Contact, Sitemap & Miscellany', items: [
      { slug: 'literary-prose', title: 'Literary Prose' },
      { slug: 'music-critiques', title: 'Music Critiques' },
      { slug: 'serialized-novel', title: 'Serialized Novel' }
    ]}
  ];

  // Links are built from this script's own location, so pages work at any depth and under any base path.
  var me = document.currentScript;
  var ROOT = new URL('../', me ? me.src : location.href);
  function url(path) { return new URL(path, ROOT).href; }
  function catHref(c) { return url(c.id + '/index.html'); }
  function itemHref(c, it) { return url(c.id + '/' + it.slug + '.html'); }
  var CONTACT = url('misc/index.html#contact');
  function esc(s) { return String(s).replace(/[&<>"]/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]; }); }
  var ARROW = '<svg class="row__arrow" aria-hidden="true" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>';

  // <body data-page="">, "essays" (section page) or "essays/aesthetics" (item page)
  var page = (document.body.getAttribute('data-page') || '').split('/');
  var curCat = page[0], curItem = page[1];
  var cat = SITE.filter(function (c) { return c.id === curCat; })[0];
  function isCur(c, it) { return c.id === curCat && (it ? it.slug === curItem : !curItem); }
  function curAttr(c, it) { return isCur(c, it) ? ' aria-current="page"' : ''; }

  // header menu
  document.querySelectorAll('[data-nav]').forEach(function (nav) {
    nav.innerHTML = SITE.map(function (c) {
      return '<div class="nav__group nav__group--' + c.id + '">' +
        '<a class="nav__top" href="' + catHref(c) + '"' + curAttr(c) + (c.id === curCat ? ' data-active' : '') + '>' +
          esc(c.title) + '<span class="nav__caret" aria-hidden="true"></span></a>' +
        '<div class="nav__menu"><ul>' + c.items.map(function (it) {
          return '<li><a href="' + itemHref(c, it) + '"' + curAttr(c, it) + '>' + esc(it.title) + '</a></li>';
        }).join('') + '</ul></div></div>';
    }).join('') +
    '<a class="nav__top" href="#sitemap">Sitemap</a>' +
    '<a class="nav__top" href="' + CONTACT + '">Contact</a>';
  });

  // sitemap footer
  document.querySelectorAll('[data-sitemap]').forEach(function (el) {
    el.innerHTML = '<div class="sitemap__inner">' +
      '<div class="sitemap__head"><a class="logo" href="' + url('index.html') + '">PARKVS</a><span class="sitemap__label">SITEMAP</span></div>' +
      '<div class="sitemap__cols">' + SITE.map(function (c) {
        return '<section class="sitemap__col sitemap__col--' + c.id + '">' +
          '<a class="sitemap__cat" href="' + catHref(c) + '"><span class="sitemap__idx">' + c.idx + '</span>' + esc(c.full || c.title) + '</a>' +
          '<ul>' + c.items.map(function (it) {
            return '<li><a href="' + itemHref(c, it) + '"' + curAttr(c, it) + '>' + esc(it.title) + '</a></li>';
          }).join('') +
          (c.id === 'misc' ? '<li><a href="' + CONTACT + '">Contact</a></li>' : '') +
          '</ul></section>';
      }).join('') + '</div></div>';
  });

  // section page: item list
  document.querySelectorAll('[data-list]').forEach(function (el) {
    if (!cat) return;
    el.innerHTML = cat.items.map(function (it, i) {
      return '<li><a class="row" href="' + itemHref(cat, it) + '">' +
        '<span class="row__idx">' + cat.idx + '.' + (i + 1) + '</span>' +
        '<span class="row__title">' + esc(it.title) + '</span>' + ARROW + '</a></li>';
    }).join('');
  });

  // item page: previous / next within the section
  document.querySelectorAll('[data-pager]').forEach(function (el) {
    if (!cat || !curItem) return;
    var i = -1;
    cat.items.forEach(function (it, j) { if (it.slug === curItem) i = j; });
    var prev = cat.items[i - 1], next = cat.items[i + 1], h = '';
    h += prev ? '<a class="pager__prev" href="' + itemHref(cat, prev) + '"><small>← PREVIOUS</small><span>' + esc(prev.title) + '</span></a>'
              : '<a class="pager__prev" href="' + catHref(cat) + '"><small>← ALL ' + esc(cat.title.toUpperCase()) + '</small><span>' + esc(cat.title) + '</span></a>';
    if (next) h += '<a class="pager__next" href="' + itemHref(cat, next) + '"><small>NEXT →</small><span>' + esc(next.title) + '</span></a>';
    el.innerHTML = h;
  });

  // home panels: small line listing what's inside
  document.querySelectorAll('[data-sub]').forEach(function (el) {
    var c = SITE.filter(function (s) { return s.id === el.getAttribute('data-sub'); })[0];
    if (c) el.textContent = c.items.map(function (it) { return it.title; }).join(' · ');   // nbsp: a line never starts with "·"
  });

  window.SITE = SITE;
})();
