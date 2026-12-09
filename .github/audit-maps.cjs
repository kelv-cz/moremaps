const {chromium,devices}=require('playwright');
const fs=require('fs');
const maps=[['earth','earth','?v=33','?v=1-33'],['moon','moon','','?g=1'],['mars','mars','','?g=1'],['solar','solar','','?v=2'],['stars','stars','','?v=2'],['milkyway','milkyway','','?v=2'],['local-group','localgroup','','?v=2'],['laniakea','laniakea','','?v=2'],['universe','universe','','?v=2']];
const mode=process.env.AUDIT_MODE;
const origin='https://www.moremaps.org';
(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']});
const context=await browser.newContext(mode==='mobile'?{...devices['Pixel 7']}:{viewport:{width:1280,height:800}});
const page=await context.newPage();
let errors=[],failures=[],results=[];
page.on('pageerror',e=>errors.push(String(e)));
page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))failures.push(r.url()+' '+r.failure()?.errorText)});
const args=(m,d)=>({key:m[1],d});
const current=({key,d})=>{let keys=d===2?['layer_'+key+'_2d']:key==='earth'?['layer_countries_globe','layer_earth_globe','layer_eez_globe']:['layer_'+key+(['moon','mars'].includes(key)?'_globe':'_3d')];return keys.map(k=>window[k]).find(x=>x&&x._container?.isConnected&&x._renderer&&x._camera&&window.map?.hasLayer(x));};
async function state(m,d){return page.evaluate(({key,d})=>{let keys=d===2?['layer_'+key+'_2d']:key==='earth'?['layer_countries_globe','layer_earth_globe','layer_eez_globe']:['layer_'+key+(['moon','mars'].includes(key)?'_globe':'_3d')];let s=keys.map(k=>window[k]).find(x=>x&&x._container?.isConnected&&x._renderer&&x._camera&&window.map?.hasLayer(x));if(!s)return null;return {canvas:[s._renderer.domElement.width,s._renderer.domElement.height],frame:s._renderer.info?.render?.frame,markers:s._markers?.length??null,children:s._group?.children.length??null,center:s._flatCenter?[s._flatCenter.x,s._flatCenter.z,s._flatZoom]:[s._rotX,s._rotY,s._dist??s._zoom],contextLost:s._renderer.getContext().isContextLost()};},{key:m[1],d});}
async function wait(m,d){await page.waitForFunction(({key,d})=>{let ks=d===2?['layer_'+key+'_2d']:key==='earth'?['layer_countries_globe','layer_earth_globe','layer_eez_globe']:['layer_'+key+(['moon','mars'].includes(key)?'_globe':'_3d')];return ks.some(k=>{let s=window[k];return s&&s._container?.isConnected&&window.map?.hasLayer(s)&&s._renderer?.info?.render?.frame>0&&!s._renderer.getContext().isContextLost();});},args(m,d),{timeout:22000});}
for(const m of maps){for(const d of [2,3]){
let start=Date.now();errors=[];failures=[];let result={map:m[0],dimension:d,mode};
try{
let r=await page.goto(origin+'/'+m[0]+m[d],{waitUntil:'domcontentloaded',timeout:30000});result.http=r?.status();await wait(m,d);result.readyMs=Date.now()-start;let before=await state(m,d);result.before=before;
let box=await page.evaluate(({key,d})=>{let ks=d===2?['layer_'+key+'_2d']:key==='earth'?['layer_countries_globe','layer_earth_globe','layer_eez_globe']:['layer_'+key+(['moon','mars'].includes(key)?'_globe':'_3d')];let s=ks.map(k=>window[k]).find(x=>x&&x._container?.isConnected&&window.map?.hasLayer(x));let r=s._container.getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*.42};},args(m,d));
await page.mouse.move(box.x,box.y);await page.mouse.down();await page.mouse.move(box.x+45,box.y+22,{steps:5});await page.mouse.up();await page.mouse.wheel(0,-120);await page.waitForTimeout(300);
let after=await state(m,d);result.after=after;result.moved=!!after&&JSON.stringify(before.center)!==JSON.stringify(after.center);result.ok=!!after&&!after.contextLost&&after.canvas.every(x=>x>0)&&result.moved;
}catch(e){result.error=String(e).slice(0,600);result.ok=false;}
result.errors=errors.slice(0,6);result.networkFailures=failures.slice(0,3);results.push(result);console.log('AUDIT '+JSON.stringify(result));}}
await browser.close();console.log('SUMMARY '+JSON.stringify({mode,passed:results.filter(x=>x.ok).length,total:results.length,failed:results.filter(x=>!x.ok).map(x=>[x.map,x.dimension,x.error||'no movement'])}));if(results.some(x=>!x.ok))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
