const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
const status=p=>p.evaluate(()=>window.rmEarthMinerals?.stats());
const ready=async(p,mode)=>expect.poll(async()=>{const s=await status(p);return !!s?.ready&&s.projection===mode&&s.features===102;},{timeout:90000}).toBe(true);
for(const narrow of [false,true])for(const mode of ['2d','3d'])test('Minerals '+mode+' '+(narrow?'mobile':'desktop'),async({page})=>{
 test.setTimeout(240000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await(await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('earth-globe-options.js?v=20261214-minerals-2')}catch{return false}},{timeout:150000,intervals:[3000]}).toBe(true);
 await page.goto(base+'/earth?v='+(mode==='3d'?'1-':'')+'33-69&lat=27&lng=25&z=3',{waitUntil:'domcontentloaded'});
 await ready(page,mode);
 const panel=page.locator('#rm-mineral-atlas'),launch=page.locator('#rm-mineral-launch'),popup=page.locator('.rm-critical-minerals-popup');
 if(!await panel.isVisible())await launch.click();
 await expect(panel).toBeVisible();await expect(panel.getByText('102 / 102',{exact:false})).toBeVisible();
 const box=await panel.boundingBox(),vp=page.viewportSize();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(vp.width+1);expect(box.y+box.height).toBeLessThanOrEqual(vp.height+1);
 await panel.locator('input').fill('Cínovec');
 await expect(panel.locator('.ma-row').filter({hasText:'Cínovec'})).toHaveCount(1);
 await panel.locator('.ma-row').filter({hasText:'Cínovec'}).click();
 await expect(popup).toBeVisible();await expect.poll(async()=>(await status(page)).selected).toBe('mineral-17');
 await expect.poll(()=>page.evaluate(()=>new URLSearchParams(location.search).get('mineral'))).toBe('mineral-17');
 await page.reload({waitUntil:'domcontentloaded'});await ready(page,mode);await expect(popup).toBeVisible();expect((await status(page)).selected).toBe('mineral-17');
 const c=await page.context().newCDPSession(page);await c.send('Network.enable');await c.send('Network.setCacheDisabled',{cacheDisabled:true});await page.reload({waitUntil:'domcontentloaded'});await c.send('Network.setCacheDisabled',{cacheDisabled:false});await c.detach();
 await ready(page,mode);await expect(popup).toBeVisible();
 if(await panel.isVisible())await panel.locator('header button').click();
 const next=popup.locator('.rm-pop-next:visible').first(),prev=popup.locator('.rm-pop-prev:visible').first(),zoom=popup.locator('.rm-pop-zoom-fit:visible').first();
 await next.click();await expect.poll(async()=>(await status(page)).selected).not.toBe('mineral-17');
 await prev.click();await expect.poll(async()=>(await status(page)).selected).toBe('mineral-17');await zoom.click();
 const pos=await page.evaluate(()=>{
  const a=window.rmEarthMinerals,g=[window.layer_earth_2d,window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x?._container&&window.map?.hasLayer(x));if(!g)return null;
  const r=g._container.getBoundingClientRect();
  for(let y=Math.max(50,r.top+40);y<Math.min(innerHeight-60,r.bottom-20);y+=35)for(let x=Math.max(30,r.left+30);x<Math.min(innerWidth-30,r.right-20);x+=35){const el=document.elementFromPoint(x,y);if(!el||!g._container.contains(el)||el.closest('button,a,input,select,label,.mm-control,.rm-popup-docked,.rm-mobile-detail-sheet,#rm-mineral-atlas,#rm-mineral-launch'))continue;if(!a.hit(g,{clientX:x,clientY:y}))return{x,y};}
  return null;
 });expect(pos,'empty map location').not.toBeNull();await page.mouse.click(pos.x,pos.y);await expect(popup).toHaveCount(0);await expect.poll(()=>page.evaluate(()=>new URLSearchParams(location.search).get('mineral'))).toBeNull();
 await page.reload({waitUntil:'domcontentloaded'});await ready(page,mode);await expect(popup).toHaveCount(0);
 await page.screenshot({path:test.info().outputPath('mineral-atlas.png')});
});
