const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
const version='20261212-earth-background-1';
const keys=['night','clouds','precipitation','wind','temperature','graticule','rotation','satellite'];
const ids=['40','38','52','54','57','53',null,'56'];
const choices=[['Countries','37'],['Economic Zones','3'],['Capitals','4'],['National Flags','5'],['Coats of Arms','6']];
const button=(p,k)=>p.locator('.rm-lighting-icon-'+k);
const url=(choice,globe,on)=>base+'/earth?z=4&lat=48&lng=14&v='+[...(globe?['1']:[]),'33',choice,...(on?ids.filter(Boolean):[])].join('-')+(globe&&on?'&earthRotation=1':'');
async function deployed(page){await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes(version)}catch{return false}},{timeout:120000,intervals:[3000]}).toBe(true)}
async function fixture(page){
 const fail=r=>r.fulfill({status:503,headers:{'Access-Control-Allow-Origin':'*'},body:'controlled source unavailable'});
 await page.route(/clouds\.matteason\.co\.uk\/images\//,fail);
 await page.route(/api\.rainviewer\.com\/public\/weather-maps/,fail);
 await page.route(/\/thredds\/ncss\//,fail);
 await page.route(/moremaps-weather-cloud-cache\/\d+\.bin/,r=>r.fulfill({status:200,contentType:'application/octet-stream',headers:{'Access-Control-Allow-Origin':'*'},body:Buffer.alloc(65160,65)}));
 const csv=new Map();
 await page.route(/\/griddap\/ncep_global\.csv0\?/,async r=>{
  const q=decodeURIComponent(r.request().url().split('?')[1]),names=[...q.matchAll(/([a-z0-9]+)\[\(/g)].map(m=>m[1]),stamp=q.match(/\[\(([^)]+)\)/)?.[1];
  if(!stamp||!names.length)return fail(r);
  const k=stamp+names.join(',');if(!csv.has(k)){let rows=['time,latitude,longitude,'+names.join(',')];for(let y=90;y>=-90;y--)for(let x=0;x<360;x++)rows.push(stamp+','+y+','+x+','+names.map(n=>n==='tmp2m'?275+x%20:n==='pratesfc'?.001:n==='ugrd10m'?5:2).join(','));csv.set(k,rows.join('\n'));if(csv.size>20)csv.delete(csv.keys().next().value)}
  return r.fulfill({status:200,contentType:'text/csv',headers:{'Access-Control-Allow-Origin':'*'},body:csv.get(k)});
 });
}
async function ready(page,globe,choice){
 await expect.poll(()=>page.evaluate(()=>{const g=window.rmEarthGlobeOptions?.isGlobe(),map=window.map;return !!map&&(g?[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].some(x=>x?._group&&map.hasLayer(x)):!!window.layer_earth_2d?._group&&map.hasLayer(window.layer_earth_2d))}),{timeout:20000}).toBe(true);
 await expect.poll(()=>page.evaluate(()=>window.rmEarthGlobeOptions?.isGlobe()),{timeout:10000}).toBe(globe);
 await expect.poll(()=>page.evaluate(()=>new URLSearchParams(location.search).get('v').split('-').filter(x=>['37','3','4','5','6'].includes(x))),{timeout:10000}).toEqual([choice]);
}
async function buttons(page,globe,on){
 for(const k of keys){const b=button(page,k);if(k==='rotation'&&!globe){await expect.soft(b).toBeHidden();continue;}await expect.soft(b).toBeVisible({timeout:8000});await expect.soft(b).toHaveAttribute('aria-pressed',String(on),{timeout:8000});}
}
async function state(page){return page.evaluate(()=>{const w=window.rmEarthWind?.readiness(),t=window.rmEarthTemperature?.readiness(),c=window.rmEarthCloudStatus?.(),r=window.rmEarthRainStatus?.(),sat=window.rmEarthSatellites?.stats(),g=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x?._group&&window.map?.hasLayer(x));return {weather:[c,r,w,t].map(x=>!!x?.ready&&!!x?.rendered),night:window.rmEarthGlobeOptions?.get(40),grid:window.rmEarthGraticule?.active(),satellite:!!sat?.ready,gridRendered:!!document.querySelector('.rm-earth-graticule-globe,.rm-earth-graticule'),nightRendered:g?!!g._group.getObjectByName('rm-earth-night'):!!window.layer_earth_2d?._nightTiles,rot:g?._rotY??null,hidden:document.hidden}})}
async function rendered(page){await expect.configure({soft:true}).poll(async()=>{const s=await state(page);return s.weather},{timeout:22000,intervals:[500,1000]}).toEqual([true,true,true,true]);await expect.configure({soft:true}).poll(async()=>{const s=await state(page);return [s.satellite,s.nightRendered,s.gridRendered]},{timeout:15000}).toEqual([true,true,true])}
async function reload(page,cdp,hard){await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded',timeout:25000}),cdp.send('Page.reload',{ignoreCache:hard})]);}
test('Five Earth content layers, 2D and globe, controls, normal and hard refresh',async({page},info)=>{
 test.setTimeout(12*60*1000);await deployed(page);await fixture(page);await page.setViewportSize({width:1440,height:900});const cdp=await page.context().newCDPSession(page);const diagnostics=[];
 for(const [name,id] of choices)for(const globe of [false,true]){
  await page.goto(url(id,globe,false),{waitUntil:'domcontentloaded'});await ready(page,globe,id);await buttons(page,globe,false);
  for(const k of keys){if(k==='rotation'&&!globe)continue;await button(page,k).click({timeout:8000});}
  await buttons(page,globe,true);await rendered(page);diagnostics.push({name,globe,phase:'clicked',state:await state(page)});
  for(const hard of [false,true]){await reload(page,cdp,hard);await ready(page,globe,id);await buttons(page,globe,true);await rendered(page);diagnostics.push({name,globe,phase:hard?'hard refresh':'normal refresh',state:await state(page)});}
  for(const k of keys){if(k==='rotation'&&!globe)continue;await button(page,k).click({timeout:8000});}await buttons(page,globe,false);
  console.log('Earth controls',name,globe?'globe':'2D','checked');
 }
 await info.attach('control-matrix',{body:JSON.stringify(diagnostics,null,2),contentType:'application/json'});
});
test('Ten actual minutes in another tab, globe resumes without background weather or satellite calculations',async({page,context},info)=>{
 test.setTimeout(12*60*1000);await deployed(page);await fixture(page);await page.setViewportSize({width:1440,height:900});
 await page.addInitScript(()=>{const Native=window.Worker;window.__rmWorkers=new Set();window.Worker=class extends Native{constructor(...a){super(...a);window.__rmWorkers.add(this)}terminate(){window.__rmWorkers.delete(this);return super.terminate()}}});
 await page.goto(url('37',true,true),{waitUntil:'domcontentloaded'});await ready(page,true,'37');await buttons(page,true,true);await rendered(page);
 const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');const getMetrics=async()=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
 const other=await context.newPage();await other.goto('about:blank');await other.bringToFront();await expect.poll(()=>page.evaluate(()=>document.hidden),{timeout:10000}).toBe(true);
 await new Promise(r=>setTimeout(r,1500));const before=await state(page),m1=await getMetrics();let backgroundRequests=0;const listener=req=>{if(/rainviewer|matteason|griddap|\/thredds\/ncss|moremaps-weather|moremaps-satellite-cache/.test(req.url()))backgroundRequests++};page.on('request',listener);
 await expect.poll(()=>page.evaluate(()=>window.__rmWorkers.size),{timeout:5000}).toBe(0);
 await new Promise(r=>setTimeout(r,600000));
 const after=await state(page),m2=await getMetrics();page.off('request',listener);expect.soft(after.hidden).toBe(true);expect.soft(after.rot).toBe(before.rot);expect.soft(backgroundRequests).toBe(0);expect.soft(await page.evaluate(()=>window.__rmWorkers.size)).toBe(0);
 const report={backgroundRequests,scriptSeconds:m2.ScriptDuration-m1.ScriptDuration,taskSeconds:m2.TaskDuration-m1.TaskDuration,before,after};console.log('Background metrics',JSON.stringify(report));await info.attach('background-metrics',{body:JSON.stringify(report,null,2),contentType:'application/json'});
 await page.bringToFront();await expect.poll(()=>page.evaluate(()=>document.hidden)).toBe(false);await buttons(page,true,true);await rendered(page);await expect.poll(async()=>(await state(page)).rot).not.toBe(after.rot);await other.close();
});
