// The inks of the site, on every page. All its colours come from css/palette.css, so a mixed ink is written once, as new values for
// the palette, and every page takes it. The browser keeps the mix, the visitor's own presets and the match with the screen;
// src/partials/head.html puts them on a page before it is drawn.
//   Parkus.leaf(button, title, fill, stay)   a slip of paper beside the button that opened it
//   Parkus.inks.open(button, names)          presets, and the mixing of an ink
//   Parkus.inks.match(button)                match the inks to this screen
//   Parkus.inks.forPrint(black)              the same inks on white paper, for js/press.js
window.Parkus = {};
(() => {
  const root = document.documentElement, KO = root.lang === 'ko';
  const T = KO ? {
    inks: '잉크', close: '닫기', match: '화면 색 맞추기', how: '눈을 가늘게 뜨고, 가운데 원이 물결 속으로 사라질 때까지 옮기세요.', reset: '처음으로', keep: '이 색 저장', drop: '지우기', pick: '화면에서 집기', waves: '물결',
    paper: '종이', key: '글자', projects: 'Projects', essays: 'Essays', misc: 'Miscellany', presets: '프리셋', which: '섞을 잉크', model: '섞는 방법',
    channel: {R: '빨강', G: '초록', B: '파랑', C: '시안', M: '마젠타', Y: '노랑', H: '색상', S: '채도', L: '밝기'},
  } : {
    inks: 'Inks', close: 'Close', match: 'Match this screen', how: 'Squint, and slide until the disc is lost in the waves.', reset: 'Reset', keep: 'Keep this mix', drop: 'Delete', pick: 'Pick from the screen', waves: 'Waves',
    paper: 'Paper', key: 'Text', projects: 'Projects', essays: 'Essays', misc: 'Miscellany', presets: 'Presets', which: 'Ink to mix', model: 'Way of mixing',
    channel: {R: 'Red', G: 'Green', B: 'Blue', C: 'Cyan', M: 'Magenta', Y: 'Yellow', H: 'Hue', S: 'Saturation', L: 'Lightness'},
  };
  // A preset gives the ink of each company, and paper and text for each theme. RGB is light and needs a black ground, CMY is ink and
  // needs white paper, so these two bring their own `theme`. The next preset gives the visitor's theme back (mix.back).
  const PRESETS = [
    {id: 'house', name: ['House', '원래 색'], mix: {}},
    {id: 'rgb', name: ['RGB', 'RGB'], theme: 'dark', mix: {projects: '#ff0000', essays: '#00ff00', misc: '#0000ff', light: {paper: '#ffffff', key: '#000000'}, dark: {paper: '#000000', key: '#ffffff'}}},
    {id: 'cmy', name: ['CMY', 'CMY'], theme: 'light', mix: {projects: '#00aeef', essays: '#ec008c', misc: '#fff200', light: {paper: '#ffffff', key: '#000000'}, dark: {paper: '#000000', key: '#ffffff'}}},
    {id: 'one', name: ['One ink', '먹 1도'], mix: {light: {paper: '#ffffff', key: '#111111', projects: '#111111', essays: '#6a6a6a', misc: '#cfcfcf'}, dark: {paper: '#111111', key: '#ffffff', projects: '#ffffff', essays: '#a6a6a6', misc: '#4c4c4c'}}},
    // Kandinsky's answer at the Bauhaus: the triangle is yellow, the circle blue and the square red.
    {id: 'bauhaus', name: ['Bauhaus', '바우하우스'], mix: {projects: '#f5c400', essays: '#1f4e9e', misc: '#d8281e', light: {paper: '#f6f1e4', key: '#1a1a1a'}, dark: {paper: '#1a1a1a', key: '#f6f1e4'}}},
    // A book written by hand: red for the headings, lapis, gold leaf, iron gall ink on vellum.
    {id: 'manuscript', name: ['Codex', '필사본'], mix: {projects: '#a8261e', essays: '#26459b', misc: '#d2a63c', light: {paper: '#f4ead3', key: '#2a1e16'}, dark: {paper: '#221912', key: '#f0e4cb'}}},
    {id: 'blueprint', name: ['Blueprint', '청사진'], mix: {projects: '#ffffff', essays: '#bcd4ee', misc: '#ffd34e', light: {paper: '#1d4c8a', key: '#f4f8fc'}, dark: {paper: '#0b2140', key: '#e3ecf6'}}},
    // The green, the blue ribbon and the copper of a hundred-dollar bill.
    {id: 'banknote', name: ['Banknote', '지폐'], mix: {projects: '#3f7d58', essays: '#2f5f9e', misc: '#c27a45', light: {paper: '#eeeede', key: '#1f2b25'}, dark: {paper: '#18211c', key: '#e6ead8'}}},
  ];
  const HOUSE = 2.2, COMPANIES = ['projects', 'essays', 'misc'], NAMES = ['paper', 'key', ...COMPANIES], MOST = 4;

  // ----- colours
  const read = (key, or) => { try { return JSON.parse(localStorage.getItem(key)) ?? or; } catch { return or; } };
  const keep = (key, value) => { try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch {} };
  const copy = value => JSON.parse(JSON.stringify(value));
  const parse = text => /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(text ?? '') ? (t => t.length === 3 ? [...t].map(x => x + x) : t.match(/../g))(text.replace('#', '')).map(x => parseInt(x, 16)) : null;
  const hex = rgb => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const light = rgb => rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  const contrast = (a, b) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  const WHITE = [255, 255, 255], BLACK = [0, 0, 0];
  // The same hue, darker or lighter until it can be read on the paper.
  function readable(rgb, paper, least = 4.5) {
    const to = light(paper) > .18 ? BLACK : WHITE;
    for (let t = 0; t < 1; t += .03) { const made = blend(rgb, to, t); if (contrast(made, paper) >= least) return made; }
    return to;
  }

  const palette = [...document.styleSheets].find(sheet => sheet.href?.includes('/css/palette.css')), version = palette ? new URL(palette.href).search : '';
  const tokens = {light: {}, dark: {}};
  for (const rule of palette?.cssRules ?? []) {
    const theme = {':root': 'light', ':root[data-theme="dark"]': 'dark'}[rule.selectorText];
    if (theme) for (const name of rule.style) if (name.startsWith('--')) tokens[theme][name] = rule.style.getPropertyValue(name).trim();
  }
  const TOKEN = {paper: '--bg', key: '--ink', projects: '--projects-fill', essays: '--essays-fill', misc: '--misc-fill'};
  const theme = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
  function house(name, of) {   // the value the palette gives, through its own references
    let value = 'var(' + TOKEN[name] + ')';
    for (let ref; (ref = value.match(/^var\((--[\w-]+)\)$/)); ) value = tokens[of][ref[1]] ?? tokens.light[ref[1]];
    return parse(value);
  }
  let screen = read('parkus-screen', [HOUSE, HOUSE, HOUSE]), mix = read('parkus-mix', {}), own = read('parkus-presets', []);
  const mixed = (name, of, from) => from[of]?.[name] ?? from[name];
  const get = (name, of = theme(), from = mix) => parse(mixed(name, of, from)) ?? house(name, of);

  // What follows from the paper, the text and the three inks: greys between paper and text, and for each company the fill, the mark,
  // the ink for words and the ink of the words on its fill.
  function plates(of, from) {
    const paper = get('paper', of, from), key = get('key', of, from), ground = mixed('paper', of, from) || mixed('key', of, from), out = {};
    if (ground) {
      Object.assign(out, {bg: paper, ink: key, paper: blend(paper, key, .06), shade: blend(paper, key, .09), muted: blend(key, paper, .2), faint: blend(key, paper, .3), rule: blend(key, paper, .8), 'rule-strong': blend(key, paper, .55)});
      if (of === 'light') out['hq-black'] = key;
    }
    for (const name of COMPANIES) if (ground || mixed(name, of, from)) {
      const pure = get(name, of, from), text = readable(pure, paper), vivid = Math.max(...pure) - Math.min(...pure) > 110;
      out[name + '-fill'] = pure;
      out[name + '-mark'] = vivid || contrast(pure, paper) > 1.6 ? pure : text;
      out['on-' + name] = contrast(pure, WHITE) >= 4.5 || contrast(pure, WHITE) > contrast(pure, BLACK) ? WHITE : BLACK;
      out[name === 'misc' ? 'misc-ink' : 'emblem-' + name] = text;
      if (name !== 'misc') { out[name + '-on-white'] = readable(pure, WHITE); out[name === 'projects' ? 'accent' : 'blue'] = text; }
    }
    return out;
  }
  // A screen lights a value v as v to the power of its gamma. The palette is written for 2.2, so on another screen each value moves.
  const seen = rgb => hex(rgb.map((v, i) => 255 * (v / 255) ** (HOUSE / screen[i])));
  const declare = values => Object.entries(values).map(([name, value]) => `--${name}:${value}`).join(';');
  const isMatched = () => screen.some(g => g !== HOUSE), isMixed = () => Object.keys(mix).length > 0;
  function sheet() {
    const rules = ['light', 'dark'].map(of => {
      const values = {};
      if (isMatched()) for (const [name, value] of Object.entries(tokens[of])) if (parse(value)) values[name.slice(2)] = seen(parse(value));
      const made = plates(of, mix);
      for (const [name, rgb] of Object.entries(made)) values[name] = seen(rgb);
      if (made.bg) values.overprint = light(made.bg) < .18 ? 'screen' : 'multiply';
      if (of === 'light' && mix.waves !== undefined) values.waves = mix.waves / 100;
      return (of === 'dark' ? ':root[data-theme="dark"]' : ':root') + '{' + declare(values) + '}';
    });
    return '@media screen{' + rules.join('') + '}';
  }
  function ink() {
    const css = isMatched() || isMixed() ? sheet() : '';
    let style = document.getElementById('inks');
    if (!style) { style = document.createElement('style'); style.id = 'inks'; document.head.append(style); }
    style.textContent = css;
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.content = getComputedStyle(root).getPropertyValue('--bg').trim();
    keep('parkus-screen', isMatched() ? JSON.stringify(screen) : null);
    keep('parkus-mix', isMixed() ? JSON.stringify(mix) : null);
    keep('parkus-inks', css ? version + css : null);
  }
  function forPrint(black) {
    const key = readable(get('key', 'light'), WHITE, 7), of = Object.fromEntries(COMPANIES.map((name, i) => [name, hex(black ? blend(key, WHITE, [0, .35, .7][i]) : get(name, 'light'))]));
    const {paper, shade, ...values} = plates('light', {...of, light: {paper: '#ffffff', key: hex(key)}});
    return ':root{' + declare(Object.fromEntries(Object.entries(values).map(([name, rgb]) => [name, hex(rgb)]))) + ';--overprint:multiply}';
  }

  // ----- a slip of paper. It is white in every mix, so its words can always be read, and it can be moved by its head.
  const make = (tag, props = {}, ...children) => {
    const el = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) name in el && !name.startsWith('aria-') ? el[name] = value : el.setAttribute(name, value);
    el.append(...children);
    return el;
  };
  let slip = null;
  function close(focus) {
    if (!slip) return;
    slip.el.remove();
    slip.from.setAttribute('aria-expanded', 'false');
    if (focus) slip.from.focus();
    slip = null;
  }
  function leaf(from, title, fill, stay = false) {
    const again = slip?.from === from;
    close();
    if (again) return;
    const head = make('div', {className: 'leaf__head'}, make('h2', {textContent: title}), make('button', {type: 'button', className: 'leaf__close', textContent: '×', 'aria-label': T.close, onclick: () => close(true)}));
    const el = make('div', {className: 'leaf', role: 'dialog', 'aria-label': title}, head);
    slip = {el, from, stay, refresh: null};
    from.setAttribute('aria-expanded', 'true');
    document.body.append(el);
    slip.refresh = fill(el);
    const at = from.getBoundingClientRect(), wide = el.offsetWidth, least = (document.querySelector('.top')?.getBoundingClientRect().bottom ?? 0) + 8;
    const put = (x, y) => { el.style.left = Math.round(Math.max(4, Math.min(innerWidth - wide - 4, x))) + 'px'; el.style.top = Math.round(Math.max(4, Math.min(innerHeight - Math.min(el.offsetHeight, 80), y))) + 'px'; };
    put(at.left < innerWidth / 2 ? at.right + 10 : at.left - wide - 8, Math.max(Math.min(least, innerHeight - el.offsetHeight - 4), Math.min(innerHeight - el.offsetHeight - 8, at.top + at.height / 2 - el.offsetHeight / 2)));
    head.addEventListener('pointerdown', e => {
      if (e.target.closest('button')) return;
      const box = el.getBoundingClientRect(), dx = e.clientX - box.left, dy = e.clientY - box.top, move = e => put(e.clientX - dx, e.clientY - dy);
      head.setPointerCapture(e.pointerId);
      head.addEventListener('pointermove', move);
      head.addEventListener('lostpointercapture', () => head.removeEventListener('pointermove', move), {once: true});
    });
    el.querySelector('.leaf__first, input')?.focus({preventScroll: true});
  }
  addEventListener('keydown', e => { if (e.key === 'Escape' && slip) close(true); });
  addEventListener('pointerdown', e => { if (slip && !slip.stay && !slip.el.contains(e.target) && !e.target.closest?.('[aria-expanded="true"]')) close(); });
  let ours = false;   // a preset has changed the theme, and not the visitor
  new MutationObserver(([change]) => {
    if (change.oldValue === null) return;   // js/catalog.js sets the theme as the page opens
    if (!ours && mix.back) { delete mix.back; ink(); }
    ours = false;
    if (slip?.stay) slip.refresh?.(); else close();
  }).observe(root, {attributeFilter: ['data-theme'], attributeOldValue: true});
  let wide = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== wide) { wide = innerWidth; close(); } });   // a phone changes only the height while it scrolls

  // ----- the match. Half of a field is the pure colour and half is black, in waves, so the eye takes from it half of the light. The
  // disc is one even value. When the two look the same, that value gives half of the light on this screen, and its gamma is known.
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
  function match(from) {
    leaf(from, T.match, el => {
      const rows = [...'RGB'].map((channel, i) => {
        const canvas = make('canvas'), slide = make('input', {type: 'range', min: 1.4, max: 3, step: .02, value: screen[i], 'aria-label': T.channel[channel]}), out = make('output');
        const show = () => { field(canvas, i, screen[i]); out.textContent = screen[i].toFixed(2); };
        slide.addEventListener('input', () => { screen[i] = +slide.value; show(); ink(); });
        show();
        return {show, slide, label: make('label', {}, canvas, slide, out)};
      });
      el.append(make('p', {textContent: T.how}), make('div', {className: 'leaf__fields'}, ...rows.map(row => row.label)),
        make('button', {type: 'button', className: 'leaf__button', textContent: T.reset, onclick: () => { screen = [HOUSE, HOUSE, HOUSE]; ink(); for (const row of rows) { row.slide.value = HOUSE; row.show(); } }}));
    });
  }

  // ----- the mixing
  const MODELS = {
    RGB: {most: [255, 255, 255], from: rgb => rgb, to: v => v},
    CMY: {most: [100, 100, 100], from: rgb => rgb.map(v => 100 - v / 2.55), to: v => v.map(x => 255 - x * 2.55)},
    HSL: {
      most: [360, 100, 100],
      from([r, g, b]) {
        [r, g, b] = [r / 255, g / 255, b / 255];
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
        const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return [h * 60, d ? 100 * d / (1 - Math.abs(2 * l - 1)) : 0, 100 * l];
      },
      to([h, s, l]) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; },
    },
  };
  let model = read('parkus-model', 'RGB');
  if (!MODELS[model]) model = 'RGB';
  // The three shapes of the companies in the inks of a preset, printed on each other as on the front page.
  function picture(from, of) {
    const [paper, key, ...inks] = NAMES.map(name => hex(get(name, of, from))), blendMode = light(parse(paper)) < .18 ? 'screen' : 'multiply';
    return `<svg viewBox="52 -6 224 246" style="background:${paper}" aria-hidden="true" focusable="false"><g style="isolation:isolate">` + ['<path d="M160 6L254 168H66Z"', '<circle cx="128" cy="152" r="62"', '<rect x="132" y="98" width="130" height="130"'].map((shape, i) => `${shape} fill="${inks[i]}" style="mix-blend-mode:${blendMode}"/>`).join('') + `</g><path d="M132 98H158.460A62 62 0 0 1 187.900 168H132Z" fill="${key}"/></svg>`;
  }
  const GLYPH = {paper: '<path d="M6 4h12v16H6z"/>', key: '<path d="M6 5h12M12 5v14"/>', projects: '<path d="M12 5l8 14H4z"/>', essays: '<circle cx="12" cy="12" r="7.500"/>', misc: '<path d="M5 5h14v14H5z"/>'};
  function open(from, names = ['projects']) {
    let chosen = names;
    leaf(from, T.inks, el => {
      const presets = make('div', {className: 'inks__presets', role: 'group', 'aria-label': T.presets}), picks = make('div', {className: 'inks__picks', role: 'group', 'aria-label': T.which}), models = make('div', {className: 'inks__models', role: 'group', 'aria-label': T.model}), editors = make('div');
      const waves = make('input', {type: 'range', min: 0, max: 60, step: 1, 'aria-label': T.waves}), out = make('output');
      let show = [];
      function take(preset) {
        const back = mix.back ?? theme(), next = preset.theme ?? back;
        mix = copy(preset.mix);
        if (preset.id !== 'house') mix.of = preset.id;
        if (next !== back) mix.back = back;
        ink();
        if (next !== theme()) { ours = true; document.querySelector('[data-theme-toggle]')?.click(); }
        draw();
      }
      function cell(preset, i) {
        const button = make('button', {type: 'button', 'aria-pressed': String((mix.of ?? (isMixed() ? '' : 'house')) === preset.id), onclick: () => take(preset)}, make('span', {textContent: preset.name[Number(KO)]}));
        button.insertAdjacentHTML('afterbegin', picture(preset.mix, preset.theme ?? mix.back ?? theme()));
        const box = make('div', {className: 'inks__preset'}, button);
        if (i >= PRESETS.length) box.append(make('button', {type: 'button', className: 'inks__drop', textContent: '×', 'aria-label': `${T.drop}: ${preset.name[0]}`, onclick: () => { own = own.filter(p => p.id !== preset.id); keep('parkus-presets', own.length ? JSON.stringify(own) : null); if (mix.of === preset.id) { delete mix.of; ink(); } draw(); }}));
        return box;
      }
      function mark() {   // everything but the sliders, which may be under the hand
        presets.replaceChildren(...[...PRESETS, ...own].map(cell));
        picks.replaceChildren(...NAMES.map(name => {
          const pure = get(name), button = make('button', {type: 'button', title: T[name], 'aria-label': T[name], 'aria-pressed': String(chosen.includes(name)), onclick: () => { chosen = [name]; draw(); }});
          button.style.cssText = `background:${hex(pure)};color:${contrast(pure, WHITE) > contrast(pure, BLACK) ? '#fff' : '#000'}`;
          button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${GLYPH[name]}</svg>`;
          return button;
        }));
        store.disabled = own.length >= MOST || Boolean(mix.of) || !isMixed();
      }
      function change(name, rgb) {
        const value = hex(rgb);
        if (COMPANIES.includes(name)) { mix[name] = value; delete mix.light?.[name]; delete mix.dark?.[name]; } else (mix[theme()] ??= {})[name] = value;
        delete mix.of;
        ink();
        mark();
      }
      function editor(name) {
        const {most, from: split, to: join} = MODELS[model], code = make('input', {type: 'text', className: 'inks__code', maxLength: 7, spellcheck: false, autocomplete: 'off', 'aria-label': `${T[name]}, hex`});
        let v = split(get(name));
        const rows = [...model].map((channel, i) => {
          const slide = make('input', {type: 'range', min: 0, max: most[i], step: 1, 'aria-label': `${T[name]}, ${T.channel[channel]}`}), number = make('output');
          slide.addEventListener('input', () => { v[i] = +slide.value; change(name, join(v)); paint(); });
          return {slide, number, label: make('label', {}, channel, slide, number)};
        });
        function paint() {   // each slider shows what it would give
          code.value = hex(join(v)).toUpperCase();
          rows.forEach(({slide, number}, i) => {
            slide.value = v[i];
            number.textContent = Math.round(v[i]);
            slide.style.setProperty('--track', `linear-gradient(90deg,${Array.from({length: 13}, (_, n) => hex(join(v.map((x, k) => k === i ? most[i] * n / 12 : x)))).join()})`);
          });
        }
        const put = rgb => { v = split(rgb); change(name, rgb); paint(); };
        code.addEventListener('input', () => { const rgb = parse(code.value); if (rgb && code.value.length > 5) { const at = code.selectionStart; put(rgb); code.setSelectionRange(at, at); } });
        code.addEventListener('change', () => { const rgb = parse(code.value); rgb ? put(rgb) : paint(); });
        const top = make('div', {className: 'inks__name'}, make('span', {textContent: T[name]}), code);
        if ('EyeDropper' in window) {
          const pick = make('button', {type: 'button', title: T.pick, 'aria-label': `${T[name]}: ${T.pick}`, onclick: async () => { try { put(parse((await new EyeDropper().open()).sRGBHex)); } catch {} }});
          pick.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 14l1-4 6-6 3 3-6 6zM8 3l5 5M10.500 4.500l2-2 1 1-2 2"/></svg>';
          top.append(pick);
        }
        paint();
        return make('fieldset', {className: 'inks__edit'}, make('legend', {className: 'inks__legend', textContent: T[name]}), top, ...rows.map(row => row.label));
      }
      function draw() {
        mark();
        models.replaceChildren(...Object.keys(MODELS).map(name => make('button', {type: 'button', textContent: name, 'aria-pressed': String(name === model), onclick: () => { model = name; keep('parkus-model', JSON.stringify(name)); draw(); }})));
        editors.replaceChildren(...chosen.map(editor));
        waves.value = out.textContent = mix.waves ?? 15;
      }
      const store = make('button', {type: 'button', className: 'leaf__button', textContent: T.keep, onclick: () => {
        const n = [1, 2, 3, 4].find(n => !own.some(p => p.id === 'own-' + n)), {of, back, ...rest} = mix, id = 'own-' + n;
        own.push({id, name: ['No. ' + n, n + '번'], theme: theme(), mix: copy(rest)});
        own.sort((a, b) => a.id.localeCompare(b.id));
        keep('parkus-presets', JSON.stringify(own));
        mix.of = id;
        ink();
        draw();
      }});
      waves.addEventListener('input', () => { mix.waves = +waves.value; delete mix.of; out.textContent = waves.value; ink(); mark(); });
      const wavesRow = make('label', {className: 'inks__waves'}, T.waves, waves, out);
      el.classList.add('inks');
      el.append(presets, picks, models, editors, wavesRow, store);
      draw();
      return draw;
    }, true);
  }

  Object.assign(Parkus, {leaf, make, close, inks: {open, match, forPrint}});
  try { sessionStorage.removeItem('parkus-mixes'); sessionStorage.removeItem('parkus-inks'); } catch {}
  if (isMatched() || isMixed()) ink();   // after a change of the palette the stored values are made again
  const button = document.querySelector('.ruler__inks');
  if (button) { button.hidden = false; button.addEventListener('click', () => open(button)); }
})();
