const { test, expect } = require('@playwright/test');
const base = 'https://www.moremaps.org';
const version = '20261212-localgroup3d-gl-labels-4';
const baseline = '40cc7e4e26e00f3b41ac68846f7bae5a5fa447b3';
test('Live Local Galaxies 3D performance, before/after and neighbouring maps', async ({ browser, request }) => {
  test.setTimeout(300000);
  await expect.poll(async()=>{try{const r=await request.get(base+'/local-group?perf='+Date.now(),{headers:{'Cache-Control':'no-cache'}});return (await r.text()).includes('lazy.js?v='+version);}catch{return false;}},{timeout:60000,intervals:[3000]}).toBe(true);
  const old=await fetch('https://api.github.com/repos/kelv-cz/moremaps/contents/localgroup3d.js?ref='+baseline,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github.raw+json'}});
  if(!old.ok)throw Error('Baseline retrieval HTTP '+old.status);
  const oldScript=await old.text();
  if(!oldScript.includes('rmAstronomyNeedsRender')||oldScript.includes('function localFrameChanged'))throw Error('Incorrect baseline source');
  const results=[];
  async function measure(kind, key, width, height, dpr, before){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'});
    const page=await context.newPage();const errors=[];const shaderErrors=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/shader error|webgl.*error/i.test(m.text()))shaderErrors.push(m.text());});
    let sourceSeen=false;
    if(key==='localgroup')await page.route('**/localgroup3d.js?*',async route=>{
      const response=await route.fetch();const body=await response.text();
      if(!body.includes('_buildLabelAtlas:function'))throw Error('Unexpected live renderer version');
      sourceSeen=true;
      await route.fulfill({response,body:before?oldScript:body});
    });
    try {
      const slug=key==='localgroup'?'local-group':key;
      await page.goto(base+'/'+slug+'?v=2&z=4&lat=26&lng=11',{waitUntil:'domcontentloaded',timeout:30000});
      await page.waitForFunction(k=>{const s=window['layer_'+k+'_3d'];return !!(s?._container?.isConnected&&s._renderer&&s._markers?.length&&s._renderer.info.render.calls>0);},key,{timeout:30000});
      if(key==='localgroup')expect(sourceSeen).toBe(true);
      const data=await page.evaluate(async k=>{
        const s=window['layer_'+k+'_3d'],r=s._renderer,gl=r.getContext();
        const original=r.render;let draws=0,submitMs=0;
        r.render=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{draws++;submitMs+=performance.now()-start;}};
        const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
        try{
          await sleep(400);
          draws=0;submitMs=0;await sleep(1500);const idle=draws;
          const trials=[];
          for(let t=0;t<2;t++){
            draws=0;submitMs=0;
            const y=s._rotY,x=s._rotX,start=performance.now();let last=start,frames=[];
            await new Promise(resolve=>{function tick(now){const dt=now-start;frames.push(now-last);last=now;s._rotY=y+dt*.0006;s._rotX=x+.15*Math.sin(dt*.002);if(dt<2200)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
            const elapsed=performance.now()-start;
            frames.sort((a,b)=>a-b);
            trials.push({fps:draws*1000/elapsed,draws,elapsedMs:elapsed,p95FrameMs:frames[Math.floor(frames.length*.95)],meanSubmitMs:draws?submitMs/draws:null});
            s._rotY=y;s._rotX=x;await sleep(200);
          }
          const diagnostics=[];
          const sprite=s._galaxyPoints,layer=s._markerLayer;
          if(k==='localgroup'&&s._lgLabelMesh&&trials.some(t=>t.fps<20)){
            const project=s._projectMarkers,display=layer.style.display,visible=sprite.visible;
            async function probe(mode){
              const start=performance.now(),y=s._rotY;let callbacks=0;
              await new Promise(resolve=>{function tick(now){callbacks++;s._rotY=y+(now-start)*.0006;if(now-start<1200)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
              diagnostics.push({mode,fps:callbacks*1000/(performance.now()-start)});
            }
            try{
              sprite.visible=false;await probe('no-galaxy-mesh');
              sprite.visible=visible;s._lgLabelMesh.visible=false;await probe('no-gl-labels');
              s._lgLabelMesh.visible=true;layer.style.display='none';await probe('hidden-dom-markers');
              s._projectMarkers=()=>{};await probe('no-marker-projection');
              r.render=()=>{};await probe('no-webgl-or-markers');
            }finally{sprite.visible=visible;layer.style.display=display;s._projectMarkers=project;r.render=original;}
          }
          return {idle,markers:s._markers.length,width:s._container.clientWidth,height:s._container.clientHeight,pixelRatio:r.getPixelRatio(),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],antialias:gl.getContextAttributes().antialias,trials,diagnostics,galaxyCount:s._galaxyPoints?.geometry?.attributes?.position?.count||0,labelHits:s._lgHits?.length||0,labelInstances:s._lgLabelMesh?.geometry?.instanceCount||0};
        }finally{r.render=original;}
      },key);
      expect(data.markers).toBeGreaterThan(0);expect(data.trials.every(t=>t.draws>0)).toBe(true);
      const out={kind,key,width,height,dpr,...data,errors,shaderErrors};
      results.push(out);console.log('PERF_RESULT '+JSON.stringify(out));
      expect(shaderErrors).toEqual([]);
      if(key==='localgroup'&&!before){
        expect(data.idle).toBe(0);expect(data.galaxyCount).toBe(data.markers);expect(data.labelInstances).toBeGreaterThan(0);expect(data.labelHits).toBeGreaterThan(0);
        const point=await page.evaluate(()=>{
          const s=window.layer_localgroup_3d,mesh=s._lgLabelMesh,r=s._renderer,gl=r.getContext(),rect=s._container.getBoundingClientRect();
          const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,a=new Uint8Array(w*h*4),b=new Uint8Array(w*h*4);
          mesh.visible=true;r.render(s._scene,s._camera);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
          mesh.visible=false;r.render(s._scene,s._camera);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
          mesh.visible=true;r.render(s._scene,s._camera);
          let nonzero=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])nonzero++;
          const candidates=s._lgHits.filter(h=>h.raster&&h.x>60&&h.x<rect.width-60&&h.y>110&&h.y<rect.height-110);
          for(const h of candidates){const x=h.x+rect.left,y=h.y+rect.top;const m=s._hitCatalog({clientX:x,clientY:y});if(m)return {x,y,name:m.__rmFeature.properties.name,nonzero};}
          return {nonzero};
        });
        expect(point.nonzero).toBeGreaterThan(0);expect(point.name).toBeTruthy();
        await page.mouse.click(point.x,point.y);
        await expect.poll(()=>page.evaluate(()=>window.layer_localgroup_3d._activeFeature?.properties?.name),{timeout:5000}).toBe(point.name);
        await expect(page.locator('#map .pop-wrap[data-rm-id]:visible').first()).toBeVisible({timeout:5000});
        await page.screenshot({path:'test-results/localgroup-'+width+'-'+dpr+'.png'});
        console.log('CLICK_RESULT '+JSON.stringify({width,dpr,name:point.name,nonzero:point.nonzero}));
        expect(errors).toEqual([]);
      }
    }finally{await context.close();}
  }
  await measure('before','localgroup',390,844,1,true);
  for(const [w,h,dpr] of [[390,844,1],[390,844,2],[1440,900,1]])await measure('after','localgroup',w,h,dpr,false);
  await measure('comparison','stars',390,844,1,false);
  await measure('comparison','laniakea',390,844,1,false);
  console.log('PERF_COMPLETE '+JSON.stringify(results));
  for(const entry of results.filter(r=>r.kind==='after'))expect(entry.trials.map(t=>t.fps).reduce((a,b)=>a+b)/entry.trials.length,`Local Galaxies ${entry.width}px DPR ${entry.dpr}`).toBeGreaterThan(20);
});
