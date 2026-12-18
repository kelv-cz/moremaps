(function () {
  // Earth Home is the same responsive camera even when the deployed routes.js
  // is older; preserve every non-Earth and 3D default.
  var originalDefaultView=window.rmDefaultViewForBasemap;
  if(typeof originalDefaultView==='function'){
    window.rmDefaultViewForBasemap=function(name,mode){
      var route=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
      if(/^(Earth|Countries|Territories|Countries & Sea Zones|Countries and Seas|National Flags|Coats of Arms)$/.test(String(name))&&
          mode!=='globe'&&(mode==='map'||(route&&route.key==='earth'&&route.projection==='2d'))){
        var size=map.getSize();return window.rmEarthHomeView(size.x,size.y);
      }
      return originalDefaultView.apply(this,arguments);
    };
  }
  // Old routes.js uses whole zoom CSS classes. Keep them valid for Earth tenths.
  function syncEarthZoomClass(){
    var route=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
    if(!route||route.key!=='earth'||route.projection!=='2d')return;
    Array.from(document.body.classList).filter(function(c){return /^z-?\d+(?:\.\d+)?$|^\.\d+$/.test(c);}).forEach(function(c){document.body.classList.remove(c);});
    document.body.classList.add('z'+Math.floor(Number(map.getZoom())+1e-8));
  }
  syncEarthZoomClass();map.on('zoomend',syncEarthZoomClass);
  function isInitialEarth3dCapitalsRoute() {
    try {
      var path = String(location.pathname || "").split("/").filter(Boolean);
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      return path[0] === "earth" && !!path[1] && ids.indexOf("1") !== -1 && ids.indexOf("4") !== -1 &&
        ids.indexOf("3") === -1 && ids.indexOf("5") === -1 && ids.indexOf("6") === -1;
    } catch (_e) { return false; }
  }
  try {
    window.__rmEarthCapitalRouteOwned = isInitialEarth3dCapitalsRoute();
    if (window.__rmEarthCapitalRouteOwned) window.__rmCountriesLayerStateSettled = false;
  } catch (_eInitialCapitalsRoute) {}
  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }
  function num(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : null;
  }
  function int(v) {
    var n = parseInt(v, 10);
    return isFinite(n) ? n : null;
  }
  function rmLog(tag, data) {
    try {
      if (typeof window !== "undefined" && typeof window.rmTrace === "function") window.rmTrace("router." + tag, data);
    } catch (_e) {}
  }
  function slugify(s) {
    s = String(s || "")
      .trim()
      .toLowerCase();
    if (!s) return "";
    try {
      if (s.normalize) s = s.normalize("NFKD");
    } catch (_e) {}
    s = s.replace(/[\u0300-\u036f]/g, "");
    s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return s;
  }
  function parseQuery(search) {
    var sp = new URLSearchParams(search || "");
    var identityUrl=new URL(location.href);identityUrl.search=sp.toString();var identity=window.RMRouteIdentity.resolve(identityUrl);
    var z=identity&&identity.projection==='2d'?num(sp.get('z')):int(sp.get('z'));
    var lat = num(sp.get("lat"));
    var lng = num(sp.get("lng"));
    var p = String(sp.get("p") || "");
    var lbHas = false;
    var lbfHas = false;
    var lbcHas = false;
    var lbDirty = false;
    var lbKey = "";
    try {
      lbHas = sp.has("lb");
      lbfHas = sp.has("lbf");
      lbcHas = sp.has("lbc");
    } catch (_eH) {
      lbHas = false;
      lbfHas = false;
      lbcHas = false;
    }
    try {
      if (lbHas) lbKey = "lb";
      else if (lbfHas) lbKey = "lbf";
      else if (lbcHas) lbKey = "lbc";
      if ((lbHas ? 1 : 0) + (lbfHas ? 1 : 0) + (lbcHas ? 1 : 0) > 1) lbDirty = true;
      if (String(search || "").indexOf("lb=") !== -1) lbDirty = true;
      if (String(search || "").indexOf("lbf=") !== -1) lbDirty = true;
      if (String(search || "").indexOf("lbc=") !== -1) lbDirty = true;
      if (lbHas) {
        var v0 = String(sp.get("lb") || "").trim();
        if (v0) lbDirty = true;
      }
      if (lbfHas) {
        var v1 = String(sp.get("lbf") || "").trim();
        if (v1) lbDirty = true;
      }
      if (lbcHas) {
        var v2 = String(sp.get("lbc") || "").trim();
        if (v2) lbDirty = true;
      }
    } catch (_eG) {
      lbKey = lbHas ? "lb" : lbfHas ? "lbf" : lbcHas ? "lbc" : "";
    }
    return {
      z: z != null ? clamp(z, 0, 30) : null,
      lat: lat != null ? clamp(lat, -90, 90) : null,
      lng: lng != null ? clamp(lng, -180, 180) : null,
      p: p,
      lb_key: lbKey,
      lb_has: lbHas,
      lbf_has: lbfHas,
      lbc_has: lbcHas,
      lb_dirty: lbDirty,
    };
  }
  function formatQueryFromMap(ov) {
    if (typeof map === "undefined" || !map) return "";
    ov = ov || {};
    var z = ov.z != null ? ov.z : map.getZoom();
    var c = ov.lat != null && ov.lng != null ? { lat: ov.lat, lng: ov.lng } : map.getCenter();
    var sp;
    try {
      sp = new URLSearchParams(location.search || "");
    } catch (_e) {
      sp = new URLSearchParams();
    }
    var routeKey=parsePath(location.pathname).key;
    var nativeUniverseView=window.rmNativeFlatView?window.rmNativeFlatView():null;
    if(nativeUniverseView){c={lat:nativeUniverseView.lat,lng:nativeUniverseView.lng};z=nativeUniverseView.z;}
    var globeView=window.RMRouteIdentity.resolve(location.href)?.projection==='3d';
    if(globeView && ov.lat==null && ov.lng==null && sp.has('lat') && sp.has('lng')){
      c={lat:Number(sp.get('lat')),lng:Number(sp.get('lng'))};
      if(ov.z==null && sp.has('z'))z=Number(sp.get('z'));
    }
    sp.set("z", String(z));
    sp.set("lat", c.lat.toFixed(6));
    sp.set("lng", c.lng.toFixed(6));
    try {
      if (ov.dropV) {
        sp.delete("v");
      } else {
        var vKeep = String(sp.get("v") || "").trim();
        sp.delete("v");
        if (vKeep) sp.set("v", vKeep);
      }
    } catch (_eVNorm) {}
    try {
      if (Object.prototype.hasOwnProperty.call(ov, "p")) {
        var pv = ov.p;
        if (pv == null || pv === "" || pv === false) sp.delete("p");
        else sp.set("p", String(pv));
      }
    } catch (_eP) {}
    var wantLbKey = "";
    var lightboxActuallyOpen = false;
    var lightboxRestorePending = false;
    try {
      lightboxActuallyOpen = !!(
        document.querySelector(".rm-lightbox.show") ||
        (document.body && document.body.classList.contains("rm-lightbox-open"))
      );
      lightboxRestorePending = !!window.__rmLbRouteRestorePending;
      if ((lightboxActuallyOpen || lightboxRestorePending) && sp.has("lb")) wantLbKey = "lb";
      else if ((lightboxActuallyOpen || lightboxRestorePending) && sp.has("lbf")) wantLbKey = "lbf";
      else if ((lightboxActuallyOpen || lightboxRestorePending) && sp.has("lbc")) wantLbKey = "lbc";
      sp.delete("lb");
      sp.delete("lbf");
      sp.delete("lbc");
    } catch (_eLb) {
      wantLbKey = "";
    }
    var qs = sp.toString();
    if (wantLbKey) qs = qs ? qs + "&" + wantLbKey : wantLbKey;
    return qs ? "?" + qs : "";
  }
  function rmApplySpaceModeToQuery(query, key) {
    try {
      var kk = String(key || "").toLowerCase();
      var qq = String(query || "");
      var raw = qq && qq.charAt(0) === "?" ? qq.slice(1) : qq;
      var sp = new URLSearchParams(raw || "");
      if (kk === "moon" || kk === "mars") {
        var modeMemory = "";
        try {
          modeMemory = String(
            typeof window !== "undefined" &&
              (kk === "moon" ? window.__rmMoonIconModeMemory : window.__rmMarsIconModeMemory)
              ? kk === "moon"
                ? window.__rmMoonIconModeMemory
                : window.__rmMarsIconModeMemory
              : "",
          )
            .trim()
            .toLowerCase();
        } catch (_eLS2) {
          modeMemory = "";
        }
        if (modeMemory === "flags") sp.set("m", "flags");
        else if (modeMemory === "missions") sp.set("m", "missions");
        else if(!/^(missions|flags)$/.test(String(sp.get("m")||""))) sp.delete("m");
      } else {
        sp.delete("m");
      }
      var qs = sp.toString();
      return qs ? "?" + qs : "";
    } catch (_eMoonQ) {
      return query || "";
    }
  }
  function _rmPopupStoreKey(key, slug) {
    return "rm_popup_ll:" + String(key || "") + ":" + String(slug || "");
  }
  function rmStorePopupLatLng(key, slug, latlng) {
    try {
      if (!key || !slug || !latlng) return;
      var o = { lat: latlng.lat, lng: latlng.lng, t: Date.now() };
      sessionStorage.setItem(_rmPopupStoreKey(key, slug), JSON.stringify(o));
    } catch (_e) {}
  }
  function rmLoadPopupLatLng(key, slug) {
    try {
      var s = sessionStorage.getItem(_rmPopupStoreKey(key, slug));
      if (!s) return null;
      var o = JSON.parse(s);
      if (!o || typeof o.lat !== "number" || typeof o.lng !== "number") return null;
      return RMCore.latLng(o.lat, o.lng);
    } catch (_e) {
      return null;
    }
  }
  var PATH_TO_BASEMAP = {
    earth: "Countries",
    moon: "Moon",
    mars: "Mars",
    solar: "Solar System",
    stars: "Nearest Stars",
    milkyway: "Milky Way",
    "local-group": "Local Galaxies",
    laniakea: "Laniakea Supercluster",
    universe: "Universe",
  };
  var BASEMAP_TO_PATH = {
    Countries: "earth",
    Moon: "moon",
    Mars: "mars",
    "Solar System": "solar",
    "Nearest Stars": "stars",
    "Milky Way": "milkyway",
    "Local Galaxies": "local-group",
    "Laniakea Supercluster": "laniakea",
    "Universe": "universe",
  };
  var VALID_PATHS = Object.keys(PATH_TO_BASEMAP);
  function rmGetBaseMaps() {
    try {
      if (typeof baseMaps !== "undefined" && baseMaps) return baseMaps;
    } catch (_e) {}
    try {
      if (window && window.baseMaps) return window.baseMaps;
    } catch (_e2) {}
    return null;
  }
  function rmTitleCase(s) {
    s = String(s || "").trim();
    if (!s) return "";
    return s.replace(/\b([a-z])([a-z0-9]*)/g, function (_m, a, b) {
      return a.toUpperCase() + b;
    });
  }
  function rmDeslugify(slug) {
    var s = String(slug || "");
    try {
      s = decodeURIComponent(s);
    } catch (_e) {}
    s = s.replace(/[_-]+/g, " ").trim();
    return rmTitleCase(s);
  }
  function rmGetFeatureDisplayName(layerKey, props) {
    if (!props) return "";
    return String(props.name || props.title || "");
  }
  function rmSetTitle(layerName, featureName) {
    var ln = String(layerName || "").trim();
    var fn = String(featureName || "").trim();
    if (fn && ln) document.title = fn + " - " + ln + " - More Maps";
    else if (ln === "Countries") document.title = "Earth - More Maps";
    else if (ln) document.title = ln + " - More Maps";
    else document.title = "More Maps";
  }
  function rmSetTitleLayer(layerName) {
    rmSetTitle(layerName, "");
  }
  try {
    window.rmSetTitleLayer = rmSetTitleLayer;
    window.rmSetSpaceFeatureTitle = function (routeKey, featureName) {
      var current = parsePath(location.pathname);
      if (!current || current.key !== String(routeKey || "")) return false;
      rmSetTitle(PATH_TO_BASEMAP[current.key] || getActiveBasemapName(), featureName);
      return true;
    };
    window.rmSetSpaceLayerTitle = function (routeKey) {
      var current = parsePath(location.pathname);
      if (!current || current.key !== String(routeKey || "")) return false;
      rmSetTitleLayer(PATH_TO_BASEMAP[current.key] || getActiveBasemapName());
      return true;
    };
  } catch (_e) {}
  function parsePath(pathname) {
    var p = String(pathname || "/").replace(/^\/cz(?=\/|$)/, "").replace(/\/+$/, "");
    if (!p) p = "/";
    var parts = p.split("/").filter(Boolean);
    var key = parts[0] || "";
    var slug = parts[1] || "";
    if (VALID_PATHS.indexOf(key) === -1) key = "earth";
    return { key: key, slug: slug };
  }
  function rmPublicRouteKey(key) {
    key = String(key || "");
    return key === "eez" || key === "countries" || key === "flags" || key === "coats" ? "earth" : key;
  }
  function buildPath(key, slug) {
    key = rmPublicRouteKey(key);
    key = VALID_PATHS.indexOf(key) !== -1 ? key : "earth";
    return "/" + key + (slug ? "/" + encodeURIComponent(String(slug)) : "");
  }
  function rmQueryWithEarthEez(query) {
    try {
      var raw = String(query || "");
      if (raw.charAt(0) === "?") raw = raw.slice(1);
      var sp = new URLSearchParams(raw || "");
      var lbk = "";
      try {
        if (sp.has("lb")) lbk = "lb";
        else if (sp.has("lbf")) lbk = "lbf";
        else if (sp.has("lbc")) lbk = "lbc";
        sp.delete("lb");
        sp.delete("lbf");
        sp.delete("lbc");
      } catch (_eLb) {}
      var ids = String(sp.get("v") || "")
        .split("-")
        .map(function (s) {
          return String(s).trim();
        })
        .filter(Boolean);
      if (ids.indexOf("3") === -1) ids.push("3");
      sp.set("v", ids.join("-"));
      var qs = sp.toString();
      if (lbk) qs = qs ? qs + "&" + lbk : lbk;
      return qs ? "?" + qs : "";
    } catch (_e) {
      return query || "";
    }
  }
  function rmUrlHasCountryEez() {
    try {
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      return ids.indexOf("3") !== -1;
    } catch (_e) {}
    return false;
  }
  function getActiveBasemapName() {
    var hint = "";
    var bm = rmGetBaseMaps();
    try {
      if (window && window.__rmLastBasemapName) hint = String(window.__rmLastBasemapName || "");
    } catch (_e) {
      hint = "";
    }
    try {
      if (bm && typeof map !== "undefined" && map) {
        for (var k in bm) {
          if (bm && bm.hasOwnProperty(k) && map.hasLayer(bm[k])) return String(k);
        }
      }
    } catch (_e2) {}
    if (hint) return hint;
    return "Countries";
  }
  function rmSyncSpaceModeParamForBasemap(name) {
    try {
      var sp = new URLSearchParams(location.search || "");
      var baseName = String(name || "");
      var modeMemory = "";
      if (baseName === "Moon") {
        try {
          modeMemory = String(
            typeof window !== "undefined" && window.__rmMoonIconModeMemory ? window.__rmMoonIconModeMemory : "",
          )
            .trim()
            .toLowerCase();
        } catch (_eLS0) {
          modeMemory = "";
        }
      } else if (baseName === "Mars") {
        try {
          modeMemory = String(
            typeof window !== "undefined" && window.__rmMarsIconModeMemory ? window.__rmMarsIconModeMemory : "",
          )
            .trim()
            .toLowerCase();
        } catch (_eLS1) {
          modeMemory = "";
        }
      }
      var pathKey = BASEMAP_TO_PATH[String(name || "")] || parsePath(location.pathname).key || "earth";
      try {
        if (parsePath(location.pathname).key !== pathKey) sp.delete("v");
      } catch (_eDropV2) {}
      if ((baseName === "Moon" || baseName === "Mars") && (modeMemory === "flags" || modeMemory === "missions")) sp.set("m", modeMemory);
      else if(!/^(missions|flags)$/.test(String(sp.get("m")||""))) sp.delete("m");
      if (baseName === "Moon") {
        var projectionMemory = "";
        try {
          projectionMemory = String(
            typeof window !== "undefined" && window.__rmMoonProjectionModeMemory
              ? window.__rmMoonProjectionModeMemory
              : "",
          )
            .trim()
            .toLowerCase();
        } catch (_eLSG) {
          projectionMemory = "";
        }
        if (projectionMemory === "globe") sp.set("g", "1");
        else sp.delete("g");
      } else if (baseName === "Mars") {
        var marsProjectionMemory = "";
        try {
          marsProjectionMemory = String(
            typeof window !== "undefined" && window.__rmMarsProjectionModeMemory
              ? window.__rmMarsProjectionModeMemory
              : "",
          )
            .trim()
            .toLowerCase();
        } catch (_eLSGM) {
          marsProjectionMemory = "";
        }
        if (marsProjectionMemory === "globe") sp.set("g", "1");
        else sp.delete("g");
      } else sp.delete("g");
      var qs = sp.toString();
      var nextPath = buildPath(pathKey, parsePath(location.pathname).slug || "");
      var nextUrl = nextPath + (qs ? "?" + qs : "") + (location.hash || "");
      var curUrl = (location.pathname || "") + (location.search || "") + (location.hash || "");
      if (nextUrl !== curUrl) history.replaceState(null, "", nextUrl);
    } catch (_eMoonMode) {}
  }
  function rmRememberBasemapView(name) {
    try {
      if (!name || typeof map === "undefined" || !map || !map.getCenter || !map.getZoom) return;
      var c = map.getCenter();
      if (!c) return;
      window.__rmBasemapViews = window.__rmBasemapViews || {};
      window.__rmBasemapViews[String(name)] = { lat: c.lat, lng: c.lng, z: map.getZoom() };
    } catch (_eView) {}
  }
  var rmBasemapRequest=0;
  function setBasemapByName(name) {
    var request=++rmBasemapRequest;
    var bm = rmGetBaseMaps();
    if (!bm || typeof map === "undefined" || !map) return;
    var prevName = "";
    try {
      prevName = getActiveBasemapName();
      if (prevName && name && String(prevName) !== String(name)) {
        rmRememberBasemapView(prevName);
        try {
          if (typeof window !== "undefined" && typeof window.rmCoordsHardOff === "function") window.rmCoordsHardOff();
        } catch (_eCTE) {}
        try {
          if (typeof window !== "undefined" && typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff();
        } catch (_eMTE) {}
      }
    } catch (_eTopTools) {}
    try {
      var need = null;
      if (name === "Mars") need = { url: "data/mars.js?v=20261129-space-wiki-3", init: "rmInit_mars", flag: "layer_mars" };
      else if (name === "Moon") need = { url: "data/moon.js?v=20261129-space-wiki-3", init: "rmInit_moon", flag: "layer_moon" };
      else if (name === "Solar System") need = { url: "data/solar-js.js?v=20261018-native-host-1", init: "rmInit_balls", flag: "layer_balls" };
      else if (name === "Nearest Stars")
        need = { url: "data/stars.js?v=20261129-space-wiki-3", init: "rmInit_stars", flag: "layer_stars" };
      else if (name === "Milky Way")
        need = { url: "data/milkyway.js?v=20261129-space-wiki-3", init: "rmInit_milkyway_0", flag: "layer_milkyway_0" };
      else if (name === "Local Galaxies")
        need = { url: "data/localgroup.js?v=20261129-space-wiki-3", init: "rmInit_localgroup", flag: "layer_localgroup" };
      else if (name === "Laniakea Supercluster")
        need = { url: "data/laniakea.js?v=20261129-space-wiki-3", init: "rmInit_laniakea", flag: "layer_laniakea" };
      else if (name === "Universe")
        need = { url: "data/universe.js?v=20261207-universe-structure-images-3", init: "rmInit_universe", flag: "layer_universe" };
      if (need) {
        var already = false;
        try {
          already = !!window[need.flag];
        } catch (_e0) {
          already = false;
        }
        if (!already && typeof window.rmLoadScriptOnce === "function") {
          window.rmLoadScriptOnce(need.url, function (ok) {
            if (ok === false || request !== rmBasemapRequest) return;
            try {
              if (!window[need.flag] && typeof window[need.init] === "function") window[need.init]();
            } catch (_e2) {}
            try {
              var activeAfterLoad = "";
              try {
                activeAfterLoad = getActiveBasemapName();
              } catch (_eAAL) {}
              if(activeAfterLoad&&String(activeAfterLoad)!==String(name))return;
              var mapsAfterLoad = rmGetBaseMaps();
              var targetAfterLoad = mapsAfterLoad && mapsAfterLoad[name] ? mapsAfterLoad[name] : null;
              if (
                !activeAfterLoad ||
                String(activeAfterLoad) !== String(name) ||
                (targetAfterLoad && !map.hasLayer(targetAfterLoad))
              ) {
                setBasemapByName(name);
              }
            } catch (_e3) {}
          });
        }
        try {
          if (typeof window[need.init] === "function") window[need.init]();
        } catch (_e4) {}
      }
    } catch (_e1) {}
    var target = bm[name];
    if (!target) return;
    for (var k in bm) {
      if (!bm.hasOwnProperty(k)) continue;
      var lyr = bm[k];
      if (!lyr) continue;
      if (k === name) continue;
      if (map.hasLayer(lyr)) map.removeLayer(lyr);
    }
    if (!map.hasLayer(target)) map.addLayer(target);
    try {
      window.__rmLastBasemapName = String(name);
    } catch (_e) {}
    try {
      if (map && typeof map.fire === "function")
        map.fire("baselayerchange", { name: String(name), layer: target, previousName: prevName });
    } catch (_eEvt) {}
    try {
      rmSyncSpaceModeParamForBasemap(name);
    } catch (_eMoonParam) {}
  }
  try {
    window.setBasemapByName = setBasemapByName;
  } catch (_e) {}
  function rmNormalizeSlug(v) {
    var s = String(v || "");
    if (!s) return "";
    try {
      s = decodeURIComponent(s);
    } catch (_e) {}
    return slugify(s);
  }
  function rmPickFeatureId(layerKey, props) {
    if (!props) return "";
    layerKey = String(layerKey || "");
    if (layerKey === "earth" || layerKey === "countries" || layerKey === "eez" || layerKey === "flags" || layerKey === "coats") {
      return String(props.name || props.title || "");
    }
    if (props.id != null && String(props.id).trim()) return String(props.id);
    if (props.slug) return String(props.slug);
    return String(props.gid || props.fid || props.name || props.title || "");
  }
  function rmLayerIdPrefixes(layerKey) {
    var lk = String(layerKey || "");
    if (lk === "earth") lk = "countries";
    var out = [];
    function add(x) {
      if (!x) return;
      if (out.indexOf(x) === -1) out.push(x);
    }
    if (lk === "countries" || lk === "flags" || lk === "coats") {
      add("country-");
      return out;
    }
    if (lk === "milkyway") {
      add("milkyway-");
      return out;
    }
    if (lk === "local-group") {
      add("localgroup-");
      add("laniakea-");
      add("local-group-");
      return out;
    }
    var s = slugify(lk);
    if (s) {
      add(s + "-");
      if (s.indexOf("-") !== -1) add(s.replace(/-/g, "") + "-");
    }
    return out;
  }
  function rmSlugForFeature(layerKey, props) {
    var s = rmNormalizeSlug(rmPickFeatureId(layerKey, props));
    var prefs = rmLayerIdPrefixes(layerKey);
    for (var i = 0; i < prefs.length; i++) {
      var pre = prefs[i];
      if (s && pre && s.indexOf(pre) === 0) return s.slice(pre.length);
    }
    return s;
  }
  function rmFeatureMatchesSlug(layerKey, props, slugNorm) {
    try {
      if (!props || !slugNorm) return false;
      var primary = rmSlugForFeature(layerKey, props);
      if (primary && primary === slugNorm) return true;
      var lk = String(layerKey || "").toLowerCase();
      if (lk !== "countries" && lk !== "eez" && lk !== "earth") return false;
      var aliases = [props.id, props.code2, props.iso2, props.iso_a2, props.adm0_a3];
      for (var i = 0; i < aliases.length; i++) {
        if (aliases[i] != null && rmNormalizeSlug(aliases[i]) === slugNorm) return true;
      }
    } catch (_e) {}
    return false;
  }
  try {
    window.rmSlugForFeature = rmSlugForFeature;
  } catch (_e) {}
  function rmRouteKeyForPopupLayer(layer, fallbackName) {
    try {
      if (layer && layer.__rmRouteKey) return String(layer.__rmRouteKey);
      var props = layer && layer.feature && layer.feature.properties ? layer.feature.properties : null;
      if (props && props.__rm_route) return String(props.__rm_route);
    } catch (_e) {}
    return BASEMAP_TO_PATH[String(fallbackName || "")] || "earth";
  }
  function findFeatureLayerBySlug(layerKey, slug) {
    if (String(layerKey || "") === "earth") layerKey = "countries";
    slug = String(slug || "");
    if (!slug) return null;
    var slugNorm = rmNormalizeSlug(slug);
    if (!slugNorm) return null;
    var found = null;
    if (String(layerKey || "") === "countries") {
      try {
        var idsGlobe = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
        var wantsGlobe = idsGlobe.indexOf("1") !== -1;
        var wantsEezGlobe = wantsGlobe && idsGlobe.indexOf("3") !== -1;
        var globeLayer =
          typeof window !== "undefined"
            ? (wantsEezGlobe ? window.layer_eez_globe : window.layer_countries_globe)
            : null;
        var globeRouteKey = wantsEezGlobe ? "eez" : "countries";
        var iconRouteMode = idsGlobe.indexOf("6") !== -1 ? "coats" : idsGlobe.indexOf("5") !== -1 ? "flags" : "";
        // A 3D URL must never fall through to the hidden flat-map marker
        // layers below while the globe script/layer is still initializing.
        // Returning null keeps the outer route lookup retrying the same owner.
        if (wantsGlobe && (!globeLayer || typeof globeLayer.findFeatureBySlug !== "function")) return null;
        if (wantsGlobe) {
          var gf = globeLayer.findFeatureBySlug(slugNorm, globeRouteKey);
          if (!gf && idsGlobe.indexOf("4") !== -1 && !iconRouteMode && !wantsEezGlobe &&
              globeLayer && typeof globeLayer._findCapitalBySlug === "function" &&
              typeof globeLayer._openCapitalPopupForFeature === "function") {
            var capitalFeature3d = globeLayer._findCapitalBySlug(slugNorm);
            if (capitalFeature3d) {
              return {
                feature: capitalFeature3d,
                _map: globeLayer._map || null,
                __rmRouteKey: "capitals",
                __rmEarthCapitalRoute: true,
                /* Capitals are canvas/HTML labels owned by the custom globe,
                   not Leaflet markers. Wait for the same scene and overlay
                   readiness the click path requires before consuming URL. */
                getPopup: function () {
                  if (!globeLayer._container || !globeLayer._container.isConnected ||
                      !globeLayer._camera || !globeLayer._capitalsVisible) return null;
                  return true;
                },
                getBounds: function () {
                  var coords = capitalFeature3d.geometry && capitalFeature3d.geometry.coordinates || [];
                  var ll = RMCore && RMCore.latLng
                    ? RMCore.latLng(Number(coords[1]) || 0, Number(coords[0]) || 0)
                    : { lat: Number(coords[1]) || 0, lng: Number(coords[0]) || 0 };
                  return { getCenter: function () { return ll; } };
                },
                openPopup: function () {
                  if (window.RMSceneHost && typeof window.RMSceneHost.openDetail === "function") {
                    var capitalResult = window.RMSceneHost.openDetail(
                      { mapKey: "earth", projection: "3d" },
                      { id: slugNorm, slug: slugNorm },
                      { source: "route" }
                    );
                    if (capitalResult && capitalResult.status === "opened") return true;
                  }
                  return globeLayer._openCapitalPopupForFeature(capitalFeature3d, true) === true;
                },
              };
            }
          }
          if (!gf) return null;
          if (gf && typeof globeLayer.openFeaturePopupBySlug === "function") {
            return {
              feature: gf,
              /* This is a route adapter around a custom Leaflet layer, not a
                 Leaflet feature layer itself. Report readiness from the real
                 globe so applyUrlToState keeps retrying until onAdd has built
                 its canvas, camera, and attached container. */
              _map: globeLayer._map || null,
              __rmRouteKey: globeRouteKey,
              __rmEarthIconRoute: !!iconRouteMode,
              getPopup: function () {
                var globeReady = globeLayer._container &&
                  globeLayer._container.isConnected &&
                  globeLayer._camera;
                if (!globeReady) return null;
                if (iconRouteMode && (
                  globeLayer._iconMode !== iconRouteMode ||
                  !globeLayer._iconLabelsBuilt ||
                  !globeLayer._iconLabelsBuilt[iconRouteMode]
                )) return null;
                return true;
              },
              getBounds: function () {
                var c = globeLayer.getFeatureCenter ? globeLayer.getFeatureCenter(gf) : null;
                var ll =
                  RMCore && RMCore.latLng
                    ? RMCore.latLng((c && c.lat) || 0, (c && c.lon) || 0)
                    : { lat: (c && c.lat) || 0, lng: (c && c.lon) || 0 };
                return {
                  getCenter: function () {
                    return ll;
                  },
                };
              },
              openPopup: function (latlng) {
                if (window.RMSceneHost && typeof window.RMSceneHost.openDetail === "function") {
                  var hostResult = window.RMSceneHost.openDetail({ mapKey: "earth", projection: "3d" }, { id: slugNorm, slug: slugNorm }, { source: "route" });
                  if (hostResult && hostResult.status === "opened") return true;
                }
                if (iconRouteMode) {
                  if (
                    globeLayer._iconMode !== iconRouteMode ||
                    !globeLayer._iconLabelsBuilt ||
                    !globeLayer._iconLabelsBuilt[iconRouteMode] ||
                    typeof globeLayer._openIconPopupForFeature !== "function"
                  ) return false;
                  return globeLayer._openIconPopupForFeature(gf) === true;
                }
                try {
                  var target =
                    latlng || (this.getBounds && this.getBounds().getCenter ? this.getBounds().getCenter() : null);
                  if (
                    target &&
                    target.lat != null &&
                    target.lng != null &&
                    typeof globeLayer.setViewLatLng === "function"
                  ) {
                    var z = map && typeof map.getZoom === "function" ? map.getZoom() : 3;
                    globeLayer.setViewLatLng(Number(target.lat), Number(target.lng), z, true);
                  }
                } catch (_eGlobePopupView) {}
                if (
                  latlng &&
                  typeof globeLayer.openFeaturePopupBySlugAtView === "function" &&
                  globeLayer.openFeaturePopupBySlugAtView(slugNorm, globeRouteKey, latlng)
                )
                  return true;
                return globeLayer.openFeaturePopupBySlug(slugNorm, globeRouteKey) === true;
              },
            };
          }
          return null;
        }
      } catch (_eGlobeRoute) {}
      try {
        var idsC = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
        var spheresC = idsC.indexOf("2") !== -1;
        if (idsC.indexOf("4") !== -1) {
          try {
            if (typeof window !== "undefined") {
              if (spheresC && typeof window.rmInit_capitals_spheres === "function") window.rmInit_capitals_spheres();
              if (!spheresC && typeof window.rmInit_capitals === "function") window.rmInit_capitals();
            }
          } catch (_eCapInit) {}
          if (typeof window !== "undefined" && spheresC && window.layer_capitals_spheres) {
            findIn(window.layer_capitals_spheres);
            if (found) return found;
          }
          if (typeof window !== "undefined" && window.layer_capitals) {
            findIn(window.layer_capitals);
            if (found) return found;
          }
        }
        if (idsC.indexOf("5") !== -1) {
          try {
            if (
              typeof window !== "undefined" &&
              spheresC &&
              typeof window.rmInit_centroids_spheres_flags === "function"
            )
              window.rmInit_centroids_spheres_flags();
          } catch (_eFlagInit) {}
          if (typeof window !== "undefined" && spheresC && window.layer_centroids_spheres_flags) {
            findIn(window.layer_centroids_spheres_flags);
            if (found) return found;
          }
          if (typeof window !== "undefined" && window.layer_centroids_map) {
            findIn(window.layer_centroids_map);
            if (found) return found;
          }
        }
        if (idsC.indexOf("6") !== -1) {
          try {
            if (typeof window !== "undefined" && spheresC && typeof window.rmInit_coaty_spheres === "function")
              window.rmInit_coaty_spheres();
          } catch (_eCoatInit) {}
          if (typeof window !== "undefined" && spheresC && window.layer_coaty_spheres) {
            findIn(window.layer_coaty_spheres);
            if (found) return found;
          }
          if (typeof window !== "undefined" && window.layer_coaty_1) {
            findIn(window.layer_coaty_1);
            if (found) return found;
          }
        }
      } catch (_eCountryExtraFind) {}
    }
    var astronomyNames={solar:'solar',stars:'stars',milkyway:'milkyway','local-group':'localgroup',localgroup:'localgroup',laniakea:'laniakea',universe:'universe'};
    if(astronomyNames[layerKey] && window.RMRouteIdentity.hasLayer(new URLSearchParams(location.search||'').get('v'),"2")){
      var scene=window['layer_'+astronomyNames[layerKey]+'_3d'];
      if(!scene || !map.hasLayer(scene))return null;
      var objects=scene._bodies || (scene._features?scene._features():[]);
      for(var objectIndex=0;objectIndex<objects.length;objectIndex++){
        var obj=objects[objectIndex],feature=obj.feature||obj,props=feature.properties||{};
        if(rmFeatureMatchesSlug(layerKey,props,slugNorm))return {feature:{properties:props},_map:map,getPopup:function(){return true;},openPopup:(function(item){return function(){map.closePopup();scene._showFeaturePopup(item,0,0);};})(obj)};
      }
      return null;
    }
    var spaceGlobeKey = String(layerKey || "");
    if (spaceGlobeKey === "moon" || spaceGlobeKey === "mars") {
      try {
        var wantsSpaceGlobe = String(new URLSearchParams(location.search || "").get("g") || "") === "1";
        var spaceGlobeLayer =
          typeof window !== "undefined"
            ? spaceGlobeKey === "moon"
              ? window.layer_moon_globe
              : window.layer_mars_globe
            : null;
        // A 3D route must wait for the 3D scene; never open a hidden 2D detail.
        if (wantsSpaceGlobe && (!spaceGlobeLayer || !spaceGlobeLayer._container || !spaceGlobeLayer._container.isConnected || !spaceGlobeLayer._camera)) return null;
        if (wantsSpaceGlobe && spaceGlobeLayer && typeof spaceGlobeLayer.findFeatureBySlug === "function") {
          var sgf = spaceGlobeLayer.findFeatureBySlug(slugNorm);
          if (sgf && typeof spaceGlobeLayer.openFeaturePopupBySlug === "function") {
            return {
              feature: sgf,
              _map: map || null,
              getPopup: function () {
                return true;
              },
              getBounds: function () {
                var c = spaceGlobeLayer.getFeatureCenter ? spaceGlobeLayer.getFeatureCenter(sgf) : null;
                var ll =
                  RMCore && RMCore.latLng
                    ? RMCore.latLng((c && c.lat) || 0, (c && c.lng) || 0)
                    : { lat: (c && c.lat) || 0, lng: (c && c.lng) || 0 };
                return {
                  getCenter: function () {
                    return ll;
                  },
                };
              },
              openPopup: function () {
                var wide = (spaceGlobeLayer._container ? spaceGlobeLayer._container.clientWidth : window.innerWidth || 0) > 700;
                if (wide && typeof spaceGlobeLayer.openFeaturePopupBySlugAtCurrentView === "function")
                  spaceGlobeLayer.openFeaturePopupBySlugAtCurrentView(slugNorm);
                else spaceGlobeLayer.openFeaturePopupBySlug(slugNorm);
              },
            };
          }
        }
        if (wantsSpaceGlobe) return null;
      } catch (_eSpaceGlobeRoute) {}
    }
    if (String(layerKey || "") === "countries" && rmUrlHasCountryEez()) {
      try {
        if (typeof window !== "undefined" && window.layer_eez_map) {
          var __ez = window.layer_eez_map;
          if (__ez && __ez.eachLayer) {
            __ez.eachLayer(function (child) {
              if (found) return;
              if (child && child.feature && child.feature.properties) {
                if (rmFeatureMatchesSlug("eez", child.feature.properties, slugNorm)) found = child;
              }
            });
          }
          if (found) return found;
        }
      } catch (_e_eez_public) {}
    }
    if (String(layerKey || "") === "countries" && rmUrlHasCountryEez()) return null;
    if (String(layerKey || "") === "eez") {
      try {
        if (typeof window !== "undefined" && window.layer_eez_map) {
          var __c = window.layer_eez_map;
          if (__c && __c.eachLayer) {
            __c.eachLayer(function (child) {
              if (found) return;
              if (child && child.feature && child.feature.properties) {
                if (rmFeatureMatchesSlug("eez", child.feature.properties, slugNorm)) found = child;
              }
            });
          }
          return found;
        }
      } catch (_e_eez) {}
      return null;
    }
    function findIn(container) {
      if (!container || found) return;
      if (container.eachLayer) {
        container.eachLayer(function (child) {
          if (found) return;
          if (child && child.eachLayer) findIn(child);
          else {
            if (!child || !child.feature || !child.feature.properties) return;
            if (rmFeatureMatchesSlug(layerKey, child.feature.properties, slugNorm)) found = child;
          }
        });
      }
    }
    try {
      if (layerKey === "flags" && typeof window !== "undefined" && window.layer_centroids_map) {
        findIn(window.layer_centroids_map);
        if (found) return found;
      }
      if (layerKey === "coats" && typeof window !== "undefined" && window.layer_coaty_1) {
        findIn(window.layer_coaty_1);
        if (found) return found;
      }
      if (layerKey === "mars" && typeof window !== "undefined" && window.layer_mars) {
        findIn(window.layer_mars);
        if (found) return found;
      }
      if (layerKey === "countries" && typeof window !== "undefined" && window.layer_staty_1) {
        findIn(window.layer_staty_1);
        if (found) return found;
      }
      if (layerKey === "eez" && typeof window !== "undefined" && window.layer_eez_map) {
        findIn(window.layer_eez_map);
        if (found) return found;
      }
    } catch (_e0) {}
    var activeName = PATH_TO_BASEMAP[layerKey] || "Countries";
    var __bm = rmGetBaseMaps();
    var group = __bm ? __bm[activeName] : null;
    if (!group || !group.eachLayer) return null;
    findIn(group);
    return found;
  }
  var rmApplyingUrl = false;
  var rmApplyGeneration = 0;
  var rmRouteRestoreGuard = null;
  function rmRestoreGuardActive(){return !!(rmRouteRestoreGuard && rmRouteRestoreGuard.generation===rmApplyGeneration && rmRouteRestoreGuard.path===location.pathname && Date.now()<rmRouteRestoreGuard.deadline);}
  // User input owns the selection as soon as the user interacts with the map.
  document.addEventListener('pointerdown',function(event){if(event.isTrusted&&rmRouteRestoreGuard){rmRouteRestoreGuard.cancelled=true;rmRouteRestoreGuard=null;}},true);
  document.addEventListener('keydown',function(event){if(event.isTrusted&&rmRouteRestoreGuard&&/^(Escape|ArrowLeft|ArrowRight)$/.test(event.key)){rmRouteRestoreGuard.cancelled=true;rmRouteRestoreGuard=null;}},true);
  var rmInternalNav = false;
  var __rmBootTs = Date.now();
  var rmPendingPopup = null;
  window.rmCancelProjectionDetail = function () {
    ++rmApplyGeneration;
    rmApplyingUrl = false;
    rmPendingPopup = null;
    rmPopupUrlClearUntil = Date.now() + 1600;
  };
  var rmPopupUrlClearUntil = 0;
  function rmShouldSuppressPopupSlug() {
    try {
      return rmPopupUrlClearUntil && Date.now() < rmPopupUrlClearUntil;
    } catch (_e) {
      return false;
    }
  }
  function rmSlugForCurrentPopup(fallbackSlug) {
    try {
      var cur = "";
      try {
        cur = parsePath(location.pathname).slug || "";
      } catch (_eCur) {
        cur = "";
      }
      if (!rmShouldSuppressPopupSlug() && cur) return decodeURIComponent(cur);
      if (!rmShouldSuppressPopupSlug() && fallbackSlug) return decodeURIComponent(String(fallbackSlug));
      var popup = map && map._popup ? map._popup : null;
      var src = popup && popup._source ? popup._source : null;
      var props = src && src.feature && src.feature.properties ? src.feature.properties : null;
      if (!props) return "";
      var key = rmRouteKeyForPopupLayer(src, getActiveBasemapName());
      var slug = rmSlugForFeature(key, props);
      return slug ? decodeURIComponent(String(slug)) : "";
    } catch (_e) {
      return fallbackSlug ? String(fallbackSlug) : "";
    }
  }
  function rmFlushPendingPopup(reason) {
    try {
      if (!rmPendingPopup) return;
      if (rmApplyingUrl) return;
      var pp = rmPendingPopup;
      rmPendingPopup = null;
      rmLog("pendingPopup.flush", {
        reason: reason || "",
        key: pp.key,
        slug: pp.slug,
        title: pp.title || "",
        ll: pp.ll || null,
        lastUrl: lastUrl || "",
        href: location && location.href ? location.href : "",
      });
      try {
        if (pp.title) rmSetTitle(getActiveBasemapName(), pp.title);
      } catch (_eT) {}
      syncUrlPush({
        layerKey: pp.key,
        slug: pp.slug,
        lat: pp.ll ? pp.ll.lat : undefined,
        lng: pp.ll ? pp.ll.lng : undefined,
        z: undefined,
      });
    } catch (_e) {
      try {
        rmLog("pendingPopup.flush_err", { msg: String(_e && _e.message ? _e.message : _e) });
      } catch (_e2) {}
    }
  }
  function rmNavNeedsFullLoad(url) {
    try {
      var next = new URL(String(url || ""), location.href);
      var curSeg =
        String(location.pathname || "/")
          .replace(/^\/+|\/+$/g, "")
          .split("/")[0] || "";
      var nextSeg =
        String(next.pathname || "/")
          .replace(/^\/+|\/+$/g, "")
          .split("/")[0] || "";
      var curKey = VALID_PATHS.indexOf(curSeg) !== -1 ? curSeg : "earth";
      var nextKey = VALID_PATHS.indexOf(nextSeg) !== -1 ? nextSeg : "earth";
      if (curKey === nextKey) return false;
      if (curKey === "stars" || nextKey === "stars") return true;
    } catch (_e) {}
    return false;
  }
  function rmPreserveMapsMenu(url) {
    try {
      var panel = document.querySelector(".rm-maps-control");
      sessionStorage.setItem("rmMapsMenuNavigation", JSON.stringify({
        url: new URL(url, location.href).href,
        expanded: !!(panel && panel.classList.contains("mm-control-layers-expanded")),
        time: Date.now()
      }));
    } catch (_e) {}
  }
  function rmReplace(url) {
    rmInternalNav = true;
    try {
      if (String(url || "").indexOf("#") === -1) url = String(url || "") + (location.hash || "");
    } catch (_eH) {}
    try {
      if (rmNavNeedsFullLoad(url)) {
        try { if (window.rmMapViewStateIsolation && window.rmMapViewStateIsolation.prepareFullNavigation) url = window.rmMapViewStateIsolation.prepareFullNavigation(url); } catch (_ePrepare) {}
        rmPreserveMapsMenu(url);
        location.replace(url);
        return;
      }
    } catch (_eFL0) {}
    history.replaceState(null, "", url);
    rmInternalNav = false;
  }
  function rmPush(url) {
    rmInternalNav = true;
    try {
      if (String(url || "").indexOf("#") === -1) url = String(url || "") + (location.hash || "");
    } catch (_eH) {}
    try {
      if (rmNavNeedsFullLoad(url)) {
        try { if (window.rmMapViewStateIsolation && window.rmMapViewStateIsolation.prepareFullNavigation) url = window.rmMapViewStateIsolation.prepareFullNavigation(url); } catch (_ePrepare) {}
        rmPreserveMapsMenu(url);
        location.assign(url);
        return;
      }
    } catch (_eFL1) {}
    history.pushState(null, "", url);
    rmInternalNav = false;
  }
  function applyUrlToState() {
    if (typeof map === "undefined" || !map) return;
    rmRouteRestoreGuard = null;
    var applyGeneration = ++rmApplyGeneration;
    rmApplyingUrl = true;
    rmLog("applyUrl.start", { href: location && location.href ? location.href : "" });
    (function () {
      var done = false;
      function end() {
        if (done) return;
        done = true;
        if (applyGeneration !== rmApplyGeneration) return;
        rmApplyingUrl = false;
        try {
          rmFlushPendingPopup("applyUrl.end");
        } catch (_eF) {}
      }
      try {
        map.once("moveend", function () {
          requestAnimationFrame(function () {
            try {
              map.once("moveend", end);
            } catch (_e0) {
              end();
            }
            setTimeout(end, 1500);
          });
        });
        setTimeout(end, 2500);
      } catch (_e1) {
        setTimeout(end, 600);
      }
    })();
    /* Explicit Earth links may intentionally have no thematic overlay.
       Never infer Countries from projection or from a missing empty marker. */
    var urlSearchAtStart = String(location.search || "");
    var p = parsePath(location.pathname);
    var q = parseQuery(urlSearchAtStart);
    if(window.__rmEarthEntryHomePending){
      window.__rmEarthEntryHomePending=false;
      var entryRoute=window.RMRouteIdentity.resolve(location.href);
      if(entryRoute&&entryRoute.key==='earth'&&entryRoute.projection==='2d'&&!entryRoute.slug){
        var entrySize=map.getSize(),entryHome=window.rmEarthHomeView(entrySize.x,entrySize.y);
        q.lat=entryHome.center[0];q.lng=entryHome.center[1];q.z=entryHome.zoom;
      }
    }
    try {
      window.__rmLbRouteRestorePending = !!(q && q.lb_key);
      if (window.__rmLbRouteRestorePending) {
        setTimeout(function () {
          if(applyGeneration===rmApplyGeneration)window.__rmLbRouteRestorePending = false;
        }, p.key==="earth"?75000:32000);
      }
    } catch (_eLbRestorePending) {}
    try {
      var currentEarthIds = String(new URLSearchParams(urlSearchAtStart).get("v") || "").split("-");
      window.__rmEarthCapitalRouteOwned = p.key === "earth" && !!p.slug &&
        currentEarthIds.indexOf("1") !== -1 && currentEarthIds.indexOf("4") !== -1 &&
        currentEarthIds.indexOf("3") === -1 && currentEarthIds.indexOf("5") === -1 && currentEarthIds.indexOf("6") === -1;
      if (window.__rmEarthCapitalRouteOwned) window.__rmCountriesLayerStateSettled = false;
    } catch (_eCurrentCapitalsRoute) { window.__rmEarthCapitalRouteOwned = false; }
    rmLog("url.parsed", { path: location.pathname, search: urlSearchAtStart, key: p.key, slug: p.slug, q: q });
    try {
      if (q && q.lb_dirty) {
        var spN = new URLSearchParams(location.search || "");
        spN.delete("lb");
        spN.delete("lbf");
        spN.delete("lbc");
        var qsN = spN.toString();
        var kN = q.lb_key ? String(q.lb_key) : "";
        if (kN === "lb" || kN === "lbf" || kN === "lbc") {
          qsN = qsN ? qsN + "&" + kN : kN;
        }
        history.replaceState(null, "", location.pathname + (qsN ? "?" + qsN : "") + (location.hash || ""));
      }
    } catch (_eNormLb) {}
    var name = PATH_TO_BASEMAP[p.key] || "Countries";
    try {
      window.__rmLastBasemapName = name;
    } catch (_e0) {}
    rmLog("basemap.set", { name: name });
    setBasemapByName(name);
    rmLog("basemap.set.done", { active: getActiveBasemapName() });
    rmSetTitleLayer(name);
    try {
      if (name === "Countries") {
        var spV = new URLSearchParams(urlSearchAtStart);
        var vRaw = String(spV.get("v") || "");
        var partsV = vRaw ? vRaw.split("-") : [];
        var hasVParam = spV.has("v");
        var hasUrlBase =
          partsV.indexOf("31") !== -1 ||
          partsV.indexOf("32") !== -1 ||
          partsV.indexOf("33") !== -1 ||
          partsV.indexOf("34") !== -1 ||
          partsV.indexOf("35") !== -1 ||
          partsV.indexOf("36") !== -1 || partsV.indexOf("62") !== -1;
        var baseKey = "blank";
        baseKey =
          partsV.indexOf("31") !== -1
            ? "physical"
            : partsV.indexOf("32") !== -1
              ? "photo"
              : partsV.indexOf("33") !== -1
                ? "osm"
                : partsV.indexOf("34") !== -1
                  ? "night"
                  : partsV.indexOf("35") !== -1
                    ? "dark" : partsV.indexOf("62") !== -1 ? "light"
                    : partsV.indexOf("36") !== -1
                      ? "blank"
                      : "";
        if (!baseKey) {
          try {
            baseKey = String(localStorage.getItem("rm_countries_bg_v1") || "");
          } catch (_eSavedBase) {
            baseKey = "";
          }
          if (
            baseKey !== "physical" &&
            baseKey !== "photo" &&
            baseKey !== "osm" &&
            baseKey !== "night" &&
            baseKey !== "dark" && baseKey !== "light" &&
            baseKey !== "blank"
          )
            baseKey = "blank";
        }
        try {
          localStorage.setItem("rm_countries_bg_v1", baseKey);
        } catch (_eStoreBase) {}
        try {
          if (!hasVParam || hasUrlBase) {
            var baseId =
              baseKey === "photo"
                ? "32"
                : baseKey === "osm"
                  ? "33"
                  : baseKey === "night"
                    ? "34"
                    : baseKey === "dark"
                      ? "35" : baseKey === "light" ? "62"
                      : baseKey === "blank"
                        ? "36"
                        : "31";
            var keptIds = partsV.filter(function (id) {
              return id !== "31" && id !== "32" && id !== "33" && id !== "34" && id !== "35" && id !== "36" && id !== "62";
            });
            if (
              !hasVParam &&
              keptIds.indexOf("37") === -1 &&
              keptIds.indexOf("3") === -1 &&
              keptIds.indexOf("4") === -1 &&
              keptIds.indexOf("5") === -1 &&
              keptIds.indexOf("6") === -1
            )
              keptIds.push("37");
            keptIds.unshift(baseId);
            spV.set("v", keptIds.join("-"));
            var baseQs = spV.toString();
            history.replaceState(null, "", location.pathname + (baseQs ? "?" + baseQs : "") + (location.hash || ""));
            lastUrl = location.pathname + (baseQs ? "?" + baseQs : "") + (location.hash || "");
          }
        } catch (_eBaseUrl) {}
        if (typeof window !== "undefined" && typeof window.rmSetEarthBase === "function")
          window.rmSetEarthBase(baseKey);
      }
    } catch (_eEV) {}
    /* Replace former wide-screen defaults on sub-wide flat-map routes while
       preserving genuinely navigated URL views and separate 3D cameras. */
    try {
      var responsiveDefaultQuery = new URLSearchParams(urlSearchAtStart || "");
      var explicitPlanetGlobeWithoutZoom = (p.key === "moon" || p.key === "mars") &&
        responsiveDefaultQuery.get("g") === "1" && !responsiveDefaultQuery.has("z");
      if (explicitPlanetGlobeWithoutZoom) {
        q.z = 6;
        if (q.lat == null) q.lat = p.key === "moon" ? -0.338227543 : 26;
        if (q.lng == null) q.lng = p.key === "moon" ? -0.17578125 : 11;
        responsiveDefaultQuery.set("z", String(q.z));
        responsiveDefaultQuery.set("lat", String(q.lat));
        responsiveDefaultQuery.set("lng", String(q.lng));
        history.replaceState(null, "", location.pathname + "?" + responsiveDefaultQuery.toString() + (location.hash || ""));
      }
      var oldFlatDefaults = {
        moon:[26,11,3],mars:[26,11,3],solar:[39.859155,1.450195,5],
        stars:[1.6448,7.7822,3],milkyway:[26,11,3],"local-group":[26,11,3],
        laniakea:[26,11,3],universe:[26,11,3]
      };
      var routeIs3d = ((/^(solar|stars|milkyway|local-group|laniakea|universe)$/.test(p.key)) && window.RMRouteIdentity.hasLayer(responsiveDefaultQuery.get("v"),"2")) ||
        ((p.key === "moon" || p.key === "mars") && responsiveDefaultQuery.get("g") === "1") ||
        (p.key === "earth" && String(responsiveDefaultQuery.get("v") || "").split("-").indexOf("1") !== -1);
      var oldFlatDefault = oldFlatDefaults[p.key];
      var legacyLaniakeaDefault = p.key === "laniakea" &&
        q.z === 3 && q.lat === -10.268999 && q.lng === -10.445313;
      var shouldReplaceDefault = legacyLaniakeaDefault || (map.getSize().x <= 1000 && oldFlatDefault &&
          q.z === oldFlatDefault[2] && q.lat === oldFlatDefault[0] && q.lng === oldFlatDefault[1]);
      if (!routeIs3d && shouldReplaceDefault &&
          typeof window.rmDefaultViewForBasemap === "function") {
        var responsiveNames = {earth:"Earth",moon:"Moon",mars:"Mars",solar:"Solar System",stars:"Nearest Stars",milkyway:"Milky Way","local-group":"Local Galaxies",laniakea:"Laniakea Supercluster",universe:"Universe"};
        var responsiveView = window.rmDefaultViewForBasemap(responsiveNames[p.key], "map");
        if (responsiveView && responsiveView.center) {
          q.lat = Number(responsiveView.center[0]);
          q.lng = Number(responsiveView.center[1]);
          q.z = Number(responsiveView.zoom);
          responsiveDefaultQuery.set("lat", String(q.lat));
          responsiveDefaultQuery.set("lng", String(q.lng));
          responsiveDefaultQuery.set("z", String(q.z));
          history.replaceState(null, "", location.pathname + "?" + responsiveDefaultQuery.toString() + (location.hash || ""));
        }
      }
    } catch (_eResponsiveDefault) {}
    if (q.z != null && q.lat != null && q.lng != null) {
      rmLog("map.setView", { lat: q.lat, lng: q.lng, z: q.z });
      var earthFlatCamera=p.key==='earth'&&window.RMRouteIdentity.resolve(location.href).projection==='2d';
      var oldSnap=map.options.zoomSnap;
      if(earthFlatCamera)map.options.zoomSnap=0;
      try{map.setView([q.lat, q.lng], q.z, { animate: false });}finally{if(earthFlatCamera)map.options.zoomSnap=oldSnap;}
      if(p.key==='earth'&&String(new URLSearchParams(location.search).get('v')||'').split('-').indexOf('1')<0&&window.rmEarthFlatApplyView)rmEarthFlatApplyView(q.lat,q.lng,q.z);
      if((p.key === 'moon'||p.key === 'mars'||p.key === 'universe'||p.key === 'laniakea'||p.key === 'local-group'||p.key === 'milkyway'||p.key === 'stars'||p.key === 'solar') && (/^(moon|mars)$/.test(p.key)?new URLSearchParams(location.search).get('g')!=='1':!window.RMRouteIdentity.hasLayer(new URLSearchParams(location.search).get('v'),"2"))){var flatApply=window[p.key==='moon'?'rmMoonFlatApplyView':p.key==='mars'?'rmMarsFlatApplyView':p.key==='solar'?'rmSolarFlatApplyView':p.key==='stars'?'rmStarsFlatApplyView':p.key==='milkyway'?'rmMilkyWayFlatApplyView':p.key==='local-group'?'rmLocalGroupFlatApplyView':p.key==='universe'?'rmUniverseFlatApplyView':'rmLaniakeaFlatApplyView'];if(flatApply)flatApply(q.lat,q.lng,q.z);}
      try {
        var urlViewLayer = null;
        if (p.key === "earth") {
          var urlViewParts = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
          urlViewLayer =
            urlViewParts.indexOf("1") !== -1
              ? urlViewParts.indexOf("3") !== -1
                ? window.layer_eez_globe
                : window.layer_countries_globe
              : null;
        } else if (p.key === "moon" && String(new URLSearchParams(location.search || "").get("g") || "") === "1") {
          urlViewLayer = window.layer_moon_globe;
        } else if (p.key === "mars" && String(new URLSearchParams(location.search || "").get("g") || "") === "1") {
          urlViewLayer = window.layer_mars_globe;
        }
        if (urlViewLayer && typeof urlViewLayer.setViewLatLng === "function") {
          urlViewLayer.setViewLatLng(Number(q.lat), Number(q.lng), Number(q.z), true);
        }
      } catch (_eUrlGlobeView) {}
    } else {
      try {
        var savedView =
          typeof window !== "undefined" && window.__rmBasemapViews ? window.__rmBasemapViews[String(name)] : null;
        var hasSavedView = savedView && [savedView.lat, savedView.lng, savedView.z].every(function(value){return value!=null&&isFinite(Number(value));});
        if (!hasSavedView && typeof window !== "undefined" && typeof window.rmDefaultViewForBasemap === "function") {
          window.__rmDefaultFlatTitle=name;
          var defView = window.rmDefaultViewForBasemap(name);
          if (defView && defView.center) {
            rmLog("map.setView.default", { name: name, view: defView });
            var earthFlatDefault=p.key==='earth'&&window.RMRouteIdentity.resolve(location.href).projection==='2d';
            var defaultSnap=map.options.zoomSnap;
            if(earthFlatDefault)map.options.zoomSnap=0;
            try{map.setView(defView.center, defView.zoom, { animate: false });}finally{if(earthFlatDefault)map.options.zoomSnap=defaultSnap;}
          }
        }
      } catch (_eDefView) {}
    }
    try {
      if (p.key === "mars" && typeof window !== "undefined" && typeof window.rmEnsureBasemapData === "function") {
        rmLog("ensureData", { name: name });
        window.rmEnsureBasemapData(name, function () {
          rmLog("ensureData.done", { name: name });
        });
      }
    } catch (_eEnsureMars) {}
    if (p.slug) {
      var __rmSlugDec = "";
      try {
        __rmSlugDec = decodeURIComponent(p.slug);
      } catch (_e) {
        __rmSlugDec = String(p.slug || "");
      }
      try {
        if (q && q.z != null && typeof map !== "undefined" && map && typeof map.getZoom === "function") {
          var _rz = map.getZoom();
          if (_rz !== q.z && typeof map.setZoom === "function") {
            try {
              window.__rmInAutoZoom = true;
            } catch (_eAZ) {}
            map.setZoom(q.z, { animate: false });
            setTimeout(function () {
              try {
                window.__rmInAutoZoom = false;
              } catch (_eAZ2) {}
            }, 0);
          }
        }
      } catch (_eZ0) {}
      // Network and WebGL startup are not measured in animation frames.
      var __rmMaxTries = p.key === "earth" ? 600 : 250;
      var __rmRestoreDeadline = Date.now() + __rmMaxTries * 120;
      var __rmRestorePath = location.pathname;
      var __rmRestoreStarted = false;
      var __rmRestoreGuard={generation:applyGeneration,path:__rmRestorePath,deadline:__rmRestoreDeadline,cancelled:false};
      rmRouteRestoreGuard=__rmRestoreGuard;
      function __rmRouteStillWanted() {
        return !__rmRestoreGuard.cancelled && applyGeneration === rmApplyGeneration && location.pathname === __rmRestorePath && Date.now()<__rmRestoreDeadline;
      }
      var __rmCheckingStable=false;
      function __rmVerifyRestored(props, opened){
        if(__rmCheckingStable)return;
        __rmCheckingStable=true;
        var until=Date.now()+2400;
        function verify(){
          if(!__rmRouteStillWanted()){__rmCheckingStable=false;return;}
          if(!__rmRouteDetailVisible(props,opened)){
            __rmCheckingStable=false;
            __rmTryOpenBySlug(__rmMaxTries);
            return;
          }
          if(q.lb_key && new URLSearchParams(location.search||"").has(q.lb_key) && !document.querySelector(".rm-lightbox")) {
            if(window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup();
            if(!document.querySelector(".rm-lightbox")) {setTimeout(verify,200);return;}
          }
          if(Date.now()>=until){
            __rmCheckingStable=false;
            if(rmRouteRestoreGuard===__rmRestoreGuard)rmRouteRestoreGuard=null;
            rmLog("open.visible_stable",{key:p.key,slug:__rmSlugDec});
            return;
          }
          setTimeout(verify,200);
        }
        setTimeout(verify,200);
      }
      function __rmRouteDetailVisible(props, opened) {
        var root = map && map.getContainer ? map.getContainer() : document.getElementById("map");
        if (!root) return false;
        var expected = [__rmSlugDec, props && props.id, props && props.s_id, props && props.seq,
          props && props.code2, props && props.iso2, props && props.name,
          opened && opened.featureRef && opened.featureRef.id].filter(function(v){return v != null && String(v).trim();});
        var ids = expected.map(rmNormalizeSlug);
        var panels = root.querySelectorAll(".pop-wrap[data-rm-id]");
        for (var i=0;i<panels.length;i++) {
          var wrap=panels[i], panel=wrap.closest(".mm-popup,.rm-countries-globe-popup");
          if(!panel || !panel.isConnected) continue;
          var id=wrap.getAttribute("data-rm-id"), title=wrap.querySelector(".pop-title");
          var candidates=[rmNormalizeSlug(id),rmSlugForFeature(p.key,{id:id,name:id}),
            rmNormalizeSlug(title&&title.textContent)];
          if(!candidates.some(function(v){return v&&ids.indexOf(v)!==-1;}))continue;
          var rect=panel.getBoundingClientRect(), style=getComputedStyle(panel);
          var narrow=root.clientWidth<=790||window.matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches;
          var placed=narrow?panel.classList.contains("rm-mobile-detail-sheet"):panel.classList.contains("rm-popup-docked");
          if(placed && style.display!=="none" && style.visibility!=="hidden" && Number(style.opacity||1)>0 && rect.width>0 && rect.height>0 &&
            rect.right>0 && rect.bottom>0 && rect.left<window.innerWidth && rect.top<window.innerHeight) return true;
        }
        return false;
      }
      function __rmTryOpenSpaceSceneHost() {
        try {
          var spaceKeys = ["solar", "moon", "mars", "stars", "milkyway", "local-group", "laniakea", "universe"];
          if (spaceKeys.indexOf(p.key) === -1 || !window.RMSceneHost || typeof window.RMSceneHost.openDetail !== "function") return false;
          var params = new URLSearchParams(location.search || "");
          var is3d = (p.key === "moon" || p.key === "mars")
            ? params.get("g") === "1"
            : window.RMRouteIdentity.hasLayer(params.get("v"),"2");
          var owner = { mapKey: p.key, projection: is3d ? "3d" : "flat" };
          var adapter = typeof window.RMSceneHost.get === "function" ? window.RMSceneHost.get(owner) : null;
          if (!adapter || !adapter.details || typeof adapter.details.open !== "function") return false;
          if (typeof adapter.isActive === "function" && !adapter.isActive()) return false;
          var opened = window.RMSceneHost.openDetail(owner, { id: __rmSlugDec, slug: __rmSlugDec }, { source: "route" });
          if (!opened || opened.status !== "opened" || !__rmRouteDetailVisible(null, opened)) return false;
          if(q.lb_key&&window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup();
          __rmVerifyRestored(null, opened);
          rmSetTitle(name, rmDeslugify(p.slug));
          rmLog("open.sceneHost", { key: p.key, projection: owner.projection, slug: __rmSlugDec, status: opened.status });
          return true;
        } catch (_eSpaceSceneHostRoute) { return false; }
      }
      var initialEarthAreaIds = String(new URLSearchParams(urlSearchAtStart).get("v") || "").split("-");
      var explicitEarthAreaView = p.key === "earth" && initialEarthAreaIds.includes("1") &&
        !initialEarthAreaIds.some(function(id){return /^(4|5|6)$/.test(id);}) &&
        q.lat != null && q.lng != null && q.z != null &&
        [q.lat,q.lng,q.z].every(function(n){return isFinite(Number(n));});
      var explicitAreaKind = initialEarthAreaIds.includes("3") ? "eez" : "countries";
      function __rmTryOpenBySlug(tries) {
        if (!__rmRouteStillWanted()) return;
        // The active globe owns its area detail. Do not wait for the unrelated
        // four-second thematic reconciliation watchdog or call the centroid path.
        if (explicitEarthAreaView) {
          var scene = explicitAreaKind === "eez" ? window.layer_eez_globe : window.layer_countries_globe;
          if (scene && map.hasLayer(scene) && scene.openAreaRouteAtView &&
              scene.openAreaRouteAtView(__rmSlugDec, explicitAreaKind, q)) {
            var props = scene._selectedFeature && scene._selectedFeature.properties;
            rmSetTitle(name, rmGetFeatureDisplayName(p.key, props) || rmDeslugify(p.slug));
            if (q.lb_key && window.rmRestoreLightboxFromPopup) window.rmRestoreLightboxFromPopup();
            __rmVerifyRestored(props);
            return;
          }
          if (tries > 0) setTimeout(function(){__rmTryOpenBySlug(tries-1);}, 60);
          return;
        }
        if (__rmRouteDetailVisible()) { if(q.lb_key&&window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup(); __rmVerifyRestored(); return; }
        var lyr = findFeatureLayerBySlug(p.key, __rmSlugDec);
        if (tries === 80 || tries === 40 || tries === 10 || tries === 0)
          rmLog("open.try", { key: p.key, slug: __rmSlugDec, tries: tries, hasLayer: !!lyr });
        if (!lyr) {
          if (__rmTryOpenSpaceSceneHost()) return;
          if (tries > 0) {
            if (Date.now() < __rmRestoreDeadline) setTimeout(function () { __rmTryOpenBySlug(tries - 1); }, 120);
            else rmLog("open.timeout", {key:p.key,slug:__rmSlugDec});
          } else {
            rmLog("open.fail", { key: p.key, slug: __rmSlugDec });
            try {
              rmSetTitleLayer(name);
            } catch (_e2) {}
          }
          return;
        }
        try {
          if (lyr.feature && lyr.feature.properties) {
            var fn = rmGetFeatureDisplayName(p.key, lyr.feature.properties) || rmDeslugify(p.slug);
            rmSetTitle(name, fn);
          } else {
            rmSetTitleLayer(name);
          }
        } catch (_e3) {}
        rmLog("open.found", { key: p.key, slug: __rmSlugDec });
        var __rmEarthGlobeIconRoute = false;
        try {
          var __rmEarthRouteIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
          __rmEarthGlobeIconRoute = p.key === "earth" && __rmEarthRouteIds.indexOf("1") !== -1 &&
            (__rmEarthRouteIds.indexOf("5") !== -1 || __rmEarthRouteIds.indexOf("6") !== -1);
        } catch (_eEarthIconRoute) {}
        var areaIds = String(new URLSearchParams(urlSearchAtStart).get("v") || "").split("-");
        var earthAreaRoute = p.key === "earth" && (areaIds.includes("3") || !areaIds.some(function(id){return /^(4|5|6)$/.test(id);}));
        var earthAreaKind = areaIds.includes("3") ? "eez" : "countries";
        var earthAreaGlobe = areaIds.includes("1");
        var earthRoutePath = location.pathname;
        (function openPopupRetry(tries) {
          if (!__rmRouteStillWanted() || Date.now() >= __rmRestoreDeadline) return;
          if (!lyr || !map) return;
          if (earthAreaRoute && location.pathname !== earthRoutePath) return;
          if (earthAreaRoute && window.__rmCountriesLayerStateSettled === false && tries > 0) {
            setTimeout(function(){openPopupRetry(tries-1);},120);return;
          }
          try {
            var popup = lyr.getPopup ? lyr.getPopup() : null;
            var hasPopup = !!popup;
            if (!hasPopup && lyr.__rmEnsurePopup && typeof lyr.__rmEnsurePopup === "function") {
              try {
                lyr.__rmEnsurePopup();
              } catch (_eE) {}
              try {
                popup = lyr.getPopup ? lyr.getPopup() : null;
                hasPopup = !!popup;
              } catch (_eR) {}
            }
            var onMap = false;
            try {
              onMap = !!lyr._map || (map.hasLayer && map.hasLayer(lyr));
              if(earthAreaRoute){
                var areaScene = earthAreaGlobe ? (earthAreaKind === "eez" ? window.layer_eez_globe : window.layer_countries_globe) : window.layer_earth_2d;
                onMap=!!(areaScene && areaScene._container && areaScene._container.isConnected && map.hasLayer(areaScene));
              }
            } catch (_e0) {
              onMap = false;
            }
            if (hasPopup && onMap && lyr.openPopup) {
              var routePopupOpened;
              try {
                var earthViewIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
                var useEarthFlatHost = p.key === "earth" && earthViewIds.indexOf("1") === -1;
                if (useEarthFlatHost && window.RMSceneHost && typeof window.RMSceneHost.openDetail === "function") {
                  var earthFlatResult = window.RMSceneHost.openDetail(
                    { mapKey: "earth", projection: "flat" },
                    { id: __rmSlugDec, slug: __rmSlugDec },
                    { source: "route" }
                  );
                  if (earthFlatResult && earthFlatResult.status === "opened") routePopupOpened = true;
                }
                if (routePopupOpened !== true) {
                  var ll = rmLoadPopupLatLng(p.key, __rmSlugDec);
                  if (!ll && q && q.lat != null && q.lng != null && typeof RMCore !== "undefined" && RMCore.latLng) {
                    try {
                      ll = RMCore.latLng(Number(q.lat), Number(q.lng));
                    } catch (_eUrlPopupLl) {
                      ll = null;
                    }
                  }
                  routePopupOpened = ll ? lyr.openPopup(ll) : lyr.openPopup();
                }
              } catch (_e1) { routePopupOpened = false; }
              if (earthAreaRoute) {
                var owner=earthAreaGlobe?(earthAreaKind==="eez"?window.layer_eez_globe:window.layer_countries_globe):window.layer_earth_2d;
                var actual=owner&&(earthAreaGlobe?owner._selectedFeature:owner._activeFeature);
                if(!owner || !owner._popup || !owner._popup.isConnected || actual!==lyr.feature){
                  if(tries>0)setTimeout(function(){openPopupRetry(tries-1);},120);
                  return;
                }
              }
              if (!__rmRouteDetailVisible(lyr.feature && lyr.feature.properties)) {
                if (tries > 0) setTimeout(function () {
                  if (!__rmRouteStillWanted()) return;
                  if (!__rmRouteDetailVisible(lyr.feature && lyr.feature.properties)) __rmTryOpenBySlug(__rmMaxTries);
                  else {if(q.lb_key&&window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup();__rmVerifyRestored(lyr.feature && lyr.feature.properties);}
                }, 120);
                return;
              }
              if (lyr.__rmEarthIconRoute && routePopupOpened !== true) {
                if (tries > 0) setTimeout(function () { openPopupRetry(tries - 1); }, 120);
                return;
              }
              try {
                if (typeof window !== "undefined" && typeof window.rmSelectLayer === "function")
                  window.rmSelectLayer(lyr);
                else if (typeof rmSelectLayer === "function") rmSelectLayer(lyr);
              } catch (_eSelectRestored) {}
              if(q.lb_key&&window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup();
              __rmVerifyRestored(lyr.feature && lyr.feature.properties);
              if (lyr.__rmEarthCapitalRoute && routePopupOpened === true && !q.lb_key) return;
              if(q.lb_key&&document.querySelector(".rm-lightbox"))return;
              try {
                if (q.lb_key && typeof window !== "undefined") {
                  var props = lyr && lyr.feature ? lyr.feature.properties : null;
                  var mode = String(q.lb_key || "").trim();
                  if (mode !== "lb" && mode !== "lbf" && mode !== "lbc") return;
                  (function tryOpenLb(tries) {
                    setTimeout(function () {
                      try {
                        if(!__rmRouteStillWanted() || !new URLSearchParams(location.search || "").has(mode) || document.querySelector(".rm-lightbox") || !__rmRouteDetailVisible(props))return;
                        var src = "";
                        var earthLbKind = "";
                        try {
                          if (
                            mode === "lb" &&
                            (p.key === "moon" ||
                              p.key === "mars" ||
                              p.key === "solar" ||
                              p.key === "stars" ||
                              p.key === "milkyway" ||
                              p.key === "local-group" ||
                              p.key === "laniakea" ||
                              p.key === "universe")
                          ) {
                            var spNow = new URLSearchParams(location.search || "");
                            var wantId = String(
                              spNow.get(p.key) || (p.key === "milkyway" ? spNow.get("milkyway") : "") || "",
                            ).trim();
                            if (wantId) {
                              var pickId = function (pp) {
                                try {
                                  var id0 = pp && (pp.id != null ? pp.id : pp.seq != null ? pp.seq : "");
                                  id0 = String(id0 == null ? "" : id0).trim();
                                  return id0;
                                } catch (_e) {
                                  return "";
                                }
                              };
                              var findProps = function (key, idNeed) {
                                try {
                                  var fc = [];
                                  if (
                                    key === "solar" &&
                                    typeof json_solar !== "undefined" &&
                                    json_solar &&
                                    json_solar.features
                                  )
                                    fc = json_solar.features;
                                  else if (
                                    key === "solar" &&
                                    typeof json_planet !== "undefined" &&
                                    json_planet &&
                                    json_planet.features
                                  )
                                    fc = json_planet.features;
                                  else if (
                                    key === "stars" &&
                                    typeof json_stars !== "undefined" &&
                                    json_stars &&
                                    json_stars.features
                                  )
                                    fc = json_stars.features;
                                  else if (
                                    key === "moon" &&
                                    typeof json_moon !== "undefined" &&
                                    json_moon &&
                                    json_moon.features
                                  )
                                    fc = json_moon.features;
                                  else if (
                                    key === "mars" &&
                                    typeof json_mars !== "undefined" &&
                                    json_mars &&
                                    json_mars.features
                                  )
                                    fc = json_mars.features;
                                  else if (
                                    (key === "milkyway" || key === "milkyway") &&
                                    typeof json_milkyway_0 !== "undefined" &&
                                    json_milkyway_0 &&
                                    json_milkyway_0.features
                                  )
                                    fc = json_milkyway_0.features;
                                  else if (
                                    (key === "milkyway" || key === "milkyway") &&
                                    typeof json_milkyway !== "undefined" &&
                                    json_milkyway &&
                                    json_milkyway.features
                                  )
                                    fc = json_milkyway.features;
                                  else if (
                                    (key === "localgroup" || key === "local-group") &&
                                    typeof json_localgroup !== "undefined" &&
                                    json_localgroup &&
                                    json_localgroup.features
                                  )
                                    fc = json_localgroup.features;
                                  else if (
                                    (key === "laniakea" || key === "laniakea") &&
                                    typeof json_laniakea !== "undefined" &&
                                    json_laniakea &&
                                    json_laniakea.features
                                  )
                                    fc = json_laniakea.features;
                                  else if (
                                    (key === "universe" || key === "universe") &&
                                    typeof json_universe !== "undefined" &&
                                    json_universe &&
                                    json_universe.features
                                  )
                                    fc = json_universe.features;
                                  for (var ii = 0; ii < fc.length; ii++) {
                                    var ff = fc[ii];
                                    var pp = ff && ff.properties ? ff.properties : null;
                                    if (!pp) continue;
                                    if (pickId(pp) === idNeed) return pp;
                                  }
                                } catch (_eF) {}
                                return null;
                              };
                              var props2 = findProps(p.key, wantId);
                              if (props2) props = props2;
                            }
                          }
                        } catch (_eWant) {}
                        if (mode === "lb") {
                          if (
                            p.key === "moon" ||
                            p.key === "mars" ||
                            p.key === "solar" ||
                            p.key === "stars" ||
                            p.key === "milkyway" ||
                            p.key === "local-group" ||
                            p.key === "laniakea" ||
                            p.key === "universe"
                          ) {
                            var fn = String(props.img || "").trim();
                            if (fn) {
                              if (fn.indexOf("/") !== -1) fn = fn.split("/").pop();
                              var folder = p.key === "earth" ? "earth" : "space";
                              src = "images/" + folder + "/" + fn;
                            }
                          } else if (p.key === "earth") {
                            var earthViewIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
                            if (earthViewIds.indexOf("5") !== -1) {
                              earthLbKind = "flag";
                              var earthFlagId = String(props.flag || props.s_flags || props.code2 || props.s_kod || "")
                                .trim()
                                .toLowerCase();
                              if (earthFlagId) src = "markers/flags/" + earthFlagId + ".svg";
                            } else if (earthViewIds.indexOf("6") !== -1) {
                              earthLbKind = "coat";
                              var earthCoatId = String(props.coat || props.s_coats || props.code2 || props.s_kod || "")
                                .trim()
                                .toLowerCase();
                              if (earthCoatId) src = "markers/coats/" + earthCoatId + ".svg";
                            } else {
                              var c2 = String(props.code2 || "")
                                .trim()
                                .toLowerCase();
                              if (c2) src = "images/countries/" + c2 + ".jpg";
                            }
                          }
                        } else if (mode === "lbf") {
                          if (p.key === "earth") {
                            var idF = (
                              props.flag != null
                                ? String(props.flag)
                                : props.code2 != null
                                  ? String(props.code2)
                                  : props.s_flags != null
                                    ? String(props.s_flags)
                                    : props.s_kod != null
                                      ? String(props.s_kod)
                                      : ""
                            )
                              .trim()
                              .toLowerCase();
                            if (idF) src = "markers/flags/" + idF + ".svg";
                          }
                        } else if (mode === "lbc") {
                          if (p.key === "earth") {
                            var idC = (
                              props.coat != null
                                ? String(props.coat)
                                : props.code2 != null
                                  ? String(props.code2)
                                  : props.s_coats != null
                                    ? String(props.s_coats)
                                    : props.s_kod != null
                                      ? String(props.s_kod)
                                      : ""
                            )
                              .trim()
                              .toLowerCase();
                            if (idC) src = "markers/coats/" + idC + ".svg";
                          }
                        }
                        if (mode === "lb" && p.key === "earth") {
                          try {
                            var popupPhoto = document.querySelector(".rm-pop .rm-pop-photo");
                            if (popupPhoto)
                              src = String(
                                popupPhoto.getAttribute("data-rm-full") || popupPhoto.getAttribute("src") || "",
                              ).trim();
                          } catch (_eEarthPopupPhoto) {}
                        }
                        if (!src) {
                          if (tries > 0) return tryOpenLb(tries - 1);
                          return;
                        }
                        if (!props) {
                          if (tries > 0) return tryOpenLb(tries - 1);
                          return;
                        }
                        if (typeof window.openLightbox !== "function") {
                          if (tries > 0) return tryOpenLb(tries - 1);
                          return;
                        }
                        try {
                          if (
                            mode === "lb" &&
                            (p.key === "moon" ||
                              p.key === "mars" ||
                              p.key === "solar" ||
                              p.key === "stars" ||
                              p.key === "milkyway" ||
                              p.key === "local-group" ||
                              p.key === "laniakea" ||
                              p.key === "universe")
                          ) {
                            var _idNav = "";
                            try {
                              _idNav = props.id != null ? String(props.id) : props.seq != null ? String(props.seq) : "";
                            } catch (_eI) {
                              _idNav = "";
                            }
                            _idNav = String(_idNav || "").trim();
                            if (_idNav)
                              window.__rmLbNavPending = {
                                space:
                                  p.key === "milkyway"
                                    ? "milkyway"
                                    : p.key === "local-group"
                                      ? "localgroup"
                                      : p.key === "laniakea"
                                        ? "laniakea"
                                        : p.key === "universe"
                                          ? "universe"
                                          : p.key,
                                id: _idNav,
                              };
                          } else if (p.key === "earth" && (mode === "lb" || mode === "lbf" || mode === "lbc")) {
                            var _idNavCountry = "";
                            try {
                              _idNavCountry =
                                props.id != null
                                  ? String(props.id)
                                  : props.s_id != null
                                    ? String(props.s_id)
                                    : props.code2 != null
                                      ? String(props.code2)
                                      : props.iso2 != null
                                        ? String(props.iso2)
                                        : props.iso_a2 != null
                                          ? String(props.iso_a2)
                                          : props.code != null
                                            ? String(props.code)
                                            : "";
                            } catch (_eIC) {
                              _idNavCountry = "";
                            }
                            _idNavCountry = String(_idNavCountry || "").trim();
                            if (_idNavCountry)
                              window.__rmLbNavPending = {
                                nav: "countries",
                                id: _idNavCountry,
                                kind: mode === "lbf" ? "flag" : mode === "lbc" ? "coat" : earthLbKind || "img",
                                keepPopup: false,
                              };
                          }
                        } catch (_eSeedNav) {}
                        var d = "";
                        try {
                          if (p.key === "local-group" && typeof window.rmBuildLocalGroupPopupData === "function") {
                            var qLbLG = window.rmBuildLocalGroupPopupData(props);
                            d = qLbLG && qLbLG.desc != null ? String(qLbLG.desc).trim() : "";
                          } else if (p.key === "laniakea" && typeof window.rmBuildLaniakeaPopupData === "function") {
                            var qLbL = window.rmBuildLaniakeaPopupData(props);
                            d = qLbL && qLbL.desc != null ? String(qLbL.desc).trim() : "";
                          } else if (p.key === "universe" && typeof window.rmBuildUniversePopupData === "function") {
                            var qLbU = window.rmBuildUniversePopupData(props);
                            d = qLbU && qLbU.desc != null ? String(qLbU.desc).trim() : "";
                          } else {
                            var qLbS =
                              typeof rmSpacePopupSchema === "function" &&
                              (p.key === "moon" ||
                                p.key === "mars" ||
                                p.key === "solar" ||
                                p.key === "stars" ||
                                p.key === "milkyway")
                                ? rmSpacePopupSchema(props, p.key === "milkyway" ? "milkyway" : p.key)
                                : null;
                            d = String(
                              qLbS &&
                                (qLbS.__rm_desc_full != null
                                  ? qLbS.__rm_desc_full
                                  : qLbS.desc != null
                                    ? qLbS.desc
                                    : null) != null
                                ? qLbS.__rm_desc_full != null
                                  ? qLbS.__rm_desc_full
                                  : qLbS.desc
                                : props.desc != null
                                  ? props.desc
                                  : props.s_desc != null
                                    ? props.s_desc
                                    : props.description != null
                                      ? props.description
                                      : props.s_description != null
                                        ? props.s_description
                                        : "",
                            ).trim();
                          }
                        } catch (_eD0) {
                          d = "";
                        }
                        if (!d && tries > 0) return tryOpenLb(tries - 1);
                        if (!d) {
                          try {
                            if (
                              mode === "lb" &&
                              (p.key === "moon" ||
                                p.key === "mars" ||
                                p.key === "solar" ||
                                p.key === "stars" ||
                                p.key === "milkyway" ||
                                p.key === "local-group" ||
                                p.key === "laniakea" ||
                                p.key === "universe")
                            ) {
                              var _id0 = "";
                              try {
                                _id0 = props.id != null ? String(props.id) : props.seq != null ? String(props.seq) : "";
                              } catch (_eI) {
                                _id0 = "";
                              }
                              _id0 = String(_id0 || "").trim();
                              if (_id0)
                                window.__rmLbNavPending = {
                                  space: p.key === "milkyway" ? "milkyway" : p.key,
                                  id: _id0,
                                };
                            }
                          } catch (_eSeed) {}
                          window.openLightbox(src, String(props.name || ""), String(props.name || ""), "");
                          (function pollDesc(n) {
                            setTimeout(function () {
                              try {
                                if (!__rmRouteStillWanted() || !new URLSearchParams(location.search || "").has(mode) || !document.querySelector(".rm-lightbox") || !__rmRouteDetailVisible(props)) return;
                                var dd = "";
                                try {
                                  if (
                                    p.key === "local-group" &&
                                    typeof window.rmBuildLocalGroupPopupData === "function"
                                  ) {
                                    var qPollLG = window.rmBuildLocalGroupPopupData(props);
                                    dd = qPollLG && qPollLG.desc != null ? String(qPollLG.desc).trim() : "";
                                  } else if (
                                    p.key === "laniakea" &&
                                    typeof window.rmBuildLaniakeaPopupData === "function"
                                  ) {
                                    var qPollL = window.rmBuildLaniakeaPopupData(props);
                                    dd = qPollL && qPollL.desc != null ? String(qPollL.desc).trim() : "";
                                  } else if (
                                    p.key === "universe" &&
                                    typeof window.rmBuildUniversePopupData === "function"
                                  ) {
                                    var qPollU = window.rmBuildUniversePopupData(props);
                                    dd = qPollU && qPollU.desc != null ? String(qPollU.desc).trim() : "";
                                  } else {
                                    var qPollS =
                                      typeof rmSpacePopupSchema === "function" &&
                                      (p.key === "moon" ||
                                        p.key === "mars" ||
                                        p.key === "solar" ||
                                        p.key === "stars" ||
                                        p.key === "milkyway")
                                        ? rmSpacePopupSchema(props, p.key === "milkyway" ? "milkyway" : p.key)
                                        : null;
                                    dd = String(
                                      qPollS &&
                                        (qPollS.__rm_desc_full != null
                                          ? qPollS.__rm_desc_full
                                          : qPollS.desc != null
                                            ? qPollS.desc
                                            : null) != null
                                        ? qPollS.__rm_desc_full != null
                                          ? qPollS.__rm_desc_full
                                          : qPollS.desc
                                        : props.desc != null
                                          ? props.desc
                                          : props.s_desc != null
                                            ? props.s_desc
                                            : props.description != null
                                              ? props.description
                                              : props.s_description != null
                                                ? props.s_description
                                                : "",
                                    ).trim();
                                  }
                                } catch (_eD1) {
                                  dd = "";
                                }
                                if (!dd) {
                                  try {
                                    var pid = String(p.key || "") + "-" + String(__rmSlugDec || "");
                                    var esc = window.CSS && CSS.escape ? CSS.escape(pid) : pid.replace(/"/g, "");
                                    var w =
                                      document.querySelector('.pop-wrap[data-rm-id="' + esc + '"]') ||
                                      document.querySelector(".pop-wrap");
                                    if (w) {
                                      dd = String(w.getAttribute("data-rm-desc") || "").trim();
                                      if (!dd) {
                                        var pe = w.querySelector ? w.querySelector(".pop-desc") : null;
                                        if (pe) dd = String(pe.textContent || "").trim();
                                      }
                                    }
                                  } catch (_eDom) {
                                    dd = "";
                                  }
                                }
                                if (dd) {
                                  if (window.rmSetLightboxDesc) window.rmSetLightboxDesc(dd);
                                  return;
                                }
                                if (n > 0) pollDesc(n - 1);
                              } catch (_eP) {}
                            }, 150);
                          })(40);
                          return;
                        }
                        window.openLightbox(src, String(props.name || ""), String(props.name || ""), d);
                      } catch (_eL) {}
                    }, 60);
                  })(25);
                  if (p.key === "earth" && mode === "lb") {
                    setTimeout(function () {
                      try {
                        var currentQuery = new URLSearchParams(location.search || "");
                        if (!__rmRouteStillWanted() || !currentQuery.has("lb") || document.querySelector(".rm-lightbox") || !__rmRouteDetailVisible(props)) return;
                        var popupPhoto = document.querySelector(".rm-pop .rm-pop-photo");
                        if (!popupPhoto) return;
                        var popupSrc = String(
                          popupPhoto.getAttribute("data-rm-full") || popupPhoto.getAttribute("src") || "",
                        ).trim();
                        if (!popupSrc || typeof window.openLightbox !== "function") return;
                        var popupTitle = String((props && props.name) || "").trim();
                        if (!popupTitle) {
                          var popupHeading = popupPhoto.closest(".rm-pop")?.querySelector("h1,h2,h3,h4,strong");
                          popupTitle = String((popupHeading && popupHeading.textContent) || "").trim();
                        }
                        var popupContent = popupPhoto.closest(".leaflet-popup-content");
                        var popupDesc = popupContent && popupContent.querySelector(".pop-desc, .rm-pop-desc");
                        if (props && (props.id || props.s_id || props.code2))
                          window.__rmLbNavPending = {
                            nav: "countries",
                            id: String(props.id || props.s_id || props.code2),
                            kind: "img",
                          };
                        window.openLightbox(
                          new URL(popupSrc, location.origin + "/").href,
                          popupTitle,
                          popupTitle,
                          String((popupDesc && popupDesc.textContent) || ""),
                        );
                      } catch (_eEarthLbFallback) {}
                    }, 1900);
                  }
                }
              } catch (_eLb) {}
              return;
            }
          } catch (_e2) {}
          if (tries <= 0) return;
          if (earthAreaRoute || lyr.__rmEarthCapitalRoute) {
            setTimeout(function () { openPopupRetry(tries - 1); }, 120);
          } else if (__rmEarthGlobeIconRoute) {
            setTimeout(function () { openPopupRetry(tries - 1); }, 120);
          } else {
            setTimeout(function () { openPopupRetry(tries - 1); }, 120);
          }
        })(__rmMaxTries);
      }
      function __rmStartRestore() {
        if (__rmRestoreStarted || !__rmRouteStillWanted()) return;
        __rmRestoreStarted = true;
        __rmTryOpenBySlug(__rmMaxTries);
      }
      // A late or lost loader callback must not leave the URL with no detail.
      if (explicitEarthAreaView) __rmStartRestore();
      else setTimeout(__rmStartRestore, 1200);
      try {
        if (typeof window !== "undefined" && typeof window.rmEnsureBasemapData === "function") {
          rmLog("ensureData", { name: name });
          window.rmEnsureBasemapData(name, function () {
            rmLog("ensureData.done", { name: name });
            var needsCoats = false;
            try {
              needsCoats =
                p.key === "earth" &&
                String(new URLSearchParams(location.search || "").get("v") || "")
                  .split("-")
                  .indexOf("6") !== -1;
            } catch (_eNeedsCoats) {}
            if (needsCoats && typeof window.rmEnsureCoatsData === "function") {
              window.rmEnsureCoatsData(function () {
                if (applyGeneration !== rmApplyGeneration) return;
                rmLog("ensureCoats.done", { slug: __rmSlugDec });
                __rmStartRestore();
              });
            } else __rmStartRestore();
          });
        } else {
          __rmStartRestore();
        }
      } catch (_e6) {
        __rmStartRestore();
      }
    }
  }
  var lastUrl = null;
  function updateBodyClass(key) {
    try {
      var b = document.body;
      if (!b) return;
      var keys = ["earth", "moon", "mars", "solar", "stars", "milkyway", "local-group", "laniakea", "universe"];
      for (var i = 0; i < keys.length; i++) b.classList.remove(keys[i]);
      b.classList.add(key);
    } catch (_e) {}
  }
  try {
    var __p0 = parsePath(location.pathname);
    updateBodyClass(__p0 && __p0.key ? __p0.key : "earth");
  } catch (_e) {}
  function slugify(v) {
    if (v == null) return "";
    var s = String(v).trim();
    if (!s) return "";
    s = s.toLowerCase();
    s = s.normalize ? s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "") : s;
    s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    return s;
  }
  function syncUrlReplace(opts) {
    opts = opts || {};
    try {
      rmLog("url.syncUrlPush", {
        slug: opts.slug || "",
        layerKey: opts.layerKey || "",
        z: opts.z,
        lat: opts.lat,
        lng: opts.lng,
        p: Object.prototype.hasOwnProperty.call(opts, "p") ? opts.p : undefined,
        applyingUrl: rmApplyingUrl,
        internalNav: rmInternalNav,
        lastUrl: lastUrl || "",
        href: location && location.href ? location.href : "",
      });
    } catch (_eL) {}
    try {
      rmLog("url.syncUrlReplace", {
        slug: opts.slug || "",
        layerKey: opts.layerKey || "",
        z: opts.z,
        lat: opts.lat,
        lng: opts.lng,
        p: Object.prototype.hasOwnProperty.call(opts, "p") ? opts.p : undefined,
        applyingUrl: rmApplyingUrl,
        internalNav: rmInternalNav,
        lastUrl: lastUrl || "",
        href: location && location.href ? location.href : "",
      });
    } catch (_eL) {}
    var activeName = getActiveBasemapName();
    var rawKey = opts.layerKey || BASEMAP_TO_PATH[activeName] || "earth";
    var key = rmPublicRouteKey(rawKey);
    var path = buildPath(key, opts.slug || "");
    var qov = { z: opts.z, lat: opts.lat, lng: opts.lng };
    try {
      qov.dropV = parsePath(location.pathname).key !== key;
    } catch (_eDropV0) {}
    if (Object.prototype.hasOwnProperty.call(opts, "p")) qov.p = opts.p;
    var query = formatQueryFromMap(qov);
    if (String(rawKey || "") === "eez") query = rmQueryWithEarthEez(query);
    query = rmApplySpaceModeToQuery(query, key);
    var url = path + query;
    var __rmHash = "";
    try {
      if (Object.prototype.hasOwnProperty.call(opts, "hash")) __rmHash = String(opts.hash || "");
      else __rmHash = location && location.hash ? String(location.hash) : "";
    } catch (_eH) {
      __rmHash = location && location.hash ? String(location.hash) : "";
    }
    url = url + __rmHash;
    if (url === lastUrl) return;
    lastUrl = url;
    rmReplace(url);
    updateBodyClass(key);
  }
  function syncUrlPush(opts) {
    opts = opts || {};
    var activeName = getActiveBasemapName();
    var rawKey = opts.layerKey || BASEMAP_TO_PATH[activeName] || "earth";
    var key = rmPublicRouteKey(rawKey);
    var path = buildPath(key, opts.slug || "");
    var qov = { z: opts.z, lat: opts.lat, lng: opts.lng };
    try {
      qov.dropV = parsePath(location.pathname).key !== key;
    } catch (_eDropV1) {}
    if (Object.prototype.hasOwnProperty.call(opts, "p")) qov.p = opts.p;
    var query = formatQueryFromMap(qov);
    if (String(rawKey || "") === "eez") query = rmQueryWithEarthEez(query);
    query = rmApplySpaceModeToQuery(query, key);
    var url = path + query;
    var __rmHash = "";
    try {
      if (Object.prototype.hasOwnProperty.call(opts, "hash")) __rmHash = String(opts.hash || "");
      else __rmHash = location && location.hash ? String(location.hash) : "";
    } catch (_eH) {
      __rmHash = location && location.hash ? String(location.hash) : "";
    }
    url = url + __rmHash;
    if (url === lastUrl) return;
    lastUrl = url;
    rmPush(url);
    updateBodyClass(key);
  }
  function ensureDefaultUrl() {
    var p = parsePath(location.pathname);
    var q = parseQuery(location.search);
    var keyFromUrl = p.key;
    var needsPathFix = location.pathname === "/" || VALID_PATHS.indexOf(keyFromUrl) === -1;
    var needsQueryFix = !(q.z != null && q.lat != null && q.lng != null);
    if (needsPathFix || needsQueryFix) {
      var activeName = getActiveBasemapName();
      var key = needsPathFix ? BASEMAP_TO_PATH[activeName] || "earth" : keyFromUrl;
      var slug = !needsPathFix ? p.slug || "" : "";
      var query = formatQueryFromMap();
      if (key === "eez") query = rmQueryWithEarthEez(query);
      key = rmPublicRouteKey(key);
      var url = buildPath(key, slug) + rmApplySpaceModeToQuery(query, key);
      rmReplace(url);
      lastUrl = url;
      updateBodyClass(key);
    }
  }
  if (typeof map !== "undefined" && map && map.on) {
    map.whenReady(function () {
      applyUrlToState();
      ensureDefaultUrl();
      var slug = parsePath(location.pathname).slug;
      (function syncAfterApply() {
        try {
          if (rmApplyingUrl) {
            setTimeout(syncAfterApply, 50);
            return;
          }
        } catch (_e0) {}
        try {
          var cOn0 =
            typeof window !== "undefined" && typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn();
          if (cOn0 && !(window.rmNativeFlatView && window.rmNativeFlatView()) && typeof window !== "undefined" && typeof window.rmCoordsGetLatLng === "function") {
            var ll0 = window.rmCoordsGetLatLng();
            if (ll0) {
              syncUrlReplace({
                slug: rmSlugForCurrentPopup(slug),
                lat: ll0.lat,
                lng: ll0.lng,
                z: map.getZoom(),
                p: "1",
              });
              return;
            }
            syncUrlReplace({ slug: rmSlugForCurrentPopup(slug), p: "" });
            return;
          }
        } catch (_eC0) {}
        syncUrlReplace({ slug: rmSlugForCurrentPopup(slug) });
      })();
    });
    map.on("moveend zoomend", function () {
      if (rmInternalNav || rmApplyingUrl) return;
      try {
        if (window.__rmSuppressUrlUntil && Date.now() < window.__rmSuppressUrlUntil) return;
      } catch (_e0) {}
      var slug = rmShouldSuppressPopupSlug() ? "" : parsePath(location.pathname).slug;
      try {
        var cOn1 =
          typeof window !== "undefined" && typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn();
        if (cOn1 && !(window.rmNativeFlatView && window.rmNativeFlatView()) && typeof window !== "undefined" && typeof window.rmCoordsGetLatLng === "function") {
          var ll1 = window.rmCoordsGetLatLng();
          if (ll1) {
            syncUrlReplace({ slug: rmSlugForCurrentPopup(slug), lat: ll1.lat, lng: ll1.lng, z: map.getZoom(), p: "1" });
            return;
          }
          syncUrlReplace({ slug: rmSlugForCurrentPopup(slug), p: "" });
          return;
        }
      } catch (_eC1) {}
      syncUrlReplace({ slug: rmSlugForCurrentPopup(slug) });
    });
    map.on("baselayerchange", function (e) {
      var activeName = "";
      try {
        activeName = e && e.name ? String(e.name) : getActiveBasemapName();
      } catch (_eAN) {
        activeName = getActiveBasemapName();
      }
      rmLog("baselayerchange", { active: activeName });
      if (rmApplyingUrl || rmRestoreGuardActive()) {
        rmLog("baselayerchange_skip", { reason: "applyingUrl" });
        return;
      }
      try {
        if (Date.now() - __rmBootTs < 1200) {
          rmLog("baselayerchange_skip", { reason: "boot_guard" });
          return;
        }
      } catch (_eBG) {}
      try {
        if (typeof window !== "undefined") window.__rmLastBasemapName = activeName;
      } catch (_eLast) {}
      try {
        if (typeof window !== "undefined" && typeof window.rmCoordsHardOff === "function") window.rmCoordsHardOff();
      } catch (_eCTE) {}
      try {
        if (typeof window !== "undefined" && typeof window.rmCoordsHardOff === "function") window.rmCoordsHardOff();
      } catch (_eCC) {}
      try {
        if (typeof window !== "undefined" && typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff();
      } catch (_eMTE) {}
      try {
        if (typeof window !== "undefined" && typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff();
      } catch (_eMCA) {}
      syncUrlPush({ slug: "", layerKey: BASEMAP_TO_PATH[activeName] || "earth" });
      try {
        rmSetTitleLayer(activeName);
      } catch (_e) {}
    });
    map.on("popupopen", function (e) {
      try {
        rmLog("popupopen", { applyingUrl: rmApplyingUrl });
      } catch (_e) {}
      if (rmApplyingUrl) {
        try {
          rmLog("popupopen.defer", { reason: "applyingUrl", href: location && location.href ? location.href : "" });
        } catch (_eD) {}
        try {
          var src0 = e && e.popup ? e.popup._source : null;
          var p0 = src0 && src0.feature && src0.feature.properties ? src0.feature.properties : null;
          var active0 = getActiveBasemapName();
          var key0 = rmRouteKeyForPopupLayer(src0, active0);
          var slug0 = p0 ? rmSlugForFeature(key0, p0) : "";
          if (!slug0 && p0) slug0 = p0.slug || p0.id || p0.name || p0.title;
          slug0 = slugify(slug0);
          if (slug0) {
            var title0 = rmGetFeatureDisplayName(key0, p0) || rmDeslugify(slug0);
            var ll0 = null;
            try {
              if (e && e.popup && e.popup.getLatLng) ll0 = e.popup.getLatLng();
            } catch (_eLL0) {}
            rmPendingPopup = { key: key0, slug: slug0, title: title0, ll: ll0, t: Date.now(), tries: 0 };
            try {
              rmLog("popupopen.deferred_set", { key: key0, slug: slug0, title: title0 || "", ll: ll0 || null });
            } catch (_eDS) {}
            try {
              var curP0 = parsePath(location.pathname);
              if (curP0 && curP0.key === key0 && !String(curP0.slug || "").trim()) {
                syncUrlPush({
                  layerKey: key0,
                  slug: slug0,
                  lat: ll0 ? ll0.lat : undefined,
                  lng: ll0 ? ll0.lng : undefined,
                  z: undefined,
                });
                try {
                  rmLog("popupopen.deferred_push_now", { key: key0, slug: slug0, ll: ll0 || null });
                } catch (_eDSP) {}
              }
            } catch (_eDPush) {}
            (function retry() {
              try {
                if (!rmPendingPopup) return;
                if (!rmApplyingUrl) {
                  rmFlushPendingPopup("retry");
                  return;
                }
                rmPendingPopup.tries = (rmPendingPopup.tries || 0) + 1;
                try {
                  rmLog("popupopen.defer_retry", { tries: rmPendingPopup.tries, applyingUrl: rmApplyingUrl });
                } catch (_eDR) {}
                if (rmPendingPopup.tries > 25) {
                  try {
                    rmLog("popupopen.defer_giveup", { tries: rmPendingPopup.tries, applyingUrl: rmApplyingUrl });
                  } catch (_eDG) {}
                  return;
                }
                setTimeout(retry, 120);
              } catch (_eR) {}
            })();
          }
        } catch (_eD2) {}
        return;
      }
      try {
        var src = e && e.popup ? e.popup._source : null;
        if (!src || !src.feature || !src.feature.properties) return;
        var activeName = getActiveBasemapName();
        var key = rmRouteKeyForPopupLayer(src, activeName);
        var props = src.feature.properties;
        var slug = rmSlugForFeature(key, props);
        if (!slug) slug = props.slug;
        if (!slug) slug = props.id;
        if (!slug) slug = props.name;
        slug = slugify(slug);
        if (!slug) return;
        var fn = rmGetFeatureDisplayName(key, props) || rmDeslugify(slug);
        rmSetTitle(activeName, fn);
        syncUrlPush({ layerKey: key, slug: slug });
        try {
          if (e && e.popup && e.popup.getLatLng) {
            rmStorePopupLatLng(rmPublicRouteKey(key), slug, e.popup.getLatLng());
          }
        } catch (_e2) {}
      } catch (_e) {}
    });
    map.on("popupclose", function () {
      rmLog("popupclose");
      if(rmRestoreGuardActive())return;
      try {
        if (
          (document.querySelector && document.querySelector(".rm-lightbox")) ||
          (document.body && document.body.classList.contains("rm-lightbox-open"))
        ) {
          rmLog("popupclose_skip", { reason: "lightbox-open" });
          return;
        }
      } catch (_eLbOpen) {}
      rmPopupUrlClearUntil = Date.now() + 800;
      syncUrlPush({ slug: "" });
      try {
        rmSetTitleLayer(getActiveBasemapName());
      } catch (_e) {}
    });
  }
  window.addEventListener("popstate", function () {
    rmLog("window.popstate", { href: location && location.href ? location.href : "" });
    if (rmInternalNav) return;
    applyUrlToState();
    lastUrl = location.pathname + location.search + (location.hash || "");
    updateBodyClass(parsePath(location.pathname).key);
  });
  try {
    if (!window.__rmInternalLinkIntercept) {
      window.__rmInternalLinkIntercept = true;
      document.addEventListener(
        "click",
        function (e) {
          try {
            if (!e || e.defaultPrevented) return;
            if (e.button != null && e.button !== 0) return;
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            var t = e.target;
            if (!t || !t.closest) return;
            var a = t.closest("a");
            if (!a) return;
            var target = (a.getAttribute("target") || "").toLowerCase();
            if (target && target !== "_self") return;
            if (a.hasAttribute("download")) return;
            var href = a.getAttribute("href") || "";
            href = String(href || "").trim();
            if (!href || href[0] === "#") return;
            var url;
            try {
              url = new URL(a.href, location.href);
            } catch (_eU) {
              return;
            }
            if (!url || url.origin !== location.origin) return;
            var p = String(url.pathname || "");
            if (!(p === "/" || p.indexOf("/layer/") === 0)) return;
            e.preventDefault();
            rmLog("internalLink.click", { href: url.href });
            rmPush(url.pathname + (url.search || "") + (url.hash || ""));
            applyUrlToState();
            lastUrl = location.pathname + location.search + (location.hash || "");
            updateBodyClass(parsePath(location.pathname).key);
          } catch (_e) {}
        },
        true,
      );
    }
  } catch (_eIL) {}
})();




