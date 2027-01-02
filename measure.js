/* Surface-following measurement overlays for the Moon and Mars globes. */
(function () {
  function encodeMeasurePoints(points) {
    function zigzag(value) {
      value = Math.round(value);
      return value >= 0 ? value * 2 : value * -2 - 1;
    }
    function b36(value) {
      return Math.max(0, Math.round(value)).toString(36);
    }
    function projectPoint(point) {
      var size = 256 * Math.pow(2, 15);
      var lat = Math.max(-85.05112878, Math.min(85.05112878, Number(point.lat)));
      var lng = Math.max(-180, Math.min(180, Number(point.lng)));
      var rad = (lat * Math.PI) / 180;
      return {
        x: Math.round(((lng + 180) / 360) * size),
        y: Math.round(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * size),
      };
    }
    if (!points || !points.length) return "";
    var first = projectPoint(points[0]);
    var parts = [b36(first.x), b36(first.y)],
      x = first.x,
      y = first.y;
    for (var i = 1; i < points.length; i++) {
      var next = projectPoint(points[i]);
      parts.push(b36(zigzag(next.x - x)), b36(zigzag(next.y - y)));
      x = next.x;
      y = next.y;
    }
    return parts.join(".");
  }

  window.rmMeasureSetPoints = function (points) {
    try {
      var encoded = encodeMeasurePoints(points || []);
      history.replaceState(null, "", location.pathname + location.search + (encoded ? "#m=" + encoded : ""));
      window.dispatchEvent(new Event("hashchange"));
      return true;
    } catch (_e) {
      return false;
    }
  };

  function greatCirclePoints(points) {
    var out = [];
    points = points || [];
    for (var i = 0; i < points.length; i++) {
      var end = points[i] || {};
      if (!i) {
        out.push({ lat: Number(end.lat), lng: Number(end.lng) });
        continue;
      }
      var start = points[i - 1] || {};
      var lat1 = (Number(start.lat) * Math.PI) / 180;
      var lon1 = (Number(start.lng) * Math.PI) / 180;
      var lat2 = (Number(end.lat) * Math.PI) / 180;
      var lon2 = (Number(end.lng) * Math.PI) / 180;
      var a = [Math.cos(lat1) * Math.sin(lon1), Math.sin(lat1), Math.cos(lat1) * Math.cos(lon1)];
      var b = [Math.cos(lat2) * Math.sin(lon2), Math.sin(lat2), Math.cos(lat2) * Math.cos(lon2)];
      var dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
      var angle = Math.acos(dot);
      var sinAngle = Math.sin(angle);
      var steps = Math.max(8, Math.min(128, Math.ceil((angle * 90) / Math.PI)));
      for (var j = 1; j <= steps; j++) {
        var f = j / steps;
        var x, y, z;
        if (angle < 1e-8 || Math.abs(sinAngle) < 1e-8) {
          x = a[0] + (b[0] - a[0]) * f;
          y = a[1] + (b[1] - a[1]) * f;
          z = a[2] + (b[2] - a[2]) * f;
        } else {
          var wa = Math.sin((1 - f) * angle) / sinAngle;
          var wb = Math.sin(f * angle) / sinAngle;
          x = wa * a[0] + wb * b[0];
          y = wa * a[1] + wb * b[1];
          z = wa * a[2] + wb * b[2];
        }
        var len = Math.sqrt(x * x + y * y + z * z) || 1;
        x /= len;
        y /= len;
        z /= len;
        out.push({
          lat: (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI,
          lng: (Math.atan2(x, z) * 180) / Math.PI,
        });
      }
    }
    return out;
  }

  function project(layer, lat, lng) {
    try {
      if (!layer._camera || !layer._group || !layer._container) return null;
      var w = layer._container.clientWidth || 1;
      var h = layer._container.clientHeight || 1;
      layer._group.updateMatrixWorld(true);
      layer._camera.updateMatrixWorld(true);
      lat = (Number(lat) * Math.PI) / 180;
      lng = (Number(lng) * Math.PI) / 180;
      var c = Math.cos(lat);
      var v = new THREE.Vector3(Math.sin(lng) * c, Math.sin(lat), Math.cos(lng) * c);
      v.applyMatrix4(layer._group.matrixWorld);
      if (v.z <= 0.025) return null;
      v.project(layer._camera);
      if (!isFinite(v.x) || !isFinite(v.y)) return null;
      return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
    } catch (_e) {
      return null;
    }
  }

  function surfaceDistance(a, b, kind) {
    var radius = kind === "moon" ? 1737400 : kind === "mars" ? 3389500 : 6371000;
    var lat1 = (Number(a.lat) * Math.PI) / 180,
      lat2 = (Number(b.lat) * Math.PI) / 180;
    var dLat = lat2 - lat1,
      dLon = ((Number(b.lng) - Number(a.lng)) * Math.PI) / 180;
    var h =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * radius * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
  }

  function formatDistance(meters) {
    var km = Math.max(0, Number(meters) || 0) / 1000;
    if (km >= 1000) return String(Math.round(km)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " km";
    if (km >= 100) return km.toFixed(0) + " km";
    if (km >= 10) return km.toFixed(1) + " km";
    return km.toFixed(2) + " km";
  }

  function render(layer) {
    try {
      if (!layer.__rmMeasureSvg) return;
      var on = typeof window.rmMeasureTopIsOn === "function" && window.rmMeasureTopIsOn();
      var coordsOn = typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn();
      var exclusive = on || coordsOn;
      layer._container.classList.toggle("rm-globe-tool-exclusive", exclusive);
      if (layer._markerLayer) {
        if (exclusive) layer._markerLayer.setAttribute("inert", "");
        else layer._markerLayer.removeAttribute("inert");
      }
      if (exclusive) {
        try {
          if (document.activeElement && layer._markerLayer && layer._markerLayer.contains(document.activeElement))
            document.activeElement.blur();
        } catch (_eFocus) {}
        try {
          // The card of the pin itself stays.
          if (!(coordsOn && layer._popup && layer._popup.__rmCoordsGlobe)) layer._closePopup();
        } catch (_ePopup) {}
      }
      var points = on && typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
      var surface = greatCirclePoints(points);
      var d = "";
      var drawing = false;
      for (var i = 0; i < surface.length; i++) {
        var p = project(layer, surface[i].lat, surface[i].lng);
        if (!p) {
          drawing = false;
          continue;
        }
        d += (drawing ? "L" : "M") + p.x.toFixed(1) + " " + p.y.toFixed(1) + " ";
        drawing = true;
      }
      var svg = d
        ? '<path class="rm-countries-globe-measure-outline" d="' +
          d +
          '"/><path class="rm-countries-globe-measure-line" d="' +
          d +
          '"/>'
        : "";
      var totalDistance = 0;
      for (var si = 1; si < points.length; si++) {
        var segmentDistance = surfaceDistance(points[si - 1], points[si], layer.__rmGlobeKind);
        totalDistance += segmentDistance;
        var segmentSurface = greatCirclePoints([points[si - 1], points[si]]);
        var midIndex = Math.floor((segmentSurface.length - 1) / 2);
        var mid = segmentSurface[midIndex];
        var before = segmentSurface[Math.max(0, midIndex - 1)];
        var after = segmentSurface[Math.min(segmentSurface.length - 1, midIndex + 1)];
        var mp = mid ? project(layer, mid.lat, mid.lng) : null;
        var bp = before ? project(layer, before.lat, before.lng) : null;
        var ap = after ? project(layer, after.lat, after.lng) : null;
        if (mp && bp && ap) {
          var angleDeg = (Math.atan2(ap.y - bp.y, ap.x - bp.x) * 180) / Math.PI;
          if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;
          svg +=
            '<text class="rm-globe-measure-seg-label" x="' +
            mp.x.toFixed(1) +
            '" y="' +
            mp.y.toFixed(1) +
            '" transform="rotate(' +
            angleDeg.toFixed(1) +
            " " +
            mp.x.toFixed(1) +
            " " +
            mp.y.toFixed(1) +
            ')">' +
            formatDistance(segmentDistance) +
            "</text>";
        }
      }
      for (var j = 0; j < points.length; j++) {
        var hp = project(layer, points[j].lat, points[j].lng);
        if (hp)
          svg +=
            '<circle class="rm-countries-globe-measure-point" data-index="' +
            j +
            '" cx="' +
            hp.x.toFixed(1) +
            '" cy="' +
            hp.y.toFixed(1) +
            '" r="5"/>';
      }
      layer.__rmMeasureSvg.setAttribute(
        "viewBox",
        "0 0 " + (layer._container.clientWidth || 1) + " " + (layer._container.clientHeight || 1),
      );
      if (layer.__rmMeasureSvg.innerHTML !== svg) layer.__rmMeasureSvg.innerHTML = svg;
      if (layer.__rmMeasureTooltip) {
        var last = points.length ? points[points.length - 1] : null;
        var lastPoint = last ? project(layer, last.lat, last.lng) : null;
        if (on && lastPoint) {
          layer.__rmMeasureTooltip.style.display = "block";
          layer.__rmMeasureTooltip.style.left = lastPoint.x + "px";
          layer.__rmMeasureTooltip.style.top = lastPoint.y + "px";
          var tooltipHtml =
            '<div class="rm-measure-tip"><span class="rm-measure-len">' +
            formatDistance(totalDistance) +
            '</span><button type="button" class="rm-coords-pop-btn rm-measure-share" aria-label="Share">↗</button><button type="button" class="rm-coords-close rm-measure-close" aria-label="Clear measurement">×</button></div>';
          if (layer.__rmMeasureTooltip.innerHTML !== tooltipHtml) layer.__rmMeasureTooltip.innerHTML = tooltipHtml;
        } else layer.__rmMeasureTooltip.style.display = "none";
      }
      if (layer.__rmCoordsPoint) {
        var coords = coordsOn && typeof window.rmCoordsGetLatLng === "function" ? window.rmCoordsGetLatLng() : null;
        var coordsPoint = coords ? project(layer, coords.lat, coords.lng) : null;
        if (coordsPoint) {
          layer.__rmCoordsPoint.style.display = "block";
          layer.__rmCoordsPoint.style.left = coordsPoint.x + "px";
          layer.__rmCoordsPoint.style.top = coordsPoint.y + "px";
        } else layer.__rmCoordsPoint.style.display = "none";
      }
    } catch (_e) {}
  }

  function latLngAtPointer(layer, event) {
    try {
      var canvas = layer._renderer && layer._renderer.domElement;
      if (!canvas || !layer._camera || !layer._group || !layer._group.children.length) return null;
      var rect = canvas.getBoundingClientRect();
      var pointer = new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1,
      );
      var ray = new THREE.Raycaster();
      ray.setFromCamera(pointer, layer._camera);
      var hits = ray.intersectObject(layer._group.children[0], true);
      if (!hits.length) return null;
      layer._group.updateMatrixWorld(true);
      var p = layer._group.worldToLocal(hits[0].point.clone()).normalize();
      return {
        lat: (Math.asin(Math.max(-1, Math.min(1, p.y))) * 180) / Math.PI,
        lng: (Math.atan2(p.x, p.z) * 180) / Math.PI,
      };
    } catch (_e) {
      return null;
    }
  }

  function install(layer, kind) {
    if (!layer || layer.__rmSurfaceMeasurePatched) return layer;
    layer.__rmSurfaceMeasurePatched = true;
    layer.__rmGlobeKind = kind;
    var originalOnAdd = layer.onAdd;
    var originalAnimate = layer._animate;
    layer.onAdd = function (mapObject) {
      originalOnAdd.call(this, mapObject);
      try {
        var tool = RMCore.DomUtil.create("div", "rm-countries-globe-tool-layer", this._container);
        this.__rmMeasureSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        this.__rmMeasureSvg.setAttribute("class", "rm-countries-globe-measure-svg");
        tool.appendChild(this.__rmMeasureSvg);
        this.__rmMeasureTooltip = RMCore.DomUtil.create(
          "div",
          "mm-tooltip rm-measure-tooltip rm-globe-measure-tooltip",
          tool,
        );
        this.__rmMeasureTooltip.style.display = "none";
        this.__rmCoordsPoint = RMCore.DomUtil.create("div", "rm-countries-globe-coords-point", tool);
        this.__rmCoordsPoint.style.display = "none";
        var self = this;
        this.__rmMeasureSvg.addEventListener("pointerdown", function (event) {
          try {
            var node =
              event && event.target && event.target.closest
                ? event.target.closest(".rm-countries-globe-measure-point")
                : null;
            if (!node) return;
            event.preventDefault();
            event.stopPropagation();
            self.__rmMeasureNodeDrag = {
              index: parseInt(node.getAttribute("data-index"), 10),
              x: event.clientX,
              y: event.clientY,
              moved: false,
            };
          } catch (_e) {}
        });
        this.__rmMeasureSvg.addEventListener("click", function (event) {
          try {
            if (
              event &&
              event.target &&
              event.target.closest &&
              event.target.closest(".rm-countries-globe-measure-point")
            ) {
              event.preventDefault();
              event.stopPropagation();
            }
          } catch (_e) {}
        });
        if (!this.__rmMeasureDragBound) {
          this.__rmMeasureDragBound = true;
          window.addEventListener(
            "pointermove",
            function (event) {
              try {
                var drag = self.__rmMeasureNodeDrag;
                if (!drag) return;
                if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 3) drag.moved = true;
                if (!drag.moved) return;
                var ll = latLngAtPointer(self, event);
                var points = typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
                if (!ll || drag.index < 0 || drag.index >= points.length) return;
                points[drag.index] = ll;
                if (typeof window.rmMeasureSetPoints === "function") window.rmMeasureSetPoints(points);
                event.preventDefault();
                event.stopPropagation();
              } catch (_e) {}
            },
            true,
          );
          window.addEventListener(
            "pointerup",
            function (event) {
              try {
                var drag = self.__rmMeasureNodeDrag;
                if (!drag) return;
                self.__rmMeasureNodeDrag = null;
                if (!drag.moved) {
                  var points = typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
                  if (drag.index >= 0 && drag.index < points.length) points.splice(drag.index, 1);
                  if (typeof window.rmMeasureSetPoints === "function") window.rmMeasureSetPoints(points);
                }
                event.preventDefault();
                event.stopPropagation();
              } catch (_e) {}
            },
            true,
          );
        }
        var stopTooltipPointer = function (event) {
          try {
            event.stopPropagation();
          } catch (_e) {}
        };
        this.__rmMeasureTooltip.addEventListener("pointerdown", stopTooltipPointer);
        this.__rmMeasureTooltip.addEventListener("mousedown", stopTooltipPointer);
        this.__rmMeasureTooltip.addEventListener("touchstart", stopTooltipPointer, { passive: true });
        this.__rmMeasureTooltip.addEventListener("dblclick", stopTooltipPointer);
        this.__rmMeasureTooltip.addEventListener("wheel", stopTooltipPointer, { passive: true });
        this.__rmMeasureTooltip.addEventListener("click", function (event) {
          try {
            var button = event && event.target && event.target.closest ? event.target.closest("button") : null;
            if (!button) return;
            event.preventDefault();
            event.stopPropagation();
            if (button.classList.contains("rm-measure-close") && typeof window.rmMeasureHardOff === "function")
              window.rmMeasureHardOff();
            if (button.classList.contains("rm-measure-share") && typeof window.rmShareUrl === "function")
              window.rmShareUrl(location.href);
            render(self);
          } catch (_e) {}
        });
        this._renderer.domElement.addEventListener(
          "click",
          function (event) {
            try {
              if (self._dragMoved) return;
              var measuring = typeof window.rmMeasureTopIsOn === "function" && window.rmMeasureTopIsOn();
              var makingPoint = typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn();
              if (!measuring && !makingPoint) return;
              var ll = latLngAtPointer(self, event);
              var handled = false;
              if (ll && measuring && typeof window.rmMeasureAddLatLng === "function")
                handled = !!window.rmMeasureAddLatLng(ll);
              if (ll && makingPoint && typeof window.rmCoordsPlaceLatLng === "function")
                handled = !!window.rmCoordsPlaceLatLng(ll, { noHostPopup: true });
              if (handled) {
                event.preventDefault();
                event.stopPropagation();
                render(self);
              }
            } catch (_e) {}
          },
          true,
        );
      } catch (_e) {}
      render(this);
    };
    layer._animate = function () {
      originalAnimate.call(this);
      render(this);
    };
    return layer;
  }

  function wrap(name, existingName, kind) {
    try {
      var original = window[name];
      if (typeof original !== "function" || original.__rmSurfaceMeasureWrapped) return;
      var wrapped = function () {
        return install(original.apply(this, arguments), kind);
      };
      wrapped.__rmSurfaceMeasureWrapped = true;
      window[name] = wrapped;
      if (window[existingName]) install(window[existingName], kind);
    } catch (_e) {}
  }

  wrap("rmInit_moon_globe", "layer_moon_globe", "moon");
  wrap("rmInit_mars_globe", "layer_mars_globe", "mars");
})();
!(function () {
  var t = "rm_measure_m_v1";
  function r(t, r, e) {
    return Math.max(r, Math.min(e, t));
  }
  function e(t) {
    return (t * Math.PI) / 180;
  }
  function n(t) {
    return (180 * t) / Math.PI;
  }
  function a() {
    try {
      return "Nearest Stars" === u();
    } catch (t) {
      return !1;
    }
  }
  function o() {
    try {
      return "Solar System" === u();
    } catch (t) {
      return !1;
    }
  }
  function i() {
    return !1;
  }
  function c(t) {
    try {
      var r = Math.max(-85.0511287798066, Math.min(85.0511287798066, Number(t && t.lat))),
        e = Math.max(-180, Math.min(180, Number(t && t.lng))),
        n = "undefined" != typeof window && window.RM_BALLS_DATA ? window.RM_BALLS_DATA : null,
        a = (n && (Number(n.__HALF_EXTENT_EFFECTIVE) || Number(n.HALF_EXTENT))) || 9600,
        o = (r * Math.PI) / 180,
        c = Math.log(Math.tan(Math.PI / 4 + o / 2)) / Math.PI,
        l = e / 180;
      return { x: l * a, y: c * a };
    } catch (t) {
      return { x: 0, y: 0 };
    }
  }
  function l() {
    try {
      var t = "undefined" != typeof window && window.RM_BALLS_DATA ? window.RM_BALLS_DATA : null,
        r = t ? Number(t.__PX_PER_AU_EFFECTIVE) : 0,
        e = t ? Number(t.__HALF_EXTENT_EFFECTIVE) : 0;
      return !!(isFinite(r) && r > 0 && isFinite(e) && e > 0);
    } catch (t) {
      return !1;
    }
  }
  function u() {
    try {
      if ("undefined" != typeof window && window.__rmLastBasemapName) return String(window.__rmLastBasemapName || "");
    } catch (t) {}
    try {
      var t = ("undefined" != typeof location && location && location.pathname ? String(location.pathname || "") : "")
          .replace(/^\/+/, "")
          .split("/"),
        r = String(t[0] || "").toLowerCase();
      return (
        "layer" === r && t[1] && (r = String(t[1] || "").toLowerCase()),
        "solar" === r
          ? "Solar System"
          : "moon" === r
            ? "Moon"
            : "mars" === r
              ? "Mars"
              : "stars" === r
                ? "Nearest Stars"
                : "milky-way" === r
                  ? "Milky Way"
                  : "local-galaxies" === r
                    ? "Local Galaxies"
                    : "laniakea-supercluster" === r
                      ? "Laniakea Supercluster"
                      : "observable-universe" === r
                        ? "Visible Universe"
                        : ""
      );
    } catch (t) {
      return "";
    }
  }
  var s = {
    "Milky Way": 99.60951889781184,
    "Local Galaxies": 7353.333333333333,
    "Laniakea Supercluster": 378666.6666666667,
    "Visible Universe": 101525828.18472767,
  };
  function f(t) {
    try {
      var r = u(),
        e = s[r];
      if (!isFinite(e) || e <= 0) return 0;
      var n = t && "function" == typeof t.getZoom ? t.getZoom() : 3;
      return e / Math.pow(2, n - 3);
    } catch (t) {
      return 0;
    }
  }
  function h() {
    return !!f(null);
  }
  function y(t, n, a) {
    var o = e(t.lat),
      i = e(n.lat),
      c = i - o,
      l = e(n.lng - t.lng),
      u = Math.sin(c / 2),
      s = Math.sin(l / 2),
      f = u * u + Math.cos(o) * Math.cos(i) * s * s;
    return ((f = r(f, 0, 1)), 2 * a * Math.asin(Math.sqrt(f)));
  }
  function m(t, r, e) {
    if (a())
      return (function (t, r) {
        var e = r.lng - t.lng,
          n = r.lat - t.lat;
        return Math.sqrt(e * e + n * n) / 10;
      })(r, e);
    if (o() || i())
      try {
        var n = c(r),
          l = c(e),
          s = Number(l.x || 0) - Number(n.x || 0),
          m = Number(l.y || 0) - Number(n.y || 0);
        return (
          Math.sqrt(s * s + m * m) *
          (function () {
            try {
              var t = "undefined" != typeof window && window.RM_BALLS_DATA ? window.RM_BALLS_DATA : null,
                r = t ? Number(t.__PX_PER_AU_EFFECTIVE) : 0,
                e = (t && (Number(t.__AU_KM_EFFECTIVE) || Number(t.AU_KM))) || 149597870.7;
              return !isFinite(r) || r <= 0 ? 0 : e / r;
            } catch (t) {
              return 0;
            }
          })() *
          1e3
        );
      } catch (t) {
        return 0;
      }
    if (h())
      return (function (t, r, e) {
        try {
          var n = t.latLngToLayerPoint([r.lat, r.lng]),
            a = t.latLngToLayerPoint([e.lat, e.lng]),
            o = a.x - n.x,
            i = a.y - n.y,
            c = Math.sqrt(o * o + i * i),
            l = f(t);
          return !isFinite(l) || l <= 0 ? 0 : c * l;
        } catch (t) {
          return 0;
        }
      })(t, r, e);
    var d = (function () {
      try {
        var t = u();
        if ("Moon" === t) return 1737400;
        if ("Mars" === t) return 3389500;
      } catch (t) {}
      return 6371e3;
    })();
    if (6371e3 === d)
      try {
        return t && t.distance ? t.distance(RMCore.latLng(r.lat, r.lng), RMCore.latLng(e.lat, e.lng)) : y(r, e, d);
      } catch (t) {
        return y(r, e, d);
      }
    return y(r, e, d);
  }
  function d() {
    try {
      return "undefined" != typeof location && location.hash ? String(location.hash) : "";
    } catch (t) {
      return "";
    }
  }
  function p(t) {
    try {
      var r = String(t || "");
      ((r && "#" === r.charAt(0)) || (r = "#" + r),
        history.replaceState(null, "", location.pathname + location.search + r));
    } catch (r) {
      try {
        location.hash = String(t || "");
      } catch (t) {}
    }
  }
  function g(t) {
    return (
      !!(t = String(t || "")) &&
      ("#" === t.charAt(0) && (t = t.slice(1)), 0 === t.indexOf("m=") || 0 === t.indexOf("measure="))
    );
  }
  function v(t) {
    return 256 * Math.pow(2, t);
  }
  function w(t, n, a) {
    ((t = r(t, -85.05112878, 85.05112878)), (n = r(n, -180, 180)));
    var o = v(a),
      i = ((n + 180) / 360) * o,
      c = e(t),
      l = (1 - Math.log(Math.tan(c) + 1 / Math.cos(c)) / Math.PI) / 2;
    return ((l *= o), { x: Math.round(i), y: Math.round(l) });
  }
  function M(t, e, a) {
    var o = v(a);
    ((t = ((t % o) + o) % o), (e = r(e, 0, o)));
    var i = (t / o) * 360 - 180,
      c = Math.PI - (2 * Math.PI * e) / o;
    return { lat: r(n(Math.atan(Math.sinh(c))), -90, 90), lng: r(i, -180, 180) };
  }
  function _(t) {
    return (t = Math.round(t)) >= 0 ? 2 * t : 2 * -t - 1;
  }
  function T(t) {
    return (t = Math.round(t)) % 2 == 0 ? t / 2 : -(t + 1) / 2;
  }
  function b(t) {
    return ((t = Math.round(t)), (!isFinite(t) || t < 0) && (t = 0), t.toString(36));
  }
  function E(t) {
    if (!(t = String(t || "").trim())) return NaN;
    var r = parseInt(t, 36);
    return isFinite(r) ? r : NaN;
  }
  function S(t) {
    if (!(t = t || []).length) return "";
    for (var r = w(t[0].lat, t[0].lng, 15), e = [b(r.x), b(r.y)], n = r.x, a = r.y, o = 1; o < t.length; o++) {
      var i = w(t[o].lat, t[o].lng, 15),
        c = i.x - n,
        l = i.y - a;
      ((n = i.x), (a = i.y), e.push(b(_(c))), e.push(b(_(l))));
    }
    return e.join(".");
  }
  function x(t) {
    if (!(t = String(t || "").trim())) return [];
    var r = t.split(".");
    if (r.length < 2) return [];
    var e = E(r[0]),
      n = E(r[1]);
    if (!isFinite(e) || !isFinite(n)) return [];
    var a = [],
      o = M(e, n, 15);
    a.push({ lat: o.lat, lng: o.lng });
    for (var i = 2; i + 1 < r.length;) {
      var c = E(r[i++]),
        l = E(r[i++]);
      if (!isFinite(c) || !isFinite(l)) break;
      var u = M((e += T(c)), (n += T(l)), 15);
      a.push({ lat: u.lat, lng: u.lng });
    }
    return a;
  }
  function F(t) {
    if (("#" === (t = String(t || "")).charAt(0) && (t = t.slice(1)), 0 === t.indexOf("m="))) return x(t.slice(2));
    if (0 !== t.indexOf("measure=")) return [];
    var e = t.slice(8);
    if (!e) return [];
    for (var n = [], a = e.split("|"), o = 0; o < a.length; o++) {
      var i = String(a[o] || "").trim();
      if (i) {
        var c = i.split(",");
        if (!(c.length < 2)) {
          var l = parseFloat(c[0]),
            u = parseFloat(c[1]);
          isFinite(l) && isFinite(u) && ((l = r(l, -90, 90)), (u = r(u, -180, 180)), n.push({ lat: l, lng: u }));
        }
      }
    }
    return n;
  }
  function P(t, a, o) {
    var i = e(t.lat),
      c = e(t.lng),
      l = e(a.lat),
      u = e(a.lng),
      s = Math.sin(i),
      f = Math.cos(i),
      h = Math.sin(l),
      y = Math.cos(l),
      m = u - c,
      d = s * h + f * y * Math.cos(m);
    d = r(d, -1, 1);
    var p = Math.acos(d);
    if (!isFinite(p) || 0 === p) return { lat: t.lat, lng: t.lng };
    var g = Math.sin(p),
      v = Math.sin((1 - o) * p) / g,
      w = Math.sin(o * p) / g,
      RMCore = v * f * Math.cos(c) + w * y * Math.cos(u),
      M = v * f * Math.sin(c) + w * y * Math.sin(u),
      _ = v * s + w * h,
      T = Math.atan2(_, Math.sqrt(RMCore * RMCore + M * M)),
      b = Math.atan2(M, RMCore);
    return { lat: n(T), lng: n(b) };
  }
  function A(t) {
    if (((t = "number" == typeof t ? t : parseFloat(t)), (!isFinite(t) || t < 0) && (t = 0), o() || i())) {
      var r = t / 1e3;
      if (((!isFinite(r) || r < 0) && (r = 0), r >= 1e3)) {
        var e = String(Math.round(r));
        return (e = e.replace(/\B(?=(\d{3})+(?!\d))/g, " ")) + " km";
      }
      return r >= 100 ? r.toFixed(0) + " km" : r >= 10 ? r.toFixed(1) + " km" : r.toFixed(2) + " km";
    }
    if (a()) {
      var n = 0.9161644382330052 * t;
      if (((!isFinite(n) || n < 0) && (n = 0), n >= 1e3)) {
        var c = String(Math.round(n));
        return (c = c.replace(/\B(?=(\d{3})+(?!\d))/g, " ")) + " ly";
      }
      return (Math.round(10 * n) / 10).toFixed(1) + " ly";
    }
    if (h()) {
      var l = t;
      if (((!isFinite(l) || l < 0) && (l = 0), l >= 1e3)) {
        var u = String(Math.round(l));
        return (u = u.replace(/\B(?=(\d{3})+(?!\d))/g, " ")) + " ly";
      }
      return (Math.round(10 * l) / 10).toFixed(1) + " ly";
    }
    var s = t / 1e3;
    if (((!isFinite(s) || s < 0) && (s = 0), s >= 1e3)) {
      var f = String(Math.round(s));
      return (f = f.replace(/\B(?=(\d{3})+(?!\d))/g, " ")) + " km";
    }
    return s >= 100 ? s.toFixed(0) + " km" : s >= 10 ? s.toFixed(1) + " km" : s.toFixed(2) + " km";
  }
  function N() {
    try {
      return "undefined" != typeof window && "Measure" === window.__rmLastBasemapName;
    } catch (t) {
      return !1;
    }
  }
  var I = !1;
  function D() {
    try {
      "undefined" != typeof window &&
        "function" == typeof window.__rmTopToolsSyncButtons &&
        window.__rmTopToolsSyncButtons();
    } catch (t) {}
  }
  var C = null,
    k = null,
    R = null,
    B = null,
    U = [],
    O = [],
    H = [],
    q = !1,
    z = !1;
  function G(t) {
    try {
      if ("undefined" == typeof document || !document.body || !document.body.classList) return;
      t ? document.body.classList.add("rm-measuring") : document.body.classList.remove("rm-measuring");
    } catch (t) {}
  }
  function V() {
    try {
      if (!map || !map.getPane) return;
      !map.getPane("pane_measure") && map.createPane && map.createPane("pane_measure");
      var t = map.getPane("pane_measure");
      t && t.style && (t.style.zIndex = 1200);
    } catch (t) {}
  }
  function X() {
    if (C) return C;
    try {
      ((C = rmLG()), (window.layer_measure_overlay = C));
    } catch (t) {
      C = RMCore.layerGroup();
      try {
        window.layer_measure_overlay = C;
      } catch (t) {}
    }
    return C;
  }
  function Z() {
    try {
      C && C.clearLayers && C.clearLayers();
    } catch (t) {}
    try {
      k && (k.remove(), (k = null));
    } catch (t) {}
    try {
      R && (R.remove(), (R = null));
    } catch (t) {}
    try {
      B && (B.remove(), (B = null));
    } catch (t) {}
    for (var t = 0; t < U.length; t++)
      try {
        U[t].remove();
      } catch (t) {}
    U = [];
    for (var r = 0; r < O.length; r++)
      try {
        O[r].remove();
      } catch (t) {}
    O = [];
  }
  function J() {
    var t = (function (t) {
      if (!(t = t || []).length) return "";
      var r = S(t);
      return r ? "#m=" + r : "";
    })(H);
    p(t || "");
  }
  var K = null;
  function W(t) {
    try {
      if (!o() && !i()) return;
      if (l()) return;
      if (K) return;
      var r = 80,
        e = function () {
          try {
            K = null;
          } catch (t) {}
          try {
            if (!o() && !i()) return;
            if (l()) {
              try {
                Y(t);
              } catch (t) {}
              try {
                tt(t);
              } catch (t) {}
              return;
            }
            if ((r -= 1) <= 0) return;
            K = setTimeout(e, 100);
          } catch (t) {}
        };
      K = setTimeout(e, 100);
    } catch (t) {}
  }
  function j(t) {
    if (q) {
      (($ = !1), X(), V());
      try {
        (o() || i()) && W(t);
      } catch (t) {}
      if ((Z(), H.length)) {
        for (var r = 0; r < H.length; r++)
          (function (r) {
            var e = H[r],
              n = RMCore.marker([e.lat, e.lng], {
                draggable: !0,
                icon: RMCore.divIcon({
                  className: "rm-measure-handle",
                  html: "<span></span>",
                  iconSize: [14, 14],
                  iconAnchor: [7, 7],
                }),
                keyboard: !1,
                __rmTopTool: "measure",
                pane: "pane_measure",
                zIndexOffset: 1e3,
              });
            (n.on("click", function (e) {
              try {
                e &&
                  (RMCore.DomEvent && RMCore.DomEvent.stopPropagation && RMCore.DomEvent.stopPropagation(e),
                  RMCore.DomEvent && RMCore.DomEvent.preventDefault && RMCore.DomEvent.preventDefault(e));
              } catch (t) {}
              try {
                (H.splice(r, 1), J(), j(t));
              } catch (t) {}
            }),
              n.on("drag", function (e) {
                try {
                  var a = e && e.latlng ? e.latlng : n.getLatLng();
                  ((H[r] = { lat: a.lat, lng: a.lng }), Y(t), J(), tt(t));
                } catch (t) {}
              }),
              n.on("dragend", function () {
                try {
                  (J(), tt(t));
                } catch (t) {}
              }),
              n.addTo(C),
              U.push(n));
          })(r);
        (Y(t), H.length >= 1 && tt(t));
      }
    }
  }
  function Y(t) {
    try {
      k && (k.remove(), (k = null));
    } catch (t) {}
    try {
      R && (R.remove(), (R = null));
    } catch (t) {}
    try {
      B && (B.remove(), (B = null));
    } catch (t) {}
    for (var e = 0; e < O.length; e++)
      try {
        O[e].remove();
      } catch (t) {}
    if (((O = []), !(H.length < 2))) {
      try {
        o() && W(t);
      } catch (t) {}
      var n = (function (t, e) {
        e = e || [];
        var n = [];
        if (!t || !e.length) return n;
        if (a() || o() || i() || h()) {
          for (var c = 0; c < e.length; c++) {
            var l = e[c];
            l && n.push([l.lat, l.lng]);
          }
          return n;
        }
        for (var u = 0; u < e.length; u++) {
          var s = e[u];
          if (s)
            if (0 !== u) {
              var f = e[u - 1],
                y = s,
                d = 0;
              try {
                d = m(t, f, y);
              } catch (t) {
                d = 0;
              }
              for (var p = r(Math.ceil(d / 5e5), 8, 128), g = 1; g <= p; g++) {
                var v,
                  w = g / p;
                ((v =
                  a() || o() || i() || h()
                    ? { lat: f.lat + (y.lat - f.lat) * w, lng: f.lng + (y.lng - f.lng) * w }
                    : P(f, y, w)),
                  n.push([v.lat, v.lng]));
              }
            } else n.push([s.lat, s.lng]);
        }
        return n;
      })(t, H);
      ((R = RMCore.polyline(n, {
        color: "#fff",
        weight: 6,
        opacity: 0.92,
        lineCap: "round",
        lineJoin: "round",
        interactive: !1,
        pane: "pane_measure",
      })),
        (k = RMCore.polyline(n, {
          color: "#3388ff",
          weight: 3.5,
          opacity: 0.95,
          lineCap: "round",
          lineJoin: "round",
          interactive: !1,
          pane: "pane_measure",
        })));
      try {
        R.addTo(C);
        try {
          R.bringToBack();
        } catch (t) {}
        k.addTo(C);
      } catch (t) {
        try {
          (C.addLayer(R), C.addLayer(k));
        } catch (t) {}
      }
      try {
        for (var c = [], l = 0; l < H.length; l++) c.push([H[l].lat, H[l].lng]);
        ((B = RMCore.polyline(c, { weight: 18, opacity: 0, interactive: !0, pane: "pane_measure" })).on(
          "click",
          function (r) {
            try {
              r &&
                (RMCore.DomEvent && RMCore.DomEvent.stopPropagation && RMCore.DomEvent.stopPropagation(r),
                RMCore.DomEvent && RMCore.DomEvent.preventDefault && RMCore.DomEvent.preventDefault(r));
            } catch (t) {}
            try {
              var e = r && r.latlng ? r.latlng : null;
              if (!e) return;
              var n = (function (t, r) {
                if (!t || !H || H.length < 2 || !r) return -1;
                for (var e = t.latLngToLayerPoint(r), n = -1, a = 1 / 0, o = 0; o < H.length - 1; o++) {
                  var i = Q(
                    e,
                    t.latLngToLayerPoint([H[o].lat, H[o].lng]),
                    t.latLngToLayerPoint([H[o + 1].lat, H[o + 1].lng]),
                  );
                  i < a && ((a = i), (n = o));
                }
                return n;
              })(t, e);
              if (n < 0) return;
              (H.splice(n + 1, 0, { lat: e.lat, lng: e.lng }), J(), j(t));
            } catch (t) {}
          },
        ),
          B.addTo(C));
      } catch (t) {}
      try {
        for (var u = 0; u < H.length - 1; u++) {
          var s,
            f = H[u],
            y = H[u + 1],
            d = 0;
          try {
            d = m(t, f, y);
          } catch (t) {
            d = 0;
          }
          if (a() || o() || h())
            try {
              var p = t.latLngToLayerPoint([f.lat, f.lng]),
                g = t.latLngToLayerPoint([y.lat, y.lng]),
                v = RMCore.point((p.x + g.x) / 2, (p.y + g.y) / 2),
                w = t.layerPointToLatLng(v);
              s = { lat: w.lat, lng: w.lng };
            } catch (t) {
              s = { lat: (f.lat + y.lat) / 2, lng: (f.lng + y.lng) / 2 };
            }
          else s = P(f, y, 0.5);
          var M = 0;
          try {
            var _ = t.latLngToLayerPoint([f.lat, f.lng]),
              T = t.latLngToLayerPoint([y.lat, y.lng]);
            ((M = (180 * Math.atan2(T.y - _.y, T.x - _.x)) / Math.PI) > 90 || M < -90) && (M += 180);
          } catch (t) {
            M = 0;
          }
          var b = A(d),
            E =
              '<div class="rm-measure-seg-label-inner" style="transform:translate(-50%,-50%) rotate(' +
              M.toFixed(2) +
              'deg)">' +
              b +
              "</div>",
            S = RMCore.marker([s.lat, s.lng], {
              interactive: !1,
              keyboard: !1,
              pane: "pane_measure",
              zIndexOffset: 1e3,
              icon: RMCore.divIcon({ className: "rm-measure-seg-label", html: E }),
            });
          (S.addTo(C), O.push(S));
        }
      } catch (t) {}
    }
  }
  function Q(t, r, e) {
    var n = e.x - r.x,
      a = e.y - r.y,
      o = n * (t.x - r.x) + a * (t.y - r.y);
    if (o <= 0) {
      var i = t.x - r.x,
        c = t.y - r.y;
      return i * i + c * c;
    }
    var l = n * n + a * a;
    if (l <= o) {
      var u = t.x - e.x,
        s = t.y - e.y;
      return u * u + s * s;
    }
    var f = o / l,
      h = r.x + f * n,
      y = r.y + f * a,
      m = t.x - h,
      d = t.y - y;
    return m * m + d * d;
  }
  var $ = !1;
  function tt(t) {
    if (U.length) {
      var r = U[U.length - 1];
      if (r && r.getLatLng) {
        try {
          !(function (t) {
            try {
              if ("undefined" == typeof document || !document || !document.addEventListener) return;
              if (window.__rmMeasureTooltipGlobalBound) return;
              ((window.__rmMeasureTooltipGlobalBound = 1),
                document.addEventListener(
                  "click",
                  function (r) {
                    try {
                      var e = r && r.target ? r.target : null;
                      if (!e || !e.closest) return;
                      var n = e.closest("button.rm-measure-share, button.rm-measure-close");
                      if (!n) return;
                      if (!n.closest(".mm-tooltip.rm-measure-tooltip, .rm-measure-tooltip")) return;
                      try {
                        ("function" == typeof r.preventDefault && r.preventDefault(),
                          "function" == typeof r.stopPropagation && r.stopPropagation(),
                          "function" == typeof r.stopImmediatePropagation && r.stopImmediatePropagation());
                      } catch (t) {}
                      if (n.classList && n.classList.contains("rm-measure-close")) {
                        try {
                          "undefined" != typeof window && "function" == typeof window.rmMeasureHardOff
                            ? window.rmMeasureHardOff()
                            : ((H = []), ($ = !1), J(), j(t), (q = !1), (z = !1), D());
                        } catch (t) {}
                        return;
                      }
                      if (n.classList && n.classList.contains("rm-measure-share")) {
                        var a = "";
                        try {
                          a = n.getAttribute("data-url") || "";
                        } catch (t) {
                          a = "";
                        }
                        if (!a)
                          try {
                            a = "undefined" != typeof location ? location.href : "";
                          } catch (t) {
                            a = "";
                          }
                        try {
                          var o = t || ("undefined" != typeof window ? window.map : null);
                          if (
                            o &&
                            o.getZoom &&
                            o.getCenter &&
                            "undefined" != typeof URL &&
                            "undefined" != typeof location &&
                            location &&
                            location.href
                          ) {
                            var i = new URL(location.href),
                              c = o.getZoom(),
                              l = o.getCenter();
                            l &&
                              "number" == typeof l.lat &&
                              "number" == typeof l.lng &&
                              (i.searchParams.set("z", String(c)),
                              i.searchParams.set("lat", String(+l.lat.toFixed(6))),
                              i.searchParams.set("lng", String(+l.lng.toFixed(6))),
                              (a = i.toString()));
                          }
                        } catch (t) {}
                        try {
                          "undefined" != typeof window && "function" == typeof window.rmShareUrl
                            ? window.rmShareUrl(a)
                            : navigator &&
                              navigator.clipboard &&
                              navigator.clipboard.writeText &&
                              navigator.clipboard.writeText(a);
                        } catch (t) {}
                      }
                    } catch (t) {}
                  },
                  !0,
                ));
            } catch (t) {}
          })(t);
        } catch (t) {}
        try {
          o() && W(t);
        } catch (t) {}
        var e = (function (t, r) {
            if (((r = r || []), !t || r.length < 2)) return 0;
            for (var e = 0, n = 1; n < r.length; n++)
              try {
                e += m(t, r[n - 1], r[n]);
              } catch (t) {}
            return e;
          })(t, H),
          n = A(e),
          a = "";
        try {
          a = "undefined" != typeof location ? location.href : "";
        } catch (t) {
          a = "";
        }
        var i = "";
        try {
          i = (i = String(a || ""))
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;");
        } catch (t) {
          i = "";
        }
        var c =
          '<div class="rm-measure-tip"><span class="rm-measure-len">' +
          n +
          '</span><button type="button" class="rm-coords-pop-btn rm-measure-share" data-url="' +
          i +
          '" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.27 3.27 0 0 0 0-1.39l7.02-4.11A2.99 2.99 0 1 0 14 5a3 3 0 0 0 .05.52L7.03 9.63a3 3 0 1 0 0 4.74l7.02 4.11c-.03.17-.05.34-.05.52a3 3 0 1 0 3-2.92z"/></svg></button><button type="button" class="rm-coords-close rm-measure-close" aria-label="Clear measurement">×</button></div>';
        try {
          r.unbindPopup();
        } catch (t) {}
        try {
          (r.getTooltip && r.getTooltip()
            ? r.setTooltipContent(c)
            : r.bindTooltip(c, {
                permanent: !0,
                direction: "right",
                offset: [10, 0],
                className: "rm-measure-tooltip",
                interactive: !0,
                opacity: 1,
              }),
            $ ? r.closeTooltip && r.closeTooltip() : r.openTooltip());
        } catch (t) {}
        try {
          var l = r.getTooltip ? r.getTooltip() : null,
            u = l && l.getElement ? l.getElement() : null;
          if (u && RMCore && RMCore.DomEvent) {
            try {
              (RMCore.DomEvent.disableClickPropagation(u), RMCore.DomEvent.disableScrollPropagation(u));
            } catch (t) {}
            try {
              var s = function (t) {
                try {
                  (t && "function" == typeof t.stopImmediatePropagation && t.stopImmediatePropagation(),
                    t && "function" == typeof t.stopPropagation && t.stopPropagation());
                } catch (t) {}
              };
              (u.addEventListener("pointerdown", s, !0),
                u.addEventListener("pointerup", s, !0),
                u.addEventListener("pointermove", s, !0));
            } catch (t) {}
            var f = u.querySelector ? u.querySelector(".rm-measure-close") : null;
            f &&
              (f.onclick = function (r) {
                try {
                  (RMCore.DomEvent.stopPropagation(r), RMCore.DomEvent.preventDefault(r));
                } catch (t) {}
                try {
                  "undefined" != typeof window && "function" == typeof window.rmMeasureHardOff
                    ? window.rmMeasureHardOff()
                    : ((H = []), ($ = !1), J(), j(t), (q = !1), (z = !1), D());
                } catch (t) {}
              });
            var h = u.querySelector ? u.querySelector(".rm-measure-share") : null;
            h &&
              (h.onclick = function (r) {
                try {
                  (RMCore.DomEvent.stopPropagation(r), RMCore.DomEvent.preventDefault(r));
                } catch (t) {}
                var e = "";
                try {
                  e = h.getAttribute("data-url") || "";
                } catch (t) {
                  e = "";
                }
                if (!e)
                  try {
                    e = "undefined" != typeof location ? location.href : "";
                  } catch (t) {
                    e = "";
                  }
                try {
                  if (
                    t &&
                    t.getZoom &&
                    t.getCenter &&
                    "undefined" != typeof URL &&
                    "undefined" != typeof location &&
                    location &&
                    location.href
                  ) {
                    var n = new URL(location.href),
                      a = t.getZoom(),
                      o = t.getCenter();
                    o &&
                      "number" == typeof o.lat &&
                      "number" == typeof o.lng &&
                      (n.searchParams.set("z", String(a)),
                      n.searchParams.set("lat", String(+o.lat.toFixed(6))),
                      n.searchParams.set("lng", String(+o.lng.toFixed(6))),
                      (e = n.toString()));
                  }
                } catch (t) {}
                try {
                  "undefined" != typeof window && "function" == typeof window.rmShareUrl
                    ? window.rmShareUrl(e)
                    : navigator &&
                      navigator.clipboard &&
                      navigator.clipboard.writeText &&
                      navigator.clipboard.writeText(e);
                } catch (t) {}
              });
          }
        } catch (t) {}
      }
    }
  }
  function rt(r) {
    if (((z = !!r), G((q = !!r) && z), q)) {
      try {
        N() &&
          "undefined" != typeof location &&
          "/measure" !== location.pathname &&
          history.replaceState(null, "", "/measure" + (location.search || "") + (location.hash || ""));
      } catch (t) {}
      try {
        (X(), !(C && map && map.addLayer) || (map.hasLayer && map.hasLayer(C)) || map.addLayer(C));
      } catch (t) {}
      try {
        H = F(d());
      } catch (t) {
        H = [];
      }
      if (!H.length)
        try {
          var e = "";
          ("undefined" != typeof sessionStorage && (e = sessionStorage.getItem(t) || ""),
            e && (H = x(e)).length && p("#m=" + e));
        } catch (t) {}
      j(map);
    } else {
      try {
        var n = S(H);
        "undefined" != typeof sessionStorage && sessionStorage.setItem(t, n || "");
      } catch (t) {}
      try {
        C && map && map.removeLayer && map.hasLayer && map.hasLayer(C) && map.removeLayer(C);
      } catch (t) {}
      Z();
    }
  }
  try {
    ((window.rmMeasureTopEnable = function (t) {
      try {
        if (t) {
          try {
            "undefined" != typeof window &&
              "function" == typeof window.rmCoordsTopEnable &&
              window.rmCoordsTopEnable(!1);
          } catch (t) {}
          try {
            "undefined" != typeof window && "function" == typeof window.rmCoordsClear && window.rmCoordsClear();
          } catch (t) {}
        }
        I = !!t;
        var r = N() || I;
        if ("undefined" == typeof window || !window.map) return;
        (rt(!!r), D());
      } catch (t) {}
    }),
      (window.rmMeasureTopIsOn = function () {
        try {
          return !!I;
        } catch (t) {
          return !1;
        }
      }),
      (window.rmMeasureGetPoints = function () {
        try {
          return (H || [])
            .map(function (t) {
              return { lat: Number(t.lat), lng: Number(t.lng) };
            })
            .filter(function (t) {
              return isFinite(t.lat) && isFinite(t.lng);
            });
        } catch (t) {
          return [];
        }
      }));
  } catch (t) {}
  try {
    window.rmMeasureClearAll = function () {
      try {
        H = [];
      } catch (t) {}
      try {
        $ = !1;
      } catch (t) {}
      try {
        G(!1);
      } catch (t) {}
      try {
        C && map && map.removeLayer && map.hasLayer && map.hasLayer(C) && map.removeLayer(C);
      } catch (t) {}
      try {
        Z();
      } catch (t) {}
      try {
        ((q = !1), (z = !1));
      } catch (t) {}
      try {
        p("");
      } catch (t) {}
    };
  } catch (t) {}
  try {
    window.rmMeasureHardOff = function () {
      try {
        I = !1;
      } catch (t) {}
      try {
        q = !1;
      } catch (t) {}
      try {
        z = !1;
      } catch (t) {}
      try {
        G(!1);
      } catch (t) {}
      try {
        "undefined" != typeof window && "function" == typeof window.rmMeasureClearAll && window.rmMeasureClearAll();
      } catch (t) {}
      try {
        D();
      } catch (t) {}
    };
  } catch (t) {}
  function et(t) {
    if (q && z) {
      $ = !1;
      try {
        var r = t && t.latlng ? t.latlng : null;
        if (!r) return;
        (H.push({ lat: r.lat, lng: r.lng }), J(), j(map));
      } catch (t) {}
    }
  }
  try {
    window.rmMeasureAddLatLng = function (t) {
      try {
        return !(!q || !z || !t || (et({ latlng: t }), 0));
      } catch (t) {}
      return !1;
    };
  } catch (t) {}
  function nt() {
    if (q) {
      $ = !1;
      try {
        var t = d();
        if (!g(t)) return ((H = []), void j(map));
        ((H = F(t)), j(map));
      } catch (t) {}
    }
  }
  var at = 0;
  !(function t() {
    try {
      if (!window || !window.RMCore || !window.map) return at++ < 400 ? setTimeout(t, 25) : void 0;
    } catch (r) {
      return at++ < 400 ? setTimeout(t, 25) : void 0;
    }
    X();
    try {
      (map.on("click", et),
        map.on("baselayerchange", function (t) {
          rt(!("Measure" !== (t && t.name ? String(t.name) : "") && !I));
        }));
    } catch (t) {}
    try {
      window.addEventListener("hashchange", nt);
    } catch (t) {}
    try {
      map.whenReady(function () {
        !(function () {
          try {
            if (!g(d())) return;
            if (N() || I) return void rt(!0);
            try {
              if ("undefined" != typeof window && "function" == typeof window.rmMeasureTopEnable)
                return void window.rmMeasureTopEnable(!0);
            } catch (t) {}
            !(function () {
              try {
                ((q = !0), (z = !1), G(!1), X());
                try {
                  !(C && map && map.addLayer) || (map.hasLayer && map.hasLayer(C)) || map.addLayer(C);
                } catch (t) {}
                try {
                  H = F(d());
                } catch (t) {
                  H = [];
                }
                j(map);
              } catch (t) {}
            })();
          } catch (t) {}
        })();
      });
    } catch (t) {}
  })();
})();
