/* Magnetic field of the Earth on the globe: an icon beside the satellites.
   Near the Earth the lines follow IGRF-14 (IAGA, 2025 with its yearly change, degree 8). Farther away the
   Sun shapes them: pressed on the day side, drawn into a tail on the night side. That part is a simple
   model (mirror dipole, tail current, boundary of Shue 1998), true to scale but not a forecast. */
(function(){
 'use strict';
 var ID='118',LIST='g10:-29350:12.6 g11:-1410.3:10 h11:4545.5:-21.5 g20:-2556.2:-11.2 g21:2950.9:-5.3 h21:-3133.6:-27.3 g22:1648.7:-8.3 h22:-814.2:-11.1 g30:1360.9:-1.5 g31:-2404.2:-4.4 h31:-56.9:3.8 g32:1243.8:0.4 h32:237.6:-0.2 g33:453.4:-15.6 h33:-549.6:-3.9 g40:894.7:-1.7 g41:799.6:-2.3 h41:278.6:-1.3 g42:55.8:-5.8 h42:-134:4.1 g43:-281.1:5.4 h43:212:1.6 g44:12:-6.8 h44:-375.4:-4.1 g50:-232.9:0.6 g51:369:1.3 h51:45.3:-0.5 g52:187.2:0 h52:220:2.1 g53:-138.7:0.7 h53:-122.9:0.5 g54:-141.9:2.3 h54:42.9:1.7 g55:20.9:1 h55:106.2:1.9 g60:64.3:-0.2 g61:63.8:-0.3 h61:-18.4:0.3 g62:76.7:0.8 h62:16.8:-1.6 g63:-115.7:1.2 h63:48.9:-0.4 g64:-40.9:-0.8 h64:-59.8:0.8 g65:14.9:0.4 h65:10.9:0.7 g66:-60.8:0.9 h66:72.8:0.9 g70:79.6:-0.1 g71:-76.9:-0.1 h71:-48.9:0.6 g72:-8.8:-0.1 h72:-14.4:0.5 g73:59.3:0.5 h73:-1:-0.7 g74:15.8:-0.1 h74:23.5:0 g75:2.5:-0.8 h75:-7.4:-0.9 g76:-11.2:-0.8 h76:-25.1:0.5 g77:14.3:0.9 h77:-2.2:-0.3 g80:23.1:-0.1 g81:10.9:0.2 h81:7.2:-0.3 g82:-17.5:0 h82:-12.6:0.4 g83:2:0.4 h83:11.5:-0.3 g84:-21.8:-0.1 h84:-9.7:0.4 g85:16.9:0.3 h85:12.7:-0.5 g86:14.9:0.1 h86:0.7:-0.6 g87:-16.8:0 h87:-5.2:0.3 g88:1:0.3 h88:3.9:0.2',R0=10.5,FLARE=.58,still=matchMedia('(prefers-reduced-motion: reduce)');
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
 function dipole(x,y,z,out){
  var r2=x*x+y*y+z*z,r=Math.sqrt(r2),d=3*(DIP[0]*x+DIP[1]*y+DIP[2]*z)/r2,q=-1/(r2*r);
  out[0]=(d*x-DIP[0])*q;out[1]=(d*y-DIP[1])*q;out[2]=(d*z-DIP[2])*q;
 }
 var sun=[1,0,0],up=[0,1,0],side=[0,0,1],lean=0,T1=[0,0,0],T2=[0,0,0];
 var dot=function(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];},smooth=function(a,b,v){v=Math.max(0,Math.min(1,(v-a)/(b-a)));return v*v*(3-2*v);};
 function aim(s){
  sun=[s.x,s.y,s.z];lean=dot(NORTH,sun);
  up=NORTH.map(function(v,i){return v-lean*sun[i];});var l=Math.hypot(up[0],up[1],up[2]);up=up.map(function(v){return v/l;});
  side=[up[1]*sun[2]-up[2]*sun[1],up[2]*sun[0]-up[0]*sun[2],up[0]*sun[1]-up[1]*sun[0]];
 }
 var edge=function(cos){return R0*Math.pow(2/Math.max(.02,1+cos),FLARE);};
 // Direction of the line at a point, away from where it began. Returns the strength.
 function field(x,y,z,way,out){
  var r=Math.hypot(x,y,z);
  if(r<1.5){inner(x,y,z,T1);if(r>1.25){dipole(x,y,z,T2);var w=smooth(1.25,1.5,r);for(var i=0;i<3;i++)T1[i]+=(T2[i]-T1[i])*w;}}else dipole(x,y,z,T1);
  dipole(x-2*R0*sun[0],y-2*R0*sun[1],z-2*R0*sun[2],T2);
  var far=x*sun[0]+y*sun[1]+z*sun[2],high=x*up[0]+y*up[1]+z*up[2]-7*lean*smooth(0,14,-far),tail=20*Math.tanh(high/2.2)*smooth(3,13,-far);
  var b0=T1[0]+T2[0]+tail*sun[0],b1=T1[1]+T2[1]+tail*sun[1],b2=T1[2]+T2[2]+tail*sun[2],size=Math.hypot(b0,b1,b2)||1;
  b0*=way/size;b1*=way/size;b2*=way/size;
  // At the boundary the solar wind carries the open lines along, towards the tail.
  var q=r/edge(far/r),pole=Math.abs(x*up[0]+y*up[1]+z*up[2])/r,near=Math.max(smooth(.80,1,q),.9*smooth(.26,.72,q)*smooth(.55,.92,pole));
  if(near>0){
   var e0=x-far*sun[0],e1=y-far*sun[1],e2=z-far*sun[2],el=Math.hypot(e0,e1,e2)||1,open=.42*Math.max(0,1-Math.max(0,-far)/26),bl;
   b0+=(-sun[0]+open*e0/el-b0)*near;b1+=(-sun[1]+open*e1/el-b1)*near;b2+=(-sun[2]+open*e2/el-b2)*near;
   bl=Math.hypot(b0,b1,b2)||1;b0/=bl;b1/=bl;b2/=bl;
  }
  out[0]=b0;out[1]=b1;out[2]=b2;return size;
 }
 var A=[0,0,0],B=[0,0,0];
 function trace(x,y,z,way){
  var list=[x,y,z,45000],length=0;
  for(var i=0;i<520;i++){
   var r=Math.hypot(x,y,z),h=Math.min(.42,.045+.07*(r-1)+.006*r*r),size=field(x,y,z,way,A);
   field(x+A[0]*h/2,y+A[1]*h/2,z+A[2]*h/2,way,B);x+=B[0]*h;y+=B[1]*h;z+=B[2]*h;length+=h;
   var now=Math.hypot(x,y,z);
   if(now<1){var k=(r-1)/Math.max(1e-6,r-now);var o=list.length-4;list.push(list[o]+(x-list[o])*k,list[o+1]+(y-list[o+1])*k,list[o+2]+(z-list[o+2])*k,size);return {list:list,closed:length>.4};}
   list.push(x,y,z,size);
   if(x*sun[0]+y*sun[1]+z*sun[2]<-38)break;
  }
  return {list:list,closed:false};
 }
 // Ends of the lines stand at fixed magnetic latitudes, around the axis from noon on.
 var LATITUDES=[[45,10],[54,12],[61,16],[66,16],[70,20],[74,20],[78,16],[83,10]],MAX=60000,data=new Float32Array(MAX*8);
 function lines(){
  var count=0;
  LATITUDES.forEach(function(row,k){for(var i=0;i<row[1];i++)[1,-1].forEach(function(half){
   var a=(i+(k%2)/2)/row[1]*2*Math.PI,lat=row[0]*Math.PI/180,c=Math.cos(lat),s=Math.sin(lat)*half;
   // The axes across NORTH: towards the Sun and to the side.
   var e1=sun.map(function(v,j){return v-lean*NORTH[j];}),l=Math.hypot(e1[0],e1[1],e1[2]),p=NORTH.map(function(v,j){return v*s+(e1[j]/l*Math.cos(a)+side[j]*Math.sin(a))*c;});
   var line=trace(p[0]*1.001,p[1]*1.001,p[2]*1.001,half>0?-1:1);
   if(line.closed&&half<0)return; // the same line already came from the north
   var q=line.list,run=0,seed=((k*7+i*13+(half<0?5:0))%17)/17;
   for(var j=4;j<q.length&&count<MAX;j+=4){
    var step=Math.hypot(q[j]-q[j-4],q[j+1]-q[j-3],q[j+2]-q[j-2]);
    data.set([q[j-4],q[j-3],q[j-2],q[j],q[j+1],q[j+2],(half<0?1:-1)*(run+seed*9+.01),line.closed?1:0],count*8);run+=step;count++;
   }
  });});
  return count;
 }
 // ---- Drawing.
 var HIDE='bool hidden(vec3 p,vec3 eye){vec3 d=p-eye;float a=dot(d,d),b=dot(eye,d),c=dot(eye,eye)-1.;float q=b*b-a*c;if(q<=0.)return false;float t=(-b-sqrt(q))/a;return t>0.&&t<.999;}';
 var LINE_V='attribute vec3 from;attribute vec3 to;attribute vec2 more;uniform vec2 viewport;uniform float thick;varying vec3 place;varying float run;varying float shut;varying float across;'
  +'void main(){vec4 a=projectionMatrix*modelViewMatrix*vec4(from,1.),b=projectionMatrix*modelViewMatrix*vec4(to,1.);if(a.w<.05||b.w<.05){gl_Position=vec4(2.,2.,2.,1.);return;}'
  +'vec2 d=(b.xy/b.w-a.xy/a.w)*viewport;float l=length(d);vec2 n=l>.001?vec2(-d.y,d.x)/l:vec2(0.,1.);vec4 p=mix(a,b,position.x);p.xy+=n*position.y*thick/viewport*p.w;'
  +'place=mix(from,to,position.x);run=abs(more.x)+length(to-from)*position.x;run*=more.x<0.?-1.:1.;shut=more.y;across=position.y;gl_Position=p;}';
 var LINE_F='precision highp float;uniform vec3 eye;uniform float time;varying vec3 place;varying float run;varying float shut;varying float across;'+HIDE
  +'void main(){if(hidden(place,eye))discard;float r=length(place);vec3 near=vec3(1.,.62,.25),mid=vec3(.36,.72,1.),far=vec3(.42,.36,1.);vec3 c=mix(near,mid,smoothstep(1.,2.1,r));c=mix(c,far,smoothstep(4.,14.,r));c=mix(vec3(.85,.42,1.)*.9,c,max(shut,1.-smoothstep(1.5,5.,r)));'
  +'float pulse=pow(.5+.5*cos(run*1.15-time*2.2),14.);float a=(.46+.75*pulse)*(1.-smoothstep(24.,38.,r))*(1.-.75*abs(across));gl_FragColor=vec4(c+pulse*.25,a);}';
 // Solar wind: every particle flies straight from the Sun and is pushed aside by the field.
 // Each particle is a short streak along its way.
 var WIND_V='attribute vec3 seed;uniform vec3 sun;uniform vec3 up;uniform vec3 side;uniform vec2 viewport;uniform float time;uniform float thick;varying vec3 place;varying float glow;varying float across;'
  +'float wall(float x){return x<11.6?4.9*pow(11.6-x,.44):0.;}vec3 way(float x,float ro,float a){float w=wall(x);return sun*x+(up*cos(a)+side*sin(a))*sqrt(ro*ro+w*w);}'
  +'void main(){float x=24.-mod(seed.x*64.+time*4.2*(.85+.3*fract(seed.y*7.)),64.),ro=24.*pow(seed.z,.62),a=seed.y*6.2831853,l=.9+.5*fract(seed.x*13.);vec3 p0=way(x,ro,a),p1=way(x-l,ro,a);'
  +'vec4 A=projectionMatrix*modelViewMatrix*vec4(p0,1.),B=projectionMatrix*modelViewMatrix*vec4(p1,1.);if(A.w<.3||B.w<.3){gl_Position=vec4(2.,2.,2.,1.);return;}vec2 d=(B.xy/B.w-A.xy/A.w)*viewport;float s=length(d);vec2 n=s>.001?vec2(-d.y,d.x)/s:vec2(0.,1.);vec4 p=mix(A,B,position.x);p.xy+=n*position.y*thick/viewport*p.w;'
  +'place=mix(p0,p1,position.x);across=position.y;glow=position.x*smoothstep(-40.,-22.,x)*(1.-smoothstep(17.,24.,x))*(.50+.70*exp(-ro/7.));gl_Position=p;}';
 var WIND_F='precision highp float;uniform vec3 eye;varying vec3 place;varying float glow;varying float across;'+HIDE+'void main(){if(hidden(place,eye))discard;gl_FragColor=vec4(1.,.80,.42,glow*(1.-.7*abs(across)));}';
 var host=null,parts=null,lastSun=null,lastBuild=0,cost=0,raf=0,zooming=null,labels=[];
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
 function build(g){
  var T=window.THREE,shape=new T.InstancedBufferGeometry();
  shape.setAttribute('position',new T.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));shape.setIndex([0,1,2,0,2,3]);
  var buffer=new T.InstancedInterleavedBuffer(data,8,1);buffer.setUsage(T.DynamicDrawUsage);
  shape.setAttribute('from',new T.InterleavedBufferAttribute(buffer,3,0));shape.setAttribute('to',new T.InterleavedBufferAttribute(buffer,3,3));shape.setAttribute('more',new T.InterleavedBufferAttribute(buffer,2,6));
  var eye={value:new T.Vector3()},time={value:0},common={transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide};
  var wires=new T.Mesh(shape,new T.ShaderMaterial(Object.assign({uniforms:{eye:eye,time:time,viewport:{value:new T.Vector2(1,1)},thick:{value:2}},vertexShader:LINE_V,fragmentShader:LINE_F},common)));
  var dust=new T.InstancedBufferGeometry(),seeds=new Float32Array(7800),x=11;for(var i=0;i<seeds.length;i++){x=(x*16807)%2147483647;seeds[i]=x/2147483647;}
  dust.setAttribute('position',shape.getAttribute('position'));dust.setIndex([0,1,2,0,2,3]);dust.setAttribute('seed',new T.InstancedBufferAttribute(seeds,3));dust.instanceCount=seeds.length/3;
  var size={value:new T.Vector2(1,1)},thick={value:2};
  wires.material.uniforms.viewport=size;wires.material.uniforms.thick=thick;
  var wind=new T.Mesh(dust,new T.ShaderMaterial(Object.assign({uniforms:{eye:eye,time:time,viewport:size,thick:thick,sun:{value:new T.Vector3()},up:{value:new T.Vector3()},side:{value:new T.Vector3()}},vertexShader:WIND_V,fragmentShader:WIND_F},common)));
  [wires,wind].forEach(function(o,i){o.name='rmEarthMagnet'+i;o.frustumCulled=false;o.renderOrder=950+i;o.raycast=function(){};g._group.add(o);});
  wires.onBeforeRender=function(renderer,scene,camera){
   eye.value.setFromMatrixPosition(camera.matrixWorld);g._group.worldToLocal(eye.value);time.value=still.matches?0:performance.now()/1000%7200;
   renderer.getDrawingBufferSize(size.value);thick.value=1.5*renderer.getPixelRatio();
   wires.material.uniformsNeedUpdate=true;
  };
  wind.onBeforeRender=function(){wind.material.uniformsNeedUpdate=true;};
  parts={wires:wires,wind:wind,buffer:buffer,shape:shape};host=g;lastSun=null;
  poles=poles||findPoles();
  labels=(cs()?['Severní magnetický pól','Jižní magnetický pól']:['North Magnetic Pole','South Magnetic Pole']).map(function(name){var el=window.rmCreateMapTooltip(g._container,name,'rm-countries-globe-label');el.style.position='absolute';el.style.zIndex='6';el.style.display='none';return el;});
 }
 function drop(){
  if(parts)[parts.wires,parts.wind].forEach(function(o){o.parent?.remove(o);o.geometry.dispose();o.material.dispose();});
  labels.forEach(function(el){el.remove();});labels=[];
  if(host)host.__rmGlobeTilesDirty=true;
  if(parts)window.map?.attributionControl?.removeAttribution(CREDIT);
  parts=host=null;
 }
 var CREDIT='Magnetic field: <a href="https://doi.org/10.5281/zenodo.14012302">IGRF-14</a> (IAGA), outer shape simplified';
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
  if(!lastSun||lastSun.dot(s)<.99998&&now-lastBuild>Math.max(140,cost*5)){
   aim(s);var began=performance.now();parts.shape.instanceCount=lines();cost=performance.now()-began;parts.buffer.needsUpdate=true;lastSun=s.clone();lastBuild=now;
   var u=parts.wind.material.uniforms;u.sun.value.fromArray(sun);u.up.value.fromArray(up);u.side.value.fromArray(side);
  }
  if(zooming){var t=Math.min(1,(now-zooming[0])/1400),e=t<.5?2*t*t:1-Math.pow(2-2*t,2)/2;g._zoom=zooming[1]*Math.pow(zooming[2]/zooming[1],e);if(t===1){zooming=null;g._syncUrl?.(true);}}
  if(!still.matches||zooming)g.__rmGlobeTilesDirty=true;
  place(g);
 }
 function sync(){if(active()){if(!raf&&!document.hidden)raf=requestAnimationFrame(step);}else if(parts)drop();}
 function toggle(){
  var next=!on(),g=globe();window.RMRouteIdentity.writeLayer(ID,next);
  if(g){
   // The field reaches far: step back to see it, and return when it goes.
   if(next&&g._zoom<12)zooming=[performance.now(),g._zoom,window.rmEarthGlobeZoomToState(-3)];
   else if(!next&&g._zoom>5.2&&!/(?:^|-)56(?:-|$)/.test(new URLSearchParams(location.search).get('v')||'')){g._zoom=window.rmEarthGlobeZoomToState(2);g.__rmGlobeTilesDirty=true;g._syncUrl?.(true);}
  }
  window.dispatchEvent(new Event('rm-earth-globe-options'));sync();
 }
 window.rmEarthMagnet={available:available,active:active,toggle:toggle,poles:function(){return poles||(poles=findPoles());},stats:function(){return {segments:parts?parts.shape.instanceCount:0};},compute:function(s){aim(s);return lines();}};
 ['rmroute','popstate','rm-earth-globe-options','pageshow'].forEach(function(type){window.addEventListener(type,sync);});document.addEventListener('visibilitychange',sync);
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);setInterval(sync,1000);sync();
})();
