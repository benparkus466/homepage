"""share.py — the pictures that KakaoTalk, LinkedIn and others show with a link (og:image), 1200 × 630.

    python src/plates/share.py            draw all of them into public/images/share/

A project shows its plate from this folder, a page of the globe its icon, an essay its title, and every other page the shape of its
company. All stand on a sheet over the sine wave, as the pages do. Chrome or Edge draws them, Pillow packs them; the site itself needs
neither. build.py stops when a page has no picture.
"""
import html, pathlib, re, subprocess, sys, tempfile
import xml.etree.ElementTree as ET
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
PUBLIC, PLATES, OUT = ROOT / 'public', ROOT / 'src/plates', ROOT / 'public/images/share'
W, H = 1200, 630
BROWSERS = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
            '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium']
GLOBE = {'earth': 'earth', 'atlas': 'atlas', 'history': 'ship', 'steppe': 'horse', 'pandemics': 'virus', 'space': 'sputnik', 'forces': 'tank', 'geology': 'core', 'cars': 'car'}
SHAPES = {'projects': '<path d="M160 6L254 168H66Z"/>', 'essays': '<circle cx="160" cy="116" r="100"/>', 'misc': '<rect x="70" y="26" width="180" height="180"/>'}
EMBLEM = ('<svg class="shape" viewBox="54 -4 216 240"><path d="M160 6L254 168H66Z" fill="var(--accent)"/><circle cx="128" cy="152" r="62" fill="var(--blue)"/>'
          '<rect x="132" y="98" width="130" height="130" fill="var(--beige)"/><path d="M132 98H158.46A62 62 0 0 1 187.9 168H132Z" fill="var(--ink)"/>'
          '<g fill="none" stroke="var(--ink)" stroke-width="3"><path d="M160 6L254 168H66Z"/><circle cx="128" cy="152" r="62"/><rect x="132" y="98" width="130" height="130"/></g></svg>')


def cards():
    root = ET.parse(PUBLIC / 'catalog.xml').getroot()
    out = {}
    for work in root.findall('work'):
        site, wid = work.find('site'), work.get('id')
        if wid.startswith('ARCHIVE'):
            continue
        if site is not None and site.get('plate'):
            name, x = site.get('plate'), [float(v) for v in site.get('crop').split()]
            file = PLATES / (name + '.svg')
            if not file.is_file():   # a plate in the sine wave is a mask, 480 x 200
                out[name] = '<i class="mask" style="--print:url(../images/plate-%s.webp)"></i>' % name
                continue
            svg = file.read_text(encoding='utf-8')
            wide, high = [float(v) for v in re.search(r'viewBox="0 0 (\S+) (\S+)"', svg).groups()]
            if (wide, high) != (480, 200):   # a strip with more than one view: keep the part of its card, with some air for the globe
                air = 60 if wide > 500 else 0
                svg = re.sub(r'viewBox="[^"]*"', 'viewBox="%s 0 %s %s"' % (x[0] - air, x[2] + 2 * air, high), svg, count=1)
            out[name] = '<div class="plate">%s</div>' % re.sub(r'<text .*?</text>', '', svg, flags=re.S)
        else:
            for title in work.findall('title'):
                lang = title.get('lang') or work.get('lang', 'en')
                out[wid + ('-ko' if title.get('lang') == 'ko' else '')] = '<div class="title" lang="%s"><i></i><b>%s</b></div>' % (lang, html.escape(''.join(title.itertext()).strip()))
    for name, page in (('telos', 'telos'), ('telos-ko', 'ko/telos')):   # an article with a page of its own, not in the catalogue
        said = re.search(r'<title>(.*?) — ', (PUBLIC / page / 'index.html').read_text(encoding='utf-8'))[1]
        out[name] = '<div class="title" lang="%s"><i></i><b>%s</b></div>' % ('ko' if name.endswith('-ko') else 'en', said)
    for page, icon in GLOBE.items():
        file = next(PUBLIC.glob('lightweight-globe/icons/%s.svg' % icon), None) or PUBLIC / ('lightweight-globe/icons/%s.webp' % icon)
        out['globe-' + page] = '<img src="../lightweight-globe/icons/%s"%s>' % (file.name, ' class="is-white"' if file.suffix == '.webp' else '')
    for name, shape in SHAPES.items():
        out[name] = '<svg class="shape is-%s" viewBox="54 -4 212 220">%s</svg>' % (name, shape)
    out['hq'] = EMBLEM
    return out


CSS = """
body { margin: 0; }
.card { position: relative; width: %dpx; height: %dpx; background: var(--bg); overflow: hidden; }
.card::before { position: absolute; inset: 0; content: ""; background: var(--accent); opacity: .15; mask: url(../images/hq-wave.svg) 0 0 / 16px 8px; }
.is-essay::before { background: var(--blue); } .is-misc::before { background: var(--misc-ink); } .is-hq::before { background: var(--ink); }
.sheet { position: absolute; inset: 40px; box-sizing: border-box; display: grid; place-items: center; border: 6px solid var(--ink); background: var(--bg); color: var(--accent); overflow: hidden; }
.plate { width: 100%%; display: grid; place-items: center; } .plate svg { width: 1040px; height: 480px; }
.mask { width: 1040px; height: 433px; background: var(--accent); mask: var(--print) center / 100%% 100%% no-repeat; }
.sheet img { width: 740px; height: 518px; object-fit: contain; }
.sheet img.is-white { filter: invert(1); }   /* the atlas is drawn in white, for its dark card */
.shape { height: 440px; } .is-projects { fill: var(--accent); } .is-essays { fill: var(--blue); } .shape.is-misc { fill: var(--beige); stroke: var(--ink); stroke-width: 3; }
.title { box-sizing: border-box; width: 100%%; padding: 0 64px; color: var(--ink); } .title i { display: block; width: 72px; height: 72px; margin-bottom: 36px; border-radius: 50%%; background: var(--blue); }
.title b { display: block; font: 700 92px/1.04 Helvetica, Arial, sans-serif; letter-spacing: -.02em; text-wrap: balance; } .title:lang(ko) b { font-family: Helvetica, 'Malgun Gothic', sans-serif; font-size: 80px; line-height: 1.2; word-break: keep-all; }
""" % (W, H)


def main():
    made, browser = cards(), next(b for b in BROWSERS if pathlib.Path(b).exists())
    kind = lambda n: 'is-misc' if n == 'misc' else 'is-hq' if n == 'hq' else 'is-essay' if n == 'essays' or n.startswith(('ESSAYS', 'telos')) else ''
    OUT.mkdir(parents=True, exist_ok=True)
    names, page = list(made), PUBLIC / 'css/share-draft.html'
    with tempfile.TemporaryDirectory() as folder:
        try:
            for part in range(0, len(names), 12):   # one tall picture for twelve cards
                some = names[part:part + 12]
                page.write_text('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="palette.css"><style>%s</style>%s' % (CSS, ''.join(
                    '<div class="card %s"><div class="sheet">%s</div></div>' % (kind(n), made[n]) for n in some)), encoding='utf-8')
                shot = pathlib.Path(folder) / 'shot.png'
                subprocess.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--force-device-scale-factor=1', '--user-data-dir=' + folder + '/profile',
                                '--window-size=%d,%d' % (W, H * len(some)), '--virtual-time-budget=4000', '--screenshot=' + str(shot), page.as_uri()], check=True, capture_output=True, timeout=60)
                with Image.open(shot) as tall:
                    for i, n in enumerate(some):
                        tall.convert('RGB').crop((0, H * i, W, H * (i + 1))).quantize(64, dither=Image.Dither.NONE).save(OUT / (n + '.png'), optimize=True)
        finally:
            page.unlink(missing_ok=True)
    print(len(names), 'pictures,', sum(p.stat().st_size for p in OUT.glob('*.png')) // 1024, 'KB')


if __name__ == '__main__':
    sys.exit(main())
