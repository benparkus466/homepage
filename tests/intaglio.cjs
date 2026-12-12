// After python build.py, run with Node and Playwright Chromium available:
// node --test tests/intaglio.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require('playwright');

test('Intaglio processes, plate exports and matching targets', async t => {
  const root = path.resolve(__dirname, '../public/intaglio');
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--disable-gpu']});
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Exercise the built page with its real samples, including the inline worker, offline.
  const server = require('node:http').createServer(async (req, res) => {
    if (!/^\/(samples\/[a-z-]+\.jpg)?$/.test(req.url)) return res.writeHead(404).end();
    try {
      const file = await fs.readFile(path.join(root, req.url === '/' ? 'index.html' : req.url));
      res.setHeader('Content-Type', req.url === '/' ? 'text/html; charset=utf-8' : 'image/jpeg');
      res.end(file);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await page.route('https://**', route => route.abort());
  await page.goto('http://127.0.0.1:' + server.address().port + '/');
  async function ready() {
    await page.waitForFunction(() => !document.querySelector('#pngBtn').disabled && document.querySelector('#busy').hidden);
    return page.evaluate(() => {
      const c = document.querySelector('#out');
      const bytes = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let hash = 0;
      for (let i = 0; i < bytes.length; i += 104) hash = (31*hash + bytes[i] + 3*bytes[i+1] + 5*bytes[i+2]) >>> 0;
      return hash;
    });
  }
  async function open(mode) {
    await page.click('#processes a[href="#' + mode + '"]');
    await page.waitForSelector('#processes a[aria-current="page"][href="#' + mode + '"]');
    return ready();
  }
  async function download(format) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#' + format + 'Btn')]);
    const bytes = await fs.readFile(await file.path());
    if (format === 'png') {
      assert.equal(bytes.subarray(1,4).toString(), 'PNG');
      return bytes;
    }
    else {
      const svg = bytes.toString();
      assert.match(svg, /<svg /);
      assert.doesNotMatch(svg, /NaN|Infinity|<image/);
      return svg;
    }
  }
  const before = await ready();
  await page.check('#weighted');
  const accented = await ready();
  assert.notEqual(accented, before);
  await page.selectOption('#cadence','0');
  assert.notEqual(await ready(), accented);
  await page.uncheck('#weighted');
  assert.equal(await ready(), before);
  await page.click('#addType');
  await page.fill('#typeContent', '서울 & <Print>\n2026');
  const label = page.locator('#lettering text').first();
  const bounds = await label.boundingBox();
  const x = bounds.x + bounds.width/2, y = bounds.y + bounds.height/2;
  await page.mouse.move(x,y);
  await page.mouse.down();
  await page.mouse.move(x+20,y-35,{steps:5});
  await page.mouse.up();
  assert(+await page.inputValue('#typeX') > .5);
  await page.click('#duplicateType');
  await page.fill('#typeContent','Copy');
  assert.equal(await page.locator('#lettering text').count(),3);
  await page.click('#removeType');
  const labelled = await download('svg');
  assert.match(labelled, /서울 &amp; &lt;Print&gt;/);
  assert.doesNotMatch(labelled, />Copy</);
  const withType = await download('png');
  await page.click('#removeType');
  const plain = await download('png');
  assert(!withType.equals(plain));
  assert.equal(await ready(),before);
  await page.click('[data-ink="violet"]');
  assert.notEqual(await ready(), before);
  assert.match(await download('svg'), /#552877/i);

  assert.deepEqual(await page.locator('#processes a').evaluateAll(links => links.map(link => link.hash)),
    ['#engrave','#halftone','#dither','#munker']);
  await open('halftone');
  const screen = await download('svg');
  for (const id of 'CMYK') assert(screen.includes('id="' + id + '"'));
  await page.selectOption('#res', '2000');
  assert(await page.isDisabled('#svgBtn'));
  await ready();
  assert.equal(await page.getAttribute('#pitch', 'min'), '8');
  await page.selectOption('#res', '1000');

  const proofs = new Set([await open('dither')]);
  for (const method of ['atkinson','bayer']) {
    await page.selectOption('#diffusion', method);
    proofs.add(await ready());
  }
  assert.equal(proofs.size, 3);
  await download('svg');

  await open('munker');
  assert(await page.isHidden('#cmpBtn'));
  const circles = [...(await download('svg')).matchAll(/<circle [^>]*fill="(#[0-9a-f]+)"/ig)];
  assert.equal(circles.length, 2);
  assert.equal(circles[0][1], circles[1][1]);
  await page.setInputFiles('#file', path.join(root,'samples/pomeranian.jpg'));
  await page.waitForFunction(() => document.querySelector('#target').value === 'photo');
  await page.check('#unmask');
  await ready();
  assert(await page.isHidden('#svgBtn'));
  await download('png');
  assert(await page.evaluate(() => {
    const c = document.querySelector('#out'), w = c.width, h = c.height;
    const data = c.getContext('2d').getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) {
      const start = 4*w*y;
      for (let i = start; i < start + 2*w; i++) if (data[i] !== data[i+2*w]) return false;
    }
    return true;
  }));
  await page.setViewportSize({width:390, height:844});
  await page.reload();
  await ready();
  assert.equal(await page.inputValue('#target'), 'photo');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.click('#processes a[href="#engrave"]');
  await page.waitForSelector('#engraveControls:visible');
  await ready();
  await checkHighlights(page, ready, download);
  assert.deepEqual(errors, []);
});

// Check a pure white stripe bounded by dark areas, in both raster and vector output.
async function checkHighlights(page, ready, download) {
  const testImage = '<svg xmlns="http://www.w3.org/2000/svg" width="700" height="150"><rect width="700" height="150" fill="#555"/><rect x="200" width="300" height="150" fill="white"/></svg>';
  await page.setInputFiles('#file', {name:'white-stripe.svg', mimeType:'image/svg+xml', buffer: Buffer.from(testImage)});
  await page.waitForFunction(() => document.querySelector('#src').textContent === 'white-stripe.svg');
  async function settings(params) {
    await page.evaluate(values => {
      for (const [key,val] of Object.entries(values)) {
        const el = document.getElementById(key);
        if (typeof val === 'boolean') el.checked = val;
        else el.value = val;
        el.dispatchEvent(new Event('input', {bubbles:true}));
      }
    }, params);
    await ready();
  }
  await settings({res:'700', frame:'none', cross:false, dots:false, angle:0, mode:'straight',
    spacing:2.5, hair:0, cut:0, amp:0, tamp:0, outline:false, custom0:'#000000',custom1:'#ffffff'});
  const inkColumns = () => page.evaluate(() => {
    const c = document.querySelector('#out');
    const w = c.width, h = c.height;
    const data = c.getContext('2d').getImageData(0,0,w,h).data;
    let count = 0;
    for (let x = 0; x < w; x++) {
      for (let i = x*4; i < data.length; i += 4*w) {
        if (data[i] < 250) { count++; break; }
      }
    }
    return {count, w};
  });
  const svgRibbons = async () => {
    const svg = await download('svg');
    const body = svg.match(/<path fill="#000000" d="([^"]+)"/);
    assert(body);
    return body[1].split('M').length - 1;
  };
  const full = await inkColumns();
  assert.equal(full.count, full.w);
  assert.equal(await svgRibbons(), 60);
  await settings({weighted:true, cadence:'3', edgeWeight:.65});
  assert.equal((await inkColumns()).count, full.w);
  assert.equal(await svgRibbons(), 60);
  await settings({weighted:false});
  await settings({continuous:false});
  assert((await inkColumns()).count < full.w * .8);
  assert.equal(await svgRibbons(), 120);
  await settings({continuous:true, mode:'clean', cut:.4, hair:.35});
  assert.equal((await inkColumns()).count, full.w);
  await settings({mode:'hedcut'});
  assert(await page.isHidden('#continuous'));
}
