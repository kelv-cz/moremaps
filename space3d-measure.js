/* Blue measurement UI shared by the stellar Sphere views. */
(function () {
  "use strict";

  if (window.__rmSpace3DMeasureUiInstalled) return;
  window.__rmSpace3DMeasureUiInstalled = true;

  function milkyWayLyPerUnit() {
    var d2r = Math.PI / 180;
    function merc(lat) {
      return Math.log(Math.tan(Math.PI / 4 + (Number(lat) * d2r) / 2)) / d2r;
    }
    return (26700 / (merc(30) - merc(-14))) * 6;
  }

  var configs = [
    {globalName:'layer_earth_2d',key:'earth-flat',precision:8,scale:1,unit:'km',flat:true,metric:true,distance:function(a,b){return window.rmEarthSurfaceDistance(a,b);}},
    {globalName:"layer_moon_2d",key:"moon-flat",precision:8,scale:1,unit:"km",flat:true,metric:true,distance:function(a,b){return window.rmMoonSurfaceDistance(a,b);}},
    {globalName:"layer_mars_2d",key:"mars-flat",scale:1,unit:"km",flat:true,metric:true,distance:function(a,b){return window.rmMarsSurfaceDistance(a,b);}},
    { globalName: "layer_solar_2d", key: "solar-flat", scale: 149597870.7, unit: "km", flat: true },
    { globalName: "layer_stars_2d", key: "stars-flat", scale: 298/(4.8553734*360), unit: "ly", flat: true },
    { globalName: "layer_milkyway_2d", key: "milkyway-flat", scale: 99.60951889781184*2048/360, unit: "ly", flat: true },
    { globalName: "layer_localgroup_2d", key: "localgroup-flat", scale: 7353.333333333333*2048/360, unit: "ly", flat: true },
    { globalName: "layer_laniakea_2d", key: "laniakea-flat", scale: 378666.6666666667*2048/360, unit: "ly", flat: true },
    { globalName: "layer_stars_3d", key: "stars", scale: 1, unit: "ly" },
    { globalName: "layer_milkyway_3d", key: "milkyway", scale: milkyWayLyPerUnit(), unit: "ly" },
    { globalName: "layer_localgroup_3d", key: "localgroup", scale: 1 / 6, unit: "Mly" },
    { globalName: "layer_laniakea_3d", key: "laniakea", scale: 1 / 0.16, unit: "Mly" },
    { globalName: "layer_universe_3d", key: "universe", scale: 1, unit: "ly" },
    { globalName: "layer_universe_2d", key: "universe-flat", scale: 1e9, unit: "ly", flat: true },
  ];

  function toP3(v) {
    return [Number(v.x) || 0, -(Number(v.z) || 0), Number(v.y) || 0];
  }

  function formatNumber(value) {
    value = Math.max(0, Number(value) || 0);
    if (value >= 1000) return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    if (value >= 100) return value.toFixed(0);
    if (value >= 10) return value.toFixed(1);
    return value.toFixed(2);
  }

  function formatDistance(distance, config) {
    var value=distance*config.scale;if(config.metric&&value<1)return formatNumber(value*1000)+" m";
    return formatNumber(value) + " " + config.unit;
  }

  function segmentDistance(a,b,config){return config.distance?config.distance(a,b):a.distanceTo(b);}
  function totalDistance(layer,config) {
    var total = 0;
    var points = layer._measurePts || [];
    for (var i = 1; i < points.length; i++) total += segmentDistance(points[i-1],points[i],config);
    return total;
  }

  function updateHash(layer, config) {
    try {
      var points = layer._measurePts || [];
      var hash = "";
      if (points.length) {
        var encoded = points
          .map(function (point) {
            return [point.x, point.y, point.z]
              .map(function (value) {
                return String(Math.round((Number(value) || 0) * Math.pow(10,config.precision||5)) / Math.pow(10,config.precision||5));
              })
              .join(",");
          })
          .join(";");
        hash = "#m3=" + config.key + ":" + encoded;
      } else if (String(location.hash || "").indexOf("#m3=" + config.key + ":") !== 0) {
        return;
      }
      history.replaceState(null, "", location.pathname + location.search + hash);
    } catch (_e) {}
  }

  function readHash(config) {
    try {
      var prefix = "#m3=" + config.key + ":";
      var hash = String(location.hash || "");
      if (hash.indexOf(prefix) !== 0) return [];
      return hash
        .slice(prefix.length)
        .split(";")
        .map(function (part) {
          var xyz = part.split(",").map(Number);
          if (xyz.length !== 3 || !isFinite(xyz[0]) || !isFinite(xyz[1]) || !isFinite(xyz[2])) return null;
          return new THREE.Vector3(xyz[0], xyz[1], xyz[2]);
        })
        .filter(Boolean)
        .slice(0, 80);
    } catch (_e) {
      return [];
    }
  }

  function makeLineBlue(layer) {
    try {
      var material = layer._measureLine && layer._measureLine.material;
      if (material && material.color && material.color.setHex) material.color.setHex(0x3388ff);
      if (material) {
        material.transparent = true;
        material.opacity = 0;
        material.needsUpdate = true;
      }
      if (layer._measureLine) layer._measureLine.visible = false;
    } catch (_e) {}
  }

  function updateSegmentLabels(layer, config) {
    try {
      if (!layer._markerLayer) return;
      var points = layer._measurePts || [];
      var needed = Math.max(0, points.length - 1);
      layer._measureLabels = layer._measureLabels || [];
      while (layer._measureLabels.length > needed) {
        var old = layer._measureLabels.pop();
        if (old && old.parentNode) old.parentNode.removeChild(old);
      }
      while (layer._measureLabels.length < needed) {
        var label = document.createElement("div");
        label.className = "rm-stars3d-mlab";
        layer._markerLayer.appendChild(label);
        layer._measureLabels.push(label);
      }
      for (var i = 0; i < needed; i++) {
        var a = points[i];
        var b = points[i + 1];
        var mid = a.clone().add(b).multiplyScalar(0.5);
        var current = layer._measureLabels[i];
        if (current.parentNode !== layer._markerLayer) layer._markerLayer.appendChild(current);
        current.textContent = formatDistance(segmentDistance(a,b,config), config);
        current.__rmP3 = toP3(mid);
      }
    } catch (_e) {}
  }

  function removeUi(layer) {
    try {
      var handles = layer.__rmSpace3DMeasureHandles || [];
      for (var i = 0; i < handles.length; i++)
        if (handles[i] && handles[i].parentNode) handles[i].parentNode.removeChild(handles[i]);
      layer.__rmSpace3DMeasureHandles = [];
      if (layer.__rmSpace3DMeasureSvg && layer.__rmSpace3DMeasureSvg.parentNode)
        layer.__rmSpace3DMeasureSvg.parentNode.removeChild(layer.__rmSpace3DMeasureSvg);
      layer.__rmSpace3DMeasureSvg = null;
      if (layer.__rmSpace3DMeasureTotal && layer.__rmSpace3DMeasureTotal.parentNode)
        layer.__rmSpace3DMeasureTotal.parentNode.removeChild(layer.__rmSpace3DMeasureTotal);
      layer.__rmSpace3DMeasureTotal = null;
      layer.__rmSpace3DMeasureDragIndex = -1;
    } catch (_e) {}
  }

  function bindUiEvents(layer, config) {
    var host = layer._markerLayer;
    if (!host || host.__rmSpace3DMeasureUiBound) return;
    host.__rmSpace3DMeasureUiBound = true;

    host.addEventListener(
      "pointerdown",
      function (event) {
        var handle = event.target && event.target.closest ? event.target.closest(".rm-space3d-measure-handle") : null;
        var panel = event.target && event.target.closest ? event.target.closest(".rm-space3d-measure-total") : null;
        if (!handle && !panel) return;
        event.preventDefault();
        event.stopPropagation();
        if (handle) layer.__rmSpace3DMeasureDragIndex = Number(handle.getAttribute("data-index"));
      },
      true,
    );

    host.addEventListener(
      "click",
      function (event) {
        var button = event.target && event.target.closest ? event.target.closest(".rm-measure-share, .rm-measure-close") : null;
        if (!button || !button.closest(".rm-space3d-measure-total")) return;
        event.preventDefault();
        event.stopPropagation();
        if (button.classList.contains("rm-measure-close")) {
          if (typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff();
          else layer._measureClear();
          return;
        }
        updateHash(layer, config);
        if (typeof window.rmShareUrl === "function") window.rmShareUrl(location.href);
        else if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(location.href);
      },
      true,
    );
  }

  function syncUi(layer, config) {
    try {
      if (!layer._markerLayer) return;
      bindUiEvents(layer, config);
      var points = layer._measurePts || [];
      var svg = layer.__rmSpace3DMeasureSvg;
      if (!svg || svg.parentNode !== layer._markerLayer) {
        svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("class", "rm-countries-globe-measure-svg rm-space3d-measure-svg");
        layer._markerLayer.insertBefore(svg, layer._markerLayer.firstChild);
        layer.__rmSpace3DMeasureSvg = svg;
      }
      var handles = layer.__rmSpace3DMeasureHandles || [];
      handles = handles.filter(function (handle) {
        return handle && handle.parentNode === layer._markerLayer;
      });
      while (handles.length > points.length) {
        var removed = handles.pop();
        if (removed && removed.parentNode) removed.parentNode.removeChild(removed);
      }
      while (handles.length < points.length) {
        var handle = document.createElement("button");
        handle.type = "button";
        handle.className = "rm-space3d-measure-handle";
        handle.setAttribute("aria-label", "Move measurement point");
        layer._markerLayer.appendChild(handle);
        handles.push(handle);
      }
      for (var i = 0; i < handles.length; i++) {
        handles[i].setAttribute("data-index", String(i));
        handles[i].__rmP3 = toP3(points[i]);
      }
      layer.__rmSpace3DMeasureHandles = handles;

      var total = layer.__rmSpace3DMeasureTotal;
      if (points.length >= 2) {
        if (!total || total.parentNode !== layer._markerLayer) {
          total = document.createElement("div");
          total.className = "mm-tooltip rm-measure-tooltip rm-space3d-measure-total";
          total.setAttribute("role", "status");
          layer._markerLayer.appendChild(total);
          layer.__rmSpace3DMeasureTotal = total;
        }
        total.__rmP3 = toP3(points[points.length - 1]);
        total.innerHTML =
          '<div class="rm-measure-tip"><span class="rm-measure-len">' +
          formatDistance(totalDistance(layer,config), config) +
          '</span><button type="button" class="rm-coords-pop-btn rm-measure-share" aria-label="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.27 3.27 0 0 0 0-1.39l7.02-4.11A2.99 2.99 0 1 0 14 5a3 3 0 0 0 .05.52L7.03 9.63a3 3 0 1 0 0 4.74l7.02 4.11c-.03.17-.05.34-.05.52a3 3 0 1 0 3-2.92z"/></svg></button><button type="button" class="rm-coords-close rm-measure-close" aria-label="Clear measurement">×</button></div>';
      } else if (total) {
        if (total.parentNode) total.parentNode.removeChild(total);
        layer.__rmSpace3DMeasureTotal = null;
      }
      layer.__rmSpace3DMeasureUiError = "";
    } catch (_e) {
      layer.__rmSpace3DMeasureUiError = String(_e && (_e.stack || _e.message || _e));
    }
  }

  function uiNeedsRepair(layer) {
    try {
      var points = layer._measurePts || [];
      var handles = layer.__rmSpace3DMeasureHandles || [];
      if (handles.length !== points.length) return true;
      for (var i = 0; i < handles.length; i++) if (handles[i].parentNode !== layer._markerLayer) return true;
      var labels = layer._measureLabels || [];
      if (labels.length !== Math.max(0, points.length - 1)) return true;
      for (var j = 0; j < labels.length; j++) if (labels[j].parentNode !== layer._markerLayer) return true;
      if (points.length >= 2 && (!layer.__rmSpace3DMeasureSvg || layer.__rmSpace3DMeasureSvg.parentNode !== layer._markerLayer)) return true;
      if (points.length >= 2 && (!layer.__rmSpace3DMeasureTotal || layer.__rmSpace3DMeasureTotal.parentNode !== layer._markerLayer)) return true;
    } catch (_e) {
      return true;
    }
    return false;
  }

  function projectMeasurePoint(layer, point, w, h) {
    try {
      if (!point || !layer._group || !layer._camera) return null;
      var projected = point.clone();
      projected.applyMatrix4(layer._group.matrixWorld);
      projected.project(layer._camera);
      if (!isFinite(projected.x) || !isFinite(projected.y) || projected.z < -1 || projected.z > 1) return null;
      return { x: (projected.x * 0.5 + 0.5) * w, y: (-projected.y * 0.5 + 0.5) * h };
    } catch (_e) {
      return null;
    }
  }

  function projectUi(layer, config) {
    try {
      if (!layer._projectOne || !layer._container) return;
      var w = layer._container.clientWidth || 1;
      var h = layer._container.clientHeight || 1;
      var svg = layer.__rmSpace3DMeasureSvg;
      if (svg) {
        svg.setAttribute("viewBox", "0 0 " + w + " " + h);
        var path = "";
        var drawing = false;
        var points = layer._measurePts || [];
        for (var pi = 0; pi < points.length; pi++) {
          var screen = projectMeasurePoint(layer, points[pi], w, h);
          if (!screen) {
            drawing = false;
            continue;
          }
          path += (drawing ? "L" : "M") + screen.x.toFixed(1) + " " + screen.y.toFixed(1) + " ";
          drawing = true;
        }
        var markup = path
          ? '<path class="rm-countries-globe-measure-outline" d="' + path + '"/><path class="rm-countries-globe-measure-line" d="' + path + '"/>'
          : "";
        if (svg.innerHTML !== markup) svg.innerHTML = markup;
      }
      var handles = layer.__rmSpace3DMeasureHandles || [];
      for (var i = 0; i < handles.length; i++) layer._projectOne(handles[i], w, h, false);
      if (layer.__rmSpace3DMeasureTotal) layer._projectOne(layer.__rmSpace3DMeasureTotal, w, h, false);
      if(config && config.flat){
        var points=layer._measurePts||[],labels=layer._measureLabels||[];
        for(var j=0;j<labels.length;j++){
          var a=projectMeasurePoint(layer,points[j],w,h),b=projectMeasurePoint(layer,points[j+1],w,h);
          if(!a||!b)continue;
          var angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
          if(angle>90)angle-=180;if(angle< -90)angle+=180;
          labels[j].style.transform='translate('+((a.x+b.x)/2)+'px,'+((a.y+b.y)/2)+'px) translate(-50%,-50%) rotate('+angle+'deg)';
        }
        var panel=layer.__rmSpace3DMeasureTotal,last=points.length&&projectMeasurePoint(layer,points[points.length-1],w,h);
        if(panel&&last){var left=Math.min(w-panel.offsetWidth-12,last.x+14),top=Math.max(48,Math.min(h-panel.offsetHeight-12,last.y-panel.offsetHeight/2));panel.style.transform='translate('+Math.max(8,left)+'px,'+top+'px)';panel.style.marginLeft='0';}
      }
    } catch (_e) {}
  }

  function refresh(layer, config) {
    updateSegmentLabels(layer, config);
    syncUi(layer, config);
    makeLineBlue(layer);
    projectUi(layer, config);
  }

  function restore(layer, config) {
    try {
      var points = readHash(config);
      if (!points.length || !layer.__rmSpace3DOriginalMeasureAdd) return;
      var signature = String(location.hash || "");
      if (layer.__rmSpace3DMeasureRestoredHash === signature && (!config.flat || (layer._measurePts && layer._measurePts.length))) return;
      layer.__rmSpace3DMeasureRestoredHash = signature;
      if (layer.__rmSpace3DOriginalMeasureClear) layer.__rmSpace3DOriginalMeasureClear.call(layer);
      for (var i = 0; i < points.length; i++) layer.__rmSpace3DOriginalMeasureAdd.call(layer, points[i]);
      refresh(layer, config);
      if (typeof window.rmMeasureTopEnable === "function") window.rmMeasureTopEnable(true);
    } catch (_e) {}
  }

  function patchLayer(layer, config) {
    if (!layer || layer.__rmSpace3DMeasureUiPatched || typeof layer._measureAdd !== "function") return;
    layer.__rmSpace3DMeasureUiPatched = true;
    layer.__rmSpace3DOriginalMeasureAdd = layer._measureAdd;
    layer.__rmSpace3DOriginalMeasureRedraw = layer._measureRedraw;
    layer.__rmSpace3DOriginalMeasureClear = layer._measureClear;

    layer._measureAdd = function (point) {
      var result = this.__rmSpace3DOriginalMeasureAdd.call(this, point);
      refresh(this, config);
      updateHash(this, config);
      return result;
    };

    layer._measureRedraw = function () {
      var result = this.__rmSpace3DOriginalMeasureRedraw.apply(this, arguments);
      makeLineBlue(this);
      return result;
    };

    layer._measureClear = function () {
      var result = this.__rmSpace3DOriginalMeasureClear.apply(this, arguments);
      removeUi(this);
      updateHash(this, config);
      return result;
    };

    var originalProject = layer._projectMarkers;
    layer._projectMarkers = function () {
      var result = originalProject.apply(this, arguments);
      if (uiNeedsRepair(this)) {
        updateSegmentLabels(this, config);
        syncUi(this, config);
        makeLineBlue(this);
      }
      projectUi(this, config);
      return result;
    };

    var originalOnAdd = layer.onAdd;
    layer.onAdd = function () {
      var result = originalOnAdd.apply(this, arguments);
      var self = this;
      setTimeout(function () {
        syncUi(self, config);
        restore(self, config);
      }, 0);
      return result;
    };

    if (!layer.__rmSpace3DMeasureDragBound) {
      layer.__rmSpace3DMeasureDragBound = true;
      window.addEventListener(
        "pointermove",
        function (event) {
          var index = Number(layer.__rmSpace3DMeasureDragIndex);
          if (!(index >= 0) || !layer._measurePts || !layer._measurePts[index] || typeof layer._pickPlane !== "function") return;
          try {
            var point = layer._pickPlane(event);
            if (!point) return;
            layer._measurePts[index].copy(point);
            layer._measureRedraw();
            refresh(layer, config);
            updateHash(layer, config);
            event.preventDefault();
          } catch (_e) {}
        },
        true,
      );
      window.addEventListener(
        "pointerup",
        function () {
          if (Number(layer.__rmSpace3DMeasureDragIndex) >= 0) updateHash(layer, config);
          layer.__rmSpace3DMeasureDragIndex = -1;
        },
        true,
      );
    }

    if (layer._container) {
      syncUi(layer, config);
      restore(layer, config);
    }
  }

  function watch(config) {
    var current = window[config.globalName];
    if (current) patchLayer(current, config);
    try {
      var descriptor = Object.getOwnPropertyDescriptor(window, config.globalName);
      if (!descriptor || descriptor.configurable) {
        Object.defineProperty(window, config.globalName, {
          configurable: true,
          enumerable: true,
          get: function () {
            return current;
          },
          set: function (value) {
            current = value;
            patchLayer(value, config);
          },
        });
      }
    } catch (_e) {}
  }

  for (var i = 0; i < configs.length; i++) watch(configs[i]);
  setInterval(function () {
    for (var i = 0; i < configs.length; i++) patchLayer(window[configs[i].globalName], configs[i]);
  }, 1000);
})();
