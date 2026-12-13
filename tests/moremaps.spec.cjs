const { test, expect } = require('@playwright/test');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const maps = {earth:'croatia',moon:'tycho',mars:'olympus-mons',solar:'mercury',stars:'procyon',milkyway:'orion-nebula','local-group':'m32',laniakea:'virgo',universe:'earendel'};
const panel = '#map .pop-wrap[data-rm-id]:visible';
const box = '.rm-lightbox.show';
for (const [map, slug] of Object.entries(maps)) for (const globe of [false,true]) for (const narrow of [false,true]) {
 test(map+' '+(globe?'3D':'2D')+' '+(narrow?'mobile':'desktop'), async ({page},info) => {
  test.setTimeout(180000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  const q = map==='earth'?(globe?'v=1-33-37':'v=33-37'):['moon','mars'].includes(map)?(globe?'g=1':'g=0'):(globe?'v=2':'v=0');
  const detail=page.locator(panel).first(), light=page.locator(box);
  const check=async()=>{
   await expect(detail).toBeVisible({timeout:25000});
   await expect(detail.locator('xpath=ancestor::*[@data-rm-shared-detail="1"]')).toHaveCount(1);
   await expect.poll(()=>detail.evaluate((el,n)=>{const p=el.closest('.mm-popup,.rm-countries-globe-popup');if(!p)return false;const r=p.getBoundingClientRect();return p.classList.contains(n?'rm-mobile-detail-sheet':'rm-popup-docked')&&r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight},narrow),{timeout:25000}).toBe(true);
  };
  const id=()=>detail.getAttribute('data-rm-id');
  const hard=async()=>{const c=await page.context().newCDPSession(page);await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});try{await page.reload({waitUntil:'domcontentloaded'});}finally{await c.send('Network.setCacheDisabled',{cacheDisabled:false});await c.detach();}};
  const restore=async(reload,withLight)=>{const before=await id();await reload();await check();await expect.poll(id,{timeout:25000}).toBe(before);if(withLight)await expect(light).toBeVisible({timeout:25000});};
  try {
   await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('state-core-audit-core')}catch{return false}},{timeout:120000,intervals:[3000]}).toBe(true);
   await page.goto(base+'/'+map+'/'+slug+'?'+q,{waitUntil:'domcontentloaded'});
   await check();
   expect(await page.evaluate(()=>!!(window.RMMapState&&window.rmObjectNavigation&&window.rmObjectSelection&&window.rmCreateDetailPopup&&window.rmSyncSpaceActiveTip))).toBe(true);
   // Empty map clicks must dismiss the standard detail in every map and projection.
   // Search map pixels only; do not click a marker, panel, or UI control.
   const candidates=await page.evaluate(()=>{
    const root=document.querySelector('#map'),r=root.getBoundingClientRect(),out=[];
    for(const fy of [.35,.2,.48,.58,.7,.8])for(const fx of [.25,.45,.65,.15,.55,.75,.35,.85]){
     const x=r.left+r.width*fx,y=r.top+r.height*fy,el=document.elementFromPoint(x,y);
     if(el&&root.contains(el)&&!el.closest('button,a,input,select,label,.mm-control,.leaflet-control,.rm-countries-globe-popup,.rm-stars3d-popup,.rm-popup-docked,.rm-mobile-detail-sheet,.rm-lightbox,.rm-stars3d-marker,.rm-moon-globe-marker,.rm-mars-globe-marker,.rm-solar3d-marker,.rm-earth-flat-marker,.rm-countries-globe-label'))out.push({x,y});
    }return out;
   });
   expect(candidates.length,'visible map pixels').toBeGreaterThan(0);
   let closed=false;
   for(const p of candidates){
    if(!await page.evaluate(({x,y})=>{const el=document.elementFromPoint(x,y);return el&&!el.closest('button,a,input,select,label,.mm-control,.leaflet-control,.rm-countries-globe-popup,.rm-stars3d-popup,.rm-popup-docked,.rm-mobile-detail-sheet,.rm-lightbox,.rm-stars3d-marker,.rm-moon-globe-marker,.rm-mars-globe-marker,.rm-solar3d-marker,.rm-earth-flat-marker,.rm-countries-globe-label');},p))continue;
    await page.mouse.click(p.x,p.y);
    try{await expect(detail).toHaveCount(0,{timeout:750});closed=true;break;}catch(e){}
   }
   expect(closed,'map background must close detail').toBe(true);
   await page.reload({waitUntil:'domcontentloaded'});await expect(detail).toHaveCount(0,{timeout:10000});
   await page.goto(base+'/'+map+'/'+slug+'?'+q,{waitUntil:'domcontentloaded'});await check();
   await restore(()=>page.reload({waitUntil:'domcontentloaded'}),false);await restore(hard,false);
   for(const dir of [-1,1]) for(let i=0;i<7;i++){const before=await id();await detail.locator('xpath=ancestor::*[@data-rm-shared-detail="1"]').getByRole('button',{name:dir<0?'Previous':'Next',exact:true}).filter({visible:true}).first().click({timeout:10000});await check();await expect.poll(id,{timeout:15000}).not.toBe(before);}
   await detail.locator('.rm-pop-photo').first().click({timeout:15000});await expect(light).toBeVisible({timeout:25000});await check();
   for(const dir of ['prev','next'])for(let i=0;i<7;i++){const before=await id();await light.locator('.rm-lb-'+dir).click({timeout:10000});await expect(light).toBeVisible();await check();await expect.poll(id,{timeout:15000}).not.toBe(before);}
   await restore(()=>page.reload({waitUntil:'domcontentloaded'}),true);await restore(hard,true);
   await page.keyboard.press('Escape');await expect(light).toHaveCount(0,{timeout:15000});await check();expect(errors).toEqual([]);
  } finally {await info.attach('javascript-errors',{body:JSON.stringify(errors,null,2),contentType:'application/json'});}
 });
}
