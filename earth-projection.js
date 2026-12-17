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
// Conservative source bounds. Project monotone quadrant cells, including
// cells intersecting the curved outline even when all screen corners miss.
const grid=[];
for(let z=-180;z<=180;z+=5)for(let x=-180;x<=180;x+=5){
  const q=forward(x,z,1);grid.push([x,z,q.x-x,q.z-z]);
}
function bounds(c,t,w,h,p){
  let l=180,r=-180,u=180,b=-180;
  const dx=w/(2*p),dz=h/(2*p);
  for(let i=0;i<grid.length-74;i++){
    if(i%73===72)continue;
    const [x,z]=grid[i],q=grid[i],v=grid[i+1],s=grid[i+73],e=grid[i+74];
      if(x+t*Math.min(q[2],s[2])>c.x+dx||x+5+t*Math.max(v[2],e[2])<c.x-dx||
         z+t*Math.min(q[3],v[3])>c.z+dz||z+5+t*Math.max(s[3],e[3])<c.z-dz)continue;
    l=Math.min(l,x);r=Math.max(r,x+5);u=Math.min(u,z);b=Math.max(b,z+5);
  }
  l=clamp(l-1);r=clamp(r+1);u=clamp(u-1);b=clamp(b+1);
  const width=r-l,height=b-u;
  return {x:(l+r)/2,z:(u+b)/2,width,height,w:width*p,h:height*p};
}
function create(scene){
  let cached,pass,overlay,target,cam,texture,fullGrid,fastGrid;
  let moving=false,settleTimer=0,logicalSize;
  // Three resets its GPU state on restore. The old framebuffer's disposal
  // callbacks still refer to the lost context, so never resize/reuse it.
  const canvas=scene._renderer?.domElement;
  let revision=0;
  function lost(){target=null;}
  function restored(){
    revision++;
    scene._dirty=true;
    scene._earthVectorFrame=null;
  }
  canvas?.addEventListener('webglcontextlost',lost);
  canvas?.addEventListener('webglcontextrestored',restored);
  function normalize(){
    const c=scene._flatCenter;
    if(Math.abs(c.x)>180)c.x=((c.x+180)%360+360)%360-180;
    c.z=clamp(c.z);
  }
  // Reduce raster/GPU work only during camera motion; restore original detail at rest.
  function motion(){
    moving=true;
    clearTimeout(settleTimer);
    settleTimer=setTimeout(()=>{
      settleTimer=0;moving=false;cached=null;revision++;
      scene._earthVectorFrame=null;scene._dirty=true;
    },160);
  }
  function view(){
    // Renderer size is stored by Three, not read from DOM after marker writes.
    const r=scene._renderer;
    const size=r?.getSize?r.getSize(logicalSize||(logicalSize=new THREE.Vector2())):null;
    const w=size?size.x:scene._container.clientWidth,h=size?size.y:scene._container.clientHeight,p=scene._ppu(),
      zoom=scene._flatZoom,{x,z}=scene._flatCenter;
    if(cached&&cached.x===x&&cached.z===z&&cached.zoom===zoom&&cached.w===w&&cached.h===h)return cached;
    const t=weight(zoom),c=forward(x,z,t);
    if(cached&&(t||cached.t)&&(cached.x!==x||cached.z!==z||cached.zoom!==zoom))motion();
    let source=t?(moving&&zoom<=4?{x:0,z:0,width:360,height:360,w:360*p,h:360*p}:bounds(c,t,w,h,p)):null;
    if(source&&moving&&zoom>4){
      const prev=cached&&cached.p===p&&cached.source;
      const l=source.x-source.width/2,r=source.x+source.width/2,u=source.z-source.height/2,b=source.z+source.height/2;
      if(prev&&l>=prev.x-prev.width/2-1e-8&&r<=prev.x+prev.width/2+1e-8&&u>=prev.z-prev.height/2-1e-8&&b<=prev.z+prev.height/2+1e-8)source=prev;
      else{
        const x0=clamp(l-source.width*.12),x1=clamp(r+source.width*.12),z0=clamp(u-source.height*.12),z1=clamp(b+source.height*.12);
        source={x:(x0+x1)/2,z:(z0+z1)/2,width:x1-x0,height:z1-z0,w:(x1-x0)*p,h:(z1-z0)*p};
      }
    }
    const ratio=source?Math.min(devicePixelRatio||1,moving?1:2,4096/Math.max(source.w,source.h),Math.sqrt((moving?1048576:6000000)/(source.w*source.h))):1;
    return cached={x,z,w,h,p,t,c,zoom,source,ratio,moving};
  }
  function screen(x,z,v=view()){
    const q=forward(x,z,v.t);
    return {x:v.w/2+(q.x-v.c.x)*v.p,y:v.h/2+(q.z-v.c.z)*v.p};
  }
  function pick(x,y,v=view()){
    return inverse(v.c.x+(x-v.w/2)/v.p,v.c.z+(y-v.h/2)/v.p,v.t);
  }
  function center(x,z,dx,dy,zoom){
    const t=weight(zoom);
    if(t&&Math.abs(x)>180)x=((x+180)%360+360)%360-180;
    const q=forward(x,z,t),p=256*2**zoom/360;
    return inverse(q.x-dx/p,q.z-dy/p,t,true);
  }
  function pan(dx,dy){
    const c=scene._flatCenter,q=center(c.x,c.z,dx,dy,scene._flatZoom);
    c.set(q.x,0,q.z);scene._dirty=true;
  }
  function zoomAt(zoom,x,y){
    const v=view(),a=pick(x,y,v);
    if(a){const q=center(a.x,a.z,x-v.w/2,y-v.h/2,zoom);scene._flatCenter.set(q.x,0,q.z);}
    scene._flatZoom=zoom;if(zoom<6)normalize();scene._dirty=true;
  }
  // One continuous grid across tile boundaries. The GPU projects vertices
  // and samples the original composited map, preserving each source shader.
  function warp(renderer,map,v){
    if(!pass){
      const material=new THREE.ShaderMaterial({
        uniforms:{src:{value:null},rect:{value:new THREE.Vector4()},origin:{value:new THREE.Vector2()},scale:{value:new THREE.Vector2()},blend:{value:0}},
        depthTest:false,depthWrite:false,
        vertexShader:shader+`
          uniform vec4 rect;uniform vec2 origin,scale;uniform float blend;varying vec2 tex;
          void main(){tex=uv;vec2 m=rect.xy+(uv-.5)*rect.zw;
          gl_Position=vec4((earthPlane(m,blend)-origin)*scale,0.,1.);}`,
        fragmentShader:'uniform sampler2D src;varying vec2 tex;void main(){gl_FragColor=texture2D(src,tex);}'
      });
      fullGrid=new THREE.PlaneGeometry(1,1,240,240);
      pass=new THREE.Mesh(fullGrid,material);pass.frustumCulled=false;
    }
    if(moving&&!fastGrid)fastGrid=new THREE.PlaneGeometry(1,1,120,120);
    pass.geometry=moving?fastGrid:fullGrid;
    const s=v.source,u=pass.material.uniforms;
    u.src.value=map;u.rect.value.set(s.x,s.z,s.width,-s.height);u.origin.value.set(v.c.x,v.c.z);
    u.scale.value.set(2*v.p/v.w,-2*v.p/v.h);u.blend.value=v.t;
    renderer.render(pass,scene._camera);
  }
  function render(){
    const v=view(),s=v.source,r=scene._renderer;
    if(r.getContext().isContextLost())return;
    if(!s){
      if(target){target.dispose();target=null;}
      r.render(scene._scene,scene._camera);return;
    }
    if(!target)target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,minFilter:THREE.LinearFilter});
    // Do not reallocate the framebuffer at each fractional zoom step.
    const tw=moving?1024:Math.max(1,Math.round(s.w*v.ratio)),th=moving?1024:Math.max(1,Math.round(s.h*v.ratio));
    if(target.width!==tw||target.height!==th)target.setSize(tw,th);
    cam=cam||scene._camera.clone();
    cam.left=-s.width/2;cam.right=-cam.left;cam.top=s.height/2;cam.bottom=-cam.top;
    cam.position.set(s.x,500,s.z);cam.updateProjectionMatrix();cam.updateMatrixWorld();
    r.setRenderTarget(target);
    try{r.render(scene._scene,cam);}finally{r.setRenderTarget(null);}
    const color=r.getClearColor(new THREE.Color()),alpha=r.getClearAlpha();
    r.setClearColor(0x071a2b,1);
    try{warp(r,target.texture,v);}finally{r.setClearColor(color,alpha);}
  }
  // Canvas-backed thematic fills use the same pass, with a transparent
  // destination. Text and interactive DOM symbols stay at screen resolution.
  function composite(ctx,image,v=view()){
    if(!overlay){
      overlay=new THREE.WebGLRenderer({alpha:true,antialias:false});
      overlay.domElement.addEventListener('webglcontextrestored',restored);
      texture=new THREE.Texture();texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;
      texture.premultiplyAlpha=true;
    }
    if(overlay.getContext().isContextLost())return;
    const {width,height}=ctx.canvas;
    const scale=moving?Math.min(1,Math.sqrt(1000000/Math.max(1,width*height))):1;
    const ow=Math.max(1,Math.round(width*scale)),oh=Math.max(1,Math.round(height*scale));
    if(overlay.domElement.width!==ow||overlay.domElement.height!==oh)overlay.setSize(ow,oh,false);
    texture.image=image;texture.needsUpdate=true;warp(overlay,texture,v);
    ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);ctx.drawImage(overlay.domElement,0,0,width,height);ctx.restore();
    texture.image=null;
  }
  let scratch;
  function paint(ctx,draw){
    const v=view(),s=v.source;
    if(!s)return draw(ctx,v.w,v.h,ctx.canvas.width/v.w,v.x,v.z);
    scratch=scratch||document.createElement('canvas');
    const sw=Math.max(1,Math.round(s.w*v.ratio)),sh=Math.max(1,Math.round(s.h*v.ratio));
    if(scratch.width!==sw||scratch.height!==sh){scratch.width=sw;scratch.height=sh;}
    // Like riverTile, rasterize dense paths in software. Chrome can lose
    // both GL contexts when tessellating these polygon fills on the GPU.
    // The projected texture is still sampled by the shared WebGL pass.
    const sc=scratch.getContext('2d',{willReadFrequently:true});
    sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,sw,sh);
    draw(sc,s.w,s.h,v.ratio,s.x,s.z);
    composite(ctx,scratch,v);
  }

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
        l=Math.min(l,x+t*dx);r=Math.max(r,x+t*dx);a=Math.min(a,z+t*dz);b=Math.max(b,z+t*dz);
      }
      const c=inverse((l+r)/2-(area.cx-v.w/2)/p,(a+b)/2-(area.cy-v.h/2)/p,t,true);
      if(mid===Math.ceil(min*10)||((r-l)*p<=area.width&&(b-a)*p<=area.height)){
        result={zoom,x:c.x,y:c.z};lo=mid+1;
      }else hi=mid-1;
    }
    return result;
  }
  function dispose(){
    canvas?.removeEventListener('webglcontextlost',lost);
    canvas?.removeEventListener('webglcontextrestored',restored);
    overlay?.domElement.removeEventListener('webglcontextrestored',restored);
    clearTimeout(settleTimer);settleTimer=0;
    target?.dispose();fullGrid?.dispose();fastGrid?.dispose();pass?.material.dispose();texture?.dispose();
    overlay?.dispose();overlay?.forceContextLoss();
  }
  return {get revision(){return revision;},normalize,fit,view,screen,pick,center,pan,zoomAt,render,paint,composite,dispose};
}
window.rmEarthProjection={create,forward,inverse,weight,shader};
})();
