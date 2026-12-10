const {chromium}=require('playwright-core');
const {execFileSync}=require('node:child_process');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin=process.env.BASE_URL||'https://www.moremaps.org';
const baseline='3d363916a4adced1a6bec145c5ee3f672a1a30cf';
const files=['world.js','ui.js','earth-graticule.js'];
const code=Object.fromEntries(['baseline','candidate'].map(mode=>[mode,Object.fromEntries(files.map(file=>{
 let source=execFileSync('git',['show',(mode==='baseline'?baseline:'HEAD')+':'+file],{encoding:'utf8',maxBuffer:10*1024*1024});
 if(file==='ui.js')source=source.replace('function fixPanels() {','function fixPanels() { window.__rmBenchPanelPasses=(window.__rmBenchPanelPasses||0)+1;');
 return [file,source];
}))]));
const scenarios=[
 {name:'Earth flat desktop',url:'/earth?lng=11&lat=26&z=4&v=33-37',width:1440,height:900,scene:'layer_earth_2d'},
 {name:'EEZ globe desktop',url:'/earth?lng=11&lat=26&z=6&v=36-3-1',width:1440,height:900,scene:'layer_eez_globe'},
 {name:'Earth flat narrow',url:'/earth?lng=11&lat=26&z=4&v=33-37',width:390,height:844,scene:'layer_earth_2d'},
 {name:'EEZ globe narrow',url:'/earth?lng=11&lat=26&z=6&v=36-3-1',width:390,height:844,scene:'layer_eez_globe'}
];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function median(values){values=[...values].sort((a,b)=>a-b);return values[Math.floor(values.length/2)];}
function metricMap(result){return Object.fromEntries(result.metrics.map(x=>[x.name,x.value]));}
async function bench(browser,scenario,mode,rep){
 const context=await browser.newContext({viewport:{width:scenario.width,height:scenario.height}});
 const page=await context.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.route(/\/((world|ui|earth-graticule)\.js)(?:\?|$)/,route=>{
   const url=new URL(route.request().url()),file=url.pathname.split('/').pop();
   if(url.origin!==origin||!code[mode][file])return route.continue();
   return route.fulfill({status:200,contentType:'application/javascript',body:code[mode][file]});
  });
  const start=Date.now();
  await page.goto(origin+scenario.url,{waitUntil:'domcontentloaded',timeout:45000});
  await page.waitForFunction(scene=>{
   const layer=window[scene];return !!(layer&&window.map&&map.hasLayer(layer)&&layer._container?.isConnected&&layer._renderer?.info?.render?.frame>0);
  },scenario.scene,{timeout:45000});
  const readyMs=Date.now()-start;
  await delay(800);
  const cdp=await context.newCDPSession(page);await cdp.send('Performance.enable');
  const before=metricMap(await cdp.send('Performance.getMetrics')),panelBefore=await page.evaluate(()=>window.__rmBenchPanelPasses||0);
  const t0=Date.now();
  // Identical 60 pointer moves across an actual, ready map. Record task time,
  // elapsed time and number of layout passes, not a guessed percentage.
  const x=scenario.width*.55,y=scenario.height*.44;
  await page.mouse.move(x,y);await page.mouse.down();
  for(let i=1;i<=60;i++){
   await page.mouse.move(x+Math.sin(i/15*Math.PI)*scenario.width*.16,y+Math.sin(i/30*Math.PI)*55);
   await delay(16);
  }
  await page.mouse.up();await delay(400);
  const elapsedMs=Date.now()-t0;
  const after=metricMap(await cdp.send('Performance.getMetrics')),panelAfter=await page.evaluate(()=>window.__rmBenchPanelPasses||0);
  const row={scenario:scenario.name,mode,rep,readyMs,elapsedMs,panelPasses:panelAfter-panelBefore,taskMs:Math.round((after.TaskDuration-before.TaskDuration)*1000),scriptMs:Math.round((after.ScriptDuration-before.ScriptDuration)*1000),layoutMs:Math.round((after.LayoutDuration-before.LayoutDuration)*1000),styleMs:Math.round((after.RecalcStyleDuration-before.RecalcStyleDuration)*1000),errors};
  console.log('SAMPLE '+JSON.stringify(row));return row;
 }finally{await context.close();}
}
(async()=>{
 const executablePath=process.env.CHROME_BIN||'/usr/bin/google-chrome';
 const browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader','--use-angle=swiftshader','--no-sandbox']});
 try{
  const samples=[];
  for(const scenario of scenarios)for(let rep=0;rep<2;rep++)for(const mode of rep%2?['candidate','baseline']:['baseline','candidate']){
   try{samples.push(await bench(browser,scenario,mode,rep));}catch(e){console.log('FAIL '+JSON.stringify({scenario:scenario.name,mode,rep,error:String(e)}));}
  }
  const summary=[];
  for(const scenario of scenarios){
   const b=samples.filter(r=>r.scenario===scenario.name&&r.mode==='baseline'),c=samples.filter(r=>r.scenario===scenario.name&&r.mode==='candidate');
   if(!b.length||!c.length)continue;
   const row={scenario:scenario.name,baselineSamples:b.length,candidateSamples:c.length};
   for(const k of ['readyMs','elapsedMs','taskMs','scriptMs','layoutMs','styleMs','panelPasses']){
    const old=median(b.map(r=>r[k])),next=median(c.map(r=>r[k]));row[k]={old,next,reductionPct:old?Math.round((1-next/old)*1000)/10:null};
   }
   summary.push(row);
  }
  console.log('BENCHMARK SUMMARY '+JSON.stringify(summary));fs.writeFileSync('earth-performance.json',JSON.stringify({samples,summary},null,2));
  assert.equal(samples.length,scenarios.length*4,'Incomplete benchmark');
  assert(samples.filter(s=>s.mode==='candidate').every(s=>!s.errors.length),'Candidate page errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
