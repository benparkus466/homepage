// The cards on the front page (css/front.css). Each company has a row of cards that go round without an end. The card before and
// the card after show at the two sides of the window. The mouse on one of them brings it in; a swipe, a drag, a sideways wheel, a
// click beside the card and the arrow keys turn the row too. There is nothing to read and no button. The screentone
// (.front__tone) belongs to the page: it stays where it is, and the cards pass over it.
(() => {
  const PEEK = 20, TONE = 18, AIR = 8;   // px: what shows of the next card, the screentone beside a card, the least gap
  const still = matchMedia('(prefers-reduced-motion: reduce)'), ruler = document.querySelector('.ruler'), rows = [];

  document.querySelectorAll('.front__row').forEach(row => {
    let cards = [...row.querySelectorAll('.front__card')];
    if (cards.length < 2) return;
    if (cards.length === 2) {   // a round needs three places: here, before and after
      cards.forEach(card => row.append(card.cloneNode(true)));
      cards = [...row.querySelectorAll('.front__card')];
    }
    const n = cards.length, turn = i => ((i % n) + n) % n;
    let at = 0, speed = 0, goal = 0, before = 0, after = 0, left = 0, right = 0, frame = 0, last = 0, now = -1;

    function measure() {
      const box = row.getBoundingClientRect(), width = document.documentElement.clientWidth;
      const from = ruler ? ruler.getBoundingClientRect().right + (ruler.offsetWidth > 60 ? 9 : 0) : 0;
      after = Math.max(width - Math.min(PEEK, width * .036), box.right + TONE + AIR) - box.left;
      before = box.right - Math.min(from + PEEK, box.left - TONE - AIR);
      left = box.right - before;   // where the card before ends and the card after begins
      right = box.left + after;
      place();
    }
    function place() {
      const middle = turn(Math.round(at));
      row.classList.toggle('is-moving', Math.abs(at - Math.round(at)) > .001);
      cards.forEach((card, i) => {
        let d = turn(i - at + n / 2) - n / 2;   // places from the middle, the short way round
        const seen = Math.abs(d) < 1.95;
        card.style.visibility = seen ? 'visible' : 'hidden';
        if (seen) card.style.transform = `translate3d(${(d * (d > 0 ? after : before)).toFixed(2)}px, 0, 0)`;
        card.style.zIndex = i === middle ? 2 : 1;
      });
      if (middle !== now) {
        now = middle;
        cards.forEach((card, i) => { card.inert = i !== now; });
      }
    }
    // A critically damped spring: it leaves at the speed of the hand and stops without a bounce.
    function step(time) {
      const dt = Math.min(.034, (time - last) / 1000 || .016), w = 10.5, x = at - goal, e = Math.exp(-w * dt), k = speed + w * x;
      last = time;
      at = goal + (x + k * dt) * e;
      speed = (speed - k * w * dt) * e;
      if (Math.abs(at - goal) < .0004 && Math.abs(speed) < .004) { at = goal = turn(goal); speed = 0; frame = 0; place(); return; }
      place();
      frame = requestAnimationFrame(step);
    }
    function go(to) {
      goal = to;
      if (still.matches) { at = goal = turn(to); speed = 0; place(); return; }
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    }
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };

    // The mouse on the edge of a neighbour brings that card in, once for each visit. A click there right after it adds nothing,
    // a later one turns again. The page moving under a still mouse does not count.
    let side = 0, wait = 0, came = 0;
    row.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || e.buttons || !(e.movementX || e.movementY)) return;
      const on = e.clientX >= right ? 1 : e.clientX <= left ? -1 : 0;
      if (on === side) return;
      side = on;
      clearTimeout(wait);
      if (on) wait = setTimeout(() => { came = performance.now(); go(Math.round(goal) + on); }, 90);
    });
    row.addEventListener('pointerleave', () => { side = 0; clearTimeout(wait); });

    let hold = null, moved = false;
    row.addEventListener('dragstart', e => e.preventDefault());
    row.addEventListener('pointerdown', e => {
      if (e.button) return;
      moved = false;
      hold = {id: e.pointerId, x: e.clientX, at, from: Math.round(at), trail: [[e.timeStamp, e.clientX]]};
    });
    row.addEventListener('pointermove', e => {
      if (!hold || e.pointerId !== hold.id) return;
      const dx = e.clientX - hold.x;
      if (!moved) {
        if (Math.abs(dx) < 6) return;
        moved = true;
        stop();
        hold.x = e.clientX; hold.at = at;
        row.setPointerCapture(e.pointerId);
        row.classList.add('is-held');
        return;
      }
      at = hold.at - dx / (dx < 0 ? after : before);
      hold.trail = [...hold.trail, [e.timeStamp, e.clientX]].filter(p => e.timeStamp - p[0] < 90);
      place();
    });
    function drop(e) {
      if (!hold || e.pointerId !== hold.id) return;
      const {trail, from} = hold, [t0, x0] = trail[0], [t1, x1] = trail.at(-1);
      hold = null;
      row.classList.remove('is-held');
      if (!moved) return;
      speed = e.type === 'pointercancel' || t1 === t0 || e.timeStamp - t1 > 90 ? 0 : -(x1 - x0) / (t1 - t0) * 1000 / after;
      const far = at - from;
      go(Math.abs(speed) > .35 ? (speed > 0 ? Math.floor(at) + 1 : Math.ceil(at) - 1) : Math.abs(far) > .18 ? from + Math.sign(far) * Math.max(1, Math.round(Math.abs(far))) : from);
    }
    row.addEventListener('pointerup', drop);
    row.addEventListener('pointercancel', drop);
    row.addEventListener('click', e => {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; return; }
      if (e.target.closest('a') || performance.now() - came < 450) return;
      clearTimeout(wait);
      const box = cards[now].getBoundingClientRect();
      if (e.clientX > box.right) go(Math.round(goal) + 1); else if (e.clientX < box.left) go(Math.round(goal) - 1);
    }, true);
    row.addEventListener('keydown', e => {
      const way = {ArrowRight: 1, ArrowLeft: -1}[e.key];
      if (!way || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const word = document.activeElement.classList.contains('front__card-link');
      go(Math.round(goal) + way);
      const next = cards[turn(goal)], link = next.querySelector(word ? '.front__card-link' : '.front__card-link ~ a');
      next.inert = false;
      link.focus({preventScroll: true});
    });
    let rest = 0;
    row.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      stop();
      speed = 0;
      at += e.deltaX / after;
      place();
      clearTimeout(rest);
      rest = setTimeout(() => go(Math.round(at + Math.sign(e.deltaX) * .3)), 90);
    }, {passive: false});

    row.classList.add('is-ready');
    cards.forEach((card, i) => { card.setAttribute('role', 'group'); card.setAttribute('aria-label', `${i + 1} of ${n}`); });
    rows.push(measure);
  });
  const all = () => rows.forEach(measure => measure());
  all();
  addEventListener('resize', all);
  addEventListener('load', all);
})();
