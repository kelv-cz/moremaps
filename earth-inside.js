/* Inside the Earth: the button beside Tectonic (globe only). Half of the planet opens and shows the
   mantle and the core. The cut is computed for every pixel in one shader over the finished globe, so
   it needs no geometry and works with every base map. Radii are true to scale (PREM, 1981). */
(function(){
 'use strict';
 if(!window.rmRegisterLayer||window.rmEarthInside)return;
 const cs=()=>/^cs/i.test(document.documentElement.lang),D=Math.PI/180,CORE=3480/6371,INNER=1221.5/6371,HALF=Math.PI/2,QUARTER=Math.PI/4,TURN=-25*D;
 const still=matchMedia('(prefers-reduced-motion: reduce)');
 // id, name, colour, depth in km, then the facts; at: where its point stands (radius, angle to the axis of the cut, turn around it).
 const PARTS=[
  ['crust','Crust','Kůra','#6d4c3a','0–35','až 1 000','2.7–3.0','under 1%','0–1',[.995,8,90],'The thin solid shell we live on. Under the oceans it is only about 7 km thick, under high mountains up to 70 km. The deepest borehole, on the Kola Peninsula, reached 12.3 km.','Tenká pevná slupka, na které žijeme. Pod oceány má jen asi 7 km, pod vysokými horami až 70 km. Nejhlubší vrt na poloostrově Kola dosáhl 12,3 km.'],
  ['upper-mantle','Upper mantle','Svrchní plášť','#a83a24','35–660','1,000–1,600','3.3–4.0','27%','1–24',[.935,38,90],'Hot rock, solid but soft enough to flow a few centimetres a year. Its stiff top and the crust form the tectonic plates. Most magma of volcanoes comes from here.','Horká hornina, pevná, ale tak měkká, že teče pár centimetrů za rok. Její tuhý vršek tvoří spolu s kůrou litosférické desky. Odtud pochází většina magmatu sopek.'],
  ['lower-mantle','Lower mantle','Spodní plášť','#dc5a20','660–2,891','1,600–3,700','4.4–5.6','56%','24–136',[.74,62,90],'The largest part of the planet. Under the high pressure minerals take denser forms. Hot rock slowly rises and old plates sink, some of them all the way to the core.','Největší část planety. Minerály tu mají pod velkým tlakem hustší stavbu. Horká hornina pomalu stoupá a staré desky klesají, některé až k jádru.'],
  ['outer-core','Outer core','Vnější jádro','#ffab24','2,891–5,150','3,700–5,000','9.9–12.2','16%','136–329',[.40,48,20],'Liquid iron with nickel. Its flow makes the magnetic field of the Earth, which shields us from the solar wind. We know that it is liquid because some earthquake waves cannot pass through it.','Tekuté železo s niklem. Jeho proudění vytváří magnetické pole Země, které nás chrání před slunečním větrem. Že je tekuté, víme díky tomu, že jím některé zemětřesné vlny neprojdou.'],
  ['inner-core','Inner core','Vnitřní jádro','#fff0b0','5,150–6,371','about 5,200','12.8–13.1','0.7%','329–364',[INNER,72,-25],'A solid ball of iron and nickel, a little smaller than the Moon. It is about as hot as the surface of the Sun, but the enormous pressure keeps it solid. Inge Lehmann discovered it in 1936.','Pevná koule ze železa a niklu, o něco menší než Měsíc. Je horká asi jako povrch Slunce, ale obrovský tlak ji drží pevnou. Objevila ji Inge Lehmannová v roce 1936.']
 ];
 const active=()=>window.RMLayers.isActive('inside');
 const globe=()=>[window.layer_countries_globe,window.layer_eez_globe].find(g=>g&&g._renderer&&!g._flatCenter&&g._group&&window.map?.hasLayer(g))||null;

 // ---- The cut: how far it is open (0–1) and its frame fixed to the Earth: n into the middle of the missing half, u the axis, m = u × n.
 let open=0,frame=null,mesh=null,host=null,last=0,raf=0,zooming=null;
 const ease=t=>t<.5?4*t*t*t:1-Math.pow(2-2*t,3)/2;
 const angles=()=>{const a=HALF*ease(Math.min(1,open/.7)),b=QUARTER*ease(Math.max(0,(open-.45)/.55));return [a,Math.min(a,b)];};
 function aim(g){
  const T=window.THREE,q=g._group.getWorldQuaternion(new T.Quaternion()).invert(),n=new T.Vector3(Math.sin(47*D)*Math.cos(14*D),Math.sin(14*D),Math.cos(47*D)*Math.cos(14*D)),u=new T.Vector3(-.16,1,0);
  u.addScaledVector(n,-u.dot(n)).normalize();
  const eye=new T.Vector3(0,0,1).applyQuaternion(q);
  frame={n:n.applyQuaternion(q),u:u.applyQuaternion(q)};frame.m=new T.Vector3().crossVectors(frame.u,frame.n);
  // The piece missing from the core is turned towards the viewer.
  frame.core={n:frame.n.clone().multiplyScalar(Math.cos(TURN)).addScaledVector(frame.m,Math.sin(TURN))};frame.core.m=new T.Vector3().crossVectors(frame.u,frame.core.n);
  // The Zoom button of the details returns to this view.
  const lat=Math.asin(Math.max(-1,Math.min(1,eye.y)))/D,lon=Math.atan2(eye.z,-eye.x)/D-180;
  for(const f of features)f.geometry.coordinates=[(lon+540)%360-180,lat];
 }
 const features=PARTS.map(([id,name,nameCs,color,depth,heat,density,share,pressure,at,desc,descCs])=>({type:'Feature',geometry:{type:'Point',coordinates:[0,0]},properties:{id,get name(){return cs()?nameCs:name;},color,at,desc,descCs,
  depth:depth+' km',heat:(id==='crust'&&!cs()?'up to 1,000':heat)+' °C',density:density+' g/cm³',share,pressure:pressure+' GPa'}}));

 // ---- The same geometry for the pointer. Eye and direction are in the space of the globe.
 const inside=(p,a,f=frame)=>Math.atan2(Math.abs(p.dot(f.m)),p.dot(f.n))<a;
 function trace(o,d){
  const T=window.THREE,[a,b]=angles(),at=t=>new T.Vector3().copy(o).addScaledVector(d,t),ball=r=>{const k=o.dot(d),q=k*k-o.dot(o)+r*r;return q<0?-1:-k-Math.sqrt(q);};
  const t0=ball(1);if(t0<0||!inside(at(t0),a))return null;
  let best=null;const take=(t,part)=>{if(t>t0&&(!best||t<best.t))best={t,part,p:at(t)};};
  const face=(f,w,low,high,part)=>{for(const s of [1,-1]){
   const e=f.n.clone().multiplyScalar(Math.cos(w)).addScaledVector(f.m,s*Math.sin(w)),N=f.n.clone().multiplyScalar(-Math.sin(w)).addScaledVector(f.m,s*Math.cos(w)),t=-o.dot(N)/d.dot(N),p=at(t),r=p.length();
   if(r<high&&r>low&&p.dot(e)>=0)take(t,part(r));
  }};
  face(frame,a,CORE,1,r=>r>1-35/6371?'crust':r>1-660/6371?'upper-mantle':'lower-mantle');
  face(frame.core,b,INNER,CORE,()=>'outer-core');
  let t=ball(CORE);if(t>0){const p=at(t);if(inside(p,a)&&!inside(p,b,frame.core))take(t,'outer-core');}
  t=ball(INNER);if(t>0&&inside(at(t),b,frame.core))take(t,'inner-core');
  return best;
 }
 function eyeOf(g){g._group.updateWorldMatrix(true,false);return g._group.worldToLocal(g._camera.getWorldPosition(new window.THREE.Vector3()));}
 function pick(g,x,y,w,h){
  if(!frame||open<1)return '';
  const o=eyeOf(g),p=new window.THREE.Vector3(x/w*2-1,1-y/h*2,.5).unproject(g._camera);
  return trace(o,g._group.worldToLocal(p).sub(o).normalize())?.part||'';
 }
 // Where the points and names stand. Hidden ones, also during the opening, get none.
 function project(g,w,h){
  if(!frame||open<1||!active())return ()=>null;
  const T=window.THREE,o=eyeOf(g);
  return (lon,lat,z)=>{
   const [r,tilt,turn]=z.f.properties.at,side=r>CORE&&o.dot(frame.m)<0?-1:1;
   const p=new T.Vector3().addScaledVector(frame.u,Math.cos(tilt*D)).addScaledVector(frame.n,Math.sin(tilt*D)*Math.cos(turn*D)).addScaledVector(frame.m,side*Math.sin(tilt*D)*Math.sin(turn*D)).multiplyScalar(r);
   const hit=trace(o,p.clone().sub(o).normalize());if(!hit||hit.p.distanceTo(p)>.03)return null;
   p.applyMatrix4(g._group.matrixWorld).project(g._camera);
   return {x:(1+p.x)*w/2,y:(1-p.y)*h/2};
  };
 }

 // ---- Drawing.
 const SHADER=`
precision highp float;
varying vec2 vPlace;
uniform mat4 toGlobe;uniform vec3 eye,n,u,m,n2,m2,empty;uniform vec2 cut;uniform float time;
const float CORE=${CORE.toFixed(6)},INNER=${INNER.toFixed(6)};
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float cloud(vec3 p){return noise(p)*.55+noise(p*2.1+7.)*.28+noise(p*4.3+3.)*.17;}
bool gone(vec3 p,float a){return atan(abs(dot(p,m)),dot(p,n))<a;}
bool goneCore(vec3 p){return atan(abs(dot(p,m2)),dot(p,n2))<cut.y;}
float ball(vec3 o,vec3 d,float r){float k=dot(o,d),q=k*k-dot(o,o)+r*r;return q<0.?-1.:-k-sqrt(q);}
// 0 the globe stays, 1 empty space, 2 mantle and crust, 3 side of the core, 4 cut of the core, 5 inner core.
int hit(vec3 o,vec3 d,out vec3 p){
 float t0=ball(o,d,1.);
 if(t0<0.){p=o-d*dot(o,d);return length(p)<1.03&&gone(p,cut.x)?1:0;}
 p=o+d*t0;if(!gone(p,cut.x))return 0;
 float best=1e9;int kind=1;
 for(int i=0;i<4;i++){
  bool core=i>1;float s=mod(float(i),2.)*2.-1.,a=core?cut.y:cut.x;vec3 A=core?n2:n,B=core?m2:m;
  vec3 N=-sin(a)*A+s*cos(a)*B;float t=-dot(o,N)/dot(d,N);vec3 q=o+d*t;float r=length(q);
  if(t>t0&&t<best&&r<(core?CORE:1.)&&r>(core?INNER:CORE)&&dot(q,cos(a)*A+s*sin(a)*B)>=0.){best=t;kind=core?4:2;}
 }
 float t=ball(o,d,CORE);if(t>t0&&t<best){vec3 q=o+d*t;if(gone(q,cut.x)&&!goneCore(q)){best=t;kind=3;}}
 t=ball(o,d,INNER);if(t>t0&&t<best&&goneCore(o+d*t)){best=t;kind=5;}
 p=o+d*best;return kind;
}
vec3 paint(int kind,vec3 p,vec3 d,float grain){
 float r=length(p);vec3 q=p/r;
 if(kind==2){
  // Slow convection: warm rock rises in plumes from the core, cold slabs sink from the top.
  vec3 w=vec3(cloud(p*3.+time*.05),cloud(p*3.+11.-time*.04),cloud(p*3.+23.));
  float rise=cloud(q*5.+w*1.5+vec3(0.,-time*.03,r*1.2)),fine=cloud(p*13.+w*4.);
  float warm=smoothstep(.5,.72,rise)*smoothstep(1.,.62,r),cold=smoothstep(.5,.3,rise)*smoothstep(.56,.95,r);
  vec3 low=mix(vec3(.96,.50,.13),vec3(.80,.27,.09),smoothstep(CORE,.90,r)),up=mix(vec3(.72,.24,.13),vec3(.50,.15,.10),smoothstep(.897,.985,r));
  vec3 c=mix(low,up,smoothstep(.8964-grain,.8964+grain,r));
  c=mix(c,vec3(1.,.66,.20),warm*.62);c=mix(c,vec3(.38,.09,.10),cold*.5);c*=.84+.32*fine;
  // The boundaries at 410 and 660 km, then the stiff plate and the crust.
  c*=1.-.22*(1.-smoothstep(0.,grain*1.5,abs(r-.8964)))-.10*(1.-smoothstep(0.,grain*1.2,abs(r-.9356)));
  c=mix(c,vec3(.36,.20,.15)*(.8+.4*fine),smoothstep(.9843-grain,.9843+grain,r)*.75);
  c=mix(c,vec3(.62,.50,.40),smoothstep(.9945-grain,.9945+grain,r));
  // Light of the core on the walls.
  return c+vec3(.95,.42,.08)*.55*exp(-(r-CORE)*9.);
 }
 if(kind==5){
  float edge=clamp(-dot(q,d),0.,1.),g=cloud(p*26.);
  return mix(vec3(1.,.80,.36),vec3(1.,.98,.86),pow(edge,.7))*(.93+.12*g);
 }
 // Liquid iron: bands of a turning flow.
 vec3 s=p*(kind==3?5.:6.5),w=vec3(cloud(s+time*.16),cloud(s+5.-time*.13),cloud(s+9.+time*.1));
 float flow=cloud(s*vec3(1.,1.7,1.)+w*3.2),vein=1.-abs(2.*flow-1.);
 vec3 c=mix(vec3(.93,.36,.05),vec3(1.,.74,.20),smoothstep(.25,.75,flow))+vec3(.30,.24,.10)*pow(vein,9.);
 if(kind==3)return c*mix(.50,1.05,pow(clamp(-dot(q,d),0.,1.),.6));
 return mix(c,vec3(1.,.90,.52),.72*exp(-(r-INNER)*8.))*1.03;
}
void main(){
 vec2 px=vec2(length(vec2(dFdx(vPlace.x),dFdy(vPlace.x))),length(vec2(dFdx(vPlace.y),dFdy(vPlace.y))));
 vec3 sum=vec3(0.),p,first;float seen=0.;int kinds[4];vec3 ps[4],ds[4];bool same=true;
 for(int i=0;i<4;i++){
  vec2 o=i==0?vec2(-.375,-.125):i==1?vec2(.125,-.375):i==2?vec2(.375,.125):vec2(-.125,.375);
  vec4 f=toGlobe*vec4(vPlace+o*px,.5,1.);vec3 d=normalize(f.xyz/f.w-eye);
  kinds[i]=hit(eye,d,p);ps[i]=p;ds[i]=d;if(kinds[i]!=kinds[0])same=false;
 }
 if(same&&kinds[0]==0)discard;
 // Width of a pixel on the wall, for lines without steps.
 float grain=max(.0012,length(ps[1]-ps[3])*.7);
 if(same){gl_FragColor=vec4(kinds[0]==1?empty:paint(kinds[0],(ps[0]+ps[2])*.5,ds[0],min(grain,.02)),1.);return;}
 for(int i=0;i<4;i++)if(kinds[i]!=0){sum+=kinds[i]==1?empty:paint(kinds[i],ps[i],ds[i],.003);seen+=1.;}
 gl_FragColor=vec4(sum/seen,seen/4.);
}`;
 function build(g){
  const T=window.THREE,v=()=>({value:new T.Vector3()});
  const material=new T.ShaderMaterial({uniforms:{toGlobe:{value:new T.Matrix4()},eye:v(),n:v(),u:v(),m:v(),n2:v(),m2:v(),empty:{value:new T.Color()},cut:{value:new T.Vector2()},time:{value:0}},
   vertexShader:'varying vec2 vPlace;void main(){vPlace=position.xy;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:SHADER,transparent:true,depthTest:false,depthWrite:false});
  material.extensions.derivatives=true;
  mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);mesh.name='rmEarthInside';mesh.frustumCulled=false;mesh.renderOrder=900;mesh.raycast=()=>{};
  mesh.onBeforeRender=(renderer,scene,camera)=>{
   const q=material.uniforms,[a,b]=angles();
   q.toGlobe.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(g._group.matrixWorld).invert();
   q.eye.value.setFromMatrixPosition(camera.matrixWorld);g._group.worldToLocal(q.eye.value);
   q.n.value.copy(frame.n);q.u.value.copy(frame.u);q.m.value.copy(frame.m);q.n2.value.copy(frame.core.n);q.m2.value.copy(frame.core.m);q.cut.value.set(a,b);q.time.value=still.matches?0:performance.now()/1000%3600;
   renderer.getClearColor(q.empty.value);material.uniformsNeedUpdate=true;
  };
  g._group.add(mesh);host=g;
 }
 function drop(){if(mesh){mesh.parent?.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}if(host)host.__rmGlobeTilesDirty=true;mesh=host=null;}
 function step(now){
  raf=0;const g=globe(),on=active();
  if(!g||!window.THREE||(!on&&open<=0)){open=0;frame=null;zooming=null;drop();return;}
  if(document.hidden)return;
  raf=requestAnimationFrame(step);
  const past=Math.min(50,now-(last||now));last=now;
  if(host!==g)drop();
  if(!frame)aim(g);if(!mesh)build(g);
  if(on&&open===0&&window.rmEarthLineZoom(g)>3.4)zooming=[g._zoom,window.rmEarthGlobeZoomToState(2.8)];
  const moved=open;open=Math.max(0,Math.min(1,still.matches?+on:open+(on?past/1700:-past/900)));
  if(zooming){g._zoom=zooming[0]+(zooming[1]-zooming[0])*ease(open);if(open===1||!on){zooming=null;g._syncUrl?.(true);}}
  // Open, the flow inside is slow: 30 pictures a second are enough (the globe itself keeps to that).
  if(open!==moved||!still.matches)g.__rmGlobeTilesDirty=true;
 }
 function run(){if(!raf&&!document.hidden){last=0;raf=requestAnimationFrame(step);}}

 // ---- The layer: its points, names and details are those of every other layer.
 window.rmEarthInside=window.rmRegisterLayer({
  id:'117',key:'inside',variantOf:'plate-tectonics',selectionParam:'inside',geometry:'point',showType:false,name:'Inside the Earth',nameCs:'Nitro Země',priority:35.1,
  data:async()=>({type:'FeatureCollection',features}),minFeatures:5,background:false,radius:5,pointZoom:2.8,
  color:f=>f.properties.color,globeProject:project,globePick:pick,frameKey:()=>open===1?1:0,
  fields:[{key:'depth',name:'Depth',nameCs:'Hloubka'},{key:'heat',name:'Temperature (estimate)',nameCs:'Teplota (odhad)'},{key:'pressure',name:'Pressure',nameCs:'Tlak'},{key:'density',name:'Density',nameCs:'Hustota'},{key:'share',name:'Share of the volume',nameCs:'Podíl na objemu'}],
  legend:'note',legendTitle:'Inside the Earth',legendTitleCs:'Nitro Země',
  legendRows:PARTS.map(p=>({name:p[1]+', '+p[4]+' km',nameCs:p[2]+', '+p[4]+' km',color:p[3],symbol:'area'})),
  legendNote:'Thickness is true to scale, colours are illustrative.',legendNoteCs:'Tloušťky jsou ve skutečném poměru, barvy jen pro představu.',
  credit:'Inside the Earth: <a href="https://doi.org/10.1016/0031-9201(81)90046-7">PREM, Dziewonski &amp; Anderson (1981)</a>'
 });

 // ---- The button: a ball with a piece cut out.
 const button=document.createElement('button');
 button.type='button';button.className='rm-inside-only';button.title=cs()?'Nitro Země':'Inside the Earth';button.setAttribute('aria-label',button.title);
 button.innerHTML='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5A9.5 9.5 0 1 0 21.5 12H12Z"/><path d="M12 7a5 5 0 1 0 5 5" stroke-width="1.2"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/></svg>';
 button.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();
  window.RMRouteIdentity.writeLayer('117',!active());window.dispatchEvent(new Event('rm-earth-globe-options'));sync();
 });
 function sync(){
  const ids=window.RMRouteIdentity.ids(window.RMMapState.params().get('v')),flat=ids.includes('33');
  // The flat map has nothing to cut.
  if(ids.includes('117')&&(!ids.includes('72')||flat)){window.RMRouteIdentity.writeLayer('117',false);window.dispatchEvent(new Event('rm-earth-globe-options'));return;}
  const label=document.querySelector('label:has(>input[data-id="72"])');
  if(label){
   let box=label.closest('.rm-inside-options');
   if(!box){box=document.createElement('div');box.className='rm-layer-subcontrol-row rm-inside-options';label.before(box);box.append(label,button);}
   button.hidden=flat;button.setAttribute('aria-pressed',String(active()));
  }
  if(active()||open>0)run();
 }
 ['rmroute','popstate','rm-earth-globe-options','pageshow'].forEach(type=>window.addEventListener(type,sync));
 document.addEventListener('visibilitychange',sync);
 document.addEventListener('change',()=>queueMicrotask(sync));window.map?.on('layeradd layerremove baselayerchange rmroute',sync);
 let tries=0;const wait=setInterval(()=>{sync();if(button.isConnected&&tries>12||++tries>60)clearInterval(wait);},250);
})();
