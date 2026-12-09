/* main.js — panel hover/press physics + scroll progress driver. */
(function () {
  'use strict';

  var TILT = 7; // max tilt in degrees on hover
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TF = window.TileField, sm = TF.sm;

  /* ---------- skeuomorphic panel: tilt, specular glow, squish ---------- */
  document.querySelectorAll('.panel').forEach(function (el) {
    var st = { x: 0.5, y: 0.5, h: false, d: false };
    function apply() {
      var a = st.h && !st.d && !reduceMotion ? TILT : 0;
      var s = el.style;
      s.setProperty('--rx', ((0.5 - st.y) * a).toFixed(2) + 'deg');
      s.setProperty('--ry', ((st.x - 0.5) * a).toFixed(2) + 'deg');
      s.setProperty('--ty', (st.d ? 12 : (st.h ? -6 : 0)) + 'px');
      s.setProperty('--s', st.d ? 0.985 : 1);
      s.setProperty('--mx', (st.x * 100).toFixed(1) + '%');
      s.setProperty('--my', (st.y * 100).toFixed(1) + '%');
      s.setProperty('--glow', st.h ? 1 : 0);
      s.setProperty('--lip', (st.d ? 6 : 16) + 'px');
      s.setProperty('--drop', (st.d ? 4 : (st.h ? 22 : 16)) + 'px');
      s.setProperty('--blur', (st.d ? 10 : (st.h ? 40 : 28)) + 'px');
    }
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      st.x = (e.clientX - r.left) / r.width; st.y = (e.clientY - r.top) / r.height;
      st.h = e.pointerType === 'mouse' || st.d; apply();
    });
    el.addEventListener('pointerleave', function () { st = { x: 0.5, y: 0.5, h: false, d: false }; apply(); });
    el.addEventListener('pointerdown', function () { st.d = true; apply(); });
    el.addEventListener('pointerup', function () { st.d = false; apply(); });
    el.addEventListener('pointercancel', function () { st.d = false; st.h = false; apply(); });
  });

  /* ---------- scroll-driven tile field ---------- */
  var runway = document.getElementById('runway');
  var readoutEl = document.getElementById('readout');
  var hintEl = document.getElementById('hint');
  var canvases = {};   // one tile canvas per panel, keyed by data-panel (p / e / m)
  document.querySelectorAll('.panel[data-panel]').forEach(function (el) {
    canvases[el.getAttribute('data-panel')] = el.querySelector('.tiles');
  });
  var fields = {}, raf = 0, lastText = null;

  function progress() {
    var r = runway.getBoundingClientRect(), span = r.height - window.innerHeight;
    return span > 1 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  }
  function frame() {
    raf = 0;
    var p = progress();
    for (var k in canvases) TF.paint(fields, k, canvases[k], p);
    var txt = TF.readout(fields.e, p);
    if (txt !== lastText) { readoutEl.textContent = txt; lastText = txt; }
    readoutEl.style.opacity = sm(0.04, 0.10, p).toFixed(3);
    hintEl.style.opacity = (1 - sm(0, 0.04, p)).toFixed(3);
    document.documentElement.style.setProperty('--title-op', (1 - sm(0.05, 0.14, p) + sm(0.88, 0.96, p)).toFixed(3));
  }
  function queue() { if (!raf) raf = requestAnimationFrame(frame); }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
  queue();
})();
