const {test,expect}=require('@playwright/test');
const base=process.env.BASE_URL||'https://www.moremaps.org';
const info=page=>page.evaluate(()=>window.rmEarthMarine?.stats());
for(const narrow of [false,true])for(const initial of ['2d','3d'])test('Oceans & Seas '+initial+' '+(narrow?'narrow':'wide'),async({page},testInfo)=>{
 test.setTimeout(180000);await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
 const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
 await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes('earth-globe-options.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes')}catch{return false}},{timeout:120000}).toBe(true);
 const v=(initial==='3d'?'1-':'')+'33-63';await page.goto(base+'/earth?v='+v+'&lat=25&lng=-90&z=4',{waitUntil:'domcontentloaded'});
 await expect.poll(async()=>{const s=await info(page);return s?.ready&&s.features===294&&s.projection===initial&&(initial==='2d'||s.vector);},{timeout:90000}).toBe(true);
 const picks=await page.evaluate(()=>[[25,-90],[43,35],[26,51],[20,-150],[50,15]].map(([lat,lon])=>window.rmEarthMarine.pick(lat,lon)));
 expect(picks.slice(0,4)).toEqual(['1159115399','1159115171','1159115597','1159115079']);expect(picks[4]).toBeNull();
 const row=page.locator('.rm-marine-cb');await expect(row).toBeChecked();
 await expect(page.locator('.rm-marine-country-labels .rm-timezones-country-label:visible')).toHaveCount(0);
 if(initial==='3d')expect(await page.evaluate(()=>{const g=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x?._group?.getObjectByName('rmMarineVector'));return !!g&&!g._group.getObjectByName('rmMarineCountryOutlines');})).toBe(true);
 const target=page.locator('.rm-earth-marine-canvas');await expect(target).toHaveCount(1);
 const label=page.locator('.rm-marine-label-layer .rm-countries-globe-label:visible').first();
 await expect(label).toBeVisible({timeout:15000});
 const shared=await label.evaluate(el=>{const ref=document.createElement('div');ref.className='rm-countries-globe-label';ref.textContent=el.textContent;el.parentElement.appendChild(ref);const a=getComputedStyle(el),b=getComputedStyle(ref);const keys=['fontFamily','fontSize','fontWeight','textShadow','color','borderRadius','padding'];const ok=keys.every(k=>a[k]===b[k]);ref.remove();return ok;});
 expect(shared).toBe(true);

 if(initial==='2d'){const count=await target.evaluate(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4*61)if(d[i]===255)n++;return n});expect(count).toBeGreaterThan(50);}
 const id=picks[0];const rect=await target.boundingBox();await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2);await expect.poll(async()=> (await info(page))?.selected,{timeout:15000}).toBe(id);
 const popup=page.locator('.rm-marine-popup');await expect(popup).toBeVisible({timeout:90000});await expect(popup).toContainText('Gulf of Mexico');await expect(popup).toContainText('km²');await expect(popup.locator('a[href*="wik"]')).toHaveCount(1);
 const action=name=>popup.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 await expect(action('Zoom to polygon')).toBeVisible({timeout:15000});await expect(action('Next')).toBeVisible({timeout:15000});
 await action('Next').click();await expect.poll(async()=> (await info(page))?.selected).not.toBe(id);
 await page.reload({waitUntil:'domcontentloaded'});await expect(popup).toBeVisible({timeout:90000});
 const button=page.locator('.rm-projection-docked .rm-countries-mode-btn:visible,.rm-earth-projection-btn:visible').last();await expect(button).toBeVisible({timeout:15000});await button.click();
 await expect.poll(async()=>{const s=await info(page);return s?.projection===(initial==='2d'?'3d':'2d')&&s.ready;},{timeout:90000}).toBe(true);await expect(popup).toBeVisible({timeout:30000});
 await page.screenshot({path:testInfo.outputPath('oceans-seas.png')});
 await assertEmptyClickCloses(page,initial==='2d'?'3d':'2d','marine','sea');expect(errors).toEqual([]);
});
// Exercise real map input on an unoccupied point, not the close API.
async function assertEmptyClickCloses(page, mode, kind, param){
 const canvas=page.locator(kind==='marine'?'.rm-earth-marine-canvas':'.rm-earth-timezones-canvas');
 const popup=page.locator(kind==='marine'?'.rm-marine-popup':'.rm-timezones-popup');
 const url=new URL(page.url());url.searchParams.set('z',mode==='3d'?'-3':'0');url.searchParams.set('lat','26');url.searchParams.set('lng','11');
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await expect(popup).toBeVisible({timeout:90000});await expect(canvas).toHaveCount(1);
 const pos=await page.evaluate(({mode,kind})=>{
  const g=mode==='2d'?window.layer_earth_2d:[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(x=>x&&map.hasLayer(x));
  if(!g?._container)return null;const r=g._container.getBoundingClientRect();
  const api=kind==='marine'?window.rmEarthMarine:window.rmEarthTimeZones;
  for(let y=r.top+60;y<r.bottom-30;y+=24)for(let x=r.left+60;x<r.right-30;x+=24){
   const el=document.elementFromPoint(x,y);if(!el||!g._container.contains(el)||el.closest('button,a,input,select,label,.mm-control,.rm-countries-globe-popup,.rm-popup-docked,.rm-mobile-detail-sheet,.rm-lightbox,.leaflet-control'))continue;
   let ll=null;
   if(mode==='2d'){const p=g._ppu(),lon=g._flatCenter.x+(x-r.left-r.width/2)/p,latY=g._flatCenter.z+(y-r.top-r.height/2)/p;if(Math.abs(lon)<=180&&Math.abs(latY)<=180)ll={lng:lon,lat:Math.atan(Math.sinh(-latY*Math.PI/180))*180/Math.PI};}
   else if(g._latLngFromEvent)ll=g._latLngFromEvent({clientX:x,clientY:y});
   else{const rr=g._renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((x-rr.left)/rr.width*2-1,1-(y-rr.top)/rr.height*2),g._camera);const p=ray.ray.clone().applyMatrix4(new THREE.Matrix4().copy(g._group.matrixWorld).invert()).intersectSphere(new THREE.Sphere(new THREE.Vector3(),1),new THREE.Vector3());if(p)ll={lat:Math.asin(p.y)*180/Math.PI,lng:((Math.atan2(p.z,-p.x)*180/Math.PI)%360+360)%360-180};}
   if(!ll||!api.pick(ll.lat,ll.lng))return {x,y};
  }return null;
 },{mode,kind});expect(pos,'empty map location').not.toBeNull();
 await page.mouse.click(pos.x,pos.y);
 await expect(popup).toHaveCount(0,{timeout:15000});
 await expect.poll(()=>page.evaluate(p=>new URLSearchParams(location.search).get(p),param)).toBeNull();
 await page.reload({waitUntil:'domcontentloaded'});await expect(canvas).toHaveCount(1,{timeout:90000});await expect(popup).toHaveCount(0);
 const stale=new URL(page.url());stale.searchParams.set(param,'not-a-real-feature');await page.goto(stale.href,{waitUntil:'domcontentloaded'});
 await expect(canvas).toHaveCount(1,{timeout:90000});await expect.poll(()=>page.evaluate(p=>new URLSearchParams(location.search).get(p),param),{timeout:15000}).toBeNull();await expect(popup).toHaveCount(0);
}
