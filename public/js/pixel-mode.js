/* The pixel playground has its own scroll position and opens after a pause at the gate.
   Mouse: pixels flee the cursor. Touch: they flee the finger (also while scrolling). Tap or click: a burst with a ring.
   Phone tilt: pixels lean the way the phone tips (iOS asks permission through the tilt button). */
(function () {
  'use strict';

  var PAUSE_MS = 2500;   // stillness at the gate before the playground opens
  var TILT_PX = 42;      // how far pixels lean at full tilt (45°)
  var RING_MS = 650;     // tap ring lifetime

  window.createPixelMode = function (runway, canvases) {
    var field = window.TileField, sm = field.sm, hash = field.hash;
    var layer = document.querySelector('.pixel-mode'), scene = layer.querySelector('.pixel-mode__stage');
    var canvas = scene.querySelector('canvas'), ctx = canvas.getContext('2d');
    var buttons = scene.querySelectorAll('.pixel-mode__repel'), exit = scene.querySelector('.pixel-mode__exit');
    var tiltButton = scene.querySelector('.pixel-mode__tilt');
    if (!ctx || !window.Path2D) return null;
    var panels = ['p', 'e', 'm'], palettes = [
      ['#088f8f', '#209c99', '#127f80'], ['#5454ff', '#6666ff', '#4848ea'], ['#eeeeef', '#ffffff', '#dbdcdf']
    ];
    var stage = runway.querySelector('.stage'), header = document.querySelector('.top');
    var page = [header, runway, document.querySelector('.welcome'), document.querySelector('.foot')];
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var gateProgress = 0, progress = 0, active = false, armed = false, idle = 0, fields, returnFocus;
    var particles = [], centers = [], lines = [], layout = '', pointer = null;
    var width, height, dpr, raf = 0, previous = 0, impulseUntil = 0, rings = [];
    var tilt = { on: false, x: 0, y: 0, base: null };
    var coarse = window.matchMedia('(pointer: coarse)').matches;
    var canTilt = coarse && 'DeviceOrientationEvent' in window;
    var askTilt = canTilt && typeof DeviceOrientationEvent.requestPermission === 'function';   // iOS 13+

    function prepare() {
      width = scene.clientWidth; height = scene.clientHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      var boxes = panels.map(function (k) {
        var panel = canvases[k].parentElement;
        return { x: panel.offsetLeft + stage.offsetLeft, y: header.offsetHeight + panel.offsetTop,
          w: panel.clientWidth, h: panel.clientHeight };
      });
      var key = JSON.stringify([width, height, dpr, boxes]);
      if (key === layout) return;
      layout = key; particles = [];
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      panels.forEach(function (k, group) {
        var box = boxes[group], F = fields[k], g = F.g;
        lines[group] = { x: box.x + g.lx - field.lineWidth / 2, y: box.y, height: box.h, color: F.lineCss };
        var radius = g.r || g.h || (g.D[0] - g.B[0]) / 2;
        var center = centers[group] = { x: box.x + g.cx, y: box.y + g.cy, radius: radius };
        var style = buttons[group].style;
        style.left = center.x + 'px'; style.top = center.y + 'px';
        style.width = style.height = Math.max(44, radius * 2) + 'px';
        F.index.forEach(function (id, cellKey) {
          if (F.T[id] !== F.P.shape) return;
          var cell = F.L.cen(cellKey);
          particles.push({ tx: box.x + cell[0], ty: box.y + cell[1], path: F.L.path(cellKey, cell),
            sx: hash(id, group, 71) * width, sy: hash(id, group, 82) * height,
            seed: hash(id, group, 37), phase: 6.283 * hash(id, group, 56),
            color: palettes[group][Math.floor(hash(id, group, 15) * 3)],
            x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0 });
        });
      });
    }

    function wake() {
      if (!raf && active && !document.hidden) raf = requestAnimationFrame(draw);
    }

    function draw(now) {
      raf = 0;
      var dt = previous ? Math.min(0.032, (now - previous) / 1000) : 1 / 60;
      previous = now;
      var time = now / 1000, drift = reduced.matches ? 0 : Math.min(28, width * 0.032);
      var range = Math.max(65, Math.min(145, Math.min(width, height) * 0.18));
      var force = reduced.matches ? 1700 : 5200;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height);
      particles.forEach(function (p) {
        var gather = sm(0.20 + p.seed * 0.12, 0.73 + p.seed * 0.12, progress);
        var loose = 1 - gather, arc = Math.sin(Math.PI * gather) * drift * 1.8;
        var baseX = loose * (p.sx + Math.sin(time * 0.48 + p.phase) * drift) + gather * p.tx + arc * Math.cos(p.phase);
        var baseY = loose * (p.sy + Math.cos(time * 0.39 + p.phase * 2) * drift) + gather * p.ty + arc * Math.sin(p.phase);
        var ax = -34 * p.dx - 10 * p.vx, ay = -34 * p.dy - 10 * p.vy;
        if (tilt.on) { var lean = 34 * TILT_PX * (0.6 + 0.8 * p.seed); ax += tilt.x * lean; ay += tilt.y * lean; }
        if (pointer) {
          var dx = baseX + p.dx - pointer.x, dy = baseY + p.dy - pointer.y;
          var distance = Math.hypot(dx, dy), falloff = Math.max(0, 1 - distance / range);
          if (falloff) {
            var push = force * falloff * falloff;
            ax += push * (distance > 0.1 ? dx / distance : Math.cos(p.phase));
            ay += push * (distance > 0.1 ? dy / distance : Math.sin(p.phase));
          }
        }
        p.vx += ax * dt; p.vy += ay * dt;
        p.dx += p.vx * dt; p.dy += p.vy * dt;
        p.x = baseX + p.dx; p.y = baseY + p.dy;
        ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
        ctx.fillStyle = p.color; ctx.fill(p.path);
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var lineIn = sm(0.58, 0.92, progress);
      if (lineIn > 0) lines.forEach(function (line, group) {
        ctx.fillStyle = line.color;
        if (lineIn >= 1) { ctx.fillRect(line.x, line.y, field.lineWidth, line.height); return; }
        for (var y = 0; y < line.height; y += 4) {
          if (hash(y, group, 93) < lineIn) ctx.fillRect(line.x, line.y + y, field.lineWidth, Math.min(4, line.height - y));
        }
      });
      rings = rings.filter(function (r) { return now - r.t < RING_MS; });
      rings.forEach(function (r) {
        var age = (now - r.t) / RING_MS, grow = reduced.matches ? 0.6 : 1 - Math.pow(1 - age, 3);
        ctx.strokeStyle = 'rgba(244,244,245,' + (0.6 * (1 - age)).toFixed(3) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(4, r.range * grow), 0, 6.2832); ctx.stroke();
      });
      if (pointer || rings.length || (!reduced.matches && progress < 0.85) || now < impulseUntil) wake();
      else previous = 0;
    }

    function scenePoint(event) {
      var rect = scene.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }

    scene.addEventListener('pointermove', function (event) {
      if (event.pointerType === 'touch') return;
      pointer = event.target === exit ? null : scenePoint(event);
      impulseUntil = performance.now() + 1000;
      wake();
    });
    scene.addEventListener('pointerleave', function () {
      pointer = null; impulseUntil = performance.now() + 1000; wake();
    });
    function onTouch(event) {
      if (!active) return;
      var t = event.touches[0];
      if (!t || event.target === exit || event.target === tiltButton) { pointer = null; }
      else {
        var rect = scene.getBoundingClientRect();
        pointer = { x: t.clientX - rect.left, y: t.clientY - rect.top };
      }
      impulseUntil = performance.now() + 1000; wake();
    }
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(function (type) {
      scene.addEventListener(type, onTouch, { passive: true });
    });
    scene.addEventListener('click', function (event) {
      if (!active || event.target === exit || event.target === tiltButton) return;
      var group = Array.prototype.indexOf.call(buttons, event.target);
      var point = !event.detail && group !== -1 ? centers[group] : scenePoint(event);
      var range = group >= 0 ? centers[group].radius * 1.8 : Math.min(width, height) * 0.21;
      range = Math.max(60, range);
      particles.forEach(function (p) {
        var dx = p.x - point.x, dy = p.y - point.y, distance = Math.hypot(dx, dy);
        if (distance >= range) return;
        var angle = distance > 0.1 ? Math.atan2(dy, dx) : p.phase;
        var push = (1 - distance / range) * range * (reduced.matches ? 1.7 : 6.3);
        p.vx = Math.max(-1200, Math.min(1200, p.vx + Math.cos(angle) * push));
        p.vy = Math.max(-1200, Math.min(1200, p.vy + Math.sin(angle) * push));
      });
      rings.push({ x: point.x, y: point.y, range: range, t: performance.now() });
      if (coarse && navigator.vibrate && !reduced.matches) navigator.vibrate(8);
      impulseUntil = performance.now() + 1500; wake();
    });

    /* ---------- tilt ---------- */
    function onOrient(event) {
      if (event.beta == null || event.gamma == null) return;
      var angle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
      if (tilt.base === null) tilt.base = event.beta;   // the way the phone is held when tilt starts counts as level
      var fb = event.beta - tilt.base, lr = event.gamma, x = lr, y = fb;
      if (angle === 90) { x = fb; y = -lr; } else if (angle === -90 || angle === 270) { x = -fb; y = lr; }
      var clamp = function (v) { return Math.max(-1, Math.min(1, v / 45)); };
      tilt.x += (clamp(x) - tilt.x) * 0.35; tilt.y += (clamp(y) - tilt.y) * 0.35;
      impulseUntil = performance.now() + 1000; wake();
    }
    function setTilt(on) {
      tilt.on = on; tilt.x = tilt.y = 0; tilt.base = null;
      window[on ? 'addEventListener' : 'removeEventListener']('deviceorientation', onOrient);
      if (tiltButton) tiltButton.setAttribute('aria-pressed', String(on));
    }
    if (tiltButton) {
      tiltButton.hidden = !canTilt || reduced.matches;
      tiltButton.addEventListener('click', function () {
        if (tilt.on) { setTilt(false); return; }
        if (!askTilt) { setTilt(true); return; }
        DeviceOrientationEvent.requestPermission().then(function (state) { if (state === 'granted') setTilt(true); }, function () {});
      });
    }

    layer.addEventListener('scroll', function () {
      var span = layer.scrollHeight - layer.clientHeight;
      progress = span > 0 ? Math.min(1, Math.max(0, layer.scrollTop / span)) : 0;
      wake();
    }, { passive: true });

    function cancelIdle() { clearTimeout(idle); idle = 0; }
    function menuOpen() { return !!document.querySelector('details.menu[open]'); }
    function canPlay() { return armed && fields && gateProgress > 0 && gateProgress < 1 && !document.hidden && !menuOpen(); }
    function show(next) {
      if (next === active) return;
      active = next; armed = false;
      if (active) returnFocus = document.activeElement;
      layer.hidden = layer.inert = !active;
      document.documentElement.classList.toggle('playing-pixels', active);
      page.forEach(function (el) { el.inert = active; });
      if (active) {
        layer.scrollTop = 0; progress = 0;
        if (canTilt && !askTilt && !reduced.matches) setTilt(true);
        prepare(); layer.focus({ preventScroll: true }); wake();
      } else {
        if (tilt.on) setTilt(false);
        cancelAnimationFrame(raf); raf = 0; previous = 0; layout = ''; pointer = null; impulseUntil = 0; rings = [];
        if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
      }
    }

    exit.addEventListener('click', function () { show(false); });
    window.addEventListener('scroll', function () {
      if (active) return;
      armed = true; cancelIdle();
    }, { passive: true });
    layer.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); show(false); }
      if (event.key !== 'Tab') return;
      var focused = document.activeElement;
      if (event.shiftKey && (focused === layer || focused === buttons[0])) {
        event.preventDefault(); exit.focus({ preventScroll: true });
      } else if (!event.shiftKey && focused === exit) {
        event.preventDefault(); buttons[0].focus({ preventScroll: true });
      }
    });
    // The header menu (☰): no playground while it is open, and opening or closing it starts over;
    // the pause only counts again after the next scroll.
    Array.prototype.forEach.call(document.querySelectorAll('details.menu'), function (menu) {
      menu.addEventListener('toggle', function () { cancelIdle(); armed = false; });
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        cancelIdle(); armed = false; pointer = null;
        cancelAnimationFrame(raf); raf = 0; previous = 0;
      } else wake();
    });

    return { update: function (p, paintedFields) {
      gateProgress = p; fields = paintedFields;
      if (active) { prepare(); wake(); return; }
      if (!canPlay()) { cancelIdle(); return; }
      if (!idle) idle = setTimeout(function () {
        idle = 0;
        if (canPlay()) show(true);
      }, PAUSE_MS);
    } };
  };
})();
