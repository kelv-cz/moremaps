/* Original Milky Way artwork and catalogue on the shared native flat scene. */
(function(){
  'use strict';
  function gate(p){var lz=Number(p.lz||0);return lz===6?4:lz;}
  function homeView(){return{center:[23.606768,2.738281],zoom:2};}
  function responsiveHome(){return this._container&&this._container.clientWidth<=1000?homeView():null;}
  function resetHome(){this._closePopupToBase();var v=responsiveHome.call(this)||{center:[26,11],zoom:3},merc=function(lat){return Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI;},cy=Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI;this._flatCenter.set(v.center[1],0,-(merc(v.center[0])-cy));this._flatZoom=v.zoom;this._syncUrl();this._dirty=true;}
  rmRegisterSpaceFlat({key:'milkyway',title:'Milky Way',api:'rmMilkyWayFlat',cx:0,cy:Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI,k:1,units:99.60951889781184*2048/360,
    attribution:'© ESA / Gaia / DPAC | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
    methods:{_responsiveHomeView:responsiveHome,resetHome:resetHome},
    popupBuilder:function(p){return rmSpacePopupSchema(p,'milkyway');},
    buildScene:function(){
      this._milkyDotFrame=null;var self=this,positions=[],colors=[],sizes=[],rings=[];this._features().forEach(function(f){var p=self._flatP3(f);positions.push(p[0],0,-p[1]);colors.push(1,1,1);sizes.push(f.properties.lz?5:22);rings.push(f.properties.lz?0:1);});
      var geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setAttribute('diameter',new THREE.Float32BufferAttribute(sizes,1));geometry.setAttribute('ring',new THREE.Float32BufferAttribute(rings,1));
      var material=new THREE.ShaderMaterial({uniforms:{dpr:{value:Math.min(devicePixelRatio||1,2)}},vertexColors:true,transparent:true,depthTest:false,depthWrite:false,
        vertexShader:'attribute float diameter;attribute float ring;varying vec3 tint;varying float size;varying float outline;uniform float dpr;void main(){tint=color;size=diameter;outline=ring;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=diameter*dpr;}',
        fragmentShader:'varying vec3 tint;varying float size;varying float outline;void main(){if(size<.5)discard;float r=length(gl_PointCoord-vec2(.5))*size;float a=1.0-smoothstep(size*.5-1.0,size*.5,r);if(outline>.5)a*=smoothstep(size*.5-4.0,size*.5-3.0,r);if(a<=0.0)discard;vec3 c=outline>.5?mix(vec3(.22),tint,smoothstep(7.5,8.5,r)*(1.0-smoothstep(9.5,10.5,r))):tint;gl_FragColor=vec4(c,a);}'
      });this._dots=new THREE.Points(geometry,material);this._dots.renderOrder=2;this._group.add(this._dots);
      this._art=new THREE.Mesh(new THREE.PlaneGeometry(360,360),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));this._art.visible=false;this._art.rotation.x=-Math.PI/2;this._art.position.set(0,-.1,Math.log(Math.tan(Math.PI/4-14*Math.PI/360))*180/Math.PI);this._group.add(this._art);
      var art=this._art;rmFlatTextureLoad('/images/milkyway.webp',function(texture){if(!self._container||self._art!==art){texture.dispose();return;}texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;art.material.map=texture;art.material.needsUpdate=true;art.visible=true;self._dirty=true;},undefined,function(){if(self._container){var error=document.createElement('div');error.className='rm-universe-load-error';error.textContent='Milky Way background could not load. Reload to retry.';self._container.appendChild(error);}});
    },
    updateSprites:function(){if(!this._dots)return;var self=this,sizes=this._dots.geometry.getAttribute('diameter'),rings=this._dots.geometry.getAttribute('ring'),features=this._features(),ppu=this._ppu(),placed=[],frame=[features,features.length,this._flatZoom,this._activeFeature];if(this._milkyDotFrame&&frame.every(function(v,i){return v===self._milkyDotFrame[i];}))return;this._milkyDotFrame=frame;this._visibleDots=[];
      features.map(function(f,i){return{f:f,i:i};}).sort(function(a,b){return Number(b.f===self._activeFeature)-Number(a.f===self._activeFeature)||Number(!!a.f.properties.lz)-Number(!!b.f.properties.lz)||a.i-b.i;}).forEach(function(item){var f=item.f,i=item.i,local=!!f.properties.lz,selected=f===self._activeFeature,size=!local||selected?22:self._flatZoom>=gate(f.properties)?10:5,p=self._flatP3(f),x=p[0]*ppu,y=p[1]*ppu;
        var visible=selected||!placed.some(function(q){return Math.hypot(q.x-x,q.y-y)<q.r+size/2+2;});self._visibleDots[i]=visible;if(visible)placed.push({x:x,y:y,r:size/2});sizes.setX(i,visible?size:0);rings.setX(i,!local||selected?1:0);
      });sizes.needsUpdate=rings.needsUpdate=true;
    },
    styleMarker:function(b){var p=b.__rmFeature.properties,tip=b.querySelector('.rm-stars3d-tip');tip.textContent=p.name;tip.classList.toggle('rm-stars3d-tip-sun',p.name==='Sun');if(p.year){tip.appendChild(document.createElement('br'));tip.appendChild(document.createTextNode(String(p.year)));}b.__rmLz=gate(p);if(p.lz)b.classList.add('rm-milkyway-flat-local');},
    project:function(){var self=this;this._markers.forEach(function(b,i){if(self._visibleDots&&!self._visibleDots[i])b.style.display='none';b.querySelector('.rm-stars3d-tip').style.display=b.__rmFeature===self._activeFeature||self._flatZoom>=(b.__rmLz||0)?'':'none';});}
  });
  var style=document.createElement('style');style.textContent='.rm-milkyway2d-scene .rm-stars3d-marker{background:transparent!important;border:0!important;box-shadow:none!important;}.rm-milkyway2d-scene .rm-stars3d-marker .rm-stars3d-tip{bottom:calc(100% + 9px)!important;}.rm-milkyway2d-scene .rm-stars3d-marker.rm-milkyway-flat-local .rm-stars3d-tip{bottom:calc(100% - 4px)!important;}';document.head.appendChild(style);
})();
