/* Universe ? Sphere View (3D). Laniakea at the origin; radii are present-day comoving distances in billion light-years. */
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



  // Skip idle GPU redraws in mostly static 3D map scenes.
  if (!window.__rm3dRenderGateInstalled) {
    window.__rm3dRenderGateInstalled = true;
    window.__rm3dUiRevision = 0;
    ['change','input','click','wheel','keydown','pointerdown','pointerup','pointercancel'].forEach(function (type) {
      document.addEventListener(type, function () { window.__rm3dUiRevision++; }, true);
    });
    document.addEventListener('pointermove', function (event) {
      if (event && event.buttons) window.__rm3dUiRevision++;
    }, true);
  }
  window.rm3dNeedsRender = window.rm3dNeedsRender || function (layer) {
    try {
      if (!layer || !layer._renderer || !layer._container) return true;
      var group = layer._group, markers = layer._markers, labels = layer._ringLabels;
      var memory = layer._renderer.info && layer._renderer.info.memory;
      var moonRange = window.__rmMoonGlobeYearRange, marsRange = window.__rmMarsGlobeYearRange;
      var moonKeys = window.__rmMoonGlobeVisibleKeys, marsKeys = window.__rmMarsGlobeVisibleKeys;
      var state = [
        window.__rm3dUiRevision || 0,
        layer._rotX, layer._rotY, layer._rotZ, layer._dist, layer._zoom, layer._sizeT,
        layer._selectedFeature || null, layer._hoverFeature || null, layer._highlightHoverKey || '',
        layer._highlightSelectedKey || '', layer._selectedMarker || null, layer._focusBody || null,
        layer._baseKey || '', layer._emptyBaseVisible, layer._isEez ? 1 : 0,
        layer._capitalsVisible ? 1 : 0, layer._popup || null,
        layer._labels && layer._labels.length || 0,
        layer._capitalLabels && layer._capitalLabels.length || 0,
        layer._iconLabels && layer._iconLabels.length || 0,
        layer._locateLatLng && layer._locateLatLng.lat, layer._locateLatLng && layer._locateLatLng.lng,
        group && group.children ? group.children.length : 0, markers || null, markers && markers.length || 0,
        labels && labels.length || 0, layer._measureLabels && layer._measureLabels.length || 0,
        layer._measurePts && layer._measurePts.length || 0, layer._pointEl || null, layer._iconMode || '',
        layer._container.clientWidth || 0, layer._container.clientHeight || 0, memory && memory.textures || 0,
        location.pathname, location.search,
        moonRange && moonRange.from, moonRange && moonRange.to, marsRange && marsRange.from, marsRange && marsRange.to,
        moonKeys ? JSON.stringify(moonKeys) : '', marsKeys ? JSON.stringify(marsKeys) : ''
      ];
      var previous = layer.__rm3dRenderState, changed = !previous || previous.length !== state.length;
      if (!changed) for (var i = 0; i < state.length; i++) if (state[i] !== previous[i]) { changed = true; break; }
      var now = Date.now();
      if (!changed && now - (layer.__rm3dLastRenderAt || 0) < 1000) return false;
      layer.__rm3dRenderState = state;
      layer.__rm3dLastRenderAt = now;
      return true;
    } catch (e) { return true; }
  };

  window.rmSpace3dAddZoom = function (scene, popup, feature) {
    // Flat scenes have their own zoom-to-object handler; never attach a 3D camera handler.
    if (!scene || scene._flat || scene._camera?.isOrthographicCamera) return false;
    try {
      var wrap = popup && popup.querySelector('.pop-wrap[data-rm-space]');
      var arrows = wrap && wrap.querySelector('.rm-pop-arrows');
      if (!scene || !popup || !wrap || !arrows) return false;
      var button = arrows.querySelector('.rm-pop-zoom-fit');
      if (!button) {
        button = document.createElement('button'); button.type = 'button'; button.className = 'rm-pop-arrow rm-pop-zoom-fit';
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.6 14.6 21 21M7.8 7.8l4.4 4.4m0-4.4-4.4 4.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
        arrows.insertBefore(button, arrows.firstChild);
      }
      button.setAttribute('aria-label', 'Zoom to object'); button.setAttribute('title', 'Zoom to object');
      if (button.__rmSpace3dZoomBound) return true;
      button.__rmSpace3dZoomBound = true;
      button.addEventListener('pointerdown', function (event) { event.stopPropagation(); });
      function fit() {
        if (scene._flat || scene._camera?.isOrthographicCamera || scene._popup !== popup || !scene._container || !scene._camera) return;
        var key = String(wrap.getAttribute('data-rm-space') || '').toLowerCase();
        if (key === 'earth') return;
        var cr = scene._container.getBoundingClientRect(), pr = popup.getBoundingClientRect();
        if (!cr.width || !cr.height) return;
        var left = 16, top = 58, right = 16, bottom = 16;
        if (pr.width && pr.right >= cr.right - 8 && pr.left > cr.left + cr.width * .45) right += Math.min(cr.width * .58, cr.right - pr.left + 18);
        else if (pr.height && pr.bottom >= cr.bottom - 8 && pr.top > cr.top + cr.height * .35) bottom += Math.min(cr.height * .72, cr.bottom - pr.top + 18);
        var mobileArea=window.rmMobileFitArea && window.rmMobileFitArea(scene._container,popup);
        if(mobileArea){left=mobileArea.left;top=mobileArea.top;right=mobileArea.right;bottom=mobileArea.bottom;}
        var usableW = mobileArea ? mobileArea.width : Math.max(40, cr.width - left - right), usableH = mobileArea ? mobileArea.height : Math.max(40, cr.height - top - bottom);
        var usableCx = left + usableW / 2, usableCy = top + usableH / 2;
        var props = feature && (feature.properties || feature.feature && feature.feature.properties) || {};
        var radius, point, len, vector;
        if (key === 'solar' && feature && feature.v && typeof scene._setFocusBody === 'function') {
          scene._setFocusBody(feature, false);
          var bodyRadius = Number(feature.__mesh && feature.__mesh.cur) || 0.01;
          var fraction = Math.max(.18, Math.min(.72, .72 * usableH / cr.height));
          var tangent = Math.tan((scene._camera.fov || 45) * Math.PI / 360);
          scene._dist = bodyRadius + bodyRadius / Math.max(.05, fraction * tangent);
        } else if ((key === 'moon' || key === 'mars') && typeof scene._featureCenter === 'function') {
          var center = scene._featureCenter(feature);
          var lat = Number(center && center.lat), lng = Number(center && center.lng);
          if (!isFinite(lat) || !isFinite(lng)) return;
          scene._rotY = -lng * Math.PI / 180;
          scene._rotX = Math.max(-1.35, Math.min(1.35, lat * Math.PI / 180));
          scene._zoom = Math.min(Number(scene._zoom) || 3.1, 1.9);
        } else {
          try { point = typeof scene._p3 === 'function' ? scene._p3(feature) : null; } catch (_eP3) {}
          if ((!point || point.length < 3) && key === 'laniakea' && typeof scene._p3 === 'function' && props !== feature) {
            try { point = scene._p3(props); } catch (_eLaniakeaP3) {}
          }
          if (!point) point = props.p3;
          if (!point || point.length < 3) return;
          vector = new THREE.Vector3(Number(point[0]) || 0, Number(point[2]) || 0, -(Number(point[1]) || 0));
          len = vector.length();
          if (len > .0001) {
            scene._rotY = -Math.atan2(vector.x, vector.z);
            scene._rotX = Math.max(-1.45, Math.min(1.45, Math.asin(vector.y / len)));
          }
          radius = 1;
          if (key === 'localgroup') radius = Math.max(.34, 7 * Math.sqrt(Math.max(0, Number(props.diameter_ly_est) / 1e6 || 0)));
          else if (key === 'laniakea') radius = Math.max(.42, Math.min(3.8, .62 * Math.sqrt(Math.max(0, Number(props.diameter_ly_est) / 1e6 || 0))));
          else if (key === 'universe') radius = 2;
          var minDist = key === 'universe' ? 25 : key === 'milkyway' ? 600 / Math.pow(2, 19) : 15;
          var maxDist = key === 'universe' ? 300 : 200;
          var desired = (len || 0) + Math.max(.6, radius / Math.max(.08, Math.tan((scene._camera.fov || 45) * Math.PI / 360) * .72) + radius);
          scene._dist = Math.max(minDist, Math.min(maxDist, desired));
        }
        if (scene._group) { scene._group.rotation.x = scene._rotX || 0; scene._group.rotation.y = scene._rotY || 0; scene._group.updateMatrixWorld(true); }
        if (key === 'solar' && scene._focusBody) {
          scene._focusWorld.copy(scene._focusBody.v).applyMatrix4(scene._group.matrixWorld);
          scene._camera.position.set(scene._focusWorld.x, scene._focusWorld.y, scene._focusWorld.z + scene._dist);
          scene._camera.lookAt(scene._focusWorld);
        } else {
          scene._camera.position.set(0, 0, key === 'moon' || key === 'mars' ? scene._zoom : scene._dist);
          scene._camera.lookAt(0, 0, 0);
        }
        if (scene._camera.setViewOffset) scene._camera.setViewOffset(cr.width, cr.height, cr.width / 2 - usableCx, cr.height / 2 - usableCy, cr.width, cr.height);
        scene._camera.updateProjectionMatrix(); scene._camera.updateMatrixWorld(true);
        if (typeof scene._syncUrl === 'function') scene._syncUrl(true);
        if (typeof scene._projectMarkers === 'function') scene._projectMarkers();
        if (scene._renderer && scene._scene) { try { scene._renderer.render(scene._scene, scene._camera); } catch (_eRender) {} }
        if (!popup.__rmSpace3dOffsetObserver && typeof MutationObserver === 'function') {
          popup.__rmSpace3dOffsetObserver = new MutationObserver(function () {
            if (popup.isConnected) return;
            if (scene._camera && scene._camera.clearViewOffset) { scene._camera.clearViewOffset(); scene._camera.updateProjectionMatrix(); }
            popup.__rmSpace3dOffsetObserver.disconnect(); popup.__rmSpace3dOffsetObserver = null;
          });
          popup.__rmSpace3dOffsetObserver.observe(scene._container, { childList: true });
        }
      }
      button.addEventListener('click', function (event) {
        event.preventDefault(); event.stopPropagation();
        if (scene._popup !== popup) return;
        var toggle = window.innerWidth <= 790 && popup.classList.contains('rm-mobile-detail-sheet-expanded') && popup.querySelector('.rm-mobile-sheet-toggle');
        if (toggle) { toggle.click(); requestAnimationFrame(fit); } else fit();
      });
      return true;
    } catch (_eSpace3dZoom) { return false; }
  };

  function retryBounded(fn, delay, limit) {
    fn.__rmRetryCount = (fn.__rmRetryCount || 0) + 1;
    if (fn.__rmRetryCount <= (limit || 60)) setTimeout(fn, delay);
  }
  if (window.__rmUniverse3DInstalled) return;
  window.__rmUniverse3DInstalled = true;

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

  var SHORT_NAMES = {};
  var CZ_NAMES = {
    "Laniakea Supercluster": "Nadkupa Laniakea",
    "Saraswati Supercluster": "Nadkupa Sarasvatí",
    "Shapley Supercluster": "Nadkupa Shapley",
    "Sloan Great Wall": "Velká zeď Sloan",
    "Coma Supercluster": "Nadkupa Coma",
    "Perseus–Pisces Supercluster": "Nadkupa Perseus–Pisces",
    "BOSS Great Wall": "Velká zeď BOSS",
    "Hyperion Proto-supercluster": "Protokupa Hyperion",
    "Giant Arc": "Obří oblouk",
    "Big Ring": "Velký kruh",
    "Huge-LQG": "Obří skupina kvasarů",
    "Hercules–Corona Borealis Great Wall": "Velká zeď Herkula a Severní koruny",
    "Eridanus Supervoid": "Nadprázdnota Eridanus",
    "Spiderweb Protocluster": "Pavoučí síť",
    "SSA22 Protocluster": "SSA22",
    "GN20 Protocluster": "GN20",
    "SPT2349–56 Protocluster": "SPT2349–56",
    "TN J1338–1942 Protocluster": "TN J1338–1942",
    "Bullet Cluster": "Kupa Střela",
    "Phoenix Cluster": "Kupa Fénix",
    "Pandora Cluster": "Kupa Pandora",
    "Cosmic Horseshoe": "Kosmická podkova",
    "Molten Ring": "Roztavený prstenec",
    "Question Mark Galaxy": "Galaxie – otazník",
    "Sunburst Arc": "Sluneční oblouk",
    "Cosmic Gems Arc": "Oblouk drahokamů",
    "Firefly Sparkle": "Jiskřivá světluška",
    "Einstein Cross": "Einsteinův kříž",
    "Observable limit (CMB)": "Hranice pozorovatelného vesmíru (CMB)"
  };
  function shortName(name) {
    name = String(name || "");
    try {
      if (window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname) && CZ_NAMES[name]) return CZ_NAMES[name];
    } catch (e) {}
    if (SHORT_NAMES[name]) return SHORT_NAMES[name];
    return name
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\s+A\+B(\+C)?$/i, "")
      .trim();
  }

  function objectColor(type) {
    var t = String(type || "").toLowerCase();
    if (t.indexOf("quasar") !== -1) return "#c7b4df";
    if (t.indexOf("cluster") !== -1) return "#9dcbd2";
    if (t.indexOf("star") !== -1) return "#e5ce8f";
    if (t.indexOf("galaxy") !== -1) return "#b8c8e7";
    return "#dfe8ff";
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

  // The volume shader supports a camera inside the sphere (radius 46.5).
  // Use one zoom range for touch, wheel, direct links and object fit.
  function clampUniverseDistance(d) { return Math.max(25, Math.min(300, d)); }
  function distToZ(d) {
    return Math.round(10 * Math.log2(1100 / Math.max(1, d))) / 10;
  }
  function zToDist(z) {
    z = Number(z);
    if (!isFinite(z)) return 125;
    return clampUniverseDistance(1100 / Math.pow(2, z));
  }

  // Immutable CPU volume, rebuilt only once per document. New GPU texture per scene.
  var universeVolumeVoxels=null;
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
  var Universe3D = RMCore.Layer.extend({
    onAdd: function (map) {
      this._map = map;
      this._container = RMCore.DomUtil.create("div", "rm-stars3d-layer rm-universe-scene");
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
      this._camera = this._flat ? new THREE.OrthographicCamera(-1,1,1,-1,0.1,1000) : new THREE.PerspectiveCamera(45, 1, 0.5, 900);
      this._group = new THREE.Group();
      this._scene.add(this._group);
      this._rotX = 0.45;
      this._rotY = 0;
      this._dist = 125;
      this._lastUrlSync = 0;
      this._distanceGridEnabled=window.RMRouteIdentity.activeLayer('53');
      this._distanceGridForceRender=false;
      this._buildScene();
      if(!this._flat)window.rmDistanceGrid.controls(this,"Distance grid · 10 billion ly / ring",false);
      this._readUrlState();
      this._drag = null;
      this._dragMoved = false;
      this._touchPointers = Object.create(null);
      this._pinchZoom = null;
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
          if ((self._spaceKey||"universe") !== parts[0] || !parts[1]) return;
          var slug = decodeURIComponent(String(parts[1]));
          var feats = self._features();
          for (var i = 0; i < feats.length; i++) {
            var pr = feats[i].properties || {};
            if ("function" == typeof rmSpaceFeatureSlug && rmSpaceFeatureSlug(self._spaceKey||"universe", pr) === slug) {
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
      // Flat subclasses already dispose their scene resources before this hook.
      if(this._flat)try{this._renderer&&this._renderer.dispose();}catch(e){}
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
      if(!this._flat)window.rmReleaseAstroScene?.(this);
      this._container = null;
    },
    _features: function () {
      try {
        if (typeof json_universe !== "undefined" && json_universe && json_universe.features) return json_universe.features;
      } catch (e) {}
      return [];
    },
    _buildScene: function () {
      var g = this._group;
      window.rmDistanceGrid.build(this,10,4,{value:10,suffix:"Gly"},false);
      // Keep the scene clear outside the observable-universe sphere.
      var rnd = (function () {
        var s = 42;
        return function () {
          s = (1103515245 * s + 12345) % 2147483648;
          return s / 2147483648;
        };
      })();
      // Fine volumetric cosmic web: ~5x more warped Voronoi cells in a higher-resolution 3D density texture.
      (function (layer) {
        if (!layer._renderer.capabilities.isWebGL2 || !THREE.DataTexture3D) return;
        var radius = 46.5, grid = 144, cellSize = 10.2, cellMin = -7, cellSide = 14;
        var voxels=universeVolumeVoxels;
        if(!voxels){
        voxels = new Uint8Array(grid * grid * grid * 4);
        var seedGrid = new Float32Array(cellSide * cellSide * cellSide * 3);
        var seedIndex = 0;
        for (var cz = 0; cz < cellSide; cz++) {
          for (var cy = 0; cy < cellSide; cy++) {
            for (var cx = 0; cx < cellSide; cx++, seedIndex += 3) {
              seedGrid[seedIndex] = (cx + cellMin + 0.12 + 0.76 * rnd()) * cellSize;
              seedGrid[seedIndex + 1] = (cy + cellMin + 0.12 + 0.76 * rnd()) * cellSize;
              seedGrid[seedIndex + 2] = (cz + cellMin + 0.12 + 0.76 * rnd()) * cellSize;
            }
          }
        }
        // Precalculate the separable warp terms (same arithmetic and seed).
        // Avoid millions of repeated nested sine evaluations at first entry.
        var coord=new Float64Array(grid),sin29=new Float64Array(grid),sin28=new Float64Array(grid),sin30=new Float64Array(grid),grainY=new Float64Array(grid),grainZ=new Float64Array(grid);
        var warpX=new Float64Array(grid*grid),warpY=new Float64Array(grid*grid),warpZ=new Float64Array(grid*grid);
        for(var a=0;a<grid;a++){var c0=coord[a]=((a+.5)/grid*2-1)*radius;sin29[a]=Math.sin(c0*.29);sin28[a]=Math.sin(c0*.28);sin30[a]=Math.sin(c0*.3);grainY[a]=Math.sin(c0*.23);grainZ[a]=Math.sin(c0*.27);}
        for(var a=0;a<grid;a++)for(var b=0;b<grid;b++){
          warpX[a*grid+b]=2.1*Math.sin(coord[a]*.15+Math.sin(coord[b]*.1));
          warpY[a*grid+b]=2.1*Math.sin(coord[a]*.145+Math.sin(coord[b]*.105));
          warpZ[a*grid+b]=2.1*Math.sin(coord[a]*.155+Math.sin(coord[b]*.095));
        }
        var index = 0;
        for (var gz = 0; gz < grid; gz++) {
          var z=coord[gz];
          for (var gy = 0; gy < grid; gy++) {
            var y=coord[gy],xWarp=warpX[gy*grid+gz];
            for (var gx = 0; gx < grid; gx++, index++) {
              var x=coord[gx];
              if (x * x + y * y + z * z > radius * radius) continue;
              var wx=x+xWarp+sin29[gz];
              var wy=y+warpY[gz*grid+gx]+sin28[gx];
              var wz=z+warpZ[gx*grid+gy]+sin30[gy];
              var baseX = Math.floor(wx / cellSize), baseY = Math.floor(wy / cellSize), baseZ = Math.floor(wz / cellSize);
              var d1 = 1e9, d2 = 1e9, d3 = 1e9, d4 = 1e9;
              for (var oz = -1; oz <= 1; oz++) {
                var iz = baseZ + oz - cellMin;
                if (iz < 0 || iz >= cellSide) continue;
                for (var oy = -1; oy <= 1; oy++) {
                  var iy = baseY + oy - cellMin;
                  if (iy < 0 || iy >= cellSide) continue;
                  for (var ox = -1; ox <= 1; ox++) {
                    var ix = baseX + ox - cellMin;
                    if (ix < 0 || ix >= cellSide) continue;
                    var si = ((iz * cellSide + iy) * cellSide + ix) * 3;
                    var dx = wx - seedGrid[si], dy = wy - seedGrid[si + 1], dz = wz - seedGrid[si + 2];
                    var dd = dx * dx + dy * dy + dz * dz;
                    if (dd < d1) { d4 = d3; d3 = d2; d2 = d1; d1 = dd; }
                    else if (dd < d2) { d4 = d3; d3 = d2; d2 = dd; }
                    else if (dd < d3) { d4 = d3; d3 = dd; }
                    else if (dd < d4) d4 = dd;
                  }
                }
              }
              d1 = Math.sqrt(d1); d2 = Math.sqrt(d2); d3 = Math.sqrt(d3); d4 = Math.sqrt(d4);
              var gap12 = d2 - d1, gap23 = d3 - d2, gap34 = d4 - d3;
              var wall = Math.exp(-(gap12 * gap12) / 0.22);
              var filament = Math.exp(-(gap12 * gap12 + gap23 * gap23) / 0.22);
              var node = Math.exp(-(gap12 * gap12 + gap23 * gap23 + gap34 * gap34) / 0.26);
              var grain = 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(x * 0.39 + grainY[gy] + grainZ[gz]));
              var vi = index * 4;
              voxels[vi] = Math.round(255 * wall * grain);
              voxels[vi + 1] = Math.round(255 * filament * grain);
              voxels[vi + 2] = Math.round(255 * node * grain);
              voxels[vi + 3] = 255;
            }
          }
        }
        universeVolumeVoxels=voxels;
        }
        var volumeTex = new THREE.DataTexture3D(voxels, grid, grid, grid);
        volumeTex.format = THREE.RGBAFormat;
        volumeTex.type = THREE.UnsignedByteType;
        volumeTex.minFilter = THREE.LinearFilter;
        volumeTex.magFilter = THREE.LinearFilter;
        volumeTex.wrapS = volumeTex.wrapT = volumeTex.wrapR = THREE.ClampToEdgeWrapping;
        volumeTex.unpackAlignment = 1;
        volumeTex.needsUpdate = true;
        var cameraObject = new THREE.Vector3(0, 0, 125);
        var volumeMaterial = new THREE.RawShaderMaterial({
          glslVersion: THREE.GLSL3,
          uniforms: {
            uVolume: { value: volumeTex },
            uCameraObject: { value: cameraObject },
            uRadius: { value: radius }
          },
          vertexShader: [
            'in vec3 position;',
            'uniform mat4 modelViewMatrix;',
            'uniform mat4 projectionMatrix;',
            'out vec3 vObjectPosition;',
            'void main() {',
            '  vObjectPosition = position;',
            '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
            '}'
          ].join('\n'),
          fragmentShader: [
            'precision highp float;',
            'precision highp sampler3D;',
            'uniform sampler3D uVolume;',
            'uniform vec3 uCameraObject;',
            'uniform float uRadius;',
            'in vec3 vObjectPosition;',
            'out vec4 outColor;',
            'void main() {',
            '  vec3 ro = uCameraObject;',
            '  vec3 rd = normalize(vObjectPosition - ro);',
            '  float b = dot(ro, rd);',
            '  float c = dot(ro, ro) - uRadius * uRadius;',
            '  float h = b * b - c;',
            '  if (h <= 0.0) discard;',
            '  h = sqrt(h);',
            '  float t0 = max(0.0, -b - h);',
            '  float t1 = -b + h;',
            '  float stepLen = (t1 - t0) / 120.0;',
            '  vec3 pos = ro + rd * (t0 + 0.5 * stepLen);',
            '  vec4 acc = vec4(0.0);',
            '  for (int ri = 0; ri < 120; ri++) {',
            '    vec3 uvw = pos / (2.0 * uRadius) + 0.5;',
            '    vec4 field = texture(uVolume, uvw);',
            '    float wall = pow(field.r, 3.0);',
            '    float filament = pow(field.g, 1.6);',
            '    float node = pow(field.b, 0.9);',
            '    float density = wall * 0.003 + filament * 1.1 + node * 1.45;',
            '    float center = 1.0 - clamp(length(pos) / uRadius, 0.0, 1.0);',
            '    density *= 1.0 + 2.0 * center * center;',
            '    float a = (1.0 - exp(-density * 0.16)) * (1.0 - acc.a);',
            '    vec3 faint = vec3(0.1, 0.18, 0.3);',
            '    vec3 web = vec3(0.68, 0.78, 0.88);',
            '    vec3 knot = vec3(1.0, 0.94, 0.8);',
            '    vec3 sampleColor = mix(faint, web, clamp(filament * 1.35, 0.0, 1.0));',
            '    sampleColor = mix(sampleColor, knot, clamp(node * 1.45, 0.0, 1.0));',
            '    acc.rgb += sampleColor * a;',
            '    acc.a += a;',
            '    if (acc.a > 0.94) break;',
            '    pos += rd * stepLen;',
            '  }',
            '  if (acc.a < 0.012) discard;',
            '  outColor = vec4(acc.rgb, acc.a * 0.92);',
            '}'
          ].join('\n'),
          side: THREE.BackSide,
          transparent: true,
          depthTest: true,
          depthWrite: false,
          blending: THREE.NormalBlending
        });
        var volumeMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), volumeMaterial);
        volumeMesh.renderOrder = -2;
        g.add(volumeMesh);
        layer._volumeTexture = volumeTex;
        layer._volumeMaterial = volumeMaterial;
        layer._volumeCameraObject = cameraObject;
        layer._volumeInverse = new THREE.Matrix4();
      })(this);
      // Observable objects
      var starTex = makeGlowTexture("rgba(255,255,255,1)", "rgba(255,255,255,0.55)");
      var feats = this._features();
      this._starSprites = [];
      for (var k = 0; k < feats.length; k++) {
        var p = feats[k].properties || {};
        if (!p.p3) continue;
        var e = Number(p.p3[0]) || 0,
          n = Number(p.p3[1]) || 0,
          h = Number(p.p3[2]) || 0;
        var x = e,
          y = h,
          z = -n;
        var isSun = String(p.name || "").toLowerCase().indexOf("laniakea") !== -1;
        if (!isSun) {

          var m = new THREE.SpriteMaterial({
            map: starTex,
            color: new THREE.Color(objectColor(p.type)),
            transparent: true,
            depthWrite: false,
          });
          var sp = new THREE.Sprite(m);
          sp.position.set(x, y, z);
          sp.scale.set(1.5, 1.5, 1);
          g.add(sp);
          this._starSprites.push(sp);
        }
      }
      // Laniakea at the origin
      var sunGlow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: makeGlowTexture("rgba(255,232,80,1)", "rgba(255,205,70,0.5)"),
          transparent: true,
          depthWrite: false,
        }),
      );
      sunGlow.scale.set(5.5, 5.5, 1);
      g.add(sunGlow);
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
          if (!p.p3 && !self._flat) continue;
          var isSun = String(p.name || "").toLowerCase().indexOf("laniakea") !== -1;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker";
          b.innerHTML =
            '<span class="rm-stars3d-tip' + (isSun ? " rm-stars3d-tip-sun" : "") + '">' + esc(shortName(p.name)) + "</span>";
          b.setAttribute("aria-label", esc(p.name));
          b.__rmP3 = self._flat ? self._flatP3(f) : p.p3;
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
                q3 = self._flat ? self._flatP3(this.__rmFeature) : fp.p3 || [0, 0, 0],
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
      var dCam = fade&&!this._flat ? v.distanceTo(this._camera.position) : 0;
      v.project(this._camera);
      var cx = (0.5 * v.x + 0.5) * w,
        cy = (0.5 * -v.y + 0.5) * hgt;
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {if(el.style.display!=="none")el.style.display="none";}
      else {
        if(el.style.display!=="")el.style.display="";
        var transform="translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";if(el.style.transform!==transform)el.style.transform=transform;
        if (fade && !this._flat) {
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
        if (ev.pointerType === "touch") {
          var id = String(ev.pointerId);
          self._touchPointers[id] = { x: ev.clientX, y: ev.clientY };
          try { if (self._container.setPointerCapture) self._container.setPointerCapture(ev.pointerId); } catch (_captureError) {}
          var ids = Object.keys(self._touchPointers);
          if (ids.length >= 2) {
            var a = self._touchPointers[ids[0]], b = self._touchPointers[ids[1]],
              distance = Math.hypot(b.x - a.x, b.y - a.y);
            self._pinchZoom = { ids: [ids[0], ids[1]], startDistance: Math.max(1, distance), startDist: self._dist };
            self._drag = null;
            self._dragMoved = true;
            ev.preventDefault();
            return;
          }
          self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY, pointerId: ev.pointerId };
        } else {
          self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY, pointerId: ev.pointerId };
        }
        self._dragMoved = false;
        ev.preventDefault();
      };
      this._onMove = function (ev) {
        if (ev.pointerType === "touch") {
          var id = String(ev.pointerId);
          if (!Object.prototype.hasOwnProperty.call(self._touchPointers, id)) return;
          self._touchPointers[id] = { x: ev.clientX, y: ev.clientY };
          if (self._pinchZoom) {
            var a = self._touchPointers[self._pinchZoom.ids[0]], b = self._touchPointers[self._pinchZoom.ids[1]];
            if (!a || !b) return;
            var distance = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
            self._dist = clampUniverseDistance(self._pinchZoom.startDist * (self._pinchZoom.startDistance / distance));
            self._dragMoved = true;
            self._syncUrl(false);
            ev.preventDefault();
            return;
          }
          if (!self._drag || self._drag.pointerId !== ev.pointerId) return;
        } else if (!self._drag || self._drag.pointerId !== ev.pointerId) return;
        if (Math.abs(ev.clientX - self._drag.x) + Math.abs(ev.clientY - self._drag.y) > 4) self._dragMoved = true;
        self._rotY = self._drag.ry + 0.006 * (ev.clientX - self._drag.x);
        self._rotX = Math.max(-1.45, Math.min(1.45, self._drag.rx + 0.006 * (ev.clientY - self._drag.y)));
        self._syncUrl(false);
      };
      this._onUp = function (ev) {
        var isTouch = !!(ev && ev.pointerType === "touch"),
          isCancel = !!(ev && ev.type === "pointercancel");
        if (isTouch) {
          var id = String(ev.pointerId), tracked = Object.prototype.hasOwnProperty.call(self._touchPointers, id),
            wasPinching = !!self._pinchZoom;
          if (tracked) delete self._touchPointers[id];
          if (wasPinching) {
            self._pinchZoom = null;
            self._drag = null;
            self._dragMoved = true;
            var remainingIds = Object.keys(self._touchPointers);
            if (!isCancel && remainingIds.length === 1) {
              var remainingId = remainingIds[0], point = self._touchPointers[remainingId];
              self._drag = { x: point.x, y: point.y, rx: self._rotX, ry: self._rotY, pointerId: Number(remainingId) };
            }
            self._syncUrl(true);
            return;
          }
          if (!tracked) return;
          if (isCancel) {
            if (self._drag && self._drag.pointerId === ev.pointerId) self._drag = null;
            self._dragMoved = true;
            self._syncUrl(true);
            return;
          }
        }
        var startedHere = !!self._drag && (!ev || self._drag.pointerId === ev.pointerId);
        if (self._drag && startedHere) self._syncUrl(true);
        if (startedHere) self._drag = null;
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
        self._dist = clampUniverseDistance(self._dist * (ev.deltaY > 0 ? 1.12 : 1 / 1.12));
        self._syncUrl(false);
        ev.preventDefault();
      };
      this._container.addEventListener("pointerdown", this._onDown);
      window.addEventListener("pointermove", this._onMove);
      window.addEventListener("pointerup", this._onUp);
      window.addEventListener("pointercancel", this._onUp);
      this._container.addEventListener("wheel", this._onWheel, { passive: false });
    },
    _unbindEvents: function () {
      if (!this._container) return;
      this._container.removeEventListener("pointerdown", this._onDown);
      window.removeEventListener("pointermove", this._onMove);
      window.removeEventListener("pointerup", this._onUp);
      window.removeEventListener("pointercancel", this._onUp);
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
        if (this._volumeMaterial && this._volumeCameraObject && this._volumeInverse) {
          this._group.updateMatrixWorld(true);
          this._volumeInverse.copy(this._group.matrixWorld).invert();
          this._volumeCameraObject.copy(this._camera.position).applyMatrix4(this._volumeInverse);
        }
        var sc = Math.max(0.6, this._dist / 55);
        if (this._starSprites && (!window.rmAstroScaleChanged || window.rmAstroScaleChanged(this,'universe',this._starSprites)))
          for (var i = 0; i < this._starSprites.length; i++) this._starSprites[i].scale.set(1.5 * sc, 1.5 * sc, 1);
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
          if(!this._flat)window.rmDisposeAstroObject?.(this._measureLine);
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
          if(!this._flat)window.rmDisposeAstroObject?.(this._measureLine);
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
        if (!skipUrl) {this._coordsSyncUrl(v, note);window.rmFocusPointNote?.(pop);}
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
            if (p.length() > 46.5) p = null;
          }
        }
        if (!p) {
          // ray misses the disk — take the ray's closest point to the Sun
          var t2 = Math.max(0, -o.dot(d));
          p = o.clone().add(d.clone().multiplyScalar(t2));
          var len2 = p.length();
          if (len2 > 46.5) p.multiplyScalar(46.5 / Math.max(1e-6, len2));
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
        if(window.rmCenterSpaceArrow)window.rmCenterSpaceArrow(this,feats[n],"universe");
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
          marker.classList && marker.classList.toggle("rm-globe-selected", active);
          marker.style.zIndex = active ? "3000" : "";

        }
      } catch (e) {}
    },
    _closePopup: function () {
      if(this._universePopupObserver){this._universePopupObserver.disconnect();this._universePopupObserver=null;}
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
      this._dist = 125;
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
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle((this._spaceKey || "universe"));
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = "function" == typeof rmQsWithLb ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/"+(this._spaceKey||"universe"))
          history.pushState(null, "", "/"+(this._spaceKey||"universe") + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    _positionPopup: function (el, x, y) {
      if(window.rmUniversePopupLayout && window.rmUniversePopupLayout(this,el))return;
      try {
        if (!el || !this._container) return;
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
          if(this._popupBuilder) schema=this._popupBuilder(props);
          else if(typeof window.rmBuildUniversePopupData === 'function') schema = window.rmBuildUniversePopupData(props);
          else if(typeof rmSpacePopupSchema === 'function') schema = rmSpacePopupSchema(props, "universe");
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
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle((this._spaceKey || "universe"), props.name || props.title || props.ms_name || "");
        if (props.name === "Quipu" && window.rmOpenQuipuDetail) {
          var explore = document.createElement("button");
          explore.type = "button"; explore.className = "rm-quipu-explore";
          explore.textContent = "Explore Quipu · 68 galaxy clusters";
          explore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenQuipuDetail(explore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(explore);
        }
        if (props.name === "Hyperion Proto-supercluster" && window.rmOpenHyperionDetail) {
          var hyperionExplore = document.createElement("button");
          hyperionExplore.type = "button"; hyperionExplore.className = "rm-quipu-explore";
          hyperionExplore.textContent = "Explore Hyperion · 196 galaxies";
          hyperionExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenHyperionDetail(hyperionExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(hyperionExplore);
        }
        if (props.name === "Saraswati Supercluster" && window.rmOpenSaraswatiDetail) {
          var saraswatiExplore = document.createElement("button");
          saraswatiExplore.type = "button"; saraswatiExplore.className = "rm-quipu-explore";
          saraswatiExplore.textContent = "Explore Saraswati · 48 WHL clusters";
          saraswatiExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenSaraswatiDetail(saraswatiExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(saraswatiExplore);
        }
        if (props.name === "Shapley Supercluster" && window.rmOpenShapleyDetail) {
          var shapleyExplore = document.createElement("button");
          shapleyExplore.type = "button"; shapleyExplore.className = "rm-quipu-explore";
          shapleyExplore.textContent = "Explore Shapley · 10,702 galaxies";
          shapleyExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenShapleyDetail(shapleyExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(shapleyExplore);
        }
        if (props.name === "Sloan Great Wall" && window.rmOpenSloanDetail) {
          var sloanExplore = document.createElement("button");
          sloanExplore.type = "button"; sloanExplore.className = "rm-quipu-explore";
          sloanExplore.textContent = "Explore Sloan Wall · 26,779 galaxies";
          sloanExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenSloanDetail(sloanExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(sloanExplore);
        }
        if (props.name === "Coma Supercluster" && window.rmOpenComaDetail) {
          var comaExplore = document.createElement("button");
          comaExplore.type = "button"; comaExplore.className = "rm-quipu-explore";
          comaExplore.textContent = "Explore Coma · 3,952 SDSS galaxies";
          comaExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenComaDetail(comaExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(comaExplore);
        }
        if (props.name === "Perseus–Pisces Supercluster" && window.rmOpenPerseusPiscesDetail) {
          var ppExplore = document.createElement("button");
          ppExplore.type = "button"; ppExplore.className = "rm-quipu-explore";
          ppExplore.textContent = "Explore Perseus–Pisces · 5,836 2MRS galaxies";
          ppExplore.addEventListener("click", function(e) { e.preventDefault(); e.stopPropagation(); window.rmOpenPerseusPiscesDetail(ppExplore); });
          (pop.querySelector(".pop-wrap") || pop).appendChild(ppExplore);
        }

        var universeCatalogs={"Laniakea Supercluster":["laniakea","7,453 catalogue galaxies + 173 named places"],
          "BOSS Great Wall":["boss-great-wall","11,517 BOSS spectra"],"Spiderweb Protocluster":["spiderweb","103 literature objects"],"SSA22 Protocluster":["ssa22","350 spectra · z=3.06–3.12"],"GN20 Protocluster":["gn20","27 NED redshifts"],"SPT2349–56 Protocluster":["spt2349-56","30 NED redshifts"],"TN J1338–1942 Protocluster":["tn-j1338-1942","36 NED redshifts"],"Bullet Cluster":["bullet-cluster","441 NED redshifts"],"El Gordo":["el-gordo","78 NED redshifts"],"Phoenix Cluster":["phoenix-cluster","29 NED redshifts"],"Giant Arc":["giant-arc","123 DR16 Mg II field absorbers"],"Big Ring":["big-ring","51 published Mg II absorbers"],"Huge-LQG":["huge-lqg","73 SDSS quasars"],"Hercules–Corona Borealis Great Wall":["hcb-great-wall","51 GRBs · 1.6 < z < 2.1"],"Eridanus Supervoid":["eridanus-supervoid","134 2MPZ galaxies · 1.5° field"]
        };
        if (universeCatalogs[props.name] && window.rmOpenUniverseCatalogDetail) {
          var catalogMeta=universeCatalogs[props.name], catalogKey=catalogMeta[0], catalogExplore=document.createElement("button");
          catalogExplore.type="button"; catalogExplore.className="rm-quipu-explore";
          catalogExplore.textContent="Explore · "+catalogMeta[1];
          catalogExplore.addEventListener("click",function(e){e.preventDefault();e.stopPropagation();window.rmOpenUniverseCatalogDetail(catalogKey,catalogExplore);});
          (pop.querySelector(".pop-wrap")||pop).appendChild(catalogExplore);
        }
        try {
          var p3 = this._flat ? this._flatP3(f) : props.p3 || [0, 0, 0],
            vx = Number(p3[0]) || 0,
            vy = Number(p3[2]) || 0,
            vz = -(Number(p3[1]) || 0),
            len = Math.sqrt(vx * vx + vy * vy + vz * vz);
          if (this._flat) this._updateFlatCamera();
          else {
          this._group.rotation.x = this._rotX;
          this._group.rotation.y = this._rotY;
          this._group.updateMatrixWorld(true);
          this._camera.position.set(0, 0, this._dist);
          this._camera.lookAt(0, 0, 0);
          this._camera.updateMatrixWorld(true);
          }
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
        try { if (!this._flat && window.rmSpace3dAddZoom) window.rmSpace3dAddZoom(this, pop, f); } catch (e) {}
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
          var slug = "function" == typeof rmSpaceFeatureSlug ? rmSpaceFeatureSlug(this._spaceKey||"universe", props) : "";
          if (slug) {
            var path2 = "/"+(this._spaceKey||"universe")+"/" + encodeURIComponent(slug);
            var sp2 = new URLSearchParams(location.search || "");
            if(this._flat){if(!this._flatKeepFilters)window.RMRouteIdentity.setLayer(sp2,"2",false);}else window.RMRouteIdentity.setLayer(sp2,"2",true);
            var qs2 = "function" == typeof rmQsWithLb ? rmQsWithLb(sp2) : sp2.toString();
            var url2 = path2 + (qs2 ? "?" + qs2 : "") + (location.hash || "");
            if (location.pathname === path2) history.replaceState(null, "", url2);
            else history.pushState(null, "", url2);
          }
        } catch (e) {}
      } catch (e) {}
    },
  });

  // Mobile feature details use a fixed sheet without shifting the scene view.
  window.rmUniversePopupLayout = function(scene,pop) {
    if(!pop || !scene._container || !scene._activeFeature || pop.classList.contains('rm-stars3d-coords'))return false;
    var w=scene._container.clientWidth,h=scene._container.clientHeight;
    if(!pop.__rmUniverseLayoutObserved){
      pop.__rmUniverseLayoutObserved=true;
      if(scene._universePopupObserver)scene._universePopupObserver.disconnect();
      scene._universePopupObserver=new ResizeObserver(function(){
        if(scene._popup===pop && pop.isConnected)requestAnimationFrame(function(){if(scene._popup===pop && scene._container)scene._positionPopup(pop,0,0);});
      });
      scene._universePopupObserver.observe(pop);
    }
    var layout=window.rmCompactPopupCardLayout&&window.rmCompactPopupCardLayout(scene._container,pop,{
      bottomLimit:scene._compactPopupBottomLimit?scene._compactPopupBottomLimit():Infinity,
      gap:scene._flatPopupGap?scene._flatPopupGap():26
    });
    if(!layout){
      scene.__rmCompactFeature=null;
      if(scene._camera && scene._camera.clearViewOffset)scene._camera.clearViewOffset();
      return false;
    }
    // The mobile sheet is independent of the map view; preserve the user's current center and camera orientation.
    if(scene._projectMarkers)scene._projectMarkers();
    return true;
  };
  var universeStyle=document.createElement('style');
  universeStyle.textContent='#map#map#map#map .rm-universe-compact::after{content:""!important;display:block!important;position:absolute;left:50%!important;bottom:-10px!important;width:20px!important;height:20px!important;background:#fff!important;border:0!important;border-radius:0!important;transform:translateX(-50%) rotate(45deg)!important;box-shadow:3px 3px 8px rgba(0,0,0,.12)!important;pointer-events:none;}#map .rm-universe-scene:not(.rm-universe2d-scene){touch-action:none;}';
  document.head.appendChild(universeStyle);

  window.RMUniverseScene = Universe3D;

  function universeGroupOnMap() {
    try {
      return !!(
        window.map &&
        window.__rmGroups &&
        window.__rmGroups.universe &&
        window.map.hasLayer(window.__rmGroups.universe)
      );
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_universe_3d && window.map && window.map.hasLayer(window.layer_universe_3d));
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
    clearTimeout(window.__rmUniverse3DDataWait);
    window.__rmUniverse3DDataWait = null;
  }
  function enter3D() {
    try {
      if (is3DActive() || rmEnterUntil > Date.now()) return;
      var epoch = ++rmEnterEpoch;
      rmEnterUntil = Date.now() + 20000;
      var dataWaits = 0;
      var boot = function () {
        try {
          if (epoch !== rmEnterEpoch) return;
          if (is3DActive() || !universeGroupOnMap() || Date.now() >= rmEnterUntil) { rmCancel3DEnter(); return; }
          if ("undefined" == typeof THREE) return;
          var starFeatures = [];
          try {
            starFeatures = typeof json_universe !== "undefined" && json_universe && json_universe.features ? json_universe.features : [];
          } catch (e) {}
          if (!universeGroupOnMap()) {
            clearTimeout(window.__rmUniverse3DDataWait);
            window.__rmUniverse3DDataWait = null;
            return;
          }
          if (!starFeatures.length) {
            clearTimeout(window.__rmUniverse3DDataWait);
            if (++dataWaits <= 150) window.__rmUniverse3DDataWait = setTimeout(boot, 100);
            else window.__rmUniverse3DDataWait = null;
            return;
          }
          clearTimeout(window.__rmUniverse3DDataWait);
          window.__rmUniverse3DDataWait = null;
          rmEnterUntil = 0;
          if (!window.layer_universe_3d) window.layer_universe_3d = new Universe3D();
          if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.enter('universe',BOOT);
          window.map.addLayer(window.layer_universe_3d);
          try {
            window.layer_universe_3d._syncUrl(true);
          } catch (e) {}
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if ("undefined" != typeof THREE) return boot();
        if ("function" == typeof window.rmLoadScriptOnce) window.rmLoadScriptOnce(THREE_URL, boot);
      };
      if ("function" == typeof window.rmEnsureBasemapData) window.rmEnsureBasemapData("Universe", withThree);
      else withThree();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      if (window.layer_universe_3d && window.map && window.map.hasLayer(window.layer_universe_3d))
        window.map.removeLayer(window.layer_universe_3d);
      if(window.rmIndependentSpaceViews)window.rmIndependentSpaceViews.leave('universe',skipUrl);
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
    window.rmUniverse3DEnter = enter3D;
    window.rmUniverse3DExit = exit3D;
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
      pillEl.setAttribute("aria-label", "Universe view");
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
      if (!pillEl || !universeGroupOnMap()) return;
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
      if (!universeGroupOnMap()) {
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
      if (!universeGroupOnMap()) return;
      var v = String(new URLSearchParams(location.search || "").get("v") || "");
      if (!v && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2")) v = "2";
      if (window.RMRouteIdentity.hasLayer(v,"2") && !is3DActive()) enter3D();
    } catch (e) {}
  }
  function patchPopupNav() {
    try {
      if (window.__rmUniverse3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if ("function" != typeof orig) { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmUniverse3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if ("universe" === String(space || "").trim().toLowerCase() && is3DActive() && window.layer_universe_3d)
            return void window.layer_universe_3d.navFrom(id, dir);
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  /* Home button resets the sphere itself while the 3D view is up — the stock
     handler would only setView the invisible 2D map underneath. */
  function patchZoomHome() {
    try {
      if (window.__rmUniverse3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if ("function" != typeof orig) { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmUniverse3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_universe_3d.resetHome();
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
      if (window.__rmUniverse3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || "function" != typeof lc._onClick) { retryBounded(patchLocate, 400, 60); return; }
      window.__rmUniverse3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_universe_3d.locateToggle();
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
      if (window.__rmUniverse3DToolsPatched) return;
      var m = window.rmMeasureTopEnable,
        c = window.rmMeasureClearAll,
        k = window.rmCoordsTopEnable;
      if ("function" != typeof m || "function" != typeof k) { retryBounded(patchTools, 400, 60); return; }
      window.__rmUniverse3DToolsPatched = true;
      window.rmMeasureTopEnable = function (t) {
        try {
          !t && window.layer_universe_3d && window.layer_universe_3d._measureClear();
        } catch (e) {}
        return m.apply(this, arguments);
      };
      if ("function" == typeof c)
        window.rmMeasureClearAll = function () {
          try {
            window.layer_universe_3d && window.layer_universe_3d._measureClear();
          } catch (e) {}
          return c.apply(this, arguments);
        };
      window.rmCoordsTopEnable = function (t) {
        try {
          !t && window.layer_universe_3d && window.layer_universe_3d._coordsClear();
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


/* Quipu exploration: catalogue geometry, data-driven symbols and schematic neighbours. */
(function () {
'use strict';
var active=null,pending=null,catalogue=null,pushed=false;
var css=document.createElement('style');css.textContent="\n.rm-quipu-explore{pointer-events:auto;display:block;margin:12px auto 4px;padding:8px 10px;color:#00e!important;text-decoration:underline!important;background:transparent;border:1px solid #53626a;border-radius:5px;cursor:pointer;font:inherit}\n.rm-quipu-detail{position:fixed;inset:0;z-index:12000;background:#02030a;color:#e3e6ff;font:13px/1.5 Arial,sans-serif;touch-action:none;isolation:isolate;color-scheme:dark}.rm-quipu-detail *{box-sizing:border-box}.rm-quipu-detail [hidden]{display:none!important}.rm-quipu-detail canvas{position:absolute;inset:0;width:100%;height:100%;cursor:grab}.rm-quipu-detail canvas:active{cursor:grabbing}\n.rm-quipu-detail button,.rm-quipu-detail select{font:inherit;color:inherit;background:#101327d9;border:1px solid #69739955;border-radius:7px;padding:7px 10px;cursor:pointer;backdrop-filter:blur(10px)}.rm-quipu-detail button:hover{background:#29325b;border-color:#8d9cdd}.rm-quipu-detail :focus-visible{outline:2px solid #c6b7ff;outline-offset:3px}.rm-quipu-detail button[aria-pressed=true]{background:#353057bb;border-color:#bd96ff;color:#f5e9ff}\n.rm-quipu-bar{position:absolute;top:0;left:0;right:0;min-height:72px;padding:15px 20px;display:flex;align-items:center;gap:9px;pointer-events:none;background:linear-gradient(#03050bf2,#03050b00)}.rm-quipu-bar>*{pointer-events:auto}.rm-quipu-title{font-size:18px;font-weight:500;letter-spacing:.02em;margin-right:auto;text-shadow:0 2px 12px #000}.rm-quipu-title span{font-size:10px;font-weight:400;color:#b5aacf;display:block;letter-spacing:.09em;text-transform:uppercase}.rm-quipu-modes{display:flex;gap:4px}.rm-quipu-bar .rm-quipu-toggle{font-size:11px}.rm-quipu-select{max-width:175px;font-size:11px!important}.rm-quipu-bar button{white-space:nowrap}\n.rm-quipu-info{position:absolute;top:90px;right:20px;width:276px;max-height:calc(100% - 165px);padding:16px;background:#090c1bea;border:1px solid #9486b055;border-radius:12px;backdrop-filter:blur(14px);box-shadow:0 12px 36px #0005;overflow:auto;touch-action:pan-y;scrollbar-width:thin}.rm-quipu-info.is-empty{display:none}.rm-quipu-info .rm-quipu-eyebrow{font-size:9px;letter-spacing:.12em;text-transform:uppercase;color:#b3a7cd}.rm-quipu-selected-name{font-size:16px;color:#ffdfad;font-weight:500;margin:10px 0 6px}.rm-quipu-muted{font-size:11px;color:#9da8c1}.rm-quipu-info dl{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin:18px 0}.rm-quipu-info dt{font-size:11px;color:#a3acc6}.rm-quipu-info dd{font-size:12px;margin:0;text-align:right;color:#e3e6fb;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}.rm-quipu-info dd small{display:block;font-size:9px;color:#8993b2}.rm-quipu-dismiss{float:right;padding:0 6px!important;font-size:20px!important;background:transparent!important;border:0!important}\n.rm-quipu-legend{position:absolute;left:22px;bottom:49px;font-size:10px;color:#b1a9c6;pointer-events:none;text-shadow:0 1px 6px #000;display:flex;gap:14px;flex-wrap:wrap}.rm-quipu-legend b{font-weight:400;color:#e2d1f5}.rm-quipu-spectrum{display:inline-block;width:60px;height:4px;margin:0 5px;vertical-align:middle;border-radius:4px;background:linear-gradient(90deg,#9972ff,#48baff,#dc7bcb,#ffba63)}.rm-quipu-link-note{position:absolute;bottom:72px;left:22px;right:22px;font-size:10px;color:#c2b4d6;text-shadow:0 1px 5px #000;pointer-events:none}\n.rm-quipu-foot{position:absolute;bottom:12px;left:22px;right:22px;display:flex;justify-content:space-between;gap:12px;font-size:10px;color:#8d90ab;pointer-events:none;text-shadow:0 1px 5px #000}.rm-quipu-foot a{pointer-events:auto;color:#a7b6d5}.rm-quipu-labels{position:absolute;inset:0;pointer-events:none}.rm-quipu-label{position:absolute;pointer-events:none;white-space:nowrap;color:#ddd5ed;font:11px Arial,sans-serif;text-shadow:0 1px 6px #000,0 0 9px #02030a}.rm-quipu-label.is-selected{color:#ffdeab;font-size:12px}.rm-quipu-scale{position:absolute;bottom:49px;right:22px;color:#a5a4bd;font-size:10px;pointer-events:none;text-align:right;text-shadow:0 1px 5px #000}.rm-quipu-scale i{display:block;width:90px;height:5px;border:1px solid #9d8fb1;border-top:0;margin:4px 0 0 auto}\n@media(max-width:1150px){.rm-quipu-bar{gap:6px;padding:12px}.rm-quipu-title{font-size:16px}.rm-quipu-select{max-width:145px}.rm-quipu-detail button,.rm-quipu-detail select{padding:6px 8px}}\n@media(max-width:760px){.rm-quipu-bar{min-height:102px;flex-wrap:wrap;padding:10px 12px;gap:6px;align-content:flex-start}.rm-quipu-bar>[data-action=back]{order:-3}.rm-quipu-title{order:-2;flex:1;font-size:15px;min-width:190px}.rm-quipu-title span{font-size:9px}.rm-quipu-modes{margin-right:auto}.rm-quipu-detail button{padding:6px}.rm-quipu-select{max-width:130px;font-size:10px!important}.rm-quipu-info{top:auto;bottom:93px;left:12px;right:12px;width:auto;max-height:204px;padding:12px}.rm-quipu-info .rm-quipu-muted,.rm-quipu-info .rm-quipu-eyebrow{display:none}.rm-quipu-info dl{gap:4px 8px;margin:12px 0 0}.rm-quipu-info dt{font-size:10px}.rm-quipu-info dd{font-size:11px}.rm-quipu-info dd small{display:none}.rm-quipu-selected-name{font-size:14px;margin:2px 0}.rm-quipu-legend{left:12px;right:85px;bottom:44px;gap:3px 10px;font-size:9px}.rm-quipu-scale{right:12px;bottom:48px;font-size:9px}.rm-quipu-scale i{width:60px}.rm-quipu-link-note{left:12px;right:12px;bottom:76px;font-size:9px}.rm-quipu-foot{left:12px;right:12px;bottom:7px;display:block;font-size:9px}.rm-quipu-foot span{display:block}}\n@media(max-height:550px){.rm-quipu-info{top:105px;left:auto;right:12px;width:260px;bottom:85px;max-height:none}.rm-quipu-info dl{margin:8px 0}.rm-quipu-info .rm-quipu-muted,.rm-quipu-info .rm-quipu-eyebrow{display:none}.rm-quipu-legend{bottom:40px}.rm-quipu-link-note{bottom:66px}.rm-quipu-scale{bottom:40px}}\n";document.head.appendChild(css);
function distance(z,c){var n=512,h=z/n,sum=0;for(var i=0;i<=n;i++){var v=1/Math.sqrt(c.Omega_m*Math.pow(1+i*h,3)+c.Omega_Lambda);sum+=(i===0||i===n?1:i%2?4:2)*v;}return 299792.458/c.H0*h*sum/3*c.MpcToMly;}
window.rmQuipuComovingDistance=distance;
function load(){if(catalogue)return Promise.resolve(catalogue);if(!pending)pending=fetch('/data/quipu.json?v=20261020-quipu-1').then(function(r){if(!r.ok)throw Error('Catalogue HTTP '+r.status);return r.json();}).then(function(d){if(d.clusters.length!==68||new Set(d.clusters.map(function(c){return c.Name;})).size!==68)throw Error('Invalid Quipu catalogue');d.clusters.forEach(function(c){if(c.SSID!==1||!/^RXCJ/.test(c.Name)||![c.RAdeg,c.DEdeg,c.z,c.LX500,c.M200].every(Number.isFinite)||c.RAdeg<0||c.RAdeg>=360||Math.abs(c.DEdeg)>90||c.z<=0||c.z>=1||c.M200<=0||c.LX500<=0)throw Error('Invalid cluster');});catalogue=d;return d;}).catch(function(e){pending=null;throw e;});return pending;}
function leave(){if(pushed)history.back();else{history.replaceState(history.state,'',location.pathname+location.search);close();}}
function close(){if(!active)return;var s=active;active=null;window.__rmQuipuDetail=null;cancelAnimationFrame(s.frame);s.observer.disconnect();s.dispose();s.root.remove();if(s.trigger&&s.trigger.isConnected)s.trigger.focus();}
// Covariance principal axes: a rigid orthonormal rotation, no distortion of the catalogue.
function principalBasis(points){var c=[0,0,0,0,0,0,0,0,0];points.forEach(function(p){var a=[p.x,p.y,p.z];for(var i=0;i<3;i++)for(var j=0;j<3;j++)c[i*3+j]+=a[i]*a[j];});function eigen(seed,exclude){var v=seed.clone().normalize();for(var k=0;k<80;k++){var t=new THREE.Vector3(c[0]*v.x+c[1]*v.y+c[2]*v.z,c[3]*v.x+c[4]*v.y+c[5]*v.z,c[6]*v.x+c[7]*v.y+c[8]*v.z);if(exclude)t.addScaledVector(exclude,-t.dot(exclude));if(t.lengthSq()<1e-16)break;v.copy(t.normalize());}return v;}var a=eigen(new THREE.Vector3(1,.7,.3)),b=eigen(new THREE.Vector3(.3,1,.7),a),z=new THREE.Vector3().crossVectors(a,b).normalize();b.crossVectors(z,a).normalize();return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a,b,z).transpose());}
function neighbours(points){var lists=points.map(function(p,i){return points.map(function(q,j){return {i:j,d:p.distanceTo(q)};}).filter(function(n){return n.i!==i;}).sort(function(a,b){return a.d-b.d;});});var nearest=lists.map(function(l){return l[0].d;}).sort(function(a,b){return a-b;}),median=(nearest[33]+nearest[34])/2,limit=1.8*median,seen=new Set(),edges=[];lists.forEach(function(list,i){list.slice(0,2).forEach(function(n){var a=Math.min(i,n.i),b=Math.max(i,n.i),key=a+':'+b;if(n.d<=limit&&!seen.has(key)){seen.add(key);edges.push({a:a,b:b,distanceMly:n.d});}});});return {edges:edges,thresholdMly:limit,medianNearestMly:median,k:2};}
function glowTexture(ring){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d');if(ring){x.strokeStyle='rgba(255,223,163,.95)';x.lineWidth=2.5;x.beginPath();x.arc(64,64,45,0,Math.PI*2);x.stroke();}else{var g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.12,'rgba(255,255,255,.65)');g.addColorStop(.35,'rgba(255,255,255,.24)');g.addColorStop(.65,'rgba(255,255,255,.055)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);}var t=new THREE.CanvasTexture(c);t.minFilter=THREE.LinearFilter;return t;}
function vividCoreTexture(){var c=document.createElement('canvas');c.width=c.height=128;var x=c.getContext('2d'),g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(255,255,255,1)');g.addColorStop(.28,'rgba(255,255,255,.9)');g.addColorStop(.5,'rgba(255,255,255,.33)');g.addColorStop(.78,'rgba(255,255,255,.06)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
function colourForLX(l){var stops=[new THREE.Color('#9868ff'),new THREE.Color('#39b8ff'),new THREE.Color('#e67fcd'),new THREE.Color('#ffb356')],p=l*3,i=Math.min(2,Math.floor(p));return stops[i].clone().lerp(stops[i+1],p-i);}
function open(data,trigger){
if(active)return;
var root=document.createElement('section');root.className='rm-quipu-detail';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Explore Quipu');root.tabIndex=-1;
root.innerHTML="<div class=\"rm-quipu-labels\"></div><header class=\"rm-quipu-bar\"><button data-action=\"back\">← Universe</button><div class=\"rm-quipu-title\"><span>68 real galaxy clusters · catalogue positions</span>Quipu</div><div class=\"rm-quipu-modes\"><button data-action=\"2d\" aria-pressed=\"false\">Map</button><button data-action=\"3d\" aria-pressed=\"true\">3D</button></div><button data-action=\"links\" class=\"rm-quipu-toggle\" aria-pressed=\"false\" title=\"Computed neighbours, not observed filaments\">Schematic links</button><button data-action=\"rotate\" class=\"rm-quipu-toggle\" aria-pressed=\"false\">Rotate</button><button data-action=\"fit\" aria-label=\"Fit all clusters\">Home</button><select class=\"rm-quipu-select\" aria-label=\"Select galaxy cluster\"><option value=\"\">Find a cluster…</option></select></header><aside class=\"rm-quipu-info is-empty\" aria-label=\"Selected galaxy cluster\"></aside><div class=\"rm-quipu-legend\"><span>Size <b>M200</b></span><span><i class=\"rm-quipu-spectrum\"></i> Colour + glow <b>LX500</b></span><span>Illustrative symbols · not cluster photographs</span></div><div class=\"rm-quipu-link-note\" hidden></div><div class=\"rm-quipu-scale\"><span></span><i></i></div><footer class=\"rm-quipu-foot\"><span class=\"rm-quipu-help\">Drag: rotate · Shift/right drag: pan · wheel/pinch: zoom</span><span>Present-day comoving distances · <a href=\"https://cdsarc.cds.unistra.fr/viz-bin/ReadMe/J/A%2BA/695/A59?format=html&tex=true\" target=\"_blank\" rel=\"noopener\">CDS / A&amp;A 695, A59</a></span></footer>";
document.body.appendChild(root);var renderer;try{renderer=new THREE.WebGLRenderer({antialias:true});}catch(e){root.remove();throw e;}
renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5));renderer.setClearColor(0x02030a,1);root.insertBefore(renderer.domElement,root.firstChild);
var scene=new THREE.Scene(),group=new THREE.Group();scene.add(group);
var perspective=new THREE.PerspectiveCamera(42,1,.1,20000),orthographic=new THREE.OrthographicCamera(-1,1,1,-1,.1,20000),camera=perspective;
var distances=data.clusters.map(function(c){return distance(c.z,data.cosmology);});
var coords=data.clusters.map(function(c,i){var r=distances[i],ra=c.RAdeg*Math.PI/180,dec=c.DEdeg*Math.PI/180;return new THREE.Vector3(r*Math.cos(dec)*Math.cos(ra),r*Math.sin(dec),-r*Math.cos(dec)*Math.sin(ra));});
var center=new THREE.Vector3();coords.forEach(function(v){center.add(v);});center.multiplyScalar(1/coords.length);coords.forEach(function(v){v.sub(center);});
var pca=principalBasis(coords),radius=Math.max.apply(null,coords.map(function(v){return v.length();})),links=neighbours(coords),maxSeparation=0;
coords.forEach(function(v,i){coords.slice(i+1).forEach(function(q){maxSeparation=Math.max(maxSeparation,v.distanceTo(q));});});
var minMass=Math.min.apply(null,data.clusters.map(function(c){return Math.cbrt(c.M200);})),maxMass=Math.max.apply(null,data.clusters.map(function(c){return Math.cbrt(c.M200);})),minLx=Math.min.apply(null,data.clusters.map(function(c){return c.LX500;})),maxLx=Math.max.apply(null,data.clusters.map(function(c){return c.LX500;}));
var metrics=data.clusters.map(function(c){var m=(Math.cbrt(c.M200)-minMass)/(maxMass-minMass),l=Math.log(c.LX500/minLx)/Math.log(maxLx/minLx);return {mass:m,luminosity:l,radiusPx:4.3+6.7*m,haloPx:34+42*l,haloOpacity:.32+.50*l};});
var geometry=new THREE.PlaneGeometry(2,2),coreTexture=vividCoreTexture(),colours=metrics.map(function(m){return colourForLX(m.luminosity);}),texture=glowTexture(false),ringTexture=glowTexture(true),spheres=[],halos=[],labels=[],selected=-1,mode='3d',w=1,h=1,zoom=1,targetZoom=1,baseDistance=radius*3,baseSpan=radius;
var rotation=new THREE.Quaternion(),targetRotation=new THREE.Quaternion(),focus=new THREE.Vector3(),targetFocus=new THREE.Vector3(),homeFocus=new THREE.Vector3(),pan=new THREE.Vector2(),velocity=new THREE.Vector2(),autoRotate=false,dirty=true,disposed=false,stage={},lastTime=0;
var info=root.querySelector('.rm-quipu-info'),strip=root.querySelector('.rm-quipu-select'),labelHost=root.querySelector('.rm-quipu-labels'),linkNote=root.querySelector('.rm-quipu-link-note');
coords.forEach(function(v,i){var mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:coreTexture,color:0xffffff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));mesh.position.copy(v);mesh.userData.index=i;group.add(mesh);spheres.push(mesh);var halo=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,color:0x99cfe7,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));halo.position.copy(v);halo.renderOrder=1;group.add(halo);halos.push(halo);var l=document.createElement('div');l.className='rm-quipu-label';l.textContent=data.clusters[i].Name;l.hidden=true;labelHost.appendChild(l);labels.push(l);var b=document.createElement('option');b.value=String(i);b.textContent=data.clusters[i].Name;strip.appendChild(b);});
var ring=new THREE.Sprite(new THREE.SpriteMaterial({map:ringTexture,color:0xffdca0,transparent:true,depthTest:false,depthWrite:false}));ring.visible=false;ring.renderOrder=3;group.add(ring);
var linePositions=[];links.edges.forEach(function(e){[coords[e.a],coords[e.b]].forEach(function(v){linePositions.push(v.x,v.y,v.z);});});var lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.Float32BufferAttribute(linePositions,3));var lineMaterial=new THREE.LineBasicMaterial({color:0x72a9bd,transparent:true,opacity:.19,depthWrite:false});var lineSegments=new THREE.LineSegments(lineGeometry,lineMaterial);lineSegments.visible=false;lineSegments.renderOrder=-1;group.add(lineSegments);linkNote.textContent='Schematic neighbours · k=2 · separation ≤ '+links.thresholdMly.toFixed(0)+' Mly · not observed filaments';
function safeStage(){var bar=root.querySelector('.rm-quipu-bar').getBoundingClientRect();stage={left:w<=760?20:50,right:w-(w<=760?20:50),top:bar.bottom+24,bottom:h-100};}

function defaultRotation(){return new THREE.Quaternion().setFromEuler(new THREE.Euler(.15,.16,h>w?Math.PI/2-.12:.42)).multiply(pca);}
function fittedCamera(){
  safeStage();var q=defaultRotation(),a=coords.map(function(v){return v.clone().applyQuaternion(q);}),box=new THREE.Box3().setFromPoints(a),mid=box.getCenter(new THREE.Vector3());
  homeFocus.copy(mid).applyQuaternion(q.clone().invert());
  var vw=Math.max(80,stage.right-stage.left-58),vh=Math.max(80,stage.bottom-stage.top-58),tan=Math.tan(42*Math.PI/360);baseDistance=0;baseSpan=0;
  a.forEach(function(v){var dx=Math.abs(v.x-mid.x),dy=Math.abs(v.y-mid.y),dz=v.z-mid.z;baseDistance=Math.max(baseDistance,dz+dx*h/(tan*vw),dz+dy*h/(tan*vh));baseSpan=Math.max(baseSpan,dy*h/vh,dx*h/vw);});
  baseDistance+=20;baseSpan*=1.03;
}
function fit(immediate){fittedCamera();targetRotation.copy(defaultRotation());targetZoom=1;targetFocus.copy(homeFocus);pan.set(0,0);velocity.set(0,0);if(immediate){rotation.copy(targetRotation);zoom=1;focus.copy(homeFocus);}dirty=true;}
function choose(i,centre){if(i<0||i>=68)return;selected=i;root.classList.add('has-selection');info.classList.remove('is-empty');var c=data.clusters[i];info.innerHTML='<button class="rm-quipu-dismiss" data-action="deselect" aria-label="Close cluster detail">×</button><div class="rm-quipu-eyebrow">Selected galaxy cluster</div><h3 class="rm-quipu-selected-name">'+c.Name+'</h3><div class="rm-quipu-muted">CLASSIX catalogue · Quipu member</div><dl><dt>RA · J2000</dt><dd>'+c.RAdeg.toFixed(4)+'°</dd><dt>Dec · J2000</dt><dd>'+c.DEdeg.toFixed(4)+'°</dd><dt>Redshift z</dt><dd>'+c.z.toFixed(4)+'</dd><dt>Comoving distance</dt><dd>'+distances[i].toFixed(2)+' Mly</dd><dt>LX500</dt><dd>'+c.LX500.toFixed(3)+' × 10³⁷ W<small>= '+c.LX500.toFixed(3)+' × 10⁴⁴ erg/s</small></dd><dt>M200</dt><dd>'+c.M200.toFixed(3)+' × 10¹⁴ M☉</dd></dl><div class="rm-quipu-muted">Catalogue values. Symbol size and glow are visual encodings, not images of the cluster.</div>';labels.forEach(function(l,j){l.classList.toggle('is-selected',j===i);});if(centre!==false){targetFocus.copy(coords[i]);pan.set(0,0);targetZoom=Math.max(1.25,targetZoom);}safeStage();strip.value=String(i);dirty=true;}
function deselect(){strip.value='';selected=-1;root.classList.remove('has-selection');info.classList.add('is-empty');info.innerHTML='<div class="rm-quipu-eyebrow">Cluster detail</div><h3>Select a galaxy cluster</h3><p>Choose a point or a catalogue entry below.</p>';ring.visible=false;fit(false);}
var scratch=new THREE.Vector3();
function placeLabels(){var blocked=[root.querySelector('.rm-quipu-bar'),info,root.querySelector('.rm-quipu-legend'),root.querySelector('.rm-quipu-scale'),linkNote].filter(function(e){return e.offsetHeight>0;}).map(function(e){return e.getBoundingClientRect();}),occupied=[],order=data.clusters.map(function(_,i){return i;}).sort(function(a,b){if(a===selected)return -1;if(b===selected)return 1;return metrics[b].luminosity-metrics[a].luminosity;}),budget=zoom<1.6?5:zoom<2.8?11:zoom<5?22:68,count=0;labels.forEach(function(l){l.hidden=true;});order.forEach(function(i){if(count>=budget)return;var v=spheres[i].getWorldPosition(new THREE.Vector3()).project(camera);if(v.z<-1||v.z>1)return;var px=(v.x+1)*w/2,py=(1-v.y)*h/2,pad=metrics[i].radiusPx+8,ww=i===selected?133:124,hh=17,positions=[[px+pad,py-7],[px-ww-pad,py-7],[px-ww/2,py-pad-15],[px-ww/2,py+pad]];for(var k=0;k<positions.length;k++){var x=positions[k][0],y=positions[k][1],b={left:x,right:x+ww,top:y,bottom:y+hh};if(x<8||b.right>w-8||y<stage.top-10||b.bottom>h-90)continue;if(occupied.concat(blocked).some(function(r){return b.left<r.right+4&&b.right>r.left-4&&b.top<r.bottom+4&&b.bottom>r.top-4;}))continue;labels[i].style.left=x+'px';labels[i].style.top=y+'px';labels[i].hidden=false;occupied.push(b);count++;break;}});}
function render(){camera=mode==='3d'?perspective:orthographic;group.quaternion.copy(rotation);group.updateMatrixWorld(true);var worldFocus=focus.clone().applyQuaternion(rotation);worldFocus.x+=pan.x;worldFocus.y+=pan.y;var dist=baseDistance/zoom,span=baseSpan/zoom;if(mode==='3d'){perspective.aspect=w/h;perspective.position.copy(worldFocus).add(new THREE.Vector3(0,0,dist));perspective.lookAt(worldFocus);perspective.updateProjectionMatrix();}else{orthographic.left=-span*w/h;orthographic.right=span*w/h;orthographic.top=span;orthographic.bottom=-span;orthographic.position.copy(worldFocus).add(new THREE.Vector3(0,0,radius*5+100));orthographic.lookAt(worldFocus);orthographic.updateProjectionMatrix();}camera.setViewOffset(w,h,w/2-(stage.left+stage.right)/2,h/2-(stage.top+stage.bottom)/2,w,h);camera.updateMatrixWorld(true);var billboard=rotation.clone().invert().multiply(camera.quaternion);var unit=mode==='3d'?2*dist*Math.tan(42*Math.PI/360)/h:2*span/h;spheres.forEach(function(m,i){var metric=metrics[i],world=m.getWorldPosition(scratch),depth=mode==='3d'?world.z-worldFocus.z:0,fade=mode==='3d'?Math.max(.56,Math.min(1,.85+depth/(radius*3))):1;m.quaternion.copy(billboard);m.scale.setScalar(unit*metric.radiusPx*(i===selected?1.18:1));m.material.color.copy(i===selected?new THREE.Color(0xffd990):colours[i]).multiplyScalar(1.85);m.material.opacity=fade;halos[i].scale.setScalar(unit*metric.haloPx*2*(i===selected?1.18:1));halos[i].material.opacity=(i===selected?.95:metric.haloOpacity)*fade;halos[i].material.color.copy(i===selected?new THREE.Color(0xffb556):colours[i]);});if(selected>=0){ring.visible=true;ring.position.copy(coords[selected]);ring.scale.setScalar(unit*(metrics[selected].radiusPx+7)*2.85);}else ring.visible=false;renderer.render(scene,camera);placeLabels();var scaleWidth=w<=760?60:90;root.querySelector('.rm-quipu-scale span').textContent=(scaleWidth*unit).toFixed(0)+' Mly'+(mode==='3d'?' · focus plane':'');if(active){active.camera=camera;active.mode=mode;active.selected=selected;active.zoom=zoom;active.stage=Object.assign({},stage);active.rotation=rotation.clone();}dirty=false;}
function loop(time){if(disposed)return;var dt=lastTime?Math.min(.05,(time-lastTime)/1000):1/60;lastTime=time;var t=1-Math.exp(-dt*11);if(autoRotate&&mode==='3d'&&!pointers.size){targetRotation.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),dt*.075));dirty=true;}if(mode==='3d'&&!pointers.size&&velocity.lengthSq()>.000001){targetRotation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(velocity.y,velocity.x,0)));velocity.multiplyScalar(Math.exp(-dt*8));dirty=true;}var moving=rotation.angleTo(targetRotation)>.00005||Math.abs(zoom-targetZoom)>.0001||focus.distanceToSquared(targetFocus)>.00001;if(moving){rotation.slerp(targetRotation,t);zoom+=(targetZoom-zoom)*t;focus.lerp(targetFocus,t);dirty=true;}if(dirty)render();if(active)active.frame=requestAnimationFrame(loop);}
function resize(){w=root.clientWidth;h=root.clientHeight;renderer.setSize(w,h);fit(true);}
var observer=new ResizeObserver(resize);observer.observe(root);
var pointers=new Map(),gesture=null,moved=false,travel=0;
function measure(){var a=Array.from(pointers.values());return {x:a.reduce(function(s,p){return s+p.x;},0)/a.length,y:a.reduce(function(s,p){return s+p.y;},0)/a.length,d:a.length>1?Math.hypot(a[1].x-a[0].x,a[1].y-a[0].y):0};}
var canvas=renderer.domElement;
function unitsPerPixel(){return mode==='3d'?2*(baseDistance/zoom)*Math.tan(42*Math.PI/360)/h:2*(baseSpan/zoom)/h;}
canvas.addEventListener('pointerdown',function(e){canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});gesture=measure();travel=0;moved=pointers.size>1;velocity.set(0,0);});
canvas.addEventListener('pointermove',function(e){if(!pointers.has(e.pointerId))return;var prev=pointers.get(e.pointerId);travel+=Math.hypot(e.clientX-prev.x,e.clientY-prev.y);if(travel>4)moved=true;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});var next=measure(),dx=next.x-gesture.x,dy=next.y-gesture.y;if(pointers.size>1){if(gesture.d>0)targetZoom=Math.max(.45,Math.min(24,targetZoom*next.d/gesture.d));pan.x-=dx*unitsPerPixel();pan.y+=dy*unitsPerPixel();moved=true;}else if(mode==='3d'&&!e.shiftKey&&!(e.buttons&2)){targetRotation.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(dy*.005,dx*.005,0)));velocity.set(dx*.0015,dy*.0015);}else{pan.x-=dx*unitsPerPixel();pan.y+=dy*unitsPerPixel();}gesture=next;dirty=true;});
function end(e){if(!pointers.has(e.pointerId))return;var pick=!moved&&pointers.size===1;pointers.delete(e.pointerId);gesture=pointers.size?measure():null;if(pick){var ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(e.clientX/w*2-1,1-e.clientY/h*2),camera);var hits=ray.intersectObjects(spheres);if(hits.length)choose(hits[0].object.userData.index,true);}}
canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',function(e){pointers.delete(e.pointerId);gesture=pointers.size?measure():null;moved=true;velocity.set(0,0);});canvas.addEventListener('contextmenu',function(e){e.preventDefault();});canvas.addEventListener('wheel',function(e){e.preventDefault();targetZoom=Math.max(.45,Math.min(24,targetZoom*Math.exp(-e.deltaY*.0015)));dirty=true;},{passive:false});
strip.addEventListener('change',function(){if(strip.value!=='')choose(+strip.value,true);});
root.addEventListener('click',function(e){var b=e.target.closest('[data-action]');if(!b)return;var a=b.dataset.action;if(a==='back'){leave();return;}if(a==='fit')fit(false);if(a==='deselect')deselect();if(a==='plus')targetZoom=Math.min(24,targetZoom*1.4);if(a==='minus')targetZoom=Math.max(.45,targetZoom/1.4);if(a==='links'){lineSegments.visible=!lineSegments.visible;b.setAttribute('aria-pressed',String(lineSegments.visible));linkNote.hidden=!lineSegments.visible;}if(a==='rotate'){autoRotate=!autoRotate;b.setAttribute('aria-pressed',String(autoRotate));}if(a==='2d'||a==='3d'){mode=a;autoRotate=false;velocity.set(0,0);root.querySelector('[data-action="rotate"]').setAttribute('aria-pressed','false');root.querySelector('[data-action="rotate"]').disabled=mode==='2d';root.querySelector('[data-action="2d"]').setAttribute('aria-pressed',String(mode==='2d'));root.querySelector('[data-action="3d"]').setAttribute('aria-pressed',String(mode==='3d'));root.querySelector('.rm-quipu-help').textContent=mode==='2d'?'Drag: pan · wheel/pinch: zoom':'Drag: rotate · Shift/right drag: pan · wheel/pinch: zoom';fit(false);}dirty=true;});
root.addEventListener('keydown',function(e){if(e.key==='Escape'){e.preventDefault();leave();}if(e.key==='Tab'){var items=Array.from(root.querySelectorAll('button:not([disabled]),select,a')).filter(function(el){return el.getClientRects().length>0;}),i=items.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();items[items.length-1].focus();}else if(!e.shiftKey&&i===items.length-1){e.preventDefault();items[0].focus();}}e.stopPropagation();});
active={root:root,renderer:renderer,spheres:spheres,halos:halos,geometry:geometry,observer:observer,trigger:trigger,frame:0,coords:coords,center:center,camera:camera,group:group,choose:choose,metrics:metrics,links:links,lineSegments:lineSegments,distances:distances,pca:pca,extentMly:maxSeparation,dispose:function(){disposed=true;spheres.forEach(function(m){m.material.dispose();});halos.forEach(function(m){m.material.dispose();});geometry.dispose();coreTexture.dispose();texture.dispose();ringTexture.dispose();ring.material.dispose();lineGeometry.dispose();lineMaterial.dispose();renderer.dispose();}};
window.__rmQuipuDetail=active;resize();render();active.frame=requestAnimationFrame(loop);root.querySelector('button').focus();
}
window.rmOpenQuipuDetail=function(trigger){if(active)return;var old=trigger&&trigger.textContent;if(trigger){trigger.disabled=true;trigger.textContent='Loading catalogue…';}return load().then(function(data){if(!/^\/universe(?:\/|$)/.test(location.pathname))return;if(typeof THREE==='undefined')return new Promise(function(resolve,reject){window.rmLoadScriptOnce('https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',function(){if(typeof THREE==='undefined')reject(Error('Three.js unavailable'));else resolve(data);});});return data;}).then(function(data){if(!data||!/^\/universe(?:\/|$)/.test(location.pathname))return;if(location.hash!=='#quipu-detail'){history.pushState({quipu:true},'',location.pathname+location.search+'#quipu-detail');pushed=true;}open(data,trigger);}).catch(function(e){if(trigger)trigger.textContent='Catalogue unavailable · retry';console.error('Quipu detail:',e);}).finally(function(){if(trigger){trigger.disabled=false;if(trigger.textContent!=='Catalogue unavailable · retry')trigger.textContent=old;}});};
function sync(){if(location.hash==='#quipu-detail'&&/^\/universe(?:\/|$)/.test(location.pathname))window.rmOpenQuipuDetail();else close();}
window.addEventListener('popstate',sync);window.addEventListener('hashchange',sync);if(location.hash==='#quipu-detail')setTimeout(sync,0);
})();
