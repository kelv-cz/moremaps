/* Milky Way — Sphere View (fake 3D). Same pattern as localgroup3d.js
   (THREE from CDN, DOM markers projected to screen, ?v=2 selects the 3D
   view on /milkyway). The galaxy is the 2D map's ESA/Gaia PNG laid flat
   and stacked five times (one solid disk plane + four faint additive
   copies offset in height) so tilting the camera gives a parallax
   "thickness" illusion; a warm sprite pair fakes the bulge glow. Features
   from json_milkyway keep their exact 2D map positions on the disk plane
   (lng/mercator-lat -> plane x/z) plus a small seeded height so nearby
   stars separate from the disk. 1 scene unit = 6 mercator degrees; the
   Sun->Sgr A* map distance is calibrated to 26,700 ly. */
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
  if (window.__rmMilkyWay3DInstalled) return;
  window.__rmMilkyWay3DInstalled = true;

  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";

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
  var UNIT_DEG = 6; // mercator degrees per scene unit -> the world map is a 60x60 plane
  var HALF = 180 / UNIT_DEG;
  var HOME_LAT = 52;
  var HOME_LNG = 0;
  var HOME_Z = 4;
  function mercOf(lat) {
    return Math.log(Math.tan(Math.PI / 4 + ((Number(lat) || 0) * D2R) / 2)) / D2R;
  }
  var SUN_LAT = -14,
    CENTER_LAT = 30; // Sun / Sagittarius A* map latitudes (both at lng 0)
  var CENTER_MERC = mercOf(CENTER_LAT);
  var CENTER_SHIFT_Z = CENTER_MERC / UNIT_DEG;
  var LY_PER_UNIT = (26700 / (CENTER_MERC - mercOf(SUN_LAT))) * UNIT_DEG; // ~3512 ly
  var SUN_P3 = [0, (mercOf(SUN_LAT) - CENTER_MERC) / UNIT_DEG, 0];
  // keep the tilt positive (looking at the disk's face — the textured planes
  // are FrontSide, from below they'd be culled and the map mirrored) and never
  // fully edge-on, where the flat plane stack would give itself away
  function clampTilt(x) {
    return Math.max(-1.45, Math.min(1.45, x));
  }

  function planeToLatLng(v) {
    var lng = Math.max(-179.9, Math.min(179.9, v.x * UNIT_DEG)),
      merc = Math.max(-179.9, Math.min(179.9, CENTER_MERC - v.z * UNIT_DEG)),
      lat = (Math.atan(Math.sinh(merc * D2R)) * 180) / Math.PI;
    return { lat: lat, lng: lng };
  }
  function latLngToPlane(lat, lng) {
    return new THREE.Vector3((Number(lng) || 0) / UNIT_DEG, 0, (CENTER_MERC - mercOf(lat)) / UNIT_DEG);
  }

  var SHORT_NAMES = {
    "Kepler's Supernova": "Kepler's SN",
  };
  function shortName(name) {
    name = String(name || "");
    if (SHORT_NAMES[name]) return SHORT_NAMES[name];
    return name.replace(/\s*\([^)]*\)/g, "").trim();
  }
  function isSun(p) {
    return (
      "sun" ===
      String((p && p.name) || "")
        .trim()
        .toLowerCase()
    );
  }
  function isCenter(p) {
    return "milkyway-sagittarius-a" === String((p && p.id) || "");
  }

  // scene position [east, north, height] in units from the feature's 2D map point
  function featureP3(f) {
    var g = f && f.geometry && f.geometry.coordinates;
    if (!g || g.length < 2) return null;
    var p = (f && f.properties) || {};
    var east = (Number(g[0]) || 0) / UNIT_DEG,
      north = (mercOf(Number(g[1]) || 0) - CENTER_MERC) / UNIT_DEG,
      h = 0;
    if (!isSun(p) && !isCenter(p)) {
      // fake but deterministic height: proportional to the distance from the
      // Sun so the near neighbourhood stays close to the disk plane
      var s = 0,
        id = String(p.id || p.name || "");
      for (var i = 0; i < id.length; i++) s = (31 * s + id.charCodeAt(i)) % 233280;
      var dx = east - SUN_P3[0],
        dz = north - SUN_P3[1],
        dSun = Math.sqrt(dx * dx + dz * dz);
      h = (s / 233280 - 0.5) * 2 * Math.min(0.5, 0.35 * dSun);
    }
    return [east, north, h];
  }

  function makeGlowTexture(stops) {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var x = c.getContext("2d");
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  function featureTint(p) {
    if (isSun(p)) return "#ffd54a";
    if (isCenter(p)) return "#ffddb0";
    var c = String((p && p.color) || "").trim();
    if (c) return c;
    var t = String((p && p.type) || "").toLowerCase();
    if (t.indexOf("nebula") !== -1) return "#ff9ec6";
    if (t.indexOf("cluster") !== -1) return "#cfe0ff";
    if (t.indexOf("red") !== -1) return "#ff7a52";
    if (t.indexOf("black hole") !== -1) return "#7fb4ff";
    return "#dfe8ff";
  }
  function featureSizeUnits(p) {
    if (isSun(p)) return 0.55;
    if (isCenter(p)) return 0.36;
    var t = String((p && p.type) || "").toLowerCase();
    return t.indexOf("nebula") !== -1 || t.indexOf("cluster") !== -1 ? 0.42 : 0.34;
  }
  function featureLz(p) {
    var lz = Number((p && p.lz) || 0);
    return lz > 0 ? Math.max(3, Math.min(7, lz)) : 3;
  }

  function fmtLy(units) {
    var ly = units * LY_PER_UNIT;
    if (ly >= 100) return Math.round(ly).toLocaleString("en-US") + " ly";
    return ly.toFixed(1) + " ly";
  }

  var MAX_Z = 19;
  var MIN_DIST = 600 / Math.pow(2, MAX_Z);
  function distToZ(d) {
    var z = Math.log2(600 / Math.max(MIN_DIST, Number(d) || MIN_DIST));
    return Math.max(0, Math.min(MAX_Z, Math.round(10 * z) / 10));
  }
  function zToDist(z) {
    z = Number(z);
    if (!isFinite(z)) z = HOME_Z;
    z = Math.max(0, Math.min(MAX_Z, z));
    return Math.max(MIN_DIST, Math.min(200, 600 / Math.pow(2, z)));
  }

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

  var MilkyWay3D = RMCore.Layer.extend({
    onAdd: function (map) {
      this._map = map;
      this._rmPopupTiltSign = 1;
      this._container = RMCore.DomUtil.create("div", "rm-stars3d-layer");
      map.getContainer().appendChild(this._container);
      RMCore.DomEvent.disableClickPropagation(this._container);
      RMCore.DomEvent.disableScrollPropagation(this._container);
      this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this._renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5));
      this._renderer.setClearColor(0x01030a, 1);
      this._container.appendChild(this._renderer.domElement);
      this._markerLayer = RMCore.DomUtil.create("div", "rm-stars3d-markers", this._container);
      this._markerLayer.style.zIndex = "1000";
      this._markers = [];
      this._popup = null;
      this._measurePts = [];
      this._measureLabels = [];
      this._measureLine = null;
      this._pointEl = null;
      this._coordsPopupEl = null;
      this._scene = new THREE.Scene();
      this._camera = new THREE.PerspectiveCamera(45, 1, 0.00001, 900);
      this._group = new THREE.Group();
      this._scene.add(this._group);
      this._rotX = clampTilt((HOME_LAT * Math.PI) / 180);
      this._rotY = (-HOME_LNG * Math.PI) / 180;
      this._dist = zToDist(HOME_Z);
      this._lastUrlSync = 0;
      mwInit(this);
      this._buildScene();
      mwControls(this,false);
      this._readUrlState();
      this._drag = null;
      this._dragMoved = false;
      this._bindEvents();
      this.refreshMarkers();
      this._rebuildWhenFeaturesReady();
      this._resize();
      map.on("resize", this._resize, this);
      this._animate();
      this._restorePopupSoon();
      this._restoreCoordsSoon();
      // the 2D router stamps its own z/lat/lng shortly after boot — take the
      // query string back so shared URLs restore this view, not the flat map
      var self = this;
      this._reclaimT1 = setTimeout(function () {
        try {
          self._container && self._syncUrl(true);
        } catch (e) {}
      }, 1200);
      this._reclaimT2 = setTimeout(function () {
        try {
          self._container && self._syncUrl(true);
        } catch (e) {}
      }, 3200);
    },
    _restorePopupSoon: function () {
      var self = this;
      setTimeout(function () {
        try {
          if (self._popup || !self._container) return;
          var parts = String(location.pathname || "/")
            .split("/")
            .filter(Boolean);
          if (("milkyway" !== parts[0] && "milky-way" !== parts[0]) || !parts[1]) return;
          var slug = decodeURIComponent(String(parts[1]));
          var feats = self._features();
          for (var i = 0; i < feats.length; i++) {
            var pr = feats[i].properties || {};
            if ("function" == typeof rmSpaceFeatureSlug && rmSpaceFeatureSlug("milkyway", pr) === slug) {
              self._showFeaturePopup(feats[i], 0, 0);
              break;
            }
          }
        } catch (e) {}
      }, 120);
    },
    onRemove: function (map) {
      try {
        clearTimeout(this._reclaimT1);
        clearTimeout(this._reclaimT2);
      } catch (e) {}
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
      this._mwRotation=false;this._mwTools=null;this._mwGrid=null;
      window.rmReleaseAstroScene?.(this);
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
    },
    _features: function () {
      try {
        if (typeof json_milkyway_0 !== "undefined" && json_milkyway_0 && json_milkyway_0.features)
          return json_milkyway_0.features;
      } catch (e) {}
      try {
        if (typeof json_milkyway !== "undefined" && json_milkyway && json_milkyway.features)
          return json_milkyway.features;
      } catch (e) {}
      return [];
    },
    _p3: function (f) {
      if (!f || !f.properties) return featureP3(f);
      if (!f.properties.__rmMw3dP3) f.properties.__rmMw3dP3 = featureP3(f);
      return f.properties.__rmMw3dP3;
    },
    _buildScene: function () {
      var g = this._group;
      this._mwGrid=mwGrid(LY_PER_UNIT,-SUN_P3[1]);this._mwGrid.visible=!!this._mwGridEnabled;g.add(this._mwGrid);
      // backdrop of faraway stars
      var pts = [];
      var rnd = (function () {
        var s = 41;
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
      // the galaxy: one PNG, five planes. Additive blending everywhere so the
      // image's black background vanishes against the black scene and the
      // stacked copies read as disk thickness when the camera tilts.
      var tex = new THREE.TextureLoader().load("/images/milkyway.webp");
      tex.minFilter = THREE.LinearFilter;
      var STACK = [];
      var sliceCount = 5;
      for (var si = 0; si < sliceCount; si++) {
        var sn = si - 8, sf = Math.abs(sn) / 8;
        STACK.push({ y: sn * 0.19, op: si === 8 ? 0.42 : 0.035 + 0.055 * (1 - sf), rot: sn * 0.0022, sc: 1 + sf * 0.012 });
      }
      var geo = new THREE.PlaneGeometry(2 * HALF, 2 * HALF);
      for (var k = 0; k < STACK.length; k++) {
        var st = STACK[k], mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
          map: tex, transparent: true, opacity: st.op, blending: THREE.AdditiveBlending,
          depthWrite: false, side: THREE.DoubleSide
        }));
        mesh.rotation.x = -Math.PI / 2; mesh.rotation.z = st.rot; mesh.position.y = st.y; mesh.position.z = CENTER_SHIFT_Z;
        mesh.scale.set(st.sc, st.sc, 1); mesh.renderOrder = 1 + k; g.add(mesh);
      }
      // Build the 3D stellar volume strictly from bright pixels of the
      // original ESA/Gaia image. No procedural arms may extend beyond it.
      new THREE.ImageLoader().load("/images/milkyway.webp", function (img) {
        if (!g || !img) return;
        var mask = document.createElement("canvas"), mw = 420, mh = 420;
        mask.width = mw; mask.height = mh;
        var mx = mask.getContext("2d", { willReadFrequently: true });
        mx.drawImage(img, 0, 0, mw, mh);
        var pix = mx.getImageData(0, 0, mw, mh).data;
        var volumePositions = [], volumeColors = [], vrSeed = 918273;
        function vrnd() { vrSeed = (1664525 * vrSeed + 1013904223) >>> 0; return vrSeed / 4294967296; }
        var accepted = 0, attempts = 0, target = 11500;
        while (accepted < target && attempts++ < 900000) {
          var ix = Math.floor(vrnd() * mw), iy = Math.floor(vrnd() * mh),
            pi = 4 * (iy * mw + ix),
            rr = pix[pi] / 255, gg = pix[pi + 1] / 255, bb = pix[pi + 2] / 255,
            lum = 0.24 * rr + 0.68 * gg + 0.08 * bb;
          // Reject black space and isolated very faint background pixels.
          // Brighter source pixels are proportionally more likely to become stars.
          if (lum < 0.035 || vrnd() > Math.min(1, Math.pow(lum, 0.72) * 1.45)) continue;
          var px = ((ix + vrnd()) / mw - 0.5) * 2 * HALF,
            pz = ((iy + vrnd()) / mh - 0.5) * 2 * HALF + CENTER_SHIFT_Z,
            dx = px,
            dz = pz,
            radial2 = dx * dx + dz * dz,
            // About 1,000 ly through the thin disk, several thousand in the
            // thick stellar layer, and up to about 15,000 ly in the bulge.
            halfThickness = 0.14 + 0.34 * Math.pow(lum, 1.4) + 1.75 * Math.exp(-radial2 / 20),
            py = (vrnd() + vrnd() + vrnd() - 1.5) * halfThickness;
          volumePositions.push(px, py, pz);
          var boost = 0.58 + 0.42 * lum;
          volumeColors.push(Math.min(1, rr * boost + 0.22), Math.min(1, gg * boost + 0.18), Math.min(1, bb * boost + 0.25));
          accepted++;
        }
        var volumeGeo = new THREE.BufferGeometry();
        volumeGeo.setAttribute("position", new THREE.Float32BufferAttribute(volumePositions, 3));
        volumeGeo.setAttribute("color", new THREE.Float32BufferAttribute(volumeColors, 3));
        var volume = new THREE.Points(volumeGeo, new THREE.PointsMaterial({
          size: 0.075, sizeAttenuation: true, vertexColors: true, transparent: true,
          opacity: 0.68, blending: THREE.AdditiveBlending, depthWrite: false
        }));
        volume.renderOrder = 7;
        g.add(volume);
      });
      // bulge: warm halo + bright core sprite over Sgr A*
      var cx = 0,
        cy = 0,
        cz = 0;
      var bulgeTex = makeGlowTexture([
        [0, "rgba(255,238,205,0.42)"],
        [0.22, "rgba(255,214,150,0.16)"],
        [0.55, "rgba(255,190,120,0.04)"],
        [1, "rgba(255,190,120,0)"],
      ]);
      var coreTex = makeGlowTexture([
        [0, "rgba(255,252,240,0.62)"],
        [0.3, "rgba(255,246,220,0.2)"],
        [1, "rgba(255,240,200,0)"],
      ]);
      var bulge = new THREE.Sprite(new THREE.SpriteMaterial({ map: bulgeTex, transparent: true, opacity: 0.42, depthWrite: false }));
      bulge.position.set(cx, cy, cz);
      bulge.scale.set(6.2, 4.4, 1);
      bulge.renderOrder = 8;
      g.add(bulge);
      var core = new THREE.Sprite(new THREE.SpriteMaterial({ map: coreTex, transparent: true, opacity: 0.38, depthWrite: false }));
      core.position.set(cx, cy, cz);
      core.scale.set(1.65, 1.35, 1);
      core.renderOrder = 9;
      g.add(core);
      for (var bi = 0; bi < 3; bi++) {
        var shell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({
          color: bi === 0 ? 0xffe1a6 : 0xffb86b, transparent: true,
          opacity: 0.018 - bi * 0.003, blending: THREE.AdditiveBlending,
          depthWrite: false, side: THREE.DoubleSide
        }));
        shell.position.set(cx, cy, cz);
        shell.scale.set(4.3 - bi * 0.7, 1.35 - bi * 0.16, 3.5 - bi * 0.55);
        shell.renderOrder = 8; g.add(shell);
      }
      // feature stars/objects as tinted glow points, stems down to the disk
      var dotCanvas = document.createElement("canvas");
      dotCanvas.width = dotCanvas.height = 64;
      var dotCtx = dotCanvas.getContext("2d");
      dotCtx.beginPath(); dotCtx.arc(32, 32, 7, 0, 2 * Math.PI);
      dotCtx.fillStyle = "#fff"; dotCtx.fill();
      dotCtx.beginPath(); dotCtx.arc(32, 32, 10, 0, 2 * Math.PI);
      dotCtx.strokeStyle = "rgba(255,255,255,0.42)"; dotCtx.lineWidth = 2; dotCtx.stroke();
      var dotTex = new THREE.CanvasTexture(dotCanvas);
      dotTex.minFilter = THREE.LinearFilter; dotTex.magFilter = THREE.LinearFilter;
      var stems = [];
      var feats = this._features();
      this._featureSprites = [];
      for (var j = 0; j < feats.length; j++) {
        var p = feats[j].properties || {};
        var p3 = this._p3(feats[j]);
        if (!p3) continue;
        var x = p3[0],
          y = p3[2],
          z = -p3[1];
        if (Math.abs(y) > 0.04) stems.push(x, 0, z, x, y, z);
        var sp = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: dotTex,
            color: new THREE.Color(featureTint(p)),
            transparent: true,
            depthWrite: false,
          }),
        );
        sp.position.set(x, y, z);
        sp.__rmSize = featureSizeUnits(p);
        sp.__rmLz = featureLz(p);
        sp.renderOrder = 10;
        g.add(sp);
        this._featureSprites.push(sp);
      }
      var sg = new THREE.BufferGeometry();
      sg.setAttribute("position", new THREE.Float32BufferAttribute(stems, 3));
      g.add(
        new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x5a6a8c, transparent: true, opacity: 0.2 })),
      );
    },
    refreshMarkers: function () {
      try {
        if (!this._markerLayer) return;
        this._markerLayer.innerHTML = "";
        this._markers = [];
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
          var p3 = this._p3(f);
          if (!p3) continue;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker";
          b.innerHTML =
            '<span class="rm-stars3d-tip' +
            (isSun(p) ? " rm-stars3d-tip-sun" : "") +
            '">' +
            esc(shortName(p.name)) +
            "</span>";
          var labelHit = b.querySelector(".rm-stars3d-tip");
          if (labelHit) {
            labelHit.style.pointerEvents = "auto";
            labelHit.style.cursor = "pointer";
            labelHit.style.textShadow = "0 0 2px #000, 0 0 4px #000, 0 1px 2px #000";
          }
          if (isSun(p)) {
            b.style.zIndex = "3000";
            if (labelHit) labelHit.style.zIndex = "3001";
          }
          b.setAttribute("aria-label", esc(p.name));
          b.__rmP3 = p3;
          b.__rmFeature = f;
          b.__rmLz = featureLz(p);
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
              var q3 = this.__rmP3 || [0, 0, 0],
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
      v.project(this._camera);
      var cx = (0.5 * v.x + 0.5) * w,
        cy = (0.5 * -v.y + 0.5) * hgt;
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {if(el.style.display!=="none")el.style.display="none";}
      else {
        if(el.style.display!=="")el.style.display="";
        var transform="translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";if(el.style.transform!==transform)el.style.transform=transform;
        if (fade) {
          if(el.style.opacity!=="1")el.style.opacity = "1";
        }
      }
    },
    _lzMax: function () {
      return this._dist < 26 ? 7 : this._dist < 55 ? 6 : this._dist < 110 ? 5 : 4;
    },
    _projectMarkers: function () {
      try {
        if (!this._camera || !this._group || !this._container) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        if(!this.__rmProjectedAfterRender){this._group.updateMatrixWorld(true);this._camera.updateMatrixWorld(true);}
        // label density mirrors the 2D map's lz zoom gates
        var lzMax = this._lzMax();
        var i;
        for (i = 0; i < this._markers.length; i++) {
          var m = this._markers[i];
          if ((m.__rmLz || 3) > lzMax && !m.classList.contains('rm-space3d-selected')) {
            if(m.style.display!=="none")m.style.display = "none";
            continue;
          }
          this._projectOne(m, w, h, true);
        }
        if (this._measureLabels)
          for (i = 0; i < this._measureLabels.length; i++) this._projectOne(this._measureLabels[i], w, h, false);
        if (this._pointEl) this._projectOne(this._pointEl, w, h, false);
        if (this._locateEl) this._projectOne(this._locateEl, w, h, false);
      } catch (e) {}
    },
    _readUrlState: function () {
      try {
        var sp = new URLSearchParams(location.search || "");
        function pick(k) {
          if (sp.has(k)) return sp.get(k);
          return BOOT && BOOT[k] != null ? BOOT[k] : null;
        }
        // the 2D router also writes lat/lng/z while browsing the flat map, and
        // the flat map's home (lat 26, z 3) would read as an edge-on 3D view —
        // only adopt URL state stamped by this view itself
        var owner = String(pick("space3d") || "");
        if (owner !== "milkyway") return;
        var lat = Number(pick("lat")),
          lng = Number(pick("lng")),
          z = pick("z");
        pick("lng") != null && isFinite(lng) && (this._rotY = (-lng * Math.PI) / 180);
        pick("lat") != null && isFinite(lat) && (this._rotX = clampTilt((lat * Math.PI) / 180));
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
        sp.set("space3d", "milkyway");
        var qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    setViewLatLng: function (lat, lng, z, writeUrl) {
      try {
        lat = Number(lat); lng = Number(lng); z = Number(z);
        if (!isFinite(lat) || !isFinite(lng) || !isFinite(z)) return false;
        this._rotX = clampTilt(lat * Math.PI / 180);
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
        self._rotX = clampTilt(self._drag.rx + 0.006 * (ev.clientY - self._drag.y));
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
        self._dist = Math.max(MIN_DIST, Math.min(200, self._dist * (ev.deltaY > 0 ? 1.12 : 1 / 1.12)));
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
      if(document.hidden){this._mwLastTick=0;return;}
      if(this._mwRotation){var delta=mwDelta(this);if(!this._drag)this._rotY=(this._rotY+delta)%(2*Math.PI);}
      if (!this._mwRotation && window.rmAstronomyNeedsRender && !window.rmAstronomyNeedsRender(this)) return;
      try {
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        this._camera.position.set(0, 0, this._dist);
        this._camera.lookAt(0, 0, 0);
        // world-true sizes with a screen-size floor; sprites follow the same
        // lz zoom gates as their labels so the Sun's neighbours don't pile up
        var minS = 0.011 * this._dist,
          lzMax = this._lzMax();
        if (this._featureSprites && (!window.rmAstroScaleChanged || window.rmAstroScaleChanged(this,'milkyway',this._featureSprites,lzMax)))
          for (var i = 0; i < this._featureSprites.length; i++) {
            var sp = this._featureSprites[i];
            sp.visible = (sp.__rmLz || 3) <= lzMax;
            var s = Math.max(sp.__rmSize, 0.8 * minS);
            sp.scale.set(s, s, 1);
          }
        if(this._mwGridEnabled&&(!window.rmAstroScaleChanged||window.rmAstroScaleChanged(this,'mwGrid',this._mwGrid,this._container.clientHeight)))mwGridLabels(this._mwGrid,Math.max(.00001,this._dist*28/Math.max(1,this._container.clientHeight)));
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
          lab.textContent = fmtLy(a.distanceTo(v));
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
          this._rotX = clampTilt(Math.asin(v.y / len) + this._tiltFor(len));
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
        if(window.rmCenterSpaceArrow)window.rmCenterSpaceArrow(this,feats[n],"milkyway");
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
      this._rotX = clampTilt((HOME_LAT * Math.PI) / 180);
      this._rotY = (-HOME_LNG * Math.PI) / 180;
      this._dist = zToDist(HOME_Z);
      this._syncUrl(true);
    },
    /* My location: the Sun is our place in this map. */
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
        el.__rmP3 = SUN_P3;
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
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("milkyway");
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/milkyway")
          history.pushState(null, "", "/milkyway" + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    _positionPopup: function (el, x, y) {
      try {
        if (!el || !this._container) return;
        if(window.rmUniversePopupLayout && window.rmUniversePopupLayout(this,el))return;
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
          "function" == typeof window.rmSpacePopupSchema && (schema = window.rmSpacePopupSchema(props, "milkyway"));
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
        pop.style.zIndex = "2000";
        close.type = "button";
        close.innerHTML = "&times;";
        RMCore.DomUtil.create("div", "", pop).innerHTML = html;
        this._popup = pop;
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("milkyway", props.name || props.title || props.ms_name || "");
        try {
          var p3 = this._p3(f) || [0, 0, 0],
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
          var slug = "function" == typeof rmSpaceFeatureSlug ? rmSpaceFeatureSlug("milkyway", props) : "";
          if (slug) {
            var path2 = "/milkyway/" + encodeURIComponent(slug);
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

  function mwGroupOnMap() {
    try {
      return !!(
        window.map &&
        window.__rmGroups &&
        window.__rmGroups.milkyway &&
        window.map.hasLayer(window.__rmGroups.milkyway)
      );
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_milkyway_3d && window.map && window.map.hasLayer(window.layer_milkyway_3d));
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
          if (is3DActive() || !mwGroupOnMap() || Date.now() >= rmEnterUntil) { rmCancel3DEnter(); return; }
          if ("undefined" == typeof THREE) return;
          rmEnterUntil = 0;
          if (!window.layer_milkyway_3d) window.layer_milkyway_3d = new MilkyWay3D();
          if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.enter('milkyway',BOOT);
          window.map.addLayer(window.layer_milkyway_3d);
          try {
            window.layer_milkyway_3d._syncUrl(true);
          } catch (e) {}
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if ("undefined" != typeof THREE) return boot();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(THREE_URL, boot);
      };
      if ("function" == typeof window.rmEnsureBasemapData) window.rmEnsureBasemapData("Milky Way", withThree);
      else withThree();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      if (window.layer_milkyway_3d && window.map && window.map.hasLayer(window.layer_milkyway_3d))
        window.map.removeLayer(window.layer_milkyway_3d);
      if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.leave('milkyway',skipUrl);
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
    window.rmMilkyWay3DEnter = enter3D;
    window.rmMilkyWay3DExit = exit3D;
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
      pillEl.setAttribute("aria-label", "Milky Way view");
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
      if (!pillEl || !mwGroupOnMap()) return;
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
      if (!mwGroupOnMap()) {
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
      if (!mwGroupOnMap()) return;
      var v = String(new URLSearchParams(location.search || "").get("v") || "");
      if (!v && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2")) v = "2";
      if (window.RMRouteIdentity.hasLayer(v,"2") && !is3DActive()) enter3D();
    } catch (e) {}
  }
  function patchPopupNav() {
    try {
      if (window.__rmMw3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if ("function" != typeof orig) { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmMw3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if (
            "milkyway" ===
              String(space || "")
                .trim()
                .toLowerCase() &&
            is3DActive() &&
            window.layer_milkyway_3d
          )
            return void window.layer_milkyway_3d.navFrom(id, dir);
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchZoomHome() {
    try {
      if (window.__rmMw3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if ("function" != typeof orig) { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmMw3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_milkyway_3d.resetHome();
            return true;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchLocate() {
    try {
      if (window.__rmMw3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || "function" != typeof lc._onClick) { retryBounded(patchLocate, 400, 60); return; }
      window.__rmMw3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_milkyway_3d.locateToggle();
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
      if (window.__rmMw3DToolsPatched) return;
      var m = window.rmMeasureTopEnable,
        c = window.rmMeasureClearAll,
        k = window.rmCoordsTopEnable;
      if ("function" != typeof m || "function" != typeof k) { retryBounded(patchTools, 400, 60); return; }
      window.__rmMw3DToolsPatched = true;
      window.rmMeasureTopEnable = function (t) {
        try {
          !t && window.layer_milkyway_3d && window.layer_milkyway_3d._measureClear();
        } catch (e) {}
        return m.apply(this, arguments);
      };
      if ("function" == typeof c)
        window.rmMeasureClearAll = function () {
          try {
            window.layer_milkyway_3d && window.layer_milkyway_3d._measureClear();
          } catch (e) {}
          return c.apply(this, arguments);
        };
      window.rmCoordsTopEnable = function (t) {
        try {
          !t && window.layer_milkyway_3d && window.layer_milkyway_3d._coordsClear();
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
