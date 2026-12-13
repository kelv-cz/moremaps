/* One canonical parser for map/projection identity. Loaded before bootstrap and router. */
(function (window) {
  "use strict";
  var PATHS = Object.freeze({ earth:true, moon:true, mars:true, solar:true, stars:true, milkyway:true, "local-group":true, laniakea:true, universe:true });
  var EARTH_ALIASES = Object.freeze({ countries:true, flags:true, coats:true, eez:true });
  function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function ids(value){return Array.from(new Set(String(value||"").split("-").map(function(id){return id.trim();}).filter(Boolean)));}
  function hasLayer(value,id){return ids(value).includes(String(id));}
  function setLayer(params,id,on){id=String(id);var values=ids(params.get("v")).filter(function(v){return v!==id;});if(on)id==="2"?values.unshift(id):values.push(id);if(values.length)params.set("v",values.join("-"));else params.delete("v");return params;}
  function activeLayer(id){return hasLayer(new URLSearchParams(window.location.search).get("v"),id);}
  function writeLayer(id,on){var url=new URL(window.location.href);setLayer(url.searchParams,id,on);window.rmMapViewStateIsolation?.setPendingLayer?.(resolve(url)?.key,id,on);window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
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
  window.RMRouteIdentity=Object.freeze({ resolve:resolve, parsePath:parsePath, detailSlug:detailSlug, writeDetail:writeDetail, writeDetailParam:writeDetailParam, ids:ids, hasLayer:hasLayer, setLayer:setLayer, activeLayer:activeLayer, writeLayer:writeLayer, pathKeys:Object.freeze(Object.keys(PATHS)) });
})(window);



/* Shared navigation: catalogues provide order and camera adapters, never
   their own arrow routing, wrap-around, popup zoom controls or fit viewport. */
(function(w){
 'use strict';
 var routes=new Map();
 function index(current,count,direction,step=1){
  if(!Number.isInteger(current)||current<0||current>=count||!Number.isInteger(count)||count<=0)return -1;
  return ((current+(direction<0?-1:1)*step)%count+count)%count;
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
  if(nav==='timezones')return w.rmEarthTimeZones?.navigate(direction);
  if(nav==='marine')return w.rmEarthMarine?.navigate(direction);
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
  scene._flatCenter.set(x-(area?area.cx-cr.width/2:0)/ppu,0,y-(area?area.cy-cr.height/2:0)/ppu);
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
 w.rmObjectNavigation={index,next,register,activeScene,route,dispatch,prepare,centerFlat,rotate,perspective,releasePerspective,navigateSpace,bindZoom};
 w.rmSpacePopupNav=(kind,id,dir)=>route(kind,id,dir);
 w.rmCountriesPopupNav=(id,dir)=>route('countries',id,dir);
})(window);
