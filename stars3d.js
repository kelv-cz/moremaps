/* Nearest Stars — Sphere View (3D). Sun at origin, 30 ly radius.
   Follows the moon/mars globe layer pattern (THREE from CDN, DOM markers
   projected to screen, ?v=2 selects the 3D view on /stars). */
(function () {
  "use strict";
  function syncSpaceActiveTip(marker,active){
    var tip=marker.querySelector('.rm-stars3d-tip');if(!tip)return;
    var rules={'background':'transparent','color':'#202b34','-webkit-text-fill-color':'#202b34','-webkit-text-stroke':'4px #ffff00','paint-order':'stroke fill','text-shadow':'none','font':'700 12px/1.2 Arial,Helvetica,sans-serif','border':'0','padding':'0','box-shadow':'none','opacity':'1','visibility':'visible'};
    if(active){
      if(!tip.__rmSpaceOriginalStyle){tip.__rmSpaceOriginalStyle={};Object.keys(rules).forEach(function(k){tip.__rmSpaceOriginalStyle[k]=[tip.style.getPropertyValue(k),tip.style.getPropertyPriority(k)];});}
      Object.keys(rules).forEach(function(k){if(tip.style.getPropertyValue(k)!==rules[k]||tip.style.getPropertyPriority(k)!=='important')tip.style.setProperty(k,rules[k],'important');});
    }else if(tip.__rmSpaceOriginalStyle){
      Object.keys(tip.__rmSpaceOriginalStyle).forEach(function(k){var old=tip.__rmSpaceOriginalStyle[k];if(old[0])tip.style.setProperty(k,old[0],old[1]);else tip.style.removeProperty(k);});delete tip.__rmSpaceOriginalStyle;
    }
  }



  function retryBounded(fn, delay, limit) {
    fn.__rmRetryCount = (fn.__rmRetryCount || 0) + 1;
    if (fn.__rmRetryCount <= (limit || 60)) setTimeout(fn, delay);
  }
  if (window.__rmStars3DInstalled) return;
  window.__rmStars3DInstalled = true;

  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

  // URL params captured at load time — other boot code may rewrite the query
  // string before the 3D layer gets a chance to read it.
  var BOOT = (function () {
    try {
      var sp = new URLSearchParams(location.search || "");
      return {
        v: sp.get("v"),
        lat: sp.get("lat"),
        lng: sp.get("lng"),
        z: sp.get("z"),
        p: sp.get("p"),
        plat: sp.get("plat"),
        plng: sp.get("plng"),
        t: sp.get("t"),
      };
    } catch (e) {
      return {};
    }
  })();
  var boot3DViewUsed = false;

  var LY_DEG = (4.8554 * 360) / 298; // map degrees (lng / merc) per light year
  function planeToLatLng(v) {
    var lng = Math.max(-179.9, Math.min(179.9, v.x * LY_DEG)),
      merc = Math.max(-179.9, Math.min(179.9, -v.z * LY_DEG)),
      lat = (Math.atan(Math.sinh((merc * Math.PI) / 180)) * 180) / Math.PI;
    return { lat: lat, lng: lng };
  }
  function latLngToPlane(lat, lng) {
    var merc = (Math.log(Math.tan(Math.PI / 4 + (((Number(lat) || 0) * Math.PI) / 180) / 2)) * 180) / Math.PI;
    return new THREE.Vector3((Number(lng) || 0) / LY_DEG, 0, -merc / LY_DEG);
  }

  var SHORT_NAMES = {
    "Alpha Centauri A": "α Cen A",
    "Alpha Centauri B": "α Cen B",
    "Proxima Centauri": "Proxima",
    "Omicron 2 Eridani (40 Eridani)": "40 Eridani",
    "WISE 0855−0714": "WISE 0855",
    "Beta Comae Berenices": "Beta Comae",
  };
  function shortName(name) {
    name = String(name || "");
    if (SHORT_NAMES[name]) return SHORT_NAMES[name];
    return name
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\s+A\+B(\+C)?$/i, "")
      .trim();
  }

  // Catalog diameters are in km. Display radii are deliberately compressed:
  // a true light-year scale would make even Sirius invisible at map zoom.
  function starProfile(p) {
    var t = String(p.type || "").toLowerCase(), n = String(p.name || "").trim().toLowerCase();
    var spectral = String(p.spectral_type || p.spectral_class || p.spectrum || "").trim().toUpperCase();
    var color = "#fff1df", ratio = 1, glow = .35, grain = .75;
    if (/white dwarf/.test(t)) { color = "#dbe9ff"; ratio = .013; glow = .21; grain = .18; }
    else if (/brown dwarf/.test(t)) { color = "#b65936"; ratio = .10; glow = .12; grain = .5; }
    else if (/red dwarf/.test(t) || /^M[0-9]/.test(spectral)) { color = "#ff9a61"; ratio = .25; glow = .26; grain = 1; }
    else if (/orange|k-type/.test(t) || /^K[0-9]/.test(spectral)) { color = "#ffce91"; ratio = .7; glow = .33; }
    else if (/blue|b-type|o-type/.test(t) || /^[OB][0-9]/.test(spectral)) { color = "#b8d5ff"; ratio = 3; glow = .54; grain = .45; }
    else if (/white|a-type/.test(t) || /^A[0-9]/.test(spectral)) { color = "#e3edff"; ratio = 1.8; glow = .46; grain = .5; }
    else if (/yellow-white|f-type|subgiant/.test(t) || /^F[0-9]/.test(spectral)) { color = "#fff5e7"; ratio = 1.4; glow = .42; }
    else if (/yellow|g-type/.test(t) || /^G[0-9]/.test(spectral)) { color = "#ffe4b2"; ratio = 1; }
    if (n === "sun") { color = "#ffe4b2"; ratio = 1; glow = .4; grain = .9; }
    var raw = p.diameter_km != null && p.diameter_km !== "" ? p.diameter_km : p.size;
    var km = Number(String(raw == null ? "" : raw).replace(/[,\s]/g, ""));
    if (isFinite(km) && km > 0) ratio = km / 1392700;
    var radius = Math.max(.19, Math.min(1.05, .64 * Math.pow(ratio, .28)));
    var seed = 0;
    for (var i = 0; i < n.length; i++) seed = (seed * 31 + n.charCodeAt(i)) % 997;
    return {color:color, radius:radius, glow:glow, grain:grain, seed:seed / 17};
  }

  // Self-emitting spherical photosphere. Object-space granulation stays fixed
  // on the surface as the camera orbits; limb darkening gives a real 3D edge.
  function makeStarSurface(profile) {
    return new THREE.ShaderMaterial({
      uniforms:{
        uColor:{value:new THREE.Color(profile.color)},
        uSeed:{value:profile.seed},
        uGrain:{value:profile.grain}
      },
      vertexShader:[
        "varying vec3 vLocal; varying vec3 vNormal; varying vec3 vView;",
        "void main(){",
        " vLocal=position; vNormal=normalize(normalMatrix*normal);",
        " vec4 mv=modelViewMatrix*vec4(position,1.0); vView=-mv.xyz;",
        " gl_Position=projectionMatrix*mv;",
        "}"
      ].join("\n"),
      fragmentShader:[
        "uniform vec3 uColor; uniform float uSeed; uniform float uGrain;",
        "varying vec3 vLocal; varying vec3 vNormal; varying vec3 vView;",
        "float hash3(vec3 p){p=fract(p*0.3183099+vec3(.11,.37,.73));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}",
        "float noise3(vec3 p){",
        " vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);",
        " return mix(mix(mix(hash3(i),hash3(i+vec3(1.,0.,0.)),f.x),mix(hash3(i+vec3(0.,1.,0.)),hash3(i+vec3(1.,1.,0.)),f.x),f.y),",
        " mix(mix(hash3(i+vec3(0.,0.,1.)),hash3(i+vec3(1.,0.,1.)),f.x),mix(hash3(i+vec3(0.,1.,1.)),hash3(i+vec3(1.,1.,1.)),f.x),f.y),f.z);",
        "}",
        "void main(){",
        " vec3 q=normalize(vLocal)+vec3(uSeed,uSeed*.73,uSeed*.31);",
        " float a=noise3(q*9.0), b=noise3(q*37.0), c=noise3(q*81.0);",
        " float detail=.55*a+.32*b+.13*c;",
        " float granule=smoothstep(.22,.72,detail);",
        " float mu=max(0.0,dot(normalize(vNormal),normalize(vView)));",
        " float limb=.42+.58*pow(mu,.55);",
        " float brightness=(.82+uGrain*(granule-.35)*.48)*limb;",
        " vec3 hot=mix(uColor,vec3(1.0),.14*granule*mu);",
        " gl_FragColor=vec4(clamp(hot*brightness,0.0,1.0),1.0);",
        "}"
      ].join("\n"),
      depthTest:true, depthWrite:true, transparent:false
    });
  }

  function makeGlowTexture(inner, outer) {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(0.25, outer);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  function distToZ(d) {
    return Math.round(10 * Math.log2(600 / Math.max(1, d))) / 10;
  }
  function zToDist(z) {
    z = Number(z);
    if (!isFinite(z)) return 82;
    return Math.max(15, Math.min(200, 600 / Math.pow(2, z)));
  }

  // Shared optional distance overlay, independent of catalogue geometry.
  if(!window.rmDistanceGrid)window.rmDistanceGrid=(function(){
    function build(scene,step,max,unit,flat){
      var group=new THREE.Group(),lines=[],labels=[];
      for(var j=1;j<=max;j++){
        var r=j*step;
        for(var i=0;i<180;i++){var a=i*Math.PI/90,b=(i+1)*Math.PI/90;lines.push(r*Math.cos(a),0,r*Math.sin(a),r*Math.cos(b),0,r*Math.sin(b));}
        var canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;var ctx=canvas.getContext('2d');ctx.font='bold 34px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=5;ctx.strokeStyle='#000';ctx.strokeText(j*unit.value+' '+unit.suffix,128,32);ctx.fillStyle='#bad8e8';ctx.fillText(j*unit.value+' '+unit.suffix,128,32);
        var tex=new THREE.CanvasTexture(canvas);tex.minFilter=THREE.LinearFilter;tex.generateMipmaps=false;
        var label=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:flat}));label.position.set(r,0,0);label.renderOrder=11;group.add(label);labels.push(label);
      }
      var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
      var line=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x9ac4d9,transparent:true,opacity:.36,depthTest:false,depthWrite:false}));line.renderOrder=10;group.add(line);
      group.visible=!!scene._distanceGridEnabled;group.userData.labels=labels;scene._group.add(group);scene._distanceGrid=group;
    }
    function controls(scene,caption,flat){
      if(!document.getElementById('rm-distance-grid-style')){
        var st=document.createElement('style');st.id='rm-distance-grid-style';st.textContent='.rm-dg-tools{position:absolute;left:10px;bottom:112px;z-index:1001;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;font:12px Arial,sans-serif}.rm-dg-tools [hidden]{display:none!important}.rm-dg-row{display:flex;background:#f5f2e9;border:1px solid rgba(54,65,51,.34);border-radius:8px;padding:1px;box-shadow:0 2px 6px #0005;pointer-events:auto}.rm-dg-row button{display:flex;align-items:center;justify-content:center;width:26px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:#374139;cursor:pointer}.rm-dg-row svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.rm-dg-row button.is-active{background:#a8e69a;color:#17612a}.rm-dg-row button:hover:not(.is-active){background:#e8e5dc}.rm-dg-caption{color:#bad8e8;text-shadow:0 1px 3px #000;font-size:10px}body.rm-ui-right .rm-dg-tools{left:auto;right:10px;align-items:flex-end}body.rm-ui-hidden .rm-dg-tools,#map.rm-mobile-detail-sheet-open .rm-dg-tools{display:none!important}';document.head.appendChild(st);
      }
      var tools=document.createElement('div');tools.className='rm-dg-tools';tools.innerHTML='<div class="rm-dg-row"><button type="button" title="Distance grid" aria-label="Distance grid" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/></svg></button></div><div class="rm-dg-caption" hidden></div>';
      var b=tools.querySelector('button'),c=tools.querySelector('.rm-dg-caption');c.textContent=caption;var initial=!!scene._distanceGridEnabled;b.classList.toggle('is-active',initial);b.setAttribute('aria-pressed',String(initial));c.hidden=!initial;
      b.addEventListener('click',function(){var on=scene._distanceGridEnabled=!scene._distanceGridEnabled;window.RMRouteIdentity.writeLayer('53',on);scene._distanceGrid.visible=on;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));c.hidden=!on;if(flat)scene._dirty=true;else scene._distanceGridForceRender=true;});
      ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel','keydown'].forEach(function(type){tools.addEventListener(type,function(e){e.stopPropagation();});});
      scene._container.appendChild(tools);
    }
    function update(scene,flat){var group=scene._distanceGrid;if(!group||!group.visible)return;var h=Math.max(1,scene._container.clientHeight),size=flat?25/scene._ppu():25*2*Math.tan(scene._camera.fov*Math.PI/360)/h;group.userData.labels.forEach(function(s){s.scale.set(size*4,size,1);});}
    return {build:build,controls:controls,update:update};
  })();
  var Stars3D = RMCore.Layer.extend({
    onAdd: function (map) {
      this._map = map;
      this._container = RMCore.DomUtil.create("div", "rm-stars3d-layer");
      map.getContainer().appendChild(this._container);
      RMCore.DomEvent.disableClickPropagation(this._container);
      RMCore.DomEvent.disableScrollPropagation(this._container);
      this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this._renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5));
      this._renderer.setClearColor(0x01030a, 1);
      this._container.appendChild(this._renderer.domElement);
      this._markerLayer = RMCore.DomUtil.create("div", "rm-stars3d-markers", this._container);
      this._markers = [];
      this._ringLabels = [];
      this._popup = null;
      this._measurePts = [];
      this._measureLabels = [];
      this._measureLine = null;
      this._pointEl = null;
      this._coordsPopupEl = null;
      this._scene = new THREE.Scene();
      this._camera = new THREE.PerspectiveCamera(45, 1, 0.5, 900);
      this._group = new THREE.Group();
      this._scene.add(this._group);
      this._rotX = 0.45;
      this._rotY = 0;
      this._dist = 82;
      this._lastUrlSync = 0;
      this._distanceGridEnabled=window.RMRouteIdentity.activeLayer('53');
      this._distanceGridForceRender=false;
      this._buildScene();
      window.rmDistanceGrid.controls(this,"Distance grid · 10 ly / ring",false);
      this._readUrlState();
      this._drag = null;
      this._dragMoved = false;
      this._bindEvents();
      this.refreshMarkers();
      this._resize();
      map.on("resize", this._resize, this);
      this._animate();
      this._restorePopupSoon();
      this._restoreCoordsSoon();
    },
    _restorePopupSoon: function () {
      var self = this;
      setTimeout(function () {
        try {
          if (self._popup || !self._container) return;
          var parts = String(location.pathname || "/").split("/").filter(Boolean);
          if ("stars" !== parts[0] || !parts[1]) return;
          var slug = decodeURIComponent(String(parts[1]));
          var feats = self._features();
          for (var i = 0; i < feats.length; i++) {
            var pr = feats[i].properties || {};
            if ("function" == typeof rmSpaceFeatureSlug && rmSpaceFeatureSlug("stars", pr) === slug) {
              self._showFeaturePopup(feats[i], 0, 0);
              break;
            }
          }
        } catch (e) {}
      }, 120);
    },
    onRemove: function (map) {
      try {
        map.off("resize", this._resize, this);
      } catch (e) {}
      try {
        cancelAnimationFrame(this._raf);
      } catch (e) {}
      try {
        this._unbindEvents();
      } catch (e) {}
      try {
        this._closePopup();
      } catch (e) {}
      try {
        if (this._locateEl) {
          this.locateClear();
          window.lc && window.lc._cleanClasses && window.lc._cleanClasses();
        }
      } catch (e) {}
      try {
        this._container && this._container.parentNode && this._container.parentNode.removeChild(this._container);
      } catch (e) {}
      window.rmReleaseAstroScene?.(this);
      this._container = null;
    },
    _features: function () {
      try {
        if (typeof json_stars !== "undefined" && json_stars && json_stars.features) return json_stars.features;
      } catch (e) {}
      return [];
    },
    _buildScene: function () {
      var g = this._group;
      // backdrop starfield
      var pts = [];
      var rnd = (function () {
        var s = 42;
        return function () {
          s = (1103515245 * s + 12345) % 2147483648;
          return s / 2147483648;
        };
      })();
      for (var i = 0; i < 420; i++) {
        var u = 2 * rnd() - 1,
          ph = 2 * Math.PI * rnd(),
          rr = 380 + 80 * rnd(),
          sq = Math.sqrt(1 - u * u);
        pts.push(rr * sq * Math.cos(ph), rr * u, rr * sq * Math.sin(ph));
      }
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      g.add(
        new THREE.Points(
          bg,
          new THREE.PointsMaterial({
            color: 0x9aa6c0,
            size: 1.6,
            sizeAttenuation: false,
            transparent: true,
            opacity: 0.55,
            depthWrite: false,
          }),
        ),
      );
      window.rmDistanceGrid.build(this,10,3,{value:10,suffix:"ly"},false);
      // Catalog stars: genuine meshes with a separate soft optical halo.
      var stems = [];
      var starTex = makeGlowTexture("rgba(255,255,255,0.72)", "rgba(255,255,255,0.22)");
      var sphere = new THREE.SphereGeometry(1, 24, 16);
      var feats = this._features();
      this._starModels = [];
      var hasSun = false;
      function addStar(layer, p, x, y, z) {
        var profile = starProfile(p);
        var body = new THREE.Mesh(sphere, makeStarSurface(profile));
        body.position.set(x,y,z);
        body.scale.setScalar(profile.radius);
        g.add(body);
        var halo = new THREE.Sprite(new THREE.SpriteMaterial({
          map:starTex, color:new THREE.Color(profile.color), opacity:profile.glow,
          transparent:true, depthTest:true, depthWrite:false, blending:THREE.AdditiveBlending
        }));
        halo.position.copy(body.position);
        halo.scale.set(profile.radius*6,profile.radius*6,1);
        g.add(halo);
        layer._starModels.push({body:body,halo:halo,radius:profile.radius});
      }
      for (var k = 0; k < feats.length; k++) {
        var p = feats[k].properties || {};
        if (!p.p3) continue;
        var x = Number(p.p3[0]) || 0, y = Number(p.p3[2]) || 0, z = -(Number(p.p3[1]) || 0);
        var isSun = "sun" === String(p.name || "").trim().toLowerCase();
        if (isSun) hasSun = true;
        else stems.push(x,0,z,x,y,z);
        addStar(this,p,x,y,z);
      }
      if (!hasSun) addStar(this,{name:"Sun",type:"Yellow dwarf",size:1392700},0,0,0);
      var sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.Float32BufferAttribute(stems, 3));
      this._distanceGrid.add(
        new THREE.LineSegments(
          sg,
          new THREE.LineBasicMaterial({ color: 0x5a6a8c, transparent: true, opacity: 0.35 }),
        ),
      );
    },
    refreshMarkers: function () {
      try {
        if (!this._markerLayer) return;
        this._markerLayer.innerHTML = "";
        this._markers = [];
        this._ringLabels = [];
        function esc(s) {
          return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
        }
        var feats = this._features(),
          self = this;
        for (var i = 0; i < feats.length; i++) {
          var f = feats[i],
            p = f.properties || {};
          if (!p.p3) continue;
          var isSun = "sun" === String(p.name || "").trim().toLowerCase();
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker";
          b.innerHTML =
            '<span class="rm-stars3d-tip' + (isSun ? " rm-stars3d-tip-sun" : "") + '">' + esc(shortName(p.name)) + "</span>";
          b.setAttribute("aria-label", esc(p.name));
          b.__rmP3 = p.p3;
          b.__rmFeature = f;
          b.addEventListener("pointerdown", function (ev) {
            try {
              ev.stopPropagation();
            } catch (e) {}
          });
          b.addEventListener("click", function (ev) {
            try {
              ev.preventDefault();
              ev.stopPropagation();
            } catch (e) {}
            try {
              var fp = (this.__rmFeature && this.__rmFeature.properties) || {},
                q3 = fp.p3 || [0, 0, 0],
                vv = new THREE.Vector3(Number(q3[0]) || 0, Number(q3[2]) || 0, -(Number(q3[1]) || 0));
              if ("function" == typeof window.rmMeasureTopIsOn && window.rmMeasureTopIsOn())
                return void self._measureAdd(vv);
              if ("function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn())
                return void self._coordsShow(vv);
              self._showFeaturePopup(this.__rmFeature, this.offsetLeft || 0, this.offsetTop || 0);
            } catch (e) {}
          });
          this._markerLayer.appendChild(b);
          this._markers.push(b);
          var af=self._activeFeature,ap=af&&(af.feature?.properties||af.properties);var selected=!!af&&(af===f||(ap?.id!=null&&String(p.id)===String(ap.id)));b.classList.toggle('rm-space3d-selected',selected);syncSpaceActiveTip(b,selected);
        }
        this._projectMarkers();
      } catch (e) {}
    },
    _projectOne: function (el, w, hgt, fade) {
      var p = el.__rmP3;
      var v = this.__rmProjectScratch||(this.__rmProjectScratch=new THREE.Vector3());
      v.set(Number(p[0]) || 0, Number(p[2]) || 0, -(Number(p[1]) || 0));
      v.applyMatrix4(this._group.matrixWorld);
      var dCam = fade ? v.distanceTo(this._camera.position) : 0;
      v.project(this._camera);
      var cx = (0.5 * v.x + 0.5) * w,
        cy = (0.5 * -v.y + 0.5) * hgt;
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {if(el.style.display!=="none")el.style.display="none";}
      else {
        if(el.style.display!=="")el.style.display="";
        var transform="translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";if(el.style.transform!==transform)el.style.transform=transform;
        if (fade) {
          var t = (dCam - (this._dist - 30)) / 60,
            af = this._activeFeature,
            ef = el.__rmFeature,
            ap = af && af.properties ? af.properties : null,
            ep = ef && ef.properties ? ef.properties : null,
            selected = !!(af && ef && (af === ef || (ap && ep && ap.id != null && String(ap.id) === String(ep.id))));
          var opacity=selected ? "1" : String(Math.max(0.4, Math.min(1, 1.05 - 0.65 * Math.max(0, Math.min(1, t)))));if(el.style.opacity!==opacity)el.style.opacity=opacity;
        }
      }
    },
    _projectMarkers: function () {
      try {
        if (!this._camera || !this._group || !this._container) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        if(!this.__rmProjectedAfterRender){this._group.updateMatrixWorld(true);this._camera.updateMatrixWorld(true);}
        var i;
        for (i = 0; i < this._markers.length; i++) this._projectOne(this._markers[i], w, h, true);
        for (i = 0; i < this._ringLabels.length; i++) this._projectOne(this._ringLabels[i], w, h, false);
        if (this._measureLabels)
          for (i = 0; i < this._measureLabels.length; i++) this._projectOne(this._measureLabels[i], w, h, false);
        if (this._pointEl) this._projectOne(this._pointEl, w, h, false);
        if (this._locateEl) this._projectOne(this._locateEl, w, h, false);
      } catch (e) {}
    },
    _readUrlState: function () {
      try {
        var sp = new URLSearchParams(location.search || "");
        var useBoot3DView = !boot3DViewUsed && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2");
        function pick(k) {
          if (useBoot3DView && BOOT[k] != null && BOOT[k] !== "") return BOOT[k];
          if (sp.has(k)) return sp.get(k);
          return BOOT && BOOT[k] != null ? BOOT[k] : null;
        }
        var lat = Number(pick("lat")),
          lng = Number(pick("lng")),
          z = pick("z");
        pick("lng") != null && isFinite(lng) && (this._rotY = (-lng * Math.PI) / 180);
        pick("lat") != null &&
          isFinite(lat) &&
          (this._rotX = Math.max(-1.45, Math.min(1.45, (lat * Math.PI) / 180)));
        z != null && "" !== z && (this._dist = zToDist(z));
        if (useBoot3DView) boot3DViewUsed = true;
      } catch (e) {}
    },
    _syncUrl: function (force) {
      try {
        var now = Date.now();
        if (!force && now - this._lastUrlSync < 120) return;
        this._lastUrlSync = now;
        var sp = new URLSearchParams(location.search || ""),
          lng = (180 * -this._rotY) / Math.PI;
        while (lng > 180) lng -= 360;
        while (lng < -180) lng += 360;
        var lat = Math.max(-83, Math.min(83, (180 * this._rotX) / Math.PI));
        sp.set("lng", String(Math.round(1e5 * lng) / 1e5));
        sp.set("lat", String(Math.round(1e5 * lat) / 1e5));
        sp.set("z", String(distToZ(this._dist)));
        window.RMRouteIdentity.setLayer(sp,"2",true);
        var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    setViewLatLng: function (lat, lng, z, writeUrl) {
      try {
        lat = Number(lat); lng = Number(lng); z = Number(z);
        if (!isFinite(lat) || !isFinite(lng) || !isFinite(z)) return false;
        this._rotX = Math.max(-1.45, Math.min(1.45, lat * Math.PI / 180));
        this._rotY = -lng * Math.PI / 180;
        this._dist = zToDist(z);
        if (writeUrl !== false) this._syncUrl(true);
        return true;
      } catch (_setCameraError) { return false; }
    },
    _bindEvents: function () {
      var self = this;
      this._onDown = function (ev) {
        
        self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY };
        self._dragMoved = false;
        ev.preventDefault();
      };
      this._onMove = function (ev) {
        if (!self._drag) return;
        if (Math.abs(ev.clientX - self._drag.x) + Math.abs(ev.clientY - self._drag.y) > 4) self._dragMoved = true;
        self._rotY = self._drag.ry + 0.006 * (ev.clientX - self._drag.x);
        self._rotX = Math.max(-1.45, Math.min(1.45, self._drag.rx + 0.006 * (ev.clientY - self._drag.y)));
        self._syncUrl(false);
      };
      this._onUp = function (ev) {
        var startedHere = !!self._drag;
        if (self._drag) self._syncUrl(true);
        self._drag = null;
        try {
          if (!startedHere || self._dragMoved || !ev) return;
          var measureOn = "function" == typeof window.rmMeasureTopIsOn && window.rmMeasureTopIsOn(),
            coordsOn = "function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn();
          if (!measureOn && !coordsOn) {
            if (self._popup && self._container && self._container.contains(ev.target) && !(ev.target.closest && ev.target.closest(".rm-stars3d-marker,.rm-countries-globe-popup,.rm-stars3d-popup,button,a,input,select,.leaflet-control"))) self._closePopupToBase();
            return;
          }
          var p = self._pickPlane(ev);
          if (!p) return;
          if (measureOn) self._measureAdd(p);
          else self._coordsShow(p);
        } catch (e) {}
      };
      this._onWheel = function (ev) {
        self._dist = Math.max(15, Math.min(200, self._dist * (ev.deltaY > 0 ? 1.12 : 1 / 1.12)));
        self._syncUrl(false);
        ev.preventDefault();
      };
      this._container.addEventListener("pointerdown", this._onDown);
      window.addEventListener("pointermove", this._onMove);
      window.addEventListener("pointerup", this._onUp);
      this._container.addEventListener("wheel", this._onWheel, { passive: false });
    },
    _unbindEvents: function () {
      if (!this._container) return;
      this._container.removeEventListener("pointerdown", this._onDown);
      window.removeEventListener("pointermove", this._onMove);
      window.removeEventListener("pointerup", this._onUp);
      this._container.removeEventListener("wheel", this._onWheel);
    },
    _resize: function () {
      try {
        if (!this._container || !this._renderer || !this._camera) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        this._renderer.setSize(w, h);
        this._camera.aspect = w / h;
        this._camera.updateProjectionMatrix();
      } catch (e) {}
    },
    _animate: function () {
      if(!this._container)return;
      var self = this;
      this._raf = requestAnimationFrame(function () {
        self._animate();
      });
      if (!this._distanceGridForceRender && window.rmAstronomyNeedsRender && !window.rmAstronomyNeedsRender(this)) return;
      this._distanceGridForceRender=false;
      try {
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        this._camera.position.set(0, 0, this._dist);
        this._camera.lookAt(0, 0, 0);
        // Mild zoom compensation keeps tiny dwarfs legible without making
        // the stars constant-size sprites. Positions and distances are unchanged.
        var sc = Math.max(.8, Math.sqrt(this._dist / 82));
        if (this._starModels && (!window.rmAstroScaleChanged || window.rmAstroScaleChanged(this,'stars',this._starModels)))
          for (var i = 0; i < this._starModels.length; i++) {
            var model = this._starModels[i], radius = model.radius * sc;
            model.body.scale.setScalar(radius);
            model.halo.scale.set(radius*6,radius*6,1);
          }
        window.rmDistanceGrid.update(this,false);
        this._renderer.render(this._scene, this._camera);
        this.__rmProjectedAfterRender=true;try{this._projectMarkers();}finally{this.__rmProjectedAfterRender=false;}
      } catch (e) {}
    },
    _measureAdd: function (v) {
      try {
        this._measurePts.push(v.clone());
        var n = this._measurePts.length;
        if (n >= 2) {
          var a = this._measurePts[n - 2],
            mid = a.clone().add(v).multiplyScalar(0.5),
            lab = document.createElement("div");
          lab.className = "rm-stars3d-mlab";
          lab.textContent = a.distanceTo(v).toFixed(2) + " ly";
          lab.__rmP3 = [mid.x, -mid.z, mid.y];
          this._markerLayer.appendChild(lab);
          this._measureLabels.push(lab);
        }
        this._measureRedraw();
      } catch (e) {}
    },
    _measureRedraw: function () {
      try {
        if (this._measureLine) {
          this._group.remove(this._measureLine);
          window.rmDisposeAstroObject?.(this._measureLine);
          this._measureLine = null;
        }
        if (this._measurePts.length < 2) return;
        var flat = [];
        for (var i = 0; i < this._measurePts.length; i++)
          flat.push(this._measurePts[i].x, this._measurePts[i].y, this._measurePts[i].z);
        var g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.Float32BufferAttribute(flat, 3));
        this._measureLine = new THREE.Line(
          g,
          new THREE.LineBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.95 }),
        );
        this._group.add(this._measureLine);
      } catch (e) {}
    },
    _measureClear: function () {
      try {
        this._measurePts = [];
        if (this._measureLine) {
          this._group && this._group.remove(this._measureLine);
          window.rmDisposeAstroObject?.(this._measureLine);
          this._measureLine = null;
        }
        for (var i = 0; i < (this._measureLabels || []).length; i++)
          try {
            this._measureLabels[i].parentNode.removeChild(this._measureLabels[i]);
          } catch (e) {}
        this._measureLabels = [];
      } catch (e) {}
    },
    _coordsShow: function (v, note, skipUrl) {
      try {
        this._coordsClear(true);
        note = String(note == null ? "" : note).slice(0, 200);
        var dot = document.createElement("div");
        dot.className = "rm-stars3d-point";
        dot.innerHTML = '<span class="rm-stars3d-point-dot"></span>';
        dot.__rmP3 = [v.x, -v.z, v.y];
        this._markerLayer.appendChild(dot);
        this._pointEl = dot;
        // rotate the picked point to face the camera, like feature popups do
        var len = v.length();
        if (len > 0.001) {
          this._rotY = -Math.atan2(v.x, v.z);
          this._rotX = Math.max(-1.45, Math.min(1.45, Math.asin(v.y / len) - this._tiltFor(len)));
        }
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        this._group.updateMatrixWorld(true);
        this._camera.position.set(0, 0, this._dist);
        this._camera.lookAt(0, 0, 0);
        this._camera.updateMatrixWorld(true);
        var esc = function (s) {
          return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
        };
        var pop = RMCore.DomUtil.create(
            "div",
            "rm-countries-globe-popup rm-stars3d-popup rm-coords-popup rm-stars3d-coords",
            this._container,
          ),
          close = RMCore.DomUtil.create("button", "rm-countries-globe-popup-close", pop);
        close.type = "button";
        close.innerHTML = "&times;";
        RMCore.DomUtil.create("div", "", pop).innerHTML =
          '<div class="rm-coords-pop">' +
          '<div class="rm-coords-pop-textwrap"><textarea class="rm-coords-pop-text" maxlength="200" rows="3" placeholder="Type a note…">' +
          esc(note) +
          '</textarea><span class="rm-coords-pop-cursor">|</span></div><div class="rm-coords-pop-actions">' +
          '<button type="button" class="rm-coords-pop-btn rm-coords-pop-share" data-act="share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.27 3.27 0 0 0 0-1.39l7.02-4.11A2.99 2.99 0 1 0 14 5a3 3 0 0 0 .05.52L7.03 9.63a3 3 0 1 0 0 4.74l7.02 4.11c-.03.17-.05.34-.05.52a3 3 0 1 0 3-2.92z"/></svg><span>Share</span></button></div></div>';
        this._coordsPopupEl = pop;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1,
          vv = v.clone();
        vv.applyMatrix4(this._group.matrixWorld);
        vv.project(this._camera);
        this._positionPopup(pop, (0.5 * vv.x + 0.5) * w, (0.5 * -vv.y + 0.5) * h);
        var self = this;
        pop.addEventListener("pointerdown", function (ev) {
          try {
            ev.stopPropagation();
          } catch (e) {}
        });
        close.addEventListener("click", function (ev) {
          try {
            ev.preventDefault();
            ev.stopPropagation();
          } catch (e) {}
          self._coordsClear();
        });
        var ta = pop.querySelector(".rm-coords-pop-text");
        ta &&
          ta.addEventListener("input", function () {
            try {
              var s = String(ta.value || "").slice(0, 200);
              if (ta.value !== s) ta.value = s;
              self._coordsSyncUrl(v, s);
            } catch (e) {}
          });
        if (!skipUrl) this._coordsSyncUrl(v, note);
      } catch (e) {}
    },
    _coordsSyncUrl: function (v, note) {
      try {
        var ll = planeToLatLng(v),
          sp = new URLSearchParams(location.search || "");
        sp.set("p", "1");
        sp.set("plat", String(Number(ll.lat).toFixed(6)));
        sp.set("plng", String(Number(ll.lng).toFixed(6)));
        note ? sp.set("t", String(note).slice(0, 200)) : sp.delete("t");
        var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    _coordsClear: function (keepUrl) {
      try {
        this._pointEl && this._pointEl.parentNode && this._pointEl.parentNode.removeChild(this._pointEl);
      } catch (e) {}
      this._pointEl = null;
      try {
        this._coordsPopupEl &&
          this._coordsPopupEl.parentNode &&
          this._coordsPopupEl.parentNode.removeChild(this._coordsPopupEl);
      } catch (e) {}
      this._coordsPopupEl = null;
      if (!keepUrl)
        try {
          var sp = new URLSearchParams(location.search || "");
          sp.delete("p");
          sp.delete("plat");
          sp.delete("plng");
          sp.delete("t");
          var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
          history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
        } catch (e) {}
    },
    _restoreCoordsSoon: function () {
      var self = this;
      setTimeout(function () {
        try {
          if (self._coordsPopupEl || !self._container) return;
          var sp = new URLSearchParams(location.search || "");
          var p = sp.get("p") || (BOOT && BOOT.p),
            plat = sp.has("plat") ? sp.get("plat") : BOOT && BOOT.plat,
            plng = sp.has("plng") ? sp.get("plng") : BOOT && BOOT.plng,
            note = sp.has("t") ? sp.get("t") : (BOOT && BOOT.t) || "";
          if ("1" !== String(p || "") || plat == null || plng == null) return;
          var v = latLngToPlane(Number(plat), Number(plng));
          if (!isFinite(v.x) || !isFinite(v.z) || v.length() > 33) return;
          self._coordsShow(v, note || "");
        } catch (e) {}
      }, 160);
    },
    _pickPlane: function (ev) {
      try {
        var rect = this._container.getBoundingClientRect(),
          nx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          ny = -(((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
          rc = new THREE.Raycaster();
        rc.setFromCamera(new THREE.Vector2(nx, ny), this._camera);
        var inv = new THREE.Matrix4();
        this._group.updateMatrixWorld(true);
        inv.copy(this._group.matrixWorld).invert();
        var o = rc.ray.origin.clone().applyMatrix4(inv),
          d = rc.ray.direction.clone().transformDirection(inv);
        var p = null;
        if (Math.abs(d.y) > 1e-6) {
          var t = -o.y / d.y;
          if (isFinite(t) && t > 0) {
            p = o.clone().add(d.clone().multiplyScalar(t));
            p.y = 0;
            if (p.length() > 30.5) p = null;
          }
        }
        if (!p) {
          // ray misses the disk — take the ray's closest point to the Sun
          var t2 = Math.max(0, -o.dot(d));
          p = o.clone().add(d.clone().multiplyScalar(t2));
          var len2 = p.length();
          if (len2 > 30.5) p.multiplyScalar(30.5 / Math.max(1e-6, len2));
        }
        return p;
      } catch (e) {}
      return null;
    },
    navFrom: function (id, dir) {
      try {
        id = String(id == null ? "" : id).trim();
        var feats = this._features();
        if (!feats.length) return;
        var idx = -1;
        for (var i = 0; i < feats.length; i++) {
          var p = feats[i].properties || {};
          var fid = String(p.id != null ? p.id : p.seq != null ? p.seq : "").trim();
          if (fid && fid === id) {
            idx = i;
            break;
          }
        }
        if (idx < 0) return;
        var n = (idx + (dir < 0 ? -1 : 1) + feats.length) % feats.length;
        if(window.rmCenterSpaceArrow)window.rmCenterSpaceArrow(this,feats[n],"stars");
        this._showFeaturePopup(feats[n], 0, 0);
        if(this._syncUrl)this._syncUrl(true);
      } catch (e) {}
    },
    _tiltFor: function (len) {
      // tilt needed so the centred target lands ~50 px above the Sun on screen
      try {
        var h = (this._container && this._container.clientHeight) || 800,
          tanAng = (100 / h) * Math.tan((this._camera.fov * Math.PI) / 360),
          d = Math.atan((tanAng * Math.max(1, this._dist - len)) / Math.max(0.5, len));
        return Math.max(0, Math.min(1.1, d));
      } catch (e) {
        return 0.05;
      }
    },
    _setActiveFeature: function (f) {
      try {
        this._activeFeature = f || null;
        var activeProps = f && f.properties ? f.properties : null;
        for (var i = 0; i < (this._markers || []).length; i++) {
          var marker = this._markers[i],
            markerProps = marker.__rmFeature && marker.__rmFeature.properties ? marker.__rmFeature.properties : null,
            active = !!(activeProps && markerProps && (
              marker.__rmFeature === f ||
              (activeProps.id != null && String(markerProps.id) === String(activeProps.id))
            )),
            tip = marker.querySelector ? marker.querySelector(".rm-stars3d-tip") : null;
          marker.classList && marker.classList.toggle("rm-space3d-selected", active);
          syncSpaceActiveTip(marker,active);
          marker.style.zIndex = active ? "3000" : "";

        }
      } catch (e) {}
    },
    _closePopup: function () {
      try {
        this._popup && this._popup.parentNode && this._popup.parentNode.removeChild(this._popup);
      } catch (e) {}
      this._popup = null;
      this._setActiveFeature(null);
    },
    /* Home button: restore the default rotation/zoom of the sphere (parity with
       the 2D map's default view) and drop any open star popup. */
    resetHome: function () {
      this._closePopupToBase();
      this._rotX = 0.45;
      this._rotY = 0;
      this._dist = 82;
      this._syncUrl(true);
    },
    /* My location: the Sun is our place in this map, so the locate button drops
       the same blue dot the 2D maps use, projected on the scene origin. */
    locateIsOn: function () {
      return !!this._locateEl;
    },
    locateClear: function () {
      try {
        this._locateEl && this._locateEl.parentNode && this._locateEl.parentNode.removeChild(this._locateEl);
      } catch (e) {}
      this._locateEl = null;
    },
    locateToggle: function () {
      if (this._locateEl) {
        this.locateClear();
        return false;
      }
      try {
        if (!this._markerLayer) return false;
        var el = RMCore.DomUtil.create("div", "rm-stars3d-locate", this._markerLayer);
        el.__rmP3 = [0, 0, 0];
        this._locateEl = el;
        this._projectMarkers();
        return true;
      } catch (e) {
        return false;
      }
    },
    /* Close the feature popup and drop the star slug from the URL — used by the
       close button and by any click/drag on the map itself (parity with 2D maps). */
    _closePopupToBase: function () {
      if (!this._popup) return;
      this._closePopup();
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("stars");
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/stars")
          history.pushState(null, "", "/stars" + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    _positionPopup: function (el, x, y) {
      try {
        if (!el || !this._container) return;
        if (window.rmUniversePopupLayout && window.rmUniversePopupLayout(this, el)) return;
        var rect = this._container.getBoundingClientRect(),
          w = Math.min(640, Math.max(260, rect.width - 28));
        rect.width <= 700 && (w = Math.max(260, rect.width - 24));
        el.offsetWidth && (w = el.offsetWidth);
        var minY = 12 + el.offsetHeight + 18;
        y < minY && (y = minY);
        var left = Math.max(12, Math.min(rect.width - w - 12, x - w / 2)),
          cx = left + w / 2,
          tip = Math.max(18, Math.min(w - 18, x - left));
        el.style.left = Math.round(cx) + "px";
        el.style.top = Math.round(y) + "px";
        el.style.setProperty("--rm-pop-tip-x", Math.round(tip) + "px");
      } catch (e) {}
    },
    _showFeaturePopup: function (f, x, y) {
      try {
        if (!f) return;
        this._closePopup();
        var props = (f && f.properties) || {},
          schema = props;
        this._setActiveFeature(f);
        try {
          "function" == typeof rmSpacePopupSchema && (schema = rmSpacePopupSchema(props, "stars"));
        } catch (e) {
          schema = props;
        }
        var html = "";
        try {
          html = window.rmUniversalPopupHtml
            ? window.rmUniversalPopupHtml(schema)
            : "<b>" + String(props.name || "") + "</b>";
        } catch (e) {
          html = "<b>" + String(props.name || "") + "</b>";
        }
        var pop = RMCore.DomUtil.create("div", "rm-countries-globe-popup rm-stars3d-popup rm-no-click-ring", this._container),
          close = RMCore.DomUtil.create("button", "rm-countries-globe-popup-close", pop);
        close.type = "button";
        close.innerHTML = "&times;";
        RMCore.DomUtil.create("div", "", pop).innerHTML = html;
        this._popup = pop;
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("stars", props.name || props.title || props.ms_name || "");
        try {
          var p3 = props.p3 || [0, 0, 0],
            vx = Number(p3[0]) || 0,
            vy = Number(p3[2]) || 0,
            vz = -(Number(p3[1]) || 0),
            len = Math.sqrt(vx * vx + vy * vy + vz * vz);
          this._group.rotation.x = this._rotX;
          this._group.rotation.y = this._rotY;
          this._group.updateMatrixWorld(true);
          this._camera.position.set(0, 0, this._dist);
          this._camera.lookAt(0, 0, 0);
          this._camera.updateMatrixWorld(true);
          var w = this._container.clientWidth || 1,
            h = this._container.clientHeight || 1,
            vv = new THREE.Vector3(Number(p3[0]) || 0, Number(p3[2]) || 0, -(Number(p3[1]) || 0));
          vv.applyMatrix4(this._group.matrixWorld);
          vv.project(this._camera);
          x = (0.5 * vv.x + 0.5) * w;
          y = (0.5 * -vv.y + 0.5) * h;
          this._syncUrl(true);
        } catch (e) {}
        this._positionPopup(pop, Number(x) || 0, Number(y) || 0);
        try {
          window.rmUiOnPopupOpen && window.rmUiOnPopupOpen(pop);
        } catch (e) {}
        try {
          window.rmUniversePopupLayout && window.rmUniversePopupLayout(this, pop);
        } catch (e) {}
        try { window.rmSpace3dAddZoom && window.rmSpace3dAddZoom(this, pop, f); } catch (e) {}
        var self = this;
        close.addEventListener("click", function (ev) {
          try {
            ev.preventDefault();
            ev.stopPropagation();
          } catch (e) {}
          self._closePopupToBase();
        });
        pop.addEventListener("pointerdown", function (ev) {
          try {
            ev.stopPropagation();
          } catch (e) {}
        });
        try {
          var slug = "function" == typeof rmSpaceFeatureSlug ? rmSpaceFeatureSlug("stars", props) : "";
          if (slug) {
            var path2 = "/stars/" + encodeURIComponent(slug);
            var sp2 = new URLSearchParams(location.search || "");
            window.RMRouteIdentity.setLayer(sp2,"2",true);
            var qs2 = "function" == typeof rmQsWithLb ? rmQsWithLb(sp2) : sp2.toString();
            var url2 = path2 + (qs2 ? "?" + qs2 : "") + (location.hash || "");
            if (location.pathname === path2) history.replaceState(null, "", url2);
            else history.pushState(null, "", url2);
          }
        } catch (e) {}
      } catch (e) {}
    },
  });

  function starsGroupOnMap() {
    try {
      return !!(
        window.map &&
        window.__rmGroups &&
        window.__rmGroups.stars &&
        window.map.hasLayer(window.__rmGroups.stars)
      );
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_stars_3d && window.map && window.map.hasLayer(window.layer_stars_3d));
    } catch (e) {
      return false;
    }
  }
  function setBtns() {
    try {
      if (!pillEl) return;
      var on = is3DActive();
      var bm = pillEl.querySelector('[data-view="map"]'),
        bs = pillEl.querySelector('[data-view="sphere"]');
      bm && bm.classList.toggle("is-active", !on);
      bs && bs.classList.toggle("is-active", on);
    } catch (e) {}
  }
  // Only the current projection request may attach a scene after async loading.
  var rmEnterEpoch = 0, rmEnterUntil = 0;
  function rmCancel3DEnter() {
    rmEnterEpoch++;
    rmEnterUntil = 0;
    clearTimeout(window.__rmStars3DDataWait);
    window.__rmStars3DDataWait = null;
  }
  function enter3D() {
    try {
      if (is3DActive() || rmEnterUntil > Date.now()) return;
      var epoch = ++rmEnterEpoch;
      rmEnterUntil = Date.now() + 20000;
      var boot = function () {
        try {
          if (epoch !== rmEnterEpoch) return;
          if (is3DActive() || !starsGroupOnMap() || Date.now() >= rmEnterUntil) { rmCancel3DEnter(); return; }
          if ("undefined" == typeof THREE) return;
          var starFeatures = [];
          try {
            starFeatures = typeof json_stars !== "undefined" && json_stars && json_stars.features ? json_stars.features : [];
          } catch (e) {}
          if (!starsGroupOnMap()) {
            clearTimeout(window.__rmStars3DDataWait);
            window.__rmStars3DDataWait = null;
            return;
          }
          if (!starFeatures.length) {
            clearTimeout(window.__rmStars3DDataWait);
            window.__rmStars3DDataWait = setTimeout(boot, 100);
            return;
          }
          clearTimeout(window.__rmStars3DDataWait);
          window.__rmStars3DDataWait = null;
          rmEnterUntil = 0;
          if (!window.layer_stars_3d) window.layer_stars_3d = new Stars3D();
          if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.enter('stars',BOOT);
          window.map.addLayer(window.layer_stars_3d);
          try {
            window.layer_stars_3d._syncUrl(true);
          } catch (e) {}
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if ("undefined" != typeof THREE) return boot();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(THREE_URL, boot);
      };
      if ("function" == typeof window.rmEnsureBasemapData) window.rmEnsureBasemapData("Nearest Stars", withThree);
      else withThree();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      if (window.layer_stars_3d && window.map && window.map.hasLayer(window.layer_stars_3d))
        window.map.removeLayer(window.layer_stars_3d);
      if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.leave('stars',skipUrl);
      if (!skipUrl) {
        var sp = new URLSearchParams(location.search || "");
        window.RMRouteIdentity.setLayer(sp,"2",false);
        var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      }
      setBtns();
    } catch (e) {}
  }
  try {
    window.rmStars3DEnter = enter3D;
    window.rmStars3DExit = exit3D;
  } catch (e) {}

  var pillEl = null;
  function installControl() {
    try {
      if (pillEl || !window.map || !window.RMCore) return;
      var holder = document.createElement("div");
      holder.className = "rm-stars3d-pill-home";
      holder.style.display = "none";
      document.body.appendChild(holder);
      pillEl = document.createElement("div");
      pillEl.className = "rm-moon-mode rm-moon-projection-mode";
      pillEl.setAttribute("role", "tablist");
      pillEl.setAttribute("aria-label", "Nearest Stars view");
      pillEl.innerHTML =
        '<button type="button" class="rm-moon-mode-btn is-active" data-view="map" title="Map View" aria-label="Map View">' +
        '<span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button>' +
        '<button type="button" class="rm-moon-mode-btn" data-view="sphere" title="Sphere View" aria-label="Sphere View">' +
        '<span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button>';
      pillEl.addEventListener("click", function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest("button[data-view]") : null;
        if (!b) return;
        try {
          ev.preventDefault();
          ev.stopPropagation();
        } catch (e) {}
        "sphere" === b.getAttribute("data-view") ? enter3D() : exit3D();
      });
      holder.appendChild(pillEl);
    } catch (e) {}
  }
  function dockPill() {
    try {
      if (!pillEl || !starsGroupOnMap()) return;
      var top = document.querySelector(".mm-top.mm-left");
      if (!top) return;
      var dock = top.querySelector(".rm-projection-docked");
      if (!dock) {
        dock = document.createElement("div");
        dock.className = "mm-control rm-projection-docked";
        dock.setAttribute("aria-label", "Projection view");
        var share = top.querySelector(".rm-share-control");
        if (share && share.parentNode === top) top.insertBefore(dock, share.nextSibling);
        else top.appendChild(dock);
      }
      if (pillEl.parentNode !== dock) {
        pillEl.__rmProjectionHome = { parent: pillEl.parentNode, next: pillEl.nextSibling };
        dock.appendChild(pillEl);
      }
      dock.style.display = "";
    } catch (e) {}
  }
  function syncControl() {
    try {
      if (!starsGroupOnMap()) {
        rmCancel3DEnter();
        // Leaving this map must not rewrite the next map's projection URL.
        if (is3DActive()) exit3D(true);
      }
      dockPill();
      setBtns();
    } catch (e) {}
  }
  function autoEnterFromUrl() {
    try {
      if (!starsGroupOnMap()) return;
      var v = String(new URLSearchParams(location.search || "").get("v") || "");
      if (!v && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2")) v = "2";
      if (window.RMRouteIdentity.hasLayer(v,"2") && !is3DActive()) enter3D();
    } catch (e) {}
  }
  function patchPopupNav() {
    try {
      if (window.__rmStars3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if ("function" != typeof orig) { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmStars3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if ("stars" === String(space || "").trim().toLowerCase() && is3DActive() && window.layer_stars_3d)
            return void window.layer_stars_3d.navFrom(id, dir);
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  /* Home button resets the sphere itself while the 3D view is up — the stock
     handler would only setView the invisible 2D map underneath. */
  function patchZoomHome() {
    try {
      if (window.__rmStars3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if ("function" != typeof orig) { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmStars3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_stars_3d.resetHome();
            return true;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  /* My location button toggles the Sun dot in the 3D scene instead of dropping
     the 2D marker on the hidden Mercator map. */
  function patchLocate() {
    try {
      if (window.__rmStars3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || "function" != typeof lc._onClick) { retryBounded(patchLocate, 400, 60); return; }
      window.__rmStars3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_stars_3d.locateToggle();
            try {
              on ? lc._setClasses && lc._setClasses("active") : lc._cleanClasses && lc._cleanClasses();
            } catch (e) {}
            return;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchTools() {
    try {
      if (window.__rmStars3DToolsPatched) return;
      var m = window.rmMeasureTopEnable,
        c = window.rmMeasureClearAll,
        k = window.rmCoordsTopEnable;
      if ("function" != typeof m || "function" != typeof k) { retryBounded(patchTools, 400, 60); return; }
      window.__rmStars3DToolsPatched = true;
      window.rmMeasureTopEnable = function (t) {
        try {
          !t && window.layer_stars_3d && window.layer_stars_3d._measureClear();
        } catch (e) {}
        return m.apply(this, arguments);
      };
      if ("function" == typeof c)
        window.rmMeasureClearAll = function () {
          try {
            window.layer_stars_3d && window.layer_stars_3d._measureClear();
          } catch (e) {}
          return c.apply(this, arguments);
        };
      window.rmCoordsTopEnable = function (t) {
        try {
          !t && window.layer_stars_3d && window.layer_stars_3d._coordsClear();
        } catch (e) {}
        return k.apply(this, arguments);
      };
    } catch (e) {}
  }
  function init() {
    try {
      if (!window.map || !window.RMCore) { retryBounded(init, 250, 80); return; }
      installControl();
      patchPopupNav();
      patchTools();
      patchZoomHome();
      patchLocate();
      window.map.on("layeradd layerremove", function () {
        setTimeout(function () {
          syncControl();
          autoEnterFromUrl();
        }, 0);
      });
      syncControl();
      autoEnterFromUrl();
    } catch (e) {}
  }
  if ("loading" === document.readyState) document.addEventListener("DOMContentLoaded", init);
  else init();
})();
