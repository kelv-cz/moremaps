const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const base='https://www.moremaps.org';
const maps={earth:'croatia',moon:'tycho',mars:'olympus-mons',solar:'mercury',stars:'procyon',milkyway:'orion-nebula','local-group':'m32',laniakea:'virgo',universe:'earendel'};
for(const [map,slug] of Object.entries(maps))for(const globe of [false,true]){
 test(map+' '+(globe?'3D':'2D'),async({page},info)=>{
  test.setTimeout(200000);
  await page.setViewportSize({width:1440,height:900});
  // Test the actual deployed release, including its matching data and CSS.
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261210-regression-fix-1')}catch{return false}},{timeout:120000,intervals:[3000]}).toBe(true);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const q=map==='earth'?(globe?'v=1-33-37':'v=33-37'):['moon','mars'].includes(map)?(globe?'g=1':'g=0'):(globe?'v=2':'v=0');
  await page.goto(base+'/'+map+'/'+slug+'?'+q,{waitUntil:'domcontentloaded'});
  try{
  await expect(page.locator('#map .pop-wrap[data-rm-id]:visible').first()).toBeVisible({timeout:40000});
  expect(errors).toEqual([]);
  if(map==='earth'){
   const casing=await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--rm-point-casing'));
   expect(casing).toContain('8px #ffff00');
   return;
  }
  const m=page.locator('#map :is(.rm-stars3d-marker.rm-space3d-selected,.rm-moon-globe-marker.rm-globe-selected,.rm-mars-globe-marker.rm-globe-selected):visible').first();
  await expect(m).toBeVisible({timeout:20000});
  const result=await m.evaluate(el=>{
   const img=el.querySelector('.rm-planet-flat-symbol img,.rm-moon-marker img,.rm-mars-marker img,.rm-moon-flag-marker img,.rm-mars-flag-marker img, .rm-stars-flat-selection')||el.querySelector(':scope>img');
   let style=img?getComputedStyle(img):getComputedStyle(el,el.closest('.rm-universe2d-symbols')?'::before':'::after');
   return {shadow:style.boxShadow,border:style.borderWidth,display:style.display,z:getComputedStyle(el).zIndex};
  });
  console.log(map,globe,result);
  if(map==='solar'){
   expect(result.display).toBe('none');
   expect(Number(result.z)).toBeGreaterThanOrEqual(100000);
   return;
  }
  expect(result.display).not.toBe('none');
  expect(result.shadow).toContain('rgb(255, 255, 0) 0px 0px 0px 8px');
  expect(result.shadow).toContain('rgb(101, 99, 77) 0px 0px 0px 9px');
  expect(Number(result.z)).toBeGreaterThanOrEqual(100000);
  }finally{const state=await page.evaluate(()=>({url:location.href,route:window.RMRouteIdentity?.resolve(location.href),panels:Array.from(document.querySelectorAll('.pop-wrap')).map(e=>({id:e.getAttribute('data-rm-id'),visible:!!e.getClientRects().length})),selected:Array.from(document.querySelectorAll('.rm-space3d-selected,.rm-globe-selected')).map(e=>e.className)}));if(errors.length||info.status!==info.expectedStatus)console.log('Marker state',JSON.stringify({state,errors}));await info.attach('marker-state',{body:JSON.stringify({state,errors},null,2),contentType:'application/json'});}
 });
}
