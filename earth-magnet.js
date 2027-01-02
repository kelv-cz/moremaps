/* Magnetic field of the Earth on the globe: an icon beside the satellites. Soft arcs along the field lines and a
   glowing mist in the shape of the field, and around it the solar wind in gold, parted by the field: threads of the mist follow the field lines of the dipole, pressed by the Sun on the day side and drawn into
   a tail on the night side. Axis and magnetic poles come from IGRF-14 (IAGA, 2025 with its yearly change).
   The field is drawn closer to the Earth than it is, so that the planet stays large. */
(function(){
 'use strict';
 var ID='118',LIST='g10:-29350:12.6 g11:-1410.3:10 h11:4545.5:-21.5 g20:-2556.2:-11.2 g21:2950.9:-5.3 h21:-3133.6:-27.3 g22:1648.7:-8.3 h22:-814.2:-11.1 g30:1360.9:-1.5 g31:-2404.2:-4.4 h31:-56.9:3.8 g32:1243.8:0.4 h32:237.6:-0.2 g33:453.4:-15.6 h33:-549.6:-3.9 g40:894.7:-1.7 g41:799.6:-2.3 h41:278.6:-1.3 g42:55.8:-5.8 h42:-134:4.1 g43:-281.1:5.4 h43:212:1.6 g44:12:-6.8 h44:-375.4:-4.1 g50:-232.9:0.6 g51:369:1.3 h51:45.3:-0.5 g52:187.2:0 h52:220:2.1 g53:-138.7:0.7 h53:-122.9:0.5 g54:-141.9:2.3 h54:42.9:1.7 g55:20.9:1 h55:106.2:1.9 g60:64.3:-0.2 g61:63.8:-0.3 h61:-18.4:0.3 g62:76.7:0.8 h62:16.8:-1.6 g63:-115.7:1.2 h63:48.9:-0.4 g64:-40.9:-0.8 h64:-59.8:0.8 g65:14.9:0.4 h65:10.9:0.7 g66:-60.8:0.9 h66:72.8:0.9 g70:79.6:-0.1 g71:-76.9:-0.1 h71:-48.9:0.6 g72:-8.8:-0.1 h72:-14.4:0.5 g73:59.3:0.5 h73:-1:-0.7 g74:15.8:-0.1 h74:23.5:0 g75:2.5:-0.8 h75:-7.4:-0.9 g76:-11.2:-0.8 h76:-25.1:0.5 g77:14.3:0.9 h77:-2.2:-0.3 g80:23.1:-0.1 g81:10.9:0.2 h81:7.2:-0.3 g82:-17.5:0 h82:-12.6:0.4 g83:2:0.4 h83:11.5:-0.3 g84:-21.8:-0.1 h84:-9.7:0.4 g85:16.9:0.3 h85:12.7:-0.5 g86:14.9:0.1 h86:0.7:-0.6 g87:-16.8:0 h87:-5.2:0.3 g88:1:0.3 h88:3.9:0.2',still=matchMedia('(prefers-reduced-motion: reduce)');
 var cs=function(){return /^cs/i.test(document.documentElement.lang);};
 var G=[],H=[],moment=null;
 LIST.split(' ').forEach(function(t){var p=t.split(':'),n=+t[1],m=+t[2],years=(Date.now()-Date.UTC(2025,0,1))/31557600000,v=+p[1]+Math.min(5,Math.max(0,years))*+p[2],to=t[0]==='g'?G:H;(to[n]=to[n]||[])[m]=v;});
 // Space of the globe: x to 0°, y north, z to 90° W. Dipole of the first degree, in nT at one Earth radius.
 var DIP=[-G[1][1],-G[1][0],H[1][1]],STRENGTH=Math.hypot(DIP[0],DIP[1],DIP[2]),NORTH=DIP.map(function(v){return v/STRENGTH;});
 // DIP points to the geomagnetic pole in the north; the moment itself points south.
 // Full field of degree 8 (Schmidt functions), only close to the surface.
 var K=[];for(var n=0;n<=8;n++){K[n]=[];for(var m=0;m<=n;m++)K[n][m]=n>1?((n-1)*(n-1)-m*m)/((2*n-1)*(2*n-3)):0;}
 var S=[];for(n=0;n<=8;n++){S[n]=[];for(m=0;m<=n;m++)S[n][m]=n===0?1:m===0?S[n-1][0]*(2*n-1)/n:S[n][m-1]*Math.sqrt((n-m+1)*(m===1?2:1)/(n+m));}
 var P=[],dP=[];for(n=0;n<=8;n++){P[n]=new Float64Array(9);dP[n]=new Float64Array(9);}
 function inner(x,y,z,out){
  var r=Math.hypot(x,y,z),c=y/r,s=Math.max(1e-6,Math.sqrt(1-c*c)),lon=Math.atan2(-z,x),br=0,bt=0,bp=0;
  P[0][0]=1;dP[0][0]=0;
  for(var n=1;n<=8;n++)for(var m=0;m<=n;m++){
   if(n===m){P[n][n]=s*P[n-1][n-1];dP[n][n]=s*dP[n-1][n-1]+c*P[n-1][n-1];}
   else{var far=n>1&&m<=n-2?P[n-2][m]:0,dfar=n>1&&m<=n-2?dP[n-2][m]:0;P[n][m]=c*P[n-1][m]-K[n][m]*far;dP[n][m]=c*dP[n-1][m]-s*P[n-1][m]-K[n][m]*dfar;}
  }
  var q=1/(r*r);
  for(n=1;n<=8;n++){q/=r;for(m=0;m<=n;m++){
   var g=G[n][m]*S[n][m],h=m?H[n][m]*S[n][m]:0,a=Math.cos(m*lon),b=Math.sin(m*lon),sum=g*a+h*b;
   br+=(n+1)*q*sum*P[n][m];bt-=q*sum*dP[n][m];bp-=q*m*(-g*b+h*a)*P[n][m]/s;
  }}
  var cl=Math.cos(lon),sl=Math.sin(lon),X=br*s*cl+bt*c*cl-bp*sl,Y=br*s*sl+bt*c*sl+bp*cl,Z=br*c-bt*s;
  out[0]=X;out[1]=Z;out[2]=-Y;
 }
 var dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];};
 // ---- The mist. It is soft, so it is computed in a small picture and enlarged.
 var MIST=`precision highp float;
varying vec2 at;uniform mat4 toGlobe;uniform vec3 eye,sun,north,up,side;uniform float time;uniform sampler2D grains;
const float REACH=27.,ROLL=12.5,CLOSER=4.2;
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 a=textureLod(grains,(i.xy+vec2(37.,239.)*i.z+f.xy+.5)/256.,0.).rg;return mix(a.r,a.g,f.z);}
vec4 mist(vec3 p){
 float r=length(p);vec3 d=p/r;
 float real=1.+(r-1.)*CLOSER,towards=dot(d,sun);
 // Boundary of the field (Shue 1998), close on the day side and open in the tail.
 float near=mix(1.55,6.4,smoothstep(2.,66.,real)),bent=pow(2./max(.05,1.+towards),.62),wide=pow(pow(near,-4.)+pow(bent,-4.),-.25)*1.02,q=real/wide;
 vec3 axis=north;
 float high=dot(d,axis),flat2=max(.004,1.-high*high),shell=q/flat2;
 if(shell>26.)shell=26.;
 float body=smoothstep(1.05,1.7,shell)*(1.-smoothstep(7.8,10.8,q))*exp(-max(0.,q-2.)*.17)/(1.+pow(max(0.,real-6.)/7.5,1.35))*(1.-smoothstep(45.,98.,real));
 // Solar wind: outside the boundary. It comes straight from the Sun, parts before the field and runs along the
 // tail. Distance from its middle before it was pushed aside names the stream, so the threads follow the flow.
 float beyond=smoothstep(9.6,11.2,q);
 if(beyond>.01){
  float x=towards*real,away=real*sqrt(max(0.,1.-towards*towards)),wall=x<11.?5.1*pow(11.-x,.42):0.,stream=sqrt(max(0.,away*away-wall*wall)+.05);
  vec3 o=d-sun*towards;o/=max(.001,length(o));vec2 lane=vec2(dot(o,up),dot(o,side))*stream;
  float across=r*sqrt(max(0.,1.-towards*towards)),ends=(1.-smoothstep(7.5,12.3,across))*(1.-smoothstep(17.,26.,r));
  if(ends<.01)return vec4(0.);
  float long1=noise(vec3(lane*.55,x*.16+time*.55)),long2=mix(noise(vec3(lane*2.6+7.,x*.24+time*.95)),.5,smoothstep(28.,60.,real)*.7);
  float gusts=smoothstep(.36,.90,long1*.7+long2*.3),pressed=exp(-max(0.,q-10.6)*.34)*(.14+.86*smoothstep(-.25,.95,towards));
  float glow=beyond*(.05+gusts*.66)*(.010+1.15*pressed*pressed)*ends;
  return vec4(mix(vec3(1.,.60,.22),vec3(1.,.84,.48),gusts),glow*(1.-body));
 }
 if(body<.012)return vec4(0.);
 // Where the field line of this place crosses the equator: the same for the whole line, so the threads follow it.
 vec3 e=d-axis*high;e/=max(.001,length(e));vec3 s=normalize(side-axis*dot(side,axis)),f=cross(s,axis);
 vec2 foot=vec2(dot(e,f),dot(e,s))*log2(1.+shell)*2.3;
 float along=high*1.1;
 vec2 turn=vec2(noise(vec3(foot*.55,time*.045)),noise(vec3(foot*.55+9.,time*.04+4.)))-.5;
 float slide=max(0.,-towards)*real*.05;float soft=noise(vec3(foot*1.15+turn*3.2,along+slide-time*.10)),fine=noise(vec3(foot*3.6+turn*4.5,along*.8+time*.16)),thin=noise(vec3(foot*9.+turn*6.,along*.6-time*.2));
 float wisps=smoothstep(.42,.84,soft*.56+fine*.31+thin*.15);
 float open=smoothstep(6.,13.,shell);
 float amount=body*(.05+wisps*wisps*.85)*mix(1.,.62,open)*smoothstep(1.,1.10,r);
 vec3 color=mix(mix(vec3(.02,.30,.42),vec3(.16,.95,.80),wisps),mix(vec3(.10,.14,.48),vec3(.55,.42,1.),wisps),open*.85);
 return vec4(color,amount);
}
void main(){
 vec4 f=toGlobe*vec4(at,.5,1.);vec3 d=normalize(f.xyz/f.w-eye);
 // The space of the mist is a long roll along the way from the Sun, so that the wind comes from afar and the tail goes on.
 float b=dot(eye,d),c=dot(eye,eye),h=b*b-c+REACH*REACH;if(h<=0.){gl_FragColor=vec4(0.);return;}
 float from=max(0.,-b-sqrt(h)),to=-b+sqrt(h);
 vec3 dc=d-sun*dot(d,sun),ec=eye-sun*dot(eye,sun);float qa=max(1e-4,dot(dc,dc)),qb=dot(ec,dc),qh=qb*qb-qa*(dot(ec,ec)-ROLL*ROLL);if(qh<=0.){gl_FragColor=vec4(0.);return;}
 from=max(from,(-qb-sqrt(qh))/qa);to=min(to,(-qb+sqrt(qh))/qa);if(to<=from){gl_FragColor=vec4(0.);return;}
 float g=b*b-c+1.;if(g>0.&&-b-sqrt(g)>0.)to=min(to,-b-sqrt(g));
 float veil=g>0.&&to<-b?.5:1.,middle=clamp(-b,from,to);
 vec3 sum=vec3(0.);float shake=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 // Steps are short near the Earth, where the mist is finer, and grow with the distance.
 const float BEND=2.9,WHOLE=9.0596;
 for(int i=0;i<36;i++){
  float k=(float(i)+.38+.24*shake)/36.*2.-1.,e1=exp(BEND*k),e2=1./e1,side1=k<0.?middle-from:to-middle,t=middle+side1*(e1-e2)*.5/WHOLE,size=side1*BEND*(e1+e2)*.5/WHOLE*2./36.;
  vec4 m=mist(eye+d*t);sum+=m.rgb*m.a*size;
 }
 sum*=.82*veil;gl_FragColor=vec4(1.-exp(-sum),1.);
}`;
 // ---- The arcs: a few soft field lines, evenly around the axis, in the same bent space as the mist.
 // Each row: shell (where the line would cross the equator, in Earth radii) and the number of lines.
 var SHELLS=[[2.1,8],[3.6,8],[5.2,8],[6.6,8],[7.8,8],[8.9,8],[17,10]],POINTS=200,MAX=SHELLS.reduce(function(a,r){return a+r[1];},0)*POINTS,data=new Float32Array(MAX*8);
 var ease=function(a,b,v){v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v);};
 function arcs(sun,up){
  var count=0,side=[up[1]*sun[2]-up[2]*sun[1],up[2]*sun[0]-up[0]*sun[2],up[0]*sun[1]-up[1]*sun[0]],p,lean=dot(NORTH,sun),noon=sun.map(function(v,a){return v-lean*NORTH[a];}),l=Math.hypot(noon[0],noon[1],noon[2]);noon=noon.map(function(v){return v/l;});
  l=Math.hypot(side[0],side[1],side[2]);side=side.map(function(v){return v/l;});
  SHELLS.forEach(function(row,k){for(var n=0;n<row[1];n++){
   // Half a step aside, so that no line hides exactly behind another.
   var turn=(n+.5)/row[1]*2*Math.PI,ct=Math.cos(turn),st=Math.sin(turn),before=null,run=0;
   for(var i=0;i<=POINTS;i++){
    var angle=Math.PI/2*.985*(i/POINTS*2-1),cl=Math.cos(angle),sl=Math.sin(angle),q=row[0]*cl*cl,real=q*1.4;
    var d=[0,1,2].map(function(a){return NORTH[a]*sl+(noon[a]*ct+side[a]*st)*cl;}),t=dot(d,sun);
    for(var j=0;j<24;j++){
     var near=1.55+4.85*ease(2,66,real),bent=Math.pow(2/Math.max(.05,1+t),.62),wide=Math.pow(Math.pow(near,-4)+Math.pow(bent,-4),-.25)*1.02;real+=(q*wide-real)*.6;
    }
    var fade=(1-ease(9,10.6,q))*(1-ease(38,92,real));
    if(real<1||fade<.01){before=null;continue;}
    var r=1+(real-1)/4.2;p=[d[0]*r,d[1]*r,d[2]*r,fade];
    if(before&&count<MAX){var step=Math.hypot(p[0]-before[0],p[1]-before[1],p[2]-before[2]);data.set([before[0],before[1],before[2],p[0],p[1],p[2],run,k===6?-fade:fade],count*8);run+=step;count++;}
    before=p;
   }
  }});
  return count;
 }
 var ARC_V='attribute vec3 from;attribute vec3 to;attribute vec2 more;uniform vec2 viewport;uniform float thick;uniform vec3 eye;varying vec3 place;varying float run;varying float fade;varying float across;varying float front;'
  +'void main(){vec4 a=projectionMatrix*modelViewMatrix*vec4(from,1.),b=projectionMatrix*modelViewMatrix*vec4(to,1.);if(a.w<.05||b.w<.05){gl_Position=vec4(2.,2.,2.,1.);return;}'
  +'vec2 d=(b.xy/b.w-a.xy/a.w)*viewport;float l=length(d);vec2 n=l>.001?vec2(-d.y,d.x)/l:vec2(0.,1.);vec4 p=mix(a,b,position.x);p.xy+=n*position.y*thick/viewport*p.w;'
  +'place=mix(from,to,position.x);run=more.x+length(to-from)*position.x;fade=more.y;across=position.y;front=dot(place,normalize(eye))/max(1.,length(place));gl_Position=p;}';
 var ARC_F='precision highp float;uniform vec3 eye;uniform float time;varying vec3 place;varying float run;varying float fade;varying float across;varying float front;'
  +'bool hidden(vec3 p){vec3 d=p-eye;float a=dot(d,d),b=dot(eye,d),c=dot(eye,eye)-1.;float q=b*b-a*c;if(q<=0.)return false;float t=(-b-sqrt(q))/a;return t>0.&&t<.999;}'
  // A bright thread in a wide glow. Lines behind the Earth are dimmer, so the arcs in front stand out.
  +'void main(){if(hidden(place))discard;float x=abs(across);float body=exp(-x*x*26.)*.62+exp(-x*x*5.)*.26*(1.-x);float pulse=pow(.5+.5*cos(run*2.1-time*1.1),8.);vec3 c=fade<0.?vec3(.62,.50,1.):vec3(.42,1.,.88);'
  +'float a=body*abs(fade)*mix(.34,1.,smoothstep(-.55,.45,front))*(.72+.5*pulse);gl_FragColor=vec4(c*a,a);}';
 var host=null,parts=null,raf=0,painted=0,zooming=null,labels=[];
 function globe(){return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g){return g&&g._group&&g._renderer&&!g._flatCenter&&window.map&&map.hasLayer(g);})[0]||null;}
 function available(){return window.RMRouteIdentity.resolve(location.href)?.key==='earth'&&window.RMRouteIdentity.resolve(location.href).mode==='3d';}
 function on(){return window.RMRouteIdentity.activeLayer(ID);}
 function active(){return on()&&available();}
 // The magnetic poles: where the needle stands upright. Found in the field itself, near the known places.
 var poles=null;
 function findPoles(){
  return [[85.8,139],[-63.8,135.1]].map(function(start){
   var lat=start[0],lon=start[1],b=[0,0,0],flat=function(a,o){var A=a*Math.PI/180,O=o*Math.PI/180,x=Math.cos(A)*Math.cos(O),y=Math.sin(A),z=-Math.cos(A)*Math.sin(O);inner(x,y,z,b);var d=b[0]*x+b[1]*y+b[2]*z;return Math.hypot(b[0]-d*x,b[1]-d*y,b[2]-d*z);};
   for(var step=2;step>.01;step*=.7)for(var i=0;i<8;i++){var best=flat(lat,lon),move=null,wide=1/Math.max(.05,Math.cos(lat*Math.PI/180));[[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){var v=flat(lat+d[0]*step,lon+d[1]*step*wide);if(v<best){best=v;move=d;}});if(!move)break;lat+=move[0]*step;lon+=move[1]*step*wide;}
   return [lat,lon];
  });
 }
 function grains(T){
  var size=256,d=new Uint8Array(size*size*4),first=new Uint8Array(size*size),seed=11,i,x,y;
  for(i=0;i<first.length;i++){seed=(seed*1664525+1013904223)>>>0;first[i]=seed>>>24;}
  for(y=0;y<size;y++)for(x=0;x<size;x++){i=(y*size+x)*4;d[i]=first[y*size+x];d[i+1]=first[(y+239)%size*size+(x+37)%size];d[i+3]=255;}
  var t=new T.DataTexture(d,size,size,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t;
 }
 function build(g){
  var T=window.THREE,v=function(){return {value:new T.Vector3()};},plane=new T.PlaneGeometry(2,2),over='varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}';
  var fog=new T.ShaderMaterial({uniforms:{toGlobe:{value:new T.Matrix4()},eye:v(),sun:v(),north:{value:new T.Vector3().fromArray(NORTH)},up:v(),side:v(),time:{value:0},grains:{value:grains(T)}},vertexShader:over,fragmentShader:MIST,depthTest:false,depthWrite:false});
  var inner=new T.Scene(),screen=new T.Mesh(plane,fog);screen.frustumCulled=false;inner.add(screen);
  var target=new T.WebGLRenderTarget(4,4,{depthBuffer:false,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false});
  var sheet=new T.Mesh(plane,new T.ShaderMaterial({uniforms:{picture:{value:target.texture},step:{value:new T.Vector2()}},vertexShader:over,
   fragmentShader:'precision highp float;varying vec2 at;uniform sampler2D picture;uniform vec2 step;void main(){vec2 p=at*.5+.5;vec3 c=texture2D(picture,p).rgb*.28;c+=(texture2D(picture,p+step*vec2(1.,.4)).rgb+texture2D(picture,p+step*vec2(-.4,1.)).rgb+texture2D(picture,p+step*vec2(-1.,-.4)).rgb+texture2D(picture,p+step*vec2(.4,-1.)).rgb)*.18;gl_FragColor=vec4(c,1.);}',
   transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcColorFactor}));
  sheet.name='rmEarthMagnet';sheet.frustumCulled=false;sheet.renderOrder=950;sheet.raycast=function(){};
  var size=new T.Vector2(),clear=new T.Color(),flat=new T.Camera(),seen='',moved=-1e4;
  sheet.onBeforeRender=function(renderer,scene,camera){
   renderer.getDrawingBufferSize(size);
   // While the view turns, a smaller picture keeps the globe smooth.
   var key=g._rotX+'|'+g._rotY+'|'+camera.position.z,time=performance.now();if(key!==seen){seen=key;moved=time;}
   var part=Math.min(.5,Math.sqrt((time-moved<160?44000:84000)/(size.x*size.y))),w=Math.max(4,Math.round(size.x*part)),h=Math.max(4,Math.round(size.y*part));
   if(target.width!==w||target.height!==h){target.setSize(w,h);sheet.material.uniforms.step.value.set(1/w,1/h);}
   var u=fog.uniforms;u.toGlobe.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(g._group.matrixWorld).invert();
   u.eye.value.setFromMatrixPosition(camera.matrixWorld);g._group.worldToLocal(u.eye.value);u.time.value=still.matches?0:performance.now()/1000%3600;
   var back=renderer.getRenderTarget(),alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
   renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.clear();renderer.render(inner,flat);
   renderer.setRenderTarget(back);renderer.setClearColor(clear,alpha);
  };
  var shape=new T.InstancedBufferGeometry();
  shape.setAttribute('position',new T.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));shape.setIndex([0,1,2,0,2,3]);
  var buffer=new T.InstancedInterleavedBuffer(data,8,1);buffer.setUsage(T.DynamicDrawUsage);
  shape.setAttribute('from',new T.InterleavedBufferAttribute(buffer,3,0));shape.setAttribute('to',new T.InterleavedBufferAttribute(buffer,3,3));shape.setAttribute('more',new T.InterleavedBufferAttribute(buffer,2,6));shape.instanceCount=0;
  var wires=new T.Mesh(shape,new T.ShaderMaterial({uniforms:{eye:v(),time:{value:0},viewport:{value:new T.Vector2(1,1)},thick:{value:8}},vertexShader:ARC_V,fragmentShader:ARC_F,transparent:true,depthTest:false,depthWrite:false,side:T.DoubleSide,
   blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcColorFactor}));
  wires.name='rmEarthMagnetArcs';wires.frustumCulled=false;wires.renderOrder=951;wires.raycast=function(){};
  wires.onBeforeRender=function(renderer,scene,camera){var u=wires.material.uniforms;u.eye.value.setFromMatrixPosition(camera.matrixWorld);g._group.worldToLocal(u.eye.value);u.time.value=still.matches?0:performance.now()/1000%3600;renderer.getDrawingBufferSize(u.viewport.value);u.thick.value=Math.max(5.5,Math.min(13,84/camera.position.z))*renderer.getPixelRatio();wires.material.uniformsNeedUpdate=true;};
  g._group.add(wires);
  g._group.add(sheet);parts={wires:wires,buffer:buffer,lastSun:null,sheet:sheet,fog:fog,target:target,plane:plane};host=g;
  poles=poles||findPoles();
  labels=(cs()?['Severní magnetický pól','Jižní magnetický pól']:['North Magnetic Pole','South Magnetic Pole']).map(function(name){var el=window.rmCreateMapTooltip(g._container,name,'rm-countries-globe-label');el.style.position='absolute';el.style.zIndex='6';el.style.display='none';return el;});
 }
 function drop(){
  if(parts){parts.wires.parent?.remove(parts.wires);parts.wires.geometry.dispose();parts.wires.material.dispose();parts.sheet.parent?.remove(parts.sheet);parts.plane.dispose();parts.sheet.material.dispose();parts.fog.uniforms.grains.value.dispose();parts.fog.dispose();parts.target.dispose();}
  labels.forEach(function(el){el.remove();});labels=[];
  if(host)host.__rmGlobeTilesDirty=true;
  if(parts)window.map?.attributionControl?.removeAttribution(CREDIT);
  parts=host=null;
 }
 var CREDIT='Magnetic field: <a href="https://doi.org/10.5281/zenodo.14012302">IGRF-14</a> (IAGA), drawn closer than it is, shape simplified';
 function place(g){
  var T=window.THREE,w=g._container.clientWidth,h=g._container.clientHeight,eye=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3()));
  labels.forEach(function(el,i){
   var a=poles[i][0]*Math.PI/180,o=poles[i][1]*Math.PI/180,p=new T.Vector3(Math.cos(a)*Math.cos(o),Math.sin(a),-Math.cos(a)*Math.sin(o)),seen=p.dot(eye)>1.02;
   if(seen){p.applyMatrix4(g._group.matrixWorld).project(g._camera);el.style.left=Math.round((1+p.x)*w/2)+'px';el.style.top=Math.round((1-p.y)*h/2)+'px';}
   var show=seen?'':'none';if(el.style.display!==show)el.style.display=show;
  });
 }
 function step(now){
  raf=0;var g=globe(),T=window.THREE;
  if(!active()||!g||!T){drop();zooming=null;return;}
  if(document.hidden)return;
  raf=requestAnimationFrame(step);
  if(host!==g)drop();
  if(!parts){build(g);window.map?.attributionControl?.addAttribution(CREDIT);}
  var s=window.rmEarthSolarDirection?window.rmEarthSolarDirection(null,T):new T.Vector3(1,0,0);
  var u=parts.fog.uniforms,sun=[s.x,s.y,s.z],lean=dot(NORTH,sun),up=NORTH.map(function(v,i){return v-lean*sun[i];}),l=Math.hypot(up[0],up[1],up[2]);up=up.map(function(v){return v/l;});
  u.sun.value.copy(s);u.up.value.fromArray(up);u.side.value.crossVectors(u.up.value,u.sun.value);
  if(!parts.lastSun||parts.lastSun.dot(s)<.99998){parts.wires.geometry.instanceCount=arcs(sun,up);parts.buffer.needsUpdate=true;parts.lastSun=s.clone();}
  if(zooming){var t=Math.min(1,(now-zooming[0])/1400),e=t<.5?2*t*t:1-Math.pow(2-2*t,2)/2;g._zoom=zooming[1]*Math.pow(zooming[2]/zooming[1],e);if(t===1){zooming=null;g._syncUrl?.(true);}}
  // The mist moves slowly, 15 pictures a second are enough; turning the globe has its own pace.
  if(zooming||!still.matches&&now-painted>=66){g.__rmGlobeTilesDirty=true;painted=now;}
  place(g);
 }
 function sync(){if(active()){if(!raf&&!document.hidden)raf=requestAnimationFrame(step);}else if(parts)drop();}
 function toggle(){
  var next=!on(),g=globe();window.RMRouteIdentity.writeLayer(ID,next);
  if(g){
   // The field reaches far: step back to see it, and return when it goes.
   if(next&&g._zoom<7)zooming=[performance.now(),g._zoom,window.rmEarthGlobeZoomToState(-2)];
   else if(!next&&g._zoom>5.2&&!/(?:^|-)56(?:-|$)/.test(new URLSearchParams(location.search).get('v')||'')){g._zoom=window.rmEarthGlobeZoomToState(2);g.__rmGlobeTilesDirty=true;g._syncUrl?.(true);}
  }
  window.dispatchEvent(new Event('rm-earth-globe-options'));sync();
 }
 window.rmEarthMagnet={available:available,active:active,toggle:toggle,poles:function(){return poles||(poles=findPoles());}};
 ['rmroute','popstate','rm-earth-globe-options','pageshow'].forEach(function(type){window.addEventListener(type,sync);});document.addEventListener('visibilitychange',sync);
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);setInterval(sync,1000);sync();
})();
