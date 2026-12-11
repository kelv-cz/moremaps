const { test, expect } = require('@playwright/test');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const version = '20261211-weather-night-sync-2';
const H = 3600000, keys=['clouds','precipitation','wind','temperature'], fields=['cloud','rain','wind','temp'];
const earth = base+'/earth?z=4&lat=48&lng=14&v=33-37-38-40-52-54-57';
async function deployed(page){
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes(version)}catch{return false}},{timeout:180000,intervals:[3000]}).toBe(true);
}
const panel = page=>page.locator('.rm-weather-timeline');
const button = (page,i)=>page.locator('.rm-lighting-icon-'+keys[i]);
async function expandDock(page){const toggle=page.locator('.rm-lighting-mobile-toggle');if(await toggle.isVisible())await toggle.click();}
async function open(page){await expandDock(page);await page.locator('.rm-lighting-weather-arrow').click();await expect(panel(page)).toBeVisible();}
async function time(page,i){await panel(page).locator('[data-slider]').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));},i);}
async function state(page){
 return page.evaluate(()=>{
  const w=window.rmEarthWeather, f=w?.getFrame(),g=window.rmEarthGlobeOptions?.isGlobe();
  const sun=window.rmEarthSolarDirection?.(new Date());
  const actual=g?[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(l=>l&&window.map.hasLayer(l)&&l._group):window.layer_earth_2d;
  const mesh=[];let actualSun=g?null:actual?._earthSun;actual?._group?.traverse(o=>{if(o.isMesh&&o.visible&&o.name.startsWith('rm-'))mesh.push([o.name,o.renderOrder]);if(o.isMesh&&o.visible&&o.name==='rm-earth-night'){const u=o.material.uniforms.sunDirection.value;actualSun={x:u.x,y:u.y,z:u.z};}});
  const hash=arr=>{if(!arr)return null;let h=2166136261;for(let i=0;i<arr.length;i+=7)h=Math.imul(h^Math.round(arr[i]*100),16777619);return h>>>0;};
  const imageHash=im=>im?hash(im.getContext('2d').getImageData(0,0,im.width,im.height).data):null;
  return {globe:g,time:f?.time??null,clock:w?.getDate()?.getTime()??null,night:window.rmEarthNightDayPlayback?.getDate()?.getTime()??null,sun,actualSun,loading:w?.isLoading(),present:[!!f?.cloud,!!f?.rain,!!f?.wind,!!f?.temp],rendered:[!!window.rmEarthCloudStatus?.().rendered,!!window.rmEarthRainStatus?.().rendered,!!window.rmEarthWind?.readiness().rendered,!!window.rmEarthTemperature?.readiness().rendered],shaded:!!window.rmEarthTemperature?.readiness().shaded,mesh,hashes:[imageHash(f?.cloud),imageHash(f?.rain),hash(f?.wind),hash(f?.temp)]};
 });
}
async function ready(page,mask,timeout=30000){
 const target=fields.map((_,i)=>!!(mask&(1<<i)));
 await expect.poll(async()=>{const s=await state(page);return [s.present,s.rendered,s.loading]},{timeout,intervals:[200,500,1000]}).toEqual([target,target,false]);
}
async function fixture(page,fail){
 await page.route(/\/griddap\/ncep_global\.csv0\?/,async route=>{
  const q=decodeURIComponent(route.request().url().split('?')[1]),names=[...q.matchAll(/([a-z0-9]+)\[\(/g)].map(m=>m[1]),stamp=q.match(/\[\(([^)]+)\)/)?.[1];
  if(!stamp||!names.length||fail.rain&&names.includes('pratesfc'))return route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:'test failure'});
  let rows=['time,latitude,longitude,'+names.join(',')],n=Date.parse(stamp)/H;
  for(let y=90;y>=-90;y--)for(let x=0;x<360;x++){
   const v=names.map(k=>k==='tmp2m'?270+(x%25)+n%9:k==='pratesfc'?.001+(n%10)*.0001:k==='ugrd10m'?4+(x%10)+n%7:2+(y+90)%8);
   rows.push(stamp+','+y+','+x+','+v.join(','));
  }
  await route.fulfill({status:200,contentType:'text/csv',headers:{'Access-Control-Allow-Origin':'*'},body:rows.join('\n')});
 });
 await page.route(/moremaps-weather-cloud-cache\/\d+\.bin/,async route=>{let v=Number(route.request().url().match(/(\d+)\.bin/)[1])%60;await route.fulfill({status:200,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'},body:Buffer.from(Array.from({length:65160},(_,i)=>(v+i%47)%100))});});
 await page.route(/\/thredds\/ncss\//,r=>r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:'fixture: unavailable mirror'}));
}
test('weather combinations, rendering, failure isolation and Night clock (controlled data)',async({page},info)=>{
 test.setTimeout(300000);
 const fail={rain:false},errors=[];page.on('pageerror',e=>errors.push(e.message));
 await deployed(page);await fixture(page,fail);await page.setViewportSize({width:1440,height:900});await page.goto(earth,{waitUntil:'domcontentloaded'});
 await open(page);await ready(page,15,60000);
 const first=await state(page);expect(first.night).toBe(first.time);expect(first.clock).toBe(first.time);
 for(const size of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(size);
  for(const globe of [false,true]){
   if((await state(page)).globe!==globe){const toggle=page.locator('#map .rm-projection-docked button:visible').last();await toggle.click();await expect.poll(async()=>(await state(page)).globe,{timeout:30000}).toBe(globe);}
   await expandDock(page);await ready(page,15);
   // All nonempty combinations through the actual four buttons; verify actual rendering, not only URL state.
   for(let mask=1;mask<16;mask++){
    // Enable new layers before removing old ones so the panel cannot close between two nonempty masks.
    for(const desired of [true,false])for(let i=0;i<4;i++){if(!!(mask&(1<<i))===desired&&(await button(page,i).getAttribute('aria-pressed'))!==(desired?'true':'false')){await expandDock(page);await button(page,i).click();}}
    await ready(page,mask);
   }
   await expandDock(page);
   const shade=panel(page).locator('[data-temp-shade]');
   if((await shade.getAttribute('aria-pressed'))!=='true')await shade.click();
   await expect.poll(async()=>(await state(page)).shaded).toBe(true);
   const rain=(await state(page)).mesh.find(m=>m[0]==='rm-weather-rain'),temp=(await state(page)).mesh.find(m=>m[0]==='rm-temperature-colours');
   expect(rain).toBeTruthy();expect(temp).toBeTruthy();expect(temp[1]).toBeLessThan(rain[1]);
   await shade.click();await expect.poll(async()=>(await state(page)).shaded).toBe(false);await ready(page,15);
   await time(page,12);await ready(page,15);const next=await state(page);expect(next.night).toBe(next.time);expect(next.clock).toBe(next.time);await expect.poll(async()=>{const s=await state(page);return !!s.actualSun&&['x','y','z'].every(k=>Math.abs(s.sun[k]-s.actualSun[k])<.00001);},{timeout:10000}).toBe(true);expect(next.sun).not.toEqual(first.sun);
   await time(page,8);await ready(page,15);
   await info.attach('weather-'+(globe?'3d':'2d')+'-'+size.width,{body:await page.screenshot(),contentType:'image/png'});
  }
 }
 await time(page,64);await ready(page,15);const future=await state(page);expect(future.time-first.time).toBe(168*H);expect(future.night).toBe(future.time);
 await time(page,63);await ready(page,15);expect((await state(page)).time).toBe(future.time-3*H);
 // Force one fresh field to fail. Other layers remain visible and no stale rain is presented as current.
 fail.rain=true;await time(page,50);
 await expect.poll(async()=>{const s=await state(page);return [s.present,s.rendered,s.loading]},{timeout:30000}).toEqual([[true,false,true,true],[true,false,true,true],false]);
 await expect(button(page,1)).toHaveAttribute('data-weather-state','unavailable');
 fail.rain=false;await time(page,50);await ready(page,15);
 await expandDock(page);for(let i=0;i<4;i++)await button(page,i).click();
 await expect(panel(page)).toBeHidden();await expect.poll(async()=>(await state(page)).rendered).toEqual([false,false,false,false]);expect(errors).toEqual([]);
});
test('real weather providers at current time, +3h and +7d, synchronized Night',async({page},info)=>{
 test.setTimeout(360000);const logs=[];page.on('console',m=>{if(/Moremaps (GFS|weather)/.test(m.text()))logs.push(m.text())});
 await deployed(page);await page.setViewportSize({width:1440,height:900});await page.goto(earth,{waitUntil:'domcontentloaded'});
 try{await open(page);await ready(page,15,85000);const now=await state(page);expect(now.night).toBe(now.time);
 for(const i of [9,64]){await time(page,i);await ready(page,15,85000);const s=await state(page);expect(s.time).toBe(now.time+(i-8)*3*H);expect(s.night).toBe(s.time);expect(s.hashes).not.toEqual(now.hashes);await info.attach('live-weather-'+i,{body:await page.screenshot(),contentType:'image/png'});}
 }finally{console.log('Real weather diagnostics',JSON.stringify({state:await state(page),logs}));}
});
