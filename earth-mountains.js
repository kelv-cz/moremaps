/* 3D mountains and a leaning camera for the Earth globe, under every layer and base map.
   The flat globe is drawn into a picture first. A mesh of the land with real heights then
   wears that picture, so nothing else on the globe has to know about the mountains.
   Heights: scripts/build_physical_heights.py (ETOPO 2022, without ice), 1x is the true scale. */
(function(){
 'use strict';
 const RADIUS=6371,STEP=.01,D=Math.PI/180,TOP=6.4,GRID=96,MAX_TILES=44,MAX_TILT=60,MAX_FLAT=50,EXTRA=1.3;
 // These layers stand on the globe as columns or plates of their own, or are flat posters.
 const OWN_RELIEF=['fertility','population-density','gdp-per-capita','annual-precipitation','january-temperature','july-temperature','country-typography'];
 const small=()=>Math.min(screen.width,screen.height)<700;
 let times=null,last=10,loading=null,texture=null,steps=null;
 const view={tilt:0,heading:0},stages=new WeakMap();

 function scene(){
  const m=window.map;if(!m||!window.rmEarthGlobeOptions?.isGlobe())return null;
  return [window.layer_countries_globe,window.layer_eez_globe].find(g=>g&&m.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
 }
 // The flat map. Its projection leans and lifts everything drawn on it (earth-projection.js).
 function flat(){const m=window.map,g=window.layer_earth_2d;return m&&g&&!window.rmEarthGlobeOptions?.isGlobe()&&m.hasLayer(g)&&g._container&&g._earthProjection&&![g._openFreeMapEl,g._openInfraMapEl].some(e=>e&&e.style.display!=='none')?g:null;}
 const place=()=>scene()||flat();
 const entry=()=>window.RMLayers?.activeEntry()||null;
 const possible=()=>(scene()?!OWN_RELIEF.includes(entry()?.key):entry()?.key!=='country-typography')&&typeof DecompressionStream==='function';
 // Until the button is used, only the Physical layer has mountains.
 const wanted=()=>!possible()?0:times??(scene()&&entry()?.key==='physical-relief'?last:0);
 const factor=()=>texture?wanted()/RADIUS:0;
 function redraw(g){if(g){g._dirty=true;g.__rmGlobeTilesDirty=true;g.__rmLabelFrameState=null;}}

 async function load(){
  const width=small()?2048:4096,height=width/2,count=width*height;
  const r=await fetch('/data/physical-heights-'+width+'.bin.gz?v=1');
  if(!r.ok||!r.body)throw Error('Missing heights');
  const bytes=new Uint8Array(await new Response(r.headers.get('Content-Encoding')==='gzip'?r.body:r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(bytes.length!==2*count)throw Error('Incomplete heights');
  const half=new Uint16Array(1024);steps=new Float32Array(65536);
  for(let i=0;i<1024;i++){half[i]=THREE.DataUtils.toHalfFloat(i*STEP);steps[half[i]]=i*STEP;}
  const out=new Uint16Array(count),row=new Int16Array(width);
  for(let y=0,k=0;y<height;y++){
   let sum=0;
   for(let x=0;x<width;x++,k++){sum+=(bytes[k]|bytes[count+k]<<8)<<16>>16;out[k]=half[row[x]+=sum];}
  }
  const t=new THREE.DataTexture(out,width,height,THREE.RedFormat,THREE.HalfFloatType);
  t.magFilter=t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=false;t.needsUpdate=true;
  texture=t;
 }
 // Height in km, blended between the cells like in the picture.
 function height(lon,lat){
  const {data,width,height}=texture.image,x=((lon+180)/360%1+1)%1*width-.5,y=Math.max(0,Math.min(height-1,(90-lat)/180*height-.5));
  const x0=Math.floor(x),y0=Math.floor(y),u=x-x0,v=y-y0,y1=Math.min(height-1,y0+1),a=(x0+width)%width,b=(x0+1)%width;
  return (steps[data[y0*width+a]]*(1-u)+steps[data[y0*width+b]]*u)*(1-v)+(steps[data[y1*width+a]]*(1-u)+steps[data[y1*width+b]]*u)*v;
 }
 // Names and points drawn over the globe are lifted with the land.
 function lift(lon,lat){const k=factor();return k?1+k*height(lon,lat):1;}

 // Places (0-1 from the west, 0-1 from the south) under a net of points on the screen.
 function hits(g){
  const out=[],cam=g._camera,inv=new THREE.Matrix4().copy(g._group.matrixWorld).invert(),o=new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv),v=new THREE.Vector3(),n=44;
  const radii=factor()?[1,1+factor()*TOP]:[1],oo=o.lengthSq();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   v.set(2.04*i/n-1.02,2.04*j/n-1.02,.5).unproject(cam).applyMatrix4(inv).sub(o).normalize();
   const b=o.dot(v);
   for(const r of radii){
    const q=b*b-oo+r*r;if(q<0)continue;
    const s=-b-Math.sqrt(q);if(s<0)continue;
    const x=o.x+s*v.x,y=o.y+s*v.y,z=o.z+s*v.z;
    out.push(((Math.atan2(z,-x)/(2*Math.PI))%1+1)%1,Math.asin(Math.max(-1,Math.min(1,y/r)))/Math.PI+.5);
   }
  }
  return out;
 }
 const leaning=g=>!!g?.__rmTilt&&!!(g.__rmTilt.tilt||g.__rmTilt.heading);

 // First point of the land under the pointer. Origin and direction are in the globe's own space.
 function pick(o,v){
  const k=factor();if(!k)return null;
  const b=o.dot(v),oo=o.lengthSq(),top=1+k*TOP,q=b*b-oo+top*top;if(q<0)return null;
  const from=Math.max(0,-b-Math.sqrt(q)),floor=b*b-oo+1,to=floor>=0?-b-Math.sqrt(floor):-b+Math.sqrt(q),p=new THREE.Vector3();
  const below=s=>{p.copy(v).multiplyScalar(s).add(o);const r=p.length();return r<=1+k*height(Math.atan2(p.z,-p.x)/D-180,Math.asin(Math.max(-1,Math.min(1,p.y/r)))/D);};
  let a=from;
  for(let i=1;i<=160;i++){
   const s=from+(to-from)*i/160;
   if(below(s)||i===160&&floor>=0){let lo=a,hi=s;for(let j=0;j<14;j++){const m=(lo+hi)/2;if(below(m))hi=m;else lo=m;}below(hi);return p.normalize();}
   a=s;
  }
  return null;
 }

 function stageFor(g){
  let st=stages.get(g);if(st&&st.renderer===g._renderer)return st;
  const quad=new THREE.BufferGeometry();quad.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const uniforms={flat:{value:null},heightMap:{value:texture},heightScale:{value:0},texel:{value:new THREE.Vector2(1/texture.image.width,1/texture.image.height)},
   part:{value:1},flatView:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()}};
  const back=new THREE.Mesh(quad,new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,
   vertexShader:'uniform float part;varying vec2 at;void main(){at=vec2(position.x*.5+.5,1.-part*(.5-position.y*.5));gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'uniform sampler2D flat_;varying vec2 at;void main(){gl_FragColor=texture2D(flat_,at);}'.replace(/flat_/g,'flat')}));
  const plane=new THREE.PlaneGeometry(1,1,GRID,GRID),geo=new THREE.InstancedBufferGeometry();
  geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);geo.setAttribute('uv',plane.attributes.uv);
  const place=new THREE.InstancedBufferAttribute(new Float32Array(MAX_TILES*4),4);geo.setAttribute('place',place);geo.instanceCount=0;
  const land=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms,blending:THREE.NoBlending,
   vertexShader:`uniform sampler2D heightMap;uniform float heightScale;uniform mat4 flatView;uniform vec3 eye;attribute vec4 place;varying vec2 at;varying vec4 flatAt;
    void main(){
     at=place.xy+uv*place.zw;
     float lon=at.x*6.28318531,lat=(.5-at.y)*3.14159265;
     vec3 q=vec3(-cos(lon)*cos(lat),sin(lat),sin(lon)*cos(lat));
     // Land behind the horizon borrows the picture of the horizon in front of it.
     vec3 base=q;float far=length(eye),edge=1.002/far;vec3 up=eye/far;float c=dot(q,up);
     if(c<edge)base=up*edge+normalize(q-up*c)*sqrt(max(0.,1.-edge*edge));
     flatAt=flatView*vec4(base,1.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(q*(1.+heightScale*texture2D(heightMap,at).r),1.);
    }`,
   fragmentShader:`uniform sampler2D flat;uniform sampler2D heightMap;uniform float heightScale;uniform vec2 texel;varying vec2 at;varying vec4 flatAt;
    void main(){
     vec4 colour=texture2D(flat,flatAt.xy/flatAt.w*.5+.5);
     // Light from the north-west, as on printed maps.
     vec2 ex=vec2(texel.x,0.),ey=vec2(0.,texel.y);
     float east=texture2D(heightMap,at+ex).r-texture2D(heightMap,at-ex).r;
     float north=texture2D(heightMap,at-ey).r-texture2D(heightMap,at+ey).r;
     vec2 slope=vec2(east/max(.05,sin(at.y*3.14159265)),north)*heightScale/(12.5663706*texel.x);
     float light=dot(normalize(vec3(-slope,1.)),vec3(-.5,.5,.7071))/.7071;
     gl_FragColor=vec4(colour.rgb*clamp(light,.35,1.4),colour.a);
    }`}));
  // "flat" is a reserved word in newer shaders.
  for(const m of [back.material,land.material]){m.fragmentShader=m.fragmentShader.replace(/\bflat\b/g,'picture');}
  uniforms.picture=uniforms.flat;
  land.matrixAutoUpdate=false;back.frustumCulled=land.frustumCulled=false;back.renderOrder=0;land.renderOrder=1;
  const world=new THREE.Scene();world.add(back,land);
  st={renderer:g._renderer,uniforms,back,land,place,geo,world,target:null,key:''};
  stages.set(g,st);return st;
 }
 function chooseTiles(g,st){
  const c=g._camera,key=[...g._group.matrixWorld.elements,...c.matrixWorld.elements,...c.projectionMatrix.elements,factor()].join();
  if(st.key===key)return;st.key=key;
  const span=GRID*3*2*Math.tan(c.fov*D/2)*(c.position.z-1)/Math.max(1,g._container.clientHeight);
  const level=n=>Math.max(4,Math.floor(2**(Math.floor(4*Math.log2(n))/4))),found=hits(g);
  let ny=level(Math.PI/span),met;
  for(;;){
   met=new Map();
   for(let i=0;i<found.length;i+=2){const x=Math.min(2*ny-1,Math.floor(found[i]*2*ny)),y=Math.min(ny-1,Math.floor(found[i+1]*ny));met.set(y*2*ny+x,[x,y]);}
   if(met.size<=MAX_TILES||ny<=4)break;
   ny=level(ny*.95);
  }
  let n=0;
  for(const [x,y] of met.values()){if(n===MAX_TILES)break;st.place.setXYZW(n++,x/(2*ny),1-y/ny,1/(2*ny),-1/ny);}
  st.geo.instanceCount=n;st.place.needsUpdate=true;
 }
 function need(){
  if(!texture)loading=loading||load().then(()=>{check();redraw(place());}).catch(e=>{console.warn(e);setTimeout(()=>{loading=null;},30000);});
  return texture;
 }
 // Draws the globe with mountains. False leaves the ordinary drawing to the caller.
 function render(g){
  const want=wanted();
  if(!want||g!==scene()||!g._renderer.capabilities.isWebGL2){drop(g);return false;}
  if(!need())return false;
  const r=g._renderer,c=g._camera,height=Math.max(1,g._container.clientHeight);
  // Closer than a few metres per pixel the grid of numbers on the graphics card is too coarse.
  if(2*Math.tan(c.fov*D/2)*(c.position.z-1)/height<6e-7){drop(g);return false;}
  const st=stageFor(g),size=r.getDrawingBufferSize(new THREE.Vector2()),part=leaning(g)?EXTRA:1,w=size.x,h=Math.round(size.y*part);
  if(!st.target||st.target.width!==w||st.target.height!==h){
   st.target?.dispose();
   st.target=new THREE.WebGLMultisampleRenderTarget(w,h,{format:THREE.RGBAFormat,stencilBuffer:true,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
   st.target.texture.encoding=r.outputEncoding;
  }
  // Mountains near the lower edge stand on land below it, so the picture reaches further down.
  const old=c.view&&c.view.enabled?{...c.view}:null,width=Math.max(1,g._container.clientWidth);
  const v=old||{fullWidth:width,fullHeight:height,offsetX:0,offsetY:0,width,height};
  const before=c.projectionMatrix.clone(),inverse=c.projectionMatrixInverse.clone();
  try{
   if(part>1)c.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX,v.offsetY,v.width,v.height*part);
   r.setRenderTarget(st.target);r.clear();r.render(g._scene,c);
   st.uniforms.flatView.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).multiply(g._group.matrixWorld);
  }finally{
   r.setRenderTarget(null);
   if(part>1){if(old)c.view=old;else c.view=null;c.projectionMatrix.copy(before);c.projectionMatrixInverse.copy(inverse);}
  }
  const u=st.uniforms;
  u.flat.value=st.target.texture;u.heightScale.value=factor();u.part.value=1/part;
  u.eye.value.setFromMatrixPosition(c.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(g._group.matrixWorld).invert());
  st.land.matrix.copy(g._group.matrixWorld);
  chooseTiles(g,st);
  r.render(st.world,c);
  return true;
 }
 function drop(g){const st=stages.get(g);if(!st)return;st.target?.dispose();st.geo.dispose();st.back.geometry.dispose();st.back.material.dispose();st.land.material.dispose();stages.delete(g);redraw(g);}

 // ---- Camera: right button (or Ctrl) drag and two fingers lean it and turn it around.
 function setView(tilt,heading){
  view.tilt=Math.max(0,Math.min(MAX_TILT*D,tilt));view.heading=Math.atan2(Math.sin(heading),Math.cos(heading));
  check();redraw(place());changed();
 }
 function setHeight(value){times=value==null?null:Math.max(0,Math.min(30,Number(value)||0));if(times)last=times;check();redraw(place());changed();}
 const listeners=[];
 function changed(){for(const f of listeners)f();}
 // A poster is flat; the camera looks straight at it.
 const canTilt=()=>!!place()&&entry()?.key!=='country-typography';
 function check(){
  const g=scene(),on=canTilt();
  for(const s of [window.layer_countries_globe,window.layer_eez_globe])if(s){const next=s===g&&on?view:null;if((s.__rmTilt||null)!==next){s.__rmTilt=next;redraw(s);}}
  const f=flat();
  if(f){
   const many=wanted(),ready=many&&f._renderer.capabilities.isWebGL2?need():null,tilt=on?Math.min(view.tilt,MAX_FLAT*D):0;
   f._earthProjection.setRelief(tilt,on?view.heading:0,ready?{times:many,texture:ready,height}:null);
  }
 }
 let held=null,swallow=0;
 window.addEventListener('pointerdown',e=>{
  const g=canTilt()&&place();
  if(!g||e.pointerType==='touch'||!(e.button===2||e.button===0&&e.ctrlKey)||!g._container.contains(e.target)||e.target.closest('button,a,input,select,textarea,.mm-control,.rm-popup-docked'))return;
  e.stopImmediatePropagation();e.preventDefault();
  held={id:e.pointerId,x:e.clientX,y:e.clientY,tilt:view.tilt,heading:view.heading,moved:false};
 },true);
 window.addEventListener('pointermove',e=>{
  if(!held||held.id!==e.pointerId)return;
  e.stopImmediatePropagation();
  const dx=e.clientX-held.x,dy=e.clientY-held.y;if(!held.moved&&Math.hypot(dx,dy)<4)return;
  held.moved=true;setView(held.tilt-dy*.3*D,held.heading-dx*.3*D);
 },true);
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(held&&held.id===e.pointerId){if(held.moved)swallow=performance.now();held=null;e.stopImmediatePropagation();}},true);
 window.addEventListener('click',e=>{if(swallow&&performance.now()-swallow<60){e.stopImmediatePropagation();e.preventDefault();}},true);
 window.addEventListener('contextmenu',e=>{const g=canTilt()&&place();if(g&&g._container.contains(e.target))e.preventDefault();});
 function touch(g,[a,b]){
  if(g!==place()||!canTilt())return false;
  const y=(a.y+b.y)/2,x=(a.x+b.x)/2,d=Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  const f=g.__rmTwoFingers||(g.__rmTwoFingers={a:{...a},b:{...b},x,y,d,tilt:view.tilt,heading:view.heading,mode:''});
  if(!f.mode){
   const da=a.y-f.a.y,db=b.y-f.b.y;
   if(Math.abs(d/f.d-1)>.1)f.mode='zoom';
   else if(da*db>0&&Math.min(Math.abs(da),Math.abs(db))>8){f.mode='lean';f.x=x;f.y=y;}
   else return true;
  }
  if(f.mode!=='lean')return false;
  setView(f.tilt-(y-f.y)*.35*D,f.heading-(x-f.x)*.35*D);return true;
 }

 window.rmEarthMountains={
  render,hits,lift,pick,touch,leaning,check,
  onChange:f=>listeners.push(f),
  height:{available:()=>!!place()&&possible()&&place()._renderer.capabilities.isWebGL2,get:wanted,set:setHeight,toggle(){setHeight(wanted()?0:last||10);},max:30,unit:'×'},
  tilt:{available:canTilt,get:()=>Math.round(Math.min(view.tilt/D,scene()?MAX_TILT:MAX_FLAT)),set:v=>setView(Number(v)*D,Number(v)?view.heading:0),toggle(){if(view.tilt||view.heading)setView(0,0);else setView(45*D,0);},get max(){return scene()?MAX_TILT:MAX_FLAT;},unit:'°'}
 };
})();
