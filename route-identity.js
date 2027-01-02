/* One canonical parser for map/projection identity. Loaded before bootstrap and router. */
(function (window) {
  "use strict";
  var PATHS = Object.freeze({ earth:true, moon:true, mars:true, solar:true, stars:true, milkyway:true, "local-group":true, laniakea:true, universe:true });
  var EARTH_ALIASES = Object.freeze({ countries:true, flags:true, coats:true, eez:true });
  function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function ids(value){return Array.from(new Set(String(value||"").split("-").map(function(id){return id.trim();}).filter(Boolean)));}
  function hasLayer(value,id){return ids(value).includes(String(id));}
  function setLayer(params,id,on){id=String(id);var values=ids(params.get("v")).filter(v=>v!==id);if(on){if(["63","69","64","67"].includes(id))values=values.filter(v=>!["63","69","64","67","66"].includes(v));id==="2"?values.unshift(id):values.push(id);}if(values.length)params.set("v",values.join("-"));else params.delete("v");return params;}
  function activeLayer(id){return hasLayer(new URLSearchParams(window.location.search).get("v"),id);}
  function writeLayer(id,on){var url=new URL(window.location.href);setLayer(url.searchParams,id,on);window.rmMapViewStateIsolation?.setPendingLayer?.(resolve(url)?.key,id,on);window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
  // Country borders over every Earth layer: on unless the address has this id.
  var bordersOff="102",bordersSearch=null,bordersOn=true;
  window.rmEarthBorders={
    on:function(){var s=window.location.search;if(s!==bordersSearch){bordersSearch=s;bordersOn=!activeLayer(bordersOff);}return bordersOn;},
    // How the current layer takes them: "above", "below" its points and lines, or none.
    place:function(){var api=window.RMLayers&&window.RMLayers.activeEntry()?.api;return api&&"borders" in api?api.borders:"above";},
    // Temperature colours cover the map; the borders then go above them.
    lifted:function(){var t=window.rmEarthTemperature;return !!(t&&t.active()&&t.shade());},
    toggle:function(){
      writeLayer(bordersOff,this.on());
      ["layer_earth_2d","layer_countries_globe","layer_eez_globe","layer_earth_globe"].forEach(function(n){var g=window[n];if(g){g._dirty=true;g.__rmGlobeTilesDirty=true;}});
      window.dispatchEvent(new Event("rm-earth-globe-options"));
    }
  };
  function resolve(input) {
    var url;
    try { url = input instanceof URL ? input : new URL(String(input || window.location.href), window.location.href); }
    catch (_) { return null; }
    var parts = String(url.pathname || "/").replace(/^\/cz(?=\/|$)/,"").split("/").filter(Boolean), segment = parts[0] || "earth";
    var key = hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "";
    if (!key) return null;
    var q = url.searchParams, mode = "2d", values = ids(q.get("v"));
    if (key === "earth") { if (values.indexOf("1") !== -1 || values.indexOf("8") !== -1) mode = "3d"; }
    else if (key === "moon" || key === "mars") { if (q.get("g") === "1") mode = "3d"; }
    else if (hasLayer(q.get("v"),"2")) mode = "3d";
    return { key:key, mode:mode, projection:mode, id:key+":"+mode, slug:parts[1] || "" };
  }
  function parsePath(pathname) {
    var p = String(pathname || "/").replace(/^\/cz(?=\/|$)/,"").replace(/\/+$/, "") || "/", parts=p.split("/").filter(Boolean), segment=parts[0] || "earth";
    var key=hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "earth";
    return { key:key, slug:parts[1] || "" };
  }
  // Object selection is a route, not a camera or a layer toggle.
  function detailSlug(key) {
    var route=resolve(window.location.href);
    if(!route&&key==="milkyway"){
      route=resolve(window.location.href.replace("/milky-way/","/milkyway/"));
    }
    if(!route||route.key!==key||!route.slug)return "";
    try{return decodeURIComponent(route.slug);}catch(_){return "";}
  }
  function writeDetail(key,slug,params,options){
    options=options||{};
    if(!hasOwn(PATHS,key))return false;
    var current=window.location, q=new URLSearchParams(params==null?current.search:params);
    if(options.close){
      ["lb","lbf","lbc"].forEach(function(k){q.delete(k);});
    }
    var prefix=/^\/cz(?:\/|$)/.test(current.pathname)?"/cz":"";
    var path=options.keepPath?current.pathname:prefix+"/"+key+(slug?"/"+encodeURIComponent(slug):"");
    var qs=typeof window.rmQsWithLb==="function"?window.rmQsWithLb(q):q.toString();
    var next=path+(qs?"?"+qs:"")+(current.hash||"");
    if(next===current.pathname+current.search+(current.hash||""))return false;
    if(options.replace||current.pathname===path)window.history.replaceState(window.history.state,"",next);
    else window.history.pushState(null,"",next);
    return true;
  }
  function writeDetailParam(key,value,options){
    options=options||{};
    var route=resolve(window.location.href);
    if(!route)return false;
    var q=new URLSearchParams(window.location.search);
    if(value==null||value===""){
      if(!q.has(key))return false;
      q.delete(key);
    }else q.set(key,String(value));
    return writeDetail(route.key,"",q,{keepPath:true,replace:true,close:value==null||value===""});
  }
  // Preserve shared links to the former detailed basin layer.
  if(window.location&&window.history?.replaceState&&resolve(window.location.href)?.key==="earth"){
    var legacyBasinUrl=new URL(window.location.href),legacyBasinParams=legacyBasinUrl.searchParams;
    if(hasLayer(legacyBasinParams.get("v"),"65")||hasLayer(legacyBasinParams.get("v"),"64")){
      setLayer(legacyBasinParams,"65",false);setLayer(legacyBasinParams,"64",false);setLayer(legacyBasinParams,"69",true);
      if(legacyBasinParams.has("basinmore"))legacyBasinParams.set("basin",legacyBasinParams.get("basinmore"));
      legacyBasinParams.delete("basinmore");
      window.history.replaceState(window.history.state,"",legacyBasinUrl.pathname+legacyBasinUrl.search+legacyBasinUrl.hash);
    }
  }
  // Retire old AI links without changing the map projection or camera.
  if(window.location&&window.history?.replaceState&&resolve(window.location.href)?.key==="earth"){
    var retiredAiUrl=new URL(window.location.href),retiredAiParams=retiredAiUrl.searchParams;
    if(hasLayer(retiredAiParams.get("v"),"68")||retiredAiParams.has("ai")){
      setLayer(retiredAiParams,"68",false);
      retiredAiParams.delete("ai");
      window.history.replaceState(window.history.state,"",retiredAiUrl.pathname+retiredAiUrl.search+retiredAiUrl.hash);
    }
  }
  window.RMRouteIdentity=Object.freeze({ resolve:resolve, parsePath:parsePath, detailSlug:detailSlug, writeDetail:writeDetail, writeDetailParam:writeDetailParam, ids:ids, hasLayer:hasLayer, setLayer:setLayer, activeLayer:activeLayer, writeLayer:writeLayer, pathKeys:Object.freeze(Object.keys(PATHS)) });
})(window);



/* Shared navigation: catalogues provide order and camera adapters, never
   their own arrow routing, wrap-around, popup zoom controls or fit viewport. */
(function(w){
 'use strict';
 var routes=new Map();
 function index(current,count,direction,step=1){
  if(!Number.isInteger(current)||current<0||current>=count||!Number.isInteger(count)||count<=0)return -1;
  // Zero opens the given object itself, as the search does.
  return ((current+(direction===0?0:direction<0?-1:1)*step)%count+count)%count;
 }
 function next(items,current,direction,matches){
  if(!items||!items.length)return null;
  var n=index(items.findIndex(item=>matches(item,current)),items.length,direction);
  return n<0?null:items[n];
 }
 function key(value){return String(value||'').trim().toLowerCase().replace(/^local-group$/,'localgroup');}
 function featureId(f){var p=f&&f.properties||{};return String(p.id??p.seq??'').trim();}
 function register(kind,id,active,handler,priority=0){
  kind=key(kind);if(!routes.has(kind))routes.set(kind,new Map());
  routes.get(kind).set(id,{active,handler,priority});
 }
 function activeScene(scene){return !!(scene&&scene._container&&w.map?.hasLayer(scene));}
 function route(kind,id,direction){
  kind=key(kind);
  if(kind==='solar'&&String(id).startsWith('spacecraft-')){
   var solar=[w.layer_solar_2d,w.layer_solar_3d].find(activeScene);
   if(solar?.__rmSolarSatNav?.(String(id),direction))return true;
  }
  var list=Array.from(routes.get(kind)?.values()||[]).sort((a,b)=>b.priority-a.priority);
  for(var adapter of list){if(adapter.active()&&adapter.handler(id,direction)!==false)return true;}
  if(kind==='countries')return w.rmLegacyCountriesPopupNav?.(id,direction);
  return w.rmLegacySpacePopupNav?.(kind,id,direction);
 }
 function dispatch(nav,kind,id,direction){
  if(nav==='satellites')return w.rmEarthSatellites?.navigate(direction);
  var thematic=w.RMLayers?.get(nav);if(thematic?.api)return thematic.api.navigate(direction);
  if(kind)return route(kind,id,direction);
  if(nav==='countries')return route('countries',id,direction);
 }
 function prepare(scene,root){
  if(!scene||scene._popup!==root||!root?.isConnected)return false;
  w.rmSyncWideDetailNow?.();w.rmSyncMobileDetailNow?.();
  if(root.classList.contains('rm-mobile-detail-sheet-expanded'))root.querySelector('.rm-mobile-sheet-toggle')?.click();
  return scene._popup===root&&root.isConnected;
 }
 function centerFlat(scene,x,y,root,zoom){
  if(!scene?._flatCenter||!scene._container||!Number.isFinite(x)||!Number.isFinite(y))return false;
  if(root&&!prepare(scene,root))return false;
  var cr=scene._container.getBoundingClientRect(),area=root&&w.rmNavigationFitArea(scene._container,root);
  zoom=Number.isFinite(zoom)?zoom:scene._flatZoom;
  var ppu=scene._ppu()*Math.pow(2,zoom-scene._flatZoom);
  if(!Number.isFinite(ppu)||ppu<=0)return false;
  scene._popupFitFlight=null;scene._solarFlight=null;scene._flatZoom=zoom;
  if(scene._earthProjection){const q=scene._earthProjection.center(x,y,area?area.cx-cr.width/2:0,area?area.cy-cr.height/2:0,zoom);scene._flatCenter.set(q.x,0,q.z);}
  else scene._flatCenter.set(x-(area?area.cx-cr.width/2:0)/ppu,0,y-(area?area.cy-cr.height/2:0)/ppu);
  scene._dirty=true;return true;
 }
 function rotate(scene,x,y){
  scene._rotX=x;scene._rotY=y;
  if(scene._group){scene._group.rotation.x=x;scene._group.rotation.y=y;scene._group.updateMatrixWorld?.(true);}
  scene.__rmAstroRenderState=null;scene.__rm3dRenderState=null;
 }
 function perspective(scene,root){
  if(!scene?._camera?.setViewOffset||scene._flat||!prepare(scene,root))return false;
  var cr=scene._container.getBoundingClientRect(),area=w.rmNavigationFitArea(scene._container,root);
  if(!area)return false;
  scene.__rmNavigationOffsetRoot=root;
  scene._camera.setViewOffset(cr.width,cr.height,cr.width/2-area.cx,cr.height/2-area.cy,cr.width,cr.height);
  scene._camera.updateProjectionMatrix?.();scene._camera.updateMatrixWorld?.(true);
  scene.__rmAstroRenderState=null;scene.__rm3dRenderState=null;
  scene._projectMarkers?.();return true;
 }
 function releasePerspective(scene,root){
  if(scene?.__rmNavigationOffsetRoot!==root)return;
  scene.__rmNavigationOffsetRoot=null;scene._camera?.clearViewOffset?.();scene._camera?.updateProjectionMatrix?.();
 }
 function navigateSpace(scene,items,id,direction,kind,matches){
  var feature=next(items,id,direction,matches||((f,requested)=>featureId(f)===String(requested??'').trim()));
  if(!feature)return false;
  w.rmCenterSpaceArrow(scene,feature,kind);
  scene._showFeaturePopup(feature,0,0);
  if(scene._flat&&scene._popup&&scene._flatP3){
   var p=scene._flatP3(feature);if(p)centerFlat(scene,Number(p[0]),-Number(p[1]),scene._popup);
  }else if(scene._popup)perspective(scene,scene._popup);
  scene._syncUrl?.(true);return true;
 }
 function ensureArrows(root,parent,action){
  if(!root||root.querySelector('.rm-pop-arrow'))return false;
  var arrows=document.createElement('div');arrows.className='rm-pop-arrows';
  [-1,1].forEach(function(dir){
   var b=document.createElement('button');b.type='button';b.className='rm-pop-arrow '+(dir<0?'rm-pop-prev':'rm-pop-next');b.textContent=dir<0?'‹':'›';b.setAttribute('aria-label',dir<0?'Previous':'Next');
   b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(root.isConnected)action(dir);});arrows.appendChild(b);
  });
  (parent||root).appendChild(arrows);return true;
 }
 function bindZoom(root,arrows,label,action){
  if(!root||!arrows)return false;
  var button=arrows.querySelector('.rm-pop-zoom-fit');
  if(!button){
   button=document.createElement('button');button.type='button';button.className='rm-pop-arrow rm-pop-zoom-fit';
   button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.6 14.6 21 21M7.8 7.8l4.4 4.4m0-4.4-4.4 4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
   arrows.insertBefore(button,arrows.firstChild);
  }
  button.setAttribute('aria-label',label);button.setAttribute('title',label);
  if(button.__rmZoomBound)return true;
  button.__rmZoomBound=true;
  button.addEventListener('pointerdown',e=>e.stopPropagation());
  button.addEventListener('click',function(e){
   e.preventDefault();e.stopPropagation();if(!root.isConnected)return;
   var toggle=root.classList.contains('rm-mobile-detail-sheet-expanded')&&root.querySelector('.rm-mobile-sheet-toggle');
   if(toggle){toggle.click();requestAnimationFrame(function(){if(root.isConnected)action();});}else action();
  });
  return true;
 }
 w.rmObjectNavigation={index,next,register,activeScene,route,dispatch,prepare,centerFlat,rotate,perspective,releasePerspective,navigateSpace,ensureArrows,bindZoom};
 w.rmSpacePopupNav=(kind,id,dir)=>route(kind,id,dir);
 w.rmCountriesPopupNav=(id,dir)=>route('countries',id,dir);
})(window);


/* Canonical map state I/O. URL owns live camera/detail; isolation owns durable
   per-map/projection snapshots. Renderers only convert camera coordinates. */
(function(w){
 'use strict';
 var restoreJobs=new WeakMap(),projectionViews=new Map();
 function params(){return new URLSearchParams(w.location.search||'');}
 function read(fields,q){q=q||params();var out={};fields.forEach(function(k){out[k]=q.get(k);});return out;}
 function camera(q){var v=read(['lat','lng','z'],q);return Object.values(v).every(n=>n!==null&&n!==''&&Number.isFinite(Number(n)))?{lat:Number(v.lat),lng:Number(v.lng),z:Number(v.z)}:null;}
 function serialize(q){return typeof w.rmQsWithLb==='function'?w.rmQsWithLb(q):q.toString();}
 function replace(q,options){
  options=options||{};var loc=w.location,query=serialize(q),url=loc.pathname+(query?'?'+query:'')+(loc.hash||'');
  if(options.skipSame&&url===loc.pathname+loc.search+(loc.hash||''))return false;
  w.history.replaceState(options.nullState?null:w.history.state,'',url);return true;
 }
 function round(n,precision){var f=Math.pow(10,precision);return Math.round(n*f)/f;}
 function writeCamera(view,options){
  options=options||{};var route=w.RMRouteIdentity.resolve(w.location.href);
  if(options.key&&route?.key!==options.key)return false;
  if(![view.lat,view.lng,view.z].every(n=>n!=null&&Number.isFinite(Number(n))))return false;
  var q=params(),precision=options.precision??5;
  if(options.flat){
   if(options.layers)options.layers(q);
   q.set('lat',String(Number(Number(view.lat).toFixed(precision))));
   q.set('lng',String(Number(Number(view.lng).toFixed(precision))));
  }else{
   q.set('lng',String(round(Number(view.lng),precision)));
   q.set('lat',String(round(Number(view.lat),precision)));
  }
  q.set('z',String(options.zoomPrecision==null?view.z:round(Number(view.z),options.zoomPrecision)));
  if(!options.flat&&options.layers)options.layers(q);
  return replace(q,{skipSame:!!options.skipSame,nullState:!!options.nullState});
 }
 function syncGlobe(scene,force,options){
  try{
   var route=w.RMRouteIdentity.resolve(w.location.href);
   if(options.key&&route?.key!==options.key)return false;
   var now=Date.now();
   if(!force&&now-scene._lastUrlSync<120)return false;
   scene._lastUrlSync=now;
   var lng=-scene._rotY*180/Math.PI+(options.longitudeOffset||0),limit=options.latitudeLimit||83;
   if(!Number.isFinite(lng))return false;
   if(lng>180||lng< -180){var original=lng;lng=((lng+180)%360+360)%360-180;if(lng===-180&&original>0)lng=180;}
   var lat=Math.max(-limit,Math.min(limit,scene._rotX*180/Math.PI));
   return writeCamera({lat:lat,lng:lng,z:options.zoom(scene)},{key:options.key,nullState:true,layers:options.layers});
  }catch(_){return false;}
 }
 function spaceLayers(q,space){w.RMRouteIdentity.setLayer(q,'2',true);if(space)q.set('space3d',space);}
 function loadDetail(key){try{var value=w.sessionStorage.getItem(key);return value?JSON.parse(value):null;}catch(_){return null;}}
 function saveDetail(key,value){try{w.sessionStorage.setItem(key,JSON.stringify(value));return true;}catch(_){return false;}}
 function clearDetail(key){try{w.sessionStorage.removeItem(key);}catch(_){}}
 function viewFor(key){if(!projectionViews.has(key))projectionViews.set(key,{});return projectionViews.get(key);}
 function cancel(scene){if(!scene)return;var job=restoreJobs.get(scene);if(job){clearTimeout(job.timer);restoreJobs.delete(scene);}clearTimeout(scene.__rmDetailRestoreTimer);scene.__rmDetailRestoreTimer=null;}
 function identity(){var r=w.RMRouteIdentity.resolve(w.location.href);return r?{id:r.id,slug:w.RMRouteIdentity.detailSlug(r.key),key:r.key}:null;}
 function sameRoute(expected){
  var current=identity();return !!(expected&&current&&current.id===expected.id&&current.slug===expected.slug);
 }
 function schedule(scene,key,attempt,options){
  options=options||{};cancel(scene);
  var expected=identity();if(!expected||expected.key!==key||!expected.slug)return false;
  var job={timer:null},remaining=options.retries??0;
  restoreJobs.set(scene,job);
  function run(){
   if(restoreJobs.get(scene)!==job)return;
   if(!sameRoute(expected)){cancel(scene);return;}
   if(scene._popup){cancel(scene);return;}
   var owner=scene._map||w.map;
   var ready=!!scene._container&&scene._container.isConnected!==false&&(!owner?.hasLayer||owner.hasLayer(scene));
   var opened=false;
   if(ready){try{opened=attempt(expected.slug)!==false;}catch(_){}}
   if(restoreJobs.get(scene)!==job)return;
   if(opened||remaining--<=0){cancel(scene);return;}
   job.timer=setTimeout(run,options.interval??120);scene.__rmDetailRestoreTimer=job.timer;
  }
  job.timer=setTimeout(run,options.delay??120);scene.__rmDetailRestoreTimer=job.timer;return true;
 }
 w.RMMapState=Object.freeze({params,read,camera,serialize,replace,writeCamera,syncGlobe,spaceLayers,loadDetail,saveDetail,clearDetail,viewFor,cancel,schedule,identity,sameRoute});
})(window);


/* Earth content-layer registry. Declare metadata once; standard polygon
   layers supply GeoJSON, palette and optional popup fields, not controllers. */
(function(w){
 'use strict';
 var entries=new Map(),factories=new Map(),baseIds=['37','3','4','5','6'];
 function define(config){
  var id=String(config.id),key=String(config.key||''),param=String(config.selectionParam||'');
  if(!/^\d+$/.test(id)||! /^[a-z][a-z0-9-]*$/.test(key)||! /^[a-z][a-z0-9-]*$/.test(param)||(!['61','63'].includes(id)&&Number(id)<64)||['lat','lng','z','v','g','sat','lsat','msat','lb','lbf','lbc','p','plat','plng','t','space3d'].includes(param))throw Error('Invalid Earth layer identity');
  // A selectable detail shares its parent layer's ID, never its popup or selection parameter.
  if(config.detailOf&&entries.get(config.detailOf)?.id!==id)throw Error('Invalid detail parent: '+key);
  if(entries.has(key)||Array.from(entries.values()).some(e=>(e.id===id&&!config.detailOf)||e.selectionParam===param||(e.type===(config.type||key)&&config.type!=='country')))throw Error('Duplicate Earth layer: '+key);
  var e={...config,id,key,selectionParam:param,type:config.type||key,nav:config.nav||key,api:null,rowClass:config.rowClass||'rm-'+key+'-row',inputClass:config.inputClass||'rm-'+key+'-cb',popupClass:config.popupClass||'rm-'+key+'-popup'};
  entries.set(key,e);return e;
 }
 define({id:'61',key:'timezones',selectionParam:'tz',type:'timezone',name:'Time Zones',nameCs:'Časová pásma',priority:10});
 define({id:'63',key:'marine',selectionParam:'sea',type:'marine',name:'Oceans & Seas',nameCs:'Oceány a moře',priority:20});
 define({id:'69',key:'rivers',selectionParam:'river',name:'Rivers & Lakes',nameCs:'Řeky a jezera',priority:25});
 define({id:'69',detailOf:'rivers',key:'rivers-basin-underlay',type:'river-basins',nav:'river-basins',geometry:'polygon',selectionParam:'basin'});
 define({id:'67',key:'drainage-regions',selectionParam:'drainage',name:'Drainage Regions',nameCs:'Úmoří',priority:31});
 define({id:'71',key:'ice',selectionParam:'ice',name:'Ice',nameCs:'Led',priority:32});
 define({id:'90',key:'physical-relief',type:'physical',selectionParam:'elevation',name:'Physical',nameCs:'Fyzická mapa',priority:33.95});
 define({id:'82',key:'landforms',selectionParam:'landform',name:'Landforms',nameCs:'Tvary reliéfu',priority:34});
 define({id:'83',key:'physiography',selectionParam:'physio',name:'Physiography',nameCs:'Fyzická geografie',priority:34.5});
 define({id:'84',key:'biomes',selectionParam:'biome',name:'Biomes',nameCs:'Biomy',priority:34.75});
 define({id:'89',key:'vegetation-zones',selectionParam:'vegetation',name:'Vegetation Zones',nameCs:'Vegetační pásma',priority:34.875});
 define({id:'95',key:'geology',selectionParam:'rock',name:'Geology',nameCs:'Geologie',priority:34.9});
 define({id:'96',key:'climate-zones',type:'climate',selectionParam:'climate',name:'Climate Zones',nameCs:'Podnebné pásy',priority:34.92});
 define({id:'97',key:'soil-types',type:'soil',selectionParam:'soil',name:'Soil Types',nameCs:'Půdní typy',priority:34.94});
 define({id:'100',key:'land-cover',type:'land cover',selectionParam:'cover',name:'Land Cover',nameCs:'Povrch země',priority:34.93});
 define({id:'72',key:'plate-tectonics',selectionParam:'plate',name:'Plate Tectonics',nameCs:'Desková tektonika',priority:35});
 define({id:'85',key:'roads',geometry:'line',selectionParam:'road',name:'Roads',nameCs:'Silnice',priority:36});
 define({id:'98',key:'railways',type:'railway',geometry:'line',selectionParam:'railway',name:'Railways',nameCs:'Železnice',priority:36.5});
 define({id:'99',key:'airports',type:'airport',geometry:'point',selectionParam:'airport',name:'Airports & Flights',nameCs:'Letiště a lety',priority:36.6});
 define({id:'99',detailOf:'airports',key:'flights',type:'flight',geometry:'point',selectionParam:'flight'});
 define({id:'105',key:'sea-routes',type:'port',geometry:'point',selectionParam:'port',name:'Ports & Sea Routes',nameCs:'Přístavy a námořní trasy',priority:36.65});
 define({id:'116',key:'spaceports',type:'spaceport',geometry:'point',selectionParam:'spaceport',name:'Spaceports',nameCs:'Kosmodromy',priority:36.7});
 define({id:'112',key:'wonders',type:'wonder',geometry:'point',selectionParam:'wonder',name:'Wonders of the World',nameCs:'Divy světa',priority:45.5});
 define({id:'115',key:'unesco',type:'world heritage',geometry:'point',selectionParam:'unesco',name:'UNESCO World Heritage',nameCs:'Světové dědictví UNESCO',priority:45.4});
 define({id:'113',key:'electricity',type:'country',geometry:'polygon',selectionParam:'electricity',name:'Electricity',nameCs:'Elektřina',priority:53.5});
 define({id:'119',key:'ai-use',type:'country',geometry:'polygon',selectionParam:'aiuse',name:'AI',nameCs:'AI',priority:53.1});
 define({id:'110',key:'resources',type:'resource',selectionParam:'resource',name:'Resources',nameCs:'Suroviny',priority:53.2});
 define({id:'103',key:'trade',geometry:'point',selectionParam:'trade',name:'Trade',nameCs:'Obchod',priority:53.5});
 define({id:'73',key:'music',selectionParam:'music',name:'Music',nameCs:'Hudba',priority:45});
 define({id:'74',key:'leaders',selectionParam:'leaders',name:'Leaders',nameCs:'Lídři',priority:46});
 function all(){return Array.from(entries.values());}
 // Several layers can show countries; then the one on the map is meant.
 function get(key){return entries.get(String(key))||all().find(e=>e.type===key&&key==='country'&&isActive(e.key))||all().find(e=>e.id===String(key)||e.type===key||e.nav===key)||null;}
 function layerIds(){return w.RMRouteIdentity.ids(w.RMMapState.params().get('v'));}
 function selected(e,ids){
  if(e.variantOf){const parent=get(e.variantOf);return ids.includes(parent?.id)&&ids.includes(e.id);}
  return ids.includes(e.id)&&!all().some(v=>(v.variantOf===e.key||e.detailOf&&v.variantOf===e.detailOf)&&ids.includes(v.id));
 }
 function activeEntry(){if(w.RMRouteIdentity.resolve(w.location.href)?.key!=='earth')return null;const ids=layerIds();return all().filter(e=>!e.detailOf&&selected(e,ids)).sort((a,b)=>(b.priority||0)-(a.priority||0))[0]||null;}
 function isActive(key){const e=get(key);return !!e&&w.RMRouteIdentity.resolve(w.location.href)?.key==='earth'&&selected(e,layerIds());}
 function choiceIds(){return baseIds.concat(all().filter(e=>!e.variantOf&&!e.detailOf).map(e=>e.id));}
 function clearSelections(q,winner){
  all().forEach(e=>{if((e.variantOf?get(e.variantOf)?.id:e.id)!==String(winner))q.delete(e.selectionParam);});return q;
 }
 function mergeSelections(source,target,ids){
  const sourceIds=source.has('v')?w.RMRouteIdentity.ids(source.get('v')):ids;
  all().forEach(e=>{
   const choice=e.variantOf?get(e.variantOf)?.id:e.id;
   if(ids.includes(choice)&&selected(e,sourceIds)&&source.has(e.selectionParam))target.set(e.selectionParam,source.get(e.selectionParam));
   else target.delete(e.selectionParam);
  });return target;
 }
 function popupEntry(root){return root&&all().find(e=>root.classList?.contains(e.popupClass))||null;}
 function ensureRows(anchor){
  if(!anchor||!anchor.parentNode||typeof document==='undefined')return;
  var after=anchor,ids=w.RMRouteIdentity.ids(w.RMMapState.params().get('v'));
  all().filter(e=>!e.variantOf&&!e.detailOf).forEach(e=>{
   var row=document.querySelector('.'+e.rowClass);
   if(!row){row=document.createElement('label');row.className='mm-control-layers-overlays rm-registered-theme-row '+e.rowClass;
    var input=document.createElement('input');input.type='checkbox';input.className='mm-control-layers-selector rm-registered-theme-cb '+e.inputClass;input.setAttribute('data-id',e.id);
    var label=document.createElement('span');label.className='rm-lbl';label.textContent=/^cs(?:-|$)/i.test(document.documentElement.lang)?e.nameCs||e.name:e.name;
    row.append(input,' ',label);after.parentNode.insertBefore(row,after.nextSibling);
   }
   row.querySelector('input').checked=ids.includes(e.id);e.api?.syncControls?.(row);after=row.closest('.rm-layer-subcontrol-row')||row;
  });
 }
 function register(config){
  var e=entries.get(String(config.key)),created=!e;
  if(e?.api)throw Error('Layer already registered: '+config.key);
  if(e&&(String(config.id)!==e.id||config.selectionParam!==e.selectionParam))throw Error('Layer identity mismatch');
  var factory=config.adapter?null:factories.get(config.geometry||'polygon');
  if(!config.adapter&&!factory)throw Error('Unsupported layer geometry: '+config.geometry);
  if(!e)e=define(config);
  try{
   var api=config.adapter||factory({...e,...config});
   if(!api||!['active','mapClick','hit','close','navigate','fitFeature','sync'].every(k=>typeof api[k]==='function'))throw Error('Incomplete layer adapter');
   e.api=api;
   if(typeof document!=='undefined'){var anchor=document.querySelector('.rm-countries-coats-row');if(anchor)ensureRows(anchor);}
   return api;
  }catch(error){if(created)entries.delete(e.key);throw error;}
 }
 function registerRenderer(geometry,factory){if(factories.has(geometry)||typeof factory!=='function')throw Error('Duplicate or invalid renderer');factories.set(geometry,factory);}
 w.RMLayers=Object.freeze({all,get,activeEntry,isActive,choiceIds,clearSelections,mergeSelections,popupEntry,ensureRows,registerRenderer});
 w.rmRegisterLayer=register;
})(window);
