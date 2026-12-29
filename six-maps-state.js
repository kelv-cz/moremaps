/* Two-finger zoom shared by the 3D stars, Milky Way, Local Galaxies and Laniakea.
   Wraps the scene's own one-finger handlers; mouse input passes straight through. */
window.rmSpacePinch=function(layer,min,max){
 var down=layer._onDown,move=layer._onMove,up=layer._onUp,points=new Map(),pinch=null;
 function gap(){var a=points.get(pinch.a),b=points.get(pinch.b);return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));}
 function point(ev){return {clientX:ev.clientX,clientY:ev.clientY,pointerId:ev.pointerId,pointerType:'touch',button:0,buttons:1,target:layer._container,preventDefault:function(){}};}
 layer._onDown=function(ev){
  if(ev.pointerType!=='touch')return down.call(this,ev);
  if(ev.isPrimary){points.clear();pinch=null;}
  points.set(ev.pointerId,point(ev));
  if(points.size<2)return down.call(this,ev);
  if(!pinch){var ids=Array.from(points.keys());pinch={a:ids[0],b:ids[1]};pinch.gap=gap();pinch.dist=layer._dist;}
  layer._drag=null;layer._dragMoved=true;ev.preventDefault();
 };
 layer._onMove=function(ev){
  if(ev.pointerType==='touch'&&points.has(ev.pointerId)){
   points.set(ev.pointerId,point(ev));
   if(pinch){layer._dist=Math.max(min,Math.min(max,pinch.dist*pinch.gap/gap()));layer._syncUrl(false);return;}
  }
  return move.call(this,ev);
 };
 layer._onUp=function(ev){
  if(ev&&ev.type==='pointercancel')layer._dragMoved=true;
  if(!ev||!points.delete(ev.pointerId)||!pinch)return up.apply(this,arguments);
  if(points.has(pinch.a)&&points.has(pinch.b))return;
  pinch=null;layer._syncUrl(true);
  // The finger that stays down continues as an ordinary drag, never as a tap.
  if(points.size){down.call(layer,points.values().next().value);layer._dragMoved=true;}
 };
};

/* Shared state and mobile layout for the six astronomical 3D scenes. */
(function(){
 var css=document.createElement('style');css.textContent=':root[data-rm-scene3d]:not([data-rm-scene3d=""]) #map>.mm-map-pane{display:none!important;}@media(max-width:700px){#map .rm-stars3d-popup::after{display:none!important;}#map:has(.rm-solar3d-popup) .rm-solar3d-size-control{display:none!important;}}';document.head.appendChild(css);
 var specs={solar:{name:'solar',units:149597870.7/6,unit:'km'},stars:{name:'stars',units:1,unit:'ly'},milkyway:{name:'milkyway',units:26700/(Math.log(Math.tan(Math.PI/4+30*Math.PI/360))*180/Math.PI-Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI)*6,unit:'ly'},'local-group':{name:'localgroup',units:1e6/6,unit:'ly'},laniakea:{name:'laniakea',units:1e6/.16,unit:'ly'},universe:{name:'universe',units:1e9,unit:'ly'}};
 function wantsScene(){var identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);return !!(identity&&specs[identity.key]&&identity.projection==='3d');}
 var openOn=RMCore.Popup.prototype.openOn;RMCore.Popup.prototype.openOn=function(){if(wantsScene())return this;return openOn.apply(this,arguments);};
 var openMapPopup=map.openPopup;map.openPopup=function(){if(wantsScene())return this;return openMapPopup.apply(this,arguments);};
 function active(){var identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href),key=identity&&identity.key||location.pathname.split('/')[1],spec=specs[key];if(!spec)return null;var layer=window['layer_'+spec.name+'_3d'];return layer&&map.hasLayer(layer)?{key:key,spec:spec,layer:layer}:null;}
 var writingScene=false;
 ['replaceState','pushState'].forEach(function(method){var original=history[method];history[method]=function(){
  var requested=window.__rmRequestedMapRoot;
  if(requested&&arguments[2]){var url=new URL(String(arguments[2]),location.href),parts=url.pathname.split('/').filter(Boolean);
   if(parts[0]===requested&&parts.length>1){
    var space=requested==='local-group'?'localgroup':requested;
    if(document.querySelector('#map .pop-wrap[data-rm-id][data-rm-space="'+space+'"]'))window.__rmRequestedMapRoot=null;
    else arguments[2]='/'+requested+url.search+url.hash;
   }
  }
  var result=original.apply(this,arguments);if(!writingScene){var a=active();if(a&&wantsScene()&&a.layer._syncUrl)a.layer._syncUrl(true);}return result;};});
 window.addEventListener('popstate',function(){window.__rmRequestedMapRoot=null;});
 // Names are much wider than their marks. Where two would overlap, only the
 // more important one stays; the other returns when the camera comes closer,
 // or when the pointer or focus reaches its mark.
 var crowdStyle=document.createElement('style');crowdStyle.textContent='#map#map#map#map#map#map#map#map .rm-stars3d-marker:not(:hover,:focus-visible,.rm-space3d-selected)>.rm-crowded-name{visibility:hidden!important}#map .rm-stars3d-marker:is(:hover,:focus-visible):has(>.rm-crowded-name){z-index:3000}';document.head.appendChild(crowdStyle);
 var sizeOrder=[/supercluster|superstructure|wall/,/large|void|proto/,/cluster/,/quasar/];
 function nameRank(el){
  if(el.__rmNameRank!=null)return el.__rmNameRank;
  var p=el.__rmFeature&&el.__rmFeature.properties||{},type=String(p.category||p.type||''),size=sizeOrder.findIndex(function(test){return test.test(type)&&!(test===sizeOrder[0]&&/proto|candidate/.test(type));});
  return el.__rmNameRank=el.querySelector('.rm-stars3d-tip-sun')?-1:(Number(el.__rmLz)||0)*10+(size<0?sizeOrder.length:size);
 }
 function crowdedNames(layer){
  var selected=window.rmObjectSelection.isSelected,items=[];
  (layer._markers||[]).forEach(function(el,index){
   var tip=el.querySelector('.rm-stars3d-tip');
   if(!tip||el.style.display==='none'||el.style.visibility==='hidden'||tip.style.display==='none')return;
   items.push({el:el,tip:tip,index:index,selected:selected(el)});
  });
  // The place of a name relative to its mark never changes: measure it once,
  // all new ones together. A selected name is larger, so it is measured apart.
  items.forEach(function(i){
   var key=(i.selected?'*':'')+i.tip.textContent;i.box=i.tip.__rmNameBox;
   if(i.box&&i.box.key===key)return;
   var a=i.el.getBoundingClientRect(),b=i.tip.getBoundingClientRect();if(!b.width)return;
   var x=a.left+a.width/2,y=a.top+a.height/2;
   i.box=i.tip.__rmNameBox={key:key,left:b.left-x,right:b.right-x,top:b.top-y,bottom:b.bottom-y};
  });
  items.sort(function(a,b){return Number(b.selected)-Number(a.selected)||nameRank(a.el)-nameRank(b.el)||a.index-b.index;});
  var taken=[];
  items.forEach(function(i){
   if(!i.box)return;
   var x=i.el.__rmScreenX,y=i.el.__rmScreenY,l=x+i.box.left-3,r=x+i.box.right+3,t=y+i.box.top,b=y+i.box.bottom;
   var hide=!i.selected&&taken.some(function(o){return l<o[1]&&r>o[0]&&t<o[3]&&b>o[2];});
   if(!hide)taken.push([l,r,t,b]);
   if(i.tip.classList.contains('rm-crowded-name')!==hide)i.tip.classList.toggle('rm-crowded-name',hide);
  });
 }
 // Every 3D marker is an 18 px box around its projected position, so collisions
 // need no layout reads. Laniakea keeps all of its marks.
 function markerCollision(layer,spec){
  var selected=window.rmObjectSelection.isSelected,boxes=[],ordered=(layer._markers||[]).slice();
  ordered.sort(function(a,b){return Number(selected(b))-Number(selected(a));});
  ordered.forEach(function(el){
   var value='';
   if(el.style.display!=='none'&&spec.name!=='laniakea'){
    var x=el.__rmScreenX,y=el.__rmScreenY;
    if(!selected(el)&&boxes.some(function(b){return Math.abs(x-b[0])<18&&Math.abs(y-b[1])<18;}))value='hidden';
    else boxes.push([x,y]);
   }
   if(el.style.visibility===value)return;
   el.style.visibility=value;
   // Hidden labels skip projection styles; place this one before it is shown.
   if(!value&&el.style.display!=='none')layer._projectOne(el,layer._container.clientWidth||1,layer._container.clientHeight||1,true);
  });
  crowdedNames(layer);
 }
 function patch(layer,spec){
  if(layer.__rmSixStatePatched)return;layer.__rmSixStatePatched=true;
  layer.getAttribution=function(){
   var names={solar:['layer_balls_map','layer_balls'],stars:['layer_stars_map','layer_stars'],milkyway:['layer_milkyway_map','layer_milkyway_0'],localgroup:['layer_localgroup_map','layer_localgroup'],laniakea:['layer_laniakea_map','layer_laniakea'],universe:['layer_universe_map','layer_universe']};
   var values=[],seen=[];
   function collect(item){if(!item||seen.indexOf(item)!==-1||item===layer)return;seen.push(item);var value=item.getAttribution?item.getAttribution():item.options&&item.options.attribution;if(value&&values.indexOf(value)===-1)values.push(value);if(item.eachLayer)item.eachLayer(collect);}
   (names[spec.name]||[]).forEach(function(name){collect(window[name]);});
   return values.join(', ');
  };if(map.attributionControl&&map.hasLayer(layer))map.attributionControl.addAttribution(layer.getAttribution());
  var sync=layer._syncUrl;if(sync)layer._syncUrl=function(){var was=writingScene;writingScene=true;try{return sync.apply(this,arguments);}finally{writingScene=was;}};
  var resize=layer._resize,position=layer._positionPopup,close=layer._closePopup;

  var show=layer._showFeaturePopup,project=layer._projectMarkers;
  if(show)layer._showFeaturePopup=function(){map.closePopup();var result=show.apply(this,arguments);
   var obj=arguments[0],feature=obj&&(obj.feature||obj),props=feature&&feature.properties||{},self=this;
   if(this._popup&&this.navFrom)window.rmObjectNavigation.ensureArrows(this._popup,spec.name==='universe'?this._popup.querySelector('.rm-pop'):this._popup,function(dir){self.navFrom(String(props.id||props.seq||props.name||''),dir);});
   if(this._syncUrl)this._syncUrl(true);return result;};
  if(project)layer._projectMarkers=function(){var stamp=performance.now(),camera=this._camera,view=camera&&camera.view;var state=[this._rotX,this._rotY,this._dist,this._solarElapsedDays,this._container.clientWidth,this._container.clientHeight,view&&view.offsetX,view&&view.offsetY,this._popup&&this._popup.textContent].join('|');if(this.__rmProjectState===state&&this.__rmCollisionStamp&&stamp-this.__rmCollisionStamp<200)return;this.__rmProjectState=state;var result=project.apply(this,arguments);if(this.__rmCollisionStamp&&stamp-this.__rmCollisionStamp<200)return result;this.__rmCollisionStamp=stamp;markerCollision(this,spec);return result;};
  // Limit work before the camera state is committed. A renderer-level veto
  // would otherwise discard the last drag/zoom while the scene thinks it drew.
  // Hand-driven views may use the full display rate; self-running motion stays at 30 fps.
  if(layer._animate){
   var animate=layer._animate,lastFrame=-Infinity,owner=null,drawnX,drawnY,drawnDist;
   function resume(){layer._animate();}
   layer._animate=function(){
    if(!this._container)return;
    var now=performance.now(),moved=drawnX!==this._rotX||drawnY!==this._rotY||drawnDist!==this._dist;
    if(owner===this._renderer&&now-lastFrame<(moved?12:33)){this._raf=requestAnimationFrame(resume);return;}
    owner=this._renderer;lastFrame=now;
    var result=animate.apply(this,arguments);
    drawnX=this._rotX;drawnY=this._rotY;drawnDist=this._dist;
    return result;
   };
  }
  var baseFov=layer._camera&&layer._camera.fov||45;
  function applyAspect(scene){var container=scene._container,w=container&&container.clientWidth,h=container&&container.clientHeight;if(scene._camera&&w&&h){scene._camera.fov=2*Math.atan(Math.tan(baseFov*Math.PI/360)*Math.max(1,h/w))*180/Math.PI;scene._camera.updateProjectionMatrix();}}
  if(resize){
   // onAdd registered the original resize before this patch. The shared
   // handler below is now the sole owner, also when the scene is reattached.
   map.off('resize',resize,layer);
   layer._resize=function(){var result=resize.apply(this,arguments);applyAspect(this);return result;};
  }
  if(position)layer._positionPopup=function(pop,x,y){
   if((spec.name==='universe'||spec.name==='laniakea'||spec.name==='milkyway'||spec.name==='stars'||spec.name==='solar'||spec.name==='localgroup') && window.rmUniversePopupLayout && window.rmUniversePopupLayout(this,pop))return;
   var result=position.apply(this,arguments),w=this._container.clientWidth,h=this._container.clientHeight;
   var button=pop.querySelector('.rm-countries-globe-popup-close');if(button)button.setAttribute('aria-label','Close detail');
   if(w<=700){var scale=document.querySelector('.mm-control-scale'),edge=scale?scale.getBoundingClientRect().top-this._container.getBoundingClientRect().top:h-50;
    pop.style.setProperty('top','auto','important');pop.style.setProperty('bottom',Math.round(h-edge+5)+'px','important');pop.style.setProperty('left','50%','important');pop.style.setProperty('transform','translate(-50%,0)','important');pop.style.setProperty('width',(w-24)+'px','important');pop.style.setProperty('max-height',Math.max(100,edge-65)+'px','important');
    pop.style.overflowY=pop.scrollHeight>Math.max(100,edge-65)?'auto':'visible';
    if(this._camera&&this._camera.setViewOffset){var freeTop=Math.max(64,edge-5-pop.offsetHeight);this._camera.setViewOffset(w,h,0,h/2-(56+freeTop)/2,w,h);}
   }else{['top','bottom','left','transform','width','max-height','overflow-y'].forEach(function(k){pop.style.removeProperty(k);});if(this.__rmNavigationOffsetRoot!==pop&&this._camera&&this._camera.clearViewOffset)this._camera.clearViewOffset();position.apply(this,arguments);}
   if(spec.name!=='solar'&&w>700&&!pop.classList.contains('rm-popup-docked')){
    var bounds=pop.getBoundingClientRect(),container=this._container.getBoundingClientRect();
    var dy=Math.max(12-(bounds.top-container.top),Math.min(0,h-12-(bounds.bottom-container.top)));
    var dx=Math.max(12-(bounds.left-container.left),Math.min(0,w-12-(bounds.right-container.left)));
    if(dy)pop.style.top=(parseFloat(pop.style.top)||y)+dy+'px';
    if(dx)pop.style.left=(parseFloat(pop.style.left)||x)+dx+'px';
   }
   return result;
  };
  if(close)layer._closePopup=function(){if(this._camera&&this._camera.clearViewOffset)this._camera.clearViewOffset();return close.apply(this,arguments);};
  applyAspect(layer);
 }
 map.on('layeradd',function(event){Object.keys(specs).some(function(key){var spec=specs[key],layer=window['layer_'+spec.name+'_3d'];if(layer===event.layer){patch(layer,spec);if(layer._resize)map.off('resize',layer._resize,layer);return true;}return false;});});
 map.on('popupopen',function(event){if(wantsScene()){var el=event.popup&&event.popup.getElement();map.closePopup();if(el)el.remove();}});
 function sceneVisibility(){var a=active();document.documentElement.setAttribute('data-rm-scene3d',a?a.key:'');}map.on('layeradd layerremove baselayerchange',sceneVisibility);
 // One renderer resize per host resize, including a stationary selected object.
 map.on('resize',function(){var a=active();if(!a)return;
  patch(a.layer,a.spec);var layer=a.layer;layer.__rmProjectState=null;
  if(layer._resize)layer._resize();
  if(layer._popup&&layer._positionPopup){var r=layer._popup.getBoundingClientRect(),c=layer._container.getBoundingClientRect();layer._positionPopup(layer._popup,r.left-c.left+r.width/2,r.bottom-c.top);}
 });
 var scale=window.__rmScaleControl,original=scale&&scale._update;
 if(scale)scale._update=function(){var a=active();if(!a||!a.layer._camera)return original.apply(this,arguments);sceneVisibility();patch(a.layer,a.spec);if(map.attributionControl&&map.attributionControl._container)map.attributionControl._container.style.setProperty('display','block','important');var camera=a.layer._camera,h=a.layer._container.clientHeight,w=a.layer._container.clientWidth,depth=Number(a.layer._dist)||camera.position.length();var units=a.spec.units;
  
  var perPx=2*depth*Math.tan(camera.fov*Math.PI/360)/h*units,max=Math.min(this.options.maxWidth||195,w-20),value=max*perPx;
  if(!isFinite(value)||value<=0)return;var power=Math.pow(10,Math.floor(Math.log10(value))),ratio=value/power,round=(ratio>=5?5:ratio>=2?2:1)*power;
  this._mLine.style.display='';this._mLine.style.width=(round/perPx)+'px';var label=(a.spec.unit==='ly'?this._formatLightYearsLabel(round):round.toLocaleString(document.documentElement.lang==='cs'?'cs-CZ':'en-US')+' km');if(this._mLine.textContent!==label)this._mLine.textContent=label;this._mLine.title=document.documentElement.lang==='cs'?(a.key==='solar'?'Vzdálenost uprostřed roviny 3D pohledu; lineární měřítko, 6 jednotek na AU':'Vzdálenost uprostřed 3D pohledu'):(a.key==='solar'?'Distance at the centre plane; linear scale, 6 units per AU':'Distance at the centre plane of the 3D view');
 };
 setInterval(function(){if(active()&&scale)scale._update();},150);
})();

/* Solar keeps all overlapping labels and markers visible. */
(function(){var queued=false;function update(){queued=false;if(!/^\/(stars|milkyway|local-group|universe)(\/|$)/.test(location.pathname)||window.RMRouteIdentity.activeLayer('2'))return;var selected=map._popup&&map._popup._source&&map._popup._source._icon,boxes=[];var icons=Array.prototype.slice.call(map.getContainer().querySelectorAll('.mm-marker-icon'));icons.sort(function(a,b){return Number(b===selected)-Number(a===selected);});icons.forEach(function(el){el.style.visibility='';var r=el.getBoundingClientRect();if(el!==selected&&boxes.some(function(b){return r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top;}))el.style.visibility='hidden';else boxes.push(r);});}
 map.on('zoomend moveend resize layeradd',function(){if(!queued){queued=true;requestAnimationFrame(update);}});
})();

