/* The check that runs before every deployment: do all maps open and work?
   Serves this checkout. Data and pictures that are not in the repository come
   from the live site. Run: node tests/smoke.cjs (needs playwright) */
const fs = require('fs'), http = require('http'), path = require('path'), { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), LIVE = 'https://www.moremaps.org', PORT = 8199, BASE = `http://127.0.0.1:${PORT}`;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', json: 'application/json', geojson: 'application/json', gz: 'application/gzip' };
const problems = [];

// Fast checks that need no browser.
const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
for (const file of files.filter(f => /^[^/]+\.js$/.test(f))) {
  try { execFileSync(process.execPath, ['--check', path.join(ROOT, file)], { stdio: 'pipe' }); }
  catch (error) { problems.push(`${file}: broken JavaScript\n${String(error.stderr).split('\n').slice(0, 5).join('\n')}`); }
}
for (const file of files.filter(f => /^[^/]+\.(js|css|html)$/.test(f)))
  if (/^(<{7} |>{7} )/m.test(fs.readFileSync(path.join(ROOT, file), 'utf8'))) problems.push(`${file}: unresolved merge conflict`);
if (problems.length) finish();

const cache = new Map();
async function live(url) {
  if (!cache.has(url)) cache.set(url, (async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        const answer = await fetch(LIVE + url, { signal: AbortSignal.timeout(30000) });
        if (answer.status >= 500 && attempt < 2) throw Error(String(answer.status));
        return { status: answer.status, type: answer.headers.get('content-type') || 'application/octet-stream', body: Buffer.from(await answer.arrayBuffer()) };
      } catch (error) { if (attempt >= 2) return { status: 502, type: 'text/plain', body: Buffer.from(String(error)) }; }
    }
  })());
  return cache.get(url);
}
const server = http.createServer(async (request, response) => {
  const name = decodeURIComponent(request.url.split('?')[0]), local = path.join(ROOT, path.normalize(name));
  const page = !/\.\w+$/.test(name), file = page ? path.join(ROOT, 'index.html') : local;
  if (file.startsWith(ROOT) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    response.writeHead(200, { 'content-type': TYPES[file.split('.').pop()] || 'application/octet-stream' });
    return response.end(fs.readFileSync(file));
  }
  const answer = await live(request.url);
  response.writeHead(answer.status, { 'content-type': answer.type }); response.end(answer.body);
});

const detail = name => {
  const panel = [...document.querySelectorAll('.rm-countries-globe-popup')].find(el => el.getClientRects().length);
  return !!panel && (panel.querySelector('.pop-title,h2,h3,b')?.textContent || '').includes(name);
};
const scene = () => [...document.querySelectorAll('#map canvas')].some(el => el.width > 200 && el.height > 200 && el.getClientRects().length);

// Two fingers moving apart on a phone must bring the map closer.
const pinch = async page => {
  const zoom = () => Number(new URL(page.url()).searchParams.get('z'));
  await page.waitForTimeout(4000);
  const touch = await page.context().newCDPSession(page), before = zoom();
  const send = (type, gap) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: gap ? [{ x: 187 - gap, y: 560, id: 1 }, { x: 187 + gap, y: 560, id: 2 }] : [] });
  await send('touchStart', 40);
  for (let gap = 50; gap <= 120; gap += 10) { await send('touchMove', gap); await page.waitForTimeout(40); }
  await send('touchEnd', 0);
  await page.waitForFunction(z => Number(new URL(location.href).searchParams.get('z')) > z + .5, before, { timeout: 15000 })
    .catch(() => { throw Error(`two fingers did not zoom the map (${before} to ${zoom()})`); });
};

// Switching Countries off must remove the borders together with the names,
// also while the map menu covers the layer buttons.
const countriesOff = async page => {
  const box = '.rm-countries-base-cb', failed = [];
  const state = () => page.evaluate(box => {
    const scene = window.layer_earth_2d, on = el => { const s = getComputedStyle(el); return s.visibility !== 'hidden' && s.display !== 'none'; };
    return { checked: document.querySelector(box).checked, borders: !!scene._vectorMesh.visible, names: scene._markers.some(on) };
  }, box);
  const click = selector => page.evaluate(s => document.querySelector(s).click(), selector);
  // The open map menu takes the place of the layer buttons.
  const shown = open => page.waitForFunction(open => document.querySelector('.rm-countries-base-row').getClientRects().length > 0 === open, open, { timeout: 15000 })
    .catch(() => { throw Error('the layer buttons did not ' + (open ? 'appear' : 'hide')); });
  const panel = async open => { await click('.rm-maps-control .mm-control-layers-toggle'); await shown(open); };
  const view = async globe => {
    await click(`.rm-countries-mode-btn[data-mode="${globe ? 'globe' : 'classic'}"]`);
    await page.waitForFunction(globe => map.hasLayer(window.layer_earth_2d) !== globe, globe, { timeout: 40000 });
  };
  const expect = async (wanted, step) => {
    await page.waitForTimeout(6000);
    const now = await state();
    if (now.checked !== wanted || now.borders !== wanted || now.names !== wanted) failed.push(`${step}: ${JSON.stringify(now)}`);
  };
  await page.waitForFunction(box => document.querySelector(box) && window.layer_earth_2d?._markers?.length && window.layer_earth_2d._vectorMesh.visible, box, { timeout: 60000 });
  await shown(true); await expect(true, 'start');
  await click(box); await expect(false, 'off');
  await panel(false); await view(true); await page.waitForTimeout(2000); await view(false); await expect(false, '3D and back, menu open');
  await panel(true); await expect(false, 'menu closed');
  await click(box); await expect(true, 'on');
  await click(box); await panel(false); await expect(false, 'off and menu at once');
  await panel(true); await click(box); await expect(true, 'on again');
  if (failed.length) throw Error('Countries: ' + failed.join('; '));
};

// name, address, steps after the map is up
const CASES = [
  ['Home page', '/', async page => {
    await page.fill('.rm-search-input', 'Spain'); await page.waitForSelector('.rm-search-result-button');
    await page.evaluate(() => { window.smokeSamePage = true; });
    await page.press('.rm-search-input', 'Enter'); await page.waitForFunction(detail, 'Spain', { timeout: 30000 });
    if (!await page.evaluate(() => window.smokeSamePage)) throw Error('the search loaded a new page');
  }],
  ['Earth detail', '/earth/egypt?lat=26&lng=30&z=4&v=37-33', page => page.waitForFunction(detail, 'Egypt', { timeout: 40000 })],
  ['Countries off', '/earth?lat=20&lng=13&z=2.5&v=37-33', countriesOff],
  ['Earth 3D', '/earth?z=3&lat=26&lng=11&v=1-37-33'],
  ['Flags', '/earth?lat=20&lng=0&z=2.7&v=5-33'],
  ['Biomes 3D', '/earth?z=3&lat=26&lng=11&v=1-84-33', page => page.waitForFunction(() => document.querySelectorAll('.rm-marine-label-layer>*').length > 5, null, { timeout: 40000 })],
  ['Time Zones', '/earth?lat=20&lng=0&z=2.7&v=61-33', page => page.waitForFunction(() => window.rmEarthTimeZones?.stats()?.ready, null, { timeout: 40000 })],
  ['Oceans 3D', '/earth?z=3&lat=26&lng=11&v=1-63-33', page => page.waitForFunction(() => window.rmEarthMarine?.stats()?.ready, null, { timeout: 40000 })],
  ['Map menu', '/earth', async page => {
    await page.click('.rm-maps-control .mm-control-layers-toggle'); await page.click('.rm-maps-control .rm-map-row:has-text("Moon")');
    await page.waitForFunction(() => location.pathname.startsWith('/moon'), null, { timeout: 30000 }); await page.waitForFunction(scene, null, { timeout: 40000 });
  }],
  ['Moon 3D', '/moon?g=1'], ['Mars', '/mars'], ['Solar System', '/solar'], ['Nearest Stars', '/stars'], ['Milky Way', '/milkyway'],
  ['Local Galaxies', '/local-group'], ['Laniakea', '/laniakea'], ['Universe', '/universe'], ['Universe 3D', '/universe?v=2'],
  ['Phone Earth', '/', pinch], ['Phone Solar System 3D', '/solar?v=2', pinch], ['Phone Stars 3D', '/stars?v=2', pinch], ['Phone Milky Way 3D', '/milkyway?v=2', pinch],
  ['Phone Local Galaxies 3D', '/local-group?v=2', pinch], ['Phone Laniakea 3D', '/laniakea?v=2', pinch], ['Phone Universe 3D', '/universe?v=2', pinch],
];

// The runner has no graphics card. These globes get it for themselves.
const HEAVY = /^(Earth|Biomes|Oceans) 3D$/;

async function run(browser, [name, url, steps]) {
  const context = await browser.newContext(/^Phone/.test(name) ? { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true } : { viewport: HEAVY.test(name) ? { width: 820, height: 560 } : { width: 1100, height: 700 } }), page = await context.newPage(), errors = [], missing = [];
  // Statistics and weather must neither count this visit nor decide it.
  await page.route(/googletagmanager|google-analytics|smartlook|rainviewer|matteason|open-meteo/, route => route.abort());
  page.on('pageerror', error => errors.push(String(error.stack || error).split('\n').slice(0, 3).join(' ')));
  page.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400 && /\.(js|css)$/.test(r.url().split('?')[0])) missing.push(`${r.status()} ${r.url().slice(BASE.length)}`); });
  try {
    // Not the load event: a globe goes on fetching tiles long after it is usable.
    await page.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(scene, null, { timeout: 90000 }).catch(() => { throw Error('the map did not appear'); });
    // An open detail covers the search, so it only has to exist.
    for (const control of ['.rm-maps-control', '.rm-search-input', '.rm-projection-docked']) await page.waitForSelector(control, { state: 'attached', timeout: 60000 });
    if (steps) await steps(page);
    // An empty map is a picture of one or two colours. Give it time to fill.
    let colours = 0;
    for (const end = Date.now() + 40000; colours < 12 && Date.now() < end;) {
      await page.waitForTimeout(1500);
      colours = await page.evaluate(async data => {
      const image = new Image(); image.src = data; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 100;
      const context = canvas.getContext('2d'); context.drawImage(image, image.width * .3, image.height * .2, image.width * .4, image.height * .55, 0, 0, 160, 100);
      const pixels = context.getImageData(0, 0, 160, 100).data, seen = new Set();
      for (let i = 0; i < pixels.length; i += 4) seen.add((pixels[i] >> 3) << 10 | (pixels[i + 1] >> 3) << 5 | pixels[i + 2] >> 3);
      return seen.size;
    }, 'data:image/png;base64,' + (await page.screenshot({ timeout: 60000 })).toString('base64'));
    }
    if (colours < 12) throw Error(`the map looks empty (${colours} colours)`);
    if (missing.length) throw Error('missing files: ' + missing.join(', '));
    if (errors.length) throw Error('script errors: ' + errors.join(' | '));
    return null;
  } catch (error) {
    fs.mkdirSync('smoke-report', { recursive: true });
    await page.screenshot({ path: `smoke-report/${name.replace(/\W+/g, '-')}.png` }).catch(() => {});
    return [error.message.split('\n')[0], ...missing.map(m => 'missing ' + m), ...errors].join('\n      ');
  } finally { await context.close(); }
}

function finish() {
  if (problems.length) { console.log('\nNOT DEPLOYED. Problems found:\n\n- ' + problems.join('\n- ')); process.exit(1); }
  console.log('\nAll maps work.'); process.exit(0);
}
(async () => {
  await new Promise(ready => server.listen(PORT, '127.0.0.1', ready));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), queue = CASES.filter(item => !HEAVY.test(item[0])), heavy = CASES.filter(item => HEAVY.test(item[0]));
  async function worker(queue) {
    for (let item; (item = queue.shift());) {
      const start = Date.now(); let problem = await run(browser, item), again = '';
      // One retry, so that a slow moment on the network does not stop a deployment.
      if (problem) { again = ' (second try)'; console.log(`retry ${item[0]}: ${problem}`); problem = await run(browser, item); }
      console.log(`${problem ? 'FAIL' : 'ok  '} ${item[0]} ${((Date.now() - start) / 1000).toFixed(0)} s${again}`);
      if (problem) problems.push(`${item[0]} (${item[1]}): ${problem}`);
    }
  }
  await Promise.all([worker(queue), worker(queue)]); await worker(heavy);
  await browser.close(); finish();
})().catch(error => { problems.push(String(error.stack || error)); finish(); });
