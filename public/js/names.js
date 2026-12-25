// The names of the parts (src/parts.xml), shown on the page itself: open any page with ?names. js/catalog.js loads this file.
(() => {
  const layer = document.createElement('div');
  layer.className = 'names';
  layer.setAttribute('aria-hidden', 'true');
  document.body.append(layer);
  function draw() {
    layer.style.height = document.documentElement.scrollHeight + 'px';
    const parts = [...document.querySelectorAll('[data-part]')], taken = [];
    layer.replaceChildren(...parts.flatMap(part => {
      const r = part.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || !part.checkVisibility({visibilityProperty: true})) return [];
      const box = document.createElement('div'), name = document.createElement('code');
      const x = r.left + scrollX;
      let y = r.top + scrollY;
      // A part inside another often starts at the same corner: its name goes one line lower.
      while (taken.some(t => Math.abs(t.x - x) < 170 && Math.abs(t.y - y) < 19)) y += 19;
      taken.push({x, y});
      box.style.cssText = `left:${x}px;top:${r.top + scrollY}px;width:${r.width}px;height:${r.height}px`;
      name.style.top = y - r.top - scrollY + 'px';
      name.textContent = part.dataset.part;
      box.append(name);
      return [box];
    }));
  }
  let queued = false;
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  addEventListener('scroll', queue, {passive: true, capture: true});
  addEventListener('resize', queue);
  new ResizeObserver(queue).observe(document.body);
  new MutationObserver(queue).observe(document.querySelector('main') || document.body, {subtree: true, attributeFilter: ['inert', 'class', 'hidden']});
  draw();
})();
