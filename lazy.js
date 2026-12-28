function rmLG() {
  try {
    return RMCore.layerGroup([]);
  } catch (a) {
    return RMCore.layerGroup([]);
  }
}
function rmCountriesDataReady() {
  try {
    return !!(window.json_countries && window.json_countries.features && window.json_countries.features.length);
  } catch (e) {
    return !1;
  }
}
function rmHydrateCountriesData() {
  try {
    if (!rmCountriesDataReady()) return !1;
    rmJoinRussianRings(window.json_countries,false);
    var sameData=window.__rmHydratedCountryData===window.json_countries,changed=!sameData;
    [window.layer_staty_11, window.layer_staty_1, window.layer_staty_2].forEach(function (layer) {
      try {
        if (!layer || !layer.addData) return;
        var count = layer.getLayers ? layer.getLayers().length : 0;
        if (!count){layer.addData(window.json_countries);changed=true;}
      } catch (e) {}
    });
    if(sameData&&!changed&&(!window.layer_countries_globe||window.layer_countries_globe._sourceData===window.json_countries))return !0;
    try {
      window.__rmCountryFeatureIndex = null;
    } catch (e) {}
    try {
      if (window.layer_countries_globe && typeof window.layer_countries_globe.setSourceData === "function")
        window.layer_countries_globe.setSourceData(window.json_countries);
    } catch (e) {}
    window.__rmHydratedCountryData=window.json_countries;
    window.__rmCountriesDataReady = !0;
    try {
      window.dispatchEvent(new CustomEvent("rmCountriesDataReady"));
    } catch (e) {}
    return !0;
  } catch (e) {
    return !1;
  }
}
var __rmCountriesCbQ = null;
function rmEnsureCountriesData(callback) {
  try {
    if (rmHydrateCountriesData()) return void (callback && callback(!0));
    if (__rmCountriesCbQ) return void (callback && __rmCountriesCbQ.push(callback));
    __rmCountriesCbQ = callback ? [callback] : [];
    var script = document.createElement("script");
    script.src = "data/countries.js?v=20261208-countries-en-1";
    script.async = !0;
    script.onload = script.onerror = function () {
      var ok = rmHydrateCountriesData();
      var q = __rmCountriesCbQ || [];
      __rmCountriesCbQ = null;
      for (var i = 0; i < q.length; i++)
        try {
          q[i] && q[i](ok);
        } catch (e) {}
    };
    document.head.appendChild(script);
  } catch (e) {
    var q = __rmCountriesCbQ || (callback ? [callback] : []);
    __rmCountriesCbQ = null;
    for (var i = 0; i < q.length; i++)
      try {
        q[i] && q[i](!1);
      } catch (x) {}
  }
}
try {
  window.rmEnsureCountriesData = rmEnsureCountriesData;
  window.rmHydrateCountriesData = rmHydrateCountriesData;
} catch (e) {}
function rmNeedForBasemap(a) {
  return "Mars" === (a = String(a || ""))
    ? { url: "data/mars.js?v=20261129-space-wiki-3", init: "rmInit_mars", flag: "json_mars" }
    : "Moon" === a
      ? { url: "data/moon.js?v=20261129-space-wiki-3", init: "rmInit_moon", flag: "json_moon" }
      : "Solar System" === a
        ? { url: "data/solar-js.js?v=20261018-native-host-1", init: "rmInit_balls", flag: "layer_balls" }
        : "Nearest Stars" === a
          ? { url: "data/stars.js?v=20261129-space-wiki-3", init: "rmInit_stars", flag: "layer_stars" }
          : "Milky Way" === a
            ? { url: "data/milkyway.js?v=20261129-space-wiki-3", init: "rmInit_milkyway_0", flag: "layer_milkyway_0" }
            : "Local Galaxies" === a
              ? { url: "data/localgroup.js?v=20261129-space-wiki-3", init: "rmInit_localgroup", flag: "layer_localgroup" }
              : "Laniakea Supercluster" === a
                ? { url: "data/laniakea.js?v=20261129-space-wiki-3", init: "rmInit_laniakea", flag: "layer_laniakea" }
                : "Universe" === a
                  ? { url: "data/universe.js?v=20261207-universe-structure-images-3", init: "rmInit_universe", flag: "layer_universe" }
                  : null;
}
function rmEnsureBasemapData(a, r) {
  try {
    a = String(a || "");
    if ("Countries" === a || "Earth" === a || "Countries & Sea Zones" === a || "Territories" === a)
      return void rmEnsureCountriesData(function (ok) {
        if (!ok) return void (r && r(!1));
        r && r(!0);
      });
    var t = rmNeedForBasemap(a);
    if (!t) return void (r && r());
    var n = !1;
    try {
      n = !!window[t.flag];
    } catch (a) {
      n = !1;
    }
    if (!n && "function" == typeof window.rmLoadScriptOnce)
      return void window.rmLoadScriptOnce(t.url, function () {
        try {
          "function" == typeof window[t.init] && window[t.init]();
        } catch (a) {}
        r && r();
      });
    try {
      "function" == typeof window[t.init] && window[t.init]();
    } catch (a) {}
    r && r();
  } catch (a) {
    r && r();
  }
}

// Astronomy-only render lifecycle. Planetary globes retain their existing gate.
(function(){
  window.rmAstronomyNeedsRender=function(layer){
    if(!layer||!layer._container||!layer._renderer||document.hidden)return false;
    var g=layer._group,m=layer._markers,labels=layer._ringLabels,r=layer._renderer;
    var s=[window.__rm3dUiRevision||0,layer._rotX,layer._rotY,layer._rotZ,layer._dist,layer._sizeT,layer._focusBody,layer._solarFollow,layer._solarGridEnabled,layer._solarElapsedDays,layer._activeFeature,layer._popup,layer._pointEl,layer._locateEl,layer._measureLine,layer._measureLabels?.length,layer._measurePts?.length,g?.children.length,m,m?.length,labels?.length,layer._container.clientWidth,layer._container.clientHeight,r.info?.memory?.textures,location.pathname,location.search];
    var prev=layer.__rmAstroRenderState,now=performance.now();
    // Keep a low-rate safety refresh for asynchronous assets and external UI.
    if(prev&&s.every(function(x,i){return x===prev[i];})&&now-layer.__rmAstroRenderAt<1000)return false;
    layer.__rmAstroRenderState=s;layer.__rmAstroRenderAt=now;return true;
  };
  // Cache zoom-dependent work; scene/array identity protects asynchronous rebuilds.
  window.rmAstroScaleChanged=function(layer,key,objects,extra){
    var cache=layer.__rmAstroScaleCache||(layer.__rmAstroScaleCache=Object.create(null)),prev=cache[key],len=objects&&objects.length;
    if(prev&&prev.group===layer._group&&prev.objects===objects&&prev.len===len&&prev.dist===layer._dist&&prev.extra===extra)return false;
    cache[key]={group:layer._group,objects:objects,len:len,dist:layer._dist,extra:extra};return true;
  };
  // Depth fade of 3D labels: [minimum, start, drop, near offset, range].
  window.rmAstroFade={depth:[.4,1.05,.65,30,60],solar:[.42,1.04,.42,28,55],none:[1,1,0,0,1]};
  // One projection for every astronomical 3D label, point and measure handle.
  window.rmProjectAstroMarker=function(layer,el,w,h,fade){
    var p=el.__rmP3,off=el.__rmOffset,camera=layer._camera,style=el.style;
    var v=layer.__rmProjectScratch||(layer.__rmProjectScratch=new THREE.Vector3());
    v.set(Number(p[0])||0,Number(p[2])||0,-(Number(p[1])||0)).applyMatrix4(layer._group.matrixWorld);
    var depth=fade?v.distanceTo(camera.position):0;
    v.project(camera);
    var x=(.5*v.x+.5)*w+(off?off[0]:0),y=(.5*-v.y+.5)*h+(off?off[1]:0);
    if(v.z< -1||v.z>1||x< -90||x>w+90||y< -60||y>h+60){if(style.display!=="none")style.display="none";return;}
    if(style.display!=="")style.display="";
    x=el.__rmScreenX=Math.round(x);y=el.__rmScreenY=Math.round(y);
    var selected=window.rmObjectSelection.isSelected(el);
    // A label hidden by the collision pass needs no style work until it returns.
    if(!selected&&style.visibility==="hidden")return;
    var transform="translate("+x+"px, "+y+"px) translate(-50%, -50%)";
    if(style.transform!==transform)style.transform=transform;
    if(fade){
      var t=Math.max(0,Math.min(1,(depth-(layer._dist-fade[3]))/fade[4]));
      var opacity=String(selected?1:Math.round(1000*Math.max(fade[0],Math.min(1,fade[1]-fade[2]*t)))/1000);
      if(style.opacity!==opacity)style.opacity=opacity;
    }
  };
  // Batch same-texture glow sprites into one draw call. Sizes are world units; 0 hides a point.
  window.rmAstroPoints=function(texture,items,options){
    var n=items.length,position=new Float32Array(n*3),color=new Float32Array(n*4),geometry=new THREE.BufferGeometry();
    items.forEach(function(item,i){
      position.set([item.x,item.y,item.z],i*3);color.set([item.color.r,item.color.g,item.color.b,item.opacity],i*4);
    });
    geometry.setAttribute("position",new THREE.BufferAttribute(position,3));
    geometry.setAttribute("aColor",new THREE.BufferAttribute(color,4));
    geometry.setAttribute("aSize",new THREE.BufferAttribute(new Float32Array(n),1));
    var material=new THREE.ShaderMaterial({
      uniforms:{uMap:{value:texture},uScale:{value:1}},
      vertexShader:"uniform float uScale;attribute vec4 aColor;attribute float aSize;varying vec4 vColor;void main(){vColor=aColor;if(aSize<=0.0){gl_Position=vec4(2.0,2.0,2.0,1.0);gl_PointSize=1.0;return;}vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uScale/max(0.001,-mv.z);}",
      fragmentShader:"uniform sampler2D uMap;varying vec4 vColor;void main(){gl_FragColor=vColor*texture2D(uMap,vec2(gl_PointCoord.x,1.0-gl_PointCoord.y));}",
      transparent:true,depthWrite:false,blending:options.blending||THREE.NormalBlending
    });
    var points=new THREE.Points(geometry,material),size=new THREE.Vector2();
    points.renderOrder=options.renderOrder||0;points.frustumCulled=false;
    points.onBeforeRender=function(renderer,scene,camera){
      material.uniforms.uScale.value=renderer.getDrawingBufferSize(size).y*.5*camera.projectionMatrix.elements[5];
      material.uniformsNeedUpdate=true;
    };
    points.setSizes=function(sizeOf){
      var attribute=geometry.attributes.aSize;
      for(var i=0;i<n;i++)attribute.array[i]=sizeOf(items[i]);
      attribute.needsUpdate=true;
    };
    return points;
  };
  window.rmDisposeAstroObject=function(root){
    if(!root)return;
    var geometry=new Set(),materials=new Set(),textures=new Set();
    function texture(t){if(t&&t.isTexture)textures.add(t);}
    function visit(o){
      if(o.geometry)geometry.add(o.geometry);
      (Array.isArray(o.material)?o.material:[o.material]).forEach(function(m){if(!m||materials.has(m))return;materials.add(m);Object.keys(m).forEach(function(k){texture(m[k]);});Object.values(m.uniforms||{}).forEach(function(u){if(u)texture(u.value);});});
    }
    if(root.traverse)root.traverse(visit);else visit(root);
    geometry.forEach(function(g){g.dispose();});materials.forEach(function(m){m.dispose();});textures.forEach(function(t){t.dispose();});
  };
  window.rmReleaseAstroScene=function(layer){
    if(!layer||layer._flat)return;
    window.rmDisposeAstroObject(layer._scene);
    var renderer=layer._renderer;
    if(renderer){renderer.dispose();if(renderer.forceContextLoss)renderer.forceContextLoss();}
    layer.__rmAstroRenderState=null;layer.__rmAstroRenderAt=0;layer.__rmAstroScaleCache=null;
    layer._scene=layer._group=layer._renderer=layer._camera=null;
    ['_starModels','_starSprites','_meshes','_bodies','_markers','_ringLabels','_measureLabels','_measurePts'].forEach(function(k){if(Array.isArray(layer[k]))layer[k]=[];});
    layer._volumeTexture=layer._volumeMaterial=layer._volumeCameraObject=layer._volumeInverse=null;
    layer._featurePoints=layer._structurePoints=layer._galaxyPointMaterial=layer._measureLine=layer._focusBody=null;
  };
})();

/* Ordered renderer dependencies; the same loader also owns catalogue/CDN requests. */
var rmFeatureCodeForBasemap = (function() {
  var version = '?v=20261129-earth-horizontal-wrap-1';
  var tileVersion = '?v=20261221-flat-frame-1';
  var flat = ['universe3d.js?v=20261228-volume-motion-1', 'universe2d.js?v=20261221-flat-frame-1'];
  var planet = flat.concat(['native-tiles.js' + tileVersion, 'planet-flat2d.js?v=20261210-space-arrow-center-1-nav-core']);
  var earth = flat.concat(['native-tiles.js' + tileVersion, 'earth-flat2d.js?v=20261228-flat6-1']);
  var plans = {
    'Earth': earth, 'Countries': earth, 'Territories': earth,
    'National Flags': earth, 'Coats of Arms': earth,
    'Moon': planet.concat(['moon-flat2d.js' + version]),
    'Mars': planet.concat(['mars-flat2d.js' + version]),
    'Solar System': ['solar3d.js?v=20261221-globe-frames-1'].concat(flat, ['solar-flat2d.js?v=20261212-solar-spacecraft-1-tooltip-core-nav-core-selection-core']),
    'Nearest Stars': ['stars3d.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes-tooltip-core-nav-core-selection-core-state-core'].concat(flat, ['stars-flat2d.js?v=20261210-wide-active-1']),
    'Milky Way': ['milkyway3d.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes-tooltip-core-nav-core-selection-core-state-core'].concat(flat, ['milkyway2d.js?v=20261212-shared-layer-state-1']),
    'Local Galaxies': ['localgroup3d.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes-tooltip-core-nav-core-selection-core-state-core'].concat(flat, ['localgroup2d.js?v=20261212-shared-layer-state-1']),
    'Laniakea Supercluster': ['laniakea3d.js?v=20261213-popup-lifecycle-1-shared-labels-audit-unified-routes-tooltip-core-nav-core-selection-core-state-core'].concat(flat, ['laniakea2d.js?v=20261210-wide-active-1']),
    'Universe': ['universe3d.js?v=20261228-volume-motion-1', 'universe2d.js?v=20261221-flat-frame-1', 'hyperion-explorer.js?v=20261213-popup-lifecycle-1', 'saraswati-explorer.js?v=20261213-popup-lifecycle-1', 'shapley-explorer.js?v=20261213-popup-lifecycle-1', 'sloan-explorer.js?v=20261213-popup-lifecycle-1', 'coma-explorer.js?v=20261213-popup-lifecycle-1', 'perseus-pisces-explorer.js?v=20261213-popup-lifecycle-1', 'universe-catalog-explorer.js?v=20261213-popup-lifecycle-1']
  };
  return function(name) {
    var urls = Object.prototype.hasOwnProperty.call(plans, name) ? plans[name] : null;
    return urls ? { url: urls[0], measure: true, dependencies: urls.slice(1) } : null;
  };
})();
function rmEnsureBasemapCode(name, callback) {
  var done = false;
  function finish(ok) {
    if (done) return;
    done = true;
    if (callback) callback(ok);
  }
  try {
    var spec = rmFeatureCodeForBasemap(String(name || ''));
    if (!spec) return finish(true);
    var urls = (spec.measure ? ['space3d-measure.js?v=20261018-native-host-1'] : [])
      .concat([spec.url], spec.dependencies);
    // Fetch independent resources concurrently, but execute renderer scripts
    // in their original dependency order.
    if (spec) {
      var three='https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
      if(window.rmPreloadPlanetScripts)window.rmPreloadPlanetScripts(urls.concat([three]));
      if(!window.THREE)window.rmLoadScriptOnce(three);
    }
    function next(ok) {
      if (ok === false) return finish(false);
      var url = urls.shift();
      if (!url) return finish(true);
      window.rmLoadScriptOnce(url, next);
    }
    next(true);
  } catch (error) { finish(false); }
}
try {
  window.rmEnsureBasemapCode = rmEnsureBasemapCode;
} catch (e) {}
// Warm small neighboring renderers/catalogues only after a real tile arrives.
(function(){var queued=false,warmed=Object.create(null);
  window.rmWarmTerrestrialNeighbors=function(kind){
    if(queued||warmed[kind]||! /^(earth|moon|mars)$/.test(kind))return;
    var net=navigator.connection;if(net&&(net.saveData||/^(slow-2g|2g|3g)$/.test(net.effectiveType||'')))return;
    queued=true;
    function warm(){queued=false;if(document.hidden)return;warmed[kind]=true;
      var paths={earth:['earth-flat2d.js?v=20261228-flat6-1'],moon:['planet-flat2d.js?v=20261210-space-arrow-center-1-nav-core','moon-flat2d.js?v=20261129-earth-horizontal-wrap-1','data/moon.js?v=20261129-space-wiki-3'],mars:['planet-flat2d.js?v=20261210-space-arrow-center-1-nav-core','mars-flat2d.js?v=20261129-earth-horizontal-wrap-1','data/mars.js?v=20261129-space-wiki-3']};
      Object.keys(paths).filter(function(k){return k!==kind;}).forEach(function(k){paths[k].forEach(function(url){if(warmed[url])return;warmed[url]=true;var link=document.createElement('link');link.rel='prefetch';link.as='script';link.href=url;document.head.appendChild(link);});});
    }
    if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:2500});else setTimeout(warm,1000);
  };
})();

function rmCoatsDataReady() {
  try {
    return "undefined" != typeof json_coats && json_coats && json_coats.features && json_coats.features.length > 0;
  } catch (a) {
    return !1;
  }
}
var __rmCoatsCbQ = null;
function rmCoatsGlobeRefresh() {
  try {
    ["layer_countries_globe", "layer_eez_globe"].forEach(function (n) {
      try {
        var g = window[n];
        g && g.setIconMode && "coats" === g._iconMode && (g.setIconMode(""), g.setIconMode("coats"));
      } catch (a) {}
    });
  } catch (a) {}
}
function rmEnsureCoatsData(r) {
  try {
    if (rmCoatsDataReady()) return void (r && r());
    if (__rmCoatsCbQ) return void (r && __rmCoatsCbQ.push(r));
    __rmCoatsCbQ = r ? [r] : [];
    var d = function () {
      var q = __rmCoatsCbQ || [];
      __rmCoatsCbQ = null;
      try {
        !window.__rmCoatsRefilled &&
          window.layer_coaty_1 &&
          rmCoatsDataReady() &&
          ((window.__rmCoatsRefilled = !0), window.layer_coaty_1.addData(json_coats));
      } catch (a) {}
      try {
        rmCoatsGlobeRefresh();
      } catch (a) {}
      for (var i = 0; i < q.length; i++)
        try {
          q[i] && q[i]();
        } catch (a) {}
    };
    if ("function" == typeof window.rmLoadScriptOnce)
      return void window.rmLoadScriptOnce("data/coats.js?v=20261129-coat-wiki-1", function () {
        if (rmCoatsDataReady()) return void d();
        var n = 0,
          t = setInterval(function () {
            (rmCoatsDataReady() || ++n > 100) && (clearInterval(t), d());
          }, 100);
      });
    d();
  } catch (a) {
    r && r();
  }
}
try {
  window.rmEnsureCoatsData = rmEnsureCoatsData;
} catch (a) {}
try {
  window.map &&
    window.map.on &&
    window.map.on("layeradd", function (a) {
      try {
        a && a.layer && window.layer_coaty_1 && a.layer === window.layer_coaty_1 && rmEnsureCoatsData();
      } catch (t) {}
    });
} catch (a) {}
window.rmAnimGlobe = (function () {
  var saved = {}, tw = {};
  function cfg(k) {
    return {
      layer: window["layer_" + k + "_globe"],
      flat: window["layer_" + k + "_2d"],
      range: k === "moon" ? "__rmMoonGlobeYearRange" : "__rmMarsGlobeYearRange",
    };
  }
  function active(k) {
    try { var c = cfg(k); return !!(c.layer && window.map && window.map.hasLayer && window.map.hasLayer(c.layer)); }
    catch (e) { return false; }
  }
  function flatActive(k) {
    try { var c = cfg(k); return !!(c.flat && window.map && window.map.hasLayer && window.map.hasLayer(c.flat)); }
    catch (e) { return false; }
  }
  function canAnimate(k) { return active(k) || flatActive(k); }
  function refresh(k) {
    try { var c = cfg(k); if (active(k) && c.layer.refreshMarkers) c.layer.refreshMarkers(); }
    catch (e) {}
    try { var f = cfg(k).flat; if (flatActive(k) && f) { f._planetKey = null; f._dirty = true; } }
    catch (e) {}
  }
  function yearOf(p) {
    try {
      var y = p && p.year != null && "" !== p.year ? parseInt(p.year, 10) : NaN;
      if (!isNaN(y)) return y;
      var d = p && p.date ? new Date(p.date) : null;
      if (d && !isNaN(d.getTime())) return d.getUTCFullYear ? d.getUTCFullYear() : d.getFullYear();
    } catch (e) {}
    return NaN;
  }
  function begin(k, from) {
    try {
      if (!canAnimate(k)) return false;
      var c = cfg(k), r = window[c.range];
      saved[k] = r ? { from: r.from, to: r.to } : null;
      window[c.range] = { from: from, to: from - 1 };
      refresh(k);
      return true;
    } catch (e) { return false; }
  }
  function rotateTo(k, lat, lng) {
    try {
      var g = cfg(k).layer;
      if (!active(k) || !g || !g.setViewLatLng) return;
      var cl = g._rotX ? (g._rotX * 180) / Math.PI : 0,
        cg = g._rotY ? (-g._rotY * 180) / Math.PI : 0;
      var dg = ((Number(lng) - cg + 540) % 360) - 180, dl = Number(lat) - cl;
      if (tw[k]) { cancelAnimationFrame(tw[k]); tw[k] = null; }
      var t0 = null, D = 700;
      function ease(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
      function fr(ts) {
        if (null === t0) t0 = ts;
        var p = Math.min(1, (ts - t0) / D), e = ease(p);
        try { g.setViewLatLng(cl + dl * e, cg + dg * e, void 0, false); } catch (x) {}
        p < 1 ? (tw[k] = requestAnimationFrame(fr)) : (tw[k] = null);
      }
      tw[k] = requestAnimationFrame(fr);
    } catch (e) {}
  }
  function stepLayer(k, from, layer) {
    try {
      if (!canAnimate(k) || !layer) return;
      var p = layer.feature && layer.feature.properties ? layer.feature.properties : {}, y = yearOf(p);
      isNaN(y) && (y = 9999);
      var c = cfg(k);
      window[c.range] = { from: from, to: y };
      refresh(k);
      if (active(k)) try {
        var nm = String(p.name || ""), ms = c.layer._markers || [];
        if (nm) for (var i = 0; i < ms.length; i++) {
          var f = ms[i].__rmFeature, mn = f && f.properties ? String(f.properties.name || "") : "";
          if (mn === nm) { ms[i].classList.add("rm-anim-active"); break; }
        }
      } catch (e2) {}
      var ll = active(k) && layer.getLatLng ? layer.getLatLng() : null;
      if (ll) rotateTo(k, ll.lat, ll.lng);
    } catch (e) {}
  }
  function end(k) {
    try {
      if (tw[k]) { cancelAnimationFrame(tw[k]); tw[k] = null; }
      var c = cfg(k);
      window[c.range] = saved[k] || null;
      saved[k] = null;
      refresh(k);
    } catch (e) {}
  }
  return { active: active, begin: begin, stepLayer: stepLayer, end: end };
})();











