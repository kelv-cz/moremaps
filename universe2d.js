/* Shared flat astronomy views: Three.js camera, WebGL artwork and native pointer input.
   L.Layer is only the host application's lifecycle/search adapter. */
(function () {
  'use strict';


  // Keep CPU-side decoded art and generated raster data, never disposed GPU textures.
  // A bounded LRU covers all six astronomy flats; every scene owns its textures.
  var artCache=new Map(),artPending=new Map(),artBytes=0;
  function artGet(key){var entry=artCache.get(key);if(!entry)return null;artCache.delete(key);artCache.set(key,entry);return entry.value;}
  function artPut(key,value){
    var bytes=(value.naturalWidth||value.width||0)*(value.naturalHeight||value.height||0)*4;
    var limit=(window.innerWidth<=700?32:80)*1024*1024;
    if(!bytes||bytes>limit)return value;
    var old=artCache.get(key);if(old){artBytes-=old.bytes;artCache.delete(key);}
    artCache.set(key,{value:value,bytes:bytes});artBytes+=bytes;
    while(artBytes>limit||artCache.size>256){var first=artCache.keys().next().value;artBytes-=artCache.get(first).bytes;artCache.delete(first);}
    return value;
  }
  window.rmFlatRaster=function(key,build){key='raster|'+key;return artGet(key)||artPut(key,build());};
  window.rmFlatImageLoad=function(url,success,error){
    var key='image|'+url,hit=artGet(key);
    if(hit){Promise.resolve().then(function(){success(hit);});return;}
    if(artPending.has(key)){artPending.get(key).push([success,error]);return;}
    artPending.set(key,[[success,error]]);
    function finish(image,err){var wait=artPending.get(key)||[];artPending.delete(key);if(image)artPut(key,image);wait.forEach(function(pair){try{if(image)pair[0](image);else if(pair[1])pair[1](err);}catch(e){console.error(e);}});}
    try{new THREE.ImageLoader().load(url,function(image){finish(image);},undefined,function(e){finish(null,e);});}catch(e){finish(null,e);}
  };
  window.rmFlatTextureLoad=function(url,success,progress,error){window.rmFlatImageLoad(url,function(image){var texture=new THREE.Texture(image);texture.needsUpdate=true;success(texture);},error);};
  // A small picture first, the full one in its place once it arrives. Texture,
  // extent and callbacks stay the same; sharp() asks the scene for a new frame.
  window.rmFlatTextureStaged=function(small,full,success,sharp,error){
    function whole(){window.rmFlatTextureLoad(full,success,undefined,error);}
    if(artCache.has('image|'+full)){whole();return;}
    window.rmFlatImageLoad(small,function(image){
      var texture=new THREE.Texture(image);texture.needsUpdate=true;success(texture);
      window.rmFlatImageLoad(full,function(picture){texture.image=picture;texture.needsUpdate=true;if(sharp)sharp();});
    },whole);
  };
  window.rmRegisterSpaceFlat = function(cfg) {
  var key=cfg.key,groupKey=cfg.group||key,routeKey=cfg.route||key,title=cfg.title,flatName='layer_'+key+'_2d',sphereName=cfg.sphereName||'layer_'+key+'_3d',api=cfg.api;
  if(window[api+'Installed'])return;window[api+'Installed']=true;
  var Base = window.RMUniverseScene;
  var CX = cfg.cx;
  var CY = cfg.cy;
  var K = cfg.k;
  function merc(lat) { return Math.log(Math.tan(Math.PI / 4 + Math.max(-85.0511287798066,Math.min(85.0511287798066,lat))*Math.PI/360))*180/Math.PI; }
  function fromGeo(lat,lng) { return new THREE.Vector3((lng-CX)*K,0,-(merc(lat)-CY)*K); }
  function toGeo(v) { return {lat:Math.atan(Math.sinh((CY-v.z/K)*Math.PI/180))*180/Math.PI,lng:CX+v.x/K}; }
  var minimumZoom=cfg.minZoom==null?1:cfg.minZoom;
  function clampZoom(z,restoreFit){var n=Number(z);return Math.max(minimumZoom,Math.min(cfg.maxZoom||12,/^(earth|moon|mars)$/.test(key)?Math.round(n*10)/10:Math.round(n)));}
  function earthStep(z,dir){return (Math.round(z*10)+dir)/10;}
  var Flat = Base.extend({
    _flat: true,
    _flatK: K,
    _flatMinZoom: minimumZoom,
    _flatMaxZoom: cfg.maxZoom||12,
    _flatKeepFilters:!!cfg.keepFilters,
    _spaceKey:routeKey,
    _flatPopupGap:function(){return cfg.popupGap?cfg.popupGap.call(this):26;},
    _popupBuilder:cfg.popupBuilder,
    _features:function(){return cfg.features?cfg.features():(window['json_'+key]||{}).features||[];},
    getAttribution: function(){return cfg.attribution||'';},
    onAdd: function(map) {
      this._hostZoomSnap=map.options.zoomSnap;map.options.zoomSnap=key==='earth'?0.1:1;
      this._hostZoomDelta=map.options.zoomDelta;if(key==='earth')map.options.zoomDelta=0.1;
      this._flatCenter = fromGeo(map.getCenter().lat,map.getCenter().lng);
      this._flatZoom = clampZoom(map.getZoom());
      this._points = new Map();
      this._lastHostView=null;
      this._planetBooting=true;
      this._flatDemand=!/^(earth|moon|mars)$/.test(key);
      this._flatRunning=false;this._raf=null;
      // Astronomy views have no periodic data changes except an active solar flight.
      // All existing dirty writers (including asynchronous image callbacks) wake the renderer.
      if(this._flatDemand&&!Object.getOwnPropertyDescriptor(this,'_dirty')?.get){
        var dirty=!!this._dirty;
        Object.defineProperty(this,'_dirty',{configurable:true,get:function(){return dirty;},set:function(value){dirty=!!value;if(dirty&&!this._flatRunning)this._scheduleFlatFrame();}});
      }
      // The Earth map also paints its night and weather on their own, see earth-projection.js.
      this._transparentRenderer=key==='earth';
      Base.prototype.onAdd.call(this,map);
      if(key!=='earth'&&this._container.clientWidth<=700)this._responsiveHomeView();
      this._renderer.setClearColor(key==='earth'?(getComputedStyle(document.documentElement).getPropertyValue('--rm-earth-ocean').trim()||0x071a2b):0x000000,1);
      this._container.classList.add('rm-universe2d-scene','rm-'+key+'2d-scene');
      if(key==='universe'){this._container.classList.add('rm-universe2d-symbols');this.__rmUniverseLabelLayoutViewKey=null;this.__rmUniversePanLayoutKeepOnce=false;}
      document.documentElement.setAttribute('data-rm-universe-flat','');
      map.on('move zoom moveend zoomend',this._fromHost,this);
      this._fromHost();
      var boot=window['__'+api+'Boot'],planetKey=/^(moon|mars)$/.test(key)?'__rm'+key.charAt(0).toUpperCase()+key.slice(1)+'2DView':null,planetView=planetKey&&window[planetKey];
      if(planetView){window['__'+api+'Boot']=null;this._flatCenter=fromGeo(planetView.lat,planetView.lng);this._flatZoom=clampZoom(planetView.zoom,true);this._syncUrl();this._dirty=true;}
      else if(boot){window['__'+api+'Boot']=null;if(boot.lat!=null&&boot.lng!=null&&boot.z!=null&&[boot.lat,boot.lng,boot.z].every(function(n){return isFinite(Number(n));})){this._flatCenter=fromGeo(Number(boot.lat),Number(boot.lng));this._flatZoom=clampZoom(boot.z,true);this._syncUrl();this._dirty=true;}}
      if(this._resumeFlatView){this._flatCenter=this._resumeFlatView.center;this._flatZoom=clampZoom(this._resumeFlatView.zoom,true);this._resumeFlatView=null;this._syncUrl();this._dirty=true;}
      this._restoreLegacyMeasure();if(cfg.onAdd)cfg.onAdd.call(this);
      if(/^(stars|laniakea|universe)$/.test(key)){
        var d=key==='stars'?[10,3,'ly','Distance grid · 10 ly / ring']:key==='laniakea'?[50,5,'Mly','Projected distance grid · 50 million ly / ring']:[10,4,'Gly','Distance grid · 10 billion ly / ring'];
        var step=key==='universe'?10:d[0]/cfg.units;
        this._distanceGridEnabled=window.RMRouteIdentity.activeLayer('53');window.rmDistanceGrid.build(this,step,d[1],{value:d[0],suffix:d[2]},true);window.rmDistanceGrid.controls(this,d[3],true);
      }
      (window.__rmFlatHomeScenes||(window.__rmFlatHomeScenes={}))[title]=this;
      if(title==='Earth')window.__rmFlatHomeScenes.Countries=this;
      var entry=window.__rmEntryOverview,initialOverview=entry&&entry.wanted&&entry.route===routeKey,isDefaultView=!planetView&&(initialOverview||window.__rmDefaultFlatTitle===title||(title==='Earth'&&window.__rmDefaultFlatTitle==='Countries'));if(isDefaultView){window.__rmDefaultFlatTitle=null;if(initialOverview)entry.wanted=false;if(key==='earth'){if(!boot)this.resetHome();}else if(this._container.clientWidth<=700){if(/^(moon|mars)$/.test(key))this._flatZoom=Math.max(1,this._flatZoom);else if(key==='laniakea')this._flatZoom=Math.max(3,this._flatZoom);else if(/^(localgroup|universe)$/.test(key))this._flatZoom=Math.max(2,this._flatZoom);if(key==='universe')this._flatCenter.x=this._art?this._art.position.x:-CX*K;this._rmInitialHomeState={center:this._flatCenter.clone(),zoom:this._flatZoom};this._syncUrl();this._dirty=true;}else if(initialOverview)this.resetHome();}
      if(!isDefaultView&&key==='universe'&&this._container.clientWidth<=700){var oldOverview=new URLSearchParams(location.search);if(Number(oldOverview.get('z'))===2&&Number(oldOverview.get('lat'))===-26&&Number(oldOverview.get('lng'))===11){this._flatCenter.x=this._art?this._art.position.x:-CX*K;this._rmInitialHomeState={center:this._flatCenter.clone(),zoom:this._flatZoom};this._syncUrl();this._dirty=true;}}
      if(window.__rmWidePlanetHomePending&&/^(moon|mars)$/.test(key)){window.__rmWidePlanetHomePending=false;if(this._container.clientWidth>1000){this._flatCenter=fromGeo(26,11);this._flatZoom=clampZoom(3);this._syncUrl();this._dirty=true;}}
      if(this._planetBooting){this._planetBooting=false;this._dirty=true;this._scheduleFlatFrame();}
    },
    onRemove: function(map) {
      this._planetBooting=true;this._flatRunning=false;this._popupFitFlight=null;
      if(this._raf!==null){cancelAnimationFrame(this._raf);this._raf=null;}
      if(/^(moon|mars)$/.test(key)&&this._flatCenter){var planetName=key.charAt(0).toUpperCase()+key.slice(1),planetGeo=toGeo(this._flatCenter);window['__rm'+planetName+'2DView']={lat:planetGeo.lat,lng:planetGeo.lng,zoom:this._flatZoom};if(!window['__rm'+planetName+'3DView'])window['__rm'+planetName+'3DView']={rotX:0,rotY:0,zoom:3.1};}
      if(cfg.onRemove)cfg.onRemove.call(this);
      if(cfg.resumeFromSphere!==false && window[sphereName] && map.hasLayer(window[sphereName]))this._resumeFlatView={center:this._flatCenter.clone(),zoom:this._flatZoom};
      map.options.zoomSnap=this._hostZoomSnap;if(key==='earth')map.options.zoomDelta=this._hostZoomDelta;
      map.off('move zoom moveend zoomend',this._fromHost,this);
      this._points.clear();
      if(this._scene) {
        var textures=new Set();
        this._scene.traverse(function(o){
          if(o.geometry)o.geometry.dispose();
          var materials=Array.isArray(o.material)?o.material:[o.material];
          materials.forEach(function(m){if(!m)return;if(m.map)textures.add(m.map);m.dispose();});
        });
        textures.forEach(function(t){t.dispose();});
      }
      document.documentElement.removeAttribute('data-rm-universe-flat');
      var oldRenderer=this._renderer;
      Base.prototype.onRemove.call(this,map);
      if(oldRenderer?.forceContextLoss)oldRenderer.forceContextLoss();
      this._distanceGrid=null;
      this._renderer=this._scene=this._camera=this._group=null;
    },
    _flatP3: function(f) { if(cfg.position){var custom=cfg.position.call(this,f);if(custom)return custom;}var c=f.geometry.coordinates,v=fromGeo(c[1],c[0]);return [v.x,-v.z,0]; },
    _readUrlState: function() {},
    _restoreCoordsSoon: function() {
      var q=new URLSearchParams(location.search),lat=q.get('plat'),lng=q.get('plng');
      if(q.get('p')==='1'){
        if(lat==null)lat=q.get('lat');if(lng==null)lng=q.get('lng');
        if(lat!=null&&lng!=null&&isFinite(Number(lat))&&isFinite(Number(lng))){
          if(window.rmCoordsClear)rmCoordsClear();
          this._coordsShow(fromGeo(Number(lat),Number(lng)),q.get('t')||'');
        }
      }
    },
    _restoreLegacyMeasure: function() {
      var hash=location.hash,points=[];
      if(hash.indexOf('#m=')===0){
        var parts=hash.slice(3).split('.'),x=parseInt(parts[0],36),y=parseInt(parts[1],36),size=256*Math.pow(2,15);
        function add(){if(isFinite(x)&&isFinite(y))points.push({lng:x/size*360-180,lat:Math.atan(Math.sinh(Math.PI-2*Math.PI*y/size))*180/Math.PI});}
        if(parts.length>=2){add();for(var i=2;i+1<parts.length&&points.length<80;i+=2){var dx=parseInt(parts[i],36),dy=parseInt(parts[i+1],36);if(!isFinite(dx)||!isFinite(dy))break;x+=dx%2?-(dx+1)/2:dx/2;y+=dy%2?-(dy+1)/2:dy/2;add();}}
      }else if(hash.indexOf('#measure=')===0){points=hash.slice(9).split('|').slice(0,80).map(function(p){var v=p.split(',');return{lat:Number(v[0]),lng:Number(v[1])};}).filter(function(p){return isFinite(p.lat)&&isFinite(p.lng);});}
      if(!points.length)return;
      var self=this;this._measureClear();points.forEach(function(p){self._measureAdd(fromGeo(p.lat,p.lng));});
      if(window.rmMeasureTopEnable)rmMeasureTopEnable(true);
    },
    _buildScene: function() {
      if(cfg.buildScene)return cfg.buildScene.call(this);
      var self=this,positions=[],colors=[];
      this._features().forEach(function(f){var p=self._flatP3(f);positions.push(p[0],0,-p[1]);var home=/^Laniakea/.test(f.properties.name);colors.push(home?0.66:1,home?0.94:1,home?0.69:1);});
      // Keep the existing point circles on sibling maps; Universe 2D uses its CSS star markers.
      var geometry=new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
      var material=new THREE.ShaderMaterial({
        uniforms:{dpr:{value:Math.min(devicePixelRatio||1,2)}},vertexColors:true,transparent:true,depthTest:false,
        vertexShader:'varying vec3 tint; uniform float dpr; void main(){tint=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);gl_PointSize=22.0*dpr;}',
        fragmentShader:'varying vec3 tint; void main(){float r=length(gl_PointCoord-vec2(.5))*22.0;float a=smoothstep(7.0,8.0,r)*(1.0-smoothstep(10.0,11.0,r));if(a<=0.0)discard;gl_FragColor=vec4(tint,a);}'
      });
      this._dots=new THREE.Points(geometry,material);this._dots.renderOrder=2;if(key==='universe')this._dots.visible=false;this._group.add(this._dots);
      // Keep the existing illustration and its exact map extent as a GPU texture.
      var width=360*K;
      this._art=new THREE.Mesh(new THREE.PlaneGeometry(width,width),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,depthWrite:false}));
      this._art.visible=false;
      this._art.rotation.x=-Math.PI/2;
      this._art.position.set(-CX*K,-0.1,CY*K);
      this._group.add(this._art);
      var mesh=this._art;
      rmFlatTextureLoad('/images/universe.svg?v=20261015-laniakea-size-1',function(texture){
        if(!self._container || self._art!==mesh){texture.dispose();return;}
        var size=Math.min(4096,self._renderer.capabilities.maxTextureSize),raster=rmFlatRaster('universe.svg|20261015|'+size,function(){var canvas=document.createElement('canvas');canvas.width=canvas.height=size;canvas.getContext('2d').drawImage(texture.image,0,0,size,size);return canvas;});
        texture.image=raster;texture.needsUpdate=true;
        texture.minFilter=THREE.LinearFilter;texture.generateMipmaps=false;
        mesh.material.map=texture;mesh.material.needsUpdate=true;mesh.visible=true;self._dirty=true;
      },undefined,function(){
        if(self._container){var error=document.createElement('div');error.className='rm-universe-load-error';error.textContent='Universe background could not load. Reload to retry.';self._container.appendChild(error);}
      });
    },
    refreshMarkers: function() {
      Base.prototype.refreshMarkers.call(this);
      var self=this;
      this._markers.forEach(function(b){
        var hit=document.createElement('span');hit.className='rm-universe2d-hit';hit.setAttribute('aria-hidden','true');b.prepend(hit);
        if(b.__rmFeature&&b.__rmFeature.properties&&b.__rmFeature.properties.type==='cosmic-microwave-background'){
          b.classList.add('rm-universe2d-cmb-ring');b.setAttribute('aria-label','Observable limit (CMB)');hit.style.pointerEvents='none';
          var ring=document.createElementNS('http://www.w3.org/2000/svg','svg');ring.setAttribute('class','rm-universe2d-cmb-ring-svg');ring.setAttribute('viewBox','0 0 100 100');ring.setAttribute('aria-hidden','true');
          var defs=document.createElementNS('http://www.w3.org/2000/svg','defs'),gradient=document.createElementNS('http://www.w3.org/2000/svg','linearGradient');gradient.setAttribute('id','rm-cmb-boundary-gradient');gradient.setAttribute('x1','0');gradient.setAttribute('x2','1');gradient.setAttribute('y1','0');gradient.setAttribute('y2','1');
          [['0%','#43bfff'],['25%','#ff9c48'],['50%','#357dff'],['75%','#ffb34f'],['100%','#43bfff']].forEach(function(stopData){var stop=document.createElementNS('http://www.w3.org/2000/svg','stop');stop.setAttribute('offset',stopData[0]);stop.setAttribute('stop-color',stopData[1]);gradient.appendChild(stop);});defs.appendChild(gradient);ring.appendChild(defs);
          var circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.setAttribute('class','rm-cmb-visible-ring');circle.setAttribute('cx','50');circle.setAttribute('cy','50');circle.setAttribute('r','50');circle.setAttribute('stroke','url(#rm-cmb-boundary-gradient)');ring.appendChild(circle);
          var hitRing=document.createElementNS('http://www.w3.org/2000/svg','circle');hitRing.setAttribute('class','rm-cmb-hit-ring');hitRing.setAttribute('cx','50');hitRing.setAttribute('cy','50');hitRing.setAttribute('r','50');ring.appendChild(hitRing);b.appendChild(ring);
        }
        if(cfg.styleMarker)cfg.styleMarker.call(self,b);
        if(/^(stars|milkyway|localgroup|laniakea|universe)$/.test(key)){window.rmObjectSelection.syncMarker(b,self._activeFeature,{tip:window.rmSyncSpaceActiveTip});}
        b.addEventListener('click',function(){self._dirty=true;});
      });
    },
    _fromHost: function() {
      if(this._writingHost || !this._container)return;
      if(!wanted())return;
      var c=this._map.getCenter(),hostZoom=clampZoom(this._map.getZoom(),true),expected=this.__rmExpectedHostView;
      if(expected&&Math.abs(c.lat-expected.lat)<1e-7&&Math.abs(c.lng-expected.lng)<1e-7&&Math.abs(hostZoom-expected.zoom)<1e-6){this.__rmExpectedHostView=null;return;}
      this.__rmExpectedHostView=null;this._lastHostView=null;hostZoom=clampZoom(hostZoom);
      var center=fromGeo(c.lat,c.lng);
      if(this._flatCenter&&Math.abs(center.x-this._flatCenter.x)<1e-8&&Math.abs(center.z-this._flatCenter.z)<1e-8&&this._flatZoom===hostZoom)return;
      this._popupFitFlight=null;this._flatCenter=center;this._flatZoom=hostZoom;this._dirty=true;
    },
    _syncUrl: function() {
      if(!this._container || this._syncing)return;
      this._flatZoom=clampZoom(this._flatZoom,true);
      if(this._earthProjection&&this._flatZoom<6)this._earthProjection.normalize();
      this._syncing=true;
      try {
        var ll=toGeo(this._flatCenter);
        var hostView=[ll.lat,ll.lng,this._flatZoom].join('|');
        this.__rmExpectedHostView={lat:ll.lat,lng:ll.lng,zoom:this._flatZoom};
        this._writingHost=true;
        var snap=this._map.options.zoomSnap;this._map.options.zoomSnap=0;
        try{if(hostView!==this._lastHostView){this._map.setView([ll.lat,ll.lng],this._flatZoom,{animate:false});this._lastHostView=hostView;}}finally{this._map.options.zoomSnap=snap;this._writingHost=false;}
        window.RMMapState.writeCamera({lat:ll.lat,lng:ll.lng,z:this._flatZoom},{key:routeKey,flat:true,precision:cfg.precision||6,zoomPrecision:6,skipSame:true,layers:function(q){if(!cfg.keepFilters)window.RMRouteIdentity.setLayer(q,'2',false);q.delete('space3d');}});
        this._map.fire('rm-universe-view');
      } finally {this._syncing=false;}
    },
    _ppu: function(){return 256*Math.pow(2,this._flatZoom)/360/K;},
    // Fit the existing camera in place; never recreate the document or popup.
    _fitFlatView:function(x,z,zoom){
      if(!this._container||!this._flatCenter)return;
      zoom=clampZoom(zoom);
      this._solarFlight=null;
      var from=this._flatCenter, startZoom=this._flatZoom;
      if(Math.abs(from.x-x)<1e-8&&Math.abs(from.z-z)<1e-8&&Math.abs(startZoom-zoom)<1e-8){this._popupFitFlight=null;this._dirty=true;this._syncUrl();return;}
      this._popupFitFlight={x:from.x,z:from.z,zoom:startZoom,toX:x,toZ:z,toZoom:zoom,start:performance.now(),duration:280,popup:this._popup};
      if(window.matchMedia('(prefers-reduced-motion: reduce)').matches)this._popupFitFlight.duration=0;
      this._dirty=true;
    },
    _stepPopupFit:function(){
      var f=this._popupFitFlight;if(!f)return;
      if(f.popup!==this._popup){this._popupFitFlight=null;return;}
      var t=f.duration?Math.min(1,(performance.now()-f.start)/f.duration):1,e=t*t*(3-2*t);
      if(f.anchor){
        this._earthProjection.zoomAt(f.zoom+(f.toZoom-f.zoom)*e,f.anchor.x,f.anchor.y);
        if(t>=1){this._popupFitFlight=null;this._syncUrl();}
        return;
      }
      this._flatZoom=f.zoom+(f.toZoom-f.zoom)*e;
      this._flatCenter.x=f.x+(f.toX-f.x)*e;
      this._flatCenter.z=f.z+(f.toZ-f.z)*e;
      this._dirty=true;
      if(t>=1){this._popupFitFlight=null;this._syncUrl();}
    },
    _updateFlatCamera: function(renderPending) {
      if(!this._camera || !this._container)return;
      var w=this._container.clientWidth||1,h=this._container.clientHeight||1,p=this._ppu(),c=this._camera;
      // Flat coordinates must remain unrotated and must not inherit a 3D view offset.
      if(this._group.rotation.x||this._group.rotation.y||this._group.rotation.z)this._group.rotation.set(0,0,0);
      if(c.view&&c.view.enabled)c.clearViewOffset();
      c.left=-w/p/2;c.right=w/p/2;c.top=h/p/2;c.bottom=-h/p/2;
      c.up.set(0,0,-1);c.position.set(this._flatCenter.x,500,this._flatCenter.z);c.lookAt(this._flatCenter.x,0,this._flatCenter.z);
      c.updateProjectionMatrix();c.updateMatrixWorld(true);
      // WebGLRenderer updates the scene tree before drawing. Keep standalone camera updates synchronous.
      if(renderPending!==true||!this._scene.autoUpdate)this._group.updateMatrixWorld(true);
      if(cfg.updateSprites&&!this._planetBooting)cfg.updateSprites.call(this);
    },
    _resize: function() {
      if(!this._container)return;this._renderer.setSize(this._container.clientWidth||1,this._container.clientHeight||1);
      this._updateFlatCamera();this._dirty=true;
      if(this._popup)this._positionPopup(this._popup,this._container.clientWidth/2,this._container.clientHeight/2);
      if(this._coordsPopupEl)this._ensureFlatPointVisible();
    },
    _scheduleFlatFrame:function(){
      if(this._planetBooting||!this._container||this._raf!=null)return;
      var self=this,owner=this._container;this._raf=requestAnimationFrame(function(){self._raf=null;if(self._container===owner)self._animate();});
    },
    _animate: function() {
      if(this._planetBooting||!this._container)return;
      if(!this._flatDemand)this._scheduleFlatFrame();
      this._flatRunning=true;
      try{
        this._stepPopupFit();
        if(cfg.tick)cfg.tick.call(this);
        if(!this._dirty)return;this._dirty=false;
        this._updateFlatCamera(true);if(this._distanceGrid)window.rmDistanceGrid.update(this,true);if(this._earthProjection)this._earthProjection.render();else this._renderer.render(this._scene,this._camera);
        if(key!=='earth'&&this._panMarkerLayer()){this._followFlatPopup();return;}
        // Read the size once and the scale before any label changes. Reading
        // either later forces the browser to lay the whole page out again.
        this._frameSize={clientWidth:this._container.clientWidth,clientHeight:this._container.clientHeight};
        var scaleLine=window.__rmScaleControl&&window.__rmScaleControl._mLine,scaleKey=[this._flatZoom,this._frameSize.clientWidth,document.documentElement.lang].join('|');
        if(key==='earth'||this._scaleLine!==scaleLine||this._scaleKey!==scaleKey){this._scaleLine=scaleLine;this._scaleKey=scaleKey;this._updateScale();}
        this._resetMarkerLayer();
        this.__rmProjectedAfterRender=!!this._scene.autoUpdate;
        try{this._projectMarkers();}finally{this.__rmProjectedAfterRender=false;this._frameSize=null;}
        if(cfg.project)cfg.project.call(this);this._followFlatPopup();
      }finally{this._flatRunning=false;if(this._flatDemand&&(this._dirty||this._solarFlight||this._popupFitFlight||this._solarRotation))this._scheduleFlatFrame();}
    },
    // Same rule as the Earth map: a pan moves the finished label layer as one
    // piece. Labels are placed again when the view settles, when it leaves the
    // margin kept around the screen, or when anything but the center changes.
    _panMarkerLayer: function(){
      var c=this._flatCenter,p=this._ppu(),last=this._labelView,el=this._markerLayer,settled=this._labelsSettled;
      this._labelsSettled=false;
      var state=[el,this._markers,this._markers.length,this._activeFeature,this._flatZoom,this._container.clientWidth,this._container.clientHeight,this._flatFilterRevision];
      var x=last?(last.x-c.x)*p:0,y=last?(last.z-c.z)*p:0;
      if(!last||settled||this._solarRotation||this._mwRotation||(!x&&!y&&!this._labelShift)||Math.abs(x)>80||Math.abs(y)>50||!state.every(function(v,i){return v===last.state[i];})){
        this._labelView={x:c.x,z:c.z,state:state};return false;
      }
      if(this._labelShift&&this._labelShift.x===c.x&&this._labelShift.z===c.z)return false;
      this._labelShift={x:c.x,z:c.z};
      el.style.transform='translate('+Math.round(x)+'px,'+Math.round(y)+'px)';
      var self=this;clearTimeout(this._labelTimer);
      this._labelTimer=setTimeout(function(){if(self._container&&self._labelShift){self._labelsSettled=true;self._dirty=true;}},120);
      return true;
    },
    _resetMarkerLayer: function(){
      if(!this._labelShift)return;
      clearTimeout(this._labelTimer);this._labelShift=null;this._markerLayer.style.transform='';
      this._labelView={x:this._flatCenter.x,z:this._flatCenter.z,state:this._labelView.state};
    },
    _projectMarkers: function(){this._resetMarkerLayer();return Base.prototype._projectMarkers.apply(this,arguments);},
    _followFlatPopup: function(){
      if(!this._popup&&!this._coordsPopupEl)return;
      var self=this,w=this._container.clientWidth,h=this._container.clientHeight;
      function screen(p){if(self._earthProjection)return self._earthProjection.screen(p[0],-p[1]);var v=new THREE.Vector3(p[0],p[2],-p[1]).project(self._camera);return{x:(v.x*.5+.5)*w,y:(-.5*v.y+.5)*h};}
      if(this._popup&&this._activeFeature&&this._popup.classList.contains('rm-universe-compact')&&!this._popup.classList.contains('rm-mobile-detail-sheet')){
        var p=screen(this._flatP3(this._activeFeature));this._popup.style.setProperty('left',p.x+'px','important');this._popup.style.setProperty('top',(p.y-this._popup.offsetHeight-this._flatPopupGap())+'px','important');
      }
      if(this._coordsPopupEl&&this._pointEl){var p=screen(this._pointEl.__rmP3);this._positionPopup(this._coordsPopupEl,p.x,p.y);}
    },
    _ensureFlatPointVisible: function(){
      if(!this._coordsPopupEl||!this._pointEl)return;
      this._followFlatPopup();var r=this._coordsPopupEl.getBoundingClientRect(),root=this._container.getBoundingClientRect(),w=root.width,h=root.height;
      var dx=r.left<root.left+12?root.left+12-r.left:r.right>root.right-12?root.right-12-r.right:0;
      var dy=r.top<root.top+56?root.top+56-r.top:r.bottom>root.bottom-50?root.bottom-50-r.bottom:0;
      if(dx||dy){if(this._earthProjection)this._earthProjection.pan(dx,dy);else{this._flatCenter.x-=dx/this._ppu();this._flatCenter.z-=dy/this._ppu();}this._updateFlatCamera();this._followFlatPopup();this._syncUrl();this._dirty=true;}
    },
    _zoomAt: function(z,x,y) {
      this._popupFitFlight=null;
      if(this._earthProjection)return this._earthProjection.zoomAt(clampZoom(z),x,y);
      var before=this._ppu(),w=this._container.clientWidth,h=this._container.clientHeight;
      this._flatZoom=clampZoom(z);var after=this._ppu();
      this._flatCenter.x+=(x-w/2)*(1/before-1/after);this._flatCenter.z+=(y-h/2)*(1/before-1/after);this._dirty=true;
    },
    _bindEvents: function() {
      var self=this,el=this._container;
      el.style.touchAction='none';el.tabIndex=0;el.setAttribute('role','region');el.setAttribute('aria-label',title+' map. Arrow keys to pan, plus and minus to zoom.');
      this._onDown=function(e){
        if(e.button && e.button!==0)return;
        self._popupFitFlight=null;
        if(cfg.pointerDown)cfg.pointerDown.call(self,e);
        el.focus({preventScroll:true});
        self._points.set(e.pointerId,{x:e.clientX,y:e.clientY});el.setPointerCapture(e.pointerId);
        self._dragMoved=false;
        self._drag={x:e.clientX,y:e.clientY,c:self._flatCenter.clone()};
        self._pinch=null;
        if(self._points.size===2){var ps=Array.from(self._points.values());self._pinch={distance:Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y),x:(ps[0].x+ps[1].x)/2,y:(ps[0].y+ps[1].y)/2,zoom:self._flatZoom};self._dragMoved=true;}
        e.preventDefault();
      };
      this._onMove=function(e){
        if(!self._points.has(e.pointerId))return;
        var previous=self._points.get(e.pointerId);self._points.set(e.pointerId,{x:e.clientX,y:e.clientY});
        if(self._points.size===2 && self._pinch){
          var ps=Array.from(self._points.values()),r=el.getBoundingClientRect(),d=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);
          var mx=(ps[0].x+ps[1].x)/2,my=(ps[0].y+ps[1].y)/2;
          if(key==='earth'&&window.rmEarthMountains?.touch(self,ps)){self._pinch={distance:d,x:mx,y:my,zoom:self._flatZoom};self._dragMoved=true;return;}
          var pinchZoom=self._pinch.zoom+Math.log2(Math.max(1,d)/Math.max(1,self._pinch.distance));
          if(key==='universe'){if(!self.__rmUniversePanLayoutLock)self.__rmUniversePanLayoutZoom=self._flatZoom;self.__rmUniversePanLayoutLock=true;}
          self._zoomAt(pinchZoom,self._pinch.x-r.left,self._pinch.y-r.top);
          if(self._earthProjection)self._earthProjection.pan(mx-self._pinch.x,my-self._pinch.y);else{self._flatCenter.x-=(mx-self._pinch.x)/self._ppu();self._flatCenter.z-=(my-self._pinch.y)/self._ppu();}
          self._pinch={distance:d,x:mx,y:my,zoom:pinchZoom};
          self._dragMoved=true;return;
        }
        var dx=e.clientX-previous.x,dy=e.clientY-previous.y;
        if(self._drag && Math.abs(e.clientX-self._drag.x)+Math.abs(e.clientY-self._drag.y)>4){self._dragMoved=true;if(key==='universe'){if(!self.__rmUniversePanLayoutLock)self.__rmUniversePanLayoutZoom=self._flatZoom;self.__rmUniversePanLayoutLock=true;}}
        if(self._earthProjection)self._earthProjection.pan(dx,dy);else{self._flatCenter.x-=dx/self._ppu();self._flatCenter.z-=dy/self._ppu();}self._dirty=true;
      };
      this._onUp=function(e){
        if(!self._points.has(e.pointerId))return;
        self._points.delete(e.pointerId);self._pinch=null;self.__rmTwoFingers=null;
        if(self._points.size){self._dragMoved=true;return;}
        if(key==='universe'&&self.__rmUniversePanLayoutLock){self.__rmUniversePanLayoutLock=false;if(self.__rmUniversePanLayoutZoom===self._flatZoom)self.__rmUniversePanLayoutKeepOnce=true;else self.__rmUniverseLabelLayoutViewKey=null;self.__rmUniversePanLayoutZoom=null;}
        self._syncUrl();
        if(e.type!=='pointercancel' && !self._dragMoved){
          var v=self._pickPlane(e);
          if(!v){if(!window.rmMeasureTopIsOn?.()&&!window.rmCoordsTopIsOn?.())self._closePopupToBase();}
          else
          if(window.rmMeasureTopIsOn&&rmMeasureTopIsOn())self._measureAdd(v);
          else if(window.rmCoordsTopIsOn&&rmCoordsTopIsOn())self._coordsShow(v);
          else if(key==='earth'&&window.rmEarthThematicPopupClick?.(self,e)){}
          else if(!(cfg.pickFeature&&cfg.pickFeature.call(self,v,e)))self._closePopupToBase();
        }
        if(cfg.pointerUp)cfg.pointerUp.call(self,e);
        self._drag=null;self._dirty=true;
      };
      function stepZoom(dir,x,y){
        const current=self._flatZoom;
        const target=key==='earth'?earthStep(self._popupFitFlight?.anchor?self._popupFitFlight.toZoom:current,dir):/^(moon|mars)$/.test(key)?(dir>0?Math.floor(current+1e-6)+dir:Math.ceil(current-1e-6)+dir):current+dir;
        if(self._earthProjection&&Math.min(current,target)<6&&Math.max(current,target)>3&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
          self._popupFitFlight={zoom:current,toZoom:clampZoom(target),anchor:{x,y},popup:self._popup,start:performance.now(),duration:240};
          self._dirty=true;return;
        }
        self._zoomAt(target,x,y);self._syncUrl();
      }
      let wheelTime=-Infinity,wheelDir=0,wheelSteps=1;
      this._onWheel=function(e){
        if(e.target.closest('.rm-countries-globe-popup')||!e.deltaY)return;
        e.preventDefault();
        const r=el.getBoundingClientRect(),dir=e.deltaY>0?-1:1;
        if(key==='earth'){
          const dt=e.timeStamp-wheelTime;
          const fine=e.ctrlKey||(e.deltaMode===0&&Math.abs(e.deltaY)<40);
          wheelSteps=!fine&&dir===wheelDir&&dt>=0&&dt<125
            ?(dt<75?Math.min(5,wheelSteps+2):3):1;
          wheelDir=fine?0:dir;
          wheelTime=e.timeStamp;
        }
        stepZoom(dir*wheelSteps,e.clientX-r.left,e.clientY-r.top);
      };
      this._onDoubleClick=function(e){
        if(e.target.closest('button,.rm-countries-globe-popup'))return;
        var r=el.getBoundingClientRect();stepZoom(e.shiftKey?-1:1,e.clientX-r.left,e.clientY-r.top);e.preventDefault();e.stopPropagation();
      };
      this._onKey=function(e){
        if(e.target!==el)return;
        if(self._earthProjection&&['+','=','-'].includes(e.key)){e.preventDefault();stepZoom(e.key==='-'?-1:1,el.clientWidth/2,el.clientHeight/2);return;}
        self._popupFitFlight=null;var p=self._ppu(),step=60/p;
        if(self._earthProjection&&/^Arrow(Left|Right|Up|Down)$/.test(e.key))self._earthProjection.pan(({ArrowLeft:60,ArrowRight:-60})[e.key]||0,({ArrowUp:60,ArrowDown:-60})[e.key]||0);
        else if(e.key==='ArrowLeft')self._flatCenter.x-=step;else if(e.key==='ArrowRight')self._flatCenter.x+=step;
        else if(e.key==='ArrowUp')self._flatCenter.z-=step;else if(e.key==='ArrowDown')self._flatCenter.z+=step;
        else if(e.key==='+'||e.key==='=')self._zoomAt(key==='earth'?earthStep(self._flatZoom,1):self._flatZoom+1,el.clientWidth/2,el.clientHeight/2);
        else if(e.key==='-')self._zoomAt(key==='earth'?earthStep(self._flatZoom,-1):self._flatZoom-1,el.clientWidth/2,el.clientHeight/2);
        else if(e.key==='Escape')self._closePopupToBase();else return;
        e.preventDefault();self._syncUrl();self._dirty=true;
      };
      el.addEventListener('pointerdown',this._onDown);el.addEventListener('pointermove',this._onMove);el.addEventListener('pointerup',this._onUp);el.addEventListener('pointercancel',this._onUp);
      el.addEventListener('wheel',this._onWheel,{passive:false});el.addEventListener('keydown',this._onKey);
      el.addEventListener('dblclick',this._onDoubleClick);
    },
    _unbindEvents: function() {
      var el=this._container;if(!el)return;
      el.removeEventListener('pointerdown',this._onDown);el.removeEventListener('pointermove',this._onMove);el.removeEventListener('pointerup',this._onUp);el.removeEventListener('pointercancel',this._onUp);el.removeEventListener('wheel',this._onWheel);el.removeEventListener('keydown',this._onKey);
      el.removeEventListener('dblclick',this._onDoubleClick);
    },
    _pickPlane: function(e) {var r=this._container.getBoundingClientRect(),p=this._ppu();if(this._earthProjection){var q=this._earthProjection.pick(e.clientX-r.left,e.clientY-r.top);return q?new THREE.Vector3(q.x,0,q.z):null;}return new THREE.Vector3(this._flatCenter.x+(e.clientX-r.left-r.width/2)/p,0,this._flatCenter.z+(e.clientY-r.top-r.height/2)/p);},
    _positionPopup: function(pop,x,y) {
      if(pop)pop.classList.add("rm-universe2d-popup");
      if(pop&&pop.classList.contains('rm-stars3d-coords')){
        var width=Math.min(320,this._container.clientWidth-24);
        pop.style.setProperty('width',width+'px','important');pop.style.setProperty('max-width',width+'px','important');pop.style.setProperty('left',x+'px','important');pop.style.setProperty('top',y+'px','important');pop.style.setProperty('bottom','auto','important');pop.style.setProperty('transform','translate(-50%,calc(-100% - 18px))','important');return;
      }
      if(window.rmUniversePopupLayout && window.rmUniversePopupLayout(this,pop))return;
      if(!pop||!this._container)return;
      var w=this._container.clientWidth,h=this._container.clientHeight;
      pop.style.setProperty('left','50%');pop.style.setProperty('top','56px');pop.style.setProperty('bottom','auto');pop.style.setProperty('transform','translate(-50%,0)');
      pop.style.setProperty('max-width',Math.max(240,w-24)+'px');pop.style.setProperty('max-height',Math.max(100,h-120)+'px');pop.style.overflowY='auto';
      pop.classList.add('rm-universe2d-popup');
    },
    _showFeaturePopup: function(f,x,y) {
      this._changingFeature=true;
      try{Base.prototype._showFeaturePopup.call(this,f,x,y);}finally{this._changingFeature=false;}
      if(!this._popup)return;
      var self=this,close=this._popup.querySelector('.rm-countries-globe-popup-close');if(close)close.setAttribute('aria-label','Close detail');
      window.rmObjectNavigation.ensureArrows(this._popup,this._popup.querySelector('.rm-pop'),function(dir){self.navFrom(String(f.properties.id),dir);});
      if(key!=='earth'){
        if(window.rmUiOnPopupOpen)window.rmUiOnPopupOpen(this._popup,null,this);
      }
      this._dirty=true;
    },
    _setActiveFeature: function(f) {
      if(!f&&this._changingFeature)return;
      if(this._activeFeature===f)return;
      window.rmObjectSelection.set(this,f);
      if(key==='universe'){this.__rmUniverseLabelLayoutViewKey=null;this.__rmUniversePanLayoutKeepOnce=false;}
      var colors=this._dots&&this._dots.geometry.getAttribute('color');
      (this._markers||[]).forEach(function(marker,index){var home=/^Laniakea/.test(marker.__rmFeature.properties.name);window.rmObjectSelection.syncMarker(marker,f,{tip:/^(stars|milkyway|localgroup|laniakea|universe|solar)$/.test(key)?window.rmSyncSpaceActiveTip:null});if(colors)colors.setXYZ(index,home?.66:1,home?.94:1,home?.69:1);});
      if(colors)colors.needsUpdate=true;
      this._dirty=true;
    },
    _responsiveHomeView:function(){
      if(!this._container)return null;
      if(key==='earth')return window.rmEarthHomeView(this._container.clientWidth,this._container.clientHeight);
      if(this._container.clientWidth>700)return null;
      var bounds=[Infinity,Infinity,-Infinity,-Infinity],self=this;
      function add(x,z){if(!isFinite(x)||!isFinite(z))return;bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],z);bounds[2]=Math.max(bounds[2],x);bounds[3]=Math.max(bounds[3],z);}
      if(/^(earth|moon|mars)$/.test(key)){add(-180,-180);add(180,180);}
      else{
        this._features().forEach(function(f){var p=self._flatP3(f);add(p[0],-p[1]);});
        if(this._art){var g=this._art.geometry.parameters,w=g.width||360,h=g.height||360;add(this._art.position.x-w/2,this._art.position.z-h/2);add(this._art.position.x+w/2,this._art.position.z+h/2);}
        if(key==='solar')rmSolar2DCatalog().orbits.forEach(function(o){o.points.forEach(function(p){add(p[0],-p[1]);});});
        if(key==='localgroup'){add(-130.64,-130.64);add(130.64,130.64);}
      }
      if(!isFinite(bounds[0]))return null;
      var width=Math.max(1,this._container.clientWidth-40),height=Math.max(1,this._container.clientHeight-128),p=Math.min(width/Math.max(1,bounds[2]-bounds[0]),height/Math.max(1,bounds[3]-bounds[1])),z=Math.max(-8,Math.floor(Math.log2(p*360*K/256)));
      /* Keep narrow-screen defaults aligned with the intended 2D home states. */
      if(/^(earth|moon|mars)$/.test(key))z=Math.max(1,z);
      else if(key==='universe')z=Math.max(2,z);
      minimumZoom=Math.min(minimumZoom,z);p=256*Math.pow(2,z)/360/K;
      var center=toGeo(new THREE.Vector3((bounds[0]+bounds[2])/2,0,(bounds[1]+bounds[3])/2+8/p));
      this._mobileHomeBounds=bounds;return{center:[center.lat,center.lng],zoom:z};
    },
    _rmRestoreInitialHomeState:function(){if(key==='earth'||!this._rmInitialHomeState||!this._container||this._container.clientWidth>700)return false;this._closePopupToBase();this._flatCenter.copy(this._rmInitialHomeState.center);this._flatZoom=/^(moon|mars)$/.test(key)&&this._container.clientWidth<=700?Math.max(1,this._rmInitialHomeState.zoom):this._rmInitialHomeState.zoom;this._syncUrl();this._dirty=true;return true;},
    resetHome: function() {if(this._rmRestoreInitialHomeState())return;this._closePopupToBase();var v=this._responsiveHomeView()||(window.rmDefaultViewForBasemap?rmDefaultViewForBasemap(title,'map'):{center:[26,11],zoom:3});this._flatCenter=fromGeo(v.center[0],v.center[1]);this._flatZoom=v.zoom;this._syncUrl();this._dirty=true;},
    locateToggle: function() {var result=Base.prototype.locateToggle.call(this);if(result&&cfg.locatePosition){this._locateEl.__rmP3=cfg.locatePosition.call(this);this._projectMarkers();}if(result&&cfg.onLocate)cfg.onLocate.call(this);this._dirty=true;return result;},
    locateClear: function() {Base.prototype.locateClear.call(this);this._dirty=true;},
    _measureAdd: function(v) {
      this._closePopupToBase();
      Base.prototype._measureAdd.call(this,v);
      var n=this._measurePts.length,scale=window.__rmScaleControl;
      if(n>=2){var distance=this._measurePts[n-2].distanceTo(v);this._measureLabels[this._measureLabels.length-1].textContent=scale&&scale._formatLightYearsLabel?scale._formatLightYearsLabel(distance*cfg.units):distance.toFixed(2)+' billion light years';}
      this._dirty=true;
    },
    _measureRedraw: function(){var old=this._measureLine;Base.prototype._measureRedraw.call(this);if(old){old.geometry.dispose();old.material.dispose();}},
    _measureClear: function() {var old=this._measureLine;Base.prototype._measureClear.call(this);if(old){old.geometry.dispose();old.material.dispose();}this._dirty=true;},
    _coordsSyncUrl: function(v,note) {
      var ll=toGeo(v),q=new URLSearchParams(location.search);q.set('p','1');q.set('plat',ll.lat.toFixed(cfg.precision||6));q.set('plng',ll.lng.toFixed(cfg.precision||6));if(note)q.set('t',note);else q.delete('t');
      history.replaceState(history.state,'',location.pathname+'?'+(window.rmQsWithLb?rmQsWithLb(q):q.toString())+location.hash);
    },
    _coordsShow: function(v,note,skipUrl) {
      this._closePopupToBase();
      // Reuse the scene's note editor while preserving the flat camera.
      var camera=this._camera,group=this._group,position=camera.position.clone(),rotation=group.rotation.clone();
      Base.prototype._coordsShow.call(this,v,note,skipUrl);
      group.rotation.copy(rotation);camera.position.copy(position);this._updateFlatCamera();this._ensureFlatPointVisible();this._dirty=true;
    },
    _coordsClear: function(keepUrl) {Base.prototype._coordsClear.call(this,keepUrl);this._dirty=true;},
    _updateScale: function() {
      if(cfg.updateScale)return cfg.updateScale.call(this);
      var scale=window.__rmScaleControl;if(!scale||!scale._mLine)return;
      var perPx=cfg.units/this._ppu(),max=Math.min(scale.options.maxWidth||195,this._container.clientWidth-24),value=max*perPx,power=Math.pow(10,Math.floor(Math.log10(value))),r=value/power,n=(r>=5?5:r>=3?3:r>=2?2:r>=1.5?1.5:1)*power;
      var label=scale._formatLightYearsLabel(n),context=(this._scaleTextCanvas||(this._scaleTextCanvas=document.createElement('canvas'))).getContext('2d');context.font=getComputedStyle(scale._mLine).font||'11px Arial';
      if(context.measureText(label).width+12>n/perPx){var steps=[1,1.5,2,3,5,10];for(var i=0;i<steps.length;i++){var candidate=steps[i]*power;if(candidate>=n&&(candidate/perPx)>=context.measureText(scale._formatLightYearsLabel(candidate)).width+12){n=candidate;label=scale._formatLightYearsLabel(n);break;}}}
      scale._mLine.style.display='';scale._mLine.style.width=n/perPx+'px';if(scale._mLine.textContent!==label)scale._mLine.textContent=label;scale._mLine.title=document.documentElement.lang==='cs'||/^\/cz(?:\/|$)/.test(location.pathname)?'Vzdálenost na ploché mapě vesmíru':'Distance in the flat Universe map';
    }
  });
  if(cfg.methods)Object.keys(cfg.methods).forEach(function(name){Flat.prototype[name]=cfg.methods[name];});
  if(cfg.methods&&typeof cfg.methods.resetHome==='function'){var customResetHome=Flat.prototype.resetHome;Flat.prototype.resetHome=function(){if(this._rmRestoreInitialHomeState())return;return customResetHome.apply(this,arguments);};}
  var css=document.createElement('style');css.textContent='.rm-universe2d-scene .rm-stars3d-marker,.rm-universe2d-scene .rm-stars3d-tip{animation:none!important;transition:none!important;}.rm-universe2d-scene .rm-stars3d-marker .rm-stars3d-tip{bottom:calc(100% + 6px)!important;z-index:40!important;}.rm-universe2d-scene .rm-stars3d-marker[aria-label="Phoenix Cluster"] .rm-stars3d-tip{top:calc(100% + 6px)!important;bottom:auto!important;}.rm-universe2d-scene .rm-stars3d-marker[aria-label="Bullet Cluster"] .rm-stars3d-tip{left:auto!important;right:calc(100% + 5px)!important;bottom:50%!important;transform:translateY(50%)!important;}.rm-universe2d-scene .rm-space3d-measure-handle{width:18px;height:18px;}.rm-universe2d-scene .rm-stars3d-mlab{z-index:7!important;transform-origin:center;}.rm-universe2d-scene .rm-space3d-measure-total{z-index:10!important;}:root[data-rm-universe-flat] #map>.mm-map-pane{display:none!important}.rm-universe2d-scene{z-index:450!important}.rm-universe2d-scene canvas{display:block}.rm-universe2d-scene .rm-stars3d-marker[aria-label^="Laniakea"]{z-index:4000!important;}.rm-universe2d-hit{position:absolute;width:24px;height:24px;left:-3px;top:-3px;pointer-events:auto;cursor:pointer}.rm-universe2d-scene .rm-stars3d-marker.rm-space3d-selected::after{display:none!important}.rm-universe-load-error{position:absolute;bottom:70px;left:20px;color:white;background:#101722;padding:12px}';
  if(key==='universe')css.textContent+='#map .rm-universe2d-symbols .rm-stars3d-marker:not(.rm-universe2d-cmb-ring){width:var(--rm-universe-dot-size,18px);height:var(--rm-universe-dot-size,18px)}#map .rm-universe2d-symbols .rm-stars3d-marker.rm-space3d-selected{z-index:100000!important}#map .rm-universe2d-symbols .rm-stars3d-marker:not(.rm-universe2d-cmb-ring) .rm-universe2d-hit{width:max(24px,var(--rm-universe-dot-size,18px));height:max(24px,var(--rm-universe-dot-size,18px));left:50%;top:50%;transform:translate(-50%,-50%)}.rm-universe2d-symbols .rm-stars3d-marker::before{content:"";position:absolute;left:50%;top:50%;width:var(--rm-universe-dot-size,18px);height:var(--rm-universe-dot-size,18px);box-sizing:border-box;transform:translate(-50%,-50%);border:1.5px solid #d2e8ef;border-radius:50%;background:#a4c7d4;box-shadow:0 0 0 1px #19242b;pointer-events:none;transition:none!important}.rm-universe2d-symbols .rm-stars3d-marker.rm-space3d-selected::before{box-shadow:var(--rm-point-casing,0 0 0 1px #65634d,0 0 0 8px #ffff00,0 0 0 9px #65634d)}.rm-universe2d-symbols .rm-stars3d-marker::after{display:none!important;content:none!important}';
  if(key==='universe')css.textContent+='.rm-universe2d-symbols .rm-stars3d-marker.rm-universe2d-cmb-ring{pointer-events:none!important;overflow:visible!important;cursor:pointer!important}.rm-universe2d-symbols .rm-universe2d-cmb-ring .rm-stars3d-tip,.rm-universe2d-symbols .rm-universe2d-cmb-ring::before{display:none!important}.rm-universe2d-cmb-ring-svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none;cursor:pointer}.rm-universe2d-cmb-ring-svg .rm-cmb-visible-ring{fill:transparent;stroke:#8bd5ff;stroke-width:1;vector-effect:non-scaling-stroke;pointer-events:none;filter:drop-shadow(0 0 2px rgba(84,185,255,.55))}.rm-universe2d-cmb-ring-svg .rm-cmb-hit-ring{fill:transparent;stroke:rgba(0,0,0,0);stroke-width:24;vector-effect:non-scaling-stroke;pointer-events:stroke;cursor:pointer}.rm-universe2d-symbols .rm-universe2d-cmb-ring:focus-visible{outline:none}';
  document.head.appendChild(css);
  var loading=false;
  function wanted(){return window.__rmGroups&&map.hasLayer(__rmGroups[groupKey])&&(cfg.isFlatWanted?cfg.isFlatWanted():!window.RMRouteIdentity.activeLayer('2'))&&!(window[sphereName]&&map.hasLayer(window[sphereName]));}
  function sync(){
    if(location.pathname.split('/')[1]!==routeKey)document.documentElement.removeAttribute('data-rm-universe-loading');
    if(!wanted()){if(window[flatName]&&map.hasLayer(window[flatName]))map.removeLayer(window[flatName]);return;}
    if(window[flatName]&&map.hasLayer(window[flatName]))return;
    if(loading)return;loading=true;
    function boot(){loading=false;if(!wanted())return;
      // Remove the previous flat scene before creating the next one,
      // regardless of the order in which the map's event listeners were registered.
      ['earth','moon','mars','solar','stars','milkyway','localgroup','laniakea','universe'].forEach(function(other){if(other===key)return;var previous=window['layer_'+other+'_2d'];if(previous&&map.hasLayer(previous))map.removeLayer(previous);});
      if(!window[flatName])window[flatName]=new Flat();map.addLayer(window[flatName]);}
    function withData(){
      // Astronomy geometry is built once. Do not create an empty scene before its catalogue arrives.
      if(/^(stars|milkyway|localgroup|laniakea|universe)$/.test(key)&&!(window['json_'+key]&&window['json_'+key].features&&window['json_'+key].features.length)){loading=false;return;}
      if(!wanted()){loading=false;return;}
      if(window.THREE)boot();else rmLoadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',boot);
    }
    if(/^(stars|milkyway|localgroup|laniakea|universe)$/.test(key)&&typeof window.rmEnsureBasemapData==='function')rmEnsureBasemapData(title,withData);else withData();
  }
  var syncPending=false;
  map.on('layeradd layerremove baselayerchange',function(){if(syncPending)return;syncPending=true;setTimeout(function(){syncPending=false;sync();},0);});
  window[api+'ApplyView']=function(lat,lng,z){var s=window[flatName];if(!s||!s._container||!wanted())return;var center=fromGeo(lat,lng),zoom=clampZoom(z,key==='earth');if(Math.abs(center.x-s._flatCenter.x)<1e-8&&Math.abs(center.z-s._flatCenter.z)<1e-8&&zoom===s._flatZoom)return;s._flatCenter=center;s._flatZoom=zoom;s._syncUrl();s._dirty=true;};
  var restoreGeneration=0;
  window.addEventListener('popstate',function(){
    var expected=window.RMMapState.identity(),generation=++restoreGeneration,view=window.RMMapState.camera();
    setTimeout(function(){
      if(generation!==restoreGeneration||!window.RMMapState.sameRoute(expected))return;
      sync();var s=window[flatName];if(!s||!s._container||!wanted()||!window.RMMapState.sameRoute(expected))return;
      if(expected.id===routeKey+':2d'&&view){s._flatCenter=fromGeo(view.lat,view.lng);s._flatZoom=clampZoom(view.z,true);s._syncUrl();s._dirty=true;}
      s._closePopup();s._restorePopupSoon();
    },100);
  },true);
  // Existing projection buttons emit layer events, which also cover direct URLs.
  window.rmObjectNavigation.register(routeKey,flatName,function(){return wanted()&&window.rmObjectNavigation.activeScene(window[flatName]);},function(id,dir){return window[flatName].navFrom(id,dir);},20);
  var home=window.rmZoomHomeReset;
  if(home)window.rmZoomHomeReset=function(){var scene=window[flatName];if(wanted()&&scene&&(key!=='earth'||scene._earthProjection)){scene.resetHome();return true;}return home.apply(this,arguments);};
  var lc=window.lc;if(lc&&lc._onClick){var locate=lc._onClick;lc._onClick=function(){if(wanted()&&window[flatName]){var on=window[flatName].locateToggle();if(on&&lc._setClasses)lc._setClasses('active');else if(lc._cleanClasses)lc._cleanClasses();return;}return locate.apply(this,arguments);};}
  ['rmMeasureClearAll','rmMeasureTopEnable','rmCoordsTopEnable'].forEach(function(name){var original=window[name];if(!original)return;window[name]=function(){var s=window[flatName];if(s&&s._container){if(name==='rmMeasureClearAll')s._measureClear();else if(name==='rmCoordsTopEnable'&&!arguments[0])s._coordsClear();else if(name==='rmMeasureTopEnable')s._container.classList.toggle('rm-universe-measure-off',!arguments[0]);}return original.apply(this,arguments);};});
  window[api+'View']=function(){var s=window[flatName];if(!s||!s._container||!wanted())return null;var ll=toGeo(s._flatCenter);return{lat:ll.lat,lng:ll.lng,z:s._flatZoom};};
  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape'||document.querySelector('.rm-lightbox.show')||!wanted())return;
    var s=window[flatName];if(!s||!s._container)return;
    if(s._coordsPopupEl)s._coordsClear();else if(s._popup||s._activeFeature)s._closePopupToBase();else return;
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  var getPoint=window.rmCoordsGetLatLng,clearPoint=window.rmCoordsClear,placePoint=window.rmCoordsPlaceLatLng;
  if(getPoint)window.rmCoordsGetLatLng=function(){var s=window[flatName];if(wanted()&&s&&s._pointEl){var p=s._pointEl.__rmP3;return toGeo(new THREE.Vector3(p[0],p[2],-p[1]));}return getPoint.apply(this,arguments);};
  if(clearPoint)window.rmCoordsClear=function(){var s=window[flatName];if(wanted()&&s&&s._container)s._coordsClear();return clearPoint.apply(this,arguments);};
  if(placePoint)window.rmCoordsPlaceLatLng=function(ll){var s=window[flatName];if(wanted()&&s&&s._container&&ll){s._coordsShow(fromGeo(Number(ll.lat),Number(ll.lng)));return true;}return placePoint.apply(this,arguments);};
  var measureStyle=document.createElement('style');measureStyle.textContent='.rm-universe-measure-off :is(.rm-space3d-measure-svg,.rm-space3d-measure-handle,.rm-space3d-measure-total,.rm-stars3d-mlab){display:none!important}';document.head.appendChild(measureStyle);
  // Reapply the flat scale after a host toolbar change.
  if(window.__rmScaleControl){var update=__rmScaleControl._update;__rmScaleControl._update=function(){if(wanted()&&window[flatName]&&window[flatName]._container)return window[flatName]._updateScale();return update.apply(this,arguments);};}
  sync();
  };
  window.rmNativeFlatView=function(){var key=location.pathname.split('/')[1],api=/^(|earth|countries|eez|flags|coats)$/.test(key)?'rmEarthFlat':key==='moon'?'rmMoonFlat':key==='mars'?'rmMarsFlat':key==='solar'?'rmSolarFlat':key==='stars'?'rmStarsFlat':key==='milkyway'?'rmMilkyWayFlat':key==='local-group'?'rmLocalGroupFlat':key==='laniakea'?'rmLaniakeaFlat':'rmUniverseFlat';return window[api+'View']?window[api+'View']():null;};
  rmRegisterSpaceFlat({key:'universe',title:'Universe',api:'rmUniverseFlat',position:function(f){var p=f.properties||{},ids={'observable-universe-coma-supercluster':1,'observable-universe-sloan-great-wall':1,'observable-universe-shapley-supercluster':1};return ids[p.id]&&Array.isArray(p.p3)?[Number(p.p3[0]),Number(p.p3[1]),0]:null;},locatePosition:function(){var home=this._features().find(function(f){return /^Laniakea/.test(f.properties.name);});return home?this._flatP3(home):[0,0,0];},project:function(){
    var scene=this,container=this._container,markers=this._markers||[];
    if(!container)return;
    var w=container.clientWidth||1,h=container.clientHeight||1,small=w<=700;
    var zoom=Math.floor(this._flatZoom),symbolSize=typeof window.rmEarthMarkerSize==='function'?window.rmEarthMarkerSize('capitals',zoom):(zoom>=8?64:zoom>=6?48:32),dotSize=symbolSize*36/64;
    var dotCss=dotSize+'px';if(container.style.getPropertyValue('--rm-universe-dot-size')!==dotCss)container.style.setProperty('--rm-universe-dot-size',dotCss);
    markers.forEach(function(marker){if(marker.classList.contains('rm-universe2d-cmb-ring')){var diameter=256*Math.pow(2,scene._flatZoom)*(2*85.523117/382.67),p=marker.__rmP3||[0,0,0],point=new THREE.Vector3(Number(p[0])||0,Number(p[2])||0,-(Number(p[1])||0)).project(scene._camera),cx=(.5*point.x+.5)*w,cy=(-.5*point.y+.5)*h;marker.style.width=diameter+'px';marker.style.height=diameter+'px';marker.style.transform='translate('+cx+'px,'+cy+'px) translate(-50%,-50%)';marker.style.display=cx+diameter/2>=0&&cx-diameter/2<=w&&cy+diameter/2>=0&&cy-diameter/2<=h?'':'none';marker.style.zIndex='2';}});
    var viewKey=[this._flatZoom,this._flatCenter&&this._flatCenter.x,this._flatCenter&&this._flatCenter.z,w,h,markers.map(function(marker){return marker.style.display==='none'?'0':marker.classList.contains('rm-space3d-selected')?'2':'1';}).join('')].join('|');
    if(scene.__rmUniversePanLayoutLock)return;
    if(scene.__rmUniversePanLayoutKeepOnce){scene.__rmUniversePanLayoutKeepOnce=false;scene.__rmUniverseLabelLayoutViewKey=viewKey;return;}
    if(scene.__rmUniverseLabelLayoutViewKey===viewKey)return;
    var
      safe={left:8,right:w-8,top:52,bottom:h-82},occupied=[],items=[];
    markers.forEach(function(marker,index){
      if(marker.classList.contains('rm-universe2d-cmb-ring')){var diameter=256*Math.pow(2,scene._flatZoom)*(2*85.523117/382.67);marker.style.width=diameter+'px';marker.style.height=diameter+'px';marker.style.zIndex='2';return;}
      var tip=marker.querySelector('.rm-stars3d-tip');
      if(!tip||marker.style.display==='none')return;
      if(!marker.__rmUniverseLabelDeclutterBound){marker.__rmUniverseLabelDeclutterBound=true;marker.addEventListener('pointerenter',function(){var label=this.querySelector('.rm-stars3d-tip');if(label&&label.dataset.rmLabelSuppressed)label.style.setProperty('visibility','visible','important');});marker.addEventListener('pointerleave',function(){scene._dirty=true;});}
      var r=tip.getBoundingClientRect(),m=marker.getBoundingClientRect();
      if(!r.width||!r.height||!m.width||!m.height)return;
      var name=marker.getAttribute('aria-label')||'',selected=marker.classList.contains('rm-space3d-selected'),
        anchorX=m.left+m.width/2,anchorY=m.top+m.height/2;
      items.push({marker:marker,tip:tip,index:index,name:name,selected:selected,x:anchorX,y:anchorY,width:r.width,height:r.height});
    });
    // Give each object one marker-relative label anchor for its lifetime.
    // Selection only changes priority/visibility, never the chosen side or gap.
    function normalOrder(a,b){
      var ah=/^Laniakea/.test(a.name),bh=/^Laniakea/.test(b.name);
      if(ah!==bh)return ah?-1:1;
      var ac=Math.hypot(a.x-w/2,a.y-h/2),bc=Math.hypot(b.x-w/2,b.y-h/2);
      return ac-bc||a.index-b.index;
    }
    function overlaps(box,other){return box.left<other.right+4&&box.right>other.left-4&&box.top<other.bottom+3&&box.bottom>other.top-3;}
    function inside(box){return box.left>=safe.left&&box.right<=safe.right&&box.top>=safe.top&&box.bottom<=safe.bottom;}
    // The full selection casing is 9px outside the dot. Reserve its space
    // permanently, including on unselected markers, to avoid label jumps.
    var gap=dotSize/2+12;
    var sides=[[0,-1],[1,0],[-1,0],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]];
    function boxAt(item,side){
      var d=sides[side],x=item.x+(d[0]===0?-item.width/2:d[0]>0?gap:-gap-item.width),
        y=item.y+(d[1]===0?-item.height/2:d[1]>0?gap:-gap-item.height);
      return {left:x,right:x+item.width,top:y,bottom:y+item.height};
    }
    items.sort(normalOrder);
    var anchors=[];
    items.forEach(function(item){
      var marker=item.marker,tip=item.tip,side=marker.__rmUniverseLabelSide;
      if(side==null){
        side=0;
        for(var i=0;i<sides.length;i++){
          var candidate=boxAt(item,i);
          if(inside(candidate)&&!anchors.some(function(other){return overlaps(candidate,other);})){side=i;break;}
        }
        marker.__rmUniverseLabelSide=side;
      }
      var d=sides[side],left=d[0]===0?'50%':'calc(50% '+(d[0]>0?'+':'-')+' '+gap+'px)',
        top=d[1]===0?'50%':'calc(50% '+(d[1]>0?'+':'-')+' '+gap+'px)',
        tx=d[0]===0?'-50%':d[0]<0?'-100%':'0%',ty=d[1]===0?'-50%':d[1]<0?'-100%':'0%';
      tip.style.setProperty('left',left,'important');tip.style.setProperty('top',top,'important');
      tip.style.setProperty('right','auto','important');tip.style.setProperty('bottom','auto','important');
      tip.style.setProperty('transform','translate('+tx+','+ty+')','important');
      var box=boxAt(item,side);if(inside(box)&&!anchors.some(function(other){return overlaps(box,other);}))anchors.push(box);
    });
    items.sort(function(a,b){return Number(b.selected)-Number(a.selected)||normalOrder(a,b);});
    items.forEach(function(item){
      var tip=item.tip,box=boxAt(item,item.marker.__rmUniverseLabelSide),limit=small?14:31;
      var visible=item.selected||(occupied.length<limit&&inside(box)&&!occupied.some(function(other){return overlaps(box,other);}));
      tip.style.setProperty('visibility',visible?'visible':'hidden','important');
      if(visible){delete tip.dataset.rmLabelSuppressed;occupied.push(box);}else tip.dataset.rmLabelSuppressed='1';
    });
    scene.__rmUniverseLabelLayoutViewKey=viewKey;
  },cx:192.73294/382.67*360-180,cy:(.5-162.16321/382.66925)*360,k:46.5/(85.523117/382.67*360),units:1e9,attribution:'Image © A. Z. Colvin / Wikimedia Commons | <a href="/credits.html" target="_blank" rel="noopener">©</a>'});
})();


