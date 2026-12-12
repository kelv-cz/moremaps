/* Separate flat-map coordinates from each astronomical scene's camera. */
(function(){
 'use strict';
 var views={};
 var names={solar:'Solar System',stars:'Nearest Stars',milkyway:'Milky Way','local-group':'Local Galaxies',laniakea:'Laniakea Supercluster',universe:'Visible Universe'};
 function read(){var q=new URLSearchParams(location.search),view={};['lat','lng','z','space3d'].forEach(function(k){if(q.has(k))view[k]=q.get(k);});return view;}
 function write(view,scene){
  var q=new URLSearchParams(location.search);
  ['lat','lng','z','space3d'].forEach(function(k){q.delete(k);if(view[k]!=null)q.set(k,String(view[k]));});
  window.RMRouteIdentity.setLayer(q,'2',scene);
  history.replaceState(history.state,'',location.pathname+'?'+q.toString()+location.hash);
 }
 function defaultFlat(key){if(key==="laniakea")return {lat:0,lng:0,z:3};var d=window.rmDefaultViewForBasemap?window.rmDefaultViewForBasemap(names[key],"map"):{center:[26,11],zoom:3};return {lat:d.center[0],lng:d.center[1],z:d.zoom};}
 window.rmIndependentSpaceViews={
  enter:function(key,boot){
   if(!names[key])return;
   var state=views[key]||(views[key]={}),identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
   if(identity&&identity.projection==='3d'){
    if(!state.flat){state.flat=defaultFlat(key);state.flatIsDefault=true;}
    return; // An explicit shared 3D link belongs to this camera.
   }
   state.flatIsDefault=false;
   var c=window.map.getCenter();state.flat={lat:c.lat,lng:c.lng,z:window.map.getZoom()};
   if(boot)['lat','lng','z','space3d','v'].forEach(function(k){boot[k]=null;});
   write(state.scene||{},true);
  },
  leave:function(key,skipUrl){
   if(!names[key]||skipUrl)return;
   var state=views[key]||(views[key]={});state.scene=read();var resetDefaultFlat=key==='laniakea'&&state.flatIsDefault;
   var flat=state.flat||defaultFlat(key);write(flat,false);
   var snap=window.map.options.zoomSnap;
   if((key==='universe'||key==='laniakea'||key==='local-group'||key==='milkyway'||key==='stars'||key==='solar'))window.map.options.zoomSnap=0;
   try{window.map.setView([Number(flat.lat),Number(flat.lng)],Number(flat.z),{animate:false});if(resetDefaultFlat){var flatScene=window.__rmFlatHomeScenes&&window.__rmFlatHomeScenes[names[key]];if(flatScene&&flatScene.resetHome)flatScene.resetHome();state.flatIsDefault=false;}}
   finally{window.map.options.zoomSnap=snap;}
  }
 };
})();
