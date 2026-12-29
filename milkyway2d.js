/* Original Milky Way artwork and catalogue on the shared native flat scene. */
(function(){
  'use strict';
  function mwGrid(lyPerUnit,sunZ){
    var grid=new THREE.Group(),rings=[],spokes=[],radius=60000/lyPerUnit;
    function line(arr,x,z,X,Z){arr.push(x,0,z,X,0,Z);}
    for(var r=10000;r<=60000;r+=10000){var u=r/lyPerUnit;for(var i=0;i<144;i++){var a=i*Math.PI/72,b=(i+1)*Math.PI/72;line(rings,u*Math.sin(a),sunZ-u*Math.cos(a),u*Math.sin(b),sunZ-u*Math.cos(b));}}
    for(var l=0;l<360;l+=30){var a=l*Math.PI/180;line(spokes,0,sunZ,radius*Math.sin(a),sunZ-radius*Math.cos(a));}
    function draw(data,opacity){var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(data,3));var obj=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x9ac4d9,transparent:true,opacity:opacity,depthTest:false,depthWrite:false}));obj.renderOrder=10;grid.add(obj);}
    draw(rings,.36);draw(spokes,.27);grid.userData.labels=[];
    function label(value,x,z){var c=document.createElement('canvas');c.width=256;c.height=64;var ctx=c.getContext('2d');ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=5;ctx.strokeStyle='rgba(0,0,0,.9)';ctx.strokeText(value,128,32);ctx.fillStyle='#bad8e8';ctx.fillText(value,128,32);var texture=new THREE.CanvasTexture(c);texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;var s=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));s.position.set(x,0,z);s.renderOrder=11;grid.add(s);grid.userData.labels.push(s);}
    for(var l=0;l<360;l+=30){var a=l*Math.PI/180,u=radius*1.025;label(l+'°',u*Math.sin(a),sunZ-u*Math.cos(a));}
    for(var r=10000;r<=60000;r+=10000)label((r/1000)+'k ly',r/lyPerUnit,sunZ);
    grid.visible=false;return grid;
  }
  function mwGridLabels(grid,height){if(grid)grid.userData.labels.forEach(function(s){s.scale.set(height*4,height,1);});}
  function mwControls(scene,flat){
    var tools=document.createElement('div');tools.className='rm-mw-tools';
    tools.innerHTML='<div class="rm-mw-row"><button type="button" data-action="grid" title="Galactic grid" aria-label="Galactic grid" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/></svg></button><button type="button" data-action="rotation" title="Rotate view" aria-label="Rotate view" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M20 7v5h-5M20 12a8 8 0 0 0-14.5-4.7L4 8M4 17v-5h5M4 12a8 8 0 0 0 14.5 4.7L20 16"/></svg></button></div><div class="rm-mw-speed" hidden><label>Rotation speed <output>6°/s</output></label><input type="range" min="1" max="30" step="1" value="6" aria-label="Rotation speed"></div><div class="rm-mw-caption" hidden>Galactic longitude · 10,000 ly / ring</div>';
    var grid=tools.querySelector('[data-action="grid"]'),rotation=tools.querySelector('[data-action="rotation"]'),speed=tools.querySelector('.rm-mw-speed'),slider=speed.querySelector('input'),out=speed.querySelector('output'),caption=tools.querySelector('.rm-mw-caption');
    function pressed(b,on){b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));}
    function dirty(){if(flat)scene._dirty=true;else{window.__rm3dUiRevision=(window.__rm3dUiRevision||0)+1;scene.__rm3dRenderState=null;}}
    caption.hidden=!scene._mwGridEnabled;pressed(grid,scene._mwGridEnabled);grid.addEventListener('click',function(){scene._mwGridEnabled=!scene._mwGridEnabled;window.RMRouteIdentity.writeLayer('53',scene._mwGridEnabled);if(scene._mwGrid)scene._mwGrid.visible=scene._mwGridEnabled;caption.hidden=!scene._mwGridEnabled;pressed(grid,scene._mwGridEnabled);dirty();});
    rotation.addEventListener('click',function(){scene._mwRotation=!scene._mwRotation;scene._mwLastTick=0;speed.hidden=!scene._mwRotation;pressed(rotation,scene._mwRotation);if(!scene._mwRotation&&!flat)scene._syncUrl(true);dirty();});
    slider.addEventListener('input',function(){scene._mwSpeed=Number(slider.value);out.textContent=slider.value+'°/s';dirty();});
    ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel','keydown'].forEach(function(type){tools.addEventListener(type,function(e){e.stopPropagation();});});
    scene._container.appendChild(tools);scene._mwTools=tools;
  }
  function mwInit(scene){scene._mwGridEnabled=window.RMRouteIdentity.activeLayer('53');scene._mwRotation=false;scene._mwLastTick=0;scene._mwSpeed=6;scene._mwAngle=0;}
  function mwDelta(scene){var now=performance.now(),dt=scene._mwLastTick?Math.min(.1,(now-scene._mwLastTick)/1000):0;scene._mwLastTick=now;return dt*scene._mwSpeed*Math.PI/180;}
  if(!document.getElementById('rm-mw-tools-style')){
    var mwStyle=document.createElement('style');mwStyle.id='rm-mw-tools-style';mwStyle.textContent='.rm-mw-tools{position:absolute;left:10px;bottom:112px;z-index:1001;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;font:12px Arial,sans-serif}.rm-mw-tools [hidden]{display:none!important}.rm-mw-row{display:flex;background:#f5f2e9;border:1px solid rgba(54,65,51,.34);border-radius:8px;padding:1px;box-shadow:0 2px 6px #0005;pointer-events:auto}.rm-mw-row button{display:flex;align-items:center;justify-content:center;width:26px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:#374139;cursor:pointer}.rm-mw-row svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.rm-mw-row button.is-active{background:#a8e69a;color:#17612a}.rm-mw-row button:hover:not(.is-active){background:#e8e5dc}.rm-mw-speed{width:145px;box-sizing:border-box;padding:6px;background:#f5f2e9;border:1px solid #817969;border-radius:6px;pointer-events:auto;color:#202b34}.rm-mw-speed label{display:flex;justify-content:space-between;font-size:10px;font-weight:bold}.rm-mw-speed input{width:100%;margin:4px 0 0;accent-color:#159b2d}.rm-mw-caption{color:#bad8e8;text-shadow:0 1px 3px #000;font-size:10px}body.rm-ui-right .rm-mw-tools{left:auto;right:10px;align-items:flex-end}body.rm-ui-hidden .rm-mw-tools,#map.rm-mobile-detail-sheet-open .rm-mw-tools{display:none!important}';document.head.appendChild(mwStyle);
  }
  var MW_CY=Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI;
  var MW_CENTER_Z=MW_CY-Math.log(Math.tan(Math.PI/4+30*Math.PI/360))*180/Math.PI;
  var MW_LY=26700/(-MW_CENTER_Z);
  function mwRotate(x,z,angle){var c=Math.cos(angle||0),s=Math.sin(angle||0),d=z-MW_CENTER_Z;return [c*x+s*d,MW_CENTER_Z-s*x+c*d];}
  function mwPosition(f){var c=f.geometry.coordinates,merc=Math.log(Math.tan(Math.PI/4+Math.max(-85.05112878,Math.min(85.05112878,Number(c[1])))*Math.PI/360))*180/Math.PI,p=mwRotate(Number(c[0]),MW_CY-merc,this._mwAngle);return [p[0],-p[1],0];}
  function mwLocate(){var sun=this._features().find(function(f){return f.properties.name==='Sun';});return sun?mwPosition.call(this,sun):[0,0,0];}
  function mwTransform(){
    var angle=this._mwAngle||0,p=mwRotate(0,MW_CY,angle),self=this;
    if(this._art){this._art.position.set(p[0],-.1,p[1]);this._art.rotation.set(-Math.PI/2,angle,0,'YXZ');}
    if(this._mwGrid){this._mwGrid.position.z=MW_CENTER_Z;this._mwGrid.rotation.y=angle;}
    if(this._dots){var pos=this._dots.geometry.getAttribute('position');this._features().forEach(function(f,i){var p=mwPosition.call(self,f);pos.setXYZ(i,p[0],0,-p[1]);});pos.needsUpdate=true;this._dots.geometry.computeBoundingSphere();}
    (this._markers||[]).forEach(function(b){b.__rmP3=mwPosition.call(self,b.__rmFeature);});
    if(this._locateEl)this._locateEl.__rmP3=mwLocate.call(this);
    this._dirty=true;
  }
  function gate(p){var lz=Number(p.lz||0);return lz===6?4:lz;}
  function homeView(){return{center:[23.606768,2.738281],zoom:2};}
  function responsiveHome(){return this._container&&this._container.clientWidth<=1000?homeView():null;}
  function resetHome(){this._mwAngle=0;mwTransform.call(this);this._closePopupToBase();var v=responsiveHome.call(this)||{center:[26,11],zoom:3},merc=function(lat){return Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;},cy=Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI;this._flatCenter.set(v.center[1],0,-(merc(v.center[0])-cy));this._flatZoom=v.zoom;this._syncUrl();this._dirty=true;}
  rmRegisterSpaceFlat({key:'milkyway',title:'Milky Way',api:'rmMilkyWayFlat',cx:0,cy:Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI,k:1,units:99.60951889781184*2048/360,
    attribution:'© ESA / Gaia / DPAC | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
    methods:{_responsiveHomeView:responsiveHome,resetHome:resetHome},
    position:mwPosition,locatePosition:mwLocate,
    onAdd:function(){mwControls(this,true);},
    onRemove:function(){this._mwRotation=false;this._mwTools=null;this._mwGrid=null;},
    tick:function(){if(!this._mwRotation)return;var delta=mwDelta(this);if(!this._drag&&!this._popupFitFlight){this._mwAngle=(this._mwAngle+delta)%(2*Math.PI);mwTransform.call(this);}this._scheduleFlatFrame();},
    popupBuilder:function(p){return rmSpacePopupSchema(p,'milkyway');},
    buildScene:function(){
      mwInit(this);this._mwGrid=mwGrid(MW_LY,-MW_CENTER_Z);this._mwGrid.position.z=MW_CENTER_Z;this._group.add(this._mwGrid);
      this._milkyDotFrame=null;var self=this,positions=[],colors=[],sizes=[],rings=[];this._features().forEach(function(f){var p=self._flatP3(f);positions.push(p[0],0,-p[1]);colors.push(1,1,1);sizes.push(f.properties.lz?5:22);rings.push(f.properties.lz?0:1);});
      var geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setAttribute('diameter',new THREE.Float32BufferAttribute(sizes,1));geometry.setAttribute('ring',new THREE.Float32BufferAttribute(rings,1));
      var material=new THREE.ShaderMaterial({uniforms:{dpr:{value:Math.min(devicePixelRatio||1,2)}},vertexColors:true,transparent:true,depthTest:false,depthWrite:false,
        vertexShader:'attribute float diameter;attribute float ring;varying vec3 tint;varying float size;varying float outline;uniform float dpr;void main(){tint=color;size=diameter;outline=ring;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=diameter*dpr;}',
        fragmentShader:'varying vec3 tint;varying float size;varying float outline;void main(){if(size<.5)discard;float r=length(gl_PointCoord-vec2(.5))*size;float a=1.0-smoothstep(size*.5-1.0,size*.5,r);if(outline>.5)a*=smoothstep(size*.5-4.0,size*.5-3.0,r);if(a<=0.0)discard;vec3 c=outline>.5?mix(vec3(.22),tint,smoothstep(7.5,8.5,r)*(1.0-smoothstep(9.5,10.5,r))):tint;gl_FragColor=vec4(c,a);}'
      });this._dots=new THREE.Points(geometry,material);this._dots.renderOrder=2;this._group.add(this._dots);
      this._art=new THREE.Mesh(new THREE.PlaneGeometry(360,360),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));this._art.visible=false;this._art.rotation.x=-Math.PI/2;this._art.position.set(0,-.1,Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI);this._group.add(this._art);
      var art=this._art;rmFlatTextureStaged('/milkyway-preview.webp?v=1','/images/milkyway.webp',function(texture){if(!self._container||self._art!==art){texture.dispose();return;}texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;art.material.map=texture;art.material.needsUpdate=true;art.visible=true;self._dirty=true;},function(){if(self._art===art)self._dirty=true;},function(){if(self._container){var error=document.createElement('div');error.className='rm-universe-load-error';error.textContent='Milky Way background could not load. Reload to retry.';self._container.appendChild(error);}});
    },
    updateSprites:function(){if(this._mwGridEnabled)mwGridLabels(this._mwGrid,25/this._ppu());if(!this._dots)return;var self=this,sizes=this._dots.geometry.getAttribute('diameter'),rings=this._dots.geometry.getAttribute('ring'),features=this._features(),ppu=this._ppu(),placed=[],frame=[features,features.length,this._flatZoom,this._activeFeature];if(this._milkyDotFrame&&frame.every(function(v,i){return v===self._milkyDotFrame[i];}))return;this._milkyDotFrame=frame;this._visibleDots=[];
      features.map(function(f,i){return{f:f,i:i};}).sort(function(a,b){return Number(b.f===self._activeFeature)-Number(a.f===self._activeFeature)||Number(!!a.f.properties.lz)-Number(!!b.f.properties.lz)||a.i-b.i;}).forEach(function(item){var f=item.f,i=item.i,local=!!f.properties.lz,selected=f===self._activeFeature,size=!local||selected?22:self._flatZoom>=gate(f.properties)?10:5,p=self._flatP3(f),x=p[0]*ppu,y=p[1]*ppu;
        var visible=selected||!placed.some(function(q){return Math.hypot(q.x-x,q.y-y)<q.r+size/2+2;});self._visibleDots[i]=visible;if(visible)placed.push({x:x,y:y,r:size/2});sizes.setX(i,visible?size:0);rings.setX(i,!local||selected?1:0);
      });sizes.needsUpdate=rings.needsUpdate=true;
    },
    styleMarker:function(b){var p=b.__rmFeature.properties,tip=b.querySelector('.rm-stars3d-tip');tip.textContent=p.name;tip.classList.toggle('rm-stars3d-tip-sun',p.name==='Sun');if(p.year){tip.appendChild(document.createElement('br'));tip.appendChild(document.createTextNode(String(p.year)));}b.__rmLz=gate(p);if(p.lz)b.classList.add('rm-milkyway-flat-local');},
    project:function(){var self=this;this._markers.forEach(function(b,i){if(self._visibleDots&&!self._visibleDots[i])b.style.display='none';b.querySelector('.rm-stars3d-tip').style.display=b.__rmFeature===self._activeFeature||self._flatZoom>=(b.__rmLz||0)?'':'none';});}
  });
  var style=document.createElement('style');style.textContent='.rm-milkyway2d-scene .rm-stars3d-marker{background:transparent!important;border:0!important;box-shadow:none!important;}.rm-milkyway2d-scene .rm-stars3d-marker .rm-stars3d-tip{bottom:calc(100% + 9px)!important;}.rm-milkyway2d-scene .rm-stars3d-marker.rm-milkyway-flat-local .rm-stars3d-tip{bottom:calc(100% - 4px)!important;}';document.head.appendChild(style);
})();
