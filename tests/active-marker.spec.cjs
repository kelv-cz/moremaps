const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
const base='https://www.moremaps.org';
const maps={earth:'cz',moon:'tycho',mars:'olympus-mons',solar:'mercury',stars:'procyon',milkyway:'orion-nebula','local-group':'m32',laniakea:'virgo',universe:'earendel'};
for(const [map,slug] of Object.entries(maps))for(const globe of [false,true]){
 test(map+' '+(globe?'3D':'2D'),async({page})=>{
  test.setTimeout(80000);
  await page.setViewportSize({width:1440,height:900});
  // Serve the exact candidate code from checkout, even while SFTP deploy runs.
  await page.route('https://www.moremaps.org/**',async route=>{
   const u=new URL(route.request().url()),name=u.pathname.slice(1);
   const p=path.join(process.cwd(),name);
   if(route.request().isNavigationRequest())return route.fulfill({path:'index.html',contentType:'text/html'});
   if(/^[a-z0-9-]+\.(js|css)$/.test(name)&&fs.existsSync(p))return route.fulfill({path:p,contentType:name.endsWith('.css')?'text/css':'application/javascript'});
   await route.continue();
  });
  const q=map==='earth'?(globe?'v=1':'v=0'):['moon','mars'].includes(map)?(globe?'g=1':'g=0'):(globe?'v=2':'v=0');
  await page.goto(base+'/'+map+'/'+slug+'?'+q,{waitUntil:'domcontentloaded'});
  await expect(page.locator('#map .pop-wrap[data-rm-id]:visible').first()).toBeVisible({timeout:40000});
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
 });
}
