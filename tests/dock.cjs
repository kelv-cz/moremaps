/* How soon does a map appear on a slow phone? Compares two checkouts fairly:
   one HTTP/2 server, the same slowed line. Data that is not in the repository
   comes from the live site and is kept in memory.
   Run: BEFORE=/path/to/other/checkout node tests/start.cjs [address...] */
const fs = require('fs'), path = require('path'), http2 = require('http2'), zlib = require('zlib'), { execSync } = require('child_process'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), LIVE = 'https://www.moremaps.org', runs = +(process.env.RUNS || 5), detail = process.env.DETAIL;
const TYPES = { js: 'text/javascript', css: 'text/css', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', json: 'application/json', geojson: 'application/json' };
execSync('openssl req -x509 -newkey rsa:2048 -nodes -keyout /tmp/start-key.pem -out /tmp/start-cert.pem -days 2 -subj /CN=localhost', { stdio: 'pipe' });
const keep = new Map();
function serve(root, port) {
  http2.createSecureServer({ key: fs.readFileSync('/tmp/start-key.pem'), cert: fs.readFileSync('/tmp/start-cert.pem') }, async (request, response) => {
    const name = decodeURIComponent(request.url.split('?')[0]), file = path.join(root, /\.\w+$/.test(name) ? path.normalize(name) : 'index.html');
    const local = fs.existsSync(file) && fs.statSync(file).isFile(), key = local ? file : request.url;
    if (!keep.has(key)) keep.set(key, (async () => {
      let type, body, status = 200;
      if (local) { type = TYPES[file.split('.').pop()] || 'application/octet-stream'; body = fs.readFileSync(file); }
      else { const answer = await fetch(LIVE + request.url); status = answer.status; type = answer.headers.get('content-type') || ''; body = Buffer.from(await answer.arrayBuffer()); }
      return { status, type, body: /javascript|css|html|json|svg/.test(type) ? zlib.gzipSync(body) : body, gzip: /javascript|css|html|json|svg/.test(type) };
    })());
    const answer = await keep.get(key);
    response.writeHead(answer.status, { 'content-type': answer.type, 'content-length': answer.body.length, 'cache-control': 'max-age=600', ...(answer.gzip ? { 'content-encoding': 'gzip' } : {}) }); response.end(answer.body);
  }).listen(port, '127.0.0.1');
}
const versions = [...(process.env.BEFORE ? [['before', process.env.BEFORE, 8461]] : []), ['now', ROOT, 8462]];
versions.forEach(v => serve(v[1], v[2]));
const middle = list => list.sort((a, b) => a - b)[list.length >> 1];
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const url of process.argv.slice(2).length ? process.argv.slice(2) : ['/']) { const results = versions.map(() => []), controls = {};
    // The first round only fills the memory of the server.
    for (let run = -1; run < runs; run++) for (const [index, [label, , port]] of versions.entries()) {
      const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }), page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
      await page.route(/googletagmanager|google-analytics|smartlook|rainviewer|matteason|open-meteo/, r => r.abort());
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: +(process.env.CPU || 4) });
      await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 4e6 / 8, uploadThroughput: 1e6 / 8 });
      await page.addInitScript(() => {
        const mark = window.__mark = {}, once = key => { if (!mark[key]) mark[key] = Math.round(performance.now()); };
        performance.setResourceTimingBufferSize(3000);
        window.__gl = []; window.__fr = []; window.__dr = {};
        for (const P of [WebGLRenderingContext.prototype, window.WebGL2RenderingContext?.prototype].filter(Boolean)) {
          for (const n of ['texImage2D', 'texSubImage2D', 'generateMipmap', 'readPixels', 'linkProgram', 'bufferData']) { const f = P[n]; P[n] = function (...x) { const t = performance.now(), r = f.apply(this, x), d = performance.now() - t, i = x[x.length - 1], z = n === 'bufferData' ? (x[1]?.byteLength || x[1]) >> 10 : i?.width ? i.width + 'x' + i.height + ' ' + (i.constructor?.name || '') : x.length > 7 ? x[3] + 'x' + x[4] : ''; if (n !== 'bufferData' || z > 200) __gl.push([Math.round(t), n, z, Math.round(d)].join(' ')); return r; }; }
          for (const n of ['drawElements', 'drawArrays']) { const f = P[n]; P[n] = function (...x) { const k = Math.floor(performance.now() / 500) / 2; const o = __dr[k] = __dr[k] || [0, 0]; o[0]++; o[1] += n === 'drawElements' ? x[1] : x[2]; return f.apply(this, x); }; }
        }
        const tick = t => { __fr.push(Math.round(performance.now())); requestAnimationFrame(tick); }; requestAnimationFrame(tick); window.__long = []; new PerformanceObserver(l => l.getEntries().forEach(e => __long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
        const timer = setInterval(() => {
          if (document.querySelector('.rm-maps-control')?.offsetWidth) once('controls');
          const scene = [...document.querySelectorAll('#map canvas')].find(c => c.width > 200 && c.height > 200 && c.getClientRects().length); if (scene) once('scene');
          if (window.json_countries?.features?.length) once('countries');
          if ([...document.querySelectorAll('.rm-stars3d-tip,.rm-earth-flat-label,.rm-country-label-clickable,.rm-earth-flat-marker')].some(e => e.offsetWidth)) once('names');
        }, 25);
      });
      if (process.env.PROFILE) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start'); }
      await page.goto(`https://127.0.0.1:${port}` + url, { waitUntil: 'commit' });
      // The first moment the middle of the page is not one flat colour.
      let seen = 0; const start = Date.now();
      while (!seen && Date.now() - start < 15000) {
        const shot = (await page.screenshot({ type: 'jpeg', quality: 40, clip: { x: 60, y: 200, width: 250, height: 400 } }).catch(() => Buffer.alloc(0))).length;
        if (shot > 6000) seen = await page.evaluate(() => Math.round(performance.now())); else await page.waitForTimeout(60);
      }
      await page.waitForTimeout(5000);
      // SAME=1: once everything has loaded, both versions must offer the same controls.
      if (process.env.SAME) controls[label] = await page.evaluate(() => [...document.querySelectorAll('button,a,input,label')].map(e => { const r = e.getBoundingClientRect(); return [e.tagName, (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 30), e.checked, r.width && !e.closest('.rm-stars3d-layer,.mm-popup') ? [r.left, r.top, r.width].map(Math.round) : ''].join('|'); }).sort());
      // PROFILE=1: which functions the time went to, with everything they called.
      if (process.env.PROFILE && run === runs - 1) {
        const { profile } = await cdp.send('Profiler.stop'), nodes = new Map(profile.nodes.map(n => [n.id, n])), parent = new Map(), own = {}, total = {};
        profile.nodes.forEach(n => (n.children || []).forEach(c => parent.set(c, n.id)));
        const label = n => `${n.callFrame.url.split('/').pop().replace(/\?.*/, '') || '-'}:${n.callFrame.lineNumber + 1} ${n.callFrame.functionName}`;
        profile.samples.forEach((id, i) => { const ms = profile.timeDeltas[i] / 1000, seen = new Set(); own[label(nodes.get(id))] = (own[label(nodes.get(id))] || 0) + ms; for (let n = id; n; n = parent.get(n)) { const l = label(nodes.get(n)); if (!seen.has(l)) { seen.add(l); total[l] = (total[l] || 0) + ms; } } });
        for (const [title, list] of [['OWN', own], ['TOTAL', total]]) Object.entries(list).sort((a, b) => b[1] - a[1]).slice(0, 34).forEach(([l, ms]) => console.log(title, Math.round(ms), l));
      }
      const result = await page.evaluate(() => ({ ...__mark, paint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime), long: __long, list: performance.getEntriesByType('resource').map(r => [r.name.replace(/^https:\/\/(www\.)?moremaps\.org\/|^https:\/\/127\.0\.0\.1:\d+\//, '').replace(/\?.*/, '').slice(-60), Math.round(r.startTime), Math.round(r.responseStart), Math.round(r.responseEnd), Math.round(r.encodedBodySize / 1024), r.initiatorType]) }));
      { const state = () => page.evaluate(async () => { const m = document.getElementById('map'), q = x => !!m.querySelector(x), b = m.querySelector('.mm-bottom.mm-left'); let frame = 0; await Promise.race([new Promise(r => requestAnimationFrame(() => { frame = 1; r(); })), new Promise(r => setTimeout(r, 1500))]); return { now: Math.round(performance.now()), dock: m.classList.contains('rm-mobile-earth-dock-active'), late: rmTailLate, frame, hidden: document.visibilityState, w: innerWidth, mq: matchMedia('(max-width:790px)').matches, body: document.body.className, map: m.className, dockIn: q('.rm-mobile-earth-dock'), layers: q('.rm-planet-lighting-control'), bases: q('.rm-earth-basemaps-control'), list: q('.mm-top.mm-left .rm-maps-control > .mm-control-layers-list'), maps: m.querySelector('.rm-maps-control')?.outerHTML.slice(0, 260), bottom: b && [...b.children].map(e => e.className.slice(0, 60)), t: performance.getEntriesByType('resource').filter(r => /earth-globe-options|mobile-map-menu|keyboard|photo-4096/.test(r.name)).map(r => r.name.split('/').pop().slice(0, 18) + ' ' + Math.round(r.startTime) + '-' + Math.round(r.responseEnd)) }; });
        const a = await state(); console.log('DOCK', url, run, a.dock ? 'ok ' + a.t.slice(-1) : 'FAILED ' + JSON.stringify(a)); if (!a.dock || run < 2) console.log('GL', JSON.stringify(await page.evaluate(() => ({ gl: __gl, dr: __dr, gaps: __fr.map((t, i) => [t, (__fr[i + 1] || performance.now()) - t]).filter(x => x[1] > 300).map(x => x.map(Math.round)) })))); if (!a.dock) { await page.waitForTimeout(8000); console.log('DOCK later', JSON.stringify(await state()), errors.join(' | ')); } }
      result.photo = result.list.find(r => /photo-2048/.test(r[0]))?.[3];
      result.map = seen; result.kB = result.list.reduce((a, r) => a + r[4], 0); if (run >= 0) results[index].push(result);
      if (errors.length) console.log('  errors:', errors.join(' | '));
      if (detail && run === runs - 1 && label === 'now') { console.log('long tasks', JSON.stringify(result.long)); result.list.filter(r => r[1] < seen).forEach(r => console.log('  ' + r.join(' '))); }
      await context.close();
    }
    if (process.env.SAME && controls.before) {
      const lost = controls.before.filter(x => !controls.now.includes(x)), added = controls.now.filter(x => !controls.before.includes(x));
      console.log('SAME', url, controls.before.length, controls.now.length, 'lost', JSON.stringify(lost.slice(0, 8)), 'added', JSON.stringify(added.slice(0, 8)));
    }
    versions.forEach(([label], index) => console.log('RESULT', label, url, JSON.stringify(Object.fromEntries(['paint', 'controls', 'countries', 'scene', 'map', 'names', 'photo', 'kB'].map(k => [k, middle(results[index].map(r => r[k] || 99999))])))));
  }
  await browser.close(); process.exit();
})();
