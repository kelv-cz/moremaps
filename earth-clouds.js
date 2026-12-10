/* Near-real-time EUMETSAT cloud composite, refreshed by Live Cloud Maps every 3h. */
(function(){
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var source='https://clouds.matteason.co.uk/images/4096x2048/clouds-alpha.png';
 var attribution='Clouds: <a href="https://clouds.matteason.co.uk/" target="_blank" rel="noopener">Live Cloud Maps</a> · Contains modified EUMETSAT data';
 var enabled=false,image=null,texture=null,busy=false,lastLoad=0,status='Updates every 3 hours',attributed=false;
 var lightingStamp='',nightEnabled=false,preloadPending=false,lastAttempt=0;
 var flat=new RMCore.Layer();flat.onAdd=flat.onRemove=function(){};function refreshFlat(show){var next=show?image:null;window.rmEarthCloudImage=next;var scene=window.layer_earth_2d;if(scene)scene._dirty=true;}
 function dirtyGlobe(g){if(g)g.__rmGlobeTilesDirty=true;}
 var meshes=[];
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';}
 function activeGlobes(){return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});}
 function updateRows(){document.querySelectorAll('.rm-clouds-toggle').forEach(function(input){input.checked=enabled;});document.querySelectorAll('.rm-clouds-status').forEach(function(el){el.textContent=status;});}
 function load(){
  if(busy||!earth()||document.hidden)return;
  lastAttempt=Date.now();busy=true;status=image?'Refreshing clouds…':'Loading clouds…';updateRows();
  var controller=new AbortController(),timeout=setTimeout(function(){controller.abort();},30000);
  fetch(source,{mode:'cors',cache:'no-cache',signal:controller.signal}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.blob();}).then(function(blob){
   return new Promise(function(resolve,reject){var url=URL.createObjectURL(blob),next=new Image();next.onload=function(){URL.revokeObjectURL(url);resolve(next);};next.onerror=function(){URL.revokeObjectURL(url);reject(Error('Invalid cloud image'));};next.src=url;});
  }).then(function(next){
   image=next;lastLoad=Date.now();
   if(texture){texture.image=image;texture.needsUpdate=true;}
   if(enabled&&earth()){refreshFlat(!activeGlobes().length);activeGlobes().forEach(dirtyGlobe);}
   status='Loaded '+new Date(lastLoad).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · updates ~3h';
  }).catch(function(){status=image?'Cloud refresh unavailable · showing last loaded image':'Clouds unavailable · retry later';}).finally(function(){clearTimeout(timeout);busy=false;updateRows();schedule();});
 }
 function preload(){
  if(preloadPending||busy||document.hidden||!earth()||(image&&Date.now()-lastLoad<1800000)||Date.now()-lastAttempt<60000)return;
  preloadPending=true;var run=function(){preloadPending=false;if(!busy&&earth()&&!document.hidden&&(!image||Date.now()-lastLoad>=1800000))load();};
  if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:1500});else setTimeout(run,250);
 }
 function insertControls(){
  document.querySelectorAll('.rm-countries-overlay-control .mm-control-layers-list').forEach(function(types){
   var parent=types;if(parent.querySelector('.rm-clouds-row'))return;
   var row=document.createElement('div');row.className='rm-clouds-row';
   var label=document.createElement('label');label.style.cssText='display:flex;align-items:center;justify-content:flex-start;gap:5px;cursor:pointer;';
   var input=document.createElement('input');input.type='checkbox';input.className='rm-clouds-toggle';input.setAttribute('aria-label','Clouds');input.checked=enabled;
   var text=document.createElement('span');text.textContent='Clouds';
   label.append(input,text);row.append(label);
   RMCore.DomEvent.disableClickPropagation(row);RMCore.DomEvent.disableScrollPropagation(row);
   input.addEventListener('change',function(ev){ev.stopPropagation();enabled=input.checked;if(window.rmEarthGlobeOptions)window.rmEarthGlobeOptions.set(38,enabled);updateRows();sync();if(enabled&&(!image||Date.now()-lastLoad>1800000))load();});
   var labels=types.querySelectorAll('label');
   if(labels.length)labels[labels.length-1].insertAdjacentElement('afterend',row);else types.append(row);
   var lighting=types.querySelector('.rm-earth-lighting-controls');
   if(!lighting){lighting=document.createElement('div');lighting.className='rm-earth-lighting-controls';row.parentNode.insertBefore(lighting,row);}
   lighting.appendChild(row);
  });
 }
 function sync(){
  enabled=!!(window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.get(38));insertControls();updateRows();var active=enabled&&earth(),globes=activeGlobes();
  nightEnabled=!!(window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.get(40));
  var stamp=String(nightEnabled)+':'+Math.floor(Date.now()/10000);
  if(stamp!==lightingStamp){lightingStamp=stamp;if(image&&map.hasLayer(flat))refreshFlat(true);}
  var showFlat=!!(active&&image&&!globes.length);
  if(showFlat){if(!map.hasLayer(flat)){map.addLayer(flat);refreshFlat(true);}}else if(map.hasLayer(flat)){map.removeLayer(flat);refreshFlat(false);}
  if(window.rmEarthCloudImage!==(showFlat?image:null))refreshFlat(showFlat);
  if(active&&!attributed){map.attributionControl.addAttribution(attribution);attributed=true;}
  if(!active&&attributed){map.attributionControl.removeAttribution(attribution);attributed=false;}
  meshes=meshes.filter(function(entry){if(!active||globes.indexOf(entry.g)===-1||entry.group!==entry.g._group){entry.group.remove(entry.mesh);dirtyGlobe(entry.g);entry.mesh.geometry.dispose();entry.mesh.material.dispose();return false;}return true;});
  if(active&&image&&window.THREE){
   if(!texture){texture=new THREE.Texture(image);texture.colorSpace=THREE.SRGBColorSpace||texture.colorSpace;texture.needsUpdate=true;}
   globes.forEach(function(g){
    var entry=meshes.find(function(e){return e.g===g;});
    if(entry)return;
    var material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.FrontSide,
     uniforms:{cloudMap:{value:texture}},
     vertexShader:'varying vec2 cloudUv; void main(){cloudUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
     fragmentShader:'uniform sampler2D cloudMap; varying vec2 cloudUv; void main(){vec4 cloud=texture2D(cloudMap,cloudUv);gl_FragColor=vec4(cloud.rgb,cloud.a*0.88);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});
    var mesh=new THREE.Mesh(new THREE.SphereGeometry(1.012,256,192),material);
    mesh.renderOrder=8;mesh.raycast=function(){};g._group.add(mesh);dirtyGlobe(g);meshes.push({g:g,group:g._group,mesh:mesh});
   });
  }
  if(active&&!image&&!busy&&status.indexOf('unavailable')===-1)load();else preload();
 }
 var syncFrame=0,refreshTimer=0,syncTimer=0;
 function schedule(){if(document.hidden||syncFrame)return;syncFrame=requestAnimationFrame(function(){syncFrame=0;sync();});}
 function stopTimers(){if(refreshTimer)clearInterval(refreshTimer);if(syncTimer)clearInterval(syncTimer);if(syncFrame)cancelAnimationFrame(syncFrame);refreshTimer=syncTimer=syncFrame=0;}
 function startTimers(){if(document.hidden)return;if(!refreshTimer)refreshTimer=setInterval(function(){if(earth()&&Date.now()-lastLoad>=1800000)preload();},1800000);if(!syncTimer)syncTimer=setInterval(schedule,1000);}
 map.on('baselayerchange layeradd layerremove rmroute',schedule);window.addEventListener('rm-earth-globe-options',schedule);window.addEventListener('popstate',schedule);
 document.addEventListener('visibilitychange',function(){if(document.hidden)stopTimers();else{startTimers();schedule();if(enabled&&Date.now()-lastLoad>1800000)load();else preload();}});
 // Controls and lazily created globe groups can be rebuilt after routing.
 startTimers();schedule();
})();
