/* Earth globe options in v=: 38 clouds, 40 day/night. Rotation has its own URL state. */
(function(){
 'use strict';
 function earth(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function ids(){return (new URLSearchParams(location.search).get('v')||'').split('-').filter(Boolean);}
 function globe(){var v=ids();return earth()&&(v.indexOf('1')!==-1||v.indexOf('8')!==-1);}
 window.rmEarthGlobeOptions={
  isGlobe:globe,
  get:function(id){return ['38','40'].indexOf(String(id))!==-1&&(String(id)==='40'||String(id)==='38'?earth():globe())&&ids().indexOf(String(id))!==-1;},
  set:function(id,on){
   if(!(String(id)==='40'||String(id)==='38'?earth():globe())||['38','40'].indexOf(String(id))===-1)return;
   var params=new URLSearchParams(location.search),v=ids().filter(function(value){return value!==String(id);});
   if(on)v.push(String(id));
   params.set('v',Array.from(new Set(v)).join('-'));
   history.replaceState(history.state,'',location.pathname+'?'+params.toString()+location.hash);
   // Notify map controls after updating the URL without reloading the page.
   window.dispatchEvent(new Event('rm-earth-globe-options'));
  }
 };
 window.addEventListener('popstate',function(){window.dispatchEvent(new Event('rm-earth-globe-options'));});
})();

/* National Flags · Fill. One decoded asset cache for both Earth projections. */
(function(){
 'use strict';
 var fillId='55',records=new Map(),featureCodes=new WeakMap(),source=null,flagSource=null,ready=false,loading=null,revision=0,atlas=null,atlasWidth=0,atlasSource=null,atlasRevision=-1,atlasKey='',cacheRead=null,cacheChecked='',sourceKey='',entries=new Map(),button=null,frame=0;
 function earth(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function ids(){return String(new URLSearchParams(location.search).get('v')||'').split('-').filter(Boolean);}
 function selected(){return earth()&&ids().includes('5');}
 function active(){return selected()&&ids().includes(fillId);}
 function code(value){var v=String(value||'').trim().toLowerCase();return /^[a-z0-9][a-z0-9_-]{0,40}$/.test(v)&&v!=='-99'&&v!=='null'?v:'';}
 function keys(p){return [p.id,p.s_id,p.code2,p.iso2,p.iso_a2,p.code,p.name].filter(x=>x!=null&&String(x).trim()).map(x=>String(x).trim().toLowerCase().replace(/^(country|flag)-/,''));}
 function invalidate(){revision++;var flat=window.layer_earth_2d;if(flat){flat._earthVectorRevision=(flat._earthVectorRevision||0)+1;flat._dirty=true;}entries.forEach(function(e,g){g.__rmGlobeTilesDirty=true;});schedule();}
 // Flag artwork is immutable for a given asset version. Bump this version
 // whenever the SVG/PNG flag collection is changed. No expiry or revalidation.
 var flagAssetVersion='20261210-1',flagAssetCache=null,assetHits=0,assetMisses=0;
 function openFlagCache(){
  if(!flagAssetCache)flagAssetCache=(window.caches?caches.open('moremaps-flags-'+flagAssetVersion):Promise.resolve(null)).catch(()=>null);
  return flagAssetCache;
 }
 function decodeFlag(url,blob){
  return new Promise(resolve=>{var img=new Image(),finished=false,objectUrl=blob?URL.createObjectURL(blob):null,timer;
   function done(value){if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;if(objectUrl)URL.revokeObjectURL(objectUrl);resolve(value);}
   img.onload=()=>done(img.naturalWidth&&img.naturalHeight?img:null);img.onerror=()=>done(null);timer=setTimeout(()=>done(null),7000);img.src=objectUrl||url;
  });
 }
 async function loadImage(c){
  var cache=await openFlagCache();
  if(cache)for(var ext of ['svg','png']){
   var url='/markers/flags/'+c+'.'+ext+'?flagv='+flagAssetVersion;
   try{var cached=await cache.match(url);
    if(cached){var fromCache=await decodeFlag(url,await cached.blob());if(fromCache){assetHits++;return fromCache;}await cache.delete(url);}
   }catch(e){}
  }
  for(var ext of ['svg','png']){
   var url='/markers/flags/'+c+'.'+ext+'?flagv='+flagAssetVersion;
   var response=null,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
   try{response=await fetch(url,{cache:'force-cache',signal:controller.signal});if(response.ok){
    var blob=await response.blob(),img=await decodeFlag(url,blob);
    if(img){assetMisses++;if(cache)cache.put(url,new Response(blob,{headers:{'Content-Type':blob.type||('image/'+(ext==='svg'?'svg+xml':'png'))}})).catch(()=>{});return img;}
   }}catch(e){}finally{clearTimeout(timer);}
   // Browsers without Cache Storage, or a temporarily blocked fetch, can
   // still use the ordinary image loader. Never cache missing/error images.
   if(!response){var fallback=await decodeFlag(url,null);if(fallback){assetMisses++;return fallback;}}
  }
  return null;
 }
 function ensure(){
  var fs=window.json_countries?.features,flags=window.json_flags?.features;
  if(!fs?.length||!flags?.length)return;
  if(fs===source&&flags===flagSource&&(ready||loading))return;
  source=fs;flagSource=flags;ready=false;atlas=null;atlasKey='';cacheChecked='';featureCodes=new WeakMap();
  var lookup=new Map(),known=new Set();
  flags.forEach(f=>{var p=f.properties||{},c=code(p.s_flags||p.flag||p.code2);if(c){known.add(c);keys(p).forEach(k=>{if(!lookup.has(k))lookup.set(k,c);});}});
  var needed=new Set();
  fs.forEach(f=>{var p=f.properties||{},direct=code(p.s_flags||p.flag),c=direct&&known.has(direct)?direct:keys(p).map(k=>lookup.get(k)).find(Boolean)||direct||code(p.code2||p.iso2||p.iso_a2);if(c){featureCodes.set(f,c);needed.add(c);}});
  var hash=2166136261;function mix(v){hash=Math.imul(hash^v,16777619)>>>0;}fs.forEach(f=>{var c=featureCodes.get(f)||'';for(var j=0;j<c.length;j++)mix(c.charCodeAt(j));var g=f.geometry;if(!g)return;var polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];polys.forEach(poly=>poly.forEach(ring=>{mix(ring.length);ring.forEach(p=>{mix(Math.round(p[0]*1e5));mix(Math.round(p[1]*1e5));});}));});sourceKey='flag-proportions-v3-'+flagAssetVersion+'-'+hash.toString(16);
  var queue=Array.from(needed).filter(c=>!records.get(c)),cursor=0,current=fs,currentFlags=flags;
  async function worker(){while(cursor<queue.length){var c=queue[cursor++];records.set(c,await loadImage(c));}}
  loading=Promise.all(Array.from({length:Math.min(28,Math.max(1,queue.length))},worker)).then(function(){if(source!==current||flagSource!==currentFlags)return;loading=null;ready=true;invalidate();});
 }
 function image(feature){return records.get(featureCodes.get(feature))||null;}
 function flagFeature(feature){if(!feature)return null;var p=feature.properties||{},c=featureCodes.get(feature)||code(p.s_flags||p.flag||p.code2),k=keys(p),fs=window.json_flags?.features||[];return fs.find(f=>{var q=f.properties||{};return keys(q).some(x=>k.includes(x));})||fs.find(f=>{var q=f.properties||{};return c&&code(q.s_flags||q.flag||q.code2)===c;})||null;}
 // Cover the polygon using one uniform scale, never independently stretch
 // width and height. For the globe atlas, longitude texels represent fewer
 // physical metres at high latitudes; compensate in the local tangent plane.
 function countryFeature(props){var fs=window.json_countries?.features||[],p=props||{},k=keys(p),c=code(p.s_flags||p.flag||p.code2);return fs.find(f=>keys(f.properties||{}).some(x=>k.includes(x)))||fs.find(f=>c&&featureCodes.get(f)===c)||null;}
 function coverRect(x0,y0,x1,y1,iw,ih,longitudeScale){
  var w=x1-x0,h=y1-y0,c=longitudeScale||1;
  if(!(w>0&&h>0&&iw>0&&ih>0&&c>0))return null;
  var scale=Math.max(w*c/iw,h/ih),dw=iw*scale/c,dh=ih*scale;
  return {x:x0+(w-dw)/2,y:y0+(h-dh)/2,w:dw,h:dh};
 }
 // Rasterize each unique SVG once per size tier instead of repainting its
 // vector artwork for every island, polygon and camera frame.
 var rasterSmall=new WeakMap(),rasterLarge=new Map(),paintStats={rasterizations:0,draws:0};
 function bitmap(img,size){
  var small=size===384,cache=small?rasterSmall:rasterLarge,key=img,old=cache.get(key);
  if(old&&old.size>=size){if(!small){cache.delete(key);cache.set(key,old);}return old.canvas;}
  var c=document.createElement('canvas'),scale=size/Math.max(img.naturalWidth,img.naturalHeight);
  c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
  var x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);paintStats.rasterizations++;cache.set(key,{size:size,canvas:c});
  if(!small)while(cache.size>12)cache.delete(cache.keys().next().value);
  return c;
 }
 function fillPath(ctx,feature,path,x0,y0,x1,y1,longitudeScale,viewport){var img=image(feature),w=x1-x0,h=y1-y0;if(!(w>0&&h>0))return false;
  ctx.save();ctx.clip(path,'evenodd');ctx.globalAlpha=1;
  if(img){var r=coverRect(x0,y0,x1,y1,img.naturalWidth,img.naturalHeight,longitudeScale);if(r){
   var tr=ctx.getTransform(),px=Math.max(Math.abs(tr.a)*r.w,Math.abs(tr.d)*r.h),size=px<=384?384:px<=1024?1024:2048;
   var bmp=bitmap(img,size),l=Math.max(r.x,viewport?viewport.left:r.x),t=Math.max(r.y,viewport?viewport.top:r.y),right=Math.min(r.x+r.w,viewport?viewport.right:r.x+r.w),bottom=Math.min(r.y+r.h,viewport?viewport.bottom:r.y+r.h);
   if(right>l&&bottom>t){ctx.drawImage(bmp,(l-r.x)/r.w*bmp.width,(t-r.y)/r.h*bmp.height,(right-l)/r.w*bmp.width,(bottom-t)/r.h*bmp.height,l,t,right-l,bottom-t);paintStats.draws++;}
  }}else{ctx.fillStyle='#b9b8ad';ctx.fillRect(x0,y0,w,h);}
  ctx.restore();return !!img;
 }
 function makeAtlas(width){
  var c=document.createElement('canvas');c.width=width;c.height=width/2;var ctx=c.getContext('2d',{alpha:true}),h=c.height;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  source.forEach(function(f){
   var g=f.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))return;
   var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
   polys.forEach(function(poly){
    if(!poly.length||!poly[0].length)return;
    var path=new Path2D(),min=Infinity,max=-Infinity,top=Infinity,bottom=-Infinity,anchor=poly[0][0][0];
    poly.forEach(ring=>{var prev=anchor,lastLat=ring[0][1];ring.forEach((v,i)=>{var lon=Number(v[0]),lat=Number(v[1]),pole=Math.abs(lon-prev)>359&&Math.abs(lat)>85&&Math.abs(lastLat)>85;if(!pole){while(lon-prev>180)lon-=360;while(lon-prev< -180)lon+=360;}prev=lon;lastLat=lat;var x=(lon+180)*width/360,y=(90-lat)*h/180;if(i)path.lineTo(x,y);else path.moveTo(x,y);min=Math.min(min,x);max=Math.max(max,x);top=Math.min(top,y);bottom=Math.max(bottom,y);});path.closePath();});
    for(var dx of [-width,0,width]){if(max+dx<0||min+dx>width)continue;ctx.save();ctx.translate(dx,0);var latitude=90-((top+bottom)/2)*180/h,longitudeScale=Math.max(.12,Math.cos(latitude*Math.PI/180));fillPath(ctx,f,path,min,top,max,bottom,longitudeScale);ctx.strokeStyle='#626262';ctx.lineWidth=1.1;ctx.lineJoin='round';ctx.stroke(path);ctx.restore();}
   });
  });
  return c;
 }
 function viewReady(){return ready||!!(atlas&&window.rmEarthGlobeOptions?.isGlobe());}
 function db(){return new Promise(resolve=>{try{var r=indexedDB.open('moremaps-flag-atlas',1);r.onupgradeneeded=()=>r.result.createObjectStore('atlas');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch(e){resolve(null);}});}
 async function readAtlas(key,width){var d=await db();if(!d)return null;var blob=await new Promise(resolve=>{try{var r=d.transaction('atlas','readonly').objectStore('atlas').get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null);}catch(e){resolve(null);}});d.close();if(!(blob instanceof Blob))return null;return await new Promise(resolve=>{var img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img.naturalWidth===width&&img.naturalHeight===width/2?img:null);};img.onerror=()=>{URL.revokeObjectURL(url);resolve(null);};img.src=url;});}
 function saveAtlas(key,canvas){try{canvas.toBlob(async blob=>{if(!blob)return;var d=await db();if(!d)return;try{var tx=d.transaction('atlas','readwrite'),st=tx.objectStore('atlas');st.put(blob,key);var keys=st.getAllKeys();keys.onsuccess=()=>{for(var old of keys.result){if(typeof old==='string'&&!old.startsWith(sourceKey+'-'))st.delete(old);}};tx.oncomplete=tx.onerror=tx.onabort=()=>d.close();}catch(e){d.close();}},'image/png');}catch(e){}}
 function prepareAtlas(width){
  if(!sourceKey)return false;var key=sourceKey+'-'+width;
  if(atlas&&atlasKey===key)return true;
  if(cacheChecked!==key){
   if(cacheRead!==key){cacheRead=key;readAtlas(key,width).then(img=>{if(cacheRead!==key)return;cacheRead=null;cacheChecked=key;if(img&&key===sourceKey+'-'+width){atlas=img;atlasKey=key;atlasWidth=width;atlasSource=source;atlasRevision=revision;entries.forEach((e,g)=>g.__rmGlobeTilesDirty=true);}schedule();});}
   return false;
  }
  if(!ready)return false;
  atlas=makeAtlas(width);atlasKey=key;atlasWidth=width;atlasSource=source;atlasRevision=revision;
  if(Array.from(records.values()).filter(v=>!v).length<8)saveAtlas(key,atlas);
  return true;
 }
 function drop(g,e){try{e.group.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();e.texture.dispose();g.__rmGlobeTilesDirty=true;}catch(_e){}entries.delete(g);}
 function syncGlobe(g){
  if(!g||!g._group||!g._renderer)return;
  var previous=entries.get(g),wanted=active()&&g._iconMode==='flags';
  if(previous&&previous.group!==g._group){drop(g,previous);previous=null;}
  if(!wanted){if(previous&&previous.mesh.visible){previous.mesh.visible=false;g.__rmGlobeTilesDirty=true;}if(selected()&&g._iconMode==='flags'&&window.THREE&&sourceKey){var cap=g._renderer.capabilities?.maxTextureSize||4096;prepareAtlas(atlas&&atlasWidth<=cap?atlasWidth:Math.min(cap,innerWidth<800?4096:8192));}return;}
  if(!window.THREE)return;
  // Reuse a single finished atlas; no rebuilding on pan, zoom or rotation.
  var max=g._renderer.capabilities?.maxTextureSize||4096,width=atlas&&atlasWidth<=max?atlasWidth:Math.min(max,innerWidth<800?4096:8192);
  if(!prepareAtlas(width))return;
  if(previous&&previous.atlas!==atlas){drop(g,previous);previous=null;}
  if(!previous){
   var tex=new THREE.CanvasTexture(atlas);tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;tex.anisotropy=Math.min(8,g._renderer.capabilities?.getMaxAnisotropy?.()||1);
   var mesh=new THREE.Mesh(new THREE.SphereGeometry(1.002,256,192),new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.FrontSide,depthWrite:false,alphaTest:.005}));
   mesh.renderOrder=3.5;mesh.raycast=function(){};mesh.name='rmFlagFillSphere';g._group.add(mesh);previous={group:g._group,mesh:mesh,texture:tex,atlas:atlas};entries.set(g,previous);g.__rmGlobeTilesDirty=true;
  }
  if(!previous.mesh.visible){previous.mesh.visible=true;g.__rmGlobeTilesDirty=true;}
 }
 function toggle(){if(!selected())return;var q=new URLSearchParams(location.search),v=ids().filter(x=>x!==fillId),on=!active();if(on)v.push(fillId);q.set('v',v.join('-'));history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash);if(on)ensure();schedule();window.dispatchEvent(new Event('rm-earth-globe-options'));}
 function installButton(){
  var row=document.querySelector('.rm-earth-layer-choices .rm-countries-flags-row')||document.querySelector('.rm-countries-flags-row');if(!row||!row.parentNode)return;
  if(!button){button=document.createElement('button');button.type='button';button.className='rm-flag-fill-toggle';button.title='Fill countries with national flags';button.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V4m0 1h7l3 2h6v10h-6l-3-2H4"/><path d="M5 10h14"/></svg><span>Fill</span>';button.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:5px 10px;border:0;border-radius:16px;background:#f4f1e8;color:#202020;font:inherit;font-size:13px;font-weight:600;min-height:28px;cursor:pointer;white-space:nowrap;';button.addEventListener('pointerdown',e=>e.stopPropagation());button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggle();});}
  // Keep the label itself untouched: the new button is an independent sibling.
  document.querySelectorAll('.rm-flag-fill-row').forEach(w=>{if(!w.contains(row))w.remove();});
  var parent=row.parentNode;if(!parent.classList.contains('rm-flag-fill-row')){var wrap=document.createElement('div');wrap.className='rm-flag-fill-row';wrap.style.cssText='display:flex;align-items:center;gap:5px;width:max-content;max-width:100%;';parent.insertBefore(wrap,row);wrap.appendChild(row);parent=wrap;}
  if(button.parentNode!==parent)parent.appendChild(button);
  parent.style.display=selected()?'flex':'contents';button.style.display=selected()?'inline-flex':'none';button.style.minHeight=Math.max(28,row.offsetHeight||0)+'px';button.style.background=active()?'#a8e69a':'#f4f1e8';button.setAttribute('aria-pressed',String(active()));button.setAttribute('aria-label','Fill countries with national flags');button.title=active()&&!viewReady()?'Loading flag fills…':'Fill countries with national flags';
 }
 var lastActive=false;
 // Initial URL is authoritative: do not show ordinary flags while Fill restores.
 document.getElementById('map')?.classList.toggle('rm-flag-fill-active',active());
 function sync(){frame=0;installButton();var on=active();if(selected())ensure();document.getElementById('map')?.classList.toggle('rm-flag-fill-active',on);if(on!==lastActive){lastActive=on;var flat=window.layer_earth_2d;if(flat){flat._earthVectorRevision=(flat._earthVectorRevision||0)+1;flat._dirty=true;}entries.forEach((e,g)=>g.__rmGlobeTilesDirty=true);}
  var map=window.map,globes=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter((g,i,a)=>g&&a.indexOf(g)===i&&map?.hasLayer(g));
  entries.forEach((e,g)=>{if(!globes.includes(g))drop(g,e);});globes.forEach(syncGlobe);
 }
 function schedule(){if(!document.hidden&&!frame)frame=requestAnimationFrame(sync);}
 window.rmEarthFlagFill={active:active,ready:viewReady,revision:()=>revision,image:image,flagFeature:flagFeature,countryFeature:countryFeature,coverRect:coverRect,fillPath:fillPath,syncGlobe:syncGlobe,stats:()=>({ready:viewReady(),assetsReady:ready,loaded:Array.from(records.values()).filter(Boolean).length,missing:Array.from(records.values()).filter(x=>!x).length,atlasWidth:atlasWidth,rasterizations:paintStats.rasterizations,draws:paintStats.draws,assetHits:assetHits,assetMisses:assetMisses})};
 window.addEventListener('popstate',schedule);window.addEventListener('rm-earth-globe-options',schedule);document.addEventListener('change',schedule);window.addEventListener('resize',schedule);var flagTimer=0;function flagTimers(){if(document.hidden){clearInterval(flagTimer);flagTimer=0;if(frame)cancelAnimationFrame(frame);frame=0;}else{if(!flagTimer)flagTimer=setInterval(schedule,500);schedule();}}document.addEventListener('visibilitychange',flagTimers);flagTimers();
})();

/* Earth satellites. Real SGP4 positions, shared orbital catalogue, isolated worker.
   The surface map is not redrawn by this overlay. No work while switched off. */
(function(){
 'use strict';
 var ID='56',root=document.getElementById('map'),map=window.map;if(!root||!map)return;
 var worker=null,owner=null,canvas=null,ctx=null,raf=0,stamp=0,frame=null,names=[],classes=[],selected=-1,orbit=null,panel=null,panelScene=null,status='Satellites',activeState=false,attributed=false,drawn=0,picked=[],lastPointer=null,stats={count:0,updated:0};
 var colors=['#75e7a0','#f4bd6d','#e1e6ed','#ff7770','#91c6ee'],lightColors=['#187044','#936022','#535e6c','#bb4137','#315e82'];
 var mask=31,filters=null,filtersOpen=false,filterRows=[],categoryCounts=[0,0,0,0,0],drawnCounts=[0,0,0,0,0];
 var countryMode=false,countryMask=255,countryRows=[],countryCounts=Array(8).fill(0),countryClasses=[],countryData=null,countryLoading=false,countryAttempt=0,modeSelect,countryNote;
 var satelliteCzech=/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname),satTr=(en,cs)=>satelliteCzech?cs:en;
 var countryLabels=satelliteCzech?['USA','Rusko / SSSR','Čína','Evropa','Japonsko','Indie','Ostatní země','Neznámé']:['United States','Russia / USSR','China','Europe','Japan','India','Other countries','Unknown'];
 var countryColors=['#57baff','#ff6767','#ffcf4c','#58dfaa','#f3a5f8','#ff994f','#bca7ff','#c6d0dc'],countryLight=['#0862aa','#c32929','#987100','#087e58','#a037a3','#b25a0a','#6747a4','#566774'];
 var europe=new Set('UK GB F FR D DE I IT E ES P PT NL B BE L LU CH A AT S SE N NO DK FIN FI IS IRL IE PL CZ CS SK H HU RO BG GR EL HR SI SLO EE EST LV LT UA BY BELA MD RS YU AL MK ME BA MT CY ESA EU EUTEL EUM EUMET EUMETSAT I-EU I-ESA I-EUM MC'.split(' '));
 try{countryMode=localStorage.getItem('rm-satellite-colour-mode')==='country';var cm=localStorage.getItem('rm-satellite-country-mask');if(cm!==null&&/^\d+$/.test(cm))countryMask=Number(cm)&255;}catch(e){}
 function countryClass(code){if(!code)return 7;if(code==='US'||code==='USA')return 0;if(code==='RU'||code==='SU')return 1;if(code==='CN'||code==='PRC')return 2;if(europe.has(code))return 3;if(code==='J'||code==='JP'||code==='JPN')return 4;if(code==='IN'||code==='IND')return 5;return 6;}
 function refreshCountries(){countryCounts=Array(8).fill(0);countryClasses=names.map(r=>{var k=countryClass(countryData?.[String(r[1])]);countryCounts[k]++;return k;});}
 function visibleSatellite(i){return countryMode?!!(countryMask&(1<<(countryClasses[i]??7))):!!(mask&(1<<(classes[i]??4)));}
 function effectiveMask(){return countryMode?31:mask;}
 function loadCountries(){if(countryData||countryLoading||Date.now()-countryAttempt<60000)return;countryAttempt=Date.now();countryLoading=true;
  fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-starlink-catalog/satellite-countries.json',{cache:'default'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{if(!data.rows||Object.keys(data.rows).length<1000)throw Error('Incomplete country catalogue');countryData=data.rows;refreshCountries();if(selected>=0&&!visibleSatellite(selected))close();if(owner&&frame)draw(owner);}).catch(e=>console.warn('Moremaps satellite countries:',e.message)).finally(()=>{countryLoading=false;updateFilters();});
 }
 function setCountryMask(value){countryMask=value&255;try{localStorage.setItem('rm-satellite-country-mask',String(countryMask));}catch(e){}if(selected>=0&&!visibleSatellite(selected))close();picked=picked.filter(p=>visibleSatellite(p[0]));if(owner&&frame)draw(owner);updateFilters();}
 function setCountryMode(on){countryMode=!!on;try{localStorage.setItem('rm-satellite-colour-mode',countryMode?'country':'type');}catch(e){}if(countryMode)loadCountries();if(selected>=0&&!visibleSatellite(selected))close();picked=picked.filter(p=>visibleSatellite(p[0]));worker?.postMessage({type:'filter',mask:effectiveMask()});if(owner&&frame)draw(owner);updateFilters();}
 try{var saved=localStorage.getItem('rm-satellite-types');if(saved!==null&&/^\d+$/.test(saved))mask=Number(saved)&31;}catch(e){}
 function setMask(value){mask=Number(value)&31;try{localStorage.setItem('rm-satellite-types',String(mask));}catch(e){}
  if(selected>=0&&!visibleSatellite(selected))close();
  picked=picked.filter(p=>visibleSatellite(p[0]));
  worker?.postMessage({type:'filter',mask:effectiveMask()});if(owner&&frame)draw(owner);updateFilters();
 }
 function updateFilters(){
  if(!active()||!filtersOpen||document.body.classList.contains('rm-ui-hidden')){if(filters)filters.hidden=true;return;}
  if(!filters){
   filters=document.createElement('div');filters.className='rm-satellite-filters';filters.setAttribute('role','group');filters.setAttribute('aria-label','Satellite types');
   filters.style.cssText='position:absolute;width:156px;box-sizing:border-box;padding:5px 7px;background:#f5f2e9;color:#292e28;border:1px solid #99978c;border-radius:6px;box-shadow:0 2px 6px #0004;z-index:1002;font:11px/1.3 Arial,sans-serif;pointer-events:auto;';
   
   modeSelect=document.createElement('select');modeSelect.setAttribute('aria-label','Satellite colour by');modeSelect.style.cssText='width:100%;margin:4px 0;font:inherit;';[['type',satTr('By type','Podle typu')],['country',satTr('By country','Podle země')]].forEach(([v,t])=>{var o=document.createElement('option');o.value=v;o.textContent=t;modeSelect.appendChild(o);});modeSelect.onchange=()=>setCountryMode(modeSelect.value==='country');filters.appendChild(modeSelect);
   countryNote=document.createElement('div');countryNote.style.cssText='font-size:10px;white-space:normal;margin:3px 0;';filters.appendChild(countryNote);
   function makeRows(labels,palette,target,isCountry){labels.forEach((label,k)=>{
    var row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:5px;min-height:23px;cursor:pointer;white-space:nowrap;';
    var cb=document.createElement('input');cb.type='checkbox';cb.style.cssText='margin:0;accent-color:#527f50;width:14px;height:14px;flex:none;';cb.setAttribute('aria-label',label);cb.dataset.satelliteType=String(k);
    var dot=document.createElement('i');dot.style.cssText='width:8px;height:8px;border-radius:50%;flex:none;background:'+palette[k];
    var text=document.createElement('span');text.textContent=label;var count=document.createElement('span');count.style.cssText='margin-left:auto;font-size:10px;color:#686e65;font-variant-numeric:tabular-nums;';
    cb.addEventListener('change',()=>{var current=isCountry?countryMask:mask;(isCountry?setCountryMask:setMask)(cb.checked?current|(1<<k):current&~(1<<k));});row.append(cb,dot,text,count);filters.appendChild(row);target.push({cb:cb,count:count,row:row});
   });}
   makeRows(satelliteCzech?['Starlink','Navigační','Geostacionární','Vesmírné stanice','Ostatní']:['Starlink','Navigation','Geostationary','Space Stations','Other'],lightColors,filterRows,false);makeRows(countryLabels,countryLight,countryRows,true);
   // Display order only; keep country indices, colours and saved filters unchanged.
   [0,2,3,1,4,5,6,7].forEach(k=>filters.appendChild(countryRows[k].row));
   var all=document.createElement('button');all.type='button';all.textContent=satTr('All','Vše');var none=document.createElement('button');none.type='button';none.textContent=satTr('None','Nic');
   var footer=document.createElement('div');footer.style.cssText='display:flex;gap:5px;border-top:1px solid #ccc9bd;margin-top:3px;padding-top:4px;';
   [all,none].forEach((b,k)=>{b.style.cssText='flex:1;background:#e6e5d9;color:inherit;border:0;border-radius:3px;padding:3px;cursor:pointer;font:inherit;';b.onclick=()=>countryMode?setCountryMask(k?0:255):setMask(k?0:31);footer.appendChild(b);});filters.appendChild(footer);
   ['pointerdown','click','dblclick','wheel'].forEach(e=>filters.addEventListener(e,ev=>ev.stopPropagation()));root.appendChild(filters);window.rmMakePanelClosable(filters,satTr('Satellites','Družice'),function(){filtersOpen=false;updateFilters();signal();});
  }
  modeSelect.value=countryMode?'country':'type';if(countryMode)loadCountries();countryNote.hidden=!countryMode||!!countryData;countryNote.textContent=countryData?'':countryLoading?satTr('Loading country data…','Načítání států…'):satTr('Country data unavailable · retrying','Údaje o státech nedostupné · opakuji');countryNote.style.display=countryNote.hidden?'none':'';
  filterRows.forEach((r,k)=>{r.row.hidden=countryMode;r.row.style.display=countryMode?'none':'flex';r.cb.checked=!!(mask&(1<<k));r.count.textContent=stats.count?categoryCounts[k].toLocaleString('en-US'):'';});countryRows.forEach((r,k)=>{r.row.hidden=!countryMode;r.row.style.display=countryMode?'flex':'none';r.cb.checked=!!(countryMask&(1<<k));r.count.textContent=stats.count?countryCounts[k].toLocaleString('en-US'):'';});
  var anchor=root.querySelector('.rm-lighting-icon-satellite')?.parentNode.querySelector('.rm-lighting-options-arrow');if(!anchor?.getClientRects().length)anchor=root.querySelector('.rm-lighting-mobile-toggle');
  if(!anchor?.getClientRects().length){filters.hidden=true;return;}filters.hidden=false;
  var r=anchor.getBoundingClientRect(),base=root.getBoundingClientRect(),right=r.right+7+156>base.right;
  filters.style.left=Math.max(4,(right?r.left-163:r.right+7)-base.left)+'px';
  filters.style.top=Math.max(4,Math.min(r.bottom-base.top-filters.offsetHeight,base.height-filters.offsetHeight-5))+'px';
 }
 var credit='Satellite orbits: <a href="https://celestrak.org/" target="_blank" rel="noopener">CelesTrak</a> · SGP4';
 function earth(){return /^\/(?:cz\/)?(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(location.pathname)||location.pathname==='/'||location.pathname==='/cz/';}
 function active(){return earth()&&(new URLSearchParams(location.search).get('v')||'').split('-').includes(ID);}
 function signal(){window.dispatchEvent(new Event('rm-earth-satellites'));}
 function setStatus(v){if(v!==status){status=v;signal();}}
 function attribute(on){if(attributed===on)return;attributed=on;if(on)map.attributionControl?.addAttribution(credit);else map.attributionControl?.removeAttribution(credit);}
 function layer(){if(!earth())return null;if(window.rmEarthGlobeOptions?.isGlobe())return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&g._container&&g._camera&&g._group&&map.hasLayer(g))||null;var g=window.layer_earth_2d;return g&&g._container&&g._flatCenter&&g._ppu&&map.hasLayer(g)?g:null;}
 function orbitWorker(){
  'use strict';
  var sat,rows=[],timer=0,lastCatalogue=0,fetching=false,chosen=-1,stopped=false,lastAttempt=0,mask=31,step=5000,R=6378.137,D=180/Math.PI;
  var url='https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-satellite-cache/active.json';
  function category(name,mean,id){if(id===25544||id===48274)return 3;if(/^STARLINK/i.test(name))return 0;if(/GPS|NAVSTAR|GALILEO|GLONASS|COSMOS.*GLONASS|BEIDOU|QZSS|IRNSS/i.test(name))return 1;if(Math.abs(mean-1.0027)<.025)return 2;return 4;}
  async function catalogue(){
   if(fetching||stopped)return;fetching=true;lastAttempt=Date.now();
   try{
    var response=await fetch(url,{cache:'no-cache'});if(!response.ok)throw Error('Catalogue HTTP '+response.status);
    var c=await response.json();if(!Array.isArray(c.rows)||c.rows.length<1000||!Number.isFinite(c.updated)||!Array.isArray(c.fields))throw Error('Incomplete catalogue');
    if(c.updated===lastCatalogue&&rows.length)return;
    var next=[];
    c.rows.forEach(r=>{try{var o=Object.fromEntries(c.fields.map((k,i)=>[k,r[i]])),s=sat.json2satrec(o);if(!s||!Number.isFinite(s.no)||s.error)return;next.push({name:String(r[0]),id:r[1],rec:s,category:category(String(r[0]),Number(o.MEAN_MOTION),Number(r[1])),period:86400/Number(o.MEAN_MOTION)});}catch(e){}});
    if(next.length<1000)throw Error('Too few valid orbital records');
    var oldId=rows[chosen]?.id;rows=next;chosen=rows.findIndex(r=>r.id===oldId);lastCatalogue=c.updated;
    postMessage({type:'catalogue',names:rows.map(r=>[r.name,r.id,r.period]),classes:rows.map(r=>r.category),updated:c.updated,selected:chosen});
    sample();if(chosen>=0)makeOrbit(chosen);
   }catch(e){postMessage({type:'error',message:String(e.message||e),retained:rows.length>0});}finally{fetching=false;}
  }
  function position(r,when,gmst,out,i){
   try{
    var pv=sat.propagate(r.rec,new Date(when));if(!pv||!pv.position||!pv.velocity)return;
    var e=sat.eciToEcf(pv.position,gmst),g=sat.eciToGeodetic(pv.position,gmst),speed=Math.hypot(pv.velocity.x,pv.velocity.y,pv.velocity.z);
    if(!Number.isFinite(g.height)||g.height<0||!Number.isFinite(e.x)||!Number.isFinite(e.y)||!Number.isFinite(e.z))return;
    out[i]=e.x/R;out[i+1]=e.z/R;out[i+2]=-e.y/R;out[i+3]=g.longitude*D;out[i+4]=g.latitude*D;out[i+5]=g.height;out[i+6]=speed;
   }catch(e){}
  }
  function sample(){
   if(!rows.length||stopped)return;
   var t=Date.now(),a=new Float32Array(rows.length*7),b=new Float32Array(a.length);a.fill(NaN);b.fill(NaN);
   var gm=sat.gstime(new Date(t)),gm2=sat.gstime(new Date(t+step));
   for(var i=0;i<rows.length;i++){if(!(mask&(1<<rows[i].category)))continue;position(rows[i],t,gm,a,i*7);position(rows[i],t+step,gm2,b,i*7);}
   postMessage({type:'positions',time:t,step:step,a:a,b:b},[a.buffer,b.buffer]);
  }
  function makeOrbit(index){
   chosen=index;if(index<0||!rows[index])return;
   var r=rows[index],n=160,t=Date.now(),fixed=sat.gstime(new Date(t)),arr=new Float32Array((n+1)*5);arr.fill(NaN);
   for(var i=0;i<=n;i++){var when=t+r.period*1000*i/n;try{var pv=sat.propagate(r.rec,new Date(when));if(!pv?.position)continue;var e=sat.eciToEcf(pv.position,fixed),g=sat.eciToGeodetic(pv.position,sat.gstime(new Date(when)));if(g.height<0)continue;arr.set([e.x/R,e.z/R,-e.y/R,g.longitude*D,g.latitude*D],i*5);}catch(e){}}
   postMessage({type:'orbit',index:index,data:arr},[arr.buffer]);
  }
  onmessage=async e=>{if(e.data.type==='start'){mask=e.data.mask??31;try{importScripts('https://cdn.jsdelivr.net/npm/satellite.js@6.0.1/dist/satellite.min.js');sat=self.satellite;if(!sat?.json2satrec)throw Error('SGP4 library unavailable');await catalogue();timer=setInterval(()=>{if(Date.now()-lastCatalogue>4*3600000&&Date.now()-lastAttempt>15*60000&&!fetching){catalogue();}else sample();},step);
   // Failed fetches must not hammer the public cache.
   }catch(e){postMessage({type:'error',message:e.message,retained:false});}}else if(e.data.type==='orbit')makeOrbit(e.data.index);else if(e.data.type==='filter'){mask=e.data.mask&31;if(chosen>=0&&!(mask&(1<<rows[chosen].category)))chosen=-1;if(sat)sample();}};
 }
 function start(){
  if(worker)return;
  try{
   var blob=new Blob(['('+orbitWorker.toString()+')();'],{type:'text/javascript'}),url=URL.createObjectURL(blob);worker=new Worker(url);URL.revokeObjectURL(url);
   worker.onmessage=e=>{var m=e.data;if(m.type==='catalogue'){names=m.names;classes=m.classes;refreshCountries();if(countryMode)loadCountries();categoryCounts=[0,0,0,0,0];classes.forEach(k=>categoryCounts[k]++);stats.count=names.length;stats.updated=m.updated;selected=m.selected;orbit=null;setStatus('Satellites · '+names.length.toLocaleString('en-US')+' · '+new Date(m.updated).toISOString().slice(0,16).replace('T',' ')+' UTC');attribute(true);var wanted=Number(new URLSearchParams(location.search).get('sat'));if(wanted){var found=names.findIndex(r=>r[1]===wanted);if(found>=0)selectSatellite(found,true);}}else if(m.type==='positions')frame=m;else if(m.type==='orbit'&&m.index===selected)orbit=m.data;else if(m.type==='error'){console.warn('Moremaps satellites:',m.message);setStatus(m.retained?'Satellites · previous orbital data':'Satellites · data unavailable');}};
   worker.onerror=e=>{console.warn('Moremaps satellites worker:',e.message);setStatus('Satellites · calculation unavailable');};
   setStatus('Satellites · loading orbital data');worker.postMessage({type:'start',mask:effectiveMask()});
  }catch(e){setStatus('Satellites · worker unavailable');}
 }
 function removeCanvas(){if(owner){owner._container?.removeEventListener('pointerdown',pointerDown,true);window.removeEventListener('pointermove',trackPointer,true);owner._container?.removeEventListener('click',click,true);}canvas?.remove();canvas=ctx=owner=null;picked=[];drawn=0;drawnCounts=[0,0,0,0,0];}
 function close(keepUrl){var had=!!panel||selected>=0;selected=-1;orbit=null;if(panelScene?._popup===panel){panelScene._popup=null;panelScene._popupGlobeAnchor=null;panelScene._camera?.clearViewOffset?.();}panel?.__rmEarthCompactObserver?.disconnect();panel?.remove();panel=panelScene=null;if(had)worker?.postMessage({type:'orbit',index:-1});if(keepUrl!==true){var q=new URLSearchParams(location.search);if(q.has('sat')){q.delete('sat');q.delete('lb');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);}}if(had){window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();}}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;worker?.terminate();worker=null;frame=null;names=[];classes=[];close(active());removeCanvas();attribute(false);stats={count:0,updated:0};setStatus('Satellites');}
 function init(g){removeCanvas();owner=g;canvas=document.createElement('canvas');canvas.className='rm-earth-satellites';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;';g._container.appendChild(canvas);ctx=canvas.getContext('2d');g._container.addEventListener('pointerdown',pointerDown,true);window.addEventListener('pointermove',trackPointer,true);g._container.addEventListener('click',click,true);}
 function pointerDown(e){lastPointer={x:e.clientX,y:e.clientY,id:e.pointerId,dragged:false};}
 function trackPointer(e){if(lastPointer&&e.pointerId===lastPointer.id&&Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)>5)lastPointer.dragged=true;}
 var starlinkCatalogue=null,starlinkLoading=null,starlinkLastAttempt=0;
 var starlinkModels={v1:['V1.x','v1'],v15:['V1.5','v1'],v2m:['V2 Mini','v2m'],v2mo:['V2 Mini Optimized','v2mo'],v2md:['V2 Mini Direct-to-Cell','v2md'],v3:['V3','v3']};
 function starlinkModel(row){var match=/^STARLINK-(\d+)(?:\s+\[DTC\])?$/i.exec(String(row?.[0]||'')),record=match&&starlinkCatalogue?.[String(row?.[1])+':'+match[1]];return match&&record?.[0]===match[1]&&Object.hasOwn(starlinkModels,record[1])?starlinkModels[record[1]]:null;}
 function loadStarlinkModels(){if(starlinkCatalogue||starlinkLoading||Date.now()-starlinkLastAttempt<60000)return;starlinkLastAttempt=Date.now();
  starlinkLoading=fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-starlink-catalog/starlink-types.json',{cache:'default'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{if(!data.rows||Object.keys(data.rows).length<9000)throw Error('Incomplete model catalogue');starlinkCatalogue=data.rows;if(active()&&panel&&classes[selected]===0&&starlinkModel(names[selected]))showDetail();}).catch(e=>console.warn('Moremaps Starlink models:',e.message)).finally(()=>{starlinkLoading=null;});
 }
 var otherCatalogue=null,otherLoading=null,otherLastAttempt=0;
 var otherModels={
  oneweb:['OneWeb ARROW','OneWeb broadband satellite. AI-generated representative illustration of the original ARROW platform.','https://www.airbus.com/en/newsroom/press-releases/2024-01-airbus-announces-purchase-of-eutelsat-onewebs-stake-in-satellite'],
  kuiper:['Amazon Leo (Kuiper)','Broadband satellite. Simplified schematic of the reported trapezoidal body in stowed configuration; exact deployed layout is not public.','https://arstechnica.com/space/2025/05/we-finally-know-a-little-more-about-amazons-super-secret-satellites/'],
  qianfan:['Qianfan','Broadband satellite. Simplified schematic of the reported flat spacecraft bus; component layout is approximate.','https://www.raumfahrtkalender.de/uebersichten/nutzlasten/nutzlast/25140'],
  flock:['Flock (3U CubeSat)','Earth observation satellite. Simplified Dove-family schematic; individual equipment and artwork may differ.','https://docs.planet.com/data/imagery/planetscope/'],
  iridium:['Iridium NEXT (EliteBus)','Mobile communications satellite. Simplified schematic of the EliteBus platform.','https://www.thalesaleniaspace.com/en/press-releases/iridiumr-next-constellation-built-thales-alenia-space-now-completely-deployed-orbit'],
  lemur:['LEMUR (3U CubeSat)','Spire nanosatellite for space-based data collection. Representative schematic of the 3U platform; payload and equipment can differ.','https://spire.com/spirepedia/low-earth-multi-use-receiver/'],
  rassvet:['Rassvet-3','Broadband satellite of Bureau 1440. Approximate schematic based on public imagery; detailed deployed geometry is not fully documented.','https://projectorlan.com/articles/rassvet.html'],
  hawk:['HawkEye 360 (Hawk2G)','Radio-frequency observation satellite. Representative schematic of the Hawk platform; individual antenna configurations may differ.','https://www.he360.com/technology/'],
  galileo:['Galileo FOC','European navigation satellite of the Full Operational Capability series. Representative schematic based on ESA spacecraft imagery.','https://www.esa.int/ESA_Multimedia/Images/2014/07/Galileo_satellite2'],
  kineis:['Kinéis (16U CubeSat)','French Internet of Things nanosatellite. Representative schematic of the Hemeria platform.','https://www.hemeria-group.com/en/reference/kineis/'],
  lemur6:["LEMUR (6U CubeSat)","Spire nanosatellite. Representative schematic of the 6U platform; payload and deployed equipment may vary.","https://spire.com/space-services/lemur-space-platform/"],
  gonets:["Gonets-M (Strela-3M)","Russian low-orbit messaging satellite. Simplified schematic of the cylindrical spacecraft and deployable structures.","https://www.reshetnev.com/satellites/communications-broadcasting/gonets-m"],
  o3bclassic:["O3b (first generation)","Medium Earth orbit broadband satellite. Representative schematic of the original Thales Alenia Space spacecraft.","https://www.thalesaleniaspace.com/en/news/two-more-o3b-satellites-arrive-launch-site"],
  eaglet:["IRIDE Eaglet II","Italian Earth observation minisatellite. Simplified schematic based on published cleanroom imagery; deployed details may differ.","https://www.esa.int/ESA_Multimedia/Images/2026/03/Italy_s_IRIDE_Eaglet_II_satellites_prepare_for_launch_in_the_cleanroom"],
  gpsiir:["GPS Block IIR / IIR-M","Navigation satellite. Representative schematic of the shared Block IIR family; antenna details vary between IIR and IIR-M.","https://www.gps.gov/images"],
  irideheo:["IRIDE HEO (HAWK)","Italian Earth observation minisatellite. Simplified schematic based on the HAWK platform and published cleanroom imagery.","https://www.argotecgroup.com/missions/earth-orbits/heo"],
  o3bmpower:["O3b mPOWER (702X)","Medium Earth orbit broadband satellite. Representative schematic of the Boeing 702X spacecraft.","https://www.boeing.com/features/2026/09/delivery-of-o3b-mpower-satellites-set-to-complete-constellation-for-high-speed-service"],
  gpsiif:["GPS Block IIF","Navigation satellite. Representative schematic of the Boeing Block IIF spacecraft.","https://www.gps.gov/images"],
  skysatc:["SkySat-C","Planet optical Earth observation satellite. Representative schematic showing the body-mounted solar cells and optical aperture.","https://www.eoportal.org/satellite-missions/skysat"],
  gpsiii:["GPS Block III","Navigation satellite. Representative schematic of the Lockheed Martin GPS III spacecraft.","https://www.gps.gov/images"]
 };
 function otherFamily(row){var name=String(row?.[0]||'');if(/^(GONETS-M \d+|IRIDE-MS[12]-|O3B |NAVSTAR \d+|SKYSAT-C\d+)/i.test(name))return 'batch3';if(/^GSAT02\d{2} \(GALILEO \d+\)$/i.test(name))return 'galileo';return /^(ONEWEB|KUIPER|QIANFAN|FLOCK|IRIDIUM|LEMUR|RASSVET|HAWK|KINEIS)(?=[\s\-0-9]|$)/i.exec(name)?.[1]?.toLowerCase()||null;}
 function featuredSatellite(row){
  var id=Number(row?.[1]),name=String(row?.[0]||'').trim().toUpperCase();
  if(id===20580&&name==='HST')return {family:'hst',direct:true,info:['Hubble Space Telescope',satTr('The Hubble Space Telescope observes the universe from Earth orbit. Launched in 1990, it uses a 2.4-metre mirror to study stars, galaxies and nebulae. AI-generated representative illustration.','Hubbleův vesmírný dalekohled pozoruje vesmír z oběžné dráhy Země. Byl vypuštěn v roce 1990 a pomocí zrcadla o průměru 2,4 m studuje hvězdy, galaxie a mlhoviny. Ilustrace vytvořená AI.'),satTr('https://en.wikipedia.org/wiki/Hubble_Space_Telescope','https://cs.wikipedia.org/wiki/Hubble%C5%AFv_vesm%C3%ADrn%C3%BD_dalekohled')]};
  if(id===39634&&name==='SENTINEL-1A')return {family:'sentinel1a',direct:true,info:['Sentinel-1A',satTr('Sentinel-1A is a European Copernicus Earth observation satellite launched in 2014. Its C-band synthetic aperture radar can map land and ocean surfaces through clouds and at night. AI-generated representative illustration.','Sentinel-1A je evropská družice programu Copernicus vypuštěná v roce 2014. Její radar se syntetickou aperturou v pásmu C dokáže mapovat pevninu a oceány i přes oblačnost a v noci. Ilustrace vytvořená AI.'),satTr('https://en.wikipedia.org/wiki/Sentinel-1','https://cs.wikipedia.org/wiki/Sentinel-1')]};
  if(id===39084&&name==="LANDSAT 8")return {family:"landsat8",direct:true,info:["Landsat 8",satTr("Landsat 8 is a NASA and USGS Earth observation satellite launched in 2013. Its optical and thermal instruments monitor land, vegetation, water and changes to the Earth's surface. AI-generated representative illustration.","Landsat 8 je americká družice NASA a USGS vypuštěná v roce 2013. Její optické a tepelné přístroje sledují pevninu, vegetaci, vodu a změny zemského povrchu. Ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Landsat_8","https://cs.wikipedia.org/wiki/Landsat_8")]};
  if(id===40697&&name==="SENTINEL-2A")return {family:"sentinel2a",direct:true,info:["Sentinel-2A",satTr("Sentinel-2A is a European Copernicus satellite launched in 2015. Its multispectral instrument images land and coastal waters in 13 spectral bands for environmental monitoring. Approximate AI-generated illustration.","Sentinel-2A je evropská družice programu Copernicus vypuštěná v roce 2015. Její multispektrální přístroj snímá pevninu a pobřežní vody ve 13 spektrálních pásmech. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Sentinel-2","https://cs.wikipedia.org/wiki/Sentinel-2")]};
  if(id===51850&&name==="GOES 18")return {family:"goes18",direct:true,info:["GOES-18",satTr("GOES-18 is a NOAA geostationary weather satellite launched in 2022. It observes clouds, storms, wildfires and atmospheric conditions over the Americas and Pacific Ocean. Approximate AI-generated illustration.","GOES-18 je geostacionární meteorologická družice NOAA vypuštěná v roce 2022. Sleduje oblačnost, bouře, požáry a stav atmosféry nad Amerikou a Tichým oceánem. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/GOES-18","https://cs.wikipedia.org/wiki/GOES")]};
  if(id===27424&&name==="AQUA")return {family:"aqua",direct:true,info:["Aqua",satTr("Aqua is a NASA Earth observation satellite launched in 2002. It studies the water cycle, clouds, atmospheric temperature, ocean conditions and vegetation. Approximate AI-generated illustration.","Aqua je družice NASA vypuštěná v roce 2002. Sleduje koloběh vody, oblačnost, teplotu atmosféry, stav oceánů a vegetaci. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Aqua_(satellite)","https://cs.wikipedia.org/wiki/Aqua_(družice)")]};
  if(id===37849&&name==="SUOMI NPP")return {family:"suominpp",direct:true,info:["Suomi NPP",satTr("Suomi NPP is a polar-orbiting NASA and NOAA satellite launched in 2011. It measures atmospheric conditions, clouds, Earth's radiation and land and ocean surfaces. Approximate AI-generated illustration.","Suomi NPP je družice NASA a NOAA vypuštěná v roce 2011 na polární dráhu. Měří stav atmosféry, oblačnost, záření Země a vlastnosti pevniny i oceánů. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Suomi_NPP","https://cs.wikipedia.org/wiki/Suomi_NPP")]};
  if(id===49260&&name==="LANDSAT 9")return {family:"landsat9",direct:true,info:["Landsat 9",satTr("Landsat 9 is a NASA and USGS satellite launched in 2021. Its optical and thermal instruments continue the long-term Landsat record of changes to Earth's land and water surfaces. Approximate AI-generated illustration.","Landsat 9 je družice NASA a USGS vypuštěná v roce 2021. Optickými a tepelnými přístroji pokračuje v dlouhodobém sledování změn zemského povrchu a vodních ploch. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Landsat_9","https://cs.wikipedia.org/wiki/Landsat_9")]};
  if(id===60133&&name==="GOES 19")return {family:"goes19",direct:true,info:["GOES-19",satTr("GOES-19 is a NOAA geostationary weather satellite launched in 2024. It monitors storms, clouds, lightning, fires and atmospheric conditions across the Americas and Atlantic. Approximate AI-generated illustration.","GOES-19 je geostacionární meteorologická družice NOAA vypuštěná v roce 2024. Sleduje bouře, oblačnost, blesky, požáry a stav atmosféry nad Amerikou a Atlantikem. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/GOES-19","https://en.wikipedia.org/wiki/GOES-19")]};
  if(id===42063&&name==="SENTINEL-2B")return {family:"sentinel2b",direct:true,info:["Sentinel-2B",satTr("Sentinel-2B is a European Copernicus Earth observation satellite launched in 2017. Its multispectral camera records land and coastal waters in 13 spectral bands. Approximate AI-generated illustration.","Sentinel-2B je evropská družice programu Copernicus vypuštěná v roce 2017. Její multispektrální kamera snímá pevninu a pobřežní vody ve 13 spektrálních pásmech. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Sentinel-2","https://en.wikipedia.org/wiki/Sentinel-2")]};
  if(id===41335&&name==="SENTINEL-3A")return {family:"sentinel3a",direct:true,info:["Sentinel-3A",satTr("Sentinel-3A is a European Copernicus satellite launched in 2016. It measures ocean and land surface temperatures, sea level and ocean colour to monitor Earth's environment. Approximate AI-generated illustration.","Sentinel-3A je evropská družice programu Copernicus vypuštěná v roce 2016. Měří teplotu povrchu pevniny a oceánů, výšku mořské hladiny a barvu oceánů. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Sentinel-3","https://en.wikipedia.org/wiki/Sentinel-3")]};
  if(id===54234&&name==="NOAA 21 (JPSS-2)")return {family:"noaa21",direct:true,info:["NOAA-21",satTr("NOAA-21 is a polar-orbiting weather satellite launched in 2022 as JPSS-2. Its instruments observe atmospheric temperature, moisture, clouds and Earth's surface for weather forecasting. Approximate AI-generated illustration.","NOAA-21 je meteorologická družice vypuštěná v roce 2022 jako JPSS-2 na polární dráhu. Měří teplotu a vlhkost atmosféry, oblačnost a vlastnosti zemského povrchu. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/NOAA-21","https://en.wikipedia.org/wiki/NOAA-21")]};
  if(id===62261&&name==="SENTINEL-1C")return {family:"sentinel1c",direct:true,info:["Sentinel-1C",satTr("Sentinel-1C is a European Copernicus radar satellite launched in 2024. Its C-band synthetic aperture radar observes land, oceans and ice in darkness and through clouds. Approximate AI-generated illustration.","Sentinel-1C je evropská radarová družice programu Copernicus vypuštěná v roce 2024. Radar se syntetickou aperturou v pásmu C sleduje pevninu, oceány a led i ve tmě a přes oblačnost. Přibližná ilustrace vytvořená AI."),satTr("https://en.wikipedia.org/wiki/Sentinel-1","https://en.wikipedia.org/wiki/Sentinel-1")]};
  if(id===25989&&name==="XMM-NEWTON")return {family:"xmm-newton",direct:true,info:["XMM-Newton",satTr("XMM-Newton is an ESA X-ray space observatory launched in 1999. Its three X-ray telescopes study hot gas, black holes, neutron stars and distant galaxies. Approximate AI-generated illustration.","XMM-Newton je rentgenová vesmírná observatoř ESA vypuštěná v roce 1999. Její tři rentgenové teleskopy zkoumají horký plyn, černé díry, neutronové hvězdy a vzdálené galaxie. Přibližná ilustrace vytvořená AI."),"https://en.wikipedia.org/wiki/XMM-Newton"]};
  if(id===40376&&name==="SMAP")return {family:"smap",direct:true,info:["SMAP",satTr("SMAP is a NASA Earth observation satellite launched in 2015. Its six-metre rotating mesh antenna measures soil moisture using microwave radiation, helping scientists study droughts and the water cycle. Approximate AI-generated illustration.","SMAP je družice NASA vypuštěná v roce 2015. Její šestimetrová rotující síťová anténa umožňuje měřit vlhkost půdy pomocí mikrovlnného záření a sledovat sucho i koloběh vody. Přibližná ilustrace vytvořená AI."),"https://en.wikipedia.org/wiki/Soil_Moisture_Active_Passive"]};
  return null;
 }
 function otherModel(row){var direct=featuredSatellite(row);if(direct)return direct;var family=otherFamily(row),record=family&&otherCatalogue?.[String(row?.[1])+':'+family];var extra=otherCatalogue?.[String(row?.[1])+':batch3'];if(extra&&['lemur6','gonets','o3bclassic','eaglet','gpsiir','irideheo','o3bmpower','gpsiif','skysatc','gpsiii'].includes(extra[1])&&String(row?.[0]||'').toLowerCase().replace(/[^a-z0-9]/g,'')===extra[0]&&Object.hasOwn(otherModels,extra[1]))return {family:extra[1],info:otherModels[extra[1]]};if(!record||record[1]!==family||!Object.hasOwn(otherModels,family))return null;var strict=['lemur','rassvet','hawk','galileo','kineis'].includes(family),name=String(row[0]);if(strict){var key=(family==='galileo'?name.split(' ')[0]:name).toLowerCase().replace(/[^a-z0-9]/g,'');if(!record[0]||key!==record[0])return null;}return {family:family,info:otherModels[family]};}
 function loadOtherModels(){if(otherCatalogue||otherLoading||Date.now()-otherLastAttempt<60000)return;otherLastAttempt=Date.now();
  otherLoading=fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-starlink-catalog/other-models.json',{cache:'default'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(data=>{if(!data.rows||Object.keys(data.rows).length<1400)throw Error('Incomplete model catalogue');otherCatalogue=data.rows;if(active()&&panel&&otherModel(names[selected]))showDetail();}).catch(e=>console.warn('Moremaps spacecraft models:',e.message)).finally(()=>{otherLoading=null;});
 }
 function stationName(i){return names[i]?.[1]===25544?'ISS':names[i]?.[1]===48274?'Tiangong':null;}
 function selectSatellite(index,restore){if(!names[index]||!visibleSatellite(index))return false;var g=layer();if(g?._popup&&g._popup!==panel){if(g._closePopupAndUrl)g._closePopupAndUrl();else if(g._closePopupToBase)g._closePopupToBase();else g._closePopup?.();}selected=index;orbit=null;worker?.postMessage({type:'orbit',index:index});if(!restore){var q=new URLSearchParams(location.search);q.set('sat',String(names[index][1]));history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash);}showDetail();return true;}
 function click(e){
  if(owner?._dragMoved||lastPointer?.dragged)return;
  if(!active()||!canvas||e.target.closest?.('button,input,select,a,.rm-countries-globe-popup,.rm-satellite-detail,.rm-lighting-icon-group,.mm-control')||window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.()||!lastPointer||Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)>5)return;
  var rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,best=-1,dist=25;
  for(var p of picked){if(!visibleSatellite(p[0]))continue;var d=(x-p[1])**2+(y-p[2])**2;if(stationName(p[0])&&d<169){best=p[0];break;}if(d<dist){dist=d;best=p[0];}}
  if(best<0){if(panel)close();return;}e.preventDefault();e.stopImmediatePropagation();selectSatellite(best,false);
 }
 function focusSatellite(zoom){
  var g=layer(),a=frame?.a,i=selected*7;if(!g||!a||!Number.isFinite(a[i+4])||!Number.isFinite(a[i+3]))return false;
  var lat=a[i+4],lon=a[i+3],z=Number(new URLSearchParams(location.search).get('z'));if(!Number.isFinite(z))z=3;
  if(window.rmEarthGlobeOptions?.isGlobe()){
   var radius=1+a[i+5]/6378.137,needed=radius+0.65,limit=needed<=5.2?Math.floor((5.2-needed)/.35):Math.floor(-2*Math.log2(needed/5.2));
   z=Math.max(-5,Math.min(zoom?6:z,limit));
  }else if(zoom)z=6;
  if(typeof g.setViewLatLng==='function')g.setViewLatLng(lat,lon,z,true);
  else if(g._flatCenter){g._flatCenter.set(lon,0,-Math.log(Math.tan(Math.PI/4+Math.max(-85,Math.min(85,lat))*Math.PI/360))*180/Math.PI);g._flatZoom=z;g._dirty=true;g._syncUrl?.();}
  return true;
 }
 function navigate(dir){if(selected<0||!names.length)return false;var list=countryMode?countryClasses:classes,category=list[selected];for(var k=1;k<names.length;k++){var i=(selected+(dir<0?-k:k)+names.length)%names.length;if(list[i]===category&&visibleSatellite(i)&&Number.isFinite(frame?.a?.[i*7])&&selectSatellite(i,false)){focusSatellite(false);return true;}}return false;}
 function showDetail(){
  var g=layer();if(!names[selected]||!g||typeof window.rmUniversalPopupHtml!=='function')return;
  var n=stationName(selected),row=names[selected],name=n==='ISS'?'International Space Station (ISS)':n==='Tiangong'?'Tiangong Space Station':row[0],desc=n==='ISS'?satTr('The International Space Station is the largest space station ever built. Assembly began in 1998, and it has been continuously inhabited since November 2000. It serves as an international laboratory for research in microgravity.','Mezinárodní vesmírná stanice je největší dosud postavenou vesmírnou stanicí. Její výstavba začala v roce 1998 a od listopadu 2000 je trvale obydlena. Slouží jako mezinárodní laboratoř pro výzkum v mikrogravitaci.'):n==='Tiangong'?satTr('Tiangong is a Chinese modular space station. Its core module Tianhe was launched in 2021, and two laboratory modules followed in 2022. The station normally accommodates three astronauts and supports scientific research in orbit.','Tchien-kung je čínská modulární vesmírná stanice. Její základní modul Tchien-che byl vypuštěn v roce 2021, dva laboratorní moduly následovaly v roce 2022. Stanice běžně hostí tři kosmonauty a slouží k vědeckému výzkumu.'): ['Starlink communications satellite.','Navigation satellite.','Satellite in a near-geostationary orbit.','Space station.','Earth-orbiting satellite.'][classes[selected]??4];
  if(panel&&panelScene!==g){panel?.__rmEarthCompactObserver?.disconnect();if(panelScene?._popup===panel)panelScene._popup=null;panel.remove();panel=panelScene=null;}
  if(!panel){
   panel=document.createElement('div');panel.className='rm-countries-globe-popup rm-no-click-ring'+(g._flatCenter?' rm-earth-flat-popup':'');
   var closeButton=document.createElement('button');closeButton.type='button';closeButton.className='rm-countries-globe-popup-close';closeButton.setAttribute('aria-label','Close detail');closeButton.textContent='×';
   var dismiss=e=>{e.preventDefault();e.stopImmediatePropagation();close();};['pointerdown','mousedown','touchstart','click'].forEach(t=>closeButton.addEventListener(t,dismiss,true));
   panel.append(closeButton,document.createElement('div'));g._container.appendChild(panel);panelScene=g;g._popup=panel;g._popupGlobeAnchor=null;
   ['pointerdown','mousedown','touchstart','click','dblclick','wheel'].forEach(t=>panel.addEventListener(t,e=>e.stopPropagation()));
  }
  var facts='<div class="pop-row"><span>NORAD ID: <strong data-id></strong></span></div><div class="pop-row"><span>Altitude: <strong data-height>—</strong></span></div><div class="pop-row"><span>Speed: <strong data-speed>—</strong></span></div><div class="pop-row"><span>Orbital period: <strong data-period></strong></span></div><div class="pop-row"><span>Latitude: <strong data-lat>—</strong></span></div><div class="pop-row"><span>Longitude: <strong data-lon>—</strong></span></div><div class="pop-row"><span><a class="pop-link" href="https://celestrak.org/" target="_blank" rel="noopener">CelesTrak</a> · SGP4</span></div>';
  if(n){
   var wiki=n==='ISS'?satTr('https://en.wikipedia.org/wiki/International_Space_Station','https://cs.wikipedia.org/wiki/Mezin%C3%A1rodn%C3%AD_vesm%C3%ADrn%C3%A1_stanice'):satTr('https://en.wikipedia.org/wiki/Tiangong_space_station','https://cs.wikipedia.org/wiki/Vesm%C3%ADrn%C3%A1_stanice_Tchien-kung');
   facts+='<div class="pop-wiki-links"><a href="'+wiki+'" target="_blank" rel="noopener noreferrer">'+satTr('Wikipedia','Wikipedie')+'</a></div>';
  }
  var model=classes[selected]===0?starlinkModel(row):null;
  if(classes[selected]===0&&!starlinkCatalogue)loadStarlinkModels();
  if(model)facts='<div class="pop-row"><span>Model: <strong>'+model[0]+'</strong></span></div>'+facts+'<div class="pop-row"><span><a class="pop-link" href="https://planet4589.org/space/gcat/" target="_blank" rel="noopener">GCAT · Jonathan C. McDowell</a> (CC BY 4.0)</span></div>';
  var src=n?'https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/'+(n==='ISS'?'iss':'tiangong')+'-generated.jpg':model?'https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/starlink-'+model[1]+'-generated.jpg':'';
  if(model)desc='Starlink '+model[0]+' communications satellite. Illustration of the spacecraft model.';
  var other=!n&&!model?otherModel(row):null;
  if(!n&&!model&&otherFamily(row)&&!otherCatalogue)loadOtherModels();
  if(other){
   facts='<div class="pop-row"><span>Model: <strong>'+other.info[0]+'</strong></span></div>'+facts+(other.direct?'<div class="pop-wiki-links"><a href="'+other.info[2]+'" target="_blank" rel="noopener noreferrer">'+satTr('Wikipedia','Wikipedie')+'</a></div>':'<div class="pop-row"><span><a class="pop-link" href="https://planet4589.org/space/gcat/" target="_blank" rel="noopener">GCAT · Jonathan C. McDowell</a> (CC BY 4.0) · <a class="pop-link" href="'+other.info[2]+'" target="_blank" rel="noopener">Design reference</a></span></div>');
   src='https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/'+other.family+'-generated.jpg';desc=other.info[1];
  }
  var body=Array.from(panel.children).find(el=>el.tagName==='DIV'),closeButton=panel.querySelector('.rm-countries-globe-popup-close');
  if(closeButton&&closeButton.parentNode!==panel)panel.insertBefore(closeButton,body);
  body.innerHTML=window.rmUniversalPopupHtml({type:'satellite',id:row[1],name:name,desc:desc,img:src,__rm_nav:'satellites',__rm_facts_html:facts});
  panel.querySelector('[data-id]').textContent=row[1];panel.querySelector('[data-period]').textContent=Math.round(row[2]/60)+' min';
  var image=body.querySelector('.rm-pop-photo');
  if(image){
   image.alt=name;image.tabIndex=0;image.setAttribute('role','button');image.setAttribute('aria-label','Enlarge image');
   function openPhoto(e){e?.preventDefault();e?.stopPropagation();if(!image.isConnected||!image.complete||!image.naturalWidth||typeof window.openLightbox!=='function')return;var q=new URLSearchParams(location.search);q.set('lb','');history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash);window.__rmLbNavPending=null;window.openLightbox(src,name,name,desc);}
   image.addEventListener('click',openPhoto);image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')openPhoto(e);});
   var restorePhoto=()=>{if(new URLSearchParams(location.search).has('lb')&&!document.querySelector('.rm-lightbox'))openPhoto();};
   image.addEventListener('load',restorePhoto,{once:true});if(image.complete&&image.naturalWidth)restorePhoto();
   image.addEventListener('error',()=>{if(image.isConnected)image.closest('.rm-pop-col-media')?.remove();},{once:true});
  }
  g._positionPopup?.(panel,g._container.clientWidth/2,g._container.clientHeight/2);
  window.rmUiOnPopupOpen?.(panel,null,g);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();detailUpdate();
 }
 function detailUpdate(){if(!panel||!names[selected]||!frame)return;var i=selected*7,a=frame.a;
  function put(key,v){var el=panel.querySelector('[data-'+key+']');if(el&&el.textContent!==v)el.textContent=v;}
  put('height',Number.isFinite(a[i+5])?Math.round(a[i+5]).toLocaleString('en-US')+' km':'—');put('speed',Number.isFinite(a[i+6])?a[i+6].toFixed(2)+' km/s':'—');put('lat',Number.isFinite(a[i+4])?a[i+4].toFixed(2)+'°':'—');put('lon',Number.isFinite(a[i+3])?a[i+3].toFixed(2)+'°':'—');
 }
 function stationDirectionPoint(cam,m,w,h,x,y,z){
  var d=Math.hypot(cam.x,cam.y,cam.z);
  if(!(d>1))return null;
  var nx=cam.x/d,ny=cam.y/d,nz=cam.z/d,dot=x*nx+y*ny+z*nz;
  var tx=x-dot*nx,ty=y-dot*ny,tz=z-dot*nz,t=Math.hypot(tx,ty,tz);
  // At the exact antipode no unique direction exists; choose a stable local tangent.
  if(t<1e-8){tx=m[0];ty=m[4];tz=m[8];dot=tx*nx+ty*ny+tz*nz;tx-=dot*nx;ty-=dot*ny;tz-=dot*nz;t=Math.hypot(tx,ty,tz);}
  if(!(t>0))return null;
  var k=Math.sqrt(1-1/(d*d))/t;
  function screen(x,y,z){var cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(!(cw>0))return null;return [(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/cw)*w/2,(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/cw)*h/2];}
  var center=screen(0,0,0),rim=screen(nx/d+k*tx,ny/d+k*ty,nz/d+k*tz);
  if(!center||!rim)return null;
  var dx=rim[0]-center[0],dy=rim[1]-center[1],l=Math.hypot(dx,dy);if(!(l>0))return null;
  dx/=l;dy/=l;
  return {x:Math.max(14,Math.min(w-14,rim[0]+dx*13)),y:Math.max(14,Math.min(h-14,rim[1]+dy*13)),dx:dx,dy:dy,target:screen(x,y,z),center:center};
}
 function stationArrowAngle(pos,ax,ay){
  // Point from the actual arrow position to the station's projected location.
  // A station behind the camera has no screen projection; keep the outward bearing.
  var tx=pos.target?pos.target[0]-ax:pos.dx,ty=pos.target?pos.target[1]-ay:pos.dy;
  if(Math.hypot(tx,ty)<1e-6){tx=pos.center[0]-ax;ty=pos.center[1]-ay;}
  return Math.atan2(ty,tx);
}
 function draw(g){
  if(g!==owner||!canvas?.isConnected)init(g);if(!ctx||!frame)return;
  var w=g._container.clientWidth,h=g._container.clientHeight;if(!w||!h)return;
  var dpr=Math.min(devicePixelRatio||1,1.5);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
  var globe=!!window.rmEarthGlobeOptions?.isGlobe(),matrix=null,cam=null,p=0,c=null;
  if(globe){var T=window.THREE;if(!T)return;matrix=new T.Matrix4().multiplyMatrices(g._camera.projectionMatrix,g._camera.matrixWorldInverse).multiply(g._group.matrixWorld).elements;cam=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3()));}
  else {p=g._ppu();c=g._flatCenter;}
  function project(x,y,z,lon,lat){
   if(globe){
    var dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,dd=dx*dx+dy*dy+dz*dz,t=-(cam.x*dx+cam.y*dy+cam.z*dz)/dd;
    if(t>0&&t<1){var qx=cam.x+t*dx,qy=cam.y+t*dy,qz=cam.z+t*dz;if(qx*qx+qy*qy+qz*qz<.99999)return null;}
    var m=matrix,cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<=0)return null;
    var nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/cw,ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/cw,nz=(m[2]*x+m[6]*y+m[10]*z+m[14])/cw;if(Math.abs(nx)>1.03||Math.abs(ny)>1.03||Math.abs(nz)>1)return null;return [(nx+1)*w/2,(1-ny)*h/2];
   }
   if(Math.abs(lat)>85.05112878)return null;var my=Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;
   var sx=(lon-c.x)*p+w/2,sy=(-my-c.z)*p+h/2;if(sx< -5||sx>w+5||sy< -5||sy>h+5)return null;return [sx,sy];
  }
  if(orbit){ctx.strokeStyle='#ffda65';ctx.lineWidth=1.5;ctx.beginPath();var prev=null;for(var i=0;i<orbit.length;i+=5){var q=project(...orbit.subarray(i,i+5));if(!q){prev=null;continue;}if(prev&&Math.abs(q[0]-prev[0])<w*.5)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);prev=q;}ctx.stroke();}
  var a=frame.a,b=frame.b,f=Math.max(0,Math.min(1,(Date.now()-frame.time)/frame.step)),groups=[[],[],[],[],[]],countryGroups=Array.from({length:8},()=>[]),hiddenStations=[];picked=[];
  for(var i=0,j=0;i<a.length;i+=7,j++){if(!visibleSatellite(j))continue;if(!Number.isFinite(a[i])||!Number.isFinite(b[i]))continue;var x=a[i]+(b[i]-a[i])*f,y=a[i+1]+(b[i+1]-a[i+1])*f,z=a[i+2]+(b[i+2]-a[i+2])*f,lon=((a[i+3]+(((b[i+3]-a[i+3]+540)%360)-180)*f+540)%360)-180,lat=a[i+4]+(b[i+4]-a[i+4])*f,q=project(x,y,z,lon,lat);if(globe&&classes[j]===3&&stationName(j)&&(!q||q[0]<0||q[0]>w||q[1]<0||q[1]>h)){var hint=stationDirectionPoint(cam,matrix,w,h,x,y,z);if(hint)hiddenStations.push({index:j,point:hint});continue;}if(!q)continue;var row=[j,q[0],q[1]];groups[classes[j]??4].push(row);if(countryMode&&(classes[j]??4)!==3)countryGroups[countryClasses[j]??7].push(row);picked.push(row);}
  var dark=window.rmEarthGlobeOptions?.get(40)||['blank','dark','night','photo','rail'].includes(g._baseKey||g._earthBase);
  var palette=countryMode?(dark?countryColors:countryLight):(dark?colors:lightColors);drawnCounts=groups.map(list=>list.length);
  (countryMode?countryGroups:groups).forEach((list,k)=>{if(!countryMode&&k===3)return;ctx.beginPath();var radius=1.55;for(var q of list){ctx.moveTo(q[1]+radius,q[2]);ctx.arc(q[1],q[2],radius,0,2*Math.PI);}ctx.fillStyle=palette[k];ctx.globalAlpha=k===0?.8:.93;ctx.fill();});ctx.globalAlpha=1;
  // Station symbols and labels sit above ordinary satellite points.
  for(var q of groups[3]){var x=q[1],y=q[2],name=stationName(q[0]);ctx.save();ctx.translate(x,y);ctx.lineWidth=1.5;ctx.strokeStyle='#15242d';ctx.fillStyle=countryMode?palette[countryClasses[q[0]]??7]:'#ff6969';ctx.fillRect(-13,-6,9,12);ctx.fillRect(4,-6,9,12);ctx.strokeRect(-13,-6,9,12);ctx.strokeRect(4,-6,9,12);ctx.fillStyle='#fff';ctx.fillRect(-4,-3,8,6);ctx.strokeRect(-4,-3,8,6);ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-13,0);ctx.lineTo(13,0);ctx.stroke();if(q[0]!==selected){ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#122531';ctx.strokeText(name,0,-9);ctx.fillStyle='#fff';ctx.fillText(name,0,-9);}ctx.restore();}
  // Only the two crewed stations get a direction cue when hidden by Earth or outside the view.
  for(var hi=0;hi<hiddenStations.length;hi++){
   var hint=hiddenStations[hi],pos=hint.point,ax=pos.x,ay=pos.y;
   if(hi&&Math.hypot(ax-hiddenStations[0].point.x,ay-hiddenStations[0].point.y)<52){ax=Math.max(14,Math.min(w-14,ax-pos.dy*30));ay=Math.max(14,Math.min(h-14,ay+pos.dx*30));}
   ctx.save();ctx.translate(ax,ay);ctx.rotate(stationArrowAngle(pos,ax,ay));ctx.beginPath();ctx.moveTo(-5,-5);ctx.lineTo(3,0);ctx.lineTo(-5,5);ctx.strokeStyle='#132530';ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();ctx.strokeStyle=hint.index===selected?'#ffff00':'#e6edf2';ctx.lineWidth=1.8;ctx.stroke();ctx.restore();
   ctx.save();ctx.font='10px Arial';ctx.textAlign='center';ctx.textBaseline='middle';var name=stationName(hint.index),half=ctx.measureText(name).width/2+3,lx=Math.max(half,Math.min(w-half,ax)),ly=Math.max(7,Math.min(h-7,ay+(ay>h-28?-13:13)));ctx.lineWidth=3;ctx.strokeStyle='#132530';ctx.strokeText(name,lx,ly);ctx.fillStyle=hint.index===selected?'#ffff00':'#e6edf2';ctx.fillText(name,lx,ly);ctx.restore();
  }
  var item=picked.find(q=>q[0]===selected);if(item){var radius=stationName(selected)?17:6;ctx.strokeStyle='#ffdc00';ctx.lineWidth=2;ctx.beginPath();ctx.arc(item[1],item[2],radius,0,2*Math.PI);ctx.stroke();ctx.save();ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';var label=stationName(selected)||names[selected]?.[0]||'',width=ctx.measureText(label).width+8,height=18,x=item[1]-width/2,y=item[2]-radius-5-height;ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,width,height,2);else ctx.rect(x,y,width,height);ctx.fillStyle='#ffff00';ctx.fill();ctx.strokeStyle='#111';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#111';ctx.fillText(label,item[1],y+height/2);ctx.restore();}drawn=picked.length;detailUpdate();
 }
 function tick(now){raf=0;if(!active()||document.hidden)return;var g=layer();if(panel&&g!==panelScene){if(panelScene?._popup===panel){panelScene._popup=null;panelScene._popupGlobeAnchor=null;panelScene._camera?.clearViewOffset?.();}panel?.__rmEarthCompactObserver?.disconnect();panel.remove();panel=panelScene=null;}else if(panel&&(!panel.isConnected||panelScene?._popup!==panel))close();if(g&&selected>=0&&!panel)showDetail();if(g&&frame&&now-stamp>=50){stamp=now;draw(g);}else if(!g&&owner)removeCanvas();raf=requestAnimationFrame(tick);}
 function sync(){var on=active();if(on!==activeState){activeState=on;if(!on)filtersOpen=false;signal();}updateFilters();if(!on||document.hidden){if(worker||canvas||raf)stop();return;}start();if(!raf)raf=requestAnimationFrame(tick);}
 function toggle(){if(!earth())return;var q=new URLSearchParams(location.search),ids=(q.get('v')||'').split('-').filter(x=>x&&x!==ID);var wasActive=active(),g=wasActive&&window.rmEarthGlobeOptions?.isGlobe()?layer():null;if(!wasActive)ids.push(ID);else if(q.has('sat')){q.delete('sat');q.delete('lb');}if(ids.length)q.set('v',ids.join('-'));else q.delete('v');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);if(g&&g._zoom>5.2){g._zoom=4.85;g._syncUrl?.(true);}sync();window.dispatchEvent(new Event('rm-earth-globe-options'));}
 window.rmEarthSatellites={available:earth,active:active,toggle:toggle,status:()=>status,stats:()=>({count:stats.count,updated:stats.updated,drawn:drawn,selected:selected,ready:!!frame,mask:mask,categories:categoryCounts.slice(),drawnCategories:drawnCounts.slice()}),close:close,navigate:navigate,focus:()=>focusSatellite(true),updateFilters:updateFilters,setMask:setMask,filtersOpen:()=>filtersOpen,setFiltersOpen:function(open){filtersOpen=!!open&&active();updateFilters();signal();}};
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('rm-earth-globe-options',sync);window.addEventListener('popstate',sync);document.addEventListener('visibilitychange',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))close();});sync();
})();
