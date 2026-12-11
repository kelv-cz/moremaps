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

for(const narrow of [false,true])for(const globe of [false,true])test('Country and EEZ physical DOM order '+(narrow?'mobile':'desktop')+' '+(globe?'3D':'2D'),async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-country-flow-1')}catch{return false}},{timeout:120000}).toBe(true);
 for(const type of ['country','eez']){
  await page.goto(base+'/earth/poland?lat=52&lng=19&z=5&v='+(globe?'1-':'')+'33-'+(type==='eez'?'3':'37'),{waitUntil:'domcontentloaded'});
  await expect.poll(()=>page.evaluate(()=>typeof window.rmUniversalPopupHtml),{timeout:45000}).toBe('function');
  const layout=await page.evaluate(type=>{
    const temp=document.createElement('template');temp.innerHTML=window.rmUniversalPopupHtml({type,id:1,name:'Test',code2:'pl',flag:'pl',coat:'pl',population:123,area:456,eez:789,capital:'Warsaw',web:'https://gov.pl',web_text:'https://poland.travel',desc:'Description',__rm_nav:'countries'});
    const root=temp.content.querySelector('.rm-country-flow'),facts=root.querySelector('.rm-country-facts-flow');
    return {root:Array.from(root.children,e=>e.classList.contains('rm-pop-col-media')?'photo':e.classList.contains('rm-pop-head')?'title':e.classList.contains('rm-pop-arrows')?'actions':e.classList.contains('rm-country-facts-flow')?'facts':e.classList.contains('rm-pop-description-block')?'description':'other'),facts:Array.from(facts.children,e=>e.classList.contains('rm-pop-ident')?'symbols':e.classList.contains('pop-links')?'links':e.querySelector('.pop-row-label')?.textContent),links:Array.from(facts.querySelectorAll('.pop-links>a'),e=>e.classList.contains('pop-link-tour')?'tourism':'government')};
  },type);
  expect(layout.root).toEqual(['photo','title','actions','facts','description']);
  expect(layout.facts).toEqual(['symbols','links','Population:','Area:',...(type==='eez'?['Exclusive Economic Zone area:']:[]),'Capital:']);
  expect(layout.links).toEqual(['tourism','government']);
  const popup=page.locator('.rm-country-flow').first();
  await expect(popup).toBeVisible({timeout:45000});
  const actual=await popup.evaluate(root=>{const facts=root.querySelector('.rm-country-facts-flow');return {orders:[...root.children,...facts.children].map(e=>getComputedStyle(e).order),desc:root.querySelector('.rm-pop-description-block')?.getBoundingClientRect().top,factsBottom:facts.getBoundingClientRect().bottom,symbols:[...facts.querySelectorAll('.rm-pop-ident img')].map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y}))};});
  expect(actual.orders.every(v=>v==='0')).toBe(true);
  if(actual.desc!==undefined)expect(actual.desc).toBeGreaterThanOrEqual(actual.factsBottom-1);
  if(actual.symbols.length===2)expect(actual.symbols[1].x).toBeGreaterThan(actual.symbols[0].x);
 }
});

for(const globe of [false,true])test('Full-height right detail stays above toolbar and More Maps '+(globe?'3D':'2D'),async({page})=>{
 test.setTimeout(180000);
 await page.setViewportSize({width:1440,height:900});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261211-full-height-detail-1')}catch{return false}},{timeout:120000}).toBe(true);
 await page.goto(base+'/earth/czechia?lat=50&lng=15&z=4&v='+(globe?'1-':'')+'33-37',{waitUntil:'domcontentloaded'});
 const panel=page.locator('#map>.rm-popup-docked').first(),quick=page.locator('.rm-tools-quickbar'),tools=page.locator('.rm-tools-control');
 await expect(panel).toBeVisible({timeout:45000});
 const close=panel.locator(':scope > :is(.mm-popup-close-button,.rm-countries-globe-popup-close,.rm-moon-globe-popup-close,.rm-mars-globe-popup-close)');
 const check=async()=>{
  await expect(quick).toBeHidden();await expect(tools).toBeHidden();
  const geometry=await panel.evaluate(p=>{const r=p.getBoundingClientRect(),m=document.querySelector('#map').getBoundingClientRect(),x=p.querySelector(':scope > :is(.mm-popup-close-button,.rm-countries-globe-popup-close,.rm-moon-globe-popup-close,.rm-mars-globe-popup-close)').getBoundingClientRect(),photo=p.querySelector('.rm-pop-photo').getBoundingClientRect();return {top:r.top-m.top,bottom:r.bottom-m.bottom,padding:getComputedStyle(p).paddingTop,closeRight:r.right-x.right,closeY:x.top-r.top,photoY:photo.top-r.top}});
  expect(Math.abs(geometry.top)).toBeLessThan(2);expect(Math.abs(geometry.bottom)).toBeLessThan(2);expect(geometry.padding).toBe('66px');expect(geometry.closeRight).toBeLessThan(16);expect(geometry.closeY).toBeLessThan(30);expect(geometry.photoY).toBeGreaterThanOrEqual(65);
 };
 await check();
 const maps=page.locator('.rm-maps-control > .mm-control-layers-toggle').first();await maps.click();await check();await maps.click();
 const photo=panel.locator('.rm-pop-photo').first();await photo.click();await expect(page.locator('.rm-lightbox.show')).toBeVisible({timeout:15000});
 await expect(quick).toBeHidden();await expect(tools).toBeHidden();await page.keyboard.press('Escape');await expect(page.locator('.rm-lightbox.show')).toHaveCount(0);await check();
 await close.click();await expect(panel).toHaveCount(0);await expect(quick).toBeVisible();await expect(tools).toBeVisible();
});
