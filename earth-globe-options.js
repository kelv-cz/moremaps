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

/* Flags · Fill and Coats of Arms · Fill. One decoded asset cache for both Earth projections.
   Both work the same; the state of the one that is not shown is kept aside. */
(function(){
 'use strict';
 var fillId='55',records=new Map(),featureCodes=new WeakMap(),source=null,flagSource=null,ready=false,loading=null,revision=0,atlas=null,atlasWidth=0,atlasSource=null,atlasRevision=-1,atlasKey='',cacheRead=null,cacheChecked='',sourceKey='',entries=new Map(),frame=0;
 function earth(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function ids(){return String(new URLSearchParams(location.search).get('v')||'').split('-').filter(Boolean);}
 var kind='flags',kept={};
 function shownKind(){var v=ids();return v.includes('5')?'flags':v.includes('6')?'coats':'';}
 function selected(){return earth()&&!!shownKind();}
 function useKind(){
  var k=shownKind();if(!k||k===kind)return;
  kept[kind]={records:records,featureCodes:featureCodes,source:source,flagSource:flagSource,ready:ready,atlas:null,atlasWidth:0,atlasKey:'',cacheChecked:'',sourceKey:sourceKey,neededFlags:neededFlags};
  var s=kept[k]||{records:new Map(),featureCodes:new WeakMap(),source:null,flagSource:null,ready:false,atlas:null,atlasWidth:0,atlasKey:'',cacheChecked:'',sourceKey:'',neededFlags:new Set()};
  records=s.records;featureCodes=s.featureCodes;source=s.source;flagSource=s.flagSource;ready=s.ready;atlas=s.atlas;atlasWidth=s.atlasWidth;atlasKey=s.atlasKey;cacheChecked=s.cacheChecked;sourceKey=s.sourceKey;neededFlags=s.neededFlags;
  // Unfinished downloads go on in their own map; ask again for the rest.
  loading=null;cacheRead=null;kind=k;invalidate();
 }
 function active(){if(!selected()||!ids().includes(fillId))return false;useKind();return true;}
 function on(mode){return active()&&mode===kind;}
 // The pictures of one kind: its features, file name and addresses, best first.
 function pictures(){return (kind==='coats'?window.json_coats:window.json_flags)?.features;}
 function own(p){return kind==='coats'?p.s_coats||p.coat:p.s_flags||p.flag;}
 function addresses(k,c){return (k==='coats'?['/data/coats-fill/'+c+'.webp','/markers/coats/'+c+'.png']:['/markers/flags/'+c+'.svg','/markers/flags/'+c+'.png']).map(u=>u+'?flagv='+flagAssetVersion);}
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
 async function loadImage(c,k){
  var urls=addresses(k,c);
  var cache=await openFlagCache();
  if(cache)for(var url of urls){
   try{var cached=await cache.match(url);
    if(cached){var fromCache=await decodeFlag(url,await cached.blob());if(fromCache){assetHits++;return fromCache;}await cache.delete(url);}
   }catch(e){}
  }
  for(var url of urls){
   var response=null,controller=new AbortController(),timer=setTimeout(()=>controller.abort(),7000);
   try{response=await fetch(url,{cache:'force-cache',signal:controller.signal});if(response.ok){
    var blob=await response.blob(),img=await decodeFlag(url,blob);
    if(img){assetMisses++;if(cache)cache.put(url,new Response(blob,{headers:{'Content-Type':blob.type||(url.includes('.svg')?'image/svg+xml':'image/png')}})).catch(()=>{});return img;}
   }}catch(e){}finally{clearTimeout(timer);}
   // Browsers without Cache Storage, or a temporarily blocked fetch, can
   // still use the ordinary image loader. Never cache missing/error images.
   if(!response){var fallback=await decodeFlag(url,null);if(fallback){assetMisses++;return fallback;}}
  }
  return null;
 }
 function ensure(){
  var fs=window.json_countries?.features,flags=pictures();
  if(!fs?.length||!flags?.length)return;
  if(fs===source&&flags===flagSource){if(!ready&&!loading)loadFlags(fs,flags);return;}
  source=fs;flagSource=flags;ready=false;atlas=null;atlasKey='';cacheChecked='';featureCodes=new WeakMap();
  var lookup=new Map(),known=new Set();
  flags.forEach(f=>{var p=f.properties||{},c=code(own(p)||p.code2);if(c){known.add(c);keys(p).forEach(k=>{if(!lookup.has(k))lookup.set(k,c);});}});
  var needed=new Set();
  fs.forEach(f=>{var p=f.properties||{},direct=code(own(p)),c=direct&&known.has(direct)?direct:keys(p).map(k=>lookup.get(k)).find(Boolean)||direct||code(p.code2||p.iso2||p.iso_a2);if(c){featureCodes.set(f,c);needed.add(c);}});
  var hash=2166136261;function mix(v){hash=Math.imul(hash^v,16777619)>>>0;}fs.forEach(f=>{var c=featureCodes.get(f)||'';for(var j=0;j<c.length;j++)mix(c.charCodeAt(j));var g=f.geometry;if(!g)return;var polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];polys.forEach(poly=>poly.forEach(ring=>{mix(ring.length);ring.forEach(p=>{mix(Math.round(p[0]*1e5));mix(Math.round(p[1]*1e5));});}));});sourceKey=(kind==='coats'?'coat-fill-v2-':'flag-proportions-v4-')+flagAssetVersion+'-'+hash.toString(16);
  neededFlags=needed;loading=null;loadFlags(fs,flags);
 }
 // Some 250 large pictures. Fetch them when Fill is on, or when the pointer
 // or focus reaches its button, not for everyone who opens the flags.
 var intent=false,neededFlags=new Set();
 function want(){if(!intent){intent=true;schedule();}}
 function loadFlags(fs,flags){
  if(!active()&&!intent)return;
  var queue=Array.from(neededFlags).filter(c=>!records.get(c)),cursor=0,current=fs,currentFlags=flags,into=records,k=kind;
  async function worker(){while(cursor<queue.length){var c=queue[cursor++];into.set(c,await loadImage(c,k));}}
  loading=Promise.all(Array.from({length:Math.min(28,Math.max(1,queue.length))},worker)).then(function(){if(source!==current||flagSource!==currentFlags)return;loading=null;ready=true;invalidate();});
 }
 function image(feature){return records.get(featureCodes.get(feature))||null;}
 function flagFeature(feature){if(!feature)return null;var p=feature.properties||{},c=featureCodes.get(feature)||code(own(p)||p.code2),k=keys(p),fs=pictures()||[];return fs.find(f=>{var q=f.properties||{};return keys(q).some(x=>k.includes(x));})||fs.find(f=>{var q=f.properties||{};return c&&code(own(q)||q.code2)===c;})||null;}
 // Cover the polygon using one uniform scale, never independently stretch
 // width and height. For the globe atlas, longitude texels represent fewer
 // physical metres at high latitudes; compensate in the local tangent plane.
 function countryFeature(props){var fs=window.json_countries?.features||[],p=props||{},k=keys(p),c=code(own(p)||p.code2);return fs.find(f=>keys(f.properties||{}).some(x=>k.includes(x)))||fs.find(f=>c&&featureCodes.get(f)===c)||null;}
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
  var small=size<=384,cache=small?rasterSmall:rasterLarge,key=img,old=cache.get(key);
  if(old&&old.size>=size){if(!small){cache.delete(key);cache.set(key,old);}return old.canvas;}
  var c=document.createElement('canvas'),scale=size/Math.max(img.naturalWidth,img.naturalHeight);
  c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));
  // Hundreds of small canvases in graphics memory can bring a weak card down.
  var x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.drawImage(img,0,0,c.width,c.height);paintStats.rasterizations++;cache.set(key,{size:size,canvas:c});
  if(!small)while(cache.size>12)cache.delete(cache.keys().next().value);
  return c;
 }
 // Coats of arms have no background of their own. They stand whole in the
 // country, somewhat larger than its frame allows, on a pale tone of their colours.
 var tones=new WeakMap();
 function tone(img){
  var old=tones.get(img);if(old)return old;
  var c=document.createElement('canvas');c.width=c.height=24;var x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,24,24);
  var d=x.getImageData(0,0,24,24).data,r=0,g=0,b=0,n=0;
  for(var i=0;i<d.length;i+=4){var a=d[i+3]/255;r+=d[i]*a;g+=d[i+1]*a;b+=d[i+2]*a;n+=a;}
  n=n||1;var share=kind==='coats'?.38:1,mix=v=>Math.round(v/n*share+250*(1-share)),value='rgb('+mix(r)+','+mix(g)+','+mix(b)+')';tones.set(img,value);return value;
 }
 function coatRect(x0,y0,x1,y1,iw,ih,longitudeScale){
  var w=x1-x0,h=y1-y0,c=longitudeScale||1,a=w*c/iw,b=h/ih,scale=Math.min(a,b)*Math.min(1.25,Math.sqrt(Math.max(a,b)/Math.min(a,b))),dw=iw*scale/c,dh=ih*scale;
  return {x:x0+(w-dw)/2,y:y0+(h-dh)/2,w:dw,h:dh};
 }
 function fillPath(ctx,feature,path,x0,y0,x1,y1,longitudeScale){
  var img=image(feature),w=x1-x0,h=y1-y0;if(!(w>0&&h>0))return false;
  var tr=ctx.getTransform(),tiny=Math.max(Math.abs(tr.a)*w,Math.abs(tr.d)*h)<5;
  ctx.globalAlpha=1;
  // Islets of a few pixels get one colour. They are most of the polygons.
  if(!img||tiny||kind==='coats'){ctx.fillStyle=img?tone(img):'#b9b8ad';ctx.fill(path,'evenodd');}
  if(!img||tiny)return !!img;
  var r=(kind==='coats'?coatRect:coverRect)(x0,y0,x1,y1,img.naturalWidth,img.naturalHeight,longitudeScale);if(!r)return false;
  var px=Math.max(Math.abs(tr.a)*r.w,Math.abs(tr.d)*r.h),size=px<=160?192:px<=384?384:kind==='coats'?512:px<=1024?1024:2048;
  // Filling with a pattern costs much less than clipping to the country.
  var bmp=bitmap(img,size),pattern=ctx.createPattern(bmp,'no-repeat');
  pattern.setTransform(new DOMMatrix([r.w/bmp.width,0,0,r.h/bmp.height,r.x,r.y]));
  ctx.fillStyle=pattern;ctx.fill(path,'evenodd');paintStats.draws++;
  return true;
 }
 function makeAtlas(width){
  var c=document.createElement('canvas');c.width=width;c.height=width/2;var ctx=c.getContext('2d',{alpha:true,willReadFrequently:true}),h=c.height;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  source.forEach(function(f){
   var g=f.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))return;
   var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
   polys.forEach(function(poly){
    if(!poly.length||!poly[0].length)return;
    var path=new Path2D(),min=Infinity,max=-Infinity,top=Infinity,bottom=-Infinity,anchor=poly[0][0][0];
    poly.forEach(ring=>{var prev=anchor,lastLat=ring[0][1];ring.forEach((v,i)=>{var lon=Number(v[0]),lat=Number(v[1]),pole=Math.abs(lon-prev)>359&&Math.abs(lat)>85&&Math.abs(lastLat)>85;if(!pole){while(lon-prev>180)lon-=360;while(lon-prev< -180)lon+=360;}prev=lon;lastLat=lat;var x=(lon+180)*width/360,y=(90-lat)*h/180;if(i)path.lineTo(x,y);else path.moveTo(x,y);min=Math.min(min,x);max=Math.max(max,x);top=Math.min(top,y);bottom=Math.max(bottom,y);});path.closePath();});
    for(var dx of [-width,0,width]){if(max+dx<0||min+dx>width)continue;ctx.save();ctx.translate(dx,0);var latitude=90-((top+bottom)/2)*180/h,longitudeScale=Math.max(.12,Math.cos(latitude*Math.PI/180));fillPath(ctx,f,path,min,top,max,bottom,longitudeScale);ctx.restore();}
   });
  });
  return c;
 }
 function viewReady(){return ready||!!(atlas&&window.rmEarthGlobeOptions?.isGlobe());}
 function db(){return new Promise(resolve=>{try{var r=indexedDB.open('moremaps-flag-atlas',1);r.onupgradeneeded=()=>r.result.createObjectStore('atlas');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch(e){resolve(null);}});}
 async function readAtlas(key,width){var d=await db();if(!d)return null;var blob=await new Promise(resolve=>{try{var r=d.transaction('atlas','readonly').objectStore('atlas').get(key);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>resolve(null);}catch(e){resolve(null);}});d.close();if(!(blob instanceof Blob))return null;return await new Promise(resolve=>{var img=new Image(),url=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(url);resolve(img.naturalWidth===width&&img.naturalHeight===width/2?img:null);};img.onerror=()=>{URL.revokeObjectURL(url);resolve(null);};img.src=url;});}
 function saveAtlas(key,canvas){try{canvas.toBlob(async blob=>{if(!blob)return;var d=await db();if(!d)return;try{var tx=d.transaction('atlas','readwrite'),st=tx.objectStore('atlas');st.put(blob,key);var keys=st.getAllKeys();keys.onsuccess=()=>{for(var old of keys.result){if(typeof old==='string'&&old.slice(0,4)===key.slice(0,4)&&old!==key)st.delete(old);}};tx.oncomplete=tx.onerror=tx.onabort=()=>d.close();}catch(e){d.close();}},'image/png');}catch(e){}}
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
  var previous=entries.get(g),wanted=on(g._iconMode);
  if(previous&&previous.group!==g._group){drop(g,previous);previous=null;}
  if(!wanted){if(previous&&previous.mesh.visible){previous.mesh.visible=false;g.__rmGlobeTilesDirty=true;}if(intent&&g._iconMode===kind&&selected()&&window.THREE&&sourceKey){var cap=g._renderer.capabilities?.maxTextureSize||4096;prepareAtlas(atlas&&atlasWidth<=cap?atlasWidth:Math.min(cap,innerWidth<800?4096:8192));}return;}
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
 var buttons={};
 function installButton(){installFor('flags','Fill countries with national flags','Loading flag fills…');installFor('coats','Fill countries with coats of arms','Loading coats of arms…');}
 function installFor(of,title,wait){
  var name='.rm-countries-'+of+'-row',shown=earth()&&shownKind()===of,button=buttons[of];
  var row=document.querySelector('.rm-earth-layer-choices '+name)||document.querySelector(name);if(!row||!row.parentNode)return;
  if(!button){button=buttons[of]=document.createElement('button');button.type='button';button.className='rm-flag-fill-toggle';button.addEventListener('pointerenter',want);button.addEventListener('focus',want);button.title=title;button.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V4m0 1h7l3 2h6v10h-6l-3-2H4"/><path d="M5 10h14"/></svg><span>Fill</span>';button.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:5px 10px;border:0;border-radius:16px;background:#f4f1e8;color:#202020;font:inherit;font-size:13px;font-weight:600;min-height:28px;cursor:pointer;white-space:nowrap;';button.addEventListener('pointerdown',e=>e.stopPropagation());button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggle();});}
  // Keep the label itself untouched: the new button is an independent sibling.
  document.querySelectorAll('.rm-flag-fill-row').forEach(w=>{if(!w.contains(row)&&w.querySelector(name))w.remove();});
  var parent=row.parentNode;if(!parent.classList.contains('rm-flag-fill-row')){var wrap=document.createElement('div');wrap.className='rm-flag-fill-row';wrap.style.cssText='display:flex;align-items:center;gap:5px;width:max-content;max-width:100%;';parent.insertBefore(wrap,row);wrap.appendChild(row);parent=wrap;}
  if(button.parentNode!==parent)parent.appendChild(button);
  parent.style.display=shown?'flex':'contents';button.style.display=shown?'inline-flex':'none';button.style.minHeight=Math.max(28,row.offsetHeight||0)+'px';button.style.background=shown&&active()?'#a8e69a':'#f4f1e8';button.setAttribute('aria-pressed',String(shown&&active()));button.setAttribute('aria-label',title);button.title=shown&&active()&&!viewReady()?wait:title;
 }
 var lastActive=false;
 // Initial URL is authoritative: do not show ordinary flags while Fill restores.
 document.getElementById('map')?.classList.toggle('rm-flag-fill-active',active());
 function sync(){frame=0;if(selected())useKind();installButton();var on=active();if(selected())ensure();document.getElementById('map')?.classList.toggle('rm-flag-fill-active',on);if(on!==lastActive){lastActive=on;var flat=window.layer_earth_2d;if(flat){flat._earthVectorRevision=(flat._earthVectorRevision||0)+1;flat._dirty=true;}entries.forEach((e,g)=>g.__rmGlobeTilesDirty=true);}
  var map=window.map,globes=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter((g,i,a)=>g&&a.indexOf(g)===i&&map?.hasLayer(g));
  entries.forEach((e,g)=>{if(!globes.includes(g))drop(g,e);});globes.forEach(syncGlobe);
 }
 function schedule(){if(!document.hidden&&!frame)frame=requestAnimationFrame(sync);}
 window.rmEarthFlagFill={active:active,on:on,ready:viewReady,revision:()=>revision,image:image,flagFeature:flagFeature,countryFeature:countryFeature,coverRect:coverRect,fillPath:fillPath,syncGlobe:syncGlobe,stats:()=>({ready:viewReady(),assetsReady:ready,loaded:Array.from(records.values()).filter(Boolean).length,missing:Array.from(records.values()).filter(x=>!x).length,atlasWidth:atlasWidth,rasterizations:paintStats.rasterizations,draws:paintStats.draws,assetHits:assetHits,assetMisses:assetMisses})};
 // If the graphics card gives up anyway, come back without Fill instead of leaving
 // an empty page. Once in ten minutes at most.
 document.getElementById('map')?.addEventListener('webglcontextlost',function(event){
  var canvas=event.target;if(!active())return;
  setTimeout(function(){
   if(document.hidden||!canvas.isConnected||!active())return;
   var gl=canvas.getContext('webgl2')||canvas.getContext('webgl');if(gl&&!gl.isContextLost())return;
   try{if(Date.now()-Number(sessionStorage.getItem('rm_fill_reset')||0)<600000)return;sessionStorage.setItem('rm_fill_reset',Date.now());}catch(e){return;}
   var q=new URLSearchParams(location.search);q.set('v',ids().filter(x=>x!==fillId).join('-'));location.replace(location.pathname+'?'+q+location.hash);
  },4000);
 },true);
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
  var globe=!!window.rmEarthGlobeOptions?.isGlobe(),matrix=null,cam=null,p=0,c=null,flatView=null;
  if(globe){var T=window.THREE;if(!T)return;matrix=new T.Matrix4().multiplyMatrices(g._camera.projectionMatrix,g._camera.matrixWorldInverse).multiply(g._group.matrixWorld).elements;cam=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3()));}
  else {p=g._ppu();c=g._flatCenter;flatView=g._earthProjection.view();}
  function project(x,y,z,lon,lat){
   if(globe){
    var dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,dd=dx*dx+dy*dy+dz*dz,t=-(cam.x*dx+cam.y*dy+cam.z*dz)/dd;
    if(t>0&&t<1){var qx=cam.x+t*dx,qy=cam.y+t*dy,qz=cam.z+t*dz;if(qx*qx+qy*qy+qz*qz<.99999)return null;}
    var m=matrix,cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<=0)return null;
    var nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/cw,ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/cw,nz=(m[2]*x+m[6]*y+m[10]*z+m[14])/cw;if(Math.abs(nx)>1.03||Math.abs(ny)>1.03||Math.abs(nz)>1)return null;return [(nx+1)*w/2,(1-ny)*h/2];
   }
   if(Math.abs(lat)>85.05112878)return null;var my=Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;
   var pt=g._earthProjection.screen(lon,-my,flatView),sx=pt.x,sy=pt.y;if(sx< -5||sx>w+5||sy< -5||sy>h+5)return null;return [sx,sy];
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
 const under=window.rmEarthRiversBasinUnderlay;
 if(api===window.rmEarthRivers&&under?.active()){if(api.hit(scene,event)){under.close();return !!api.mapClick(scene,event);}api.close();return !!under.mapClick(scene,event);}
 return !!api.mapClick(scene,event);
};
window.rmEarthThematicPopupClose=function(scene){
 const entry=window.RMLayers.popupEntry(scene?._popup);
 if(!entry?.api)return false;entry.api.close();return true;
};
window.rmEarthThematicActive=()=>!!window.RMLayers.activeEntry();

// // Use native geographic picking on Earth scenes, with one matching fallback for plain globes.
window.rmEarthThematicPoint=function(g,e,wrap=false){
 if(!g)return null;
 const D=Math.PI/180;
 if(g._flatCenter){const v=g._pickPlane?.(e);if(!v||(!wrap&&Math.abs(v.x)>180)||Math.abs(v.z)>180)return null;return {lng:wrap?((v.x+180)%360+360)%360-180:v.x,lat:Math.atan(Math.sinh(-v.z*D))/D};}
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
window.rmEarthThematicPopupHit=function(scene,event){const api=window.RMLayers.activeEntry()?.api;return api===window.rmEarthRivers?(api.hit(scene,event)||!!(window.rmEarthRiversBasinUnderlay?.active()&&window.rmEarthRiversBasinUnderlay.hit(scene,event))):api?.hit(scene,event)??null;};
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
   for(const poly of polys)for(const ring of poly)for(let i=1,last;i<ring.length;i++){
    const a=ring[i-1],b=ring[i],ak=last??key(a),bk=key(b);last=bk;if(ak===bk)continue;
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
  const {r}=s,p=g._ppu(),projection=g._earthProjection;
  if(!p)return;
  const view=projection.view();
  projection.paint(ctx,(ctx,w,h,r,cx,cy)=>{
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
  g._drawCountryOutlines?.(ctx,p,r,w,h,{x:cx,z:cy});
  if(selected){ctx.save();ctx.globalAlpha=1;ctx.strokeStyle=ACTIVE_COLOR;ctx.lineWidth=ACTIVE_WIDTH/p;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(boundaryPaths().selectedFlat);ctx.restore();}
  ctx.restore();
  },[revision,minute,selected,polygons,land,g.__rmTZCountryFeatures]);
  ctx.setTransform(r,0,0,r,0,0);
  parallelLabels(g,s,(x,y)=>{const q=projection.pick(x,y,view);return q&&Math.abs(q.x)<=180&&Math.abs(q.z)<=180?{lng:q.x,lat:Math.atan(Math.sinh(-q.z*DEG))/DEG}:null;},a=>({...projection.screen(wrap(a.lon),-merc(a.lat),view),span:a.span*p}));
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
   // The globe consumes the edges directly. The flat renderer builds
   // boundary paths on demand. Keep the public counts for both views.
   const edges=sharedEdges.filter(e=>{
    let first=true,value;
    for(const id of e.ids){
     const m=offsets.get(id);
     if(!first&&value!==m&&!(Number.isNaN(m)&&Number.isNaN(value)))return true;
     value=m;first=false;
    }
    return false;
   });
   sharedCount=edges.length;hiddenCount=sharedEdges.length-sharedCount;
   group.add(api.stroke(api.segmentGeometry(edges),1.05,true,1,3.59,'#805b49'));
   g._group.add(group);vectorState={key,group,refs,edges,selection:null,selectedOffset:null};
   g.__rmGlobeTilesDirty=true;
  }
  const v=vectorState,m=selected?offsets.get(selected):null;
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
  g._group.updateWorldMatrix(true,false);
  const cam=g._group.worldToLocal(g._camera.getWorldPosition(new THREE.Vector3()));
  function project(lon,lat){
   const v=vector(lon,lat);if(v.dot(cam)<=1.00001)return null;
   const q=v.applyMatrix4(g._group.matrixWorld).project(g._camera);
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
  if(globe(g)||g._earthProjection.view().t){
   // Sample the projected 30° N parallel.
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
 // Time-zone labels and pointer hits query the same areas repeatedly.
 // Index the wrapped copies in the original reverse drawing order.
 let flatZoneIndex;
 function flatZoneCandidates(lon,lat){
  if(flatZoneIndex?.source!==polygons){
   const cells=new Map();
   for(let i=polygons.length-1;i>=0;i--){
    const z=polygons[i];
    for(const dx of [-360,0,360]){
     // Expand the lookup bounds slightly to include points on cell edges.
     const left=Math.max(-18,Math.floor((z.min-dx-1e-9)/10));
     const right=Math.min(18,Math.floor((z.max-dx+1e-9)/10));
     if(left>right)continue;
     const item={z,dx};
     for(let y=Math.floor(z.south/10);y<=Math.floor(z.north/10);y++){
      for(let x=left;x<=right;x++){
       const key=y*40+x;
       if(!cells.has(key))cells.set(key,[]);
       cells.get(key).push(item);
      }
     }
    }
   }
   flatZoneIndex={source:polygons,cells};
  }
  return flatZoneIndex.cells.get(Math.floor(lat/10)*40+Math.floor(lon/10));
 }
 function pick(lon,lat,civilOnly=false){
  lon=wrap(lon);if(!hit)return null;
  if(owner?._flatCenter){
   const list=flatZoneCandidates(lon,lat);
   if(list)for(const {z,dx} of list){
    if(civilOnly&&z.nautical||lat<z.south||lat>z.north)continue;
    if(lon+dx>=z.min&&lon+dx<=z.max&&hit.isPointInPath(z.sphere,lon+dx,-lat,'evenodd'))return z;
   }
   return null;
  }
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
  const countryFeatures=window.rmEarthBorders.on()&&(g.__rmBordersData||window.json_countries)?.features;
  if(g.__rmTZCountryFeatures!==countryFeatures){g.__rmTZCountryFeatures=countryFeatures;frameKey='';}
  const key=globe(g)?[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements].join('|'):[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,g._earthProjection.revision,g._flatCenter.x,g._flatCenter.z,g._ppu()].join('|');
  if(key===frameKey&&!(!globe(g)&&g._earthProjection.pending(ctx)))return;frameKey=key;const s=canvasSize();if(!s)return;
  if(globe(g))drawGlobe(g,s);else drawFlat(g,s);
 }
 function start(){if(!active()||document.hidden){stop();return;}if(!raf)raf=requestAnimationFrame(tick);}
 function sync(){
  if(active()){ensure();start();}
  else{if(owner||raf)stop();if(earth()&&new URLSearchParams(location.search).has('tz'))writeSelection('');selected='';}
 }
 const style=document.createElement('style');style.textContent=String.raw`
.rm-timezones-country-labels>.rm-countries-globe-label-layer,.rm-timezones-country-labels>.rm-stars3d-markers{z-index:4!important}.rm-timezones-country-labels .rm-timezones-country-label{pointer-events:none!important;cursor:inherit!important}
:has(>canvas:is([data-rm-vector-layer="fertility"],[data-rm-vector-layer="population-density"],[data-rm-vector-layer="gdp"],[data-rm-vector-layer="gdp-per-capita"],[data-rm-vector-layer="annual-precipitation"],[data-rm-vector-layer="january-temperature"],[data-rm-vector-layer="july-temperature"]))>:is(.rm-countries-globe-label-layer,.rm-stars3d-markers){z-index:4!important;pointer-events:none!important}
:has(>canvas:is([data-rm-vector-layer="fertility"],[data-rm-vector-layer="population-density"],[data-rm-vector-layer="gdp"],[data-rm-vector-layer="gdp-per-capita"],[data-rm-vector-layer="annual-precipitation"],[data-rm-vector-layer="january-temperature"],[data-rm-vector-layer="july-temperature"])) .rm-timezones-country-label{pointer-events:none!important;cursor:inherit!important}
`;document.head.appendChild(style);
 window.rmEarthTimeZones={get borders(){return globe(owner)?'above':null;},active,available:earth,legend:()=>({title:'Time Zones',titleCs:'Časová pásma',rows:[{colors:LAND_COLORS,name:'Land time zones',nameCs:'Časová pásma na pevnině',symbol:'area'},{colors:OCEAN_COLORS,name:'Ocean time zones',nameCs:'Časová pásma na oceánu',symbol:'area'},{color:'#ffff00',name:'Selected zone',nameCs:'Vybrané pásmo',symbol:'outline'}],note:'',noteCs:''}),mapClick,hit:(g,e)=>{if(!data||g!==owner)return false;const ll=point(e);return !!(ll&&pick(ll.lng,ll.lat));},close:closeDetail,navigate:navigateDetail,focus:focusDetail,fitFeature:()=>selectedFitFeature(scene()),fitFeatureForOffset,detailFacts,palette:(m)=>({land:atlasColor(m,LAND_COLORS),ocean:atlasColor(m,OCEAN_COLORS)}),stats:()=>({countryOutlines:globe(owner)?!!owner.__rmBorders?.line:!!(window.rmEarthBorders.on()&&owner?._drawCountryOutlines&&window.json_countries?.features?.length),vector:!!vectorState,vectorMeshes:vectorState?.group.children.length||0,vectorSelection:!!vectorState?.selection,labels:labelLayout.map(({offset,text,x,y,kind})=>({offset,text,x,y,kind})),ready:!!data,features:data?.features.length||0,polygons:polygons.length,zones:zones.size,source,offsets:colors.size,landReady:!!land,landError,landVertices:land?.count||0,landOpacity:LAND_OPACITY,oceanOpacity:OCEAN_OPACITY,boundaries:sharedCount,hiddenInternalEdges:hiddenCount,selected,projection:owner?(globe(owner)?'3d':'2d'):null,error:loadError}),offset:(id)=>readOffset(id,new Date()),pick:(lat,lng)=>pick(lng,lat)?.id||null,sync};
 window.rmRegisterLayer({id:ID,key:'timezones',selectionParam:'tz',adapter:window.rmEarthTimeZones});
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);
 window.addEventListener('rmroute',sync);window.addEventListener('popstate',sync);window.addEventListener('rm-earth-globe-options',sync);
 document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',sync);window.addEventListener('focus',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))closeDetail();});sync();
})();


/* Standard Earth vector layer: shared lifecycle, selection, popup and navigation; geometry-specific preparation, drawing and picking. */
(function(){
 'use strict';
 const hydroColors={"td-7144cd1deeed09cc":2,"td-ae111212d2d0df4b":0,"td-801850b8d39efd03":0,"td-e7ec50a4aa380d25":2,"td-49d2dc07acd9eff5":1,"td-f084f23e18d25c18":1,"td-de1e526d390b41a3":1,"td-fd2d75c6a44c9a7b":1,"td-164f994ecbe19ae4":0,"td-594ca77faca9bb03":2,"td-d66ab7de08fab779":0,"td-ff414889462c5b92":0,"td-cdc1017457987c11":2,"td-ebc1a24373390447":0,"td-592ecd73ecb1f39c":2,"td-521eef38f2df0fbf":0,"td-a9b61c72b323e1fc":2,"td-bfc5888864d7862a":2,"td-3a0e4e6d1eb134f2":2,"td-56ed69543c2e3072":1,"td-b05aeabdb830757e":0,"td-bd12c7dffd35b990":2,"td-ccab3796f6dcc2de":2,"td-ec474b794be521ee":0,"td-ccdd75551751b995":1,"td-933f11c08fbbf176":0,"td-0a28f7ce867d6028":1,"td-69a78d1cabec207b":0,"td-6ba76f89cb4f3b5b":0,"td-0ff4ef08c3b30816":0,"td-9ff92788bcb9f798":0,"td-41d79f81ca032045":2,"td-47d68ef4cc6eb937":0,"td-8d8daa68ff87a88c":1,"td-defda9aa9568adba":2,"td-d23919631210bef6":0,"td-157acd27c494b54f":2,"td-bd13bbd2412b2835":0,"td-13116aef87c8da6e":0,"td-e3495fb364bc9aa4":1,"td-3e83015291ee9a5c":1,"td-dcfcfc5969d808f2":1,"td-b8b7ca2ea6e5d39d":1,"td-cec16eefb269af66":0,"td-73dec0593cf10708":1,"td-eb147d477ad73041":2,"td-7d6f7e0356951c83":1,"td-55a867fb93eee694":1,"td-76f703d1e3d69013":0,"td-12a8a331dc7db1c3":2,"td-c58a550ed3efd4c4":2,"td-3244345af092e7f4":2,"td-2291d338538bfe28":0,"td-00faeb22b05b293d":2,"td-769bb511ca790740":1,"td-64f197c4f372ed05":0,"td-8b26739b8fec81a9":1,"td-881ab80ee145ccc8":1,"td-249fb17a50702322":2,"td-65b49327b58fc943":1,"td-d1510beaea50e5f6":0,"td-691fb4029db315a5":2,"td-444ef57c385999d7":1,"td-4a3dd8378e2c76cb":0,"td-066ffe4ac557b987":0,"td-9c32b562feb4a833":2,"td-cbcc71fd76ad76f6":1,"td-dc3092300653b261":2,"td-028befd9a7f894d2":1,"td-0e594efe47d5429c":2,"td-981775fb108581a5":1,"td-18e5378a670a4b72":2,"td-b733ed5561c84a6c":2,"td-1dc394d3e05fb9ce":1,"td-8783f85406ae0e8a":3,"td-21f28646eb860e7f":0,"td-3fa5c0f81b4323d2":2,"td-6254a4b7d9a7b34c":1,"td-2b1d9b4b4ba45903":1,"td-310b1d47ab9c5a5f":0,"td-0333e1704987a3f5":0,"td-be7c1d79218818b0":2,"td-90a0d9631aa3752e":1,"td-a52f040b25812486":0,"td-de857a7863ec2e9c":0,"td-540b696ce8461d60":0,"td-8d49408f8c1817c3":0,"td-28035840245db07b":2,"td-ee207ece83ed95e1":0,"td-3e658445626ab970":1,"td-d88eaeb8aa03fea7":0,"td-e64ba23f2a4861c1":0,"td-3df1ebad82dc5409":2,"td-226056d782a2b08f":2,"td-32ce9bc5ddd2b2b0":0,"td-9c1de7c6cb6359a2":0,"td-8137da030cd8ea3b":2,"td-f006bb65c9988613":0,"td-44893ad434b1a5ba":0,"td-7d4116246f35641f":2,"td-1ffc3cfbc4b2be98":0,"td-8345e4b5932ee22e":2,"td-0354ce74ddf0b3ff":3,"td-6939c3921f2fe64a":1,"td-5ccf91569e2dd46a":1,"td-44a659d516031c0c":1,"td-e935a3fda8b2861c":0,"td-abff6c1ce66293f9":2,"td-4fc7e1ce81db5bd2":1,"td-8d5c884a19b202c3":1,"td-a12802cbddeb41d2":2,"td-d9b08a91bfcfae79":1,"td-142958568eb7b454":0,"td-aaa6ec80a84f83d2":0,"td-1b03a0693af10f91":0,"td-169c3f01ba9d4a0e":2,"td-11e482fdd951808b":1,"td-d4b6d9bf4e307f24":0,"td-00bba06cd80461ea":1,"td-d0a89cb5fd7746c1":0,"td-c7f580a8e48934f0":3,"td-5485c76eb8f57326":1,"td-17293d8e5381eafe":0,"td-5ca2547da584bd1f":2,"td-e1f40f581396537f":0,"td-4240e2d777afd7b6":0,"td-03dae81067697376":0,"td-ce06585bdf73bd93":0,"td-a52fcf5abbd92245":1,"td-44777550f8229cb4":2,"td-e0a34847258ba6e2":1,"td-12acdae2a8cddf98":3,"td-44a0a7d52d004c5d":2,"td-19df2b73b266cf12":2,"td-b7e7fccb6ec92a63":0,"td-8eed75cd1b583249":0,"td-789734d212a9427a":1,"td-f77e2e0f8147e614":0,"td-007f612bf76a0fdc":2,"td-c383b0bcb927cde9":1,"td-4c672ba6177534e4":0,"td-cbb8899af91e6bca":1,"td-ce1d4f60624a58a6":1,"td-1c19b90475fad8e9":0,"td-66447b4acd1ebafe":0,"td-6e48f717b430ecb5":1,"td-32b80c6fc3f89add":0,"td-29b1d363c8d918e2":2,"td-8139e2a04e6dffb1":0,"td-569e2cd62cf50cfd":1,"td-84909c0e3fa43416":2,"td-d383d27731d59d83":1,"td-ace26a6150366bca":1,"td-288b0f5d555f8a58":1,"td-cea3c59e0ef493a8":0,"td-9b0bc339b657c252":0,"td-1a9e376626529a54":1,"td-fb55c0702f127be2":1,"td-6013f833a9d4e221":2,"td-c3b6ef04000c5eb9":1,"td-b6ad6540a43cb523":1,"td-a79bec9708f5bbf6":0,"td-b52898a87d3dbf1e":0,"td-6d4555158dfae4ef":0,"td-ad248e86bd33c96e":2,"td-63ef443027a9d59d":0,"td-0b814467f5b733eb":0,"td-a71ccc7edf90de0e":0,"td-dc3376b3669a75da":0,"td-42b4bf5d93b0a6fd":1,"td-e92c38d9831b180f":0,"td-c808a5aae946fbd0":1,"td-6826d7491d9b9d3b":3,"td-ee4deb63525be8d3":1,"td-b5020a8bf97575cb":2,"td-2f6412b83fb63667":0,"td-aae7517edbfc9b6a":0,"td-a4186bc3db6c86ec":0,"td-4ef7e254b431c059":0,"td-20a66cdc4fe68615":1,"td-59c8107c9b8cd52e":0,"td-7671e6e519116e14":0,"td-286ef6da10fb3581":0,"td-d38cec5361fc1466":2,"td-e41a538c37398273":0,"td-b496166a6a184b6e":0,"td-c9746c7574ca7a35":0,"td-30362306091ef8d4":1,"td-3250cebbea14c904":2,"td-ad98361077a8848f":1,"td-c3396839ebb57d1b":2,"td-75125589a7f8d331":0,"td-0625c36205164619":0,"td-0811b5010c85b0cf":0,"td-86c02fda80c0efc9":2,"td-ad67c56d1bf7e2a4":2,"td-7d418f0f09e143a6":0,"td-6c51b0ad7cbf5a50":1,"td-aa0e1fed5d980a40":1,"td-87f9d68c8a17e333":2,"td-e54b6565ac783bef":2,"td-58393de59c1662c7":0,"td-eb88fae268d59b64":1,"td-7bddf14db43d9e65":1,"td-e14d86cd50537a2f":1,"td-c770f007ce884815":2,"td-410b52b18b44dfef":1,"td-565a28af17825e93":0,"td-595101c80c11becb":2,"td-81cc878c42b258ef":2,"td-ed3b1b606049c731":0,"td-5b2b5f66d26018fd":0,"td-32215d8a0aa65827":1,"td-3adf2df195c748d5":0,"td-4806d7f3650a208c":0,"td-2c7a06e4407b348c":1,"td-d3fd590245b2f5a4":0,"td-7f40823fc944bfa7":0,"td-6296e7b3a4ec55f7":0,"td-3aff35becafdcc02":0,"td-ffc9b0ef6e0a76ac":0,"td-a22b0accc65a8cf7":0,"td-02c904e00dbe8012":1,"td-91baea7e1d2fc076":2,"td-6b07c88a37198b90":0,"td-56b0e751768374ef":0,"td-ca3d73e69b9da1eb":0,"td-dd7fc678fb0f059b":1,"td-8766ae111b5c3985":0,"td-09c721037a652559":0,"td-7c4747880482bd52":0,"td-3512bff246067b27":0,"td-5610961c8fc9c2d5":1,"td-b9948c659b93d106":0,"td-8c4c17881f0a326c":0,"td-054975c518480256":0,"td-4f98756ff0afe1cb":2,"td-6676c26fc3eba091":1,"td-558673aeaeeb24e8":1,"td-969f2102dffbb934":1,"td-1662c025f4b21ece":2,"td-1a05533bb1e6df44":2,"td-7ddb3a1a1179f735":1,"td-abcece1db7af7063":1,"td-793908240ecd4764":0,"td-3c86674498f41740":0,"td-a22a7cbc89f3d3a1":0,"td-66114b5032b6c6f7":0,"td-4efffe8f38781c4d":0,"td-8b720515b720e4f7":1,"td-71dc81f13c2d66fa":1,"td-2de664a6c1ee0f36":0,"td-154663ff83246f7a":1,"td-e8885c16e299ac20":0,"td-a376d39e4d15b26f":1,"td-b667c9060e564e33":2,"td-3109f95c14ed6aff":0,"td-1f82b1b1506e5450":0,"td-27df107d6dc89e36":1,"td-01bb6c6d1d04830d":1,"td-d907fde44670d667":0,"td-f8b9436d9987332b":0,"td-611b014fe54ed087":2,"td-04f9a1f08e288c55":0,"td-640206fe521a6bc0":1,"td-6f3cf7076ab5e9e6":1,"td-7565f2432e7ef325":1,"td-0cb464bb3ee337f1":2,"td-9567a937a276af81":0,"td-e49acc1198937939":2,"td-781091f986182b07":0,"td-3c3f937e0189cda2":2,"td-508064eb1a0d9f23":0,"td-9f3e5404383111ad":1,"td-4176797a9daecf1e":0,"td-b7f5bbcd28188403":2,"td-3a2794077cf19930":1,"td-4ee0c4ec914ded50":2,"td-2441695d4af0c515":1,"td-2a6aef767af7c7eb":0,"td-baa2c2c97a5c7b29":0,"td-969cc6ea04aeecc7":0,"td-348b7c3337c243da":1,"td-45cb6b43268e49a6":2,"td-696992792d3e0a15":3,"td-49bf8be15d8c9bcd":2,"td-ce6d73a6f8ccff81":0,"td-4d27e476284a10d4":3,"td-bcd7581b5712601b":0,"td-e7f5cfedd359119f":0,"td-c3ef22502fa5dd6a":1,"td-e47679687eea77bf":0,"td-b6b5524ca0477442":0,"td-223e8a13a320be1b":3,"td-bf329c0aec3a361c":0,"td-b16540ce4b5deb7c":1,"td-a5d4daa1f5a5c275":0,"td-71235bfd411af727":1,"td-d606eb6273107d3b":2,"td-b272ef5345a22275":0,"td-0c00bde662199304":0,"td-8ee4d971a6856261":1,"td-06768d0d9b387410":1,"td-9e3b69f98a4b18ab":0,"td-a1225b8c7b2eb8c3":1,"td-faf31d6c11c53539":2,"td-9e6b28e267d97f3b":0,"td-25e9d06136aeabb4":1,"td-b12ead8d5da4781c":1,"td-baeb105251263d15":0,"td-4cba1130ce4f65db":2,"td-820be1b1f8c929e6":2,"td-3723dd365f96ea88":1,"td-6a3a2e944c34bfe3":0,"td-f7c0be16af1f204a":0,"td-7a2b3542ac7de355":0,"td-988278a65b18eaf7":0,"td-12fc059ad27b8e07":1,"td-c2290f61465a2885":1,"td-5b9a251107863b32":1,"td-26ee60cd56b21e06":0,"td-f4c06ae7fba49ff6":2,"td-af578592a56e3068":1,"td-de955d5f3f274b50":2,"td-57999f1eead872f0":0,"td-9345a35a6fdf174d":2,"td-7d32784ffdf276d7":1,"td-27ce2df06855179b":0,"td-384f45c0ce97ef91":1,"td-2bebb5a62979d53b":0,"td-e96c8cb76feb732b":1,"td-4e98360e7fa54b1a":1,"td-9b478113f5c48e6d":0,"td-b402fc5d9a50b4b2":1,"td-80ea7a250fc7e267":1,"td-f6b7c4c6e677f26f":1,"td-e047f088ce857342":1,"td-fa3a0bd53dd1530c":2,"td-281cd1a5d95e9ebb":2,"td-b93967e3fa5d7e10":2,"td-c1bc09176d5319eb":2,"td-64726646803cd077":1,"td-0ec15a8875346ab2":0,"td-66d1478e548a2c3d":0,"td-a4c56af09383683d":2,"td-b95857fb42fcd66d":2,"td-d198cf02831d3a5b":0,"td-4b26f4d3a5514175":1,"td-7dc0da400e4dc639":0,"td-a9f2ebac4b222117":2,"td-af574f892f5d25f6":0,"td-c0495345b21df277":1,"td-4fecc84d2c89168c":0,"td-c7b5be7f93d9a174":1,"td-bfbd4b7b5252bb61":2,"td-f0bd4f5f390c3ec5":0,"td-63af1f5974e26c12":2,"td-8c8f5c2e23640145":1,"td-d95ac4d48ab3ddc7":1,"td-c226b19e7337355f":0,"td-e91424230860688f":0,"td-d747ecd1ef12e87d":1,"td-758218580c3d5d6f":2,"td-b8a0adc41cd4080c":0,"td-c6302a26766ff1e3":1,"td-bc1ac0f5bccb293e":0,"td-8b84adb8d9dd1b50":2,"td-205ae901ea88ab0c":1,"td-1f23e42f00357a2c":2,"td-f22e7d112bc1e680":0,"td-5e7306266b3177fe":2,"td-65682c6ed78db66c":1,"td-2965600f74c5c5d2":0,"td-85aea9c936e8b68a":2,"td-c915429d2e27a6b5":1,"td-e559a4a63fae5708":1,"td-d248694c5885ef60":0,"td-35c62c250a3e7a3b":1,"td-66df14b6abb7c728":1,"td-464b6b97505e81f5":2,"td-72bc556112e9538a":0,"td-b29fadf3d72440b0":0,"td-7d1d8ac607eb683f":1,"td-f51083e5b0dd08a8":2,"td-9ec698eaf9b0236c":1,"td-6464d0d2a2ae60b0":0,"td-a784ebb62eeb2159":0,"td-06344b8efc74bdcd":0,"td-f75ea45e29c3681a":0,"td-8048910381fd6845":2,"td-4ee342180ae804bc":2,"td-879ae57185ae5672":0,"td-33d127a93883f617":2,"td-63bfda6666c5cdc0":0,"td-2889c56fa05d7653":0,"td-1b913f3ee82555a4":1,"td-c466a5f889880f6e":1,"td-4587b23387d6b7fc":2,"td-3e06859f4a124839":1,"td-497441e1b28fcf88":1,"td-03fa2c422f562281":0,"td-37940373a4e25a26":1,"td-df45e6da7a7a697e":0,"td-5bcc40adf6e0a2a9":2,"td-9a9fb7dd5fd176b4":1,"td-ea90f0b40a204b2f":0,"td-e723850c236ae19f":0,"td-b41321da2d6acf7d":0,"td-77f4eca2a13e060f":1,"td-e3459fc167f6b756":1,"td-ada396eb81a13ef9":0,"td-2280e6b6565dcbb4":0,"td-5d67417d252b2741":0,"td-db71087afc36e517":2,"td-1246dbdfca8b94f6":1,"td-bfa5ea5ce0dd3242":0,"td-c3f2d89af53aa1f7":0,"td-c5199e5d3f789112":0,"td-4ef4b8efd77563eb":0,"td-11b33ee147ba518e":0,"td-8c546c1360543ebe":0,"td-3ac54fad1a767ed3":2,"td-7c157341f62d6372":1,"td-4b0d23cb69d08eb4":0,"td-c4666ed39ae9d958":1,"td-0f884b1139601fde":1,"td-9600bdc191dfbb93":2,"td-48865c349b28835b":0,"td-08b4eeda1e94d627":1,"td-410c71b23c600340":2,"td-9771d938e084c889":0,"td-1060eeb572e33017":2,"td-7c6ab3f2d2949267":0,"td-739be9dc96d4597f":1,"td-f9c3f2d65353b471":0,"td-6f906a8911581b33":0,"td-50203a77c89754df":1,"td-a7b3d3d27f7b8ffa":0,"td-c975abf3a7a088ca":0,"td-d9ef2330c394a28e":1,"td-40badf5a5b230626":1,"td-2f9c79e3a3889dab":2,"td-b046192740efa598":0,"td-61df3298f4964e22":0,"td-cfb7da3d4d934ea3":1,"td-8f19619d1e1de769":2,"td-e10a3da0dd26333e":2,"td-59454430d7e049c7":2,"td-96dc126d6197d985":0,"td-ad400812aa68ef31":1,"td-421287596cac7868":0,"td-f7906b794aedf798":2,"td-fc1a1a602fe27498":2,"td-b07770e73b330ddc":0,"td-d703d9b923fcf55a":2,"td-5baedfe28c514e9e":0,"td-35d2a0ebe50569d1":0,"td-167f07406d760bca":1,"td-6773f693a5dddc89":0,"td-2dc231fae92981ca":0,"td-c8afd373b329fee6":0,"td-29c53385ae807e2d":1,"td-bceb6f56ab3ab9ce":0,"td-36654202451e0498":2,"td-b82cd8d979582292":0,"td-1509bbc47cdf39a8":1,"td-54f9eaefc8923adc":2,"td-c8b9105401eae570":2,"td-5890914d608083bb":0,"td-8a8b97ecb356bc1f":1,"td-fbba2e9621ee7f07":1,"td-ce622fc74bb91585":1,"td-16fed8583543e49d":1,"td-04662c1c3d7ead02":2,"td-96648617e1f2353a":0,"td-255992ec483b63a7":0,"td-7b11b844d68fd876":1,"td-397e70c58bd8e505":1,"td-7bed5062159bcf96":0,"td-894615bba84f2dbd":2,"td-604f1883c38b7b00":0,"td-411b6f837c6b28a6":2,"td-b0e8ecaa029adba6":2,"td-2cf0c28e7df8d2a0":1,"td-40598e1cb1d239fd":2,"td-0af5670fba03bdb9":1,"td-4dc42015fcc32323":1,"td-3d562eef6728ec77":1,"td-a0cc6652a2ca37d6":2,"td-862fa2915946589a":1,"td-07e1eed182c57e81":2,"td-a13d695127a493c3":3,"td-746d2e98cf24b296":2,"td-7d2263f9a7bbe94f":0,"td-f9e7f2af83b2ff92":0,"td-1a503152409bde37":0,"td-abceaa6a50c67ae2":1,"td-9daf25ca85d7e597":0,"td-39faec18b263bf55":1,"td-66785644ea2f9eaa":0,"td-81acaafba961bb83":2,"td-1dc67a0455f2f15e":2,"td-8b88178372f343e7":1,"td-e0833c35db9004e0":0,"td-516fe9a1846874d9":0,"td-67eaffd7ed00a68d":1,"td-a6bcc5f6fb0843e8":0,"td-ed1dda08aeff2b93":2,"td-7d84d5887c49cc27":2,"td-735696d96ec47634":1,"td-6521d48d870c7b71":0,"td-b64308f7fbe37146":1,"td-54a19f545c84a88a":2,"td-58e9cac6ae9cc051":2,"td-11cc3d9d9c14611e":0,"td-98ba1daa27bc477e":0,"td-59c920695181ec49":2,"td-92e08923bc3f4066":0,"td-ea0bf29649c21848":0,"td-44e500507ef30924":1,"td-ca3a78aa6b62a173":1,"td-ef7bfe75fab1282b":1,"td-7aa5ab778f5209ac":0,"td-50d32dc976a6d910":1,"td-64ecebfc7c4c46f0":2,"td-b745e2584df481ff":2,"td-9727e85828f4f495":2,"td-83e034482f4fd470":1,"td-5b722302d35bcd89":0,"td-aaa08b64032df625":0,"td-0ff9678b6d0bf69d":0,"td-b51cbf5467446cc4":0,"td-13a3ac400370b6d9":1,"td-9b0126b0fde3e822":0,"td-eaf360074d7ca0e6":0,"td-027ac17fe35f719f":1,"td-b5f64a5920cbea04":0,"td-9881ed9919ec1818":0,"td-876519681d8a5559":1,"td-7a33c21cd1e40e0a":0,"td-a8234735450fce0e":1,"td-9142dbff46e5f44b":1,"td-8d26af2b786f8b69":2,"td-94f06946e302e7a0":2,"td-db45517402cce3ca":0,"td-3f0613bee24a299b":2,"td-a186f75ce316d213":0,"td-d3ae8c3087ca1651":1,"td-750e9acdd7e23de5":1,"td-05bd8bc8cbd21b9f":0,"td-51e435fce69b59d5":0,"td-4b141dcf2fc2f4df":1,"td-c9501ab199b8a40d":0,"td-65332486724b0d3e":0,"td-32dda345426f7a90":0,"td-2cf9f520ded2d985":1,"td-6a64901910d7d810":2,"td-1bfae1359f826509":2,"td-2a6bc1190d8d40c9":0,"td-cc7f70b1597fd4f7":2,"td-a1348038794cdf23":1,"td-fc33b612d1652d1f":0,"td-6d1518cec2bcdc5c":1,"td-10bcc8538bf33830":1,"td-9a26a1f9a72c7296":1,"td-970b5dc4f7f0351f":1,"td-bd2b7e04242e4461":2,"td-e1ab4383a3d84651":2,"td-6459d996c3032e94":0,"td-31af5ee4fe986bf2":2,"td-79cfa503bcf0debe":2,"td-4f8ee572d3ed9938":2,"td-8a0f18b0000dd41d":0,"td-453c94dcd42b024a":0,"td-5e1cc1f7abb1afce":2,"td-3feb15250f727d3f":1,"td-831c4facbcfd9fb8":2,"td-4ebaa95e025868b0":2,"td-9b5203bf7a8eb992":1,"td-ea53b1cb304d7da0":2,"td-c92ea8a51da53332":2,"td-be2b46f8950b3496":2,"td-67552b49362aa5cd":2,"td-fe7eb1e44ddb44dc":1,"td-f2766136ae6f7a3f":0,"td-a697f90fb1994231":0,"td-152d22b08695f2cc":1,"td-77c5ed57fbb79d91":0,"td-b4903541872badd6":0,"td-1aa2014a68232283":0,"td-495336f5c97c5a76":1,"td-c13368293893cb6c":1,"td-f1620684820abf07":1,"td-247a1a601216c0ab":1,"td-28f27f5f5bd59a0a":2,"td-6fcf8418b99ddf23":1,"td-cee37055a4152e73":1,"td-edae5872ec0afb2c":1,"td-053699111f810804":0,"td-5fb8d109cf51351b":0,"td-8efe34f8381e1bf5":0,"td-61aceccdf1b54989":1,"td-086f19726e9300d6":0,"td-f270511280ed9b4d":1,"td-b0bf2d2b4ced7081":2,"td-2c5045321dbc181a":2,"td-ef1ffad84fe66502":2,"td-a0d18c592b49c798":2,"td-34a8c2fa42c0c538":0,"td-ea8b3ec4fd5d8f84":2,"td-3cc8f68eb7953e6e":2,"td-f6d3114ea56f62f2":0,"td-1830021d1a1e037a":0,"td-0223b5beb3dc1fbf":0,"td-aa167f8e1958aad8":0,"td-1d347360c992e926":0,"td-10d8a07596cd0924":0,"td-10df88691d8bcdad":2,"td-15e912dad7f6ef00":0,"td-6c0db8f8d4ee2a82":0,"td-3ce4d1b6fbbb8edd":2,"td-a38e824cb3d672bd":0,"td-d872fe0dc28750af":0,"td-c8c0481c533fcc40":1,"td-4763d59702f428cb":0,"td-4acd812d723e702a":0,"td-5d54c2a57dbd8e0f":0,"td-afe7909cc6f2a1ed":0,"td-91343adae5dee346":2,"td-69279282dd551dc4":0,"td-8de9c2330f7851c6":1,"td-615f7935457f7324":2,"td-175729e14db4ad89":0,"td-58f478fef2998a90":2,"td-84a65db02424d377":0,"td-7426535e3c4d34f4":0,"td-e7f5eb318ad27545":1,"td-a8f99729e40d7f61":0,"td-850f58d8784465cb":1,"td-8084fd72fd773f04":2,"td-3793f82ccb9cbe49":0,"td-162e9b0ef476684a":1,"td-9db9bf1b85105068":0,"td-a8e32818c00a9732":1,"td-b0e9e69876e6ec5c":2,"td-31b82f4e79bf726c":0,"td-c541e6a501d6577f":1,"td-c96f897cefcba64a":0,"td-1e63677f04425d05":0,"td-e28a18d23c88ae8a":1,"td-e69c38f451844560":1,"td-4ae8d6077094bc22":1,"td-ce1395234a473199":0,"td-acdadff277ee217a":2,"td-3a83698c46376fc4":2,"td-a37137c0bee97dba":0,"td-14cede2bb01583e3":1,"td-f40227e24b079475":1,"td-6f78d20163d1c4d0":1,"td-c7fd7550a89e9a1f":0,"td-a7a75d727366fdf7":2,"td-1112f2a056cd9f0d":1,"td-12dc07cebfea9f44":1,"td-41ba2e0b77d5c96e":2,"td-92ac7561277c6eac":1,"td-d6a1ea58f63ffc4f":2,"td-9b47b0daa17ba95f":1,"td-ed64b4e8dbaa63ae":1,"td-aaf2d054d5f750cb":2,"td-7f34325161df4bb0":0,"td-3a720a5f9b7ffd7d":0,"td-7e7ad343a27673bb":2,"td-a32ec0d64cfba1e5":2,"td-75932f97aba819ea":1,"td-8bf6d2d452b45227":2,"td-ae72cb907ad99dc9":2,"td-f0ad4a6f1ead4ddf":2,"td-52794a964277bbff":0,"td-5061b45bd7b67fc1":0,"td-90de0eb1e0d0d5d2":0,"td-c43d376e947f17b4":1,"td-dcbb305ef2510b69":2,"td-70cbd8db2f8c1f42":1,"td-d329eecf480db607":0,"td-ecc1149287f36d81":1,"td-9d1d542be829f883":0,"td-9d5322dbb037b716":2,"td-1f3c430d5bb51ae0":2,"td-fe3f95970ba30609":1,"td-dddc03ce472e7076":1,"td-cecdc29c3d564b2d":0,"td-fa63873402b43a69":1,"td-e2e79f222e83892b":2,"td-6a7c71201a29e4bc":2,"td-d342e3340d66435a":0,"td-411c0b1a4b9ddcda":1,"td-bf9709b9e5641c33":2,"td-d5870d0d2626d9de":1,"td-b95e447160c8791c":0,"td-2b92bfeaf7513e43":1,"td-3223d9a992d30942":0,"td-9547bb450e7e7647":0,"td-5b956796cb76b8d9":1,"td-ec653e8e8748dbab":2,"td-b8396677b3dc77a0":0,"td-ab33d6aad69a13bc":1,"td-8483460e43ab483c":1,"td-87d739ba5ec18f49":0,"td-4e2629cd9d515dd5":1,"td-c96d9000f939d78b":0,"td-612a7c7d1495e606":2,"td-442a65534383aaee":1,"td-6322cef35cf2a25d":2,"td-48ef0675530622c2":2,"td-05d72e1ce09b36d8":2,"td-d5c2673b60ddc98d":1,"td-793c75ed8c47fcb9":0,"td-d71a1a58d46db404":0,"td-f97813f5ecc2f567":2,"td-5eb635c4a008f3d6":0,"td-142d9fe667015dee":0,"td-b8195ca7440a159a":2,"td-e539402d10f2a149":0,"td-f9e54ef54beb4f7f":0,"td-9b2023b3cd360e0c":1,"td-bb48cdde2adfc42b":0,"td-2dbe0ebbb1dc7ad3":2,"td-c34f1f81cae439ef":1,"td-1d64f0e882d745ad":1,"td-d208cd082e9f9bae":0,"td-1b28b96d30a14bf2":1,"td-745b1b9e02cba795":0,"td-d6577d3d6b4549c9":0,"td-9e292f8bfe29a858":2,"td-c836a4fc7ad43d25":1,"td-450b38d26b0d78ba":2,"td-4af9611794c55930":2,"td-db8c027b167d53d7":0,"td-018dafcd6692c788":0,"td-4d77c380585bd748":0,"td-e202cfcfeb9622f6":1,"td-6a02fb64ae35798b":2,"td-783b1dc236848dc5":2,"td-6f8735e52761806f":0,"td-9909d162ef429feb":0,"td-1e52c4fb92ecc5c0":1,"td-747c5d84000d6915":1,"td-dc9614e842995d09":1,"td-530609fe2b197d8e":1,"td-e1267829d64655c9":0,"td-997faa3dd54fe197":0,"td-c8808395d8585f82":1,"td-cc829519165f1312":0,"td-53488d83d025ff98":1,"td-90bd6d40c7cadc95":0,"td-4253fb87acd243f5":1,"td-31bf7655790a70ba":1,"td-27f3f51cb54d71a5":0,"td-b5fae11a0f50b0fd":0,"td-fdc3fd63d1ea7787":2,"td-5f5432f887d08d3f":0,"td-6d2884edd5a74fb9":2,"td-073327d7f000c135":2,"td-21e54e948366fca1":1,"td-c8a344ea6302fe5d":1,"td-ff8a6656cf9b0921":1,"td-ab663337892c478b":0,"td-2c7495731cf482e0":0,"td-503cdb3c3fa47357":1,"td-2e5be17c22de7696":0,"td-ea019a34fb50d7bc":1,"td-337768a466a8381b":1,"td-635260b90ffebd36":2,"td-f9042d71e805adff":2,"td-79e3f2c36fd3eb0a":1,"td-59c2fe0ff5c4b8de":2,"td-c14cfb529bfd0d27":0,"td-7a7596abbcd0ba46":1,"td-55dee265da5b653b":2,"td-07ae99e71cc4a854":1,"td-8a2c2b06aae2956c":0,"td-a9011112c1627c3e":1,"td-6126a91bdca48dc3":1,"td-d0da7ab8bc927960":1,"td-284764732da02e99":1,"td-06cec1792b96d343":0,"td-b67733c08d1df3ae":0,"td-39ccad4a82609dc6":2,"td-74ae3f7d47ca392b":0,"td-35af602c7270db9f":2,"td-82a05e90b0be9057":2,"td-32f10d8494778f8e":0,"td-37cb936751ff01b4":0,"td-a89a49c928454b78":1,"td-a375cb0deac07f1c":2,"td-a4937de879619f39":0,"td-63a9993faf348281":1,"td-877d99a140f9885b":1,"td-9e4df6f6a5c9876e":1,"td-e663b49121c0e4d2":0,"td-f990b7630c47d8b5":1,"td-ee070f37987607d3":2,"td-49633c7f7e757df5":0,"td-9185555cd9086e93":2,"td-a9b666df39b6c3e1":0,"td-033091f52a0f516b":1,"td-8893b3a499dda641":2,"td-8dd2fefe6b44aff1":0,"td-bb1852efb7131999":1,"td-1d319b8341503d60":1,"td-60529803e0f91fc2":2,"td-6a6c3ac9a09943d9":1,"td-77cd3b2df943db08":1,"td-93ffb47fe10e59ff":0,"td-2d7a828eae8e5d0e":0,"td-31e880deef8cd6d4":0,"td-a8e30f655865434a":0,"td-0bc3594425062a48":2,"td-15bd609777dab622":1,"td-972918f96e59bf20":1,"td-abadd803c047e559":2,"td-e8e4660b42a895f8":0,"td-f9279f32446a1f55":1,"td-d6f730a0930f80f1":2,"td-ce467891b2e88543":2,"td-356cff67c180bac5":0,"td-64cf5883cfbc676d":0,"td-60b05d41fcede48e":0,"td-b47c202dc18d5675":1,"td-596b18faebed40c8":1,"td-ae2726536e56b291":0,"td-d8c4bd0f62a0c9e3":1,"td-61146c2a9f5d09cd":0,"td-cbaef436c112fe0b":1,"td-9262d17d67646188":1,"td-8231d7342e5b2dc4":0,"td-e4769ad8fe82041a":0,"td-ab8f9a052739bcb8":0,"td-0b38447f6dc16124":2,"td-d50666937ecf3f34":0,"td-323eb5f6685231d4":1,"td-f62b397fff32e78f":2,"td-0ebb9743a7b2556a":0,"td-b497f26d3c685681":0,"td-d597ca64efc08705":2,"td-0f43829d10da1c4e":0,"td-a5f30ece226e5eae":1,"td-aa673c02e6219bc7":0,"td-39bb722018ba95a9":0,"td-c7560c07272e7515":1,"td-f1f9caab67035ef2":1,"td-b5e93846a1662ffd":0,"td-4419d39f8ca7e6df":0,"td-d45623d4b483c627":2,"td-80b3135a10e34ba9":3,"td-b378bc1e8a06b452":1,"td-850b1a166b2829a5":0,"td-368a0ed940ec60d1":0,"td-d09efb693bd70cdd":0,"td-8658ebf1edf52509":1,"td-7a0038970bff38dd":0,"td-033338e36f0ed7ce":1,"td-5dfcf9ef1fb1ecbc":0,"td-2d2e6a5fd2a69ac2":2,"td-6132853eb8e76755":2,"td-0c463a58e8e14e00":1,"td-b44bf4bc8a160f84":0,"td-1a0c23ca01dd1483":2,"td-2235c58c3ea2ebc8":0,"td-8e7bab4b239e4aae":2,"td-8c4fc2b55314fbef":0,"td-dea8950fe22d018a":0,"td-238ad27a01a67d0d":1,"td-b2bdacb7d9c0c9bf":1,"td-da4d0332558e59d6":2,"td-d3469f4b5587de9b":0,"td-11b46362f280cddc":0,"td-4b82ed8140465348":0,"td-7b4fb4bfe83b6c6a":2,"td-cc40513bff5813c8":0,"td-32a1aa288c1b3a1c":0,"td-6e375e8734dce6fa":1,"td-8c09f14b0f425ce5":1,"td-1dfdefa446e3c77f":1,"td-b1563cfffb1741bd":1,"td-25543995e0e9f7b8":3,"td-774e3a554f3b48da":1,"td-9d530de80bf29306":1,"td-cf40d862436658b5":3,"td-582db8ffd591bace":1,"td-c97c8d5b4096649d":2,"td-34826f82dcd5a93f":1,"td-bb5dda745b18816f":1,"td-7a9dbe57ad647649":1,"td-ff6156468a80bfe9":1,"td-7c511b4cd0a71919":1,"td-cec2a48383eadf95":1,"td-9e586141170316f3":0,"td-cbe70973627bd04e":3,"td-028b5614233d9421":1,"td-05105de3633b1c68":0,"td-974c7b1c2955f4c9":2,"td-a43b67d2847f1a67":1,"td-b26cb6734639c1c9":2,"td-ce82f944af2df4a1":3,"td-866964eec966eaf7":2,"td-8f893d46826f0c6c":0,"td-1689991bb3d0f08e":1,"td-ed6b30983d3e427e":0,"td-1ce4ebb11eceb0a0":0,"td-502ae197407d7228":0,"td-c38cceb69dd895e1":0,"td-84b09f68a138fb03":1,"td-3f959c3cb3d908d4":1,"td-3d1b1e3c15a5fcda":0,"td-e90fa6eea8b59cc5":2,"td-ef6ae95bfd2406cf":0,"td-2aada6b9122bef41":1,"td-6a5ed83658ef85af":2,"td-42fdf24da2dcd416":0,"td-26bd7958709613d1":0,"td-6528270218f86092":2,"td-748bd6a80d24c4d5":1,"td-f186522ec3dd4caf":0,"td-b22fecf41a7ef64c":0,"td-7e6ab732afb38476":0,"td-f186449d7e0e56f2":0,"td-8372678498ec14d4":1,"td-e8622851679af866":1,"td-248715109e6a2d0c":1,"td-df9542058b80fcd4":0,"td-56df0d3bb5b7aba5":0,"td-a044e0ecefb35d97":0,"td-af993397d4159bd1":1,"td-1512f891b45bd02e":1,"td-30f985f2b29741b1":1,"td-f79979bf40b1743a":0,"td-c851f7ef45a47fb2":0,"td-e10d850954a8e611":1,"td-f3f11fe51305fefa":2,"td-67f44340234de3bd":0,"td-a9a731676de53e0a":1,"td-7dabce588a8a5778":0,"td-242b9c2f327f1768":0,"td-483d4bce16af8025":2,"td-9f74c96b96a7ddd3":0,"td-4e849b2e168f7f09":1,"td-f8a27ee834901c53":1,"td-b433ee3777a29379":2,"td-91b2d84f6ce54827":0,"td-8a69b2c8818e24e9":2,"td-8cf011d5054e1762":1,"td-4b9ed08732752ee7":1,"td-34673def428fde30":1,"td-6bfb908066cb67de":1,"td-63d9575d75c2935d":1,"td-871ddf8adf1cb9ea":1,"td-280d3b281695b901":2,"td-7f36df0b525d458f":2,"td-1d2db610219e1350":2,"td-3abd65fe9527918c":1,"td-5317cc99fd8c72ab":2,"td-afe8ec18e959835d":0,"td-e9ca3a72b5ec4219":0,"td-d7e8234ff61fc5a4":0,"td-b1002e030f1c121b":2,"td-9811515361c8daa0":2,"td-5380771b42717e1c":1,"td-41fc0677c1eea8a7":2,"td-d6fc1513f2ea5555":1,"td-309d7bc8acb01136":0,"td-422ff7009040b895":2,"td-ffe3b11943c7c63b":0,"td-f34af9c10bc5b821":0,"td-e862c7d8c6dcf000":2,"td-573151d0c88cae31":1,"td-08b393c8f82bf700":0,"td-3bc51062973c458d":2,"td-6816797624a9c1ae":0,"td-56c6eafbe65d7906":1,"td-758e23f6d73f7b38":0,"td-f9ab0233861342ab":2,"td-01c6547238265789":1,"td-01f02bd2c41d411b":2,"td-24b6bef25e6e1efd":1,"td-b8975c4176ee2547":0,"td-06e0d9345aa99b56":0,"td-0fbd35d3996288f4":0,"td-18e0454bcc12726b":0,"td-6090adf21e251896":0,"td-3a5c3a8ff971611e":2,"td-71af60ee9903c66c":0,"td-76190f88d3e949f2":1,"td-d784d016863bbd15":0,"td-b22b5505c5685c99":0,"td-7f75468babd82d3a":1,"td-b4da0bfb4797d39b":1,"td-126e5d8f24d301c6":0,"td-047fca460b875983":1,"td-1b0dc3328ef34067":0,"td-e7cdb83aff71d4cb":0,"td-649789078c12e598":1,"td-9ab0483c34fc9e16":0,"td-6c2dca1a2a19aa22":0,"td-cb14002adfd88922":0,"td-9ee54349d17b6257":0,"td-a12b4d40b7e5e839":1,"td-21df227e77a4c0fd":0,"td-5055a186ee8749e7":1,"td-44d108dc1c371516":1,"td-6f58e1a4fd96c428":0,"td-2acd18da37536f85":1,"td-6fb9ed92b3d0df8c":2,"td-f9c9d708776c6b1c":0,"td-fbd2ce0ae1d02fd7":1,"td-f4508c0697dd7028":0,"td-d20bba94f5046c59":2,"td-16783643889ff6a6":1,"td-60a48bc98daf49e4":0,"td-bb220a535f47a6ad":1,"td-e405aedfad252717":1,"td-21f5358c1fd3b713":1,"td-71d8e39da0497dd6":0,"td-924f8ab5a1fea967":1,"td-4a1232f79ad7066c":0,"td-a0f52e0efba942d4":2,"td-c1fe9bb6cba497bc":2,"td-a857310aac01a615":1,"td-c524509162a40179":0,"td-25bfcc9d317ff511":0,"td-b6fe36d1bfcc4098":2,"td-8ce418005f9ff00d":1,"td-04a766309dda23ef":2,"td-6d091c84902de9fb":0,"td-778670a492d4948d":2,"td-3839acf60e2b7b8e":0,"td-cd7e08edacaf0ea2":0,"td-dc29ec9181efc44e":1,"td-44f4f4d30b1a16ef":1,"td-c9ec11818c70468b":0,"td-6347532d8591559a":2,"td-a88fed763970f87e":1,"td-8b022b5c8ec3f08c":0,"td-2907c08e3f6efd8a":0,"td-b04c2c42584f8588":1,"td-9576b829d1113880":2,"td-8f0f86121113f8e0":1,"td-1a93513e403b8f2d":0,"td-05a3eac86b514bec":1,"td-bae98f2a4703a539":1,"td-49815b0215313982":0,"td-da38a7dbc73679c8":0,"td-08cb024c7b06b888":2,"td-3adeb4d37920056f":0,"td-7955d9f1d57beb28":2,"td-1fa31dfbf8aa8662":1,"td-1f430f6f51c3c45e":2,"td-c53b2c9a1f4c0eaa":2,"td-b5e1a5ab50e130f8":0,"td-1060ffd517ecfb34":2,"td-384f6181a64be532":1,"td-a70a50d655f3feff":1,"td-117361268a0facb6":0,"td-547af12d6783882b":0,"td-e7b18bdc42ef0fe2":0,"td-422f6d3c891ef645":0,"td-efefa7bc36e1b4e1":0,"td-923548fbb8c2e5dc":1,"td-70b1f6bd2cf9cab5":1,"td-26e293e14cc8bd2e":0,"td-00ac9b575e4c7555":2,"td-d3e956d0e3288fae":2,"td-4d89fc5548951b8a":1,"td-6100f00ea23decf0":1,"td-4428b43ec1ebec83":0,"td-bbf903ca8d4d5bb0":0,"td-9bfc8dd7b3ad17d0":0,"td-10087a6b02519895":0,"td-e928d83a4eac56d7":2,"td-8fce614f51bafdbf":1,"td-21bb422178daff3f":1,"td-be9355851e1699ea":1,"td-2e93121e80b48413":1,"td-b5fd03dd91df1cfb":0,"td-f6f7e02bd0286ce0":1,"td-77d937e271f5ba64":2,"td-642be5d40acb5302":0,"td-a0e17944b1a67789":0,"td-5b01b0f2388f7c9b":1,"td-6421d62db14704aa":0,"td-e25db08807abe5a5":0,"td-0e2226b5235f0ff9":2,"td-7570e06951c2c9e6":0,"td-8ce6908d6d163dce":1,"td-3b67f1c91f4f245f":2,"td-c6cfe6e4f129a346":0,"td-9663b8b01287954f":1,"td-c661c8ab6c701648":1,"td-a819f0bd9f65b786":0,"td-93138ada40c49f48":1,"td-b7e5e88266feed91":2,"td-29987764ef067cc7":2,"td-2da36142f2c133d7":2,"td-db5113c444c5d98a":1,"td-1499928eda9c2b2f":1,"td-9fffb1aaa33af0cb":2,"td-52b67b60260da393":1,"td-441830f84aaad99e":0,"td-b4601c780f54ebd5":2,"td-7680d1befbdbd7ee":0,"td-26fa2b74af77a63e":2,"td-f13a8504f9608431":1,"td-5ee431ec90b05233":0,"td-20a53e57d09ed095":0,"td-922d6d3df34d14f8":1,"td-73c4b18c57aa86f6":1,"td-45e4bf365f179ab2":1,"td-185bb65a381fb158":2,"td-6299ce8890b35b06":1,"td-b69b3f30cae566de":2,"td-44c5c44fe52141ff":1,"td-d2e59de928e908da":0,"td-92b309540b8449a0":0,"td-74b35a6a1bc17164":1,"td-136e130fc0a7dd4d":1,"td-7139cefc073bbc68":2,"td-ffb4533ebc2c8395":0,"td-170f340abd35403a":1,"td-7a6c05e6cecc11de":1,"td-ac32bd27d1e19ef2":2,"td-a3c20636fe764112":0,"td-060bf6dec5b038bf":0,"td-68d7075b5b771a6f":0,"td-08679af57ee6fe71":1,"td-14fb43241f851aba":2,"td-9af33551d9f4ceb5":0,"td-a02be461a6f7e359":0,"td-fc55d49bb1a736b4":2,"td-84be36c9119c4107":0,"td-11dda45228dda0c0":0,"td-02e939b2371bc598":0,"td-26a64b7d8bc3b1c2":0,"td-a01546128a8307bd":0,"td-1e32ff9e6628147e":1,"td-aee64a2baf8f9388":0,"td-6e270eff2709040d":2,"td-e7493a0be5c71569":2,"td-26d706b860779576":1,"td-4f8a6b22383eaa31":0,"td-e98c3970a3677aab":1,"td-c26de706132a7d22":0,"td-6c0f069a4f417053":1,"td-9a29ddec217cf136":1,"td-8339e6079d705056":0,"td-6b646eb0e4f449fb":0,"td-5e8f50f60af66c1b":1,"td-f21ab1c3f0687e13":2,"td-3f9fcc5af5a358ed":1,"td-3bca028b62fe4164":0,"td-09a7bd35a8370944":2,"td-8922cf05292c2d35":2,"td-8d66a42668dbb38f":1,"td-c527097577600a67":0,"td-78ffeb5f3af06a73":0,"td-a535fa44beb099db":2,"td-48d14f2c95d12471":1,"td-372ac7a09839421c":0,"td-9854633318624ced":0,"td-a33ef009be4ad4c0":0,"td-ca5bb4f9c12f6b2b":0,"td-ab79a86c76490acf":0,"td-b1f98647d15ca16a":0,"td-c23cff07970be0fb":2,"td-6a3e718ec53673b2":1,"td-456a845d1b0b1a1b":2,"td-bab6da07506ba5fd":2,"td-d4ac58091b024645":1,"td-1cb06228999e7b48":2,"td-031ad8aa976009bd":0,"td-c5b80d30c02305df":0,"td-a92dc61e5cc684fa":0,"td-b4bc59a17be9446d":1,"td-4c2d424178a68232":2,"td-38066b70aa2676d9":2,"td-122948525bfe4459":1,"td-5bd2c5c90071b08f":0,"td-e48842bf92e8abb8":1,"td-f5cec7221dcc6050":1,"td-f7b45141548f28d9":0,"td-e72a6054d1830d41":1,"td-7f289f4013a29176":1,"td-503bde4931ca4d8d":0,"td-1ad0667b79ca7ea6":1,"td-d5c09fc7a70d68a1":0,"td-cd42d0bae70ecf32":0,"td-2d12b6204bed911e":0,"td-d96d14f5564eeb35":2,"td-75dd86c9ffe86f25":1,"td-85cbe8b8fad9e0ec":2,"td-8180db37a1a7d127":0,"td-e6f6b8f8c5fc1f85":2,"td-cac05a212ff15348":0,"td-c4f99e34d9b0f631":0,"td-b880aaa2b8f3aee6":2,"td-6e30aec846721afa":2,"td-d8e5011d1ac5473b":2,"td-592557116766faf8":1,"td-65b005f394e39942":0,"td-591939e7a2cca742":1,"td-a82fa9ccac60f8b0":1,"td-391bd5f72497acd8":1,"td-feae4b32e40fc093":0,"td-eda418eb72ad6b9c":2,"td-7d9b477f8791a865":1,"td-c743bea47b7d56da":2,"td-ab81b2d493f645aa":1,"td-612b4af8f1d5e642":2,"td-1fd0871b6ffd1393":1,"td-b7f3b237ff3231dd":2,"td-aebac53c46bbeff1":0,"td-a12a65a5617a455b":1,"td-06366e74a9cde6ab":1,"td-24ced97e9b59c1bf":0,"td-75d0d815ef439260":0,"td-dabb204bafbd1d03":0,"td-c33ea798d7765f0d":1,"td-7257758e9f8df34d":2,"td-6fe4c6249f09b69d":2,"td-1269dc6b626e218d":0,"td-9d22393cc91913a9":0,"td-04143150ed377d53":1,"td-28f0097547992e34":3,"td-bda32f4e004f6668":2,"td-dec7a16fae6acd7e":1,"td-5c105296380d7a76":1,"td-5cb1a0db14592d29":1,"td-0d3038a9052d91b3":1,"td-148541c4229e81b7":0,"td-ae689cf2e1391b24":1,"td-99565c7de78709ee":0,"td-72bcd81a861940a9":1,"td-f7e4b2a0e22b6ba6":0,"td-a47c453a5f235a1c":0,"td-3df7010486a8341f":1,"td-7704ff168e7d0979":0,"td-acaaa479c4fec590":1,"td-1376323d8f15b71a":0,"td-104b0b03195f256f":2,"td-89f6a9b47677e8b2":1,"td-2da2e9cd3e49c214":2,"td-44298ca977a214c5":1,"td-eb7f81dcfc5653ab":2,"td-c4e3bba2485929fe":1,"td-6e336c794fe39111":0,"td-4811c2583b1499b4":0,"td-61a95aa39d928fb6":2,"td-916aec7aab11d0f5":1,"td-b38e24014e079af2":0,"td-b20002f7afe9e7a3":1,"td-f556a14903538af6":1,"td-80138abdccfb7569":0,"td-8feeb37f94027cb8":0,"td-bb80fb79bfaeaf74":2,"td-74ea03051cc7051c":0,"td-1ebd89ffe0a9314b":1,"td-37f2d6c39b058dfc":1,"td-02c5f9fdfdb0fad1":1,"td-a647a81facbc59e0":2,"td-c5e971ab6a8e3a2e":2,"td-b95040e0534af05f":0,"td-cefaa4f414e25f38":2,"td-802c22869c38a9d7":2,"td-63eef07ff7305528":0,"td-86609eafacd574c3":2,"td-b536ec16292f0d4b":2,"td-c56c367e1498538d":1,"td-952079f2185b0022":2,"td-007c9c88e1f26c90":0,"td-75bcb34823234829":0,"td-8c7c6eb2cd3f8c58":2,"td-03e12025cca65954":0,"td-b76a37d3feded4fa":1,"td-5420f34ac3dd46c5":0,"td-dd141630ffad678e":0,"td-23f025adaa082576":1,"td-0d967d2ff996861c":2,"td-74557aa416048d7b":1,"td-fc7864d93fcc8605":0,"td-82b97b33566c23bf":2,"td-00288a757ada6b30":1,"td-3e940f51e24b3b8e":1,"td-b90229329098bc7d":2,"td-a30284444c6f634f":2,"td-faf36d360d268e8c":2,"td-dccae4fee52966b5":1,"td-bbc97f7cc6cb64cd":0,"td-d708411b00bdcd80":0,"td-c0a292c493cbbef6":1,"td-f48cbc6799a6886c":2,"td-c7a7c76802da8abd":1,"td-2a922319c9c65665":0,"td-411a287f8b4f8518":0,"td-b07ae2bb8f6834a5":2,"td-95ba8d985b171536":2,"td-215eb0f0612bce54":2,"td-4ff2251123f51205":1,"td-efc6cdaf0c9b8c0a":2,"td-938f808849dc623c":2,"td-8abb731294ffd29c":0,"td-0873e2fc80430508":1,"td-dfc5287931cfc265":0,"td-5bcd1977a7d44fae":1,"td-a60eb32942e79149":2,"td-9a65eabc67cb3a47":2,"td-73e17c29ec191f61":2,"td-f89c4a0dae4443d4":2,"td-2fd298410ae2ccab":1,"td-3aa9a8123f81be9f":0,"td-83831bde97b76363":0,"td-ba6e12a88103ed5a":0,"td-8ad352c08b05fd96":1,"td-79c15e96a90465c3":0,"td-da3d351e4f65b915":2,"td-59e5ce077d7c2dd5":1,"td-7a41151a48b7ad32":0,"td-7597fc150ab74b4d":2,"td-29470ad54f7f8f32":0,"td-b789a3b76a3078f8":2,"td-84b074cf74707efe":0,"td-13667484278f7f05":1,"td-058d245dadae2a6c":1,"td-f88ae19e873cd7d9":2,"td-ccea65c0afb87ae4":2,"td-49225a51faae99e5":2,"td-84e9d4074c7eb317":0,"td-9c0fdd29075508b9":1,"td-b65544f6f459280b":0,"td-db51e42ba4304173":1,"td-04128a0f9c651de2":0,"td-38e5aa0e0e5fc74f":2,"td-8953ba438fcdd414":2,"td-775c65d294fa4b51":2,"td-de1187827a759a1a":0,"td-2cbcb10236e44871":1,"td-eabba3a426589920":2,"td-fc1b7825d18da26e":0,"td-b2d140061d35188c":0,"td-313f981ed27a35c1":1,"td-5ac2d764e8590929":0,"td-e2b24a63cfe33f10":1,"td-97e0253b03927b32":1,"td-c32f938bb8ee017b":0,"td-55341b4302346428":0,"td-c54d839fefb4e24e":0,"td-95e2fba27fb8acfd":0,"td-505d87d03c133d43":1,"td-1f1a6bfe9f3a8052":0,"td-0a27b11cac3b051a":0,"td-0cbc3cd55359cca6":0,"td-e7fe8f31a2265f18":0,"td-940c2d044d2b12aa":0,"td-ca68e594e5634ac4":2,"td-ee74874a459f7d23":2,"td-8601d10c2a57b6ed":0,"td-e26a043948f17db9":1,"td-acd3cbdb8395262f":2,"td-04c34b9b684b0a7c":2,"td-b4af7db11af55288":1,"td-72e628b4e8ab878c":1,"td-b0b3f599b7412a77":1,"td-821ff199cbe1f8e5":1,"td-7a9b29c3ae62ec4c":2,"td-9a6d202cd831c45c":0,"td-058dc22c2096fe7b":1,"td-4afb736a6582ba75":2,"td-f57570a4e453c29e":0,"td-a08066025d493489":0,"td-d4d056079c4daed6":0,"td-8b3ea4cbc92521e3":0,"td-cb03dd5081f98743":2,"td-ca3e7995c79976c2":2,"td-7315d465261a4a06":1,"td-91327928ea8684ab":0,"td-7a2587177e6788ea":1,"td-3eb4215ba3fbcd78":2,"td-661b30ba78b21e94":1,"td-d36db03f15574be4":0,"td-7bdaa5f6224a47d0":2,"td-9e0cf10570a2b9cc":1,"td-bccbcc6c31fb47db":1,"td-7692463bab5b262b":2,"td-cfa1f5a910f7e865":0,"td-40fa093357f7eec3":0,"td-4413f23de5700b2e":0,"td-7f4a1e5bff2d56e5":2,"td-5cc3446424102674":1,"td-70fa3ac118c1d487":0,"td-4fd8fcabdabfa3d0":2,"td-102b8e664938c9fb":1,"td-0c9c01dc47c5b834":1,"td-a14e1fe73a740edb":0,"td-57d8b9027257a6e4":1,"td-dc925e479ae0e5d0":0,"td-6650cd596a263106":0,"td-fc2197671524d037":2,"td-6ed4fcb5f3f929e5":1,"td-b05a68d6981a1876":0,"td-2b9bf199ff3ba963":1,"td-2866fafda5398a08":2,"td-9527fb2b3d5ccb62":0,"td-83dcf994d4db3437":1,"td-a9c6da69664e1339":2,"td-a495926df9570280":0,"td-0f36c9b124463d44":1,"td-663915749c181daa":2,"td-38cec0814f571a15":2,"td-74d1c73062dea944":1,"td-b4458c752003cc2d":0,"td-077c04d4486733c0":1,"td-4cdadb132e65b661":2,"td-680c78b9cd757243":0,"td-be37425e809452eb":2,"td-6584492feeee6455":1,"td-347217aa79cc4ba8":2,"td-f3de9de934e434e0":0,"td-32f0126656d62332":0,"td-6aa5c913cb5b6313":2,"td-04c9736e6078114e":2,"td-0a3b23f67a988d7e":0,"td-ca28a9bd56279883":1,"td-2ae3c2bd6e151a3d":1,"td-388f99d20cd6605a":1,"td-3244719eb2fe8a1e":0,"td-09f15c543275866b":0,"td-ed670ff792deaec6":1,"td-b73ac0a051667b7c":0,"td-1c47c92333d2d2ed":0,"td-3915356b597b8b4d":0,"td-fead6c5f7ff11f6c":0,"td-ea0a6e245cb0801e":2,"td-c8423b7201318ad3":0,"td-021575c7974f51de":0,"td-dbbc7a2e41480df9":0,"td-039a7887111f61c7":1,"td-d5a78b996fe640a3":0,"td-c0fea7ae7cab7512":1,"td-f9a7f254914db90a":0,"td-662ea265fb95f932":2,"td-3a47ac3529d2a73b":0,"td-2d0c4c6975b7721f":2,"td-fed1d684fb69c979":2,"td-be49833dedc8e451":0,"td-a6b7d5b62e87f4e4":2,"td-35d7856818ff012f":1,"td-128b2a6b11a74ecc":0,"td-9fc3eff8f2ea2c41":2,"td-ff4906687a889695":0,"td-52e55b6157614e35":2,"td-64fd008e81199f41":1,"td-477f8ab743adcddf":1,"td-626928c4f868fb62":2,"td-47f6b4658615f104":0,"td-0c68fbd692ef13b7":0,"td-2065c514ee5dd792":2,"td-d63d4c59a06c1deb":1,"td-ccd82e632b84b9fb":1,"td-fe7ac0f2780e41ad":2,"td-87efe2e5a5a9b196":1,"td-65921a4d4f3986c0":1,"td-1c45adf609fb6b6e":1,"td-b07158d459b2d6e9":0,"td-2a3fb91a00d659d5":2,"td-e845e2efebfcdc15":1,"td-c556b20266086f73":2,"td-0cd32594b33f3852":1,"td-40c64550c702cd13":0,"td-6e8f09d4e60dc90e":1,"td-a7dd74669682db6c":0,"td-68a15b319dd889bc":0,"td-7f202f796846eca6":0,"td-f0742319ac14b0c1":1,"td-6b95d4d6ce1f8d90":0,"td-6d8341b216683ad0":0,"td-9040d5d1726a0a20":0,"td-5df0e3c42830f368":0,"td-107222dc169ba440":2,"td-cd1a8974e47bda4d":1,"td-851c12642b9ee1e9":0,"td-6c85a8bf7b193ffd":0,"td-4b933b659cc0f1f2":1,"td-40d0407f1928259c":0,"td-fa6181f3b27739a6":1,"td-20f805c21b0a64c3":1,"td-188f27eeda06a87c":2,"td-3396e1a15f34e30b":2,"td-f4fbadc2a19d99eb":1,"td-9486674c9272868e":1,"td-99421269aa2fd821":1,"td-5473e5ac26ab47df":1,"td-0a40b992d924861a":0,"td-548674f78c8db962":1,"td-2081cd11c9473390":2,"td-17c5207d65f460ea":0,"td-d6e57301e556bd08":2,"td-b19915ed5f1bee80":1,"td-b3bc763bd56da146":2,"td-0010137a9be3c8d5":0,"td-2eacdf57068f1ec5":0,"td-eb0804ff80f04d49":0,"td-ee8210a53b779c79":1,"td-5e21c9c39d37690f":1,"td-5d3d0e25bda5d422":0,"td-4545995255acacd4":2,"td-32fb30d16e3c3bf5":1,"td-c1ce6251245b44bf":0,"td-978aefc05c58c173":1,"td-ff8f149aff059a08":0,"td-0edfbec00848d74d":0,"td-1c501bb38b935a7a":2,"td-913bc03ec307e1c9":2,"td-c740693363886202":2,"td-ffce718e547130c0":2,"td-d9873e064b365827":0,"td-5a7d44952b043b37":1,"td-463df412fcf8ea30":1,"td-c77198479024dbcc":1,"td-d01a4ddc0b30e628":0,"td-d6e837cfb811b8d9":0,"td-2cfe056e1c96fe5f":2,"td-011d8fdcc2c24132":0,"td-2bb4f95ff2df9b2a":0,"td-c009dd0512362578":1,"td-8483771a8a17ff8f":0,"td-a2390716241c45c4":1,"td-ca41cef963e1e363":0,"td-71d5fe088bae2a75":1,"td-8f3245540e45edb8":2,"td-f59a41419218d9df":1,"td-af4aed1f88fedcdb":0,"td-b905812aca250445":1,"td-395193a02646619b":1,"td-d5085432f68cd383":1,"td-45707de60e9a5c1c":2,"td-ea0161f96c0314b6":1,"td-e360f11d77795411":1,"td-c53d714ea967dcae":2,"td-ed6e7d5bc7930604":0,"td-ecf45966c69073aa":2,"td-87dbdf19dc0f7487":0,"td-40ef5a2fb1167d7a":1,"td-f42118a999a218a1":2,"td-cbf9527489fa4ed5":0,"td-5ad861ddeefa3d7e":2,"td-e82331f322f7ea99":2,"td-761ba55e08627ebf":2,"td-d86267a186c653f9":2,"td-83b821661bb37ca8":0,"td-b1939685ea4cd538":2,"td-3b7f8b624e915897":0,"td-3535807d7257c90e":2,"td-1637d1f8394e10a7":0,"td-c2646cc86e62afdf":2,"td-a40f48e3f1cb1b8e":2,"td-806422fe9b3c046d":0,"td-afe32899a03522cb":0,"td-ff2b79e557b7ec77":2,"td-56c6c311aa556ff2":0,"td-2e847958ac295071":0,"td-a3de28a810b915a3":2,"td-0afc44e2c755b010":0,"td-c7bffb88d996bffd":2,"td-c6b210470549d502":1,"td-6c0e5540350d7a37":0,"td-8fa977d24bbf0b15":0,"td-2108efd81ccaa045":2,"td-4fae4d602caf0328":2,"td-85a9ca8c17a8c8a6":0,"td-314468d64f4b3b6c":1,"td-ea546f16b8ea6182":0,"td-def1a60c5ad091ff":1,"td-0f8666bb06f26bff":2,"td-10f1797344cc997d":2,"td-150002ebb8a90dd2":2,"td-d896bcce8355e60c":0,"td-104e63f8a7e300e7":0,"td-b25717c52c785305":0,"td-67e4432a2042d1df":0,"td-cc4575e69f769916":0,"td-7329366d3934ef55":1,"td-67406d601be5928e":1,"td-f6fa7deaffdfb367":1,"td-d0389d295468bc89":2,"td-861af54f72de981d":0,"td-e14aefcc5ae84aff":1,"td-553dab7399ca6e5d":1,"td-012faf6250a0fbbb":0,"td-e661b9dd3a729319":1,"td-d8397dbb1c7f46ea":0,"td-6a8c2fa21b049707":0,"td-efec34923e586cb5":2,"td-9aea37b9a655fcd5":0,"td-196a9c2df34d61c8":2,"td-32332af0174f635b":1,"td-d2cd34646cf859e3":2,"td-02f9033b0e22afc8":2,"td-ed47ce18cabda9e6":2,"td-ceebde212643e733":2,"td-799c4b46a1e7b1e7":1,"td-f083ddd881d17b24":1,"td-a2480993db5f1b9a":0,"td-76359a8e06be0b5c":3,"td-90a9b7f3f645aaf4":1,"td-00bb8d959236a584":0,"td-f37b139bf42a1089":1,"td-281addacfc076fbd":1,"td-ad5290370a34c72e":1,"td-fa456829731b086f":1,"td-7cca7c917910dd88":0,"td-6cea2614904a6020":2,"td-853111cc01d445e3":0,"td-3ed95a9ee383eb68":0,"td-b30a35c071dd4527":1,"td-4746304faa9d3eb7":1,"td-0cd73d5a8397e803":2,"td-a6843fb9d21cbf89":0,"td-fad16a3a73792a0e":0,"td-981377f21f4e2219":0,"td-29cfed2edef87774":0,"td-9ca2461803704007":1,"td-34279e30ebd3f4e4":0,"td-670f1d32ac8605c2":0,"td-4d92a408078a3edc":1,"td-7bb0e0fbb35a4221":1,"td-038042ed42577354":2,"td-e300e7e3ff42387a":0,"td-803f7f1b64db2f36":1,"td-82d438146911bd1a":2,"td-9f7b6c93e230501c":1,"td-a929b8cfb4e6e808":2,"td-9dc1434297e4e3ea":0,"td-e16799123a2001a4":2,"td-ab730c1e1a43ad2f":2,"td-b7d822e4ff697c90":2,"td-34c6fe9514966d7b":0,"td-cd71a13e176c9bac":1,"td-909dbaafeb665394":0,"td-7ad8b84bee9c76e8":1,"td-3adfb189acf949b0":0,"td-7fc469b27b7d5ea7":0,"td-f67c50fa7d73bfcf":1,"td-50723206f6651ff0":2,"td-9710c5022422b029":1,"td-ca3c8eee4df3aca4":0,"td-44ab2929a250a093":0,"td-4f44dfdba4c2a443":1,"td-fcea27768fcf8282":1,"td-15e3ff0f56f37c5f":1,"td-c5aa52e6b18161ce":0,"td-4b09bc3519ec6d74":0,"td-e347911bdf0675e8":1,"td-a1d148c399f95228":1,"td-98a15afd5df31d3b":2,"td-63b0ecf342f64ef7":1,"td-7d5eb35f45c7bda9":0,"td-c4942c7482d92f0b":2,"td-27a538cfb90affc4":2,"td-c8026f0ebc5ef95c":1,"td-f191cfe31920e712":2,"td-e4e6f36eab76c391":0,"td-d7646409f1d0ae7c":2,"td-ffaceed5bf4777a5":0,"td-c0c837542a763a61":2,"td-1f64073d34fff24c":0,"td-e659405e1a3eddb4":0,"td-fb605e3946074f5b":2,"td-cc5088d4073250cd":0,"td-a7be13aa37598341":2,"td-d087af4ecdbe4998":1,"td-ba10a242c442fdb2":0,"td-68fe57cae8522d27":2,"td-8c2b44a27eb0705d":1,"td-0278c3f62191c190":1,"td-e0b1a622282b893e":2,"td-a0e1e3256e38719f":1,"td-fca23cf57fcab237":2,"td-e8198ed757ae1e32":2,"td-7d53df77225b8d7d":1,"td-ee19d43eb919be66":1,"td-ccf3b16e1dadaa42":1,"td-a1d3d567ab7ce4b1":0,"td-8c5ff19166602cb7":2,"td-d7456b8605629832":0,"td-1be3d364f9a52056":2,"td-6ea66a7e3773c32b":1,"td-9e54eef1dd555c9b":2,"td-f67fa51a21dd2ed3":2,"td-66e052deac169238":2,"td-2c6b35b719faea2b":0,"td-13b16256e0f8350d":0,"td-33760dca3005086a":2,"td-f64b74b73b314dbf":0,"td-11c18ff97dd295bd":0,"td-85fc16a25fa73180":1,"td-3216485c2544bb7d":0,"td-fc52d93be289d5bc":0,"td-04b45d574d7d61da":0,"td-4ea201c12c2976ad":1,"td-4d9b474d4634b01e":1,"td-534694032c19d202":1,"td-687c24034eab8eb2":1,"td-3d9e8d6ee01cada7":1,"td-89c3336fc115433c":0,"td-7a8b87a7dbe1dd83":2,"td-06aa37898076e768":1,"td-627a17ca3f7dcd7d":2,"td-46c921d1ccce1edb":1,"td-162ea1c8298f811a":0,"td-7830858f30f7d55f":2,"td-52b1e4294d4310bc":0,"td-a7db2a4083aa85c9":1,"td-2b3bf8f838b47de2":2,"td-794ec991b643dd90":0,"td-d3a0ac9d0ba78b95":2,"td-8ba4e40fd11d2411":0,"td-08e57d6b1f65b1aa":0,"td-3fdb83abfff3df5c":2,"td-b9c6182c329c77e7":1,"td-f5ef5dbd99ac8a61":2,"td-ea8893922295574a":2,"td-be9b9a3c875361cb":2,"td-c8b37d238e4ed0b2":1,"td-fe09f88e9affabb0":1,"td-fc022a2febf3968f":1,"td-a1ab69a91c03f2cf":0,"td-ac03521851e4c2fb":1,"td-05eed66cb45cd6eb":2,"td-fbe99b2122a2778a":0,"td-d9d84433e3bf8964":2,"td-0c568550d58b101e":2,"td-43818279f68aa97a":1,"td-789574d26ae3b9ba":1,"td-e38f0e03f0a6980f":2,"td-c86305cf22fdaf02":0,"td-649a074ad3152160":1,"td-a0fc22e652cfee96":1,"td-1d0528ff0eca4c54":1,"td-bee077013f92e8b6":0,"td-fb46f0a475c38e16":2,"td-b4834b7b586b31fa":1,"td-86ab4946966879c4":0,"td-b942073def511e3e":1,"td-c59f35d94e4a1881":0,"td-ce889e7ffa958278":1,"td-be6d02d4141c2c36":2,"td-412893622f218122":0,"td-179dad97f4b33d7a":0,"td-3f7cfb793f1ba347":1,"td-fe2c8320ceee4fa2":1,"td-e81144e588114705":0,"td-ca7fd6e36c1c7415":2,"td-e5c1beacd7f631ad":1,"td-91f7de8f1e676ef9":0,"td-38fdeb8ff296ead5":1,"td-bad0e9333d329647":2,"td-1f542ab39a9dc888":2,"td-463481be3ef51a66":2,"td-16d04003a104a21b":2,"td-bcdd7f01e24fcb67":1,"td-81560c4ddf654318":0,"td-7ad4cdaa6d1c8ba1":0,"td-b38261ac4fd5a885":2,"td-d0f51b1c917b4bc1":1,"td-477c414fcca5e9b0":0,"td-7d996de6cafbf8a8":0,"td-dafef0975287dcc8":0,"td-0bc7e67c191ee348":2,"td-aa318bd83b7b8b79":1,"td-8bad7cbfd5299770":0,"td-3bdcee056da650f0":0,"td-46231e79522a208a":1,"td-ac00dfe5aa22e8ca":2,"td-b09988a7cdc64745":1,"td-fa0efc3c9156ab8a":1,"td-e150d76aec31981f":1,"td-07f5693db25b7b1f":1,"td-53d743727b51cd21":0,"td-3b29e3a5d43d3a33":1,"td-24a3c27f33d3ae92":0,"td-1c0f172de8c7b062":0,"td-9742d75609ad3155":1,"td-2a3a58f212b49bb1":0,"td-c2b9e8cd47b366f7":1,"td-0c1bdc42802d772f":0,"td-cc019329751af678":2,"td-891d9e61198ec1e8":1,"td-fba6a9aeb3c714ba":1,"td-f72cfbf2e6a7caf1":1,"td-8c0d86569f09fae5":2,"td-e1edeaed1bf42a0e":2,"td-3e0ef714bf378b47":2,"td-d4ff9f030c7b3311":0,"td-5bc47d51d24f52cf":1,"td-fc814bb8c2b7bcbc":0,"td-92ff6444c123b9e5":1,"td-4ca467d05d13b55d":2,"td-9745109ed2a928f4":0,"td-e111c3754a62e19a":0,"td-711e40b3e7b1d16e":0,"td-52fe6a4f1880f5d4":2,"td-e4e8641c678668b7":0,"td-48017653b2684adf":2,"td-0d8ea90cf5203eec":2,"td-d4185bc0080584b6":2,"td-217491a779eaacb2":0,"td-6c5327aa3cd47d75":0,"td-798c445b02b935db":1,"td-e7b67dd21491fa42":1,"td-cbad385b17922c11":0,"td-258377b80c2f9f09":1,"td-007b894b88937960":0,"td-2f74d6c3aff7493f":0,"td-f8f8c82878d31e9b":0,"td-a80bfab8dabe5065":2,"td-8f348be81d1a616e":0,"td-a3d1b66407695232":1,"td-51eaf434837ccd97":2,"td-7e979ba69cf872aa":1,"td-c5fdf09f2d8543ae":1,"td-40fd59b5d795eede":2,"td-7699fc923f97e5d6":0,"td-0ccd84224ae0db6d":0,"td-ca2a49f1c9b0a5bc":1,"td-36a9310888c5eca8":1,"td-873939e88eb8814d":0,"td-5b48ff5a5edf7292":1,"td-5d7f956d97217be6":2,"td-4836e6fdb7c7fc68":1,"td-cdc3794aed6900d2":2,"td-2d0cd7fae35ccf88":1,"td-8551675d531b54c6":2,"td-99c7ee19e2e990bb":2,"td-3aa0b801af748a23":1,"td-860ba558635bd3c7":2,"td-ebbda6898a4de1d4":2,"td-e06e203bdd1ec648":0,"td-d737f2bb211401f8":0,"td-771fc7e822847e4d":0,"td-6aa657d9bf6a6547":2,"td-10b7c798ae7be0cb":1,"td-2bcef36ad2d6a7c4":1,"td-836b4c95df72c6a3":1,"td-778a643eeacad862":0,"td-7c5b14bdeb388143":1,"td-89fae98b7222c4bb":2,"td-d568273e3c262fd2":1,"td-7bce7814a66c1d1c":1,"td-c2c2f2add9a0e3c4":2,"td-2ca6a660ae54d415":1,"td-3c48513779d29761":1,"td-e1afdb886f23a547":0,"td-83fa3ccde597ec07":0,"td-023ad6f94c3e4b10":1,"td-04d9942cfa3e7562":0,"td-1b163c12d92e1377":2,"td-3d59109e69ac1911":0,"td-2aa9a11b838922b3":1,"td-00cacfde5e96236a":2,"td-e76616b393502037":0,"td-9661e7c4f7b32971":0,"td-1b40bd2a2ce98ca4":0,"td-de7dee772616d9a5":0,"td-2fc8d5275fbfda64":1,"td-c9839f1d71902151":0,"td-6a86c0784dd9d27e":2,"td-ad8851af2337d3db":1,"td-5c40f70b3f7c9d20":2,"td-a5428e3b5e0c5407":2,"td-90b619efe4b45242":1,"td-ace54b1713257a17":1,"td-653e432ab483a9b2":1,"td-81212e9c490bef4c":1,"td-c3b0d4c44dd8efa8":1,"td-92210c07f76a4834":2,"td-dac96afd31fc54e9":1,"td-35c71bc17df35a69":1,"td-5c507017b542a6d2":1,"td-5429cd3c3373091c":1,"td-9d7055a9751690b2":0,"td-e3e4cea609a46afb":1,"td-21143296e8b717a7":0,"td-6dc5936d720736af":1,"td-5ad2a1bc909c87b7":0,"td-433ec5da7c489fd8":1,"td-10b48136090f42fb":1,"td-9a36189d73c4955e":2,"td-ebbda8118feb2bb6":0,"td-4258cab9c7c7d9c1":2,"td-3230e5dc3b6f3c09":2,"td-93085e4cce801965":1,"td-b5b35543a807f20b":1,"td-597a5e200b1740a6":2,"td-d7792eea182536bc":2,"td-c778256c3986e76a":0,"td-5c21609f72d5af11":2,"td-492b890f649c57c9":1,"td-0017cf83c5279c32":1,"td-4456005847b15a35":2,"td-813a1882ddb2bf20":1,"td-c94d05ef13f51e60":0,"td-2dfb4247f67b4118":1,"td-d7cc353c5930c71b":0,"td-2d634222c59ff875":1,"td-bbf4a7ae5cf03177":1,"td-0467d4af20c2ffd7":1,"td-2aaabeab0e817ead":0,"td-f7b374bf123df2ea":1,"td-1377f563aca3d32f":1,"td-b54064b7218778fe":1,"td-f933d8fe8e6d3c59":0,"td-30bc1e10e9128f32":1,"td-d720ca8e242b58c6":0,"td-252e3d9bc17704e6":0,"td-896ed92da7bf951d":1,"td-7667868052a7a3c9":2,"td-be8b9df319e4b455":2,"td-3208670a441ab7ba":2,"td-ab6a8e007d23058a":1,"td-a96d30be9b101010":0,"td-6b5d174cafda5401":0,"td-bfc04ec45e55ed01":0,"td-338c67d7b8f0e4bf":1,"td-92eadc81736a0cd9":0,"td-6e5d2377f85bd3b6":2,"td-fef1114f2d1a5bf5":1,"td-c7e9676985ecb179":1,"td-7a8a82f065db7a0b":1,"td-bf3cf6c9fbb2ad8b":2,"td-4369b336d7d9bbca":0,"td-3d57f13ed3904e10":2,"td-cf0c365f5bd74757":0,"td-eb14d82ec4e6f724":1,"td-2f38af3de53b1945":1,"td-f9774f3db344486e":0,"td-657014bd95ddda23":1,"td-088f0e331cc42f70":0,"td-9c7a3449ba24d48e":0,"td-4e33993dd398bd3c":1,"td-ae444856b29b928b":0,"td-eb77ec26e5fc9464":0,"td-6f77d1db546cdd33":0,"td-731140284eac4aca":1,"td-2a6d9832d30c9c85":1,"td-3f14881339884348":2,"td-e574e9041f36a777":3,"td-e09f09c3425184c9":1,"td-df1918f971605b3f":1,"td-1822c1011a4b822a":2,"td-dee40326fcfa7d01":1,"td-40a84758f88a92cf":2,"td-863634f9c3436e88":0,"td-209b552bda702ca8":1,"td-f3d85052128ed94c":2,"td-c1f3904ceb57d559":0,"td-9bcd21944d861455":1,"td-5adee3f41aae4095":1,"td-b8cc3fec3faf7ac9":1,"td-1dee49903e510860":2,"td-01095e4ab91f5d9d":0,"td-46356516f4d838e6":0,"td-3b9a38eb59d796de":2,"td-f2df119e8697e79b":2,"td-c8a4f54f4060cac9":0,"td-1bae8e689172194f":0,"td-34405d46cb25925b":2,"td-192a235885f7a1d3":0,"td-4d2c7bdf05c91721":0,"td-58515f7da1de56b6":1,"td-d7a25dcc3ce6d5ea":1,"td-aa4b524458bb36bf":3,"td-b0ec5d042f96dc96":2,"td-6827f1741c1e5db1":2,"td-5078657985d57c1b":2,"td-15218e111b78d27f":3,"td-8120e932a8e5bef7":1,"td-fad3032d33c17e73":0,"td-813da1798544f6ad":0,"td-5960bb5afe064cdf":2,"td-7364ce0c29bd6e8b":2,"td-e9b9808565944d55":0,"td-0228cbccc5c1c27b":1,"td-a4543610765912dc":1,"td-5157318eecebe9f0":1,"td-a77adac4a005781d":2,"td-f0c4a0294ef34358":2,"td-d861ae5b500ca91e":1,"td-bcf036dffa050a0a":2,"td-ccb5bf0833bca3b1":1,"td-019bf8d6b2282309":0,"td-e4331de5ccc56153":0,"td-abc08cbe09ae3572":2,"td-64bb7014a82082b2":3,"td-1122b93831a8f52f":2,"td-a070bcda3aaa1dfa":0,"td-ca91bbb270b6db38":0,"td-9aa55b13a75c35b8":0,"td-e61153d35bbf4a80":0,"td-275b106ec0966102":2,"td-1815962488d88eb4":0,"td-2cb73d9060b481bb":0,"td-98e06e17c0feb6ef":1,"td-f6db4e66f0936bb9":2,"td-ae53b7c254b2aa74":3,"td-57245aaea3afe34c":0,"td-d750fcc71b6694a7":1,"td-bdc56f7b7a27811c":0,"td-fa54930a5c37b12a":3,"td-32169ef931a1a5d7":0,"td-db9dc23547aee324":1,"td-4046ea351a47e279":2,"td-733c53b4d7d396cf":1,"td-611025cdde0afeea":2,"td-6454a92dafef2757":1,"td-90c8f6a463ce237b":0,"td-5684206e60541069":0,"td-7084c26a5464d51f":1,"td-d30af076b0dc85cc":1,"td-c7f79eba2a89f6c8":1,"td-9e52063d6332dd4b":1,"td-6f00156cec078cc0":0,"td-7e75d2be0fdf57c0":2,"td-3f9d577dd1ec176e":0,"td-23fb5f18d761e57b":0,"td-ea21fcaa9c160212":1,"td-b2957fcf2ffbf9b8":0,"td-1263f8820673262a":0,"td-6d997f372602523c":1,"td-e2302c9b5b32fee9":0,"td-ac95e223bc6466fa":2,"td-76ba276527159e50":0,"td-a10ca50ab2f6eaf1":1,"td-68fe958c8cfdc1fc":1,"td-f85b580b81c1ad92":0,"td-0886c6327c6ac83c":0,"td-10f190491a7f88be":2,"td-86e6a9e2bb40ed5c":2,"td-8c3492aee1e46a1c":2,"td-0936975dfada3f06":1,"td-54d030d8765ff88a":1,"td-30f9844a42d13599":1,"td-c791e12c31e3f373":2,"td-da49d2ad7da21ca5":0,"td-8774846a74b3e7d3":0,"td-70e53b64cd6c4b14":2,"td-bb0dca3f3c22b142":0,"td-3af9235f72896437":0,"td-7be4282266244409":1,"td-52d4a5710b623658":2,"td-89003fc72620a0af":0,"td-650c95cd3ca7d4d6":1,"td-58aa05763624a5dc":1,"td-39803b60a86caf8d":0,"td-26ef51b096890460":0,"td-4a6ac8854292d75f":2,"td-9d0e09f160e88f84":1,"td-5a987c12f8ab17b0":1,"td-aa0f5253cf5f5762":0,"td-d6bca102359dff01":0,"td-4a943ab41b221358":0,"td-f402903a6e0f1ddf":1,"td-d6e1e35d183a4b23":2,"td-77b70fa65dd1396c":2,"td-41c5d9a28f95f5a1":1,"td-4b12831871086e62":2,"td-308d7f6c9bc11788":0,"td-0eb693b3d0053524":3,"td-e0d63525fc5f4605":1,"td-b4d7c41baea70ea2":0,"td-39fe262209437c7e":0,"td-3663591aae8c5baf":2,"td-8a643d3092a9ffa6":0,"td-9e4a06a796f7a38c":1,"td-9e4f30ae25797b51":0,"td-f54099ad7da00c95":1,"td-068cda3b7b1825f8":0,"td-bedf883c1db38e58":0,"td-fc8fed68b7c4d5d8":2,"td-2a3eaee204b5d9dc":2,"td-d06c76d0ea863a5c":0,"td-5c86cfab79b62e50":0,"td-a858b4126c1bdcb0":1,"td-f9aa7a29c2987f76":1,"td-6cc8519b91584e8b":3,"td-056ed907bf70293e":0,"td-28478dc6a693227c":2,"td-294a8eb8778c1014":0,"td-9cd27074ee268745":0,"td-21293b941d8dbdfa":2,"td-a203923602d9b815":1,"td-cc14c57476902e4e":2,"td-55a6047a8aba480a":1,"td-969848dbb912f7aa":0,"td-f33f8a6e4f80165e":1,"td-4b2065115c4272df":0,"td-288e9ce013881af0":1,"td-c9f491c62a462500":1,"td-cb0dd25fe7141355":1,"td-2683f2c2954f13fc":0,"td-e1af3a40c36c352c":2,"td-62f30fcd050afdcb":0,"td-381689a4318414a4":0,"td-8102cdb778465cdc":2,"td-459adbf58f5c8ff8":2,"td-1b4cc02579dec181":0,"td-5509ad8218d32120":2,"td-4bff30aeb9088e2c":1,"td-ebc7469daaac38dd":0,"td-95ee681724ed87aa":2,"td-3ff3f72065687122":0,"td-6d302628a9978844":0,"td-c01fbc583ca0f0a3":2,"td-bed9a6086202aeb5":0,"td-e2f6becd8303f5a0":0,"td-08940b32ea85575c":1,"td-3e2e668051d89102":1,"td-20a77a65c1477b06":0,"td-b60fc76a782af7b7":2,"td-05190c4eeb505f98":2,"td-a1474acce8836713":0,"td-6fdaeb356668b5c0":2,"td-59a8d91861de10f2":1,"td-b796cec4a62f7a3a":0,"td-f08cb3820930065d":2,"td-d91aedb5e47ae263":1,"td-c4b64fbcbd10427f":1,"td-9cdf98df3e748a56":0,"td-825bf131abbb084b":0,"td-740a35ea13faf6f4":1,"td-e975410041ad3c33":0,"td-57a543a979e23a67":0,"td-57cab7185984f2bb":2,"td-9cf7e567805d8566":0,"td-fb1df1a24e3f6a12":2,"td-0c57dc312b493506":0,"td-4886675ccf0b5e04":0,"td-af7aaaa38d0f1347":3,"td-ccea0dc013d38fc0":1,"td-43e90dd0351f7b7b":2,"td-880f886245d6f8dd":3,"td-4032e7fe20c72a96":0,"td-c0bfb3ce5852f139":1,"td-874a61f53ec57420":0,"td-a0af3b0122681199":2,"td-3bdf8f84d6055c05":1,"td-5fa74eab1bc6347e":1,"td-a2d3ac6af18bbe9c":1,"td-e366678caae1229f":0,"td-0dcebd5ecb44fb25":0,"td-02765cb1b735388b":3,"td-e7202ce86d9303a4":0,"td-1e9db79b9d7bf48d":2,"td-94a5a86f1f5cd1cd":0,"td-ed773a8632a9cb24":1,"td-ff8c30057e748e1e":1,"td-d3b8655131ca98af":1,"td-cc36f808d859bd6b":0,"td-ecf2974e5a30f5a6":0,"td-50a1901156206fb6":1,"td-b9cb09081b85cd83":1,"td-3b4d584a8c2936a6":0,"td-8d2077743cdc84a7":1,"td-52b70b80d01500f1":1,"td-a7e4a647e8734aae":2,"td-f835ae66dff4184e":1,"td-0781df2809dfe64a":1,"td-4c4c006a1c9f4752":1,"td-8a5afe89bbd4ed1e":2,"td-1b671fb831787865":0,"td-f59fbf0638888774":2,"td-710bb03f6e214bce":0,"td-4174a44bb245f083":2,"td-949912309912368b":0,"td-ead6916625625b14":0,"td-b6d2f9c35960a85a":0,"td-34679152a0b3ab34":1,"td-3066886b76e368b1":0,"td-a173acf8c5191aa1":1,"td-3a72c6cc389cc0dd":1,"td-03b5571a3c4a8c2c":0,"td-3d587865addf3fe1":0,"td-26e4d9090e3df015":1,"td-a3e386117cc198a1":0,"td-076953fc3420e580":0,"td-d2db3c9c1b5f7044":0,"td-33272132bb61c35c":2,"td-975f9cc434944a24":2,"td-f4f00a672502b17d":1,"td-dc471625107c5ff4":2,"td-abd4c05ddf05f0ae":0,"td-2ed5ffc78f003e7f":1,"td-057203dc2ea72210":1,"td-3a99c35293cf1e70":2,"td-faf08cc13163f5ee":1,"td-fe2403f25e8f398e":2,"td-1d73d501a413a7a3":0,"td-4e9bed7bf0a6a2b2":2,"td-7571b6b02f670a0f":1,"td-fbe2b640472f7748":2,"td-987cce0b7c864eaf":1,"td-a1dc5da8fa16908e":0,"td-ee9ac76873cf53f8":1,"td-3c0a3ce9acfc1191":0,"td-6a20f4d051ee804e":0,"td-140037a44f65267c":2,"td-3dfd6c4a610121bd":1,"td-92c138b84412fa98":1,"td-18dbea3486120306":1,"td-3dd93c516a24c3ad":0,"td-1518635c3244319a":2,"td-ef924bcfc260d5cb":1,"td-861742555f96e43d":0,"td-e38573160a8daafc":1,"td-52653327778f39a2":1,"td-e0dc39a43cc030aa":2,"td-75b6e89e1d5fe85d":2,"td-b7711af0023c3d6b":2,"td-4ac3f30ecc234ec5":0,"td-ece3b05447b8e4ac":0,"td-66a1385f35c6f636":1,"td-70d36d6c24bc09ce":0,"td-6b0a294535855c04":1,"td-f17c2a657dfd7690":0,"td-92e0daadad448313":2,"td-c76710326fc9cd64":1,"td-a3a92522b648f8e3":1,"td-3c71256a23fcc807":0,"td-254b170bd46e32c3":2,"td-444dd3a08ae9d9a2":3,"td-3755eec3200c74db":2,"td-0cbcd78e4c71b14c":0,"td-17455029fb9994a3":1,"td-13d11d8e647cd205":2,"td-a4221c6c12c69f83":0,"td-ccdc7d45ea6112d0":1,"td-160cd05b00add08a":1,"td-6afe032ce8b94aee":1,"td-67b0e6a35a26c920":2,"td-9d303b8a8a932b29":0,"td-7e44c35174ab441a":2,"td-8584ecbb1ea76935":1,"td-b587b63df4da070f":0,"td-98eca35b42cbc231":1,"td-818d0e5ffae3c30d":2,"td-fa5278e9649e1dbf":2,"td-7df41c7375557632":0,"td-ac7727ac09d676fa":2,"td-9faf7e5a6d8c908b":0,"td-a66acfb43c1ee860":2,"td-bef91dfb35fb8c49":0,"td-ab6b7a46ef06eda6":0,"td-ba19e9c3d5f49882":3,"td-30655f8381e165a7":2,"td-148dc91315a41740":0,"td-699b04ddcfc7b091":0,"td-1a66a8956d55f799":0,"td-f11563405eba402a":0,"td-449f9c51991247e5":0,"td-7eca3153bc090301":1,"td-20d6191328cb14fe":0,"td-4f24eef7b2a8c619":0,"td-04deca22fc155b32":2,"td-f8811943d33b4826":0,"td-13d2dd791474bc7c":0,"td-8f3e664806eaf298":0,"td-3f24994aea43b326":0,"td-ac9085d7bd0fc3c4":0,"td-7a3a96da6228654e":0,"td-780dd09ad3d0355f":2,"td-a80dfdafbe6b8ba2":0,"td-920f640ac850127e":2,"td-e334b41ca0fd9d3e":0,"td-f4e306ad1825ba63":2,"td-4d2028e58dc82761":0,"td-db61df10d167c6e7":2,"td-7321d46098d269fe":2,"td-92f82bde0fae1507":1,"td-71d3e5f3bf8dfde0":0,"td-ebaa2b597724524b":0,"td-61a71505d4679a96":1,"td-148007dc34647d07":1,"td-860174276b187dce":0,"td-9688977fa7cb7cfa":1,"td-9ab1d719fe84ed76":2,"td-b9cf2aeba438c3e2":1,"td-38fe0892bdbe52c5":2,"td-65bba1ba43327025":1,"td-03394d374b5637c0":1,"td-ec82b9dbd51b79e0":0,"td-d4d98ef8a86995ed":1,"td-af3a014ba3cab367":0,"td-0d5adfc65d513ba9":0,"td-15ca919efa9c1ea6":0,"td-70a25f147dca7027":0,"td-bc9ccbb685ed9354":2,"td-f40a6f52c8444544":1,"td-1502ecb4b8e185ac":2,"td-fa7ba98cf8f6b933":1,"td-7aedb331d171509d":0,"td-ec0e4a6aee23b503":1,"td-8a39991cfdc33fed":2,"td-974c60bb000c1fcf":2,"td-2d65ce439b3d1017":0,"td-d5f9be57e7d4b0f4":2,"td-dfb16ec885b06499":2,"td-17669f3ac535b00a":1,"td-b8e9c73bb2920e91":2,"td-44f681b865a10526":2,"td-bc79196c0cad4966":1,"td-2f1d6e76ecfbc3a0":1,"td-1a11204d9248c0db":0,"td-51f8e7e6a8b24e9d":0,"td-ea51e79429507b7d":2,"td-caa5d80cd42bfabd":0,"td-233b3874f3ad4e25":1,"td-50b6ceeaf4287e54":1,"td-a1cf269663c0aa65":0,"td-9ac93d211773169a":3,"td-90bcd1584b831ed2":1,"td-9febcedb3c57ec93":0,"td-f7035c0c1173edf0":1,"td-9f2e1b470ef1b5ce":0,"td-c7c5c286676a36d1":0,"td-1a86e6602da9cfdb":2,"td-e151d2d5cc182380":0,"td-9a6f6268100dff36":0,"td-3491ae7033d28d5b":1,"td-92956c0550509884":2,"td-ff72fc2b5573c5ec":0,"td-ac7363feb22396ec":2,"td-e96e41aaef4cac90":1,"td-222be96d05403b25":0,"td-60cf5a891de68d2e":1,"td-eb4cc30a956686c2":2,"td-e7e2d46a196a9c8f":2,"td-44b1d1dc0ae64be4":2,"td-64292104172a42ee":2,"td-285e22c6ea088b9b":0,"td-790616c1231f2497":0,"td-a5dfb83ac3147191":0,"td-7c86033c93c73056":2,"td-1e27651ac4ea5fe5":2,"td-1ae8ed837892b76f":1,"td-f5bd2219d66921b9":0,"td-6652dad03ff5ed4b":0,"td-313c1c50dd1bcd9a":1,"td-f00d08f202c9c020":2,"td-c68b8612c5200a98":0,"td-d21a06552bb13cd9":2,"td-a83dc15124027b8e":1,"td-5c1010f6aa719435":1,"td-611510bced7e72a4":0,"td-08c5cf60d2a04a02":0,"td-a1a08f1670c93723":2,"td-b6bbef45cafbf020":2,"td-89cd674c82c573f4":2,"td-5e2101f75e065268":0,"td-6199dd3c83c3e840":1,"td-69dbc9a8501e90d8":2,"td-4d54297e87d26a79":2,"td-65fe93de3f132e31":1,"td-05ff26ae2de10914":2,"td-8be856f773cf1700":2,"td-abaa3e0e27cdacab":1,"td-8c46602d9fe59f1c":2,"td-df77aa5f36ef169f":1,"td-5fe9fedc30be238c":2,"td-9aef8b5390ea05a2":2,"td-1dd1c1acef172bdb":0,"td-a6f4a452ad37e652":1,"td-3a71f2eb7259b532":1,"td-259f4d84ab91ed28":0,"td-9a9ede4175936a41":0,"td-d577b2e75461f5c5":0,"td-85576ea3dfcf21d3":0,"td-970e9dd024fab9d2":2,"td-70a3e38089a0a95f":1,"td-b4cd9fa632e59f84":2,"td-6ae84c92db52f31f":1,"td-0ab1cf18b7775bad":0,"td-e2d4c008a500d372":1,"td-334df9f56eac8090":1,"td-713a17a20baa61a3":2,"td-ba615a26e1b155b4":0,"td-9a810ae2b72c7fc2":2,"td-2a7b56175631c398":1,"td-1a3cede82f3d3fd8":2,"td-f6bd54677d87e65e":2,"td-69bc565f2df718fe":0,"td-f4c7dbe6a32c16a6":0,"td-4cc5bfa139ba8d71":0,"td-81fad65f03d543c9":1,"td-33071dd784d3993c":2,"td-76a6b44066cf62a3":1,"td-d3418af44180b0db":0,"td-0610e9b0d0367b9f":1,"td-c6d98512797fb302":1,"td-b26780cbadf2e7fb":0,"td-337462e8684b2689":2,"td-0a9845e8a9dc5b0c":2,"td-71f2149b5982e467":1,"td-562615f09d86541e":0,"td-26fc86c68f9620db":2,"td-0a96a816313fe8af":2,"td-148d70cc87126039":0,"td-0e99ab63850470ac":0,"td-750ebd98c6125bb8":2,"td-0b2373355341f762":1,"td-d548576d4a001a29":2,"td-791b2c8c4d507c2b":0,"td-ea5aacbb96ee7cbd":2,"td-8c78fe5b9936488c":1,"td-743d781adc55be21":1,"td-04de4a87737e77de":1,"td-c57987fbdbb80690":2,"td-45093edeca0204bc":0,"td-a436466b481525f9":2,"td-d1c86c21c792d742":1,"td-280622325f2b9325":1,"td-16c222a8c6383cd1":0,"td-657590d2ce729762":2,"td-2f253641301bbbe4":0,"td-ab00128d0c1f400e":2,"td-23ca69e0211aa11f":1,"td-953b20a1b6396584":0,"td-efbb47aca7543b54":1,"td-3bb81808de779aeb":0,"td-00ffd65d0db71329":1,"td-99ddfe4b48f394ad":2,"td-bfb32d02258fad55":2,"td-2c35ef650439db2b":1,"td-78188486c7b021e0":2,"td-4cc1d6e9f8574bb5":2,"td-ed0f934e959cf5a2":3,"td-ce81ce3aa0d5bf93":0,"td-bca97160f4e1211f":2,"td-ad513b398559cdb3":0,"td-acdf033d2b42afe0":2,"td-04afe1e8d0e1f4fc":0,"td-8377fa0743092ca2":2,"td-e7f6210604cc29de":0,"td-31d44583de9e9ad7":0,"td-9603fd98211321c0":3,"td-7d878a8b4ae12c03":0,"td-06497409b71367bb":0,"td-a0e2e97a343708c9":1,"td-27934066c501f1b5":0,"td-2ea6c410c2b82e4a":1,"td-4ebde9d447f034ca":1,"td-79d2a8fd08ad2b11":0,"td-0a12fe0a2206fddd":2,"td-31bbe05d43158cd2":0,"td-e04979335c74ad0f":1,"td-2bea671139c72dae":0,"td-88f7d9080f5b37ab":0,"td-dea700646492a3ca":2,"td-5cf56e2c0dcc5429":2,"td-055a8cf3f6f640eb":2,"td-610564f6196bb98c":1,"td-680ce38047bf1f29":1,"td-eaac0f63f94a9432":1,"td-5b924afd78725d96":1,"td-8f43ab9f77668ec4":0,"td-568891f6ac2cd7f9":0,"td-183f00f483d3844e":2,"td-3f4b37a27d36bd0b":1,"td-1e05a86feefed109":1,"td-a89d24becd08de13":1,"td-fd954f9e14dd26e7":1,"td-f647369f1611743a":1,"td-d04b31701fb0d212":1,"td-62eed6acf0ba7bf7":0,"td-e7a05c63aea4c261":0,"td-c3f634cb54bb8167":1,"td-c073d81eedc07dba":0,"td-8d39e73f4184c510":2,"td-31bfe758544a5e92":0,"td-2e9f27c08996a3fe":2,"td-7ef3328a6a20c2f8":1,"td-a6db480094950db2":1,"td-d4f3f587d2863422":2,"td-68381de76fccfac1":0,"td-8d944e2bc0c88915":0,"td-c7a11e9a55de2b14":0,"td-693df8ab8c7e0118":2,"td-0a8b98108371e498":1,"td-2cac1b3799fc82ee":1,"td-629ae6ef0d8aacce":0,"td-ce197f9b448b47db":0,"td-405a6c1f6a35af91":0,"td-ffe97b5af2925c97":1,"td-e5638e9b34fc414a":2,"td-bd01db975efb826b":2,"td-38b17d3298ffafc3":1,"td-8366ff2f701172f7":0,"td-4619fbf60df9a4d4":1,"td-36317e77dfeed220":0,"td-dc9abaf09f06e978":0,"td-3711c35bc5ca39f8":0,"td-12eb235d42f16aba":2,"td-3c4f962c4bcd9d8f":3,"td-6908373237587692":0,"td-b1f870b22a16b379":2,"td-6e270dfc0c9473fa":2,"td-4ebfaa7eb1936075":1,"td-fcde0360c1c12a29":1,"td-065412e768292288":0,"td-5966fc69bac387ca":2,"td-aa043d5df8d1d1b5":2,"td-803fc6a868dac753":1,"td-0b18ca4bbff7641a":0,"td-fad7ed1294ead0dd":0,"td-f59d928d2a6bf925":0,"td-e98bdec696c824b1":0,"td-e5be41dca55bb3c6":0,"td-cfdfc9015d7c7450":1,"td-6fb15c4ae6cce6ec":1,"td-dd000a23892a8ee1":1,"td-3bf21f026a0146fa":2,"td-ff3248d453357999":0,"td-d1c92f7ac416d311":2,"td-b594f80be7583759":2,"td-89fe8468a0d2fb9d":0,"td-1d053b0775fb9cb1":2,"td-4b989475dea2dc6c":1,"td-762cb8e4da623514":2,"td-633a46e76a1d52e0":0,"td-86a673eba3a6db97":2,"td-5e8255b9e4c92f24":0,"td-52d277bee28b3ddb":2,"td-c71aebc1d00cbcd7":1,"td-be7fb34f246f6122":1,"td-73d595f31b4fa586":2,"td-474c856b49134b65":1,"td-bbe44961487740e8":2,"td-4058452213654e21":0,"td-38e8bce07b403ff2":1,"td-edaca1b3be0e9bb3":0,"td-e18aa373836908a0":0,"td-739f9bec0b6eba9f":0,"td-2650342e7154ba7f":2,"td-e4f543255a0262c0":2,"td-ce2e8217b814b328":0,"td-34ddaa06a20040b6":2,"td-bab1aa0cee3fb516":0,"td-45b181158f464f18":1,"td-cb009fc1ae4c378d":1,"td-d6d29d16b363ad86":1,"td-41fce47953bbc48b":1,"td-e41479db6686dded":2,"td-7b64c61e497e2a62":0,"td-8f46fd81b562f2cb":1,"td-6158f59a4ee58cdb":1,"td-8cb192710ace8f39":2,"td-0739a293556b8a98":1,"td-4c4161d8238d673d":1,"td-0bb28eb7a5e9a1bc":1,"td-e4ffbecefe00cfc9":0,"td-b53ef07c2544f431":1,"td-83c1735867853859":2,"td-d6222be441a5fc07":0,"td-f534c9f505afb18f":0,"td-ec7a4de480164a42":1,"td-c2c8b72e302ec730":0,"td-0f8dd11d44d73479":2,"td-03198a13ba54593c":0,"td-fbcf471c9812cbe5":0,"td-85ad99c25e01c623":1,"td-22b36f7c20be35e8":2,"td-993644dbf0e53df4":1,"td-9eac806b76bab018":0,"td-3dc065c813dbbc3f":0,"td-44517753ef7cb136":1,"td-76900f1bfd16c8d4":0,"td-dd4283ab73f3a08d":1,"td-d35b0efe21288fd5":1,"td-5815879bb861ce4e":2,"td-5cfc149ecdd0de9e":0,"td-833d75f6e0a79430":1,"td-7314d2e5309fad96":0,"td-0ff0e8175cc3e461":1,"td-fa37ec6d3a2bfc48":1,"td-141b7e9471f678b6":0,"td-5e0a11a6f7067982":1,"td-d55d8d2467c2be4e":0,"td-2006211eff567528":0,"td-939c29891d792759":0,"td-f07ff32bfb5dabc0":0,"td-917f24620278f109":2,"td-6dcefa35f8ca83f9":2,"td-d223bdb716df3b4f":1,"td-1fae8c6878037e30":0,"td-1ca7623a032e1eda":0,"td-10be74f3a386bed0":2,"td-7f5d8f1dab6bbae2":2,"td-4eedb1edfcc19c68":2,"td-871ffb90a71fadd8":1,"td-8fab900352d790cd":2,"td-30e815fe97293422":2,"td-0bbfeb155e2239ce":0,"td-1fc0e7076bb4cd66":1,"td-b6f8221f7b18a27f":0,"td-5dbb950c46fe3e7a":0,"td-c6e681b1968d02d9":2,"td-7296f34800d5e879":0,"td-adefa9965657c402":2,"td-f4ed61e31b0dacec":0,"td-557e25dbf713d0d8":2,"td-46df9bf268246145":1,"td-c5603fc95e821cba":0,"td-2de7234ae4444772":0,"td-0ad6582886d0cacb":3,"td-37f7671d3f322253":0,"td-4eff24bb30f861df":3,"td-cae7b9ad1b5517d0":1,"td-aa9fb48622d5dadc":0,"td-553f5a769a3e4d52":0,"td-77ecd589f76250f5":2,"td-6b853c478b5d3a1b":0,"td-2cbebc541f98c7a7":0,"td-3223ab722b84e5bc":2,"td-78e7771b8b46e11d":1,"td-44c50810ece00321":2,"td-6827bd51df2ae66a":1,"td-216667e21b7b04ab":2,"td-20d4e73921edc29a":2,"td-c6a4b7641ed0a350":2,"td-ed81c9e11d82fff8":2,"td-2774deaac550a7e2":0,"td-af340a6fb07becab":2,"td-06ec7e2087591218":0,"td-41fe8a4e10929e31":0,"td-b07d774e797273cf":0,"td-5c636c91cec405ee":0,"td-f34e6a3fb1f2eb73":0,"td-b44964b20bfc26cd":0,"td-2454b2ad73dd1d95":1,"td-0956a3c51cdb561a":1,"td-931996d058f86de6":1,"td-ab3da1ce85aae5bb":1,"td-f1922e78ef17682b":0,"td-460b08d71fd67389":1,"td-64ab048529aa19ea":0,"td-1509f561f2416598":0,"td-364e5f6525c75b81":1,"td-89ca4d69ab05513c":3,"td-d0f784a4b0a79ba7":0,"td-eaea120fe93f43de":1,"td-ec643a7e1a649c69":2,"td-708020b3563e1002":1,"td-7e121be6f06bf4af":1,"td-5afd0a2bafc103d0":0,"td-ad22c9c2f26be89a":0,"td-06bf3f5ca26693d5":1,"td-607fff534f1d9227":0,"td-135c4b377b60a31a":0,"td-8c5aad4323548c7d":2,"td-56ac41bfc60c2f18":2,"td-02c349d62aca8018":0,"td-cad4bc23d1d674be":1,"td-23ac23038188f89e":2,"td-491125da2c5d1052":1,"td-592b4869d116e3a8":2,"td-9c28ebb444f85172":1,"td-383bd6b6380d5cf0":1,"td-63f8b59f770b0c83":1,"td-eb2f8022907cb0a6":2,"td-d9a24c59a89e090d":0,"td-24eecb7fa3515ce9":0,"td-4c2cba7e92b505e0":0,"td-e03e1bf34af09da3":1,"td-5bc258df9e974813":1,"td-a1043f0ee629dcc1":2,"td-5b79ace09e74d850":2,"td-d9eec50b2bc0fde7":0,"td-cb78cef6a0a5df50":0,"td-0761eb3f5655d693":1,"td-89670d2539189160":0,"td-d833042536aa4a64":2,"td-7a4864ad61c1f309":0,"td-bbc807a3b96b52a8":2,"td-651bb47a5dd779c0":1,"td-4ba0bd1d6bc2d7d3":2,"td-c8e3e5b1fd27c0e3":1,"td-52a89b9cd7bd172e":0,"td-583542276a7627ba":1,"td-eae849462ac3e145":0,"td-1c2c49698b819246":0,"td-70c1615db1c3197a":0,"td-c7d0cd974cfc421a":0,"td-a1093793531ad85f":1,"td-f1a716a82314549d":0,"td-5ce139614d7d69be":1,"td-ea445b21110dda18":2,"td-8412cce305b7d75a":0,"td-e17c3d42ee3786e8":0,"td-ba3c3d9029edac78":1,"td-ccf696a66af8dcf4":2,"td-a295d66e3a7c2508":2,"td-0e1c8db8cf6ccea2":1,"td-1cdc949851c8ae40":0,"td-3c96682c61cd1b1b":1,"td-b0ddcb0bf2b1e7f0":2,"td-fbaa85af84bd9d90":0,"td-d3d8643458538368":1,"td-b7c7a16ff8dec80c":2,"td-8729796f3088836d":1,"td-9db5632500d8aacc":1,"td-774f6466ec4c6946":0,"td-dab6ce830660ea6f":0,"td-934f90caf3488061":2,"td-5e6993b3fe10f6e5":0,"td-669ff3bc3916deac":1,"td-5b62517addbe21cd":1,"td-dee5f813cefa76ed":0,"td-31aa56719f71f17d":1,"td-fde8bb83362a212b":2,"td-df42b2f34d793e4d":2,"td-04849eb9b49e4abd":1,"td-d429eb93a7851a73":0,"td-d224cdadb0033a6c":1,"td-43afbed4c51e1a87":0,"td-c032bb3615b0d5ba":1,"td-102b0f40b3d472e9":0,"td-b38f20071104ac79":1,"td-62c649c376a4e501":2,"td-148d21915620d2a0":0,"td-bdc3c66f7505b540":0,"td-22fb122e16e56eef":1,"td-718e2c9b05fa9e75":1,"td-7805867d6df78a16":1,"td-7cda81a5d05b7b9b":0,"td-070011c6100e215d":0,"td-420653fb77c066ed":0,"td-4c781c17073d25ed":0,"td-24b1e757eec67c63":2,"td-0417337a0393b029":0,"td-4c06806d9a423c9b":0,"td-47d3503080a473fb":0,"td-42e08de7f5761568":1,"td-fa2b67a7d7b89725":0,"td-1309e49c24a7f1e8":1,"td-5234c75358d885bb":1,"td-b6a3880ba3135763":1,"td-3143d6d3105b2365":1,"td-add13886713978dd":1,"td-0f70154148e870ab":2,"td-25a7b7532ec2a8d5":2,"td-24f797e1f42f169d":0,"td-0addee092efaae8e":0,"td-b5f47969c06a39b2":1,"td-f70ea17d5f013e7b":1,"td-deba96dcff5d5168":1,"td-a9d38ef12b41aa7b":0,"td-e821cde64a177976":2,"td-bd07584adaa2e206":2,"td-7f627d3560fdf947":2,"td-64cc91d14a11d76f":0,"td-f6a20571e39f1eae":2,"td-c628f9539893279c":0,"td-5784162704223a17":1,"td-332591180337e0a0":2,"td-effe1bffad1af2cd":1,"td-d06d5a8f41e0403f":0,"td-c17043c45b38a0e0":2,"td-033c990a015816e1":1,"td-85e6977a714b1e1d":1,"td-8b3575e728059e47":0,"td-50fe6f046808635a":1,"td-91846e2e9b81b172":2,"td-ff769f8f42316342":0,"td-3565f8adfba6fc45":0,"td-c4602835d0595ec1":1,"td-8a9fde26ab0ebfb6":0,"td-e3f1790140bc33f6":2,"td-8f6021e0b3fce480":0,"td-52d3f507aad2b137":0,"td-de4376c1612ff168":0,"td-cb39f288aa932a2a":1,"td-c74569e0fbe3b13b":0,"td-b453ac7a38153d06":2,"td-5899e79b3f8ebcec":1,"td-8e3a916f1b0e831c":2,"td-415740159c89ff2a":1,"td-80ac925ee6001b97":2,"td-f8b1daa6218decae":0,"td-c56a18af9ad0a338":1,"td-f39899675467b0d7":0,"td-8fd556124646b137":2,"td-f7418141c23c0215":1,"td-2d3a8d6eec54af61":3,"td-aa9a4dfaf454a2f5":1,"td-4442b684fb98f587":0,"td-9bea1636a78b6d62":0,"td-a26cb7ccba6f9ce1":0,"td-91e5f766b7d1fc45":0,"td-87fc4f60154f5187":2,"td-849dc45741d52a07":1,"td-2b1af18639a67bbe":0,"td-7dd1e0f2c7e39379":0,"td-d5c825da9fa5a1ee":0,"td-5f745e2ad14dc51b":0,"td-cf4fbeca171ef715":0,"td-9a8b3dc2317d4978":1,"td-2cc33cd0bcccc539":1,"td-13fcfc5b67c67314":0,"td-0d5534e723b54eb2":1,"td-b5a69ac996f1bdc0":1,"td-d9c4275d0a8bc7e7":1,"td-584db8a3816750b0":1,"td-91d661323d3c5dbf":0,"td-7aa04710f14d41d0":0,"td-8acce14432aaf3df":0,"td-96e96c3557fc1073":0,"td-8e45dc897b75b86d":1,"td-87a05e088094596f":0,"td-aea410d813ebf6ac":1,"td-86a3ab32ea231d34":0,"td-862d3b66a3d6af0e":1,"td-55064f06240bdf76":0,"td-5e75ad2bf1b08301":0,"td-4c31b434adf488b5":0,"td-f56406631d6c2204":0,"td-9577d2ae754a9733":0,"td-007195a0c12dd025":0,"td-51f91bda79c6a7e6":0,"td-908345da2fbdfae5":0,"td-dd76f2ca984500e7":0,"td-c62638cc60944cc6":0,"td-3c3e22d5577c26be":0,"td-e12d28bab557813f":0,"td-c9088d421f498aec":0,"td-fb7ad1e68def99d8":0,"td-c41c024219faa5ca":1,"td-867267e569f06c27":2,"td-e8106f6c4ed5e2a3":1,"td-8a55ac0f539ae9a6":2,"td-60814008f92baa5b":0,"td-75cc5827fb7e59a1":1,"td-ce8f88b648ef1de4":0,"td-2593fcfd50230541":0,"td-9bb292ac9e106563":0,"td-d19131f0e7326079":1,"td-a52850d1ad0b9d4d":0,"td-9ed783a9ec64c943":1,"td-f99aae19c085863e":0,"td-38c764ee9d9c097a":0,"td-cd8661c09a4e7010":0,"td-5a9b1f9438f66a62":2,"td-a13ed5dc91c26e5e":3,"td-f82d9432de2ad905":1,"td-64c6d266a81f19d8":1,"td-68cc9109e7da92ae":1,"td-831106be15b79df0":0,"td-3e327b8912c5f28e":2,"td-346a0a6ea0a7d8f8":1,"td-84649328d5b76c1e":0,"td-5abd70ebe75f0b27":0,"td-951052155e3f1eab":1,"td-787ce18a09bb7120":0,"td-48eea26dfb561da8":0,"td-61311834e166794e":2,"td-6aeacf3f065fcb96":2,"td-740d594541c63d42":0,"td-d7f740d55eb9e2e0":1,"td-ed62cf3267aba967":1,"td-3ff72b858cbfb2d2":0,"td-736ec762c581f8d2":0,"td-87a8de7048df9bd7":0,"td-d440c5949e66a494":1,"td-2ed2124f6e2bb835":2,"td-5f92b4091b46fef6":0,"td-8a96dacbd72e11c0":0,"td-30350eb5d6115892":2,"td-731a4e6be5bc7b97":1,"td-964133a52c1babc0":2,"td-f745976160715edb":1,"td-783aaad81e63b85b":0,"td-0742fd1fbf0b6a49":0,"td-089b53b00b9d8346":2,"td-f55ab8b75e778a1e":1,"td-4fc93d390d2c9ada":2,"td-c79674be094ec3fe":0,"td-4f700e1de25c48c5":1,"td-d3899cf1b9fbbd3d":1,"td-ad2d0573e622520d":2,"td-d8648785f40fc4b2":2,"td-48c103acfc7c9e4b":1,"td-dd3ce47848457504":0,"td-61b68af7a11c7152":1,"td-f7c2508931079588":2,"td-f6e901d98fff0573":0,"td-4f5b8fd71075c628":1,"td-a30586731eb42b20":2,"td-95e565d480fb7a48":1,"td-cef2a388711dda1c":0,"td-ccd1a81b20f26aa6":2,"td-101f5b217e775f0a":1,"td-6fe9907545d09714":2,"td-43eeed44e2e102ee":1,"td-0c6387eafac13e3a":2,"td-2c94d8aeee55aeb9":1,"td-5f3dd6821172e7d1":1,"td-7a2326a65438f6a0":2,"td-c2b6882386ce094e":0,"td-78b2aee9a055e052":1,"td-a3969810b6aa83d2":2,"td-1da90e21f63c89da":1,"td-dd4f836b3c8d514d":0,"td-043065382f16c64b":1,"td-bfd301eb21396644":0,"td-e112c578345a4417":1,"td-25c8d7547ac15507":1,"td-a92ba8a006c5a79f":1,"td-dbf57435ef4b1e96":1,"td-921d0654e4109905":0,"td-7f479547fcbc2b5d":1,"td-4da70ab3c2feaac8":0,"td-6e4d69ddce8ed413":3,"td-c444cfb72a7f1b59":1,"td-248f5c16cd13710c":1,"td-15e1006a34d1296f":1,"td-705583f55bd7fa8d":0,"td-b6af281f4e1332a5":3,"td-d2920b961d854e33":0,"td-12b7c7cacbcc1a5e":1,"td-1ff999e098e6c25e":2,"td-5422028198b8a109":0,"td-844c9c477c0d644f":0,"td-73c71ab6777da429":2,"td-aae14226af0f28a4":2,"td-e2c8309a08b10e0b":1,"td-4166c83228d028bb":2,"td-af8d9cf87a99e5b7":1,"td-c4278e66e4ba5cc0":2,"td-5a0bbaa4ab1d38bd":2,"td-3a7166bf87b9a4c0":1,"td-1149290fcbaae457":2,"td-e7f30762630ab575":1,"td-305b62529ff3b007":1,"td-ba97ba8d7d338466":2,"td-55f316fbe30a057e":2,"td-0f1ef8b3fd942eec":0,"td-d096cfaa27e27b4a":3,"td-d531f59693b2c545":0,"td-8b361a7f03fd562a":1,"td-a7585b2dae29d759":2,"td-f0e2587eeaa3961c":0,"td-7bf77bd575e8590d":0,"td-337fb6b3ec24b600":1,"td-df19ce2e372cc4ae":2,"td-a2f74d6b08d469fa":1,"td-ed62339b6df22481":0,"td-212389b2c1ed4663":2,"td-df273d50e694c3c1":1,"td-253d81b22432ee38":0,"td-8ac0dbcbdcbd12a3":1,"td-c9f8a8da1c3b67fc":0,"td-3be8fe53b082e9e7":0,"td-941ebe34089ed745":0,"td-f40e4bc34b5d64c3":0,"td-b38754d1f43e14ff":0,"td-5fbaa3cba98555cc":1,"td-60e76e70be19cff9":0,"td-3c0ffb051b93a715":1,"td-caffccb33438e67e":0,"td-9360621670b9b255":2,"td-6da4893abc0576b4":1,"td-be85b2782c6c4d07":2,"td-3fe605b193e43a4d":1,"td-435b3eb05c8309ed":0,"td-4485b50e84aaa4e3":0,"td-56451efd9a029332":1,"td-615ac1b502f9c49a":1,"td-19a4b02a86a9f8eb":0,"td-5a72462e41abad14":1,"td-67b36ea07d9a1356":2,"td-7318739336d3a115":1,"td-c387c5f29fdd9299":1,"td-2d49305643b6734c":0,"td-16423fb4ecdbe2b5":0,"td-8b057a2f01da514d":2,"td-2e1adfe1b4f5bea1":0,"td-30fca02f28122b20":0,"td-df16a9072e052521":2,"td-abe8994739d141ba":1,"td-f121f2af5d9a09bb":2,"td-70c285a7f21a1001":0,"td-fbdcc8b1468e44ce":2,"td-01674c11521b7c1b":1,"td-6eee892bbb8cd8ff":2,"td-ef52ad9ecfcd861a":2,"td-5f87858fa7505148":1,"td-723ccdf58c3e1639":0,"td-187c08e4c3323841":2,"td-6f0303632295a157":1,"td-ee9c8381c55402ed":0,"td-a4fda73b7d9b6dd8":1,"td-7685db270c5f3c17":2,"td-e42df0232d77711b":0,"td-8eee3342280ce0da":1,"td-1ac7f1213195d9da":2,"td-b3f1ef16516d6779":2,"td-9f542590100424c9":1,"td-0b8cdd9ec4e4cbca":0,"td-ad0790ec489374d9":2,"td-7c8f893cd3298bb4":0,"td-aab7c847c3eba348":1,"td-4689b1fe7a08d564":2,"td-05d74a8087a5a6e3":1,"td-0a6e3b5ebdc8c8a9":1,"td-022931e9d0e64230":1,"td-9f4a3c04d1ae4bc0":1,"td-e16a64f2f4509d6b":1,"td-d486dfbd5fb57834":2,"td-4529950e3cce03a4":1,"td-e10bca679377c720":2,"td-a918ac0521912325":2,"td-dee598c0ba4bbe3c":0,"td-3c5a9d41719a5f73":2,"td-35af6ceeb79c5c2d":0,"td-01c286c3ea09dddd":2,"td-52687e7c67eba23a":1,"td-a9d9fb8f118137ec":1,"td-9284c65e5b187d26":2,"td-3eed6ed49290f414":0,"td-fec130bc798a0e27":1,"td-d9ca613cdbff5208":1,"td-1c10379e5583dccd":1,"td-28c5e5d4690eef12":2,"td-45abf606302d7678":1,"td-d8d893fccc34c207":2,"td-61a1d3bdf6653544":1,"td-536e0be0060d1540":2,"td-e79ea25210953856":0,"td-6421cb384998b61f":2,"td-625dbfd983ef2910":0,"td-a333b596ce5a7a36":2,"td-0a6194900e214c1d":1,"td-19dd83f117525b93":2,"td-934d209a5964c2ea":1,"td-9cc2897bed5a5ba5":0,"td-56127e4049a50e94":1,"td-0d66e94b8efca50d":2,"td-fd2b9fea0117487d":1,"td-f6b03a3646d9b210":0,"td-56ebb062e36cea4b":0,"td-e6b85bfbf55020aa":0,"td-8854321235b0ca1f":2,"td-63a3bb2a72508895":0,"td-a7c897bf4cee348f":2,"td-70cc575f6e5215bc":0,"td-ec98df4fb950c86b":2,"td-bab21a313d0e4f3f":1,"td-df5ac68b2b28a4a7":1,"td-712918b7857afc18":1,"td-7f2969ddbd683cf9":1,"td-352c51f13fcf3a4c":0,"td-459faf0349972cb6":0,"td-92de09e5e4622942":0,"td-efc4bdd3cf8720ff":0,"td-c154f0542eb7d19e":1,"td-dd67c26ef1ffce41":2,"td-e399503160551ca2":2,"td-69f7fe42d0b6539d":2,"td-00ed22e739da65d9":2,"td-fd3c0a2f81a981f9":0,"td-bd2b913f0a962de3":0,"td-d98427bb7d29c449":0,"td-2e48ea0762721017":1,"td-69cef4df565c7efc":0,"td-719434fb0048dc2e":0,"td-569e4e0d79efa6e4":0,"td-a06d58e5921ba7a3":0,"td-7192cf5eb9fab487":1,"td-98860868808568ac":0,"td-3e5d816567112ba2":0,"td-000b2fde7f522168":0,"td-af09d590c487694c":2,"td-88983021a11f4334":1,"td-5ec2ec950088264b":1,"td-962941b1f4cea6f3":0,"td-2357296bc99876e9":2,"td-17d6301dd9037164":0,"td-cdf6246652cccabb":1,"td-29c7bf1ec2214861":0,"td-2c25fb1de32e924e":1,"td-96100a50d9653ad7":0,"td-fc6c6296343379d2":1,"td-0d45b2689c7105af":0,"td-87ec2fde9873e02c":1,"td-d24ed9c3432332bf":0,"td-6b36c3f81a4a497f":0,"td-d047abfa094b5da6":0,"td-a93a78db7dfba502":1,"td-f6967fd2d7041862":0,"td-d6632ed34b004930":2,"td-e350c582c30f065a":2,"td-9a782eea97886219":1,"td-e1c14f304313c0c1":0,"td-c27d1863fe1dbdf5":1,"td-5d0cc4f9be8a9eb4":3,"td-cf34c266195dd7a5":0,"td-dabe2b22d0d356c6":3,"td-f74cf3a69313bb9f":2,"td-3b6bffdbfdfea26e":1,"td-f53c93b37459ff30":0,"td-e525c9038820d323":1,"td-aaaac0c9ed135a0c":0,"td-636329a048ba7413":1,"td-d71b20f5f2869534":1,"grdc-1201":0,"grdc-1206":0,"grdc-1243":0,"grdc-1245":0,"grdc-1301":0,"grdc-1310":0,"grdc-1311":0,"grdc-1313":2,"grdc-1321":2,"grdc-1322":1,"grdc-1903":1,"grdc-1904":2,"grdc-1907":0,"grdc-1909":2,"grdc-1912":2,"grdc-2104":0,"grdc-2110":0,"grdc-2113":2,"grdc-2301":0,"grdc-2302":2,"grdc-2304":1,"grdc-2305":0,"grdc-2308":2,"grdc-2311":2,"grdc-2314":2,"grdc-2315":1,"grdc-2317":0,"grdc-2321":0,"grdc-2322":2,"grdc-2323":1,"grdc-2406":3,"grdc-2411":3,"grdc-2418":2,"grdc-2422":0,"grdc-2431":2,"grdc-2901":3,"grdc-2905":0,"grdc-2912":3,"grdc-2913":1,"grdc-2915":2,"grdc-2918":0,"grdc-2920":0,"grdc-3201":1,"grdc-3202":0,"grdc-3204":2,"grdc-3206":1,"grdc-3207":0,"grdc-3215":1,"grdc-3216":0,"grdc-3221":1,"grdc-3223":0,"grdc-3229":1,"grdc-3240":0,"grdc-3241":2,"grdc-3243":1,"grdc-3249":2,"grdc-3401":0,"grdc-3406":0,"grdc-3407":0,"grdc-3408":1,"grdc-3413":1,"grdc-3414":1,"grdc-3415":1,"grdc-3416":0,"grdc-3418":2,"grdc-3420":2,"grdc-3425":0,"grdc-3426":2,"grdc-3430":0,"grdc-3901":0,"grdc-3902":1,"grdc-3903":1,"grdc-3904":0,"grdc-3905":1,"grdc-3906":1,"grdc-3907":0,"grdc-3909":0,"grdc-3910":0,"grdc-3911":2,"grdc-3913":0,"grdc-4104":0,"grdc-4107":2,"grdc-4114":0,"grdc-4115":0,"grdc-4117":2,"grdc-4118":1,"grdc-4119":2,"grdc-4121":1,"grdc-4126":0,"grdc-4127":2,"grdc-4128":1,"grdc-4130":2,"grdc-4212":1,"grdc-4213":2,"grdc-4217":2,"grdc-4242":0,"grdc-4404":0,"grdc-4432":0,"grdc-5404":0,"grdc-5409":3,"grdc-5413":3,"grdc-5431":0,"grdc-5904":3,"grdc-6102":2,"grdc-6103":1,"grdc-6105":2,"grdc-6111":0,"grdc-6112":1,"grdc-6113":2,"grdc-6114":0,"grdc-6203":0,"grdc-6209":0,"grdc-6218":1,"grdc-6227":1,"grdc-6231":2,"grdc-6240":0,"grdc-1212":1,"grdc-1308":0,"grdc-1323":3,"grdc-1908":3,"grdc-1914":3,"grdc-2101":0,"grdc-2111":2,"grdc-2112":0,"grdc-2114":3,"grdc-2306":1,"grdc-2426":0,"grdc-2433":3,"grdc-2434":2,"grdc-2902":1,"grdc-2906":3,"grdc-2907":2,"grdc-2908":0,"grdc-2909":2,"grdc-2910":0,"grdc-2916":3,"grdc-3211":2,"grdc-3212":2,"grdc-3232":3,"grdc-3404":3,"grdc-4105":2,"grdc-4111":0,"grdc-4133":0,"grdc-4209":4,"grdc-4220":1,"grdc-4224":2,"grdc-4231":1,"grdc-4240":0,"grdc-4405":0,"grdc-4417":0,"grdc-4424":1,"grdc-4425":1,"grdc-4901":0,"grdc-5301":2,"grdc-5303":0,"grdc-5305":2,"grdc-5412":0,"grdc-5418":1,"grdc-5434":2,"grdc-5901":1,"grdc-6107":0,"grdc-6108":1,"grdc-6204":2,"grdc-6205":0,"grdc-6206":2,"grdc-6214":1,"grdc-6233":0,"grdc-6248":0};
 const hydroPalette=[['#c8dff5','#245b9b'],['#f5c9c4','#a63137'],['#cde8bc','#36722b'],['#f4dfae','#956014'],['#e3cef1','#76439b'],['#bde6df','#08736d']];
 const hydroColor=(id,dark)=>hydroPalette[hydroColors[id]]?.[dark?1:0]||(dark?'#687880':'#e4e6e5');
 // One surface per globe. Keep the two independent picking and detail layers.
 const riverSurfaces=new WeakMap();
 const basinFillOpacity=zoom=>zoom>=7 ? 0.5 : 1;
 // Project DOM labels with the exact camera and rotation just painted by Three.
 const riverFrames=new WeakMap();
 function followRiverFrame(scene,update){
  let callbacks=riverFrames.get(scene);
  if(!callbacks){
   callbacks=new Set();
   riverFrames.set(scene,callbacks);
   const previous=scene.onAfterRender;
   scene.onAfterRender=function(...args){
    previous?.apply(this,args);
    for(const fn of callbacks)fn();
   };
  }
  callbacks.add(update);
  return ()=>callbacks.delete(update);
 }
 // Schedule all thematic vector layers with one browser RAF. The batch is
 // isolated from newly queued callbacks, preserving RAF cancellation and order.
 const vectorFrames=new Map();
 let vectorFrameTicket=0,vectorFrameHandle=0,vectorFrameBatch=null,vectorFrameRoute=null;
 function requestVectorFrame(callback){
  const id=++vectorFrameTicket;
  vectorFrames.set(id,callback);
  if(!vectorFrameHandle)vectorFrameHandle=requestAnimationFrame(flushVectorFrames);
  return id;
 }
 function cancelVectorFrame(id){
  vectorFrames.delete(id);vectorFrameBatch?.delete(id);
  if(!vectorFrames.size&&vectorFrameHandle){cancelAnimationFrame(vectorFrameHandle);vectorFrameHandle=0;}
 }
 function flushVectorFrames(now){
  vectorFrameHandle=0;
  vectorFrameBatch=new Map(vectorFrames);vectorFrames.clear();vectorFrameRoute=null;
  try{
   for(const [id,callback] of vectorFrameBatch){
    vectorFrameBatch.delete(id);
    try{callback(now);}catch(error){console.error('Earth thematic frame:',error);}
   }
  }finally{vectorFrameBatch=null;vectorFrameRoute=null;}
 }
 // Read the route once per unchanged URL within the batch; if a popup updates
 // the URL during a frame, refresh immediately. Non-frame input stays live.
 function vectorRoute(){
  if(!vectorFrameBatch)return null;
  const href=location.href;
  if(!vectorFrameRoute||vectorFrameRoute.href!==href)
   vectorFrameRoute={href,params:window.RMMapState.params(),active:new Map()};
  return vectorFrameRoute;
 }
 function vectorParams(){return vectorRoute()?.params||window.RMMapState.params();}
 function vectorLayerActive(key){
  const state=vectorRoute();
  if(!state)return window.RMLayers.isActive(key);
  if(!state.active.has(key))state.active.set(key,window.RMLayers.isActive(key));
  return state.active.get(key);
 }
 function createVectorRenderer(config){
 const isPoint=config.geometry==='point',isLine=config.geometry==='line',rasterGlobe=config.globeMode==='texture'&&!isPoint&&!isLine;
 const lineWidth=Math.max(1,Math.min(12,Number(config.lineWidth)||2));
 const featureLineWidth=z=>Math.max(.7,Math.min(8,Number(config.featureLineWidth?.(z.f))||lineWidth));
 const radius=Math.max(2,Math.min(16,Number(config.radius)||4));
 const smallRadius=z=>Math.max(2,Math.min(30,Number(config.pointRadius?.(z.f))||radius));
 // Points with a size on the ground grow with the map once that is the larger one.
 let kmPixels=0;
 const pointRadius=z=>Math.max(smallRadius(z),config.pointKm?config.pointKm(z.f)*kmPixels:0);
 let pointFilter=null;const pointVisible=z=>!pointFilter||pointFilter(z.f);
 // What this zoom shows: a selected point can narrow the choice.
 const pointShown=(z,g,chosen)=>pointVisible(z)&&(!config.pointLod||z.id===chosen?.id||config.pointLod(z.f,g,chosen?.f));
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
  if(KEY==='river-basins')return hydroColor(f.properties.drainageFrom||f.properties.id,false);
  if(config.color)return config.color(f,i);
  return palette[colorIds.get(String(f.properties.id))??(i%palette.length)];
 }
 function legend(){
  if(config.legend===false)return null;
  if(config.legend==='note')return {coversBasemap:!!config.coversBasemap,title:config.legendTitle||config.name,titleCs:config.legendTitleCs||config.nameCs||config.name,rows:config.legendRows||[],note:config.legendNote||'',noteCs:config.legendNoteCs||config.legendNote||''};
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
 const ids=()=>String(vectorParams().get('v')||'').split('-');
 const earth=()=>window.RMRouteIdentity?.resolve(location.href)?.key==='earth'||/^\/(?:cz\/)?(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(location.pathname)||location.pathname==='/';
 const active=()=>config.riverUnderlay?basinUnderlay():vectorLayerActive(KEY),cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang),tr=(a,b)=>cs()?b:a;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),merc=lat=>Math.asinh(Math.tan(clamp(lat,-85.05112878,85.05112878)*D))/D;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 let landCoverage=null;
 let data=null,features=[],byId=new Map(),load=null,error='',retry=0,owner=null,canvas=null,ctx=null,labelLayer=null,labelNodes=new Map(),raf=0,frame='',mesh=null,selection=null,meshSelected='',panel=null,panelId='',credit=false;
 const riverArea=config.riverUnderlay||KEY==='river-lakes';
 const tiledArea=riverArea||!!config.artwork||!!config.tiledGlobe;
 // Static, opaque water mosaics reuse the same bounded flat tile cache.
 const flatRasterCache=!!config.flatRasterCache||(!isPoint&&!isLine&&!config.artwork&&!config.relief&&!config.poster&&!config.fillOpacityControl&&(!!config.tiledGlobe||!!config.riverUnderlay||!!config.landCoverage));
 let leaveSurface=null,leaveFrame=null,posterPanelRevision;
 const basinUnderlay=()=>!!config.riverUnderlay&&vectorLayerActive('rivers');
 const visualActive=()=>active()||basinUnderlay();
 const selectionText=()=>active()?(vectorParams().get(PARAM)||''):'';
 // Layers with links: "DEU" selects a point, "DEU-POL" the link between two of them.
 const selected=()=>config.linkIds?selectionText().split('-')[0]:selectionText();
 const pickedLink=()=>{const to=config.linkIds&&selectionText().split('-')[1],z=to&&byId.get(selected());return z&&config.linkIds(z.f).includes(to)?to:'';};
 let linkHits=[];
 let fillOpacity=1;
 function setFillOpacity(value){
  if(!config.fillOpacityControl||!Number.isFinite(Number(value)))return;
  const next=clamp(Number(value),0,1);
  if(next===fillOpacity)return;
  fillOpacity=next;frame='';
  if(owner){owner._dirty=true;owner.__rmGlobeTilesDirty=true;}
 }
 const getFillOpacity=()=>fillOpacity;
 function syncControls(row){
  if(config.poster?.syncControl){
   const posterRow=row||document.querySelector('.rm-earth-layer-choices .'+config.rowClass)||document.querySelector('.'+config.rowClass);
   config.poster.syncControl(posterRow,active());
  }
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
   const first=path[0];
   let part=[[first[0],first[1]]];
   for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];let end=b[0],delta=end-a[0];
    if(delta>180)end-=360;else if(delta< -180)end+=360;
    const seam=end>180?180:end< -180?-180:null;
    if(seam!==null){
     const t=(seam-a[0])/(end-a[0]),lat=a[1]+(b[1]-a[1])*t;
     part.push([seam,lat]);if(part.length>1)result.push(part);
     part=[[-seam,lat],[b[0],b[1]]];
    }else if(Math.abs(delta)>180&&end===a[0]){
     part.push([a[0],b[1]]);if(part.length>1)result.push(part);part=[[b[0],b[1]]];
    }else if(Math.abs(delta)>180&&Math.abs(end)===180){
     part.push([end,b[1]]);if(part.length>1)result.push(part);part=[[b[0],b[1]]];
    }else part.push([b[0],b[1]]);
   }
   if(part.length>1)result.push(part);
  }
  return result;
 }
 const riverWorldNames=new Set(['amazonas','amazon','nile','nil','yangtze','chang jiang','mississippi','volga','murray']);
 const riverWorldTributaries=new Set(['white nile','blue nile','atbara','bahr el ghazal','madeira','rio madeira','negro','rio negro','purus','japura','japurá','caqueta','caquetá','jurua','juruá','tapajos','tapajós','xingu','ucayali','maranon','marañón','napo','missouri','ohio','arkansas','red river','tennessee','kama','oka','sura','vetluga','darling','murrumbidgee','goulburn','han','han jiang','han shui','jialing','jialing jiang','min jiang','min','wu jiang','wu','yalong','gan jiang','xiang jiang','yuan jiang']);
 function riverWorldName(f){return String(f.properties.name).toLowerCase().trim().replace(/\s+river$/,'');}
 function zRiverCoords(f){return f.geometry.type==='MultiLineString'?f.geometry.coordinates.flat():f.geometry.coordinates;}
 function riverWorldVisible(f){return true;}
 function lineSelected(z,id=selected()){return z.id===id;}
 function riverWorld(g){return Math.floor(Number(g?._flatCenter?g._flatZoom:g?._zoom))<=3;}
 // Simplify shared basin boundaries consistently, retaining junctions and seam vertices.
 function simplifyBasinRings(d){
  const rings=[];
  for(const f of d.features)for(const poly of polygons(f))for(const ring of poly)if(ring.length>4)rings.push(ring);
  const key=p=>p[0]+','+p[1];
  for(let pass=0;pass<2;pass++){
   const nodes=new Map();
   for(const ring of rings){
    const n=ring.length-1;
    for(let i=0;i<n;i++){
     const a=ring[(i+n-1)%n],b=ring[i],c=ring[(i+1)%n],k=key(b),pair=[key(a),key(c)].sort().join('|');
     const dx=c[0]-a[0],dy=c[1]-a[1],l=dx*dx+dy*dy,t=l?((b[0]-a[0])*dx+(b[1]-a[1])*dy)/l:0;
     const ok=n>5&&Math.abs(b[0])<179.99&&Math.abs(dx)<180&&t>0&&t<1&&Math.hypot(b[0]-a[0]-t*dx,b[1]-a[1]-t*dy)<.008;
     const old=nodes.get(k);
     if(old){old.ok=old.ok&&ok&&old.pair===pair;}else nodes.set(k,{ok,pair,neighbors:[key(a),key(c)]});
    }
   }
   const remove=new Set();
   for(const [k,v] of nodes)if(v.ok&&v.neighbors.every(n=>!remove.has(n)))remove.add(k);
   for(const ring of rings){
    const next=ring.slice(0,-1).filter(p=>!remove.has(key(p)));
    if(next.length>=3){next.push(next[0]);ring.splice(0,ring.length,...next);}
   }
  }
 }
 // Approximate spherical area in km² before display simplification, subtracting holes.
 function coverageArea(polygon){
  return polygon.reduce((area,ring,index)=>{
   let sum=0;
   for(let i=1;i<ring.length;i++){
    const [x,y]=ring[i-1],[u,v]=ring[i];
    sum+=((u-x+540)%360-180)*D*(Math.sin(y*D)+Math.sin(v*D));
   }
   return area+(index?-1:1)*Math.abs(sum)*6371.0088**2/2;
  },0);
 }
 // Data tiles overlap a little. Their straight cuts are not real boundaries.
 let tileCut=0;
 function cutEdge(a,b){
  const at=v=>{const u=((v+180)/tileCut*4096)%4096;return Math.abs(u-8)<.6||Math.abs(u-4088)<.6;};
  if(Math.abs(a[0]-b[0])<tileCut/4096&&at(a[0]))return true;
  const y=-merc(a[1]),v=-merc(b[1]);
  return Math.abs(y-v)<tileCut/4096&&at(y);
 }
 function continuousEdge(ring,j,lon){
  return j&&!(tileCut&&cutEdge(ring[j-1],ring[j]))&&Math.abs(lon-ring[j-1][0])<180&&!(Math.abs(lon)===180&&Math.abs(ring[j-1][0])===180);
 }
 // Globe fills and picking use geographic paths. Only build the separate
 // Mercator paths when a flat view actually draws this feature.
 function ensureFlatPaths(z,clip){
  if(z.flat)return;
  tileCut=z.cut||0;
  const flat=z.partialFlat||new Path2D(),polys=polygons(z.f);
  let complete=true;
  for(let i=0;i<polys.length;i++){
   // Country images use separate paths for each part of a country.
   // Defer offscreen islands until they intersect the drawing bounds.
   if(clip){
    const item=z.parts[i];
    if(item.p)continue;
    if(item.left>clip.east||item.right<clip.west||item.top>clip.bottom||item.bottom<clip.top){
     complete=false;continue;
    }
   }
   const p=new Path2D(),edge=new Path2D(),selectionEdge=config.selectionOuterOnly?new Path2D():null;
   for(const [ringIndex,ring] of polys[i].entries()){
    if(ring.length<3)continue;
    for(let j=0;j<ring.length;j++){
     const lon=ring[j][0],y=-merc(ring[j][1]);
     if(j)p.lineTo(lon,y);else p.moveTo(lon,y);
     if(continuousEdge(ring,j,lon)){
      edge.lineTo(lon,y);if(!ringIndex)selectionEdge?.lineTo(lon,y);
     }else{
      edge.moveTo(lon,y);if(!ringIndex)selectionEdge?.moveTo(lon,y);
     }
    }
    p.closePath();
   }
   flat.addPath(p);
   const part=z.parts[i];part.p=p;part.edge=edge;part.selectionEdge=selectionEdge;
  }
  if(complete){z.flat=flat;z.partialFlat=null;}
  else z.partialFlat=flat;
  tileCut=0;
 }
 function appendVector(source,i,features,byId,joined){
   if(isPoint?source.geometry?.type!=='Point':isLine?!['LineString','MultiLineString'].includes(source.geometry?.type):!['Polygon','MultiPolygon'].includes(source.geometry?.type))return;
   const props=source.properties||{},rawId=config.featureId?config.featureId(source):props.id??source.id;if(rawId==null||rawId==='')throw Error('Missing feature ID: '+KEY);const fid=String(rawId);if(byId.has(fid))throw Error('Duplicate feature ID: '+fid);
   const f={...source,properties:{...props,...config.featureDetails?.(source),id:fid,type:TYPE,name:String(config.featureName?config.featureName(source):props.name||fid)}};
   if(isPoint){
    const [lon,lat]=source.geometry.coordinates||[];
    if(!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90)throw Error('Invalid point coordinates: '+fid);
    const z={f,id:fid,color:featureColor(f,i),lon,lat};features.push(z);byId.set(fid,z);return;
   }
   if(isLine){const parts=lineParts(source.geometry);if(!parts.length){console.warn('Skipping empty line:',KEY,fid);return;}const z={f:{...f,geometry:{type:'MultiLineString',coordinates:parts}},id:fid,color:featureColor(f,i),lines:parts};features.push(z);byId.set(fid,z);return;}
   if(joined)f.geometry={type:'MultiPolygon',coordinates:polygons(source).map(poly=>poly.map(ring=>joined.get(ring)||ring))};
   const geo=config.relief||config.globeMode==='solid'?null:new Path2D(),geoEdge=rasterGlobe?new Path2D():null,parts=[];let min=180,max=-180,top=180,bottom=-180,best=null;
   for(const poly of polygons(f)){
    const q=new Path2D();let left=180,right=-180,north=-90,south=90;
    for(const ring of poly){
     if(ring.length<3)continue;
     for(let j=0;j<ring.length;j++){
      const lon=ring[j][0],lat=ring[j][1];
      if(j)q.lineTo(lon,-lat);else q.moveTo(lon,-lat);
      if(geoEdge){
       if(continuousEdge(ring,j,lon))geoEdge.lineTo(lon,-lat);else geoEdge.moveTo(lon,-lat);
      }
      left=Math.min(left,lon);right=Math.max(right,lon);north=Math.max(north,lat);south=Math.min(south,lat);
     }
     q.closePath();
    }
    geo?.addPath(q);const part={p:null,q,edge:null,selectionEdge:null,left,right,north,south,top:-merc(north),bottom:-merc(south)};parts.push(part);min=Math.min(min,left);max=Math.max(max,right);top=Math.min(top,part.top);bottom=Math.max(bottom,part.bottom);
    const score=(right-left)*(north-south);if(!best||score>best.score)best={score,lon:(left+right)/2,lat:(north+south)/2};
   }
   if(config.relief||config.artwork||KEY==='river-lakes'||(config.riverUnderlay&&props.coverage))best=null; // Repeated category names would obscure basin labels.
   const z={f,id:f.properties.id,color:featureColor(f,i),flat:null,geo,geoEdge,parts,min,max,top,bottom,best,drawOrder:i};features.push(z);byId.set(z.id,z);
 }
 function buildPickGrid(features){
   const pickGrid=new Map();
   for(const [index,z] of features.entries())for(const part of z.parts){
    const entry={z,part,index};
    for(let y=Math.floor(part.south/5);y<=Math.floor(part.north/5);y++){
     for(let x=Math.floor(part.left/5);x<=Math.floor(part.right/5);x++){
      const key=y*100+x;
      if(!pickGrid.has(key))pickGrid.set(key,[]);
      pickGrid.get(key).push(entry);
     }
    }
   }
  return pickGrid;
 }
 // Detail in squares. A picture asks for the squares it needs, shows the
 // overview in their place until they arrive, and is then painted again.
 const detail=config.detail,squares=new Map();
 let squareIndex=null,squareTimer=0,squareUse=0;
 const arrived=new Set();
 // Zoom of a 256 px map -> level of detail.
 const detailLevel=zoom=>{let level=0;for(const l of detail.levels)if(zoom>=l.from)level=l.level;return level;};
 const detailSize=level=>360/2**detail.levels[level-1].zoom;
 function square(level,x,y){
  const key=level+'-'+x+'-'+y;
  let item=squares.get(key);
  if(item){item.used=++squareUse;return item;}
  if(!squareIndex){if(squareIndex===null){squareIndex=false;loadSquareIndex();}return {key,state:'loading'};}
  if(!squareIndex[level]?.has(x+'-'+y))return {key,state:'empty'};
  item={key,level,x,y,state:'loading',features:[],used:++squareUse};squares.set(key,item);loadSquare(item);
  return item;
 }
 async function readPacked(url){
  const res=await fetch(url);
  if(!res.ok||!res.body)throw Error('Missing detail '+url);
  const body=res.headers.get('Content-Encoding')==='gzip'?res.body:res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(body).json();
 }
 function squareRetry(run){setTimeout(()=>{if(visualActive())run();},15000);}
 async function loadSquareIndex(){
  try{
   const lists=await readPacked(detail.index);
   squareIndex=Object.fromEntries(Object.entries(lists).map(([level,list])=>[level,new Set(list)]));
   refreshSquares(null);
  }catch(e){console.warn(config.name,e);squareRetry(()=>{squareIndex=null;refreshSquares(null);});}
 }
 async function loadSquare(item){
  try{
   const d=expandData(await readPacked(detail.url(item.level,item.x,item.y)));
   const list=[],index=new Map(),cut=detailSize(item.level);
   let deadline=performance.now()+7;
   for(let i=0;i<d.features.length;i++){
    tileCut=cut;appendVector(d.features[i],i,list,index,null);tileCut=0;
    list[list.length-1].cut=cut;
    if(performance.now()>deadline){
     await new Promise(resolve=>setTimeout(resolve,0));deadline=performance.now()+7;
    }
   }
   if(!squares.has(item.key))return;
   item.features=list;item.state='ready';
   for(const z of list)byId.set(z.id,z);
   arrived.add(item.key);
   // Several squares usually arrive together. Paint them once.
   if(!squareTimer)squareTimer=setTimeout(()=>{squareTimer=0;const keys=new Set(arrived);arrived.clear();trimSquares();refreshSquares(keys);},120);
  }catch(e){console.warn(config.name,e);item.state='failed';squareRetry(()=>{squares.delete(item.key);refreshSquares(new Set([item.key]));});}
 }
 // An area goes on in the next square where both cuts of the same kind overlap.
 let joinRevision=0,joinedFor='',joinedList=[];
 const kindOf=z=>{const p=z.f.properties;return z.kind??=p.k!=null?String(p.k):[p.c,p.p,p.a,p.t,p.b,p.l].join('|');};
 function cutSides(z){
  if(z.sides)return z.sides;
  const sides={e:[],w:[],n:[],s:[]},unit=z.cut/4096,at=v=>{const u=((v+180)/unit)%4096;return Math.abs(u-8)<.6?1:Math.abs(u-4088)<.6?-1:0;};
  for(const poly of polygons(z.f))for(const ring of poly)for(let i=1;i<ring.length;i++){
   const a=ring[i-1],b=ring[i],ay=-merc(a[1]),by=-merc(b[1]);
   let side=Math.abs(a[0]-b[0])<unit?at(a[0]):0;
   if(side)sides[side>0?'e':'w'].push([Math.min(ay,by),Math.max(ay,by)]);
   side=Math.abs(ay-by)<unit?at(ay):0;
   if(side)sides[side>0?'s':'n'].push([Math.min(a[0],b[0]),Math.max(a[0],b[0])]);
  }
  return z.sides=sides;
 }
 function joined(z){
  const at=detail&&z.cut&&/^([1-9])-(\d+)-(\d+)-\d+$/.exec(z.id);if(!at)return [z];
  const key=z.id+'|'+joinRevision;if(key===joinedFor)return joinedList;
  const level=+at[1],n=2**detail.levels[level-1].zoom,list=[{z,x:+at[2],y:+at[3]}],seen=new Set([z.id]),kind=kindOf(z),gap=z.cut/1024;
  for(let i=0;i<list.length&&list.length<4000;i++){
   const {z:piece,x,y}=list[i],own=cutSides(piece);
   for(const [side,back,dx,dy] of [['e','w',1,0],['w','e',-1,0],['s','n',0,1],['n','s',0,-1]]){
    if(!own[side].length)continue;
    const u=(x+dx+n)%n,v=y+dy,next=squares.get(level+'-'+u+'-'+v);if(next?.state!=='ready')continue;
    for(const q of next.features){
     if(seen.has(q.id)||kindOf(q)!==kind)continue;
     if(cutSides(q)[back].some(b=>own[side].some(a=>Math.min(a[1],b[1])-Math.max(a[0],b[0])>gap))){seen.add(q.id);list.push({z:q,x:u,y:v});}
    }
   }
  }
  joinedFor=key;return joinedList=list.map(item=>item.z);
 }
 // Outer border of all joined pieces as open or closed paths. Each ring is split
 // at its cuts, an end continues at the nearest start in another square, and a
 // finished loop that turns the other way is only a hole that a cut went through.
 let outlineOf=null,outlinePaths=[],outlineFlat=null;
 function joinedOutline(z){
  const list=joined(z);if(outlineOf===list)return outlinePaths;
  const unit=z.cut/4096,arcs=[],paths=[],reach=100,starts=new Map();
  const place=c=>[(c[0]+180)/unit,(180-merc(c[1]))/unit];
  const turn=path=>{let sum=0,a=place(path[path.length-1]);for(const c of path){const b=place(c);sum+=a[0]*b[1]-b[0]*a[1];a=b;}return sum;};
  for(const piece of list)for(const poly of polygons(piece.f)){
   const ring=turn(poly[0])<0?poly[0].slice().reverse():poly[0],n=ring.length-1,square=piece.id.replace(/-\d+$/,'');
   tileCut=z.cut;const cut=ring.map((c,i)=>i>0&&cutEdge(ring[i-1],c));tileCut=0;
   const first=cut.indexOf(true);if(first<0){paths.push(ring);continue;}
   let path=null;
   for(let k=1;k<=n;k++){
    const i=(first-1+k)%n+1;
    if(cut[i]){path=null;continue;}
    if(!path){path=[ring[i-1]];arcs.push({path,square,next:null,previous:null});}
    path.push(ring[i]);
   }
  }
  for(const arc of arcs){
   arc.from=place(arc.path[0]);arc.to=place(arc.path[arc.path.length-1]);
   const key=Math.floor(arc.from[0]/reach)+','+Math.floor(arc.from[1]/reach);
   (starts.get(key)||starts.set(key,[]).get(key)).push(arc);
  }
  const pairs=[];
  for(const arc of arcs){
   const u=Math.floor(arc.to[0]/reach),v=Math.floor(arc.to[1]/reach);
   for(let i=u-1;i<=u+1;i++)for(let j=v-1;j<=v+1;j++)for(const other of starts.get(i+','+j)||[]){
    const d=Math.hypot(arc.to[0]-other.from[0],arc.to[1]-other.from[1]);
    if(other.square!==arc.square&&d<reach)pairs.push([d,arc,other]);
   }
  }
  for(const [,arc,other] of pairs.sort((a,b)=>a[0]-b[0]))if(!arc.next&&!other.previous){arc.next=other;other.previous=arc;}
  const used=new Set();
  for(const open of [true,false])for(const arc of arcs){
   if(used.has(arc)||open&&arc.previous)continue;
   const path=[];for(let a=arc;a&&!used.has(a);a=a.next){used.add(a);for(const c of a.path)path.push(c);}
   if(!open){if(turn(path)<0)continue;path.push(path[0]);}
   // Specks: a corner of a hole that found no counterpart.
   else{const o=place(path[0]);if(path.every(c=>{const q=place(c);return Math.abs(q[0]-o[0])<120&&Math.abs(q[1]-o[1])<120;}))continue;}
   paths.push(path);
  }
  outlineOf=list;outlineFlat=null;return outlinePaths=paths;
 }
 function flatOutline(z){
  const paths=joinedOutline(z);if(outlineFlat)return outlineFlat;
  outlineFlat=new Path2D();
  for(const path of paths)path.forEach((c,i)=>outlineFlat[i?'lineTo':'moveTo'](c[0],-merc(c[1])));
  return outlineFlat;
 }
 function trimSquares(){
  let total=0;for(const s of squares.values())total+=s.features.length;
  for(const s of [...squares.values()].filter(s=>s.state==='ready').sort((a,b)=>a.used-b.used)){
   if(total<160000||squareUse-s.used<400)break;
   total-=s.features.length;squares.delete(s.key);for(const z of s.features)if(z.id!==selected())byId.delete(z.id);
  }
 }
 function refreshSquares(keys){
  joinRevision++;
  const waits=missing=>missing&&(!keys||[...missing].some(k=>keys.has(k)));
  for(const [key,t] of flatTiles)if(waits(t.missing)){flatTiles.delete(key);flatTilePixels-=t.canvas.width*t.canvas.height;t.canvas.width=t.canvas.height=1;}
  const g=owner;if(!g)return;
  const surface=!g._flatCenter&&g._group&&riverSurfaces.get(g._group);
  if(surface){surface.state=null;surface.grid='';for(const tile of surface.tiles)if(waits(tile.userData.missing))tile.userData.key=null;g.__rmGlobeTilesDirty=true;}
  frame='';g._dirty=true;
 }
 // Everything to paint in one area (Mercator degrees, y down), square by square.
 function detailGroups(level,a,b,c,d){
  const missing=new Set(),groups=[];
  // The overview has no outlines. Its own colour closes the seams.
  if(!level)return {groups:[{features,clip:null,plain:true}],missing};
  const size=detailSize(level),n=360/size;
  for(let y=Math.max(0,Math.floor((c+180)/size));y<=Math.min(n-1,Math.floor((d+180)/size));y++)
   for(let x=Math.max(0,Math.floor((a+180)/size));x<=Math.min(n-1,Math.floor((b+180)/size));x++){
    // Where a level has no map, the level below it is the final picture.
    let l=level,s=square(level,x,y),rough=null;
    const lower=(l,load)=>{const k=detailSize(l)/size,u=Math.floor(x/k),v=Math.floor(y/k);return load?square(l,u,v):squares.get(l+'-'+u+'-'+v);};
    while(s.state==='empty'&&l>1)s=lower(--l,true);
    if(s.state==='empty')continue;
    if(s.state==='ready'){groups[l===level?'push':'unshift']({features:s.features,clip:l===level?null:[-180+x*size,-180+y*size,size]});continue;}
    missing.add(s.key);
    // Until it arrives, a coarser square is closer to it than the overview.
    while(--l&&!rough){const t=lower(l);if(t?.state==='ready')rough=t.features;}
    groups.unshift({features:rough||features,clip:[-180+x*size,-180+y*size,size]});
   }
  return {groups,missing};
 }
 function pickDetail(lon,lat){
  const g=owner,y=-merc(lat);if(!g)return null;
  let zoom=g._flatZoom;
  if(!g._flatCenter){
   const c=g._camera,focal=g._container.clientHeight/(2*Math.tan(c.fov*D/2));
   zoom=Math.log2(2*Math.PI*focal*Math.max(.087,Math.abs(Math.cos(g._rotX??g._group.rotation.x)))/(256*Math.max(.000001,c.position.z-1)));
  }
  // The same level as the raster under the pointer.
  // On the globe the tiles on screen know it: their grid starts with the number of columns.
  const columns=g._flatCenter?0:parseInt(riverSurfaces.get(g._group)?.grid,10);
  const level=detailLevel(columns?Math.log2(508*columns/256):Math.round(zoom-1)+1);
  for(const group of detailGroups(level,lon,lon,y,y).groups)for(let i=group.features.length-1;i>=0;i--){
   const z=group.features[i];if(lon<z.min||lon>z.max||y<z.top||y>z.bottom)continue;
   for(const p of z.parts)if(lon>=p.left&&lon<=p.right&&hit.isPointInPath(p.q,lon,-lat,'evenodd'))return z;
  }
  return null;
 }
 function prepare(d){
  if(config.riverUnderlay&&d?.features){
   // Each disconnected polygon gets its own detail. Keep named basins first in reverse picking order.
   let areaIndex=0;
   const coverage=(d.coverage?.features||[]).flatMap(f=>polygons(f).map((coordinates,i)=>({
    type:'Feature',geometry:{type:'Polygon',coordinates},
    properties:{...f.properties,id:f.properties.id+'-'+(i+1),area:d.areas?.[areaIndex++]??coverageArea(coordinates)}
   })));
   if(d.prepared!==1)simplifyBasinRings({features:[...d.features,...coverage]});
   d.features.unshift(...coverage);
  }
  if(d?.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<(config.minFeatures||1))throw Error('Incomplete vector dataset: '+KEY);
  data=d;features=[];byId=new Map();
  const joined=config.relief?joinedRings(d.features.map(f=>({f}))):null;
  d.features.forEach((source,i)=>appendVector(source,i,features,byId,joined));
  if(features.length<(config.minFeatures||1))throw Error('Insufficient supported features: '+KEY);
  if(tiledArea||flatRasterCache){
   // Index each part in geographic cells. Preserve source order for overlapping polygons.
   pickGrid=buildPickGrid(features);
  }
  frame='';
 }
 // Test the same candidates in the same order, once per feature, only
 // after the area and layer filters allow the label to be displayed.
 function labelAnchor(z){
  const a=z.best;
  if(z.anchorChecked)return a;
  z.anchorChecked=true;
  if(pick(a.lon,a.lat)===z)return a;
  const steps=[.5,.3,.7,.15,.85];
  for(const p of z.parts)for(const y of steps)for(const x of steps){
   const lon=p.left+(p.right-p.left)*x,lat=Math.atan(Math.sinh(-(p.top+(p.bottom-p.top)*y)*D))/D;
   if(pick(lon,lat)===z)return z.best={lon,lat,score:a.score};
  }
  return z.best=null;
 }
 function normalizeBasinSeas(p){
  const key=value=>String(value??'').trim().toLowerCase().replace(/\s+/g,' ');
  const ocean=key(p.ocean);
  const seaName=value=>{
   const name=key(value);
   if(!name||name===ocean||/^(?:none|null|unknown|-+|—)$/.test(name))return null;
   if(/^(?:(?:north|south) )?(?:atlantic|pacific|indian|arctic|southern|antarctic)(?: ocean)?$/.test(name))return null;
   return String(value).trim();
  };
  const sea=seaName(p.sea), secondary=seaName(p.secondarySea);
  p.sea=sea||secondary;
  p.secondarySea=sea&&key(secondary)!==key(sea)?secondary:null;
 }
 function landPaths(landPolygons,color){
  const flat=new Path2D(),geo=new Path2D();
  for(const polygon of landPolygons)for(const rawRing of polygon){
   const ring=rawRing;
   ring.forEach(([lon,lat],i)=>{
    const draw=i?'lineTo':'moveTo';
    flat[draw](lon,-merc(lat));geo[draw](lon,-lat);
   });
   flat.closePath();geo.closePath();
  }
  return {flat,geo,color};
 }
 async function loadLandCoverage(){
  const {path,color}=config.landCoverage;
  for(const url of ['/'+path,'https://raw.githubusercontent.com/kelv-cz/moremaps/main/'+path]){
   try{
    const response=await fetch(url);
    if(!response.ok)continue;
    const geometry=await response.json();
    const landPolygons=[];const collect=g=>{if(g?.type==='MultiPolygon')landPolygons.push(...g.coordinates);else if(g?.type==='Polygon')landPolygons.push(g.coordinates);else if(g?.type==='GeometryCollection')for(const child of g.geometries||[])collect(child);else if(g?.type==='FeatureCollection')for(const f of g.features||[])collect(f.geometry);else if(g?.type==='Feature')collect(g.geometry);};collect(geometry);
    if(!landPolygons.length)continue;
    return landPaths(landPolygons,color);
   }catch(error){console.warn('Land mask unavailable',error);}
  }
  console.warn('Land mask unavailable:',KEY);
  return null;
 }
 async function loadBasinGapFeatures(){
  const path='data/river-basins-grdc-gaps.geojson?v=2';
  for(const url of ['/'+path,'https://raw.githubusercontent.com/kelv-cz/moremaps/main/'+path]){
   try{
    const response=await fetch(url);
    if(!response.ok)continue;
    const gaps=await response.json();
    if(gaps.type==='FeatureCollection'&&Array.isArray(gaps.features)&&gaps.features.length&&gaps.features.every(f=>/^grdc-\d+$/.test(f.properties?.id)))return gaps.features;
   }catch(error){console.warn('GRDC gap data unavailable',error);}
  }
  console.warn('GRDC gap data unavailable:',KEY);
  return [];
 }
 // Lossless delta streams retain source order, precision and properties.
 // On older browsers or missing assets, use the original GeoJSON loader.
 function expandPath(path,scale){
  if(!path.length)return [];
  if(typeof path[0]!=='number')return path.map(p=>expandPath(p,scale));
  const out=new Array(path.length/2);
  let x=0,y=0;
  for(let i=0;i<path.length;i+=2){
   x+=path[i];y+=path[i+1];out[i/2]=[x/scale,y/scale];
  }
  return out;
 }
 function expandData(d){
  for(const f of d.features)f.geometry.coordinates=expandPath(f.geometry.coordinates,d.scale);
  if(d.coverage)for(const f of d.coverage.features)f.geometry.coordinates=expandPath(f.geometry.coordinates,1e7);
  delete d.scale;
  return d;
 }
 async function compactData(){
  const [url,count]=config.compact;
  const r=await fetch(url);
  if(!r.ok||!r.body)throw Error('Missing layer archive');
  const body=r.headers.get('Content-Encoding')==='gzip'?r.body:r.body.pipeThrough(new DecompressionStream('gzip'));
  const d=await new Response(body).json();
  if(!d.scale||count&&d.features?.length!==count||(config.riverUnderlay&&d.prepared!==1))throw Error('Incomplete layer archive');
  return expandData(d);
 }
 function ensure(){
  if(data||load||Date.now()<retry)return;
  const landRequest=config.landCoverage&&loadLandCoverage();
  const supplement=config.loadSupplement?.();
  supplement?.catch(()=>{}); // The transform handles any failure after the main file arrives.
  load=(async()=>{
   if(config.compact&&typeof DecompressionStream==='function'){
    let packed;
    try{packed=await compactData();}catch(e){/* Original files remain available. */}
    if(packed)return config.transformData?config.transformData(packed,supplement,true):packed;
   }
   if(typeof DATA==='function')return DATA();if(DATA&&typeof DATA==='object')return DATA;for(const url of [DATA,FALLBACK].filter(Boolean))try{const r=await fetch(url,config.validateData&&!config.riverUnderlay?{cache:'no-store'}:undefined);if(r.ok){const d=await r.json();if(d.features?.length>=(config.minFeatures||1)&&(!config.validateData||config.validateData(d))){if(config.riverUnderlay&&d.prepared===1)return config.transformData?config.transformData(d,supplement,true):d;if(config.inlineMetadata){for(const f of d.features){const extra=config.inlineMetadata[String(f.properties.id)];if(!extra)throw Error('Missing basin metadata: '+f.properties.id);Object.assign(f.properties,extra);if(config.key==='river-basins'&&/^(?:victoria lake|lake victoria|kyoga|lake kyoga|kyoga lake|lake albert|albert lake|lake edward|edward lake)$/i.test(String(f.properties.name||'').trim()))Object.assign(f.properties,{ocean:'Atlantic Ocean',sea:'Mediterranean Sea',secondarySea:null,drainage:'Exorheic'});}}else if(config.metadata){let loaded=false;for(const metaUrl of [config.metadata,config.metadataFallback].filter(Boolean)){try{const mr=await fetch(metaUrl,{cache:'no-store'});if(!mr.ok)continue;const md=await mr.json();if(!md.features||typeof md.features!=='object')continue;for(const f of d.features){const extra=md.features[String(f.properties.id)];if(extra)Object.assign(f.properties,extra);}loaded=true;break;}catch(e){console.warn('Optional layer metadata unavailable',e);}}if(!loaded)console.warn('Layer metadata unavailable:',KEY);}if(config.grdcSupplement){const [sr,gaps,landMask]=await Promise.all([
      fetch('/data/river-basins.geojson'),loadBasinGapFeatures(),landRequest
     ]);if(!sr.ok)throw Error('GRDC supplement unavailable');const sd=await sr.json(),wanted=new Set(config.grdcSupplement);const additions=sd.features.filter(f=>wanted.has(String(f.properties.id))).map(f=>{const p=f.properties, inland=p.ocean==='---';const name=p.name.toLowerCase().replace(/\b[a-z]/g,m=>m.toUpperCase()).replace(/\(Also /g,'(also ').replace(/, Also /g,', also ');return {...f,properties:{...p,id:'grdc-'+p.id,name,ocean:inland?'Endorheic':p.ocean,secondarySea:null,drainage:inland?'Endorheic':'Exorheic',source:'GRDC 2020'}};});if(additions.length!==wanted.size)throw Error('Incomplete GRDC supplement');const coverage=new Map(d.features.map(f=>[String(f.properties.id),f.properties]));
     for(const gap of gaps){
      const p=gap.properties, match=coverage.get(p.drainageFrom);
      if(match){const {ocean,sea,secondarySea,coastalWater,drainage,urlwiki}=match;Object.assign(p,{ocean,sea,secondarySea,coastalWater,drainage,urlwiki});}
     }
     landCoverage=landMask;
     d.features.push(...additions,...gaps);
     for(const feature of d.features)normalizeBasinSeas(feature.properties);
     d.features.sort((a,b)=>Number(b.properties.area)-Number(a.properties.area));}else if(landRequest)landCoverage=await landRequest;if(config.transformData)return await config.transformData(d,supplement);return d;}}}catch(e){}throw Error('Vector data unavailable: '+KEY);})().then(prepare).catch(e=>{data=null;features=[];byId.clear();error=String(e);retry=Date.now()+15000;console.warn(config.name,e);}).finally(()=>load=null);
 }
 function write(id){window.rmEarthWriteThematicSelection(PARAM,id,active());}
 function hidePanel(){
  if(!panel)return;if(owner?._popup===panel){owner._popupGlobeAnchor=null;owner._camera?.clearViewOffset?.();}
  window.rmRemoveDetailPopup(owner,panel);panel=null;panelId='';
  window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();
 }
 function close(){write('');hidePanel();frame='';if(owner){owner.__rmGlobeTilesDirty=true;owner._dirty=true;}}
 function showPanel(){
  const id=selected(),z=byId.get(id);if(!owner||!id){hidePanel();return;}if(!z){const at=detail&&/^([1-9])-(\d+)-(\d+)-\d+$/.exec(id);if(at&&square(+at[1],+at[2],+at[3]).state==='loading')return;close();return;}
  if(panel&&(!panel.isConnected||owner._popup!==panel)){close();return;}
  const to=pickedLink(),key=z.id+(to&&'-'+to);if(panel&&panelId===key)return;
  hidePanel();window.rmEarthSatellites?.close();if(owner._popup)owner._closePopup?.();
  const p=z.f.properties,area=Number(p.area);
  const areaText=area<1?area.toLocaleString(cs()?'cs-CZ':'en-US',{maximumSignificantDigits:3}):Math.round(area).toLocaleString(cs()?'cs-CZ':'en-US');
  let facts=(!isPoint&&!isLine&&Number.isFinite(area)?'<div class="pop-row"><span>'+tr('Mapped area (approx.)','Rozloha polygonu (přibl.)')+': '+areaText+' km²</span></div>':'')+(/^https?:\/\//i.test(String(p.urlwiki||p.wiki||''))?'<div class="pop-wiki-links"><a href="'+esc(p.urlwiki||p.wiki)+'" target="_blank" rel="noopener noreferrer">Wikipedia</a></div>':'');
  for(const field of config.fields||[]){const raw=p[field.key],value=raw!=null&&String(raw).trim()?raw:field.showEmpty?'—':null;if(value!=null)facts+='<div class="pop-row"><span>'+esc(cs()?field.nameCs||field.name:field.name)+': '+esc(value)+'</span></div>';}
  const extra=config.popup?.(z.f,to)||{};
  const html=config.popupHtml?.(z.f)||window.rmUniversalPopupHtml({name:p.name,desc:(cs()&&p.descCs)||p.desc||'',__rm_facts_html:facts,...extra,type:TYPE,id:z.id,__rm_nav:NAV});
  const card=window.rmCreateDetailPopup(owner,html,close,config.popupClass);panel=card.root;owner._popupGlobeAnchor=null;panelId=key;
  if(config.linkIds)panel.addEventListener('click',e=>{
   const a=e.target.closest?.('a[data-select]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.button)return;
   e.preventDefault();e.stopPropagation();const [from,to]=a.dataset.select.split('-');if(to)selectLink(from,to);else selectPoint(from);
  });
  owner._positionPopup?.(panel,owner._container.clientWidth/2,owner._container.clientHeight/2);window.rmUiOnPopupOpen?.(panel,null,owner);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();window.rmSetSpaceFeatureTitle?.('earth',extra.name||p.name);
  // Airport details use ?airport=CODE on /earth, outside the slug-based lightbox restorer.
  if(KEY==='airports'&&!to&&new URLSearchParams(location.search).has('lb')){
   const photo=panel.querySelector('img.rm-pop-photo');
   const restore=()=>{
    const q=new URLSearchParams(location.search);
    if(panel!==card.root||owner?._popup!==panel||!photo.isConnected||!photo.naturalWidth)return;
    if(q.get(PARAM)!==id||!q.has('lb')||selected()!==id||document.querySelector('.rm-lightbox'))return;
    photo.click();
   };
   if(photo?.complete)restore();
   else photo?.addEventListener('load',restore,{once:true});
  }
 }
 function fitFeature(){const z=byId.get(selected()),to=pickedLink();return z?to?config.linkFeature(z.f,to,!!owner?._flatCenter):config.globeFit&&owner&&!owner._flatCenter?config.globeFit(z.f):z.f:null;}
 // The globe counts zoom in another way; some layers give it an area to show instead.
 function fitPoint(f){if(config.globeFit&&!owner._flatCenter)window.rmFitEarthArrowPolygon?.(owner,config.globeFit(f));else window.rmFitEarthRegisteredPoint?.(owner,f,config.pointZoom);}
 // Selects a link between two points and brings all of it into view.
 function selectLink(from,to){
  write(from+'-'+to);frame='';showPanel();
  window.rmMapViewStateIsolation?.cancelPendingProjection('earth');window.rmFitEarthArrowPolygon?.(owner,fitFeature());
 }
 function navigate(dir){const z=byId.get(selected());if(!z||!features.length)return;const to=pickedLink();if(to){const ids=config.linkIds(z.f);selectLink(z.id,ids[window.rmObjectNavigation.index(ids.indexOf(to),ids.length,dir)]);return;}const sorted=detail?[...squares.values()].find(q=>q.features.includes(z))?.features||features:config.sortNavigation?.(features)||features.slice().sort((a,b)=>a.f.properties.name.localeCompare(b.f.properties.name));const i=sorted.indexOf(z),next=sorted[window.rmObjectNavigation.index(i,sorted.length,dir)];write(next.id);frame='';showPanel();window.rmMapViewStateIsolation?.cancelPendingProjection('earth');if(isPoint)fitPoint(next.f);else window.rmFitEarthArrowPolygon?.(owner,next.f);}
 function point(e){return window.rmEarthThematicPoint(owner,e,!!(config.relief||config.artwork)&&owner._flatZoom>=6);}
 let pickGrid=null,longitudeBands;
 // Keep the original reverse feature order and forward part order. Only
 // eliminate parts that cannot pass the original longitude test.
 function pickByLongitude(lon,lat){
  if(longitudeBands?.source!==features){
   const bands=new Map();
   for(let i=features.length-1;i>=0;i--){
    const z=features[i];
    for(const p of z.parts){
     const entry={z,p};
     for(let x=Math.floor(p.left/5);x<=Math.floor(p.right/5);x++){
      if(!bands.has(x))bands.set(x,[]);
      bands.get(x).push(entry);
     }
    }
   }
   longitudeBands={source:features,bands};
  }
  const list=longitudeBands.bands.get(Math.floor(lon/5));
  if(list)for(const {z,p} of list){
   if(lon>=p.left&&lon<=p.right&&hit.isPointInPath(p.q,lon,-lat,'evenodd'))return z;
  }
  return null;
 }
 function pick(lon,lat){
  if(detail)return pickDetail(lon,lat);
  if((KEY==='ice'||KEY==='fertility')&&owner?._flatCenter&&!pickGrid)return pickByLongitude(lon,lat);
  if(pickGrid){
   const cell=pickGrid.get(Math.floor(lat/5)*100+Math.floor(lon/5));
   if(!cell)return null;
   for(let i=cell.length-1;i>=0;i--){
    const {z,part:p}=cell[i];
    if(lon>=p.left&&lon<=p.right&&lat>=p.south&&lat<=p.north&&hit.isPointInPath(p.q,lon,-lat,'evenodd'))return z;
   }
   return null;
  }
  for(let i=features.length-1;i>=0;i--){const z=features[i];for(const p of z.parts)if(lon>=p.left&&lon<=p.right&&hit.isPointInPath(p.q,lon,-lat,'evenodd'))return z;}return null;}
 // One immutable projection snapshot per drawing/picking pass, as in Countries.
 function frameProjector(g,w,h,view){
  if(g._flatCenter){
   const projection=g._earthProjection,v=view||projection.view();
   if(KEY==='volcanoes'||KEY==='earthquakes'){
    // Drawing and picking use the same fixed coordinates. The projection
    // replaces the view on every pan, zoom, resize or bearing change.
    return (lon,lat,feature)=>{
     if(!feature)return projection.screen(lon,-merc(lat),v);
     if(feature.pointView!==v){
      feature.flatY??=-merc(lat);
      feature.flatPoint=projection.screen(lon,feature.flatY,v);
      feature.pointView=v;
     }
     return feature.flatPoint;
    };
   }
   return (lon,lat)=>projection.screen(lon,-merc(lat),v);
  }
  if(!window.THREE||!g._camera||!g._group)return ()=>null;
  const T=window.THREE,group=g._group,camera=g._camera,clip=!!g._projectLatLngToGlobePoint;
  group.updateWorldMatrix(true,false);
  const eye=group.worldToLocal(camera.getWorldPosition(new T.Vector3()));
  const rect=clip&&g._renderer?.domElement?.getBoundingClientRect();
  const width=rect?Math.max(1,rect.width):w,height=rect?Math.max(1,rect.height):h;
  // Lines between points go on past the edge of the screen.
  const matrix=group.matrixWorld,point=new T.Vector3(),beyond=config.pointLinks?8:1.15;
  // Tectonic point features have fixed coordinates. Both drawing and
  // picking project a scratch copy so camera motion never changes the source.
  const fixedPoints=KEY==='volcanoes'||KEY==='earthquakes';
  return (lon,lat,feature)=>{
   let v;
   if(fixedPoints&&feature&&g._labelVector){
    if(feature.unitFor!==g._labelVector){
     feature.unit=g._labelVector(lon,lat);
     feature.unitFor=g._labelVector;
    }
    v=point.copy(feature.unit);
   }else{
    const a=(lon+180)*D,b=lat*D;
    v=g._labelVector?.(lon,lat)||point.set(-Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
   }
   if(v.dot(eye)<=1.00001)return null;
   v.applyMatrix4(matrix);if(clip&&v.z<=.025)return null;
   v.project(camera);
   if(!Number.isFinite(v.x)||!Number.isFinite(v.y)||(clip&&(Math.abs(v.x)>beyond||Math.abs(v.y)>beyond)))return null;
   return {x:(1+v.x)*width/2,y:(1-v.y)*height/2};
  };
 }
 function pickPoint(g,e){const rect=g._container.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,w=g._container.clientWidth,h=g._container.clientHeight;let best=null,distance=Infinity;const project=frameProjector(g,w,h),chosen=byId.get(selected());for(const z of features){if(!pointShown(z,g,chosen))continue;const q=project(z.lon,z.lat,z);if(!q)continue;const d=(q.x-x)**2+(q.y-y)**2;if(d<=(pointRadius(z)+5)**2&&d<=distance){best=z;distance=d;}}return best;}
 function pickEvent(g,e){if(config.relief&&!g._flatCenter)return mesh?.userData.pick?.(g,e)||null;if(config.poster){
   const bounds=canvas.getBoundingClientRect();
   const id=config.poster.hit(e.clientX-bounds.left,e.clientY-bounds.top);
   return id==null?null:byId.get(id);
  }if(isPoint)return pickPoint(g,e);if(isLine)return pickLine(g,e);const ll=point(e);return ll&&pick(ll.lng,ll.lat);}
 // The link under the pointer: first the bands over the circles, then lines outside of them.
 function pickLink(g,e){
  if(!config.linkIds||!selected())return '';
  const rect=g._container.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  const band=linkHits.find(h=>h.band?.(x,y));if(band)return band.to;
  if(pickPoint(g,e))return '';
  let best=null;
  for(const h of linkHits){
   if(!h.path)continue;
   for(let i=1;i<h.path.length;i++){
    const a=h.path[i-1],b=h.path[i];if(!a||!b)continue;
    const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1))),gap=Math.max(0,Math.hypot(a.x+t*dx-x,a.y+t*dy-y)-h.width/2);
    if(gap<=4&&(!best||gap<best.gap||gap===best.gap&&h.width<best.width))best={gap,width:h.width,to:h.to};
   }
  }
  return best?.to||'';
 }
 function mapClick(g,e){if(!active()||g!==scene())return false;if(data){attach(g);const link=pickLink(g,e);if(link){write(selected()+'-'+link);frame='';showPanel();return true;}const z=pickEvent(g,e);if(z){if(panel&&(!panel.isConnected||g._popup!==panel))hidePanel();write(z.id);frame='';showPanel();}else close();}return true;}
 function dispose(){leaveSurface?.();leaveSurface=null;const api=window.rmEarthGlobeVectorTools;if(rasterGlobe&&mesh)for(const m of mesh.children)m.material.map?.dispose();api?.release(mesh);api?.release(selection);mesh=selection=null;meshSelected='';if(owner)owner.__rmGlobeTilesDirty=true;}
 function detach(){leaveFrame?.();leaveFrame=null;if(canvas){canvas.width=1;canvas.height=1;}lineCache=null;hidePanel();dispose();if(owner){if(owner._container&&![...owner._container.querySelectorAll('canvas.rm-earth-marine-canvas:not([data-rm-vector-layer="fertility"])')].some(el=>el!==canvas))owner._container?.classList.remove('rm-marine-country-labels');owner.__rmLabelFrameState=null;owner.__rmGlobeTilesDirty=true;owner._dirty=true;}clearTimeout(labelIdle);labelsBuilt=null;labelPainter?.dispose();labelPainter=null;canvas?.remove();labelLayer?.remove();labelNodes.clear();labelLayer=null;canvas=ctx=owner=null;frame='';}
 function attach(g){if(owner===g&&canvas?.parentNode===g._container)return;detach();owner=g;if(!config.relief)g._container.classList.add('rm-marine-country-labels');g.__rmLabelFrameState=null;g.__rmGlobeTilesDirty=true;g._dirty=true;canvas=document.createElement('canvas');canvas.className='rm-earth-marine-canvas';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';canvas.dataset.rmVectorLayer=KEY;const riverCanvas=(KEY==='river-basins'||config.riverUnderlay)&&g._container.querySelector('canvas[data-rm-vector-layer="rivers"]');if(riverCanvas)g._container.insertBefore(canvas,riverCanvas);else g._container.appendChild(canvas);ctx=canvas.getContext('2d');labelLayer=document.createElement('div');labelLayer.className='rm-countries-globe-label-layer rm-marine-label-layer';labelLayer.setAttribute('aria-hidden','true');g._container.appendChild(labelLayer);}
 // Large polygon datasets share the exact same GeoJSON, picking and popup
 // logic. Rasterize the static fills once instead of triangulating millions
 // of vertices on the globe; keep the active outline as a screen-space vector.
 function globeTexture(west,east,south,north,width,height,mode='both'){
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const x=c.getContext('2d'),sx=width/(east-west),sy=height/(north-south);
  x.setTransform(sx,0,0,sy,-west*sx,north*sy);
  if(LAND&&mode!=='edges'){x.fillStyle=LAND;x.fillRect(west,-north,east-west,north-south);}
  if(landCoverage&&mode!=='edges'){x.fillStyle=landCoverage.color;x.fill(landCoverage.geo,'evenodd');}
  paintAreas(x,sx,sy,mode);
  const texture=new THREE.CanvasTexture(c);texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;
  texture.colorSpace=THREE.SRGBColorSpace||texture.colorSpace;
  return texture;
 }
 function paintAreas(x,sx,sy,mode){
  x.strokeStyle=outline;x.lineWidth=(config.outlineWidth||.8)/Math.min(sx,sy);x.lineJoin='round';
  for(const z of features){if(!z.geo||!z.geoEdge)continue;if(mode!=='edges'){x.fillStyle=z.color;x.fill(z.geo,'evenodd');}if(mode!=='fill')x.stroke(z.geoEdge);}
 }
 // Cache the photo rectangle for each plant atlas tile.
 const plantPhotoRects=new WeakMap();
 function plantPhotoRect(image,cell){
  let cells=plantPhotoRects.get(image);
  if(!cells){cells=new Map();plantPhotoRects.set(image,cells);}
  if(cells.has(cell))return cells.get(cell);
  const tile=image.width/10,core=tile*3/4;
  const left=(cell%10)*tile+tile/8,top=Math.floor(cell/10)*tile+tile/8;
  const rect=[left,top,core,core];
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=core;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  if(context){
   context.drawImage(image,left,top,core,core,0,0,core,core);
   try{
    const pixels=context.getImageData(0,0,core,core).data;
    // The atlas fitted each original photo into a square by duplicating
    // pixels on two opposite sides. Find that symmetric padding once.
    function padding(horizontal){
     const score=offset=>{
      let diff=0,count=0;
      for(let cross=24;cross<core-24;cross+=4){
       const index=(horizontal?cross*core+offset:offset*core+cross)*4;
       const next=index+(horizontal?12:12*core);
       for(let channel=0;channel<3;channel++){
        diff+=Math.abs(pixels[index+channel]-pixels[next+channel]);
        count++;
       }
      }
      return diff/count;
     };
     const middle=[];
     for(let offset=core*.4;offset<core*.6;offset+=3)middle.push(score(Math.floor(offset)));
     middle.sort((a,b)=>a-b);
     const interior=middle[Math.floor(middle.length/2)];
     if(interior<3)return 0;
     const limit=Math.max(1.7,interior*.23);
     let margin=0;
     for(let offset=17;offset<core*.44;offset+=3){
      if(Math.max(score(offset),score(core-4-offset))>=limit)break;
      margin=offset+3;
     }
     return margin;
    }
    const horizontal=padding(true),vertical=padding(false);
    if(horizontal>vertical){rect[0]+=horizontal;rect[2]-=2*horizontal;}
    else if(vertical){rect[1]+=vertical;rect[3]-=2*vertical;}
   }catch(error){
    if(error.name!=='SecurityError')throw error;
   }
  }
  cells.set(cell,rect);
  return rect;
 }
 // Center-crop each island independently, with longitude compression on the globe.
 function paintCover(x,z,part,globe,padX=Infinity,padY=Infinity){
  const path=globe?part.q:part.p,image=config.artwork(z.f);
  if(!image){x.fillStyle=z.color;x.fill(path,'evenodd');return;}
  const top=globe?-part.north:part.top,bottom=globe?-part.south:part.bottom;
  const props=z.f.properties,anchor=props.anchor;
  const scale=globe?Math.max(.1,Math.cos((anchor?anchor[1]:(part.north+part.south)/2)*D)):1;
  let size=Math.max((part.right-part.left)*scale,bottom-top);
  if(!size)return;
  x.save();x.clip(path,'evenodd');
  if(KEY==='national-plants'&&anchor&&!props.credit?.tightLinden){
   const [sx,sy,sw,sh]=plantPhotoRect(image,props.cell);
   const ratio=Math.max((part.right-part.left)*scale/sw,(bottom-top)/sh);
   const width=sw*ratio/scale,height=sh*ratio;
   x.drawImage(image,sx,sy,sw,sh,(part.left+part.right-width)/2,(top+bottom-height)/2,width,height);
   x.restore();
   return;
  }
  if(!anchor)x.drawImage(image,(part.left+part.right-size/scale)/2,(top+bottom-size)/2,size/scale,size);
  else{
   // Use one continuous crop across islands and across the antimeridian.
   // The supplied radius is measured in Mercator at an interior point.
   const [lon,lat,radius,span]=anchor,[fx,fy,diameter]=props.face;
   const cx=lon+360*Math.round(((part.left+part.right)/2-lon)/360);
   const cy=globe?-lat:-merc(lat);
   size=Math.max(radius*1.54/diameter,span*.34);
   const n=image.width/10,u=props.cell%10*n,v=Math.floor(props.cell/10)*n;
   x.fillStyle=props.tone;x.fillRect(part.left,top,part.right-part.left,bottom-top);
   x.translate(cx,cy);
   if(globe)x.scale(1,scale);
   else{
    // Undo local shear of the shared Earth projection around the face.
    const {forward,weight}=window.rmEarthProjection,t=weight(owner._flatZoom);
    const h=.001,p=forward(lon,cy,t),q=forward(lon+h,cy,t),r=forward(lon,cy+h,t);
    const a=(q.x-p.x)/h,b=(q.z-p.z)/h,c=(r.x-p.x)/h,d=(r.z-p.z)/h;
    const det=a*d-b*c;
    if(det>0){
     const k=Math.min(1/Math.sqrt(det),1.04/Math.sqrt((a*a+b*b+c*c+d*d+Math.hypot(a*a+b*b-c*c-d*d,2*(a*c+b*d)))/2));
     x.transform(d*k,-b*k,-c*k,a*k,0,0);
    }
   }
   // Extend the softened photographic margins only. The central 240px
   // remains isotropic even for long, narrow countries.
   if(!z.reach){
    const my=-merc(lat),distance=a=>Math.abs(((a-lon+540)%360)-180);
    z.reach=z.parts.reduce((m,b)=>Math.max(m,distance(b.left),distance(b.right),Math.abs(b.top-my),Math.abs(b.bottom-my)),span/2);
   }
   const pad=n/8,margin=Math.max(size/6,z.reach*1.25-size*.3);
   const slices=(o,f)=>[[o+1,pad-1,-f*size-margin,margin],[o+pad,n-2*pad,-f*size,size],[o+n-pad,pad-1,(1-f)*size,margin]];
   const rows=slices(v,fy);
   // The atlas has nine image patches. Skip patches wholly outside the
   // clipped country part, allowing a conservative gutter for antialiasing.
   for(const [sx,sw,dx,dw] of slices(u,fx)){
    if(globe&&(cx+dx>part.right+padX||cx+dx+dw<part.left-padX))continue;
    for(const [sy,sh,dy,dh] of rows){
     if(globe&&(cy+dy*scale>bottom+padY||cy+(dy+dh)*scale<top-padY))continue;
     x.drawImage(image,sx,sy,sw,sh,dx,dy,dw,dh);
    }
   }
  }
  x.restore();
 }
 function paintRiverTile(x,west,east,south,north,sx,sy,width,basinAlpha){
  const top=-merc(north),bottom=-merc(south);
  if(detail){
   const {groups,missing}=detailGroups(detailLevel(Math.log2(sx*360/256)),west,east,top,bottom);
   x.strokeStyle=outline;x.lineWidth=(config.outlineWidth||width)/Math.min(sx,sy);x.lineJoin='round';
   for(const group of groups){
    if(group.clip){
     const [left,up,size]=group.clip,lat=v=>Math.atan(Math.sinh(v*D))/D;
     x.save();x.beginPath();x.rect(left,lat(up),size,lat(up+size)-lat(up));x.clip();
    }
    for(const z of group.features){
     if(z.max<west||z.min>east||z.bottom<top||z.top>bottom)continue;
     x.fillStyle=z.color;x.fill(z.geo,'evenodd');if(group.plain)x.strokeStyle=z.color;x.stroke(z.geoEdge);
    }
    if(group.clip)x.restore();
   }
   return missing;
  }
  // Use the picking grid for detail tiles, preserving the original paint order.
  const visible=new Set();
  for(let y=Math.floor(south/5);y<=Math.floor(north/5);y++){
   for(let x=Math.floor(west/5);x<=Math.floor(east/5);x++){
    const cell=pickGrid.get(y*100+x);
    if(cell)for(const entry of cell)visible.add(entry.z);
   }
  }
  x.strokeStyle=outline;x.lineWidth=width/Math.min(sx,sy);x.lineJoin='round';
  for(const z of [...visible].sort((a,b)=>a.drawOrder-b.drawOrder)){
   if(z.max<west||z.min>east||z.bottom<top||z.top>bottom)continue;
   if(config.artwork){
    // A grid cell may contain disconnected islands. Test the actual
    // parts before stroking the full country's path, including its fringe.
    const padX=(width+2)/Math.min(sx,sy),padY=padX;
    let stroke=false;
    for(const part of z.parts){
     if(part.left>east+padX||part.right<west-padX||part.north<south-padY||part.south>north+padY)continue;
     stroke=true;
     if(part.left<=east&&part.right>=west&&part.north>=south&&part.south<=north)paintCover(x,z,part,true,padX,padY);
    }
    if(stroke)x.stroke(z.geoEdge);
   }else{
    if(config.riverUnderlay)x.globalAlpha=basinAlpha;
    x.fillStyle=z.color;x.fill(z.geo,'evenodd');
    if(config.riverUnderlay)x.globalAlpha=1;
    if(config.riverUnderlay||config.tiledGlobe)x.stroke(z.geoEdge);
   }
  }
 }
 // A pool of up to 32 tiles with a two-pixel gutter fits the original 4096 x 2048 budget.
 function riverTile(surface){
  const c=document.createElement('canvas');c.width=c.height=512;
  c.getContext('2d',{willReadFrequently:true});
  const texture=new THREE.CanvasTexture(c);
  texture.generateMipmaps=false;texture.minFilter=texture.magFilter=THREE.LinearFilter;
  texture.colorSpace=THREE.SRGBColorSpace||texture.colorSpace;
  texture.offset.set(2/512,2/512);texture.repeat.set(508/512,508/512);
  // Artwork tiles are disposed together. Share only immutable grid data
  // within this surface. Each tile still has its own local vertex positions.
  let geo;
  if(config.artwork&&surface.artGrid){
   const grid=surface.artGrid;
   geo=new THREE.BufferGeometry();
   geo.parameters=grid.parameters;
   geo.setIndex(grid.index);
   geo.setAttribute('uv',grid.attributes.uv);
   geo.setAttribute('normal',grid.attributes.normal);
   geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(grid.attributes.position.array.length),3));
  }else{
   geo=new THREE.PlaneGeometry(1,1,32,32);
   if(config.artwork)surface.artGrid=geo;
  }
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.01,depthTest:false,depthWrite:false});
  const tile=new THREE.Mesh(geo,mat);
  tile.name=config.artwork?'rmMusicTile':'rmRiverTile';tile.renderOrder=3.55;tile.frustumCulled=false;tile.raycast=function(){};
  return tile;
 }
 function fillRiverTile(tile,layers,col,row,nx,ny,width,basinAlpha){
  const west=360*col/nx-180,east=360*(col+1)/nx-180;
  const south=180*row/ny-90,north=180*(row+1)/ny-90;
  const sx=508*nx/360,sy=508*ny/180;
  const map=tile.material.map,x=map.image.getContext('2d');
  x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,512,512);tile.userData.missing=null;
  x.setTransform(sx,0,0,sy,2-west*sx,2+north*sy);
  // Keep the existing compositing order and include every registered painter.
  const paintOrder=['rivers-basin-underlay','river-lakes','music','leaders'];
  const layerKeys=[...paintOrder.filter(key=>layers.has(key)),
                   ...[...layers.keys()].filter(key=>!paintOrder.includes(key))];
  for(const key of layerKeys){
   const missing=layers.get(key)?.(x,west-2/sx,east+2/sx,south-2/sy,north+2/sy,sx,sy,width,basinAlpha);
   if(missing?.size)tile.userData.missing=missing;
  }
  map.needsUpdate=true;
  // Tile-local positions retain precision even with the narrow z15-19 lens.
  const {position,uv}=tile.geometry.attributes;
  const center=tile.position,lon=(west+east)/2*D,lat=(south+north)/2*D;
  center.set(Math.cos(lon)*Math.cos(lat),Math.sin(lat),-Math.sin(lon)*Math.cos(lat));
  // The regular grid repeats longitude by column and latitude by row.
  const stride=tile.geometry.parameters.widthSegments+1;
  const cosLon=new Float64Array(stride),sinLon=new Float64Array(stride);
  for(let j=0;j<stride;j++){
   const a=(west+(east-west)*uv.getX(j))*D;
   cosLon[j]=Math.cos(a);sinLon[j]=Math.sin(a);
  }
  for(let row=0;row<position.count;row+=stride){
   const b=(south+(north-south)*uv.getY(row))*D,r=Math.cos(b),y=Math.sin(b)-center.y;
   for(let j=0;j<stride;j++)position.setXYZ(row+j,cosLon[j]*r-center.x,y,-sinLon[j]*r-center.z);
  }
  position.needsUpdate=true;
 }
 function updateRiverTiles(surface,g){
  const camera=g._camera,d=camera.position.z,t=Math.tan(camera.fov*D/2);
  const {x:lat,y:yaw}=surface.group.rotation;
  const basinAlpha=surface.layers.has('rivers-basin-underlay')?basinFillOpacity(g._zoom):1;
  const state=[lat,yaw,d,t,camera.aspect,surface.canvas.height,basinAlpha].join('|');
  if(surface.state===state)return;
  const lon=((-yaw/D+90)%360+360)%360-180;
  // Same ray/sphere cap as country detail. Bound the vertical component
  // separately so a wide viewport still gets full coastline detail.
  const a=Math.atan(t*Math.hypot(1,camera.aspect));
  const r=d*Math.sin(a)>=1?Math.acos(1/d):Math.asin(d*Math.sin(a))-a;
  const dx=Math.abs(lat)+r>=Math.PI/2?180:Math.asin(Math.sin(r)/Math.cos(lat))/D;
  const projectedY=Math.cos(lat)*t*(d-Math.cos(r)),base=Math.sin(lat)*Math.cos(r);
  const north=Math.asin(Math.min(1,Math.max(Math.sin(lat),base)+projectedY))/D;
  const south=Math.asin(Math.max(-1,Math.min(Math.sin(lat),base)-projectedY))/D;
  // A span of at most seven columns and three rows intersects at most 8x4.
  // Quantize down so small changes of latitude don't invalidate every tile.
  const level=n=>Math.floor(2**(Math.floor(8*Math.log2(n))/8));
  const nx=Math.max(8,level(7*360/(2*dx*1.03)));
  const ny=Math.max(4,level(3*180/((north-south)*1.03)));
  const x0=Math.floor((lon+180-dx)*nx/360),x1=Math.min(x0+7,Math.floor((lon+180+dx)*nx/360));
  const y0=Math.max(0,Math.floor((south+90)*ny/180)),y1=Math.min(y0+3,ny-1,Math.floor((north+90)*ny/180));
  const pixelScale=Math.min(nx/360,ny/180)*508*(d-1)*2*t/(surface.canvas.clientHeight*D);
  const width=Math.max(.65,Math.min(1.5,Math.round(.65*pixelScale*4)/4));
  const grid=[nx,ny,x0,x1,y0,y1,width,basinAlpha].join('/');
  if(surface.state!=null&&grid===surface.grid){surface.state=state;return;}
  const wanted=new Map();
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const col=(x+nx)%nx;
   wanted.set([nx,ny,col,y,width,basinAlpha].join('/'),[col,y]);
  }
  const free=[];
  for(const tile of surface.tiles){
   tile.visible=wanted.delete(tile.userData.key);
   if(!tile.visible)free.push(tile);
  }
  for(const [key,[x,y]] of wanted){
   let tile=free.pop();
   if(!tile){
    tile=riverTile(surface);surface.tiles.push(tile);surface.group.add(tile);
   }
   fillRiverTile(tile,surface.layers,x,y,nx,ny,width,basinAlpha);
   // Three has already updated world matrices before scene.onBeforeRender.
   tile.updateMatrixWorld(true);
   tile.userData.key=key;tile.visible=true;
  }
  surface.state=state;surface.grid=grid;
 }
 function joinRiverSurface(g){
  const group=g._group;
  let surface=riverSurfaces.get(group);
  if(!surface){
   const canvas=g._renderer.domElement,scene=g._scene,previous=scene.onBeforeRender;
   surface={group,canvas,tiles:[],layers:new Map()};
   const before=function(...args){
    previous?.apply(this,args);
    updateRiverTiles(surface,g);
   };
   scene.onBeforeRender=before;
   const restore=()=>{
    for(const tile of surface.tiles)tile.material.map.needsUpdate=true;
    g.__rmGlobeTilesDirty=true;g._dirty=true;
   };
   canvas.addEventListener('webglcontextrestored',restore);
   surface.dispose=()=>{
    if(scene.onBeforeRender===before)scene.onBeforeRender=previous;
    canvas.removeEventListener('webglcontextrestored',restore);
    for(const obj of surface.tiles){
     group.remove(obj);obj.material.map.dispose();obj.material.map.image.width=1;
     obj.material.dispose();obj.geometry.dispose();
    }
    riverSurfaces.delete(group);
   };
   riverSurfaces.set(group,surface);
  }
  function invalidate(){
   surface.state=null;
   for(const tile of surface.tiles)tile.userData.key=null;
   g.__rmGlobeTilesDirty=true;
  }
  surface.layers.set(KEY,paintRiverTile);invalidate();
  return ()=>{
   surface.layers.delete(KEY);
   if(surface.layers.size)invalidate();else surface.dispose();
  };
 }
 function textureSphere(west,east,south,north,width,height,order,mode='both'){
  const texture=globeTexture(west,east,south,north,width,height,mode);
  const geo=new THREE.SphereGeometry(1,128,96,(west+180)*D,(east-west)*D,(90-north)*D,(north-south)*D);
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.01,depthTest:false,depthWrite:false,side:THREE.FrontSide});
  const obj=new THREE.Mesh(geo,mat);obj.renderOrder=order;obj.frustumCulled=false;obj.raycast=function(){};return obj;
 }
  // Match simplified arcs between shared vertices before building either caps or walls.
  // Never join opposing coastlines around an island or a bay.
  function joinedRings(features){
   const owners=new Map(),arcs=new Map(),changed=new Set(),rings=new Map(),keys=new Map();
   for(const z of features)for(const poly of polygons(z.f))for(const ring of poly)for(const p of ring){
    const key=p.join();keys.set(p,key);
    if(!owners.has(key))owners.set(key,z);
    else if(owners.get(key)!==z)owners.set(key,null);
   }
   for(const z of features)for(const poly of polygons(z.f))for(const ring of poly){
    const end=ring.length-1,first=ring.findIndex(p=>owners.get(keys.get(p))===null);
    if(first<0||keys.get(ring[0])!==keys.get(ring[end]))continue;
    const parts=[];
    for(let i=1,start=0;i<=end;i++){
     const p=ring[(first+i)%end];
     if(owners.get(keys.get(p))!==null)continue;
     const a=keys.get(ring[(first+start)%end]),b=keys.get(p);
     const arc={z,ring,points:[],reverse:a>b};parts.push(arc);
     for(let j=start;j<=i;j++)arc.points.push(ring[(first+j)%end]);
     start=i;
     if(a===b)continue;
     const key=a<b?a+';'+b:b+';'+a;
     if(!arcs.has(key))arcs.set(key,[]);
     arc.group=arcs.get(key);arc.group.push(arc);
    }
    rings.set(ring,parts);
   }
   // A third country can split one side of a common boundary at a junction.
   // Preserve the junction vertex when the opposite arc skips it.
   for(const parts of rings.values())for(let i=0;i<parts.length;i++){
    const a=parts[i],b=parts[(i+1)%parts.length];
    if(a.group?.length!==1||b.group?.length!==1)continue;
    const start=keys.get(a.points[0]),end=keys.get(b.points[b.points.length-1]);
    const group=arcs.get(start<end?start+';'+end:end+';'+start);
    if(group?.length!==1||group[0].z===a.z)continue;
    group.push({z:a.z,points:a.points.slice(0,-1).concat(b.points),reverse:start>end,junction:true});
   }
   for(const pair of arcs.values()){
    if(pair.length!==2)continue;
    let [a,b]=pair;
    if(a.z===b.z||a.points.length===2&&b.points.length===2)continue;
    if(b.junction||a.points.length<b.points.length)[a,b]=[b,a];
    const [x,y]=a.points[0],[u,v]=a.points[a.points.length-1];
    const limit=Math.min(.125,.60*Math.hypot(x-u,y-v));
    if(!near(a.points,b.points,limit)||!near(b.points,a.points,limit))continue;
    b.points=a.reverse===b.reverse?a.points:a.points.slice().reverse();
    changed.add(b.ring);
   }
   const result=new Map();
   for(const ring of changed){
    const points=rings.get(ring).flatMap(a=>a.points.slice(0,-1));
    points.push(points[0]);result.set(ring,points);
   }
   return result;
  }
  function near(a,b,limit){
   return a.every(([x,y])=>b.some(([u,v],i)=>{
    if(!i)return false;
    const dx=b[i-1][0]-u,dy=b[i-1][1]-v,t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
    return (x-u-t*dx)**2+(y-v-t*dy)**2<limit**2;
   }));
  }
 function reliefBorders(){
  const borders=new Map();
  for(const z of features)for(const poly of polygons(z.f))for(const ring of poly)for(let k=1;k<ring.length;k++){
    const [x,y]=ring[k-1],[u,v]=ring[k];
    if(Math.abs(x-u)>180||Math.abs(x)===180&&Math.abs(u)===180)continue;
    const p=x+','+y,q=u+','+v,key=p<q?p+';'+q:q+';'+p,other=borders.get(key);
    if(other)other.neighbor=z;
    else borders.set(key,{x,y,u,v,z});
   }
  return borders;
 }
 // One spherical plate per class. Adjacent plates share a single vertical face.
 function buildRelief(api){
  const borders=reliefBorders(),caps=[],heights=[];
  let capCount=0,wallCount=0,edgeCount=0;
  const step=.0095;
  function xyz(lon,lat){const a=(lon+180)*D,b=lat*D,c=Math.cos(b);return [-Math.cos(a)*c,Math.sin(b),Math.sin(a)*c];}
  function ink(color){return [1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255);}
  // Count caps, walls and outlines before filling their final GPU buffers.
  // Keep the triangle and region order used by the relief raycaster.
  for(const z of features){
   const top=api.polygonMask([z.f],1,3.55,z.color,true),v=top.geometry.attributes.position.array;
   caps[z.drawOrder]=v;heights[z.drawOrder]=config.relief(z.f);capCount+=v.length/3;
   top.geometry.dispose();top.material.dispose();
  }
  for(const {x,y,u,v,z,neighbor} of borders.values()){
   const steps=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))/.5);
   const wall=heights[z.drawOrder]!== (neighbor?heights[neighbor.drawOrder]:0);
   edgeCount+=(wall?4:2)*steps;
   if(wall)wallCount+=6*steps;
  }
  const count=capCount+wallCount;
  const pos=new Float32Array(count*3),rgb=new Float32Array(count*3),rise=new Float32Array(count),ids=new Float32Array(count);
  const edges=new Float32Array(edgeCount*3),edgeRise=new Float32Array(edgeCount),edgeIds=new Float32Array(edgeCount);
  let vertex=0,edge=0;
  for(const z of features){
   const i=z.drawOrder,v=caps[i],end=vertex+v.length/3,color=ink(z.color);
   pos.set(v,vertex*3);rise.fill(heights[i],vertex,end);ids.fill(i,vertex,end);
   for(let j=vertex*3;j<end*3;j+=3){rgb[j]=color[0];rgb[j+1]=color[1];rgb[j+2]=color[2];}
   caps[i]=null;vertex=end;
  }
  function outline(a,b,h,id){
   edges.set(a,edge*3);edges.set(b,edge*3+3);
   edgeRise[edge]=edgeRise[edge+1]=h;edgeIds[edge]=edgeIds[edge+1]=id;edge+=2;
  }
  function wallPoint(p,h,id){
   pos.set(p,vertex*3);rgb[vertex*3]=-1;rise[vertex]=h;ids[vertex]=id;vertex++;
  }
  for(const {x,y,u,v,z,neighbor} of borders.values()){
   const h=heights[z.drawOrder],n=neighbor?heights[neighbor.drawOrder]:0;
   const steps=Math.ceil(Math.max(Math.abs(x-u),Math.abs(y-v))/.5);
   let a=xyz(x,y);
   for(let i=1;i<=steps;i++){
    const b=xyz(x+(u-x)*i/steps,y+(v-y)*i/steps);
    outline(a,b,h,z.drawOrder);
    if(h!==n){
     outline(a,b,n,neighbor?.drawOrder??z.drawOrder);
     const id=neighbor&&n>h?neighbor.drawOrder:z.drawOrder;
     wallPoint(a,h,id);wallPoint(b,h,id);wallPoint(a,n,id);
     wallPoint(b,h,id);wallPoint(b,n,id);wallPoint(a,n,id);
    }
    a=b;
   }
  }
  borders.clear();
  // Mask out the actual country footprints so water hides only the seaward side of a recess.
  const land=new THREE.BufferGeometry();
  land.setAttribute('position',new THREE.BufferAttribute(pos.subarray(0,capCount*3),3));
  const mask=new THREE.Mesh(land,new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,
   vertexShader:'varying float facing;void main(){vec4 eye=modelViewMatrix*vec4(position,1.);facing=dot(mat3(modelViewMatrix)*position,-eye.xyz);gl_Position=projectionMatrix*eye;}',
   fragmentShader:'varying float facing;void main(){if(facing<=0.)discard;gl_FragColor=vec4(0.);}',
   colorWrite:false,depthTest:false,depthWrite:false,stencilWrite:true,stencilRef:128,stencilWriteMask:128,
   stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp}));
  const sea=new THREE.Mesh(new THREE.SphereGeometry(1,256,160),new THREE.ShaderMaterial({
   transparent:true,colorWrite:false,depthTest:true,depthWrite:true,stencilWrite:true,stencilRef:0,
   stencilFuncMask:128,stencilWriteMask:0,stencilFunc:THREE.EqualStencilFunc,
   vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=(-.65-.22*(mat3(modelViewMatrix)*position).z)*gl_Position.w;}',
   fragmentShader:'void main(){gl_FragColor=vec4(0.);}'
  }));
  mask.renderOrder=3.53;sea.renderOrder=3.54;mask.frustumCulled=sea.frustumCulled=false;mesh.add(mask,sea);
  const picked={value:-1};
  function make(vertices,offsets,indices,line){
   const geo=new THREE.BufferGeometry(),attr=(a,n)=>new THREE.BufferAttribute(a,n);
   geo.setAttribute('position',attr(vertices,3));geo.setAttribute('region',attr(indices,1));
   geo.setAttribute('tier',attr(offsets,1));
   if(!line)geo.setAttribute('ink',attr(rgb,3));
   // Morph positions are shared by the GPU and Three's raycaster. Flatten at close zoom.
   const raised=geo.attributes.position.clone();
   for(let i=0;i<offsets.length;i++)for(let j=0;j<3;j++)raised.array[3*i+j]*=1+step*offsets[i];
   geo.morphAttributes.position=[raised];
   const mat=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,depthTest:true,depthWrite:true,
    extensions:{derivatives:true},uniforms:{picked,palette:{value:config.palette.map(c=>new THREE.Vector3(...ink(c)))}},morphTargets:true,
    vertexShader:`uniform float morphTargetInfluences[8]; attribute float region; attribute float tier; varying float band; ${line?'':'attribute vec3 ink;'} uniform float picked;
     varying vec3 tint; varying vec3 eye; varying vec3 radial;
     void main(){
      band=tier;vec3 p=mix(position,morphTarget0,morphTargetInfluences[0]);
      eye=(modelViewMatrix*vec4(p,1.)).xyz;
      radial=mat3(modelViewMatrix)*p;
      tint=${line?'vec3(.23,.29,.34)':'ink.r>=0. && abs(region-picked)<.5 ? vec3(1.,1.,0.) : ink'};
      gl_Position=projectionMatrix*vec4(eye,1.);
      // Reserve a front depth range so recessed plates remain visible over base tiles.
      gl_Position.z=(-.65-.22*radial.z${line?'-.0001':''})*gl_Position.w;
     }`,
    fragmentShader:`varying float band;uniform vec3 palette[10];varying vec3 tint;varying vec3 eye;varying vec3 radial;
     void main(){
      vec3 normal=normalize(cross(dFdx(eye),dFdy(eye)));
      float w=min(.35,fwidth(band));
      if(dot(radial,-eye)<=0.)discard;
      vec3 c=tint;
      if(c.r<0.){
       float k=floor(band);
       c=palette[int(clamp(k+5.+step(0.,k),0.,9.))];
       float t=fract(band);
       float seam=1.-smoothstep(.025,.055+w,min(t,1.-t));
       float light=.79+.23*dot(normal,normalize(vec3(-.6,.8,.35)));
       c*=light*mix(.65,.97,t)*(1.-.62*seam);
      }
      gl_FragColor=vec4(c,1.);}`
   });
   const obj=line?new THREE.LineSegments(geo,mat):new THREE.Mesh(geo,mat);
   obj.frustumCulled=false;obj.renderOrder=line?3.56:3.55;mesh.add(obj);return obj;
  }
  const surface=make(pos,rise,ids,false),lines=make(edges,edgeRise,edgeIds,true);
  mesh.userData.update=(g,id)=>{
   const scale=clamp((g._camera.position.length()-1)*1.35,0,1),index=byId.get(id)?.drawOrder??-1;
   if(picked.value!==index||surface.morphTargetInfluences[0]!==scale){
    picked.value=index;surface.morphTargetInfluences[0]=lines.morphTargetInfluences[0]=scale;g.__rmGlobeTilesDirty=true;g._dirty=true;
   }
  };
  mesh.userData.pick=(g,e)=>{
   const r=g._renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
   ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-2*(e.clientY-r.top)/r.height),g._camera);
   const center=g._group.getWorldPosition(new THREE.Vector3());
   const hit=ray.intersectObject(surface).find(a=>a.point.clone().sub(center).dot(ray.ray.direction)<0);
   if(hit&&hit.point.distanceTo(center)<.99995){
    const ll=point(e);if(!ll||!pick(ll.lng,ll.lat))return null;
   }
   return hit?features[surface.geometry.attributes.region.getX(hit.face.a)]:null;
  };
 }
 function drawGlobe(g,w,h,r){
  const api=window.rmEarthGlobeVectorTools;if(!api||!window.THREE)return;
  if(!mesh||mesh.parent!==g._group){
   dispose();mesh=new THREE.Group();mesh.name='rmMarineVector';
   // Combine triangles into one vertex-colored mesh, keeping source
   // order (large ocean regions first, smaller seas/straits last).
   if(config.relief)buildRelief(api);else if(config.globeMode==='solid'){
    // One spherical mesh preserves polygon detail at any zoom without a stroke pass.
    // The Antarctic sheet spans 360°. Use its pre-cut tiles to avoid long polar triangles.
    const shapes=features.map(({f})=>f.globeParts?{geometry:{type:'MultiPolygon',coordinates:f.globeParts}}:f);
    const fill=api.polygonMask(shapes,1,3.55,features[0].color,true);
    fill.material.stencilWrite=false;
    mesh.add(fill);
   }else if(tiledArea){
    // The full land background stays on the globe; only colored geographic
    // features use the same detail-dependent tile surface as other water layers.
    if(LAND){const land=new THREE.Mesh(new THREE.SphereGeometry(1,96,64),new THREE.MeshBasicMaterial({color:LAND,transparent:true,opacity:1,depthTest:false,depthWrite:false,side:THREE.FrontSide}));land.renderOrder=3.54;land.frustumCulled=false;land.raycast=function(){};mesh.add(land);}
    leaveSurface=joinRiverSurface(g);
   }else if(rasterGlobe){
    if(config.fillOpacityControl){
     const fill=textureSphere(-180,180,-90,90,2048,1024,3.55,'fill');
     fill.name='rmThematicFill';fill.material.opacity=fillOpacity;fill.visible=fillOpacity>0;mesh.add(fill);
     const edges=textureSphere(-180,180,-90,90,2048,1024,3.56,'edges');edges.name='rmThematicEdges';mesh.add(edges);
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
  if(config.relief){mesh.userData.update(g,selected());return;}
  const id=selected(),z=id?byId.get(id):null,shape=z?.cut?id+'|'+joinRevision:id;if(shape!==meshSelected){api.release(selection);selection=null;meshSelected=shape;if(z?.cut){
   // Outer borders of all pieces, without the straight cuts between squares.
   const segments=[];for(const path of joinedOutline(z))for(let i=1;i<path.length;i++)segments.push({a:path[i-1],b:path[i]});
   selection=new THREE.Group();selection.name='rmMarineSelection';if(segments.length)selection.add(api.stroke(api.segmentGeometry(segments),2.5,true,1,5.2,'#ffff00'));g._group.add(selection);
  }else if(z){selection=new THREE.Group();selection.name='rmMarineSelection';const selectedFeature=config.selectionOuterOnly?{...z.f,geometry:{type:'MultiPolygon',coordinates:polygons(z.f).map(poly=>[poly[0]])}}:z.f;const line=api.countryOutlines([selectedFeature]);line.material.uniforms.radius.value=2.5;line.material.uniforms.centerColor.value.set('#ffff00');line.renderOrder=5.2;selection.add(line);g._group.add(selection);}g.__rmGlobeTilesDirty=true;}
  for(const group of [mesh,selection])if(group&&(group.__w!==w||group.__h!==h)){group.__w=w;group.__h=h;for(const m of group.children)m.material.uniforms?.viewport?.value.set(w,h);g.__rmGlobeTilesDirty=true;}
 }
 function label(z,x,y,w,h,occupied,displayName=z.f.properties.name,pending=null){
  if((basinUnderlay()&&Math.floor(Number(owner?._flatCenter?owner._flatZoom:owner?._zoom))!==4)||(config.labelFilter&&!config.labelFilter(z.f)&&z.id!==selected()))return;
  if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>w||y<0||y>h)return;
  let item=labelNodes.get(z.id);if(item&&item.name!==displayName){item.el.remove();labelNodes.delete(z.id);item=null;}if(!item){const el=window.rmCreateMapTooltip(labelLayer,displayName,'rm-countries-globe-label');item={el,w:null,h:null,name:displayName};labelNodes.set(z.id,item);}
  if(pending){pending.push({item,x,y});return;}
  if(item.w===null){item.w=item.el.offsetWidth;item.h=item.el.offsetHeight;}
  positionLabel(item,x,y,occupied);
 }
 function positionLabel(item,x,y,occupied){
  const ew=item.w||28,eh=item.h||16,rect={l:x-ew/2-4,r:x+ew/2+4,t:y-eh/2-2,b:y+eh/2+2};
  if(occupied.some(o=>rect.l<o.r&&rect.r>o.l&&rect.t<o.b&&rect.b>o.t))return;
  occupied.push(rect);item.visible=true;item.x=Math.round(x);item.y=Math.round(y);
 }
 // Picking and labels use the same level of detail as the rendered lines.
 function interpolate(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}
 function riverLOD(g,w,h){
  const scale=g._flatCenter?g._ppu():Math.max(w,h)/180*Math.max(1,1/Math.max(.05,(g._camera?.position?.length?.()||3)-1));
  const zoom=Math.floor(Number(g._flatCenter?g._flatZoom:g._zoom)||0);return zoom<=3?{rank:3,tolerance:.025}:zoom<=5?{rank:4,tolerance:.012}:zoom<=7?{rank:6,tolerance:.004}:zoom<=9?{rank:8,tolerance:.001}:{rank:Infinity,tolerance:0};
 }
 function riverPaths(z,tolerance){
  const cache=z.riverLOD||(z.riverLOD=new Map());
  if(cache.has(tolerance))return cache.get(tolerance);
  const paths=z.lines.map(path=>{
   // Short paths are always kept verbatim by the minimum length rule.
   if(!tolerance||path.length<=5)return path.slice();
   const keep=new Uint8Array(path.length);keep[0]=keep[path.length-1]=1;
   const stack=[0,path.length-1];
   while(stack.length){
    const hi=stack.pop(),lo=stack.pop(),a=path[lo],b=path[hi],dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
    let best=tolerance*tolerance,k=-1;
    for(let i=lo+1;i<hi;i++){const p=path[i],t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0,d=(p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dy)**2;if(d>best){best=d;k=i;}}
    if(k>=0){keep[k]=1;stack.push(lo,k,k,hi);}
   }
   const result=[];
   for(let i=0;i<path.length;i++)if(keep[i])result.push(path[i]);
   if(result.length<5)return path.slice();
   return result;
  });if(cache.size>=2)cache.delete(cache.keys().next().value);cache.set(tolerance,paths);return paths;
 }
 // Match the globe's horizon and viewport clipping without updating the
 // whole scene or reading its DOM bounds for every river vertex.
 function riverProjector(g,w,h){
  const group=g._group,camera=g._camera;
  group.updateWorldMatrix(true,false);
  const eye=group.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
  const v=new THREE.Vector3();
  return c=>{
   const a=(c[0]+180)*D,b=(90-c[1])*D,r=Math.sin(b);
   v.set(-Math.cos(a)*r,Math.cos(b),Math.sin(a)*r);
   if(v.dot(eye)<=1.00001||v.applyMatrix4(group.matrixWorld).z<=.025)return null;
   v.project(camera);
   if(!(Math.abs(v.x)<=1.15&&Math.abs(v.y)<=1.15))return null;
   return {x:(1+v.x)*w/2,y:(1-v.y)*h/2};
  };
 }
 // Use the full path, including any points omitted by simplification.
 function lineBounds(z,i,part){
  if(part.bounds)return part.bounds;
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
  for(const p of z.lines[i]){const y=-merc(p[1]);l=Math.min(l,p[0]);r=Math.max(r,p[0]);t=Math.min(t,y);b=Math.max(b,y);}
  return part.bounds=[l,t,r,b];
 }
 function projectLine(g,z,w,h,projectGlobe,view){
  const out=[],flat=!!g._flatCenter,ppu=view?.p||0,src=view?.source;
  const project=projectGlobe||(c=>g._earthProjection.screen(c[0],-merc(c[1]),view));
  const lod=riverLOD(g,w,h);
  const paths=riverPaths(z,lod.tolerance);
  function add(a,b,pa,pb){
   if(!pa&&!pb)return;
   if(!pa||!pb){
    let lo=0,hi=1,visible=pa||pb;
    for(let i=0;i<12;i++){const t=(lo+hi)/2,q=project(interpolate(a,b,t));if(!!q===!!pa)lo=t;else hi=t;if(q)visible=q;}
    if(!pa)pa=visible;else pb=visible;
   }
   if(pa&&pb&&!(Math.max(pa.x,pb.x)<-12||Math.min(pa.x,pb.x)>w+12||Math.max(pa.y,pb.y)<-12||Math.min(pa.y,pb.y)>h+12))out.push([pa,pb]);
  }
  for(let pi=0;pi<paths.length;pi++){
   const part=paths[pi];
   if(flat){
    const bounds=lineBounds(z,pi,part);const cx=src?.x??view.x,cy=src?.z??view.z,w=src?.w??view.w,h=src?.h??view.h;
    if(bounds&&(bounds[0]>cx+(w/2+12)/ppu||bounds[2]<cx-(w/2+12)/ppu||bounds[1]>cy+(h/2+12)/ppu||bounds[3]<cy-(h/2+12)/ppu))continue;
    // Cache Mercator ordinates per detail level, sharing visible endpoints with hit testing.
    const ys=part.ys??=Float64Array.from(part,c=>-merc(c[1]));
    const projectAt=i=>g._earthProjection.screen(part[i][0],ys[i],view);
    let {x,y}=projectAt(0),prev=null;
    for(let i=1;i<part.length;i++){
     const {x:nx,y:ny}=projectAt(i);
     if(Math.max(x,nx)>=-12&&Math.min(x,nx)<=view.w+12&&Math.max(y,ny)>=-12&&Math.min(y,ny)<=view.h+12){
      const next={x:nx,y:ny};
      out.push([prev||{x,y},next]);prev=next;
     }else prev=null;
     x=nx;y=ny;
    }
    continue;
   }
   let endpoint;
   for(let i=1;i<part.length;i++){
   const a=part[i-1],b=part[i],n=flat&&!src?1:Math.max(1,Math.ceil(Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))/2));
   let prev=a,pa=projectGlobe&&i>1?endpoint:project(a);
   for(let j=1;j<=n;j++){const cur=projectGlobe&&j===n?b:interpolate(a,b,j/n),pb=project(cur);add(prev,cur,pa,pb);prev=cur;pa=pb;}
   endpoint=pa;
  }
  }
  return out;
 }
 let lineCache=null;
 function projectedLines(g,w,h,mainOnly=false){
  const id=selected(),key=([mainOnly,id,KEY==='rivers'&&riverWorld(g),...(g._flatCenter?[w,h,g._earthProjection.revision,g._flatCenter.x,g._flatCenter.z,g._ppu()]:[w,h,...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements])]).join('|');
  if(lineCache?.owner===g&&lineCache.key===key)return lineCache.items;
  const view=g._flatCenter?g._earthProjection.view():null,project=!view&&KEY!=='rivers'?frameProjector(g,w,h):null;
  const projectGlobe=view?null:KEY==='rivers'?riverProjector(g,w,h):(c=>project(c[0],c[1]));
  const items=features.filter(z=>KEY==='rivers'?(!mainOnly||z.f.properties.riverSystemRole==='main'):(!config.lineFilter||z.id===id||config.lineFilter(z.f,g,w,h))).map(z=>({z,segments:projectLine(g,z,w,h,projectGlobe,view)})).filter(item=>item.segments.length);
  lineCache={owner:g,key,items};return items;
 }
 function segmentDistance(x,y,a,b){const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy,t=d?clamp(((x-a.x)*dx+(y-a.y)*dy)/d,0,1):0;return (x-a.x-t*dx)**2+(y-a.y-t*dy)**2;}
 function pickLine(g,e){
  const r=g._container.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  let best=null,dist=(lineWidth/2+6)**2;
  for(const {z,segments} of projectedLines(g,g._container.clientWidth,g._container.clientHeight))for(const [a,b] of segments){const d=segmentDistance(x,y,a,b);if(d<=dist){dist=d;best=z;}}
  return best;
 }
 function riverWidth(z,id,g){
  return (KEY==='rivers'&&riverWorld(g)?(()=>{const p=z.f.properties,rank=Math.max(0,Math.min(10,Number(p.scaleRank??9))),weight=Math.max(0,Math.min(1,Number(p.strokeWeight)||0));return Math.min(1.65,Math.max(.24,.24+1.05*Math.pow(1-rank/10,1.7)+.18*weight+(p.riverSystemRole==='main'?.24:0)));})():featureLineWidth(z)*(KEY==='rivers'&&Number(g._flatCenter?g._flatZoom:g._zoom)>=6?2:1))+(lineSelected(z,id)?3:0);
 }
 // Use the same instanced globe strokes as country boundaries. Only zoom
 // bands or selection change the geometry, never camera motion.
 function syncRiverMesh(g,w,h){
  const api=window.rmEarthGlobeVectorTools;
  if(!api)return;
  const id=selected(),lod=riverLOD(g,w,h);
  const style=[id,lod.tolerance,g._zoom>=6,config.lineFilter&&KEY!=='rivers'?Math.floor(window.rmEarthLineZoom(g)):0].join('|');
  if(!mesh||mesh.parent!==g._group||mesh.userData.style!==style){
   api.release(mesh);
   mesh=new THREE.Group();
   mesh.name='rm-'+KEY+'-lines';
   mesh.userData.style=style;
   const batches=new Map();
   for(const z of features){
    if(KEY!=='rivers'&&config.lineFilter&&z.id!==id&&!config.lineFilter(z.f,g,w,h))continue;
    const chosen=lineSelected(z,id),color=chosen?'#ffff00':z.color,width=riverWidth(z,id,g);
    const key=color+'|'+width;
    if(!batches.has(key))batches.set(key,{color,width,chosen,segments:[]});
    const {segments}=batches.get(key);
    for(const path of riverPaths(z,lod.tolerance)){
     for(let i=1;i<path.length;i++)segments.push({a:path[i-1],b:path[i]});
    }
   }
   for(const {color,width,chosen,segments} of batches.values()){
    const line=api.stroke(api.segmentGeometry(segments),width/2,true,1,chosen?5.25:3.6,color);
    mesh.add(line);
   }
   g._group.add(mesh);
   g.__rmGlobeTilesDirty=true;
  }
  for(const line of mesh.children)line.material.uniforms.viewport.value.set(w,h);
 }
 function drawLines(g,w,h,r){
  const globeRivers=isLine&&!g._flatCenter&&mesh;
  if(KEY==='rivers'&&globeRivers&&Math.floor(g._zoom)===4&&window.rmEarthRiversBasinUnderlay?.stats().ready)return;
  if(globeRivers&&config.labels===false)return;
  const items=projectedLines(g,w,h,!!globeRivers&&KEY==='rivers'&&riverWorld(g)),id=selected(),occupied=[];
  ctx.setTransform(r,0,0,r,0,0);ctx.lineCap='round';ctx.lineJoin='round';
  if(!globeRivers){
   // One stroke per color and width, selected line last.
   const groups=new Map();
   for(const {z,segments} of items){
    const chosen=lineSelected(z,id),color=chosen?'#ffff00':z.color,width=riverWidth(z,id,g),key=(chosen?'~':'')+width+color;
    let group=groups.get(key);if(!group)groups.set(key,group={color,width,chosen,path:new Path2D()});
    for(const [a,b] of segments){group.path.moveTo(a.x,a.y);group.path.lineTo(b.x,b.y);}
   }
   for(const group of [...groups.values()].sort((a,b)=>a.chosen-b.chosen)){ctx.strokeStyle=group.color;ctx.lineWidth=group.width;ctx.stroke(group.path);}
  }
  // A fast river download can precede the basin background. As for area
  // labels, insert all nodes before measuring to avoid layout per river.
  // World labels still depend on the previous label's visibility.
  const batch=globeRivers&&KEY==='rivers'&&!riverWorld(g);
  const pending=batch?[]:null,styles=batch?[]:null,worldLabels=new Set();
  if(KEY==='rivers'&&Math.floor(Number(g._flatCenter?g._flatZoom:g._zoom))===4&&window.rmEarthRiversBasinUnderlay?.stats().ready)return;
  if(config.labels!==false)for(const {z,segments} of items.slice().sort((a,b)=>Number(lineSelected(b.z,id))-Number(lineSelected(a.z,id)))){
   const worldName=KEY==='rivers'&&riverWorld(g)?z.f.properties.riverSystem:riverWorldName(z.f);if(KEY==='rivers'&&riverWorld(g)&&(!worldName||z.f.properties.riverSystemRole!=='main'||worldLabels.has(worldName)))continue;
   let best=null,score=0;for(const [a,b] of segments){const x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=(a.x-b.x)**2+(a.y-b.y)**2;if(x>=0&&x<=w&&y>=0&&y<=h&&d>score){best={x,y};score=d;}}
   if(best){const worldDisplayNames={nile:'Nile',volga:'Volga',mississippi:'Mississippi',amazon:'Amazon',yangtze:'Yangtze',murray:'Murray',congo:'Congo',danube:'Danube',parana:'Paraná',mackenzie:'Mackenzie',yellow:'Yellow River',mitchell:'Mitchell',orinoco:'Orinoco',riogrande:'Rio Grande',niger:'Niger',orange:'Orange',indus:'Indus',ganges:'Ganges',lena:'Lena',yenisey:'Yenisey',ob:'Ob',dnieper:'Dnieper',rhine:'Rhine',euphrates:'Euphrates',tigris:'Tigris'};label(z,best.x,best.y-10,w,h,occupied,KEY==='rivers'&&riverWorld(g)?worldDisplayNames[worldName]||worldName:z.f.properties.name,pending);
    const item=labelNodes.get(z.id);
    if(batch){if(item)styles.push({item,z});}
    else{
     if(item?.visible)worldLabels.add(worldName);
     if(item)window.rmSyncEarthLabelActive?.(item.el,lineSelected(z,id),'globe');
    }
   }
  }
  if(batch){
   for(const {item} of pending)if(item.w===null){item.w=item.el.offsetWidth;item.h=item.el.offsetHeight;}
   for(const {item,x,y} of pending)positionLabel(item,x,y,occupied);
   for(const {item,z} of styles)window.rmSyncEarthLabelActive?.(item.el,lineSelected(z,id),'globe');
  }
 }
 // Curves from the selected point, below the points. Parts behind the globe are left out.
 function drawLinks(links,project,home){
  ctx.lineCap='round';ctx.lineJoin='round';ctx.globalAlpha=config.linkScale?.7:.8;
  const scale=config.linkScale?.(kmPixels,home)||1,wide=v=>scale===1?v:Math.max(1.3,v*scale);
  const chosen=pickedLink();linkHits=[];
  const trace=({paths,side})=>{
   const move=side?wide(side*2)/2:0;
   return paths.map(path=>{
    // From centre to centre, the two directions side by side.
    const line=path.map(c=>{const q=project(c[0],c[1]);return q&&{x:q.x,y:q.y};});if(!move)return line;
    return line.map((q,i)=>{
     if(!q)return q;
     const a=line[i-1]||q,b=line[i+1]||q,l=Math.hypot(b.x-a.x,b.y-a.y);
     return l?{x:q.x-(b.y-a.y)/l*move,y:q.y+(b.x-a.x)/l*move}:q;
    });
   });
  };
  const stroke=(link,lines,color,width)=>{
   ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap=link.side===undefined?'round':'butt';
   for(const line of lines){let open=false;for(const q of line){if(!q){open=false;continue;}if(open)ctx.lineTo(q.x,q.y);else ctx.moveTo(q.x,q.y);open=true;}}
   ctx.stroke();
  };
  const top=[];
  for(const link of links){
   const lines=trace(link),width=wide(link.width);
   if(config.linkIds)for(const path of lines)linkHits.push({to:link.to,path,width});
   if(chosen&&link.to===chosen)top.push([link,lines,width]);else stroke(link,lines,link.color,width);
  }
  // The selected pair: full colours in one yellow frame.
  ctx.globalAlpha=1;
  for(const [link,lines,width] of top)stroke(link,lines,'#ffff00',width+Math.min(6,3+width));
  for(const [link,lines,width] of top)stroke(link,lines,link.color,width);
  ctx.globalAlpha=1;
 }
 // Circles that overlap the selected one hide their lines: a short piece of both
 // directions then goes on top, over the common edge, exactly as wide as the lines.
 // Close partners get no band, only an easier click between the circles.
 function drawBridges(links,visible,home,f){
  const scale=config.linkScale(kmPixels,f),wide=v=>scale===1?v:Math.max(1.3,v*scale),R=pointRadius(home.z),pairs=new Map(),bands=[],picked=pickedLink(),{x:cx,y:cy}=home.q;
  for(const l of links)pairs.set(l.to,{...pairs.get(l.to),[l.back?'back':'out']:l});
  const near=visible.filter(v=>v!==home&&pairs.has(v.z.id)).map(v=>{const r=pointRadius(v.z),d=Math.hypot(v.q.x-cx,v.q.y-cy);return {id:v.z.id,q:v.q,r,d,gap:d-R-r};}).filter(n=>n.d>1&&n.d+n.r>R&&n.gap<.8*R).sort((a,b)=>(b.id===picked)-(a.id===picked)||(a.gap>0)-(b.gap>0)||a.r-b.r);
  for(const {id,q,r,gap} of near){
   const {back,out}=pairs.get(id),parts=[back,out].filter(Boolean).map(l=>({color:l.color,width:wide(l.width)})),total=parts.reduce((n,l)=>n+l.width,0);
   const middle=Math.atan2(q.y-cy,q.x-cx),pad=Math.max(2,.14*Math.min(R,r)),outer=R+pad,inner=Math.max(1,R-pad),turn=(side,size)=>middle+Math.asin(Math.max(-1,Math.min(1,side/size)));
   linkHits.push({to:id,band:(px,py)=>{
    const dx=px-cx,dy=py-cy,far=Math.hypot(dx,dy)-R,along=dx*Math.cos(middle)+dy*Math.sin(middle),across=dy*Math.cos(middle)-dx*Math.sin(middle);
    return along>0&&Math.abs(across)<=total/2+3&&far>=-pad-3&&far<=Math.max(pad,gap)+3;
   }});
   if(gap>0)continue;
   const shape=(low,high)=>{ctx.beginPath();ctx.arc(cx,cy,outer,turn(low,outer),turn(high,outer));ctx.arc(cx,cy,inner,turn(high,inner),turn(low,inner),true);ctx.closePath();};
   bands.unshift(()=>{
   const active=id===picked;
   if(active){shape(-total/2,total/2);ctx.strokeStyle='#ffff00';ctx.lineWidth=6;ctx.stroke();}
   let low=-total/2;
   for(const l of parts){
    shape(low,low+=l.width);ctx.fillStyle=l.color;ctx.globalAlpha=active?1:.7;ctx.fill();ctx.globalAlpha=1;
   }
   });
  }
  // Always over all circles: the smallest on top, the selected one over them.
  for(const draw of bands)draw();
 }
 function drawPoints(g,w,h,r){
  const occupied=[],visible=[],id=selected(),paired=pickedLink(),project=frameProjector(g,w,h);ctx.setTransform(r,0,0,r,0,0);
  if(config.pointKm)kmPixels=config.kmPixels(g,project);
  const from=byId.get(id),links=from?config.pointLinks?.(from.f,g):config.backdrop?.(g);if(links)drawLinks(links,project,from?.f);
  for(const z of features){if(!pointShown(z,g,from))continue;const q=project(z.lon,z.lat,z),m=config.pointKm?pointRadius(z):0;if(!q||q.x<-m||q.x>w+m||q.y<-m||q.y>h+m)continue;visible.push({z,q});}
  visible.sort((a,b)=>Number(a.z.id===id)-Number(b.z.id===id)||(config.pointRadius?pointRadius(b.z)-pointRadius(a.z):0));
  for(const {z,q} of visible){const chosen=z.id===id,pr=pointRadius(z);if(config.pointGlow){ctx.beginPath();ctx.arc(q.x,q.y,pr+3,0,2*Math.PI);ctx.fillStyle=z.color+'35';ctx.fill();}ctx.beginPath();ctx.arc(q.x,q.y,pr,0,2*Math.PI);ctx.fillStyle=z.color;ctx.fill();if(config.pointSplit){const [share,color]=config.pointSplit(z.f);if(share>0){ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.arc(q.x,q.y,pr,-Math.PI/2,-Math.PI/2+share*2*Math.PI);ctx.closePath();ctx.fillStyle=color;ctx.fill();}ctx.beginPath();ctx.arc(q.x,q.y,pr,0,2*Math.PI);}ctx.strokeStyle=chosen&&!paired?'#ffff00':config.pointGlow?'#ffffff':'#26343c';ctx.lineWidth=chosen&&!paired?3:config.pointGlow?1.4:1;ctx.stroke();}
  if(links&&config.linkScale){const home=visible.find(v=>v.z.id===id);if(home)drawBridges(links,visible,home,from.f);}
  if(config.labels!==false){for(const {z,q} of visible.slice().sort((a,b)=>Number(b.z.id===id)-Number(a.z.id===id)||(config.pointRadius?pointRadius(b.z)-pointRadius(a.z):0))){label(z,q.x,pointRadius(z)>40?q.y:q.y-pointRadius(z)-10,w,h,occupied,config.pointLabel?.(z.f));const item=labelNodes.get(z.id);const lit=z.id===id||z.id===paired;if(item&&item.active!==lit){item.active=lit;window.rmSyncEarthLabelActive?.(item.el,item.active,'globe');}}}
 }
 // Cache only the static 2D fills/outlines in bounded Mercator tiles.
 // The existing projection (including Winkel Tripel and rotation) composites
 // these tiles; selection, labels and hit testing remain vector-based.
 const flatTiles=new Map();let flatTilePixels=0,flatTileHits=0,flatTileMisses=0;
 function clearFlatTiles(){for(const t of flatTiles.values()){t.canvas.width=1;t.canvas.height=1;}flatTiles.clear();flatTilePixels=0;}
 // Basins and drainage polygons can appear in many overlapping 5° cells.
 // One bit per source feature deduplicates all the cells of a tile.
 // Reading set bits in ascending order preserves the original draw order.
 let waterBits;
 function waterCandidates(x0,x1,y0,y1){
  const words=Math.ceil(features.length/32);
  if(waterBits?.length!==words)waterBits=new Uint32Array(words);
  const bits=waterBits;
  bits.fill(0);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const cell=pickGrid.get(y*100+x);
   if(!cell)continue;
   for(let j=0;j<cell.length;j++){
    const i=cell[j].index;
    bits[i>>>5]|=1<<(i&31);
   }
  }
  const list=[];
  for(let j=0;j<bits.length;j++){
   for(let word=bits[j];word;word&=word-1){
    const bit=31-Math.clz32(word&-word);
    list.push(features[j*32+bit]);
   }
  }
  return list;
 }
 function flatCandidates(a,b,c,d){
  if(!pickGrid)return features;
  const south=Math.atan(Math.sinh(-d*D))/D,north=Math.atan(Math.sinh(-c*D))/D;
  const x0=Math.floor(a/5),x1=Math.floor(b/5),y0=Math.floor(south/5),y1=Math.floor(north/5);
  if(config.riverUnderlay||KEY==='drainage-regions')return waterCandidates(x0,x1,y0,y1);
  const candidates=new Set();
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   for(const entry of pickGrid.get(y*100+x)||[])candidates.add(entry.z);
  }
  return [...candidates].sort((a,b)=>a.drawOrder-b.drawOrder);
 }
 function flatTile(level,x,y,size){
  const key=[level,x,y,size,fillOpacity].join(':');let entry=flatTiles.get(key);
  if(entry){flatTileHits++;flatTiles.delete(key);flatTiles.set(key,entry);return entry;}
  flatTileMisses++;
  const span=360/2**level,left=-180+x*span,top=-180+y*span,scale=size/span,pad=3,bleed=pad/scale;
  const tile=document.createElement('canvas');tile.width=tile.height=size+2*pad;
  const tc=tile.getContext('2d',{willReadFrequently:true});
  tc.setTransform(scale,0,0,scale,pad-left*scale,pad-top*scale);
  const a=left-bleed,b=left+span+bleed,c=top-bleed,d=top+span+bleed;
  tc.strokeStyle=outline;tc.lineWidth=(config.outlineWidth||.85)/scale*(size/512);
  // Keep the original feature order (Landforms can overlap). Clip by the
  // full tile bounds, not the current viewport, so a cached tile is reusable.
  const wanted=detail?detailGroups(detailLevel(level+1),a,b,c,d):null;
  for(const group of wanted?.groups||[{features:null,clip:null}]){
  if(group.clip){tc.save();tc.beginPath();tc.rect(group.clip[0],group.clip[1],group.clip[2],group.clip[2]);tc.clip();}
  for(const z of group.features||flatCandidates(a,b,c,d)){
   if(z.max<a||z.min>b||z.bottom<c||z.top>d)continue;
   const parts=z.parts.filter(part=>part.left<=b&&part.right>=a&&part.top<=d&&part.bottom>=c);
   if(!parts.length)continue;
   ensureFlatPaths(z);
   tc.fillStyle=z.color;
   if(config.riverUnderlay)tc.globalAlpha=fillOpacity;
   for(const part of parts)tc.fill(part.p,'evenodd');
   if(config.riverUnderlay)tc.globalAlpha=1;
   if(group.plain)tc.strokeStyle=z.color;
   for(const part of parts)tc.stroke(part.edge);
  }
  if(group.clip)tc.restore();
  }
  entry={canvas:tile,left,top,span,pad,size,missing:wanted?.missing.size?wanted.missing:null};flatTiles.set(key,entry);flatTilePixels+=tile.width*tile.height;
  // Approximately 64 MiB of RGBA tiles maximum per active renderer.
  while(flatTilePixels>16000000&&flatTiles.size>1){
   const [oldKey,old]=flatTiles.entries().next().value;
   flatTiles.delete(oldKey);flatTilePixels-=old.canvas.width*old.canvas.height;old.canvas.width=old.canvas.height=1;
  }
  return entry;
 }
 function paintFlatTiles(ctx,west,east,top,bottom,p,r){
  const level=clamp(Math.round(Math.log2(p*360/512)),0,20),count=2**level,span=360/count;
  let size=r>=1.25?768:512;
  const x0=Math.max(0,Math.floor((west+180)/span)),x1=Math.min(count-1,Math.floor((east+180)/span));
  const y0=Math.max(0,Math.floor((top+180)/span)),y1=Math.min(count-1,Math.floor((bottom+180)/span));
  const needed=Math.max(0,x1-x0+1)*Math.max(0,y1-y0+1);
  if(needed*(size+6)**2>14000000)size=512;
  if(needed*(size+6)**2>16000000&&!detail)return false; // exceptionally large display: use vectors rather than thrash the cache
  const m=ctx.getTransform();
  // Round identical adjacent tile edges to the same destination pixel.
  // This avoids hairline gaps at fractional zoom while the vector hit geometry
  // and yellow selection continue to use the exact camera coordinates.
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const t=flatTile(level,x,y,size);
   const l=Math.round(t.left*m.a+m.e),u=Math.round(t.top*m.d+m.f);
   const rr=Math.round((t.left+t.span)*m.a+m.e),bb=Math.round((t.top+t.span)*m.d+m.f);
   if(rr>l&&bb>u)ctx.drawImage(t.canvas,t.pad,t.pad,t.size,t.size,l,u,rr-l,bb-u);
  }
  ctx.restore();return true;
 }
 // Shared label layout for every ordinary polygon layer in either projection.
 // Preserve order, visibility thresholds, overlap, and existing tooltip style.
 // All DOM creation precedes layout reads; all layout reads precede position writes.
 let globeLabelSource,globeLabels;
 function drawAreaLabels(g,w,h,p,areas){
  const flat=!!g._flatCenter,zoom=Number(flat?g._flatZoom:g._zoom);
  if(config.labels===false||(basinUnderlay()&&Math.floor(zoom)!==4))return;
  // The globe's area threshold is independent of the camera. Keep
  // selection filters and overlap checks live, in the same source order.
  if(!flat){
   if(areas!==globeLabelSource){
    globeLabelSource=areas;
    globeLabels=areas.filter(z=>z.best&&z.best.score>20);
   }
   areas=globeLabels;
  }
  const id=selected(),pending=[],occupied=[];
  let project=null;
  for(const z of areas){
   const best=z.best;if(!best||(flat?best.score*p*p<3000:best.score<=20)||(config.labelFilter&&!config.labelFilter(z.f)&&z.id!==id))continue;
   const a=labelAnchor(z);if(!a)continue;
   if(!project)project=frameProjector(g,w,h);
   const q=project(a.lon,a.lat);if(!q)continue;
   const {x,y}=q;if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>w||y<0||y>h)continue;
   const name=z.f.properties.name;
   let item=labelNodes.get(z.id);
   if(item&&item.name!==name){item.el.remove();labelNodes.delete(z.id);item=null;}
   if(!item){const el=window.rmCreateMapTooltip(labelLayer,name,'rm-countries-globe-label');item={el,w:null,h:null,name};labelNodes.set(z.id,item);}
   pending.push({item,x,y});
  }
  for(const {item} of pending)if(item.w===null){item.w=item.el.offsetWidth;item.h=item.el.offsetHeight;}
  for(const {item,x,y} of pending){
   const ew=item.w||28,eh=item.h||16,rect={l:x-ew/2-4,r:x+ew/2+4,t:y-eh/2-2,b:y+eh/2+2};
   if(occupied.some(o=>rect.l<o.r&&rect.r>o.l&&rect.t<o.b&&rect.b>o.t))continue;
   occupied.push(rect);item.visible=true;item.x=Math.round(x);item.y=Math.round(y);
  }
 }
 let labelPainter=null,labelIdle=0,labelsBuilt=null;
 // Both projections: labels are pictures while the view moves, HTML at rest.
 const labelsMoving=g=>!!(g?._flatCenter?g._earthProjection.moving():g?._labelsMoving?.());
 // Turning the globe brings in labels that were never shown. Create and
 // measure them at rest, because each new one lays out the whole page again.
 function buildGlobeLabels(){
  const g=owner;
  if(!g||g._flatCenter||!labelLayer||labelPainter?.active||config.labels===false||labelsBuilt===labelLayer)return;
  labelsBuilt=labelLayer;
  const list=(isPoint||isLine?features:features.filter(z=>z.best&&z.best.score>20)).filter(z=>z.f?.properties?.name&&!labelNodes.has(z.id)&&(!config.labelFilter||config.labelFilter(z.f)));
  if(list.length>1000)return;
  const made=list.map(z=>{const name=config.pointLabel?.(z.f)||z.f.properties.name,el=window.rmCreateMapTooltip(labelLayer,name,'rm-countries-globe-label'),item={el,w:null,h:null,name,visible:false};labelNodes.set(z.id,item);return item;});
  for(const item of made){item.w=item.el.offsetWidth;item.h=item.el.offsetHeight;}
  for(const item of made)item.el.style.display='none';
  updateLabelVisibility();
 }
 function updateLabelVisibility(){
  const g=owner,paint=labelsMoving(g)&&!!window.rmEarthLabelPainter;
  if(paint){
   const fresh=[];
   labelPainter=labelPainter||window.rmEarthLabelPainter(labelLayer);
   for(const item of labelNodes.values())if(item.visible&&!labelPainter.has(item.el)&&!item.el.classList.contains('rm-earth-selected-label')){
    if(labelPainter.recall(item.el))continue;
    if(item.el.style.display)item.el.style.display='';
    fresh.push(item.el);
   }
   fresh.forEach(el=>labelPainter.add(el));
   labelPainter.begin(canvas.clientWidth,canvas.clientHeight);
  }else{
   labelPainter?.end();
   if(g&&window.rmEarthLabelPainter){
    labelPainter=labelPainter||window.rmEarthLabelPainter(labelLayer);
    const pick=shown=>()=>[...labelNodes.values()].filter(item=>!!item.visible===shown&&!item.el.classList.contains('rm-earth-selected-label')).map(item=>item.el);
    labelPainter.prepare(pick(true),g._flatCenter?null:pick(false));
    if(!g._flatCenter&&labelsBuilt!==labelLayer){clearTimeout(labelIdle);labelIdle=setTimeout(buildGlobeLabels,250);}
   }
  }
  for(const item of labelNodes.values()){
   if(paint&&labelPainter.has(item.el)){if(item.visible)labelPainter.draw(item.el,item.x,item.y);continue;}
   const style=item.el.style,display=item.visible?'':'none';
   if(item.visible){const x=item.x+'px',y=item.y+'px';if(style.left!==x)style.left=x;if(style.top!==y)style.top=y;}
   if(style.display!==display)style.display=display;
  }
 }
 // Everything a flat raster of this layer depends on, except the camera.
 // An explicit frame reset always counts as a changed input.
 let paintRevision=0;
 const flatInputs=()=>[paintRevision,features,landCoverage,fillOpacity,selected(),joinRevision];
 // Lines use the same Mercator raster. Keep their width on screen constant:
 // undo the local scale of the projection for each part.
 function paintFlatLines(g,w,h){
  const p=g._ppu(),id=selected(),{forward,weight}=window.rmEarthProjection,t=weight(g._flatZoom);
  const shown=features.filter(z=>KEY==='rivers'||!config.lineFilter||z.id===id||config.lineFilter(z.f,g,w,h));
  const tolerance=riverLOD(g,w,h).tolerance;
  g._earthProjection.paint(ctx,(ctx,w,h,r,cx,cy)=>{
   const pad=12/p,west=cx-w/(2*p)-pad,east=cx+w/(2*p)+pad,top=cy-h/(2*p)-pad,bottom=cy+h/(2*p)+pad;
   // One stroke per color, width and latitude band, selected line last.
   const groups=new Map();
   for(const z of shown){
    const chosen=lineSelected(z,id),color=chosen?'#ffff00':z.color,width=Math.round(riverWidth(z,id,g)*20)/20;
    const paths=riverPaths(z,tolerance);
    for(let i=0;i<paths.length;i++){
     const part=paths[i],bounds=lineBounds(z,i,part);
     if(bounds[0]>east||bounds[2]<west||bounds[1]>bottom||bounds[3]<top||part.length<2)continue;
     const band=t?Math.round((bounds[1]+bounds[3])/20):0,key=(chosen?'~':'')+width+color+band;
     let group=groups.get(key);
     if(!group){
      let scale=1;
      if(t){const y=clamp(band*10,-178,178),x=forward(1,y,t),o=forward(0,y,t),q=forward(0,y+1,t);scale=Math.sqrt(Math.max(.02,(x.x-o.x)*(q.z-o.z)));}
      groups.set(key,group={color,width:width/scale,path:new Path2D(),chosen});
     }
     const ys=part.ys??=Float64Array.from(part,c=>-merc(c[1]));
     for(let j=1;j<part.length;j++){group.path.moveTo(part[j-1][0],ys[j-1]);group.path.lineTo(part[j][0],ys[j]);}
    }
   }
   ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-cx*p)*r,(h/2-cy*p)*r);ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();
   ctx.lineCap='round';ctx.lineJoin='round';
   for(const group of [...groups.values()].sort((a,b)=>a.chosen-b.chosen)){ctx.strokeStyle=group.color;ctx.lineWidth=group.width/p;ctx.stroke(group.path);}
   ctx.restore();
  },flatInputs());
 }
 // While the camera moves, lines use that raster and labels follow their last
 // anchors. A settled view is drawn directly, sharp and with new placement.
 let linesMoved=false,linesReady=false;
 function followLineLabels(g,w,h){
  const view=g._earthProjection.view();
  for(const item of labelNodes.values()){
   if(!item.shown||!item.anchor)continue;
   const q=g._earthProjection.screen(item.anchor.x,item.anchor.z,view);
   item.visible=q.x>=0&&q.x<=w&&q.y>=0&&q.y<=h;
   item.x=Math.round(q.x);item.y=Math.round(q.y);
  }
 }
 function draw(g,w,h,r){
  for(const item of labelNodes.values())item.visible=false;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
  if(isLine&&g._flatCenter){
   linesMoved=g._earthProjection.moving()&&linesReady;
   if(linesMoved){paintFlatLines(g,w,h);followLineLabels(g,w,h);}
   else{
    drawLines(g,w,h,r);linesReady=true;
    for(const item of labelNodes.values()){
     item.shown=item.visible;
     item.anchor=item.visible?g._earthProjection.pick(item.x,item.y):null;
    }
   }
   updateLabelVisibility();return;
  }
  if(isPoint||isLine){if(isLine)drawLines(g,w,h,r);else drawPoints(g,w,h,r);updateLabelVisibility();return;}
  if(g._flatCenter){
   const p=g._ppu();
   let visible;
   const painted=g._earthProjection.paint(ctx,(ctx,w,h,r,cx,cy)=>{
   const wrap=(config.relief||config.artwork)&&g._flatZoom>=6,center=cx;
   const first=wrap?Math.floor((center-w/(2*p)+180)/360):0;
   const last=wrap?Math.floor((center+w/(2*p)+180)/360):0;
   for(let world=first;world<=last;world++){
   cx=center-360*world;
   const west=cx-w/(2*p),east=cx+w/(2*p),top=cy-h/(2*p),bottom=cy+h/(2*p);
   ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-cx*p)*r,(h/2-cy*p)*r);ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();if(LAND){ctx.fillStyle=LAND;ctx.fillRect(-180,-180,360,360);}
   visible=features.filter(z=>z.min<=east&&z.max>=west&&z.top<=bottom&&z.bottom>=top);
   const clip=KEY==='music'||KEY==='leaders'||KEY==='landmarks'?{west,east,top,bottom}:null;
   for(const z of visible)ensureFlatPaths(z,clip);
   if(landCoverage&&fillOpacity>0){
    ctx.fillStyle=landCoverage.color;ctx.globalAlpha=fillOpacity;
    ctx.fill(landCoverage.flat,'evenodd');ctx.globalAlpha=1;
    // At partial opacity, erase the land below the basins before drawing them.
    if(fillOpacity<1){
     ctx.globalCompositeOperation='destination-out';
     for(const z of visible)for(const part of z.parts)if(part.left<=east&&part.right>=west&&part.top<=bottom&&part.bottom>=top)ctx.fill(part.p,'evenodd');
     ctx.globalCompositeOperation='source-over';
    }
   }

   if(!(flatRasterCache&&(fillOpacity===1||config.riverUnderlay)&&paintFlatTiles(ctx,west,east,top,bottom,p,r)))for(const z of visible){ctx.fillStyle=z.color;if(fillOpacity>0){ctx.globalAlpha=fillOpacity;for(const part of z.parts)if(part.left<=east&&part.right>=west&&part.top<=bottom&&part.bottom>=top){if(config.artwork)paintCover(ctx,z,part,false);else ctx.fill(part.p,'evenodd');}ctx.globalAlpha=1;}ctx.strokeStyle=outline;ctx.lineWidth=(config.outlineWidth||.85)/p;for(const part of z.parts)if(part.left<=east&&part.right>=west&&part.top<=bottom&&part.bottom>=top)ctx.stroke(part.edge);}
   const z=byId.get(selected());if(z?.cut){ctx.strokeStyle='#ffff00';ctx.lineWidth=5/p;ctx.lineJoin='round';ctx.stroke(flatOutline(z));}else if(z){ensureFlatPaths(z);ctx.strokeStyle='#ffff00';ctx.lineWidth=5/p;ctx.lineJoin='round';for(const part of z.parts)if(part.left<=east&&part.right>=west&&part.top<=bottom&&part.bottom>=top)ctx.stroke(part.selectionEdge||part.edge);}
   ctx.restore();
   }
   return visible;
   },flatInputs(),riverArea||KEY==='drainage-regions');
   drawAreaLabels(g,w,h,p,painted||visible||[]);
  }else if(!riverArea||(config.riverUnderlay&&Math.floor(g._zoom)===4)){
   drawAreaLabels(g,w,h,0,features);
  }
  updateLabelVisibility();
 }
 function stop(){if(raf)cancelVectorFrame(raf);raf=0;detach();if(flatRasterCache)clearFlatTiles();if(credit){window.map?.attributionControl?.removeAttribution(CREDIT);credit=false;}}
 function tick(){
  raf=0;if(!visualActive()){stop();return;}if(document.hidden){if(!config.retainOnHide)stop();return;}raf=requestVectorFrame(tick);ensure();const g=scene();if(!g||!data){if(owner)detach();return;}attach(g);if(!credit){window.map?.attributionControl?.addAttribution(CREDIT);credit=true;}
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,(config.fillOpacityControl||KEY==='rivers')?1:2);if(!w||!h)return;
  const globeRivers=isLine&&!g._flatCenter&&!!window.rmEarthGlobeVectorTools;
  const globeOnly=!g._flatCenter&&(globeRivers||(!isPoint&&!isLine&&!config.poster));
  const cw=globeOnly?1:Math.round(w*r),ch=globeOnly?1:Math.round(h*r);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;frame='';}
  if(config.poster){
   const camera=config.poster.camera(g);
   if(camera.revision!==posterPanelRevision){
    posterPanelRevision=camera.revision;
    hidePanel();
   }
   showPanel();
   const panelBounds=panel?.getBoundingClientRect();
   const mapBounds=canvas.getBoundingClientRect();
   const available=panelBounds&&panelBounds.height>h*.55&&panelBounds.left>mapBounds.left+w*.45
    ?panelBounds.left-mapBounds.left:w;
   const key=[w,h,r,available,selected(),camera.lng,camera.lat,camera.zoom,camera.revision].join('|');
   if(key!==frame){frame=key;config.poster.draw(ctx,w,h,r,available,selected(),camera);}
   return;
  }
  if(!isPoint&&!isLine&&!g._flatCenter)drawGlobe(g,w,h,r);
  if(globeRivers)syncRiverMesh(g,w,h);
  showPanel();
  if(globeRivers||(!g._flatCenter&&config.riverUnderlay)){
   if(!leaveFrame){
    leaveFrame=followRiverFrame(g._scene,()=>{
     if(g===owner&&g._container)drawFrame(g,canvas.clientWidth,canvas.clientHeight,1);
    });
    g.__rmGlobeTilesDirty=true;
   }
   return;
  }
  drawFrame(g,w,h,r);
 }
 function drawFrame(g,w,h,r){
  if(config.riverUnderlay&&g._flatCenter)fillOpacity=basinFillOpacity(g._flatZoom);
  const key=g._flatCenter?[w,h,r,selectionText(),fillOpacity,g._earthProjection.revision,g._flatCenter.x,g._flatCenter.z,g._ppu()]:[w,h,r,selectionText(),...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements];
  if(!g._flatCenter&&isLine)key.push(mesh?.userData.style,window.rmEarthRiversBasinUnderlay?.stats().ready);
  const next=key.concat(basinUnderlay()).join('|');
  if(next===frame&&!(labelPainter?.active&&!labelsMoving(g))&&!(g._flatCenter&&(isLine?linesMoved&&!g._earthProjection.moving():g._earthProjection.pending(ctx))))return;
  if(!frame)paintRevision++;
  // The globe repaints transparent fills from scratch; the flat map reuses its raster.
  if(!g._flatCenter&&config.fillOpacityControl&&performance.now()-(canvas.__lastDraw||0)<100)return;
  canvas.__lastDraw=performance.now();frame=next;draw(g,w,h,r);
 }
 function sync(){
  syncControls();
  const visibleLayer=visualActive();
  if(visibleLayer&&document.hidden&&config.retainOnHide){
   // Suspend drawing without removing the current canvas, globe texture or detail.
   if(raf)cancelVectorFrame(raf);
   raf=0;
   return;
  }
  if(visibleLayer&&!document.hidden){ensure();if(!raf)raf=requestVectorFrame(tick);}else{if(owner||raf)stop();if(earth()&&!active()&&selected())write('');}
 }
 function setPointFilter(fn){pointFilter=typeof fn==='function'?fn:null;const z=byId.get(selected());if(z&&!pointVisible(z))close();frame='';}
 function selectPoint(id,fit=true){const z=byId.get(String(id));if(!isPoint||!active()||!z||!pointVisible(z)||!owner)return false;write(z.id);frame='';showPanel();if(fit){window.rmMapViewStateIsolation?.cancelPendingProjection('earth');fitPoint(z.f);}return true;}
 const api={borders:config.poster?null:isPoint||isLine&&KEY!=='rivers'?'below':'above',active,legend,syncControls,getFillOpacity,setFillOpacity,setPointFilter,selectPoint,getData:()=>data,mapClick,hit:(g,e)=>{if(!data||g!==owner)return false;return !!pickLink(g,e)||!!pickEvent(g,e);},close,navigate,fitFeature,stats:()=>({ready:!!data,features:features.length,projection:owner?(owner._flatCenter?'2d':'3d'):null,selected:selected(),vector:!!mesh&&!rasterGlobe,globeTexture:!!mesh&&rasterGlobe,fillOpacity,flatCache:flatRasterCache?{tiles:flatTiles.size,hits:flatTileHits,misses:flatTileMisses}:undefined,error}),pick:(lat,lon)=>isPoint?(features.find(z=>z.lat===lat&&z.lon===lon)?.id||null):isLine?null:(pick(lon,lat)?.id||null),sync};
 const style=document.createElement('style');style.textContent='.rm-marine-country-labels>.rm-countries-globe-label-layer:not(.rm-marine-label-layer),.rm-marine-country-labels .rm-timezones-country-label,.rm-marine-country-labels .rm-eez-base-label,.rm-marine-country-labels .rm-countries-base-label{display:none!important;pointer-events:none!important}.rm-marine-label-layer{z-index:4;pointer-events:none}';document.head.appendChild(style);
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);['rmroute','popstate','rm-earth-globe-options','pageshow','focus'].forEach(t=>window.addEventListener(t,sync));document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))close();});sync();return api;
 }
 window.RMLayers.registerRenderer('polygon',createVectorRenderer);
 window.RMLayers.registerRenderer('point',createVectorRenderer);
 window.RMLayers.registerRenderer('line',createVectorRenderer);
 // Zoom of the 2D map with the same scale. The globe itself keeps the camera distance.
window.rmEarthLineZoom=function(g){
 if(g._flatCenter)return Number(g._flatZoom)||0;
 const c=g._camera,d=c?.position?.length?.()||3;
 return Math.log2(g._container.clientHeight/2/Math.tan((c?.fov||38)*Math.PI/360)/Math.max(.001,d-1)*Math.PI/180*360/256);
};
window.rmEarthRoads=window.rmRegisterLayer({
  id:'85',key:'roads',geometry:'line',selectionParam:'road',name:'Roads',nameCs:'Silnice',priority:36,
  data:'/data/roads.geojson?v=20261222-1',
  fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/c8b830db4893ac95d2f098b6d3725c12c1ef55a9/data/roads.geojson',
  credit:'Roads: <a href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/roads/">Natural Earth 1:10m</a>',
  minFeatures:22511,background:false,
  categoryField:'m',categories:[
   {value:1,color:'#e24422',name:'Motorways and expressways',nameCs:'Dálnice a rychlostní silnice'},
   {value:0,color:'#ed941e',name:'Main roads',nameCs:'Hlavní silnice'}
  ],
  transformData:d=>{
   const cz=/^cs/i.test(document.documentElement.lang);
   for(const {properties:p} of d.features){
    p.kind=p.m?(cz?'Dálnice / rychlostní silnice':'Motorway / expressway'):(cz?'Hlavní silnice':'Main road');
    if(!p.name)p.name=p.kind;
   }
   return d;
  },
  lineFilter:(f,g)=>!f.properties.detail||window.rmEarthLineZoom(g)>=5,
  featureLineWidth:f=>f.properties.m?1.65:.85,
  labels:false,
  fields:[{key:'kind',name:'Road class',nameCs:'Kategorie'},{key:'km',name:'Mapped length (approx. km)',nameCs:'Délka úseku (přibl. km)'}]
 });
 // Airports; a selected one shows its flights (scripts/build-airports.py). A flight is the
// shortest way between two airports; the file holds turning points only where it
// goes around closed airspace.
(function(){
 const R=Math.PI/180,file='/data/airports.json.gz?v=20261230-2',czech=()=>/^cs/i.test(document.documentElement.lang);
 const unit=c=>{const a=c[0]*R,b=c[1]*R;return [Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b)];};
 const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])));
 let country;const countryName=code=>{try{country||=new Intl.DisplayNames([czech()?'cs':'en'],{type:'region'});return country.of(code);}catch(e){return code;}};
 const length=points=>{let sum=0;for(let i=1;i<points.length;i++)sum+=angle(unit(points[i-1]),unit(points[i]))*6371;return Math.round(sum);};
 // Great circles through all points, cut where they cross the date line.
 function curve(points,step=1.6){
  const paths=[[points[0]]];
  for(let i=1;i<points.length;i++){
   const a=unit(points[i-1]),b=unit(points[i]),w=angle(a,b),n=Math.max(1,Math.ceil(w/R/step)),s=Math.sin(w);
   for(let k=1;k<=n;k++){
    const t=k/n,p=s<1e-6?1-t:Math.sin((1-t)*w)/s,q=s<1e-6?t:Math.sin(t*w)/s,x=p*a[0]+q*b[0],y=p*a[1]+q*b[1],z=p*a[2]+q*b[2];
    const c=k===n?points[i]:[Math.atan2(y,x)/R,Math.asin(Math.max(-1,Math.min(1,z)))/R],path=paths[paths.length-1],last=path[path.length-1];
    if(Math.abs(c[0]-last[0])>180){
     const side=last[0]>0?180:-180,far=c[0]+2*side,u=(side-last[0])/((far-last[0])||1),lat=last[1]+(c[1]-last[1])*u;
     path.push([side,lat]);paths.push([[-side,lat]]);
    }
    paths[paths.length-1].push(c);
   }
  }
  return paths.filter(p=>p.length>1);
 }
 const zoom=g=>window.rmEarthLineZoom(g),credit='<a href="https://ourairports.com/data/">OurAirports</a>',flights='Flights: <a href="https://openflights.org/data">OpenFlights</a> 2014, adapted (<a href="https://opendatacommons.org/licenses/odbl/">ODbL</a>)';
 const point=f=>typeof f.geometry.coordinates[0]==='number'?f.geometry.coordinates:f.geometry.coordinates[0];
 const track=(d,r)=>[point(d.features[r[0]]),...r.slice(3).map(c=>[c[0]/100,c[1]/100]),point(d.features[r[1]])];
 const city=p=>p.g||p.n;
 let links=new Map(),drawn={id:'',groups:[]};
 window.rmEarthAirports=window.rmRegisterLayer({
  id:'99',key:'airports',type:'airport',selectionParam:'airport',geometry:'point',name:'Airports',nameCs:'Letiště',priority:36.6,
  compact:[file],minFeatures:2000,background:false,radius:3,pointZoom:9,
  categoryField:'c',categories:[
   {value:2,color:'#e4452f',name:'100+ direct destinations',nameCs:'100+ přímých spojení'},
   {value:1,color:'#f29a1f',name:'30–99',nameCs:'30–99'},
   {value:0,color:'#2f7fc1',name:'Fewer than 30',nameCs:'Méně než 30'}
  ],
  loadSupplement:()=>fetch('/data/airport-descriptions.json?v=1').then(r=>r.ok?r.json():null).catch(()=>null),
  transformData:async(d,supplement)=>{
   const descriptions=await supplement;
   links=new Map();drawn={id:'',groups:[]};
   for(const r of d.routes){
    const km=length(track(d,r));
    for(const [a,b] of [[r[0],r[1]],[r[1],r[0]]]){const p=d.features[a].properties;(links.get(p.id)||links.set(p.id,[]).get(p.id)).push({to:d.features[b].properties,km,n:r[2],track:()=>track(d,r)});}
   }
   for(const f of d.features){
    const p=f.properties,to=(links.get(p.id)||[]).sort((a,b)=>b.n-a.n||b.to.d-a.to.d);
    f.geometry.coordinates=point(f);
    p.c=p.d>=100?2:p.d>=30?1:0;p.name=p.n+' ('+p.id+')';p.codes=p.id+' / '+p.o;p.country=countryName(p.i);
    if(p.h!=null)p.height=p.h+' m';if(p.w)p.wiki=p.w;
    const entry=descriptions?.[p.id];
    if(entry){p.desc=entry.desc;p.descCs=entry.descCs;}
    if(to.length){
     p.places=to.length;p.top=[...new Set(to.map(l=>city(l.to)))].slice(0,8).join(', ');
     const far=to.reduce((a,b)=>b.km>a.km?b:a);p.far=city(far.to)+' ('+far.km.toLocaleString(czech()?'cs-CZ':'en-US')+' km)';
    }
   }
   return d;
  },
  popup:f=>{
   const id=f.properties.id;
   if(!['AMS','FRA','CDG','IST','ATL','PEK','ORD','DFW','DXB','MUC','DEN','LHR','IAH','LGW','JFK','BCN','PVG','FCO','MAD','EWR','STN','CAN','BRU'].includes(id))return {};
   const src='/airport-'+id+'.png';
   return {__rm_media_html:
    '<img class="rm-pop-photo" data-rm-kind="img" src="'+src+'" data-rm-full="'+src+'" alt="'+id+'" width="1536" height="1024" loading="lazy" style="aspect-ratio:3/2!important;object-fit:cover!important;width:100%;height:auto!important">'};
  },
  pointRadius:f=>2.2+Math.sqrt(f.properties.d||0)*.4,
  pointLabel:f=>city(f.properties)+' '+f.properties.id,
  labelFilter:f=>f.properties.d>=20,
  pointLod:(f,g,chosen)=>{
   if(chosen){if(drawn.near!==chosen.properties.id){drawn.near=chosen.properties.id;drawn.set=new Set((links.get(drawn.near)||[]).map(l=>l.to.id));}if(drawn.set.size)return drawn.set.has(f.properties.id);}
   const z=zoom(g),d=f.properties.d;return z>=6||(z>=5?d>=3:z>=4?d>=10:z>=3?d>=25:d>=60);
  },
  pointLinks:f=>{
   const id=f.properties.id;
   if(drawn.id!==id){drawn.id=id;drawn.groups=[{color:'#3f6fb5',width:1.3,paths:(links.get(id)||[]).flatMap(l=>curve(l.track()))}];}
   return drawn.groups;
  },
  credit:'Airports: '+credit+' · '+flights,
  fields:[{key:'g',name:'City',nameCs:'Město'},{key:'country',name:'Country',nameCs:'Země'},{key:'codes',name:'Codes (IATA / ICAO)',nameCs:'Kódy (IATA / ICAO)'},{key:'height',name:'Elevation',nameCs:'Nadmořská výška'},{key:'places',name:'Direct destinations (2014)',nameCs:'Přímá spojení (2014)'},{key:'top',name:'Most airlines fly to',nameCs:'Nejvíc aerolinek létá do'},{key:'far',name:'Farthest flight',nameCs:'Nejdelší let'}]
 });
 // Sea routes between the main ports (scripts/build-sea-routes.py). Without a selected port the
 // map shows all lanes; a port shows its own routes and ?port=NLRTM-SGSIN one of them.
 const LANES=['#4f7fb8','#e58a1b','#cf2e3a'],KNOTS=16;
 const STRAITS=[['Suez Canal','Suezský průplav'],['Panama Canal','Panamský průplav'],['Bab-el-Mandeb','Báb al-Mandab'],['Strait of Gibraltar','Gibraltarský průliv'],['Strait of Malacca','Malacký průliv'],['Strait of Hormuz','Hormuzský průliv'],['Bosporus','Bospor'],['Strait of Dover','Doverský průliv'],['Cape of Good Hope','Mys Dobré naděje'],['Strait of Magellan','Magalhãesův průliv']];
 let sea=null,seaLanes=null,sailed={id:'',groups:[]};
 const unpack=list=>{const out=[];let x=0,y=0;for(let i=0;i<list.length;i+=2)out.push([(x+=list[i])/100,(y+=list[i+1])/100]);return out;};
 const seaNumber=v=>Math.round(v).toLocaleString(czech()?'cs-CZ':'en-US');
 const sailing=km=>{
  const hours=km/1.852/KNOTS,days=hours/24,n=hours<36?Math.max(1,Math.round(hours)):Math.round(days),few=n>1&&n<5;
  if(hours<36)return n+(czech()?' h':n>1?' hours':' hour');
  return n+(czech()?(few?' dny':' dní'):' days');
 };
 const portLink=id=>{const url=new URL(location.href);url.searchParams.set('port',id);return 'data-select="'+id+'" href="'+(url.pathname+url.search).replace(/&/g,'&amp;')+'"';};
 const seaRoutes=f=>sea.get(f.properties.id)||[];
 let seaView={};
 // A selected route stays on the map alone.
 const seaShown=f=>{
  if(seaView.f===f&&seaView.search===location.search)return seaView;
  const key=new URLSearchParams(location.search).get('port')||'',to=key.split('-')[1],all=seaRoutes(f),one=to&&all.filter(r=>r.to.properties.id===to);
  return seaView={f,search:location.search,key:f.properties.id+'|'+key,routes:one?.length?one:all};
 };
 window.rmEarthSeaRoutes=window.rmRegisterLayer({
  id:'105',key:'sea-routes',type:'port',selectionParam:'port',geometry:'point',name:'Ports & Sea Routes',nameCs:'Přístavy a námořní trasy',priority:36.65,
  compact:['/data/sea-routes.json.gz?v=3'],minFeatures:190,background:false,radius:3,pointZoom:5,
  color:()=>'#17456e',
  legend:'note',legendTitle:'Ports & Sea Routes',legendTitleCs:'Přístavy a námořní trasy',
  legendRows:[{color:LANES[2],name:'Main routes',nameCs:'Hlavní trasy',symbol:'line'},{color:LANES[1],name:'Secondary routes',nameCs:'Vedlejší trasy',symbol:'line'},{color:LANES[0],name:'Other routes',nameCs:'Ostatní trasy',symbol:'line'},{color:'#17456e',name:'Port',nameCs:'Přístav',symbol:'point'}],
  legendNote:'Shortest ways by sea. Their importance is estimated from the size of the ports.',legendNoteCs:'Nejkratší cesty po moři. Význam tras je odhad podle velikosti přístavů.',
  transformData:d=>{
   sea=new Map();sailed={id:'',groups:[]};
   seaLanes=d.lanes.map((lines,k)=>({color:LANES[k],width:[.8,1.5,2.6][k],paths:lines.flatMap(l=>curve(unpack(l),5))}));
   for(const f of d.features){
    const p=f.properties;f.geometry.coordinates=point(f);
    p.name=czech()&&p.cs||p.n;p.country=countryName(p.id.slice(0,2));
    if(p.t)p.boxes=czech()?(p.t/1000).toLocaleString('cs-CZ',{maximumFractionDigits:1})+' mil. TEU':(p.t/1000).toLocaleString('en-US',{maximumFractionDigits:1})+' million TEU';
   }
   for(const [a,b,km,way,straits] of d.routes)for(const [from,to] of [[a,b],[b,a]]){
    const id=d.features[from].properties.id;(sea.get(id)||sea.set(id,[]).get(id)).push({to:d.features[to],km,way,straits});
   }
   // The world ports have a route to everyone; they show the large ports and the nearest ones.
   const world=new Set([...sea].filter(([,list])=>list.length>60).map(([id])=>id));
   for(const [id,list] of sea){list.sort((a,b)=>a.km-b.km);if(world.has(id))sea.set(id,list.filter((r,i)=>i<6||r.to.properties.t>=5000||world.has(r.to.properties.id)));}
   return d;
  },
  pointRadius:f=>2.6+Math.sqrt(f.properties.t||0)/45,
  pointLod:(f,g,chosen)=>{
   if(chosen){const {key,routes}=seaShown(chosen);if(sailed.near!==key){sailed.near=key;sailed.set=new Set(routes.map(r=>r.to.properties.id));}return sailed.set.has(f.properties.id);}
   return true;
  },
  backdrop:()=>seaLanes,
  pointLinks:f=>{
   const {key,routes}=seaShown(f);
   if(sailed.id!==key){sailed.id=key;sailed.groups=routes.map(r=>({to:r.to.properties.id,color:'#cf2e3a',width:routes.length>1?1.6:2.6,paths:curve(unpack(r.way),5)}));}
   return sailed.groups;
  },
  linkIds:f=>seaRoutes(f).map(r=>r.to.properties.id),
  linkFeature:(f,to,onFlat)=>{
   const paths=curve(unpack(seaRoutes(f).find(r=>r.to.properties.id===to).way)),ring=paths.flat();
   // Over the edge of the flat map the route takes its whole width.
   if(onFlat&&paths.length>1)for(let lon=-180;lon<=180;lon+=20)ring.push([lon,ring[0][1]]);
   return {type:'Feature',properties:{...f.properties},geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]}};
  },
  popup:(f,to)=>{
   const cs=czech(),row=(name,value)=>'<div class="pop-row"><span>'+name+': '+value+'</span></div>',speed='<small>'+(cs?'Nejkratší cesta po moři, rychlost '+KNOTS+' uzlů (30 km/h).':'Shortest way by sea at '+KNOTS+' knots (30 km/h).')+'</small>';
   if(to){
    const r=seaRoutes(f).find(r=>r.to.properties.id===to),via=STRAITS.filter((s,i)=>r.straits>>i&1).map(s=>s[cs?1:0]);
    return {name:f.properties.name+' ↔ '+r.to.properties.name,__rm_facts_html:'<div class="rm-sea">'+row(cs?'Délka':'Distance',seaNumber(r.km)+' km ('+seaNumber(r.km/1.852)+(cs?' námořních mil)':' nautical miles)'))
     +row(cs?'Doba plavby':'Sailing time',sailing(r.km))+(via.length?row(cs?'Vede přes':'Passes',via.join(', ')):'')
     +[f,r.to].map(o=>'<a class="rm-sea-row" '+portLink(o.properties.id)+'><span>'+o.properties.name+'</span><b>'+o.properties.country+'</b></a>').join('')+speed+'</div>'};
   }
   const p=f.properties;
   return {__rm_facts_html:'<div class="rm-sea">'+row(cs?'Země':'Country',p.country)+(p.boxes?row(cs?'Kontejnery 2024':'Containers 2024',p.boxes):'')
    +seaRoutes(f).map(r=>'<a class="rm-sea-row" '+portLink(p.id+'-'+r.to.properties.id)+'><span>'+r.to.properties.name+'</span><b>'+seaNumber(r.km)+' km</b><em>'+sailing(r.km)+'</em></a>').join('')+speed+'</div>'};
  },
  credit:'Sea routes: <a href="https://github.com/eurostat/searoute">Eurostat SeaRoute</a>, <a href="https://github.com/genthalili/searoute-py">searoute-py</a>, adapted · Containers: <a href="https://en.wikipedia.org/wiki/List_of_busiest_container_ports">Wikipedia</a>'
 });
 // Trade in goods (scripts/build-trade.py): the main partners of the selected country. Amounts are in millions of US dollars.
 const OUT='#961c81',IN='#f39301',names={HK:['Hong Kong','Hongkong'],MO:['Macao','Macao'],PS:['West Bank and Gaza','Západní břeh a Gaza']};
 const land=i=>names[i]?.[czech()?1:0]||countryName(i);
 const money=v=>{
  const big=v>=1e6,mid=v>=1000,n=big?v/1e6:mid?v/1000:v,text=n.toLocaleString(czech()?'cs-CZ':'en-US',{maximumFractionDigits:big?2:n<10?1:0});
  return czech()?text+(big?' bil. $':mid?' mld. $':' mil. $'):'$'+text+(big?' trillion':mid?' billion':' million');
 };
 let trade=null,czechTrade=1,shown={id:'',groups:[],near:null};
 // The flat map gets straight lines the shorter way round, over the map edge if needed;
 // the globe gets great circles.
 const flat=g=>!!g._flatCenter;
 function straight(a,b){
  const turn=b[0]-a[0]>180?-360:b[0]-a[0]<-180?360:0;if(!turn)return [[a,b]];
  const edge=turn>0?180:-180,lat=a[1]+(b[1]-a[1])*(edge-a[0])/(b[0]+turn-a[0]);
  return [[a,[edge,lat]],[[-edge,lat],b]];
 }
 // Both directions side by side, the pair centred on the way: each moves by half of the other.
 const line=(g,a,b,width,color,other)=>({color,width,side:other/2,paths:flat(g)?straight(a,b):curve([a,b])});
 const spot=n=>trade.features[n].geometry.coordinates,partners=f=>trade.links[f.properties.n];
 // The panel: both totals and the balance, then the same for every main partner.
 const short=v=>{
  if(czech())return money(v).replace(' $','');
  return money(v).replace(' trillion','T').replace(' billion','B').replace(' million','M');
 };
 const balance=(x,m,text)=>'<b class="rm-trade-balance '+(x>=m?'out':'in')+'">'+(x>=m?'+':'−')+text(Math.abs(x-m))+'</b>';
 const sum=(kind,name,v,total)=>'<div class="rm-trade-sum '+kind+'"><div><span>'+name+'</span><b>'+money(v)+'</b></div><i style="width:'+(v/(total||1)*100).toFixed(1)+'%"></i></div>';
 // Countries in the panel are links: to a country (DEU) or to its line with another (DEU-POL).
 const link=id=>{const url=new URL(location.href);url.searchParams.set('trade',id);return 'data-select="'+id+'" href="'+(url.pathname+url.search).replace(/&/g,'&amp;')+'"';};
 // The panel of one link: both directions, the balance and its weight for either country.
 function pairPanel(f,o){
  const cs=czech(),list=partners(f),place=list.findIndex(l=>l[0]===o.properties.n),[,x,m]=list[place],back=partners(o).find(l=>l[0]===f.properties.n);
  const a=f.properties.name,b=o.properties.name,all=p=>p.x+p.m||1,percent=v=>(v*100).toLocaleString(cs?'cs-CZ':'en-US',{maximumFractionDigits:1})+(cs?' %':'%');
  const share=(o,v)=>'<div class="rm-trade-share"><div><a '+link(o.properties.id)+'>'+o.properties.name+'</a><b>'+percent(v)+'</b></div><div><i style="width:'+Math.min(100,v*100).toFixed(1)+'%"></i></div></div>';
  return {name:a+' ↔ '+b,__rm_facts_html:'<div class="rm-trade">'+sum('out',a+' → '+b,x,Math.max(x,m))+sum('in',b+' → '+a,m,Math.max(x,m))
   +'<div class="rm-trade-head"><span>'+a+': '+(cs?'bilance 2025':'balance 2025')+'</span>'+balance(x,m,money)+'</div>'
   +'<strong>'+(cs?'Podíl na celém obchodu země':'Share of all trade of the country')+'</strong>'+share(f,(x+m)/all(f.properties))+(back?share(o,(back[1]+back[2])/all(o.properties)):'')
   +'<small>'+a+': '+(cs?'partner č. ':'partner no. ')+(place+1)+'</small></div>'};
 }
 function chart(f){
  const p=f.properties,cs=czech(),list=partners(f),most=Math.max(...list.flatMap(l=>[l[1],l[2]]),1e-9),total=Math.max(p.x,p.m,1e-9);
  const bar=(kind,v,max,text)=>'<div class="rm-trade-bar '+kind+'"><i style="width:'+(v/max*100).toFixed(1)+'%"></i><span>'+text+'</span></div>';
  return '<div class="rm-trade">'+sum('out',cs?'Vývoz':'Exports',p.x,total)+sum('in',cs?'Dovoz':'Imports',p.m,total)
   +'<div class="rm-trade-head"><span>'+(cs?'Bilance 2025':'Balance 2025')+'</span>'+balance(p.x,p.m,money)+'</div>'
   +list.map(([n,x,m])=>'<a class="rm-trade-row" '+link(p.id+'-'+trade.features[n].properties.id)+'><span>'+land(trade.features[n].properties.i)+'</span><div>'+bar('out',x,most,x?short(x):'0')+bar('in',m,most,m?short(m):'0')+'</div>'+balance(x,m,short)+'</a>').join('')
   +(p.mirror?'<small>'+(cs?'Podle záznamů obchodních partnerů':'From the records of trade partners')+'</small>':'')+'</div>';
 }
 window.rmEarthTrade=window.rmRegisterLayer({
  id:'103',key:'trade',type:'trade',selectionParam:'trade',geometry:'point',name:'Trade',nameCs:'Obchod',priority:53.5,
  compact:['/data/trade-2025-top30.json.gz?v=1'],minFeatures:200,background:false,radius:3,pointZoom:4,
  categoryField:'c',categories:[
   {value:1,color:OUT,name:'Exports',nameCs:'Vývoz'},
   {value:0,color:IN,name:'Imports',nameCs:'Dovoz'}
  ],
  legend:'note',legendTitle:'Trade 2025',legendTitleCs:'Obchod 2025',legendRows:[{color:OUT,name:'Exports',nameCs:'Vývoz',symbol:'point'},{color:IN,name:'Imports',nameCs:'Dovoz',symbol:'point'}],
  transformData:d=>{
   trade=d;shown={id:'',groups:[],near:null};
   d.features.forEach((f,n)=>{
    const p=f.properties;
    f.geometry.coordinates=point(f);if(p.id==='CZE'){f.geometry.coordinates=[15,49.9];czechTrade=p.x+p.m;}p.n=n;p.name=land(p.i);p.c=1;
   });
   return d;
  },
  pointRadius:f=>2.9+Math.sqrt((f.properties.x+f.properties.m)/6.4e6)*26.7,
  // Zoomed in, the circles keep their size on the ground: the Czech one is a third larger
  // than what fits into Czechia (98 km to the border) and the others follow by their trade.
  pointKm:f=>131*Math.sqrt((f.properties.x+f.properties.m)/czechTrade),
  // Lines grow together with the circles; the widest pair never takes more than 70% of the selected one.
  linkScale:(km,f)=>{
   const size=v=>2.9+Math.sqrt(v/6.4e6)*26.7,v=f.properties.x+f.properties.m,radius=Math.max(size(v),98*km*Math.sqrt(v/czechTrade));
   return Math.min(Math.max(1,98*km/size(czechTrade)),1.4*radius/shown.pair);
  },
  kmPixels:(g,project)=>{
   if(!flat(g))return 256*2**zoom(g)/360/111.2;
   const a=project(15,49.4),b=project(15,50.4);return a&&b?Math.hypot(a.x-b.x,a.y-b.y)/111.2:0;
  },
  pointLod:(f,g,chosen)=>{
   if(chosen){
    if(shown.near!==chosen.properties.id){shown.near=chosen.properties.id;shown.set=new Set(partners(chosen).map(l=>l[0]));}
    return shown.set.has(f.properties.n);
   }
   const z=zoom(g),v=f.properties.x+f.properties.m;return z>=4||v>=(z>=3?5e3:4e4);
  },
  pointLinks:(f,g)=>{
   const key=f.properties.id+flat(g);
   if(shown.id!==key){
    const home=f.geometry.coordinates,list=partners(f),most=Math.max(...list.flatMap(l=>[l[1],l[2]]),1e-9),width=v=>1.1+v/most*14.6;
    shown.id=key;shown.pair=Math.max(...list.map(l=>width(l[1])+width(l[2])),1);
    shown.groups=list.flatMap(([n,x,m])=>[x&&{v:x,to:trade.features[n].properties.id,...line(g,home,spot(n),width(x),OUT,m&&width(m))},m&&{v:m,to:trade.features[n].properties.id,back:true,...line(g,spot(n),home,width(m),IN,x&&width(x))}]).filter(Boolean).sort((a,b)=>b.v-a.v);
   }
   return shown.groups;
  },
  credit:'Trade: <a href="https://data.imf.org/en/datasets/IMF.STA:IMTS">International Monetary Fund</a>, International Trade in Goods 2025, adapted',
  // Every circle is all trade of the country: exports on the left, imports on the right.
  pointSplit:({properties:p})=>[p.m/(p.x+p.m||1),IN],
  // The link itself can be selected too: ?trade=DEU-POL.
  // The same view as zoom 6 of the flat map.
  globeFit:f=>{
   const [lon,lat]=f.geometry.coordinates,h=6.5,w=h/Math.max(.2,Math.cos(lat*R)),up=Math.min(84,lat+h),down=Math.max(-84,lat-h);
   return {type:'Feature',properties:f.properties,geometry:{type:'Polygon',coordinates:[[[lon-w,lat],[lon,up],[lon+w,lat],[lon,down],[lon-w,lat]]]}};
  },
  linkFeature:(f,to,onFlat)=>{
   const o=trade.features.find(o=>o.properties.id===to),a=f.geometry.coordinates,b=o.geometry.coordinates,ring=[];
   for(const e of [f,o]){
    const [lon,lat]=e.geometry.coordinates,r=131*Math.sqrt((e.properties.x+e.properties.m)/czechTrade)/111.2,wide=Math.min(60,r/Math.max(.2,Math.cos(lat*R)));
    ring.push([lon-wide,lat],[lon,Math.min(84,lat+r)],[lon+wide,lat],[lon,Math.max(-84,lat-r)]);
   }
   // Over the edge of the flat map the line takes its whole width.
   if(!onFlat)ring.push(...curve([a,b]).flat());else if(Math.abs(a[0]-b[0])>180)for(let lon=-180;lon<=180;lon+=20)ring.push([lon,(a[1]+b[1])/2]);
   return {type:'Feature',properties:{...f.properties},geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]}};
  },
  linkIds:f=>partners(f).map(l=>trade.features[l[0]].properties.id),
  popup:(f,to)=>to?pairPanel(f,trade.features.find(o=>o.properties.id===to)):{__rm_facts_html:chart(f)}
 });
})();
// Railways: Natural Earth, high-speed lines from OpenStreetMap.
// m: 2 high-speed, 1 main, 0 other. z: first zoom that shows the line.
window.rmEarthRailways=window.rmRegisterLayer({
  id:'98',key:'railways',type:'railway',geometry:'line',selectionParam:'railway',name:'Railways',nameCs:'Železnice',priority:36.5,
  compact:['/data/railways.json.gz?v=20261230-1'],
  credit:'Railways: <a href="https://www.naturalearthdata.com/">Natural Earth</a>, high-speed © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, simplified (<a href="https://opendatacommons.org/licenses/odbl/">ODbL</a>)',
  minFeatures:5000,background:false,
  categoryField:'m',categories:[
   {value:2,color:'#d6186b',name:'High-speed lines',nameCs:'Vysokorychlostní tratě'},
   {value:1,color:'#34418f',name:'Main lines',nameCs:'Hlavní tratě'},
   {value:0,color:'#7a86c4',name:'Other lines',nameCs:'Ostatní tratě'}
  ],
  transformData:d=>{
   const cz=/^cs/i.test(document.documentElement.lang),kinds=cz?['Ostatní trať','Hlavní trať','Vysokorychlostní trať']:['Other line','Main line','High-speed line'];
   for(const {properties:p} of d.features){
    p.kind=kinds[p.m];p.name=p.e||p.n||p.kind;p.local=p.e?p.n:'';p.country=d.countries[p.a]?.[cz?1:0]||'';
    if(p.s)p.speed=p.s+' km/h';
    if(p.w!=null)p.power=(cz?['Ne','Ano','Částečně']:['No','Yes','Partly'])[p.w];
   }
   return d;
  },
  lineFilter:(f,g)=>!f.properties.z||Math.floor(window.rmEarthLineZoom(g))>=f.properties.z,
  featureLineWidth:f=>[.8,1.1,1.9][f.properties.m],
  labels:false,
  fields:[{key:'kind',name:'Class',nameCs:'Kategorie'},{key:'local',name:'Local name',nameCs:'Místní název'},{key:'country',name:'Country',nameCs:'Země'},{key:'speed',name:'Top speed on the line',nameCs:'Nejvyšší rychlost na trati'},{key:'power',name:'Electrified',nameCs:'Elektrifikovaná'},{key:'km',name:'Mapped length (approx. km)',nameCs:'Délka (přibl. km)'}]
});
let basinDescriptionRequest;
function loadBasinDescriptions(){
  if(!basinDescriptionRequest){
    basinDescriptionRequest=fetch('/data/river-basin-descriptions.json?v=1').then(response=>{
      if(!response.ok)throw Error('HTTP '+response.status);
      return response.json();
    }).catch(error=>{
      basinDescriptionRequest=null;
      console.warn('Using embedded river basin descriptions',error);
      return null;
    });
  }
  return basinDescriptionRequest;
}
window.rmEarthRivers=window.rmRegisterLayer({id:'69',key:'rivers',compact:['/data/rivers-delta-661782f1498f.json.gz',1201],selectionParam:'river',geometry:'line',name:'Rivers & Lakes',nameCs:'Řeky a jezera',data:'/data/rivers-ne10m-part-01.geojson?v=20261215-stlawrence-fix',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/rivers-ne10m-part-01.geojson?v=20261215-stlawrence-fix',credit:'Rivers: Natural Earth (public domain)',minFeatures:1,background:false,
  loadSupplement:()=>Promise.all([
   (async()=>{let systems=null;for(const url of ['/data/river-systems.json?v=20261231-desc-400','https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-systems.json'])try{const r=await fetch(url);if(!r.ok)continue;const m=await r.json();if(!m.features||!m.lakes)continue;systems=m;break;}catch(e){console.warn('River system metadata unavailable',e);}if(!systems)throw Error('Missing river system metadata');return systems;})(),
   (async()=>{let basinIds={};for(const url of ['/data/river-basin-colors.json?v=1','https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-basin-colors.json'])try{const r=await fetch(url);if(!r.ok)continue;basinIds=await r.json();break;}catch(e){console.warn('River basin colors unavailable',e);}return basinIds;})(),
   loadBasinDescriptions()
  ]),
  transformData:async(d,metadata,complete=false)=>{const parts=complete?[]:await Promise.all(Array.from({length:12},(_,i)=>i+2).map(async i=>{const name='rivers-ne10m-part-'+String(i).padStart(2,'0')+'.geojson?v=20261215-stlawrence-fix';for(const base of ['/data/','https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/'])try{const r=await fetch(base+name,{cache:'no-cache'});if(!r.ok)continue;const p=await r.json();if(Array.isArray(p.features)&&p.features.length)return p.features;}catch(e){}throw Error('Missing river part '+i);}));d.features=d.features.concat(...parts);if(d.features.length<500)throw Error('Incomplete river dataset');const [systems,basinIds,descriptions]=await metadata;
  for(const {properties:p} of d.features){
   p.riverBasin=basinIds[p.id]||null;
   Object.assign(p,{riverSystem:null,riverSystemRole:null},systems.features[p.id]||{});
   // The colour basin also includes tributaries. Only explicit river matches share text.
   const source=descriptions?.[p.descriptionBasin];
   if(source){p.desc=source.desc;p.descCs=source.descCs;}
  }
  for(const f of d.features){if(f.properties.id==='river-708')Object.assign(f.properties,{riverSystem:'ganges',riverSystemRole:'tributary'});if(f.properties.id==='river-453')Object.assign(f.properties,{riverSystem:'ob',riverSystemRole:'tributary'});if(f.properties.id==='river-441')f.properties.scaleRank=Math.min(5,Number(f.properties.scaleRank));}for(const f of d.features){const bridges=systems.connectors?.[f.properties.id]||[];if(bridges.length){if(f.geometry.type==='LineString')f.geometry={type:'MultiLineString',coordinates:[f.geometry.coordinates]};if(f.geometry.type==='MultiLineString')f.geometry.coordinates.push(...bridges.map(b=>b.coordinates));}}/* Generalized reservoir links for the world view, anchored to Natural Earth endpoints. */const worldReservoirLinks=[[252,[-2.576853,40.724392],[-2.732737,40.528388]],[252,[-5.216705,39.81212],[-5.995595,39.851874]],[578,[-4.769683,39.248562],[-5.180653,39.159125]],[942,[31.891205,-27.356378],[32.066498,-27.4131]],[1052,[35.257335,-14.504327],[35.277843,-14.757501]],[946,[18.411794,-1.734714],[18.180349,-2.710626]],[843,[-4.303944,15.507025],[-4.233388,15.233344]],[843,[-3.983306,15.311103],[-3.979482,15.281195]],[952,[8.843191,46.171698],[8.620535,45.726386]],[77,[9.554373,47.511176],[9.182872,47.670681]],[77,[9.127615,47.670681],[8.881114,47.656358]],[77,[9.415538,46.834581],[9.408702,46.834581]],[932,[38.739513,39.078477],[38.767833,38.812812]],[932,[38.471283,38.74079],[39.073334,38.347968]],[932,[38.982677,37.899359],[38.326915,37.490302]],[1020,[38.183849,36.342475],[38.559988,35.863308]],[1369,[39.861257,38.684638],[38.767833,38.812812]],[563,[14.733653,-17.080906],[14.507091,-17.273289]],[1040,[27.020763,-17.958429],[28.760509,-16.532159]],[1040,[30.796397,-15.642022],[32.70753,-15.580011]],[29,[26.090831,-27.603448],[25.622325,-27.668471]],[29,[28.519054,-26.996596],[28.123627,-26.866632]],[184,[83.025401,54.845242],[81.334076,53.885606]],[843,[4.656179,10.607204],[4.625743,9.864529]],[441,[103.374115,53.107245],[101.803233,56.290798]],[489,[102.358165,57.003974],[102.67392,57.943061]],[453,[84.356863,47.732123],[83.36378,49.643866]],[674,[68.222179,58.166124],[68.225841,58.168402]],[137,[-107.169911,33.356024],[-107.181386,33.173163]],[137,[-107.279775,33.11579],[-107.293446,32.910346]],[137,[-106.566274,31.819525],[-106.566314,31.819525]],[137,[-101.303538,29.634101],[-101.038645,29.460273]],[137,[-99.462554,27.057156],[-99.172109,26.564154]],[326,[27.365733,-30.310968],[27.376475,-30.313328]],[326,[25.971772,-30.545424],[25.506114,-30.612156]],[326,[24.977794,-30.263116],[24.730886,-29.979181]],[188,[33.53712,49.002021],[34.570323,48.562283]],[221,[92.408376,55.503119],[91.510916,53.735419]],[811,[72.70696,34.085517],[72.781668,34.622504]],[811,[79.437266,32.738105],[79.429779,32.744981]]];for(const [id,a,b] of worldReservoirLinks){const f=d.features.find(f=>f.properties.id==='river-'+id);if(!f)continue;const g=f.geometry;if(g.type==='LineString')f.geometry={type:'MultiLineString',coordinates:[g.coordinates,[a,b]]};else if(g.type==='MultiLineString')g.coordinates.push([a,b]);}/* Merge only identically named, endpoint-connected source features. Preserve every coordinate and all reservoir connectors. */const mergeSets=[[52,910],[184,369],[234,588],[241,289,301],[261,278],[326,1363],[389,566],[534,1383],[539,1271],[609,696],[630,663,685],[788,1348],[1063,1305],[1075,1213],[1131,1132],[1338,1387],[1390,1453]];const riverById=new Map(d.features.map(f=>[f.properties.id,f]));const removed=new Set();const partsOf=f=>f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.coordinates;const equalEnd=(a,b)=>a[0]===b[0]&&a[1]===b[1];const touching=(a,b)=>partsOf(a).some(p=>partsOf(b).some(q=>[p[0],p[p.length-1]].some(x=>[q[0],q[q.length-1]].some(y=>equalEnd(x,y)))));for(const ids of mergeSets){const group=ids.map(id=>riverById.get('river-'+id));if(group.some(f=>!f))continue;const first=group[0];if(group.some(f=>f.properties.name!==first.properties.name||f.properties.riverSystem!==first.properties.riverSystem||f.properties.riverSystemRole!==first.properties.riverSystemRole))continue;const connected=new Set([first]);let grew=true;while(grew){grew=false;for(const f of group)if(!connected.has(f)&&[...connected].some(g=>touching(f,g))){connected.add(f);grew=true;}}if(connected.size!==group.length)continue;first.geometry={type:'MultiLineString',coordinates:group.flatMap(partsOf)};first.properties.scaleRank=Math.min(...group.map(f=>Number(f.properties.scaleRank)));for(const f of group.slice(1))removed.add(f.properties.id);}/* Explicit cross-lake joins for the same named river; preserve aliases and all source vertices. */for(const ids of [[952,1309],[77,215,227]]){const group=ids.map(id=>riverById.get('river-'+id));if(group.some(f=>!f))continue;const first=group[0];first.geometry={type:'MultiLineString',coordinates:group.flatMap(partsOf)};first.properties.scaleRank=Math.min(...group.map(f=>Number(f.properties.scaleRank)));for(const f of group.slice(1))removed.add(f.properties.id);}d.features=d.features.filter(f=>!removed.has(f.properties.id));return d;},
  lineFilter:(f,g,w,h)=>Number(f.properties.scaleRank??0)<=(()=>{const scale=g._flatCenter?g._ppu():Math.max(w,h)/180*Math.max(1,1/Math.max(.05,(g._camera?.position?.length?.()||3)-1));return scale<5?3:scale<15?5:scale<40?7:scale<100?9:Infinity;})(),
  color:f=>hydroColor(f.properties.riverBasin,true),
  featureLineWidth:f=>Math.max(.85,Math.min(4.5,1+Number(f.properties.strokeWeight)*1.5+(9-Math.min(9,f.properties.scaleRank))*.15)),
  labelFilter:f=>f.properties.name!=='Unnamed river',
  fields:[{key:'scaleRank',name:'Cartographic scale rank',nameCs:'Kartografická významnost (rank)'},{key:'strokeWeight',name:'Cartographic stroke weight',nameCs:'Kartografická tloušťka'}],
  legend:false});
 // Natural Earth 1:10m physical regions. Larger polygons draw first, smaller ones win hit testing.
(function(){
 const groups=[
  ['Range/mtn','Mountain ranges','Pohoří',['#e8ae93','#d78e76','#be725f']],
  ['Plateau','Plateaus','Plošiny',['#d3b5e3','#b494d6','#a080be']],
  ['Desert','Deserts','Pouště',['#ffe3a2','#f6cc78','#e6b759']],
  ['Plain|Lowland','Plains & lowlands','Roviny a nížiny',['#c7e69d','#acd481','#8fc26a']],
  ['Basin|Depression','Basins & depressions','Pánve a sníženiny',['#a6d9db','#79c3c6','#62aeba']],
  ['Valley|Gorge|Foothills','Valleys, gorges & foothills','Údolí, soutěsky a podhůří',['#f3c3cf','#e99bb1','#ce819e']],
  ['Delta|Wetlands','Deltas & wetlands','Delty a mokřady',['#abcff3','#86b7e5','#689adc']]
 ];
 const styles=new Map();
 groups.forEach(([types,,,colors])=>types.split('|').forEach(t=>styles.set(t,colors)));
 window.rmEarthLandforms=window.rmRegisterLayer({
  id:'82',key:'landforms',selectionParam:'landform',geometry:'polygon',
  name:'Landforms',nameCs:'Tvary reliéfu',priority:34,
  flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,outline:'#736961',outlineWidth:.7,
  credit:'Landforms: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)',
  minFeatures:421,legend:'note',legendRows:groups.map(([,name,nameCs,colors])=>({name,nameCs,colors,symbol:'area'})),
  fields:[{key:'kind',name:'Landform',nameCs:'Typ reliéfu'}],
  color:f=>styles.get(f.properties.sourceClass)[f.properties.id%3],
  async data(){
   const {default:rows,details}=await import('./landforms-data.js?v=20261229-landforms-details-1');
   return {type:'FeatureCollection',features:rows.map(([id,name,kind,area,multi,coordinates])=>({
    type:'Feature',properties:{id,name,...details[id],sourceClass:kind,kind:kind==='Range/mtn'?'Mountain range':kind,area},geometry:{type:multi?'MultiPolygon':'Polygon',coordinates}
   }))};
  }
 });
})();
// Physiography — a single preprocessed polygon mosaic, just like Oceans & Seas.
window.rmEarthPhysiography=window.rmRegisterLayer({
 id:'83',key:'physiography',selectionParam:'physio',geometry:'polygon',
 name:'Physiography',nameCs:'Fyzická geografie',priority:34.5,
 data:'/data/physiography.geojson?v=20261220-topology',
 fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/physiography.geojson?v=20261220-topology',
 minFeatures:518,selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,outline:'#716e66',outlineWidth:.65,
 credit:'Physiography: <a href="https://www.arcgis.com/home/item.html?id=882f24d8ea3244eaab0bc0050937374a">NLW v3 · Esri, Frye, Pippi &amp; Sayre (2025)</a>, simplified · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
 legend:false,
 fields:[{key:'level',name:'Level',nameCs:'Úroveň'}],
 labelFilter:f=>f.properties.level==='Province'&&f.properties.name!=='Island',
 color:f=>f.properties.shade
});
// RESOLVE 2017 terrestrial ecoregions, prepared as a single Physiography-style mosaic.
// Generalized elevation and bathymetry. Each connected area has its own detail.
(function(){
 const bands=[
  ['< −6 000 m','#04153d'],
  ['−6 000 – −4 000 m','#0a3673'],
  ['−4 000 – −2 000 m','#3386bf'],
  ['−2 000 – −200 m','#61aed9'],
  ['−200 – 0 m','#9bd6ee'],
  ['< 200 m','#4b9c4c'],
  ['200 – 500 m','#9ac872'],
  ['500 – 1 000 m','#dcd88d'],
  ['1 000 – 2 000 m','#d6a056'],
  ['2 000 – 3 000 m','#a05b2e'],
  ['3 000 – 4 000 m','#7b3a21'],
  ['4 000 – 5 000 m','#5a2619'],
  ['5 000 – 6 000 m','#39160f'],
  ['≥ 6 000 m','#240d09'],
  ['Lakes','#7cc3e6']
 ];
 const details=[
  {"desc":"The deepest parts of the ocean floor include narrow trenches. Many form where one tectonic plate bends and sinks beneath another. The floor of a typical trench lies another 3 to 4 km below the surrounding seabed, though it may be only 50 to 100 km wide.","descCs":"K nejhlubším částem oceánského dna patří úzké příkopy. Mnohé vznikají tam, kde se jedna litosférická deska ohýbá a noří pod druhou. Dno takového příkopu bývá ještě o 3 až 4 km níže než okolní mořské dno, zatímco jeho šířka obvykle dosahuje 50 až 100 km.","wiki":"https://en.wikipedia.org/wiki/Oceanic_trench"},
  {"desc":"Much of the ocean floor at these depths consists of abyssal plains. Over millions of years, fine sediment has buried the rough surface of the volcanic rock beneath them. These plains now rank among the smoothest and flattest landscapes anywhere on Earth.","descCs":"Ve velkých hloubkách se rozkládají rozsáhlé hlubokomořské roviny. Jemné usazeniny po miliony let vyplňovaly nerovnosti sopečného podloží. Mezi úpatím pevninského okraje a středooceánským hřbetem tak vznikají jedny z nejhladších a nejrovnějších ploch na Zemi.","wiki":"https://en.wikipedia.org/wiki/Abyssal_plain"},
  {"desc":"Long submarine mountain chains rise into this depth range. Along mid-ocean ridges, plates pull apart and magma cools to form new oceanic crust. A typical ridge crest lies about 2,600 metres below the waves but rises some 2,000 metres above the basin floor.","descCs":"Do těchto hloubek vystupují dlouhá podmořská pohoří. Na středooceánských hřbetech se desky rozestupují a tuhnutím magmatu vzniká nová oceánská kůra. Vrchol hřbetu bývá asi 2 600 metrů pod hladinou, přesto se nad dnem pánve tyčí do výšky asi dvou kilometrů.","wiki":"https://en.wikipedia.org/wiki/Mid-ocean_ridge"},
  {"desc":"Beyond the shallow shelf, the continental slope descends toward the deep ocean. Submarine canyons carry sand and mud down its face. At the foot of the slope these sediments spread into broad fans that gradually merge to form a gently sloping continental rise.","descCs":"Za mělkým šelfem klesá pevninský svah k hlubokému oceánu. Podmořskými kaňony po něm proudí písek a bahno. Při úpatí svahu se tyto usazeniny rozprostírají do širokých vějířů. Ty postupně splývají a vytvářejí pozvolný přechod k rovinám hlubokého oceánu.","wiki":"https://en.wikipedia.org/wiki/Continental_slope"},
  {"desc":"Much of this shallow seabed lies on continental shelves. During the last ice age, lower sea levels exposed wide stretches of what is now underwater. At the outer edge of the shelf the gradient of the seabed increases sharply as the continental slope begins.","descCs":"Velká část mělkého mořského dna leží na pevninských šelfech. Za poslední doby ledové byla hladina moře níž a rozsáhlé části dnešního dna tvořily souš. Na vnějším okraji šelfu se sklon dna prudce zvětšuje a začíná sestup po pevninském svahu do hlubin.","wiki":"https://en.wikipedia.org/wiki/Continental_shelf"},
  {"desc":"This band includes coastal plains and river lowlands such as the Amazon basin. Where the land slopes gently, even a small rise in river level can flood a wide area. Slow currents allow grains of fine sand and silt to settle along the bends of lowland rivers.","descCs":"Do tohoto pásma patří pobřežní roviny i říční nížiny, například Amazonská nížina. Kde má terén malý sklon, stačí i mírný vzestup hladiny řeky k zaplavení rozsáhlého území. V pomalu tekoucí vodě se na vnitřních stranách říčních zákrutů ukládá písek a bahno.","wiki":"https://en.wikipedia.org/wiki/Lowland"},
  {"desc":"Low hills and broad inland basins can share this elevation. A hill stands out because it rises above its surroundings, even when its summit is close to sea level. There is no single agreed height at which a hill becomes a mountain everywhere in the world.","descCs":"V těchto výškách leží nízké pahorkatiny i rozlehlé vnitrozemské pánve. Kopec může výrazně vystupovat nad okolí, i když má jeho vrchol malou nadmořskou výšku. Pro rozlišení kopce a hory proto neexistuje jediná pevná výšková hranice platná po celém světě.","wiki":"https://en.wikipedia.org/wiki/Hill"},
  {"desc":"At this elevation a broad plateau can look almost flat. Rivers cutting through its edges reveal how high the surface stands above the surrounding lowlands. Some plateaus form when successive lava flows spread across the land and harden in thick layers.","descCs":"Náhorní plošina v této výšce může působit téměř rovně. Teprve hluboká údolí řek na jejích okrajích ukazují, jak vysoko leží nad okolními nížinami. Některé plošiny vznikají opakovanými výlevy lávy, která se rozlévá po krajině a tuhne v mocných vrstvách.","wiki":"https://en.wikipedia.org/wiki/Plateau"},
  {"desc":"In many mountain ranges, cooler air and a shorter growing season change the mix of trees with elevation. In the Alps, spruce often becomes more common higher up the slopes. Sunlight and moisture help determine where one belt of forest gives way to another.","descCs":"V mnoha pohořích se s přibývající výškou ochlazuje a zkracuje vegetační období. Mění se i složení lesa. V Alpách například ve vyšších polohách často přibývá smrku. O hranicích jednotlivých lesních pásem rozhoduje také vlhkost půdy a množství slunečního záření.","wiki":"https://en.wikipedia.org/wiki/Altitudinal_zonation"},
  {"desc":"In parts of the Alps this band crosses the upper tree line. Beyond the last stands of trees, grasses and low shrubs can survive the short summer. Near the limit, cold and persistent winds can stunt the trees and force their branches to grow mainly on one side.","descCs":"V části Alp prochází tímto pásmem horní hranice lesa. Nad posledními skupinami stromů se v krátkém létě daří travám a nízkým keřům. Pod touto hranicí bývají stromy zakrslé a vytrvalý vítr tvaruje jejich koruny tak, že větve rostou převážně na jednu stranu.","wiki":"https://en.wikipedia.org/wiki/Tree_line"},
  {"desc":"At these heights the Alps have extensive areas of bare rock and ice. In the tropical Andes, high grasslands called páramo can flourish at the same elevation. Closer to the poles, the belt of treeless alpine tundra begins much farther down the mountainside.","descCs":"V Alpách v těchto výškách převládají skály a led. Ve stejné nadmořské výšce v tropických Andách se mohou zelenat horské trávníky zvané páramo. S rostoucí vzdáleností od rovníku sestupuje pásmo bezlesé horské tundry stále níže po svazích směrem k údolím.","wiki":"https://en.wikipedia.org/wiki/Alpine_tundra"},
  {"desc":"Parts of the Tibetan Plateau and the Andean Altiplano lie this high. People have lived for generations on both plateaus despite the low air pressure. Tibetan and Andean populations have evolved different ways of coping with the limited oxygen in each breath.","descCs":"Do tohoto pásma sahají části Tibetské náhorní plošiny a andského Altiplana. Navzdory nízkému tlaku vzduchu žijí na obou plošinách lidé po mnoho generací. Obyvatelé Tibetu a And se během mnoha generací přizpůsobili nižší dostupnosti kyslíku různými způsoby.","wiki":"https://en.wikipedia.org/wiki/High-altitude_adaptation_in_humans"},
  {"desc":"Even in the tropics, snow can survive year-round at these heights. The local snow line depends on how much snow falls and how much melts or turns directly into vapour. The seasonal snow line moves up the slopes in summer and descends again in winter.","descCs":"I v tropech může v těchto výškách vydržet sníh po celý rok. Poloha sněžné čáry závisí na tom, kolik sněhu napadne a kolik ho roztaje nebo se přemění přímo v páru. Sezónní hranice sněhové pokrývky v létě stoupá po svazích vzhůru a v zimě opět klesá do údolí.","wiki":"https://en.wikipedia.org/wiki/Snow_line"},
  {"desc":"Only a few mountain ranges, including the Himalayas and the Andes, reach this band. At 6,000 metres air pressure is less than half that at sea level. Oxygen still makes up about a fifth of the air, but each litre of air contains far fewer oxygen molecules.","descCs":"Do tohoto pásma zasahuje jen několik pohoří, například Himálaj a Andy. V šesti tisících metrech je tlak vzduchu méně než poloviční oproti hladině moře. Kyslík stále tvoří asi pětinu vzduchu, v každém litru je však kvůli nižšímu tlaku mnohem méně jeho molekul.","wiki":"https://en.wikipedia.org/wiki/Effects_of_high_altitude_on_humans"},
  {"desc":"The blue area shows the lake surface. A lake can occupy a basin carved by a glacier, a volcanic crater or a valley blocked by a landslide. Some lakes drain to the ocean through rivers, while others have no outlet and lose water mainly through evaporation.","descCs":"Modrá plocha znázorňuje hladinu jezera. Jezerní pánev mohl vyhloubit ledovec, voda může také zaplnit sopečný kráter nebo údolí přehrazené sesuvem. Z některých jezer odtéká voda řekami do oceánu. Jiná nemají povrchový odtok a vodu ztrácejí hlavně výparem.","wiki":"https://en.wikipedia.org/wiki/Lake"}
 ];
 // Heights of the ground, under the ice as well (scripts/build-physical.py). One
 // overview file, then squares with more and more detail, like Geology.
 const czech=()=>/^cs/i.test(document.documentElement.lang),version='?v=20261230-1',folder='/data/physical/';
 window.rmEarthPhysical=window.rmRegisterLayer({
  id:'90',key:'physical-relief',type:'physical',selectionParam:'elevation',geometry:'polygon',name:'Physical',nameCs:'Fyzická mapa',priority:33.95,
  compact:['/data/physical-world.json.gz'+version],minFeatures:1000,
  detail:{index:folder+'index.json.gz'+version,url:(level,x,y)=>folder+level+'/'+x+'-'+y+'.json.gz'+version,
   levels:[{level:1,from:4.5,zoom:4},{level:2,from:6.5,zoom:6},{level:3,from:7.5,zoom:7}]},
  selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,labels:false,
  outline:'rgba(30,57,65,.16)',outlineWidth:.4,
  credit:'Heights without ice: <a href="https://www.ncei.noaa.gov/products/etopo-global-relief-model">NOAA ETOPO 2022</a>, simplified · Lakes: <a href="https://www.naturalearthdata.com/">Natural Earth</a>',
  coversBasemap:true,legend:'note',legendRows:[13,12,11,10,9,8,7,6,5,4,3,2,1,0,14].map(i=>({name:bands[i][0],nameCs:i===14?'Jezera':bands[i][0],color:bands[i][1],symbol:'area'})),
  featureDetails:f=>details[f.properties.k-1],
  labelFilter:()=>false,color:f=>bands[f.properties.k-1][1],
  featureName:f=>f.properties.k===15?(czech()?'Jezero':'Lake'):bands[f.properties.k-1][0]
 });
})();
// Geological maps joined by Macrostrat. The overview is one file; closer views
// add squares of continental and then national maps (scripts/build-geology.py).
(function(){
 const periods=[
  ['Quaternary','Kvartér','#f9f97f',0,2.58],['Neogene','Neogén','#ffe619',2.58,23.04],['Paleogene','Paleogén','#fd9a52',23.04,66],
  ['Cretaceous','Křída','#7fc64e',66,143.1],['Jurassic','Jura','#34b2c9',143.1,201.4],['Triassic','Trias','#812b92',201.4,251.9],
  ['Permian','Perm','#f04028',251.9,298.9],['Carboniferous','Karbon','#67a599',298.9,358.86],['Devonian','Devon','#cb8c37',358.86,419.62],
  ['Silurian','Silur','#b3e1b6',419.62,443.1],['Ordovician','Ordovik','#009270',443.1,486.85],['Cambrian','Kambrium','#7fa056',486.85,538.8],
  ['Proterozoic','Proterozoikum','#f73563',538.8,2500],['Archean','Archaikum','#f0047f',2500,4031]
 ];
 const czech=()=>/^cs/i.test(document.documentElement.lang);
 const version='?v=20261230-1',folder='/data/geology/';
 const names=new Map(periods.map(p=>[p[0],p]));
 const first=s=>s?s[0].toUpperCase()+s.slice(1):'';
 const period=p=>names.get(p.p)?.[czech()?1:0]||p.p;
 const number=v=>Number(v).toLocaleString(czech()?'cs-CZ':'en-US',{maximumFractionDigits:v<10?2:v<100?1:0});
 window.rmEarthGeology=window.rmRegisterLayer({
  id:'95',key:'geology',selectionParam:'rock',geometry:'polygon',name:'Geology',nameCs:'Geologie',priority:34.9,
  compact:[folder+'world.json.gz'+version],minFeatures:10000,
  detail:{index:folder+'index.json.gz'+version,url:(level,x,y)=>folder+level+'/'+x+'-'+y+'.json.gz'+version,
   levels:[{level:1,from:4.5,zoom:4},{level:2,from:6.5,zoom:6},{level:3,from:7.5,zoom:7}]},
  selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,labels:false,
  outline:'rgba(52,44,38,.55)',outlineWidth:.5,
  credit:'Geology: <a href="https://macrostrat.org/">Macrostrat</a> and original map sources, simplified (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
  coversBasemap:true,legend:'note',legendRows:periods.map(([name,nameCs,color])=>({name,nameCs,color,symbol:'area'})),
  color:f=>f.properties.c,labelFilter:()=>false,
  featureName:f=>{const p=f.properties;return p.n||first(p.l)||period(p)||(czech()?'Neurčená hornina':'Unclassified rock');},
  featureDetails:f=>{const p=f.properties,out={period:period(p),rock:p.n||p.l?first(p.l):''};
   if(p.b!=null){out.years=p.t===p.b||!p.t&&p.t!==0?number(p.b):number(p.t)+'–'+number(p.b);}
   if(p.a&&p.a!==p.p)out.age=p.a;return out;},
  fields:[{key:'period',name:'Period',nameCs:'Období'},{key:'age',name:'Mapped age',nameCs:'Zařazení'},{key:'years',name:'Million years ago',nameCs:'Před miliony let'},{key:'rock',name:'Rock',nameCs:'Hornina'}]
 });
})();
// Köppen-Geiger climate zones. One overview file, then squares of the 1 km map
// (scripts/build-climate.py). A feature holds only the number of its zone.
(function(){
 const groups=[
  ['Tropical','Tropické',['#0000ff','#0078ff','#46aafa']],['Dry','Suché',['#ff0000','#ff9696','#f5a500','#ffdc64']],
  ['Temperate','Mírné',['#ffff00','#96ff96','#c8ff50','#64ff50']],['Continental','Kontinentální',['#ff00ff','#5a78dc','#37c8ff','#007d7d']],['Polar','Polární',['#b2b2b2','#666666']]
 ];
 const wiki={rain:'Tropical_rainforest_climate',monsoon:'Tropical_monsoon_climate',savanna:'Tropical_savanna_climate',desert:'Desert_climate',steppe:'Semi-arid_climate',med:'Mediterranean_climate',sub:'Humid_subtropical_climate',ocean:'Oceanic_climate',cont:'Humid_continental_climate',arctic:'Subarctic_climate',tundra:'Tundra_climate',ice:'Ice_cap_climate'};
 // code, group, color, name, Czech name, text, Czech text, cities, Czech cities, article
 const zones=[null,
  ['Af',0,'#0000ff','Tropical rainforest','Tropický deštný les','Hot and wet all year. Even the driest month brings at least 60 mm of rain, so there is no real dry season.','Horko a vlhko po celý rok. I v nejsušším měsíci spadne aspoň 60 mm srážek, období sucha tu tedy vlastně není.','Singapore, Jakarta, Kuala Lumpur, Manaus','Singapur, Jakarta, Kuala Lumpur, Manaus','rain'],
  ['Am',0,'#0078ff','Tropical monsoon','Tropický monzun','Hot all year with a short dry season. Monsoon rains are so heavy that the ground stays moist enough for forest.','Horko po celý rok a krátké období sucha. Monzunové deště jsou tak vydatné, že půda zůstává dost vlhká i pro les.','Mumbai, Manila, Miami, Yangon','Bombaj, Manila, Miami, Rangún','monsoon'],
  ['Aw',0,'#46aafa','Tropical savanna','Tropická savana','Hot all year, with a wet season and a clear dry season. Grassland with scattered trees is typical.','Horko po celý rok, střídá se období dešťů a výrazné období sucha. Typická je travnatá krajina s roztroušenými stromy.','Lagos, Bangkok, Rio de Janeiro, Kolkata','Lagos, Bangkok, Rio de Janeiro, Kalkata','savanna'],
  ['BWh',1,'#ff0000','Hot desert','Horká poušť','Very little rain and a high average temperature. Days are hot, while clear nights can cool down sharply.','Velmi málo srážek a vysoká průměrná teplota. Dny jsou horké, za jasných nocí se ale může prudce ochladit.','Cairo, Riyadh, Dubai, Phoenix, Lima','Káhira, Rijád, Dubaj, Phoenix, Lima','desert'],
  ['BWk',1,'#ff9696','Cold desert','Chladná poušť','As dry as a hot desert, but with a yearly average below 18 °C. Winters can be freezing.','Stejně sucho jako v horké poušti, roční průměr je ale pod 18 °C. V zimě tu může mrznout.','Isfahan, Ashgabat, Kashgar, Mendoza','Isfahán, Ašchabad, Kašgar, Mendoza','desert'],
  ['BSh',1,'#f5a500','Hot semi-arid','Horká step','A belt between desert and wetter lands. It is hot, and rain comes mostly in a short season.','Přechod mezi pouští a vlhčími kraji. Je tu horko a prší většinou jen v krátké části roku.','Delhi, Lahore, Dakar, San Diego','Dillí, Láhaur, Dakar, San Diego','steppe'],
  ['BSk',1,'#ffdc64','Cold semi-arid','Chladná step','Dry grassland and scrub with warm or hot summers and cold winters, often far from the sea or behind mountains.','Suchá travnatá a křovinatá krajina s teplým až horkým létem a studenou zimou, často daleko od moře nebo za horami.','Beijing, Tehran, Madrid, Santiago','Peking, Teherán, Madrid, Santiago de Chile','steppe'],
  ['Csa',2,'#ffff00','Hot-summer Mediterranean','Středomořské s horkým létem','Hot, dry summers and mild, wetter winters. Olives and vines cope well with the summer drought.','Horké suché léto a mírná, deštivější zima. Letní sucho dobře snášejí olivovníky a vinná réva.','Rome, Athens, Lisbon, Los Angeles','Řím, Atény, Lisabon, Los Angeles','med'],
  ['Csb',2,'#c8c800','Warm-summer Mediterranean','Středomořské s teplým létem','Dry summers like the classic Mediterranean, but cooler, often because of cold ocean water or altitude.','Léto je suché jako u Středozemního moře, ale chladnější, často kvůli studenému oceánu nebo nadmořské výšce.','San Francisco, Cape Town, Porto, Seattle','San Francisco, Kapské Město, Porto, Seattle','med'],
  ['Csc',2,'#969600','Cold-summer Mediterranean','Středomořské se studeným létem','A rare mountain climate with dry, short, cool summers and mild winters for the altitude.','Vzácné horské podnebí se suchým, krátkým a chladným létem a na danou výšku mírnou zimou.','','','med'],
  ['Cwa',2,'#96ff96','Humid subtropical, dry winter','Vlhké subtropické se suchou zimou','Hot, rainy summers under the monsoon and mild, dry winters.','Horké deštivé léto pod vlivem monzunu a mírná suchá zima.','Hong Kong, Hanoi, Dhaka, Guadalajara','Hongkong, Hanoj, Dháka, Guadalajara','sub'],
  ['Cwb',2,'#64c864','Subtropical highland','Subtropické horské','Highlands in the tropics and subtropics. Mild all year, with a dry winter and summer rain.','Vysočiny v tropech a subtropech. Mírno po celý rok, zima je suchá a prší v létě.','Mexico City, Johannesburg, Addis Ababa, Kunming','Ciudad de México, Johannesburg, Addis Abeba, Kchun-ming','ocean'],
  ['Cwc',2,'#329632','Cold subtropical highland','Studené subtropické horské','High mountain slopes, mainly in the Andes, with cool summers and a dry winter.','Vysoko položené svahy, hlavně v Andách, s chladným létem a suchou zimou.','Achacachi','Achacachi','ocean'],
  ['Cfa',2,'#c8ff50','Humid subtropical','Vlhké subtropické','Hot, humid summers and mild to cool winters, with rain or snow through the whole year.','Horké vlhké léto a mírná až chladná zima, srážky přicházejí po celý rok.','Tokyo, New York, Shanghai, Buenos Aires','Tokio, New York, Šanghaj, Buenos Aires','sub'],
  ['Cfb',2,'#64ff50','Oceanic','Oceánské','Mild winters, warm but seldom hot summers and rain in every season. Sea air evens out the temperatures.','Mírná zima, teplé, ale málokdy horké léto a srážky v každém ročním období. Teploty vyrovnává mořský vzduch.','London, Paris, Prague, Melbourne','Londýn, Paříž, Praha, Melbourne','ocean'],
  ['Cfc',2,'#32c800','Subpolar oceanic','Subpolární oceánské','Cool, short summers and winters that stay mild for the latitude thanks to the sea.','Chladné krátké léto a zima, která je díky moři na danou zeměpisnou šířku mírná.','Reykjavík, Punta Arenas','Reykjavík, Punta Arenas','ocean'],
  ['Dsa',3,'#ff00ff','Continental, hot dry summer','Kontinentální s horkým suchým létem','Cold, snowy winters and hot, dry summers, mostly in the highlands of western and central Asia.','Studená zima se sněhem a horké suché léto, nejčastěji na vysočinách západní a střední Asie.','Kabul, Bishkek, Hamadan','Kábul, Biškek, Hamadán','cont'],
  ['Dsb',3,'#c800c8','Continental, warm dry summer','Kontinentální s teplým suchým létem','Cold winters and warm summers with little rain, usually in mountains near dry regions.','Studená zima a teplé léto s malým množstvím srážek, obvykle v horách poblíž suchých oblastí.','Sivas, Flagstaff','Sivas, Flagstaff','cont'],
  ['Dsc',3,'#963296','Subarctic, dry summer','Subarktické se suchým létem','Long, cold winters and short, cool summers. The summer is the drier part of the year.','Dlouhá studená zima a krátké chladné léto, které je sušší částí roku.','Anchorage, Whitehorse, Magadan','Anchorage, Whitehorse, Magadan','arctic'],
  ['Dsd',3,'#966496','Severe subarctic, dry summer','Krutě subarktické se suchým létem','A rare climate of eastern Siberia. The coldest month averages below −38 °C.','Vzácné podnebí východní Sibiře. Nejchladnější měsíc má průměr pod −38 °C.','Ust-Maya','Usť-Maja','arctic'],
  ['Dwa',3,'#aaafff','Continental, hot summer, dry winter','Kontinentální s horkým létem a suchou zimou','Hot, rainy monsoon summers, then cold and dry winters with wind from the continent.','Horké a deštivé monzunové léto, pak studená suchá zima s větrem z pevniny.','Seoul, Pyongyang, Harbin','Soul, Pchjongjang, Charbin','cont'],
  ['Dwb',3,'#5a78dc','Continental, warm summer, dry winter','Kontinentální s teplým létem a suchou zimou','Warm summers with most of the rain, and long, cold, dry winters.','Teplé léto, kdy spadne většina srážek, a dlouhá studená suchá zima.','Vladivostok, Irkutsk, Lhasa','Vladivostok, Irkutsk, Lhasa','cont'],
  ['Dwc',3,'#4b50b4','Subarctic, dry winter','Subarktické se suchou zimou','Short, cool, wetter summers and very cold winters with little snow.','Krátké chladné a vlhčí léto a velmi studená zima s malým množstvím sněhu.','Neryungri, Tynda, Bayankhongor','Něrjungri, Tynda, Bajanchongor','arctic'],
  ['Dwd',3,'#320087','Severe subarctic, dry winter','Krutě subarktické se suchou zimou','Among the coldest inhabited places on Earth. The coldest month averages below −38 °C and the ground stays frozen.','Jedny z nejchladnějších obydlených míst na Zemi. Nejchladnější měsíc má průměr pod −38 °C a půda je trvale zmrzlá.','Oymyakon, Ust-Nera','Ojmjakon, Usť-Něra','arctic'],
  ['Dfa',3,'#00ffff','Humid continental, hot summer','Vlhké kontinentální s horkým létem','Large differences between the seasons: hot, humid summers and freezing winters, with rain or snow all year.','Velké rozdíly mezi ročními obdobími: horké vlhké léto a mrazivá zima, srážky padají po celý rok.','Chicago, Toronto, Bucharest, Sapporo','Chicago, Toronto, Bukurešť, Sapporo','cont'],
  ['Dfb',3,'#37c8ff','Humid continental, warm summer','Vlhké kontinentální s teplým létem','Four distinct seasons with warm summers, cold snowy winters and rain or snow all year.','Čtyři výrazná roční období, teplé léto, studená zima se sněhem a srážky po celý rok.','Moscow, Warsaw, Stockholm, Montréal','Moskva, Varšava, Stockholm, Montréal','cont'],
  ['Dfc',3,'#007d7d','Subarctic','Subarktické','Long, very cold winters and a short, cool summer of one to three months. This is the home of the taiga.','Dlouhá, velmi studená zima a krátké chladné léto, které trvá jeden až tři měsíce. Tady roste tajga.','Murmansk, Yakutsk, Oulu','Murmansk, Jakutsk, Oulu','arctic'],
  ['Dfd',3,'#00465f','Severe subarctic','Krutě subarktické','Extremely cold winters in Siberia, where the coldest month averages below −38 °C, but summers can be surprisingly warm.','Extrémně studená sibiřská zima, kdy má nejchladnější měsíc průměr pod −38 °C. Léto ale může být překvapivě teplé.','Verkhoyansk, Batagay','Verchojansk, Batagaj','arctic'],
  ['ET',4,'#b2b2b2','Tundra','Tundra','Even the warmest month averages below 10 °C, so trees cannot grow. It covers the Arctic coast and high mountains.','Ani nejteplejší měsíc nemá v průměru 10 °C, takže tu nerostou stromy. Patří sem arktické pobřeží i vysoká pohoří.','La Paz, Ushuaia, Iqaluit','La Paz, Ushuaia, Iqaluit','tundra'],
  ['EF',4,'#666666','Ice cap','Trvalý mráz','Every month averages below 0 °C. Snow does not melt enough and builds up into ice.','Průměr žádného měsíce nevystoupí nad 0 °C. Sníh nestačí odtát a hromadí se v led.','McMurdo Station','Stanice McMurdo','ice']
 ];
 const czech=()=>/^cs/i.test(document.documentElement.lang),version='?v=20261230-2',folder='/data/climate/';
 const zone=f=>zones[f.properties.k];
 window.rmEarthClimate=window.rmRegisterLayer({
  id:'96',key:'climate-zones',type:'climate',selectionParam:'climate',geometry:'polygon',name:'Climate Zones',nameCs:'Podnebné pásy',priority:34.92,
  compact:[folder+'world.json.gz'+version],minFeatures:1000,
  detail:{index:folder+'index.json.gz'+version,url:(level,x,y)=>folder+level+'/'+x+'-'+y+'.json.gz'+version,
   levels:[{level:1,from:4.5,zoom:4},{level:2,from:6.5,zoom:6}]},
  selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,labels:false,
  outline:'rgba(40,44,52,.4)',outlineWidth:.5,
  credit:'Climate: <a href="https://doi.org/10.1038/s41597-023-02549-6">Beck et al. (2023)</a>, simplified (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
  coversBasemap:true,legend:'note',legendRows:groups.map(([name,nameCs,colors])=>({name,nameCs,colors,symbol:'area'})),
  color:f=>zone(f)[2],labelFilter:()=>false,
  featureName:f=>zone(f)[czech()?4:3]+' ('+zone(f)[0]+')',
  featureDetails:f=>{const z=zone(f);return {group:groups[z[1]][czech()?1:0],cities:z[czech()?8:7],desc:z[5],descCs:z[6],wiki:'https://en.wikipedia.org/wiki/'+wiki[z[9]]};},
  fields:[{key:'group',name:'Climate group',nameCs:'Skupina podnebí'},{key:'cities',name:'For example',nameCs:'Například'}]
 });
})();
// Soil types of the world (SoilGrids, WRB reference groups), made like Climate Zones
// (scripts/build-soils.py). A feature holds only the number of its soil group.
(function(){
 const groups=[
  ['Fertile grassland soils','Úrodné stepní půdy',['#5b3f2b','#96693f','#7b5a3c']],
  ['Forest soils','Lesní půdy',['#8fbf5a','#b9d99a','#4f9a5c']],
  ['Weathered tropical soils','Zvětralé tropické půdy',['#e8864a','#c94f3a','#f0a268','#a83c32']],
  ['Dry and salty soils','Suché a zasolené půdy',['#f7e08a','#fdf0b8','#d9b8d6','#b98fc0']],
  ['Young and sandy soils','Mladé a písčité půdy',['#c5cf7a','#f5cf9a','#e6d3ae','#7ed0d8']],
  ['Wet soils and peat','Mokré půdy a rašelina',['#5b8fc9','#2f5d73','#a9d3e6']],
  ['Volcanic, clay, shallow, frozen','Sopečné, jílovité, mělké, zmrzlé',['#8a4f8f','#4b4f8a','#a9a9a4','#c9dbe8']]
 ];
 // name, Czech name, group, color, text, Czech text, largest areas, Czech
 const soils=[null,
  ['Acrisols','Akrisoly',2,'#e8864a','Acid, strongly weathered soils of the humid tropics and subtropics. Clay has washed down from the top layer and few nutrients remain.','Kyselé, silně zvětralé půdy vlhkých tropů a subtropů. Jíl se vyplavil z horní vrstvy níž a živin zbylo málo.','Brazil, China, USA','Brazílie, Čína, USA'],
  ['Albeluvisols','Albeluvisoly',1,'#b9d99a','Forest soils of cool, damp plains. A pale, leached layer reaches down in tongues into the clay below.','Lesní půdy chladných a vlhkých rovin. Světlá vyplavená vrstva zasahuje v jazycích do jílu pod ní.','Russia, Belarus, Ukraine','Rusko, Bělorusko, Ukrajina'],
  ['Alisols','Alisoly',2,'#d9694a','Acid soils with clay that holds a lot of aluminium, which harms the roots of many crops.','Kyselé půdy s jílem, který obsahuje hodně hliníku. Ten škodí kořenům mnoha plodin.','China, USA','Čína, USA'],
  ['Andosols','Andosoly',6,'#8a4f8f','Dark, light and porous soils formed from volcanic ash. They hold water well and are often very fertile.','Tmavé, lehké a pórovité půdy ze sopečného popela. Dobře drží vodu a bývají velmi úrodné.','Chile, Russia, New Zealand','Chile, Rusko, Nový Zéland'],
  ['Arenosols','Arenosoly',4,'#f5cf9a','Sandy soils, from desert dunes to old beaches. Water runs through them quickly and they hold few nutrients.','Písčité půdy od pouštních dun po staré pláže. Voda jimi rychle proteče a živin udrží málo.','Australia, Sudan, Niger','Austrálie, Súdán, Niger'],
  ['Calcisols','Kalcisoly',3,'#f7e08a','Soils of dry regions with a layer of built-up lime. With irrigation they can give good harvests.','Půdy suchých oblastí s vrstvou nahromaděného vápna. Při zavlažování mohou dávat dobrou úrodu.','USA, China, Mexico','USA, Čína, Mexiko'],
  ['Cambisols','Kambisoly',4,'#c5cf7a','Fairly young soils that have only begun to form layers. They are common in hills and mountains and many are farmed.','Poměrně mladé půdy, ve kterých se vrstvy teprve začaly tvořit. Jsou běžné v kopcích a horách a často se na nich hospodaří.','Canada, Russia, USA','Kanada, Rusko, USA'],
  ['Chernozems','Černozemě',0,'#5b3f2b','Black soils of the grasslands with a thick layer rich in humus. They are among the most fertile on Earth.','Černé stepní půdy se silnou vrstvou bohatou na humus. Patří k nejúrodnějším na Zemi.','Russia, USA, Kazakhstan, Ukraine','Rusko, USA, Kazachstán, Ukrajina'],
  ['Cryosols','Kryosoly',6,'#c9dbe8','Soils over permafrost. Only a thin top layer thaws in summer, and freezing and thawing stirs it.','Půdy nad věčně zmrzlou zemí. V létě rozmrzá jen tenká horní vrstva, kterou mráz a tání promíchávají.','Russia, Canada, Greenland','Rusko, Kanada, Grónsko'],
  ['Durisols','Durisoly',3,'#e3c25e','Soils of dry regions with a hard layer cemented by silica, which roots can hardly get through.','Půdy suchých oblastí s tvrdou vrstvou stmelenou křemenem, kterou kořeny těžko projdou.','Mexico','Mexiko'],
  ['Ferralsols','Feralsoly',2,'#c94f3a','Deep red and yellow soils of the humid tropics, coloured by iron. Long weathering has left few nutrients.','Hluboké červené a žluté půdy vlhkých tropů, zbarvené železem. Po dlouhém zvětrávání v nich zbylo málo živin.','Brazil, DR Congo, Angola','Brazílie, DR Kongo, Angola'],
  ['Fluvisols','Fluvisoly',4,'#7ed0d8','Young soils laid down by rivers, lakes or the sea. Floods add fresh, fertile mud.','Mladé půdy z nánosů řek, jezer nebo moře. Záplavy na ně přinášejí čerstvé úrodné bahno.','China, Paraguay, Iraq, Bangladesh','Čína, Paraguay, Irák, Bangladéš'],
  ['Gleysols','Glejsoly',5,'#5b8fc9','Soils soaked by groundwater for much of the year. The lack of air turns them grey and blue.','Půdy po velkou část roku nasáklé podzemní vodou. Nedostatek vzduchu je barví do šeda a modra.','Argentina, Nigeria, Brazil','Argentina, Nigérie, Brazílie'],
  ['Gypsisols','Gypsisoly',3,'#fdf0b8','Soils of the driest regions, where gypsum has built up. Little grows here without irrigation.','Půdy nejsušších oblastí, ve kterých se nahromadil sádrovec. Bez zavlažování tu roste jen málo rostlin.','China, Mongolia, Iran','Čína, Mongolsko, Írán'],
  ['Histosols','Histosoly',5,'#2f5d73','Peat, made of plant remains that decay slowly in wet ground. It stores a great deal of carbon.','Rašelina ze zbytků rostlin, které se v mokru rozkládají jen pomalu. Ukládá se v ní velké množství uhlíku.','Russia, Canada, Indonesia','Rusko, Kanada, Indonésie'],
  ['Kastanozems','Kaštanozemě',0,'#96693f','Brown soils of the drier grasslands, rich in humus. They are fertile, but crops often lack water.','Hnědé půdy sušších stepí, bohaté na humus. Jsou úrodné, plodinám ale často chybí voda.','USA, Kazakhstan, Mongolia','USA, Kazachstán, Mongolsko'],
  ['Leptosols','Leptosoly',6,'#a9a9a4','Very shallow or stony soils over rock, typical of mountains and rocky deserts.','Velmi mělké nebo kamenité půdy na skále, typické pro hory a kamenité pouště.','China, Algeria, Libya','Čína, Alžírsko, Libye'],
  ['Lixisols','Lixisoly',2,'#f0a268','Weathered soils of tropical savannas. Less acid than acrisols, but they lose their thin top layer easily.','Zvětralé půdy tropických savan. Jsou méně kyselé než akrisoly, tenkou horní vrstvu ale snadno odnese voda.','Mozambique, Brazil, Zambia','Mosambik, Brazílie, Zambie'],
  ['Luvisols','Luvisoly',1,'#8fbf5a','Soils in which clay has moved from the top to a lower layer. They keep enough nutrients and are good farmland.','Půdy, ve kterých se jíl přesunul z horní vrstvy níž. Mají dost živin a dobře se na nich hospodaří.','Australia, USA, Canada','Austrálie, USA, Kanada'],
  ['Nitisols','Nitisoly',2,'#a83c32','Deep red tropical soils with shiny clay faces. They are among the most productive soils of the tropics.','Hluboké červené tropické půdy s lesklými plochami jílu. Patří k nejúrodnějším půdám tropů.','Indonesia, Brazil, Malaysia','Indonésie, Brazílie, Malajsie'],
  ['Phaeozems','Feozemě',0,'#7b5a3c','Dark, humus-rich soils of the wetter grasslands. They are fertile and widely used for grain and soya.','Tmavé půdy vlhčích stepí, bohaté na humus. Jsou úrodné a pěstuje se na nich hlavně obilí a sója.','Russia, Argentina, USA','Rusko, Argentina, USA'],
  ['Planosols','Planosoly',5,'#a9d3e6','Soils of flat land with a pale top layer over dense clay. Water stands on the clay in the wet season.','Půdy rovin se světlou horní vrstvou nad hutným jílem. V období dešťů na jílu stojí voda.','Brazil, Paraguay, Argentina','Brazílie, Paraguay, Argentina'],
  ['Plinthosols','Plintosoly',2,'#7d3b30','Tropical soils with an iron-rich layer that hardens for good when it dries out.','Tropické půdy s vrstvou bohatou na železo, která po vyschnutí natrvalo ztvrdne.','Brazil, Burkina Faso','Brazílie, Burkina Faso'],
  ['Podzols','Podzoly',1,'#4f9a5c','Acid soils under conifers and heath. An ash-grey, leached layer lies over a dark or rusty one.','Kyselé půdy pod jehličnany a vřesovišti. Popelavě šedá vyplavená vrstva leží nad tmavou nebo rezavou.','Canada, Russia, USA','Kanada, Rusko, USA'],
  ['Regosols','Regosoly',4,'#e6d3ae','Barely developed soils on loose material, common in dry regions and on slopes that wear away.','Sotva vyvinuté půdy na sypkém podkladu, běžné v suchých oblastech a na svazích, které odnáší eroze.','Iran, Argentina, Saudi Arabia','Írán, Argentina, Saúdská Arábie'],
  ['Solonchaks','Solončaky',3,'#d9b8d6','Salty soils. Water evaporates from them and leaves salt behind, often as a white crust.','Slané půdy. Voda se z nich odpařuje a zanechává sůl, často jako bílou krustu.','Iraq, Iran, China','Irák, Írán, Čína'],
  ['Solonetz','Solonce',3,'#b98fc0','Soils with dense clay full of sodium. They are hard when dry and sticky when wet.','Půdy s hutným jílem plným sodíku. Za sucha jsou tvrdé, za mokra lepkavé.','Kazakhstan, Australia, Argentina','Kazachstán, Austrálie, Argentina'],
  ['Stagnosols','Stagnosoly',5,'#8fb3dc','Soils in which rainwater stands on a layer it cannot pass through, so they are wet for part of the year.','Půdy, ve kterých dešťová voda stojí na nepropustné vrstvě, takže jsou část roku mokré.','',''],
  ['Umbrisols','Umbrisoly',1,'#4a4a35','Acid soils with a dark layer rich in humus, found in cool and wet mountains.','Kyselé půdy s tmavou vrstvou bohatou na humus. Vyskytují se v chladných a vlhkých horách.','',''],
  ['Vertisols','Vertisoly',6,'#4b4f8a','Dark, heavy clays that swell when wet and open deep cracks when dry. Cotton often grows on them.','Tmavé těžké jíly, které za mokra bobtnají a za sucha hluboce praskají. Často se na nich pěstuje bavlník.','India, Sudan, South Sudan','Indie, Súdán, Jižní Súdán']
 ];
 const czech=()=>/^cs/i.test(document.documentElement.lang),version='?v=20261230-1',folder='/data/soils/';
 const soil=f=>soils[f.properties.k];
 window.rmEarthSoils=window.rmRegisterLayer({
  id:'97',key:'soil-types',type:'soil',selectionParam:'soil',geometry:'polygon',name:'Soil Types',nameCs:'Půdní typy',priority:34.94,
  compact:[folder+'world.json.gz'+version],minFeatures:1000,
  detail:{index:folder+'index.json.gz'+version,url:(level,x,y)=>folder+level+'/'+x+'-'+y+'.json.gz'+version,
   levels:[{level:1,from:4.5,zoom:4},{level:2,from:6.5,zoom:6}]},
  selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,labels:false,
  outline:'rgba(52,44,38,.4)',outlineWidth:.5,
  credit:'Soils: <a href="https://www.isric.org/explore/soilgrids">ISRIC SoilGrids</a>, simplified (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
  coversBasemap:true,legend:'note',legendRows:groups.map(([name,nameCs,colors])=>({name,nameCs,colors,symbol:'area'})),
  color:f=>soil(f)[3],labelFilter:()=>false,
  featureName:f=>soil(f)[czech()?1:0],
  featureDetails:f=>{const s=soil(f),cs=czech()?1:0;return {group:groups[s[2]][cs],places:s[6+cs],desc:s[4],descCs:s[5],wiki:'https://en.wikipedia.org/wiki/'+(s[0]==='Solonetz'?s[0]:s[0].slice(0,-1))};},
  fields:[{key:'group',name:'Soil group',nameCs:'Skupina půd'},{key:'places',name:'Largest areas',nameCs:'Největší plochy'}]
 });
})();
// Land cover of the world (ESA WorldCover 2021), strongly generalised
// (scripts/build-landcover.py). A feature holds only the number of its cover.
(function(){
 // name, Czech name, color, share of the mapped land, text, Czech text, largest areas, Czech, article
 const covers=[null,
  ['Trees','Stromy','#4f8f5b','35%','Forests, woods and plantations. The largest ones are the taiga of Russia and Canada and the rainforests of the Amazon and the Congo.','Lesy, háje i plantáže stromů. Největší jsou tajga v Rusku a Kanadě a deštné pralesy v Amazonii a Kongu.','Russia, Brazil, Canada','Rusko, Brazílie, Kanada','Forest'],
  ['Shrubland','Křoviny','#c0a765','7%','Bushes and low woody plants, mostly where it is too dry for a forest.','Keře a nízké dřeviny, většinou tam, kde je na les příliš sucho.','Australia, Brazil, Mexico','Austrálie, Brazílie, Mexiko','Shrubland'],
  ['Grassland','Travnaté plochy','#bcd884','24%','Steppes, savannas, pastures and meadows. Much of it feeds cattle, sheep and wild herds.','Stepi, savany, pastviny a louky. Velká část živí dobytek, ovce a stáda divokých zvířat.','Australia, Russia, USA','Austrálie, Rusko, USA','Grassland'],
  ['Cropland','Pole','#f2dc9b','10%','Fields sown and harvested at least once a year. Orchards and other tree crops count as trees.','Pole, která se aspoň jednou za rok osejí a sklidí. Sady a jiné stromové plodiny se počítají ke stromům.','India, China, USA','Indie, Čína, USA','Agricultural_land'],
  ['Built-up','Zástavba','#d8442f','0.7%','Buildings, roads and other built surfaces. Only larger towns are shown, small ones merge with their surroundings.','Domy, silnice a další zastavěné plochy. Vidět jsou jen větší města, malá splývají s okolím.','China, USA, India','Čína, USA, Indie','Urban_area'],
  ['Bare land','Holá země','#e6d8c3','17%','Sand, stones and rock with hardly any plants, mainly in deserts and high mountains.','Písek, kamení a skály téměř bez rostlin, hlavně v pouštích a vysokých horách.','China, Algeria, Saudi Arabia','Čína, Alžírsko, Saúdská Arábie','Desert'],
  ['Snow and ice','Sníh a led','#f7fafc','2%','Glaciers and lasting snow. Three quarters of the area shown lie in Greenland; Antarctica is missing from the data.','Ledovce a trvalý sníh. Tři čtvrtiny zobrazené plochy leží v Grónsku, Antarktida v datech chybí.','Greenland, Canada, USA','Grónsko, Kanada, USA','Glacier'],
  ['Wetland','Mokřady','#6fb3b8','2%','Marshes, bogs and flooded grassland, wet for much of the year.','Bažiny, rašeliniště a zaplavované louky, velkou část roku pod vodou nebo podmáčené.','Russia, Canada, USA','Rusko, Kanada, USA','Wetland'],
  ['Mangroves','Mangrovy','#157a63','0.1%','Trees that grow in salt water on warm coasts. Their roots protect the shore and shelter young fish.','Stromy, které rostou ve slané vodě na teplých pobřežích. Jejich kořeny chrání břeh a schovávají se v nich mladé ryby.','Indonesia, Mexico, Nigeria','Indonésie, Mexiko, Nigérie','Mangrove'],
  ['Moss and lichen','Mechy a lišejníky','#c3bfae','2%','Low plant cover of the far north, where the summer is too short and cold for grass and shrubs.','Nízký porost dalekého severu, kde je léto na trávu a keře příliš krátké a studené.','Canada, Russia, Greenland','Kanada, Rusko, Grónsko','Lichen']
 ];
 const czech=()=>/^cs/i.test(document.documentElement.lang),version='?v=20261230-1',folder='/data/landcover/';
 const cover=f=>covers[f.properties.k];
 window.rmEarthLandCover=window.rmRegisterLayer({
  id:'100',key:'land-cover',type:'land cover',selectionParam:'cover',geometry:'polygon',name:'Land Cover',nameCs:'Povrch země',priority:34.93,
  compact:[folder+'world.json.gz'+version],minFeatures:1000,
  detail:{index:folder+'index.json.gz'+version,url:(level,x,y)=>folder+level+'/'+x+'-'+y+'.json.gz'+version,
   levels:[{level:1,from:4.5,zoom:4},{level:2,from:6.5,zoom:6}]},
  selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,labels:false,
  outline:'rgba(44,52,40,.28)',outlineWidth:.5,
  credit:'Land cover: © <a href="https://esa-worldcover.org/">ESA WorldCover</a> 2021, contains modified Copernicus Sentinel data, simplified (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
  coversBasemap:true,legend:'note',legendRows:covers.slice(1).map(c=>({name:c[0],nameCs:c[1],color:c[2],symbol:'area'})),
  color:f=>cover(f)[2],labelFilter:()=>false,
  featureName:f=>cover(f)[czech()?1:0],
  featureDetails:f=>{const c=cover(f),cs=czech();return {share:cs?c[3].replace('.',',').replace('%',' %'):c[3],places:c[cs?7:6],desc:c[4],descCs:c[5],wiki:'https://en.wikipedia.org/wiki/'+c[8]};},
  fields:[{key:'share',name:'Share of land (without Antarctica)',nameCs:'Podíl na souši (bez Antarktidy)'},{key:'places',name:'Largest areas',nameCs:'Největší plochy'}]
 });
})();
window.rmEarthBiomes=window.rmRegisterLayer({
 id:'84',key:'biomes',selectionParam:'biome',geometry:'polygon',
 name:'Biomes',nameCs:'Biomy',priority:34.75,
 data:'/data/biomes.geojson?v=20261229-wiki-1',
 fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/biomes.geojson?v=20261229-wiki-1',
 minFeatures:846,selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,outline:'#716e66',outlineWidth:.65,
 credit:'Biomes: <a href="https://doi.org/10.1093/biosci/bix014">RESOLVE · Dinerstein et al. (2017)</a> · <a href="https://github.com/gentopia/ecoregions-geojson">web polygons</a>, adapted · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
 legend:'note',legendRows:[
  {name:'Tropical moist forests',nameCs:'Vlhké tropické lesy',color:'#439d60',symbol:'area'},
  {name:'Tropical dry forests',nameCs:'Suché tropické lesy',color:'#a6c76b',symbol:'area'},
  {name:'Tropical conifers',nameCs:'Tropické jehličnaté lesy',color:'#6d9660',symbol:'area'},
  {name:'Mixed forests',nameCs:'Smíšené lesy',color:'#91c986',symbol:'area'},
  {name:'Temperate conifers',nameCs:'Mírné jehličnaté lesy',color:'#549e86',symbol:'area'},
  {name:'Taiga',nameCs:'Tajga',color:'#629794',symbol:'area'},
  {name:'Savannas',nameCs:'Savany',color:'#e3c56b',symbol:'area'},
  {name:'Steppes & prairies',nameCs:'Stepi a prérie',color:'#e2d991',symbol:'area'},
  {name:'Flooded grasslands',nameCs:'Zaplavované traviny',color:'#72c8bc',symbol:'area'},
  {name:'Montane grasslands',nameCs:'Horské traviny',color:'#bba67b',symbol:'area'},
  {name:'Tundra',nameCs:'Tundra',color:'#b6c8da',symbol:'area'},
  {name:'Mediterranean scrub',nameCs:'Středomořská vegetace',color:'#c7b161',symbol:'area'},
  {name:'Deserts & dry scrub',nameCs:'Pouště a suché křoviny',color:'#f3d09a',symbol:'area'},
  {name:'Mangroves',nameCs:'Mangrovy',color:'#2e8584',symbol:'area'}
 ],
 fields:[{key:'biome',name:'Biome',nameCs:'Biom'},{key:'realm',name:'Realm',nameCs:'Biogeografická oblast'}],
 color:f=>f.properties.shade
});
// Atlas vegetation zones use the same polygon renderer as Biomes and Physiography.
window.rmEarthVegetationZones=window.rmRegisterLayer({
 id:'89',key:'vegetation-zones',selectionParam:'vegetation',geometry:'polygon',
 name:'Vegetation Zones',nameCs:'Vegetační pásma',priority:34.875,
 data:'/data/vegetation-zones.geojson?v=0dc075c',
 fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/77ef44bf8ce05e7911df6ffeea0e2d107477f8fe/data/vegetation-zones.geojson?v=0dc075c',
 minFeatures:7420,validateData:d=>d.sourceId==='fao-gez2010-v1',selectionOuterOnly:true,flatRasterCache:true,background:false,globeMode:'texture',tiledGlobe:true,outline:'#716e66',outlineWidth:.35,
 credit:'<a href="https://data.apps.fao.org/catalog/dataset/2fb209d0-fd34-4e5e-a3d8-a13c241eb61b">FAO · Global Ecological Zones 2010 (2nd ed.)</a> · adapted by MoreMaps · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>',
 legend:'note',legendRows:[
  {"name":"Tropical rainforest","nameCs":"Tropický deštný les","color":"#187348","symbol":"area"},
  {"name":"Tropical moist forest","nameCs":"Tropický vlhký les","color":"#4aa557","symbol":"area"},
  {"name":"Tropical dry forest","nameCs":"Tropický suchý les","color":"#9eca5f","symbol":"area"},
  {"name":"Tropical shrubland","nameCs":"Tropické křoviny","color":"#dfd862","symbol":"area"},
  {"name":"Tropical desert","nameCs":"Tropická poušť","color":"#f5be79","symbol":"area"},
  {"name":"Tropical mountains","nameCs":"Tropické hory","color":"#958367","symbol":"area"},
  {"name":"Subtrop. humid forest","nameCs":"Subtropický vlhký les","color":"#65bd8b","symbol":"area"},
  {"name":"Subtrop. dry forest","nameCs":"Subtropický suchý les","color":"#bc95c5","symbol":"area"},
  {"name":"Subtrop. steppe","nameCs":"Subtropická step","color":"#edc887","symbol":"area"},
  {"name":"Subtrop. desert","nameCs":"Subtropická poušť","color":"#e9a365","symbol":"area"},
  {"name":"Subtrop. mountains","nameCs":"Subtropické hory","color":"#b39b82","symbol":"area"},
  {"name":"Oceanic forest","nameCs":"Oceánský les mírného pásu","color":"#79b976","symbol":"area"},
  {"name":"Continental forest","nameCs":"Kontinentální les mírného pásu","color":"#afcf88","symbol":"area"},
  {"name":"Temperate steppe","nameCs":"Step mírného pásu","color":"#e8dc8e","symbol":"area"},
  {"name":"Temperate desert","nameCs":"Poušť mírného pásu","color":"#eac3a1","symbol":"area"},
  {"name":"Temperate mountains","nameCs":"Hory mírného pásu","color":"#c4b498","symbol":"area"},
  {"name":"Boreal conifers","nameCs":"Boreální jehličnatý les","color":"#408d83","symbol":"area"},
  {"name":"Forest-tundra","nameCs":"Boreální lesotundra","color":"#86bcb3","symbol":"area"},
  {"name":"Boreal mountains","nameCs":"Boreální hory","color":"#949da1","symbol":"area"},
  {"name":"Polar","nameCs":"Polární oblast","color":"#d1e5f4","symbol":"area"}
 ],
 transformData:d=>{
  const zones={
   11:{"desc":"Near the equator, warmth and rain let trees grow throughout the year. Several layers of leaves intercept so much sunlight that the forest floor stays dim even at midday. Orchids and ferns grow high on branches, closer to the light than plants rooted below.","descCs":"Poblíž rovníku umožňují teplo a déšť stromům růst po celý rok. Několik pater korun zachytí tolik slunečního světla, že i v poledne zůstává u země šero. Orchideje a kapradiny rostou i vysoko na větvích, kde mají k dispozici mnohem víc světla než na zemi.","wiki":"https://en.wikipedia.org/wiki/Tropical_rainforest"},
   12:{"desc":"A short dry season interrupts the rains. Some trees shed their leaves to conserve water, while evergreen trees keep much of the forest shaded. Along forest streams, roots can reach groundwater even when the soil on nearby ridges has already dried out.","descCs":"Deště na část roku přeruší krátké období sucha. Některé stromy shodí listy, aby omezily ztráty vody, zatímco stálezelené dřeviny dál stíní velkou část lesa. Podél potoků dosáhnou kořeny k podzemní vodě i v době, kdy už půda na okolních hřbetech vyschla.","wiki":"https://en.wikipedia.org/wiki/Tropical_and_subtropical_moist_broadleaf_forests"},
   13:{"desc":"Months can pass without rain. Many trees shed their leaves early in the dry season and flower on bare branches before the rains return. With the first heavy showers, fresh green leaves unfold and the pale, open woodland turns green in just a few weeks.","descCs":"Celé měsíce tu nemusí pršet. Mnohé stromy shazují listy už na začátku období sucha a ještě před návratem dešťů rozkvétají na holých větvích. S prvními vydatnými přeháňkami se začnou rozvíjet nové listy a během několika týdnů se celý opadavý les zazelená.","wiki":"https://en.wikipedia.org/wiki/Tropical_and_subtropical_dry_broadleaf_forests"},
   14:{"desc":"Thorny shrubs and small trees grow far enough apart for sunlight to reach the ground. After rain, grasses quickly fill the gaps with fresh green shoots. As the soil dries, the grasses turn to straw while deeper roots still supply the shrubs with water.","descCs":"Mezi trnitými keři a nízkými stromy zbývá dost místa, aby slunce proniklo až k zemi. Po dešti se mezery rychle zazelenají čerstvými výhonky trav. Když půda vyschne, tráva zežloutne. Keře s hlubšími kořeny však dál čerpají vodu ze spodních vrstev půdy.","wiki":"https://en.wikipedia.org/wiki/Tropical_and_subtropical_grasslands,_savannas,_and_shrublands"},
   15:{"desc":"Rain is scarce and unpredictable. In dry riverbeds, water from distant storms seeps into the gravel and can sustain trees long after the surface dries. From above, thin green lines of trees can reveal the course of a river that carries no visible water.","descCs":"Prší tu vzácně a nepravidelně. V suchých říčních korytech se voda ze vzdálených bouřek vsakuje do štěrku a může živit stromy ještě dlouho po vyschnutí povrchu. Při pohledu z výšky tak úzký zelený pás prozradí, kudy vede řeka, i když jí právě neteče voda.","wiki":"https://en.wikipedia.org/wiki/Hot_desert_climate"},
   16:{"desc":"Even near the equator, the air cools as the land rises. On humid slopes, lowland rainforest gives way to cloud forest and, above the tree line, alpine grassland. Mosses on the branches catch tiny droplets of fog that fall like rain onto the soil below.","descCs":"I poblíž rovníku se s rostoucí nadmořskou výškou ochlazuje. Na vlhkých svazích přechází nížinný prales v mlžný les a nad hranicí lesa v horské trávníky. Mechy na větvích zachycují drobné kapky mlhy. Voda z nich pak stéká na zem i ve dnech, kdy neprší.","wiki":"https://en.wikipedia.org/wiki/Altitudinal_zonation"},
   21:{"desc":"Long warm summers and mild winters favour evergreen broadleaf trees. Where winter frosts reach the hills, deciduous trees and conifers often grow among them. In eastern Asia, wild camellias grow in the cool shade of evergreen oaks and other tall trees.","descCs":"Dlouhá teplá léta a mírné zimy svědčí stálezeleným listnáčům. V kopcích, kam v zimě proniká mráz, mezi nimi často rostou opadavé stromy a jehličnany. Ve východní Asii tak pod vysokými korunami stálezelených dubů rostou například planě rostoucí kamélie.","wiki":"https://en.wikipedia.org/wiki/Humid_subtropical_climate"},
   22:{"desc":"In many of these forests, most rain falls in the cooler months. Evergreen oaks and other trees with tough, leathery leaves lose little water during summer drought. In the Mediterranean, many wildflowers flower in spring while the soil is still moist.","descCs":"V mnoha těchto lesích spadne většina srážek v chladnější části roku. Stálezelené duby a další stromy s tuhými kožovitými listy ztrácejí za letního sucha málo vody. Ve Středomoří proto mnohé zdejší byliny kvetou už na jaře, dokud je v půdě dostatek vláhy.","wiki":"https://en.wikipedia.org/wiki/Mediterranean_forests,_woodlands,_and_scrub"},
   23:{"desc":"Rainfall is too low for a continuous forest. Grasses and low shrubs cover the plains, turning green during the brief season when the soil holds enough moisture. Some grasses survive the long dry season as dormant buds at the base of stems near the ground.","descCs":"Na souvislý les tu prší příliš málo. Pláně pokrývají trávy a nízké keře, které se zazelenají v krátkém období, kdy je v půdě dost vláhy. Některé trávy přečkají dlouhé období sucha díky pupenům ukrytým těsně u země, z nichž po prvních deštích znovu vyraší.","wiki":"https://en.wikipedia.org/wiki/Hot_semi-arid_climate"},
   24:{"desc":"In the driest parts of the subtropics, much of the ground lies bare. Some plants survive as seeds for years, then sprout, flower and set seed after a single downpour. In a wet year, wildflowers can briefly carpet slopes that usually look almost bare.","descCs":"V nejsušších částech subtropů zůstává velká část půdy holá. Některé rostliny přečkají celé roky v podobě semen a po jediném lijáku vyklíčí, vykvetou a vytvoří nová semena. Ve vlhkém roce tak mohou květy na pár týdnů pokrýt i zdánlivě pusté kamenité svahy.","wiki":"https://en.wikipedia.org/wiki/Deserts_and_xeric_shrublands"},
   25:{"desc":"Mountains force moist air to rise and cool. Forest can cover the rainy side of a ridge while open scrub occupies the dry slopes just beyond the crest. As the air descends on the far side, it warms and dries, leaving the valleys below in a rain shadow.","descCs":"Hory nutí vlhký vzduch stoupat a ochlazovat se. Zatímco návětrnou stranu hřebene může pokrývat les, hned za hřebenem rostou na suchých svazích řídké křoviny. Při sestupu do údolí se vzduch znovu ohřívá a vysušuje. Údolí tak leží v dešťovém stínu hor.","wiki":"https://en.wikipedia.org/wiki/Montane_ecosystem"},
   31:{"desc":"Nearby oceans soften winter cold and summer heat. Frequent rain and mist keep the woods damp, and mosses often spread from fallen logs up the trunks of living trees. On exposed coasts, trees often grow lopsided as salt spray damages buds facing the sea.","descCs":"Blízký oceán zmírňuje zimní mrazy i letní vedra. Časté deště a mlhy udržují v lese vlhko a mechy se z padlých kmenů často šíří i na živé stromy. Na větrném pobřeží poškozuje slaná tříšť pupeny obrácené k moři, a tak koruny stromů rostou směrem do vnitrozemí.","wiki":"https://en.wikipedia.org/wiki/Oceanic_climate"},
   32:{"desc":"Warm summers alternate with cold winters. Beneath deciduous trees, spring flowers make use of the few bright weeks before new leaves shade the forest floor. By summer, many of these plants have lost their leaves and survive underground as bulbs or rhizomes.","descCs":"Teplá léta se střídají se studenými zimami. Jarní květiny pod opadavými stromy využívají několik světlých týdnů, než nové listí zastíní lesní půdu. V létě už po mnoha z nich není ani stopy. Pod zemí však až do příštího jara přežívají cibule a oddenky.","wiki":"https://en.wikipedia.org/wiki/Temperate_broadleaf_and_mixed_forests"},
   33:{"desc":"Grasses dominate plains where drought limits tree growth. Each year some roots die back, adding organic matter to the dark topsoil beneath the steppe. After heavy grazing or a grass fire, new shoots can grow from buds sheltered among the old leaf bases.","descCs":"Na pláních, kde sucho omezuje růst stromů, převládají trávy. Část kořenů každoročně odumírá a obohacuje tmavou svrchní vrstvu stepní půdy o organickou hmotu. Po pastvě nebo požáru mohou trávy znovu obrazit z pupenů chráněných při zemi zbytky starých listů.","wiki":"https://en.wikipedia.org/wiki/Steppe"},
   34:{"desc":"Far inland or behind high mountains, little moisture reaches the desert. Sparse shrubs endure both summer heat and winter frost, and snow sometimes covers the sand. In spring, meltwater briefly moistens the soil and small annuals appear between shrubs.","descCs":"Hluboko ve vnitrozemí nebo za vysokými horami se do pouště dostane jen málo vláhy. Řídké keře snášejí letní žár i zimní mráz a písek občas pokryje sníh. Na jaře tající sníh na krátkou dobu zvlhčí půdu a mezi suchými keři vyrostou drobné jednoleté rostliny.","wiki":"https://en.wikipedia.org/wiki/Cold_desert_climate"},
   35:{"desc":"As elevation increases, summers grow shorter and snow lingers longer. Where trees can no longer grow upright, low shrubs and alpine meadows take their place. On a sunny slope, flowers may already be in bloom while snow still covers the opposite hillside.","descCs":"S rostoucí výškou se léto zkracuje a sníh leží déle. Tam, kde už stromy nedokážou růst vzpřímeně, je nahrazují nízké keře a horské louky. Na sluncem prohřátém svahu už mohou kvést první jarní byliny, zatímco protější stranu téhož údolí ještě pokrývá sníh.","wiki":"https://en.wikipedia.org/wiki/Montane_ecosystem"},
   41:{"desc":"The taiga forms a vast belt across northern Eurasia and North America. Spruce and pine keep their needles through winter, while larches turn gold and shed theirs each autumn. In eastern Siberia, larches root in a thin layer of soil that thaws each summer.","descCs":"Tajga tvoří rozsáhlý pás na severu Eurasie a Severní Ameriky. Smrky a borovice si jehličí ponechávají přes zimu, zatímco modříny na podzim zezlátnou a jehlice shodí. Na východě Sibiře koření modříny v poměrně tenké vrstvě půdy, která každé léto rozmrzá.","wiki":"https://en.wikipedia.org/wiki/Taiga"},
   42:{"desc":"At the northern edge of the taiga, open woodland gradually gives way to tundra. Trees survive longest in sheltered valleys, while exposed ridges carry only low shrubs and lichens. Snow collects among the scattered trunks and shelters seedlings from icy winds.","descCs":"Na severním okraji tajgy přechází řídký les postupně v tundru. Stromy se nejdéle udrží v chráněných údolích, zatímco na větrných hřebenech rostou jen nízké keře a lišejníky. Mezi kmeny stromů se hromadí sníh, který chrání semenáčky před mrazivým větrem.","wiki":"https://en.wikipedia.org/wiki/Forest-tundra"},
   43:{"desc":"In the far north, the mountain tree line lies much lower than in warmer regions. A short climb from a forested valley can lead to open tundra and patches of summer snow. Dwarf willows hug the ground where winter snow protects their buds from biting winds.","descCs":"Na dalekém severu leží horní hranice lesa mnohem níže než v teplejších oblastech. Už po krátkém výstupu ze zalesněného údolí se otevírá tundra s ostrůvky sněhu i v létě. Zakrslé vrby se plazí při zemi, kde sníh v zimě chrání jejich pupeny před větrem.","wiki":"https://en.wikipedia.org/wiki/Tree_line"},
   50:{"desc":"Summers are too cold for forests. Where the ground emerges from snow and ice, mosses and lichens grow in sheltered spots, and Arctic flowers bloom during the brief thaw. In the coldest parts of Antarctica, a thick ice sheet covers the ground all year round.","descCs":"Léta jsou tu pro růst lesa příliš chladná. Na chráněných místech bez sněhu a ledu rostou mechy a lišejníky. V Arktidě během krátkého tání rozkvétají i drobné byliny. Ve vnitrozemí Antarktidy zůstává země po celý rok pod vrstvou ledu silnou i několik kilometrů.","wiki":"https://en.wikipedia.org/wiki/Polar_regions_of_Earth"}
  };
  for(const {properties:p} of d.features)Object.assign(p,zones[p.code]);
  return d;
 },
 labelFilter:f=>f.properties.area>=200000,
 color:f=>f.properties.shade
});
window.rmEarthMarine=window.rmRegisterLayer({id:'63',key:'marine',selectionParam:'sea',geometry:'polygon',globeMode:'texture',tiledGlobe:true,name:'Oceans & Seas',nameCs:'Oceány a moře',data:'/data/oceans-seas.geojson',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/oceans-seas.geojson',credit:'Marine areas: <a href="https://www.naturalearthdata.com/">Natural Earth</a> (public domain)',minFeatures:294,transformData:d=>({...d,features:d.features.filter(f=>f.properties?.type==='marine')}),background:false,color:(()=>{const colors={"1159115017":"#d2dbe5","1159115037":"#f9dfa0","1159115057":"#a0d4f7","1159115079":"#b2e49a","1159115099":"#b2e49a","1159115123":"#ffa5a1","1159115149":"#a0d4f7","1159115171":"#68afe6","1159115197":"#79ca79","1159115219":"#79ca79","1159115233":"#79ca79","1159115253":"#ce505f","1159115273":"#79ca79","1159115305":"#79ca79","1159115321":"#68afe6","1159115343":"#ed777d","1159115359":"#a0afc2","1159115379":"#68afe6","1159115399":"#398acb","1159115419":"#68afe6","1159115441":"#398acb","1159115461":"#e9b64e","1159115483":"#398acb","1159115503":"#46a764","1159115521":"#ed777d","1159115541":"#79ca79","1159115579":"#e9c16b","1159115597":"#ce505f","1159115615":"#e9c16b","1159115635":"#79ca79","1159115655":"#79ca79","1159115675":"#68afe6","1159115695":"#68afe6","1159115717":"#79ca79","1159115729":"#46a764","1159115749":"#398acb","1159115771":"#ce505f","1159115791":"#398acb","1159115811":"#e9c16b","1159115831":"#68afe6","1159115861":"#a0afc2","1159115879":"#68afe6","1159115891":"#398acb","1159115921":"#68afe6","1159115935":"#68afe6","1159115959":"#79ca79","1159115987":"#ed777d","1159115999":"#79ca79","1159116027":"#79ca79","1159116037":"#a0afc2","1159116059":"#68afe6","1159116081":"#ed777d","1159116101":"#ed777d","1159116123":"#46a764","1159116143":"#ed777d","1159116169":"#e9c16b","1159116181":"#e9c16b","1159116205":"#398acb","1159116231":"#a0afc2","1159116253":"#a0afc2","1159116269":"#e9c16b","1159116315":"#ce505f","1159116333":"#ce505f","1159116359":"#ce505f","1159116377":"#398acb","1159116395":"#a0afc2","1159116409":"#398acb","1159116431":"#398acb","1159116451":"#ce505f","1159116479":"#79ca79","1159116501":"#398acb","1159116517":"#398acb","1159116535":"#398acb","1159116553":"#398acb","1159116571":"#398acb","1159116589":"#398acb","1159116607":"#398acb","1159116625":"#398acb","1159116643":"#46a764","1159116661":"#a0afc2","1159116679":"#46a764","1159116697":"#398acb","1159116715":"#398acb","1159116731":"#79ca79","1159116735":"#79ca79","1159116767":"#79ca79","1159116787":"#46a764","1159116797":"#398acb","1159116815":"#68afe6","1159116835":"#ce505f","1159116861":"#ce505f","1159116881":"#46a764","1159116897":"#79ca79","1159116907":"#46a764","1159116927":"#79ca79","1159116947":"#46a764","1159116967":"#79ca79","1159116991":"#46a764","1159116999":"#398acb","1159117021":"#398acb","1159117043":"#398acb","1159117067":"#398acb","1159117077":"#68afe6","1159117105":"#398acb","1159117123":"#398acb","1159117135":"#ce505f","1159117159":"#46a764","1159117171":"#79ca79","1159117185":"#ce505f","1159117203":"#79ca79","1159117223":"#71849e","1159117247":"#71849e","1159117265":"#398acb","1159117285":"#79ca79","1159117301":"#398acb","1159117319":"#79ca79","1159117337":"#a0afc2","1159117355":"#a0afc2","1159117373":"#46a764","1159117391":"#71849e","1159117409":"#79ca79","1159117427":"#71849e","1159117445":"#68afe6","1159117463":"#68afe6","1159117475":"#68afe6","1159117489":"#79ca79","1159117505":"#71849e","1159117531":"#c99a45","1159117543":"#e9c16b","1159117561":"#c99a45","1159117579":"#c99a45","1159117597":"#68afe6","1159117615":"#398acb","1159117633":"#398acb","1159117651":"#398acb","1159117665":"#68afe6","1159117683":"#71849e","1159117697":"#398acb","1159117723":"#68afe6","1159117755":"#71849e","1159117771":"#71849e","1159117781":"#398acb","1159117797":"#398acb","1159117819":"#68afe6","1159117827":"#ce505f","1159117845":"#ce505f","1159117867":"#46a764","1159117883":"#46a764","1159117901":"#46a764","1159117919":"#46a764","1159117937":"#46a764","1159117955":"#ce505f","1159117973":"#398acb","1159117989":"#71849e","1159118005":"#46a764","1159118029":"#71849e","1159118085":"#71849e","1159118099":"#68afe6","1159118111":"#68afe6","1159118133":"#79ca79","1159118151":"#79ca79","1159118175":"#ce505f","1159118193":"#71849e","1159118213":"#71849e","1159118231":"#46a764","1159118247":"#46a764","1159118261":"#46a764","1159118281":"#46a764","1159118303":"#46a764","1159118321":"#ce505f","1159118329":"#46a764","1159118351":"#71849e","1159118365":"#398acb","1159118385":"#68afe6","1159118407":"#398acb","1159118425":"#398acb","1159118439":"#398acb","1159118457":"#398acb","1159118475":"#398acb","1159118493":"#398acb","1159118511":"#398acb","1159118537":"#46a764","1159118553":"#68afe6","1159118573":"#68afe6","1159118589":"#79ca79","1159118629":"#68afe6","1159118651":"#c99a45","1159118669":"#c99a45","1159118683":"#c99a45","1159118705":"#c99a45","1159118715":"#e9c16b","1159118743":"#c99a45","1159118761":"#ce505f","1159118783":"#46a764","1159118803":"#46a764","1159118817":"#46a764","1159118835":"#398acb","1159118853":"#ed777d","1159118871":"#ce505f","1159118877":"#68afe6","1159118905":"#ed777d","1159118925":"#398acb","1159118943":"#398acb","1159118959":"#ce505f","1159118975":"#ce505f","1159118989":"#46a764","1159119013":"#a0afc2","1159119037":"#68afe6","1159119047":"#71849e","1159119075":"#71849e","1159119095":"#e9b64e","1159119103":"#ce505f","1159119119":"#71849e","1159119141":"#71849e","1159119155":"#398acb","1159119181":"#398acb","1159119199":"#ce505f","1159119215":"#68afe6","1159119235":"#398acb","1159119247":"#398acb","1159119271":"#398acb","1159119293":"#398acb","1159119313":"#398acb","1159119327":"#398acb","1159119367":"#398acb","1159119407":"#46a764","1159119417":"#a0afc2","1159119455":"#a0afc2","1159119471":"#68afe6","1159119491":"#68afe6","1159119511":"#71849e","1159119555":"#71849e","1159119565":"#a0afc2","1159119583":"#a0afc2","1159119599":"#71849e","1159119625":"#71849e","1159119635":"#71849e","1159119663":"#71849e","1159119669":"#a0afc2","1159119707":"#71849e","1159119727":"#a0afc2","1159119745":"#398acb","1159119761":"#71849e","1159119795":"#71849e","1159119813":"#398acb","1159119831":"#a0afc2","1159119849":"#398acb","1159119867":"#c99a45","1159119885":"#c99a45","1159119901":"#68afe6","1159119915":"#68afe6","1159119925":"#398acb","1159119943":"#68afe6","1159119967":"#68afe6","1159119983":"#68afe6","1159120003":"#68afe6","1159120015":"#71849e","1159120037":"#a0afc2","1159120055":"#68afe6","1159120073":"#79ca79","1159120091":"#46a764","1159120109":"#79ca79","1159120135":"#79ca79","1159120147":"#46a764","1159120167":"#79ca79","1159120183":"#79ca79","1159120201":"#79ca79","1159120217":"#46a764","1159120235":"#46a764","1159120253":"#79ca79","1159120289":"#46a764","1159120315":"#46a764","1159120335":"#79ca79","1159120353":"#46a764","1159120375":"#46a764","1159120401":"#79ca79","1159120417":"#79ca79","1159120441":"#46a764","1159120451":"#46a764","1159120493":"#398acb","1159120501":"#71849e","1159120519":"#71849e","1159120555":"#68afe6","1159120573":"#68afe6","1159120591":"#68afe6","1159120609":"#68afe6","1159120643":"#68afe6","1159120667":"#a0d4f7","1159120685":"#46a764","1159120705":"#46a764","1159120729":"#79ca79","1159120745":"#79ca79","1159120759":"#79ca79","1159120779":"#46a764"};return f=>colors[String(f.properties.id)]||'#a0d4f7';})(),legend:'note',legendRows:[{colors:['#a0d4f7','#68afe6','#398acb'],name:'Atlantic Ocean',nameCs:'Atlantský oceán',symbol:'area'},{colors:['#ffa5a1','#ed777d','#ce505f'],name:'Indian Ocean',nameCs:'Indický oceán',symbol:'area'},{colors:['#b2e49a','#79ca79','#46a764'],name:'Pacific Ocean',nameCs:'Tichý oceán',symbol:'area'},{colors:['#d2dbe5','#a0afc2','#71849e'],name:'Arctic Ocean',nameCs:'Severní ledový oceán',symbol:'area'},{colors:['#f9dfa0','#e9c16b','#c99a45'],name:'Southern Ocean',nameCs:'Jižní oceán',symbol:'area'},{color:'#e9b64e',name:'Caspian Sea',nameCs:'Kaspické moře',symbol:'area'}]});
 const basinDrainage={"td-7144cd1deeed09cc":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ae111212d2d0df4b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-801850b8d39efd03":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e7ec50a4aa380d25":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-49d2dc07acd9eff5":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Amazon_River"},"td-f084f23e18d25c18":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-de1e526d390b41a3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-fd2d75c6a44c9a7b":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-164f994ecbe19ae4":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Golfo de Urabá"},"td-594ca77faca9bb03":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d66ab7de08fab779":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-ff414889462c5b92":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cdc1017457987c11":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ebc1a24373390447":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-592ecd73ecb1f39c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-521eef38f2df0fbf":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a9b61c72b323e1fc":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-bfc5888864d7862a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3a0e4e6d1eb134f2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-56ed69543c2e3072":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Lake Maracaibo"},"td-b05aeabdb830757e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-bd12c7dffd35b990":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ccab3796f6dcc2de":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ec474b794be521ee":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ccdd75551751b995":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-933f11c08fbbf176":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0a28f7ce867d6028":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-69a78d1cabec207b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6ba76f89cb4f3b5b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0ff4ef08c3b30816":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9ff92788bcb9f798":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-41d79f81ca032045":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-47d68ef4cc6eb937":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8d8daa68ff87a88c":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-defda9aa9568adba":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d23919631210bef6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-157acd27c494b54f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-bd13bbd2412b2835":{"ocean":"Pacific Ocean","sea":"Bay Inútil","secondarySea":null},"td-13116aef87c8da6e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e3495fb364bc9aa4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3e83015291ee9a5c":{"ocean":"Atlantic Ocean","sea":"Bahía Grande","secondarySea":null},"td-dcfcfc5969d808f2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b8b7ca2ea6e5d39d":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-cec16eefb269af66":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-73dec0593cf10708":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-eb147d477ad73041":{"ocean":"Pacific Ocean","sea":"Golfo de Guayaquil","secondarySea":null},"td-7d6f7e0356951c83":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-55a867fb93eee694":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-76f703d1e3d69013":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-12a8a331dc7db1c3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c58a550ed3efd4c4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3244345af092e7f4":{"ocean":"Atlantic Ocean","sea":"Baía de São Marcos","secondarySea":null},"td-2291d338538bfe28":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-00faeb22b05b293d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-769bb511ca790740":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-64f197c4f372ed05":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8b26739b8fec81a9":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-881ab80ee145ccc8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-249fb17a50702322":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-65b49327b58fc943":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d1510beaea50e5f6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-691fb4029db315a5":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-444ef57c385999d7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4a3dd8378e2c76cb":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-066ffe4ac557b987":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9c32b562feb4a833":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-cbcc71fd76ad76f6":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-dc3092300653b261":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-028befd9a7f894d2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0e594efe47d5429c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-981775fb108581a5":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-18e5378a670a4b72":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b733ed5561c84a6c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-1dc394d3e05fb9ce":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8783f85406ae0e8a":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-21f28646eb860e7f":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-3fa5c0f81b4323d2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6254a4b7d9a7b34c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-2b1d9b4b4ba45903":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-310b1d47ab9c5a5f":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-0333e1704987a3f5":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-be7c1d79218818b0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-90a0d9631aa3752e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a52f040b25812486":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-de857a7863ec2e9c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-540b696ce8461d60":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8d49408f8c1817c3":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-28035840245db07b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ee207ece83ed95e1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3e658445626ab970":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d88eaeb8aa03fea7":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e64ba23f2a4861c1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3df1ebad82dc5409":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-226056d782a2b08f":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-32ce9bc5ddd2b2b0":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-9c1de7c6cb6359a2":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-8137da030cd8ea3b":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-f006bb65c9988613":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-44893ad434b1a5ba":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-7d4116246f35641f":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-1ffc3cfbc4b2be98":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-8345e4b5932ee22e":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-0354ce74ddf0b3ff":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null,"drainage":"Exorheic"},"td-6939c3921f2fe64a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5ccf91569e2dd46a":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-44a659d516031c0c":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-e935a3fda8b2861c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-abff6c1ce66293f9":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-4fc7e1ce81db5bd2":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-8d5c884a19b202c3":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-a12802cbddeb41d2":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-d9b08a91bfcfae79":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-142958568eb7b454":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-aaa6ec80a84f83d2":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-1b03a0693af10f91":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-169c3f01ba9d4a0e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-11e482fdd951808b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d4b6d9bf4e307f24":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-00bba06cd80461ea":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d0a89cb5fd7746c1":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c7f580a8e48934f0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5485c76eb8f57326":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-17293d8e5381eafe":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5ca2547da584bd1f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e1f40f581396537f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4240e2d777afd7b6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-03dae81067697376":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ce06585bdf73bd93":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a52fcf5abbd92245":{"ocean":"Atlantic Ocean","sea":"Bahía Blanca","secondarySea":null},"td-44777550f8229cb4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e0a34847258ba6e2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-12acdae2a8cddf98":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-44a0a7d52d004c5d":{"ocean":"Atlantic Ocean","sea":"Bahía Blanca","secondarySea":null},"td-19df2b73b266cf12":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-b7e7fccb6ec92a63":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-8eed75cd1b583249":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-789734d212a9427a":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-f77e2e0f8147e614":{"ocean":"Pacific Ocean","sea":"Golfo Corcovado","secondarySea":null},"td-007f612bf76a0fdc":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c383b0bcb927cde9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4c672ba6177534e4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cbb8899af91e6bca":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-ce1d4f60624a58a6":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-1c19b90475fad8e9":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-66447b4acd1ebafe":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6e48f717b430ecb5":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-32b80c6fc3f89add":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-29b1d363c8d918e2":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-8139e2a04e6dffb1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-569e2cd62cf50cfd":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-84909c0e3fa43416":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-d383d27731d59d83":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-ace26a6150366bca":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-288b0f5d555f8a58":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-cea3c59e0ef493a8":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-9b0bc339b657c252":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-1a9e376626529a54":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-fb55c0702f127be2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6013f833a9d4e221":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c3b6ef04000c5eb9":{"ocean":"Pacific Ocean","sea":"Golfo de Guayaquil","secondarySea":null},"td-b6ad6540a43cb523":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a79bec9708f5bbf6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b52898a87d3dbf1e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6d4555158dfae4ef":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ad248e86bd33c96e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-63ef443027a9d59d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0b814467f5b733eb":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a71ccc7edf90de0e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-dc3376b3669a75da":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-42b4bf5d93b0a6fd":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e92c38d9831b180f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c808a5aae946fbd0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6826d7491d9b9d3b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ee4deb63525be8d3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b5020a8bf97575cb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-2f6412b83fb63667":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-aae7517edbfc9b6a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a4186bc3db6c86ec":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4ef7e254b431c059":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-20a66cdc4fe68615":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-59c8107c9b8cd52e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7671e6e519116e14":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-286ef6da10fb3581":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d38cec5361fc1466":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-e41a538c37398273":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b496166a6a184b6e":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c9746c7574ca7a35":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-30362306091ef8d4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3250cebbea14c904":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ad98361077a8848f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c3396839ebb57d1b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-75125589a7f8d331":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0625c36205164619":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0811b5010c85b0cf":{"ocean":"Atlantic Ocean","sea":"Bahía Blanca","secondarySea":null},"td-86c02fda80c0efc9":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ad67c56d1bf7e2a4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-7d418f0f09e143a6":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-6c51b0ad7cbf5a50":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-aa0e1fed5d980a40":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-87f9d68c8a17e333":{"ocean":"Atlantic Ocean","sea":"Baía de Marajó","secondarySea":null},"td-e54b6565ac783bef":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-58393de59c1662c7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-eb88fae268d59b64":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-7bddf14db43d9e65":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-e14d86cd50537a2f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c770f007ce884815":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-410b52b18b44dfef":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-565a28af17825e93":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-595101c80c11becb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-81cc878c42b258ef":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-ed3b1b606049c731":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null},"td-5b2b5f66d26018fd":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-32215d8a0aa65827":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-3adf2df195c748d5":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-4806d7f3650a208c":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-2c7a06e4407b348c":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-d3fd590245b2f5a4":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-7f40823fc944bfa7":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-6296e7b3a4ec55f7":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-3aff35becafdcc02":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null,"coastalWater":"Shelikhova Gulf"},"td-ffc9b0ef6e0a76ac":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-a22b0accc65a8cf7":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null,"coastalWater":"Vil'kitskogo Strait"},"td-02c904e00dbe8012":{"ocean":"Pacific Ocean","sea":"Kronotskiy Gulf","secondarySea":null},"td-91baea7e1d2fc076":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-6b07c88a37198b90":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-56b0e751768374ef":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null,"coastalWater":"Chaun Bay"},"td-ca3d73e69b9da1eb":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null,"coastalWater":"Shelikhova Gulf"},"td-dd7fc678fb0f059b":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-8766ae111b5c3985":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-09c721037a652559":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null},"td-7c4747880482bd52":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-3512bff246067b27":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Karaginskiy Gulf"},"td-5610961c8fc9c2d5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b9948c659b93d106":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-8c4c17881f0a326c":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-054975c518480256":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4f98756ff0afe1cb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6676c26fc3eba091":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-558673aeaeeb24e8":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-969f2102dffbb934":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1662c025f4b21ece":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-1a05533bb1e6df44":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-7ddb3a1a1179f735":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-abcece1db7af7063":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-793908240ecd4764":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-3c86674498f41740":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a22a7cbc89f3d3a1":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-66114b5032b6c6f7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4efffe8f38781c4d":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-8b720515b720e4f7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-71dc81f13c2d66fa":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-2de664a6c1ee0f36":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-154663ff83246f7a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-e8885c16e299ac20":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a376d39e4d15b26f":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-b667c9060e564e33":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-3109f95c14ed6aff":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-1f82b1b1506e5450":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-27df107d6dc89e36":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-01bb6c6d1d04830d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-d907fde44670d667":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-f8b9436d9987332b":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-611b014fe54ed087":{"ocean":"Pacific Ocean","sea":"Monterey Bay","secondarySea":null},"td-04f9a1f08e288c55":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-640206fe521a6bc0":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-6f3cf7076ab5e9e6":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-7565f2432e7ef325":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-0cb464bb3ee337f1":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-9567a937a276af81":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-e49acc1198937939":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-781091f986182b07":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-3c3f937e0189cda2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-508064eb1a0d9f23":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9f3e5404383111ad":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4176797a9daecf1e":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-b7f5bbcd28188403":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3a2794077cf19930":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4ee0c4ec914ded50":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-2441695d4af0c515":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-2a6aef767af7c7eb":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-baa2c2c97a5c7b29":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-969cc6ea04aeecc7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-348b7c3337c243da":{"ocean":"Pacific Ocean","sea":"Gulf of California","secondarySea":null},"td-45cb6b43268e49a6":{"ocean":"Atlantic Ocean","sea":"Long Island Sound","secondarySea":null},"td-696992792d3e0a15":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-49bf8be15d8c9bcd":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ce6d73a6f8ccff81":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-4d27e476284a10d4":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-bcd7581b5712601b":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-e7f5cfedd359119f":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-c3ef22502fa5dd6a":{"ocean":"Atlantic Ocean","sea":"Baffin Bay","secondarySea":null,"coastalWater":"Smith Sound"},"td-e47679687eea77bf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b6b5524ca0477442":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-223e8a13a320be1b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-bf329c0aec3a361c":{"ocean":"Atlantic Ocean","sea":"Delaware Bay","secondarySea":null},"td-b16540ce4b5deb7c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a5d4daa1f5a5c275":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-71235bfd411af727":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-d606eb6273107d3b":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-b272ef5345a22275":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-0c00bde662199304":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8ee4d971a6856261":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-06768d0d9b387410":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-9e3b69f98a4b18ab":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null},"td-a1225b8c7b2eb8c3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-faf31d6c11c53539":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-9e6b28e267d97f3b":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null,"coastalWater":"Ungava Bay"},"td-25e9d06136aeabb4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b12ead8d5da4781c":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-baeb105251263d15":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-4cba1130ce4f65db":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-820be1b1f8c929e6":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-3723dd365f96ea88":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6a3a2e944c34bfe3":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-f7c0be16af1f204a":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7a2b3542ac7de355":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-988278a65b18eaf7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-12fc059ad27b8e07":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-c2290f61465a2885":{"ocean":"Pacific Ocean","sea":"Queen Charlotte Strait","secondarySea":null},"td-5b9a251107863b32":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-26ee60cd56b21e06":{"ocean":"Atlantic Ocean","sea":"Long Island Sound","secondarySea":null},"td-f4c06ae7fba49ff6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-af578592a56e3068":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null},"td-de955d5f3f274b50":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-57999f1eead872f0":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-9345a35a6fdf174d":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-7d32784ffdf276d7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-27ce2df06855179b":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-384f45c0ce97ef91":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null},"td-2bebb5a62979d53b":{"ocean":"Pacific Ocean","sea":"Queen Charlotte Strait","secondarySea":null,"coastalWater":"Knight Inlet"},"td-e96c8cb76feb732b":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null},"td-4e98360e7fa54b1a":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-9b478113f5c48e6d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b402fc5d9a50b4b2":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null},"td-80ea7a250fc7e267":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-f6b7c4c6e677f26f":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-e047f088ce857342":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-fa3a0bd53dd1530c":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-281cd1a5d95e9ebb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b93967e3fa5d7e10":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c1bc09176d5319eb":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-64726646803cd077":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-0ec15a8875346ab2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-66d1478e548a2c3d":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-a4c56af09383683d":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-b95857fb42fcd66d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-d198cf02831d3a5b":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-4b26f4d3a5514175":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7dc0da400e4dc639":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-a9f2ebac4b222117":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-af574f892f5d25f6":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-c0495345b21df277":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-4fecc84d2c89168c":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-c7b5be7f93d9a174":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-bfbd4b7b5252bb61":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-f0bd4f5f390c3ec5":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-63af1f5974e26c12":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-8c8f5c2e23640145":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-d95ac4d48ab3ddc7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c226b19e7337355f":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-e91424230860688f":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-d747ecd1ef12e87d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-758218580c3d5d6f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b8a0adc41cd4080c":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-c6302a26766ff1e3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-bc1ac0f5bccb293e":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-8b84adb8d9dd1b50":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-205ae901ea88ab0c":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-1f23e42f00357a2c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f22e7d112bc1e680":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-5e7306266b3177fe":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-65682c6ed78db66c":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-2965600f74c5c5d2":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-85aea9c936e8b68a":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-c915429d2e27a6b5":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-e559a4a63fae5708":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-d248694c5885ef60":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-35c62c250a3e7a3b":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-66df14b6abb7c728":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-464b6b97505e81f5":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-72bc556112e9538a":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-b29fadf3d72440b0":{"ocean":"Atlantic Ocean","sea":"Long Island Sound","secondarySea":null},"td-7d1d8ac607eb683f":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-f51083e5b0dd08a8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9ec698eaf9b0236c":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-6464d0d2a2ae60b0":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-a784ebb62eeb2159":{"ocean":"Atlantic Ocean","sea":"Bay of Fundy","secondarySea":null},"td-06344b8efc74bdcd":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-f75ea45e29c3681a":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8048910381fd6845":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-4ee342180ae804bc":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-879ae57185ae5672":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-33d127a93883f617":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-63bfda6666c5cdc0":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-2889c56fa05d7653":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-1b913f3ee82555a4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c466a5f889880f6e":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-4587b23387d6b7fc":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-3e06859f4a124839":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-497441e1b28fcf88":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-03fa2c422f562281":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-37940373a4e25a26":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-df45e6da7a7a697e":{"ocean":"Atlantic Ocean","sea":"Albemarle Sound","secondarySea":null},"td-5bcc40adf6e0a2a9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9a9fb7dd5fd176b4":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-ea90f0b40a204b2f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-e723850c236ae19f":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-b41321da2d6acf7d":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-77f4eca2a13e060f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-e3459fc167f6b756":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-ada396eb81a13ef9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2280e6b6565dcbb4":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-5d67417d252b2741":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-db71087afc36e517":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-1246dbdfca8b94f6":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-bfa5ea5ce0dd3242":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-c3f2d89af53aa1f7":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c5199e5d3f789112":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4ef4b8efd77563eb":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-11b33ee147ba518e":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-8c546c1360543ebe":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-3ac54fad1a767ed3":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-7c157341f62d6372":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-4b0d23cb69d08eb4":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-c4666ed39ae9d958":{"ocean":"Atlantic Ocean","sea":"Bay of Fundy","secondarySea":null},"td-0f884b1139601fde":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9600bdc191dfbb93":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-48865c349b28835b":{"ocean":"Atlantic Ocean","sea":"Bay of Fundy","secondarySea":null},"td-08b4eeda1e94d627":{"ocean":"Pacific Ocean","sea":"Monterey Bay","secondarySea":null},"td-410c71b23c600340":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-9771d938e084c889":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-1060eeb572e33017":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-7c6ab3f2d2949267":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-739be9dc96d4597f":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-f9c3f2d65353b471":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-6f906a8911581b33":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-50203a77c89754df":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-a7b3d3d27f7b8ffa":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c975abf3a7a088ca":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d9ef2330c394a28e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-40badf5a5b230626":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-2f9c79e3a3889dab":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-b046192740efa598":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-61df3298f4964e22":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-cfb7da3d4d934ea3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8f19619d1e1de769":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-e10a3da0dd26333e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-59454430d7e049c7":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-96dc126d6197d985":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ad400812aa68ef31":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-421287596cac7868":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f7906b794aedf798":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-fc1a1a602fe27498":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-b07770e73b330ddc":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-d703d9b923fcf55a":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-5baedfe28c514e9e":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-35d2a0ebe50569d1":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-167f07406d760bca":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-6773f693a5dddc89":{"ocean":"Pacific Ocean","sea":"Hecate Strait","secondarySea":null},"td-2dc231fae92981ca":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-c8afd373b329fee6":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-29c53385ae807e2d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-bceb6f56ab3ab9ce":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-36654202451e0498":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b82cd8d979582292":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-1509bbc47cdf39a8":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-54f9eaefc8923adc":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-c8b9105401eae570":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-5890914d608083bb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8a8b97ecb356bc1f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-fbba2e9621ee7f07":{"ocean":"Atlantic Ocean","sea":"Pamlico Sound","secondarySea":null},"td-ce622fc74bb91585":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-16fed8583543e49d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-04662c1c3d7ead02":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-96648617e1f2353a":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-255992ec483b63a7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7b11b844d68fd876":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-397e70c58bd8e505":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-7bed5062159bcf96":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-894615bba84f2dbd":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-604f1883c38b7b00":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null,"coastalWater":"Gulf of Honduras"},"td-411b6f837c6b28a6":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-b0e8ecaa029adba6":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-2cf0c28e7df8d2a0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-40598e1cb1d239fd":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0af5670fba03bdb9":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-4dc42015fcc32323":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-3d562eef6728ec77":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-a0cc6652a2ca37d6":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-862fa2915946589a":{"ocean":"Atlantic Ocean","sea":"Long Island Sound","secondarySea":null},"td-07e1eed182c57e81":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-a13d695127a493c3":{"ocean":"Pacific Ocean","sea":"Gulf of California","secondarySea":null},"td-746d2e98cf24b296":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-7d2263f9a7bbe94f":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-f9e7f2af83b2ff92":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null,"coastalWater":"Davis Strait"},"td-1a503152409bde37":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-abceaa6a50c67ae2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Strait of Gibraltar"},"td-9daf25ca85d7e597":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-39faec18b263bf55":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-66785644ea2f9eaa":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-81acaafba961bb83":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-1dc67a0455f2f15e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-8b88178372f343e7":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-e0833c35db9004e0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-516fe9a1846874d9":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-67eaffd7ed00a68d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-a6bcc5f6fb0843e8":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-ed1dda08aeff2b93":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-7d84d5887c49cc27":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-735696d96ec47634":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-6521d48d870c7b71":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-b64308f7fbe37146":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-54a19f545c84a88a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-58e9cac6ae9cc051":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-11cc3d9d9c14611e":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-98ba1daa27bc477e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-59c920695181ec49":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-92e08923bc3f4066":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-ea0bf29649c21848":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-44e500507ef30924":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-ca3a78aa6b62a173":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-ef7bfe75fab1282b":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-7aa5ab778f5209ac":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-50d32dc976a6d910":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-64ecebfc7c4c46f0":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-b745e2584df481ff":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-9727e85828f4f495":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-83e034482f4fd470":{"ocean":"Atlantic Ocean","sea":"Bristol Channel","secondarySea":null},"td-5b722302d35bcd89":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-aaa08b64032df625":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-0ff9678b6d0bf69d":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-b51cbf5467446cc4":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-13a3ac400370b6d9":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-9b0126b0fde3e822":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-eaf360074d7ca0e6":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-027ac17fe35f719f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-b5f64a5920cbea04":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-9881ed9919ec1818":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Moray Firth"},"td-876519681d8a5559":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7a33c21cd1e40e0a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-a8234735450fce0e":{"ocean":"Atlantic Ocean","sea":"Sea of Marmara","secondarySea":null},"td-9142dbff46e5f44b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8d26af2b786f8b69":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-94f06946e302e7a0":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-db45517402cce3ca":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-3f0613bee24a299b":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-a186f75ce316d213":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-d3ae8c3087ca1651":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-750e9acdd7e23de5":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-05bd8bc8cbd21b9f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-51e435fce69b59d5":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-4b141dcf2fc2f4df":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-c9501ab199b8a40d":{"ocean":"Atlantic Ocean","sea":"Sea of Marmara","secondarySea":null},"td-65332486724b0d3e":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-32dda345426f7a90":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-2cf9f520ded2d985":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6a64901910d7d810":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-1bfae1359f826509":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-2a6bc1190d8d40c9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-cc7f70b1597fd4f7":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-a1348038794cdf23":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-fc33b612d1652d1f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-6d1518cec2bcdc5c":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-10bcc8538bf33830":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-9a26a1f9a72c7296":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Moray Firth"},"td-970b5dc4f7f0351f":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-bd2b7e04242e4461":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-e1ab4383a3d84651":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-6459d996c3032e94":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-31af5ee4fe986bf2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-79cfa503bcf0debe":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-4f8ee572d3ed9938":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-8a0f18b0000dd41d":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-453c94dcd42b024a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5e1cc1f7abb1afce":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-3feb15250f727d3f":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-831c4facbcfd9fb8":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-4ebaa95e025868b0":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-9b5203bf7a8eb992":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-ea53b1cb304d7da0":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-c92ea8a51da53332":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-be2b46f8950b3496":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-67552b49362aa5cd":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-fe7eb1e44ddb44dc":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-f2766136ae6f7a3f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a697f90fb1994231":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-152d22b08695f2cc":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-77c5ed57fbb79d91":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-b4903541872badd6":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-1aa2014a68232283":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-495336f5c97c5a76":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c13368293893cb6c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-f1620684820abf07":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-247a1a601216c0ab":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-28f27f5f5bd59a0a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-6fcf8418b99ddf23":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-cee37055a4152e73":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-edae5872ec0afb2c":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-053699111f810804":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-5fb8d109cf51351b":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-8efe34f8381e1bf5":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-61aceccdf1b54989":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-086f19726e9300d6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-f270511280ed9b4d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-b0bf2d2b4ced7081":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-2c5045321dbc181a":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-ef1ffad84fe66502":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-a0d18c592b49c798":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-34a8c2fa42c0c538":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ea8b3ec4fd5d8f84":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-3cc8f68eb7953e6e":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-f6d3114ea56f62f2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-1830021d1a1e037a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-0223b5beb3dc1fbf":{"ocean":"Atlantic Ocean","sea":"Sea of Marmara","secondarySea":null},"td-aa167f8e1958aad8":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-1d347360c992e926":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-10d8a07596cd0924":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-10df88691d8bcdad":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-15e912dad7f6ef00":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6c0db8f8d4ee2a82":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-3ce4d1b6fbbb8edd":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-a38e824cb3d672bd":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-d872fe0dc28750af":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-c8c0481c533fcc40":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null,"coastalWater":"Denmark Strait"},"td-4763d59702f428cb":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-4acd812d723e702a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-5d54c2a57dbd8e0f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-afe7909cc6f2a1ed":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null,"coastalWater":"Øresund"},"td-91343adae5dee346":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-69279282dd551dc4":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-8de9c2330f7851c6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-615f7935457f7324":{"ocean":"Atlantic Ocean","sea":"Sea of Marmara","secondarySea":null},"td-175729e14db4ad89":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-58f478fef2998a90":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-84a65db02424d377":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-7426535e3c4d34f4":{"ocean":"Arctic Ocean","sea":"Greenland Sea","secondarySea":null},"td-e7f5eb318ad27545":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-a8f99729e40d7f61":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-850f58d8784465cb":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-8084fd72fd773f04":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Dardanelles"},"td-3793f82ccb9cbe49":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-162e9b0ef476684a":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null,"coastalWater":"Øresund"},"td-9db9bf1b85105068":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-a8e32818c00a9732":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-b0e9e69876e6ec5c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-31b82f4e79bf726c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-c541e6a501d6577f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-c96f897cefcba64a":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-1e63677f04425d05":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea","coastalWater":"Saronic Gulf"},"td-e28a18d23c88ae8a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-e69c38f451844560":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-4ae8d6077094bc22":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-ce1395234a473199":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-acdadff277ee217a":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-3a83698c46376fc4":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-a37137c0bee97dba":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-14cede2bb01583e3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f40227e24b079475":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-6f78d20163d1c4d0":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-c7fd7550a89e9a1f":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-a7a75d727366fdf7":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-1112f2a056cd9f0d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-12dc07cebfea9f44":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-41ba2e0b77d5c96e":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-92ac7561277c6eac":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d6a1ea58f63ffc4f":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-9b47b0daa17ba95f":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-ed64b4e8dbaa63ae":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-aaf2d054d5f750cb":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-7f34325161df4bb0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3a720a5f9b7ffd7d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-7e7ad343a27673bb":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-a32ec0d64cfba1e5":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-75932f97aba819ea":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-8bf6d2d452b45227":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-ae72cb907ad99dc9":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-f0ad4a6f1ead4ddf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-52794a964277bbff":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null},"td-5061b45bd7b67fc1":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-90de0eb1e0d0d5d2":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-c43d376e947f17b4":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-dcbb305ef2510b69":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-70cbd8db2f8c1f42":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-d329eecf480db607":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-ecc1149287f36d81":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-9d1d542be829f883":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-9d5322dbb037b716":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-1f3c430d5bb51ae0":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-fe3f95970ba30609":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-dddc03ce472e7076":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cecdc29c3d564b2d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-fa63873402b43a69":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-e2e79f222e83892b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-6a7c71201a29e4bc":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-d342e3340d66435a":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-411c0b1a4b9ddcda":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-bf9709b9e5641c33":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-d5870d0d2626d9de":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-b95e447160c8791c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-2b92bfeaf7513e43":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-3223d9a992d30942":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-9547bb450e7e7647":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-5b956796cb76b8d9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-ec653e8e8748dbab":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-b8396677b3dc77a0":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-ab33d6aad69a13bc":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-8483460e43ab483c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-87d739ba5ec18f49":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null,"coastalWater":"Trondheimsfjorden"},"td-4e2629cd9d515dd5":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-c96d9000f939d78b":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-612a7c7d1495e606":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-442a65534383aaee":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-6322cef35cf2a25d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-48ef0675530622c2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-05d72e1ce09b36d8":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-d5c2673b60ddc98d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-793c75ed8c47fcb9":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null},"td-d71a1a58d46db404":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f97813f5ecc2f567":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-5eb635c4a008f3d6":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-142d9fe667015dee":{"ocean":"Arctic Ocean","sea":"White Sea","secondarySea":null},"td-b8195ca7440a159a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-e539402d10f2a149":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-f9e54ef54beb4f7f":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-9b2023b3cd360e0c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-bb48cdde2adfc42b":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-2dbe0ebbb1dc7ad3":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-c34f1f81cae439ef":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-1d64f0e882d745ad":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-d208cd082e9f9bae":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-1b28b96d30a14bf2":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-745b1b9e02cba795":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-d6577d3d6b4549c9":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null},"td-9e292f8bfe29a858":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-c836a4fc7ad43d25":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-450b38d26b0d78ba":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-4af9611794c55930":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-db8c027b167d53d7":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-018dafcd6692c788":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-4d77c380585bd748":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null,"coastalWater":"Vestfjorden"},"td-e202cfcfeb9622f6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-6a02fb64ae35798b":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-783b1dc236848dc5":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-6f8735e52761806f":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-9909d162ef429feb":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-1e52c4fb92ecc5c0":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null},"td-747c5d84000d6915":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-dc9614e842995d09":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-530609fe2b197d8e":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-e1267829d64655c9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-997faa3dd54fe197":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-c8808395d8585f82":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-cc829519165f1312":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-53488d83d025ff98":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null,"drainage":"Endorheic"},"td-90bd6d40c7cadc95":{"ocean":"Atlantic Ocean","sea":"Bristol Channel","secondarySea":null},"td-4253fb87acd243f5":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-31bf7655790a70ba":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-27f3f51cb54d71a5":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-b5fae11a0f50b0fd":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-fdc3fd63d1ea7787":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-5f5432f887d08d3f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-6d2884edd5a74fb9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-073327d7f000c135":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-21e54e948366fca1":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c8a344ea6302fe5d":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-ff8a6656cf9b0921":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-ab663337892c478b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-2c7495731cf482e0":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-503cdb3c3fa47357":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-2e5be17c22de7696":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-ea019a34fb50d7bc":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-337768a466a8381b":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-635260b90ffebd36":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-f9042d71e805adff":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-79e3f2c36fd3eb0a":{"ocean":"Atlantic Ocean","sea":"Sea of Marmara","secondarySea":null},"td-59c2fe0ff5c4b8de":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-c14cfb529bfd0d27":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-7a7596abbcd0ba46":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-55dee265da5b653b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-07ae99e71cc4a854":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-8a2c2b06aae2956c":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-a9011112c1627c3e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-6126a91bdca48dc3":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-d0da7ab8bc927960":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-284764732da02e99":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-06cec1792b96d343":{"ocean":"Atlantic Ocean","sea":"Irish Sea","secondarySea":null},"td-b67733c08d1df3ae":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-39ccad4a82609dc6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-74ae3f7d47ca392b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-35af602c7270db9f":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-82a05e90b0be9057":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-32f10d8494778f8e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-37cb936751ff01b4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a89a49c928454b78":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-a375cb0deac07f1c":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-a4937de879619f39":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-63a9993faf348281":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-877d99a140f9885b":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-9e4df6f6a5c9876e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-e663b49121c0e4d2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Balearic Sea"},"td-f990b7630c47d8b5":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-ee070f37987607d3":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-49633c7f7e757df5":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-9185555cd9086e93":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-a9b666df39b6c3e1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-033091f52a0f516b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-8893b3a499dda641":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-8dd2fefe6b44aff1":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-bb1852efb7131999":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-1d319b8341503d60":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-60529803e0f91fc2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-6a6c3ac9a09943d9":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-77cd3b2df943db08":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null},"td-93ffb47fe10e59ff":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-2d7a828eae8e5d0e":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-31e880deef8cd6d4":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-a8e30f655865434a":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-0bc3594425062a48":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-15bd609777dab622":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-972918f96e59bf20":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-abadd803c047e559":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null},"td-e8e4660b42a895f8":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-f9279f32446a1f55":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-d6f730a0930f80f1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ce467891b2e88543":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-356cff67c180bac5":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-64cf5883cfbc676d":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-60b05d41fcede48e":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-b47c202dc18d5675":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-596b18faebed40c8":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-ae2726536e56b291":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-d8c4bd0f62a0c9e3":{"ocean":"Indian Ocean","sea":"Gulf of Aden","secondarySea":null},"td-61146c2a9f5d09cd":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null,"coastalWater":"Gulf of Masira"},"td-cbaef436c112fe0b":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-9262d17d67646188":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-8231d7342e5b2dc4":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-e4769ad8fe82041a":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-ab8f9a052739bcb8":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-0b38447f6dc16124":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-d50666937ecf3f34":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-323eb5f6685231d4":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f62b397fff32e78f":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-0ebb9743a7b2556a":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-b497f26d3c685681":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-d597ca64efc08705":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-0f43829d10da1c4e":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-a5f30ece226e5eae":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-aa673c02e6219bc7":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-39bb722018ba95a9":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-c7560c07272e7515":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-f1f9caab67035ef2":{"ocean":"Atlantic Ocean","sea":"Bristol Channel","secondarySea":null},"td-b5e93846a1662ffd":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-4419d39f8ca7e6df":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-d45623d4b483c627":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-80b3135a10e34ba9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b378bc1e8a06b452":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-850b1a166b2829a5":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-368a0ed940ec60d1":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-d09efb693bd70cdd":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-8658ebf1edf52509":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-7a0038970bff38dd":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-033338e36f0ed7ce":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-5dfcf9ef1fb1ecbc":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-2d2e6a5fd2a69ac2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-6132853eb8e76755":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-0c463a58e8e14e00":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b44bf4bc8a160f84":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1a0c23ca01dd1483":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-2235c58c3ea2ebc8":{"ocean":"Indian Ocean","sea":"Andaman Sea","secondarySea":null},"td-8e7bab4b239e4aae":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-8c4fc2b55314fbef":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-dea8950fe22d018a":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-238ad27a01a67d0d":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b2bdacb7d9c0c9bf":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-da4d0332558e59d6":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-d3469f4b5587de9b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-11b46362f280cddc":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-4b82ed8140465348":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7b4fb4bfe83b6c6a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-cc40513bff5813c8":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-32a1aa288c1b3a1c":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-6e375e8734dce6fa":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-8c09f14b0f425ce5":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1dfdefa446e3c77f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b1563cfffb1741bd":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-25543995e0e9f7b8":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-774e3a554f3b48da":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-9d530de80bf29306":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-cf40d862436658b5":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-582db8ffd591bace":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c97c8d5b4096649d":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-34826f82dcd5a93f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-bb5dda745b18816f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7a9dbe57ad647649":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ff6156468a80bfe9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7c511b4cd0a71919":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-cec2a48383eadf95":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-9e586141170316f3":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-cbe70973627bd04e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-028b5614233d9421":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-05105de3633b1c68":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-974c7b1c2955f4c9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a43b67d2847f1a67":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b26cb6734639c1c9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ce82f944af2df4a1":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-866964eec966eaf7":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null,"drainage":"Exorheic"},"td-8f893d46826f0c6c":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null,"coastalWater":"Torres Strait"},"td-1689991bb3d0f08e":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null,"coastalWater":"Torres Strait"},"td-ed6b30983d3e427e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1ce4ebb11eceb0a0":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-502ae197407d7228":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-c38cceb69dd895e1":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-84b09f68a138fb03":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-3f959c3cb3d908d4":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-3d1b1e3c15a5fcda":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e90fa6eea8b59cc5":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-ef6ae95bfd2406cf":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-2aada6b9122bef41":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-6a5ed83658ef85af":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-42fdf24da2dcd416":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-26bd7958709613d1":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-6528270218f86092":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-748bd6a80d24c4d5":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-f186522ec3dd4caf":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-b22fecf41a7ef64c":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-7e6ab732afb38476":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-f186449d7e0e56f2":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-8372678498ec14d4":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-e8622851679af866":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-248715109e6a2d0c":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-df9542058b80fcd4":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-56df0d3bb5b7aba5":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-a044e0ecefb35d97":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-af993397d4159bd1":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-1512f891b45bd02e":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-30f985f2b29741b1":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-f79979bf40b1743a":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-c851f7ef45a47fb2":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-e10d850954a8e611":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-f3f11fe51305fefa":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-67f44340234de3bd":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-a9a731676de53e0a":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-7dabce588a8a5778":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-242b9c2f327f1768":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-483d4bce16af8025":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9f74c96b96a7ddd3":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-4e849b2e168f7f09":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f8a27ee834901c53":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-b433ee3777a29379":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-91b2d84f6ce54827":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-8a69b2c8818e24e9":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-8cf011d5054e1762":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-4b9ed08732752ee7":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-34673def428fde30":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6bfb908066cb67de":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-63d9575d75c2935d":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-871ddf8adf1cb9ea":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-280d3b281695b901":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-7f36df0b525d458f":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-1d2db610219e1350":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-3abd65fe9527918c":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-5317cc99fd8c72ab":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-afe8ec18e959835d":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e9ca3a72b5ec4219":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-d7e8234ff61fc5a4":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b1002e030f1c121b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9811515361c8daa0":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-5380771b42717e1c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-41fc0677c1eea8a7":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-d6fc1513f2ea5555":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-309d7bc8acb01136":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-422ff7009040b895":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-ffe3b11943c7c63b":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-f34af9c10bc5b821":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e862c7d8c6dcf000":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-573151d0c88cae31":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-08b393c8f82bf700":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-3bc51062973c458d":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6816797624a9c1ae":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-56c6eafbe65d7906":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-758e23f6d73f7b38":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-f9ab0233861342ab":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-01c6547238265789":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-01f02bd2c41d411b":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-24b6bef25e6e1efd":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-b8975c4176ee2547":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-06e0d9345aa99b56":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-0fbd35d3996288f4":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-18e0454bcc12726b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-6090adf21e251896":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-3a5c3a8ff971611e":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-71af60ee9903c66c":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-76190f88d3e949f2":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-d784d016863bbd15":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-b22b5505c5685c99":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-7f75468babd82d3a":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-b4da0bfb4797d39b":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-126e5d8f24d301c6":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-047fca460b875983":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-1b0dc3328ef34067":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e7cdb83aff71d4cb":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-649789078c12e598":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-9ab0483c34fc9e16":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6c2dca1a2a19aa22":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-cb14002adfd88922":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-9ee54349d17b6257":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a12b4d40b7e5e839":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-21df227e77a4c0fd":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-5055a186ee8749e7":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-44d108dc1c371516":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-6f58e1a4fd96c428":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-2acd18da37536f85":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6fb9ed92b3d0df8c":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-f9c9d708776c6b1c":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-fbd2ce0ae1d02fd7":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-f4508c0697dd7028":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-d20bba94f5046c59":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-16783643889ff6a6":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-60a48bc98daf49e4":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-bb220a535f47a6ad":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e405aedfad252717":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-21f5358c1fd3b713":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-71d8e39da0497dd6":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-924f8ab5a1fea967":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-4a1232f79ad7066c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a0f52e0efba942d4":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c1fe9bb6cba497bc":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a857310aac01a615":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c524509162a40179":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-25bfcc9d317ff511":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b6fe36d1bfcc4098":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-8ce418005f9ff00d":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-04a766309dda23ef":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-6d091c84902de9fb":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-778670a492d4948d":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-3839acf60e2b7b8e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-cd7e08edacaf0ea2":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-dc29ec9181efc44e":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-44f4f4d30b1a16ef":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-c9ec11818c70468b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-6347532d8591559a":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-a88fed763970f87e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-8b022b5c8ec3f08c":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-2907c08e3f6efd8a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b04c2c42584f8588":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-9576b829d1113880":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-8f0f86121113f8e0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-1a93513e403b8f2d":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-05a3eac86b514bec":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-bae98f2a4703a539":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-49815b0215313982":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-da38a7dbc73679c8":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-08cb024c7b06b888":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-3adeb4d37920056f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-7955d9f1d57beb28":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-1fa31dfbf8aa8662":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-1f430f6f51c3c45e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-c53b2c9a1f4c0eaa":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-b5e1a5ab50e130f8":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-1060ffd517ecfb34":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-384f6181a64be532":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-a70a50d655f3feff":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-117361268a0facb6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-547af12d6783882b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-e7b18bdc42ef0fe2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-422f6d3c891ef645":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-efefa7bc36e1b4e1":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-923548fbb8c2e5dc":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-70b1f6bd2cf9cab5":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-26e293e14cc8bd2e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-00ac9b575e4c7555":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-d3e956d0e3288fae":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-4d89fc5548951b8a":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-6100f00ea23decf0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-4428b43ec1ebec83":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-bbf903ca8d4d5bb0":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-9bfc8dd7b3ad17d0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-10087a6b02519895":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-e928d83a4eac56d7":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-8fce614f51bafdbf":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-21bb422178daff3f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-be9355851e1699ea":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-2e93121e80b48413":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-b5fd03dd91df1cfb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-f6f7e02bd0286ce0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-77d937e271f5ba64":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-642be5d40acb5302":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-a0e17944b1a67789":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-5b01b0f2388f7c9b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-6421d62db14704aa":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-e25db08807abe5a5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-0e2226b5235f0ff9":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-7570e06951c2c9e6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-8ce6908d6d163dce":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-3b67f1c91f4f245f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-c6cfe6e4f129a346":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-9663b8b01287954f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-c661c8ab6c701648":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-a819f0bd9f65b786":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-93138ada40c49f48":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-b7e5e88266feed91":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-29987764ef067cc7":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-2da36142f2c133d7":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-db5113c444c5d98a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-1499928eda9c2b2f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-9fffb1aaa33af0cb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-52b67b60260da393":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-441830f84aaad99e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-b4601c780f54ebd5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-7680d1befbdbd7ee":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-26fa2b74af77a63e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-f13a8504f9608431":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-5ee431ec90b05233":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-20a53e57d09ed095":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-922d6d3df34d14f8":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-73c4b18c57aa86f6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-45e4bf365f179ab2":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-185bb65a381fb158":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-6299ce8890b35b06":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-b69b3f30cae566de":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-44c5c44fe52141ff":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-d2e59de928e908da":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-92b309540b8449a0":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-74b35a6a1bc17164":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-136e130fc0a7dd4d":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-7139cefc073bbc68":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ffb4533ebc2c8395":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-170f340abd35403a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7a6c05e6cecc11de":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ac32bd27d1e19ef2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a3c20636fe764112":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-060bf6dec5b038bf":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-68d7075b5b771a6f":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-08679af57ee6fe71":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-14fb43241f851aba":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-9af33551d9f4ceb5":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-a02be461a6f7e359":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-fc55d49bb1a736b4":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-84be36c9119c4107":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-11dda45228dda0c0":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-02e939b2371bc598":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-26a64b7d8bc3b1c2":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-a01546128a8307bd":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-1e32ff9e6628147e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-aee64a2baf8f9388":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-6e270eff2709040d":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-e7493a0be5c71569":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-26d706b860779576":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-4f8a6b22383eaa31":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e98c3970a3677aab":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-c26de706132a7d22":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-6c0f069a4f417053":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-9a29ddec217cf136":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-8339e6079d705056":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-6b646eb0e4f449fb":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-5e8f50f60af66c1b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f21ab1c3f0687e13":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-3f9fcc5af5a358ed":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3bca028b62fe4164":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-09a7bd35a8370944":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-8922cf05292c2d35":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-8d66a42668dbb38f":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-c527097577600a67":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-78ffeb5f3af06a73":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-a535fa44beb099db":{"ocean":"Pacific Ocean","sea":"Timor Sea","secondarySea":null},"td-48d14f2c95d12471":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-372ac7a09839421c":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-9854633318624ced":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-a33ef009be4ad4c0":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-ca5bb4f9c12f6b2b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ab79a86c76490acf":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b1f98647d15ca16a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c23cff07970be0fb":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-6a3e718ec53673b2":{"ocean":"Pacific Ocean","sea":"Bismarck Sea","secondarySea":null},"td-456a845d1b0b1a1b":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-bab6da07506ba5fd":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-d4ac58091b024645":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-1cb06228999e7b48":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-031ad8aa976009bd":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-c5b80d30c02305df":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a92dc61e5cc684fa":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-b4bc59a17be9446d":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-4c2d424178a68232":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-38066b70aa2676d9":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-122948525bfe4459":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-5bd2c5c90071b08f":{"ocean":"Pacific Ocean","sea":"Banda Sea","secondarySea":null,"coastalWater":"Selat Dampier"},"td-e48842bf92e8abb8":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f5cec7221dcc6050":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-f7b45141548f28d9":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-e72a6054d1830d41":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-7f289f4013a29176":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-503bde4931ca4d8d":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1ad0667b79ca7ea6":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-d5c09fc7a70d68a1":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-cd42d0bae70ecf32":{"ocean":"Pacific Ocean","sea":"Natuna Sea","secondarySea":null},"td-2d12b6204bed911e":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d96d14f5564eeb35":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-75dd86c9ffe86f25":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-85cbe8b8fad9e0ec":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-8180db37a1a7d127":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e6f6b8f8c5fc1f85":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-cac05a212ff15348":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-c4f99e34d9b0f631":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-b880aaa2b8f3aee6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-6e30aec846721afa":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-d8e5011d1ac5473b":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-592557116766faf8":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-65b005f394e39942":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-591939e7a2cca742":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a82fa9ccac60f8b0":{"ocean":"Pacific Ocean","sea":"Makassar Strait","secondarySea":null},"td-391bd5f72497acd8":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-feae4b32e40fc093":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-eda418eb72ad6b9c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7d9b477f8791a865":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-c743bea47b7d56da":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ab81b2d493f645aa":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-612b4af8f1d5e642":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-1fd0871b6ffd1393":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-b7f3b237ff3231dd":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-aebac53c46bbeff1":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-a12a65a5617a455b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-06366e74a9cde6ab":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-24ced97e9b59c1bf":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-75d0d815ef439260":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-dabb204bafbd1d03":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-c33ea798d7765f0d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7257758e9f8df34d":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-6fe4c6249f09b69d":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-1269dc6b626e218d":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-9d22393cc91913a9":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-04143150ed377d53":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-28f0097547992e34":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-bda32f4e004f6668":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-dec7a16fae6acd7e":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-5c105296380d7a76":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-5cb1a0db14592d29":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-0d3038a9052d91b3":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-148541c4229e81b7":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ae689cf2e1391b24":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-99565c7de78709ee":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-72bcd81a861940a9":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-f7e4b2a0e22b6ba6":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-a47c453a5f235a1c":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-3df7010486a8341f":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-7704ff168e7d0979":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-acaaa479c4fec590":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-1376323d8f15b71a":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-104b0b03195f256f":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-89f6a9b47677e8b2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2da2e9cd3e49c214":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-44298ca977a214c5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-eb7f81dcfc5653ab":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c4e3bba2485929fe":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6e336c794fe39111":{"ocean":"Pacific Ocean","sea":"Bismarck Sea","secondarySea":null},"td-4811c2583b1499b4":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-61a95aa39d928fb6":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-916aec7aab11d0f5":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-b38e24014e079af2":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-b20002f7afe9e7a3":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-f556a14903538af6":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-80138abdccfb7569":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-8feeb37f94027cb8":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-bb80fb79bfaeaf74":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-74ea03051cc7051c":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-1ebd89ffe0a9314b":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-37f2d6c39b058dfc":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-02c5f9fdfdb0fad1":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-a647a81facbc59e0":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-c5e971ab6a8e3a2e":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-b95040e0534af05f":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-cefaa4f414e25f38":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-802c22869c38a9d7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-63eef07ff7305528":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-86609eafacd574c3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b536ec16292f0d4b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c56c367e1498538d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-952079f2185b0022":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-007c9c88e1f26c90":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-75bcb34823234829":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8c7c6eb2cd3f8c58":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-03e12025cca65954":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b76a37d3feded4fa":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-5420f34ac3dd46c5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-dd141630ffad678e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-23f025adaa082576":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0d967d2ff996861c":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-74557aa416048d7b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-fc7864d93fcc8605":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-82b97b33566c23bf":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-00288a757ada6b30":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3e940f51e24b3b8e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b90229329098bc7d":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-a30284444c6f634f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-faf36d360d268e8c":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-dccae4fee52966b5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-bbc97f7cc6cb64cd":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-d708411b00bdcd80":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c0a292c493cbbef6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-f48cbc6799a6886c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c7a7c76802da8abd":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-2a922319c9c65665":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-411a287f8b4f8518":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-b07ae2bb8f6834a5":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-95ba8d985b171536":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-215eb0f0612bce54":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-4ff2251123f51205":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-efc6cdaf0c9b8c0a":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-938f808849dc623c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8abb731294ffd29c":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-0873e2fc80430508":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-dfc5287931cfc265":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-5bcd1977a7d44fae":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-a60eb32942e79149":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-9a65eabc67cb3a47":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-73e17c29ec191f61":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-f89c4a0dae4443d4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2fd298410ae2ccab":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-3aa9a8123f81be9f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-83831bde97b76363":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ba6e12a88103ed5a":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8ad352c08b05fd96":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-79c15e96a90465c3":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-da3d351e4f65b915":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-59e5ce077d7c2dd5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7a41151a48b7ad32":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7597fc150ab74b4d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-29470ad54f7f8f32":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b789a3b76a3078f8":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-84b074cf74707efe":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-13667484278f7f05":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-058d245dadae2a6c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f88ae19e873cd7d9":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ccea65c0afb87ae4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-49225a51faae99e5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-84e9d4074c7eb317":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9c0fdd29075508b9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b65544f6f459280b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-db51e42ba4304173":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-04128a0f9c651de2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-38e5aa0e0e5fc74f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-8953ba438fcdd414":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-775c65d294fa4b51":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-de1187827a759a1a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2cbcb10236e44871":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-eabba3a426589920":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-fc1b7825d18da26e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b2d140061d35188c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-313f981ed27a35c1":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-5ac2d764e8590929":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-e2b24a63cfe33f10":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-97e0253b03927b32":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c32f938bb8ee017b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-55341b4302346428":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-c54d839fefb4e24e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-95e2fba27fb8acfd":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-505d87d03c133d43":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-1f1a6bfe9f3a8052":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-0a27b11cac3b051a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-0cbc3cd55359cca6":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-e7fe8f31a2265f18":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-940c2d044d2b12aa":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ca68e594e5634ac4":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-ee74874a459f7d23":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-8601d10c2a57b6ed":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-e26a043948f17db9":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-acd3cbdb8395262f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-04c34b9b684b0a7c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b4af7db11af55288":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-72e628b4e8ab878c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-b0b3f599b7412a77":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-821ff199cbe1f8e5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7a9b29c3ae62ec4c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9a6d202cd831c45c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-058dc22c2096fe7b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-4afb736a6582ba75":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-f57570a4e453c29e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a08066025d493489":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d4d056079c4daed6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8b3ea4cbc92521e3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-cb03dd5081f98743":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ca3e7995c79976c2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7315d465261a4a06":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-91327928ea8684ab":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7a2587177e6788ea":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-3eb4215ba3fbcd78":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-661b30ba78b21e94":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-d36db03f15574be4":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7bdaa5f6224a47d0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-9e0cf10570a2b9cc":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-bccbcc6c31fb47db":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-7692463bab5b262b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-cfa1f5a910f7e865":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-40fa093357f7eec3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4413f23de5700b2e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7f4a1e5bff2d56e5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-5cc3446424102674":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-70fa3ac118c1d487":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-4fd8fcabdabfa3d0":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-102b8e664938c9fb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0c9c01dc47c5b834":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a14e1fe73a740edb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-57d8b9027257a6e4":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-dc925e479ae0e5d0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-6650cd596a263106":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-fc2197671524d037":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-6ed4fcb5f3f929e5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b05a68d6981a1876":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2b9bf199ff3ba963":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2866fafda5398a08":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-9527fb2b3d5ccb62":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-83dcf994d4db3437":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a9c6da69664e1339":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a495926df9570280":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0f36c9b124463d44":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-663915749c181daa":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-38cec0814f571a15":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-74d1c73062dea944":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b4458c752003cc2d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-077c04d4486733c0":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4cdadb132e65b661":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-680c78b9cd757243":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-be37425e809452eb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6584492feeee6455":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-347217aa79cc4ba8":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f3de9de934e434e0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-32f0126656d62332":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6aa5c913cb5b6313":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-04c9736e6078114e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-0a3b23f67a988d7e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ca28a9bd56279883":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2ae3c2bd6e151a3d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-388f99d20cd6605a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-3244719eb2fe8a1e":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-09f15c543275866b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ed670ff792deaec6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b73ac0a051667b7c":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-1c47c92333d2d2ed":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-3915356b597b8b4d":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-fead6c5f7ff11f6c":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-ea0a6e245cb0801e":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-c8423b7201318ad3":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-021575c7974f51de":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-dbbc7a2e41480df9":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-039a7887111f61c7":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-d5a78b996fe640a3":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-c0fea7ae7cab7512":{"ocean":"Pacific Ocean","sea":"Solomon Sea","secondarySea":null},"td-f9a7f254914db90a":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-662ea265fb95f932":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3a47ac3529d2a73b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2d0c4c6975b7721f":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-fed1d684fb69c979":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-be49833dedc8e451":{"ocean":"Pacific Ocean","sea":"Bismarck Sea","secondarySea":null},"td-a6b7d5b62e87f4e4":{"ocean":"Pacific Ocean","sea":"Bay of Plenty","secondarySea":null},"td-35d7856818ff012f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-128b2a6b11a74ecc":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-9fc3eff8f2ea2c41":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ff4906687a889695":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-52e55b6157614e35":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-64fd008e81199f41":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-477f8ab743adcddf":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-626928c4f868fb62":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-47f6b4658615f104":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-0c68fbd692ef13b7":{"ocean":"Pacific Ocean","sea":"Bohol Sea","secondarySea":null},"td-2065c514ee5dd792":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d63d4c59a06c1deb":{"ocean":"Pacific Ocean","sea":"Bismarck Sea","secondarySea":null},"td-ccd82e632b84b9fb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-fe7ac0f2780e41ad":{"ocean":"Pacific Ocean","sea":"Celebes Sea","secondarySea":null},"td-87efe2e5a5a9b196":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-65921a4d4f3986c0":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-1c45adf609fb6b6e":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-b07158d459b2d6e9":{"ocean":"Pacific Ocean","sea":"Sulu Sea","secondarySea":null},"td-2a3fb91a00d659d5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-e845e2efebfcdc15":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-c556b20266086f73":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0cd32594b33f3852":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-40c64550c702cd13":{"ocean":"Pacific Ocean","sea":"Ceram Sea","secondarySea":null},"td-6e8f09d4e60dc90e":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-a7dd74669682db6c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-68a15b319dd889bc":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-7f202f796846eca6":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-f0742319ac14b0c1":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6b95d4d6ce1f8d90":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6d8341b216683ad0":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-9040d5d1726a0a20":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-5df0e3c42830f368":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-107222dc169ba440":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-cd1a8974e47bda4d":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-851c12642b9ee1e9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-6c85a8bf7b193ffd":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4b933b659cc0f1f2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-40d0407f1928259c":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Cook Strait"},"td-fa6181f3b27739a6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-20f805c21b0a64c3":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-188f27eeda06a87c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3396e1a15f34e30b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f4fbadc2a19d99eb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-9486674c9272868e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-99421269aa2fd821":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-5473e5ac26ab47df":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-0a40b992d924861a":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-548674f78c8db962":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-2081cd11c9473390":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-17c5207d65f460ea":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-d6e57301e556bd08":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-b19915ed5f1bee80":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-b3bc763bd56da146":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-0010137a9be3c8d5":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-2eacdf57068f1ec5":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-eb0804ff80f04d49":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ee8210a53b779c79":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-5e21c9c39d37690f":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-5d3d0e25bda5d422":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-4545995255acacd4":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-32fb30d16e3c3bf5":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-c1ce6251245b44bf":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-978aefc05c58c173":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ff8f149aff059a08":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-0edfbec00848d74d":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-1c501bb38b935a7a":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-913bc03ec307e1c9":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-c740693363886202":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ffce718e547130c0":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-d9873e064b365827":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-5a7d44952b043b37":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-463df412fcf8ea30":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-c77198479024dbcc":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d01a4ddc0b30e628":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-d6e837cfb811b8d9":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-2cfe056e1c96fe5f":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-011d8fdcc2c24132":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-2bb4f95ff2df9b2a":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-c009dd0512362578":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-8483771a8a17ff8f":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-a2390716241c45c4":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ca41cef963e1e363":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-71d5fe088bae2a75":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-8f3245540e45edb8":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-f59a41419218d9df":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-af4aed1f88fedcdb":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-b905812aca250445":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-395193a02646619b":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-d5085432f68cd383":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-45707de60e9a5c1c":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-ea0161f96c0314b6":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e360f11d77795411":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-c53d714ea967dcae":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ed6e7d5bc7930604":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ecf45966c69073aa":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-87dbdf19dc0f7487":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-40ef5a2fb1167d7a":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-f42118a999a218a1":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-cbf9527489fa4ed5":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-5ad861ddeefa3d7e":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-e82331f322f7ea99":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-761ba55e08627ebf":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Hangzhou Bay"},"td-d86267a186c653f9":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-83b821661bb37ca8":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-b1939685ea4cd538":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-3b7f8b624e915897":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-3535807d7257c90e":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-1637d1f8394e10a7":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-c2646cc86e62afdf":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-a40f48e3f1cb1b8e":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-806422fe9b3c046d":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-afe32899a03522cb":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-ff2b79e557b7ec77":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-56c6c311aa556ff2":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-2e847958ac295071":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-a3de28a810b915a3":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-0afc44e2c755b010":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c7bffb88d996bffd":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-c6b210470549d502":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-6c0e5540350d7a37":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-8fa977d24bbf0b15":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-2108efd81ccaa045":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-4fae4d602caf0328":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-85a9ca8c17a8c8a6":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-314468d64f4b3b6c":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-ea546f16b8ea6182":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-def1a60c5ad091ff":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-0f8666bb06f26bff":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-10f1797344cc997d":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-150002ebb8a90dd2":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-d896bcce8355e60c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-104e63f8a7e300e7":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-b25717c52c785305":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-67e4432a2042d1df":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-cc4575e69f769916":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-7329366d3934ef55":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-67406d601be5928e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-f6fa7deaffdfb367":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-d0389d295468bc89":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-861af54f72de981d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null,"coastalWater":null},"td-e14aefcc5ae84aff":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-553dab7399ca6e5d":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-012faf6250a0fbbb":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e661b9dd3a729319":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d8397dbb1c7f46ea":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-6a8c2fa21b049707":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-efec34923e586cb5":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-9aea37b9a655fcd5":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-196a9c2df34d61c8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-32332af0174f635b":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-d2cd34646cf859e3":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-02f9033b0e22afc8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ed47ce18cabda9e6":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ceebde212643e733":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-799c4b46a1e7b1e7":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-f083ddd881d17b24":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-a2480993db5f1b9a":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-76359a8e06be0b5c":{"ocean":"Indian Ocean","sea":"Andaman Sea","secondarySea":null},"td-90a9b7f3f645aaf4":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-00bb8d959236a584":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-f37b139bf42a1089":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-281addacfc076fbd":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-ad5290370a34c72e":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-fa456829731b086f":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-7cca7c917910dd88":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-6cea2614904a6020":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Strait of Singapore"},"td-853111cc01d445e3":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3ed95a9ee383eb68":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-b30a35c071dd4527":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-4746304faa9d3eb7":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-0cd73d5a8397e803":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-a6843fb9d21cbf89":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-fad16a3a73792a0e":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-981377f21f4e2219":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Palk Strait"},"td-29cfed2edef87774":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9ca2461803704007":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-34279e30ebd3f4e4":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-670f1d32ac8605c2":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-4d92a408078a3edc":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-7bb0e0fbb35a4221":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-038042ed42577354":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e300e7e3ff42387a":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-803f7f1b64db2f36":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-82d438146911bd1a":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9f7b6c93e230501c":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-a929b8cfb4e6e808":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9dc1434297e4e3ea":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-e16799123a2001a4":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-ab730c1e1a43ad2f":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-b7d822e4ff697c90":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-34c6fe9514966d7b":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-cd71a13e176c9bac":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-909dbaafeb665394":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-7ad8b84bee9c76e8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-3adfb189acf949b0":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-7fc469b27b7d5ea7":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-f67c50fa7d73bfcf":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-50723206f6651ff0":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9710c5022422b029":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ca3c8eee4df3aca4":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-44ab2929a250a093":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4f44dfdba4c2a443":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-fcea27768fcf8282":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-15e3ff0f56f37c5f":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-c5aa52e6b18161ce":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-4b09bc3519ec6d74":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-e347911bdf0675e8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-a1d148c399f95228":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-98a15afd5df31d3b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-63b0ecf342f64ef7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-7d5eb35f45c7bda9":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c4942c7482d92f0b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-27a538cfb90affc4":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c8026f0ebc5ef95c":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-f191cfe31920e712":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e4e6f36eab76c391":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-d7646409f1d0ae7c":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-ffaceed5bf4777a5":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c0c837542a763a61":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-1f64073d34fff24c":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e659405e1a3eddb4":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-fb605e3946074f5b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-cc5088d4073250cd":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-a7be13aa37598341":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-d087af4ecdbe4998":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ba10a242c442fdb2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-68fe57cae8522d27":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-8c2b44a27eb0705d":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-0278c3f62191c190":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-e0b1a622282b893e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-a0e1e3256e38719f":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-fca23cf57fcab237":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-e8198ed757ae1e32":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-7d53df77225b8d7d":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-ee19d43eb919be66":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-ccf3b16e1dadaa42":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-a1d3d567ab7ce4b1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-8c5ff19166602cb7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d7456b8605629832":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-1be3d364f9a52056":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-6ea66a7e3773c32b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-9e54eef1dd555c9b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-f67fa51a21dd2ed3":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-66e052deac169238":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-2c6b35b719faea2b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-13b16256e0f8350d":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-33760dca3005086a":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-f64b74b73b314dbf":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-11c18ff97dd295bd":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-85fc16a25fa73180":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-3216485c2544bb7d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-fc52d93be289d5bc":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-04b45d574d7d61da":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4ea201c12c2976ad":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4d9b474d4634b01e":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-534694032c19d202":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-687c24034eab8eb2":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-3d9e8d6ee01cada7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-89c3336fc115433c":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7a8b87a7dbe1dd83":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-06aa37898076e768":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-627a17ca3f7dcd7d":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-46c921d1ccce1edb":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-162ea1c8298f811a":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-7830858f30f7d55f":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-52b1e4294d4310bc":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-a7db2a4083aa85c9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2b3bf8f838b47de2":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-794ec991b643dd90":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-d3a0ac9d0ba78b95":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-8ba4e40fd11d2411":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-08e57d6b1f65b1aa":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-3fdb83abfff3df5c":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-b9c6182c329c77e7":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-f5ef5dbd99ac8a61":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ea8893922295574a":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-be9b9a3c875361cb":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-c8b37d238e4ed0b2":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-fe09f88e9affabb0":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-fc022a2febf3968f":{"ocean":"Pacific Ocean","sea":"Uchiura Bay","secondarySea":null},"td-a1ab69a91c03f2cf":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-ac03521851e4c2fb":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-05eed66cb45cd6eb":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-fbe99b2122a2778a":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-d9d84433e3bf8964":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-0c568550d58b101e":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-43818279f68aa97a":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-789574d26ae3b9ba":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-e38f0e03f0a6980f":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-c86305cf22fdaf02":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-649a074ad3152160":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-a0fc22e652cfee96":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-1d0528ff0eca4c54":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-bee077013f92e8b6":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-fb46f0a475c38e16":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-b4834b7b586b31fa":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-86ab4946966879c4":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-b942073def511e3e":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-c59f35d94e4a1881":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-ce889e7ffa958278":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-be6d02d4141c2c36":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-412893622f218122":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-179dad97f4b33d7a":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-3f7cfb793f1ba347":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-fe2c8320ceee4fa2":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-e81144e588114705":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-ca7fd6e36c1c7415":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-e5c1beacd7f631ad":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-91f7de8f1e676ef9":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-38fdeb8ff296ead5":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-bad0e9333d329647":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-1f542ab39a9dc888":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-463481be3ef51a66":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-16d04003a104a21b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-bcdd7f01e24fcb67":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-81560c4ddf654318":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-7ad4cdaa6d1c8ba1":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-b38261ac4fd5a885":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d0f51b1c917b4bc1":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-477c414fcca5e9b0":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-7d996de6cafbf8a8":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-dafef0975287dcc8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-0bc7e67c191ee348":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-aa318bd83b7b8b79":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-8bad7cbfd5299770":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3bdcee056da650f0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-46231e79522a208a":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-ac00dfe5aa22e8ca":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Qiongzhou Strait"},"td-b09988a7cdc64745":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-fa0efc3c9156ab8a":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null,"coastalWater":"Gulf of Khambhät"},"td-e150d76aec31981f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-07f5693db25b7b1f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-53d743727b51cd21":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-3b29e3a5d43d3a33":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-24a3c27f33d3ae92":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-1c0f172de8c7b062":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9742d75609ad3155":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-2a3a58f212b49bb1":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-c2b9e8cd47b366f7":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-0c1bdc42802d772f":{"ocean":"Pacific Ocean","sea":"Uchiura Bay","secondarySea":null},"td-cc019329751af678":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-891d9e61198ec1e8":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-fba6a9aeb3c714ba":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-f72cfbf2e6a7caf1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-8c0d86569f09fae5":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-e1edeaed1bf42a0e":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-3e0ef714bf378b47":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-d4ff9f030c7b3311":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-5bc47d51d24f52cf":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-fc814bb8c2b7bcbc":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-92ff6444c123b9e5":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-4ca467d05d13b55d":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-9745109ed2a928f4":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-e111c3754a62e19a":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-711e40b3e7b1d16e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-52fe6a4f1880f5d4":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Palk Strait"},"td-e4e8641c678668b7":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-48017653b2684adf":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-0d8ea90cf5203eec":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-d4185bc0080584b6":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-217491a779eaacb2":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-6c5327aa3cd47d75":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-798c445b02b935db":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-e7b67dd21491fa42":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-cbad385b17922c11":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-258377b80c2f9f09":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-007b894b88937960":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-2f74d6c3aff7493f":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-f8f8c82878d31e9b":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-a80bfab8dabe5065":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-8f348be81d1a616e":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-a3d1b66407695232":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-51eaf434837ccd97":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-7e979ba69cf872aa":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c5fdf09f2d8543ae":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-40fd59b5d795eede":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-7699fc923f97e5d6":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-0ccd84224ae0db6d":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ca2a49f1c9b0a5bc":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-36a9310888c5eca8":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-873939e88eb8814d":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-5b48ff5a5edf7292":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5d7f956d97217be6":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-4836e6fdb7c7fc68":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-cdc3794aed6900d2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-2d0cd7fae35ccf88":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-8551675d531b54c6":{"ocean":"Pacific Ocean","sea":"Uchiura Bay","secondarySea":null},"td-99c7ee19e2e990bb":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-3aa0b801af748a23":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-860ba558635bd3c7":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-ebbda6898a4de1d4":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-e06e203bdd1ec648":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-d737f2bb211401f8":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-771fc7e822847e4d":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-6aa657d9bf6a6547":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-10b7c798ae7be0cb":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-2bcef36ad2d6a7c4":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-836b4c95df72c6a3":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-778a643eeacad862":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-7c5b14bdeb388143":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-89fae98b7222c4bb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d568273e3c262fd2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-7bce7814a66c1d1c":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-c2c2f2add9a0e3c4":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-2ca6a660ae54d415":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-3c48513779d29761":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-e1afdb886f23a547":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-83fa3ccde597ec07":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-023ad6f94c3e4b10":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-04d9942cfa3e7562":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-1b163c12d92e1377":{"ocean":"None (endorheic basin)","sea":"Aral Sea","secondarySea":null},"td-3d59109e69ac1911":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-2aa9a11b838922b3":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-00cacfde5e96236a":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-e76616b393502037":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-9661e7c4f7b32971":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-1b40bd2a2ce98ca4":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-de7dee772616d9a5":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-2fc8d5275fbfda64":{"ocean":"Pacific Ocean","sea":"Uchiura Bay","secondarySea":null},"td-c9839f1d71902151":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-6a86c0784dd9d27e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ad8851af2337d3db":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-5c40f70b3f7c9d20":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-a5428e3b5e0c5407":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-90b619efe4b45242":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ace54b1713257a17":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-653e432ab483a9b2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-81212e9c490bef4c":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-c3b0d4c44dd8efa8":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-92210c07f76a4834":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-dac96afd31fc54e9":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-35c71bc17df35a69":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-5c507017b542a6d2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-5429cd3c3373091c":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-9d7055a9751690b2":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-e3e4cea609a46afb":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-21143296e8b717a7":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-6dc5936d720736af":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-5ad2a1bc909c87b7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-433ec5da7c489fd8":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Taiwan Strait"},"td-10b48136090f42fb":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null,"coastalWater":"Uda Bay"},"td-9a36189d73c4955e":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ebbda8118feb2bb6":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-4258cab9c7c7d9c1":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-3230e5dc3b6f3c09":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-93085e4cce801965":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-b5b35543a807f20b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-597a5e200b1740a6":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d7792eea182536bc":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-c778256c3986e76a":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-5c21609f72d5af11":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null,"coastalWater":"Uda Bay"},"td-492b890f649c57c9":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-0017cf83c5279c32":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-4456005847b15a35":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-813a1882ddb2bf20":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-c94d05ef13f51e60":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-2dfb4247f67b4118":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d7cc353c5930c71b":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-2d634222c59ff875":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-bbf4a7ae5cf03177":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-0467d4af20c2ffd7":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-2aaabeab0e817ead":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-f7b374bf123df2ea":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-1377f563aca3d32f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b54064b7218778fe":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f933d8fe8e6d3c59":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-30bc1e10e9128f32":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-d720ca8e242b58c6":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-252e3d9bc17704e6":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-896ed92da7bf951d":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-7667868052a7a3c9":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-be8b9df319e4b455":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-3208670a441ab7ba":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-ab6a8e007d23058a":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a96d30be9b101010":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-6b5d174cafda5401":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-bfc04ec45e55ed01":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-338c67d7b8f0e4bf":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-92eadc81736a0cd9":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-6e5d2377f85bd3b6":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-fef1114f2d1a5bf5":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c7e9676985ecb179":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-7a8a82f065db7a0b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-bf3cf6c9fbb2ad8b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4369b336d7d9bbca":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-3d57f13ed3904e10":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-cf0c365f5bd74757":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Hangzhou Bay"},"td-eb14d82ec4e6f724":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-2f38af3de53b1945":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-f9774f3db344486e":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Bristol Bay"},"td-657014bd95ddda23":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-088f0e331cc42f70":{"ocean":"Arctic Ocean","sea":"Lincoln Sea","secondarySea":null},"td-9c7a3449ba24d48e":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null,"coastalWater":"Amundsen Gulf"},"td-4e33993dd398bd3c":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null},"td-ae444856b29b928b":{"ocean":"Atlantic Ocean","sea":"Foxe Basin","secondarySea":null},"td-eb77ec26e5fc9464":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Bristol Bay"},"td-6f77d1db546cdd33":{"ocean":"Arctic Ocean","sea":"Chukchi Sea","secondarySea":null},"td-731140284eac4aca":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Bristol Bay"},"td-2a6d9832d30c9c85":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3f14881339884348":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-e574e9041f36a777":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-e09f09c3425184c9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-df1918f971605b3f":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-1822c1011a4b822a":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-dee40326fcfa7d01":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-40a84758f88a92cf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-863634f9c3436e88":{"ocean":"Atlantic Ocean","sea":"St. Helena Bay","secondarySea":null},"td-209b552bda702ca8":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-f3d85052128ed94c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c1f3904ceb57d559":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-9bcd21944d861455":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-5adee3f41aae4095":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-b8cc3fec3faf7ac9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Gulf of Gabès"},"td-1dee49903e510860":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-01095e4ab91f5d9d":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-46356516f4d838e6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3b9a38eb59d796de":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f2df119e8697e79b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-c8a4f54f4060cac9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Gulf of Sidra"},"td-1bae8e689172194f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-34405d46cb25925b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-192a235885f7a1d3":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-4d2c7bdf05c91721":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-58515f7da1de56b6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-d7a25dcc3ce6d5ea":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-aa4b524458bb36bf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b0ec5d042f96dc96":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6827f1741c1e5db1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-5078657985d57c1b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-15218e111b78d27f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-8120e932a8e5bef7":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-fad3032d33c17e73":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-813da1798544f6ad":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5960bb5afe064cdf":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-7364ce0c29bd6e8b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-e9b9808565944d55":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0228cbccc5c1c27b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-a4543610765912dc":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-5157318eecebe9f0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a77adac4a005781d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f0c4a0294ef34358":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-d861ae5b500ca91e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-bcf036dffa050a0a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ccb5bf0833bca3b1":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-019bf8d6b2282309":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-e4331de5ccc56153":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-abc08cbe09ae3572":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-64bb7014a82082b2":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-1122b93831a8f52f":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-a070bcda3aaa1dfa":{"ocean":"Indian Ocean","sea":null,"secondarySea":null,"drainage":"Exorheic"},"td-ca91bbb270b6db38":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9aa55b13a75c35b8":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-e61153d35bbf4a80":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-275b106ec0966102":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-1815962488d88eb4":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null,"drainage":"Endorheic"},"td-2cb73d9060b481bb":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-98e06e17c0feb6ef":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f6db4e66f0936bb9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ae53b7c254b2aa74":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-57245aaea3afe34c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d750fcc71b6694a7":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-bdc56f7b7a27811c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-fa54930a5c37b12a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-32169ef931a1a5d7":{"ocean":"Atlantic Ocean","sea":"St. Helena Bay","secondarySea":null},"td-db9dc23547aee324":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-4046ea351a47e279":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-733c53b4d7d396cf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-611025cdde0afeea":{"ocean":"Indian Ocean","sea":null,"secondarySea":null,"drainage":"Exorheic"},"td-6454a92dafef2757":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-90c8f6a463ce237b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-5684206e60541069":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-7084c26a5464d51f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d30af076b0dc85cc":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-c7f79eba2a89f6c8":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-9e52063d6332dd4b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6f00156cec078cc0":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-7e75d2be0fdf57c0":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-3f9d577dd1ec176e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-23fb5f18d761e57b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ea21fcaa9c160212":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b2957fcf2ffbf9b8":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-1263f8820673262a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6d997f372602523c":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-e2302c9b5b32fee9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ac95e223bc6466fa":{"ocean":"Atlantic Ocean","sea":"St. Helena Bay","secondarySea":null},"td-76ba276527159e50":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-a10ca50ab2f6eaf1":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-68fe958c8cfdc1fc":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-f85b580b81c1ad92":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0886c6327c6ac83c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-10f190491a7f88be":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-86e6a9e2bb40ed5c":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-8c3492aee1e46a1c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0936975dfada3f06":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-54d030d8765ff88a":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-30f9844a42d13599":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c791e12c31e3f373":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-da49d2ad7da21ca5":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-8774846a74b3e7d3":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-70e53b64cd6c4b14":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-bb0dca3f3c22b142":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3af9235f72896437":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-7be4282266244409":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-52d4a5710b623658":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-89003fc72620a0af":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-650c95cd3ca7d4d6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-58aa05763624a5dc":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-39803b60a86caf8d":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-26ef51b096890460":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null},"td-4a6ac8854292d75f":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9d0e09f160e88f84":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5a987c12f8ab17b0":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-aa0f5253cf5f5762":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-d6bca102359dff01":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-4a943ab41b221358":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f402903a6e0f1ddf":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null,"coastalWater":"Baia de Maputo"},"td-d6e1e35d183a4b23":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-77b70fa65dd1396c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-41c5d9a28f95f5a1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4b12831871086e62":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-308d7f6c9bc11788":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-0eb693b3d0053524":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-e0d63525fc5f4605":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b4d7c41baea70ea2":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-39fe262209437c7e":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-3663591aae8c5baf":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8a643d3092a9ffa6":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9e4a06a796f7a38c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9e4f30ae25797b51":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-f54099ad7da00c95":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-068cda3b7b1825f8":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-bedf883c1db38e58":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-fc8fed68b7c4d5d8":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-2a3eaee204b5d9dc":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-d06c76d0ea863a5c":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-5c86cfab79b62e50":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a858b4126c1bdcb0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f9aa7a29c2987f76":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-6cc8519b91584e8b":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-056ed907bf70293e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-28478dc6a693227c":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-294a8eb8778c1014":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9cd27074ee268745":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-21293b941d8dbdfa":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-a203923602d9b815":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cc14c57476902e4e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-55a6047a8aba480a":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-969848dbb912f7aa":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f33f8a6e4f80165e":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-4b2065115c4272df":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-288e9ce013881af0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c9f491c62a462500":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-cb0dd25fe7141355":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-2683f2c2954f13fc":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e1af3a40c36c352c":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-62f30fcd050afdcb":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-381689a4318414a4":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-8102cdb778465cdc":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-459adbf58f5c8ff8":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-1b4cc02579dec181":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-5509ad8218d32120":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4bff30aeb9088e2c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ebc7469daaac38dd":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-95ee681724ed87aa":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3ff3f72065687122":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-6d302628a9978844":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-c01fbc583ca0f0a3":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-bed9a6086202aeb5":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e2f6becd8303f5a0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-08940b32ea85575c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3e2e668051d89102":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-20a77a65c1477b06":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b60fc76a782af7b7":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-05190c4eeb505f98":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-a1474acce8836713":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-6fdaeb356668b5c0":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-59a8d91861de10f2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-b796cec4a62f7a3a":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f08cb3820930065d":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-d91aedb5e47ae263":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-c4b64fbcbd10427f":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9cdf98df3e748a56":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-825bf131abbb084b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-740a35ea13faf6f4":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e975410041ad3c33":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-57a543a979e23a67":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-57cab7185984f2bb":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-9cf7e567805d8566":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-fb1df1a24e3f6a12":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-0c57dc312b493506":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-4886675ccf0b5e04":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-af7aaaa38d0f1347":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-ccea0dc013d38fc0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-43e90dd0351f7b7b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-880f886245d6f8dd":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-4032e7fe20c72a96":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c0bfb3ce5852f139":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-874a61f53ec57420":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-a0af3b0122681199":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-3bdf8f84d6055c05":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-5fa74eab1bc6347e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a2d3ac6af18bbe9c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e366678caae1229f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-0dcebd5ecb44fb25":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-02765cb1b735388b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-e7202ce86d9303a4":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-1e9db79b9d7bf48d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null,"drainage":"Exorheic"},"td-94a5a86f1f5cd1cd":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-ed773a8632a9cb24":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ff8c30057e748e1e":{"ocean":"None (endorheic basin)","sea":"Lake Chad","secondarySea":null},"td-d3b8655131ca98af":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cc36f808d859bd6b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ecf2974e5a30f5a6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Gulf of Gabès"},"td-50a1901156206fb6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Gulf of Gabès"},"td-b9cb09081b85cd83":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-3b4d584a8c2936a6":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-8d2077743cdc84a7":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-52b70b80d01500f1":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-a7e4a647e8734aae":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-f835ae66dff4184e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-0781df2809dfe64a":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-4c4c006a1c9f4752":{"ocean":"Atlantic Ocean","sea":"St. Helena Bay","secondarySea":null},"td-8a5afe89bbd4ed1e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-1b671fb831787865":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-f59fbf0638888774":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-710bb03f6e214bce":{"ocean":"Atlantic Ocean","sea":"Bahía Grande","secondarySea":null},"td-4174a44bb245f083":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-949912309912368b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ead6916625625b14":{"ocean":"Atlantic Ocean","sea":"Bahía Grande","secondarySea":null},"td-b6d2f9c35960a85a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-34679152a0b3ab34":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3066886b76e368b1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a173acf8c5191aa1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3a72c6cc389cc0dd":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-03b5571a3c4a8c2c":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-3d587865addf3fe1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-26e4d9090e3df015":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-a3e386117cc198a1":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-076953fc3420e580":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-d2db3c9c1b5f7044":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-33272132bb61c35c":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-975f9cc434944a24":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f4f00a672502b17d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-dc471625107c5ff4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-abd4c05ddf05f0ae":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-2ed5ffc78f003e7f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-057203dc2ea72210":{"ocean":"Atlantic Ocean","sea":"Bahía Grande","secondarySea":null},"td-3a99c35293cf1e70":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-faf08cc13163f5ee":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-fe2403f25e8f398e":{"ocean":"Atlantic Ocean","sea":"Río de la Plata","secondarySea":null},"td-1d73d501a413a7a3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4e9bed7bf0a6a2b2":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-7571b6b02f670a0f":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null},"td-fbe2b640472f7748":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Gulf of Anadyr'"},"td-987cce0b7c864eaf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a1dc5da8fa16908e":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-ee9ac76873cf53f8":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null,"coastalWater":"Guba Gusinaya"},"td-3c0a3ce9acfc1191":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-6a20f4d051ee804e":{"ocean":"Pacific Ocean","sea":"Gulf of Kamchatka","secondarySea":null},"td-140037a44f65267c":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null,"coastalWater":"Khatanga Gulf"},"td-3dfd6c4a610121bd":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-92c138b84412fa98":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null},"td-18dbea3486120306":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null,"coastalWater":"Gulf of Ob"},"td-3dd93c516a24c3ad":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null,"coastalWater":"Gulf of Ob"},"td-1518635c3244319a":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null,"coastalWater":"Gulf of Olen‘k"},"td-ef924bcfc260d5cb":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null},"td-861742555f96e43d":{"ocean":"Arctic Ocean","sea":"East Siberian Sea","secondarySea":null},"td-e38573160a8daafc":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null,"coastalWater":"Gulf of Ob"},"td-52653327778f39a2":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null,"coastalWater":"Shelikhova Gulf"},"td-e0dc39a43cc030aa":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-75b6e89e1d5fe85d":{"ocean":"Arctic Ocean","sea":"Laptev Sea","secondarySea":null,"coastalWater":"Gulf of Yana"},"td-b7711af0023c3d6b":{"ocean":"Arctic Ocean","sea":"Kara Sea","secondarySea":null,"coastalWater":"Yenisey Gulf"},"td-4ac3f30ecc234ec5":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-ece3b05447b8e4ac":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-66a1385f35c6f636":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-70d36d6c24bc09ce":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-6b0a294535855c04":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-f17c2a657dfd7690":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-92e0daadad448313":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-c76710326fc9cd64":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-a3a92522b648f8e3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-3c71256a23fcc807":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-254b170bd46e32c3":{"ocean":"Atlantic Ocean","sea":"Labrador Sea","secondarySea":null,"coastalWater":"Hamilton Inlet"},"td-444dd3a08ae9d9a2":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-3755eec3200c74db":{"ocean":"Pacific Ocean","sea":"Golfo de California","secondarySea":null},"td-0cbcd78e4c71b14c":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-17455029fb9994a3":{"ocean":"Atlantic Ocean","sea":"Hudson Strait","secondarySea":null},"td-13d11d8e647cd205":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-a4221c6c12c69f83":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-ccdc7d45ea6112d0":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-160cd05b00add08a":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-6afe032ce8b94aee":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-67b0e6a35a26c920":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9d303b8a8a932b29":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-7e44c35174ab441a":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-8584ecbb1ea76935":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Mississippi_River"},"td-b587b63df4da070f":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-98eca35b42cbc231":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-818d0e5ffae3c30d":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-fa5278e9649e1dbf":{"ocean":"Atlantic Ocean","sea":"Pamlico Sound","secondarySea":null},"td-7df41c7375557632":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-ac7727ac09d676fa":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9faf7e5a6d8c908b":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-a66acfb43c1ee860":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-bef91dfb35fb8c49":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-ab6b7a46ef06eda6":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-ba19e9c3d5f49882":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-30655f8381e165a7":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-148dc91315a41740":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-699b04ddcfc7b091":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-1a66a8956d55f799":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f11563405eba402a":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-449f9c51991247e5":{"ocean":"Pacific Ocean","sea":"Golfo de Panamá","secondarySea":null},"td-7eca3153bc090301":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-20d6191328cb14fe":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4f24eef7b2a8c619":{"ocean":"Atlantic Ocean","sea":"Gulf of Saint Lawrence","secondarySea":null},"td-04deca22fc155b32":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-f8811943d33b4826":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-13d2dd791474bc7c":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-8f3e664806eaf298":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3f24994aea43b326":{"ocean":"Pacific Ocean","sea":"Golfo de Tehuantepec","secondarySea":null},"td-ac9085d7bd0fc3c4":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null,"coastalWater":"Bahía de Campeche"},"td-7a3a96da6228654e":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-780dd09ad3d0355f":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null,"coastalWater":"Denmark Strait"},"td-a80dfdafbe6b8ba2":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null,"coastalWater":"Denmark Strait"},"td-920f640ac850127e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-e334b41ca0fd9d3e":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-f4e306ad1825ba63":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null},"td-4d2028e58dc82761":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-db61df10d167c6e7":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ligurian Sea"},"td-7321d46098d269fe":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-92f82bde0fae1507":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-71d3e5f3bf8dfde0":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-ebaa2b597724524b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-61a71505d4679a96":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-148007dc34647d07":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-860174276b187dce":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-9688977fa7cb7cfa":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-9ab1d719fe84ed76":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-b9cf2aeba438c3e2":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-38fe0892bdbe52c5":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-65bba1ba43327025":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Danube"},"td-03394d374b5637c0":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-ec82b9dbd51b79e0":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":"Sea of Azov"},"td-d4d98ef8a86995ed":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-af3a014ba3cab367":{"ocean":"Arctic Ocean","sea":"White Sea","secondarySea":null},"td-0d5adfc65d513ba9":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Elbe"},"td-15ca919efa9c1ea6":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-70a25f147dca7027":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-bc9ccbb685ed9354":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-f40a6f52c8444544":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-1502ecb4b8e185ac":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-fa7ba98cf8f6b933":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Skagerrak"},"td-7aedb331d171509d":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-ec0e4a6aee23b503":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-8a39991cfdc33fed":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-974c60bb000c1fcf":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-2d65ce439b3d1017":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d5f9be57e7d4b0f4":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-dfb16ec885b06499":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-17669f3ac535b00a":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-b8e9c73bb2920e91":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-44f681b865a10526":{"ocean":"Arctic Ocean","sea":"White Sea","secondarySea":null},"td-bc79196c0cad4966":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-2f1d6e76ecfbc3a0":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-1a11204d9248c0db":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-51f8e7e6a8b24e9d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-ea51e79429507b7d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-caa5d80cd42bfabd":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-233b3874f3ad4e25":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-50b6ceeaf4287e54":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-a1cf269663c0aa65":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-9ac93d211773169a":{"ocean":"Arctic Ocean","sea":"White Sea","secondarySea":null},"td-90bcd1584b831ed2":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-9febcedb3c57ec93":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-f7035c0c1173edf0":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-9f2e1b470ef1b5ce":{"ocean":"Atlantic Ocean","sea":"Inner Seas","secondarySea":null},"td-c7c5c286676a36d1":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-1a86e6602da9cfdb":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-e151d2d5cc182380":{"ocean":"Atlantic Ocean","sea":"Bay of Biscay","secondarySea":null},"td-9a6f6268100dff36":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-3491ae7033d28d5b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-92956c0550509884":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-ff72fc2b5573c5ec":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ac7363feb22396ec":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null},"td-e96e41aaef4cac90":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-222be96d05403b25":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-60cf5a891de68d2e":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-eb4cc30a956686c2":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null,"coastalWater":"Curonian Lagoon"},"td-e7e2d46a196a9c8f":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-44b1d1dc0ae64be4":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null,"coastalWater":"Szczecin Lagoon"},"td-64292104172a42ee":{"ocean":"Arctic Ocean","sea":"White Sea","secondarySea":null},"td-285e22c6ea088b9b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-790616c1231f2497":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-a5dfb83ac3147191":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-7c86033c93c73056":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null},"td-1e27651ac4ea5fe5":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-1ae8ed837892b76f":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null},"td-f5bd2219d66921b9":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea"},"td-6652dad03ff5ed4b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Adriatic Sea","urlwiki":"https://en.wikipedia.org/wiki/Po_(river)"},"td-313c1c50dd1bcd9a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f00d08f202c9c020":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-c68b8612c5200a98":{"ocean":"Atlantic Ocean","sea":"Norwegian Sea","secondarySea":null},"td-d21a06552bb13cd9":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Rhine"},"td-a83dc15124027b8e":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-5c1010f6aa719435":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-611510bced7e72a4":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-08c5cf60d2a04a02":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-a1a08f1670c93723":{"ocean":"Atlantic Ocean","sea":"English Channel","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Seine"},"td-b6bbef45cafbf020":{"ocean":"Indian Ocean","sea":"Persian Gulf","secondarySea":null},"td-89cd674c82c573f4":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-5e2101f75e065268":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-6199dd3c83c3e840":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"},"td-69dbc9a8501e90d8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4d54297e87d26a79":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null},"td-65fe93de3f132e31":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-05ff26ae2de10914":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Golfe du Lion"},"td-8be856f773cf1700":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Bothnia"},"td-abaa3e0e27cdacab":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-8c46602d9fe59f1c":{"ocean":"Atlantic Ocean","sea":"Greenland Sea","secondarySea":null},"td-df77aa5f36ef169f":{"ocean":"Atlantic Ocean","sea":"North Sea","secondarySea":null,"coastalWater":"Kattegat"},"td-5fe9fedc30be238c":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Volga"},"td-9aef8b5390ea05a2":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Tyrrhenian Sea"},"td-1dd1c1acef172bdb":{"ocean":"Arctic Ocean","sea":"Barents Sea","secondarySea":null},"td-a6f4a452ad37e652":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-3a71f2eb7259b532":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-259f4d84ab91ed28":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-9a9ede4175936a41":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d577b2e75461f5c5":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-85576ea3dfcf21d3":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-970e9dd024fab9d2":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-70a3e38089a0a95f":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null,"coastalWater":"Torres Strait"},"td-b4cd9fa632e59f84":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-6ae84c92db52f31f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-0ab1cf18b7775bad":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-e2d4c008a500d372":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-334df9f56eac8090":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-713a17a20baa61a3":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ba615a26e1b155b4":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-9a810ae2b72c7fc2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-2a7b56175631c398":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-1a3cede82f3d3fd8":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f6bd54677d87e65e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-69bc565f2df718fe":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-f4c7dbe6a32c16a6":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-4cc5bfa139ba8d71":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-81fad65f03d543c9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-33071dd784d3993c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-76a6b44066cf62a3":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d3418af44180b0db":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-0610e9b0d0367b9f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c6d98512797fb302":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-b26780cbadf2e7fb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-337462e8684b2689":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null},"td-0a9845e8a9dc5b0c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-71f2149b5982e467":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-562615f09d86541e":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-26fc86c68f9620db":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-0a96a816313fe8af":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-148d70cc87126039":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-0e99ab63850470ac":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-750ebd98c6125bb8":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-0b2373355341f762":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d548576d4a001a29":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-791b2c8c4d507c2b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ea5aacbb96ee7cbd":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-8c78fe5b9936488c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-743d781adc55be21":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-04de4a87737e77de":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-c57987fbdbb80690":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-45093edeca0204bc":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a436466b481525f9":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-d1c86c21c792d742":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-280622325f2b9325":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-16c222a8c6383cd1":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-657590d2ce729762":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2f253641301bbbe4":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-ab00128d0c1f400e":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-23ca69e0211aa11f":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-953b20a1b6396584":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-efbb47aca7543b54":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-3bb81808de779aeb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-00ffd65d0db71329":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-99ddfe4b48f394ad":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-bfb32d02258fad55":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2c35ef650439db2b":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-78188486c7b021e0":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-4cc1d6e9f8574bb5":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ed0f934e959cf5a2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-ce81ce3aa0d5bf93":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-bca97160f4e1211f":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-ad513b398559cdb3":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-acdf033d2b42afe0":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-04afe1e8d0e1f4fc":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-8377fa0743092ca2":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-e7f6210604cc29de":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-31d44583de9e9ad7":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9603fd98211321c0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7d878a8b4ae12c03":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-06497409b71367bb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-a0e2e97a343708c9":{"ocean":"Pacific Ocean","sea":"Timor Sea","secondarySea":null},"td-27934066c501f1b5":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-2ea6c410c2b82e4a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-4ebde9d447f034ca":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-79d2a8fd08ad2b11":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-0a12fe0a2206fddd":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-31bbe05d43158cd2":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-e04979335c74ad0f":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-2bea671139c72dae":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-88f7d9080f5b37ab":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-dea700646492a3ca":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-5cf56e2c0dcc5429":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-055a8cf3f6f640eb":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-610564f6196bb98c":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-680ce38047bf1f29":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-eaac0f63f94a9432":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-5b924afd78725d96":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-8f43ab9f77668ec4":{"ocean":"Pacific Ocean","sea":"Celebes Sea","secondarySea":null},"td-568891f6ac2cd7f9":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-183f00f483d3844e":{"ocean":"Indian Ocean","sea":"Timor Sea","secondarySea":null,"coastalWater":"Joseph Bonaparte Gulf"},"td-3f4b37a27d36bd0b":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-1e05a86feefed109":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-a89d24becd08de13":{"ocean":"Indian Ocean","sea":"Shark Bay","secondarySea":null},"td-fd954f9e14dd26e7":{"ocean":"Pacific Ocean","sea":"Gulf of Carpentaria","secondarySea":null},"td-f647369f1611743a":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-d04b31701fb0d212":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-62eed6acf0ba7bf7":{"ocean":"Pacific Ocean","sea":"Arafura Sea","secondarySea":null},"td-e7a05c63aea4c261":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c3f634cb54bb8167":{"ocean":"Pacific Ocean","sea":"Timor Sea","secondarySea":null},"td-c073d81eedc07dba":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-8d39e73f4184c510":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null,"coastalWater":"Gulf of Papua"},"td-31bfe758544a5e92":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-2e9f27c08996a3fe":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7ef3328a6a20c2f8":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-a6db480094950db2":{"ocean":"Pacific Ocean","sea":"Java Sea","secondarySea":null},"td-d4f3f587d2863422":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-68381de76fccfac1":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-8d944e2bc0c88915":{"ocean":"Indian Ocean","sea":"Geographe Bay","secondarySea":null},"td-c7a11e9a55de2b14":{"ocean":"Pacific Ocean","sea":"Timor Sea","secondarySea":null},"td-693df8ab8c7e0118":{"ocean":"Indian Ocean","sea":"Shark Bay","secondarySea":null},"td-0a8b98108371e498":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-2cac1b3799fc82ee":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-629ae6ef0d8aacce":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-ce197f9b448b47db":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-405a6c1f6a35af91":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-ffe97b5af2925c97":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e5638e9b34fc414a":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-bd01db975efb826b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-38b17d3298ffafc3":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-8366ff2f701172f7":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Strait of Singapore"},"td-4619fbf60df9a4d4":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-36317e77dfeed220":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-dc9abaf09f06e978":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3711c35bc5ca39f8":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-12eb235d42f16aba":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null,"coastalWater":"Gulf of Mannar"},"td-3c4f962c4bcd9d8f":{"ocean":"None (endorheic basin)","sea":"Aral Sea","secondarySea":null},"td-6908373237587692":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-b1f870b22a16b379":{"ocean":"None (endorheic basin)","sea":"Lake Balkhash","secondarySea":null},"td-6e270dfc0c9473fa":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-4ebfaa7eb1936075":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-fcde0360c1c12a29":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-065412e768292288":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-5966fc69bac387ca":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-aa043d5df8d1d1b5":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-803fc6a868dac753":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-0b18ca4bbff7641a":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-fad7ed1294ead0dd":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Ganges"},"td-f59d928d2a6bf925":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-e98bdec696c824b1":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":"Bohai Sea"},"td-e5be41dca55bb3c6":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-cfdfc9015d7c7450":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-6fb15c4ae6cce6ec":{"ocean":"Indian Ocean","sea":"Arabian Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Indus_River"},"td-dd000a23892a8ee1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-3bf21f026a0146fa":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-ff3248d453357999":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-d1c92f7ac416d311":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-b594f80be7583759":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-89fe8468a0d2fb9d":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-1d053b0775fb9cb1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"East Korea Bay"},"td-4b989475dea2dc6c":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-762cb8e4da623514":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-633a46e76a1d52e0":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-86a673eba3a6db97":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-5e8255b9e4c92f24":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-52d277bee28b3ddb":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-c71aebc1d00cbcd7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-be7fb34f246f6122":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-73d595f31b4fa586":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-474c856b49134b65":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-bbe44961487740e8":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4058452213654e21":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-38e8bce07b403ff2":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-edaca1b3be0e9bb3":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e18aa373836908a0":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-739f9bec0b6eba9f":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-2650342e7154ba7f":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-e4f543255a0262c0":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-ce2e8217b814b328":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-34ddaa06a20040b6":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-bab1aa0cee3fb516":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Mekong"},"td-45b181158f464f18":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-cb009fc1ae4c378d":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-d6d29d16b363ad86":{"ocean":"Indian Ocean","sea":"Andaman Sea","secondarySea":null},"td-41fce47953bbc48b":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-e41479db6686dded":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-7b64c61e497e2a62":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-8f46fd81b562f2cb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-6158f59a4ee58cdb":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null,"coastalWater":"Hangzhou Bay"},"td-8cb192710ace8f39":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-0739a293556b8a98":{"ocean":"Indian Ocean","sea":"Andaman Sea","secondarySea":null},"td-4c4161d8238d673d":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-0bb28eb7a5e9a1bc":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-e4ffbecefe00cfc9":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-b53ef07c2544f431":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Gulf of Tonkin"},"td-83c1735867853859":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-d6222be441a5fc07":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-f534c9f505afb18f":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-ec7a4de480164a42":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-c2c8b72e302ec730":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0f8dd11d44d73479":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-03198a13ba54593c":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-fbcf471c9812cbe5":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-85ad99c25e01c623":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-22b36f7c20be35e8":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-993644dbf0e53df4":{"ocean":"Pacific Ocean","sea":"Inner Sea","secondarySea":null},"td-9eac806b76bab018":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null},"td-3dc065c813dbbc3f":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-44517753ef7cb136":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null,"coastalWater":"The North Western Passages"},"td-76900f1bfd16c8d4":{"ocean":"Arctic Ocean","sea":"Northwestern Passages","secondarySea":null},"td-dd4283ab73f3a08d":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null},"td-d35b0efe21288fd5":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-5815879bb861ce4e":{"ocean":"Arctic Ocean","sea":"Northwestern Passages","secondarySea":null},"td-5cfc149ecdd0de9e":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-833d75f6e0a79430":{"ocean":"Arctic Ocean","sea":"Northwestern Passages","secondarySea":null},"td-7314d2e5309fad96":{"ocean":"Arctic Ocean","sea":null,"secondarySea":null,"coastalWater":"Fury and Hecla Strait"},"td-0ff0e8175cc3e461":{"ocean":"Arctic Ocean","sea":"Northwestern Passages","secondarySea":null},"td-fa37ec6d3a2bfc48":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-141b7e9471f678b6":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null,"coastalWater":"Minto Inlet"},"td-5e0a11a6f7067982":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null,"coastalWater":"Mackenzie Bay"},"td-d55d8d2467c2be4e":{"ocean":"Atlantic Ocean","sea":"Baffin Bay","secondarySea":null,"coastalWater":"Cumberland Sound"},"td-2006211eff567528":{"ocean":"Atlantic Ocean","sea":"Foxe Basin","secondarySea":null},"td-939c29891d792759":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null,"coastalWater":"Bristol Bay"},"td-f07ff32bfb5dabc0":{"ocean":"Arctic Ocean","sea":"Beaufort Sea","secondarySea":null,"coastalWater":"The North Western Passages"},"td-917f24620278f109":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null,"coastalWater":"Cook Inlet"},"td-6dcefa35f8ca83f9":{"ocean":"Arctic Ocean","sea":"Hudson-Bay","secondarySea":null},"td-d223bdb716df3b4f":{"ocean":"Atlantic Ocean","sea":"Hudson Bay","secondarySea":null},"td-1fae8c6878037e30":{"ocean":"Pacific Ocean","sea":"Bering Sea","secondarySea":null},"td-1ca7623a032e1eda":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-10be74f3a386bed0":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7f5d8f1dab6bbae2":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4eedb1edfcc19c68":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-871ffb90a71fadd8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-8fab900352d790cd":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-30e815fe97293422":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-0bbfeb155e2239ce":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Congo_River"},"td-1fc0e7076bb4cd66":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-b6f8221f7b18a27f":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-5dbb950c46fe3e7a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-c6e681b1968d02d9":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-7296f34800d5e879":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-adefa9965657c402":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-f4ed61e31b0dacec":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-557e25dbf713d0d8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-46df9bf268246145":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null,"drainage":"Exorheic"},"td-c5603fc95e821cba":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-2de7234ae4444772":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0ad6582886d0cacb":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-37f7671d3f322253":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-4eff24bb30f861df":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-cae7b9ad1b5517d0":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Benin"},"td-aa9fb48622d5dadc":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-553f5a769a3e4d52":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-77ecd589f76250f5":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-6b853c478b5d3a1b":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-2cbebc541f98c7a7":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-3223ab722b84e5bc":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"urlwiki":"https://en.wikipedia.org/wiki/Nile"},"td-78e7771b8b46e11d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-44c50810ece00321":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-6827bd51df2ae66a":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-216667e21b7b04ab":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-20d4e73921edc29a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c6a4b7641ed0a350":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-ed81c9e11d82fff8":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-2774deaac550a7e2":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-af340a6fb07becab":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-06ec7e2087591218":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-41fe8a4e10929e31":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b07d774e797273cf":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-5c636c91cec405ee":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-f34e6a3fb1f2eb73":{"ocean":"Indian Ocean","sea":"Red Sea","secondarySea":null},"td-b44964b20bfc26cd":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-2454b2ad73dd1d95":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-0956a3c51cdb561a":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-931996d058f86de6":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"coastalWater":"Gulf of Sidra"},"td-ab3da1ce85aae5bb":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-f1922e78ef17682b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-460b08d71fd67389":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-64ab048529aa19ea":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-1509f561f2416598":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-364e5f6525c75b81":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-89ca4d69ab05513c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d0f784a4b0a79ba7":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null,"drainage":"Exorheic"},"td-eaea120fe93f43de":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null},"td-ec643a7e1a649c69":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-708020b3563e1002":{"ocean":"Indian Ocean","sea":"Mozambique Channel","secondarySea":null},"td-7e121be6f06bf4af":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-5afd0a2bafc103d0":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-ad22c9c2f26be89a":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-06bf3f5ca26693d5":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-607fff534f1d9227":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-135c4b377b60a31a":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-8c5aad4323548c7d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Alboran Sea"},"td-56ac41bfc60c2f18":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-02c349d62aca8018":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-cad4bc23d1d674be":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-23ac23038188f89e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-491125da2c5d1052":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-592b4869d116e3a8":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-9c28ebb444f85172":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-383bd6b6380d5cf0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-63f8b59f770b0c83":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-eb2f8022907cb0a6":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d9a24c59a89e090d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-24eecb7fa3515ce9":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4c2cba7e92b505e0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-e03e1bf34af09da3":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-5bc258df9e974813":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-a1043f0ee629dcc1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-5b79ace09e74d850":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d9eec50b2bc0fde7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-cb78cef6a0a5df50":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-0761eb3f5655d693":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-89670d2539189160":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-d833042536aa4a64":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-7a4864ad61c1f309":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-bbc807a3b96b52a8":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-651bb47a5dd779c0":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-4ba0bd1d6bc2d7d3":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-c8e3e5b1fd27c0e3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-52a89b9cd7bd172e":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-583542276a7627ba":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-eae849462ac3e145":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-1c2c49698b819246":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-70c1615db1c3197a":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-c7d0cd974cfc421a":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-a1093793531ad85f":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-f1a716a82314549d":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-5ce139614d7d69be":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-ea445b21110dda18":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-8412cce305b7d75a":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-e17c3d42ee3786e8":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-ba3c3d9029edac78":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-ccf696a66af8dcf4":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-a295d66e3a7c2508":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-0e1c8db8cf6ccea2":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-1cdc949851c8ae40":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-3c96682c61cd1b1b":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-b0ddcb0bf2b1e7f0":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-fbaa85af84bd9d90":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-d3d8643458538368":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-b7c7a16ff8dec80c":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-8729796f3088836d":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-9db5632500d8aacc":{"ocean":"Indian Ocean","sea":"Bay of Bengal","secondarySea":null},"td-774f6466ec4c6946":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-dab6ce830660ea6f":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-934f90caf3488061":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-5e6993b3fe10f6e5":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-669ff3bc3916deac":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-5b62517addbe21cd":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-dee5f813cefa76ed":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-31aa56719f71f17d":{"ocean":"Atlantic Ocean","sea":"Gulf of Guinea","secondarySea":null,"coastalWater":"Bight of Biafra"},"td-fde8bb83362a212b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-df42b2f34d793e4d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-04849eb9b49e4abd":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-d429eb93a7851a73":{"ocean":"Atlantic Ocean","sea":"Lagoa dos Patos","secondarySea":null},"td-d224cdadb0033a6c":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-43afbed4c51e1a87":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c032bb3615b0d5ba":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-102b0f40b3d472e9":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-b38f20071104ac79":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-62c649c376a4e501":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-148d21915620d2a0":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-bdc3c66f7505b540":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-22fb122e16e56eef":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-718e2c9b05fa9e75":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-7805867d6df78a16":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-7cda81a5d05b7b9b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-070011c6100e215d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-420653fb77c066ed":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-4c781c17073d25ed":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-24b1e757eec67c63":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-0417337a0393b029":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-4c06806d9a423c9b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-47d3503080a473fb":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-42e08de7f5761568":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-fa2b67a7d7b89725":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-1309e49c24a7f1e8":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-5234c75358d885bb":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-b6a3880ba3135763":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-3143d6d3105b2365":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-add13886713978dd":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-0f70154148e870ab":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-25a7b7532ec2a8d5":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-24f797e1f42f169d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-0addee092efaae8e":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-b5f47969c06a39b2":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-f70ea17d5f013e7b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-deba96dcff5d5168":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-a9d38ef12b41aa7b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-e821cde64a177976":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-bd07584adaa2e206":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-7f627d3560fdf947":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-64cc91d14a11d76f":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-f6a20571e39f1eae":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-c628f9539893279c":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-5784162704223a17":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-332591180337e0a0":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-effe1bffad1af2cd":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-d06d5a8f41e0403f":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-c17043c45b38a0e0":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-033c990a015816e1":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-85e6977a714b1e1d":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-8b3575e728059e47":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-50fe6f046808635a":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-91846e2e9b81b172":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":null},"td-ff769f8f42316342":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-3565f8adfba6fc45":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c4602835d0595ec1":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-8a9fde26ab0ebfb6":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-e3f1790140bc33f6":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-8f6021e0b3fce480":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-52d3f507aad2b137":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-de4376c1612ff168":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-cb39f288aa932a2a":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c74569e0fbe3b13b":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-b453ac7a38153d06":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-5899e79b3f8ebcec":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-8e3a916f1b0e831c":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-415740159c89ff2a":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-80ac925ee6001b97":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-f8b1daa6218decae":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-c56a18af9ad0a338":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-f39899675467b0d7":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-8fd556124646b137":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-f7418141c23c0215":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-2d3a8d6eec54af61":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-aa9a4dfaf454a2f5":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-4442b684fb98f587":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-9bea1636a78b6d62":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-a26cb7ccba6f9ce1":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-91e5f766b7d1fc45":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-87fc4f60154f5187":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-849dc45741d52a07":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-2b1af18639a67bbe":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-7dd1e0f2c7e39379":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-d5c825da9fa5a1ee":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-5f745e2ad14dc51b":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-cf4fbeca171ef715":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-9a8b3dc2317d4978":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-2cc33cd0bcccc539":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-13fcfc5b67c67314":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-0d5534e723b54eb2":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-b5a69ac996f1bdc0":{"ocean":"Pacific Ocean","sea":"Gulf of Alaska","secondarySea":null},"td-d9c4275d0a8bc7e7":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-584db8a3816750b0":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-91d661323d3c5dbf":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-7aa04710f14d41d0":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8acce14432aaf3df":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-96e96c3557fc1073":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8e45dc897b75b86d":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-87a05e088094596f":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-aea410d813ebf6ac":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-86a3ab32ea231d34":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-862d3b66a3d6af0e":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-55064f06240bdf76":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-5e75ad2bf1b08301":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4c31b434adf488b5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-f56406631d6c2204":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-9577d2ae754a9733":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-007195a0c12dd025":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-51f91bda79c6a7e6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-908345da2fbdfae5":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-dd76f2ca984500e7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c62638cc60944cc6":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3c3e22d5577c26be":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e12d28bab557813f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c9088d421f498aec":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-fb7ad1e68def99d8":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-c41c024219faa5ca":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-867267e569f06c27":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-e8106f6c4ed5e2a3":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-8a55ac0f539ae9a6":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-60814008f92baa5b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-75cc5827fb7e59a1":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Finland"},"td-ce8f88b648ef1de4":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-2593fcfd50230541":{"ocean":"Atlantic Ocean","sea":"Caribbean Sea","secondarySea":null},"td-9bb292ac9e106563":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-d19131f0e7326079":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-a52850d1ad0b9d4d":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-9ed783a9ec64c943":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f99aae19c085863e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-38c764ee9d9c097a":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-cd8661c09a4e7010":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-5a9b1f9438f66a62":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-a13ed5dc91c26e5e":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-f82d9432de2ad905":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-64c6d266a81f19d8":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-68cc9109e7da92ae":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-831106be15b79df0":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-3e327b8912c5f28e":{"ocean":"Indian Ocean","sea":"Gulf St. Vincent","secondarySea":null},"td-346a0a6ea0a7d8f8":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-84649328d5b76c1e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5abd70ebe75f0b27":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-951052155e3f1eab":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-787ce18a09bb7120":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-48eea26dfb561da8":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null,"coastalWater":"Bass Strait"},"td-61311834e166794e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-6aeacf3f065fcb96":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-740d594541c63d42":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-d7f740d55eb9e2e0":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-ed62cf3267aba967":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-3ff72b858cbfb2d2":{"ocean":"Pacific Ocean","sea":"Coral Sea","secondarySea":null},"td-736ec762c581f8d2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-87a8de7048df9bd7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-d440c5949e66a494":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-2ed2124f6e2bb835":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-5f92b4091b46fef6":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-8a96dacbd72e11c0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-30350eb5d6115892":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-731a4e6be5bc7b97":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-964133a52c1babc0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-f745976160715edb":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-783aaad81e63b85b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-0742fd1fbf0b6a49":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-089b53b00b9d8346":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null},"td-f55ab8b75e778a1e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-4fc93d390d2c9ada":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-c79674be094ec3fe":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-4f700e1de25c48c5":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d3899cf1b9fbbd3d":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-ad2d0573e622520d":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d8648785f40fc4b2":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-48c103acfc7c9e4b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-dd3ce47848457504":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-61b68af7a11c7152":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-f7c2508931079588":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-f6e901d98fff0573":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-4f5b8fd71075c628":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-a30586731eb42b20":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-95e565d480fb7a48":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-cef2a388711dda1c":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-ccd1a81b20f26aa6":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-101f5b217e775f0a":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-6fe9907545d09714":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-43eeed44e2e102ee":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-0c6387eafac13e3a":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-2c94d8aeee55aeb9":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-5f3dd6821172e7d1":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-7a2326a65438f6a0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-c2b6882386ce094e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-78b2aee9a055e052":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-a3969810b6aa83d2":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-1da90e21f63c89da":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-dd4f836b3c8d514d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-043065382f16c64b":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-bfd301eb21396644":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-e112c578345a4417":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-25c8d7547ac15507":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-a92ba8a006c5a79f":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-dbf57435ef4b1e96":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-921d0654e4109905":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-7f479547fcbc2b5d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-4da70ab3c2feaac8":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-6e4d69ddce8ed413":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-c444cfb72a7f1b59":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-248f5c16cd13710c":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-15e1006a34d1296f":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-705583f55bd7fa8d":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-b6af281f4e1332a5":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-d2920b961d854e33":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-12b7c7cacbcc1a5e":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-1ff999e098e6c25e":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-5422028198b8a109":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-844c9c477c0d644f":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-73c71ab6777da429":{"ocean":"Pacific Ocean","sea":"Yellow Sea","secondarySea":null},"td-aae14226af0f28a4":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-e2c8309a08b10e0b":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-4166c83228d028bb":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-af8d9cf87a99e5b7":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-c4278e66e4ba5cc0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-5a0bbaa4ab1d38bd":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-3a7166bf87b9a4c0":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-1149290fcbaae457":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-e7f30762630ab575":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-305b62529ff3b007":{"ocean":"Pacific Ocean","sea":"East China Sea","secondarySea":null},"td-ba97ba8d7d338466":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-55f316fbe30a057e":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-0f1ef8b3fd942eec":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-d096cfaa27e27b4a":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-d531f59693b2c545":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-8b361a7f03fd562a":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-a7585b2dae29d759":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-f0e2587eeaa3961c":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-7bf77bd575e8590d":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-337fb6b3ec24b600":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-df19ce2e372cc4ae":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-a2f74d6b08d469fa":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-ed62339b6df22481":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-212389b2c1ed4663":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-df273d50e694c3c1":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-253d81b22432ee38":{"ocean":"Pacific Ocean","sea":"Philippine Sea","secondarySea":null},"td-8ac0dbcbdcbd12a3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-c9f8a8da1c3b67fc":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-3be8fe53b082e9e7":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-941ebe34089ed745":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-f40e4bc34b5d64c3":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-b38754d1f43e14ff":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-5fbaa3cba98555cc":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-60e76e70be19cff9":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-3c0ffb051b93a715":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-caffccb33438e67e":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-9360621670b9b255":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-6da4893abc0576b4":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-be85b2782c6c4d07":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-3fe605b193e43a4d":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-435b3eb05c8309ed":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-4485b50e84aaa4e3":{"ocean":"Pacific Ocean","sea":"Sea of Okhotsk","secondarySea":null},"td-56451efd9a029332":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-615ac1b502f9c49a":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-19a4b02a86a9f8eb":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-5a72462e41abad14":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-67b36ea07d9a1356":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-7318739336d3a115":{"ocean":"Pacific Ocean","sea":"Gulf of Thailand","secondarySea":null},"td-c387c5f29fdd9299":{"ocean":"Indian Ocean","sea":"Gulf of Oman","secondarySea":null},"td-2d49305643b6734c":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-16423fb4ecdbe2b5":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-8b057a2f01da514d":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":null},"td-2e1adfe1b4f5bea1":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-30fca02f28122b20":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-df16a9072e052521":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-abe8994739d141ba":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-f121f2af5d9a09bb":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Korea Strait"},"td-70c285a7f21a1001":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null},"td-fbdcc8b1468e44ce":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-01674c11521b7c1b":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-6eee892bbb8cd8ff":{"ocean":"Indian Ocean","sea":null,"secondarySea":null},"td-ef52ad9ecfcd861a":{"ocean":"Indian Ocean","sea":"Laccadive Sea","secondarySea":null},"td-5f87858fa7505148":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Strait of Singapore"},"td-723ccdf58c3e1639":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null,"coastalWater":"Strait of Singapore"},"td-187c08e4c3323841":{"ocean":"Atlantic Ocean","sea":"Baltic Sea","secondarySea":"Gulf of Riga"},"td-6f0303632295a157":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ee9c8381c55402ed":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-a4fda73b7d9b6dd8":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7685db270c5f3c17":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-e42df0232d77711b":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-8eee3342280ce0da":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-1ac7f1213195d9da":{"ocean":"Pacific Ocean","sea":"Monterey Bay","secondarySea":null},"td-b3f1ef16516d6779":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-9f542590100424c9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0b8cdd9ec4e4cbca":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-ad0790ec489374d9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-7c8f893cd3298bb4":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-aab7c847c3eba348":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-4689b1fe7a08d564":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-05d74a8087a5a6e3":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0a6e3b5ebdc8c8a9":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-022931e9d0e64230":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-9f4a3c04d1ae4bc0":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-e16a64f2f4509d6b":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-d486dfbd5fb57834":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-4529950e3cce03a4":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-e10bca679377c720":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-a918ac0521912325":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-dee598c0ba4bbe3c":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-3c5a9d41719a5f73":{"ocean":"Atlantic Ocean","sea":"Gulf of Maine","secondarySea":null},"td-35af6ceeb79c5c2d":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-01c286c3ea09dddd":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-52687e7c67eba23a":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a9d9fb8f118137ec":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-9284c65e5b187d26":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-3eed6ed49290f414":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-fec130bc798a0e27":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-d9ca613cdbff5208":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-1c10379e5583dccd":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-28c5e5d4690eef12":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-45abf606302d7678":{"ocean":"Atlantic Ocean","sea":"Chesapeake Bay","secondarySea":null},"td-d8d893fccc34c207":{"ocean":"Atlantic Ocean","sea":"Albemarle Sound","secondarySea":null},"td-61a1d3bdf6653544":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-536e0be0060d1540":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-e79ea25210953856":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-6421cb384998b61f":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-625dbfd983ef2910":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-a333b596ce5a7a36":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-0a6194900e214c1d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-19dd83f117525b93":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-934d209a5964c2ea":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-9cc2897bed5a5ba5":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-56127e4049a50e94":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-0d66e94b8efca50d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-fd2b9fea0117487d":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-f6b03a3646d9b210":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-56ebb062e36cea4b":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-e6b85bfbf55020aa":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-8854321235b0ca1f":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-63a3bb2a72508895":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-a7c897bf4cee348f":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-70cc575f6e5215bc":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-ec98df4fb950c86b":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-bab21a313d0e4f3f":{"ocean":"Atlantic Ocean","sea":"Gulf of Mexico","secondarySea":null},"td-df5ac68b2b28a4a7":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-712918b7857afc18":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-7f2969ddbd683cf9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-352c51f13fcf3a4c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-459faf0349972cb6":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-92de09e5e4622942":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-efc4bdd3cf8720ff":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-c154f0542eb7d19e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-dd67c26ef1ffce41":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-e399503160551ca2":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-69f7fe42d0b6539d":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-00ed22e739da65d9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-fd3c0a2f81a981f9":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-bd2b913f0a962de3":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-d98427bb7d29c449":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-2e48ea0762721017":{"ocean":"Pacific Ocean","sea":"San Francisco Bay","secondarySea":null},"td-69cef4df565c7efc":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-719434fb0048dc2e":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-569e4e0d79efa6e4":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-a06d58e5921ba7a3":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-7192cf5eb9fab487":{"ocean":"Atlantic Ocean","sea":null,"secondarySea":null},"td-98860868808568ac":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-3e5d816567112ba2":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-000b2fde7f522168":{"ocean":"Pacific Ocean","sea":"Salish Sea","secondarySea":null},"td-af09d590c487694c":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-88983021a11f4334":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-5ec2ec950088264b":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-962941b1f4cea6f3":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-2357296bc99876e9":{"ocean":"Pacific Ocean","sea":"Tasman Sea","secondarySea":null},"td-17d6301dd9037164":{"ocean":"None (endorheic basin)","sea":"Caspian Sea","secondarySea":null},"td-cdf6246652cccabb":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-29c7bf1ec2214861":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-2c25fb1de32e924e":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-96100a50d9653ad7":{"ocean":"Atlantic Ocean","sea":"Black Sea","secondarySea":null,"drainage":"Exorheic"},"td-fc6c6296343379d2":{"ocean":"Pacific Ocean","sea":null,"secondarySea":null},"td-0d45b2689c7105af":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-87ec2fde9873e02c":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d24ed9c3432332bf":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-6b36c3f81a4a497f":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d047abfa094b5da6":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-a93a78db7dfba502":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-f6967fd2d7041862":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-d6632ed34b004930":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-e350c582c30f065a":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-9a782eea97886219":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-e1c14f304313c0c1":{"ocean":"Pacific Ocean","sea":"South China Sea","secondarySea":null},"td-c27d1863fe1dbdf5":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-5d0cc4f9be8a9eb4":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-cf34c266195dd7a5":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-dabe2b22d0d356c6":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-f74cf3a69313bb9f":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-3b6bffdbfdfea26e":{"ocean":"Indian Ocean","sea":"Strait of Malacca","secondarySea":null},"td-f53c93b37459ff30":{"ocean":"Indian Ocean","sea":"Great Australian Bight","secondarySea":null},"td-e525c9038820d323":{"ocean":"None (endorheic basin)","sea":null,"secondarySea":null},"td-aaaac0c9ed135a0c":{"ocean":"Pacific Ocean","sea":"Sea of Japan","secondarySea":null,"coastalWater":"Tsugaru Strait"},"td-636329a048ba7413":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Aegean Sea"},"td-d71b20f5f2869534":{"ocean":"Atlantic Ocean","sea":"Mediterranean Sea","secondarySea":"Ionian Sea"}};
 const inlandColors=['#e9b64e','#d78bb6','#ce9365','#a78bd7','#e7a46d','#d6c56a','#b79b79','#e78da0','#b6a1e2','#d9a95c','#c78dbd','#a9b97c'];
 function inlandFixedColor(f){const p=f.properties||{},id=String(p.id),sea=String(p.sea||'').toLowerCase(),name=String(p.name||'').toLowerCase();return id==='caspian'||sea==='caspian sea'?'#e9b64e':id==='aral'||sea==='aral sea'?'#d78bb6':id==='chad'||sea==='lake chad'||/^(tchad|chad|lake chad)$/.test(name)?'#ce9365':undefined;}
 function assignInlandColors(fixed,inland){
  // Conservative adjacency: overlapping polygon bounding boxes must have different colors.

  const bounds=f=>{const out=[];for(const poly of (f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates)){let x=180,y=90,X=-180,Y=-90;for(const p of poly[0]){x=Math.min(x,p[0]);X=Math.max(X,p[0]);y=Math.min(y,p[1]);Y=Math.max(Y,p[1]);}out.push([x,y,X,Y]);}return out;};
  const nodes=[...fixed,...inland].map(f=>({f,b:bounds(f),neighbors:new Set(),color:inlandFixedColor(f)}));
  function touches(a,b){
   for(const p of a)for(const q of b){
    if(p[1]>q[3]+1e-5||p[3]<q[1]-1e-5)continue;
    for(let shift=-360;shift<=360;shift+=360){
     if(p[0]<=q[2]+shift+1e-5&&p[2]>=q[0]+shift-1e-5)return true;
    }
   }
   return false;
  }
  for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++)if(touches(nodes[i].b,nodes[j].b)){nodes[i].neighbors.add(nodes[j]);nodes[j].neighbors.add(nodes[i]);}
  const pending=nodes.filter(n=>!n.color).sort((a,b)=>b.neighbors.size-a.neighbors.size);
  for(const n of pending){const used=new Set([...n.neighbors].map(v=>v.color));let color=inlandColors.find(v=>!used.has(v));if(!color){for(let k=0;!color;k++){const v='#'+((Math.imul(k+1,2654435761)>>>8)&0xffffff).toString(16).padStart(6,'0');if(!used.has(v))color=v;}}n.color=color;n.f.properties.inlandColor=color;}

 }
 const basinLandGapColor='#a9a9a9';
 window.rmEarthRiversBasinUnderlay=window.rmRegisterLayer({id:'69',key:'rivers-basin-underlay',compact:['/data/basins-delta-32191ad30f75.json.gz',3377],selectionParam:'basin',riverUnderlay:true,name:'Rivers basin background',data:'/data/river-basins-ready.geojson?v=3',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-basins-more.geojson?v=drainage-coverage-3',minFeatures:3119,validateData:d=>d.features.length>=3119,inlineMetadata:basinDrainage,
  loadSupplement:loadBasinDescriptions,
  transformData:async(d,supplement)=>{
   const descriptions=await supplement;
   if(descriptions)for(const {properties:p} of d.features){
    const entry=descriptions[p.id];
    if(entry)Object.assign(p,entry);
   }
   return d;
  },
  grdcSupplement:["1201","1206","1243","1245","1301","1310","1311","1313","1321","1322","1903","1904","1907","1909","1912","2104","2110","2113","2301","2302","2304","2305","2308","2311","2314","2315","2317","2321","2322","2323","2406","2411","2418","2422","2431","2901","2905","2912","2913","2915","2918","2920","3201","3202","3204","3206","3207","3215","3216","3221","3223","3229","3240","3241","3243","3249","3401","3406","3407","3408","3413","3414","3415","3416","3418","3420","3425","3426","3430","3901","3902","3903","3904","3905","3906","3907","3909","3910","3911","3913","4104","4107","4114","4115","4117","4118","4119","4121","4126","4127","4128","4130","4212","4213","4217","4242","4404","4432","5404","5409","5413","5431","5904","6102","6103","6105","6111","6112","6113","6114","6203","6209","6218","6227","6231","6240"],background:false,outline:'#748e91',outlineWidth:.65,globeMode:'texture',color:f=>f.properties.coverage?f.properties.color:hydroColor(f.properties.drainageFrom||f.properties.id,false),fields:[{key:'country',name:'Main country',nameCs:'Hlavní stát'},{key:'drainage',name:'Drainage',nameCs:'Odtok'},{key:'ocean',name:'Ocean',nameCs:'Oceán'},{key:'sea',name:'Sea',nameCs:'Moře'}],credit:'River basins: Tedesco et al. (2017); HydroSHEDS / WWF'});
 const drainageGroups=[
  {value:'atlantic',color:'#68afe6',name:'Atlantic Ocean',nameCs:'Atlantský oceán'},
  {value:'indian',color:'#ed777d',name:'Indian Ocean',nameCs:'Indický oceán'},
  {value:'pacific',color:'#79ca79',name:'Pacific Ocean',nameCs:'Tichý oceán'},
  {value:'arctic',color:'#a0afc2',name:'Arctic Ocean',nameCs:'Severní ledový oceán'},
  {value:'southern',color:'#c6b0e8',name:'Southern Ocean',nameCs:'Jižní oceán'},
  {value:'caspian',color:'#e9b64e',name:'Caspian Sea',nameCs:'Kaspické moře'},
  {value:'aral',color:'#d78bb6',name:'Aral Sea',nameCs:'Aralské jezero'},
  {value:'chad',color:'#ce9365',name:'Lake Chad',nameCs:'Čadské jezero'},
  {value:'other',color:'#ead9a5',name:'Other endorheic basins',nameCs:'Ostatní bezodtoké oblasti'}
 ];
 async function inlandDrainage(){
  // Exact source features, in source order, filtered by splitInlandDrainage
  // from river-basins-more.geojson (fb417ca). Regenerate on a data update.
  try{
   const subset=await fetch('/data/drainage-inland-fb417ca.geojson');
   if(subset.ok){
    const data=await subset.json();
    if(data?.type==='FeatureCollection'&&Array.isArray(data.features)&&data.features.length===201)return data;
   }
  }catch(e){/* Fall back to the full basin dataset. */}
  const response=await fetch('/data/river-basins-more.geojson?v=drainage-coverage-3');
  if(!response.ok)throw Error('Individual inland basins unavailable');
  return response.json();
 }
 async function splitInlandDrainage(d,supplement){
  const source=await supplement;
  const inland=source.features.filter(f=>{
   const p={...f.properties,...basinDrainage[String(f.properties.id)]};
   return /endorheic/i.test(String(p.ocean))&&!/^(caspian sea|aral sea|lake chad)$/i.test(String(p.sea||''))&&!/^(tchad|chad|lake chad)$/i.test(String(p.name||''));
  }).map(f=>({...f,properties:{...f.properties,...basinDrainage[String(f.properties.id)],id:'inland-'+f.properties.id,nameCs:f.properties.name}}));
  if(!inland.length)throw Error('No individual inland basins');
  const fixed=d.features.filter(f=>['caspian','aral','chad'].includes(String(f.properties.id)));
  assignInlandColors(fixed,inland);

  return {...d,features:[...d.features.filter(f=>String(f.properties.id)!=='other'),...inland]};
 }
 // Drainage summaries based on linked English Wikipedia articles. Approximate spans refer to mapped catchments.
 const drainageDetails={
  "caspian":{"desc":"The Caspian Sea has no outlet to the ocean. The Volga carries most of its river water south across Russia, while the Ural enters from Kazakhstan and the Kura from the Caucasus. Evaporation removes water from the basin and leaves dissolved salts behind.","descCs":"Kaspické moře nemá odtok do oceánu. Nejvíce říční vody přivádí ze severu Volha, která protéká evropskou částí Ruska. Z Kazachstánu sem ústí Ural a z Kavkazu Kura. Voda z hladiny se vypařuje, zatímco rozpuštěné soli zůstávají v této rozlehlé bezodtoké pánvi.","urlwiki":"https://en.wikipedia.org/wiki/Caspian_Sea"},
  "aral":{"desc":"Snow and glaciers in the Pamir and Tian Shan mountains feed the Amu Darya and Syr Darya. Both rivers once carried far more water to the Aral Sea. Diversions for irrigation sharply reduced the inflow and split the lake into several smaller bodies of water.","descCs":"Sníh a ledovce v Pamíru a Ťan-šanu napájejí Amudarju a Syrdarju. Obě řeky kdysi přiváděly do Aralského jezera mnohem více vody. Odběry pro zavlažování polí výrazně omezily přítok a původně souvislé jezero se rozpadlo na několik menších vodních ploch.","urlwiki":"https://en.wikipedia.org/wiki/Aral_Sea"},
  "chad":{"desc":"The Chari and its tributary the Logone bring most of the water that reaches Lake Chad. They rise in wetter country south of the Sahel. In the shallow lake, a small change in water level can move the shoreline a long way across the flat, sandy basin floor.","descCs":"Většinu vody přivádí do Čadského jezera řeka Šari s přítokem Logone. Obě řeky pramení ve vlhčí krajině jižně od Sahelu. Jezero na okraji saharské pouště je velmi mělké, a tak se i při malém kolísání hladiny může břeh posunout daleko po plochém dně pánve.","urlwiki":"https://en.wikipedia.org/wiki/Chad_Basin"},
  "atlantic":{"desc":"The Atlantic watershed reaches as far west as the Andes, where the Amazon rises. The Mississippi crosses North America to the Gulf of Mexico, while the Congo carries water from the rainforests of central Africa to the coast on the opposite side of the ocean.","descCs":"Rozvodí Atlantiku a Tichého oceánu probíhá v Jižní Americe po hřebenech And. Z jejich východních svahů odvádí vodu Amazonka. V Severní Americe míří Mississippi do Mexického zálivu a na protějším břehu oceánu ústí Kongo, které protéká pralesy střední Afriky.","urlwiki":"https://en.wikipedia.org/wiki/Atlantic_Ocean"},
  "indian":{"desc":"The Ganges and Brahmaputra carry water from the Himalayas to a shared delta on the Bay of Bengal. Farther west the Indus reaches the Arabian Sea. In southern Africa the Zambezi crosses Mozambique before emptying into the warm waters of the Indian Ocean.","descCs":"Ganga a Brahmaputra odvádějí vodu z Himálaje do společné delty u Bengálského zálivu. Západněji ústí Indus do Arabského moře. Z jižní Afriky přivádí do Indického oceánu vodu řeka Zambezi, která na dolním toku protéká územím Mosambiku a tvoří rozsáhlou deltu.","urlwiki":"https://en.wikipedia.org/wiki/Indian_Ocean"},
  "pacific":{"desc":"The Pacific drainage divide follows the Andes so close to the coast that most rivers on the western side are short. Across the ocean, the Yangtze and Mekong travel thousands of kilometres from the Tibetan Plateau to the marginal seas of the western Pacific.","descCs":"V Jižní Americe probíhá rozvodí v Andách tak blízko pobřeží Tichého oceánu, že většina řek na západě je krátká. Na opačné straně oceánu urazí řeky Jang-c’-ťiang a Mekong tisíce kilometrů z Tibetské náhorní plošiny do okrajových moří západního Pacifiku.","urlwiki":"https://en.wikipedia.org/wiki/Pacific_Ocean"},
  "arctic":{"desc":"The Ob, Yenisei and Lena flow north across Siberia, while the Mackenzie drains much of northwestern Canada. In spring the upper reaches often thaw first. Water can back up behind ice still blocking the lower river channels near the Arctic Ocean coast.","descCs":"Ob, Jenisej a Lena tečou na sever přes Sibiř, zatímco Mackenzie odvodňuje velkou část severozápadní Kanady. Na jaře často rozmrzají nejprve horní toky. Voda se pak může hromadit za ledem, který dosud přehrazuje dolní tok u pobřeží Severního ledového oceánu.","urlwiki":"https://en.wikipedia.org/wiki/Arctic_Ocean"},
  "southern":{"desc":"In Antarctica most precipitation falls as snow. Over time the snow turns to ice and flows slowly from the high interior toward the Southern Ocean. At the coast, glaciers feed floating ice shelves whose edges break away to form drifting tabular icebergs.","descCs":"V Antarktidě padá většina srážek jako sníh. Postupně se časem mění v led, který pomalu stéká z vysoko položeného vnitrozemí k Jižnímu oceánu. Na pobřeží ledovce napájejí plovoucí šelfy, z jejichž okrajů se odlamují mohutné ledové hory s plochými vrcholy.","urlwiki":"https://en.wikipedia.org/wiki/Southern_Ocean"},
  "inland-td-cbcc71fd76ad76f6":{"desc":"The Dulce River carries water from the foothills of the Andes to Mar Chiquita, a salty lake in Argentina’s Córdoba Province. As its level rises, the lake spreads over broad marshes. The basin spans about 425 km from west to east and 690 km from north to south.","descCs":"Řeka Dulce přivádí vodu z podhůří And do slaného jezera Mar Chiquita v argentinské provincii Córdoba. Při vzestupu hladiny zaplavuje jezero rozsáhlé mokřady. Vyznačené povodí měří od západu k východu zhruba 425 kilometrů a od severu k jihu 690 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Mar_Chiquita_Lake_(C%C3%B3rdoba)"},
  "inland-td-3df1ebad82dc5409":{"desc":"Four Argentine provinces meet around the Salinas Grandes. After rain, shallow pools spread across the low salt flat. As the water evaporates, white crystals cover the ground again. The basin spans about 425 km from west to east and 785 km from north to south.","descCs":"Kolem solné pláně Salinas Grandes se stýkají čtyři argentinské provincie. Po dešti se na dně pánve rozlévají mělká jezera. Po odpaření vody půdu znovu pokryjí krystalky soli. Vyznačené povodí měří od západu k východu asi 425 km a od severu k jihu 785 km.","urlwiki":"https://en.wikipedia.org/wiki/Salinas_Grandes"},
  "inland-td-6939c3921f2fe64a":{"desc":"Runoff from the hills of San Luis in Argentina collects in the low ground around Salinas del Bebedero. Evaporation has left thick deposits of salt where a lake once stood. The catchment spans roughly 79 km from west to east and 140 km from north to south.","descCs":"Voda z kopců argentinské provincie San Luis stéká do sníženiny u Salinas del Bebedero. Na místě někdejšího jezera zůstaly po odpaření vody silné vrstvy soli. Vyznačené povodí měří od západu k východu přibližně 79 kilometrů a od severu k jihu 140 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Salinas_del_Bebedero"},
  "inland-td-e935a3fda8b2861c":{"desc":"The Quinto rises in the mountains of San Luis and flows southeast onto the Argentine Pampas. In dry years it ends in marshes, while floods can carry water much farther east. The catchment spans about 230 km from north to south and 240 km from west to east.","descCs":"Řeka Quinto pramení v horách provincie San Luis a míří k jihovýchodu do argentinské pampy. V suchých letech končí v mokřadech, při povodních se voda dostává mnohem dál na východ. Území na mapě měří od severu k jihu asi 230 km a od západu k východu 240 km.","urlwiki":"https://en.wikipedia.org/wiki/Quinto_River"},
  "inland-td-142958568eb7b454":{"desc":"Laguna Municipal lies on the flat grasslands of Buenos Aires Province. Rain collects in shallow hollows where even a small rise in water level can spread across adjoining fields. The basin spans about 62 km from north to south and 57 km from west to east.","descCs":"Laguna Municipal leží v rovinaté pampě argentinské provincie Buenos Aires. Déšť se hromadí v mělkých sníženinách, kde i malý vzestup hladiny může zaplavit okolní pole. Povodí měří od severu k jihu přibližně 62 kilometrů a od západu k východu 57 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Buenos_Aires_Province"},
  "inland-td-1b03a0693af10f91":{"desc":"Around Carlos Tejedor in western Buenos Aires Province, water moves slowly over the level Pampas. During wet periods, ponds merge and roads can divide the floodwater into separate pools. The mapped basin stretches about 170 kilometres from north to south.","descCs":"V okolí města Carlos Tejedor na západě provincie Buenos Aires odtéká voda z ploché pampy jen pomalu. V deštivých obdobích se tůně spojují a silnice mohou rozdělit zatopenou pláň. Povodí vyznačené na mapě měří od severu k jihu přibližně 170 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Carlos_Tejedor_Partido"},
  "inland-td-169c3f01ba9d4a0e":{"desc":"The Las Tunas lakes occupy shallow depressions in the western Pampas of Argentina. Runoff from the surrounding farmland spreads over low ground near the border with La Pampa Province. The basin covers roughly 23,387 km² and spans 175 km from west to east.","descCs":"Jezera Las Tunas vyplňují mělké sníženiny na západě argentinské pampy. Voda z okolních polí se rozlévá po nízko položených pláních poblíž hranice provincie La Pampa. Vyznačené povodí má rozlohu přibližně 23 387 km² a od západu k východu měří 175 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Trenque_Lauquen_Partido"},
  "inland-td-11e482fdd951808b":{"desc":"Laguna Inchauspe lies on the plains south of the lake district of Guaminí in Argentina. Water collects in shallow basins among the fields, where the shoreline shifts after prolonged rain. The basin covers about 3,793 km² and spans 66 km from west to east.","descCs":"Laguna Inchauspe leží na pláních jižně od jezerní oblasti Guaminí v Argentině. Voda se sbírá v mělkých pánvích mezi poli a po vytrvalých deštích se břehy jezer posouvají. Vyznačené povodí má rozlohu zhruba 3 793 km² a od západu k východu měří 66 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guamin%C3%AD_Partido"},
  "inland-td-d4b6d9bf4e307f24":{"desc":"Laguna Cochicó belongs to a chain of lakes in western Buenos Aires Province. Runoff from the plains near Guaminí can pass between neighbouring lakes when water levels rise. The catchment spans roughly 31 km from west to east and 67 km from north to south.","descCs":"Laguna Cochicó patří k soustavě jezer na západě provincie Buenos Aires. Když stoupne hladina, může voda z plání u města Guaminí přetékat mezi sousedními jezery. Vyznačené povodí měří od západu k východu zhruba 31 kilometrů a od severu k jihu 67 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guamin%C3%AD_Partido"},
  "inland-td-00bba06cd80461ea":{"desc":"The town of Guaminí stands on the shore of Laguna del Monte in Argentina. This lake occupies a central position in a chain of shallow basins that lead west toward Lake Epecuén. The basin spans about 54 km from west to east and 110 km from north to south.","descCs":"Na břehu jezera Laguna del Monte v Argentině stojí město Guaminí. Jezero leží ve střední části řetězce mělkých pánví, který pokračuje na západ směrem k jezeru Epecuén. Povodí měří od západu k východu přibližně 54 kilometrů a od severu k jihu 110 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guamin%C3%AD"},
  "inland-td-d0a89cb5fd7746c1":{"desc":"Lago del Venado lies west of Guaminí in the Argentine Pampas. It forms one link in a chain of low lake basins between Laguna del Monte and the saltier waters of Epecuén. The mapped basin spans roughly 76 km from north to south and 41 km from west to east.","descCs":"Lago del Venado leží západně od města Guaminí v argentinské pampě. Tvoří jeden z článků řetězce jezerních pánví mezi Lagunou del Monte a slanějšími vodami jezera Epecuén. Povodí měří od severu k jihu zhruba 76 kilometrů a od západu k východu 41 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guamin%C3%AD_Partido"},
  "inland-td-c7f580a8e48934f0":{"desc":"The saline waters of Lake Epecuén once attracted visitors to a lakeside resort in Argentina. In 1985 rising water breached the defences of Villa Epecuén and flooded the town. The catchment spans about 85 km from north to south and 79 km from west to east.","descCs":"Slané vody jezera Epecuén v Argentině kdysi přitahovaly návštěvníky do lázní na břehu. Roku 1985 stoupající voda protrhla ochrannou hráz a zaplavila městečko Villa Epecuén. Vyznačené povodí měří od severu k jihu přibližně 85 km a od západu k východu 79 km.","urlwiki":"https://en.wikipedia.org/wiki/Villa_Epecu%C3%A9n"},
  "inland-td-5485c76eb8f57326":{"desc":"In the dry west of La Pampa Province in Argentina, occasional runoff reaches Salina Agua Perra. Water spreads thinly over the basin floor and leaves dissolved salts behind as it evaporates. The mapped basin stretches about 53 kilometres from west to east.","descCs":"Na suchém západě argentinské provincie La Pampa stéká po občasných deštích voda do Salina Agua Perra. Rozlévá se v tenké vrstvě po dně pánve a po odpaření zůstávají na povrchu soli. Povodí vyznačené na mapě měří od západu k východu přibližně 53 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/La_Pampa_Province"},
  "inland-td-17293d8e5381eafe":{"desc":"Laguna Pincén collects local runoff near the eastern edge of Argentina’s La Pampa Province. In this gently rolling country, shallow depressions hold water long after streams stop flowing. The mapped basin stretches roughly 96 kilometres from west to east.","descCs":"Laguna Pincén zachycuje vodu při východním okraji argentinské provincie La Pampa. V mírně zvlněné krajině zůstává voda v mělkých sníženinách ještě dlouho poté, co potoky vyschnou. Povodí vyznačené na mapě měří od západu k východu přibližně 96 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/La_Pampa_Province"},
  "inland-td-ce06585bdf73bd93":{"desc":"Laguna Chasicó occupies a depression below sea level in southern Buenos Aires Province. Water from the Chasicó stream ends in the lake despite the short distance to the Atlantic coast. The basin covers roughly 4,484 km² and spans 110 km from west to east.","descCs":"Jezero Chasicó vyplňuje sníženinu pod úrovní moře na jihu provincie Buenos Aires. Přestože je pobřeží Atlantiku blízko, voda ze stejnojmenné říčky končí v jezeře. Povodí vyznačené na mapě má rozlohu asi 4 484 km² a od západu k východu měří 110 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Buenos_Aires_Province"},
  "inland-td-007f612bf76a0fdc":{"desc":"Lake Ghio lies east of the Andes in Argentina’s Santa Cruz Province. The mountains intercept much of the moisture from the Pacific, leaving a dry steppe around the lake. The mapped basin spans roughly 34 km from west to east and 38 km from north to south.","descCs":"Jezero Ghio leží východně od And v argentinské provincii Santa Cruz. Hory zachytí většinu vláhy přicházející od Tichého oceánu, a tak jezero obklopuje suchá patagonská step. Povodí měří od západu k východu asi 34 kilometrů a od severu k jihu 38 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Santa_Cruz_Province%2C_Argentina"},
  "inland-td-6826d7491d9b9d3b":{"desc":"Water from the Bolivian Altiplano collects on the world’s largest salt flat. During the wet season a shallow sheet of water covers the salt crust of Salar de Uyuni and reflects the sky. The basin covers about 47,218 km² and spans 350 km from north to south.","descCs":"Voda z bolivijského Altiplana se sbírá na největší solné pláni světa. V období dešťů pokrývá solnou krustu Salar de Uyuni mělká vrstva vody, v níž se zrcadlí obloha. Povodí vyznačené na mapě má rozlohu asi 47 218 km² a od severu k jihu měří 350 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Salar_de_Uyuni"},
  "inland-td-b5020a8bf97575cb":{"desc":"Laguna de los Pozuelos is a shallow salt lake high in the Andes of northern Argentina. Streams from the surrounding slopes feed a protected wetland where three species of flamingo gather. The basin covers about 3,922 km² and spans 115 km from north to south.","descCs":"Laguna de los Pozuelos je mělké slané jezero vysoko v Andách na severu Argentiny. Potoky z okolních svahů napájejí chráněný mokřad, kde se shromažďují tři druhy plameňáků. Vyznačené povodí má rozlohu zhruba 3 922 km² a od severu k jihu měří 115 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Laguna_de_los_Pozuelos_Natural_Monument"},
  "inland-td-20a66cdc4fe68615":{"desc":"Laguna de Guayatayoc lies near the Salinas Grandes of Jujuy in northwestern Argentina. Summer rains bring water to the high plateau, expanding the shallow lake across saline flats. The mapped catchment stretches roughly 255 kilometres from north to south.","descCs":"Laguna de Guayatayoc leží u solné pláně Salinas Grandes v provincii Jujuy na severozápadě Argentiny. Letní deště přinášejí na náhorní plošinu vodu a mělké jezero se rozlévá po zasolené půdě. Povodí vyznačené na mapě měří od severu k jihu přibližně 255 km.","urlwiki":"https://en.wikipedia.org/wiki/Laguna_de_Guayatayoc"},
  "inland-td-59c8107c9b8cd52e":{"desc":"The Olaroz salt flat sits in a high Andean basin in Argentina’s Jujuy Province. Water draining from the surrounding mountains carries minerals that accumulate in lithium-rich brines. The basin spans about 175 km from north to south and 60 km from west to east.","descCs":"Solná pláň Olaroz leží vysoko v Andách v argentinské provincii Jujuy. Voda stékající z okolních hor přináší minerální látky, které se hromadí v solankách bohatých na lithium. Vyznačené povodí měří od severu k jihu zhruba 175 km a od západu k východu 60 km.","urlwiki":"https://en.wikipedia.org/wiki/Jujuy_Province"},
  "inland-td-565a28af17825e93":{"desc":"The Valcheta stream emerges from the Somuncurá Plateau in Argentine Patagonia. Springs sustain a green strip of vegetation through dry country around the town of Valcheta in Río Negro. The catchment covers about 2,471 km² and spans 77 km from west to east.","descCs":"Potok Valcheta vytéká z plošiny Somuncurá v argentinské Patagonii. Prameny udržují zelený pás vegetace uprostřed suché krajiny kolem města Valcheta v provincii Río Negro. Vyznačené povodí má rozlohu zhruba 2 471 km² a od západu k východu měří 77 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Valcheta"},
  "inland-td-969f2102dffbb934":{"desc":"The Aguanaval flows north from Zacatecas into the dry interior of Mexico. Farmers divert much of its water to irrigate fields in the Laguna region, where the river once fed shallow lakes. The catchment spans approximately 240 kilometres from west to east.","descCs":"Aguanaval teče ze státu Zacatecas na sever do suchého vnitrozemí Mexika. Velkou část vody využívají zemědělci k zavlažování polí v oblasti La Laguna, kde řeka dříve napájela mělká jezera. Od západu k východu měří povodí vyznačené na mapě přibližně 240 km.","urlwiki":"https://en.wikipedia.org/wiki/Aguanaval_River"},
  "inland-td-4efffe8f38781c4d":{"desc":"The highlighted basin lies in Rush Valley south of Stockton in western Utah. Runoff from the surrounding mountain ranges collects in shallow, saline Rush Lake in Tooele County. The basin spans roughly 39 km from west to east and 64 km from north to south.","descCs":"Vyznačená pánev leží v údolí Rush jižně od města Stockton na západě Utahu. Voda z okolních horských pásem se sbírá v mělkém slaném jezeře Rush v okrese Tooele. Vyznačené povodí měří od západu k východu zhruba 39 kilometrů a od severu k jihu 64 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Rush_Lake_(Tooele_County%2C_Utah)"},
  "inland-td-154663ff83246f7a":{"desc":"In the desert of Coahuila, Mexico, groundwater rises through springs in the Cuatro Ciénegas basin. Pools separated by dry ground support fish and other species found nowhere else. The basin spans about 72 km from west to east and 73 km from north to south.","descCs":"V poušti mexického státu Coahuila vyvěrá podzemní voda v pramenech pánve Cuatro Ciénegas. V tůních oddělených suchou zemí žijí ryby a další druhy, které se jinde na světě nevyskytují. Povodí měří od západu k východu zhruba 72 km a od severu k jihu 73 km.","urlwiki":"https://en.wikipedia.org/wiki/Cuatro_Ci%C3%A9negas"},
  "inland-td-e8885c16e299ac20":{"desc":"The Sandia basin lies in the dry highlands of southern Nuevo León in Mexico. Streams descending from the Sierra Madre Oriental lose water in gravel and sand as they reach the valley floor. The basin covers about 3,517 km² and spans 125 km from north to south.","descCs":"Pánev Sandia leží v suché vysočině na jihu mexického státu Nuevo León. Potoky sestupující z pohoří Sierra Madre Oriental ztrácejí vodu v nánosech štěrku a písku na dně údolí. Vyznačené povodí má rozlohu asi 3 517 km² a od severu k jihu měří 125 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Nuevo_Le%C3%B3n"},
  "inland-td-04f9a1f08e288c55":{"desc":"The Casas Grandes River descends from the Sierra Madre Occidental in northern Mexico. Its course through Chihuahua leads to Lake Guzmán, a shallow lake that can disappear during drought. The basin covers about 17,451 km² and spans 250 km from north to south.","descCs":"Řeka Casas Grandes sestupuje z pohoří Sierra Madre Occidental na severu Mexika. Státem Chihuahua míří k mělkému jezeru Guzmán, které může v době sucha zcela vyschnout. Vyznačené povodí má rozlohu přibližně 17 451 km² a od severu k jihu měří 250 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Casas_Grandes_River"},
  "inland-td-4d27e476284a10d4":{"desc":"The Río Grande de Morelia flows through the city of Morelia to Lake Cuitzeo in central Mexico. The lake is so shallow that dry years can leave much of its western bed exposed. The catchment spans about 79 km from north to south and 94 km from west to east.","descCs":"Río Grande de Morelia protéká městem Morelia a ústí do jezera Cuitzeo ve středním Mexiku. Jezero je tak mělké, že za suchých let zůstává velká část jeho západního dna odkrytá. Vyznačené povodí měří od severu k jihu zhruba 79 km a od západu k východu 94 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Cuitzeo"},
  "inland-td-e47679687eea77bf":{"desc":"The Amargosa River makes a wide loop through Nevada and California before ending in Death Valley. Rare floods can form a temporary lake on the salt flats of Badwater Basin below sea level. The basin covers about 21,179 km² and spans 200 km from west to east.","descCs":"Řeka Amargosa opisuje velký oblouk Nevadou a Kalifornií a končí v Údolí smrti. Vzácné povodně vytvářejí na solné pláni Badwater pod úrovní moře dočasné jezero. Povodí vyznačené na mapě má rozlohu zhruba 21 179 km² a od západu k východu měří 200 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Death_Valley"},
  "inland-td-223e8a13a320be1b":{"desc":"The Carmen River drains part of Chihuahua in northern Mexico. It belongs to the Guzmán system, a group of inland basins shared by Mexico and the southwestern United States. The catchment spans about 240 km from west to east and 470 km from north to south.","descCs":"Řeka Carmen odvodňuje část státu Chihuahua na severu Mexika. Patří k soustavě Guzmán, skupině bezodtokých pánví na pomezí Mexika a jihozápadu Spojených států. Vyznačené povodí měří od západu k východu zhruba 240 kilometrů a od severu k jihu 470 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guzm%C3%A1n_Basin"},
  "inland-td-de955d5f3f274b50":{"desc":"The Humboldt River winds west across northern Nevada between desert mountain ranges. It ends in the Humboldt Sink, where water evaporates or seeps into the ground beyond Lovelock. The basin spans about 450 km from west to east and 390 km from north to south.","descCs":"Humboldt se klikatí k západu mezi pouštními horskými pásmy severní Nevady. Za městem Lovelock končí v pánvi Humboldt Sink, kde se voda odpařuje nebo vsakuje do země. Povodí měří od západu k východu přibližně 450 kilometrů a od severu k jihu 390 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Humboldt_River"},
  "inland-td-8b84adb8d9dd1b50":{"desc":"The Nazas rises in the mountains of Durango and flows east into Mexico’s Laguna region. Dams store water for farms around Torreón, reducing the flow that once reached Lake Mayrán. The basin spans about 475 km from west to east and 280 km from north to south.","descCs":"Nazas pramení v horách státu Durango a teče na východ do mexické oblasti La Laguna. Přehrady zadržují vodu pro pole kolem Torreónu a do někdejšího jezera Mayrán jí přitéká méně. Území na mapě měří od západu k východu asi 475 km a od severu k jihu 280 km.","urlwiki":"https://en.wikipedia.org/wiki/Nazas_River"},
  "inland-td-59454430d7e049c7":{"desc":"The Santa María River ends in a lake of the same name in Chihuahua. Together with the Casas Grandes and Carmen rivers it drains the Mexican part of the closed Guzmán Basin. The catchment spans about 290 km from north to south and 82 km from west to east.","descCs":"Řeka Santa María končí ve stejnojmenném jezeře ve státě Chihuahua. Spolu s řekami Casas Grandes a Carmen odvodňuje mexickou část bezodtoké soustavy pánví Guzmán. Vyznačené povodí měří od severu k jihu asi 290 kilometrů a od západu k východu 82 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Guzm%C3%A1n_Basin"},
  "inland-td-2cf0c28e7df8d2a0":{"desc":"A ring of mountains once kept water in a chain of lakes beneath modern Mexico City. Engineers cut tunnels through the divide to carry floodwater out of the naturally closed Valley of Mexico. The mapped catchment stretches roughly 135 km from west to east.","descCs":"Věnec hor kdysi zadržoval vodu v soustavě jezer pod dnešním městem Mexikem. Aby odvedli povodňovou vodu z přirozeně uzavřeného Mexického údolí, prorazili lidé tunely pod rozvodím. Povodí vyznačené na mapě měří od západu k východu přibližně 135 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Valley_of_Mexico"},
  "inland-td-4dc42015fcc32323":{"desc":"Snowmelt from the Sierra Nevada feeds the two forks of the Walker River. They meet in Nevada and flow toward Walker Lake, where falling water levels have increased the concentration of salts. The basin stretches roughly 135 kilometres from north to south.","descCs":"Tající sníh ze Sierry Nevady napájí dvě větve řeky Walker. V Nevadě se spojují a míří k jezeru Walker, v němž s poklesem hladiny vzrostla koncentrace solí. Vyznačené povodí měří od severu k jihu přibližně 135 kilometrů a od západu k východu 115 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Walker_River"},
  "inland-td-e0833c35db9004e0":{"desc":"Seasonal floods rush down Wadi Adhanah from the Yemeni highlands toward the desert. At Marib an ancient dam diverted this water into canals that irrigated fields on both sides of the valley. The mapped catchment stretches roughly 320 km from west to east.","descCs":"Sezonní povodně přivádějí vodu z jemenských hor údolím Adhana k poušti. U města Marib ji starověká přehrada rozváděla do kanálů, které zavlažovaly pole po obou stranách údolí. Povodí vyznačené na mapě měří od západu k východu přibližně 320 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Wadi_Dhana"},
  "inland-td-876519681d8a5559":{"desc":"Around Bajestan in northeastern Iran, short streams carry runoff from rocky slopes down to a desert plain. In the lowest depressions evaporation leaves a pale crust of salt on the ground. The basin stretches approximately 265 kilometres from west to east.","descCs":"V okolí města Badžestán na severovýchodě Íránu přivádějí krátké potoky vodu ze skalnatých svahů na pouštní pláň. V nejnižších místech zůstává po odpaření vody světlá solná krusta. Povodí vyznačené na mapě měří od západu k východu přibližně 265 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bajestan"},
  "inland-td-51e435fce69b59d5":{"desc":"Lake Burdur fills a tectonic depression in southwestern Turkey. Streams and groundwater supply the lake, but no river carries its water away. Salts accumulate as water evaporates. The basin spans about 71 km from west to east and 100 km from north to south.","descCs":"Jezero Burdur vyplňuje tektonickou sníženinu v jihozápadním Turecku. Zásobují ho potoky a podzemní voda. Z jezera nevytéká žádná řeka a při odpařování vody se v něm hromadí soli. Území na mapě měří od západu k východu asi 71 km a od severu k jihu 100 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Burdur"},
  "inland-td-4f8ee572d3ed9938":{"desc":"Runoff from the mountains of northern Iran spreads over the floor of Dasht-e Kavir. A hard salt crust can hide soft mud left by shallow pools that formed during winter rains. The basin spans roughly 445 km from west to east and 405 km from north to south.","descCs":"Voda z hor na severu Íránu se rozlévá po dně pouště Dašte Kavír. Pod tvrdou solnou krustou se může skrývat měkké bahno po mělkých jezírkách vzniklých za zimních dešťů. Povodí vyznačené na mapě měří od západu k východu asi 445 km a od severu k jihu 405 km.","urlwiki":"https://en.wikipedia.org/wiki/Dasht-e_Kavir"},
  "inland-td-8a0f18b0000dd41d":{"desc":"This southern part of the Lut region lies in southeastern Iran. Brief floods carry sand and silt out of mountain valleys, spreading the sediment in broad fans along the desert margin. The basin covers about 69,709 km² and spans 335 km from north to south.","descCs":"Jižní část oblasti Lút leží na jihovýchodě Íránu. Krátké povodně vynášejí z horských údolí písek a jemný kal, které se ukládají do širokých vějířů na okraji pouště. Povodí vyznačené na mapě má rozlohu asi 69 709 km² a od severu k jihu měří 335 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lut_Desert"},
  "inland-td-453c94dcd42b024a":{"desc":"The Jordan flows south through the Sea of Galilee to the Dead Sea. In this deep rift below sea level, evaporation concentrates salts in the lake and exposes new shoreline as inflow declines. The mapped basin spans roughly 225 kilometres from west to east.","descCs":"Jordán teče na jih přes Galilejské jezero do Mrtvého moře. V hluboké příkopové propadlině pod úrovní oceánu se odpařováním koncentrují soli a při poklesu přítoku se odkrývá dno. Od západu k východu měří povodí vyznačené na mapě přibližně 225 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Dead_Sea"},
  "inland-td-495336f5c97c5a76":{"desc":"The Zayandeh Rud flows east from the Zagros through Isfahan toward the Gavkhouni wetland. Irrigation and water supply for towns often leave the riverbed dry before it reaches the marsh. The mapped catchment stretches about 315 kilometres from west to east.","descCs":"Zájande rúd teče ze Zagrosu přes Isfahán na východ k mokřadu Gávchúní. Odběry pro zavlažování i zásobování měst často způsobují, že řeka vyschne ještě před vstupem do mokřadu. Povodí vyznačené na mapě měří od západu k východu přibližně 315 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Zayanderud"},
  "inland-td-a8f99729e40d7f61":{"desc":"The Kal-e Shur carries salty water into the northern Lut Desert of Iran. As the stream crosses the desert floor, evaporation concentrates the brine and leaves salt along its winding channel. The basin covers about 71,382 km² and spans 350 km from west to east.","descCs":"Kal-e Šúr přivádí slanou vodu do severní části íránské pouště Lút. Při průtoku pouští se voda odpařuje, solanka houstne a podél klikatého koryta se ukládá sůl. Povodí vyznačené na mapě má rozlohu zhruba 71 382 km² a od západu k východu měří 350 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lut_Desert"},
  "inland-td-b0e9e69876e6ec5c":{"desc":"On the Iranian Plateau northwest of Kerman, mountain runoff feeds small closed basins. Some of the water sinks into gravel at the foot of the hills and replenishes underground reserves. The basin covers about 20,703 km² and spans 250 km from west to east.","descCs":"Na Íránské vysočině severozápadně od Kermánu napájí voda z hor malé uzavřené pánve. Část vody se vsakuje do štěrkových nánosů na úpatí hor a doplňuje podzemní zásoby. Povodí vyznačené na mapě má rozlohu zhruba 20 703 km² a od západu k východu měří 250 km.","urlwiki":"https://en.wikipedia.org/wiki/Iranian_plateau"},
  "inland-td-f0ad4a6f1ead4ddf":{"desc":"Between the dunes and wind-carved ridges of Iran’s Lut Desert, dry channels record rare floods. Water from the surrounding uplands gathers in hollows and evaporates in the intense heat. The mapped catchment stretches about 365 kilometres from west to east.","descCs":"Mezi dunami a větrem modelovanými hřbety íránské pouště Lút zůstávají po vzácných povodních suchá koryta. Voda z okolních vysočin se sbírá v prohlubních a v silném žáru se odpařuje. Povodí vyznačené na mapě měří od západu k východu přibližně 365 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lut_Desert"},
  "inland-td-d71a1a58d46db404":{"desc":"The Pishin Lora drains uplands around Quetta and Pishin in Pakistan. Its seasonal flow crosses into Afghanistan, where water spreads across the low ground of the Shorawak basin. The basin spans about 335 km from west to east and 255 km from north to south.","descCs":"Pišín Lóra odvodňuje vysočiny kolem měst Kvéta a Pišín v Pákistánu. Za dešťů překračuje hranici Afghánistánu, kde se voda rozlévá po nízko položeném dně pánve Šóravak. Povodí vyznačené na mapě měří od západu k východu asi 335 km a od severu k jihu 255 km.","urlwiki":"https://en.wikipedia.org/wiki/Pishin_District"},
  "inland-td-073327d7f000c135":{"desc":"The town of Sirjan lies among mountains in Iran’s Kerman Province. Streams spread across gravel fans on the valley floor, and the water that reaches the lowest ground collects on a salt flat. The catchment spans roughly 120 kilometres from north to south.","descCs":"Město Sírdžán leží mezi horami v íránské provincii Kermán. Potoky se rozlévají po štěrkových vějířích na dně údolí a voda, která doteče nejníže, se sbírá na solné pláni. Vyznačené povodí měří od severu k jihu přibližně 120 km a od západu k východu 145 km.","urlwiki":"https://en.wikipedia.org/wiki/Sirjan"},
  "inland-td-21e54e948366fca1":{"desc":"The Sistan Basin straddles Afghanistan and Iran. Water from the Helmand and neighbouring rivers fills the Hamun lakes, whose reed beds can give way to bare ground during long droughts. The basin covers about 65,585 km² and spans 425 km from north to south.","descCs":"Sístánská pánev leží na pomezí Afghánistánu a Íránu. Voda z Hílmandu a okolních řek plní jezera Hámún, kde se při dlouhém suchu mohou rákosiny změnit v holou vyschlou pláň. Povodí vyznačené na mapě má rozlohu asi 65 585 km² a od severu k jihu měří 425 km.","urlwiki":"https://en.wikipedia.org/wiki/Sistan_Basin"},
  "inland-td-ee070f37987607d3":{"desc":"Lake Tuz occupies a shallow depression on the central Anatolian Plateau in Turkey. Water spreads over the basin in winter, but summer evaporation exposes a white salt crust across much of the lake. The catchment stretches roughly 230 km from west to east.","descCs":"Jezero Tuz leží v mělké sníženině uprostřed Anatolské plošiny v Turecku. V zimě se voda rozlévá po dně pánve a v létě výpar odhaluje na velké části jezera bílou solnou krustu. Povodí vyznačené na mapě měří od západu k východu přibližně 230 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Tuz"},
  "inland-td-1d319b8341503d60":{"desc":"Lava from Nemrut volcano blocked an ancient outlet of Lake Van in eastern Turkey. Rivers still carry water and minerals down from the mountains, feeding a lake rich in dissolved soda. The basin covers roughly 17,059 km² and spans 190 km from west to east.","descCs":"Láva ze sopky Nemrut přehradila dávný odtok z jezera Van na východě Turecka. Řeky dál přinášejí z okolních hor vodu a minerální látky do jezera bohatého na rozpuštěnou sodu. Území na mapě má rozlohu asi 17 059 km² a od západu k východu měří 190 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Van"},
  "inland-td-356cff67c180bac5":{"desc":"Wadi ad-Dawasir runs from the southwestern highlands of Saudi Arabia toward the Empty Quarter. Floods occasionally fill its dry channels, while farms along the valley rely on groundwater. The basin covers about 134,421 km² and spans 975 km from west to east.","descCs":"Vádí ad-Davásir vede z hor jihozápadní Saúdské Arábie k poušti Rub al-Chálí. Suchá koryta občas zaplní povodně, ale zemědělství v údolí závisí na podzemní vodě. Povodí vyznačené na mapě má rozlohu asi 134 421 km² a od západu k východu měří 975 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Wadi_ad-Dawasir"},
  "inland-td-323eb5f6685231d4":{"desc":"Wadi Muqayleet lies in the dry interior west of Oman’s Hajar Mountains. Storm runoff leaves the rocky slopes and spreads onto gravel plains where much of the flow seeps underground. The basin spans about 175 km from west to east and 75 km from north to south.","descCs":"Vádí Muqayleet leží v suchém vnitrozemí západně od ománského pohoří Hadžar. Po bouřkách stéká voda ze skalnatých svahů na štěrkové pláně, kde se velká část vsákne do podloží. Vyznačené povodí měří od západu k východu zhruba 175 km a od severu k jihu 75 km.","urlwiki":"https://en.wikipedia.org/wiki/Oman"},
  "inland-td-80b3135a10e34ba9":{"desc":"The Zarrineh rises in the mountains of northwestern Iran and flows north toward Lake Urmia. The river supplies irrigation water along its course and feeds the southern shore of the salt lake. The catchment spans roughly 310 kilometres from north to south.","descCs":"Řeka Zarríne pramení v horách severozápadního Íránu a míří na sever k Urmijskému jezeru. Po cestě zásobuje vodou zavlažovací soustavy a ústí při jižním břehu slaného jezera. Vyznačené povodí měří od severu k jihu zhruba 310 km a od západu k východu 325 km.","urlwiki":"https://en.wikipedia.org/wiki/Zarrineh_River"},
  "inland-td-0c463a58e8e14e00":{"desc":"Mailmans Creek lies on the Riverina plains of southwestern New South Wales. Rainfall on the gently sloping farmland follows shallow channels and collects in low patches between fields. The catchment covers about 794 km² and spans 55 km from north to south.","descCs":"Mailmans Creek leží na pláních oblasti Riverina na jihozápadě Nového Jižního Walesu. Dešťová voda z mírně skloněné zemědělské krajiny teče mělkými koryty do sníženin mezi poli. Povodí vyznačené na mapě má rozlohu asi 794 km² a od severu k jihu měří 55 km.","urlwiki":"https://en.wikipedia.org/wiki/Riverina"},
  "inland-td-b44bf4bc8a160f84":{"desc":"The Lake Carnanto catchment lies in the dry country north of Broken Hill in western New South Wales. Short downpours can send water through sandy channels that otherwise remain dry for months. The catchment stretches about 33 kilometres from west to east.","descCs":"Povodí jezera Carnanto leží v suché krajině severně od Broken Hill na západě Nového Jižního Walesu. Krátké lijáky rozvodní písečná koryta, která jinak zůstávají celé měsíce suchá. Povodí vyznačené na mapě měří od západu k východu přibližně 33 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Broken_Hill"},
  "inland-td-1a0c23ca01dd1483":{"desc":"Lake Bringalbert is one of many shallow lakes in the West Wimmera district of Victoria. Winter rainfall replenishes the lake, while hot summers can expose wide stretches of its bed. The basin spans about 30 km from north to south and 22 km from west to east.","descCs":"Bringalbert patří k mnoha mělkým jezerům v oblasti West Wimmera na západě Viktorie. Zimní srážky doplňují zásoby vody a za horkého léta se mohou odkrýt rozsáhlé části dna. Vyznačené povodí měří od severu k jihu přibližně 30 km a od západu k východu 22 km.","urlwiki":"https://en.wikipedia.org/wiki/West_Wimmera_Shire"},
  "inland-td-d3469f4b5587de9b":{"desc":"Lake Arthur lies in the arid belt of salt lakes north of the Flinders Ranges in South Australia. Water from scattered storms runs along dry creeks and spreads across the nearly level plains. The mapped catchment spans about 25 kilometres from west to east.","descCs":"Jezero Arthur leží v suchém pásmu solných jezer severně od Flindersova pohoří v Jižní Austrálii. Voda z místních bouřek stéká suchými koryty a rozlévá se po téměř rovných pláních. Od západu k východu měří povodí vyznačené na mapě přibližně 25 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Frome"},
  "inland-td-11b46362f280cddc":{"desc":"Four Mile Swamp occupies a low point in the interior of South Australia. After heavy rain, water drains off the surrounding stony plains and remains in shallow pools until they dry out. The mapped catchment stretches about 57 kilometres from west to east.","descCs":"Four Mile Swamp vyplňuje sníženinu ve vnitrozemí Jižní Austrálie. Po silných deštích přitéká voda z okolních kamenitých plání a zůstává v mělkých tůních, dokud znovu nevyschnou. Povodí vyznačené na mapě měří od západu k východu přibližně 57 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/South_Australia"},
  "inland-td-4b82ed8140465348":{"desc":"Watchie Swamp lies southwest of Lake Eyre in the dry interior of South Australia. Local runoff gathers in a separate depression, so rain can fill this wetland even when the great lake is dry. The mapped catchment stretches roughly 32 km from west to east.","descCs":"Watchie Swamp leží jihozápadně od Eyreova jezera ve vnitrozemí Jižní Austrálie. Místní voda se sbírá v samostatné sníženině, takže déšť může naplnit mokřad i při suchém dně velkého jezera. Povodí vyznačené na mapě měří od západu k východu přibližně 32 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Eyre"},
  "inland-td-7b4fb4bfe83b6c6a":{"desc":"Lake Buchanan is a shallow salt lake near Pentland in northern Queensland. Rain falling within its closed catchment can cover the flat bed with water, leaving salt behind in the dry season. The basin covers about 2,675 km² and spans 83 km from north to south.","descCs":"Buchanan je mělké slané jezero u Pentlandu na severu Queenslandu. Déšť v jeho uzavřeném povodí může zaplavit ploché dno, na kterém po odpaření vody v období sucha zůstává sůl. Vyznačené povodí má rozlohu asi 2 675 km² a od severu k jihu měří 83 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Buchanan_(Queensland)"},
  "inland-td-cc40513bff5813c8":{"desc":"Trial Well lies in the limestone country of the Nullarbor Plain. Rain can disappear into cracks and sinkholes in the rock, so few channels on this almost treeless plain carry water far. The basin covers about 3,057 km² and spans 83 km from north to south.","descCs":"Trial Well leží ve vápencové krajině planiny Nullarbor. Déšť se ztrácí v puklinách a závrtech, takže jen málo koryt na této téměř bezlesé pláni odvádí vodu na větší vzdálenost. Vyznačené povodí má rozlohu přibližně 3 057 km² a od severu k jihu měří 83 km.","urlwiki":"https://en.wikipedia.org/wiki/Nullarbor_Plain"},
  "inland-td-6e375e8734dce6fa":{"desc":"Cogie Creek drains low ground near the lower Lachlan River in New South Wales. Floodwater on the flat plains can leave the main channels and collect in wetland depressions. The catchment spans roughly 26 km from north to south and 18 km from west to east.","descCs":"Cogie Creek odvodňuje nížinu u dolního toku řeky Lachlan v Novém Jižním Walesu. Při povodních se voda na rovinatých pláních vylévá z hlavních koryt a sbírá se v mokřadních sníženinách. Povodí měří od severu k jihu zhruba 26 km a od západu k východu 18 km.","urlwiki":"https://en.wikipedia.org/wiki/Lachlan_River"},
  "inland-td-8c09f14b0f425ce5":{"desc":"Lake Brewster stores water diverted from the Lachlan River in New South Wales. Shallow wetlands around the storage basin provide breeding grounds for large colonies of Australian pelicans. The basin covers about 431 km² and spans 35 km from west to east.","descCs":"Jezero Brewster zadržuje vodu přiváděnou z řeky Lachlan v Novém Jižním Walesu. Mělké mokřady kolem nádrže poskytují hnízdiště početným koloniím australských pelikánů. Povodí vyznačené na mapě má rozlohu asi 431 km² a od západu k východu měří 35 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Brewster"},
  "inland-td-1dfdefa446e3c77f":{"desc":"Red Creek lies east of the Mount Lofty Ranges in South Australia. The hills intercept moist air arriving from the west, leaving the plains on this side with less rain and intermittent streams. The basin covers about 607 km² and spans 34 km from west to east.","descCs":"Red Creek leží východně od pohoří Mount Lofty v Jižní Austrálii. Hory zachytí vlhký vzduch přicházející od západu, takže na pláních za nimi méně prší a potoky tečou jen občas. Vyznačené povodí má rozlohu přibližně 607 km² a od západu k východu měří 34 km.","urlwiki":"https://en.wikipedia.org/wiki/Mount_Lofty_Ranges"},
  "inland-td-b1563cfffb1741bd":{"desc":"Lake Arawak lies among the low sandy ridges of the Mallee in northwestern Victoria. Water collects in hollows between old dunes where the slopes are too gentle for a large river to form. The mapped catchment stretches about 16 kilometres from west to east.","descCs":"Jezero Arawak leží mezi nízkými písečnými hřbety oblasti Mallee na severozápadě Viktorie. Voda se sbírá mezi starými dunami, kde je sklon terénu příliš malý pro vznik větší řeky. Povodí vyznačené na mapě měří od západu k východu přibližně 16 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Mallee_(Victoria)"},
  "inland-td-25543995e0e9f7b8":{"desc":"Lake George lies northeast of Canberra in New South Wales. A ridge blocks drainage to the west, so the lake expands after wet years and sometimes disappears entirely during drought. The basin spans about 21 km from west to east and 68 km from north to south.","descCs":"Jezero George leží severovýchodně od Canberry v Novém Jižním Walesu. Hřbet na západě brání odtoku, a tak se jezero po deštivých letech zvětšuje a při suchu někdy zcela zmizí. Vyznačené povodí měří od západu k východu zhruba 21 km a od severu k jihu 68 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_George_(New_South_Wales)"},
  "inland-td-774e3a554f3b48da":{"desc":"Boree Creek crosses the grain and sheep country of the Riverina in New South Wales. On the flat land around the town of the same name, floodwater spreads into shallow depressions. The basin spans about 43 km from west to east and 40 km from north to south.","descCs":"Boree Creek protéká obilnářskou a pasteveckou oblastí Riverina v Novém Jižním Walesu. Na rovinách kolem stejnojmenného městečka se povodňová voda rozlévá do mělkých sníženin. Vyznačené povodí měří od západu k východu zhruba 43 km a od severu k jihu 40 km.","urlwiki":"https://en.wikipedia.org/wiki/Boree_Creek"},
  "inland-td-9d530de80bf29306":{"desc":"Tyrrell Creek brings water to Lake Tyrrell in the dry Mallee region of Victoria. A thin layer of water can turn the salt flat into a mirror before evaporation exposes the crust again. The basin covers about 2,710 km² and spans 120 km from north to south.","descCs":"Potok Tyrrell přivádí vodu do stejnojmenného jezera v suché oblasti Mallee ve Viktorii. Tenká vrstva vody promění solnou pláň v zrcadlo, než výpar opět odhalí slanou krustu. Povodí vyznačené na mapě má rozlohu asi 2 710 km² a od severu k jihu měří 120 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Tyrrell"},
  "inland-td-cf40d862436658b5":{"desc":"The Wimmera River ends in Lake Hindmarsh in western Victoria. When the lake fills, water spills through Outlet Creek toward Lake Albacutya, the next basin in the chain. The basin spans approximately 215 km from north to south and 150 km from west to east.","descCs":"Řeka Wimmera ústí do jezera Hindmarsh na západě Viktorie. Když se jezero naplní, voda přetéká korytem Outlet Creek do další pánve v řetězci, kde leží jezero Albacutya. Povodí vyznačené na mapě měří od severu k jihu asi 215 km a od západu k východu 150 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Hindmarsh"},
  "inland-td-582db8ffd591bace":{"desc":"Lake Boga lies just south of Swan Hill in northern Victoria. Channels connect the lake to the managed water system of the Murray floodplain, allowing water to be stored for later use. The catchment covers roughly 66 km² and spans 5.2 km from west to east.","descCs":"Jezero Boga leží jižně od města Swan Hill na severu Viktorie. Kanály je propojují s vodohospodářskou soustavou v nivě řeky Murray a umožňují uchovávat vodu pro pozdější využití. Vyznačené povodí má rozlohu zhruba 66 km² a od západu k východu měří 5,2 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Boga"},
  "inland-td-c97c8d5b4096649d":{"desc":"Round Lake lies west of Lake Boga on the Murray plains of northern Victoria. A short distance separates these lakes, yet each occupies its own shallow hollow in the floodplain. The basin spans roughly 21 km from north to south and 17 km from west to east.","descCs":"Round Lake leží západně od jezera Boga na pláních řeky Murray na severu Viktorie. Obě jezera dělí jen malá vzdálenost, ale každé vyplňuje vlastní mělkou sníženinu v říční nivě. Vyznačené povodí měří od severu k jihu asi 21 km a od západu k východu 17 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Boga%2C_Victoria"},
  "inland-td-34826f82dcd5a93f":{"desc":"The Barraport catchment lies north of Boort in the Loddon district of Victoria. Runoff from the gently rolling farmland gathers in shallow lakes and marshes among the fields. The catchment spans about 12 km from west to east and 12 km from north to south.","descCs":"Povodí Barraport leží severně od města Boort v oblasti Loddon ve Viktorii. Voda z mírně zvlněné zemědělské krajiny se sbírá v mělkých jezerech a mokřadech mezi poli. Území na mapě měří od západu k východu asi 12 kilometrů a od severu k jihu 12 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Barraport%2C_Victoria"},
  "inland-td-bb5dda745b18816f":{"desc":"Cornella Creek carries runoff from hills in central Victoria toward Lake Cooper. After prolonged rain the lake spreads over low ground near the farming settlement of Cornella. The catchment spans about 16 km from west to east and 34 km from north to south.","descCs":"Cornella Creek odvádí vodu z kopců ve střední Viktorii směrem k jezeru Cooper. Po dlouhých deštích se jezero rozlévá po nížině u zemědělské osady Cornella. Povodí vyznačené na mapě měří od západu k východu asi 16 kilometrů a od severu k jihu 34 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Cornella%2C_Victoria"},
  "inland-td-7a9dbe57ad647649":{"desc":"Reedy Lake lies west of the Goulburn River near Nagambie in Victoria. Shallow hollows in this part of the plains collect water close to the channels of a major irrigation district. The basin spans about 17 km from west to east and 14 km from north to south.","descCs":"Reedy Lake leží západně od řeky Goulburn poblíž města Nagambie ve Viktorii. Mělké sníženiny na této pláni zachycují vodu v blízkosti kanálů rozsáhlé zavlažovací soustavy. Povodí měří od západu k východu zhruba 17 kilometrů a od severu k jihu 14 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Goulburn_River_(Victoria)"},
  "inland-td-ff6156468a80bfe9":{"desc":"Lochaber Swamp lies on South Australia’s Limestone Coast. Long ridges left by former shorelines divide the plain into shallow troughs where winter rainfall can collect for months. The basin spans about 38 km from north to south and 21 km from west to east.","descCs":"Lochaber Swamp leží v oblasti Limestone Coast v Jižní Austrálii. Dlouhé hřbety někdejšího mořského pobřeží dělí rovinu na mělké sníženiny, kde se zimní srážky drží po celé měsíce. Území na mapě měří od severu k jihu asi 38 km a od západu k východu 21 km.","urlwiki":"https://en.wikipedia.org/wiki/Limestone_Coast"},
  "inland-td-7c511b4cd0a71919":{"desc":"McCossiens Swamp is part of the lake and wetland country of West Wimmera in Victoria. Seasonal rain fills low hollows among sandy rises near the South Australian border. The mapped basin spans roughly 29 km from north to south and 21 km from west to east.","descCs":"McCossiens Swamp patří do oblasti jezer a mokřadů West Wimmera ve Viktorii. Sezonní déšť plní mělké sníženiny mezi písečnými návršími poblíž hranice s Jižní Austrálií. Povodí měří od severu k jihu přibližně 29 kilometrů a od západu k východu 21 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/West_Wimmera_Shire"},
  "inland-td-cec2a48383eadf95":{"desc":"Naracoorte Creek passes through the town of Naracoorte on South Australia’s Limestone Coast. Water also travels underground through fissures in the limestone that forms the nearby caves. The catchment covers about 920 km² and spans 53 km from west to east.","descCs":"Naracoorte Creek protéká stejnojmenným městem v oblasti Limestone Coast v Jižní Austrálii. Voda proudí i pod zemí puklinami ve vápenci, v němž vznikly nedaleké jeskyně. Vyznačené povodí má rozlohu přibližně 920 km² a od západu k východu měří 53 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Naracoorte%2C_South_Australia"},
  "inland-td-9e586141170316f3":{"desc":"Around Lucindale in southeastern South Australia, old coastal ridges interrupt the flow of water toward the sea. Drains now cross farmland that once held extensive seasonal swamps. The basin spans about 21 km from north to south and 18 km from west to east.","descCs":"Kolem města Lucindale na jihovýchodě Jižní Austrálie brání staré pobřežní hřbety odtoku vody k moři. Pole na místě někdejších sezonních mokřadů dnes protínají odvodňovací kanály. Vyznačené povodí měří od severu k jihu asi 21 km a od západu k východu 18 km.","urlwiki":"https://en.wikipedia.org/wiki/Lucindale%2C_South_Australia"},
  "inland-td-cbe70973627bd04e":{"desc":"Lake Wallace borders the town of Edenhope in western Victoria. Winter rains can restore open water to the lake after dry summers leave mudflats exposed around its shallow margins. The basin spans about 13 km from west to east and 15 km from north to south.","descCs":"Jezero Wallace sousedí s městem Edenhope na západě Viktorie. Po suchém létě, kdy se kolem mělkých břehů odkrývají bahnité pláně, mohou zimní deště jezero znovu naplnit. Povodí měří od západu k východu přibližně 13 kilometrů a od severu k jihu 15 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Edenhope%2C_Victoria"},
  "inland-td-05105de3633b1c68":{"desc":"Mosquito Creek crosses from Victoria into South Australia and supplies Bool Lagoon. Floods spread through reeds and open pools that provide nesting and feeding grounds for waterbirds. The mapped catchment stretches roughly 57 kilometres from west to east.","descCs":"Mosquito Creek překračuje hranici Viktorie s Jižní Austrálií a zásobuje vodou Bool Lagoon. Povodně zaplavují rákosiny a tůně, kde vodní ptáci nacházejí potravu i místa k hnízdění. Povodí vyznačené na mapě měří od západu k východu přibližně 57 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bool_Lagoon"},
  "inland-td-974c7b1c2955f4c9":{"desc":"Kearney Lake lies near Mount Gambier in the limestone country of South Australia. Rainwater seeps through porous rock, linking the water level in local hollows to the water table below. The mapped basin stretches roughly 23 kilometres from north to south.","descCs":"Jezero Kearney leží u Mount Gambier ve vápencové krajině Jižní Austrálie. Dešťová voda prosakuje propustnou horninou, a tak hladina v místních sníženinách závisí i na podzemní vodě. Povodí vyznačené na mapě měří od severu k jihu přibližně 23 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Limestone_Coast"},
  "inland-td-a43b67d2847f1a67":{"desc":"Blue Lake occupies a volcanic crater at Mount Gambier in South Australia. Groundwater feeds the lake through the surrounding limestone. Its colour changes from grey-blue in winter to vivid blue in summer. The basin stretches about 21 km from west to east.","descCs":"Modré jezero vyplňuje sopečný kráter u města Mount Gambier v Jižní Austrálii. Podzemní voda do něj přitéká okolním vápencem. Zimní šedomodrá barva se v létě mění v sytě modrou. Povodí vyznačené na mapě měří od západu k východu přibližně 21 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Blue_Lake_(South_Australia)"},
  "inland-td-b26cb6734639c1c9":{"desc":"Haunted Gully drains part of the volcanic plains of western Victoria. Old lava flows have blocked drainage paths across the region, leaving scattered lakes in the hollows between them. The catchment covers about 702 km² and spans 46 km from north to south.","descCs":"Haunted Gully odvodňuje část sopečných plání západní Viktorie. Staré lávové proudy zde přehradily cesty vodních toků a v prohlubních mezi nimi zůstala roztroušená jezera. Povodí vyznačené na mapě má rozlohu přibližně 702 km² a od severu k jihu měří 46 km.","urlwiki":"https://en.wikipedia.org/wiki/Western_District_(Victoria)"},
  "inland-td-ce82f944af2df4a1":{"desc":"Lake Colongulac lies north of Camperdown on Victoria’s volcanic plains. Rain and local streams supply the shallow salt lake, where summer evaporation can uncover broad muddy shores. The basin spans about 15 km from north to south and 14 km from west to east.","descCs":"Jezero Colongulac leží severně od Camperdownu na sopečných pláních Viktorie. Mělké slané jezero napájí déšť a místní potoky. Letní výpar odhaluje široké bahnité břehy. Povodí měří od severu k jihu přibližně 15 kilometrů a od západu k východu 14 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Camperdown%2C_Victoria"},
  "inland-td-ed6b30983d3e427e":{"desc":"Floods from Georgina River channels can fill Lake Machattie in western Queensland. As water spreads into neighbouring lakes and swamps, large flocks of waterbirds gather to breed. The basin spans about 56 km from north to south and 37 km from west to east.","descCs":"Záplavy v ramenech řeky Georgina mohou naplnit jezero Machattie na západě Queenslandu. Když se voda rozlije do okolních jezer a mokřadů, přilétají sem hnízdit početná hejna vodních ptáků. Povodí měří od severu k jihu asi 56 km a od západu k východu 37 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Machattie_Area"},
  "inland-td-5317cc99fd8c72ab":{"desc":"The Playford River crosses the grasslands of the Barkly Tableland in northern Australia. Summer storms can send floodwater across the low plains toward the wetlands of Lake De Burgh. The catchment covers about 24,539 km² and spans 235 km from west to east.","descCs":"Řeka Playford protíná travnaté pláně Barklyho plošiny v severní Austrálii. Letní bouře mohou rozvodnit koryta a zaplavit nížiny směrem k mokřadům jezera De Burgh. Povodí vyznačené na mapě má rozlohu asi 24 539 km² a od západu k východu měří 235 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Barkly_Tableland"},
  "inland-td-18e0454bcc12726b":{"desc":"Gosse River drains dry country east of Tennant Creek in Australia’s Northern Territory. Storms in the headwaters send water through channels that gradually fade into sandy plains. The mapped catchment spans approximately 105 kilometres from west to east.","descCs":"Řeka Gosse odvodňuje suchou krajinu východně od města Tennant Creek v australském Severním teritoriu. Po bouřích v pramenné oblasti teče voda koryty, která se ztrácejí v písečných pláních. Od západu k východu měří vyznačené povodí přibližně 105 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Tennant_Creek"},
  "inland-td-cb14002adfd88922":{"desc":"Lake Austin is a salt lake in the Mid West of Western Australia. Rain occasionally surrounds low islands and peninsulas with water, but most of the time the lake bed lies exposed. The basin spans about 160 km from west to east and 155 km from north to south.","descCs":"Austin je slané jezero v oblasti Mid West v Západní Austrálii. Po občasných deštích voda obklopí nízké ostrovy a poloostrovy, ale většinu času zůstává jezerní dno odkryté. Povodí měří od západu k východu asi 160 kilometrů a od severu k jihu 155 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Austin_(Australia)"},
  "inland-td-9ee54349d17b6257":{"desc":"Walkabout Creek lies near the southern edge of the Barkly Tableland in Australia’s Northern Territory. Runoff from summer storms follows shallow channels through dry grassland. The basin spans about 190 km from north to south and 140 km from west to east.","descCs":"Walkabout Creek leží při jižním okraji Barklyho plošiny v australském Severním teritoriu. Po letních bouřích stéká voda mělkými koryty protínajícími suché travnaté pláně. Vyznačené povodí měří od severu k jihu přibližně 190 km a od západu k východu 140 km.","urlwiki":"https://en.wikipedia.org/wiki/Barkly_Tableland"},
  "inland-td-44d108dc1c371516":{"desc":"Hanlon Creek drains low ground east of Walkabout Creek in northern Australia. On the plains south of the Barkly Tableland, floodwater often spreads into sheets rather than following one channel. The catchment spans roughly 91 kilometres from west to east.","descCs":"Hanlon Creek odvodňuje nížinu východně od Walkabout Creek na severu Austrálie. Na pláních jižně od Barklyho plošiny se povodňová voda často rozlévá do široka mimo hlavní koryto. Od západu k východu měří povodí vyznačené na mapě přibližně 91 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Barkly_Tableland"},
  "inland-td-a3c20636fe764112":{"desc":"William Creek lies on the Oodnadatta Track west of Lake Eyre in South Australia. Local rain can fill dry channels even when floods from distant Queensland have yet to reach the lake. The mapped basin spans approximately 31 kilometres from north to south.","descCs":"William Creek leží na cestě Oodnadatta Track západně od Eyreova jezera v Jižní Austrálii. Místní déšť může naplnit suchá koryta, i když voda z dalekého Queenslandu ještě k jezeru nedorazila. Od severu k jihu měří povodí vyznačené na mapě asi 31 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/William_Creek%2C_South_Australia"},
  "inland-td-503bde4931ca4d8d":{"desc":"Lake Jasper is a permanent freshwater lake in southwestern Western Australia. Sand dunes shelter the lake from the Indian Ocean, and groundwater helps sustain the surrounding wetlands. The catchment covers roughly 5 km² and spans 2.9 km from west to east.","descCs":"Jasper je stálé sladkovodní jezero na jihozápadě Západní Austrálie. Od Indického oceánu je oddělují písečné duny a okolní mokřady pomáhá udržovat přítok podzemní vody. Povodí vyznačené na mapě zaujímá plochu zhruba 5 km² a od západu k východu měří 2,9 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Jasper"},
  "inland-td-65b005f394e39942":{"desc":"Lake Mackay straddles Western Australia and the Northern Territory. Known to the Pintupi people as Wilkinkarra, the salt lake fills only intermittently after rain in the surrounding desert. The catchment stretches roughly 305 kilometres from west to east.","descCs":"Jezero Mackay leží na hranici Západní Austrálie a Severního teritoria. Původní obyvatelé Pintupi mu říkají Wilkinkarra. Slané jezero se plní jen občas po deštích v okolní poušti. Povodí vyznačené na mapě měří od západu k východu přibližně 305 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Mackay"},
  "inland-td-28f0097547992e34":{"desc":"Lake Muir lies within a mosaic of swamps and lakes in southwestern Western Australia. Differences in groundwater supply and evaporation allow fresh and saline wetlands to coexist here. The mapped basin spans approximately 21 kilometres from west to east.","descCs":"Jezero Muir leží v soustavě bažin a jezer na jihozápadě Západní Austrálie. Díky rozdílům v přítoku podzemní vody a intenzitě výparu tu vedle sebe existují sladké a slané mokřady. Od západu k východu měří povodí vyznačené na mapě přibližně 21 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Muir"},
  "inland-td-4545995255acacd4":{"desc":"Abogain Gol drains a stretch of the Inner Mongolian Plateau in northern China. Rainfall varies sharply between seasons, and shallow streams lose water in the grasslands before reaching the lowest hollows. The basin spans about 195 km from north to south.","descCs":"Abogain Gol odvodňuje část Vnitřního Mongolska na severu Číny. Množství srážek se během roku prudce mění a mělké toky ztrácejí vodu ve stepi cestou do nejnižších sníženin. Povodí měří od severu k jihu asi 195 kilometrů a od západu k východu 110 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Inner_Mongolia"},
  "inland-td-a2390716241c45c4":{"desc":"Lake Barkol lies in a high valley north of the eastern Tian Shan in Xinjiang. Meltwater and streams from the surrounding mountains feed a salt lake separated by a mountain ridge from Hami. The mapped basin stretches about 145 kilometres from west to east.","descCs":"Jezero Barkol leží ve vysokém údolí severně od východního Ťan-šanu v Sin-ťiangu. Horské potoky a tající sníh napájejí slané jezero, které od města Chami odděluje horský hřeben. Povodí vyznačené na mapě měří od západu k východu přibližně 145 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bark%C3%B6l_Kazakh_Autonomous_County"},
  "inland-td-c53d714ea967dcae":{"desc":"The Kaidu River brings water from the Tian Shan into Lake Bosten in Xinjiang. The Konqi River carries water out of the lake toward the Tarim Basin, where it supplies the oasis of Korla. The basin covers about 5,709 km² and spans 74 km from north to south.","descCs":"Řeka Kajdu přivádí vodu z Ťan-šanu do jezera Bosten v Sin-ťiangu. Z jezera vytéká řeka Konči a směřuje do Tarimské pánve, kde zásobuje vodou oázu Korla. Povodí vyznačené na mapě zaujímá plochu přibližně 5 709 km² a od severu k jihu měří 74 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bosten_Lake"},
  "inland-td-56c6c311aa556ff2":{"desc":"Dalai Nur lies on the grasslands of Hexigten in Inner Mongolia. Streams from the surrounding steppe flow toward the shallow lake, a resting place for birds crossing northern China. The basin spans about 100 km from north to south and 98 km from west to east.","descCs":"Dalaj núr leží ve stepích oblasti Chešigten ve Vnitřním Mongolsku. Potoky z okolních pastvin směřují do mělkého jezera, kde odpočívají ptáci při tahu přes severní Čínu. Povodí vyznačené na mapě měří od severu k jihu asi 100 km a od západu k východu 98 km.","urlwiki":"https://en.wikipedia.org/wiki/Hexigten_Banner"},
  "inland-td-6c0e5540350d7a37":{"desc":"Lake Ebinur occupies a low point of the Junggar Basin near the Dzungarian Gate. Rivers descend from the Tian Shan, but irrigation diverts part of their flow before it reaches the salt lake. The catchment stretches roughly 425 kilometres from west to east.","descCs":"Jezero Ebinur leží v nízké části Džungarské pánve u Džungarské brány. Z Ťan-šanu sem stékají řeky, část jejich vody se však cestou ke slanému jezeru spotřebuje na zavlažování. Povodí vyznačené na mapě měří od západu k východu přibližně 425 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ebinur_Lake"},
  "inland-td-b25717c52c785305":{"desc":"The Valley of the Lakes lies between the Khangai and Gobi Altai mountains in Mongolia. Rivers from the wetter Khangai end in a chain of lakes that expand and contract with the seasons. The basin covers about 30,950 km² and spans 265 km from west to east.","descCs":"Údolí jezer leží mezi Changajem a Gobijským Altajem v Mongolsku. Řeky z vlhčího Changaje končí v řetězci jezer, jejichž rozloha se během roku zvětšuje a zmenšuje. Povodí vyznačené na mapě má rozlohu asi 30 950 km² a od západu k východu měří 265 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Valley_of_the_Lakes"},
  "inland-td-d0389d295468bc89":{"desc":"The Hami oasis lies south of the eastern Tian Shan in Xinjiang. Snowmelt seeps into gravel below the mountains and supplies wells and canals in farmland surrounded by the Gobi Desert. The basin covers about 18,968 km² and spans 155 km from north to south.","descCs":"Oáza Chami leží jižně od východního Ťan-šanu v Sin-ťiangu. Voda z tajícího sněhu se vsakuje do štěrku pod horami a napájí studny a kanály mezi poli obklopenými pouští Gobi. Povodí vyznačené na mapě má rozlohu asi 18 968 km² a od severu k jihu měří 155 km.","urlwiki":"https://en.wikipedia.org/wiki/Hami"},
  "inland-td-f37b139bf42a1089":{"desc":"Mountain rivers flow into Issyk-Kul from both sides of the Tian Shan in Kyrgyzstan. The lake has no surface outlet. Its depth and slight salinity help keep most of the surface free of winter ice. The basin spans roughly 120 kilometres from north to south.","descCs":"Horské řeky přitékají do jezera Issyk-kul ze dvou pásem Ťan-šanu v Kyrgyzstánu. Jezero nemá povrchový odtok. Díky hloubce a mírné slanosti zůstává většina hladiny i v zimě bez ledu. Od severu k jihu měří povodí vyznačené na mapě přibližně 120 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Issyk-Kul"},
  "inland-td-a3d1b66407695232":{"desc":"The Buha River enters Lake Qinghai from the west on the Tibetan Plateau. China’s largest lake occupies a closed basin where evaporation leaves behind the salts carried in by mountain streams. The catchment spans roughly 225 kilometres from north to south.","descCs":"Řeka Buha ústí od západu do jezera Čching-chaj na Tibetské náhorní plošině. Největší čínské jezero leží v uzavřené pánvi, kde se po odpaření vody hromadí soli přinesené horskými potoky. Od severu k jihu měří povodí vyznačené na mapě zhruba 225 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Qinghai_Lake"},
  "inland-td-7e979ba69cf872aa":{"desc":"Qitai lies between the eastern Tian Shan and the desert interior of the Junggar Basin in China. Mountain streams irrigate an agricultural belt before losing water on the sandy plains to the north. The mapped basin spans roughly 200 km from north to south.","descCs":"Čchi-tchaj leží mezi východním Ťan-šanem a pouštním nitrem Džungarské pánve v Číně. Horské potoky zavlažují pás polí a dál na sever se ztrácejí v písečných pláních. Území na mapě měří od severu k jihu asi 200 kilometrů a od západu k východu 155 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Qitai_County"},
  "inland-td-5b48ff5a5edf7292":{"desc":"The Ruo Shui system carries water north from the Qilian Mountains across the Hexi Corridor in China. Beyond the oases of Gansu its branches reach the Juyan lakes in the Gobi Desert. The basin spans about 610 km from north to south and 375 km from west to east.","descCs":"Říční soustava Žuo-šuej odvádí vodu z pohoří Čchi-lien-šan přes koridor Che-si na sever Číny. Za oázami provincie Kan-su míří její ramena k jezerům Ťü-jen v poušti Gobi. Vyznačené povodí měří od severu k jihu přibližně 610 km a od západu k východu 375 km.","urlwiki":"https://en.wikipedia.org/wiki/Ruo_Shui"},
  "inland-td-7c5b14bdeb388143":{"desc":"The Shiyang River drains the eastern Qilian Mountains in China. Its water supports the oases of Wuwei and Minqin along the Hexi Corridor before reaching the edge of the Tengger Desert. The basin covers about 22,157 km² and spans 210 km from west to east.","descCs":"Řeka Š’-jang odvodňuje východní část pohoří Čchi-lien-šan v Číně. Zásobuje oázy Wu-wej a Min-čchin v koridoru Che-si a pokračuje směrem k okraji pouště Tengger. Vyznačené povodí zaujímá plochu přibližně 22 157 km² a od západu k východu měří 210 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Shiyang_River"},
  "inland-td-89fae98b7222c4bb":{"desc":"The Shule flows west through the dry Hexi Corridor in China’s Gansu Province. Snowmelt from the Qilian Mountains supports irrigated farmland along a route once followed by Silk Road caravans. The catchment stretches about 570 kilometres from west to east.","descCs":"Řeka Šu-le teče na západ suchým koridorem Che-si v čínské provincii Kan-su. Tající sníh z pohoří Čchi-lien-šan zásobuje zavlažovaná pole na někdejší trase karavan Hedvábné stezky. Povodí vyznačené na mapě měří od západu k východu přibližně 570 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Shule_River"},
  "inland-td-597a5e200b1740a6":{"desc":"The Turpan Depression drops below sea level in China’s Xinjiang region. Underground channels known as karez carry mountain water to vineyards and orchards while limiting losses to evaporation. The mapped catchment stretches about 325 km from west to east.","descCs":"Turpanská proláklina v čínském Sin-ťiangu klesá pod hladinu moře. Podzemní kanály zvané karez přivádějí vodu z hor k vinicím a sadům a cestou ji chrání před silným výparem. Vyznačené povodí měří od severu k jihu zhruba 235 km a od západu k východu 325 km.","urlwiki":"https://en.wikipedia.org/wiki/Turpan_Depression"},
  "inland-td-0017cf83c5279c32":{"desc":"The Ulanqab region extends from the Yin Mountains onto the Inner Mongolian Plateau. North of the divide, runoff collects in scattered steppe lakes instead of reaching the Yellow River. The basin covers about 12,040 km² and spans 205 km from north to south.","descCs":"Oblast Ulanqab sahá od pohoří Jin-šan na Vnitromongolskou plošinu. Severně od rozvodí se voda shromažďuje v roztroušených stepních jezerech a do Žluté řeky se nedostane. Povodí vyznačené na mapě má rozlohu zhruba 12 040 km² a od severu k jihu měří 205 km.","urlwiki":"https://en.wikipedia.org/wiki/Ulanqab"},
  "inland-td-1377f563aca3d32f":{"desc":"The Wuerhe basin lies near Karamay on the western edge of the Junggar Basin. Dry channels cross a desert landscape where wind has carved the soft rocks into ridges and towers. The basin spans about 450 km from north to south and 320 km from west to east.","descCs":"Povodí Wuerhe leží u města Karamaj na západním okraji Džungarské pánve. Suchá koryta protínají pouštní krajinu, kde vítr vymodeloval v měkkých horninách hřbety a věže. Povodí vyznačené na mapě měří od severu k jihu asi 450 km a od západu k východu 320 km.","urlwiki":"https://en.wikipedia.org/wiki/Urho_District"},
  "inland-td-b54064b7218778fe":{"desc":"The area shown lies near Lake Bosten on the southern side of the Tian Shan in Xinjiang. Streams descending from the mountains supply the Yanqi Basin before water flows toward the Tarim lowlands. The mapped catchment spans about 170 km from north to south.","descCs":"Vyznačená oblast leží u jezera Bosten na jižní straně Ťan-šanu v Sin-ťiangu. Horské toky zásobují vodou pánev Jen-čchi, odkud voda pokračuje směrem k nížinám Tarimské pánve. Vyznačené povodí měří od severu k jihu zhruba 170 km a od západu k východu 245 km.","urlwiki":"https://en.wikipedia.org/wiki/Bosten_Lake"},
  "inland-td-40a84758f88a92cf":{"desc":"Lake Baringo receives the Molo and Perkerra rivers in Kenya’s Rift Valley. Although no river flows out of the lake, its water stays fresh, probably because some escapes through the bed. The basin covers about 23,345 km² and spans 165 km from west to east.","descCs":"Jezero Baringo v keňské příkopové propadlině napájejí řeky Molo a Perkerra. Přestože z něj nevytéká žádná řeka, voda zůstává sladká, patrně díky průsaku jezerním dnem. Vyznačené povodí má rozlohu zhruba 23 345 km² a od západu k východu měří 165 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Baringo"},
  "inland-td-1dee49903e510860":{"desc":"Lake Chilwa lies east of Zomba near Malawi’s border with Mozambique. The shallow lake has no outlet and sometimes dries almost completely, interrupting fishing until the rains return. The catchment covers about 9,712 km² and spans 125 km from west to east.","descCs":"Jezero Chilwa leží východně od města Zomba u hranic Malawi s Mosambikem. Mělké jezero nemá odtok a někdy téměř vyschne, takže rybolov ustane až do návratu dešťů. Vyznačené povodí zaujímá plochu přibližně 9 712 km² a od západu k východu měří 125 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Chilwa"},
  "inland-td-aa4b524458bb36bf":{"desc":"Wadi Namous descends from the Saharan Atlas in western Algeria toward the dunes of the Grand Erg Occidental. Floods can carry water far into the desert before it sinks into the sand. The basin covers roughly 153,707 km² and spans 405 km from west to east.","descCs":"Vádí Namous sestupuje ze Saharského Atlasu v západním Alžírsku k dunám Velkého západního ergu. Při povodních se voda dostává daleko do pouště, než se vsákne do písku. Vyznačené povodí má rozlohu zhruba 153 707 km² a od západu k východu měří 405 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Saharan_Atlas"},
  "inland-td-813da1798544f6ad":{"desc":"The Guir rises in Morocco’s High Atlas and crosses into Algeria. Near Igli it joins the Zousfana to form the Saoura, which follows the western edge of a great Saharan sand sea. The basin spans about 645 km from west to east and 675 km from north to south.","descCs":"Řeka Guir pramení v marockém Vysokém Atlasu a přechází do Alžírska. U Igli se spojuje se Zousfanou a vzniká Saoura, která sleduje západní okraj Velkého západního ergu. Povodí vyznačené na mapě měří od západu k východu asi 645 km a od severu k jihu 675 km.","urlwiki":"https://en.wikipedia.org/wiki/Oued_Guir"},
  "inland-td-7364ce0c29bd6e8b":{"desc":"The Irharhar drainage follows ancient desert channels toward the salt lakes of southern Tunisia. Today brief floods and groundwater wet parts of Chott el Djerid before the summer heat returns. The mapped catchment stretches about 265 km from west to east.","descCs":"Vody oblasti Irharhar sledují stará pouštní koryta směrem k solným jezerům jižního Tuniska. Krátké povodně a podzemní voda zvlhčují části šotu Džeríd před návratem letních veder. Povodí vyznačené na mapě měří od západu k východu přibližně 265 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Chott_el_Djerid"},
  "inland-td-bcf036dffa050a0a":{"desc":"Seasonal channels of the Cuvelai system carry rainwater from southern Angola into northern Namibia. In wet years water reaches Etosha Pan, turning parts of the white salt flat into a shallow lake. The mapped basin spans roughly 565 km from north to south.","descCs":"Sezonní koryta soustavy Cuvelai odvádějí vodu z jižní Angoly do severní Namibie. V deštivých letech voda dosáhne pánve Etosha a promění části bílé solné pláně v mělké jezero. Vyznačené povodí měří od severu k jihu asi 565 km a od západu k východu 580 km.","urlwiki":"https://en.wikipedia.org/wiki/Etosha_pan"},
  "inland-td-ccb5bf0833bca3b1":{"desc":"Lake Rukwa occupies a rift valley between lakes Tanganyika and Malawi in Tanzania. Rivers from the surrounding highlands spread across its shallow floor, shifting the shoreline as rainfall varies. The mapped catchment spans about 345 km from west to east.","descCs":"Jezero Rukwa vyplňuje příkopovou propadlinu mezi jezery Tanganika a Malawi v Tanzanii. Voda z okolních vysočin se rozlévá po mělkém dně a s proměnami srážek se posouvají břehy. Od západu k východu měří povodí vyznačené na mapě přibližně 345 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Rukwa"},
  "inland-td-e4331de5ccc56153":{"desc":"The Awash ends at Lake Abbe on the border of Ethiopia and Djibouti. Hot springs have built tall limestone chimneys along the shore of this salt lake in the Afar Depression. The catchment spans about 500 km from north to south and 585 km from west to east.","descCs":"Řeka Awash končí v jezeře Abbé na hranici Etiopie a Džibutska. Na březích tohoto slaného jezera v Afarské sníženině vytvořily horké prameny vysoké vápencové komíny. Území na mapě měří od severu k jihu asi 500 kilometrů a od západu k východu 585 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Abbe"},
  "inland-td-abc08cbe09ae3572":{"desc":"Lake Manyara lies below a steep escarpment in northern Tanzania. Streams and springs feed the shallow alkaline lake, whose receding waters expose mudflats visited by flocks of flamingos. The basin covers about 18,264 km² and spans 135 km from west to east.","descCs":"Jezero Manyara leží pod strmým srázem na severu Tanzanie. Potoky a prameny zásobují mělké zásadité jezero. Při poklesu hladiny se odkrývají bahnité mělčiny s hejny plameňáků. Vyznačené povodí má rozlohu zhruba 18 264 km² a od západu k východu měří 135 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Manyara"},
  "inland-td-64bb7014a82082b2":{"desc":"The Meki and Katar rivers feed Lake Ziway in Ethiopia’s Rift Valley. Fresh water leaves through the Bulbula River and flows south to Lake Abijatta, where evaporation concentrates salts. The mapped catchment stretches about 130 kilometres from west to east.","descCs":"Řeky Meki a Katar napájejí jezero Ziway v etiopské příkopové propadlině. Sladká voda odtéká řekou Bulbula na jih do jezera Abijatta, kde se odpařováním zvyšuje koncentrace solí. Povodí vyznačené na mapě měří od západu k východu přibližně 130 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Ziway"},
  "inland-td-9aa55b13a75c35b8":{"desc":"The low salt flat of Safioune lies north of the oasis of Ouargla in the Algerian Sahara. Floodwater follows the valley of Wadi Mya and spreads across the floor of this desert depression. The mapped basin stretches about 1,120 kilometres from west to east.","descCs":"Solná pláň Safioune leží severně od oázy Ouargla v alžírské Sahaře. Při povodních přitéká voda údolím vádí Mya a rozlévá se po plochém dně této pouštní sníženiny. Území na mapě měří od severu k jihu asi 730 kilometrů a od západu k východu 1 120 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ouargla"},
  "inland-td-e61153d35bbf4a80":{"desc":"The city of Hawassa stands on the eastern shore of a lake in Ethiopia’s Rift Valley. The Tikur Wuha River supplies the lake, which has no surface outlet but holds relatively fresh water. The basin covers about 1,329 km² and spans 46 km from north to south.","descCs":"Město Hawassa leží na východním břehu jezera v etiopské příkopové propadlině. Jezero napájí řeka Tikur Wuha. Přestože nemá povrchový odtok, obsahuje poměrně sladkou vodu. Vyznačené povodí má rozlohu přibližně 1 329 km² a od severu k jihu měří 46 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Awasa"},
  "inland-td-1815962488d88eb4":{"desc":"Lake Assal lies more than 150 metres below sea level in Djibouti. Seawater seeps through volcanic rocks from the Gulf of Tadjoura, and intense evaporation builds up thick deposits of salt. The mapped catchment stretches roughly 115 km from north to south.","descCs":"Jezero Assal leží v Džibutsku přes 150 metrů pod úrovní moře. Záliv Tadžúra zásobuje jezero mořskou vodou prosakující sopečnými horninami. Silný výpar tu vytváří mocné vrstvy soli. Povodí vyznačené na mapě měří od severu k jihu přibližně 115 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Assal_(Djibouti)"},
  "inland-td-98e06e17c0feb6ef":{"desc":"The Daui catchment lies in the lowlands of the Awash region of Ethiopia. Streams descending from the highlands lose water to evaporation and infiltration as they enter the hot Afar Depression. The mapped basin stretches roughly 180 km from north to south.","descCs":"Povodí Daui leží v nížinách kolem řeky Awash v Etiopii. Toky sestupující z vysočiny ztrácejí při vstupu do horké Afarské sníženiny vodu vypařováním i vsakem do podloží. Povodí měří od severu k jihu zhruba 180 kilometrů a od západu k východu 120 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Awash_River"},
  "inland-td-f6db4e66f0936bb9":{"desc":"This Saharan basin extends west from the highlands of southern Algeria. In the Hoggar, rare storms can send floods down dry valleys into desert plains where the water gradually disappears. The basin covers about 542,025 km² and spans 995 km from west to east.","descCs":"Tato saharská pánev sahá od hor jižního Alžírska na západ. Při vzácných bouřích v Hoggaru se suchými údolími valí voda na pouštní pláně, kde se postupně ztrácí. Povodí vyznačené na mapě má rozlohu asi 542 025 km² a od západu k východu měří 995 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ahaggar_Mountains"},
  "inland-td-bdc56f7b7a27811c":{"desc":"Lake Magadi occupies the floor of Tanzania’s Ngorongoro Crater. Streams descend from the crater walls to this shallow soda lake, where flamingos feed in water rich in microscopic algae. The mapped catchment stretches about 37 kilometres from west to east.","descCs":"Jezero Magadi leží na dně kráteru Ngorongoro v Tanzanii. Ze svahů kráteru stékají potoky do mělkého sodného jezera, kde plameňáci hledají potravu ve vodě bohaté na mikroskopické řasy. Povodí vyznačené na mapě měří od západu k východu zhruba 37 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ngorongoro_Crater"},
  "inland-td-fa54930a5c37b12a":{"desc":"Hot springs feed Lake Magadi near the southern end of Kenya’s Rift Valley. As water evaporates, sodium carbonate minerals crystallise on the lake bed and form deposits of trona. The basin spans about 73 km from west to east and 160 km from north to south.","descCs":"Horké prameny napájejí jezero Magadi na jihu keňské příkopové propadliny. Při odpařování vody se na dně srážejí minerály obsahující uhličitan sodný a vznikají ložiska trony. Vyznačené povodí měří od západu k východu zhruba 73 km a od severu k jihu 160 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Magadi"},
  "inland-td-733c53b4d7d396cf":{"desc":"The plains south of the Aurès Mountains drain toward a chain of salt lakes in Algeria. Chott Melrhir lies below sea level and receives floodwater from streams along the northern Sahara. The basin covers about 107,613 km² and spans 315 km from north to south.","descCs":"Voda z plání jižně od pohoří Aurès míří k pásu solných jezer v Alžírsku. Šot Melrhir leží pod úrovní moře a při povodních přijímá vodu z toků na severním okraji Sahary. Povodí vyznačené na mapě má rozlohu zhruba 107 613 km² a od severu k jihu měří 315 km.","urlwiki":"https://en.wikipedia.org/wiki/Chott_Melrhir"},
  "inland-td-3f9d577dd1ec176e":{"desc":"The Malewa and Gilgil rivers flow into Lake Naivasha in Kenya. The lake has no visible outlet, yet seepage through the volcanic rocks beneath it helps keep the water fresh. The catchment spans about 69 km from west to east and 105 km from north to south.","descCs":"Řeky Malewa a Gilgil ústí do keňského jezera Naivasha. Z jezera nevytéká žádná viditelná řeka, ale průsak sopečnými horninami pod jeho dnem pomáhá udržovat vodu sladkou. Povodí měří od západu k východu zhruba 69 kilometrů a od severu k jihu 105 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Naivasha"},
  "inland-td-ea21fcaa9c160212":{"desc":"The Southern Ewaso Ng’iro flows from Kenya into Lake Natron in Tanzania. Evaporation concentrates salts in the shallow lake, where lesser flamingos nest on islands separated from predators by water. The mapped basin spans about 325 km from north to south.","descCs":"Jižní Ewaso Ng’iro teče z Keni do tanzanského jezera Natron. Výpar zvyšuje slanost mělkého jezera. Na ostrůvcích oddělených vodou od predátorů tu hnízdí plameňáci malí. Povodí měří od severu k jihu zhruba 325 kilometrů a od západu k východu 200 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Natron"},
  "inland-td-e2302c9b5b32fee9":{"desc":"The Okavango rises in Angola and spreads into an inland delta in Botswana’s Kalahari. Floodwater takes months to reach the lower channels, so the wetlands expand during the local dry season. The mapped basin stretches roughly 1,395 km from north to south.","descCs":"Okavango pramení v Angole a v botswanské části Kalahari se větví ve vnitrozemskou deltu. Povodňová vlna postupuje celé měsíce, takže se mokřady rozšiřují v místním období sucha. Povodí vyznačené na mapě měří od severu k jihu přibližně 1 395 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Okavango_Delta"},
  "inland-td-9d0e09f160e88f84":{"desc":"The northern Ewaso Ng’iro drains the slopes of Mount Kenya and the Aberdare Range. It flows through the dry Samburu region toward the Lorian Swamp in eastern Kenya. The catchment spans approximately 355 km from north to south and 440 km from west to east.","descCs":"Severní Ewaso Ng’iro odvádí vodu ze svahů hory Mount Kenya a pohoří Aberdare. Protéká suchou oblastí Samburu a míří k mokřadu Lorian na východě Keni. Povodí vyznačené na mapě měří od severu k jihu zhruba 355 kilometrů a od západu k východu 440 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ewaso_Ng'iro"},
  "inland-td-ccea0dc013d38fc0":{"desc":"The Rheris descends from the High Atlas into the Tafilalt region of southeastern Morocco. Floodwater from the mountains replenishes groundwater that sustains date palms along the desert valleys. The mapped catchment spans roughly 245 km from west to east.","descCs":"Řeka Rheris sestupuje z Vysokého Atlasu do oblasti Tafilalt na jihovýchodě Maroka. Povodně z hor doplňují zásoby podzemní vody, díky níž se v pouštních údolích daří datlovým palmám. Od západu k východu měří povodí vyznačené na mapě přibližně 245 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Tafilalt"},
  "inland-td-880f886245d6f8dd":{"desc":"Bahi Swamp, also known as Lake Sulunga, lies in central Tanzania between Dodoma and Singida. Rainy seasons turn the shallow depression into a lake that can shrink to isolated pools in dry years. The mapped catchment spans roughly 155 km from west to east.","descCs":"Mokřad Bahi zvaný také jezero Sulunga leží ve střední Tanzanii mezi městy Dodoma a Singida. Za dešťů se mělká pánev mění v jezero, které se v suchých letech rozpadá na tůně. Vyznačené povodí měří od severu k jihu zhruba 285 km a od západu k východu 155 km.","urlwiki":"https://en.wikipedia.org/wiki/Bahi_Swamp"},
  "inland-td-ed773a8632a9cb24":{"desc":"On the sandstone plateau of Tassili n’Ajjer in southeastern Algeria, rain follows narrow gorges. Some rock pools retain water for months after the surrounding streambeds have dried. The basin spans about 710 km from west to east and 605 km from north to south.","descCs":"Na pískovcové plošině Tassili n’Ajjer v jihovýchodním Alžírsku stéká dešťová voda úzkými soutěskami. Některé skalní tůně si udrží vodu celé měsíce po vyschnutí okolních koryt. Vyznačené povodí měří od západu k východu asi 710 km a od severu k jihu 605 km.","urlwiki":"https://en.wikipedia.org/wiki/Tassili_n'Ajjer"},
  "inland-td-b9cb09081b85cd83":{"desc":"The Omo River carries most of Lake Turkana’s inflow from the Ethiopian Highlands. The lake stretches south into northern Kenya, where strong evaporation leaves its water slightly saline. The basin covers about 184,420 km² and spans 455 km from west to east.","descCs":"Řeka Omo přivádí do jezera Turkana většinu vody z Etiopské vysočiny. Jezero se táhne na jih do severní Keni, kde vlivem silného odpařování zůstává voda mírně slaná. Vyznačené povodí má rozlohu přibližně 184 420 km² a od západu k východu měří 455 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Turkana"},
  "inland-td-3b4d584a8c2936a6":{"desc":"Enneri Tomou drains the northern slopes of the Tibesti region toward southern Libya. Storms over the mountains can send floods down valleys that remain dry for years between flows. The mapped basin spans approximately 1,065 kilometres from north to south.","descCs":"Enneri Tomou odvodňuje severní svahy oblasti Tibesti směrem k jižní Libyi. Bouře nad horami mohou vyvolat povodeň v údolích, jejichž koryta mezi průtoky zůstávají celá léta suchá. Od severu k jihu měří povodí vyznačené na mapě přibližně 1 065 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Tibesti_Mountains"},
  "inland-td-f835ae66dff4184e":{"desc":"Oued Abdallah lies near the meeting point of Libya, Tunisia and Algeria. In the desert around Ghadames, rare floods follow dry valleys while springs have long supported oasis farming. The mapped catchment spans roughly 255 kilometres from north to south.","descCs":"Vádí Abdallah leží poblíž trojmezí Libye, Tuniska a Alžírska. V poušti kolem Ghadámesu procházejí suchými údolími vzácné povodně a prameny odedávna umožňují pěstovat plodiny v oázách. Od severu k jihu měří povodí vyznačené na mapě přibližně 255 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ghadames"},
  "inland-td-3a99c35293cf1e70":{"desc":"Lake Titicaca straddles the border of Peru and Bolivia high in the Andes. The Desaguadero carries some water south toward Lake Poopó, but most water leaves Titicaca through evaporation. The basin covers about 145,065 km² and spans 505 km from west to east.","descCs":"Jezero Titicaca leží vysoko v Andách na pomezí Peru a Bolívie. Řeka Desaguadero odvádí část vody na jih směrem k jezeru Poopó, ale většina vody z Titicacy se odpaří. Povodí vyznačené na mapě má rozlohu zhruba 145 065 km² a od západu k východu měří 505 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Titicaca"},
  "inland-td-987cce0b7c864eaf":{"desc":"Rivers from the Altai and Khangai mountains end in the Great Lakes Depression of western Mongolia. Freshwater lakes such as Khar-Us share the basin with salt lakes including Uvs. The basin spans about 555 km from north to south and 855 km from west to east.","descCs":"Řeky z Altaje a Changaje končí v Kotlině velkých jezer na západě Mongolska. Vedle sladkovodních jezer jako Char Us leží v kotlině také slaná jezera včetně jezera Uvs. Povodí měří od severu k jihu přibližně 555 kilometrů a od západu k východu 855 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Great_Lakes_Depression"},
  "inland-td-e0dc39a43cc030aa":{"desc":"The Ulungur River rises in the Mongolian Altai and crosses into China’s Xinjiang region. It feeds a pair of connected lakes at the northern edge of the Junggar Basin near Fuhai. The basin spans about 445 km from west to east and 200 km from north to south.","descCs":"Řeka Ulungur pramení v Mongolském Altaji a přechází do čínského Sin-ťiangu. U města Fu-chaj napájí dvojici propojených jezer na severním okraji Džungarské pánve. Vyznačené povodí měří od západu k východu asi 445 kilometrů a od severu k jihu 200 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ulungur_Lake"},
  "inland-td-61a71505d4679a96":{"desc":"Lake Beyşehir lies among the Taurus Mountains of southwestern Turkey. Streams and springs supply fresh water to the lake, and a regulated outlet sends water toward the irrigated Konya Plain. The mapped catchment stretches roughly 210 km from west to east.","descCs":"Jezero Beyşehir leží mezi horami Tauru v jihozápadním Turecku. Přítoky a prameny zásobují jezero sladkou vodou a řízený odtok ji přivádí na zavlažovanou rovinu u města Konya. Vyznačené povodí měří od severu k jihu asi 130 km a od západu k východu 210 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Bey%C5%9Fehir"},
  "inland-td-974c60bb000c1fcf":{"desc":"The Helmand rises in the Hindu Kush west of Kabul. Afghanistan’s longest river bends southwest through desert farmland and ends in the Hamun wetlands near the border with Iran. The basin spans about 755 km from west to east and 600 km from north to south.","descCs":"Hílmand pramení v Hindúkuši západně od Kábulu. Nejdelší afghánská řeka se stáčí k jihozápadu, protéká zavlažovanými poli v poušti a končí v mokřadech Hámún u hranice s Íránem. Vyznačené povodí měří od západu k východu asi 755 km a od severu k jihu 600 km.","urlwiki":"https://en.wikipedia.org/wiki/Helmand_River"},
  "inland-td-2d65ce439b3d1017":{"desc":"The Hari flows west past Herat in Afghanistan before turning north along the Iranian border. In Turkmenistan it is known as the Tejen and supplies an oasis on the edge of the Karakum. The basin covers about 290,432 km² and spans 680 km from north to south.","descCs":"Harírúd teče na západ kolem afghánského Herátu a u íránské hranice se obrací k severu. V Turkmenistánu nese jméno Tedžen a zásobuje vodou oázu na okraji pouště Karakum. Povodí vyznačené na mapě má rozlohu zhruba 290 432 km² a od severu k jihu měří 680 km.","urlwiki":"https://en.wikipedia.org/wiki/Hari_River_(Afghanistan)"},
  "inland-td-a1cf269663c0aa65":{"desc":"The Kor River descends from the Zagros Mountains in Iran’s Fars Province. It irrigates the Marvdasht Plain near Persepolis before reaching the salt lakes of the Bakhtegan basin. The basin spans about 190 km from north to south and 230 km from west to east.","descCs":"Řeka Kor sestupuje ze Zagrosu v íránské provincii Fárs. Zavlažuje rovinu Marvdašt poblíž starověké Persepolis a poté míří k solným jezerům v pánvi Bachtegán. Vyznačené povodí měří od severu k jihu zhruba 190 kilometrů a od západu k východu 230 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Kor_River"},
  "inland-td-ff72fc2b5573c5ec":{"desc":"Lake Namak lies east of Qom at the western margin of Iran’s Great Salt Desert. Seasonal streams spread water over the salt flat, where evaporation leaves a crust divided into polygons. The mapped catchment spans roughly 390 kilometres from north to south.","descCs":"Jezero Namak leží východně od města Qom na západním okraji íránské Velké solné pouště. Sezonní toky zaplavují solnou pláň a po odpaření vody zůstává krusta rozčleněná na mnohoúhelníky. Od severu k jihu měří povodí vyznačené na mapě přibližně 390 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Namak_Lake"},
  "inland-td-313c1c50dd1bcd9a":{"desc":"North Macedonia, Albania and Greece share Lake Prespa. Water seeps through limestone beneath the mountains and emerges at springs beside Lake Ohrid, which lies at a lower elevation. The basin spans about 61 km from north to south and 36 km from west to east.","descCs":"O jezero Prespa se dělí Severní Makedonie, Albánie a Řecko. Voda proniká vápencem pod horami a vyvěrá v pramenech na břehu níže položeného Ohridského jezera. Vyznačené povodí měří od severu k jihu přibližně 61 kilometrů a od západu k východu 36 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Prespa"},
  "inland-td-3a71f2eb7259b532":{"desc":"The valleys of southern Najd in Saudi Arabia run from rocky uplands toward the sands of the Empty Quarter. Sudden storms send water down channels that may stay dry for much of the year. The basin covers about 240,230 km² and spans 850 km from west to east.","descCs":"Údolí jižního Nadždu v Saúdské Arábii vedou ze skalnatých vysočin k písku pouště Rub al-Chálí. Prudké bouře naplňují vodou koryta, která mohou zůstat po většinu roku suchá. Území na mapě má rozlohu asi 240 230 km² a od západu k východu měří 850 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Najd"},
  "inland-td-1a3cede82f3d3fd8":{"desc":"West of Kati Thanda–Lake Eyre, short creeks run towards the lowest part of Australia. Local storms can fill a few channels while most of the salt crust remains dry. The catchment spans approximately 265 km from west to east and 160 km from north to south.","descCs":"Západně od jezera Kati Thanda–Lake Eyre směřují krátké toky k nejnižšímu místu Austrálie. Po místní bouřce se mohou naplnit jen některá koryta, zatímco většina solné krusty zůstává suchá. Povodí měří od západu k východu asi 265 km a od severu k jihu 160 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Eyre"},
  "inland-td-f6bd54677d87e65e":{"desc":"Billeroo Creek drains dry plains in South Australia near Lake Frome. Water spreads in thin sheets over the salt flats, leaving fresh salt crystals as it evaporates. The catchment spans approximately 295 km from west to east and 355 km from north to south.","descCs":"Billeroo Creek odvádí vodu ze suchých plání Jižní Austrálie u jezera Frome. Voda se po solné pláni rozlévá v mělké vrstvě a při odpařování po ní zůstávají nové krystalky soli. Vyznačené povodí měří od západu k východu asi 295 km a od severu k jihu 355 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Frome"},
  "inland-td-f4c7dbe6a32c16a6":{"desc":"Lake Torrens forms a long arc west of the Flinders Ranges in South Australia. Floods from the ranges usually cover only part of its broad salt floor. The mapped catchment spans about 345 kilometres from north to south and 180 kilometres from west to east.","descCs":"Jezero Torrens se táhne dlouhým obloukem západně od Flindersova pohoří v Jižní Austrálii. Povodně z okolních hor obvykle zaplaví jen část rozsáhlého solného dna. Vyznačené povodí měří od severu k jihu asi 345 kilometrů a od západu k východu 180 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Torrens"},
  "inland-td-4cc5bfa139ba8d71":{"desc":"Lake Lewis lies northwest of Alice Springs in the Northern Territory. After heavy rain, creeks carry sand and silt to a salt lake that has no outlet to the sea. The basin spans about 145 kilometres from north to south and 245 kilometres from west to east.","descCs":"Jezero Lewis leží v Severním teritoriu severozápadně od Alice Springs. Po vydatných deštích přinášejí potoky písek a jemné bahno do slaného jezera bez odtoku k moři. Povodí měří od severu k jihu přibližně 145 kilometrů a od západu k východu 245 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Lewis_(Northern_Territory)"},
  "inland-td-81fad65f03d543c9":{"desc":"Sandy Creek drains the dry plains of western New South Wales near the Darling. On the flat ground, storm runoff can pool in shallow hollows far from the main river. The catchment spans approximately 145 km from north to south and 235 km from west to east.","descCs":"Sandy Creek sbírá vodu na suchých pláních západního Nového Jižního Walesu poblíž řeky Darling. Na rovině se dešťová voda hromadí v mělkých sníženinách daleko od hlavního toku. Vyznačené povodí měří od severu k jihu asi 145 km a od západu k východu 235 km.","urlwiki":"https://en.wikipedia.org/wiki/Darling_River"},
  "inland-td-33071dd784d3993c":{"desc":"The Avoca flows north from the hills of central Victoria towards the Kerang wetlands. In dry years its flow breaks up into pools long before it reaches the lakes. The mapped basin spans approximately 200 km from north to south and 56 km from west to east.","descCs":"Avoca teče z kopců ve střední Victorii na sever k mokřadům u Kerangu. V suchých letech se souvislý tok rozpadá na řadu oddělených tůní dlouho předtím, než voda dorazí k jezerům. Vyznačené povodí měří od severu k jihu asi 200 km a od západu k východu 56 km.","urlwiki":"https://en.wikipedia.org/wiki/Avoca_River"},
  "inland-td-76a6b44066cf62a3":{"desc":"Great Spectacle Lake lies in the Kerang wetlands of northern Victoria. Slight differences in ground level determine which neighbouring depressions fill first during floods. The catchment spans roughly 13 km from west to east and 28 km from north to south.","descCs":"Great Spectacle Lake patří k mokřadům u Kerangu na severu Victorie. Při záplavách rozhodují i malé rozdíly ve výšce terénu o tom, které z okolních prohlubní se naplní jako první. Vyznačené povodí měří od západu k východu asi 13 km a od severu k jihu 28 km.","urlwiki":"https://en.wikipedia.org/wiki/Kerang_Wetlands"},
  "inland-td-d3418af44180b0db":{"desc":"Tatiara Creek passes through Bordertown near the eastern edge of South Australia. Water from the creek can disappear below ground through openings in the limestone. The mapped catchment spans roughly 67 km from west to east and 46 km from north to south.","descCs":"Tatiara Creek protéká městem Bordertown na východě Jižní Austrálie. Voda z jeho koryta se místy ztrácí v otvorech ve vápenci a pokračuje dál pod povrchem. Povodí vyznačené na mapě měří od západu k východu asi 67 kilometrů a od severu k jihu 46 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bordertown%2C_South_Australia"},
  "inland-td-0610e9b0d0367b9f":{"desc":"Dorodong Creek drains low farmland near the border of Victoria and South Australia. Across the Limestone Coast, shallow wetlands occupy hollows between old coastal ridges. The mapped basin spans about 34 km from west to east and 58 km from north to south.","descCs":"Dorodong Creek sbírá vodu v nízko položené zemědělské krajině na hranici Victorie a Jižní Austrálie. Mělké mokřady tu vyplňují sníženiny mezi hřbety někdejšího pobřeží. Povodí měří od západu k východu přibližně 34 kilometrů a od severu k jihu 58 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Limestone_Coast"},
  "inland-td-c6d98512797fb302":{"desc":"Barongarook Creek flows through the town of Colac into Lake Colac in western Victoria. It carries runoff from the wooded hills south of town to the lake’s southern shore. The basin spans approximately 17 km from north to south and 17 km from west to east.","descCs":"Barongarook Creek protéká městem Colac na západě Victorie a ústí do stejnojmenného jezera. Přivádí k jeho jižnímu břehu vodu ze zalesněných kopců na jih od města. Vyznačené povodí měří od severu k jihu asi 17 kilometrů a od západu k východu 17 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Colac"},
  "inland-td-b26780cbadf2e7fb":{"desc":"The Hay River runs towards the red dunes of the Simpson Desert. Floods from distant storms follow sandy channels that can remain dry for years between flows. The mapped catchment spans approximately 375 km from north to south and 370 km from west to east.","descCs":"Řeka Hay směřuje k červeným dunám Simpsonovy pouště. Povodňové vlny ze vzdálených bouřek postupují písčitými koryty, která mezi jednotlivými záplavami zůstávají i několik let suchá. Povodí měří od severu k jihu zhruba 375 km a od západu k východu 370 km.","urlwiki":"https://en.wikipedia.org/wiki/Simpson_Desert"},
  "inland-td-0a9845e8a9dc5b0c":{"desc":"Illogwa Creek lies on the northern side of the Simpson Desert. Long parallel sand ridges guide the spread of floodwater along narrow corridors between the dunes. The mapped basin spans approximately 305 km from north to south and 265 km from west to east.","descCs":"Illogwa Creek leží na severním okraji Simpsonovy pouště. Dlouhé rovnoběžné písečné hřbety usměrňují postup povodňové vody do úzkých protáhlých sníženin mezi dunami. Území na mapě měří od severu k jihu asi 305 kilometrů a od západu k východu 265 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Simpson_Desert"},
  "inland-td-26fc86c68f9620db":{"desc":"Newcastle Waters Creek crosses cattle country in the Northern Territory. Summer rains spread across the flats around Lake Woods, creating feeding grounds for waterbirds. The mapped basin spans about 290 km from north to south and 265 km from west to east.","descCs":"Newcastle Waters Creek protéká pastvinami v Severním teritoriu. Po letních deštích se voda rozlévá po rovinách kolem jezera Woods a vodní ptáci tu nacházejí hojnost potravy. Vyznačené povodí měří od severu k jihu zhruba 290 km a od západu k východu 265 km.","urlwiki":"https://en.wikipedia.org/wiki/Newcastle_Waters"},
  "inland-td-0e99ab63850470ac":{"desc":"Attack Creek lies north of Tennant Creek in Australia’s Northern Territory. Most of the rain falls in summer, when a storm can turn a dry channel into a flowing stream. The basin spans approximately 100 km from west to east and 150 km from north to south.","descCs":"Attack Creek leží severně od města Tennant Creek v australském Severním teritoriu. Většina srážek spadne v létě, kdy jediná bouřka dokáže proměnit suché koryto v proudící potok. Území na mapě měří od západu k východu asi 100 km a od severu k jihu 150 km.","urlwiki":"https://en.wikipedia.org/wiki/Tennant_Creek"},
  "inland-td-0b2373355341f762":{"desc":"Tarrabool Lake occupies a low part of the Barkly Tableland in the Northern Territory. When floods reach the lake, water spreads through stands of coolibah trees. The mapped basin spans approximately 250 km from west to east and 200 km from north to south.","descCs":"Jezero Tarrabool leží ve sníženině na plošině Barkly v Severním teritoriu. Když k jezeru dorazí povodňová vlna, voda se rozlévá mezi kmeny blahovičníků na jeho okrajích. Vyznačené povodí měří od západu k východu přibližně 250 km a od severu k jihu 200 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Tarrabool"},
  "inland-td-d548576d4a001a29":{"desc":"Sturt Creek brings floodwater to Lake Gregory on the edge of the Great Sandy Desert. As the lake recedes, broad shallows give way to a chain of smaller pools. The basin spans roughly 330 kilometres from west to east and 320 kilometres from north to south.","descCs":"Sturt Creek přivádí povodňovou vodu do jezera Gregory na okraji Velké písečné pouště. Jak hladina klesá, rozlehlé mělčiny se postupně rozpadají na řetězec menších vodních ploch. Území na mapě měří od západu k východu asi 330 km a od severu k jihu 320 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Gregory_(Western_Australia)"},
  "inland-td-9603fd98211321c0":{"desc":"The Bulloo flows southwest across Queensland into a maze of channels and swamps near the New South Wales border. Floods attract large flocks of breeding waterbirds. The catchment spans approximately 680 km from north to south and 395 km from west to east.","descCs":"Řeka Bulloo teče Queenslandem k jihozápadu a u hranic Nového Jižního Walesu se větví do spleti ramen a bažin. Za povodní sem přilétají hnízdit početná hejna vodních ptáků. Povodí měří od severu k jihu asi 680 kilometrů a od západu k východu 395 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bulloo_River"},
  "inland-td-06497409b71367bb":{"desc":"Lake Corangamite lies among the volcanic plains of western Victoria. With no river carrying salt away, the lake can become several times as salty as seawater. The mapped catchment spans approximately 105 km from north to south and 63 km from west to east.","descCs":"Jezero Corangamite leží na sopečných pláních západní Victorie. Protože z něj žádná řeka neodnáší rozpuštěné soli, může jejich koncentrace několikanásobně převýšit slanost mořské vody. Povodí měří od severu k jihu zhruba 105 km a od západu k východu 63 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Corangamite"},
  "inland-td-2bea671139c72dae":{"desc":"Lake Gairdner stretches through the Gawler Ranges of South Australia. Red rocky headlands project into a brilliant white salt flat that holds water only after rain. The catchment spans approximately 225 km from north to south and 105 km from west to east.","descCs":"Jezero Gairdner se táhne pohořím Gawler v Jižní Austrálii. Z červených skal vybíhají výběžky do zářivě bílé solné pláně, na níž se voda objevuje jen po dešti. Vyznačené povodí měří od severu k jihu zhruba 225 kilometrů a od západu k východu 105 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Gairdner"},
  "inland-td-2e9f27c08996a3fe":{"desc":"Savory Creek crosses the Little Sandy Desert in Western Australia towards Lake Disappointment. Only large floods travel far enough across the sand to reach the salt pan. The mapped basin spans about 175 km from north to south and 440 km from west to east.","descCs":"Savory Creek protíná Malou písečnou poušť v Západní Austrálii směrem k jezeru Disappointment. Jen při velkých povodních překoná voda celou cestu pískem až k solné pláni. Vyznačené povodí měří od severu k jihu přibližně 175 km a od západu k východu 440 km.","urlwiki":"https://en.wikipedia.org/wiki/Savory_Creek"},
  "inland-td-b1f870b22a16b379":{"desc":"The Ili feeds the western end of Lake Balkhash in Kazakhstan through a broad delta. A narrow strait separates this nearly fresh water from the saltier eastern half. The catchment spans approximately 970 km from west to east and 760 km from north to south.","descCs":"Řeka Ili ústí širokou deltou do západní části jezera Balchaš v Kazachstánu. Úzký průliv odděluje tuto téměř sladkovodní část od mnohem slanější vody ve východní polovině jezera. Území na mapě měří od západu k východu asi 970 km a od severu k jihu 760 km.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Balkhash"},
  "inland-td-0b18ca4bbff7641a":{"desc":"At Fukang in Xinjiang, streams descend from the northern slopes of the Tian Shan. Snowmelt waters a belt of oases before the land gives way to the Junggar Desert. The mapped catchment spans roughly 155 km from west to east and 220 km from north to south.","descCs":"U města Fukang v Sin-ťiangu stékají potoky ze severních svahů Ťan-šanu. Voda z tajícího sněhu zavlažuje pás oáz na přechodu mezi horským úpatím a pouští v Džungarské pánvi. Vyznačené povodí měří od západu k východu zhruba 155 km a od severu k jihu 220 km.","urlwiki":"https://en.wikipedia.org/wiki/Fukang"},
  "inland-td-8f46fd81b562f2cb":{"desc":"The Qaidam Basin lies high on the Tibetan Plateau in Qinghai. Streams descending from the Kunlun Mountains end in salt lakes and flats rich in dissolved minerals. The mapped catchment spans roughly 590 km from west to east and 320 km from north to south.","descCs":"Cchajdamská pánev leží vysoko na Tibetské náhorní plošině v provincii Čching-chaj. Potoky z pohoří Kchun-lun končí ve slaných jezerech a na pláních bohatých na minerální soli. Vyznačené povodí měří od západu k východu asi 590 km a od severu k jihu 320 km.","urlwiki":"https://en.wikipedia.org/wiki/Qaidam_Basin"},
  "inland-td-f534c9f505afb18f":{"desc":"Rivers fed by glaciers in the Tian Shan and Kunlun meet along the margins of the Taklamakan Desert. The Tarim follows its northern edge eastwards across Xinjiang. The catchment spans approximately 945 km from north to south and 1,750 km from west to east.","descCs":"Řeky napájené ledovci Ťan-šanu a Kchun-lunu se spojují při okrajích pouště Taklamakan. Podél jejího severního okraje teče řeka Tarim napříč Sin-ťiangem směrem na východ. Povodí měří od severu k jihu asi 945 kilometrů a od západu k východu 1 750 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Tarim_Basin"},
  "inland-td-0f8dd11d44d73479":{"desc":"The Wulagai River runs through the grasslands of Inner Mongolia. On the open steppe it winds between wet meadows before reaching a low basin with no outlet to the sea. The mapped basin spans roughly 515 km from north to south and 555 km from west to east.","descCs":"Řeka Wulagai protéká travnatými pláněmi Vnitřního Mongolska. V otevřené stepi se klikatí mezi vlhkými loukami a nakonec dospívá do nízko položené pánve bez odtoku do moře. Povodí měří od severu k jihu asi 515 kilometrů a od západu k východu 555 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Xilingol_League"},
  "inland-td-10be74f3a386bed0":{"desc":"The Hoggar Mountains rise above the central Sahara in southern Algeria. Rare storms send water down rocky valleys towards sandy plains where the channels fade away. The basin spans approximately 1,015 km from north to south and 1,020 km from west to east.","descCs":"Pohoří Ahaggar vystupuje nad centrální Saharu na jihu Alžírska. Při vzácných bouřkách stéká voda skalnatými údolími k písečným pláním, na nichž se koryta postupně vytrácejí. Území na mapě měří od severu k jihu asi 1 015 km a od západu k východu 1 020 km.","urlwiki":"https://en.wikipedia.org/wiki/Hoggar_Mountains"},
  "inland-td-89ca4d69ab05513c":{"desc":"Wadi Nashu lies in the Fezzan region of southwestern Libya. Dry valleys cut through the desert uplands and funnel occasional floods into low hollows among the dunes. The mapped catchment spans about 750 km from north to south and 880 km from west to east.","descCs":"Vádí Nashu leží ve Fezzánu na jihozápadě Libye. Suchá údolí protínají pouštní vysočiny a při ojedinělých povodních svádějí vodu do nízko položených sníženin mezi dunami. Vyznačené povodí měří od severu k jihu přibližně 750 km a od západu k východu 880 km.","urlwiki":"https://en.wikipedia.org/wiki/Fezzan"},
  "inland-td-84649328d5b76c1e":{"desc":"Brakepole Marsh lies near Mount Gambier in southeastern South Australia. Rain collects in shallow hollows here, while some seeps into the limestone beneath the plain. The mapped catchment spans about 8.9 km from west to east and 19 km from north to south.","descCs":"Brakepole Marsh leží u města Mount Gambier na jihovýchodě Jižní Austrálie. Déšť tu plní mělké prohlubně a část vody prosakuje do vápenců pod povrchem roviny. Povodí vyznačené na mapě měří od západu k východu přibližně 8,9 km a od severu k jihu 19 km.","urlwiki":"https://en.wikipedia.org/wiki/Mount_Gambier"},
  "inland-td-61311834e166794e":{"desc":"Lake Omeo occupies a grassy depression near Benambra in the Victorian Alps. In dry spells livestock can graze on ground that lies underwater in wetter years. The catchment spans about 9.8 kilometres from west to east and 12 kilometres from north to south.","descCs":"Jezero Omeo vyplňuje travnatou sníženinu u obce Benambra ve Viktoriánských Alpách. Za sucha se dobytek může pást na místech, která ve vlhčích letech leží pod vodou. Povodí vyznačené na mapě měří od západu k východu zhruba 9,8 km a od severu k jihu 12 km.","urlwiki":"https://en.wikipedia.org/wiki/Omeo"},
  "inland-td-df16a9072e052521":{"desc":"Seasonal streams carry water from Shiraz to Maharloo Lake in southern Iran. As evaporation concentrates the brine, salt-loving microorganisms can turn the shallows pink. The mapped basin spans about 120 km from west to east and 105 km from north to south.","descCs":"Sezónní toky přivádějí vodu od Šírázu do jezera Mahárlú na jihu Íránu. Jak odpařováním roste obsah solí, mohou slanomilné mikroorganismy zbarvit mělčiny dorůžova. Vyznačené povodí měří od západu k východu asi 120 kilometrů a od severu k jihu 105 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Maharloo_Lake"},
  "inland-td-abe8994739d141ba":{"desc":"The Mashkel River crosses the border from Iran into Pakistan’s Balochistan province. Floods spread over the broad salt flats of Hamun-i-Mashkel and slowly evaporate. The mapped catchment spans about 330 km from north to south and 550 km from west to east.","descCs":"Řeka Mashkel překračuje hranici z Íránu do pákistánské provincie Balúčistán. Při povodních se voda rozlévá po solných pláních Hamun-i-Mashkel a zvolna se odpařuje. Území na mapě měří od severu k jihu asi 330 kilometrů a od západu k východu 550 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Mashkel"},
  "inland-td-df5ac68b2b28a4a7":{"desc":"The Quinn River flows intermittently through northern Nevada. Its lower channel disappears on the Black Rock Desert playa, a flat remnant of ancient Lake Lahontan. The mapped catchment spans roughly 205 km from north to south and 200 km from west to east.","descCs":"Řeka Quinn protéká severní Nevadou jen po část roku. Její dolní tok se ztrácí na plochém dně pouště Black Rock, které je pozůstatkem dávného jezera Lahontan. Vyznačené povodí měří od severu k jihu zhruba 205 kilometrů a od západu k východu 200 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Quinn_River"},
  "inland-td-712918b7857afc18":{"desc":"The Mojave River flows north from the San Bernardino Mountains into the California desert. For much of its course the water moves beneath a bed of dry sand. The catchment spans about 140 kilometres from north to south and 205 kilometres from west to east.","descCs":"Řeka Mojave teče z pohoří San Bernardino na sever do kalifornské pouště. Na velké části toku proudí voda pod vrstvou suchého písku, takže koryto působí prázdně. Vyznačené povodí měří od severu k jihu asi 140 kilometrů a od západu k východu 205 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Mojave_River"},
  "inland-td-7f2969ddbd683cf9":{"desc":"The Owens River carries snowmelt south along the eastern foot of the Sierra Nevada. Diversions into the Los Angeles Aqueduct left most of Owens Lake dry. The mapped basin spans about 210 kilometres from north to south and 130 kilometres from west to east.","descCs":"Řeka Owens vede vodu z tajícího sněhu na jih podél východního úpatí Sierry Nevady. Po odvedení vody do akvaduktu pro Los Angeles většina jezera Owens vyschla. Vyznačené povodí měří od severu k jihu zhruba 210 kilometrů a od západu k východu 130 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Owens_River"},
  "inland-td-352c51f13fcf3a4c":{"desc":"Antelope Wash drains a chain of valleys in central Nevada. Mountain ridges on either side direct storm runoff down gravel slopes towards the lowest part of the valley. The mapped basin spans roughly 100 km from west to east and 195 km from north to south.","descCs":"Antelope Wash odvádí vodu z údolí ve střední Nevadě. Z horských hřbetů po obou stranách stéká při bouřkách voda po štěrkových svazích až do nejnižší části údolí. Vyznačené povodí měří od západu k východu asi 100 kilometrů a od severu k jihu 195 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Great_Basin"},
  "inland-td-459faf0349972cb6":{"desc":"Near the former mining town of Ione in Nevada, water runs off the Shoshone Range into Ione Wash. The channel carries runoff across an otherwise dry valley floor. The basin spans about 73 kilometres from west to east and 135 kilometres from north to south.","descCs":"U někdejšího hornického městečka Ione v Nevadě stéká voda z pohoří Shoshone do koryta Ione Wash. Po vydatných deštích jím proudí přes jinak suché dno údolí. Vyznačené povodí měří od západu k východu přibližně 73 kilometrů a od severu k jihu 135 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Ione%2C_Nevada"},
  "inland-td-92de09e5e4622942":{"desc":"In southeastern Arizona, the northern part of Sulphur Springs Valley drains towards Willcox Playa. Summer thunderstorms can briefly flood the dry lake bed. The catchment spans roughly 93 kilometres from west to east and 100 kilometres from north to south.","descCs":"Na jihovýchodě Arizony odtéká voda ze severní části údolí Sulphur Springs k pláni Willcox Playa. Letní bouřky mohou nakrátko zaplavit vyschlé jezerní dno. Povodí vyznačené na mapě měří od západu k východu asi 93 kilometrů a od severu k jihu 100 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Sulphur_Springs_Valley"},
  "inland-td-efc4bdd3cf8720ff":{"desc":"White Woman Creek runs east across the High Plains from Colorado into western Kansas. Its shallow channel ends in a low depression near Scott City after crossing open farmland. The basin spans about 52 km from north to south and 145 km from west to east.","descCs":"White Woman Creek teče z Colorada na východ přes náhorní roviny do západního Kansasu. Mělké koryto prochází otevřenou zemědělskou krajinou a končí ve sníženině u Scott City. Vyznačené povodí měří od severu k jihu zhruba 52 km a od západu k východu 145 km.","urlwiki":"https://en.wikipedia.org/wiki/Scott_County%2C_Kansas"},
  "inland-td-c154f0542eb7d19e":{"desc":"This part of Nevada’s Great Basin lies between parallel mountain ranges. Snowmelt fans out across gravel at the foot of the slopes and seeps into the valley floor. The mapped catchment spans roughly 125 km from north to south and 72 km from west to east.","descCs":"Tato část Velké pánve v Nevadě leží mezi rovnoběžnými horskými hřbety. Voda z tajícího sněhu se na úpatí rozlévá po štěrkových náplavech a vsakuje se do dna údolí. Vyznačené povodí měří od severu k jihu asi 125 kilometrů a od západu k východu 72 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Great_Basin"},
  "inland-td-dd67c26ef1ffce41":{"desc":"The Jornada del Muerto stretches across southern New Mexico east of the Rio Grande. Low ridges separate its dry interior from the nearby river valley. The catchment spans approximately 94 kilometres from north to south and 61 kilometres from west to east.","descCs":"Pouštní pánev Jornada del Muerto se táhne jižní částí Nového Mexika východně od řeky Rio Grande. Nízké hřbety oddělují její suché vnitrozemí od blízkého říčního údolí. Povodí měří od severu k jihu přibližně 94 kilometrů a od západu k východu 61 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Jornada_del_Muerto"},
  "inland-td-e399503160551ca2":{"desc":"Tule Valley runs north to south between the House Range and the Confusion Range in western Utah. Springs sustain small marshes on the otherwise dry valley floor. The mapped basin extends approximately 86 km from north to south and 38 km from west to east.","descCs":"Údolí Tule se táhne od severu k jihu mezi pohořími House a Confusion na západě Utahu. Na jinak suchém dně údolí se díky pramenům udržují malé ostrůvky mokřadů. Vyznačené povodí měří od severu k jihu zhruba 86 kilometrů a od západu k východu 38 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Tule_Valley"},
  "inland-td-69f7fe42d0b6539d":{"desc":"Pine Valley Wash follows the floor of a long valley in western Utah. Short streams descend from the surrounding ranges and lose water in gravel at the foot of the slopes. The basin spans approximately 38 km from west to east and 71 km from north to south.","descCs":"Pine Valley Wash sleduje dno protáhlého údolí v západním Utahu. Krátké toky stékají z okolních hor a část jejich vody se ztrácí ve štěrkových nánosech na úpatí. Vyznačené povodí měří od západu k východu zhruba 38 kilometrů a od severu k jihu 71 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Great_Basin"},
  "inland-td-00ed22e739da65d9":{"desc":"Soda Lake occupies the lowest part of California’s Carrizo Plain. Winter rain fills the shallow alkaline lake, leaving a white crust of salts as the water evaporates. The catchment spans approximately 56 km from west to east and 55 km from north to south.","descCs":"Jezero Soda leží v nejnižší části kalifornské pláně Carrizo. Zimní deště naplní mělké zásadité jezero a po odpaření vody zůstává na jeho dně bílá solná krusta. Vyznačené povodí měří od západu k východu zhruba 56 kilometrů a od severu k jihu 55 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Soda_Lake_(San_Luis_Obispo_County)"},
  "inland-td-fd3c0a2f81a981f9":{"desc":"The Truckee River is the only outlet of Lake Tahoe. It crosses the Sierra Nevada into Nevada, passes through Reno and ends at Pyramid Lake in the Great Basin. The basin spans roughly 110 kilometres from west to east and 185 kilometres from north to south.","descCs":"Řeka Truckee je jediným odtokem z jezera Tahoe. Přes Sierru Nevadu míří do státu Nevada, protéká městem Reno a končí v jezeře Pyramid ve Velké pánvi. Povodí vyznačené na mapě měří od západu k východu zhruba 110 kilometrů a od severu k jihu 185 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Truckee_River"},
  "inland-td-bd2b913f0a962de3":{"desc":"The Chewaucan River feeds Lake Abert below the steep Abert Rim in southern Oregon. Brine shrimp thrive in the shallow alkaline water and feed migrating birds. The catchment spans about 67 kilometres from north to south and 62 kilometres from west to east.","descCs":"Řeka Chewaucan napájí jezero Abert pod strmým srázem Abert Rim na jihu Oregonu. V mělké zásadité vodě se daří žábronožkám, kterými se živí tažní ptáci. Povodí vyznačené na mapě měří od severu k jihu zhruba 67 kilometrů a od západu k východu 62 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Abert"},
  "inland-td-d98427bb7d29c449":{"desc":"Devils Lake lies in a closed depression in North Dakota. During long wet periods its rising waters merge with neighbouring lakes and flood roads and farmland. The basin spans roughly 130 kilometres from north to south and 115 kilometres from west to east.","descCs":"Devils Lake leží v uzavřené sníženině v Severní Dakotě. Během dlouhých vlhkých období hladina stoupá, jezero se spojuje s okolními jezery a zaplavuje silnice i pole. Povodí měří od severu k jihu přibližně 130 kilometrů a od západu k východu 115 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Devils_Lake_(North_Dakota)"},
  "inland-td-af09d590c487694c":{"desc":"Warner Valley in southern Oregon holds a chain of shallow lakes between steep fault scarps. In wet years water spills from one lake to the next across low divides. The mapped catchment spans roughly 130 km from north to south and 71 km from west to east.","descCs":"V údolí Warner na jihu Oregonu leží mezi strmými zlomovými svahy řetězec mělkých jezer. Ve vlhkých letech přetéká voda přes nízká rozvodí z jednoho jezera do druhého. Povodí měří od severu k jihu přibližně 130 kilometrů a od západu k východu 71 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Warner_Valley"},
  "inland-td-88983021a11f4334":{"desc":"The Whitewater River descends from the San Bernardino Mountains into the Coachella Valley. Its lower course leads south to the Salton Sea below sea level. The catchment spans roughly 210 kilometres from north to south and 205 kilometres from west to east.","descCs":"Řeka Whitewater sestupuje z pohoří San Bernardino do údolí Coachella. Dolní tok směřuje k jihu do slaného jezera Salton Sea, jehož hladina leží pod úrovní moře. Vyznačené povodí měří od severu k jihu asi 210 kilometrů a od západu k východu 205 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Whitewater_River_(California)"},
  "inland-td-5ec2ec950088264b":{"desc":"The Silvies and Donner und Blitzen rivers enter Malheur Lake from opposite sides of Oregon’s Harney Basin. In wet years the lake spills west towards Harney Lake. The mapped basin spans approximately 120 km from west to east and 200 km from north to south.","descCs":"Řeky Silvies a Donner und Blitzen přitékají do jezera Malheur z opačných stran oregonské pánve Harney. Ve vlhkých letech přetéká voda na západ k jezeru Harney. Vyznačené povodí měří od západu k východu zhruba 120 kilometrů a od severu k jihu 200 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Malheur_Lake"},
  "inland-td-cdf6246652cccabb":{"desc":"Cooper Creek, the Diamantina and the Georgina carry floods from inland Queensland towards Lake Eyre. Much of the water spreads across vast floodplains before reaching the lake. The basin spans about 1,535 km from west to east and 1,290 km from north to south.","descCs":"Cooper Creek, Diamantina a Georgina přivádějí povodňovou vodu z vnitrozemí Queenslandu k Eyrovu jezeru. Velká část vody se cestou rozlévá po rozsáhlých říčních nivách. Povodí měří od západu k východu asi 1 535 kilometrů a od severu k jihu 1 290 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Lake_Eyre_basin"},
  "inland-td-2c25fb1de32e924e":{"desc":"The Bear River rises in Utah’s Uinta Mountains and loops through Wyoming and Idaho before returning to Utah. It supplies more water to Great Salt Lake than any other river. The catchment spans about 375 km from west to east and 600 km from north to south.","descCs":"Řeka Bear pramení v pohoří Uinta v Utahu a obloukem přes Wyoming a Idaho se vrací zpět do Utahu. Do Velkého solného jezera přivádí více vody než kterákoli jiná řeka. Povodí měří od západu k východu přibližně 375 kilometrů a od severu k jihu 600 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Bear_River_(Great_Salt_Lake)"},
  "inland-td-0d45b2689c7105af":{"desc":"Truxton Wash carries storm runoff into Hualapai Valley in northwestern Arizona. The valley drains towards Red Lake, a dry lake bed enclosed by desert mountains. The mapped basin extends approximately 79 km from north to south and 100 km from west to east.","descCs":"Truxton Wash přivádí vodu z bouřek do údolí Hualapai na severozápadě Arizony. Voda z údolí směřuje k Red Lake, vyschlému jezernímu dnu obklopenému pouštními horami. Území na mapě měří od severu k jihu asi 79 kilometrů a od západu k východu 100 kilometrů.","urlwiki":"https://en.wikipedia.org/wiki/Hualapai_Valley"},
  "inland-td-e525c9038820d323":{"desc":"Boradilla lies on the inland plains of New South Wales near the Darling River. Low rises steer rainwater into local hollows where it can linger after a storm. The catchment spans about 34 kilometres from north to south and 36 kilometres from west to east.","descCs":"Boradilla leží na vnitrozemských pláních Nového Jižního Walesu poblíž řeky Darling. Nízké vyvýšeniny svádějí dešťovou vodu do mělkých prohlubní, kde se po bouřce drží i delší dobu. Území na mapě měří od severu k jihu asi 34 km a od západu k východu 36 km.","urlwiki":"https://en.wikipedia.org/wiki/Darling_River"}
 };
 const drainageData='data/drainage-regions.geojson?v=2';
 window.rmEarthDrainageRegions=window.rmRegisterLayer({
  id:'67',key:'drainage-regions',selectionParam:'drainage',geometry:'polygon',
  data:'/'+drainageData,fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/'+drainageData,
  minFeatures:drainageGroups.length,loadSupplement:inlandDrainage,transformData:splitInlandDrainage,
  featureDetails:f=>drainageDetails[f.properties.id],
  color:f=>{if(f.properties.inlandColor)return f.properties.inlandColor;const id=String(f.properties.id);const group=drainageGroups.find(g=>g.value===id);if(group)return group.color;let hash=0;for(const ch of id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))>>>0;return inlandColors[hash%inlandColors.length];},
  featureName:f=>/^cs(?:-|$)/i.test(document.documentElement.lang)?f.properties.nameCs:f.properties.name,
  background:false,globeMode:'texture',outline:'#748e91',outlineWidth:.65,
  landCoverage:{path:'data/river-basins-land.geojson?v=2',color:basinLandGapColor},
  credit:'Drainage: <a href="https://doi.org/10.6084/m9.figshare.c.3739145">Tedesco et al. (2017)</a>, GRDC and <a href="https://www.hydrosheds.org/products/hydrobasins">HydroBASINS / WWF</a>. Ocean boundaries: Natural Earth.',
  legend:'note',legendRows:[
   ...drainageGroups.slice(0,5).map(group=>({...group,symbol:'area'})),
   {colors:inlandColors.slice(0,6),name:'Endorheic basins',nameCs:'Bezodtoká povodí',symbol:'area'},
   {color:basinLandGapColor,name:'Land without drainage data',nameCs:'Pevnina bez údajů o odtoku',symbol:'area'}
  ]
 });

 // Ice summaries based on the linked English Wikipedia articles. Extents and inventory dates refer to the mapped features.
 const iceDetails={
  "glacier-143":{"desc":"This icefield lies west of Athabasca Pass in the Canadian Rockies. In 1827 the naturalist David Douglas climbed nearby Mount Brown and greatly overestimated its height. The area shown here spans about 24 km from west to east and 72 km from north to south.","descCs":"Ledové pole leží západně od průsmyku Athabasca v kanadských Skalnatých horách. Přírodovědec David Douglas vystoupil roku 1827 na horu Mount Brown a značně nadhodnotil její výšku. Vyznačená oblast měří asi 24 km od západu k východu a 72 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Mount_Brown_(British_Columbia)"},
  "glacier-148":{"desc":"The Braithwaite Icefield lies in the Cariboo Mountains of British Columbia. These mountains form the northern end of the Columbia Mountains, west of the main crest of the Canadian Rockies. The mapped area lies between the parallels of 52.5° N and 52.6° N.","descCs":"Ledové pole Braithwaite leží v pohoří Cariboo v Britské Kolumbii. Toto pásmo tvoří severní výběžek Kolumbijských hor západně od hlavního hřebene kanadských Skalnatých hor. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 52,5° s. š. a 52,6° s. š.","wiki":"https://en.wikipedia.org/wiki/Cariboo_Mountains"},
  "glacier-152":{"desc":"Mount Hooker stands on the border between Alberta and British Columbia. In 1827 the naturalist David Douglas named the peak above this icefield after the British botanist William Jackson Hooker. From north to south, the mapped area measures roughly 22 km.","descCs":"Mount Hooker leží na hranici Alberty a Britské Kolumbie. Přírodovědec David Douglas pojmenoval horu nad ledovým polem v roce 1827 po britském botanikovi Williamu Jacksonu Hookerovi. V severojižním směru měří vyznačená ledová plocha přibližně 22 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Mount_Hooker_(Canada)"},
  "glacier-206":{"desc":"Homathko is one of the largest icefields in the southern Coast Mountains of British Columbia. Official maps called it the Homathko Snowfield from 1950 until the name changed in 1976. From north to south, the area shown here measures roughly 53 kilometres.","descCs":"Homathko patří k největším ledovým polím v jižní části Pobřežních hor v Britské Kolumbii. Od roku 1950 neslo úřední název Homathko Snowfield, který se roku 1976 změnil na Homathko Icefield. V severojižním směru měří ledová plocha na mapě asi 53 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Homathko_Icefield"},
  "glacier-214":{"desc":"The Clachnacudainn Icefield crowns the mountains northeast of Revelstoke in British Columbia. Below the ice, the slopes of the Selkirk Mountains descend to the valley of the Columbia River. The mapped ice stretches roughly 8 km in a north–south direction.","descCs":"Ledové pole Clachnacudainn pokrývá hory severovýchodně od města Revelstoke v Britské Kolumbii. Pod ledem se svahy pohoří Selkirk svažují k hlubokému údolí řeky Columbia. Vyznačená ledová plocha měří zhruba 9 km od západu k východu a 8 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Mount_Revelstoke_National_Park"},
  "glacier-215":{"desc":"The Albert Icefield lies in the Selkirk Mountains of southeastern British Columbia. The Columbia River makes a great bend around the northern end of these mountains before flowing south. The area shown here extends roughly 21 kilometres from west to east.","descCs":"Ledové pole Albert leží v pohoří Selkirk na jihovýchodě Britské Kolumbie. Řeka Columbia obtéká severní konec tohoto pohoří mohutným obloukem a poté se obrací k jihu. Oblast na mapě měří asi 21 kilometrů od západu k východu a 16 kilometrů od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Selkirk_Mountains"},
  "glacier-228":{"desc":"The Plateau Icefield lies in the Pacific Ranges of British Columbia. Moist winds from the Pacific rise over these coastal mountains, bringing heavy snowfall to the high country above the fjords. From north to south, the mapped area measures roughly 20 km.","descCs":"Ledové pole Plateau leží v pásmu Pacific Ranges v Britské Kolumbii. Vlhký vzduch od Tichého oceánu stoupá po svazích pobřežních hor a přináší do výšin nad fjordy vydatné sněžení. V severojižním směru měří vyznačená ledová plocha přibližně 20 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Pacific_Ranges"},
  "glacier-230":{"desc":"The Pemberton Icefield forms a rough triangle with its tip pointing north. It is the southernmost of the great icefields along the Pacific Ranges in the Coast Mountains of British Columbia. The mapped ice lies between the parallels of 50.2° N and 50.6° N.","descCs":"Ledové pole Pemberton má zhruba tvar trojúhelníku s vrcholem obráceným k severu. Z velkých ledových polí v pásmu Pacific Ranges v Pobřežních horách Britské Kolumbie leží nejjižněji. Zakreslená plocha se rozkládá mezi rovnoběžkami 50,2° s. š. a 50,6° s. š.","wiki":"https://en.wikipedia.org/wiki/Pemberton_Icefield"},
  "glacier-256":{"desc":"The Cambria Icefield lies southeast of Stewart in northwestern British Columbia. Pacific storms bring heavy snow to the Boundary Ranges, the mountains that separate much of Alaska from Canada. The mapped area spans about 49 kilometres from north to south.","descCs":"Ledové pole Cambria leží jihovýchodně od města Stewart na severozápadě Britské Kolumbie. Bouře od Tichého oceánu přinášejí vydatné sněžení do pohoří Boundary Ranges na pomezí Kanady a Aljašky. Vyznačená ledová plocha měří od severu k jihu přibližně 49 km.","wiki":"https://en.wikipedia.org/wiki/Cambria_Icefield"},
  "glacier-273":{"desc":"The Lyell Icefield lies along the divide between Alberta and British Columbia. Five distinct summits form Mount Lyell in the Canadian Rockies, the highest reaching nearly 3,500 metres. The area shown here lies between the parallels of 51.6° N and 52° N.","descCs":"Ledové pole Lyell se táhne podél rozvodí na hranici Alberty a Britské Kolumbie. Horu Mount Lyell v kanadských Skalnatých horách tvoří pět vrcholů, nejvyšší měří téměř 3 500 metrů. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 51,6° s. š. a 52° s. š.","wiki":"https://en.wikipedia.org/wiki/Mount_Lyell_(Canada)"},
  "glacier-274":{"desc":"Southeast of Bella Coola, the Monarch Icefield rises west of the headwaters of the Atnarko River. It is the northernmost of the large icefields in the Pacific Ranges of British Columbia. The area shown here stretches about 74 km in a north–south direction.","descCs":"Ledové pole Monarch leží jihovýchodně od města Bella Coola a západně od pramenů řeky Atnarko. Je nejsevernějším z velkých ledových polí v pásmu Pacific Ranges v Britské Kolumbii. Vyznačená ledová plocha se táhne od severu k jihu přibližně 74 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Monarch_Icefield"},
  "glacier-546":{"desc":"The Barnes Ice Cap on Baffin Island preserves some of Canada’s oldest ice, dating back more than 20,000 years. Between 2004 and 2006 its surface fell by about a metre a year as the ice thinned. The area shown here extends roughly 114 km from west to east.","descCs":"Barnesova ledová čapka na Baffinově ostrově uchovává jeden z nejstarších ledů v Kanadě. Část je stará přes 20 000 let. V letech 2004 až 2006 klesal povrch čapky asi o metr ročně. Od západu k východu měří vyznačená ledová plocha přibližně 114 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Barnes_Ice_Cap"},
  "glacier-611":{"desc":"The Steacie Ice Cap covers high ground on southern Axel Heiberg Island in the Canadian Arctic. Farther north on the same island, the larger Müller Ice Cap feeds another system of valley glaciers. From north to south, the mapped ice measures roughly 85 km.","descCs":"Steacieho ledová čapka pokrývá vysočinu na jihu ostrova Axela Heiberga v kanadské Arktidě. Severněji na témže ostrově napájí větší Müllerova čapka další soustavu údolních ledovců. V severojižním směru měří vyznačená ledová plocha přibližně 85 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Axel_Heiberg_Island"},
  "glacier-870":{"desc":"This patch of ice lies in the mountains of Swedish Lapland north of Kebnekaise. Sweden’s highest mountain has two summits, one of bare rock and the other capped by a shrinking glacier. From north to south, the area shown here measures about 11 kilometres.","descCs":"Tato ledová plocha leží v horách švédského Laponska v oblasti severně od hory Kebnekaise. Nejvyšší hora Švédska má dva vrcholy. Jeden tvoří holá skála, na druhém leží zmenšující se ledovec. V severojižním směru měří ledová plocha na mapě asi 11 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Kebnekaise"},
  "glacier-872":{"desc":"The ice near Hambergs jökel lies among the high peaks of Sarek in Swedish Lapland. The national park, established in 1909, protects a landscape of glaciers, steep ridges and deep river valleys. From north to south, the area shown here measures about 5 km.","descCs":"Led v okolí Hambergs jökel leží mezi vysokými štíty Sareku ve švédském Laponsku. Národní park založený roku 1909 chrání krajinu ledovců, strmých horských hřebenů a hlubokých říčních údolí. V severojižním směru měří vyznačená ledová plocha asi 5 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Sarek_National_Park"},
  "glacier-885":{"desc":"Drangajökull is Iceland’s northernmost glacier. It spreads over the southern foothills of the Hornstrandir peninsula in the Westfjords and lies entirely below 1,000 metres above sea level. The mapped area lies between the parallels of 66.1° N and 66.2° N.","descCs":"Drangajökull je nejsevernější ledovec Islandu. Rozkládá se na jižním úpatí hor poloostrova Hornstrandir v oblasti Západních fjordů a celý leží v nadmořské výšce pod tisíc metrů. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 66,1° s. š. a 66,2° s. š.","wiki":"https://en.wikipedia.org/wiki/Drangaj%C3%B6kull"},
  "glacier-888":{"desc":"Myrkarjökull lies in the mountains of Tröllaskagi in northern Iceland. The peninsula projects into the Greenland Sea between two long fjords, Skagafjörður to the west and Eyjafjörður to the east. The outline lies between the parallels of 65.6° N and 65.7° N.","descCs":"Myrkarjökull leží v horách poloostrova Tröllaskagi na severu Islandu. Poloostrov vybíhá do Grónského moře mezi dlouhými fjordy Skagafjörður na západě a Eyjafjörður na východě. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 65,6° s. š. a 65,7° s. š.","wiki":"https://en.wikipedia.org/wiki/Tr%C3%B6llaskagi"},
  "glacier-889":{"desc":"Hofsjökull hides a large active volcano of the same name beneath its ice in the Icelandic Highlands. Only Vatnajökull and Langjökull cover larger areas of Iceland. Its name means “temple glacier”. The outline lies between the parallels of 64.6° N and 65° N.","descCs":"Pod ledovou čapkou Hofsjökull v islandském vnitrozemí se skrývá stejnojmenná činná sopka. Na Islandu jsou větší jen Vatnajökull a Langjökull. Název znamená „chrámový ledovec“. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 64,6° s. š. a 65° s. š.","wiki":"https://en.wikipedia.org/wiki/Hofsj%C3%B6kull"},
  "glacier-890":{"desc":"Langjökull means “long glacier” in Icelandic. Its elongated shape follows the line of volcanic activity in the western Highlands. Only Vatnajökull covers a larger area of Iceland. From north to south, the ice shown on the map measures about 49 kilometres.","descCs":"Langjökull znamená v islandštině „dlouhý ledovec“. Protáhlý tvar čapky sleduje směr sopečného pásma v západní části islandské vysočiny. Větší plochu na Islandu pokrývá jen Vatnajökull. V severojižním směru měří vyznačená ledová plocha zhruba 49 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Langj%C3%B6kull"},
  "glacier-892":{"desc":"Tungnafellsjökull covers a volcano of the same name northwest of Vatnajökull in central Iceland. The volcano, also known as Vonarskarð, rises to an elevation of about 1,520 metres. The ice shown on the map lies between the parallels of 64.7° N and 64.8° N.","descCs":"Tungnafellsjökull pokrývá stejnojmennou sopku ve středním Islandu severozápadně od ledovce Vatnajökull. Sopka známá také jako Vonarskarð dosahuje výšky kolem 1 520 metrů nad mořem. Zakreslená plocha se rozkládá mezi rovnoběžkami 64,7° s. š. a 64,8° s. š.","wiki":"https://en.wikipedia.org/wiki/Tungnafellsj%C3%B6kull"},
  "glacier-893":{"desc":"Þrándarjökull lies in the mountains of eastern Iceland, about 20 kilometres northeast of Vatnajökull. A smaller neighbour to the southwest shares the name Hofsjökull with a much larger ice cap. The outline lies between the parallels of 64.7° N and 64.7° N.","descCs":"Þrándarjökull leží v horách východního Islandu asi 20 kilometrů severovýchodně od Vatnajökullu. Jihozápadně od něj leží malý Hofsjökull, jmenovec mnohem větší čapky ve vnitrozemí. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 64,7° s. š. a 64,7° s. š.","wiki":"https://en.wikipedia.org/wiki/%C3%9Er%C3%A1ndarj%C3%B6kull"},
  "glacier-894":{"desc":"Tindfjallajökull lends its name to the stratovolcano beneath it in southern Iceland. The rocky Tindfjöll ridge extends south from the ice, and its name translates as “peak mountains”. The area shown here lies between the parallels of 63.8° N and 63.8° N.","descCs":"Tindfjallajökull dal jméno stratovulkánu, který se pod ním skrývá na jihu Islandu. Z jižního okraje ledovce vybíhá skalnatý hřeben Tindfjöll, jehož název odkazuje na špičaté vrcholy. Vyznačená oblast se rozkládá mezi rovnoběžkami 63,8° s. š. a 63,8° s. š.","wiki":"https://en.wikipedia.org/wiki/Tindfjallaj%C3%B6kull"},
  "glacier-944":{"desc":"Svartisen is the shared name of two glaciers in Nordland, northern Norway. The Glomdalen valley divides the western ice cap from the eastern one in the mountains of Saltfjellet. The outline spans about 36 km from west to east and 31 km from north to south.","descCs":"Svartisen je společný název dvou ledovců v kraji Nordland na severu Norska. Západní a východní ledovou čapku v pohoří Saltfjellet od sebe odděluje údolí Glomdalen. Vyznačená oblast měří asi 36 kilometrů od západu k východu a 31 kilometrů od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Svartisen"},
  "glacier-945":{"desc":"Vatnajökull holds more ice than any other glacier in Iceland. Several active volcanoes lie beneath the ice cap. During eruptions, meltwater can burst out across the sandy plains of the south coast. The mapped area extends roughly 144 km from west to east.","descCs":"Vatnajökull obsahuje nejvíce ledu ze všech islandských ledovců. Pod čapkou leží několik činných sopek. Při erupcích se voda z tajícího ledu může prudce rozlít po písečných pláních jižního pobřeží. Od západu k východu měří ledová plocha na mapě asi 144 km.","wiki":"https://en.wikipedia.org/wiki/Vatnaj%C3%B6kull"},
  "glacier-946":{"desc":"Jostedalsbreen is the largest glacier on mainland Europe. From a high plateau in western Norway, tongues of ice such as Nigardsbreen and Briksdalsbreen descend into steep valleys on opposite sides. From north to south, the mapped ice measures about 58 km.","descCs":"Jostedalsbreen je největší ledovec evropské pevniny. Z náhorní plošiny na západě Norska sestupují do údolí na protilehlých stranách ledovcové splazy Nigardsbreen a Briksdalsbreen. V severojižním směru měří vyznačená ledová plocha přibližně 58 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Jostedalsbreen"},
  "glacier-1509":{"desc":"Flade Isblink forms a separate ice cap on the peninsula of Crown Prince Christian Land in northeastern Greenland. Danish geologist Lauge Koch mapped it from the air and named it in 1933. From north to south, the ice shown on the map measures about 133 km.","descCs":"Flade Isblink tvoří samostatnou ledovou čapku na poloostrově Země korunního prince Kristiána na severovýchodě Grónska. Dánský geolog Lauge Koch ji mapoval ze vzduchu a roku 1933 pojmenoval. V severojižním směru měří zakreslená plocha zhruba 133 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Flade_Isblink"},
  "glacier-1558":{"desc":"The Penny Ice Cap is a surviving piece of the Laurentide Ice Sheet that once covered much of Canada. It forms a high barrier between deep fjords on Baffin Island’s Cumberland Peninsula. From north to south, the mapped area measures roughly 124 kilometres.","descCs":"Pennyho ledová čapka je pozůstatkem laurentidského ledovce, který kdysi pokrýval velkou část Kanady. Na poloostrově Cumberland na Baffinově ostrově tvoří vysokou bariéru mezi hlubokými fjordy. V severojižním směru měří zakreslená plocha asi 124 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Penny_Ice_Cap"},
  "glacier-1566":{"desc":"The highest point on Devon Island in the Canadian Arctic is the summit of its eastern ice cap, 1,921 metres above the sea. At its thickest the ice reaches about 880 metres down to the bedrock. The outline lies between the parallels of 74.5° N and 75.8° N.","descCs":"Nejvyšším bodem ostrova Devon v kanadské Arktidě je vrchol ledové čapky na východě ostrova ve výšce 1 921 metrů nad mořem. V nejmocnější části dosahuje tloušťka ledu asi 880 metrů. Zakreslená plocha se rozkládá mezi rovnoběžkami 74,5° s. š. a 75,8° s. š.","wiki":"https://en.wikipedia.org/wiki/Devon_Ice_Cap"},
  "glacier-1579":{"desc":"The Agassiz Ice Cap lies on eastern Ellesmere Island in the Canadian Arctic. It occupies the high ground between the North Ellesmere Ice Field to the north and the Prince of Wales Icefield to the south. The outline extends about 240 km from west to east.","descCs":"Agassizova ledová čapka leží na východě Ellesmerova ostrova v kanadské Arktidě. Pokrývá vysočinu mezi ledovým polem North Ellesmere na severu a ledovým polem prince z Walesu na jihu. Od západu k východu měří ledová plocha na mapě přibližně 240 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Agassiz_Ice_Cap"},
  "glacier-1580":{"desc":"The Manson Icefield lies on southeastern Ellesmere Island in Nunavut. Across Smith Sound to the east lies Greenland, and to the south Jones Sound separates Ellesmere from Devon Island. The area shown here stretches about 122 km in a north–south direction.","descCs":"Ledové pole Manson leží na jihovýchodě Ellesmerova ostrova v Nunavutu. Na východě za Smithovým průlivem leží Grónsko a na jihu odděluje Ellesmerův ostrov od Devonu Jonesův průliv. Vyznačená ledová plocha se táhne od severu k jihu přibližně 122 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Ellesmere_Island"},
  "glacier-1582":{"desc":"The Prince of Wales Icefield covers mountains along the eastern side of Ellesmere Island. These ranges belong to the Arctic Cordillera, which follows the northeastern shores of Arctic Canada. From north to south, the area shown here measures about 208 km.","descCs":"Ledové pole prince z Walesu pokrývá hory při východním okraji Ellesmerova ostrova. Horská pásma patří k Arktickým Kordillerám, které se táhnou podél severovýchodního pobřeží Kanady. V severojižním směru měří ledová plocha na mapě přibližně 208 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Prince_of_Wales_Icefield"},
  "glacier-1585":{"desc":"The Sydkap Ice Cap occupies high ground near the southern end of Ellesmere Island. Jones Sound separates this part of the Canadian Arctic from the mountains of Devon Island to the south. From north to south, the mapped area measures roughly 81 kilometres.","descCs":"Čapka Sydkap pokrývá vyvýšeniny u jižního konce Ellesmerova ostrova. Jonesův průliv odděluje tuto část kanadské Arktidy od hor na ostrově Devon, který leží jižněji. Vyznačená ledová plocha měří přibližně 74 km od západu k východu a 81 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Ellesmere_Island"},
  "glacier-1588":{"desc":"This northern ice cap spreads across Grant Land on Ellesmere Island. The mountains here stand between the deep fjords of the Canadian Arctic and Cape Columbia, the northernmost point in Canada. The outline lies between the parallels of 80.8° N and 83° N.","descCs":"Severní ledová čapka se rozkládá v Grantově zemi na Ellesmerově ostrově. Hory tu vystupují mezi hlubokými fjordy kanadské Arktidy a mysem Columbia, nejsevernějším bodem Kanady. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 80,8° s. š. a 83° s. š.","wiki":"https://en.wikipedia.org/wiki/Grant_Land"},
  "glacier-1591":{"desc":"The Müller Ice Cap blankets the mountains of Axel Heiberg Island in Nunavut. Valley glaciers carry ice away from its high interior, while the separate Steacie Ice Cap lies farther south. From north to south, the ice shown on the map measures about 211 km.","descCs":"Müllerova ledová čapka pokrývá hory ostrova Axela Heiberga v Nunavutu. Z vysoko položeného středu odvádějí led do údolí jednotlivé splazy. Jižněji leží samostatná Steacieho čapka. V severojižním směru měří vyznačená ledová plocha přibližně 211 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Axel_Heiberg_Island"},
  "glacier-1595":{"desc":"Barentsjøkulen covers much of Barentsøya in the Norwegian archipelago of Svalbard. The glacier takes its name from the island, which in turn honours the Dutch Arctic explorer Willem Barentsz. The outline lies between the parallels of 78.2° N and 78.6° N.","descCs":"Barentsjøkulen pokrývá velkou část ostrova Barentsøya v norském souostroví Špicberky. Ledovec nese jméno ostrova, které připomíná nizozemského polárníka Willema Barentse. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 78,2° s. š. a 78,6° s. š.","wiki":"https://en.wikipedia.org/wiki/Barentsj%C3%B8kulen"},
  "glacier-1599":{"desc":"Holtedahlfonna fills the high ground between Wijdefjorden and Kongsfjorden in Haakon VII Land on Spitsbergen. Its name commemorates the Norwegian geologist and polar explorer Olaf Holtedahl. The outline stretches roughly 150 km in a north–south direction.","descCs":"Holtedahlfonna pokrývá vysočinu mezi fjordy Wijdefjorden a Kongsfjorden v Zemi Haakona VII. na ostrově Západní Špicberk. Jméno připomíná norského geologa a polárníka Olafa Holtedahla. Vyznačená ledová plocha se táhne od severu k jihu zhruba 150 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Holtedahlfonna"},
  "glacier-1601":{"desc":"Vestfonna covers the western part of Nordaustlandet in Svalbard. A corridor of exposed land separates it from Austfonna, the larger ice cap that dominates the eastern part of the island. The mapped area lies between the parallels of 79.7° N and 80.3° N.","descCs":"Vestfonna pokrývá západní část ostrova Nordaustlandet na Špicberkách. Pás nezaledněné půdy ji odděluje od větší čapky Austfonna, která zabírá většinu východní části ostrova. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 79,7° s. š. a 80,3° s. š.","wiki":"https://en.wikipedia.org/wiki/Vestfonna"},
  "glacier-1602":{"desc":"Bråsvellbreen carries ice south from the dome of Austfonna to the sea on Nordaustlandet in Svalbard. A sudden surge in the 1930s pushed its broad front several kilometres out into the sea. From north to south, the mapped ice measures about 116 kilometres.","descCs":"Bråsvellbreen odvádí led z čapky Austfonna k jižnímu pobřeží ostrova Nordaustlandet na Špicberkách. Při prudkém zrychlení ve třicátých letech 20. století postoupilo čelo o několik kilometrů do moře. V severojižním směru měří zakreslená plocha asi 116 km.","wiki":"https://en.wikipedia.org/wiki/Brasvellbreen"},
  "glacier-1604":{"desc":"Edgeøyjøkulen is an ice cap on Edgeøya in southeastern Svalbard. It covers the eastern highlands of the island, south of the narrow strait that separates Edgeøya from Barentsøya. The ice shown on the map lies between the parallels of 77.3° N and 77.9° N.","descCs":"Edgeøyjøkulen je ledová čapka na ostrově Edgeøya na jihovýchodě Špicberků. Pokrývá východní vysočinu jižně od úzkého průlivu, který odděluje ostrovy Edgeøya a Barentsøya. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 77,3° s. š. a 77,9° s. š.","wiki":"https://en.wikipedia.org/wiki/Edge%C3%B8yj%C3%B8kulen"},
  "glacier-1608":{"desc":"The Albanov Ice Cap lies on October Revolution Island in Russia’s High Arctic. Several separate domes of ice rise above the island, the largest in the Severnaya Zemlya archipelago. From north to south, the mapped area measures approximately 26 kilometres.","descCs":"Albanovova ledová čapka leží na ostrově Říjnové revoluce v ruské Arktidě. Nad povrchem tohoto největšího ostrova souostroví Severní země se zvedá několik samostatných ledových dómů. V severojižním směru měří vyznačená ledová plocha přibližně 26 kilometrů.","wiki":"https://en.wikipedia.org/wiki/October_Revolution_Island"},
  "glacier-1609":{"desc":"The Karpinsky Ice Cap is the largest of the ice caps on October Revolution Island in the Russian Arctic. Its high dome, also known as Mount Karpinsky, is the summit of Severnaya Zemlya. The area shown here stretches about 134 km in a north–south direction.","descCs":"Karpinského ledová čapka je největší na ostrově Říjnové revoluce v ruské Arktidě. Její vrchol známý také jako hora Karpinského je nejvyšším bodem souostroví Severní země. Vyznačená oblast měří přibližně 55 km od západu k východu a 134 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Karpinsky_Ice_Cap"},
  "glacier-1611":{"desc":"The Academy of Sciences Ice Cap covers much of Komsomolets Island in the Russian Arctic. It is the largest continuous mass of glacier ice in Russia and dominates northern Severnaya Zemlya. The area shown here extends about 99 kilometres from west to east.","descCs":"Ledová čapka Akademie věd pokrývá velkou část ostrova Komsomolec v ruské Arktidě. Na severu souostroví Severní země tvoří nejrozsáhlejší souvislou masu ledovcového ledu v Rusku. Od západu k východu měří vyznačená ledová plocha přibližně 99 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Academy_of_Sciences_Ice_Cap"},
  "glacier-1615":{"desc":"The Rusanov Ice Cap rises on northern October Revolution Island. It shares the largest island of Russia’s Severnaya Zemlya archipelago with the Albanov and Karpinsky ice caps. The outline spans about 36 km from west to east and 43 km from north to south.","descCs":"Rusanovova ledová čapka se zvedá na severu ostrova Říjnové revoluce. Na tomto největším ostrově ruského souostroví Severní země leží také ledové čapky Albanova a Karpinského. Vyznačená oblast měří zhruba 36 km od západu k východu a 43 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/October_Revolution_Island"},
  "glacier-1625":{"desc":"The Southern Patagonian Ice Field straddles the Andes between Chile and Argentina. The larger of two surviving parts of the Patagonian Ice Sheet feeds glaciers including Perito Moreno and Upsala. From north to south, the mapped area measures about 376 km.","descCs":"Jihopatagonské ledové pole leží v Andách na pomezí Chile a Argentiny. Větší ze dvou pozůstatků někdejšího patagonského ledového příkrovu napájí mimo jiné ledovce Perito Moreno a Upsala. V severojižním směru měří ledová plocha na mapě zhruba 376 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Southern_Patagonian_Ice_Field"},
  "glacier-1628":{"desc":"The Northern Patagonian Ice Field lies entirely within Laguna San Rafael National Park in Chile. The smaller of Patagonia’s two great ice fields feeds San Rafael Glacier on its western side. From north to south, the area shown here measures about 124 km.","descCs":"Severopatagonské ledové pole leží celé uvnitř chilského národního parku Laguna San Rafael. Západní okraj menšího ze dvou velkých ledových polí Patagonie napájí ledovec San Rafael. V severojižním směru měří vyznačená ledová plocha přibližně 124 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Northern_Patagonian_Ice_Field"},
  "glacier-1631":{"desc":"This ice lies on the Rallier du Baty Peninsula at the southwestern tip of Grande Terre. The island is the largest in the Kerguelen archipelago in the subantarctic waters of the Indian Ocean. The mapped ice lies between the parallels of 49.7° S and 49.5° S.","descCs":"Led pokrývá část poloostrova Rallier du Baty na jihozápadě ostrova Grande Terre. Ten je největším z Kerguelenových ostrovů v subantarktických vodách jižního Indického oceánu. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 49,7° j. š. a 49,5° j. š.","wiki":"https://en.wikipedia.org/wiki/Rallier_du_Baty_Peninsula"},
  "glacier-1632":{"desc":"This ice clings to the slopes of Mont Ross, a stratovolcano rising 1,850 metres above the southern Indian Ocean. The highest peak of the Kerguelen Islands stands in the Gallieni Massif. The area shown here stretches about 14 km in a north–south direction.","descCs":"Led pokrývá svahy stratovulkánu Mont Ross, který se tyčí 1 850 metrů nad jižním Indickým oceánem. Nejvyšší vrchol Kerguelenových ostrovů leží v masivu Gallieni na ostrově Grande Terre. Vyznačená ledová plocha se táhne od severu k jihu zhruba 14 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Mont_Ross"},
  "glacier-1633":{"desc":"The Cook Ice Cap spreads over western Grande Terre in the Kerguelen Islands. Glaciers descend from the central dome toward deeply indented shores in the French Southern Territories. The mapped area stretches about 30 kilometres in a north–south direction.","descCs":"Cookova ledová čapka se rozkládá na západě ostrova Grande Terre v Kerguelenách. Od centrálního dómu sestupují ledovce k členitému pobřeží této části Francouzských jižních území. Vyznačená ledová plocha se táhne od severu k jihu přibližně 30 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Cook_Ice_Cap"},
  "glacier-1634":{"desc":"The Stikine Icecap straddles the border between southeastern Alaska and British Columbia. Ice flows down from the Boundary Ranges toward the fjords of the Alaska Panhandle. The mapped ice spans about 98 km from west to east and 164 km from north to south.","descCs":"Ledové pole Stikine se rozkládá na pomezí jihovýchodní Aljašky a Britské Kolumbie. Led sestupuje z horského pásma Boundary Ranges k fjordům v úzkém pobřežním výběžku Aljašky. Zakreslená plocha měří asi 98 km od západu k východu a 164 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Stikine_Icecap"},
  "glacier-1635":{"desc":"The Sargent Icefield covers mountains on the eastern side of Alaska’s Kenai Peninsula beside Prince William Sound. Its many outlets include the Chenega, Princeton and Ellsworth glaciers. The area shown here lies between the parallels of 60° N and 60.5° N.","descCs":"Ledové pole Sargent pokrývá hory na východě aljašského poloostrova Kenai u zálivu Prince Williama. Mezi četné ledovce, které z něj sestupují, patří Chenega, Princeton a Ellsworth. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 60° s. š. a 60,5° s. š.","wiki":"https://en.wikipedia.org/wiki/Sargent_Icefield"},
  "glacier-1638":{"desc":"The Harding Icefield lies in the Kenai Mountains of Alaska and extends into Kenai Fjords National Park. Named after US president Warren G. Harding, it feeds dozens of glaciers including Exit Glacier. The outline stretches from latitude 59.6° N to 60.3° N.","descCs":"Hardingovo ledové pole leží na Aljašce v pohoří Kenai a zasahuje do národního parku Kenai Fjords. Nese jméno amerického prezidenta Warrena Hardinga a napájí desítky ledovců včetně ledovce Exit. Vyznačená ledová plocha sahá od 59,6° s. š. až k 60,3° s. š.","wiki":"https://en.wikipedia.org/wiki/Harding_Icefield"},
  "sheet-1858":{"desc":"Only Antarctica holds a larger mass of ice than Greenland. The ice sheet stretches nearly 2,900 kilometres from north to south and averages about 1,670 metres in thickness. In the deepest inland areas, more than three kilometres of ice cover the bedrock.","descCs":"Více ledu než Grónsko má na Zemi jen Antarktida. Grónský ledový příkrov se táhne od severu k jihu téměř 2 900 kilometrů a jeho průměrná tloušťka dosahuje asi 1 670 metrů. V nejhlubších částech vnitrozemí leží na skalním podloží přes tři kilometry ledu.","wiki":"https://en.wikipedia.org/wiki/Greenland_ice_sheet"},
  "sheet-1860":{"desc":"Antarctica’s ice sheet covers about 98 percent of the continent and averages more than two kilometres in thickness. The Transantarctic Mountains divide it into eastern and western sections. Along much of the coast the ice flows out to sea as floating shelves.","descCs":"Antarktický ledový příkrov pokrývá asi 98 procent kontinentu a jeho průměrná tloušťka přesahuje dva kilometry. Transantarktické pohoří ho dělí na východní a západní část. Podél velké části pobřeží vybíhá led na moře v podobě plovoucích šelfových ledovců.","wiki":"https://en.wikipedia.org/wiki/Antarctic_ice_sheet"},
  "glacier-1874":{"desc":"Malaspina is the world’s largest piedmont glacier. Ice squeezed through valleys in the Saint Elias Mountains spreads into a broad fan as it reaches the coastal plain of southeastern Alaska. The mapped area stretches about 65 km in a north–south direction.","descCs":"Malaspina je největší úpatní ledovec světa. Led sevřený mezi svahy údolí v pohoří svatého Eliáše se po výstupu na pobřežní nížinu jihovýchodní Aljašky rozlévá do širokého vějíře. Vyznačená ledová plocha se táhne od severu k jihu přibližně 65 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Malaspina_Glacier"},
  "glacier-1875":{"desc":"Bering Glacier carries ice from the Bagley Icefield to Vitus Lake in Alaska. The lake lies south of Wrangell–St. Elias National Park, about ten kilometres from the Gulf of Alaska. From north to south, the ice shown on the map measures about 47 kilometres.","descCs":"Beringův ledovec odvádí led z ledového pole Bagley do jezera Vitus na Aljašce. Jezero leží jižně od národního parku Wrangell–St. Elias přibližně deset kilometrů od Aljašského zálivu. V severojižním směru měří ledová plocha na mapě přibližně 47 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Bering_Glacier"},
  "glacier-1876":{"desc":"The Kluane icefields spread across the Saint Elias Mountains near the Alaska–Yukon border. On the Canadian side, Kluane National Park and Reserve protects the slopes of Mount Logan, Canada’s highest peak. The outline extends about 372 km from west to east.","descCs":"Ledová pole Kluane se táhnou pohořím svatého Eliáše u hranice Aljašky s Yukonem. Na kanadské straně chrání národní park a rezervace Kluane svahy nejvyšší hory Kanady Mount Logan. Od západu k východu měří vyznačená ledová plocha přibližně 372 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Kluane_National_Park_and_Reserve"},
  "glacier-1877":{"desc":"The Juneau Icefield extends from the mountains north of Alaska’s capital into British Columbia. Mendenhall Glacier flows from its southern edge toward a lake on the outskirts of Juneau. From north to south, the mapped area measures roughly 132 kilometres.","descCs":"Ledové pole Juneau se táhne z Pobřežních hor severně od hlavního města Aljašky do Britské Kolumbie. Z jeho jižního okraje sestupuje ledovec Mendenhall k jezeru na okraji města Juneau. V severojižním směru měří vyznačená ledová plocha zhruba 132 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Juneau_Icefield"},
  "glacier-1878":{"desc":"The Hang Ten Icefield lies in British Columbia near the Alaskan border. Rugged mountains on its western side give way to lower hills in the east. Devils Paw is the highest peak in the area. The mapped area lies between the parallels of 58.8° N and 59° N.","descCs":"Ledové pole Hang Ten leží v Britské Kolumbii u hranice s Aljaškou. Strmé hory na západní straně přecházejí na východě v mírnější kopce. Nejvyšším vrcholem v oblasti je Devils Paw. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 58,8° s. š. a 59° s. š.","wiki":"https://en.wikipedia.org/wiki/Hang_Ten_Icefield"},
  "glacier-1880":{"desc":"The Columbia Icefield is the largest icefield in the Rocky Mountains. It straddles the divide between Alberta and British Columbia, with the Athabasca Glacier descending toward the Icefields Parkway. From north to south, the outline measures about 63 km.","descCs":"Ledové pole Columbia je největší ve Skalnatých horách. Leží na rozvodí mezi Albertou a Britskou Kolumbií. Jeden z jeho splazů, ledovec Athabasca, sestupuje k silnici Icefields Parkway. V severojižním směru měří vyznačená ledová plocha zhruba 63 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Columbia_Icefield"},
  "glacier-1881":{"desc":"Eyjafjallajökull covers a volcano near the south coast of Iceland. In 2010 magma melted part of the ice, releasing floods, while a cloud of fine ash disrupted air travel across much of Europe. The mapped area extends about 14 kilometres from west to east.","descCs":"Eyjafjallajökull pokrývá sopku u jižního pobřeží Islandu. Při erupci v roce 2010 roztavilo magma část ledu a vyvolalo povodně. Oblak jemného popela narušil leteckou dopravu ve velké části Evropy. Od západu k východu měří vyznačená ledová plocha asi 14 km.","wiki":"https://en.wikipedia.org/wiki/Eyjafjallaj%C3%B6kull"},
  "glacier-1882":{"desc":"Mýrdalsjökull covers the caldera of Katla in southern Iceland. Eruptions beneath the ice have repeatedly released floods of meltwater and sediment onto the coastal plain of Mýrdalssandur. From north to south, the ice shown on the map measures about 32 km.","descCs":"Mýrdalsjökull překrývá kalderu sopky Katla na jihu Islandu. Při erupcích pod ledem se na pobřežní pláň Mýrdalssandur opakovaně valily povodně nesoucí vodu z roztátého ledu i sopečné usazeniny. V severojižním směru měří zakreslená plocha asi 32 kilometrů.","wiki":"https://en.wikipedia.org/wiki/M%C3%BDrdalsj%C3%B6kull"},
  "glacier-1883":{"desc":"Åsgardfonna lies between Wijdefjorden and Lomfjorden in the Ny-Friesland region of northern Spitsbergen. Its name comes from Asgard, the home of the gods in Norse mythology. The mapped ice spans about 44 km from west to east and 88 km from north to south.","descCs":"Åsgardfonna leží mezi fjordy Wijdefjorden a Lomfjorden v oblasti Ny-Friesland na severu ostrova Západní Špicberk. Název odkazuje na Ásgard, sídlo bohů v severské mytologii. Ledová plocha na mapě měří asi 44 km od západu k východu a 88 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/%C3%85sgardfonna"},
  "glacier-1884":{"desc":"Negribreen reaches Storfjorden on the eastern coast of Spitsbergen. The broad ice front spans the boundary between Olav V Land and Sabine Land, and its moving tip forms Cape Antinori. The ice shown on the map lies between the parallels of 78° N and 79.6° N.","descCs":"Negribreen ústí do fjordu Storfjorden na východě ostrova Západní Špicberk. Široké čelo zasahuje do Země Olafa V. i Sabinovy země a jeho pohyblivý výběžek tvoří mys Antinori. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 78° s. š. a 79,6° s. š.","wiki":"https://en.wikipedia.org/wiki/Negribreen"},
  "glacier-1885":{"desc":"The Vavilov Ice Cap lies on the western side of October Revolution Island in the Russian Arctic. Ice from this dome flows toward the Kara Sea, west of the other ice caps of Severnaya Zemlya. The area shown here stretches from latitude 79.5° N to 79.8° N.","descCs":"Vavilovova ledová čapka leží na západě ostrova Říjnové revoluce v ruské Arktidě. Led z tohoto dómu stéká ke Karskému moři na západním okraji souostroví Severní země. Oblast na mapě měří asi 27 kilometrů od západu k východu a 29 kilometrů od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/October_Revolution_Island"},
  "glacier-1886":{"desc":"The University Ice Cap covers part of southern October Revolution Island in Severnaya Zemlya. Open valleys separate the island’s ice caps, allowing rivers of meltwater to reach the Arctic seas. The outline stretches about 50 km in a north–south direction.","descCs":"Univerzitní ledová čapka pokrývá část jihu ostrova Říjnové revoluce v souostroví Severní země. Jednotlivé čapky oddělují údolí, jimiž voda z tajícího ledu odtéká do arktických moří. Vyznačená ledová plocha se táhne od severu k jihu přibližně 50 kilometrů.","wiki":"https://en.wikipedia.org/wiki/October_Revolution_Island"},
  "shelf-1887":{"desc":"The Ross Ice Shelf floats on the Ross Sea and receives ice from both East and West Antarctica. This is the section lying east of the 180th meridian. The line across the shelf follows a division on the map rather than a physical break in the floating ice.","descCs":"Rossův šelfový ledovec pluje na Rossově moři a přijímá led z východní i západní Antarktidy. Zde je vyznačena část šelfového ledovce východně od 180. poledníku. Podél tohoto poledníku rozděluje mapa souvislou plochu plovoucího ledu na dva samostatné polygony.","wiki":"https://en.wikipedia.org/wiki/Ross_Ice_Shelf"},
  "shelf-1891":{"desc":"Rennick Glacier begins on the polar plateau west of the Mesa Range in Victoria Land. Nearly 370 kilometres long, it narrows as it approaches the coast and takes its name from Rennick Bay. From north to south, the mapped area measures about 108 kilometres.","descCs":"Rennickův ledovec začíná na polární plošině západně od pohoří Mesa ve Viktoriině zemi. Na cestě dlouhé téměř 370 kilometrů se u pobřeží zužuje a ústí do zálivu Rennick, po kterém nese jméno. V severojižním směru měří vyznačená ledová plocha zhruba 108 km.","wiki":"https://en.wikipedia.org/wiki/Rennick_Glacier"},
  "shelf-1896":{"desc":"Crevasses cut across Mertz Glacier on the George V Coast of East Antarctica. The glacier has sent a long tongue of floating ice north into the Southern Ocean. Its name honours Swiss explorer Xavier Mertz. The outline spans about 142 km from north to south.","descCs":"Mertzův ledovec na pobřeží Jiřího V. ve východní Antarktidě protínají četné trhliny. Do Jižního oceánu z něj vybíhal dlouhý plovoucí jazyk. Jméno připomíná švýcarského polárníka Xaviera Mertze. Zakreslená plocha měří od severu k jihu zhruba 142 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Mertz_Glacier"},
  "shelf-1902":{"desc":"Ninnis Glacier descends a steep valley from the high interior of Antarctica to the George V Coast. Its broad tongue extends out to sea. Douglas Mawson named the glacier after expedition member Belgrave Ninnis. The outline extends about 90 km from west to east.","descCs":"Ninnisův ledovec sestupuje strmým údolím z antarktického vnitrozemí k pobřeží Jiřího V. Na moři pokračuje širokým jazykem. Douglas Mawson ho pojmenoval po členu výpravy Belgravu Ninnisovi. Od západu k východu měří vyznačená ledová plocha asi 90 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Ninnis_Glacier"},
  "shelf-1907":{"desc":"The Cook Ice Shelf fills a deep inlet between Cape Freshfield and Cape Hudson, east of Deakin Bay in Antarctica. The United States Exploring Expedition first recorded the inlet in 1840. From north to south, the ice shown on the map measures roughly 69 km.","descCs":"Cookův šelfový ledovec vyplňuje hluboký záliv mezi mysy Freshfield a Hudson východně od zálivu Deakin v Antarktidě. Pobřežní zátoku poprvé zaznamenala americká průzkumná výprava roku 1840. V severojižním směru měří vyznačená ledová plocha přibližně 69 km.","wiki":"https://en.wikipedia.org/wiki/Cook_Ice_Shelf"},
  "shelf-1915":{"desc":"The western part of the Ross Ice Shelf reaches the Transantarctic Mountains. Glaciers such as Beardmore Glacier carry ice through the mountains onto the shelf. The 180th meridian divides the two mapped sections of this continuous sheet of floating ice.","descCs":"Západní část Rossova šelfového ledovce sahá k Transantarktickému pohoří. Údolími hor přitéká na šelf led z Beardmoreova ledovce a dalších splazů. Podél 180. poledníku rozděluje světová mapa tuto souvislou plochu ledu na hladině Rossova moře na dvě části.","wiki":"https://en.wikipedia.org/wiki/Ross_Ice_Shelf"},
  "shelf-1930":{"desc":"The Stange Ice Shelf occupies Stange Sound on the English Coast of Ellsworth Land in Antarctica. Smyley and Case islands border the western side of the sound, which is about 110 kilometres long. The outline stretches about 175 km in a north–south direction.","descCs":"Stangeův šelfový ledovec vyplňuje průliv Stange u pobřeží English Coast v Ellsworthově zemi v Antarktidě. Přibližně 110 kilometrů dlouhý průliv uzavírají na západě ostrovy Smyley a Case. Vyznačená ledová plocha se táhne od severu k jihu asi 175 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Stange_Ice_Shelf"},
  "shelf-1940":{"desc":"The Wilkins Ice Shelf floats in the sound between Alexander and Charcot islands off the Antarctic Peninsula. Large sections broke away in 2008, leaving a narrow ice bridge that failed the following year. The outline extends about 192 km from west to east.","descCs":"Wilkinsův šelfový ledovec leží mezi ostrovy Alexandra I. a Charcot u Antarktického poloostrova. Po odlomení rozsáhlých částí v roce 2008 zůstal úzký ledový most, který se rozpadl následující rok. Od západu k východu měří vyznačená oblast přibližně 192 km.","wiki":"https://en.wikipedia.org/wiki/Wilkins_Ice_Shelf"},
  "shelf-1942":{"desc":"The Ronne Ice Shelf forms the western part of the Filchner–Ronne system at the head of the Weddell Sea. Berkner Island separates much of it from the smaller Filchner Ice Shelf to the east. The mapped area spans roughly 1009 kilometres from north to south.","descCs":"Ronneové šelfový ledovec tvoří západní část soustavy Filchnerova a Ronneové šelfu na jihu Weddellova moře. Berknerův ostrov ho z velké části odděluje od menšího Filchnerova šelfu na východě. Vyznačená ledová plocha měří od severu k jihu přibližně 1009 km.","wiki":"https://en.wikipedia.org/wiki/Filchner%E2%80%93Ronne_Ice_Shelf"},
  "shelf-1943":{"desc":"The Filchner Ice Shelf lies east of Berkner Island in the southern Weddell Sea. South of the island its ice joins the Ronne Ice Shelf, forming one of the largest floating ice masses in Antarctica. From north to south, the mapped ice measures about 506 km.","descCs":"Filchnerův šelfový ledovec leží východně od Berknerova ostrova na jihu Weddellova moře. Jižně od ostrova se spojuje s šelfem Ronneové v jednu z největších plovoucích ledových ploch Antarktidy. V severojižním směru měří zakreslená plocha asi 506 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Filchner%E2%80%93Ronne_Ice_Shelf"},
  "shelf-1948":{"desc":"The Riiser-Larsen Ice Shelf fringes Queen Maud Land on the eastern side of the Weddell Sea. It stretches about 400 kilometres from Cape Norvegia to Lyddan Island and Stancomb-Wills Glacier. The mapped ice lies between the parallels of 76.1° S and 71.7° S.","descCs":"Riiserův-Larsenův šelfový ledovec lemuje Zemi královny Maud na východě Weddellova moře. Od mysu Norvegia po ostrov Lyddan a ledovec Stancomb-Wills se táhne asi 400 kilometrů. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 76,1° j. š. a 71,7° j. š.","wiki":"https://en.wikipedia.org/wiki/Riiser-Larsen_Ice_Shelf"},
  "shelf-1949":{"desc":"In early 2002 most of Larsen B broke into thousands of icebergs in just a few weeks. This outline shows the former extent of floating ice along the eastern side of the Antarctic Peninsula. The mapped ice stretches roughly 49 km in a north–south direction.","descCs":"Na začátku roku 2002 se většina šelfu Larsen B během několika týdnů rozpadla na tisíce ledových ker. Obrys ukazuje někdejší rozsah plovoucího ledu u východního pobřeží Antarktického poloostrova. Vyznačená ledová plocha se táhne od severu k jihu asi 49 km.","wiki":"https://en.wikipedia.org/wiki/Larsen_Ice_Shelf"},
  "shelf-1952":{"desc":"The Larsen Ice Shelf fringes the eastern side of the Antarctic Peninsula in the Weddell Sea. Scientists distinguish sections by letter. In 2017 a huge iceberg called A68 broke away from Larsen C. The area shown here extends about 237 km from west to east.","descCs":"Larsenův šelfový ledovec lemuje východní pobřeží Antarktického poloostrova ve Weddellově moři. Vědci označují jednotlivé části písmeny. Roku 2017 se z části Larsen C odlomila obří kra A68. Od západu k východu měří vyznačená ledová plocha přibližně 237 km.","wiki":"https://en.wikipedia.org/wiki/Larsen_Ice_Shelf"},
  "shelf-1961":{"desc":"The Sulzberger Ice Shelf lies between the Edward VII and Guest peninsulas on the coast of Marie Byrd Land. Members of Richard Byrd’s Antarctic expedition made the first rough map of the shelf. The mapped ice extends about 175 kilometres from west to east.","descCs":"Sulzbergerův šelfový ledovec leží mezi poloostrovy Eduarda VII. a Guest na pobřeží Země Marie Byrdové. První přibližnou mapu šelfu sestavili členové antarktické výpravy Richarda Byrda. Od západu k východu měří vyznačená ledová plocha zhruba 175 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Sulzberger_Ice_Shelf"},
  "shelf-1971":{"desc":"The Venable Ice Shelf floats along the Bryan Coast of Ellsworth Land in West Antarctica. This stretch of the southern Bellingshausen Sea lies between Pfrogner Point and the Rydberg Peninsula. From north to south, the area shown here measures about 60 km.","descCs":"Venableův šelfový ledovec leží u Bryanova pobřeží v Ellsworthově zemi v západní Antarktidě. Tato část jižního břehu Bellingshausenova moře se táhne od mysu Pfrogner k poloostrovu Rydberg. V severojižním směru měří vyznačená ledová plocha asi 60 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Venable_Ice_Shelf"},
  "shelf-1972":{"desc":"The Abbot Ice Shelf extends along the Eights Coast of Antarctica from Cape Waite to Pfrogner Point. Thurston Island shelters the western part of the shelf, and smaller islands rise through the ice. The mapped area extends roughly 473 km from west to east.","descCs":"Abbotův šelfový ledovec se táhne podél Eightsova pobřeží Antarktidy od mysu Waite k mysu Pfrogner. Západní část šelfu chrání Thurstonův ostrov a z ledu vystupují i další menší ostrovy. Od západu k východu měří vyznačená ledová plocha zhruba 473 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Abbot_Ice_Shelf"},
  "shelf-1975":{"desc":"This floating tongue forms part of Thwaites Glacier on the Walgreen Coast of West Antarctica. The broad glacier carries ice into the Amundsen Sea and bears the name of US glaciologist Fredrik Thwaites. From north to south, the outline measures about 72 km.","descCs":"Plovoucí jazyk patří k Thwaitesovu ledovci na Walgreenově pobřeží západní Antarktidy. Mohutný ledovec odvádí led do Amundsenova moře a nese jméno amerického glaciologa Fredrika Thwaitese. V severojižním směru měří vyznačená ledová plocha asi 72 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Thwaites_Glacier"},
  "shelf-1981":{"desc":"The Getz Ice Shelf stretches more than 550 kilometres along the Hobbs and Bakutis coasts of Marie Byrd Land. Islands interrupt its long ice front between the McDonald Heights and Martin Peninsula. From north to south, the mapped ice measures about 143 km.","descCs":"Getzův šelfový ledovec lemuje přes 550 kilometrů pobřeží Hobbse a Bakutise v Zemi Marie Byrdové. Mezi výšinami McDonald a poloostrovem Martin vystupují z dlouhého čela šelfu ostrovy. V severojižním směru měří ledová plocha na mapě přibližně 143 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Getz_Ice_Shelf"},
  "shelf-1983":{"desc":"The Dotson Ice Shelf spans about 50 kilometres between the Martin and Bear peninsulas in Marie Byrd Land. The US Geological Survey mapped it from aerial photographs taken by the US Navy. The mapped area stretches roughly 101 km in a north–south direction.","descCs":"Dotsonův šelfový ledovec se táhne asi 50 kilometrů mezi poloostrovy Martin a Bear v Zemi Marie Byrdové. Americká geologická služba ho zmapovala podle leteckých snímků amerického námořnictva. Vyznačená ledová plocha se táhne od severu k jihu zhruba 101 km.","wiki":"https://en.wikipedia.org/wiki/Dotson_Ice_Shelf"},
  "shelf-1988":{"desc":"The Shackleton Ice Shelf borders nearly 400 kilometres of the East Antarctic coast. Its western end projects about 145 kilometres out to sea, more than twice as far as the eastern end. From north to south, the ice shown on the map measures roughly 215 km.","descCs":"Shackletonův šelfový ledovec lemuje téměř 400 kilometrů pobřeží východní Antarktidy. Na západě vybíhá do moře asi 145 kilometrů, tedy více než dvakrát tak daleko jako na východě. V severojižním směru měří vyznačená ledová plocha přibližně 215 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Shackleton_Ice_Shelf"},
  "shelf-1996":{"desc":"The West Ice Shelf follows the Leopold and Astrid Coast of East Antarctica between Barrier Bay and Posadowsky Bay. In places the floating ice projects about 120 kilometres north of the mainland. The outline lies between the parallels of 67.8° S and 66.3° S.","descCs":"Západní šelfový ledovec lemuje pobřeží Leopolda a Astrid ve východní Antarktidě mezi zálivy Barrier a Posadowsky. Místy vybíhá plovoucí led až 120 kilometrů na sever od pevniny. Ledová plocha na mapě se rozkládá mezi rovnoběžkami 67,8° j. š. a 66,3° j. š.","wiki":"https://en.wikipedia.org/wiki/West_Ice_Shelf"},
  "shelf-1997":{"desc":"The Voyeykov Ice Shelf borders the Antarctic coast between Paulding Bay and Cape Goodenough. Members of a Soviet Antarctic expedition mapped the shelf and named it after Russian climatologist Alexander Voyeykov. It spans roughly 75 km from north to south.","descCs":"Vojejkovův šelfový ledovec lemuje pobřeží Antarktidy mezi zálivem Paulding a mysem Goodenough. Členové sovětské antarktické výpravy ho zmapovali a pojmenovali po ruském klimatologovi Alexandru Vojejkovovi. Od severu k jihu měří přibližně 75 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Voyeykov_Ice_Shelf"},
  "shelf-1999":{"desc":"Dibble Glacier funnels ice from the East Antarctic interior into the eastern side of Davis Bay. A tongue of ice projects beyond the coast, where icebergs break away from the glacier front. From north to south, the mapped area measures about 58 kilometres.","descCs":"Dibbleův ledovec soustřeďuje led z vnitrozemí východní Antarktidy do úzkého proudu na východě Davisova zálivu. Za pobřeží vybíhá dlouhý jazyk, od jehož čela se odlamují ledové kry. V severojižním směru měří vyznačená ledová plocha přibližně 58 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Dibble_Glacier"},
  "shelf-2001":{"desc":"The Moscow University Ice Shelf forms a narrow band along the Sabrina Coast between Totten Glacier and Paulding Bay. The Dalton Iceberg Tongue extends north from the eastern part of the shelf. The outline stretches about 98 km in a north–south direction.","descCs":"Šelfový ledovec Moskevské univerzity tvoří úzký pás podél pobřeží Sabriny mezi Tottenovým ledovcem a zálivem Paulding. Z východní části šelfu vybíhá k severu Daltonův jazyk ledových ker. Ledová plocha na mapě se táhne od severu k jihu zhruba 98 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Moscow_University_Ice_Shelf"},
  "shelf-2002":{"desc":"Totten Glacier channels ice through the Budd Coast of Wilkes Land. Its catchment reaches about 1,100 kilometres inland and drains a vast area of the East Antarctic ice sheet into the ocean. The mapped area extends roughly 140 kilometres from west to east.","descCs":"Tottenův ledovec odvádí led přes Buddovo pobřeží Wilkesovy země k oceánu. Jeho sběrná oblast sahá asi 1 100 kilometrů do vnitrozemí a zahrnuje rozsáhlou část východoantarktického ledového příkrovu. Od západu k východu měří zakreslená plocha zhruba 140 km.","wiki":"https://en.wikipedia.org/wiki/Totten_Glacier"},
  "shelf-2020":{"desc":"The Lazarev Ice Shelf fronts the Princess Astrid Coast of Queen Maud Land in East Antarctica. It floats in the western Riiser-Larsen Sea between Leningradskiy Island and Verblyud Island. From north to south, the ice shown on the map measures about 101 km.","descCs":"Lazarevův šelfový ledovec leží u pobřeží princezny Astrid v Zemi královny Maud ve východní Antarktidě. V západní části Riiserova-Larsenova moře se táhne mezi ostrovy Leningradskij a Verbljud. V severojižním směru měří zakreslená plocha asi 101 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Lazarev_Ice_Shelf"},
  "shelf-2031":{"desc":"The Amery Ice Shelf occupies the head of Prydz Bay in East Antarctica. Lambert Glacier feeds the shelf from the south. In 2019 a large iceberg known as D28 broke away from the ice front. From north to south, the ice shown on the map measures about 536 km.","descCs":"Ameryho šelfový ledovec vyplňuje jižní konec Prydzova zálivu ve východní Antarktidě. Z jihu ho napájí Lambertův ledovec. V roce 2019 se od čela šelfu odlomila velká ledová kra D28. V severojižním směru měří vyznačená ledová plocha přibližně 536 kilometrů.","wiki":"https://en.wikipedia.org/wiki/Amery_Ice_Shelf"},
  "shelf-2035":{"desc":"The prime meridian crosses the Fimbul Ice Shelf along the coast of Queen Maud Land. Jutulstraumen carries ice from the Antarctic interior into this floating shelf, about 200 kilometres long. The area shown here stretches from latitude 71.8° S to 69.6° S.","descCs":"Nultý poledník protíná šelfový ledovec Fimbul při pobřeží Země královny Maud. Z antarktického vnitrozemí odvádí Jutulstraumen led na tento asi 200 kilometrů dlouhý šelf. Vyznačená oblast měří přibližně 221 km od západu k východu a 243 km od severu k jihu.","wiki":"https://en.wikipedia.org/wiki/Fimbul_Ice_Shelf"},
  "shelf-2036":{"desc":"The Ekström Ice Shelf lies between the Søråsen and Halvfarryggen ridges on the Princess Martha Coast of Antarctica. Germany’s Neumayer III research station stands on the floating ice. The area shown here lies between the parallels of 71.7° S and 70.5° S.","descCs":"Ekströmův šelfový ledovec leží mezi hřbety Søråsen a Halvfarryggen na pobřeží princezny Marty v Antarktidě. Na plovoucím ledu stojí německá výzkumná stanice Neumayer III. Vyznačená ledová plocha se rozkládá mezi rovnoběžkami 71,7° j. š. a 70,5° j. š.","wiki":"https://en.wikipedia.org/wiki/Ekstr%C3%B6m_Ice_Shelf"},
  "shelf-2038":{"desc":"The Jelbart Ice Shelf projects north from Giæver Ridge on the coast of Queen Maud Land. Norwegian cartographers mapped the shelf using survey data and aerial photographs from a joint polar expedition. The outline stretches from latitude 71.5° S to 70.3° S.","descCs":"Jelbartův šelfový ledovec vybíhá na sever od hřbetu Giæver u pobřeží Země královny Maud. Norští kartografové ho zmapovali podle terénních měření a leteckých snímků ze společné polární výpravy. Vyznačená ledová plocha sahá od 71,5° j. š. až k 70,3° j. š.","wiki":"https://en.wikipedia.org/wiki/Jelbart_Ice_Shelf"},
  "rgi60-16-01615":{"desc":"The northernmost of three mapped ice patches on Iztaccíhuatl lay high on Mexico’s third highest mountain. This dormant volcano straddles the boundary between the states of Mexico and Puebla. When mapped in 1999, the mapped ice covered about 23.4 hectares.","descCs":"Nejsevernější ze tří zakreslených ledových ploch na Iztaccíhuatlu ležela vysoko na třetí nejvyšší hoře Mexika. Tato spící sopka se tyčí na hranici států México a Puebla. V ledovcovém inventáři z roku 1999 má vyznačený led zaznamenanou rozlohu asi 23,4 ha.","wiki":"https://en.wikipedia.org/wiki/Iztaccihuatl"},
  "rgi60-16-01616":{"desc":"This central patch of ice lay on the long summit ridge of Iztaccíhuatl in Mexico. Seen from the valley below, the four peaks of the volcano trace the profile of a sleeping woman. When mapped in 1999, the ice shown here covered approximately 18.4 hectares.","descCs":"Prostřední ze tří ledových ploch ležela na dlouhém vrcholovém hřebeni mexické sopky Iztaccíhuatl. Při pohledu z údolí připomínají její čtyři vrcholy siluetu spící ženy. V ledovcovém inventáři z roku 1999 má tento led zaznamenanou rozlohu asi 18,4 hektaru.","wiki":"https://en.wikipedia.org/wiki/Iztaccihuatl"},
  "rgi60-16-01617":{"desc":"This was the smallest of three mapped ice patches on Iztaccíhuatl in central Mexico. The volcano rises above 5,200 metres in a national park it shares with neighbouring Popocatépetl. When mapped in 1999, the mapped ice covered approximately 1.4 hectares.","descCs":"Nejmenší ze tří zakreslených ledových ploch na Iztaccíhuatlu ležela na jihu skupiny. Mexická sopka vysoká přes 5 200 metrů sdílí národní park se sousedním Popocatépetlem. V ledovcovém inventáři z roku 1999 má vyznačený led zaznamenanou rozlohu asi 1,4 ha.","wiki":"https://en.wikipedia.org/wiki/Iztaccihuatl"},
  "rgi60-16-01618":{"desc":"The largest ice patch shown on Pico de Orizaba lay on its northern slope. This Mexican stratovolcano rises higher than any other volcano in North America and towers over the plains of Veracruz. The 1999 outline encloses approximately 63.5 hectares of ice.","descCs":"Největší zakreslená ledová plocha na sopce Pico de Orizaba ležela na severním svahu. Mexický stratovulkán se tyčí nad pláněmi Veracruzu a je nejvyšší sopkou Severní Ameriky. V ledovcovém inventáři z roku 1999 má tento led zaznamenanou rozlohu asi 63,5 ha.","wiki":"https://en.wikipedia.org/wiki/Pico_de_Orizaba"},
  "rgi60-16-01619":{"desc":"This tongue of ice descended the northwestern side of Citlaltépetl, also called Pico de Orizaba. The mountain stands on the border between the Mexican states of Puebla and Veracruz. At the time of the 1999 survey, the ice shown here covered about 31.5 ha.","descCs":"Tento ledový splaz sestupoval po severozápadním úbočí Citlaltépetlu známého také jako Pico de Orizaba. Tento nejvyšší vrchol Mexika leží na hranici mexických států Puebla a Veracruz. V době mapování v roce 1999 měl vyznačený led rozlohu přibližně 31,5 ha.","wiki":"https://en.wikipedia.org/wiki/Pico_de_Orizaba"},
  "rgi60-16-01620":{"desc":"This small patch of ice lay near the summit of Mexico’s highest mountain. Its Nahuatl name Citlaltépetl combines the words for star and mountain, giving the volcano the name Star Mountain. The 1999 survey shows that the ice covered an area of about 9.5 ha.","descCs":"Malá plocha ledovcového ledu ležela u vrcholu nejvyšší hory Mexika. Název Citlaltépetl spojuje v jazyce nahuatl slova pro hvězdu a horu, a znamená tedy Hvězdná hora. V ledovcovém inventáři z roku 1999 má vyznačený led zaznamenanou rozlohu asi 9,5 hektaru.","wiki":"https://en.wikipedia.org/wiki/Pico_de_Orizaba"},
  "rgi60-16-01621":{"desc":"The easternmost mapped ice on Pico de Orizaba faced the Gulf of Mexico. Only Denali in Alaska and Mount Logan in Canada rise higher than this volcano among the peaks of North America. The 1999 survey shows that this ice covered an area of roughly 15.2 ha.","descCs":"Nejvýchodnější zakreslený led na sopce Pico de Orizaba ležel na straně obrácené k Mexickému zálivu. V Severní Americe ji výškou převyšují jen Denali na Aljašce a Mount Logan v Kanadě. Podle údajů z roku 1999 zaujímal vyznačený led plochu asi 15,2 hektaru.","wiki":"https://en.wikipedia.org/wiki/Pico_de_Orizaba"},
  "rgi60-16-01622":{"desc":"This northern patch of ice lay on Mount Speke in Uganda’s Rwenzori Mountains National Park. Speke is the second highest mountain in the range, surpassed only by neighbouring Mount Stanley. The 1990 survey shows that the ice covered an area of about 3.1 ha.","descCs":"Tato severní ledová plocha ležela na hoře Speke v ugandském národním parku Ruwenzori. Speke je druhou nejvyšší horou pohoří a převyšuje ji jen sousední masiv Stanley. V ledovcovém inventáři z roku 1990 má zde vyznačený led zaznamenanou rozlohu asi 3,1 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Speke"},
  "rgi60-16-01623":{"desc":"Mount Speke rises above the upper Bujuku Valley in western Uganda. This ice lay on the northern part of the massif, just a few kilometres from the border with the Democratic Republic of the Congo. In 1990 the mapped ice covered approximately 8.4 hectares.","descCs":"Hora Speke se tyčí nad horním údolím Bujuku na západě Ugandy. Tato ledová plocha ležela na severu masivu jen několik kilometrů od hranic s Demokratickou republikou Kongo. V ledovcovém inventáři z roku 1990 má vyznačený led zaznamenanou rozlohu asi 8,4 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Speke"},
  "rgi60-16-01624":{"desc":"The ice of Mount Speke formed less than half a degree north of the equator. High altitude allowed snow to survive in the Rwenzori Mountains above the tropical forests of western Uganda. When mapped in 1990, this patch of ice covered roughly 11.2 hectares.","descCs":"Led na hoře Speke vznikl méně než půl stupně severně od rovníku. Díky vysoké nadmořské výšce se v pohoří Ruwenzori udržel sníh nad tropickými lesy západní Ugandy. V ledovcovém inventáři z roku 1990 má zde vyznačený led zaznamenanou rozlohu zhruba 11,2 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Speke"},
  "rgi60-16-01625":{"desc":"Speke Glacier lay high above the Bujuku Valley in Uganda. Mount Speke, Mount Baker and Mount Stanley form a triangle of high peaks around the head of the valley in the Rwenzori Mountains. At the time of the 1990 survey, the ice covered about 16.9 hectares.","descCs":"Spekeův ledovec ležel vysoko nad údolím Bujuku v Ugandě. Hory Speke, Baker a Stanley tvoří trojúhelník vysokých štítů kolem horního konce tohoto údolí v pohoří Ruwenzori. V ledovcovém inventáři z roku 1990 má tento led zaznamenanou rozlohu zhruba 16,9 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Speke"},
  "rgi60-16-01626":{"desc":"The southernmost ice patch shown on Mount Speke was also the smallest of the five. The mountain takes its name from John Hanning Speke, a British explorer who sought the source of the Nile. The 1990 survey shows that the ice covered an area of about 2.2 ha.","descCs":"Nejjižnější z pěti zakreslených ledových ploch na hoře Speke byla také nejmenší. Hora nese jméno britského cestovatele Johna Hanninga Spekea, který hledal pramen Nilu. V ledovcovém inventáři z roku 1990 má vyznačený led zaznamenanou rozlohu zhruba 2,2 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Speke"},
  "rgi60-16-01627":{"desc":"This southern ice patch lay on Mount Baker, also called Kiyanja, in western Uganda. The mountain reaches 4,844 metres in the Rwenzori range near the border with the Democratic Republic of the Congo. When mapped in 1990, the ice covered about 2.3 hectares.","descCs":"Jižní ledová plocha ležela na hoře Baker zvané také Kiyanja na západě Ugandy. Hora dosahuje výšky 4 844 metrů v pohoří Ruwenzori u hranice s Demokratickou republikou Kongo. V ledovcovém inventáři z roku 1990 má led zaznamenanou rozlohu zhruba 2,3 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Baker_(Uganda)"},
  "rgi60-16-01628":{"desc":"The northern patch of ice on Mount Baker lay above Uganda’s Bujuku Valley. From this side of the valley the mountain faces the other high peaks of the Rwenzori, Mount Speke and Mount Stanley. In 1990 the ice shown here covered approximately 2.8 hectares.","descCs":"Severní ledová plocha na hoře Baker ležela nad ugandským údolím Bujuku. Na protější straně údolí se tyčí další vysoké vrcholy pohoří Ruwenzori, hory Speke a Stanley. V ledovcovém inventáři z roku 1990 má vyznačený led zaznamenanou rozlohu asi 2,8 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Baker_(Uganda)"},
  "rgi60-16-01629":{"desc":"This ice lay on the western side of the group mapped on Mount Stanley. The massif straddles the border of Uganda and the Democratic Republic of the Congo and contains the highest point of both countries. The 1990 outline encloses about 5.5 hectares of ice.","descCs":"Led ležel na západním okraji skupiny zakreslené na hoře Stanley. Masiv se tyčí na hranici Ugandy a Demokratické republiky Kongo a jeho vrchol je nejvyšším bodem obou států. V ledovcovém inventáři z roku 1990 má led zaznamenanou rozlohu zhruba 5,5 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01630":{"desc":"This high patch of ice belonged to the Mount Stanley group in the Rwenzori Mountains. Margherita Peak, the highest summit of the massif, rises 5,109 metres above sea level close to the equator. The 1990 outline encloses approximately 5.5 hectares of ice.","descCs":"Tato ledová plocha patřila ke skupině ledovců na hoře Stanley v pohoří Ruwenzori. Nejvyšší vrchol masivu Margherita se poblíž rovníku zvedá do výšky 5 109 metrů nad mořem. V ledovcovém inventáři z roku 1990 má tento led zaznamenanou rozlohu zhruba 5,5 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01631":{"desc":"This was the largest of the six ice bodies shown on Mount Stanley in the Rwenzori. The mountain is also known as Ngaliema and rises on the divide between Uganda and the Democratic Republic of the Congo. The 1990 outline encloses about 38.6 hectares of ice.","descCs":"Největší ze šesti zakreslených ledových ploch ležela na hoře Stanley v pohoří Ruwenzori. Hora známá také jako Ngaliema se zvedá na hranici Ugandy a Demokratické republiky Kongo. Podle mapování z roku 1990 vyznačený led pokrýval plochu zhruba 38,6 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01632":{"desc":"Elena Glacier descended the eastern side of Mount Stanley in the Rwenzori Mountains. Climbers approaching Margherita Peak from Uganda have traditionally passed the Elena Hut below the ice. The 1990 survey shows that the ice covered an area of about 4.3 ha.","descCs":"Ledovec Elena sestupoval po východním svahu hory Stanley v pohoří Ruwenzori. Horolezci mířící z Ugandy na vrchol Margherita tradičně procházejí kolem chaty Elena pod ledovcem. Podle údajů z roku 1990 zaujímal zde vyznačený led plochu přibližně 4,3 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01633":{"desc":"This patch lay south of the largest ice body on Mount Stanley. The highest mountain of the Rwenzori rises near the equator between the Congo Basin and the lakes of the western East African Rift. At the time of the 1990 survey, the ice covered about 7.8 ha.","descCs":"Tato plocha ležela jižně od největšího ledovce na hoře Stanley. Nejvyšší hora pohoří Ruwenzori se tyčí nedaleko rovníku mezi Konžskou pánví a jezery západní větve Východoafrického riftu. V době mapování v roce 1990 měl vyznačený led rozlohu zhruba 7,8 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01634":{"desc":"The southernmost patch of ice mapped on Mount Stanley lay below the high peaks of the Rwenzori. The massif rises on the border between Uganda and the Congolese province of North Kivu. At the time of the 1990 survey, this patch of ice covered about 5.2 ha.","descCs":"Nejjižnější zakreslená ledová plocha na hoře Stanley ležela pod vysokými štíty pohoří Ruwenzori. Masiv se zvedá na hranici Ugandy a konžské provincie Severní Kivu. V ledovcovém inventáři z roku 1990 má zde vyznačený led zaznamenanou rozlohu zhruba 5,2 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Stanley"},
  "rgi60-16-01635":{"desc":"Krapf Glacier lay on the northern side of Mount Kenya, just south of the equator. Only Kilimanjaro rises higher in Africa than the rocky summit of Batian above the glacier. The 1993 survey shows that the mapped patch covered an area of about 2.1 hectares.","descCs":"Krapfův ledovec ležel na severní straně hory Mount Kenya jen kousek jižně od rovníku. Vrchol této druhé nejvyšší hory Afriky převyšuje v rámci kontinentu pouze Kilimandžáro. Podle údajů z roku 1993 zaujímal zde vyznačený led plochu přibližně 2,1 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01636":{"desc":"Cesar Glacier occupied part of the northwestern summit area of Mount Kenya. The mountain gave its name to the country and rises about 150 kilometres north of the Kenyan capital Nairobi. When mapped in 1993, the ice shown here covered roughly 2.5 hectares.","descCs":"Ledovec Cesar pokrýval část severozápadního úbočí vrcholového masivu Mount Kenya. Hora dala jméno celé zemi a zvedá se asi 150 kilometrů severně od keňského hlavního města Nairobi. Při mapování v roce 1993 pokrýval zde vyznačený led přibližně 2,5 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01637":{"desc":"Gregory Glacier lay east of the highest peaks of Mount Kenya. The rocky summits of Batian and Nelion stand above the glacial valleys of this extinct volcano in the highlands of East Africa. At the time of the 1993 survey, this ice covered roughly 2.9 ha.","descCs":"Gregoryho ledovec ležel východně od nejvyšších vrcholů hory Mount Kenya. Nad ledovcovými údolími této vyhaslé sopky ve východní Africe se tyčí skalnaté štíty Batian a Nelion. V době mapování v roce 1993 měl zde vyznačený led rozlohu přibližně 2,9 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01638":{"desc":"Lewis Glacier was the largest of the ice bodies shown here on Mount Kenya. It occupied a high basin near Point Lenana, one of the three main peaks of Africa’s second highest mountain. The 1993 survey shows that this ice covered an area of roughly 20.8 ha.","descCs":"Lewisův ledovec byl největším ze zde zakreslených ledovců na hoře Mount Kenya. Vyplňoval vysoko položenou kotlinu u Point Lenana, jednoho ze tří hlavních vrcholů druhé nejvyšší hory Afriky. Podle údajů z roku 1993 zaujímal tento led plochu zhruba 20,8 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01639":{"desc":"Tyndall Glacier descended the western side of Mount Kenya. The ice lay only about 17 kilometres south of the equator, high above the forests that surround the base of the summit peaks. The 1993 survey shows that this ice covered an area of roughly 7.8 ha.","descCs":"Tyndallův ledovec sestupoval po západní straně hory Mount Kenya. Led se nacházel jen asi 17 kilometrů jižně od rovníku, vysoko nad lesy obklopujícími úpatí vrcholových štítů. Podle údajů z roku 1993 zaujímal zde vyznačený led plochu přibližně 7,8 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01640":{"desc":"Forel was the smallest of the seven glaciers marked here on Mount Kenya. These patches of ice lay close to Batian, the highest summit of the mountain at 5,199 metres above sea level. At the time of the 1993 survey, the ice shown here covered about 1.4 ha.","descCs":"Forel byl nejmenším ze sedmi zde vyznačených ledovců na hoře Mount Kenya. Ledové plochy ležely poblíž nejvyššího vrcholu Batian, který dosahuje nadmořské výšky 5 199 metrů. V ledovcovém inventáři z roku 1993 má led zaznamenanou rozlohu zhruba 1,4 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01641":{"desc":"Darwin Glacier lay on the southwestern side of Mount Kenya, south of the larger Tyndall Glacier. The peaks above the ice form the eroded centre of a once much taller volcano. The 1993 survey shows that the mapped ice covered an area of about 2.3 hectares.","descCs":"Darwinův ledovec ležel na jihozápadě hory Mount Kenya jižně od většího Tyndallova ledovce. Štíty nad ledem tvoří erozí obnažené jádro kdysi podstatně vyšší sopky. V ledovcovém inventáři z roku 1993 má vyznačený led zaznamenanou rozlohu zhruba 2,3 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kenya"},
  "rgi60-16-01642":{"desc":"The Eastern Ice Field lay on the eastern rim of Kibo, the highest of Kilimanjaro’s three volcanic cones. Across the saddle to the east stands Mawenzi, the second highest cone on the mountain. In 2000 the ice shown here covered approximately 16.4 hectares.","descCs":"Východní ledové pole leželo na východním okraji Kiba, nejvyššího ze tří sopečných kuželů Kilimandžára. Za sedlem na východě se tyčí Mawenzi, druhý nejvyšší kužel masivu. V ledovcovém inventáři z roku 2000 má vyznačený led zaznamenanou rozlohu asi 16,4 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01643":{"desc":"Rebmann Glacier lay high on the southern slopes of Kilimanjaro in Tanzania. It was a remnant of a much larger ice cap that once covered the summit of Africa’s highest mountain. At the time of the 2000 survey, this patch of ice covered about 15.6 hectares.","descCs":"Rebmannův ledovec ležel vysoko na jižních svazích Kilimandžára v Tanzanii. Byl pozůstatkem mnohem rozsáhlejší ledové čapky, která kdysi pokrývala vrchol nejvyšší hory Afriky. V době mapování v roce 2000 měl zde vyznačený led rozlohu přibližně 15,6 hektaru.","wiki":"https://en.wikipedia.org/wiki/Rebmann_Glacier"},
  "rgi60-16-01644":{"desc":"Decken Glacier lay between the Rebmann and Kersten glaciers on the southern flank of Kibo. This central cone of Kilimanjaro reaches 5,895 metres at Uhuru Peak in Tanzania. The 2000 survey shows that the mapped patch covered an area of about 21.2 hectares.","descCs":"Deckenův ledovec ležel mezi ledovci Rebmann a Kersten na jižním svahu Kiba. Tento centrální kužel Kilimandžára v Tanzanii dosahuje na vrcholu Uhuru výšky 5 895 metrů. V ledovcovém inventáři z roku 2000 má vyznačený led zaznamenanou rozlohu zhruba 21,2 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01645":{"desc":"Kersten Glacier occupied a broad strip of Kilimanjaro’s southern slope. Above the ice, the rim of Kibo’s volcanic crater rises to Uhuru Peak, the highest point in Africa. The 2000 survey shows that this patch of ice covered an area of about 48.3 hectares.","descCs":"Kerstenův ledovec zabíral široký pruh jižního svahu Kilimandžára. Nad ledem se okraj sopečného kráteru Kibo zvedá až k vrcholu Uhuru, nejvyššímu bodu celé Afriky. V ledovcovém inventáři z roku 2000 má zde vyznačený led zaznamenanou rozlohu zhruba 48,3 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01646":{"desc":"Heim Glacier lay west of Kersten Glacier on Kilimanjaro in northern Tanzania. It belonged to the southern group of ice bodies below the rim of Kibo, the mountain’s highest volcanic cone. The 2000 survey shows that the ice covered an area of about 10.8 ha.","descCs":"Heimův ledovec ležel západně od Kerstenova ledovce na Kilimandžáru v severní Tanzanii. Patřil k jižní skupině ledových ploch pod okrajem Kiba, nejvyššího sopečného kuželu hory. Podle údajů z roku 2000 zaujímal zde vyznačený led plochu zhruba 10,8 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01647":{"desc":"The smaller of two mapped parts of Diamond Glacier lay on the southwestern face of Kibo in Tanzania. The ice occupied a steep slope below the summit crater of Kilimanjaro. The 2000 survey shows that this patch of ice covered an area of about 8.3 hectares.","descCs":"Menší ze dvou zakreslených částí ledovce Diamond ležela na jihozápadní stěně sopečného kuželu Kibo v Tanzanii. Led pokrýval strmý svah pod vrcholovým kráterem Kilimandžára. V ledovcovém inventáři z roku 2000 má led zaznamenanou rozlohu zhruba 8,3 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01648":{"desc":"This was the larger western part of Diamond Glacier on Kilimanjaro. It lay on the flanks of Kibo, the highest and youngest of the three volcanic cones that make up the Tanzanian mountain. When mapped in 2000, this patch of ice covered about 10.7 hectares.","descCs":"Větší západní část ledovce Diamond na Kilimandžáru ležela na úbočí Kiba. Ze tří sopečných kuželů, které tvoří tuto horu na severu Tanzanie, je Kibo nejvyšší a nejmladší. V ledovcovém inventáři z roku 2000 má vyznačený led zaznamenanou rozlohu asi 10,7 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01649":{"desc":"The Great Breach ice lay on the western side of Kibo, the summit cone of Kilimanjaro. A gap in the crater wall known as the Western Breach provides a steep route toward the summit. At the time of the 2000 survey, the mapped ice covered about 4.5 hectares.","descCs":"Ledová plocha Great Breach ležela na západní straně Kiba, vrcholového kuželu Kilimandžára. Průrvou ve stěně kráteru zvanou Western Breach vede strmá cesta k vrcholu. V ledovcovém inventáři z roku 2000 má vyznačený led zaznamenanou rozlohu asi 4,5 hektaru.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01650":{"desc":"Little Breach lay west of the ice marked Great Breach on Kilimanjaro in Tanzania. Both patches occupied the steep western slopes of Kibo above the broad shoulder of the Shira Plateau. At the time of the 2000 survey, the ice shown here covered about 10 ha.","descCs":"Ledová plocha Little Breach ležela západně od Great Breach na Kilimandžáru v Tanzanii. Obě plochy pokrývaly strmé západní svahy Kiba nad rozlehlou náhorní plošinou Shira. V ledovcovém inventáři z roku 2000 má tento led zaznamenanou rozlohu asi 10 hektarů.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01651":{"desc":"Arrow Glacier occupied the western slope of Kilimanjaro at elevations of about 5,300 to 5,470 metres. The small patch survived the retreat of the ice cap that once covered the summit. At the time of the 2000 survey, this patch of ice covered about 1.7 ha.","descCs":"Ledovec Arrow ležel na západním svahu Kilimandžára ve výšce asi 5 300 až 5 470 metrů. Malá plocha zůstala po ústupu ledové čapky, která kdysi pokrývala vrchol hory. V ledovcovém inventáři z roku 2000 má vyznačený led zaznamenanou rozlohu přibližně 1,7 ha.","wiki":"https://en.wikipedia.org/wiki/Arrow_Glacier"},
  "rgi60-16-01652":{"desc":"Little Penck Glacier once flowed from the Northern Ice Field down the western slope of Kilimanjaro. By 1992 a gap had opened between the glacier and the ice field that once fed it. The 2000 survey shows that the ice covered an area of about 11.7 hectares.","descCs":"Ledovec Little Penck kdysi stékal ze Severního ledového pole po západním svahu Kilimandžára. Už v roce 1992 ho od pole, které ho dříve zásobovalo ledem, odděloval pruh holé země. Podle údajů z roku 2000 zaujímal zde vyznačený led plochu přibližně 11,7 ha.","wiki":"https://en.wikipedia.org/wiki/Little_Penck_Glacier"},
  "rgi60-16-01653":{"desc":"Uhlig was the smallest patch of ice shown here on Kilimanjaro. It lay just south of Little Penck Glacier on the western side of Kibo, above the Shira Plateau in Tanzania. The 2000 survey shows that the ice shown here covered an area of approximately 1 ha.","descCs":"Uhlig byl nejmenší ze zde vyznačených ledovců na Kilimandžáru. Ležel jižně od ledovce Little Penck na západním úbočí sopečného kuželu Kibo nad náhorní plošinou Shira v Tanzanii. V ledovcovém inventáři z roku 2000 má tento led zaznamenanou rozlohu asi 1 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01654":{"desc":"Furtwängler Glacier lay near the summit of Kilimanjaro. It takes its name from Walter Furtwängler, who reached the top of Africa’s highest mountain with Siegfried König in 1912. The glacier inventory for 2000 records about 6.2 ha of ice within this outline.","descCs":"Furtwänglerův ledovec ležel u vrcholu Kilimandžára. Jméno dostal po Walteru Furtwänglerovi, který v roce 1912 vystoupil se Siegfriedem Königem na vrchol nejvyšší hory Afriky. Podle mapování z roku 2000 zde vyznačený led pokrýval plochu zhruba 6,2 hektaru.","wiki":"https://en.wikipedia.org/wiki/Furtw%C3%A4ngler_Glacier"},
  "rgi60-16-01655":{"desc":"The Northern Ice Field spread across the northern rim of Kibo on Kilimanjaro in Tanzania. Several glaciers once flowed from this high ice field, including Little Penck on the western slope. At the time of the 2000 survey, this ice covered roughly 61.6 ha.","descCs":"Severní ledové pole pokrývalo severní okraj Kiba na Kilimandžáru v Tanzanii. Z vysoko položeného pole kdysi stékalo několik ledovců včetně ledovce Little Penck na západním svahu. V době mapování v roce 2000 měl zde vyznačený led rozlohu přibližně 61,6 ha.","wiki":"https://en.wikipedia.org/wiki/Mount_Kilimanjaro"},
  "rgi60-16-01656":{"desc":"Credner Glacier occupied the northwestern slope of Kilimanjaro at about 5,500 to 5,800 metres above sea level. It formed part of the ice cap that once crowned the mountain in Tanzania. The 2000 survey shows that the ice covered an area of roughly 35.5 ha.","descCs":"Crednerův ledovec ležel na severozápadním svahu Kilimandžára ve výšce asi 5 500 až 5 800 metrů nad mořem. Patřil k ledové čapce, která kdysi pokrývala vrchol této tanzanské hory. Podle údajů z roku 2000 zaujímal zde vyznačený led plochu přibližně 35,5 ha.","wiki":"https://en.wikipedia.org/wiki/Credner_Glacier"},
  "rgi60-16-01657":{"desc":"Drygalski Glacier formed part of the Northern Ice Field on Kilimanjaro in Tanzania. The ice on this side of the mountain was a remnant of glaciation dating back to the last ice age. At the time of the 2000 survey, the ice shown here covered about 23.4 ha.","descCs":"Drygalského ledovec tvořil část Severního ledového pole na Kilimandžáru v Tanzanii. Led na této straně nejvyšší africké hory byl pozůstatkem zalednění z poslední doby ledové. V době mapování v roce 2000 měl zde vyznačený led rozlohu přibližně 23,4 hektaru.","wiki":"https://en.wikipedia.org/wiki/Drygalski_Glacier_(Tanzania)"},
  "rgi60-16-01658":{"desc":"The West Northwall Firn lay high in the Sudirman Range of Indonesian New Guinea. Satellite images show that it lost nearly a fifth of its area in just two years between 2000 and 2002. The 2002 survey shows that this ice covered an area of roughly 24.5 ha.","descCs":"Západní firnové pole Northwall leželo vysoko v pohoří Sudirman v indonéské části Nové Guineje. Družicové snímky ukázaly, že mezi lety 2000 a 2002 ztratilo téměř pětinu své rozlohy. Podle údajů z roku 2002 zaujímal vyznačený led plochu zhruba 24,5 hektaru.","wiki":"https://en.wikipedia.org/wiki/West_Northwall_Firn"},
  "rgi60-16-01659":{"desc":"This eastern remnant of the West Northwall Firn lay near Puncak Jaya in Indonesia. The ice occupied high ground in the Sudirman Range, more than 4,600 metres above the tropical lowlands of New Guinea. The 2002 outline encloses roughly 2.6 hectares of ice.","descCs":"Východní zbytek západního firnového pole Northwall ležel u hory Puncak Jaya v Indonésii. Led se udržel ve výšce přes 4 600 metrů nad mořem v pohoří Sudirman na Nové Guineji. V ledovcovém inventáři z roku 2002 má zdejší led zaznamenanou rozlohu asi 2,6 ha.","wiki":"https://en.wikipedia.org/wiki/West_Northwall_Firn"},
  "rgi60-16-01660":{"desc":"The smaller of two isolated remnants lay northwest of the main West Northwall Firn. The ice survived high on the flanks of Mount Carstensz in the Indonesian part of New Guinea. The glacier inventory for 2002 records about 1.2 ha of ice within this outline.","descCs":"Menší ze dvou oddělených zbytků ležel severozápadně od hlavní části západního firnového pole Northwall. Led se udržel vysoko na svazích hory Carstensz v indonéské části Nové Guineje. Podle mapování z roku 2002 zde vyznačený led pokrýval plochu asi 1,2 ha.","wiki":"https://en.wikipedia.org/wiki/West_Northwall_Firn"},
  "rgi60-16-01661":{"desc":"The East Northwall Firn lay about 2.5 kilometres north-northwest of Puncak Jaya on New Guinea. By 2017 the glacier had broken into three patches high in Indonesia’s Sudirman Range. At the time of the 2002 survey, the ice shown here covered about 116.9 ha.","descCs":"Východní firnové pole Northwall leželo asi 2,5 kilometru severoseverozápadně od vrcholu Puncak Jaya na Nové Guineji. Do roku 2017 se ledovec v indonéském pohoří Sudirman rozpadl na tři části. V době mapování v roce 2002 měl tento led rozlohu asi 116,9 ha.","wiki":"https://en.wikipedia.org/wiki/East_Northwall_Firn"},
  "rgi60-16-01662":{"desc":"Carstensz Glacier lies near the eastern summit of the Puncak Jaya massif in Indonesian New Guinea. In 2002 it was about 1.4 kilometres long. By November 2025 its length had fallen to about 440 metres. The 2002 outline encloses about 68.6 hectares of ice.","descCs":"Ledovec Carstensz leží u východního vrcholu masivu Puncak Jaya v indonéské části Nové Guineje. V roce 2002 měřil na délku asi 1,4 kilometru. V listopadu 2025 už jen kolem 440 metrů. Podle mapování z roku 2002 zde vyznačený led pokrýval plochu asi 68,6 ha.","wiki":"https://en.wikipedia.org/wiki/Carstensz_Glacier"}
 };
 const iceData='data/ice.geojson?v=20261216-2';
 window.rmEarthIce=window.rmRegisterLayer({
  id:'71',key:'ice',compact:['/data/ice-delta-49c3b34627c5.json.gz',2037],selectionParam:'ice',geometry:'polygon',
  data:'/'+iceData,fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/'+iceData,
  minFeatures:2037,retainOnHide:true,background:false,globeMode:'solid',color:()=>'#ffffff',outline:'#7396aa',outlineWidth:.7,
  featureName:f=>f.properties.name||(/^cs/i.test(document.documentElement.lang)
   ?(f.properties.kind==='shelf'?'Šelfový ledovec':'Zaledněná oblast')
   :(f.properties.kind==='shelf'?'Ice shelf':'Glaciated area')),
  labelFilter:f=>f.properties.named,
  featureDetails:f=>iceDetails[f.properties.id],
  fields:[{key:'year',name:'Inventory date (year)',nameCs:'Rok mapování'}],
  credit:'Ice: <a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/">Natural Earth</a>, <a href="https://www.glims.org/RGI/randolph60.html">RGI Consortium v6</a> (simplified, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>)',
  legend:'note',legendRows:[{color:'#ffffff',symbol:'area',name:'Glaciers, ice sheets and ice shelves',nameCs:'Ledovce, ledové příkrovy a šelfy'}]
 });
 // One dated chart snapshot. Only the artwork is loaded from Apple, once per unique URL.
 const covers=new Map();
 const artCountries=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['cs'],{type:'region'}):null;
 const artEscape=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function loadArtwork(field,allowed){return async d=>{
   const urls=[...new Set(d.features.map(f=>f.properties[field]))];
   await Promise.all(urls.map(async url=>{
    if(!url||!allowed.test(url))return;
    const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
    const timeout=setTimeout(()=>image.removeAttribute('src'),8000);
    try{image.src=url;await image.decode();covers.set(url,image);}
    catch{ /* Keep the country selectable even when artwork is unavailable. */ }
    finally{clearTimeout(timeout);}
   }));
   return d;
  };}
 const countryName=f=>/^cs/i.test(document.documentElement.lang)&&artCountries?artCountries.of(f.properties.id.toUpperCase()):f.properties.name;
 window.rmEarthMusic=window.rmRegisterLayer({
  id:'73',key:'music',selectionParam:'music',geometry:'polygon',
  data:'/data/music-20261216.geojson?v=108',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/music-20261216.geojson',
  minFeatures:73,background:false,globeMode:'texture',color:()=>'#645688',outline:'rgba(49,44,55,.63)',outlineWidth:1,
  featureName:countryName,
  artwork:f=>covers.get(f.properties.art),
  transformData:loadArtwork('art',/^https:\/\/is[0-9]+-ssl\.mzstatic\.com\//),
  popup:f=>{
   const p=f.properties,cs=/^cs/i.test(document.documentElement.lang);
   const img=covers.has(p.art)?'<img alt="" referrerpolicy="no-referrer" crossorigin="anonymous" src="'+artEscape(p.art)+'" style="display:block;width:100%;max-width:260px;aspect-ratio:1;border-radius:8px;margin:12px 0">':'';
   const text='<strong style="font-size:1.15em">'+artEscape(p.title)+'</strong><div>'+artEscape(p.artist)+'</div>';
   const play=/^https:\/\/music\.apple\.com\//.test(p.url)?'<a href="'+artEscape(p.url)+'" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin:12px 0">'+(cs?'Přehrát v Apple Music':'Listen on Apple Music')+' ↗</a>':'';
   return {__rm_facts_html:'<div style="overflow-wrap:anywhere;margin-top:8px">'+text+play+img+'<div>Apple Music № 1 · '+(cs?'16. 12. 2026':'16 Dec 2026')+'</div>' + (p.chart ? '<a href="'+artEscape(p.chart)+'" target="_blank" rel="noopener noreferrer">Apple Music Top 100</a>' : '<a href="https://www.soundborders.com/data" target="_blank" rel="noopener noreferrer">SoundBorders</a>') + '</div>'};
  },
  legend:false,
  credit:'<a href="https://www.soundborders.com/data">SoundBorders</a> · Apple Music charts · 16 Dec 2026'
 });
 const leaderImage=/^\/data\/leaders\/[a-f0-9]{24}\.webp$/;
 const officeCs={'Prime Minister':'Premiér','Acting Prime Minister':'Úřadující premiér','President':'Prezident','General Secretary':'Generální tajemník','First Secretary':'První tajemník','Federal Chancellor':'Spolkový kancléř','Supreme Leader':'Nejvyšší vůdce','Sultan':'Sultán','King':'Král','Prince':'Kníže','Emir':'Emír','Pope':'Papež','Head of Government':'Předseda vlády','Co-President':'Spoluprezident','Prime Minister and Crown Prince':'Premiér a korunní princ','President of the Confederation':'Prezident konfederace','Interim President':'Prozatímní prezident','Acting President':'Úřadující prezident','Chair of the Council of Ministers':'Předseda rady ministrů','President of the Council of Ministers':'Předseda rady ministrů','Secretary for Foreign and Political Affairs':'Ministr zahraničních a politických věcí','Chair of the Presidential Leadership Council':'Předseda prezidentské rady','Chair of the Transitional Sovereignty Council':'Předseda přechodné rady suverenity','Chair of the People’s Council':'Předseda lidové rady'};
 window.rmEarthPhotoDetail=function({name,image,rows,description,links,credit,creditNote,contain=false}){
  const esc=artEscape,cs=/^cs/i.test(document.documentElement.lang);
  const link=(url,label)=>/^https?:\/\//i.test(String(url||''))
   ? '<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>' : '';
  const photo=image?'<img alt="'+esc(name)+'" src="'+esc(image)+'"'+(contain?' class="rm-photo-detail-contain"':'')+'>':'';
  const facts=rows.filter(([,value])=>value!=null&&String(value).trim()).map(([label,value])=>
   '<div class="pop-row"><span>'+esc(label)+': '+esc(value)+'</span></div>').join('');
  const references=(links||[]).map(([url,label])=>link(url,label)).filter(Boolean).join(' · ');
  const attribution=creditNote?esc(creditNote):credit
   ? [link(credit.source,'Wikimedia Commons'),credit.author&&esc(credit.author),
      link(credit.licenseUrl,credit.license),credit.cropped&&(cs?'výřez':'cropped')].filter(Boolean).join(' · ') : '';
  return {name,desc:'',__rm_photo_detail:true,__rm_facts_html:'<div class="rm-photo-detail">'
   +photo+facts+(description?'<p>'+esc(description)+'</p>':'')
   +(references?'<p>'+references+'</p>':'')+(attribution?'<small>'+attribution+'</small>':'')+'</div>'};
 };
 window.rmEarthLeaders=window.rmRegisterLayer({
  id:'74',key:'leaders',selectionParam:'leaders',geometry:'polygon',
  data:'/data/leaders/current.geojson',minFeatures:195,validateData:d=>!!d.date,
  background:false,globeMode:'texture',color:()=>'#a9b5b8',outline:'rgba(38,42,49,.7)',outlineWidth:1,
  featureName:countryName,artwork:f=>covers.get(f.properties.atlas),
  transformData:loadArtwork('atlas',leaderImage),
  popup:f=>{
   const p=f.properties,cs=/^cs/i.test(document.documentElement.lang);
   const date=new Date(p.since+'T00:00:00Z').toLocaleDateString(cs?'cs-CZ':'en-GB',{dateStyle:'long',timeZone:'UTC'});
   return window.rmEarthPhotoDetail({
    name:p.leader,image:leaderImage.test(p.art)?p.art:null,
    rows:[[cs?'Stát':'Country',p.name],[cs?'Funkce':'Office',cs?officeCs[p.office]||p.office:p.office],
     [cs?'Politická strana':'Political party',p.party||'—'],[cs?'Ve funkci od':'In office since',date]],
    description:cs&&p.descCs?p.descCs:p.desc,
    links:[[p.wiki,'Wikipedia'],['https://www.wikidata.org/wiki/'+p.wikidata,'Wikidata']],
    credit:p.credit&&{...p.credit,cropped:true}
   });
  },
  legend:false,
  credit:'<a href="https://www.wikidata.org/">Wikidata</a> · <a href="https://commons.wikimedia.org/">Wikimedia Commons</a> · <a href="https://en.wikipedia.org/wiki/List_of_current_heads_of_state_and_government">Wikipedia</a>'
 });


})();

document.currentScript.addEventListener('load', function () {
  'use strict';

  function registerGrid({ id, key, name, nameCs, priority, groupName, dataUrl, bands, columnHeight, note, noteCs, unit, legendTitle, legendTitleCs, credit, signed = false, blockMean = false, fine = [], tint }) {
    const missing = signed ? -32768 : 65535;
    const radians = Math.PI / 180;
    const translucentZoom = 13;
    let previousSearch, translucent = false;
    function showBasemapThroughGrid() {
      const search = window.location.search;
      if (search !== previousSearch) {
        previousSearch = search;
        translucent = Number(new URLSearchParams(search).get('z')) >= translucentZoom;
      }
      return translucent;
    }
    let grid, loading, error, flatImage, scene, canvas, globe, frame = '', raf = 0;

    function bandOf(value) {
      if (value === missing) return null;
      for (let i = bands.length - 1; i >= 0; i--) {
        if (value >= bands[i].min) return bands[i];
      }
      return null;
    }

    // A second value can choose the hue, while the bands only choose its shade (GDP per
    // person, scripts/build_gdp_capita.py): one byte for every 5' cell, on a log scale.
    let hues = null;
    async function unzip(url) {
      const response = await fetch(url);
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = response.headers.get('Content-Encoding') === 'gzip' ? response.body : response.body.pipeThrough(new DecompressionStream('gzip'));
      return new Uint8Array(await new Response(body).arrayBuffer());
    }
    async function loadHues() {
      if (!tint || hues) return;
      const codes = await unzip(tint.url);
      if (codes.length !== 4320 * 2160) throw new Error('Incomplete hue grid');
      const table = new Uint8Array(256);
      for (let code = 0; code < 256; code++) {
        const value = 250 * 2 ** ((code - 0.5) / 16);
        table[code] = Math.max(0, tint.rows.findLastIndex(row => value >= row.min));
      }
      hues = codes.map(code => table[code]);
    }
    const hueAt = (row, column) => tint.rows[hues[row * 4320 + column]].colors;

    function readGrid(data) {
      const { width, height, north, west, stepDegrees, values, nodata } = data;
      if (width !== 1440 || height !== 720 || north !== 90 || west !== -180 ||
          stepDegrees !== 0.25 || !Array.isArray(values) || values.length !== height) {
        throw new Error('Unsupported Earth grid');
      }
      const cells = new (signed ? Int16Array : Uint16Array)(width * height).fill(missing);
      values.forEach((row, y) => {
        if (!Array.isArray(row) || row.length !== width) throw new Error('Invalid Earth grid row');
        row.forEach((value, x) => {
          if (value != null && value !== nodata) {
            if (!Number.isInteger(value) || (signed ? value < -1000 || value > 1000 : value < 0 || value >= 65535)) throw new Error('Invalid grid value');
            cells[y * width + x] = value;
          }
        });
      });
      return { width, height, step: stepDegrees, north, west, cells };
    }

    function load() {
      if (grid || loading || error) return;
      loading = fetch(dataUrl).then(response => {
        if (!response.ok) throw new Error('Earth grid HTTP ' + response.status);
        return response.json();
      }).then(async data => {
        const cells = readGrid(data);
        await loadHues();
        grid = cells;
      }).catch(reason => {
        error = String(reason.message || reason);
        console.warn(name, reason);
      }).finally(() => { loading = null; });
    }

    function active() { return window.RMLayers.isActive(key); }

    function mapScene() {
      const map = window.map;
      if (!map) return null;
      const layers = window.rmEarthGlobeOptions?.isGlobe()
        ? [window.layer_countries_globe, window.layer_eez_globe, window.layer_earth_globe]
        : [window.layer_earth_2d];
      return layers.find(layer => layer?._container && layer._group && map.hasLayer(layer)) || null;
    }

    // Colours of all hues and shades as whole pixels.
    function packHues() {
      const color = new Uint8Array(4), packed = new Uint32Array(color.buffer);
      return tint.rows.map(row => row.colors.map(hex => {
        color.set([hex >>> 16, (hex >>> 8) & 255, hex & 255, 255]);
        return packed[0];
      }));
    }

    function flatRaster() {
      if (flatImage) return flatImage;
      const image = document.createElement('canvas');
      image.width = grid.width;
      image.height = grid.width * 2;
      const ctx = image.getContext('2d');
      const rgba = ctx.createImageData(image.width, image.height);
      // Resolve each possible measurement to its color once. Use a byte
      // view to pack RGBA in native order, independent of CPU endianness.
      const bias = signed ? 1000 : 0;
      const palette = new Uint32Array(signed ? 2001 : 65536);
      const color = new Uint8Array(4), packed = new Uint32Array(color.buffer);
      for (let i = 0; i < bands.length; i++) {
        const { min, hex } = bands[i];
        color.set([hex >>> 16, (hex >>> 8) & 255, hex & 255, 255]);
        const end = i + 1 < bands.length ? bands[i + 1].min + bias : palette.length;
        palette.fill(packed[0], min + bias, end);
      }
      const pixels = new Uint32Array(rgba.data.buffer, rgba.data.byteOffset, rgba.data.length / 4);
      const packedHues = tint && packHues();
      const stride = image.width * 4;
      let previousRow = -1;
      for (let y = 0; y < image.height; y++) {
        const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / image.height))) / radians;
        const sourceY = Math.floor((grid.north - latitude) / grid.step);
        // Mercator stretches one latitude row to several identical rows.
        // Copy all four channels, including transparent no-data cells.
        if (sourceY === previousRow) {
          rgba.data.copyWithin(y * stride, (y - 1) * stride, y * stride);
          continue;
        }
        previousRow = sourceY;
        const src = sourceY * grid.width, dst = y * image.width;
        for (let x = 0; x < image.width; x++) {
          const value = grid.cells[src + x];
          if (value === missing) continue;
          if (!tint) pixels[dst + x] = palette[value + bias];
          else if (value >= bands[0].min) pixels[dst + x] = packedHues[hues[(sourceY * 3 + 1) * 4320 + x * 3 + 1]][bands.indexOf(bandOf(value))];
        }
      }
      ctx.putImageData(rgba, 0, 0);
      flatImage = image;
      return image;
    }

    // Smaller cells for the zoomed-in flat map (scripts/build_gdp_fine.py, _detail, _km).
    // Each level has square files of some degrees, loaded when they come into view; the
    // larger cells show until then. scale: pixels per degree from which the level is used.
    const levels = fine.map(level => ({ ...level, side: level.degrees * level.cells, tiles: new Map(), index: null }));
    let fineRevision = 0;
    const mercator = latitude => -Math.asinh(Math.tan(latitude * radians)) / radians;

    async function loadFine(level, name) {
      const { side, cells, tiles } = level;
      tiles.set(name, null);
      try {
        const codes = await unzip(level.url + name + '.gz?v=' + level.version);
        if (codes.length !== side * side) throw new Error('Incomplete fine grid');
        const palette = new Uint32Array(256), shades = new Uint8Array(256), color = new Uint8Array(4), packed = new Uint32Array(color.buffer);
        for (let code = 1; code < 256; code++) {
          const band = bandOf(Math.max(bands[0].min, 0.5 * 2 ** ((code - 0.5) / 16))), { hex } = band;
          shades[code] = bands.indexOf(band);
          color.set([hex >>> 16, (hex >>> 8) & 255, hex & 255, 255]);
          palette[code] = packed[0];
        }
        const image = document.createElement('canvas');
        image.width = image.height = side;
        const ctx = image.getContext('2d'), rgba = ctx.createImageData(side, side), pixels = new Uint32Array(rgba.data.buffer);
        if (!tint) for (let i = 0; i < codes.length; i++) pixels[i] = palette[codes[i]];
        else {
          const packedHues = packHues(), [column, row] = name.split('-').map(part => part * level.degrees * 12), size = cells / 12;
          for (let y = 0, i = 0; y < side; y++) for (let x = 0; x < side; x++, i++)
            if (codes[i]) pixels[i] = packedHues[hues[(row + Math.floor(y / size)) * 4320 + column + Math.floor(x / size)]][shades[codes[i]]];
        }
        ctx.putImageData(rgba, 0, 0);
        tiles.set(name, image);
        // Keep the 40 files seen last.
        for (const old of tiles.keys()) { if (tiles.size <= 40) break; tiles.delete(old); }
        fineRevision++;
      } catch (reason) { console.warn(key, name, reason); }
    }

    // Whole device pixels, so that neighbouring rows leave no gaps.
    function drawFine(level, target, w, h, r, centerX, centerZ, scale) {
      const { index, tiles, side, cells, degrees } = level;
      const X = longitude => Math.round((w / 2 + (longitude - centerX) * scale) * r);
      const Y = latitude => Math.round((h / 2 + (mercator(latitude) - centerZ) * scale) * r);
      const right = Math.round(w * r), bottom = Math.round(h * r);
      target.save();
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.imageSmoothingEnabled = scale * r < cells; // smaller than a pixel
      for (const name of index || []) {
        const [x, y] = name.split('-').map(Number), north = 90 - y * degrees;
        const left = X(x * degrees - 180), width = X((x + 1) * degrees - 180) - left;
        const top = Y(Math.min(85, north)), end = Y(Math.max(-85, north - degrees));
        if (left >= right || left + width <= 0 || top >= bottom || end <= 0) continue;
        const image = tiles.get(name);
        if (image === undefined) loadFine(level, name);
        if (!image) continue;
        tiles.delete(name);
        tiles.set(name, image);
        target.clearRect(left, top, width, end - top);
        for (let row = Math.max(0, north - 85) * cells, from = top; row < side && from < bottom; row++) {
          const to = Y(Math.max(-85, north - (row + 1) / cells));
          if (to > 0 && to > from) target.drawImage(image, 0, row, side, 1, left, from, width, to - from);
          from = to;
        }
      }
      target.restore();
    }

    function drawFlat() {
      const projection = scene._earthProjection;
      const view = projection?.view();
      if (!view?.w || !view.h) return;
      const shown = typeof DecompressionStream === 'function' ? levels.filter(level => view.p >= level.scale) : [];
      for (const level of shown) if (!level.index) {
        level.index = [];
        fetch(level.url + 'index.json?v=1').then(response => response.json()).then(names => { level.index = names; fineRevision++; }).catch(reason => console.warn(key, reason));
      }
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.dataset.rmVectorLayer = key;
        canvas.setAttribute('aria-hidden', 'true');
        canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
        scene._container.appendChild(canvas);
      }
      const opacity = showBasemapThroughGrid() ? '0.5' : (235 / 255).toFixed(6);
      if (canvas.style.opacity !== opacity) canvas.style.opacity = opacity;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(view.w * ratio), height = Math.round(view.h * ratio);
      const signature = [width, height, view.x, view.z, view.p, projection.revision, fineRevision].join('|');
      if (signature === frame && !projection.pending(canvas.getContext('2d'))) return;
      frame = signature;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, width, height);
      projection.paint(ctx, (target, w, h, r, centerX, centerZ) => {
        target.save();
        target.setTransform(view.p * r, 0, 0, view.p * r,
          (w / 2 - centerX * view.p) * r, (h / 2 - centerZ * view.p) * r);
        target.imageSmoothingEnabled = false;
        target.drawImage(flatRaster(), -180, -180, 360, 360);
        target.restore();
        for (const level of shown) drawFine(level, target, w, h, r, centerX, centerZ, view.p);
      }, [grid, shown.length, fineRevision]); // Reuse only the identical source rectangle of this fixed raster.

    }

    // Keep source order without allocating a separate JS array for each column.
    // The full-resolution grid already has one value per cell. All valid
    // temperatures and precipitation values pass the first band threshold.
    function globeCells(block) {
      const w = grid.width / block, h = grid.height / block;
      const values = block === 1 ? grid.cells : new Float64Array(w * h);
      const min = signed ? -Infinity : bands[0].min;
      let count = 0;
      if (block === 1) {
        for (let i = 0; i < values.length; i++) {
          if (values[i] !== missing && values[i] >= min) count++;
        }
      } else {
        const { cells, width } = grid;
        for (let row = 0, i = 0; row < grid.height; row += block) {
          for (let col = 0; col < width; col += block, i++) {
            let peak = -Infinity, sum = 0, valid = 0;
            for (let y = 0; y < block; y++) {
              const start = (row + y) * width + col;
              for (let x = 0; x < block; x++) {
                const value = cells[start + x];
                if (value === missing) continue;
                if (signed || blockMean) { sum += value; valid++; }
                else if (value > peak) peak = value;
              }
            }
            // Density counts the sea too, so missing cells are zeros there.
            const value = !valid ? peak : blockMean ? Math.round(sum / (block * block)) : sum / valid;
            if (value === -Infinity || value < min) values[i] = missing;
            else { values[i] = value; count++; }
          }
        }
      }
      return { w, h, count, values, min };
    }

    // Only the higher land cell owns an interior wall. At the coast the
    // land cell always owns it, even where the sea is higher.
    function signedColumns(block, cells, box) {
      const T = window.THREE, { w, h, count, values } = cells;
      const heights = new Float32Array(w * h), land = new Uint8Array(w * h);
      const caps = new Float32Array(count * 3), edges = new Float32Array(count * 4);
      const colors = new Uint8Array(count * 3);
      for (let k = 0, i = 0; k < values.length; k++) {
        const value = values[k];
        if (value === missing) continue;
        land[k] = 255;
        heights[k] = columnHeight(value);
        caps[i] = k % w;
        caps[i + 1] = Math.floor(k / w);
        caps[i + 2] = heights[k];
        const c = bandOf(value).hex;
        colors[i] = c >> 16;
        colors[i + 1] = (c >> 8) & 255;
        colors[i + 2] = c & 255;
        i += 3;
      }
      const edge = (k, n) => land[n] ? Math.min(heights[k], heights[n]) : 0;
      for (let k = 0, i = 0; k < land.length; k++) {
        if (!land[k]) continue;
        const x = k % w;
        edges[i++] = edge(k, k + (x ? -1 : w - 1));
        edges[i++] = edge(k, k + (x === w - 1 ? 1 - w : 1));
        edges[i++] = edge(k, k - w);
        edges[i++] = edge(k, k + w);
      }
      const geom = new T.InstancedBufferGeometry();
      geom.setAttribute('position', box.attributes.position);
      geom.setAttribute('normal', box.attributes.normal);
      // The bottom of a box would close the recess at zero. Keep just the cap and sides.
      const indices = [];
      for (const n of box.index.array) if (box.attributes.normal.getY(n) >= 0) indices.push(n);
      geom.setIndex(indices);
      geom.setAttribute('cell', new T.InstancedBufferAttribute(caps, 3));
      geom.setAttribute('edges', new T.InstancedBufferAttribute(edges, 4));
      geom.setAttribute('tint', new T.InstancedBufferAttribute(colors, 3, true));
      geom.instanceCount = count;
      const scale = { value: 1 };
      // As in the Fertility relief, reserve a front depth range for the
      // displaced surface. The ocean writes depth only at radius one.
      const project = `
        varying float facing;
        void projectSurface(vec3 p) {
          vec4 eye = modelViewMatrix * vec4(p, 1.);
          vec3 radial = mat3(modelViewMatrix) * p;
          facing = dot(radial, -eye.xyz);
          gl_Position = projectionMatrix * eye;
          gl_Position.z = (-.65 - .22 * radial.z) * gl_Position.w;
        }`;
      const mat = new T.ShaderMaterial({
        transparent: true, blending: T.NoBlending, side: T.DoubleSide,
        uniforms: { pitch: { value: grid.step * block * radians }, relief: scale, alpha: { value: 1 } },
        vertexShader: project + `
          attribute vec3 cell, tint;
          attribute vec4 edges;
          uniform float pitch, relief;
          varying vec3 ink;
          void main() {
            vec2 angles = (cell.xy + position.xz + .5) * pitch;
            float a = angles.x, b = angles.y;
            float side = normal.x < 0. ? edges.x : normal.x > 0. ? edges.y : normal.z < 0. ? edges.z : edges.w;
            float rise = position.y > 0. ? cell.z : side;
            vec3 dir = vec3(-sin(b)*cos(a), cos(b), sin(b)*sin(a));
            ink = tint * (normal.y > 0. ? 1. : normal.x != 0. ? .72 : .56);
            projectSurface(dir * (1. + relief * rise));
          }`,
        fragmentShader: `varying vec3 ink; varying float facing; uniform float alpha;
          void main(){ if(facing <= 0.) discard; gl_FragColor = vec4(ink, alpha); }`
      });
      const mesh = new T.Mesh(geom, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 21;
      const mask = new T.DataTexture(land, w, h, scene._renderer?.capabilities.isWebGL2 ? T.RedFormat : T.LuminanceFormat);
      mask.needsUpdate = true;
      const sea = new T.Mesh(new T.SphereGeometry(1, 256, 160), new T.ShaderMaterial({
        transparent: true, colorWrite: false, uniforms: { land: { value: mask } },
        vertexShader: project + `varying vec2 coord;
          void main(){ coord=vec2(uv.x,1.-uv.y); projectSurface(position); }`,
        fragmentShader: `varying vec2 coord; uniform sampler2D land;
          void main(){ if(texture2D(land,coord).r>.5) discard; gl_FragColor=vec4(0.); }`
      }));
      sea.renderOrder = 20;
      sea.material.addEventListener('dispose', () => mask.dispose());
      mesh.add(sea);
      return mesh;
    }

    function columns(block) {
      const THREE = window.THREE;
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const cells = globeCells(block);
      if (signed) return signedColumns(block, cells, geometry);
      const vertexColors = geometry.attributes.normal.array.map((_, i, normals) => {
        const vertex = i - i % 3;
        return normals[vertex + 1] > 0 ? 1 : normals[vertex] > 0 ? 0.77 : 0.61;
      });
      geometry.setAttribute('color', new THREE.BufferAttribute(vertexColors, 3));
      // Night Lights uses the transparent pass. Draw the columns after it,
      // keeping their colors opaque and their depth test against the globe mask.
      const material = new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, blending: THREE.NoBlending
      });
      const { w, h, count, values, min } = cells;
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      const transform = new THREE.Object3D();
      const radial = new THREE.Vector3(), east = new THREE.Vector3(), south = new THREE.Vector3();
      const basis = new THREE.Matrix4(), color = new THREE.Color();
      const pitch = grid.step * block * radians;
      const sin = new Float64Array(w), cos = new Float64Array(w);
      for (let x = 0; x < w; x++) {
        const theta = (grid.west + (x * block + block / 2) * grid.step + 180) * radians;
        sin[x] = Math.sin(theta);
        cos[x] = Math.cos(theta);
      }
      // Only integer-valued positive grids reach this path. Repeated values
      // have identical heights and colors, independent of latitude.
      const heights = new Float64Array(65536), colors = new Uint32Array(65536);
      let i = 0;
      for (let y = 0; y < h; y++) {
        const phi = (90 - (grid.north - (y * block + block / 2) * grid.step)) * radians;
        const sp = Math.sin(phi), cp = Math.cos(phi);
        const size = Math.max(pitch * sp, pitch * 0.08) * 0.84;
        for (let x = 0; x < w; x++) {
          const value = values[y * w + x];
          if (value === missing || value < min) continue;
          if (!heights[value]) {
            heights[value] = 0.0008 + columnHeight(value);
            colors[value] = bandOf(value).hex;
          }
          const height = heights[value];
          radial.set(-sp * cos[x], cp, sp * sin[x]);
          east.set(sin[x], 0, cos[x]);
          south.crossVectors(east, radial);
          basis.makeBasis(east, radial, south);
          transform.position.copy(radial).multiplyScalar(1.002 + height / 2);
          transform.quaternion.setFromRotationMatrix(basis);
          transform.scale.set(size, height, pitch * 0.84);
          transform.updateMatrix();
          mesh.setMatrixAt(i, transform.matrix);
          mesh.setColorAt(i, color.setHex(tint ? hueAt(y * block * 3 + (block * 3 >> 1), x * block * 3 + (block * 3 >> 1))[bands.indexOf(bandOf(value))] : colors[value]));
          i++;
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = 21;
      return mesh;
    }

    function drawGlobe() {
      const THREE = window.THREE;
      if (!THREE) return;
      if (!globe) {
        globe = new THREE.Group();
        globe.name = groupName;
        globe.userData.levels = new Map();
        if (!signed) {
          // Keep far-side columns behind the globe while leaving the basemap visible.
          const depthMask = new THREE.Mesh(new THREE.SphereGeometry(0.999, 128, 96),
            new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true }));
          depthMask.renderOrder = 20;
          globe.add(depthMask);
        }
        scene._group.add(globe);
      }
      const block = scene._camera.position.length() < 2.15 ? 1 : 2;
      if (globe.userData.block !== block) {
        const previous = globe.userData.columns;
        if (previous) previous.visible = false;
        const levels = globe.userData.levels;
        if (!levels.has(block)) {
          const mesh = columns(block);
          levels.set(block, mesh);
          globe.add(mesh);
        }
        const mesh = levels.get(block);
        mesh.visible = true;
        globe.userData.block = block;
        globe.userData.columns = mesh;
        scene.__rmGlobeTilesDirty = true;
        scene._dirty = true;
      }
      if (signed) {
        const relief = globe.userData.columns.material.uniforms.relief;
        const scale = Math.min(1, Math.max(0, (scene._camera.position.length() - 1) * 1.35));
        if (scale !== relief.value) {
          relief.value = scale;
          scene.__rmGlobeTilesDirty = scene._dirty = true;
        }
      }
      syncGlobeOpacity(globe.userData.columns);
    }

    function syncGlobeOpacity(mesh) {
      const translucent = showBasemapThroughGrid();
      const opacity = translucent ? 0.5 : 1;
      if (mesh.material.opacity === opacity) return;
      mesh.material.opacity = opacity;
      if (signed) mesh.material.uniforms.alpha.value = opacity;
      mesh.material.blending = translucent ? window.THREE.NormalBlending : window.THREE.NoBlending;
      scene.__rmGlobeTilesDirty = true;
      scene._dirty = true;
    }

    function detach() {
      if (!scene) return;
      canvas?.remove();
      if (globe) {
        globe.parent?.remove(globe);
        globe.traverse(object => {
          if (object.isInstancedMesh) object.dispose?.();
          object.geometry?.dispose();
          object.material?.dispose();
        });
      }
      scene.__rmGlobeTilesDirty = true;
      scene._dirty = true;
      scene = canvas = globe = null;
      frame = '';
    }

    function tick() {
      raf = 0;
      if (!active()) { detach(); return; }
      if (document.hidden || error) return;
      if (grid) {
        const next = mapScene();
        if (next !== scene) { detach(); scene = next; }
        if (scene?._flatCenter) drawFlat();
        else if (scene?._camera) drawGlobe();
      }
      raf = requestAnimationFrame(tick);
    }

    let credited = false;
    function sync() {
      if (credit && window.map?.attributionControl && credited !== active()) {
        credited = active();
        window.map.attributionControl[credited ? 'addAttribution' : 'removeAttribution'](credit);
      }
      if (!active()) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        error = null;
        detach();
        return;
      }
      load();
      if (!document.hidden && !error && !raf) raf = requestAnimationFrame(tick);
    }

    function legend() {
      const css = hex => '#' + hex.toString(16).padStart(6, '0');
      const rows = tint ? tint.rows.map(row => ({ name: row.label, nameCs: row.labelCs, colors: row.colors.map(css) })).reverse() : bands.map((band, i) => {
        const next = bands[i + 1];
        const name = band.label || (next ? band.min + '–' + (next.min - 1) : '≥ ' + band.min);
        return { name, nameCs: name, color: '#' + band.hex.toString(16).padStart(6, '0') };
      });
      return {
        title: legendTitle || name + (unit ? ' (' + unit + ')' : ''), titleCs: legendTitleCs || nameCs + (unit ? ' (' + unit + ')' : ''), rows,
        get note() { return error ? 'Grid unavailable.' : note || ''; },
        get noteCs() { return error ? 'Data se nepodařilo načíst.' : noteCs || ''; }
      };
    }

    window.rmRegisterLayer({
      id, key, selectionParam: key, name, nameCs, priority,
      adapter: { active, legend, sync, mapClick: () => true, hit: () => false, close() {}, navigate() {}, fitFeature: () => null,
        stats: () => ({ ready: !!grid, error, projection: scene?._flatCenter ? '2d' : scene ? '3d' : null, columns: globe?.userData.columns?.count ?? globe?.userData.columns?.geometry.instanceCount ?? 0 }) }
    });
    window.map?.on('layeradd layerremove baselayerchange rmroute', sync);
    ['rmroute', 'popstate', 'rm-earth-globe-options', 'pageshow'].forEach(event => window.addEventListener(event, sync));
    document.addEventListener('change', () => queueMicrotask(sync));
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  registerGrid({
    id: '80', key: 'population-density', name: 'Population Density', nameCs: 'Hustota obyvatelstva', priority: 51,
    groupName: 'rmPopulationDensity', dataUrl: '/data/population-density-2020-grid.json?v=20261229-whole-cell-1', blockMean: true,
    bands: [
      { min: 1, hex: 0x805995 }, { min: 5, hex: 0x75a7e8 },
      { min: 10, hex: 0x4bd4dc }, { min: 50, hex: 0xb9e987 },
      { min: 100, hex: 0xffdd85 }, { min: 500, hex: 0xfa974e },
      { min: 1000, hex: 0xdc4936 }
    ],
    columnHeight: value => 0.072 * Math.pow(Math.log1p(value) / Math.log1p(30631), 2.45),
    legendTitle: 'Population per km²', legendTitleCs: 'Obyvatel na km²', credit: 'Population 2020: <a href="https://doi.org/10.7927/H49C6VHW">GPW v4 · CIESIN</a> (CC BY 4.0)'
  });

  // The second level starts at zoom 7, the third at zoom 8.
  const gdpLevels = [
    { url: '/data/gdp-fine/', version: 2, degrees: 45, cells: 24, scale: 17 },
    { url: '/data/gdp-detail/', version: 1, degrees: 15, cells: 60, scale: 91 },
    { url: '/data/gdp-km/', version: 1, degrees: 7.5, cells: 120, scale: 182 }
  ];
  // Cell values are in units of $50,000 per km².
  registerGrid({
    id: '92', key: 'gdp', name: 'GDP', nameCs: 'HDP', priority: 53,
    groupName: 'rmGdp', fine: gdpLevels, dataUrl: '/data/gdp-2024-grid.json?v=20261231-1', blockMean: true,
    bands: [
      [1, 0xffefa0, '< 0.2'], [4, 0xffdc73, '0.2–1'], [20, 0xffbd45, '1–5'],
      [100, 0xfb8d2c, '5–20'], [400, 0xee5522, '20–50'], [1000, 0xd0201f, '50–100'],
      [2000, 0xa00a3c, '100–250'], [5000, 0x6a0a5e, '250–500'], [10000, 0x2b0a4a, '≥ 500']
    ].map(([min, hex, label]) => ({ min, hex, label })),
    columnHeight: value => 0.085 * Math.pow(value / 31000, 0.42),
    legendTitle: 'GDP per km² (million $)', legendTitleCs: 'HDP na km² (mil. $)', credit: 'GDP PPP 2024: Kummu et al. (2025), CC BY 4.0'
  });

  // Hue: GDP per person of the region. Shade: GDP per km², as in the layer above.
  registerGrid({
    id: '106', key: 'gdp-per-capita', name: 'GDP per Capita', nameCs: 'HDP na hlavu', priority: 53.2,
    groupName: 'rmGdpPerCapita', fine: gdpLevels, dataUrl: '/data/gdp-2024-grid.json?v=20261231-1', blockMean: true,
    bands: [1, 20, 100, 500, 2000].map(min => ({ min, hex: 0 })),
    tint: { url: '/data/gdp-per-capita-2024.gz?v=2', rows: [
      { min: 0, label: '< $10,000', labelCs: 'do 10 tis. $', colors: [0xf9d3bb, 0xf3ab80, 0xe5733f, 0xb84a17, 0x6e2405] },
      { min: 10000, label: '$10,000–25,000', labelCs: '10–25 tis. $', colors: [0xf8e6a0, 0xf0d357, 0xdab31a, 0xa27c06, 0x5c4300] },
      { min: 25000, label: '$25,000–50,000', labelCs: '25–50 tis. $', colors: [0xc9e7bd, 0x9ad08b, 0x57b151, 0x2a7f35, 0x0b4518] },
      { min: 50000, label: '$50,000–75,000', labelCs: '50–75 tis. $', colors: [0xc0dbf1, 0x8bbde3, 0x4190cd, 0x1c5fa3, 0x08305f] },
      { min: 75000, label: '≥ $75,000', labelCs: 'nad 75 tis. $', colors: [0xdccaef, 0xbf9ddf, 0x9562c6, 0x6b339c, 0x3a0c60] }
    ] },
    columnHeight: value => 0.085 * Math.pow(value / 31000, 0.42),
    legendTitle: 'GDP per capita (PPP)', legendTitleCs: 'HDP na hlavu (PPP)',
    note: 'Darker: more GDP per km² (from 1, 5, 25 and 100 million $).', noteCs: 'Tmavší: víc HDP na km² (od 1, 5, 25 a 100 mil. $).',
    credit: 'GDP PPP 2024: Kummu et al. (2025), CC BY 4.0'
  });

  registerGrid({
    id: '86', key: 'annual-precipitation', name: 'Annual Precipitation', nameCs: 'Roční srážky', priority: 33,
    groupName: 'rmAnnualPrecipitation', dataUrl: '/data/annual-precipitation-grid.json?v=20261222-1',
    bands: [
      { min: 0, hex: 0xcb773c }, { min: 100, hex: 0xf0b766 },
      { min: 250, hex: 0xffe596 }, { min: 500, hex: 0xb7e18c },
      { min: 750, hex: 0x54cfa7 }, { min: 1000, hex: 0x39bfd7 },
      { min: 1500, hex: 0x408ceb }, { min: 2000, hex: 0x3556bd },
      { min: 3000, hex: 0x67379c }, { min: 5000, hex: 0x9c2378 }
    ],
    columnHeight: mm => 0.12 * mm / (mm + 3000),
    unit: 'mm', credit: 'Precipitation 1970–2000: <a href="https://www.worldclim.org/data/worldclim21.html">WorldClim 2.1 · Fick & Hijmans (2017)</a>'
  });

  const temperatureBands = [
    [-1000, 0x502784, '< −40'], [-400, 0x544bc0, '−40 … −30'],
    [-300, 0x375cbd, '−30 … −20'], [-200, 0x318bdc, '−20 … −10'],
    [-100, 0x6dcafa, '−10 … −5'], [-50, 0xb5e9fb, '−5 … 0'],
    [0, 0xc3eb9e, '0 … 5'], [50, 0xf3ee87, '5 … 10'],
    [100, 0xffd268, '10 … 15'], [150, 0xfaa04b, '15 … 20'],
    [200, 0xf47038, '20 … 25'], [250, 0xdf3836, '25 … 30'],
    [300, 0xac1647, '≥ 30']
  ].map(([min, hex, label]) => ({ min, hex, label }));
  for (const [id, month, en, cs] of [['87', '01', 'January', 'Lednová'], ['88', '07', 'July', 'Červencová']]) {
    registerGrid({
      id, key: en.toLowerCase() + '-temperature', name: en + ' Temperature', nameCs: cs + ' teplota',
      priority: 33.5, groupName: 'rm' + en + 'Temperature', signed: true,
      dataUrl: '/data/temperature-' + month + '-grid.json?v=20261222-1',
      bands: temperatureBands, columnHeight: tenths => tenths * 0.00016,
      unit: '°C', credit: 'Temperature 1970–2000: <a href="https://www.worldclim.org/data/worldclim21.html">WorldClim 2.1 · Fick & Hijmans (2017)</a>'
    });
  }
}, { once: true });
// Children per woman. 2025: national statistics and estimates, including
// https://www150.statcan.gc.ca/n1/daily-quotidien/260923/cg-e002-eng.htm
// https://www.insee.fr/fr/statistiques/4313999 and https://csu.gov.cz/narozeni
// https://en.wikipedia.org/wiki/Total_fertility_rate and individual country demographics tables.
// 2024 World Bank SP.DYN.TFRT.IN, 2023 OWID (Tokelau: UN), via
// https://en.wikipedia.org/wiki/List_of_countries_by_total_fertility_rate
// https://population.un.org/wpp/ · tabulated at https://en.wikipedia.org/wiki/List_of_countries_by_total_fertility_rate
document.currentScript.addEventListener('load', function () {
 'use strict';
 const rates2025={"AD":0.83,"AM":1.63,"AR":1.04,"AT":1.3,"AU":1.5,"AZ":1.35,"BA":1.26,"BE":1.44,"BG":1.63,"BN":1.5,"BR":1.52,"BY":1.03,"CA":1.26,"CH":1.28,"CL":0.99,"CN":0.93,"CO":1.01,"CR":1.12,"CU":1.28,"CY":1.4,"CZ":1.28,"DE":1.32,"DK":1.51,"EE":1.16,"EG":2.34,"ES":1.11,"FI":1.3,"FR":1.56,"GB":1.39,"GE":1.57,"GF":3.04,"GP":1.65,"GR":1.23,"HK":0.71,"HR":1.49,"HU":1.31,"ID":2.13,"IE":1.5,"IL":2.86,"IR":1.35,"IS":1.56,"IT":1.14,"JM":1.22,"JO":2.11,"JP":1.14,"KR":0.8,"KZ":2.57,"LT":1.04,"LU":1.23,"LV":1.16,"MA":1.9,"MD":1.68,"ME":1.77,"MN":2.4,"MO":0.47,"MQ":1.56,"MT":0.98,"MY":1.5,"NL":1.42,"NO":1.48,"NZ":1.55,"PL":1.07,"PT":1.3,"PY":1.92,"RE":2.14,"RO":1.3,"RS":1.62,"RU":1.36,"SC":1.68,"SE":1.42,"SG":0.87,"SI":1.54,"SK":1.37,"SM":0.91,"TH":0.87,"TR":1.42,"TW":0.7,"UA":1.1,"US":1.57,"UY":1.15,"UZ":3.21,"VN":1.93,"YT":3.48,"ZA":2.21};
 const rates2024={"AE":1.21,"AF":4.76,"AG":1.58,"AL":1.34,"AO":5.05,"AS":2.27,"AW":1.61,"BB":1.71,"BD":2.14,"BF":4.11,"BH":1.81,"BI":4.79,"BJ":4.48,"BM":1.41,"BO":2.52,"BS":1.37,"BT":1.45,"BW":2.7,"BZ":2.02,"CD":5.98,"CF":5.95,"CG":4.11,"CI":4.23,"CM":4.26,"CV":1.51,"CW":1.4,"DJ":2.62,"DM":1.48,"DO":2.22,"DZ":2.72,"EC":1.81,"ER":3.68,"ET":3.91,"FJ":2.27,"FM":2.74,"FO":1.91,"GA":3.59,"GD":1.47,"GG":1.37,"GH":3.34,"GI":1.89,"GL":1.71,"GM":3.91,"GN":4.13,"GQ":4.12,"GT":2.29,"GU":2.75,"GW":3.76,"GY":2.4,"HN":2.48,"HT":2.63,"IM":1.54,"IN":1.96,"IQ":3.22,"JE":1.37,"KE":3.17,"KG":2.6,"KH":2.55,"KI":3.12,"KM":3.82,"KN":1.53,"KP":1.78,"KW":1.56,"KY":1.53,"LA":2.4,"LB":2.23,"LC":1.39,"LI":1.37,"LK":1.95,"LR":3.86,"LS":2.66,"LY":2.3,"MC":2.1,"MF":2.67,"MG":3.91,"MH":2.86,"MK":1.4,"ML":5.51,"MM":2.1,"MP":2.32,"MR":4.63,"MU":1.44,"MV":1.56,"MW":3.59,"MX":1.89,"MZ":4.69,"NA":3.21,"NC":1.96,"NE":5.94,"NG":4.38,"NI":2.21,"NP":1.96,"NR":3.29,"OM":2.51,"PA":2.11,"PE":1.97,"PF":1.49,"PG":3.07,"PH":1.89,"PK":3.55,"PR":0.92,"PS":3.25,"PW":1.88,"QA":1.72,"RW":3.65,"SA":2.31,"SB":3.51,"SD":4.26,"SL":3.7,"SN":3.77,"SO":6.01,"SR":2.23,"SS":3.79,"ST":3.6,"SV":1.77,"SX":1.44,"SY":2.7,"SZ":2.72,"TC":1.45,"TD":6.03,"TG":4.12,"TJ":3.04,"TL":2.63,"TM":2.66,"TN":1.82,"TO":3.1,"TT":1.54,"TV":3.17,"TZ":4.54,"UG":4.17,"VC":1.76,"VE":2.08,"VG":1.05,"VI":1.97,"VU":3.57,"WS":3.8,"XK":1.54,"YE":4.5,"ZM":4.04,"ZW":3.67};
 const rates2023={"AI":1.36,"BL":0.8,"BQ":1.47,"CK":2.04,"EH":2.16,"FK":1.69,"MS":1.44,"NU":2.51,"PM":1.27,"SH":1.64,"TK":2.61,"WF":1.41};
 const level=2.1, cuts=[1,1.3,1.6,1.9,level,2.5,3,4,5,Infinity];
 const colors=['#783880','#ce3649','#f38040','#f8c64d','#fff0a3','#bee489','#56b66c','#32b9b6','#428bda','#2549a4'];
 const missing='#bbc2cb';
 const fmt=v=>v.toFixed(1);
 const rows=cuts.map((x,i)=>{
  const name=i===0?'< 1.0':i===9?'≥ 5.0':fmt(cuts[i-1])+' – < '+fmt(x);
  return {name,nameCs:name.replaceAll('.',','),color:colors[i]};
 });
 rows.push({name:'No data',nameCs:'Bez dat',color:missing});
 async function countries(){
  if(!window.json_countries?.features?.length)await new Promise(resolve=>window.rmEnsureCountriesData(resolve));
  return {type:'FeatureCollection',features:window.json_countries.features.map(({geometry,properties:p})=>{
   const code=String(p.code2||'').toUpperCase(),id=code.toLowerCase()||p.name.toLowerCase().replace(/[^a-z]+/g,'-').replace(/-$/,'');
   const rate=rates2025[code]??rates2024[code]??rates2023[code]??null;
   const year=rates2025[code]!=null?'2025':rates2024[code]!=null?'2024':rates2023[code]!=null?'2023':'—';
   return {type:'Feature',geometry,properties:{id,name:p.name,rate,year,value:rate==null?'—':rate.toFixed(2),delta:rate==null?'—':(rate>level?'+':'')+(rate-level).toFixed(2)}};
  })};
 }
 window.rmRegisterLayer({
  id:'81',key:'fertility',name:'Fertility',nameCs:'Úhrnná plodnost',priority:52,geometry:'polygon',
  selectionParam:'fertility',data:countries,minFeatures:195,background:false,outline:'#52616d',outlineWidth:.65,
  color:f=>f.properties.rate==null?missing:colors[cuts.findIndex(c=>f.properties.rate<c)],
  palette:colors,relief:f=>f.properties.rate==null?0:cuts.findIndex(c=>f.properties.rate<c)-5,
  legend:'note',legendRows:rows,legendTitle:'Children per woman',legendTitleCs:'Dětí na ženu',
  fields:[{key:'year',name:'Year',nameCs:'Rok'},{key:'value',name:'Children per woman',nameCs:'Dětí na ženu'},{key:'delta',name:'Difference from 2.1',nameCs:'Odchylka od 2,1'}],
  credit:'National statistics, Wikipedia, World Bank, OWID, UN'
 });
},{once:true});
