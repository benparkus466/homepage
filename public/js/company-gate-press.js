// The engravings on the HQ gate: keep their lines on the sine field's lines.
// The field is fixed to the viewport (the 8 x 4 px hq-wave tile from its top-left corner: line centres
// at y = 2 mod 4, crests at x = 2 mod 8) while the page scrolls, so a picture's mask is nudged by
// less than one tile whenever its plate moves.
(() => {
  // Each mask in CSS px, drawn at 0.5 px a unit with the field's 4 px pitch, 8 px wavelength and 1.1 px swing.
  // lineY: a line centre below its top. crestX: a crest from its left.
  const plates = [...document.querySelectorAll('.company-gate__press-plate')].map(plate => plate.classList.contains('company-gate__press-plate--globe')
    ? {plate, round: true, lineY: 2, crestX: 2}        // images/intaglio-globe.webp, or the -small one: a disc as wide as the plate is high
    : {plate, w: 767, h: 520, lineY: 2, crestX: 6});   // images/intaglio-capital.webp, by Intaglio Press (Wavy halftone, 2000 px, spacing 8, wavelength 16, amplitude 2.25)
  if (!plates.length) return;
  const mod = (a, n) => ((a % n) + n) % n;
  const near = (d, n) => (d > n / 2 ? d - n : d);
  let queued = false;
  function place() {
    queued = false;
    for (const {plate, round, lineY, crestX, ...size} of plates) {
      const r = plate.getBoundingClientRect(), w = round ? r.height : size.w, h = round ? r.height : size.h;
      const bx = (r.width - w) / 2, by = (r.height - h) / 2;
      plate.style.setProperty('--press-x', bx + near(mod(2 - (r.left + bx + crestX), 8), 8) + 'px');
      plate.style.setProperty('--press-y', by + near(mod(2 - (r.top + by + lineY), 4), 4) + 'px');
    }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(place); } };
  addEventListener('scroll', queue, {passive: true});
  addEventListener('resize', queue);
  addEventListener('load', queue);
  document.fonts?.ready.then(queue);
  place();
})();
