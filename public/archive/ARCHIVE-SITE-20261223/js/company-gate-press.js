// Intaglio Press on the HQ gate: keep the engraving's lines on the sine field's lines.
// The field is fixed to the viewport (the 8 x 4 px hq-wave tile from its top-left corner: line centres
// at y = 2 mod 4, crests at x = 2 mod 8) while the page scrolls, so the picture's mask is nudged by
// less than one tile whenever the plate moves.
(() => {
  const plate = document.querySelector('.company-gate__press-plate');
  if (!plate) return;
  // The mask (images/intaglio-capital.webp) in CSS px. It was engraved by Intaglio Press (Wavy halftone, 2000 px,
  // line spacing 8, wavelength 16, amplitude 2.25) and drawn at 0.5 px a unit, so its lines have the field's
  // 4 px pitch, 8 px wavelength and 1.1 px swing; a line centre is 2 px below its top, a crest 6 px from its left.
  const IMG_W = 767, IMG_H = 520, LINE_Y = 2, CREST_X = 6;
  const mod = (a, n) => ((a % n) + n) % n;
  const near = (d, n) => (d > n / 2 ? d - n : d);
  let queued = false;
  function place() {
    queued = false;
    const r = plate.getBoundingClientRect();
    const bx = (r.width - IMG_W) / 2, by = (r.height - IMG_H) / 2;
    plate.style.setProperty('--press-x', bx + near(mod(2 - (r.left + bx + CREST_X), 8), 8) + 'px');
    plate.style.setProperty('--press-y', by + near(mod(2 - (r.top + by + LINE_Y), 4), 4) + 'px');
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  addEventListener('scroll', queue, {passive: true});
  addEventListener('resize', queue);
  addEventListener('load', queue);
  document.fonts?.ready.then(queue);
  place();
})();
