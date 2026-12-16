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
