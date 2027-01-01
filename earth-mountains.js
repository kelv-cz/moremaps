/* 3D mountains and a leaning camera for the Earth globe, under every layer and base map.
   The flat globe is drawn into a picture first. A mesh of the land with real heights then
   wears that picture, so nothing else on the globe has to know about the mountains.
   Heights with the sea floor: scripts/build_physical_heights.py (ETOPO 2022, without ice) for the
   whole world and, from zoom 5.3, finer tiles for the land in view. 1x is the true scale. */
(function(){
 'use strict';
 const RADIUS=6371,STEP=.01,D=Math.PI/180,TOP=6.4,DEEP=8,GRID=96,MAX_TILES=44,MAX_TILT=90,PICTURE_TILT=50;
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
 // Zoom of the flat map with the same scale as the globe has in the middle.
 function zoomOf(g){return Math.log2(2*Math.PI*Math.cos(g._rotX)*Math.max(1,g._container.clientHeight)/(512*Math.tan(g._camera.fov*D/2)*Math.max(1e-7,g._camera.position.z-1)));}
 // Close to the ground tenfold mountains would stand behind the camera. They sink towards their true height.
 const ease=(many,zoom)=>many>1&&zoom>10?Math.max(1,many*2**(10-zoom)):many;
 const factor=()=>{const g=texture&&scene();return g?ease(wanted(),zoomOf(g))/RADIUS:0;};
 function redraw(g){if(g){g._dirty=true;g.__rmGlobeTilesDirty=true;g.__rmLabelFrameState=null;}}

 async function load(){
  const width=small()?2048:4096,height=width/2,count=width*height;
  const r=await fetch('/data/physical-heights-'+width+'.bin.gz?v=2');
  if(!r.ok||!r.body)throw Error('Missing heights');
  const bytes=new Uint8Array(await new Response(r.headers.get('Content-Encoding')==='gzip'?r.body:r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(bytes.length!==2*count)throw Error('Incomplete heights');
  const half=new Uint16Array(2400);steps=new Float32Array(65536);
  for(let i=0;i<2400;i++){half[i]=THREE.DataUtils.toHalfFloat((i-1200)*STEP);steps[half[i]]=(i-1200)*STEP;}
  const out=new Uint16Array(count),row=new Int16Array(width);
  for(let y=0,k=0;y<height;y++){
   let sum=0;
   for(let x=0;x<width;x++,k++){sum+=(bytes[k]|bytes[count+k]<<8)<<16>>16;out[k]=half[(row[x]+=sum)+1200];}
  }
  const t=new THREE.DataTexture(out,width,height,THREE.RedFormat,THREE.HalfFloatType);
  t.magFilter=t.minFilter=THREE.LinearFilter;t.wrapS=THREE.RepeatWrapping;t.generateMipmaps=false;t.needsUpdate=true;
  texture=t;
 }
 // Height in km, blended between the cells like in the picture.
 function coarse(lon,lat){
  const {data,width,height}=texture.image,x=((lon+180)/360%1+1)%1*width-.5,y=Math.max(0,Math.min(height-1,(90-lat)/180*height-.5));
  const x0=Math.floor(x),y0=Math.floor(y),u=x-x0,v=y-y0,y1=Math.min(height-1,y0+1),a=(x0+width)%width,b=(x0+1)%width;
  return (steps[data[y0*width+a]]*(1-u)+steps[data[y0*width+b]]*u)*(1-v)+(steps[data[y1*width+a]]*(1-u)+steps[data[y1*width+b]]*u)*v;
 }

 // ---- Finer heights around the middle of the view: a block of web mercator tiles in one picture.
 const TILE=256,FINEST=12,HOSTS=['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/','https://elevation-tiles-prod.s3.amazonaws.com/terrarium/'];
 const CREDIT='Heights: <a href="https://github.com/tilezen/joerd/blob/master/docs/attribution.md" target="_blank" rel="noopener">Terrain Tiles</a>';
 const tiles=new Map(),mercator=lat=>.5-Math.log(Math.tan(Math.PI/4+Math.max(-85.05,Math.min(85.05,lat))*D/2))/(2*Math.PI);
 let detail=null,target=null,waiting=0,reader=null,credited=false;
 function tile(z,x,y){
  const n=2**z,key=z+'/'+((x%n)+n)%n+'/'+y;let job=tiles.get(key);
  if(job){tiles.delete(key);tiles.set(key,job);return job;}
  job=(async()=>{
   const r=await fetch(HOSTS[(x+y)&1]+key+'.png');if(!r.ok)throw Error('Heights '+r.status);
   const image=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
   if(!reader){const c=document.createElement('canvas');c.width=c.height=TILE;reader=c.getContext('2d',{willReadFrequently:true});}
   reader.globalCompositeOperation='copy';reader.drawImage(image,0,0);image.close();
   const p=reader.getImageData(0,0,TILE,TILE).data,out=new Float32Array(TILE*TILE);
   for(let i=0,k=0;i<out.length;i++,k+=4)out[i]=(p[k]*256+p[k+1]+p[k+2]/256-32768)/1000;
   return out;
  })();
  job.catch(()=>tiles.delete(key));
  tiles.set(key,job);if(tiles.size>220)tiles.delete(tiles.keys().next().value);
  return job;
 }
 function showDetail(next){
  const old=detail;if(old===next)return;detail=next;old?.texture.dispose();
  if(!!next!==credited){credited=!!next;window.map?.attributionControl?.[credited?'addAttribution':'removeAttribution'](CREDIT);}
  check();redraw(place());
 }
 async function loadDetail(t){
  const list=[];for(let y=t.y0;y<t.y0+t.ny;y++)for(let x=t.x0;x<t.x0+t.nx;x++)list.push([x,y]);
  const parts=await Promise.all(list.map(([x,y])=>tile(t.z,x,y).catch(()=>null)));
  if(target!==t)return;
  if(parts.some(p=>!p))setTimeout(()=>{if(target===t){target=null;redraw(place());}},20000);
  if(!parts.some(p=>p))return;
  const w=t.nx*TILE,h=t.ny*TILE,n=2**t.z,data=new Float32Array(w*h);
  parts.forEach((p,i)=>{
   const [x,y]=list[i],at=(y-t.y0)*TILE*w+(x-t.x0)*TILE;
   for(let r=0;r<TILE;r++){
    if(p){data.set(p.subarray(r*TILE,(r+1)*TILE),at+r*w);continue;}
    const lat=Math.atan(Math.sinh(Math.PI*(1-2*(y+(r+.5)/TILE)/n)))/D;
    for(let c=0;c<TILE;c++)data[at+r*w+c]=coarse((x+(c+.5)/TILE)/n*360-180,lat);
   }
  });
  // Not every phone can blend whole numbers of 32 bits.
  const full=!small()&&!!place()?._renderer.getContext().getExtension('OES_texture_float_linear');
  const map=new THREE.DataTexture(full?data:Uint16Array.from(data,v=>THREE.DataUtils.toHalfFloat(v)),w,h,THREE.RedFormat,full?THREE.FloatType:THREE.HalfFloatType);
  map.magFilter=map.minFilter=THREE.LinearFilter;map.generateMipmaps=false;map.needsUpdate=true;
  showDetail({texture:map,data,w,h,z:t.z,box:new THREE.Vector4(((t.x0/n)%1+1)%1,t.y0/n,n/t.nx,n/t.ny),step:new THREE.Vector3(1/w,1/h,4*Math.PI/(n*TILE))});
 }
 // Called for every drawn view: its middle, zoom and size in pixels.
 function follow(zoom,lon,y,w,h){
  const z=Math.min(FINEST,Math.floor(zoom-.3)),lat=Math.atan(Math.sinh(Math.PI*(1-2*y)))/D;
  // The tiles have the ice of Greenland and Antarctica, the map of the world has the land under it.
  const ice=lat<-60||lat>59.5&&lon>-73&&lon<(lat>69?-11:-26);
  if(z<5||ice){target=null;clearTimeout(waiting);if(detail)setTimeout(()=>{if(!target)showDetail(null);});return;}
  const n=2**z,f=2**(z-zoom)/TILE,cx=(lon/360+.5)*n,cy=y*n,hx=Math.min(4.4,w*f/2),hy=Math.min(4.4,h*f/2),clip=v=>Math.max(0,Math.min(n-1,Math.floor(v)));
  if(target&&target.z===z&&target.x0<=Math.floor(cx-hx)&&target.x0+target.nx>Math.floor(cx+hx)&&target.y0<=clip(cy-hy)&&target.y0+target.ny>clip(cy+hy))return;
  const x0=Math.floor(cx-hx-.3),y0=clip(cy-hy-.3),t=target={z,x0,y0,nx:Math.floor(cx+hx+.3)-x0+1,ny:clip(cy+hy+.3)-y0+1};
  clearTimeout(waiting);waiting=setTimeout(()=>{if(target===t)loadDetail(t).catch(e=>console.warn(e));},140);
 }
 function height(lon,lat){
  const h=coarse(lon,lat);if(!detail)return h;
  const b=detail.box,u=((((lon/360+.5-b.x)%1)+1)%1)*b.z,v=(mercator(lat)-b.y)*b.w,e=Math.min(u,1-u,v,1-v);if(!(e>0))return h;
  const {data,w,h:rows}=detail,x=Math.max(0,Math.min(w-1.001,u*w-.5)),y=Math.max(0,Math.min(rows-1.001,v*rows-.5)),i=Math.floor(x),j=Math.floor(y),p=x-i,q=y-j,k=j*w+i;
  const fine=(data[k]*(1-p)+data[k+1]*p)*(1-q)+(data[k+w]*(1-p)+data[k+w+1]*p)*q,s=Math.min(1,e/.05);
  return h+(fine-h)*s*s*(3-2*s);
 }
 // Names and points drawn over the globe are lifted with the land.
 function lift(lon,lat){const k=factor();return k?1+k*height(lon,lat):1;}

 // Places (0-1 from the west, 0-1 from the south) under a net of points on the screen.
 function hits(g){
  const out=[],cam=g._camera,inv=new THREE.Matrix4().copy(g._group.matrixWorld).invert(),o=new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv),v=new THREE.Vector3(),n=44;
  const k0=factor(),radii=k0?[1-k0*DEEP,1+k0*TOP]:[1],oo=o.lengthSq();
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
   v.set(2.04*i/n-1.02,2.04*j/n-1.02,.5).unproject(cam).applyMatrix4(inv).sub(o).normalize();
   // All places that the sight line passes between the highest tops and the sea.
   const b=o.dot(v),top=radii[radii.length-1],q=b*b-oo+top*top;if(q<0)continue;
   const sea=b*b-oo+radii[0]**2,root=Math.sqrt(q),from=Math.max(0,-b-root),to=sea>=0&&-b-Math.sqrt(sea)>=0?-b-Math.sqrt(sea):radii.length>1?-b+root:-1;
   if(to<0)continue;
   const parts=radii.length>1?Math.max(1,Math.min(14,Math.ceil((to-from)/.012))):0;
   for(let k=0;k<=parts;k++){
    const s=parts?from+(to-from)*k/parts:to,x=o.x+s*v.x,y=o.y+s*v.y,z=o.z+s*v.z;
    out.push(((Math.atan2(z,-x)/(2*Math.PI))%1+1)%1,Math.asin(Math.max(-1,Math.min(1,y/Math.hypot(x,y,z))))/Math.PI+.5);
   }
  }
  return out;
 }
 // How far the leaning camera has to move: up to the land it looks at, and above the land under it.
 function stand(g,tilt,turn,distance){
  const k=g===scene()?factor():0,lat=g._rotX/D,lon=-g._rotY/D-90,rise=k?k*height(lon,lat)*Math.sin(tilt):0;
  const r=(distance-1)*Math.sin(tilt),c=new THREE.Vector3(Math.sin(turn)*r,-Math.cos(turn)*r,1+rise+(distance-1)*Math.cos(tilt)),far=c.length();
  let ground=0;
  if(k){
   const q=c.clone().applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(g._rotX,g._rotY,0)).invert()).normalize();
   const x=Math.atan2(q.z,-q.x)/D-180,y=Math.asin(Math.max(-1,Math.min(1,q.y)))/D;
   for(const [a,b] of [[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]])ground=Math.max(ground,height(x+a,Math.max(-89,Math.min(89,y+b))));
  }
  const need=1+k*ground+.004-far;
  if(need>0)c.multiplyScalar(need/far);else c.set(0,0,0);
  return [c.x,c.y,c.z+rise];
 }
 const leaning=g=>!!g?.__rmTilt&&!!(g.__rmTilt.tilt||g.__rmTilt.heading);

 // First point of the land under the pointer. Origin and direction are in the globe's own space.
 function pick(o,v){
  const k=factor();if(!k)return null;
  const b=o.dot(v),oo=o.lengthSq(),top=1+k*TOP,q=b*b-oo+top*top;if(q<0)return null;
  const from=Math.max(0,-b-Math.sqrt(q)),low=1-k*11,floor=b*b-oo+low*low,to=floor>=0?-b-Math.sqrt(floor):-b+Math.sqrt(q),p=new THREE.Vector3();
  const below=s=>{p.copy(v).multiplyScalar(s).add(o);const r=p.length();return r<=1+k*height(Math.atan2(p.z,-p.x)/D-180,Math.asin(Math.max(-1,Math.min(1,p.y/r)))/D);};
  let a=from;
  for(let i=1;i<=160;i++){
   const s=from+(to-from)*i/160;
   if(below(s)||i===160&&floor>=0){let lo=a,hi=s;for(let j=0;j<14;j++){const m=(lo+hi)/2;if(below(m))hi=m;else lo=m;}below(hi);return p.normalize();}
   a=s;
  }
  return null;
 }

 function useDetail(u,d){u.detailMap.value=d?.texture||null;if(d){u.detailBox.value.copy(d.box);u.detailStep.value.copy(d.step);}else u.detailBox.value.set(0,0,0,0);}
 function stageFor(g){
  let st=stages.get(g);if(st&&st.renderer===g._renderer)return st;
  const quad=new THREE.BufferGeometry();quad.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
  const uniforms={flat:{value:null},heightMap:{value:texture},heightScale:{value:0},texel:{value:new THREE.Vector2(1/texture.image.width,1/texture.image.height)},detailMap:{value:null},detailBox:{value:new THREE.Vector4()},detailStep:{value:new THREE.Vector3()},
   part:{value:new THREE.Vector4(0,0,1,1)},flatView:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()}};
  const back=new THREE.Mesh(quad,new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,
   vertexShader:'uniform vec4 part;varying vec2 at;void main(){at=part.xy+part.zw*(position.xy*.5+.5);gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'uniform sampler2D flat_;varying vec2 at;void main(){gl_FragColor=texture2D(flat_,at);}'.replace(/flat_/g,'flat')}));
  const plane=new THREE.PlaneGeometry(1,1,GRID,GRID),geo=new THREE.InstancedBufferGeometry();
  geo.setIndex(plane.index);geo.setAttribute('position',plane.attributes.position);geo.setAttribute('uv',plane.attributes.uv);
  const place=new THREE.InstancedBufferAttribute(new Float32Array(MAX_TILES*4),4);geo.setAttribute('place',place);geo.instanceCount=0;
  const land=new THREE.Mesh(geo,new THREE.ShaderMaterial({uniforms,blending:THREE.NoBlending,
   vertexShader:window.rmEarthProjection.relief+`uniform float heightScale;uniform mat4 flatView;uniform vec3 eye;attribute vec4 place;varying vec2 at;varying vec4 flatAt;
    void main(){
     at=place.xy+uv*place.zw;
     float lon=at.x*6.28318531,lat=(.5-at.y)*3.14159265;
     vec3 q=vec3(-cos(lon)*cos(lat),sin(lat),sin(lon)*cos(lat));
     // Land behind the horizon borrows the picture of the horizon in front of it.
     vec3 base=q;float far=length(eye),edge=1.002/far;vec3 up=eye/far;float c=dot(q,up);
     if(c<edge)base=up*edge+normalize(q-up*c)*sqrt(max(0.,1.-edge*edge));
     flatAt=flatView*vec4(base,1.);
     gl_Position=projectionMatrix*modelViewMatrix*vec4(q*(1.+heightScale*landHeight(at,mercator(at.y))),1.);
    }`,
   fragmentShader:window.rmEarthProjection.relief+`uniform sampler2D flat;uniform float heightScale;varying vec2 at;varying vec4 flatAt;
    void main(){
     vec4 colour=texture2D(flat,flatAt.xy/flatAt.w*.5+.5);
     gl_FragColor=vec4(colour.rgb*landLight(at,mercator(at.y),heightScale),colour.a);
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
  const level=n=>Math.max(4,Math.floor(2**(Math.floor(4*Math.log2(n))/4))),found=st.found=hits(g);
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
  follow(zoomOf(g),((-g._rotY/D-90+180)%360+360)%360-180,mercator(g._rotX/D),g._container.clientWidth,height*(view.tilt?1.5:1));
  const st=stageFor(g),width=Math.max(1,g._container.clientWidth),density=r.getPixelRatio();
  // The picture is taken by a camera of its own. It leans like the real one, but never so
  // far that the land would be squeezed into a strip.
  const tilt=window.rmEarthGlobeTiltNow?.(g)||0,own=tilt>PICTURE_TILT*D,u=st.uniforms;
  const cam=st.camera||(st.camera=new THREE.PerspectiveCamera());
  cam.matrixAutoUpdate=false;cam.near=.01;cam.far=c.far;cam.fov=c.fov;cam.aspect=c.aspect;cam.view=c.view&&c.view.enabled?{...c.view}:null;
  if(own){
   const turn=view.heading+c.rotation.z;
   cam.matrix.makeTranslation(0,0,1).multiply(new THREE.Matrix4().makeRotationZ(turn)).multiply(new THREE.Matrix4().makeRotationX(PICTURE_TILT*D)).multiply(new THREE.Matrix4().makeTranslation(0,0,c.position.z-1));
  }else cam.matrix.copy(c.matrixWorld);
  cam.updateProjectionMatrix();cam.updateMatrixWorld(true);cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  chooseTiles(g,st);
  // Cut the picture around the land in view, in the coordinates of the screen (-1 to 1).
  const eye=u.eye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(new THREE.Matrix4().copy(g._group.matrixWorld).invert());
  let left=own?9:-1,right=own?-9:1,low=own?9:-1,high=own?-9:1;
  if(tilt){
   const m=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(g._group.matrixWorld),q=new THREE.Vector4(),n=st.found;
   for(let i=0;i<n.length;i+=2){
    const lon=n[i]*2*Math.PI,lat=(n[i+1]-.5)*Math.PI,x=-Math.cos(lon)*Math.cos(lat),y=Math.sin(lat),z=Math.sin(lon)*Math.cos(lat);
    if(x*eye.x+y*eye.y+z*eye.z<1)continue;
    q.set(x,y,z,1).applyMatrix4(m);if(q.w<=0)continue;
    left=Math.min(left,q.x/q.w);right=Math.max(right,q.x/q.w);low=Math.min(low,q.y/q.w);high=Math.max(high,q.y/q.w);
   }
   left=Math.max(-4,left-.06);right=Math.min(4,right+.06);low=Math.max(-5,low-.06);high=Math.min(3,high+.06);
   if(!(right>left&&high>low)){left=low=-1;right=high=1;}
  }
  const v=cam.view||{fullWidth:width,fullHeight:height,offsetX:0,offsetY:0,width,height},cw=v.width*(right-left)/2,ch=v.height*(high-low)/2;
  const scale=Math.min(density,4096/Math.max(cw,ch),Math.sqrt(12000000/(cw*ch))),w=Math.max(1,Math.round(cw*scale)),h=Math.max(1,Math.round(ch*scale));
  cam.setViewOffset(v.fullWidth,v.fullHeight,v.offsetX+v.width*(left+1)/2,v.offsetY+v.height*(1-high)/2,cw,ch);
  cam.updateMatrixWorld(true);cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  if(!st.target||st.target.width!==w||st.target.height!==h){
   st.target?.dispose();
   st.target=new THREE.WebGLMultisampleRenderTarget(w,h,{format:THREE.RGBAFormat,stencilBuffer:true,depthBuffer:true,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
   st.target.texture.encoding=r.outputEncoding;
  }
  // Lines keep their width in the cut picture too.
  const sized=[];g._scene.traverse(o=>{const size=o.material?.uniforms?.viewport?.value;if(size?.isVector2&&!sized.some(q=>q[0]===size))sized.push([size,size.x,size.y]);});
  const auto=r.autoClear;
  try{
   for(const [size] of sized)size.set(cw,ch);
   r.setRenderTarget(st.target);r.clear();r.render(g._scene,cam);
  }finally{
   r.setRenderTarget(null);for(const [size,x,y] of sized)size.set(x,y);
  }
  u.flatView.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).multiply(g._group.matrixWorld);
  u.flat.value=st.target.texture;u.heightScale.value=factor();useDetail(u,detail);
  u.part.value.set((-1-left)/(right-left),(-1-low)/(high-low),2/(right-left),2/(high-low));
  st.land.matrix.copy(g._group.matrixWorld);
  st.back.visible=!own;
  // The sky behind comes from the picture, or straight from the scene when the picture is taken from elsewhere.
  try{
   if(own){r.render(g._scene,c);r.autoClear=false;r.state.buffers.depth.setMask(true);r.clearDepth();}
   r.render(st.world,c);
  }finally{r.autoClear=auto;}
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
   const many=wanted(),ready=many&&f._renderer.capabilities.isWebGL2?need():null,tilt=on?view.tilt:0;
   f._earthProjection.setRelief(tilt,on?view.heading:0,ready?{times:many,ease,texture:ready,height,detail,follow,useDetail}:null);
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
  render,hits,lift,pick,touch,leaning,stand,check,
  onChange:f=>listeners.push(f),
  height:{available:()=>!!place()&&possible()&&place()._renderer.capabilities.isWebGL2,get:wanted,set:setHeight,toggle(){setHeight(wanted()?0:last||10);},max:30,unit:'×'},
  tilt:{available:canTilt,get:()=>Math.round(view.tilt/D),set:v=>setView(Number(v)*D,Number(v)?view.heading:0),toggle(){if(view.tilt||view.heading)setView(0,0);else setView(45*D,0);},max:MAX_TILT,unit:'°'}
 };
})();
