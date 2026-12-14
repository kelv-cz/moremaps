const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const preview = process.env.DRAINAGE_PREVIEW === '1';

const root = path.join(__dirname, '..');
const scripts = ['earth-globe-options.js', 'route-identity.js', 'view-state-isolation.js'];
const points = [[-4,-60],[23,79],[31,105],[65,110],[-75,20],[55,49],[40,66],[12,16],[42,87],[0,0]];
const regions = ['atlantic','indian','pacific','arctic','southern','caspian','aral','chad','other',null];

function release(mode, lat, lng, variant = false, picked = '') {
  const values = mode === '3d' ? ['1','33','64'] : ['33','64'];
  if (variant) values.push('67');
  const query = new URLSearchParams({v:values.join('-'),lat,lng,z:'4'});
  if (picked) query.set('drainage',picked);
  return `${base}/earth?${query}`;
}

async function expectRegion(page, mode, selection) {
  await page.waitForFunction(([projection,selected])=>{
    const current=window.RMLayers?.activeEntry();
    const s=current?.api?.stats();
    return current?.key==='drainage-regions'&&s?.ready&&s.features===9&&s.projection===projection&&s.selected===selected;
  },[mode,selection],{timeout:85000});
}

async function test(browser, mode, width) {
  const page = await browser.newPage({viewport:{width,height:850},locale:'en-US'});
  try {
    if (preview) {
      for (const script of scripts) await page.route(`**/${script}?*`,route=>route.fulfill({path:path.join(root,script)}));
      await page.route('**/data/drainage-regions.geojson?*',route=>route.fulfill({path:path.join(root,'data','drainage-regions.geojson')}));
    }
    await page.goto(release(mode,55,49),{waitUntil:'domcontentloaded',timeout:65000});
    if (!preview) {
      const src=await page.locator('script[src*="earth-globe-options.js"]').getAttribute('src');
      assert.match(src,/20261214-drainage-regions-1/);
    }
    const button=page.getByRole('button',{name:'Drainage Regions',exact:true});
    const layers=page.getByRole('button',{name:'Map layers',exact:true});
    async function openLayers() {
      if (width<500 && !(await button.isVisible())) await layers.click();
      await button.waitFor({state:'visible',timeout:30000});
    }
    await openLayers();
    assert.equal(await button.evaluate(el=>el.previousElementSibling.classList.contains('rm-basin-countries-toggle')),true);
    await button.click();
    await expectRegion(page,mode,'');
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.evaluate(samples=>samples.map(([lat,lon])=>window.rmEarthDrainageRegions.pick(lat,lon)),points),regions);
    const legend = page.locator('.rm-earth-thematic-legend');
    const legendRow=legend.getByText('Other endorheic basins',{exact:true});
    await legendRow.waitFor({state:'attached',timeout:20000});
    if (width<500 && await layers.getAttribute('aria-expanded')==='true') await layers.click();

    const canvas=page.locator('.rm-earth-marine-canvas');
    async function clickMapCenter() {
      const rect=await canvas.boundingBox();
      assert.ok(rect);
      await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
    }
    const popup=page.locator('.rm-drainage-regions-popup');
    await clickMapCenter();
    await expectRegion(page,mode,'caspian');
    await popup.waitFor({state:'visible'});
    assert.match(await popup.innerText(),/Caspian Sea/);
    assert.match(await popup.innerText(),/km²/);
    await popup.getByRole('button',{name:'Zoom to polygon',exact:true}).filter({visible:true}).first().click();
    await expectRegion(page,mode,'caspian');
    await popup.getByRole('button',{name:'Next',exact:true}).filter({visible:true}).first().click();
    await page.waitForFunction(()=>new URLSearchParams(location.search).get('drainage')!=='caspian');
    const next=new URL(page.url()).searchParams.get('drainage');
    assert.ok(next);

    await page.reload({waitUntil:'domcontentloaded'});
    await expectRegion(page,mode,next);
    const cdp=await page.context().newCDPSession(page);
    await Promise.all([page.waitForEvent('domcontentloaded',{timeout:65000}),cdp.send('Page.reload',{ignoreCache:true})]);
    await expectRegion(page,mode,next);
    await popup.waitFor({state:'visible'});

    await page.goto(release(mode,0,-25,true,'caspian'),{waitUntil:'domcontentloaded'});
    await expectRegion(page,mode,'caspian');
    await popup.waitFor({state:'visible'});
    await clickMapCenter();
    await expectRegion(page,mode,'');
    assert.equal(await popup.count(),0);
    await page.reload({waitUntil:'domcontentloaded'});
    await expectRegion(page,mode,'');
    assert.equal(await popup.count(),0);

    const projection=page.locator('.rm-projection-docked .rm-countries-mode-btn:visible,.rm-earth-projection-btn:visible').last();
    await projection.click();
    await expectRegion(page,mode==='2d'?'3d':'2d','');
    await openLayers();
    await button.click();
    await page.waitForFunction(()=>window.RMLayers?.activeEntry()?.key==='river-basins');
    assert.equal(new URL(page.url()).searchParams.get('drainage'),null);
    console.log(`PASS ${mode} ${width}px`);
  } finally {
    await page.close();
  }
}

(async()=>{
  const browser=await chromium.launch({
    executablePath:process.env.CHROMIUM_PATH,
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined,
    args:['--no-sandbox','--ignore-certificate-errors','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
  });
  try {
    const results=await Promise.allSettled([test(browser,'2d',1280),test(browser,'3d',390)]);
    for (const result of results) if(result.status==='rejected') throw result.reason;
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
