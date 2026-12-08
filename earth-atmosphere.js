/* Earth-only atmospheric limb. Ray distance keeps the glow off map interiors. */
(function(){
 'use strict';
 var attached=[];
 function sync(){
  var map=window.map,T=window.THREE;if(!map||!T)return;
  var globes=[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});
  attached=attached.filter(function(e){if(globes.indexOf(e.g)!==-1&&e.group===e.g._group)return true;e.group.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();return false;});
  globes.forEach(function(g){
   if(attached.some(function(e){return e.g===g;}))return;
   var material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,side:T.BackSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec3 vPosition; varying vec3 vCentre; varying float vRadius; void main(){ vec4 p=modelViewMatrix*vec4(position,1.0); vPosition=p.xyz; vCentre=(modelViewMatrix*vec4(0.,0.,0.,1.)).xyz; vRadius=length(modelViewMatrix[0].xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader:'precision highp float; varying vec3 vPosition; varying vec3 vCentre; varying float vRadius; void main(){ float b=length(cross(vCentre,normalize(vPosition)))/vRadius; if(b<0.994)discard; float inner=smoothstep(0.994,1.001,b); float halo=exp(-pow(max(0.,b-1.)/0.012,1.5)); float edge=1.-smoothstep(1.04,1.065,b); float a=inner*halo*edge*0.22; vec3 blue=mix(vec3(0.12,0.38,0.95),vec3(0.24,0.49,0.78),exp(-abs(b-1.)/0.006)); gl_FragColor=vec4(blue,a); }'
   });
   var mesh=new T.Mesh(new T.SphereGeometry(1.065,160,112),material);mesh.renderOrder=6;mesh.raycast=function(){};
   g._group.add(mesh);attached.push({g:g,group:g._group,mesh:mesh});
  });
 }
 if(window.map)map.on('layeradd layerremove baselayerchange',function(){requestAnimationFrame(sync);});
 setInterval(sync,500);sync();
})();
