// Paper and vellum artwork adapted from the 2026-12-08 gate.
(function () {
  function sm(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function hash(a, b, c) {   // deterministic 0..1 from three integers
    var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  var vellumTexture;
  function vellumGrain() {
    if (vellumTexture) return vellumTexture;
    var tileSize = 192, cloudSize = 24, cloudCount = tileSize / cloudSize;
    vellumTexture = document.createElement('canvas'); vellumTexture.width = vellumTexture.height = tileSize;
    var x = vellumTexture.getContext('2d'), img = x.createImageData(tileSize, tileSize);
    // Wrap the soft mottling across the texture edges so it repeats seamlessly.
    for (var row = 0; row < tileSize; row++) {
      var cy = Math.floor(row / cloudSize), nextY = (cy + 1) % cloudCount;
      var ty = sm(0, 1, (row % cloudSize) / cloudSize);
      for (var col = 0; col < tileSize; col++) {
        var cx = Math.floor(col / cloudSize), nextX = (cx + 1) % cloudCount;
        var tx = sm(0, 1, (col % cloudSize) / cloudSize);
        var upper = hash(cx, cy, 47) * (1 - tx) + hash(nextX, cy, 47) * tx;
        var lower = hash(cx, nextY, 47) * (1 - tx) + hash(nextX, nextY, 47) * tx;
        var cloud = upper * (1 - ty) + lower * ty;
        var p = (row * tileSize + col) * 4, fleck = hash(col, row, 82);
        var grey = fleck > 0.58 ? 255 : 142;
        img.data[p] = grey; img.data[p + 1] = grey; img.data[p + 2] = grey;
        img.data[p + 3] = Math.round(3 + cloud * 18 + Math.abs(fleck - 0.58) * 22);
      }
    }
    x.putImageData(img, 0, 0);
    x.strokeStyle = '#7d7e8128'; x.lineWidth = 0.5; x.lineCap = 'round';
    for (var i = 0; i < 260; i++) {
      var a = hash(i, 7, 38) * tileSize, b = hash(i, 3, 57) * tileSize;
      var angle = hash(i, 6, 88) * Math.PI * 2, length = 0.8 + hash(i, 8, 41) * 2.3;
      x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(angle) * length, b + Math.sin(angle) * length); x.stroke();
    }
    return vellumTexture;
  }

  function centerNoteLine(x, text, width, baseline, maxWidth) {
    x.textAlign = 'center';
    var bounds = x.measureText(text);
    var correction = (bounds.actualBoundingBoxLeft - bounds.actualBoundingBoxRight) / 2;
    x.fillText(text, width / 2 + correction * Math.min(1, maxWidth / bounds.width), baseline, maxWidth);
  }

  const box = { w: 454, h: 394 };

  function drawNote(x, copy) {
    var size = Math.min(1.35, box.w / 255, box.h / 132);
    var left = (x.canvas.width - box.w) / 2, top = (x.canvas.height - box.h) / 2;
    var right = left + box.w, bottom = top + box.h;
    var gutter = Math.max(9, 23 * size);

    x.save();
    x.beginPath();
    x.rect(left, top, right - left, bottom - top);

    var paper = x.createLinearGradient(left, top, right, bottom);
    paper.addColorStop(0, '#fffffffe'); paper.addColorStop(0.54, '#fffffffa'); paper.addColorStop(1, '#fffffff3');
    x.fillStyle = paper; x.shadowColor = '#000c'; x.shadowOffsetY = 3; x.shadowBlur = 7;
    x.fill(); x.shadowColor = 'transparent'; x.clip();
    x.save();
    x.translate(left, top);
    var width = right - left, height = bottom - top;
    x.fillStyle = x.createPattern(vellumGrain(), 'repeat'); x.fillRect(0, 0, width, height);
    if (!copy) { x.restore(); x.restore(); return; }
    var maxText = box.w - gutter * 2, type = Math.min(84, box.h * 0.40, maxText / 4.28);
    var split = copy.indexOf(' ');
    var heading = copy.slice(0, split), subhead = copy.slice(split + 1);
    var baseline = box.h * 0.56;
    var titleBaseline = baseline - 4;
    var titleInk = x.createLinearGradient(0, titleBaseline - type, 0, titleBaseline);
    titleInk.addColorStop(0, '#103d88'); titleInk.addColorStop(0.7, '#0044a5'); titleInk.addColorStop(1, '#133b78');
    x.fillStyle = titleInk;
    x.font = '700 ' + type + 'px "Times New Roman", Times, serif';
    centerNoteLine(x, heading, width, titleBaseline, maxText);
    var subSize = Math.min(31, box.h * 0.18, maxText / 11.6);
    x.fillStyle = '#141416';
    x.font = 'italic 700 ' + subSize + 'px "Space Grotesk", system-ui, sans-serif';
    centerNoteLine(x, subhead, width, baseline + subSize * 1.3 + 5, maxText);
    x.restore();
    x.restore();
  }

  const note = document.querySelector('.front__note');
  const canvas = note?.querySelector('canvas');
  const context = canvas?.getContext('2d');
  if (!context) return;
  const render = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawNote(context, note.getAttribute('aria-label'));
    canvas.hidden = false;
    note.querySelector('.front__note-fallback').hidden = true;
  };
  render();
  // The same paper, blank, for the other projects on the card.
  const blank = document.createElement('canvas');
  blank.width = canvas.width; blank.height = canvas.height;
  drawNote(blank.getContext('2d'), '');
  blank.toBlob(paper => { if (paper) document.documentElement.style.setProperty('--front-paper', `url("${URL.createObjectURL(paper)}")`); });
  document.fonts?.ready.then(render);
}());
