const { test, expect } = require('@playwright/test');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const version = '20261210-regression-fix-1';
const maps = ['earth','moon','mars','solar','stars','milkyway','local-group','laniakea','universe'];
const sceneNames = ['layer_countries_globe','layer_eez_globe','layer_earth_globe','layer_moon_globe','layer_mars_globe','layer_solar_3d','layer_stars_3d','layer_milkyway_3d','layer_localgroup_3d','layer_laniakea_3d','layer_universe_3d'];
function query(key, mode) {
  if(key==='earth') return mode==='3d'?'v=1-33-37':'v=33-37';
  if(key==='moon'||key==='mars') return mode==='3d'?'g=1':'';
  return mode==='3d'?'v=2':'';
}
function snapshot(names) {
  const identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
  const dock=document.querySelector('#map .rm-projection-docked');
  const controls=dock?[...dock.children].filter(x=>{const r=x.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(x).visibility!=='hidden';}):[];
  const group=controls.length===1?controls[0]:null;
  const btn=group&&group.querySelector('.rm-moon-mode-btn:last-child,.rm-countries-mode-btn:last-child');
  const attached=names.filter(name=>{const layer=window[name];return layer&&window.map&&map.hasLayer(layer);});
  const layer=attached.length===1?window[attached[0]]:null;
  const canvas=layer&&layer._container&&layer._container.querySelector('canvas');
  const frame=layer&&layer._renderer&&layer._renderer.info.render.frame;
  const camera=layer&&layer._camera;
  return {key:identity&&identity.key,mode:identity&&identity.projection,controls:controls.length,
    active:!!(btn&&btn.classList.contains('is-active')),loading:!!(btn&&btn.classList.contains('rm-projection-loading')),
    attached,drawn:!!(canvas&&canvas.width&&canvas.height&&frame>0),
    fov:camera&&camera.fov, distance:layer&&Number(layer._dist), cameraZ:camera&&camera.position&&camera.position.z};
}
for(const key of maps) for(const narrow of [false,true]) {
  test(key+' projection stability '+(narrow?'mobile':'desktop'), async ({page},info)=>{
    test.setTimeout(150000);
    await page.setViewportSize(narrow?{width:390,height:844}:{width:1440,height:900});
    // A deployment and this workflow may be started by nearby commits.
    await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes(version)}catch{return false}},{timeout:90000,intervals:[3000]}).toBe(true);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const get=()=>page.evaluate(snapshot,sceneNames);
    const ready=async(mode)=>{
      try{
      await expect.poll(async()=>{const s=await get();return s.key===key&&s.mode===mode&&s.controls===1&&s.active===(mode==='3d')&&!s.loading&&(mode==='3d'?s.attached.length===1&&s.drawn:s.attached.length===0)},{timeout:30000}).toBe(true);
      }catch(e){const state=await get();console.error('Projection failed',key,narrow,mode,JSON.stringify(state));await info.attach('projection-state',{body:JSON.stringify({expected:mode,state,url:page.url()},null,2),contentType:'application/json'});throw e;}
    };
    const stable=async(mode)=>{
      const samples=await page.evaluate(({source,names})=>new Promise(resolve=>{
        const read=(0,eval)('('+source+')');let values=[],start=performance.now();
        function frame(){values.push(read(names));if(performance.now()-start<1000)requestAnimationFrame(frame);else resolve(values);}
        requestAnimationFrame(frame);
      }),{source:snapshot.toString(),names:sceneNames});
      for(const s of samples){expect(s.controls).toBe(1);expect(s.key).toBe(key);expect(s.mode).toBe(mode);expect(s.active).toBe(mode==='3d');expect(s.loading).toBe(false);expect(s.attached.length).toBe(mode==='3d'?1:0);}
      if(mode==='3d'){
        const first=samples[0];for(const s of samples){expect(s.attached).toEqual(first.attached);expect(s.drawn).toBe(true);if(Number.isFinite(first.fov)&&Number.isFinite(s.fov))expect(Math.abs(first.fov-s.fov)).toBeLessThan(0.1);if(Number.isFinite(first.distance)&&Number.isFinite(s.distance))expect(Math.abs(first.distance-s.distance)).toBeLessThan(0.01);}
      }
    };
    const toggle=page.locator('#map .rm-projection-docked button[aria-label="3D View"]:visible').last();
    try{
      await page.goto(base+'/'+key+'?'+query(key,'2d'),{waitUntil:'domcontentloaded'});
      await ready('2d');await stable('2d');
      await toggle.click();await ready('3d');await stable('3d');
      await toggle.click();await ready('2d');await stable('2d');
      await page.goto(base+'/'+key+'?'+query(key,'3d'),{waitUntil:'domcontentloaded'});
      await ready('3d');await stable('3d');
      // Resize without navigating or changing camera state.
      await page.setViewportSize(narrow?{width:1440,height:900}:{width:390,height:844});
      await ready('3d');await stable('3d');
      expect(errors).toEqual([]);
    }finally{await info.attach('javascript-errors',{body:JSON.stringify(errors,null,2),contentType:'application/json'});}
  });
}
