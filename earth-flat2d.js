/* Earth native Mercator view. Shared camera/input/tools and GPU tile scheduler;
   country/EEZ paths are rasterized into one GPU overlay, without Leaflet visuals. */
(function(){'use strict';
var D=Math.PI/180,MAX=85.0511287798066;
function merc(lat){return Math.log(Math.tan(Math.PI/4+Math.max(-MAX,Math.min(MAX,lat))*D/2))/D;}
function kind(){if((window.layer_eez_map&&map.hasLayer(layer_eez_map)))return 'eez';if((window.layer_capitals&&map.hasLayer(layer_capitals)))return 'capitals';if((window.layer_centroids_map&&map.hasLayer(layer_centroids_map)))return 'flags';if((window.layer_coaty_1&&map.hasLayer(layer_coaty_1)))return 'coats';if((window.layer_staty_1&&map.hasLayer(layer_staty_1)))return 'countries';return '';}
function markerKind(){return (window.rmEarthThematicActive?.())?'eez':kind();}
function earthLighting(){return{night:!!document.querySelector('.rm-day-night-row input')?.checked,clouds:!!document.querySelector('.rm-clouds-row input')?.checked};}
function applyEarthLighting(state){if(!state)return;[['.rm-day-night-row input',state.night],['.rm-clouds-row input',state.clouds]].forEach(function(pair){var el=document.querySelector(pair[0]);if(el&&el.checked!==!!pair[1]){el.checked=!!pair[1];el.dispatchEvent(new Event('change',{bubbles:true}));}});}
function data(k){return window[k==='eez'?'json_eez':k==='capitals'?'json_cities':k==='coats'?'json_coats':k==='flags'?'json_flags':'json_countries']?.features||[];}
function id(f){return String(f.properties.id||f.properties.name||'');}
function esc(s){return String(s||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]});}
function wanted(){return /^(|earth|countries|eez|flags|coats)$/.test(location.pathname.split('/')[1])&&!(window.layer_countries_globe&&map.hasLayer(layer_countries_globe))&&!(window.layer_eez_globe&&map.hasLayer(layer_eez_globe));}
function featureKind(f){if(data('eez').includes(f))return 'eez';if(data('capitals').includes(f))return 'capitals';if(data('coats').includes(f))return 'coats';if(data('flags').includes(f))return 'flags';return 'countries';}
function scheduleCityLabelLayout(scene,view){
 if(kind()!=='capitals'||!scene||!scene._container)return;
 var center=scene._flatCenter||{x:0,z:0},w=view?view.w:scene._container.clientWidth||0,h=view?view.h:scene._container.clientHeight||0;
 var key=[Math.round((scene._flatZoom||0)*1000),Math.round((center.x||0)*10000),Math.round((center.z||0)*10000),w,h,scene._markerStamp||'',(scene._markers||[]).length,String(scene._activeFeature&&scene._activeFeature.properties&&scene._activeFeature.properties.name||'')].join('|');
 if(scene.__rmCityLabelLayoutKey===key)return;
 scene.__rmCityLabelLayoutKey=key;clearTimeout(scene.__rmCityLabelLayoutTimer);
 scene.__rmCityLabelLayoutTimer=setTimeout(function(){scene.__rmCityLabelLayoutTimer=0;if(scene._container&&kind()==='capitals'&&scene.__rmCityLabelLayoutKey===key)layoutCityLabels(scene);},75);
}
function layoutCityLabels(scene){
 var container=scene&&scene._container;if(!container||kind()!=='capitals')return;
 var w=container.clientWidth||0,h=container.clientHeight||0;if(!w||!h)return;
 var items=[],origin=container.getBoundingClientRect();
 (scene._markers||[]).forEach(function(marker,index){
  if(!marker.classList.contains('rm-city-marker'))return;
  var icon=marker.querySelector('svg');
  if(!icon)return;
  var mr=icon.getBoundingClientRect();
  if(!mr.width||!mr.height)return;
  var size=Math.min(mr.width,mr.height),radius=size*18/64,cx=mr.left+mr.width/2-origin.left,cy=mr.top+mr.height/2-origin.top;
  if(cx+radius<0||cx-radius>w||cy+radius<0||cy-radius>h)return;
  var tip=marker.querySelector('.rm-city-label');
  if(!tip)return;
  var tr=tip.getBoundingClientRect();
  if(!tr.width||!tr.height)return;
  items.push({key:window.rmEarthCapitalLabelKey(marker.__rmFeature),name:marker.__rmFeature.properties.name,label:tip,x:cx,y:cy,tw:tr.width,th:tr.height,radius:radius,size:size,selected:marker.classList.contains('rm-earth-selected-label'),index:index});
 });
 window.rmEarthLayoutCapitalLabels(scene,items,w,h);
}window.rmEarthSurfaceDistance=function(a,b){var x=Math.atan(Math.sinh(-a.z*D)),y=Math.atan(Math.sinh(-b.z*D)),dl=(b.x-a.x)*D,q=Math.sin((y-x)/2)**2+Math.cos(x)*Math.cos(y)*Math.sin(dl/2)**2;return 6371*Math.acos(Math.max(-1,Math.min(1,1-2*q)));};
function selectedBase(){try{var ids=String(new URLSearchParams(location.search||'').get('v')||'').split('-');if(ids.includes('50'))return 'worldcover';if(ids.includes('49'))return 'koppen';if(ids.includes('48'))return 'soilgrids';if(ids.includes('47'))return 'openinframap';if(ids.includes('46'))return 'macrostrat';if(ids.includes('45'))return 'openfreemap';if(ids.includes('42'))return 'weather';if(ids.includes('41'))return 'hot';if(ids.includes('39'))return 'rail';if(ids.includes('32'))return 'photo';if(ids.includes('33'))return 'osm';if(ids.includes('34'))return 'night';if(ids.includes('35'))return 'dark';if(ids.includes('62'))return 'light';if(ids.includes('36'))return 'blank';if(ids.includes('31'))return 'physical';}catch(e){}return String(window.__rmCountriesBaseKey||window.__rmEarthBaseKey||'physical').toLowerCase();}
function weatherTime(){return new Date().toISOString().slice(0,13).replace(/[-T:]/g,'');}
function openFreeMap(scene,active){if(!active){if(scene._openFreeMapEl)scene._openFreeMapEl.style.display='none';return;}if(!scene._openFreeMapEl){var css=document.querySelector('link[data-rm-openfreemap-css]');if(!css){css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css';css.setAttribute('data-rm-openfreemap-css','');document.head.appendChild(css);}var el=document.createElement('div');el.className='rm-openfreemap-view';el.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:2;display:block;';['pointerdown','pointerup','mousedown','mouseup','wheel','dblclick','touchstart','touchmove','touchend','contextmenu'].forEach(function(type){el.addEventListener(type,function(e){e.stopPropagation();},{passive:type==='wheel'||type.indexOf('touch')===0});});scene._container.appendChild(el);scene._openFreeMapEl=el;var load=window.__rmOpenFreeMapLoad||(window.__rmOpenFreeMapLoad=import('https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs'));load.then(function(ml){if(!scene._container||scene._openFreeMapEl!==el||!el.isConnected||scene._openFreeMapMap)return;var lat=(2*Math.atan(Math.exp(-scene._flatCenter.z*D))-Math.PI/2)/D,m=new ml.Map({container:el,style:'https://tiles.openfreemap.org/styles/liberty',center:[scene._flatCenter.x,lat],zoom:scene._flatZoom,minZoom:0,maxZoom:20,attributionControl:{compact:true},maplibreLogo:true});scene._openFreeMapMap=m;m.on('move',function(){var c=m.getCenter();scene._flatCenter.set(c.lng,0,-merc(c.lat));scene._flatZoom=m.getZoom();scene._dirty=true;});m.on('moveend',function(){scene._projectMarkers();scene._syncUrl();});m.on('error',function(e){if(window.console&&console.warn)console.warn('OpenFreeMap failed to load',e.error||e);});}).catch(function(){if(scene._openFreeMapEl===el)el.style.display='none';});}
var wasHidden=scene._openFreeMapEl.style.display==='none';scene._openFreeMapEl.style.display='block';if(scene._openFreeMapMap){if(wasHidden)scene._openFreeMapMap.resize();var c=scene._openFreeMapMap.getCenter(),lat=(2*Math.atan(Math.exp(-scene._flatCenter.z*D))-Math.PI/2)/D;if(Math.abs(c.lng-scene._flatCenter.x)>1e-5||Math.abs(c.lat-lat)>1e-5||Math.abs(scene._openFreeMapMap.getZoom()-scene._flatZoom)>.01)scene._openFreeMapMap.jumpTo({center:[scene._flatCenter.x,lat],zoom:scene._flatZoom});}}
function openInfraMap(scene,active){if(!active){if(scene._openInfraMapEl)scene._openInfraMapEl.style.display='none';return;}if(!scene._openInfraMapEl){var css=document.querySelector('link[data-rm-openinframap-css]');if(!css){css=document.createElement('link');css.rel='stylesheet';css.href='https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.css';css.setAttribute('data-rm-openinframap-css','');document.head.appendChild(css);}var el=document.createElement('div');el.className='rm-openinframap-view';el.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:2;display:block;';['pointerdown','pointerup','mousedown','mouseup','wheel','dblclick','touchstart','touchmove','touchend','contextmenu'].forEach(function(type){el.addEventListener(type,function(e){e.stopPropagation();},{passive:type==='wheel'||type.indexOf('touch')===0});});scene._container.appendChild(el);scene._openInfraMapEl=el;var load=window.__rmOpenInfraMapLoad||(window.__rmOpenInfraMapLoad=import('https://unpkg.com/maplibre-gl@6.16.0/dist/maplibre-gl.mjs'));load.then(function(ml){if(!scene._container||scene._openInfraMapEl!==el||!el.isConnected||scene._openInfraMapMap)return;var lat=(2*Math.atan(Math.exp(-scene._flatCenter.z*D))-Math.PI/2)/D,style={version:8,sources:{basemap:{type:'vector',tiles:['https://openinframap.org/20250311/{z}/{x}/{y}.mvt'],maxzoom:15,attribution:'© OpenStreetMap'},power:{type:'vector',tiles:['https://openinframap.org/map/power/{z}/{x}/{y}.pbf'],maxzoom:17,attribution:'© OpenStreetMap contributors, OpenInfraMap'}},layers:[{id:'background',type:'background',paint:{'background-color':'#f4f1e8'}},{id:'water',type:'fill',source:'basemap','source-layer':'water',filter:['==','$type','Polygon'],paint:{'fill-color':'#c7dce5'}},{id:'waterway',type:'line',source:'basemap','source-layer':'water',filter:['==','kind','river'],paint:{'line-color':'#a6cbdc','line-width':['interpolate',['linear'],['zoom'],4,0.4,14,2]}},{id:'roads',type:'line',source:'basemap','source-layer':'roads',paint:{'line-color':'#d4d0c8','line-width':['interpolate',['linear'],['zoom'],4,0.2,14,2]}},{id:'power_lines',type:'line',source:'power','source-layer':'power_line',paint:{'line-color':['match',['get','voltage'],'0','#6b35a6','73500','#8e2d91','400000','#bf3635','220000','#d56a29','#d59b28'],'line-width':['interpolate',['linear'],['zoom'],3,0.7,12,1.6,17,3],'line-opacity':0.9}},{id:'power_substations',type:'fill',source:'power','source-layer':'power_substation',minzoom:10,paint:{'fill-color':'#cf992b','fill-opacity':0.45,'fill-outline-color':'#7e5a16'}},{id:'power_plants',type:'fill',source:'power','source-layer':'power_plant',minzoom:7,paint:{'fill-color':'#ba6954','fill-opacity':0.7,'fill-outline-color':'#63392e'}}]};var m=new ml.Map({container:el,style:style,center:[scene._flatCenter.x,lat],zoom:scene._flatZoom,minZoom:0,maxZoom:17,attributionControl:{compact:true},maplibreLogo:true});scene._openInfraMapMap=m;m.on('move',function(){var c=m.getCenter();scene._flatCenter.set(c.lng,0,-merc(c.lat));scene._flatZoom=m.getZoom();scene._dirty=true;});m.on('moveend',function(){scene._projectMarkers();scene._syncUrl();});m.on('error',function(e){if(window.console&&console.warn)console.warn('OpenInfraMap failed to load',e.error||e);});}).catch(function(){if(scene._openInfraMapEl===el)el.style.display='none';});}var wasHidden=scene._openInfraMapEl.style.display==='none';scene._openInfraMapEl.style.display='block';if(scene._openInfraMapMap){if(wasHidden)scene._openInfraMapMap.resize();var c=scene._openInfraMapMap.getCenter(),lat=(2*Math.atan(Math.exp(-scene._flatCenter.z*D))-Math.PI/2)/D;if(Math.abs(c.lng-scene._flatCenter.x)>1e-5||Math.abs(c.lat-lat)>1e-5||Math.abs(scene._openInfraMapMap.getZoom()-scene._flatZoom)>.01)scene._openInfraMapMap.jumpTo({center:[scene._flatCenter.x,lat],zoom:scene._flatZoom});}}function releaseVectorMaps(scene){['openFreeMap','openInfraMap'].forEach(function(key){var map=scene['_'+key+'Map'],el=scene['_'+key+'El'];scene['_'+key+'Map']=null;scene['_'+key+'El']=null;if(map)try{map.remove();}catch(e){}if(el)el.remove();});}
function provider(key){var base={/* Own colours and relief up to zoom 7, OpenTopoMap from zoom 8. */physical:{nativeZoom:17,url:function(z,x,y){return z<=7?'/tiles/earth/'+z+'/'+x+'/'+y+'.webp?v=20261230-1':'https://a.tile.opentopomap.org/'+z+'/'+x+'/'+y+'.png';},relief:function(z,x,y){return z<=7?'/tiles/earth_hs/'+z+'/'+x+'/'+y+'.webp?v=20261230-1':'';}},photo:{nativeZoom:19,url:function(z,x,y){return 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/'+z+'/'+y+'/'+x;}},osm:{nativeZoom:19,url:function(z,x,y){return z<=3?'/tiles/osmblank/'+z+'/'+x+'/'+y+'.png?v=20261205-coasts-round2-1':'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';}},light:{nativeZoom:19,filter:'grayscale(1) brightness(1.05)',url:function(z,x,y){return 'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';}},dark:{nativeZoom:19,filter:'invert(1) hue-rotate(180deg) brightness(.65) saturate(.6)',url:function(z,x,y){return 'https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';}},night:{nativeZoom:8,url:function(z,x,y){return '/tiles/nasanight/'+z+'/'+y+'/'+x+'.jpg';}},rail:{nativeZoom:19,url:function(z,x,y){return 'https://a.tiles.openrailwaymap.org/standard/'+z+'/'+x+'/'+y+'.png';}},hot:{nativeZoom:19,url:function(z,x,y){return 'https://a.tile.openstreetmap.fr/hot/'+z+'/'+x+'/'+y+'.png';}},weather:{nativeZoom:8,material:function(texture){return new THREE.MeshBasicMaterial({map:texture,transparent:true,opacity:.75,depthTest:false,depthWrite:false});},url:function(z,x,y){return 'https://weathermaps.weatherapi.com/tmp2m/tiles/'+weatherTime()+'/'+z+'/'+x+'/'+y+'.png';}},macrostrat:{nativeZoom:22,url:function(z,x,y){return 'https://tiles.macrostrat.org/carto/'+z+'/'+x+'/'+y+'.png';}},soilgrids:{nativeZoom:12,url:function(z,x,y){return window.rmSoilgridsWmsTileUrl(z,x,y);}},koppen:{nativeZoom:4,url:function(z,x,y){return '/tiles/koppen/'+z+'/'+x+'/'+y+'.png';}},worldcover:{nativeZoom:14,url:function(z,x,y){return window.rmWorldcoverTileUrl(z,x,y);}}};return base[key];}
function tileContext(scene,options,order){options=Object.assign({kind:'earth'},options||{});var group=new THREE.Group();scene._group.add(group);var c={_tiles:new Map(),_tileStamp:0,_tileActive:0,_tileZoom:null,_group:group,_ppu:scene._ppu.bind(scene),options:options,order:order};Object.defineProperties(c,{_container:{get:function(){if(!scene._container)return null;var src=scene._earthProjection?.view().source;return src?{clientWidth:src.w,clientHeight:src.h}:scene._container}},_flatZoom:{get:function(){return scene._flatZoom}},_flatCenter:{get:function(){return scene._earthProjection?.view().source||scene._flatCenter}},_dirty:{set:function(v){if(v)scene._dirty=true}}});return c;}
function disposeTiles(t){if(!t)return;t._tiles.forEach(function(v){if(v.image){v.image.onload=v.image.onerror=null;v.image.src='';}if(v.mesh){v.mesh.geometry.dispose();v.mesh.material.map.dispose();v.mesh.material.dispose();}});t._group.parent?.remove(t._group);t._tiles.clear();}
function paths(f){
 var g=f.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))return [];
 var polys=g.type==='Polygon'?[g.coordinates]:g.coordinates,cutMap=window.rmCountryDetailLOD?.cutSet(f),ringIndex=0;
 return polys.map(function(poly){
  // A separate stroke is needed only for tiled geometry with cut edges.
  var path=new Path2D(),stroke=cutMap?new Path2D():null,min=Infinity,max=-Infinity,top=Infinity,bottom=-Infinity,anchor=poly[0][0][0];
  for(var r=0;r<poly.length;r++){
   var ring=poly[r],cuts=cutMap?.get(ringIndex++),prev=anchor,lastLat=ring[0][1],prevY,open=false;
   for(var i=0;i<ring.length;i++){
    var c=ring[i],x=c[0],poleEdge=Math.abs(x-prev)>359&&Math.abs(c[1])>85&&Math.abs(lastLat)>85;
    if(!poleEdge){while(x-prev>180)x-=360;while(x-prev< -180)x+=360;}
    var y=-merc(c[1]);
    if(i)path.lineTo(x,y);else path.moveTo(x,y);
    if(stroke){
     if(!cuts?.size){if(i)stroke.lineTo(x,y);else stroke.moveTo(x,y);}
     else if(i){
      if(cuts.has(i-1))open=false;
      else{if(!open)stroke.moveTo(prev,prevY);stroke.lineTo(x,y);open=true;}
     }
    }
    prev=x;prevY=y;lastLat=c[1];
    min=Math.min(min,x);max=Math.max(max,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
   }
   path.closePath();if(stroke&&!cuts?.size)stroke.closePath();
  }
  return {path:path,stroke:stroke||path,min:min,max:max,top:top,bottom:bottom};
 });
}
// Lazily index the overview only. Detailed tiles keep their own hit order.
// Each bucket follows the original reverse feature, part and wrap order.
function overviewHit(scene,fs,ctx,v){
 var cache=scene._overviewHits;
 if(!cache||cache.features!==fs||cache.count!==fs.length||cache.paths!==scene._paths||cache.revision!==scene._earthVectorRevision){
  var cells=new Map();
  for(var i=fs.length-1;i>=0;i--){
   var f=fs[i],ps=scene._paths.get(f);
   if(!ps){ps=paths(f);scene._paths.set(f,ps);}
   for(var j=0;j<ps.length;j++){
    var part=ps[j],north=Math.max(-18,Math.floor(part.top/10)),south=Math.min(18,Math.floor(part.bottom/10));
    for(var dx=-360;dx<=360;dx+=360){
     // Include exact grid boundaries even after the floating-point wrap.
     var west=Math.max(-18,Math.floor((part.min+dx-1e-9)/10)),east=Math.min(18,Math.floor((part.max+dx+1e-9)/10));
     if(west>east)continue;
     var entry={feature:f,part:part,dx:dx};
     for(var row=north;row<=south;row++)for(var col=west;col<=east;col++){
      var key=row*40+col,list=cells.get(key);
      if(!list)cells.set(key,list=[]);
      list.push(entry);
     }
    }
   }
  }
  scene._overviewHits=cache={features:fs,count:fs.length,paths:scene._paths,revision:scene._earthVectorRevision,cells:cells};
 }
 var candidates=cache.cells.get(Math.floor(v.z/10)*40+Math.floor(v.x/10));
 if(candidates)for(var k=0;k<candidates.length;k++){
  var hit=candidates[k],p=hit.part,x=v.x-hit.dx;
  if(x>=p.min&&x<=p.max&&v.z>=p.top&&v.z<=p.bottom&&ctx.isPointInPath(p.path,x,v.z,'evenodd'))
   return window.rmCountryDetailLOD?.original(hit.feature)||hit.feature;
 }
 return null;
}
// Flags and coats of arms are drawn by the GPU: every picture sits in one
// atlas and all of them take a single draw call. Only the selected one is
// also a DOM marker, which keeps its highlight.
var iconImages=new Map(),iconLoads=0;
function iconKind(){var k=markerKind();return (k==='coats'||k==='flags')&&!window.rmEarthFlagFill?.on(k)?k:null;}
// The shared sheet is in world.js. Without it every icon has its own file.
var iconSheets={};
function iconSheet(k){
 return iconSheets[k]=iconSheets[k]||(window.rmIconSheet?window.rmIconSheet(k,function(){iconLoads++;var scene=window.layer_earth_2d;if(scene&&scene._container)scene._dirty=true;}):{done:true,items:null});
}
function iconSource(k,f,height){
 var name=String(f.properties[k==='flags'?'s_flags':'s_coats']||'').toLowerCase();if(!name)return null;
 var small=height<=60,sheet=small?iconSheet(k):iconSheets[k],at=sheet&&sheet.items&&sheet.items[name];
 if(small&&!sheet.done)return null;
 var image=small&&at?null:iconImage(k,name);
 if(image)return {image:image,x:0,y:0,w:image.naturalWidth,h:image.naturalHeight,width:image.naturalWidth,height:image.naturalHeight};
 return at?{image:sheet.image,x:at[0],y:at[1],w:at[2],h:at[3],width:at[4],height:at[5]}:null;
}
function iconImage(k,name){
 var url=rmIconUrl(k,name,'.png'),image=iconImages.get(url);
 if(!image){
  image=new Image();iconImages.set(url,image);
  image.onload=function(){iconLoads++;var scene=window.layer_earth_2d;if(scene&&scene._container)scene._dirty=true;};
  image.src=url;
 }
 return image.complete&&image.naturalWidth?image:null;
}
function disposeIcons(scene){var o=scene._icons;scene._icons=null;scene._iconHits=null;if(!o)return;clearTimeout(o.timer);o.texture?.dispose();o.mesh.geometry.dispose();o.mesh.material.dispose();disposeBorderSheet(o);}
function disposeBorderSheet(o){var s=o.borders;o.borders=null;if(!s)return;s.texture.dispose();s.mesh.geometry.dispose();s.mesh.material.dispose();}
// Country borders lie on the map under the flags and coats, so the GPU draws them first.
function bordersUnderIcons(){return !!iconKind()&&!window.rmEarthBorders.lifted();}
function drawBordersUnderIcons(scene,o){
 scene._drawBorders();
 var canvas=scene._bordersCanvas,s=o.borders,renderer=scene._renderer;
 if(!canvas||!canvas.width||!bordersUnderIcons()){disposeBorderSheet(o);return;}
 if(s&&(s.canvas!==canvas||s.width!==canvas.width||s.height!==canvas.height)){disposeBorderSheet(o);s=null;}
 if(!s){
  var texture=new THREE.CanvasTexture(canvas);texture.premultiplyAlpha=true;texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
  s=o.borders={canvas:canvas,width:canvas.width,height:canvas.height,texture:texture,version:canvas.__version,scene:new THREE.Scene(),mesh:new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,uniforms:{map:{value:texture}},
   vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'uniform sampler2D map;varying vec2 at;void main(){gl_FragColor=texture2D(map,at);}'}))};
  s.mesh.frustumCulled=false;s.scene.add(s.mesh);
 }else if(s.version!==canvas.__version){s.version=canvas.__version;s.texture.needsUpdate=true;}
 var clear=renderer.autoClear;renderer.autoClear=false;try{renderer.render(s.scene,scene._camera);}finally{renderer.autoClear=clear;}
}
function buildIconAtlas(o,k,fs,size,dpr){
 var items=[],limit=4096,width=1024,height=0,scale=1;
 fs.forEach(function(f,index){if(!f.geometry)return;var source=iconSource(k,f,size*dpr);if(source)items.push({f:f,index:index,source:source,x:f.geometry.coordinates[0],z:-merc(f.geometry.coordinates[1]),aspect:source.width/source.height});});
 function pack(){
  var x=2,y=2,row=0;
  items.forEach(function(i){i.h=Math.max(1,Math.round(Math.min(size*dpr,i.source.height)*scale));i.w=Math.max(1,Math.round(i.h*i.aspect));});
  items.slice().sort(function(a,b){return b.h-a.h;}).forEach(function(i){if(x+i.w+2>width){x=2;y+=row+2;row=0;}i.u=x;i.v=y;x+=i.w+2;row=Math.max(row,i.h);});
  height=y+row+2;
 }
 pack();while(height>width&&width<limit){width*=2;pack();}while(height>limit&&scale>.1){scale*=.8;pack();}
 var canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;var ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
 items.forEach(function(i){var s=i.source;ctx.drawImage(s.image,s.x,s.y,s.w,s.h,i.u,i.v,i.w,i.h);});
 o.texture?.dispose();var t=o.texture=new THREE.CanvasTexture(canvas);t.flipY=false;t.premultiplyAlpha=true;t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;
 o.items=items;o.mesh.material.uniforms.atlas.value=t;o.mesh.material.uniforms.atlasSize.value.set(width,height);
 var n=items.length,g=o.mesh.geometry,index=[];g.dispose();g=o.mesh.geometry=new THREE.BufferGeometry();
 for(var i=0;i<n;i++)index.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3);
 g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*12),3).setUsage(THREE.DynamicDrawUsage));
 g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(n*8),2).setUsage(THREE.DynamicDrawUsage));g.setIndex(index);
}
function drawIcons(scene){
 var k=iconKind(),renderer=scene._renderer;if(!k){if(scene._icons)disposeIcons(scene);return;}
 if(renderer.getContext().isContextLost())return;
 var o=scene._icons;
 if(!o){
  o=scene._icons={mesh:new THREE.Mesh(new THREE.BufferGeometry(),new THREE.ShaderMaterial({transparent:true,premultipliedAlpha:true,depthTest:false,depthWrite:false,uniforms:{atlas:{value:null},atlasSize:{value:new THREE.Vector2(1,1)},screen:{value:new THREE.Vector2(1,1)}},
   vertexShader:'uniform vec2 screen;uniform vec2 atlasSize;varying vec2 at;void main(){at=uv/atlasSize;gl_Position=vec4(position.x*2./screen.x-1.,1.-position.y*2./screen.y,0.,1.);}',
   fragmentShader:'uniform sampler2D atlas;varying vec2 at;void main(){gl_FragColor=texture2D(atlas,at);}'})),scene:new THREE.Scene(),items:[],built:0};
  o.mesh.frustumCulled=false;o.scene.add(o.mesh);
 }
 drawBordersUnderIcons(scene,o);
 var fs=data(k),size=window.rmEarthMarkerSize(k,Math.round(scene._flatZoom)),dpr=renderer.getPixelRatio(),key=[k,fs.length,size,dpr].join('|'),now=performance.now();
 // Pictures arrive one by one: collect them instead of rebuilding for each.
 if(o.key!==key||o.features!==fs||(o.loads!==iconLoads&&now-o.built>200)){o.key=key;o.features=fs;buildIconAtlas(o,k,fs,size,dpr);o.loads=iconLoads;o.built=now;}
 else if(o.loads!==iconLoads){clearTimeout(o.timer);o.timer=setTimeout(function(){if(scene._container)scene._dirty=true;},210);}
 var view=scene._earthProjection.view(),w=view.w,h=view.h,active=scene._activeFeature,hits=[],snap=function(n){return Math.round(n*dpr)/dpr;};
 // The selected icon stays here until its DOM marker can show the picture.
 var shown=active&&scene._markers.find(function(b){return b.__rmFeature&&b.querySelector('img')?.complete;});
 o.items.forEach(function(i){
  if(shown&&shown.__rmFeature===i.f)return;
  var q=scene._earthProjection.screen(i.x,i.z,view),left=snap(q.x-size*i.aspect/2),top=snap(q.y-size/2),right=left+size*i.aspect,bottom=top+size;
  if(right<0||left>w||bottom<0||top>h)return;
  hits.push({item:i,left:left,top:top,right:right,bottom:bottom,order:Math.round(q.y)});
 });
 hits.sort(function(a,b){return a.order-b.order||a.item.index-b.item.index;});
 scene._iconHits=hits;if(!hits.length)return;
 var g=o.mesh.geometry,P=g.attributes.position,U=g.attributes.uv;
 hits.forEach(function(q,n){
  var i=q.item,p=n*12,u=n*8;
  P.array.set([q.left,q.top,0,q.left,q.bottom,0,q.right,q.top,0,q.right,q.bottom,0],p);
  U.array.set([i.u,i.v,i.u,i.v+i.h,i.u+i.w,i.v,i.u+i.w,i.v+i.h],u);
 });
 P.needsUpdate=U.needsUpdate=true;g.setDrawRange(0,hits.length*6);o.mesh.material.uniforms.screen.value.set(w,h);
 var clear=renderer.autoClear;renderer.autoClear=false;try{renderer.render(o.scene,scene._camera);}finally{renderer.autoClear=clear;}
}
function iconAt(scene,e){
 var hits=scene._iconHits;if(!hits||!iconKind()||!e)return null;
 var r=scene._container.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 for(var n=hits.length-1;n>=0;n--){var q=hits[n];if(x>=q.left&&x<=q.right&&y>=q.top&&y<=q.bottom)return q.item.f;}
 return null;
}
rmRegisterSpaceFlat({key:'earth',group:'countries',title:'Earth',api:'rmEarthFlat',sphereName:'layer_countries_globe',resumeFromSphere:false,keepFilters:true,cx:0,cy:0,k:1,units:1,precision:9,minZoom:0,maxZoom:20,features:function(){return [];},isFlatWanted:wanted,
methods:{
_earthFitZoomLimit:function(){var base=selectedBase();return base==='physical'?17:base==='night'?9:base==='blank'?20:(base==='weather'?16:base==='openfreemap'?20:base==='macrostrat'?22:base==='soilgrids'?14:base==='koppen'?12:base==='worldcover'?14:19);},
refreshMarkers:function(){this._markers=[];},
_flatP3:function(f){var ll=this._activeFeature===f&&this._earthAnchor?this._earthAnchor:rmEarthFeatureCenter(f);return[ll.lng,merc(ll.lat),0];},
_projectMarkers:function(){var self=this,view=this._earthProjection.view(),w=view.w,h=view.h,citySize=window.rmEarthMarkerSize('capitals',Math.round(this._flatZoom));
 // Layout owns these inline positions. Keep the unrounded numbers so that
 // a horizontal pan, for example, needs no top or stacking order writes.
 function projectFootprint(lon,lat){return self._earthProjection.screen(lon,-merc(lat),view);}
 // Moving labels are painted. City outlines and the selected label stay HTML.
 // A layer with its own names hides the country names; their stored pictures must not come back.
 var covered=['countries','eez'].includes(markerKind())&&this._container.classList.contains('rm-marine-country-labels');
 var painter=this._labelPainter,paint=!covered&&this._earthProjection.moving()&&this._markers.length>1&&!(kind()==='capitals'&&this._flatZoom>=8);
 if(paint){
  if(!painter)painter=this._labelPainter=window.rmEarthLabelPainter(this._markerLayer);
  this._markers.forEach(function(b){if(b.__rmScreenDisplay===''&&!painter.has(b)&&!b.classList.contains('rm-earth-selected-label'))painter.add(b);});
  painter.begin(w,h);
 }else if(painter)painter.end();
 if(!paint&&!covered&&this._markers.length>1){
  if(!painter)painter=this._labelPainter=window.rmEarthLabelPainter(this._markerLayer);
  painter.prepare(function(){return self._markers.filter(function(b){return b.__rmScreenDisplay===''&&!b.classList.contains('rm-earth-selected-label');});});
 }
 var moved=[];
 for(var i=0;i<this._markers.length;i++){
  var b=this._markers[i],city=b.__rmCitySize!==undefined;
  if(paint&&painter.has(b)){var at=self._earthProjection.screen(b.__rmP3[0],-b.__rmP3[1],view);if(at.x>-200&&at.x<w+200&&at.y>-100&&at.y<h+100)moved.push([b,at.x,at.y]);continue;}
  // Off-screen labels wait too; one that comes into view is placed as usual.
  if(paint&&b.__rmScreenDisplay==='none'){var far=self._earthProjection.screen(b.__rmP3[0],-b.__rmP3[1],view);if(far.x<-150||far.x>w+150||far.y<-80||far.y>h+80)continue;}
  if(city&&b.__rmCitySize!==citySize){
   b.__rmCitySize=citySize;
   window.rmEarthResizeCapitalSymbol(b.querySelector('svg'),citySize);
   var slot=self._capitalLabelSlots?.get(window.rmEarthCapitalLabelKey(b.__rmFeature));
   if(slot!==undefined)window.rmEarthCapitalLabelAnchor(b.querySelector('.rm-city-label'),slot,citySize);
  }
  var q=b.__rmP3,pt=self._earthProjection.screen(q[0],-q[1],view),x=pt.x,y=pt.y;
  if(b.__rmScreenX!==x){b.style.left=x+'px';b.__rmScreenX=x;}
  if(b.__rmScreenY!==y){b.style.top=y+'px';b.__rmScreenY=y;}
  var order=b.classList.contains('rm-earth-selected-label')?100000:Math.round(y);
  if(b.__rmScreenOrder!==order){b.style.zIndex=String(order);b.__rmScreenOrder=order;}
  var footprint=city?window.rmEarthCapitalFootprints?.draw(b,b.__rmFeature,self._flatZoom,self._flatZoom,citySize,pt,w,h,projectFootprint,null,!!self._activeFeature&&window.rmObjectSelection.matches(b.__rmFeature,self._activeFeature,{key:id,name:true})):null;
  var display=footprint===false||(footprint!==true&&(x< -500||x>w+500||y< -500||y>h+500))?'none':'';
  if(b.__rmScreenDisplay!==display){b.style.display=display;b.__rmScreenDisplay=display;}
 }
 moved.sort(function(a,b){return Math.round(a[2])-Math.round(b[2]);}).forEach(function(m){painter.draw(m[0],m[1],m[2]);});
 ['_locateEl','_pointEl'].forEach(function(k){var b=self[k];if(!b)return;if(k==='_locateEl'){b.style.transform='translate(-50%,-50%)';b.style.zIndex='100001';}var q=b.__rmP3,pt=self._earthProjection.screen(q[0],-q[1],view);b.style.left=pt.x+'px';b.style.top=pt.y+'px';});if(kind()==='capitals'&&!paint)scheduleCityLabelLayout(this,view);},
_restorePopupSoon:function(){var self=this;window.rmScheduleDetailRestore(this,'earth',function(){if(window.rmEarthThematicActive?.())return [];var k=kind(),ids=window.RMRouteIdentity.ids(new URLSearchParams(location.search).get('v')),want=ids.includes('3')?'eez':ids.includes('4')?'capitals':ids.includes('5')?'flags':ids.includes('6')?'coats':'countries';return k===want?data(k):[];},function(f){var k=kind();return window.rmSlugForFeature&&rmSlugForFeature(k==='capitals'?'countries':k,f.properties);},function(f){self.openFeature(f,kind(),null,true);},180);},
_setActiveFeature:function(f){window.rmObjectSelection.set(this,f);this._dirty=true;},
openFeature:function(f,k,ll,restoring){this._earthKind=k||featureKind(f);this._earthAnchor=ll||rmEarthFeatureCenter(f);this._showFeaturePopup(f,0,0,restoring);},
_showFeaturePopup:function(f,x,y,restoring){if(!f)return;window.rmEarthSatellites?.close();this._closePopup();this._setActiveFeature(f);var k=this._earthKind||featureKind(f);if((k==='countries'||k==='eez')&&!this._markers.some(function(b){return b.classList.contains(k==='eez'?'rm-eez-base-label':'rm-countries-base-label')&&window.rmObjectSelection.matches(b.__rmFeature,f,{key:id,name:true});})){this._rebuildEarthMarkers();this._projectMarkers();}else if(iconKind())this._markerStamp=null;var p=f.properties||{},q=Object.assign({},p,{__rm_nav:'countries'}),html;if(k==='countries'||k==='eez')html=rmCountryPopupHtml(p,k==='eez',true);else {q.type=k==='capitals'?'capital':k==='coats'?'coat':'flag';if(k==='flags'||k==='coats'){var icon=String(p[k==='coats'?'s_coats':'s_flags']||p.code2||'').toLowerCase();q.img='markers/'+k+'/'+icon+'.svg';}html=rmUniversalPopupHtml(q);}var self=this,card=window.rmCreateDetailPopup(this,html,function(){self._closePopupToBase();}),pop=card.root,body=card.body;if(!(k==='eez'&&/^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String(p.name||''))))window.rmObjectNavigation.ensureArrows(pop,pop.querySelector('.rm-pop')||body,function(dir){self.navFrom(id(f),dir);});
// Country detail cards share existing content/lightbox setup and native compact placement.
this._positionPopup(pop,0,0);document.title=String(p.name||'')+' - Earth - More Maps';window.rmUiOnPopupOpen?.(pop,null,this);var slug=window.rmSlugForFeature?rmSlugForFeature(k==='capitals'?'countries':k,p):String(p.name).toLowerCase().replace(/[^a-z0-9]+/g,'-');if(!restoring)window.RMRouteIdentity.writeDetail('earth',slug);this._dirty=true;if(kind()==='capitals')scheduleCityLabelLayout(this);},
_closePopupToBase:function(){if(window.rmEarthThematicPopupClose?.(this))return;if(!this._popup)return;this._closePopup();document.title='Earth - More Maps';window.RMRouteIdentity.writeDetail('earth','',null,{close:true});if(kind()==='capitals')scheduleCityLabelLayout(this);},
_positionPopup:function(pop,x,y){if(pop.classList.contains('rm-stars3d-coords')){pop.style.left=x+'px';pop.style.top=y+'px';pop.style.transform='translate(-50%,calc(-100% - 18px))';pop.style.width=Math.min(320,this._container.clientWidth-24)+'px';return;}if(!window.rmUniversePopupLayout?.(this,pop)){document.querySelector('.rm-native-popup-collapsed')?.classList.remove('rm-native-popup-collapsed');pop.style.left='auto';pop.style.right='10px';pop.style.top='56px';pop.style.transform='none';pop.style.width='400px';pop.style.maxHeight=(this._container.clientHeight-80)+'px';pop.style.overflowY='auto';}},
_compactPopupBottomLimit:function(){var panel=document.querySelector('.rm-countries-overlay-control .mm-control-layers-list'),r=panel?.getBoundingClientRect();if(r&&r.width&&r.left<this._container.clientWidth/2+170&&r.right>this._container.clientWidth/2-170){var c=panel.closest('.mm-control-layers');if(this._container.clientHeight<600){if(c.__rmSetCollapsed)c.__rmSetCollapsed(true);return Infinity;}return r.top-30;}return Infinity;},
navFrom:function(current,dir){var k=this._earthKind||kind(),fs=data(k).filter(f=>f.geometry&&!(k==='eez'&&/^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String(f.properties?.name||''))));
if(k==='countries'||k==='eez')fs=rmSortCountryNav(fs,k==='eez');
else fs.sort(function(a,b){return String(a.properties.name).localeCompare(String(b.properties.name))});
var n=fs.findIndex(f=>id(f)===String(current)||String(window.rmCountriesNavData?.pickId?.(f.properties)||'')===String(current));if(n<0)return;var f=fs[window.rmObjectNavigation.index(n,fs.length,dir)],ll=rmEarthFeatureCenter(f);var polygon=k==='countries'||k==='eez';if(!polygon&&ll)window.rmObjectNavigation.centerFlat(this,Number(ll.lng),-merc(Number(ll.lat)));this.openFeature(f,k,ll);if(polygon&&window.rmFitEarthArrowPolygon)window.rmFitEarthArrowPolygon(this,f);else {if(ll)window.rmObjectNavigation.centerFlat(this,Number(ll.lng),-merc(Number(ll.lat)),this._popup);this._syncUrl();}},
locateToggle:function(){if(this._locateEl){this.locateClear();return false;}var self=this;navigator.geolocation.getCurrentPosition(function(p){if(!self._container)return;var ll={lat:p.coords.latitude,lng:p.coords.longitude};self._flatCenter.set(ll.lng,0,-merc(ll.lat));self._flatZoom=6;var el=document.createElement('div');el.className='rm-stars3d-locate';el.__rmP3=[ll.lng,merc(ll.lat),0];self._markerLayer.appendChild(el);self._locateEl=el;self._dirty=true;self._syncUrl();},function(){window.lc?._cleanClasses?.();});return true;},

_initEarthLight:function(){this._nightTiles=null;this._cloudMesh=null;this._cloudTexture=null;},
_updateEarthLight:function(){var self=this,on=!!window.rmEarthGlobeOptions?.get(40),sun=window.rmEarthSolarDirection?.(new Date())||{x:1,y:0,z:0};this._earthSun=sun;if(on&&!this._nightTiles){var opt=provider('night');opt.material=function(texture,t){var m=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{map:{value:texture},sun:{value:new THREE.Vector3(sun.x,sun.y,sun.z)},origin:{value:new THREE.Vector2(-180+(t.x+.5)*t.size,-180+(t.y+.5)*t.size)}},vertexShader:'varying vec2 tex;varying vec2 geo;uniform vec2 origin;void main(){tex=uv;geo=vec2(position.x,-position.y)+origin;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'precision highp float;uniform sampler2D map;uniform vec3 sun;varying vec2 tex;varying vec2 geo;void main(){float lon=radians(geo.x),m=radians(-geo.y),lat=atan((exp(m)-exp(-m))*.5);float d=dot(vec3(cos(lat)*cos(lon),sin(lat),-cos(lat)*sin(lon)),sun);float n=1.-smoothstep(-.1,.1,d),lights=1.-smoothstep(-.1,-.01,d);float twilightProgress=clamp(-d/0.309017,0.0,1.0);float twilightWarmToBlue=smoothstep(0.22,0.44,twilightProgress);float twilightBlueToViolet=smoothstep(0.56,0.78,twilightProgress);float twilightFade=smoothstep(0.0,0.10,twilightProgress)*(1.0-smoothstep(0.88,1.0,twilightProgress));vec3 twilightColor=mix(mix(vec3(0.22,0.105,0.045),vec3(0.035,0.085,0.18),twilightWarmToBlue),vec3(0.06,0.04,0.14),twilightBlueToViolet);vec3 c=texture2D(map,tex).rgb;float lum=dot(c,vec3(.2126,.7152,.0722));c*=pow(max(0.,(lum-.12)/.88),.75)/max(lum,.0001)*lights;vec3 nightColor=min(vec3(1.),vec3(dot(c,vec3(.393,.769,.189)),dot(c,vec3(.349,.686,.168)),dot(c,vec3(.272,.534,.131))));nightColor=mix(nightColor,twilightColor,.28*twilightFade);gl_FragColor=vec4(nightColor,.97*n);}'});m.map=texture;return m;};this._nightTiles=tileContext(this,opt,40);this._tileContexts.push(this._nightTiles);}if(this._nightTiles){this._nightTiles._group.visible=on;this._nightTiles._tiles.forEach(function(t){if(t.mesh)t.mesh.material.uniforms.sun.value.set(sun.x,sun.y,sun.z);});}
var image=window.rmEarthCloudImage,cloudOn=!!window.rmEarthGlobeOptions?.get(38);if(cloudOn&&image&&this._cloudImage!==image){this._cloudImage=image;if(this._cloudTexture)this._cloudTexture.dispose();this._cloudTexture=new THREE.Texture(image);this._cloudTexture.wrapS=THREE.RepeatWrapping;this._cloudTexture.needsUpdate=true;this._cloudTexture.minFilter=THREE.LinearFilter;this._cloudTexture.generateMipmaps=false;if(!this._cloudMesh){var material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{cloudMap:{value:this._cloudTexture},sun:{value:new THREE.Vector3(sun.x,sun.y,sun.z)},night:{value:on?1:0},origin:{value:new THREE.Vector2(this._flatCenter.x,0)}},vertexShader:'uniform vec2 origin;varying vec2 geo;void main(){geo=vec2(position.x,-position.y)+origin;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'precision highp float;uniform sampler2D cloudMap;uniform vec3 sun;uniform float night;varying vec2 geo;void main(){float lon=radians(geo.x),m=radians(-geo.y),lat=atan((exp(m)-exp(-m))*.5);vec4 c=texture2D(cloudMap,vec2((geo.x+180.)/360.,(degrees(lat)+90.)/180.));float light=mix(1.,smoothstep(-.1,.1,dot(vec3(cos(lat)*cos(lon),sin(lat),-cos(lat)*sin(lon)),sun)),night);gl_FragColor=vec4(c.rgb*(.06+.94*light),c.a*(.96-.16*light));}'});this._cloudMesh=new THREE.Mesh(new THREE.PlaneGeometry(360,360),material);this._cloudCoverage=0;this._cloudMesh.position.x=this._flatCenter.x;this._cloudMesh.rotation.x=-Math.PI/2;this._cloudMesh.renderOrder=60;this._group.add(this._cloudMesh);}else this._cloudMesh.material.uniforms.cloudMap.value=this._cloudTexture;}
if(this._cloudMesh)this._cloudMesh.visible=!!(cloudOn&&image);if(this._cloudMesh&&cloudOn&&image){var span=(this._container.clientWidth||1)/this._ppu(),width=(Math.ceil(span/360)+2)*360;if(this._cloudCoverage!==width){var previous=this._cloudMesh.geometry;this._cloudMesh.geometry=new THREE.PlaneGeometry(width,360);this._cloudCoverage=width;previous.dispose();}this._cloudMesh.position.x=this._flatCenter.x;this._cloudMesh.material.uniforms.origin.value.x=this._flatCenter.x;this._cloudMesh.visible=cloudOn;this._cloudMesh.material.uniforms.sun.value.set(sun.x,sun.y,sun.z);this._cloudMesh.material.uniforms.night.value=on?1:0;}},
_drawEarth:function(){var view=this._earthProjection?.view(),source=view?.source,center=source||this._flatCenter,canvas=this._vectorCanvas,ratio=source?view.ratio:Math.min(devicePixelRatio||1,2),w=source?source.w:this._container.clientWidth,h=source?source.h:this._container.clientHeight,p=this._ppu(),self=this,k=kind(),blank=this._earthBase==='blank',selected=this._activeFeature,fs=k==='eez'?data('eez'):data('countries');
var lod=k==='countries'||k==='eez'?window.rmCountryDetailLOD?.flat(this,k==='eez'?window.json_eez:window.json_countries):null,borders=window.rmEarthBorders.on();
// Other layers get the same detailed borders, drawn above them in _drawBorders.
var bordersData=lod||k==='countries'||k==='eez'?null:borders&&window.rmCountryDetailLOD?window.rmCountryDetailLOD.flat(this,window.json_countries):(window.rmCountryDetailLOD?.cancel(this),null);
if(this.__rmBordersData!==bordersData){this.__rmBordersData=bordersData;this._paths.clear();}
if(this.__rmCountryLODData!==lod){this.__rmCountryLODData=lod;this._paths.clear();this._overviewHits=null;}
if(lod)fs=lod.features;
var hover=lod?window.rmCountryDetailLOD.feature(lod,this._hoverFeature):this._hoverFeature;
// Tile arrivals and lighting updates do not change the vector overlay.
var countries=window.json_countries?.features,eez=window.json_eez?.features,flagFill=window.rmEarthFlagFill?.on(k)&&window.rmEarthFlagFill?.ready();
var selectedPolygon=flagFill&&selected?window.rmEarthFlagFill.countryFeature(selected.properties):lod?window.rmCountryDetailLOD.feature(lod,selected):selected;
var frame=[w,h,ratio,p,center.x,center.z,k,blank,selected,hover,lod,countries,countries?.length,eez,eez?.length,this._earthVectorRevision||0,flagFill,window.rmEarthFlagFill?.revision()||0,borders];
if(this._earthVectorFrame&&frame.every(function(v,i){return v===self._earthVectorFrame[i];}))return;
 // Same rule as the registered layers: while the camera moves, keep the
 // existing geographic texture as long as it covers the view. Repaint it
 // when the view leaves it, its content changes, or the camera settles.
 var cx=center.x,cz=center.z,cache=this._flagPaintCache,osm=!!lod?.__rmOSMTiled,active=this._earthProjection.moving(),pan=flagFill||osm||!!source;
 if(cache&&frame.every(function(v,i){return i<6||v===cache.frame[i]||(active&&i===10);})){
  // How far the view reaches beyond the texture, as a share of its size.
  var beyond=Math.max(Math.abs(cx-cache.cx)*2+(w/p-cache.w/cache.p),0)*p/w,below=Math.max(Math.abs(cz-cache.cz)*2+(h/p-cache.h/cache.p),0)*p/h;
  var outside=Math.max(beyond,below),scale=p/cache.p,exact=pan&&outside<1e-6&&scale===1&&ratio<=cache.ratio*1.001&&lod===cache.frame[10];
  if(exact||(active&&outside<=cache.slack+1e-6&&scale>.45&&scale<2.3)){
   this._vectorStale=!exact;this._earthVectorFrame=exact?frame:null;
   if(flagFill)this.__rmFlagPanCacheHits=(this.__rmFlagPanCacheHits||0)+1;return;
  }
 }
 var slack=0;
 if(active||pan){
  var area=this._earthProjection.padded({x:cx,z:cz,width:w/p,height:h/p,w:w,h:h},ratio,active&&cache&&p<cache.p);
  // Dense borders may exceed the detail budget beyond the view. Then let a
  // moving view run slightly past the texture instead of repainting per frame.
  if(osm&&!window.rmCountryDetailLOD.canPaintFlat(this,lod,area.rect.w,area.rect.h))slack=.28;
  else if(active||area.ratio>=ratio*.999){
   center=area.rect;cx=center.x;cz=center.z;w=source?center.w:Math.ceil(center.w);h=source?center.h:Math.ceil(center.h);ratio=area.ratio;
  }
  if(flagFill)this.__rmFlagPaints=(this.__rmFlagPaints||0)+1;
 }
 this._vectorStale=active&&(!pan||ratio<frame[2]*.999);
 this._flagPaintCache={frame:frame,cx:cx,cz:cz,w:w,h:h,p:p,ratio:ratio,slack:slack};

// The registered layers have their own canvas. An empty country overlay
// should not allocate, clear and upload a transparent texture on every zoom.
var fill=k==='countries'||k==='eez',outlines=fill||flagFill||!!hover;
if(!outlines){this._vectorMesh.visible=false;this._earthVectorFrame=frame;return;}
if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}var ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);ctx.save();ctx.setTransform(p*ratio,0,0,p*ratio,(w/2-center.x*p)*ratio,(h/2-center.z*p)*ratio);ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();
if(flagFill){
 // The filled countries are drawn once, in ordinary memory instead of the
 // graphics card. A click or hover only adds its outline above them.
 var layer=this._fillLayer||(this._fillLayer=document.createElement('canvas')),fillKey=[canvas.width,canvas.height,p,ratio,center.x,center.z,window.rmEarthFlagFill.revision(),this._earthVectorRevision||0,countries,borders];
 if(!this._fillKey||!fillKey.every(function(v,i){return v===self._fillKey[i];})){
  this._fillKey=fillKey;layer.width=canvas.width;layer.height=canvas.height;
  var lx=layer.getContext('2d',{willReadFrequently:true});lx.lineJoin='round';lx.strokeStyle='#808080';
  lx.setTransform(p*ratio,0,0,p*ratio,(w/2-center.x*p)*ratio,(h/2-center.z*p)*ratio);lx.beginPath();lx.rect(-180,-180,360,360);lx.clip();
  fs.forEach(function(f){
   var ps=self._paths.get(f);if(!ps){ps=paths(f);self._paths.set(f,ps);}
   ps.forEach(function(item){
    if((item.bottom-center.z)*p+h/2<0||(item.top-center.z)*p+h/2>h)return;
    [-360,0,360].forEach(function(offset){
     if((item.max+offset-center.x)*p+w/2<0||(item.min+offset-center.x)*p+w/2>w)return;
     lx.setTransform(p*ratio,0,0,p*ratio,(w/2+(offset-center.x)*p)*ratio,(h/2-center.z*p)*ratio);
     window.rmEarthFlagFill.fillPath(lx,f,item.path,item.min,item.top,item.max,item.bottom,1);
     if(borders){lx.strokeStyle='#808080';lx.lineWidth=1/p;lx.stroke(item.stroke||item.path);}
    });
   });
  });
 }
 ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(layer,0,0);
}else if(this._fillLayer){this._fillLayer.width=1;this._fillLayer=this._fillKey=null;}
if(outlines){(fill||flagFill?fs.slice():[hover]).sort(function(a,b){return (a===selectedPolygon?2:a===hover?1:0)-(b===selectedPolygon?2:b===hover?1:0);}).forEach(function(f){var ps=self._paths.get(f);if(!ps){ps=paths(f);self._paths.set(f,ps);}
 if(osm&&f===selectedPolygon&&!blank){
  var clip=new Path2D(),stroke=new Path2D(),has=false;
  ps.forEach(function(item){[-360,0,360].forEach(function(offset){
   if((item.max+offset-cx)*p+w/2<0||(item.min+offset-cx)*p+w/2>w||(item.bottom-cz)*p+h/2<0||(item.top-cz)*p+h/2>h)return;
   var shift=new DOMMatrix().translate(offset,0);clip.addPath(item.path,shift);stroke.addPath(item.stroke||item.path,shift);has=true;
  });});
  if(has){ctx.save();ctx.setTransform(p*ratio,0,0,p*ratio,(w/2-cx*p)*ratio,(h/2-cz*p)*ratio);ctx.clip(clip,'evenodd');window.rmEarthStrokeActiveArea(ctx,function(){ctx.stroke(stroke);},1/p);ctx.restore();}
  return;
 }
 ps.forEach(function(item){if((item.bottom-center.z)*p+h/2<0||(item.top-center.z)*p+h/2>h)return;[-360,0,360].forEach(function(offset){if((item.max+offset-center.x)*p+w/2<0||(item.min+offset-center.x)*p+w/2>w)return;ctx.setTransform(p*ratio,0,0,p*ratio,(w/2+(offset-center.x)*p)*ratio,(h/2-center.z*p)*ratio);var active=selectedPolygon===f,isHover=hover===f,edgeStyle=!blank&&(k==='countries'||k==='eez');ctx.globalAlpha=1;ctx.lineJoin='round';if(flagFill&&!active&&!isHover)return;if(fill&&!edgeStyle){ctx.fillStyle=active?'#ffff00':rmSolidColorFromFeature(f,'color');ctx.globalAlpha=blank?1:.5;ctx.fill(item.path,'evenodd');}if(active&&flagFill){ctx.save();ctx.clip(item.path,'evenodd');window.rmEarthStrokeActiveArea(ctx,function(){ctx.stroke(item.stroke||item.path);},1/p);ctx.restore();}else if(active&&fill&&blank){/* Solid yellow fill, no boundary stroke on Blank. */}else if(active&&fill){ctx.save();ctx.clip(item.path,'evenodd');window.rmEarthStrokeActiveArea(ctx,function(){ctx.stroke(item.stroke||item.path);},1/p);ctx.restore();}else if(edgeStyle){ctx.save();ctx.globalAlpha=.8;ctx.clip(item.path,'evenodd');ctx.strokeStyle=rmSolidColorFromFeature(f,'color');ctx.lineWidth=8/p;ctx.stroke(item.stroke||item.path);ctx.restore();if(borders||k==='eez'){ctx.save();ctx.globalAlpha=1;ctx.strokeStyle='#808080';ctx.lineWidth=1/p;ctx.stroke(item.stroke||item.path);ctx.restore();}}else if(borders||isHover){ctx.globalAlpha=k==='eez'&&!active&&!isHover?0:1;ctx.strokeStyle=isHover?'#FFC107':'#808080';ctx.lineWidth=(isHover?5:1)/p;ctx.stroke(item.stroke||item.path);}});});});}if(k==='eez')this._drawCountryOutlines(ctx,p,ratio,w,h,center);ctx.restore();ctx.globalAlpha=1;this._vectorTexture.needsUpdate=true;this._vectorMesh.visible=true;this._vectorMesh.position.set(center.x,0,center.z);this._vectorMesh.scale.set(w/p,h/p,1);this._earthVectorFrame=frame;},
_borderFeatures:function(){var lod=this.__rmCountryLODData;return this.__rmBordersData?.features||lod?.__rmLand?.features||(kind()==='countries'?lod?.features:null)||window.json_countries?.features;},
_drawCountryOutlines:function(ctx,p,ratio,w,h,center=this._flatCenter,photoBorders=false){
  if(!window.rmEarthBorders.on())return;
  // Reuse country Path2D geometry; one noninteractive stroke over EEZ fills.
  var self=this,outline=new Path2D(),shifts=new Map();
  (this._borderFeatures()||data('countries')).forEach(function(f){var ps=self._paths.get(f);if(!ps){ps=paths(f);self._paths.set(f,ps);}ps.forEach(function(item){if((item.bottom-center.z)*p+h/2<0||(item.top-center.z)*p+h/2>h)return;[-360,0,360].forEach(function(offset){if((item.max+offset-center.x)*p+w/2<0||(item.min+offset-center.x)*p+w/2>w)return;if(!shifts.has(offset))shifts.set(offset,new DOMMatrix().translate(offset,0));outline.addPath(item.stroke||item.path,shifts.get(offset));});});});
  ctx.setTransform(p*ratio,0,0,p*ratio,(w/2-center.x*p)*ratio,(h/2-center.z*p)*ratio);ctx.globalAlpha=1;ctx.strokeStyle=photoBorders?'#fff':'#808080';ctx.lineWidth=(photoBorders?2:1)/p;ctx.lineJoin='round';ctx.stroke(outline);
},
// One canvas with the borders for every layer except Countries and Economic
// Zones, which have them in their own drawing.
_drawBorders:function(){
 var k=kind(),place=window.rmEarthBorders.place(),canvas=this._bordersCanvas,self=this;
 if(!window.rmEarthBorders.on()||!place||!window.rmEarthBorders.lifted()&&((k==='countries'||k==='eez')&&!window.RMLayers?.activeEntry()||window.rmEarthFlagFill?.on(k)&&window.rmEarthFlagFill.ready())){
  if(canvas){canvas.remove();this._bordersCanvas=null;}return;
 }
 if(!canvas){
  canvas=this._bordersCanvas=document.createElement('canvas');canvas.className='rm-earth-borders';canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
 }
 var under=bordersUnderIcons()?'hidden':'';if(canvas.style.visibility!==under)canvas.style.visibility=under;
 var layers=this._container.querySelectorAll(':scope>canvas[data-rm-vector-layer]'),first=layers[0],last=layers[layers.length-1];
 if(place==='below'&&first){if(canvas.nextElementSibling!==first)this._container.insertBefore(canvas,first);}
 else if(canvas.parentNode!==this._container||last&&last.compareDocumentPosition(canvas)&2){if(last)last.after(canvas);else this._container.appendChild(canvas);}
 var projection=this._earthProjection,view=projection.view(),ctx=canvas.getContext('2d'),ratio=Math.min(devicePixelRatio||1,2),p=this._ppu();
 var width=Math.round(view.w*ratio),height=Math.round(view.h*ratio),source=this._borderFeatures();
 if(!width||!height)return;
 var photoBorders=['national-plants','national-animals','landmarks','leaders'].some(key=>window.RMLayers?.isActive(key));
 var key=[width,height,view.x,view.z,p,projection.revision,source,source?.length,photoBorders];
 if(canvas.__key&&key.every(function(v,i){return v===canvas.__key[i];})&&!projection.pending(ctx))return;
 canvas.__key=key;canvas.__version=(canvas.__version||0)+1;/* The picture under the icons follows. */if(under)this._dirty=true;
 if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
 projection.paint(ctx,function(ctx,w,h,r,x,z){
  ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-x*p)*r,(h/2-z*p)*r);ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();
  self._drawCountryOutlines(ctx,p,r,w,h,{x:x,z:z},photoBorders);ctx.restore();
 },[source,source?.length,photoBorders]);
},
_rebuildEarthMarkers:function(){this._markers.forEach(function(b){b.remove()});this._markers=[];var passive=!!(window.rmEarthThematicActive?.()),k=markerKind(),fs=['flags','coats','capitals'].includes(k)?data(k):(k==='countries'||k==='eez'?data('flags'):[]),self=this,z=this._flatZoom;if(window.rmEarthFlagFill?.on(k))return;if(iconKind())fs=self._activeFeature?fs.filter(function(f){return window.rmObjectSelection.matches(f,self._activeFeature,{key:id,name:true});}):[];fs.forEach(function(f){if(!f.geometry)return;var p=f.properties,pri=p.priorita||'d',selectedCountry=!passive&&(k==='countries'||k==='eez')&&self._activeFeature&&window.rmObjectSelection.matches(f,self._activeFeature,{key:id,name:true});if((k==='countries'||k==='eez')&&!selectedCountry&&((z<=2&&pri!=='a1')||(z>2&&z<4&&!['a1','a'].includes(pri))||(z>=4&&z<5&&!['a1','a','b'].includes(pri))||(z>=5&&z<6&&!['a1','a','b','c'].includes(pri))))return;var b=document.createElement(k==='eez'?'span':'button');if(k!=='eez')b.type='button';b.className='rm-earth-flat-marker'+(k==='capitals'?' rm-city-marker':'');b.setAttribute('aria-label',p.name);b.__rmFeature=f;b.__rmP3=[f.geometry.coordinates[0],merc(f.geometry.coordinates[1]),0];if(k==='countries'||k==='eez'){b.classList.add(k==='eez'?'rm-eez-base-label':'rm-countries-base-label');if(k!=='eez')b.classList.add('rm-country-label-clickable');b.innerHTML=p.tname||esc(p.name);if(passive){b.classList.add('rm-timezones-country-label');b.setAttribute('aria-hidden','true');}if(k==='eez')b.style.setProperty('pointer-events','none','important');else b.addEventListener('click',function(e){e.stopPropagation();var target=data('countries').find(function(q){return id(q)===id(f)||q.properties.name===p.name;});if(target)self.openFeature(target,'countries',rmEarthFeatureCenter(f));});}else {if(k==='flags'||k==='coats')b.style.transform='translate(-16px,-50%)';var image=document.createElement('img'),size=window.rmEarthMarkerSize(k,Math.round(z));if(k!=='capitals')image.src=rmIconUrl(k,String(p[k==='flags'?'s_flags':'s_coats']||'').toLowerCase(),'.png');if(k==='capitals'){image=window.rmEarthCapitalSymbol(size);}else{image.style.height=size+'px';image.draggable=false;}b.appendChild(image);if(k==='capitals'){var tip=document.createElement('span');tip.className='rm-city-label';tip.textContent=p.name;tip.style.setProperty('visibility','hidden','important');b.appendChild(tip);b.__rmCitySize=size;var slot=self._capitalLabelSlots?.get(window.rmEarthCapitalLabelKey(f));if(slot!==undefined)window.rmEarthCapitalLabelAnchor(tip,slot,size);}b.addEventListener('click',function(e){e.stopPropagation();if(window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.())return;self.openFeature(f,k);});}if(!passive)b.addEventListener('pointerdown',function(e){if(!window.rmMeasureTopIsOn?.()&&!window.rmCoordsTopIsOn?.())e.stopPropagation();});self._markerLayer.appendChild(b);self._markers.push(b);});if(kind()==='capitals')scheduleCityLabelLayout(this);},
_pickEarth:function(v){if(!v||v.x< -180||v.x>180||v.z< -180||v.z>180)return null;var k=kind();var flagFill=window.rmEarthFlagFill?.on(k)&&window.rmEarthFlagFill?.ready();if(k!=='countries'&&k!=='eez'&&!flagFill)return null;var fs=((k==='countries'&&this._flatZoom>=7&&!this.__rmCountryLODData?.__rmLand)||(k==='eez'&&this._flatZoom>=8&&this.__rmCountryLODData?.__rmLand))&&this.__rmCountryLODData?this.__rmCountryLODData.features:data(flagFill?'countries':k),ctx=this._vectorCanvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);try{
 if(!flagFill&&fs===data(k))return overviewHit(this,fs,ctx,v);
 for(var i=fs.length-1;i>=0;i--){var f=fs[i],ps=this._paths.get(f)||paths(f);this._paths.set(f,ps);for(var j=0;j<ps.length;j++){var p=ps[j];for(var offset of [-360,0,360])if(v.x-offset>=p.min&&v.x-offset<=p.max&&v.z>=p.top&&v.z<=p.bottom&&ctx.isPointInPath(p.path,v.x-offset,v.z,'evenodd'))return flagFill?window.rmEarthFlagFill.flagFeature(f):(window.rmCountryDetailLOD?.original(f)||f);}}}finally{ctx.restore()}return null;}
},
pickFeature:function(v,e){var icon=iconAt(this,e);if(icon){this.openFeature(icon,iconKind());return true;}var f=this._pickEarth(v);if(!f)return false;this.openFeature(f,kind(),{lat:Math.atan(Math.sinh(-v.z*D))/D,lng:v.x});return true;},
buildScene:function(){this._earthVectorFrame=null;this._markerStamp=null;this._hoverFeature=null;this._cloudImage=null;this._initEarthLight();this._paths=new Map();this._tileContexts=[];this._earthBase=null;this._railTiles=null;this._vectorCanvas=document.createElement('canvas');/* Rasterize dense country paths in CPU memory, not in a second GPU canvas. */this._vectorCanvas.getContext('2d',{willReadFrequently:true});this._vectorTexture=new THREE.CanvasTexture(this._vectorCanvas);this._vectorTexture.minFilter=THREE.LinearFilter;this._vectorTexture.generateMipmaps=false;this._vectorMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:this._vectorTexture,transparent:true,depthTest:false,depthWrite:false}));this._vectorMesh.rotation.x=-Math.PI/2;this._vectorMesh.frustumCulled=false;this._vectorMesh.renderOrder=30;this._group.add(this._vectorMesh);},
updateSprites:function(){var self=this;this._tileContexts.forEach(function(t){if(!t._group.visible)return;rmNativeTilesUpdate.call(t,t.options);t._tiles.forEach(function(q){if(q.mesh)q.mesh.renderOrder+=t.order;});});this._drawEarth();},
project:function(){var active=this._activeFeature;this._markers.forEach(function(b){var selected=!!active&&!b.classList.contains('rm-timezones-country-label')&&window.rmObjectSelection.matches(b.__rmFeature,active,{key:id,name:true});if(b.__rmCitySize!==undefined&&b.__rmCapitalVisualSelected!==selected)window.rmEarthCapitalSelection(b,selected);if(b.__rmEarthSelectedStyle!==selected||b.classList.contains('rm-earth-selected-label')!==selected)window.rmSyncEarthLabelActive(b,selected,'flat');});drawIcons(this);},
tick:function(){window.rmEarthMountains?.check();var filled=!!window.rmEarthDataFill?.();if(filled!==this._dataFilled){this._dataFilled=filled;this._dirty=true;}if(this._labelPainter?.active&&!this._earthProjection.moving())this._dirty=true;if(this._vectorStale&&!this._earthProjection.moving()){this._earthVectorFrame=null;this._dirty=true;}var base=selectedBase(),limit=this._earthFitZoomLimit(),hour=base==='weather'?weatherTime():'';if(this._flatZoom>limit){this._flatZoom=limit;this._dirty=true;this._syncUrl();}if(base!==this._earthBase){this._renderer.setClearColor(window.rmEarthOceanColor(base,this._flatZoom),1);disposeTiles(this._baseTiles);disposeTiles(this._weatherTiles);disposeTiles(this._railTiles);this._earthBase=base;this._weatherStamp=hour;var flatProvider=base==='weather'?provider('osm'):provider(base==='rail'?'dark':base);this._baseTiles=flatProvider?tileContext(this,flatProvider,0):null;this._weatherTiles=base==='weather'?tileContext(this,provider('weather'),1):null;this._railTiles=base==='rail'?tileContext(this,provider('rail'),1):null;this._tileContexts=[this._baseTiles,this._weatherTiles,this._railTiles,this._nightTiles].filter(Boolean);this._dirty=true;}if(base==='weather'&&hour!==this._weatherStamp){disposeTiles(this._baseTiles);disposeTiles(this._weatherTiles);this._earthBase=null;}openFreeMap(this,base==='openfreemap');openInfraMap(this,base==='openinframap');var layerKind=kind(),thematic=!!window.rmEarthThematicActive?.(),mk=thematic?'eez':layerKind;var stamp=mk+'|'+thematic+'|'+(layerKind==='capitals'?'sticky':Math.floor(this._flatZoom))+'|'+data(mk==='eez'?'flags':mk).length+'|'+!!(layerKind==='flags'&&window.rmEarthFlagFill?.active())+'|'+(iconKind()&&this._activeFeature?id(this._activeFeature):'');if(stamp!==this._markerStamp){this._markerStamp=stamp;this._rebuildEarthMarkers();if(this._popup&&!window.RMLayers.popupEntry(this._popup)&&this._earthKind!==kind()){var ids=String(new URLSearchParams(location.search).get('v')||'').split('-'),want=ids.includes('3')?'eez':ids.includes('4')?'capitals':ids.includes('5')?'flags':ids.includes('6')?'coats':ids.includes('37')?'countries':'';if(this._earthKind===want)this._closePopup();else this._closePopupToBase();}this._restorePopupSoon();this._dirty=true;}if(window.rmEarthNightDayPlayback&&window.rmEarthNightDayPlayback.isPlaying())this._dirty=true;if(this._dirty)this._updateEarthLight();this._drawBorders();window.rmEarthGraticule?.draw(this);},
onAdd:function(){this._earthProjection=window.rmEarthProjection.create(this);this._container.classList.add('rm-earth-flat-scene');var self=this;this._earthOptionHandler=function(){self._dirty=true;};window.addEventListener('rm-earth-globe-options',this._earthOptionHandler);this._earthMinute=setInterval(function(){self._dirty=true;},10000);this._earthCursorLeave=function(){self._container.style.removeProperty('cursor');self._renderer.domElement.style.removeProperty('cursor');};this._earthHover=function(e){if(e.pointerType==='touch'||self._points.size||window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.()||e.target.closest?.('.rm-earth-flat-popup,.rm-coords-popup')){self._earthCursorLeave();return;}var label=kind()==='countries'?e.target.closest?.('.rm-countries-base-label'):null,f=label?label.__rmFeature:iconAt(self,e)||self._pickEarth(self._pickPlane(e));var thematic=window.rmEarthThematicPopupHit?.(self,e),cursor=thematic==null?(f?'pointer':''):(thematic?'pointer':'');self._container.style.cursor=cursor;self._renderer.domElement.style.cursor=cursor;};this._container.addEventListener('pointermove',this._earthHover);this._container.addEventListener('pointerleave',this._earthCursorLeave);this._container.addEventListener('pointerdown',this._earthCursorLeave);if(!window.__rmEarth3DState)window.__rmEarth3DState={rotX:-.18,rotY:-.45,zoom:3.1,lighting:{night:false,clouds:false}};var state=window.__rmEarth2DState;if(state){this._flatCenter.set(state.lng,0,-merc(state.lat));this._flatZoom=state.zoom;applyEarthLighting(state.lighting);this._syncUrl();this._dirty=true;}},
onRemove:function(){this._labelPainter?.dispose();this._labelPainter=null;disposeIcons(this);this._overviewHits=null;this._earthProjection?.dispose();this._earthProjection=null;releaseVectorMaps(this);window.__rmEarth2DState={lng:this._flatCenter.x,lat:Math.atan(Math.sinh(-this._flatCenter.z*Math.PI/180))*180/Math.PI,zoom:this._flatZoom,lighting:earthLighting()};clearInterval(this._earthMinute);clearTimeout(this.__rmDetailRestoreTimer);this.__rmDetailRestoreTimer=null;clearTimeout(this.__rmCityLabelLayoutTimer);this.__rmCityLabelLayoutKey="";window.removeEventListener('rm-earth-globe-options',this._earthOptionHandler);this._container.removeEventListener('pointermove',this._earthHover);this._container.removeEventListener('pointerleave',this._earthCursorLeave);this._container.removeEventListener('pointerdown',this._earthCursorLeave);this._earthCursorLeave();this._tileContexts.forEach(disposeTiles);this._tileContexts=[];if(this._cloudTexture)this._cloudTexture.dispose();},
updateScale:function(){var s=window.__rmScaleControl;if(!s?._mLine)return;var width=Math.min(s.options.maxWidth||195,this._container.clientWidth-24),m=width/this._ppu()*(2*Math.PI*6371000/360),pow=10**Math.floor(Math.log10(m)),r=m/pow,n=(r>=5?5:r>=3?3:r>=2?2:1)*pow;s._mLine.style.width=(width*n/m)+'px';var label=n>=1000?n/1000+' km':n+' m';if(s._mLine.textContent!==label)s._mLine.textContent=label;s._mLine.title=document.documentElement.lang==='cs'?'Měřítko na rovníku':'Equatorial scale on Earth';}
});
var css=document.createElement('style');css.textContent='.rm-earth-flat-scene canvas{filter:none!important}.rm-earth-flat-marker{position:absolute;transform:translate(-50%,-50%);padding:0!important;margin:0!important;min-width:0!important;min-height:0!important;width:auto!important;height:auto!important;border:0!important;background:transparent!important;box-shadow:none!important;line-height:1.2;white-space:nowrap;cursor:pointer;color:inherit;pointer-events:auto;text-shadow:-1px 0 0 #fff,1px 0 0 #fff,0 -1px 0 #fff,0 1px 0 #fff,-1px -1px 0 #fff,1px -1px 0 #fff,-1px 1px 0 #fff,1px 1px 0 #fff;}.rm-earth-flat-marker.rm-country-label-clickable{width:min-content!important;white-space:normal!important;text-align:center}.rm-earth-flat-marker img{display:block;max-width:none;pointer-events:none}.rm-earth-flat-marker .rm-city-label{position:absolute;top:50%;transform:translateY(-50%);white-space:nowrap}.rm-earth-flat-popup{z-index:1000!important}.rm-earth-flat-popup.rm-universe-compact>div{padding-bottom:1px}.rm-earth-flat-marker.rm-earth-selected-label{text-shadow:-2px 0 0 #ffdf00,2px 0 0 #ffdf00,0 -2px 0 #ffdf00,0 2px 0 #ffdf00,-2px -2px 0 #ffdf00,2px -2px 0 #ffdf00,-2px 2px 0 #ffdf00,2px 2px 0 #ffdf00!important}.rm-earth-flat-marker.rm-earth-selected-label :is(img,svg){filter:drop-shadow(0 0 2px #ffdf00)}.rm-earth-flat-marker:active{background:transparent!important;-webkit-text-fill-color:currentColor!important}.rm-native-popup-collapsed .mm-control-layers-list{display:none!important}';document.head.appendChild(css);
document.addEventListener('click',function(e){var toggle=e.target.closest('.rm-countries-overlay-control .mm-control-layers-toggle');if(!toggle)return;toggle.closest('.rm-countries-overlay-control').classList.remove('rm-native-popup-collapsed');var s=window.layer_earth_2d;if(s?._popup&&innerHeight<600)s._closePopupToBase();},true);
window.rmObjectNavigation.register('countries','earth:2d',function(){return window.rmObjectNavigation.activeScene(window.layer_earth_2d);},function(id,dir){return window.layer_earth_2d.navFrom(id,dir);},20);
window.rmOpenEarthDetail=function(requested){var s=window.layer_earth_2d;if(!s?._container||!window.map||!map.hasLayer(s))return !!(window.rmOpenEarthGlobeDetail&&window.rmOpenEarthGlobeDetail(requested));var k=kind(),fs=data(k),key=String(requested||'').trim().toLowerCase().replace(/^(?:country|eez|city)-/,''),f=null;if(!k||!key)return false;for(var i=0;i<fs.length&&!f;i++){var q=fs[i],p=q&&q.properties||{},values=[id(q),window.rmCountriesNavData?.pickId?.(p),p.s_id,p.code2,p.iso2,p.iso_a2,p.code,p.name];if(!q.geometry)continue;for(var j=0;j<values.length;j++){var v=String(values[j]||'').trim().toLowerCase().replace(/^(?:country|eez|city)-/,'');if(v===key){f=q;break;}}}if(!f)return false;var ll=rmEarthFeatureCenter(f);s.openFeature(f,k,ll);s._syncUrl();return true;};
})();




