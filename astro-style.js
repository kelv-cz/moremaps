/* Shared 2D astronomy selection, label and home-location presentation. */
(function(){
 var map=window.map,ring=null,home=null,selected=[];
 if(!map)return;
 function route(){var key=location.pathname.split('/')[1];document.documentElement.setAttribute('data-rm-astro-map',/^(moon|mars|stars|milkyway|local-group|laniakea|universe)$/.test(key)?key:'');return key;}
 function clear(){if(ring){map.removeLayer(ring);ring=null;}selected.forEach(function(el){el.classList.remove('rm-astro-selected-label');});selected=[];}
 function addRing(ll,cls){var pane=map.getPane('rmAstroStylePane')||map.createPane('rmAstroStylePane');pane.style.zIndex='720';pane.style.pointerEvents='none';return RMCore.marker(ll,{pane:'rmAstroStylePane',interactive:false,keyboard:false,icon:RMCore.divIcon({className:cls,html:'',iconSize:[21,21],iconAnchor:[10.5,10.5]})}).addTo(map);}
 function decorate(){
  var key=route();
  document.querySelectorAll('.rm-star2d-label-marker').forEach(function(el){el.classList.toggle('rm-astro-home-label',el.textContent==='Sun');});
  if(home){map.removeLayer(home);home=null;}
  if(document.documentElement.getAttribute('data-rm-scene3d'))return;
  var targetName=({'milkyway':'Sun','local-group':'Milky Way','laniakea':'Local Galaxies'})[key];
  var group=({'milkyway':window.layer_milkyway_0,'local-group':window.layer_localgroup,'laniakea':window.layer_laniakea,'universe':window.layer_universe})[key],found=null;
  function find(layer){if(!layer||found)return;var p=layer.feature&&layer.feature.properties;if(p&&([targetName,'Local Group'].includes(p.name))&&layer.getLatLng){found=layer;return;}if(layer.eachLayer)layer.eachLayer(find);}
  if(targetName&&group&&map.hasLayer(group))find(group);
  if(found&&key!=='local-group'&&key!=='laniakea'&&key!=='milkyway')home=addRing(found.getLatLng(),'rm-astro-home-ring');
 }
 function sync(event){
  clear();var key=route(),popup=event&&event.type==='popupclose'?null:map._popup,source=popup&&popup._source;
  if(!source||!source.feature||!map.hasLayer(popup)||!map.hasLayer(source)||document.documentElement.getAttribute('data-rm-scene3d'))return;
  var activeGroup=({'milkyway':window.layer_milkyway_0,'local-group':window.layer_localgroup,'laniakea':window.layer_laniakea,'universe':window.layer_universe,'stars':window.layer_stars})[key];
  if(!['moon','mars'].includes(key)&&(!activeGroup||!map.hasLayer(activeGroup)))return;
  var props=source.feature.properties||{},id=String(props.id||''),name=String(props.name||'');
  if(['moon','mars'].includes(key))document.querySelectorAll('.rm-moon-tip,.rm-mars-tip').forEach(function(el){if(el.textContent.replace(/\d{4}$/, '').trim()===name){el.classList.add('rm-astro-selected-label');selected.push(el);}});
  document.querySelectorAll('.rm-stars3d-marker').forEach(function(el){var p=el.__rmFeature&&el.__rmFeature.properties;if(el.getAttribute('aria-label')===name||(p&&id&&String(p.id||'')===id)){el.classList.add('rm-astro-selected-label');selected.push(el);}});
  if(!['moon','mars','milkyway','local-group','laniakea'].includes(key)||!source.getLatLng)return;
  var sourceEl=source.getElement&&source.getElement();
  if(['moon','mars'].includes(key)&&sourceEl&&sourceEl.querySelector('.rm-moon-flag-marker,.rm-mars-flag-marker'))return;
  ring=addRing(source.getLatLng(),'rm-astro-selected-ring');
 }
 var frame=0;function schedule(){if(frame)return;frame=requestAnimationFrame(function(){frame=0;decorate();sync();});}
 map.on('popupopen popupclose',sync);map.on('baselayerchange layeradd layerremove',function(e){var cls=e.layer&&e.layer.options&&e.layer.options.icon&&e.layer.options.icon.options.className;if(e.layer===ring||e.layer===home||/^rm-astro-(selected|home)-ring$/.test(cls||''))return;if(e.type==='baselayerchange'||e.type==='layerremove'){clear();if(home){map.removeLayer(home);home=null;}}schedule();});
 window.addEventListener('popstate',schedule);route();schedule();
})();
