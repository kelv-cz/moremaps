/* How soon does a map appear on a slow phone? Measures the live site, or this
   checkout with LOCAL=1. Run: node tests/start.cjs [address...] */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), LIVE = 'https://www.moremaps.org', runs = +(process.env.RUNS || 5), detail = process.env.DETAIL;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html' };
const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const url of process.argv.slice(2).length ? process.argv.slice(2) : ['/']) for (const local of process.env.BOTH ? [0, 1] : [+(process.env.LOCAL || 0)]) {
    const all = [];
    for (let run = 0; run < runs; run++) {
      const context = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }), page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
      await page.route(/googletagmanager|google-analytics|smartlook|rainviewer|matteason|open-meteo/, r => r.abort());
      if (local) await page.route(u => u.href.startsWith(LIVE), r => {
        const name = decodeURIComponent(new URL(r.request().url()).pathname), file = path.join(ROOT, /\.\w+$/.test(name) ? name : 'index.html');
        return fs.existsSync(file) && /\.(js|css|html)$/.test(file) ? r.fulfill({ body: fs.readFileSync(file), contentType: TYPES[file.split('.').pop()] }) : r.continue();
      });
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.CPU || 4) });
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 4e6 / 8, uploadThroughput: 1e6 / 8 });
      await page.addInitScript(() => {
        const mark = window.__mark = {}, once = key => { if (!mark[key]) mark[key] = Math.round(performance.now()); };
        window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => __long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
        const timer = setInterval(() => {
          if (document.querySelector('.rm-maps-control')?.offsetWidth) once('controls');
          const scene = [...document.querySelectorAll('#map canvas')].find(c => c.width > 200 && c.height > 200 && c.getClientRects().length); if (scene) once('scene');
          if (window.json_countries?.features?.length) once('countries');
          if ([...document.querySelectorAll('.rm-stars3d-tip,.rm-earth-flat-label,.rm-country-label-clickable,.rm-earth-flat-marker')].some(e => e.offsetWidth)) once('names');
        }, 25);
      });
      await page.goto(LIVE + url, { waitUntil: 'commit' });
      // The first moment the middle of the page is not one flat colour.
      let seen = 0; const start = Date.now();
      while (!seen && Date.now() - start < 30000) {
        const shot = (await page.screenshot({ type: 'jpeg', quality: 40, clip: { x: 60, y: 200, width: 250, height: 400 } }).catch(() => Buffer.alloc(0))).length;
        if (shot > 6000) seen = await page.evaluate(() => Math.round(performance.now())); else await page.waitForTimeout(60);
      }
      await page.waitForTimeout(2500);
      const result = await page.evaluate(() => ({ ...__mark, paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime), long: __long, list: performance.getEntriesByType('resource').map(r => [r.name.replace(/^https:\/\/(www\.)?moremaps\.org\//, '').replace(/\?.*/, '').slice(-60), Math.round(r.startTime), Math.round(r.responseStart), Math.round(r.responseEnd), Math.round(r.encodedBodySize / 1024), r.initiatorType]) }));
      result.map = seen; result.kB = result.list.reduce((a, r) => a + r[4], 0); all.push(result);
      if (errors.length) console.log('  errors:', errors.join(' | '));
      if (detail && run === runs - 1) { console.log('long tasks', JSON.stringify(result.long)); result.list.filter(r => r[1] < seen).forEach(r => console.log('  ' + r.join(' '))); }
      await context.close();
    }
    console.log(local ? 'new ' : 'live', url, Object.fromEntries(['paint', 'controls', 'countries', 'scene', 'map', 'names', 'kB'].map(k => [k, middle(all.map(r => r[k] || 99999))])));
  }
  await browser.close();
})();
