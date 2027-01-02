/* 2D and 3D Earth, Moon and Mars are one map each: the switch carries the place, the zoom, the selected
   object, the lighting, the measurement and the pin over to the other projection. */
(function(){'use strict';
 const D=Math.PI/180,LIMIT=85.0511287798066,BLEND=3;
 const merc=lat=>Math.log(Math.tan(Math.PI/4+Math.max(-LIMIT,Math.min(LIMIT,lat))*D/2))/D;
 const unmerc=y=>Math.atan(Math.sinh(y*D))/D;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=lng=>((lng+180)%360+360)%360-180;
 // What differs between the maps. The Moon and Mars globes have no narrowing lens, so they end sooner.
 const planet=key=>{const cap=key==='moon'?'Moon':'Mars';return {key,title:cap,turn:0,maxGlobe:13.5,maxFlat:key==='moon'?18:12,
  globes:()=>[window['layer_'+key+'_globe']],flat:()=>window['layer_'+key+'_2d'],view:'rm'+cap+'FlatView',apply:'rm'+cap+'FlatApplyView',
  state2d:'__rm'+cap+'2DView',state3d:'__rm'+cap+'3DView',named:{'2d':key+':map','3d':key+':globe'}};};
 const BODIES={earth:{key:'earth',title:'Earth',turn:-90,maxGlobe:19,maxFlat:20,globes:()=>[window.layer_eez_globe,window.layer_countries_globe],flat:()=>window.layer_earth_2d,
  view:'rmEarthFlatView',apply:'rmEarthFlatApplyView',state2d:'__rmEarth2DState',named:{'2d':'countries:classic','3d':'countries:globe'}},moon:planet('moon'),mars:planet('mars')};
 let body=BODIES.earth;
 const keyNow=()=>window.RMRouteIdentity.resolve(location.href)?.key;
 const globe=()=>body.globes().find(g=>g&&map.hasLayer(g)&&g._container)||null;
 const flat=()=>{const f=body.flat();return f&&map.hasLayer(f)&&f._container?f:null;};
 function lensAt(z,lat,s){
  return body.key==='earth'?rmEarthGlobeDetailLens({_container:{clientWidth:s.w,clientHeight:s.h}},zoomToState(z),lat*D)
   :{distance:zoomToState(z),fov:2*Math.atan(Math.tan(19*D)*Math.max(1,s.h/s.w))/D};
 }
 const size=()=>{const s=map.getSize();return {w:Math.max(1,s.x),h:Math.max(1,s.y)};};
 // The continuous zoom of the globe. The address keeps one decimal place only.
 const stateToZoom=d=>d>=1.7?(5.2-d)/.35:10+(1.7-d)/.15;
 const zoomToState=z=>z<=10?5.2-z*.35:Math.max(.35,1.7-(z-10)*.15);

 // How far the whole globe has to be to fit the free part of the map.
 function wholeState(s,free){
  const tangent=Math.tan(19*D)*Math.max(1,s.h/s.w),focal=s.h/(2*tangent);
  let radius=Math.min(s.w,s.h)/2;
  // The globe stays in the middle of the map, also beside an open detail.
  if(free)radius=clamp(Math.min(free.cx+free.width/2-s.w/2,free.cy+free.height/2-s.h/2),radius*.7,radius);
  return clamp(Math.sqrt(1+(focal/radius)**2),1.7,4.85);
 }
 window.rmEarthWholeGlobeZoom=(layer,free)=>{
  const c=layer?._container;return clamp(stateToZoom(wholeState(c?{w:Math.max(1,c.clientWidth),h:Math.max(1,c.clientHeight)}:size(),free)),1,10);
 };
 const home=()=>{const v=window.rmDefaultViewForBasemap?.(body.title,'map');return v&&v.center?{lat:Number(v.center[0]),lng:Number(v.center[1]),z:Number(v.zoom)}:{lat:14,lng:0,z:2.4};};
 // The flat zoom with the same scale in the middle of the map.
 function sameScale(z,lat,s){
  const lens=lensAt(z,lat,s);
  const perRadian=s.h/(2*Math.tan(lens.fov*D/2))/(lens.distance-1);
  return Math.log2(perRadian*Math.max(.05,Math.cos(lat*D))*D*360/256);
 }
 // The whole globe answers to the whole flat map; closer up the scales agree.
 const weight=(z,whole)=>clamp((z-whole)/BLEND,0,1);
 function flatZoom(z,lat,s,whole){
  const t=weight(z,whole),h=home().z;return h+t*(Math.max(h,sameScale(z,lat,s))-h);
 }
 function toFlat(v,s,free){
  const whole=Math.max(1,stateToZoom(wholeState(s,free))),t=weight(v.z,whole),z=clamp(flatZoom(v.z,v.lat,s,whole),0,body.maxFlat);
  // An overview does not run past the edges of the flat map.
  const ppu=256*2**z/360,hw=Math.max(0,180-s.w/2/ppu),hh=Math.max(0,180-s.h/2/ppu),y=merc(v.lat);
  const mid=home(),cx=hw?clamp(v.lng,-hw,hw):mid.lng,cy=hh?clamp(y,-hh,hh):merc(mid.lat);
  return {lat:unmerc(cy+t*(y-cy)),lng:cx+t*(v.lng-cx),z};
 }
 function toGlobe(v,s,free){
  const lat=clamp(v.lat,-77,77),whole=Math.max(1,stateToZoom(wholeState(s,free)));
  let a=whole,b=body.maxGlobe;
  if(flatZoom(a,lat,s,whole)>=v.z)return {lat,lng:wrap(v.lng),z:a};
  for(let i=0;i<40;i++){const m=(a+b)/2;if(flatZoom(m,lat,s,whole)<v.z)a=m;else b=m;}
  return {lat,lng:wrap(v.lng),z:(a+b)/2};
 }

 // ---- What is on the map now
 function capture(mode){
  if(mode==='3d'){
   const g=globe();if(!g)return null;
   return {lat:g._rotX/D,lng:wrap(body.turn-g._rotY/D),z:stateToZoom(g._zoom),far:g._zoom>5.02?g._zoom:0};
  }
  const v=flat()&&window[body.view]?.();return v?{lat:Number(v.lat),lng:Number(v.lng),z:Number(v.z)}:null;
 }
 const kinds={3:'eez',4:'capitals',5:'flags',6:'coats',37:'countries'};
 function kindNow(){const ids=String(new URLSearchParams(location.search).get('v')||'').split('-');return kinds[['3','4','5','6','37'].find(id=>ids.includes(id))]||'';}
 const choice=()=>{const all=window.RMLayers.choiceIds();return String(new URLSearchParams(location.search).get('v')||'').split('-').filter(id=>all.includes(id)).sort().join('-');};
 const dataOf=k=>window[k==='eez'?'json_eez':k==='capitals'?'json_cities':'json_'+k]?.features||[];
 const slugOf=(k,p)=>String(window.rmSlugForFeature?.(k==='capitals'?'countries':k,p)||'');
 function selection(scene){
  const root=scene?._popup;
  if(!root?.isConnected)return null;
  if(body.key!=='earth'){
   const f=scene._activeFeature||scene._selectedFeature;
   return f?.properties?{kind:body.key,slug:slugOf(body.key,f.properties),feature:f}:null;
  }
  const entry=window.RMLayers.activeEntry(),kind=kindNow();
  if(!kind){let f=null;try{f=entry?.api?.fitFeature?.();}catch(_){}return f?{feature:f}:null;}
  const feature=scene._activeCapitalItem?.feature||scene._activeFeature||scene._selectedFeature;
  // Flags and coats on the globe keep only their address.
  const slug=feature?.properties&&slugOf(kind,feature.properties)||window.RMRouteIdentity.detailSlug('earth');
  return slug?{kind,slug,feature:feature||dataOf(kind).find(f=>slugOf(kind,f.properties||{})===slug)||null}:null;
 }
 // Middle and rough size of every part of the object.
 function parts(feature){
  const g=feature?.geometry,c=g?.coordinates;if(!c)return [];
  const rings=g.type==='Point'?[[c]]:g.type==='MultiPoint'?c.map(p=>[p]):g.type==='LineString'?[c]:g.type==='MultiLineString'?c:g.type==='Polygon'?[c[0]||[]]:g.type==='MultiPolygon'?c.map(p=>p[0]||[]):[];
  return rings.filter(r=>r.length).map(r=>{
   let w=1/0,e=-1/0,n=-1/0,s=1/0;for(const p of r){w=Math.min(w,p[0]);e=Math.max(e,p[0]);s=Math.min(s,p[1]);n=Math.max(n,p[1]);}
   const lat=(s+n)/2;return {lat,lng:(w+e)/2,area:Math.max(1e-6,(e-w)*(n-s)*Math.cos(lat*D)),w,e,s,n};
  }).sort((a,b)=>b.area-a.area);
 }
 function seen(mode,v,p,s,free){
  const right=free?free.cx+free.width/2:s.w,bottom=free?free.cy+free.height/2:s.h;let x,y;
  if(mode==='2d'){
   const ppu=256*2**v.z/360;
   // A large area counts when any of it is on the map.
   const left=s.w/2+(p.w-v.lng)*ppu,end=s.w/2+(p.e-v.lng)*ppu,top=s.h/2-(merc(p.n)-merc(v.lat))*ppu,low=s.h/2-(merc(p.s)-merc(v.lat))*ppu;
   return end>=0&&left<=right&&low>=0&&top<=bottom;
  }
  const lens=lensAt(v.z,v.lat,s),f=s.h/(2*Math.tan(lens.fov*D/2));
  return [[clamp(v.lat,p.s,p.n),clamp(v.lng,p.w,p.e)],[p.lat,p.lng]].some(([lat,lng])=>{
   const a=lat*D,b=(lng-v.lng)*D,c=v.lat*D,z=Math.sin(c)*Math.sin(a)+Math.cos(c)*Math.cos(a)*Math.cos(b);
   if(z<1/lens.distance+.08)return false;
   x=s.w/2+Math.cos(a)*Math.sin(b)*f/(lens.distance-z);y=s.h/2-(Math.cos(c)*Math.sin(a)-Math.sin(c)*Math.cos(a)*Math.cos(b))*f/(lens.distance-z);
   return x>=0&&x<=right&&y>=0&&y<=bottom;
  });
 }
 // An object that was in sight stays in sight.
 function keepInSight(from,to,v,target,feature,s,free){
  const all=parts(feature);if(!all.length)return target;
  const had=all.filter(p=>seen(from,v,p,s,free));
  if(!had.length||had.some(p=>seen(to,target,p,s,free)))return target;
  return {...target,lat:to==='3d'?clamp(had[0].lat,-77,77):had[0].lat,lng:had[0].lng};
 }

 // ---- Switching
 let job=null,last=null,generation=0;
 const near=(a,b)=>a&&b&&Math.abs(a.z-b.z)<.06&&Math.abs(a.lat-b.lat)<.02+8/2**b.z&&Math.abs(wrap(a.lng-b.lng))<.02+8/2**b.z;
 const lights=()=>({night:!!document.querySelector('.rm-day-night-row input')?.checked,clouds:!!document.querySelector('.rm-clouds-row input')?.checked});
 function begin(to){
  job=null;const key=keyNow();if(!BODIES[key])return;
  if(body!==BODIES[key]){body=BODIES[key];last=null;}
  const from=globe()?'3d':flat()?'2d':'';if(!from||from===to)return;
  const view=capture(from);if(!view||![view.lat,view.lng,view.z].every(Number.isFinite))return;
  const scene=from==='3d'?globe():flat(),s=size();let free=null,picked=null;
  try{picked=selection(scene);}catch(_){}
  try{if(scene._popup?.isConnected)free=window.rmNavigationFitArea?.(scene._container,scene._popup)||null;}catch(_){}
  let target;
  // Nothing moved since the last switch: return to exactly the same view.
  if(last&&last.to===from&&last.w===s.w&&last.h===s.h&&near(view,last.target))target=last.view;
  else target=keepInSight(from,to,view,to==='3d'?toGlobe(view,s,free):toFlat(view,s,free),picked?.feature,s,free);
  last={to,view,target,w:s.w,h:s.h};
  let pin=null,line=null;
  try{pin=window.rmCoordsTopIsOn?.()&&(window.rmCoordsGetLatLng?.()||scene._popup?.__rmCoordsGlobe&&scene.__rmCoordsGlobeLatLng)||null;if(pin)pin={lat:Number(pin.lat),lng:Number(pin.lng),note:new URLSearchParams(location.search).get('t')||''};}catch(_){}
  try{if(window.rmMeasureTopIsOn?.())line=from==='2d'?(scene._measurePts||[]).map(p=>({lat:unmerc(-p.z),lng:p.x})):window.rmMeasureGetPoints();}catch(_){}
  if(key!=='earth')window.rmMapViewStateIsolation?.cancelPendingProjection(key);
  job={id:++generation,key,from,to,view,target,picked,pin,line,choice:key==='earth'?choice():'',lighting:lights()};
 }
 // Called once the outgoing view is stored and before the incoming one is read.
 function views(){
  if(!job)return;
  const all=window.__rmNamedMapViews=window.__rmNamedMapViews||{},name=m=>body.named[m];
  all[name(job.from)]={lat:job.view.lat,lng:job.view.lng,z:job.view.z};
  all[name(job.to)]={lat:job.target.lat,lng:job.target.lng,z:job.target.z};
  const t=job.target;
  if(job.to==='2d')window[body.state2d]={lat:t.lat,lng:t.lng,zoom:t.z,lighting:job.lighting};
  else{job.globeView=globeView(t);if(body.state3d)window[body.state3d]=job.globeView;}
  return job.globeView||null;
 }
 const globeView=t=>({rotX:t.lat*D,rotY:(body.turn-t.lng)*D,zoom:t.far||zoomToState(t.z)});
 function apply(j){
  const t=j.target;
  if(j.to==='2d'){window[body.apply]?.(t.lat,t.lng,t.z);return;}
  const g=globe();if(!g)return;
  Object.assign(g,{_rotX:j.globeView.rotX,_rotY:j.globeView.rotY,_zoom:j.globeView.zoom});
  if(g._group){g._group.rotation.x=g._rotX;g._group.rotation.y=g._rotY;g._group.updateMatrixWorld?.(true);}
  g.__rmLabelFrameState=null;g.__rmGlobeTilesDirty=true;g._syncUrl?.(true);
 }
 function open(j){
  const {kind,slug}=j.picked;
  if(body.key!=='earth'){
   const s=j.to==='2d'?flat():globe(),f=j.picked.feature;if(!s||!s._markers?.length)return false;
   if(j.to==='2d')s._showFeaturePopup(f,0,0);
   else{const w=s._container.clientWidth/2,h=s._container.clientHeight/2;s._showFeaturePopup(f,w,h,{__rmRestoreOnly:true,__rmRestoreAnchor:{x:w,y:h}});}
   return !!s._popup;
  }
  if(j.to==='2d'){
   const s=flat(),f=dataOf(kind).find(f=>slugOf(kind,f.properties||{})===slug);if(!s||!f)return false;
   s.openFeature(f,kind,null);return !!s._popup;
  }
  const g=globe();if(!g||(kind==='eez')!==!!g._isEez)return false;
  if(kind==='capitals'){const f=g._capitalsVisible&&g._findCapitalBySlug?.(slug);return !!f&&g._openCapitalPopupForFeature(f,false)===true;}
  const f=g.findFeatureBySlug(slug,kind);if(!f)return false;
  if(kind==='flags'||kind==='coats'){
   if(!g._iconMode)return false;
   return g._openIconPopupForFeature(f,true)===true;
  }
  if(!g._sourceData?.features?.length)return false;
  const r=g._container.getBoundingClientRect(),c=g._featureCenter(f);
  g._showPopup(f,r.left+r.width/2,r.top+r.height/2,c.lon,c.lat,false,true);
  return !!g._popup?.isConnected;
 }
 function finish(){
  const j=job;job=null;if(!j)return;
  let tries=200,placed=false;
  const moved=()=>{stop=true;};let stop=false;
  // The first touch of the new map takes over its camera.
  const release=()=>['pointerdown','wheel','keydown'].forEach(t=>window.removeEventListener(t,moved,true));
  ['pointerdown','wheel','keydown'].forEach(t=>window.addEventListener(t,moved,true));
  (function run(){
   if(j.id!==generation||keyNow()!==j.key||j.key==='earth'&&choice()!==j.choice||!tries--){release();return;}
   const scene=j.to==='3d'?globe():flat();
   if(!scene||j.to==='3d'&&!scene._group){setTimeout(run,60);return;}
   if(!placed){placed=true;tools(j,scene);if(!stop)apply(j);}
   if(j.picked?.slug&&!scene._popup){
    let opened=false;const now=stop?capture(j.to):null;try{opened=open(j);}catch(_){}
    if(!opened){setTimeout(run,100);return;}
    // Opening a detail may turn to its object; the view stays where it was.
    if(now){const t=j.target,g=j.globeView;j.target=now;if(g)j.globeView=globeView(now);apply(j);j.target=t;j.globeView=g;}else apply(j);
   }
   release();
  })();
 }
 function tools(j,scene){
  try{
   if(j.line){
    window.rmMeasureTopEnable?.(true);
    if(j.line.length){window.rmMeasureSetPoints?.(j.line);if(j.to==='2d')scene._restoreLegacyMeasure?.();}
   }
   else if(j.pin){
    window.rmCoordsTopEnable?.(true);
    // The usual way would keep turning the Moon and Mars to the pin for a while.
    if(j.key!=='earth'&&j.to==='3d')window.rmSpaceGlobeShowCoordsPopup?.(j.pin);else window.rmCoordsPlaceLatLng?.({lat:j.pin.lat,lng:j.pin.lng},j.pin.note);}
  }catch(_){}
 }
 // Before the page closes the open detail for the switch.
 window.addEventListener('click',e=>{const b=e.target.closest?.('.rm-countries-mode-btn[data-mode],.rm-moon-projection-mode :is([data-projection],[data-proj])');if(b)begin((b.dataset.projection||b.dataset.proj||b.dataset.mode)==='globe'?'3d':'2d');},true);
 window.rmEarthProjectionSwitch={owns:key=>!!job&&job.key===key,views,finish,toFlat,toGlobe,parts};
})();
