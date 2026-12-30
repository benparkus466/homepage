#!/usr/bin/env python3
"""build.py — compiles the site's pages into plain static HTML in public/.

    python build.py           build every page in src/pages/ into public/
    python build.py --check   build in memory only; exit 1 on stale output, catalogue or notation errors

Python 3.8+, standard library only. What it does, per page:
  1. Wraps the page's content (src/pages/<path>) in the shared <head>, header and footer (src/partials/), in the
     page's language (UI words from src/i18n.json; pages under src/pages/ko/ are Korean).
  2. Pre-renders everything that comes from public/catalog.xml — Index trees, the Wiki, spec sheets, the recruiters'
     bookshelf, concept links, the site map in the menu and footer, small facts — so the published HTML is complete
     without JavaScript and crawlable.
  3. Writes <title>, description, canonical URL, hreflang alternates and Open Graph tags. A work page takes them from
     its catalogue entry: og:title = <title>, og:description = <answer> (falls back to <scope>).

HTML pages and css/palette.css are generated, and so are two standalone pages: hq/editor/ and intaglio/ (Intaglio Press,
from src/intaglio/). Other assets in public/ are published as is.
Generated pages start with a "Built by build.py" comment: edit their source, not the output.

Page source format (src/pages/<same path as in public/>):

    ---
    title: Index — Parkus
    description: All our works in one searchable list.
    ---
    <main class="page"> … </main>

Front-matter keys (all optional):
    title, description     <title> and <meta name="description">; og:title/og:description default to these
    og_title, og_description
    work                   a catalogue ID: title, description, OG tags and body data-cat come from catalog.xml
    lang                   en | ko; default ko under src/pages/ko/, else en
    body_class, cat        <body class> and <body data-cat>
    current                which top-bar link is the current page: index | contact | cv
    scripts                space-separated names in public/js/, default "catalog"
    styles                 extra stylesheets, space-separated names in public/css/, loaded after style.css
                           (a work with its own design, e.g. "propositions")
    fonts                  extra font families, space-separated keys of FONTS below (e.g. "newsreader")
    robots                 e.g. "noindex" (also drops the canonical URL, and the page from sitemap.xml)
    share                  a name in public/images/share/ for og:image (default: the work's plate, or the company's shape)
    absolute               "true" → links start at the site root (/css/…), for pages served at any depth (404)

Markup that the build fills in (inside a page's content):
    <div data-tree [data-shelf="work letters"] [data-search] [data-filters] [data-no-column-headings]></div>
                           the Index; data-shelf = "all" or a space-separated list of shelves (work, letters, archive)
    <div data-concepts></div>               the Wiki
    <div data-bookshelf></div>              works with portfolio="yes", as book covers on a shelf
    <pv-work id="ID"></pv-work>             a work's spec sheet
    <pv-term ref="concept-id">text</pv-term>  concept link
    <pv-term ref="concept-id" at="section-id">text</pv-term>  link to one section of that Wiki article (no hover card)
    <pv-notation></pv-notation>             the reference table from src/notation.xml
    <pv-note ref="note-id"></pv-note>       a validated note from src/notes/<note-id>.xml
    <b data-meta="updated|count" [data-shelf]></b>
    <pv-parts></pv-parts>                   the names of the parts of the site, from src/parts.xml
    <pv-worth of="WORK-ID"></pv-worth>   the bid and the ask under a project; they lead to the valuation book
    <pv-rights></pv-rights>  <pv-desk></pv-desk>  <pv-schedule></pv-schedule>   the rights, the lines and the assets of the valuation book (hq/value/)

The names in src/parts.xml also go onto the pages: every part gets data-part="NAME" (see that file).
"""
import hashlib
import html
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET
from notation import LEGACY_WORK, Notation, PALETTE_PATH, TAG_PAGES, check_styles

ROOT = pathlib.Path(__file__).resolve().parent
SRC = ROOT / 'src'
PAGES = SRC / 'pages'
PARTIALS = SRC / 'partials'
OUT = ROOT / 'public'
CATALOG = OUT / 'catalog.xml'
MARK = '<!-- Built by build.py from src/pages/{src}. Edit the source, then run: python build.py -->'
MARK_RE = re.compile(r'<!-- Built by build\.py from src/pages/(\S+)\.')

FONT_BASE = 'family=IBM+Plex+Mono:wght@400;500;700'   # detail unit; the header face is served by style.css
FONTS = {
    'recruiter-note': 'family=Space+Grotesk:wght@700',
    'welcome-copy': 'family=Inter:wght@400;700',
    'newsreader': 'family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400',
}
ID_RE = re.compile(r'^([A-Z0-9]+)-([A-Z0-9]+)-(\d{8})(?:-[1-9][0-9]*)?$')   # CATEGORY-SUBCATEGORY-YYYYMMDD[-N]
LANGS = ('en', 'ko')
SHAPES = {'PROJECTS': '▲', 'ESSAYS': '●', 'MISC': '■', 'ARCHIVE': '◆'}
COMPANIES = {'PROJECTS': '1co', 'ESSAYS': '2co', 'MISC': '3co'}
FIRST_STAMP = 'ESSAYS-PHILOSOPHY-20261130'   # the XVI arguments: its card on the front page is written by hand

RIGHTS = {   # what a quote is for: <ask for="service" …/> in catalog.xml
    'service': ('Usage License', 'Use the page as it is, in a class, a talk, a company or a product.'),
    'ip': ('IP License (Derivative)', 'Copy, change and republish the text, the code or the design.'),
    'goodwill': ('Brand & Endorsement', 'Use the Parkus name in a link, an introduction or a joint project.'),
    'ownership': ('Outright Assignment', 'All rights in this work pass to the buyer.', 'All rights in the site, with its name and its domain, pass to the buyer.',
                  'All rights in this book, its page and its program, pass to the buyer. The bids and the emails of the bidders do not.'),
}
RIGHT_TABS = {'service': 'Usage', 'ip': 'Derivative', 'goodwill': 'Brand', 'ownership': 'Assignment'}   # its first letter follows the symbol: WALK.U
SYMBOLS = {   # the short names on the quotation board of hq/value/
    'SITE': 'PRKS', 'BOOK': 'BOOK', 'PROJECTS-INTERACTIVE-20261224-1': 'GLOB', 'PROJECTS-INTERACTIVE-20261224-2': 'BLVS', 'PROJECTS-INTERACTIVE-20261224-3': 'MATH',
    'PROJECTS-INTERACTIVE-20261224-4': 'WALK', 'PROJECTS-INTERACTIVE-20261224-5': 'PHIL', 'PROJECTS-INTERACTIVE-20261224-6': 'LANG',
    'PROJECTS-INTERACTIVE-20261224-7': 'BACH', 'PROJECTS-INTERACTIVE-20261224-8': 'FXSP', 'PROJECTS-INTERACTIVE-20261213': 'PRSS', 'PROJECTS-INTERACTIVE-20261227': 'SLEP', 'ESSAYS-PHILOSOPHY-20261130': 'GOOD', 'ESSAYS-PHILOSOPHY-20261220': 'VPMS',
    'ESSAYS-AIGENERATED-20261210': 'AIEX',
}
PRICE_RE = re.compile(r'^USD (\d{1,3}(?:,\d{3})*|\d+)(\.\d\d)?$')   # USD 1,200: asks and bids are in one currency, so they can be compared

errors, warnings = [], []


def esc(s):
    return html.escape('' if s is None else str(s), quote=True)


def ymd(s):
    return s[0:4] + '-' + s[4:6] + '-' + s[6:8]


# ---------------------------------------------------------------- catalog.xml → model

def text(el, tag):
    n = el.find(tag)
    return ' '.join((''.join(n.itertext())).split()) if n is not None else ''


def quotes(el, where):
    """The asks in an element's <cash>, each {for, price, value, date}. Bids are typed on hq/value/ and kept by worker/bids.js."""
    out = []
    cash = el.find('cash') if el is not None else None
    for q in (cash if cash is not None else ()):
        m = PRICE_RE.match(q.get('price', ''))
        if q.tag != 'ask' or q.get('for') not in RIGHTS or not m or not re.match(r'^\d{8}$', q.get('date', '')):
            errors.append('catalog.xml: %s: an ask is <ask for="%s" price="USD 1,200" date="YYYYMMDD"/>' % (where, '|'.join(RIGHTS)))
            continue
        out.append({'for': q.get('for'), 'price': q.get('price'),
                    'value': float((m.group(1) + (m.group(2) or '')).replace(',', '')), 'date': ymd(q.get('date'))})
    return out


def load_catalog():
    try:
        root = ET.parse(CATALOG).getroot()
    except ET.ParseError as e:
        errors.append('catalog.xml is not well-formed XML: %s' % e)
        return None
    M = {'updated': root.get('updated', ''), 'author': root.get('author', 'Parkus'),
         'cats': [], 'cat': {}, 'works': [], 'work': {}, 'concepts': {}, 'concept_list': [], 'cash': quotes(root, 'the whole site'), 'book': quotes(root.find('book'), 'the valuation book')}

    for i, c in enumerate(root.findall('category')):
        cat = {'code': c.get('code'), 'title': c.get('title'), 'title_ko': c.get('title-ko', ''), 'shelf': c.get('shelf', 'work'),
               'idx': '%02d' % (i + 1), 'subs': [], 'sub': {}}
        for s in c.findall('sub'):
            sub = {'code': s.get('code'), 'title': s.get('title'), 'shelf': s.get('shelf', cat['shelf']),
                   'cat': cat, 'topics': [], 'topic': {}, 'intro': s.find('intro')}
            for t in s.findall('topic'):
                top = {'code': t.get('code'), 'title': t.get('title'), 'sub': sub}
                sub['topics'].append(top)
                sub['topic'][top['code']] = top
            cat['subs'].append(sub)
            cat['sub'][sub['code']] = sub
        M['cats'].append(cat)
        M['cat'][cat['code']] = cat

    def place(p):   # "CAT.SUB[.TOPIC]" → (cat, sub, topic)
        p = (p or '').split('.')
        cat = M['cat'].get(p[0])
        sub = cat and cat['sub'].get(p[1] if len(p) > 1 else '')
        if not sub:
            return None
        topic = sub['topic'].get(p[2]) if len(p) > 2 else None
        if len(p) > 2 and not topic:
            return None
        return (cat, sub, topic)

    for w in root.findall('work'):
        wid = w.get('id', '')
        m = ID_RE.match(wid)
        cat = m and M['cat'].get(m.group(1))
        sub = cat and cat['sub'].get(m.group(2))
        if not sub:
            errors.append('catalog.xml: ID does not match CATEGORY-SUBCATEGORY-YYYYMMDD[-N] or uses an undeclared code: %s' % wid)
            continue
        if wid in M['work']:
            errors.append('catalog.xml: duplicate ID %s' % wid)
            continue
        topic = sub['topic'].get(w.get('topic')) if w.get('topic') else None
        if w.get('topic') and not topic:
            errors.append('catalog.xml: %s: topic="%s" is not declared in %s.%s' % (wid, w.get('topic'), cat['code'], sub['code']))
        f, site = w.find('file'), w.find('site')
        o = {'id': wid, 'cat': cat, 'sub': sub, 'topic': topic, 'shelf': sub['shelf'], 'date': ymd(m.group(3)),
             'status': w.get('status', 'planned'), 'version': w.get('version', ''), 'lang': w.get('lang', 'en'),
             'portfolio': w.get('portfolio') == 'yes',
             'author': text(w, 'author'),
             'title': text(w, 'title'), 'kind': text(w, 'kind'), 'scope': text(w, 'scope'), 'note': text(w, 'note'),
             'question': text(w, 'question'), 'answer': text(w, 'answer'), 'use': text(w, 'use'), 'cash': quotes(w, wid),
             'file': f.get('href') if f is not None else '',
             'site': site.get('href') if site is not None else '',   # the work is a web page of its own, public/<href> or a full URL
             'print': dict(site.attrib) if site is not None and site.get('plate') else None,   # its drawing, the part for a small one, and one line
             'uses': [u.get('ref') for u in w.findall('uses')], 'listed': [], 'in': w.get('in', ''), 'pieces': []}
        for l in w.findall('listed'):
            pl = place(l.get('in'))
            if pl:
                o['listed'].append(pl)
            else:
                errors.append('catalog.xml: %s: unknown place in <listed in="%s">' % (wid, l.get('in')))
        o['korean'] = {k: x.text.strip() for k in ('title', 'scope') for x in w.findall(k) if x.get('lang') == 'ko' and x.text}
        o['path'] = ('archive/%s/index.html' % wid if o['shelf'] == 'archive'
                     else '%s/w/%s.html' % (COMPANIES.get(cat['code'], 'hq'), wid))
        if o['status'] in ('draft', 'issued', 'revised') and not (o['question'] and o['answer'] and o['use']):
            warnings.append('catalog.xml: %s is %s but lacks <question>, <answer> or <use>' % (wid, o['status']))
        if o['file'] and not re.match(r'https?://', o['file']) and not (OUT / o['file']).exists():
            warnings.append('catalog.xml: %s: <file href="%s"> is not in public/' % (wid, o['file']))
        if o['site'] and not re.match(r'https?://', o['site']) and not (OUT / o['site'] / 'index.html').exists():
            errors.append('catalog.xml: %s: <site href="%s"> has no index.html in public/' % (wid, o['site']))
        M['works'].append(o)
        M['work'][wid] = o

    # A work with in="ID" is a piece of that work. It keeps its page, and only the whole stands in the lists.
    for w in M['works']:
        whole = M['work'].get(w['in'])
        if whole and whole is not w and not whole['in']:
            whole['pieces'].append(w)
        elif w['in']:
            errors.append('catalog.xml: %s: in="%s" is not a work that can hold it' % (w['id'], w['in']))
    M['works'] = [w for w in M['works'] if not w['in']]

    for c in root.findall('concept'):
        o = {'id': c.get('id'), 'terms': {}, 'gloss': text(c, 'gloss'), 'used_by': []}
        for t in c.findall('term'):
            o['terms'][t.get('lang', 'en')] = ' '.join(''.join(t.itertext()).split())
        M['concepts'][o['id']] = o
        M['concept_list'].append(o)
    for w in M['work'].values():
        for r in w['uses']:
            if r in M['concepts']:
                M['concepts'][r]['used_by'].append(w)
            else:
                warnings.append('catalog.xml: %s uses concept "%s", which is not declared' % (w['id'], r))
    M['concept_list'].sort(key=lambda c: label(c).lower())
    return M


def label(c):
    return c['terms'].get('en') or c['terms'].get('ko') or c['id']


def canonical(site, path):
    """Public URL of a site path, in the form the host serves it (no index.html, no .html)."""
    p = re.sub(r'(^|/)index\.html$', r'\1', path)
    p = re.sub(r'\.html$', '', p)
    return site['base_url'].rstrip('/') + '/' + p


def shelf_ok(shelves, shelf):
    return 'all' in shelves or shelf in shelves


# ---------------------------------------------------------------- rendering

class Renderer:
    def __init__(self, M, site, root, lang, T):
        self.M, self.site, self.root, self.lang, self.T = M, site, root, lang, T
        self.P = '' if lang == 'en' else lang + '/'   # where this language's own pages live

    def url(self, path):
        if path.endswith('/index.html'):
            path = path.removesuffix('index.html')
        return self.root + path

    def ct(self, c):   # a category's name in this page's language (title-ko on Korean pages; sub-levels stay English)
        return esc(c['title_ko'] if self.lang == 'ko' and c.get('title_ko') else c['title'])

    def page(self, path):   # a page that exists in both languages
        return self.url(self.P + path)

    def badge(self, s):
        return '<span class="status status--%s">%s</span>' % (esc(s), esc(s))

    @staticmethod
    def place_path(c, s=None, t=None):
        return '.'.join(x['code'] for x in (c, s, t) if x)

    def section_href(self, c, s=None, t=None):
        company = COMPANIES.get(c['code'])
        base = self.page(company + '/index.html' if company else 'hq/archives/index.html')
        return base + '#' + self.place_path(c, s, t) if s else base

    # ----- Index tree
    def site_href(self, w):
        if re.match(r'https?://', w['site']):
            return w['site']
        page = w['site'] + 'index.html'
        return self.page(page) if (SRC / 'pages/ko' / page).is_file() or (OUT / 'ko' / page).is_file() else self.url(page)

    def name_of(self, w):   # a page that also exists in Korean has its Korean name (title-ko) on the Korean cards and covers
        return (w['print'] or {}).get('title-' + self.lang, w['title'])

    def opens(self, w):   # js/catalog.js opens this page in a new tab while the link itself goes to the work's record
        return ' data-site="%s"' % esc(self.site_href(w)) if w['site'] else ''

    def drawing(self, w, shared=False):
        """The small drawing of an interactive page: the part `crop` of its plate, for a card and for a book cover. A plate that the
        page itself shows is not written twice, and the menu, which is on every page, takes all of them from images/plates.svg."""
        name, crop = w['print']['plate'], w['print']['crop']
        path = SRC / 'plates' / (name + '.svg')
        if not path.is_file():   # a plate in the sine wave is a mask of 480 x 200 (css/project-prints.css)
            x, y, wide, high = map(float, crop.split())
            return '<span class="drawing plate--%s" aria-hidden="true" style="--size:%.1f%%;--at:%.1f%% %.1f%%"></span>' % (
                name, 48000 / wide, 100 * x / (480 - wide), 100 * y / (200 - high))
        inner = '<use href="%simages/plates.svg?v=%s#plate-%s"/>' % (self.root, self.M['plates_version'], name) if shared else '<use href="#plate-%s"/>' % name if name in self.plates else re.search(r'<svg[^>]*>(.*)</svg>', path.read_text(encoding='utf-8'), re.S).group(1).replace('var(--bg)', SHEET).replace('<text ', '<text class="plate__number" ')
        return '<svg class="drawing" viewBox="%s" aria-hidden="true" focusable="false">%s</svg>' % (crop, inner)

    def row(self, w, via):
        hay = ' '.join([w['id'], w['title'], w['kind'], w['scope'], w['cat']['title'], w['cat']['title_ko'], w['sub']['title'],
                        w['topic']['title'] if w['topic'] else '', w['author'], w['question'], w['answer']] + [p[k] for p in w['pieces'] for k in ('id', 'title', 'scope')]).lower()
        return ('<li data-text="%s"><a class="row" href="%s"%s>' % (esc(hay), self.url(w['path']), self.opens(w)) +
                '<span class="row__id">%s</span>' % w['id'] +
                '<span class="row__title">%s' % esc(w['title']) +
                ('<em class="row__via">→ %s › %s</em>' % (self.ct(w['cat']), esc(w['sub']['title'])) if via else '') +
                ('<small>%s</small>' % esc(w['author']) if w['author'] else '') +
                ('<small>%s</small>' % ' · '.join(esc(p['title']) for p in w['pieces']) if w['pieces'] else
                 '<small class="row__q"><b>Q.</b> %s</small>' % esc(w['question']) if w['question'] else '') +
                ('<small>%s</small>' % esc(w['note']) if w['note'] else '') + '</span>' +
                '<span class="row__kind">%s</span>' % esc(w['kind']) +
                '<span class="row__date">%s</span>' % w['date'] +
                '<span class="row__ver">%s</span>' % ('v' + esc(w['version']) if w['version'] else '—') +
                '<span class="row__status">%s</span></a></li>' % self.badge(w['status']))

    def rows_at(self, c, s, t):
        own = [w for w in self.M['works'] if w['cat'] is c and w['sub'] is s and w['topic'] is t]
        via = [w for w in self.M['works'] if any(l[0] is c and l[1] is s and l[2] is t for l in w['listed'])]
        return [self.row(w, False) for w in own] + [self.row(w, True) for w in via]

    def rows_list(self, rows):
        return '<ol class="cat__rows">%s</ol>' % ''.join(rows) if rows else '<p class="tree__empty">%s</p>' % self.T['no_entries']

    def tree(self, attrs):
        shelves = (attrs.get('data-shelf') or 'all').split()
        category = attrs.get('data-category')
        T = self.T
        cats = [(c, [s for s in c['subs'] if shelf_ok(shelves, s['shelf'])])
                for c in self.M['cats'] if not category or c['code'] == category]
        cats = [x for x in cats if x[1]]
        without = (attrs.get('data-without') or '').split()   # a subject that the page shows in its own way, under the same id
        h = ''
        if 'data-search' in attrs:
            h += ('<div class="tree__tools"><label class="search"><span class="search__label">%s</span>'
                  '<input type="search" placeholder="%s" autocomplete="off" spellcheck="false" aria-label="%s"></label>'
                  % (T['find'], esc(T['find_placeholder']), esc(T['find_label'])))
            if 'data-filters' in attrs and len(cats) > 1:
                h += ('<div class="chips" role="group" aria-label="%s">' % esc(T['filter_label']) +
                      '<button type="button" class="chip" aria-pressed="true" data-f="*">%s</button>' % T['all'] +
                      ''.join('<button type="button" class="chip" aria-pressed="false" data-f="%s">%s</button>' % (c['code'], self.ct(c)) for c, _ in cats) +
                      '</div>')
            h += '</div><p class="tree__none" hidden>%s</p>' % T['no_match']
        if 'data-no-column-headings' not in attrs:
            h += '<div class="cat__head" aria-hidden="true">%s</div>' % ''.join(
                '<span>%s</span>' % T[k] for k in ('col_id', 'col_title', 'col_kind', 'col_date', 'col_ver', 'col_status'))
        for c, subs in cats:
            h += '<section class="tree__cat" id="%s" data-cat="%s" data-mark="%s"%s><h2 class="cat__title" data-mark="">%s</h2>' % (
                self.place_path(c), c['code'], '' if without else T['mark_works'] if category else self.ct(c), '' if category else ' data-ink="%s"' % c['code'], self.ct(c))
            for s in subs:
                if s['code'] in without:
                    continue
                own = self.rows_at(c, s, None)
                h += '<section class="tree__sub" id="%s"><h3 class="tree__subtitle">%s<code>%s-%s</code></h3>' % (
                    self.place_path(c, s), esc(s['title']), c['code'], s['code'])
                # Section introductions belong to company pages, outside the shared index.
                intro = s['intro']
                if category and intro is not None:
                    h += '<p class="tree__intro" lang="%s"><mark>%s</mark></p>' % (
                        esc(intro.get('lang', self.lang)), esc((intro.text or '').strip()))
                if own or not s['topics']:
                    h += self.rows_list(own)
                for t in s['topics']:
                    h += '<section class="tree__topic" id="%s"><h4 class="tree__topictitle">%s</h4>%s</section>' % (
                        self.place_path(c, s, t), esc(t['title']), self.rows_list(self.rows_at(c, s, t)))
                h += '</section>'
            h += '</section>'
        return h

    def recent_works(self):
        works = sorted((w for w in self.M['works'] if w['shelf'] in ('work', 'letters') and w['status'] not in ('planned', 'archived')),
                       key=lambda w: w['date'], reverse=True)[:5]
        if not works:
            return '<p class="empty">%s</p>' % self.T['no_entries']
        entries = []
        for w in works:
            c, s = w['cat'], w['sub']
            entries.append(
                '<article class="recent-entry"><div class="recent-entry__copy">'
                '<p class="entry-subject"><a href="%s">%s</a></p>'
                '<h3 lang="%s"><a href="%s"%s>%s</a></h3>'
                '%s%s</div><p class="entry-date"><time datetime="%s">%s</time>%s</p></article>' %
                (esc(self.section_href(c, s)), esc(s['title']), esc(w['lang']), esc(self.url(w['path'])), self.opens(w),
                 esc(w['title']), '<p class="entry-subject">%s</p>' % esc(w['author']) if w['author'] else '',
                 '<p class="entry-scope" lang="%s">%s</p>' % (esc(w['lang']), esc(w['scope'])) if w['scope'] else '',
                 w['date'], w['date'], self.badge(w['status'])))
        return '\n'.join(entries)

    def subject_directory(self):
        subjects = []
        for c in self.map_cats():
            links = []
            for s in c['subs']:
                links.append('<li><a href="%s">%s</a>%s</li>' % (
                    esc(self.section_href(c, s)), esc(s['title']),
                    '<ul>%s</ul>' % ''.join('<li><a href="%s">%s</a></li>' % (
                        esc(self.section_href(c, s, t)), esc(t['title'])) for t in s['topics']) if s['topics'] else ''))
            subjects.append('<section class="subject"><h3><a href="%s">%s</a></h3><ul>%s</ul></section>' %
                            (esc(self.section_href(c)), self.ct(c), ''.join(links)))
        return '\n'.join(subjects)

    # ----- spec sheet
    @staticmethod
    def cell(k, v, wide=False):
        return '<div class="spec__cell%s"><dt>%s</dt><dd>%s</dd></div>' % (' spec__cell--wide' if wide else '', k, v)

    def citation(self, w):
        return '%s. “%s.” %s%s, %s. %s' % (w['author'] or self.M['author'], w['title'], w['id'],
                                           ', v' + w['version'] if w['version'] else '', w['date'], canonical(self.site, w['path']))

    def file_href(self, w):
        return w['file'] if re.match(r'https?://', w['file']) else self.url(w['file'])

    # ----- cash value: the ask and the bid. The lowest ask for each right counts. The bids live on the server, so the page says
    #       "No bids yet" and js/catalog.js (on a work) or js/value.js (on hq/value/) writes the highest ones in
    def asks(self, cash):
        best = {}
        for q in cash:
            if q['for'] not in best or q['value'] < best[q['for']]['value']:
                best[q['for']] = q
        return best

    def dated_asks(self, cash):
        """For the chart, each day the lowest ask went down: {right: [[date, US cents], …]}."""
        trail = {}
        for q in sorted(cash, key=lambda q: q['date']):
            t, cents = trail.setdefault(q['for'], []), round(q['value'] * 100)
            if not t or cents < t[-1][1]:
                t.append([q['date'], cents])
        return trail

    def quote(self, cash):
        return ', '.join('%s <small>%s</small>' % (esc(q['price']), esc(RIGHTS[right][0])) for right, q in self.asks(cash).items()) or self.T['no_ask']

    def worth(self, wid):
        """<pv-worth of="WORK-ID">: the bid and the ask under a project on /1co/, and nothing else. A click opens them in the valuation book.
        They are for the first right that has an ask. js/catalog.js writes the bid, and without an ask takes the first right that has one."""
        w = self.M['work'].get(wid)
        if not w or w['in']:
            errors.append('<pv-worth of="%s">: this ID is not a work in catalog.xml that stands in the valuation book' % wid)
            return ''
        asks = self.asks(w['cash'])
        right = next((r for r in RIGHTS if r in asks), None)
        return ('<a class="worth" href="%s?of=%s%s" data-bids="%s"%s aria-description="%s"><span>%s <i data-side="bid">—</i></span> <span>%s <i data-side="ask">%s</i></span></a>' % (
            self.url('hq/value/index.html'), wid, '&amp;for=' + right if right else '', wid, ' data-right="%s"' % right if right else '', self.T['value'],
            self.T['bid'], self.T['ask'], format(asks[right]['value'], ',.2f') if right else '—'))

    def whats(self, w):
        T = self.T
        items = [(k, esc(w[k])) for k in ('question', 'answer', 'use') if w[k]]
        if not w['in']:   # a piece is not sold by itself
            items.append(('cash', '<a class="quotes" href="%s?of=%s#bid"><span><b>%s</b> %s</span><span><b>%s</b> <span data-bids="%s">%s</span></span></a>'
                                  '<p class="quotes__source" lang="en"><a href="%s">After William James</a></p>' % (
                                      self.url('hq/value/index.html'), w['id'], T['ask'], self.quote(w['cash']), T['bid'], w['id'], T['no_bid'],
                                      self.url('hq/design/index.html') + '#cash-value')))
        return '<dl class="whats" id="facts" data-mark="%s">%s</dl>' % (T['mark_facts'], ''.join(
            '<div class="whats__item whats__item--%s"><dt>%s</dt><dd>%s</dd></div>' % (k, T[k], v) for k, v in items))

    # ----- the valuation book (hq/value/): its lines and asks come from the catalogue, the bids from worker/bids.js
    def desk_rights(self):
        return ''.join('<button type="button" data-letter="%s" data-right="%s" data-name="%s" data-covers="%s"%s>%s</button>' % (
            RIGHT_TABS[right][0], right, esc(name), esc(covers), ' data-site="%s" data-book="%s"' % tuple(map(esc, own)) if own else '', RIGHT_TABS[right])
            for right, (name, covers, *own) in RIGHTS.items())

    def desk_rows(self):
        # the book is an asset too, so it stands in itself
        lines = [('SITE', 'Parkus Labs (Entire Site)', 'en', self.M['cash']), ('BOOK', 'Valuation Book', 'en', self.M['book'])] + [(w['id'], w['title'], w['lang'], w['cash']) for w in self.priced()]
        for wid, *_ in lines:
            if wid not in SYMBOLS:
                errors.append('build.py: SYMBOLS has no short name for %s, which the valuation book needs' % wid)
        return '<table class="desk__table"><thead><tr>%s</tr></thead><tbody>%s</tbody></table>' % (
            ''.join('<th scope="col">%s</th>' % h for h in ('Symbol', 'Work', 'Bid', 'Asked', 'Spread', 'Bids')), ''.join(
                '<tr data-symbol="{0}" data-work="{1}" data-asks="{2}"><td>{0}</td><th scope="row"><button type="button"{3}>{4}</button></th><td></td><td></td><td></td><td></td></tr>'.format(
                    SYMBOLS.get(wid, ''), wid, esc(json.dumps(self.dated_asks(cash))), '' if lang == 'en' else ' lang="%s"' % esc(lang), esc(title)) for wid, title, lang, cash in lines))

    def desk_assets(self):
        """What the site consists of. Only numbers that are really counted."""
        works = self.priced()
        return '<dl class="desk__list">%s</dl>' % ''.join('<div><dt>%s</dt><dd>%s</dd></div>' % line for line in (
            ('Works', len(works)), ('Lines of code', 'About ' + format(measure_code(), ',d')), ('Words in the essays', 'About ' + format(measure_essays(works), ',d'))))

    def priced(self):
        return [w for w in self.M['works'] if w['shelf'] != 'archive' and w['status'] != 'planned']

    def work(self, wid):
        T = self.T
        w = self.M['work'].get(wid)
        if not w:
            errors.append('<pv-work id="%s">: this ID is not in catalog.xml' % wid)
            return '<p class="spec__id"><span>%s</span></p><p class="empty">%s</p>' % (esc(wid), T['not_in_catalog'])
        c, s, t = w['cat'], w['sub'], w['topic']
        where = self.ct(c) + ' › ' + esc(s['title']) + (' › ' + esc(t['title']) if t else '')
        also = ', '.join('<a href="%s">%s › %s%s</a>' % (self.section_href(*l), self.ct(l[0]), esc(l[1]['title']),
                                                         ' › ' + esc(l[2]['title']) if l[2] else '') for l in w['listed'])
        cite = self.citation(w)
        work_date = '<time datetime="%s">%s</time>' % (w['date'], w['date'])
        sep = '<span aria-hidden="true">/</span>'
        return ('<nav class="crumb" aria-label="Breadcrumb"><a href="%s">%s</a>' % (self.section_href(c), self.ct(c)) + sep +
                ('<a href="%s">%s</a>' % (self.url(self.M['work'][w['in']]['path']), esc(self.M['work'][w['in']]['title'])) if w['in'] else
                 '<a href="%s">%s</a>' % (self.section_href(c, s), esc(s['title']))) +
                (sep + '<a href="%s">%s</a>' % (self.section_href(c, s, t), esc(t['title'])) if t else '') + '</nav>' +
                '<h1 id="work-title">%s</h1>' % esc(w['title']) +
                ('<p class="work-meta">%s</p>' % esc(w['author']) if w['author'] else '') +
                ('<p class="work-abstract">%s</p>' % esc(w['scope']) if w['scope'] else '') +
                ('<a class="work-open" href="%s"><span>%s</span><svg viewBox="0 0 64 40" aria-hidden="true"><path d="M2 20h56M42 4l16 16-16 16"/></svg></a>' %
                 (esc(self.site_href(w)), T['open_site']) if w['site'] else '') +
                '<p class="work-meta">%s%s<code>%s</code>'
                '<button type="button" class="btn" data-copy="%s">%s</button></p>' %
                (work_date, self.badge(w['status']), w['id'], w['id'], T['copy_id']) +
                (self.rows_list([self.row(p, False) for p in w['pieces']]) if w['pieces'] else '') +
                self.whats(w) +
                '<details class="work-record" id="record" data-mark="%s"><summary>%s</summary><dl class="spec">' % (T['mark_record'], T['record']) +
                self.cell(T['place'], where) +
                self.cell(T['kind'], esc(w['kind']) or '—') +
                self.cell(T['date'], work_date) +
                self.cell(T['version'], 'v' + esc(w['version']) if w['version'] else '—') +
                self.cell(T['status'], self.badge(w['status'])) +
                self.cell(T['scope'], esc(w['scope']) or '—', True) +
                (self.cell(T['file'], '<a class="spec__file" href="%s">%s</a>' % (esc(self.file_href(w)), T['open_pdf']), True) if w['file'] else '') +
                (self.cell(T['also'], also, True) if also else '') +
                (self.cell(T['concepts'], ', '.join('<pv-term ref="%s">%s</pv-term>' % (
                    esc(r), esc(label(self.M['concepts'][r]) if r in self.M['concepts'] else r)) for r in w['uses']), True)
                 if w['uses'] else '') +
                self.cell(T['cite'], '<code class="cite">%s</code><button type="button" class="btn" data-copy="%s">%s</button>' % (esc(cite), esc(cite), T['copy']), True) +
                '</dl></details>')

    # ----- the bookshelf, newest first: works with portfolio="yes" (the CV page), or with data-category every work
    #       of one company (its front page)
    def bookshelf(self, attrs=None):
        category = (attrs or {}).get('data-category')
        if category:
            books, empty = [w for w in self.M['works'] if w['cat']['code'] == category], self.T['company_shelf_empty']
        else:
            books, empty = [w for w in self.M['works'] if w['portfolio']], self.T['shelf_empty']
        books.sort(key=lambda w: w['date'], reverse=True)
        if not books:
            return '<p class="shelf__empty">%s</p>' % empty
        out = []
        for w in books:
            by = w['author'] or self.M['author']   # a work's own <author> (an AI-generated essay names its model), else Parkus
            out.append(
                '<li class="book" data-cat="%s"><a class="book__link" href="%s"%s>'
                '<span class="book__cover" aria-hidden="true">'
                '<span class="book__id">%s</span>%s'
                '<span class="book__title"%s>%s</span><span class="book__by">%s</span>'
                '<span class="book__gloss"></span></span>'
                '<span class="book__caption"><span class="book__name">%s</span><span class="book__meta">%s · %s · %s</span></span>'
                '</a></li>' % (
                    w['cat']['code'], *((self.url(w['path']), self.opens(w)) if category or not w['site'] else (esc(self.site_href(w)), '')),   # the portfolio leads straight to the work
                    w['id'].replace('-', '-<wbr>'),   # the call number breaks only at its hyphens
                    self.drawing(w) if w['print']
                    else FOOT_SHAPES[w['cat']['code']].replace('foot__shape', 'book__shape') if w['cat']['code'] in FOOT_SHAPES
                    else '<span class="book__shape">%s</span>' % SHAPES.get(w['cat']['code'], '■'),
                    '' if w['lang'] == self.lang else ' lang="%s"' % esc(w['lang']),   # its own language's line breaks
                    esc(self.name_of(w)), esc(by), esc(self.name_of(w)), esc(by), esc(w['kind']), w['date'][:4]))
        return '<ul class="shelf__row">%s</ul>' % ''.join(out)

    def cards(self, category):
        """The cards of one company that go round on the front page (js/front-cards.js), newest work first. The two cards that are
        written by hand (the note and the first stamp) come before them. A company without works shows its subjects, each on a
        blank manuscript sheet."""
        c = next(x for x in self.M['cats'] if x['code'] == category)
        company, home = COMPANIES[category], self.section_href(c)
        n = 0 if category == 'MISC' else 1
        works = sorted((w for w in self.M['works'] if w['cat'] is c and w['id'] != FIRST_STAMP), key=lambda w: w['date'], reverse=True)
        out = []

        def card(paper):
            nonlocal n
            n += 1
            out.append('<div class="front__card" data-n="%s-%d"><a class="front__card-link" href="%s">%s</a>%s</div>' % (company[0], n, home, esc(c['title']), paper))
        for w in works:
            if w['print']:
                card('<a class="front__print" href="%s">%s<strong>%s</strong><span>%s</span></a>' % (   # straight to the work, in this tab
                    esc(self.site_href(w)), self.drawing(w), esc(self.name_of(w)), esc(w['print'].get('line-' + self.lang, w['print']['line']))))
                continue
            shape = {'PROJECTS': 'front__print', 'ESSAYS': 'front__stamp front__stamp--work'}.get(category, 'front__manuscript front__manuscript--work')
            card('<a class="%s" href="%s"%s><span class="front__face"><strong%s>%s</strong><em>%s</em>%s</span></a>' % (
                shape, self.url(w['path']), self.opens(w), '' if w['lang'] == 'en' else ' lang="%s"' % esc(w['lang']),
                esc(w['title']), esc(w['kind']), '<small>%s</small>' % esc(w['author']) if w['author'] else ''))
        for s in c['subs'] if not works and category == 'MISC' else ():
            card('<a class="front__manuscript" href="%s" aria-label="%s: nothing yet"><span class="front__face" aria-hidden="true"><strong>%s</strong><em>Nothing yet</em></span></a>' % (
                self.section_href(c, s), esc(s['title']), ''.join('<i>%s</i>' % esc(x) for x in s['title'])))
        return '\n    '.join(out)

    # ----- the Wiki
    def concepts(self, expanded=()):
        T = self.T
        if not self.M['concept_list']:
            return '<p class="empty">%s</p>' % T['no_entries']
        out = []
        for c in self.M['concept_list']:
            if c['id'] in expanded:
                continue
            uses = (T['appears_in'] + ' ' + ', '.join('<a href="%s">%s</a>' % (self.url(w['path']), w['id']) for w in c['used_by'])
                    if c['used_by'] else T['not_cited'])
            out.append('<div class="concept" id="%s"><dt><span class="concept__en">%s</span>%s'
                       '<a class="concept__anchor" href="#%s" aria-label="%s %s">#</a></dt>'
                       '<dd class="concept__gloss">%s</dd><dd class="concept__uses">%s</dd></div>' % (
                           esc(c['id']), esc(c['terms'].get('en') or c['id']),
                           '<span class="concept__ko" lang="ko">%s</span>' % esc(c['terms']['ko']) if c['terms'].get('ko') else '',
                           esc(c['id']), esc(T['link_to']), esc(label(c)), esc(c['gloss'] or T['def_pending']), uses))
        return '<dl class="glossary">%s</dl>' % ''.join(out) if out else ''

    # ----- inline concept link: the hover card reads its data-* attributes, so no page needs catalog.xml at runtime
    def term(self, ref, inner, at=None):
        c = self.M['concepts'].get(ref)
        href = self.page('hq/wiki/index.html') + '#' + esc(ref)
        if not c:
            return '<pv-term ref="%s"><a class="term term--missing" href="%s" title="Not in the Wiki yet: %s">%s</a></pv-term>' % (
                esc(ref), href, esc(ref), inner)
        if at:
            return '<pv-term ref="%s"><a class="term" href="%s">%s</a></pv-term>' % (
                esc(ref), self.page('hq/wiki/index.html') + '#' + esc(at), inner)
        return ('<pv-term ref="%s"><a class="term" href="%s" data-en="%s" data-ko="%s" data-gloss="%s" data-n="%d">%s</a></pv-term>' % (
            esc(ref), href, esc(c['terms'].get('en') or c['id']), esc(c['terms'].get('ko', '')),
            esc(c['gloss'] or self.T['def_pending']), len(c['used_by']), inner))

    def meta(self, key, attrs):
        if key == 'updated':
            return ymd(self.M['updated']) if self.M['updated'] else ''
        shelves = (attrs.get('data-shelf') or 'all').split()
        return str(sum(1 for w in self.M['works'] if shelf_ok(shelves, w['shelf'])))

    # ----- site map: the companies and the headquarters services
    def map_cats(self):
        return [c for c in self.M['cats'] if c['shelf'] != 'archive']

    def site_links(self):
        T = self.T
        return [(T[key], self.page('hq/%s/index.html' % path) if both else self.url('hq/%s/index.html' % path)) for key, path, both in
                (('index', 'index', 1), ('wiki', 'wiki', 1), ('contact', 'contact', 1), ('cv', 'cv', 1), ('value', 'value', 0),
                 ('archive', 'archives', 1), ('rules', 'rules', 1), ('design', 'design', 0))]   # 0: a page in English only

    def social(self):
        names = {'github': 'GitHub', 'linkedin': 'LinkedIn', 'youtube': 'YouTube'}
        return [(names.get(k, k), v) for k, v in self.site.get('social', {}).items() if v]

    def menu(self):
        """The sheet behind Menu: every work of the three companies and the rooms of HQ, a quarter of the sheet for each. A work with
        a drawing is shown by it, and a company without works shows its subjects."""
        def link(href, name, attrs=''):
            return '<li><a href="%s"%s%s>%s</a></li>' % (href, ' aria-current="page"' if href == self.here else '', attrs, name)

        def part(code, href, name, inner):
            return '<section class="menu__part" data-cat="%s"><p class="menu__name"><a href="%s"%s>%s</a></p>%s</section>' % (
                code, href, ' aria-current="page"' if href == self.here else '', name, inner)
        h = ''
        for c in self.map_cats():
            works = sorted((w for w in self.M['works'] if w['cat'] is c), key=lambda w: w['date'], reverse=True)
            attrs = lambda w: self.opens(w) + ('' if w['lang'] == self.lang else ' lang="%s"' % esc(w['lang']))
            plates = [link(self.url(w['path']), self.drawing(w, shared=True) + '<span>%s</span>' % esc(w['title']), attrs(w)) for w in works if w['print']]
            names = ([link(self.url(w['path']), esc(w['title']), attrs(w)) for w in works if not w['print']]
                     or [link(self.section_href(c, s), esc(s['title'])) for s in c['subs'] if not works])
            h += part(c['code'], self.section_href(c), self.ct(c), ('<ul class="menu__plates">%s</ul>' % ''.join(plates) if plates else '') +
                      ('<ul class="menu__works">%s</ul>' % ''.join(names) if names else ''))
        soc = ''.join(link(esc(u), '%s <span aria-hidden="true">↗</span>' % esc(n), ' rel="me noopener"') for n, u in self.social())
        return h + part('HQ', self.page('hq/home/index.html'), self.T['headquarters'], '<ul class="menu__works">%s</ul>' % ''.join(
            link(u, esc(n)) for n, u in self.site_links()) + ('<ul class="menu__more">%s</ul>' % soc if soc else ''))

    def footer_map(self):
        T = self.T
        h = ''
        for c in self.map_cats():
            h += '<div class="foot__col" data-cat="%s"><h2><a href="%s" data-name="%s">%s%s</a></h2><ul>%s</ul></div>' % (
                c['code'], self.section_href(c), self.ct(c), FOOT_SHAPES.get(c['code'], ''), self.ct(c),
                ''.join('<li><a href="%s">%s</a></li>' % (self.section_href(c, s), esc(s['title'])) for s in c['subs']))
        h += '<div class="foot__col foot__col--site"><h2><a href="%s">%s</a></h2><ul>%s</ul></div>' % (
            self.page('hq/home/index.html'), T['headquarters'],
            ''.join('<li><a href="%s">%s</a></li>' % (u, esc(n)) for n, u in self.site_links()))
        soc = self.social()
        if soc:
            h += '<div class="foot__col foot__col--elsewhere"><h2>%s</h2><ul>%s</ul></div>' % (T['elsewhere'], ''.join(
                '<li><a href="%s" rel="me noopener">%s <span aria-hidden="true">↗</span></a></li>' % (esc(u), esc(n)) for n, u in soc))
        return h


JAMES = 'https://www.gutenberg.org/files/5116/5116-h/5116-h.htm#link2H_4_0008'   # Lecture VI, where the phrase opens the theory of truth
JAMES_SEP = 'https://plato.stanford.edu/entries/pragmatism/#JameTrut'


def round_to(n, step):
    return int(n / step + .5) * step


def measure_code():
    """Lines of hand-written code and markup, to the nearest thousand. A line longer than 400 characters is data."""
    files = [ROOT / 'build.py', ROOT / 'notation.py'] + sorted((ROOT / 'worker').glob('*.js')) + sorted((ROOT / 'tools').glob('*.py'))
    files += [p for p in SRC.rglob('*') if p.suffix in ('.html', '.js', '.css')]
    files += sorted((OUT / 'js').glob('*.js')) + sorted((OUT / 'css').glob('*.css'))
    files += [p for p in hand_made() if p.suffix in ('.html', '.js', '.css')]
    lines = 0
    for p in files:
        text_lines = [l for l in p.read_text(encoding='utf-8').splitlines() if l.strip()]
        if sum(len(l) > 400 for l in text_lines) * 5 < len(text_lines):   # a file of long lines is a data file
            lines += sum(len(l) <= 400 for l in text_lines)
    return round_to(lines, 1000)


def measure_essays(works):
    """Words in the pages of the essays, to the nearest hundred. A work that is a PDF counts only the text on its page."""
    words = 0
    for w in works:
        if w['cat']['code'] == 'ESSAYS':
            for p in (q for x in [w, *w['pieces']] for q in (PAGES / x['path'], SRC / 'notes' / (x['id'] + '.xml'))):
                if p.is_file():
                    words += len(re.sub(r'<[^>]+>', ' ', read_page(p)[1]).split())
    return round_to(words, 100)


# ---------------------------------------------------------------- src/parts.xml: one name for each part of the site

def load_parts():
    parts = []
    try:
        root = ET.parse(SRC / 'parts.xml').getroot()
    except ET.ParseError as e:
        errors.append('src/parts.xml is not well-formed XML: %s' % e)
        return parts

    def walk(el, prefix, page):
        for p in el.findall('part'):
            name = prefix + '.' + p.get('id', '')
            hooks = [p.get(k) for k in ('class', 'id-in-page', 'css') if p.get(k)]
            if not re.match(r'^[A-Z]+(\.[A-Z]+)+$', name) or len(hooks) != 1 or any(x['name'] == name for x in parts):
                errors.append('src/parts.xml: %s: a part needs an id in capitals, used once, and one of class, id-in-page or css' % name)
                continue
            parts.append({'name': name, 'page': page, 'numbered': p.get('numbered') == 'yes', 'about': ' '.join((p.text or '').split()),
                          'class': p.get('class'), 'id': p.get('id-in-page'), 'css': p.get('css'), 'seen': False})
            walk(p, name, page)
    for page in root.findall('page'):
        walk(page, page.get('id', ''), page.get('title', ''))
    return parts


def name_parts(page, parts):
    """Write data-part="NAME" on every part of a page."""
    head, body = page.split('<body', 1)
    for part in parts:
        if part['css']:
            continue
        hook = (r'\bid="%s"' % re.escape(part['id']) if part['id'] else r'\bclass="(?:[^"]*\s)?%s(?:\s[^"]*)?"' % re.escape(part['class']))
        count = 0

        def mark(m):
            nonlocal count
            count += 1
            part['seen'] = True
            own = re.search(r'\sdata-n="([\d-]+)"', m.group(1))   # an element may bring its own number: a card is company-place
            return '%s data-part="%s%s">' % (m.group(1), part['name'], '-' + (own[1] if own else str(count)) if part['numbered'] else '')
        body = re.sub(r'(<[a-z][\w-]*(?=\s)(?:[^>"]|"[^"]*")*?\s%s(?:[^>"]|"[^"]*")*)>' % hook, mark, body)
        if count > 1 and not part['numbered']:
            errors.append('src/parts.xml: %s is on a page %d times; give it numbered="yes"' % (part['name'], count))
    return head + '<body' + body


def parts_table(parts):
    out, page = '', None
    for part in parts:
        if part['page'] != page:
            out += '</tbody></table>' if page else ''
            page = part['page']
            out += ('<h4>%s</h4><table class="rules-parts"><thead><tr><th scope="col">Name</th><th scope="col">Part</th><th scope="col">Code</th></tr></thead><tbody>'
                    % esc(page))
        code = '#' + part['id'] if part['id'] else part['css'] or '.' + part['class']
        out += '<tr><th scope="row"><code>%s</code></th><td>%s</td><td><code>%s</code></td></tr>' % (
            part['name'].replace('.', '.<wbr>') + ('-N' if part['numbered'] else ''), esc(part['about']), esc(code))
    return out + '</tbody></table>'


# The existing footer emblems for Projects, Essays, and Miscellany.
FOOT_SHAPES = {
    'PROJECTS': '<svg class="foot__shape" viewBox="0 0 100 86.6025" aria-hidden="true" focusable="false"><polygon points="50,0 100,86.6025 0,86.6025"/></svg>',
    'ESSAYS': '<svg class="foot__shape" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><circle cx="50" cy="50" r="50"/></svg>',
    'MISC': '<svg class="foot__shape" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><rect width="100" height="100"/></svg>',
}

ATTR_RE = re.compile(r'([\w:-]+)(?:\s*=\s*"([^"]*)")?')


def attrs_of(s):
    return {k: v for k, v in ATTR_RE.findall(s)}


SHEET = 'var(--sheet, var(--bg))'   # what lies under a drawing: the page, or the card or cover that carries it


def plate(m):   # a drawing of src/plates/draw.py, set into the page so that it takes the page's ink and paper
    path = SRC / 'plates' / (m.group(1) + '.svg')
    if not path.is_file():
        errors.append('<svg data-plate="%s">: src/plates/%s.svg does not exist' % (m.group(1), m.group(1)))
        return ''
    return path.read_text(encoding='utf-8').strip().replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg class="plate" aria-hidden="true"', 1).replace('<g ', '<g id="plate-%s" ' % m.group(1), 1).replace('var(--bg)', SHEET).replace('<text ', '<text class="plate__number" ')


def plates_file(works):   # the drawings in the menu, once for all pages; their numbers are too small to read there
    out = ''
    for name in sorted({w['print']['plate'] for w in works if w['print']}):
        path = SRC / 'plates' / (name + '.svg')
        if path.is_file():
            inner = re.search(r'<svg[^>]*>(.*)</svg>', path.read_text(encoding='utf-8'), re.S).group(1)
            out += re.sub(r'<text .*?</text>', '', inner, flags=re.S).replace('<g ', '<g id="plate-%s" ' % name, 1).replace('var(--bg)', SHEET) + '\n'
    return '<svg xmlns="http://www.w3.org/2000/svg">\n%s</svg>\n' % out


def prerender(content, R):
    R.plates = set(re.findall(r'<svg data-plate="([a-z0-9-]+)"></svg>', content))   # the drawings this page shows in full
    content = re.sub(r'<svg data-plate="([a-z0-9-]+)"></svg>', plate, content)
    content = re.sub(r'<main(?=[\s>])(?![^>]*\bid=)', '<main id="main-content"', content, count=1)
    content = re.sub(r'<pv-work id="([^"]+)"([^>]*)>.*?</pv-work>',
                     lambda m: '<pv-work id="%s"%s>%s</pv-work>' % (m.group(1), m.group(2), R.work(m.group(1))), content, flags=re.S)
    content = re.sub(r'<div([^>]*\bdata-tree\b[^>]*)>\s*</div>',
                     lambda m: '<div%s>%s</div>' % (m.group(1), R.tree(attrs_of(m.group(1)))), content)
    # A full wiki article owns its concept's anchor. Render glossary fallbacks only for other entries.
    if 'data-concepts' in content:
        expanded = {attrs['id']: attrs for attrs in map(attrs_of, re.findall(r'<article\b([^>]*)>', content))
                    if 'data-entry' in attrs and 'id' in attrs}
        # Put a usable directory first, even before the client takes over navigation.
        def entry_label(entry):
            return html.unescape(entry.get('data-' + R.lang) or entry.get('data-en') or entry['id'])
        directory = ''.join(
            '<a href="#%s"><strong>%s</strong><p>%s</p></a>' % (
                esc(entry['id']), esc(entry_label(entry)), esc(html.unescape(entry.get('data-overview', ''))))
            for entry in sorted(expanded.values(), key=lambda item: entry_label(item).casefold()))
        content = content.replace('<div class="wk-list"></div>', '<div class="wk-list">%s</div>' % directory)
        content = re.sub(r'<div([^>]*\bdata-concepts\b[^>]*)>\s*</div>',
                         lambda m: '<div%s>%s</div>' % (m.group(1), R.concepts(expanded)), content)
    content = re.sub(r'<div([^>]*\bdata-bookshelf\b[^>]*)>\s*</div>',
                     lambda m: '<div%s>%s</div>' % (m.group(1), R.bookshelf(attrs_of(m.group(1)))), content)
    content = re.sub(r'<div([^>]*\bdata-recent-works\b[^>]*)>\s*</div>',
                     lambda m: '<div%s>%s</div>' % (m.group(1), R.recent_works()), content)
    content = re.sub(r'<div([^>]*\bdata-subject-directory\b[^>]*)>\s*</div>',
                     lambda m: '<div%s>%s</div>' % (m.group(1), R.subject_directory()), content)
    content = re.sub(r'<(\w+)([^>]*\bdata-meta="(updated|count)"[^>]*)>\s*</\1>',
                     lambda m: '<%s%s>%s</%s>' % (m.group(1), m.group(2), R.meta(m.group(3), attrs_of(m.group(2))), m.group(1)), content)
    content = re.sub(r'<pv-term ref="([^"]*)"(?: at="([^"]*)")?>(.*?)</pv-term>',
                     lambda m: R.term(html.unescape(m.group(1)), m.group(3), m.group(2)), content, flags=re.S)
    return content


# ---------------------------------------------------------------- pages

TABLE = re.compile(r'<table\b.*?</table>', re.S)


def label_cells(content):
    """Give every body cell of a table its column's heading as data-label. On a phone the rows of a table stack,
    and each cell shows its heading in detail (css/style.css), so the table stays between its brackets."""
    def table(m):
        t = m.group(0)
        head = re.search(r'<thead\b.*?</thead>', t, re.S)
        if not head:
            return t
        labels = [' '.join(html.unescape(re.sub(r'<[^>]+>', '', c)).split())
                  for c in re.findall(r'<th\b[^>]*>(.*?)</th>', head.group(0), re.S)]

        def row(r):
            column = iter(labels)

            def cell(c):
                label = next(column, '')
                if not label or 'data-label=' in c.group(0):
                    return c.group(0)
                return '<%s data-label="%s"%s>' % (c.group(1), esc(label), c.group(2))
            return re.sub(r'<(th|td)\b([^>]*)>', cell, r.group(0))
        return t[:head.end()] + re.sub(r'<tr\b.*?</tr>', row, t[head.end():], flags=re.S)
    return TABLE.sub(table, content)


TAG_REST = r'(?:[^>"]|"[^"]*")*'
MARKED = re.compile(r'<(?P<h>h[12])(?=[\s>])(?P<a>%s)>(?P<text>.*?)</(?P=h)>|<[a-z][\w-]*(?=\s)(?P<b>%s\sdata-mark="[^"]*"%s)>' % (TAG_REST, TAG_REST, TAG_REST), re.S)


def ruler_marks(content, lang):
    """The contents on the ruler (partials/ruler.html, js/ruler.js): the title and the section headings of the page, in order.
    data-mark="Name" gives a heading a shorter name, or puts any other element on the ruler; data-mark="" leaves a heading out.
    data-ink="PROJECTS" prints the name in the color of a company. A heading that says the title or the mark before it again is left out."""
    ids, title, before, items = set(re.findall(r'\sid="([^"]+)"', content)), '', '', []

    def mark(m):
        nonlocal title, before
        attrs = m.group('a') if m.group('h') else m.group('b')
        given, own, ink = (re.search(r'\s%s="([^"]*)"' % k, attrs) for k in ('data-mark', 'id', 'data-ink'))
        name = ' '.join(html.unescape(given[1] if given else re.sub(r'<[^>]+>', ' ', m.group('text'))).split())
        if not name or name in (title, before):
            return m.group(0)
        before = name
        if m.group('h') == 'h1':
            title = name
        out, key = m.group(0), own and own[1]
        if not key:   # a heading without an address gets one made from its words
            key = base = re.sub(r'[^0-9a-z가-힣]+', '-', name.lower()).strip('-')[:48].strip('-') or 'section'
            n = 1
            while key in ids:
                n += 1
                key = '%s-%d' % (base, n)
            ids.add(key)
            out = re.sub(r'^<([a-z][\w-]*)', r'<\1 id="%s"' % key, out)
        latin = lang == 'ko' and not re.search('[가-힣]', name)
        items.append('<li><a class="ruler__mark" href="#%s"%s%s><span>%s</span></a></li>' % (
            key, ' data-cat="%s"' % ink[1] if ink else '', ' lang="en"' if latin else '', esc(name)))
        return out
    content = MARKED.sub(mark, content)
    return content, ''.join(items)


def read_page(path):
    raw = path.read_text(encoding='utf-8')
    fm = {}
    if raw.startswith('---\n'):
        head, _, raw = raw[4:].partition('\n---\n')
        for line in head.splitlines():
            if line.strip() and not line.lstrip().startswith('#'):
                k, _, v = line.partition(':')
                fm[k.strip()] = v.strip()
    return fm, raw


def fill(template, values, name):
    def sub(m):
        if m.group(1) not in values:
            errors.append('%s: unknown placeholder {{%s}}' % (name, m.group(1)))
            return ''
        return values[m.group(1)]
    return re.sub(r'\{\{(\w+)\}\}', sub, template)


def counterpart(rel, lang, rels):
    """Find the translated page, then the translated company, then headquarters."""
    same = rel.removeprefix('ko/')
    prefix = 'ko/' if lang == 'en' else ''
    division = same.split('/', 1)[0]
    return next((path for path in (prefix + same, prefix + division + '/index.html') if path in rels),
                prefix + 'hq/index.html')


def speak(M, lang):
    """A work with a <title lang="ko"> has its Korean title, scope and page on the Korean pages, and only English on the English ones."""
    for w in M['work'].values():
        if w['korean']:
            if 'english' not in w:
                w['english'] = {k: w[k] for k in ('title', 'scope', 'lang', 'path')}
                w['korean'].update(lang='ko', path='ko/' + w['path'])
            w.update(w['korean' if lang == 'ko' else 'english'])


def share_picture(rel, fm, M, lang):
    """The picture that a messenger shows with a link to this page: the plate of the work, the title of an essay, or the shape of the
    company. src/plates/share.py draws them all. A front-matter line `share: name` chooses another one."""
    w = M['work'].get(fm.get('work'))
    name = fm.get('share') or (w['print']['plate'] if w and w['print'] else w['id'] + ('-ko' if w['lang'] == lang == 'ko' and w['korean'] else '') if w else
                               {'1co': 'projects', '2co': 'essays', '3co': 'misc'}.get(rel.removeprefix('ko/').split('/')[0], 'hq'))
    return 'images/share/%s.png' % name


def site_map(M, site):
    """sitemap.xml: every page that search engines may list, the built ones and those written straight into public/."""
    urls = list(M['indexed'])
    for p in hand_made():
        if p.suffix != '.html':
            continue
        page, rel = p.read_text(encoding='utf-8'), p.relative_to(OUT).as_posix()
        if 'content="noindex' in page:
            continue
        urls.append(canonical(site, rel))
        for part in ('<link rel="canonical" href="%s">' % urls[-1], '<meta property="og:image" ', '<meta property="og:site_name" content="%s">' % site['name']):
            if part not in page:
                errors.append('public/%s: the head lacks %s' % (rel, part))
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s</urlset>\n' % ''.join(
        '<url><loc>%s</loc></url>\n' % esc(u) for u in sorted(set(urls)))


def build_page(src, M, site, partials, strings, rels):
    rel = src.relative_to(PAGES).as_posix()
    fm, content = read_page(src)
    lang = fm.get('lang') or ('ko' if rel.startswith('ko/') else 'en')
    speak(M, lang)
    if lang not in LANGS:
        errors.append('%s: lang must be one of %s' % (rel, ', '.join(LANGS)))
        lang = 'en'
    T = strings[lang]
    absolute = fm.get('absolute') == 'true'
    root = '/' if absolute else '../' * rel.count('/')
    R = Renderer(M, site, root, lang, T)
    R.here = R.url(rel)   # the menu marks this page

    doc_lang = fm.get('lang') or lang   # the language of the page's text; a work keeps its own (catalog lang="…")
    title, desc = fm.get('title', ''), fm.get('description', '')
    og_title, og_desc, og_type, cat = fm.get('og_title'), fm.get('og_description'), 'website', fm.get('cat', '')
    if fm.get('work'):
        w = M['work'].get(fm['work'])
        if not w:
            errors.append('%s: work: %s is not in catalog.xml' % (rel, fm['work']))
        else:
            if w['path'] != rel:
                warnings.append('%s: work %s belongs at public/%s' % (rel, w['id'], w['path']))
            title = title or ('About %s — %s' if w['site'] else '%s — %s') % (w['title'], site['name'])   # the page itself has the plain title
            desc = desc or w['answer'] or w['scope']
            og_title, og_desc, og_type = og_title or w['title'], og_desc or w['answer'] or w['scope'], 'article'
            cat = cat or w['cat']['code']
            doc_lang = fm.get('lang') or w['lang']
    if not title:
        errors.append('%s: no title' % rel)
    robots = fm.get('robots', '')
    if not desc and 'noindex' not in robots:
        warnings.append('%s: no description' % rel)

    url = canonical(site, rel)
    other = counterpart(rel, lang, rels)
    meta = []
    if desc:
        meta.append('<meta name="description" content="%s">' % esc(desc))
    if robots:
        meta.append('<meta name="robots" content="%s">' % esc(robots))
    else:
        meta.append('<link rel="canonical" href="%s">' % esc(url))
        en_rel = rel[3:] if rel.startswith('ko/') else rel
        if 'ko/' + en_rel in rels and en_rel in rels:   # the page exists in both languages
            meta += ['<link rel="alternate" hreflang="en" href="%s">' % esc(canonical(site, en_rel)),
                     '<link rel="alternate" hreflang="ko" href="%s">' % esc(canonical(site, 'ko/' + en_rel)),
                     '<link rel="alternate" hreflang="x-default" href="%s">' % esc(canonical(site, en_rel))]
    meta += ['<meta property="og:type" content="%s">' % og_type,
             '<meta property="og:site_name" content="%s">' % esc(site['name']),
             '<meta property="og:locale" content="%s">' % ('ko_KR' if doc_lang == 'ko' else 'en_US'),
             '<meta property="og:title" content="%s">' % esc(og_title or title),
             '<meta property="og:description" content="%s">' % esc(og_desc or desc)]
    if not robots:
        meta.append('<meta property="og:url" content="%s">' % esc(url))
        M['indexed'].append(url)
    picture = share_picture(rel, fm, M, lang)
    if not (OUT / picture).is_file():
        errors.append('%s: public/%s does not exist (python src/plates/share.py draws the preview pictures)' % (rel, picture))
    meta += ['<meta property="og:image" content="%s/%s">' % (site['base_url'], picture), '<meta property="og:image:width" content="1200">',
             '<meta property="og:image:height" content="630">', '<meta name="twitter:card" content="summary_large_image">']

    fonts = FONT_BASE + ''.join('&' + FONTS[f] for f in fm.get('fonts', '').split() if f in FONTS)
    for f in fm.get('fonts', '').split():
        if f not in FONTS:
            errors.append('%s: unknown font "%s"' % (rel, f))
    extra = []
    for s in fm.get('styles', '').split():
        style_path = OUT / 'css' / (s + '.css')
        if not style_path.is_file():
            errors.append('%s: styles: public/css/%s.css does not exist' % (rel, s))
            continue
        version = '?v=' + hashlib.sha256(style_path.read_text(encoding='utf-8').encode()).hexdigest()[:12] if s in ('front', 'rules', 'value', 'design') else ''
        extra.append('<link rel="stylesheet" href="%scss/%s.css%s">' % (root, esc(s), version))
    if 'ko' in (lang, doc_lang):   # Korean fonts: chosen in src/site.json → fonts_ko (empty = the reader's system fonts)
        ko = site.get('fonts_ko', {})
        extra += ['<link href="%s" rel="stylesheet">' % esc(u) for u in ko.get('stylesheets', [])]
        fallback = {'sans': "'Apple SD Gothic Neo', 'Malgun Gothic'", 'serif': "'AppleMyungjo', Batang"}
        decl = ''.join('--font-ko-%s: "%s", %s;' % (k, ko[k].strip('"\' '), fallback[k]) for k in ('sans', 'serif') if ko.get(k))
        if decl:
            extra.append('<style>:root { %s }</style>' % decl)

    body = ''
    route = rel[3:] if rel.startswith('ko/') else rel
    classes = fm.get('body_class', '').split()
    if route.startswith('hq/'):
        classes.append('hq-page')
    elif route in (company + '/index.html' for company in COMPANIES.values()):
        classes.append('company-cover')
    if classes:
        body += ' class="%s"' % esc(' '.join(classes))
    if cat:
        body += ' data-cat="%s"' % esc(cat)

    notation = M['notation']
    values = {'root': root, 'lang': esc(doc_lang), 'title': esc(title), 'meta': '\n'.join(meta),
              'theme_color': notation.colors['bg']['light'],
              'style_version': hashlib.sha256((OUT / 'css/style.css').read_bytes()).hexdigest()[:12],
              'palette_version': '?v=' + hashlib.sha256(notation.palette_css().encode()).hexdigest()[:12],
              'fonts': 'https://fonts.googleapis.com/css2?%s&display=swap' % fonts, 'body_attrs': body,
              'extra_head': '\n'.join(extra), 'ruler_version': '?v=' + hashlib.sha256((OUT / 'css/ruler.css').read_text(encoding='utf-8').encode()).hexdigest()[:12], 'press_version': '?v=' + hashlib.sha256((OUT / 'css/press.css').read_text(encoding='utf-8').encode()).hexdigest()[:12], 'mark': MARK.format(src=rel),
              'href_home': R.page('hq/index.html'), 'href_other_lang': R.url(other), 'other_lang_code': 'ko' if lang == 'en' else 'en',
              'ko_on': 'true' if lang == 'ko' else 'false',
              'menu': R.menu(), 'footer_map': R.footer_map()}
    for k, v in T.items():
        values['t_' + k] = esc(v)
    values['language_switch'] = fill(partials['language-switch'], values, 'language-switch.html').rstrip('\n')

    scripts = []
    for name in ['inks'] + fm.get('scripts', 'catalog').split() + ['switches', 'ruler', 'press']:
        version = ''
        if name in ('catalog', 'names', 'front-note', 'front-plates', 'front-cards', 'front-marks', 'ruler', 'switches', 'value', 'inks', 'press'):
            script_path = OUT / 'js' / (name + '.js')
            version = '?v=' + hashlib.sha256(script_path.read_text(encoding='utf-8').encode()).hexdigest()[:12]
        scripts.append('<script src="%sjs/%s.js%s"></script>\n' % (root, name, version))
    scripts = ''.join(scripts)
    content = content.replace('<pv-secondary-rules></pv-secondary-rules>', partials['secondary-rules'].rstrip())
    content = prerender(content.strip('\n'), R)
    for tag, table in (('pv-parts', lambda: parts_table(M['parts'])), ('pv-rights', R.desk_rights), ('pv-desk', R.desk_rows), ('pv-schedule', R.desk_assets)):
        if '<%s>' % tag in content:
            content = content.replace('<%s></%s>' % (tag, tag), table())
    content = re.sub(r'<pv-cards cat="([^"]+)"></pv-cards>', lambda m: R.cards(m.group(1)), content)
    content = re.sub(r'<pv-worth of="([^"]+)"></pv-worth>', lambda m: R.worth(m.group(1)), content)
    content = notation.render_page(content, R, rel, fm.get('work'), errors)
    content = label_cells(content)
    content, values['ruler_marks'] = ruler_marks(content, doc_lang)
    page = (fill(partials['head'], values, 'head.html') +
            fill(partials['header'], values, 'header.html') +
            fill(partials['ruler'], values, 'ruler.html') +
            content + '\n' +
            fill(partials['footer'], values, 'footer.html') +
            scripts + '</body>\n</html>\n')
    return rel, name_parts(page, M['parts'])


def check_preserved_ui(pages):
    switch_parts = ('css/language-switch.css"', 'class="langswitch__track"', 'class="langswitch__knob"')
    for rel, page in pages.items():
        if not all(part in page for part in switch_parts):
            errors.append('%s: the original EN/한 switch must be included' % rel)

    essay = pages.get(LEGACY_WORK, '')
    browser_parts = ('css/propositions.css"', 'class="window-bar"><p>Proposition Browser',
                     'class="window-panes"', 'id="contents"', 'id="essay-title"')
    if not all(part in essay for part in browser_parts):
        errors.append('%s: the original Proposition Browser must be included' % LEGACY_WORK)

    stylesheet = OUT / 'css/propositions.css'
    css = stylesheet.read_text(encoding='utf-8') if stylesheet.is_file() else ''
    bar = re.search(r'\.pb\s+\.window-bar\s*\{([^}]+)\}', css)
    screentone = 'repeating-conic-gradient(var(--pb-ink)0%25%,var(--pb-paper)0%50%)00/4px4px'
    if not bar or screentone not in re.sub(r'\s+', '', bar[1]):
        errors.append('css/propositions.css: the original 4px Proposition Browser screentone must be included')


NAME_OK = re.compile(r'<a class="logo"[^>]*>PARKUS</a>|<header><b>HQ</b><div><span>PARKUS</span>|PARKUS-HQ-(?:Access|1)\b')


def hand_made():
    """Pages that are written straight into public/, with their scripts and styles."""
    return [p for d in ('telos', 'ko/telos', 'ko/sleep', 'ko/markov', 'ko/myths', 'globe', 'myths', 'maths', 'markov', 'philosophy', 'philosophy/positions', 'philosophy/alliances', 'languages', 'bach', 'sleep', 'lightweight-globe', 'lightweight-globe/*')
            for p in sorted(OUT.glob(d + '/*.*')) if p.suffix in ('.html', '.xml', '.json', '.js', '.css')]


def check_type_marks(built, types):
    """Notebook types such as [바] 지식 학습 are an internal filing system: no project, essay or other public page shows them."""
    mark = re.compile(r'notation-tag"?>\s*\[[가-힣]|\[(?:%s)\](?:-\[[^\]]*\])?\s*(?:</[^>]+>)?\s*(?:%s)'
                      % ('|'.join(map(re.escape, types)), '|'.join(re.escape(t['label']) for t in types.values())))
    pages = [(rel, page) for rel, page in built.items() if rel.endswith('.html') and not rel.startswith(TAG_PAGES)]
    pages += [(p.relative_to(OUT).as_posix(), p.read_text(encoding='utf-8')) for p in [CATALOG, *hand_made()]]
    for rel, page in pages:
        found = mark.search(page)
        if found:
            errors.append('public/%s: a notebook type mark (%s) is internal and never goes on a public page (Top-priority rules, Notebook type marks)'
                          % (rel, re.sub('<[^>]+>', '', found[0].split('>', 1)[-1] if found[0].startswith('notation') else found[0])))


def check_name():
    """The name is written Parkus. Full capitals are only for the logo; headers and information get theirs from the CSS.
    (NAME_OK also lets through the editor's logo and its key file, whose name is an identifier.)"""
    files = [p for p in SRC.rglob('*') if p.suffix in ('.html', '.xml', '.json', '.js', '.css')]
    files += [CATALOG] + sorted((OUT / 'js').glob('*.js')) + sorted((OUT / 'css').glob('*.css')) + hand_made()
    for p in files:
        for i, line in enumerate(p.read_text(encoding='utf-8').splitlines(), 1):
            if 'PARKUS' in NAME_OK.sub('', line):
                errors.append('%s:%d: write the name as Parkus, not in full capitals (Top-priority rules, The name)'
                              % (p.relative_to(ROOT).as_posix(), i))


def owner_editor(palette):
    """Package a standalone encrypted editor without the site navigation or network scripts."""
    import base64
    folder = SRC / 'hq-editor'
    template = (folder / 'entry.html').read_text(encoding='utf-8')
    sealed = (folder / 'editor.b64').read_text(encoding='ascii').strip()
    base64.b64decode(sealed, validate=True)
    font = base64.b64encode((OUT / 'fonts/parkus-blackboard.woff').read_bytes())
    wave = base64.b64encode((folder / 'wave.svg').read_bytes())
    return (template.replace('{{palette}}', palette).replace('{{sealed}}', sealed)
            .replace('{{font}}', font.decode('ascii')).replace('{{wave}}', wave.decode('ascii')))


def intaglio_press(palette, theme_color):
    """Package Intaglio Press, the standalone engraving tool, as one page with its script, palette, header face and icon inline.
    intaglio/wrangler.jsonc serves the folder at intaglio.parkuslabs.com; the samples sit beside the page in public/intaglio/."""
    import base64
    folder = SRC / 'intaglio'
    template = (folder / 'index.html').read_text(encoding='utf-8')
    script = (folder / 'press.js').read_text(encoding='utf-8').rstrip('\n')
    if '</script' in script.lower():
        errors.append('src/intaglio/press.js: must not contain "</script" (it is inlined into the page)')
    inline = {'palette': palette.rstrip('\n'), 'theme_color': theme_color,
              'font': base64.b64encode((OUT / 'fonts/parkus-blackboard.woff').read_bytes()).decode('ascii'),
              'favicon': base64.b64encode((OUT / 'favicon.svg').read_bytes().replace(b'\r\n', b'\n')).decode('ascii')}
    for key, value in inline.items():
        template = template.replace('{{%s}}' % key, value)
    return template.replace('{{script}}', script)   # last, so nothing inside the script is ever substituted


def main():
    check = '--check' in sys.argv[1:]
    site = json.loads((SRC / 'site.json').read_text(encoding='utf-8'))
    strings = json.loads((SRC / 'i18n.json').read_text(encoding='utf-8'))
    for lang in LANGS:
        missing = set(strings['en']) - set(strings.get(lang, {}))
        if missing:
            errors.append('src/i18n.json: "%s" lacks %s' % (lang, ', '.join(sorted(missing))))
    partials = {k: (PARTIALS / (k + '.html')).read_text(encoding='utf-8')
                for k in ('head', 'header', 'ruler', 'footer', 'language-switch', 'secondary-rules')}
    M = load_catalog()
    if M is None or errors:
        print('\n'.join('error: ' + e for e in errors), file=sys.stderr)
        return 1

    sources = sorted(PAGES.rglob('*.html'))
    rels = {p.relative_to(PAGES).as_posix() for p in sources}
    try:
        M['notation'] = Notation(SRC, OUT, rels, M['concepts'], errors)
    except ValueError as error:
        print('error: src/notation.xml: %s' % error, file=sys.stderr)
        return 1
    check_styles(SRC, OUT, M['notation'].colors, errors)
    M['parts'] = load_parts()
    M['plates'] = plates_file(M['works'])
    M['indexed'] = []   # the public addresses of the built pages, for sitemap.xml
    M['plates_version'] = hashlib.sha256(M['plates'].encode()).hexdigest()[:12]
    built = dict(build_page(p, M, site, partials, strings, rels) for p in sources)
    speak(M, 'en')
    errors.extend('src/parts.xml: %s: no page has %s' % (p['name'], p['class'] or p['id'])
                  for p in M['parts'] if not p['seen'] and not p['css'])
    check_preserved_ui(built)
    check_name()
    check_type_marks(built, M['notation'].types)
    built[PALETTE_PATH] = M['notation'].palette_css()
    built['images/plates.svg'] = M['plates']
    built['sitemap.xml'] = site_map(M, site)
    built['images/hq-wave.svg'] = (SRC / 'hq-editor/wave.svg').read_text(encoding='utf-8')
    built['hq/editor/index.html'] = owner_editor(built[PALETTE_PATH])
    built['intaglio/index.html'] = intaglio_press(built[PALETTE_PATH], M['notation'].colors['bg']['light'])
    for w in M['work'].values():
        if w['shelf'] != 'archive' and w['path'] not in built:
            warnings.append('catalog.xml: %s has no page (src/pages/%s)' % (w['id'], w['path']))

    # generated pages whose source is gone
    stale = []
    for f in OUT.rglob('*.html'):
        rel = f.relative_to(OUT).as_posix()
        if rel.startswith('archive/ARCHIVE-'):
            continue  # Frozen releases contain generated pages of their own.
        if rel not in built:
            head = f.read_text(encoding='utf-8', errors='replace')[:400]
            if MARK_RE.search(head):
                stale.append(rel)

    for w in warnings:
        print('warning: ' + w, file=sys.stderr)
    if errors:
        print('\n'.join('error: ' + e for e in errors), file=sys.stderr)
        return 1

    changed = [rel for rel, page in built.items()
               if not (OUT / rel).exists() or (OUT / rel).read_text(encoding='utf-8') != page]
    if check:
        for rel in changed:
            print('out of date: public/' + rel)
        for rel in stale:
            print('no source:   public/' + rel)
        return 1 if changed or stale else 0
    for rel in changed:
        out = OUT / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        with out.open('w', encoding='utf-8', newline='\n') as generated:
            generated.write(built[rel])
        print('built   public/' + rel)
    for rel in stale:
        (OUT / rel).unlink()
        print('removed public/' + rel + ' (its source is gone)')
    print('%d pages and the palette, %d files changed.' % (len(sources), len(changed)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
