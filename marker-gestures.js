/* Cursor state is independent of marker gesture delegation and clears on blur. */
(function(){'use strict';var press=null,scenes='.rm-stars3d-layer,.rm-countries-globe-layer,.rm-earth-globe-layer,.rm-moon-globe-layer,.rm-mars-globe-layer';function clear(){if(press)press.scene.classList.remove('rm-map-dragging');press=null;}
window.addEventListener('pointerdown',function(e){if(e.button!==0||e.pointerType==='touch')return;var scene=e.target.closest?.(scenes);if(!scene||e.target.closest('.mm-control,.rm-countries-globe-popup,.rm-moon-globe-popup,.rm-mars-globe-popup,.rm-stars3d-coords,.rm-space3d-measure-handle,.rm-countries-globe-measure-point,.rm-solar2d-size-control'))return;clear();press={scene:scene,id:e.pointerId,x:e.clientX,y:e.clientY};},true);
window.addEventListener('pointermove',function(e){if(!press||press.id!==e.pointerId)return;if(!e.buttons){clear();return;}if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>3)press.scene.classList.add('rm-map-dragging');},true);
['pointerup','pointercancel'].forEach(function(type){window.addEventListener(type,clear,true);});window.addEventListener('blur',clear);
})();
/* Share the native scene pan gesture when a drag starts over an ordinary marker.
   A tap still belongs to the marker; measurement handles and UI are independent. */
(function(){'use strict';
var pointers=new Map(),suppressClick=null;
var markerSelector='.rm-earth-flat-marker,.rm-stars3d-marker,.rm-star2d-marker,.rm-star2d-label-marker,.rm-moon-globe-marker,.rm-mars-globe-marker,.rm-countries-globe-icon,.rm-countries-globe-capital,.rm-country-label-clickable';
var uiSelector='.mm-control,.rm-countries-globe-popup,.rm-moon-globe-popup,.rm-mars-globe-popup,.rm-stars3d-coords,.rm-globe-measure-tooltip,.rm-solar2d-size-control';
function sceneAt(target){var found=null;if(!window.map||!target?.closest||target.closest(uiSelector))return null;map.eachLayer(function(layer){var c=layer._container;if(c?.contains(target)&&typeof layer._onDown==='function'&&typeof layer._onMove==='function'&&typeof layer._onUp==='function'&&(!found||found._container.contains(c)))found=layer;});return found;}
function eventFor(state,event,start){var canvas=state.layer._renderer?.domElement||state.layer._container;return new Proxy(event,{get:function(e,key){if(key==='target'||key==='currentTarget')return canvas;if(start&&['clientX','clientY','pointerId','pointerType','button','buttons'].includes(key))return state.start[key];var value=Reflect.get(e,key,e);return typeof value==='function'?value.bind(e):value;}});}
function start(state,event){if(state.active)return;state.active=true;state.layer._onDown(eventFor(state,event,true));}
function stop(event){event.preventDefault();event.stopImmediatePropagation();}
window.addEventListener('pointerdown',function(event){
 suppressClick=null;if(event.button!==0)return;
 var marker=event.target.closest?.(markerSelector),layer=sceneAt(event.target),others=[...pointers.values()];
 if(!layer||(!marker&&!others.some(s=>s.layer===layer)))return;
 layer._dragMoved=false;
 var state={layer:layer,marker:marker,target:event.target,active:false,start:{clientX:event.clientX,clientY:event.clientY,pointerId:event.pointerId,pointerType:event.pointerType,button:event.button,buttons:event.buttons}};
 pointers.set(event.pointerId,state);
 var same=[...pointers.values()].filter(s=>s.layer===layer);
 if(same.length>1){same.forEach(s=>start(s,event));stop(event);}
},true);
window.addEventListener('pointermove',function(event){
 var state=pointers.get(event.pointerId);if(!state)return;
 if(!state.layer._container?.isConnected){pointers.delete(event.pointerId);return;}
 if(!state.active&&Math.abs(event.clientX-state.start.clientX)+Math.abs(event.clientY-state.start.clientY)<=4){event.stopImmediatePropagation();return;}
 start(state,event);state.layer._onMove(eventFor(state,event,false));stop(event);
},{capture:true,passive:false});
function end(event){var state=pointers.get(event.pointerId);if(!state)return;pointers.delete(event.pointerId);if(!state.active){
  // Resolve a touch tap exactly once; do not depend on a delayed compatibility click.
  var tools=window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.();
  if(event.type==='pointerup'&&event.pointerType==='touch'&&state.marker?.isConnected&&!tools){
   if(state.layer._points?.has(event.pointerId)||state.layer._touchPointers?.has(event.pointerId)||state.layer._drag){state.layer._dragMoved=true;state.layer._onUp(eventFor(state,event,false));}
   state.layer._dragMoved=false;stop(event);
   suppressClick={container:state.layer._map?.getContainer?.()||document.getElementById('map'),until:performance.now()+400};
   (state.target.isConnected?state.target:state.marker).dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:event.clientX,clientY:event.clientY,button:0,detail:0}));
  }
  return;
 }
 if(state.layer._container?.isConnected){state.layer._dragMoved=true;state.layer._onUp(eventFor(state,event,false));var el=state.layer._container;if(el.hasPointerCapture?.(event.pointerId))el.releasePointerCapture(event.pointerId);}
 suppressClick={container:state.layer._map?.getContainer?.()||document.getElementById('map'),until:performance.now()+400};stop(event);
}
window.addEventListener('pointerup',end,true);window.addEventListener('pointercancel',end,true);
window.addEventListener('click',function(event){if(suppressClick&&event.detail>0&&performance.now()<suppressClick.until&&suppressClick.container?.contains(event.target)){suppressClick=null;stop(event);}},true);
window.addEventListener('dragstart',function(event){if(event.target.closest?.(markerSelector))event.preventDefault();},true);
})();


