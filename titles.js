!(function () {
  function a(a) {
    return {
      _map: null,
      _div: null,
      addTo: function (e) {
        this._map = e;
        var r = RMCore.DomUtil.create("div", "map-title");
        return ((r.innerHTML = "<h2>" + a + "</h2>"), e.getContainer().appendChild(r), (this._div = r), this);
      },
      remove: function () {
        return (
          this._div && this._div.parentNode && this._div.parentNode.removeChild(this._div),
          (this._div = null),
          (this._map = null),
          this
        );
      },
    };
  }
  var e = {
      Countries: "Earth",
      Territories: "Territories",
      "Exclusive Countries + Sea Zones": "Territories",
      "National Flags": "Flags of Countries",
      "Coats of Arms": "Coat of Arms",
      "Classic map": "Classic map",
      "Aerial map": "Aerial map",
      "Topographic map": "Topographic map",
      Gallery: "Gallery",
      Moon: "Map of Moon",
      Mars: "Map of Mars",
      "Solar System": "Solar System",
      "Nearest Stars": "Nearest Stars",
      "Milky Way": "Milky Way",
      "Local Galaxies": "Local Galaxies",
      "Laniakea Supercluster": "Laniakea Supercluster",
      "Visible Universe": "Visible Universe",
    },
    r = {
      countries: "Countries",
      eez: "Territories",
      flags: "National Flags",
      coats: "Coats of Arms",
      gallery: "Gallery",
      moon: "Moon",
      mars: "Mars",
      solar: "Solar System",
      stars: "Nearest Stars",
      "milky-way": "Milky Way",
      "local-group": "Local Galaxies",
      "laniakea-supercluster": "Laniakea Supercluster",
      "observable-universe": "Visible Universe",
    },
    n = {};
  for (var i in e) e.hasOwnProperty(i) && (n[i] = a(e[i]));
  var s = null;
  function t(a) {
    a = String(a || "");
    var e = n[a] || n.Territories;
    if (s !== e) {
      (!(function () {
        try {
          s && map && "function" == typeof map.removeControl && map.removeControl(s);
        } catch (a) {}
        s = null;
      })(),
        (s = e));
      try {
        e.addTo(map);
      } catch (a) {}
    }
  }
  function o() {
    try {
      var a = ("undefined" != typeof location && location.hash) || "";
      if ((a && "#" === a.charAt(0) && (a = a.slice(1)), 0 === String(a || "").indexOf("measure=")))
        return void t("Measure");
      var e = String(a || "").split("/"),
        n = e.length >= 4 ? e[3] : "";
      return void t(r[String(n || "")] || "Territories");
    } catch (a) {}
    t("Territories");
  }
  map &&
    map.on &&
    (map.on("baselayerchange", function (a) {
      a && a.name && t(a.name);
    }),
    map.whenReady &&
      map.whenReady(function () {
        try {
          if (window && window.__rmLastBasemapName) return void t(window.__rmLastBasemapName);
        } catch (a) {}
        try {
          if ("undefined" != typeof baseMaps && baseMaps)
            for (var a in baseMaps) if (baseMaps.hasOwnProperty(a) && map.hasLayer(baseMaps[a])) return void t(a);
        } catch (a) {}
        o();
      }));
  try {
    "undefined" != typeof window &&
      window.addEventListener &&
      window.addEventListener("hashchange", function () {
        o();
      });
  } catch (a) {}
})();
