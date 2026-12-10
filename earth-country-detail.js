/* Earth Countries and Territories: source polygons rasterized locally at close zoom. */
window.rmUpdateEarthCountryDetail=function(g,z){
 if(!g||!g._group||!window.THREE)return;
 var old=g.__countryDetail;var baseKey=String(g._baseKey||'physical').toLowerCase();
 if(baseKey!=='blank'&&g.__rmVectorBordersActive){if(old)old.mesh.visible=false;if(g._countryLinesSphere)g._countryLinesSphere.visible=false;return;}
 if(z<6||g._emptyBaseVisible||g._iconMode||g._capitalsVisible){if(old)old.mesh.visible=false;if(g._countryLinesSphere)g._countryLinesSphere.visible=true;return;}
 var data=g._sourceData;if(!data||!data.features||!data.features.length)return;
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
  var rings=[],xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  poly.forEach(function(ring){var points=[],prev=lon;ring.forEach(function(p){var x=prev+delta(Number(p[0]),prev),y=Number(p[1]);prev=x;points.push([x,y]);xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);});rings.push(points);});
  if(xmax<west||xmin>east||ymax<south||ymin>north)return;
  c.beginPath();rings.forEach(function(points){points.forEach(function(p,i){var x=(p[0]-west)/(east-west)*4096,y=(north-p[1])/(north-south)*4096;if(i)c.lineTo(x,y);else c.moveTo(x,y);});c.closePath();});
  if(mode==='band'&&outlineOnly){c.save();try{c.clip('evenodd');}catch(_eClip){c.clip();}c.strokeStyle=featureColor||'#808080';c.globalAlpha=.8;c.lineWidth=outlineWidth;c.stroke();c.globalAlpha=1;c.strokeStyle='#808080';c.lineWidth=centerWidth;c.stroke();c.restore();}
  else if(mode==='center'){c.strokeStyle='#808080';c.globalAlpha=1;c.lineWidth=centerWidth;c.stroke();}
  else{c.globalAlpha=1;c.fill();c.stroke();}
 }
 data.features.forEach(function(f){c.fillStyle=rmSolidColorFromFeature(f,'color');var geo=f.geometry||{};if(geo.type==='Polygon')draw(geo.coordinates,outlineOnly?'band':'fill',c.fillStyle);if(geo.type==='MultiPolygon')geo.coordinates.forEach(function(p){draw(p,outlineOnly?'band':'fill',c.fillStyle);});});
 if(g._isEez&&window.json_countries){json_countries.features.forEach(function(f){var geo=f.geometry||{};if(geo.type==='Polygon')draw(geo.coordinates,'center');if(geo.type==='MultiPolygon')geo.coordinates.forEach(function(p){draw(p,'center');});});}
 var t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace||t.colorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;t.magFilter=THREE.LinearFilter;
 var geo=new THREE.SphereGeometry(1,128,96,(west+180)*Math.PI/180,(east-west)*Math.PI/180,(90-north)*Math.PI/180,(north-south)*Math.PI/180);
 var m=new THREE.MeshBasicMaterial({map:t,transparent:true,alphaTest:.01,opacity:g._frontGlobeMaterial.opacity,depthWrite:false,depthTest:false,side:THREE.FrontSide});
 var mesh=new THREE.Mesh(geo,m);mesh.renderOrder=2.5;mesh.raycast=function(){};
 if(old){g._group.remove(old.mesh);old.mesh.geometry.dispose();old.mesh.material.map.dispose();old.mesh.material.dispose();}
 g._group.add(mesh);if(g._countryLinesSphere)g._countryLinesSphere.visible=false;g.__countryDetail={mesh:mesh,group:g._group,data:data,z:z,baseKey:baseKey,lon:lon,lat:lat};
};

/* Screen-space vector borders for the non-blank Earth globe. Each segment is
   expanded in clip space, so its CSS width does not depend on zoom or latitude. */
(function(){
 var vertex=[
 'attribute vec3 endpointA; attribute vec3 endpointB; attribute vec3 edgeColor; attribute float inward;',
 'uniform vec2 viewport; uniform float radius; uniform float centerOnly;',
 'varying vec2 edgePoint; varying float edgeLength; varying float edgeSide; varying vec3 vColor;',
 'void main(){',
 ' vec3 a=(modelViewMatrix*vec4(endpointA,1.)).xyz,b=(modelViewMatrix*vec4(endpointB,1.)).xyz;',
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
 ' gl_Position=vec4(p*2./viewport,0.,1.);edgePoint=vec2(along,across);edgeLength=len;vColor=edgeColor;',
 '}'].join('\n');
 var fragment=[
 'uniform float radius;uniform float centerOnly;uniform float opacity;uniform vec3 centerColor;',
 'varying vec2 edgePoint;varying float edgeLength;varying float edgeSide;varying vec3 vColor;',
 'void main(){float dx=max(max(-edgePoint.x,edgePoint.x-edgeLength),0.);float dist=length(vec2(dx,edgePoint.y));',
 ' float alpha=1.-smoothstep(max(0.,radius-.5),radius+.5,dist);',
 ' if(centerOnly<.5)alpha*=smoothstep(-.5,.5,edgePoint.y*edgeSide);',
 ' if(alpha<=.001)discard;gl_FragColor=vec4(centerOnly>.5?centerColor:vColor,alpha*opacity);',
 '}'].join('\n');
 function lonDelta(a,b){return ((b-a+540)%360)-180;}
 function vector(lon,lat){var a=(lon+180)*Math.PI/180,b=lat*Math.PI/180,cl=Math.cos(b);return [-Math.cos(a)*cl,Math.sin(b),Math.sin(a)*cl];}
 function geometry(features,override){
  var aa=[],bb=[],cc=[],ss=[];
  features.forEach(function(f){
   var geom=f.geometry||{},polys=geom.type==='Polygon'?[geom.coordinates]:geom.type==='MultiPolygon'?geom.coordinates:[];
   var color=new THREE.Color(override||rmSolidColorFromFeature(f,'color'));
   polys.forEach(function(poly){(poly||[]).forEach(function(ring,ri){
    if(!ring||ring.length<2)return;
    var pts=[],prev=Number(ring[0][0]),area=0;
    ring.forEach(function(p){var x=prev+lonDelta(prev,Number(p[0]));pts.push([x,Number(p[1])]);prev=x;});
    for(var i=0;i<pts.length;i++){var p=pts[i],q=pts[(i+1)%pts.length];area+=p[0]*q[1]-q[0]*p[1];}
    var inward=(area>=0?1:-1)*(ri===0?1:-1);
    for(var j=0;j<pts.length;j++){
     var p=pts[j],q=pts[(j+1)%pts.length],dx=lonDelta(p[0],q[0]),dy=q[1]-p[1];
     if(!isFinite(dx)||!isFinite(dy)||Math.abs(dx)+Math.abs(dy)<1e-8)continue;
     var steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.5));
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
 function mesh(geo,radius,center,opacity,order,color){
  var m=new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{viewport:{value:new THREE.Vector2(1,1)},radius:{value:radius},centerOnly:{value:center?1:0},opacity:{value:opacity},centerColor:{value:new THREE.Color(color||'#808080')}},transparent:true,depthTest:false,depthWrite:false,side:THREE.DoubleSide});
  var obj=new THREE.Mesh(geo,m);obj.frustumCulled=false;obj.renderOrder=order;obj.raycast=function(){};return obj;
 }
 function release(group){if(!group)return;var seen=new Set();group.children.forEach(function(o){if(!seen.has(o.geometry)){seen.add(o.geometry);o.geometry.dispose();}o.material.dispose();});if(group.parent)group.parent.remove(group);}
 function make(data,eez,selected){
  var group=new THREE.Group(),g=geometry(data.features,selected?'#ffff00':null);
  group.add(mesh(g,selected?5:4,false,selected?1:.8,selected?2.72:2.5));
  // The grey center uses its own pass so shared borders are always crisp.
  group.add(mesh(g,.5,true,1,selected?2.73:2.6));
  if(eez&&window.json_countries?.features?.length){
   group.add(mesh(geometry(window.json_countries.features,'#7a7a7a'),.5,true,1,2.8,'#7a7a7a'));
  }
  return group;
 }
 window.rmUpdateEarthCountryVector=function(g){
  if(!g||!g._group||!g._renderer)return false;
  var state=g.__rmCountryVector;
  var enabled=String(g._baseKey||'').toLowerCase()!=='blank'&&!g._emptyBaseVisible&&g._globeFillOpacity()>0;
  if(!enabled){if(state){state.group.visible=false;if(state.selection)state.selection.visible=false;}return false;}
  var data=g._sourceData,land=g._isEez?window.json_countries:null;
  if(!data?.features?.length||!(g._renderer.capabilities.isWebGL2||g._renderer.extensions.has('ANGLE_instanced_arrays')))return false;
  try{
   if(!state||state.data!==data||state.land!==land||state.parent!==g._group){
    var group=make(data,g._isEez,false);g._group.add(group);
    if(state){release(state.group);release(state.selection);}
    state=g.__rmCountryVector={group:group,data:data,land:land,parent:g._group,selected:null,selection:null};
   }
   if(state.selected!==g._selectedFeature){
    release(state.selection);state.selection=null;state.selected=g._selectedFeature;
    if(state.selected){state.selection=make({features:[state.selected]},false,true);g._group.add(state.selection);}
   }
   var w=g._container.clientWidth||1,h=g._container.clientHeight||1;
   [state.group,state.selection].forEach(function(group){if(group){group.visible=true;group.children.forEach(function(o){o.material.uniforms.viewport.value.set(w,h);});}});
   if(g.__countryDetail)g.__countryDetail.mesh.visible=false;
   if(g._countryLinesSphere)g._countryLinesSphere.visible=false;
   return true;
  }catch(e){if(state){state.group.visible=false;if(state.selection)state.selection.visible=false;}return false;}
 };
})();
