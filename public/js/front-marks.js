// What stands on the margin of the front page, beside the step wedges of js/front-cards.js (css/front.css). Every piece of it works.
//   a target      in each wide gap: opens the slip that matches the inks to this screen (js/inks.js)
//   crop marks    beside an engraving: take it to the press alone (js/press.js)
//   a bar of inks beside the three shapes: a patch prints its shapes, and a click opens its ink for mixing (js/inks.js)
(() => {
  const front = document.querySelector('.front'), margin = document.querySelector('.front__margin'), shapes = document.querySelector('.overprint');
  if (!margin) return;
  const {make, inks} = Parkus, KO = document.documentElement.lang === 'ko', PURE = ['#f00', '#0f0', '#00f'];
  const T = KO ? {match: '화면 색 맞추기', mix: '잉크 섞기', print: '인쇄', printed: '따로 인쇄하기'} : {match: 'Match this screen', mix: 'Mix the ink', print: 'Print', printed: 'print it alone'};
  const NAME = {key: KO ? '글자' : 'Text', projects: 'Projects', essays: 'Essays', misc: 'Miscellany'};

  // ----- the pieces on the margin
  const patch = name => { const b = make('b'); b.dataset.inkOf = name; return b; };
  const pieces = [...front.querySelectorAll('.front__row, .front__plate, .overprint')], targets = [], cuts = new Map();
  for (const plate of front.querySelectorAll('.front__plate')) {
    const title = [...plate.closest('.front__feature').querySelectorAll('.front__feature-word')].at(-1).textContent.trim().replace(/\s+/g, ' '), button = make('button', {type: 'button', className: 'front__cut', 'aria-label': `${title}: ${T.printed}`}, make('span', {textContent: T.print}));
    button.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true"><path/></svg>');
    button.addEventListener('click', () => Parkus.press.open(plate));
    cuts.set(plate, button);
    margin.append(button);
  }
  let bar = null;
  if (shapes) {
    bar = make('div', {className: 'front__inks'});
    for (const names of ['key', 'projects', 'projects essays', 'essays', 'essays misc', 'misc', 'misc projects']) {
      const button = make('button', {type: 'button', 'aria-label': `${T.mix}: ${names.split(' ').map(name => NAME[name]).join(', ')}`, 'aria-expanded': 'false', onclick: () => inks.open(button, names.split(' '))}, ...names.split(' ').map(patch));
      button.dataset.inks = names;
      bar.append(button);
    }
    margin.append(bar);
  }
  function target() {
    const button = make('button', {type: 'button', className: 'front__target', 'aria-label': T.match, title: T.match, 'aria-expanded': 'false', onclick: () => inks.match(button)});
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
})();
