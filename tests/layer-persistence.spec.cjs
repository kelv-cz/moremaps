const { test, expect } = require('@playwright/test');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const keys = ['earth','moon','mars','solar','stars','milkyway','local-group','laniakea','universe'];
const gridSelector = '.rm-lighting-icon-graticule:visible,.rm-solar-orbit-controls [data-action="grid"]:visible,.rm-mw-tools [data-action="grid"]:visible,.rm-lg-tools button:visible,.rm-dg-tools button:visible';
const projectionSelector = '#map .rm-projection-docked button[aria-label="3D View"]:visible';
const satSelector = '.rm-lighting-icon-satellite:visible';
const sceneNames = ['layer_countries_globe','layer_eez_globe','layer_earth_globe','layer_moon_globe','layer_mars_globe','layer_solar_3d','layer_stars_3d','layer_milkyway_3d','layer_localgroup_3d','layer_laniakea_3d','layer_universe_3d'];
function query(key, mode, ids=[]) {
  const q = new URLSearchParams();
  if (key==='earth') q.set('v',[...(mode==='3d'?['1']:[]),'33','37',...ids].join('-'));
  else if (key==='moon'||key==='mars') { if(mode==='3d')q.set('g','1'); q.set('m','flags');if(ids.length)q.set('v',ids.join('-')); }
  else { const v=[...(mode==='3d'?['2']:[]),...ids];if(v.length)q.set('v',v.join('-')); }
  return q.toString();
}
function tokens(url) {return (new URL(url).searchParams.get('v')||'').split('-').filter(Boolean);}
async function hardReload(page) {
 const c=await page.context().newCDPSession(page);
 await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});
 try {await page.reload({waitUntil:'domcontentloaded'});}finally{await c.send('Network.setCacheDisabled',{cacheDisabled:false});await c.detach();}
}
async function deployed(page) {
 await expect.poll(async()=>{try{const r=await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}});return r.ok()&&(await r.text()).includes('20261212-shared-layer-state-1');}catch{return false;}},{timeout:15000,intervals:[1000]}).toBe(true);
}
async function exposeLayer(page,selector) {
 const control=page.locator(selector).first(), menu=page.locator('.rm-lighting-mobile-toggle:visible').first();
 // Planetary mobile toolbars start collapsed and close on outside clicks/reloads.
 await expect.poll(async()=>await control.isVisible()||await menu.isVisible(),{timeout:10000}).toBe(true);
 if(!(await control.isVisible())&&await menu.isVisible())await menu.click({timeout:5000});
 await expect(control).toBeVisible({timeout:10000});
}
async function checkLayer(page,selector,id,on) {
 await exposeLayer(page,selector);
 await expect.poll(()=>tokens(page.url()).includes(id),{timeout:10000}).toBe(on);
 await expect(page.locator(selector).first()).toHaveAttribute('aria-pressed',String(on),{timeout:10000});
}
async function checkMode(page,key,mode) {
 await expect.poll(()=>page.evaluate(({key,mode,names})=>{
   const identity=window.RMRouteIdentity?.resolve(location.href);
   const layers=names.map(n=>window[n]).filter(g=>g&&window.map?.hasLayer(g));
   const render=layers.some(g=>g._renderer?.info?.render?.frame>0&&g._container?.querySelector('canvas')?.width>0);
   return identity?.key===key&&identity?.projection===mode&&(mode==='3d'?layers.length===1&&render:layers.length===0)&&typeof window.RMRouteIdentity?.setLayer==='function';
 },{key,mode,names:sceneNames}),{timeout:18000}).toBe(true);
}
async function stable(page,checks) {
 // Cover delayed projection restoration (3.2 s) and the 5 s protection window.
 await page.waitForTimeout(5400);
 for(const [selector,id,on] of checks)await checkLayer(page,selector,id,on);
}
for(const key of keys)for(const mode of ['2d','3d'])for(const narrow of [false,true]){
 test(key+' '+mode+' '+(narrow?'mobile':'desktop')+' layer persistence',async({page},info)=>{
  test.setTimeout(120000);page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const grid=page.locator(gridSelector).first(),projection=page.locator(projectionSelector).last();
  const planetary=['earth','moon','mars'].includes(key);
  const checks=[[gridSelector,'53',true],...(planetary?[[satSelector,'56',true]]:[])];
  const check=async(m,states=checks)=>{await checkMode(page,key,m);for(const [s,id,on] of states)await checkLayer(page,s,id,on);};
  try{
   await deployed(page);
   await page.goto(base+'/'+key+'?'+query(key,mode,['53',...(planetary?['56']:[])]),{waitUntil:'domcontentloaded'});
   await check(mode);
   await page.reload({waitUntil:'domcontentloaded'});await check(mode);await stable(page,checks);
   await hardReload(page);await check(mode);await stable(page,checks);
   await exposeLayer(page,gridSelector);await grid.click();await checkLayer(page,gridSelector,'53',false);
   if(planetary)await checkLayer(page,satSelector,'56',true);
   await exposeLayer(page,gridSelector);await grid.click();await checkLayer(page,gridSelector,'53',true);
   const other=mode==='2d'?'3d':'2d';
   await projection.click();await check(other);
   await exposeLayer(page,gridSelector);await grid.click();await stable(page,[[gridSelector,'53',false],...(planetary?[[satSelector,'56',true]]:[])]);
   await exposeLayer(page,gridSelector);await grid.click();await check(other);
   await projection.click();await check(mode);await stable(page,checks);
   if(planetary){
    await exposeLayer(page,satSelector);await page.locator(satSelector).first().click();await checkLayer(page,satSelector,'56',false);
    await checkLayer(page,gridSelector,'53',true);
   }
   await exposeLayer(page,gridSelector);await grid.click();
   const off=[[gridSelector,'53',false],...(planetary?[[satSelector,'56',false]]:[])];
   await hardReload(page);await check(mode,off);await stable(page,off);
   expect(errors).toEqual([]);
  }finally{await info.attach('state',{body:JSON.stringify({url:page.url(),errors},null,2),contentType:'application/json'});}
 });
}
for(const mode of ['2d','3d'])test('Earth combined weather and flag overlays '+mode,async({page},info)=>{
 test.setTimeout(120000);page.setDefaultTimeout(12000);page.setDefaultNavigationTimeout(20000);await deployed(page);await page.setViewportSize({width:1440,height:900});
 const all=[['.rm-lighting-icon-clouds:visible','38',true],['.rm-lighting-icon-night:visible','40',true],['.rm-lighting-icon-precipitation:visible','52',true],['.rm-lighting-icon-graticule:visible','53',true],['.rm-lighting-icon-wind:visible','54',true],['.rm-flag-fill-toggle:visible','55',true],['.rm-lighting-icon-satellite:visible','56',true],['.rm-lighting-icon-temperature:visible','57',true]];
 const q=new URLSearchParams(query('earth',mode,['38','40','52','53','54','55','56','57']));q.set('v',q.get('v').replace('33-37','33-5'));
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const check=async(m)=>{await checkMode(page,'earth',m);for(const [s,id,on] of all){await expect.poll(()=>tokens(page.url()).includes(id),{timeout:10000}).toBe(on);if(id==='55')await expect.poll(()=>page.evaluate(()=>window.rmEarthFlagFill?.active()),{timeout:10000}).toBe(on);else await checkLayer(page,s,id,on);}};
 try{
 await page.goto(base+'/earth?'+q,{waitUntil:'domcontentloaded'});await check(mode);
 await hardReload(page);await check(mode);
 const other=mode==='2d'?'3d':'2d';await page.locator(projectionSelector).last().click();await check(other);
 for(const item of all){await page.locator(item[0]).first().click();item[2]=false;await check(other);}
 await page.waitForTimeout(5400);await check(other);await hardReload(page);await check(other);
 expect(errors).toEqual([]);
 }finally{await info.attach('state',{body:JSON.stringify({url:page.url(),errors},null,2),contentType:'application/json'});}
});
