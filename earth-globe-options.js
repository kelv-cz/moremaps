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
 var credit='Satellite orbits: <a href="https://celestrak.org/" target="_blank" rel="noopener">CelesTrak</a> · SGP4 · Models: <a href="https://planet4589.org/space/gcat/" target="_blank" rel="noopener">GCAT · Jonathan C. McDowell</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)';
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
 function close(keepUrl){var had=!!panel||selected>=0;selected=-1;orbit=null;if(panel&&panelScene?._popup===panel){panelScene._popupGlobeAnchor=null;panelScene._camera?.clearViewOffset?.();}window.rmRemoveDetailPopup(panelScene,panel);panel=panelScene=null;if(had)worker?.postMessage({type:'orbit',index:-1});if(keepUrl!==true){window.RMRouteIdentity.writeDetailParam('sat',null);}if(had){window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();}}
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
 function selectSatellite(index,restore){if(!names[index]||!visibleSatellite(index))return false;var g=layer();if(g?._popup&&g._popup!==panel){if(g._closePopupAndUrl)g._closePopupAndUrl();else if(g._closePopupToBase)g._closePopupToBase();else g._closePopup?.();}selected=index;orbit=null;worker?.postMessage({type:'orbit',index:index});if(!restore){window.RMRouteIdentity.writeDetailParam('sat',String(names[index][1]));}showDetail();return true;}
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
 function navigate(dir){if(selected<0||!names.length)return false;var list=countryMode?countryClasses:classes,category=list[selected];for(var k=1;k<names.length;k++){var i=window.rmObjectNavigation.index(selected,names.length,dir,k);if(list[i]===category&&visibleSatellite(i)&&Number.isFinite(frame?.a?.[i*7])&&selectSatellite(i,false)){focusSatellite(false);return true;}}return false;}
 function showDetail(){
  var g=layer();if(!names[selected]||!g||typeof window.rmUniversalPopupHtml!=='function')return;
  var n=stationName(selected),row=names[selected],name=n==='ISS'?'International Space Station (ISS)':n==='Tiangong'?'Tiangong Space Station':row[0],desc=n==='ISS'?satTr('The International Space Station is the largest space station ever built. Assembly began in 1998, and it has been continuously inhabited since November 2000. It serves as an international laboratory for research in microgravity.','Mezinárodní vesmírná stanice je největší dosud postavenou vesmírnou stanicí. Její výstavba začala v roce 1998 a od listopadu 2000 je trvale obydlena. Slouží jako mezinárodní laboratoř pro výzkum v mikrogravitaci.'):n==='Tiangong'?satTr('Tiangong is a Chinese modular space station. Its core module Tianhe was launched in 2021, and two laboratory modules followed in 2022. The station normally accommodates three astronauts and supports scientific research in orbit.','Tchien-kung je čínská modulární vesmírná stanice. Její základní modul Tchien-che byl vypuštěn v roce 2021, dva laboratorní moduly následovaly v roce 2022. Stanice běžně hostí tři kosmonauty a slouží k vědeckému výzkumu.'): ['Starlink communications satellite.','Navigation satellite.','Satellite in a near-geostationary orbit.','Space station.','Earth-orbiting satellite.'][classes[selected]??4];
  if(panel&&panelScene!==g){window.rmRemoveDetailPopup(panelScene,panel);panel=panelScene=null;}
  if(!panel){
   panel=window.rmCreateDetailPopup(g,'',close).root;panelScene=g;g._popupGlobeAnchor=null;
  }
  var facts='<div class="pop-row"><span>NORAD ID: <strong data-id></strong></span></div><div class="pop-row"><span>Altitude: <strong data-height>—</strong></span></div><div class="pop-row"><span>Speed: <strong data-speed>—</strong></span></div><div class="pop-row"><span>Orbital period: <strong data-period></strong></span></div><div class="pop-row"><span>Latitude: <strong data-lat>—</strong></span></div><div class="pop-row"><span>Longitude: <strong data-lon>—</strong></span></div>';
  if(n){
   var wiki=n==='ISS'?satTr('https://en.wikipedia.org/wiki/International_Space_Station','https://cs.wikipedia.org/wiki/Mezin%C3%A1rodn%C3%AD_vesm%C3%ADrn%C3%A1_stanice'):satTr('https://en.wikipedia.org/wiki/Tiangong_space_station','https://cs.wikipedia.org/wiki/Vesm%C3%ADrn%C3%A1_stanice_Tchien-kung');
   facts+='<div class="pop-wiki-links"><a href="'+wiki+'" target="_blank" rel="noopener noreferrer">'+satTr('Wikipedia','Wikipedie')+'</a></div>';
  }
  var model=classes[selected]===0?starlinkModel(row):null;
  if(classes[selected]===0&&!starlinkCatalogue)loadStarlinkModels();
  if(model)facts='<div class="pop-row"><span>Model: <strong>'+model[0]+'</strong></span></div>'+facts;
  var src=n?'https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/'+(n==='ISS'?'iss':'tiangong')+'-generated.jpg':model?'https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/starlink-'+model[1]+'-generated.jpg':'';
  if(model)desc='Starlink '+model[0]+' communications satellite. Illustration of the spacecraft model.';
  var other=!n&&!model?otherModel(row):null;
  if(!n&&!model&&otherFamily(row)&&!otherCatalogue)loadOtherModels();
  if(other){
   facts='<div class="pop-row"><span>Model: <strong>'+other.info[0]+'</strong></span></div>'+facts+(other.direct?'<div class="pop-wiki-links"><a href="'+other.info[2]+'" target="_blank" rel="noopener noreferrer">'+satTr('Wikipedia','Wikipedie')+'</a></div>':'');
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
 function tick(now){raf=0;if(!active()||document.hidden)return;var g=layer();if(panel&&g!==panelScene){if(panelScene?._popup===panel){panelScene._popupGlobeAnchor=null;panelScene._camera?.clearViewOffset?.();}window.rmRemoveDetailPopup(panelScene,panel);panel=panelScene=null;}else if(panel&&(!panel.isConnected||panelScene?._popup!==panel))close();if(g&&selected>=0&&!panel)showDetail();if(g&&frame&&now-stamp>=50){stamp=now;draw(g);}else if(!g&&owner)removeCanvas();raf=requestAnimationFrame(tick);}
 function sync(){var on=active();if(on!==activeState){activeState=on;if(!on)filtersOpen=false;signal();}updateFilters();if(!on||document.hidden){if(worker||canvas||raf)stop();return;}start();if(!raf)raf=requestAnimationFrame(tick);}
 function toggle(){if(!earth())return;var q=new URLSearchParams(location.search),ids=(q.get('v')||'').split('-').filter(x=>x&&x!==ID);var wasActive=active(),g=wasActive&&window.rmEarthGlobeOptions?.isGlobe()?layer():null;if(!wasActive)ids.push(ID);else if(q.has('sat')){q.delete('sat');q.delete('lb');}if(ids.length)q.set('v',ids.join('-'));else q.delete('v');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);if(g&&g._zoom>5.2){g._zoom=4.85;g._syncUrl?.(true);}sync();window.dispatchEvent(new Event('rm-earth-globe-options'));}
 window.rmEarthSatellites={available:earth,active:active,toggle:toggle,status:()=>status,stats:()=>({count:stats.count,updated:stats.updated,drawn:drawn,selected:selected,ready:!!frame,mask:mask,categories:categoryCounts.slice(),drawnCategories:drawnCounts.slice()}),close:close,navigate:navigate,focus:()=>focusSatellite(true),updateFilters:updateFilters,setMask:setMask,filtersOpen:()=>filtersOpen,setFiltersOpen:function(open){filtersOpen=!!open&&active();updateFilters();signal();}};
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('rm-earth-globe-options',sync);window.addEventListener('popstate',sync);document.addEventListener('visibilitychange',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))close();});sync();
})();


// Native map click dispatch: the shared 2D and globe input engines own drag, pinch, tools and click recognition.
window.rmEarthThematicPopupClick=function(scene,event){
 const api=window.RMLayers.activeEntry()?.api;
 if(!api)return false;
 if(window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.())return true;
 return !!api.mapClick(scene,event);
};
window.rmEarthThematicPopupClose=function(scene){
 const entry=window.RMLayers.popupEntry(scene?._popup);
 if(!entry?.api)return false;entry.api.close();return true;
};
window.rmEarthThematicActive=()=>!!window.RMLayers.activeEntry();

// // Use native geographic picking on Earth scenes, with one matching fallback for plain globes.
window.rmEarthThematicPoint=function(g,e){
 if(!g)return null;
 const D=Math.PI/180;
 if(g._flatCenter){const v=g._pickPlane?.(e);if(!v||Math.abs(v.x)>180||Math.abs(v.z)>180)return null;return {lng:v.x,lat:Math.atan(Math.sinh(-v.z*D))/D};}
 if(g._latLngFromEvent)return g._latLngFromEvent(e);
 if(!window.THREE||!g._renderer||!g._camera||!g._group)return null;
 const r=g._renderer.domElement.getBoundingClientRect();if(!r.width||!r.height)return null;
 const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),g._camera);
 const p=ray.ray.clone().applyMatrix4(new THREE.Matrix4().copy(g._group.matrixWorld).invert()).intersectSphere(new THREE.Sphere(new THREE.Vector3(),1),new THREE.Vector3());
 return p?{lat:Math.asin(Math.max(-1,Math.min(1,p.y)))/D,lng:((Math.atan2(p.z,-p.x)/D%360+360)%360)-180}:null;
};
window.rmEarthThematicProject=function(g,lon,lat,w,h){
 if(!window.THREE||!g?._camera||!g._group)return null;
 const D=Math.PI/180,a=(lon+180)*D,b=lat*D,v=g._labelVector?.(lon,lat)||new THREE.Vector3(-Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
 const cam=g._group.worldToLocal(g._camera.getWorldPosition(new THREE.Vector3()));if(v.dot(cam)<=1.00001)return null;
 if(g._projectLatLngToGlobePoint)return g._projectLatLngToGlobePoint(lat,lon);
 const q=g._group.localToWorld(v).project(g._camera);return Number.isFinite(q.x)&&Number.isFinite(q.y)?{x:(q.x+1)*w/2,y:(1-q.y)*h/2}:null;
};
window.rmEarthThematicPopupHit=function(scene,event){return window.RMLayers.activeEntry()?.api?.hit(scene,event)??null;};
window.rmEarthWriteThematicSelection=function(key,id,isActive){
 const q=window.RMMapState.params(),had=q.has(key);
 if(id){q.set(key,id);for(const entry of window.RMLayers.all())if(entry.selectionParam!==key)q.delete(entry.selectionParam);}else q.delete(key);
 if(isActive&&(id||had))window.rmMapViewStateIsolation?.cancelPendingProjection('earth');
 window.RMRouteIdentity.writeDetail('earth','',q,{replace:true,keepPath:!(isActive&&(id||had)),close:!!(!id&&had&&isActive)});
 if(!id&&had&&isActive)document.title='Earth - More Maps';
};

/* Earth Time Zones (v=61). Lazy, shared IANA polygon layer for the flat map and globe.
   Boundaries: timezone-boundary-builder / OpenStreetMap (ODbL).
   Current civil offsets are computed from the browser's IANA timezone rules. */
(function(){
 'use strict';
 const ID='61', DEG=Math.PI/180, LABEL_LAT=30, ACTIVE_WIDTH=5, ACTIVE_COLOR='#ffff00', OCEAN_OPACITY=1, LAND_OPACITY=1, DATA='/data/timezones.geojson', LAND_DATA='/data/timezones-land.geojson', CREDIT='Time zone boundaries © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL) · <a href="https://www.naturalearthdata.com/">Natural Earth</a>';
 // Reference atlas: sampled solid RGB colors, indexed by UTC hour modulo 4.
 const LAND_COLORS=['#c9d089','#e6c98c','#e1a880','#a3b7b9'];
 const OCEAN_COLORS=['#dbe0c3','#f3e3c6','#f1d2bc','#cfdbdb'];
 const root=document.getElementById('map');if(!root)return;
 const cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
 const tr=(en,cz)=>cs()?cz:en;
 const earth=()=>window.RMRouteIdentity?.resolve(location.href)?.key==='earth'||/^\/(?:cz\/)?(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(location.pathname)||location.pathname==='/';
 const ids=()=>String(new URLSearchParams(location.search).get('v')||'').split('-');
 const active=()=>earth()&&ids().includes(ID);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const merc=lat=>Math.asinh(Math.tan(clamp(lat,-85.05112878,85.05112878)*DEG))/DEG;
 const wrap=lon=>((lon+180)%360+360)%360-180;
 const oceanId=h=>h===0?'Etc/UTC':'Etc/GMT'+(h>0?'-':'+')+Math.abs(h);
 const oceanOffset=id=>id==='Etc/UTC'?0:/^Etc\/GMT[+-]\d+$/.test(id)?-Number(id.slice(7))*60:null;
 const stamp=()=>Math.floor(Date.now()/60000);
 const offsetText=m=>Number.isFinite(m)?'UTC'+(m<0?'−':'+')+String(Math.floor(Math.abs(m)/60)).padStart(2,'0')+':'+String(Math.abs(m)%60).padStart(2,'0'):'UTC ?';
 const timeText=(m,minute=stamp())=>Number.isFinite(m)?new Date((minute+m)*60000).toISOString().slice(11,16):'—';
 let data=null,source=null,load=null,loadError='',retryAt=0,polygons=[],zones=new Map(),formats=new Map(),offsets=new Map(),colors=new Map(),minute=-1,revision=0;
 let sharedEdges=[],boundaryCache=null,sharedCount=0,hiddenCount=0;
 let land=null,landLoad=null,landError='',landRetry=0;
 let owner=null,canvas=null,ctx=null,vectorState=null,frameKey='',raf=0,selected='',creditOn=false;
 let panel=null,panelScene=null,panelBody=null,panelKey='',panelLiveKey='';
 const hit=document.createElement('canvas').getContext('2d');
 function readOffset(id,date){
  const n=oceanOffset(id);if(n!==null)return n;
  try{
   let f=formats.get(id);if(!f){f=new Intl.DateTimeFormat('en-GB',{timeZone:id,hour:'2-digit',minute:'2-digit',timeZoneName:'longOffset'});formats.set(id,f);}
   const z=f.formatToParts(date).find(p=>p.type==='timeZoneName')?.value||'';
   if(z==='GMT'||z==='UTC')return 0;
   const m=/^(?:GMT|UTC)([+\u2212-])(\d{1,2})(?::(\d{2}))?$/.exec(z);
   return m?(m[1]==='+'?1:-1)*(Number(m[2])*60+Number(m[3]||0)):null;
  }catch(e){return null;}
 }
 function refreshOffsets(){
  const now=stamp();if(now===minute)return;
  minute=now;const date=new Date(now*60000),next=new Map();
  zones.forEach((v,id)=>next.set(id,readOffset(id,date)));
  const changed=next.size!==offsets.size||[...next].some(([id,m])=>offsets.get(id)!==m);
  if(changed){
   offsets=next;const values=[...new Set([...next.values()].filter(Number.isFinite))].sort((a,b)=>a-b);
   colors=new Map(values.map(m=>[m,atlasColor(m,LAND_COLORS)]));revision++;boundaryCache=null;
  }
 }
 function atlasColor(m,palette){
  if(!Number.isFinite(m))return '#b9bdbb';
  const h=m/60,lo=Math.floor(h),a=palette[((lo%4)+4)%4],b=palette[(((lo+1)%4)+4)%4],t=h-lo;
  if(!t)return a;
  // Fractional offsets use a solid blend of their two adjacent atlas colors.
  return '#'+[1,3,5].map(p=>Math.round(parseInt(a.slice(p,p+2),16)*(1-t)+parseInt(b.slice(p,p+2),16)*t).toString(16).padStart(2,'0')).join('');
 }
 function color(id){return atlasColor(offsets.get(id),OCEAN_COLORS);}
 function normalizeRing(ring,anchor){
  let prev=anchor,prevLat=ring[0]?.[1]||0;
  return ring.map(p=>{
   let x=Number(p[0]),y=clamp(Number(p[1]),-90,90);
   // Preserve the deliberately global edge along a pole; unwrap only seam jumps.
   const pole=Math.abs(x-prev)>359&&Math.abs(y)>85&&Math.abs(prevLat)>85;
   if(!pole){while(x-prev>180)x-=360;while(x-prev< -180)x+=360;}
   prev=x;prevLat=y;return [x,y];
  });
 }
 function polygon(id,rings,nautical=false){
  if(!rings?.[0]||rings[0].length<4)return null;
  let min=Infinity,max=-Infinity,south=Infinity,north=-Infinity,area=0;
  const anchor=Number(rings[0][0][0]),rr=rings.filter(r=>r.length>=4).map(r=>normalizeRing(r,anchor));
  const flat=new Path2D(),sphere=new Path2D();
  rr.forEach((r,ri)=>{
   let a=0;
   r.forEach(([x,y],i)=>{
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    if(!ri){min=Math.min(min,x);max=Math.max(max,x);south=Math.min(south,y);north=Math.max(north,y);const n=r[(i+1)%r.length];a+=x*n[1]-n[0]*y;}
    if(i){flat.lineTo(x,-merc(y));sphere.lineTo(x,-y);}
    else{flat.moveTo(x,-merc(y));sphere.moveTo(x,-y);}
   });
   flat.closePath();sphere.closePath();if(!ri)area=Math.abs(a)/2;
  });
  if(!Number.isFinite(min)||max<=min||north<=south)return null;
  // Find a genuinely interior label position via even-odd scanline intervals.
  // This avoids ocean labels on land and centroids outside concave polygons.
  let label=null,best=0;
  for(let i=1;i<=9;i++){
   const y=south+(north-south)*i/10,xx=[];
   for(const r of rr)for(let j=0,k=r.length-1;j<r.length;k=j++){
    const a=r[k],b=r[j];if((a[1]>y)!==(b[1]>y))xx.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
   }
   xx.sort((a,b)=>a-b);
   for(let j=0;j+1<xx.length;j+=2){
    const span=xx[j+1]-xx[j],score=span*Math.max(.12,Math.cos(y*DEG))*(.8+.2*Math.sin(i*Math.PI/10));
    if(score>best){best=score;label={lon:(xx[j]+xx[j+1])/2,lat:y,span};}
   }
  }
  return {id,flat,sphere,ring:rr[0],min,max,south,north,top:-merc(north),bottom:-merc(south),area,label,nautical};
 }
 // The upstream simplification preserves shared arcs. Index each undirected
 // segment using canonical longitude, so +/-180 represents the same meridian.
 function buildEdges(features){
  const edges=new Map();
  const key=p=>Math.round(wrap(Number(p[0]))*1e4)+','+Math.round(Number(p[1])*1e4);
  for(const f of features){
   const id=f.properties?.tzid,g=f.geometry;if(!id||!g)continue;
   const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
   for(const poly of polys)for(const ring of poly)for(let i=1;i<ring.length;i++){
    const a=ring[i-1],b=ring[i],ak=key(a),bk=key(b);if(ak===bk)continue;
    const k=ak<bk?ak+'|'+bk:bk+'|'+ak;
    let e=edges.get(k);
    if(!e){e={a,b,ids:new Set()};edges.set(k,e);}
    e.ids.add(id);
   }
  }
  sharedEdges=[...edges.values()].filter(e=>e.ids.size>1);
  boundaryCache=null;
 }
 function isSelectedZone(id){
  return !!selected&&Number.isFinite(offsets.get(selected))&&offsets.get(id)===offsets.get(selected);
 }
 function boundaryPaths(){
  const key=revision+'|'+selected;
  if(boundaryCache?.key===key)return boundaryCache;
  const paths={key,flat:new Path2D(),sphere:new Path2D(),selectedFlat:new Path2D(),selectedSphere:new Path2D(),clipFlat:new Path2D(),clipSphere:new Path2D()};
  sharedCount=0;hiddenCount=0;
  for(const e of sharedEdges){
   const values=new Set([...e.ids].map(id=>offsets.get(id)));
   if(values.size<2){hiddenCount++;continue;}
   sharedCount++;
   let ax=wrap(Number(e.a[0])),bx=wrap(Number(e.b[0]));
   while(bx-ax>180)bx-=360;while(bx-ax< -180)bx+=360;
   const ay=Number(e.a[1]),by=Number(e.b[1]);
   const sel=!!selected&&values.has(offsets.get(selected));
   for(const dx of [-360,0,360]){
    if(Math.max(ax,bx)+dx< -180||Math.min(ax,bx)+dx>180)continue;
    for(const p of [paths.flat,...(sel?[paths.selectedFlat]:[])]){
     p.moveTo(ax+dx,-merc(ay));p.lineTo(bx+dx,-merc(by));
    }
    for(const p of [paths.sphere,...(sel?[paths.selectedSphere]:[])]){
     p.moveTo(ax+dx,-ay);p.lineTo(bx+dx,-by);
    }
   }
  }
  if(selected)for(const z of polygons)if(isSelectedZone(z.id)){
   for(const dx of [-360,0,360])if(z.max+dx>=-180&&z.min+dx<=180){
    const t=new DOMMatrix().translate(dx,0);
    paths.clipFlat.addPath(z.flat,t);paths.clipSphere.addPath(z.sphere,t);
   }
  }
  return boundaryCache=paths;
 }
 function drawBoundaries(c,scale,spherical,selectionScale=1/scale){
  const b=boundaryPaths();c.save();c.globalAlpha=1;c.lineCap='round';c.lineJoin='round';
  c.strokeStyle='#805b49';c.lineWidth=(spherical?3.5:2.1)/scale;c.stroke(spherical?b.sphere:b.flat);

  c.restore();
 }
 function prepare(d){
  if(d?.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<50)throw Error('Invalid timezone dataset');
  const ps=[],zs=new Map();
  function add(id,rings,nautical=false){
   const p=polygon(id,rings,nautical);if(!p)return;
   ps.push(p);if(!zs.has(id))zs.set(id,{id,nautical,polygons:[]});const z=zs.get(id);z.polygons.push(p);if(!nautical)z.nautical=false;
  }
  // The compact 2023 starter data is land-only. Its open-ocean bands are
  // expressly schematic nautical offsets, never represented as civil borders.
  if(!d.source?.oceans)for(let h=-12;h<=12;h++){
   const left=Math.max(-180,h*15-7.5),right=Math.min(180,h*15+7.5);
   add(oceanId(h),[[[left,-90],[right,-90],[right,90],[left,90],[left,-90]]],true);
  }
  for(const f of d.features){
   const id=f.properties?.tzid,g=f.geometry;if(typeof id!=='string'||!g)continue;
   if(g.type==='Polygon')add(id,g.coordinates);
   else if(g.type==='MultiPolygon')for(const p of g.coordinates)add(id,p);
  }
  if(zs.size<50||!ps.length)throw Error('Incomplete timezone polygons');
  ps.sort((a,b)=>Number(b.nautical)-Number(a.nautical)||b.area-a.area);
  polygons=ps;zones=zs;source=d.source||{name:'Timezone Boundary Builder',version:'unknown',oceans:true};buildEdges(d.features);
  data=d;minute=-1;revision++;refreshOffsets();
 }
 // Independent coastline geometry gives the SAME land/ocean styling on
 // every basemap and both projections. Natural Earth land is cut at ±180°.
 function prepareLand(d){
  if(d?.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<500)throw Error('Invalid land mask');
  const flat=new Path2D(),sphere=new Path2D();let count=0;
  for(const f of d.features){
   const g=f.geometry;if(!g)continue;
   for(const p of g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]){
    for(const ring of p){
     if(ring.length<4)continue;
     ring.forEach(([lon,lat],i)=>{
      if(i){flat.lineTo(lon,-merc(lat));sphere.lineTo(lon,-lat);}
      else{flat.moveTo(lon,-merc(lat));sphere.moveTo(lon,-lat);}
     });flat.closePath();sphere.closePath();count+=ring.length;
    }
   }
  }
  if(count<10000)throw Error('Incomplete land mask');
  land={flat,sphere,count,features:d.features};landError='';revision++;frameKey='';
 }
 function ensureLand(){
  if(land||landLoad||Date.now()<landRetry)return;
  landLoad=(async()=>{
   try{const r=await fetch(LAND_DATA,{cache:'default'});if(r.ok){const d=await r.json();prepareLand(d);return;}}catch(e){}
   const r=await fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/timezones-land.geojson',{cache:'default'});
   if(!r.ok)throw Error('Land mask HTTP '+r.status);prepareLand(await r.json());
  })().catch(e=>{landError=String(e.message||e);landRetry=Date.now()+30000;console.warn('Moremaps timezone land:',e);}).finally(()=>{landLoad=null;});
 }
 function ensure(){
  if(data||load||Date.now()<retryAt)return;
  loadError='';load=(async()=>{let local;try{const r=await fetch(DATA,{cache:'no-cache'});if(r.ok)local=await r.json();if(local?.source?.oceans&&/^20\d{2}[a-z]$/.test(local.source.version))return local;}catch(e){}const r=await fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/timezones.geojson',{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);return r.json();})().then(prepare).catch(e=>{loadError=String(e.message||e);retryAt=Date.now()+15000;console.warn('Moremaps time zones:',e);}).finally(()=>{load=null;if(active())start();});
 }
 function scene(){
  const m=window.map;if(!m)return null;
  if(window.rmEarthGlobeOptions?.isGlobe()||ids().includes('1')||ids().includes('8')){
   return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&m.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
  }
  const f=window.layer_earth_2d;
  return f&&m.hasLayer(f)&&f._container&&f._flatCenter&&typeof f._ppu==='function'?f:null;
 }
 const globe=g=>!g?false:!g._flatCenter;
 function clearMesh(){
  if(vectorState){const api=window.rmEarthGlobeVectorTools;api?.release(vectorState.selection);api?.release(vectorState.group);if(owner)owner.__rmGlobeTilesDirty=true;}
  vectorState=null;
 }
 function detach(){
  hideDetail();clearMesh();
  if(owner){owner._container?.classList.remove('rm-timezones-country-labels');owner.__rmLabelFrameState=null;owner.__rmGlobeTilesDirty=true;owner._dirty=true;}
  canvas?.remove();canvas=null;ctx=null;owner=null;frameKey='';labelLayout=[];
 }
 function attach(g){
  if(owner===g&&canvas?.parentNode===g._container)return;
  detach();owner=g;g._container.classList.add('rm-timezones-country-labels');g.__rmLabelFrameState=null;g.__rmGlobeTilesDirty=true;g._dirty=true;canvas=document.createElement('canvas');canvas.className='rm-earth-timezones-canvas';canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;';
  g._container.appendChild(canvas);ctx=canvas.getContext('2d');
 }
 function canvasSize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return null;
  const pw=Math.round(w*r),ph=Math.round(h*r);
  if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
  ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h);return {w,h,r};
 }
 function drawShape(c,p,path,dx,scale,selectedZone){
  c.save();c.translate(dx,0);c.fillStyle=color(p.id);
  // Paint opaque first to avoid double-opacity seams at shared polygon edges.
  // The entire fill is composited once, before the independent UTC outlines.
  c.globalAlpha=1;c.fill(path,'evenodd');c.strokeStyle=c.fillStyle;c.lineWidth=.65/scale;c.lineJoin='round';c.stroke(path);c.restore();
 }
 // Solid ocean colors and a darker coastline overlay; the resulting
 // polygons are fully opaque, independent of the selected basemap.
 function fadeFills(c,spherical){
  const p=land&&(spherical?land.sphere:land.flat);
  if(!p)return;
  c.save();c.globalCompositeOperation='source-atop';
  // Repaint the same zone colors on land, using the exact same color
  // calculation as the globe. Clip once to the real land geometry.
  c.clip(p,'evenodd');
  for(const z of polygons)for(const dx of [-360,0,360]){
   if(z.max+dx< -180||z.min+dx>180)continue;
   c.save();c.translate(dx,0);c.fillStyle=atlasColor(offsets.get(z.id),LAND_COLORS);
   c.globalAlpha=1;c.fill(spherical?z.sphere:z.flat,'evenodd');c.restore();
  }
  c.restore();
 }
 function drawFlat(g,s){
  const {w,h,r}=s,p=g._ppu(),cx=g._flatCenter.x,cy=g._flatCenter.z;
  if(!p)return;
  ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-cx*p)*r,(h/2-cy*p)*r);
  ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();
  const west=cx-w/(2*p),east=cx+w/(2*p),top=cy-h/(2*p),bottom=cy+h/(2*p);
  function paint(z){
   if(z.bottom<top||z.top>bottom)return;
   for(const dx of [-360,0,360])if(z.max+dx>=west&&z.min+dx<=east)drawShape(ctx,z,z.flat,dx,p,z.id===selected);
  }
  for(const z of polygons)paint(z);
  fadeFills(ctx,false);
  drawBoundaries(ctx,p,false);
  g._drawCountryOutlines?.(ctx,p,r,w,h);
  if(selected){ctx.save();ctx.globalAlpha=1;ctx.strokeStyle=ACTIVE_COLOR;ctx.lineWidth=ACTIVE_WIDTH/p;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(boundaryPaths().selectedFlat);ctx.restore();}
  ctx.restore();ctx.setTransform(r,0,0,r,0,0);
  parallelLabels(g,s,(x,y)=>{const lng=cx+(x-w/2)/p,lat=Math.atan(Math.sinh(-(cy+(y-h/2)/p)*DEG))/DEG;return lng>=-180&&lng<=180&&Math.abs(cy+(y-h/2)/p)<=180?{lng,lat}:null;},a=>({x:w/2+(wrap(a.lon)-cx)*p,y:h/2+(-merc(a.lat)-cy)*p,span:a.span*p}));
 }
 function globeMesh(g){
  const api=window.rmEarthGlobeVectorTools;
  if(!window.THREE||!api||!g._group||!g._renderer||!land)return;
  const key=revision;
  if(!vectorState||vectorState.key!==key||vectorState.group.parent!==g._group){
   clearMesh();
   const group=new THREE.Group(),refs=new Map(),byOffset=new Map();
   group.name='rmTimeZonesVector';
   // Write a unique stencil ID for each UTC offset; the high bit represents land.
   for(const f of data.features){
    const m=offsets.get(f.properties?.tzid);if(!Number.isFinite(m))continue;
    if(!byOffset.has(m))byOffset.set(m,[]);byOffset.get(m).push(f);
   }
   let ref=0;
   for(const [m,features] of byOffset){
    refs.set(m,++ref);
    const mask=api.polygonMask(features,ref,3.55,null,true);
    group.add(mask);
   }
   const landStencil=api.polygonMask(land.features,64,3.56,null,true);
   landStencil.material.stencilWriteMask=64;group.add(landStencil);
   const sphere=new THREE.SphereGeometry(1,128,96);
   function fill(ref,color,opacity,order){
    const mat=new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthTest:false,depthWrite:false,side:THREE.FrontSide,stencilWrite:true,stencilRef:ref,stencilFunc:THREE.EqualStencilFunc,stencilFuncMask:127,stencilWriteMask:0,stencilFail:THREE.KeepStencilOp,stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.KeepStencilOp});
    const o=new THREE.Mesh(sphere,mat);o.renderOrder=order;o.frustumCulled=false;o.raycast=function(){};group.add(o);
   }
   for(const [m,id] of refs){
    const c=atlasColor(m,OCEAN_COLORS);
    fill(id,c,OCEAN_OPACITY,3.57);
    // Exact reference palette, shared with the flat renderer.
    const dark=atlasColor(m,LAND_COLORS);
    fill(id|64,dark,LAND_OPACITY,3.57);
   }
   const edges=sharedEdges.filter(e=>new Set([...e.ids].map(id=>offsets.get(id))).size>1);
   boundaryPaths();
   group.add(api.stroke(api.segmentGeometry(edges),1.05,true,1,3.59,'#805b49'));
   g._group.add(group);vectorState={key,group,refs,edges,selection:null,selectedOffset:null};
   g.__rmGlobeTilesDirty=true;
  }
  const v=vectorState,m=selected?offsets.get(selected):null;
  const countryFeatures=g.__rmCountryLODData?.__rmLand?.features||window.json_countries?.features;
  if(countryFeatures?.length&&v.countryFeatures!==countryFeatures&&api.countryOutlines){
   if(v.countryLines){v.group.remove(v.countryLines);v.countryLines.geometry.dispose();v.countryLines.material.dispose();}
   v.countryLines=api.countryOutlines(countryFeatures);v.countryLines.name='rmTimeZonesCountryOutlines';v.group.add(v.countryLines);v.countryFeatures=countryFeatures;
   v.group.__rmViewportW=0;g.__rmGlobeTilesDirty=true;
  }
  if(v.selectedOffset!==m){
   api.release(v.selection);v.selection=null;v.selectedOffset=m;
   if(v.refs.has(m)){
    const group=new THREE.Group(),geo=api.segmentGeometry(v.edges.filter(e=>[...e.ids].some(id=>offsets.get(id)===m)));
    group.name='rmTimeZonesVectorSelection';
    group.add(api.stroke(geo,ACTIVE_WIDTH/2,true,1,5.2,ACTIVE_COLOR));
    g._group.add(group);v.selection=group;
   }
   g.__rmGlobeTilesDirty=true;
  }
  const rect=g._renderer.domElement.getBoundingClientRect(),w=rect.width||1,h=rect.height||1;
  for(const group of [v.group,v.selection])if(group&&(group.__rmViewportW!==w||group.__rmViewportH!==h)){
   group.__rmViewportW=w;group.__rmViewportH=h;
   group.children.forEach(o=>o.material.uniforms?.viewport?.value.set(w,h));
   g.__rmGlobeTilesDirty=true;
  }
 }
 function vector(lon,lat){
  const a=(lon+180)*DEG,b=lat*DEG;return new THREE.Vector3(-Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
 }
 function shortOffset(m){
  if(!Number.isFinite(m))return '';
  const h=Math.floor(Math.abs(m)/60),min=Math.abs(m)%60;
  return (m<0?'−':m>0?'+':'')+h+(min?':'+String(min).padStart(2,'0'):'');
 }
 let labelLayout=[];
 function drawGlobe(g,s){
  if(!window.THREE)return;
  const rect=g._container.getBoundingClientRect();
  const cam=g._group.worldToLocal(g._camera.getWorldPosition(new THREE.Vector3()));
  function project(lon,lat){
   const v=vector(lon,lat);if(v.dot(cam)<=1.00001)return null;
   const q=g._group.localToWorld(v.clone()).project(g._camera);
   return {x:(q.x+1)*s.w/2,y:(1-q.y)*s.h/2};
  }
  parallelLabels(g,s,(x,y)=>point({clientX:rect.left+x,clientY:rect.top+y}),a=>{
   const p=project(a.lon,a.lat);if(!p)return null;
   const e=project(a.lon+Math.min(15,a.span/2),a.lat);
   return {...p,span:e?Math.hypot(e.x-p.x,e.y-p.y)*2:0};
  });
 }
 function parallelLabels(g,s,geo,project){
  const {w,h}=s,rect=g._container.getBoundingClientRect();
  let left=8,right=w-8,top=45,bottom=h-55;
  // Respect the actual visible map when the shared detail panel is open.
  if(panel?.isConnected){
   const b=panel.getBoundingClientRect();
   if(b.width>0&&b.height>0){
    if(b.width>=w*.65&&b.top>rect.top+h*.25)bottom=Math.min(bottom,b.top-rect.top-17);
    else if(b.left>rect.left+w*.35)right=Math.min(right,b.left-rect.left-8);
   }
  }
  if(right-left<20||bottom<top){labelLayout=[];return;}
  const step=Math.max(4,Math.min(10,(right-left)/130)),runs=[];
  let run=null;
  function sample(p,ll){
   if(!p||p.x<left||p.x>right||p.y<top||p.y>bottom||!ll){run=null;return;}
   const z=pick(ll.lng,ll.lat),m=z?offsets.get(z.id):null;
   if(!Number.isFinite(m)){run=null;return;}
   if(run&&run.m===m&&Math.hypot(p.x-run.last.x,p.y-run.last.y)<step*3){run.last=p;run.points.push(p);}
   else{run={m,last:p,points:[p]};runs.push(run);}
  }
  if(globe(g)){
   // Follow the actual 30° N parallel on the globe.
   for(let lon=-180;lon<=180;lon+=.5)sample(project({lon,lat:LABEL_LAT,span:0}),{lng:lon,lat:LABEL_LAT});
  }else{
   const p=g._ppu(),y=h/2+(-merc(LABEL_LAT)-g._flatCenter.z)*p;
   if(y>=top&&y<=bottom)for(let x=left;x<=right;x+=step)sample({x,y},geo(x,y));
  }
  const best=new Map();
  for(const r of runs){
   r.width=Math.abs(r.points[0].x-r.last.x);
   if(!best.has(r.m)||r.width>best.get(r.m).width)best.set(r.m,r);
  }
  ctx.save();ctx.font='600 14px Arial,Helvetica,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
  labelLayout=[];
  const selectedOffset=offsets.get(selected),seen=new Set();
  function place(m,x,yy,kind){
   const label=shortOffset(m),tw=ctx.measureText(label).width;
   if(!label||seen.has(m)||x-tw/2<left||x+tw/2>right||yy<top||yy>bottom)return false;
   if(labelLayout.some(q=>Math.abs(q.x-x)<(q.width+tw)/2+7&&Math.abs(q.y-yy)<18))return false;
   ctx.lineWidth=2;ctx.strokeStyle=m===selectedOffset?'#ffeb00':'rgba(255,249,230,.86)';
   ctx.strokeText(label,x,yy);ctx.fillStyle='#533c32';ctx.fillText(label,x,yy);
   labelLayout.push({offset:m,text:label,x,y:yy,width:tw,kind});seen.add(m);return true;
  }
  for(const r of [...best.values()].sort((a,b)=>b.width-a.width)){
   const label=shortOffset(r.m),tw=ctx.measureText(label).width,p=r.points[Math.floor(r.points.length/2)];
   if(!label||r.width+step<tw+7)continue;
   place(r.m,p.x,p.y,'parallel');
  }
  // Other visible offsets receive a single interior label, including
  // fractional offsets and regions not intersecting the 30° N parallel.
  const candidates=[];
  for(const z of polygons){
   const m=offsets.get(z.id);if(!Number.isFinite(m)||seen.has(m)||!z.label)continue;
   const p=project(z.label);if(!p||p.x<left+8||p.x>right-8||p.y<top||p.y>bottom)continue;
   if(p.span<8)continue;
   candidates.push({m,p,area:z.area});
  }
  candidates.sort((a,b)=>b.p.span-a.p.span||b.area-a.area);
  for(const {m,p} of candidates){
   if(seen.has(m))continue;
   const ll=geo(p.x,p.y),z=ll&&pick(ll.lng,ll.lat);
   if(z&&offsets.get(z.id)===m)place(m,p.x,p.y,'interior');
  }
  // A zoomed viewport can show only part of a polygon, with its stored
  // anchor off-screen. Sample visible space for those still missing.
  const stepX=Math.max(32,(right-left)/16),stepY=Math.max(38,(bottom-top)/8);
  for(let yy=bottom-stepY/2;yy>=top;yy-=stepY)for(let x=left+stepX/2;x<=right-stepX/2;x+=stepX){
   const ll=geo(x,yy),z=ll&&pick(ll.lng,ll.lat),m=z?offsets.get(z.id):null;
   if(!Number.isFinite(m)||seen.has(m))continue;
   const half=ctx.measureText(shortOffset(m)).width/2+2;
   const a=geo(x-half,yy),b=geo(x+half,yy);
   if(a&&b&&offsets.get(pick(a.lng,a.lat)?.id)===m&&offsets.get(pick(b.lng,b.lat)?.id)===m)place(m,x,yy,'interior');
  }
  ctx.restore();
 }
 function pick(lon,lat,civilOnly=false){
  lon=wrap(lon);if(!hit)return null;
  for(let i=polygons.length-1;i>=0;i--){
   const z=polygons[i];if(civilOnly&&z.nautical||lat<z.south||lat>z.north)continue;
   for(const dx of [-360,0,360])if(lon+dx>=z.min&&lon+dx<=z.max&&hit.isPointInPath(z.sphere,lon+dx,-lat,'evenodd'))return z;
  }
  return null;
 }
 function point(e){return window.rmEarthThematicPoint(owner,e);}
 // Original short notes, with the corresponding Wikipedia offset article.
 // The nominal meridian is computed from the offset, not a political boundary.
 const NOTES={
 '-720':['Baker and Howland islands are uninhabited. This is the latest civil date on Earth.','Bakerův a Howlandův ostrov jsou neobydlené. Zde končí kalendářní den nejpozději.'],
 '-660':['American Samoa and Niue use this offset. They lie on the late side of the International Date Line.','Tento posun používá Americká Samoa a Niue, na pozdní straně datové hranice.'],
 '-600':['Hawaii and the Cook Islands use this offset throughout the year.','Havaj a Cookovy ostrovy používají tento posun po celý rok.'],
 '-570':['The Marquesas Islands in French Polynesia use a half-hour offset from neighbouring Pacific zones.','Markézy ve Francouzské Polynésii používají půlhodinový posun vůči okolním pásmům.'],
 '-540':['Most of Alaska uses this offset in winter; the Gambier Islands use it year-round.','Většina Aljašky používá tento posun v zimě, Gambierovy ostrovy celoročně.'],
 '-480':['Pacific Standard Time in western North America uses this offset in winter.','Západ Severní Ameriky používá tento posun v zimě jako pacifický standardní čas.'],
 '-420':['This is Mountain Standard Time in much of western North America; Pacific summer time shares the offset.','Horský standardní čas západu Severní Ameriky a pacifický letní čas sdílejí tento posun.'],
 '-360':['Central North American standard time shares this offset with much of Central America.','Střední standardní čas Severní Ameriky má stejný posun jako velká část Střední Ameriky.'],
 '-300':['Eastern North American winter time shares this offset with Colombia and Peru.','Východní zimní čas Severní Ameriky sdílí tento posun s Kolumbií a Peru.'],
 '-240':['Atlantic Standard Time and parts of the Caribbean and South America share this offset.','Atlantický standardní čas a části Karibiku a Jižní Ameriky sdílejí tento posun.'],
 '-210':['Newfoundland uses this half-hour offset in winter, unlike most other North American zones.','Newfoundland používá v zimě tento neobvyklý půlhodinový posun.'],
 '-180':['Argentina and much of eastern Brazil use this offset. Some southern countries join it in summer.','Tento posun používá Argentina a značná část východní Brazílie; některé jižní země se přidávají v létě.'],
 '-150':['This is Newfoundland daylight time during the northern summer.','Jde o letní čas Newfoundlandu během severního léta.'],
 '-120':['South Georgia and Brazil’s Fernando de Noronha islands use this Atlantic offset.','Tento atlantický posun používá Jižní Georgie a brazilské souostroví Fernando de Noronha.'],
 '-60':['Cape Verde uses this offset year-round; the Azores use it during winter.','Kapverdy používají tento posun celoročně, Azory v zimě.'],
 '0':['Greenwich is the reference meridian. UTC itself does not change with daylight saving time.','Greenwich je nultý poledník. Samotné UTC se při změnách letního času nemění.'],
 '60':['Central European winter time shares this offset with several countries in western and central Africa.','Středoevropský zimní čas má stejný posun jako řada zemí západní a střední Afriky.'],
 '120':['Central Africa uses this offset year-round. Eastern Europe commonly uses it in winter and Central Europe in summer.','Střední Afrika používá tento posun celoročně, východní Evropa obvykle v zimě a střední Evropa v létě.'],
 '180':['Moscow, much of East Africa and the Arabian Peninsula share this offset.','Moskva, velká část východní Afriky a Arabského poloostrova sdílejí tento posun.'],
 '210':['Iran uses this half-hour offset rather than a whole-hour time zone.','Írán používá tento půlhodinový posun místo celohodinového pásma.'],
 '240':['The Gulf states of Oman and the United Arab Emirates, and parts of the Caucasus, use this offset.','Tento posun používají Omán, Spojené arabské emiráty a části Kavkazu.'],
 '270':['Afghanistan uses a half-hour offset between neighbouring UTC+04:00 and UTC+05:00 zones.','Afghánistán má půlhodinový posun mezi sousedními pásmy UTC+04:00 a UTC+05:00.'],
 '300':['Pakistan and several Central Asian countries use this offset. Kazakhstan unified its clocks at UTC+05:00 in 2024.','Tento posun používá Pákistán a několik středoasijských zemí. Kazachstán na něj sjednotil čas v roce 2024.'],
 '330':['India and Sri Lanka use a half-hour offset. India has one official time across the country.','Indie a Srí Lanka používají půlhodinový posun. Indie má jediný oficiální čas pro celou zemi.'],
 '345':['Nepal uses a quarter-hour offset, 15 minutes ahead of neighbouring India.','Nepál používá čtvrthodinový posun, o 15 minut napřed oproti sousední Indii.'],
 '360':['Bangladesh and Bhutan use this offset, as do several regions farther north.','Tento posun používá Bangladéš, Bhútán a několik oblastí dále na sever.'],
 '390':['Myanmar and Australia’s Cocos Islands use this half-hour offset.','Myanmar a australské Kokosové ostrovy používají tento půlhodinový posun.'],
 '420':['Thailand, Vietnam, Cambodia and Laos share this offset with western Indonesia.','Thajsko, Vietnam, Kambodža a Laos sdílejí tento posun se západní Indonésií.'],
 '480':['China uses one official time across its entire territory. Singapore and Western Australia also use this offset.','Čína používá jediný oficiální čas na celém území. Stejný posun má Singapur a Západní Austrálie.'],
 '525':['An unofficial quarter-hour offset is used around Eucla on the border of Western and South Australia.','V okolí Eucly na hranici Západní a Jižní Austrálie se používá neoficiální čtvrthodinový posun.'],
 '540':['Japan and both Koreas use this offset throughout the year.','Japonsko a obě Koreje používají tento posun po celý rok.'],
 '570':['Central Australian standard time uses a half-hour offset, including the Northern Territory.','Střední australský standardní čas má půlhodinový posun, včetně Severního teritoria.'],
 '600':['Queensland and Papua New Guinea use this offset all year. Eastern Australia also uses it in winter.','Queensland a Papua Nová Guinea používají tento posun celoročně, východní Austrálie také v zimě.'],
 '630':['South Australian daylight time uses this offset. Lord Howe Island uses it as standard time.','Tento posun používá letní čas Jižní Austrálie a standardní čas ostrova Lord Howe.'],
 '660':['The Solomon Islands and Vanuatu share this offset with eastern Australian summer time.','Šalomounovy ostrovy a Vanuatu sdílejí tento posun s východoaustralským letním časem.'],
 '720':['Fiji, Tuvalu and the Marshall Islands use this offset. New Zealand uses it in winter.','Tento posun používá Fidži, Tuvalu a Marshallovy ostrovy; Nový Zéland v zimě.'],
 '765':['New Zealand’s Chatham Islands use a 45-minute offset in winter.','Novozélandské Chathamské ostrovy mají v zimě posun o 45 minut proti celým hodinám.'],
 '780':['Samoa and Tonga use this offset; New Zealand joins it during southern summer.','Samoa a Tonga používají tento posun, Nový Zéland se přidává během jižního léta.'],
 '825':['This is Chatham Islands daylight time, 45 minutes ahead of mainland New Zealand.','Jde o letní čas Chathamských ostrovů, 45 minut před hlavními ostrovy Nového Zélandu.'],
 '840':['Kiribati’s Line Islands use the earliest civil date on Earth.','Liniové ostrovy Kiribati mají nejčasnější kalendářní datum na Zemi.']
 };
 // Capital names paired with actual IANA identifiers rather than assigning
 // a coastal capital by a simplified polygon. Cities sharing rules are grouped.
 const CAPITAL_GROUPS=[
 ['Pacific/Pago_Pago','Pago Pago'],['Pacific/Niue','Alofi'],['Pacific/Rarotonga','Avarua'],['Pacific/Tahiti','Papeete'],
 ['America/Juneau','Juneau'],['America/Los_Angeles','Sacramento'],['America/Phoenix','Phoenix'],
 ['America/Denver','Denver'],['America/Mexico_City','Mexico City'],['America/Guatemala','Guatemala City'],
 ['America/Belize','Belmopan'],['America/El_Salvador','San Salvador'],['America/Tegucigalpa','Tegucigalpa'],['America/Managua','Managua'],['America/Costa_Rica','San José'],
 ['America/New_York','Washington, D.C.'],['America/Toronto','Ottawa'],['America/Havana','Havana'],['America/Nassau','Nassau'],['America/Port-au-Prince','Port-au-Prince'],['America/Jamaica','Kingston'],['America/Panama','Panama City'],['America/Bogota','Bogotá'],['America/Lima','Lima'],['America/Guayaquil','Quito'],
 ['America/Caracas','Caracas'],['America/La_Paz','Sucre|La Paz'],['America/Guyana','Georgetown'],['America/Santo_Domingo','Santo Domingo'],['America/Puerto_Rico','San Juan'],['America/Barbados','Bridgetown'],['America/Port_of_Spain','Port of Spain'],['America/Antigua',"St. John's (Antigua)"],['America/Dominica','Roseau'],['America/Grenada',"St. George's"],['America/St_Lucia','Castries'],['America/St_Vincent','Kingstown'],['America/St_Kitts','Basseterre'],['America/Halifax','Halifax'],
 ['America/St_Johns',"St. John's (Newfoundland)"],['America/Sao_Paulo','Brasília'],['America/Argentina/Buenos_Aires','Buenos Aires'],['America/Montevideo','Montevideo'],['America/Asuncion','Asunción'],['America/Santiago','Santiago'],['America/Paramaribo','Paramaribo'],['America/Cayenne','Cayenne'],['America/Nuuk','Nuuk'],['Atlantic/Stanley','Stanley'],['Atlantic/Cape_Verde','Praia'],
 ['Europe/London','London'],['Europe/Dublin','Dublin'],['Europe/Lisbon','Lisbon'],['Atlantic/Reykjavik','Reykjavík'],
 ['Africa/Accra','Accra'],['Africa/Abidjan','Yamoussoukro'],['Africa/Dakar','Dakar'],['Africa/Bamako','Bamako'],['Africa/Banjul','Banjul'],['Africa/Bissau','Bissau'],['Africa/Conakry','Conakry'],['Africa/Freetown','Freetown'],['Africa/Monrovia','Monrovia'],['Africa/Nouakchott','Nouakchott'],['Africa/Ouagadougou','Ouagadougou'],['Africa/Lome','Lomé'],['Africa/Sao_Tome','São Tomé'],['Africa/Casablanca','Rabat'],
 ['Europe/Paris','Paris|Monaco'],['Europe/Berlin','Berlin'],['Europe/Prague','Prague'],['Europe/Rome','Rome|Vatican City|San Marino'],['Europe/Madrid','Madrid'],['Europe/Andorra','Andorra la Vella'],['Europe/Vienna','Vienna'],['Europe/Brussels','Brussels'],['Europe/Amsterdam','Amsterdam'],['Europe/Luxembourg','Luxembourg'],['Europe/Zurich','Bern'],['Europe/Vaduz','Vaduz'],['Europe/Warsaw','Warsaw'],['Europe/Bratislava','Bratislava'],['Europe/Budapest','Budapest'],['Europe/Ljubljana','Ljubljana'],['Europe/Zagreb','Zagreb'],['Europe/Sarajevo','Sarajevo'],['Europe/Belgrade','Belgrade'],['Europe/Podgorica','Podgorica'],['Europe/Skopje','Skopje'],['Europe/Tirane','Tirana'],['Europe/Malta','Valletta'],['Europe/Oslo','Oslo'],['Europe/Stockholm','Stockholm'],['Europe/Copenhagen','Copenhagen'],
 ['Africa/Algiers','Algiers'],['Africa/Tunis','Tunis'],['Africa/Lagos','Abuja'],['Africa/Porto-Novo','Porto-Novo'],['Africa/Niamey','Niamey'],['Africa/Ndjamena',"N'Djamena"],['Africa/Douala','Yaoundé'],['Africa/Libreville','Libreville'],['Africa/Malabo','Ciudad de la Paz'],['Africa/Bangui','Bangui'],['Africa/Brazzaville','Brazzaville'],['Africa/Kinshasa','Kinshasa'],['Africa/Luanda','Luanda'],
 ['Europe/Helsinki','Helsinki'],['Europe/Tallinn','Tallinn'],['Europe/Riga','Riga'],['Europe/Vilnius','Vilnius'],['Europe/Kyiv','Kyiv'],['Europe/Chisinau','Chișinău'],['Europe/Bucharest','Bucharest'],['Europe/Sofia','Sofia'],['Europe/Athens','Athens'],['Asia/Nicosia','Nicosia'],['Asia/Beirut','Beirut'],['Asia/Jerusalem','Jerusalem'],['Asia/Hebron','Ramallah'],['Africa/Cairo','Cairo'],
 ['Africa/Tripoli','Tripoli'],['Africa/Johannesburg','Pretoria|Cape Town|Bloemfontein'],['Africa/Windhoek','Windhoek'],['Africa/Gaborone','Gaborone'],['Africa/Maseru','Maseru'],['Africa/Mbabane','Mbabane'],['Africa/Maputo','Maputo'],['Africa/Harare','Harare'],['Africa/Lusaka','Lusaka'],['Africa/Blantyre','Lilongwe'],['Africa/Kigali','Kigali'],['Africa/Bujumbura','Gitega'],['Africa/Khartoum','Khartoum'],['Africa/Juba','Juba'],
 ['Europe/Moscow','Moscow'],['Europe/Minsk','Minsk'],['Europe/Istanbul','Ankara'],['Asia/Amman','Amman'],['Asia/Damascus','Damascus'],['Asia/Baghdad','Baghdad'],['Asia/Riyadh','Riyadh'],['Asia/Kuwait','Kuwait City'],['Asia/Bahrain','Manama'],['Asia/Qatar','Doha'],['Asia/Aden',"Sana'a"],['Africa/Nairobi','Nairobi'],['Africa/Dar_es_Salaam','Dodoma'],['Africa/Kampala','Kampala'],['Africa/Addis_Ababa','Addis Ababa'],['Africa/Asmara','Asmara'],['Africa/Djibouti','Djibouti'],['Africa/Mogadishu','Mogadishu'],['Indian/Antananarivo','Antananarivo'],['Indian/Comoro','Moroni'],
 ['Asia/Tehran','Tehran'],['Asia/Dubai','Abu Dhabi'],['Asia/Muscat','Muscat'],['Asia/Tbilisi','Tbilisi'],['Asia/Yerevan','Yerevan'],['Asia/Baku','Baku'],['Indian/Mauritius','Port Louis'],['Indian/Mahe','Victoria'],['Asia/Kabul','Kabul'],
 ['Asia/Karachi','Islamabad'],['Asia/Tashkent','Tashkent'],['Asia/Ashgabat','Ashgabat'],['Asia/Dushanbe','Dushanbe'],['Asia/Almaty','Astana'],['Indian/Maldives','Malé'],
 ['Asia/Kolkata','New Delhi'],['Asia/Colombo','Sri Jayawardenepura Kotte'],['Asia/Kathmandu','Kathmandu'],['Asia/Dhaka','Dhaka'],['Asia/Thimphu','Thimphu'],['Asia/Bishkek','Bishkek'],['Asia/Yangon','Naypyidaw'],
 ['Asia/Bangkok','Bangkok'],['Asia/Ho_Chi_Minh','Hanoi'],['Asia/Phnom_Penh','Phnom Penh'],['Asia/Vientiane','Vientiane'],['Asia/Jakarta','Jakarta'],
 ['Asia/Shanghai','Beijing'],['Asia/Taipei','Taipei'],['Asia/Ulaanbaatar','Ulaanbaatar'],['Asia/Manila','Manila'],['Asia/Kuala_Lumpur','Kuala Lumpur'],['Asia/Singapore','Singapore'],['Asia/Brunei','Bandar Seri Begawan'],
 ['Asia/Tokyo','Tokyo'],['Asia/Seoul','Seoul'],['Asia/Pyongyang','Pyongyang'],['Asia/Dili','Dili'],
 ['Australia/Sydney','Canberra'],['Pacific/Port_Moresby','Port Moresby'],['Pacific/Guam','Hagåtña'],['Pacific/Saipan','Saipan'],
 ['Pacific/Guadalcanal','Honiara'],['Pacific/Efate','Port Vila'],['Pacific/Noumea','Nouméa'],['Pacific/Pohnpei','Palikir'],['Pacific/Palau','Ngerulmud'],
 ['Pacific/Auckland','Wellington'],['Pacific/Fiji','Suva'],['Pacific/Majuro','Majuro'],['Pacific/Nauru','Yaren'],['Pacific/Tarawa','South Tarawa'],['Pacific/Funafuti','Funafuti'],['Pacific/Apia','Apia'],['Pacific/Tongatapu',"Nukuʻalofa"]
 ];
 let capitalMinute=-1,capitalByOffset=new Map();
 function capitals(m){
  if(capitalMinute!==minute){
   capitalMinute=minute;capitalByOffset=new Map();
   const date=new Date(minute*60000);
   for(const [zone,names] of CAPITAL_GROUPS){const off=readOffset(zone,date);if(!Number.isFinite(off))continue;if(!capitalByOffset.has(off))capitalByOffset.set(off,new Set());for(const name of names.split('|'))capitalByOffset.get(off).add(name);}
  }
  return [...(capitalByOffset.get(m)||[])].sort((a,b)=>a.localeCompare(b,cs()?'cs':'en'));
 }
 function wikiOffset(m){if(m===0)return 'https://en.wikipedia.org/wiki/UTC%2B00%3A00';const sign=m<0?'−':'+';return 'https://en.wikipedia.org/wiki/UTC'+encodeURIComponent(sign+String(Math.floor(Math.abs(m)/60)).padStart(2,'0')+':'+String(Math.abs(m)%60).padStart(2,'0'));}
 function meridian(m){const lon=m/4,wrapped=lon>180?lon-360:lon;return Math.abs(wrapped).toLocaleString(cs()?'cs-CZ':'en-US',{maximumFractionDigits:2})+'°'+(Math.abs(wrapped)===180||wrapped===0?'':wrapped<0?(cs()?' z. d.':' W'):(cs()?' v. d.':' E'));}
 function detailFacts(m){
  const note=NOTES[String(m)]||[ 'This offset differs from UTC by '+Math.abs(m)+' minutes. Local civil time can change seasonally.','Tento posun se od UTC liší o '+Math.abs(m)+' minut. Místní čas se může sezónně měnit.'];
  return {name:offsetText(m),time:timeText(m),date:new Date((minute+m)*60000).toISOString().slice(0,10),meridian:meridian(m),capitals:capitals(m),desc:note[cs()?1:0],wiki:wikiOffset(m)};
 }
 const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
 function hideDetail(){
  const had=!!panel;
  if(panel&&panelScene?._popup===panel){panelScene._popupGlobeAnchor=null;panelScene._camera?.clearViewOffset?.();}
  window.rmRemoveDetailPopup(panelScene,panel);panel=panelScene=panelBody=null;panelKey='';panelLiveKey='';
  if(had){window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();}
 }
 function closeDetail(){selected='';writeSelection('');frameKey='';hideDetail();}
 function choose(id){if(!zones.has(id))return false;selected=id;writeSelection(id);frameKey='';panelKey='';return true;}
 // Real UTC polygons, not a city centroid or a fixed zoom. Prefer the
 // principal contiguous longitude column; keep the visible half at the
 // date line in Mercator, and the visible middle section on a sphere.
 function clipFitRing(r,axis,edge,lower){
  if(!r.length)return r;
  const out=[];let a=r[r.length-1],inside=p=>lower?p[axis]>=edge:p[axis]<=edge;
  for(const b of r){
   const ia=inside(a),ib=inside(b);
   if(ia!==ib){const k=(edge-a[axis])/(b[axis]-a[axis]);out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);}
   if(ib)out.push(b);a=b;
  }
  return out;
 }
 function fitFeatureForOffset(m,spherical){
  const ps=polygons.filter(p=>offsets.get(p.id)===m&&p.ring&&p.area>0&&!(p.max-p.min>180&&(p.north< -60||p.south>60))).sort((a,b)=>b.area-a.area);
  if(!ps.length)return null;
  const main=ps[0],rawCenter=main.label?.lon??(main.min+main.max)/2,center=wrap(rawCenter);
  const left=center-55,right=center+55;
  const near=ps.filter(p=>{const shift=360*Math.round((center-(p.min+p.max)/2)/360);return p.max+shift>=left&&p.min+shift<=right;});
  const south=Math.min(...near.map(p=>p.south)),north=Math.max(...near.map(p=>p.north)),tall=spherical&&north-south>78;
  const low=tall?clamp((south+north)/2,-39,39)-39:-85.05112878,high=tall?low+78:85.05112878;
  const rings=[];
  for(const p of ps){
   const shift=360*Math.round((center-(p.min+p.max)/2)/360);
   if(p.max+shift<left||p.min+shift>right)continue;
   // Ignore separated small islands far outside the principal UTC column.
   const mainLeft=main.min+360*Math.round((center-(main.min+main.max)/2)/360);
   const mainRight=main.max+360*Math.round((center-(main.min+main.max)/2)/360);
   if(p.max+shift<mainLeft-12||p.min+shift>mainRight+12)continue;
   let ring=p.ring.map(([x,y])=>[x+shift,y]);
   for(const [axis,edge,lower] of [[0,spherical?left:Math.max(-180,left),true],[0,spherical?right:Math.min(180,right),false],[1,low,true],[1,high,false]])ring=clipFitRing(ring,axis,edge,lower);
   if(ring.length<3)continue;
   if(spherical&&ring.length>240){
    // Retain extrema and an evenly distributed outline for the shared
    // globe solver, which projects every vertex many times per fit.
    const ext=[0,1].flatMap(axis=>[ring.reduce((a,b)=>a[axis]<b[axis]?a:b),ring.reduce((a,b)=>a[axis]>b[axis]?a:b)]);
    const step=Math.ceil(ring.length/236);ring=ring.filter((p,i)=>i%step===0||ext.includes(p));
   }
   ring.push(ring[0]);rings.push([ring]);
  }
  return rings.length?{type:'Feature',properties:{type:'timezone',utc:m},geometry:{type:'MultiPolygon',coordinates:rings}}:null;
 }
 function selectedFitFeature(g){
  return selected&&zones.has(selected)?fitFeatureForOffset(offsets.get(selected),globe(g)):null;
 }
 function focusDetail(){
  const g=scene();if(!g||!selected)return false;
  showDetail(g);
  const feature=selectedFitFeature(g);if(!feature||!panel)return false;
  window.rmMapViewStateIsolation?.cancelPendingProjection('earth');
  return !!window.rmFitEarthArrowPolygon?.(g,feature);
 }
 function navigateDetail(dir){
  if(!selected)return false;const values=[...colors.keys()].sort((a,b)=>a-b),i=values.indexOf(offsets.get(selected));
  if(i<0||!values.length)return false;
  const next=values[window.rmObjectNavigation.index(i,values.length,dir)],id=[...zones.keys()].find(id=>offsets.get(id)===next);
  if(!id||!choose(id))return false;
  return focusDetail();
 }
 function showDetail(g){
  if(!g||!selected||typeof window.rmUniversalPopupHtml!=='function'){hideDetail();return;}
  if(!zones.has(selected)||!Number.isFinite(offsets.get(selected))){closeDetail();return;}
  if(panel&&panelScene===g&&(!panel.isConnected||g._popup!==panel)){closeDetail();return;}
  if(panel&&panelScene!==g)hideDetail();
  const m=offsets.get(selected),key=[m,cs()].join('|'),liveKey=key+'|'+minute;
  if(panel&&panelKey===key&&panelLiveKey===liveKey)return;
  const d=detailFacts(m);
  if(!panel){
   window.rmEarthSatellites?.close();
   if(g._popup&&g._popup!==panel)g._closePopup?.();
   const card=window.rmCreateDetailPopup(g,'',closeDetail,'rm-timezones-popup');panel=card.root;panelBody=card.body;panelScene=g;g._popupGlobeAnchor=null;
  }
  if(panelKey!==key){
   panelKey=key;
   const facts='<div class="pop-row rm-tz-selected"><span>'+tr('Current time','Aktuální čas')+': <strong data-tz-clock></strong></span></div>'+
    '<div class="pop-row"><span>'+tr('Local date','Místní datum')+': <strong data-tz-date></strong></span></div>'+
    '<div class="pop-row"><span>'+tr('Central meridian (nominal)','Střední poledník (teoretický)')+': '+escapeHtml(d.meridian)+'</span></div>'+
    '<div class="pop-row"><span>'+tr('Capitals and regional seats','Hlavní města a regionální sídla')+': <span data-tz-capitals></span></span></div>'+
    '<div class="pop-wiki-links"><a href="'+escapeHtml(d.wiki)+'" target="_blank" rel="noopener noreferrer">'+tr('Wikipedia','Wikipedie')+'</a></div>';
   panelBody.innerHTML=window.rmUniversalPopupHtml({type:'timezone',id:String(m),name:d.name,desc:escapeHtml(d.desc),__rm_nav:'timezones',__rm_facts_html:facts});
   g._positionPopup?.(panel,g._container.clientWidth/2,g._container.clientHeight/2);
   window.rmUiOnPopupOpen?.(panel,null,g);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();
   window.rmSetSpaceFeatureTitle?.('earth',d.name);
  }
  panelLiveKey=liveKey;
  const put=(q,v)=>{const el=panel.querySelector(q);if(el&&el.textContent!==v)el.textContent=v;};
  put('[data-tz-clock]',d.time);put('[data-tz-date]',d.date);
  put('[data-tz-capitals]',d.capitals.length?d.capitals.join(', '):tr('No listed capital or regional seat at this offset.','V seznamu není žádné hlavní město ani regionální sídlo s tímto posunem.'));
 }

 function writeSelection(id){
  window.rmEarthWriteThematicSelection('tz',id,active());
 }
 function mapClick(g,e){
  if(!active()||g!==scene())return false;
  if(data){attach(g);const ll=point(e),z=ll&&pick(ll.lng,ll.lat);if(z){if(panel&&(!panel.isConnected||g._popup!==panel))hideDetail();choose(z.id);showDetail(g);}else closeDetail();}
  return true;
 }
 function attribute(on){
  if(creditOn===on)return;creditOn=on;
  if(on)window.map?.attributionControl?.addAttribution(CREDIT);else window.map?.attributionControl?.removeAttribution(CREDIT);
 }
 function stop(){
  if(raf)cancelAnimationFrame(raf);raf=0;detach();attribute(false);
 }
 function tick(){
  raf=0;if(!active()||document.hidden){stop();return;}
  raf=requestAnimationFrame(tick);
  ensure();ensureLand();refreshOffsets();const sel=new URLSearchParams(location.search).get('tz')||'';
  if(sel!==selected){selected=sel;frameKey='';}
  const g=scene();if(!g||!data){if(owner)detach();return;}
  attach(g);attribute(true);if(globe(g))globeMesh(g);showDetail(g);
  const countryFeatures=g.__rmCountryLODData?.__rmLand?.features||window.json_countries?.features;
  if(g.__rmTZCountryFeatures!==countryFeatures){g.__rmTZCountryFeatures=countryFeatures;frameKey='';}
  const key=globe(g)?[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements].join('|'):[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,g._flatCenter.x,g._flatCenter.z,g._ppu()].join('|');
  if(key===frameKey)return;frameKey=key;const s=canvasSize();if(!s)return;
  if(globe(g))drawGlobe(g,s);else drawFlat(g,s);
 }
 function start(){if(!active()||document.hidden){stop();return;}if(!raf)raf=requestAnimationFrame(tick);}
 function sync(){
  if(active()){ensure();start();}
  else{if(owner||raf)stop();if(earth()&&new URLSearchParams(location.search).has('tz'))writeSelection('');selected='';}
 }
 const style=document.createElement('style');style.textContent=String.raw`
.rm-timezones-country-labels>.rm-countries-globe-label-layer,.rm-timezones-country-labels>.rm-stars3d-markers{z-index:4!important}.rm-timezones-country-labels .rm-timezones-country-label{pointer-events:none!important;cursor:inherit!important}
`;document.head.appendChild(style);
 window.rmEarthTimeZones={active,available:earth,legend:()=>({title:'Time Zones',titleCs:'Časová pásma',rows:[{colors:LAND_COLORS,name:'Land time zones',nameCs:'Časová pásma na pevnině',symbol:'area'},{colors:OCEAN_COLORS,name:'Ocean time zones',nameCs:'Časová pásma na oceánu',symbol:'area'},{color:'#ffff00',name:'Selected zone',nameCs:'Vybrané pásmo',symbol:'outline'}],note:'Colors repeat across UTC offsets. Select a zone for its exact offset.',noteCs:'Barvy se mezi časovými posuny opakují. Přesný posun zobrazíte výběrem pásma.'}),mapClick,hit:(g,e)=>{if(!data||g!==owner)return false;const ll=point(e);return !!(ll&&pick(ll.lng,ll.lat));},close:closeDetail,navigate:navigateDetail,focus:focusDetail,fitFeature:()=>selectedFitFeature(scene()),fitFeatureForOffset,detailFacts,palette:(m)=>({land:atlasColor(m,LAND_COLORS),ocean:atlasColor(m,OCEAN_COLORS)}),stats:()=>({countryOutlines:globe(owner)?!!vectorState?.countryLines:!!(owner?._drawCountryOutlines&&window.json_countries?.features?.length),vector:!!vectorState,vectorMeshes:vectorState?.group.children.length||0,vectorSelection:!!vectorState?.selection,labels:labelLayout.map(({offset,text,x,y,kind})=>({offset,text,x,y,kind})),ready:!!data,features:data?.features.length||0,polygons:polygons.length,zones:zones.size,source,offsets:colors.size,landReady:!!land,landError,landVertices:land?.count||0,landOpacity:LAND_OPACITY,oceanOpacity:OCEAN_OPACITY,boundaries:sharedCount,hiddenInternalEdges:hiddenCount,selected,projection:owner?(globe(owner)?'3d':'2d'):null,error:loadError}),offset:(id)=>readOffset(id,new Date()),pick:(lat,lng)=>pick(lng,lat)?.id||null,sync};
 window.rmRegisterLayer({id:ID,key:'timezones',selectionParam:'tz',adapter:window.rmEarthTimeZones});
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);
 window.addEventListener('rmroute',sync);window.addEventListener('popstate',sync);window.addEventListener('rm-earth-globe-options',sync);
 document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',sync);window.addEventListener('focus',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))closeDetail();});sync();
})();


/* Standard Earth vector layer: shared lifecycle, selection, popup and navigation; geometry-specific preparation, drawing and picking. */
(function(){
 'use strict';
 function createVectorRenderer(config){
 const isPoint=config.geometry==='point',isLine=config.geometry==='line',rasterGlobe=config.globeMode==='texture'&&!isPoint&&!isLine;
 const lineWidth=Math.max(1,Math.min(12,Number(config.lineWidth)||2));
 const radius=Math.max(2,Math.min(16,Number(config.radius)||4));
 const ID=config.id,D=Math.PI/180,DATA=config.data,FALLBACK=config.fallback,CREDIT=config.credit||'',KEY=config.key,PARAM=config.selectionParam,TYPE=config.type,NAV=config.nav;
 const LAND=config.background===false?null:(config.background||'#f6f1e7'),palette=config.palette||['#9a8fc5','#89c664','#deb887','#c76854','#f4cb69','#f9b394'],outline=config.outline||'#667b85';
 const colorIds=new Map(),symbol=isPoint?'point':isLine?'line':'area';
 const categories=Array.isArray(config.categories)?config.categories:[];
 if(categories.length&&(!config.categoryField||config.color))throw Error('Use categoryField and categories instead of a separate color callback: '+KEY);
 const categoryMap=new Map();
 for(const c of categories){const key=String(c.value);if(categoryMap.has(key)||!/^#[0-9a-f]{6}$/i.test(c.color||'')||!c.name)throw Error('Invalid legend category: '+key);categoryMap.set(key,c);}
 const fallbackColor=config.otherColor||'#88949b';
 function featureColor(f,i){
  if(categories.length)return categoryMap.get(String(f.properties?.[config.categoryField]))?.color||fallbackColor;
  if(config.color)return config.color(f,i);
  return palette[colorIds.get(String(f.properties.id))??(i%palette.length)];
 }
 function legend(){
  if(config.legend===false)return null;
  if(config.legend==='note')return {title:config.name,titleCs:config.nameCs||config.name,rows:[],note:config.legendNote||'',noteCs:config.legendNoteCs||config.legendNote||''};
  let rows=[];
  if(categories.length){
   rows=categories.map(c=>({color:c.color,name:c.name,nameCs:c.nameCs||c.name,symbol}));
   rows.push({color:fallbackColor,name:'Other / unclassified',nameCs:'Ostatní / nezařazené',symbol});
  }else if(config.color){
   // A custom callback has no predictable category semantics.
   if(!data)return null;
   const colors=[...new Set(features.map(z=>z.color))];
   rows.push({colors:colors.slice(0,8),name:'Map features',nameCs:'Mapové objekty',symbol});
  }else rows.push({colors:palette,name:config.name,nameCs:config.nameCs||config.name,symbol});
  if(!isPoint&&!isLine&&LAND)rows.push({color:LAND,name:'Outside mapped areas',nameCs:'Mimo mapované plochy',symbol:'area'});
  rows.push({color:'#ffff00',name:'Selected feature',nameCs:'Vybraný objekt',symbol:isLine?'line':isPoint?'selection':'outline'});
  return {title:config.name,titleCs:config.nameCs||config.name,rows,note:config.legendNote||(!categories.length?'Colors distinguish map features; they do not represent values.':''),noteCs:config.legendNoteCs||(!categories.length?'Barvy odlišují mapové objekty, nevyjadřují hodnoty.':'')};
 }
 (config.colorGroups||[]).forEach((group,color)=>String(group).split(/\s+/).forEach(id=>colorIds.set(id,color)));
 const root=document.getElementById('map');if(!root)return;
 const ids=()=>String(new URLSearchParams(location.search).get('v')||'').split('-');
 const earth=()=>window.RMRouteIdentity?.resolve(location.href)?.key==='earth'||/^\/(?:cz\/)?(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(location.pathname)||location.pathname==='/';
 const active=()=>window.RMLayers.isActive(KEY),cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang),tr=(a,b)=>cs()?b:a;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),merc=lat=>Math.asinh(Math.tan(clamp(lat,-85.05112878,85.05112878)*D))/D;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 let data=null,features=[],byId=new Map(),load=null,error='',retry=0,owner=null,canvas=null,ctx=null,labelLayer=null,labelNodes=new Map(),raf=0,frame='',mesh=null,selection=null,meshSelected='',panel=null,panelId='',credit=false;
 const selected=()=>window.RMMapState.params().get(PARAM)||'';
 // Optional context borders are purely visual and never participate in picking.
 const countryOption=config.countryOutlineLayerId;
 let fillOpacity=1,opacitySlider=null;
 function setFillOpacity(value){
  if(!config.fillOpacityControl||!Number.isFinite(Number(value)))return;
  const next=clamp(Number(value),0,1);
  if(next===fillOpacity)return;
  fillOpacity=next;frame='';if(opacitySlider&&Number(opacitySlider.value)!==Math.round(next*100))opacitySlider.value=String(Math.round(next*100));
  if(owner){owner._dirty=true;owner.__rmGlobeTilesDirty=true;}
 }
 const getFillOpacity=()=>fillOpacity;
 const countryBorders=()=>!!countryOption&&active()&&ids().includes(countryOption);
 const countryFeatures=g=>g?.__rmCountryLODData?.__rmLand?.features||window.json_countries?.features;
 let countryMesh=null,countryMeshFeatures=null,countryButton=null,flatCountryFeatures=null,flatCountryPath=null;
 // Cache the existing country geometry in the same Mercator coordinates as basin fills.
 function buildFlatCountryPath(source){
  if(!source?.length)return null;
  const path=new Path2D();
  for(const f of source){
   const geo=f.geometry;
   const polys=geo?.type==='Polygon'?[geo.coordinates]:geo?.type==='MultiPolygon'?geo.coordinates:[];
   for(const poly of polys)for(const ring of poly){
    for(let i=0;i<ring.length;i++){
     const [lon,lat]=ring[i];
     const prev=ring[i-1];
     const seam=prev&&(Math.abs(lon-prev[0])>=180||(Math.abs(lon)===180&&Math.abs(prev[0])===180));
     path[i&&!seam?'lineTo':'moveTo'](lon,-merc(lat));
    }
   }
  }
  return path;
 }
 function drawFlatCountryBorders(p){
  if(!flatCountryPath)return;
  ctx.save();ctx.globalAlpha=1;ctx.strokeStyle='#303934';ctx.lineWidth=1.35/p;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(flatCountryPath);ctx.restore();
 }
 function syncControls(row){
  if(!countryOption)return;
  row=row||document.querySelector('.rm-earth-layer-choices .'+config.rowClass)||document.querySelector('.'+config.rowClass);
  if(!row?.parentNode)return;
  if(!countryButton){
   countryButton=document.createElement('button');countryButton.type='button';countryButton.className='rm-layer-subtoggle rm-basin-countries-toggle';
   countryButton.innerHTML='<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5.5 9 3l6 3 6-2.5v15L15 21l-6-3-6 2.5z"/><path d="m9 3 1 5-2 4 1 6m6-12-2 5 3 4-1 6M8 12l5-1m3 4 5-2"/></svg>';countryButton.title=tr('Show country borders','Zobrazit hranice států');countryButton.setAttribute('aria-label',countryButton.title);
   countryButton.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:5px 10px;border:0;border-radius:16px;background:#f4f1e8;color:#202020;font:inherit;font-size:13px;font-weight:600;min-height:28px;cursor:pointer;white-space:nowrap;';
   countryButton.addEventListener('pointerdown',e=>e.stopPropagation());
   countryButton.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!active())return;window.RMRouteIdentity.writeLayer(countryOption,!countryBorders());frame='';syncControls();if(owner){owner._dirty=true;owner.__rmGlobeTilesDirty=true;}window.dispatchEvent(new Event('rm-earth-globe-options'));});
  }
  let parent=row.parentNode;
  if(!parent.classList.contains('rm-layer-subcontrol-row')){
   const wrap=document.createElement('div');wrap.className='rm-layer-subcontrol-row rm-basin-countries-row';
   wrap.style.cssText='display:flex;align-items:center;gap:5px;width:max-content;max-width:100%;';
   parent.insertBefore(wrap,row);wrap.appendChild(row);parent=wrap;
  }
  if(countryButton.parentNode!==parent)parent.appendChild(countryButton);
  if(config.fillOpacityControl){
   if(!opacitySlider){
    opacitySlider=document.createElement('input');opacitySlider.type='range';opacitySlider.className='rm-basin-opacity-slider';
    opacitySlider.min='0';opacitySlider.max='100';opacitySlider.step='1';opacitySlider.value=String(Math.round(fillOpacity*100));
    opacitySlider.title=tr('Fill opacity','Krytí ploch');opacitySlider.setAttribute('aria-label',opacitySlider.title);
    for(const type of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click','dblclick','wheel','change','keydown'])opacitySlider.addEventListener(type,e=>e.stopPropagation());
    opacitySlider.addEventListener('input',e=>{e.stopPropagation();setFillOpacity(Number(opacitySlider.value)/100);});
   }
   if(opacitySlider.parentNode!==parent||row.nextElementSibling!==opacitySlider)parent.insertBefore(opacitySlider,row.nextElementSibling);
   if(opacitySlider.nextElementSibling!==countryButton)parent.insertBefore(countryButton,opacitySlider.nextElementSibling);
   opacitySlider.hidden=!active();opacitySlider.style.display=active()?'block':'none';
  }
  parent.style.display=active()?'flex':'contents';countryButton.style.display=active()?'inline-flex':'none';
  countryButton.style.minHeight=Math.max(28,row.offsetHeight||0)+'px';countryButton.style.background=countryBorders()?'#a8e69a':'#f4f1e8';countryButton.setAttribute('aria-pressed',String(countryBorders()));
 }
 const hit=document.createElement('canvas').getContext('2d');
 function scene(){
  const m=window.map;if(!m)return null;
  if(window.rmEarthGlobeOptions?.isGlobe()||ids().includes('1')||ids().includes('8'))return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&m.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
  const g=window.layer_earth_2d;return g&&m.hasLayer(g)&&g._container&&g._flatCenter?g:null;
 }
 function polygons(f){return f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;}
 // Split at the antimeridian in projected space; interpolate on each short segment
 // so globe visibility is tested along the path rather than only at endpoints.
 function lineParts(geometry){
  const paths=geometry.type==='LineString'?[geometry.coordinates]:geometry.coordinates;
  const result=[];
  for(const path of paths){
   if(!Array.isArray(path)||path.length<2)throw Error('Incomplete line: '+KEY);
   for(const c of path)if(!Array.isArray(c)||!Number.isFinite(c[0])||!Number.isFinite(c[1])||Math.abs(c[0])>180||Math.abs(c[1])>90)throw Error('Invalid line coordinate: '+KEY);
   let part=[path[0].slice(0,2)];
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];let end=b[0],delta=end-a[0];
    if(delta>180)end-=360;else if(delta< -180)end+=360;
    const seam=end>180?180:end< -180?-180:null;
    if(seam!==null){
     const t=(seam-a[0])/(end-a[0]),lat=a[1]+(b[1]-a[1])*t;
     part.push([seam,lat]);if(part.length>1)result.push(part);
     part=[[-seam,lat],b.slice(0,2)];
    }else if(Math.abs(delta)>180&&end===a[0]){
     part.push([a[0],b[1]]);if(part.length>1)result.push(part);part=[b.slice(0,2)];
    }else if(Math.abs(delta)>180&&Math.abs(end)===180){
     part.push([end,b[1]]);if(part.length>1)result.push(part);part=[b.slice(0,2)];
    }else part.push(b.slice(0,2));
   }
   if(part.length>1)result.push(part);
  }
  return result;
 }
 function prepare(d){
  if(d?.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<(config.minFeatures||1))throw Error('Incomplete vector dataset: '+KEY);
  data=d;features=[];byId=new Map();
  d.features.forEach((source,i)=>{
   if(isPoint?source.geometry?.type!=='Point':isLine?!['LineString','MultiLineString'].includes(source.geometry?.type):!['Polygon','MultiPolygon'].includes(source.geometry?.type))return;
   const props=source.properties||{},rawId=config.featureId?config.featureId(source):props.id??source.id;if(rawId==null||rawId==='')throw Error('Missing feature ID: '+KEY);const fid=String(rawId);if(byId.has(fid))throw Error('Duplicate feature ID: '+fid);
   const f={...source,properties:{...props,id:fid,type:TYPE,name:String(config.featureName?config.featureName(source):props.name||fid)}};
   if(isPoint){
    const [lon,lat]=source.geometry.coordinates||[];
    if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90)throw Error('Invalid point coordinates: '+fid);
    const z={f,id:fid,color:featureColor(f,i),lon,lat};features.push(z);byId.set(fid,z);return;
   }
   if(isLine){const parts=lineParts(source.geometry);if(!parts.length)throw Error('Empty line: '+fid);const z={f:{...f,geometry:{type:'MultiLineString',coordinates:parts}},id:fid,color:featureColor(f,i),lines:parts};features.push(z);byId.set(fid,z);return;}
   const flat=new Path2D(),geo=new Path2D(),geoEdge=rasterGlobe?new Path2D():null,parts=[];let min=180,max=-180,top=180,bottom=-180,best=null;
   for(const poly of polygons(f)){
    const p=new Path2D(),q=new Path2D(),edge=new Path2D();let left=180,right=-180,north=-90,south=90;
    for(const ring of poly){
     if(ring.length<3)continue;
     ring.forEach(([lon,lat],j)=>{const y=-merc(lat);p[j?'lineTo':'moveTo'](lon,y);q[j?'lineTo':'moveTo'](lon,-lat);if(j&&Math.abs(lon-ring[j-1][0])<180&&!(Math.abs(lon)===180&&Math.abs(ring[j-1][0])===180)){edge.lineTo(lon,y);geoEdge?.lineTo(lon,-lat);}else{edge.moveTo(lon,y);geoEdge?.moveTo(lon,-lat);}left=Math.min(left,lon);right=Math.max(right,lon);north=Math.max(north,lat);south=Math.min(south,lat);});p.closePath();q.closePath();
    }
    flat.addPath(p);geo.addPath(q);const part={p,q,edge,left,right,top:-merc(north),bottom:-merc(south)};parts.push(part);min=Math.min(min,left);max=Math.max(max,right);top=Math.min(top,part.top);bottom=Math.max(bottom,part.bottom);
    const score=(right-left)*(north-south);if(!best||score>best.score)best={score,lon:(left+right)/2,lat:(north+south)/2};
   }
   const z={f,id:f.properties.id,color:featureColor(f,i),flat,geo,geoEdge,parts,min,max,top,bottom,best};features.push(z);byId.set(z.id,z);
  });
  if(features.length<(config.minFeatures||1))throw Error('Insufficient supported features: '+KEY);
  if(!isPoint&&!isLine)for(const z of features){const a=z.best;if(!a)continue;if(pick(a.lon,a.lat)===z)continue;let anchor=null;for(const p of z.parts){const ys=[.5,.3,.7,.15,.85],xs=[.5,.3,.7,.15,.85];for(const y of ys){for(const x of xs){const lon=p.left+(p.right-p.left)*x,lat=Math.atan(Math.sinh(-(p.top+(p.bottom-p.top)*y)*D))/D;if(pick(lon,lat)===z){anchor={lon,lat,score:a.score};break;}}if(anchor)break;}if(anchor)break;}z.best=anchor;}
  frame='';
 }
 function ensure(){
  if(data||load||Date.now()<retry)return;
  load=(async()=>{if(DATA&&typeof DATA==='object')return DATA;for(const url of [DATA,FALLBACK].filter(Boolean))try{const r=await fetch(url,config.validateData?{cache:'no-store'}:undefined);if(r.ok){const d=await r.json();if(d.features?.length>=(config.minFeatures||1)&&(!config.validateData||config.validateData(d))){if(config.metadata){let loaded=false;for(const metaUrl of [config.metadata,config.metadataFallback].filter(Boolean)){try{const mr=await fetch(metaUrl,{cache:'no-store'});if(!mr.ok)continue;const md=await mr.json();if(!md.features||typeof md.features!=='object')continue;for(const f of d.features){const extra=md.features[String(f.properties.id)];if(extra)Object.assign(f.properties,extra);}loaded=true;break;}catch(e){console.warn('Optional layer metadata unavailable',e);}}if(!loaded)console.warn('Layer metadata unavailable:',KEY);}return d;}}}catch(e){}throw Error('Vector data unavailable: '+KEY);})().then(prepare).catch(e=>{data=null;features=[];byId.clear();error=String(e);retry=Date.now()+15000;console.warn(config.name,e);}).finally(()=>load=null);
 }
 function write(id){window.rmEarthWriteThematicSelection(PARAM,id,active());}
 function hidePanel(){
  if(!panel)return;if(owner?._popup===panel){owner._popupGlobeAnchor=null;owner._camera?.clearViewOffset?.();}
  window.rmRemoveDetailPopup(owner,panel);panel=null;panelId='';
  window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();
 }
 function close(){write('');hidePanel();frame='';if(owner){owner.__rmGlobeTilesDirty=true;owner._dirty=true;}}
 function showPanel(){
  const id=selected(),z=byId.get(id);if(!owner||!id){hidePanel();return;}if(!z){close();return;}
  if(panel&&(!panel.isConnected||owner._popup!==panel)){close();return;}
  if(panel&&panelId===z.id)return;
  hidePanel();window.rmEarthSatellites?.close();if(owner._popup)owner._closePopup?.();
  const p=z.f.properties,area=Number(p.area);
  const areaText=area<1?area.toLocaleString(cs()?'cs-CZ':'en-US',{maximumSignificantDigits:3}):Math.round(area).toLocaleString(cs()?'cs-CZ':'en-US');
  let facts=(!isPoint&&!isLine&&Number.isFinite(area)?'<div class="pop-row"><span>'+tr('Mapped area (approx.)','Rozloha polygonu (přibl.)')+': '+areaText+' km²</span></div>':'')+(/^https?:\/\//i.test(String(p.urlwiki||p.wiki||''))?'<div class="pop-wiki-links"><a href="'+esc(p.urlwiki||p.wiki)+'" target="_blank" rel="noopener noreferrer">Wikipedia</a></div>':'');
  for(const field of config.fields||[]){const raw=p[field.key],value=raw!=null&&String(raw).trim()?raw:field.showEmpty?'—':null;if(value!=null)facts+='<div class="pop-row"><span>'+esc(cs()?field.nameCs||field.name:field.name)+': '+esc(value)+'</span></div>';}
  const extra=config.popup?.(z.f)||{};
  const card=window.rmCreateDetailPopup(owner,window.rmUniversalPopupHtml({name:p.name,desc:p.desc||'',__rm_facts_html:facts,...extra,type:TYPE,id:z.id,__rm_nav:NAV}),close,config.popupClass);panel=card.root;owner._popupGlobeAnchor=null;panelId=z.id;
  owner._positionPopup?.(panel,owner._container.clientWidth/2,owner._container.clientHeight/2);window.rmUiOnPopupOpen?.(panel,null,owner);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();window.rmSetSpaceFeatureTitle?.('earth',p.name);
 }
 function fitFeature(){return byId.get(selected())?.f||null;}
 function navigate(dir){const z=byId.get(selected());if(!z||!features.length)return;const sorted=features.slice().sort((a,b)=>a.f.properties.name.localeCompare(b.f.properties.name));const i=sorted.indexOf(z),next=sorted[window.rmObjectNavigation.index(i,sorted.length,dir)];write(next.id);frame='';showPanel();window.rmMapViewStateIsolation?.cancelPendingProjection('earth');if(isPoint)window.rmFitEarthRegisteredPoint?.(owner,next.f,config.pointZoom);else window.rmFitEarthArrowPolygon?.(owner,next.f);}
 function point(e){return window.rmEarthThematicPoint(owner,e);}
 function pick(lon,lat){for(let i=features.length-1;i>=0;i--){const z=features[i];for(const p of z.parts)if(lon>=p.left&&lon<=p.right&&hit.isPointInPath(p.q,lon,-lat,'evenodd'))return z;}return null;}
 function projectPoint(g,z,w,h){if(g._flatCenter){const p=g._ppu();return {x:w/2+(z.lon-g._flatCenter.x)*p,y:h/2+(-merc(z.lat)-g._flatCenter.z)*p};}return window.rmEarthThematicProject(g,z.lon,z.lat,w,h);}
 function pickPoint(g,e){const rect=g._container.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,w=g._container.clientWidth,h=g._container.clientHeight;let best=null,distance=(radius+5)**2;for(const z of features){const q=projectPoint(g,z,w,h);if(!q)continue;const d=(q.x-x)**2+(q.y-y)**2;if(d<=distance){best=z;distance=d;}}return best;}
 function pickEvent(g,e){if(isPoint)return pickPoint(g,e);if(isLine)return pickLine(g,e);const ll=point(e);return ll&&pick(ll.lng,ll.lat);}
 function mapClick(g,e){if(!active()||g!==scene())return false;if(data){attach(g);const z=pickEvent(g,e);if(z){if(panel&&(!panel.isConnected||g._popup!==panel))hidePanel();write(z.id);frame='';showPanel();}else close();}return true;}
 function dispose(){const api=window.rmEarthGlobeVectorTools;if(rasterGlobe&&mesh)for(const m of mesh.children)m.material.map?.dispose();api?.release(mesh);api?.release(selection);mesh=selection=null;meshSelected='';countryMesh=null;countryMeshFeatures=null;flatCountryFeatures=null;flatCountryPath=null;if(owner)owner.__rmGlobeTilesDirty=true;}
 function detach(){lineCache=null;hidePanel();dispose();if(owner){owner._container?.classList.remove('rm-marine-country-labels');owner.__rmLabelFrameState=null;owner.__rmGlobeTilesDirty=true;owner._dirty=true;}canvas?.remove();labelLayer?.remove();labelNodes.clear();labelLayer=null;canvas=ctx=owner=null;frame='';}
 function attach(g){if(owner===g&&canvas?.parentNode===g._container)return;detach();owner=g;g._container.classList.add('rm-marine-country-labels');g.__rmLabelFrameState=null;g.__rmGlobeTilesDirty=true;g._dirty=true;canvas=document.createElement('canvas');canvas.className='rm-earth-marine-canvas';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';g._container.appendChild(canvas);ctx=canvas.getContext('2d');labelLayer=document.createElement('div');labelLayer.className='rm-countries-globe-label-layer rm-marine-label-layer';labelLayer.setAttribute('aria-hidden','true');g._container.appendChild(labelLayer);}
 // Large polygon datasets share the exact same GeoJSON, picking and popup
 // logic. Rasterize the static fills once instead of triangulating millions
 // of vertices on the globe; keep the active outline as a screen-space vector.
 function globeTexture(west,east,south,north,width,height,mode='both'){
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const x=c.getContext('2d'),sx=width/(east-west),sy=height/(north-south);
  x.setTransform(sx,0,0,sy,-west*sx,north*sy);
  if(LAND&&mode!=='edges'){x.fillStyle=LAND;x.fillRect(west,-north,east-west,north-south);}
  x.strokeStyle=outline;x.lineWidth=(config.outlineWidth||.8)/Math.min(sx,sy);x.lineJoin='round';
  for(const z of features){if(!z.geo||!z.geoEdge)continue;if(mode!=='edges'){x.fillStyle=z.color;x.fill(z.geo,'evenodd');}if(mode!=='fill')x.stroke(z.geoEdge);}
  const texture=new THREE.CanvasTexture(c);texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.colorSpace=THREE.SRGBColorSpace||texture.colorSpace;
  return texture;
 }
 function textureSphere(west,east,south,north,width,height,order,mode='both'){
  const texture=globeTexture(west,east,south,north,width,height,mode);
  const geo=new THREE.SphereGeometry(1,128,96,(west+180)*D,(east-west)*D,(90-north)*D,(north-south)*D);
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.01,depthTest:false,depthWrite:false,side:THREE.FrontSide});
  const obj=new THREE.Mesh(geo,mat);obj.renderOrder=order;obj.frustumCulled=false;obj.raycast=function(){};return obj;
 }
 function drawGlobe(g,w,h,r){
  const api=window.rmEarthGlobeVectorTools;if(!api||!window.THREE)return;
  if(!mesh||mesh.parent!==g._group){
   dispose();mesh=new THREE.Group();mesh.name='rmMarineVector';
   // Combine triangles into one vertex-colored mesh, keeping source
   // order (large ocean regions first, smaller seas/straits last).
   if(rasterGlobe){
    if(config.fillOpacityControl){
     const fill=textureSphere(-180,180,-90,90,4096,2048,3.55,'fill');
     fill.name='rmThematicFill';fill.material.opacity=fillOpacity;fill.visible=fillOpacity>0;mesh.add(fill);
     const edges=textureSphere(-180,180,-90,90,4096,2048,3.56,'edges');edges.name='rmThematicEdges';mesh.add(edges);
    }else mesh.add(textureSphere(-180,180,-90,90,4096,2048,3.55));
   }else{
   const chunks=[];let total=0,template=null;
   for(const z of features){
    const fill=api.polygonMask([z.f],1,3.55,z.color,true),pos=fill.geometry.attributes.position.array;
    chunks.push({pos,color:[1,3,5].map(i=>parseInt(z.color.slice(i,i+2),16)/255)});total+=pos.length;
    if(!template)template=fill.material;else fill.material.dispose();
    fill.geometry.dispose();
   }
   const positions=new Float32Array(total),colors=new Float32Array(total);let offset=0;
   for(const c of chunks){positions.set(c.pos,offset);for(let i=0;i<c.pos.length;i+=3)colors.set(c.color,offset+i);offset+=c.pos.length;}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(positions,3));geo.setAttribute('marineColor',new THREE.BufferAttribute(colors,3));
   template.vertexShader='attribute vec3 marineColor;varying vec3 vColor;'+template.vertexShader.replace('void main(){','void main(){vColor=marineColor;');
   template.fragmentShader='varying vec3 vColor;'+template.fragmentShader.replace('vec4(fillColor,1.)','vec4(vColor,1.)');
   template.stencilWrite=false;template.needsUpdate=true;
   if(LAND){const land=new THREE.Mesh(new THREE.SphereGeometry(1,96,64),new THREE.MeshBasicMaterial({color:LAND,transparent:true,opacity:1,depthTest:false,depthWrite:false,side:THREE.FrontSide}));land.renderOrder=3.54;land.frustumCulled=false;land.raycast=function(){};mesh.add(land);}
   const fill=new THREE.Mesh(geo,template);fill.renderOrder=3.55;fill.frustumCulled=false;fill.raycast=function(){};mesh.add(fill);
   const outlines=api.countryOutlines(features.map(z=>z.f));outlines.renderOrder=3.56;outlines.material.uniforms.centerColor.value.set(outline);mesh.add(outlines);
   }
   g._group.add(mesh);g.__rmGlobeTilesDirty=true;
  }
  if(config.fillOpacityControl){const fill=mesh.getObjectByName('rmThematicFill');if(fill&&fill.material.opacity!==fillOpacity){fill.material.opacity=fillOpacity;fill.visible=fillOpacity>0;g.__rmGlobeTilesDirty=true;}}
  if(countryOption){
   const source=countryFeatures(g),wanted=countryBorders()&&!!source?.length;
   if(countryMesh&&(!wanted||countryMeshFeatures!==source)){
    mesh.remove(countryMesh);countryMesh.geometry.dispose();countryMesh.material.dispose();countryMesh=null;countryMeshFeatures=null;g.__rmGlobeTilesDirty=true;
   }
   if(wanted&&!countryMesh&&api.countryOutlines){
    countryMesh=api.countryOutlines(source);countryMesh.name='rmThematicCountryOutlines';countryMesh.renderOrder=5.1;
    countryMesh.material.uniforms.centerColor?.value.set('#303934');
    countryMesh.raycast=function(){};
    mesh.add(countryMesh);countryMeshFeatures=source;mesh.__w=0;g.__rmGlobeTilesDirty=true;
   }
  }
  const id=selected();if(id!==meshSelected){api.release(selection);selection=null;meshSelected=id;const z=byId.get(id);if(z){selection=new THREE.Group();selection.name='rmMarineSelection';const line=api.countryOutlines([z.f]);line.material.uniforms.radius.value=2.5;line.material.uniforms.centerColor.value.set('#ffff00');line.renderOrder=5.2;selection.add(line);g._group.add(selection);}g.__rmGlobeTilesDirty=true;}
  for(const group of [mesh,selection])if(group&&(group.__w!==w||group.__h!==h)){group.__w=w;group.__h=h;for(const m of group.children)m.material.uniforms?.viewport?.value.set(w,h);g.__rmGlobeTilesDirty=true;}
 }
 function label(z,x,y,w,h,occupied){
  if(config.labelFilter&&!config.labelFilter(z.f)&&z.id!==selected())return;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>w||y<0||y>h)return;
  let item=labelNodes.get(z.id);if(!item){const el=window.rmCreateMapTooltip(labelLayer,z.f.properties.name,'rm-countries-globe-label');item={el,w:el.offsetWidth,h:el.offsetHeight};labelNodes.set(z.id,item);}
  const ew=item.w||28,eh=item.h||16,rect={l:x-ew/2-4,r:x+ew/2+4,t:y-eh/2-2,b:y+eh/2+2};
  if(occupied.some(o=>rect.l<o.r&&rect.r>o.l&&rect.t<o.b&&rect.b>o.t))return;
  occupied.push(rect);item.visible=true;item.el.style.left=Math.round(x)+'px';item.el.style.top=Math.round(y)+'px';
 }
 // Rendering and picking share the identical screen-space line segments.
 function interpolate(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}
 function projectLine(g,z,w,h){
  const out=[],project=c=>projectPoint(g,{lon:c[0],lat:c[1]},w,h);
  function add(a,b,pa,pb){
   if(!pa&&!pb)return;
   if(!pa||!pb){
    let lo=0,hi=1,visible=pa||pb;
    for(let i=0;i<12;i++){const t=(lo+hi)/2,q=project(interpolate(a,b,t));if(!!q===!!pa)lo=t;else hi=t;if(q)visible=q;}
    if(!pa)pa=visible;else pb=visible;
   }
   if(pa&&pb)out.push([pa,pb]);
  }
  for(const part of z.lines)for(let i=1;i<part.length;i++){
   const a=part[i-1],b=part[i],n=g._flatCenter?1:Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))/2));
   let prev=a,pa=project(a);
   for(let j=1;j<=n;j++){const cur=interpolate(a,b,j/n),pb=project(cur);add(prev,cur,pa,pb);prev=cur;pa=pb;}
  }
  return out;
 }
 let lineCache=null;
 function projectedLines(g,w,h){
  const key=(g._flatCenter?[w,h,g._flatCenter.x,g._flatCenter.z,g._ppu()]:[w,h,...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements]).join('|');
  if(lineCache?.owner===g&&lineCache.key===key)return lineCache.items;
  const items=features.map(z=>({z,segments:projectLine(g,z,w,h)}));
  lineCache={owner:g,key,items};return items;
 }
 function segmentDistance(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy,t=d?clamp(((x-a.x)*dx+(y-a.y)*dy)/d,0,1):0;return (x-a.x-t*dx)**2+(y-a.y-t*dy)**2;}
 function pickLine(g,e){
  const r=g._container.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  let best=null,dist=(lineWidth/2+6)**2;
  for(const {z,segments} of projectedLines(g,g._container.clientWidth,g._container.clientHeight))for(const [a,b] of segments){const d=segmentDistance(x,y,a,b);if(d<=dist){dist=d;best=z;}}
  return best;
 }
 function drawLines(g,w,h,r){
  const items=projectedLines(g,w,h),id=selected(),occupied=[];
  ctx.setTransform(r,0,0,r,0,0);ctx.lineCap='round';ctx.lineJoin='round';
  for(const {z,segments} of items.slice().sort((a,b)=>Number(a.z.id===id)-Number(b.z.id===id))){
   ctx.beginPath();for(const [a,b] of segments){ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);}
   ctx.strokeStyle=z.id===id?'#ffff00':z.color;ctx.lineWidth=z.id===id?lineWidth+3:lineWidth;ctx.stroke();
  }
  if(config.labels!==false)for(const {z,segments} of items.slice().sort((a,b)=>Number(b.z.id===id)-Number(a.z.id===id))){
   let best=null,score=0;for(const [a,b] of segments){const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=(a.x-b.x)**2+(a.y-b.y)**2;if(x>=0&&x<=w&&y>=0&&y<=h&&d>score){best={x,y};score=d;}}
   if(best){label(z,best.x,best.y-10,w,h,occupied);const item=labelNodes.get(z.id);if(item)window.rmSyncEarthLabelActive?.(item.el,z.id===id,'globe');}
  }
 }
 function drawPoints(g,w,h,r){
  const occupied=[],visible=[],id=selected();ctx.setTransform(r,0,0,r,0,0);
  for(const z of features){const q=projectPoint(g,z,w,h);if(!q||q.x<0||q.x>w||q.y<0||q.y>h)continue;visible.push({z,q});}
  visible.sort((a,b)=>Number(a.z.id===id)-Number(b.z.id===id));
  for(const {z,q} of visible){const chosen=z.id===id;ctx.beginPath();ctx.arc(q.x,q.y,radius,0,2*Math.PI);ctx.fillStyle=z.color;ctx.fill();ctx.strokeStyle=chosen?'#ffff00':'#26343c';ctx.lineWidth=chosen?3:1;ctx.stroke();}
  if(config.labels!==false){for(const {z,q} of visible.slice().reverse()){label(z,q.x,q.y-radius-10,w,h,occupied);const item=labelNodes.get(z.id);if(item)window.rmSyncEarthLabelActive?.(item.el,z.id===id,'globe');}}
 }
 function draw(g,w,h,r){
  for(const item of labelNodes.values())item.visible=false;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  if(isPoint||isLine){if(isLine)drawLines(g,w,h,r);else drawPoints(g,w,h,r);for(const item of labelNodes.values())item.el.style.display=item.visible?'':'none';return;}
  if(g._flatCenter){
   const p=g._ppu(),cx=g._flatCenter.x,cy=g._flatCenter.z,west=cx-w/(2*p),east=cx+w/(2*p),top=cy-h/(2*p),bottom=cy+h/(2*p);
   ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-cx*p)*r,(h/2-cy*p)*r);ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();if(LAND){ctx.fillStyle=LAND;ctx.fillRect(-180,-180,360,360);}
   const visible=features.filter(z=>z.min<=east&&z.max>=west&&z.top<=bottom&&z.bottom>=top);
   for(const z of visible){ctx.fillStyle=z.color;if(fillOpacity>0){ctx.globalAlpha=fillOpacity;ctx.fill(z.flat,'evenodd');ctx.globalAlpha=1;}ctx.strokeStyle=outline;ctx.lineWidth=(config.outlineWidth||(countryBorders()?.65:.85))/p;for(const part of z.parts)ctx.stroke(part.edge);}
   if(countryBorders())drawFlatCountryBorders(p);
   const z=byId.get(selected());if(z){ctx.strokeStyle='#ffff00';ctx.lineWidth=5/p;ctx.lineJoin='round';for(const part of z.parts)ctx.stroke(part.edge);}
   ctx.restore();const occupied=[];
   for(const z of visible){const a=z.best;if(!a||a.score*p*p<3000)continue;label(z,w/2+(a.lon-cx)*p,h/2+(-merc(a.lat)-cy)*p,w,h,occupied);}
  }else{
   const occupied=[];
   for(const z of features){const a=z.best;if(!a)continue;const q=window.rmEarthThematicProject(g,a.lon,a.lat,w,h);if(q&&a.score>20){label(z,q.x,q.y,w,h,occupied);}}
  }
  for(const item of labelNodes.values())item.el.style.display=item.visible?'':'none';
 }
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;detach();if(credit){window.map?.attributionControl?.removeAttribution(CREDIT);credit=false;}}
 function tick(){
  raf=0;if(!active()||document.hidden){stop();return;}raf=requestAnimationFrame(tick);ensure();const g=scene();if(!g||!data){if(owner)detach();return;}attach(g);if(!credit){window.map?.attributionControl?.addAttribution(CREDIT);credit=true;}
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,2);if(!w||!h)return;if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);frame='';}
  if(!isPoint&&!isLine&&!g._flatCenter)drawGlobe(g,w,h,r);showPanel();
  const source=countryBorders()&&g._flatCenter?countryFeatures(g):null;
  if(source!==flatCountryFeatures){flatCountryFeatures=source;flatCountryPath=buildFlatCountryPath(source);frame='';}
  const key=g._flatCenter?[w,h,r,selected(),countryBorders(),fillOpacity,g._flatCenter.x,g._flatCenter.z,g._ppu()]:[w,h,r,selected(),countryBorders(),...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements];
  const next=key.join('|');if(next===frame)return;frame=next;draw(g,w,h,r);
 }
 function sync(){syncControls();if(active()&&!document.hidden){ensure();if(!raf)raf=requestAnimationFrame(tick);}else{if(owner||raf)stop();if(earth()&&!active()&&selected())write('');}}
 const api={active,legend,syncControls,getFillOpacity,setFillOpacity,mapClick,hit:(g,e)=>{if(!data||g!==owner)return false;return !!pickEvent(g,e);},close,navigate,fitFeature,stats:()=>({ready:!!data,features:features.length,projection:owner?(owner._flatCenter?'2d':'3d'):null,selected:selected(),vector:!!mesh&&!rasterGlobe,globeTexture:!!mesh&&rasterGlobe,fillOpacity,countryOutlines:countryBorders()&&(owner?._flatCenter?!!flatCountryPath:!!countryMesh),error}),pick:(lat,lon)=>isPoint?(features.find(z=>z.lat===lat&&z.lon===lon)?.id||null):isLine?null:(pick(lon,lat)?.id||null),sync};
 const style=document.createElement('style');style.textContent='.rm-marine-country-labels>.rm-countries-globe-label-layer:not(.rm-marine-label-layer),.rm-marine-country-labels .rm-timezones-country-label,.rm-marine-country-labels .rm-eez-base-label,.rm-marine-country-labels .rm-countries-base-label{display:none!important;pointer-events:none!important}.rm-marine-label-layer{z-index:4;pointer-events:none}';document.head.appendChild(style);
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);['rmroute','popstate','rm-earth-globe-options','pageshow','focus'].forEach(t=>window.addEventListener(t,sync));document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))close();});sync();return api;
 }
 window.RMLayers.registerRenderer('polygon',createVectorRenderer);
 window.RMLayers.registerRenderer('point',createVectorRenderer);
 window.RMLayers.registerRenderer('line',createVectorRenderer);
 window.rmEarthMarine=window.rmRegisterLayer({id:'63',key:'marine',selectionParam:'sea',geometry:'polygon',name:'Oceans & Seas',nameCs:'Oceány a moře',data:'/data/oceans-seas.geojson',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/oceans-seas.geojson',credit:'Marine areas: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)',minFeatures:250,background:'#f6f1e7',palette:['#9a8fc5','#89c664','#deb887','#c76854','#f4cb69','#f9b394'],colorGroups:["1159115079 1159115057 1159115233 1159115321 1159115861 1159115579 1159115305 1159115441 1159116205 1159115987 1159115635 1159115359 1159116253 1159116101 1159116037 1159116059 1159116181 1159117579 1159117561 1159120147 1159119037 1159119885 1159117355 1159116517 1159116999 1159118303 1159119795 1159117489 1159116927 1159117819 1159118365 1159116553 1159117697 1159119103 1159117463 1159117633 1159117955 1159120091 1159118213 1159120375 1159120729 1159120519 1159119625 1159120573 1159119367 1159118877 1159120055 1159119417 1159117391","1159115149 1159115219 1159120667 1159115615 1159115541 1159115771 1159116231 1159115503 1159115655 1159118111 1159116835 1159116607 1159120417 1159117171 1159117021 1159117247 1159115935 1159117265 1159116409 1159118959 1159118743 1159120759 1159118133 1159119867 1159119075 1159117845 1159118439 1159117651 1159119215 1159117683 1159117989 1159120235 1159118351 1159119047 1159119813 1159120493 1159119831 1159118281 1159117409 1159119199 1159120289 1159118761 1159119669 1159119511 1159118943 1159119983 1159120555 1159115811 1159115729","1159115197 1159115343 1159115675 1159115399 1159115419 1159115791 1159117337 1159118715 1159117285 1159116123 1159116169 1159115749 1159117159 1159120167 1159117105 1159116431 1159118457 1159118085 1159119119 1159117723 1159118803 1159120183 1159118005 1159117531 1159118651 1159117475 1159119141 1159118553 1159117043 1159120201 1159118705 1159117973 1159119599 1159118247 1159117445 1159119407 1159116861 1159119247 1159118573 1159120501 1159119271 1159120451 1159119455 1159119583 1159120705 1159120015 1159119155 1159118925 1159118231","1159115123 1159115273 1159116767 1159116027 1159115879 1159116451 1159116333 1159116881 1159116897 1159116359 1159117373 1159118669 1159116625 1159117223 1159118193 1159116991 1159115921 1159118329 1159118493 1159118099 1159117077 1159117827 1159120401 1159116571 1159120217 1159116797 1159118989 1159116643 1159118029 1159119181 1159118537 1159118175 1159118817 1159120643 1159117543 1159118511 1159120315 1159119663 1159119761 1159119313 1159120609 1159119901 1159119471 1159117781 1159119707 1159120037 1159118905 1159117755 1159117067","1159115099 1159115253 1159115695 1159116143 1159115717 1159115959 1159116661 1159115521 1159115461 1159115597 1159116377 1159115831 1159116787 1159120779 1159116535 1159116907 1159118425 1159118407 1159116947 1159120109 1159118871 1159116679 1159118975 1159117901 1159117505 1159117883 1159118321 1159118629 1159120335 1159117771 1159119967 1159119943 1159119849 1159117867 1159119555 1159117597 1159120353 1159117937 1159119925 1159119745 1159120135 1159119915 1159119565 1159119635 1159120685 1159120745 1159118835 1159117301 1159116269","1159115037 1159115017 1159115379 1159117319 1159116315 1159116081 1159115483 1159115171 1159115999 1159116735 1159116715 1159116731 1159116479 1159116697 1159116501 1159116589 1159117123 1159116395 1159118475 1159119235 1159120073 1159117427 1159120253 1159117135 1159116815 1159117203 1159120441 1159117615 1159115891 1159116967 1159119095 1159118683 1159119013 1159118151 1159118589 1159118783 1159117185 1159119327 1159117919 1159117665 1159120591 1159119293 1159118261 1159117797 1159118385 1159120003 1159119727 1159119491 1159118853"]});
 window.rmEarthRiverBasins=window.rmRegisterLayer({
  id:'64',key:'river-basins',selectionParam:'basin',geometry:'polygon',countryOutlineLayerId:'66',fillOpacityControl:true,
  name:'River Basins',nameCs:'Povodí světa',
  data:'/data/river-basins-more.geojson?v=tedesco-2017-1',
  fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-basins-more.geojson?v=tedesco-2017-1',
  minFeatures:3119,validateData:d=>d.features.length===3119&&d.features.every(f=>f.properties?.name&&String(f.properties.id).startsWith('td-')),
  credit:'<a href="https://doi.org/10.6084/m9.figshare.c.3739145">Tedesco et al. (2017)</a>; based on <a href="https://www.hydrosheds.org/">HydroSHEDS / WWF</a>',
  background:false,outline:'#748e91',outlineWidth:.65,globeMode:'texture',
  color:f=>{
   const p=f.properties||{}, ocean=String(p.ocean||'').trim().toLowerCase();
   if(ocean.includes('endorheic')||String(p.drainage||'').toLowerCase()==='endorheic')return '#85818b';
   const palettes={
    'atlantic ocean':['#a0d4f7','#68afe6','#398acb'],
    'indian ocean':['#ffa5a1','#ed777d','#ce505f'],
    'pacific ocean':['#b2e49a','#79ca79','#46a764'],
    'arctic ocean':['#c8b9ef','#a591d9','#846bc0'],
    'southern ocean':['#f9dfa0','#e9c16b','#c99a45']
   };
   const present=v=>!!String(v??'').trim()&&!/^(?:none|null|unknown|—|-)$/i.test(String(v).trim());
   const depth=present(p.secondarySea)?2:present(p.sea)?1:0;
   return palettes[ocean]?.[depth]||'#e4e0dc';
  },labelFilter:f=>Number(f.properties.area)>30000,
  metadata:'/data/river-basins-drainage.json?v=20261213-drainage-colors-3',
  metadataFallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-basins-drainage.json?v=20261213-drainage-colors-3',
  fields:[{key:'country',name:'Main country',nameCs:'Hlavní stát'},{key:'drainage',name:'Drainage',nameCs:'Odtok'},{key:'ocean',name:'Ocean',nameCs:'Oceán',showEmpty:true},{key:'sea',name:'Sea',nameCs:'Moře',showEmpty:true},{key:'secondarySea',name:'Secondary sea',nameCs:'Dílčí moře',showEmpty:true}],
  legend:'note',legendNote:'Colors show ocean drainage: blue Atlantic, red Indian, green Pacific, violet Arctic, gold Southern, gray inland. Darker shades indicate seas and secondary seas.',
  legendNoteCs:'Barvy podle úmoří: modrá Atlantik, červená Indický, zelená Tichý, fialová Severní ledový, zlatá Jižní, šedá bezodtoké oblasti. Tmavší odstíny označují moře a dílčí moře.'
 });
})();

