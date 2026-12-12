/* Local Galaxies — Sphere View (3D). Milky Way at origin, 5 Mly radius.
   Same pattern as stars3d.js (THREE from CDN, DOM markers projected to
   screen, ?v=2 selects the 3D view on /local-group). Positions are true
   galactic-frame 3D from ra/dec/distance; the whole frame is rotated so
   Andromeda keeps the same bearing as on the 2D map. Galaxies render as
   batched point sprites sized from diameter_ly_est (sqrt-compressed + floor). */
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
  if (window.__rmLocalGroup3DInstalled) return;
  window.__rmLocalGroup3DInstalled = true;

  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

  // Skip idle redraws in this mostly static 3D scene.
  if (!window.__rm3dRenderGateInstalled) {
    window.__rm3dRenderGateInstalled = true;
    window.__rm3dUiRevision = 0;
    ["change", "input", "click", "wheel", "keydown"].forEach(function (type) {
      document.addEventListener(type, function () { window.__rm3dUiRevision++; }, true);
    });
  }
  window.rm3dNeedsRender = window.rm3dNeedsRender || function (layer) {
    try {
      if (!layer || !layer._renderer || !layer._container) return true;
      var group = layer._group, markers = layer._markers, labels = layer._ringLabels;
      var memory = layer._renderer.info && layer._renderer.info.memory;
      var state = [window.__rm3dUiRevision || 0, layer._rotX, layer._rotY, layer._dist,
        group && group.children ? group.children.length : 0, markers || null, markers && markers.length || 0,
        labels && labels.length || 0, layer._measureLabels && layer._measureLabels.length || 0,
        layer._measurePts && layer._measurePts.length || 0, layer._pointEl || null,
        layer._container.clientWidth || 0, layer._container.clientHeight || 0, memory && memory.textures || 0];
      var previous = layer.__rm3dRenderState, changed = !previous || previous.length !== state.length;
      if (!changed) for (var i = 0; i < state.length; i++) if (state[i] !== previous[i]) { changed = true; break; }
      var now = Date.now();
      if (!changed && now - (layer.__rm3dLastRenderAt || 0) < 1000) return false;
      layer.__rm3dRenderState = state;
      layer.__rm3dLastRenderAt = now;
      return true;
    } catch (e) { return true; }
  };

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

  var D2R = Math.PI / 180;
  var SCALE = 6; // scene units per Mly (rings 1..5 Mly -> radius 6..30)
  var HOME_LAT = -45.60744;
  var HOME_LNG = -130.20049;
  var HOME_Z = 4;
  var PHI0 = 193.826; // bearing = galactic l + PHI0, matches Andromeda's 2D map bearing
  // 2D map calibration for the make-point URL round trip (median fit of the
  // curated layout: Milky Way centre + ~26.128 map degrees per Mly)
  var CENTER_LNG = 34.26930294;
  var CENTER_MERC = 8.449261;
  var UNIT_DEG = 26.128 / SCALE;

  function planeToLatLng(v) {
    var lng = Math.max(-179.9, Math.min(179.9, CENTER_LNG + v.x * UNIT_DEG)),
      merc = Math.max(-179.9, Math.min(179.9, CENTER_MERC - v.z * UNIT_DEG)),
      lat = (Math.atan(Math.sinh(merc * D2R)) * 180) / Math.PI;
    return { lat: lat, lng: lng };
  }
  function latLngToPlane(lat, lng) {
    var merc = Math.log(Math.tan(Math.PI / 4 + ((Number(lat) || 0) * D2R) / 2)) / D2R;
    return new THREE.Vector3(((Number(lng) || 0) - CENTER_LNG) / UNIT_DEG, 0, -(merc - CENTER_MERC) / UNIT_DEG);
  }

  // equatorial J2000 -> galactic
  function galacticLB(ra, dec) {
    var raN = 192.859508 * D2R,
      dN = 27.128336 * D2R,
      lN = 122.932 * D2R;
    ra *= D2R;
    dec *= D2R;
    var sb = Math.sin(dec) * Math.sin(dN) + Math.cos(dec) * Math.cos(dN) * Math.cos(ra - raN);
    var y = Math.cos(dec) * Math.sin(ra - raN);
    var x = Math.sin(dec) * Math.cos(dN) - Math.cos(dec) * Math.sin(dN) * Math.cos(ra - raN);
    return { l: (lN - Math.atan2(y, x)) / D2R, b: Math.asin(Math.max(-1, Math.min(1, sb))) / D2R };
  }
  // scene position [east, north, height] in units from feature properties
  function featureP3(p) {
    var d = Number(p.distance_mly);
    if (!isFinite(d)) return null;
    if (d <= 0) return [0, 0, 0];
    var g = galacticLB(Number(p.ra_deg) || 0, Number(p.dec_deg) || 0),
      th = (g.l + PHI0) * D2R,
      inpl = d * Math.cos(g.b * D2R);
    return [SCALE * inpl * Math.sin(th), SCALE * inpl * Math.cos(th), SCALE * d * Math.sin(g.b * D2R)];
  }

  var SHORT_NAMES = {
    "Milky Way": "Milky Way",
    "Andromeda Galaxy": "Andromeda",
    "Triangulum Galaxy": "Triangulum",
    "Large Magellanic Cloud": "LMC",
    "Small Magellanic Cloud": "SMC",
    "Wolf-Lundmark-Melotte": "WLM",
    "Canis Major Overdensity": "Canis Major",
    "Sagittarius Dwarf Spheroidal": "Sagittarius dSph",
  };
  function shortName(name) {
    name = String(name || "");
    if (SHORT_NAMES[name]) return SHORT_NAMES[name];
    return name
      .replace(/\s*\([^)]*\)/g, "")
      .trim();
  }
  function isCenter(p) {
    return 0 === Number(p && p.distance_mly);
  }

  // gradient tints: the five grands get their own hue, dwarfs tint by host
  function galaxyTint(p) {
    var name = String(p.name || "");
    if (isCenter(p)) return "#add8ff";
    if ("Andromeda Galaxy" === name) return "#9db8ff";
    if ("Triangulum Galaxy" === name) return "#a9ccff";
    if ("NGC 3109" === name) return "#a8d8e8";
    if (/Magellanic/.test(name)) return "#c4d8ff";
    var src = String(p.source || "");
    if (src.indexOf("dwarf_m31") === 0) return "#a4bef0";
    if (src.indexOf("dwarf_mw") === 0) return "#f0c8a0";
    if (src.indexOf("dwarf_local_field") === 0) return "#bcd8cc";
    return "#d4d4e4";
  }
  // real inclinations for the grands, seeded ellipticity for the rest
  function galaxyFlatten(p, seed) {
    var name = String(p.name || "");
    if (isCenter(p)) return 0.52;
    if ("Andromeda Galaxy" === name) return 0.42;
    if ("Triangulum Galaxy" === name) return 0.82;
    if ("NGC 3109" === name) return 0.3;
    if ("Large Magellanic Cloud" === name) return 0.75;
    if ("Small Magellanic Cloud" === name) return 0.62;
    return 0.55 + 0.35 * seed;
  }
  function galaxySizeUnits(p) {
    var dMly = (Number(p.diameter_ly_est) || 0) / 1e6;
    return Math.max(0.34, 7 * Math.sqrt(Math.max(0, dMly)));
  }

  function distToZ(d) {
    return Math.round(10 * Math.log2(600 / Math.max(1, d))) / 10;
  }
  function zToDist(z) {
    z = Number(z);
    if (!isFinite(z)) return 82;
    return Math.max(15, Math.min(200, 600 / Math.pow(2, z)));
  }

  function lgControls(scene,flat){
    var tools=document.createElement('div');tools.className='rm-lg-tools';
    tools.innerHTML='<div class="rm-lg-row"><button type="button" title="Distance grid" aria-label="Distance grid" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/></svg></button></div><div class="rm-lg-caption" hidden>Distance grid · 1 million ly / ring</div>';
    var b=tools.querySelector('button'),caption=tools.querySelector('.rm-lg-caption');
    b.classList.toggle('is-active',!!scene._lgGridEnabled);b.setAttribute('aria-pressed',String(!!scene._lgGridEnabled));caption.hidden=!scene._lgGridEnabled;b.addEventListener('click',function(){var on=scene._lgGridEnabled=!scene._lgGridEnabled;window.RMRouteIdentity.writeLayer('53',on);scene._lgGrid.visible=on;b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));caption.hidden=!on;if(flat)scene._dirty=true;else{window.__rm3dUiRevision=(window.__rm3dUiRevision||0)+1;scene.__rm3dRenderState=null;scene._lgForceRender=true;}});
    ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick','wheel','keydown'].forEach(function(type){tools.addEventListener(type,function(e){e.stopPropagation();});});
    scene._container.appendChild(tools);scene._lgTools=tools;
  }
  function lgGrid(step,enabled){
    var group=new THREE.Group(),rings=[];
    for(var j=1;j<=5;j++){var r=step*j;for(var i=0;i<180;i++){var a=i*Math.PI/90,b=(i+1)*Math.PI/90;rings.push(r*Math.cos(a),0,r*Math.sin(a),r*Math.cos(b),0,r*Math.sin(b));}}
    var geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(rings,3));
    var line=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x9ac4d9,transparent:true,opacity:.36,depthTest:false,depthWrite:false}));line.renderOrder=10;group.add(line);group.visible=!!enabled;return group;
  }
  if(!document.getElementById('rm-lg-tools-style')){
    var st=document.createElement('style');st.id='rm-lg-tools-style';st.textContent='.rm-lg-tools{position:absolute;left:10px;bottom:112px;z-index:1001;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;font:12px Arial,sans-serif}.rm-lg-tools [hidden]{display:none!important}.rm-lg-row{display:flex;background:#f5f2e9;border:1px solid rgba(54,65,51,.34);border-radius:8px;padding:1px;box-shadow:0 2px 6px #0005;pointer-events:auto}.rm-lg-row button{display:flex;align-items:center;justify-content:center;width:26px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:#374139;cursor:pointer}.rm-lg-row svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.rm-lg-row button.is-active{background:#a8e69a;color:#17612a}.rm-lg-row button:hover:not(.is-active){background:#e8e5dc}.rm-lg-caption{color:#bad8e8;text-shadow:0 1px 3px #000;font-size:10px}.rm-lg-ring-label{position:absolute;left:0;top:0;color:#bad8e8!important;opacity:1!important;font:11px Arial,sans-serif!important;text-shadow:0 1px 3px #000;white-space:nowrap;pointer-events:none}body.rm-ui-right .rm-lg-tools{left:auto;right:10px;align-items:flex-end}body.rm-ui-hidden .rm-lg-tools,#map.rm-mobile-detail-sheet-open .rm-lg-tools{display:none!important}';document.head.appendChild(st);
  }
  function localFrameChanged(layer){
    var next=[layer._rotX,layer._rotY,layer._dist,layer._group,layer._galaxyPoints,layer._markers,layer._activeFeature,layer._lgGridEnabled,layer._ringLabels,layer._measureLine,layer._measureLabels,layer._pointEl,layer._locateEl,layer._lgWidth,layer._lgHeight];
    var prev=layer._lgFrameState;
    if(!layer._lgForceRender&&prev&&next.every(function(v,i){return v===prev[i];}))return false;
    layer._lgFrameState=next;layer._lgForceRender=false;return true;
  }
  var LocalGroup3D = RMCore.Layer.extend({
    onAdd: function (map) {
      this._map = map;
      this._container = RMCore.DomUtil.create("div", "rm-stars3d-layer");
      map.getContainer().appendChild(this._container);
      RMCore.DomEvent.disableClickPropagation(this._container);
      RMCore.DomEvent.disableScrollPropagation(this._container);
      this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this._lgWidth=this._lgHeight=0;this._lgFrameState=null;this._lgForceRender=true;
      this._lgContextRestored=()=>{this._lgForceRender=true;};
      this._renderer.domElement.addEventListener("webglcontextrestored",this._lgContextRestored);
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
      this._rotX = Math.max(-1.45, Math.min(1.45, (HOME_LAT * Math.PI) / 180));
      this._rotY = (-HOME_LNG * Math.PI) / 180;
      this._dist = zToDist(HOME_Z);
      this._lastUrlSync = 0;
      this._lgGridEnabled=window.RMRouteIdentity.activeLayer('53');
      this._buildScene();
      lgControls(this,false);
      this._readUrlState();
      this._drag = null;
      this._dragMoved = false;
      this._bindEvents();
      this.refreshMarkers();
      this._rebuildWhenFeaturesReady();
      this._resize();
      map.on("resize", this._resize, this);
      if(window.ResizeObserver){this._lgResizeObserver=new ResizeObserver(()=>this._resize());this._lgResizeObserver.observe(this._container);}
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
          if ("local-group" !== parts[0] || !parts[1]) return;
          var slug = decodeURIComponent(String(parts[1]));
          var feats = self._features();
          for (var i = 0; i < feats.length; i++) {
            var pr = feats[i].properties || {};
            if ("function" == typeof rmSpaceFeatureSlug && rmSpaceFeatureSlug("local-group", pr) === slug) {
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
        if(this._lgResizeObserver)this._lgResizeObserver.disconnect();this._lgResizeObserver=null;
        if(this._renderer&&this._lgContextRestored)this._renderer.domElement.removeEventListener("webglcontextrestored",this._lgContextRestored);
        this._lgFrameState=null;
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
      this._lgTools=null;this._lgGrid=null;this._lgLabelMesh=null;this._lgLabelCache=null;this._lgHits=[];this._lgFocusedMarker=null;
      this._container = null;
    },
    _rebuildWhenFeaturesReady: function () {
      try {
        if (this._features().length) return;
        var self = this,owner=this._container,
          tries = 0;
        var tick = function () {
          try {
            if (self._container!==owner || !self._group) return;
            if (self._features().length) {
              window.rmDisposeAstroObject?.(self._group);
              while (self._group.children && self._group.children.length) self._group.remove(self._group.children[0]);
              self._buildScene();
              self.refreshMarkers();
              self._projectMarkers();
              return;
            }
            if (++tries < 30) setTimeout(tick, 150);
          } catch (e) {}
        };
        setTimeout(tick, 150);
      } catch (e) {}
    },    _features: function () {
      try {
        if (typeof json_localgroup !== "undefined" && json_localgroup && json_localgroup.features)
          return json_localgroup.features;
      } catch (e) {}
      return [];
    },
    _p3: function (p) {
      if (!p) return null;
      if (!p.__rmLg3dP3) p.__rmLg3dP3 = featureP3(p);
      return p.__rmLg3dP3;
    },
    _buildScene: function () {
      var g = this._group;
      // backdrop of faraway galaxies
      var pts = [];
      var rnd = (function () {
        var s = 77;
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
            opacity: 0.45,
            depthWrite: false,
          }),
        ),
      );
      this._lgGrid=lgGrid(SCALE,this._lgGridEnabled);g.add(this._lgGrid);
      // Batch every galaxy into one GPU draw call. The fragment shader draws
      // the soft aura and (for the brighter objects) its compact core together.
      var feats = this._features();
      var positions = [], sizes = [], flats = [], rotations = [], colors = [], cores = [];
      for (var k = 0; k < feats.length; k++) {
        var p = feats[k].properties || {};
        var p3 = this._p3(p);
        if (!p3) continue;
        var seed = ((9301 * (k + 7) + 49297) % 233280) / 233280;
        var size = galaxySizeUnits(p),
          flat = galaxyFlatten(p, seed),
          rot = 2 * Math.PI * seed;
        var tint = new THREE.Color(galaxyTint(p));
        positions.push(p3[0], p3[2], -p3[1]);
        sizes.push(size);
        flats.push(flat);
        rotations.push(rot);
        colors.push(tint.r, tint.g, tint.b);
        cores.push(size > 0.85 || isCenter(p) ? 1 : 0);
      }
      var pointGeo = new THREE.BufferGeometry();
      pointGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      pointGeo.setAttribute("aSize", new THREE.Float32BufferAttribute(sizes, 1));
      pointGeo.setAttribute("aFlat", new THREE.Float32BufferAttribute(flats, 1));
      pointGeo.setAttribute("aRotation", new THREE.Float32BufferAttribute(rotations, 1));
      pointGeo.setAttribute("aColor", new THREE.Float32BufferAttribute(colors, 3));
      pointGeo.setAttribute("aCore", new THREE.Float32BufferAttribute(cores, 1));
      var gl = this._renderer.getContext();
      var pointRange = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
      this._galaxyPointMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uMinSize: { value: 0.0135 * this._dist },
          uViewportHeight: { value: (this._container.clientHeight || 1)*(this._lgPixelRatio||1)/(this._lgOriginalRatio||1) },
          uMaxPointSize: { value: (pointRange && pointRange[1] ? pointRange[1] : 128)*(this._lgPixelRatio||1)/(this._lgOriginalRatio||1) },
        },
        vertexShader: [
          "uniform float uMinSize;",
          "uniform float uViewportHeight;",
          "uniform float uMaxPointSize;",
          "attribute float aSize;",
          "attribute float aFlat;",
          "attribute float aRotation;",
          "attribute vec3 aColor;",
          "attribute float aCore;",
          "varying vec4 vEllipse;",
          "varying float vCore;",
          "varying vec3 vColor;",
          "void main() {",
          "  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);",
          "  float minSize = uMinSize * 0.5 * (aSize > 0.8 ? 1.0 : 0.75);",
          "  float worldSize = max(aSize * 0.55, minSize);",
          "  float pointSize = worldSize * projectionMatrix[1][1] * uViewportHeight / max(0.1, -mvPosition.z);",
          "  gl_PointSize = clamp(pointSize, 1.0, uMaxPointSize);",
          "  gl_Position = projectionMatrix * mvPosition;",
          "  float cs = cos(aRotation), sn = sin(aRotation);",
          "  float invFlat = 1.0 / max(0.35, aFlat);",
          "  vEllipse = vec4(cs, -sn, sn * invFlat, cs * invFlat);",
          "  vCore = aCore;",
          "  vColor = aColor;",
          "}",
        ].join("\n"),
        fragmentShader: [
          "precision mediump float;",
          "varying vec4 vEllipse;",
          "varying float vCore;",
          "varying vec3 vColor;",
          "void main() {",
          "  vec2 p = (gl_PointCoord - 0.5) * 2.0;",
          "  vec2 q = vec2(dot(vEllipse.xy, p), dot(vEllipse.zw, p));",
          "  float r2 = dot(q, q);",
          "  if (r2 >= 1.0) discard;",
          "  float r = sqrt(r2);",
          "  float halo = mix(0.9, 0.5, smoothstep(0.0, 0.22, r));",
          "  halo = mix(halo, 0.16, smoothstep(0.22, 0.55, r));",
          "  halo *= (1.0 - smoothstep(0.55, 1.0, r)) * 0.55;",
          "  float coreR = r / 0.38;",
          "  float core = vCore * (1.0 - smoothstep(0.3, 1.0, coreR));",
          "  core = mix(core, core * 0.55, smoothstep(0.0, 0.3, coreR)) * 0.5;",
          "  float alpha = halo + core * (1.0 - halo);",
          "  vec3 rgb = mix(vColor, vec3(1.0, 0.98, 0.9), core * (1.0 - halo) / max(0.001, alpha));",
          "  gl_FragColor = vec4(rgb, alpha);",
          "}",
        ].join("\n"),
        transparent: true,
        depthWrite: false,
      });
      this._galaxyPoints = new THREE.Points(pointGeo, this._galaxyPointMaterial);
      g.add(this._galaxyPoints);
    },
    refreshMarkers: function () {
      try {
        if (!this._markerLayer) return;
        this._markerLayer.innerHTML = "";
        // Static accessible buttons, no per-frame DOM styles for the catalogue.
        if(this._lgLabelMesh){this._scene.remove(this._lgLabelMesh);window.rmDisposeAstroObject?.(this._lgLabelMesh);this._lgLabelMesh=null;}
        this._lgLabelCache=new Map();this._lgHits=[];
        var accessible=document.createElement("div");accessible.className="rm-lg-accessible-markers";
        accessible.style.cssText="position:absolute;left:0;top:0;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);pointer-events:none;";
        this._markerLayer.appendChild(accessible);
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
        var hasMilkyWay = false;
        for (var i = 0; i < feats.length; i++) {
          var f = feats[i],
            p = f.properties || {};
          var p3 = this._p3(p);
          if (!p3) continue;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker";
          var isMilkyWay = String(p.name || "") === "Milky Way";
          if (isMilkyWay) {
            hasMilkyWay = true;
            b.classList.add("rm-localgroup-milkyway-marker");
          }
          b.innerHTML =
            '<span class="rm-stars3d-tip' +
            (isCenter(p) ? " rm-stars3d-tip-sun" : "") +
            '">' +
            esc(shortName(p.name)) +
            "</span>";
          var labelHit = b.querySelector(".rm-stars3d-tip");
          if (labelHit) {
            labelHit.style.pointerEvents = "auto";
            labelHit.style.cursor = "pointer";
            if (isMilkyWay) labelHit.style.display = "none";
          }
          b.setAttribute("aria-label", String(p.name||""));
          b.__rmLabel=shortName(p.name);b.__rmMilky=isMilkyWay;
          b.addEventListener("focus",function(){self._lgFocusedMarker=this;self._lgForceRender=true;});
          b.addEventListener("blur",function(){self._lgFocusedMarker=null;self._lgForceRender=true;});
          b.__rmP3 = p3;
          b.__rmFeature = f;
          b.__rmLz = Math.max(3, Math.min(5, Number(p.zoom) || 3));
          b.addEventListener("pointerdown", function (ev) {
            try {
              ev.stopPropagation();
            } catch (e) {}
          });
          b.addEventListener("click",function(ev){ev.preventDefault();ev.stopPropagation();self._activateCatalogMarker(this);});
          accessible.appendChild(b);
          this._markers.push(b);
          var af=self._activeFeature,ap=af&&(af.feature?.properties||af.properties);var selected=!!af&&(af===f||(ap?.id!=null&&String(p.id)===String(ap.id)));b.__rmSelected=selected;b.classList.toggle('rm-space3d-selected',selected);syncSpaceActiveTip(b,selected);
        }
        if (hasMilkyWay) {
          var mwLabel = document.createElement("span");
          mwLabel.className = "rm-localgroup-milkyway-fixed-label";
          mwLabel.textContent = "Milky Way";
          mwLabel.setAttribute("aria-hidden", "true");
          mwLabel.style.position = "absolute";
          mwLabel.style.left = "50%";
          mwLabel.style.top = "50%";
          mwLabel.style.transform = "translate(-50%, -100%)";
          mwLabel.style.marginTop = "-12px";
          mwLabel.style.zIndex = "1000";
          mwLabel.style.padding = "2px 4px";
          mwLabel.style.borderRadius = "3px";
          mwLabel.style.backgroundColor = "rgba(1, 3, 10, 0.88)";
          mwLabel.style.color = "#a8efb0";
          mwLabel.style.font = "700 11.5px/1.05 Arial, sans-serif";
          mwLabel.style.whiteSpace = "nowrap";
          mwLabel.style.pointerEvents = "none";
          mwLabel.style.textShadow = "0 0 4px #000, 0 0 8px #000";
          this._markerLayer.appendChild(mwLabel);
        }
        for (var r = 1; r <= 5; r++) {
          var lab = document.createElement("div");
          lab.className = "rm-stars3d-ringlab rm-lg-ring-label";
          lab.style.display="none";
          lab.textContent = r + " Mly";
          lab.__rmP3 = [r * SCALE, 0, 0];
          this._markerLayer.appendChild(lab);
          this._ringLabels.push(lab);
        }
        this._buildLabelAtlas();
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
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {
        if (el.style.display !== "none") el.style.display = "none";
      }
      else {
        if (el.style.display === "none") el.style.display = "";
        var transform = "translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";
        if (el.__rmProjectTransform !== transform) {
          el.style.transform = transform;
          el.__rmProjectTransform = transform;
        }
        if (fade) {
          var t = (dCam - (this._dist - 30)) / 60;
          var opacity = String(Math.round(1000 * Math.max(0.4, Math.min(1, 1.05 - 0.65 * Math.max(0, Math.min(1, t))))) / 1000);
          if (el.__rmProjectOpacity !== opacity) {
            el.style.opacity = opacity;
            el.__rmProjectOpacity = opacity;
          }
        }
      }
    },
    // One canvas for moving labels; only the few non-catalogue overlays use DOM.
    _labelRaster: function(text,active){
      var key=(active?'a:':'n:')+text,old=this._lgLabelCache.get(key);if(old)return old;
      var c=document.createElement('canvas'),ctx=c.getContext('2d'),dpr=2,font=(active?'700 ':'400 ')+'12px Arial,Helvetica,sans-serif',pad=10,h=16;
      ctx.font=font;var tw=Math.ceil(ctx.measureText(text).width);
      c.width=Math.max(1,(tw+2*pad)*dpr);c.height=(h+2*pad)*dpr;
      ctx.scale(dpr,dpr);ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';
      var x=tw/2+pad,y=h/2+pad;
      if(active){ctx.strokeStyle='#ffff00';ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeText(text,x,y);ctx.fillStyle='#202b34';}
      else{ctx.shadowColor='#000';ctx.shadowBlur=8;ctx.fillStyle='#cfd8ea';ctx.fillText(text,x,y);ctx.shadowBlur=4;}
      ctx.fillText(text,x,y);
      old={canvas:c,width:tw+2*pad,height:h+2*pad,textWidth:tw,textHeight:h};this._lgLabelCache.set(key,old);return old;
    },
    _buildLabelAtlas:function(){
      var rasters=[];
      for(var i=0;i<this._markers.length;i++){var m=this._markers[i];m.__rmNormalRaster=this._labelRaster(m.__rmLabel,false);m.__rmActiveRaster=this._labelRaster(m.__rmLabel,true);}
      this._lgLabelCache.forEach(function(r){rasters.push(r);});
      function icon(focus){
        var c=document.createElement('canvas');c.width=c.height=88;var ctx=c.getContext('2d');ctx.scale(2,2);
        if(focus){ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.strokeRect(12,12,20,20);}
        else{ctx.beginPath();ctx.arc(22,22,13.5,0,Math.PI*2);ctx.strokeStyle='#ffff00';ctx.lineWidth=5;ctx.stroke();}
        return {canvas:c,width:44,height:44,textWidth:0,textHeight:0};
      }
      this._lgActiveRing=icon(false);this._lgFocusRing=icon(true);rasters.push(this._lgActiveRing,this._lgFocusRing);
      var max=this._renderer.capabilities.maxTextureSize||2048,aw=Math.min(2048,max),x=1,y=1,row=0;
      for(var i=0;i<rasters.length;i++){
        var r=rasters[i],rw=r.canvas.width,rh=r.canvas.height;
        if(x+rw+1>aw){x=1;y+=row+2;row=0;}
        r.atlasX=x;r.atlasY=y;x+=rw+2;row=Math.max(row,rh);
      }
      var ah=y+row+1;if(ah>max)throw Error('Local Galaxies label atlas exceeds GPU texture limit');
      var atlas=document.createElement('canvas');atlas.width=aw;atlas.height=ah;var ctx=atlas.getContext('2d');
      for(var i=0;i<rasters.length;i++){var r=rasters[i];ctx.drawImage(r.canvas,r.atlasX,r.atlasY);r.uv=[r.atlasX/aw,1-(r.atlasY+r.canvas.height)/ah,(r.atlasX+r.canvas.width)/aw,1-r.atlasY/ah];}
      var tex=new THREE.CanvasTexture(atlas);tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.generateMipmaps=false;
      var count=this._markers.length+2,geo=new THREE.InstancedBufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,1,1,0],3));
      geo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));geo.setIndex([0,1,2,2,1,3]);
      geo.setAttribute('aRect',new THREE.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('aUvRect',new THREE.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('aAlpha',new THREE.InstancedBufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage));
      geo.instanceCount=0;
      var mat=new THREE.ShaderMaterial({uniforms:{uAtlas:{value:tex},uViewport:{value:new THREE.Vector2(1,1)}},
        vertexShader:[
          'uniform vec2 uViewport;attribute vec4 aRect,aUvRect;attribute float aAlpha;varying vec2 vUV;varying float vAlpha;',
          'void main(){vec2 p=aRect.xy+vec2(uv.x,1.0-uv.y)*aRect.zw;gl_Position=vec4(p.x/uViewport.x*2.0-1.0,1.0-p.y/uViewport.y*2.0,0.0,1.0);vUV=mix(aUvRect.xy,aUvRect.zw,uv);vAlpha=aAlpha;}'
        ].join('\n'),
        fragmentShader:'uniform sampler2D uAtlas;varying vec2 vUV;varying float vAlpha;void main(){vec4 c=texture2D(uAtlas,vUV);gl_FragColor=vec4(c.rgb,c.a*vAlpha);}',
        transparent:true,depthTest:false,depthWrite:false});
      this._lgLabelMesh=new THREE.Mesh(geo,mat);this._lgLabelMesh.frustumCulled=false;this._lgLabelMesh.renderOrder=999;this._scene.add(this._lgLabelMesh);
    },
    _projectCatalog: function(w,h,lzMax){
      var mesh=this._lgLabelMesh;if(!mesh)return;
      var geo=mesh.geometry,rects=geo.attributes.aRect,uvs=geo.attributes.aUvRect,alphas=geo.attributes.aAlpha,count=0;
      mesh.material.uniforms.uViewport.value.set(w,h);
      function add(r,x,y,alpha){if(!r)return;rects.setXYZW(count,x-r.width/2,y-r.height/2,r.width,r.height);uvs.setXYZW(count,r.uv[0],r.uv[1],r.uv[2],r.uv[3]);alphas.setX(count,alpha);count++;}
      var hits=[],selected=null,focused=null,v=this.__rmProjectScratch||(this.__rmProjectScratch=new THREE.Vector3());
      for(var i=0;i<this._markers.length;i++){
        var m=this._markers[i],p=m.__rmP3;
        v.set(Number(p[0])||0,Number(p[2])||0,-(Number(p[1])||0)).applyMatrix4(this._group.matrixWorld);
        var distance=v.distanceTo(this._camera.position);v.project(this._camera);
        var x=Math.round((.5*v.x+.5)*w),y=Math.round((.5-.5*v.y)*h);
        if(v.z < -1||v.z>1||x < -90||x>w+90||y < -60||y>h+60){m.__rmHit=null;continue;}
        var active=m.__rmSelected,show=active||(!m.__rmMilky&&(m.__rmLz||3)<=lzMax),raster=show?(active?m.__rmActiveRaster:m.__rmNormalRaster):null;
        var t=(distance-(this._dist-30))/60,alpha=active?1:Math.max(.4,Math.min(1,1.05-.65*Math.max(0,Math.min(1,t))));
        var hit={marker:m,x:x,y:y,raster:raster,alpha:alpha};m.__rmHit=hit;
        if(active)selected=hit;else{hits.push(hit);add(raster,x,y-13,alpha);}
        if(m===this._lgFocusedMarker)focused=hit;
      }
      if(selected){hits.push(selected);add(this._lgActiveRing,selected.x,selected.y,1);add(selected.raster,selected.x,selected.y-13,1);}
      if(focused)add(this._lgFocusRing,focused.x,focused.y,1);
      geo.instanceCount=count;rects.needsUpdate=uvs.needsUpdate=alphas.needsUpdate=true;this._lgHits=hits;
    },
    _hitCatalog:function(ev){
      if(!this._container||!this._lgHits)return null;var rect=this._container.getBoundingClientRect(),x=ev.clientX-rect.left,y=ev.clientY-rect.top;
      for(var i=this._lgHits.length-1;i>=0;i--){
        var h=this._lgHits[i],r=h.raster;
        if((Math.abs(x-h.x)<=9&&Math.abs(y-h.y)<=9)||(r&&Math.abs(x-h.x)<=r.textWidth/2&&y>=h.y-21&&y<=h.y-5))return h.marker;
      }
      return null;
    },
    _activateCatalogMarker:function(m){
      if(!m)return;
      var q=m.__rmP3||[0,0,0],v=new THREE.Vector3(Number(q[0])||0,Number(q[2])||0,-(Number(q[1])||0));
      if(typeof window.rmMeasureTopIsOn==='function'&&window.rmMeasureTopIsOn())return this._measureAdd(v);
      if(typeof window.rmCoordsTopIsOn==='function'&&window.rmCoordsTopIsOn())return this._coordsShow(v);
      this._showFeaturePopup(m.__rmFeature,m.__rmHit?.x||0,m.__rmHit?.y||0);
    },
    _projectMarkers: function () {
      try {
        if (!this._camera || !this._group || !this._container) return;
        var w=this._lgWidth||this._container.clientWidth||1,h=this._lgHeight||this._container.clientHeight||1;
        if(!this.__rmProjectedAfterRender){this._group.updateMatrixWorld(true);this._camera.updateMatrixWorld(true);}
        this._projectCatalog(w,h,this._dist<32?5:this._dist<58?4:3);
        for(var i=0;i<this._ringLabels.length;i++){if(this._lgGridEnabled)this._projectOne(this._ringLabels[i],w,h,false);else if(this._ringLabels[i].style.display!=='none')this._ringLabels[i].style.display='none';}
        if(this._measureLabels)for(var i=0;i<this._measureLabels.length;i++)this._projectOne(this._measureLabels[i],w,h,false);
        if(this._pointEl)this._projectOne(this._pointEl,w,h,false);
        if(this._locateEl)this._projectOne(this._locateEl,w,h,false);
      } catch(e){}
    },
    _readUrlState: function () {
      try {
        var sp = new URLSearchParams(location.search || "");
        function pick(k) {
          if (sp.has(k)) return sp.get(k);
          return BOOT && BOOT[k] != null ? BOOT[k] : null;
        }
        var owner = String(pick("space3d") || "");
        if (owner && owner !== "local-group") return;
        var lat = Number(pick("lat")),
          lng = Number(pick("lng")),
          z = pick("z");
        pick("lng") != null && isFinite(lng) && (this._rotY = (-lng * Math.PI) / 180);
        pick("lat") != null &&
          isFinite(lat) &&
          (this._rotX = Math.max(-1.45, Math.min(1.45, (lat * Math.PI) / 180)));
        z != null && "" !== z && (this._dist = zToDist(z));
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
        sp.set("space3d", "local-group");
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
        if (!self._drag) {if(ev.pointerType==="mouse"&&self._lgLabelMesh){var cursor=self._hitCatalog(ev)?"pointer":"";if(self._container.style.cursor!==cursor)self._container.style.cursor=cursor;}return;}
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
          var marker=self._hitCatalog(ev);if(marker&&self._container.contains(ev.target)){self._activateCatalogMarker(marker);return;}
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
        var originalRatio=Math.min(window.devicePixelRatio||1,1.5),ratio=originalRatio;
        if(w===this._lgWidth&&h===this._lgHeight&&ratio===this._lgPixelRatio&&originalRatio===this._lgOriginalRatio)return;
        this._lgWidth=w;this._lgHeight=h;this._lgPixelRatio=ratio;this._lgOriginalRatio=originalRatio;
        if(this._renderer.getPixelRatio()!==ratio)this._renderer.setPixelRatio(ratio);
        this._renderer.setSize(w, h);
        this._camera.aspect = w / h;
        this._camera.updateProjectionMatrix();
        if(this._galaxyPointMaterial){
          this._galaxyPointMaterial.uniforms.uViewportHeight.value=h*ratio/originalRatio;
          var gl=this._renderer.getContext(),range=gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE);
          this._galaxyPointMaterial.uniforms.uMaxPointSize.value=(range&&range[1]?range[1]:128)*ratio/originalRatio;
        }
        this._lgForceRender=true;
      } catch (e) {}
    },
    _animate: function () {
      if(!this._container)return;
      var self = this;
      this._raf = requestAnimationFrame(function () {
        self._animate();
      });
      // No time-dependent content: only camera, scene and overlay changes need a frame.
      // Do not read layout or parse the URL every animation tick while idle.
      if(document.hidden||!localFrameChanged(this))return;
      try {
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        this._camera.position.set(0, 0, this._dist);
        this._camera.lookAt(0, 0, 0);
        // Keep dwarf halos visible without creating a draw call per galaxy.
        if (this._galaxyPointMaterial) {
          var uniform=this._galaxyPointMaterial.uniforms.uMinSize,size=0.0135*this._dist;if(uniform.value!==size)uniform.value=size;
        }
        this._projectMarkers();
        this._renderer.render(this._scene, this._camera);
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
          lab.textContent = (a.distanceTo(v) / SCALE).toFixed(2) + " Mly";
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
            "rm-countries-globe-popup rm-stars3d-popup rm-no-click-ring rm-coords-popup rm-stars3d-coords",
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
        if(window.rmCenterSpaceArrow)window.rmCenterSpaceArrow(this,feats[n],"localgroup");
        this._showFeaturePopup(feats[n], 0, 0);
        if(this._syncUrl)this._syncUrl(true);
      } catch (e) {}
    },
    _tiltFor: function (len) {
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
        var fp = f && f.feature && f.feature.properties ? f.feature.properties : f && f.properties ? f.properties : null;
        for (var i = 0; i < (this._markers || []).length; i++) {
          var marker = this._markers[i], item = marker.__rmFeature || marker.__rmBody || null,
            ip = item && item.feature && item.feature.properties ? item.feature.properties : item && item.properties ? item.properties : null,
            active = !!(f && item && (f === item || (fp && ip && fp.id != null && String(fp.id) === String(ip.id)) || (fp && ip && fp.name && String(fp.name) === String(ip.name))));
          marker.__rmSelected=active;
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
    resetHome: function () {
      this._closePopupToBase();
      this._rotX = Math.max(-1.45, Math.min(1.45, (HOME_LAT * Math.PI) / 180));
      this._rotY = (-HOME_LNG * Math.PI) / 180;
      this._dist = zToDist(HOME_Z);
      this._syncUrl(true);
    },
    /* My location: the Milky Way is our place in this map. */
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
    _closePopupToBase: function () {
      if (!this._popup) return;
      this._closePopup();
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("local-group");
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/local-group")
          history.pushState(null, "", "/local-group" + (qs ? "?" + qs : "") + (location.hash || ""));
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
        this._setActiveFeature(f);
        var props = (f && f.properties) || {},
          schema = props;
        try {
          "function" == typeof window.rmBuildLocalGroupPopupData && (schema = window.rmBuildLocalGroupPopupData(props));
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
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("local-group", props.name || props.title || props.ms_name || "");
        try {
          var p3 = this._p3(props) || [0, 0, 0],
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
            vv = new THREE.Vector3(vx, vy, vz);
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
          var slug = "function" == typeof rmSpaceFeatureSlug ? rmSpaceFeatureSlug("local-group", props) : "";
          if (slug) {
            var path2 = "/local-group/" + encodeURIComponent(slug);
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

  function lgGroupOnMap() {
    try {
      return !!(
        window.map &&
        window.__rmGroups &&
        window.__rmGroups.localgroup &&
        window.map.hasLayer(window.__rmGroups.localgroup)
      );
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_localgroup_3d && window.map && window.map.hasLayer(window.layer_localgroup_3d));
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
  }
  function enter3D() {
    try {
      if (is3DActive() || rmEnterUntil > Date.now()) return;
      var epoch = ++rmEnterEpoch;
      rmEnterUntil = Date.now() + 20000;
      var boot = function () {
        try {
          if (epoch !== rmEnterEpoch) return;
          if (is3DActive() || !lgGroupOnMap() || Date.now() >= rmEnterUntil) { rmCancel3DEnter(); return; }
          if ("undefined" == typeof THREE) return;
          rmEnterUntil = 0;
          if (!window.layer_localgroup_3d) window.layer_localgroup_3d = new LocalGroup3D();
          if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.enter('local-group',BOOT);
          window.map.addLayer(window.layer_localgroup_3d);
          try { window.layer_localgroup_bg && window.layer_localgroup_bg.set3DActive && window.layer_localgroup_bg.set3DActive(true); } catch (e) {}
          try {
            window.layer_localgroup_3d._syncUrl(true);
          } catch (e) {}
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if ("undefined" != typeof THREE) return boot();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(THREE_URL, boot);
      };
      if ("function" == typeof window.rmEnsureBasemapData) window.rmEnsureBasemapData("Local Galaxies", withThree);
      else withThree();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      if (window.layer_localgroup_3d && window.map && window.map.hasLayer(window.layer_localgroup_3d))
        window.map.removeLayer(window.layer_localgroup_3d);
      if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.leave('local-group',skipUrl);
      try { window.layer_localgroup_bg && window.layer_localgroup_bg.set3DActive && window.layer_localgroup_bg.set3DActive(false); } catch (e) {}
      if (!skipUrl) {
        var sp = new URLSearchParams(location.search || "");
        window.RMRouteIdentity.setLayer(sp,"2",false);
        sp.delete("space3d");
        var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      }
      setBtns();
    } catch (e) {}
  }
  try {
    window.rmLocalGroup3DEnter = enter3D;
    window.rmLocalGroup3DExit = exit3D;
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
      pillEl.setAttribute("aria-label", "Local Galaxies view");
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
      if (!pillEl || !lgGroupOnMap()) return;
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
      if (!lgGroupOnMap()) {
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
      if (!lgGroupOnMap()) return;
      var v = String(new URLSearchParams(location.search || "").get("v") || "");
      if (!v && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2")) v = "2";
      if (window.RMRouteIdentity.hasLayer(v,"2") && !is3DActive()) enter3D();
    } catch (e) {}
  }
  function patchPopupNav() {
    try {
      if (window.__rmLg3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if ("function" != typeof orig) { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmLg3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if (
            "localgroup" === String(space || "").trim().toLowerCase() &&
            is3DActive() &&
            window.layer_localgroup_3d
          )
            return void window.layer_localgroup_3d.navFrom(id, dir);
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchZoomHome() {
    try {
      if (window.__rmLg3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if ("function" != typeof orig) { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmLg3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_localgroup_3d.resetHome();
            return true;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchLocate() {
    try {
      if (window.__rmLg3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || "function" != typeof lc._onClick) { retryBounded(patchLocate, 400, 60); return; }
      window.__rmLg3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_localgroup_3d.locateToggle();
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
      if (window.__rmLg3DToolsPatched) return;
      var m = window.rmMeasureTopEnable,
        c = window.rmMeasureClearAll,
        k = window.rmCoordsTopEnable;
      if ("function" != typeof m || "function" != typeof k) { retryBounded(patchTools, 400, 60); return; }
      window.__rmLg3DToolsPatched = true;
      window.rmMeasureTopEnable = function (t) {
        try {
          !t && window.layer_localgroup_3d && window.layer_localgroup_3d._measureClear();
        } catch (e) {}
        return m.apply(this, arguments);
      };
      if ("function" == typeof c)
        window.rmMeasureClearAll = function () {
          try {
            window.layer_localgroup_3d && window.layer_localgroup_3d._measureClear();
          } catch (e) {}
          return c.apply(this, arguments);
        };
      window.rmCoordsTopEnable = function (t) {
        try {
          !t && window.layer_localgroup_3d && window.layer_localgroup_3d._coordsClear();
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
      var controlSyncPending=false;
      window.map.on("layeradd layerremove", function () {
        if(controlSyncPending)return;controlSyncPending=true;
        setTimeout(function () {
          controlSyncPending=false;syncControl();autoEnterFromUrl();
        }, 0);
      });
      syncControl();
      autoEnterFromUrl();
    } catch (e) {}
  }
  if ("loading" === document.readyState) document.addEventListener("DOMContentLoaded", init);
  else init();
})();
