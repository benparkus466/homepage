// The press: the print module of every page (css/press.css). It sets the page, or one picture of it, on sheets of real paper sizes and
// shows them before anything goes to the printer. Nothing on the page behind it changes, and Escape, × and Back lead there again.
//   Parkus.press.open()          the page
//   Parkus.press.open(element)   one picture of the page
// The sheets are in a frame of their own. The styles of the page are copied into it as they are for print at the width of the
// paper, so the sheets on the screen and the sheets from the printer are the same.
(() => {
  const main = document.querySelector('main'), key = document.querySelector('.ruler__press');
  if (!main || !key || !window.HTMLDialogElement) return;
  const root = document.documentElement, KO = root.lang === 'ko', {make} = Parkus;
  const T = KO ? {
    title: '인쇄', close: '닫기', what: '인쇄할 것', page: '이 페이지', paper: '종이', way: '방향', upright: '세로', across: '가로', ink: '색', colour: '컬러', black: '먹 1도', marks: '재단선', on: '넣기', off: '빼기', type: '글자 크기', width: '너비', go: '인쇄', sheets: n => n + '장', shapes: '겹친 도형',
  } : {
    title: 'Print', close: 'Close', what: 'What to print', page: 'This page', paper: 'Paper', way: 'Direction', upright: 'Upright', across: 'Across', ink: 'Ink', colour: 'Colour', black: 'Black', marks: 'Marks', on: 'On', off: 'Off', type: 'Type', width: 'Width', go: 'Print', sheets: n => n + (n === 1 ? ' sheet' : ' sheets'), shapes: 'The three shapes',
  };
  const MM = 96 / 25.4, SIZES = {A5: [148, 210], A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4]}, GAP = 40;
  const set = {paper: 'A4', across: false, black: false, marks: true, type: 10};
  try { Object.assign(set, JSON.parse(localStorage.getItem('parkus-press'))); } catch {}
  if (!SIZES[set.paper]) set.paper = 'A4';

  // ----- what can be printed: the page, and each picture on it
  const PICTURES = '.front__plate, .overprint, .project-plates :is(svg, .plate), figure';
  const tidy = text => text.trim().replace(/\s+/g, ' ');
  function nameOf(el) {
    if (el.matches('.overprint')) return T.shapes;
    const words = el.closest('.front__feature')?.querySelectorAll('.front__feature-word') ?? [];
    if (words.length) return tidy([...words].at(-1).textContent);
    const link = el.closest('.project-plates a')?.querySelector('strong');
    if (link) return tidy(link.textContent);
    const caption = el.querySelector('figcaption'), drawing = el.querySelector('[aria-label], [alt]');
    const text = tidy(caption?.textContent ?? '') || tidy(drawing?.getAttribute('aria-label') ?? drawing?.getAttribute('alt') ?? '');
    return text.length > 60 ? text.slice(0, 58).replace(/\s\S*$/, '') + '…' : text;
  }
  const pictures = () => [...main.querySelectorAll(PICTURES)].filter(el => el.checkVisibility() && !el.parentElement.closest(PICTURES)).map(el => ({el, name: nameOf(el)})).filter(p => p.name);

  // ----- the styles, as they are in print on paper of this size
  const px = n => Math.round(n * 1000) / 1000 + 'px';
  function lengths(css, W, H) {   // on paper the window is the sheet
    const by = {vw: W, vi: W, vh: H, vb: H, vmin: Math.min(W, H), vmax: Math.max(W, H)};
    return css.replace(/(-?\d*\.?\d+)[sld]?(vw|vh|vmin|vmax|vi|vb)\b/g, (all, n, unit) => px(n * by[unit] / 100));
  }
  function holds(media, view) {
    return media.split(',').some(one => /\bnot\s+print\b/.test(one) ? false : !/\bscreen\b/.test(one) && view.matchMedia(one.replace(/\bprint\b/, 'all')).matches);
  }
  function styles(view, W, H) {
    const links = [], out = [];
    const walk = (rules, base) => {
      for (const rule of rules) {
        if (rule instanceof CSSMediaRule) { if (holds(rule.media.mediaText, view)) walk(rule.cssRules, base); }
        else if (rule instanceof CSSSupportsRule) { if (CSS.supports(rule.conditionText)) walk(rule.cssRules, base); }
        else if (rule instanceof CSSPageRule || rule instanceof CSSImportRule) continue;
        else out.push(rule.cssText.replace(/url\("(?!data:|#|https?:)([^"]+)"\)/g, (all, to) => `url("${new URL(to, base)}")`));
      }
    };
    for (const sheet of document.styleSheets) {
      if (sheet.disabled || sheet.ownerNode?.id === 'inks') continue;
      let rules = null;
      try { rules = sheet.cssRules; } catch {}
      if (rules) walk(rules, sheet.href ?? document.baseURI); else if (sheet.href) links.push(sheet.href);
    }
    return {links, css: lengths(out.join('\n'), W, H)};
  }
  // The two engravings are masks on the page. A mask leaves thin lines at its edges in print, so the sheet gets a picture in its ink.
  const PLATES = ['globe', 'capital'].map(name => Object.assign(new Image(), {name})), inked = new Map();
  function engrave(doc) {
    for (const plate of doc.querySelectorAll('.front__plate')) {
      const image = PLATES[plate.classList.contains('front__plate--globe') ? 0 : 1], ink = doc.defaultView.getComputedStyle(plate).backgroundColor, id = image.name + ink;
      if (!image.naturalWidth) continue;
      if (!inked.has(id)) {
        const canvas = Object.assign(document.createElement('canvas'), {width: image.naturalWidth, height: image.naturalHeight}), pen = canvas.getContext('2d');
        pen.drawImage(image, 0, 0);
        pen.globalCompositeOperation = 'source-in';
        pen.fillStyle = ink;
        pen.fillRect(0, 0, canvas.width, canvas.height);
        inked.set(id, canvas.toDataURL());
      }
      plate.style.cssText = `mask: none; background: url(${inked.get(id)}) 0 0 / 100% 100% no-repeat`;
    }
  }
  const SHEET = `
    html { background: none; } body { min-width: 0; margin: 0; padding: 0; background: none; }
    *, *::before, *::after { print-color-adjust: exact; -webkit-print-color-adjust: exact; animation: none !important; transition: none !important; }
    .proof { position: relative; overflow: hidden; background: #fff; break-inside: avoid; color: var(--ink); }
    .proof + .proof { margin-top: ${GAP}px; }
    .proof__window { position: absolute; overflow: hidden; }
    .proof__galley { --measure: 100%; column-fill: auto; }
    .proof__galley > main { display: block; width: auto; max-width: none; min-height: 0; margin: 0; padding: 0; border: 0; }
    .proof__galley :is(h1, h2, h3, h4, .essay-box__title) { break-after: avoid; break-inside: avoid; }
    .proof__galley :is(figure, table, svg, img, blockquote, .book) { break-inside: avoid; }
    .proof__galley :is(p, li) { orphans: 2; widows: 2; }
    .proof__galley :is(img, svg, canvas) { max-width: 100%; }
    .proof__galley :is(form, select, textarea, video, audio, iframe, dialog, .btn, .tree__tools, .skip-content, [data-copy]) { display: none !important; }
    .proof__galley :is(.front__row, .front__feature, .overprint) { break-inside: avoid; }
    .proof__galley .front__row { margin-block-end: 2.6rem; }
    .proof__galley .front__note img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
    .proof__galley .front__feature { gap: 1.1rem; margin-block: 1.2rem 3rem; font-size: min(4.8vw, 2.6rem); }
    .proof__galley .front__plate { justify-self: center; width: min(100%, 767px, (var(--page) - 13.5rem) * 1.475); height: auto; aspect-ratio: 767 / 520; background-color: var(--ink); }
    .proof__galley .front__plate--globe { width: min(100%, 520px, var(--page) - 13.5rem); aspect-ratio: 1; }
    .proof__galley svg { max-height: calc(var(--page) - 5rem); }   /* a picture leaves room for the heading above it */
    .proof__galley svg.overprint, .proof__galley .overprint svg { max-height: calc(var(--page) - 17rem); margin-top: 1rem; }
    .proof__galley .front__welcome { padding: 0; }
    .proof__galley .front__welcome-rule { margin-block: .7rem 0; }
    .proof__galley .front__welcome ul { margin-block: 1.3rem 0; }
    .proof__galley .shelf__row { flex-wrap: wrap; overflow: visible; row-gap: 1.6rem; }
    .imprint { position: absolute; display: flex; align-items: baseline; justify-content: space-between; margin: 0; color: var(--ink); font-family: 'GFS Didot', serif; line-height: 1.3; letter-spacing: .12em; text-transform: uppercase; white-space: nowrap; }
    .imprint__number { justify-content: center; }
    .proof__shared { position: absolute; width: 0; height: 0; overflow: hidden; }
    .proof__start { break-before: column !important; }
    .proof__first { margin-top: 0 !important; }
    .proof__open table { break-inside: auto !important; }
    .proof__open tr { break-inside: avoid; }
    .proof__marks { position: absolute; inset: 0; width: 100%; height: 100%; }
    .proof__marks path { fill: none; stroke: var(--ink); stroke-width: .75px; }
    .proof__marks circle { fill: none; stroke: var(--ink); stroke-width: .75px; }
    .piece { position: absolute; }
    .piece__chain { display: contents !important; }
    .piece__self { display: block; margin: 0 !important; max-width: none; }
    .piece__self.front__plate { width: 767px; height: 520px; background-color: var(--ink); }
    .piece__self.front__plate--globe { width: 520px; }
    .piece__self.overprint { width: 520px; }
    .piece__self.overprint .overprint__ink { opacity: 1; mix-blend-mode: multiply; }
    .piece__self.overprint text { text-shadow: none; }
    .piece__self.overprint text[data-shape="projects"] { fill: var(--on-projects); }
    .piece__self.overprint text[data-shape="essays"] { fill: var(--on-essays); }
    .piece__self.overprint text[data-shape="misc"] { fill: var(--on-misc); }
    .is-black img { filter: grayscale(1); }
    @media print { .proof { break-after: page; } .proof:last-child { break-after: auto; } .proof + .proof { margin-top: 0; } }`;

  // ----- the marks of the sheet: where to cut, targets for the register, a bar of the inks
  function marks(w, h, box, black) {
    const [x, y, X, Y] = [box.x, box.y, box.x + box.w, box.y + box.h], a = 2 * MM, b = 5.5 * MM, edge = 5 * MM;
    const cut = [[x, y, -1, -1], [X, y, 1, -1], [x, Y, -1, 1], [X, Y, 1, 1]].map(([u, v, s, t]) => `M${u + s * a} ${v}h${s * b}M${u} ${v + t * a}v${t * b}`).join('');
    const target = (u, v) => `<path d="M${u - 9} ${v}h18M${u} ${v - 9}v18"/><circle cx="${u}" cy="${v}" r="5.500"/>`;
    const inks = black ? [1, .75, .5, .25].map(t => ['--ink', t]) : ['--ink', '--projects-fill', '--essays-fill', '--misc-fill'].flatMap(name => [[name, 1], [name, .5]]);
    const bar = inks.map(([name, t], i) => `<rect x="${w * .62 + i * 13}" y="${edge - 5}" width="13" height="10" fill="var(${name})" fill-opacity="${t}"/>`).join('');
    return `<svg class="proof__marks" viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${cut}"/>${target(w / 2, edge)}${target(w / 2, h - edge)}${target(edge, h / 2)}${target(w - edge, h / 2)}${bar}</svg>`;
  }

  // ----- the imprint: the line at the foot of a print that names its maker and its publisher, on the lowest line inside the cut,
  // so that it stays when the sheet is trimmed. It is an inscription in the capitals of the Panthéon, with the Latin of the engravers: invenit et delineavit, designed
  // and drew it; excudit, published it. The number of a sheet stands between the two.
  const IMPRINT = ['Benjamin Parkus inv. et del.', 'parkuslabs.com exc.'], FACE = 'https://fonts.googleapis.com/css2?family=GFS+Didot&display=block';
  function inscription(doc, w, words, at) {   // `at`: the height of its middle on the sheet. In print the box itself must end before the paper does.
    const el = doc.createElement('p'), type = Math.min(w / 48, 11);
    el.className = words.length > 1 ? 'imprint' : 'imprint imprint__number';
    el.style.cssText = `width:${px(w)};font-size:${px(type)};top:${px(at - type * .65)}`;
    el.append(...words.map(text => Object.assign(doc.createElement('span'), {textContent: text})));
    return el;
  }

  // ----- the copy
  function still(copy, from) {   // what a script has drawn, and what is folded away
    const drawn = from.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((canvas, i) => {
      const img = document.createElement('img');
      try { img.src = drawn[i].toDataURL(); } catch { canvas.remove(); return; }
      img.className = canvas.className;
      img.style.cssText = canvas.style.cssText;
      canvas.replaceWith(img);
    });
    copy.querySelectorAll('script, noscript, template').forEach(el => el.remove());
    copy.querySelectorAll('details').forEach(el => { el.open = true; });
    copy.querySelectorAll('img[loading]').forEach(el => el.removeAttribute('loading'));
    copy.querySelectorAll('.is-ready').forEach(el => el.classList.remove('is-ready'));
    copy.querySelectorAll('.front__card').forEach(el => el.removeAttribute('style'));
    return copy;
  }
  function piece(el, doc) {   // the picture inside empty copies of what it stands in, so that the same styles reach it
    let node = doc.importNode(still(el.cloneNode(true), el), true);
    node.classList.add('piece__self');
    const self = node;
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      const shell = doc.importNode(up.cloneNode(false), false);
      shell.classList.add('piece__chain');
      shell.append(node);
      node = shell;
    }
    return {node, self};
  }

  // Drawings can share parts that stand somewhere else on the page, as the equations of an essay share their letters. Every sheet needs
  // them, so they are kept beside the sheets.
  function shared(doc, root) {
    const box = doc.createElement('div'), svgs = new Set(), outer = el => { while (el?.parentElement?.closest('svg')) el = el.parentElement.closest('svg'); return el; };
    for (const el of root.querySelectorAll('use, :is([fill], [stroke], [mask], [clip-path], [filter])')) {
      const own = outer(el.closest('svg'));
      for (const name of ['href', 'xlink:href', 'fill', 'stroke', 'mask', 'clip-path', 'filter']) {
        const id = /^(?:url\(["']?)?#([^"')]+)/.exec(el.getAttribute(name) ?? '')?.[1];
        if (id && !own?.querySelector('#' + CSS.escape(id))) svgs.add(outer(document.getElementById(id)?.closest('svg')));
      }
    }
    svgs.delete(undefined); svgs.delete(null);
    box.className = 'proof__shared';
    box.append(...[...svgs].map(svg => doc.importNode(svg, true)));
    return box;
  }

  // The ruler divides a page into its sections, and the sheets keep to them: a section that does not end on the sheet where it starts
  // starts on the next one. So no heading stands alone, and a sheet can be taken out and still be read. The title of the page does not
  // stand alone either: what follows a short title starts under it, and goes on to the next sheet if it must. A page can ask for the same
  // under a long title (data-press="with-title").
  function divide(galley, pitch) {
    const main = galley.firstElementChild, zero = galley.getBoundingClientRect(), shows = el => [...el.getClientRects()].some(r => r.width && r.height > 1);
    const place = el => { const r = [...el.getClientRects()].find(r => r.width && r.height > 1); return {on: Math.floor((r.left - zero.left + 1) / pitch), y: r.top - zero.top}; };
    const heads = [...document.querySelectorAll('.ruler__mark')].map(link => galley.querySelector('#' + CSS.escape(decodeURIComponent(link.hash.slice(1))))).filter(el => el && shows(el));
    const starts = heads.map(head => {   // the outermost box that starts with this heading
      const path = [head];
      const first = el => { for (let e = el.previousSibling; e; e = e.previousSibling) if (e.nodeType === 1 ? shows(e) : e.nodeType === 3 && e.data.trim()) return false; return true; };
      while (path[0].parentElement !== main && path[0].parentElement !== galley && first(path[0])) path.unshift(path[0].parentElement);
      return path;
    });
    // The last sheet that a section reaches. Its own boxes tell it: the next section can stand further on for a reason of its own.
    const reach = el => {
      const next = starts.map(path => path[0]).filter(other => other !== el && el.compareDocumentPosition(other) & 4).sort((a, b) => a.compareDocumentPosition(b) & 4 ? -1 : 1)[0];
      let on = 0;
      for (let e = el; e && e !== next; ) {
        if (next && e.contains(next)) { e = e.firstElementChild; continue; }
        for (const r of e.getClientRects()) if (r.width && r.height > 1) on = Math.max(on, Math.floor((r.left - zero.left + 1) / pitch));
        while (e !== main && !e.nextElementSibling) e = e.parentElement;
        e = e === main ? null : e.nextElementSibling;
      }
      return on;
    };
    starts.forEach((path, i) => {
      const from = place(path[0]), under = i === 1 && (path[0].dataset.press === 'with-title' || from.on === 0 && from.y < zero.height / 2);
      if (reach(path[0]) <= from.on) return;
      if (under) { path[0].classList.add('proof__open'); return; }
      if (from.y < 2) return;
      path[0].classList.add('proof__start');
      for (const el of path) el.classList.add('proof__first');
    });
  }

  // The whole text is set once, in columns of the size of a page. A sheet then gets a copy of it with only its own part: from the
  // last column that starts with a new block, to the end of its own. The other blocks leave an empty, hidden shell, so the rules
  // for first and last children still hold.
  function parts(galley, pitch) {
    const zero = galley.getBoundingClientRect(), high = zero.height - 1, view = galley.ownerDocument.defaultView, seen = new Map(), starts = new Map();
    const column = x => Math.max(0, Math.floor((x - zero.left + 1) / pitch));
    const whole = el => /^(p|table|figure|svg|img|pre|h[1-6]|li|dl|math)$/.test(el.localName) || [...el.childNodes].some(node => node.nodeType === 3 && node.data.trim()) || !/^(block|flow-root|list-item)$/.test(view.getComputedStyle(el).display);
    // Where each block stands. A heading that is pushed to the next column can leave an empty box behind, so the words count and not
    // the box.
    (function visit(el) {
      const all = [];
      for (const child of el.children) {
        const boxes = [...child.getClientRects()].filter(r => r.width && r.height > 1);
        if (!boxes.length) { seen.set(child, null); continue; }
        const at = {first: column(boxes[0].left), last: column(boxes.at(-1).right - 2), whole: whole(child)};
        seen.set(child, at);
        if (at.last > at.first) {
          let inner = at.whole ? [] : visit(child);
          if (at.whole && child.textContent.trim()) {
            const range = galley.ownerDocument.createRange(), words = galley.ownerDocument.createTreeWalker(child, NodeFilter.SHOW_TEXT);
            for (let word; (word = words.nextNode()); ) {
              if (!word.data.trim()) continue;
              range.selectNodeContents(word);
              for (const r of range.getClientRects()) if (r.width) inner.push({first: column(r.left), last: column(r.right - 2)});
            }
          }
          if (inner.length) { at.first = Math.min(...inner.map(a => a.first)); if (at.whole) at.last = Math.max(...inner.map(a => a.last)); }
        }
        if (!starts.has(at.first) && column(boxes[0].left) === at.first && boxes[0].top - zero.top < 1.5) starts.set(at.first, child);
        all.push(at);
      }
      return all;
    })(galley);
    // A box that fills the column before the start, so the start breaks into its own column as it did in the whole text.
    const full = () => { const box = galley.ownerDocument.createElement('div'); box.style.height = high + 'px'; return box; };
    const shell = el => { const copy = el.cloneNode(false); copy.style.setProperty('display', 'none', 'important'); return copy; };
    return i => {
      let from = i;
      while (from > 0 && !starts.has(from)) from--;
      const start = from > 0 ? starts.get(from) : null, path = new Set();
      for (let el = start; el && el !== galley; el = el.parentElement) path.add(el);
      const copy = (el, open) => {   // `open`: the start is inside this element
        const made = el.cloneNode(false);
        let before = open, ended = false;
        for (const node of el.childNodes) {
          if (node.nodeType !== 1) { if (!before) made.append(node.cloneNode()); continue; }
          const at = seen.get(node);
          if (before && !path.has(node)) { made.append(shell(node)); continue; }
          if (before) {
            before = false;
            const next = node === start ? take(node, at) : copy(node, true);
            if (node !== start) for (const name of ['margin-top', 'padding-top', 'border-top-width']) next.style.setProperty(name, '0', 'important');
            else made.prepend(full());
            if (node.localName === 'li') next.value = [...el.children].indexOf(node) + (el.start ?? 1);
            made.append(next);
          } else {
            // The next column starts after a full box too, so the last block here ends as it does in the whole text.
            if (at && at.first > i && !ended) { ended = true; made.append(full()); }
            made.append(take(node, at));
          }
        }
        return made;
      };
      const take = (node, at) => at === undefined || !at ? node.cloneNode(true) : at.first > i ? shell(node) : at.last > i && !at.whole ? copy(node, false) : node.cloneNode(true);
      const made = copy(galley, Boolean(start));
      if (i) made.style.transform = `translateX(${-(i - from + (start ? 1 : 0)) * pitch}px)`;
      return made;
    };
  }

  // ----- the desk
  const bed = make('div', {className: 'press__bed'}), stage = make('div', {className: 'press__stage'}), frame = make('iframe', {className: 'press__sheets', title: T.title, tabIndex: -1, srcdoc: '<!doctype html><html><head><meta charset="utf-8"></head><body></body></html>'});
  const desk = make('form', {className: 'leaf press__desk', onsubmit: e => { e.preventDefault(); go(); }}), dialog = make('dialog', {className: 'press', 'aria-label': T.title});
  const what = make('select', {className: 'press__what', 'aria-label': T.what}), count = make('output', {className: 'press__count'}), slide = make('input', {type: 'range'}), value = make('output'), slideName = make('span');
  let subject = null, choices = [], turn = 0, done = Promise.resolve(), size = {}, near = false, width = null;
  const store = () => { try { localStorage.setItem('parkus-press', JSON.stringify(set)); } catch {} };
  function choice(name, label, options) {
    const row = make('div', {className: 'press__row', role: 'group', 'aria-label': label}, make('span', {textContent: label}), make('div', {className: 'press__choice'}));
    const buttons = options.map(([of, text]) => { const b = make('button', {type: 'button', textContent: text, onclick: () => { set[name] = of; store(); show(); build(); }}); row.lastChild.append(b); return [of, b]; });
    const show = () => buttons.forEach(([of, b]) => b.setAttribute('aria-pressed', String(set[name] === of)));
    show();
    return row;
  }
  // The ruler of the press: its unit is the sheet, and its thick part is what the window shows.
  const rule = make('div', {className: 'press__ruler', ariaHidden: 'true'}, make('div', {className: 'press__scale'}), make('span', {className: 'ruler__cursor'}));
  const along = () => rule.clientHeight / Math.max(bed.scrollHeight, 1);
  function read() {
    rule.lastChild.style.setProperty('--from', px(bed.scrollTop * along()));
    rule.lastChild.style.setProperty('--span', px(bed.clientHeight * along()));
  }
  function ticks() {
    const {h, n} = size, by = along(), zero = parseFloat(getComputedStyle(stage).marginTop) + Math.max(0, stage.offsetTop - parseFloat(getComputedStyle(stage).marginTop)), scale = stage.offsetHeight / (n * h + (n - 1) * GAP), pitch = (h + GAP) * scale * by;
    const step = [1, 5, 10, 20, 50].find(s => s * pitch >= 18) ?? 100;
    rule.firstChild.replaceChildren(...Array.from({length: n}, (_, i) => {
      const tick = make('i', {textContent: i === 0 || (i + 1) % step === 0 ? i + 1 : '', className: i === 0 || (i + 1) % step === 0 ? 'is-long' : ''});
      tick.style.top = px(zero * by + i * pitch);
      return tick;
    }));
    read();
  }
  bed.addEventListener('scroll', read, {passive: true});
  Parkus.grip(rule, rule.lastChild, y => bed.scrollTo({top: (y - rule.getBoundingClientRect().top) / along(), behavior: 'instant'}));
  rule.addEventListener('click', e => { if (!e.target.closest('.ruler__cursor')) bed.scrollTo({top: (e.clientY - rule.getBoundingClientRect().top) / along() - bed.clientHeight / 2}); });
  stage.append(frame);
  bed.append(stage);
  desk.append(make('div', {className: 'leaf__head'}, make('h2', {textContent: T.title}), make('button', {type: 'button', className: 'leaf__close', textContent: '×', 'aria-label': T.close, onclick: () => dialog.close()})),
    what, choice('paper', T.paper, Object.keys(SIZES).map(name => [name, name])), choice('across', T.way, [[false, T.upright], [true, T.across]]), choice('black', T.ink, [[false, T.colour], [true, T.black]]), choice('marks', T.marks, [[true, T.on], [false, T.off]]),
    make('label', {className: 'press__row'}, slideName, slide, value),
    make('div', {className: 'press__end'}, make('button', {type: 'submit', className: 'leaf__button press__go', textContent: T.go}), count));
  dialog.append(rule, bed, desk);

  function fit() {   // a whole sheet in view; a click brings it near
    const {w, h, n} = size;
    if (!w) return;
    const pad = innerWidth < 700 ? 16 : 40, room = [bed.clientWidth - 2 * pad, bed.clientHeight - 2 * pad], whole = Math.min(room[0] / w, room[1] / h, 1.4), scale = near ? Math.max(1, whole) : whole, total = n * h + (n - 1) * GAP;
    frame.style.width = w + 'px';
    frame.style.height = total + 'px';
    frame.style.transform = `scale(${scale})`;
    stage.style.width = w * scale + 'px';
    stage.style.height = total * scale + 'px';
    stage.classList.toggle('is-near', near);
    ticks();
  }
  stage.addEventListener('click', e => {
    const box = stage.getBoundingClientRect(), at = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    near = !near;
    fit();
    bed.scrollTo(at[0] * stage.offsetWidth - bed.clientWidth / 2, at[1] * stage.offsetHeight - bed.clientHeight / 2);
  });
  new ResizeObserver(fit).observe(bed);

  const pause = () => new Promise(next => setTimeout(next));
  const loads = [];
  async function settled(doc) {   // the faces and the pictures of the sheets; a face is asked for only when the text is laid out
    const all = async () => {
      await Promise.all(loads);
      engrave(doc);
      doc.body.getBoundingClientRect();
      await Promise.all([doc.fonts.ready, ...[...doc.images].map(img => img.decode().catch(() => {}))]);
    };
    await Promise.race([all(), new Promise(next => setTimeout(next, 5000))]);
  }
  function build() { return done = make_ready(++turn); }
  async function make_ready(run) {
    await Promise.race([Parkus.busy, new Promise(next => setTimeout(next, 4000))]);   // a page that is still getting its numbers (js/value.js)
    if (run !== turn) return;
    const doc = frame.contentDocument, view = frame.contentWindow;
    let [w, h] = SIZES[set.paper].map(mm => mm * MM);
    if (set.across) [w, h] = [h, w];
    frame.style.width = w + 'px';
    frame.style.height = h + 'px';
    const {links, css} = styles(view, w, h);
    if (!loads.length) for (const image of PLATES) { image.src = `/images/intaglio-${image.name}.webp`; loads.push(image.decode().catch(() => {})); }
    for (const href of [...links, FACE]) {
      if ([...doc.querySelectorAll('link')].some(link => link.href === href)) continue;
      const link = Object.assign(doc.createElement('link'), {rel: 'stylesheet', href});
      loads.push(new Promise(next => { link.onload = link.onerror = next; }));
      doc.head.append(link);
    }
    doc.querySelectorAll('style').forEach(el => el.remove());
    for (const text of [css, Parkus.inks.forPrint(set.black), lengths(SHEET, w, h), `@page { size: ${px(w)} ${px(h)}; margin: 0; } .proof { width: ${px(w)}; height: ${px(h - .5)}; }`]) doc.head.append(Object.assign(doc.createElement('style'), {textContent: text}));
    doc.documentElement.lang = root.lang;
    doc.documentElement.style.fontSize = subject ? '' : px(set.type * 96 / 72 / 1.125);   // the text of the site is 1.125 of its root
    doc.body.className = document.body.className + (set.black ? ' is-black' : '');
    if (document.body.dataset.cat) doc.body.dataset.cat = document.body.dataset.cat;
    doc.title = subject ? `${nameOf(subject)}, Parkus` : document.title;
    const name = subject ? nameOf(subject) : tidy(main.querySelector('h1')?.textContent ?? document.title);
    // The sheet: the cut, the room inside it, and the imprint at its foot.
    const cut = set.marks ? 10 * MM : 0, trim = {x: cut, y: cut, w: w - 2 * cut, h: h - 2 * cut}, side = trim.w * (subject ? .06 : .1), top = trim.h * .07, foot = Math.max(trim.h * .085, 17 * MM), W = trim.w - 2 * side, H = trim.h - top - foot, G = 40;
    const finish = (sheet, number) => {
      if (set.marks) sheet.insertAdjacentHTML('beforeend', marks(w, h, trim, set.black));
      const room = trim.w - 16 * MM;
      for (const words of number === undefined ? [IMPRINT] : [IMPRINT, [number]]) {
        const el = inscription(doc, room, words, trim.y + trim.h - 7 * MM);
        el.style.left = px((w - room) / 2);
        sheet.append(el);
      }
      return sheet;
    };
    const blank = () => { const sheet = doc.createElement('section'); sheet.className = 'proof'; return sheet; };
    if (subject) {
      const sheet = blank(), box = doc.createElement('div'), {node, self} = piece(subject, doc);
      box.className = 'piece';
      box.append(node);
      sheet.append(box);
      doc.body.replaceChildren(shared(doc, box), sheet);
      if (!/overprint|front__plate/.test(self.getAttribute('class'))) self.style.width = '640px';
      await settled(doc);
      if (run !== turn) return;
      const own = self.getBoundingClientRect(), most = Math.floor(Math.min(W, H * own.width / own.height) / MM);
      slide.min = Math.min(30, most); slide.max = most; slide.step = 1;
      const mm = Math.min(width ?? most, most), scale = mm * MM / own.width;
      slide.value = mm;
      value.textContent = mm + ' mm';
      box.style.cssText = `left:${px((w - own.width * scale) / 2 / scale)};top:${px((trim.y + top + (H - own.height * scale) / 2) / scale)};width:${px(own.width)};zoom:${scale}`;
      finish(sheet);
      size = {w, h, n: 1};
    } else {
      const galley = doc.createElement('div'), sheets = [];
      galley.className = 'proof__galley';
      galley.style.cssText = `width:${px(W)};height:${px(H)};--page:${px(H)};column-width:${px(W)};column-gap:${G}px`;
      galley.append(doc.importNode(still(main.cloneNode(true), main), true));
      const add = (i, flow) => {
        const sheet = blank(), window = doc.createElement('div');
        window.className = 'proof__window';
        window.style.cssText = `left:${px(trim.x + side)};top:${px(trim.y + top)};width:${px(W)};height:${px(H)}`;
        window.append(flow);
        sheet.append(window);
        finish(sheet, '0');
        sheets.push(sheet);
        return sheet;
      };
      doc.body.replaceChildren(shared(doc, galley), add(0, galley));
      await settled(doc);
      if (run !== turn) return;
      main.dispatchEvent(new CustomEvent('press', {detail: galley}));   // a page can set a drawing again for the paper (js/value.js)
      divide(galley, W + G);
      const n = Math.max(1, Math.round((galley.scrollWidth + G) / (W + G))), part = parts(galley, W + G);
      size = {w, h, n};
      sheets[0].querySelector('.proof__window').replaceChildren(part(0));
      const number = () => sheets.forEach((sheet, i) => { sheet.querySelector('.imprint__number span').textContent = n > 1 ? `${i + 1} / ${n}` : ''; });
      for (let i = 1; i < n; i++) {
        if (i % 6 === 3) { number(); fit(); await pause(); }
        if (run !== turn) return;
        doc.body.append(add(i, part(i)));
      }
      number();
      slide.min = 8; slide.max = 14; slide.step = .5; slide.value = set.type;
      value.textContent = set.type + ' pt';
    }
    slideName.textContent = subject ? T.width : T.type;
    count.textContent = T.sheets(size.n);
    fit();
  }
  let later = 0;
  slide.addEventListener('input', () => {
    if (subject) width = +slide.value; else { set.type = +slide.value; store(); }
    value.textContent = slide.value + (subject ? ' mm' : ' pt');
    clearTimeout(later);
    later = setTimeout(build, subject ? 30 : 160);
  });
  what.addEventListener('change', () => { subject = choices[what.selectedIndex - 1]?.el ?? null; width = null; build(); });

  async function go() {
    await done;
    await settled(frame.contentDocument);
    frame.contentWindow.focus();
    frame.contentWindow.print();
  }
  let from = null, ready = null;
  function open(el = null) {
    if (dialog.open) return;
    Parkus.close();
    if (!ready) { ready = new Promise(next => frame.addEventListener('load', next, {once: true})); document.body.append(dialog); }
    choices = pictures();
    if (el && !choices.some(p => p.el === el)) el = null;
    what.replaceChildren(make('option', {textContent: T.page}), ...choices.map(p => make('option', {textContent: p.name})));
    what.selectedIndex = el ? choices.findIndex(p => p.el === el) + 1 : 0;
    what.hidden = !choices.length;
    subject = el;
    width = null;
    near = false;
    from = document.activeElement;
    history.pushState({press: true}, '');   // Back leads out of the press too
    root.classList.add('is-pressing');
    dialog.showModal();
    desk.querySelector('.press__go').focus({preventScroll: true});
    ready.then(build);
  }
  dialog.addEventListener('close', () => {
    turn++;
    root.classList.remove('is-pressing');
    if (history.state?.press) history.back();
    from?.focus?.({preventScroll: true});
  });
  addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
  // Ctrl+P opens the press, and in the press it prints. The menu of the browser still prints in its own way.
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'p' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
    e.preventDefault();
    dialog.open ? go() : open();
  });
  key.hidden = false;
  key.addEventListener('click', () => open());
  Parkus.press = {open, divide};
})();
