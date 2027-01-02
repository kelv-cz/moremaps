/* Give every map/projection pair its own browser storage and URL view state. */
(function () {
  "use strict";
  var ROUTES = {
    earth: "Earth", countries: "Earth", flags: "Earth", coats: "Earth", eez: "Earth",
    moon: "Moon", mars: "Mars", solar: "Solar System", stars: "Nearest Stars",
    milkyway: "Milky Way", "local-group": "Local Galaxies", laniakea: "Laniakea Supercluster",
    universe: "Visible Universe"
  };
  var SPACE = { solar: "solar", stars: "stars", milkyway: "milkyway", "local-group": "localgroup", laniakea: "laniakea", universe: "universe" };
  var raw = {};
  var pendingViewRestore = null;
  try {
    var proto = Storage.prototype;
    raw.get = proto.getItem;
    raw.set = proto.setItem;
    raw.remove = proto.removeItem;
    raw.key = proto.key;
    raw.clear = proto.clear;
  } catch (_) { return; }
  function routeKey(url) {
    var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(url);
    return identity ? identity.key : "";
  }
  function classify(url) {
    var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(url);
    return identity ? { key: identity.key, mode: identity.projection, id: identity.id } : null;
  }
  function rawKey(key, mode) {
    /* The Laniakea 2D plane is now a fixed perspective snapshot, so its old
       orthographic camera coordinates are not valid in the new projection. */
    var version = key === "laniakea" && mode === "2d" ? "v21" : key === "solar" && mode === "2d" ? "v21" : key === "moon" || key === "mars" ? "v20" : "v18";
    return "__rm_view_state_" + version + "__:" + key + ":" + mode;
  }
  function storagePrefix(storage) {
    var active = classify(location.href);
    return active && storage !== undefined ? "__rm_map_isolation_v18__:" + active.id + ":" : "__rm_map_isolation_v18__:global:";
  }
  function scopedKey(storage, key) {
    key = String(key);
    return /^__rm_view_state_v(?:18|20|21)__:/.test(key) ? key : storagePrefix(storage) + key;
  }
  function saveView(view) {
    if (!view) return;
    try {
      if (pendingViewRestore && Date.now() < pendingViewRestore.until && view.id !== pendingViewRestore.id) {
        return;
      }
      var q = new URLSearchParams(view.search != null ? view.search : (location.search || "")), host = window.RMSceneHost;
      if (host && typeof host.captureView === "function" && !view.search && !(q.has("lat") && q.has("lng") && q.has("z"))) {
        var captured = host.captureView({ mapKey: view.key, projection: view.mode, variant: null });
        if (captured.status === "captured" && captured.view) {
          q.set("lat", Number(captured.view.center[0]).toFixed(6));
          q.set("lng", Number(captured.view.center[1]).toFixed(6));
          q.set("z", String(captured.view.zoom));
        }
      }
      // A detail is a route selection, not part of a remembered camera.
      if(view.key==="earth")window.RMLayers.clearSelections(q,"");
      raw.set.call(localStorage, rawKey(view.key, view.mode), q.toString());
      raw.set.call(localStorage, "__rm_last_map_mode_v1__:" + view.key, view.mode);
    } catch (_) {}
  }
  function getViewState(key, mode) {
    try { return raw.get.call(localStorage, rawKey(key, mode)); } catch (_) { return null; }
  }
  function shouldUseWidePlanetHome(key) {
    if (key !== "moon" && key !== "mars") return false;
    try {
      var mapWidth = window.map && typeof window.map.getSize === "function" ? window.map.getSize().x : window.innerWidth;
      if (!(mapWidth > 1000)) return false;
      var saved = getViewState(key, "2d");
      if (saved === null) return true;
      var q = new URLSearchParams(saved), camera = q.has("lat") && q.has("lng") && q.has("z") &&
        [q.get("lat"), q.get("lng"), q.get("z")].every(function (value) { return value != null && isFinite(Number(value)); });
      return !camera || (Number(q.get("lat")) === 0 && Number(q.get("lng")) === 0 && Number(q.get("z")) === 1);
    } catch (_) { return false; }
  }
  function preferLastMode(target) {
    if (!target) return target;
    try {
      var mode = raw.get.call(localStorage, "__rm_last_map_mode_v1__:" + target.key);
      if (mode === "2d" || mode === "3d") {
        target.mode = mode;
        target.id = target.key + ":" + mode;
      }
    } catch (_) {}
    return target;
  }
  function defaultQuery(key, mode) {
    var q = new URLSearchParams();
    if (key === "earth") q.set("v", mode === "3d" ? "1-33-37" : "33-37");
    else if (key === "moon" || key === "mars") { if (mode === "3d") q.set("g", "1"); q.set("m", "flags"); }
    else if (SPACE[key] && mode === "3d") q.set("v", "2");
    else if (key === "laniakea" && mode === "2d") { q.set("lat", "0"); q.set("lng", "0"); q.set("z", "3"); }
    return q;
  }
  function normalizeQuery(q, key, mode) {
    /* Projection snapshots describe camera/layers, never a transient popup or lightbox. */
    q.delete("lb");
    q.delete("lbf");
    q.delete("lbc");
    if (key === "earth") {
      var explicitEarthLayers = q.has("v");
      var v = String(q.get("v") || "").split("-").filter(Boolean);
      v = v.filter(function (id) { return id !== "1" && id !== "8"; });
      if (mode === "3d") v.unshift("1");
      if (!v.some(function (id) { return /^(31|32|33|34|35|36|39|41|42|43|44|45|46|47|48|49|50|51|62)$/.test(id); })) v.push("33");
      if (mode === "2d" && !explicitEarthLayers) v.push("37");
      q.delete("sat");
      window.RMLayers.clearSelections(q,""); // same-map projection switches restore live source
      q.set("v", Array.from(new Set(v)).join("-"));
    } else if (key === "moon" || key === "mars") {
      if (mode === "3d") q.set("g", "1"); else q.delete("g");
      if (!/^(flags|missions)$/.test(q.get("m") || "")) q.set("m", "flags");
    } else if (SPACE[key]) {
      window.RMRouteIdentity.setLayer(q,"2",mode==="3d");
    }
    return q;
  }
  /* Projection switches change the camera and projection only. The source
     projection owns the active auxiliary layers, including explicit OFF. */
  function mergeEarthProjectionLayers(source,requested,target,mode) {
    var ids=function(q){return String(q.get("v")||"").split("-").filter(Boolean);};
    var sourceIds=ids(source),requestedIds=ids(requested),targetIds=ids(target);
    var basePattern=/^(31|32|33|34|35|36|39|41|42|43|44|45|46|47|48|49|50|51|62)$/;
    var themePattern={test:id=>["0","60",...window.RMLayers.choiceIds()].includes(id)};
    var auxPattern=/^(38|40|52|53|54|55|56|57|66|67|79)$/;
    var base=requestedIds.find(id=>basePattern.test(id))||sourceIds.find(id=>basePattern.test(id))||targetIds.find(id=>basePattern.test(id))||"33";
    if(mode==="3d"&&(base==="50"||base==="51"))base="31";
    var themes=source.has("v")?sourceIds.filter(id=>themePattern.test(id)):requestedIds.filter(id=>themePattern.test(id));
    var extra=sourceIds.filter(id=>auxPattern.test(id)&&(id!=='79'||themes.includes('78')));
    var rest=targetIds.filter(id=>!basePattern.test(id)&&!themePattern.test(id)&&!auxPattern.test(id)&&!["1","2","8"].includes(id));
    target.set("v",Array.from(new Set((mode==="3d"?["1"]:[]).concat(base,themes,extra,rest))).join("-"));
    if(extra.includes("56")&&source.has("sat")){target.set("sat",source.get("sat"));if(source.has("lb"))target.set("lb","");}
    else {target.delete("sat");}
    if(source.has("bearing"))target.set("bearing",source.get("bearing"));else target.delete("bearing");
    window.RMLayers.mergeSelections(source,target,themes);
    return target;
  }
  /* A current-projection layer change is authoritative during camera settling. */
  function reconcileEarthPendingLayers(pending,url,after) {
    if(!pending||pending.key!=="earth"||!pending.target||!after||after.id!==pending.id||!url.searchParams.has("v"))return;
    var q=new URLSearchParams(pending.search);
    q.set("v",url.searchParams.get("v"));
    pending.search=pending.target.search="?"+q.toString();
  }
  function makeTargetUrl(url, target) {
    var saved = getViewState(target.key, target.mode), q;
    if (saved !== null) q = new URLSearchParams(saved);
    else q = defaultQuery(target.key, target.mode);
    q = normalizeQuery(q, target.key, target.mode);
    /* Upgrade the previous Laniakea home camera saved by the map picker. */
    if (target.key === "laniakea" && target.mode === "2d" &&
        q.has("lat") && q.has("lng") && q.has("z") &&
        Number(q.get("lat")) === 0 && Number(q.get("lng")) === 0 && Number(q.get("z")) === 4) {
      q.set("z", "3");
    }
    /* Upgrade only the old default camera that was persisted before the
       wide-screen Moon/Mars home changed to zoom 3. Preserve other saved views. */
    if ((target.key === "moon" || target.key === "mars") && target.mode === "2d") {
      var camera = q.has("lat") && q.has("lng") && q.has("z") &&
        [q.get("lat"), q.get("lng"), q.get("z")].every(function (value) { return value != null && isFinite(Number(value)); });
      var legacyHome = camera && Number(q.get("lat")) === 0 && Number(q.get("lng")) === 0 && Number(q.get("z")) === 1;
      if ((!camera || legacyHome) && shouldUseWidePlanetHome(target.key)) try {
        var mapWidth = window.map && typeof window.map.getSize === "function" ? window.map.getSize().x : window.innerWidth;
        var home = mapWidth > 1000 && typeof window.rmDefaultViewForBasemap === "function"
          ? window.rmDefaultViewForBasemap(mapName(target.key), "map")
          : null;
        if (home && home.center && isFinite(Number(home.zoom))) {
          q.set("lat", String(home.center[0]));
          q.set("lng", String(home.center[1]));
          q.set("z", String(home.zoom));
        }
      } catch (_) {}
    }
    url.search = q.toString();
    target.search = url.search;
    return url;
  }
  function prepareFullNavigation(requestedUrl) {
    try {
      var url = requestedUrl instanceof URL ? new URL(requestedUrl.href) : new URL(String(requestedUrl || location.href), location.href);
      var before = classify(location.href), after = classify(url);
      if (!before || !after || before.key === after.key) return requestedUrl;
      saveView(before);
      var target = preferLastMode({ key: after.key, mode: after.mode, id: after.id });
      url = makeTargetUrl(url, target);
      return url.pathname + url.search + url.hash;
    } catch (_) { return requestedUrl; }
  }
  /* Router also caches lat/lng/zoom in memory. Scope that cache by map and mode. */
  try {
    var basemapViews = Object.create(null);
    Object.defineProperty(window, "__rmBasemapViews", {
      configurable: true,
      get: function () {
        var active = classify(location.href);
        if (!active) return Object.create(null);
        return basemapViews[active.id] || (basemapViews[active.id] = Object.create(null));
      },
      set: function (value) {
        var active = classify(location.href);
        if (active) basemapViews[active.id] = value && typeof value === "object" ? value : Object.create(null);
      }
    });
  } catch (_) {}
  function mapName(key) { return ROUTES[key] || "Earth"; }
  function targetHasCamera(target) {
    var q = new URLSearchParams(target && target.search || "");
    return q.has("lat") && q.has("lng") && q.has("z") && isFinite(Number(q.get("lat"))) && isFinite(Number(q.get("lng"))) && isFinite(Number(q.get("z")));
  }
  function captureTargetCamera(target) {
    if (!target || targetHasCamera(target)) return target && target.search || "";
    var q = new URLSearchParams(target.search || ""), view = null;
    try {
      var host = window.RMSceneHost;
      if (host && typeof host.captureView === "function") {
        var captured = host.captureView({ mapKey: target.key, projection: target.mode, variant: null });
        if (captured.status === "captured" && captured.view && captured.view.center) {
          view = { center: captured.view.center, zoom: captured.view.zoom };
        }
      }
    } catch (_) {}
    if (!view && target.mode === "2d") try {
      if (window.map && window.map.getCenter && window.map.getZoom) {
        var center = window.map.getCenter();
        if (center) view = { center: [center.lat, center.lng], zoom: window.map.getZoom() };
      }
    } catch (_) {}
    if (!view || !view.center || !isFinite(Number(view.zoom))) return target.search || "";
    q.set("lat", Number(view.center[0]).toFixed(6));
    q.set("lng", Number(view.center[1]).toFixed(6));
    q.set("z", String(view.zoom));
    target.search = "?" + q.toString();
    return target.search;
  }
  function ensureTargetHomeCamera(target) {
    if (!target || typeof window.rmDefaultViewForBasemap !== "function") return false;
    var planet2d = (target.key === "moon" || target.key === "mars") && target.mode === "2d";
    if (targetHasCamera(target)) {
      var current = new URLSearchParams(target.search || "");
      var legacyPlanetHome = planet2d && Number(current.get("lat")) === 0 && Number(current.get("lng")) === 0 && Number(current.get("z")) === 1;
      if (!legacyPlanetHome) return false;
    }
    try {
      var mode = target.mode === "3d" ? "globe" : "map";
      var home = window.rmDefaultViewForBasemap(mapName(target.key), mode);
      if (!home || !home.center || !isFinite(Number(home.zoom))) return false;
      var q = new URLSearchParams(target.search || "");
      q.set("lat", Number(home.center[0]).toFixed(6));
      q.set("lng", Number(home.center[1]).toFixed(6));
      q.set("z", String(home.zoom));
      target.search = "?" + q.toString();
      return true;
    } catch (_) { return false; }
  }
  function applyTargetView(target, attempt) {
    attempt = attempt || 0;
    if (!target || !window.map) return;
    if ((target.key === "moon" || target.key === "mars") && target.mode === "2d") ensureTargetHomeCamera(target);
    var q=new URLSearchParams(target.search!=null?target.search:(location.search||'')),mapNameValue=mapName(target.key),camera=window.RMMapState.camera(q),valid=!!camera,lat=camera?.lat,lng=camera?.lng,z=camera?.z;
    var host = window.RMSceneHost, owner = { mapKey: target.key, projection: target.mode==="2d"&&/^(earth|moon|mars)$/.test(target.key)?"flat":target.mode, variant: null }, adapter = host && host.get && host.get(owner);
    if (adapter && adapter.view) {
      var hostResult = valid
        ? host.applyView(owner, { center: [lat, lng], zoom: z })
        : host.home(owner);
      if (hostResult && hostResult.status === "applied" && target.mode === "3d") return;
      // Native terrestrial flats have already received this view through the
      // adapter; do not apply the same camera a second time via the host map.
      if(hostResult&&hostResult.status==='applied'&&valid&&target.mode==='2d'&&/^(earth|moon|mars)$/.test(target.key))return;
    }
    if (target.mode === "3d") {
      var scene = target.key === "earth" ? window.layer_earth_globe : target.key === "moon" || target.key === "mars" ? window["layer_" + target.key + "_globe"] : window["layer_" + SPACE[target.key] + "_3d"];
      if(!scene||!scene._container){var generation=settleGeneration;if(attempt<20)setTimeout(function(){if(generation===settleGeneration&&classify(location.href)?.id===target.id)applyTargetView(target,attempt+1);},180);return;}
      if (valid && typeof scene.setViewLatLng === "function") scene.setViewLatLng(lat, lng, z, false);
      else if (valid && typeof scene._readUrlState === "function") scene._readUrlState();
      else if (!valid && typeof scene.resetHome === "function") scene.resetHome();
      else if (!valid && typeof window.rmDefaultViewForBasemap === "function" && typeof scene.setViewLatLng === "function") {
        var home = window.rmDefaultViewForBasemap(mapNameValue, "globe");
        if (home && home.center) scene.setViewLatLng(home.center[0], home.center[1], home.zoom, false);
      }
      if (scene._syncUrl) scene._syncUrl(true);
      return;
    }
    var view = valid ? { center: [lat, lng], zoom: z } : null;
    if (!view && typeof window.rmDefaultViewForBasemap === "function") view = window.rmDefaultViewForBasemap(mapNameValue, "map");
    if (view && view.center && window.map.setView) {
      window.map.setView(view.center, view.zoom, { animate: false });
      var flatNames = { earth: "rmEarthFlatApplyView", moon: "rmMoonFlatApplyView", mars: "rmMarsFlatApplyView", solar: "rmSolarFlatApplyView", stars: "rmStarsFlatApplyView", milkyway: "rmMilkyWayFlatApplyView", "local-group": "rmLocalGroupFlatApplyView", laniakea: "rmLaniakeaFlatApplyView", universe: "rmUniverseFlatApplyView" };
      var apply = window[flatNames[target.key]];
      if (apply) apply(view.center[0], view.center[1], view.zoom);
    }
  }
  var settleGeneration=0;
  function settle(target) {
    if (!target) return;
    var generation=++settleGeneration;
    [0, 180, 650, 1500, 3200].forEach(function (delay, index) { setTimeout(function () {
      var active = classify(location.href);
      if (generation!==settleGeneration||!active||active.id!==target.id)return;
      applyTargetView(target);
      if (index === 0) try { window.dispatchEvent(new PopStateEvent("popstate", { state: history.state })); } catch (_) {}
      if (index === 4) {
        if (!ensureTargetHomeCamera(target)) captureTargetCamera(target);
        applyTargetView(target);
        if (target.search) try {
          if(target.key==="earth"||target.key==="moon"||target.key==="mars"||SPACE[target.key]){
            var currentQuery=new URLSearchParams(location.search),settledQuery=new URLSearchParams(target.search);
            ["lat","lng","z","v","space3d"].forEach(function(name){if(settledQuery.has(name))currentQuery.set(name,settledQuery.get(name));else currentQuery.delete(name);});
            history.replaceState(history.state,"",location.pathname+"?"+currentQuery.toString()+(location.hash||""));
          }else history.replaceState(history.state, "", location.pathname + target.search + (location.hash || ""));
        } catch (_eRestoreTargetUrl) {}
      }
      saveView(target);
      if (index === 4 && pendingViewRestore && pendingViewRestore.id === target.id) pendingViewRestore = null;
    }, delay); });
  }
  try {
    var storageProto = Storage.prototype;
    storageProto.getItem = function (key) { return raw.get.call(this, scopedKey(this, key)); };
    storageProto.setItem = function (key, value) { return raw.set.call(this, scopedKey(this, key), value); };
    storageProto.removeItem = function (key) { return raw.remove.call(this, scopedKey(this, key)); };
    storageProto.clear = function () {
      var prefix = storagePrefix(this), keys = [];
      for (var i = this.length - 1; i >= 0; i--) { var k = raw.key.call(this, i); if (k && k.indexOf(prefix) === 0) keys.push(k); }
      keys.forEach(function (k) { raw.remove.call(this, k); }, this);
    };
    storageProto.key = function (index) {
      var prefix = storagePrefix(this), keys = [];
      for (var i = 0; i < this.length; i++) { var k = raw.key.call(this, i); if (k && k.indexOf(prefix) === 0) keys.push(k.slice(prefix.length)); }
      return keys[Number(index)] == null ? null : keys[Number(index)];
    };
  } catch (_) {}
  var viewSaveTimer=0;
  function wrapHistory(method) {
    var original = history[method];
    function saveEarthProjectionView(target, fallbackSearch) {
      if (!target || target.key !== "earth") return;
      try {
        var namedKey = "countries:" + (target.mode === "3d" ? "globe" : "classic");
        var named = window.__rmNamedMapViews && window.__rmNamedMapViews[namedKey];
        var saved = getViewState("earth", target.mode);
        var q = new URLSearchParams(saved != null ? saved : (fallbackSearch || location.search || ""));
        if (named && isFinite(Number(named.lat)) && isFinite(Number(named.lng)) && isFinite(Number(named.z))) {
          q.set("lat", String(named.lat));
          q.set("lng", String(named.lng));
          q.set("z", String(named.z));
        }
        saveView({ key: "earth", mode: target.mode, id: "earth:" + target.mode, search: "?" + q.toString() });
      } catch (_eEarthProjectionView) {}
    }
    history[method] = function (state, title, requestedUrl) {
      var before = classify(location.href), url;
      try { url = requestedUrl == null ? new URL(location.href) : new URL(String(requestedUrl), location.href); } catch (_) { return original.apply(this, arguments); }
      var after = classify(url), mapPickerTarget = "";
      /* While a picker return is settling, a hidden previous projection can
         still publish its URL. Keep the destination camera/mode authoritative
         for same-map history writes until the target scene has settled. */
      if (pendingViewRestore && Date.now() < pendingViewRestore.until && routeKey(url) === pendingViewRestore.key && pendingViewRestore.search) {
        reconcileEarthPendingLayers(pendingViewRestore,url,after);
        if(pendingViewRestore.key!=="earth"&&after?.id===pendingViewRestore.id&&pendingViewRestore.target){
          var nextV=new URLSearchParams(pendingViewRestore.search);
          if(url.searchParams.has("v"))nextV.set("v",url.searchParams.get("v"));else nextV.delete("v");
          pendingViewRestore.search=pendingViewRestore.target.search="?"+nextV.toString();
        }
        var expected = new URLSearchParams(pendingViewRestore.search);
        ["lat", "lng", "z", "v", "space3d"].forEach(function (name) {
          if (expected.has(name)) url.searchParams.set(name, expected.get(name));
          else url.searchParams.delete(name);
        });
        after = classify(url);
        arguments[2] = url.pathname + url.search + url.hash;
      }
      try { mapPickerTarget = String(window.__rmRequestedMapRoot || ""); } catch (_) {}
      var pickerSwitch = !!(after && mapPickerTarget && after.key === routeKey({ pathname: "/" + mapPickerTarget }) && (!before || before.key !== after.key));
      var routeSwitch = !!(before && after && before.key !== after.key);
      var modeSwitch = !!(before && after && before.key === after.key && before.mode !== after.mode);
      /* Earth's overlay controller and the other native astronomy projection
         controllers own their own round trips. Solar System is the exception:
         its flat camera was not restored by its native v=2 switch, so let the
         shared per-projection snapshot own that transition. */
      var earthNativeTarget = "";
      if (modeSwitch && before && after && before.key === "earth") {
        earthNativeTarget = "countries:" + (after.mode === "3d" ? "globe" : "classic");
      }
      var earthNativeHasTarget = false;
      try {
        earthNativeHasTarget = !!(earthNativeTarget && window.__rmNamedMapViews && window.__rmNamedMapViews[earthNativeTarget]);
      } catch (_eEarthNativeTarget) {}
      /* Earth’s overlay controller captures the outgoing camera and applies
         the named destination camera before it writes the new projection ID.
         Once that destination exists, do not reinterpret its URL camera as
         the camera of the projection that is being left. */
      var planetOwnsSwitch = !!(modeSwitch && before && (before.key === "moon" || before.key === "mars") && window.rmEarthProjectionSwitch && window.rmEarthProjectionSwitch.owns(before.key));
      if (planetOwnsSwitch) saveView(before);
      var sceneOwnsModeSwitch = planetOwnsSwitch || !!(modeSwitch && before && ((SPACE[before.key] && before.key !== "solar") || earthNativeHasTarget));
      var target = null;
      if (modeSwitch && before && before.key === "earth") {
        /* The Earth controller has already saved the outgoing native view
           before it changes `v`; the incoming URL now carries the destination
           camera. Persist those two states under their own projection IDs. */
        saveEarthProjectionView(before, location.search);
        if (earthNativeHasTarget) {
          var nativeSource=new URLSearchParams(location.search),nativeRequested=new URLSearchParams(url.search);
          mergeEarthProjectionLayers(nativeSource,nativeRequested,url.searchParams,after.mode);
          arguments[2]=url.pathname+url.search+url.hash;
          saveView({ key: "earth", mode: after.mode, id: after.id, search: url.search });
        }
      }
      if ((modeSwitch && !sceneOwnsModeSwitch) || routeSwitch || pickerSwitch) {
        if (!(modeSwitch && before && before.key === "earth")) saveView(before);
        target = (pickerSwitch || routeSwitch)
          ? preferLastMode({ key: after.key, mode: after.mode, id: after.id })
          : { key: after.key, mode: after.mode, id: after.id };
        var requestedEarthSearch = url.search;
        url = makeTargetUrl(url, target);
        /* Earth's native projection toggle writes the selected overlay into
           the requested URL. Keep that explicit selection while the shared
           owner restores this projection's independent camera snapshot. */
        if (modeSwitch && before && before.key === "earth") {
          var earthSource=new URLSearchParams(location.search), earthRequested=new URLSearchParams(requestedEarthSearch);
          var targetEarthQuery=new URLSearchParams(url.search);
          mergeEarthProjectionLayers(earthSource,earthRequested,targetEarthQuery,after.mode);
          url.search=targetEarthQuery.toString();
          target.search=url.search;
        }
        if(modeSwitch&&before&&SPACE[before.key]){
          var sourceSpace=new URLSearchParams(location.search),destinationSpace=new URLSearchParams(url.search);
          if(sourceSpace.has("v"))destinationSpace.set("v",sourceSpace.get("v"));else destinationSpace.delete("v");
          window.RMRouteIdentity.setLayer(destinationSpace,"2",after.mode==="3d");
          url.search=destinationSpace.toString();target.search=url.search;
        }
        // Preserve grid and satellite overlays across planetary projections, independent of filters.
        if (modeSwitch && before && (before.key==="moon"||before.key==="mars")) {
          var planetSource=new URLSearchParams(location.search),sourcePlanetOverlays=window.RMRouteIdentity.ids(planetSource.get("v")).filter(function(id){return id==="53"||id==="56";});
          var planetQuery=new URLSearchParams(url.search);
          var planetIds=String(planetQuery.get("v")||"").split("-").filter(function(id){return id&&id!=="53"&&id!=="56";});
          planetIds=Array.from(new Set(planetIds.concat(sourcePlanetOverlays)));
          if(planetIds.length)planetQuery.set("v",planetIds.join("-"));else planetQuery.delete("v");
          var satKey=before.key==="moon"?"lsat":"msat";
          if(sourcePlanetOverlays.includes("56")&&planetSource.has(satKey))planetQuery.set(satKey,planetSource.get(satKey));else planetQuery.delete(satKey);
          ["night-2d","night-3d","rotation","rotation-speed"].forEach(function(suffix){var key=before.key+"-"+suffix;if(planetSource.has(key))planetQuery.set(key,planetSource.get(key));else planetQuery.delete(key);});
          url.search=planetQuery.toString();
          target.search=url.search;
        }
        pendingViewRestore = { id: target.id, key: target.key, search: url.search, target: target, until: Date.now() + 5000 };
        arguments[2] = url.pathname + url.search + url.hash;
        var result = original.apply(this, arguments);
        saveView(target);
        settle(target);
        return result;
      }
      var result = original.apply(this, arguments);
      var current = classify(location.href);
      if(current){clearTimeout(viewSaveTimer);viewSaveTimer=setTimeout(function(){var still=classify(location.href);if(still&&still.id===current.id)saveView(still);},80);}
      return result;
    };
  }
  /* A new explicit projection click supersedes any older Earth restoration. */
  document.addEventListener("click",function(event){if(event.isTrusted&&event.target?.closest?.(".rm-earth-projection-btn,.rm-countries-mode-btn")&&classify(location.href)?.key==="earth"&&pendingViewRestore?.key==="earth"){pendingViewRestore=null;settleGeneration++;}},true);
  wrapHistory("replaceState");
  wrapHistory("pushState");
  window.rmMapViewStateIsolation = { classify: classify, defaultQuery: defaultQuery, prepareFullNavigation: prepareFullNavigation, shouldUseWidePlanetHome: shouldUseWidePlanetHome, cancelPendingProjection:function(key){if(pendingViewRestore&&pendingViewRestore.key===key){pendingViewRestore=null;settleGeneration++;}}, setPendingPlanetSatellite:function(key,on){var p=pendingViewRestore;if(!p||p.key!==key||!p.target||Date.now()>=p.until)return;var q=new URLSearchParams(p.search),ids=String(q.get("v")||"").split("-").filter(function(id){return id&&id!=="56";});if(on)ids.push("56");if(ids.length)q.set("v",ids.join("-"));else q.delete("v");p.search=p.target.search="?"+q.toString();}, setPendingLayer:function(key,id,on){var p=pendingViewRestore;if(!p||p.key!==key||!p.target||Date.now()>=p.until)return;var q=new URLSearchParams(p.search);window.RMRouteIdentity.setLayer(q,id,on);p.search=p.target.search="?"+q.toString();}, version: 27 };
})();
