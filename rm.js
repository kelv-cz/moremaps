function rmAutoZoomEnabled() {
  try {
    var t = ("undefined" != typeof window && window.__rmLastBasemapName) || "";
    if (
      "Moon" === t ||
      "Mars" === t ||
      "Solar System" === t ||
      "Nearest Stars" === t ||
      "Milky Way" === t ||
      "Local Galaxies" === t ||
      "Laniakea Supercluster" === t ||
      "Universe" === t
    )
      return !1;
  } catch (t) {}
  return !0;
}
function rmIsCzechUI() {
  try {
    if (typeof document !== "undefined" && document.documentElement && document.documentElement.lang === "cs") return true;
    if (typeof location !== "undefined" && /^\/cz(?:\/|$)/.test(location.pathname)) return true;
    if (typeof window !== "undefined" && window.parent && window.parent !== window && /^\/cz(?:\/|$)/.test(window.parent.location.pathname)) return true;
  } catch (e) {}
  return false;
}
if (typeof window !== "undefined") {
  window.rmIsCzechUI = rmIsCzechUI;
  if (rmIsCzechUI() && document.documentElement) document.documentElement.lang = "cs";
}
function updateZoom() {
  try {
    if (!rmAutoZoomEnabled()) return;
    if (void 0 === map || !map || "function" != typeof map.setZoom) return;
    if (window.__rmUserZoomed) return;
    if (new URLSearchParams(location.search).has("z") || window.__rmAutoZoomLast != null) return;
    var t = map.getSize && map.getSize().x,
      e = t <= 1000 ? 1 : 3;
    try {
      if (
        null != window.__rmAutoZoomLast &&
        "function" == typeof map.getZoom &&
        map.getZoom() !== window.__rmAutoZoomLast
      )
        return void (window.__rmUserZoomed = !0);
    } catch (t) {}
    var route=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
    if(route&&route.key==='earth'&&route.projection==='2d'){
      var size=map.getSize(),home=window.rmEarthHomeView(size.x,size.y),snap=map.options.zoomSnap;
      window.__rmInAutoZoom=true;map.options.zoomSnap=0;
      try{map.setView(home.center,home.zoom);window.__rmAutoZoomLast=home.zoom;}finally{map.options.zoomSnap=snap;window.__rmInAutoZoom=false;}
    }else ((window.__rmInAutoZoom = !0), map.setZoom(e), (window.__rmAutoZoomLast = e), (window.__rmInAutoZoom = !1));
  } catch (t) {
    try {
      window.__rmInAutoZoom = !1;
    } catch (t) {}
  }
}
(!(function () {
  try {
    if ("undefined" == typeof window) return;
    if (window.rmOnResize) return;
    var t = [],
      e = !1;
    function o() {
      e = !1;
      for (var o = 0; o < t.length; o++)
        try {
          t[o]();
        } catch (t) {}
    }
    ((window.rmOnResize = function (e) {
      try {
        if ("function" != typeof e) return;
        t.push(e);
      } catch (t) {}
    }),
      window.addEventListener("resize", function () {
        if (!e) {
          e = !0;
          try {
            requestAnimationFrame(o);
          } catch (t) {
            setTimeout(o, 0);
          }
        }
      }));
  } catch (r) {}
})(),
  (function () {
    try {
      if ("undefined" == typeof window) return;
      if (window.rmSafe) return;
      window.rmSafe = function (t, e) {
        try {
          return e();
        } catch (e) {
          return;
        }
      };
    } catch (t) {}
  })(),
  (function () {
    try {
      if ("undefined" == typeof window) return;
      if (window.rmBindPopup) return;
      window.rmBindPopup = function (t, e, o) {
        try {
          if (!t || !t.bindPopup) return;
          return ((o = o || {}).autoPan, (o.autoPan = !1), t.bindPopup(e, o));
        } catch (t) {}
      };
    } catch (t) {}
  })(),
  (function () {
    try {
      if ("undefined" == typeof window) return;
      if (window.rmPopupOpts && window.rmEnsurePopup && window.rmBindPopupNow) return;
      ((window.rmPopupOpts = function (t) {
        try {
          var e = {};
          return (
            (t = t || {}),
            (e.maxWidth = null == t.maxWidth ? 540 : t.maxWidth),
            (e.maxHeight = null == t.maxHeight ? 400 : t.maxHeight),
            (e.autoPan = !1),
            null != t.className && (e.className = t.className),
            null != t.closeButton && (e.closeButton = t.closeButton),
            null != t.closeOnClick && (e.closeOnClick = t.closeOnClick),
            null != t.keepInView && (e.keepInView = t.keepInView),
            null != t.offset && (e.offset = t.offset),
            null != t.minWidth && (e.minWidth = t.minWidth),
            null != t.maxWidth && (e.maxWidth = t.maxWidth),
            null != t.maxHeight && (e.maxHeight = t.maxHeight),
            e
          );
        } catch (t) {
          return { maxWidth: 540, maxHeight: 400, autoPan: !1 };
        }
      }),
        (window.rmEnsurePopup = function (t, e, o) {
          try {
            if (!t || !t.bindPopup) return;
            var r = function () {
              try {
                return "function" == typeof e ? e() : e;
              } catch (t) {
                return "string" == typeof e ? e : "";
              }
            };
            return (
              t.__rmEnsurePopup ||
                (t.__rmEnsurePopup = function () {
                  try {
                    if (t.getPopup && t.getPopup()) return;
                    var e = window.rmPopupOpts ? window.rmPopupOpts(o) : o || {};
                    "function" == typeof window.rmBindPopup ? window.rmBindPopup(t, r(), e) : t.bindPopup(r(), e);
                  } catch (t) {}
                }),
              r
            );
          } catch (t) {}
        }),
        (window.rmBindPopupNow = function (t, e, o) {
          try {
            if (!t) return;
            var r = "function" == typeof window.rmEnsurePopup ? window.rmEnsurePopup(t, e, o) : null;
            if (t.getPopup && t.getPopup())
              try {
                t.setPopupContent(r ? r() : "function" == typeof e ? e() : e);
              } catch (t) {}
            else
              try {
                t.__rmEnsurePopup && t.__rmEnsurePopup();
              } catch (t) {}
          } catch (t) {}
        }));
    } catch (t) {}
  })());
var map = (function(){
  var host=RMCore.map("map", { popupPanPadding: [60, 60], attributionControl: !1, zoomControl: !1 });
  var route=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
  if(route&&route.key==='earth'&&route.projection==='2d'){
    var size=host.getSize(),view=window.rmEarthHomeView(size.x,size.y),q=new URLSearchParams(location.search);
    if(!window.__rmEarthEntryHomePending&&['lat','lng','z'].every(function(k){return q.has(k)&&q.get(k)!==''&&Number.isFinite(Number(q.get(k)));}))
      view={center:[Number(q.get('lat')),Number(q.get('lng'))],zoom:Number(q.get('z'))};
    var snap=host.options.zoomSnap;host.options.zoomSnap=0;
    try{return host.setView(view.center,view.zoom);}finally{host.options.zoomSnap=snap;}
  }
  return host.setView([26,11],3);
})();
try {
  var __rmMapEl = map && map.getContainer ? map.getContainer() : null;
  __rmMapEl && ((__rmMapEl.tabIndex = -1), __rmMapEl.focus({ preventScroll: !0 }));
} catch (t) {}
(!(function () {
  try {
    var t = !1;
    function e(t) {
      try {
        return !!(t && t.ownerDocument && t.ownerDocument.contains(t));
      } catch (t) {
        return !1;
      }
    }
    function o() {
      t = !1;
      try {
        if (void 0 === map || !map) return;
        try {
          map.invalidateSize && map.invalidateSize({ pan: !1 });
        } catch (t) {}
        try {
          var o = map._layers || {};
          for (var r in o)
            if (Object.prototype.hasOwnProperty.call(o, r)) {
              var n = o[r];
              if (n && n.getTooltip) {
                var a = null;
                try {
                  a = n.getTooltip();
                } catch (t) {
                  a = null;
                }
                if (a) {
                  try {
                    var i = a._container;
                    if (i && !e(i)) {
                      try {
                        n.closeTooltip && n.closeTooltip();
                      } catch (t) {}
                      if (a.options && a.options.permanent)
                        try {
                          n.openTooltip && n.openTooltip();
                        } catch (t) {}
                      continue;
                    }
                  } catch (t) {}
                  try {
                    a.update && a.update();
                  } catch (t) {}
                }
              }
            }
        } catch (t) {}
        try {
          map._update && map._update();
        } catch (t) {}
      } catch (t) {}
    }
    function r() {
      try {
        if (t) return;
        ((t = !0), setTimeout(o, 0));
      } catch (e) {
        try {
          t = !1;
        } catch (t) {}
      }
    }
    try {
      window.addEventListener("focus", r);
    } catch (a) {}
    try {
      window.addEventListener("resize", r);
    } catch (i) {}
    try {
      document.addEventListener("visibilitychange", function () {
        try {
          document.hidden || r();
        } catch (t) {}
      });
    } catch (c) {}
    try {
      if (map && map.on) {
        function n(t) {
          try {
            var e = t && t.layer ? t.layer : null;
            if (e && "undefined" != typeof RMCore && RMCore && RMCore.Tooltip && e instanceof RMCore.Tooltip) return;
          } catch (t) {}
          r();
        }
        (map.on("layeradd", n),
          map.on("layerremove", n),
          map.on("baselayerchange", r),
          map.on("overlayadd", r),
          map.on("overlayremove", r));
      }
    } catch (s) {}
  } catch (l) {}
})(),
  (function () {
    try {
      function t() {
        try {
          try {
            var t = window.__rmCoordsMarker;
            if (t && map && map._popup && "function" == typeof t.getPopup) {
              var e = t.getPopup();
              if (e && map._popup === e) return;
            }
          } catch (t) {}
          map && map.closePopup && map.closePopup();
        } catch (t) {}
      }
      (map && map.on && (map.on("baselayerchange", t)),
        "undefined" != typeof document &&
          document &&
          document.addEventListener &&
          document.addEventListener(
            "click",
            function (e) {
              try {
                var o = e && e.target ? e.target : null;
                if (!o || !o.closest) return;
                if (
                  o.closest(
                    ".rm-share-control, .easy-button-button.rm-share-active, .rm-coords-share",
                  )
                )
                  return;
                o.closest(".mm-control-layers, .mm-control-layers-toggle") && t();
              } catch (t) {}
            },
            !0,
          ));
    } catch (e) {}
  })(),
  (function () {
    try {
      if (!map || !map.on) return;
      if (window.__rmZoomDetectInit) return;
      ((window.__rmZoomDetectInit = !0),
        map.on("zoomstart", function () {
          try {
            window.__rmInAutoZoom || (window.__rmUserZoomed = !0);
          } catch (t) {}
        }));
    } catch (t) {}
  })());
/* Popup URLs are built explicitly by the shared popup schema. */
function formatNumber(t) {
  if (null != t) {
    const [e, o = ""] = t.toString().split(".");
    return e.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (o ? `.${o}` : "");
  }
  return "N/A";
}
function rmAttributionVisibilityUpdate() {
  try {
    var t =
      map &&
      map.attributionControl &&
      map.attributionControl._attributions &&
      Object.keys(map.attributionControl._attributions).length;
    map.attributionControl._container.style.display = t ? "" : "none";
  } catch (t) {}
}
(!(function () {
  try {
    if (window.__rmWorldMouseClickFixInit) return;
    function t() {
      try {
        var t =
          "undefined" != typeof window && window.__rmLastBasemapName ? String(window.__rmLastBasemapName || "") : "";
        if ("Countries" === t || "Countries & Sea Zones" === t) return !0;
      } catch (t) {}
      try {
        var e =
          (location && location.pathname ? String(location.pathname) : "").replace(/^\/+/, "").split("/")[0] || "";
        if ("countries" === (e = String(e).toLowerCase()) || "eez" === e) return !0;
      } catch (t) {}
      return !1;
    }
    window.__rmWorldMouseClickFixInit = !0;
    var e = null,
      o = 0;
    !(function r(n) {
      try {
        if (
          (function () {
            try {
              if (window.__rmWorldMouseClickFixAttached) return !0;
              if (void 0 === map || !map || !map.getContainer) return !1;
              var r = map.getContainer();
              if (!r || !r.addEventListener) return !1;
              window.__rmWorldMouseClickFixAttached = !0;
              try {
                map.on("click", function () {
                  try {
                    o = Date.now();
                  } catch (t) {}
                });
              } catch (i) {}
              function n(t) {
                try {
                  if (t && t.pointerType) return "mouse" === String(t.pointerType);
                } catch (t) {}
                return !0;
              }
              function a(t) {
                try {
                  var e = t && t.target ? t.target : null;
                  if (!e) return null;
                  if (e.classList && e.classList.contains("mm-interactive")) return e;
                  if (e.closest) return e.closest(".mm-interactive") || null;
                } catch (t) {}
                return null;
              }
              return (
                r.addEventListener(
                  "pointerdown",
                  function (r) {
                    try {
                      if (!t()) return;
                      if (!n(r)) return;
                      var i = a(r);
                      if (!i) return void (e = null);
                      e = { t: Date.now(), x: r.clientX, y: r.clientY, target: i, clickTs: o };
                    } catch (t) {
                      e = null;
                    }
                  },
                  !0,
                ),
                r.addEventListener(
                  "pointerup",
                  function (r) {
                    try {
                      if (!e) return;
                      if (!t()) return void (e = null);
                      if (!n(r)) return void (e = null);
                      if (Date.now() - e.t > 700) return void (e = null);
                      var i = a(r);
                      if (!i || i !== e.target) return void (e = null);
                      if (
                        (function (t, e) {
                          try {
                            var o = t.x - e.x,
                              r = t.y - e.y;
                            return o * o + r * r;
                          } catch (t) {
                            return 999999;
                          }
                        })({ x: e.x, y: e.y }, { x: r.clientX, y: r.clientY }) > 4
                      )
                        return void (e = null);
                      if (o !== e.clickTs && o >= e.t) return void (e = null);
                      var c = i && null != i._rm_id ? i._rm_id : null,
                        s = null != c && map && map._targets ? map._targets[c] : null;
                      if (!s) return void (e = null);
                      var l = null;
                      try {
                        map && "function" == typeof map.mouseEventToLatLng && (l = map.mouseEventToLatLng(r));
                      } catch (t) {}
                      try {
                        "function" == typeof s.fire &&
                          s.fire("click", { latlng: l, originalEvent: r, target: s, layer: s });
                      } catch (t) {}
                    } catch (t) {}
                    e = null;
                  },
                  !0,
                ),
                !0
              );
            } catch (c) {
              return !1;
            }
          })()
        )
          return;
      } catch (t) {}
      n < 240 &&
        setTimeout(function () {
          r(n + 1);
        }, 50);
    })(0);
  } catch (r) {}
})(),
  RMCore.control.attribution({ position: "bottomleft" }).addTo(map),
  map.attributionControl.setPrefix("Map Data" + (window.rmDeployTime ? " (" + window.rmDeployTime + ")" : "") + ":"),
  map.on("layeradd layerremove baselayerchange overlayadd overlayremove", rmAttributionVisibilityUpdate),
  rmAttributionVisibilityUpdate(),
  // A layer can add its credit later, without an event of the map.
  (map.attributionControl._update = ((update) => function () { update.call(this); rmAttributionVisibilityUpdate(); })(map.attributionControl._update)),
  (window.__rmScaleFactor = 1),
  (window.__rmScaleHidden = !1),
  (RMCore.Control.RMScale = RMCore.Control.extend({
    options: { position: "bottomright", maxWidth: 195, minWidth: 120 },
    onAdd: function (t) {
      this._map = t;
      var e = RMCore.DomUtil.create("div", "mm-control-scale");
      return (
        (this._mLine = RMCore.DomUtil.create("div", "mm-control-scale-line", e)),
        t.on("zoomend resize", this._update, this),
        this._update(),
        e
      );
    },
    onRemove: function (t) {
      t.off("zoomend resize", this._update, this);
    },
    _isCzechSpace: function () {
      return document.documentElement.lang === "cs" || /^\/cz(?:\/|$)/.test(location.pathname);
    },
    _formatLightYearsLabel: function (t) {
      var e = Number(t);
      var cs = this._isCzechSpace();
      if (!isFinite(e) || e <= 0) return cs ? "0 svět. let" : "0 light years";
      if (cs) {
        if (e >= 1e9) return (Math.round((e / 1e9) * 10) / 10).toLocaleString("cs-CZ") + " mld. svět. let";
        if (e >= 1e6) return (Math.round((e / 1e6) * 10) / 10).toLocaleString("cs-CZ") + " mil. svět. let";
        return e.toLocaleString("cs-CZ", { maximumFractionDigits: e < 10 ? 1 : 0 }) + " svět. let";
      }
      if (e >= 1e9) {
        var o = Math.round((e / 1e9) * 10) / 10;
        return (o % 1 == 0 ? String(Math.round(o)) : o.toFixed(1)) + " billion light years";
      }
      if (e >= 1e6) {
        var r = Math.round((e / 1e6) * 10) / 10;
        return (r % 1 == 0 ? String(Math.round(r)) : r.toFixed(1)) + " million light years";
      }
      return e >= 1e3
        ? String(Math.round(e)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " light years"
        : e < 1 || (e < 10 && e % 1 != 0)
          ? e.toFixed(1) + " light years"
          : String(e) + " light years";
    },
    _updateLightYearScaleFromPixels: function (t) {
      var e = this._map.getSize().y / 2,
        o = this.options.maxWidth,
        r = this.options.minWidth || 0,
        n = this._map && "function" == typeof this._map.getZoom ? this._map.getZoom() : 3,
        a = this._map.containerPointToLayerPoint([0, e]),
        i = this._map.containerPointToLayerPoint([o, e]),
        c = Math.sqrt(Math.pow(i.x - a.x, 2) + Math.pow(i.y - a.y, 2)) * (t / Math.pow(2, n - 3));
      if (!isFinite(c) || c <= 0) return !1;
      var s = this._getRoundNumAny(c),
        l = (o * s) / c;
      if (l < r) {
        var u = r / l;
        ((l = r), (s = this._getRoundNumAny(s * u)));
      }
      this._mLine.style.width = l + "px";
      this._mLine.innerHTML = this._formatLightYearsLabel(s);
      this._mLine.title = this._isCzechSpace() ? "Vzdálenost na mapě" : "Distance at the centre plane of the 3D view";
      return !0;
    },
    _update: function () {
      if (this._map && this._mLine)
        if (window.__rmScaleHidden) this._mLine.style.display = "none";
        else {
          this._mLine.style.display = "";
          var t = this._map.getSize().y / 2,
            e = this.options.maxWidth,
            o = this.options.minWidth || 0,
            r = this._map.containerPointToLatLng([0, t]),
            n = this._map.containerPointToLatLng([e, t]),
            a = window.__rmScaleMode || "metric";
          if ("ly_stars" === a) {
            var i = n.lng - r.lng,
              c = n.lat - r.lat,
              s = (Math.sqrt(i * i + c * c) / 10) * 0.9161644382330052;
            if (!isFinite(s) || s <= 0) return;
            var l = this._getRoundNumAny(s);
            if ((H = (e * l) / s) < o) {
              var u = o / H;
              ((H = o), (l = this._getRoundNumAny(l * u)));
            }
            this._mLine.style.width = H + "px";
            this._mLine.innerHTML = this._formatLightYearsLabel(l);
            this._mLine.title = this._isCzechSpace() ? "Vzdálenost na mapě" : "Distance at the centre plane of the 3D view";
            return;
          }
          if (!(
            ("ly_mw" === a && this._updateLightYearScaleFromPixels(99.60951889781184)) ||
            ("ly_localgroup" === a && this._updateLightYearScaleFromPixels(7353.333333333333)) ||
            ("ly_laniakea" === a && this._updateLightYearScaleFromPixels(378666.6666666667)) ||
            ("ly_universe" === a && this._updateLightYearScaleFromPixels(101525828.18472767))
          )) {
            if ("km_balls" === a) {
              var m = "undefined" != typeof window && window.RM_BALLS_DATA ? window.RM_BALLS_DATA : null,
                d = !1,
                p = (m && (Number(m.__PX_PER_AU_EFFECTIVE) || Number(m.PX_PER_AU))) || 130,
                f = (m && (Number(m.__AU_KM_EFFECTIVE) || Number(m.AU_KM))) || 149597870.7,
                y = 0;
              if (!(isFinite(y) && y > 0)) {
                var F =
                  Math.abs(n.lng - r.lng) *
                  ((2 * ((m && (Number(m.__HALF_EXTENT_EFFECTIVE) || Number(m.HALF_EXTENT))) || 9600)) / 360);
                y = (F / p) * f;
              }
              if (!isFinite(y) || y <= 0) return;
              var z = this._getRoundNumAny(y),
                O = (e * z) / y;
              if (O < o) {
                var R = o / O;
                ((O = o), (z = this._getRoundNumAny(z * R)));
              }
              return (
                (this._mLine.style.width = O + "px"),
                void (this._mLine.innerHTML =
                  z >= 5e5 ? (z / 1e6).toFixed(1) + " mil. km" : z >= 1000 ? (z / 1e3).toFixed(z >= 10000 ? 0 : 1) + " tis. km" : Math.round(z) + " km")
              );
            }
            var V = this._map.distance(r, n) * (window.__rmScaleFactor || 1);
            if (isFinite(V) && !(V <= 0)) {
              var H,
                U = this._getRoundNum(V);
              ((H = (e * U) / V) < o && ((u = o / H), (H = o), (U = this._getRoundNum(U * u))),
                (this._mLine.style.width = H + "px"),
                (this._mLine.innerHTML = U >= 1e3 ? U / 1e3 + " km" : U + " m"));
            }
          }
        }
    },
    _getRoundNum: function (t) {
      var e = Math.pow(10, (Math.floor(t) + "").length - 1),
        o = t / e;
      return e * (o >= 10 ? 10 : o >= 5 ? 5 : o >= 3 ? 3 : o >= 2 ? 2 : 1);
    },
    _getRoundNumAny: function (t) {
      if (!isFinite(t) || t <= 0) return 0;
      var e = Math.pow(10, Math.floor(Math.log(t) / Math.LN10));
      (isFinite(e) && 0 !== e) || (e = 1);
      var o = t / e;
      return e * (o >= 10 ? 10 : o >= 5 ? 5 : o >= 3 ? 3 : o >= 2 ? 2 : o >= 1.5 ? 1.5 : 1);
    },
  })),
  (window.__rmScaleControl = new RMCore.Control.RMScale({ maxWidth: 195, position: "bottomleft" }).addTo(map)),
  (function () {
    var t = 6378137,
      e = { Mars: 3389500 / t, Moon: 1737400 / t },
      o = { "Solar System": !0 };
    map.on("baselayerchange", function (t) {
      var r = t && t.name ? String(t.name) : "";
      ((window.__rmScaleMode = "metric"),
        (window.__rmScaleHidden = !!o[r]),
        (window.__rmScaleFactor = e[r] || 1),
        "Nearest Stars" === r
          ? ((window.__rmScaleHidden = !1), (window.__rmScaleMode = "ly_stars"), (window.__rmScaleFactor = 1))
          : "Milky Way" === r
            ? ((window.__rmScaleHidden = !1), (window.__rmScaleMode = "ly_mw"), (window.__rmScaleFactor = 1))
            : "Local Galaxies" === r
              ? ((window.__rmScaleHidden = !1), (window.__rmScaleMode = "ly_localgroup"), (window.__rmScaleFactor = 1))
              : "Laniakea Supercluster" === r
                ? ((window.__rmScaleHidden = !1), (window.__rmScaleMode = "ly_laniakea"), (window.__rmScaleFactor = 1))
                : "Universe" === r
                  ? ((window.__rmScaleHidden = !1),
                    (window.__rmScaleMode = "ly_universe"),
                    (window.__rmScaleFactor = 1))
                  : "Solar System" !== r ||
                    ((window.__rmScaleHidden = !1), (window.__rmScaleMode = "km_balls"), (window.__rmScaleFactor = 1)),
        window.__rmScaleControl && window.__rmScaleControl._update && window.__rmScaleControl._update());
    });
  })(),
  (function () {
    try {
      if (
        RMCore &&
        RMCore.Control &&
        RMCore.Control.Zoom &&
        RMCore.Control.Zoom.prototype &&
        !RMCore.Control.Zoom.prototype.__rmSvgNoTextPatched
      ) {
        var t = RMCore.Control.Zoom.prototype._createButton;
        ((RMCore.Control.Zoom.prototype._createButton = function (e, o, r, n, a, i) {
          var c = t.call(this, "", o, r, n, a, i);
          try {
            (c && c.replaceChildren && c.replaceChildren(), c && ((c.innerHTML = ""), (c.textContent = "")));
          } catch (t) {}
          return c;
        }),
          (RMCore.Control.Zoom.prototype.__rmSvgNoTextPatched = !0));
      }
    } catch (t) {}
  })());
var zoomHome = RMCore.Control.zoomHome();
zoomHome.addTo(map);
try {
  window.rmZoomHomeReset = function (t) {
    try {
      t = t || map;
      try {
        if (t && t.closePopup) t.closePopup();
        if (window.layer_countries_globe && window.layer_countries_globe._closePopupAndUrl)
          window.layer_countries_globe._closePopupAndUrl();
        if (window.layer_earth_globe && window.layer_earth_globe._closePopupAndUrl)
          window.layer_earth_globe._closePopupAndUrl();
      } catch (_eCloseHomePopup) {}
      var mobileHome = !!(t && t.getSize && t.getSize().x <= 1000);
      function fittedZoom(bounds, fallback) {
        try {
          if (mobileHome && t && t.getBoundsZoom && bounds) {
            var z = t.getBoundsZoom(bounds, false, RMCore.point(12, 56));
            if (isFinite(z)) return z;
          }
        } catch (_eFitHome) {}
        return fallback;
      }
      function worldBounds() {
        try {
          if (t && t.options && t.options.maxBounds) return RMCore.latLngBounds(t.options.maxBounds);
        } catch (_eMaxHome) {}
        return RMCore.latLngBounds([[-82, -180], [82, 180]]);
      }
      var e = "";
      try {
        e = String(window.__rmLastBasemapName || "");
      } catch (n) {
        e = "";
      }
      function o(e) {
        try {
          return !!(e && t && t.hasLayer && t.hasLayer(e));
        } catch (t) {}
        return !1;
      }
      function r(t) {
        try {
          var e = new URLSearchParams(location.search || "");
          (e.delete("lat"),
            e.delete("lng"),
            e.delete("z"),
            e.delete("moon"),
            e.delete("mars"),
            e.delete("countries"),
            e.delete("earth"));
          var o = "function" == typeof rmQsWithLb ? rmQsWithLb(e) : e.toString();
          history.replaceState(null, "", "/" + t + (o ? "?" + o : "") + (location.hash || ""));
        } catch (t) {}
      }
      var globeHomes = [
        [window.layer_countries_globe, "Countries", "earth"],
        [window.layer_eez_globe, "Countries", "earth"],
        [window.layer_earth_globe, "Earth", "earth"],
        [window.layer_moon_globe, "Moon", "moon"],
        [window.layer_mars_globe, "Mars", "mars"]
      ];
      for (var homeIndex = 0; homeIndex < globeHomes.length; homeIndex++) {
        var homeEntry = globeHomes[homeIndex];
        if (!o(homeEntry[0]) || !homeEntry[0].setViewLatLng) continue;
        var globeHome = window.rmDefaultViewForBasemap(homeEntry[1], "globe");
        homeEntry[0].setViewLatLng(globeHome.center[0], globeHome.center[1], globeHome.zoom, false);
        t.setView(globeHome.center, globeHome.zoom, { animate: false });
        r(homeEntry[2]);
        if (homeEntry[0]._syncUrl) homeEntry[0]._syncUrl(true);
        return true;
      }
      var activeRoute=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);
      if(activeRoute&&activeRoute.key==='earth'&&activeRoute.projection==='2d'){
        var size=t.getSize(),earthHome=window.rmEarthHomeView(size.x,size.y),snap=t.options.zoomSnap;
        t.options.zoomSnap=0;
        try{t.setView(earthHome.center,earthHome.zoom,{animate:false});}finally{t.options.zoomSnap=snap;}
        return true;
      }
      var flatHome = window.rmDefaultViewForBasemap(e);
      var homeZoom = flatHome.zoom;
      if (e === "Countries" || e === "Earth" || e === "")
        homeZoom = mobileHome ? homeZoom : fittedZoom(worldBounds(), homeZoom);
      t.setView(flatHome.center, homeZoom, { animate: false });
      return true;
    } catch (w) {}
    return !1;
  };
} catch (t) {}
function rmShowGeolocateToast(t) {
  try {
    var e = "rm-geolocate-toast",
      o = document.getElementById(e);
    (o ||
      (((o = document.createElement("div")).id = e),
      (o.className = "rm-geolocate-toast"),
      document.body.appendChild(o)),
      (o.textContent = String(t || "Location is unavailable right now.")),
      o.classList.add("is-visible"));
    try {
      clearTimeout(window.__rmGeolocateToastTimer);
    } catch (t) {}
    window.__rmGeolocateToastTimer = setTimeout(function () {
      try {
        o.classList.remove("is-visible");
      } catch (t) {}
    }, 3e3);
  } catch (t) {}
}
function rmShareUrl(t) {
  function state(open) {
    document.body.classList.toggle("rm-share-dialog-open",open);
    document.querySelectorAll(".rm-share-control .easy-button-button").forEach(function(b){b.setAttribute("aria-pressed",String(open));});
  }
  state(false);
  try {
    t=String(t||location.href);
    if(!t)return;
    if(typeof navigator.share==="function"){
      state(true);
      try{return Promise.resolve(navigator.share({title:document.title||"More Maps",url:t})).catch(function(){}).finally(function(){state(false);});}
      catch(e){state(false);return;}
    }
    if(navigator.clipboard&&typeof navigator.clipboard.writeText==="function")return navigator.clipboard.writeText(t).catch(function(){});
    window.prompt("Copy URL:",t);
  }catch(e){state(false);}
}
(!(function () {
  try {
    function t() {
      try {
        [
          [".mm-control-zoom-in", "Zoom in"],
          [".mm-control-zoomhome-home", "Home"],
          [".mm-control-zoom-out", "Zoom out"],
        ].forEach(function (t) {
          try {
            var e = document && document.querySelectorAll ? document.querySelectorAll(t[0]) : [];
            if (!e || !e.length) return;
            e.forEach(function (e) {
              try {
                if (e.childNodes && e.childNodes.length) {
                  if (e.replaceChildren) e.replaceChildren();
                  else while (e.firstChild) e.removeChild(e.firstChild);
                }
                if (e.getAttribute("data-rm-svg-only") !== "1") e.setAttribute("data-rm-svg-only", "1");
                var label = t[1] === "Home" && (document.documentElement.lang === "cs" || /^\/cz(?:\/|$)/.test(location.pathname)) ? "Domů" : t[1];
                if (e.getAttribute("aria-label") !== label) e.setAttribute("aria-label", label);
                if (e.getAttribute("title") !== label) e.setAttribute("title", label);
              } catch (t) {}
            });
          } catch (t) {}
        });
        try {
          map &&
            map.zoomControl &&
            (map.zoomControl._zoomInButton &&
              map.zoomControl._zoomInButton.childNodes.length &&
              map.zoomControl._zoomInButton.replaceChildren(),
            map.zoomControl._zoomOutButton &&
              map.zoomControl._zoomOutButton.childNodes.length &&
              map.zoomControl._zoomOutButton.replaceChildren());
        } catch (t) {}
      } catch (t) {}
    }
    t();
    try {
      requestAnimationFrame(t);
    } catch (e) {}
    try {
      setTimeout(t, 0);
    } catch (o) {}
    try {
      setTimeout(t, 120);
    } catch (r) {}
    try {
      setTimeout(t, 500);
    } catch (n) {}
    try {
      window.addEventListener("load", t, { passive: !0 });
    } catch (i) {}
    try {
      map.on("zoomend layeradd baselayerchange resize", t);
    } catch (c) {}
    try {
      new MutationObserver(function () {
        try {
          t();
        } catch (t) {}
      }).observe(document.body, { childList: !0, subtree: !0, characterData: !0 });
    } catch (s) {}
  } catch (l) {}
})(),
  (lc = RMCore.control
    .locate({
      strings: { title: "My location", stopTitle: "Stop following my location" },
      onLocationError: function (t) {
        try {
          rmShowGeolocateToast(
            t && 1 === Number(t.code) ? "Location access was blocked." : "Location is unavailable right now.",
          );
        } catch (t) {}
      },
      locateOptions: { maxZoom: 6 },
    })
    .addTo(map)),
  (function () {
    try {
      if (!map || !lc) return;
      var t = {
          Moon: !0,
          Mars: !0,
          "Solar System": !0,
          "Nearest Stars": !0,
          "Milky Way": !0,
          "Local Galaxies": !0,
          "Laniakea Supercluster": !0,
          "Universe": !0,
        },
        e = { Moon: !0, Mars: !0 },
        o = {
          "Nearest Stars": [2.80674, 1.84297],
          "Milky Way": [-14, 0],
          "Local Galaxies": [8.48935, 34.22791],
          "Laniakea Supercluster": [44.9292, 0.04154],
          "Universe": [25, 0],
          "Solar System": [41.312569, -2.365794],
        },
        r = !1,
        n = null,
        a = !1,
        i = !1,
        c = "pane_space_locate_top";
      function s() {
        try {
          return "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
            ? String(window.rmCurrentBasemapName() || "")
            : String((window && window.__rmLastBasemapName) || "");
        } catch (t) {
          return "";
        }
      }
      function l(e) {
        return !!t[String(e || "")];
      }
      function u(t) {
        return !!e[String(t || "")];
      }
      function m() {
        try {
          map.getPane(c) || map.createPane(c);
          var t = map.getPane(c);
          t && t.style && ((t.style.zIndex = "5000"), (t.style.pointerEvents = "none"));
        } catch (t) {}
      }
      function d(t) {
        try {
          if (!lc || !lc._container) return;
          lc._container.style.display = u(t) ? "none" : "";
        } catch (t) {}
      }
      function p() {
        try {
          n && map && map.removeLayer && map.hasLayer(n) && map.removeLayer(n);
        } catch (t) {}
        ((n = null), (r = !1));
        try {
          lc && lc._cleanClasses && lc._cleanClasses();
        } catch (t) {}
      }
      function f() {
        try {
          lc && lc.stop && lc.stop();
        } catch (t) {}
        (p(), w(), g());
      }
      function y() {
        try {
          var t = window.layer_countries_globe;
          return t &&
            map &&
            (t._map === map ||
              (map.hasLayer && map.hasLayer(t)) ||
              (window.__rmGroups &&
                window.__rmGroups.countries &&
                window.__rmGroups.countries.hasLayer &&
                window.__rmGroups.countries.hasLayer(t)))
            ? t
            : null;
        } catch (t) {}
        return null;
      }
      function h(t) {
        try {
          var e = y();
          if (!e || !t) return !1;
          var o = RMCore.latLng(Number(t.lat), Number(t.lng));
          if (!isFinite(o.lat) || !isFinite(o.lng)) return !1;
          try {
            if (e.focusLocateLatLng && e.focusLocateLatLng(o, 6, !0)) {
              try {
                lc && lc._setClasses && lc._setClasses("active");
              } catch (t) {}
              return ((a = !0), !0);
            }
          } catch (t) {}
          try {
            e.setLocateLatLng && e.setLocateLatLng(o);
          } catch (t) {}
          try {
            e.setViewLatLng && e.setViewLatLng(o.lat, o.lng, 6, !0);
          } catch (t) {}
          try {
            map && map.setView && map.setView([o.lat, o.lng], 6, { animate: !1 });
          } catch (t) {}
          try {
            lc && lc._setClasses && lc._setClasses("active");
          } catch (t) {}
          return ((a = !0), !0);
        } catch (t) {}
        return !1;
      }
      function w() {
        try {
          var t = window.layer_countries_globe;
          t && t.setLocateLatLng && t.setLocateLatLng(null);
        } catch (t) {}
        a = !1;
        try {
          lc && lc._cleanClasses && lc._cleanClasses();
        } catch (t) {}
      }
      try {
        window.rmCountriesGlobeLocateClear = w;
      } catch (T) {}
      function _() {
        try {
          if ("Countries" !== s()) return !1;
          var t = window.__rmGroups && window.__rmGroups.countries ? window.__rmGroups.countries : null;
          if (!t || !t.hasLayer) return !1;
          if (window.layer_countries_spheres && t.hasLayer(window.layer_countries_spheres)) return !0;
          if (window.layer_countries_spheres_svg && t.hasLayer(window.layer_countries_spheres_svg)) return !0;
        } catch (t) {}
        return !1;
      }
      function v(t) {
        try {
          if (!t || "function" != typeof window.rmProjectCountriesSpheresLatLng) return !1;
          var e = RMCore.latLng(Number(t.lat), Number(t.lng));
          if (!isFinite(e.lat) || !isFinite(e.lng)) return !1;
          var o = window.rmProjectCountriesSpheresLatLng(e.lng, e.lat);
          if (!o) return !1;
          (m(),
            p(),
            w(),
            (n = RMCore.circleMarker(o, {
              pane: c,
              radius: 8,
              color: "#ffffff",
              weight: 3,
              fillColor: "#236b38",
              fillOpacity: 1,
              opacity: 1,
              interactive: !1,
            }).addTo(map)));
          try {
            map && map.flyTo
              ? map.flyTo(o, 5, { animate: !0, duration: 1.2 })
              : map && map.setView && map.setView(o, 5);
          } catch (t) {}
          ((i = !0), (r = !0));
          try {
            lc && lc._setClasses && lc._setClasses("active");
          } catch (t) {}
          return !0;
        } catch (t) {}
        return !1;
      }
      function g() {
        try {
          i && p();
        } catch (t) {}
        i = !1;
        try {
          lc && lc._cleanClasses && lc._cleanClasses();
        } catch (t) {}
      }
      try {
        window.rmCountriesSpheresLocateClear = g;
      } catch (S) {}
      var b = s();
      (d(b), m());
      try {
        var C = lc._onClick ? lc._onClick.bind(lc) : null;
        lc._onClick = function () {
          var t = s();
          if ((d(t), u(t))) f();
          else if (
            (function (t) {
              return Object.prototype.hasOwnProperty.call(o, String(t || ""));
            })(t)
          )
            r
              ? p()
              : (function (t) {
                  try {
                    var e = o[String(t || "")];
                    if (!e) return;
                    (m(),
                      p(),
                      (n = RMCore.circleMarker(e, {
                        pane: c,
                        radius: 8,
                        color: "#ffffff",
                        weight: 3,
                        fillColor: "#236b38",
                        fillOpacity: 1,
                        opacity: 1,
                        interactive: !1,
                      }).addTo(map)));
                    try {
                      map && map.flyTo
                        ? (t === "Solar System" && window.rmSolar2DFly ? window.rmSolar2DFly(e, 17.563782643082572) : map.flyTo(e, 5, { animate: !0, duration: 1.2 }))
                        : map && map.setView && map.setView(e, t === "Solar System" ? 17.563782643082572 : 5);
                    } catch (t) {}
                    r = !0;
                    try {
                      lc && lc._setClasses && lc._setClasses("active");
                    } catch (t) {}
                  } catch (t) {}
                })(t);
          else if ("Countries" === t && _()) {
            if (i) return void g();
            try {
              if (!navigator || !navigator.geolocation)
                return void rmShowGeolocateToast("Location is unavailable right now.");
              navigator.geolocation.getCurrentPosition(
                function (t) {
                  try {
                    var e = t && t.coords ? t.coords : null;
                    if (!e) return;
                    v({ lat: e.latitude, lng: e.longitude });
                  } catch (t) {}
                },
                function (t) {
                  try {
                    rmShowGeolocateToast(
                      t && 1 === Number(t.code) ? "Location access was blocked." : "Location is unavailable right now.",
                    );
                  } catch (t) {}
                },
                { enableHighAccuracy: !1, timeout: 1e4, maximumAge: 6e4 },
              );
            } catch (t) {
              rmShowGeolocateToast("Location is unavailable right now.");
            }
          } else {
            if ("Countries" !== t || !y()) return (w(), p(), C ? C() : void 0);
            if ((p(), a)) return void w();
            try {
              if (!navigator || !navigator.geolocation)
                return void rmShowGeolocateToast("Location is unavailable right now.");
              navigator.geolocation.getCurrentPosition(
                function (t) {
                  try {
                    var e = t && t.coords ? t.coords : null;
                    if (!e) return;
                    h({ lat: e.latitude, lng: e.longitude });
                  } catch (t) {}
                },
                function (t) {
                  try {
                    rmShowGeolocateToast(
                      t && 1 === Number(t.code) ? "Location access was blocked." : "Location is unavailable right now.",
                    );
                  } catch (t) {}
                },
                { enableHighAccuracy: !1, timeout: 1e4, maximumAge: 6e4 },
              );
            } catch (t) {
              rmShowGeolocateToast("Location is unavailable right now.");
            }
          }
        };
      } catch (P) {}
      (map.on("baselayerchange", function (t) {
        try {
          var e = t && t.name ? String(t.name) : "",
            o = String(b || "");
          (o !== e && (l(o) || l(e)) && f(),
            "Countries" === o && "Countries" !== e && w(),
            "Countries" === o && "Countries" !== e && g(),
            (b = e),
            d(e));
        } catch (t) {}
      }),
        map.on("layerremove", function (t) {
          try {
            (t && t.layer && t.layer === window.layer_countries_globe && w(),
              t &&
                t.layer &&
                (t.layer === window.layer_countries_spheres || t.layer === window.layer_countries_spheres_svg) &&
                g());
          } catch (t) {}
        }),
        map.on("locationfound", function (t) {
          try {
            if ("Countries" !== s()) return;
            var e = t && t.latlng ? t.latlng : null;
            if (!e) return;
            if (_()) return void v(e);
            h(e);
          } catch (t) {}
        }));
    } catch (E) {}
  })(),
  (function () {
    var t = !1,
      e = !1,
      o = !1,
      r = !1,
      n = null,
      a = null,
      i = null,
      c = null,
      s = "",
      l = "";
    function u(t) {
      try {
        return ((t = Number(t)), isFinite(t) ? ((((t + 180) % 360) + 360) % 360) - 180 : 0);
      } catch (t) {
        return 0;
      }
    }
    function m() {
      try {
        if ("undefined" == typeof window) return !1;
        if (
          "Countries" !==
          ("function" == typeof window.rmCurrentBasemapName
            ? String(window.rmCurrentBasemapName() || "")
            : String((window && window.__rmLastBasemapName) || ""))
        )
          return !1;
        if (
          window.layer_countries_globe &&
          map &&
          "function" == typeof map.hasLayer &&
          map.hasLayer(window.layer_countries_globe)
        )
          return !0;
        if ("undefined" != typeof location && location && "string" == typeof location.search)
          return "1" === new URLSearchParams(location.search || "").get("g");
      } catch (t) {}
      return !1;
    }
    function d(t) {
      try {
        return t
          ? (function () {
              try {
                if (
                  "Countries" !==
                  ("undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
                    ? String(window.rmCurrentBasemapName() || "")
                    : String((window && window.__rmLastBasemapName) || ""))
                )
                  return !1;
                var t = window.__rmGroups && window.__rmGroups.countries ? window.__rmGroups.countries : null;
                if (!t || !t.hasLayer) return !1;
                if (window.layer_countries_spheres && t.hasLayer(window.layer_countries_spheres)) return !0;
                if (window.layer_countries_spheres_svg && t.hasLayer(window.layer_countries_spheres_svg)) return !0;
              } catch (t) {}
              return !1;
            })() && "function" == typeof window.rmUnprojectCountriesSpheresLatLng
            ? window.rmUnprojectCountriesSpheresLatLng(t)
            : RMCore.latLng(Number(t.lat), Number(t.lng))
          : null;
      } catch (t) {}
      return null;
    }
    function p(t, e) {
      try {
        if (!t || "undefined" == typeof history || !history.replaceState || "undefined" == typeof location) return;
        var o = new URLSearchParams(location.search || "");
        if (m()) (o.set("plat", String(Number(t.lat).toFixed(6))), o.set("plng", String(Number(t.lng).toFixed(6))));
        else {
          try {
            map && "function" == typeof map.getZoom && o.set("z", String(map.getZoom()));
          } catch (t) {}
          (o.set("lat", String(Number(t.lat).toFixed(6))), o.set("lng", String(Number(t.lng).toFixed(6))));
          try {
            (o.delete("plat"), o.delete("plng"));
          } catch (t) {}
        }
        o.set("p", "1");
        try {
          var r = String(null == e ? l : e);
          (r = r.slice(0, 200)) ? o.set("t", r) : o.delete("t");
        } catch (t) {
          try {
            o.delete("t");
          } catch (t) {}
        }
        var n = o.toString();
        history.replaceState(null, "", location.pathname + (n ? "?" + n : "") + (location.hash || ""));
      } catch (t) {}
    }
    function f() {
      if (a) return a;
      try {
        a = RMCore.divIcon({
          className: "",
          html: '<div class="rm-coords-marker"><span></span></div>',
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        });
      } catch (t) {
        a = null;
      }
      return a;
    }
    function y(t, a, i, c) {
      try {
        window.__rmCoordsInternalClearing = 1;
      } catch (C) {}
      try {
        ((o = !0), n && map && map.removeLayer && map.removeLayer(n));
      } catch (T) {}
      try {
        window.__rmCoordsMarker && (window.__rmCoordsMarker = null);
      } catch (S) {}
      try {
        window.__rmCoordsInternalClearing = 0;
      } catch (P) {}
      ((o = !1), (n = null));
      try {
        if (!t || !map) return;
        try {
          l = a ? String(l || s || "").slice(0, 200) : "";
        } catch (E) {
          l = "";
        }
        var y = RMCore.latLng(Number(t.lat), u(t.lng)),
          _ = i ? RMCore.latLng(Number(i.lat), u(i.lng)) : d(y);
        if (!_) return;
        try {
          if (window.rmSpaceGlobeShowCoordsPopup && window.rmSpaceGlobeShowCoordsPopup(_)) {
            a || p(y, l);
            return;
          }
        } catch (R) {}
        (n = RMCore.marker(y, { draggable: !0, icon: f() || void 0 }).addTo(map)).__rmCoordsDisplayLatLng = _;
        var v = !1;
        try {
          v = !(!c || !c.noHostPopup);
        } catch (M) {}
        try {
          v || (v = m());
        } catch (N) {}
        try {
          n && n.options && (n.options.__rmTopTool = "coords");
        } catch (I) {}
        try {
          window.__rmCoordsMarker = n;
        } catch (x) {}
        function g(t) {
          try {
            var e = Number(t);
            return isFinite(e) ? e.toFixed(6) : "";
          } catch (t) {
            return "";
          }
        }
        function b(t, e) {
          var o = d(t) || t;
          try {
            n && n.__rmCoordsDisplayLatLng && (o = n.__rmCoordsDisplayLatLng);
          } catch (t) {}
          var r = g(o.lat) + ", " + g(o.lng),
            a = "",
            i = "",
            c = !1;
          try {
            a = String(null == e ? l : e).slice(0, 200);
          } catch (t) {
            a = "";
          }
          try {
            i =
              "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
                ? String(window.rmCurrentBasemapName() || "")
                : "";
          } catch (t) {
            i = "";
          }
          c =
            "Moon" === i ||
            "Mars" === i ||
            "Solar System" === i ||
            "Nearest Stars" === i ||
            "Milky Way" === i ||
            "Local Galaxies" === i ||
            "Laniakea Supercluster" === i ||
            "Universe" === i;
          try {
            if (!c && "undefined" != typeof location && location && "string" == typeof location.pathname) {
              var s = location.pathname.toLowerCase();
              (0 !== s.indexOf("/local-group") &&
                0 !== s.indexOf("/laniakea") &&
                0 !== s.indexOf("/universe") &&
                0 !== s.indexOf("/milkyway") &&
                0 !== s.indexOf("/stars") &&
                0 !== s.indexOf("/solar") &&
                0 !== s.indexOf("/moon") &&
                0 !== s.indexOf("/mars")) ||
                (c = !0);
            }
          } catch (t) {}
          return (
            '<div class="rm-coords-pop">' +
            (c ? "" : '<div class="rm-coords-pop-coords">' + r + "</div>") +
            '<div class="rm-coords-pop-textwrap"><textarea class="rm-coords-pop-text" maxlength="200" rows="3" placeholder="Type a note…">' +
            (function (t) {
              try {
                return (t = String(null == t ? "" : t))
                  .replace(/&/g, "&amp;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;")
                  .replace(/"/g, "&quot;")
                  .replace(/'/g, "&#39;");
              } catch (t) {
                return "";
              }
            })(a) +
            '</textarea><span class="rm-coords-pop-cursor">|</span></div><div class="rm-coords-pop-actions">' +
            (c
              ? ""
              : '<button type="button" class="rm-coords-pop-btn rm-coords-pop-copy" data-act="copy" aria-label="Copy Coordinates"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 1H4a2 2 0 0 0-2 2v12h2V3h12V1zm4 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h12v14z"/></svg><span>Copy Coordinates</span></button>') +
            '<button type="button" class="rm-coords-pop-btn rm-coords-pop-share" data-act="share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.27 3.27 0 0 0 0-1.39l7.02-4.11A2.99 2.99 0 1 0 14 5a3 3 0 0 0 .05.52L7.03 9.63a3 3 0 1 0 0 4.74l7.02 4.11c-.03.17-.05.34-.05.52a3 3 0 1 0 3-2.92z"/></svg><span>Share</span></button></div></div>'
          );
        }
        try {
          window.rmCoordsBuildPopupHtml = b;
        } catch (B) {}
        if (!v) {
          n.bindPopup(b(n.getLatLng(), l), {
            className: "rm-coords-popup",
            closeButton: !0,
            autoClose: !1,
            closeOnClick: !1,
            offset: [0, -12],
            maxWidth: 540,
          });
          try {
            n.once("popupopen", function () {
              try {
                map && "function" == typeof map.panTo && map.panTo(n.getLatLng(), { animate: !1, noMoveStart: !0 });
              } catch (t) {}
            });
          } catch (A) {}
          try {
            n.on("popupclose", function () {
              try {
                if (o) return;
                if (e && !r) {
                  try {
                    if (!window.__rmCoordsUserPopupClose || Date.now() - window.__rmCoordsUserPopupClose > 800) return;
                  } catch (t) {
                    return;
                  }
                  try {
                    if ("undefined" != typeof window && "function" == typeof window.rmCoordsTopEnable) {
                      window.rmCoordsTopEnable(!1);
                      try {
                        "function" == typeof window.__rmTopToolsRefreshInteractivity &&
                          window.__rmTopToolsRefreshInteractivity();
                      } catch (t) {}
                      try {
                        "function" == typeof window.__rmNowTopToolCursor &&
                          (window.__rmNowTopToolCursor(),
                          setTimeout(window.__rmNowTopToolCursor, 0),
                          setTimeout(window.__rmNowTopToolCursor, 40));
                      } catch (t) {}
                      return;
                    }
                  } catch (t) {}
                  e = !1;
                  try {
                    "undefined" != typeof document &&
                      document.body &&
                      document.body.classList &&
                      (document.body.classList.remove("rm-coords-active"),
                      document.body.classList.remove("rm-toptool-active"),
                      document.body.classList.remove("rm-toptool-active"));
                  } catch (t) {}
                  w(
                    "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
                      ? window.rmCurrentBasemapName()
                      : "",
                  );
                  try {
                    "undefined" != typeof window &&
                      "function" == typeof window.__rmTopToolsRefreshInteractivity &&
                      window.__rmTopToolsRefreshInteractivity();
                  } catch (t) {}
                  try {
                    "undefined" != typeof window &&
                      "function" == typeof window.__rmNowTopToolCursor &&
                      window.__rmNowTopToolCursor();
                  } catch (t) {}
                  try {
                    void 0 !== __rmTopCoordsBtn &&
                      __rmTopCoordsBtn &&
                      "function" == typeof __rmTopCoordsBtn.state &&
                      __rmTopCoordsBtn.state("rm-topcoords-off");
                  } catch (t) {}
                  return void h();
                }
              } catch (t) {}
              h();
            });
          } catch (F) {}
          try {
            n.openPopup();
          } catch (k) {}
        }
        (n.on("drag", function (t) {
          try {
            var e = t.target.getLatLng(),
              o = d(e);
            (o && (t.target.__rmCoordsDisplayLatLng = o),
              !v && t.target.setPopupContent && t.target.setPopupContent(b(e, l)));
          } catch (t) {}
        }),
          n.on("dragend", function (t) {
            try {
              var e = t.target.getLatLng(),
                o = d(e);
              if (!o) return void h();
              ((t.target.__rmCoordsDisplayLatLng = o),
                !v && t.target.setPopupContent && t.target.setPopupContent(b(e, l)),
                !v && t.target.openPopup && t.target.openPopup(),
                a || p(e, l));
            } catch (t) {}
          }));
        try {
          a || p(n.getLatLng(), l);
        } catch (z) {}
      } catch (O) {
        n = null;
      }
    }
    function h() {
      try {
        window.__rmCoordsInternalClearing = 1;
      } catch (t) {}
      try {
        ((o = !0), n && map && map.removeLayer && map.removeLayer(n));
      } catch (t) {}
      n = null;
      try {
        window.__rmCoordsMarker && (window.__rmCoordsMarker = null);
      } catch (t) {}
      try {
        window.__rmCoordsInternalClearing = 0;
      } catch (t) {}
      try {
        !(function () {
          try {
            if ("undefined" == typeof history || !history.replaceState || "undefined" == typeof location) return;
            var t = new URLSearchParams(location.search || "");
            t.delete("p");
            try {
              (t.delete("plat"), t.delete("plng"));
            } catch (t) {}
            try {
              t.delete("t");
            } catch (t) {}
            var e = t.toString();
            history.replaceState(null, "", location.pathname + (e ? "?" + e : "") + (location.hash || ""));
          } catch (t) {}
        })();
      } catch (t) {}
    }
    function w(o) {
      var n = "Make Point" === String(o || ""),
        a = n || e;
      if (a !== t || n !== r) {
        ((t = a), (r = n));
        try {
          if (map)
            if (r) {
              null === i && (i = map.options ? map.options.worldCopyJump : null);
              try {
                map.options && (map.options.worldCopyJump = !1);
              } catch (t) {}
            } else
              try {
                map.options && (map.options.worldCopyJump = i);
              } catch (t) {}
        } catch (t) {}
        t || h();
      }
    }
    function _(t, e, o) {
      try {
        if (!(t = String(t || ""))) throw new Error("empty");
        if (
          navigator &&
          navigator.clipboard &&
          "function" == typeof navigator.clipboard.writeText &&
          "undefined" != typeof window &&
          window.isSecureContext
        )
          return void navigator.clipboard
            .writeText(t)
            .then(function () {
              try {
                e && e();
              } catch (t) {}
            })
            .catch(function () {
              try {
                v(t, e, o);
              } catch (t) {
                o && o();
              }
            });
        v(t, e, o);
      } catch (t) {
        try {
          o && o();
        } catch (t) {}
      }
    }
    function v(t, e, o) {
      try {
        var r = document.createElement("textarea");
        ((r.value = t),
          r.setAttribute("readonly", ""),
          (r.style.position = "fixed"),
          (r.style.left = "-9999px"),
          (r.style.top = "0"),
          document.body.appendChild(r),
          r.select(),
          r.setSelectionRange(0, r.value.length));
        var n = !1;
        try {
          n = document.execCommand && document.execCommand("copy");
        } catch (t) {
          n = !1;
        }
        try {
          document.body.removeChild(r);
        } catch (t) {}
        if (!n)
          try {
            (window.prompt("Copy:", t), (n = !0));
          } catch (t) {}
        n ? e && e() : o && o();
      } catch (t) {
        try {
          o && o();
        } catch (t) {}
      }
    }
    try {
      map.on("baselayerchange", function (t) {
        w(t && t.name ? t.name : "");
      });
    } catch (t) {}
    try {
      document &&
        !document.__rmCoordsCloseFlagBound &&
        ((document.__rmCoordsCloseFlagBound = 1),
        document.addEventListener(
          "click",
          function (t) {
            try {
              var e = t && t.target ? t.target : null;
              e &&
                e.closest &&
                e.closest(".rm-coords-popup .mm-popup-close-button") &&
                (window.__rmCoordsUserPopupClose = Date.now());
            } catch (t) {}
          },
          !0,
        ));
    } catch (t) {}
    try {
      map.on("click", function (e) {
        if (t) {
          try {
            var o = e && e.originalEvent ? e.originalEvent : null,
              r = o && o.target ? o.target : null;
            if (r && r.closest && r.closest(".rm-coords-popup")) return;
          } catch (t) {}
          try {
            if (!e || !e.latlng) return;
            var n = d(e.latlng);
            if (!n) return;
            y(e.latlng, !1, n);
          } catch (t) {}
        }
      });
    } catch (t) {}
    try {
      document &&
        !document.__rmCoordsPopGlobalBound &&
        ((document.__rmCoordsPopGlobalBound = 1),
        document.addEventListener(
          "click",
          function (e) {
            try {
              if (!t) return;
              var o = e && e.target ? e.target : null;
              if (!o || !o.closest) return;
              var r = o.closest("button.rm-coords-pop-btn");
              if (!r) return;
              var a = r.closest(".rm-coords-popup");
              if (!a) return;
              function i(t, e) {
                try {
                  var o = t.querySelector("span");
                  if (!o) return;
                  var r = o.textContent;
                  ((o.textContent = e),
                    t.classList.add("rm-coords-flash"),
                    setTimeout(function () {
                      try {
                        ((o.textContent = r), t.classList.remove("rm-coords-flash"));
                      } catch (t) {}
                    }, 900));
                } catch (t) {}
              }
              (e.preventDefault(), e.stopPropagation());
              var c = r.getAttribute("data-act"),
                s = n ? n.getLatLng() : null,
                l = null;
              try {
                l = n && n.__rmCoordsDisplayLatLng ? n.__rmCoordsDisplayLatLng : d(s);
              } catch (p) {}
              var u = l ? l.lat.toFixed(6) + ", " + l.lng.toFixed(6) : "";
              if ("copy" === c)
                _(
                  u,
                  function () {
                    try {
                      a &&
                        a.classList &&
                        (a.classList.add("rm-coords-copied"),
                        setTimeout(function () {
                          try {
                            a.classList.remove("rm-coords-copied");
                          } catch (t) {}
                        }, 450));
                    } catch (t) {}
                    i(r, "Copied");
                  },
                  function () {
                    try {
                      window.prompt("Copy:", u);
                      try {
                        a &&
                          a.classList &&
                          (a.classList.add("rm-coords-copied"),
                          setTimeout(function () {
                            try {
                              a.classList.remove("rm-coords-copied");
                            } catch (t) {}
                          }, 450));
                      } catch (t) {}
                      i(r, "Copied");
                    } catch (t) {}
                  },
                );
              else if ("share" === c) {
                var m = "undefined" != typeof location ? location.href : "";
                navigator && "function" == typeof navigator.share
                  ? navigator
                      .share({ title: document && document.title ? document.title : "More Maps", url: m })
                      .then(function () {
                        i(r, "Shared");
                      })
                      .catch(function () {
                        _(m, function () {
                          i(r, "URL copied");
                        });
                      })
                  : _(m, function () {
                      i(r, "URL copied");
                    });
              }
            } catch (f) {}
          },
          !0,
        ));
    } catch (t) {}
    try {
      document &&
        !document.__rmCoordsPopTextBound &&
        ((document.__rmCoordsPopTextBound = 1),
        document.addEventListener(
          "input",
          function (t) {
            try {
              var e = t && t.target ? t.target : null;
              if (!e || !e.closest) return;
              if (!e.classList || !e.classList.contains("rm-coords-pop-text")) return;
              if (!e.closest(".rm-coords-popup")) return;
              var o = "";
              try {
                o = String(e.value || "").slice(0, 200);
              } catch (t) {
                o = "";
              }
              try {
                e.value !== o && (e.value = o);
              } catch (t) {}
              l = o;
              try {
                var r = n ? n.getLatLng() : null;
                r && p(r, l);
              } catch (t) {}
            } catch (t) {}
          },
          !0,
        ));
    } catch (t) {}
    try {
      ((window.rmCoordsPlaceLatLng = function (e, o) {
        try {
          if (!t) return !1;
          if (!e) return !1;
          var r = d(e);
          return !!r && (y(e, !1, r, o), !0);
        } catch (t) {}
        return !1;
      }),
        (window.rmCoordsClear = h),
        (window.rmCoordsGetLatLng = function () {
          try {
            return n ? n.getLatLng() : null;
          } catch (t) {
            return null;
          }
        }));
    } catch (t) {}
    try {
      ((window.rmCoordsTopEnable = function (t) {
        try {
          if (t) {
            try {
              "undefined" != typeof window &&
                "function" == typeof window.rmMeasureTopEnable &&
                window.rmMeasureTopEnable(!1);
            } catch (t) {}
            try {
              "undefined" != typeof window &&
                "function" == typeof window.rmMeasureClearAll &&
                window.rmMeasureClearAll();
            } catch (t) {}
          }
          ((e = !!t),
            w(
              "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
                ? window.rmCurrentBasemapName()
                : "",
            ));
          try {
            "undefined" != typeof document &&
              document.body &&
              document.body.classList &&
              (document.body.classList.toggle("rm-coords-active", !!e),
              document.body.classList.toggle("rm-toptool-active", !!e));
          } catch (t) {}
          if (!e)
            try {
              "undefined" != typeof window &&
                "function" == typeof window.__rmNowTopToolCursor &&
                window.__rmNowTopToolCursor();
            } catch (t) {}
          if (!e && !r) {
            try {
              "undefined" != typeof document &&
                document.body &&
                document.body.classList &&
                (document.body.classList.remove("rm-coords-active"),
                document.body.classList.remove("rm-toptool-active"));
            } catch (t) {}
            h();
          }
          try {
            "undefined" != typeof window &&
              "function" == typeof window.__rmTopToolsRefreshInteractivity &&
              window.__rmTopToolsRefreshInteractivity();
          } catch (t) {}
        } catch (t) {}
      }),
        (window.rmCoordsTopIsOn = function () {
          try {
            return !!e;
          } catch (t) {
            return !1;
          }
        }));
    } catch (t) {}
    try {
      window.rmCoordsHardOff = function () {
        try {
          e = !1;
        } catch (t) {}
        try {
          t = !1;
        } catch (t) {}
        try {
          r = !1;
        } catch (t) {}
        try {
          h();
        } catch (t) {}
        try {
          "undefined" != typeof document &&
            document.body &&
            document.body.classList &&
            (document.body.classList.remove("rm-coords-active"), document.body.classList.remove("rm-toptool-active"));
        } catch (t) {}
        try {
          "undefined" != typeof window &&
            "function" == typeof window.__rmNowTopToolCursor &&
            window.__rmNowTopToolCursor();
        } catch (t) {}
        try {
          void 0 !== __rmTopCoordsBtn &&
            __rmTopCoordsBtn &&
            "function" == typeof __rmTopCoordsBtn.state &&
            __rmTopCoordsBtn.state("rm-topcoords-off");
        } catch (t) {}
        try {
          w(
            "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
              ? window.rmCurrentBasemapName()
              : "",
          );
        } catch (t) {}
        try {
          "undefined" != typeof window &&
            "function" == typeof window.__rmTopToolsRefreshInteractivity &&
            window.__rmTopToolsRefreshInteractivity();
        } catch (t) {}
      };
    } catch (t) {}
    try {
      (!(function () {
        try {
          var t = new URLSearchParams(location.search || "");
          if ("1" !== String(t.get("p") || "")) return;
          var o = t.has("plat") ? Number(t.get("plat")) : Number(t.get("lat")),
            r = t.has("plng") ? Number(t.get("plng")) : Number(t.get("lng"));
          isFinite(o) && isFinite(r) && (c = { lat: o, lng: r });
          try {
            ((s = String(t.get("t") || "").slice(0, 200)), (l = s));
          } catch (t) {
            ((s = ""), (l = ""));
          }
          e = !0;
        } catch (t) {}
      })(),
        w(
          "undefined" != typeof window && "function" == typeof window.rmCurrentBasemapName
            ? window.rmCurrentBasemapName()
            : "",
        ));
      try {
        c && (y(c, !0), (c = null));
      } catch (t) {}
    } catch (t) {}
  })());
var __rmTopCoordsBtn = RMCore.easyButton({
  states: [
    {
      stateName: "rm-topcoords-off",
      icon: '<span class="rm-topicon rm-ico-makepoint"></span>',
      title: "Make Point",
      onClick: function (t, e) {
        try {
          var o = "undefined" != typeof window && window.__rmLastBasemapName ? String(window.__rmLastBasemapName) : "";
          if ("Make Point" === o || "Measure" === o) return;
          var r = !(
            "undefined" != typeof window &&
            "function" == typeof window.rmCoordsTopIsOn &&
            window.rmCoordsTopIsOn()
          );
          ("undefined" != typeof window && "function" == typeof window.rmCoordsTopEnable && window.rmCoordsTopEnable(r),
            t.state(r ? "rm-topcoords-on" : "rm-topcoords-off"));
        } catch (t) {}
      },
    },
    {
      stateName: "rm-topcoords-on",
      icon: '<span class="rm-topicon rm-ico-makepoint rm-on"></span>',
      title: "Make Point (on)",
      onClick: function (t, e) {
        try {
          var o = "undefined" != typeof window && window.__rmLastBasemapName ? String(window.__rmLastBasemapName) : "";
          if ("Make Point" === o || "Measure" === o) return;
          ("undefined" != typeof window &&
            "function" == typeof window.rmCoordsTopEnable &&
            window.rmCoordsTopEnable(!1),
            t.state("rm-topcoords-off"));
        } catch (t) {}
      },
    },
  ],
}).addTo(map);
try {
  var __elC = __rmTopCoordsBtn && __rmTopCoordsBtn.button ? __rmTopCoordsBtn.button : null;
  __elC && __elC.classList.add("rm-topcoords");
} catch (t) {}
var __rmTopMeasureBtn = RMCore.easyButton({
  states: [
    {
      stateName: "rm-topmeasure-off",
      icon: '<span class="rm-topicon rm-ico-measure"></span>',
      title: "Measure",
      onClick: function (t, e) {
        try {
          var o = "undefined" != typeof window && window.__rmLastBasemapName ? String(window.__rmLastBasemapName) : "";
          if ("Make Point" === o || "Measure" === o) return;
          var r = !(
            "undefined" != typeof window &&
            "function" == typeof window.rmMeasureTopIsOn &&
            window.rmMeasureTopIsOn()
          );
          ("undefined" != typeof window &&
            "function" == typeof window.rmMeasureTopEnable &&
            window.rmMeasureTopEnable(r),
            t.state(r ? "rm-topmeasure-on" : "rm-topmeasure-off"));
        } catch (t) {}
      },
    },
    {
      stateName: "rm-topmeasure-on",
      icon: '<span class="rm-topicon rm-ico-measure rm-on"></span>',
      title: "Measure (on)",
      onClick: function (t, e) {
        try {
          var o = "undefined" != typeof window && window.__rmLastBasemapName ? String(window.__rmLastBasemapName) : "";
          if ("Make Point" === o || "Measure" === o) return;
          ("undefined" != typeof window && "function" == typeof window.rmMeasureHardOff
            ? window.rmMeasureHardOff()
            : "undefined" != typeof window &&
              "function" == typeof window.rmMeasureTopEnable &&
              window.rmMeasureTopEnable(!1),
            t.state("rm-topmeasure-off"));
        } catch (t) {}
      },
    },
  ],
}).addTo(map);
try {
  var __elM = __rmTopMeasureBtn && __rmTopMeasureBtn.button ? __rmTopMeasureBtn.button : null;
  __elM && __elM.classList.add("rm-topmeasure");
} catch (t) {}
var __rmShareBtn = RMCore.easyButton({
  states: [
    {
      stateName: "rm-share",
      icon: "<span></span>",
      title: "Share URL",
      onClick: function (t, e) {
        rmShareUrl("undefined" != typeof location ? location.href : "");
      },
    },
  ],
}).addTo(map);
function __rmTopToolsLayerIsOwned(t) {
  try {
    if (!t) return !1;
    try {
      if (t.options && t.options.__rmTopTool) return !0;
    } catch (t) {}
    try {
      if ("undefined" != typeof window && window.__rmCoordsMarker && t === window.__rmCoordsMarker) return !0;
    } catch (t) {}
    try {
      if ("undefined" != typeof window && window.layer_measure_overlay && t === window.layer_measure_overlay) return !0;
    } catch (t) {}
    try {
      if (t._eventParents)
        for (var e in t._eventParents)
          if (Object.prototype.hasOwnProperty.call(t._eventParents, e)) {
            var o = t._eventParents[e];
            try {
              if (o && o.options && o.options.__rmTopTool) return !0;
            } catch (t) {}
            try {
              if ("undefined" != typeof window && window.layer_measure_overlay && o === window.layer_measure_overlay)
                return !0;
            } catch (t) {}
          }
    } catch (t) {}
  } catch (t) {}
  return !1;
}
function __rmTopToolsSetLayerFrozen(t, e) {
  try {
    if (!t || __rmTopToolsLayerIsOwned(t)) return;
    var o = [];
    try {
      t._path && o.push(t._path);
    } catch (t) {}
    try {
      t._icon && o.push(t._icon);
    } catch (t) {}
    try {
      t._shadow && o.push(t._shadow);
    } catch (t) {}
    for (var r = [], n = 0; n < o.length; n++) {
      var a = o[n];
      if (a && -1 === r.indexOf(a)) {
        r.push(a);
        try {
          if (e) {
            (void 0 === a.__rmPrevPointerEvents && (a.__rmPrevPointerEvents = a.style.pointerEvents),
              (a.style.pointerEvents = "none"));
            try {
              a.classList && a.classList.add("rm-toptool-frozen-el");
            } catch (t) {}
          } else {
            if (void 0 !== a.__rmPrevPointerEvents) {
              a.style.pointerEvents = a.__rmPrevPointerEvents || "";
              try {
                delete a.__rmPrevPointerEvents;
              } catch (t) {
                a.__rmPrevPointerEvents = void 0;
              }
            } else a.style.pointerEvents = "";
            try {
              a.classList && a.classList.remove("rm-toptool-frozen-el");
            } catch (t) {}
          }
        } catch (t) {}
      }
    }
  } catch (t) {}
}
function __rmTopToolsCloseForeignPopups() {
  try {
    if (!map || !map.eachLayer) return;
    map.eachLayer(function (t) {
      try {
        if (!t || __rmTopToolsLayerIsOwned(t)) return;
        "function" == typeof t.closePopup && t.closePopup();
      } catch (t) {}
    });
  } catch (t) {}
}
function __rmNowTopToolCursor() {
  try {
    "undefined" != typeof document && document.body && document.body.style && (document.body.style.cursor = "");
  } catch (t) {}
  try {
    if (void 0 !== map && map && map.getContainer) {
      var t = map.getContainer();
      t && t.style && (t.style.cursor = "");
    }
  } catch (t) {}
  try {
    if ("undefined" != typeof window) {
      var e = window.__rmLastPointerClient;
      if (e && "undefined" != typeof document && document.elementFromPoint) {
        var o = function () {
          try {
            var t = document.elementFromPoint(e.x, e.y);
            if (!t) return;
            try {
              t.dispatchEvent(
                new MouseEvent("mousemove", { bubbles: !0, cancelable: !0, clientX: e.x, clientY: e.y, view: window }),
              );
            } catch (t) {}
            try {
              t.dispatchEvent(
                new MouseEvent("mouseover", { bubbles: !0, cancelable: !0, clientX: e.x, clientY: e.y, view: window }),
              );
            } catch (t) {}
            try {
              t.dispatchEvent(
                new PointerEvent("pointermove", {
                  bubbles: !0,
                  cancelable: !0,
                  clientX: e.x,
                  clientY: e.y,
                  view: window,
                  pointerType: "mouse",
                  isPrimary: !0,
                }),
              );
            } catch (t) {}
            try {
              t.dispatchEvent(
                new PointerEvent("pointerover", {
                  bubbles: !0,
                  cancelable: !0,
                  clientX: e.x,
                  clientY: e.y,
                  view: window,
                  pointerType: "mouse",
                  isPrimary: !0,
                }),
              );
            } catch (t) {}
          } catch (t) {}
        };
        try {
          requestAnimationFrame(o);
        } catch (t) {}
        try {
          setTimeout(o, 0);
        } catch (t) {}
        try {
          setTimeout(o, 30);
        } catch (t) {}
      }
    }
  } catch (t) {}
}
function __rmTopToolsRefreshInteractivity() {
  try {
    var t = !1;
    try {
      t =
        t || ("undefined" != typeof window && "function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn());
    } catch (t) {}
    try {
      t =
        t ||
        ("undefined" != typeof window && "function" == typeof window.rmMeasureTopIsOn && window.rmMeasureTopIsOn());
    } catch (t) {}
    try {
      "undefined" != typeof document &&
        document.body &&
        document.body.classList &&
        document.body.classList.toggle("rm-toptool-active", !!t);
    } catch (t) {}
    if (!t) {
      try {
        __rmNowTopToolCursor();
      } catch (t) {}
      try {
        setTimeout(__rmNowTopToolCursor, 0);
      } catch (t) {}
      try {
        setTimeout(__rmNowTopToolCursor, 40);
      } catch (t) {}
    }
    t && __rmTopToolsCloseForeignPopups();
    try {
      map &&
        map.eachLayer &&
        map.eachLayer(function (e) {
          __rmTopToolsSetLayerFrozen(e, !!t);
        });
    } catch (t) {}
  } catch (t) {}
}
try {
  "undefined" != typeof window && (window.__rmTopToolsRefreshInteractivity = __rmTopToolsRefreshInteractivity);
} catch (t) {}
function __rmTopToolsSyncButtons() {
  try {
    try {
      var t = "undefined" != typeof window && "function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn();
      __rmTopCoordsBtn.state(t ? "rm-topcoords-on" : "rm-topcoords-off");
    } catch (t) {}
    try {
      var e = "undefined" != typeof window && "function" == typeof window.rmMeasureTopIsOn && window.rmMeasureTopIsOn();
      __rmTopMeasureBtn.state(e ? "rm-topmeasure-on" : "rm-topmeasure-off");
    } catch (t) {}
    try {
      "undefined" != typeof window &&
        "function" == typeof window.__rmTopToolsRefreshInteractivity &&
        window.__rmTopToolsRefreshInteractivity();
    } catch (t) {}
  } catch (t) {}
}
(!(function () {
  try {
    if ("undefined" != typeof window && !window.__rmTopToolPointerTrackInit && "undefined" != typeof document) {
      window.__rmTopToolPointerTrackInit = 1;
      var t = function (t) {
        try {
          if (!t) return;
          window.__rmLastPointerClient = { x: t.clientX, y: t.clientY };
        } catch (t) {}
      };
      (document.addEventListener("pointermove", t, !0),
        document.addEventListener("mousemove", t, !0),
        document.addEventListener("pointerdown", t, !0),
        document.addEventListener("mousedown", t, !0));
    }
  } catch (t) {}
})(),
  (function () {
    try {
      if ("undefined" == typeof window || window.__rmCoordsDomGuardInit) return;
      function t() {
        try {
          return "function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn();
        } catch (t) {}
        return !1;
      }
      function e(t) {
        try {
          if (!t) return !1;
          if (
            (function (t) {
              try {
                if (!t) return !1;
                if (
                  t.closest &&
                  t.closest(".rm-coords-popup, .rm-measure-tooltip, .rm-measure-tip, .mm-popup.rm-coords-popup")
                )
                  return !0;
                if (
                  t.closest &&
                  t.closest(
                    ".mm-control, .mm-bar, .easy-button-button, .rm-topcoords, .rm-topmeasure, .rm-share-control",
                  )
                )
                  return !0;
              } catch (t) {}
              return !1;
            })(t)
          )
            return !1;
          if (
            t.closest &&
            t.closest(
              ".mm-interactive, .mm-marker-icon, .mm-marker-shadow, .mm-tooltip, .mm-popup",
            )
          )
            return !0;
        } catch (t) {}
        return !1;
      }
      ((window.__rmCoordsDomGuardInit = 1),
        document.addEventListener(
          "mouseover",
          function (o) {
            try {
              if (!t()) return;
              if (!e(o && o.target ? o.target : null)) return;
              (o && "function" == typeof o.stopImmediatePropagation && o.stopImmediatePropagation(),
                o && "function" == typeof o.stopPropagation && o.stopPropagation());
            } catch (t) {}
          },
          !0,
        ),
        document.addEventListener(
          "mousemove",
          function (o) {
            try {
              if (!t()) return;
              if (!e(o && o.target ? o.target : null)) return;
              (o && "function" == typeof o.stopImmediatePropagation && o.stopImmediatePropagation(),
                o && "function" == typeof o.stopPropagation && o.stopPropagation());
            } catch (t) {}
          },
          !0,
        ),
        document.addEventListener(
          "mousedown",
          function (o) {
            try {
              if (!t()) return;
              if (!e(o && o.target ? o.target : null)) return;
              (o && "function" == typeof o.preventDefault && o.preventDefault(),
                o && "function" == typeof o.stopImmediatePropagation && o.stopImmediatePropagation(),
                o && "function" == typeof o.stopPropagation && o.stopPropagation());
            } catch (t) {}
          },
          !0,
        ),
        document.addEventListener(
          "click",
          function (o) {
            try {
              if (!t()) return;
              if (!e(o && o.target ? o.target : null)) return;
              (o && "function" == typeof o.preventDefault && o.preventDefault(),
                o && "function" == typeof o.stopImmediatePropagation && o.stopImmediatePropagation(),
                o && "function" == typeof o.stopPropagation && o.stopPropagation(),
                (function (t) {
                  try {
                    if (!map || !t) return;
                    var e = null;
                    try {
                      e = map.mouseEventToContainerPoint ? map.mouseEventToContainerPoint(t) : null;
                    } catch (t) {
                      e = null;
                    }
                    if (!e) return;
                    var o = null;
                    try {
                      o = map.containerPointToLayerPoint ? map.containerPointToLayerPoint(e) : null;
                    } catch (t) {
                      o = null;
                    }
                    var r = null;
                    try {
                      r = map.containerPointToLatLng ? map.containerPointToLatLng(e) : null;
                    } catch (t) {
                      r = null;
                    }
                    if (!r) return;
                    try {
                      map.fire("click", { latlng: r, layerPoint: o, containerPoint: e, originalEvent: t });
                    } catch (t) {}
                  } catch (t) {}
                })(o));
            } catch (t) {}
          },
          !0,
        ));
    } catch (o) {}
  })());
try {
  window.__rmTopToolsPopupGuard ||
    ((window.__rmTopToolsPopupGuard = 1),
    map.on("popupopen", function (t) {
      try {
        var e = !1;
        try {
          e = e || ("function" == typeof window.rmCoordsTopIsOn && window.rmCoordsTopIsOn());
        } catch (t) {}
        try {
          e = e || ("function" == typeof window.rmMeasureTopIsOn && window.rmMeasureTopIsOn());
        } catch (t) {}
        if (!e) return;
        var o = t && t.popup ? t.popup._source : null;
        if (!o) return;
        var r = !1;
        try {
          o && o.options && o.options.__rmTopTool && (r = !0);
        } catch (t) {}
        try {
          o && o.__rmKeepPointPopupOpen && (r = !0);
        } catch (t) {}
        try {
          window.__rmCoordsMarker && o === window.__rmCoordsMarker && (r = !0);
        } catch (t) {}
        if (r) return;
        try {
          map.closePopup(t.popup);
        } catch (t) {
          try {
            map.closePopup();
          } catch (t) {}
        }
      } catch (t) {}
    }));
} catch (t) {}
try {
  (map.on("baselayerchange", function () {
    __rmTopToolsSyncButtons();
  }),
    __rmTopToolsSyncButtons());
} catch (t) {}
try {
  var __b = __rmShareBtn && __rmShareBtn.button ? __rmShareBtn.button : null,
    __c = __b && __b.closest ? __b.closest(".mm-control") : null;
  __c && __c.classList.add("rm-share-control");
} catch (t) {}
(!(function () {
  try {
    if (!window.RMCore || !window.map || window.__rmUiToggle) return;
    function t(t) {
      try {
        if (!document || !document.body) return;
        (t ? document.body.classList.add("rm-ui-hidden") : document.body.classList.remove("rm-ui-hidden"),
          (function (t) {
            try {
              var e = new URLSearchParams(location.search || "");
              t ? e.set("ui", "0") : e.delete("ui");
              var o = e.toString(),
                r = "";
              try {
                r = location && location.hash ? String(location.hash) : "";
              } catch (t) {
                r = "";
              }
              history.replaceState(null, "", location.pathname + (o ? "?" + o : "") + r);
            } catch (t) {}
          })(!!t));
      } catch (t) {}
    }
    function e(t) {
      try {
        if (!document || !document.body) return;
        (t ? document.body.classList.add("rm-ui-right") : document.body.classList.remove("rm-ui-right"),
          (function (t) {
            try {
              var e = new URLSearchParams(location.search || "");
              t ? e.set("uir", "1") : e.delete("uir");
              var o = e.toString(),
                r = "";
              try {
                r = location && location.hash ? String(location.hash) : "";
              } catch (t) {
                r = "";
              }
              history.replaceState(null, "", location.pathname + (o ? "?" + o : "") + r);
            } catch (t) {}
          })(!!t));
      } catch (t) {}
    }
    window.__rmUiToggle = 1;
    try {
      var o = new URLSearchParams(location.search || "");
      String(o.get("ui") || "");
    } catch (_) {}
    var r = !1;
    try {
      var n = new URLSearchParams(location.search || "");
      r = "1" === String(n.get("uir") || "");
    } catch (v) {
      r = !1;
    }
    var s = RMCore.easyButton({
        states: [
          {
            stateName: "rm-ui-hide",
            icon: "<span></span>",
            title: "Hide UI",
            onClick: function (e) {
              t(!0);
              try {
                e && "function" == typeof e.state && e.state("rm-ui-show");
              } catch (t) {}
            },
          },
          {
            stateName: "rm-ui-show",
            icon: "<span></span>",
            title: "Show UI",
            onClick: function (e) {
              t(!1);
              try {
                e && "function" == typeof e.state && e.state("rm-ui-hide");
              } catch (t) {}
            },
          },
        ],
      }),
      u = RMCore.easyButton({
        states: [
          {
            stateName: "rm-sem-right",
            icon: '<span class="rm-sem-icon"></span>',
            title: "Move UI to right",
            onClick: function (t) {
              e(!0);
              try {
                t && "function" == typeof t.state && t.state("rm-sem-left");
              } catch (t) {}
            },
          },
          {
            stateName: "rm-sem-left",
            icon: '<span class="rm-sem-icon"></span>',
            title: "Move UI to left",
            onClick: function (t) {
              e(!1);
              try {
                t && "function" == typeof t.state && t.state("rm-sem-right");
              } catch (t) {}
            },
          },
        ],
      }),
      m = RMCore.easyBar([s, u], { position: "topleft" }).addTo(map);
    try {
      var d = new URLSearchParams(location.search || "");
      if ("0" === String(d.get("ui") || "")) {
        t(!0);
        try {
          s && "function" == typeof s.state && s.state("rm-ui-show");
        } catch (g) {}
      }
    } catch (b) {}
    try {
      if (r) {
        e(!0);
        try {
          u && "function" == typeof u.state && u.state("rm-sem-left");
        } catch (C) {}
      }
    } catch (T) {}
    try {
      var p = m && m._container ? m._container.closest(".mm-control") : null;
      p && p.classList.add("rm-ui-bar-control");
      try {
        var f = p && p.parentNode ? p.parentNode : null;
        f && f.firstChild && f.firstChild !== p && f.insertBefore(p, f.firstChild);
      } catch (S) {}
    } catch (P) {}
    try {
      var h = s && s.button ? s.button : null;
      h && h.classList.add("rm-ui-toggle");
      var w = u && u.button ? u.button : null;
      w && w.classList.add("rm-ui-sem");
    } catch (E) {}
  } catch (N) {}
})(),
  (function () {
    // Shared by catalogue, renderer and third-party script requests.
    var loads = Object.create(null);
    window.rmLoadScriptOnce = function (url, callback) {
      url = String(url || '');
      if (!url) { if (callback) callback(false); return; }
      var state = loads[url];
      if (state) {
        if (state.done) { if (callback) callback(state.ok); }
        else if (callback) state.callbacks.push(callback);
        return;
      }
      state = loads[url] = { done: false, ok: false, callbacks: callback ? [callback] : [] };
      var script;
      function finish(ok) {
        if (state.done) return;
        state.done = true;
        state.ok = !!ok;
        if (script) {
          script.onload = script.onerror = null;
          if (!ok && script.parentNode) script.parentNode.removeChild(script);
        }
        if (!ok) delete loads[url];
        state.callbacks.splice(0).forEach(function(fn) {
          try { fn(state.ok); } catch (error) { console.error(error); }
        });
      }
      try {
        script = document.createElement('script');
        script.src = url;
        script.async = true;
        script.onload = function() { finish(true); };
        script.onerror = function() { finish(false); };
        document.head.appendChild(script);
      } catch (error) { finish(false); }
    };
  })(),
  (function () {
    try {
      if (!window.map || window.__rmEarthVisitedInit) return;
      window.__rmEarthVisitedInit = 1;
      var t = "rmEarthVisited.v1",
        e = new Set();
      function o(t) {
        try {
          t = String(t);
        } catch (e) {
          t = "";
        }
        return String(t || "").trim();
      }
      var r = 0;
      function n() {
        try {
          if (r) return;
          r = setTimeout(function () {
            r = 0;
            try {
              localStorage.setItem(t, JSON.stringify(Array.from(e)));
            } catch (t) {}
          }, 150);
        } catch (t) {}
      }
      function a(t) {
        try {
          if (!(t && t.setIcon && t.options && t.options.icon)) return;
          try {
            if (t._icon && t._icon.classList && t._icon.classList.contains("rm-earth-svg")) {
              var e = 24;
              try {
                var o = t.options.icon && t.options.icon.options && t.options.icon.options.iconSize;
                o && o.length && (e = parseFloat(o[0]) || e);
              } catch (t) {}
              var r = t._icon.querySelector && t._icon.querySelector("svg");
              if (!r) return;
              var n = r.outerHTML,
                a = RMCore.divIcon({ html: n, className: "rm-earth-svg", iconSize: [e, e], iconAnchor: [e / 2, e / 2] });
              return (t.setIcon(a), void (t.options.icon = a));
            }
          } catch (t) {}
          try {
            if (!t._icon) return;
            var i = t._icon.querySelector && t._icon.querySelector(".rm-earth-dot");
            if (!i) return;
            var c = String(i.className || "").trim();
            if (!c) return;
            var s = 24;
            try {
              var l = t.options.icon && t.options.icon.options && t.options.icon.options.iconSize;
              l && l.length && (s = parseFloat(l[0]) || s);
            } catch (t) {}
            var u = '<div class="' + c + '" style="width:' + s + "px;height:" + s + 'px"></div>',
              m = RMCore.divIcon({ html: u, className: "", iconSize: [s, s], iconAnchor: [s / 2, s / 2] });
            (t.setIcon(m), (t.options.icon = m));
          } catch (t) {}
        } catch (t) {}
      }
      function i(t) {
        try {
          if (!t || !t.setIcon || !t.options) return;
          var e = t.options.icon,
            o = 24;
          try {
            var r = e && e.options && e.options.iconSize;
            r && r.length && (o = parseFloat(r[0]) || o);
          } catch (t) {}
          var n = "";
          try {
            n = e && e.options ? String(e.options.html || "") : "";
          } catch (t) {}
          if (n && /<svg\b/i.test(n)) {
            var a = n;
            a = a
              .replace(/(<circle\b[^>]*\bclass=(["'])change\2[^>]*\bfill=)(["'])#f2c94c\3/i, "$1$3#fff$3")
              .replace(/(<circle\b[^>]*\bfill=)(["'])#f2c94c\2/i, "$1$2#fff$2");
            var i = RMCore.divIcon({ html: a, className: "rm-earth-svg", iconSize: [o, o], iconAnchor: [o / 2, o / 2] });
            return (t.setIcon(i), void (t.options.icon = i));
          }
          var c = "";
          try {
            var s = n && String(n).match(/class="([^"]+)"/i);
            s && s[1] && (c = String(s[1]));
          } catch (t) {}
          if (!c)
            try {
              var l = t._icon && t._icon.querySelector ? t._icon.querySelector(".rm-earth-dot") : null;
              l && l.className && (c = String(l.className));
            } catch (t) {}
          if (!(c = String(c || "").trim())) return;
          var u =
              '<div class="' +
              (c = c
                .split(/\s+/)
                .filter(function (t) {
                  return t && "rm-earth-dot-visited" !== t;
                })
                .join(" ")) +
              '" style="width:' +
              o +
              "px;height:" +
              o +
              'px"></div>',
            m = RMCore.divIcon({ html: u, className: "", iconSize: [o, o], iconAnchor: [o / 2, o / 2] });
          (t.setIcon(m), (t.options.icon = m));
        } catch (t) {}
      }
      function c(t, e) {
        try {
          if (!t) return;
          if (t.eachLayer)
            return void t.eachLayer(function (t) {
              c(t, e);
            });
          e(t);
        } catch (t) {}
      }
      ((window.rmEarthVisitedHas = function (t) {
        return !(!(t = o(t)) || !e.has(t));
      }),
        (window.rmEarthVisitedAny = function () {
          try {
            return e.size > 0;
          } catch (t) {
            return !1;
          }
        }),
        (function () {
          try {
            var r = localStorage.getItem(t);
            if (!r) return;
            var n = JSON.parse(r);
            if (!n || !n.length) return;
            for (var a = 0; a < n.length; a++) {
              var i = o(n[a]);
              i && e.add(i);
            }
          } catch (t) {}
        })());
      try {
        window.addEventListener("rmEarthVisitedChanged", function () {
          try {
            var t = window.layer_earth_types;
            if (!t) return;
            for (var r in t)
              if (t.hasOwnProperty(r)) {
                var n = t[r];
                n &&
                  n.eachLayer &&
                  n.eachLayer(function (t) {
                    try {
                      if (!t || !t._icon) return;
                      var r = t.feature && t.feature.properties && t.feature.properties.id,
                        n = !(!(r = o(r)) || !e.has(r));
                      try {
                        if (t._icon.classList && t._icon.classList.contains("rm-earth-svg")) {
                          var i =
                            t._icon.querySelector &&
                            (t._icon.querySelector("circle.change") || t._icon.querySelector("circle"));
                          return (i && i.setAttribute && i.setAttribute("fill", n ? "#f2c94c" : "#fff"), void a(t));
                        }
                      } catch (t) {}
                      var c = t._icon.querySelector && t._icon.querySelector(".rm-earth-dot");
                      if (!c) return;
                      (n ? c.classList.add("rm-earth-dot-visited") : c.classList.remove("rm-earth-dot-visited"), a(t));
                    } catch (t) {}
                  });
              }
          } catch (t) {}
        });
      } catch (s) {}
      (window.map.on("popupopen", function (t) {
        try {
          var r = t && t.popup && t.popup._source;
          if (!r || !r._icon) return;
          var i = !1,
            c = !1;
          try {
            i = !(!r._icon.querySelector || !r._icon.querySelector(".rm-earth-dot"));
          } catch (t) {}
          try {
            c = !(!r._icon.classList || !r._icon.classList.contains("rm-earth-svg"));
          } catch (t) {}
          if (!i && !c) return;
          var s = r.feature && r.feature.properties && r.feature.properties.id;
          if (!(s = o(s))) return;
          if ((e.add(s), c))
            try {
              var l =
                r._icon.querySelector && (r._icon.querySelector("circle.change") || r._icon.querySelector("circle"));
              l && l.setAttribute && l.setAttribute("fill", "#f2c94c");
            } catch (t) {}
          else
            try {
              var u = r._icon.querySelector && r._icon.querySelector(".rm-earth-dot");
              u && u.classList.add("rm-earth-dot-visited");
            } catch (t) {}
          (a(r), n());
          try {
            window.dispatchEvent(new CustomEvent("rmEarthVisitedChanged"));
          } catch (t) {}
        } catch (t) {}
      }),
        (window.rmNowVisited = function () {
          try {
            e.clear();
            try {
              localStorage.removeItem(t);
            } catch (t) {}
            try {
              document.querySelectorAll(".rm-earth-dot.rm-earth-dot-visited").forEach(function (t) {
                try {
                  t.classList.remove("rm-earth-dot-visited");
                } catch (t) {}
              });
              try {
                document
                  .querySelectorAll(".rm-earth-svg svg circle.change, .rm-earth-svg svg circle")
                  .forEach(function (t) {
                    try {
                      t.setAttribute("fill", "#fff");
                    } catch (t) {}
                  });
              } catch (t) {}
            } catch (t) {}
            try {
              !(function () {
                try {
                  var t = window.layer_earth_types;
                  if (!t) return;
                  for (var e in t)
                    t.hasOwnProperty(e) &&
                      c(t[e], function (t) {
                        try {
                          i(t);
                        } catch (t) {}
                      });
                } catch (t) {}
              })();
            } catch (t) {}
            try {
              window.dispatchEvent(new CustomEvent("rmEarthVisitedChanged"));
            } catch (t) {}
          } catch (t) {}
        }));
    } catch (l) {}
  })(),
  (function () {
    function t() {
      var t = document.querySelector(".mm-control-attribution");
      if (t) {
        t.childNodes.forEach(function (t) {
          3 === t.nodeType && /^Map Data( \([^)]*\))?:$/.test(t.textContent.trim()) && t.remove();
        });
        var e = t.innerHTML.trim();
        t.style.display = "" === e || "&nbsp;" === e ? "none" : "";
      }
    }
    (t(), document.addEventListener("layeradd", t), document.addEventListener("layerremove", t));
  })());
try {
  document.addEventListener(
    "click",
    function (t) {
      var e = t && t.target;
      if (e && e.classList && e.classList.contains("rm-earth-clearvisited")) {
        "function" == typeof window.rmNowVisited && window.rmNowVisited();
        try {
          setTimeout(function () {
            window.location.reload();
          }, 50);
        } catch (t) {}
      }
    },
    !0,
  );
} catch (t) {}
/* Globe scale: surface arc measured through the current perspective camera. */
(function(){
 var control=window.__rmScaleControl;if(!control)return;
 var original=control._update;
 function active(){
  var bodies=[['countries',6371008.8],['moon',1737400],['mars',3389500]];
  for(var i=0;i<bodies.length;i++){
   var layer=window['layer_'+bodies[i][0]+'_globe'];
   if(layer&&map.hasLayer(layer)&&layer._camera&&layer._container)return {layer:layer,radius:bodies[i][1]};
  }
  return null;
 }
 control._update=function(){
  var body=active();if(!body||typeof THREE==='undefined')return original.apply(this,arguments);
  try{
   var layer=body.layer,camera=layer._camera,w=layer._container.clientWidth,h=layer._container.clientHeight;
   camera.updateMatrixWorld(true);
   var center=new THREE.Vector3(0,0,0).project(camera),ray=new THREE.Raycaster(),sphere=new THREE.Sphere(new THREE.Vector3(),1);
   function point(x){ray.setFromCamera(new THREE.Vector2(center.x+2*x/w,center.y),camera);return ray.ray.intersectSphere(sphere,new THREE.Vector3());}
   function distance(width){var a=point(-width/2),b=point(width/2);return a&&b?Math.acos(Math.max(-1,Math.min(1,a.normalize().dot(b.normalize()))))*body.radius:NaN;}
   var max=Math.min(control.options.maxWidth||195,w-20),value=distance(max);
   while(!isFinite(value)&&max>2){max*=.8;value=distance(max);}
   if(!isFinite(value)||value<=0)return;
   var power=Math.pow(10,Math.floor(Math.log10(value))),ratio=value/power;
   var rounded=(ratio>=5?5:ratio>=2?2:1)*power;
   var lo=0,hi=max;for(var i=0;i<30;i++){var mid=(lo+hi)/2;if(distance(mid)<rounded)lo=mid;else hi=mid;}
   control._mLine.style.display='';control._mLine.style.width=((lo+hi)/2)+'px';
   // This runs on a timer. New text makes every panel check itself again.
   var text=rounded>=1000?(rounded/1000)+' km':rounded+' m';
   if(control._mLine.textContent!==text)control._mLine.textContent=text;
   control._mLine.title=rmIsCzechUI()?'Vzdálenost na povrchu uprostřed zobrazení':'Surface distance at the centre of the globe';
  }catch(e){control._mLine.style.display='none';}
 };
 setInterval(function(){if(active())control._update();},150);
 map.on('layeradd layerremove resize',function(){control._update();});
})();
// The credits are one short line; a click opens all of them, the next one anywhere closes them.
document.addEventListener("click", function (event) {
  var credits = document.querySelector(".mm-control-attribution");
  if (!credits) return;
  var inside = credits.contains(event.target), open = credits.classList.contains("is-open");
  if (!inside) { credits.classList.remove("is-open"); return; }
  if (!open && credits.scrollWidth > credits.clientWidth) { event.preventDefault(); credits.classList.add("is-open"); }
  else if (open && !event.target.closest("a")) credits.classList.remove("is-open");
}, true);
