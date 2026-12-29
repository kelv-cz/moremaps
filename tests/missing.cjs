/* Which files does the live site ask for that are not on the server?
   The server answers a missing file with the home page and status 200, so a
   picture or script that arrives as HTML is a missing one.
   Opens every map and layer in 2D and 3D, then asks for every path written in
   the code and in the data. Run: node tests/missing.cjs (needs playwright) */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process'), { chromium } = require('playwright');
const ROOT = path.join(__dirname, '..'), LIVE = 'https://www.moremaps.org';
const EXT = 'webp|png|jpe?g|svg|gif|ico|json|geojson|bin|gz|js|css|woff2?|glb|mp3|mp4';
const isFile = new RegExp(`\\.(${EXT})$`, 'i'), missing = new Map(), foreign = new Map(), data = new Map();
const note = (map, key, where) => { if (!map.has(key)) map.set(key, new Set()); map.get(key).add(where); };
async function pool(list, size, work) { const queue = [...list]; await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await work(queue.shift()); })); }

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const watch = (page, where) => page.on('response', async response => {
    const url = new URL(response.url()), type = response.headers()['content-type'] || '', status = response.status();
    if (!/^https?:$/.test(url.protocol)) return;
    if (!/(^|\.)moremaps\.org$/.test(url.host)) { if (status >= 400) note(foreign, `${status} ${url.host}${url.pathname.replace(/\d+/g, 'N')}`, where()); return; }
    if (isFile.test(url.pathname) && (status >= 400 || /text\/html/.test(type))) note(missing, url.pathname, where());
    else if (/^\/data\/.*\.(js|json|geojson)$/.test(url.pathname) && !data.has(url.pathname)) { data.set(url.pathname, ''); data.set(url.pathname, await response.text().catch(() => '')); }
  });
  const first = await browser.newPage(); watch(first, () => '/');
  await first.goto(LIVE + '/earth?lat=20&lng=0&z=2.7&v=5-33', { waitUntil: 'domcontentloaded' }); await first.waitForTimeout(9000);
  const layers = await first.evaluate(() => RMLayers.all().map(e => ({ id: String(e.id), param: e.selectionParam || 'v', key: e.key, of: e.variantOf ? String(RMLayers.get(e.variantOf)?.id || '') : '', detail: !!e.detailOf })));
  const base = await first.evaluate(() => [...new Set(RMLayers.choiceIds().map(String))]); await first.close();
  const ids = new Set(base), urls = [];
  layers.filter(e => !e.detail).forEach(e => ids.add(e.id));
  for (const id of ids) for (const globe of ['', '1-']) urls.push(`/earth?lat=30&lng=15&z=3&v=${globe}${id}${/^3[1-9]$/.test(id) ? '-37' : '-33'}`);
  for (const e of layers) if (e.param !== 'v') urls.push(`/earth?lat=30&lng=15&z=3&v=${e.of || e.id}-33&${e.param}=${e.id}`);
  for (const map of ['solar', 'stars', 'milkyway', 'local-group', 'laniakea', 'universe', 'moon', 'mars']) urls.push(`/${map}`, `/${map}?v=2`);
  for (const id of [1, 2, 3, 4, 5, 6, 7, 8, 9]) urls.push(`/moon?v=${id}`, `/mars?v=${id}`, `/moon?g=1&v=${id}`, `/mars?g=1&v=${id}`);
  urls.push('/', '/cz/', '/credits.html', '/moon?g=1', '/mars?g=1', '/earth/egypt?lat=26&lng=30&z=4&v=37-33', '/earth/prague?v=4-33');
  console.log('layers', layers.length, 'addresses', urls.length);
  let done = 0; const stop = Date.now() + 14 * 60000;
  await pool(urls, 4, async url => {
    if (Date.now() > stop) return; done++;
    const context = await browser.newContext({ viewport: { width: 900, height: 640 } }), page = await context.newPage(); watch(page, () => url);
    await page.route(/googletagmanager|google-analytics|smartlook/, r => r.abort());
    await page.goto(LIVE + url, { waitUntil: 'domcontentloaded', timeout: 40000 }).catch(e => console.log('  did not open', url, String(e).slice(0, 80)));
    await page.waitForTimeout(6000); await context.close().catch(() => {});
  });
  await browser.close(); console.log('opened', done, 'of', urls.length);

  // Paths written in the code and the data. Joined pieces ('...' + 'x.png') are left out.
  const texts = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(f => /^[^/]+\.(js|css|html)$/.test(f)).map(f => [f, fs.readFileSync(path.join(ROOT, f), 'utf8')]).concat([...data]);
  const paths = new Map(), find = new RegExp(`(\\+\\s*)?["'\`(]((?:https://(?:www\\.)?moremaps\\.org)?/?[\\w%.-]+(?:/[\\w%.-]+)*\\.(?:${EXT}))(\\?[^"'\`)\\s]*)?["'\`)]`, 'gi');
  for (const [file, text] of texts) for (const m of text.matchAll(find)) {
    const name = m[2].replace(/^https:\/\/(www\.)?moremaps\.org/, '');
    if (m[1] || name.startsWith('.') || !(name.includes('/') || m[3])) continue;
    note(paths, '/' + name.replace(/^\//, ''), file);
  }
  console.log('paths in code and data', paths.size, 'data files read', data.size);
  await pool([...paths.keys()], 6, async name => {
    try { const r = await fetch(LIVE + name, { method: 'HEAD', signal: AbortSignal.timeout(20000) }); if (r.status >= 400 || /text\/html/.test(r.headers.get('content-type') || '')) paths.get(name).forEach(f => note(missing, name, 'written in ' + f)); }
    catch (e) { console.log('  no answer', name); }
  });
  const show = (title, map) => { console.log(`== ${title}: ${map.size}`); [...map].sort().forEach(([k, w]) => console.log(`MISS ${k} | ${w.size}x | ${[...w].slice(0, 4).join(' , ')}`)); };
  show('missing on the server', missing); show('errors from other servers', foreign);
})();
