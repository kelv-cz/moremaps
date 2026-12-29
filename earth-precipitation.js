/* Current Earth radar overlay from RainViewer's transparent radar tiles. */
(function(){
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var api='https://api.rainviewer.com/public/weather-maps.json';
 var attribution='Precipitation radar: <a href="https://www.rainviewer.com/" target="_blank" rel="noopener">Weather data by RainViewer</a>';
 var zoom=3,tileSize=256,rainId='52',enabled=false,image=null,liveImage=null,texture=null,busy=false,lastLoad=0,status='Precipitation radar';
 var liveController=null,liveCredit=attribution,currentCredit=attribution,flatEntries=[],globeEntries=[],attributed=false,preloadPending=false,lastAttempt=0,lastFramePath='',paletteLut=null,colorLut=null;
 function onEarth(){var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)||p==='/';}
 function urlHasV(){try{return new URLSearchParams(location.search||'').has('v');}catch(_e){return false;}}
 function urlRainState(){try{var q=new URLSearchParams(location.search||''),ids=String(q.get('v')||'').split('-');if(q.has('v'))return ids.indexOf(rainId)!==-1;}catch(_e){}try{return localStorage.getItem('moremaps-precipitation-v1')==='1';}catch(_e){return false;}}
 function writeRainState(on){try{var q=new URLSearchParams(location.search||''),ids=String(q.get('v')||'').split('-').filter(function(id){return id&&id!==rainId;});if(on)ids.push(rainId);if(ids.length)q.set('v',ids.join('-'));else q.delete('v');var query=q.toString();history.replaceState(history.state,'',location.pathname+(query?'?'+query:'')+(location.hash||''));}catch(_e){}}
 enabled=urlRainState();
 function activeGlobes(){return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});}
 function updateRows(){document.querySelectorAll('.rm-precipitation-toggle').forEach(function(input){input.checked=enabled;input.title=status;});}
 function insertControl(){
  if(!onEarth())return;
  var cloud=document.querySelector('.rm-clouds-row');if(!cloud||!cloud.parentElement)return;
  var existing=document.querySelector('.rm-precipitation-row');if(existing){updateRows();return;}
  var row=document.createElement('div');row.className='rm-precipitation-row';
  var label=document.createElement('label');label.style.cssText='display:flex;align-items:center;justify-content:flex-start;gap:5px;cursor:pointer;';
  var input=document.createElement('input');input.type='checkbox';input.className='rm-precipitation-toggle';input.setAttribute('aria-label',document.documentElement.lang==='cs'?'Srážky':'Precipitation');input.checked=enabled;
  var text=document.createElement('span');text.className='rm-earth-toggle-text';text.textContent=document.documentElement.lang==='cs'?'Srážky':'Precipitation';
  label.append(input,text);row.append(label);
  RMCore.DomEvent.disableClickPropagation(row);RMCore.DomEvent.disableScrollPropagation(row);
  input.addEventListener('change',function(ev){ev.stopPropagation();enabled=input.checked;try{localStorage.setItem('moremaps-precipitation-v1',enabled?'1':'0');}catch(_e){}writeRainState(enabled);updateRows();if(enabled&&(!image||Date.now()-lastLoad>600000))load();sync();document.dispatchEvent(new Event('rm-precipitation-change'));});
  var tools=document.querySelector('.rm-tools-earth-lighting');
  if(tools){tools.appendChild(row);}
  else{
   var group=cloud.closest('.rm-earth-lighting-controls');
   if(!group){group=document.createElement('div');group.className='rm-earth-lighting-controls';cloud.parentNode.insertBefore(group,cloud);group.appendChild(cloud);}
   group.insertBefore(row,cloud.nextSibling);
  }
  updateRows();
 }
 function getImage(url,signal){return new Promise(function(resolve){if(signal.aborted){resolve(null);return;}var img=new Image(),settled=false,t=setTimeout(abort,8000);function done(){if(settled)return;settled=true;clearTimeout(t);signal.removeEventListener('abort',abort);img.onload=img.onerror=null;resolve(img.naturalWidth?img:null);}function abort(){img.removeAttribute('src');done();}signal.addEventListener('abort',abort,{once:true});img.crossOrigin='anonymous';img.onload=done;img.onerror=done;img.src=url;});}
 var rainPalette=('-10:636159 -9:66635a -8:69665c -7:6c685d -6:6f6b5f -5:726e61 -4:757062 -3:787364 -2:7c7565 -1:7f7867 0:827b69 1:857d6a 2:88806c 3:8b826d 4:8e856f 5:928871 6:9e9375 7:aa9e79 8:b6a97e 9:c2b482 10:cec087 11:d2c48b 12:d6c88f 13:dacc93 14:ded097 15:88ddee 16:6cd1eb 17:51c5e8 18:36bae5 19:1baee2 20:00a3e0 21:009ad5 22:0091ca 23:0088bf 24:007fb4 25:0077aa 26:0070a3 27:00699c 28:006295 29:005b8e 30:005588 31:005180 32:004e78 33:004a70 34:004768 35:ffee00 36:ffe000 37:ffd200 38:ffc500 39:ffb700 40:ffaa00 41:ff9f00 42:ff9500 43:ff8b00 44:ff8100 45:ff4400 46:f23600 47:e62800 48:d91b00 49:cd0d00 50:c10000 51:a80000 52:8f0000 53:760000 54:5d0000 55:ffaaff 56:ff9fff 57:ff95ff 58:ff8bff 59:ff81ff 60:ff77ff 61:ff6cff 62:ff62ff 63:ff58ff 64:ff4eff 65:ffffff 75:00ff00').split(' ').map(function(item){var p=item.split(':');return {dbz:+p[0],r:parseInt(p[1].slice(0,2),16),g:parseInt(p[1].slice(2,4),16),b:parseInt(p[1].slice(4,6),16)};});
 function radarColor(dbz){var stops=[[-10,174,211,228],[0,153,202,225],[14,116,181,215],[24,56,132,180],[34,23,91,133],[45,13,57,88],[54,8,35,55],[64,5,20,34],[75,3,8,15]],i=0;while(i<stops.length-2&&dbz>stops[i+1][0])i++;var a=stops[i],b=stops[i+1],t=Math.max(0,Math.min(1,(dbz-a[0])/(b[0]-a[0])));return [Math.round(a[1]+(b[1]-a[1])*t),Math.round(a[2]+(b[2]-a[2])*t),Math.round(a[3]+(b[3]-a[3])*t)];}
 function softenRadar(canvas){try{var ctx=canvas.getContext('2d',{alpha:true}),img=ctx.getImageData(0,0,canvas.width,canvas.height),data=img.data,lut=paletteLut||new Uint8Array(32*32*32),buckets=32;if(!paletteLut){for(var ri=0;ri<buckets;ri++)for(var gi=0;gi<buckets;gi++)for(var bi=0;bi<buckets;bi++){var r=ri*8+4,g=gi*8+4,b=bi*8+4,best=Infinity,dbz=0;for(var pi=0;pi<rainPalette.length;pi++){var p=rainPalette[pi],dr=r-p.r,dg=g-p.g,db=b-p.b,d=dr*dr+dg*dg+db*db;if(d<best){best=d;dbz=p.dbz;}}lut[(ri*buckets+gi)*buckets+bi]=dbz+10;}paletteLut=lut;colorLut=Array.from({length:86},function(_,i){return radarColor(i-10);});}for(var i=0;i<data.length;i+=4){if(data[i+3]===0)continue;var level=lut[((data[i]>>3)*buckets+(data[i+1]>>3))*buckets+(data[i+2]>>3)]-10,color=colorLut[level+10];data[i]=color[0];data[i+1]=color[1];data[i+2]=color[2];}ctx.putImageData(img,0,0);}catch(_e){}return canvas;}
 function load(){
  if(busy||!onEarth()||document.hidden||window.rmEarthWeather?.getFrame())return;
  lastAttempt=Date.now();busy=true;status=image?'Refreshing precipitation radar…':'Loading precipitation radar…';updateRows();
  var metadataController=new AbortController();liveController=metadataController;var metadataTimeout=setTimeout(()=>metadataController.abort(),10000);fetch(api,{cache:'no-store',signal:metadataController.signal}).then(function(response){if(!response.ok)throw Error('Radar metadata HTTP '+response.status);return response.json();}).finally(()=>clearTimeout(metadataTimeout)).then(function(json){
   var frames=json&&json.radar&&json.radar.past,frame=frames&&frames[frames.length-1];if(!json.host||!frame||!frame.path)throw Error('Radar frame unavailable');
   if(liveImage&&frame.path===lastFramePath){lastLoad=Date.now();return null;}
   var n=Math.pow(2,zoom),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:true});canvas.width=canvas.height=n*tileSize;
   var queue=[];for(var y=0;y<n;y++)for(var x=0;x<n;x++)queue.push({x:x,y:y});
   var cursor=0,loaded=0,failed=0;
   function worker(){if(metadataController.signal.aborted||cursor>=queue.length)return Promise.resolve();var tile=queue[cursor++],url=json.host+frame.path+'/'+tileSize+'/'+zoom+'/'+tile.x+'/'+tile.y+'/2/1_1.png';return getImage(url,metadataController.signal).then(function(img){if(img){try{ctx.drawImage(img,tile.x*tileSize,tile.y*tileSize,tileSize,tileSize);loaded++;}catch(_e){failed++;}}else failed++;}).then(worker);}
   return Promise.all(Array.from({length:16},worker)).then(function(){if(failed||loaded!==queue.length)throw Error('Incomplete radar tiles '+loaded+'/'+queue.length);return {canvas:softenRadar(canvas),time:frame.time,path:frame.path,loaded:loaded,failed:failed};});
  }).then(function(result){
   if(metadataController.signal.aborted||document.hidden)return;if(!result){status='Radar unchanged · latest frame';return;}liveCredit=attribution;liveImage=result.canvas;lastLoad=Date.now();if(!result.failed)lastFramePath=result.path;if(window.rmEarthWeather?.getFrame())return;image=liveImage;
   if(texture){texture.image=image;texture.needsUpdate=true;}flatEntries.forEach(function(e){e.scene._dirty=true;});globeEntries.forEach(function(e){e.globe.__rmGlobeTilesDirty=true;});
   var stamp=new Date(result.time*1000).toISOString().slice(11,16)+' UTC';status='Radar '+stamp+' · '+result.loaded+' tiles';
  }).catch(async function(){
   if(document.hidden)return;if(!liveImage&&enabled&&!window.rmEarthWeather?.getFrame()){ 
    try{
     var c=new AbortController();liveController=c;var result=await window.rmEarthWeather.loadLiveField('rain',Math.floor(Date.now()/10800000)*10800000,c.signal);
     if(c.signal.aborted||document.hidden)return;liveImage=result.grid;liveCredit='Precipitation: NOAA GFS model (not radar)';lastLoad=Date.now();
     status='GFS precipitation '+new Date(result.time).toISOString().slice(11,16)+' UTC';
     if(!window.rmEarthWeather?.getFrame()){image=liveImage;if(texture){texture.image=image;texture.needsUpdate=true;}flatEntries.forEach(e=>e.scene._dirty=true);globeEntries.forEach(e=>e.globe.__rmGlobeTilesDirty=true);}return;
    }catch(e){}
   }
   status=image?'Radar refresh unavailable · showing last frame':'Radar unavailable · retrying';
  }).finally(function(){liveController=null;busy=false;if(!document.hidden){updateRows();sync();}});
 }
 // Dozens of radar tiles. Prepare them when the pointer or focus reaches the
 // control, not for every visitor.
 var wanted=false;
 function want(e){if(!wanted&&e.target.closest?.('.rm-lighting-icon-precipitation,.rm-precipitation-row')){wanted=true;preload();}}
 document.addEventListener('pointerover',want,{passive:true});document.addEventListener('focusin',want);
 function preload(){if(!wanted||window.rmEarthWeather?.getFrame()||preloadPending||busy||image||document.hidden||!onEarth()||Date.now()-lastAttempt<60000)return;preloadPending=true;var run=function(){preloadPending=false;if(!image&&!busy&&onEarth()&&!document.hidden)load();};if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:5000});else setTimeout(run,1500);}
 // CanvasTexture flips the north-at-top radar canvas for WebGL. Sample v=1-XYZ_y, just as on the flat map.
 function makeGlobeMaterial(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,side:THREE.FrontSide,uniforms:{radarMap:{value:texture}},vertexShader:'varying vec2 radarUv;void main(){radarUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'precision highp float;uniform sampler2D radarMap;varying vec2 radarUv;void main(){float lat=(radarUv.y-.5)*3.141592653589793;float safeLat=clamp(lat,-1.48442223,1.48442223);float merc=log(tan(.7853981633974483+safeLat*.5));vec2 uv=vec2(radarUv.x,clamp(.5+merc/6.283185307179586,0.0,1.0));vec4 c=texture2D(radarMap,uv);gl_FragColor=vec4(c.rgb,c.a*.88);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});}
 function makeFlatMaterial(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{radarMap:{value:texture},origin:{value:new THREE.Vector2(0,0)}},vertexShader:'uniform vec2 origin;varying vec2 geo;void main(){geo=vec2(position.x,-position.y)+origin;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'precision highp float;uniform sampler2D radarMap;varying vec2 geo;void main(){vec2 uv=vec2(fract((geo.x+180.0)/360.0),clamp((180.0-geo.y)/360.0,0.0,1.0));vec4 c=texture2D(radarMap,uv);gl_FragColor=vec4(c.rgb,c.a*.88);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}'});}
 function ensureTexture(){if(!texture&&image&&window.THREE){texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace||texture.colorSpace;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;}}
 function syncFlat(active){
  var scene=window.layer_earth_2d,valid=active&&scene&&map.hasLayer(scene)&&scene._group&&window.THREE;
  flatEntries=flatEntries.filter(function(entry){if(!valid||entry.scene!==scene||entry.group!==scene._group){entry.group.remove(entry.mesh);entry.scene._dirty=true;entry.mesh.geometry.dispose();entry.mesh.material.dispose();return false;}return true;});
  if(!valid||!image)return;ensureTexture();var entry=flatEntries[0];
  if(!entry){var mesh=new THREE.Mesh(new THREE.PlaneGeometry(720,360),makeFlatMaterial());mesh.rotation.x=-Math.PI/2;mesh.frustumCulled=false;mesh.name='rm-weather-rain';mesh.renderOrder=65;mesh.raycast=function(){};scene._group.add(mesh);entry={scene:scene,group:scene._group,mesh:mesh};flatEntries.push(entry);}
  var ppu=scene._ppu?scene._ppu():1,span=(scene._container&&scene._container.clientWidth||1)/ppu,width=(Math.ceil(span/360)+2)*360;
  if(entry.mesh.geometry.parameters.width!==width){var old=entry.mesh.geometry;entry.mesh.geometry=new THREE.PlaneGeometry(width,360);old.dispose();}
  entry.mesh.position.x=scene._flatCenter.x;entry.mesh.material.uniforms.radarMap.value=texture;entry.mesh.material.uniforms.origin.value.x=scene._flatCenter.x;entry.mesh.visible=true;scene._dirty=true;
 }
 function syncGlobes(active){
  var globes=active?activeGlobes():[];
  globeEntries=globeEntries.filter(function(entry){if(globes.indexOf(entry.globe)===-1||entry.group!==entry.globe._group){entry.group.remove(entry.mesh);entry.globe.__rmGlobeTilesDirty=true;entry.mesh.geometry.dispose();entry.mesh.material.dispose();return false;}return true;});
  if(!image||!window.THREE)return;ensureTexture();
  globes.forEach(function(globe){if(globeEntries.some(function(e){return e.globe===globe;}))return;var mesh=new THREE.Mesh(new THREE.SphereGeometry(1.016,192,128),makeGlobeMaterial());mesh.name='rm-weather-rain';mesh.renderOrder=9;mesh.raycast=function(){};globe._group.add(mesh);globe.__rmGlobeTilesDirty=true;globeEntries.push({globe:globe,group:globe._group,mesh:mesh});});
  globeEntries.forEach(function(entry){entry.mesh.material.uniforms.radarMap.value=texture;entry.mesh.visible=enabled&&active;});
 }
 function sync(){
  if(document.hidden)return;
  if(onEarth()){var routeState=urlRainState();if(routeState!==enabled){enabled=routeState;try{localStorage.setItem('moremaps-precipitation-v1',enabled?'1':'0');}catch(_e){}}else if(enabled&&!urlHasV())writeRainState(true);}
  else enabled=false;
  var active=enabled&&onEarth(),model=window.rmEarthWeather?.getFrame(),nextImage=model?(model.rain||image||liveImage):(liveImage||image);
  if(image!==nextImage){image=nextImage;if(texture&&image){texture.image=image;texture.needsUpdate=true;}flatEntries.forEach(e=>e.scene._dirty=true);globeEntries.forEach(e=>e.globe.__rmGlobeTilesDirty=true);}
  var credit=nextImage&&nextImage===model?.rain?'Precipitation: NOAA GFS model (not radar)':nextImage===liveImage?liveCredit:currentCredit;if(attributed&&credit!==currentCredit&&map.attributionControl){map.attributionControl.removeAttribution(currentCredit);attributed=false;}currentCredit=credit;
  insertControl();updateRows();
  if(active&&!attributed&&map.attributionControl){map.attributionControl.addAttribution(currentCredit);attributed=true;}
  if(!active&&attributed&&map.attributionControl){map.attributionControl.removeAttribution(currentCredit);attributed=false;}
  syncFlat(active&&!!image);syncGlobes(active&&!!image);
  if(active&&!model&&!busy&&(!liveImage||liveCredit!==attribution)&&Date.now()-lastAttempt>=20000)load();else preload();
 }
 window.rmEarthRainStatus=function(){return {ready:!!image,loading:busy,status:status,rendered:flatEntries.some(e=>e.mesh.visible)||globeEntries.some(e=>e.mesh.visible)};};
 var syncFrame=0;
 function schedule(){if(document.hidden||syncFrame)return;syncFrame=requestAnimationFrame(function(){syncFrame=0;sync();});}
 map.on('baselayerchange layeradd layerremove rmroute',schedule);window.addEventListener('popstate',schedule);window.addEventListener('rm-earth-weather-time',schedule);window.addEventListener('resize',schedule);document.addEventListener('visibilitychange',function(){if(document.hidden){liveController?.abort();if(syncFrame)cancelAnimationFrame(syncFrame);syncFrame=0;}else{lastAttempt=0;schedule();}updateTimers();});
 document.addEventListener('change',function(e){if(e.target&&e.target.matches('.rm-precipitation-toggle'))schedule();});
 var refreshTimer=0,syncTimer=0;function updateTimers(){if(document.hidden){clearInterval(refreshTimer);clearInterval(syncTimer);refreshTimer=syncTimer=0;return;}if(!refreshTimer)refreshTimer=setInterval(function(){if(enabled&&onEarth()&&Date.now()-lastLoad>=600000)load();},30000);if(!syncTimer)syncTimer=setInterval(schedule,1000);}updateTimers();schedule();
})();
