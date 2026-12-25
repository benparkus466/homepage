// The ruler on every page (css/ruler.css). It lies on top of everything, from the header to the footer. At rest it is a strip with
// the scale and the contents; a click opens it. The whole page is drawn on it at the scale printed at its foot. It has two sides, as a real one does: a DTP ruler in centimetres (96 px = 2.54 cm)
// and a pica ruler in picas and inches (6 picas = 72 points = 96 px). The marks are the contents, each at its place on the page;
// build.py makes them from the title and the section headings.
(() => {
  // The thick part of a ruler is held and pulled, as a scrollbar is. A pull from any other place on the ruler brings it to the hand.
  Parkus.grip = (area, thumb, move) => {
    let held = null;
    area.addEventListener('pointerdown', e => {
      const on = thumb.contains(e.target);
      if (e.button || e.target.closest('.ruler__keys') || (e.pointerType === 'touch' && !on)) return;
      const box = thumb.getBoundingClientRect();
      held = {y: e.clientY, grab: on ? e.clientY - box.top : box.height / 2, moved: false};
    });
    addEventListener('pointermove', e => {
      if (!held || (!held.moved && Math.abs(e.clientY - held.y) < 4)) return;
      if (!e.buttons) { held = null; area.classList.remove('is-held'); return; }
      held.moved = true;
      area.classList.add('is-held');
      move(e.clientY - held.grab);
    });
    const drop = () => { area.classList.remove('is-held'); setTimeout(() => { held = null; }); };
    addEventListener('pointerup', drop);
    addEventListener('pointercancel', drop);
    area.addEventListener('dragstart', e => e.preventDefault());
    area.addEventListener('click', e => { if (held?.moved) { e.preventDefault(); e.stopPropagation(); } }, true);
  };
  const ruler = document.querySelector('.ruler');
  if (!ruler) return;
  const CM = 96 / 2.54, PICA = 16, body = ruler.querySelector('.ruler__body'), scale = ruler.querySelector('.ruler__scale');
  const keys = ruler.querySelector('.ruler__keys'), cursor = ruler.querySelector('.ruler__cursor'), open = ruler.querySelector('.ruler__open');
  const more = ruler.querySelector('.ruler__more'), kit = ruler.querySelector('.ruler__kit'), sides = [...ruler.querySelectorAll('.ruler__sides button')];
  const still = matchMedia('(prefers-reduced-motion: reduce)'), root = document.documentElement;
  const marks = [...ruler.querySelectorAll('.ruler__mark')].map(link => {
    const target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    return {link, item: link.parentElement, target};
  }).filter(mark => mark.target);
  const top = el => el.getBoundingClientRect().top + scrollY;
  const header = () => document.querySelector('.top')?.offsetHeight ?? 0;
  let ratio = 1, zero = 0, side = 'dtp', shown = [], now = null, foot = 0;
  try { if (localStorage.getItem('ruler') === 'pica') side = 'pica'; } catch {}

  // One row of ticks. `units` are the divisions of the scale from fine to coarse. The finest that leaves 3 px between two ticks is
  // the shortest, and the next three are longer; on a long page the ruler starts at a coarser one.
  function ticks(length, units, long, x, way) {
    const from = Math.max(0, units.findIndex(u => u * ratio >= 3)), sizes = units.slice(from, from + long.length);
    let path = '';
    for (let n = 0; n * sizes[0] <= length; n++) {
      const at = n * sizes[0], size = sizes.findLastIndex(u => Math.abs(at / u - Math.round(at / u)) < 1e-6);
      path += `M${x} ${Math.round(zero + at * ratio) + .5}h${way * long[size]}`;
    }
    return path;
  }
  function numbers(length, unit, steps, x, anchor, end, taken = []) {
    const step = steps.find(s => s * unit * ratio >= 30) ?? steps.at(-1);
    let text = '';
    for (let n = 1; n * step * unit < length; n++) {
      const y = zero + n * step * unit * ratio;
      if (y < end - 8 && !taken.some(at => y > at - 9 && y < at + 32)) text += `<text x="${x}" y="${Math.round(y) + .5}" text-anchor="${anchor}" dominant-baseline="central">${n * step}</text>`;
    }
    return text;
  }

  // Each name stands at the place of its section. Names that would touch are moved apart. When they cannot all stand, they are cut
  // to one line; when even that is too much, the current name and those with room stay, and the others are a line.
  function arrange(end) {
    for (const mark of marks) {
      mark.item.classList.remove('is-line');
      mark.item.hidden = !mark.target.checkVisibility();
    }
    shown = marks.filter(mark => !mark.item.hidden);
    let sum = 0;
    for (const fit of [2, 1, 0]) {
      ruler.dataset.fit = fit;
      sum = 0;
      for (const mark of shown) sum += mark.high = mark.item.offsetHeight;
      if (sum <= end - zero) break;
    }
    let floor = zero, limit = end;
    for (const mark of shown) mark.wish = zero + top(mark.target) * ratio;
    shown.sort((a, b) => a.wish - b.wish);   // the stylesheet may show the sections in another order
    for (const mark of shown) {
      mark.at = Math.max(mark.wish, floor);
      floor = mark.at + mark.high;
    }
    if (ruler.dataset.fit === '0') return settle();
    for (const mark of shown.toReversed()) {
      mark.at = Math.min(mark.at, limit - mark.high);
      limit = mark.at;
      mark.item.style.setProperty('--at', mark.at + 'px');
    }
    foot = shown.length ? shown.at(-1).at + shown.at(-1).high : zero;
  }
  function settle() {
    const taken = [], end = body.clientHeight - (ruler.classList.contains('is-open') ? 30 : 0);
    for (const mark of now && shown.includes(now) ? [now, ...shown.filter(m => m !== now)] : shown) {
      const at = Math.min(mark.wish, end - mark.high), free = taken.every(([a, b]) => at >= b || at + mark.high <= a);
      mark.item.classList.toggle('is-line', !free);
      mark.item.style.setProperty('--at', (free ? at : Math.min(mark.wish, end)) + 'px');
      if (free) taken.push([at, at + mark.high]);
    }
    for (const mark of shown) mark.item.classList.toggle('is-under', taken.some(([a, b]) => mark.wish > a && mark.wish < b));
    foot = Math.max(zero, ...taken.map(t => t[1]));
  }

  function draw() {
    const w = body.clientWidth, h = body.clientHeight, length = root.scrollHeight, full = ruler.classList.contains('is-open');
    if (!w || !h) return;
    const end = full ? h - 30 : h, pica = side === 'pica';
    zero = keys.offsetHeight + 4;   // the buttons stand above the zero
    ratio = (end - zero) / length;
    arrange(end);
    let lines, words = '';
    if (pica) {
      lines = ticks(length, [1, 3, 6, 12, 60, 120, 600, 1200, 6000].map(n => n * PICA), full ? [5, 8, 11, 16] : [3, 4, 6, 9], w, -1);
      if (full) {
        lines += ticks(length, [.25, .5, 1, 2, 10, 20, 100, 200, 1000].map(n => n * 96), [4, 7, 10, 16], 0, 1);
        words = numbers(length, PICA, [24, 48, 120, 240, 600, 1200, 6000], w - 20, 'end', end)
          + numbers(length, 96, [4, 8, 20, 40, 100, 200, 1000], 20, 'start', end, shown.filter(mark => !mark.item.classList.contains('is-line')).map(mark => mark.at));
      }
    } else {
      lines = ticks(length, [.5, 1, 5, 10, 50, 100, 500, 1000, 5000].map(n => n * CM), full ? [4, 7, 11, 16] : [3, 4, 6, 9], w, -1);
      if (full) words = numbers(length, CM, [10, 20, 50, 100, 200, 500, 1000, 5000], w - 20, 'end', end);
    }
    let gauge = '';
    if (full) {
      words += `<text x="${pica ? w / 2 : 7}" y="${h - 10}" text-anchor="${pica ? 'middle' : 'start'}">1:${(1 / ratio).toFixed(1)}</text>`;
      // The line gauge of a DTP ruler: the three weights the site draws with, in points and in their real thickness.
      const from = end - 66;
      if (!pica && from > foot + 10) for (const [i, px] of [1, 2, 3].entries()) {
        const y = from + 16 + i * 18;
        gauge += `<path d="M7 ${y + (px % 2 ? .5 : 0)}h46" stroke-width="${px}"/>`;
        words += `<text x="60" y="${y}" dominant-baseline="central">${px * .75}</text>`;
      }
      if (pica) gauge += `<circle cx="${w - 16}" cy="${h - 14}" r="6"/>`;
    }
    scale.innerHTML = `<path d="${lines}"/>${gauge}${words}`;
    read();
  }
  function read() {
    const from = scrollY, to = scrollY + innerHeight, length = root.scrollHeight;
    cursor.style.setProperty('--from', zero + from * ratio + 'px');
    cursor.style.setProperty('--span', Math.max(0, to - from) * ratio + 'px');
    // The section under the upper part of the window: the first at the top of the page, the last once its end is in view.
    const line = from + header() + Math.min(from, (innerHeight - header()) * .4), before = now;
    now = shown[0];
    for (const mark of shown) if (top(mark.target) <= line) now = mark;
    if (from > 0 && to >= length - 1) now = shown.at(-1);
    if (now === before) return;
    for (const mark of marks) if (mark === now) mark.link.setAttribute('aria-current', 'true'); else mark.link.removeAttribute('aria-current');
    if (ruler.dataset.fit === '0') settle();
  }
  function lay(next) {
    side = next;
    ruler.dataset.side = side;
    for (const button of sides) button.setAttribute('aria-pressed', String(button.dataset.side === side));
    draw();
  }
  function toggle(on, full = false) {   // `full` also shows what is behind More
    ruler.classList.toggle('is-open', on);
    open.setAttribute('aria-expanded', String(on));
    kit.hidden = !full;
    more.setAttribute('aria-expanded', String(full));
    draw();
  }
  const go = y => scrollTo({top: y, behavior: still.matches ? 'instant' : 'smooth'});

  Parkus.grip(ruler, cursor, y => scrollTo({top: (y - body.getBoundingClientRect().top - body.clientTop - zero) / ratio, behavior: 'instant'}));
  ruler.addEventListener('click', e => {
    if (e.target === cursor) return;
    if (e.target.closest('.ruler__open')) { toggle(true); return; }
    if (e.target.closest('.ruler__more')) { toggle(true, kit.hidden); return; }
    if (e.target.closest('.ruler__sides button')) {
      lay(e.target.dataset.side);
      try { localStorage.setItem('ruler', side); } catch {}
      return;
    }
    if (e.target.closest('.ruler__keys')) return;
    const mark = marks.find(m => m.link === e.target.closest('.ruler__mark'));
    if (mark) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      go(top(mark.target) - header() - 24);
      history.replaceState(null, '', mark.link.hash);
    } else {   // anywhere on the scale: that place on the page
      go((e.clientY - body.getBoundingClientRect().top - body.clientTop - zero) / ratio - innerHeight / 2);
    }
    toggle(false);
  });
  document.addEventListener('click', e => { if (ruler.classList.contains('is-open') && !ruler.contains(e.target)) toggle(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && ruler.classList.contains('is-open')) { toggle(false); open.focus(); } });
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; read(); }); } }, {passive: true});
  addEventListener('hashchange', () => requestAnimationFrame(draw));   // the wiki shows another article
  new ResizeObserver(draw).observe(document.body);
  new ResizeObserver(draw).observe(body);
  new ResizeObserver(draw).observe(keys);
  document.fonts?.ready.then(draw);
  more.hidden = false;
  lay(side);
})();
