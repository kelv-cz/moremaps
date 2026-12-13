const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
const info=page=>page.evaluate(()=>window.rmEarthTimeZones?.stats());
const projection=async(page,mode)=>{
 await expect.poll(async()=>{const s=await info(page);return s?.ready&&s?.landReady&&s?.projection===mode&&s?.source?.oceans;},{timeout:45000,intervals:[300,700,1200]}).toBe(true);
 await expect.poll(()=>page.evaluate(()=>new URLSearchParams(location.search).get('v')?.split('-').includes('61'))).toBe(true);
};
const openChoices=async page=>{
 const row=page.locator('.rm-timezones-row');
 if(!await row.isVisible()){
  const toggle=page.locator('.rm-mobile-earth-dock-toggle:visible').first();
  if(await toggle.count())await toggle.click();
 }
 await expect(row).toBeVisible({timeout:15000});
};
const hardReload=async page=>{
 const c=await page.context().newCDPSession(page);await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});
 try{await page.reload({waitUntil:'domcontentloaded'});}finally{await c.send('Network.setCacheDisabled',{cacheDisabled:false});await c.detach();}
};
for(const narrow of [false,true])for(const initial of ['2d','3d']){
 test('Time Zones '+initial+' '+(narrow?'narrow':'wide'),async({page},testInfo)=>{
  test.setTimeout(180000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});page.on('response',r=>{if(/earth-globe-options\.js|timezones\.geojson/.test(r.url()))console.log('ASSET',r.status(),r.url())});
  try{
   await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('earth-globe-options.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes')}catch{return false}},{timeout:120000,intervals:[3000]}).toBe(true);
   const v=(initial==='3d'?'1-':'')+'33-37';
   await page.goto(base+'/earth?v='+v+'&lat=26&lng=11&z=3',{waitUntil:'domcontentloaded'});
   await expect.poll(()=>page.evaluate(()=>!!window.rmEarthTimeZones),{timeout:30000}).toBe(true);
   expect((await info(page)).ready).toBe(false);
   await openChoices(page);
   const row=page.locator('.rm-timezones-row');
   expect(await row.evaluate(e=>e.previousElementSibling?.classList.contains('rm-countries-coats-row'))).toBe(true);
   await row.click();
   await projection(page,initial);
   await expect(page.locator('.rm-timezones-card')).toHaveCount(0);
   await expect.poll(async()=> (await info(page))?.labels?.length||0,{timeout:15000}).toBeGreaterThan(0);
   const labels=(await info(page)).labels;
   expect(new Set(labels.map(x=>x.offset)).size).toBe(labels.length);
   if(initial==='2d'){expect(new Set(labels.filter(x=>x.kind==='parallel').map(x=>x.y)).size).toBeLessThanOrEqual(1);const expectedY=await page.evaluate(()=>{const g=window.layer_earth_2d;return g._container.clientHeight/2+(-Math.asinh(Math.tan(Math.PI/6))*180/Math.PI-g._flatCenter.z)*g._ppu();});for(const l of labels.filter(x=>x.kind==='parallel'))expect(Math.abs(l.y-expectedY)).toBeLessThan(2);}
   expect(labels.every(x=>['parallel','interior'].includes(x.kind))).toBe(true);
   for(const l of labels)expect(l.text).toMatch(/^(?:0|[+−]\d{1,2}(?::\d{2})?)$/);
   await expect.poll(()=>page.locator('.rm-timezones-country-label:visible').count(),{timeout:15000}).toBeGreaterThan(0);
   expect(await page.locator('.rm-timezones-country-label:visible').evaluateAll(els=>els.every(e=>getComputedStyle(e).pointerEvents==='none'&&!e.classList.contains('rm-earth-selected-label')))).toBe(true);
   await expect.poll(async()=> (await info(page))?.countryOutlines,{timeout:15000}).toBe(true);
   await page.mouse.move( Math.round((await page.viewportSize()).width/2), Math.round((await page.viewportSize()).height/2));
   await expect(page.locator('.rm-tz-hover')).toHaveCount(0);
   const state=await info(page);
   expect(state.landOpacity).toBe(1);expect(state.oceanOpacity).toBe(1);
   const palette=await page.evaluate(()=>[-300,-240,-180,-120,0,60,120,180,240,480].map(m=>window.rmEarthTimeZones.palette(m)));
   expect(palette).toEqual([{land:'#a3b7b9',ocean:'#cfdbdb'},{land:'#c9d089',ocean:'#dbe0c3'},{land:'#e6c98c',ocean:'#f3e3c6'},{land:'#e1a880',ocean:'#f1d2bc'},{land:'#c9d089',ocean:'#dbe0c3'},{land:'#e6c98c',ocean:'#f3e3c6'},{land:'#e1a880',ocean:'#f1d2bc'},{land:'#a3b7b9',ocean:'#cfdbdb'},{land:'#c9d089',ocean:'#dbe0c3'},{land:'#c9d089',ocean:'#dbe0c3'}]);expect(state.features).toBeGreaterThan(50);expect(state.offsets).toBeGreaterThan(25);
   await expect.poll(async()=>{const s=await info(page);return s?.hiddenInternalEdges>0&&s?.boundaries>0;},{timeout:15000}).toBe(true);
   expect(await page.evaluate(()=>document.querySelectorAll('.rm-countries-base-cb:checked,.rm-countries-eez-cb:checked,.rm-countries-capitals-cb:checked,.rm-countries-flags-cb:checked,.rm-countries-coats-cb:checked').length)).toBe(0);
   const checks=await page.evaluate(()=>{
    const api=window.rmEarthTimeZones;
    const cases=[[50.08,14.44,'Europe/Prague'],[40.71,-74.00,'America/New_York'],[27.7172,85.324,'Asia/Kathmandu'],[28.61,77.21,'Asia/Kolkata'],[55.75,37.62,'Europe/Moscow'],[39.90,116.40,'Asia/Shanghai'],[-33.86,151.21,'Australia/Sydney'],[-36.85,174.76,'Pacific/Auckland'],[0,-150,'Etc/GMT+10']];
    return cases.map(([lat,lng,want])=>{const found=api.pick(lat,lng);return {lat,lng,found,actual:found?api.offset(found):null,expected:api.offset(want)};});
   });
   for(const c of checks){expect(c.found,JSON.stringify(c)).toBeTruthy();expect(c.actual,JSON.stringify(c)).toBe(c.expected);}
   const paint=await page.evaluate(()=>{
    const c=document.querySelector('.rm-earth-timezones-canvas');if(!c||!c.width||!c.height)return false;
    const mode=window.rmEarthTimeZones.stats().projection;
    let source=c;
    if(mode==='3d'){const g=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&map.hasLayer(g)&&g._group?.getObjectByName('rmTimeZonesVector'));const v=g?._group.getObjectByName('rmTimeZonesVector');return !!v&&v.children.length>10&&v.children.every(o=>!o.material.map&&o.material.opacity===1)&&!g._group.getObjectByName('rmTimeZonesSphere');}
    if(!source)return false;
    const d=source.getContext('2d').getImageData(0,0,source.width,source.height).data;
    let colors=new Set(),painted=0,land=0,ocean=0;for(let i=0;i<d.length;i+=4*97)if(d[i+3]>35){painted++;if(d[i+3]===255)land++;else if(d[i+3]<250)ocean++;colors.add([d[i],d[i+1],d[i+2]].join(','));}
    return painted>50&&colors.size>=5&&land/painted>.95;
   });
   expect(paint).toBe(true);
   if(narrow){
    const toggle=page.locator('.rm-mobile-earth-dock-toggle:visible').first();
    if(await row.isVisible()&&await toggle.count())await toggle.click();
   }
   const canvas=page.locator('.rm-earth-timezones-canvas');
   const rect=await canvas.boundingBox();expect(rect).toBeTruthy();
   await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);
   await expect.poll(async()=>Boolean((await info(page))?.selected),{timeout:15000}).toBe(true);
   const selected=(await info(page)).selected;
   if(initial==='3d'){await expect.poll(async()=> (await info(page))?.vectorSelection).toBe(true);const widths=await page.evaluate(()=>{const g=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&map.hasLayer(g));return g._group.getObjectByName('rmTimeZonesVectorSelection').children.map(o=>o.material.uniforms.radius.value);});expect(widths).toEqual([2.5]);}
   const popup=page.locator('.rm-timezones-popup');
   await expect(popup).toBeVisible();
   await expect(popup.locator('.pop-wrap[data-rm-type="timezone"]')).toBeVisible();
   await expect(popup.locator('[data-tz-clock]')).toHaveText(/^\d{2}:\d{2}$/);
   await expect(popup.locator('[data-tz-capitals]')).not.toBeEmpty();
   await expect(popup.locator('a[href*="en.wikipedia.org/wiki/UTC"]')).toHaveCount(1);
   await expect(popup.locator('.rm-pop-prev')).toHaveCount(1);
   await expect(popup.locator('.rm-pop-next')).toHaveCount(1);
   await expect.poll(()=>popup.evaluate((el,n)=>el.classList.contains(n?'rm-mobile-detail-sheet':'rm-popup-docked'),narrow)).toBe(true);
   expect(new URL(page.url()).searchParams.get('tz')).toBe(selected);
   const fitState=()=>page.evaluate(()=>{
     const api=window.rmEarthTimeZones, f=api.fitFeature(),s=api.stats(),q=new URLSearchParams(location.search);
     return {utc:f?.properties.utc,parts:f?.geometry.coordinates.length||0,selected:s.selected,lat:Number(q.get('lat')),lng:Number(q.get('lng')),z:Number(q.get('z'))};
   });
   const clickControl=async selector=>{
     const direct=popup.locator(selector+':visible').first();
     if(await direct.count())return direct.click();
     const labels={'.rm-pop-zoom-fit':'Zoom to polygon','.rm-pop-next':'Next','.rm-pop-prev':'Previous'};
     await popup.getByRole('button',{name:labels[selector],exact:true}).filter({visible:true}).first().click({timeout:15000});
   };
   const before=await fitState();expect(before.parts).toBeGreaterThan(0);
   await clickControl('.rm-pop-zoom-fit');
   await expect.poll(async()=>{const v=await fitState();return [v.lat,v.lng,v.z].some((x,i)=>Math.abs(x-[before.lat,before.lng,before.z][i])>.0001);},{timeout:15000}).toBe(true);
   const fitted=await fitState();
   await clickControl('.rm-pop-next');
   await expect.poll(async()=>{const v=await fitState();return v.utc!==fitted.utc&&v.parts>0&&[v.lat,v.lng,v.z].some((x,i)=>Math.abs(x-[fitted.lat,fitted.lng,fitted.z][i])>.0001);},{timeout:15000}).toBe(true);
   await clickControl('.rm-pop-prev');
   await expect.poll(async()=>(await fitState()).utc,{timeout:15000}).toBe(fitted.utc);
   const restored=await fitState();
   await expect.poll(async()=>{const q=await fitState();return Math.abs(q.lng-fitted.lng)<.1&&Math.abs(q.lat-fitted.lat)<.1;},{timeout:15000}).toBe(true);
   await page.screenshot({path:testInfo.outputPath('timezones-'+initial+'.png')});
   await page.reload({waitUntil:'domcontentloaded'});await projection(page,initial);expect((await info(page)).selected).toBe(restored.selected);
   await hardReload(page);await projection(page,initial);expect((await info(page)).selected).toBe(restored.selected);
   const other=initial==='2d'?'3d':'2d';
   const btn=page.locator('.rm-projection-docked .rm-countries-mode-btn:visible').last();await expect(btn).toBeVisible({timeout:15000});await btn.click();
   await projection(page,other);
   await expect.poll(async()=> (await info(page))?.countryOutlines,{timeout:15000}).toBe(true);
   await expect.poll(()=>page.locator('.rm-timezones-country-label:visible').count(),{timeout:15000}).toBeGreaterThan(0);
   expect((await info(page)).selected).toBe(restored.selected);
   await assertEmptyClickCloses(page,other,'timezones','tz');
   await openChoices(page);await page.locator('.rm-countries-base-row').click();
   await expect.poll(()=>page.evaluate(()=>window.rmEarthTimeZones.active())).toBe(false);
   await expect(page.locator('.rm-earth-timezones-canvas')).toHaveCount(0,{timeout:10000});
   expect(new URL(page.url()).searchParams.get('tz')).toBeNull();
   expect(new URL(page.url()).searchParams.get('v').split('-')).toContain('37');
   expect(errors).toEqual([]);
  }finally{await testInfo.attach('javascript-errors',{body:JSON.stringify(errors,null,2),contentType:'application/json'});}
 });
}

 test('Isolated fractional offsets have interior labels in Asia',async({page})=>{
  test.setTimeout(180000);await page.setViewportSize({width:1440,height:900});
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('earth-globe-options.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes')}catch{return false}},{timeout:120000}).toBe(true);
  await page.goto(base+'/earth?v=33-61&lat=28&lng=77&z=4',{waitUntil:'domcontentloaded'});
  await projection(page,'2d');
  await expect.poll(async()=>{const l=(await info(page))?.labels||[];return l.some(x=>x.offset===330);},{timeout:30000}).toBe(true);
  await expect(page.locator('.rm-timezones-card')).toHaveCount(0);
  await page.screenshot({path:test.info().outputPath('asia-interior.png')});
 });

// Exercise real map input on an unoccupied point, not the close API.
async function assertEmptyClickCloses(page, mode, kind, param){
 const canvas=page.locator(kind==='marine'?'.rm-earth-marine-canvas':'.rm-earth-timezones-canvas');
 const popup=page.locator(kind==='marine'?'.rm-marine-popup':'.rm-timezones-popup');
 const url=new URL(page.url());url.searchParams.set('z',mode==='3d'?'-3':'0');url.searchParams.set('lat','26');url.searchParams.set('lng','11');
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await expect(popup).toBeVisible({timeout:90000});await expect(canvas).toHaveCount(1);
 const pos=await page.evaluate(({mode,kind})=>{
  const g=mode==='2d'?window.layer_earth_2d:[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x&&map.hasLayer(x));
  if(!g?._container)return null;const r=g._container.getBoundingClientRect();
  const api=kind==='marine'?window.rmEarthMarine:window.rmEarthTimeZones;
  for(let y=r.top+60;y<r.bottom-30;y+=24)for(let x=r.left+60;x<r.right-30;x+=24){
   const el=document.elementFromPoint(x,y);if(!el||!g._container.contains(el)||el.closest('button,a,input,select,label,.mm-control,.rm-countries-globe-popup,.rm-popup-docked,.rm-mobile-detail-sheet,.rm-lightbox,.leaflet-control'))continue;
   let ll=null;
   if(mode==='2d'){const p=g._ppu(),lon=g._flatCenter.x+(x-r.left-r.width/2)/p,latY=g._flatCenter.z+(y-r.top-r.height/2)/p;if(Math.abs(lon)<=180&&Math.abs(latY)<=180)ll={lng:lon,lat:Math.atan(Math.sinh(-latY*Math.PI/180))*180/Math.PI};}
   else if(g._latLngFromEvent)ll=g._latLngFromEvent({clientX:x,clientY:y});
   else{const rr=g._renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((x-rr.left)/rr.width*2-1,1-(y-rr.top)/rr.height*2),g._camera);const p=ray.ray.clone().applyMatrix4(new THREE.Matrix4().copy(g._group.matrixWorld).invert()).intersectSphere(new THREE.Sphere(new THREE.Vector3(),1),new THREE.Vector3());if(p)ll={lat:Math.asin(p.y)*180/Math.PI,lng:((Math.atan2(p.z,-p.x)*180/Math.PI)%360+360)%360-180};}
   if(!ll||!api.pick(ll.lat,ll.lng))return {x,y};
  }return null;
 },{mode,kind});expect(pos,'empty map location').not.toBeNull();
 await page.mouse.click(pos.x,pos.y);
 await expect(popup).toHaveCount(0,{timeout:15000});
 await expect.poll(()=>page.evaluate(p=>new URLSearchParams(location.search).get(p),param)).toBeNull();
 await page.reload({waitUntil:'domcontentloaded'});await expect(canvas).toHaveCount(1,{timeout:90000});await expect(popup).toHaveCount(0);
 const stale=new URL(page.url());stale.searchParams.set(param,'not-a-real-feature');await page.goto(stale.href,{waitUntil:'domcontentloaded'});
 await expect(canvas).toHaveCount(1,{timeout:90000});await expect.poll(()=>page.evaluate(p=>new URLSearchParams(location.search).get(p),param),{timeout:15000}).toBeNull();await expect(popup).toHaveCount(0);
}
