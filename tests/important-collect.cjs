/* Walks the live maps, opens what can be opened, and records which elements
   exist and which inline styles scripts give them. With a changed css.css in
   this checkout it also compares every computed style, old file against new.
   Run: node tests/important-collect.cjs <part> <parts> */
const fs = require('fs'), { chromium } = require('playwright');
const LIVE = 'https://www.moremaps.org', part = +process.argv[2], parts = +process.argv[3];
const paths = ['/', '/earth/egypt?lat=26&lng=30&z=4&v=37-33', '/earth?z=3&lat=26&lng=11&v=1-37-33', '/earth?lat=20&lng=0&z=2.7&v=5-33', '/earth?lat=20&lng=0&z=2.7&v=6-31',
  '/earth?lat=48&lng=15&z=5&v=4-33', '/earth?lat=20&lng=0&z=2.7&v=61-33', '/earth?z=3&lat=26&lng=11&v=1-63-33', '/earth?lat=20&lng=0&z=2.7&v=3-32', '/earth?lat=20&lng=0&z=3&v=69-31', '/earth?lat=20&lng=0&z=3&v=84-49',
  '/earth?lat=20&lng=0&z=3&v=90-34', '/earth?lat=26&lng=11&z=2&v=1-49-56-37', '/earth?lat=20&lng=0&z=3&v=36-37', '/cz/earth/poland?lat=52&lng=19&z=5&v=33-37', '/earth/poland?lat=52&lng=19&z=5&v=1-33-3',
  '/moon', '/moon?g=1', '/mars', '/mars?g=1', '/solar', '/solar?v=2', '/stars', '/stars?v=2', '/milkyway', '/milkyway?v=2', '/local-group', '/local-group?v=2', '/laniakea', '/laniakea?v=2', '/universe', '/universe?v=2', '/solar/mars', '/stars/sirius'];
const jobs = paths.flatMap(p => [[p, 0], [p, 1]]).filter((_, i) => i % parts === part);
const oldCss = fs.readFileSync('/tmp/before.css', 'utf8'), newCss = fs.readFileSync('css.css', 'utf8'), compare = oldCss !== newCss;
const RULES = JSON.parse(fs.readFileSync(__dirname + '/important-rules.json', 'utf8')), seenIds = new Set(), cover = new Map(), keepIds = new Map(), edgeIds = new Set();
const elements = new Map(), sheets = new Map(), differences = new Map(); let checked = 0;

const setup = RULES => { window.__RULES = RULES;
  const inline = window.__inline = new WeakMap();
  const note = el => { if (!el.style) return; let set = inline.get(el); if (!set) inline.set(el, set = new Set()); for (const p of el.style) if (!el.style.getPropertyPriority(p)) set.add(p); };
  new MutationObserver(list => { for (const m of list) { if (m.type === 'attributes') note(m.target); for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.style?.length) note(n); n.querySelectorAll('[style]').forEach(note); } } })
    .observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] });
  window.__seen = new Set();
  window.__collect = () => {
    const out = [];
    for (const el of document.querySelectorAll('*')) {
      if (/^(SCRIPT|STYLE|LINK|META|HEAD|TITLE)$/.test(el.tagName)) continue;
      const attrs = [...el.attributes].filter(a => !/^(style|d|points|transform|src|href|title|x|y|cx|cy|r|x1|x2|y1|y2|viewBox|alt|aria-label|aria-valuenow|aria-valuemin|aria-valuemax|srcset)$/.test(a.name) && a.value.length < 200)
        .map(a => [a.name, /^data-(?!mode|k|id|h|2d)/.test(a.name) && a.value.length > 40 ? '' : a.value]).sort((a, b) => a[0] < b[0] ? -1 : 1);
      const key = JSON.stringify([el.namespaceURI.includes('svg') ? 'svg:' + el.localName : el.localName, attrs, [...(inline.get(el) || [])].sort()]);
      if (!window.__seen.has(key)) { window.__seen.add(key); out.push(key); }
    }
    return out;
  };
  const cover = window.__cover = new Map(), cache = new Set(); let sent = new Set();
  window.__judge = () => {
    const at = new Map();
    const rules = window.__RULES; rules.forEach((rule, i) => { for (const [sel, spec, pe, soft] of rule.s) { let list; try { list = document.querySelectorAll(sel); } catch { continue; }
      for (const el of list) { let m = at.get(el); if (!m) at.set(el, m = new Map()); const k = pe + '|' + i, old = m.get(k); if (!old) m.set(k, [spec, spec, soft]); else { old[0] = Math.max(old[0], spec); old[1] = Math.min(old[1], soft ? 1e12 : spec); old[2] = old[2] && soft; } } } });
    const seen = [], keep = [], edges = [], say = (list, name, value) => { const k = name + value; if (!sent.has(k)) { sent.add(k); list.push(value); } };
    for (const [el, m] of at) {
      const inl = [...(inline.get(el) || [])], key = [...m].map(x => x.join(':')).join() + '#' + inl; if (cache.has(key)) continue; cache.add(key);
      const pes = new Map(); for (const [k, [spec, low, soft]] of m) { const [pe, i] = k.split('|'); if (!pes.has(pe)) pes.set(pe, []); for (const d of rules[i].d) pes.get(pe).push([d, spec, rules[i].r, soft ? null : low, rules[i].m]); }
      for (const [pe, ds] of pes) { const by = {}; for (const x of ds) for (const p in x[0][5]) (by[p] = by[p] || []).push(x);
        for (const [d, spec, range, , media] of ds) { if (!d[3] || d[2]) continue; const o = {};
          for (const p in d[5]) o[p] = by[p].filter(([c, , , low, cm]) => c !== d && low !== null && !c[6] && (cm === '' || cm === media) && (c[2] ? c[1] : c[1] > d[1] || c[1] === d[1] && (low - spec || c[4] - d[4]) > 0)).map(x => x[0][0]);
          const a = cover.get(d[0]); if (!a) cover.set(d[0], o); else for (const p in a) a[p] = a[p].filter(x => o[p].includes(x)); }
        for (const [d, spec, range] of ds) { if (!d[1] || !d[3] || d[2]) continue; say(seen, 's', d[0]); if (sent.has('k' + d[0])) continue;
          let why = ''; if (!pe && inl.some(p => p in d[5])) why = 'inline';
          if (!why) for (const p in d[5]) { for (const [c, cspec, cr] of by[p]) { if (c === d || c[2] && !c[1] || c[5][p] !== '' && c[5][p] === d[5][p] || Math.max(cr[0], range[0]) > Math.min(cr[1], range[1])) continue;
            const q = cspec - spec || c[4] - d[4]; if (!c[1] && q > 0) { why = 'beats ' + c[0]; break; } if (c[1] && (c[2] || q < 0)) say(edges, 'e', c[0] + ',' + d[0]); } if (why) break; }
          if (why) { sent.add('k' + d[0]); keep.push([d[0], why]); } } }
    }
    return { seen, keep, edges, cover: [...cover] };
  };
  window.__compare = (oldCss, newCss) => {
    let style = document.getElementById('rm-swap');
    if (!style) { const link = document.querySelector('link[href^="css.css"]'); style = document.createElement('style'); style.id = 'rm-swap'; link.replaceWith(style); }
    const still = document.createElement('style'); still.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; document.head.append(still);
    const all = [...document.querySelectorAll('body,body *')].filter(el => !/^(SCRIPT|STYLE|circle|path)$/.test(el.tagName)), out = [];
    const read = () => { const rows = []; for (const el of all) for (const pseudo of [null, '::before', '::after']) { const s = getComputedStyle(el, pseudo); if (pseudo && s.content === 'none') { rows.push(''); continue; } let row = []; for (const p of PROPS) row.push(s.getPropertyValue(p)); rows.push(row); } return rows; };
    const PROPS = [...getComputedStyle(document.body)].filter(p => !/^(transition|animation|perspective-origin|transform-origin|-webkit-locale)/.test(p));
    style.textContent = oldCss; const a = read(); style.textContent = newCss; const b = read(); style.textContent = oldCss; still.remove();
    a.forEach((row, i) => { if (row === '' && b[i] === '') return; PROPS.forEach((p, k) => { if ((row[k] ?? '') !== (b[i][k] ?? '')) { const el = all[i / 3 | 0]; out.push([p, el.localName + (el.id ? '#' + el.id : '') + '.' + String(el.getAttribute('class') || '').trim().replace(/\s+/g, '.'), i % 3, row[k], b[i][k]]); } }); });
    return { count: all.length, out: out.slice(0, 400) };
  };
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [path, phone] of jobs) {
    const started = Date.now(), context = await browser.newContext(phone ? { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true } : { viewport: { width: 1100, height: 700 } }), page = await context.newPage();
    let clicks = 0;
    const take = async () => {
      for (const key of await page.evaluate(() => __collect())) elements.set(key, 1);
      { const r = await page.evaluate(() => __judge()); r.seen.forEach(i => seenIds.add(i)); r.keep.forEach(([i, w]) => keepIds.set(i, w)); r.edges.forEach(e => edgeIds.add(e)); for (const [i, o] of r.cover) { const a = cover.get(i); if (!a) cover.set(i, o); else for (const p in a) a[p] = a[p].filter(x => o[p].includes(x)); } }
      if (compare) { const r = await page.evaluate(([a, b]) => __compare(a, b), [oldCss, newCss]); checked += r.count; for (const d of r.out) { const k = JSON.stringify(d.slice(0, 3)); if (!differences.has(k)) differences.set(k, [...d, path, phone]); } }
    };
    try {
      await page.route(/googletagmanager|google-analytics|smartlook|rainviewer|matteason/, r => r.abort());
      page.on('popup', p => p.close().catch(() => {})); page.on('dialog', d => d.dismiss().catch(() => {}));
      await page.addInitScript(setup, RULES); await page.goto(LIVE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForSelector('.rm-maps-control', { state: 'attached', timeout: 60000 }); await page.waitForTimeout(8000); await take().catch(() => page.waitForTimeout(4000).then(take));
      await page.fill('.rm-search-input', 'mar', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(900); await take();
      const done = new Set(), end = started + (compare ? 100000 : 75000);
      let empty = 0;
      while (Date.now() < end && clicks < 80) { try {
        const key = await page.evaluate(done => {
          const list = [...document.querySelectorAll('#map button,#map a,#map label,#map input[type=checkbox],#map [role=button],.rm-pop button,.rm-pop img')];
          for (const el of list) {
            if (!el.getClientRects().length || el.closest('.rm-map-row,[data-lang]') || /^https?:/.test(el.getAttribute('href') || '') && !/lightbox/.test(el.className) || /coffee/.test(el.className + el.innerHTML.slice(0, 200))) continue;
            const k = el.localName + '.' + String(el.getAttribute('class') || '').replace(/\b\S*(active|open|selected|hover|loading)\S*/g, '').trim() + '|' + (el.getAttribute('data-k') || el.getAttribute('data-id') || el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24);
            if (/marker|label/.test(k) && done.filter(d => /marker|label/.test(d)).length > 12) continue;
            if (!done.includes(k)) { el.click(); return k; }
          }
          return null;
        }, [...done]);
        if (!key) { if (++empty > 3) break; await page.waitForTimeout(2500); continue; } empty = 0; done.add(key); clicks++; await page.waitForTimeout(350);
        if (!compare || clicks % 4 === 0) await take();
      } catch (error) { if (!/context was destroyed|navigation/i.test(String(error))) throw error; await page.waitForLoadState('domcontentloaded').catch(() => {}); await page.waitForTimeout(4000); } }
      const text = await page.evaluate(() => [...document.styleSheets].map(s => { try { return [s.href ? s.href.replace(/.*\//, '').replace(/\?.*/, '') : '', s.href && /css\.css/.test(s.href) ? '' : [...s.cssRules].map(r => r.cssText).join('\n')]; } catch { return [s.href, '']; } }));
      let after = false; for (const [name, css] of text) { if (name === 'css.css') { after = true; continue; } if (css) sheets.set(css, [name, after]); }
    } catch (error) { console.log('  problem', path, String(error).split('\n')[0]); }
    console.log(path, phone ? 'phone' : 'wide', 'clicks', clicks, 'elements', elements.size, 'differences', differences.size, ((Date.now() - started) / 1000 | 0) + ' s', 'judged', seenIds.size, 'kept', keepIds.size); save(); await context.close();
  }
  save(); await browser.close(); process.exit(0);
})();
function save() {
  fs.mkdirSync('out', { recursive: true });
  fs.writeFileSync(`out/part-${part}.json`, JSON.stringify({ elements: [...elements.keys()], sheets: [...sheets].map(([css, [name, after]]) => ({ css, name, after })), differences: [...differences.values()], checked, cover: [...cover], seen: [...seenIds], keep: [...keepIds], edges: [...edgeIds].map(e => e.split(',').map(Number)) }));
}
// One stuck page must not hold up the rest.
setTimeout(() => { console.log('time is up'); save(); process.exit(0); }, 330000);
