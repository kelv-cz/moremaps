const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';

for(const width of [1200,390])for(const mode of ['2d','3d']){
 test('Roads '+mode+' '+width,async({page})=>{
  test.setTimeout(300000);
  await page.setViewportSize({width,height:800});
  const ready=async()=>{
   await page.waitForFunction(mode=>window.rmEarthRoads?.stats().projection===mode,mode);
   const state=await page.evaluate(()=>rmEarthRoads.stats());
   expect(state.features).toBeGreaterThan(22000);
   if(mode==='3d')expect(state.vector).toBe(true);
  };
  const id=()=>new URL(page.url()).searchParams.get('road');
  const popup=page.locator('.rm-roads-popup').first();
  async function clickMap(wanted){
   const point=await page.evaluate(wanted=>{
    const g=[window.layer_earth_2d,window.layer_earth_globe,window.layer_countries_globe,window.layer_eez_globe]
     .find(s=>s&&map.hasLayer(s)&&s._container&&(s._flatCenter||s._camera));
    for(let y=330;y<=510;y+=12)for(let x=Math.round(innerWidth/2)-90;x<innerWidth/2+90;x+=12){
     const el=document.elementFromPoint(x,y);
     if(!el||!g._container.contains(el)||el.closest('label,button,.rm-roads-popup,.mm-control'))continue;
     if(rmEarthRoads.hit(g,{clientX:x,clientY:y})===wanted)return {x,y};
    }
   },wanted);
   expect(point).toBeTruthy();
   await page.mouse.click(point.x,point.y,{delay:80});
   await expect.poll(()=>!!id(),{timeout:30000}).toBe(wanted);
   await expect(popup).toBeVisible({visible:wanted,timeout:30000});
  }
  await page.goto(base+'/earth?v='+(mode==='3d'?'1-':'')+'33-85&lat=50&lng=14&z=5',{waitUntil:'domcontentloaded'});
  await ready();
  await clickMap(true);
  await expect(popup).toContainText('Road class');
  await clickMap(false);
  await clickMap(true);
  const road=id();
  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  await expect(popup).toBeVisible();
  expect(id()).toBe(road);
  async function action(cls,text){
   await page.locator('.rm-roads-popup .rm-pop-'+cls+':visible,.rm-roads-popup .rm-expanded-sheet-action:visible:has-text("'+text+'")').first().click();
  }
  await action('next','Next');
  await expect.poll(id).not.toBe(road);
  await action('prev','Previous');
  await expect.poll(id).toBe(road);
  await action('zoom-fit','Zoom');
  await expect(popup).toBeVisible();
  // Return to the regional view to keep empty space inside the map.
  await page.goto(base+'/earth?v='+(mode==='3d'?'1-':'')+'33-85&lat=50&lng=14&z=5&road='+road,{waitUntil:'domcontentloaded'});
  await ready();
  await expect(popup).toBeVisible();
  await clickMap(false);
  const session=await page.context().newCDPSession(page);
  await session.send('Network.setCacheDisabled',{cacheDisabled:true});
  await page.reload({waitUntil:'domcontentloaded'});
  await ready();
  expect(id()).toBeNull();
  await expect(popup).toBeHidden();
 });
}
