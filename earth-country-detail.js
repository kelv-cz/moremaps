/* Earth Countries and Territories: source polygons rasterized locally at close zoom. */
window.rmUpdateEarthCountryDetail=function(g,z){
 if(!g||!g._group||!window.THREE)return;
 var old=g.__countryDetail;var baseKey=String(g._baseKey||'physical').toLowerCase();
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
