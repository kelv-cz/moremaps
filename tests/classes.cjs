/* temporary: the structure of the page in every state */
const fs=require('fs'),zlib=require('zlib'),{chromium}=require('playwright'),LIVE='https://www.moremaps.org';
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});const known=new Set(),snaps=[],styles={},inl={};const keep=(u,w,l)=>{for(const x of l||[]){if(x.style){styles[x.style[0]]=x.style[1];continue;}if(x.inl){for(const [k,v] of x.inl){const o=inl[k]=inl[k]||{};v.forEach(p=>o[p]=1);}continue;}const fresh=x.sig.filter(h=>!known.has(h));if(!fresh.length)continue;fresh.forEach(h=>known.add(h));snaps.push({u,w,html:x.html,sheets:x.sheets});}};
const E=['5-33','4-33','1-37-33','1-37-32','1-5-33','33-37','36-37','1-37-36','39-37','42-37'];const f=await b.newPage();await f.goto(LIVE+'/earth?lat=20&lng=0&z=2.7&v=5-33');await f.waitForTimeout(8000);
const ids=await f.evaluate(()=>[...new Set(RMLayers.choiceIds().map(String).concat(RMLayers.all().filter(e=>!e.detailOf).map(e=>String(e.id))))]);await f.close();
const U=[];for(const id of ids){U.push(`/earth?lat=30&lng=15&z=3&v=${id}-33`,`/earth?lat=30&lng=15&z=3&v=1-${id}-33`);}E.forEach(v=>U.push('/earth?lat=30&lng=15&z=4&v='+v));
for(const m of ['solar','stars','milkyway','local-group','laniakea','universe'])U.push('/'+m,'/'+m+'?v=2');U.push('/','/cz/','/moon','/mars','/moon?g=1','/mars?g=1','/moon?m=types&v=1-2-3-4-5-6-7','/mars?m=types','/earth/egypt?v=37-33','/earth/egypt?v=1-37-33','/earth/prague?v=4-33','/earth/egypt?v=5-33','/earth/egypt?v=6-33');
const jobs=[];for(const u of U)for(const w of [1280,375])jobs.push([u,w]);const part=+process.env.PART,of=+process.env.OF;for(let i=jobs.length-1;i>=0;i--)if(i%of!==part)jobs.splice(i,1);const limit=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r([]),ms))]);const stop=Date.now()+9*60000;let n=0;
await Promise.all([0,1].map(async()=>{while(jobs.length&&Date.now()<stop){const [u,w]=jobs.shift();n++;const c=await b.newContext({viewport:{width:w,height:w<500?812:800},hasTouch:w<500,isMobile:w<500}),p=await c.newPage();
 await p.route(/googletagmanager|google-analytics|smartlook/,r=>r.abort());
 await p.addInitScript(()=>{const W=window,I=new Map(),out=W.__out=[],mine=new Set(),st=new Set();
  const sig=e=>e.localName+(e.id?'#'+e.id:'')+[...e.classList].sort().map(c=>'.'+c).join('');
  const inline=e=>{if(!e.style||!e.style.length)return;const k=sig(e);let s=I.get(k);if(!s)I.set(k,s=new Set());for(const p of e.style)if(e.style.getPropertyPriority(p)!=='important')s.add(p);};
  const all=n=>{if(n.nodeType!==1)return;inline(n);n.querySelectorAll('[style]').forEach(inline);};
  let dirty=true;new MutationObserver(l=>{dirty=true;l.forEach(m=>{if(m.type==='attributes')inline(m.target);else m.addedNodes.forEach(all);});}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','id','style','hidden','aria-expanded','aria-pressed','data-state']});
  const hash=t=>{let h=5381,g=52711;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);h=h*33^c;g=g*31^c;}return (h>>>0).toString(36)+(g>>>0).toString(36);};
  const esc=v=>v.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  W.__snap=()=>{if(!dirty||out.length>60||!document.body)return;dirty=false;const sigs=new Set();let any=false;
   const walk=(e,up)=>{const n=e.localName;if(/^(script|noscript|link|meta|title|template)$/.test(n))return '';if(n==='style')return '';
    let a='';for(const x of e.attributes){if(/^(style|d|href|src|srcset|points|transform|title|alt|content|x|y|cx|cy|r|x1|x2|y1|y2|viewBox|width|height|onclick)$/.test(x.name)){if(/^(title|href|src|alt)$/.test(x.name))a+=' '+x.name+'="'+esc(x.value.slice(0,60))+'"';continue;}a+=' '+x.name+'="'+esc(x.value.slice(0,200))+'"';}
    if(e.style)for(const p of [e.style]){let k=[...p].filter(q=>p.getPropertyPriority(q)!=='important').join(' ');if(k)a+=' data-inl="'+k+'"';}
    const h=hash(up+'>'+n+a.replace(/ data-inl="[^"]*"| (title|href|src|alt|aria-label|data-[\w-]*(id|name|lat|lng|iso|code|index|key|value|label)[\w-]*)="[^"]*"/g,'').replace(/\d+/g,'0'));
    if(!mine.has(h)){mine.add(h);any=true;}sigs.add(h);
    let kids='',last='',run=0;for(const c of e.children){const t=walk(c,h),k=t.replace(/"[^"]*"/g,m=>/\d/.test(m)?'0':m).replace(/ (title|href|src|alt|aria-label)="[^"]*"/g,'');if(k===last){if(++run>3)continue;}else{last=k;run=0;}kids+=t;}
    return '<'+n+a+'>'+(kids||(e.childNodes.length?'t':''))+'</'+n+'>';};
   const html=walk(document.documentElement,'');if(!any)return;
   const sheets=[...document.styleSheets].map(s=>{if(s.href)return new URL(s.href).pathname;let t='';try{t=[...s.cssRules].map(r=>r.cssText).join('\n');}catch(e){}const k=hash(t);if(!st.has(k)){st.add(k);out.push({style:[k,t]});}return '='+k+'='+(s.ownerNode?.id||'');});
   out.push({html,sheets,sig:[...sigs]});};
  W.__take=()=>{W.__snap();const o=out.splice(0);o.push({inl:[...I].map(([k,v])=>[k,[...v]])});return o;};
  setInterval(()=>{try{W.__snap();}catch(e){}},1500);});
 try{await p.goto(LIVE+u,{waitUntil:'domcontentloaded',timeout:40000});await p.waitForTimeout(6500);
  for(const fr of p.frames()){await limit(fr.evaluate(async()=>{const nap=t=>new Promise(r=>setTimeout(r,t)),vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';const here=location.pathname;
   const canvas=document.querySelector('#map canvas');const fire=(x,y,ts)=>{const t=document.elementFromPoint(x,y);if(t)ts.forEach(k=>t.dispatchEvent(new (/^pointer/.test(k)?PointerEvent:MouseEvent)(k,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0,buttons:/down/.test(k)?1:0,pointerId:1,pointerType:'mouse',isPrimary:true})));};
   const spots=[[.5,.5],[.55,.42],[.45,.55]];for(const [a,b] of spots){fire(innerWidth*a,innerHeight*b,['pointermove','mousemove']);await nap(80);fire(innerWidth*a,innerHeight*b,['pointerdown','mousedown','pointerup','mouseup','click']);await nap(450);}
   const label=[...document.querySelectorAll('.rm-stars3d-marker,.rm-country-label-clickable,.rm-countries-globe-label')].find(vis);label?.click();await nap(700);window.__snap?.();
   const done=new Set();for(let round=0;round<2;round++)for(const e of [...document.querySelectorAll('button,[role=button],a[href="#"],input[type=checkbox],input[type=radio],label')]){if(!vis(e))continue;const k=(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,40)+e.className;if(done.has(k)||/coffee|Czech|English|Čes|Home|Domů/i.test(k)||(e.href&&!/#$/.test(e.href)))continue;done.add(k);if(done.size>70)break;e.dispatchEvent(new MouseEvent('mouseover',{bubbles:true}));e.click();await nap(60);window.__snap?.();if(location.pathname.split('/')[1]!==here.split('/')[1])break;}
   const s=document.querySelector('input[type=search],.rm-search input,#rm-search-input');if(s){s.focus();s.value='Prague';s.dispatchEvent(new Event('input',{bubbles:true}));await nap(500);}}).catch(()=>{}),25000);
   keep(u,w,await limit(fr.evaluate(()=>window.__take?.()||[]).catch(()=>[]),12000));}
 }catch(e){console.log('skip',u,String(e).slice(0,80));}limit(c.close().catch(()=>{}),5000);}}));
console.log('opened',n,'left',jobs.length,'snapshots',snaps.length,'known',known.size,'styles',Object.keys(styles).length);fs.mkdirSync('dom',{recursive:true});const z=zlib.brotliCompressSync(JSON.stringify({snaps,styles,inl}),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:6,[zlib.constants.BROTLI_PARAM_LGWIN]:24}});fs.writeFileSync('dom/part'+part+'.br',z);console.log('bytes',z.length);process.exit();})();
