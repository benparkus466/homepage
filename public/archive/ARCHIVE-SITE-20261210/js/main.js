/* main.js — panel hover/press physics + scroll progress driver. */
(function () {
  'use strict';

  // Motion is deliberately tiny: the edge of a full-width panel moves ~1–2 mm on a desktop monitor.
  var TILT = 1.6;   // max tilt in degrees on hover (original 7)
  var LIFT = 4;     // px the panel rises on hover (original 6)
  var PRESS = 5;    // px it sinks when pressed (original 12)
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
      s.setProperty('--ty', (st.d ? PRESS : (st.h ? -LIFT : 0)) + 'px');
      s.setProperty('--s', st.d ? 0.998 : 1);
      s.setProperty('--mx', (st.x * 100).toFixed(1) + '%');
      s.setProperty('--my', (st.y * 100).toFixed(1) + '%');
      s.setProperty('--glow', st.h ? 1 : 0);
      s.setProperty('--lip', (st.d ? 12 : 16) + 'px');
      s.setProperty('--drop', (st.d ? 13 : (st.h ? 18 : 16)) + 'px');
      s.setProperty('--blur', (st.d ? 22 : (st.h ? 32 : 28)) + 'px');
    }
    el.addEventListener('pointermove', function (e) {
      var r = el.getBoundingClientRect();
      st.x = (e.clientX - r.left) / r.width; st.y = (e.clientY - r.top) / r.height;
      st.h = (e.pointerType === 'mouse' || st.d) && !e.target.closest('.panel__note'); apply();
    });
    el.addEventListener('pointerleave', function () { st = { x: 0.5, y: 0.5, h: false, d: false }; apply(); });
    el.addEventListener('pointerdown', function () { st.d = true; apply(); });
    el.addEventListener('pointerup', function () { st.d = false; apply(); });
    el.addEventListener('pointercancel', function () { st.d = false; st.h = false; apply(); });
  });

  /* ---------- scroll-driven tile field ---------- */
  var runway = document.getElementById('runway');
  var note = runway.querySelector('.panel__note');
  var readingLists = runway.querySelectorAll('.panel-reads');
  var readoutEl = document.getElementById('readout');
  var hintEl = document.getElementById('hint');
  var canvases = {};   // one tile canvas per panel, keyed by data-panel (p / e / m)
  document.querySelectorAll('.panel[data-panel]').forEach(function (el) {
    canvases[el.getAttribute('data-panel')] = el.querySelector('.tiles');
  });
  var fields = {}, raf = 0, lastText = null;
  var playground = window.createPixelMode && window.createPixelMode(runway, canvases);
  var noteHovered = false, noteLift = 0, noteFrame = 0;

  if (note) {
    note.addEventListener('pointerenter', function (event) { noteHovered = event.pointerType !== 'touch'; queue(); });
    note.addEventListener('pointerleave', function () { noteHovered = false; queue(); });
    note.addEventListener('focus', queue);
    note.addEventListener('blur', queue);
  }

  function progress() {
    var r = runway.getBoundingClientRect(), span = r.height - window.innerHeight;
    return span > 1 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
  }
  function frame(now) {
    raf = 0;
    var p = progress();
    var targetLift = p <= 0.045 && note && (noteHovered || note.matches(':focus-visible')) ? 1 : 0;
    if (p > 0.045 || reduceMotion) noteLift = targetLift;
    else if (noteLift !== targetLift) {
      var step = Math.min(40, noteFrame ? now - noteFrame : 16) / 240;
      noteLift = targetLift ? Math.min(1, noteLift + step) : Math.max(0, noteLift - step);
    }
    noteFrame = noteLift === targetLift ? 0 : now;
    for (var k in canvases) TF.paint(fields, k, canvases[k], p, k === 'p' ? note : null, noteLift);
    if (playground) playground.update(p, fields);
    if (readoutEl) {   // optional progress caption (removed from the page by user request; kept here if it returns)
      var txt = TF.readout(fields, p);
      if (txt !== lastText) { readoutEl.textContent = txt; lastText = txt; }
      readoutEl.style.opacity = (sm(0.04, 0.10, p) - sm(0.90, 0.96, p)).toFixed(3);
    }
    if (hintEl) hintEl.style.opacity = (1 - sm(0, 0.04, p)).toFixed(3);
    var R = document.documentElement, rs = R.style;
    var readsOpacity = 1 - sm(0.004, 0.058, p);
    rs.setProperty('--reads-op', readsOpacity.toFixed(3));
    readingLists.forEach(function (list) { list.inert = readsOpacity <= 0; });
    rs.setProperty('--title-op', (1 - sm(0.05, 0.14, p) + sm(0.88, 0.96, p)).toFixed(3));   // big title: before scrolling, and back at the end
    rs.setProperty('--top-op', (1 - sm(0.88, 0.94, p)).toFixed(3));                            // arrow: gone at the end (shape + title only)
    if (noteFrame) queue();
  }
  function queue() { if (!raf) raf = requestAnimationFrame(frame); }

  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queue);
  if (document.fonts && note) {
    document.fonts.load('700 20px "Space Grotesk"')
      .then(function () { if (fields.p) fields.p.note = null; queue(); }, queue);
  }
  queue();
})();
