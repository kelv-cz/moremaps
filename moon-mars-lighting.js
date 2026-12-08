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
 function body(){var m=location.pathname.match(/^\/(moon|mars)(\/|$)/);return m?m[1]:null;}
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
