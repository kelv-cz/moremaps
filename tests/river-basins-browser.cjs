const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const base = 'http://127.0.0.1:8765';
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try {
    for(const [name,viewport,v,projection] of [['desktop 2D',{width:1280,height:800},'33-64','2d'],['mobile 2D',{width:390,height:844},'33-64','2d'],['desktop 3D',{width:1280,height:800},'1-33-64','3d']]){
      const page=await browser.newPage({viewport});
      const errors=[];page.on('pageerror',e=>errors.push(e.stack||String(e)));
      await page.addInitScript(()=>{window.__basinRouteTrace=[];for(const key of ['replaceState','pushState']){const fn=history[key];history[key]=function(...args){const previous=location.href;const result=fn.apply(this,args);if(previous!==location.href&&new URL(previous).searchParams.has('basin')&&!new URL(location.href).searchParams.has('basin'))window.__basinRouteTrace.push({previous,next:location.href,stack:new Error().stack});return result;};}});
      await page.goto(base+'/earth?v='+v+'&lat=-5&lng=-60&z=3&basin=3203',{waitUntil:'domcontentloaded',timeout:60000});
      try{
        await page.waitForFunction(mode=>{const s=window.rmEarthRiverBasins?.stats();return s?.ready&&s.projection===mode;},projection,{timeout:90000});
        const initial=await page.evaluate(()=>window.rmEarthRiverBasins.stats());
        assert.ok(initial.features>=1000&&initial.features<=2000,'expanded feature count');
        const gaps=await page.evaluate(()=>[[25,15],[24,46],[72,-40],[-25,134],[65,-105]].filter(([lat,lon])=>!window.rmEarthRiverBasins.pick(lat,lon)));
        assert.deepEqual(gaps,[],'previously uncovered continental interiors');
        assert.equal(initial.selected,'3203');
        if(projection==='3d'){assert.equal(initial.globeTexture,true);assert.equal(initial.vector,false);}
        const row=page.locator('.rm-river-basins-row');await row.waitFor({state:'attached'});
        assert.equal(await row.evaluate(el=>el.previousElementSibling?.classList.contains('rm-marine-row')),true);
        assert.equal(await row.evaluate(el=>{const a=getComputedStyle(el),b=getComputedStyle(el.previousElementSibling);return a.height===b.height&&a.borderRadius===b.borderRadius&&a.fontSize===b.fontSize;}),true,'shared menu styling');
        const popup=page.locator('.rm-river-basins-popup');
        await popup.waitFor({state:'visible',timeout:15000});
        assert.match(await popup.innerText(),/Amazon/i);
        assert.match(await popup.innerText(),/Atlantic/i);
        assert.equal(await popup.locator('.rm-pop-next').count(),1);
        await page.evaluate(()=>window.rmEarthRiverBasins.navigate(1));
        await page.waitForFunction(()=>window.rmEarthRiverBasins.stats().selected!=='3203');
        assert.ok(await page.evaluate(()=>window.rmEarthRiverBasins.stats().selected));
        await page.evaluate(()=>window.rmEarthRiverBasins.close());
        await page.waitForFunction(()=>!window.rmEarthRiverBasins.stats().selected);
        const legend=page.locator('.rm-earth-thematic-legend');
        await legend.waitFor({state:'attached',timeout:15000});
        assert.match(await legend.textContent(),/River Basins/);
        assert.equal(await page.evaluate(()=>new URLSearchParams(location.search).has('basin')),false);
        if(errors.length)throw Error(errors.join('\n'));
        await page.goto(base+'/earth?v='+v+'&lat=15&lng=0&z=2',{waitUntil:'domcontentloaded',timeout:60000});
        await page.waitForFunction(mode=>{const s=window.rmEarthRiverBasins?.stats();return s?.ready&&s.projection===mode;},projection,{timeout:90000});
        await page.waitForTimeout(1000);
        await page.screenshot({path:'basin-preview-'+projection+'-'+viewport.width+'.png',timeout:45000});
        if(name==='desktop 2D'||name==='desktop 3D')console.log('BASIN_PREVIEW_'+projection.toUpperCase()+'_B64='+ (await page.screenshot({type:'jpeg',quality:32,timeout:45000})).toString('base64'));
        console.log('PASS '+name+' '+JSON.stringify(initial));
      }catch(e){console.error('FAIL '+name,await page.evaluate(()=>({url:location.href,stats:window.rmEarthRiverBasins?.stats(),registry:window.RMLayers?.choiceIds(),routeTrace:window.__basinRouteTrace})),errors);await page.screenshot({path:'basin-failure-'+projection+'-'+viewport.width+'.png'});throw e;}
      finally{await page.close();}
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
