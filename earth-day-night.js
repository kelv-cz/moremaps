/* Soft Earth night overlay. Solar coordinates: https://aa.usno.navy.mil/faq/sun_approx */
(function(){
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var enabled=false,entries=[],dayTexture=null,solarLightingFrame=0,lastFlatEnabled=null;
 var dayPlayback={playing:false,startAt:0,startDate:null,endDate:null,frozenDate:null,frame:0,durationMs:24000,mode:'day'};
 var dayMs=86400000,dayStepMs=3*60*60*1000,yearDurationMs=2000000;
 function yearRange(mode,now){var y=now.getUTCFullYear(),h=now.getUTCHours(),m=now.getUTCMinutes(),sec=now.getUTCSeconds();if(mode==='rolling'){var end=new Date(now);end.setUTCFullYear(y+1);if(end.getUTCMonth()!==now.getUTCMonth())end.setUTCDate(0);return [now,end];}if(mode==='next')y++;return [new Date(Date.UTC(y,0,1)),new Date(Date.UTC(y+(mode==='interval'?2:1),0,1)-1)];}
 function yearMode(){return dayPlayback.mode!=='day';}
 var rad=Math.PI/180;
 function solarCoordinates(date){
  var d=(date.getTime()-Date.UTC(2000,0,1,12))/dayMs;
  var g=(357.529+0.98560028*d)*rad,q=(280.459+0.98564736*d);
  var lambda=(q+1.915*Math.sin(g)+.020*Math.sin(2*g))*rad;
  var e=(23.439-.00000036*d)*rad;
  var ra=Math.atan2(Math.cos(e)*Math.sin(lambda),Math.cos(lambda))/rad;
  var eq=((q-ra)%360+540)%360-180;
  var dec=Math.asin(Math.sin(e)*Math.sin(lambda));
  var hour=(date.getTime()%dayMs+dayMs)%dayMs/3600000;
  return {dec:dec,lon:(180-15*hour-eq)*rad,lambda:(lambda/rad%360+360)%360,tilt:e/rad};
 }
 function seasonLabel(date){if(!date||!yearMode())return '';var l=solarCoordinates(date).lambda,index=Math.round(l/90)%4,dist=Math.abs(((l-index*90+540)%360)-180);return dist<=1.5?['March equinox','June solstice','September equinox','December solstice'][index]:'';}
 function seasonGuideData(){var date=playbackDate(performance.now());if(window.rmEarthWeather?.isOpen()||!date||!yearMode()||!earthPageActive()||!nightIsEnabled())return null;var c=solarCoordinates(date),dec=c.dec/rad;return {declination:dec,longitude:((c.lon/rad%360)+540)%360-180,tilt:c.tilt,polarLimit:90-Math.abs(dec),season:seasonLabel(date)};}
 function earthPageActive(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function globes(){
  if(!earthPageActive())return [];
  return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});
 }
 function solarDirection(date,T){
  var c=solarCoordinates(date),lon=c.lon,dec=c.dec;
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
  var simulated=earthLightingViewActive()&&nightIsEnabled()?(window.rmEarthWeather?.getDate()||playbackDate(performance.now())):null;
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
 function playbackDisplayDate(now){return window.rmEarthWeather?.getDate()||playbackDate(now)||null;}
 function announceDayPlayback(){window.dispatchEvent(new CustomEvent('rm-earth-night-day-playback',{detail:{playing:dayPlayback.playing}}));}
 function stopDayPlayback(reset){var changed=dayPlayback.playing||!!dayPlayback.frozenDate;if(!changed)return;if(dayPlayback.frame)cancelAnimationFrame(dayPlayback.frame);dayPlayback.frame=0;dayPlayback.playing=false;dayPlayback.startDate=null;if(reset)dayPlayback.frozenDate=null;markEarthFlatDirty();announceDayPlayback();}
 function finishDayPlayback(){if(!dayPlayback.playing)return;dayPlayback.playing=false;dayPlayback.frame=0;dayPlayback.frozenDate=new Date(dayPlayback.endDate);dayPlayback.startDate=null;markEarthFlatDirty();announceDayPlayback();}
 function stepDayPlayback(now){if(!dayPlayback.playing||document.hidden)return;if(!earthPageActive()||!nightIsEnabled()){stopDayPlayback(true);return;}if(now-dayPlayback.startAt>=dayPlayback.durationMs){finishDayPlayback();return;}markEarthFlatDirty();dayPlayback.frame=requestAnimationFrame(stepDayPlayback);}
 function startPlayback(mode){if(!earthLightingViewActive()||!nightIsEnabled()||['day','rolling','current','next','interval'].indexOf(mode)<0)return false;if(window.rmEarthWeather?.isOpen())return false;stopDayPlayback(true);var now=new Date(),range=mode==='day'?[now,new Date(now.getTime()+dayMs)]:yearRange(mode,now);dayPlayback.mode=mode;dayPlayback.durationMs=mode==='day'?24000:yearDurationMs*(mode==='interval'?2:1);dayPlayback.startDate=range[0];dayPlayback.endDate=range[1];dayPlayback.startAt=performance.now();dayPlayback.frozenDate=null;dayPlayback.playing=true;dayPlayback.frame=requestAnimationFrame(stepDayPlayback);markEarthFlatDirty();announceDayPlayback();return true;}
 function setYearDuration(seconds){var n=Number(seconds);if(!Number.isFinite(n))return yearDurationMs/1000;var duration=Math.max(60,Math.min(3000,n))*1000;if(duration===yearDurationMs)return duration/1000;if(dayPlayback.playing&&yearMode()){var now=performance.now(),progress=Math.max(0,Math.min(1,(now-dayPlayback.startAt)/dayPlayback.durationMs));dayPlayback.durationMs=duration*(dayPlayback.mode==='interval'?2:1);dayPlayback.startAt=now-progress*dayPlayback.durationMs;}yearDurationMs=duration;return duration/1000;}
 function toggleDayPlayback(){if(dayPlayback.playing){stopDayPlayback(true);return false;}return startPlayback('day');}
 window.rmEarthSolarDirection=function(date,T){var simulated=earthLightingViewActive()&&nightIsEnabled()?(window.rmEarthWeather?.getDate()||playbackDate(performance.now())):null;return solarDirection(simulated||date||new Date(),T);};
 window.rmEarthNightDayPlayback={isPlaying:function(){return dayPlayback.playing;},getDate:function(){if(!earthLightingViewActive()||!nightIsEnabled())return null;return playbackDisplayDate(performance.now());},toggle:toggleDayPlayback,start:startPlayback,getMode:function(){return dayPlayback.mode;},getYearDuration:function(){return yearDurationMs/1000;},setYearDuration:setYearDuration,getSeason:function(){return window.rmEarthWeather?.isOpen()?'':seasonLabel(playbackDate(performance.now()));},getGuides:seasonGuideData,stop:function(){stopDayPlayback(true);},durationSeconds:24};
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
 // The Sun far behind the globe, in its real direction and real size (0.53°), with a glow around it, and the
 // edge of the atmosphere lit from behind. Both follow the same direction as the night itself.
 function createSun(g,T,direction){
  var world=new T.Vector3(),spot=new T.Vector3(),size=new T.Vector3(84,84,1),turn=new T.Quaternion();
  // Not marked transparent: it belongs to the sky, so it is drawn before the globe.
  var sky=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({blending:T.AdditiveBlending,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 at;void main(){at=position.xy*84.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'precision highp float;varying vec2 at;void main(){float r=degrees(atan(length(at),50.));float a=atan(at.y,at.x);float disc=1.-smoothstep(.24,.30,r);float corona=1.25/(1.+pow(r/.75,2.1));float rays=(pow(abs(cos(a*3.)),60.)+.5*pow(abs(cos(a*2.+.6)),90.))*exp(-r/2.2)*.5;float wide=.30*exp(-r/7.)+.13*exp(-r/15.);float end=1.-smoothstep(30.,39.,r);vec3 c=vec3(1.,.98,.92)*disc+vec3(1.,.86,.58)*(corona+rays)+vec3(1.,.74,.42)*wide;c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(max(c*end,0.),1.);}'}));
  sky.name='rm-earth-sun';sky.renderOrder=-5;sky.frustumCulled=false;sky.raycast=function(){};
  sky.onBeforeRender=function(renderer,scene,camera){world.copy(direction).transformDirection(g._group.matrixWorld);spot.setFromMatrixPosition(camera.matrixWorld).addScaledVector(world,50);turn.setFromRotationMatrix(new T.Matrix4().lookAt(world,new T.Vector3(),camera.up).multiply(new T.Matrix4().makeRotationY(Math.PI)));sky.matrixWorld.compose(spot,turn,size);sky.material.side=T.DoubleSide;};
  var rim=new T.Mesh(new T.SphereGeometry(1.065,160,112),new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,blending:T.AdditiveBlending,uniforms:{sun:{value:new T.Vector3()}},
   vertexShader:'varying vec3 place;varying vec3 centre;void main(){vec4 p=modelViewMatrix*vec4(position,1.);place=p.xyz;centre=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*p;}',
   fragmentShader:'precision highp float;uniform vec3 sun;varying vec3 place;varying vec3 centre;void main(){vec3 d=normalize(place),p=d*dot(centre,d)-centre;float b=length(p);if(b<.99)discard;float towards=max(dot(d,sun),0.),side=dot(p/b,sun);float light=pow(towards,7.)*smoothstep(-.30,.35,side+.25);float h=max(0.,b-1.);float line=smoothstep(.992,1.001,b)*(exp(-h/.006)*1.5+exp(-h/.020)*.5)*(1.-smoothstep(1.045,1.065,b));vec3 c=mix(vec3(1.,.50,.16),vec3(.32,.58,1.),smoothstep(.002,.026,h));gl_FragColor=vec4(c,light*line);}'}));
  rim.name='rm-earth-sun-rim';rim.renderOrder=8;rim.raycast=function(){};
  rim.onBeforeRender=function(renderer,scene,camera){rim.material.uniforms.sun.value.copy(direction).transformDirection(g._group.matrixWorld).transformDirection(camera.matrixWorldInverse);rim.material.uniformsNeedUpdate=true;};
  g._group.add(sky);g._group.add(rim);return [sky,rim];
 }
 function sync(){
  if(document.hidden){stopSolarLightingLoop();return;}
  if(window.rmEarthGlobeOptions)enabled=window.rmEarthGlobeOptions.get(40);
  if(lastFlatEnabled!==enabled){lastFlatEnabled=enabled;markEarthFlatDirty();}
  if(!enabled||!earthPageActive())stopDayPlayback(true);
  var active=globes(),T=window.THREE;
  var earthPath=earthPageActive();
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
   e.group.remove(e.mesh);e.group.remove(e.baseMesh);e.sun.forEach(function(o){e.group.remove(o);o.geometry.dispose();o.material.dispose();});e.g.__rmGlobeTilesDirty=true;e.mesh.geometry.dispose();e.mesh.material.dispose();e.baseMesh.material.dispose();return false;
  });
  if(!T){stopSolarLightingLoop();return;}
  var simulated=earthLightingViewActive()&&enabled?(window.rmEarthWeather?.getDate()||playbackDate(performance.now())):null;
  var sun=solarDirection(simulated||new Date(),T);
  // The photo is over 1 MB. Fetch it only for a globe that shows the night.
  if(!dayTexture&&active.some(function(g){return enabled||g._baseKey==="night";})){dayTexture=new T.TextureLoader().load("/images/earth/basemaps/photo-4096.webp");dayTexture.wrapS=T.RepeatWrapping;dayTexture.minFilter=T.LinearFilter;dayTexture.magFilter=T.LinearFilter;}
  active.forEach(function(g){
   if(!enabled&&g._baseKey!=="night")return;
   var detail=window.rmEarthNightDetail?window.rmEarthNightDetail(g,T):null;
   var existing=entries.find(function(e){return e.g===g;});
   if(existing){if(existing.mesh.visible!==enabled||existing.baseMesh.visible!==(g._baseKey==="night"))g.__rmGlobeTilesDirty=true;existing.mesh.visible=enabled;existing.sun.forEach(function(o){o.visible=enabled;});existing.baseMesh.visible=g._baseKey==="night";var u=existing.mesh.material.uniforms;u.sunDirection.value.copy(localSolarDirection(g,sun));u.dayNightEnabled.value=enabled?1:0;if(detail&&detail.texture){u.detailMap.value=detail.texture;u.detailBounds.value.copy(detail.bounds);u.detailReady.value=1;}return;}
   var material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,side:T.FrontSide,
    uniforms:{dayMap:{value:dayTexture},dayNightEnabled:{value:enabled?1:0},basePass:{value:0},sunDirection:{value:localSolarDirection(g,sun)},auroraTime:{value:performance.now()*0.001},detailMap:{value:detail&&detail.texture?detail.texture:null},detailBounds:{value:detail?detail.bounds.clone():new T.Vector4(0,0,1,1)},detailReady:{value:detail&&detail.texture?1:0}},
    vertexShader:'varying vec3 surface; varying vec2 nightUv; void main(){surface=normalize(position);nightUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'precision highp float; uniform vec3 sunDirection; uniform float auroraTime; uniform sampler2D detailMap; uniform vec4 detailBounds; uniform float detailReady; uniform float basePass; uniform sampler2D dayMap; uniform float dayNightEnabled; varying vec3 surface; varying vec2 nightUv; void main(){float daylight=dot(normalize(surface),sunDirection); float night=1.0-smoothstep(-0.10,0.10,daylight); float lightsNight=1.0-smoothstep(-0.10,-0.01,daylight);float twilightProgress=clamp(-daylight/0.309017,0.0,1.0);float twilightWarmToBlue=smoothstep(0.22,0.44,twilightProgress);float twilightBlueToViolet=smoothstep(0.56,0.78,twilightProgress);float twilightFade=smoothstep(0.0,0.10,twilightProgress)*(1.0-smoothstep(0.88,1.0,twilightProgress));vec3 twilightColor=mix(mix(vec3(0.22,0.105,0.045),vec3(0.035,0.085,0.18),twilightWarmToBlue),vec3(0.06,0.04,0.14),twilightBlueToViolet); float coverage=0.0; vec3 mapColor=vec3(0.0); vec3 p=normalize(surface); float mx=fract(atan(-p.z,p.x)/6.28318530718+0.5); float latitude=asin(clamp(p.y,-0.9961947,0.9961947)); float my=(1.0-log(tan(0.78539816339+latitude*0.5))/3.14159265359)*0.5; float dx=fract(mx-detailBounds.x+1.0); vec2 local=vec2(dx/detailBounds.z,(my-detailBounds.y)/detailBounds.w); if(detailReady>0.5&&local.x>=0.0&&local.x<=1.0&&local.y>=0.0&&local.y<=1.0){mapColor=texture2D(detailMap,vec2(local.x,1.0-local.y)).rgb;coverage=1.0;} if(basePass>0.5){vec3 baseColor=mapColor;if(dayNightEnabled>0.5){vec3 dayColor=texture2D(dayMap,vec2(fract(nightUv.x+0.25),nightUv.y)).rgb;baseColor=mix(dayColor,mapColor,lightsNight);}gl_FragColor=vec4(baseColor,coverage);}else{ float luminance=dot(mapColor,vec3(0.2126,0.7152,0.0722)); float adjusted=pow(clamp((luminance-0.12)/0.88,0.0,1.0),0.75); vec3 lightColor=mapColor*(adjusted/max(luminance,0.0001)); vec3 nightColor=clamp(vec3(dot(lightColor,vec3(0.393,0.769,0.189)),dot(lightColor,vec3(0.349,0.686,0.168)),dot(lightColor,vec3(0.272,0.534,0.131))),0.0,1.0); nightColor*=lightsNight; nightColor=mix(nightColor,twilightColor,0.28*twilightFade);float magneticLatitude=degrees(asin(clamp(dot(p,vec3(0.052,0.986,0.159)),-1.0,1.0)));float absMagLat=abs(magneticLatitude);float lon=atan(-p.z,p.x);float ovalCenter=67.0+2.4*sin(lon*2.0+auroraTime*0.12)+1.0*sin(lon*5.0-auroraTime*0.08);float bandOffset=absMagLat-ovalCenter;float ovalDistance=abs(bandOffset);float oval=1.0-smoothstep(3.0,8.5,ovalDistance);float curtains=0.5+0.5*sin(lon*9.0+1.2*sin(lon*3.0+auroraTime*0.15)+bandOffset*0.65+auroraTime*0.22);float filaments=0.5+0.5*sin(lon*19.0+1.0*sin(lon*4.0+auroraTime*0.13)+bandOffset*1.15-auroraTime*0.28);float auroraNight=1.0-smoothstep(-0.32,-0.07,daylight);float auroraStrength=oval*auroraNight*(0.10+0.21*curtains+0.09*filaments);float auroraFringe=(1.0-smoothstep(0.8,2.8,abs(ovalDistance-5.5)))*auroraNight*(0.008+0.02*curtains);nightColor=min(vec3(1.0),nightColor+vec3(0.018,0.46,0.21)*auroraStrength+vec3(0.16,0.025,0.13)*auroraFringe); gl_FragColor=vec4(nightColor,night*0.97);}\n #include <tonemapping_fragment>\n #include <encodings_fragment>\n}'
   });
   var mesh=new T.Mesh(new T.SphereGeometry(1.008,256,192),material);mesh.name='rm-earth-night';mesh.renderOrder=7;mesh.raycast=function(){};
   var baseMaterial=new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:T.FrontSide,vertexShader:material.vertexShader,fragmentShader:material.fragmentShader,uniforms:Object.assign({},material.uniforms,{basePass:{value:1}})});
   var baseMesh=new T.Mesh(mesh.geometry,baseMaterial);baseMesh.renderOrder=0.5;baseMesh.raycast=function(){};baseMesh.visible=g._baseKey==="night";mesh.visible=enabled;
   g._group.add(baseMesh);g._group.add(mesh);g.__rmGlobeTilesDirty=true;var sunParts=createSun(g,T,material.uniforms.sunDirection.value);sunParts.forEach(function(o){o.visible=enabled;});entries.push({g:g,group:g._group,mesh:mesh,baseMesh:baseMesh,sun:sunParts});
  });
  if(hasVisibleNightMesh())scheduleSolarLightingLoop();else stopSolarLightingLoop();
 }
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('rm-earth-globe-options',sync);window.addEventListener('rm-earth-weather-time',function(){markEarthFlatDirty();globes().forEach(function(g){g.__rmGlobeTilesDirty=true;});sync();});
 var syncTimer=0;
 function stopSyncTimer(){if(syncTimer)clearInterval(syncTimer);syncTimer=0;}
 function startSyncTimer(){if(!document.hidden&&!syncTimer)syncTimer=setInterval(sync,1000);}
 document.addEventListener('visibilitychange',function(){if(document.hidden){if(dayPlayback.playing){dayPlayback.frozenDate=playbackDate(performance.now());stopDayPlayback(false);}stopSolarLightingLoop();stopSyncTimer();}else{sync();startSyncTimer();}});
 sync();startSyncTimer();
})();
