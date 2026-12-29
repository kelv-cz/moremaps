const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [n, u, w] of [['cz', '/cz/', 375]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: 760 } })).newPage(), e = []; p.on('pageerror', x => e.push(String(x).slice(0, 160)));
    await p.goto('https://www.moremaps.org' + u, { waitUntil: 'commit' }); await p.waitForTimeout(11000);
    const f = p.frames().find(f => f !== p.mainFrame() && /moremaps/.test(f.url())) || p.mainFrame();
    console.log('LIVE', n, JSON.stringify(await f.evaluate(() => { const r = performance.getEntriesByType('resource'), t = x => Math.round(r.find(e => e.name.includes(x))?.startTime || 0); return { late: window.rmTailLate, countries: t('countries.js'), options: t('earth-globe-options.js'), keyboard: t('keyboard.js'), layers: window.RMLayers?.all?.().length, buttons: [...document.querySelectorAll('button')].filter(e => e.offsetWidth).length }; })), 'errors', e.join(' | ') || 'none');
    for (const f of p.frames()) console.log('LIVE frame', f.url(), await f.evaluate(() => JSON.stringify([location.href, document.baseURI, performance.getEntriesByType('navigation')[0]?.name])));
    console.log('LIVE outer', (await (await p.request.get('https://www.moremaps.org/cz/')).text()).slice(0, 6000).replace(/\n/g, '~'));
    await p.screenshot({ path: `shots/${n}.png` });
  }
  await b.close();
})();
