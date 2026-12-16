const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const output = process.env.ICE_SCREENSHOTS;
if (output) fs.mkdirSync(output, {recursive:true});

async function check(browser, mode) {
  const globe = mode.includes('globe'), mobile = mode.includes('mobile');
  const width = mobile ? 390 : 1150, height = mobile ? 780 : 720;
  const page = await browser.newPage({viewport:{width,height}, hasTouch:mobile});
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const snap = async name => {
    if (output) await page.screenshot({path:path.join(output, mode+'-'+name+'.png')});
  };
  const id = 'sheet-1858';
  const ready = async () => {
    await page.waitForFunction(() => window.rmEarthIce?.stats().projection);
    assert.equal(await page.evaluate(() => rmEarthIce.stats().projection),globe?'3d':'2d');
    if (globe) {
      const solid=await page.evaluate(()=>{
        const group=window.layer_countries_globe?._group?.children.find(x=>x.name==='rmMarineVector');
        const fill=group?.children[0];
        return rmEarthIce.stats().vector && group?.children.length===1 && !fill.material.map &&
          fill.material.uniforms.fillColor.value.getHex()===0xffffff && fill.geometry.attributes.position.count<500000;
      });
      assert.ok(solid,'Ice should use a single bounded white vector mesh without outlines');
    }
    assert.equal(await page.evaluate(() => document.querySelector('.rm-drainage-regions-row')?.nextElementSibling?.classList.contains('rm-ice-row')),true);
  };
  const select = async expected => {
    await page.waitForFunction(key => {
      const current = new URL(location.href).searchParams.get('ice');
      const panel = document.querySelector('.rm-ice-popup');
      return (key==='other' ? current && current!=='sheet-1858' : current===key)
        && (rmEarthIce.fitFeature()?.properties.id || null)===current && !!panel===!!current;
    },expected);
    await page.waitForTimeout(globe?1300:750);
  };
  const tap = (x,y) => mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const control = i => mobile?page.locator(['.rm-pop-zoom-fit:visible','.rm-pop-prev:visible','.rm-pop-next:visible','.rm-countries-globe-popup-close:visible'][i]).first():page.locator('.rm-expanded-sheet-action:visible').nth(i);
  try {
    await page.goto(base+'/earth?z=4&lat=73&lng=-42&v='+(globe?'1-':'')+'71-33',{waitUntil:'domcontentloaded'});
    await ready();
    await tap(width/2,height/2);
    await select(id);
    await snap('popup');
    await tap(width/2-125,height/2+145);
    await select(null);
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    await select(null);
    await tap(width/2,height/2);
    await select(id);
    const session = await page.context().newCDPSession(page);
    await session.send('Network.setCacheDisabled',{cacheDisabled:true});
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    await select(id);
    for (const [i,expected] of [[0,id],[2,'other'],[1,id],[3,null]]) {
      const button = control(i);
      if (mobile) await button.tap(); else await button.click();
      await select(expected);
      if (i===0) await page.waitForFunction(()=>Number(new URL(location.href).searchParams.get('z'))!==4);
    }
    await snap('closed');
    if (!mobile) {
      const toggle=page.locator('.rm-projection-docked button[aria-label="3D View"]:visible').last();
      for (const target of globe?['2d','3d']:['3d','2d']) {
        await toggle.click();
        await page.waitForFunction(t=>rmEarthIce.stats().projection===t &&
          (t!=='3d'||rmEarthIce.stats().vector),target);
        assert.equal(await page.evaluate(()=>RMLayers.activeEntry()?.key),'ice');
        // Headless tabs may remain visible in the background. Exercise the visibility handler explicitly.
        const retained=await page.evaluate(async()=>{
          const canvas=()=>document.querySelector('canvas[data-rm-vector-layer="ice"]');
          const texture=()=>window.layer_countries_globe?._group?.children.find(x=>x.name==='rmMarineVector');
          const before=canvas(),mesh=texture();
          Object.defineProperty(document,'hidden',{value:true,configurable:true});
          document.dispatchEvent(new Event('visibilitychange'));
          const kept=before?.isConnected && canvas()===before && mesh===texture();
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
          return kept && canvas()===before && mesh===texture();
        });
        assert.equal(retained,true);
        await snap('switch-'+target);
      }
    }
    assert.deepEqual(errors,[]);
    console.log(mode,'passed');
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,headless:true,args:['--enable-unsafe-swiftshader']});
  try {
    const modes=process.argv.slice(2);
    for(const mode of modes.length?modes:['flat','mobile','globe','mobileglobe']) await check(browser,mode);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
