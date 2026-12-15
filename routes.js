
/* Map menu icon set: monochrome physical schematics, inheriting the row colour. */
function rmMapMenuIcon(name) {
  var shapes = {
  "Earth": "<circle cx=\"16\" cy=\"16\" r=\"12\"/><path d=\"M6.2 9l4-1.7 3 1.6.8 2.8-2.9 2.6-2.9-.3-2.9 2.5M13.3 16.5l4.3.5 2.3 3.2-2.8 6-2-3.2.2-2.3-2.7-1.5zM20 5l-1 3.8 3.2 2.2 4.7.5M26.7 17.9l-4.7-.7-1.4-2.5 2-2\"/>",
  "Moon": "<g transform=\"translate(0.6 0) scale(0.85 1)\"><path d=\"M21.6 4.7a12 12 0 1 0 5.8 17.7A12.3 12.3 0 0 1 21.6 4.7z\"/><circle cx=\"10.1\" cy=\"15.2\" r=\"2.4\"/><circle cx=\"13.1\" cy=\"23.1\" r=\"1.5\"/><path d=\"M10.8 7.9l1.2-.6\"/></g>",
  "Mars": "<circle cx=\"16\" cy=\"16\" r=\"12\"/><path d=\"M10.7 5.3c2 2 7.8 2.2 10.5-.1M6 16c3-3 5.5-3.5 8.5-1.3s4.5 3.5 10.8.8M10.6 20.5c2.6-1.2 5.4-.7 7.8 1M13 27.5l1.6-1.7h3.2l1.5 1.7\"/><circle cx=\"10\" cy=\"10.5\" r=\"1.5\"/>",
  "Solar System": "<circle cx=\"16\" cy=\"16\" r=\"3.7\"/><ellipse cx=\"16\" cy=\"16\" rx=\"8.3\" ry=\"5.8\" transform=\"rotate(-25 16 16)\"/><ellipse cx=\"16\" cy=\"16\" rx=\"14\" ry=\"10\" transform=\"rotate(-25 16 16)\"/><circle cx=\"9.6\" cy=\"21.9\" r=\"1.6\" fill=\"currentColor\"/><circle cx=\"27.3\" cy=\"9\" r=\"2.1\" fill=\"currentColor\"/>",
  "Nearest Stars": "<path d=\"M12.5 4l2.2 6.7 6.8 2.3-6.8 2.2-2.2 6.8-2.3-6.8L3.5 13l6.7-2.3zM25 19l1.1 3.4 3.4 1.1-3.4 1.1L25 28l-1.1-3.4-3.4-1.1 3.4-1.1z\"/><circle cx=\"25\" cy=\"6.5\" r=\"1.3\"/>",
  "Milky Way": "<g transform=\"rotate(-28 16 16)\"><ellipse cx=\"16\" cy=\"16\" rx=\"13.5\" ry=\"6.6\"/><path d=\"M3 16c4.2-1.6 7.8-2.4 10.2-2.6M19 17.5c4.1-.3 7.3-1 10-1.5\"/><ellipse cx=\"16\" cy=\"16\" rx=\"4.3\" ry=\"3.2\"/><ellipse cx=\"16\" cy=\"16\" rx=\"1.3\" ry=\"1.8\" fill=\"currentColor\"/></g>",
  "Local Galaxies": "<g transform=\"rotate(-30 10 11)\"><ellipse cx=\"10\" cy=\"11\" rx=\"8\" ry=\"3.5\"/><ellipse cx=\"10\" cy=\"11\" rx=\"2.4\" ry=\"1.3\" fill=\"currentColor\"/></g><g transform=\"rotate(30 23 22)\"><ellipse cx=\"23\" cy=\"22\" rx=\"6.8\" ry=\"3.1\"/><ellipse cx=\"23\" cy=\"22\" rx=\"1.7\" ry=\"1.2\" fill=\"currentColor\"/></g><ellipse cx=\"6.5\" cy=\"25\" rx=\"2.2\" ry=\"1.3\" transform=\"rotate(-25 6.5 25)\"/>",
  "Laniakea Supercluster": "<path d=\"M4 25C9 23 8 18 15 16s9-5 13-11M6 9c3 1 5 3 9 7M12 5c-1 4 0 7 3 11M26 18c-4-2-7-3-11-2M17 27c-2-4-3-7-2-11M4 18c3 1 4 1 7 0\"/><g fill=\"currentColor\"><circle cx=\"4\" cy=\"25\" r=\"1.6\"/><circle cx=\"9\" cy=\"21\" r=\"1.4\"/><circle cx=\"15\" cy=\"16\" r=\"2.3\"/><circle cx=\"22\" cy=\"12\" r=\"1.7\"/><circle cx=\"28\" cy=\"5\" r=\"1.6\"/><circle cx=\"6\" cy=\"9\" r=\"1.3\"/><circle cx=\"12\" cy=\"5\" r=\"1.2\"/><circle cx=\"26\" cy=\"18\" r=\"1.3\"/><circle cx=\"17\" cy=\"27\" r=\"1.2\"/></g>",
  "Universe": "<circle cx=\"16\" cy=\"16\" r=\"13\"/><g transform=\"rotate(-30 11 11)\"><ellipse cx=\"11\" cy=\"11\" rx=\"4.4\" ry=\"2\"/><path d=\"M9 11h4\"/></g><g transform=\"rotate(30 22 19)\"><ellipse cx=\"22\" cy=\"19\" rx=\"4\" ry=\"1.9\"/><path d=\"M20.5 19h3\"/></g><ellipse cx=\"11\" cy=\"23\" rx=\"2.8\" ry=\"1.4\" transform=\"rotate(-35 11 23)\"/><path d=\"M21 7v4M19 9h4M6 17h2M16 17h1\"/>"
};
  return '<svg class="rm-map-schematic" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' + (shapes[name] || shapes.Earth) + "</svg>";
}
/* Each Earth control updates only the IDs it owns. Other layers survive
   initialization, projection changes and asynchronous control loading. */
function rmPlanetPersistentIds(value) { return String(value || '').split('-').filter(function(id){return id==='53'||id==='56';}); }
function rmPlanetMissionIds(value) { return String(value || '').split('-').filter(function(id){return id&&id!=='53'&&id!=='56';}); }
function rmSetPlanetMissionIds(params, value, explicitEmpty) { var ids=rmPlanetMissionIds(value); if(!ids.length&&explicitEmpty)ids.push('0'); ids=Array.from(new Set(ids.concat(rmPlanetPersistentIds(params.get('v'))))); if(ids.length)params.set('v',ids.join('-'));else params.delete('v'); }
function rmMergeEarthLayerIds(current, owned, selected) {
  var ids = String(current || "").split("-").map(function (id) { return id.trim(); }).filter(Boolean);
  var next = (selected || []).concat(ids.filter(function (id) { return owned.indexOf(id) === -1; }));
  return next.filter(function (id, index) { return id && next.indexOf(id) === index; });
}
!(function () {
  // Moon and Mars expose country/flag filters only. Type IDs have a different
  // meaning, so recover type-mode links with the default country selection.
  if (/^\/(moon|mars)(?:\/|$)/.test(location.pathname)) {
    var typeParams = new URLSearchParams(location.search || '');
    if (typeParams.get('m') === 'missions') {
      rmSetPlanetMissionIds(typeParams, '', false);
    }
    typeParams.set('m', 'flags');
    history.replaceState(history.state, '', location.pathname + '?' + typeParams.toString() + location.hash);
  }
  // Preserve the visitor's Moon selection before other controls initialize.
  var moonEntrySelection = /^\/moon(?:\/|$)/.test(location.pathname)
    ? { ids: (new URLSearchParams(location.search || "").get("v") || "").split("-").filter(function(id){return id !== "53" && id !== "56";}).join("-"), applied: false }
    : null;
  // Recover empty startup links produced by the former Earth -> Moon bug.
  // All can still be switched off during the current visit.
  if (moonEntrySelection && moonEntrySelection.ids === "0") moonEntrySelection.ids = "";
  var moonFilterSelectionByMode = {};
  function e(e) {
    try {
      var t = "";
      try {
        e && e.has && (e.has("lb") ? (t = "lb") : e.has("lbf") ? (t = "lbf") : e.has("lbc") && (t = "lbc"));
      } catch (e) {
        t = "";
      }
      try {
        e && e.delete && (e.delete("lb"), e.delete("lbf"), e.delete("lbc"));
      } catch (e) {}
      var r = e && e.toString ? e.toString() : "";
      return (t && (r = r ? r + "&" + t : t), r);
    } catch (t) {
      try {
        return e && e.toString ? e.toString() : "";
      } catch (e) {
        return "";
      }
    }
  }
  function t(e, t) {
    try {
      window[t] && e.addLayer(window[t]);
    } catch (e) {}
    return e;
  }
  var r = {
    countries: rmLG(),
    eez: rmLG(),
    flags: rmLG(),
    coats: rmLG(),
    moon: rmLG(),
    mars: rmLG(),
    solar: rmLG(),
    stars: rmLG(),
    milkyway: rmLG(),
    localgroup: rmLG(),
    laniakea: rmLG(),
    universe: rmLG(),
    balls: rmLG(),
    earth: rmLG(),
  };
  (t(r.eez, "layer_eez_map"),
    t(r.eez, "layer_staty_10"),
    t(r.eez, "layer_stredy_2_eez"),
    t(r.countries, "layer_staty_1"),
    t(r.countries, "layer_stredy_2_countries"),
    t(r.flags, "layer_staty_2"),
    t(r.flags, "layer_centroids_map"),
    t(r.coats, "layer_staty_2"),
    t(r.coats, "layer_coaty_1"),
    t(r.moon, "layer_moon_map"),
    t(r.mars, "layer_mars_map"),
    t(r.stars, "layer_stars_map"),
    t(r.milkyway, "layer_milkyway_map"),
    t(r.localgroup, "layer_localgroup_map"),
    t(r.laniakea, "layer_laniakea_map"),
    t(r.universe, "layer_universe_map"),
    t(r.balls, "layer_balls_map"),
    void 0);
  try {
    ((window.__rmGroups = window.__rmGroups || {}),
      (window.__rmGroups.eez = r.eez),
      (window.__rmGroups.countries = r.countries),
      (window.__rmGroups.moon = r.moon),
      (window.__rmGroups.mars = r.mars),
      (window.__rmGroups.stars = r.stars),
      (window.__rmGroups.milkyway = r.milkyway),
      (window.__rmGroups.localgroup = r.localgroup),
      (window.__rmGroups.laniakea = r.laniakea),
      (window.__rmGroups.universe = r.universe),
      (window.__rmGroups.balls = r.balls),
      (window.__rmGroups.earth = r.earth));
  } catch (h) {}
  var a = [
      { title: "World", items: [{ name: "Countries", label: "Earth", icon: "Earth", layer: r.countries }] },
      {
        title: "Space",
        items: [
          { name: "Moon", layer: r.moon },
          { name: "Mars", layer: r.mars },
          { name: "Solar System", layer: r.balls },
          { name: "Nearest Stars", layer: r.stars },
          { name: "Milky Way", layer: r.milkyway },
          { name: "Local Galaxies", layer: r.localgroup },
          { name: "Laniakea Supercluster", layer: r.laniakea },
          { name: "Universe", layer: r.universe },
        ],
      },
    ],
    n = (function (e) {
      var t = {};
      try {
        for (var r = 0; r < e.length; r++)
          for (var a = e[r] && e[r].items ? e[r].items : [], n = 0; n < a.length; n++) {
            var o = a[n] || {};
            o.name && o.layer && (t[o.name] = o.layer);
          }
      } catch (e) {}
      return t;
    })(a),
    o = Object.assign({}, n);
  try {
    ((window.baseMaps = o), (window.baseMapSections = a));
  } catch (p) {}
  try {
    var i = map.getZoom();
    (document.body.classList.add("z" + i),
      map.on("zoomend", function () {
        var e = map.getZoom();
        ((document.body.className = document.body.className.replace(/\bz\d+\b/g, "")),
          document.body.classList.add("z" + e));
      }));
  } catch (f) {}
  function c(e) {
    try {
      if (!(e && map && map.getCenter && map.getZoom)) return;
      var t = map.getCenter();
      if (!t) return;
      var savedZoom = map.getZoom();
      if (/:globe$/.test(String(e))) {
        var globeQuery = new URLSearchParams(location.search || "");
        var lat = Number(globeQuery.get("lat")), lng = Number(globeQuery.get("lng")), zoom = Number(globeQuery.get("z"));
        if (globeQuery.has("lat") && globeQuery.has("lng") && globeQuery.has("z") && isFinite(lat) && isFinite(lng) && isFinite(zoom)) {
          t = {lat:lat,lng:lng};savedZoom=zoom;
        }
      }
      ((window.__rmNamedMapViews = window.__rmNamedMapViews || {}),
        (window.__rmNamedMapViews[String(e)] = { lat: t.lat, lng: t.lng, z: savedZoom }));
    } catch (e) {}
  }
  function globeFitZoom() {
    // Match the globes' camera: 38 degrees along the shorter viewport axis.
    var size = map.getSize(), width = Math.max(1, size.x), height = Math.max(1, size.y);
    var verticalTangent = Math.tan(19 * Math.PI / 180) * Math.max(1, height / width);
    var limitingTangent = Math.min(verticalTangent, verticalTangent * width / height);
    var distance = Math.sqrt(1 + 1 / (limitingTangent * limitingTangent));
    // Largest whole URL zoom whose sphere still fits both dimensions.
    return Math.max(0, Math.min(10, Math.floor((5.2 - distance) / 0.35)));
  }
  function l(e) {
    try {
      if (!e || !map || !map.setView) return;
      var t = null;
      try {
        t = "undefined" != typeof window && window.__rmNamedMapViews ? window.__rmNamedMapViews[String(e)] : null;
      } catch (e) {
        t = null;
      }
      var r = String(e || ""),
        a = "countries:globe" === r,
        n = "moon:globe" === r,
        o = t && null != t.lat && null != t.lng ? [t.lat, t.lng] : a ? [26, 11] : n ? [-0.338227543, -0.17578125] : [26, 11],
        i = t && null != t.z ? t.z : "moon:globe" === r || "mars:globe" === r ? 6 : /:globe$/.test(r) ? globeFitZoom() : 3;
      {
        var viewQuery = new URLSearchParams(location.search || "");
        viewQuery.set("z", String(i));
        viewQuery.set("lat", String(o[0]));
        viewQuery.set("lng", String(o[1]));
        history.replaceState(history.state, "", location.pathname + "?" + viewQuery.toString() + (location.hash || ""));
      }
      map.setView(o, i, { animate: !1 });
      if (/:globe$/.test(r)) {
        var viewLayers = a ? [window.layer_countries_globe, window.layer_eez_globe] :
          r === "earth:globe" ? [window.layer_earth_globe] :
          n ? [window.layer_moon_globe] : r === "mars:globe" ? [window.layer_mars_globe] : [];
        viewLayers.forEach(function(layer){
          if(layer && typeof layer.setViewLatLng === "function")layer.setViewLatLng(o[0],o[1],i,!0);
        });
      }
      try {
        a &&
          window.layer_countries_globe &&
          "function" == typeof window.layer_countries_globe.setViewLatLng &&
          window.layer_countries_globe.setViewLatLng(o[0], o[1], i, !0);
      } catch (e) {}
      try {
        n &&
          window.layer_moon_globe &&
          "function" == typeof window.layer_moon_globe.setViewLatLng &&
          window.layer_moon_globe.setViewLatLng(o[0], o[1], i, !0);
      } catch (e) {}
    } catch (e) {}
  }
  try {
    window.rmDefaultViewForBasemap = function (e, mode) {
      var t = String(e || "");
      var globe = mode === "globe" || (!mode && (
        t === "Moon" && window.layer_moon_globe && map.hasLayer(window.layer_moon_globe) ||
        t === "Mars" && window.layer_mars_globe && map.hasLayer(window.layer_mars_globe) ||
        (t === "Earth" || t === "Countries") && (
          window.layer_earth_globe && map.hasLayer(window.layer_earth_globe) ||
          window.layer_countries_globe && map.hasLayer(window.layer_countries_globe) ||
          window.layer_eez_globe && map.hasLayer(window.layer_eez_globe)
        )
      ));
      var space3d = mode === "globe";
      var moonHomeCenter = [-0.338227543, -0.17578125];
      if (!mode) {
        try {
          var routeIdentity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
          space3d = !!(routeIdentity && routeIdentity.projection === "3d");
        } catch (_eSpace3dMode) {}
      }
      if (globe && /^(Earth|Countries|Moon|Mars)$/.test(t))
        return { center: t === "Moon" ? moonHomeCenter.slice() : [26, 11], zoom: t === "Moon" || t === "Mars" ? 6 : globeFitZoom() };
      if (t === "Moon" && (mode === "globe" || (!mode && window.layer_moon_globe && map.hasLayer(window.layer_moon_globe))))
        return { center: moonHomeCenter.slice(), zoom: 3 };
      var size=map.getSize();
      var narrowFlatViews={
        Earth:{center:[0,0],zoom:1},Countries:{center:[0,0],zoom:1},Territories:{center:[0,0],zoom:1},
        "Countries & Sea Zones":{center:[0,0],zoom:1},"Countries and Seas":{center:[0,0],zoom:1},
        "National Flags":{center:[0,0],zoom:1},"Coats of Arms":{center:[0,0],zoom:1},
        Moon:{center:moonHomeCenter,zoom:1},Mars:{center:[0,0],zoom:1},
        "Solar System":{center:[39.859155,1.450195],zoom:3},
        "Nearest Stars":{center:[1.6448,7.7822],zoom:1},
        "Milky Way":{center:[23.606768,2.738281],zoom:2},"Local Galaxies":{center:[26,11],zoom:2},
        "Laniakea Supercluster":{center:[-10.268999,-10.445313],zoom:3},"Universe":{center:[26,11],zoom:2}
      };
      if(!space3d&&!globe&&size.x<=1000&&narrowFlatViews[t]){
        return{center:narrowFlatViews[t].center.slice(),zoom:narrowFlatViews[t].zoom};
      }
      /* Moon and Mars use their own wide-screen flat home, like the narrow view. */
      if(!space3d&&!globe&&(t==="Moon"||t==="Mars"))return{center:t==="Moon"?moonHomeCenter.slice():[0,0],zoom:3};
      var scene=window.__rmFlatHomeScenes&&window.__rmFlatHomeScenes[t];
      if(!globe&&scene&&scene._container){var fitted=scene._responsiveHomeView();if(fitted)return fitted;}
      return "Solar System" === t
        ? { center: [39.859155, 1.450195], zoom: 5 }
        : "Nearest Stars" === t
          ? { center: [1.6448, 7.7822], zoom: 3 }
          : "Laniakea Supercluster" === t
            ? { center: [-10.268999, -10.445313], zoom: 3 }
            : t === "Local Galaxies" && space3d
              ? { center: [26, 11], zoom: 4 }
              : { center: [26, 11], zoom: 3 };
    };
  } catch (h) {}
  map.on("baselayerchange", function (e) {
    var t = e && e.name ? String(e.name) : "";
    rmEnsureBasemapData(t);
    if (typeof window.rmEnsureBasemapCode === "function") window.rmEnsureBasemapCode(t);
    try {
      map &&
        "function" == typeof map.setMinZoom &&
        ("Nearest Stars" === t
          ? map.setMinZoom(-10)
          : "Local Galaxies" === t || "Laniakea Supercluster" === t || "Universe" === t
            ? map.setMinZoom(-5)
            : "Solar System" === t
              ? map.setMinZoom(-8)
              : map.setMinZoom(0));
    } catch (e) {}
    var r = "";
    try {
      r =
        e && e.previousName
          ? String(e.previousName)
          : ("undefined" != typeof window && window.__rmLastBasemapName) || "";
    } catch (e) {}
    r &&
      r !== t &&
      ((function (e) {
        try {
          if (!e || !map || !map.setView) return;
          var t = null;
          try {
            t = "undefined" != typeof window && window.__rmBasemapViews ? window.__rmBasemapViews[String(e)] : null;
          } catch (e) {
            t = null;
          }
          if (/^(Moon|Mars)$/.test(String(e)) && map.getSize && map.getSize().x > 1000) {
            var hasPlanetView = t && [t.lat, t.lng, t.z].every(function (value) { return value != null && isFinite(Number(value)); });
            var oldPlanetHome = hasPlanetView && Number(t.lat) === 0 && Number(t.lng) === 0 && Number(t.z) === 1;
            if (!hasPlanetView || oldPlanetHome) t = null;
          }
          var r =
              "function" == typeof window.rmDefaultViewForBasemap
                ? window.rmDefaultViewForBasemap(e)
                : { center: [26, 11], zoom: 3 },
            a = t && null != t.lat && null != t.lng ? [t.lat, t.lng] : r.center,
            n = t && null != t.z ? t.z : r.zoom;
          try { window.__rmDefaultFlatTitle = t ? null : e; } catch (_eDefaultFlatTitle) {}
          map.setView(a, n, { animate: !1 });
        } catch (e) {}
      })(t),
      "Solar System" !== t ||
        setTimeout(function () {
          try {
            map && map.invalidateSize && map.invalidateSize({ pan: !1 });
          } catch (e) {}

        }, 60));
    try {
      window && window.rmSetTitleLayer ? window.rmSetTitleLayer(t) : t && (document.title = t + " - More Maps");
    } catch (e) {}
    try {
      ((window.__rmPrevBasemapName = r), (window.__rmLastBasemapName = t));
    } catch (e) {}
  });
  try {
    function s(e) {
      try {
        if (!e) return;
        try {
          window.rmSubcontrolResponsive = s;
        } catch (c) {}
        var t = window.matchMedia ? window.matchMedia("(max-width: 700px)") : null,
          compactHeight = window.matchMedia ? window.matchMedia("(max-height: 480px)") : null,
          r = e.querySelector(".mm-control-layers-list"),
          responsiveInitialized = !1;
        if (!r) return;
        var a = e.querySelector(".mm-control-layers-toggle");
        a ||
          (((a = RMCore.DomUtil.create("a", "mm-control-layers-toggle", e)).href = "#"),
          a.setAttribute("role", "button"),
          a.setAttribute("aria-label", "Toggle"));
        if (e.classList.contains("rm-maps-control")) {
          a.textContent = "More Maps";
          a.setAttribute("aria-label", "More Maps");
          a.setAttribute("aria-controls", "rm-maps-list");
          r.id = "rm-maps-list";
        }
        try {
          if (!e.querySelector(".rm-ctl-close,.rm-menu-minimize")) {
            e.style.position || (e.style.position = "relative");
            var n = RMCore.DomUtil.create("button", "rm-ctl-close", e);
            if (e.classList.contains("rm-maps-control") || e.classList.contains("rm-countries-overlay-control") || r.querySelector(".rm-moon-types,.rm-mars-types")) {
              n.className = "rm-menu-minimize";
              n.setAttribute("title", e.classList.contains("rm-maps-control") ? "Minimize More Maps" : r.querySelector(".rm-moon-types") ? "Minimize Moon Layers" : r.querySelector(".rm-mars-types") ? "Minimize Mars Layers" : "Minimize Earth Layers");
              r.insertBefore(n, r.firstChild);
            }
            ((n.type = "button"),
              n.setAttribute("aria-label", n.className === "rm-menu-minimize" ? n.title : "Close"),
              (n.textContent = n.className === "rm-menu-minimize" ? "\u2212" : "Ă—"),
              RMCore.DomEvent.disableClickPropagation(n),
              RMCore.DomEvent.on(n, "pointerdown", function (e) {
                try {
                  RMCore.DomEvent.stop(e);
                } catch (e) {}
              }),
              RMCore.DomEvent.on(n, "click", function (e) {
                try {
                  RMCore.DomEvent.stop(e);
                } catch (e) {}
                try {
                  o(!0);
                } catch (e) {}
              }));
          }
        } catch (l) {}
        function o(t) {
          a.setAttribute("aria-expanded", String(!t));
          t
            ? (e.classList.add("mm-control-layers-collapsed"),
              e.classList.remove("mm-control-layers-expanded"),
              (r.style.display = "none"))
            : (e.classList.remove("mm-control-layers-collapsed"),
              e.classList.add("mm-control-layers-expanded"),
              (r.style.display = ""));
        }
        try {
          ((e.__rmSetCollapsed = function (e) {
            try {
              o(!!e);
            } catch (e) {}
          }),
            (e.__rmIsCollapsed = function () {
              try {
                return e.classList.contains("mm-control-layers-collapsed");
              } catch (e) {
                return !0;
              }
            }),
            window.__rmSubcontrols || (window.__rmSubcontrols = []),
            -1 === window.__rmSubcontrols.indexOf(e) && window.__rmSubcontrols.push(e));
        } catch (y) {}
        function i() {
          try {
            var shouldCollapse =
              (t ? t.matches : window.innerWidth <= 700) ||
              (compactHeight ? compactHeight.matches : window.innerHeight <= 480);
            if (!responsiveInitialized) {
              var restoreExpanded = (e.classList.contains("rm-countries-overlay-control") && !(t ? t.matches : window.innerWidth <= 700)) || !!r.querySelector(".rm-moon-types,.rm-mars-types");
              if (e.classList.contains("rm-maps-control")) {
                try {
                  sessionStorage.removeItem("rmMapsMenuNavigation");
                } catch (savedMenuError) {}
              }
              o(!restoreExpanded);
            }
            else if (shouldCollapse && !e.querySelector(".rm-menu-minimize")) o(!0);
            responsiveInitialized = !0;
          } catch (e) {}
        }
        RMCore.DomEvent.on(a, "click", function (t) {
          try {
            RMCore.DomEvent.stop(t);
          } catch (e) {}
          try {
            o(!e.classList.contains("mm-control-layers-collapsed"));
          } catch (e) {}
        });
        try {
          if (!e.__rmHoverExpandBound) {
            e.__rmHoverExpandBound = !0;
            RMCore.DomEvent.on(e, "pointerenter", function (t) {
              try {
                if ("mouse" !== t.pointerType || !e.classList.contains("rm-maps-control")) return;
                if (e.classList.contains("mm-control-layers-collapsed")) {
                  o(!1);
                  /* Opening a control must not simulate a viewport resize. */
                }
              } catch (e) {}
            });
          }
        } catch (h) {}
        try {
          t && t.addEventListener ? t.addEventListener("change", i) : t && t.addListener && t.addListener(i);
          compactHeight && compactHeight.addEventListener
            ? compactHeight.addEventListener("change", i)
            : compactHeight && compactHeight.addListener && compactHeight.addListener(i);
          window.addEventListener("resize", i);
        } catch (d) {}
        i();
      } catch (u) {}
    }
    window.matchMedia("(max-width: 700px)").matches;
    try {
      window.__rmSubcontrolsAutoClose ||
        ((window.__rmSubcontrolsAutoClose = !0),
        document.addEventListener(
          "click",
          function (e) {
            try {
              var t = window.matchMedia ? window.matchMedia("(max-width: 700px)") : null;
              var r = e && e.target ? e.target : null;
              if (!r || !r.closest) return;
              // Switching projections should not implicitly dismiss More Maps.
              if (r.closest(".rm-projection-docked")) return;
              // Menu controls must never trigger another menu's outside-click handler.
              if (r.closest(".rm-subcontrol")) return;
              if (r.closest(".rm-menu-minimize")) return;
              if (!r.closest(".rm-maps-control")) {
                var mapsMenu = document.querySelector(".rm-maps-control");
                if (mapsMenu && mapsMenu.__rmSetCollapsed) mapsMenu.__rmSetCollapsed(!0);
              }
              if (t && !t.matches) return;
              if (r.closest(".rm-subcontrol")) return;
              if (r.closest(".mm-control-layers")) return;
              for (var a = window.__rmSubcontrols || [], n = 0; n < a.length; n++) {
                var o = a[n];
                o && o.__rmSetCollapsed && o.__rmSetCollapsed(!0);
              }
            } catch (e) {}
          },
          !0,
        ));
    } catch (_) {}
    try {
      if (!window.__rmPopupAutoCloseSubcontrols && window.map && map.on) {
        window.__rmPopupAutoCloseSubcontrols = !0;
        map.on("popupopen", function () {
          try {
            var compact = window.matchMedia ? window.matchMedia("(max-width: 700px)").matches : window.innerWidth <= 700;
            if (!compact) return;
            for (var controls = window.__rmSubcontrols || [], i = 0; i < controls.length; i++) {
              var control = controls[i];
              if (control && control.__rmSetCollapsed) control.__rmSetCollapsed(!0);
            }
          } catch (_) {}
        });
      }
    } catch (_) {}
    var y = new (RMCore.Control.extend({
      options: { position: "topleft" },
      onAdd: function (e) {
        var t = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-maps-control"),
          r = RMCore.DomUtil.create("div", "mm-control-layers-list", t),
          n = RMCore.DomUtil.create("div", "mm-control-layers-base", r);
        function i() {
          try {
            var t = window && window.baseMaps ? window.baseMaps : o;
            if (t && e && e.hasLayer)
              for (var r in t)
                if (Object.prototype.hasOwnProperty.call(t, r) && t[r] && e.hasLayer(t[r])) return String(r);
          } catch (e) {}
          try {
            if (window && "function" == typeof window.rmCurrentBasemapName)
              return String(window.rmCurrentBasemapName() || "");
          } catch (e) {}
          try {
            return String(window.__rmLastBasemapName || "");
          } catch (e) {}
          return "Countries";
        }
        function c(e) {
          try {
            for (var r = String(e || i() || "Countries"), a = t.querySelectorAll(".rm-map-row[data-map-name]"), n = 0; n < a.length; n++) {
              var o = a[n], c = String(o.dataset.mapName || "") === String(r);
              o.classList.toggle("is-active", c);
              if (c) o.setAttribute("aria-current", "page");
              else o.removeAttribute("aria-current");
            }
          } catch (e) {}
        }
        function l(e) {
          try {
            c(e || "");
          } catch (e) {}
          try {
            setTimeout(function () {
              c();
            }, 0);
          } catch (e) {}
          try {
            requestAnimationFrame(function () {
              c();
            });
          } catch (e) {}
          try {
            setTimeout(function () {
              c();
            }, 80);
          } catch (e) {}
          try {
            setTimeout(function () {
              c();
            }, 250);
          } catch (e) {}
        }
        (RMCore.DomEvent.disableClickPropagation(t),
          RMCore.DomEvent.disableScrollPropagation(t),
          (function () {
            try {
              n.innerHTML = "";
              for (
                var e = window && window.baseMapSections ? window.baseMapSections : a, t = i() || "Countries", r = 0;
                r < e.length;
                r++
              )
                for (var o = (e[r] || {}).items || [], s = 0; s < o.length; s++)
                  (function (e) {
                    if (e && e.name) {
                      var r = document.createElement("a"),
                        mapPaths = { Countries: "/earth", Moon: "/moon", Mars: "/mars", "Solar System": "/solar", "Nearest Stars": "/stars", "Milky Way": "/milkyway", "Local Galaxies": "/local-group", "Laniakea Supercluster": "/laniakea", "Universe": "/universe" };
                      r.href = mapPaths[String(e.name)] || "/earth";
                      r.className = "rm-map-row" + (String(t) === String(e.name) ? " is-active" : "");
                      r.style.textDecoration = "none";
                      r.dataset.mapName = String(e.name);
                      if (String(t) === String(e.name)) r.setAttribute("aria-current", "page");
                      var y = document.createElement("span");
                      y.className = "rm-map-icon";
                      y.innerHTML = rmMapMenuIcon(String(e.icon || e.name));
                      var d = document.createElement("span");
                      ((d.className = "rm-map-name"),
                        (d.textContent = String(e.label || e.name)),
                        r.appendChild(y),
                        r.appendChild(d),
                        n.appendChild(r),
                        RMCore.DomEvent.on(r, "click", function (t) {
                          try {
                            if (t.defaultPrevented || (t.button != null && t.button !== 0) || t.metaKey || t.ctrlKey || t.shiftKey || t.altKey) return;
                            if (typeof window.setBasemapByName === "function") {
                              RMCore.DomEvent.stop(t);
                              window.setBasemapByName(String(e.name));
                              c(String(e.name));
                              l();
                            }
                          } catch (e) {}
                        }));
                    }
                  })(o[s]);
            } catch (e) {}
          })());
        try {
          s(t);
        } catch (e) {}
        try {
          l();
        } catch (e) {}
        try {
          e.on("baselayerchange", function (e) {
            l(e && e.name ? String(e.name) : "");
          });
        } catch (e) {}
        try {
          e.on("rmroute", function () {
            l();
          });
        } catch (e) {}
        try {
          window.addEventListener("popstate", function () {
            l();
          });
        } catch (e) {}
        try {
          window.__rmCustomMapsControlSync = function (e) {
            l(e || "");
          };
        } catch (e) {}
        return t;
      },
    }))().addTo(map);
    try {
      window && (window.rmLayersControl = y);
    } catch (v) {}
    try {
      window && (window.__rmCustomMapsControl = y);
    } catch (g) {}
  } catch (b) {}
  try {
    if (!document.__rmMapsHoverDelegation) {
      document.__rmMapsHoverDelegation = !0;
      document.addEventListener("pointerover", function (event) {
        try {
          var panel = event.target && event.target.closest ? event.target.closest(".rm-maps-control") : null;
          var target = panel && event.target.closest("a.mm-control-layers-toggle") ? event.target.closest("a.mm-control-layers-toggle") : null;
          var desktopHover = window.matchMedia && window.matchMedia("(min-width: 701px) and (min-height: 481px)").matches;
          if (!panel || event.pointerType !== "mouse" || !desktopHover) return;
          if (panel.__rmHoverTimer) {
            clearTimeout(panel.__rmHoverTimer);
            panel.__rmHoverTimer = null;
          }
          if (!target || !panel.classList.contains("mm-control-layers-collapsed")) return;
          panel.__rmHoverOpened = !0;
          target.click();
        } catch (e) {}
      }, !0);
      /* Hover opens More Maps; pointer movement alone does not dismiss it. */
    }
  } catch (e) {}
  try {
    function d() {
      try {
        if (window && "function" == typeof window.rmCurrentBasemapName)
          return String(window.rmCurrentBasemapName() || "");
      } catch (e) {}
      try {
        return String(window.__rmLastBasemapName || "");
      } catch (e) {}
      return "";
    }
    function u(e) {
      try {
        var t = (function () {
          try {
            var e =
              String(location && location.pathname ? location.pathname : "/")
                .replace(/\/+$/, "")
                .split("/")
                .filter(Boolean)[0] || "countries";
            return {
              earth: 1,
              countries: 1,
              eez: 1,
              moon: 1,
              mars: 1,
              solar: 1,
              stars: 1,
              milkyway: 1,
              "local-group": 1,
              laniakea: 1,
              universe: 1,
            }[e]
              ? e
              : "countries";
          } catch (e) {}
          return "countries";
        })();
        return ("earth" === t ? "countries" : t) === String(e || "");
      } catch (e) {}
      return !1;
    }
    (!(function () {
      var e = RMCore.Control.extend({
        options: { position: "topleft" },
        onAdd: function (e) {
          var t = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-night-borders-control");
          ((t.innerHTML =
            '<div class="mm-control-layers-list"><div class="mm-control-layers-overlays"><label><input type="checkbox" class="mm-control-layers-selector rm-night-borders-cb" checked><span class="rm-lbl">State Borders</span></label><label><input type="checkbox" class="mm-control-layers-selector rm-night-labels-cb" data-t="labels"><span class="rm-lbl">Labels</span></label><label><input type="checkbox" class="mm-control-layers-selector rm-night-capitals-cb" data-t="capitals"><span class="rm-lbl">Capitals</span></label><label><input type="checkbox" class="mm-control-layers-selector rm-night-bm-cb" data-t="bm"><span class="rm-lbl">Black Marble</span></label></div></div>'),
            RMCore.DomEvent.disableClickPropagation(t),
            RMCore.DomEvent.disableScrollPropagation(t));
          try {
            s(t);
          } catch (e) {}
          function r() {
            t.style.display = "none";
          }
          function a(t, a) {
            try {
              r();
              try {
                e.removeLayer(window.CartoDB_PositronOnlyLabels);
              } catch (e) {}
              try {
                e.removeLayer(window.layer_capitals);
              } catch (e) {}
              return;
            } catch (e) {}
          }
          try {
            var n = t.querySelector(".rm-night-borders-cb"),
              o = t.querySelector(".rm-night-labels-cb"),
              i = t.querySelector(".rm-night-capitals-cb"),
              c = t.querySelector(".rm-night-bm-cb");
            (n &&
              n.addEventListener("change", function () {
                a();
              }),
              o &&
                o.addEventListener("change", function () {
                  a();
                }),
              i &&
                i.addEventListener("change", function () {
                  a();
                }),
              c &&
                c.addEventListener("change", function () {
                  a();
                }));
          } catch (e) {}
          try {
            e.on("baselayerchange", function () {
              try {
                animRunning && restoreAll();
              } catch (e) {}
              try {
                e.removeLayer(window.CartoDB_PositronOnlyLabels);
              } catch (e) {}
              r();
            });
          } catch (e) {}
          try {
            a();
          } catch (e) {}
          return t;
        },
      });
      try {
        new e().addTo(map);
      } catch (e) {}
    })(),
      (function () {
        var t = RMCore.Control.extend({
          options: { position: "topleft" },
          onAdd: function (t) {
            var r = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-eez-borders-control");
            ((r.innerHTML =
              '<div class="mm-control-layers-list"><div class="rm-moon-toprow"><div class="rm-moon-mode rm-countries-spheres-mode" role="tablist" aria-label="Sea zones spheres mode"><button type="button" class="rm-moon-mode-btn is-active rm-eez-mode-btn" data-mode="classic" title="Classic map" aria-label="Classic map"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button><button type="button" class="rm-moon-mode-btn rm-eez-mode-btn" data-mode="spheres" title="Spheres view" aria-label="Spheres view"><span class="rm-countries-mode-icon rm-countries-mode-icon-spheres" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="8" cy="12" r="5"></circle><circle cx="16" cy="12" r="5"></circle><path d="M8 7c1.7 1.2 2.6 3 2.6 5S9.7 15.8 8 17M16 7c-1.7 1.2-2.6 3-2.6 5s.9 3.8 2.6 5"></path><path d="M3 12h10M11 12h10"></path></svg></span></button></div></div></div>'),
              RMCore.DomEvent.disableClickPropagation(r),
              RMCore.DomEvent.disableScrollPropagation(r));
            try {
              s(r);
            } catch (e) {}
            var a = "rm_eez_v",
              n = null,
              o = null,
              i = "classic";
            function c() {
              return "Territories" === d() || "Territories" === d();
            }
            function l() {
              r.style.display = c() ? "" : "none";
            }
            function y() {
              try {
                var e = localStorage.getItem(a);
                if (!e) return null;
                var t = JSON.parse(e);
                if (Array.isArray(t)) return t.map(String);
              } catch (e) {}
              return null;
            }
            function h(e) {
              try {
                localStorage.setItem(a, JSON.stringify(e || []));
              } catch (e) {}
            }
            function m() {
              try {
                if (!u("eez")) return y() || [];
                var e = new URLSearchParams(location.search || "").get("v") || "";
                if (!e) return y() || [];
                for (
                  var t = e
                      .split("-")
                      .map(function (e) {
                        return String(e).trim();
                      })
                      .filter(Boolean),
                    r = {},
                    a = 0;
                  a < t.length;
                  a++
                )
                  "2" === t[a] && (r[t[a]] = 1);
                var n = [];
                return (
                  ["2"].forEach(function (e) {
                    r[e] && n.push(e);
                  }),
                  n
                );
              } catch (e) {}
              return [];
            }
            function w(t) {
              try {
                var r = new URLSearchParams(location.search || ""),
                  a = t && -1 !== t.indexOf("2") ? "2" : "";
                var keep=rmMergeEarthLayerIds(r.get("v"),["2"],a?[a]:[]); if(keep.length)r.set("v",keep.join("-"));else r.delete("v");
                var n = e(r);
                history.replaceState(null, "", location.pathname + (n ? "?" + n : "") + (location.hash || ""));
              } catch (e) {}
            }
            function p() {
              try {
                if(!/^\/(earth|eez)(\/|$)/.test(location.pathname))return;
                var t = new URLSearchParams(location.search || "");
                if (!t.has("v")) return;
                var keep=rmMergeEarthLayerIds(t.get("v"),["2"],[]);if(keep.length)t.set("v",keep.join("-"));else t.delete("v");
                var r = e(t);
                history.replaceState(null, "", location.pathname + (r ? "?" + r : "") + (location.hash || ""));
              } catch (e) {}
            }
            function f() {
              try {
                return (window.__rmGroups || {}).eez || null;
              } catch (e) {}
              return null;
            }
            function _(e) {
              try {
                var t = f();
                if (!t) return;
                if (e) {
                  try {
                    !window.layer_eez_map ||
                      (t.hasLayer && t.hasLayer(window.layer_eez_map)) ||
                      t.addLayer(window.layer_eez_map);
                  } catch (e) {}
                  try {
                    !window.layer_staty_10 ||
                      (t.hasLayer && t.hasLayer(window.layer_staty_10)) ||
                      t.addLayer(window.layer_staty_10);
                  } catch (e) {}
                  try {
                    !window.layer_stredy_2_eez ||
                      (t.hasLayer && t.hasLayer(window.layer_stredy_2_eez)) ||
                      t.addLayer(window.layer_stredy_2_eez);
                  } catch (e) {}
                  return;
                }
                try {
                  window.layer_eez_map &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_eez_map) &&
                    t.removeLayer(window.layer_eez_map);
                } catch (e) {}
                try {
                  window.layer_staty_10 &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_staty_10) &&
                    t.removeLayer(window.layer_staty_10);
                } catch (e) {}
                try {
                  window.layer_stredy_2_eez &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_stredy_2_eez) &&
                    t.removeLayer(window.layer_stredy_2_eez);
                } catch (e) {}
              } catch (e) {}
            }
            function v(e) {
              try {
                var t = f();
                if (!t) return;
                if (!e) {
                  try {
                    window.layer_countries_spheres_lines &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres_lines) &&
                      t.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  try {
                    window.layer_zones_spheres &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_zones_spheres) &&
                      t.removeLayer(window.layer_zones_spheres);
                  } catch (e) {}
                  try {
                    window.layer_centroids_spheres &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_centroids_spheres) &&
                      t.removeLayer(window.layer_centroids_spheres);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_svg &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres_svg) &&
                      t.removeLayer(window.layer_countries_spheres_svg);
                  } catch (e) {}
                  return;
                }
                (!(function (e) {
                  try {
                    if (window.layer_countries_spheres_svg) return void (e && e(window.layer_countries_spheres_svg));
                  } catch (e) {}
                  e && e(null);
                })(function (e) {
                  try {
                    !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                  } catch (e) {}
                }),
                  (function (e) {
                    try {
                      if (window.layer_zones_spheres) return void (e && e(window.layer_zones_spheres));
                    } catch (e) {}
                    try {
                      if ("function" == typeof window.rmLoadScriptOnce)
                        return void window.rmLoadScriptOnce("data/zones_spheres.js", function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_zones_spheres
                                ? window.rmInit_zones_spheres()
                                : window.layer_zones_spheres || null;
                          } catch (e) {}
                          e && e(t || null);
                        });
                    } catch (e) {}
                    e && e(null);
                  })(function (e) {
                    try {
                      !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                    } catch (e) {}
                    try {
                      !(window.layer_countries_spheres_lines && t && t.addLayer) ||
                        (t.hasLayer && t.hasLayer(window.layer_countries_spheres_lines)) ||
                        t.addLayer(window.layer_countries_spheres_lines);
                    } catch (e) {}
                  }),
                  (function (e) {
                    try {
                      if (window.layer_centroids_spheres) return void (e && e(window.layer_centroids_spheres));
                    } catch (e) {}
                    try {
                      if ("function" == typeof window.rmLoadScriptOnce)
                        return void window.rmLoadScriptOnce("data/centroids_spheres.js", function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_centroids_spheres
                                ? window.rmInit_centroids_spheres()
                                : window.layer_centroids_spheres || null;
                          } catch (e) {}
                          e && e(t || null);
                        });
                    } catch (e) {}
                    e && e(null);
                  })(function (e) {
                    try {
                      !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                    } catch (e) {}
                  }));
              } catch (e) {}
            }
            function g(e) {
              try {
                e = e || {};
              } catch (t) {
                e = {};
              }
              l();
              var t = m(),
                r = -1 !== t.indexOf("2");
              if (
                ((i = r ? "spheres" : "classic"),
                (function () {
                  try {
                    (n && n.classList.toggle("is-active", "classic" === i),
                      o && o.classList.toggle("is-active", "spheres" === i));
                  } catch (e) {}
                })(),
                !c())
              )
                return (_(!1), v(!1), void (e.skipUrl || p()));
              (r ? (_(!1), v(!0)) : (v(!1), _(!0)), h(t), e.skipUrl || w(t));
            }
            function b(e) {
              for (var t = m(), r = {}, a = 0; a < t.length; a++) r[t[a]] = 1;
              try {
                e(r);
              } catch (e) {}
              var n = [];
              (["2"].forEach(function (e) {
                r[e] && n.push(e);
              }),
                h(n),
                w(n),
                g({ skipUrl: !0 }));
            }
            try {
              ((n = r.querySelector('[data-mode="classic"]')),
                (o = r.querySelector('[data-mode="spheres"]')),
                n &&
                  n.addEventListener("click", function (e) {
                    (e.preventDefault(),
                      e.stopPropagation(),
                      c() &&
                        b(function (e) {
                          delete e[2];
                        }));
                  }),
                o &&
                  o.addEventListener("click", function (e) {
                    (e.preventDefault(),
                      e.stopPropagation(),
                      c() &&
                        b(function (e) {
                          e[2] = 1;
                        }));
                  }));
            } catch (e) {}
            function S() {
              try {
                g({ skipUrl: !0 });
              } catch (e) {}
            }
            try {
              t.on("baselayerchange", function () {
                if (c()) setTimeout(S, 0);
                else {
                  try {
                    "Territories" === String((window && window.__rmPrevBasemapName) || "") && p();
                  } catch (e) {}
                  l();
                }
              });
            } catch (e) {}
            try {
              t.on("rmroute", function () {
                setTimeout(S, 0);
              });
            } catch (e) {}
            try {
              window.addEventListener("popstate", function () {
                setTimeout(S, 0);
              });
            } catch (e) {}
            try {
              S();
            } catch (e) {}
            return r;
          },
        });
        try {
          new t().addTo(map);
        } catch (e) {}
      })(),
      (function () {
        var t = RMCore.Control.extend({
          options: { position: "bottomleft" },
          onAdd: function (t) {
            var r = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-countries-overlay-control");
            ((r.innerHTML =
              '<div class="mm-control-layers-list"><div class="rm-moon-toprow"><div class="rm-moon-mode rm-countries-spheres-mode" role="tablist" aria-label="Countries spheres mode"><button type="button" class="rm-moon-mode-btn is-active rm-countries-mode-btn" data-mode="classic" title="Classic map" aria-label="Classic map"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button><button type="button" class="rm-moon-mode-btn rm-countries-mode-btn" data-mode="globe" title="Globe view" aria-label="Globe view"><span class="rm-countries-mode-icon rm-countries-mode-icon-globe" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button></div></div><div class="rm-eez-options"><label class="mm-control-layers-overlays rm-countries-eez-row" style="display:block;white-space:nowrap;margin:0;"><input type="checkbox" class="mm-control-layers-selector rm-countries-eez-cb" data-id="3"><span class="rm-lbl">Economic Zones</span></label><button type="button" class="rm-eez-only" aria-pressed="false" title="Show economic zones without land"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 7q2.5 2.5 5 0t5 0t5 0t5 0M2 12q2.5 2.5 5 0t5 0t5 0t5 0M2 17q2.5 2.5 5 0t5 0t5 0t5 0"/></svg><span>EEZ only</span></button></div><label class="mm-control-layers-overlays rm-countries-capitals-row" style="display:block;white-space:nowrap;margin:2px 0 2px;"><input type="checkbox" class="mm-control-layers-selector rm-countries-capitals-cb" data-id="4"><span class="rm-lbl">Capitals</span></label><label class="mm-control-layers-overlays rm-countries-flags-row" style="display:block;white-space:nowrap;margin:2px 0 2px;"><input type="checkbox" class="mm-control-layers-selector rm-countries-flags-cb" data-id="5"><span class="rm-lbl">National Flags</span></label><label class="mm-control-layers-overlays rm-countries-coats-row" style="display:block;white-space:nowrap;margin:2px 0 2px;"><input type="checkbox" class="mm-control-layers-selector rm-countries-coats-cb" data-id="6"><span class="rm-lbl">Coats of Arms</span></label></div>'),
              RMCore.DomEvent.disableClickPropagation(r),
              RMCore.DomEvent.disableScrollPropagation(r));
            try {
              s(r);
            } catch (e) {}
            var a = null,
              n = null,
              o = null,
              i = null,
              y = null,
              h = null,
              m = null,
              w = "classic",
              p = "rm_countries_v",
              f = "rm_countries_eez_v",
              _ = "rm_countries_extra_v";
            function v() {
              return "Countries" === d();
            }
            function g() {
              try {
                var e = String(localStorage.getItem(p) || "").trim();
                return "globe" === e ? "globe" : "spheres" === e ? "spheres" : "classic" === e ? "classic" : "";
              } catch (e) {}
              return "";
            }
            function b(e) {
              try {
                localStorage.setItem(f, e ? (marineOnly ? "60" : "1") : "0");
              } catch (e) {}
            }
            function S() {
              try {
                if (!v() || !u("countries")) return null;
                var e = new URLSearchParams(location.search || "");
                return e.has("v")
                  ? String(e.get("v") || "")
                      .split("-")
                      .map(function (e) {
                        return String(e).trim();
                      })
                      .filter(Boolean)
                  : null;
              } catch (e) {}
              return null;
            }
            function M() {
              try {
                return (window.__rmGroups || {}).countries || null;
              } catch (e) {}
              return null;
            }
            function rmCaptureGlobeView() {
              try {
                var group = M();
                var layers = [window.layer_countries_globe, window.layer_eez_globe];
                for (var index = 0; index < layers.length; index++) {
                  var layer = layers[index];
                  if (!layer || !group || !group.hasLayer || !group.hasLayer(layer)) continue;
                  var rotX = Number(layer._rotX);
                  var rotY = Number(layer._rotY);
                  var zoom = Number(layer._zoom);
                  if (isFinite(rotX) && isFinite(rotY) && isFinite(zoom))
                    return { rotX: rotX, rotY: rotY, zoom: zoom };
                }
              } catch (e) {}
              return null;
            }
            function k(e) {
              try {
                if (window.layer_countries_spheres_svg) return void (e && e(window.layer_countries_spheres_svg));
              } catch (e) {}
              e && e(null);
            }
            var seaButton = r.querySelector(".rm-eez-only"), marineOnly = false;
            function syncMarineOption() {
              if (!zonesActive()) marineOnly = false;
              seaButton.setAttribute("aria-pressed", String(marineOnly));
            }
            var combinedZones, marineZones, marineRequest;
            function zonesActive() {
              return !!(i && i.checked);
            }
            // Both choices share the EEZ popup, projection and navigation code.
            // Keep the original features intact when changing the geometry.
            function loadZones(globe, ready) {
              var marine = marineOnly;
              function current() {
                return v() && zonesActive() && marine === marineOnly && globe === (w === "globe");
              }
              function apply(data) {
                if (!current()) return;
                if (window.json_eez !== data) {
                  window.json_eez = data;
                  var flat = window.layer_eez_map;
                  if (flat) {
                    flat.clearLayers();
                    flat.addData(data);
                  }
                  window.layer_eez_globe?.setSourceData(data, true);
                }
                ready();
              }
              window.rmLoadScriptOnce("data/zones.js?v=20261130-eez-wiki-link-1", function () {
                if (!current() || !window.json_eez) return;
                rmJoinRussianRings(window.json_eez,true);
                combinedZones = combinedZones || window.json_eez; window.rmCombinedEezSource = combinedZones;
                if (!marine) return apply(combinedZones);
                if (marineZones) return apply(marineZones);
                if (!marineRequest) {
                  marineRequest = fetch("data/eez-sea.json?v=1").then(function (response) {
                    if (!response.ok) throw Error("EEZ " + response.status);
                    return response.json();
                  }).then(function (coordinates) {
                    // Gabon has two source records merged into a single marine polygon set.
                    var seen = new Set();
                    var features = combinedZones.features.filter(function (feature) {
                      var name = feature.properties.name;
                      if (!Array.isArray(coordinates[name]) || seen.has(name)) return false;
                      seen.add(name);
                      return true;
                    }).map(function (feature) {
                      return {type:"Feature", properties:{...feature.properties},
                        geometry:{type:"MultiPolygon", coordinates:coordinates[feature.properties.name]}};
                    });
                    if (!features.length) throw Error("Missing EEZ geometry");
                    return marineZones = {...combinedZones, features:features, marineOnly:true};
                  });
                }
                marineRequest.then(apply, function (error) {
                  marineRequest = null;
                  if (!current()) return;
                  console.error(error);
                  marineOnly = false;
                  syncMarineOption(); U(); R(); Z(w);
                });
              });
            }
            function E(e) {
              try {
                if ("undefined" == typeof THREE && "function" == typeof window.rmLoadScriptOnce)
                  return void window.rmLoadScriptOnce(
                    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
                    function () {
                      E(e);
                    },
                  );
              } catch (e) {}
              try {
                if ("function" == typeof window.rmLoadScriptOnce)
                  return void loadZones(true, function () {
                    try {
                      "function" == typeof window.rmInit_eez_globe && window.rmInit_eez_globe();
                    } catch (e) {}
                    e && e(window.layer_eez_globe || null);
                  });
              } catch (e) {}
              try {
                "function" == typeof window.rmInit_eez_globe && window.rmInit_eez_globe();
              } catch (e) {}
              e && e(window.layer_eez_globe || null);
            }
            function C(e) {
              try {
                var t = M();
                if (!t) return;
                if (!e) {
                  try {
                    window.layer_eez_map &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_eez_map) &&
                      t.removeLayer(window.layer_eez_map);
                  } catch (e) {}
                  try {
                    window.layer_staty_10 &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_staty_10) &&
                      t.removeLayer(window.layer_staty_10);
                  } catch (e) {}
                  try {
                    window.layer_stredy_2_eez &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_stredy_2_eez) &&
                      t.removeLayer(window.layer_stredy_2_eez);
                  } catch (e) {}
                  return;
                }
                !(function (e) {
                  try {
                    if ("function" == typeof window.rmLoadScriptOnce)
                      return void loadZones(false, function () {
                        try {
                          "function" == typeof window.rmInit_eez && window.rmInit_eez();
                        } catch (e) {}
                        e && e(window.layer_eez_map || null);
                      });
                  } catch (e) {}
                  e && e(null);
                })(function (e) {
                  try {
                    !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                  } catch (e) {}
                  try {
                    !(window.layer_staty_10 && t && t.addLayer) ||
                      (t.hasLayer && t.hasLayer(window.layer_staty_10)) ||
                      t.addLayer(window.layer_staty_10);
                  } catch (e) {}
                  try {
                    !(window.layer_stredy_2_eez && t && t.addLayer) ||
                      (t.hasLayer && t.hasLayer(window.layer_stredy_2_eez)) ||
                      t.addLayer(window.layer_stredy_2_eez);
                  } catch (e) {}
                });
              } catch (e) {}
            }
            function x(e) {
              try {
                var t = M();
                if (!t) return;
                if (!e) {
                  try {
                    window.layer_zones_spheres &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_zones_spheres) &&
                      t.removeLayer(window.layer_zones_spheres);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_lines &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres_lines) &&
                      t.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  return;
                }
                !(function (e) {
                  try {
                    if (window.layer_zones_spheres) return void (e && e(window.layer_zones_spheres));
                  } catch (e) {}
                  try {
                    if ("function" == typeof window.rmLoadScriptOnce)
                      return void window.rmLoadScriptOnce("data/zones_spheres.js", function () {
                        var t = null;
                        try {
                          t =
                            "function" == typeof window.rmInit_zones_spheres
                              ? window.rmInit_zones_spheres()
                              : window.layer_zones_spheres || null;
                        } catch (e) {}
                        e && e(t || null);
                      });
                  } catch (e) {}
                  e && e(null);
                })(function (e) {
                  k(function (e) {
                    try {
                      !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                    } catch (e) {}
                  });
                  try {
                    !(e && t && t.addLayer) || (t.hasLayer && t.hasLayer(e)) || t.addLayer(e);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_lines &&
                      t &&
                      t.removeLayer &&
                      t.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_lines &&
                      t &&
                      t.addLayer &&
                      t.addLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  !(function (e) {
                    try {
                      if (window.layer_centroids_spheres) return void (e && e(window.layer_centroids_spheres));
                    } catch (e) {}
                    try {
                      if ("function" == typeof window.rmLoadScriptOnce)
                        return void window.rmLoadScriptOnce("data/centroids_spheres.js", function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_centroids_spheres
                                ? window.rmInit_centroids_spheres()
                                : window.layer_centroids_spheres || null;
                          } catch (e) {}
                          e && e(t || null);
                        });
                    } catch (e) {}
                    e && e(null);
                  })(function (e) {
                    try {
                      e && t && t.removeLayer && t.removeLayer(e);
                    } catch (e) {}
                    try {
                      e && t && t.addLayer && t.addLayer(e);
                    } catch (e) {}
                  });
                });
              } catch (e) {}
            }
            function T(e, globeView) {
              try {
                var t = M();
                if (!t) return;
                if (!e) {
                  try {
                    window.layer_eez_globe &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_eez_globe) &&
                      t.removeLayer(window.layer_eez_globe);
                  } catch (e) {}
                  return;
                }
                E(function (e) {
                  try {
                    if (e && t && t.addLayer && v() && zonesActive() && "globe" === w) {
                      if (!(t.hasLayer && t.hasLayer(e))) {
                        var incomingView=rmCaptureGlobeView()||globeView;
                        if(incomingView)e.__rmIncomingGlobeView=incomingView;
                        t.addLayer(e);
                      }
                      var previous=window.layer_countries_globe;
                      if(previous&&previous!==e&&t.hasLayer(previous))t.removeLayer(previous);
                    } else if (e && t && t.hasLayer && t.hasLayer(e)) t.removeLayer(e);
                  } catch (e) {}
                  if (!(v() && zonesActive() && "globe" === w)) return;
                  try {
                    e && e.setIconMode && e.setIconMode(h && h.checked ? "flags" : m && m.checked ? "coats" : "");
                  } catch (e) {}
                  try {
                    e && e.setCapitalsVisible && e.setCapitalsVisible(!(!y || !y.checked));
                  } catch (e) {}
                });
              } catch (e) {}
            }
            function z(globeView) {
              try {
                if (!(zonesActive() && v())) return (C(!1), x(!1), void ("globe" === w && v() ? null : T(!1)));
                "globe" === w
                  ? (C(!1), x(!1), T(!0, globeView))
                  : "spheres" === w
                    ? (C(!1), T(!1), x(!0))
                    : (x(!1), T(!1), C(!0));
              } catch (e) {}
            }
            function N(e, t) {
              try {
                var r = M();
                if (!r || !e) return;
                if (t)
                  try {
                    (r.hasLayer && r.hasLayer(e)) || r.addLayer(e);
                  } catch (e) {}
                else
                  try {
                    r.hasLayer && r.hasLayer(e) && r.removeLayer(e);
                  } catch (e) {}
              } catch (e) {}
            }
            function P(e) {
              try {
                function t() {
                  try {
                    window.layer_countries_globe &&
                      window.layer_countries_globe.setCapitalsVisible &&
                      window.layer_countries_globe.setCapitalsVisible(e);
                  } catch (e) {}
                  try {
                    window.layer_eez_globe &&
                      window.layer_eez_globe.setCapitalsVisible &&
                      window.layer_eez_globe.setCapitalsVisible(e);
                  } catch (e) {}
                }
                if (!e) return void t();
                !(function (e) {
                  try {
                    if ("undefined" != typeof json_cities && json_cities) return void (e && e());
                  } catch (e) {}
                  try {
                    if ("function" == typeof window.rmLoadScriptOnce)
                      return void window.rmLoadScriptOnce("data/cities.js", function () {
                        e && e("undefined" != typeof json_cities && json_cities);
                      });
                  } catch (e) {}
                  e && e();
                })(function () {
                  try {
                    var shouldShow = !!(v() && "globe" === w && y && y.checked);
                    window.layer_countries_globe && window.layer_countries_globe.setCapitalsVisible &&
                      window.layer_countries_globe.setCapitalsVisible(shouldShow);
                    window.layer_eez_globe && window.layer_eez_globe.setCapitalsVisible &&
                      window.layer_eez_globe.setCapitalsVisible(shouldShow);
                  } catch (e) { t(); }
                });
              } catch (r) {}
            }
            function O(e) {
              try {
                e = "coats" === e ? "coats" : "flags" === e ? "flags" : "";
              } catch (_eMode) {
                e = "";
              }
              if ("coats" === e && "function" == typeof window.rmEnsureCoatsData) {
                var __cd = !1;
                try {
                  __cd =
                    "undefined" != typeof json_coats &&
                    json_coats &&
                    json_coats.features &&
                    json_coats.features.length > 0;
                } catch (__ce) {}
                if (!__cd) {
                  try {
                    window.layer_countries_globe &&
                      window.layer_countries_globe.setIconMode &&
                      window.layer_countries_globe.setIconMode(e);
                  } catch (_eCountries) {}
                  try {
                    window.layer_eez_globe && window.layer_eez_globe.setIconMode && window.layer_eez_globe.setIconMode(e);
                  } catch (_eEez) {}
                  return void window.rmEnsureCoatsData(function () {
                    try {
                      O(rmDesiredGlobeIconMode());
                    } catch (__cr) {}
                  });
                }
              }
              try {
                try {
                  window.layer_countries_globe &&
                    window.layer_countries_globe.setIconMode &&
                    window.layer_countries_globe.setIconMode(e);
                } catch (e) {}
                try {
                  window.layer_eez_globe && window.layer_eez_globe.setIconMode && window.layer_eez_globe.setIconMode(e);
                } catch (e) {}
              } catch (e) {}
            }
            function I(e) {
              try {
                ("flags" === e && h && h.checked && m && (m.checked = !1),
                  "coats" === e && m && m.checked && h && (h.checked = !1),
                  (!e || "url" === e) &&
                    h &&
                    h.checked &&
                    m &&
                    m.checked &&
                    ("url-coats" === e ? (h.checked = !1) : (m.checked = !1)));
              } catch (e) {}
            }
            function G(e) {
              try {
                for (
                  var t = [
                      { key: "eez", cb: i },
                      { key: "capitals", cb: y },
                      { key: "flags", cb: h },
                      { key: "coats", cb: m },
                    ],
                    r = [],
                    a = 0;
                  a < t.length;
                  a++
                )
                  t[a].cb && t[a].cb.checked && r.push(t[a].key);
                if (!r.length) return syncMarineOption();
                var n;
                n = e && -1 !== r.indexOf(e) ? e : r[r.length - 1];
                for (var o = 0; o < t.length; o++) t[o].cb && t[o].key !== n && (t[o].cb.checked = !1);
                syncMarineOption();
                I("flags" === n ? "flags" : "coats" === n ? "coats" : "");
              } catch (e) {}
            }
            function D() {
              try {
                return !(!v() || !((h && h.checked) || (m && m.checked)));
              } catch (e) {}
              return !1;
            }
            function rmCanShowSpheresCountries() {
              try {
                return !!(v() && zonesActive() && "spheres" === w && !D());
              } catch (e) {}
              return !1;
            }
            function rmDesiredGlobeIconMode() {
              try {
                if ("globe" !== w) return "";
                return h && h.checked ? "flags" : m && m.checked ? "coats" : "";
              } catch (e) {}
              return "";
            }
            function j() {
              try {
                var e = M();
                if (!e) return;
                try {
                  window.layer_staty_1 &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_staty_1) &&
                    e.removeLayer(window.layer_staty_1);
                } catch (e) {}
                try {
                  window.layer_stredy_2_countries &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_stredy_2_countries) &&
                    e.removeLayer(window.layer_stredy_2_countries);
                } catch (e) {}
                try {
                  window.layer_countries_spheres &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_countries_spheres) &&
                    e.removeLayer(window.layer_countries_spheres);
                } catch (e) {}
                try {
                  window.layer_centroids_spheres &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_centroids_spheres) &&
                    e.removeLayer(window.layer_centroids_spheres);
                } catch (e) {}
                try {
                  window.layer_countries_spheres_svg &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_countries_spheres_svg) &&
                    e.removeLayer(window.layer_countries_spheres_svg);
                } catch (e) {}
                try {
                  window.layer_eez_map &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_eez_map) &&
                    e.removeLayer(window.layer_eez_map);
                } catch (e) {}
                try {
                  window.layer_staty_10 &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_staty_10) &&
                    e.removeLayer(window.layer_staty_10);
                } catch (e) {}
                try {
                  window.layer_zones_spheres &&
                    e.hasLayer &&
                    e.hasLayer(window.layer_zones_spheres) &&
                    e.removeLayer(window.layer_zones_spheres);
                } catch (e) {}
                var t = zonesActive();
                if ("globe" === w) {
                  try {
                    window.layer_staty_11 &&
                      e.hasLayer &&
                      e.hasLayer(window.layer_staty_11) &&
                      e.removeLayer(window.layer_staty_11);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_lines &&
                      e.hasLayer &&
                      e.hasLayer(window.layer_countries_spheres_lines) &&
                      e.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  return;
                }
                if ("spheres" === w) {
                  try {
                    window.layer_staty_11 &&
                      e.hasLayer &&
                      e.hasLayer(window.layer_staty_11) &&
                      e.removeLayer(window.layer_staty_11);
                  } catch (e) {}
                  if (t)
                    try {
                      !window.layer_countries_spheres_lines ||
                        (e.hasLayer && e.hasLayer(window.layer_countries_spheres_lines)) ||
                        e.addLayer(window.layer_countries_spheres_lines);
                    } catch (e) {}
                  else
                    try {
                      window.layer_countries_spheres_lines &&
                        e.hasLayer &&
                        e.hasLayer(window.layer_countries_spheres_lines) &&
                        e.removeLayer(window.layer_countries_spheres_lines);
                    } catch (e) {}
                } else {
                  try {
                    window.layer_countries_spheres_lines &&
                      e.hasLayer &&
                      e.hasLayer(window.layer_countries_spheres_lines) &&
                      e.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  try {
                    window.layer_staty_11 &&
                      e.hasLayer &&
                      e.hasLayer(window.layer_staty_11) &&
                      e.removeLayer(window.layer_staty_11);
                  } catch (e) {}
                  if (t)
                    try {
                      !window.layer_staty_10 ||
                        (e.hasLayer && e.hasLayer(window.layer_staty_10)) ||
                        e.addLayer(window.layer_staty_10);
                    } catch (e) {}
                  else
                    try {
                      var _olc = window.layer_staty_10_caps || window.layer_staty_11;
                      !_olc || (e.hasLayer && e.hasLayer(_olc)) || e.addLayer(_olc);
                    } catch (e) {}
                }
              } catch (e) {}
            }
            function B() {
              try {
                (I(), G());
                var e = v(),
                  t = !!(e && y && y.checked),
                  r = !!(e && h && h.checked),
                  a = !!(e && m && m.checked),
                  n = "spheres" === w,
                  o = "classic" === w,
                  i = "globe" === w,
                  c = i && r ? "flags" : i && a ? "coats" : "";
                try {
                  window.layer_capitals && N(window.layer_capitals, t && o);
                } catch (e) {}
                try {
                  window.layer_capitals_spheres && N(window.layer_capitals_spheres, t && n);
                } catch (e) {}
                (P(t && i), O(c));
                try {
                  window.layer_centroids_map && N(window.layer_centroids_map, r && o);
                } catch (e) {}
                try {
                  window.layer_centroids_spheres_flags && N(window.layer_centroids_spheres_flags, r && n);
                } catch (e) {}
                try {
                  window.layer_coaty_1 && N(window.layer_coaty_1, a && o);
                } catch (e) {}
                try {
                  window.layer_coaty_spheres && N(window.layer_coaty_spheres, a && n);
                } catch (e) {}
                if (
                  (t &&
                    (n
                      ? (function (e) {
                          try {
                            "function" == typeof window.rmInit_capitals_spheres && window.rmInit_capitals_spheres();
                          } catch (e) {}
                          try {
                            if (window.layer_capitals_spheres) return void (e && e(window.layer_capitals_spheres));
                          } catch (e) {}
                          try {
                            if ("function" == typeof window.rmLoadScriptOnce)
                              return void window.rmLoadScriptOnce("data/cities.js", function () {
                                try {
                                  "function" == typeof window.rmInit_capitals_spheres &&
                                    window.rmInit_capitals_spheres();
                                } catch (e) {}
                                e && e(window.layer_capitals_spheres || null);
                              });
                          } catch (e) {}
                          e && e(null);
                        })(function (e) {
                          try {
                            (e && (e.__rmCountriesOverlayId = "4"), N(e, !!(v() && y && y.checked && "spheres" === w)));
                          } catch (e) {}
                        })
                      : i
                        ? P(!0)
                        : o &&
                          (function (e) {
                            try {
                              "function" == typeof window.rmInit_capitals && window.rmInit_capitals();
                            } catch (e) {}
                            try {
                              if (window.layer_capitals) return void (e && e(window.layer_capitals));
                            } catch (e) {}
                            e && e(null);
                          })(function (e) {
                            try {
                              (e && (e.__rmCountriesOverlayId = "4"), N(e, !0));
                            } catch (e) {}
                          })),
                  r)
                )
                  if (n)
                    !(function (e) {
                      try {
                        "function" == typeof window.rmInit_centroids_spheres_flags &&
                          window.rmInit_centroids_spheres_flags();
                      } catch (e) {}
                      try {
                        if (window.layer_centroids_spheres_flags)
                          return void (e && e(window.layer_centroids_spheres_flags));
                      } catch (e) {}
                      try {
                        if ("function" == typeof window.rmLoadScriptOnce)
                          return void window.rmLoadScriptOnce("data/centroids_spheres.js", function () {
                            try {
                              "function" == typeof window.rmInit_centroids_spheres_flags &&
                                window.rmInit_centroids_spheres_flags();
                            } catch (e) {}
                            e && e(window.layer_centroids_spheres_flags || null);
                          });
                      } catch (e) {}
                      e && e(null);
                    })(function (e) {
                      try {
                        (e && (e.__rmCountriesOverlayId = "5"), N(e, !!(v() && h && h.checked && "spheres" === w)));
                      } catch (e) {}
                    });
                  else if (i) O("flags");
                  else if (o && window.layer_centroids_map) {
                    try {
                      window.layer_centroids_map.__rmCountriesOverlayId = "5";
                    } catch (e) {}
                    N(window.layer_centroids_map, !0);
                  }
                if (a)
                  if (n)
                    !(function (e) {
                      try {
                        "function" == typeof window.rmInit_coaty_spheres && window.rmInit_coaty_spheres();
                      } catch (e) {}
                      try {
                        if (window.layer_coaty_spheres) return void (e && e(window.layer_coaty_spheres));
                      } catch (e) {}
                      try {
                        if ("function" == typeof window.rmLoadScriptOnce)
                          return void window.rmLoadScriptOnce("data/centroids_spheres.js", function () {
                            try {
                              "function" == typeof window.rmInit_coaty_spheres && window.rmInit_coaty_spheres();
                            } catch (e) {}
                            e && e(window.layer_coaty_spheres || null);
                          });
                      } catch (e) {}
                      e && e(null);
                    })(function (e) {
                      try {
                        (e && (e.__rmCountriesOverlayId = "6"), N(e, !!(v() && m && m.checked && "spheres" === w)));
                      } catch (e) {}
                    });
                  else if (i) O("coats");
                  else if (o && window.layer_coaty_1) {
                    try {
                      window.layer_coaty_1.__rmCountriesOverlayId = "6";
                    } catch (e) {}
                    N(window.layer_coaty_1, !0);
                  }
                (r || a) && j();
              } catch (e) {}
            }
            function U() {
              try {
                (I(), G());
                var e = [];
                (y && y.checked && e.push("4"),
                  h && h.checked ? e.push("5") : m && m.checked && e.push("6"),
                  (function (e) {
                    try {
                      localStorage.setItem(
                        _,
                        (e || [])
                          .map(function (e) {
                            return String(e).trim();
                          })
                          .filter(Boolean)
                          .join("-"),
                      );
                    } catch (e) {}
                  })(e),
                  b(zonesActive()));
              } catch (e) {}
            }
            function q(e) {
              try {
                var t = M();
                if (!t) return;
                if (e) {
                  if (D()) return void j();
                  try {
                    !window.layer_staty_1 ||
                      (t.hasLayer && t.hasLayer(window.layer_staty_1)) ||
                      t.addLayer(window.layer_staty_1);
                  } catch (e) {}
                  try {
                    !window.layer_stredy_2_countries ||
                      (t.hasLayer && t.hasLayer(window.layer_stredy_2_countries)) ||
                      t.addLayer(window.layer_stredy_2_countries);
                  } catch (e) {}
                  return;
                }
                try {
                  window.layer_staty_1 &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_staty_1) &&
                    t.removeLayer(window.layer_staty_1);
                } catch (e) {}
                try {
                  window.layer_stredy_2_countries &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_stredy_2_countries) &&
                    t.removeLayer(window.layer_stredy_2_countries);
                } catch (e) {}
                try {
                  window.layer_staty_11 &&
                    t.hasLayer &&
                    t.hasLayer(window.layer_staty_11) &&
                    t.removeLayer(window.layer_staty_11);
                } catch (e) {}
              } catch (e) {}
            }
            function A(e) {
              try {
                var t = M();
                if (!t) return;
                if (!e) {
                  try {
                    "function" == typeof window.rmCountriesSpheresLocateClear && window.rmCountriesSpheresLocateClear();
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres) &&
                      t.removeLayer(window.layer_countries_spheres);
                  } catch (e) {}
                  try {
                    window.layer_centroids_spheres &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_centroids_spheres) &&
                      t.removeLayer(window.layer_centroids_spheres);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_svg &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres_svg) &&
                      t.removeLayer(window.layer_countries_spheres_svg);
                  } catch (e) {}
                  try {
                    window.layer_countries_spheres_lines &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_spheres_lines) &&
                      t.removeLayer(window.layer_countries_spheres_lines);
                  } catch (e) {}
                  return;
                }
                if (D()) return void j();
                (k(function (e) {
                  try {
                    !(e && t && t.addLayer) ||
                      (rmCanShowSpheresCountries() && !(t.hasLayer && t.hasLayer(e))
                        ? t.addLayer(e)
                        : !rmCanShowSpheresCountries() && t.hasLayer && t.hasLayer(e) && t.removeLayer(e));
                  } catch (e) {}
                }),
                  (function (e) {
                    try {
                      if (window.layer_countries_spheres) return void (e && e(window.layer_countries_spheres));
                    } catch (e) {}
                    try {
                      if ("function" == typeof window.rmLoadScriptOnce)
                        return void window.rmLoadScriptOnce("data/countries_spheres.js", function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_countries_spheres
                                ? window.rmInit_countries_spheres()
                                : window.layer_countries_spheres || null;
                          } catch (e) {}
                          e && e(t || null);
                        });
                    } catch (e) {}
                    e && e(null);
                  })(function (e) {
                    try {
                      !(e && t && t.addLayer) ||
                        (rmCanShowSpheresCountries() && !(t.hasLayer && t.hasLayer(e))
                          ? t.addLayer(e)
                          : !rmCanShowSpheresCountries() && t.hasLayer && t.hasLayer(e) && t.removeLayer(e));
                    } catch (e) {}
                  }),
                  (function (e) {
                    try {
                      if (window.layer_centroids_spheres) return void (e && e(window.layer_centroids_spheres));
                    } catch (e) {}
                    try {
                      if ("function" == typeof window.rmLoadScriptOnce)
                        return void window.rmLoadScriptOnce("data/centroids_spheres.js", function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_centroids_spheres
                                ? window.rmInit_centroids_spheres()
                                : window.layer_centroids_spheres || null;
                          } catch (e) {}
                          e && e(t || null);
                        });
                    } catch (e) {}
                    e && e(null);
                  })(function (e) {
                    try {
                      !(e && t && t.addLayer) ||
                        (rmCanShowSpheresCountries() && !(t.hasLayer && t.hasLayer(e))
                          ? t.addLayer(e)
                          : !rmCanShowSpheresCountries() && t.hasLayer && t.hasLayer(e) && t.removeLayer(e));
                    } catch (e) {}
                  }));
              } catch (e) {}
            }
            function V(e, globeView) {
              try {
                var t = M();
                if (!t) return;
                if (!e) {
                  try {
                    "function" == typeof window.rmCountriesGlobeLocateClear && window.rmCountriesGlobeLocateClear();
                  } catch (e) {}
                  try {
                    window.layer_countries_globe &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_countries_globe) &&
                      t.removeLayer(window.layer_countries_globe);
                  } catch (e) {}
                  try {
                    window.layer_eez_globe &&
                      t.hasLayer &&
                      t.hasLayer(window.layer_eez_globe) &&
                      t.removeLayer(window.layer_eez_globe);
                  } catch (e) {}
                  return;
                }
                !(function (e) {
                  try {
                    if (window.layer_countries_globe) return void (e && e(window.layer_countries_globe));
                  } catch (e) {}
                  try {
                    if ("function" == typeof window.rmLoadScriptOnce)
                      return void window.rmLoadScriptOnce(
                        "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
                        function () {
                          var t = null;
                          try {
                            t =
                              "function" == typeof window.rmInit_countries_globe
                                ? window.rmInit_countries_globe()
                                : window.layer_countries_globe || null;
                          } catch (e) {}
                          e && e(t || null);
                        },
                      );
                  } catch (e) {}
                  e && e(null);
                })(function (e) {
                  var showCountriesGlobe = v() && !(zonesActive()) && "globe" === w;
                  try {
                    if (e && t && t.addLayer && showCountriesGlobe) {
                      if (!(t.hasLayer && t.hasLayer(e))) {
                        var incomingView=rmCaptureGlobeView()||globeView;
                        if(incomingView)e.__rmIncomingGlobeView=incomingView;
                        t.addLayer(e);
                      }
                      var previous=window.layer_eez_globe;
                      if(previous&&previous!==e&&t.hasLayer(previous))t.removeLayer(previous);
                    } else if (e && t && t.hasLayer && t.hasLayer(e)) t.removeLayer(e);
                  } catch (e) {}
                  if (!showCountriesGlobe) return;
                  try {
                    e && e.setIconMode && e.setIconMode(h && h.checked ? "flags" : m && m.checked ? "coats" : "");
                  } catch (e) {}
                  try {
                    e && e.setCapitalsVisible && e.setCapitalsVisible(!(!y || !y.checked));
                  } catch (e) {}
                });
              } catch (e) {}
            }
            function R() {
              try {
                if (!v()) return;
                (I(), G());
                var t = new URLSearchParams(location.search || ""),
                  r = [];
                (v() && "globe" === w ? r.push("1") : v() && "spheres" === w && r.push("2"),
                  v() && zonesActive() && r.push("3"),
                  v() && marineOnly && r.push("60"),
                  v() && y && y.checked && r.push("4"),
                  v() && h && h.checked ? r.push("5") : v() && m && m.checked && r.push("6"),
                  r = rmMergeEarthLayerIds(t.get("v"), ["1", "2", "3", "4", "5", "6", "60"], r),
                  r.length ? t.set("v", r.join("-")) : t.delete("v"));
                var a = e(t);
                history.replaceState(null, "", location.pathname + (a ? "?" + a : "") + (location.hash || ""));
              } catch (e) {}
            }
            function H() {
              try {
                if (!v()) return g() || "classic";
                if (!u("countries")) return g() || "classic";
                var e = S();
                return e
                  ? -1 !== e.indexOf("1")
                    ? "globe"
                    : -1 !== e.indexOf("2")
                      ? "spheres"
                      : "classic"
                  : "classic";
              } catch (e) {}
              return "classic";
            }
            function F() {
              try {
                "function" == typeof window.rmCountriesGlobeLocateClear && window.rmCountriesGlobeLocateClear();
              } catch (e) {}
              try {
                "function" == typeof window.rmCountriesSpheresLocateClear && window.rmCountriesSpheresLocateClear();
              } catch (e) {}
              try {
                "function" == typeof window.rmCoordsTopEnable && window.rmCoordsTopEnable(!1);
              } catch (e) {}
              try {
                "function" == typeof window.rmCoordsClear && window.rmCoordsClear();
              } catch (e) {}
              try {
                "function" == typeof window.rmCoordsHardOff && window.rmCoordsHardOff();
              } catch (e) {}
              try {
                "function" == typeof window.rmMeasureTopEnable && window.rmMeasureTopEnable(!1);
              } catch (e) {}
              try {
                "function" == typeof window.rmMeasureClearAll && window.rmMeasureClearAll();
              } catch (e) {}
              try {
                "function" == typeof window.rmMeasureHardOff && window.rmMeasureHardOff();
              } catch (e) {}
            }
            function Z(e, t) {
              var nativeEarthView=window.rmEarthFlatView&&rmEarthFlatView();
              if(e==='globe'&&nativeEarthView){window.__rmEarthFlatSavedView=nativeEarthView;map.removeLayer(window.layer_earth_2d);}
              try {
                t = t || {};
              } catch (e) {
                t = {};
              }
              var s = "globe" === w ? "globe" : "spheres" === w ? "spheres" : "classic";
              w = "globe" === e ? "globe" : "spheres" === e ? "spheres" : "classic";
              var y = !(!t.restoreView || !v() || s === w),
                globeView = "globe" === w ? rmCaptureGlobeView() : null;
              if (
                (v() && (s !== w || t.clearTools) && F(),
                y && c("countries:" + s),
                (r.style.display = v() ? "" : "none"),
                (function () {
                  try {
                    (a && a.classList.toggle("is-active", "classic" === w),
                      n && n.classList.toggle("is-active", "spheres" === w),
                      o && o.classList.toggle("is-active", "globe" === w));
                  } catch (e) {}
                  try {
                    document.querySelectorAll('[data-2d-only="true"]').forEach(function (button) {
                      if ("globe" === w) button.style.setProperty("display", "none", "important"); else button.style.removeProperty("display");
                    });
                  } catch (_e2dOnlyBasemaps) {}
                })(),
                !v())
              )
                return (q(!1), A(!1), V(!1), z(), B(), void (t.skipUrl || R()));
              (!(function (e) {
                try {
                  localStorage.setItem(p, "globe" === e ? "globe" : "spheres" === e ? "spheres" : "classic");
                } catch (e) {}
              })(w),
                b(zonesActive()),
                U(),
                zonesActive()
                  ? (q(!1), A(!1), "globe" === w ? null : V(!1))
                  : "globe" === w
                    ? (q(!1), A(!1), V(!0, globeView))
                    : "spheres" === w
                      ? (q(!1), V(!1), A(!0))
                      : (A(!1), V(!1), q(!0)),
                z(globeView),
                B(),
                y && l("countries:" + w),
                t.skipUrl || R());
            }
            var rmEarthOverlayApplyToken = 0;

            function rmAfterEarthOverlayPaint(fn) {

              var token = ++rmEarthOverlayApplyToken;

              requestAnimationFrame(function () {

                requestAnimationFrame(function () {

                  if (token === rmEarthOverlayApplyToken) fn();

                });

              });

            }

            try {
              ((a = r.querySelector('[data-mode="classic"]')),
                (n = r.querySelector('[data-mode="spheres"]')),
                (o = r.querySelector('[data-mode="globe"]')),
                (i = r.querySelector(".rm-countries-eez-cb")),
                (y = r.querySelector(".rm-countries-capitals-cb")),
                (h = r.querySelector(".rm-countries-flags-cb")),
                (m = r.querySelector(".rm-countries-coats-cb")),
                a &&
                  a.addEventListener("click", function (e) {
                    (e.preventDefault(), e.stopPropagation(), F(), Z("classic", { restoreView: !0, clearTools: !0 }));
                  }),
                n &&
                  n.addEventListener("click", function (e) {
                    (e.preventDefault(), e.stopPropagation(), F(), Z("spheres", { restoreView: !0, clearTools: !0 }));
                  }),
                o &&
                  o.addEventListener("click", function (e) {
                    (e.preventDefault(), e.stopPropagation(), F(), Z("globe", { restoreView: !0, clearTools: !0 }));
                  }),
                seaButton.addEventListener("pointerdown", function (event) { event.stopPropagation(); }),
                seaButton.addEventListener("click", function (event) {
                  event.preventDefault();
                  event.stopPropagation();
                  if (!zonesActive()) return;
                  marineOnly = !marineOnly;
                  syncMarineOption();
                  window.layer_earth_2d?._closePopupToBase?.();
                  if (window.layer_eez_globe?._popup) window.layer_eez_globe._closePopupAndUrl();
                  U(); R(); Z(w);
                }),
                i &&
                  i.addEventListener("change", function () {
                    G(i.checked ? "eez" : ""); U(); rmAfterEarthOverlayPaint(function () { Z(w); });
                  }),
                y &&
                  y.addEventListener("change", function () {
                    G(y.checked ? "capitals" : ""); U(); rmAfterEarthOverlayPaint(function () { Z(w); });
                  }),
                h &&
                  h.addEventListener("change", function () {
                    G(h.checked ? "flags" : ""); U(); rmAfterEarthOverlayPaint(function () { Z(w); });
                  }),
                m &&
                  m.addEventListener("change", function () {
                    G(m.checked ? "coats" : ""); U(); rmAfterEarthOverlayPaint(function () { Z(w); });
                  }));
            } catch (e) {}
            try {
              w = H();
            } catch (e) {}
            function Y() {
              try {
                w = H();
                // The control can be constructed before the base layer is attached.
                var ids = S();
                if (!ids && /^\/(earth|countries|eez)(\/|$)/.test(location.pathname)) {
                  var raw = new URLSearchParams(location.search).get("v");
                  if (raw !== null) ids = raw.split("-");
                }
                var saved = "";
                try { saved = localStorage.getItem(f); } catch (_) {}
                marineOnly = ids ? ids.includes("60") && !ids.includes("37") : saved === "60";
                i.checked = marineOnly || (ids ? ids.includes("3") : saved === "1");
                syncMarineOption();
                var e = (function () {
                  try {
                    var e = S();
                    if (e) return e;
                  } catch (e) {}
                  return (function () {
                    try {
                      var e = String(localStorage.getItem(_) || "").trim();
                      return e
                        ? e
                            .split("-")
                            .map(function (e) {
                              return String(e).trim();
                            })
                            .filter(Boolean)
                        : [];
                    } catch (e) {}
                    return [];
                  })();
                })();
                try {
                  -1 !== e.indexOf("5") &&
                    -1 !== e.indexOf("6") &&
                    (e =
                      e.lastIndexOf("6") > e.lastIndexOf("5")
                        ? e.filter(function (e) {
                            return "5" !== e;
                          })
                        : e.filter(function (e) {
                            return "6" !== e;
                          }));
                } catch (e) {}
                (y && (y.checked = -1 !== e.indexOf("4")),
                  h && (h.checked = -1 !== e.indexOf("5")),
                  m && (m.checked = -1 !== e.indexOf("6")),
                  G(
                    (function (e) {
                      try {
                        var t = "";
                        e = e || [];
                        for (var r = 0; r < e.length; r++) {
                          var a = String(e[r] || "").trim();
                          "3" === a
                            ? (t = "eez")
                            : "4" === a
                              ? (t = "capitals")
                              : "5" === a
                                ? (t = "flags")
                                : "6" === a && (t = "coats");
                        }
                        return t;
                      } catch (e) {}
                      return "";
                    })(S() || e || []),
                  ),
                  Z(w, { skipUrl: !0 }));
              } catch (e) {}
            }
            try {
              t.on("baselayerchange", function () {
                setTimeout(Y, 0);
              });
            } catch (e) {}
            try {
              t.on("rmroute", function () {
                setTimeout(Y, 0);
              });
            } catch (e) {}
            try {
              window.addEventListener("popstate", function () {
                setTimeout(Y, 0);
              });
            } catch (e) {}
            try {
              Y();
            } catch (e) {}
            return r;
          },
        });
        try {
          new t().addTo(map);
          var earthLayersPanel = document.querySelector(".rm-countries-overlay-control"),
            mapsPanel = document.querySelector(".rm-maps-control"),
            mapsList = mapsPanel && mapsPanel.querySelector(".mm-control-layers-list");
          if (earthLayersPanel && mapsPanel && mapsList) {
            var earthLayersList = earthLayersPanel.querySelector(".mm-control-layers-list"),
              earthLayersToggle = earthLayersPanel.querySelector("a.mm-control-layers-toggle"),
              earthLayersMinimize = earthLayersPanel.querySelector(".rm-menu-minimize");
            earthLayersToggle && earthLayersToggle.remove();
            earthLayersMinimize && earthLayersMinimize.remove();
            earthLayersPanel.classList.add("rm-integrated-earth-layers", "mm-control-layers-expanded");
            earthLayersPanel.classList.remove("mm-control-layers-collapsed");
            earthLayersPanel.setAttribute("role", "group");
            earthLayersPanel.setAttribute("aria-label", "Earth layers");
            earthLayersList && (earthLayersList.style.display = "");
            mapsList.appendChild(earthLayersPanel);
            try {
              window.__rmSubcontrols = (window.__rmSubcontrols || []).filter(function (control) {
                return control !== earthLayersPanel;
              });
              earthLayersPanel.__rmSetCollapsed = function (collapsed) {
                mapsPanel.__rmSetCollapsed && mapsPanel.__rmSetCollapsed(!!collapsed);
              };
              earthLayersPanel.__rmIsCollapsed = function () {
                return !mapsPanel.__rmIsCollapsed || mapsPanel.__rmIsCollapsed();
              };
            } catch (_) {}
          }
        } catch (e) {}
      })(),
      (function () {
        var t = RMCore.Control.extend({
          options: { position: "bottomleft" },
          onAdd: function (t) {
            var r = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-country-codes-control");
            ((r.innerHTML =
              '<div class="mm-control-layers-list"><div class="mm-control-layers-overlays rm-moon-types"></div></div>'),
              RMCore.DomEvent.disableClickPropagation(r),
              RMCore.DomEvent.disableScrollPropagation(r));
            try {
              s(r);
            } catch (e) {}
            function a() {
              return "Moon" === d();
            }
            function n() {
              r.style.display = a() ? "" : "none";
            }
            var o = "rm_moon_v",
              i = {},
              y = {},
              h = [],
              m = !1,
              w = "",
              p = null,
              f = null,
              _ = "missions",
              v = null,
              g = null,
              b = "map",
              S = null,
              M = null;
            function k() {
              return "flags" === _ ? "flags" : "missions";
            }
            function E() {
              return "flags" === k() ? window.layer_moon_countries || null : window.layer_moon_types || null;
            }
            function C(e) {
              if ("flags" !== k()) return String(e || "");
              try {
                if ("function" == typeof window.rmMoonCountryLabel) return window.rmMoonCountryLabel(e);
              } catch (e) {}
              return String(e || "").toUpperCase();
            }
            function x(e) {
              if ("flags" === k()) return "markers/flags/" + re(String(e || "")) + ".png";
              var t = window && window.rmMoonTypeToIcon ? window.rmMoonTypeToIcon : null,
                r = t && t[e] ? t[e] : null;
              return r && r.svg ? "markers/" + re(r.svg) + ".svg" : "";
            }
            function T() {
              try {
                (v && v.classList.toggle("is-active", "missions" === _),
                  g && g.classList.toggle("is-active", "flags" === _));
              } catch (e) {}
            }
            function z() {
              try {
                (S && S.classList.toggle("is-active", "globe" !== b),
                  M && M.classList.toggle("is-active", "globe" === b));
              } catch (e) {}
            }
            function N(e) {
              try {
                ((b = "globe" === e ? "globe" : "map"),
                  (window.__rmMoonProjectionModeMemory = b),
                  localStorage.setItem("rm_moon_projection_v", b));
              } catch (e) {}
            }
            function P(e) {
              try {
                if (window.layer_moon_globe) return void (e && e(window.layer_moon_globe));
              } catch (e) {}
              try {
                if ("undefined" == typeof THREE && "function" == typeof window.rmLoadScriptOnce)
                  return void window.rmLoadScriptOnce(
                    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
                    function () {
                      P(e);
                    },
                  );
              } catch (e) {}
              try {
                if ("function" == typeof window.rmInit_moon_globe) return void (e && e(window.rmInit_moon_globe()));
              } catch (e) {}
              e && e(null);
            }
            function O(t, r, n) {
              try {
                var o = "globe" === t ? "globe" : "map",
                  i = "globe" === b ? "globe" : "map",
                  s = !(!(n = n || {}).restoreView || !a() || i === o);
                (s && c("moon:" + i), N(o), z());
                var y = window.__rmGroups && window.__rmGroups.moon ? window.__rmGroups.moon : null;
                if (!y) return;
                if (!a()) {
                  try {
                    window.layer_moon_globe &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_moon_globe) &&
                      y.removeLayer(window.layer_moon_globe);
                  } catch (e) {}
                  return;
                }
                if ("globe" === o) {
                  try {
                    window.layer_moon_map &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_moon_map) &&
                      y.removeLayer(window.layer_moon_map);
                  } catch (e) {}
                  try {
                    window.layer_moon &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_moon) &&
                      y.removeLayer(window.layer_moon);
                  } catch (e) {}
                  P(function (e) {
                    // Ignore a late library load after the user has left this projection.
                    if (!a() || b !== "globe" || !e) return;
                    try {
                      !y.addLayer || (y.hasLayer && y.hasLayer(e)) || y.addLayer(e);
                    } catch (e) {}
                    // The globe's onAdd owns deep-link restoration; do not start parallel retries.
                  });
                } else {
                  try {
                    window.layer_moon_globe &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_moon_globe) &&
                      y.removeLayer(window.layer_moon_globe);
                  } catch (e) {}
                  try {
                    !window.layer_moon_map ||
                      !y.addLayer ||
                      (y.hasLayer && y.hasLayer(window.layer_moon_map)) ||
                      y.addLayer(window.layer_moon_map);
                  } catch (e) {}
                  try {
                    !window.layer_moon ||
                      !y.addLayer ||
                      (y.hasLayer && y.hasLayer(window.layer_moon)) ||
                      y.addLayer(window.layer_moon);
                  } catch (e) {}
                }
                (!1 !== r &&
                  (function (t) {
                    try {
                      var r = new URLSearchParams(location.search || "");
                      "globe" === t ? r.set("g", "1") : r.delete("g");
                      var a = e(r);
                      history.replaceState(null, "", location.pathname + (a ? "?" + a : "") + (location.hash || ""));
                    } catch (e) {}
                  })(o),
                  s && l("moon:" + o));
              } catch (e) {}
            }
            function I(e, t) {
              try {
                t = t || {};
                if (t.writeUrl !== false) {
                  // User projection changes close the detail before adding the new scene.
                  if (window.rmCancelProjectionDetail) window.rmCancelProjectionDetail();
                  history.replaceState(null, "", "/moon" + location.search + (location.hash || ""));
                  var globe = window.layer_moon_globe;
                  if (globe && globe._closePopup) globe._closePopup();
                  if (typeof map !== "undefined" && map.closePopup) map.closePopup();
                  try { sessionStorage.removeItem("rm_space_globe_active:moon"); } catch (_) {}
                }
                var nativeFlatView=window.rmMoonFlatView&&window.rmMoonFlatView();
                if(e==='globe'&&nativeFlatView){window.__rmMoonFlatSavedView=nativeFlatView;map.removeLayer(window.layer_moon_2d);}
                else if(e!=='globe'&&window.__rmMoonFlatSavedView)window.__rmMoonFlatBoot=window.__rmMoonFlatSavedView;
                O("globe" === e ? "globe" : "map", !1 !== t.writeUrl, { restoreView: Boolean(t.restoreView) });
                if (t.writeUrl !== false /* completed projection */) {
                  if (window.rmCancelProjectionDetail) window.rmCancelProjectionDetail();
                  if (typeof map !== "undefined" && map.closePopup) map.closePopup();
                  var activeGlobe = window.layer_moon_globe;
                  if (activeGlobe && activeGlobe._closePopup) activeGlobe._closePopup();
                  history.replaceState(null, "", "/moon" + location.search + (location.hash || ""));
                }
              } catch (e) {}
            }
            function G(t, r) {
              try {
                r = r || {};
                var a = "flags",
                  n = _ !== a;
                if(n && !r.skipRebuild){
                  var memory=window.__rmMoonFilterSets||(window.__rmMoonFilterSets={});
                  var stateParams=new URLSearchParams(location.search||'');
                  memory[_]=stateParams.get('v')||'';
                  if(Object.prototype.hasOwnProperty.call(memory,a)){
                    rmSetPlanetMissionIds(stateParams, memory[a], false);
                    history.replaceState(null,'',location.pathname+'?'+stateParams.toString()+(location.hash||''));
                    r.fromUrl=true;
                  }
                }
                _ = a;
                try {
                  "undefined" != typeof window && (window.__rmMoonIconModeMemory = _);
                } catch (e) {}
                try {
                  var o = !1;
                  try {
                    o = "undefined" != typeof window && "Moon" === String(window.__rmLastBasemapName || "");
                  } catch (e) {}
                  if (o) {
                    var i = new URLSearchParams(location.search || "");
                    i.set("m", _);
                    var c = e(i);
                    history.replaceState(null, "", location.pathname + (c ? "?" + c : "") + (location.hash || ""));
                  }
                } catch (e) {}
                try {
                  q && ue();
                } catch (e) {}
                ("function" == typeof window.rmMoonSetIconMode && window.rmMoonSetIconMode(_), T());
                try {
                  window.layer_moon_globe && map.hasLayer(window.layer_moon_globe) &&
                    "function" == typeof window.layer_moon_globe.refreshMarkers &&
                    window.layer_moon_globe.refreshMarkers();
                } catch (e) {}
                n && !r.skipRebuild && ((w = ""), we() && _e(!!r.fromUrl));
              } catch (e) {}
            }
            try {
              var D = "";
              try {
                var j = new URLSearchParams(location.search || "");
                D = String(j.get("m") || "")
                  .trim()
                  .toLowerCase();
              } catch (e) {}
              if ("flags" === D || "missions" === D) _ = "flags";
              else {
                var B = "";
                try {
                  B = String(
                    "undefined" != typeof window && window.__rmMoonIconModeMemory ? window.__rmMoonIconModeMemory : "",
                  )
                    .trim()
                    .toLowerCase();
                } catch (e) {
                  B = "";
                }
                _ = "flags";
              }
            } catch (e) {}
            try {
              window.rmMoonIconMode = _;
              if (typeof window.rmMoonSetIconMode === "function") window.rmMoonSetIconMode(_);
            } catch (e) {}
            try {
              b = (function () {
                try {
                  var e = new URLSearchParams(location.search || ""),
                    t = String(e.get("g") || "")
                      .trim()
                      .toLowerCase(),
                    r = String(e.get("p") || "")
                      .trim()
                      .toLowerCase();
                  if ("1" === t || "globe" === t || "globe" === r) return "globe";
                } catch (e) {}
                return "map";
              })();
              N(b);
            } catch (e) {}
            var q = !1,
              A = null,
              V = [],
              R = null,
              H = 1959,
              F = 2025,
              Z = H,
              Y = F,
              K = null,
              J = null,
              W = null,
              X = null,
              $ = null,
              Q = null,
              ee = {},
              te = { missions: null, flags: null };
            function re(e) {
              return (e = String(null == e ? "" : e))
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
            }
            function ae(e) {
              try {
                var t = e && null != e.year && "" !== e.year ? parseInt(e.year, 10) : NaN;
                if (!isNaN(t)) return t;
                var r = e ? e.date : null,
                  a = r ? new Date(r) : null;
                if (a && !isNaN(a.getTime())) return a.getUTCFullYear ? a.getUTCFullYear() : a.getFullYear();
              } catch (e) {}
              return NaN;
            }
            var ne = null,
              oe = null;
            function ie(e) {
              try {
                if (!e || !e.getLatLng) return;
                var r = e.getLatLng();
                if (!r) return;
                var a = e && e.feature && e.feature.properties ? e.feature.properties : {},
                  n = re(String(null == a.name ? "" : a.name)),
                  o = ae(a),
                  i = n + (isNaN(o) ? "" : "<br>" + re(String(o)));
                ne =
                  ne ||
                  (function () {
                    var e = document.createElement("div");
                    e.className = "rm-moon-anim-float";
                    try {
                      var r = t && t.getContainer ? t.getContainer() : null;
                      r && r.appendChild(e);
                    } catch (e) {}
                    return e;
                  })();
                try {
                  var c = t && t.latLngToContainerPoint ? t.latLngToContainerPoint(r) : null;
                  if (!c) return;
                  try {
                    if (window.rmAnimGlobe && window.rmAnimGlobe.active("moon")) {
                      try {
                        ne && (ne.style.display = "none");
                      } catch (e1) {}
                      return;
                    }
                  } catch (e0) {}
                  ((ne.innerHTML = i),
                    (ne.style.left = Math.round(c.x) + "px"),
                    (ne.style.top = Math.round(c.y) + "px"),
                    (ne.style.display = "block"));
                } catch (e) {}
                try {
                  oe && clearTimeout(oe);
                } catch (e) {}
                oe = setTimeout(function () {
                  try {
                    ne && (ne.style.display = "none");
                  } catch (e) {}
                }, 3e3);
              } catch (e) {}
            }
            function ce(e) {
              try {
                (R = R || r.querySelector(".rm-moon-anim-btn")) && (R.textContent = e ? "Stop" : "Play");
              } catch (e) {}
              try {
                for (var t = 0; t < h.length; t++) h[t].disabled = !!e;
              } catch (e) {}
              try {
                K && K.classList.toggle("rm-disabled", !!e);
              } catch (e) {}
            }
            function le(e) {
              var t = "";
              try {
                t = String(e && null != e.type ? e.type : "").trim();
              } catch (e) {
                t = "";
              }
              if ("Volcano" === t || "Pole" === t) return !0;
              var r = ae(e);
              return !!isNaN(r) || (r >= Z && r <= Y);
            }
            function se() {
              try {
                if (!window.layer_mars_types) return;
                if (ee && Object.keys(ee).length) return;
                for (var e in ((ee = {}), window.layer_mars_types))
                  if (window.layer_mars_types.hasOwnProperty(e)) {
                    var t = window.layer_mars_types[e];
                    t &&
                      t.eachLayer &&
                      ((ee[e] = []),
                      t.eachLayer(function (t) {
                        ee[e].push(t);
                      }));
                  }
              } catch (e) {}
            }
            function ye() {
              try {
                if ((se(), !window.layer_mars_types)) return;
                var flatLayer = window.layer_mars_2d,
                  fastFlat = !!(flatLayer && flatLayer._container && map.hasLayer(flatLayer));
                if (!fastFlat) {
                  for (var e = 0; e < h.length; e++) {
                    var t = h[e].getAttribute("data-t");
                    if ("Volcano" !== t && "Pole" !== t) {
                      var r = window.layer_mars_types[t];
                      if (r)
                        for (var a = ee[t] || [], n = 0; n < a.length; n++) {
                          var o = a[n],
                            i = o && o.feature && o.feature.properties ? o.feature.properties : {},
                            c = le(i);
                          try {
                            c ? (r.hasLayer && r.hasLayer(o)) || r.addLayer(o) : r.removeLayer(o);
                          } catch (e) {}
                        }
                    }
                  }
                }
                window.__rmMarsGlobeYearRange = { from: Z, to: Y };
                if (fastFlat && window.rmPlanetFlatFiltersChanged) window.rmPlanetFlatFiltersChanged("mars");
                try {
                  window.layer_mars_globe && map.hasLayer(window.layer_mars_globe) &&
                    "function" == typeof window.layer_mars_globe.refreshMarkers &&
                    window.layer_mars_globe.refreshMarkers();
                } catch (e) {}
              } catch (e) {}
            }
            function de() {
              var e = [];
              try {
                for (var t = 0; t < h.length; t++) {
                  var r = h[t];
                  if (r && r.checked) {
                    var a = r.getAttribute("data-t");
                    if ("Volcano" !== a && "Pole" !== a) {
                      var n = window.layer_mars_types ? window.layer_mars_types[a] : null;
                      n &&
                        n.eachLayer &&
                        n.eachLayer(function (t) {
                          try {
                            var r = t && t.feature && t.feature.properties ? t.feature.properties : {};
                            if (!le(r)) return;
                            var a = r.date,
                              o = a ? new Date(a) : null;
                            if (!o || isNaN(o.getTime())) return;
                            e.push({ layer: t, parent: n, time: o.getTime() });
                          } catch (e) {}
                        });
                    }
                  }
                }
              } catch (e) {}
              return (
                e.sort(function (e, t) {
                  return e.time - t.time;
                }),
                e
              );
            }
            function ue() {
              try {
                A && (clearInterval(A), (A = null));
              } catch (e) {}
              try {
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.addLayer(t.layer);
                  } catch (e) {}
                }
              } catch (e) {}
              ((V = []), (q = !1), ce(!1), window.rmAnimGlobe && window.rmAnimGlobe.end("moon")), (function () { try { var t = window.__rmTlSaveY; t && null != t.k0 && ((Y = t.k0), (t.k0 = null), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })();
            }
            function he() {
              try {
                if (!isMars()) return;
                if (!fe()) return;
                if (!we()) return;
                if (q) return;
                if (!(V = de()).length) return;
                ((q = !0), ce(!0));
                try { (window.__rmTlSaveY = window.__rmTlSaveY || {}), (window.__rmTlSaveY.k0 = Y); } catch (e0) {}
                try {
                  window.rmAnimGlobe && window.rmAnimGlobe.begin("moon", Z);
                } catch (e0) {}
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.removeLayer(t.layer);
                  } catch (e) {}
                }
                var r = 0;
                try {
                  var a = V[0];
                  (a &&
                    a.parent &&
                    a.layer &&
                    (a.parent.addLayer(a.layer),
                    ie(a.layer),
                    window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("moon", Z, a.layer),
                      (function () { try { var p = a.layer && a.layer.feature && a.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })()),
                    (r = 1));
                } catch (e) {
                  r = 0;
                }
                A = setInterval(function () {
                  try {
                    if (!q) return;
                    if (r >= V.length) return void ue();
                    var e = V[r++];
                    e &&
                      e.parent &&
                      e.layer &&
                      (e.parent.addLayer(e.layer),
                      ie(e.layer),
                      window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("moon", Z, e.layer),
                      (function () { try { var p = e.layer && e.layer.feature && e.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })());
                  } catch (e) {
                    ue();
                  }
                }, 3e3);
              } catch (e) {}
            }
            try {
              var me = function (e) {
                try {
                  var t = e && e.target ? e.target : null;
                  if (!t) return;
                  for (3 === t.nodeType && (t = t.parentNode); t && t !== r;) {
                    if (t.classList && t.classList.contains("rm-moon-anim-btn")) {
                      (e.preventDefault(), e.stopPropagation(), q ? ue() : he());
                      break;
                    }
                    t = t.parentNode;
                  }
                } catch (e) {}
              };
              (r.addEventListener("click", me), r.addEventListener("touchend", me, { passive: !1 }));
            } catch (e) {}
            function ae(e) {
              try {
                var t = e && null != e.year && "" !== e.year ? parseInt(e.year, 10) : NaN;
                if (!isNaN(t)) return t;
                var r = e ? e.date : null,
                  a = r ? new Date(r) : null;
                if (a && !isNaN(a.getTime())) return a.getUTCFullYear ? a.getUTCFullYear() : a.getFullYear();
              } catch (e) {}
              return NaN;
            }
            function ie(e) {
              try {
                if (!e || !e.getLatLng) return;
                var r = e.getLatLng();
                if (!r) return;
                var a = e && e.feature && e.feature.properties ? e.feature.properties : {},
                  n = re(String(null == a.name ? "" : a.name)),
                  o = ae(a),
                  i = n + (isNaN(o) ? "" : "<br>" + re(String(o)));
                ne =
                  ne ||
                  (function () {
                    var e = document.createElement("div");
                    e.className = "rm-moon-anim-float";
                    try {
                      var r = t && t.getContainer ? t.getContainer() : null;
                      r && r.appendChild(e);
                    } catch (e) {}
                    return e;
                  })();
                try {
                  var c = t && t.latLngToContainerPoint ? t.latLngToContainerPoint(r) : null;
                  if (!c) return;
                  try {
                    if (window.rmAnimGlobe && window.rmAnimGlobe.active("moon")) {
                      try {
                        ne && (ne.style.display = "none");
                      } catch (e1) {}
                      return;
                    }
                  } catch (e0) {}
                  ((ne.innerHTML = i),
                    (ne.style.left = Math.round(c.x) + "px"),
                    (ne.style.top = Math.round(c.y) + "px"),
                    (ne.style.display = "block"));
                } catch (e) {}
                try {
                  oe && clearTimeout(oe);
                } catch (e) {}
                oe = setTimeout(function () {
                  try {
                    ne && (ne.style.display = "none");
                  } catch (e) {}
                }, 3e3);
              } catch (e) {}
            }
            function ce(e) {
              try {
                (R = R || r.querySelector(".rm-moon-anim-btn")) && (R.textContent = e ? "Stop" : "Play");
              } catch (e) {}
              try {
                for (var t = 0; t < h.length; t++) h[t].disabled = !!e;
              } catch (e) {}
              try {
                K && K.classList.toggle("rm-disabled", !!e);
              } catch (e) {}
            }
            function le(e) {
              var t = ae(e);
              return !!isNaN(t) || (t >= Z && t <= Y);
            }
            function se() {
              try {
                var e = E();
                if (!e) return;
                var t = k(),
                  r = te && te[t] ? te[t] : null;
                if (r && Object.keys(r).length) return void (ee = r);
                var a = {};
                for (var n in e)
                  if (e.hasOwnProperty(n)) {
                    var o = e[n];
                    o &&
                      o.eachLayer &&
                      ((a[n] = []),
                      o.eachLayer(function (e) {
                        a[n].push(e);
                      }));
                  }
                ((ee = a), te && (te[t] = a));
              } catch (e) {}
            }
            function ye() {
              try {
                se();
                var e = E();
                if (!e) return;
                var flatLayer = window.layer_moon_2d,
                  fastFlat = !!(flatLayer && flatLayer._container && map.hasLayer(flatLayer));
                if (!fastFlat) {
                  for (var t = 0; t < h.length; t++) {
                    var r = h[t].getAttribute("data-t"),
                      a = e[r];
                    if (a)
                      for (var n = ee[r] || [], o = 0; o < n.length; o++) {
                        var i = n[o],
                          c = i && i.feature && i.feature.properties ? i.feature.properties : {},
                          l = le(c);
                        try {
                          l ? (a.hasLayer && a.hasLayer(i)) || a.addLayer(i) : a.removeLayer(i);
                        } catch (e) {}
                      }
                  }
                }
                window.__rmMoonGlobeYearRange = { from: Z, to: Y };
                if (fastFlat && window.rmPlanetFlatFiltersChanged) window.rmPlanetFlatFiltersChanged("moon");
              } catch (e) {}
            }
            function de() {
              var e = [];
              try {
                for (var t = 0; t < h.length; t++) {
                  var r = h[t];
                  if (r && r.checked) {
                    var a = r.getAttribute("data-t"),
                      n = E(),
                      o = n ? n[a] : null;
                    o &&
                      o.eachLayer &&
                      o.eachLayer(function (t) {
                        try {
                          var r = t && t.feature && t.feature.properties ? t.feature.properties : {};
                          if (!le(r)) return;
                          var a = r.date,
                            n = a ? new Date(a) : null;
                          if (!n || isNaN(n.getTime())) return;
                          e.push({ layer: t, parent: o, time: n.getTime() });
                        } catch (e) {}
                      });
                  }
                }
              } catch (e) {}
              return (
                e.sort(function (e, t) {
                  return e.time - t.time;
                }),
                e
              );
            }
            function ue() {
              try {
                A && (clearInterval(A), (A = null));
              } catch (e) {}
              try {
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.addLayer(t.layer);
                  } catch (e) {}
                }
              } catch (e) {}
              ((V = []), (q = !1), ce(!1), window.rmAnimGlobe && window.rmAnimGlobe.end("moon")), (function () { try { var t = window.__rmTlSaveY; t && null != t.k1 && ((Y = t.k1), (t.k1 = null), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })();
            }
            function he() {
              try {
                if (!a()) return;
                if (!fe()) return;
                if (!we()) return;
                if (q) return;
                if (!(V = de()).length) return;
                ((q = !0), ce(!0));
                try { (window.__rmTlSaveY = window.__rmTlSaveY || {}), (window.__rmTlSaveY.k1 = Y); } catch (e0) {}
                try {
                  window.rmAnimGlobe && window.rmAnimGlobe.begin("moon", Z);
                } catch (e0) {}
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.removeLayer(t.layer);
                  } catch (e) {}
                }
                var r = 0;
                try {
                  var n = V[0];
                  (n &&
                    n.parent &&
                    n.layer &&
                    (n.parent.addLayer(n.layer),
                    ie(n.layer),
                    window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("moon", Z, n.layer),
                      (function () { try { var p = n.layer && n.layer.feature && n.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })()),
                    (r = 1));
                } catch (e) {
                  r = 0;
                }
                A = setInterval(function () {
                  try {
                    if (!q) return;
                    if (r >= V.length) return void ue();
                    var e = V[r++];
                    e &&
                      e.parent &&
                      e.layer &&
                      (e.parent.addLayer(e.layer),
                      ie(e.layer),
                      window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("moon", Z, e.layer),
                      (function () { try { var p = e.layer && e.layer.feature && e.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c1 && window.__rmTlRedraw.c1()); } catch (e0) {} })());
                  } catch (e) {
                    ue();
                  }
                }, 3e3);
              } catch (e) {}
            }
            ((ne = null), (oe = null));
            try {
              ((me = function (e) {
                try {
                  var t = e && e.target ? e.target : null;
                  if (!t) return;
                  for (3 === t.nodeType && (t = t.parentNode); t && t !== r;) {
                    if (t.classList && t.classList.contains("rm-moon-anim-btn")) {
                      (e.preventDefault(), e.stopPropagation(), q ? ue() : he());
                      break;
                    }
                    t = t.parentNode;
                  }
                } catch (e) {}
              }),
                r.addEventListener("click", me),
                r.addEventListener("touchend", me, { passive: !1 }));
            } catch (e) {}
            function we() {
              try {
                var e = "flags" === k() ? window.rmMoonCountryOrder || [] : window.rmMoonTypeOrder || [],
                  t = E();
                if (!e || !e.length || !t) return !1;
                var a = r.querySelector(".rm-moon-types");
                if (!a) return !1;
                if (!m) {
                  a.innerHTML = "";
                  try {
                    var n = document.createElement("div");
                    ((n.className = "rm-moon-toprow"),
                      (n.innerHTML =
                        '<label class="rm-moon-silence-row"><input type="checkbox" class="mm-control-layers-selector rm-moon-silence-cb" title="Show or hide all markers" aria-label="All markers" checked><span class="rm-lbl">All</span></label><div class="rm-moon-mode rm-moon-projection-mode" role="tablist" aria-label="Moon projection"><button type="button" class="rm-moon-mode-btn is-active" data-projection="map" title="Map view" aria-label="Map view"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button><button type="button" class="rm-moon-mode-btn" data-projection="globe" title="Globe view" aria-label="Globe view"><span class="rm-countries-mode-icon rm-countries-mode-icon-globe" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button></div>'),
                      a.appendChild(n),
                      (f = n.querySelector(".rm-moon-silence-cb")),
                      (S = n.querySelector('[data-projection="map"]')),
                      (M = n.querySelector('[data-projection="globe"]')),
                      (v = n.querySelector('[data-mode="missions"]')),
                      (g = n.querySelector('[data-mode="flags"]')),
                      S &&
                        S.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), I("map", { restoreView: !0 }));
                        }),
                      M &&
                        M.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), I("globe", { restoreView: !0 }));
                        }),
                      v &&
                        v.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), G("missions"));
                        }),
                      g &&
                        g.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), G("flags"));
                        }),
                      z(),
                      T());
                  } catch (ee) {}
                  function o(e) {
                    return ((e = parseInt(e, 10)), isNaN(e) && (e = H), e < H && (e = H), e > F && (e = F), e);
                  }
                  function c() {
                    try {
                      return K.querySelector(".rm-moon-tl").getBoundingClientRect();
                    } catch (e) {
                      return null;
                    }
                  }
                  function l(e, t) {
                    if (!(t = t || c())) return 0;
                    var r = Math.max(1, t.width),
                      a = (o(e) - H) / (F - H);
                    return Math.round(a * r);
                  }
                  function s(e) {
                    try {
                      if (!$) return;
                      var t = c();
                      if (!t) return;
                      var r = "to" === e ? Y : Z;
                      $.textContent = String(r);
                      var a = l(r, t);
                      (($.style.left = a + "px"), ($.style.display = "block"));
                    } catch (e) {}
                  }
                  function d() {
                    try {
                      $ && ($.style.display = "none");
                    } catch (e) {}
                  }
                  function u() {
                    if (K && !K.__rmYearRestored) {
                      K.__rmYearRestored=true;
                      var yearParams=new URLSearchParams(location.search||'');
                      var savedFrom=Number(yearParams.get('yf')),savedTo=Number(yearParams.get('yt'));
                      if(yearParams.has('yf')&&isFinite(savedFrom))Z=Math.max(H,Math.min(F,savedFrom));
                      if(yearParams.has('yt')&&isFinite(savedTo))Y=Math.max(Z,Math.min(F,savedTo));
                      requestAnimationFrame(function(){ye();});
                    }
                    if (K) {
                      K.__rmSetYear = function(handle,value) {
                        value=Math.max(H,Math.min(F,parseInt(value,10)));
                        if(handle==='from'){Z=value;if(Z>Y)Y=Z;}else{Y=value;if(Y<Z)Z=Y;}
                        u(); ye();
                      };
                      if(window.rmSpaceTimelineUpdate)window.rmSpaceTimelineUpdate(K,H,F,Z,Y);
                      if(window.rmPersistSpaceYears)window.rmPersistSpaceYears(H,F,Z,Y);window.__rmMoonGlobeYearRange={from:Z,to:Y};window.rmPlanetFlatFiltersChanged&&window.rmPlanetFlatFiltersChanged("moon");
                    }

                    try {
                      var e = c();
                      if (!e) return;
                      var t = l(Z, e),
                        r = l(Y, e);
                      if (r < t) {
                        var a = t;
                        ((t = r), (r = a));
                      }
                      (W && (W.style.left = t + "px"),
                        X && (X.style.left = r + "px"),
                        J && ((J.style.left = t + "px"), J.style.setProperty("width", Math.max(0, r - t) + "px", "important")));
                      try {
                        for (var n = K.querySelectorAll(".rm-moon-tl-ticks i"), o = 0; o < n.length; o++) {
                          var i = l(parseInt(n[o].getAttribute("data-y"), 10), e);
                          n[o].style.left = i + "px";
                        }
                      } catch (e) {}
                    } catch (e) {}
                  }
                  function RMCore(e) {
                    try {
                      if (!Q) return;
                      var t = c();
                      if (!t) return;
                      var r = (function (e, t) {
                        if (!(t = t || c())) return 0;
                        var r = 0;
                        try {
                          r = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
                        } catch (e) {
                          r = 0;
                        }
                        return r - t.left;
                      })(e, t);
                      ((a = Q),
                        (n = (function (e, t) {
                          if (!(t = t || c())) return H;
                          var r = e / Math.max(1, t.width);
                          return (r < 0 && (r = 0), r > 1 && (r = 1), o(Math.round(H + r * (F - H))));
                        })(r, t)),
                        (n = o(n)),
                        "from" === a ? (Z = n) > Y && (Y = Z) : (Y = n) < Z && (Z = Y),
                        u(),
                        s(a),
                        ye(),
                        e.preventDefault(),
                        e.stopPropagation());
                    } catch (e) {}
                    var a, n;
                  }
                  function b() {
                    try {
                      ((Q = null), d());
                    } catch (e) {}
                  }
                  function N(e, t) {
                    try {
                      if (K && K.classList.contains("rm-disabled")) return;
                      ((Q = e), s(e), RMCore(t), t.preventDefault(), t.stopPropagation());
                    } catch (e) {}
                  }
                  function P(e, t) {
                    e &&
                      (e.addEventListener("mousedown", function (e) {
                        N(t, e);
                      }),
                      e.addEventListener(
                        "touchstart",
                        function (e) {
                          N(t, e);
                        },
                        { passive: !1 },
                      ),
                      e.addEventListener("mouseenter", function () {
                        Q || s(t);
                      }),
                      e.addEventListener("mouseleave", function () {
                        Q || d();
                      }));
                  }
                  (((p = document.createElement("div")).className = "rm-moon-filter-rows"),
                    a.appendChild(p),
                    ((K = document.createElement("div")).className = "rm-moon-timeline"),
                    (K.innerHTML =
                      '<div class="rm-moon-tl"><div class="rm-moon-tl-track"></div><div class="rm-moon-tl-range"></div><div class="rm-moon-tl-ticks"></div><div class="rm-moon-tl-h rm-moon-tl-h-from" data-h="from"></div><div class="rm-moon-tl-h rm-moon-tl-h-to" data-h="to"></div><div class="rm-moon-tl-tip"></div></div>'),
                    a.appendChild(K),
                    K.querySelector(".rm-moon-tl-track"),
                    (J = K.querySelector(".rm-moon-tl-range")),
                    (W = K.querySelector(".rm-moon-tl-h-from")),
                    (X = K.querySelector(".rm-moon-tl-h-to")),
                    ($ = K.querySelector(".rm-moon-tl-tip")),
                    (function () {
                      try {
                        var e = K.querySelector(".rm-moon-tl-ticks");
                        if (!e) return;
                        for (var t = "", r = 1960; r <= 2020; r += 10) t += '<i data-y="' + r + '"></i>';
                        e.innerHTML = t;
                      } catch (e) {}
                    })(),
                    P(W, "from"),
                    P(X, "to"),
                    document.addEventListener("mousemove", RMCore),
                    document.addEventListener("touchmove", RMCore, { passive: !1 }),
                    document.addEventListener("mouseup", b),
                    document.addEventListener("touchend", b));
                  try {
                    "function" == typeof window.rmOnResize
                      ? window.rmOnResize(u)
                      : window.addEventListener("resize", function () {
                          try {
                            u();
                          } catch (e) {}
                        });
                  } catch (te) {}
                  ((Z = H), (Y = F), u());
                  try { ((window.__rmTlRedraw = window.__rmTlRedraw || {}), (window.__rmTlRedraw.c1 = u)); } catch (e) {}
                  var O = document.createElement("div");
                  ((O.className = "rm-moon-anim-wrap"),
                    (O.innerHTML = '<button type="button" class="rm-moon-anim-btn">Play</button>'),
                    a.appendChild(O));
                  try {
                    !(function () {
                      var e = O.querySelector(".rm-moon-anim-btn");
                      if (e) {
                        var t = function (e) {
                          try {
                            (e && (e.preventDefault(), e.stopPropagation()), q ? ue() : he());
                          } catch (e) {}
                        };
                        (e.addEventListener("click", t), e.addEventListener("touchend", t, { passive: !1 }));
                      }
                    })();
                  } catch (ae) {}
                  try {
                    f &&
                      f.addEventListener("change", function () {
                        !(function (e) {
                          try {
                            if (((e = !!e), !fe())) return;
                            if (!we()) return;
                            if (!h || !h.length) return;
                            for (var t = 0; t < h.length; t++) h[t].checked = e;
                            try {
                              _e(!1);
                            } catch (e) {}
                            try {
                              f && (f.checked = e);
                            } catch (e) {}
                          } catch (e) {}
                        })(!(!f || !f.checked));
                      });
                  } catch (ne) {}
                  m = !0;
                }
                if (!p) return !1;
                if (w !== k()) {
                  ((p.innerHTML = ""), (i = {}), (y = {}), (h = []));
                  for (var D = 0; D < e.length; D++) {
                    var j = String(e[D] || "").trim();
                    if (j && t[j]) {
                      var B = String(D + 1);
                      ((i[j] = B), (y[B] = j));
                      var U = document.createElement("label"),
                        A = x(j),
                        V = A ? '<img class="rm-sub-ico-img" src="' + A + '" alt="">' : "";
                      ((U.innerHTML =
                        '<input type="checkbox" class="mm-control-layers-selector rm-moon-type-cb" data-t="' +
                        re(j) +
                        '" checked><span class="rm-lbl">' +
                        V +
                        re(C(j)) +
                        "</span>"),
                        p.appendChild(U));
                    }
                  }
                  h = r.querySelectorAll(".rm-moon-type-cb");
                  try {
                    for (var R = 0; R < h.length; R++)
                      h[R].addEventListener("change", function () {
                        _e(!1);
                        try {
                          pe();
                        } catch (e) {}
                      });
                  } catch (oe) {}
                  w = k();
                }
                try {
                  G(_, { skipRebuild: !0 });
                } catch (ie) {}
                return !0;
              } catch (ce) {
                return !1;
              }
            }
            function pe() {
              try {
                if (!f) return;
                if (!h || !h.length) return ((f.checked = !1), void (f.indeterminate = !1));
                for (var e = !0, t = 0; t < h.length; t++) !h[t].checked && (e = !1);
                ((f.indeterminate = !1), (f.checked = e));
              } catch (e) {}
            }
            function fe() {
              return !!(
                window.layer_moon &&
                window.layer_moon_types &&
                window.rmMoonTypeOrder &&
                window.layer_moon_countries &&
                window.rmMoonCountryOrder
              );
            }
            function _e(t) {
              try {
                if ((n(), !a())) return;
                if (!fe())
                  return void setTimeout(function () {
                    _e(t);
                  }, 200);
                if (!we())
                  return void setTimeout(function () {
                    _e(t);
                  }, 200);
                try {
                  O(b, !1);
                } catch (e) {}
                if (t)
                  for (
                    var r = (function () {
                        try {
                          var e = new URLSearchParams(location.search || ""),
                            t = moonEntrySelection && !moonEntrySelection.applied
                              ? moonEntrySelection.ids
                              : u("moon") ? String(e.get("v") || "").split("-").filter(function(id){return id !== "53" && id !== "56";}).join("-") : "";
                          if (!t) {
                            // No URL selection means All, including a fresh anonymous visit.
                            for (var a = [], n = 0; n < h.length; n++) {
                              var c = h[n].getAttribute("data-t");
                              i[c] && a.push(i[c]);
                            }
                            return a.length ? a : [];
                          }
                          for (
                            var l = t
                                .split("-")
                                .map(function (e) {
                                  return String(e || "").trim();
                                })
                                .filter(Boolean),
                              s = {},
                              d = 0;
                            d < l.length;
                            d++
                          )
                            y[l[d]] && (s[l[d]] = 1);
                          var m = [];
                          for (var w in s) s[w] && m.push(w);
                          return m;
                        } catch (e) {
                          return [];
                        }
                      })(),
                      c = 0;
                    c < h.length;
                    c++
                  ) {
                    var l = h[c],
                      s = l.getAttribute("data-t"),
                      d = i[s] || "";
                    l.checked = -1 !== r.indexOf(d);
                  }
                // Add selected feature handles directly so the native flat map can
                // reliably test each marker with map.hasLayer(), in both map modes.
                var m = window.layer_moon, w = E(),
                  flatLayer = window.layer_moon_2d,
                  fastFlat = !!(flatLayer && flatLayer._container && map.hasLayer(flatLayer));
                if (!fastFlat) {
                  m.clearLayers();
                  for (var p = 0; p < h.length; p++) {
                    var f = h[p],
                      _ = f.getAttribute("data-t"),
                      v = w ? w[_] : null;
                    if (v && f.checked && v.eachLayer)
                      try {
                        v.eachLayer(function (featureLayer) { m.addLayer(featureLayer); });
                      } catch (e) {}
                  }
                }
                ye();
                try {
                  pe();
                } catch (e) {}
                try {
                  O(b, !1);
                } catch (e) {}
                for (var g = [], RMCore = {}, S = 0; S < h.length; S++) {
                  var M = h[S],
                    k = M.getAttribute("data-t");
                  if (((RMCore[k] = !!M.checked), M.checked)) {
                    var C = i[k];
                    C && g.push(C);
                  }
                }
                try {
                  window.__rmMoonGlobeVisibleKeys = RMCore;
                  window.rmPlanetFlatFiltersChanged && window.rmPlanetFlatFiltersChanged("moon");
                  moonFilterSelectionByMode[k()] = g.length ? g.join("-") : "0";
                  if (moonEntrySelection) moonEntrySelection.applied = true;
                } catch (e) {}
                try {
                  window.__rmMoonGlobeYearRange = { from: Z, to: Y };
                } catch (e) {}
                try {
                  window.layer_moon_globe && map.hasLayer(window.layer_moon_globe) &&
                    "function" == typeof window.layer_moon_globe.refreshMarkers &&
                    window.layer_moon_globe.refreshMarkers();
                } catch (e) {}
                (!(function (e) {
                  try {
                    localStorage.setItem(o, JSON.stringify({ ids: e || [] }));
                  } catch (e) {}
                })(g),
                  (function (t) {
                    try {
                      var r = new URLSearchParams(location.search || ""),
                        a = (t || [])
                          .map(function (e) {
                            return String(e || "").trim();
                          })
                          .filter(Boolean)
                          .join("-");
                      rmSetPlanetMissionIds(r, a, true);
                      var n = e(r);
                      history.replaceState(null, "", location.pathname + (n ? "?" + n : "") + (location.hash || ""));
                    } catch (e) {}
                  })(g));
              } catch (e) {}
            }
            try {
              t.on("baselayerchange", function (event) {
                if (a()) {
                  // Earth overlay IDs must never initialize Moon mission filters.
                  if (event && event.previousName && event.previousName !== "Moon") {
                    moonEntrySelection = {
                      ids: Object.prototype.hasOwnProperty.call(moonFilterSelectionByMode, k())
                        ? moonFilterSelectionByMode[k()] : "",
                      applied: false,
                    };
                  }
                  setTimeout(function () {
                    _e(!0);
                  }, 0);
                } else {
                  try {
                    q && ue();
                  } catch (e) {}
                  try {
                    "Moon" === String((window && window.__rmPrevBasemapName) || "") &&
                      (function () {
                        try {
                          if(!/^\/moon(\/|$)/.test(location.pathname))return;
                          var t = new URLSearchParams(location.search || "");
                          if (!t.has("v")) return;
                          rmSetPlanetMissionIds(t, '', false);
                          var r = e(t);
                          history.replaceState(
                            null,
                            "",
                            location.pathname + (r ? "?" + r : "") + (location.hash || ""),
                          );
                        } catch (e) {}
                      })();
                  } catch (e) {}
                  try {
                    t.removeLayer(window.CartoDB_PositronOnlyLabels);
                  } catch (e) {}
                  n();
                }
              });
            } catch (e) {}
            try {
              _e(!0);
            } catch (e) {}
            return r;
          },
        });
        try {
          new t().addTo(map);
        } catch (e) {}
      })(),
      (function () {
        var t = RMCore.Control.extend({
          options: { position: "bottomleft" },
          onAdd: function (t) {
            var r = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-mars-type-control");
            ((r.innerHTML =
              '<div class="mm-control-layers-list"><div class="mm-control-layers-overlays rm-mars-types"></div></div>'),
              RMCore.DomEvent.disableClickPropagation(r),
              RMCore.DomEvent.disableScrollPropagation(r));
            try {
              s(r);
            } catch (e) {}
            function a() {
              return "Mars" === d();
            }
            function n() {
              r.style.display = a() ? "" : "none";
            }
            var o = "rm_mars_v",
              i = {},
              y = {},
              h = [],
              m = !1,
              w = "",
              p = null,
              f = null,
              _ = "missions",
              v = null,
              g = null,
              b = "map",
              S = null,
              M = null;
            function k() {
              return "flags" === _ ? "flags" : "missions";
            }
            function E() {
              if ("flags" !== k()) return window.layer_mars_types || null;
              var groups = Object.assign({}, window.layer_mars_countries || {});
              ["Volcano", "Pole"].forEach(function (key) {
                if (window.layer_mars_types && window.layer_mars_types[key]) groups[key] = window.layer_mars_types[key];
              });
              return groups;
            }
            function C(e) {
              if ("flags" !== k() || e === "Volcano" || e === "Pole") return String(e || "");
              try {
                if ("function" == typeof window.rmMarsCountryLabel) return window.rmMarsCountryLabel(e);
              } catch (e) {}
              return String(e || "").toUpperCase();
            }
            function x(e) {
              if ("flags" === k() && e !== "Volcano" && e !== "Pole") return "markers/flags/" + he(String(e || "")) + ".png";
              var t = window && window.rmMarsTypeToIcon ? window.rmMarsTypeToIcon : null,
                r = t && t[e] ? t[e] : null;
              return r && r.svg ? "markers/" + he(r.svg) + ".svg" : "";
            }
            function T() {
              try {
                (v && v.classList.toggle("is-active", "missions" === _),
                  g && g.classList.toggle("is-active", "flags" === _));
              } catch (e) {}
            }
            function z() {
              try {
                (S && S.classList.toggle("is-active", "globe" !== b),
                  M && M.classList.toggle("is-active", "globe" === b));
              } catch (e) {}
            }
            function N(e) {
              try {
                ((b = "globe" === e ? "globe" : "map"),
                  (window.__rmMarsProjectionModeMemory = b),
                  localStorage.setItem("rm_mars_projection_v", b));
              } catch (e) {}
            }
            function P(e) {
              try {
                if (window.layer_mars_globe) return void (e && e(window.layer_mars_globe));
              } catch (e) {}
              try {
                if ("undefined" == typeof THREE && "function" == typeof window.rmLoadScriptOnce)
                  return void window.rmLoadScriptOnce(
                    "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
                    function () {
                      P(e);
                    },
                  );
              } catch (e) {}
              try {
                if ("function" == typeof window.rmInit_mars_globe) return void (e && e(window.rmInit_mars_globe()));
              } catch (e) {}
              e && e(null);
            }
            function O(t, r, n) {
              try {
                var o = "globe" === t ? "globe" : "map",
                  i = "globe" === b ? "globe" : "map",
                  s = !(!(n = n || {}).restoreView || !a() || i === o);
                (s && c("mars:" + i), N(o), z());
                var y = window.__rmGroups && window.__rmGroups.mars ? window.__rmGroups.mars : null;
                if (!y) return;
                if (!a()) {
                  try {
                    window.layer_mars_globe &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_mars_globe) &&
                      y.removeLayer(window.layer_mars_globe);
                  } catch (e) {}
                  return;
                }
                if ("globe" === o) {
                  try {
                    window.layer_mars_map &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_mars_map) &&
                      y.removeLayer(window.layer_mars_map);
                  } catch (e) {}
                  try {
                    window.layer_mars &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_mars) &&
                      y.removeLayer(window.layer_mars);
                  } catch (e) {}
                  P(function (e) {
                    // Ignore a late library load after the user has left this projection.
                    if (!a() || b !== "globe" || !e) return;
                    try {
                      !y.addLayer || (y.hasLayer && y.hasLayer(e)) || y.addLayer(e);
                    } catch (e) {}
                    // The globe's onAdd owns deep-link restoration; do not start parallel retries.
                  });
                } else {
                  try {
                    window.layer_mars_globe &&
                      y.hasLayer &&
                      y.hasLayer(window.layer_mars_globe) &&
                      y.removeLayer(window.layer_mars_globe);
                  } catch (e) {}
                  try {
                    !window.layer_mars_map ||
                      !y.addLayer ||
                      (y.hasLayer && y.hasLayer(window.layer_mars_map)) ||
                      y.addLayer(window.layer_mars_map);
                  } catch (e) {}
                  try {
                    !window.layer_mars ||
                      !y.addLayer ||
                      (y.hasLayer && y.hasLayer(window.layer_mars)) ||
                      y.addLayer(window.layer_mars);
                  } catch (e) {}
                }
                (!1 !== r &&
                  (function (t) {
                    try {
                      var r = new URLSearchParams(location.search || "");
                      "globe" === t ? r.set("g", "1") : r.delete("g");
                      var a = e(r);
                      history.replaceState(null, "", location.pathname + (a ? "?" + a : "") + (location.hash || ""));
                    } catch (e) {}
                  })(o),
                  s && l("mars:" + o));
              } catch (e) {}
            }
            function I(e, t) {
              try {
                t = t || {};
                if (t.writeUrl !== false) {
                  // User projection changes close the detail before adding the new scene.
                  if (window.rmCancelProjectionDetail) window.rmCancelProjectionDetail();
                  history.replaceState(null, "", "/mars" + location.search + (location.hash || ""));
                  var globe = window.layer_mars_globe;
                  if (globe && globe._closePopup) globe._closePopup();
                  if (typeof map !== "undefined" && map.closePopup) map.closePopup();
                  try { sessionStorage.removeItem("rm_space_globe_active:mars"); } catch (_) {}
                }
                var nativeFlatView=window.rmMarsFlatView&&window.rmMarsFlatView();
                if(e==='globe'&&nativeFlatView){window.__rmMarsFlatSavedView=nativeFlatView;map.removeLayer(window.layer_mars_2d);}
                else if(e!=='globe'&&window.__rmMarsFlatSavedView)window.__rmMarsFlatBoot=window.__rmMarsFlatSavedView;
                O("globe" === e ? "globe" : "map", !1 !== t.writeUrl, { restoreView: Boolean(t.restoreView) });
                if (t.writeUrl !== false /* completed projection */) {
                  if (window.rmCancelProjectionDetail) window.rmCancelProjectionDetail();
                  if (typeof map !== "undefined" && map.closePopup) map.closePopup();
                  var activeGlobe = window.layer_mars_globe;
                  if (activeGlobe && activeGlobe._closePopup) activeGlobe._closePopup();
                  history.replaceState(null, "", "/mars" + location.search + (location.hash || ""));
                }
              } catch (e) {}
            }
            function G(t, r) {
              try {
                r = r || {};
                var a = "flags",
                  n = _ !== a;
                _ = a;
                try {
                  "undefined" != typeof window && (window.__rmMarsIconModeMemory = _);
                } catch (e) {}
                try {
                  var o = !1;
                  try {
                    o = "undefined" != typeof window && "Mars" === String(window.__rmLastBasemapName || "");
                  } catch (e) {}
                  if (o) {
                    var i = new URLSearchParams(location.search || "");
                    i.set("m", _);
                    var c = e(i);
                    history.replaceState(null, "", location.pathname + (c ? "?" + c : "") + (location.hash || ""));
                  }
                } catch (e) {}
                try {
                  q && ye();
                } catch (e) {}
                ("function" == typeof window.rmMarsSetIconMode && window.rmMarsSetIconMode(_),
                  T(),
                  n && !r.skipRebuild && ((w = ""), me() && fe(!!r.fromUrl)));
              } catch (e) {}
            }
            try {
              var D = "";
              try {
                var j = new URLSearchParams(location.search || "");
                D = String(j.get("m") || "")
                  .trim()
                  .toLowerCase();
              } catch (e) {}
              if ("flags" === D || "missions" === D) _ = "flags";
              else {
                var B = "";
                try {
                  B = String(
                    "undefined" != typeof window && window.__rmMarsIconModeMemory ? window.__rmMarsIconModeMemory : "",
                  )
                    .trim()
                    .toLowerCase();
                } catch (e) {
                  B = "";
                }
                _ = "flags";
              }
            } catch (e) {}
            try {
              window.rmMarsIconMode = _;
            } catch (e) {}
            try {
              b = (function () {
                try {
                  var e = new URLSearchParams(location.search || ""),
                    t = String(e.get("g") || "")
                      .trim()
                      .toLowerCase(),
                    r = String(e.get("p") || "")
                      .trim()
                      .toLowerCase();
                  if ("1" === t || "globe" === t || "globe" === r) return "globe";
                } catch (e) {}
                return "map";
              })();
              N(b);
            } catch (e) {}
            var q = !1,
              A = null,
              V = [],
              R = null,
              H = 1960,
              F = 2025,
              Z = H,
              Y = F,
              K = !1,
              J = null,
              W = null,
              X = null,
              $ = null,
              Q = null,
              ee = null,
              te = {},
              re = { missions: null, flags: null };
            function ae(e) {
              try {
                var t = e && null != e.year && "" !== e.year ? parseInt(e.year, 10) : NaN;
                if (!isNaN(t)) return t;
                var r = e ? e.date : null,
                  a = r ? new Date(r) : null;
                if (a && !isNaN(a.getTime())) return a.getUTCFullYear ? a.getUTCFullYear() : a.getFullYear();
              } catch (e) {}
              return NaN;
            }
            var ne = null,
              oe = null;
            function ie(e) {
              try {
                if (!e || !e.getLatLng) return;
                var r = e.getLatLng();
                if (!r) return;
                var a = e && e.feature && e.feature.properties ? e.feature.properties : {},
                  n = he(String(null == a.name ? "" : a.name)),
                  o = ae(a),
                  i = n + (isNaN(o) ? "" : "<br>" + he(String(o)));
                ne =
                  ne ||
                  (function () {
                    var e = document.createElement("div");
                    e.className = "rm-moon-anim-float";
                    try {
                      var r = t && t.getContainer ? t.getContainer() : null;
                      r && r.appendChild(e);
                    } catch (e) {}
                    return e;
                  })();
                try {
                  var c = t && t.latLngToContainerPoint ? t.latLngToContainerPoint(r) : null;
                  if (!c) return;
                  try {
                    if (window.rmAnimGlobe && window.rmAnimGlobe.active("mars")) {
                      try {
                        ne && (ne.style.display = "none");
                      } catch (e1) {}
                      return;
                    }
                  } catch (e0) {}
                  ((ne.innerHTML = i),
                    (ne.style.left = Math.round(c.x) + "px"),
                    (ne.style.top = Math.round(c.y) + "px"),
                    (ne.style.display = "block"));
                } catch (e) {}
                try {
                  oe && clearTimeout(oe);
                } catch (e) {}
                oe = setTimeout(function () {
                  try {
                    ne && (ne.style.display = "none");
                  } catch (e) {}
                }, 3e3);
              } catch (e) {}
            }
            function ce(e) {
              try {
                (R = R || r.querySelector(".rm-moon-anim-btn")) && (R.textContent = e ? "Stop" : "Play");
              } catch (e) {}
              try {
                for (var t = 0; t < h.length; t++) h[t].disabled = !!e;
              } catch (e) {}
              try {
                J && J.classList.toggle("rm-disabled", !!e);
              } catch (e) {}
            }
            function le(e) {
              var t = String(null != (e && e.type) ? e.type : "").trim();
              if ("Volcano" === t || "Pole" === t) return !0;
              var r = ae(e);
              return !!isNaN(r) || (r >= Z && r <= Y);
            }
            function se() {
              try {
                !(function () {
                  try {
                    var e = E();
                    if (!e) return;
                    var t = k(),
                      r = re && re[t] ? re[t] : null;
                    if (r && Object.keys(r).length) return void (te = r);
                    var a = {};
                    for (var n in e)
                      if (e.hasOwnProperty(n)) {
                        var o = e[n];
                        o &&
                          o.eachLayer &&
                          ((a[n] = []),
                          o.eachLayer(function (e) {
                            a[n].push(e);
                          }));
                      }
                    ((te = a), re && (re[t] = a));
                  } catch (e) {}
                })();
                var e = E();
                if (!e) return;
                for (var t = 0; t < h.length; t++) {
                  var r = h[t].getAttribute("data-t");
                  if ("flags" === k() || ("Volcano" !== r && "Pole" !== r)) {
                    var a = e[r];
                    if (a)
                      for (var n = te[r] || [], o = 0; o < n.length; o++) {
                        var i = n[o],
                          c = le(i && i.feature && i.feature.properties ? i.feature.properties : {});
                        try {
                          c ? (a.hasLayer && a.hasLayer(i)) || a.addLayer(i) : a.removeLayer(i);
                        } catch (e) {}
                      }
                  }
                }
              } catch (e) {}
            }
            function ye() {
              try {
                A && (clearInterval(A), (A = null));
              } catch (e) {}
              try {
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.addLayer(t.layer);
                  } catch (e) {}
                }
              } catch (e) {}
              ((V = []), (q = !1), ce(!1), window.rmAnimGlobe && window.rmAnimGlobe.end("mars")), (function () { try { var t = window.__rmTlSaveY; t && null != t.k2 && ((Y = t.k2), (t.k2 = null), window.__rmTlRedraw && window.__rmTlRedraw.c2 && window.__rmTlRedraw.c2()); } catch (e0) {} })();
            }
            function de() {
              try {
                if (!a()) return;
                if (!pe()) return;
                if (!me()) return;
                if (q) return;
                if (
                  ((V = (function () {
                    var e = [];
                    try {
                      for (var t = 0; t < h.length; t++) {
                        var r = h[t];
                        if (r && r.checked) {
                          var a = r.getAttribute("data-t");
                          if ("flags" === k() || ("Volcano" !== a && "Pole" !== a)) {
                            var n = E(),
                              o = n ? n[a] : null;
                            o &&
                              o.eachLayer &&
                              o.eachLayer(function (t) {
                                try {
                                  var r = t && t.feature && t.feature.properties ? t.feature.properties : {};
                                  if (!le(r)) return;
                                  var a = r.date,
                                    n = a ? new Date(a) : null;
                                  if (!n || isNaN(n.getTime())) return;
                                  e.push({ layer: t, parent: o, time: n.getTime() });
                                } catch (e) {}
                              });
                          }
                        }
                      }
                    } catch (e) {}
                    return (
                      e.sort(function (e, t) {
                        return e.time - t.time;
                      }),
                      e
                    );
                  })()),
                  !V.length)
                )
                  return;
                ((q = !0), ce(!0));
                try { (window.__rmTlSaveY = window.__rmTlSaveY || {}), (window.__rmTlSaveY.k2 = Y); } catch (e0) {}
                try {
                  window.rmAnimGlobe && window.rmAnimGlobe.begin("mars", Z);
                } catch (e0) {}
                for (var e = 0; e < V.length; e++) {
                  var t = V[e];
                  try {
                    t && t.parent && t.layer && t.parent.removeLayer(t.layer);
                  } catch (e) {}
                }
                var r = 0;
                try {
                  var n = V[0];
                  (n &&
                    n.parent &&
                    n.layer &&
                    (n.parent.addLayer(n.layer),
                    ie(n.layer),
                    window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("mars", Z, n.layer),
                      (function () { try { var p = n.layer && n.layer.feature && n.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c2 && window.__rmTlRedraw.c2()); } catch (e0) {} })()),
                    (r = 1));
                } catch (e) {
                  r = 0;
                }
                A = setInterval(function () {
                  try {
                    if (!q) return;
                    if (r >= V.length) return void ye();
                    var e = V[r++];
                    e &&
                      e.parent &&
                      e.layer &&
                      (e.parent.addLayer(e.layer),
                      ie(e.layer),
                      window.rmAnimGlobe && window.rmAnimGlobe.stepLayer("mars", Z, e.layer),
                      (function () { try { var p = e.layer && e.layer.feature && e.layer.feature.properties || {}; var y = parseInt(p.year, 10); isNaN(y) && p.date && (y = new Date(p.date).getUTCFullYear()); isNaN(y) || ((Y = y), window.__rmTlRedraw && window.__rmTlRedraw.c2 && window.__rmTlRedraw.c2()); } catch (e0) {} })());
                  } catch (e) {
                    ye();
                  }
                }, 3e3);
              } catch (e) {}
            }
            try {
              var ue = function (e) {
                try {
                  var t = e && e.target ? e.target : null;
                  if (!t) return;
                  for (3 === t.nodeType && (t = t.parentNode); t && t !== r;) {
                    if (t.classList && t.classList.contains("rm-moon-anim-btn")) {
                      (e.preventDefault(), e.stopPropagation(), q ? ye() : de());
                      break;
                    }
                    t = t.parentNode;
                  }
                } catch (e) {}
              };
              (r.addEventListener("click", ue), r.addEventListener("touchend", ue, { passive: !1 }));
            } catch (e) {}
            function he(e) {
              return (e = String(null == e ? "" : e))
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;");
            }
            function me() {
              try {
                var e = "flags" === k() ? (window.rmMarsCountryOrder || []).concat(["Volcano", "Pole"]) : window.rmMarsTypeOrder || [],
                  t = E();
                if (!e || !e.length || !t) return !1;
                var a = r.querySelector(".rm-mars-types");
                if (!a) return !1;
                if (!m) {
                  a.innerHTML = "";
                  try {
                    var n = document.createElement("div");
                    ((n.className = "rm-moon-toprow"),
                      (n.innerHTML =
                        '<label class="rm-moon-silence-row"><input type="checkbox" class="mm-control-layers-selector rm-moon-silence-cb rm-mars-all-cb" title="Show or hide all markers" aria-label="All markers" checked><span class="rm-lbl">All</span></label><div class="rm-moon-mode rm-moon-projection-mode" role="tablist" aria-label="Mars projection mode"><button type="button" class="rm-moon-mode-btn is-active" data-proj="map" title="Map view" aria-label="Map view"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button><button type="button" class="rm-moon-mode-btn" data-proj="globe" title="Globe view" aria-label="Globe view"><span class="rm-countries-mode-icon rm-countries-mode-icon-globe" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button></div>'),
                      a.appendChild(n),
                      (f = n.querySelector(".rm-mars-all-cb")),
                      (v = n.querySelector('[data-mode="missions"]')),
                      (g = n.querySelector('[data-mode="flags"]')),
                      (S = n.querySelector('[data-proj="map"]')),
                      (M = n.querySelector('[data-proj="globe"]')),
                      S &&
                        S.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), I("map", { restoreView: !0 }));
                        }),
                      M &&
                        M.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), I("globe", { restoreView: !0 }));
                        }),
                      v &&
                        v.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), G("missions"));
                        }),
                      g &&
                        g.addEventListener("click", function (e) {
                          (e.preventDefault(), e.stopPropagation(), G("flags"));
                        }),
                      z(),
                      T());
                  } catch (R) {}
                  (((p = document.createElement("div")).className = "rm-moon-filter-rows"), a.appendChild(p));
                  try {
                    ((H = (function () {
                      try {
                        for (
                          var e =
                              window.json_mars && window.json_mars.features
                                ? window.json_mars.features
                                : "undefined" != typeof json_mars && json_mars && json_mars.features
                                  ? json_mars.features
                                  : [],
                            t = null,
                            r = 0;
                          r < e.length;
                          r++
                        ) {
                          var a = e[r] && e[r].properties ? e[r].properties : {},
                            n = String(a.type || "").trim();
                          if ("Volcano" !== n && "Pole" !== n) {
                            var o = NaN;
                            try {
                              o = a && null != a.year && "" !== a.year ? parseInt(a.year, 10) : NaN;
                            } catch (e) {
                              o = NaN;
                            }
                            if (isNaN(o)) {
                              var i = a ? a.date : null,
                                c = i ? new Date(i) : null;
                              c && !isNaN(c.getTime()) && (o = c.getUTCFullYear ? c.getUTCFullYear() : c.getFullYear());
                            }
                            isNaN(o) || ((null == t || o < t) && (t = o));
                          }
                        }
                        if (null != t && !isNaN(t)) return t;
                      } catch (e) {}
                      return 1960;
                    })()),
                      H > F && (H = F));
                  } catch (te) {
                    H = 1960;
                  }
                  function o(e) {
                    return ((e = parseInt(e, 10)), isNaN(e) && (e = H), e < H && (e = H), e > F && (e = F), e);
                  }
                  function c() {
                    try {
                      return J.querySelector(".rm-moon-tl").getBoundingClientRect();
                    } catch (e) {
                      return null;
                    }
                  }
                  function l(e, t) {
                    if (!(t = t || c())) return 0;
                    var r = Math.max(1, t.width),
                      a = (o(e) - H) / (F - H);
                    return Math.round(a * r);
                  }
                  function s(e) {
                    try {
                      if (!Q) return;
                      var t = c();
                      if (!t) return;
                      var r = "to" === e ? Y : Z;
                      Q.textContent = String(r);
                      var a = l(r, t);
                      ((Q.style.left = a + "px"), (Q.style.display = "block"));
                    } catch (e) {}
                  }
                  function d() {
                    try {
                      Q && (Q.style.display = "none");
                    } catch (e) {}
                  }
                  try { ((window.__rmTlRedraw = window.__rmTlRedraw || {}), (window.__rmTlRedraw.c2 = u)); } catch (e) {}
                  function u() {
                    if (J && !J.__rmYearRestored) {
                      J.__rmYearRestored=true;
                      var yearParams=new URLSearchParams(location.search||'');
                      var savedFrom=Number(yearParams.get('yf')),savedTo=Number(yearParams.get('yt'));
                      if(yearParams.has('yf')&&isFinite(savedFrom))Z=Math.max(H,Math.min(F,savedFrom));
                      if(yearParams.has('yt')&&isFinite(savedTo))Y=Math.max(Z,Math.min(F,savedTo));
                      requestAnimationFrame(function(){se();});
                    }
                    if (J) {
                      J.__rmSetYear = function(handle,value) {
                        value=Math.max(H,Math.min(F,parseInt(value,10)));
                        if(handle==='from'){Z=value;if(Z>Y)Y=Z;}else{Y=value;if(Y<Z)Z=Y;}
                        u(); se();
                      };
                      if(window.rmSpaceTimelineUpdate)window.rmSpaceTimelineUpdate(J,H,F,Z,Y);
                      if(window.rmPersistSpaceYears)window.rmPersistSpaceYears(H,F,Z,Y);window.__rmMarsGlobeYearRange={from:Z,to:Y};window.rmPlanetFlatFiltersChanged&&window.rmPlanetFlatFiltersChanged("mars");
                    }

                    try {
                      var e = c();
                      if (!e) return;
                      var t = l(Z, e),
                        r = l(Y, e);
                      if (r < t) {
                        var a = t;
                        ((t = r), (r = a));
                      }
                      (X && (X.style.left = t + "px"),
                        $ && ($.style.left = r + "px"),
                        W && ((W.style.left = t + "px"), W.style.setProperty("width", Math.max(0, r - t) + "px", "important")));
                      try {
                        for (var n = J.querySelectorAll(".rm-moon-tl-ticks i"), o = 0; o < n.length; o++) {
                          var i = l(parseInt(n[o].getAttribute("data-y"), 10), e);
                          n[o].style.left = i + "px";
                        }
                      } catch (e) {}
                    } catch (e) {}
                  }
                  function _(e) {
                    try {
                      if (!ee) return;
                      var t = c();
                      if (!t) return;
                      var r = (function (e, t) {
                        if (!(t = t || c())) return 0;
                        var r = 0;
                        try {
                          r = e.touches && e.touches.length ? e.touches[0].clientX : e.clientX;
                        } catch (e) {
                          r = 0;
                        }
                        return r - t.left;
                      })(e, t);
                      ((a = ee),
                        (n = (function (e, t) {
                          if (!(t = t || c())) return H;
                          var r = e / Math.max(1, t.width);
                          return (r < 0 && (r = 0), r > 1 && (r = 1), o(Math.round(H + r * (F - H))));
                        })(r, t)),
                        (n = o(n)),
                        "from" === a ? (Z = n) > Y && (Y = Z) : (Y = n) < Z && (Z = Y),
                        u(),
                        s(a),
                        se(),
                        e.preventDefault(),
                        e.stopPropagation());
                    } catch (e) {}
                    var a, n;
                  }
                  function RMCore() {
                    try {
                      ((ee = null), d());
                    } catch (e) {}
                  }
                  function b(e, t) {
                    try {
                      if (J && J.classList.contains("rm-disabled")) return;
                      ((ee = e), s(e), _(t), t.preventDefault(), t.stopPropagation());
                    } catch (e) {}
                  }
                  function N(e, t) {
                    e &&
                      (e.addEventListener("mousedown", function (e) {
                        b(t, e);
                      }),
                      e.addEventListener(
                        "touchstart",
                        function (e) {
                          b(t, e);
                        },
                        { passive: !1 },
                      ),
                      e.addEventListener("mouseenter", function () {
                        ee || s(t);
                      }),
                      e.addEventListener("mouseleave", function () {
                        ee || d();
                      }));
                  }
                  ((Z = H),
                    (Y = F),
                    ((J = document.createElement("div")).className = "rm-moon-timeline"),
                    (J.innerHTML =
                      '<div class="rm-moon-tl"><div class="rm-moon-tl-track"></div><div class="rm-moon-tl-range"></div><div class="rm-moon-tl-ticks"></div><div class="rm-moon-tl-h rm-moon-tl-h-from" data-h="from"></div><div class="rm-moon-tl-h rm-moon-tl-h-to" data-h="to"></div><div class="rm-moon-tl-tip"></div></div>'),
                    a.appendChild(J),
                    J.querySelector(".rm-moon-tl-track"),
                    (W = J.querySelector(".rm-moon-tl-range")),
                    (X = J.querySelector(".rm-moon-tl-h-from")),
                    ($ = J.querySelector(".rm-moon-tl-h-to")),
                    (Q = J.querySelector(".rm-moon-tl-tip")),
                    (function () {
                      try {
                        var e = J.querySelector(".rm-moon-tl-ticks");
                        if (!e) return;
                        for (var t = "", r = 10 * Math.ceil(H / 10); r <= 2020; r += 10)
                          t += '<i data-y="' + r + '"></i>';
                        e.innerHTML = t;
                      } catch (e) {}
                    })(),
                    N(X, "from"),
                    N($, "to"),
                    document.addEventListener("mousemove", _),
                    document.addEventListener("touchmove", _, { passive: !1 }),
                    document.addEventListener("mouseup", RMCore),
                    document.addEventListener("touchend", RMCore));
                  try {
                    "function" == typeof window.rmOnResize
                      ? window.rmOnResize(u)
                      : window.addEventListener("resize", function () {
                          try {
                            u();
                          } catch (e) {}
                        });
                  } catch (re) {}
                  (u(), (K = !0));
                  var P = document.createElement("div");
                  ((P.className = "rm-moon-anim-wrap"),
                    (P.innerHTML = '<button type="button" class="rm-moon-anim-btn">Play</button>'),
                    a.appendChild(P));
                  try {
                    !(function () {
                      var e = P.querySelector(".rm-moon-anim-btn");
                      if (e) {
                        var t = function (e) {
                          try {
                            (e && (e.preventDefault(), e.stopPropagation()), q ? ye() : de());
                          } catch (e) {}
                        };
                        (e.addEventListener("click", t), e.addEventListener("touchend", t, { passive: !1 }));
                      }
                    })();
                  } catch (ae) {}
                  try {
                    f &&
                      f.addEventListener("change", function () {
                        !(function (e) {
                          try {
                            if (((e = !!e), !pe())) return;
                            if (!me()) return;
                            if (!h || !h.length) return;
                            for (var t = 0; t < h.length; t++) h[t].checked = e;
                            try {
                              fe(!1);
                            } catch (e) {}
                            try {
                              f && ((f.checked = e), (f.indeterminate = !1));
                            } catch (e) {}
                          } catch (e) {}
                        })(!(!f || !f.checked));
                      });
                  } catch (ne) {}
                  m = !0;
                }
                if (!p) return !1;
                if (w !== k()) {
                  ((p.innerHTML = ""), (i = {}), (y = {}), (h = []));
                  for (var O = 0; O < e.length; O++) {
                    var D = String(e[O] || "").trim();
                    if (D && t[D]) {
                      var j = String(O + 1);
                      ((i[D] = j), (y[j] = D));
                      if (D === "Volcano" || D === "Pole") continue;
                      var B = document.createElement("label"),
                        U = x(D),
                        A = U ? '<img class="rm-sub-ico-img" src="' + U + '" alt="">' : "";
                      ((B.innerHTML =
                        '<input type="checkbox" class="mm-control-layers-selector rm-mars-type-cb" data-t="' +
                        he(D) +
                        '" checked><span class="rm-lbl">' +
                        A +
                        he(C(D)) +
                        "</span>"),
                        p.appendChild(B));
                    }
                  }
                  ((w = k()), (h = r.querySelectorAll(".rm-mars-type-cb")));
                  try {
                    for (var V = 0; V < h.length; V++)
                      h[V].addEventListener("change", function () {
                        fe(!1);
                        try {
                          we();
                        } catch (e) {}
                      });
                  } catch (oe) {}
                }
                return !0;
              } catch (ie) {
                return !1;
              }
            }
            function we() {
              try {
                if (!f) return;
                if (!h || !h.length) return ((f.checked = !1), void (f.indeterminate = !1));
                for (var e = !0, t = 0; t < h.length; t++) !h[t].checked && (e = !1);
                ((f.indeterminate = !1), (f.checked = e));
              } catch (e) {}
            }
            function pe() {
              return (
                !!(window.layer_mars && window.layer_mars_types && window.rmMarsTypeOrder) &&
                !!("flags" !== _ || (window.layer_mars_countries && window.rmMarsCountryOrder))
              );
            }
            function fe(t) {
              try {
                if ((n(), !a())) return;
                if (!pe())
                  return void setTimeout(function () {
                    fe(t);
                  }, 200);
                if (!me())
                  return void setTimeout(function () {
                    fe(t);
                  }, 200);
                if (w !== k() && ((w = ""), (m = !1), !me())) return;
                try {
                  O(b, !1);
                } catch (e) {}
                if (t)
                  for (
                    var r = (function () {
                        try {
                          var e = new URLSearchParams(location.search || ""),
                            t = u("mars") ? String(e.get("v") || "").split("-").filter(function(id){return id !== "53" && id !== "56";}).join("-") : "";
                          if (!t) {
                            // Match Moon: a fresh Mars visit starts with all countries enabled.
                            for (var a = [], n = 0; n < h.length; n++) {
                              var c = h[n].getAttribute("data-t");
                              i[c] && a.push(i[c]);
                            }
                            return a.length ? a : [];
                          }
                          for (
                            var l = t
                                .split("-")
                                .map(function (e) {
                                  return String(e || "").trim();
                                })
                                .filter(Boolean),
                              s = {},
                              d = 0;
                            d < l.length;
                            d++
                          )
                            y[l[d]] && (s[l[d]] = 1);
                          var m = [];
                          for (var w in s) s[w] && m.push(w);
                          return m;
                        } catch (e) {
                          return [];
                        }
                      })(),
                      c = 0;
                    c < h.length;
                    c++
                  ) {
                    var l = h[c],
                      s = l.getAttribute("data-t"),
                      d = i[s] || "";
                    l.checked = -1 !== r.indexOf(d);
                  }
                var p = window.layer_mars, f = E(),
                  flatLayer = window.layer_mars_2d,
                  fastFlat = !!(flatLayer && flatLayer._container && map.hasLayer(flatLayer));
                if (!fastFlat) {
                  p.clearLayers();
                  function addMarsFilterGroup(group) {
                    if (group && group.eachLayer)
                      group.eachLayer(function (featureLayer) { p.addLayer(featureLayer); });
                  }
                  ["Volcano", "Pole"].forEach(function (key) {
                    addMarsFilterGroup(window.layer_mars_types && window.layer_mars_types[key]);
                  });
                  for (var _ = 0; _ < h.length; _++) {
                    var v = h[_],
                      g = v.getAttribute("data-t"),
                      RMCore = f ? f[g] : null;
                    if (RMCore && v.checked) addMarsFilterGroup(RMCore);
                  }

                }
                try {
                  K && se();
                } catch (e) {}
                try {
                  we();
                } catch (e) {}
                try {
                  O(b, !1);
                } catch (e) {}
                for (var S = [], M = {}, C = 0; C < h.length; C++) {
                  var x = h[C],
                    T = x.getAttribute("data-t");
                  if (((M[T] = !!x.checked), x.checked)) {
                    var z = i[T];
                    z && S.push(z);
                  }
                }
                try {
                  M.Volcano = true; M.Pole = true;
                  window.__rmMarsGlobeVisibleKeys = M;
                  window.rmPlanetFlatFiltersChanged && window.rmPlanetFlatFiltersChanged("mars");
                } catch (e) {}
                try {
                  window.__rmMarsGlobeYearRange = { from: Z, to: Y };
                } catch (e) {}
                try {
                  window.layer_mars_globe && map.hasLayer(window.layer_mars_globe) &&
                    "function" == typeof window.layer_mars_globe.refreshMarkers &&
                    window.layer_mars_globe.refreshMarkers();
                } catch (e) {}
                (!(function (e) {
                  try {
                    localStorage.setItem(o, JSON.stringify({ ids: e || [] }));
                  } catch (e) {}
                })(S),
                  (function (t) {
                    try {
                      var r = new URLSearchParams(location.search || ""),
                        a = (t || [])
                          .map(function (e) {
                            return String(e || "").trim();
                          })
                          .filter(Boolean)
                          .join("-");
                      rmSetPlanetMissionIds(r, a, true);
                      var n = e(r);
                      history.replaceState(null, "", location.pathname + (n ? "?" + n : "") + (location.hash || ""));
                    } catch (e) {}
                  })(S));
              } catch (e) {}
            }
            try {
              t.on("baselayerchange", function () {
                if (a())
                  setTimeout(function () {
                    fe(!0);
                  }, 0);
                else {
                  try {
                    q && ye();
                  } catch (e) {}
                  try {
                    "Mars" === String((window && window.__rmPrevBasemapName) || "") &&
                      (function () {
                        try {
                          if(!/^\/mars(\/|$)/.test(location.pathname))return;
                          var t = new URLSearchParams(location.search || "");
                          if (!t.has("v")) return;
                          rmSetPlanetMissionIds(t, '', false);
                          var r = e(t);
                          history.replaceState(
                            null,
                            "",
                            location.pathname + (r ? "?" + r : "") + (location.hash || ""),
                          );
                        } catch (e) {}
                      })();
                  } catch (e) {}
                  try {
                    t.removeLayer(window.CartoDB_PositronOnlyLabels);
                  } catch (e) {}
                  n();
                }
              });
            } catch (e) {}
            try {
              fe(!0);
            } catch (e) {}
            return r;
          },
        });
        try {
          new t().addTo(map);
        } catch (e) {}
      })(),
      (function () {
        function t() {
          try {
            return /earth/i.test(String(d() || ""));
          } catch (e) {}
          return !1;
        }
        function r() {
          try {
            if (!t() || !u("earth")) return "mercator";
            var e = new URLSearchParams(location.search || "");
            return -1 !==
              String(e.get("v") || "")
                .split("-")
                .indexOf("1") ||
              -1 !==
                String(e.get("v") || "")
                  .split("-")
                  .indexOf("8")
              ? "globe"
              : "mercator";
          } catch (e) {}
          return "mercator";
        }
        function a(e) {
          try {
            if (window.layer_earth_globe) return void (e && e(window.layer_earth_globe));
          } catch (e) {}
          try {
            if ("undefined" == typeof THREE && "function" == typeof window.rmLoadScriptOnce)
              return void window.rmLoadScriptOnce(
                "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
                function () {
                  a(e);
                },
              );
          } catch (e) {}
          try {
            if ("function" == typeof window.rmInit_earth_globe) return void (e && e(window.rmInit_earth_globe()));
          } catch (e) {}
          e && e(null);
        }
        var rmProjectionBaseSyncToken = 0;
        document.addEventListener("click", function (event) {
          try {
            var target = event.target;
            var basemapButton = target && target.closest && target.closest(".rm-earth-basemap-thumb");
            if (basemapButton) { if (event.isTrusted) rmProjectionBaseSyncToken++; return; }
            var contentChoice = target && target.closest && target.closest(".rm-countries-base-row, .rm-countries-eez-row, .rm-countries-capitals-row, .rm-countries-flags-row, .rm-countries-coats-row, .rm-registered-theme-row");
            if (contentChoice) { rmProjectionBaseSyncToken++; return; }
            var projectionButton = target && target.closest && target.closest(".rm-earth-projection-btn, .rm-countries-mode-btn[title='3D View'], .rm-countries-mode-btn[aria-label='3D View'], .rm-countries-mode-btn[title='3D pohled'], .rm-countries-mode-btn[aria-label='3D pohled']");
            if (!projectionButton) return;
            var oldIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
            var choiceSelector = ".rm-countries-base-cb, .rm-countries-eez-cb, .rm-countries-capitals-cb, .rm-countries-flags-cb, .rm-countries-coats-cb, .rm-registered-theme-cb";
            var choiceIds = window.RMLayers.choiceIds();
            var selectedChoices = Array.prototype.slice.call(document.querySelectorAll(choiceSelector)).filter(function (input) { return input.checked; });
            var selectedChoice = selectedChoices.length === 1 ? String(selectedChoices[0].getAttribute("data-id") || "") : "";
            if (choiceIds.indexOf(selectedChoice) === -1) {
              var routeChoices = oldIds.filter(function (id) { return choiceIds.indexOf(id) !== -1; });
              selectedChoice = routeChoices.length === 1 ? routeChoices[0] : "";
            }
            function restoreSelectedChoice() {
              var inputs = Array.prototype.slice.call(document.querySelectorAll(choiceSelector));
              if (inputs.length < window.RMLayers.choiceIds().length) return;
              var changedInputs = [];
              inputs.forEach(function (input) {
                var shouldBeChecked = !!selectedChoice && String(input.getAttribute("data-id") || "") === selectedChoice;
                if (input.checked !== shouldBeChecked) {
                  input.checked = shouldBeChecked;
                  changedInputs.push(input);
                }
              });
              if (changedInputs.length) changedInputs.forEach(function (input) { input.dispatchEvent(new Event("change", { bubbles: true })); });
              // Unchanged thematic selection is already applied by the projection controller.
            }
            var urlKeyById = {"31":"physical","32":"photo","33":"osm","34":"night","35":"dark","62":"light","36":"blank","39":"rail","41":"hot","42":"weather","45":"openfreemap","46":"macrostrat","47":"openinframap","48":"soilgrids","49":"koppen","50":"worldcover"};
            var key = "";
            for (var i = 0; i < oldIds.length; i++) if (urlKeyById[oldIds[i]]) { key = urlKeyById[oldIds[i]]; break; }
            if (!key) {
              var selectedButton = document.querySelector(".rm-earth-basemap-thumb.is-active");
              key = selectedButton && String(selectedButton.getAttribute("data-k") || "").toLowerCase();
            }
            if (!key) key = "physical";
            if (key === "worldcover") key = "physical";
            var baseIdByKey = {physical:"31",osm:"33",photo:"32",night:"34",dark:"35",light:"62",blank:"36",rail:"39",hot:"41",weather:"42",openfreemap:"45",macrostrat:"46",openinframap:"47",soilgrids:"48",koppen:"49"};
            var baseId = baseIdByKey[key] || "31";
            var wasGlobe = oldIds.indexOf("1") !== -1 || oldIds.indexOf("8") !== -1;
            var globe = !wasGlobe;
            var token = ++rmProjectionBaseSyncToken;
            var baseSynced = false;
            function syncProjectionBase() {
              try {
                var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
                if (token !== rmProjectionBaseSyncToken || identity && identity.key !== "earth") return;
                var params = new URLSearchParams(location.search || "");
                var keep = String(params.get("v") || "").split("-").filter(function (id) { return id && id !== "1" && id !== "2" && id !== "8" && choiceIds.indexOf(id) === -1 && !/^(31|32|33|34|35|36|39|41|42|43|44|45|46|47|48|49|50|51|62)$/.test(id); });
                var next = (globe ? ["1"] : []).concat([baseId], selectedChoice ? [selectedChoice] : [], keep);
                var seen = {};
                next = next.filter(function (id) { if (seen[id]) return false; seen[id] = true; return true; });
                var nextValue = next.join("-");
                var currentIds = String(params.get("v") || "").split("-").filter(Boolean);
                if (baseSynced && currentIds.length === next.length && next.every(function(id){return currentIds.indexOf(id)!==-1;})) return;
                params.set("v", nextValue);
                if (currentIds.join("-") !== nextValue) history.replaceState(null, "", location.pathname + "?" + params.toString() + (location.hash || ""));
                baseSynced = true;
                window.__rmEarthBaseKey = key;
                window.__rmCountriesBaseKey = key;
                localStorage.setItem("rm_earth_base_v2", baseId);
                localStorage.setItem("rm_countries_bg_v1", key);
                if (typeof window.rmSetEarthBase === "function") window.rmSetEarthBase(key);
                restoreSelectedChoice();
                document.querySelectorAll(".rm-earth-basemap-thumb").forEach(function (button) {
                  var active = String(button.getAttribute("data-k") || "") === key;
                  button.classList.toggle("is-active", active);
                  button.setAttribute("aria-pressed", active ? "true" : "false");
                });
              } catch (_eSyncProjectionBase) {}
            }
            setTimeout(syncProjectionBase, 0);
            setTimeout(syncProjectionBase, 120);
            setTimeout(syncProjectionBase, 500);
          } catch (_eProjectionBase) {}
        }, true);
        function n(n, o, i) {
          try {
            try {
              i = i || {};
            } catch (e) {
              i = {};
            }
            var s = "globe" === n,
              y = "globe" === r() ? "globe" : "mercator",
              d = s ? "globe" : "mercator",
              u = !(!i.restoreView || !t() || y === d);
            u && c("earth:" + y);
            var h = window.__rmGroups && window.__rmGroups.earth ? window.__rmGroups.earth : null;
            if (!h) return;
            if (!t()) {
              try {
                window.layer_earth_globe &&
                  h.hasLayer &&
                  h.hasLayer(window.layer_earth_globe) &&
                  h.removeLayer(window.layer_earth_globe);
              } catch (e) {}
              return;
            }
            if (s) {
              try {
                window.layer_earth_map &&
                  h.hasLayer &&
                  h.hasLayer(window.layer_earth_map) &&
                  h.removeLayer(window.layer_earth_map);
              } catch (e) {}
              try {
                window.layer_earth_hs &&
                  h.hasLayer &&
                  h.hasLayer(window.layer_earth_hs) &&
                  h.removeLayer(window.layer_earth_hs);
              } catch (e) {}
              a(function (e) {
                try {
                  !e || !h.addLayer || (h.hasLayer && h.hasLayer(e)) || h.addLayer(e);
                } catch (e) {}
                try {
                  var t = !!document.querySelector('.rm-earth-types input[data-t="__labels__"]:checked');
                  e && "function" == typeof e.setLabelsVisible && e.setLabelsVisible(t);
                } catch (e) {}
                try {
                  var r = !!document.querySelector('.rm-earth-types input[data-t="__ice__"]:checked');
                  e && "function" == typeof e.setIceVisible && e.setIceVisible(r);
                } catch (e) {}
                try {
                  var a = !!document.querySelector('.rm-earth-types input[data-t="__countries__"]:checked');
                  e && "function" == typeof e.setCountriesVisible && e.setCountriesVisible(a);
                } catch (e) {}
              });
            } else {
              try {
                window.layer_earth_globe &&
                  h.hasLayer &&
                  h.hasLayer(window.layer_earth_globe) &&
                  h.removeLayer(window.layer_earth_globe);
              } catch (e) {}
              try {
                !window.layer_earth_map ||
                  !h.addLayer ||
                  (h.hasLayer && h.hasLayer(window.layer_earth_map)) ||
                  h.addLayer(window.layer_earth_map);
              } catch (e) {}
              try {
                "function" == typeof window.rmSyncEarthHillshade && window.rmSyncEarthHillshade();
              } catch (e) {}
            }
            (!1 !== o &&
              (function (r) {
                try {
                  if (!t()) return;
                  var a = new URLSearchParams(location.search || ""),
                    n = String(a.get("v") || "")
                      .split("-")
                      .map(function (e) {
                        return String(e).trim();
                      })
                      .filter(Boolean),
                    o = "";
                  for (var i = 0; i < n.length; i++)
                    if (
                      "31" === n[i] ||
                      "32" === n[i] ||
                      "33" === n[i] ||
                      "34" === n[i] ||
                      "35" === n[i] ||
                      "36" === n[i] ||
                      "39" === n[i] ||
                      "41" === n[i] ||
                      "42" === n[i] ||
                      "43" === n[i] ||
                      "44" === n[i] ||
                      "46" === n[i] ||
                      "45" === n[i]
                      || "47" === n[i] ||
                      "48" === n[i] ||
                      "49" === n[i] || "50" === n[i] || "51" === n[i] || "62" === n[i]
                    ) {
                      o = n[i];
                      break;
                    }
                  n = n.filter(function (e, t) {
                    return (
                      "1" !== e &&
                      "8" !== e &&
                      "31" !== e &&
                      "32" !== e &&
                      "33" !== e &&
                      "34" !== e &&
                      "35" !== e &&
                      "36" !== e &&
                      "39" !== e &&
                      "41" !== e &&
                      "42" !== e &&
                      "43" !== e &&
                      "44" !== e &&
                      "46" !== e &&
                      "45" !== e &&
                      "47" !== e &&
                      "48" !== e &&
                      "49" !== e &&
                      "50" !== e && "51" !== e && "62" !== e &&
                      n.indexOf(e) === t
                    );
                  });
                  if ("globe" === r) {
                    var globeBaseId = o;
                    if (globeBaseId === "50" || globeBaseId === "51") globeBaseId = "31";
                    if (!globeBaseId) {
                      var globeBaseKey = "physical";
                      try { if (typeof window.rmGetEarthBaseKey === "function") globeBaseKey = String(window.rmGetEarthBaseKey() || "physical").toLowerCase(); } catch (_eBaseKey) {}
                      var globeBaseIds = {physical:"31",osm:"33",photo:"32",night:"34",dark:"35",light:"62",blank:"36",rail:"39",hot:"41",weather:"42",openfreemap:"45",macrostrat:"46",openinframap:"47",soilgrids:"48",koppen:"49",worldcover:"31"};
                      globeBaseId = globeBaseIds[globeBaseKey] || "31";
                    }
                    n.unshift(globeBaseId);
                    n.unshift("1");
                  }
                  else {
                    if (!o) {
                      var c = "physical";
                      try {
                        "function" == typeof window.rmGetEarthBaseKey &&
                          (c = String(window.rmGetEarthBaseKey() || "physical").toLowerCase());
                      } catch (e) {}
                      o =
                        "photo" === c
                          ? "32"
                          : "osm" === c
                            ? "33"
                            : "night" === c
                              ? "34"
                              : "dark" === c
                                ? "35" : "light" === c ? "62"
                                : "blank" === c
                                  ? "36"
                                  : "rail" === c
                                    ? "39"
                                    : "hot" === c
                                      ? "41"
                                      : "weather" === c
                                        ? "42"
                                        
                                          
                         : "worldcover" === c ? "50" : "koppen" === c ? "49"
                        : "soilgrids" === c
                                              ? "48"
                                            : "openinframap" === c
                                              ? "47"
                                            : "macrostrat" === c
                                              ? "46"
                                            : "openfreemap" === c
                                              ? "45"
                                        : "31";
                    }
                    n.unshift(o);
                  }
                  n.length ? a.set("v", n.join("-")) : a.delete("v");
                  var l = e(a);
                  history.replaceState(null, "", location.pathname + (l ? "?" + l : "") + (location.hash || ""));
                } catch (e) {}
              })(s ? "globe" : "mercator"),
              u && l("earth:" + d));
          } catch (e) {}
        }
        function o() {
          n(r(), !1);
        }
        try {
          ((window.rmEarthModeFromUrl = r), (window.rmApplyEarthProjection = n));
        } catch (e) {}
        try {
          map.on("baselayerchange", function () {
            setTimeout(o, 0);
          });
        } catch (e) {}
        try {
          map.on("rmroute", function () {
            setTimeout(o, 0);
          });
        } catch (e) {}
        try {
          window.addEventListener("popstate", function () {
            setTimeout(o, 0);
          });
        } catch (e) {}
        try {
          o();
        } catch (e) {}
      })(),
      (function () {
        var t = !1;
        function r() {
          try {
            return /earth/i.test(String(d() || ""));
          } catch (e) {}
          return !1;
        }
        function a() {
          try {
            if (t) return;
            ((t = !0),
              map.on("zoomend", function () {
                try {
                  if (!r()) return;
                  if (!window.__rmGroups || !window.__rmGroups.earth) return;
                  if (!window.layer_earth_labels) return;
                  if (!window.__rmGroups.earth.hasLayer || !window.__rmGroups.earth.hasLayer(window.layer_earth_labels))
                    return;
                  "function" == typeof window.rmEarthLabelsUpdate && window.rmEarthLabelsUpdate(map.getZoom());
                } catch (e) {}
              }));
          } catch (e) {}
        }
        var n = RMCore.Control.extend({
          options: { position: "bottomleft" },
          onAdd: function (t) {
            var n = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-earth-type-control");
            ((n.innerHTML =
              '<div class="mm-control-layers-list"><div class="rm-moon-toprow"><div class="rm-moon-mode rm-countries-spheres-mode rm-earth-projection-mode" role="tablist" aria-label="Earth projection mode"><button type="button" class="rm-moon-mode-btn rm-earth-projection-btn is-active" data-mode="mercator" title="Mercator" aria-label="Mercator"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button><button type="button" class="rm-moon-mode-btn rm-earth-projection-btn" data-mode="globe" title="Globe" aria-label="Globe"><span class="rm-countries-mode-icon rm-countries-mode-icon-globe" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button></div></div><div class="mm-control-layers-overlays rm-earth-types"></div></div>'),
              RMCore.DomEvent.disableClickPropagation(n),
              RMCore.DomEvent.disableScrollPropagation(n));
            try {
              s(n);
            } catch (e) {}
            var o = "rm_earth_v";
            function i() {
              try {
                var e = localStorage.getItem(o);
                if (null == e) return null;
                var t = JSON.parse(e);
                return t && Array.isArray(t.ids) ? t.ids.map(String) : null;
              } catch (e) {
                return null;
              }
            }
            var c = [],
              l = null,
              y = null,
              d = null,
              h = null,
              m = null,
              w = n.querySelector('.rm-earth-projection-btn[data-mode="mercator"]'),
              p = n.querySelector('.rm-earth-projection-btn[data-mode="globe"]'),
              f = !1;
            function _() {
              try {
                if ("function" == typeof window.rmEarthModeFromUrl)
                  return "globe" === window.rmEarthModeFromUrl() ? "globe" : "mercator";
              } catch (e) {}
              return "mercator";
            }
            function v(e) {
              try {
                ((e = "globe" === e ? "globe" : "mercator"),
                  w && w.classList.toggle("is-active", "mercator" === e),
                  p && p.classList.toggle("is-active", "globe" === e));
              } catch (e) {}
            }
            function g(e) {
              try {
                (v((e = "globe" === e ? "globe" : "mercator")),
                  "function" == typeof window.rmApplyEarthProjection &&
                    window.rmApplyEarthProjection(e, !0, { restoreView: !0 }));
              } catch (e) {}
            }
            try {
              (w &&
                w.addEventListener("click", function (e) {
                  (e.preventDefault(), e.stopPropagation(), g("mercator"));
                }),
                p &&
                  p.addEventListener("click", function (e) {
                    (e.preventDefault(), e.stopPropagation(), g("globe"));
                  }),
                v(_()));
            } catch (e) {}
            function b() {
              try {
                if (n && n.__rmSetCollapsed) n.__rmSetCollapsed(!0);
              } catch (e) {}
            }
            function S(n) {
              try {
                if (!window.__rmGroups || !window.__rmGroups.earth) return;
                if (n) {
                  var s = (function () {
                    try {
                      if (!r()) return null;
                      if (!u("earth")) {
                        var e = i();
                        return null !== e ? e : null;
                      }
                      var t = new URLSearchParams(location.search || ""),
                        a = String(t.get("v") || "");
                      if (!a) {
                        var n = i();
                        return null !== n ? n : null;
                      }
                      for (
                        var o = a
                            .split("-")
                            .map(function (e) {
                              return String(e).trim();
                            })
                            .filter(Boolean),
                          c = [],
                          l = 0;
                        l < o.length;
                        l++
                      ) {
                        var s = String(o[l] || "").trim();
                        s &&
                          "1" !== s &&
                          "2" !== s &&
                          "3" !== s &&
                          "4" !== s &&
                          "5" !== s &&
                          "6" !== s &&
                          "7" !== s &&
                          c.push(s);
                      }
                      for (var y = {}, d = [], h = 0; h < c.length; h++) {
                        var m = c[h];
                        y[m] || ((y[m] = 1), d.push(m));
                      }
                      return d;
                    } catch (e) {
                      return null;
                    }
                  })();
                  try {
                    var w = new URLSearchParams(location.search || ""),
                      p = u("earth") ? String(w.get("v") || "") : "",
                      f = p
                        ? p
                            .split("-")
                            .map(function (e) {
                              return String(e).trim();
                            })
                            .filter(Boolean)
                        : [],
                      _ =
                        -1 !== f.indexOf("32")
                          ? "photo"
                          : -1 !== f.indexOf("33")
                            ? "osm"
                            : -1 !== f.indexOf("34")
                              ? "night"
                              : -1 !== f.indexOf("35")
                                ? "dark" : -1 !== f.indexOf("62") ? "light"
                                : -1 !== f.indexOf("36")
                                  ? "blank"
                                  : "physical";
                    "function" == typeof window.rmSetEarthBase && window.rmSetEarthBase(_);
                  } catch (e) {}
                  if (s)
                    for (var v = 0; v < c.length; v++) {
                      var g = c[v],
                        RMCore = g.getAttribute("data-id");
                      g.checked = -1 !== s.indexOf(String(RMCore));
                    }
                }
                try {
                  if ((a(), l && window.layer_earth_labels)) {
                    try {
                      window.layer_earth_globe &&
                        "function" == typeof window.layer_earth_globe.setLabelsVisible &&
                        window.layer_earth_globe.setLabelsVisible(!!l.checked);
                    } catch (e) {}
                    if (l.checked) {
                      window.__rmGroups.earth.addLayer(window.layer_earth_labels);
                      try {
                        "function" == typeof window.rmEarthLabelsUpdate && window.rmEarthLabelsUpdate(t.getZoom());
                      } catch (e) {}
                    } else {
                      try {
                        window.__rmGroups.earth.removeLayer(window.layer_earth_labels);
                      } catch (e) {}
                      try {
                        window.layer_earth_labels_svg && window.layer_earth_labels_svg.clearLayers();
                      } catch (e) {}
                    }
                  }
                } catch (e) {}
                try {
                  var b = !!(y && y.checked && window.layer_staty_11);
                  try {
                    window.layer_earth_globe &&
                      "function" == typeof window.layer_earth_globe.setCountriesVisible &&
                      window.layer_earth_globe.setCountriesVisible(b);
                  } catch (e) {}
                  if (window.__rmGroups && window.__rmGroups.earth)
                    if (b)
                      try {
                        window.__rmGroups.earth.addLayer(window.layer_staty_11);
                      } catch (e) {}
                    else
                      try {
                        window.__rmGroups.earth.removeLayer(window.layer_staty_11);
                      } catch (e) {}
                } catch (e) {}
                try {
                  var S = !!(d && d.checked && window.layer_earth_ice),
                    M = !(!S || !window.layer_earth_ice_hs);
                  try {
                    window.layer_earth_globe &&
                      "function" == typeof window.layer_earth_globe.setIceVisible &&
                      window.layer_earth_globe.setIceVisible(S);
                  } catch (e) {}
                  if (window.__rmGroups && window.__rmGroups.earth) {
                    if (M)
                      try {
                        window.__rmGroups.earth.addLayer(window.layer_earth_ice_hs);
                      } catch (e) {}
                    else
                      try {
                        window.__rmGroups.earth.removeLayer(window.layer_earth_ice_hs);
                      } catch (e) {}
                    if (S)
                      try {
                        window.__rmGroups.earth.addLayer(window.layer_earth_ice);
                      } catch (e) {}
                    else
                      try {
                        window.__rmGroups.earth.removeLayer(window.layer_earth_ice);
                      } catch (e) {}
                  }
                } catch (e) {}
                try {
                  var k = !(!h || !h.checked);
                  "function" == typeof window.rmEarthPlatesSet && window.rmEarthPlatesSet(k);
                } catch (e) {}
                try {
                  var E = !(!m || !m.checked);
                  "function" == typeof window.rmEarthVolcanosSet && window.rmEarthVolcanosSet(E);
                } catch (e) {}
                try {
                  for (var C = 0; C < c.length; C++) {
                    var x = c[C];
                    if (x) {
                      var T = x.getAttribute("data-t");
                      if (
                        "__labels__" !== T &&
                        "__countries__" !== T &&
                        "__ice_hs__" !== T &&
                        "__ice__" !== T &&
                        "__plates__" !== T &&
                        "__volcanos__" !== T &&
                        "__capitals__" !== T &&
                        "__flags__" !== T &&
                        "__coats__" !== T
                      )
                        if ("__all__" !== T) {
                          var z = window.layer_earth_types[T];
                          z &&
                            (x.checked ? window.__rmGroups.earth.addLayer(z) : window.__rmGroups.earth.removeLayer(z));
                        } else
                          x.checked
                            ? window.__rmGroups.earth.addLayer(window.layer_earth)
                            : window.__rmGroups.earth.removeLayer(window.layer_earth);
                    }
                  }
                } catch (e) {}
                try {
                  if (!r()) return;
                  if (n) {
                    var N = !1;
                    try {
                      N = new URLSearchParams(location.search || "").has("v");
                    } catch (e) {}
                    if (N) return;
                  }
                  for (var P = [], O = 0; O < c.length; O++) {
                    var I = c[O];
                    I && I.checked && P.push(String(I.getAttribute("data-id") || ""));
                  }
                  P = P.filter(Boolean);
                  try {
                    for (var G = {}, D = [], j = 0; j < P.length; j++) {
                      var B = String(P[j] || "").trim();
                      B && (G[B] || ((G[B] = 1), D.push(B)));
                    }
                    P = D;
                  } catch (e) {}
                  try {
                    var U = "physical";
                    ("function" == typeof window.rmGetEarthBaseKey
                      ? (U = window.rmGetEarthBaseKey())
                      : window.__rmEarthBaseKey && (U = String(window.__rmEarthBaseKey)),
                      (U = String(U || "physical").toLowerCase()),
                      (P = P.filter(function (e) {
                        return "31" !== e && "32" !== e && "33" !== e && "34" !== e && "35" !== e && "36" !== e && "39" !== e && "41" !== e && "42" !== e && "43" !== e && "44" !== e && "45" !== e && "46" !== e && "47" !== e && "48" !== e && "49" !== e && "50" !== e && "51" !== e && "62" !== e;
                      })),
                      "photo" === U
                        ? P.push("32")
                        : "osm" === U
                          ? P.push("33")
                          : "night" === U
                            ? P.push("34")
                            : "dark" === U
                              ? P.push("35") : "light" === U ? P.push("62")
                              : "blank" === U
                                ? P.push("36")
                                : P.push("31"));
                  } catch (e) {}
                  var ownedEarthIds = c.map(function (input) { return String(input.getAttribute("data-id") || ""); });
                  (!(function (e) {
                    try {
                      localStorage.setItem(o, JSON.stringify({ ids: (e || []).map(String) }));
                    } catch (e) {}
                  })(P),
                    (function (t) {
                      try {
                        if (!r()) return;
                        var a = new URLSearchParams(location.search || ""), o;
                        var s = (t || [])
                          .map(function (e) {
                            return String(e).trim();
                          })
                          .filter(Boolean);
                        o = rmMergeEarthLayerIds(a.get("v"),
                          ownedEarthIds
                            .concat(["31", "32", "33", "34", "35", "36", "39", "41", "42", "43", "44", "45", "62"]), s);
                        for (var y = {}, d = [], u = 0; u < o.length; u++) {
                          var h = String(o[u] || "").trim();
                          h && (y[h] || ((y[h] = 1), d.push(h)));
                        }
                        a.set("v", d.join("-"));
                        var m = e(a);
                        history.replaceState(null, "", location.pathname + (m ? "?" + m : "") + (location.hash || ""));
                      } catch (e) {}
                    })(P));
                } catch (e) {}
              } catch (e) {}
            }
            function M(e) {
              try {
                if (f) {
                  try {
                    var t = n.querySelector(".rm-earth-types");
                    t && t.childNodes && 0 === t.childNodes.length && (f = !1);
                  } catch (C) {}
                  if (f) {
                    try {
                      S(!0);
                    } catch (x) {}
                    return;
                  }
                }
                if (!window.layer_earth_types) return;
                var r = [];
                try {
                  window.rmEarthTypeOrder &&
                    Array.isArray(window.rmEarthTypeOrder) &&
                    (r = window.rmEarthTypeOrder.slice());
                } catch (T) {}
                if (!r.length) {
                  for (var a in window.layer_earth_types) window.layer_earth_types.hasOwnProperty(a) && r.push(a);
                  r.sort();
                }
                var o = n.querySelector(".rm-earth-types");
                if (!o) return;
                ((o.innerHTML = ""), (c = []), (l = null), (y = null), (d = null), (h = null), (m = null), (c = []));
                var i = null;
                try {
                  for (var s = 0; s < r.length; s++) {
                    var u = String(r[s] || "");
                    if (u && "pole" === u.toLowerCase() && window.layer_earth_types[u]) {
                      i = u;
                      break;
                    }
                  }
                  if (!i)
                    for (var w = 0; w < r.length; w++) {
                      var p = String(r[w] || "");
                      if (p && window.layer_earth_types[p]) {
                        i = p;
                        break;
                      }
                    }
                } catch (z) {}
                function _() {
                  try {
                    var e = n.querySelector(".rm-earth-clearvisited");
                    if (!e) return;
                    !(function () {
                      try {
                        if ("function" == typeof window.rmEarthVisitedAny) return !!window.rmEarthVisitedAny();
                      } catch (e) {}
                      try {
                        var e = localStorage.getItem("rmEarthVisited.v1");
                        if (!e) return !1;
                        var t = JSON.parse(e);
                        return !(!t || !t.length);
                      } catch (e) {
                        return !1;
                      }
                    })()
                      ? e.classList.add("rm-disabled")
                      : e.classList.remove("rm-disabled");
                  } catch (e) {}
                }
                try {
                  var v = n.querySelector(".rm-earth-clearvisited");
                  v &&
                    v.addEventListener("click", function (e) {
                      try {
                        e && (e.preventDefault(), e.stopPropagation());
                      } catch (e) {}
                      try {
                        if (v.classList.contains("rm-disabled")) return;
                      } catch (e) {}
                      try {
                        "function" == typeof window.rmNowVisited && window.rmNowVisited();
                      } catch (e) {}
                      try {
                        _();
                      } catch (e) {}
                    });
                } catch (N) {}
                try {
                  _();
                } catch (P) {}
                try {
                  window.addEventListener("rmEarthVisitedChanged", function () {
                    try {
                      _();
                    } catch (e) {}
                  });
                } catch (O) {}
                var g = document.createElement("label");
                ((g.className = "mm-control-layers-overlays"),
                  (g.style.display = "block"),
                  (g.style.whiteSpace = "nowrap"),
                  (g.style.margin = "2px 0 6px"),
                  (g.innerHTML = '<input type="checkbox" data-id="16" data-t="__labels__"><span>Labels</span>'),
                  o.appendChild(g),
                  (l = g.querySelector("input")) && c.push(l));
                var RMCore = document.createElement("label");
                ((RMCore.className = "mm-control-layers-overlays"),
                  (RMCore.style.display = "block"),
                  (RMCore.style.whiteSpace = "nowrap"),
                  (RMCore.style.margin = "2px 0 6px"),
                  (RMCore.innerHTML = '<input type="checkbox" data-id="17" data-t="__countries__"><span>Countries</span>'),
                  o.appendChild(RMCore),
                  (y = RMCore.querySelector("input")) && c.push(y));
                var b = document.createElement("label");
                ((b.className = "mm-control-layers-overlays"),
                  (b.style.display = "block"),
                  (b.style.whiteSpace = "nowrap"),
                  (b.style.margin = "2px 0 6px"),
                  (b.innerHTML = '<input type="checkbox" data-id="18" data-t="__ice__"><span>Ice cover</span>'),
                  o.appendChild(b),
                  (d = b.querySelector("input")) && c.push(d));
                var M = document.createElement("label");
                ((M.className = "mm-control-layers-overlays"),
                  (M.style.display = "block"),
                  (M.style.whiteSpace = "nowrap"),
                  (M.style.margin = "2px 0 6px"),
                  (M.innerHTML = '<input type="checkbox" data-id="19" data-t="__plates__"><span>Plates</span>'),
                  o.appendChild(M),
                  (h = M.querySelector("input")) && c.push(h));
                var k = document.createElement("label");
                ((k.className = "mm-control-layers-overlays"),
                  (k.style.display = "block"),
                  (k.style.whiteSpace = "nowrap"),
                  (k.style.margin = "2px 0 6px"),
                  (k.innerHTML = '<input type="checkbox" data-id="20" data-t="__volcanos__"><span>Volcanos</span>'),
                  o.appendChild(k),
                  (m = k.querySelector("input")) && c.push(m));
                for (var E = 0; E < c.length; E++)
                  try {
                    c[E].addEventListener("change", function () {
                      try {
                        S(!1);
                      } catch (e) {}
                    });
                  } catch (I) {}
                try {
                  S(!!e);
                } catch (G) {}
                f = !0;
              } catch (D) {}
            }
            try {
              t.on("baselayerchange", function (t) {
                try {
                  var r = "";
                  try {
                    r = t && t.name ? String(t.name) : "";
                  } catch (e) {
                    r = "";
                  }
                  if ("Earth" === r) {
                    rmEnsureBasemapData("Earth", function () {
                      function e() {
                        try {
                          M(!0);
                        } catch (e) {}
                        try {
                          b();
                        } catch (e) {}
                      }
                      try {
                        e();
                      } catch (e) {}
                      try {
                        setTimeout(e, 0);
                      } catch (e) {}
                      try {
                        setTimeout(e, 60);
                      } catch (e) {}
                      try {
                        setTimeout(e, 220);
                      } catch (e) {}
                    });
                    try {
                      n.style.display = "";
                    } catch (e) {}
                  } else {
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_earth_labels &&
                        window.__rmGroups.earth.removeLayer(window.layer_earth_labels);
                    } catch (e) {}
                    try {
                      window.layer_earth_labels_svg && window.layer_earth_labels_svg.clearLayers();
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_staty_11 &&
                        window.__rmGroups.earth.removeLayer(window.layer_staty_11);
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_earth_ice_hs &&
                        window.__rmGroups.earth.removeLayer(window.layer_earth_ice_hs);
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_earth_ice &&
                        window.__rmGroups.earth.removeLayer(window.layer_earth_ice);
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_capitals &&
                        window.__rmGroups.earth.removeLayer(window.layer_capitals);
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_centroids_map &&
                        window.__rmGroups.earth.removeLayer(window.layer_centroids_map);
                    } catch (e) {}
                    try {
                      window.__rmGroups &&
                        window.__rmGroups.earth &&
                        window.layer_coaty_1 &&
                        window.__rmGroups.earth.removeLayer(window.layer_coaty_1);
                    } catch (e) {}
                    try {
                      n.style.display = "none";
                    } catch (e) {}
                  }
                } catch (e) {}
              });
            } catch (e) {}
            try {
              (!(function () {
                n.style.display = r() ? "" : "none";
                try {
                  v(_());
                } catch (e) {}
              })(),
                r() &&
                  rmEnsureBasemapData("Earth", function () {
                    function e() {
                      try {
                        M(!0);
                      } catch (e) {}
                      try {
                        b();
                      } catch (e) {}
                    }
                    try {
                      e();
                    } catch (e) {}
                    try {
                      setTimeout(e, 0);
                    } catch (e) {}
                    try {
                      setTimeout(e, 60);
                    } catch (e) {}
                  }));
            } catch (e) {}
            return n;
          },
        });
        try {
          new n().addTo(map);
        } catch (e) {}
      })(),
      (function () {
        function t() {
          return "countries" === String(d() || "").toLowerCase();
        }
        function r(e) {
          return (
            "photo" !== (e = String(e || "physical").toLowerCase()) &&
              "osm" !== e &&
              "night" !== e &&
              "rail" !== e &&
              "hot" !== e &&
              "weather" !== e &&
              "openfreemap" !== e &&
              "macrostrat" !== e &&
              "openinframap" !== e &&
              "soilgrids" !== e &&
              "koppen" !== e &&
              "worldcover" !== e &&
              "dark" !== e && "light" !== e &&
              "topo" !== e &&
              "blank" !== e &&
              (e = "physical"),
            e
          );
        }
        var a = "physical",
          n = RMCore.Control.extend({
            options: { position: "bottomleft" },
            onAdd: function (n) {
              var o = RMCore.DomUtil.create("div", "mm-control-layers rm-subcontrol rm-earth-basemaps-control");
              ((o.innerHTML =
                '<div class="mm-control-layers-list"><div class="mm-control-layers-base rm-earth-basemaps"></div></div>'),
                RMCore.DomEvent.disableClickPropagation(o),
                RMCore.DomEvent.disableScrollPropagation(o));
              try {
                s(o);
              } catch (e) {}
              var i = o.querySelector(".rm-earth-basemaps");
              function c(n, o) {
                try {
                  if (
                    ((n = r(n)),
                    (a = n),
                    (function (e) {
                      try {
                        e = r(e);
                        var control = document.querySelector(".rm-countries-overlay-control"),
                          t = control ? control.querySelectorAll(".rm-earth-basemap-thumb") : null;
                        if ((!t || !t.length) && i) t = i.querySelectorAll(".rm-earth-basemap-thumb");
                        if (!t) return;
                        for (var a = 0; a < t.length; a++) {
                          var n = String(t[a].getAttribute("data-k") || "") === e;
                          (t[a].classList.toggle("is-active", n),
                            t[a].setAttribute("aria-pressed", n ? "true" : "false"));
                        }
                      } catch (e) {}
                    })(n),
                    (window.__rmCountriesBaseKey = n, window.__rmEarthBaseKey = n),
                    "function" == typeof window.rmSetEarthBase && window.rmSetEarthBase(n),
                    (function () {
                      try {
                        var at = document.querySelector(".mm-control-attribution"), el = at && at.querySelector(".rm-rail-attribution");
                        var carto = at && at.querySelector(".rm-light-attribution");
                        if(n==="light" && at && !carto){carto=document.createElement("span");carto.className="rm-light-attribution";carto.innerHTML=" | &copy; <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors";at.appendChild(carto);}else if(n!=="light"&&carto)carto.remove();
                        if (n === "rail" && at && !el) {
                          el = document.createElement("span"); el.className = "rm-rail-attribution";
                          el.innerHTML = " | Map data: &copy; <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors | Map style: &copy; <a href='https://www.openrailwaymap.org' target='_blank' rel='noopener'>OpenRailwayMap</a> (<a href='https://creativecommons.org/licenses/by-sa/3.0/' target='_blank' rel='noopener'>CC-BY-SA</a>)";
                          at.appendChild(el);
                        } else if (n !== "rail" && el) el.remove();
                        var hot = at && at.querySelector(".rm-hot-attribution");
                        if (n === "hot" && at && !hot) {
                          hot = document.createElement("span"); hot.className = "rm-hot-attribution";
                          hot.innerHTML = " | &copy; <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors, Tiles style by <a href='https://www.hotosm.org/' target='_blank' rel='noopener'>Humanitarian OpenStreetMap Team</a> hosted by <a href='https://openstreetmap.fr/' target='_blank' rel='noopener'>OpenStreetMap France</a>";
                          at.appendChild(hot);
                        } else if (n !== "hot" && hot) hot.remove();
                        var weather = at && at.querySelector(".rm-weather-attribution");
                        if (n === "weather" && at && !weather) {
                          weather = document.createElement("span"); weather.className = "rm-weather-attribution";
                          weather.innerHTML = " | &copy; <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors, &copy; <a href='https://www.weatherapi.com/' target='_blank' rel='noopener'>WeatherAPI.com</a>";
                          at.appendChild(weather);
                        } else if (n !== "weather" && weather) weather.remove();
                        var soilgrids = at && at.querySelector(".rm-soilgrids-attribution");
                        if (n === "soilgrids" && at && !soilgrids) {
                          soilgrids = document.createElement("span"); soilgrids.className = "rm-soilgrids-attribution";
                          soilgrids.innerHTML = " | Soil data: <a href='https://www.isric.org/explore/soilgrids/' target='_blank' rel='noopener'>ISRIC SoilGrids</a> (<a href='https://creativecommons.org/licenses/by/4.0/' target='_blank' rel='noopener'>CC BY 4.0</a>)";
                          at.appendChild(soilgrids);
                        } else if (n !== "soilgrids" && soilgrids) soilgrids.remove();
                        var koppen = at && at.querySelector(".rm-koppen-attribution");
                        if (n === "koppen" && at && !koppen) {
                          koppen = document.createElement("span"); koppen.className = "rm-koppen-attribution";
                          koppen.innerHTML = " | Climate data: <a href='https://www.gloh2o.org/koppen/' target='_blank' rel='noopener'>GloH2O / Beck et al. (2023)</a> (<a href='https://creativecommons.org/licenses/by/4.0/' target='_blank' rel='noopener'>CC BY 4.0</a>)";
                          at.appendChild(koppen);
                        } else if (n !== "koppen" && koppen) koppen.remove();
                        var openinframap = at && at.querySelector(".rm-openinframap-attribution");
                        if (n === "openinframap" && at && !openinframap) {
                          openinframap = document.createElement("span"); openinframap.className = "rm-openinframap-attribution";
                          openinframap.innerHTML = " | &copy; <a href='https://www.openstreetmap.org/copyright' target='_blank' rel='noopener'>OpenStreetMap</a> contributors, <a href='https://openinframap.org/copyright' target='_blank' rel='noopener'>OpenInfraMap</a>";
                          at.appendChild(openinframap);
                        } else if (n !== "openinframap" && openinframap) openinframap.remove();
                        var macrostrat = at && at.querySelector(".rm-macrostrat-attribution");
                        if (n === "macrostrat" && at && !macrostrat) {
                          macrostrat = document.createElement("span"); macrostrat.className = "rm-macrostrat-attribution";
                          macrostrat.innerHTML = " | Geological map: <a href='https://macrostrat.org/' target='_blank' rel='noopener'>Macrostrat</a> (<a href='https://creativecommons.org/licenses/by/4.0/' target='_blank' rel='noopener'>CC BY 4.0</a>); original data sources";
                          at.appendChild(macrostrat);
                        } else if (n !== "macrostrat" && macrostrat) macrostrat.remove();
                        var openfreemap = at && at.querySelector(".rm-openfreemap-attribution");
                        if (n === "openfreemap" && at && !openfreemap) {
                          openfreemap = document.createElement("span"); openfreemap.className = "rm-openfreemap-attribution";
                          openfreemap.innerHTML = " | OpenFreeMap &copy; OpenMapTiles Data from OpenStreetMap";
                          at.appendChild(openfreemap);
                        } else if (n !== "openfreemap" && openfreemap) openfreemap.remove();
                      } catch (_attributionError) {}
                    })(),
                    !1 !== o)
                  )
                    try {
                      !(function (a) {
                        try {
                          if (!t()) return;
                          var n =
                              "photo" === (a = r(a))
                                ? "32"
                                : "osm" === a
                                  ? "33"
                                  : "night" === a
                                    ? "34"
                                    : "dark" === a
                                      ? "35" : "light" === a ? "62"
                                      : "blank" === a
                                        ? "36"
                                        : "rail" === a
                                          ? "39"
                                          : "hot" === a
                                            ? "41"
                                            : "weather" === a
                                              ? "42"
                                              
                                                
                                                   : "worldcover" === a ? "50" : "koppen" === a ? "49"
                                                  : "soilgrids" === a
                                                    ? "48"
                                                  : "openinframap" === a
                                                    ? "47"
                                                  : "macrostrat" === a
                                                    ? "46"
                                                  : "openfreemap" === a
                                                    ? "45"
                                              : "31",
                            o = new URLSearchParams(location.search || ""),
                            i = String(o.get("v") || ""),
                            c = i
                              ? i
                                  .split("-")
                                  .map(function (e) {
                                    return String(e).trim();
                                  })
                                  .filter(Boolean)
                              : [];
                          /* Save the selected background in both projections. */
                          (c = c.filter(function (e) {
                            return "31" !== e && "32" !== e && "33" !== e && "34" !== e && "35" !== e && "36" !== e && "39" !== e && "41" !== e && "42" !== e && "43" !== e && "44" !== e && "45" !== e && "46" !== e && "47" !== e && "48" !== e && "49" !== e && "50" !== e && "51" !== e && "62" !== e;
                          })).unshift(n);
                          for (var l = {}, s = [], y = 0; y < c.length; y++) {
                            var d = String(c[y] || "").trim();
                            d && (l[d] || ((l[d] = 1), s.push(d)));
                          }
                          var globeActive = s.indexOf("1") !== -1 || s.indexOf("8") !== -1;
                          try {
                            if (typeof window.rmEarthGlobeIsActive === "function" && window.rmEarthGlobeIsActive())
                              globeActive = true;
                          } catch (_eGlobeRouteState) {}
                          if (globeActive && s.indexOf("1") === -1 && s.indexOf("8") === -1) s.unshift("1");
                          o.set("v", s.join("-"));
                          var u = e(o);
                          history.replaceState(
                            null,
                            "",
                            location.pathname + (u ? "?" + u : "") + (location.hash || ""),
                          );
                        } catch (e) {}
                      })(n);
                    } catch (e) {}
                } catch (e) {}
              }
              function l() {
                try {
                  if (!String(d() || "")) return void (o.style.display = "none");
                  o.style.display = t() ? "" : "none";
                } catch (e) {}
              }
              function y() {
                try {
                  if (!t()) return;
                  var e = (function () {
                    try {
                      if (!u("countries")) return null;
                      var e = new URLSearchParams(location.search || ""),
                        t = String(e.get("v") || "");
                      if (!t) return null;
                      var r = t.split("-");
                      return -1 !== r.indexOf("50")
                        ? "worldcover"
                        : -1 !== r.indexOf("51")
                        ? "osm"
                        : -1 !== r.indexOf("49")
                        ? "koppen"
                        : -1 !== r.indexOf("32")
                        ? "photo"
                        : -1 !== r.indexOf("33")
                          ? "osm"
                          : -1 !== r.indexOf("34")
                            ? "night"
                            : -1 !== r.indexOf("35")
                              ? "dark" : -1 !== r.indexOf("62") ? "light"
                              : -1 !== r.indexOf("36")
                                ? "blank"
                                : -1 !== r.indexOf("48")
                                  ? "soilgrids"
                                  : -1 !== r.indexOf("47")
                                  ? "openinframap"
                                  : -1 !== r.indexOf("46")
                                  ? "macrostrat"
                                  : -1 !== r.indexOf("45")
                                    ? "openfreemap"
                                  
                                  : -1 !== r.indexOf("43")
                                    ? "osm"
                                  : -1 !== r.indexOf("42")
                                    ? "weather"
                                  : -1 !== r.indexOf("41")
                                    ? "hot"
                                  : -1 !== r.indexOf("39")
                                    ? "rail"
                                : "physical";
                    } catch (e) {
                      return null;
                    }
                  })();
                  if (!e)
                    try {
                      "function" == typeof window.rmGetEarthBaseKey && (e = window.rmGetEarthBaseKey());
                    } catch (e) {}
                  (e || (e = a || "physical"), c(e, !1));
                } catch (e) {}
              }
              try {
                !(function () {
                  try {
                    if (!i) return;
                    function e(e, t, n) {
                      var r = document.createElement("button");
                      var l = document.createElement("span");
                      l.className = "rm-earth-basemap-thumb-label";
                      l.setAttribute("aria-hidden", "true");
                      l.textContent = n || t;
                      ((r.type = "button"),
                        (r.className = "rm-earth-basemap-thumb rm-earth-basemap-thumb-" + e),
                        e === "weather" && (function () { var stamp = new Date().toISOString().slice(0, 13).replace(/[-T:]/g, ""); r.style.backgroundImage = "url('https://weathermaps.weatherapi.com/tmp2m/tiles/" + stamp + "/2/2/1.png'),url('https://tile.openstreetmap.org/2/2/1.png')"; })(),
                        e === "soilgrids" && window.rmSoilgridsWmsTileUrl && (r.style.backgroundImage = "url('" + window.rmSoilgridsWmsTileUrl(2, 2, 1) + "')"),
                        e === "koppen" && (r.style.backgroundImage = "url('/tiles/koppen/2/2/1.png')"),
                        e === "worldcover" && window.rmWorldcoverTileUrl && (r.style.backgroundImage = "url('" + window.rmWorldcoverTileUrl(4, 8, 5) + "')"),
                        r.setAttribute("data-k", e),
                        r.setAttribute("aria-label", t),
                        r.setAttribute("title", t),
                        r.addEventListener("click", function () {
                          try {
                            c(e, !0);
                          } catch (e) {}
                        }),
                        r.appendChild(l),
                        i.appendChild(r));
                    }
                    ((i.innerHTML = ""),
                      (i.className = "mm-control-layers-base rm-earth-basemaps rm-earth-basemaps-grid"),
                      e("blank", "Blank", "Blank"),
                      e("osm", "Basic Map", "Basic Map"),
                      e("physical", "Physical", "Terrain"),
                      e("photo", "Photo", "Satellite"),
                      e("night", "World at Night", "Night Lights"),
                      e("dark", "Dark Matter", "Dark Map"),
                      e("light", "Light Map", "Light Map"),
                      e("rail", "OpenRailwayMap", "Railways"),
                      e("weather", "WeatherAPI 2m Temperature", "Temp Map"),

                      e("macrostrat", "Macrostrat Geology", "Geology"),
                      e("soilgrids", "Soil Types (SoilGrids)", "Soil Types"),
                      e("koppen", "Köppen Climate", "Climate Zones"),
                      e("worldcover", "ESA WorldCover 2021", "Land Cover"));
                    i.querySelectorAll(".rm-earth-basemap-thumb-worldcover").forEach(function (button) { button.setAttribute("data-2d-only", "true"); if (window.rmEarthModeFromUrl && window.rmEarthModeFromUrl() === "globe") button.style.setProperty("display", "none", "important"); else button.style.removeProperty("display"); });
                    var strip = document.createElement("div");
                    strip.className = "rm-earth-basemap-strip";
                    var more = document.createElement("button");
                    more.type = "button";
                    more.className = "rm-earth-basemap-more-toggle";
                    more.textContent = "›";
                    more.setAttribute("aria-label", "More map backgrounds");
                    more.setAttribute("aria-expanded", "false");
                    more.title = "More map backgrounds";
                    var tray = document.createElement("div");
                    tray.className = "rm-earth-basemap-more-tray";
                    tray.id = "rm-earth-basemap-more-tray";
                    more.setAttribute("aria-controls", tray.id);
                    var autoRevealSelectedBasemap = false;
                    var buttons = i.querySelectorAll(".rm-earth-basemap-thumb");
                    for (var j = 2; j < buttons.length; j++) {
                      buttons[j].__rmEarthBasemapMoreOrder = j;
                      tray.appendChild(buttons[j]);
                    }
                    i.parentNode.insertBefore(strip, i);
                    strip.appendChild(i);
                    strip.appendChild(more);
                    strip.appendChild(tray);
                    /* Warm every thumbnail image now, including previews kept in the collapsed tray. */
                    try {
                      var preloadCache = window.__rmEarthBasemapThumbPreloadCache ||
                        (window.__rmEarthBasemapThumbPreloadCache = Object.create(null));
                      var thumbImages = i.querySelectorAll(".rm-earth-basemap-thumb");
                      var imageUrlPattern = /url\((?:"([^"]+)"|'([^']+)'|([^)]*))\)/g;
                      Array.prototype.forEach.call(thumbImages, function (thumb) {
                        var backgrounds = [];
                        try { backgrounds.push(window.getComputedStyle(thumb).backgroundImage || ""); } catch (_) {}
                        try { backgrounds.push(window.getComputedStyle(thumb, "::before").backgroundImage || ""); } catch (_) {}
                        backgrounds.forEach(function (background) {
                          var match;
                          imageUrlPattern.lastIndex = 0;
                          while ((match = imageUrlPattern.exec(background))) {
                            var source = String(match[1] || match[2] || match[3] || "").trim();
                            if (!source || /^data:/i.test(source)) continue;
                            try { source = new URL(source, document.baseURI).href; } catch (_) {}
                            if (preloadCache[source]) continue;
                            try {
                              var previewImage = new window.Image();
                              previewImage.decoding = "async";
                              preloadCache[source] = previewImage;
                              previewImage.src = source;
                            } catch (_) {}
                          }
                        });
                      });
                    } catch (_) {}
                    function positionTray() {
                      if (!strip.classList.contains("is-more-open")) return;
                      var rect = strip.getBoundingClientRect();
                      var arrowWidth = more.getBoundingClientRect().width || 28;
                      var left = Math.max(8, Math.min(rect.right + arrowWidth, window.innerWidth - 66));
                      var trayWidth = Math.max(58, window.innerWidth - left - 8);
                      tray.style.setProperty("left", left + "px", "important");
                      tray.style.setProperty("top", rect.top + "px", "important");
                      tray.style.setProperty("bottom", "auto", "important");
                      tray.style.setProperty("right", "auto", "important");
                      tray.style.setProperty("position", "fixed", "important");
                      tray.style.setProperty("width", trayWidth + "px", "important");
                    }
                    function positionArrow() {
                      if (autoRevealSelectedBasemap && strip.querySelector(".rm-earth-basemap-thumb.is-active")) {
                        autoRevealSelectedBasemap = false;
                        // Use the exact same close/unpin path as clicking on the map.
                        setMoreOpen(false, false);
                      }
                      if (!strip.getClientRects().length) {
                        try {
                          strip.classList.contains("is-more-open") && setMoreOpen(false, false);
                        } catch (_) {}
                        more.style.visibility = "hidden";
                        more.style.pointerEvents = "none";
                        return;
                      }
                      var rect = strip.getBoundingClientRect();
                      more.style.left = rect.right + "px";
                      more.style.top = rect.top + (rect.height - 30) / 2 + "px";
                      more.style.visibility = "visible";
                      more.style.pointerEvents = "auto";
                      positionTray();
                    }
                    function arrangeSelectedThumb(open) {
                      try {
                        var extras = Array.prototype.slice.call(strip.querySelectorAll(".rm-earth-basemap-thumb")).filter(function (button) {
                          return button !== more && button !== tray && button.dataset.k !== "blank" && button.dataset.k !== "osm";
                        });
                        extras.forEach(function (button) {
                          if (button.parentNode === strip) {
                            button.style.removeProperty("position");
                            button.style.removeProperty("left");
                            button.style.removeProperty("top");
                            button.style.removeProperty("z-index");
                            tray.appendChild(button);
                          }
                        });
                        var selected = strip.querySelector(".rm-earth-basemap-thumb.is-active");
                        if (!open && selected && selected.parentNode === tray) {
                          strip.appendChild(selected);
                          selected.style.setProperty("position", "absolute", "important");
                          selected.style.setProperty("left", "100%", "important");
                          selected.style.setProperty("top", "0", "important");
                          selected.style.setProperty("z-index", "1402", "important");
                        }
                        if (open) {
                          Array.prototype.slice.call(tray.children).sort(function (a, b) {
                            return (a.__rmEarthBasemapMoreOrder || 0) - (b.__rmEarthBasemapMoreOrder || 0);
                          }).forEach(function (button) { tray.appendChild(button); });
                        }
                      } catch (_e) {}
                    }
                    function setMoreOpen(open, pinned) {
                      arrangeSelectedThumb(!!open);
                      strip.classList.toggle("is-more-open", !!open);
                      if (typeof pinned === "boolean") strip.classList.toggle("is-more-pinned", pinned);
                      more.setAttribute("aria-expanded", strip.classList.contains("is-more-open") ? "true" : "false");
                      if (open) positionTray();
                      else {
                        tray.style.left = "";
                        tray.style.top = "";
                        tray.style.width = "";
                        if (window.innerWidth <= 1000) strip.scrollLeft = 0;
                      }
                    }
                    function dismissMoreOnMapInteraction(ev) {
                      try {
                        if (!strip.classList.contains("is-more-open")) return;
                        var target = ev && ev.target;
                        if (target && target.closest && target.closest(".rm-earth-basemap-strip,.rm-countries-overlay-control,.rm-maps-control,.rm-tools-panel,.leaflet-control,.mm-control,button,a,input,select,textarea,[role='button']")) return;
                        setMoreOpen(false, false);
                      } catch (_e) {}
                    }
                    window.rmDismissEarthBasemapMore = dismissMoreOnMapInteraction;
                    var mapInteractionRoot = document.getElementById("map");
                    if (mapInteractionRoot && !mapInteractionRoot.__rmEarthBasemapMoreDismissBound) {
                      mapInteractionRoot.__rmEarthBasemapMoreDismissBound = true;
                      var dismissActiveMore = function (ev) {
                        try { if (typeof window.rmDismissEarthBasemapMore === "function") window.rmDismissEarthBasemapMore(ev); } catch (_e) {}
                      };
                      mapInteractionRoot.addEventListener("pointerdown", dismissActiveMore, true);
                      mapInteractionRoot.addEventListener("click", dismissActiveMore, true);
                      mapInteractionRoot.addEventListener("wheel", dismissActiveMore, { capture: true, passive: true });
                      mapInteractionRoot.addEventListener("keydown", function (ev) {
                        if (/^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|\+|-|=)$/.test(String(ev && ev.key || ""))) dismissActiveMore(ev);
                      }, true);
                    }
                    window.rmRevealSelectedEarthBasemap = function () {
                      autoRevealSelectedBasemap = true;
                      positionArrow();
                    };
                    strip.addEventListener("pointerleave", function () {
                      if (!strip.classList.contains("is-more-pinned")) setMoreOpen(false);
                    });
                    more.addEventListener("click", function (ev) {
                      ev.preventDefault(); ev.stopPropagation();
                      var close = strip.classList.contains("is-more-pinned");
                      setMoreOpen(!close, !close);
                    });
                    more.addEventListener("keydown", function (ev) {
                      if (ev.key === "Escape") { setMoreOpen(false, false); more.blur(); }
                    });
                    tray.addEventListener("keydown", function (ev) {
                      if (ev.key === "Escape") { setMoreOpen(false, false); more.focus(); }
                    });
                    window.addEventListener("resize", positionArrow);
                    function watchOverlayControl() {
                      var control = document.querySelector(".rm-countries-overlay-control");
                      var mapsMenu = document.querySelector(".rm-maps-control");
                      if (control && mapsMenu && !strip.__rmArrowObserver) {
                        strip.__rmArrowObserver = new MutationObserver(positionArrow);
                        strip.__rmArrowObserver.observe(control, { attributes: true, attributeFilter: ["class"] });
                        var list = control.querySelector(".mm-control-layers-list");
                        if (list) list.addEventListener("scroll", positionArrow, { passive: true });
                        strip.__rmMapsMenuObserver = new MutationObserver(positionArrow);
                        strip.__rmMapsMenuObserver.observe(mapsMenu, { attributes: true, attributeFilter: ["class"] });
                        var mapsList = mapsMenu.querySelector(".mm-control-layers-list");
                        if (mapsList) mapsList.addEventListener("scroll", positionArrow, { passive: true });
                        positionArrow();
                      } else if (!control || !mapsMenu) window.setTimeout(watchOverlayControl, 100);
                    }
                    watchOverlayControl();
                  } catch (t) {}
                })();
              } catch (e) {}
              try {
                var overlaysControl = document.querySelector(".rm-countries-overlay-control");
                var overlaysList = overlaysControl
                  ? overlaysControl.querySelector(".mm-control-layers-list")
                  : null;
                if (overlaysList && i) {
                  var mapsSection = document.createElement("div");
                  mapsSection.className = "rm-overlays-basemaps";
                  mapsSection.appendChild(i.parentNode.classList.contains("rm-earth-basemap-strip") ? i.parentNode : i);
                  overlaysList.appendChild(mapsSection);
                  o.classList.add("rm-basemaps-merged");
                  o.setAttribute("aria-hidden", "true");
                }
              } catch (e) {}
              try {
                l();
              } catch (e) {}
              try {
                y();
              } catch (e) {}
              try {
                n.on("rmroute", function () {
                  try {
                    l();
                  } catch (e) {}
                  try {
                    y();
                  } catch (e) {}
                });
              } catch (e) {}
              try {
                n.on("baselayerchange", function () {
                  try {
                    l();
                  } catch (e) {}
                  try {
                    y();
                  } catch (e) {}
                });
              } catch (e) {}
              try {
                window.addEventListener("popstate", function () {
                  try {
                    y();
                  } catch (e) {}
                });
              } catch (e) {}
              return o;
            },
          });
        try {
          new n().addTo(map);
        } catch (e) {}
        try {
          setTimeout(function () {
            try {
              var e = map && map._controlCorners && map._controlCorners.topleft;
              if (!e) return;
              if (e.querySelector(".rm-ctl-break")) return;
              var t = document.createElement("div");
              ((t.className = "rm-ctl-break"), e.appendChild(t));
            } catch (e) {}
          }, 0);
        } catch (e) {}
      })(),
      (function () {})());
  } catch (S) {}
  try {
    "function" == typeof updateZoom && updateZoom();
  } catch (M) {}
  try {
    if ("function" == typeof updateZoom)
      try {
        "function" == typeof window.rmOnResize
          ? window.rmOnResize(updateZoom)
          : window.addEventListener("resize", updateZoom);
      } catch (k) {
        try {
          window.addEventListener("resize", updateZoom);
        } catch (E) {}
      }
  } catch (C) {}
})();



/* Keep Earth projection URL-driven like the Moon globe switch. */
(function () {
  try {
    var NEW_BASE = /^(31|32|33|34|35|36|39|41|42|43|44|45|46|47|48|49|50|51|62)$/;
    function isEarthPath() {
      try {
        return (
          String(location.pathname || "")
            .replace(/^\/+/, "")
            .split("/")[0]
            .toLowerCase() === "earth"
        );
      } catch (_e) {}
      return false;
    }
    function parts() {
      try {
        return String(new URLSearchParams(location.search || "").get("v") || "")
          .split("-")
          .map(function (p) {
            return String(p || "").trim();
          })
          .filter(Boolean);
      } catch (_e) {}
      return [];
    }
    function unique(list) {
      var seen = {},
        out = [];
      (list || []).forEach(function (p) {
        p = String(p || "").trim();
        if (p && !seen[p]) {
          seen[p] = true;
          out.push(p);
        }
      });
      return out;
    }
    function rememberedBase() {
      try {
        var saved = String(localStorage.getItem("rm_earth_base_v2") || "");
        if (NEW_BASE.test(saved)) return saved;
      } catch (_eSaved) {}
      try {
        var p = parts();
        for (var i = 0; i < p.length; i++) if (NEW_BASE.test(p[i])) return p[i];
      } catch (_eParts) {}
      return "31";
    }
    function setButtons(mode) {
      try {
        document.querySelectorAll(".rm-earth-projection-btn").forEach(function (btn) {
          var active = String(btn.getAttribute("data-mode") || "") === mode;
          btn.classList.toggle("is-active", active);
          btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
      } catch (_e) {}
      try { document.querySelectorAll('[data-2d-only="true"]').forEach(function (button) { if (mode === "globe") button.style.setProperty("display", "none", "important"); else button.style.removeProperty("display"); }); } catch (_e2) {}
    }
    function normalizeUrl() {
      try {
        if (!isEarthPath()) return "";
        var p = parts();
        var base = "";
        var out = [];
        var globe = false;
        for (var i = 0; i < p.length; i++) {
          if (p[i] === "1" || p[i] === "8") globe = true;
          else if (NEW_BASE.test(p[i]) && !base) base = p[i];
          else if (!NEW_BASE.test(p[i])) out.push(p[i]);
        }
        if (base)
          try {
            localStorage.setItem("rm_earth_base_v2", base);
          } catch (_eStore) {}
        var isDefaultEarthCountriesUrl = !globe && !base && !p.length;
        if (isDefaultEarthCountriesUrl) base = rememberedBase();
        if (globe && (base === "50" || base === "51")) base = "31";
        var next = globe
          ? unique(["1"].concat(base ? [base] : []).concat(out))
          : unique((base ? [base] : []).concat(isDefaultEarthCountriesUrl ? ["37"] : []).concat(out));
        var value = next.join("-");
        if (value !== p.join("-")) {
          var sp = new URLSearchParams(location.search || "");
          sp.set("v", value);
          history.replaceState(null, "", location.pathname + "?" + sp.toString() + (location.hash || ""));
        }
        setButtons(globe ? "globe" : "mercator");
        return globe ? "globe" : "mercator";
      } catch (_e) {}
      return "";
    }
    function setMode(mode) {
      try {
        if (!isEarthPath()) return;
        mode = mode === "globe" ? "globe" : "mercator";
        var p = parts();
        var base = "";
        var out = [];
        for (var i = 0; i < p.length; i++) {
          if (NEW_BASE.test(p[i]) && !base) base = p[i];
          else if (p[i] !== "1" && p[i] !== "8" && !NEW_BASE.test(p[i])) out.push(p[i]);
        }
        if (base)
          try {
            localStorage.setItem("rm_earth_base_v2", base);
          } catch (_eStore) {}
        base = base || rememberedBase();
        if (mode === "globe" && (base === "50" || base === "51")) base = "31";
        var next = mode === "globe" ? unique(["1", base].concat(out)) : unique([base].concat(out));
        var sp = new URLSearchParams(location.search || "");
        sp.set("v", next.join("-"));
        history.replaceState(null, "", location.pathname + "?" + sp.toString() + (location.hash || ""));
        setButtons(mode);
        if (typeof window.rmApplyEarthProjection === "function")
          window.rmApplyEarthProjection(mode, false, { restoreView: false });
      } catch (_e) {}
    }
    function hookButtons() {
      try {
        document.querySelectorAll(".rm-earth-projection-btn").forEach(function (btn) {
          if (btn.__rmEarthUrlModeBound) return;
          btn.__rmEarthUrlModeBound = true;
          btn.addEventListener(
            "click",
            function () {
              setTimeout(function () {
                setMode(String(btn.getAttribute("data-mode") || "") === "globe" ? "globe" : "mercator");
              }, 0);
            },
            true,
          );
        });
      } catch (_e) {}
    }
    function sync() {
      normalizeUrl();
      hookButtons();
    }
    sync();
    try {
      setTimeout(sync, 0);
      setTimeout(sync, 120);
      setTimeout(sync, 400);
    } catch (_eTimer) {}
    try {
      window.addEventListener("popstate", sync);
    } catch (_ePop) {}
    try {
      if (window.map && map.on) map.on("rmroute baselayerchange", sync);
    } catch (_eMap) {}
  } catch (_eOuter) {}
})();
/* Keep the plain black-ocean basemap first in the six-map picker. */
(function () {
  try {
  } catch (_eRemovedMaps) {}

  function rmBlankBasemapFirst() {
    try {
      var grids = document.querySelectorAll(".rm-earth-basemaps-grid");
      for (var i = 0; i < grids.length; i++) {
        var strip = grids[i].closest ? grids[i].closest(".rm-earth-basemap-strip") : null;
        var scope = strip || grids[i];
        var blank = scope.querySelector(".rm-earth-basemap-thumb-blank");
        if (blank && grids[i].firstElementChild !== blank) grids[i].insertBefore(blank, grids[i].firstElementChild);
        var buttons = scope.querySelectorAll(".rm-earth-basemap-thumb");
        for (var j = 0; j < buttons.length; j++) {
          if (buttons[j].__rmRememberBgBound) continue;
          buttons[j].__rmRememberBgBound = true;
          buttons[j].addEventListener("click", function () {
            try {
              localStorage.setItem("rm_countries_bg_v1", String(this.getAttribute("data-k") || "blank"));
            } catch (_eStore) {}
          });
        }
      }
    } catch (_e) {}
  }
  rmBlankBasemapFirst();
  try {
    setTimeout(rmBlankBasemapFirst, 0);
  } catch (_e0) {}
  try {
    setTimeout(rmBlankBasemapFirst, 250);
  } catch (_e1) {}

  function rmRestoreCountriesBasemapFromUrl() {
    try {
      var pathKey = String(location.pathname || "")
        .replace(/^\/+/, "")
        .split("/")[0]
        .toLowerCase();
      if (pathKey !== "earth") return;
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      if (ids.indexOf("43") !== -1 || ids.indexOf("51") !== -1) {
        ids = ids.filter(function (id) { return id !== "43" && id !== "51"; });
        ids.unshift("33");
        var legacyParams = new URLSearchParams(location.search || "");
        legacyParams.set("v", ids.join("-"));
        history.replaceState(null, "", location.pathname + "?" + legacyParams.toString() + (location.hash || ""));
      }
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      var key =
        ids.indexOf("31") !== -1
          ? "physical"
          : ids.indexOf("32") !== -1
            ? "photo"
            : ids.indexOf("33") !== -1
              ? "osm"
              : ids.indexOf("34") !== -1
                ? "night"
                : ids.indexOf("35") !== -1
                  ? "dark" : ids.indexOf("62") !== -1 ? "light"
                  : ids.indexOf("36") !== -1
                    ? "blank"
                    : ids.indexOf("51") !== -1
                      ? "tourist"
                      : ids.indexOf("50") !== -1
                        ? "worldcover"
                    : ids.indexOf("49") !== -1
                      ? "koppen"
                    : ids.indexOf("48") !== -1
                      ? "soilgrids"
                      : ids.indexOf("47") !== -1
                      ? "openinframap"
                      : ids.indexOf("46") !== -1
                      ? "macrostrat"
                      : ids.indexOf("45") !== -1
                        ? "openfreemap"
                      
                      : ids.indexOf("43") !== -1
                        ? "natgeo"
                      : ids.indexOf("42") !== -1
                        ? "weather"
                      : ids.indexOf("41") !== -1
                        ? "hot"
                      : ids.indexOf("39") !== -1
                        ? "rail"
                    : "";
      var hasVParam = new URLSearchParams(location.search || "").has("v");
      var hadUrlKey = hasVParam || !!key || ids.indexOf("1") !== -1 || ids.indexOf("8") !== -1;
      if (!key) {
        try {
          key = String(localStorage.getItem("rm_countries_bg_v1") || "");
        } catch (_eSaved) {
          key = "";
        }
      }
      if (key === "natgeo" || key === "tourist") key = "osm";
      if (!key) return;
      try { localStorage.setItem("rm_countries_bg_v1", key); } catch (_eStoreKey) {}
      if (typeof window.rmSetEarthBase === "function") window.rmSetEarthBase(key);
      if (typeof window.rmSyncCountriesBackgroundVisibility === "function")
        window.rmSyncCountriesBackgroundVisibility("Countries");
      var buttons = document.querySelectorAll(".rm-earth-basemap-thumb");
      for (var i = 0; i < buttons.length; i++) {
        var active = String(buttons[i].getAttribute("data-k") || "") === key;
        buttons[i].classList.toggle("is-active", active);
        buttons[i].setAttribute("aria-pressed", active ? "true" : "false");
      }
      if (typeof window.rmRevealSelectedEarthBasemap === "function")
        window.rmRevealSelectedEarthBasemap();
      if (!hadUrlKey) {
        try {
          var baseId =
            key === "photo"
              ? "32"
              : key === "osm"
                ? "33"
                : key === "night"
                  ? "34"
                  : key === "dark"
                    ? "35" : key === "light" ? "62"
                    : key === "blank"
                      ? "36"
                      : key === "rail"
                        ? "39"
                        : key === "hot"
                          ? "41"
                          : key === "weather"
                            ? "42"
                            
                              
                                 : key === "worldcover" ? "50" : key === "koppen" ? "49"
                                : key === "soilgrids"
                                  ? "48"
                                : key === "openinframap"
                                  ? "47"
                                : key === "macrostrat"
                                  ? "46"
                                : key === "openfreemap"
                                  ? "45"
                            : "31";
          var params = new URLSearchParams(location.search || "");
          var keep = String(params.get("v") || "")
            .split("-")
            .filter(function (id) {
              return id && id !== "31" && id !== "32" && id !== "33" && id !== "34" && id !== "35" && id !== "36" && id !== "39" && id !== "41" && id !== "42" && id !== "43" && id !== "44" && id !== "45" && id !== "46" && id !== "47" && id !== "48" && id !== "49" && id !== "50" && id !== "51" && id !== "62";
            });
          if (
            keep.indexOf("37") === -1 &&
            keep.indexOf("3") === -1 &&
            keep.indexOf("4") === -1 &&
            keep.indexOf("5") === -1 &&
            keep.indexOf("6") === -1
          )
            keep.push("37");
          keep.unshift(baseId);
          params.set("v", keep.join("-"));
          var qs = params.toString();
          history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
        } catch (_eUrl) {}
      }
    } catch (_e) {}
  }
  try {
    setTimeout(rmRestoreCountriesBasemapFromUrl, 0);
  } catch (_e2) {}
  try {
    setTimeout(rmRestoreCountriesBasemapFromUrl, 300);
  } catch (_e3) {}
  try {
    setTimeout(rmRestoreCountriesBasemapFromUrl, 800);
  } catch (_e4) {}
  try {
    window.addEventListener("popstate", function () {
      setTimeout(rmRestoreCountriesBasemapFromUrl, 0);
    });
  } catch (_e5) {}
  try {
    if (window.map && window.map.on)
      window.map.on("baselayerchange rmroute", function () {
        setTimeout(rmRestoreCountriesBasemapFromUrl, 0);
        setTimeout(rmRestoreCountriesBasemapFromUrl, 120);
      });
  } catch (_e6) {}
})();

/* Rawmaps Countries control integration: formerly index.patches.js. */
/* rm-visible-countries-layer-v7 */
(function () {
  "use strict";
  var installed = false;
  var control = null;
  var countriesCheckbox = null;
  var countriesStoreKey = "rm_countries_base_visible_v1";
  var countriesVisitorKey = "rm_countries_default_initialized_v1";
  var isNewCountriesVisitor = false;

  try {
    var hasCountriesHistory =
      localStorage.getItem(countriesStoreKey) !== null ||
      localStorage.getItem("rm_countries_v") !== null ||
      localStorage.getItem("rm_countries_eez_v") !== null ||
      localStorage.getItem("rm_eez_v") !== null;
    isNewCountriesVisitor = localStorage.getItem(countriesVisitorKey) === null && !hasCountriesHistory;
    if (localStorage.getItem(countriesVisitorKey) === null) localStorage.setItem(countriesVisitorKey, "1");
  } catch (_eVisitor) {}

  function storedCountriesState() {
    try {
      var value = localStorage.getItem(countriesStoreKey);
      if (value === "1") return true;
      if (value === "0") return false;
    } catch (_e) {}
    return null;
  }

  function storeCountriesState(on) {
    try {
      localStorage.setItem(countriesStoreKey, on ? "1" : "0");
    } catch (_e) {}
  }

  function countriesStateFromIds(ids) {
    ids = ids || [];
    if (ids.indexOf("37") !== -1) return true;
    // Explicit URLs own the complete selection, including no Countries layer.
    if (new URLSearchParams(location.search || "").has("v")) return false;
    if (ids.indexOf("3") !== -1 || ids.indexOf("5") !== -1 || ids.indexOf("6") !== -1) return false;
    if (isNewCountriesVisitor) return true;
    var stored = storedCountriesState();
    return stored === null ? true : stored;
  }

  function qsWithLightbox(params) {
    var tail = "";
    ["lb", "lbf", "lbc"].some(function (key) {
      if (!params.has(key)) return false;
      tail = key;
      return true;
    });
    params.delete("lb");
    params.delete("lbf");
    params.delete("lbc");
    var query = params.toString();
    return tail ? (query ? query + "&" + tail : tail) : query;
  }

  function idsFromUrl() {
    try {
      var value = String(new URLSearchParams(location.search || "").get("v") || "");
      return value ? value.split("-").map(String).filter(Boolean) : [];
    } catch (_e) {
      return [];
    }
  }

  function isCountriesActive() {
    try {
      var row = document.querySelector(".rm-countries-base-row");
      return !!row && getComputedStyle(row).display !== "none" && row.getClientRects().length > 0;
    } catch (_e) {
      return false;
    }
  }

  function writeV7(on) {
    if (!isCountriesActive()) return;
    try {
      var params = new URLSearchParams(location.search || "");
      // Countries (37) and Countries and Seas (3) share the same map surface;
      // keeping both in the route starts two competing polygon renderers.
      var eezCheckbox = document.querySelector(".rm-countries-eez-cb");
      var eezOn = !!(eezCheckbox && eezCheckbox.checked);
      var ids = rmMergeEarthLayerIds(params.get("v"), ["3", "37"], on ? ["37"] : eezOn ? ["3"] : []);
      var seen = {};
      ids = ids.filter(function (id) {
        if (!id || seen[id]) return false;
        seen[id] = true;
        return true;
      });
      if (ids.length) params.set("v", ids.join("-"));
      else params.delete("v");
      var query = qsWithLightbox(params);
      history.replaceState(null, "", location.pathname + (query ? "?" + query : "") + (location.hash || ""));
    } catch (_e) {}
  }

  function layer(name) {
    try {
      return window[name] || null;
    } catch (_e) {
      return null;
    }
  }

  function countriesGroup() {
    try {
      return window.__rmGroups && window.__rmGroups.countries ? window.__rmGroups.countries : null;
    } catch (_e) {
      return null;
    }
  }

  function setLayer(group, item, on) {
    if (!group || !item) return;
    try {
      if (on) {
        if (!group.hasLayer || !group.hasLayer(item)) group.addLayer(item);
      } else if (group.hasLayer && group.hasLayer(item)) {
        group.removeLayer(item);
      }
    } catch (_e) {}
  }

  function currentMode() {
    try {
      /* The Earth projection switch is docked beside Share, outside control. */
      var active =
        document.querySelector(".rm-projection-docked .rm-countries-mode-btn.is-active") ||
        document.querySelector(".rm-countries-mode-btn.is-active");
      var mode = active ? String(active.getAttribute("data-mode") || "") : "";
      return mode === "globe" ? "globe" : mode === "spheres" ? "spheres" : "classic";
    } catch (_e) {
      return "classic";
    }
  }

  function currentCountriesBase() {
    try {
      return String(window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "blank").toLowerCase();
    } catch (_e) {
      return "blank";
    }
  }

  function earthCountriesEnabled() {
    try {
      var name =
        typeof window.rmCurrentBasemapName === "function" ? window.rmCurrentBasemapName() : window.__rmLastBasemapName;
      var pathKey = String(location.pathname || "")
        .replace(/^\/+/, "")
        .split("/")[0]
        .toLowerCase();
      if (String(name || "") !== "Earth" && pathKey !== "earth") return false;
      var input = document.querySelector(
        '.rm-earth-types input[data-t="__countries__"], .rm-earth-types input[data-id="17"]',
      );
      return !!(input && input.checked);
    } catch (_e) {
      return false;
    }
  }

  function applyCountriesLayer() {
    if (!countriesCheckbox || !isCountriesActive()) return;
    var group = countriesGroup();
    if (!group) return;
    var on = !!countriesCheckbox.checked;
    try {
      var earthGlobe = layer("layer_earth_globe");
      if (earthGlobe && typeof earthGlobe.setCountriesVisible === "function")
        earthGlobe.setCountriesVisible(on);
    } catch (_eEarthGlobeCountries) {}
    try {
      var countriesGlobe = layer("layer_countries_globe");
      if (countriesGlobe && typeof countriesGlobe.setCountriesVisible === "function")
        countriesGlobe.setCountriesVisible(on);
    } catch (_eCountriesGlobe) {}
    try {
      document.documentElement.classList.toggle("rm-countries-base-hidden", !on);
    } catch (_eClass) {}
    var mode = currentMode();
    var globeIconMode = mode === "globe"
      ? document.querySelector(".rm-countries-flags-cb:checked")
        ? "flags"
        : document.querySelector(".rm-countries-coats-cb:checked")
          ? "coats"
          : ""
      : "";
    var globeCapitalsVisible = !!(mode === "globe" && document.querySelector(".rm-countries-capitals-cb:checked"));
    [layer("layer_countries_globe"), layer("layer_eez_globe")].forEach(function (globeLayer) {
      try {
        if (globeLayer && typeof globeLayer.setIconMode === "function") globeLayer.setIconMode(globeIconMode);
        if (globeLayer && typeof globeLayer.setCapitalsVisible === "function")
          globeLayer.setCapitalsVisible(globeCapitalsVisible);
      } catch (_eGlobeOverlayMode) {}
    });
    var hasOverlayCarrier = !!document.querySelector(
      ".rm-countries-capitals-cb:checked, .rm-countries-flags-cb:checked, .rm-countries-coats-cb:checked",
    );
    var alternateGlobeCarrier = mode === "globe" && hasOverlayCarrier;
    var hasAnyOverlay = !!document.querySelector(
      ".rm-countries-eez-cb:checked, .rm-countries-capitals-cb:checked, .rm-countries-flags-cb:checked, .rm-countries-coats-cb:checked",
    );
    try {
      var earthGlobe = layer("layer_earth_globe");
      if (earthGlobe && typeof earthGlobe.setThematicOverlayVisible === "function")
        earthGlobe.setThematicOverlayVisible(mode === "globe" && hasAnyOverlay);
    } catch (_eEarthGlobeThematicCarrier) {}
    var emptyGlobeCarrier = mode === "globe" && !on && !hasAnyOverlay;
    var classic = [layer("layer_staty_1"), layer("layer_stredy_2_countries")];
    var classicOutlineTile = layer("layer_staty_10_caps");
    var classicOutlineVec = layer("layer_staty_11");
    var classicOutline = classicOutlineTile || classicOutlineVec;
    var spheres = [
      layer("layer_countries_spheres_svg"),
      layer("layer_countries_spheres"),
      layer("layer_centroids_spheres"),
    ];
    var globe = [layer("layer_countries_globe")];
    classic.forEach(function (item) {
      setLayer(group, item, on && mode === "classic");
    });
    if (classicOutlineTile) setLayer(group, classicOutlineVec, false);
    /* Tile outlines are only the empty-state decoration of the first,
       plain-black basemap. The Countries layer itself is vector-only. */
    setLayer(group, classicOutline, mode === "classic" && !on && currentCountriesBase() === "blank");
    spheres.forEach(function (item) {
      setLayer(group, item, on && mode === "spheres");
    });
    globe.forEach(function (item) {
      try {
        if (item && typeof item.setEmptyBaseVisible === "function") item.setEmptyBaseVisible(emptyGlobeCarrier);
      } catch (_eEmpty) {}
      setLayer(group, item, (on && mode === "globe") || alternateGlobeCarrier || emptyGlobeCarrier);
    });
  }

  function scheduleApply() {
    var scheduleGeneration = (Number(window.__rmCountriesLayerScheduleGeneration) || 0) + 1;
    window.__rmCountriesLayerScheduleGeneration = scheduleGeneration;
    window.__rmCountriesLayerStateSettled = false;
    [0, 80, 300, 1200, 4000].forEach(function (delay, index) {
      setTimeout(function () {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            if (!countriesCheckbox || !isCountriesActive()) return;
            countriesCheckbox.checked = countriesStateFromIds(idsFromUrl());

            applyCountriesLayer();
            if (index === 4 && window.__rmCountriesLayerScheduleGeneration === scheduleGeneration) {
              window.__rmCountriesLayerStateSettled = true;
            }
          });
        });
      }, delay);
    });
  }

  function syncCountriesOutlineTiles() {
    try {
      if (earthCountriesEnabled()) {
        var tile = layer("layer_staty_10_caps");
        var earthGroup = window.__rmGroups && window.__rmGroups.earth;
        if (earthGroup && tile && earthGroup.hasLayer && earthGroup.hasLayer(tile)) earthGroup.removeLayer(tile);
        if (window.map && tile && window.map.hasLayer && window.map.hasLayer(tile)) window.map.removeLayer(tile);
        return;
      }
      if (countriesCheckbox && isCountriesActive()) applyCountriesLayer();
    } catch (_e) {}
  }

  try {
    window.rmSyncCountriesOutlineTiles = syncCountriesOutlineTiles;
  } catch (_eExpose) {}
  try {
    document.addEventListener("change", function (event) {
      var input = event && event.target;
      if (
        !input ||
        !input.matches ||
        !input.matches('.rm-earth-types input[data-t="__countries__"], .rm-earth-types input[data-id="17"]')
      )
        return;
      setTimeout(syncCountriesOutlineTiles, 0);
    });
  } catch (_eEarthCountriesListener) {}

  function replacementInputs() {
    return Array.prototype.slice.call(
      document.querySelectorAll(
        ".rm-countries-eez-cb, .rm-countries-capitals-cb, .rm-countries-flags-cb, .rm-countries-coats-cb, .rm-registered-theme-cb",
      ),
    );
  }

  function clearCountriesEezPopupState() {
    try {
      if (window.map && typeof window.map.closePopup === "function") window.map.closePopup();
    } catch (_eMapPopup) {}
    ["layer_countries_globe", "layer_eez_globe"].forEach(function (name) {
      try {
        var globe = window[name];
        if (globe && typeof globe._closePopup === "function") globe._closePopup(true);
      } catch (_eGlobePopup) {}
    });
    try {
      var parts = String(location.pathname || "/")
        .split("/")
        .filter(Boolean);
      var root = "";
      if (parts[0] === "earth" || parts[0] === "countries" || parts[0] === "eez") root = "/" + parts[0];
      else if (parts[0] === "layer" && (parts[1] === "earth" || parts[1] === "countries" || parts[1] === "eez"))
        root = "/layer/" + parts[1];
      if (root && location.pathname !== root)
        history.replaceState(null, "", root + (location.search || "") + (location.hash || ""));
    } catch (_eUrl) {}
  }

  function removeLegacyEarthRows() {
    try {
      document
        .querySelectorAll('.rm-earth-types input[data-id="16"], .rm-earth-types input[data-id="17"]')
        .forEach(function (input) {
          var row = input.closest("label");
          if (row) row.remove();
        });
    } catch (_e) {}
  }

  function install() {
    if (installed) return true;
    control = document.querySelector(".rm-countries-overlay-control");
    if (!control) return false;
    // The Earth layer rows may already have been moved out of the original
    // (now hidden) control before this late installer runs.
    var eezRow = document.querySelector(".rm-eez-options");
    if (!eezRow || !eezRow.parentNode) return false;

    var coatsRow = document.querySelector(".rm-countries-coats-row");
    if (!coatsRow || !coatsRow.parentNode) return false;
    window.RMLayers.ensureRows(coatsRow);
    var row = document.querySelector(".rm-countries-base-row");
    if (!row) {
      row = document.createElement("label");
      row.className = "mm-control-layers-overlays rm-countries-base-row";
      row.style.cssText = "display:block;white-space:nowrap;margin:0;";
      row.innerHTML =
        '<input type="checkbox" class="mm-control-layers-selector rm-countries-base-cb" data-id="37"> <span class="rm-lbl">Countries</span>';
      eezRow.parentNode.insertBefore(row, eezRow);
    }
    countriesCheckbox = row.querySelector("input");

    var ids = idsFromUrl();
    countriesCheckbox.checked = countriesStateFromIds(ids);
    var eezCheckbox = document.querySelector(".rm-countries-eez-cb");
    if (countriesCheckbox.checked && ids.indexOf("3") !== -1 && eezCheckbox) {
      // Repair older/shared links which recorded both mutually exclusive layers.
      eezCheckbox.checked = false;
      eezCheckbox.dispatchEvent(new Event("change", { bubbles: true }));
      writeV7(true);
    }
    if (isNewCountriesVisitor) storeCountriesState(countriesCheckbox.checked);

    countriesCheckbox.addEventListener("change", function (event) {
      // Route reconciliation replays synthetic change events so a restored
      // checkbox can reattach its map layer. That replay must not close a
      // detail that the URL is restoring; only an actual user change does.
      if (!event || event.isTrusted !== false) clearCountriesEezPopupState();
      storeCountriesState(countriesCheckbox.checked);
      if (countriesCheckbox.checked) {
        replacementInputs().forEach(function (input) {
          if (!input.checked) return;
          input.checked = false;
          input.dispatchEvent(new Event("change", { bubbles: true }));
        });
      }
      writeV7(countriesCheckbox.checked);
      scheduleApply();
    });

    document.addEventListener("change", function (event) {
        var input=event.target;if(!replacementInputs().includes(input))return;
        if (input.matches && input.matches(".rm-countries-eez-cb,.rm-registered-theme-cb") && (!event || event.isTrusted !== false))
          clearCountriesEezPopupState();
        if (input.checked) {
          countriesCheckbox.checked = false;
          storeCountriesState(false);
        }
        writeV7(countriesCheckbox.checked);
        scheduleApply();
    });

    document.querySelectorAll(".rm-countries-spheres-mode .rm-countries-mode-btn").forEach(function (button) {
      button.addEventListener("click", scheduleApply);
    });

    try {
      var mapObject = window.map;
      if (mapObject && mapObject.on) {
        mapObject.on("baselayerchange rmroute", function () {
          setTimeout(function () {
            if (!isCountriesActive()) return;
            var routeIds = idsFromUrl();
            countriesCheckbox.checked = countriesStateFromIds(routeIds);
            scheduleApply();
          }, 0);
        });
      }
    } catch (_e) {}
    window.addEventListener("popstate", function () {
      setTimeout(function () {
        if (!isCountriesActive()) return;
        var routeIds = idsFromUrl();
        countriesCheckbox.checked = countriesStateFromIds(routeIds);
        scheduleApply();
      }, 0);
    });

    installed = true;
    removeLegacyEarthRows();
    if (isCountriesActive()) {
      scheduleApply();
    }
    return true;
  }

  function boot() {
    removeLegacyEarthRows();
    if (install()) return;
    var attempts = 0;
    var timer = setInterval(function () {
      attempts++;
      removeLegacyEarthRows();
      if (install() || attempts > 100) clearInterval(timer);
    }, 50);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();

/* Earth thematic choices are exclusive; expose the same model to keyboard users. */
(function () {
  function enhance() {
    var control = document.querySelector('.rm-countries-overlay-control');
    if (!control) return;
    var list = control.querySelector('.mm-control-layers-list');
    if (list) {
      list.setAttribute('role','group'); list.setAttribute('aria-label','Earth layers');

    }
    var territory = control.querySelector('.rm-countries-eez-row .rm-lbl');
    if (territory && territory.textContent !== 'Economic Zones') {territory.textContent = 'Economic Zones'; territory.title = 'Exclusive economic zones at sea';}
    var toggle = control.querySelector('.mm-control-layers-toggle');
    if (toggle && !toggle.dataset.rmKeyboardToggle) {
      toggle.dataset.rmKeyboardToggle = '1';
      toggle.addEventListener('keydown',function(e) {
        if(e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (control.__rmSetCollapsed) control.__rmSetCollapsed(!control.__rmIsCollapsed());
      });
    }
  }
  setTimeout(enhance,0); setTimeout(enhance,500);
  if (typeof map !== 'undefined') map.on('baselayerchange rmroute',enhance);
  window.addEventListener('resize',enhance);
})();

/* Momentary toolbar actions remain visibly acknowledged until the next action. */
(function(){
 var last=null;
 function clear(){if(last){last.classList.remove('rm-action-active');last=null;}}
 document.addEventListener('click',function(event){
  var button=event.target.closest && event.target.closest('#map button,#map a[role="button"],.mm-control-zoomhome-home,.rm-search-submit,.rm-search-mobile-toggle');
  if(!button)return;
  clear();
  if(button.matches('.mm-control-zoomhome-home,.rm-search-submit,.rm-share-control button')){
   button.classList.add('rm-action-active');last=button;
  }
 },true);
 document.addEventListener('pointerdown',function(event){
  if(event.target.closest && event.target.closest('.mm-control,.rm-search-control'))return;
  clear();
 },true);
 document.addEventListener('wheel',clear,{passive:true,capture:true});
})();

/* Layer sheets and accessible timeline controls share the real layout width. */
window.rmSpaceTimelineUpdate=function(container,min,max,from,to){
 ['from','to'].forEach(function(which){
  var handle=container.querySelector('[data-h="'+which+'"]');if(!handle)return;
  handle.setAttribute('role','slider');handle.tabIndex=0;
  handle.setAttribute('aria-label',which==='from'?'Start year':'End year');
  handle.setAttribute('aria-valuemin',which==='from'?min:from);handle.setAttribute('aria-valuemax',which==='from'?to:max);handle.setAttribute('aria-valuenow',which==='from'?from:to);
  handle.setAttribute('aria-disabled',String(container.classList.contains('rm-disabled')));
  if(!handle.__rmKeys){handle.__rmKeys=true;handle.addEventListener('keydown',function(event){
   if(container.classList.contains('rm-disabled'))return;
   var value=Number(handle.getAttribute('aria-valuenow')),step=event.shiftKey?10:1;
   if(event.key==='ArrowRight'||event.key==='ArrowUp')value+=step;
   else if(event.key==='ArrowLeft'||event.key==='ArrowDown')value-=step;
   else if(event.key==='Home')value=Number(handle.getAttribute('aria-valuemin'));
   else if(event.key==='End')value=Number(handle.getAttribute('aria-valuemax'));
   else return;
   event.preventDefault();event.stopPropagation();container.__rmSetYear(which,value);
  });}
 });

};
(function(){
 function redraw(control){
  requestAnimationFrame(function(){
   var timeline=control.querySelector('.rm-moon-tl');
   if(timeline){
    var fromHandle=timeline.querySelector('[data-h="from"]'),toHandle=timeline.querySelector('[data-h="to"]');
    if(fromHandle&&toHandle){
     var min=parseInt(fromHandle.getAttribute('aria-valuemin'),10),max=parseInt(toHandle.getAttribute('aria-valuemax'),10);
     var from=parseInt(fromHandle.getAttribute('aria-valuenow'),10),to=parseInt(toHandle.getAttribute('aria-valuenow'),10);
     var width=timeline.getBoundingClientRect().width;
     if(isFinite(min)&&isFinite(max)&&max>min&&isFinite(width)&&width>0){
      var position=function(value){return Math.round(Math.max(0,Math.min(1,(value-min)/(max-min)))*width);};
      var fromX=position(from),toX=position(to),range=timeline.querySelector('.rm-moon-tl-range');
      fromHandle.style.left=fromX+'px';toHandle.style.left=toX+'px';
      if(range){range.style.left=fromX+'px';range.style.setProperty('width',Math.max(0,toX-fromX)+'px','important');}
      timeline.querySelectorAll('.rm-moon-tl-ticks i').forEach(function(tick){var year=parseInt(tick.getAttribute('data-y'),10);if(isFinite(year))tick.style.left=position(year)+'px';});
     }
    }
   }
   var key=control.classList.contains('rm-integrated-moon-layers')?'c1':'c2';
   if(window.__rmTlRedraw&&window.__rmTlRedraw[key])window.__rmTlRedraw[key]();
  });
 }
 function install(){
  var mapsPanel=document.querySelector('.rm-maps-control');
  var mapsList=mapsPanel&&mapsPanel.querySelector('.mm-control-layers-list');
  if(!mapsPanel||!mapsList)return;
  [
   {selector:'.rm-country-codes-control',route:'moon',kind:'moon',label:'Moon layers'},
   {selector:'.rm-mars-type-control',route:'mars',kind:'mars',label:'Mars layers'}
  ].forEach(function(item){
   document.querySelectorAll(item.selector).forEach(function(control){
    var list=control.querySelector('.mm-control-layers-list');if(!list)return;
    control.querySelectorAll('.rm-moon-type-cb,.rm-mars-type-cb').forEach(function(input){
     input.removeAttribute('style');
    });
    var toggle=control.querySelector('.mm-control-layers-toggle');if(toggle)toggle.remove();
    var minimize=list.querySelector('.rm-menu-minimize');
    if(!minimize){
     minimize=document.createElement('button');minimize.className='rm-menu-minimize';minimize.type='button';
     minimize.setAttribute('aria-hidden','true');minimize.tabIndex=-1;list.insertBefore(minimize,list.firstChild);
    }
    minimize.disabled=true;minimize.setAttribute('aria-hidden','true');minimize.tabIndex=-1;
    control.classList.add('rm-integrated-planet-layers','rm-integrated-'+item.kind+'-layers','rm-space-layers','mm-control-layers-expanded');
    control.classList.remove('mm-control-layers-collapsed');
    control.setAttribute('role','group');control.setAttribute('aria-label',item.label);
    list.setAttribute('role','group');list.setAttribute('aria-label',item.label);
    if(control.parentElement!==mapsList)mapsList.appendChild(control);
    list.style.display='';
    if(!control.__rmIntegratedInMaps){
     var nativeSetCollapsed=control.__rmSetCollapsed;
     control.__rmSetCollapsed=function(){
      if(nativeSetCollapsed)nativeSetCollapsed.call(control,false);
      control.classList.remove('mm-control-layers-collapsed');
      control.classList.add('mm-control-layers-expanded');list.style.display='';
      redraw(control);
     };
     control.__rmIsCollapsed=function(){return !!(mapsPanel.__rmIsCollapsed&&mapsPanel.__rmIsCollapsed());};
     control.__rmIntegratedInMaps=true;
    }
    var timeline=control.querySelector('.rm-moon-tl');
    if(timeline&&timeline!==control.__rmObservedTimeline&&typeof ResizeObserver!=='undefined'){
     if(control.__rmTimelineObserver)control.__rmTimelineObserver.disconnect();
     var observer=new ResizeObserver(function(){redraw(control);});observer.observe(timeline);
     control.__rmTimelineObserver=observer;control.__rmObservedTimeline=timeline;
    }
    control.style.display=document.body.classList.contains(item.route)?'':'none';
    window.__rmSubcontrols=(window.__rmSubcontrols||[]).filter(function(entry){return entry!==control;});
    redraw(control);
   });
  });
 }
 install();setTimeout(install,250);setTimeout(install,1000);
 if(!window.__rmMissionCheckboxStyleObserver&&typeof MutationObserver!=='undefined'){
  var cleanMissionCheckboxes=function(root){
   if(!root||root.nodeType!==1)return;
   if(root.matches&&root.matches('.rm-moon-type-cb,.rm-mars-type-cb')&&root.hasAttribute('style'))root.removeAttribute('style');
   if(root.querySelectorAll)root.querySelectorAll('.rm-moon-type-cb,.rm-mars-type-cb').forEach(function(input){if(input.hasAttribute('style'))input.removeAttribute('style');});
  };
  var checkboxObserver=new MutationObserver(function(records){
   records.forEach(function(record){
    if(record.type==='attributes')cleanMissionCheckboxes(record.target);
    else Array.prototype.forEach.call(record.addedNodes,cleanMissionCheckboxes);
   });
  });
  checkboxObserver.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['style']});
  window.__rmMissionCheckboxStyleObserver=checkboxObserver;
 }
 if(!window.__rmIntegratedLayersLayoutBound){
  window.__rmIntegratedLayersLayoutBound=true;
  document.addEventListener('click',function(event){
   var target=event.target&&event.target.closest?event.target.closest('.rm-maps-control .rm-map-row,.rm-maps-control .mm-control-layers-toggle,.rm-maps-control .rm-menu-minimize,.rm-projection-docked,.rm-moon-projection-mode'):null;
   if(!target)return;
   setTimeout(install,0);setTimeout(install,100);setTimeout(install,400);
  },true);
 }
 window.addEventListener('resize',install);
 window.addEventListener('popstate',function(){setTimeout(install,0);});
 if(typeof map!=='undefined')map.on('baselayerchange rmroute',function(){setTimeout(install,0);});
})();

/* Persist user timeline and per-mode filters independently. */
window.rmPersistSpaceYears=function(min,max,from,to){
 if(!/^\/(moon|mars)(\/|$)/.test(location.pathname))return;
 var playing=Array.prototype.some.call(document.querySelectorAll('.rm-moon-anim-btn'),function(b){return b.textContent==='Stop';});
 if(playing)return;
 var sp=new URLSearchParams(location.search||'');
 if(from===min)sp.delete('yf');else sp.set('yf',String(from));
 if(to===max)sp.delete('yt');else sp.set('yt',String(to));
 var next=location.pathname+'?'+sp.toString()+(location.hash||'');
 if(next!==location.pathname+location.search+(location.hash||''))history.replaceState(null,'',next);
};
(function(){
 var saved={};
 document.addEventListener('click',function(event){
  var button=event.target.closest('button');if(!button)return;
  var target=button.getAttribute('aria-label');if(target!=='Missions'&&target!=='Flags')return;
  var kind=location.pathname.split('/')[1];if(kind!=='mars')return;
  var mode=kind==='moon'?window.__rmMoonIconModeMemory:window.__rmMarsIconModeMemory;
  var control=button.closest('.mm-control-layers');if(!control)return;
  var state={};control.querySelectorAll('label input[type=checkbox]').forEach(function(cb){state[cb.closest('label').textContent.trim()]=cb.checked;});
  saved[kind+':'+mode]=state;
  var restore=saved[kind+':'+target.toLowerCase()];if(!restore)return;
  requestAnimationFrame(function(){
   var changed=null;
   control.querySelectorAll('label input[type=checkbox]').forEach(function(cb){var key=cb.closest('label').textContent.trim();if(Object.prototype.hasOwnProperty.call(restore,key)){cb.checked=restore[key];changed=cb;}});
   if(changed)changed.dispatchEvent(new Event('change',{bubbles:true}));
  });
 },true);
})();

/* Projection switch: gray on press, restore active green only after its 3D scene is ready. */
(function () {
  var threeDSelector = [
    '.rm-earth-projection-btn[data-mode="globe"]',
    '.rm-countries-mode-btn[data-mode="globe"]',
    '.rm-moon-projection-mode [data-projection="globe"]',
    '.rm-moon-projection-mode [data-proj="globe"]',
    '.rm-moon-projection-mode [data-view="sphere"]'
  ].join(',');
  var twoDSelector = [
    '.rm-earth-projection-btn[data-mode="mercator"]',
    '.rm-countries-mode-btn[data-mode="classic"]',
    '.rm-moon-projection-mode [data-projection="map"]',
    '.rm-moon-projection-mode [data-proj="map"]',
    '.rm-moon-projection-mode [data-view="map"]'
  ].join(',');
  var scope = '#map'.repeat(22);
  var style = document.createElement('style');
  style.textContent =
    scope + ' :is(' + threeDSelector + ').rm-projection-loading,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing{' +
      'background:#858585!important;background-color:#858585!important;background-image:none!important;' +
      'border-color:#777!important;color:#fff!important;-webkit-text-fill-color:#fff!important;' +
      'box-shadow:none!important;opacity:1!important;filter:none!important;transition:none!important;cursor:progress!important;' +
    '}' +
    scope + ' :is(' + threeDSelector + ').rm-projection-loading::before,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-loading::after,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing::before,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing::after,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-loading *,' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing *{' +
      'color:#fff!important;-webkit-text-fill-color:#fff!important;' +
    '}' +
    scope + ' :is(' + threeDSelector + ').rm-projection-loading svg [fill]:not([fill="none"]),' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing svg [fill]:not([fill="none"]){fill:#fff!important;}' +
    scope + ' :is(' + threeDSelector + ').rm-projection-loading svg [stroke]:not([stroke="none"]),' +
    scope + ' :is(' + threeDSelector + ').rm-projection-pressing svg [stroke]:not([stroke="none"]){stroke:#fff!important;}';
  (document.head || document.documentElement).appendChild(style);

  var pending = new WeakMap();
  var staticBasemaps = { physical: 1, photo: 1, night: 1, dark: 1, topo: 1, soilgrids: 1 };

  function isActive(button) {
    return button.classList.contains('is-active');
  }

  function sceneLayerName(button) {
    if (button.matches('.rm-earth-projection-btn')) return 'layer_earth_globe';
    if (button.matches('.rm-countries-mode-btn')) {
      var selected = document.querySelector('.rm-countries-eez-cb:checked');
      var ids = String(new URLSearchParams(location.search || '').get('v') || '').split('-');
      return selected && selected.checked || ids.indexOf('3') !== -1 && ids.indexOf('37') === -1
        ? 'layer_eez_globe'
        : 'layer_countries_globe';
    }
    if (button.matches('[data-projection="globe"]')) {
      var moonMars = button.closest('.rm-moon-projection-mode');
      return moonMars && /mars/i.test(moonMars.getAttribute('aria-label') || '') ? 'layer_mars_globe' : 'layer_moon_globe';
    }
    if (button.matches('[data-proj="globe"]')) return 'layer_mars_globe';
    var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
    var routeKey = identity && identity.key || String(location.pathname || '').replace(/^\/cz(?=\/|$)/, '').split('/')[1];
    var spaceLayers = {
      solar: 'layer_solar_3d',
      stars: 'layer_stars_3d',
      milkyway: 'layer_milkyway_3d',
      'local-group': 'layer_localgroup_3d',
      laniakea: 'layer_laniakea_3d',
      universe: 'layer_universe_3d'
    };
    if (spaceLayers[routeKey]) return spaceLayers[routeKey];
    var name = '';
    try { name = String(window.rmCurrentBasemapName && window.rmCurrentBasemapName() || window.__rmLastBasemapName || ''); } catch (_eName) {}
    if (name === 'Earth') return 'layer_earth_globe';
    if (name === 'Countries') {
      var eezInput = document.querySelector('.rm-countries-eez-cb:checked');
      return eezInput && eezInput.checked ? 'layer_eez_globe' : 'layer_countries_globe';
    }
    if (name === 'Moon') return 'layer_moon_globe';
    if (name === 'Mars') return 'layer_mars_globe';
    return '';
  }

  function sceneReady(button, state) {
    var name = sceneLayerName(button);
    if (!name) return false;
    var layer = window[name];
    var map = window.map;
    if (!layer || !layer._container || !layer._container.isConnected) return false;
    var attached = layer._map === map;
    try { attached = attached || !!(map && map.hasLayer && map.hasLayer(layer)); } catch (_eHasLayer) {}
    if (!attached) return false;

    var canvas = layer._container.querySelector('canvas') || (layer._renderer && layer._renderer.domElement);
    if (!canvas || !canvas.isConnected || !canvas.width || !canvas.height) return false;
    var rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;

    if (name === 'layer_countries_globe') {
      if (!window.__rmCountriesDataReady || !layer._sourceData || !layer._sourceData.features || !layer._sourceData.features.length) return false;
    } else if (name === 'layer_eez_globe') {
      if (!window.json_eez || !window.json_eez.features || !window.json_eez.features.length ||
          layer._sourceData !== window.json_eez) return false;
    }

    var baseKey = String(layer._baseKey || '').toLowerCase();
    if (staticBasemaps[baseKey]) {
      var staticKey = baseKey === 'topo' ? 'physical' : baseKey;
      if (!window.__rmEarthGlobeStaticReady || !window.__rmEarthGlobeStaticReady[staticKey]) return false;
    }

    var frame = Number(layer._renderer && layer._renderer.info && layer._renderer.info.render && layer._renderer.info.render.frame);
    if (isFinite(frame)) {
      if (state.lastFrame !== frame) {
        state.lastFrame = frame;
        state.renderedFrames++;
      }
      // Demand-rendered scenes can be ready after just one frame.
      if (frame > 0) state.readyTicks++; else state.readyTicks = 0;
      return state.renderedFrames >= 2 || state.readyTicks >= 2;
    }
    state.readyTicks++;
    return state.readyTicks >= 4;
  }

  function finish(button, state) {
    if (!button || !state || pending.get(button) !== state) return;
    pending.delete(button);
    button.classList.remove('rm-projection-loading', 'rm-projection-pressing');
    clearInterval(state.timer);
  }

  function start(button) {
    button.classList.remove('rm-projection-pressing');
    if (isActive(button) || pending.has(button)) return;
    var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
    var state = { readyTicks: 0, renderedFrames: 0, lastFrame: null, timer: 0, route: identity && identity.key, started: Date.now() };
    pending.set(button, state);
    button.classList.add('rm-projection-loading');
    state.timer = setInterval(function () {
      var current = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
      if (!button.isConnected || state.route && current && current.key !== state.route || Date.now() - state.started > 20000) {
        finish(button, state);
        return;
      }
      if (!isActive(button)) {
        state.readyTicks = 0;
        state.renderedFrames = 0;
        state.lastFrame = null;
        return;
      }
      if (sceneReady(button, state)) finish(button, state);
    }, 100);
  }

  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target : null;
    var button = target && target.closest(threeDSelector);
    if (button) {
      start(button);
      return;
    }
    button = target && target.closest(twoDSelector);
    if (!button) return;
    var threeD = button.parentElement && button.parentElement.querySelector(threeDSelector);
    if (threeD) finish(threeD, pending.get(threeD));
  }, true);
})();
/* Keep original checkbox semantics, including no selected thematic layer. */
(function(){
 function markEmpty(){
  if(!/^\/(?:cz\/)?earth(?:\/|$)/.test(location.pathname))return;
  var sp=new URLSearchParams(location.search||''),previous=String(sp.get('v')||''),ids=previous.split('-').filter(function(id){return id&&id!=='0';});
  var selected=ids.some(function(id){return window.RMLayers.choiceIds().includes(id);});
  if(!selected&&ids.indexOf('1')!==-1)ids.push('0');
  if(ids.join('-')===previous)return;
  if(ids.length)sp.set('v',ids.join('-'));else sp.delete('v');
  var query=sp.toString();history.replaceState(null,'',location.pathname+(query?'?'+query:'')+(location.hash||''));
 }
 document.addEventListener('change',function(e){if(e.target.matches('.rm-countries-overlay-control input[data-id]')){markEmpty();requestAnimationFrame(markEmpty);}});
})();


/* Keep Earth layer choices above lighting in the lower-left card. */
(function(){
 function move(node,dest){if(node&&dest&&node.parentElement!==dest)dest.appendChild(node);}
 function isEarthRoute(){return document.body.classList.contains('earth')||/^\/earth(?:\/|$)/.test(location.pathname);}
 function toolsLightingContainer(panel){
  if(!panel)return null;
  var group=panel.querySelector(':scope > .rm-tools-earth-lighting');
  if(!group){group=document.createElement('div');group.className='rm-tools-earth-lighting';panel.appendChild(group);}
  return group;
 }
 function planetToolsLightingContainer(panel){
  if(!panel)return null;
  var group=panel.querySelector(':scope > .rm-tools-planet-lighting');
  if(!group){group=document.createElement('div');group.className='rm-tools-planet-lighting';panel.appendChild(group);}
  return group;
 }
 function addLightingIcon(row,type,label){
  if(!row)return;
  var target=row.querySelector('label');if(!target)return;
  var text=target.querySelector('.rm-earth-toggle-text');
  if(!text){
   text=Array.prototype.filter.call(target.children,function(node){return node.tagName==='SPAN'&&!node.classList.contains('rm-earth-toggle-icon');})[0]||null;
   if(text)text.classList.add('rm-earth-toggle-text');
   else{text=document.createElement('span');text.className='rm-earth-toggle-text';text.textContent=label;}
  }
  var icon=target.querySelector('.rm-earth-toggle-icon');
  if(!icon){
   icon=document.createElement('span');icon.className='rm-earth-toggle-icon rm-earth-toggle-icon-'+type;icon.setAttribute('aria-hidden','true');
   var path=type==='night'?'M20.4 14.7A8.6 8.6 0 0 1 9.3 3.6 8.7 8.7 0 1 0 20.4 14.7Z':type==='clouds'?'M5.2 18h13a3.1 3.1 0 0 0 .3-6.2A5.5 5.5 0 0 0 8 8.4 4.5 4.5 0 0 0 5.2 18Z':type==='precipitation'?'M12 3.2c-2.6 3.4-5.7 6.7-5.7 10.1a5.7 5.7 0 0 0 11.4 0C17.7 9.9 14.6 6.6 12 3.2Zm-2.7 10.9a2.8 2.8 0 0 0 2.8 2.8Z':'M20 7v5h-5M20 12a8 8 0 0 0-14.5-4.7L4 8M4 17v-5h5M4 12a8 8 0 0 0 14.5 4.7L20 16';
   icon.innerHTML='<svg viewBox="0 0 24 24" focusable="false" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  if(type==='rotation'){
   if(text.parentElement!==target){target.textContent='';target.appendChild(icon);target.appendChild(text);}
   else if(icon.nextElementSibling!==text){target.insertBefore(icon,text);}
  }else{
   if(text.parentElement!==target)target.appendChild(text);
   if(icon.parentElement!==target||icon.nextElementSibling!==text)target.insertBefore(icon,text);
   var input=target.querySelector('input[type="checkbox"]');if(input&&input!==target.lastElementChild)target.appendChild(input);
  }
 }
 function prepareLighting(group){
  if(!group)return;
  group.setAttribute('role','group');group.setAttribute('aria-label','Earth lighting controls');
  var night=group.querySelector('.rm-day-night-row'),clouds=group.querySelector('.rm-clouds-row'),precipitation=group.querySelector('.rm-precipitation-row'),rotation=group.querySelector('.rm-rotation-row');
  addLightingIcon(night,'night','Night');addLightingIcon(clouds,'clouds','Clouds');addLightingIcon(precipitation,'precipitation','Precipitation');addLightingIcon(rotation,'rotation','Rotation');
  var ordered=[night,clouds,precipitation,rotation].filter(Boolean),current=Array.prototype.filter.call(group.children,function(node){return ordered.indexOf(node)!==-1;});
  if(current.some(function(node,index){return node!==ordered[index];}))ordered.forEach(function(node){group.appendChild(node);});
 }
 function install(){
  try{
   var earth=document.querySelector('.rm-countries-overlay-control'),base=document.querySelector('.rm-earth-basemaps-control'),list=base&&base.querySelector('.mm-control-layers-list');
   var toolsPanel=document.querySelector('.rm-tools-panel'),earthRoute=isEarthRoute(),planetRoute=/^\/(moon|mars)(?:\/|$)/.exec(location.pathname),planetName=planetRoute&&planetRoute[1],toolsLighting=earthRoute?toolsLightingContainer(toolsPanel):toolsPanel&&toolsPanel.querySelector(':scope > .rm-tools-earth-lighting'),toolsPlanetLighting=planetName?planetToolsLightingContainer(toolsPanel):toolsPanel&&toolsPanel.querySelector(':scope > .rm-tools-planet-lighting');
   if(earth&&base&&list){
    var lightList=document.querySelector('.rm-planet-lighting-control .mm-control-layers-list');
    if(lightList){
     var lightingInList=lightList.querySelector('.rm-earth-lighting-controls');
     var choices=lightList.querySelector('.rm-earth-layer-choices');
     if(!choices){choices=document.createElement('div');choices.className='rm-earth-layer-choices';lightList.insertBefore(choices,lightingInList||lightList.firstChild);}
     else if(choices.parentElement!==lightList)lightList.insertBefore(choices,lightingInList||lightList.firstChild);
     else if(lightingInList&&choices.nextElementSibling!==lightingInList)lightList.insertBefore(choices,lightingInList);
     ['.rm-countries-base-row','.rm-eez-options','.rm-countries-capitals-row','.rm-countries-flags-row','.rm-countries-coats-row',...window.RMLayers.all().map(e=>'.'+e.rowClass)].forEach(function(sel){
      var row=earth.querySelector(sel);
      if(row){var node=row.closest('.rm-water-menu,.rm-layer-subcontrol-row,.rm-flag-fill-row')||row;if(node.parentElement!==choices)choices.appendChild(node);}
     });
     var ocean=choices.querySelector('.rm-marine-row'),basin=choices.querySelector('.rm-river-basins-row');
     if(ocean&&basin){
      var group=choices.querySelector('.rm-water-menu');
      if(!group){
       group=document.createElement('div');group.className='rm-water-menu';
       group.style.cssText='display:flex;flex-direction:column;align-items:flex-start;gap:5px;width:max-content;max-width:100%;';
       choices.insertBefore(group,ocean);
       var title=document.createElement('button');title.type='button';title.className='rm-water-title';title.textContent=/^cs/i.test(document.documentElement.lang)?'Voda':'Water';
       title.style.cssText='border:0;border-radius:16px;padding:5px 10px;background:#f4f1e8;color:#202020;font:inherit;cursor:pointer;';
       title.onclick=function(ev){ev.preventDefault();ev.stopPropagation();group.__rmWaterOpen=!group.__rmWaterOpen;group.__rmWaterRender();};
       group.appendChild(title);
      }
      var wrap=basin.closest('.rm-layer-subcontrol-row')||basin;
      if(ocean.parentNode!==group)group.appendChild(ocean);
      if(wrap.parentNode!==group)group.appendChild(wrap);
      var drainage=group.querySelector('.rm-water-drainage');
      if(!drainage){drainage=document.createElement('button');drainage.type='button';drainage.className='rm-water-drainage';drainage.textContent=/^cs/i.test(document.documentElement.lang)?'Úmoří':'Drainage Regions';drainage.style.cssText='border:0;border-radius:16px;padding:5px 10px;background:#f4f1e8;color:#202020;font:inherit;white-space:nowrap;cursor:pointer;';group.appendChild(drainage);
       drainage.onclick=function(){var input=group.querySelector('.rm-river-basins-cb');if(!input.checked)input.click();if(!window.RMRouteIdentity.ids(new URLSearchParams(location.search).get('v')).includes('67'))group.querySelector('.rm-basin-drainage-toggle')?.click();};
      }
      var ids=window.RMRouteIdentity.ids(new URLSearchParams(location.search).get('v'));if(group.__rmWaterOpen===undefined)group.__rmWaterOpen=ids.includes('63')||ids.includes('64');
      group.__rmWaterRender=function(){var open=group.__rmWaterOpen;var title=group.querySelector('.rm-water-title');title.textContent=(/^cs/i.test(document.documentElement.lang)?'Voda':'Water');title.setAttribute('aria-expanded',String(open));
      ocean.style.setProperty('display',open?'inline-flex':'none','important');basin.style.setProperty('display',open?'inline-flex':'none','important');drainage.style.display=open?'inline-flex':'none';
      for(var node of [ocean,wrap,drainage]){node.style.setProperty('margin-left','18px','important');}basin.style.setProperty('margin-left','0','important');if(wrap!==basin)wrap.style.setProperty('display',open?'flex':'none','important');};group.__rmWaterRender();
      var reference=choices.querySelector('.rm-timezones-row')||ocean;
      var style=getComputedStyle(reference);
      for(var button of [group.querySelector('.rm-water-title'),drainage]){
       for(var prop of ['font-family','font-size','font-weight','line-height','padding-top','padding-bottom','padding-left','padding-right','border-radius','border','box-shadow','color','min-height','box-sizing'])button.style.setProperty(prop,style.getPropertyValue(prop),'important');
       button.style.setProperty('color','#202020','important');button.style.setProperty('background',button===drainage&&ids.includes('64')&&ids.includes('67')&&!ids.includes('63')?'#a8e69a':'#f4f1e8','important');
      }
      if(ids.includes('63')&&ids.includes('67'))window.RMRouteIdentity.writeLayer('67',false);
      var waterStyle=document.getElementById('rm-water-selection-style');
      if(!waterStyle){waterStyle=document.createElement('style');waterStyle.id='rm-water-selection-style';waterStyle.textContent='.rm-water-menu[data-water-active="drainage"] .rm-river-basins-row,.rm-water-menu[data-water-active="drainage"] .rm-river-basins-row .rm-lbl{background:#f4f1e8!important;color:#202020!important;box-shadow:none!important;} .rm-water-menu[data-water-active="drainage"] .rm-river-basins-row::before,.rm-water-menu[data-water-active="drainage"] .rm-river-basins-row::after{background:transparent!important;}';document.head.appendChild(waterStyle);}
      group.dataset.waterActive=ids.includes('63')?'ocean':ids.includes('64')?(ids.includes('67')?'drainage':'basin'):'none';
      basin.setAttribute('aria-current',String(group.dataset.waterActive==='basin'));
      drainage.setAttribute('aria-pressed',String(group.dataset.waterActive==='drainage'));
      var toggle=group.querySelector('.rm-basin-drainage-toggle');if(toggle)toggle.style.setProperty('display','none','important');
      if(ids.includes('64')&&ids.includes('67')&&!ids.includes('63'))basin.onclick=function(ev){ev.preventDefault();ev.stopPropagation();group.querySelector('.rm-basin-drainage-toggle')?.click();};else basin.onclick=null;
     }
    }
    if(planetName){
     var topList=document.querySelector('.rm-integrated-earth-layers>.mm-control-layers-list'),cloudNodes=Array.prototype.slice.call(document.querySelectorAll('.rm-clouds-row')).filter(function(node){return !node.closest('.rm-earth-lighting-controls,.rm-tools-earth-lighting');});
     var keepCloud=topList&&topList.querySelector('.rm-clouds-row')||cloudNodes.filter(function(node){return node.closest('.rm-integrated-earth-layers');})[0]||cloudNodes[0];
     cloudNodes.forEach(function(node){if(node!==keepCloud)node.remove();});
     if(keepCloud&&topList&&keepCloud.parentElement!==topList)topList.appendChild(keepCloud);
    }
    (planetName?['.rm-overlays-basemaps']:['.rm-clouds-row','.rm-precipitation-row','.rm-rotation-row','.rm-day-night-row','.rm-overlays-basemaps']).forEach(function(sel){
     var lightingRow=sel!=='.rm-overlays-basemaps';
     var lightingList=lightingRow&&document.querySelector('.rm-planet-lighting-control .mm-control-layers-list');
     var sourceLighting=lightingRow&&lightingList&&lightingList.querySelector('.rm-earth-lighting-controls');
     var destination=lightingRow?(earthRoute?(toolsLighting||sourceLighting||lightingList||list):(sourceLighting||lightingList||list)):list;
     var nodes=(sourceLighting&&sourceLighting!==destination?Array.prototype.slice.call(sourceLighting.querySelectorAll(sel)):[]).concat(Array.prototype.slice.call(earth.querySelectorAll(sel)));
     var matches=Array.prototype.slice.call(destination.querySelectorAll(sel));
     var keep=matches.shift()||nodes.shift();
     matches.forEach(function(node){node.remove();});
     if(keep&&keep.parentElement!==destination)move(keep,destination);
     nodes.forEach(function(node){if(node!==keep)node.remove();});
     if(lightingRow)Array.prototype.forEach.call(list.querySelectorAll(sel),function(node){if(node!==keep)node.remove();});
    });
    base.classList.remove('rm-basemaps-merged');base.removeAttribute('aria-hidden');base.style.display='';
   }
   var sourceLighting=document.querySelector('.rm-planet-lighting-control .mm-control-layers-list .rm-earth-lighting-controls');
   if(sourceLighting){
    sourceLighting.hidden=!!earthRoute;
    if(earthRoute)sourceLighting.setAttribute('aria-hidden','true');else sourceLighting.removeAttribute('aria-hidden');
   }
   var toolsLighting=toolsPanel&&toolsPanel.querySelector(':scope > .rm-tools-earth-lighting');
   if(earthRoute&&toolsLighting){prepareLighting(toolsLighting);toolsLighting.hidden=false;}
   else if(toolsLighting)toolsLighting.hidden=true;
   toolsPlanetLighting=toolsPanel&&toolsPanel.querySelector(':scope > .rm-tools-planet-lighting');
   var oldPlanetControl=document.querySelector('.rm-planet-lighting-control');
   if(oldPlanetControl)oldPlanetControl.classList.toggle('rm-planet-lighting-in-tools',!!planetName);
   if(planetName&&toolsPlanetLighting){
    if(toolsPlanetLighting.dataset.planet!==planetName){while(toolsPlanetLighting.firstChild)toolsPlanetLighting.removeChild(toolsPlanetLighting.firstChild);toolsPlanetLighting.dataset.planet=planetName;}
    toolsPlanetLighting.dataset.planet=planetName;
    var planetSource=document.querySelector('.rm-planet-options[data-planet="'+planetName+'"] .rm-planet-lighting-controls');
    var planetNight=planetSource&&planetSource.querySelector('.rm-planet-night-row')||toolsPlanetLighting.querySelector('.rm-planet-night-row');
    var planetRotation=planetSource&&planetSource.querySelector('.rm-planet-rotation')||toolsPlanetLighting.querySelector('.rm-planet-rotation');
    if(planetNight&&planetRotation){
     if(planetNight.parentElement!==toolsPlanetLighting)toolsPlanetLighting.appendChild(planetNight);
     if(planetRotation.parentElement!==toolsPlanetLighting)toolsPlanetLighting.appendChild(planetRotation);
     toolsPlanetLighting.setAttribute('role','group');toolsPlanetLighting.setAttribute('aria-label',planetName==='moon'?'Moon lighting controls':'Mars lighting controls');toolsPlanetLighting.hidden=false;
     if(planetSource){planetSource.hidden=true;planetSource.setAttribute('aria-hidden','true');}
    }else toolsPlanetLighting.hidden=true;
   }else if(toolsPlanetLighting)toolsPlanetLighting.hidden=true;
   var lower=document.querySelector('.rm-planet-special-control');
   if(lower){
    var lowerList=lower.querySelector('.mm-control-layers-list');
    if(lowerList){
     var target=document.body.classList.contains('moon')?document.querySelector('.rm-integrated-moon-layers .rm-moon-types'):document.body.classList.contains('mars')?document.querySelector('.rm-integrated-mars-layers .rm-mars-types'):null;
     if(target)['.rm-moon-timeline','.rm-moon-anim-wrap','.rm-planet-options'].forEach(function(sel){Array.prototype.forEach.call(lowerList.querySelectorAll(sel),function(node){move(node,target);});});
    }
    lower.remove();
   }
  }catch(e){}
 }
 install();setTimeout(install,250);setTimeout(install,1000);setInterval(install,1500);
 try{map.on('rmroute',function(){setTimeout(install,0);setTimeout(install,250);});}catch(e){}
})();

/* Keep exactly one basemap tile selected after the map and URL finish syncing. */
(function () {
  "use strict";
  var idToKey = {
    "31": "physical", "32": "photo", "33": "osm", "34": "night",
    "35": "dark","62":"light", "36": "blank", "39": "rail", "41": "hot",
    "42": "weather", "45": "openfreemap",
    "46": "macrostrat", "48": "soilgrids", "49": "koppen", "50": "worldcover"
  };
  function syncSelectedTile() {
    try {
      var params = new URLSearchParams(location.search || "");
      var ids = String(params.get("v") || "").split("-");
      var key = "";
      for (var i = 0; i < ids.length; i++) {
        if (idToKey[ids[i]]) { key = idToKey[ids[i]]; break; }
      }
      if (!key) key = String(window.__rmEarthBaseKey || "physical");
      var buttons = document.querySelectorAll(".rm-earth-basemap-thumb");
      for (var j = 0; j < buttons.length; j++) {
        var active = String(buttons[j].getAttribute("data-k") || "") === key;
        buttons[j].classList.toggle("is-active", active);
        buttons[j].setAttribute("aria-pressed", active ? "true" : "false");
      }
    } catch (_e) {}
  }
  function scheduleSync() {
    syncSelectedTile();
    setTimeout(syncSelectedTile, 120);
    setTimeout(syncSelectedTile, 500);
    setTimeout(syncSelectedTile, 1100);
  }
  try {
    document.addEventListener("click", function (event) {
      var target = event.target;
      var button = target && target.closest ? target.closest(".rm-earth-basemap-thumb") : null;
      if (button) scheduleSync();
    }, false);
    window.addEventListener("popstate", scheduleSync);
    window.addEventListener("rmroute", scheduleSync);
    setTimeout(scheduleSync, 1200);
  } catch (_e) {}
})();
/* Keep the six Earth content choices mutually exclusive while allowing none. */
(function () {
  "use strict";
  var choiceIds = window.RMLayers.choiceIds();
  var choiceSelector = ".rm-countries-base-cb, .rm-countries-eez-cb, .rm-countries-capitals-cb, .rm-countries-flags-cb, .rm-countries-coats-cb, .rm-registered-theme-cb";
  var lastSelected = "";
  var trackedChoices = [];

  function choices() {
    choiceIds=window.RMLayers.choiceIds();return Array.prototype.slice.call(document.querySelectorAll(choiceSelector));
  }

  function idOf(input) {
    return String(input && input.getAttribute("data-id") || "");
  }

  function writeChoiceRoute(winner) {
    try {
      var params = new URLSearchParams(location.search || "");
      var ids = String(params.get("v") || "").split("-").map(function (id) { return id.trim(); }).filter(Boolean);
      var next = (winner ? [String(winner)] : []).concat(ids.filter(function (id) { return choiceIds.indexOf(id) === -1 && !(winner && id === "0") && (winner === "3" || id !== "60"); }));
      next = next.filter(function (id, index) { return id && next.indexOf(id) === index; });
      if (next.length) params.set("v", next.join("-")); else params.delete("v");
      window.RMLayers.clearSelections(params,winner);
      var query = params.toString();
      history.replaceState(history.state, "", location.pathname + (query ? "?" + query : "") + (location.hash || ""));
    } catch (_eRoute) {}
  }

  function routeChoice() {
    try {
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      // Countries is the base mode and takes precedence in legacy links that
      // accidentally contain both it and a thematic overlay.
      if (ids.indexOf("37") !== -1) return "37";
      for (var i = ids.length - 1; i >= 0; i--) {
        if (choiceIds.indexOf(ids[i]) !== -1) return ids[i];
      }
    } catch (_e) {}
    return "";
  }

  function normalize(preferred, dispatchChange) {
    var inputs = choices();
    if (inputs.length < window.RMLayers.choiceIds().length) return;
    var selected = inputs.filter(function (input) { return input.checked; });
    var winner = String(preferred || "");
    if (choiceIds.indexOf(winner) === -1 || !inputs.some(function (input) { return idOf(input) === winner; })) {
      winner = selected.length === 1 ? idOf(selected[0]) : (routeChoice() || lastSelected || (selected.length ? idOf(selected[selected.length - 1]) : ""));
    }
    if (choiceIds.indexOf(winner) === -1) winner = "";
    var changedInputs = [];
    inputs.forEach(function (input) {
      var active = !!winner && idOf(input) === winner;
      if (input.checked !== active) {
        input.checked = active;
        changedInputs.push(input);
      }
    });
    lastSelected = winner;
    writeChoiceRoute(winner);
    try { if (winner) sessionStorage.setItem("rm_earth_exclusive_choice", winner); else sessionStorage.removeItem("rm_earth_exclusive_choice"); } catch (_eStore) {}
    // Layer listeners own the real map objects. Notify every checkbox whose
    // state changed so a deselected layer is removed from the map as well as
    // being visually unchecked. Dispatch only after all states are normalized.
    if (changedInputs.length && dispatchChange) changedInputs.forEach(function (input) {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  function reconcile() {
    if (!/^\/(?:cz\/)?(earth|countries|eez)(\/|$)/i.test(location.pathname || "")) return;
    var inputs = choices();
    if (inputs.length < window.RMLayers.choiceIds().length) return;
    var selected = inputs.filter(function (input) { return input.checked; });
    if (selected.length === 1) {
      lastSelected = idOf(selected[0]);
      // A restored tab can keep the checkbox state while its map layers are
      // stale. Replay the selected control so its existing handler reapplies
      // the real Leaflet layer and renderer state.
      selected[0].dispatchEvent(new Event("change", { bubbles: true }));
      return;
    }
    // No checked layer is a valid, intentional state. Do not restore the
    // previous URL choice after the user has switched the active layer off.
    if (!selected.length) return;
    var preferred = routeChoice();
    if (!preferred && lastSelected && selected.some(function (input) { return idOf(input) === lastSelected; })) preferred = lastSelected;
    normalize(preferred, true);
  }

  document.addEventListener("change", function (event) {
    var input = event.target;
    if (!input || !input.matches || !input.matches(choiceSelector)) return;
    // A real user choice must supersede a projection transition that is still settling.
    if (event.isTrusted && (window.RMLayers.get(idOf(input)) || window.RMLayers.get(lastSelected) || window.RMLayers.get(routeChoice()))) window.rmMapViewStateIsolation?.cancelPendingProjection("earth");
    if (input.checked) {
      lastSelected = idOf(input);
      normalize(lastSelected, true);
    } else {
      var remaining = choices().filter(function (choice) { return choice.checked; });
      writeChoiceRoute(remaining.length ? idOf(remaining[remaining.length - 1]) : "");
      setTimeout(reconcile, 250);
    }
  }, true);
  window.addEventListener("pageshow", function () { setTimeout(reconcile, 0); });
  window.addEventListener("focus", function () { setTimeout(reconcile, 0); });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) setTimeout(reconcile, 0);
  });
  window.addEventListener("popstate", function () { setTimeout(reconcile, 0); });
  window.addEventListener("rmroute", function () { setTimeout(reconcile, 0); });
  try {
    new MutationObserver(function () {
      var current = choices();
      if (current.length >= 6 && (current.length !== trackedChoices.length || current.some(function (input, index) { return input !== trackedChoices[index]; }))) {
        trackedChoices = current;
        setTimeout(reconcile, 0);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (_eObserve) {}
  setTimeout(reconcile, 0);
})();
