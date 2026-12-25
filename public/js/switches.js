// The design of the two buttons that every page has: the language in the header, and light or dark on the ruler. The first design is
// the one in the HTML. The other five are parts from the ruler of an electronics bench, drawn as they are printed there: ink for
// plastic, fine lines for metal, beige for bare gold. The visitor picks one behind More on the ruler, and the browser keeps it.
(() => {
  const KO = document.documentElement.lang === 'ko';
  const NAMES = KO ? ['원래 버튼', '슬라이드 스위치', 'DIP 스위치', '누름 버튼', '터치 패드', '납땜 점퍼'] : ['Original', 'Slide switch', 'DIP switch', 'Push button', 'Touch pads', 'Solder jumper'];
  let serial = 0;

  // Everything is drawn on 84 × 36.
  const kit = (() => {
    const at = (u, v) => [u, v];
    const rect = (u, v, du, dv, more = '') => { const [x, y] = at(u, v), [w, h] = at(du, dv); return `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${more}/>`; };
    const line = (...p) => `<path d="${p.map(([u, v], i) => (i ? 'L' : 'M') + at(u, v).join(' ')).join('')}"/>`;
    const disc = (u, v, r, more = '') => { const [x, y] = at(u, v); return `<circle cx="${x}" cy="${y}" r="${r}" ${more}/>`; };
    const word = (u, v, text, cls = '') => { const [x, y] = at(u, v), ko = text === '한'; return `<text x="${x}" y="${y + (ko ? -.4 : .6)}" class="${ko ? 'part__ko ' : ''}${cls}">${text}</text>`; };
    const moon = (u, v, r) => { const [x, y] = at(u, v); return `<g class="part__moon"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x} ${y - r}A${r} ${r} 0 0 0 ${x} ${y + r}Z"/></g>`; };
    const move = (cls, du, dv, inner) => { const [x, y] = at(du, dv); return `<g class="${cls}" style="--to:${x}px ${y}px">${inner}</g>`; };
    return {rect, line, disc, word, moon, move};
  })();
  const LANG = [
    // 1: a slide switch in its metal can, seen from above. The knob has ribs for the thumb.
    ({rect, line, word, move}, metal) => rect(1, 6, 4, 6, 'class="solid"') + rect(1, 24, 4, 6, 'class="solid"') + rect(79, 6, 4, 6, 'class="solid"') + rect(79, 24, 4, 6, 'class="solid"')
      + rect(4, 3, 76, 30, `fill="${metal}"`) + rect(9, 8, 66, 20, 'class="solid"') + word(25, 18, 'EN', 'on-ink') + word(59, 18, '한', 'on-ink')
      + move('part__move', 33, 0, rect(9, 8, 33, 20, 'class="face"') + [12, 14.5, 36.5, 39].map(u => line([u, 11], [u, 25])).join('') + `<g class="part__is-en">${word(25.5, 18, 'EN')}</g><g class="part__is-ko">${word(25.5, 18, '한')}</g>`),
    // 2: a DIP switch. One lever for each language, and never both down.
    ({rect, word, move}) => [31, 69].map(u => rect(u - 2.5, 0, 5, 36, 'class="gold"')).join('') + rect(2, 3, 80, 30, 'class="solid"')
      + [[13, 31, 'EN', 0], [51, 69, '한', 1]].map(([t, u, text, ko]) => word(t, 18, text, 'on-ink') + rect(u - 7, 6, 14, 24, 'class="well"') + move('part__move', 0, ko ? -11 : 11, rect(u - 6.5, ko ? 17.5 : 6.5, 13, 12, 'class="face"'))).join(''),
    // 3: a push button with four legs. A light shows the language.
    ({rect, line, disc, word}, metal) => [[1, 7], [1, 23], [31, 7], [31, 23]].map(([u, v]) => rect(u, v, 5, 6, 'class="gold"')).join('') + rect(4, 4, 28, 28, `fill="${metal}"`) + [[7.5, 7.5], [28.5, 7.5], [7.5, 28.5], [28.5, 28.5]].map(([u, v]) => disc(u, v, 1.3, 'class="solid"')).join('')
      + `<g class="part__press">${disc(18, 18, 9.5, 'class="solid"')}${disc(18, 18, 6.5, 'class="rim"')}</g>`
      + [[10, 'EN', 'en'], [26, '한', 'ko']].map(([v, text, is]) => `<g class="part__lamp part__lamp--${is}">${rect(43, v - 3.5, 3, 7, 'class="gold"')}${rect(53, v - 3.5, 3, 7, 'class="gold"')}${rect(46, v - 3.5, 7, 7, 'class="glass"')}</g>` + word(70, v, text)).join(''),
    // 4: two touch pads of bare gold, each with its comb of two traces. The one in use is covered with ink.
    ({rect, line, word}) => [[2, 'EN', 'en'], [44, '한', 'ko']].map(([u, text, is]) => `<g class="part__pad part__pad--${is}">${rect(u, 3, 38, 30, 'class="gold" rx="3"')}`
      + [[7, 0, 32], [12.5, 30, 38], [12.5, 0, 8], [23.5, 0, 8], [23.5, 30, 38], [29, 6, 38]].map(([v, a, b]) => line([u + a, v], [u + b, v])).join('') + word(u + 19, 18, text) + '</g>').join(''),
    // 5: a solder jumper. Three bare pads, and one drop of solder that joins the middle one to a language.
    ({rect, line, disc, word, move}, metal) => {
      const half = (u, way) => { const p = (a, b) => a + ' ' + b; return `<path class="gold" d="M${p(u, 5)}L${p(u + way * 14, 5)}A13 13 0 0 ${way > 0 ? 1 : 0} ${p(u + way * 14, 31)}L${p(u, 31)}Z"/>`; };
      return half(29.5, -1) + half(54.5, 1) + rect(34, 5, 16, 26, 'class="gold"') + word(14, 18, 'EN') + word(70, 18, '한')
        + move('part__move', 20.5, 0, disc(31.75, 18, 8.5, 'class="solid"') + `<path class="shine" d="M27.500 15a5.500 5.500 0 0 1 4-2.800"/>`);
    }
  ];
  // Light or dark, on 30 × 36, as a part from the same reel.
  const THEME = [
    ({rect, moon, move}, metal) => rect(3, 3, 24, 30, `fill="${metal}"`) + rect(7, 7, 16, 22, 'class="solid"') + move('part__move', 0, 0, `<g class="part__slide">${rect(7, 7, 16, 14, 'class="face"')}${moon(15, 14, 4)}</g>`),
    ({rect, moon}) => [15].map(u => rect(u - 2.5, 0, 5, 36, 'class="gold"')).join('') + rect(3, 3, 24, 30, 'class="solid"') + rect(8.5, 6.5, 13, 14, 'class="well"') + `<g class="part__slide">${rect(9, 7, 12, 7, 'class="face"')}</g>` + `<g class="on-ink">${moon(15, 26.7, 3.6)}</g>`,
    ({rect, disc, moon}, metal) => [[-1, 7], [-1, 23], [26, 7], [26, 23]].map(([u, v]) => rect(u, v, 5, 6, 'class="gold"')).join('') + rect(2, 5, 26, 26, `fill="${metal}"`) + `<g class="part__press">${disc(15, 18, 9.5, 'class="face"')}${moon(15, 18, 5.5)}</g>`,
    ({rect, line, moon}) => `<g class="part__pad part__pad--ko">${rect(2, 3, 26, 30, 'class="gold" rx="3"')}${[7, 29].map((v, i) => line(...(i ? [[8, v], [28, v]] : [[2, v], [22, v]]))).join('')}${moon(15, 18, 6)}</g>`,
    () => '<path class="gold" d="M13.500 6A12 12 0 0 0 13.500 30Z"/><path class="gold" d="M16.500 6A12 12 0 0 1 16.500 30Z"/><path class="part__night" d="M13.500 6A12 12 0 0 0 13.500 30Z"/><circle class="part__drop" cx="15" cy="18" r="6"/>'
  ];
  const language = document.querySelector('.site-header .langswitch'), theme = document.querySelector('.ruler .theme-toggle'), designs = document.querySelector('.ruler__designs');
  if (!language || !theme || !designs) return;
  const ORIGINAL = [language.innerHTML, theme.innerHTML];
  function draw(el, n, isTheme) {
    el.classList.toggle('part', n > 0);
    if (!n) { el.innerHTML = ORIGINAL[Number(isTheme)]; return; }
    const id = 'metal' + ++serial;
    el.innerHTML = `<svg viewBox="0 0 ${isTheme ? 30 : 84} 36" aria-hidden="true" focusable="false"><defs><pattern id="${id}" width="3" height="3" patternUnits="userSpaceOnUse"><rect class="metal" width="3" height="3"/><path d="M0 .5H3"/></pattern></defs>`
      + (isTheme ? THEME : LANG)[n - 1](kit, `url(#${id})`) + '</svg>';
  }
  const choices = NAMES.map((name, n) => {
    const choice = document.createElement('button'), samples = [document.createElement('span'), document.createElement('span')];
    choice.type = 'button';
    choice.className = 'ruler__design';
    choice.setAttribute('aria-label', name);
    samples.forEach((sample, i) => {
      sample.className = i ? 'theme-toggle' : 'langswitch';
      sample.setAttribute('aria-hidden', 'true');
      draw(sample, n, i === 1);
      choice.append(sample);
    });
    choice.addEventListener('click', () => {
      pick(n);
      try { localStorage.setItem('parkus-buttons', n); } catch {}
    });
    designs.append(choice);
    return choice;
  });
  function pick(n) {
    draw(language, n, false);
    draw(theme, n, true);
    choices.forEach((choice, i) => choice.setAttribute('aria-pressed', String(i === n)));
  }
  let n = 0;
  try { n = Number(localStorage.getItem('parkus-buttons')) || 0; } catch {}
  pick(NAMES[n] ? n : 0);
})();
