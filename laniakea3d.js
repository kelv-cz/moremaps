/* Laniakea Supercluster - Sphere View (3D). Local Galaxies at origin, 250 Mly radius.
   Same pattern as stars3d.js (THREE from CDN, DOM markers projected to
   screen, ?v=2 selects the 3D view on /laniakea). Catalog points use
   CF4 distance estimates plus a separately styled 2MRS redshift supplement,
   filtered by the published 2023 ungrouped CF4 Laniakea watershed. */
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
  if (window.__rmLaniakea3DInstalled) return;
  window.__rmLaniakea3DInstalled = true;

  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var packedGalaxyRows=new WeakMap();
  function packGalaxyRows(rows){var packed=packedGalaxyRows.get(rows);if(packed)return packed;var values=[];for(var i=0;i<rows.length;i++){var row=rows[i],ra=Number(row[0])*D2R,dec=Number(row[1])*D2R,d=Number(row[2])*SCALE;if(!isFinite(ra)||!isFinite(dec)||!isFinite(d))continue;var cd=Math.cos(dec);values.push(d*cd*Math.cos(ra),d*cd*Math.sin(ra),-d*Math.sin(dec));}packed=new Float32Array(values);packedGalaxyRows.set(rows,packed);return packed;}
  var CF4_CATALOG_URL = "data/laniakea3d-cf4-basin.js?v=20261116-cf4-neighbor-basins-3";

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
  var SCALE = 0.16; // scene units per Mly (rings 50..250 Mly -> radius 8..40)
  var RING_STEP_MLY = 50;
  var RING_MAX_MLY = 250;
  var RAW_ORIGIN_X = -22.1;
  var RAW_ORIGIN_Y = 31;
  var CENTER_LNG = 0.04154;
  var CENTER_MERC = 48.172;
  var UNIT_DEG = 1.85;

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
  // Earth-centred 3D position from catalogue direction and radial distance.
  function featureP3(p) {
    var d = Number(p.distance_mly);
    if (!isFinite(d)) return null;
    if (d <= 0) return [0, 0, 0];
    var ra = Number(p.ra_deg), dec = Number(p.dec_deg);
    if (isFinite(ra) && isFinite(dec)) {
      var ar = ra * D2R, dr = dec * D2R, cd = Math.cos(dr), radial3 = d * SCALE;
      return [radial3 * cd * Math.cos(ar), radial3 * Math.sin(dr), radial3 * cd * Math.sin(ar)];
    }
    var rawX = Number(p.raw_x), rawY = Number(p.raw_y);
    if (!isFinite(rawX)) rawX = RAW_ORIGIN_X;
    if (!isFinite(rawY)) rawY = RAW_ORIGIN_Y;
    var dx = rawX - RAW_ORIGIN_X, dy = rawY - RAW_ORIGIN_Y,
      len = Math.sqrt(dx * dx + dy * dy) || 1, radial = d * SCALE;
    return [(dx / len) * radial, (dy / len) * radial, 0];
  }
  var SHORT_NAMES = {
    "Local Galaxies": "Local Galaxies",
    "IC 342/Maffei Group": "IC 342/Maffei",
    "Centaurus A/M83 Group": "Cen A/M83",
    "Canes Venatici I Cloud": "CVn I Cloud",
    "Virgo Cluster": "Virgo",
    "Great Attractor": "Great Attractor",
    "Norma Cluster": "Norma"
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

  var PHOTO_TEXTURES = {};
  function spaceImagePath(p) {
    var img = String((p && (p.img || p.image || p.photo)) || "").trim();
    if (!img) return "";
    if (img.indexOf("/") >= 0 || img.indexOf("\\") >= 0) return img;
    return "images/space/thumbs/" + img;
  }
  function drawPhotoFallback(ctx, seed, tint) {
    var w = ctx.canvas.width,
      h = ctx.canvas.height;
    ctx.clearRect(0, 0, w, h);
    var g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,.95)");
    g.addColorStop(0.22, tint || "rgba(190,205,255,.65)");
    g.addColorStop(0.58, "rgba(110,130,170,.22)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(255,255,255,.78)";
    var s = Math.max(1, Math.floor(seed * 997));
    for (var i = 0; i < 120; i++) {
      s = (1664525 * s + 1013904223) >>> 0;
      var a = (s / 4294967296) * Math.PI * 2;
      s = (1664525 * s + 1013904223) >>> 0;
      var r = Math.sqrt(s / 4294967296) * w * 0.38;
      s = (1664525 * s + 1013904223) >>> 0;
      var sz = 0.55 + (s / 4294967296) * 1.35;
      ctx.globalAlpha = 0.25 + (s / 4294967296) * 0.55;
      ctx.beginPath();
      ctx.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, sz, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function makePhotoTexture(p, seed) {
    var src = spaceImagePath(p),
      key = src || String((p && p.name) || "");
    if (PHOTO_TEXTURES[key]) return PHOTO_TEXTURES[key];
    var c = document.createElement("canvas");
    c.width = c.height = 192;
    var ctx = c.getContext("2d"),
      tint = galaxyTint(p);
    drawPhotoFallback(ctx, seed, tint);
    var tex = new THREE.CanvasTexture(c);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    PHOTO_TEXTURES[key] = tex;
    if (src) {
      var img = new Image();
      img.onload = function () {
        try {
          var w = c.width,
            h = c.height,
            iw = img.naturalWidth || img.width,
            ih = img.naturalHeight || img.height,
            sc = Math.max(w / Math.max(1, iw), h / Math.max(1, ih)),
            dw = iw * sc,
            dh = ih * sc;
          ctx.clearRect(0, 0, w, h);
          ctx.save();
          ctx.filter = "contrast(1.12) saturate(1.18) brightness(.95)";
          ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          ctx.restore();
          ctx.globalCompositeOperation = "destination-in";
          var mask = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.5);
          mask.addColorStop(0, "rgba(255,255,255,1)");
          mask.addColorStop(0.58, "rgba(255,255,255,.92)");
          mask.addColorStop(0.82, "rgba(255,255,255,.34)");
          mask.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = mask;
          ctx.fillRect(0, 0, w, h);
          ctx.globalCompositeOperation = "source-over";
          tex.needsUpdate = true;
        } catch (e) {}
      };
      img.onerror = function () {
        tex.needsUpdate = true;
      };
      img.src = src;
    }
    return tex;
  }
  // subtle fallback tints by Laniakea feature type
  function galaxyTint(p) {
    var name = String(p.name || "");
    if (isCenter(p)) return "#ffd54a";
    if (/Great Attractor|Norma/.test(name)) return "#ffb36a";
    if (/Virgo|Cluster/.test(name)) return "#a9ccff";
    if (/Group/.test(name)) return "#d7c2ff";
    if (/Wall|Cloud|Filament/.test(name)) return "#9fe0d0";
    return "#d4d4e4";
  }
  function galaxyFlatten(p, seed) {
    var name = String(p.name || "");
    if (isCenter(p)) return 0.52;
    if (/Wall|Filament/.test(name)) return 0.28;
    if (/Cluster|Attractor/.test(name)) return 0.72;
    return 0.55 + 0.35 * seed;
  }
  function galaxySizeUnits(p) {
    var dMly = (Number(p.diameter_ly_est) || 0) / 1e6;
    return Math.max(0.42, Math.min(3.8, 0.62 * Math.sqrt(Math.max(0, dMly))));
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
  var Laniakea3D = RMCore.Layer.extend({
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
      this._rotX = 0.2;
      this._rotY = -0.52;
      this._dist = 76;
      this._lastUrlSync = 0;
      this._distanceGridEnabled=window.RMRouteIdentity.activeLayer('53');
      this._distanceGridForceRender=false;
      this._buildScene();
      window.rmDistanceGrid.controls(this,"Distance grid · 50 million ly / ring",false);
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
    },
    _restorePopupSoon: function () {
      var self = this;
      setTimeout(function () {
        try {
          if (self._popup || !self._container) return;
          var parts = String(location.pathname || "/").split("/").filter(Boolean);
          if ("laniakea" !== parts[0] || !parts[1]) return;
          var slug = decodeURIComponent(String(parts[1]));
          var feats = self._features();
          for (var i = 0; i < feats.length; i++) {
            var pr = feats[i].properties || {};
            if ("function" == typeof rmSpaceFeatureSlug && rmSpaceFeatureSlug("laniakea", pr) === slug) {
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
        if (typeof json_laniakea !== "undefined" && json_laniakea && json_laniakea.features)
          return json_laniakea.features;
      } catch (e) {}
      return [];
    },
    _p3: function (p) {
      if (!p) return null;
      if (!p.__rmLaniakea3dP3) p.__rmLaniakea3dP3 = featureP3(p);
      return p.__rmLaniakea3dP3;
    },
    _buildScene: function () {
      var g=this._group;
      window.rmDistanceGrid.build(this,RING_STEP_MLY*SCALE,5,{value:50,suffix:"Mly"},false);
      var glowTex=makeGlowTexture([[0,"rgba(255,255,255,1)"],[0.24,"rgba(220,232,255,.72)"],[1,"rgba(120,150,220,0)"]]);
      var catalog=(window.rmLaniakea3DCatalog&&window.rmLaniakea3DCatalog.points)||[];
      var supplemental=(window.rmLaniakea3DCatalog&&window.rmLaniakea3DCatalog.supplemental_points)||[];
      var context=(window.rmLaniakea3DCatalog&&window.rmLaniakea3DCatalog.context_points)||[];
      var contextSupplemental=(window.rmLaniakea3DCatalog&&window.rmLaniakea3DCatalog.context_supplemental_points)||[];
      var feats=this._features();
      var geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(packGalaxyRows(catalog),3));
      g.add(new THREE.Points(geo,new THREE.PointsMaterial({map:glowTex,color:0xffd477,size:0.29,sizeAttenuation:true,transparent:true,opacity:0.92,alphaTest:0.025,depthWrite:false,blending:THREE.AdditiveBlending})));
      var extraGeo=new THREE.BufferGeometry();extraGeo.setAttribute("position",new THREE.BufferAttribute(packGalaxyRows(supplemental),3));
      g.add(new THREE.Points(extraGeo,new THREE.PointsMaterial({map:glowTex,color:0xd7ad6b,size:0.24,sizeAttenuation:true,transparent:true,opacity:0.62,alphaTest:0.025,depthWrite:false,blending:THREE.AdditiveBlending})));
      var contextGeo=new THREE.BufferGeometry();contextGeo.setAttribute("position",new THREE.BufferAttribute(packGalaxyRows(context),3));
      g.add(new THREE.Points(contextGeo,new THREE.PointsMaterial({map:glowTex,color:0x829fda,size:0.25,sizeAttenuation:true,transparent:true,opacity:0.52,alphaTest:0.025,depthWrite:false,blending:THREE.AdditiveBlending})));
      var contextExtraGeo=new THREE.BufferGeometry();contextExtraGeo.setAttribute("position",new THREE.BufferAttribute(packGalaxyRows(contextSupplemental),3));
      g.add(new THREE.Points(contextExtraGeo,new THREE.PointsMaterial({map:glowTex,color:0x61769e,size:0.21,sizeAttenuation:true,transparent:true,opacity:0.38,alphaTest:0.025,depthWrite:false,blending:THREE.AdditiveBlending})));

      // Named structure markers remain separate from both galaxy samples.
      this._galaxySprites=[];
      for(var k=0;k<feats.length;k++){
        var p=feats[k].properties||{},p3=this._p3(p);if(!p3)continue;
        var name2=String(p.name||""),major=/Great Attractor|Norma Cluster|Virgo Cluster|Centaurus Cluster/.test(name2),warm2=/Great Attractor|Norma/i.test(name2);
        var core=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:warm2?0xffa45c:0xc5d9ff,transparent:true,depthWrite:false,opacity:major?0.38:0.13,blending:THREE.AdditiveBlending}));
        core.position.set(p3[0],p3[2],-p3[1]);core.__rmSize=major?0.9:0.38;core.__rmFlat=1;g.add(core);this._galaxySprites.push(core);
      }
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
          var p3 = this._p3(p);
          if (!p3) continue;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker rm-laniakea3d-marker";
          b.innerHTML =
            '<span class="rm-stars3d-tip' +
            (isCenter(p) ? " rm-stars3d-tip-sun" : "") +
            '">' +
            esc(shortName(p.name)) +
            "</span>";
          b.setAttribute("aria-label", esc(p.name));
          b.__rmP3 = p3;
          b.__rmFeature = f;
          b.__rmLz = Math.max(3, Math.min(5, Number(p.zoom) || 3));
          b.__rmOffset = [Number(p.label_dx) || 0, Number(p.label_dy) || 0];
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
                q3 = this.__rmP3 || [0, 0, 0],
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
        // Distance rings intentionally removed: Laniakea is a basin and filament network, not an orbital system.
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
      var off = el.__rmOffset || [0, 0],
        cx = (0.5 * v.x + 0.5) * w + off[0],
        cy = (0.5 * -v.y + 0.5) * hgt + off[1];
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {if(el.style.display!=="none")el.style.display="none";}
      else {
        if(el.style.display!=="")el.style.display="";
        var transform="translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";if(el.style.transform!==transform)el.style.transform=transform;
        if (fade) {
          var t = (dCam - (this._dist - 30)) / 60;
          var opacity=String(Math.max(0.4, Math.min(1, 1.05 - 0.65 * Math.max(0, Math.min(1, t)))));if(el.style.opacity!==opacity)el.style.opacity=opacity;
        }
      }
    },
    _projectMarkers: function () {
      try {
        if (!this._camera || !this._group || !this._container) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        if(!this.__rmProjectedAfterRender){this._group.updateMatrixWorld(true);this._camera.updateMatrixWorld(true);}
        // label density: lz3 always, lz4/lz5 as the camera moves in
        var i;
        for (i = 0; i < this._markers.length; i++) {
          var m = this._markers[i];
          this._projectOne(m, w, h, true);
          var tip = m.firstChild;
          if (tip && tip.style && tip.style.display!=="") tip.style.display = "";
        }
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
        function pick(k) {
          if (sp.has(k)) return sp.get(k);
          return BOOT && BOOT[k] != null ? BOOT[k] : null;
        }
        var owner = String(pick("space3d") || "");
        if (owner && owner !== "laniakea") return;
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
        sp.set("space3d", "laniakea");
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
        // world-true sizes, with a screen-size floor so dwarfs stay visible
        var minS = 0.0135 * this._dist;
        if (this._galaxySprites && (!window.rmAstroScaleChanged || window.rmAstroScaleChanged(this,'laniakea',this._galaxySprites)))
          for (var i = 0; i < this._galaxySprites.length; i++) {
            var sp = this._galaxySprites[i],
              s = Math.max(sp.__rmSize, minS * (sp.__rmSize > 0.8 ? 1 : 0.75));
            sp.scale.set(s, s * sp.__rmFlat, 1);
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
        if(window.rmCenterSpaceArrow)window.rmCenterSpaceArrow(this,feats[n],"laniakea");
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
      this._rotX = 0.2;
      this._rotY = -0.52;
      this._dist = 76;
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
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("laniakea");
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/laniakea")
          history.pushState(null, "", "/laniakea" + (qs ? "?" + qs : "") + (location.hash || ""));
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
          "function" == typeof window.rmBuildLaniakeaPopupData && (schema = window.rmBuildLaniakeaPopupData(props));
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
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("laniakea", props.name || props.title || props.ms_name || "");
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
          var slug = "function" == typeof rmSpaceFeatureSlug ? rmSpaceFeatureSlug("laniakea", props) : "";
          if (slug) {
            var path2 = "/laniakea/" + encodeURIComponent(slug);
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
        window.__rmGroups.laniakea &&
        window.map.hasLayer(window.__rmGroups.laniakea)
      );
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_laniakea_3d && window.map && window.map.hasLayer(window.layer_laniakea_3d));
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
          if ("undefined" == typeof THREE || !window.rmLaniakea3DCatalog || !window.rmLaniakea3DCatalog.points || !window.rmLaniakea3DCatalog.points.length) return;
          rmEnterUntil = 0;
          if (!window.layer_laniakea_3d) window.layer_laniakea_3d = new Laniakea3D();
          if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.enter('laniakea',BOOT);
          window.map.addLayer(window.layer_laniakea_3d);
          try {
            window.layer_laniakea_3d._syncUrl(true);
          } catch (e) {}
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if ("undefined" != typeof THREE) return boot();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(THREE_URL, boot);
      };
      var withCatalog = function () {
        if (window.rmLaniakea3DCatalog && window.rmLaniakea3DCatalog.points && window.rmLaniakea3DCatalog.points.length) return withThree();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(CF4_CATALOG_URL, function (ok) {
          if (ok && window.rmLaniakea3DCatalog && window.rmLaniakea3DCatalog.points && window.rmLaniakea3DCatalog.points.length) withThree();
          else console.error("Laniakea CF4 basin catalogue failed to load; 3D layer was not shown.");
        });
      };
      if ("function" == typeof window.rmEnsureBasemapData) window.rmEnsureBasemapData("Laniakea Supercluster", withCatalog);
      else withCatalog();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      if (window.layer_laniakea_3d && window.map && window.map.hasLayer(window.layer_laniakea_3d))
        window.map.removeLayer(window.layer_laniakea_3d);
      if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.leave('laniakea',skipUrl);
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
    window.rmLaniakea3DEnter = enter3D;
    window.rmLaniakea3DExit = exit3D;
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
      pillEl.setAttribute("aria-label", "Laniakea Supercluster view");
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
      if (window.__rmLaniakea3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if ("function" != typeof orig) { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmLaniakea3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if (
            "laniakea" === String(space || "").trim().toLowerCase() &&
            is3DActive() &&
            window.layer_laniakea_3d
          )
            return void window.layer_laniakea_3d.navFrom(id, dir);
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchZoomHome() {
    try {
      if (window.__rmLaniakea3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if ("function" != typeof orig) { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmLaniakea3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_laniakea_3d.resetHome();
            return true;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchLocate() {
    try {
      if (window.__rmLaniakea3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || "function" != typeof lc._onClick) { retryBounded(patchLocate, 400, 60); return; }
      window.__rmLaniakea3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_laniakea_3d.locateToggle();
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
      if (window.__rmLaniakea3DToolsPatched) return;
      var m = window.rmMeasureTopEnable,
        c = window.rmMeasureClearAll,
        k = window.rmCoordsTopEnable;
      if ("function" != typeof m || "function" != typeof k) { retryBounded(patchTools, 400, 60); return; }
      window.__rmLaniakea3DToolsPatched = true;
      window.rmMeasureTopEnable = function (t) {
        try {
          !t && window.layer_laniakea_3d && window.layer_laniakea_3d._measureClear();
        } catch (e) {}
        return m.apply(this, arguments);
      };
      if ("function" == typeof c)
        window.rmMeasureClearAll = function () {
          try {
            window.layer_laniakea_3d && window.layer_laniakea_3d._measureClear();
          } catch (e) {}
          return c.apply(this, arguments);
        };
      window.rmCoordsTopEnable = function (t) {
        try {
          !t && window.layer_laniakea_3d && window.layer_laniakea_3d._coordsClear();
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
