/* Soft Earth night overlay. Solar declination/equation of time: NOAA solareqns.PDF. */
(function(){
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var enabled=false,entries=[],dayTexture=null,solarLightingFrame=0,lastFlatEnabled=null;
 var dayPlayback={playing:false,startAt:0,startDate:null,endDate:null,frozenDate:null,frame:0,durationMs:24000,mode:'day'};
 var dayMs=86400000,dayStepMs=3*60*60*1000,yearDurationMs=2000000;
 function yearRange(mode,now){var y=now.getUTCFullYear(),h=now.getUTCHours(),m=now.getUTCMinutes(),sec=now.getUTCSeconds();if(mode==='rolling'){var end=new Date(now);end.setUTCFullYear(y+1);if(end.getUTCMonth()!==now.getUTCMonth())end.setUTCDate(0);return [now,end];}if(mode==='next')y++;return [new Date(Date.UTC(y,0,1)),new Date(Date.UTC(y+1,0,1)-1)];}
 function yearMode(){return dayPlayback.mode!=='day';}
 function seasonLabel(date){if(!date||!yearMode())return '';var y=date.getUTCFullYear(),t=date.getTime(),events=[[2,20,'March equinox'],[5,21,'June solstice'],[8,22,'September equinox'],[11,21,'December solstice']];for(var i=0;i<events.length;i++){var e=events[i];if(Math.abs(t-Date.UTC(y,e[0],e[1],12))<2.5*dayMs)return e[2]+' (approx.)';}return '';}
 function earthPageActive(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';}
 function globes(){
  if(!earthPageActive())return [];
  return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});
 }
 function solarDirection(date,T){
  var year=date.getUTCFullYear(),start=Date.UTC(year,0,1),days=(Date.UTC(year+1,0,1)-start)/86400000;
  var day=Math.floor((date.getTime()-start)/86400000)+1;
  var hour=date.getUTCHours()+date.getUTCMinutes()/60+date.getUTCSeconds()/3600+date.getUTCMilliseconds()/3600000;
  var a=2*Math.PI/days*(day-1+(hour-12)/24);
  var eq=229.18*(.000075+.001868*Math.cos(a)-.032077*Math.sin(a)-.014615*Math.cos(2*a)-.040849*Math.sin(2*a));
  var dec=.006918-.399912*Math.cos(a)+.070257*Math.sin(a)-.006758*Math.cos(2*a)+.000907*Math.sin(2*a)-.002697*Math.cos(3*a)+.00148*Math.sin(3*a);
  var lon=(180-15*hour-eq/4)*Math.PI/180;
  // Same geographic basis as GlobeLayer._labelVector.
  var x=Math.cos(lon)*Math.cos(dec),y=Math.sin(dec),z=-Math.sin(lon)*Math.cos(dec);
  return T?new T.Vector3(x,y,z):{x:x,y:y,z:z};
 }
 function localSolarDirection(globe,sun){
  // Night lighting belongs to geographic coordinates on the sphere. The
  // group's rotation is user-controlled camera orientation and must not move
  // the terminator across the surface while the globe is dragged.
  return sun.clone();
 }
 function hasVisibleNightMesh(){return entries.some(function(e){return e.mesh&&e.mesh.visible;});}
 function stopSolarLightingLoop(){if(solarLightingFrame)cancelAnimationFrame(solarLightingFrame);solarLightingFrame=0;}
 function scheduleSolarLightingLoop(){if(document.hidden||solarLightingFrame||!window.THREE||!hasVisibleNightMesh())return;solarLightingFrame=requestAnimationFrame(animateSolarLighting);}
 function animateSolarLighting(){
  solarLightingFrame=0;
  var T=window.THREE;if(document.hidden||!T||!hasVisibleNightMesh())return;
  var simulated=earthLightingViewActive()&&nightIsEnabled()?playbackDate(performance.now()):null;
  var sun=solarDirection(simulated||new Date(),T);var auroraTime=performance.now()*0.001;
  entries.forEach(function(e){
   if(!e.g||!e.g._group||!e.mesh||!e.mesh.material)return;
   e.mesh.material.uniforms.sunDirection.value.copy(sun);e.mesh.material.uniforms.auroraTime.value=auroraTime;if(dayPlayback.playing)e.g.__rmGlobeTilesDirty=true;
  });
  scheduleSolarLightingLoop();
 }
 function earthFlatActive(){var flat=window.layer_earth_2d;return !!(flat&&map.hasLayer(flat)&&!(window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.isGlobe()));}
 function earthGlobeActive(){return globes().length>0;}
 function earthLightingViewActive(){return earthFlatActive()||earthGlobeActive();}
 function nightIsEnabled(){var input=document.querySelector('.rm-day-night-row input[type="checkbox"]');return !!((window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.get(40))||(input&&input.checked));}
 function markEarthFlatDirty(){var flat=window.layer_earth_2d;if(flat&&map.hasLayer(flat))flat._dirty=true;}
 function playbackDate(now){if(dayPlayback.playing){var progress=Math.max(0,Math.min(1,(now-dayPlayback.startAt)/dayPlayback.durationMs));var elapsed=(dayPlayback.endDate.getTime()-dayPlayback.startDate.getTime())*progress;return new Date(dayPlayback.startDate.getTime()+elapsed);}return dayPlayback.frozenDate;}
 function playbackDisplayDate(now){var date=playbackDate(now);return date||null;}
 function announceDayPlayback(){window.dispatchEvent(new CustomEvent('rm-earth-night-day-playback',{detail:{playing:dayPlayback.playing}}));}
 function stopDayPlayback(reset){var changed=dayPlayback.playing||!!dayPlayback.frozenDate;if(!changed)return;if(dayPlayback.frame)cancelAnimationFrame(dayPlayback.frame);dayPlayback.frame=0;dayPlayback.playing=false;dayPlayback.startDate=null;if(reset)dayPlayback.frozenDate=null;markEarthFlatDirty();announceDayPlayback();}
 function finishDayPlayback(){if(!dayPlayback.playing)return;dayPlayback.playing=false;dayPlayback.frame=0;dayPlayback.frozenDate=new Date(dayPlayback.endDate);dayPlayback.startDate=null;markEarthFlatDirty();announceDayPlayback();}
 function stepDayPlayback(now){if(!dayPlayback.playing)return;if(!earthPageActive()||!nightIsEnabled()){stopDayPlayback(true);return;}if(now-dayPlayback.startAt>=dayPlayback.durationMs){finishDayPlayback();return;}markEarthFlatDirty();dayPlayback.frame=requestAnimationFrame(stepDayPlayback);}
 function startPlayback(mode){if(!earthLightingViewActive()||!nightIsEnabled()||['day','rolling','current','next'].indexOf(mode)<0)return false;stopDayPlayback(true);var now=new Date(),range=mode==='day'?[now,new Date(now.getTime()+dayMs)]:yearRange(mode,now);dayPlayback.mode=mode;dayPlayback.durationMs=mode==='day'?24000:yearDurationMs;dayPlayback.startDate=range[0];dayPlayback.endDate=range[1];dayPlayback.startAt=performance.now();dayPlayback.frozenDate=null;dayPlayback.playing=true;dayPlayback.frame=requestAnimationFrame(stepDayPlayback);markEarthFlatDirty();announceDayPlayback();return true;}
 function setYearDuration(seconds){var n=Number(seconds);if(!Number.isFinite(n))return yearDurationMs/1000;var duration=Math.max(60,Math.min(3000,n))*1000;if(duration===yearDurationMs)return duration/1000;if(dayPlayback.playing&&yearMode()){var now=performance.now(),progress=Math.max(0,Math.min(1,(now-dayPlayback.startAt)/dayPlayback.durationMs));dayPlayback.durationMs=duration;dayPlayback.startAt=now-progress*duration;}yearDurationMs=duration;return duration/1000;}
 function toggleDayPlayback(){if(dayPlayback.playing){stopDayPlayback(true);return false;}return startPlayback('day');}
 window.rmEarthSolarDirection=function(date,T){var simulated=earthFlatActive()&&nightIsEnabled()?playbackDate(performance.now()):null;return solarDirection(simulated||date||new Date(),T);};
 window.rmEarthNightDayPlayback={isPlaying:function(){return dayPlayback.playing;},getDate:function(){if(!earthLightingViewActive()||!nightIsEnabled())return null;return playbackDisplayDate(performance.now());},toggle:toggleDayPlayback,start:startPlayback,getMode:function(){return dayPlayback.mode;},getYearDuration:function(){return yearDurationMs/1000;},setYearDuration:setYearDuration,getSeason:function(){return seasonLabel(playbackDate(performance.now()));},stop:function(){stopDayPlayback(true);},durationSeconds:24};
 function createNightRow(parent){
  if(!parent)return null;
  var row=document.createElement('div');row.className='rm-day-night-row';
  var label=document.createElement('label');label.style.cssText='display:flex;align-items:center;justify-content:flex-start;gap:5px;cursor:pointer;';
  var input=document.createElement('input');input.type='checkbox';input.setAttribute('aria-label','Night');
  var text=document.createElement('span');text.textContent='Night';
  label.append(input,text);row.append(label);
  var next=parent.querySelector('.rm-clouds-row,.rm-rotation-row');
  if(next&&next.parentNode===parent)parent.insertBefore(row,next);else parent.appendChild(row);
  RMCore.DomEvent.disableClickPropagation(row);RMCore.DomEvent.disableScrollPropagation(row);
  input.addEventListener('change',function(){enabled=input.checked;if(!enabled)stopDayPlayback(true);if(window.rmEarthGlobeOptions)window.rmEarthGlobeOptions.set(40,enabled);sync();});
  return row;
 }
 function sync(){
  if(document.hidden){stopSolarLightingLoop();return;}
  if(window.rmEarthGlobeOptions)enabled=window.rmEarthGlobeOptions.get(40);
  if(lastFlatEnabled!==enabled){lastFlatEnabled=enabled;markEarthFlatDirty();}
  if(!enabled||!earthPageActive())stopDayPlayback(true);
  var active=globes(),T=window.THREE;
  var earthPath=/^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';
  var rotations=document.querySelectorAll('.rm-rotation-row');
  if(earthPath&&!document.querySelector('.rm-day-night-row')&&!rotations.length){
   var cloud=document.querySelector('.rm-clouds-row'),parent=cloud&&cloud.parentNode;
   if(!parent)parent=document.querySelector('.rm-earth-lighting-controls');
   if(!parent){
    var list=document.querySelector('.rm-countries-overlay-control .mm-control-layers-list');
    if(list){
     parent=list.querySelector('.rm-earth-lighting-controls');
     if(!parent){parent=document.createElement('div');parent.className='rm-earth-lighting-controls';list.insertBefore(parent,list.firstChild);}
    }
   }
   if(!parent)parent=document.querySelector('.rm-tools-earth-lighting');
   if(parent)createNightRow(parent);
  }
  rotations.forEach(function(rotation){
   var row=rotation.parentNode.querySelector('.rm-day-night-row');
   if(!row){
    row=document.querySelector('.rm-day-night-row');
    if(row)rotation.parentNode.insertBefore(row,rotation);else row=createNightRow(rotation.parentNode);
   }
  });
  document.querySelectorAll('.rm-day-night-row').forEach(function(row){var input=row.querySelector('input');row.hidden=!earthPath;if(input)input.checked=enabled;});
  entries=entries.filter(function(e){
   if((enabled||e.g._baseKey==="night")&&active.indexOf(e.g)!==-1&&e.group===e.g._group)return true;
   e.group.remove(e.mesh);e.group.remove(e.baseMesh);e.g.__rmGlobeTilesDirty=true;e.mesh.geometry.dispose();e.mesh.material.dispose();e.baseMesh.material.dispose();return false;
  });
  if(!T){stopSolarLightingLoop();return;}
  var simulated=earthLightingViewActive()&&enabled?playbackDate(performance.now()):null;
  var sun=solarDirection(simulated||new Date(),T);
  if(!dayTexture){dayTexture=new T.TextureLoader().load("/images/earth/basemaps/photo-4096.webp");dayTexture.wrapS=T.RepeatWrapping;dayTexture.minFilter=T.LinearFilter;dayTexture.magFilter=T.LinearFilter;}
  active.forEach(function(g){
   if(!enabled&&g._baseKey!=="night")return;
   var detail=window.rmEarthNightDetail?window.rmEarthNightDetail(g,T):null;
   var existing=entries.find(function(e){return e.g===g;});
   if(existing){if(existing.mesh.visible!==enabled||existing.baseMesh.visible!==(g._baseKey==="night"))g.__rmGlobeTilesDirty=true;existing.mesh.visible=enabled;existing.baseMesh.visible=g._baseKey==="night";var u=existing.mesh.material.uniforms;u.sunDirection.value.copy(localSolarDirection(g,sun));u.dayNightEnabled.value=enabled?1:0;if(detail&&detail.texture){u.detailMap.value=detail.texture;u.detailBounds.value.copy(detail.bounds);u.detailReady.value=1;}return;}
   var material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,side:T.FrontSide,
    uniforms:{dayMap:{value:dayTexture},dayNightEnabled:{value:enabled?1:0},basePass:{value:0},sunDirection:{value:localSolarDirection(g,sun)},auroraTime:{value:performance.now()*0.001},detailMap:{value:detail&&detail.texture?detail.texture:null},detailBounds:{value:detail?detail.bounds.clone():new T.Vector4(0,0,1,1)},detailReady:{value:detail&&detail.texture?1:0}},
    vertexShader:'varying vec3 surface; varying vec2 nightUv; void main(){surface=normalize(position);nightUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'precision highp float; uniform vec3 sunDirection; uniform float auroraTime; uniform sampler2D detailMap; uniform vec4 detailBounds; uniform float detailReady; uniform float basePass; uniform sampler2D dayMap; uniform float dayNightEnabled; varying vec3 surface; varying vec2 nightUv; void main(){float daylight=dot(normalize(surface),sunDirection); float night=1.0-smoothstep(-0.10,0.10,daylight); float lightsNight=1.0-smoothstep(-0.10,-0.01,daylight);float twilightProgress=clamp(-daylight/0.309017,0.0,1.0);float twilightWarmToBlue=smoothstep(0.22,0.44,twilightProgress);float twilightBlueToViolet=smoothstep(0.56,0.78,twilightProgress);float twilightFade=smoothstep(0.0,0.10,twilightProgress)*(1.0-smoothstep(0.88,1.0,twilightProgress));vec3 twilightColor=mix(mix(vec3(0.22,0.105,0.045),vec3(0.035,0.085,0.18),twilightWarmToBlue),vec3(0.06,0.04,0.14),twilightBlueToViolet); float coverage=0.0; vec3 mapColor=vec3(0.0); vec3 p=normalize(surface); float mx=fract(atan(-p.z,p.x)/6.28318530718+0.5); float latitude=asin(clamp(p.y,-0.9961947,0.9961947)); float my=(1.0-log(tan(0.78539816339+latitude*0.5))/3.14159265359)*0.5; float dx=fract(mx-detailBounds.x+1.0); vec2 local=vec2(dx/detailBounds.z,(my-detailBounds.y)/detailBounds.w); if(detailReady>0.5&&local.x>=0.0&&local.x<=1.0&&local.y>=0.0&&local.y<=1.0){mapColor=texture2D(detailMap,vec2(local.x,1.0-local.y)).rgb;coverage=1.0;} if(basePass>0.5){vec3 baseColor=mapColor;if(dayNightEnabled>0.5){vec3 dayColor=texture2D(dayMap,vec2(fract(nightUv.x+0.25),nightUv.y)).rgb;baseColor=mix(dayColor,mapColor,lightsNight);}gl_FragColor=vec4(baseColor,coverage);}else{ float luminance=dot(mapColor,vec3(0.2126,0.7152,0.0722)); float adjusted=pow(clamp((luminance-0.12)/0.88,0.0,1.0),0.75); vec3 lightColor=mapColor*(adjusted/max(luminance,0.0001)); vec3 nightColor=clamp(vec3(dot(lightColor,vec3(0.393,0.769,0.189)),dot(lightColor,vec3(0.349,0.686,0.168)),dot(lightColor,vec3(0.272,0.534,0.131))),0.0,1.0); nightColor*=lightsNight; nightColor=mix(nightColor,twilightColor,0.28*twilightFade);float magneticLatitude=degrees(asin(clamp(dot(p,vec3(0.052,0.986,0.159)),-1.0,1.0)));float absMagLat=abs(magneticLatitude);float lon=atan(-p.z,p.x);float ovalCenter=67.0+2.4*sin(lon*2.0+auroraTime*0.12)+1.0*sin(lon*5.0-auroraTime*0.08);float bandOffset=absMagLat-ovalCenter;float ovalDistance=abs(bandOffset);float oval=1.0-smoothstep(3.0,8.5,ovalDistance);float curtains=0.5+0.5*sin(lon*9.0+1.2*sin(lon*3.0+auroraTime*0.15)+bandOffset*0.65+auroraTime*0.22);float filaments=0.5+0.5*sin(lon*19.0+1.0*sin(lon*4.0+auroraTime*0.13)+bandOffset*1.15-auroraTime*0.28);float auroraNight=1.0-smoothstep(-0.32,-0.07,daylight);float auroraStrength=oval*auroraNight*(0.10+0.21*curtains+0.09*filaments);float auroraFringe=(1.0-smoothstep(0.8,2.8,abs(ovalDistance-5.5)))*auroraNight*(0.008+0.02*curtains);nightColor=min(vec3(1.0),nightColor+vec3(0.018,0.46,0.21)*auroraStrength+vec3(0.16,0.025,0.13)*auroraFringe); gl_FragColor=vec4(nightColor,night*0.97);}\n #include <tonemapping_fragment>\n #include <encodings_fragment>\n}'
   });
   var mesh=new T.Mesh(new T.SphereGeometry(1.008,256,192),material);mesh.renderOrder=7;mesh.raycast=function(){};
   var baseMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.FrontSide,vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,uniforms:Object.assign({},material.uniforms,{basePass:{value:1}})});
   var baseMesh=new T.Mesh(mesh.geometry,baseMaterial);baseMesh.renderOrder=0.5;baseMesh.raycast=function(){};baseMesh.visible=g._baseKey==="night";mesh.visible=enabled;
   g._group.add(baseMesh);g._group.add(mesh);g.__rmGlobeTilesDirty=true;entries.push({g:g,group:g._group,mesh:mesh,baseMesh:baseMesh});
  });
  if(hasVisibleNightMesh())scheduleSolarLightingLoop();else stopSolarLightingLoop();
 }
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('rm-earth-globe-options',sync);
 var syncTimer=0;
 function stopSyncTimer(){if(syncTimer)clearInterval(syncTimer);syncTimer=0;}
 function startSyncTimer(){if(!document.hidden&&!syncTimer)syncTimer=setInterval(sync,1000);}
 document.addEventListener('visibilitychange',function(){if(document.hidden){stopSolarLightingLoop();stopSyncTimer();}else{sync();startSyncTimer();}});
 sync();startSyncTimer();
})();
