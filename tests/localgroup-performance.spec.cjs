const { test, expect } = require('@playwright/test');
const base = 'https://www.moremaps.org';
const version = '20261212-localgroup3d-perf-1';
const baseline = '40cc7e4e26e00f3b41ac68846f7bae5a5fa447b3';
test('Live Local Galaxies 3D performance, before/after and neighbouring maps', async ({ browser, request }) => {
  test.setTimeout(240000);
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
      if(!body.includes('function localFrameChanged'))throw Error('Unexpected live renderer version');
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
          return {idle,markers:s._markers.length,width:s._container.clientWidth,height:s._container.clientHeight,pixelRatio:r.getPixelRatio(),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],antialias:gl.getContextAttributes().antialias,trials};
        }finally{r.render=original;}
      },key);
      expect(data.markers).toBeGreaterThan(0);expect(data.trials.every(t=>t.draws>0)).toBe(true);
      const out={kind,key,width,height,dpr,...data,errors,shaderErrors};
      results.push(out);console.log('PERF_RESULT '+JSON.stringify(out));
      expect(shaderErrors).toEqual([]);
      if(key==='localgroup'&&!before)expect(data.idle).toBe(0);
    }finally{await context.close();}
  }
  for(const [w,h,dpr] of [[390,844,1],[390,844,2],[1440,900,1]]){
    await measure('before','localgroup',w,h,dpr,true);
    await measure('after','localgroup',w,h,dpr,false);
  }
  await measure('comparison','stars',390,844,1,false);
  await measure('comparison','laniakea',390,844,1,false);
  console.log('PERF_COMPLETE '+JSON.stringify(results));
});
