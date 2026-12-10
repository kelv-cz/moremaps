/* Earth globe options in v=: 38 clouds, 40 day/night. Rotation has its own URL state. */
(function(){
 'use strict';
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';}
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
 var fillId='55',records=new Map(),featureCodes=new WeakMap(),source=null,flagSource=null,ready=false,loading=null,revision=0,atlas=null,atlasWidth=0,atlasSource=null,atlasRevision=-1,entries=new Map(),button=null,frame=0;
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';}
 function ids(){return String(new URLSearchParams(location.search).get('v')||'').split('-').filter(Boolean);}
 function selected(){return earth()&&ids().includes('5');}
 function active(){return selected()&&ids().includes(fillId);}
 function code(value){var v=String(value||'').trim().toLowerCase();return /^[a-z0-9][a-z0-9_-]{0,40}$/.test(v)&&v!=='-99'&&v!=='null'?v:'';}
 function keys(p){return [p.id,p.s_id,p.code2,p.iso2,p.iso_a2,p.code,p.name].filter(x=>x!=null&&String(x).trim()).map(x=>String(x).trim().toLowerCase().replace(/^(country|flag)-/,''));}
 function invalidate(){revision++;var flat=window.layer_earth_2d;if(flat){flat._earthVectorRevision=(flat._earthVectorRevision||0)+1;flat._dirty=true;}entries.forEach(function(e,g){g.__rmGlobeTilesDirty=true;});schedule();}
 function loadImage(c){return new Promise(function(resolve){var img=new Image(),finished=false,timer;function done(value){if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(value);}function fail(){if(img.dataset.fallback){done(null);return;}img.dataset.fallback='1';img.src='/markers/flags/'+c+'.png';}img.onload=function(){if(img.naturalWidth&&img.naturalHeight)done(img);else fail();};img.onerror=fail;timer=setTimeout(()=>done(null),15000);img.src='/markers/flags/'+c+'.svg';});}
 function ensure(){
  var fs=window.json_countries?.features,flags=window.json_flags?.features;
  if(!fs?.length||!flags?.length)return;
  if(fs===source&&flags===flagSource&&(ready||loading))return;
  source=fs;flagSource=flags;ready=false;featureCodes=new WeakMap();
  var lookup=new Map(),known=new Set();
  flags.forEach(f=>{var p=f.properties||{},c=code(p.s_flags||p.flag||p.code2);if(c){known.add(c);keys(p).forEach(k=>{if(!lookup.has(k))lookup.set(k,c);});}});
  var needed=new Set();
  fs.forEach(f=>{var p=f.properties||{},direct=code(p.s_flags||p.flag),c=direct&&known.has(direct)?direct:keys(p).map(k=>lookup.get(k)).find(Boolean)||direct||code(p.code2||p.iso2||p.iso_a2);if(c){featureCodes.set(f,c);needed.add(c);}});
  var queue=Array.from(needed).filter(c=>!records.has(c)),cursor=0,current=fs,currentFlags=flags;
  async function worker(){while(cursor<queue.length){var c=queue[cursor++];records.set(c,await loadImage(c));}}
  loading=Promise.all(Array.from({length:Math.min(12,Math.max(1,queue.length))},worker)).then(function(){if(source!==current||flagSource!==currentFlags)return;loading=null;ready=true;invalidate();});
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
 function fillPath(ctx,feature,path,x0,y0,x1,y1,longitudeScale){var img=image(feature),w=x1-x0,h=y1-y0;if(!(w>0&&h>0))return false;
  ctx.save();ctx.clip(path,'evenodd');ctx.globalAlpha=1;
  if(img){var r=coverRect(x0,y0,x1,y1,img.naturalWidth,img.naturalHeight,longitudeScale);if(r)ctx.drawImage(img,r.x,r.y,r.w,r.h);}
  else{ctx.fillStyle='#b9b8ad';ctx.fillRect(x0,y0,w,h);}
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
 function drop(g,e){try{e.group.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();e.texture.dispose();g.__rmGlobeTilesDirty=true;}catch(_e){}entries.delete(g);}
 function syncGlobe(g){
  if(!g||!g._group||!g._renderer)return;
  var previous=entries.get(g),wanted=active()&&ready&&g._iconMode==='flags';
  if(previous&&previous.group!==g._group){drop(g,previous);previous=null;}
  if(!wanted){if(previous&&previous.mesh.visible){previous.mesh.visible=false;g.__rmGlobeTilesDirty=true;}return;}
  if(!window.THREE)return;
  // Reuse a single finished atlas; no rebuilding on pan, zoom or rotation.
  var max=g._renderer.capabilities?.maxTextureSize||4096,width=Math.min(max,innerWidth<800?4096:8192);
  if(!atlas||atlasSource!==source||atlasRevision!==revision||atlasWidth>max){atlas=makeAtlas(width);atlasWidth=width;atlasSource=source;atlasRevision=revision;}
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
  if(!button){button=document.createElement('button');button.type='button';button.className='rm-flag-fill-toggle';button.title='Fill countries with national flags';button.innerHTML='<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V4m0 1h7l3 2h6v10h-6l-3-2H4"/><path d="M5 10h14"/></svg><span>Fill</span>';button.style.cssText='display:inline-flex;align-items:center;justify-content:center;gap:3px;padding:3px 6px;border:0;border-radius:12px;background:#f4f1e8;color:#202020;font:inherit;font-size:11px;cursor:pointer;white-space:nowrap;';button.addEventListener('pointerdown',e=>e.stopPropagation());button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();toggle();});}
  // Keep the label itself untouched: the new button is an independent sibling.
  document.querySelectorAll('.rm-flag-fill-row').forEach(w=>{if(!w.contains(row))w.remove();});
  var parent=row.parentNode;if(!parent.classList.contains('rm-flag-fill-row')){var wrap=document.createElement('div');wrap.className='rm-flag-fill-row';wrap.style.cssText='display:flex;align-items:center;gap:5px;width:max-content;max-width:100%;';parent.insertBefore(wrap,row);wrap.appendChild(row);parent=wrap;}
  if(button.parentNode!==parent)parent.appendChild(button);
  parent.style.display=selected()?'flex':'contents';button.style.display=selected()?'inline-flex':'none';button.style.background=active()?'#a8e69a':'#f4f1e8';button.setAttribute('aria-pressed',String(active()));button.setAttribute('aria-label','Fill countries with national flags');button.title=active()&&!ready?'Loading flag fills…':'Fill countries with national flags';
 }
 var lastActive=false;
 function sync(){frame=0;installButton();var on=active();if(on)ensure();document.getElementById('map')?.classList.toggle('rm-flag-fill-active',on&&ready);if(on!==lastActive){lastActive=on;var flat=window.layer_earth_2d;if(flat){flat._earthVectorRevision=(flat._earthVectorRevision||0)+1;flat._dirty=true;}entries.forEach((e,g)=>g.__rmGlobeTilesDirty=true);}
  var map=window.map,globes=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter((g,i,a)=>g&&a.indexOf(g)===i&&map?.hasLayer(g));
  entries.forEach((e,g)=>{if(!globes.includes(g))drop(g,e);});globes.forEach(syncGlobe);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(sync);}
 window.rmEarthFlagFill={active:active,ready:()=>ready,revision:()=>revision,image:image,flagFeature:flagFeature,countryFeature:countryFeature,coverRect:coverRect,fillPath:fillPath,syncGlobe:syncGlobe,stats:()=>({ready:ready,loaded:Array.from(records.values()).filter(Boolean).length,missing:Array.from(records.values()).filter(x=>!x).length,atlasWidth:atlasWidth})};
 window.addEventListener('popstate',schedule);window.addEventListener('rm-earth-globe-options',schedule);document.addEventListener('change',schedule);window.addEventListener('resize',schedule);setInterval(schedule,500);schedule();
})();
