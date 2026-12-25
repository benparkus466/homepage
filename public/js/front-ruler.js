// The ruler on the front page (css/front.css). It lies on top of everything, from the header to the footer, and the whole page is
// drawn on it at the scale printed at its foot. It has two sides, as a real one does: a DTP ruler in centimetres (96 px = 2.54 cm)
// and a pica ruler in picas and inches (6 picas = 72 points = 96 px). The marks are the contents, each at its place on the page.
(() => {
  const ruler = document.querySelector('.ruler');
  if (!ruler) return;
  const CM = 96 / 2.54, PICA = 16, body = ruler.querySelector('.ruler__body'), scale = ruler.querySelector('.ruler__scale');
  const cursor = ruler.querySelector('.ruler__cursor'), open = ruler.querySelector('.ruler__open'), turn = ruler.querySelector('.ruler__turn');
  const slim = matchMedia('(max-width: 72rem)'), still = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
  const marks = [...ruler.querySelectorAll('.ruler__mark')].map(link => {
    const target = document.getElementById(link.hash.slice(1));
    return {link, item: link.parentElement, id: target.id, target};
  });
  const top = el => el.getBoundingClientRect().top + scrollY;
  const header = () => document.querySelector('.top')?.offsetHeight ?? 0;
  let ratio = 1, zero = 0, side = 'dtp';
  try { if (localStorage.getItem('ruler') === 'pica') side = 'pica'; } catch {}

  // One row of ticks. A tick closer than 3 px to the next is left out; `sizes` goes from the finest division to the longest.
  function ticks(length, sizes, x, way) {
    let path = '';
    const drawn = sizes.filter(s => s.every * ratio >= 3);
    if (!drawn.length) return path;
    for (let n = 0; n * drawn[0].every <= length; n++) {
      const at = n * drawn[0].every, size = drawn.findLast(s => Math.abs(at / s.every - Math.round(at / s.every)) < 1e-6);
      path += `M${x} ${Math.round(zero + at * ratio) + .5}h${way * size.long}`;
    }
    return path;
  }
  function numbers(length, every, step, x, anchor, end, taken = []) {
    let text = '';
    for (let n = 1; n * every < length; n++) {
      const y = zero + n * every * ratio;
      if (y < end - 8 && !taken.some(at => y > at - 9 && y < at + 32)) text += `<text x="${x}" y="${Math.round(y) + .5}" text-anchor="${anchor}" dominant-baseline="central">${n * step}</text>`;
    }
    return text;
  }

  function draw() {
    const w = body.clientWidth, h = body.clientHeight, length = root.scrollHeight, full = !slim.matches || ruler.classList.contains('is-open');
    if (!w || !h) return;
    const foot = full ? 30 : 0;
    zero = 38;   // the round arrow stands above the zero
    ratio = (h - zero - foot) / length;
    const end = h - foot, pica = side === 'pica';
    let floor = 0;
    const places = marks.map(mark => {
      const at = Math.max(zero + top(mark.target) * ratio, floor);
      mark.item.style.setProperty('--at', at + 'px');
      floor = at + mark.item.offsetHeight;
      return at;
    });
    let lines, words = '';
    if (!full) {
      lines = pica ? ticks(length, [{every: PICA, long: 3}, {every: 6 * PICA, long: 6}, {every: 12 * PICA, long: 9}], w, -1)
        : ticks(length, [{every: CM / 2, long: 3}, {every: CM, long: 4}, {every: 5 * CM, long: 6}, {every: 10 * CM, long: 9}], w, -1);
    } else if (pica) {
      lines = ticks(length, [{every: PICA, long: 5}, {every: 3 * PICA, long: 8}, {every: 6 * PICA, long: 11}, {every: 12 * PICA, long: 16}], w, -1)
        + ticks(length, [{every: 24, long: 4}, {every: 48, long: 7}, {every: 96, long: 10}, {every: 192, long: 16}], 0, 1);
      words = numbers(length, 24 * PICA, 24, w - 20, 'end', end) + numbers(length, 384, 4, 20, 'start', end, places);
    } else {
      lines = ticks(length, [{every: CM / 2, long: 4}, {every: CM, long: 7}, {every: 5 * CM, long: 11}, {every: 10 * CM, long: 16}], w, -1);
      words = numbers(length, 10 * CM, 10, w - 20, 'end', end);
    }
    let gauge = '';
    if (full) {
      words += `<text x="${pica ? w / 2 : 7}" y="${h - 10}" text-anchor="${pica ? 'middle' : 'start'}">1:${(1 / ratio).toFixed(1)}</text>`;
      // The line gauge of a DTP ruler: the three weights the site draws with, in points and in their real thickness.
      const from = end - 66;
      if (!pica && from > floor + 10) for (const [i, px] of [1, 2, 3].entries()) {
        const y = from + 16 + i * 18;
        gauge += `<path d="M7 ${y + (px % 2 ? .5 : 0)}h46" stroke-width="${px}"/>`;
        words += `<text x="60" y="${y}" dominant-baseline="central">${px * .75}</text>`;
      }
      if (pica) gauge += '<circle cx="16" cy="19" r="6"/>';
    }
    scale.innerHTML = `<path d="${lines}"/>${gauge}${words}`;

    read();
  }
  function read() {
    const from = scrollY, to = scrollY + innerHeight, length = root.scrollHeight;
    cursor.style.setProperty('--from', zero + from * ratio + 'px');
    cursor.style.setProperty('--span', Math.max(0, to - from) * ratio + 'px');
    // The section under the upper part of the window: the first at the top of the page, the last once its end is in view.
    const line = from + header() + Math.min(from, (innerHeight - header()) * .4);
    let now = marks[0];
    for (const mark of marks) if (top(mark.target) <= line) now = mark;
    if (to >= length - 1) now = marks.at(-1);
    for (const mark of marks) {
      if (mark === now) mark.link.setAttribute('aria-current', 'true'); else mark.link.removeAttribute('aria-current');
    }
  }
  function lay(next) {
    side = next;
    ruler.dataset.side = side;
    turn.setAttribute('aria-label', side === 'pica' ? 'Pica ruler. Turn it over to centimetres' : 'DTP ruler in centimetres. Turn it over to picas');
    draw();
  }
  function toggle(on) {
    ruler.classList.toggle('is-open', on);
    open.setAttribute('aria-expanded', String(on));
    draw();
  }
  const go = (y, instant) => scrollTo({top: y, behavior: instant || still.matches ? 'instant' : 'smooth'});

  ruler.addEventListener('click', e => {
    if (e.target.closest('.ruler__open')) { toggle(true); return; }
    if (e.target.closest('.ruler__turn')) {
      lay(side === 'pica' ? 'dtp' : 'pica');
      try { localStorage.setItem('ruler', side); } catch {}
      return;
    }
    const mark = marks.find(m => m.link === e.target.closest('.ruler__mark'));
    if (mark) {
      e.preventDefault();
      go(top(mark.target) - header() - 24);
      history.replaceState(null, '', '#' + mark.id);
    } else {   // anywhere on the scale: that place on the page
      go((e.clientY - body.getBoundingClientRect().top - body.clientTop - zero) / ratio - innerHeight / 2);
    }
    if (slim.matches) toggle(false);
  });
  document.addEventListener('click', e => { if (ruler.classList.contains('is-open') && !ruler.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ruler.classList.contains('is-open')) { toggle(false); open.focus(); } });
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; read(); }); } }, {passive: true});
  slim.addEventListener('change', () => toggle(false));
  new ResizeObserver(draw).observe(document.body);
  new ResizeObserver(draw).observe(body);
  document.fonts?.ready.then(draw);
  turn.hidden = false;
  lay(side);
})();
