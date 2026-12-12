const { test, expect } = require('@playwright/test');
const base='https://www.moremaps.org',version='20261212-localgroup3d-collision-5',baseline='40cc7e4e26e00f3b41ac68846f7bae5a5fa447b3';
test('Live Local Galaxies: projected collision handling, real rendered frames and clicks',async({browser,request})=>{
 test.setTimeout(180000);
 await expect.poll(async()=>{try{const r=await request.get(base+'/local-group?perf='+Date.now(),{headers:{'Cache-Control':'no-cache'}});const h=await r.text();return h.includes('lazy.js?v='+version)&&h.includes('six-maps-state.js?v='+version);}catch{return false;}},{timeout:60000,intervals:[3000]}).toBe(true);
 async function oldFile(path){const r=await fetch('https://api.github.com/repos/kelv-cz/moremaps/contents/'+path+'?ref='+baseline,{headers:{Authorization:'Bearer '+process.env.GITHUB_TOKEN,Accept:'application/vnd.github.raw+json'}});if(!r.ok)throw Error('Baseline '+path+' HTTP '+r.status);return r.text();}
 const oldScene=await oldFile('localgroup3d.js'),oldShared=await oldFile('six-maps-state.js');
 const results=[];
 async function measure(kind,key,width,height,dpr,before){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,serviceWorkers:'block'}),page=await context.newPage(),errors=[],shaderErrors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(/shader error|webgl.*error/i.test(m.text()))shaderErrors.push(m.text());});
  const seen=new Set();
  for(const [path,needle,old] of [['six-maps-state.js','function localgroupCollision(',oldShared],['localgroup3d.js','__rmLgScreenVisible',oldScene]]){
   await page.route('**/'+path+'?*',async route=>{const response=await route.fetch(),body=await response.text();if(!body.includes(needle))throw Error('Unexpected deployed '+path);seen.add(path);await route.fulfill({response,body:before?old:body});});
  }
  try{
   await page.goto(base+'/'+(key==='localgroup'?'local-group':key)+'?v=2&z=4&lat=26&lng=11',{waitUntil:'domcontentloaded',timeout:30000});
   await page.waitForFunction(k=>{const s=window['layer_'+k+'_3d'];return !!(s?._container?.isConnected&&s._renderer&&s._markers?.length&&s._renderer.info.render.calls>0);},key,{timeout:30000});
   expect(seen.has('six-maps-state.js')).toBe(true);if(key==='localgroup')expect(seen.has('localgroup3d.js')).toBe(true);
   const data=await page.evaluate(async k=>{
    const s=window['layer_'+k+'_3d'],r=s._renderer,gl=r.getContext(),sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms)),trials=[];
    await sleep(400);let frame=r.info.render.frame;await sleep(1500);const idle=r.info.render.frame-frame;
    for(let i=0;i<2;i++){
      const y=s._rotY,x=s._rotX,start=performance.now(),first=r.info.render.frame;let last=start,times=[];
      await new Promise(resolve=>{function tick(now){const dt=now-start;times.push(now-last);last=now;s._rotY=y+dt*.0006;s._rotX=x+.15*Math.sin(dt*.002);if(dt<1800)requestAnimationFrame(tick);else resolve();}requestAnimationFrame(tick);});
      const elapsed=performance.now()-start,frames=r.info.render.frame-first;times.sort((a,b)=>a-b);
      trials.push({fps:frames*1000/elapsed,frames,callbackFps:times.length*1000/elapsed,p95FrameMs:times[Math.floor(times.length*.95)]});
      s._rotY=y;s._rotX=x;await sleep(250);
    }
    const visible=s._markers.filter(m=>m.style.display!=='none'&&m.style.visibility!=='hidden').length;
    return {idle,markers:s._markers.length,visible,galaxyCount:s._galaxyPoints?.geometry?.attributes?.position?.count||0,pixelRatio:r.getPixelRatio(),buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],trials};
   },key);
   const out={kind,key,width,height,dpr,...data,errors,shaderErrors};results.push(out);console.log('PERF_RESULT '+JSON.stringify(out));
   expect(data.trials.every(t=>t.frames>0)).toBe(true);expect(shaderErrors).toEqual([]);
   if(key==='localgroup'&&!before){
    expect(data.idle).toBe(0);expect(data.markers).toBe(134);expect(data.galaxyCount).toBe(134);expect(data.visible).toBeGreaterThan(0);
    const point=await page.evaluate(()=>{const s=window.layer_localgroup_3d;for(const m of s._markers){if(m.style.display==='none'||m.style.visibility==='hidden')continue;const r=m.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;if(x<60||x>innerWidth-60||y<110||y>innerHeight-110)continue;const target=document.elementFromPoint(x,y);if(target&&m.contains(target))return {x,y,name:m.__rmFeature.properties.name};}return null;});
    expect(point).toBeTruthy();await page.mouse.click(point.x,point.y);
    await expect.poll(()=>page.evaluate(()=>window.layer_localgroup_3d._activeFeature?.properties?.name),{timeout:5000}).toBe(point.name);
    await expect(page.locator('#map .pop-wrap[data-rm-id]:visible').first()).toBeVisible({timeout:5000});
    console.log('CLICK_RESULT '+JSON.stringify({width,dpr,name:point.name}));
    await page.screenshot({path:'test-results/localgroup-'+width+'-'+dpr+'.png'});
    expect(errors).toEqual([]);
   }
  }finally{await context.close();}
 }
 await measure('before','localgroup',390,844,1,true);
 for(const [w,h,dpr] of [[390,844,1],[390,844,2],[1440,900,1]])await measure('after','localgroup',w,h,dpr,false);
 await measure('comparison','stars',390,844,1,false);await measure('comparison','laniakea',390,844,1,false);
 console.log('PERF_COMPLETE '+JSON.stringify(results));
 for(const entry of results.filter(r=>r.kind==='after'))expect(entry.trials.reduce((sum,t)=>sum+t.fps,0)/entry.trials.length,'Actual rendered FPS '+entry.width+'px DPR '+entry.dpr).toBeGreaterThan(20);
});
