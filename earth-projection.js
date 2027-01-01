/* Earth only. Geographic state, paths and tiles remain in Web Mercator
   degrees (x east, z south). Only the display plane changes with zoom. */
(function(){
'use strict';
const D=Math.PI/180, k=2/Math.PI, clamp=x=>Math.max(-180,Math.min(180,x));
function weight(zoom){
  const u=Math.min(1,Math.max(0,(6-zoom)/3));
  return u*u*(3-2*u);
}
// Aitoff averaged with equirectangular at acos(2/pi), scaled uniformly
// to the same equatorial width as the source world.
function forward(x,z,t){
  if(!t)return {x,z};
  const l=x*D/2,b=Math.atan(Math.sinh(z*D)),c=Math.cos(b);
  const a=Math.acos(Math.min(1,c*Math.cos(l))),s=a<1e-7?1:a/Math.sin(a);
  return {x:x+t*((k*x+2*c*Math.sin(l)*s/D)/(1+k)-x),
          z:z+t*((b+Math.sin(b)*s)/(D*(1+k))-z)};
}
function inverse(x,z,t,limit=false){
  if(!t)return {x,z};
  let a=clamp(x),b=clamp(z);
  for(let i=0;i<14;i++){
    const q=forward(a,b,t),dx=x-q.x,dz=z-q.z;
    if(Math.max(Math.abs(dx),Math.abs(dz))<1e-7)return {x:a,z:b};
    const h=.0001,u=forward(a+h,b,t),v=forward(a,b+h,t);
    const A=u.x-q.x,B=v.x-q.x,C=u.z-q.z,E=v.z-q.z,det=A*E-B*C;
    const nx=clamp(a+h*(dx*E-dz*B)/det),nz=clamp(b+h*(dz*A-dx*C)/det);
    if(nx===a&&nz===b)break;
    a=nx;b=nz;
  }
  return limit?{x:a,z:b}:null;
}
// Also used by independent WebGL particle draws.
const shader=`
vec2 earthPlane(vec2 m,float t){
  if(t==0.)return m;
  float l=radians(m.x*.5), b=2.*atan(exp(radians(m.y)))-1.57079632679;
  float c=cos(b), a=acos(clamp(c*cos(l),-1.,1.)), s=a<.0001?1.:a/sin(a);
  vec2 w=vec2(.63661977237*m.x+degrees(2.*c*sin(l)*s),degrees(b+sin(b)*s))/1.63661977237;
  return mix(m,w,t);
}`;
// Heights of the 3D mountains in km: the whole world (equirectangular) and a finer block of web
// mercator around the view. at: 0-1 from the west and the north pole, y: the same row in mercator.
const relief=`
uniform sampler2D heightMap,detailMap;uniform vec4 detailBox;uniform vec3 detailStep;uniform vec2 texel;
float mercator(float v){return .5-log(tan(1.57079633-clamp(v,.014,.986)*1.57079633))*.15915494;}
vec3 detailAt(vec2 at,float y){
  if(detailBox.z<=0.)return vec3(0.);
  vec2 d=vec2(fract(at.x-detailBox.x),y-detailBox.y)*detailBox.zw;
  return vec3(d,smoothstep(0.,.05,min(min(d.x,1.-d.x),min(d.y,1.-d.y))));
}
float landHeight(vec2 at,float y){
  float h=texture2D(heightMap,at).r;vec3 d=detailAt(at,y);
  return d.z>0.?mix(h,texture2D(detailMap,d.xy).r,d.z):h;
}
// Light from the north-west, as on printed maps. k: exaggeration / radius of the Earth.
float landLight(vec2 at,float y,float k){
  float c=max(.05,sin(at.y*3.14159265));vec3 d=detailAt(at,y);vec2 s=vec2(0.);
  if(d.z<1.){
    vec2 a=vec2(texel.x,0.),b=vec2(0.,texel.y);
    s=vec2((texture2D(heightMap,at+a).r-texture2D(heightMap,at-a).r)/c,texture2D(heightMap,at-b).r-texture2D(heightMap,at+b).r)/(12.5663706*texel.x);
  }
  if(d.z>0.){
    vec2 a=vec2(detailStep.x,0.),b=vec2(0.,detailStep.y);
    s=mix(s,vec2(texture2D(detailMap,d.xy+a).r-texture2D(detailMap,d.xy-a).r,texture2D(detailMap,d.xy-b).r-texture2D(detailMap,d.xy+b).r)/(detailStep.z*c),d.z);
  }
  // Steep slopes keep their shades instead of turning all black or white.
  s*=k;s/=sqrt(1.+1.5*dot(s,s));
  return clamp(dot(normalize(vec3(-s,1.)),vec3(-.5,.5,.7071))/.7071,.35,1.4);
}`;
// Conservative source bounds. Project monotone quadrant cells, including
// cells intersecting the curved outline even when all screen corners miss.
const grid=[];
for(let z=-180;z<=180;z+=5)for(let x=-180;x<=180;x+=5){
  const q=forward(x,z,1);grid.push([x,z,q.x-x,q.z-z]);
}
// Precompute the unchanged cell extrema once. No approximation or LOD.
const cells=new Float64Array(72*72*6);
let cellCount=0;
for(let i=0;i<grid.length-74;i++){
  if(i%73===72)continue;
  const [x,z]=grid[i],q=grid[i],v=grid[i+1],s=grid[i+73],e=grid[i+74];
  cells.set([x,z,Math.min(q[2],s[2]),Math.max(v[2],e[2]),Math.min(q[3],v[3]),Math.max(s[3],e[3])],cellCount);
  cellCount+=6;
}
// Conservative row envelopes for the same 5 degree cells, valid for every blend.
const rows=[];
for(let start=0;start<cellCount;start+=72*6){
  let low=Infinity,high=-Infinity;
  for(let i=start;i<start+72*6;i+=6){
    low=Math.min(low,cells[i+4]);high=Math.max(high,cells[i+5]);
  }
  rows.push({start,z:cells[start+1],low,high});
}
function bounds(c,t,w,h,p){
  let l=180,r=-180,u=180,b=-180;
  const dx=w/(2*p),dz=h/(2*p),east=c.x+dx,west=c.x-dx,south=c.z+dz,north=c.z-dz;
  for(const row of rows){
    if(row.z+t*row.low>south||row.z+5+t*row.high<north)continue;
    for(let i=row.start;i<row.start+72*6;i+=6){
    const x=cells[i],z=cells[i+1];
    if(x+t*cells[i+2]>east||x+5+t*cells[i+3]<west||
       z+t*cells[i+4]>south||z+5+t*cells[i+5]<north)continue;
    l=Math.min(l,x);r=Math.max(r,x+5);u=Math.min(u,z);b=Math.max(b,z+5);
  }
  }
  l=clamp(l-1);r=clamp(r+1);u=clamp(u-1);b=clamp(b+1);
  const width=r-l,height=b-u;
  return {x:(l+r)/2,z:(u+b)/2,width,height,w:width*p,h:height*p};
}
function create(scene){
  let cached,mainPass,overlayPass,overlay,target,cam;
  // Wait this long after the last camera change before repainting exactly.
  const SETTLE=180;
  let movedAt=-Infinity;
  const moving=()=>performance.now()-movedAt<SETTLE;
  const ocean=new THREE.Color();
  let mainLost=false,overlayLost=false;
  // Three resets its GPU state on restore. The old framebuffer's disposal
  // callbacks still refer to the lost context, so never resize/reuse it.
  const canvas=scene._renderer?.domElement;
  let revision=0,angle=0,cos=1,sin=0;
  // The map can lean back and turn, and wear real heights (rmEarthMountains). The leaning
  // camera looks at the middle of the map from FOCUS screen heights away.
  const FOCUS=.5/Math.tan(19*D),TOP=6.4,GRID=Math.min(window.screen.width,window.screen.height)<700?320:512;
  let bearing=0,turnBy=0,lean=0,leanCos=1,leanSin=0,times=0,heights=null;
  function turned(){
    angle=bearing+turnBy;cos=Math.cos(angle*D);sin=Math.sin(angle*D);
    cached=null;revision++;movedAt=performance.now();scene._dirty=true;
  }
  function setBearing(degrees){
    if(bearing===degrees)return;
    bearing=degrees;turned();
  }
  // tilt and heading in radians; lift: {times, texture, height(lon,lat) in km} or null.
  function setRelief(tilt,heading,lift){
    const turn=-heading/D,amount=lift?lift.times:0;
    if(tilt===lean&&turn===turnBy&&amount===times&&(lift?.texture||null)===(heights?.texture||null)&&(lift?.detail||null)===(heights?.detail||null))return;
    lean=tilt;leanCos=Math.cos(tilt);leanSin=Math.sin(tilt);turnBy=turn;times=amount;heights=lift;
    turned();
  }
  // Pixels per kilometre of height.
  const many=p=>heights?.ease?heights.ease(times,Math.log2(p*360/256)):times,rise=p=>many(p)*p/111.32;
  // The map ends in haze at FAR camera distances; further land would only blur the near one.
  const FAR=3;
  // The camera looks at the top of the land in the middle and keeps above the land under it.
  function rises(v){
    if(!lean&&!times)return 0;
    const f=v.h*FOCUS,under=(a,b)=>{const q=times&&heights?plane(a,b,v):null;return q?groundAt(q.x,q.z,v):0;},back=f*leanSin;
    // From straight above the distance changes only close to the ground.
    if(!lean)return under(0,0)*Math.max(0,Math.min(1,(v.zoom-8)/2));
    const land=Math.max(under(0,back),under(0,back*.8),under(-f*.15,back),under(f*.15,back));
    return Math.max(under(0,0)*leanSin,land+f*.05-f*leanCos);
  }
  // Point of the turned plane (pixels right and down of the middle) with a height to the screen and back.
  function tilted(a,b,h,v){
    h-=v.rise||0;
    const f=v.h*FOCUS,depth=Math.max(f*.02,f-b*leanSin-h*leanCos);
    return {x:a*f/depth,y:(b*leanCos-h*leanSin)*f/depth};
  }
  function level(x,y,h,v){
    h-=v.rise||0;
    const f=v.h*FOCUS,low=f*leanCos+y*leanSin,end=leanSin?(f-FAR*f-h*leanCos)/leanSin:-Infinity;
    let b=low>1e-6?(y*(f-h*leanCos)+f*h*leanSin)/low:-Infinity;
    // The horizon and everything behind the haze.
    if(!(b>end)||b>f*4)return {a:x*(b>f*4?.05:FAR),b:b>f*4?f*leanSin:end,beyond:true};
    return {a:x*(f-b*leanSin-h*leanCos)/f,b};
  }
  function invalidate(){
    revision++;
    rasters.forEach(drop);rasters.clear();
    scene._dirty=true;
    scene._earthVectorFrame=null;
    scene._flagPaintCache=null;
  }
  // Drop stale GPU objects without invoking their disposal callbacks on a
  // restored context. Each renderer owns its own projection pass.
  function lost(e){
    e?.preventDefault();
    mainLost=true;target=null;mainPass=null;cam=null;
  }
  function restored(){
    mainLost=false;
    if(scene._vectorTexture)scene._vectorTexture.needsUpdate=true;
    invalidate();
  }
  function lostOverlay(e){
    e?.preventDefault();
    overlayLost=true;overlayPass=null;rasters.forEach(e=>{e.texture=null;});
  }
  function restoredOverlay(){
    overlayLost=false;invalidate();
  }
  canvas?.addEventListener('webglcontextlost',lost);
  canvas?.addEventListener('webglcontextrestored',restored);
  function normalize(){
    const c=scene._flatCenter;
    if(Math.abs(c.x)>180)c.x=((c.x+180)%360+360)%360-180;
    c.z=clamp(c.z);
  }
  function view(){
    const w=scene._container.clientWidth,h=scene._container.clientHeight,
      zoom=scene._flatZoom,{x,z}=scene._flatCenter;
    if(cached&&cached.x===x&&cached.z===z&&cached.zoom===zoom&&cached.w===w&&cached.h===h)return cached;
    const p=scene._ppu(),t=weight(zoom),c=forward(x,z,t);
    // Cover the corners of the turned viewport without changing the map scale.
    let sw=Math.abs(cos)*w+Math.abs(sin)*h,sh=Math.abs(sin)*w+Math.abs(cos)*h,mid=c;
    const up=rises({h,p,t,c,zoom});
    if(lean||times){
      // The leaning camera sees a wedge: take the box around its corners, with room for mountains.
      let l=Infinity,r=-Infinity,u=Infinity,d=-Infinity;const room=rise(p)*TOP,sea=seaFloor(x,z,1.2*Math.max(w,h)/p)*rise(p);
      for(const X of [-w/2,w/2])for(const Y of [-h/2,h/2])for(const H of [sea,room]){
        const q=level(X,Y,H,{h,rise:up}),A=cos*q.a+sin*q.b,B=cos*q.b-sin*q.a;
        l=Math.min(l,A);r=Math.max(r,A);u=Math.min(u,B);d=Math.max(d,B);
      }
      mid={x:c.x+(l+r)/2/p,z:c.z+(u+d)/2/p};sw=r-l;sh=d-u;
    }
    const source=t?bounds(mid,t,sw,sh,p):angle||lean||times?{x:mid.x,z:mid.z,width:sw/p,height:sh/p,w:sw,h:sh}:null;
    const ratio=source?Math.min(devicePixelRatio||1,2,4096/Math.max(source.w,source.h),Math.sqrt((lean?8000000:6000000)/(source.w*source.h))):1;
    if(cached&&(cached.x!==x||cached.z!==z||cached.zoom!==zoom))movedAt=performance.now();
    return cached={x,z,w,h,p,t,c,zoom,source,ratio,rise:up};
  }
  // Lowest land or sea floor around a place, in km.
  function seaFloor(x,z,size){
    let low=0;if(!times||!heights)return low;
    for(let j=-5;j<=5;j++)for(let i=-5;i<=5;i++)low=Math.min(low,heights.height(x+i*size/5,Math.atan(Math.sinh(-clamp(z+j*size/5)*D))/D));
    return low*1.1;
  }
  function screen(x,z,v=view()){
    const q=forward(x,z,v.t);
    const a=(q.x-v.c.x)*v.p,b=(q.z-v.c.z)*v.p;
    if(!lean&&!times)return {x:v.w/2+cos*a-sin*b,y:v.h/2+sin*a+cos*b};
    const s=tilted(cos*a-sin*b,sin*a+cos*b,groundAt(x,z,v),v);
    return {x:v.w/2+s.x,y:v.h/2+s.y};
  }
  function groundAt(x,z,v){return times&&heights?rise(v.p)*heights.height(x,Math.atan(Math.sinh(-z*D))/D):0;}
  function plane(a,b,v){return inverse(v.c.x+(cos*a+sin*b)/v.p,v.c.z+(cos*b-sin*a)/v.p,v.t);}
  function pick(x,y,v=view()){
    const a=x-v.w/2,b=y-v.h/2;
    if(!lean&&!times)return plane(a,b,v);
    const at=h=>{const q=level(a,b,h,v);return q.beyond?null:plane(q.a,q.b,v);};
    if(!times||!heights)return at(0);
    // First land that the line of sight meets on its way down.
    const deep=-11*rise(v.p),room=rise(v.p)*TOP-deep;let high=deep+room;
    for(let i=59;i>=0;i--){
      let low=deep+room*i/60,q=at(low);
      if(i&&(!q||groundAt(q.x,q.z,v)<low)){high=low;continue;}
      for(let j=0;j<8;j++){const m=(low+high)/2,s=at(m);if(s&&groundAt(s.x,s.z,v)>=m){low=m;q=s;}else high=m;}
      return q;
    }
  }
  function center(x,z,dx,dy,zoom,onMap){
    const t=weight(zoom);
    if(t&&Math.abs(x)>180)x=((x+180)%360+360)%360-180;
    const q=forward(x,z,t),p=256*2**zoom/360;
    // The offset is given on the screen; a leaning map needs it on the map.
    if(lean&&!onMap){const s=level(dx,dy,0,view());dx=s.a;dy=s.b;}
    return inverse(q.x-(cos*dx+sin*dy)/p,q.z-(cos*dy-sin*dx)/p,t,true);
  }
  function pan(dx,dy){
    const c=scene._flatCenter,q=center(c.x,c.z,dx,dy/Math.max(.35,leanCos),scene._flatZoom,true);
    c.set(q.x,0,q.z);scene._dirty=true;
  }
  function zoomAt(zoom,x,y){
    const v=view(),a=pick(x,y,v);
    if(a){const q=center(a.x,a.z,x-v.w/2,y-v.h/2,zoom);scene._flatCenter.set(q.x,0,q.z);}
    scene._flatZoom=zoom;if(zoom<6)normalize();scene._dirty=true;
  }
  // One continuous grid across tile boundaries. The GPU projects vertices
  // and samples the original composited map, preserving each source shader.
  function warp(renderer,map,v,s=v.source,fade=0,clear=false){
    const secondary=renderer===overlay;
    if((secondary?overlayLost:mainLost)||renderer.getContext().isContextLost())return;
    let pass=secondary?overlayPass:mainPass;
    if(!pass){
      const material=new THREE.ShaderMaterial({
        uniforms:{src:{value:null},rect:{value:new THREE.Vector4()},origin:{value:new THREE.Vector2()},scale:{value:new THREE.Vector2()},turn:{value:new THREE.Vector2()},blend:{value:0},fade:{value:0},ocean:{value:ocean},
          heightMap:{value:null},detailMap:{value:null},detailBox:{value:new THREE.Vector4()},detailStep:{value:new THREE.Vector3()},rise:{value:0},slope:{value:0},solid:{value:0},texel:{value:new THREE.Vector2(1,1)},lean:{value:new THREE.Vector4()}},
        blending:THREE.NoBlending,
        vertexShader:shader+relief+`
          uniform vec4 rect,lean;uniform vec2 origin,scale,turn;uniform float blend,rise;varying vec2 tex,place;varying float far;
          void main(){tex=uv;vec2 m=rect.xy+(uv-.5)*rect.zw;place=m;
          vec2 q=mat2(turn.x,turn.y,-turn.y,turn.x)*(earthPlane(m,blend)-origin);
          float up=rise>0.?rise*landHeight(vec2(m.x/360.+.5,atan(exp(radians(m.y)))*.63661977),.5+m.y/360.):0.;
          // lean: cosine, sine, distance of the camera in degrees of the map, how far it was raised
          up-=lean.w;
          float depth=lean.z-q.y*lean.y-up*lean.x;
          gl_Position=vec4(vec2(q.x,q.y*lean.x-up*lean.y)*scale*lean.z,depth-lean.z*.04,depth);far=lean.y>0.?depth/lean.z:0.;}`,
        fragmentShader:relief+`uniform sampler2D src;uniform float fade,slope;uniform vec3 ocean;uniform float solid;varying vec2 tex,place;varying float far;
          void main(){if(far>3.)discard;vec4 c=texture2D(src,tex);
          if(slope>0.)c.rgb*=landLight(vec2(place.x/360.+.5,atan(exp(radians(place.y)))*.63661977),.5+place.y/360.,slope);
          if(fade>0.){
            float sea=smoothstep(0.,.03,c.b-c.g)*smoothstep(-.03,0.,c.g-c.r);
            float edge=180.-max(abs(place.x),abs(place.y));
            c.rgb=mix(c.rgb,ocean,sea*(1.-smoothstep(0.,fade,edge)));
          }
          // The far end dissolves: the map into the sea colour, layers into nothing.
          c=mix(c,vec4(ocean,1.)*solid,smoothstep(2.1,2.95,far));
          gl_FragColor=c;}`
      });
      pass=new THREE.Mesh(new THREE.PlaneGeometry(1,1,GRID,GRID),material);pass.frustumCulled=false;
      if(secondary)overlayPass=pass;else mainPass=pass;
    }
    const u=pass.material.uniforms;
    u.turn.value.set(cos,sin);u.src.value=map;u.rect.value.set(s.x,s.z,s.width,-s.height);u.origin.value.set(v.c.x,v.c.z);
    u.scale.value.set(2*v.p/v.w,-2*v.p/v.h);u.blend.value=v.t;u.fade.value=fade;
    const up=times&&heights?.texture;
    u.lean.value.set(leanCos,leanSin,v.h*FOCUS/v.p,(v.rise||0)/v.p);u.solid.value=secondary||clear?0:1;u.rise.value=up?rise(v.p)/v.p:0;u.slope.value=up?many(v.p)/6371:0;if(up)heights.useDetail(u,heights.detail);
    u.heightMap.value=up||null;if(up)u.texel.value.set(1/up.image.width,1/up.image.height);
    renderer.render(pass,scene._camera);
  }
  // Data layers that fill areas are canvases above this map. Night, clouds, rain and
  // temperature belong over the data, so they then go to one more canvas above it.
  let cover=null;
  const isLight=o=>o===scene._nightTiles?._group||o===scene._cloudMesh||/^rm-(weather|temperature)/.test(o.name);
  function covered(){return !!window.rmEarthDataFill?.();}
  function render(){
    const lights=covered()?scene._group.children.filter(o=>o.visible&&isLight(o)):[];
    if(!lights.length){cover?.remove();cover=null;renderMap();return;}
    const r=scene._renderer,source=r.domElement,rest=scene._group.children.filter(o=>o.visible&&!lights.includes(o));
    if(!cover?.isConnected){
      cover=document.createElement('canvas');cover.className='rm-earth-cover';cover.setAttribute('aria-hidden','true');
      cover.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none';scene._container.appendChild(cover);
    }
    try{
      for(const o of rest)o.visible=false;
      renderMap(true);
      if(cover.width!==source.width||cover.height!==source.height){cover.width=source.width;cover.height=source.height;}
      const ctx=cover.getContext('2d');ctx.globalCompositeOperation='copy';ctx.drawImage(source,0,0);
    }finally{for(const o of rest)o.visible=true;}
    try{for(const o of lights)o.visible=false;renderMap();}finally{for(const o of lights)o.visible=true;}
  }
  function renderMap(transparent=false){
    const v=view(),s=v.source,r=scene._renderer;
    if(mainLost||r.getContext().isContextLost())return;
    if(times&&heights){const a=Math.abs(cos),b=Math.abs(sin);heights.follow(v.zoom,((v.x+180)%360+360)%360-180,.5+v.z/360,a*v.w+b*v.h*1.2,(b*v.w+a*v.h)*(lean?1.5:1));}
    const base=scene._earthBase;
    // Missing tiles and the surround share the ocean colour, so the map has no edge.
    if(base){ocean.set(window.rmEarthOceanColor(base,v.zoom));r.setClearColor(ocean,transparent?0:1);}
    if(!s){
      if(target){target.dispose();target=null;}
      r.render(scene._scene,scene._camera);return;
    }
    if(!target)target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:THREE.LinearFilter});
    const tw=Math.max(1,Math.round(s.w*v.ratio)),th=Math.max(1,Math.round(s.h*v.ratio));
    if(target.width!==tw||target.height!==th)target.setSize(tw,th);
    if(mainLost||r.getContext().isContextLost()||!target)return;
    cam=cam||scene._camera.clone();
    cam.left=-s.width/2;cam.right=-cam.left;cam.top=s.height/2;cam.bottom=-cam.top;
    cam.position.set(s.x,500,s.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    r.setRenderTarget(target);
    try{r.render(scene._scene,cam);}finally{if(!mainLost&&!r.getContext().isContextLost())r.setRenderTarget(null);}
    if(mainLost||r.getContext().isContextLost()||!target)return;
    // Oceans with relief differ along the edge. Dissolve their last pixels.
    warp(r,target.texture,v,s,!transparent&&(base==='physical'||base==='photo')?90*Math.min(1,v.t*4)/v.p:0,transparent);
  }
  // Canvas-backed thematic fills use the same pass, with a transparent
  // destination. Text and interactive DOM symbols stay at screen resolution.
  function composite(ctx,e,v){
    if(!overlay){
      overlay=new THREE.WebGLRenderer({alpha:true,antialias:false});
      overlay.domElement.addEventListener('webglcontextlost',lostOverlay);
      overlay.domElement.addEventListener('webglcontextrestored',restoredOverlay);
    }
    if(overlayLost||overlay.getContext().isContextLost())return;
    if(!e.texture){e.texture=new THREE.Texture();e.texture.minFilter=THREE.LinearFilter;e.texture.generateMipmaps=false;
      e.texture.premultiplyAlpha=true;e.fresh=true;}
    const {width,height}=ctx.canvas;
    if(overlay.domElement.width!==width||overlay.domElement.height!==height)overlay.setSize(width,height,false);
    if(overlayLost||overlay.getContext().isContextLost()||!e.texture)return;
    e.texture.image=e.canvas;
    if(e.fresh)e.texture.needsUpdate=true;
    e.fresh=false;
    warp(overlay,e.texture,v,e.rect);
    if(overlayLost||overlay.getContext().isContextLost()||!e.texture)return;
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);ctx.drawImage(overlay.domElement,0,0);ctx.restore();
    e.texture.image=null;
    return true;
  }
  // One Mercator raster per layer canvas, shared by every Earth 2D layer.
  // While the camera moves, the GPU reprojects the existing raster. It is
  // painted again only when the view leaves it, its inputs change, or the
  // camera settles at another scale. No layer needs its own exception.
  const rasters=new Map();
  function drop(e){e.canvas.width=e.canvas.height=1;if(e.texture&&!overlayLost)e.texture.dispose();e.texture=null;}
  const same=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);
  const covers=(a,b)=>a.x-a.width/2<=b.x-b.width/2+1e-7&&a.x+a.width/2>=b.x+b.width/2-1e-7&&
    a.z-a.height/2<=b.z-b.height/2+1e-7&&a.z+a.height/2>=b.z+b.height/2-1e-7;
  // Extra margin so that a drag does not leave the raster at once. Zooming
  // out needs more. Stay inside the world and the shared pixel budget.
  function padded(s,v,ratio,out){
    const k=out?1.8:1.35;
    let l=s.x-s.width*k/2,r=s.x+s.width*k/2,u=s.z-s.height*k/2,b=s.z+s.height*k/2;
    if(v.t){l=Math.min(clamp(l),s.x-s.width/2);r=Math.max(clamp(r),s.x+s.width/2);u=Math.min(clamp(u),s.z-s.height/2);b=Math.max(clamp(b),s.z+s.height/2);}
    const width=r-l,height=b-u,w=width*v.p,h=height*v.p;
    return {rect:{x:(l+r)/2,z:(u+b)/2,width,height,w,h},ratio:Math.min(ratio,4096/Math.max(w,h),Math.sqrt(6000000/(w*h)))};
  }
  let direct;
  function paint(ctx,draw,inputs,software){
    const v=view(),active=moving(),canvas=ctx.canvas,needed=v.source||{x:v.x,z:v.z,width:v.w/v.p,height:v.h/v.p,w:v.w,h:v.h};
    const ratio=v.source?v.ratio:canvas.width/v.w;
    rasters.forEach((e,key)=>{if(key!==canvas&&!key.isConnected){drop(e);rasters.delete(key);}});
    let e=rasters.get(canvas);
    if(e?.ready&&same(e.inputs,inputs)&&covers(e.rect,needed)){
      const scale=v.p/e.p,exact=!!v.t&&Math.abs(scale-1)<1e-9&&e.ratio>=ratio*.999;
      if((exact||(active&&scale>.45&&scale<2.3))&&composite(ctx,e,v)){e.stale=!exact;return e.result;}
    }
    // Unprojected views are drawn directly, at exact screen resolution.
    if(!v.source&&!active){
      if(e)e.stale=false;
      if(!software)return draw(ctx,v.w,v.h,ratio,v.x,v.z);
      // Dense paths stay off the GPU here too; only the result goes there.
      direct=direct||document.createElement('canvas');
      if(direct.width!==canvas.width||direct.height!==canvas.height){direct.width=canvas.width;direct.height=canvas.height;}
      const dc=direct.getContext('2d',{willReadFrequently:true});
      dc.setTransform(1,0,0,1,0,0);dc.clearRect(0,0,canvas.width,canvas.height);
      const result=draw(dc,v.w,v.h,ratio,v.x,v.z);
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(direct,0,0);ctx.restore();
      return result;
    }
    if(!e)rasters.set(canvas,e={canvas:document.createElement('canvas')});
    // A settled view keeps full sharpness, so pad it only within the budget.
    let area=padded(needed,v,ratio,active&&e.ready&&v.p<e.p);
    if(!active&&area.ratio<ratio*.999)area={rect:needed,ratio};
    const s=area.rect;
    const sw=Math.max(1,Math.round(s.w*area.ratio)),sh=Math.max(1,Math.round(s.h*area.ratio));
    if(e.canvas.width!==sw||e.canvas.height!==sh){e.canvas.width=sw;e.canvas.height=sh;}
    // Like riverTile, rasterize dense paths in software. Chrome can lose
    // both GL contexts when tessellating these polygon fills on the GPU.
    // The projected texture is still sampled by the shared WebGL pass.
    const sc=e.canvas.getContext('2d',{willReadFrequently:true});
    e.ready=false;
    sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,sw,sh);
    Object.assign(e,{result:draw(sc,s.w,s.h,area.ratio,s.x,s.z),rect:s,ratio:area.ratio,p:v.p,inputs,fresh:true,ready:true,
      stale:!v.source||area.ratio<ratio*.999});
    composite(ctx,e,v);
    return e.result;
  }
  // A settled camera still shows a raster painted for another scale.
  const pending=ctx=>!!ctx&&!moving()&&!!rasters.get(ctx.canvas)?.stale;

  // Find the largest restorable tenth of a level whose projected extent fits.
  function fit(points,area,min,max){
    const v=view(),samples=points.map(([x,lat])=>{
      const z=-Math.asinh(Math.tan(Math.max(-85.05112878,Math.min(85.05112878,lat))*D))/D;
      const q=forward(x,z,1);return [x,z,q.x-x,q.z-z];
    });
    let lo=Math.ceil(min*10),hi=Math.floor(max*10),result;
    while(lo<=hi){
      const mid=(lo+hi)>>1,zoom=mid/10,p=256*2**zoom/360,t=weight(zoom);
      let l=Infinity,r=-Infinity,a=Infinity,b=-Infinity;
      for(const [x,z,dx,dz] of samples){
        const X=x+t*dx,Z=z+t*dz,u=cos*X-sin*Z,w=sin*X+cos*Z;
        l=Math.min(l,u);r=Math.max(r,u);a=Math.min(a,w);b=Math.max(b,w);
      }
      const U=(l+r)/2-(area.cx-v.w/2)/p,V=(a+b)/2-(area.cy-v.h/2)/p;
      const c=inverse(cos*U+sin*V,cos*V-sin*U,t,true);
      if(mid===Math.ceil(min*10)||((r-l)*p<=area.width&&(b-a)*p<=area.height)){
        result={zoom,x:c.x,y:c.z};lo=mid+1;
      }else hi=mid-1;
    }
    return result;
  }
  function dispose(){
    cover?.remove();cover=null;
    canvas?.removeEventListener('webglcontextlost',lost);
    canvas?.removeEventListener('webglcontextrestored',restored);
    overlay?.domElement.removeEventListener('webglcontextlost',lostOverlay);
    overlay?.domElement.removeEventListener('webglcontextrestored',restoredOverlay);
    if(!mainLost&&!scene._renderer?.getContext().isContextLost()){target?.dispose();mainPass?.geometry.dispose();mainPass?.material.dispose();}
    if(overlay&&!overlayLost&&!overlay.getContext().isContextLost()){overlayPass?.geometry.dispose();overlayPass?.material.dispose();}
    rasters.forEach(drop);rasters.clear();
    overlay?.dispose();overlay?.forceContextLoss();
  }
  return {get revision(){return revision;},get leaning(){return lean;},
    // The same lean and turn for canvases that draw the plain flat view.
    css:()=>lean||angle?'perspective('+scene._container.clientHeight*FOCUS+'px) rotateX('+lean/D+'deg) rotateZ('+angle+'deg)':'',setBearing,setRelief,normalize,fit,view,screen,pick,center,pan,zoomAt,render,paint,padded:(rect,ratio,out)=>padded(rect,view(),ratio,out),pending,moving,dispose};
}
// Labels are HTML, which the browser lays out one by one. While the camera
// moves, each label is therefore drawn from its own small picture on one
// canvas. A settled view shows the original HTML again.
function labelPainter(layer){
  let canvas,ctx,active=false,dpr=1,idle=0;
  const painted=new Map();
  // All pictures share one sheet, so the GPU receives a single image.
  let sheet,pen,generation=0,sx=0,sy=0,row=0,spare=false,full=false,stamp;
  function place(w,h){
    if(!sheet){sheet=document.createElement('canvas');pen=sheet.getContext('2d',{willReadFrequently:true});}
    if(!generation||sx+w>sheet.width&&sy+row+h>sheet.height||h>sheet.height-sy&&sx+w<=sheet.width){
      if(active)full=true;
      if(active||spare)return null;
      sheet.width=1024*Math.ceil(dpr);sheet.height=sheet.width+2048;generation++;sx=sy=row=0;
    }
    if(sx+w>sheet.width){sx=0;sy+=row;row=0;}
    const at={x:sx,y:sy};sx+=w;row=Math.max(row,h);return at;
  }
  const visible=c=>c&&c!=='transparent'&&!/,\s*0\)$/.test(c);
  // Line breaks as the browser made them, with the box of each line.
  function lines(node){
    const range=document.createRange(),text=node.data,out=[];
    let last=null;
    // A line can also break after a hyphen or a slash.
    for(const m of text.matchAll(/[^\s\-\u2010\u2013\u2014\/]*[\-\u2010\u2013\u2014\/]+|[^\s\-\u2010\u2013\u2014\/]+/g)){
      range.setStart(node,m.index);range.setEnd(node,m.index+m[0].length);
      const q=range.getBoundingClientRect();
      if(!q.width)continue;
      if(last&&Math.abs(q.top-last.top)<2){last.text+=text.slice(last.end,m.index).replace(/\s+/g,' ')+m[0];last.right=q.right;}
      else out.push(last={text:m[0],left:q.left,right:q.right,top:q.top,height:q.height});
      last.end=m.index+m[0].length;
    }
    return out;
  }
  function picture(el){
    const key=[dpr,el.className,el.textContent,el.querySelector('.rm-city-label')?.style.cssText,el.querySelector('svg')?.style.width,el.querySelector('img')?.style.height,el.querySelector('img')?.src].join('|');
    const old=el.__rmLabelPicture;
    if(old?.key===key&&old.sheet===sheet&&old.generation===generation)return old;
    const base=el.getBoundingClientRect();
    // Labels another layer hides need no work until the view settles.
    if(!base.width)return {};
    const cx=base.left+base.width/2,cy=base.top+base.height/2,parts=[];
    let l=base.left,t=base.top,r=base.right,b=base.bottom;
    const grow=(q,m)=>{l=Math.min(l,q.left-m);t=Math.min(t,q.top-m);r=Math.max(r,q.right+m);b=Math.max(b,q.top+(q.height??0)+m);};
    for(const img of el.querySelectorAll('img')){
      if(!img.complete||!img.naturalWidth)return null;
      const q=img.getBoundingClientRect(),s=getComputedStyle(el);
      grow(q,8);
      parts.push(p=>{
        // A canvas filter works on the whole canvas, so give it a small one.
        // Its lengths are picture pixels, while CSS uses page pixels.
        const w=Math.ceil((q.width+16)*dpr),h=Math.ceil((q.height+16)*dpr);
        stamp=stamp||document.createElement('canvas');stamp.width=w;stamp.height=h;
        const c=stamp.getContext('2d',{willReadFrequently:true});
        if('filter' in c&&s.filter!=='none')c.filter=s.filter.replace(/(-?[\d.]+)px/g,(_,n)=>n*dpr+'px');
        c.drawImage(img,8*dpr,8*dpr,q.width*dpr,q.height*dpr);
        p.save();p.globalAlpha=+s.opacity||1;p.drawImage(stamp,q.left-8,q.top-8,w/dpr,h/dpr);p.restore();
      });
    }
    for(const svg of el.querySelectorAll('svg')){
      const box=svg.getBoundingClientRect(),k=box.width/64;
      for(const c of svg.querySelectorAll('*')){
        const s=getComputedStyle(c);if(s.display==='none')continue;
        if(c.tagName!=='circle')return null;
        const w=parseFloat(s.strokeWidth)*k||0,x=box.left+c.cx.baseVal.value*k,y=box.top+c.cy.baseVal.value*k,rad=c.r.baseVal.value*k;
        grow({left:x-rad,right:x+rad,top:y-rad,height:rad*2},w+1);
        parts.push(p=>{p.beginPath();p.arc(x,y,rad,0,7);if(s.fill!=='none'){p.fillStyle=s.fill;p.fill();}if(w&&s.stroke!=='none'){p.strokeStyle=s.stroke;p.lineWidth=w;p.stroke();}});
      }
    }
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
    for(let node;node=walker.nextNode();){
      const s=getComputedStyle(node.parentElement);if(s.visibility==='hidden'||s.display==='none')continue;
      const stroke=parseFloat(s.webkitTextStrokeWidth)||0,shadows=[];
      if(s.textShadow!=='none')for(const m of s.textShadow.matchAll(/(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px/g))shadows.push([m[1],+m[2],+m[3]]);
      const font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');
      for(const line of lines(node)){
        grow(line,5+stroke);
        parts.push(p=>{
          p.font=font;p.textAlign='left';p.textBaseline='alphabetic';p.lineJoin='round';
          if('letterSpacing' in p)p.letterSpacing=s.letterSpacing==='normal'?'0px':s.letterSpacing;
          const m=p.measureText(line.text),x=line.left,y=line.top+(line.height-m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)/2+m.fontBoundingBoxAscent;
          for(const [color,dx,dy] of shadows){p.fillStyle=color;p.fillText(line.text,x+dx,y+dy);}
          if(stroke&&visible(s.webkitTextStrokeColor)){p.strokeStyle=s.webkitTextStrokeColor;p.lineWidth=stroke;p.strokeText(line.text,x,y);}
          p.fillStyle=s.webkitTextFillColor||s.color;p.fillText(line.text,x,y);
        });
      }
    }
    if(!parts.length)return null;
    const w=Math.ceil((r-l)*dpr)+2,h=Math.ceil((b-t)*dpr)+2,at=place(w,h);if(!at)return null;
    pen.setTransform(dpr,0,0,dpr,at.x-l*dpr,at.y-t*dpr);
    parts.forEach(f=>f(pen));
    return el.__rmLabelPicture={key,sheet,generation,sx:at.x,sy:at.y,w,h,dx:l-cx,dy:t-cy};
  }
  return {
    get active(){return active;},
    has:el=>painted.has(el),
    // Prepare the pictures while nothing moves, so that a drag starts at once.
    // Hidden labels follow when asked for, in the room that is left. The work is
    // split so that it never holds up a frame.
    prepare(elements,hidden){
      clearTimeout(idle);
      let list,waiting,first=0;
      const run=()=>{
        if(active||!layer.isConnected)return;
        dpr=Math.min(devicePixelRatio||1,2);
        if(!list){list=elements();waiting=hidden?hidden():[];}
        const end=performance.now()+7;
        while(first<list.length&&performance.now()<end){const el=list[first++];if(el.isConnected)picture(el);}
        if(first>=list.length&&waiting.length){
          const some=waiting.splice(0,40).filter(el=>el.isConnected&&el.style.display==='none'&&!(el.__rmLabelPicture&&el.__rmLabelPicture.sheet===sheet&&el.__rmLabelPicture.generation===generation));
          for(const el of some)el.style.display='block';
          spare=true;
          try{for(const el of some)picture(el);}
          finally{spare=false;for(const el of some)el.style.display='none';}
        }
        if(first<list.length||waiting.length)idle=setTimeout(run,24);
      };
      idle=setTimeout(run,300);
    },
    // Call before any style is written in the frame.
    add(el){
      if(painted.has(el))return true;
      // No room left. The label stays HTML until the view settles.
      if(full)return false;
      dpr=Math.min(devicePixelRatio||1,2);
      const image=picture(el);if(!image)return false;
      painted.set(el,image);return true;
    },
    // A label that was hidden can use the picture made for it earlier.
    recall(el){
      const old=el.__rmLabelPicture;
      if(!old?.w||old.sheet!==sheet||old.generation!==generation)return false;
      painted.set(el,old);return true;
    },
    begin(w,h){
      if(!canvas){
        canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');
        canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:'+getComputedStyle(layer).zIndex;
        layer.after(canvas);ctx=canvas.getContext('2d');
      }
      const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
      if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
      else ctx.clearRect(0,0,cw,ch);
      for(const [el,s] of painted)if(s.w&&!el.__rmLabelHidden){el.__rmLabelHidden=true;el.style.setProperty('opacity','0','important');}
      active=true;
    },
    draw(el,x,y){const s=painted.get(el);if(s?.w)ctx.drawImage(sheet,s.sx,s.sy,s.w,s.h,Math.round((x+s.dx)*dpr),Math.round((y+s.dy)*dpr),s.w,s.h);},
    end(){
      full=false;if(!active)return;active=false;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      for(const el of painted.keys())if(el.__rmLabelHidden){el.__rmLabelHidden=false;el.style.removeProperty('opacity');}
      painted.clear();
    },
    dispose(){clearTimeout(idle);this.end();canvas?.remove();canvas=ctx=null;}
  };
}
window.rmEarthLabelPainter=labelPainter;
window.rmEarthProjection={create,forward,inverse,weight,shader,relief};
})();
