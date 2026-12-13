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
