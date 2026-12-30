/* Flights layer with made-up aircraft: drawing, detail, empty click, reload, arrows, zoom,
   both projections, wide and narrow. Serves this checkout; other files come from the live site.
   Run: node tests/flights.cjs (needs playwright; OFFLINE=dir with three.min.js for no network) */
const fs=require('fs'),http=require('http'),path=require('path'),{chromium}=require('playwright');
const ROOT=path.join(__dirname,'..'),PORT=8198,BASE=`http://127.0.0.1:${PORT}`,OUT=process.env.OUT||'flights-report',OFFLINE=process.env.OFFLINE;
const TYPES={js:'text/javascript',css:'text/css',html:'text/html',svg:'image/svg+xml',png:'image/png',webp:'image/webp',json:'application/json',geojson:'application/json',gz:'application/gzip'};
let mode='ok';
function flights(){
 const time=Math.floor(Date.now()/1000)-(mode==='old'?3600:0),rows=[];let seed=7;const random=()=>(seed=seed*16807%2147483647)/2147483647;
 // One known aircraft in the middle of the map; the rest is spread over the world.
 rows.push(['49d001','CSA001',0,15,50,11000,250,90,0,5]);
 // Went down to the ground after the file was made: must not be drawn.
 rows.push(['49d002','LANDED',0,15.6,50.3,100,70,90,-5,60]);
 for(let i=0;i<10000;i++){const a=random()*360-180,b=Math.asin(random()*1.8-.9)*57.3;if(Math.hypot(a-15,b-50)<4)continue;rows.push([(0x500000+i).toString(16),'TST'+i,1,+a.toFixed(4),+b.toFixed(4),i%7?i%12000:null,i%9?230:null,i%11?i%360:null,.4,10]);}
 return JSON.stringify({time,countries:['Czech Republic','Testland'],rows});
}
const server=http.createServer(async(q,r)=>{
 const name=decodeURIComponent(q.url.split('?')[0]),page=!/\.\w+$/.test(name),file=page?path.join(ROOT,'index.html'):path.join(ROOT,path.normalize(name));
 if(file.startsWith(ROOT)&&fs.existsSync(file)&&fs.statSync(file).isFile()){r.writeHead(200,{'content-type':TYPES[file.split('.').pop()]||'application/octet-stream'});return r.end(fs.readFileSync(file));}
 if(OFFLINE){r.writeHead(404);return r.end();}
 try{const a=await fetch('https://www.moremaps.org'+q.url,{signal:AbortSignal.timeout(30000)});r.writeHead(a.status,{'content-type':a.headers.get('content-type')||''});r.end(Buffer.from(await a.arrayBuffer()));}catch(e){r.writeHead(502);r.end();}
});
const check=(ok,text)=>{if(!ok)throw Error(text);};
(async()=>{
 fs.mkdirSync(OUT,{recursive:true});await new Promise(d=>server.listen(PORT,'127.0.0.1',d));
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});let failed=0;
 for(const globe of [false,true])for(const narrow of [false,true]){
  const label=(globe?'3D':'2D')+(narrow?' phone':' wide'),errors=[],context=await browser.newContext({viewport:narrow?{width:390,height:780}:{width:1100,height:700}}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e.stack||e).slice(0,400)));mode='ok';
  await page.route(/googletagmanager|google-analytics|smartlook|rainviewer|matteason|open-meteo/,x=>x.abort());
  if(OFFLINE)await page.addInitScript(()=>{const land={type:'FeatureCollection',features:[{type:'Feature',properties:{name:'Testland',id:'TL'},geometry:{type:'Polygon',coordinates:[[[10,45],[20,45],[20,52],[10,52],[10,45]]]}}]};for(const n of ['flags','countries','coats','eez','cities'])window['json_'+n]=structuredClone(land);window.__rmCountriesDataReady=true;});
  if(OFFLINE)await page.route(/^https:/,x=>/three(\.min)?\.js/.test(x.request().url())?x.fulfill({path:path.join(OFFLINE,'three.min.js'),contentType:'text/javascript'}):x.abort());
  await page.route('**/moremaps-flights-cache/flights.json',x=>mode==='none'?x.fulfill({status:404,body:''}):x.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:flights()}));
  const stats=()=>page.evaluate(()=>window.rmEarthFlights?.stats()),wait=(f,text)=>page.waitForFunction(f,null,{timeout:60000}).catch(()=>{throw Error(text);});
  const param=()=>new URL(page.url()).searchParams.get('flight'),popup='.rm-flights-popup',shot=n=>page.screenshot({path:`${OUT}/${label.replace(' ','-')}-${n}.png`});
  const box=()=>page.evaluate(()=>{const r=document.querySelector('.rm-earth-flights').getBoundingClientRect();return {x:r.left,y:r.top};});
  const at=async id=>{const s=await stats(),b=await box(),p=s.points.find(p=>p.id===id);check(p,'the known aircraft is not on the map');return [b.x+p.x,b.y+p.y];};
  try{
   await page.goto(`${BASE}/earth?lat=50&lng=15&z=5&v=${globe?'1-':''}104-33`,{waitUntil:'domcontentloaded'});
   await wait(()=>window.rmEarthFlights?.stats().drawn>5,'no aircraft drawn');await page.waitForTimeout(2500);await shot('planes');
   check(!(await stats()).points.some(p=>p.id==='49d002'),'an aircraft that has landed is still drawn');
   const spot=await at('49d001');
   await page.evaluate(()=>{window.clicks=[];for(const type of ['pointerdown','pointermove','pointerup','click'])window.addEventListener(type,e=>window.clicks.push(type+' '+e.clientX+','+e.clientY+' '+e.target.tagName+'.'+e.target.className),true);});
   await page.mouse.click(...spot);
   await page.waitForSelector(popup,{timeout:30000}).catch(async()=>{throw Error('no detail after a click '+JSON.stringify(await page.evaluate(s=>{const t=performance.now();return new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const now=window.rmEarthFlights.stats();done({spot:s,clicks:window.clicks.slice(-8),url:location.search,frame:Math.round(performance.now()-t),state:now.state,point:now.points.find(p=>p.id==='49d001')});})));},spot)));});
   check(param()==='49d001','the address does not hold the aircraft');
   const text=await page.locator(popup).innerText();check(/CSA001/.test(text)&&/900 km\/h/.test(text)&&/11,000 m/.test(text),'wrong detail: '+text);await shot('detail');
   await page.reload({waitUntil:'domcontentloaded'});await page.waitForSelector(popup,{timeout:60000});check(param()==='49d001','selection lost after reload');
   await page.waitForTimeout(2500);
   // A click on the empty map closes the detail and keeps it closed.
   const empty=await page.evaluate(()=>{const c=document.querySelector('.rm-earth-flights').getBoundingClientRect(),s=window.rmEarthFlights.stats().points;for(let y=120;y<c.height-60;y+=14)for(let x=150;x<c.width-60;x+=14)if(s.every(p=>Math.hypot(p.x-x,p.y-y)>45)&&document.elementFromPoint(c.left+x,c.top+y)?.closest('.rm-earth-flat-scene,.rm-countries-globe-layer,canvas'))return [c.left+x,c.top+y];return null;});
   check(empty,'no empty place found');await page.mouse.click(...empty);await page.waitForSelector(popup,{state:'detached',timeout:10000});check(!param(),'selection stays in the address');
   await page.waitForTimeout(1500);check(!await page.locator(popup).count(),'the detail came back');
   await page.mouse.click(...await at('49d001'));await page.waitForSelector(popup);await page.keyboard.press('ArrowRight');
   await page.waitForFunction(()=>{const f=new URLSearchParams(location.search).get('flight');return f&&f!=='49d001';},null,{timeout:10000}).catch(()=>{throw Error('the arrow does not change the aircraft');});
   await page.waitForTimeout(1500);check(await page.locator(popup).count()===1,'no detail after the arrow');await page.keyboard.press('Escape');await page.waitForSelector(popup,{state:'detached'});
   // The aircraft moves: 250 m/s for 5 s. The globe stays farther away at the same zoom.
   await page.goto(`${BASE}/earth?lat=50&lng=15.05&z=9&v=${globe?'1-':''}104-33`,{waitUntil:'domcontentloaded'});await wait(()=>window.rmEarthFlights?.stats().points.some(p=>p.id==='49d001'),'aircraft missing at zoom 9');await page.waitForTimeout(5000);
   const a=await at('49d001');await page.waitForTimeout(5000);const b=await at('49d001');check(b[0]-a[0]>(globe?.05:1)&&Math.abs(b[1]-a[1])<2,'the aircraft does not fly east: '+a+' -> '+b);
   await page.goto(`${BASE}/earth?lat=30&lng=15&z=2.7&v=${globe?'1-':''}104-33`,{waitUntil:'domcontentloaded'});await wait(()=>window.rmEarthFlights?.stats().drawn>1000,'few aircraft from afar');await page.waitForTimeout(2500);await shot('world');
   for(mode of ['old','none']){await page.reload({waitUntil:'domcontentloaded'});await wait(()=>window.rmEarthFlights?.stats().state==='unavailable','no note about missing data ('+mode+')');check((await stats()).drawn===0,'old positions shown as live');}
   await page.evaluate(()=>{const q=new URLSearchParams(location.search);q.set('v',q.get('v').split('-').filter(i=>i!=='104').join('-'));history.replaceState(history.state,'','?'+q);window.dispatchEvent(new Event('rm-earth-globe-options'));});
   await page.waitForSelector('.rm-earth-flights',{state:'detached',timeout:10000});
   check(!errors.length,'script errors: '+errors.join(' | '));console.log('ok   '+label);
  }catch(e){failed++;console.log('FAIL '+label+': '+e.message.split('\n')[0]+(errors.length?'\n  '+errors.join('\n  '):''));await shot('fail').catch(()=>{});}
  await context.close();
 }
 await browser.close();process.exit(failed?1:0);
})();
