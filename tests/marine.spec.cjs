const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
const info=page=>page.evaluate(()=>window.rmEarthMarine?.stats());
for(const narrow of [false,true])for(const initial of ['2d','3d'])test('Oceans & Seas '+initial+' '+(narrow?'narrow':'wide'),async({page},testInfo)=>{
 test.setTimeout(180000);await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('earth-globe-options.js?v=20261213-oceans-seas-4-clean-land')}catch{return false}},{timeout:120000}).toBe(true);
 const v=(initial==='3d'?'1-':'')+'33-63';await page.goto(base+'/earth?v='+v+'&lat=25&lng=-90&z=4',{waitUntil:'domcontentloaded'});
 await expect.poll(async()=>{const s=await info(page);return s?.ready&&s.features===294&&s.projection===initial&&(initial==='2d'||s.vector);},{timeout:90000}).toBe(true);
 const picks=await page.evaluate(()=>[[25,-90],[43,35],[26,51],[20,-150],[50,15]].map(([lat,lon])=>window.rmEarthMarine.pick(lat,lon)));
 expect(picks.slice(0,4)).toEqual(['1159115399','1159115171','1159115597','1159115079']);expect(picks[4]).toBeNull();
 const row=page.locator('.rm-marine-cb');await expect(row).toBeChecked();
 await expect(page.locator('.rm-marine-country-labels .rm-timezones-country-label:visible')).toHaveCount(0);
 if(initial==='3d')expect(await page.evaluate(()=>{const g=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x?._group?.getObjectByName('rmMarineVector'));return !!g&&!g._group.getObjectByName('rmMarineCountryOutlines');})).toBe(true);
 const target=page.locator('.rm-earth-marine-canvas');await expect(target).toHaveCount(1);
 if(initial==='2d'){const count=await target.evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4*61)if(d[i]===255)n++;return n});expect(count).toBeGreaterThan(50);}
 const id=picks[0];const rect=await target.boundingBox();await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);await expect.poll(async()=> (await info(page))?.selected,{timeout:15000}).toBe(id);
 const popup=page.locator('.rm-marine-popup');await expect(popup).toBeVisible({timeout:90000});await expect(popup).toContainText('Gulf of Mexico');await expect(popup).toContainText('km²');await expect(popup.locator('a[href*="wik"]')).toHaveCount(1);
 await expect(popup.locator('.rm-pop-zoom-fit')).toBeVisible();await expect(popup.locator('.rm-pop-next')).toBeVisible();
 await popup.locator('.rm-pop-next').click();await expect.poll(async()=> (await info(page))?.selected).not.toBe(id);
 await page.reload({waitUntil:'domcontentloaded'});await expect(popup).toBeVisible({timeout:90000});
 const button=page.locator('.rm-projection-docked .rm-countries-mode-btn:visible,.rm-earth-projection-btn:visible').last();await expect(button).toBeVisible({timeout:15000});await button.click();
 await expect.poll(async()=>{const s=await info(page);return s?.projection===(initial==='2d'?'3d':'2d')&&s.ready;},{timeout:90000}).toBe(true);await expect(popup).toBeVisible({timeout:30000});
 await page.screenshot({path:testInfo.outputPath('oceans-seas.png')});expect(errors).toEqual([]);
});