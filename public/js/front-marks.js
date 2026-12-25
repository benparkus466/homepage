// What stands on the margin of the front page, beside the step wedges of js/front-cards.js (css/front.css). Every piece of it works.
//   a target      in each wide gap: opens the slip that matches the inks to this screen
//   crop marks    beside an engraving: print it alone
//   a bar of inks beside the three shapes: a patch prints its shapes, and a click opens its ink for mixing
// All colours of the site come from css/palette.css, so a matched or mixed ink is written once, as new values for the palette. A match
// belongs to the screen and is kept (localStorage). A mixed ink lasts for the visit (sessionStorage). src/partials/head.html puts
// them on every page before it is drawn.
(() => {
  const front = document.querySelector('.front'), margin = document.querySelector('.front__margin'), shapes = document.querySelector('.overprint');
  if (!margin) return;
  const root = document.documentElement;
  const T = root.lang === 'ko' ? {
    match: '화면 색 맞추기', matchHow: '눈을 가늘게 뜨고, 가운데 원이 물결 속으로 사라질 때까지 옮기세요.', mix: '잉크 섞기', reset: '처음으로', close: '닫기', print: '인쇄',
    red: '빨강', green: '초록', blue: '파랑', key: 'HQ', projects: 'Projects', essays: 'Essays', misc: 'Miscellany', printed: '따로 인쇄하기',
  } : {
    match: 'Match this screen', matchHow: 'Squint, and slide until the disc is lost in the waves.', mix: 'Mix the ink', reset: 'Reset', close: 'Close', print: 'Print',
    red: 'Red', green: 'Green', blue: 'Blue', key: 'HQ', projects: 'Projects', essays: 'Essays', misc: 'Miscellany', printed: 'print it alone',
  };
  const RGB = [T.red, T.green, T.blue], PURE = ['#f00', '#0f0', '#00f'], HOUSE = 2.2;

  // ----- the inks
  const read = (store, key, or) => { try { return JSON.parse(store.getItem(key)) ?? or; } catch { return or; } };
  const palette = [...document.styleSheets].find(sheet => sheet.href?.includes('/css/palette.css')), version = palette ? new URL(palette.href).search : '';
  const hex = text => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text) ? (text.length === 4 ? [...text.slice(1)].map(x => x + x) : text.slice(1).match(/../g)).map(x => parseInt(x, 16)) : null;
  const tokens = {light: {}, dark: {}};
  for (const rule of palette?.cssRules ?? []) {
    const theme = {':root': 'light', ':root[data-theme="dark"]': 'dark'}[rule.selectorText];
    if (theme) for (const name of rule.style) if (name.startsWith('--')) tokens[theme][name] = rule.style.getPropertyValue(name).trim();
  }
  const theme = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
  const FILL = {key: '--ink', projects: '--projects-fill', essays: '--essays-fill', misc: '--misc-ink'};
  function house(ink, of) {   // the value the palette gives, through its own references
    let value = 'var(' + FILL[ink] + ')';
    for (let ref; (ref = value.match(/^var\((--[\w-]+)\)$/)); ) value = tokens[of][ref[1]] ?? tokens.light[ref[1]];
    return hex(value);
  }
  let screen = read(localStorage, 'parkus-screen', [HOUSE, HOUSE, HOUSE]);
  let mixes = read(sessionStorage, 'parkus-mixes', {light: {}, dark: {}});
  // A screen lights a value v as v to the power of its gamma. The palette is written for 2.2, so on another screen each value is moved.
  const seen = rgb => '#' + rgb.map((v, i) => Math.round(255 * (v / 255) ** (HOUSE / screen[i])).toString(16).padStart(2, '0')).join('');
  const light = (rgb, by) => rgb.map(v => Math.round(v + (255 - v) * by));
  function sheet(mixed) {
    const rules = ['light', 'dark'].map(of => {
      const values = {};
      for (const [name, value] of Object.entries(tokens[of])) if (hex(value)) values[name] = hex(value);
      for (const [ink, rgb] of Object.entries(mixed ? mixes[of] : {})) {
        values[FILL[ink]] = rgb;
        if (ink === 'projects' || ink === 'essays') values['--emblem-' + ink] = of === 'dark' ? light(rgb, .5) : rgb;
      }
      return (of === 'dark' ? ':root[data-theme="dark"]' : ':root') + '{' + Object.entries(values).map(([name, rgb]) => name + ':' + seen(rgb)).join(';') + '}';
    });
    return version + '@media screen{' + rules.join('') + '}';
  }
  function ink() {
    const matched = screen.some(g => g !== HOUSE), mixed = Object.values(mixes).some(m => Object.keys(m).length), keep = (store, key, value) => { try { value === null ? store.removeItem(key) : store.setItem(key, value); } catch {} };
    let style = document.getElementById('inks');
    if (!style) { style = document.createElement('style'); style.id = 'inks'; document.head.append(style); }
    style.textContent = matched || mixed ? sheet(true).slice(version.length) : '';
    keep(localStorage, 'parkus-screen', matched ? JSON.stringify(screen) : null);
    keep(localStorage, 'parkus-inks', matched ? sheet(false) : null);
    keep(sessionStorage, 'parkus-mixes', mixed ? JSON.stringify(mixes) : null);
    keep(sessionStorage, 'parkus-inks', mixed ? sheet(true) : null);
  }

  // ----- the slip
  const make = (tag, props = {}, ...children) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };
  let slip = null, from = null;
  function close(focus) {
    if (!slip) return;
    slip.remove();
    from.setAttribute('aria-expanded', 'false');
    if (focus) from.focus();
    slip = from = null;
  }
  function open(button, title, fill) {
    const again = from === button;
    close();
    if (again) return;
    from = button;
    button.setAttribute('aria-expanded', 'true');
    slip = make('div', {className: 'slip'}, make('div', {className: 'slip__head'}, make('h2', {textContent: title}), make('button', {type: 'button', className: 'slip__close', textContent: '×', ariaLabel: T.close, onclick: () => close(true)})));
    slip.setAttribute('role', 'dialog');
    slip.setAttribute('aria-label', title);
    margin.append(slip);
    fill(slip);
    const box = margin.getBoundingClientRect(), at = button.getBoundingClientRect(), high = slip.offsetHeight, wide = slip.offsetWidth;
    const least = (document.querySelector('.top')?.getBoundingClientRect().bottom ?? 0) + 8, y = Math.max(least, Math.min(innerHeight - high - 8, at.top + at.height / 2 - high / 2));
    slip.style.top = Math.round(y - box.top) + 'px';
    slip.style.left = Math.round(-wide - 6) + 'px';
    slip.querySelector('input').focus({preventScroll: true});
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && slip) close(true); });
  addEventListener('pointerdown', e => { if (slip && !slip.contains(e.target) && !e.target.closest?.('[aria-expanded="true"]')) close(); });
  new MutationObserver(() => close()).observe(root, {attributeFilter: ['data-theme']});

  // Half of a field is the pure colour and half is black, in waves, so the eye takes from it half of the light. The disc is one even
  // value. When the two look the same, that value gives half of the light on this screen, and its gamma is known.
  function field(canvas, channel, gamma) {
    const dpr = devicePixelRatio || 1, n = Math.round(74 * dpr), line = Math.max(2, Math.round(1.25 * dpr));
    canvas.width = canvas.height = n;
    canvas.style.width = canvas.style.height = n / dpr + 'px';
    const g = canvas.getContext('2d'), image = g.createImageData(n, n), half = Math.round(255 * .5 ** (1 / gamma));
    for (let x = 0; x < n; x++) {
      const shift = Math.round(1.14 * dpr * Math.sin(Math.PI * x / (4 * dpr)));
      for (let y = 0; y < n; y++) {
        const i = (y * n + x) * 4, disc = Math.hypot(x - n / 2 + .5, y - n / 2 + .5) < n * .27;
        image.data[i + channel] = disc ? half : (((y + shift) % (2 * line)) + 2 * line) % (2 * line) < line ? 255 : 0;
        image.data[i + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
  }
  function match(button) {
    open(button, T.match, slip => {
      const rows = RGB.map((name, i) => {
        const canvas = make('canvas'), slide = make('input', {type: 'range', min: 1.4, max: 3, step: .02, value: screen[i], ariaLabel: name}), out = make('output');
        const show = () => { field(canvas, i, screen[i]); out.textContent = screen[i].toFixed(2); };
        slide.addEventListener('input', () => { screen[i] = +slide.value; show(); ink(); });
        show();
        return {show, slide, i, label: make('label', {}, canvas, slide, out)};
      });
      slip.append(make('p', {textContent: T.matchHow}), make('div', {className: 'slip__fields'}, ...rows.map(row => row.label)),
        make('button', {type: 'button', className: 'slip__reset', textContent: T.reset, onclick: () => { screen = [HOUSE, HOUSE, HOUSE]; ink(); for (const row of rows) { row.slide.value = HOUSE; row.show(); } }}));
    });
  }
  function mix(button) {
    const inks = button.dataset.inks.split(' ');
    open(button, T.mix, slip => {
      const swatch = make('div', {className: 'slip__swatch'}), sets = [];
      swatch.append(...inks.map(patch));
      slip.append(swatch);
      for (const name of inks) {
        const set = make('fieldset', {className: 'slip__mix'}, make('legend', {textContent: T[name]})), value = () => mixes[theme()][name] ?? house(name, theme());
        const rows = RGB.map((channel, i) => {
          const slide = make('input', {type: 'range', min: 0, max: 255, value: value()[i], ariaLabel: channel}), out = make('output', {textContent: value()[i]});
          slide.addEventListener('input', () => { const rgb = [...value()]; rgb[i] = +slide.value; mixes[theme()][name] = rgb; out.textContent = slide.value; ink(); });
          sets.push(() => { slide.value = out.textContent = value()[i]; });
          return make('label', {}, 'RGB'[i], slide, out);
        });
        set.append(...rows);
        slip.append(set);
      }
      slip.append(make('button', {type: 'button', className: 'slip__reset', textContent: T.reset, onclick: () => { for (const name of inks) delete mixes[theme()][name]; ink(); sets.forEach(set => set()); }}));
    });
  }

  // ----- the engraving alone, for the printer
  function cut(plate, title) {
    const copy = plate.cloneNode(), box = make('div', {className: 'cut__piece'}, copy);
    copy.removeAttribute('data-part');
    for (const name of ['--press-x', '--press-y']) copy.style.setProperty(name, '50%');
    const w = 580, h = 580, a = 30;
    box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 ${w} ${h}"><path d="M0 ${a}h18M${a} 0v18M${w} ${a}h-18M${w - a} 0v18M0 ${h - a}h18M${a} ${h}v-18M${w} ${h - a}h-18M${w - a} ${h}v-18"/></svg>`);
    const page = make('div', {className: 'cut'}, box, make('p', {textContent: `${title}, Parkus, ${location.host}`}));
    document.body.append(page);
    root.classList.add('is-cutting');
    addEventListener('afterprint', () => { page.remove(); root.classList.remove('is-cutting'); }, {once: true});
    return page;
  }

  // ----- the pieces on the margin
  const patch = name => { const b = make('b'); b.dataset.inkOf = name; return b; };
  const pieces = [...front.querySelectorAll('.front__row, .front__plate, .overprint')], targets = [], cuts = new Map();
  for (const plate of front.querySelectorAll('.front__plate')) {
    const title = [...plate.closest('.front__feature').querySelectorAll('.front__feature-word')].at(-1).textContent.trim().replace(/\s+/g, ' '), button = make('button', {type: 'button', className: 'front__cut', ariaLabel: `${title}: ${T.printed}`}, make('span', {textContent: T.print}));
    button.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><path/></svg>');
    button.addEventListener('click', () => { cut(plate, title); print(); });
    cuts.set(plate, button);
    margin.append(button);
  }
  let bar = null;
  if (shapes) {
    bar = make('div', {className: 'front__inks'});
    for (const inks of ['key', 'projects', 'projects essays', 'essays', 'essays misc', 'misc', 'misc projects']) {
      const button = make('button', {type: 'button', ariaLabel: `${T.mix}: ${inks.split(' ').map(name => T[name]).join(', ')}`, ariaExpanded: 'false', onclick: () => mix(button)}, ...inks.split(' ').map(patch));
      button.dataset.inks = inks;
      bar.append(button);
    }
    margin.append(bar);
  }
  function target() {
    const button = make('button', {type: 'button', className: 'front__target', ariaLabel: T.match, title: T.match, ariaExpanded: 'false', onclick: () => match(button)});
    button.innerHTML = '<svg viewBox="-16 -16 32 32" aria-hidden="true">' + PURE.map(ink => `<g stroke="${ink}"><path d="M0-15V15M-15 0H15"/><circle r="9"/><circle r="4.5" fill="${ink}"/></g>`).join('') + '</svg>';
    margin.append(button);
    return button;
  }

  function draw() {
    const box = margin.getBoundingClientRect(), W = box.width, gaps = [];
    let end = 0, last = null;
    for (const piece of pieces) {
      const at = piece.getBoundingClientRect(), top = at.top - box.top, high = at.height;
      if (top - end > 40 && !(last?.matches('.front__row') && piece.matches('.front__row'))) gaps.push((end + top) / 2);
      const button = cuts.get(piece) ?? (piece === shapes ? bar : null);
      if (button) Object.assign(button.style, {top: top + 'px', height: high + 'px'});
      if (cuts.has(piece)) {
        const w = button.offsetWidth, side = (W - w) / 2, air = side ? 4 : 0, t = .5, b = Math.round(high) - .5;
        const across = side ? [t, b].map(y => `M${-side} ${y}h${side - air}M${w + air} ${y}h${side - air}`).join('') : '';
        button.querySelector('path').setAttribute('d', across + [.5, w - .5].map(x => `M${x} -13v9M${x} ${b + 4}v9`).join(''));
      }
      end = top + high;
      last = piece;
    }
    if (box.height - end > 40) gaps.push((end + box.height) / 2);
    while (targets.length < gaps.length) targets.push(target());
    targets.forEach((button, i) => { button.hidden = i >= gaps.length; button.style.top = Math.round(gaps[i] ?? 0) + 'px'; });
  }
  new ResizeObserver(draw).observe(front);
  addEventListener('load', draw);
  let wide = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; close(); } });   // a phone changes only the height while it scrolls
  if (screen.some(g => g !== HOUSE) || Object.values(mixes).some(m => Object.keys(m).length)) ink();   // after a change of the palette the stored values are made again
})();
