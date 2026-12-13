/* Shared Moon/Mars lighting. Mean IAU orientation, approximate solar ephemeris.
 * https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc
 * Lighting uses the same geographic basis in Mercator and the Three.js sphere. */
(function () {
 'use strict';
 var map=window.map,RMCore=window.RMCore;if(!map||!RMCore)return;
 function stateParam(kind,name){return kind+'-'+name;}
 function readState(kind){
  var params=new URLSearchParams(location.search||''),max=kind==='moon'?10000:2000,speed=parseInt(params.get(stateParam(kind,'rotation-speed')),10);
  return {mapNight:params.get(stateParam(kind,'night-2d'))==='1',globeNight:params.get(stateParam(kind,'night-3d'))==='1',rotate:params.get(stateParam(kind,'rotation'))==='1',speed:isFinite(speed)?Math.max(1,Math.min(max,speed)):200,period:kind==='moon'?2360591.5:88642.7};
 }
 var R=Math.PI/180,states={moon:readState('moon'),mars:readState('mars')},entries=[],last=performance.now(),stamp=-1;
 function writeState(kind){
  var state=states[kind];if(!state)return;
  var params=new URLSearchParams(location.search||'');
  [[stateParam(kind,'night-2d'),state.mapNight],[stateParam(kind,'night-3d'),state.globeNight],[stateParam(kind,'rotation'),state.rotate]].forEach(function(pair){if(pair[1])params.set(pair[0],'1');else params.delete(pair[0]);});
  if(state.speed===200)params.delete(stateParam(kind,'rotation-speed'));else params.set(stateParam(kind,'rotation-speed'),String(state.speed));
  var query=params.toString(),next=location.pathname+(query?'?'+query:'')+(location.hash||'');
  if(next!==location.pathname+location.search+(location.hash||''))history.replaceState(history.state,'',next);
 }
 function restoreState(){states.moon=readState('moon');states.mars=readState('mars');}
 function body(){var m=location.pathname.match(/^\/(?:cz\/)?(moon|mars)(\/|$)/);return m?m[1]:null;}
 function routeStateKey(){var params=new URLSearchParams(location.search||''),names=['moon-night-2d','moon-night-3d','moon-rotation','moon-rotation-speed','mars-night-2d','mars-night-3d','mars-rotation','mars-rotation-speed'];return location.pathname+'|'+(params.get('g')==='1'?'3d':'2d')+'|'+names.map(function(name){return name+'='+(params.get(name)||'');}).join('&');}
 var lastRouteStateKey=routeStateKey();
 function earthPage(){return /^\/earth(?:\/|$)/.test(location.pathname)||(document.body&&document.body.classList.contains('earth'));}
 function globe(b){var g=window['layer_'+b+'_globe'];return g&&map.hasLayer(g)&&g._group?g:null;}
 function solar(b){
  var d=Date.now()/86400000+2440587.5-2451545,t=d/36525;
  // Mean heliocentric orbit; eccentric anomaly solved iteratively.
  var a=b==='mars'?1.52371:1,e=b==='mars'?.093394:.016711;
  var peri=(b==='mars'?-23.943+ .4444*t:102.9377+.3233*t)*R;
  var mean=((b==='mars'?-4.5534+19140.3027*t:100.4646+35999.3724*t)*R-peri),E=mean;
  for(var i=0;i<6;i++)E-=(E-e*Math.sin(E)-mean)/(1-e*Math.cos(E));
  var lon=Math.atan2(Math.sqrt(1-e*e)*Math.sin(E),Math.cos(E)-e)+peri+Math.PI;
  var eps=23.43928*R,sv=[Math.cos(lon),Math.sin(lon)*Math.cos(eps),Math.sin(lon)*Math.sin(eps)];
  var ra=(b==='moon'?269.9949+.0031*t:317.68143-.1061*t)*R,dec=(b==='moon'?66.5392+.013*t:52.8865-.0609*t)*R;
  var w=(b==='moon'?38.3213+13.17635815*d:176.630+350.89198226*d)*R;
  var u=[-Math.sin(ra),Math.cos(ra),0],v=[-Math.sin(dec)*Math.cos(ra),-Math.sin(dec)*Math.sin(ra),Math.cos(dec)],p=[Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec)];
  function dot(q){return sv[0]*q[0]+sv[1]*q[1]+sv[2]*q[2];}
  var x=dot(u),y=dot(v);return {x:-x*Math.sin(w)+y*Math.cos(w),y:dot(p),z:x*Math.cos(w)+y*Math.sin(w)};
 }
 var direction=null;
 function viewMode(kind){return new URLSearchParams(location.search||'').get('g')==='1'?'globe':'map';}
 function nightOn(kind,mode){return !!states[kind][(mode||viewMode(kind))+'Night'];}
 window.rmPlanetLightingState=function(kind){return {on:nightOn(kind,'map'),direction:solar(kind)};};
 var layoutStyle=document.createElement('style');
 layoutStyle.textContent='#map#map#map#map#map .rm-subcontrol .rm-moon-filter-rows>.rm-moon-silence-row{grid-column:auto!important;display:flex!important;align-items:center!important;justify-content:space-between!important;position:static!important;transform:none!important;margin:0!important;padding:0!important;width:auto!important;gap:4px!important;}'+
 '#map#map#map#map#map .rm-subcontrol .rm-planet-terrain{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;column-gap:8px!important;margin-top:8px!important;}'+
 '#map#map#map#map#map .rm-subcontrol .rm-planet-terrain>label{display:flex!important;align-items:center!important;justify-content:space-between!important;width:auto!important;min-width:0!important;margin:0!important;padding:0!important;gap:4px!important;}'+
 '#map#map#map#map#map .rm-subcontrol .rm-planet-terrain .rm-lbl{min-width:0!important;white-space:nowrap!important;gap:3px!important;}'+
 '#map#map#map#map#map .rm-subcontrol .rm-planet-terrain img{width:18px!important;height:18px!important;margin:0!important;}';
 document.head.appendChild(layoutStyle);
 function earthLightingControls(panelList){
  if(!earthPage()||!panelList)return;
  var baseList=document.querySelector('.rm-earth-basemaps-control .mm-control-layers-list');if(!baseList)return;
  var wrap=panelList.querySelector('.rm-earth-lighting-controls');
  if(!wrap){wrap=document.createElement('div');wrap.className='rm-earth-lighting-controls';panelList.insertBefore(wrap,panelList.firstChild);}
  var topList=document.querySelector('.rm-integrated-earth-layers>.mm-control-layers-list');
  if(topList)Array.prototype.forEach.call(topList.querySelectorAll('.rm-earth-lighting-controls'),function(stale){
   Array.prototype.forEach.call(stale.querySelectorAll('.rm-day-night-row,.rm-clouds-row,.rm-rotation-row'),function(row){wrap.appendChild(row);});
   stale.remove();
  });
  ['.rm-day-night-row','.rm-clouds-row','.rm-rotation-row'].forEach(function(sel){
   var rows=Array.prototype.slice.call(panelList.querySelectorAll(sel)).concat(Array.prototype.slice.call(baseList.querySelectorAll(sel)));
   if(!rows.length)return;var row=rows.shift();if(row.parentElement!==wrap)wrap.appendChild(row);rows.forEach(function(extra){extra.remove();});
  });
  var dayToggle=wrap.querySelector('.rm-day-night-row input');if(dayToggle)dayToggle.setAttribute('aria-label','Day / Night');
  var basemapToggle=document.querySelector('.rm-earth-basemaps-control .mm-control-layers-toggle');
  if(basemapToggle){basemapToggle.textContent='Map backgrounds';basemapToggle.setAttribute('aria-label','Map backgrounds');basemapToggle.title='Map backgrounds';}
 }
 function lightingList(){
  var panel=document.querySelector('.rm-planet-lighting-control');
  if(!panel){
   var C=RMCore.Control.extend({options:{position:'bottomleft'},onAdd:function(){
    var root=RMCore.DomUtil.create('div','mm-control-layers rm-subcontrol rm-planet-lighting-control mm-control-layers-expanded mm-control');
    root.innerHTML='<div class="mm-control-layers-list" style="display:block"></div><a class="mm-control-layers-toggle" href="#" role="button" aria-label="Night and Rotation" aria-expanded="true" title="Night and Rotation">Night &amp; Rotation</a>';
    var toggle=root.querySelector('.mm-control-layers-toggle');
    RMCore.DomEvent.on(toggle,'click',function(e){RMCore.DomEvent.stop(e);});
    RMCore.DomEvent.disableClickPropagation(root);RMCore.DomEvent.disableScrollPropagation(root);return root;
   }});
   new C().addTo(map);panel=document.querySelector('.rm-planet-lighting-control');
  }
  var earth=earthPage(),active=!!body()||earth;
  if(panel)panel.style.display=active?'':'none';
  var title=earth?'Night · Rotation · Clouds':'Night & Rotation',toggle=panel&&panel.querySelector('.mm-control-layers-toggle');
  if(toggle){toggle.textContent=title;toggle.setAttribute('aria-label',title);toggle.title=title;}
  return panel&&panel.querySelector('.mm-control-layers-list');
 }
 function controls(b){
  var panelList=lightingList();
  earthLightingControls(panelList);
  if(b){var topList=document.querySelector('.rm-integrated-earth-layers>.mm-control-layers-list'),cloudRows=Array.prototype.slice.call(document.querySelectorAll('.rm-clouds-row'));var keepCloud=topList&&topList.querySelector('.rm-clouds-row')||cloudRows.filter(function(row){return row.closest('.rm-integrated-earth-layers');})[0]||cloudRows[0];cloudRows.forEach(function(row){if(row!==keepCloud)row.remove();});if(keepCloud&&topList&&keepCloud.parentElement!==topList)topList.appendChild(keepCloud);}
  var toolsRoot=document.querySelector('.rm-tools-panel>.rm-tools-planet-lighting');
  if(toolsRoot&&!toolsRoot.dataset.lightingEvents){
   toolsRoot.dataset.lightingEvents='1';
    toolsRoot.addEventListener('input',function(e){if(!e.target.matches('.rm-planet-rotation-speed,.rm-planet-rotation-value'))return;var name=toolsRoot.dataset.planet,s=states[name];if(!s)return;var max=name==='moon'?10000:2000,next=Math.max(1,Math.min(max,Number(e.target.value)||1)),rotation=toolsRoot.querySelector('.rm-planet-rotation'),speed=rotation.querySelector('.rm-planet-rotation-speed'),value=rotation.querySelector('.rm-planet-rotation-value');s.speed=next;speed.value=String(next);value.value=String(next);value.style.width=Math.max(1,String(next).length)+'ch';writeState(name);});
    toolsRoot.addEventListener('change',function(e){if(e.target.type!=='checkbox')return;var name=toolsRoot.dataset.planet;if(!states[name])return;states[name][e.target.getAttribute('aria-label')==='Rotation'?'rotate':viewMode(name)+'Night']=e.target.checked;writeState(name);sync();});
  }
  ['moon','mars'].forEach(function(name){
   var existing=panelList&&panelList.querySelector('.rm-planet-options[data-planet="'+name+'"]');
   if(name!==b){if(existing){var staleCloud=existing.querySelector('.rm-clouds-row');if(staleCloud&&panelList){var earthWrap=earthPage()&&panelList.querySelector('.rm-earth-lighting-controls');if(earthWrap)earthWrap.appendChild(staleCloud);else panelList.appendChild(staleCloud);}existing.remove();}return;}
   var parent=document.querySelector(name==='moon'?'.rm-moon-types':'.rm-mars-types');if(!parent)return;var play=parent.querySelector('.rm-moon-anim-wrap');if(!play)return;
   var wrap=parent.querySelector('.rm-planet-options')||(panelList&&panelList.querySelector('.rm-planet-options[data-planet="'+name+'"]'));if(!wrap){wrap=document.createElement('div');wrap.className='rm-planet-options';wrap.setAttribute('data-planet',name);
    wrap.innerHTML='<div class="rm-planet-lighting-controls"><div class="rm-planet-rotation"><label for="rm-'+name+'-rotation">Rotation</label><input type="checkbox" class="rm-planet-rotation-toggle" id="rm-'+name+'-rotation" aria-label="Rotation"><div class="rm-planet-rotation-tray" aria-label="Rotation speed controls"><input type="range" min="1" max="2000" value="200" class="rm-planet-rotation-speed" aria-label="Rotation speed"><span class="rm-planet-multiplier"><input type="text" inputmode="numeric" maxlength="5" value="200" class="rm-planet-rotation-value" aria-label="Rotation multiplier"><span>×</span></span></div></div><div class="rm-planet-night-row"><label><span>Night</span><input type="checkbox" aria-label="Night"></label></div></div>';
    if(panelList)panelList.appendChild(wrap);else play.insertAdjacentElement('afterend',wrap);RMCore.DomEvent.disableClickPropagation(wrap);RMCore.DomEvent.disableScrollPropagation(wrap);
    wrap.addEventListener('input',function(e){var s=states[name],max=name==='moon'?10000:2000;if(e.target.matches('.rm-planet-rotation-speed,.rm-planet-rotation-value')){var next=Math.max(1,Math.min(max,Number(e.target.value)||1));s.speed=next;wrap.querySelector('.rm-planet-rotation-speed').value=String(next);wrap.querySelector('.rm-planet-rotation-value').value=String(next);wrap.querySelector('.rm-planet-rotation-value').style.width=Math.max(1,String(next).length)+'ch';writeState(name);}});
    wrap.addEventListener('change',function(e){if(e.target.type!=='checkbox')return;states[name][e.target.getAttribute('aria-label')==='Rotation'?'rotate':viewMode(name)+'Night']=e.target.checked;writeState(name);sync();});
   }
   if(panelList&&wrap.parentElement!==panelList){wrap.setAttribute('data-planet',name);panelList.appendChild(wrap);}
   var filters=parent.querySelector('.rm-moon-filter-rows'),all=parent.querySelector('.rm-moon-silence-row');
   if(filters&&all&&all.parentNode!==filters)filters.appendChild(all);
   var top=parent.querySelector('.rm-moon-toprow');if(top&&!top.children.length)top.style.setProperty('display','none','important');
   if(name==='mars'){
    var terrain=parent.querySelector('.rm-planet-terrain');
    if(!terrain){terrain=document.createElement('div');terrain.className='rm-planet-terrain';play.insertAdjacentElement('afterend',terrain);}
    ['Volcano','Pole'].forEach(function(kind){var input=parent.querySelector('input[data-t="'+kind+'"]');var label=input&&input.closest('label');if(label&&label.parentNode!==terrain)terrain.appendChild(label);});
   }
   var controlsRoot=wrap.querySelector('.rm-planet-lighting-controls'),rotation=controlsRoot&&controlsRoot.querySelector('.rm-planet-rotation');
   if(!rotation){controlsRoot=toolsRoot;rotation=controlsRoot&&controlsRoot.querySelector('.rm-planet-rotation');}
   var max=name==='moon'?10000:2000;
   if(!rotation)return;
   rotation.hidden=!globe(name);
   var speedInput=rotation.querySelector('.rm-planet-rotation-speed'),value=rotation.querySelector('.rm-planet-rotation-value'),toggle=rotation.querySelector('.rm-planet-rotation-toggle'),tray=rotation.querySelector('.rm-planet-rotation-tray');
   speedInput.min='1';speedInput.max=String(max);speedInput.value=String(Math.max(1,Math.min(max,states[name].speed)));value.value=speedInput.value;value.style.width=Math.max(1,value.value.length)+'ch';toggle.checked=states[name].rotate;tray.classList.toggle('is-open',states[name].rotate);tray.setAttribute('aria-hidden',states[name].rotate?'false':'true');
   var nightInput=controlsRoot.querySelector('.rm-planet-night-row input');if(nightInput)nightInput.checked=nightOn(name);
  });
 }
 function sync(){
  if(document.hidden)return;
  var currentRouteStateKey=routeStateKey();if(currentRouteStateKey!==lastRouteStateKey){restoreState();lastRouteStateKey=currentRouteStateKey;}
  var b=body(),g=b&&globe(b),on=b&&nightOn(b);controls(b);
  direction=b?solar(b):null;
  var nativeFlat=b&&window['layer_'+b+'_2d'];if(nativeFlat&&!nativeFlat._container)nativeFlat=null;if(nativeFlat&&nativeFlat.setNight)nativeFlat.setNight(on,direction);

  entries=entries.filter(function(e){if(on&&g===e.g&&g._group===e.group)return true;e.group.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();return false;});
  var T=window.THREE;if(!on||!g||!T)return;
  if(!entries.length){var mat=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{sun:{value:new T.Vector3()}},vertexShader:'varying vec3 surface;void main(){surface=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'precision highp float;uniform vec3 sun;varying vec3 surface;void main(){float n=1.0-smoothstep(-0.1,0.1,dot(normalize(surface),sun));gl_FragColor=vec4(0.0,0.0,0.0,n*0.94);}'});var mesh=new T.Mesh(new T.SphereGeometry(1.006,128,96),mat);mesh.renderOrder=7;mesh.raycast=function(){};g._group.add(mesh);entries.push({g:g,group:g._group,mesh:mesh});}
  entries[0].mesh.material.uniforms.sun.value.set(direction.x,direction.y,direction.z);
 }
 function tick(){var now=performance.now(),dt=Math.min(now-last,250);last=now;var b=body(),g=b&&globe(b);if(g&&states[b].rotate&&!document.hidden&&!g._drag)g._rotY+=dt*states[b].speed*2*Math.PI/(states[b].period*1000);}
 var queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(function(){queued=false;sync();});}
 var syncTimer=0,rotationTimer=0;
 function stopTimers(){if(syncTimer)clearInterval(syncTimer);if(rotationTimer)clearInterval(rotationTimer);syncTimer=rotationTimer=0;}
 function startTimers(){if(document.hidden)return;if(!syncTimer)syncTimer=setInterval(sync,500);if(!rotationTimer)rotationTimer=setInterval(tick,50);}
 map.on('layeradd layerremove baselayerchange rmroute',schedule);window.addEventListener('popstate',function(){restoreState();lastRouteStateKey=routeStateKey();schedule();});document.addEventListener('visibilitychange',function(){last=performance.now();if(document.hidden)stopTimers();else{startTimers();schedule();}});
 startTimers();sync();
})();

/* Moon spacecraft: real JPL ephemerides, no extrapolation beyond available data. */
(function initPlanetSatellites(kind){
'use strict';
var map=window.map,root=document.getElementById('map');if(!map||!root)return;
var R=kind==='moon'?1737.4:3396.19,D=Math.PI/180,ID='56',data=null,loading=false,attempt=0,raf=0,owner=null,canvas=null,ctx=null,picked=[],panel=null,scene=null,selected=null,lastPointer=null,lastDraw=0,filterPanel=null,filtersOpen=false,drawn=0;
var missions=[{"id":"-85","name":"Lunar Reconnaissance Orbiter","short":"LRO","country":"United States","year":2009,"wiki":"Lunar_Reconnaissance_Orbiter","desc":"Lunar Reconnaissance Orbiter has mapped the Moon since 2009. Its cameras and instruments reveal surface features, temperatures, radiation and potential landing sites, including permanently shadowed regions near the poles.","cz":"Lunar Reconnaissance Orbiter od roku 2009 mapuje Měsíc. Jeho kamery a přístroje zkoumají povrch, teplotu, záření a možná místa přistání včetně oblastí v trvalém stínu poblíž měsíčních pólů.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/lro-generated.jpg"},{"id":"-192","name":"ARTEMIS P1","short":"ARTEMIS P1","country":"United States","year":2007,"wiki":"THEMIS","desc":"ARTEMIS P1 began as the THEMIS-B spacecraft in 2007 and entered lunar orbit in 2011. It follows an elongated orbit to study the solar wind, plasma and magnetic environment around the Moon and its interaction with Earth’s magnetosphere.","cz":"ARTEMIS P1 byla vypuštěna roku 2007 jako THEMIS-B a v roce 2011 vstoupila na oběžnou dráhu Měsíce. Na protáhlé dráze zkoumá sluneční vítr, plazma a magnetické prostředí Měsíce i jeho vztah k magnetosféře Země.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/artemis-p1-generated.jpg"},{"id":"-193","name":"ARTEMIS P2","short":"ARTEMIS P2","country":"United States","year":2007,"wiki":"THEMIS","desc":"ARTEMIS P2 was launched as THEMIS-C in 2007 and reached lunar orbit in 2011. Together with ARTEMIS P1, it measures charged particles and magnetic fields to investigate how the solar wind interacts with the Moon.","cz":"ARTEMIS P2 odstartovala roku 2007 jako THEMIS-C a roku 2011 dosáhla oběžné dráhy Měsíce. Společně s ARTEMIS P1 měří nabité částice a magnetická pole, aby objasnila působení slunečního větru na Měsíc.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/artemis-p2-generated.jpg"},{"id":"-152","name":"Chandrayaan-2 Orbiter","short":"Chandrayaan-2","country":"India","year":2019,"wiki":"Chandrayaan-2","desc":"Chandrayaan-2 entered lunar orbit in 2019. While its Vikram lander failed to land safely, the orbiter continues the mission’s scientific work, mapping the surface and investigating lunar minerals, water and the thin exosphere.","cz":"Čandrájan-2 dosáhl oběžné dráhy Měsíce v roce 2019. Přestože modul Vikram nedokázal bezpečně přistát, orbitální část pokračuje ve vědeckém výzkumu, mapuje povrch a zkoumá minerály, vodu i řídkou exosféru.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/chandrayaan-2-generated.jpg"},{"id":"-155","name":"Danuri (KPLO)","short":"Danuri","country":"South Korea","year":2022,"wiki":"Danuri","desc":"Danuri became South Korea’s first lunar orbiter in 2022. Its instruments map the Moon, study magnetic fields and investigate potential resources, while the ShadowCam camera images permanently shadowed terrain near the lunar poles.","cz":"Danuri se roku 2022 stala první jihokorejskou družicí Měsíce. Mapuje jeho povrch, magnetické pole a možné zdroje surovin. Kamera ShadowCam snímá oblasti trvale skryté ve stínu poblíž měsíčních pólů.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/danuri-generated.jpg"}];
var marsMissions=[{"id":"-41","name":"Mars Express","short":"Mars Express","country":"Europe","year":2003,"wiki":"Mars_Express","desc":"Mars Express entered orbit around Mars in 2003. The European spacecraft maps the surface in three dimensions, investigates the atmosphere and uses radar to probe underground structures, including deposits of water ice.","cz":"Mars Express vstoupila na oběžnou dráhu Marsu v roce 2003. Evropská sonda mapuje povrch ve třech rozměrech, zkoumá atmosféru a pomocí radaru studuje podpovrchové struktury včetně zásob vodního ledu.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/mars-express-generated.jpg"},{"id":"-74","name":"Mars Reconnaissance Orbiter","short":"MRO","country":"United States","year":2005,"wiki":"Mars_Reconnaissance_Orbiter","desc":"Mars Reconnaissance Orbiter reached Mars in 2006. Its high-resolution camera reveals small surface features, while other instruments study minerals, weather and subsurface ice. It also relays communications from surface missions.","cz":"Mars Reconnaissance Orbiter dorazila k Marsu v roce 2006. Její kamera s vysokým rozlišením odhaluje drobné povrchové útvary, další přístroje zkoumají minerály, počasí a led. Slouží také jako komunikační spojení s povrchem.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/mro-generated.jpg"},{"id":"-143","name":"Trace Gas Orbiter","short":"TGO","country":"Europe","year":2016,"wiki":"Trace_Gas_Orbiter","desc":"The ExoMars Trace Gas Orbiter arrived at Mars in 2016. It studies trace gases in the atmosphere, searches for signs of their origin, maps hydrogen near the surface and relays scientific data from spacecraft operating on the ground.","cz":"ExoMars Trace Gas Orbiter dorazila k Marsu v roce 2016. Zkoumá stopové plyny v atmosféře a jejich původ, mapuje vodík v blízkosti povrchu a zajišťuje přenos vědeckých dat ze sond pracujících na povrchu.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/tgo-generated.jpg"},{"id":"-62","name":"Hope (Emirates Mars Mission)","short":"Hope","country":"United Arab Emirates","year":2020,"wiki":"Emirates_Mars_Mission","desc":"Hope became the first Arab spacecraft to reach Mars in 2021. Its wide elliptical orbit allows it to monitor the atmosphere across the planet, studying daily and seasonal weather patterns and the escape of hydrogen and oxygen into space.","cz":"Hope se v roce 2021 stala první arabskou sondou u Marsu. Z rozsáhlé eliptické dráhy sleduje atmosféru celé planety, denní i sezónní změny počasí a únik vodíku a kyslíku z atmosféry do okolního vesmíru.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/hope-generated.jpg"},{"id":"-9901491","name":"Tianwen-1 Orbiter","short":"Tianwen-1","country":"China","year":2020,"wiki":"Tianwen-1","desc":"Tianwen-1 reached Mars in 2021 as China’s first independent Mars mission. Its orbiter carried the Zhurong rover, maps the planet and studies its atmosphere, magnetic environment, geology and subsurface structure.","cz":"Tchien-wen-1 dorazila k Marsu v roce 2021 jako první samostatná čínská mise k této planetě. Orbitální sonda dopravila vozítko Ču-žung, mapuje planetu a zkoumá její atmosféru, magnetické prostředí, geologii i podloží.","img":"https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-station-images/images/satellites/tianwen-1-generated.jpg"}];
var apiName=kind==='moon'?'rmMoonSatellites':'rmMarsSatellites',czech=/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
if(kind==='mars')missions=marsMissions;
function moon(){return location.pathname.replace(/^\/cz(?=\/|$)/,'').split('/')[1]===kind;}
function active(){return moon()&&(new URLSearchParams(location.search).get('v')||'').split('-').includes(ID);}
function layer(){var g=new URLSearchParams(location.search).get('g')==='1'?window['layer_'+kind+'_globe']:window['layer_'+kind+'_2d'];return g&&g._container&&map.hasLayer(g)?g:null;}
function status(){return loading?'Satellites · loading JPL data':!data?'Satellites · JPL data unavailable':'Satellites · '+missions.filter(m=>position(m.id)).length+' / '+missions.length+' with current ephemerides · '+drawn+' visible';}
function notify(){window.dispatchEvent(new Event('rm-earth-satellites'));}
function load(){if(loading||Date.now()-attempt<(data?300000:60000))return;loading=true;attempt=Date.now();fetch('https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-starlink-catalog/'+(kind==='moon'?'lunar':'mars')+'-satellites.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(d=>{if(!d.rows)throw Error('No ephemerides');data=d;}).catch(e=>console.warn('Lunar satellites:',e)).finally(()=>{loading=false;notify();});}
function xyz(r){var a=r[1]*D,b=r[2]*D,k=r[3]/R,c=Math.cos(b);return [k*c*Math.sin(a),k*Math.sin(b),k*c*Math.cos(a)];}
function position(id,t=Date.now()){var a=data?.rows?.[id];if(!a?.length||t<a[0][0]||t>a[a.length-1][0])return null;var lo=0,hi=a.length-1;while(hi-lo>1){var mid=(hi+lo)>>1;if(a[mid][0]<=t)lo=mid;else hi=mid;}var f=(t-a[lo][0])/(a[hi][0]-a[lo][0]),p=xyz(a[lo]),q=xyz(a[hi]),v=p.map((x,i)=>x+(q[i]-x)*f),r=Math.hypot(...v);if(!Number.isFinite(r)||r<.99)return null;return {v:v,lon:Math.atan2(v[0],v[2])/D,lat:Math.asin(v[1]/r)/D,alt:r*R-R};}
function removeCanvas(){if(owner){owner._container?.removeEventListener('pointerdown',down,true);owner._container?.removeEventListener('click',click,true);}canvas?.remove();canvas=ctx=owner=null;picked=[];}
function down(e){lastPointer=[e.clientX,e.clientY];}
function click(e){if(!active()||!canvas||!lastPointer||Math.hypot(e.clientX-lastPointer[0],e.clientY-lastPointer[1])>5||e.target.closest?.('button,a,input,select,.rm-countries-globe-popup,.mm-control,.rm-lighting-icon-group')||window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.())return;var rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,hit=picked.map(p=>[p,Math.hypot(p.x-x,p.y-y)]).sort((a,b)=>a[1]-b[1])[0];if(hit&&hit[1]<14){e.preventDefault();e.stopImmediatePropagation();select(hit[0].id);}}
function init(g){removeCanvas();owner=g;canvas=document.createElement('canvas');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;';canvas.setAttribute('aria-hidden','true');g._container.appendChild(canvas);ctx=canvas.getContext('2d');g._container.addEventListener('pointerdown',down,true);g._container.addEventListener('click',click,true);}
function draw(g){if(owner!==g||!canvas?.isConnected)init(g);var w=g._container.clientWidth,h=g._container.clientHeight;if(!w||!h||!ctx)return;var dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);var globe=new URLSearchParams(location.search).get('g')==='1',m,cam,p,c;
if(globe){var T=window.THREE;if(!T||!g._group||!g._camera)return;g._group.updateMatrixWorld(true);g._camera.updateMatrixWorld(true);m=new T.Matrix4().multiplyMatrices(g._camera.projectionMatrix,g._camera.matrixWorldInverse).multiply(g._group.matrixWorld).elements;cam=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3()));}else{if(!g._flatCenter||!g._ppu)return;p=g._ppu();c=g._flatCenter;}
function project(v,lon,lat){if(globe){var [x,y,z]=v,dx=x-cam.x,dy=y-cam.y,dz=z-cam.z,dd=dx*dx+dy*dy+dz*dz,t=-(cam.x*dx+cam.y*dy+cam.z*dz)/dd;if(t>0&&t<1&&Math.hypot(cam.x+t*dx,cam.y+t*dy,cam.z+t*dz)<.9999)return null;var cw=m[3]*x+m[7]*y+m[11]*z+m[15];if(cw<=0)return null;var nx=(m[0]*x+m[4]*y+m[8]*z+m[12])/cw,ny=(m[1]*x+m[5]*y+m[9]*z+m[13])/cw;if(Math.abs(nx)>1.1||Math.abs(ny)>1.1)return null;return [(nx+1)*w/2,(1-ny)*h/2];}if(Math.abs(lat)>85.051)return null;var my=Math.asinh(Math.tan(lat*D))/D;return [(lon-c.x)*p+w/2,(-my-c.z)*p+h/2];}
picked=[];var now=Date.now();for(var mission of missions){var orbitId=mission.id;if(!data?.rows?.[orbitId]||(!globe&&orbitId!==selected))continue;var samples=data.rows[orbitId],start=now-3600000,stop=now+(orbitId==='-192'||orbitId==='-193'||orbitId==='-62'?26:orbitId==='-41'?8:2)*3600000;ctx.beginPath();var prev=null;for(var r of samples){if(r[0]<start||r[0]>stop)continue;var q=project(xyz(r),((r[1]+540)%360)-180,r[2]);if(!q){prev=null;continue;}if(prev&&Math.abs(q[0]-prev[0])<w*.5)ctx.lineTo(...q);else ctx.moveTo(...q);prev=q;}ctx.strokeStyle=orbitId===selected?'#ffda65':'rgba(117,217,255,.52)';ctx.lineWidth=orbitId===selected?1.5:1;ctx.stroke();}
for(var item of missions){var pos=position(item.id,now);if(!pos)continue;var q=project(pos.v,pos.lon,pos.lat);if(!q||q[0]<0||q[0]>w||q[1]<0||q[1]>h)continue;var [x,y]=q;ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fillStyle=item.id===selected?'#ffdc00':'#75d9ff';ctx.strokeStyle='#14232f';ctx.lineWidth=1.5;ctx.fill();ctx.stroke();ctx.font='bold 12px Arial';ctx.textAlign='center';if(item.id===selected){ctx.strokeStyle='#ffdc00';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.stroke();var lw=ctx.measureText(item.short).width+8;ctx.fillStyle='#ffff00';ctx.fillRect(x-lw/2,y-31,lw,18);ctx.strokeStyle='#111';ctx.strokeRect(x-lw/2,y-31,lw,18);ctx.fillStyle='#111';ctx.textBaseline='middle';ctx.fillText(item.short,x,y-22);}else{ctx.textBaseline='alphabetic';ctx.lineWidth=3;ctx.strokeStyle='#14232f';ctx.strokeText(item.short,x,y-9);ctx.fillStyle='#fff';ctx.fillText(item.short,x,y-9);}picked.push({id:item.id,x:x,y:y});}drawn=picked.length;
if(panel){var pos=position(selected,now);var out=panel.querySelector('[data-lunar-position]');if(out)out.textContent=pos?Math.round(pos.alt)+' km · '+pos.lat.toFixed(2)+'°, '+pos.lon.toFixed(2)+'°':'Current position unavailable';}}
function close(keep){if(panel&&scene?._popup===panel){scene._popupGlobeAnchor=null;scene._camera?.clearViewOffset?.();}window.rmRemoveDetailPopup(scene,panel);panel=scene=null;selected=null;if(!keep){var u=new URL(location.href);u.searchParams.delete((kind==='moon'?'lsat':'msat'));u.searchParams.delete('lb');history.replaceState(history.state,'',u.pathname+u.search+u.hash);}window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();}
function select(id,restore){var item=missions.find(m=>m.id===id),g=layer();if(!item||!g||!window.rmUniversalPopupHtml)return false;if(g._popup&&g._popup!==panel){if(g._closePopupAndUrl)g._closePopupAndUrl();else g._closePopup?.();}if(panel&&scene!==g){window.rmRemoveDetailPopup(scene,panel);panel=null;}selected=id;if(!restore){var u=new URL(location.href);u.searchParams.set((kind==='moon'?'lsat':'msat'),id);history.replaceState(history.state,'',u.pathname+u.search+u.hash);}if(!panel){panel=window.rmCreateDetailPopup(g,'',()=>close()).root;scene=g;g._popupGlobeAnchor=null;}var description=czech?item.cz:item.desc;var facts='<div class="pop-row">'+(czech?'Výška / souřadnice: ':'Altitude / coordinates: ')+'<strong data-lunar-position>—</strong></div>';var body=Array.from(panel.children).find(e=>e.tagName==='DIV');body.innerHTML=window.rmUniversalPopupHtml({type:'satellite',id:id,name:item.name,desc:description,img:item.img,__rm_nav:'satellites',__rm_facts_html:facts});var wiki=document.createElement('a');wiki.href='https://en.wikipedia.org/wiki/'+item.wiki;wiki.target='_blank';wiki.rel='noopener noreferrer';wiki.textContent=czech?'Wikipedie':'Wikipedia';var descNode=body.querySelector('.rm-pop-desc,.pop-desc,.rm-pop-description');if(descNode){descNode.append(' ',wiki);}else{var line=document.createElement('div');line.className='pop-wiki-links';line.appendChild(wiki);body.appendChild(line);}var image=body.querySelector('.rm-pop-photo');if(image){image.tabIndex=0;image.setAttribute('role','button');image.setAttribute('aria-label','Enlarge image');function openPhoto(e){e?.preventDefault();e?.stopPropagation();if(!image.isConnected||!image.complete||!image.naturalWidth||!window.openLightbox)return;var u=new URL(location.href);u.searchParams.set('lb','');history.replaceState(history.state,'',u.pathname+u.search+u.hash);window.__rmLbNavPending=null;window.openLightbox(item.img,item.name,item.name,description);}image.addEventListener('click',openPhoto);image.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')openPhoto(e);});function restorePhoto(){if(new URLSearchParams(location.search).has('lb')&&!document.querySelector('.rm-lightbox'))openPhoto();}image.addEventListener('load',restorePhoto,{once:true});if(image.complete&&image.naturalWidth)restorePhoto();image.addEventListener('error',()=>{if(image.isConnected)image.closest('.rm-pop-col-media')?.remove();},{once:true});}g._positionPopup?.(panel,g._container.clientWidth/2,g._container.clientHeight/2);window.rmUiOnPopupOpen?.(panel,null,g);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();return true;}
function focus(){var g=layer(),p=position(selected);if(!g||!p)return false;if(!g._flatCenter&&g.setViewLatLng){var radius=1+p.alt/R,dist=Math.max(3.1,radius+2.2);var z=dist>5.2?-2*Math.log2(dist/5.2):(5.2-dist)/.35;g.setViewLatLng(p.lat,p.lon,z,true);}else if(g._flatCenter){g._flatCenter.set(p.lon,0,-Math.asinh(Math.tan(Math.max(-85,Math.min(85,p.lat))*D))/D);g._flatZoom=4;g._dirty=true;g._syncUrl?.();}return true;}
function navigate(dir){var i=missions.findIndex(m=>m.id===selected);if(i<0)return false;for(var k=1;k<missions.length;k++){var m=missions[(i+(dir<0?-k:k)+missions.length)%missions.length];if(select(m.id)){if(position(m.id))focus();return true;}}return false;}
function tick(t){raf=0;if(!active()||document.hidden)return;var g=layer();if(g&&t-lastDraw>50){lastDraw=t;if(panel&&(!panel.isConnected||scene!==g||g._popup!==panel))close(scene!==g);var id=new URLSearchParams(location.search).get((kind==='moon'?'lsat':'msat'));if(!panel&&id)select(id,true);draw(g);}else if(!g&&owner)removeCanvas();load();raf=requestAnimationFrame(tick);}
function sync(){if(!active()||document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;removeCanvas();filtersOpen=false;updateFilters();if(panel)close(true);return;}load();if(!raf)raf=requestAnimationFrame(tick);}
function toggle(){var u=new URL(location.href),ids=(u.searchParams.get('v')||'').split('-').filter(x=>x&&x!==ID);if(!active())ids.push(ID);else{u.searchParams.delete((kind==='moon'?'lsat':'msat'));var g=layer();if(g&&!g._flatCenter&&g._zoom>5.2){g._zoom=5.2;u.searchParams.set('z','0');}}if(ids.length)u.searchParams.set('v',ids.join('-'));else u.searchParams.delete('v');window.rmMapViewStateIsolation?.setPendingPlanetSatellite?.(kind,ids.includes(ID));history.replaceState(history.state,'',u.pathname+u.search+u.hash);sync();notify();return active();}
function updateFilters(){if(!active()||!filtersOpen||document.body.classList.contains('rm-ui-hidden')){if(filterPanel)filterPanel.hidden=true;return;}if(!filterPanel){filterPanel=document.createElement('div');filterPanel.className='rm-satellite-filters rm-lunar-satellite-list';filterPanel.style.cssText='position:absolute;width:158px;padding:5px 7px;background:#f5f2e9;color:#292e28;border:1px solid #99978c;border-radius:6px;z-index:1002;font:11px/1.3 Arial,sans-serif;pointer-events:auto;box-sizing:border-box';for(var mission of missions){let item=mission,b=document.createElement('button');b.type='button';b.textContent=item.short;b.style.cssText='display:block;width:100%;text-align:left;border:0;background:transparent;padding:5px;color:inherit;cursor:pointer';b.onclick=()=>{if(select(item.id)){if(position(item.id))focus();filtersOpen=false;updateFilters();notify();}};filterPanel.appendChild(b);}['pointerdown','click','dblclick','wheel'].forEach(e=>filterPanel.addEventListener(e,ev=>ev.stopPropagation()));root.appendChild(filterPanel);}var anchor=root.querySelector('.rm-lighting-icon-satellite')?.parentNode.querySelector('.rm-lighting-options-arrow');if(!anchor?.getClientRects().length){filterPanel.hidden=true;return;}filterPanel.hidden=false;var a=anchor.getBoundingClientRect(),base=root.getBoundingClientRect();filterPanel.style.left=Math.max(4,a.right+7+158>base.right?a.left-base.left-165:a.right-base.left+7)+'px';filterPanel.style.top=Math.max(4,Math.min(a.bottom-base.top-filterPanel.offsetHeight,base.height-filterPanel.offsetHeight-5))+'px';}
window[apiName]={available:moon,active:active,toggle:toggle,status:status,close:close,navigate:navigate,focus:focus,filtersOpen:()=>filtersOpen,setFiltersOpen:on=>{filtersOpen=!!on&&active();updateFilters();notify();},updateFilters:updateFilters,stats:()=>({ready:!!data,count:missions.filter(m=>position(m.id)).length,drawn:drawn})};
// Route the common satellite toolbar and popup navigation to the selected body.
var earthApi=window.rmEarthSatellites;
if(earthApi){var moonApi=window[apiName];Object.keys(moonApi).forEach(key=>{var old=earthApi[key];earthApi[key]=function(...args){return moon()?moonApi[key](...args):old?.apply(earthApi,args);};});}
map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('popstate',sync);document.addEventListener('visibilitychange',sync);sync();
if(kind==='moon')initPlanetSatellites('mars');
})('moon');
