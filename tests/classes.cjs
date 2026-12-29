/* temporary: every class and id that ever appears on the page */
const fs=require('fs'),{chromium}=require('playwright'),LIVE='https://www.moremaps.org';
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const seen=new Set();
const E=['5-33','4-33','1-37-33','1-37-32','1-5-33','33-37','36-37','1-37-36','39-37','42-37'];const f=await b.newPage();await f.goto(LIVE+'/earth?lat=20&lng=0&z=2.7&v=5-33');await f.waitForTimeout(8000);
const ids=await f.evaluate(()=>[...new Set(RMLayers.choiceIds().map(String).concat(RMLayers.all().filter(e=>!e.detailOf).map(e=>String(e.id))))]);await f.close();
const U=[];for(const id of ids){U.push(`/earth?lat=30&lng=15&z=3&v=${id}-33`,`/earth?lat=30&lng=15&z=3&v=1-${id}-33`);}E.forEach(v=>U.push('/earth?lat=30&lng=15&z=4&v='+v));
for(const m of ['solar','stars','milkyway','local-group','laniakea','universe'])U.push('/'+m,'/'+m+'?v=2');U.push('/','/cz/','/moon','/mars','/moon?g=1','/mars?g=1','/moon?m=types&v=1-2-3-4-5-6-7','/mars?m=types','/earth/egypt?v=37-33','/earth/egypt?v=1-37-33','/earth/prague?v=4-33','/earth/egypt?v=5-33','/earth/egypt?v=6-33');
const jobs=[];for(const u of U)for(const w of [1280,375])jobs.push([u,w]);const stop=Date.now()+17*60000;let n=0;
await Promise.all([0,1,2,3].map(async()=>{while(jobs.length&&Date.now()<stop){const [u,w]=jobs.shift();n++;const c=await b.newContext({viewport:{width:w,height:w<500?812:800},hasTouch:w<500,isMobile:w<500}),p=await c.newPage();
 await p.route(/googletagmanager|google-analytics|smartlook/,r=>r.abort());
 await p.addInitScript(()=>{const S=window.__seen=new Set(),add=e=>{if(e.id)S.add('#'+e.id);if(e.classList)e.classList.forEach(c=>S.add(c));},all=n=>{if(n.nodeType!==1)return;add(n);n.querySelectorAll('*').forEach(add);};
  new MutationObserver(l=>l.forEach(m=>{if(m.type==='attributes')add(m.target);else m.addedNodes.forEach(all);})).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','id']});});
 try{await p.goto(LIVE+u,{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(6500);
  for(const fr of p.frames()){await fr.evaluate(async()=>{const nap=t=>new Promise(r=>setTimeout(r,t)),vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const here=location.pathname;
   const canvas=document.querySelector('#map canvas');const fire=(x,y,ts)=>{const t=document.elementFromPoint(x,y);if(t)ts.forEach(k=>t.dispatchEvent(new (/^pointer/.test(k)?PointerEvent:MouseEvent)(k,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,buttons:/down/.test(k)?1:0,pointerId:1,pointerType:'mouse',isPrimary:true})));};
   const spots=[[.5,.5],[.55,.42],[.45,.55]];for(const [a,b] of spots){fire(innerWidth*a,innerHeight*b,['pointermove','mousemove']);await nap(80);fire(innerWidth*a,innerHeight*b,['pointerdown','mousedown','pointerup','mouseup','click']);await nap(450);}
   const label=[...document.querySelectorAll('.rm-stars3d-marker,.rm-country-label-clickable,.rm-countries-globe-label')].find(vis);label?.click();await nap(700);
   const done=new Set();for(let round=0;round<2;round++)for(const e of [...document.querySelectorAll('button,[role=button],a[href="#"],input[type=checkbox],input[type=radio],label')]){if(!vis(e))continue;const k=(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,40)+e.className;if(done.has(k)||/coffee|Czech|English|Čes|Home|Domů/i.test(k)||(e.href&&!/#$/.test(e.href)))continue;done.add(k);if(done.size>70)break;e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));e.click();await nap(60);if(location.pathname.split('/')[1]!==here.split('/')[1])break;}
   const s=document.querySelector('input[type=search],.rm-search input,#rm-search-input');if(s){s.focus();s.value='Prague';s.dispatchEvent(new Event('input',{bubbles:true}));await nap(500);}}).catch(()=>{});
   (await fr.evaluate(()=>[...(window.__seen||[])]).catch(()=>[])).forEach(x=>seen.add(x));}
 }catch(e){console.log('skip',u,String(e).slice(0,80));}await c.close().catch(()=>{});}}));
await b.close();console.log('opened',n,'left',jobs.length,'seen',seen.size);const l=[...seen].filter(x=>x.length<70).sort();for(let i=0;i<l.length;i+=60)console.log('SEEN '+l.slice(i,i+60).join(' '));})();
