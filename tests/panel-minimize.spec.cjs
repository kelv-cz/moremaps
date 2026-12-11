const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const narrow of [false,true])test('Independent legend and icon panel minimizers '+(narrow?'mobile':'desktop'),async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-satellite-minimize-2')}catch{return false}},{timeout:120000}).toBe(true);
 await page.goto(base+'/earth?lat=26&lng=11&z=2&v=1-49-56-37',{waitUntil:'domcontentloaded'});
 const legend=page.locator('.rm-earth-map-info-panel');
 if(narrow){await expect(page.locator('.rm-earth-map-info-toggle')).toBeVisible({timeout:30000});await page.locator('.rm-earth-map-info-toggle').click();}
 await expect(legend).toBeVisible({timeout:30000});
 const button=legend.locator('.rm-mini-panel-toggle');
 await expect(button).toHaveText('−');
 const before=await legend.boundingBox();
 await button.click();await expect(button).toHaveText('+');await expect(legend.locator('.rm-earth-climate-legend')).toBeHidden();
 const after=await legend.boundingBox();expect(after.height).toBeLessThan(before.height);
 await expect.poll(()=>new URL(page.url()).searchParams.get('v')).toContain('49');
 await button.click();await expect(legend.locator('.rm-earth-climate-legend')).toBeVisible();
 const sat=page.locator('.rm-satellite-filters');await expect(sat).toBeVisible({timeout:30000});
 const s=sat.locator('.rm-mini-panel-toggle'),state=await sat.locator('[data-satellite-type]').evaluateAll(nodes=>nodes.map(n=>n.checked));
 await s.click();await expect(sat).toBeHidden();
 await expect.poll(()=>new URL(page.url()).searchParams.get('v')).toContain('56');
 await page.evaluate(()=>window.rmEarthSatellites.updateFilters());await expect(sat).toBeHidden();
 await page.evaluate(()=>window.rmEarthSatellites.toggle());await expect(sat).toBeHidden();
 await page.evaluate(()=>window.rmEarthSatellites.toggle());await expect(sat).toBeVisible();await expect(s).toHaveText('−');
 expect(await sat.locator('[data-satellite-type]').evaluateAll(nodes=>nodes.map(n=>n.checked))).toEqual(state);
 await page.evaluate(()=>window.rmMakePanelMinimizable(document.querySelector('.rm-satellite-filters'),'Satellites'));
 await expect(sat.locator('.rm-mini-panel-toggle')).toHaveCount(1);
});
