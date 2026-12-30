/* The real site with real aircraft, in 2D and 3D. Run: node tests/flights-live.cjs */
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});let bad=0;
 for(const v of ['104-33','1-104-33','99-33']){
  const page=await browser.newPage({viewport:{width:1100,height:700}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('https://www.moremaps.org/earth?lat=39&lng=-95&z=5&v='+v,{waitUntil:'domcontentloaded'});await page.waitForTimeout(15000);
  const s=await page.evaluate(()=>{const f=window.rmEarthFlights?.stats();if(f)delete f.points;return {flights:f,scene:!!document.querySelector('.rm-earth-flat-scene canvas,.rm-countries-globe-layer canvas'),credit:document.querySelector('.mm-control-attribution')?.textContent};});
  const image=await page.screenshot({type:'jpeg',quality:45});
  console.log('RESULT',v,JSON.stringify({...s,errors}));if(v!=='99-33'&&!(s.flights?.drawn>50)||errors.length)bad++;
  console.log('IMG '+v+' '+image.toString('base64'));await page.close();
 }
 await browser.close();process.exit(bad?1:0);
})();
