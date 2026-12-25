"""Validate QUATERNIO XML and render its notation as static PARKUS HTML."""

from datetime import date
from html import escape
from html.parser import HTMLParser
from pathlib import PurePosixPath
import re
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET


PALETTE_PATH = 'css/palette.css'
APPROVED_COLORS = {
    'bg': '#FAFAFA', 'beige': '#EDE8D0', 'blue': '#0000CD', 'accent': '#2E6F40', 'alert': '#E95000',
    'hq-black': '#000000', 'link': 'var(--ink)',
    'paper': 'var(--beige)', 'shade': 'var(--paper)',
    'emblem-projects': 'var(--accent)', 'emblem-essays': 'var(--blue)',
    'pb-paper': '#fff', 'pb-ink': '#000',
    'switch-steel': '#a1a1a6', 'switch-ink': '#0a0a0a', 'switch-knob': '#fff',
    'switch-hint': '#f4f4f5', 'switch-shadow': '#000', 'switch-focus': '#0000FF',
}
ID = re.compile(r'[A-Za-z][A-Za-z0-9-]*')
ISO_DATE = re.compile(r'[0-9]{4}-[0-9]{2}-[0-9]{2}')
DATE_FORMATS = {'iso', 'dmy', 'hanja', 'hanja-short'}
INLINE = {'link', 'entity', 'cite', 'insert', 'or', 'remove', 'date'}
BLOCK = {'topic', 'p', 'embed', 'figure', 'list'}

# Required attributes, optional attributes, allowed children, and text content.
ELEMENTS = {
    'note': ({'id', 'type', 'title'}, {'date', 'detail'}, BLOCK, False),
    'topic': ({'id'}, set(), set(), True),
    'p': (set(), {'id'}, INLINE, True),
    'link': ({'href'}, {'download'}, set(), True),   # download = the name the saved file gets
    'entity': ({'ref'}, set(), set(), True),
    'cite': (set(), {'href'}, set(), True),
    'insert': (set(), set(), INLINE, True),
    'remove': (set(), set(), INLINE, True),
    'or': (set(), set(), set(), False),
    'date': ({'value'}, {'format'}, set(), False),
    'figure': ({'id', 'src', 'alt'}, {'date'}, set(), True),
    'list': ({'date'}, {'id'}, {'item'}, False),
    'item': (set(), set(), INLINE, True),
    'embed': (set(), {'id'}, {'p', 'list', 'figure'}, False),
}

# Notebook type marks such as [바] 지식 학습 are internal. Only the pages that explain the notation may show them.
TAG_PAGES = ('examples/', 'hq/rules/', 'ko/hq/rules/')
PV_NOTE = re.compile(r'<pv-note\s+ref="([A-Za-z][A-Za-z0-9-]*)"\s*>\s*</pv-note>')
LEGACY_WORK = '2co/w/ESSAYS-PHILOSOPHY-20261130.html'


def xml_root(path):
    try:
        return ET.parse(path).getroot()
    except (OSError, ET.ParseError) as error:
        raise ValueError(str(error)) from error


def keyed(items, key):
    output = {}
    for item in items:
        value = item.get(key)
        if not value or value in output:
            raise ValueError('missing or duplicate %s on <%s>: %s' % (key, item.tag, value))
        output[value] = item.attrib
    return output


def check_date(value):
    try:
        if ISO_DATE.fullmatch(value):
            return date.fromisoformat(value)
    except ValueError:
        pass
    raise ValueError('expected a calendar date in YYYY-MM-DD, got %r' % value)


def time_html(value, form='iso'):
    day = check_date(value)
    labels = {
        'iso': value,
        'dmy': '%02d.%02d.%04d' % (day.day, day.month, day.year),
        'hanja': '%04d年%02d月%02d日' % (day.year, day.month, day.day),
        'hanja-short': '%02d年%02d月%02d日' % (day.year % 100, day.month, day.day),
    }
    return '<time datetime="%s">%s</time>' % (value, labels[form])


def check_target(value, paths, anchors, image=False):
    if not value or re.search(r'[\s\\\x00-\x1f]', value):
        raise ValueError('invalid link target %r' % value)
    target = urlsplit(value)
    if target.scheme or target.netloc:
        if not image and target.scheme in ('https', 'http') and target.hostname and not target.username:
            return
        raise ValueError('only HTTP(S) links and site-relative paths are accepted: %s' % value)
    path = unquote(target.path)
    if not path and not image and value.startswith('#') and target.fragment in anchors:
        return
    if path.startswith('/') or '\\' in path or '..' in PurePosixPath(path).parts or path not in paths:
        raise ValueError('unknown site path or note anchor: %s' % value)
    if image and (target.fragment or target.query or PurePosixPath(path).suffix.lower()
                  not in {'.avif', '.gif', '.jpeg', '.jpg', '.png', '.svg', '.webp'}):
        raise ValueError('figure src must be a local image filename: %s' % value)


def validate_note(note, note_id, types, concepts, paths):
    if note.tag != 'note' or note.get('id') != note_id or not ID.fullmatch(note_id):
        raise ValueError('the root must be <note id="…"> with the same ID as the XML filename')
    if note.get('type') not in types:
        raise ValueError('unknown notebook type: %s' % note.get('type'))
    anchors = set()
    for node in note.iter():
        anchor = node.get('id')
        if anchor is not None:
            if not ID.fullmatch(anchor) or anchor in anchors:
                raise ValueError('invalid or duplicate ID: %r' % anchor)
            anchors.add(anchor)

    for node in note.iter():
        required, optional, children, accepts_text = ELEMENTS[node.tag]
        missing = {name for name in required if not node.get(name, '').strip()}
        extra = set(node.attrib) - required - optional
        if missing or extra:
            raise ValueError('<%s> has missing attributes %s or unknown attributes %s'
                             % (node.tag, ', '.join(sorted(missing)) or '—', ', '.join(sorted(extra)) or '—'))
        if any(child.tag not in children for child in node):
            invalid = next(child.tag for child in node if child.tag not in children)
            raise ValueError('<%s> does not accept <%s>' % (node.tag, invalid))
        if not accepts_text and (node.text or '').strip():
            raise ValueError('<%s> only accepts the declared child tags' % node.tag)
        if not accepts_text and any((child.tail or '').strip() for child in node):
            raise ValueError('text between children is invalid in <%s>' % node.tag)
        if accepts_text and not len(node) and not (node.text or '').strip():
            raise ValueError('<%s> must contain text' % node.tag)
        if node.tag in ('note', 'list', 'embed') and not len(node):
            raise ValueError('<%s> needs at least one child' % node.tag)

        if 'date' in node.attrib:
            check_date(node.get('date'))
        if node.tag == 'date':
            check_date(node.get('value'))
            if node.get('format', 'iso') not in DATE_FORMATS:
                raise ValueError('unknown date format: %s' % node.get('format'))
        if 'href' in node.attrib:
            check_target(node.get('href'), paths, anchors)
        if node.tag == 'entity' and node.get('ref') not in concepts:
            raise ValueError('unknown catalogue concept: %s' % node.get('ref'))
        if node.tag == 'figure':
            check_target(node.get('src'), paths, anchors, image=True)
            if not (node.get('date') or note.get('date')):
                raise ValueError('<figure> needs a date on itself or its note')


class Notation:
    def __init__(self, source, public, pages, concepts, errors):
        self.notes = {}
        registry = xml_root(source / 'notation.xml')
        if registry.tag != 'notation' or registry.get('version') != '1':
            raise ValueError('expected <notation version="1">')
        self.colors = keyed(registry.findall('palette/color'), 'name')
        self.types = keyed(registry.findall('types/type'), 'code')
        self.rules = keyed(registry.findall('rules/rule'), 'tag')
        self.codes = {code: code for code in self.types}
        for code, item in self.types.items():
            if not item.get('label') or ('-' in code and code.split('-')[0] not in self.types):
                raise ValueError('type %s needs a label and a declared parent' % code)
            if 'alias' in item:
                alias = item['alias']
                if not alias or alias in self.codes:
                    raise ValueError('invalid or duplicate type alias: %s' % alias)
                self.codes[alias] = code
        if self.rules.keys() != ELEMENTS.keys() - {'p', 'item'}:
            raise ValueError('the notation rules and the implemented XML tags must match')
        if any(not all(rule.get(key) for key in ('mark', 'label', 'syntax')) for rule in self.rules.values()):
            raise ValueError('each notation rule needs a mark, a label and a syntax example')
        for name, value in APPROVED_COLORS.items():
            if self.colors.get(name, {}).get('light') != value:
                raise ValueError('the approved light color for --%s is %s' % (name, value))
        for name, color in self.colors.items():
            if not re.fullmatch(r'[a-z][a-z-]*', name) or 'light' not in color:
                raise ValueError('invalid color role: %s' % name)
            for mode, value in color.items():
                if mode == 'name':
                    continue
                reference = re.fullmatch(r'var\(--([a-z-]+)\)', value)
                if mode not in ('light', 'dark', 'print') or not (
                        re.fullmatch(r'#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})', value)
                        or (reference and reference[1] in self.colors and reference[1] != name)):
                    raise ValueError('invalid --%s %s value: %s' % (name, mode, value))

        available = pages | {entry.relative_to(public).as_posix() for entry in public.rglob('*') if entry.is_file()}
        for path in sorted((source / 'notes').glob('*.xml')):
            try:
                note = xml_root(path)
                validate_note(note, path.stem, self.codes, concepts, available)
                self.notes[path.stem] = note
            except ValueError as error:
                errors.append('src/notes/%s: %s' % (path.name, error))

    def palette_css(self):
        blocks = []
        for mode, selector in (('light', ':root'), ('dark', ':root[data-theme="dark"]'), ('print', ':root')):
            lines = ''.join('  --%s: %s;\n' % (name, color[mode]) for name, color in self.colors.items() if mode in color)
            block = '%s {\n%s}' % (selector, lines)
            blocks.append('@media print {\n' + block + '\n}' if mode == 'print' else block)
        return '/* Generated from src/notation.xml by build.py. */\n' + '\n\n'.join(blocks) + '\n'

    def palette_table(self, strings):
        rows = []
        for label, token in (('HQ Black', 'hq-black'), ('Miscbeige', 'beige'), ('TheoryBlue', 'blue'), ('ProjectsGreen', 'accent'),
                             ('BackgroundWhite', 'bg'), ('AlertRed', 'alert')):
            hex_value = escape(self.colors[token]['light'])
            rows.append('<tr><th scope="row"><code>%s</code></th><td>'
                        '<span class="rules-palette__swatch" style="background-color: %s" aria-hidden="true"></span>'
                        '<code>%s</code></td></tr>' % (label, hex_value, hex_value))
        return ('<table class="rules-palette"><caption>%s</caption><thead><tr>'
                '<th scope="col">%s</th><th scope="col">%s</th></tr></thead><tbody>%s</tbody></table>'
                % (escape(strings['palette']), escape(strings['palette_name']), escape(strings['palette_light']),
                   ''.join(rows)))

    def reference_html(self):
        def row(code, label, detail):
            return '<div><dt><code>%s</code></dt><dd><b>%s</b>%s</dd></div>' % (escape(code), escape(label), detail)

        types = []
        for code, item in self.types.items():
            hints = [item.get('original'), '[%s]' % item['alias'] if 'alias' in item else None, item.get('detail')]
            note = ' · '.join(value for value in hints if value)
            types.append(row('[%s]' % code, item['label'], ' <small>%s</small>' % escape(note) if note else ''))
        rules = [row(item['mark'], item['label'], ' <code class="notation-syntax">%s</code>' % escape(item['syntax']))
                 for item in self.rules.values()]
        colors = [row(self.colors[name]['light'], label, ' <code>var(--%s)</code>' % token)
                  for name, token, label in (
                      ('bg', 'bg', '전체 배경'), ('beige', 'paper', '보조 면'),
                      ('ink', 'link', '링크 기본 글자색'), ('blue', 'blue', '파랑 강조'),
                      ('accent', 'accent', '강조·선택 상태'))]
        return ''.join('<section class="folio-section"><h2>%s</h2><dl class="notation-lines">%s</dl></section>'
                       % (title, ''.join(rows)) for title, rows in (('분류 코드', types), ('표기 문법', rules), ('색상 규칙', colors)))

    def note_html(self, note, renderer, tagged=False):
        type_code = self.codes[note.get('type')]
        title = escape(note.get('title'))
        written = note.get('date')
        number = 0

        def mixed(node):
            return escape(node.text or '') + ''.join(render(child) + escape(child.tail or '') for child in node)

        def url(target):
            return escape(target if target.startswith('#') or urlsplit(target).scheme else renderer.url(target))

        def render(node):
            nonlocal number
            tag = node.tag
            identity = ' id="%s"' % escape(node.get('id')) if 'id' in node.attrib else ''
            if tag == 'topic':   # a topic is a turn inside one entry, not a chapter: figures count on through it
                return '<h3%s>%s</h3>' % (identity, mixed(node))
            if tag in ('p', 'item', 'remove', 'embed', 'insert'):
                element, attributes = {
                    'p': ('p', ''), 'item': ('li', ''), 'remove': ('del', ''),
                    'embed': ('aside', ' class="notation-embed"'), 'insert': ('span', ' class="notation-insert"'),
                }[tag]
                return '<%s%s%s>%s</%s>' % (element, identity, attributes, mixed(node), element)
            if tag == 'link':
                save = ' download="%s"' % escape(node.get('download')) if 'download' in node.attrib else ''
                return '<a href="%s"%s>%s</a>' % (url(node.get('href')), save, mixed(node))
            if tag == 'entity':
                return renderer.term(node.get('ref'), mixed(node))
            if tag == 'cite':
                citation = '<cite>《%s》</cite>' % mixed(node)
                return '<a href="%s">%s</a>' % (url(node.get('href')), citation) if 'href' in node.attrib else citation
            if tag == 'date':
                return time_html(node.get('value'), node.get('format', 'iso'))
            if tag == 'or':
                return '<span class="notation-or">또는</span>'
            if tag == 'list':
                items = ''.join(render(item) for item in node)
                return '<div class="notation-list"%s>%s<ul>%s</ul></div>' % (identity, time_html(node.get('date')), items)
            if tag == 'figure':
                number += 1
                label = 'FIGURE %d' % number   # the number only: no date, no type (secondary rules, 3 · Figures)
                text = mixed(node).strip()   # a description is reading text under the figure, never in its caption
                return ('<figure%s><img src="%s" alt="%s"><figcaption>%s</figcaption></figure>%s'
                        % (identity, url(node.get('src')), escape(node.get('alt')), label, '<p>%s</p>' % text if text else ''))
            raise ValueError('cannot render <%s>' % tag)

        metadata = []
        if tagged:   # the type is for the notebook: only a page that explains the notation shows it
            tag = '[%s]' % escape(type_code)
            if 'detail' in note.attrib:
                tag += '-[%s]' % escape(note.get('detail'))
            metadata.append('<span class="notation-tag">%s</span> %s' % (tag, escape(self.types[type_code]['label'])))
        if written:
            metadata.append(time_html(written))
        metadata = '<p>%s</p>' % ' · '.join(metadata) if metadata else ''
        return ('<article class="notation-note" id="%s"><header><h2>%s</h2>%s</header>%s</article>'
                % (escape(note.get('id')), title, metadata, '\n'.join(render(block) for block in note)))

    def render_page(self, html, renderer, page, work, errors):
        refs = PV_NOTE.findall(html)
        if len(refs) != len(re.findall(r'<pv-note(?=[\s/>])', html)) or len(refs) > 1:
            errors.append('%s: use one <pv-note ref="note-id"></pv-note> per page' % page)
        if page != LEGACY_WORK and page.startswith(('1co/w/', '2co/w/', '3co/w/', 'hq/w/')) and (not work or refs != [work]) and not renderer.M['work'].get(work, {}).get('pieces') and not renderer.M['work'].get(work, {}).get('korean'):
            errors.append('%s: a work must include the XML note with its catalog.xml work ID' % page)

        def render(match):
            note = self.notes.get(match[1])
            if note is None:
                errors.append('%s: no valid src/notes/%s.xml' % (page, match[1]))
                return ''
            return self.note_html(note, renderer, tagged=page.startswith(TAG_PAGES))

        if '<pv-notation>' in html:
            html = html.replace('<pv-notation></pv-notation>', self.reference_html())
        if '<pv-palette>' in html:
            html = html.replace('<pv-palette></pv-palette>', self.palette_table(renderer.T))
        return PV_NOTE.sub(render, html)


CSS_DECLARATION = re.compile(r'(?:^|[;{])\s*([\w-]+)\s*:\s*([^;{}]+)', re.M)
COLOR_LITERAL = re.compile(r'(?<![\w-])(?:#[0-9a-f]{3,8}\b|(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\()', re.I)
NAMED_COLOR_PROPERTY = re.compile(r'(?:background|color|fill|stroke|[\w-]+-color)$', re.I)
COLOR_KEYWORDS = {'none', 'transparent', 'currentcolor', 'initial', 'inherit', 'unset', 'revert', 'revert-layer'}


class PageStyles(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.styles = []
        self.in_style = False
        self.feed(html)

    def handle_starttag(self, tag, attributes):
        self.in_style = tag == 'style'
        for name, value in attributes:
            if value and name == 'style':
                self.styles.append(value)
            elif value and NAMED_COLOR_PROPERTY.fullmatch(name):
                self.styles.append('%s: %s' % (name, value))

    def handle_endtag(self, tag):
        if tag == 'style':
            self.in_style = False

    def handle_data(self, data):
        if self.in_style:
            self.styles.append(data)


def check_styles(source, public, palette, errors):
    reserved = {'--' + role for role in palette}

    def check(css, location):
        css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
        for name, value in CSS_DECLARATION.findall(css):
            value = re.sub(r'url\([^)]*\)', '', value, flags=re.I)
            plain = re.sub(r'\s*!important\s*$', '', value, flags=re.I).strip().lower()
            literal_name = (NAMED_COLOR_PROPERTY.fullmatch(name) and re.fullmatch(r'[a-z-]+', plain)
                            and plain not in COLOR_KEYWORDS)
            if name in reserved or COLOR_LITERAL.search(value) or literal_name:
                errors.append('%s: %s must use the color roles defined in src/notation.xml' % (location, name))

    for path in sorted((public / 'css').rglob('*.css')):
        if path != public / PALETTE_PATH:
            check(path.read_text(encoding='utf-8'), path.relative_to(public.parent))
    for path in sorted(source.rglob('*.html')):
        for css in PageStyles(path.read_text(encoding='utf-8')).styles:
            check(css, path.relative_to(source.parent))
