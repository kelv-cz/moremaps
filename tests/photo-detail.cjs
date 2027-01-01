// Production regression check for the four shared photo panels.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const cases = [[74,'leaders','de'],[75,'animal','us'],[76,'landmark','fr'],[77,'plant','cz']];
(async () => {
  const browser = await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  for (const [layer,key,id] of cases) {
    const page = await browser.newPage({viewport:{width:1360,height:800}});
    const capture = state => page.screenshot({path:'photo-report/'+key+'-'+state+'.jpg'});
    try {
      const center = id==='us'?'lat=39&lng=-98&z=4':'lat=49&lng=11&z=5';
      await page.goto('https://www.moremaps.org/earth?'+center+'&v='+layer+'-33&'+key+'='+id,{waitUntil:'domcontentloaded'});
      const photo = page.locator('img.rm-pop-photo[data-rm-kind="img"]:visible').first();
      await photo.waitFor();
      await page.waitForFunction(()=>document.querySelector('img.rm-pop-photo')?.naturalWidth>0,null,{timeout:12000});
      const src = await photo.getAttribute('src');
      console.log(key,src);
      if(key==='plant' && src.startsWith('/data/national-plants/')) assert.match(src,/^\/data\/national-plants\/[a-f0-9]{24}\.webp$/);
      else assert.match(src,/^\/images\/fotomaps\/[a-z0-9-]+\.jpg$/i);
      assert.equal(await photo.getAttribute('data-rm-full'),src);
      await photo.evaluate(img=>img.decode());
      await capture('popup');
      await photo.click();
      const lb = page.locator('.rm-lightbox:visible').first();
      await lb.waitFor({timeout:8000});
      assert.ok(new URL(page.url()).searchParams.has('lb'));
      await page.reload({waitUntil:'domcontentloaded'});
      await lb.waitFor();
      await capture('restored');
      await page.keyboard.press('Escape');
      await lb.waitFor({state:'hidden',timeout:8000});
      await photo.waitFor({timeout:8000});
      await page.waitForFunction(()=>!new URLSearchParams(location.search).has('lb'),null,{timeout:5000});
      assert.equal(new URL(page.url()).searchParams.get(key),id);
      console.log('PASS',key);
    } catch (e) {
      console.error(key,e.message);
      await capture('failure').catch(()=>{});
      process.exitCode=1;
    } finally { await page.close(); }
  }
  await browser.close();
})().catch(e=>{console.error(e);process.exitCode=1;});
