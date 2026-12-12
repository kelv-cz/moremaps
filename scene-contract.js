/* Small compatibility contract for map-owned detail adapters. */
(function (window) {
  "use strict";

  var adapters = Object.create(null);

  function ownerOf(value) {
    value = value || {};
    var mapKey = String(value.mapKey || "").trim();
    var projection = String(value.projection || "").trim().toLowerCase();
    var variant = value.variant == null || value.variant === "" ? null : String(value.variant);
    if (!mapKey || (projection !== "flat" && projection !== "3d")) return null;
    return { mapKey: mapKey, projection: projection, variant: variant };
  }

  function keyOf(owner) {
    var normalized = ownerOf(owner);
    return normalized ? normalized.mapKey + "|" + normalized.projection + "|" + (normalized.variant || "") : "";
  }

  function result(status, owner, featureRef) {
    return { status: status, owner: ownerOf(owner), featureRef: featureRef || null };
  }

  var host = window.RMSceneHost || {};
  host.register = function (adapter) {
    var owner = ownerOf(adapter);
    var key = keyOf(owner);
    if (!key || !adapter || (!adapter.view && !adapter.details)) return false;
    if (Object.prototype.hasOwnProperty.call(adapters, key)) return false;
    adapters[key] = adapter;
    return true;
  };
  host.get = function (owner) {
    var key = keyOf(owner);
    return key && Object.prototype.hasOwnProperty.call(adapters, key) ? adapters[key] : null;
  };
  host.captureView = function (owner) {
    var normalizedOwner = ownerOf(owner), adapter = host.get(normalizedOwner);
    if (!adapter || !adapter.view || typeof adapter.view.capture !== "function") return result("unsupported", normalizedOwner);
    try {
      if (typeof adapter.isActive === "function" && !adapter.isActive()) return result("inactive", normalizedOwner);
      var view = adapter.view.capture();
      return view ? { status: "captured", owner: normalizedOwner, view: view } : result("error", normalizedOwner);
    } catch (_captureError) { return result("error", normalizedOwner); }
  };
  function validViewNumber(value){return (typeof value==='number'||typeof value==='string'&&value.trim()!=='')&&Number.isFinite(Number(value));}
  host.applyView = function (owner, view) {
    var normalizedOwner = ownerOf(owner), adapter = host.get(normalizedOwner);
    if (!adapter || !adapter.view || typeof adapter.view.apply !== "function") return result("unsupported", normalizedOwner);
    try {
      if (typeof adapter.isActive === "function" && !adapter.isActive()) return result("inactive", normalizedOwner);
      if (!view || !view.center || view.center.length < 2 || !validViewNumber(view.center[0]) || !validViewNumber(view.center[1]) || !validViewNumber(view.zoom)) return result("error", normalizedOwner);
      return result(adapter.view.apply(view) === true ? "applied" : "error", normalizedOwner);
    } catch (_applyError) { return result("error", normalizedOwner); }
  };
  host.home = function (owner) {
    var normalizedOwner = ownerOf(owner), adapter = host.get(normalizedOwner);
    if (!adapter || !adapter.view || typeof adapter.view.home !== "function") return result("unsupported", normalizedOwner);
    try {
      if (typeof adapter.isActive === "function" && !adapter.isActive()) return result("inactive", normalizedOwner);
      return result(adapter.view.home() === true ? "applied" : "error", normalizedOwner);
    } catch (_homeError) { return result("error", normalizedOwner); }
  };
  host.openDetail = function (owner, featureRef, options) {
    var normalizedOwner = ownerOf(owner);
    var ref = featureRef && typeof featureRef === "object" ? featureRef : { id: featureRef };
    var adapter = host.get(normalizedOwner);
    if (!adapter) return result("unsupported", normalizedOwner, ref);
    if (!adapter.details || typeof adapter.details.open !== "function") return result("unsupported", normalizedOwner, ref);
    try {
      if (typeof adapter.isActive === "function" && !adapter.isActive()) return result("inactive", normalizedOwner, ref);
      var opened = adapter.details.open(ref, options || {});
      if (!opened || !/^(opened|not-found|unsupported|inactive|error)$/.test(opened.status || "")) {
        return result("error", normalizedOwner, ref);
      }
      return result(opened.status, normalizedOwner, opened.featureRef || ref);
    } catch (_openError) {
      return result("error", normalizedOwner, ref);
    }
  };

  window.RMSceneHost = host;

  function solarSlug(value) {
    value = String(value || "").trim().replace(/^(?:solar|balls)-/i, "").toLowerCase();
    try { value = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""); } catch (_normalizeError) {}
    return value.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  host.register({
    mapKey: "solar",
    projection: "3d",
    variant: null,
    isActive: function () {
      var map = window.map;
      var scene = window.layer_solar_3d;
      return !!(map && scene && typeof map.hasLayer === "function" && map.hasLayer(scene));
    },
    view: sceneView("layer_solar_3d", null),
    details: {
      open: function (featureRef) {
        var scene = window.layer_solar_3d;
        var requested = solarSlug(featureRef && (featureRef.id || featureRef.slug || featureRef.name));
        var bodies = scene && scene._bodies || [];
        var body = null;
        if (!requested) return { status: "unsupported" };
        for (var i = 0; i < bodies.length; i++) {
          var candidate = bodies[i];
          var properties = candidate && candidate.feature && candidate.feature.properties || {};
          if (solarSlug(properties.id || candidate.id) === requested || solarSlug(properties.name || candidate.name) === requested) {
            body = candidate;
            break;
          }
        }
        if (!body) return { status: "not-found" };
        if (typeof scene._setFocusBody !== "function" || typeof scene._showFeaturePopup !== "function") {
          return { status: "unsupported" };
        }
        if (scene._setFocusBody(body, false) === false) return { status: "error" };
        scene._showFeaturePopup(body, 0, 0);
        if (!scene._popup || scene._activeFeature !== body) return { status: "error" };
        return { status: "opened", featureRef: { id: String((body.feature && body.feature.properties && body.feature.properties.id) || body.id || requested) } };
      }
    }
  });

  function registerPlanetGlobe(mapKey) {
    var sceneName = "layer_" + mapKey + "_globe";
    host.register({
      mapKey: mapKey,
      projection: "3d",
      variant: null,
      isActive: function () {
        var map = window.map;
        var scene = window[sceneName];
        return !!(map && scene && typeof map.hasLayer === "function" && map.hasLayer(scene));
      },
      view: sceneView(sceneName, null),
      details: {
        open: function (featureRef) {
          var scene = window[sceneName];
          var id = String(featureRef && (featureRef.id || featureRef.slug) || "").trim();
          if (!id) return { status: "unsupported" };
          if (!scene || typeof scene.findFeatureById !== "function" || typeof scene.openFeaturePopupById !== "function") {
            return { status: "unsupported" };
          }
          var feature = scene.findFeatureById(id);
          if (!feature) return { status: "not-found" };
          if (scene.openFeaturePopupById(id) !== true) return { status: "error" };
          if (!scene._popup || scene._selectedFeature !== feature) return { status: "error" };
          return { status: "opened", featureRef: { id: id } };
        }
      }
    });
  }

  registerPlanetGlobe("moon");
  registerPlanetGlobe("mars");

  function registerSpaceGlobe(mapKey, sceneKey) {
    var sceneName = "layer_" + sceneKey + "_3d";
    host.register({
      mapKey: mapKey,
      projection: "3d",
      variant: null,
      isActive: function () {
        var map = window.map;
        var scene = window[sceneName];
        return !!(map && scene && typeof map.hasLayer === "function" && map.hasLayer(scene));
      },
      view: sceneView(sceneName, null),
      details: {
        open: function (featureRef) {
          var scene = window[sceneName];
          var id = String(featureRef && (featureRef.id || featureRef.slug) || "").trim();
          if (!id) return { status: "unsupported" };
          var feature = null;
          var markers = scene && scene._markers || [];
          for (var i = 0; i < markers.length; i++) {
            var item = markers[i] && (markers[i].__rmFeature || markers[i].__rmBody);
            var properties = item && item.feature && item.feature.properties || item && item.properties || {};
            if (String(properties.id || properties.seq || "") === id) {
              feature = item;
              break;
            }
          }
          if (!feature) return { status: scene ? "not-found" : "inactive" };
          if (typeof scene._showFeaturePopup !== "function") return { status: "unsupported" };
          scene._showFeaturePopup(feature);
          if (!scene._popup || scene._activeFeature !== feature) return { status: "error" };
          return { status: "opened", featureRef: { id: id } };
        }
      }
    });
  }

  registerSpaceGlobe("stars", "stars");
  registerSpaceGlobe("milkyway", "milkyway");
  registerSpaceGlobe("local-group", "localgroup");
  registerSpaceGlobe("laniakea", "laniakea");
  registerSpaceGlobe("universe", "universe");

  function sceneView(sceneName, flatApi) {
    return {
      capture: function () {
        if (flatApi && typeof window[flatApi + "View"] === "function") {
          var flat = window[flatApi + "View"]();
          return flat && isFinite(Number(flat.lat)) && isFinite(Number(flat.lng)) && isFinite(Number(flat.z))
            ? { center: [Number(flat.lat), Number(flat.lng)], zoom: Number(flat.z) } : null;
        }
        var q = new URLSearchParams(location.search || ""), lat = Number(q.get("lat")), lng = Number(q.get("lng")), zoom = Number(q.get("z"));
        return q.has("lat") && q.has("lng") && q.has("z") && [lat, lng, zoom].every(isFinite)
          ? { center: [lat, lng], zoom: zoom } : null;
      },
      apply: function (view) {
        var scene = window[sceneName], lat = Number(view.center[0]), lng = Number(view.center[1]), zoom = Number(view.zoom);
        if (flatApi && typeof window[flatApi + "ApplyView"] === "function") {
          window[flatApi + "ApplyView"](lat, lng, zoom);
          return true;
        }
        if (!scene || typeof scene.setViewLatLng !== "function") return false;
        scene.setViewLatLng(lat, lng, zoom, false);
        if (typeof scene._syncUrl === "function") scene._syncUrl(true);
        return true;
      },
      home: function () {
        var scene = window[sceneName];
        if (!scene || typeof scene.resetHome !== "function") return false;
        scene.resetHome();
        return true;
      }
    };
  }

  /* Flat astronomy layers keep their own popup rendering; the host only owns dispatch/result. */
  function registerSpaceFlat(mapKey, spaceKey, flatLayerName, globeLayerName) {
    var sceneName = "layer_" + flatLayerName + "_2d";
    var flatApi = mapKey === "local-group" ? "rmLocalGroupFlat" : mapKey === "milkyway" ? "rmMilkyWayFlat" : mapKey === "solar" ? "rmSolarFlat" : mapKey === "stars" ? "rmStarsFlat" : mapKey === "moon" ? "rmMoonFlat" : mapKey === "mars" ? "rmMarsFlat" : mapKey === "laniakea" ? "rmLaniakeaFlat" : "rmUniverseFlat";
    host.register({
      mapKey: mapKey,
      projection: "flat",
      variant: null,
      isActive: function () {
        var map = window.map;
        var scene = window[sceneName];
        return !!(map && scene && typeof map.hasLayer === "function" && map.hasLayer(scene) &&
          !(globeLayerName && window[globeLayerName] && map.hasLayer(window[globeLayerName])));
      },
      view: sceneView(sceneName, flatApi),
      details: {
        open: function (featureRef) {
          var scene = window[sceneName];
          var id = String(featureRef && (featureRef.id || featureRef.slug) || "").trim();
          if (!id) return { status: "unsupported" };
          if (!scene || typeof scene._features !== "function") return { status: "inactive" };
          var requested = id;
          if (mapKey === "solar") requested = solarSlug(requested);
          else requested = requested.toLowerCase();
          var features = scene._features() || [], feature = null;
          for (var i = 0; i < features.length; i++) {
            var candidate = features[i], properties = candidate && candidate.properties || {};
            var candidateId = String(properties.id || properties.seq || "");
            var candidateName = String(properties.name || "");
            var candidateRouteSlug = typeof window.rmSlugForFeature === "function"
              ? String(window.rmSlugForFeature(mapKey, properties) || "").toLowerCase()
              : "";
            if ((mapKey === "solar" && (solarSlug(candidateId) === requested || solarSlug(candidateName) === requested)) ||
                (mapKey !== "solar" && (candidateId.toLowerCase() === requested || candidateName.toLowerCase() === requested || candidateRouteSlug === requested))) {
              feature = candidate;
              break;
            }
          }
          if (!feature) return { status: "not-found", featureRef: { id: id } };
          if (mapKey === "solar" && typeof scene.focusFeature === "function") scene.focusFeature(feature);
          else if (typeof scene._showFeaturePopup === "function") scene._showFeaturePopup(feature, 0, 0);
          else return { status: "unsupported", featureRef: { id: id } };
          if (!scene._popup || scene._activeFeature !== feature) return { status: "error", featureRef: { id: id } };
          return { status: "opened", featureRef: { id: String(feature.properties && (feature.properties.id || feature.properties.seq) || id) } };
        }
      }
    });
  }

  registerSpaceFlat("solar", "solar", "solar", "layer_solar_3d");
  registerSpaceFlat("moon", "moon", "moon", "layer_moon_globe");
  registerSpaceFlat("mars", "mars", "mars", "layer_mars_globe");
  registerSpaceFlat("stars", "stars", "stars", "layer_stars_3d");
  registerSpaceFlat("milkyway", "milkyway", "milkyway", "layer_milkyway_3d");
  registerSpaceFlat("local-group", "localgroup", "localgroup", "layer_localgroup_3d");
  registerSpaceFlat("laniakea", "laniakea", "laniakea", "layer_laniakea_3d");
  registerSpaceFlat("universe", "universe", "universe", "layer_universe_3d");

  /* Earth has independent native flat/globe scene families and shares one route key. */
  ["flat", "3d"].forEach(function (projection) {
    var globeName = projection === "3d" ? "layer_earth_globe" : null;
    var flatName = projection === "flat" ? "layer_earth_2d" : null;
    var earthView = projection === "flat" ? sceneView(flatName, "rmEarthFlat") : sceneView(globeName, null);
    if (projection === "3d") earthView.apply = function (view) {
      var map = window.map, layers = [window.layer_eez_globe, window.layer_countries_globe, window.layer_earth_globe], active = [];
      if (!map || typeof map.hasLayer !== "function") return false;
      for (var i = 0; i < layers.length; i++) {
        var layer = layers[i];
        if (layer && map.hasLayer(layer) && typeof layer.setViewLatLng === "function") active.push(layer);
      }
      if (!active.length) return false;
      for (var j = 0; j < active.length; j++) active[j].setViewLatLng(Number(view.center[0]), Number(view.center[1]), Number(view.zoom), false);
      if (typeof active[active.length - 1]._syncUrl === "function") active[active.length - 1]._syncUrl(true);
      return true;
    };
    host.register({
      mapKey: "earth", projection: projection, variant: null,
      isActive: function () {
        var map = window.map;
        if (!map || typeof map.hasLayer !== "function") return false;
        if (projection === "flat") return !!(window[flatName] && map.hasLayer(window[flatName]) && !(window.layer_earth_globe && map.hasLayer(window.layer_earth_globe)));
        return !!((window[globeName] && map.hasLayer(window[globeName])) || (window.layer_countries_globe && map.hasLayer(window.layer_countries_globe)) || (window.layer_eez_globe && map.hasLayer(window.layer_eez_globe)));
      },
      view: earthView,
      details: {
        open: function (featureRef) {
          var slug = String(featureRef && (featureRef.slug || featureRef.id) || "").trim();
          if (!slug) return { status: "unsupported" };
          if (projection === "flat") {
            var scene = window.layer_earth_2d;
            if (!scene || typeof scene.openFeature !== "function") return { status: "inactive" };
            var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
            var areaKind = ids.includes("3") ? "eez" : !ids.some(function(id){return /^(4|5|6)$/.test(id);}) ? "countries" : "";
            var kinds = areaKind ? [areaKind] : [String(scene._earthKind || ""), "countries", "eez", "flags", "coats", "capitals"].filter(function (v, i, a) { return v && a.indexOf(v) === i; });
            var feature = null, featureKind = "";
            for (var ki = 0; ki < kinds.length && !feature; ki++) {
              var k = kinds[ki], features = window[k === "eez" ? "json_eez" : k === "capitals" ? "json_cities" : "json_" + k];
              features = features && features.features || [];
              for (var fi = 0; fi < features.length; fi++) {
                var p = features[fi] && features[fi].properties || {};
                var candidateSlug = window.rmSlugForFeature ? window.rmSlugForFeature(k === "capitals" ? "countries" : k, p) : "";
                if (String(candidateSlug) === slug || String(p.id || p.name || "") === slug) { feature = features[fi]; featureKind = k; break; }
              }
            }
            if (!feature) return { status: "not-found", featureRef: { id: slug } };
            scene.openFeature(feature, featureKind, null);
            return scene._popup && scene._activeFeature === feature
              ? { status: "opened", featureRef: { id: String(feature.properties && (feature.properties.id || feature.properties.name) || slug), slug: slug } }
              : { status: "error", featureRef: { id: slug } };
          }
          var map = window.map, q = new URLSearchParams(location.search || ""), v = String(q.get("v") || "").split("-");
          var routeKey = q.get("v") && v.indexOf("6") >= 0 ? "coats" : v.indexOf("5") >= 0 ? "flags" : v.indexOf("4") >= 0 ? "capitals" : v.indexOf("3") >= 0 ? "eez" : "countries";
          if (routeKey === "capitals") {
            var capitalGlobe = window.layer_countries_globe || window.layer_earth_globe;
            var capitalFeature = capitalGlobe && capitalGlobe._findCapitalBySlug
              ? capitalGlobe._findCapitalBySlug(slug)
              : null;
            if (!capitalFeature || !capitalGlobe || !capitalGlobe._capitalsVisible ||
                !capitalGlobe._container || !capitalGlobe._container.isConnected || !capitalGlobe._camera) {
              return { status: "inactive", featureRef: { id: slug } };
            }
            var capitalOpened = capitalGlobe._openCapitalPopupForFeature
              ? capitalGlobe._openCapitalPopupForFeature(capitalFeature, true) === true
              : false;
            return capitalOpened
              ? { status: "opened", featureRef: { id: slug, slug: slug } }
              : { status: "error", featureRef: { id: slug } };
          }
          var preferredGlobe = routeKey === "eez" ? window.layer_eez_globe : window.layer_countries_globe;
          var scenes = routeKey === "eez" || routeKey === "countries" ? [preferredGlobe] : [preferredGlobe, window.layer_earth_globe], openedScene = null;
          for (var si = 0; map && si < scenes.length; si++) {
            var globe = scenes[si];
            if (!globe || !map.hasLayer(globe) || typeof globe.openFeaturePopupBySlug !== "function") continue;
            if ((globe.openFeaturePopupBySlugAtView && globe.openFeaturePopupBySlugAtView(slug, routeKey)) || globe.openFeaturePopupBySlug(slug, routeKey)) { openedScene = globe; break; }
          }
          return openedScene && openedScene._popup
            ? { status: "opened", featureRef: { id: slug, slug: slug } }
            : { status: "not-found", featureRef: { id: slug } };
        }
      }
    });
  });

  var legacyOpenAstroDetail = window.rmOpenAstroDetail;
  if (typeof legacyOpenAstroDetail === "function") {
    window.rmOpenAstroDetail = function (space, id) {
      var detailOwners = {
        solar: { mapKey: "solar", projection: "3d" },
        moon: { mapKey: "moon", projection: "3d" },
        mars: { mapKey: "mars", projection: "3d" },
        stars: { mapKey: "stars", projection: "3d" },
        milkyway: { mapKey: "milkyway", projection: "3d" },
        localgroup: { mapKey: "local-group", projection: "3d" },
        laniakea: { mapKey: "laniakea", projection: "3d" },
        universe: { mapKey: "universe", projection: "3d" }
      };
      var flatOwners = {
        solar: { mapKey: "solar", projection: "flat" },
        moon: { mapKey: "moon", projection: "flat" },
        mars: { mapKey: "mars", projection: "flat" },
        stars: { mapKey: "stars", projection: "flat" },
        milkyway: { mapKey: "milkyway", projection: "flat" },
        localgroup: { mapKey: "local-group", projection: "flat" },
        laniakea: { mapKey: "laniakea", projection: "flat" },
        universe: { mapKey: "universe", projection: "flat" }
      };
      var owners = [detailOwners[space], flatOwners[space]];
      for (var ownerIndex = 0; ownerIndex < owners.length; ownerIndex++) {
        var owner = owners[ownerIndex];
        if (!owner) continue;
        var opened = host.openDetail(owner, { id: id }, { source: "lightbox" });
        if (opened.status === "opened") return true;
        if (opened.status !== "inactive" && opened.status !== "unsupported") return false;
      }
      return legacyOpenAstroDetail.apply(this, arguments);
    };
  }
})(window);
