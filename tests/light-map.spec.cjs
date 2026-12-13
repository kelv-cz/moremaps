const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
for(const narrow of [false,true])test('Light Map '+(narrow?'narrow':'wide'),async({page})=>{
 test.setTimeout(180000);await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 const tiles=new Set();page.on('response',r=>{if(r.ok()&&r.url().includes('basemaps.cartocdn.com/rastertiles/light_all/'))tiles.add(r.url())});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('routes.js?v=20261213-light-map-1')}catch{return false}},{timeout:120000}).toBe(true);
 await page.goto(base+'/earth?v=62&lat=26&lng=11&z=3',{waitUntil:'domcontentloaded'});
 const active=()=>page.evaluate(()=>{const v=new URLSearchParams(location.search).get('v')?.split('-')||[];return v.includes('62')&&!v.includes('35')&&window.__rmEarthBaseKey==='light'&&!!document.querySelector('.rm-earth-basemap-thumb-light.is-active')});
 await expect.poll(active,{timeout:30000}).toBe(true);
 await expect.poll(()=>tiles.size,{timeout:30000}).toBeGreaterThan(0);
 const light=page.locator('.rm-earth-basemap-thumb-light').first();
 expect(await light.evaluate(el=>el.previousElementSibling?.dataset.k)).toBe('dark');
 await page.reload({waitUntil:'domcontentloaded'});await expect.poll(active,{timeout:30000}).toBe(true);
 const btn=page.locator('.rm-projection-docked .rm-countries-mode-btn:visible,.rm-earth-projection-btn:visible').last();
 await expect(btn).toBeVisible({timeout:15000});await btn.click();
 await expect.poll(()=>page.evaluate(()=>[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].some(g=>g&&map.hasLayer(g)&&g._baseKey==='light')),{timeout:45000}).toBe(true);
 await expect.poll(active,{timeout:30000}).toBe(true);
 await page.screenshot({path:test.info().outputPath('light-globe.png')});
});