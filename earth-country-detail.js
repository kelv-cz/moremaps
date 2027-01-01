/* Earth Countries and Territories: source polygons rasterized locally at close zoom. */
window.rmUpdateEarthCountryDetail=function(g,z){
 if(!g||!g._group||!window.THREE)return;
 var old=g.__countryDetail;var baseKey=String(g._baseKey||'physical').toLowerCase();
 if((baseKey!=='blank'||(g.__rmCountryLODData&&g.__rmCountryLODData!==g._sourceData))&&g.__rmVectorBordersActive){if(old)old.mesh.visible=false;if(g._countryLinesSphere)g._countryLinesSphere.visible=false;return;}
 if(z<6||g._emptyBaseVisible||g._iconMode||g._capitalsVisible){if(old)old.mesh.visible=false;if(g._countryLinesSphere)g._countryLinesSphere.visible=window.rmEarthBorders.on()&&!g.__rmBlankEezBorderActive;return;}
 var data=g.__rmCountryLODData||g._sourceData;if(!data||!data.features||!data.features.length)return;
 function delta(a,b){return ((a-b+540)%360)-180;}
 var lon=((-g._rotY*180/Math.PI-90+180)%360+360)%360-180,lat=Math.max(-78,Math.min(78,g._rotX*180/Math.PI));
 var span=Math.max(12,132-(z-6)*13);
 if(old&&old.group===g._group&&old.data===data&&old.z===z&&old.baseKey===baseKey&&Math.abs(delta(lon,old.lon))<span*.15&&Math.abs(lat-old.lat)<span*.15){old.mesh.visible=true;old.mesh.material.opacity=g._frontGlobeMaterial.opacity;if(g._countryLinesSphere)g._countryLinesSphere.visible=false;return;}
 var west=lon-span/2,east=lon+span/2,south=Math.max(-89.9,lat-span/2),north=Math.min(89.9,lat+span/2);
 var canvas=document.createElement('canvas');canvas.width=4096;canvas.height=4096;
 var c=canvas.getContext('2d');c.lineWidth=g._isEez?.7:3;c.strokeStyle=g._isEez?'rgba(95,95,95,.9)':'rgba(70,70,70,.95)';c.lineJoin='round';
 var outlineOnly=String(g._baseKey||'').toLowerCase()!=='blank',outlineWidth=2,centerWidth=1;
 if(outlineOnly){try{var vh=Number(g._renderer&&g._renderer.domElement&&g._renderer.domElement.clientHeight)||window.innerHeight||720,distance=Number(g._camera&&g._camera.position&&g._camera.position.length())||3.1,fov=(Number(g._camera&&g._camera.fov)||38)*Math.PI/180,diameter=vh*Math.tan(Math.asin(1/Math.max(1.001,distance)))/Math.tan(fov/2),perPixel=canvas.width/(Math.PI*diameter)*(360/span);outlineWidth=Math.max(.01,Math.min(512,8*perPixel));centerWidth=Math.max(.01,Math.min(64,perPixel));}catch(_eWidth){}}
 function draw(poly,mode,featureColor){
  if(!poly||!poly.length)return;
  // Preserve the exact canonical rings used by the full-globe texture.
  // Sequential longitude unwrapping breaks polar rings: their closing edge
  // can jump a full revolution and paint a false fan outside Antarctica.
  var rings=[],xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  poly.forEach(function(ring){var points=[];ring.forEach(function(p){var x=Number(p[0]),y=Number(p[1]);if(!isFinite(x)||!isFinite(y))return;points.push([x,y]);xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);});rings.push(points);});
  if(ymax<south||ymin>north||!isFinite(xmin))return;
  // Repeat the canonical polygon on either side of the antimeridian as needed,
  // rather than altering its topology. Holes get the same longitude shift.
  var first=Math.ceil((west-xmax)/360),last=Math.floor((east-xmin)/360);
  for(var copy=first;copy<=last;copy++){
   var shift=copy*360;
   function borderPath(){rmGlobeBorderPath(c,rings,x=>(x+shift-west)/(east-west)*4096,y=>(north-y)/(north-south)*4096);}
   c.beginPath();rings.forEach(function(points){points.forEach(function(p,i){var x=(p[0]+shift-west)/(east-west)*4096,y=(north-p[1])/(north-south)*4096;if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.closePath();});
   if(mode==='band'&&outlineOnly){c.save();try{c.clip('evenodd');}catch(_eClip){c.clip();}borderPath();c.strokeStyle=featureColor||'#808080';c.globalAlpha=.8;c.lineWidth=outlineWidth;c.stroke();c.globalAlpha=1;c.strokeStyle='#808080';c.lineWidth=centerWidth;c.stroke();c.restore();}
   else if(mode==='center'){borderPath();c.strokeStyle='#808080';c.globalAlpha=1;c.lineWidth=centerWidth;c.stroke();}
   else{c.globalAlpha=1;try{c.fill('evenodd');}catch(_eFill){c.fill();}if(g._isEez){borderPath();c.stroke();}}
  }
 }
 data.features.forEach(function(f){c.fillStyle=rmSolidColorFromFeature(f,'color');var geo=f.geometry||{};if(geo.type==='Polygon')draw(geo.coordinates,outlineOnly?'band':'fill',c.fillStyle);if(geo.type==='MultiPolygon')geo.coordinates.forEach(function(p){draw(p,outlineOnly?'band':'fill',c.fillStyle);});});
 if(g._isEez&&window.rmEarthBorders.on()&&window.json_countries&&(outlineOnly||!g.__rmBlankEezBorderActive)){json_countries.features.forEach(function(f){var geo=f.geometry||{};if(geo.type==='Polygon')draw(geo.coordinates,'center');if(geo.type==='MultiPolygon')geo.coordinates.forEach(function(p){draw(p,'center');});});}
 var t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace||t.colorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;
 var geo=new THREE.SphereGeometry(1,128,96,(west+180)*Math.PI/180,(east-west)*Math.PI/180,(90-north)*Math.PI/180,(north-south)*Math.PI/180);
 var m=new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.01,opacity:g._frontGlobeMaterial.opacity,depthWrite:false,depthTest:false,side:THREE.FrontSide});
 var mesh=new THREE.Mesh(geo,m);mesh.renderOrder=2.5;mesh.raycast=function(){};
 if(old){g._group.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.map.dispose();old.mesh.material.dispose();}
 g._group.add(mesh);g.__rmGlobeTilesDirty=true;if(g._countryLinesSphere)g._countryLinesSphere.visible=false;g.__countryDetail={mesh:mesh,group:g._group,data:data,z:z,baseKey:baseKey,lon:lon,lat:lat};
};

/* Screen-space vector borders for the non-blank Earth globe. Each segment is
   expanded in clip space, so its CSS width does not depend on zoom or latitude. */
(function(){
 // Lines follow the mountains of the Physical layer (rmEarthMountains).
 var relief=window.rmEarthReliefUniforms=window.rmEarthReliefUniforms||{heightMap:{value:null},heightScale:{value:0}};
 var vertex=[
 'uniform sampler2D heightMap;uniform float heightScale;',
 'vec3 raised(vec3 p){if(heightScale<=0.)return p;vec3 q=normalize(p);return p*(1.+heightScale*texture2D(heightMap,vec2(fract(atan(q.z,-q.x)/6.28318531),.5-asin(clamp(q.y,-1.,1.))/3.14159265)).r);}',
 'attribute vec3 endpointA; attribute vec3 endpointB; attribute vec3 edgeColor; attribute float inward;',
 'uniform vec2 viewport; uniform float radius; uniform float centerOnly;',
 'varying vec2 edgePoint; varying float edgeLength; varying float edgeSide; varying vec3 vColor;',
 'void main(){',
 ' vec3 a=(modelViewMatrix*vec4(raised(endpointA),1.)).xyz,b=(modelViewMatrix*vec4(raised(endpointB),1.)).xyz;',
 ' vec3 c=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;',
 ' float fa=dot(a-c,-a),fb=dot(b-c,-b);',
 ' if(fa<=0.&&fb<=0.){gl_Position=vec4(2.,2.,2.,1.);edgePoint=vec2(0.);edgeLength=0.;edgeSide=1.;vColor=edgeColor;return;}',
 ' if(fa<0.)a=mix(a,b,clamp(fa/(fa-fb),0.,1.));',
 ' if(fb<0.)b=mix(b,a,clamp(fb/(fb-fa),0.,1.));',
 ' vec4 ca=projectionMatrix*vec4(a,1.),cb=projectionMatrix*vec4(b,1.);',
 ' if(ca.w<=0.001||cb.w<=0.001){gl_Position=vec4(2.,2.,2.,1.);edgePoint=vec2(0.);edgeLength=0.;edgeSide=1.;vColor=edgeColor;return;}',
 ' vec2 pa=ca.xy/ca.w*viewport*.5,pb=cb.xy/cb.w*viewport*.5;',
 ' vec2 d=pb-pa;float len=length(d);vec2 t=d/max(len,0.0001);vec2 n=vec2(-t.y,t.x);',
 ' vec3 normal=mat3(modelViewMatrix)*normalize(cross(endpointA,endpointB))*inward;',
 ' vec3 mid=(a+b)*.5;vec4 cm=projectionMatrix*vec4(mid,1.),ci=projectionMatrix*vec4(mid+normal*.01,1.);',
 ' edgeSide=dot((ci.xy/ci.w-cm.xy/cm.w)*viewport,n)>=0.?1.:-1.;',
 ' float pad=radius+1.;float along=mix(-pad,len+pad,position.x);float across=position.y*pad;',
 ' vec2 p=pa+t*along+n*across;',
 // Among the mountains a line hides behind them; it is tested a little in front of its place.
 ' float deep=0.;if(heightScale>0.){vec4 q=projectionMatrix*vec4(mix(a,b,clamp(along/max(len,.0001),0.,1.))*.993,1.);deep=q.z/q.w;}',
 ' gl_Position=vec4(p*2./viewport,deep,1.);edgePoint=vec2(along,across);edgeLength=len;vColor=edgeColor;',
 '}'].join('\n');
 var fragment=[
 'uniform float radius;uniform float centerOnly;uniform float opacity;uniform vec3 centerColor;uniform float coveragePass;',
 'varying vec2 edgePoint;varying float edgeLength;varying float edgeSide;varying vec3 vColor;',
 'void main(){float dx=max(max(-edgePoint.x,edgePoint.x-edgeLength),0.);float dist=length(vec2(dx,edgePoint.y));',
 ' float alpha=clamp(radius+.5-dist,0.,1.);',
 ' if(centerOnly<.5)alpha*=clamp(edgePoint.y*edgeSide+.5,0.,1.);',
 ' if(alpha<=.001||(coveragePass==1.&&alpha<.999)||(coveragePass==2.&&alpha>=.999)||(coveragePass==3.&&alpha<.5))discard;if(coveragePass==3.)alpha=1.;gl_FragColor=vec4(centerOnly>.5?centerColor:vColor,alpha*opacity);',
 '}'].join('\n');
 // Degrees per straight piece. Two degrees bend by less than a tenth of a
 // pixel in the whole-globe views that use thinned borders.
 var arcStep=.5;
 function lonDelta(a,b){return ((b-a+540)%360)-180;}
 function vector(lon,lat){var a=(lon+180)*Math.PI/180,b=lat*Math.PI/180,cl=Math.cos(b);return [-Math.cos(a)*cl,Math.sin(b),Math.sin(a)*cl];}
 function geometry(features,override){
  var aa=[],bb=[],cc=[],ss=[];
  features.forEach(function(f){
   var geom=f.geometry||{},polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];
   var color=new THREE.Color(override||rmSolidColorFromFeature(f,'color')),cuts=window.rmCountryDetailLOD?.cutSet(f),ringIndex=0;
   polys.forEach(function(poly){(poly||[]).forEach(function(ring,ri){
    var skip=cuts?.get(ringIndex++);
    if(!ring||ring.length<2)return;
    var pts=[],prev=Number(ring[0][0]),area=0;
    ring.forEach(function(p){var x=prev+lonDelta(prev,Number(p[0]));pts.push([x,Number(p[1])]);prev=x;});
    for(var i=0;i<pts.length;i++){var p=pts[i],q=pts[(i+1)%pts.length];area+=p[0]*q[1]-q[0]*p[1];}
    var inward=(area>=0?1:-1)*(ri===0?1:-1);
    for(var j=0;j<pts.length;j++){
     if(skip?.has(j)||rmGlobeDateLineCut(ring[j],ring[(j+1)%ring.length]))continue;
     var p=pts[j],q=pts[(j+1)%pts.length],dx=lonDelta(p[0],q[0]),dy=q[1]-p[1];
     if(!isFinite(dx)||!isFinite(dy)||Math.abs(dx)+Math.abs(dy)<1e-8)continue;
     var steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/arcStep));
     for(var k=0;k<steps;k++){
      var a=vector(p[0]+dx*k/steps,p[1]+dy*k/steps),b=vector(p[0]+dx*(k+1)/steps,p[1]+dy*(k+1)/steps);
      if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<1e-8)continue;
      aa.push(a[0],a[1],a[2]);bb.push(b[0],b[1],b[2]);cc.push(color.r,color.g,color.b);ss.push(inward);
     }
    }
   });});
  });
  var g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,0,1,0,1,1,0],3));
  g.setIndex([0,1,2,2,1,3]);g.instanceCount=ss.length;
  g.setAttribute('endpointA',new THREE.InstancedBufferAttribute(new Float32Array(aa),3));
  g.setAttribute('endpointB',new THREE.InstancedBufferAttribute(new Float32Array(bb),3));
  g.setAttribute('edgeColor',new THREE.InstancedBufferAttribute(new Float32Array(cc),3));
  g.setAttribute('inward',new THREE.InstancedBufferAttribute(new Float32Array(ss),1));
  return g;
 }
 // Triangulate the selected polygon (including holes) into a spherical stencil.
 // Boundary subdivision matches the stroke geometry; interior triangles are
 // further subdivided to follow the globe rather than cutting through it.
 function polygonMask(features,ref,order,fillColor,canonical){
  var pos=[];
  function ringPoints(ring,anchor){
   var pts=[],prev=anchor;
   (ring||[]).forEach(function(p){
    var x=canonical?Number(p[0]):prev+lonDelta(prev,Number(p[0])),y=Number(p[1]);
    if(isFinite(x)&&isFinite(y)){pts.push(new THREE.Vector2(x,y));prev=x;}
   });
   if(pts.length>1&&Math.abs(canonical?pts[0].x-pts[pts.length-1].x:lonDelta(pts[0].x,pts[pts.length-1].x))<1e-8&&Math.abs(pts[0].y-pts[pts.length-1].y)<1e-8)pts.pop();
   var out=[];
   for(var i=0;i<pts.length;i++){
    var a=pts[i],b=pts[(i+1)%pts.length],dx=canonical?b.x-a.x:lonDelta(a.x,b.x),dy=b.y-a.y;
    var steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/arcStep));
    if(canonical)out.push(a);
    for(var j=canonical?1:0;j<steps;j++)out.push(new THREE.Vector2(a.x+dx*j/steps,a.y+dy*j/steps));
   }
   return out;
  }
  // Each shared corner or subdivision midpoint is projected once per mask.
  // Keep the triangle stream in its original order, including repeated vertices.
  function appendPoint(p){
   var i=p.positionOffset;
   if(i!==undefined){pos.push(pos[i],pos[i+1],pos[i+2]);return;}
   var v=vector(p.x,p.y);
   p.positionOffset=pos.length;
   pos.push(v[0],v[1],v[2]);
  }
  function emit(a,b,c,depth){
   var ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a);
   if(depth<18&&Math.max(ab,bc,ca)>9){
    var m;
    if(ab>=bc&&ab>=ca){m=a.clone().lerp(b,.5);emit(a,m,c,depth+1);emit(m,b,c,depth+1);}
    else if(bc>=ca){m=b.clone().lerp(c,.5);emit(a,b,m,depth+1);emit(a,m,c,depth+1);}
    else{m=c.clone().lerp(a,.5);emit(a,b,m,depth+1);emit(m,b,c,depth+1);}
    return;
   }
   if(canonical){appendPoint(a);appendPoint(b);appendPoint(c);return;}
   [a,b,c].forEach(function(p){var v=vector(p.x,p.y);pos.push(v[0],v[1],v[2]);});
  }
  features.forEach(function(f){
   var geom=f.geometry||{},polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];
   polys.forEach(function(poly){
    if(!poly?.[0]?.length)return;
    var outer=ringPoints(poly[0],Number(poly[0][0][0]));
    if(outer.length<3)return;
    var anchor=outer.reduce(function(sum,p){return sum+p.x;},0)/outer.length;
    var holes=poly.slice(1).map(function(r){return ringPoints(r,anchor);}).filter(function(r){return r.length>=3;});
    var faces=THREE.ShapeUtils.triangulateShape(outer,holes),points=outer.concat.apply(outer.slice(),holes);
    faces.forEach(function(face){emit(points[face[0]],points[face[1]],points[face[2]],0);});
   });
  });
  var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  var material=new THREE.ShaderMaterial({
   vertexShader:'varying vec3 vPos;varying vec3 vCenter;void main(){vPos=(modelViewMatrix*vec4(position,1.)).xyz;vCenter=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz;gl_Position=projectionMatrix*vec4(vPos,1.);}',
   fragmentShader:'uniform vec3 fillColor;varying vec3 vPos;varying vec3 vCenter;void main(){if(dot(vPos-vCenter,-vPos)<=0.)discard;gl_FragColor=vec4(fillColor,1.);}',
   uniforms:{fillColor:{value:new THREE.Color(fillColor||'#000000')}},colorWrite:!!fillColor,depthTest:false,depthWrite:false,transparent:true,side:THREE.DoubleSide,
   stencilWrite:true,stencilRef:ref,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp
  });
  var obj=new THREE.Mesh(geo,material);obj.renderOrder=order;obj.frustumCulled=false;obj.raycast=function(){};return obj;
 }
 function mesh(geo,radius,center,opacity,order,color){
  var m=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{heightMap:relief.heightMap,heightScale:relief.heightScale,viewport:{value:new THREE.Vector2(1,1)},radius:{value:radius},centerOnly:{value:center?1:0},opacity:{value:opacity},centerColor:{value:new THREE.Color(color||'#808080')},coveragePass:{value:0}},transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide});
  var obj=new THREE.Mesh(geo,m);obj.frustumCulled=false;obj.renderOrder=order;obj.raycast=function(){};
  obj.onBeforeRender=function(){m.depthTest=obj.renderOrder>4&&relief.heightScale.value>0;};return obj;
 }
 function release(group){if(!group)return;var seen=new Set();group.children.forEach(function(o){if(!o.__rmBorrowedGeometry&&!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}o.material.dispose();});if(group.parent)group.parent.remove(group);}
 // Each palette color has its own stencil ID, so no stroke may bleed
 // into another color or into the sea. Draw the full-width round stroke,
 // then clip it exactly as the flat Canvas renderer does.
 function clippedStroke(obj,ref,core){
  var m=obj.material;
  m.stencilWrite=true;m.stencilRef=ref;m.stencilFunc=THREE.EqualStencilFunc;
  m.stencilFuncMask=255;
  m.stencilFail=m.stencilZFail=THREE.KeepStencilOp;
  m.stencilZPass=core?THREE.InvertStencilOp:THREE.KeepStencilOp;
  m.stencilWriteMask=core?128:0;
  return obj;
 }
 // Whole-globe views do not need every point of a coast: most segments are
 // shorter than a pixel. Drop points that move the line by less than the
 // tolerance (degrees). Date line and pole points keep their exact place.
 var simplified=new WeakMap();
 function thinRing(ring,tolerance){
  var n=ring.length;if(n<6)return ring;
  var keep=new Uint8Array(n),limit=tolerance*tolerance,stack=[],far=0,best=-1;
  for(var i=0;i<n;i++){
   var x=ring[i][0],y=ring[i][1],d=(x-ring[0][0])*(x-ring[0][0])+(y-ring[0][1])*(y-ring[0][1]);
   if(d>best){best=d;far=i;}
   if(Math.abs(x)>179.9||Math.abs(y)>89)keep[i]=1;
  }
  keep[0]=keep[far]=keep[n-1]=1;
  for(var s=0,e=1;e<n;e++)if(keep[e]){stack.push(s,e);s=e;}
  while(stack.length){
   var b=stack.pop(),a=stack.pop();if(b-a<2)continue;
   var ax=ring[a][0],ay=ring[a][1],dx=ring[b][0]-ax,dy=ring[b][1]-ay,len=dx*dx+dy*dy,max=0,at=0;
   for(var i=a+1;i<b;i++){
    var px=ring[i][0]-ax,py=ring[i][1]-ay,t=len?Math.max(0,Math.min(1,(px*dx+py*dy)/len)):0,ex=px-t*dx,ey=py-t*dy,q=ex*ex+ey*ey;
    if(q>max){max=q;at=i;}
   }
   if(max>limit){keep[at]=1;stack.push(a,at,at,b);}
  }
  var out=ring.filter(function(_,i){return keep[i];});
  return out.length<4?ring:out;
 }
 function thin(features,tolerance){
  if(!tolerance)return features;
  var levels=simplified.get(features);if(!levels)simplified.set(features,levels={});
  return levels[tolerance]||(levels[tolerance]=features.map(function(f){
   var g=f.geometry||{};if(g.type!=='Polygon'&&g.type!=='MultiPolygon')return f;
   function poly(p){return p.map(function(ring){return thinRing(ring,tolerance);});}
   return Object.assign({},f,{geometry:{type:g.type,coordinates:g.type==='Polygon'?poly(g.coordinates):g.coordinates.map(poly)}});
  }));
 }
 // The coarsest level that stays within the given device pixels at the globe center.
 function thinLevel(g,data,pixels){
  if(data.__rmOSMTiled)return 0;
  var h=g._renderer.domElement.height||1,distance=Math.max(1e-3,g._camera.position.z-1);
  var perDegree=h/(2*Math.tan(g._camera.fov*Math.PI/360))/distance*Math.PI/180;
  return [.2,.1,.05,.025,.012].find(function(t){return t*perDegree<=pixels;})||0;
 }
 function make(data,eez,selected,flagFill,blank,borrowed,tolerance){
  arcStep=Math.max(.5,Math.min(2,(tolerance||0)*20));
  try{return build(data,eez,selected,flagFill,blank,borrowed,tolerance);}finally{arcStep=.5;}
 }
 function build(data,eez,selected,flagFill,blank,borrowed,tolerance){
  if(tolerance)data={features:thin(data.features,tolerance),__rmLand:data.__rmLand};
  var group=new THREE.Group();
  if(blank){
   if(selected){group.add(polygonMask(data.features,127,2.7,'#ffff00'));return group;}
   var colors=new Map();data.features.forEach(function(f){var c=rmSolidColorFromFeature(f,'color');if(!colors.has(c))colors.set(c,[]);colors.get(c).push(f);});
   var ref=0;colors.forEach(function(fs,c){group.add(polygonMask(fs,++ref,2.4,c));});
   var lines=mesh(geometry(data.features,'#808080'),.5,true,1,2.6);if(!eez)group.__rmBorders=[lines];group.add(lines);return group;
  }
  if(selected){
   var g=borrowed?borrowed.geo:geometry(data.features,'#ffff00');
   // Separate ID prevents a normal country mask from leaking yellow outside
   // the selected feature. Replace all bits, including the coverage bit.
   var order=flagFill?4.1:2.7;
   if(borrowed){var mask=new THREE.Mesh(borrowed.mask.geometry,borrowed.mask.material.clone());mask.material.stencilRef=127;mask.renderOrder=order;mask.frustumCulled=false;mask.raycast=function(){};mask.__rmBorrowedGeometry=true;group.add(mask);}else group.add(polygonMask(data.features,127,order));
   var style=window.rmEarthActiveAreaStyle;
   // Equal 1px dark edges on each side of the 7px yellow band.
   group.add(clippedStroke(mesh(g,style.band+2*style.edge,true,1,order+.01,style.dark),127,false));
   group.add(clippedStroke(mesh(g,style.band+style.edge,true,1,order+.02,style.yellow),127,false));
   group.add(clippedStroke(mesh(g,style.edge,true,1,order+.03,style.dark),127,false));
   if(borrowed)group.children.forEach(function(obj){obj.__rmBorrowedGeometry=true;});
  }else{
   var byColor=new Map();
   data.features.forEach(function(f){
    var color=rmSolidColorFromFeature(f,'color');
    if(!byColor.has(color))byColor.set(color,[]);
    byColor.get(color).push(f);
   });
   var ref=0;group.__rmCountryParts=new Map();group.__rmBorders=[];
   byColor.forEach(function(features,color){
    var id=++ref;
    // All masks precede all colored strokes; overlaps use the last mask.
    var mask=polygonMask(features,id,2.4);group.add(mask);
    var geo=geometry(features,color);
    // Mark fully covered pixels once, preventing dark stripes from alpha
    // stacking at the many overlapping segment ends.
    var core=clippedStroke(mesh(geo,4,true,.8,2.5,color),id,true);
    core.material.uniforms.coveragePass.value=1;
    group.add(core);
    // Antialias only the remaining outer fringe, never the filled core.
    var fringe=clippedStroke(mesh(geo,4,true,.8,2.51,color),id,false);
    fringe.material.uniforms.coveragePass.value=2;
    group.add(fringe);
    var center=mesh(geo,.5,true,1,2.6);group.add(center);if(!eez)group.__rmBorders.push(center);
    if(data.__rmOSMTiled&&features.length===1)group.__rmCountryParts.set(features[0],{geo:geo,mask:mask,objects:[mask,core,fringe,center]});
   });
  }
  const outlines=data.__rmLand||window.json_countries;
  if(eez&&outlines?.features?.length){
   var land=mesh(geometry(thin(outlines.features,tolerance),'#808080'),.5,true,1,5.1);group.__rmBorders.push(land);group.add(land);
  }
  return group;
 }
 // Reuse the Countries stencil and screen-space stroke for thematic globe layers.
 function segmentGeometry(segments){
  // Allocate endpoint buffers once. Each half-degree subdivision shares
  // its last point with the next one. Coincident endpoints are skipped.
  var steps=new Uint32Array(segments.length),count=0;
  for(var i=0;i<segments.length;i++){
   var e=segments[i],p=e.a,q=e.b;
   count+=steps[i]=Math.max(1,Math.ceil(Math.max(Math.abs(lonDelta(p[0],q[0])),Math.abs(q[1]-p[1]))/.5));
  }
  var aa=new Float32Array(count*3),bb=new Float32Array(count*3),n=0;
  for(var i=0;i<segments.length;i++){
   var e=segments[i],p=e.a,q=e.b,dx=lonDelta(p[0],q[0]),dy=q[1]-p[1],size=steps[i];
   var a=vector(p[0],p[1]);
   for(var k=1;k<=size;k++){
    var b=vector(p[0]+dx*k/size,p[1]+dy*k/size);
    if(Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])>=1e-8){
     aa[n]=a[0];aa[n+1]=a[1];aa[n+2]=a[2];
     bb[n]=b[0];bb[n+1]=b[1];bb[n+2]=b[2];n+=3;
    }
    a=b;
   }
  }
  var g=new THREE.InstancedBufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,1,-1,0,0,1,0,1,1,0],3));
  g.setIndex([0,1,2,2,1,3]);g.instanceCount=n/3;
  g.setAttribute('endpointA',new THREE.InstancedBufferAttribute(aa.subarray(0,n),3));
  g.setAttribute('endpointB',new THREE.InstancedBufferAttribute(bb.subarray(0,n),3));
  g.setAttribute('edgeColor',new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1),3));
  g.setAttribute('inward',new THREE.InstancedBufferAttribute(new Float32Array(n/3).fill(1),1));
  return g;
 }
 window.rmEarthGlobeVectorTools={polygonMask,segmentGeometry,stroke:mesh,release,countryOutlines:function(features){return mesh(geometry(features,'#7a7a7a'),.5,true,1,5.1,'#7a7a7a');}};
 // The same grey line above every globe layer. Countries and Economic Zones
 // have it in their own group; there it is only shown or hidden.
 window.rmUpdateEarthBorders=function(g){
  if(!g?._group||!g._renderer)return;
  var on=window.rmEarthBorders.on()&&!!window.rmEarthBorders.place(),own=g.__rmCountryVector,shown=!!own?.group?.visible;
  var lifted=window.rmEarthBorders.lifted();
  if(shown)own.group.__rmBorders?.forEach(function(o){if(o.__order===undefined)o.__order=o.renderOrder;o.renderOrder=lifted?5.1:o.__order;o.visible=on&&!own.borrowed?.objects.includes(o);});
  var data=g.__rmBordersData||window.json_countries,state=g.__rmBorders;
  var wanted=on&&!shown&&!g.__rmBlankEezBorderActive&&data?.features?.length&&(g._renderer.capabilities.isWebGL2||g._renderer.extensions.has('ANGLE_instanced_arrays'));
  if(state&&(!wanted||state.data!==data||state.parent!==g._group)){Object.values(state.levels).forEach(function(o){o.parent?.remove(o);o.geometry.dispose();o.material.dispose();});state=g.__rmBorders=null;g.__rmGlobeTilesDirty=true;}
  if(!wanted)return;
  if(!state)state=g.__rmBorders={data:data,parent:g._group,levels:{},line:null};
  var moving=!!g._drag||!!g._labelPainter?.active&&performance.now()-g.__rmLabelMovedAt<(g.__rmLabelPause||180);
  if(!state.line||!moving){
   var level=thinLevel(g,data,.5),line=state.levels[level];
   if(!line){
    arcStep=Math.max(.5,Math.min(2,level*20));
    try{line=state.levels[level]=mesh(geometry(thin(data.features,level),'#808080'),.5,true,1,5.1);}finally{arcStep=.5;}
    line.name='rmEarthBorders';g._group.add(line);
   }
   if(state.line!==line){if(state.line)state.line.visible=false;line.visible=true;state.line=line;}
  }
  var rect=g._renderer.domElement.getBoundingClientRect(),uniforms=state.line.material.uniforms;
  uniforms.viewport.value.set(rect.width||1,rect.height||1);
  var photoBorders=['national-plants','national-animals','landmarks','leaders'].some(key=>window.RMLayers?.isActive(key));
  uniforms.radius.value=photoBorders?1:.5;
  uniforms.centerColor.value.set(photoBorders?'#ffffff':'#808080');
  // Layers with columns cover the whole globe at order 20-21.
  state.line.renderOrder=g._group.children.some(function(o){return o!==state.line&&o.visible&&(o.renderOrder>=20||o.children.some(function(c){return c.visible&&c.renderOrder>=20;}));})?22:5.1;
 };
 window.rmUpdateEarthCountryVector=function(g){
  if(!g||!g._group||!g._renderer)return false;
  g.__rmVectorSelectionActive=false;
  var state=g.__rmCountryVector;
  var visible=!g._emptyBaseVisible&&g._globeFillOpacity()>0;
  var detail=g.__rmCountryLODData,blank=visible&&detail&&detail!==g._sourceData&&String(g._baseKey||'').toLowerCase()==='blank';
  var enabled=visible&&(String(g._baseKey||'').toLowerCase()!=='blank'||blank);
  var flagFill=!!window.rmEarthFlagFill?.on(g._iconMode)&&!!window.rmEarthFlagFill?.ready();
  // The atlas already includes country borders; do not build normal country vector meshes behind it, even while loading.
  if(window.rmEarthFlagFill?.on(g._iconMode))enabled=false;
  var selected=flagFill?g.__rmFlagFillSelected:enabled?g._selectedFeature:null;
  var data=detail||g._sourceData,land=g._isEez?(detail?.__rmLand||window.json_countries):null;
  if(selected&&detail&&!flagFill)selected=window.rmCountryDetailLOD.feature(detail,selected);
  // Blank EEZ uses a dedicated screen-space national boundary layer above
  // both the raster fill and the selected yellow fill (renderOrder 5).
  var supportsVector=g._renderer.capabilities.isWebGL2||g._renderer.extensions.has('ANGLE_instanced_arrays');
  var wantBlankBorders=window.rmEarthBorders.on()&&visible&&(!enabled||blank)&&g._isEez&&land?.features?.length&&supportsVector;
  var borderState=g.__rmBlankEezBorders;
  g.__rmBlankEezBorderActive=false;
  try{
   if(borderState&&(borderState.data!==land||borderState.group.parent!==g._group)){release(borderState.group);borderState=g.__rmBlankEezBorders=null;}
   if(wantBlankBorders){
    if(!borderState){
     var borderGroup=new THREE.Group();
     borderGroup.add(mesh(geometry(land.features,'#808080'),.5,true,1,5.1));
     g._group.add(borderGroup);
     borderState=g.__rmBlankEezBorders={data:land,group:borderGroup};
     // Drop the existing close-zoom tile so it cannot retain duplicate lines.
     if(g.__countryDetail){var old=g.__countryDetail.mesh;old.parent?.remove(old);old.geometry.dispose();old.material.map.dispose();old.material.dispose();g.__countryDetail=null;}
    }
    var borderRect=g._renderer.domElement.getBoundingClientRect();
    borderState.group.children[0].material.uniforms.viewport.value.set(borderRect.width||1,borderRect.height||1);
    borderState.group.visible=true;g.__rmBlankEezBorderActive=true;
    if(g._countryLinesSphere)g._countryLinesSphere.visible=false;
   }else if(borderState)borderState.group.visible=false;
  }catch(e){if(borderState)borderState.group.visible=false;}
  if((!enabled&&!selected)||!data?.features||(!data.features.length&&!data.__rmOSMTiled)||!supportsVector){
   if(state){if(state.group)state.group.visible=false;if(state.selection)state.selection.visible=false;}
   return false;
  }
  try{
   if(!state||state.data!==data||state.land!==land||state.parent!==g._group||state.blank!==!!blank){
    if(state){release(state.selection);Object.values(state.levels).forEach(release);}
    state=g.__rmCountryVector={group:null,levels:{},data:data,land:land,parent:g._group,selected:null,selection:null,blank:!!blank};
   }
   if(enabled&&!flagFill){
    // A moving globe uses the next coarser borders without their soft outer
    // fringe. Both return when it settles.
    var moving=!blank&&!!g._labelPainter?.active&&performance.now()-g.__rmLabelMovedAt<(g.__rmLabelPause||180);
    var level=blank?0:thinLevel(g,data,.5),rough=blank?0:thinLevel(g,data,1),build=function(value){
     var made=state.levels[value]=make(data,g._isEez,false,false,blank,null,value);made.visible=false;g._group.add(made);return made;
    };
    if(moving)level=state.levels[rough]?rough:state.levels[level]?level:rough;
    else if(!state.levels[rough]&&rough!==level){
     clearTimeout(state.idle);
     state.idle=setTimeout(function(){if(g.__rmCountryVector===state&&g._group===state.parent&&!g._drag&&!state.levels[rough]){build(rough);if(state.group&&state.levels[rough]!==state.group)state.levels[rough].visible=false;}},500);
    }
    var group=state.levels[level]||build(level);
    group.children.forEach(function(o){
     var pass=o.material.uniforms?.coveragePass;if(!pass?.value)return;
     if(pass.value===2){if(!state.borrowed?.objects.includes(o))o.visible=!moving;}
     else pass.value=moving?3:1;
    });
    if(state.group!==group){if(state.group)state.group.visible=false;state.group=group;}
   }
   if(state.selected!==selected||state.flagFill!==flagFill){
    state.flagFill=flagFill;
    release(state.selection);state.selection=null;state.selected=null;
    if(state.borrowed){state.borrowed.objects.forEach(o=>o.visible=true);state.borrowed=null;}
    if(selected){var part=!blank&&!flagFill?state.group?.__rmCountryParts?.get(selected):null;state.selection=make({features:[selected]},false,true,flagFill,blank,part);g._group.add(state.selection);state.selected=selected;if(part){part.objects.forEach(o=>o.visible=false);state.borrowed=part;}}
   }
   var rect=g._renderer.domElement.getBoundingClientRect(),w=rect.width||1,h=rect.height||1;
   [state.group,state.selection].forEach(function(group){if(group&&(group.__rmViewportW!==w||group.__rmViewportH!==h)){group.__rmViewportW=w;group.__rmViewportH=h;group.children.forEach(function(o){if(o.material.uniforms.viewport)o.material.uniforms.viewport.value.set(w,h);});}});
   if(state.group)state.group.visible=enabled&&!flagFill;
   if(state.selection)state.selection.visible=!!selected;
   g.__rmVectorSelectionActive=!!(selected&&state.selection);
   if(enabled){
    if(g.__countryDetail)g.__countryDetail.mesh.visible=false;
    if(g._countryLinesSphere)g._countryLinesSphere.visible=false;
   }
   return enabled||flagFill;
  }catch(e){if(state){if(state.group)state.group.visible=false;if(state.selection)state.selection.visible=false;}return false;}
 };
})();
