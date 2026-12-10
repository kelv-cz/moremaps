const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const globe of [false,true])for(const narrow of [false,true]){
 test('flag fill '+(globe?'3D':'2D')+' '+(narrow?'mobile':'desktop'),async({page},info)=>{
  test.setTimeout(240000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261210-flag-render-fast-2')}catch{return false}},{timeout:120000}).toBe(true);
  await page.goto(base+'/earth?lat=48&lng=12&z=4&v='+(globe?'1-':'')+'33-5',{waitUntil:'domcontentloaded'});
  const fill=page.locator('.rm-flag-fill-toggle');
  if(narrow){const layers=page.getByRole('button',{name:'Map layers',exact:true});await expect(layers).toBeVisible({timeout:30000});await layers.click();}
  await expect(fill).toBeVisible({timeout:30000});
  const b=await fill.boundingBox(),r=await page.locator('.rm-earth-layer-choices .rm-countries-flags-row').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(r.x+r.width-2);expect(Math.abs(b.y-r.y)).toBeLessThan(12);
  expect(b.height).toBeGreaterThanOrEqual(28);
  const started=Date.now();await fill.click();await expect(fill).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill?.stats().ready),{timeout:90000}).toBe(true);
  const ratios=await page.evaluate(()=>{const api=window.rmEarthFlagFill,results=[];for(const [w,h] of [[5,100],[100,5],[40,40]])for(const c of [1,.5,.2]){const r=api.coverRect(0,0,w,h,3,2,c);results.push(Math.abs(r.w*c/r.h-1.5)<1e-10&&r.w>=w-1e-8&&r.h>=h-1e-8);}return results;});expect(ratios.every(Boolean)).toBe(true);
  const firstReadyMs=Date.now()-started;
  await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill.stats().assetsReady),{timeout:90000}).toBe(true);
  const stats=await page.evaluate(()=>window.rmEarthFlagFill.stats());expect(stats.loaded).toBeGreaterThan(150);
  console.log('Flag asset stats',JSON.stringify(stats));
  const rendered=()=>page.evaluate(globe=>{
   if(globe){const g=window.layer_countries_globe;const mesh=g?._group?.getObjectByName('rmFlagFillSphere');return !!mesh?.visible&&!!mesh.material.map.image.width;}
   const g=window.layer_earth_2d;return g?._earthVectorFrame?.includes(true)&&!!window.rmEarthFlagFill?.active()&&g._vectorTexture?.version>0;
  },globe);
  await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  const performanceCheck=await page.evaluate(globe=>{
   const g=globe?window.layer_countries_globe:window.layer_earth_2d;
   if(globe){
    const mesh=g._group.getObjectByName('rmFlagFillSphere'),tex=mesh.material.map,before=window.rmEarthFlagFill.stats().rasterizations;
    for(let i=0;i<20;i++)window.rmEarthFlagFill.syncGlobe(g);
    return {sameTexture:mesh.material.map===tex,noRasterization:before===window.rmEarthFlagFill.stats().rasterizations};
   }
   g._drawEarth();const x=g._flatCenter.x,p=g._ppu(),before=g.__rmFlagPaints,uploads=g._vectorTexture.version;
   for(let i=1;i<=20;i++){g._flatCenter.x=x+i/p;g._drawEarth();}
   g._flatCenter.x=x;g._drawEarth();
   return {sameTexture:g._vectorTexture.version===uploads,noRepaint:g.__rmFlagPaints===before,cacheHits:g.__rmFlagPanCacheHits};
  },globe);
  console.log('Flag pan rendering',JSON.stringify(performanceCheck));expect(performanceCheck.sameTexture).toBe(true);
  if(globe)expect(performanceCheck.noRasterization).toBe(true);else expect(performanceCheck.noRepaint).toBe(true);

  await expect.poll(()=>page.evaluate(globe=>{
    const g=globe?window.layer_countries_globe:window.layer_earth_2d;
    return globe?(g?._iconLabels||[]).filter(i=>i.el.getClientRects().length>0).length:(g?._markers||[]).length;
  },globe)).toBe(0);
  // Hit the interior of a country, not its former flag marker.
  const hit=await page.evaluate(globe=>{
    const g=globe?window.layer_countries_globe:window.layer_earth_2d;
    if(!globe){const lat=48.2,lon=16.37,z=-Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;const f=g._pickEarth({x:lon,z});return f?.properties?.name||null;}
    const v=g._labelVector(16.37,48.2).applyMatrix4(g._group.matrixWorld).project(g._camera),r=g._renderer.domElement.getBoundingClientRect();const hit=g._hitTest({clientX:r.left+(v.x+1)*r.width/2,clientY:r.top+(1-v.y)*r.height/2});return hit?.feature?.properties?.name||null;
  },globe);
  expect(hit).toMatch(/Austria/i);
  // Open the same existing flag detail used by polygon clicks and popup arrows.
  await page.evaluate(globe=>{
    const f=window.json_flags.features.find(f=>/^Austria$/i.test(f.properties.name));
    if(!f)throw Error('Missing Austria flag');
    if(globe){const g=window.layer_countries_globe,before=[g._rotX,g._rotY,g._zoom];g._openIconPopupForFeature(f,false,{x:300,y:300});if(before.some((v,i)=>v!==[g._rotX,g._rotY,g._zoom][i]))throw Error('Flag selection moved camera');}
    else window.layer_earth_2d.openFeature(f,'flags');
  },globe);
  await expect(page.locator('.rm-countries-globe-popup:visible').first()).toBeVisible();
  const outlined=()=>page.evaluate(globe=>{
    const g=globe?window.layer_countries_globe:window.layer_earth_2d;
    if(globe){const group=g.__rmCountryVector?.selection;return !!(group?.visible&&g.__rmFlagFillSelected&&group.children.some(o=>o.renderOrder>4.1&&o.material.uniforms?.centerColor?.value?.getHex()===0xffff00));}
    const f=g._activeFeature,c=g._vectorCanvas;if(!f||!c)return false;
    const px=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
    for(let i=0;i<px.length;i+=4)if(px[i]===255&&px[i+1]===255&&px[i+2]===0&&px[i+3]===255)return true;
    return false;
  },globe);
  await expect.poll(outlined,{timeout:15000}).toBe(true);
  await info.attach('selected-flag',{body:await page.screenshot(),contentType:'image/png'});
  await page.evaluate(globe=>{const g=globe?window.layer_countries_globe:window.layer_earth_2d;g._closePopup();},globe);
  await expect.poll(()=>page.evaluate(globe=>{const g=globe?window.layer_countries_globe:window.layer_earth_2d;return globe?!g.__rmCountryVector?.selection?.visible:!g._activeFeature;},globe),{timeout:15000}).toBe(true);

  await info.attach('flags',{body:await page.screenshot(),contentType:'image/png'});
  const stable=await page.evaluate(()=>window.rmEarthFlagFill.revision());await page.waitForTimeout(1200);expect(await page.evaluate(()=>window.rmEarthFlagFill.revision())).toBe(stable);
  // Selecting and closing a detail can close the mobile layers drawer.
  if(narrow&&!await fill.isVisible())await page.getByRole('button',{name:'Map layers',exact:true}).click();
  await expect(fill).toBeVisible({timeout:10000});
  await fill.click();await expect(fill).toHaveAttribute('aria-pressed','false');
  if(globe)await expect.poll(rendered).toBeFalsy();
  await fill.click();await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  expect(await page.evaluate(()=>window.rmEarthFlagFill.revision())).toBe(stable);
  const reloading=Date.now();
  await page.addInitScript(()=>{window.__flagFlash=[];let appeared=false;let begin=performance.now();function watch(){const b=document.querySelector('.rm-flag-fill-toggle');if(b){const visible=!!b.getClientRects().length&&getComputedStyle(b).visibility!=='hidden';if(visible)appeared=true;else if(appeared)window.__flagFlash.push('Fill disappeared');}const active=new URLSearchParams(location.search).get('v')?.split('-').includes('55');if(active&&Array.from(document.querySelectorAll('.rm-countries-globe-flag,.rm-earth-flat-marker:not(.rm-city-marker):not(.rm-countries-base-label):not(.rm-eez-base-label)')).some(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'))window.__flagFlash.push('Floating flag visible');if(performance.now()-begin<20000)requestAnimationFrame(watch);}requestAnimationFrame(watch);});
  await page.reload({waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill?.active()&&window.rmEarthFlagFill?.ready()),{timeout:90000}).toBe(true);
  await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  const warmReadyMs=Date.now()-reloading;console.log('Flag fill timing',JSON.stringify({globe,narrow,firstReadyMs,warmReadyMs}));
  expect(await page.evaluate(()=>window.__flagFlash||[])).toEqual([]);
  expect(errors).toEqual([]);
 });
}
