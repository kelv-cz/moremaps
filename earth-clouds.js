/* Near-real-time EUMETSAT cloud composite, refreshed by Live Cloud Maps every 3h. */
(function(){
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var source='https://clouds.matteason.co.uk/images/4096x2048/clouds-alpha.png';
 var attribution='Clouds: <a href="https://clouds.matteason.co.uk/" target="_blank" rel="noopener">Live Cloud Maps</a> · Contains modified EUMETSAT data';
 var enabled=false,image=null,liveImage=null,texture=null,busy=false,lastLoad=0,status='Updates every 3 hours',attributed=false;
 var liveController=null,liveCredit=attribution,currentCredit=attribution,lightingStamp='',nightEnabled=false,preloadPending=false,lastAttempt=0;
 var flat=new RMCore.Layer();flat.onAdd=flat.onRemove=function(){};function refreshFlat(show){var next=show?image:null;window.rmEarthCloudImage=next;var scene=window.layer_earth_2d;if(scene)scene._dirty=true;}
 function dirtyGlobe(g){if(g)g.__rmGlobeTilesDirty=true;}
 var meshes=[];
 function earth(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function activeGlobes(){return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});}
 function updateRows(){document.querySelectorAll('.rm-clouds-toggle').forEach(function(input){input.checked=enabled;});document.querySelectorAll('.rm-clouds-status').forEach(function(el){el.textContent=status;});}
 function load(){
  if(busy||!earth()||document.hidden||window.rmEarthWeather?.getFrame())return;
  lastAttempt=Date.now();busy=true;status=image?'Refreshing clouds…':'Loading clouds…';updateRows();
  var controller=new AbortController();liveController=controller;var timeout=setTimeout(function(){controller.abort();},12000);
  fetch(source,{mode:'cors',cache:'no-cache',signal:controller.signal}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.blob();}).then(function(blob){
   return new Promise(function(resolve,reject){var url=URL.createObjectURL(blob),next=new Image();next.onload=function(){URL.revokeObjectURL(url);resolve(next);};next.onerror=function(){URL.revokeObjectURL(url);reject(Error('Invalid cloud image'));};next.src=url;});
  }).then(function(next){
   if(controller.signal.aborted||document.hidden)return;liveCredit=attribution;liveImage=next;lastLoad=Date.now();if(window.rmEarthWeather?.getFrame())return;image=next;
   if(texture){texture.image=image;texture.needsUpdate=true;}
   if(enabled&&earth()){refreshFlat(!activeGlobes().length);activeGlobes().forEach(dirtyGlobe);}
   status='Loaded '+new Date(lastLoad).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+' · updates ~3h';
  }).catch(async function(){
   if(document.hidden)return;if(!liveImage&&enabled&&!window.rmEarthWeather?.getFrame()){ 
    var c=new AbortController();liveController=c;try{
     var result=await window.rmEarthWeather.loadLiveField('cloud',Math.floor(Date.now()/10800000)*10800000,c.signal);
     if(c.signal.aborted||document.hidden)return;liveImage=result.grid;liveCredit='Clouds: NOAA GFS model';lastLoad=Date.now();status='Clouds · GFS '+new Date(result.time).toISOString().slice(11,16)+' UTC';
     if(!window.rmEarthWeather?.getFrame()){image=liveImage;if(texture){texture.image=image;texture.needsUpdate=true;}refreshFlat(!activeGlobes().length);activeGlobes().forEach(dirtyGlobe);}return;
    }catch(e){}
   }
   status=image?'Cloud refresh unavailable · showing last loaded image':'Clouds unavailable · retrying';
  }).finally(function(){clearTimeout(timeout);liveController=null;busy=false;if(!document.hidden){updateRows();schedule();}});
 }
 // The live image is large. Prepare it when the pointer or focus reaches the
 // control, not for every visitor.
 var wanted=false;
 function want(e){if(!wanted&&e.target.closest?.('.rm-lighting-icon-clouds,.rm-clouds-row')){wanted=true;preload();}}
 document.addEventListener('pointerover',want,{passive:true});document.addEventListener('focusin',want);
 function preload(){
  if(!wanted||window.rmEarthWeather?.getFrame()||preloadPending||busy||document.hidden||!earth()||(image&&Date.now()-lastLoad<1800000)||Date.now()-lastAttempt<60000)return;
  preloadPending=true;var run=function(){preloadPending=false;if(!busy&&earth()&&!document.hidden&&(!image||Date.now()-lastLoad>=1800000))load();};
  if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:1500});else setTimeout(run,250);
 }
 function insertControls(){
  // The tools panel already owns the row. A second one would be removed as a
  // duplicate at once, and each round rebuilt all the panels again.
  if(earth()&&document.querySelector('.rm-tools-earth-lighting>.rm-clouds-row'))return;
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
  var model=window.rmEarthWeather?.getFrame(),nextImage=model?(model.cloud||image||liveImage):(liveImage||image);
  var credit=nextImage&&nextImage===model?.cloud?'Clouds: NOAA GFS model':nextImage===liveImage?liveCredit:currentCredit;
  if(image!==nextImage){image=nextImage;if(texture&&image){texture.image=image;texture.needsUpdate=true;}globes.forEach(dirtyGlobe);}
  if(attributed&&credit!==currentCredit){map.attributionControl.removeAttribution(currentCredit);attributed=false;}currentCredit=credit;
  nightEnabled=!!(window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.get(40));
  var stamp=String(nightEnabled)+':'+Math.floor(Date.now()/10000);
  if(stamp!==lightingStamp){lightingStamp=stamp;if(image&&map.hasLayer(flat))refreshFlat(true);}
  var showFlat=!!(active&&image&&!globes.length);
  if(showFlat){if(!map.hasLayer(flat)){map.addLayer(flat);refreshFlat(true);}}else if(map.hasLayer(flat)){map.removeLayer(flat);refreshFlat(false);}
  if(window.rmEarthCloudImage!==(showFlat?image:null))refreshFlat(showFlat);
  if(active&&!attributed){map.attributionControl.addAttribution(currentCredit);attributed=true;}
  if(!active&&attributed){map.attributionControl.removeAttribution(currentCredit);attributed=false;}
  meshes=meshes.filter(function(entry){if(!active||!image||globes.indexOf(entry.g)===-1||entry.group!==entry.g._group){entry.group.remove(entry.mesh);dirtyGlobe(entry.g);entry.mesh.geometry.dispose();entry.mesh.material.dispose();return false;}return true;});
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
    mesh.name='rm-weather-clouds';mesh.renderOrder=8;mesh.raycast=function(){};g._group.add(mesh);dirtyGlobe(g);meshes.push({g:g,group:g._group,mesh:mesh});
   });
  }
  if(active&&!model&&!busy&&(!liveImage||liveCredit!==attribution)&&Date.now()-lastAttempt>=20000)load();else preload();
 }
 window.rmEarthCloudStatus=function(){return {ready:!!image,loading:busy,status:status,rendered:!!(window.layer_earth_2d&&map.hasLayer(window.layer_earth_2d)&&window.layer_earth_2d._cloudMesh?.visible&&!activeGlobes().length)||meshes.some(e=>e.mesh.visible&&map.hasLayer(e.g))};};
 var syncFrame=0,refreshTimer=0,syncTimer=0;
 function schedule(){if(document.hidden||syncFrame)return;syncFrame=requestAnimationFrame(function(){syncFrame=0;sync();});}
 function stopTimers(){if(refreshTimer)clearInterval(refreshTimer);if(syncTimer)clearInterval(syncTimer);if(syncFrame)cancelAnimationFrame(syncFrame);refreshTimer=syncTimer=syncFrame=0;}
 function startTimers(){if(document.hidden)return;if(!refreshTimer)refreshTimer=setInterval(function(){if(earth()&&Date.now()-lastLoad>=1800000)preload();},1800000);if(!syncTimer)syncTimer=setInterval(schedule,1000);}
 map.on('baselayerchange layeradd layerremove rmroute',schedule);window.addEventListener('rm-earth-globe-options',schedule);window.addEventListener('popstate',schedule);window.addEventListener('rm-earth-weather-time',schedule);
 document.addEventListener('visibilitychange',function(){if(document.hidden){stopTimers();liveController?.abort();}else{lastAttempt=0;startTimers();schedule();if(enabled&&Date.now()-lastLoad>1800000)load();else preload();}});
 // Controls and lazily created globe groups can be rebuilt after routing.
 startTimers();schedule();
})();


/* Independent GPU surface-wind streamlines. NOAA/NCEP GFS via ERDDAP.
   Uses one static vertex buffer, one vector-field texture and one draw call.
   No map redraw, network requests or animation work while switched off. */
(function(){
 'use strict';
 var map=window.map;if(!map)return;
 var windId='54',enabled=false,raf=0,canvas=null,gl=null,program=null,buffer=null,texture=null,owner=null,loc=null,field=null,fieldTime=0,fieldSlot=0,loading=null,lastAttempt=0,status='Wind',attributed=false;
 var visibleWind=null;
 var particleMax=12000,particleCount=2000,particleBudget=10000,frameAvg=16.7,lastFrame=0,lastAdapt=0,epoch=0,animationTime=0,quality=1,texVersion=0,uploadedVersion=-1,uploadedField=null,retryAfter=0,gpuRetryAt=0,viewBounds=null,globeFootprint=null;
 var hosts=['https://upwell.pfeg.noaa.gov/erddap/griddap/ncep_global.csv0','https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ncep_global.csv0'];
 var attribution='Wind: <a href="https://www.nco.ncep.noaa.gov/pmb/products/gfs/" target="_blank" rel="noopener">NOAA GFS</a> / <a href="https://www.pacioos.hawaii.edu/" target="_blank" rel="noopener">PacIOOS</a> · 10 m';
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname.replace(/^\/cz(?=\/|$)/,''))||location.pathname==='/'||location.pathname==='/cz/';}
 function urlWindState(){return earth()&&(new URLSearchParams(location.search).get('v')||'').split('-').includes(windId);}
 function writeWindState(on){var q=new URLSearchParams(location.search),ids=(q.get('v')||'').split('-').filter(function(id){return id&&id!==windId;});if(on)ids.push(windId);if(ids.length)q.set('v',ids.join('-'));else q.delete('v');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);}
 function layer(){if(!earth())return null;var globe=window.rmEarthGlobeOptions?.isGlobe();if(globe)return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(function(g){return g&&g._container&&g._camera&&g._group&&map.hasLayer(g);})||null;var f=window.layer_earth_2d;return f&&f._container&&f._flatCenter&&typeof f._ppu==='function'&&map.hasLayer(f)?f:null;}
 function announce(){window.dispatchEvent(new CustomEvent('rm-earth-wind',{detail:{enabled:enabled,status:status}}));}
 function setStatus(s){if(status!==s){status=s;announce();}}
 function attribute(on){if(on===attributed)return;attributed=on;if(map.attributionControl){if(on)map.attributionControl.addAttribution(attribution);else map.attributionControl.removeAttribution(attribution);}}
 function decode(csv){
  var rows=csv.trim().split(/\r?\n/),w=361,h=181,bytes=new Uint8Array(w*h*4),seen=new Uint8Array(360*h),count=0,stamp=0;
  function encode(v){return Math.max(0,Math.min(65535,Math.round((v+64)*65535/128)));}
  for(var i=0;i<rows.length;i++){
   var a=rows[i].split(',');if(a.length!==5)continue;
   var lat=Number(a[1]),lon=Number(a[2]),u=Number(a[3]),v=Number(a[4]),time=Date.parse(a[0]);
   if(!a[3]||!a[4]||!Number.isFinite(time)||!Number.isFinite(u)||!Number.isFinite(v)||Math.abs(u)>100||Math.abs(v)>100||!Number.isFinite(lat)||!Number.isFinite(lon)||lat>90||lat< -90||lon<0||lon>=360)continue;
   var x=Math.round(lon),y=Math.round(90-lat);if(x>=360||Math.abs(lon-x)>.001||Math.abs(lat-(90-y))>.001)continue;
   var k=y*360+x,j=(y*w+x)*4,uu=encode(u),vv=encode(v);if(!seen[k]){seen[k]=1;count++;}
   bytes[j]=uu>>8;bytes[j+1]=uu&255;bytes[j+2]=vv>>8;bytes[j+3]=vv&255;stamp=time;
  }
  if(count!==360*h||!stamp||Math.abs(Date.now()-stamp)>15*3600000)throw Error('Incomplete or outdated wind grid: '+count);
  for(var y=0;y<h;y++)bytes.set(bytes.subarray(y*w*4,y*w*4+4),(y*w+360)*4);
  return {bytes:bytes,time:stamp};
 }
 async function load(){
  if(!enabled||document.hidden||!earth()||loading||window.rmEarthWeather?.getFrame()||Date.now()<retryAfter||!window.rmEarthWeather?.loadLiveField)return;
  var slot=Math.floor(Date.now()/10800000)*10800000;
  if(field&&fieldSlot===slot)return;
  if(Date.now()-lastAttempt<(field?60000:20000))return;lastAttempt=Date.now();
  var controller=new AbortController();loading=controller;setStatus(field?'Wind · refreshing':'Wind · loading GFS data');
  try{
   var result=await window.rmEarthWeather.loadLiveField('wind',slot,controller.signal);
   result={bytes:result.grid,time:result.time};
   if(controller.signal.aborted||!enabled)return;
   field=result.bytes;fieldTime=result.time;fieldSlot=slot;texVersion++;retryAfter=0;
   setStatus('Wind · GFS '+new Date(fieldTime).toISOString().slice(0,16).replace('T',' ')+' UTC');attribute(true);
  }catch(e){if(!controller.signal.aborted){retryAfter=Date.now()+20000;setStatus(field?'Wind · using previous GFS grid':'Wind · retrying data');}}
  finally{if(loading===controller)loading=null;}
 }
 var vertex=`
 precision highp float;
 attribute vec4 seed;
 uniform sampler2D wind;
 uniform vec4 bounds;
 uniform float time, scale, globe, ppu, trailScale, motionScale;
 uniform vec2 size, center;
 uniform mat4 mvp;
 uniform vec3 cam;
 varying float alpha;
 const float R=.017453292519943295;
 vec2 flow(vec2 p){
   vec2 uv=vec2((mod(p.x,360.)+.5)/361.,(clamp(90.-p.y,0.,180.)+.5)/181.);
   vec4 c=texture2D(wind,uv)*255.;
   return vec2(c.r*256.+c.g,c.b*256.+c.a)*(128./65535.)-64.;
 }
 // Geographic unit tangent normalized in projected screen units.
 // Separate display length from advective speed: weak winds remain legible.
 vec2 directionAt(vec2 p){
   vec2 v=flow(p);
   float speed=length(v);
   float coslat=max(.025,cos(p.y*R));
   vec2 direction=v/max(speed,.001);
   return vec2(direction.x/coslat,direction.y)*scale*mix(coslat,1.,globe);
 }
 vec2 velocity(vec2 p){
   float speed=length(flow(p));
   return directionAt(p)*min(26.,5.+speed*.9)*smoothstep(0.,.3,speed)*motionScale;
 }
 vec2 stepFlow(vec2 p,float dt){
   vec2 mid=p+velocity(p)*dt*.5;
   mid.y=clamp(mid.y,-89.4,89.4);
   p+=velocity(mid)*dt;
   p.y=clamp(p.y,-89.4,89.4);
   return p;
 }
 vec2 trailStep(vec2 p,float pixels){
   vec2 mid=p+directionAt(p)*pixels*.5;
   mid.y=clamp(mid.y,-89.4,89.4);
   p+=directionAt(mid)*pixels;
   p.y=clamp(p.y,-89.4,89.4);
   return p;
 }
 float mercator(float lat){return log(tan(.78539816339+clamp(lat,-85.05112878,85.05112878)*R*.5))/R;}
 void main(){
   vec2 p=bounds.xy+seed.xy*bounds.zw;
   // Even visual spacing on Mercator instead of squeezing seeds at low latitudes.
   if(globe<.5){
     float my=mix(mercator(bounds.y),mercator(bounds.y+bounds.w),seed.y);
     p.y=(2.*atan(exp(my*R))-1.57079632679)/R;
   }
   float life=2.1+seed.z*1.1;
   float phase=fract(time/life+seed.z*7.317);
   float age=phase*life;
   p=stepFlow(p,age*.5);
   p=stepFlow(p,age*.5);
   float speed=length(flow(p));
   // White tapered streaks: longer in stronger wind, bounded in screen pixels.
   float trailPixels=(10.+18.*smoothstep(.2,18.,speed)+4.*seed.z)*trailScale;
   float back=-(1.-seed.w)*trailPixels*.5;
   p=trailStep(p,back);
   p=trailStep(p,back);
   alpha=smoothstep(.01,.12,phase)*(1.-smoothstep(.80,1.,phase))*smoothstep(.08,.55,speed)*(.035+.78*pow(seed.w,.85));
   if(globe>.5){
     float a=p.x*R,b=p.y*R,c=cos(b);
     vec3 q=vec3(cos(a)*c,sin(b),-sin(a)*c);
     float front=dot(cam,q)-1.;
     alpha*=smoothstep(0.,.012,front);
     gl_Position=mvp*vec4(q,1.);
     if(front<0.)alpha=0.;
   }else{
     float lon=p.x;
     float lat=clamp(p.y,-85.05112878,85.05112878)*R;
     float merc=log(tan(.78539816339+lat*.5))/R;
     gl_Position=vec4((lon-center.x)*ppu*2./size.x,(merc+center.y)*ppu*2./size.y,0.,1.);
     // Longitude is deliberately unwrapped: wind texture sampling is periodic.
     if(abs(p.y)>85.05112878)alpha=0.;
   }
 }`;
 var fragment=`precision mediump float;uniform vec3 ink;varying float alpha;void main(){if(alpha<.005)discard;gl_FragColor=vec4(ink,alpha);}`;
 function shader(type,source){var s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){var e=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(e);}return s;}
 function destroy(){
  if(canvas)canvas.remove();
  if(gl){if(buffer)gl.deleteBuffer(buffer);if(texture)gl.deleteTexture(texture);if(program)gl.deleteProgram(program);var ext=gl.getExtension('WEBGL_lose_context');if(ext)ext.loseContext();}
  canvas=null;gl=null;program=null;buffer=null;texture=null;owner=null;loc=null;viewBounds=null;globeFootprint=null;uploadedVersion=-1;uploadedField=null;
 }
 function init(g){
  destroy();owner=g;canvas=document.createElement('canvas');canvas.className='rm-earth-wind';canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
  g._container.appendChild(canvas);
  gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:true,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl||gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)<1)throw Error('GPU wind requires vertex texture sampling');
  var vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  loc={seed:gl.getAttribLocation(program,'seed')};['wind','bounds','time','scale','globe','ppu','size','center','mvp','cam','ink','trailScale','motionScale'].forEach(function(n){loc[n]=gl.getUniformLocation(program,n);});
  particleBudget=window.rmEarthGlobeOptions?.isGlobe()?particleMax:10000;
  var data=new Float32Array(particleBudget*4*4),k=0,randomSeed=1234567;
  function rnd(){randomSeed=(Math.imul(randomSeed,1664525)+1013904223)|0;return (randomSeed>>>0)/4294967296;}
  for(var i=0;i<particleBudget;i++){var x=(.5+(i+1)*.7548776662466927)%1,y=(.5+(i+1)*.5698402909980532)%1,r=rnd();for(var j=0;j<2;j++)for(var t=0;t<2;t++){data[k++]=x;data[k++]=y;data[k++]=r;data[k++]=(j+t)/2;}}
  buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  // Source-over into a premultiplied drawing buffer; the browser must not multiply alpha again.
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);epoch=performance.now();lastFrame=0;frameAvg=16.7;lastAdapt=epoch;animationTime=0;quality=1;
  particleCount=Math.min(particleBudget,Math.max(500,Math.round(g._container.clientWidth*g._container.clientHeight/280)));
 }
 function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
 function updateBounds(cx,cy,dx,dy,isGlobe){
  // Stable geographic seeds across small pan/zoom changes.
  if(viewBounds&&viewBounds.globe===isGlobe&&Math.abs(cx-viewBounds.cx)<dx*.14&&Math.abs(cy-viewBounds.cy)<dy*.14&&dx/viewBounds.dx>.75&&dx/viewBounds.dx<1.33&&dy/viewBounds.dy>.75&&dy/viewBounds.dy<1.33)return viewBounds.rect;
  var pad=1.22;
  var x0=cx-dx*pad,x1=cx+dx*pad,y0=clamp(cy-dy*pad,-89.5,89.5),y1=clamp(cy+dy*pad,-89.5,89.5);
  if(!isGlobe){y0=clamp(y0,-85,85);y1=clamp(y1,-85,85);}
  else if(x1-x0>360){x0=-180;x1=180;}
  viewBounds={globe:isGlobe,cx:cx,cy:cy,dx:dx,dy:dy,rect:[x0,y0,Math.max(.001,x1-x0),Math.max(.001,y1-y0)]};return viewBounds.rect;
 }
 // Match the flat map's display detail to equivalent Mercator pixels per degree.
 function windDisplayScale(p,w){
  var detail=clamp((Math.log2(Math.max(.01,360*p/w))+.25)/3,0,1);
  var zoomDetail=clamp(Math.log2(Math.max(.01,p)/1.5)/3,0,1);
  return {detail:detail,zoomDetail:zoomDetail,trail:.28+(.57+.30*detail)*zoomDetail,motion:.35+.65*zoomDetail};
 }
 // Screen rays, not the entire visible hemisphere, define the seed footprint.
 // At a close zoom the horizon may be thousands of km outside the viewport.
 function globeWindBounds(T,matrix,cam,cx,cy,p,w,h){
  var d=cam.length(),projection=matrix.elements;
  if(globeFootprint&&Math.abs(cx-globeFootprint.cx)<globeFootprint.dx*.06&&Math.abs(cy-globeFootprint.cy)<globeFootprint.dy*.06&&Math.abs(p/globeFootprint.p-1)<.05&&w===globeFootprint.w&&h===globeFootprint.h&&Math.abs(projection[12]-globeFootprint.tx)<.04&&Math.abs(projection[13]-globeFootprint.ty)<.04)return globeFootprint.rect;
  var inv=matrix.clone().invert(),n=cam.clone().multiplyScalar(1/d),ray=new T.Vector3(),v=new T.Vector3();
  var horizon=Math.acos(clamp(1/d,0,1)),x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,maxReach=0;
  for(var iy=0;iy<=4;iy++)for(var ix=0;ix<=4;ix++){
   ray.set(ix*.5-1,iy*.5-1,0).applyMatrix4(inv).sub(cam).normalize();
   var cosTheta=clamp(-ray.dot(n),0,1),theta=Math.acos(cosTheta),sinTheta=Math.sin(theta);
   var reach=d*sinTheta>=1?horizon:Math.max(0,Math.asin(clamp(d*sinTheta,0,1))-theta);
   maxReach=Math.max(maxReach,reach);
   v.copy(ray).addScaledVector(n,cosTheta);
   if(v.lengthSq()>1e-14)v.normalize().multiplyScalar(Math.sin(reach)).addScaledVector(n,Math.cos(reach));else v.copy(n);
   var lat=Math.asin(clamp(v.y,-1,1))*180/Math.PI,lon=Math.atan2(-v.z,v.x)*180/Math.PI;
   lon=cx+((lon-cx+540)%360)-180;
   x0=Math.min(x0,lon);x1=Math.max(x1,lon);y0=Math.min(y0,lat);y1=Math.max(y1,lat);
  }
  if(Math.abs(cy)+maxReach*180/Math.PI>=89){x0=cx-180;x1=cx+180;}
  var dx=Math.max(.001,(x1-x0)/2),dy=Math.max(.001,(y1-y0)/2),rect=updateBounds((x0+x1)/2,(y0+y1)/2,dx,dy,true);
  globeFootprint={cx:cx,cy:cy,dx:dx,dy:dy,p:p,w:w,h:h,tx:projection[12],ty:projection[13],rect:rect};return rect;
 }
 var identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 function render(g,now,displayField){
  if(g!==owner||!canvas||!canvas.isConnected)init(g);
  if(gl.isContextLost())throw Error('Wind GPU context lost');
  var w=g._container.clientWidth,h=g._container.clientHeight;if(!w||!h)return;
  var ratio=Math.min(window.devicePixelRatio||1,1.25),pw=Math.round(w*ratio),ph=Math.round(h*ratio);
  if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
  gl.viewport(0,0,pw,ph);gl.clear(gl.COLOR_BUFFER_BIT);gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  if(uploadedField!==displayField){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,361,181,0,gl.RGBA,gl.UNSIGNED_BYTE,displayField);uploadedField=displayField;}
  gl.uniform1i(loc.wind,0);gl.uniform2f(loc.size,w,h);if(lastFrame)animationTime+=Math.min(50,Math.max(0,now-lastFrame))/2000;gl.uniform1f(loc.time,animationTime);
  var globe=!!window.rmEarthGlobeOptions?.isGlobe(),p,rect,displayP;
  if(globe){
   var T=window.THREE,cam=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3())),d=cam.length();
   var cy=Math.asin(clamp(cam.y/d,-1,1))*180/Math.PI,cx=Math.atan2(-cam.z,cam.x)*180/Math.PI;
   p=Math.max(.05,h*Math.abs(g._camera.projectionMatrix.elements[5])*Math.PI/(360*Math.max(.00001,d-1)));
   displayP=p*Math.max(.087,Math.cos(cy*Math.PI/180));
   var matrix=new T.Matrix4().multiplyMatrices(g._camera.projectionMatrix,g._camera.matrixWorldInverse).multiply(g._group.matrixWorld);
   rect=globeWindBounds(T,matrix,cam,cx,cy,p,w,h);
   gl.uniformMatrix4fv(loc.mvp,false,matrix.elements);gl.uniform3f(loc.cam,cam.x,cam.y,cam.z);gl.uniform2f(loc.center,0,0);
  }else{
   var plane=g._earthProjection?.css()||'';if(canvas.style.transform!==plane)canvas.style.transform=plane;
   p=g._ppu();if(!p)return;var c=g._flatCenter,lat=function(y){return Math.atan(Math.sinh(y*Math.PI/180))*180/Math.PI;};
   var north=lat(-c.z+h/(2*p)),south=lat(-c.z-h/(2*p));
   rect=updateBounds(c.x,(north+south)/2,w/(2*p),Math.max(.001,(north-south)/2),false);displayP=p;
   gl.uniform2f(loc.center,c.x,c.z);gl.uniformMatrix4fv(loc.mvp,false,identity);gl.uniform3f(loc.cam,0,0,0);
  }
  gl.uniform4fv(loc.bounds,rect);gl.uniform1f(loc.globe,globe?1:0);gl.uniform1f(loc.ppu,p);
  // At world zoom a long streak spans several degrees and can curl back on itself.
  // Use absolute projection scale in 2D so small screens get the same protection.
  var visual=windDisplayScale(displayP,w),detail=visual.detail,zoomDetail=visual.zoomDetail;
  gl.uniform1f(loc.scale,1/Math.max(.05,p));
  gl.uniform1f(loc.trailScale,visual.trail);
  gl.uniform1f(loc.motionScale,visual.motion);
  // Keep wind pure white on every background, including temperature shading.
  gl.uniform3f(loc.ink,1,1,1);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.seed);gl.vertexAttribPointer(loc.seed,4,gl.FLOAT,false,0,0);
  // Dynamic density: protect the host map's frame rate, recover slowly.
  if(lastFrame){var dt=now-lastFrame;if(dt<200)frameAvg=frameAvg*.94+dt*.06;}
  lastFrame=now;if(now-lastAdapt>700){if(frameAvg>23)quality=Math.max(.22,quality*.72);else if(frameAvg<18)quality=Math.min(1,quality+.035);lastAdapt=now;}
  // Budget is driven by screen area and zoom, never by an unbounded recovery loop.
  var target=clamp(Math.round(w*h/(340-145*detail)*(globe?1.15:1)*(.78+.22*zoomDetail)*quality),400,particleBudget);
  particleCount=Math.min(particleBudget,Math.round(particleCount+(target-particleCount)*.20));
  gl.drawArrays(gl.LINES,0,particleCount*4);
 }
 function tick(now){
  raf=0;if(!enabled||document.hidden||!earth())return;
  var g=layer(),model=window.rmEarthWeather?.getFrame(),displayField=model?(model.wind||visibleWind||field):(field||visibleWind);if(!g||!displayField){if(canvas)destroy();}else if(now>=0&&Date.now()>=gpuRetryAt){
   if(!model&&field&&Date.now()-fieldTime>15*3600000)fieldSlot=0;
   try{render(g,now,displayField);visibleWind=displayField;gpuRetryAt=0;}catch(e){destroy();gpuRetryAt=Date.now()+15000;setStatus('Wind · renderer unavailable, retrying');}
  }
  if(!model)load();
  schedule();
 }
 function schedule(){if(enabled&&!document.hidden&&earth()&&!raf)raf=requestAnimationFrame(tick);}
 function stopFrame(){if(raf)cancelAnimationFrame(raf);raf=0;if(canvas)destroy();lastFrame=0;}
 function sync(){var next=urlWindState();if(enabled!==next){enabled=next;if(!enabled)setStatus('Wind');else {lastAttempt=0;retryAfter=0;setStatus(field?'Wind · GFS '+new Date(fieldTime).toISOString().slice(0,16).replace('T',' ')+' UTC':'Wind · loading GFS data');}announce();}if(!enabled||!earth()||document.hidden){if(document.hidden){lastAttempt=0;retryAfter=0;}stopFrame();attribute(false);if(loading){loading.abort();loading=null;}return;}if(window.rmEarthWeather?.getFrame()?.wind&&loading){loading.abort();loading=null;}if(field||visibleWind||window.rmEarthWeather?.getFrame()?.wind)attribute(true);if(!window.rmEarthWeather?.getFrame())load();schedule();}
 function toggle(){if(!earth())return false;writeWindState(!urlWindState());sync();return enabled;}
 window.rmEarthWind={available:function(){return earth();},active:function(){return enabled&&earth();},toggle:toggle,status:function(){var model=window.rmEarthWeather?.getFrame();return model?(model.wind?'Wind · NOAA GFS '+new Date(model.time).toISOString().slice(0,16).replace('T',' ')+' UTC':'Wind · model data loading / unavailable'):status;},particleCount:function(){return particleCount;},readiness:function(){var model=window.rmEarthWeather?.getFrame();return {ready:!!(model?.wind||visibleWind||field)&&!gpuRetryAt,loading:!!loading||(!model&&enabled&&!field&&Date.now()<retryAfter),status:status,rendered:!!canvas?.isConnected};}};
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('rm-earth-globe-options',sync);window.addEventListener('popstate',sync);window.addEventListener('rm-earth-weather-time',sync);document.addEventListener('visibilitychange',sync);sync();
})();


/* Shared weather timeline. GFS model snapshots via public THREDDS NCSS.
   NetCDF classic only; reject wrong timestamps and incomplete grids.
   No historical satellite/radar claims: model mode is visibly labelled. */
(function(){
 'use strict';
 var map=window.map;if(!map)return;
 var step=10800000,anchor=0,index=8,anchorControl='',display=null,opened=false,playing=false,pending=false,serial=0,controller=null,timer=0,cache=new Map(),panel=null,status='',nextTask=null,requestedMask='',layerRetryAt=0;
 var roots=[{url:'https://tds.scigw.unidata.ucar.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best',cloud:'Total_cloud_cover_entire_atmosphere_Mixed_intervals_Average'},{url:'https://thredds.aos.wisc.edu/thredds/ncss/grid/grib/NCEP/GFS/Global_0p25deg/Best',cloud:'Total_cloud_cover_entire_atmosphere'}];
 var erddap=['https://upwell.pfeg.noaa.gov/erddap/griddap/ncep_global.csv0','https://pae-paha.pacioos.hawaii.edu/erddap/griddap/ncep_global.csv0'];
 var names=['u-component_of_wind_height_above_ground','v-component_of_wind_height_above_ground','Total_cloud_cover_entire_atmosphere','Precipitation_rate_surface','Temperature_height_above_ground'];
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname.replace(/^\/cz(?=\/|$)/,''))||location.pathname==='/'||location.pathname==='/cz/';}
 function weatherKinds(){var v=(new URLSearchParams(location.search).get('v')||'').split('-');return [['54','wind'],['52','rain'],['38','cloud'],['57','temp']].filter(x=>v.includes(x[0])).map(x=>x[1]);}
 function weatherOn(){return earth()&&weatherKinds().length>0;}
 function syncWeatherLayers(){if(!opened||document.hidden)return;if(!weatherOn()){close();return;}var mask=weatherKinds().join(',');if(mask!==requestedMask){select(display?Math.round((display.time-anchor)/step)+8:index);return;}if(!pending&&!playing&&display?.missing?.length&&Date.now()-layerRetryAt>=20000){select(index);}}
 function notify(){window.dispatchEvent(new CustomEvent('rm-earth-weather-time'));updateUI();}
 function stopPlay(){playing=false;clearTimeout(timer);timer=0;updateUI();}
 function close(){opened=false;stopPlay();serial++;if(controller)controller.abort();controller=null;pending=false;display=null;cache.clear();requestedMask='';layerRetryAt=0;status='';notify();}
 function nc(buf){
  var d=new DataView(buf),at=0;
  if(d.getUint8(0)!==67||d.getUint8(1)!==68||d.getUint8(2)!==70||![1,2].includes(d.getUint8(3)))throw Error('Not NetCDF classic');
  var ver=d.getUint8(3);at=4;function uint(){var x=d.getUint32(at);at+=4;return x;}
  var records=uint(),sizes=[0,1,1,2,4,4,8];
  function str(){var n=uint(),s=new TextDecoder().decode(new Uint8Array(buf,at,n));at+=(n+3)&~3;return s;}
  function list(tag,fn){var t=uint(),n=uint();if(t===0&&n===0)return [];if(t!==tag||n>10000)throw Error('Invalid NetCDF list');return Array.from({length:n},fn);}
  function attrs(){return Object.fromEntries(list(12,function(){var name=str(),type=uint(),n=uint(),bytes=sizes[type]*n;if(!sizes[type])throw Error('NetCDF attribute type');var value=type===2?new TextDecoder().decode(new Uint8Array(buf,at,n)):null;at+=(bytes+3)&~3;return [name,value];}));}
  var dims=list(10,function(){return {name:str(),size:uint()};});attrs();
  var vars=list(11,function(){var name=str(),n=uint(),ids=Array.from({length:n},uint),a=attrs(),type=uint(),vsize=uint(),begin=ver===2?uint()*4294967296+uint():uint();return {name,ids,a,type,vsize,begin};});
  function read(v){if(!v)throw Error('Missing NetCDF variable');var shape=v.ids.map(i=>dims[i].size||records),n=shape.reduce((a,b)=>a*b,1),bytes=sizes[v.type],out=new Float64Array(n);if(!bytes||!n||n>3000000)throw Error('Invalid grid size');
   var rec=v.ids.length&&dims[v.ids[0]].size===0,recSize=vars.filter(x=>x.ids.length&&dims[x.ids[0]].size===0).reduce((a,x)=>a+x.vsize,0),chunk=rec?n/records:n;
   for(var i=0;i<n;i++){var p=v.begin+(rec?Math.floor(i/chunk)*recSize+(i%chunk)*bytes:i*bytes);out[i]=v.type===6?d.getFloat64(p):v.type===5?d.getFloat32(p):v.type===4?d.getInt32(p):v.type===3?d.getInt16(p):d.getInt8(p);}return {data:out,shape:shape,attrs:v.a};}
  function find(name){return vars.find(v=>v.name===name)||vars.find(v=>v.name.replace(/-/g,'_')===name.replace(/-/g,'_'));}
  return {find:find,read:read,dims:dims};
 }
 function extract(buf,wanted,time){
  var file=nc(buf),out={};
  wanted.forEach(function(name){
   var v=file.find(name);if(!v)throw Error('Missing '+name);
   var a=file.read(v),shape=a.shape,ny=shape[shape.length-2],nx=shape[shape.length-1];
   if(nx!==360||ny!==181||a.data.length!==nx*ny)throw Error('Unexpected GFS grid '+shape.join('x'));
   var lat=file.read(file.find(file.dims[v.ids[v.ids.length-2]].name)).data,lon=file.read(file.find(file.dims[v.ids[v.ids.length-1]].name)).data;
   var tv=file.find(file.dims[v.ids[0]].name),t=file.read(tv),units=t.attrs.units||'',m=units.match(/^(seconds|minutes|hours|days) since (.+)$/i);if(!m||t.data.length!==1)throw Error('Missing GFS valid time');
   var originText=m[2].trim().replace(' ','T').replace(/ UTC$/,'Z');if(!/(Z|[+-]\d\d:?\d\d)$/i.test(originText))originText+='Z';var origin=Date.parse(originText);if(!Number.isFinite(origin))origin=Date.parse(m[2]);var factor={seconds:1000,minutes:60000,hours:3600000,days:86400000}[m[1].toLowerCase()];
   var valid=origin+t.data[0]*factor;if(t.attrs.bounds){var ends=file.read(file.find(t.attrs.bounds)).data;if(ends.length===2)valid=origin+Math.max(ends[0],ends[1])*factor;}if(!Number.isFinite(valid)||Math.abs(valid-time)>60000)throw Error('Requested GFS time not available');
   if(name===names[0]||name===names[1]||name===names[4]){var z=file.read(file.find(file.dims[v.ids[1]].name)).data,expected=name===names[4]?2:10;if(z.length!==1||Math.abs(z[0]-expected)>.01)throw Error('Model height mismatch');}
   var grid=new Float32Array(360*181),seen=new Uint8Array(360*181);
   for(var y=0;y<ny;y++)for(var x=0;x<nx;x++){var iy=Math.round(90-lat[y]),ix=((Math.round(lon[x])%360)+360)%360,k=iy*360+ix,value=a.data[y*nx+x];if(iy<0||iy>180||!Number.isFinite(value)||Math.abs(value)>1e6||seen[k])throw Error('Missing or invalid GFS cell');seen[k]=1;grid[k]=value;}
   out[name]=grid;
  });return out;
 }
 async function request(root,variables,time,wind,signal){
  var q=new URLSearchParams({horizStride:'4',time:new Date(time).toISOString(),accept:'netCDF'});
  q.set('var',variables.join(','));if(wind)q.set('vertCoord',wind===2?'2':'10');
  var r=await fetch(root+'?'+q.toString(),{signal:signal,mode:'cors'});if(!r.ok)throw Error('GFS HTTP '+r.status);return extract(await r.arrayBuffer(),variables,time);
 }
 function sample(a,lon,lat){
  var x=((lon%360)+360)%360,y=Math.max(0,Math.min(180,90-lat)),ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,j=(ix+1)%360,k=Math.min(180,iy+1);
  return (a[iy*360+ix]*(1-fx)+a[iy*360+j]*fx)*(1-fy)+(a[k*360+ix]*(1-fx)+a[k*360+j]*fx)*fy;
 }
 function makeFrame(a,time){
  var u=a[names[0]],v=a[names[1]],cloud=a[names[2]],rain=a[names[3]],wind=u&&v?new Uint8Array(361*181*4):null;
  function enc(x){return Math.max(0,Math.min(65535,Math.round((x+64)*65535/128)));}
  if(wind)for(var y=0;y<181;y++)for(var x=0;x<361;x++){var j=(y*361+x)*4,k=y*360+x%360,uu=enc(u[k]),vv=enc(v[k]);wind[j]=uu>>8;wind[j+1]=uu&255;wind[j+2]=vv>>8;wind[j+3]=vv&255;}
  function image(kind){
   var c=document.createElement('canvas'),w=720,h=kind==='cloud'?360:720;c.width=w;c.height=h;var ctx=c.getContext('2d'),img=ctx.createImageData(w,h),p=img.data;
   for(var y=0;y<h;y++){var lat=kind==='cloud'?90-(y+.5)*180/h:Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/h)))*180/Math.PI;
    for(var x=0;x<w;x++){var lon=(x+.5)*360/w-180,i=(y*w+x)*4;if(kind==='cloud'){var f=Math.max(0,Math.min(1,sample(cloud,lon,lat)/100));p[i]=p[i+1]=p[i+2]=255;p[i+3]=Math.round(215*Math.pow(f,1.3));}
     else{var mm=Math.max(0,sample(rain,lon,lat)*3600),strength=Math.max(0,Math.min(1,Math.log1p(mm)/Math.log(16)));p[i]=Math.round(125*(1-strength));p[i+1]=Math.round(200-100*strength);p[i+2]=Math.round(235-60*strength);p[i+3]=mm<.05?0:Math.round(230*Math.min(1,Math.sqrt(mm/1.2)));}
    }
   }ctx.putImageData(img,0,0);return c;
  }
  return {time:time,wind:wind,cloud:cloud?image('cloud'):null,rain:rain?image('rain'):null,temp:a[names[4]]?Float32Array.from(a[names[4]],v=>v-273.15):null};
 }
 async function limited(signal,fn){
  if(signal.aborted)throw Error('Aborted');
  var c=new AbortController(),abort=()=>c.abort();signal.addEventListener('abort',abort,{once:true});var limit=setTimeout(abort,12000);
  try{return await fn(c.signal);}finally{clearTimeout(limit);signal.removeEventListener('abort',abort);}
 }
 function decodeWeatherCSV(csv,time,variables){
  var grids=variables.map(()=>new Float32Array(65160)),seen=new Uint8Array(65160),count=0;
  for(var row of csv.trim().split(/\r?\n/)){
   var a=row.split(','),stamp=Date.parse(a[0]);if(a.length!==variables.length+3||!Number.isFinite(stamp)||Math.abs(stamp-time)>1000)continue;
   var lat=Number(a[1]),lon=Number(a[2]),y=Math.round(90-lat),x=((Math.round(lon)%360)+360)%360,k=y*360+x,values=a.slice(3).map(Number);
   if(!a[1]||!a[2]||!Number.isFinite(lat)||!Number.isFinite(lon)||y<0||y>180||seen[k]||a.slice(3).some(v=>!v.trim())||!values.every(Number.isFinite)||values.some((v,i)=>variables[i]==='tmp2m'?v<150||v>350:variables[i]==='pratesfc'?v<0||v>1:Math.abs(v)>100))continue;
   seen[k]=1;count++;values.forEach((v,j)=>grids[j][k]=v);
  }
  if(count!==65160)throw Error('Incomplete ERDDAP grid '+count);
  return grids;
 }
 async function erddapFrame(time,variables,signal){
  var stamp=new Date(time).toISOString().replace('.000Z','Z'),suffix='[('+stamp+')][0:2:360][0:2:718]',last;
  for(var root of erddap){
   try{return await limited(signal,async function(s){
    var r=await fetch(root+'?'+encodeURIComponent(variables.map(v=>v+suffix).join(',')),{mode:'cors',signal:s});
    if(!r.ok)throw Error('ERDDAP HTTP '+r.status);return decodeWeatherCSV(await r.text(),time,variables);
   });}catch(e){last=e;}
  }throw last;
 }
 async function cachedCloud(time,signal){
  var date=new Date(time),key=date.toISOString().slice(0,13).replace(/[-T]/g,''),url='https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-weather-cloud-cache/'+key+'.bin';
  var r=await fetch(url,{mode:'cors',signal:signal,cache:'no-cache'});if(!r.ok)throw Error('Cloud cache HTTP '+r.status);
  var data=new Uint8Array(await r.arrayBuffer());if(data.length!==65160||data.some(v=>v>100))throw Error('Invalid NOAA cloud cache');
  return {[names[2]]:Float32Array.from(data)};
 }
 var temperatureCache=new Map();
 // Race independent mirrors, accepting only a validated grid for the requested time.
 async function firstTemperature(tasks,signal){
  if(signal.aborted)throw Error('Aborted');
  var c=new AbortController(),abort=()=>c.abort();signal.addEventListener('abort',abort,{once:true});
  try{var value=await Promise.any(tasks.map(task=>Promise.resolve().then(()=>task(c.signal))));if(signal.aborted)throw Error('Aborted');return value;}
  finally{c.abort();signal.removeEventListener('abort',abort);}
 }
 async function temperatureField(time,signal){
  if(signal.aborted)throw Error('Aborted');
  if(temperatureCache.has(time))return temperatureCache.get(time);
  var stamp=new Date(time).toISOString().replace('.000Z','Z'),suffix='[('+stamp+')][0:2:360][0:2:718]';
  var tasks=erddap.map(root=>s=>limited(s,async function(inner){
   var r=await fetch(root+'?'+encodeURIComponent('tmp2m'+suffix),{mode:'cors',signal:inner});
   if(!r.ok)throw Error('ERDDAP HTTP '+r.status);
   return {[names[4]]:decodeWeatherCSV(await r.text(),time,['tmp2m'])[0]};
  })).concat(roots.map(root=>s=>limited(s,async function(inner){
   var data=await request(root.url,[names[4]],time,2,inner);
   if(data[names[4]].some(v=>v<150||v>350))throw Error('Invalid temperature units or cells');
   return data;
  })));
  var data=await firstTemperature(tasks,signal);
  temperatureCache.set(time,data);while(temperatureCache.size>12)temperatureCache.delete(temperatureCache.keys().next().value);
  return data;
 }
 async function modelField(kind,time,signal){
  if(kind==='temp')return temperatureField(time,signal);
  var tasks=[];
  if(kind==='cloud')tasks.push(s=>limited(s,inner=>cachedCloud(time,inner)));
  else {
   var vars=kind==='wind'?['ugrd10m','vgrd10m']:['pratesfc'],stamp=new Date(time).toISOString().replace('.000Z','Z'),suffix='[('+stamp+')][0:2:360][0:2:718]';
   for(const root of erddap)tasks.push(s=>limited(s,async inner=>{
    var response=await fetch(root+'?'+encodeURIComponent(vars.map(v=>v+suffix).join(',')),{mode:'cors',signal:inner});
    if(!response.ok)throw Error('ERDDAP HTTP '+response.status);
    var a=decodeWeatherCSV(await response.text(),time,vars);
    return kind==='wind'?{[names[0]]:a[0],[names[1]]:a[1]}:{[names[3]]:a[0]};
   }));
  }
  for(const root of roots){
   var variants=kind==='wind'?[names.slice(0,2)]:kind==='rain'?[[names[3]],[names[3]+'_Mixed_intervals_Average']]:[[root.cloud],[root.cloud===names[2]?names[2]+'_Mixed_intervals_Average':names[2]]];
   for(const variables of variants)tasks.push(s=>limited(s,async inner=>{
    var data=await request(root.url,variables,time,kind==='wind',inner);
    if(kind==='wind'){
     if(variables.some(v=>data[v].some(n=>Math.abs(n)>100)))throw Error('Invalid wind grid');
     return data;
    }
    var a=data[variables[0]];
    if(a.some(n=>n<0||n>(kind==='cloud'?100:1)))throw Error('Invalid '+kind+' grid');
    return {[kind==='cloud'?names[2]:names[3]]:a};
   }));
  }
  return firstTemperature(tasks,signal);
 }
 async function liveField(kind,slot,signal){
  var candidates=[slot,slot-step,slot-2*step];
  function delayed(time,delay,s){return new Promise((resolve,reject)=>{
   if(s.aborted){reject(Error('Aborted'));return;}
   var timer=setTimeout(()=>{s.removeEventListener('abort',abort);modelField(kind,time,s).then(d=>{try{var value=makeFrame(d,time)[kind];if(!value)throw Error('Missing '+kind);resolve({time:time,grid:value});}catch(e){reject(e);}},reject);},delay);
   function abort(){clearTimeout(timer);reject(Error('Aborted'));}s.addEventListener('abort',abort,{once:true});
  });}
  return firstTemperature(candidates.map((time,i)=>s=>delayed(time,i*2500,s)),signal);
 }
 async function fetchFrame(time,signal){
  var kinds=weatherKinds(),frame={time:time,wind:null,rain:null,cloud:null,temp:null,missing:[]};
  if(!kinds.length)throw Error('No weather layers selected');
  // Cache each field separately, by exact valid time. Reuse successful fields when
  // a different layer is enabled or one independent provider fails.
  await Promise.all(kinds.map(async function(kind){
   var key=time+':'+kind;
   try{
    if(signal.aborted)throw Error('Aborted');
    var value=cache.get(key);
    if(!value){var data=await modelField(kind,time,signal);if(signal.aborted)throw Error('Aborted');value=makeFrame(data,time)[kind];if(!value)throw Error('Missing '+kind+' field');cache.set(key,value);while(cache.size>48)cache.delete(cache.keys().next().value);}
    frame[kind]=value;
    // Publish each completed field without waiting for the slowest provider.
    // Never mix different forecast timestamps or publish an aborted request.
    if(!signal.aborted&&opened&&display?.time===time&&requestedMask===kinds.join(',')){display={...display,[kind]:value,missing:display.missing.filter(k=>k!==kind)};notify();}
   }catch(e){frame.missing.push(kind);console.warn('Moremaps GFS '+kind+':',e.message);}
  }));
  return frame;
 }
 async function select(i){
  if(!opened||document.hidden)return;
  i=Math.max(0,Math.min(64,Math.round(i)));index=i;var time=anchor+(i-8)*step,id=++serial;
  clearTimeout(timer);timer=0;
  if(controller)controller.abort();controller=new AbortController();var activeController=controller,pendingTimeout=setTimeout(()=>activeController.abort(),75000);
  var kinds=weatherKinds();requestedMask=kinds.join(',');layerRetryAt=Date.now();
  var previous=display?.time===time?display:null;
  display={time:time,wind:null,rain:null,cloud:null,temp:null,missing:[]};
  kinds.forEach(kind=>{display[kind]=previous?.[kind]||cache.get(time+':'+kind)||null;if(!display[kind])display.missing.push(kind);});
  pending=true;status='Loading GFS…';notify();
  try{var frame=await fetchFrame(time,activeController.signal);if(id!==serial||!opened)return;display=frame;pending=false;layerRetryAt=Date.now();status=frame.missing.length?frame.missing.join(', ')+' unavailable':'';notify();if(playing&&index<64&&weatherKinds().some(kind=>frame[kind])){timer=setTimeout(()=>select(index+1),1100);}else if(playing)stopPlay();}
  catch(e){if(id!==serial||!opened)return;pending=false;status='Data unavailable';console.warn('Moremaps weather:',e.message);stopPlay();updateUI();}
  finally{clearTimeout(pendingTimeout);}
 }
 function open(){if(!weatherOn())return;window.rmEarthNightDayPlayback?.stop();if(!opened){anchor=Math.floor(Date.now()/step)*step;index=8;opened=true;ensureUI();select(index);}else{updateUI();}}
 function play(){if(!opened)return;if(playing){stopPlay();return;}playing=true;updateUI();if(!pending)select(index>=64?0:index);}
 function weatherCs(){return /^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);}
 function weatherTr(en,cs){return weatherCs()?cs:en;}
 function ensureUI(){
  if(panel&&panel.isConnected)return;var root=map.getContainer?.()||document.getElementById('map');if(!root)return;
  panel=document.createElement('div');panel.className='rm-weather-timeline';panel.style.cssText='position:absolute;width:156px;z-index:1002;box-sizing:border-box;padding:5px 7px;background:#f4f1e8;color:#202020;border:1px solid #99978c;border-radius:6px;box-shadow:0 2px 6px #0004;font:11px/1.3 Arial,sans-serif;pointer-events:auto;';
  panel.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between"><strong>Weather</strong><button type="button" data-close title="Live weather" aria-label="Close weather timeline">×</button></div><div data-date style="font-weight:bold;font-variant-numeric:tabular-nums;margin:3px 0"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:3px"><button type="button" data-prev title="Previous 3 hours">‹</button><button type="button" data-play title="Play forecast">▶</button><button type="button" data-next title="Next 3 hours">›</button><button type="button" data-now title="Current model time">Now</button></div><input data-slider type="range" min="0" max="64" step="1" value="8" aria-label="Weather forecast time" style="display:block;width:100%;margin:5px 0 0;accent-color:#527f50"><div style="display:flex;justify-content:space-between;font-size:10px"><span>−24h</span><span>+7d</span></div><div data-status style="font-size:10px;min-height:13px;margin-top:3px"></div>';
  root.appendChild(panel);panel.querySelectorAll('button').forEach(b=>{b.style.cssText='cursor:pointer;border:1px solid #bbb8ae;border-radius:3px;background:#f4f1e8;color:#202020;height:22px;min-width:24px;padding:0 4px;font:12px Arial,sans-serif;';});
  var $=s=>panel.querySelector(s);$('[data-close]').onclick=close;$('[data-play]').onclick=play;$('[data-prev]').onclick=()=>{stopPlay();select(index-1);};$('[data-next]').onclick=()=>{stopPlay();select(index+1);};$('[data-now]').onclick=()=>{stopPlay();select(8);};$('[data-slider]').oninput=e=>{stopPlay();index=+e.target.value;updateUI();};$('[data-slider]').onchange=e=>select(+e.target.value);
  ['click','dblclick','pointerdown','pointerup','mousedown','touchstart','wheel','keydown'].forEach(t=>panel.addEventListener(t,e=>e.stopPropagation()));
  var oldHeader=panel.firstElementChild;oldHeader.remove();window.rmMakePanelClosable(panel,weatherTr('Weather','Počasí'),close);
  var tempSettings=document.createElement('div');tempSettings.className='rm-temperature-settings';tempSettings.style.cssText='margin:3px 0 7px;padding:0 0 6px;border-bottom:1px solid #ccc9bd';
  tempSettings.innerHTML='<button type="button" data-temp-shade aria-pressed="false" style="display:flex;align-items:center;justify-content:center;gap:5px;width:100%;height:26px;padding:0 4px;box-sizing:border-box;border:1px solid #bbb8ae;border-radius:4px;background:#f4f1e8;color:#374139;font:11px Arial,sans-serif;cursor:pointer"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15l5-4 5 3 8-7M3 18l5-4 5 3 8-7"/></svg> Temperature colours</button><div data-temp-scale style="margin-top:5px"><div style="height:7px;border-radius:2px;background:linear-gradient(to right,#a65bc7,#504bc0,#438be3,#54cbd0,#73c86e,#e9de61,#efa142,#d64b38,#912245)"></div><div style="display:flex;justify-content:space-between;font-size:9px"><span>−40°</span><span>0°</span><span>40°C</span></div><label style="display:block;margin-top:4px;font-size:10px"><span data-temp-opacity-label>Opacity</span><input data-temp-opacity type="range" min="5" max="100" step="1" style="display:block;width:100%;margin:5px 0 0;accent-color:#527f50"></label></div>';
  if(weatherCs()){var button=tempSettings.querySelector('[data-temp-shade]');button.lastChild.textContent=' Barvy teplot';tempSettings.querySelector('[data-temp-opacity-label]').textContent='Krytí';panel.querySelector('[data-now]').textContent='Nyní';[['prev','Předchozí 3 hodiny'],['next','Další 3 hodiny'],['play','Přehrát předpověď'],['now','Aktuální čas modelu']].forEach(([k,label])=>panel.querySelector('[data-'+k+']').title=label);panel.querySelector('[data-slider]').setAttribute('aria-label','Čas předpovědi počasí');}
  var fieldStatus=document.createElement('div');fieldStatus.className='rm-weather-field-status';fieldStatus.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:3px 4px;margin-top:5px;font:10px/1.3 Arial,sans-serif;';panel.appendChild(fieldStatus);
  panel.insertBefore(tempSettings,panel.querySelector('[data-date]'));tempSettings.querySelector('[data-temp-shade]').onclick=e=>{e.stopPropagation();window.rmEarthTemperature.setShade(!window.rmEarthTemperature.shade());updateUI();};
  tempSettings.querySelector('[data-temp-opacity]').oninput=e=>{e.stopPropagation();window.rmEarthTemperature.setOpacity(e.target.value/100);};
 }
 function updateUI(){if(!panel)return;var dock=document.querySelector('.rm-lighting-icon-group'),weatherAnchor=Array.from(dock?.querySelectorAll('.rm-lighting-weather-arrow:not([hidden])')||[]).find(el=>el.getClientRects().length),rect=(weatherAnchor||dock)?.getBoundingClientRect(),root=panel.parentNode?.getBoundingClientRect();panel.hidden=!opened||!weatherOn()||document.body.classList.contains('rm-ui-hidden')||!rect||!root||!rect.width||dock.hidden;if(panel.hidden)return;var tempSettings=panel.querySelector('.rm-temperature-settings');if(tempSettings){tempSettings.hidden=!window.rmEarthTemperature?.active();var shaded=!!window.rmEarthTemperature?.shade(),shadeButton=tempSettings.querySelector('[data-temp-shade]');shadeButton.setAttribute('aria-pressed',String(shaded));shadeButton.style.background=shaded?'#a8e69a':'#f4f1e8';shadeButton.style.color=shaded?'#17612a':'#374139';tempSettings.querySelector('[data-temp-scale]').hidden=!shaded;if(shaded)tempSettings.querySelector('[data-temp-opacity]').value=String(Math.round(window.rmEarthTemperature.opacity()*100));}var x=rect.right-root.left+6;if(x+156>root.width-6)x=rect.left-root.left-162;panel.style.left=Math.max(6,x)+'px';panel.style.maxHeight=Math.max(60,root.height-16)+'px';panel.style.overflowY='auto';var bottom=rect.bottom-root.top;panel.style.top=Math.max(6,Math.min(bottom-panel.offsetHeight,root.height-panel.offsetHeight-8))+'px';var $=s=>panel.querySelector(s);$('[data-slider]').value=String(index);$('[data-play]').textContent=playing?'Ⅱ':'▶';var requested=anchor+(index-8)*step,stamp=new Date(display?display.time:requested).toISOString().slice(0,16).replace('T',' ');$('[data-date]').textContent=stamp+' UTC';$('[data-status]').textContent=status?(weatherCs()?status.replace('Loading GFS…','Načítání GFS…').replace('Data unavailable','Data nedostupná').replace(/\bwind\b/g,'vítr').replace(/\brain\b/g,'srážky').replace(/\bcloud\b/g,'oblačnost').replace(/\btemp\b/g,'teplota').replace(' unavailable',' – nedostupné'):status):weatherTr('Model data · 3-hour steps','Modelová data · krok 3 hodiny');var fields=$('.rm-weather-field-status'),kinds=weatherKinds();if(fields){var labels=weatherCs()?{wind:'Vítr',rain:'Srážky',cloud:'Mraky',temp:'Teplota'}:{wind:'Wind',rain:'Rain',cloud:'Clouds',temp:'Temp.'},signature=kinds.map(k=>k+':'+(display?.[k]?'ready':pending?'loading':'missing')).join('|');if(fields.dataset.state!==signature){fields.dataset.state=signature;fields.replaceChildren(...kinds.map(k=>{var el=document.createElement('span'),ready=!!display?.[k];el.textContent=labels[k]+' '+(ready?'✓':pending?'…':'!');el.title=ready?weatherTr('Model data loaded','Modelová data načtena'):pending?weatherTr('Loading next field; previous image remains visible','Načítání dalšího snímku; předchozí zůstává viditelný'):weatherTr('Data unavailable; retaining previous image if available','Data nedostupná; předchozí snímek zůstává, pokud je k dispozici');el.style.color=ready?'#296537':pending?'#59564d':'#9a421b';return el;}));}}}
 window.rmEarthWeather={refresh:function(){if(opened)syncWeatherLayers();},loadLiveField:liveField,loadTemperature:async function(time,signal){var d=await modelField('temp',time,signal);return Float32Array.from(d[names[4]],v=>v-273.15);},loadLiveTemperature:async function(slot,signal){var candidates=[slot,slot-step,slot-2*step];function delayed(time,delay,s){return new Promise((resolve,reject)=>{if(s.aborted){reject(Error('Aborted'));return;}var timer=setTimeout(()=>{s.removeEventListener('abort',abort);modelField('temp',time,s).then(d=>resolve({time:time,grid:Float32Array.from(d[names[4]],v=>v-273.15)}),reject);},delay);function abort(){clearTimeout(timer);reject(Error('Aborted'));}s.addEventListener('abort',abort,{once:true});});}return firstTemperature(candidates.map((time,i)=>s=>delayed(time,i*2500,s)),signal);},available:weatherOn,open:open,toggle:function(key){if(opened&&(!key||anchorControl===key))close();else{anchorControl=key||'';open();}},close:close,isOpen:()=>opened,isPlaying:()=>playing,getFrame:()=>opened&&earth()?display:null,isLoading:()=>pending,getDate:()=>opened&&earth()?new Date(display?.time??(anchor+(index-8)*step)):null};
 map.on('layeradd layerremove baselayerchange rmroute',()=>{if(opened)syncWeatherLayers();updateUI();});['popstate','rm-earth-globe-options','rm-earth-wind','rm-earth-temperature'].forEach(event=>window.addEventListener(event,syncWeatherLayers));document.addEventListener('rm-precipitation-change',syncWeatherLayers);document.addEventListener('visibilitychange',()=>{if(document.hidden){stopPlay();serial++;controller?.abort();controller=null;pending=false;}else if(opened){select(index);}});var weatherTimer=0;function weatherTimers(){if(document.hidden){clearInterval(weatherTimer);weatherTimer=0;}else if(!weatherTimer)weatherTimer=setInterval(()=>{if(opened){syncWeatherLayers();updateUI();}},1000);}document.addEventListener('visibilitychange',weatherTimers);weatherTimers();
})();

/* GFS 2m air temperature. Numbers and optional colour shading share the weather model time. */
(function(){
 'use strict';
 var map=window.map;if(!map)return;
 var visibleTemp=null,visibleTempTime=0;
 var ID='57',on=false,shade=false,opacity=.48,live=null,liveTime=0,attempt=0,loading=null,raf=0,owner=null,canvas=null,ctx=null,mesh=null,texture=null,lastGrid=null,flatImage=null,globeImage=null,lastKey='',lastDraw=0,attributed=false;
 try{shade=localStorage.getItem('rm-temperature-shade')==='1';var savedOpacity=Number(localStorage.getItem('rm-temperature-opacity'));if(savedOpacity>=.05&&savedOpacity<=1)opacity=savedOpacity;}catch(e){}
 var credit='Temperature (2 m): <a href="https://www.nco.ncep.noaa.gov/pmb/products/gfs/" target="_blank" rel="noopener">NOAA GFS</a> / PacIOOS';
 var stops=[[166,91,199],[80,75,192],[67,139,227],[84,203,208],[115,200,110],[233,222,97],[239,161,66],[214,75,56],[145,34,69]];
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname.replace(/^\/cz(?=\/|$)/,''))||location.pathname==='/'||location.pathname==='/cz/';}
 function active(){return earth()&&(new URLSearchParams(location.search).get('v')||'').split('-').includes(ID);}
 function signal(){window.dispatchEvent(new Event('rm-earth-temperature'));}
 function attr(v){if(v===attributed)return;attributed=v;if(v)map.attributionControl?.addAttribution(credit);else map.attributionControl?.removeAttribution(credit);}
 function layer(){if(window.rmEarthGlobeOptions?.isGlobe())return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&g._container&&g._camera&&g._group&&map.hasLayer(g));var g=window.layer_earth_2d;return g&&g._container&&g._flatCenter&&map.hasLayer(g)?g:null;}
 function sample(a,lon,lat){var x=((lon%360)+360)%360,y=Math.max(0,Math.min(180,90-lat)),ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,j=(ix+1)%360,k=Math.min(180,iy+1);return (a[iy*360+ix]*(1-fx)+a[iy*360+j]*fx)*(1-fy)+(a[k*360+ix]*(1-fx)+a[k*360+j]*fx)*fy;}
 function image(grid,flat){var c=document.createElement('canvas'),w=360,h=flat?360:180;c.width=w;c.height=h;var x=c.getContext('2d'),img=x.createImageData(w,h),p=img.data;for(var y=0;y<h;y++){var lat=flat?Math.atan(Math.sinh(Math.PI*(1-2*(y+.5)/h)))*180/Math.PI:90-(y+.5)*180/h;for(var i=0;i<w;i++){var t=Math.max(0,Math.min(8,(sample(grid,i+.5-180,lat)+40)/10)),a=Math.min(7,Math.floor(t)),f=t-a,k=(y*w+i)*4;for(var j=0;j<3;j++)p[k+j]=Math.round(stops[a][j]*(1-f)+stops[a+1][j]*f);p[k+3]=255;}}x.putImageData(img,0,0);return c;}
 function removeMesh(){if(mesh){mesh.parent?.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh=null;if(owner){owner.__rmGlobeTilesDirty=true;owner._dirty=true;}}texture?.dispose();texture=null;}
 function reset(){removeMesh();canvas?.remove();canvas=ctx=owner=null;lastGrid=null;flatImage=globeImage=null;lastKey='';}
 async function load(){if(!active()||loading||document.hidden||window.rmEarthWeather?.isOpen())return;var slot=Math.floor(Date.now()/10800000)*10800000;if(live&&liveTime===slot||Date.now()-attempt<(live?90000:20000))return;attempt=Date.now();var c=new AbortController();loading=c;try{var result=await window.rmEarthWeather.loadLiveTemperature(slot,c.signal);if(c.signal.aborted||!active())return;if(!live||result.time>=liveTime){live=result.grid;liveTime=result.time;lastKey='';signal();}}catch(e){if(!c.signal.aborted)console.warn('Moremaps GFS live temperature:',e.message);}finally{if(loading===c){loading=null;signal();}}}
 function render(g,grid,now,stamp){var T=window.THREE,globe=!!window.rmEarthGlobeOptions?.isGlobe(),w=g._container.clientWidth,h=g._container.clientHeight;if(!w||!h)return;if(owner!==g||!canvas?.isConnected){reset();owner=g;canvas=document.createElement('canvas');canvas.className='rm-temperature-overlay';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;';g._container.appendChild(canvas);ctx=canvas.getContext('2d');}
 var key=[w,h,shade,globe,globe?g._camera.matrixWorld.elements.map(x=>Math.round(x*1e5)).join(',')+g._group.matrixWorld.elements.map(x=>Math.round(x*1e5)).join(',')+g._camera.projectionMatrix.elements.join(','):g._flatCenter.x+','+g._flatCenter.z+','+g._ppu()+','+g._earthProjection?.revision].join('|');
 if(grid!==lastGrid){lastGrid=grid;flatImage=globeImage=null;lastKey='';if(grid&&texture&&mesh){texture.image=globe?(globeImage=image(grid,false)):(flatImage=image(grid,true));texture.needsUpdate=true;g.__rmGlobeTilesDirty=true;g._dirty=true;}}
 if(!grid){removeMesh();if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}ctx.clearRect(0,0,w,h);ctx.setTransform(1,0,0,1,0,0);ctx.font='600 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';var cs=/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname),waiting=window.rmEarthWeather?.isOpen()?window.rmEarthWeather.isLoading():!!loading,label=waiting?(cs?'Načítání teplot…':'Loading temperature…'):(cs?'Teploty nedostupné · opakuji':'Temperature unavailable · retrying');var tw=Math.min(w-12,ctx.measureText(label).width+18);ctx.fillStyle='#f8f6f0';ctx.fillRect((w-tw)/2,66,tw,24);ctx.fillStyle='#24322d';ctx.fillText(label,w/2,78,Math.max(1,tw-8));lastKey='';return;}
 if(shade&&T&&g._group){
  if(!mesh){
   var source=globe?(globeImage=globeImage||image(grid,false)):(flatImage=flatImage||image(grid,true));
   texture=new T.CanvasTexture(source);texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;
   var material=globe?new T.MeshBasicMaterial({map:texture,transparent:true,opacity:opacity,depthWrite:false,depthTest:false,side:T.FrontSide}):new T.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{tempMap:{value:texture},strength:{value:opacity},origin:{value:new T.Vector2(0,0)}},vertexShader:'uniform vec2 origin;varying vec2 geo;void main(){geo=vec2(position.x,-position.y)+origin;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'uniform sampler2D tempMap;uniform float strength;varying vec2 geo;void main(){vec4 c=texture2D(tempMap,vec2(fract((geo.x+180.0)/360.0),clamp((180.0-geo.y)/360.0,0.0,1.0)));gl_FragColor=vec4(c.rgb,c.a*strength);}'});
   mesh=new T.Mesh(globe?new T.SphereGeometry(1.004,96,64):new T.PlaneGeometry(720,360),material);mesh.name='rm-temperature-colours';mesh.renderOrder=globe?4:45;mesh.raycast=function(){};if(!globe){mesh.rotation.x=-Math.PI/2;mesh.frustumCulled=false;}g._group.add(mesh);g.__rmGlobeTilesDirty=true;g._dirty=true;
  }
  if(!globe){var span=w/g._ppu(),width=(Math.ceil(span/360)+2)*360;if(mesh.geometry.parameters.width!==width){var previous=mesh.geometry;mesh.geometry=new T.PlaneGeometry(width,360);previous.dispose();}mesh.position.x=g._flatCenter.x;mesh.material.uniforms.origin.value.x=g._flatCenter.x;if(key!==lastKey)g._dirty=true;}
 }else if(mesh)removeMesh();
 if(key===lastKey)return;lastKey=key;
 var ratio=Math.min(devicePixelRatio||1,1.5);if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);}ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 var p=globe?0:g._ppu(),c=g._flatCenter;

 ctx.font='600 12px Arial,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.5;ctx.lineJoin='round';ctx.strokeStyle='rgba(255,255,255,.92)';ctx.fillStyle='#263a42';
 var origin,inv,dir,q;
 if(globe){g._group.updateMatrixWorld(true);g._camera.updateMatrixWorld(true);inv=new T.Matrix4().copy(g._group.matrixWorld).invert();origin=g._camera.getWorldPosition(new T.Vector3()).applyMatrix4(inv);dir=new T.Vector3();q=new T.Vector3();}
 var spacing=w<650?86:100;
 for(var y=spacing/2;y<h;y+=spacing)for(var x=spacing/2;x<w;x+=spacing){var lon,lat;if(globe){dir.set(2*x/w-1,1-2*y/h,.5).unproject(g._camera).applyMatrix4(inv).sub(origin).normalize();var dot=origin.dot(dir),disc=dot*dot-origin.lengthSq()+1;if(disc<0)continue;var t=-dot-Math.sqrt(disc);if(t<0)continue;q.copy(origin).addScaledVector(dir,t);lat=Math.asin(Math.max(-1,Math.min(1,q.y)))*180/Math.PI;lon=Math.atan2(-q.z,q.x)*180/Math.PI;}else{var at=g._earthProjection?.pick(x,y),m=at?-at.z:(h/2-y)/p-c.z;lon=at?at.x:c.x+(x-w/2)/p;if(g._earthProjection&&!at||Math.abs(m)>180)continue;lat=Math.atan(Math.sinh(m*Math.PI/180))*180/Math.PI;}var value=Math.round(sample(grid,lon,lat)),label=(value===0?'0':String(value))+'°';ctx.strokeText(label,x,y);ctx.fillText(label,x,y);}
 if(stamp){ctx.textAlign='left';ctx.font='10px Arial';ctx.strokeText('GFS '+new Date(stamp).toISOString().slice(5,16).replace('T',' ')+' UTC · °C',10,Math.max(14,h-24));ctx.fillText('GFS '+new Date(stamp).toISOString().slice(5,16).replace('T',' ')+' UTC · °C',10,Math.max(14,h-24));}
 }
 function tick(now){raf=0;if(!active()||document.hidden)return;var frame=window.rmEarthWeather?.getFrame(),model=window.rmEarthWeather?.isOpen(),grid=model?(frame?.temp||visibleTemp||live):(live||visibleTemp),stamp=grid&&grid===frame?.temp?frame.time:grid&&grid===live?liveTime:visibleTempTime,g=layer();if(g&&now-lastDraw>66){lastDraw=now;render(g,grid,now,stamp);if(grid){visibleTemp=grid;visibleTempTime=stamp;}}else if(!g&&owner)reset();if(!model)load();schedule();}
 function schedule(){if(!raf&&active()&&!document.hidden)raf=requestAnimationFrame(tick);}
 function sync(){var a=active();if(a!==on){on=a;if(a)attempt=0;signal();}if(!a||document.hidden){if(document.hidden)attempt=0;if(raf)cancelAnimationFrame(raf);raf=0;loading?.abort();loading=null;reset();attr(false);return;}attr(true);if(window.rmEarthWeather?.getFrame()?.temp){loading?.abort();loading=null;}else if(!window.rmEarthWeather?.isOpen())load();schedule();}
 function toggle(){if(!earth())return;var q=new URLSearchParams(location.search),ids=(q.get('v')||'').split('-').filter(x=>x&&x!==ID);if(!active())ids.push(ID);if(ids.length)q.set('v',ids.join('-'));else q.delete('v');history.replaceState(history.state,'',location.pathname+(q.toString()?'?'+q.toString():'')+location.hash);sync();window.rmEarthWeather?.refresh();}
 window.rmEarthTemperature={available:earth,active:active,toggle:toggle,shade:()=>shade,opacity:()=>opacity,setOpacity:function(v){opacity=Math.max(.05,Math.min(1,Number(v)||.48));try{localStorage.setItem('rm-temperature-opacity',String(opacity));}catch(e){}if(!mesh)return;if(mesh.material.uniforms)mesh.material.uniforms.strength.value=opacity;else mesh.material.opacity=opacity;if(owner){owner._dirty=true;owner.__rmGlobeTilesDirty=true;}},setShade:function(v){shade=!!v;try{localStorage.setItem('rm-temperature-shade',shade?'1':'0');}catch(e){}lastKey='';signal();},status:()=>loading?'Temperature · loading GFS':live?'Temperature · GFS 2 m':'Temperature',readiness:function(){var model=window.rmEarthWeather?.getFrame();return {ready:!!(model?.temp||visibleTemp||live),loading:!!loading,rendered:!!canvas?.isConnected&&!!lastGrid,shaded:!!mesh?.parent};}};
 map.on('layeradd layerremove baselayerchange rmroute',sync);window.addEventListener('popstate',sync);window.addEventListener('rm-earth-weather-time',function(){lastKey='';sync();});document.addEventListener('visibilitychange',sync);sync();
})();
