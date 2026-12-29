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
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); fs.mkdirSync('shots', { recursive: true });
  for (const [name, w, h, dpr, view] of [['desk', 1280, 800, 1, 'z=3&lat=40&lng=11'], ['desk2', 1280, 800, 2, 'z=3&lat=40&lng=11'], ['near', 1280, 800, 1, 'z=3.9&lat=48&lng=11'], ['tiles', 1280, 800, 1, 'z=4.6&lat=48&lng=11'], ['phone', 375, 812, 2, 'z=3&lat=26&lng=11'], ['pole', 900, 800, 1, 'z=3&lat=80&lng=0']])
    for (const [label, , port] of versions) {
      const page = await (await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: w, height: h }, deviceScaleFactor: dpr })).newPage(), errors = []; page.on('pageerror', e => errors.push(String(e).slice(0, 150)));
      await page.addInitScript(() => performance.setResourceTimingBufferSize(4000));
      await page.goto(`https://127.0.0.1:${port}/earth?${view}&v=1-37-33`, { waitUntil: 'commit' }); await page.waitForTimeout(16000);
      const g = await page.evaluate(() => { const l = performance.getEntriesByType('resource'), by = {}; l.forEach(r => { const k = r.name.replace(/^https:\/\/[^/]+\//, '').replace(/\?.*/, '').replace(/\/\d+\/\d+(\.\w+)?$/, '/N'); by[k] = by[k] || [0, 0]; by[k][0]++; by[k][1] += r.encodedBodySize / 1024; }); return { kB: Math.round(l.reduce((a, r) => a + r.encodedBodySize, 0) / 1024), pic: window.rmEarthPicture?.width, d: window.layer_countries_globe?._camera?.position.z, top: Object.entries(by).filter(x => x[1][1] > 40).sort((a, b) => b[1][1] - a[1][1]).slice(0, 12).map(x => x[0] + ' ' + x[1][0] + 'x ' + Math.round(x[1][1])) }; });
      console.log('SHOT', name, label, JSON.stringify(g), errors.join('|'));
      await page.screenshot({ path: `shots/${name}-${label}.jpg`, type: 'jpeg', quality: 88, timeout: 60000 }).catch(e => console.log('no shot', String(e).slice(0, 80))); await page.context().close();
    }
  await browser.close(); process.exit();
})();
