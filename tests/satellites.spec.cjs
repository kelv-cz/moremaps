const {test,expect}=require('@playwright/test');
const base='https://www.moremaps.org';
for(const globe of [false,true])for(const narrow of [false,true]){
 test('live satellites '+(globe?'3D':'2D')+' '+(narrow?'mobile':'desktop'),async({page},info)=>{
  test.setTimeout(240000);
  await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
  const errors=[],logs=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.text().includes('Moremaps satellites'))logs.push(m.text());});
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('20261210-satellite-detail-1')}catch{return false}},{timeout:120000}).toBe(true);
  await page.goto(base+'/earth?z=2&lat=35&lng=15&v='+(globe?'1-':'')+'33-37',{waitUntil:'domcontentloaded'});
  const icon=page.locator('.rm-lighting-icon-satellite');
  if(narrow){const mobile=page.locator('.rm-lighting-mobile-toggle');await expect(mobile).toBeVisible({timeout:30000});await mobile.click();}
  await expect(icon).toBeVisible({timeout:30000});await icon.click();
  const stats=()=>page.evaluate(()=>window.rmEarthSatellites?.stats());
  try{
   await expect.poll(async()=>{const s=await stats();return !!s?.ready&&s.count>1000&&s.drawn>20},{timeout:90000}).toBe(true);
   await expect(icon).toHaveAttribute('aria-pressed','true');
   expect(new URL(page.url()).searchParams.get('v').split('-')).toContain('56');
   console.log('Satellite stats',JSON.stringify(await stats()));
   const filters=page.locator('.rm-satellite-filters');
   await expect(filters).toBeVisible();
   await expect(filters.locator('input[type=checkbox]')).toHaveCount(5);
   await filters.getByRole('button',{name:'None',exact:true}).click();
   await expect.poll(async()=>{const s=await stats();return [s.mask,s.drawn]}).toEqual([0,0]);
   await filters.getByRole('checkbox',{name:'Starlink',exact:true}).check();
   await expect.poll(async()=>{const s=await stats();return s.mask===1&&s.drawnCategories[0]>0&&s.drawnCategories.slice(1).every(n=>n===0)},{timeout:20000}).toBe(true);
   await page.reload({waitUntil:'domcontentloaded'});
   await expect.poll(async()=>{const s=await stats();return s?.mask===1&&s?.drawnCategories[0]>0&&s.drawnCategories.slice(1).every(n=>n===0)},{timeout:90000}).toBe(true);
   await expect(filters.getByRole('checkbox',{name:'Starlink',exact:true})).toBeChecked();
   await filters.getByRole('button',{name:'All',exact:true}).click();
   await expect.poll(async()=>{const s=await stats();return s.mask===31&&s.drawn>20},{timeout:20000}).toBe(true);

   expect((await stats()).categories[3]).toBe(2);
   // Each station has a stable NORAD identity and the ordinary responsive detail.
   for(const id of [25544,48274]){
    const target=new URL(page.url());target.searchParams.set('sat',String(id));await page.goto(target.toString(),{waitUntil:'domcontentloaded'});
    const detail=page.locator('.rm-countries-globe-popup.rm-satellite-detail');
    await expect(detail).toBeVisible({timeout:90000});await expect(detail.locator('[data-id]')).toHaveText(String(id));
    await expect(detail).toHaveClass(narrow?/rm-mobile-detail-sheet/:/rm-popup-docked/);
    await expect(detail.locator('[data-height]')).not.toHaveText('—',{timeout:15000});
    const rect=await detail.boundingBox(),vp=page.viewportSize();
    if(narrow)expect(Math.abs(rect.y+rect.height-vp.height)).toBeLessThan(5);else expect(Math.abs(rect.x+rect.width-vp.width)).toBeLessThan(15);
    await info.attach('station-'+id,{body:await page.screenshot(),contentType:'image/png'});
    await detail.getByRole('button',{name:'Close detail'}).click();await expect(detail).toHaveCount(0);
    expect(new URL(page.url()).searchParams.has('sat')).toBe(false);
   }
   const image=page.locator('.rm-earth-satellites');
   await expect(image).toBeVisible();
   const snapshot=()=>image.evaluate(e=>{const p=e.getContext('2d').getImageData(0,0,e.width,e.height).data;let hash=2166136261;for(let i=3;i<p.length;i+=4)hash=Math.imul(hash^p[i],16777619)>>>0;return hash;});
   const before=await snapshot();await expect.poll(snapshot,{timeout:15000}).not.toBe(before);
   await info.attach('satellites',{body:await page.screenshot(),contentType:'image/png'});
   await page.reload({waitUntil:'domcontentloaded'});
   await expect.poll(async()=>{const s=await stats();return !!s?.ready&&s.drawn>20},{timeout:90000}).toBe(true);
   if(narrow){const mobile=page.locator('.rm-lighting-mobile-toggle');await expect(mobile).toBeVisible();await mobile.click();}
   await icon.click();await expect(image).toHaveCount(0);expect((await stats()).ready).toBe(false);
   expect(errors).toEqual([]);
  }finally{console.log('Satellite diagnostics',JSON.stringify({stats:await stats(),errors,logs}));}
 });
}
