const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const narrow of [false,true])test('Basic Map globe retains complete texture while zooming '+(narrow?'mobile':'desktop'),async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-no-flash-1')}catch{return false}},{timeout:120000}).toBe(true);
 let release;const gate=new Promise(r=>release=r);let delayed=0;
 await page.route('**/tiles/osmblank-webp-20261208/0/**',async route=>{delayed++;await gate;await route.continue().catch(()=>{});});
 await page.goto(base+'/earth?lat=26&lng=11&z=2&v=1-33',{waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe;return !!(g?._container&&g._baseKey==='osm'&&g._baseGlobeMaterial?.map?.__rmOsmReady)}),{timeout:45000}).toBe(true);
 await page.evaluate(()=>{const g=window.layer_countries_globe;window.__basicZoomCheck={old:g._baseGlobeMaterial.map,bad:0,frames:0,stop:false};const monitor=()=>{const t=window.__basicZoomCheck;if(t.stop)return;t.frames++;if(!g._baseGlobeMaterial.map?.__rmOsmReady)t.bad++;requestAnimationFrame(monitor)};requestAnimationFrame(monitor);g.setViewLatLng(26,11,1,true);g._render();});
 try{
  await expect.poll(()=>delayed,{timeout:10000}).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(()=>window.layer_countries_globe._baseGlobeMaterial.map===window.__basicZoomCheck.old)).toBe(true);
  await page.evaluate(()=>{const g=window.layer_countries_globe;g.setViewLatLng(26,11,2,true);g._render();g.setViewLatLng(26,11,1,true);g._render();});
  expect(await page.evaluate(()=>window.layer_countries_globe._baseGlobeMaterial.map===window.__basicZoomCheck.old)).toBe(true);
 }finally{release();}
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe,t=window.__basicZoomCheck;return g._baseGlobeMaterial.map!==t.old&&g._baseGlobeMaterial.map?.__rmOsmReady===true}),{timeout:30000}).toBe(true);
 for(const z of [2,1,2,1,3,4,3,2,1,2]){
  await page.evaluate(z=>{const g=window.layer_countries_globe;g.setViewLatLng(26,11,z,true);g._render();},z);
  await page.waitForTimeout(100);
 }
 const frames=await page.evaluate(()=>{const t=window.__basicZoomCheck;t.stop=true;return {frames:t.frames,bad:t.bad};});
 expect(frames.frames).toBeGreaterThan(0);expect(frames.bad).toBe(0);
 await info.attach('basic-map-final',{body:await page.screenshot(),contentType:'image/png'});
 console.log('Zoom frames',JSON.stringify(frames));
});
