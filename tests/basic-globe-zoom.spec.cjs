const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const narrow of [false,true])test('Basic Map globe retains complete texture while zooming '+(narrow?'mobile':'desktop'),async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-z5-artwork-1')}catch{return false}},{timeout:120000}).toBe(true);
 let release;const gate=new Promise(r=>release=r);let delayed=0;
 await page.route('**/tiles/osmblank-webp-20261208/0/**',async route=>{delayed++;await gate;await route.continue().catch(()=>{});});
 await page.goto(base+'/earth?lat=26&lng=11&z=2&v=1-33',{waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe;return !!(g?._container&&g._baseKey==='osm'&&g._baseGlobeMaterial?.map?.__rmOsmReady)}),{timeout:45000}).toBe(true);
 await page.evaluate(()=>{const g=window.layer_countries_globe;window.__basicZoomCheck={old:g._baseGlobeMaterial.map,bad:0,frames:0,stop:false};const monitor=()=>{const t=window.__basicZoomCheck;if(t.stop)return;t.frames++;if(!g._baseGlobeMaterial.map?.__rmOsmReady)t.bad++;requestAnimationFrame(monitor)};requestAnimationFrame(monitor);g.setViewLatLng(26,11,1,true);});
 try{
  await expect.poll(()=>delayed,{timeout:10000}).toBeGreaterThan(0);
  await page.waitForTimeout(1000);
  expect(await page.evaluate(()=>window.layer_countries_globe._baseGlobeMaterial.map===window.__basicZoomCheck.old)).toBe(true);
  await page.evaluate(()=>{const g=window.layer_countries_globe;g.setViewLatLng(26,11,2,true);g.setViewLatLng(26,11,1,true);});
  expect(await page.evaluate(()=>window.layer_countries_globe._baseGlobeMaterial.map===window.__basicZoomCheck.old)).toBe(true);
 }finally{release();}
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe,t=window.__basicZoomCheck;return g._baseGlobeMaterial.map!==t.old&&g._baseGlobeMaterial.map?.__rmOsmReady===true}),{timeout:30000}).toBe(true);
 for(const z of [2,1,2,1,3,4,3,2,1,2]){
  await page.evaluate(z=>{const g=window.layer_countries_globe;g.setViewLatLng(26,11,z,true);},z);
  await page.waitForTimeout(100);
 }
 const frames=await page.evaluate(()=>{const t=window.__basicZoomCheck;t.stop=true;return {frames:t.frames,bad:t.bad};});
 expect(frames.frames).toBeGreaterThan(0);expect(frames.bad).toBe(0);
 await info.attach('basic-map-final',{body:await page.screenshot(),contentType:'image/png'});
 console.log('Zoom frames',JSON.stringify(frames));
});

for(const narrow of [false,true])test('Earth globe street-level detail at z19 '+(narrow?'mobile':'desktop'),async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-z5-artwork-1')}catch{return false}},{timeout:120000}).toBe(true);
 const requested=new Set();page.on('request',r=>{if(/tile\.openstreetmap\.org\/19\//.test(r.url()))requested.add(r.url())});
 await page.goto(base+'/earth?lat=50.087&lng=14.421&z=14&v=1-33',{waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>!!window.layer_countries_globe?._container),{timeout:45000}).toBe(true);
 const center=await page.locator('.rm-countries-globe-layer canvas').first().boundingBox();
 if(!center)throw Error('Globe canvas missing');
 await page.mouse.move(center.x+center.width/2,center.y+center.height/2);
 for(let i=0;i<24;i++){await page.mouse.wheel(0,-120);await page.waitForTimeout(160);}
 await expect.poll(()=>page.evaluate(()=>Number(new URLSearchParams(location.search).get('z')))).toBe(19);
 const scale=await page.evaluate(()=>{const g=window.layer_countries_globe,h=g._container.clientHeight;return Math.log2(2*Math.PI*h*Math.cos(g._rotX)/(2*Math.tan(g._camera.fov*Math.PI/360)*(g._camera.position.z-1)*256))});
 expect(Math.abs(scale-19)).toBeLessThan(.02);
 await expect.poll(()=>requested.size,{timeout:30000}).toBeGreaterThan(0);
 await expect.poll(()=>page.evaluate(()=>window.layer_countries_globe.__rmTerrainTileMeshes?.filter(e=>e.mesh&&e.live).length||0),{timeout:45000}).toBeGreaterThan(0);
 await info.attach('street-detail',{body:await page.screenshot(),contentType:'image/png'});
 await page.reload({waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe;if(!g?._camera||!g._container)return 0;return Math.log2(2*Math.PI*g._container.clientHeight*Math.cos(g._rotX)/(2*Math.tan(g._camera.fov*Math.PI/360)*(g._camera.position.z-1)*256));}),{timeout:45000}).toBeCloseTo(19,1);
});

for(const narrow of [false,true])test('Basic Map exact integer zoom steps and reload '+(narrow?'mobile':'desktop'),async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-z5-artwork-1')}catch{return false}},{timeout:120000}).toBe(true);
 await page.goto(base+'/earth?lat=50.087&lng=14.421&z=1&v=1-33',{waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>!!window.layer_countries_globe?._container),{timeout:45000}).toBe(true);
 const box=await page.locator('.rm-countries-globe-layer canvas').first().boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
 const snapshot=()=>page.evaluate(()=>{const g=window.layer_countries_globe;if(!g?._camera||!g._container)return null;return {z:Number(new URLSearchParams(location.search).get('z')),scale:Math.log2(2*Math.PI*g._container.clientHeight*Math.cos(g._rotX)/(2*Math.tan(g._camera.fov*Math.PI/360)*(g._camera.position.z-1)*256)),state:g._zoom}});
 for(let z=2;z<=19;z++){
   await page.mouse.wheel(0,-120);
   await expect.poll(async()=>(await snapshot())?.z).toBe(z);
   if(z>=5)await expect.poll(async()=>Math.abs((await snapshot())?.scale-z)).toBeLessThan(.02);
 }
 for(let z=18;z>=1;z--){
   await page.mouse.wheel(0,120);
   await expect.poll(async()=>(await snapshot())?.z).toBe(z);
   if(z>=5)await expect.poll(async()=>Math.abs((await snapshot())?.scale-z)).toBeLessThan(.02);
 }
 await page.evaluate(()=>window.layer_countries_globe.setViewLatLng(50.087,14.421,12,true));
 await expect.poll(async()=>Math.abs((await snapshot())?.scale-12)).toBeLessThan(.02);
 const before=await snapshot();await page.reload({waitUntil:'domcontentloaded'});
 await expect.poll(async()=>Math.abs((await snapshot())?.scale-before.scale),{timeout:45000}).toBeLessThan(.02);
});

for(const narrow of [false,true])test('Real OSM overview starts at z2 '+(narrow?'mobile':'desktop'),async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-z5-artwork-1')}catch{return false}},{timeout:120000}).toBe(true);
 const requests=new Set();page.on('request',r=>{if(/(?:osm-globe-mid-20261207|tile\.openstreetmap\.org)\/2\//.test(r.url()))requests.add(r.url())});
 await page.goto(base+'/earth?lat=26&lng=11&z=2&v=1-33',{waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>{const g=window.layer_countries_globe;return g?._baseGlobeMaterial?.map?.__rmOsmSourceZoom}),{timeout:60000}).toBe(2);
 expect(requests.size).toBeGreaterThan(0);
 await page.evaluate(()=>window.layer_countries_globe.setViewLatLng(26,11,3,true));
 await expect.poll(()=>page.evaluate(()=>window.layer_countries_globe?._baseGlobeMaterial?.map?.__rmOsmSourceZoom),{timeout:60000}).toBe(3);
 await page.evaluate(()=>window.layer_countries_globe.setViewLatLng(26,11,1,true));
 await expect.poll(()=>page.evaluate(()=>window.layer_countries_globe?._baseGlobeMaterial?.map?.__rmOsmSourceZoom),{timeout:30000}).toBe(0);
});

for(const narrow of [false,true])test('Same z5 artwork from z2 '+(narrow?'mobile':'desktop'),async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-basic-z5-artwork-1')}catch{return false}},{timeout:120000}).toBe(true);
 await page.goto(base+'/earth?lat=26&lng=11&z=2&v=1-33-37',{waitUntil:'domcontentloaded'});
 const stats=()=>page.evaluate(()=>{const g=window.layer_countries_globe,a=g?.__rmTerrainTileMeshes||[];return {total:a.length,loaded:a.filter(e=>e.mesh&&e.z===5).length,other:a.filter(e=>e.z!==5).length,failed:a.filter(e=>e.failed).length};});
 for(const z of [2,3,4,5,2]){
   await expect.poll(()=>page.evaluate(()=>!!window.layer_countries_globe?._container),{timeout:45000}).toBe(true);
   await page.evaluate(z=>window.layer_countries_globe.setViewLatLng(26,11,z,true),z);
   await expect.poll(async()=>{const a=await stats();return a.total>0&&a.loaded===a.total&&a.other===0&&a.failed===0;},{timeout:60000}).toBe(true);
   console.log('z'+z,JSON.stringify(await stats()));
   await info.attach('z'+z,{body:await page.screenshot(),contentType:'image/png'});
 }
});
