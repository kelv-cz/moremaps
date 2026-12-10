const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const globe of [false,true])for(const narrow of [false,true]){
 test('flag fill '+(globe?'3D':'2D')+' '+(narrow?'mobile':'desktop'),async({page},info)=>{
  test.setTimeout(240000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261210-flag-fill-1')}catch{return false}},{timeout:120000}).toBe(true);
  await page.goto(base+'/earth?lat=48&lng=12&z=4&v='+(globe?'1-':'')+'33-5',{waitUntil:'domcontentloaded'});
  const fill=page.locator('.rm-flag-fill-toggle');
  if(narrow){const layers=page.getByRole('button',{name:'Map layers',exact:true});await expect(layers).toBeVisible({timeout:30000});await layers.click();}
  await expect(fill).toBeVisible({timeout:30000});
  const b=await fill.boundingBox(),r=await page.locator('.rm-earth-layer-choices .rm-countries-flags-row').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(r.x+r.width-2);expect(Math.abs(b.y-r.y)).toBeLessThan(12);
  await fill.click();await expect(fill).toHaveAttribute('aria-pressed','true');
  await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill?.stats().ready),{timeout:90000}).toBe(true);
  const stats=await page.evaluate(()=>window.rmEarthFlagFill.stats());expect(stats.loaded).toBeGreaterThan(150);
  console.log('Flag asset stats',JSON.stringify(stats));
  const rendered=()=>page.evaluate(globe=>{
   if(globe){const g=window.layer_countries_globe;const mesh=g?._group?.getObjectByName('rmFlagFillSphere');return !!mesh?.visible&&!!mesh.material.map.image.width;}
   const g=window.layer_earth_2d;return g?._earthVectorFrame?.includes(true)&&!!window.rmEarthFlagFill?.active()&&g._vectorTexture?.version>0;
  },globe);
  await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  await info.attach('flags',{body:await page.screenshot(),contentType:'image/png'});
  const stable=await page.evaluate(()=>window.rmEarthFlagFill.revision());await page.waitForTimeout(1200);expect(await page.evaluate(()=>window.rmEarthFlagFill.revision())).toBe(stable);
  await fill.click();await expect(fill).toHaveAttribute('aria-pressed','false');
  if(globe)await expect.poll(rendered).toBeFalsy();
  await fill.click();await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  expect(await page.evaluate(()=>window.rmEarthFlagFill.revision())).toBe(stable);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill?.active()&&window.rmEarthFlagFill?.ready()),{timeout:90000}).toBe(true);
  await expect.poll(rendered,{timeout:20000}).toBeTruthy();
  expect(errors).toEqual([]);
 });
}
