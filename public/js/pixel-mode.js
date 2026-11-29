/* The gate's full-screen particle field opens after a pause in scrolling. */
(function () {
  'use strict';

  var PAUSE_MS = 5000;

  window.createPixelMode = function (runway, canvases) {
    var field = window.TileField, sm = field.sm, hash = field.hash;
    var layer = document.querySelector('.pixel-mode'), canvas = layer.querySelector('canvas');
    var ctx = canvas.getContext('2d'), buttons = layer.querySelectorAll('button');
    if (!ctx || !window.Path2D) return null;
    var panels = ['p', 'e', 'm'], palettes = [
      ['#088f8f', '#209c99', '#127f80'], ['#5454ff', '#6666ff', '#4848ea'], ['#eeeeef', '#ffffff', '#dbdcdf']
    ];
    var stage = runway.querySelector('.stage'), header = document.querySelector('.top');
    var page = [header, runway, document.querySelector('.welcome'), document.querySelector('.foot')];
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var progress = 0, active = false, particles = [], centers = [], strips = [], layout = '';
    var width, height, dpr, raf = 0, previous = 0, impulseUntil = 0;
    var idle = 0, fields, dismissed = false;

    function prepare(fields) {
      width = layer.clientWidth; height = layer.clientHeight;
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
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      panels.forEach(function (k, group) {
        var b = boxes[group], F = fields[k], g = F.g;
        var src = canvases[k], ratio = src.width / b.w;
        strips[group] = { src: src, sx: Math.round((g.lx - field.lineWidth / 2) * ratio),
          sw: Math.round(field.lineWidth * ratio), x: b.x + g.lx - field.lineWidth / 2, y: b.y, h: b.h };
        var radius = g.r || g.h || (g.D[0] - g.B[0]) / 2;
        var center = centers[group] = { x: b.x + g.cx, y: b.y + g.cy, radius: radius };
        var style = buttons[group].style;
        style.left = center.x + 'px'; style.top = center.y + 'px';
        style.width = style.height = Math.max(44, radius * 2) + 'px';
        F.index.forEach(function (id, cellKey) {
          if (F.T[id] !== F.P.shape) return;
          var cell = F.L.cen(cellKey);
          particles.push({ tx: b.x + cell[0], ty: b.y + cell[1], path: F.L.path(cellKey, cell),
            sx: hash(id, group, 71) * width, sy: hash(id, group, 82) * height,
            seed: hash(id, group, 37), phase: 6.283 * hash(id, group, 56),
            color: palettes[group][Math.floor(hash(id, group, 15) * 3)],
            x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0 });
        });
      });
    }

    function wake() { if (!raf && !layer.hidden && !document.hidden) raf = requestAnimationFrame(draw); }
    function draw(now) {
      raf = 0;
      var dt = Math.min(0.032, (now - previous) / 1000); previous = now;
      var time = now / 1000;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, width, height);
      var drift = reduced.matches ? 0 : Math.min(28, width * 0.032);
      particles.forEach(function (p) {
        var gather = sm(0.34 + p.seed * 0.075, 0.63 + p.seed * 0.065, progress);
        var loose = 1 - gather;
        var ox = Math.sin(time * 0.48 + p.phase) * drift;
        var oy = Math.cos(time * 0.39 + p.phase * 2) * drift;
        var arc = Math.sin(Math.PI * gather) * drift * 1.8;
        p.vx += (-34 * p.dx - 5.9 * p.vx) * dt;
        p.vy += (-34 * p.dy - 5.9 * p.vy) * dt;
        p.dx += p.vx * dt; p.dy += p.vy * dt;
        p.x = loose * (p.sx + ox) + gather * p.tx + arc * Math.cos(p.phase) + p.dx;
        p.y = loose * (p.sy + oy) + gather * p.ty + arc * Math.sin(p.phase) + p.dy;
        ctx.setTransform(dpr, 0, 0, dpr, p.x * dpr, p.y * dpr);
        ctx.fillStyle = p.color; ctx.fill(p.path);
      });
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Copy the actual rendered strip, including its noise colours and block reveal.
      // It shares the original scroll frame and never receives a magnetic impulse.
      ctx.imageSmoothingEnabled = false;
      strips.forEach(function (s) {
        ctx.drawImage(s.src, s.sx, 0, s.sw, s.src.height, s.x, s.y, field.lineWidth, s.h);
      });
      if ((!reduced.matches && progress < 0.70) || now < impulseUntil) wake();
    }

    layer.addEventListener('click', function (event) {
      if (!active) return;
      var x = event.clientX, y = event.clientY;
      var group = Array.prototype.indexOf.call(buttons, event.target);
      if (!event.detail && group !== -1) { x = centers[group].x; y = centers[group].y; }
      var range = group >= 0 ? centers[group].radius * 1.8 : Math.min(width, height) * 0.21;
      range = Math.max(60, range);
      particles.forEach(function (p) {
        var dx = p.x - x, dy = p.y - y, distance = Math.hypot(dx, dy);
        if (distance >= range) return;
        var angle = distance > 0.1 ? Math.atan2(dy, dx) : p.phase;
        var push = (1 - distance / range) * range * (reduced.matches ? 1.7 : 6.3);
        p.vx = Math.max(-1200, Math.min(1200, p.vx + Math.cos(angle) * push));
        p.vy = Math.max(-1200, Math.min(1200, p.vy + Math.sin(angle) * push));
      });
      impulseUntil = performance.now() + 3200; wake();
    });
    function show(next) {
      if (next === active) return;
      active = next;
      layer.hidden = layer.inert = !active;
      layer.classList.toggle('is-active', active);
      document.documentElement.classList.toggle('playing-pixels', active);
      page.forEach(function (el) { el.inert = active; });
      if (active) { prepare(fields); wake(); }
      else { cancelAnimationFrame(raf); raf = 0; layout = ''; impulseUntil = 0; }
    }

    function stop() { clearTimeout(idle); idle = 0; show(false); }
    function canPlay() { return fields && progress >= 0.24 && progress <= 0.87 && !document.hidden && !dismissed; }
    function waitForPause() {
      if (idle || active || !canPlay()) return;
      idle = setTimeout(function () {
        idle = 0;
        if (canPlay()) show(true);
      }, PAUSE_MS);
    }

    window.addEventListener('scroll', function () { dismissed = false; stop(); }, { passive: true });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && active) { dismissed = true; stop(); }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else waitForPause();
    });
    return { update: function (p, paintedFields) {
      progress = p; fields = paintedFields;
      if (!canPlay()) { stop(); return; }
      if (active) { prepare(fields); wake(); }
      else waitForPause();
    } };
  };
})();
