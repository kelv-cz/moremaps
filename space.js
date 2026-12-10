
function rmAstroBindHover(r, t) {
  r &&
    ((r.__rmAstroBaseStyle = t || { fillColor: "#333", fillOpacity: 1 }),
    r.on({
      mouseover: function (r) {
        rmAstroSetHoverStyle(r.target);
      },
      mouseout: function (r) {
        rmAstroNowHoverStyle(r.target);
      },
    }),
    rmAstroNowHoverStyle(r));
}
function rmAstroSetHoverStyle(r) {}
function rmAstroNowHoverStyle(r) {
  if (r && "function" == typeof r.setStyle) {
    var t = r.__rmAstroBaseStyle || { fillColor: "#ccc", fillOpacity: 1 };
    r.setStyle({
      fillColor: t.fillColor || "#333",
      fillOpacity: null != t.fillOpacity && isFinite(t.fillOpacity) ? t.fillOpacity : 1,
      color: "transparent",
      opacity: 0,
      weight: 0,
    });
  }
}
function rmEscApos(r) {
  return String(null == r ? "" : r).replace(/'/g, "&#39;");
}
function rmBindSpacePopup(r, t, e) {
  try {
    var a = { maxWidth: e || 535, maxHeight: 460 };
    if ("function" == typeof window.rmBindPopupNow) window.rmBindPopupNow(r, t, a);
    else {
      var n = { maxWidth: e || 535, maxHeight: 460, autoPan: !1 };
      "function" == typeof window.rmBindPopup ? window.rmBindPopup(r, t, n) : r && r.bindPopup && r.bindPopup(t, n);
    }
  } catch (r) {}
}
function rmDeclutterPlanetGlobeLabels(layer, kind) {
  try {
    var markers=layer&&layer._markers, root=layer&&layer._container;
    if(!markers||!root)return;
    var width=root.clientWidth||1,height=root.clientHeight||1,small=width<=700;
    var safe={left:8,right:width-8,top:48,bottom:height-74},occupied=[],items=[];
    markers.forEach(function(marker,index){
      var tip=marker.querySelector(kind==='moon'?'.rm-moon-globe-tip':'.rm-mars-globe-tip');
      if(!tip)return;
      if(marker.style.display==='none'){
        tip.style.setProperty('visibility','hidden','important');tip.dataset.rmLabelSuppressed='1';return;
      }
      var selected=marker.classList.contains('rm-globe-selected');
      var locked=marker.__rmPlanetGlobeLabelLayout;
      if(locked && (locked.selected!==selected || selected)){locked=null;marker.__rmPlanetGlobeLabelLayout=null;}
      if(locked){
        tip.style.setProperty('left',locked.left,'important');tip.style.setProperty('top',locked.top,'important');
        tip.style.setProperty('right','auto','important');tip.style.setProperty('bottom','auto','important');tip.style.setProperty('transform','none','important');
        tip.style.setProperty('visibility',locked.hidden?'hidden':'visible','important');
        if(locked.hidden)tip.dataset.rmLabelSuppressed='1';else delete tip.dataset.rmLabelSuppressed;
        return;
      }
      var cs=window.getComputedStyle(tip),widthKey=[tip.textContent,cs.fontFamily,cs.fontSize,cs.lineHeight,cs.letterSpacing,cs.paddingLeft,cs.paddingRight].join('|');
      if(tip.dataset.rmBoldWidthKey!==widthKey){
        var measure=tip.cloneNode(true);measure.style.setProperty('position','fixed','important');measure.style.setProperty('left','-10000px','important');measure.style.setProperty('top','0','important');measure.style.setProperty('right','auto','important');measure.style.setProperty('bottom','auto','important');measure.style.setProperty('transform','none','important');measure.style.setProperty('visibility','hidden','important');measure.style.setProperty('width','max-content','important');measure.style.setProperty('font-weight','700','important');marker.appendChild(measure);
        var boldWidth=window.getComputedStyle(measure).width;marker.removeChild(measure);if(parseFloat(boldWidth)>0)tip.style.setProperty('width',boldWidth,'important');tip.dataset.rmBoldWidthKey=widthKey;
      }
      var r=marker.getBoundingClientRect(),t=tip.getBoundingClientRect();
      if(!r.width||!r.height||!t.width||!t.height)return;
      var feature=marker.__rmFeature||{},props=feature.properties||{};
      items.push({marker:marker,tip:tip,index:index,name:String(props.name||''),type:String(props.type||''),selected:marker.classList.contains('rm-globe-selected'),x:r.left+r.width/2,y:r.top+r.height/2,mw:r.width,mh:r.height,tw:t.width,th:t.height,left:r.left,top:r.top});
    });
    var markerBoxes=items.map(function(item){return{left:item.left,right:item.left+item.mw,top:item.top,bottom:item.top+item.mh};});
    // Selection changes marker styling, not the stable order used to place labels.
    items.sort(function(a,b){if(a.selected!==b.selected)return a.selected?-1:1;var d=Math.hypot(a.x-width/2,a.y-height/2)-Math.hypot(b.x-width/2,b.y-height/2);return d||a.index-b.index;});
    items.forEach(function(item){
      var tip=item.tip,marker=item.marker,gap=kind==='moon'?(item.selected?14:5):9,positions=[
        [item.x-item.tw/2,item.top-gap-item.th],[item.left+item.mw+gap,item.y-item.th/2],[item.left-gap-item.tw,item.y-item.th/2],[item.x-item.tw/2,item.top+item.mh+gap],
        [item.left+item.mw+gap,item.top-gap-item.th],[item.left-gap-item.tw,item.top-gap-item.th],[item.left+item.mw+gap,item.top+item.mh+gap],[item.left-gap-item.tw,item.top+item.mh+gap]
      ],chosen=null,selectedFallback=false,limit=small?(kind==='moon'?9:11):40;
      if(kind==='moon')positions=[3,6,7,1,2,0,4,5].map(function(i){return positions[i];});
      if(!item.selected&&marker.matches(':hover,:focus-visible')){
        var wasSuppressed=tip.dataset.rmLabelSuppressed==='1',hoverBox=tip.getBoundingClientRect();
        marker.__rmPlanetGlobeLabelLayout={left:(hoverBox.left-item.left)+'px',top:(hoverBox.top-item.top)+'px',hidden:wasSuppressed,selected:item.selected};
        if(!wasSuppressed){tip.style.setProperty('visibility','visible','important');if(hoverBox.width&&hoverBox.height)occupied.push({left:hoverBox.left,right:hoverBox.right,top:hoverBox.top,bottom:hoverBox.bottom});}
        return;
      }
      if(occupied.length<limit)for(var i=0;i<positions.length;i++){
        var x=positions[i][0],y=positions[i][1],box={left:x,right:x+item.tw,top:y,bottom:y+item.th};
        if(box.left<safe.left||box.right>safe.right||box.top<safe.top||box.bottom>safe.bottom)continue;
        if(occupied.some(function(other){return box.left<other.right+5&&box.right>other.left-5&&box.top<other.bottom+4&&box.bottom>other.top-4;}))continue;
        if(markerBoxes.some(function(other){return box.left<other.right+3&&box.right>other.left-3&&box.top<other.bottom+3&&box.bottom>other.top-3;}))continue;
        chosen={x:x,y:y,box:box};break;
      }
      if(!chosen&&item.selected){
        for(var si=0;si<positions.length;si++){
          var sx=positions[si][0],sy=positions[si][1],sb={left:sx,right:sx+item.tw,top:sy,bottom:sy+item.th};
          if(sb.left>=safe.left&&sb.right<=safe.right&&sb.top>=safe.top&&sb.bottom<=safe.bottom){chosen={x:sx,y:sy,box:sb};selectedFallback=true;break;}
        }
      }
      if(!chosen&&item.selected){
        var sx=Math.max(safe.left,Math.min(safe.right-item.tw,item.x-item.tw/2)),sy=Math.max(safe.top,Math.min(safe.bottom-item.th,(kind==='moon'?item.top+item.mh+gap:item.top-gap-item.th)));
        chosen={x:sx,y:sy,box:{left:sx,right:sx+item.tw,top:sy,bottom:sy+item.th}};selectedFallback=true;
      }
      if(!chosen){
        marker.__rmPlanetGlobeLabelLayout={left:kind==='moon'?((item.mw-item.tw)/2)+'px':'0px',top:kind==='moon'?(item.mh+gap)+'px':'0px',hidden:true,selected:item.selected};
        tip.style.setProperty('visibility','hidden','important');tip.dataset.rmLabelSuppressed='1';return;
      }
      marker.__rmPlanetGlobeLabelLayout={left:(chosen.x-item.left)+'px',top:(chosen.y-item.top)+'px',hidden:false,selected:item.selected};
      tip.style.setProperty('visibility','visible','important');delete tip.dataset.rmLabelSuppressed;
      tip.style.setProperty('left',(chosen.x-item.left)+'px','important');tip.style.setProperty('top',(chosen.y-item.top)+'px','important');
      tip.style.setProperty('right','auto','important');tip.style.setProperty('bottom','auto','important');tip.style.setProperty('transform','none','important');if(!selectedFallback)occupied.push(chosen.box);
    });
  } catch(e) {}
}

function rmSpaceRouteKey(r) {
  r = String(r || "").toLowerCase();
  return "milkyway" === r
    ? "milkyway"
    : "localgroup" === r
      ? "local-group"
      : "laniakea" === r
        ? "laniakea"
        : "universe" === r
          ? "universe"
          : r;
}
function rmSpaceRouteShort(r) {
  r = rmSpaceRouteKey(r);
  return "milkyway" === r
    ? "milkyway"
    : "local-group" === r
      ? "localgroup"
      : "laniakea" === r
        ? "laniakea"
        : "universe" === r
          ? "universe"
          : r;
}
function rmSpaceNormSlug(r) {
  try {
    return String(null == r ? "" : r)
      .trim()
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  } catch (t) {
    return String(null == r ? "" : r)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
}
function rmSpaceFeatureSlug(r, t) {
  try {
    r = rmSpaceRouteKey(r);
    var e = "";
    try {
      "function" == typeof window.rmSlugForFeature && (e = String(window.rmSlugForFeature(r, t) || ""));
    } catch (a) {}
    if (!e)
      try {
        "function" == typeof window.rmSlugForFeature &&
          (e = String(window.rmSlugForFeature(rmSpaceRouteShort(r), t) || ""));
      } catch (a) {}
    return rmSpaceNormSlug(
      e ||
        (t &&
          "" + (null != t.slug ? t.slug : null != t.id ? t.id : null != t.seq ? t.seq : null != t.name ? t.name : "")),
    );
  } catch (a) {
    return "";
  }
}
function rmSpaceLayerCenter(r) {
  try {
    if (r && r.getLatLng) return r.getLatLng();
  } catch (t) {}
  try {
    if (r && r.getBounds) {
      var e = r.getBounds();
      if (e && e.isValid && e.isValid()) return e.getCenter();
      if (e && e.getCenter) return e.getCenter();
    }
  } catch (t) {}
  try {
    var a =
      r && r.feature && r.feature.geometry && r.feature.geometry.coordinates ? r.feature.geometry.coordinates : null;
    if (a && a.length >= 2 && RMCore && RMCore.latLng) return RMCore.latLng(Number(a[1]) || 0, Number(a[0]) || 0);
  } catch (t) {}
  return null;
}
function rmSpaceRouteFromPath() {
  try {
    var r = String(location.pathname || "/")
        .split("/")
        .filter(Boolean),
      t = rmSpaceRouteKey(r[0] || "");
    if (!t || ["solar", "stars", "milkyway", "local-group", "laniakea", "universe"].indexOf(t) < 0) return null;
    return { key: t, path: String(r[0] || t), slug: decodeURIComponent(String(r[1] || "")) };
  } catch (e) {
    return null;
  }
}
function rmSpacePathForRoute(r) {
  try {
    r = rmSpaceRouteKey(r);
    var t =
      String(location.pathname || "/")
        .split("/")
        .filter(Boolean)[0] || "";
    return rmSpaceRouteKey(t) === r ? t : r;
  } catch (e) {
    return rmSpaceRouteKey(r);
  }
}
function rmSpaceSyncPopupUrl(r, t) {
  try {
    t = rmSpaceRouteKey(t || (r && r.__rmRouteKey));
    var e = r && r.feature && r.feature.properties ? r.feature.properties : {};
    var a = rmSpaceFeatureSlug(t, e);
    if (!t || !a) return;
    var n = new URLSearchParams(location.search || ""),
      i = rmSpaceLayerCenter(r);
    try {
      map && map.getZoom && n.set("z", String(map.getZoom()));
    } catch (o) {}
    try {
      i && (n.set("lat", Number(i.lat).toFixed(6)), n.set("lng", Number(i.lng).toFixed(6)));
    } catch (o) {}
    var s = "function" == typeof rmQsWithLb ? rmQsWithLb(n) : n.toString(),
      l = "/" + rmSpacePathForRoute(t) + "/" + encodeURIComponent(a) + (s ? "?" + s : "") + (location.hash || "");
    if (l !== location.pathname + location.search + (location.hash || "")) history.pushState(null, "", l);
  } catch (o) {}
}
function rmBindRoutedSpacePopup(r, t, e, a) {
  try {
    r && (r.__rmRouteKey = rmSpaceRouteKey(a));
  } catch (n) {}
  rmBindSpacePopup(r, t, e);
  try {
    r &&
      r.on &&
      r.on("popupopen", function () {
        try { var popEl=r.getPopup&&r.getPopup()&&r.getPopup().getElement?r.getPopup().getElement():null; popEl&&popEl.classList&&popEl.classList.add("rm-no-click-ring"); } catch(t) {}
        try { if(window.__rmSpaceActiveTooltipEl&&window.__rmSpaceActiveTooltipEl.classList)window.__rmSpaceActiveTooltipEl.classList.remove("rm-space-label-active"); window.__rmSpaceActiveTooltipEl=null; window.__rmSpaceActiveLayer=r; var rt=r.getTooltip&&r.getTooltip(),re=rt&&rt.getElement?rt.getElement():null; if(re&&re.classList){re.classList.add("rm-space-label-active");window.__rmSpaceActiveTooltipEl=re;} } catch(t) {}
        try {
          "function" == typeof window.rmSyncSpacePopupArrows && window.rmSyncSpacePopupArrows();
        } catch (t) {}
        try {
          rmSpaceSyncPopupUrl(r, a);
        } catch (t) {}
      });
    r && r.on && r.on("popupclose",function(){if(window.__rmSpaceActiveLayer!==r)return;try{window.__rmSpaceActiveTooltipEl&&window.__rmSpaceActiveTooltipEl.classList&&window.__rmSpaceActiveTooltipEl.classList.remove("rm-space-label-active");}catch(t){}window.__rmSpaceActiveTooltipEl=null;window.__rmSpaceActiveLayer=null;});
  } catch (n) {}
}
function rmSpaceFindLayerBySlug(r, t) {
  ((r = rmSpaceRouteKey(r)), (t = rmSpaceNormSlug(t)));
  if (!r || !t) return null;
  var e = {
      solar: "layer_balls",
      stars: "layer_stars",
      milkyway: "layer_milkyway_0",
      "local-group": "layer_localgroup",
      laniakea: "layer_laniakea",
      universe: "layer_universe",
    }[r],
    a = null;
  function n(e) {
    try {
      if (!e || a) return;
      e.eachLayer
        ? e.eachLayer(function (r) {
            n(r);
          })
        : e.feature && e.feature.properties && rmSpaceFeatureSlug(r, e.feature.properties) === t && (a = e);
    } catch (i) {}
  }
  try {
    n(window[e]);
  } catch (i) {}
  return a;
}
function rmSpaceUrlLatLng() {
  try {
    var r = new URLSearchParams(location.search || ""),
      t = Number(r.get("lat")),
      e = Number(r.get("lng"));
    if (isFinite(t) && isFinite(e) && RMCore && RMCore.latLng) return RMCore.latLng(t, e);
  } catch (a) {}
  return null;
}
function rmRestoreSpacePopupFromUrlSoon() {
  try {
    var generation = (Number(window.__rmSpaceRestoreGeneration) || 0) + 1;
    window.__rmSpaceRestoreGeneration = generation;
    var r = rmSpaceRouteFromPath();
    if (!r || !r.slug) return;
    var t = 160;
    (function e() {
      try {
        if (window.__rmSpaceRestoreGeneration !== generation) return;
        var a = rmSpaceRouteFromPath();
        if (!a || !a.slug) return;
        var n = rmSpaceFindLayerBySlug(a.key, a.slug),
          i = a.key + "|" + a.slug;
        if (n) {
          if (window.__rmRestoredSpacePopupKey === i) return;
          var o = rmSpaceUrlLatLng(), s = o || rmSpaceLayerCenter(n);
          try { !o && s && map && map.panTo && map.panTo(s, { animate: !1 }); } catch (l) {}
          try { s && n.openPopup ? n.openPopup(s) : n.openPopup && n.openPopup(); } catch (l) {}
          try { window.__rmRestoredSpacePopupKey = i; } catch (l) {}
          return;
        }
        var rootName = {
          solar: "layer_balls", stars: "layer_stars", milkyway: "layer_milkyway_0",
          "local-group": "layer_localgroup", laniakea: "layer_laniakea", universe: "layer_universe"
        }[a.key];
        if (rootName && window[rootName]) return;
        t-- > 0 && setTimeout(e, 80);
      } catch (l) {}
    })();
  } catch (a) {}
}
try {
  ((window.rmRestoreSpacePopupFromUrlSoon = rmRestoreSpacePopupFromUrlSoon),
    setTimeout(rmRestoreSpacePopupFromUrlSoon, 0),
    setTimeout(rmRestoreSpacePopupFromUrlSoon, 350),
    setTimeout(rmRestoreSpacePopupFromUrlSoon, 1200));
} catch (r) {}
!(function () {
  try {
    if (!map) return;
    function r(r, t) {
      (map.getPane(r) || map.createPane(r), (map.getPane(r).style.zIndex = t));
    }
    (r("pane_space_base", 200),
      r("pane_space_edges", 250),
      r("pane_space_data", 600),
      r("pane_localgroup_bg", 550),
      r("pane_space_overlay", 650),
      r("pane_space_top", 651),
      r("pane_milkyway_0", 652),
      r("pane_moon", 350),
      r("pane_mars", 350),
      r("pane_photo", 100),
      r("pane_labels", 101),
      ["pane_space_data", "pane_milkyway_0", "pane_moon", "pane_mars"].forEach(function (r) {
        try {
          map.getPane(r).style["mix-blend-mode"] = "normal";
        } catch (r) {}
      }));
  } catch (t) {}
})();

/* Reserve bold label width in flat space maps before decluttering runs. */
(function(){
 var canvas=document.createElement('canvas'),context=canvas.getContext&&canvas.getContext('2d');
 if(!context)return;
 function reserve(root){
  if(!root||root.nodeType!==1)return;
  var labels=[];
  if(root.matches&&root.matches('.rm-stars3d-tip')&&root.closest('.rm-stars3d-marker'))labels.push(root);
  if(root.querySelectorAll)labels=labels.concat(Array.prototype.slice.call(root.querySelectorAll('.rm-stars3d-marker .rm-stars3d-tip')));
  labels.forEach(function(tip){
   if(!tip.closest('[class*="2d-scene"]'))return;
   if(tip.__rmBoldWidthReserved)return;
   var style=window.getComputedStyle(tip),size=style.fontSize||'12px',family=style.fontFamily||'Arial,sans-serif';
   context.font='700 '+size+' '+family;
   var lines=String(tip.innerText||tip.textContent||'').split(/\r?\n/),width=0;
   lines.forEach(function(line){width=Math.max(width,context.measureText(line).width);});
   if(width>0){tip.style.setProperty('width',Math.ceil(width)+'px','important');tip.style.setProperty('box-sizing','border-box','important');tip.__rmBoldWidthReserved=true;}
  });
 }
 var observer=new MutationObserver(function(records){records.forEach(function(record){record.addedNodes.forEach(reserve);});});
 observer.observe(document.documentElement,{childList:true,subtree:true});
 reserve(document.documentElement);
})();
var layer_moon_base={getAttribution:function(){return '© OpenPlanetary | <a href="/credits.html" target="_blank" rel="noopener">©</a>';}},
  layer_moon_map = RMCore.layerGroup([]),
  layer_moon_globe = null;
function rmInit_moon_globe() {
  try {
    if (window.layer_moon_globe) return window.layer_moon_globe;
    if ("undefined" == typeof THREE) return null;
    function r(r) {
      return (
        (r = Number(r)),
        isFinite(r)
          ? (r = Math.max(0, Math.min(15, r))) <= 10
            ? Math.max(1.7, Math.min(5.2, 5.2 - 0.35 * r))
            : Math.max(0.95, 1.7 - 0.15 * (r - 10))
          : 3.1
      );
    }
    function t(r) {
      return (
        (r = Number(r)),
        isFinite(r)
          ? r >= 1.7
            ? Math.max(0, Math.min(10, Math.round((5.2 - r) / 0.35)))
            : Math.max(11, Math.min(15, 10 + Math.round((1.7 - r) / 0.15)))
          : 3
      );
    }
    function e(r, t, e) {
      return (
        "https://cartocdn-gusc.global.ssl.fastly.net/opmbuilder/api/v1/map/named/opm-moon-basemap-v0-1/all/" +
        r +
        "/" +
        t +
        "/" +
        e +
        ".png"
      );
    }
    function a(r) {
      return ((r = Number(r)), isFinite(r) || (r = 6), r >= 8 ? 5 : 4);
    }
    var n = {},
      i = {};
    function o(r, t) {
      "function" == typeof r && ((t = r), (r = null));
      var o = Number(r);
      (isFinite(o) || (o = a(6)), (o = Math.max(0, Math.min(5, Math.round(o)))));
      var s = String(o);
      if (n[s])
        return (
          t &&
            setTimeout(function () {
              try {
                t(n[s]);
              } catch (r) {}
            }, 0),
          n[s]
        );
      var l = Math.pow(2, o),
        c = 256,
        m = document.createElement("canvas");
      ((m.width = Math.max(c, l * c)), (m.height = Math.max(c, l * c)));
      var u = m.getContext("2d");
      ((u.fillStyle = "#050505"), u.fillRect(0, 0, m.width, m.height));
      try {
        u.filter = marsGlobeCanvasFilter;
      } catch (r) {}
      var p = document.createElement("canvas");
      ((p.width = m.width), (p.height = Math.round(m.width / 2)));
      var d = p.getContext("2d");
      ((d.fillStyle = "#050505"), d.fillRect(0, 0, p.width, p.height));
      var _ = new THREE.CanvasTexture(p);
      try {
        _.colorSpace = THREE.SRGBColorSpace || _.colorSpace;
      } catch (r) {}
      if (
        ((function (r) {
          try {
            ((r.wrapS = THREE.RepeatWrapping), (r.offset.x = 0.25), (r.needsUpdate = !0));
          } catch (r) {}
        })(_),
        (_.anisotropy = 16),
        (_.generateMipmaps = !0),
        (_.minFilter = THREE.LinearMipmapLinearFilter),
        (_.magFilter = THREE.LinearFilter),
        (_.needsUpdate = !0),
        (n[s] = _),
        i[s])
      )
        return (i[s].push(t), _);
      i[s] = [t];
      var h = l * l;
      function y() {
        if (--h <= 0) {
          !(function () {
            try {
              var r = p.width,
                e = p.height,
                a = m.height,
                n = (85.0511287798066 * Math.PI) / 180;
              (d.clearRect(0, 0, r, e), (d.imageSmoothingEnabled = !0), (d.imageSmoothingQuality = "high"));
              for (var i = 0; i < e; i++) {
                var o = (0.5 - (i + 0.5) / e) * Math.PI;
                (o > n && (o = n), o < -n && (o = -n));
                var s = 0.5 - Math.log(Math.tan(Math.PI / 4 + o / 2)) / (2 * Math.PI),
                  l = Math.max(0, Math.min(a - 1, s * a));
                d.drawImage(m, 0, l, m.width, 1, 0, i, r, 1);
              }
              ((_.needsUpdate = !0), t && t(_));
            } catch (r) {
              try {
                (d.drawImage(m, 0, 0, m.width, m.height, 0, 0, p.width, p.height), (_.needsUpdate = !0), t && t(_));
              } catch (r) {}
            }
          })();
          try {
            var r = i[s] || [];
            delete i[s];
            for (var e = 0; e < r.length; e++) r[e] && r[e] !== t && r[e](_);
          } catch (r) {}
        }
      }
      for (var g = 0; g < l; g++)
        for (var f = 0; f < l; f++)
          (function (r, t) {
            var a = new Image();
            try {
              a.crossOrigin = "anonymous";
            } catch (r) {}
            ((a.onload = function () {
              try {
                u.drawImage(a, r * c, t * c, c, c);
              } catch (r) {}
              y();
            }),
              (a.onerror = function () {
                y();
              }),
              (a.src = e(o, r, t)));
          })(f, g);
      return _;
    }
    var s = RMCore.Layer.extend({
      onAdd: function (r) {
        ((this._map = r),
          (this._container = RMCore.DomUtil.create("div", "rm-moon-globe-layer")),
          r.getContainer().appendChild(this._container),
          RMCore.DomEvent.disableClickPropagation(this._container),
          RMCore.DomEvent.disableScrollPropagation(this._container),
          (this._renderer = new THREE.WebGLRenderer({ antialias: !0, alpha: !1 })),
          this._renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5)),
          this._renderer.setClearColor(0, 1),
          this._container.appendChild(this._renderer.domElement),
          (this._markerLayer = RMCore.DomUtil.create("div", "rm-moon-globe-markers", this._container)),
          (this._markers = []),
          (this._popup = null),
          (this._scene = new THREE.Scene()),
          (this._camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)),
          this._camera.position.set(0, 0, 3.1),
          (this._group = new THREE.Group()),
          this._scene.add(this._group));
        var e = new THREE.SphereGeometry(1, 256, 192);
        ((this._zoom = 3.1), (this._textureZoom = a(t(this._zoom))), (this._pendingTextureTimer = 0));
        var n = window.__rmMoonGlobeStaticTexture || o(this._textureZoom),
          i = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: n, side: THREE.FrontSide }));
        ((this._sphereMaterial = i.material), this._group.add(i));
        var s = new THREE.Mesh(
          e,
          new THREE.MeshBasicMaterial({ map: n, transparent: !0, opacity: 0.16, side: THREE.BackSide, depthWrite: !1 }),
        );
        ((this._backMaterial = s.material),
          this._group.add(s),
          (this._rotX = 0),
          (this._rotY = 0),
          (this._lastUrlSync = 0),
          window.__rmMoon3DView ? ((this._rotX=window.__rmMoon3DView.rotX),(this._rotY=window.__rmMoon3DView.rotY),(this._zoom=window.__rmMoon3DView.zoom)) : this._readUrlState(),
          (this._drag = null),
          (this._dragMoved = !1),
          this._bindEvents(),
          this.refreshMarkers(),
          this._resize(),
          r.on("resize", this._resize, this),
          this._animate(),
          this._restoreFromUrlSoon());
      },
      onRemove: function (r) {
        window.__rmMoon3DView={rotX:this._rotX,rotY:this._rotY,zoom:this._zoom};
        if(!window.__rmMoon2DView)window.__rmMoon2DView={lat:0,lng:0,zoom:0};
        try {
          r.off("resize", this._resize, this);
        } catch (r) {}
        try {
          cancelAnimationFrame(this._raf);
        } catch (r) {}
        try {
          this._pendingTextureTimer && clearTimeout(this._pendingTextureTimer);
        } catch (r) {}
        try {
          this._unbindEvents();
        } catch (r) {}
        try {
          this._renderer && this._renderer.dispose();
        } catch (r) {}
        try {
          this._markerLayer && (this._markerLayer.innerHTML = "");
        } catch (r) {}
        try {
          this._closePopup();
        } catch (r) {}
        try {
          this._container && this._container.parentNode && this._container.parentNode.removeChild(this._container);
        } catch (r) {}
        this._container = null;
      },
      refreshMarkers: function () {
        try {
          if (!this._markerLayer || "undefined" == typeof json_moon || !json_moon || !json_moon.features) return;
          ((this._markerLayer.innerHTML = ""), (this._markers = []));
          var r = "flags" === String((window && window.rmMoonIconMode) || "missions") ? "flags" : "missions",
            t = null;
          try {
            t = window.__rmMoonGlobeVisibleKeys || null;
          } catch (w) {
            t = null;
          }
          var e = 1959,
            a = 2025;
          try {
            window.__rmMoonGlobeYearRange &&
              ((e = Number(window.__rmMoonGlobeYearRange.from)), (a = Number(window.__rmMoonGlobeYearRange.to)));
          } catch (v) {}
          function n(r) {
            return (r = String(null == r ? "" : r))
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;");
          }
          function i(r) {
            try {
              var t = r && null != r.year && "" !== r.year ? parseInt(r.year, 10) : NaN;
              if (!isNaN(t)) return t;
              var e = r ? r.date : null,
                a = e ? new Date(e) : null;
              if (a && !isNaN(a.getTime())) return a.getUTCFullYear ? a.getUTCFullYear() : a.getFullYear();
            } catch (r) {}
            return NaN;
          }
          function o(r) {
            try {
              var t = r && r.geometry && r.geometry.coordinates ? r.geometry.coordinates : null;
              if (!t || t.length < 2) return null;
              var e = Number(t[0]),
                a = Number(t[1]);
              return isFinite(a) && isFinite(e) ? { lat: a, lng: e } : null;
            } catch (r) {}
            return null;
          }
          function s(t) {
            var e = t && t.properties ? t.properties : {};
            if ("flags" === r) {
              var a = "function" == typeof rmMoonCountryCode ? rmMoonCountryCode(e.country) : "";
              return a
                ? '<div class="rm-moon-flag-marker" style="width:30px;height:19px"><img src="markers/flags/' +
                    n(a) +
                    '.png" style="width:30px;height:19px" alt=""></div>'
                : "";
            }
            var i = String(e.type || "").trim(),
              o =
                "function" == typeof rmTypeToIcon
                  ? rmTypeToIcon(i, rmMoonTypeToIcon, 47)
                  : { svg: "robotic-lander", size: 35 },
              s = "function" == typeof rmMoonTypeClass ? rmMoonTypeClass(i) : "other",
              l = Number(o.size) || 35,
              c = null != e.seq && "" !== e.seq ? '<div class="rm-moon-seq">' + n(e.seq) + "</div>" : "";
            return (
              '<div class="rm-moon-marker rm-moon-' +
              n(s) +
              '" style="width:' +
              l +
              "px;height:" +
              l +
              'px">' +
              c +
              '<img src="markers/' +
              n(o.svg) +
              '.svg" style="width:' +
              l +
              "px;height:" +
              l +
              'px" alt=""></div>'
            );
          }
          (isFinite(e) || (e = 1959), isFinite(a) || (a = 2025));
          for (var l = 0; l < json_moon.features.length; l++) {
            var c = json_moon.features[l],
              m = c && c.properties ? c.properties : {},
              u =
                "flags" === r
                  ? "function" == typeof rmMoonCountryCode
                    ? rmMoonCountryCode(m.country)
                    : ""
                  : String(m.type || "").trim();
            if (!t || !u || !1 !== t[u]) {
              var p = i(m);
              if (isNaN(p) || !(p < e || p > a)) {
                var d = o(c);
                if (d) {
                  var _ = s(c);
                  if (_) {
                    var h = n(String(null == m.name ? "" : m.name)),
                      y = isNaN(p) ? "" : "<br>" + n(String(p)),
                      g = document.createElement("button");
                    ((g.type = "button"),
                      (g.className = "rm-moon-globe-marker"),
                      (g.innerHTML = '<span class="rm-moon-globe-tip">' + h + y + "</span>" + _),
                      g.setAttribute("aria-label", h || "Moon mission"),
                      (g.__rmLat = d.lat),
                      (g.__rmLng = d.lng),
                      (g.__rmFeature = c));
                    var f = this;
                    (g.addEventListener("pointerdown", function (r) {
                      try {
                        r.stopPropagation();
                      } catch (r) {}
                    }),
                      g.addEventListener(
                        "wheel",
                        function (r) {
                          try {
                            r.stopPropagation();
                          } catch (r) {}
                        },
                        { passive: !0 },
                      ),
                      g.addEventListener("click", function (r) {
                        try {
                          (r.preventDefault(), r.stopPropagation());
                        } catch (r) {}
                        try {
                          f._showFeaturePopup(this.__rmFeature, this.offsetLeft || 0, this.offsetTop || 0, this);
                        } catch (r) {}
                      }),
                      this._markerLayer.appendChild(g),
                      this._markers.push(g));
                  }
                }
              }
            }
          }
          this._projectMarkers();
        } catch (b) {}
      },
      _projectMarkers: function () {
        try {
          if (!(this._markers && this._markers.length && this._camera && this._group && this._container)) return;
          var r = this._container.clientWidth || 1,
            t = this._container.clientHeight || 1;
          (this._group.updateMatrixWorld(!0), this._camera.updateMatrixWorld(!0));
          for (var e = 0; e < this._markers.length; e++) {
            var a = this._markers[e],
              n = (Number(a.__rmLat) * Math.PI) / 180,
              i = (Number(a.__rmLng) * Math.PI) / 180,
              o = Math.cos(n),
              s = new THREE.Vector3(Math.sin(i) * o, Math.sin(n), Math.cos(i) * o);
            s.applyMatrix4(this._group.matrixWorld);
            var l = s.z > -0.02;
            s.project(this._camera);
            var c = (0.5 * s.x + 0.5) * r,
              m = (0.5 * -s.y + 0.5) * t;
            !l || s.z < -1 || s.z > 1 || c < -80 || c > r + 80 || m < -80 || m > t + 80
              ? (a.style.display = "none")
              : ((a.style.display = ""),
                (a.style.transform =
                  "translate(" + Math.round(c) + "px," + Math.round(m) + "px) translate(-50%,-50%)"));
          }
          rmDeclutterPlanetGlobeLabels(this, "moon");
        } catch (r) {}
      },
      _applyTextureForView: function (r) {
        try {
          if (!this._sphereMaterial || !this._backMaterial) return;
          var e = this,
            n = a(t(this._zoom));
          if (this._textureZoom === n && this._sphereMaterial.map) return;
          (this._pendingTextureTimer && clearTimeout(this._pendingTextureTimer),
            (this._pendingTextureTimer = setTimeout(
              function () {
                try {
                  e._pendingTextureTimer = 0;
                  var r = n,
                    i = o(r, function (n) {
                      try {
                        if (a(t(e._zoom)) !== r) return;
                        ((e._textureZoom = r),
                          (e._sphereMaterial.map = n),
                          (e._sphereMaterial.needsUpdate = !0),
                          (e._backMaterial.map = n),
                          (e._backMaterial.needsUpdate = !0));
                      } catch (r) {}
                    });
                  ((e._textureZoom = r),
                    (e._sphereMaterial.map = i),
                    (e._sphereMaterial.needsUpdate = !0),
                    (e._backMaterial.map = i),
                    (e._backMaterial.needsUpdate = !0));
                } catch (r) {}
              },
              r ? 0 : 450,
            )));
        } catch (r) {}
      },
      _readUrlState: function () {
        try {
          var t = new URLSearchParams(location.search || ""),
            e = Number(t.get("lat")),
            a = Number(t.get("lng")),
            n = Number(t.get("z"));
          (isFinite(a) && (this._rotY = (-a * Math.PI) / 180),
            isFinite(e) && (this._rotX = (e * Math.PI) / 180),
            isFinite(n) && (this._zoom = r(n)));
        } catch (r) {}
      },
      _syncUrl: function (r) {
        try {
          var e = Date.now();
          if (!r && e - this._lastUrlSync < 120) return;
          this._lastUrlSync = e;
          for (var a = new URLSearchParams(location.search || ""), n = (180 * -this._rotY) / Math.PI; n > 180;)
            n -= 360;
          for (; n < -180;) n += 360;
          var i = Math.max(-78, Math.min(78, (180 * this._rotX) / Math.PI));
          (a.set("lng", String(Math.round(1e5 * n) / 1e5)),
            a.set("lat", String(Math.round(1e5 * i) / 1e5)),
            a.set("z", String(t(this._zoom))),
            a.set("g", "1"));
          var o = "function" == typeof rmQsWithLb ? rmQsWithLb(a) : a.toString();
          history.replaceState(null, "", location.pathname + (o ? "?" + o : "") + (location.hash || ""));
        } catch (r) {}
      },
      _bindEvents: function () {
        var r = this;
        ((this._onDown = function (t) {
          ((r._drag = { x: t.clientX, y: t.clientY, rx: r._rotX, ry: r._rotY }),
            (r._dragMoved = !1),
            t.preventDefault());
        }),
          (this._onMove = function (t) {
            r._drag &&
              (Math.abs(t.clientX - r._drag.x) + Math.abs(t.clientY - r._drag.y) > 4 && (r._dragMoved = !0),
              (r._rotY = r._drag.ry + 0.006 * (t.clientX - r._drag.x)),
              (r._rotX = Math.max(-1.35, Math.min(1.35, r._drag.rx + 0.006 * (t.clientY - r._drag.y)))),
              r._syncUrl(!1));
          }),
          (this._onUp = function (ev) {
            (r._drag && r._syncUrl(!0), (r._drag = null));
            try {
              if (r._popup && !r._dragMoved && ev && ev.type !== "pointercancel" && r._container && r._container.contains(ev.target) && !(ev.target.closest && ev.target.closest(".rm-moon-globe-marker,.rm-mars-globe-marker,.rm-countries-globe-popup,.rm-moon-globe-popup,.rm-mars-globe-popup,button,a,input,select,.leaflet-control"))) r._closePopupAndUrl();
            } catch (_eEmptyMoonMarsClick) {}
            try {
              r._applyTextureForView(!1);
            } catch (r) {}
          }),
          (this._onWheel = function (t) {
            ((r._zoom = Math.max(0.95, Math.min(5.2, r._zoom + (t.deltaY > 0 ? 0.18 : -0.18)))), r._syncUrl(!1));
            try {
              r._applyTextureForView(!1);
            } catch (r) {}
            t.preventDefault();
          }),
          this._container.addEventListener("pointerdown", this._onDown),
          window.addEventListener("pointermove", this._onMove),
          window.addEventListener("pointerup", this._onUp),
          this._container.addEventListener("wheel", this._onWheel, { passive: !1 }));
      },
      _unbindEvents: function () {
        this._container &&
          (this._container.removeEventListener("pointerdown", this._onDown),
          window.removeEventListener("pointermove", this._onMove),
          window.removeEventListener("pointerup", this._onUp),
          this._container.removeEventListener("wheel", this._onWheel));
      },
      _featureId: function (r) {
        try {
          var t = r && r.properties ? r.properties : {},
            e = null != t.id ? t.id : null != t.seq ? t.seq : "";
          return String(null == e ? "" : e).trim();
        } catch (r) {}
        return "";
      },
      _slug: function (r) {
        try {
          var t = r && r.properties ? r.properties : {},
            e = "";
          try {
            "function" == typeof window.rmSlugForFeature && (e = String(window.rmSlugForFeature("moon", t) || ""));
          } catch (r) {}
          return (
            e || (e = String(t.slug || t.id || t.seq || t.name || "").trim()),
            e
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "")
          );
        } catch (r) {}
        return "";
      },
      _featureCenter: function (r) {
        try {
          var t = r && r.geometry && r.geometry.coordinates ? r.geometry.coordinates : null;
          if (t && t.length >= 2) return { lng: Number(t[0]) || 0, lat: Number(t[1]) || 0 };
        } catch (r) {}
        return { lng: 0, lat: 0 };
      },
      getFeatureCenter: function (r) {
        return this._featureCenter(r);
      },
      setViewLatLng: function (t, e, a, n) {
        try {
          ((t = Number(t)),
            (e = Number(e)),
            (a = Number(a)),
            isFinite(e) && (this._rotY = (-e * Math.PI) / 180),
            isFinite(t) && (this._rotX = Math.max(-1.35, Math.min(1.35, (t * Math.PI) / 180))),
            isFinite(a) && (this._zoom = r(a)),
            !1 !== n && this._syncUrl(!0));
        } catch (r) {}
      },
      _closePopup: function () {
        try {
          this._selectedMarker &&
            this._selectedMarker.classList &&
            this._selectedMarker.classList.remove("rm-globe-selected");
        } catch (r) {}
        this._selectedMarker = null;
        this._selectedFeature = null;
        try {
          this._popup && this._popup.parentNode && this._popup.parentNode.removeChild(this._popup);
        } catch (r) {}
        this._popup = null;
        try {
          this.__rmCoordsGlobePoint && this.__rmCoordsGlobePoint.parentNode && this.__rmCoordsGlobePoint.parentNode.removeChild(this.__rmCoordsGlobePoint);
        } catch (r) {}
        this.__rmCoordsGlobePoint = null;
      },
      _closePopupAndUrl: function () {
        try {
          this._closePopup();
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("moon");
        } catch (r) {}
        try {
          sessionStorage.removeItem("rm_space_globe_active:moon");
        } catch (_eClearActiveMoon) {}
        try {
          var r = new URLSearchParams(location.search || ""),
            t = "function" == typeof rmQsWithLb ? rmQsWithLb(r) : r.toString();
          history.pushState(null, "", "/moon" + (t ? "?" + t : "") + (location.hash || ""));
        } catch (r) {}
      },
      _positionPopup: function (r, t, e) {
        try {
          if (!r || !this._container) return;
          var a = this._container.getBoundingClientRect(),
            n = Math.min(640, Math.max(260, a.width - 28));
          a.width <= 700 && (n = Math.max(260, a.width - 24));
          var i = 12 + r.offsetHeight + 18;
          e < i && (e = i);
          var o = t - n / 2,
            s = Math.max(12, Math.min(a.width - n - 12, o)),
            l = s + n / 2,
            c = Math.max(18, Math.min(n - 18, t - s));
          ((r.style.left = Math.round(l) + "px"), (r.style.top = Math.round(e + 18) + "px"), r.style.setProperty("--rm-pop-tip-x", Math.round(c) + "px"));
        } catch (r) {}
      },
      _projectLatLngToScreen: function (r, t) {
        try {
          if (!this._camera || !this._group || !this._container) return null;
          var e = this._container.clientWidth || 1,
            a = this._container.clientHeight || 1;
          (this._group.updateMatrixWorld(!0),
            this._camera.updateMatrixWorld(!0),
            (r = (Number(r) * Math.PI) / 180),
            (t = (Number(t) * Math.PI) / 180));
          var n = Math.cos(r),
            i = new THREE.Vector3(Math.sin(t) * n, Math.sin(r), Math.cos(t) * n);
          return (
            i.applyMatrix4(this._group.matrixWorld),
            i.project(this._camera),
            { x: (0.5 * i.x + 0.5) * e, y: (0.5 * -i.y + 0.5) * a }
          );
        } catch (r) {}
        return null;
      },
      _showFeaturePopup: function (r, t, e, markerEl) {
        try {
          if (!r) return !1;
          // Route restoration and retries must never replace a visible detail for the same object.
          if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(r))return !0;
          this._closePopup();
          var a = r && r.properties ? r.properties : {},
            n = a;
          try {
            "function" == typeof rmSpacePopupSchema && (n = rmSpacePopupSchema(a, "moon"));
          } catch (r) {
            n = a;
          }
          var i = "";
          try {
            i = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(n) : "<b>" + String(a.name || "") + "</b>";
          } catch (r) {
            i = "<b>" + String(a.name || "") + "</b>";
          }
          var o = RMCore.DomUtil.create("div", "rm-countries-globe-popup rm-moon-globe-popup", this._container),
            s = RMCore.DomUtil.create("button", "rm-countries-globe-popup-close", o);
          ((s.type = "button"),
            (s.innerHTML = "&times;"),
            (RMCore.DomUtil.create("div", "", o).innerHTML = i),
            (this._popup = o));
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("moon", a.name || a.title || a.ms_name || "");
          try {
            var rmSel = markerEl || null;
            if (!rmSel && this._markers) {
              for (var rmSelIdx = 0; rmSelIdx < this._markers.length; rmSelIdx++) {
                if (this._markers[rmSelIdx] && this._markers[rmSelIdx].__rmFeature === r) {
                  rmSel = this._markers[rmSelIdx];
                  break;
                }
              }
            }
            if (rmSel && rmSel.classList) {
              rmSel.classList.add("rm-globe-selected");
              this._selectedMarker = rmSel;
            }
          } catch (r) {}
          this._selectedFeature = r;
          try {
            var selectedSelf = this,
              selectedFeature = r;
            var ensureSelectedMarker = function () {
              try {
                if (selectedSelf._selectedFeature !== selectedFeature || !selectedSelf._popup) return !1;
                for (var selectedIdx = 0; selectedSelf._markers && selectedIdx < selectedSelf._markers.length; selectedIdx++) {
                  var selectedEl = selectedSelf._markers[selectedIdx];
                  if (selectedEl && selectedEl.__rmFeature === selectedFeature) {
                    if (selectedSelf._selectedMarker && selectedSelf._selectedMarker !== selectedEl && selectedSelf._selectedMarker.classList)
                      selectedSelf._selectedMarker.classList.remove("rm-globe-selected");
                    if (selectedEl.classList) selectedEl.classList.add("rm-globe-selected");
                    selectedSelf._selectedMarker = selectedEl;
                    return !0;
                  }
                }
              } catch (_eEnsureSelected) {}
              return !1;
            };
            this._ensureSelectedMarker = ensureSelectedMarker;
            ensureSelectedMarker();
            [150, 350, 700, 1200, 2200, 4500, 8000].forEach(function (delay) {
              setTimeout(ensureSelectedMarker, delay);
            });
          } catch (_eScheduleSelected) {}
          var l = this._featureCenter(r);
          try {
            if (!markerEl || (this._container ? this._container.clientWidth : window.innerWidth || 0) <= 700) {
              ((this._rotY = (-Number(l.lng || 0) * Math.PI) / 180),
                (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(l.lat || 0) * Math.PI) / 180))),
                this._group &&
                  ((this._group.rotation.x = this._rotX),
                  (this._group.rotation.y = this._rotY),
                  this._group.updateMatrixWorld && this._group.updateMatrixWorld(!0)),
                this._camera && this._camera.updateMatrixWorld && this._camera.updateMatrixWorld(!0));
            }
          } catch (r) {}
          try {
            this._projectMarkers && this._projectMarkers();
          } catch (r) {}
          var c =
            markerEl && markerEl.__rmRestoreAnchor
              ? { x: Number(markerEl.__rmRestoreAnchor.x) || 0, y: Number(markerEl.__rmRestoreAnchor.y) || 0 }
              : null;
          try {
            if (!c)
              for (var d = 0; this._markers && d < this._markers.length; d++) {
              var _m = this._markers[d];
              if (_m && _m.__rmFeature === r) {
                var _el = _m.querySelector && _m.querySelector(".rm-moon-marker,.rm-moon-flag-marker"),
                  _rr = (_el || _m).getBoundingClientRect(),
                  _cr = this._container.getBoundingClientRect();
                c = { x: _rr.left + _rr.width / 2 - _cr.left, y: _rr.top + _rr.height / 2 - _cr.top };
                break;
              }
            }
          } catch (r) {}
          c || (c = this._projectLatLngToScreen(l.lat, l.lng));
          (c && ((t = c.x), (e = c.y)), this._positionPopup(o, Number(t) || 0, Number(e) || 0));
          try {
            window.rmUiOnPopupOpen && window.rmUiOnPopupOpen(o);
          } catch (r) {}
          try { window.rmSpace3dAddZoom && window.rmSpace3dAddZoom(this, o, r); } catch (r) {}
          var m = this,
            u = function (r) {
              try {
                r &&
                  (r.preventDefault(), r.stopPropagation(), r.stopImmediatePropagation && r.stopImmediatePropagation());
              } catch (r) {}
              m._closePopupAndUrl();
            };
          (s.addEventListener("pointerdown", u, !0),
            s.addEventListener("mousedown", u, !0),
            s.addEventListener("touchstart", u, !0),
            s.addEventListener("click", u, !0));
          try {
            var p = this._slug(r);
            if (p) {
              try {
                var restoreKind = this === window.layer_mars_globe ? "mars" : "moon";
                sessionStorage.setItem("rm_space_globe_active:" + restoreKind, JSON.stringify({ slug: p, savedAt: Date.now() }));
                var restoreRect = this._container ? this._container.getBoundingClientRect() : null;
                sessionStorage.setItem(
                  "rm_space_globe_view:" + restoreKind + ":" + p,
                  JSON.stringify({
                    rotX: Number(this._rotX),
                    rotY: Number(this._rotY),
                    zoom: Number(this._zoom),
                    anchorX: restoreRect && restoreRect.width ? Math.max(0, Math.min(1, (Number(t) || 0) / restoreRect.width)) : 0.5,
                    anchorY: restoreRect && restoreRect.height ? Math.max(0, Math.min(1, (Number(e) || 0) / restoreRect.height)) : 0.5,
                    geoLat: Number(l.lat || 0),
                    geoLng: Number(l.lng || 0),
                    savedAt: Date.now(),
                  }),
                );
              } catch (_eStoreGlobeView) {}
              var d = new URLSearchParams(location.search || "");
              d.set("g", "1");
              if (!markerEl || (this._container ? this._container.clientWidth : window.innerWidth || 0) <= 700) {
                d.set("lng", String(Math.round(1e5 * l.lng) / 1e5));
                d.set("lat", String(Math.round(1e5 * l.lat) / 1e5));
              }
              var _ = "function" == typeof rmQsWithLb ? rmQsWithLb(d) : d.toString();
              history.pushState(
                null,
                "",
                "/moon/" + encodeURIComponent(p) + (_ ? "?" + _ : "") + (location.hash || ""),
              );
            }
          } catch (r) {}
          return !0;
        } catch (r) {}
        return !1;
      },
      findFeatureById: function (r) {
        try {
          r = String(null == r ? "" : r).trim();
          for (var t = json_moon && json_moon.features ? json_moon.features : [], e = 0; e < t.length; e++)
            if (this._featureId(t[e]) === r) return t[e];
        } catch (r) {}
        return null;
      },
      findFeatureBySlug: function (r) {
        try {
          r = String(null == r ? "" : r)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
          for (var t = json_moon && json_moon.features ? json_moon.features : [], e = 0; e < t.length; e++)
            if (this._slug(t[e]) === r) return t[e];
        } catch (r) {}
        return null;
      },
      openFeaturePopupById: function (r) {
        var t = this.findFeatureById(r);
        if (!t) return !1;
        var e = this._featureCenter(t);
        return (
          (this._rotY = (-Number(e.lng || 0) * Math.PI) / 180),
          (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(e.lat || 0) * Math.PI) / 180))),
          this._syncUrl(!1),
          this._showFeaturePopup(t)
        );
      },
      openFeaturePopupBySlug: function (r) {
        var t = this.findFeatureBySlug(r);
        if (!t) return !1;
        if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(t))return !0;
        var e = this._featureCenter(t);
        return (
          (this._rotY = (-Number(e.lng || 0) * Math.PI) / 180),
          (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(e.lat || 0) * Math.PI) / 180))),
          this._syncUrl(!1),
          this._showFeaturePopup(t)
        );
      },
      openFeaturePopupBySlugAtCurrentView: function (r) {
        try {
          var t = this.findFeatureBySlug(r);
          if (!t) return !1;
          if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(t))return !0;
          var kind = this === window.layer_mars_globe ? "mars" : "moon";
          var key = this._slug(t);
          var stored = null;
          try {
            var raw = sessionStorage.getItem("rm_space_globe_view:" + kind + ":" + key);
            stored = raw ? JSON.parse(raw) : null;
          } catch (_eStoredGlobeView) {
            stored = null;
          }
          if (
            stored &&
            isFinite(Number(stored.rotX)) &&
            isFinite(Number(stored.rotY)) &&
            isFinite(Number(stored.zoom))
          ) {
            this._rotX = Number(stored.rotX);
            this._rotY = Number(stored.rotY);
            this._zoom = Number(stored.zoom);
            if (this._group) {
              this._group.rotation.x = this._rotX;
              this._group.rotation.y = this._rotY;
              if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(!0);
            }
            if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(!0);
            var rect = this._container ? this._container.getBoundingClientRect() : null;
            var anchorX = isFinite(Number(stored.anchorX)) ? Math.max(0, Math.min(1, Number(stored.anchorX))) : 0.5;
            var anchorY = isFinite(Number(stored.anchorY)) ? Math.max(0, Math.min(1, Number(stored.anchorY))) : 0.5;
            var x = rect ? rect.width * anchorX : 0;
            var y = rect ? rect.height * anchorY : 0;
            return this._showFeaturePopup(t, x, y, { __rmRestoreOnly: !0, __rmRestoreAnchor: { x: x, y: y } });
          }
          var e = null;
          for (var a = 0; this._markers && a < this._markers.length; a++) {
            var n = this._markers[a];
            if (n && n.__rmFeature === t) {
              try {
                var i = n.getBoundingClientRect();
                if (i && i.width > 0 && i.height > 0 && getComputedStyle(n).display !== "none") e = n;
              } catch (_eMarkerRect) {}
              break;
            }
          }
          return this._showFeaturePopup(t, e ? e.offsetLeft || 0 : 0, e ? e.offsetTop || 0 : 0, e || { __rmRestoreOnly: !0 });
        } catch (_eRestoreAtView) {}
        return !1;
      },
      _restoreFromUrlSoon: function () {
        var r = this;
        try {
          var t = 250,
            e = function () {
              try {
                var a = String(location.pathname || "")
                  .split("/")
                  .filter(Boolean);
                if ("moon" !== String(a[0] || "").toLowerCase()) return;
                if (!a[1]) return;
                var n = new URLSearchParams(location.search || "");
                if ("1" !== String(n.get("g") || "")) return;
                var s = decodeURIComponent(a[1]);
                var o = function () {
                  var wide = (r._container ? r._container.clientWidth : window.innerWidth || 0) > 700;
                  return wide && typeof r.openFeaturePopupBySlugAtCurrentView === "function"
                    ? r.openFeaturePopupBySlugAtCurrentView(s)
                    : r.openFeaturePopupBySlug(s);
                };
                if (o()) {
                  [150, 350, 700, 1200, 2200, 4500, 8000].forEach(function (delay) {
                    setTimeout(function () {
                      try {
                        var path = String(location.pathname || "").split("/").filter(Boolean);
                        if (String(path[0] || "").toLowerCase() !== String(a[0] || "").toLowerCase()) return;
                        if (!path[1] || decodeURIComponent(path[1]) !== s) return;
                        if (String(new URLSearchParams(location.search || "").get("g") || "") !== "1") return;
                        var pop = r._popup;
                        var visible = !!(pop && pop.isConnected);
                        if (visible && pop.getBoundingClientRect) {
                          var box = pop.getBoundingClientRect();
                          visible = box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 && box.left < window.innerWidth && box.top < window.innerHeight;
                          var panel = pop.querySelector && pop.querySelector(":scope > div:not(.rm-countries-globe-popup-close)");
                          if (visible && panel && panel.getBoundingClientRect) {
                            var panelBox = panel.getBoundingClientRect();
                            var panelStyle = getComputedStyle(panel);
                            visible =
                              panelStyle.display !== "none" &&
                              panelStyle.visibility !== "hidden" &&
                              panelBox.width > 0 &&
                              panelBox.height > 0 &&
                              panelBox.right > 0 &&
                              panelBox.bottom > 0 &&
                              panelBox.left < window.innerWidth &&
                              panelBox.top < window.innerHeight;
                          }
                        }
                        if (!visible) o();
                        else if (typeof r._ensureSelectedMarker === "function") r._ensureSelectedMarker();
                      } catch (_eRestoreWatch) {}
                    }, delay);
                  });
                  return;
                }
                t-- > 0 && setTimeout(e, 120);
              } catch (r) {}
            };
          setTimeout(e, 0);
        } catch (r) {}
      },
      _resize: function () {
        try {
          if (!this._container || !this._renderer || !this._camera) return;
          var r = this._container.clientWidth || 1,
            t = this._container.clientHeight || 1;
          (this._renderer.setSize(r, t, !1), (this._camera.aspect = r / t), this._camera.updateProjectionMatrix());
        } catch (r) {}
      },
      _animate: function () {
        var r = this;
        r._raf = requestAnimationFrame(function () {
          r._animate();
        });
        if (window.rm3dNeedsRender && !window.rm3dNeedsRender(r)) return;
        try {
          ((this._camera.position.z = this._zoom),
            (this._group.rotation.x = this._rotX),
            (this._group.rotation.y = this._rotY),
            this._projectMarkers(),
            this._renderer.render(this._scene, this._camera),
            window.rmEarthGraticule?.afterGlobeRender(this));
        } catch (r) {}
      },
    });
    window.layer_moon_globe = new s();
    try {
      layer_moon_globe = window.layer_moon_globe;
    } catch (l) {}
    return window.layer_moon_globe;
  } catch (c) {}
  return null;
}
try {
  ((window.rmInit_moon_globe = rmInit_moon_globe), (window.layer_moon_globe = layer_moon_globe));
} catch (r) {}
var layer_mars_globe = null;
function rmInit_mars_globe() {
  try {
    if (window.layer_mars_globe) return window.layer_mars_globe;
    if ("undefined" == typeof THREE) return null;
    function r(r) {
      return (
        (r = Number(r)),
        isFinite(r)
          ? (r = Math.max(0, Math.min(15, r))) <= 10
            ? Math.max(1.7, Math.min(5.2, 5.2 - 0.35 * r))
            : Math.max(0.95, 1.7 - 0.15 * (r - 10))
          : 3.1
      );
    }
    function t(r) {
      return (
        (r = Number(r)),
        isFinite(r)
          ? r >= 1.7
            ? Math.max(0, Math.min(10, Math.round((5.2 - r) / 0.35)))
            : Math.max(11, Math.min(15, 10 + Math.round((1.7 - r) / 0.15)))
          : 3
      );
    }
    function e(r, t, e) {
      return "/tiles/mars/" + r + "/" + t + "/" + e + ".png";
    }
    function a(r) {
      return ((r = Number(r)), isFinite(r) || (r = 6), r >= 8 ? 5 : 4);
    }
    var n = {},
      i = {};
    function o(r, t) {
      "function" == typeof r && ((t = r), (r = null));
      var o = Number(r);
      (isFinite(o) || (o = a(6)), (o = Math.max(0, Math.min(5, Math.round(o)))));
      var s = String(o);
      if (n[s])
        return (
          t &&
            setTimeout(function () {
              try {
                t(n[s]);
              } catch (r) {}
            }, 0),
          n[s]
        );
      var l = Math.pow(2, o),
        c = 256,
        m = document.createElement("canvas");
      ((m.width = Math.max(c, l * c)), (m.height = Math.max(c, l * c)));
      var u = m.getContext("2d");
      ((u.fillStyle = "#050505"), u.fillRect(0, 0, m.width, m.height));
      var p = document.createElement("canvas");
      ((p.width = m.width), (p.height = Math.round(m.width / 2)));
      var d = p.getContext("2d");
      ((d.fillStyle = "#050505"), d.fillRect(0, 0, p.width, p.height));
      var _ = new THREE.CanvasTexture(p);
      try {
        _.colorSpace = THREE.SRGBColorSpace || _.colorSpace;
      } catch (r) {}
      if (
        ((function (r) {
          try {
            ((r.wrapS = THREE.RepeatWrapping), (r.offset.x = 0.25), (r.needsUpdate = !0));
          } catch (r) {}
        })(_),
        (_.anisotropy = 16),
        (_.generateMipmaps = !0),
        (_.minFilter = THREE.LinearMipmapLinearFilter),
        (_.magFilter = THREE.LinearFilter),
        (_.needsUpdate = !0),
        (n[s] = _),
        i[s])
      )
        return (i[s].push(t), _);
      i[s] = [t];
      var h = l * l;
      function y() {
        if (--h <= 0) {
          !(function () {
            try {
              var r = p.width,
                e = p.height,
                a = m.height,
                n = (85.0511287798066 * Math.PI) / 180;
              (d.clearRect(0, 0, r, e), (d.imageSmoothingEnabled = !0), (d.imageSmoothingQuality = "high"));
              for (var i = 0; i < e; i++) {
                var o = (0.5 - (i + 0.5) / e) * Math.PI;
                (o > n && (o = n), o < -n && (o = -n));
                var s = 0.5 - Math.log(Math.tan(Math.PI / 4 + o / 2)) / (2 * Math.PI),
                  l = Math.max(0, Math.min(a - 1, s * a));
                d.drawImage(m, 0, l, m.width, 1, 0, i, r, 1);
              }
              ((_.needsUpdate = !0), t && t(_));
            } catch (r) {
              try {
                (d.drawImage(m, 0, 0, m.width, m.height, 0, 0, p.width, p.height), (_.needsUpdate = !0), t && t(_));
              } catch (r) {}
            }
          })();
          try {
            var r = i[s] || [];
            delete i[s];
            for (var e = 0; e < r.length; e++) r[e] && r[e] !== t && r[e](_);
          } catch (r) {}
        }
      }
      for (var g = 0; g < l; g++)
        for (var f = 0; f < l; f++)
          (function (r, t) {
            var a = new Image();
            try {
              a.crossOrigin = "anonymous";
            } catch (r) {}
            ((a.onload = function () {
              try {
                u.drawImage(a, r * c, t * c, c, c);
              } catch (r) {}
              y();
            }),
              (a.onerror = function () {
                y();
              }),
              (a.src = e(o, r, t)));
          })(f, g);
      return _;
    }
    var s = RMCore.Layer.extend({
      onAdd: function (r) {
        ((this._map = r),
          (this._container = RMCore.DomUtil.create("div", "rm-mars-globe-layer")),
          r.getContainer().appendChild(this._container),
          RMCore.DomEvent.disableClickPropagation(this._container),
          RMCore.DomEvent.disableScrollPropagation(this._container),
          (this._renderer = new THREE.WebGLRenderer({ antialias: !0, alpha: !1 })),
          this._renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5)),
          this._renderer.setClearColor(0, 1),
          this._container.appendChild(this._renderer.domElement),
          (this._markerLayer = RMCore.DomUtil.create("div", "rm-mars-globe-markers", this._container)),
          (this._markers = []),
          (this._popup = null),
          (this._scene = new THREE.Scene()),
          (this._camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100)),
          this._camera.position.set(0, 0, 3.1),
          (this._group = new THREE.Group()),
          this._scene.add(this._group));
        var e = new THREE.SphereGeometry(1, 256, 192);
        ((this._zoom = 3.1), (this._textureZoom = a(t(this._zoom))), (this._pendingTextureTimer = 0));
        var n = window.__rmMarsGlobeStaticTexture || o(this._textureZoom),
          i = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: n, side: THREE.FrontSide }));
        ((this._sphereMaterial = i.material), this._group.add(i));
        var s = new THREE.Mesh(
          e,
          new THREE.MeshBasicMaterial({ map: n, transparent: !0, opacity: 0.16, side: THREE.BackSide, depthWrite: !1 }),
        );
        ((this._backMaterial = s.material),
          this._group.add(s),
          (this._rotX = 0),
          (this._rotY = 0),
          (this._lastUrlSync = 0),
          window.__rmMars3DView ? ((this._rotX=window.__rmMars3DView.rotX),(this._rotY=window.__rmMars3DView.rotY),(this._zoom=window.__rmMars3DView.zoom)) : this._readUrlState(),
          (this._drag = null),
          (this._dragMoved = !1),
          this._bindEvents(),
          this.refreshMarkers(),
          this._resize(),
          r.on("resize", this._resize, this),
          this._animate(),
          this._restoreFromUrlSoon());
      },
      onRemove: function (r) {
        window.__rmMars3DView={rotX:this._rotX,rotY:this._rotY,zoom:this._zoom};
        if(!window.__rmMars2DView)window.__rmMars2DView={lat:0,lng:0,zoom:0};
        try {
          r.off("resize", this._resize, this);
        } catch (r) {}
        try {
          cancelAnimationFrame(this._raf);
        } catch (r) {}
        try {
          this._pendingTextureTimer && clearTimeout(this._pendingTextureTimer);
        } catch (r) {}
        try {
          this._unbindEvents();
        } catch (r) {}
        try {
          this._renderer && this._renderer.dispose();
        } catch (r) {}
        try {
          this._markerLayer && (this._markerLayer.innerHTML = "");
        } catch (r) {}
        try {
          this._closePopup();
        } catch (r) {}
        try {
          this._container && this._container.parentNode && this._container.parentNode.removeChild(this._container);
        } catch (r) {}
        this._container = null;
      },
      refreshMarkers: function () {
        try {
          if (!this._markerLayer || "undefined" == typeof json_mars || !json_mars || !json_mars.features) return;
          ((this._markerLayer.innerHTML = ""), (this._markers = []));
          var r = "flags" === String((window && window.rmMarsIconMode) || "missions") ? "flags" : "missions",
            t = null;
          try {
            t = window.__rmMarsGlobeVisibleKeys || null;
          } catch (w) {
            t = null;
          }
          var e = 1959,
            a = 2025;
          try {
            window.__rmMarsGlobeYearRange &&
              ((e = Number(window.__rmMarsGlobeYearRange.from)), (a = Number(window.__rmMarsGlobeYearRange.to)));
          } catch (v) {}
          function n(r) {
            return (r = String(null == r ? "" : r))
              .replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;");
          }
          function i(r) {
            try {
              var t = r && null != r.year && "" !== r.year ? parseInt(r.year, 10) : NaN;
              if (!isNaN(t)) return t;
              var e = r ? r.date : null,
                a = e ? new Date(e) : null;
              if (a && !isNaN(a.getTime())) return a.getUTCFullYear ? a.getUTCFullYear() : a.getFullYear();
            } catch (r) {}
            return NaN;
          }
          function o(r) {
            try {
              var t = r && r.geometry && r.geometry.coordinates ? r.geometry.coordinates : null;
              if (!t || t.length < 2) return null;
              var e = Number(t[0]),
                a = Number(t[1]);
              return isFinite(a) && isFinite(e) ? { lat: a, lng: e } : null;
            } catch (r) {}
            return null;
          }
          function s(t) {
            var e = t && t.properties ? t.properties : {};
            if ("flags" === r && e.type !== "Volcano" && e.type !== "Pole") {
              var a = "function" == typeof rmMarsCountryCode ? rmMarsCountryCode(e.country) : "";
              return a
                ? '<div class="rm-mars-flag-marker" style="width:30px;height:19px"><img src="markers/flags/' +
                    n(a) +
                    '.png" style="width:30px;height:19px" alt=""></div>'
                : "";
            }
            var i = String(e.type || "").trim(),
              o =
                "function" == typeof rmTypeToIcon
                  ? rmTypeToIcon(i, rmMarsTypeToIcon, 47)
                  : { svg: "robotic-lander", size: 35 },
              s = "function" == typeof rmMarsTypeClass ? rmMarsTypeClass(i) : "other",
              l = Number(o.size) || 35,
              c = null != e.seq && "" !== e.seq ? '<div class="rm-mars-seq">' + n(e.seq) + "</div>" : "";
            return (
              '<div class="rm-mars-marker rm-mars-' +
              n(s) +
              '" style="width:' +
              l +
              "px;height:" +
              l +
              'px">' +
              c +
              '<img src="markers/' +
              n(o.svg) +
              '.svg" style="width:' +
              l +
              "px;height:" +
              l +
              'px" alt=""></div>'
            );
          }
          (isFinite(e) || (e = 1959), isFinite(a) || (a = 2025));
          for (var l = 0; l < json_mars.features.length; l++) {
            var c = json_mars.features[l],
              m = c && c.properties ? c.properties : {},
              u =
                "flags" === r && m.type !== "Volcano" && m.type !== "Pole"
                  ? "function" == typeof rmMarsCountryCode
                    ? rmMarsCountryCode(m.country)
                    : ""
                  : String(m.type || "").trim();
            if (!t || !u || !1 !== t[u]) {
              var p = i(m);
              if (isNaN(p) || !(p < e || p > a)) {
                var d = o(c);
                if (d) {
                  var _ = s(c);
                  if (_) {
                    var h = n(String(null == m.name ? "" : m.name)),
                      y = isNaN(p) ? "" : "<br>" + n(String(p)),
                      g = document.createElement("button");
                    ((g.type = "button"),
                      (g.className = "rm-mars-globe-marker"),
                      (g.innerHTML = '<span class="rm-mars-globe-tip">' + h + y + "</span>" + _),
                      g.setAttribute("aria-label", h || "Mars mission"),
                      (g.__rmLat = d.lat),
                      (g.__rmLng = d.lng),
                      (g.__rmFeature = c));
                    g.style.zIndex = /^(Rover|Crewed Lander)$/.test(m.type) ? '1000' : '0';
                    var f = this;
                    (g.addEventListener("pointerdown", function (r) {
                      try {
                        r.stopPropagation();
                      } catch (r) {}
                    }),
                      g.addEventListener(
                        "wheel",
                        function (r) {
                          try {
                            r.stopPropagation();
                          } catch (r) {}
                        },
                        { passive: !0 },
                      ),
                      g.addEventListener("click", function (r) {
                        try {
                          (r.preventDefault(), r.stopPropagation());
                        } catch (r) {}
                        try {
                          f._showFeaturePopup(this.__rmFeature, this.offsetLeft || 0, this.offsetTop || 0, this);
                        } catch (r) {}
                      }),
                      this._markerLayer.appendChild(g),
                      this._markers.push(g));
                  }
                }
              }
            }
          }
          this._projectMarkers();
        } catch (b) {}
      },
      _projectMarkers: function () {
        try {
          if (!(this._markers && this._markers.length && this._camera && this._group && this._container)) return;
          var r = this._container.clientWidth || 1,
            t = this._container.clientHeight || 1;
          (this._group.updateMatrixWorld(!0), this._camera.updateMatrixWorld(!0));
          for (var e = 0; e < this._markers.length; e++) {
            var a = this._markers[e],
              n = (Number(a.__rmLat) * Math.PI) / 180,
              i = (Number(a.__rmLng) * Math.PI) / 180,
              o = Math.cos(n),
              s = new THREE.Vector3(Math.sin(i) * o, Math.sin(n), Math.cos(i) * o);
            s.applyMatrix4(this._group.matrixWorld);
            var l = s.z > -0.02;
            s.project(this._camera);
            var c = (0.5 * s.x + 0.5) * r,
              m = (0.5 * -s.y + 0.5) * t;
            !l || s.z < -1 || s.z > 1 || c < -80 || c > r + 80 || m < -80 || m > t + 80
              ? (a.style.display = "none")
              : ((a.style.display = ""),
                (a.style.transform =
                  "translate(" + Math.round(c) + "px," + Math.round(m) + "px) translate(-50%,-50%)"));
          }
          rmDeclutterPlanetGlobeLabels(this, "mars");
        } catch (r) {}
      },
      _applyTextureForView: function (r) {
        try {
          if (!this._sphereMaterial || !this._backMaterial) return;
          var e = this,
            n = a(t(this._zoom));
          if (this._textureZoom === n && this._sphereMaterial.map) return;
          (this._pendingTextureTimer && clearTimeout(this._pendingTextureTimer),
            (this._pendingTextureTimer = setTimeout(
              function () {
                try {
                  e._pendingTextureTimer = 0;
                  var r = n,
                    i = o(r, function (n) {
                      try {
                        if (a(t(e._zoom)) !== r) return;
                        ((e._textureZoom = r),
                          (e._sphereMaterial.map = n),
                          (e._sphereMaterial.needsUpdate = !0),
                          (e._backMaterial.map = n),
                          (e._backMaterial.needsUpdate = !0));
                      } catch (r) {}
                    });
                  ((e._textureZoom = r),
                    (e._sphereMaterial.map = i),
                    (e._sphereMaterial.needsUpdate = !0),
                    (e._backMaterial.map = i),
                    (e._backMaterial.needsUpdate = !0));
                } catch (r) {}
              },
              r ? 0 : 450,
            )));
        } catch (r) {}
      },
      _readUrlState: function () {
        try {
          var t = new URLSearchParams(location.search || ""),
            e = Number(t.get("lat")),
            a = Number(t.get("lng")),
            n = Number(t.get("z"));
          (isFinite(a) && (this._rotY = (-a * Math.PI) / 180),
            isFinite(e) && (this._rotX = (e * Math.PI) / 180),
            isFinite(n) && (this._zoom = r(n)));
        } catch (r) {}
      },
      _syncUrl: function (r) {
        try {
          var e = Date.now();
          if (!r && e - this._lastUrlSync < 120) return;
          this._lastUrlSync = e;
          for (var a = new URLSearchParams(location.search || ""), n = (180 * -this._rotY) / Math.PI; n > 180;)
            n -= 360;
          for (; n < -180;) n += 360;
          var i = Math.max(-78, Math.min(78, (180 * this._rotX) / Math.PI));
          (a.set("lng", String(Math.round(1e5 * n) / 1e5)),
            a.set("lat", String(Math.round(1e5 * i) / 1e5)),
            a.set("z", String(t(this._zoom))),
            a.set("g", "1"));
          var o = "function" == typeof rmQsWithLb ? rmQsWithLb(a) : a.toString();
          history.replaceState(null, "", location.pathname + (o ? "?" + o : "") + (location.hash || ""));
        } catch (r) {}
      },
      _bindEvents: function () {
        var r = this;
        ((this._onDown = function (t) {
          ((r._drag = { x: t.clientX, y: t.clientY, rx: r._rotX, ry: r._rotY }),
            (r._dragMoved = !1),
            t.preventDefault());
        }),
          (this._onMove = function (t) {
            r._drag &&
              (Math.abs(t.clientX - r._drag.x) + Math.abs(t.clientY - r._drag.y) > 4 && (r._dragMoved = !0),
              (r._rotY = r._drag.ry + 0.006 * (t.clientX - r._drag.x)),
              (r._rotX = Math.max(-1.35, Math.min(1.35, r._drag.rx + 0.006 * (t.clientY - r._drag.y)))),
              r._syncUrl(!1));
          }),
          (this._onUp = function (ev) {
            (r._drag && r._syncUrl(!0), (r._drag = null));
            try {
              if (r._popup && !r._dragMoved && ev && ev.type !== "pointercancel" && r._container && r._container.contains(ev.target) && !(ev.target.closest && ev.target.closest(".rm-moon-globe-marker,.rm-mars-globe-marker,.rm-countries-globe-popup,.rm-moon-globe-popup,.rm-mars-globe-popup,button,a,input,select,.leaflet-control"))) r._closePopupAndUrl();
            } catch (_eEmptyMoonMarsClick) {}
            try {
              r._applyTextureForView(!1);
            } catch (r) {}
          }),
          (this._onWheel = function (t) {
            ((r._zoom = Math.max(0.95, Math.min(5.2, r._zoom + (t.deltaY > 0 ? 0.18 : -0.18)))), r._syncUrl(!1));
            try {
              r._applyTextureForView(!1);
            } catch (r) {}
            t.preventDefault();
          }),
          this._container.addEventListener("pointerdown", this._onDown),
          window.addEventListener("pointermove", this._onMove),
          window.addEventListener("pointerup", this._onUp),
          this._container.addEventListener("wheel", this._onWheel, { passive: !1 }));
      },
      _unbindEvents: function () {
        this._container &&
          (this._container.removeEventListener("pointerdown", this._onDown),
          window.removeEventListener("pointermove", this._onMove),
          window.removeEventListener("pointerup", this._onUp),
          this._container.removeEventListener("wheel", this._onWheel));
      },
      _featureId: function (r) {
        try {
          var t = r && r.properties ? r.properties : {},
            e = null != t.id ? t.id : null != t.seq ? t.seq : "";
          return String(null == e ? "" : e).trim();
        } catch (r) {}
        return "";
      },
      _slug: function (r) {
        try {
          var t = r && r.properties ? r.properties : {},
            e = "";
          try {
            "function" == typeof window.rmSlugForFeature && (e = String(window.rmSlugForFeature("mars", t) || ""));
          } catch (r) {}
          return (
            e || (e = String(t.slug || t.id || t.seq || t.name || "").trim()),
            e
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "")
          );
        } catch (r) {}
        return "";
      },
      _featureCenter: function (r) {
        try {
          var t = r && r.geometry && r.geometry.coordinates ? r.geometry.coordinates : null;
          if (t && t.length >= 2) return { lng: Number(t[0]) || 0, lat: Number(t[1]) || 0 };
        } catch (r) {}
        return { lng: 0, lat: 0 };
      },
      getFeatureCenter: function (r) {
        return this._featureCenter(r);
      },
      setViewLatLng: function (t, e, a, n) {
        try {
          ((t = Number(t)),
            (e = Number(e)),
            (a = Number(a)),
            isFinite(e) && (this._rotY = (-e * Math.PI) / 180),
            isFinite(t) && (this._rotX = Math.max(-1.35, Math.min(1.35, (t * Math.PI) / 180))),
            isFinite(a) && (this._zoom = r(a)),
            !1 !== n && this._syncUrl(!0));
        } catch (r) {}
      },
      _closePopup: function () {
        try {
          this._selectedMarker &&
            this._selectedMarker.classList &&
            this._selectedMarker.classList.remove("rm-globe-selected");
        } catch (r) {}
        this._selectedMarker = null;
        this._selectedFeature = null;
        try {
          this._popup && this._popup.parentNode && this._popup.parentNode.removeChild(this._popup);
        } catch (r) {}
        this._popup = null;
        try {
          this.__rmCoordsGlobePoint && this.__rmCoordsGlobePoint.parentNode && this.__rmCoordsGlobePoint.parentNode.removeChild(this.__rmCoordsGlobePoint);
        } catch (r) {}
        this.__rmCoordsGlobePoint = null;
      },
      _closePopupAndUrl: function () {
        try {
          this._closePopup();
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("mars");
        } catch (r) {}
        try {
          sessionStorage.removeItem("rm_space_globe_active:mars");
        } catch (_eClearActiveMars) {}
        try {
          var r = new URLSearchParams(location.search || ""),
            t = "function" == typeof rmQsWithLb ? rmQsWithLb(r) : r.toString();
          history.pushState(null, "", "/mars" + (t ? "?" + t : "") + (location.hash || ""));
        } catch (r) {}
      },
      _positionPopup: function (r, t, e) {
        try {
          if (!r || !this._container) return;
          var a = this._container.getBoundingClientRect(),
            n = Math.min(640, Math.max(260, a.width - 28));
          a.width <= 700 && (n = Math.max(260, a.width - 24));
          var i = 12 + r.offsetHeight + 18;
          e < i && (e = i);
          var o = t - n / 2,
            s = Math.max(12, Math.min(a.width - n - 12, o)),
            l = s + n / 2,
            c = Math.max(18, Math.min(n - 18, t - s));
          ((r.style.left = Math.round(l) + "px"), (r.style.top = Math.round(e + 18) + "px"), r.style.setProperty("--rm-pop-tip-x", Math.round(c) + "px"));
        } catch (r) {}
      },
      _projectLatLngToScreen: function (r, t) {
        try {
          if (!this._camera || !this._group || !this._container) return null;
          var e = this._container.clientWidth || 1,
            a = this._container.clientHeight || 1;
          (this._group.updateMatrixWorld(!0),
            this._camera.updateMatrixWorld(!0),
            (r = (Number(r) * Math.PI) / 180),
            (t = (Number(t) * Math.PI) / 180));
          var n = Math.cos(r),
            i = new THREE.Vector3(Math.sin(t) * n, Math.sin(r), Math.cos(t) * n);
          return (
            i.applyMatrix4(this._group.matrixWorld),
            i.project(this._camera),
            { x: (0.5 * i.x + 0.5) * e, y: (0.5 * -i.y + 0.5) * a }
          );
        } catch (r) {}
        return null;
      },
      _showFeaturePopup: function (r, t, e, markerEl) {
        try {
          if (!r) return !1;
          // Route restoration and retries must never replace a visible detail for the same object.
          if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(r))return !0;
          this._closePopup();
          var a = r && r.properties ? r.properties : {},
            n = a;
          try {
            "function" == typeof rmSpacePopupSchema && (n = rmSpacePopupSchema(a, "mars"));
          } catch (r) {
            n = a;
          }
          var i = "";
          try {
            i = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(n) : "<b>" + String(a.name || "") + "</b>";
          } catch (r) {
            i = "<b>" + String(a.name || "") + "</b>";
          }
          var o = RMCore.DomUtil.create("div", "rm-countries-globe-popup rm-mars-globe-popup", this._container),
            s = RMCore.DomUtil.create("button", "rm-countries-globe-popup-close", o);
          ((s.type = "button"),
            (s.innerHTML = "&times;"),
            (RMCore.DomUtil.create("div", "", o).innerHTML = i),
            (this._popup = o));
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("mars", a.name || a.title || a.ms_name || "");
          try {
            var rmSel = markerEl || null;
            if (!rmSel && this._markers) {
              for (var rmSelIdx = 0; rmSelIdx < this._markers.length; rmSelIdx++) {
                if (this._markers[rmSelIdx] && this._markers[rmSelIdx].__rmFeature === r) {
                  rmSel = this._markers[rmSelIdx];
                  break;
                }
              }
            }
            if (rmSel && rmSel.classList) {
              rmSel.classList.add("rm-globe-selected");
              this._selectedMarker = rmSel;
            }
          } catch (r) {}
          this._selectedFeature = r;
          try {
            var selectedSelf = this,
              selectedFeature = r;
            var ensureSelectedMarker = function () {
              try {
                if (selectedSelf._selectedFeature !== selectedFeature || !selectedSelf._popup) return !1;
                for (var selectedIdx = 0; selectedSelf._markers && selectedIdx < selectedSelf._markers.length; selectedIdx++) {
                  var selectedEl = selectedSelf._markers[selectedIdx];
                  if (selectedEl && selectedEl.__rmFeature === selectedFeature) {
                    if (selectedSelf._selectedMarker && selectedSelf._selectedMarker !== selectedEl && selectedSelf._selectedMarker.classList)
                      selectedSelf._selectedMarker.classList.remove("rm-globe-selected");
                    if (selectedEl.classList) selectedEl.classList.add("rm-globe-selected");
                    selectedSelf._selectedMarker = selectedEl;
                    return !0;
                  }
                }
              } catch (_eEnsureSelected) {}
              return !1;
            };
            this._ensureSelectedMarker = ensureSelectedMarker;
            ensureSelectedMarker();
            [150, 350, 700, 1200, 2200, 4500, 8000].forEach(function (delay) {
              setTimeout(ensureSelectedMarker, delay);
            });
          } catch (_eScheduleSelected) {}
          var l = this._featureCenter(r);
          try {
            if (!markerEl || (this._container ? this._container.clientWidth : window.innerWidth || 0) <= 700) {
              ((this._rotY = (-Number(l.lng || 0) * Math.PI) / 180),
                (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(l.lat || 0) * Math.PI) / 180))),
                this._group &&
                  ((this._group.rotation.x = this._rotX),
                  (this._group.rotation.y = this._rotY),
                  this._group.updateMatrixWorld && this._group.updateMatrixWorld(!0)),
                this._camera && this._camera.updateMatrixWorld && this._camera.updateMatrixWorld(!0));
            }
          } catch (r) {}
          try {
            this._projectMarkers && this._projectMarkers();
          } catch (r) {}
          var c =
            markerEl && markerEl.__rmRestoreAnchor
              ? { x: Number(markerEl.__rmRestoreAnchor.x) || 0, y: Number(markerEl.__rmRestoreAnchor.y) || 0 }
              : null;
          try {
            if (!c)
              for (var d = 0; this._markers && d < this._markers.length; d++) {
              var _m = this._markers[d];
              if (_m && _m.__rmFeature === r) {
                var _el = _m.querySelector && _m.querySelector(".rm-mars-marker,.rm-mars-flag-marker"),
                  _rr = (_el || _m).getBoundingClientRect(),
                  _cr = this._container.getBoundingClientRect();
                c = { x: _rr.left + _rr.width / 2 - _cr.left, y: _rr.top + _rr.height / 2 - _cr.top };
                break;
              }
            }
          } catch (r) {}
          c || (c = this._projectLatLngToScreen(l.lat, l.lng));
          (c && ((t = c.x), (e = c.y)), this._positionPopup(o, Number(t) || 0, Number(e) || 0));
          try {
            window.rmUiOnPopupOpen && window.rmUiOnPopupOpen(o);
          } catch (r) {}
          try { window.rmSpace3dAddZoom && window.rmSpace3dAddZoom(this, o, r); } catch (r) {}
          var m = this,
            u = function (r) {
              try {
                r &&
                  (r.preventDefault(), r.stopPropagation(), r.stopImmediatePropagation && r.stopImmediatePropagation());
              } catch (r) {}
              m._closePopupAndUrl();
            };
          (s.addEventListener("pointerdown", u, !0),
            s.addEventListener("mousedown", u, !0),
            s.addEventListener("touchstart", u, !0),
            s.addEventListener("click", u, !0));
          try {
            var p = this._slug(r);
            if (p) {
              try {
                var restoreKind = this === window.layer_mars_globe ? "mars" : "moon";
                sessionStorage.setItem("rm_space_globe_active:" + restoreKind, JSON.stringify({ slug: p, savedAt: Date.now() }));
                var restoreRect = this._container ? this._container.getBoundingClientRect() : null;
                sessionStorage.setItem(
                  "rm_space_globe_view:" + restoreKind + ":" + p,
                  JSON.stringify({
                    rotX: Number(this._rotX),
                    rotY: Number(this._rotY),
                    zoom: Number(this._zoom),
                    anchorX: restoreRect && restoreRect.width ? Math.max(0, Math.min(1, (Number(t) || 0) / restoreRect.width)) : 0.5,
                    anchorY: restoreRect && restoreRect.height ? Math.max(0, Math.min(1, (Number(e) || 0) / restoreRect.height)) : 0.5,
                    geoLat: Number(l.lat || 0),
                    geoLng: Number(l.lng || 0),
                    savedAt: Date.now(),
                  }),
                );
              } catch (_eStoreGlobeView) {}
              var d = new URLSearchParams(location.search || "");
              d.set("g", "1");
              if (!markerEl || (this._container ? this._container.clientWidth : window.innerWidth || 0) <= 700) {
                d.set("lng", String(Math.round(1e5 * l.lng) / 1e5));
                d.set("lat", String(Math.round(1e5 * l.lat) / 1e5));
              }
              var _ = "function" == typeof rmQsWithLb ? rmQsWithLb(d) : d.toString();
              history.pushState(
                null,
                "",
                "/mars/" + encodeURIComponent(p) + (_ ? "?" + _ : "") + (location.hash || ""),
              );
            }
          } catch (r) {}
          return !0;
        } catch (r) {}
        return !1;
      },
      findFeatureById: function (r) {
        try {
          r = String(null == r ? "" : r).trim();
          for (var t = json_mars && json_mars.features ? json_mars.features : [], e = 0; e < t.length; e++)
            if (this._featureId(t[e]) === r) return t[e];
        } catch (r) {}
        return null;
      },
      findFeatureBySlug: function (r) {
        try {
          r = String(null == r ? "" : r)
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
          for (var t = json_mars && json_mars.features ? json_mars.features : [], e = 0; e < t.length; e++)
            if (this._slug(t[e]) === r) return t[e];
        } catch (r) {}
        return null;
      },
      openFeaturePopupById: function (r) {
        var t = this.findFeatureById(r);
        if (!t) return !1;
        var e = this._featureCenter(t);
        return (
          (this._rotY = (-Number(e.lng || 0) * Math.PI) / 180),
          (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(e.lat || 0) * Math.PI) / 180))),
          this._syncUrl(!1),
          this._showFeaturePopup(t)
        );
      },
      openFeaturePopupBySlug: function (r) {
        var t = this.findFeatureBySlug(r);
        if (!t) return !1;
        if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(t))return !0;
        var e = this._featureCenter(t);
        return (
          (this._rotY = (-Number(e.lng || 0) * Math.PI) / 180),
          (this._rotX = Math.max(-1.35, Math.min(1.35, (Number(e.lat || 0) * Math.PI) / 180))),
          this._syncUrl(!1),
          this._showFeaturePopup(t)
        );
      },
      openFeaturePopupBySlugAtCurrentView: function (r) {
        try {
          var t = this.findFeatureBySlug(r);
          if (!t) return !1;
          if(this._popup?.isConnected && this._selectedFeature && this._slug(this._selectedFeature)===this._slug(t))return !0;
          var kind = this === window.layer_mars_globe ? "mars" : "moon";
          var key = this._slug(t);
          var stored = null;
          try {
            var raw = sessionStorage.getItem("rm_space_globe_view:" + kind + ":" + key);
            stored = raw ? JSON.parse(raw) : null;
          } catch (_eStoredGlobeView) {
            stored = null;
          }
          if (
            stored &&
            isFinite(Number(stored.rotX)) &&
            isFinite(Number(stored.rotY)) &&
            isFinite(Number(stored.zoom))
          ) {
            this._rotX = Number(stored.rotX);
            this._rotY = Number(stored.rotY);
            this._zoom = Number(stored.zoom);
            if (this._group) {
              this._group.rotation.x = this._rotX;
              this._group.rotation.y = this._rotY;
              if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(!0);
            }
            if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(!0);
            var rect = this._container ? this._container.getBoundingClientRect() : null;
            var anchorX = isFinite(Number(stored.anchorX)) ? Math.max(0, Math.min(1, Number(stored.anchorX))) : 0.5;
            var anchorY = isFinite(Number(stored.anchorY)) ? Math.max(0, Math.min(1, Number(stored.anchorY))) : 0.5;
            var x = rect ? rect.width * anchorX : 0;
            var y = rect ? rect.height * anchorY : 0;
            return this._showFeaturePopup(t, x, y, { __rmRestoreOnly: !0, __rmRestoreAnchor: { x: x, y: y } });
          }
          var e = null;
          for (var a = 0; this._markers && a < this._markers.length; a++) {
            var n = this._markers[a];
            if (n && n.__rmFeature === t) {
              try {
                var i = n.getBoundingClientRect();
                if (i && i.width > 0 && i.height > 0 && getComputedStyle(n).display !== "none") e = n;
              } catch (_eMarkerRect) {}
              break;
            }
          }
          return this._showFeaturePopup(t, e ? e.offsetLeft || 0 : 0, e ? e.offsetTop || 0 : 0, e || { __rmRestoreOnly: !0 });
        } catch (_eRestoreAtView) {}
        return !1;
      },
      _restoreFromUrlSoon: function () {
        var r = this;
        try {
          var t = 250,
            e = function () {
              try {
                var a = String(location.pathname || "")
                  .split("/")
                  .filter(Boolean);
                if ("mars" !== String(a[0] || "").toLowerCase()) return;
                if (!a[1]) return;
                var n = new URLSearchParams(location.search || "");
                if ("1" !== String(n.get("g") || "")) return;
                var s = decodeURIComponent(a[1]);
                var o = function () {
                  var wide = (r._container ? r._container.clientWidth : window.innerWidth || 0) > 700;
                  return wide && typeof r.openFeaturePopupBySlugAtCurrentView === "function"
                    ? r.openFeaturePopupBySlugAtCurrentView(s)
                    : r.openFeaturePopupBySlug(s);
                };
                if (o()) {
                  [150, 350, 700, 1200, 2200, 4500, 8000].forEach(function (delay) {
                    setTimeout(function () {
                      try {
                        var path = String(location.pathname || "").split("/").filter(Boolean);
                        if (String(path[0] || "").toLowerCase() !== String(a[0] || "").toLowerCase()) return;
                        if (!path[1] || decodeURIComponent(path[1]) !== s) return;
                        if (String(new URLSearchParams(location.search || "").get("g") || "") !== "1") return;
                        var pop = r._popup;
                        var visible = !!(pop && pop.isConnected);
                        if (visible && pop.getBoundingClientRect) {
                          var box = pop.getBoundingClientRect();
                          visible = box.width > 0 && box.height > 0 && box.right > 0 && box.bottom > 0 && box.left < window.innerWidth && box.top < window.innerHeight;
                          var panel = pop.querySelector && pop.querySelector(":scope > div:not(.rm-countries-globe-popup-close)");
                          if (visible && panel && panel.getBoundingClientRect) {
                            var panelBox = panel.getBoundingClientRect();
                            var panelStyle = getComputedStyle(panel);
                            visible =
                              panelStyle.display !== "none" &&
                              panelStyle.visibility !== "hidden" &&
                              panelBox.width > 0 &&
                              panelBox.height > 0 &&
                              panelBox.right > 0 &&
                              panelBox.bottom > 0 &&
                              panelBox.left < window.innerWidth &&
                              panelBox.top < window.innerHeight;
                          }
                        }
                        if (!visible) o();
                        else if (typeof r._ensureSelectedMarker === "function") r._ensureSelectedMarker();
                      } catch (_eRestoreWatch) {}
                    }, delay);
                  });
                  return;
                }
                t-- > 0 && setTimeout(e, 120);
              } catch (r) {}
            };
          setTimeout(e, 0);
        } catch (r) {}
      },
      _resize: function () {
        try {
          if (!this._container || !this._renderer || !this._camera) return;
          var r = this._container.clientWidth || 1,
            t = this._container.clientHeight || 1;
          (this._renderer.setSize(r, t, !1), (this._camera.aspect = r / t), this._camera.updateProjectionMatrix());
        } catch (r) {}
      },
      _animate: function () {
        var r = this;
        r._raf = requestAnimationFrame(function () {
          r._animate();
        });
        if (window.rm3dNeedsRender && !window.rm3dNeedsRender(r)) return;
        try {
          ((this._camera.position.z = this._zoom),
            (this._group.rotation.x = this._rotX),
            (this._group.rotation.y = this._rotY),
            this._projectMarkers(),
            this._renderer.render(this._scene, this._camera),
            window.rmEarthGraticule?.afterGlobeRender(this));
        } catch (r) {}
      },
    });
    window.layer_mars_globe = new s();
    try {
      layer_mars_globe = window.layer_mars_globe;
    } catch (l) {}
    return window.layer_mars_globe;
  } catch (c) {}
  return null;
}
try {
  ((window.rmInit_mars_globe = rmInit_mars_globe), (window.layer_mars_globe = layer_mars_globe));
} catch (r) {}
var layer_mars_base = {getAttribution:function(){return '© OpenPlanetary, NASA/JPL/USGS | <a href="/credits.html" target="_blank" rel="noopener">©</a>';}},
  layer_mars_map = RMCore.layerGroup([]),
  layer_solar_map = RMCore.layerGroup([]),
  layer_stars_map = RMCore.layerGroup([]),
  layer_localgroup_bg = RMCore.layerGroup([]),
  layer_localgroup_map = RMCore.layerGroup([layer_localgroup_bg]),
  // Universe is rendered by Three.js; these groups are application lifecycle adapters.
  layer_universe_bg = RMCore.layerGroup([]),
  layer_universe_map = RMCore.layerGroup([]),
  layer_laniakea_map = RMCore.layerGroup([]),
  layer_balls_map = RMCore.layerGroup([]),
  layer_topo = RMCore.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxZoom: 30,
    attribution:
      '© OSM, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>) | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
  }),
  layer_photo = RMCore.tileLayer(
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    {
      attribution:
        'Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
      pane: "pane_photo",
    },
  ),
  layer_labels = RMCore.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}{r}.png", {
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a> | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
    maxZoom: 20,
    pane: "pane_labels",
  }),
  layer_osm = RMCore.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '© OSM | <a href="/credits.html" target="_blank" rel="noopener">©</a>',
  });
window.rmBuildAstroObjectPopupData = function (props, schema) {
  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function inlineImage(image) {
    image = String(image == null ? "" : image).trim();
    if (!image) return "";
    var full = image.indexOf("/") !== -1 || image.indexOf("\\") !== -1 ? image : "images/space/" + image;
    var thumb = /^images\/space\/thumbs\//i.test(full) ? full : /^images\/space\//i.test(full) ? full.replace(/^images\/space\//i, "images/space/thumbs/") : full;
    return '<div class="rm-pop-inline-image" style="margin:12px 0 14px"><img class="rm-pop-photo" data-rm-kind="img" src="' + esc(thumb) + '" data-rm-full="' + esc(full) + '" alt="" loading="lazy"></div>';
  }
  function formatEventDate(value) {
    var text = String(value == null ? "" : value).trim();
    var match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return text;
    var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    if (date.getUTCFullYear() !== Number(match[1]) || date.getUTCMonth() !== Number(match[2]) - 1 || date.getUTCDate() !== Number(match[3])) return text;
    var isCzech = false;
    try { isCzech = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (e) {}
    if (isCzech) return date.toLocaleDateString("cs-CZ", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    var months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var month = Number(match[2]);
    if (month < 1 || month > 12) return text;
    return months[month - 1] + " " + Number(match[3]) + ", " + match[1];
  }
  var cards = [];
  var missionFacts = [];
  function card(icon, label, value, note, trustedValueHtml) {
    if (!value) return;
    cards.push('<p><span>' + esc(label) + ': </span>' + (trustedValueHtml || esc(value)) + (note ? ' <span>(' + esc(note) + ')</span>' : '') + '</p>');
  }
  props = props || {};
  var result = schema || {};
  var popupSpace = String(result.__rm_space || "").trim().toLowerCase();
  var type = String(props.type || "").trim().replace(/[;,]\s*$/, "");
  var isMissionMap = popupSpace === "mars" || popupSpace === "moon";
  var isMission = isMissionMap && !!(String(props.date || "").trim() || String(props.country || "").trim());
  if (type && !isMission && popupSpace !== "mars" && popupSpace !== "solar") card("🔭", isMissionMap ? "Feature type" : "Object type", type);

  if (isMission) {
    if (type) missionFacts.push("<p><span>Mission type: </span>" + esc(type) + "</p>");
    var eventDate = formatEventDate(props.date);
    if (eventDate) missionFacts.push("<p><span>Landing date: </span>" + esc(eventDate) + "</p>");
    var country = String(props.country || "").trim();
    if (country) {
      var countryCode = popupSpace === "moon" ? rmMoonCountryCode(country) : rmMarsCountryCode(country);
      var countryFlag = /^[a-z0-9-]{2,12}$/.test(countryCode) ? '<img src="markers/flags/' + countryCode + '.png" alt="" aria-hidden="true" style="width:24px;height:16px;object-fit:cover;vertical-align:middle;margin-right:4px;border-radius:2px" onerror="this.remove()">' : "";
      missionFacts.push("<p><span>Country: </span>" + countryFlag + (countryFlag ? "&nbsp;" : "") + esc(country) + "</p>");
    }
  }

  if (String(result.__rm_space || "").trim().toLowerCase() === "solar") {
    // Solar-system facts are rendered as a plain, consistent list below the description.
  }

  var facts = cards.length ? cards.join("") : "";
  result.desc = String(result.desc == null ? "" : result.desc);
  result.__rm_facts_html = (result.__rm_facts_html || '') + missionFacts.join('') + facts;
  result.__rm_media_html = inlineImage(result.img != null ? result.img : props.img);
  result.img = void 0;
  if (isMissionMap) {
    result.__rm_desc_full = result.desc;
    delete result.date;
    delete result.country;
    delete result.year;
    delete result.type;
  }
  result.__rm_space = result.__rm_space || "milkyway";
  return result;
};
function rmSpaceDescriptionWithWiki(description, props, isCzech) {
  var wikiUrl = typeof props.wiki === "string" ? props.wiki : "";
  if (!/^https:\/\/(?:en|cs|fr)\.wikipedia\.org\/(?:wiki\/[^\s]+|w\/index\.php\?search=[^\s]+)$/.test(wikiUrl)) return description;
  if (typeof isCzech !== "boolean") {
    try { isCzech = /^\/cz(?:\/|$)/i.test(window.parent.location.pathname); } catch (_) {}
  }

  var label = isCzech ? "Wikipedie" : "Wikipedia";
  if (wikiUrl.includes("/w/index.php?search=")) {
    label = isCzech ? "Hledat na Wikipedii" : "Search Wikipedia";
  } else {
    var topic = isCzech ? props.wiki_topic_cs : props.wiki_topic;
    if (topic) label += " (" + topic + ")";
  }
  var link = ' <a href="' + rmBallsEscHtml(wikiUrl) + '" target="_blank" rel="noopener noreferrer">' + rmBallsEscHtml(label) + '</a>';
  return /<\/p>\s*$/i.test(description)
    ? description.replace(/<\/p>(\s*)$/i, function (closing) { return link + closing; })
    : description + link;
}
function rmSpacePopupSchema(r, t) {
  r = r || {};
  var e = {};
  function a(r) {
    return String(null == r ? "" : r)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function n(r, t) {
    var e = Number(r);
    return isFinite(e)
      ? "number" == typeof t
        ? e
            .toFixed(t)
            .replace(/\.0+$/, "")
            .replace(/(\.\d*[1-9])0+$/, "$1")
        : Math.round(e) === e
          ? Math.round(e).toLocaleString("en-US")
          : e.toLocaleString("en-US", { maximumFractionDigits: 6 })
      : String(null == r ? "" : r).trim();
  }
  function i(r) {
    var t = String(null == r ? "" : r).trim();
    if (!t) return "";
    var e = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!e) return t;
    var a = Number(e[1]),
      n = Number(e[2]),
      i = Number(e[3]);
    return !isFinite(a) || !isFinite(n) || !isFinite(i) || n < 1 || n > 12 || i < 1 || i > 31
      ? t
      : [
          "January",
          "February",
          "March",
          "April",
          "May",
          "June",
          "July",
          "August",
          "September",
          "October",
          "November",
          "December",
        ][n - 1] +
          " " +
          i +
          ", " +
          a;
  }
  try {
    null != r.id && (e.id = String(r.id));
  } catch (r) {}
  try {
    null == e.id && null != r.seq && (e.id = String(r.seq));
  } catch (r) {}
  try {
    var o = null != r.name ? r.name : null != r.ms_name ? r.ms_name : "";
    e.name = null != o ? String(o) : "";
  } catch (r) {
    e.name = "";
  }
  try {
    var s = null != r.type ? String(r.type) : null != t ? String(t) : "";
    e.type = String(s || "").trim();
  } catch (r) {
    e.type = null != t ? String(t) : "";
  }
  (null != r.date && (e.date = r.date),
    null != r.year && (e.year = r.year),
    null != r.radius_km && (e.radius_km = r.radius_km),
    null != r.gravity_ms2 && (e.gravity_ms2 = r.gravity_ms2),
    null != r.rotation_period_days && (e.rotation_period_days = r.rotation_period_days),
    null != r.orbital_period_days && (e.orbital_period_days = r.orbital_period_days),
    null != r.mean_temperature_c && (e.mean_temperature_c = r.mean_temperature_c),
    null != r.country && "" !== String(r.country).trim()
      ? (e.country = r.country)
      : null != r.org && (e.country = r.org),
    null != r.img
      ? (e.img = r.img)
      : null != r.image
        ? (e.img = r.image)
        : null != r.photo
          ? (e.img = r.photo)
          : null != r.thumbnail && (e.img = r.thumbnail));
  try {
    if (null != e.img) {
      var l = String(e.img || "").trim();
      l && -1 === l.indexOf("/") && -1 === l.indexOf("\\") && (e.img = "images/space/" + l);
    }
  } catch (r) {}
  try {
    var c = String(t || "")
      .trim()
      .toLowerCase();
    ("moon" === c
      ? (e.__rm_space = "moon")
      : "ms" === c || "mars" === c
        ? (e.__rm_space = "mars")
        : "earth" === c
          ? (e.__rm_space = "earth")
          : "solar" === c
            ? (e.__rm_space = "solar")
            : "stars" === c
              ? (e.__rm_space = "stars")
              : "milkyway" === c
                ? (e.__rm_space = "milkyway")
                : "localgroup" === c && (e.__rm_space = "localgroup"),
      ("solar" !== c && "stars" !== c && "milkyway" !== c) || delete e.type);
  } catch (r) {}
  try {
    null != r.desc && "" !== String(r.desc).trim()
      ? (e.desc = r.desc)
      : null != r.s_desc && "" !== String(r.s_desc).trim()
        ? (e.desc = r.s_desc)
        : null != r.description && "" !== String(r.description).trim()
          ? (e.desc = r.description)
          : null != r.s_description && "" !== String(r.s_description).trim() && (e.desc = r.s_description);
  } catch (r) {}
  e.desc = rmSpaceDescriptionWithWiki(String(e.desc == null ? "" : e.desc), r);
  try {
    var m = (function (r, t) {
      var e,
        o,
        s = "",
        l = String(t || "")
          .trim()
          .toLowerCase();
      if ("solar" === l) {
        var c = String(r && null != r.name ? r.name : "")
            .trim()
            .toLowerCase(),
          moon = !!r.parent,
          dia = null != r.diameter_km ? r.diameter_km : r.size,
          isCzech = false;
        try { isCzech = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
        function formatSolarNumber(value, decimals) {
          var number = Number(value);
          if (!isFinite(number)) return String(value == null ? "" : value);
          return new Intl.NumberFormat(isCzech ? "cs-CZ" : "en-US", { maximumFractionDigits: decimals == null ? 6 : decimals }).format(number);
        }
        function row(label, value, suffix, decimals) {
          if (value == null || String(value).trim() === "" || !isFinite(Number(value))) return;
          s += "<p>" + label + " " + a(formatSolarNumber(value, decimals)) + (suffix || "") + "</p>";
        }
        function massRow(value) {
          var mass = Number(value);
          if (!isFinite(mass) || mass <= 0) return;
          var parts = mass.toExponential(2).split("e"), exponent = Number(parts[1]);
          var superscript = String(exponent).replace(/-/g, "⁻").replace(/\d/g, function (digit) { return "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)]; });
          s += "<p>Mass: " + a(new Intl.NumberFormat(isCzech ? "cs-CZ" : "en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(parts[0]))) + " × 10" + superscript + " kg</p>";
        }
        var planetNames = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune"];
        row(planetNames.indexOf(c) !== -1 ? "Equatorial diameter:" : "Diameter:", dia, " km", 2);
        massRow(r.mass);
        if (moon) row("Mean orbital distance:", r.orbit_km, " km");
        else if (c !== "sun") row("Mean distance from Sun:", r.distance_km, " km");
        var rotation = Number(r.rotation_period_days), rotationUnit = isCzech ? " d" : " Earth days";
        var retrogradeRotation = isFinite(rotation) && rotation < 0;
        if (isFinite(rotation)) rotation = Math.abs(rotation);
        if (isFinite(rotation) && rotation < 2) { rotation *= 24; rotationUnit = isCzech ? " h" : " hours"; }
        if (retrogradeRotation) rotationUnit += isCzech ? " (zpětná rotace)" : " (retrograde)";
        row("Rotation period:", isFinite(rotation) ? rotation : r.rotation_period_days, rotationUnit, 4);
        var orbital = Number(r.orbital_period_days), orbitalUnit = isCzech ? " d" : " Earth days";
        if (!moon && isFinite(orbital) && orbital >= 365.25) { orbital /= 365.25; orbitalUnit = isCzech ? " roku" : " Earth years"; }
        if (c === "triton") orbitalUnit += isCzech ? " (zpětný oběh)" : " (retrograde orbit)";
        row(moon ? "Orbital period around parent:" : "Orbital period:", isFinite(orbital) ? orbital : r.orbital_period_days, orbitalUnit, 4);
        row("Surface gravity:", r.gravity_ms2, " m/s²", 3);
        row("Mean temperature:", r.mean_temperature_c, " °C", 0);
        var p = null != r.discovery ? i(r.discovery) : "";
        return (p && (s += "<p>Discovery date: " + a(p) + "</p>"), s);
      }
      if ("stars" === l || "milkyway" === l) {
        var isCzechSpace = false;
        try { isCzechSpace = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
        function spaceNumber(value, decimals) {
          var number = Number(value);
          if (!isFinite(number)) return String(value == null ? "" : value).trim();
          return number.toLocaleString(isCzechSpace ? "cs-CZ" : "en-US", { maximumFractionDigits: decimals == null ? 6 : decimals });
        }
        null != r.distance_ly &&
          "" !== String(r.distance_ly).trim() &&
          (s +=
            "<p>" + (isCzechSpace ? "Vzdálenost: " : "Distance: ") +
            a(
              ((e = r.distance_ly),
              (o = Number(e)),
              isFinite(o)
                ? o >= 1e3
                  ? Math.round(o).toLocaleString(isCzechSpace ? "cs-CZ" : "en-US")
                  : o >= 1
                    ? o.toLocaleString(isCzechSpace ? "cs-CZ" : "en-US", { maximumFractionDigits: 2 })
                    : o.toLocaleString(isCzechSpace ? "cs-CZ" : "en-US", { maximumFractionDigits: 6 })
                : String(null == e ? "" : e).trim()),
            ) +
            (isCzechSpace ? " světelných let</p>" : " light years</p>"));
        var d = null != r.size && "" !== String(r.size).trim() ? r.size : r.diameter_km;
        return (
          null != d && "" !== String(d).trim() && (s += "<p>" + (isCzechSpace ? "Průměr: " : "Size: ") + a(spaceNumber(d)) + " km</p>"),
          null != r.mass &&
            "" !== String(r.mass).trim() &&
            (s +=
              "<p>" + (isCzechSpace ? "Hmotnost: " : "Mass: ") +
              a(
                (function (r) {
                  if (null == r) return "";
                  var t = String(r).trim();
                  if (!t) return "";
                  var e = Number(t.replace(/,/g, ""));
                  return isFinite(e)
                    ? e >= 1e3
                      ? Math.round(e).toLocaleString(isCzechSpace ? "cs-CZ" : "en-US")
                      : e.toLocaleString(isCzechSpace ? "cs-CZ" : "en-US", { maximumFractionDigits: 6 })
                    : t;
                })(r.mass),
              ) +
              (isCzechSpace ? (Number(r.mass) === 1 ? " hmotnost Slunce</p>" : " hmotností Slunce</p>") : " Suns</p>")),
          s
        );
      }
      return s;
    })(r, t);
    if (m) {
      var u = null != e.desc ? String(e.desc) : "";
          ((u = u.replace(/^(?:\s*<p>[^<]*(?:Distance|Size|Mass):[\s\S]*?<\/p>\s*)+/i, "")), (e.desc = u), (e.__rm_facts_html = m));
    }
  } catch (r) {}
  try {
    var p = (function (r, t) {
      var e = String(t || "")
        .trim()
        .toLowerCase();
      if ("moon" !== e && "mars" !== e && "ms" !== e) return "";
      var n = "",
        o = null != r.date ? i(r.date) : "",
        s = null != r.country ? String(r.country).trim() : null != r.org ? String(r.org).trim() : "",
        l = null != r.type ? String(r.type).trim() : "";
      return (
        o && (n += "<p>Date: " + a(o) + "</p>"),
        s && (n += "<p>Country: " + a(s) + "</p>"),
        l && (n += "<p>Type: " + a(l) + "</p>"),
        n
      );
    })(r, t);
    p && (e.__rm_desc_full = p + (null != e.desc ? String(e.desc) : ""));
  } catch (r) {}
  try {
    var astroType = String(t || "").trim().toLowerCase();
    if ((astroType === "stars" || astroType === "milkyway" || astroType === "solar" || astroType === "mars" || astroType === "moon") && typeof window.rmBuildAstroObjectPopupData === "function") {
      e = window.rmBuildAstroObjectPopupData(r, e);
    }
  } catch (r) {}
  return e;
}
function pop_stars_0(r, t) {
  try {
    "function" == typeof rmAstroBindHover && rmAstroBindHover(t, { fillColor: "#333", fillOpacity: 0 });
  } catch (r) {}
  var e = r && r.properties ? r.properties : {},
    a = e;
  try {
    "function" == typeof rmSpacePopupSchema && (a = rmSpacePopupSchema(e, "stars"));
  } catch (r) {
    a = e;
  }
  var n = "";
  try {
    n = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(a) : "<b>" + String(e.name || "") + "</b>";
  } catch (r) {
    n = "<b>" + String(e.name || "") + "</b>";
  }
  rmBindRoutedSpacePopup(t, n, 535, "stars");
}
function style_stars_0_0() {
  return { opacity: 0, color: "transparent", weight: 0, fill: !0, fillOpacity: 1, fillColor: "#ccc", interactive: !0 };
}
function pop_milkyway_0(r, t) {
  try {
    "function" == typeof rmAstroBindHover && rmAstroBindHover(t, { fillColor: "#333", fillOpacity: 0 });
  } catch (r) {}
  var e = r && r.properties ? r.properties : {},
    a = e;
  try {
    "function" == typeof rmSpacePopupSchema && (a = rmSpacePopupSchema(e, "milkyway"));
  } catch (r) {
    a = e;
  }
  try {
    var n = function (r) {
        return (r = String(null == r ? "" : r))
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      },
      i = String(null == e.name ? (null == e.ms_name ? "" : e.ms_name) : e.name),
      o = null != e.year && "" !== e.year ? String(e.year) : "";
    if (!o) {
      var s = e.date,
        l = s ? new Date(s) : null;
      l && !isNaN(l.getTime()) && (o = String(l.getUTCFullYear ? l.getUTCFullYear() : l.getFullYear()));
    }
    var c = n(i) + (o ? "<br>" + n(o) : ""),
      m = "sun" === String(i).trim().toLowerCase() ? "rm-milkyway-tip rm-milkyway-tip-sun" : "rm-milkyway-tip";
    Number(e.lz || 0) > 0 && (m += " rm-mw-lz" + Number(e.lz));
    t &&
      t.bindTooltip &&
      t.bindTooltip(c, {
        permanent: !0,
        direction: "top",
        offset: [0, Number(e.lz || 0) > 0 ? -2 : -12],
        opacity: 1,
        className: m,
        interactive: !1,
      });
  } catch (r) {}
  var u = "";
  try {
    u = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(a) : "<b>" + String(e.name || "") + "</b>";
  } catch (r) {
    u = "<b>" + String(e.name || "") + "</b>";
  }
  rmBindRoutedSpacePopup(t, u, 535, "milkyway");
}
function style_milkyway_0_0(r) {
  var t = r && r.properties ? r.properties : {},
    e = String(null != t.name ? t.name : null != t.ms_name ? t.ms_name : "").toLowerCase(),
    lz = Number(t.lz || 0);
  if (lz > 0) {
    return {
      pane: "pane_milkyway_0",
      icon: RMCore.divIcon({
        html: '<span class="rm-mw-local-dot"></span>',
        className: "rm-mw-local rm-mw-lz" + lz,
        iconSize: [10, 10],
        iconAnchor: [5, 5],
      }),
      interactive: !0,
    };
  }
  var a = -1 !== e.indexOf("sagittarius") || -1 !== e.indexOf("sun") ? "markers/gold.svg" : "markers/rover.svg";
  return {
    pane: "pane_milkyway_0",
    rotationAngle: 0,
    rotationOrigin: "center center",
    icon: RMCore.icon({ iconUrl: a, iconSize: [31, 31] }),
    interactive: !0,
  };
}
((window.rmInit_stars = function () {
    if (window.layer_stars || typeof json_stars === 'undefined') return;
    // Nonvisual feature handles keep search and existing URLs compatible.
    var handles = json_stars.features.map(function(feature) {
      var art=window.rmStarsArtwork.find(function(a){return a.id===feature.properties.id;}),ll=rmStarsArtLatLng(art);
      var handle = new RMCore.Layer(), c = [ll.lng,ll.lat];
      handle.feature = feature;
      handle.onAdd = handle.onRemove = function() {};
      handle.getLatLng = function() { return RMCore.latLng(c[1],c[0]); };
      handle.getPopup = function() { return true; };
      handle.openPopup = function() {
        var scene = window.layer_stars_2d;
        if(scene && scene._container) scene._showFeaturePopup(feature,0,0);
        return handle;
      };
      handle.on('click',handle.openPopup);
      return handle;
    });
    window.layer_stars = RMCore.layerGroup(handles);
    if(window.__rmGroups && window.__rmGroups.stars) window.__rmGroups.stars.addLayer(window.layer_stars);
  }),
  (window.rmInit_milkyway_0 = function () {
    if (window.layer_milkyway_0 || typeof json_milkyway === 'undefined') return;
    // Nonvisual feature handles keep search and existing URLs compatible.
    var handles = json_milkyway.features.map(function(feature) {
      var handle = new RMCore.Layer(), c = feature.geometry.coordinates;
      handle.feature = feature;
      handle.onAdd = handle.onRemove = function() {};
      handle.getLatLng = function() { return RMCore.latLng(c[1],c[0]); };
      handle.getPopup = function() { return true; };
      handle.openPopup = function() {
        var scene = window.layer_milkyway_2d;
        if(scene && scene._container) scene._showFeaturePopup(feature,0,0);
        return handle;
      };
      handle.on('click',handle.openPopup);
      return handle;
    });
    window.layer_milkyway_0 = RMCore.layerGroup(handles);
    if(window.__rmGroups && window.__rmGroups.milkyway) window.__rmGroups.milkyway.addLayer(window.layer_milkyway_0);
  }));
var rmMoonTypeToIcon = {
    "Crewed Lander": { svg: "crewed-lander", size: 40 },
    Rover: { svg: "rover", size: 35 },
    "Robotic Lander": { svg: "robotic-lander", size: 35 },
    Impactor: { svg: "impactor", size: 35 },
    "Failed Lander": { svg: "failed-lander", size: 35 },
  },
  rmMarsTypeToIcon = {
    Rover: { svg: "rover", size: 35 },
    "Robotic lander": { svg: "robotic-lander", size: 35 },
    "Failed lander": { svg: "failed-lander", size: 35 },
    Volcano: { svg: "volcano", size: 35 },
    Pole: { svg: "pole", size: 35 },
  };
try {
  window.rmMoonTypeToIcon = rmMoonTypeToIcon;
} catch (r) {}
try {
  window.rmMarsTypeToIcon = rmMarsTypeToIcon;
} catch (r) {}
function rmTypeToIcon(r, t, e) {
  return (
    (r = String(r || "").trim()),
    t && t[r]
      ? t[r]
      : {
          svg:
            r
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-+|-+$/g, "") || "accommodation_bed_and_breakfast",
          size: e || 35,
        }
  );
}
function rmMoonTypeClass(r) {
  return "Crewed Lander" === (r = String(r || "").trim())
    ? "crewed"
    : "Rover" === r
      ? "rover"
      : "Robotic Lander" === r
        ? "robotic"
        : "Impactor" === r
          ? "impactor"
          : "Failed Lander" === r
            ? "failed"
            : "other";
}
function rmMoonDivIcon(r, t, e, a) {
  var n =
    '<div class="rm-moon-marker rm-moon-' +
    a +
    '" style="width:' +
    t +
    "px;height:" +
    t +
    'px">' +
    (null != e && "" !== e ? '<div class="rm-moon-seq">' + e + "</div>" : "") +
    '<img src="markers/' +
    r +
    '.svg" style="width:' +
    t +
    "px;height:" +
    t +
    'px" /></div>';
  return RMCore.divIcon({ html: n, className: "", iconSize: [t, t], iconAnchor: [t / 2, t / 2] });
}
function rmMoonCountryCode(r) {
  if (!(r = String(null == r ? "" : r).trim())) return "";
  var t = r
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  return (
    {
      usa: "us",
      "united states": "us",
      us: "us",
      ussr: "ussr",
      "soviet union": "ussr",
      russia: "ru",
      russian: "ru",
      china: "cn",
      india: "in",
      israel: "il",
      japan: "jp",
    }[t] || t.replace(/\s+/g, "-")
  );
}
function rmMoonCountryLabel(r) {
  return (
    { us: "USA", ussr: "USSR", ru: "Russia", cn: "China", jp: "Japan", in: "India", il: "Israel" }[
      rmMoonCountryCode(r)
    ] || String(null == r ? "" : r).trim()
  );
}
function rmMoonFlagIcon(r) {
  var t = rmMoonCountryCode(r);
  if (!t) return null;
  var e =
    '<div class="rm-moon-flag-marker" style="width:30px;height:19px"><img src="markers/flags/' +
    t +
    '.png" style="width:30px;height:19px" alt="" /></div>';
  return RMCore.divIcon({ html: e, className: "", iconSize: [30, 19], iconAnchor: [15, 9.5] });
}
function rmMoonMarkerIcon(r) {
  var t = r && r.properties ? r.properties : {};
  if ("flags" === String(window && window.rmMoonIconMode ? window.rmMoonIconMode : "missions"))
    return rmMoonFlagIcon(t.country);
  var e = String(t.type || "").trim(),
    a = rmTypeToIcon(e, rmMoonTypeToIcon, 47),
    n = rmMoonTypeClass(e);
  return rmMoonDivIcon(a.svg, a.size, t.seq, n);
}
function rmMarsCountryCode(r) {
  if (!(r = String(null == r ? "" : r).trim())) return "";
  var t = r
    .toLowerCase()
    .replace(/[^a-z]+/g, " ")
    .trim();
  return (
    {
      usa: "us",
      "united states": "us",
      us: "us",
      ussr: "ussr",
      "soviet union": "ussr",
      russia: "ru",
      russian: "ru",
      china: "cn",
      "united kingdom": "gb",
      uk: "gb",
      britain: "gb",
      "great britain": "gb",
      eu: "eu",
      europe: "eu",
      "european union": "eu",
      esa: "eu",
      japan: "jp",
      india: "in",
      israel: "il",
    }[t] || t.replace(/\s+/g, "-")
  );
}
function rmMarsCountryLabel(r) {
  return (
    {
      us: "USA",
      ussr: "USSR",
      ru: "Russia",
      cn: "China",
      eu: "EU",
      gb: "UK",
      jp: "Japan",
      in: "India",
      il: "Israel",
    }[rmMarsCountryCode(r)] || String(null == r ? "" : r).trim()
  );
}
function rmMarsFlagIcon(r) {
  var t = rmMarsCountryCode(r);
  if (!t) return null;
  var e =
    '<div class="rm-moon-flag-marker" style="width:30px;height:19px"><img src="markers/flags/' +
    t +
    '.png" style="width:30px;height:19px" alt="" /></div>';
  return RMCore.divIcon({ html: e, className: "", iconSize: [30, 19], iconAnchor: [15, 9.5] });
}
function rmMarsMarkerIcon(r) {
  var t = r && r.properties ? r.properties : {},
    e = String(t.type || "").trim(),
    a = String(window && window.rmMarsIconMode ? window.rmMarsIconMode : "missions"),
    n = rmTypeToIcon(e, rmMarsTypeToIcon, 35);
  if ("Volcano" === e || "Pole" === e)
    return RMCore.icon({ iconUrl: "markers/" + n.svg + ".svg", iconSize: [n.size, n.size] });
  if ("flags" === a) {
    var i = rmMarsFlagIcon(t.country);
    if (i) return i;
  }
  var o = rmMarsTypeClass(e),
    s = null != t.seq ? t.seq : "";
  return rmMarsDivIcon(n.svg, n.size, s, o);
}
function rmMarsTypeClass(r) {
  return "Rover" === (r = String(r || "").trim())
    ? "rover"
    : "Robotic lander" === r
      ? "lander"
      : "Failed lander" === r
        ? "failed"
        : "other";
}
function rmMarsDivIcon(r, t, e, a) {
  var n =
    '<div class="rm-mars-marker rm-mars-' +
    a +
    '" style="width:' +
    t +
    "px;height:" +
    t +
    'px">' +
    (null != e && "" !== e ? '<div class="rm-mars-seq">' + e + "</div>" : "") +
    '<img src="markers/' +
    r +
    '.svg" style="width:' +
    t +
    "px;height:" +
    t +
    'px" /></div>';
  return RMCore.divIcon({ html: n, className: "", iconSize: [t, t], iconAnchor: [t / 2, t / 2] });
}
function style_localgroup_0(r) {
  var t = r && r.properties ? r.properties : {},
    e = Number(t.marker_radius_px);
  return (
    isFinite(e) || (e = 6),
    {
      pane: "pane_space_data",
      radius: (e = Math.max(2, Math.min(22, e))),
      opacity: 0.001,
      color: "rgba(255,255,255,0.001)",
      weight: 1,
      fill: !0,
      fillOpacity: 0.001,
      fillColor: "#fff",
      interactive: !0,
    }
  );
}
function pop_localgroup_0(r, t) {
  var e = r && r.properties ? r.properties : {},
    a = e;
  try {
    "function" == typeof window.rmBuildLocalGroupPopupData && (a = window.rmBuildLocalGroupPopupData(e));
  } catch (r) {
    a = e;
  }
  var n = "";
  try {
    n = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(a) : "<b>" + String(e.name || "") + "</b>";
  } catch (r) {
    n = "<b>" + String(e.name || "") + "</b>";
  }
  rmBindRoutedSpacePopup(t, n, 360, "local-group");
}
function rmLocalGroupIsPrimaryLabel(r) {
  var t = String(null == r ? "" : r)
    .trim()
    .toLowerCase();
  return "milky way galaxy" === t || "milky way" === t || "andromeda galaxy" === t;
}
function rmLocalGroupTooltipSlug(r) {
  return String(null == r ? "" : r)
    .trim()
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
function rmLocalGroupTooltipKey(r) {
  r = r || {};
  var t = "";
  try {
    t = String(null != r.img ? r.img : null != r.image ? r.image : "").trim();
  } catch (r) {
    t = "";
  }
  if (t) {
    var e = rmLocalGroupTooltipSlug(t.split("/").pop().split("\\").pop());
    if (e) return e;
  }
  var a = "";
  try {
    a = String(null != r.name ? r.name : null != r.id ? r.id : "").trim();
  } catch (r) {
    a = "";
  }
  return rmLocalGroupTooltipSlug(a) || "item";
}
function rmLocalGroupLabelClass(r) {
  var t = (r = r || {}) && "object" == typeof r ? r.name : r,
    e = String(null == t ? "" : t)
      .trim()
      .toLowerCase();
  return (
    ("milky way galaxy" === e || "milky way" === e
      ? "rm-localgroup-tip rm-localgroup-tip-major rm-localgroup-tip-milky"
      : rmLocalGroupIsPrimaryLabel(t)
        ? "rm-localgroup-tip rm-localgroup-tip-major"
        : "rm-localgroup-tip") +
    " rm-localgroup-tip-" +
    rmLocalGroupTooltipKey(r && "object" == typeof r ? r : { name: t })
  );
}
function rmLocalGroupShouldShowLabel(r, t) {
  var e = Number(r && r.zoom);
  if ((isFinite(e) || (e = 3), e <= 3)) return !0;
  var a = Number(t);
  return (isFinite(a) || (a = 0), a >= e);
}
function rmLocalGroupLabelOffset(r, t) {
  var e = String(null == r ? "" : r)
    .trim()
    .toLowerCase();
  return (
    isFinite(t) || (t = 0),
    "milky way galaxy" === e || "milky way" === e || "andromeda galaxy" === e
      ? [0, Math.round(-t - 10)]
      : "large magellanic cloud" === e || "small magellanic cloud" === e
        ? [Math.round(0.72 * -t), 0]
        : [Math.round(0.72 * -t), Math.round(0.72 * -t)]
  );
}
function rmLocalGroupRefreshLabels() {
  try {
    if (!window.layer_localgroup || !map) return;
    var r = "Local Galaxies" === String(window.__rmLastBasemapName || ""),
      t = "function" == typeof map.getZoom ? map.getZoom() : 0;
    window.layer_localgroup.eachLayer(function (e) {
      try {
        if (!e || !e.getTooltip) return;
        var a = e.feature || null,
          n = a && a.properties ? a.properties : {},
          i = String(null == n.name ? "" : n.name),
          o = r && rmLocalGroupShouldShowLabel(n, t),
          s = 0;
        try {
          s = "function" == typeof e.getRadius ? Number(e.getRadius()) : 0;
        } catch (r) {}
        isFinite(s) || (s = 0);
        var l = rmLocalGroupLabelOffset(i, s),
          c = rmLocalGroupLabelClass(n),
          m = e.getTooltip ? e.getTooltip() : null;
        if (!m) return;
        try {
          (m.setContent && e.__rmLocalGroupLabelText !== i && (m.setContent(i), (e.__rmLocalGroupLabelText = i)),
            m.options &&
              ((m.options.permanent = !0),
              (m.options.direction = "top"),
              (m.options.opacity = 1),
              (m.options.interactive = !1),
              (m.options.className = c),
              (m.options.offset = RMCore.point(l[0], l[1]))));
        } catch (r) {}
        var u = null;
        try {
          u = m.getElement ? m.getElement() : null;
        } catch (r) {}
        if (!u) return;
        (e.__rmLocalGroupLabelClass !== c &&
          ((u.className = "mm-tooltip mm-zoom-animated mm-tooltip-top " + c),
          (e.__rmLocalGroupLabelClass = c)),
          e.__rmLocalGroupLabelVisible !== o &&
            ((u.style.display = o ? "" : "none"), (e.__rmLocalGroupLabelVisible = o)));
        try {
          m.update && m.update();
        } catch (r) {}
      } catch (r) {}
    });
  } catch (r) {}
}
((window.rmBuildLocalGroupPopupData = function (r) {
  function t(r) {
    return String(null == r ? "" : r)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function e(r) {
    if (null == r) return "";
    var t = String(r).trim();
    if ("" === t) return "";
    var isCzech = false;
    try { isCzech = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
    function formatMassNumber(value) {
      var n = Number(String(value).replace(/,/g, ""));
      return isFinite(n) ? n.toLocaleString(isCzech ? "cs-CZ" : "en-US", { maximumFractionDigits: 0 }) : String(value);
    }
    if (/suns/i.test(t))
      return t.replace(/\b(\d{1,3}(?:,\d{3})*|\d+)\b/, function (r) {
        return formatMassNumber(r);
      }).replace(/\bSuns\b/ig, isCzech ? "hmotností Slunce" : "Suns");
    var e = Number(String(t).replace(/,/g, ""));
    return isFinite(e) ? formatMassNumber(e) + (isCzech ? " hmotností Slunce" : " Suns") : t + (isCzech ? " hmotností Slunce" : " Suns");
  }
  function inlineImage(props) {
    var image = props && (props.img != null ? props.img : props.image != null ? props.image : null);
    image = String(image == null ? "" : image).trim();
    if (!image) return "";
    var full = image.indexOf("/") !== -1 || image.indexOf("\\") !== -1 ? image : "images/space/" + image;
    var thumb = /^images\/space\/thumbs\//i.test(full) ? full : /^images\/space\//i.test(full) ? full.replace(/^images\/space\//i, "images/space/thumbs/") : full;
    return '<div class="rm-pop-inline-image" style="margin:12px 0 14px"><img class="rm-pop-photo" data-rm-kind="img" src="' + t(thumb) + '" data-rm-full="' + t(full) + '" alt="" loading="lazy"></div>';
  }
  function galaxyFacts(props) {
    var cards = [];
    function card(icon, label, value, note) {
      if (!value) return;
      cards.push('<div style="padding:9px 10px;background:#f3f5f6;border:1px solid #e6e9eb;border-radius:8px;overflow-wrap:anywhere"><div style="display:flex;align-items:center;color:#46545d;font-size:13px;line-height:1.35;font-weight:600"><span>' + t(label) + '</span></div><div style="margin-top:3px;color:#17212a;font-size:14px;line-height:1.4">' + t(value) + '</div>' + (note ? '<div style="margin-top:4px;color:#59656d;font-size:12px;line-height:1.35">' + t(note) + '</div>' : '') + '</div>');
    }
    var name = String(props.name || "");
    // NASA galaxy references classify the Milky Way and Andromeda as barred spirals, and M33 as a spiral.
    var structure = name === "Milky Way" || name === "Andromeda Galaxy"
      ? (isCzech ? "spirální galaxie s příčkou" : "Barred spiral galaxy")
      : name === "Triangulum Galaxy" ? (isCzech ? "spirální galaxie" : "Spiral galaxy") : "";
    if (structure) {
      var structureNote = name === "Triangulum Galaxy"
        ? (isCzech ? "Její spirální ramena obsahují výrazné oblasti tvorby hvězd." : "Its spiral arms contain prominent star-forming regions.")
        : (isCzech ? "NASA řadí obě galaxie mezi spirální galaxie s příčkou." : "A spiral disk with a central bar; NASA classifies both galaxies as barred spirals.");
      card("", isCzech ? "Typ galaxie" : "Galaxy structure", structure, structureNote);
    }
    return cards.length ? '<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:7px;margin-top:10px">' + cards.join("") + "</div>" : "";
  }
  r = r || {};
  var a,
    n,
    i = "",
    o = Number(r.distance_mly), isCzech = false;
  try { isCzech = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
  function localGroupNumber(value, decimals) {
    var number = Number(value);
    return isFinite(number) ? number.toLocaleString(isCzech ? "cs-CZ" : "en-US", { maximumFractionDigits: decimals == null ? 0 : decimals }) : String(value == null ? "" : value).trim();
  }
  (((isFinite(o) && o > 0) || (!isFinite(o) && null != r.distance_mly && "" !== String(r.distance_mly).trim())) &&
    (i +=
      "<p>" + (isCzech ? "Vzdálenost: " : "Distance: ") +
      t(
        ((a = r.distance_mly),
        (n = Number(a)),
        isFinite(n)
          ? n.toLocaleString(isCzech ? "cs-CZ" : "en-US", { maximumFractionDigits: 2 })
          : String(null == a ? "" : a).trim()),
      ) +
      (isCzech ? " milionu světelných let</p>" : " million light years</p>")),
    null != r.diameter_ly_est &&
      "" !== String(r.diameter_ly_est).trim() &&
      (i +=
        "<p>" + (isCzech ? "Velikost: " : "Size: ") +
        t(
          localGroupNumber(r.diameter_ly_est),
        ) +
        (isCzech ? " světelných let</p>" : " light years</p>")),
    null != r.stars &&
      "" !== String(r.stars).trim() &&
      (i +=
        "<p>" + (isCzech ? "Počet hvězd: " : "Stars: ") +
        t(
          (function (r) {
            return null == r
              ? ""
              : "number" == typeof r && isFinite(r)
                ? (isCzech ? "≈ " : "~") + localGroupNumber(r)
                : String(r).trim();
          })(r.stars),
        ) +
        "</p>"),
    null != r.mass && "" !== String(r.mass).trim()
      ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass)) + "</p>")
      : null != r.mass_mo && "" !== String(r.mass_mo).trim()
        ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_mo)) + "</p>")
        : null != r.mass_suns && "" !== String(r.mass_suns).trim()
          ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_suns)) + "</p>")
          : null != r.mass_label &&
            "" !== String(r.mass_label).trim() &&
            (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_label)) + "</p>"),
    null != r.desc && "" !== String(r.desc).trim() && (i += String(r.desc)));
  var description = String(r.desc == null ? "" : r.desc), descriptionAt = description ? i.lastIndexOf(description) : -1;
  if (descriptionAt >= 0 && descriptionAt + description.length === i.length) i = i.slice(0, descriptionAt);
  var descriptionHtml = rmSpaceDescriptionWithWiki(description, r, isCzech), factsHtml = i + galaxyFacts(r);
  var s = {
    name: null != r.name ? String(r.name) : "",
    id: null != r.id ? r.id : void 0,
    seq: null != r.seq ? r.seq : void 0,
    img: void 0,
    __rm_space: "localgroup",
    desc: descriptionHtml,
    __rm_media_html: inlineImage(r),
    __rm_facts_html: factsHtml,
  };
  try {
    if (null != s.img) {
      var l = String(s.img || "").trim();
      l && -1 === l.indexOf("/") && -1 === l.indexOf("\\") && (s.img = "images/space/" + l);
    }
  } catch (r) {}
  return s;
}),
  (window.rmInit_localgroup = function () {
    if (window.layer_localgroup || typeof json_localgroup === 'undefined') return;
    // Nonvisual feature handles keep search and existing URLs compatible.
    var handles = json_localgroup.features.map(function(feature) {
      var handle = new RMCore.Layer(), c = feature.geometry.coordinates;
      handle.feature = feature;
      handle.onAdd = handle.onRemove = function() {};
      handle.getLatLng = function() { return RMCore.latLng(c[1],c[0]); };
      handle.getPopup = function() { return true; };
      handle.openPopup = function() {
        var scene = window.layer_localgroup_2d;
        if(scene && scene._container) scene._showFeaturePopup(feature,0,0);
        return handle;
      };
      handle.on('click',handle.openPopup);
      return handle;
    });
    window.layer_localgroup = RMCore.layerGroup(handles);
    if(window.__rmGroups && window.__rmGroups.localgroup) window.__rmGroups.localgroup.addLayer(window.layer_localgroup);
  }),
  (window.rmReadBallsSizeScale = function () {
    try {
      var r = null;
      try {
        r = localStorage.getItem("rm_solar_size_scale");
      } catch (r) {}
      var t = parseInt(r, 10);
      return (
        isFinite(t) || (t = 1),
        t < 1 && (t = 1),
        t > 1000 && (t = 1000),
        t
      );
    } catch (r) {
      return 1;
    }
  }),
  (window.rmInit_balls = function () {
    try {
      if (window.layer_balls) return;
      try {
        window.__rmBallsSizeScale = window.rmReadBallsSizeScale ? window.rmReadBallsSizeScale() : 1;
      } catch (r) {
        window.__rmBallsSizeScale = 1;
      }
      var r = window.rmBuildBallsLayer ? window.rmBuildBallsLayer() : null;
      if (!r) return;
      window.layer_balls = r;
      try {
        window.__rmGroups && window.__rmGroups.balls && window.__rmGroups.balls.addLayer(r);
      } catch (r) {}
    } catch (r) {}
  }));
try {
  window.__rmBallsSizeScale = window.rmReadBallsSizeScale ? window.rmReadBallsSizeScale() : 1;
} catch (r) {
  try {
    window.__rmBallsSizeScale = 1;
  } catch (r) {}
}
function rmLaniakeaStableSeed(r) {
  for (var t = 0, e = String(r || ""), a = 0; a < e.length; a++) t = (131 * t + e.charCodeAt(a)) >>> 0;
  return t >>> 0;
}
function rmLaniakeaRandFactory(r) {
  var t = r >>> 0;
  return function () {
    return (t = (1664525 * t + 1013904223) >>> 0) / 4294967296;
  };
}
function rmLaniakeaPointColor(r) {
  return "Great Attractor" === (r = String(r || ""))
    ? "LightCoral"
    : "Laniakea Supercluster" === r || "Laniakea" === r
      ? "#ffcc00"
      : "rgba(255,255,255,0.92)";
}
function rmLaniakeaGlow(r) {
  return "Great Attractor" === (r = String(r || "")) ? 9 : 6;
}
function rmLaniakeaIcon(r) {
  var t = r && r.properties ? r.properties : {},
    e = String(t.name || ""),
    a = Number(t.marker_radius_px);
  (isFinite(a) || (a = 8), (a = Math.max(4, Math.min(20, a))));
  for (
    var n = Math.max(34, Math.round(5.2 * a)),
      i = rmLaniakeaRandFactory(rmLaniakeaStableSeed(e + "|" + String(t.number || ""))),
      o = i() * Math.PI,
      s = n * (0.13 + 0.018 * a),
      l = s * (e.indexOf("Cloud") >= 0 ? 0.78 : e.indexOf("Cluster") >= 0 ? 0.88 : 0.84),
      c = rmLaniakeaPointColor(e),
      m = rmLaniakeaGlow(e),
      u =
        "Virgo Cluster" === e
          ? 4.3
          : "Centaurus Cluster" === e
            ? 3.7
            : "Hydra Cluster" === e
              ? 3.3
              : "Norma Cluster" === e
                ? 3.5
                : "Great Attractor" === e
                  ? 2
                  : "Local Group" === e
                    ? 2.6
                    : 1.6,
      p = Math.max(18, Math.round(3 * (7 + 0.95 * a) * u)),
      d = "",
      _ = 0;
    _ < p;
    _++
  ) {
    var h = i() * Math.PI * 2,
      y = Math.pow(i(), 0.82),
      g = Math.cos(h) * y * s,
      f = Math.sin(h) * y * l,
      w = n / 2 + g * Math.cos(o) - f * Math.sin(o),
      v = n / 2 + g * Math.sin(o) + f * Math.cos(o),
      b =
        "Great Attractor" === e
          ? i() < 0.18
            ? 3.4
            : 2.5
          : "Local Group" === e
            ? i() < 0.18
              ? 2.7
              : 1.9
            : i() < 0.12
              ? 2.2
              : 1.45,
      S = "Great Attractor" === e || "Local Group" === e ? 0.95 : 0.7 + 0.95367431640625 * i(),
      M = c.replace(/0\.[0-9]+\)/, S.toFixed(2) + ")");
    d +=
      '<span style="position:absolute;left:' +
      w.toFixed(2) +
      "px;top:" +
      v.toFixed(2) +
      "px;width:" +
      b +
      "px;height:" +
      b +
      "px;border-radius:50%;background:" +
      M +
      ";box-shadow:0 0 " +
      m +
      "px " +
      c +
      ';transform:translate(-50%,-50%);"></span>';
  }
  var x = "";
  return (
    "Great Attractor" === e &&
      (x =
        '<span style="position:absolute;left:50%;top:50%;width:7px;height:7px;border-radius:50%;background:rgba(255,220,135,0.98);box-shadow:0 0 10px rgba(255,210,120,0.95),0 0 24px rgba(255,210,120,0.45);transform:translate(-50%,-50%);"></span>'),
    RMCore.divIcon({
      className: "",
      html: '<div style="position:relative;width:' + n + "px;height:" + n + 'px;">' + d + x + "</div>",
      iconSize: [n, n],
      iconAnchor: [n / 2, n / 2],
    })
  );
}
function rmLaniakeaLabelClass(r) {
  return "Local Group" === (r = String(r || "")) || "Local Galaxies" === r
    ? "rm-laniakea-tip rm-laniakea-tip-local"
    : "Great Attractor" === r
      ? "rm-laniakea-tip rm-laniakea-tip-attractor"
      : "Norma Cluster" === r || "Virgo Cluster" === r || "Centaurus Cluster" === r
        ? "rm-laniakea-tip rm-laniakea-tip-major"
        : "rm-laniakea-tip";
}
function rmLaniakeaLabelDir(r) {
  return "Great Attractor" === (r = String(r || ""))
    ? "top"
    : "Local Group" === r || "Local Galaxies" === r
      ? "left"
      : "right";
}
function rmLaniakeaLabelOffset(r) {
  return "Great Attractor" === (r = String(r || ""))
    ? [0, -10]
    : "Local Group" === r || "Local Galaxies" === r
      ? [-10, 0]
      : [10, 0];
}
function rmBindLaniakeaTooltipClick(r) {
  try {
    r.on("tooltipopen", function (e) {
      try {
        var el = e && e.tooltip && e.tooltip.getElement ? e.tooltip.getElement() : null;
        if (!el || el.__rmLaniakeaClickBound) return;
        el.__rmLaniakeaClickBound = !0;
        el.style.pointerEvents = "auto";
        el.style.cursor = "pointer";
        RMCore.DomEvent.on(el, "pointerdown", RMCore.DomEvent.stopPropagation);
        RMCore.DomEvent.on(el, "click", function (ev) {
          RMCore.DomEvent.preventDefault(ev);
          RMCore.DomEvent.stopPropagation(ev);
          r.fire("click", { latlng: r.getLatLng(), originalEvent: ev });
        });
      } catch (x) {}
    });
  } catch (e) {}
}
function pop_laniakea_0(r, t) {
  var e = r && r.properties ? r.properties : {},
    a =
      "function" == typeof window.rmBuildLaniakeaPopupData
        ? window.rmBuildLaniakeaPopupData(e)
        : { name: null != e.name ? String(e.name) : "", desc: null != e.desc ? String(e.desc) : "" },
    n = "";
  try {
    n = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(a) : "<b>" + String(e.name || "") + "</b>";
  } catch (r) {
    n = "<b>" + String(e.name || "") + "</b>";
  }
  rmBindRoutedSpacePopup(t, n, 380, "laniakea");
}
function pop_universe_0(r, t) {
  var e = r && r.properties ? r.properties : {},
    a =
      "function" == typeof window.rmBuildUniversePopupData
        ? window.rmBuildUniversePopupData(e)
        : { name: null != e.name ? String(e.name) : "", desc: null != e.desc ? String(e.desc) : "" },
    n = "";
  try {
    n = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(a) : "<b>" + String(e.name || "") + "</b>";
  } catch (r) {
    n = "<b>" + String(e.name || "") + "</b>";
  }
  rmBindRoutedSpacePopup(t, n, 380, "universe");
}
function rmUniverseObjectLatLng(r) { var t=Math.max(0,Math.min(46.5,Number(r&&r.distanceBly)||0))/46.5,e=((Number(r&&r.angleDeg)||0)*Math.PI)/180,a=(85.523117/382.67)*360*t,n=(192.73294/382.67)*360-180+a*Math.cos(e),i=(0.5-162.16321/382.66925)*360+a*Math.sin(e),o=(Math.atan(Math.sinh((i*Math.PI)/180))*180)/Math.PI; return [o,n]; }
function rmBallsEscHtml(r) {
  return String(null == r ? "" : r)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
function rmBallsFmtKm(r) {
  try {
    return new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 }).format(Number(r)) + " km";
  } catch (t) {
    return String(r) + " km";
  }
}
function rmBallsFmtAu(r) {
  var t = Number(r);
  return isFinite(t) ? t.toFixed(3).replace(".", ",") + " AU" : String(r || "");
}
function rmBallsSlug(r) {
  return String(null == r ? "" : r)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
function rmBallsNormName(r) {
  return String(null == r ? "" : r)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function rmBallsEnsureSolarData() {
  try {
    if ("undefined" != typeof json_solar && json_solar && json_solar.features) return;
  } catch (r) {}
  try {
    if ("undefined" != typeof json_planet && json_planet && json_planet.features) return;
  } catch (r) {}
  try {
    if (window.__rmBallsSolarLoadRequested) return;
    ((window.__rmBallsSolarLoadRequested = !0),
      "undefined" != typeof window &&
        "function" == typeof window.rmLoadScriptOnce &&
        window.rmLoadScriptOnce("data/solar.js?v=20261129-space-wiki-3", function () {
          try {
            window.__rmBallsSolarLookup = null;
            [window.layer_solar_2d,window.layer_solar_3d].forEach(function(scene){if(scene&&scene._popup&&scene._activeFeature)scene._showFeaturePopup(scene._activeFeature,0,0);});
          } catch (r) {}
        }));
  } catch (r) {}
}
function rmBallsSolarLookup() {
  try {
    if ((rmBallsEnsureSolarData(), window.__rmBallsSolarLookup)) return window.__rmBallsSolarLookup;
    var r = null;
    "undefined" != typeof json_solar && json_solar && json_solar.features
      ? (r = json_solar.features)
      : "undefined" != typeof json_planet && json_planet && json_planet.features && (r = json_planet.features);
    var t = {};
    return (
      (r || []).forEach(function (r) {
        try {
          var e = r && r.properties ? r.properties : null,
            a = rmBallsNormName(e && e.name);
          a && !t[a] && (t[a] = e);
        } catch (r) {}
      }),
      (window.__rmBallsSolarLookup = t),
      t
    );
  } catch (r) {
    return {};
  }
}
function rmBallsPropsByName(r, t) {
  try {
    rmBallsEnsureSolarData();
    var e,
      a = rmBallsSolarLookup()[rmBallsNormName(r)] || null,
      n = {};
    if (t) for (e in t) n[e] = t[e];
    if (a) for (e in a) n[e] = a[e];
    return n && (n.name || n.id || n.seq)
      ? (n.name || (n.name = r),
        n.id || null == n.seq || (n.id = n.seq),
        n.id || (n.id = "balls-" + rmBallsSlug(r)),
        (n.__rm_space = "solar"),
        (n.__rm_nav = "space"),
        n)
      : null;
  } catch (r) {
    return t || null;
  }
}
function rmBallsPopupHtmlByName(r, t) {
  try {
    var e = rmBallsPropsByName(r, t);
    if (!e) return "";
    var a = e;
    try {
      if ("function" == typeof rmSpacePopupSchema) a = rmSpacePopupSchema(e, "solar");
      else {
        for (var n in ((a = {}), e)) a[n] = e[n];
        a.__rm_space = "solar";
      }
    } catch (r) {
      a = e;
    }
    try {
      if (window.rmUniversalPopupHtml) return window.rmUniversalPopupHtml(a);
    } catch (r) {}
    return "<b>" + rmBallsEscHtml(r) + "</b>";
  } catch (r) {
    return "";
  }
}
((window.rmBuildLaniakeaPopupData = function (r) {
  function t(r) {
    return String(null == r ? "" : r)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function e(r) {
    if (null == r) return "";
    var t = String(r).trim();
    if ("" === t) return "";
    var e = Number(String(t).replace(/,/g, "").replace(/\s*Suns?\s*$/i, ""));
    if (isFinite(e)) return Math.round(e).toLocaleString(isCzech ? "cs-CZ" : "en-US") + (isCzech ? " hmotností Slunce" : " Suns");
    return t;
  }
  function inlineImage(props) {
    var image = props && (props.img != null ? props.img : props.image != null ? props.image : props.photo != null ? props.photo : null);
    image = String(image == null ? '' : image).trim();
    if (!image) return '';
    var full = image.indexOf('/') !== -1 || image.indexOf('\\') !== -1 ? image : 'images/space/' + image;
    var thumb = /^images\/space\/thumbs\//i.test(full) ? full : /^images\/space\//i.test(full) ? full.replace(/^images\/space\//i, 'images/space/thumbs/') : full;
    return '<div class="rm-pop-inline-image" style="margin:12px 0 14px"><img class="rm-pop-photo" data-rm-kind="img" src="' + t(thumb) + '" data-rm-full="' + t(full) + '" alt="" loading="lazy"></div>';
  }
  var isCzech = false;
  try { isCzech = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
  function localizedNumber(value, decimals) {
    var number = Number(String(value == null ? "" : value).replace(/,/g, "").replace(/^[~≈]\s*/, ""));
    return isFinite(number) ? number.toLocaleString(isCzech ? "cs-CZ" : "en-US", { maximumFractionDigits: decimals == null ? 0 : decimals }) : String(value == null ? "" : value).trim();
  }
  function laniakeaMillionUnit(number) {
    if (!isCzech) return " million light years";
    if (!Number.isInteger(number)) return " milionu světelných let";
    return number === 1 ? " milion světelných let" : number >= 2 && number <= 4 ? " miliony světelných let" : " milionů světelných let";
  }
  var a,
    n,
    i = "",
    o = null != (r = r || {}).size && "" !== String(r.size).trim() ? r.size : r.diameter_ly_est;
  null != o &&
    "" !== String(o).trim() &&
    (i +=
      "<p>" + (isCzech ? "Velikost: " : "Size: ") +
      t(
        ((a = o),
        (n = Number(a)),
        isFinite(n) ? Math.round(n).toLocaleString(isCzech ? "cs-CZ" : "en-US") : String(null == a ? "" : a).trim()),
      ) +
      (isCzech ? " světelných let</p>" : " light years</p>"));
  var s = null != r.galaxies_label && "" !== String(r.galaxies_label).trim() ? r.galaxies_label : r.galaxies;
  (null != s &&
    "" !== String(s).trim() &&
    (i +=
      "<p>" + (isCzech ? "Počet galaxií: " : "Galaxies: ") +
      t(
        (function (r) {
          if (null == r) return "";
          var t = String(r).trim();
          if ("" === t) return "";
          var approximate = /^[~≈]/.test(t), number = Number(String(t).replace(/,/g, "").replace(/^[~≈]\s*/, ""));
          return isFinite(number) ? (approximate ? (isCzech ? "≈ " : "~") : "") + number.toLocaleString(isCzech ? "cs-CZ" : "en-US") : t;
        })(s),
      ) +
      "</p>"),
    null != r.mass && "" !== String(r.mass).trim()
      ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass)) + "</p>")
      : null != r.mass_mo && "" !== String(r.mass_mo).trim()
        ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_mo)) + "</p>")
        : null != r.mass_suns && "" !== String(r.mass_suns).trim()
          ? (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_suns)) + "</p>")
          : null != r.mass_label &&
            "" !== String(r.mass_label).trim() &&
            (i += "<p>" + (isCzech ? "Hmotnost: " : "Mass: ") + t(e(r.mass_label)) + "</p>"));
  var l = Number(r.distance_mly);
  (((isFinite(l) && l > 0) || (!isFinite(l) && null != r.distance_mly && "" !== String(r.distance_mly).trim())) &&
    (i +=
      "<p>" + (isCzech ? "Vzdálenost: " : "Distance: ") +
      t(
        localizedNumber(r.distance_mly, 2),
      ) +
      laniakeaMillionUnit(Number(r.distance_mly)) + "</p>"),
    null != r.desc && "" !== String(r.desc).trim() && (i += String(r.desc)));
  var description = String(r.desc == null ? "" : r.desc), descriptionAt = description ? i.lastIndexOf(description) : -1;
  if (descriptionAt >= 0 && descriptionAt + description.length === i.length) i = i.slice(0, descriptionAt);
  var descriptionHtml = rmSpaceDescriptionWithWiki(description, r, isCzech), factsHtml = i;
  var c = {
    name: null != r.name ? String(r.name) : "",
    id: null != r.id ? r.id : void 0,
    seq: null != r.seq ? r.seq : void 0,
    img: void 0,
    __rm_space: "laniakea",
    desc: descriptionHtml,
    __rm_media_html: inlineImage(r),
    __rm_facts_html: factsHtml,
  };
  try {
    c.__rm_desc_full = descriptionHtml;
  } catch (r) {}
  return c;
}),
  (window.rmBuildUniversePopupData = function (r) {
    r = r || {};
    var isCzechUniverse = false;
    try { isCzechUniverse = !!(window.parent && /^\/cz(?:\/|$)/i.test(window.parent.location.pathname)); } catch (_) {}
    function universeEsc(value) {
      return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    }
    function universeImage(props) {
      var image = String(props.img != null ? props.img : props.image != null ? props.image : props.photo != null ? props.photo : "").trim();
      if (!image) return "";
      var full = image.indexOf("/") !== -1 || image.indexOf("\\") !== -1 ? image : "images/space/" + image;
      var thumb = /^images\/space\/thumbs\//i.test(full) ? full : /^images\/space\//i.test(full) ? full.replace(/^images\/space\//i, "images/space/thumbs/") : full;
      return '<div class="rm-pop-inline-image" style="margin:12px 0 14px"><img class="rm-pop-photo" data-rm-kind="img" src="' + universeEsc(thumb) + '" data-rm-full="' + universeEsc(full) + '" alt="" loading="lazy"></div>';
    }
    var desc = String(r.desc == null ? "" : r.desc).trim();
    var distance = "";
    if (r.distanceBly != null && String(r.distanceBly).trim() !== "") {
      var bly = Number(r.distanceBly);
      distance = (isFinite(bly) ? bly.toLocaleString(isCzechUniverse ? "cs-CZ" : "en-US", { maximumFractionDigits: 3 }) : universeEsc(r.distanceBly)) + (isCzechUniverse ? " miliardy světelných let" : " billion light years");
    } else if (r.distance_ly != null && String(r.distance_ly).trim() !== "") {
      var ly = Number(r.distance_ly);
      distance = (isFinite(ly) ? Math.round(ly).toLocaleString(isCzechUniverse ? "cs-CZ" : "en-US") : universeEsc(r.distance_ly)) + (isCzechUniverse ? " světelných let" : " light years");
    } else if (r.distance_mly != null && String(r.distance_mly).trim() !== "") {
      var mly = Number(r.distance_mly);
      distance = (isFinite(mly) ? mly.toLocaleString(isCzechUniverse ? "cs-CZ" : "en-US", { maximumFractionDigits: 3 }) : universeEsc(r.distance_mly)) + (isCzechUniverse ? " milionů světelných let" : " million light years");
    }
    var type = String(r.type == null ? "" : r.type).replace(/[-_]+/g, " ").trim();
    if (isCzechUniverse) {
      var universeTypes = { "lensed source": "gravitačně čočkovaný zdroj", "galaxy": "galaxie", "galaxy cluster": "kupa galaxií", "cluster": "kupa galaxií", "supercluster": "nadkupa galaxií", "proto cluster": "protokupa galaxií", "proto supercluster": "protonadkupa galaxií", "quasar": "kvasar", "cosmic void": "kosmická prázdnota", "cosmic microwave background": "kosmické mikrovlnné pozadí", "galaxy wall": "galaktická zeď", "gravitationally lensed galaxy": "gravitačně čočkovaná galaxie", "gravitationally lensed quasar": "gravitačně čočkovaný kvasar", "large quasar group": "velká skupina kvasarů", "candidate large scale structure": "kandidát na rozsáhlou kosmickou strukturu", "superstructure": "kosmická velkorozměrová struktura" };
      type = universeTypes[type.toLowerCase()] || type;
    }
    desc = rmSpaceDescriptionWithWiki(desc, r, isCzechUniverse);
    var html = '';
    if (distance) html += '<p>' + (isCzechUniverse ? "Vzdálenost: " : "Distance: ") + distance + '</p>';
    if (type) html += '<p>' + (isCzechUniverse ? "Typ: " : "Type: ") + universeEsc(type) + '</p>';
    var compact = { name: String(r.name == null ? "" : r.name), id: r.id, seq: r.seq, img: void 0, __rm_space: "universe", desc: desc, __rm_media_html: universeImage(r), __rm_facts_html: html };
    compact.__rm_desc_full = desc;
    return compact;
  }),
  (window.rmInit_laniakea = function () {
    if (window.layer_laniakea || typeof json_laniakea === 'undefined') return;
    // Nonvisual feature handles keep search and existing URLs compatible.
    var handles = json_laniakea.features.map(function(feature) {
      var handle = new RMCore.Layer(), c = feature.geometry.coordinates;
      handle.feature = feature;
      handle.onAdd = handle.onRemove = function() {};
      handle.getLatLng = function() { return RMCore.latLng(c[1],c[0]); };
      handle.getPopup = function() { return true; };
      handle.openPopup = function() {
        var scene = window.layer_laniakea_2d;
        if(scene && scene._container) scene._showFeaturePopup(feature,0,0);
        return handle;
      };
      handle.on('click',handle.openPopup);
      return handle;
    });
    window.layer_laniakea = RMCore.layerGroup(handles);
    if(window.__rmGroups && window.__rmGroups.laniakea) window.__rmGroups.laniakea.addLayer(window.layer_laniakea);
  }),
  (window.rmInit_universe = function () {
    if (window.layer_universe || typeof json_universe === 'undefined') return;
    // Nonvisual feature handles keep search and existing URLs compatible.
    var handles = json_universe.features.map(function(feature) {
      var handle = new RMCore.Layer(), c = feature.geometry.coordinates;
      handle.feature = feature;
      handle.onAdd = handle.onRemove = function() {};
      handle.getLatLng = function() { return RMCore.latLng(c[1],c[0]); };
      handle.getPopup = function() { return true; };
      handle.openPopup = function() {
        var scene = window.layer_universe_2d;
        if(scene && scene._container) scene._showFeaturePopup(feature,0,0);
        return handle;
      };
      handle.on('click',handle.openPopup);
      return handle;
    });
    window.layer_universe = RMCore.layerGroup(handles);
    if(window.__rmGroups && window.__rmGroups.universe) window.__rmGroups.universe.addLayer(window.layer_universe);
  }),
  (window.rmInit_moon = function () {
    try {
      if (window.layer_moon || "undefined" == typeof json_moon) return;
      try {
        var r = json_moon && json_moon.features ? json_moon.features : [],
          t = { "Crewed Lander": [], Rover: [], "Robotic Lander": [], Impactor: [], "Failed Lander": [] };
        (r.forEach(function (r) {
          var e = r && r.properties ? r.properties : {},
            a = String(e.type || "").trim();
          if (t[a]) {
            var n = (function () {
              try {
                var r = e.date,
                  t = r ? new Date(r) : null;
                if (t && !isNaN(t.getTime())) return t.getTime();
              } catch (r) {}
              try {
                var a = e && null != e.year && "" !== e.year ? parseInt(e.year, 10) : NaN;
                if (!isNaN(a)) return Date.UTC(a, 0, 1);
              } catch (r) {}
              return 1 / 0;
            })();
            t[a].push({ ft: r, time: n, name: String(null == e.name ? "" : e.name) });
          }
        }),
          Object.keys(t).forEach(function (r) {
            (t[r].sort(function (r, t) {
              return r.time !== t.time ? r.time - t.time : String(r.name || "").localeCompare(String(t.name || ""));
            }),
              t[r].forEach(function (r, t) {
                try {
                  (r.ft.properties || (r.ft.properties = {}), (r.ft.properties.seq = t + 1));
                } catch (r) {}
              }));
          }));
      } catch (r) {}
      var e = rmMoonFlatHandles(json_moon),
        a = {},
        n = {};
      try {
        e.eachLayer(function (r) {
          try {
            var t = r && r.feature && r.feature.properties ? r.feature.properties : {},
              e = (function (r) {
                return String(null != (r && r.type) ? r.type : "").trim();
              })(t);
            (e || (e = "(bez typu)"), a[e] || (a[e] = RMCore.layerGroup()), a[e].addLayer(r));
            var i = (function (r) {
              return rmMoonCountryCode(null != (r && r.country) ? r.country : "");
            })(t);
            i && (n[i] || (n[i] = RMCore.layerGroup()), n[i].addLayer(r));
          } catch (r) {}
        });
      } catch (r) {}
      var i = ["Crewed Lander", "Rover", "Robotic Lander", "Impactor", "Failed Lander"];
      try {
        for (var o in a) a.hasOwnProperty(o) && -1 === i.indexOf(o) && i.push(o);
      } catch (r) {}
      var s = ["us", "ussr", "cn", "jp", "in", "il", "ru"];
      try {
        for (var l in n) n.hasOwnProperty(l) && -1 === s.indexOf(l) && s.push(l);
        (s = s.filter(function (r) {
          return !!n[r];
        })).sort(function (r, t) {
          var e = 0,
            a = 0;
          try {
            e = n[r] && n[r].getLayers ? n[r].getLayers().length : 0;
          } catch (r) {}
          try {
            a = n[t] && n[t].getLayers ? n[t].getLayers().length : 0;
          } catch (r) {}
          return "ru" === r && "ru" !== t
            ? 1
            : "ru" === t && "ru" !== r
              ? -1
              : a !== e
                ? a - e
                : s.indexOf(r) - s.indexOf(t);
        });
      } catch (r) {}
      ((window.layer_moon_types = a),
        (window.rmMoonTypeOrder = i.slice()),
        (window.layer_moon_countries = n),
        (window.rmMoonCountryOrder = s.slice()));
      try {
        ((window.rmMoonRefreshIcons = function () {
          try {
            if (!window.layer_moon_types) return;
            for (var r in window.layer_moon_types)
              if (window.layer_moon_types.hasOwnProperty(r)) {
                var t = window.layer_moon_types[r];
                t &&
                  t.eachLayer &&
                  t.eachLayer(function (r) {
                    try {
                      r && r.setIcon && r.feature && r.setIcon(rmMoonMarkerIcon(r.feature));
                    } catch (r) {}
                  });
              }
          } catch (r) {}
        }),
          window.rmMoonIconMode || (window.rmMoonIconMode = "missions"),
          (window.rmMoonSetIconMode = function (r) {
            try {
              var mode="flags"===r?"flags":"missions";
              if(window.rmMoonIconMode===mode)return;
              window.rmMoonIconMode=mode;
              if(typeof window.rmMoonRefreshIcons==="function")window.rmMoonRefreshIcons();
            } catch (r) {}
          }));
      } catch (r) {}
      for (var c = [], m = 0; m < i.length; m++) a[i[m]] && c.push(a[i[m]]);
      window.layer_moon = RMCore.layerGroup(c);
      try {
        window.__rmGroups && window.__rmGroups.moon && window.__rmGroups.moon.addLayer(window.layer_moon);
      } catch (r) {}
    } catch (r) {}
  }),
  (window.rmInit_mars = function () {
    try {
      if (window.layer_mars || "undefined" == typeof json_mars) return;
      try {
        var r = {};
        ((json_mars.features || []).forEach(function (t) {
          try {
            var e = t && t.properties ? t.properties : {},
              a = String(e.type || "").trim();
            if (!a) return;
            if ("Rover+Drone" === a) return;
            if ("Volcano" === a || "Pole" === a) return;
            var n = (function () {
              try {
                var r = e.date,
                  t = r ? new Date(r) : null;
                if (t && !isNaN(t.getTime())) return t.getTime();
              } catch (r) {}
              try {
                var a = e && null != e.year && "" !== e.year ? parseInt(e.year, 10) : NaN;
                if (!isNaN(a)) return Date.UTC(a, 0, 1);
              } catch (r) {}
              return 1 / 0;
            })();
            (r[a] || (r[a] = []), r[a].push({ ft: t, time: n, name: String(null == e.name ? "" : e.name) }));
          } catch (r) {}
        }),
          Object.keys(r).forEach(function (t) {
            (r[t].sort(function (r, t) {
              return r.time !== t.time ? r.time - t.time : String(r.name || "").localeCompare(String(t.name || ""));
            }),
              r[t].forEach(function (r, t) {
                try {
                  (r.ft.properties || (r.ft.properties = {}), (r.ft.properties.seq = t + 1));
                } catch (r) {}
              }));
          }));
      } catch (r) {}
      var t = rmMarsFlatHandles(json_mars),
        e = {},
        a = {};
      try {
        t.eachLayer(function (r) {
          try {
            var t = r && r.feature && r.feature.properties ? r.feature.properties : {},
              n = (function (r) {
                return String(null != (r && r.type) ? r.type : "").trim();
              })(t);
            if ("Rover+Drone" === n) return;
            (n || (n = "(bez typu)"), e[n] || (e[n] = RMCore.layerGroup()), e[n].addLayer(r));
            var i = (function (r) {
              return rmMarsCountryCode(null != (r && r.country) ? r.country : "");
            })(t);
            i && (a[i] || (a[i] = RMCore.layerGroup()), a[i].addLayer(r));
          } catch (r) {}
        });
      } catch (r) {}
      var n = ["Rover", "Robotic lander", "Failed lander", "Volcano", "Pole"];
      try {
        for (var i in e) e.hasOwnProperty(i) && -1 === n.indexOf(i) && n.push(i);
      } catch (r) {}
      var o = ["us", "ussr", "eu", "cn", "jp", "in", "il", "ru"];
      try {
        for (var s in a) a.hasOwnProperty(s) && -1 === o.indexOf(s) && o.push(s);
        (o = o.filter(function (r) {
          return !!a[r];
        })).sort(function (r, t) {
          var e = 0,
            n = 0;
          try {
            e = a[r] && a[r].getLayers ? a[r].getLayers().length : 0;
          } catch (r) {}
          try {
            n = a[t] && a[t].getLayers ? a[t].getLayers().length : 0;
          } catch (r) {}
          return "ru" === r && "ru" !== t
            ? 1
            : "ru" === t && "ru" !== r
              ? -1
              : n !== e
                ? n - e
                : o.indexOf(r) - o.indexOf(t);
        });
      } catch (r) {}
      ((window.layer_mars_types = e),
        (window.rmMarsTypeOrder = n.slice()),
        (window.layer_mars_countries = a),
        (window.rmMarsCountryOrder = o.slice()));
      try {
        ((window.rmMarsRefreshIcons = function () {
          try {
            if (!window.layer_mars_types) return;
            for (var r in window.layer_mars_types)
              if (window.layer_mars_types.hasOwnProperty(r)) {
                var t = window.layer_mars_types[r];
                t &&
                  t.eachLayer &&
                  t.eachLayer(function (r) {
                    try {
                      r && r.setIcon && r.feature && r.setIcon(rmMarsMarkerIcon(r.feature));
                    } catch (r) {}
                  });
              }
          } catch (r) {}
        }),
          window.rmMarsIconMode || (window.rmMarsIconMode = "missions"),
          (window.rmMarsSetIconMode = function (r) {
            try {
              var mode="flags"===r?"flags":"missions";
              if(window.rmMarsIconMode===mode)return;
              window.rmMarsIconMode=mode;
              if(typeof window.rmMarsRefreshIcons==="function")window.rmMarsRefreshIcons();
            } catch (r) {}
          }));
      } catch (r) {}
      for (var l = [], c = 0; c < n.length; c++) e[n[c]] && l.push(e[n[c]]);
      window.layer_mars = RMCore.layerGroup(l);
      try {
        "function" == typeof rmInit_mars_traces && rmInit_mars_traces();
      } catch (r) {}
      try {
        window.__rmGroups && window.__rmGroups.mars && window.__rmGroups.mars.addLayer(window.layer_mars);
      } catch (r) {}
    } catch (r) {}
  }),
  (window.rmInit_mars_traces = function () {
    try {
      if (!window.RMCore || !window.map) return;
      if (window.layer_mars_traces) return;
      if (!window.layer_mars_types) return;
      if ("undefined" == typeof json_mars_traces) {
        try {
          "function" == typeof rmLoadScriptOnce &&
            rmLoadScriptOnce("data/mars_traces.js", function () {
              try {
                window.rmInit_mars_traces();
              } catch (r) {}
            });
        } catch (r) {}
        return;
      }
      var r = "Rover tracks",
        t = window.json_mars_traces || ("undefined" != typeof json_mars_traces ? json_mars_traces : null);
      if (!t || !t.features || !t.features.length) return;
      var e = t.features[0];
      if (!(e && e.geometry && e.geometry.coordinates && e.geometry.coordinates.length)) return;
      for (var a = e.geometry.coordinates, n = [], i = 0; i < a.length; i++) {
        var o = a[i];
        if (o && !(o.length < 2)) {
          var s = parseFloat(o[0]),
            l = parseFloat(o[1]);
          if (!isNaN(s) && !isNaN(l))
            try {
              var c = RMCore.CRS.EPSG3857.unproject(RMCore.point(s, l));
              c && n.push(c);
            } catch (r) {}
        }
      }
      if (n.length < 2) return;
      window.__rmMarsTrackLatLngs=n;
      var m = new RMCore.Layer();m.onAdd=m.onRemove=function(){};
      try {
        m.feature = { type: "Feature", properties: { type: r, name: "Opportunity" } };
      } catch (r) {}
      ((window.layer_mars_traces = RMCore.layerGroup([m])), (window.layer_mars_types[r] = window.layer_mars_traces));
    } catch (r) {}
  }));

(function () {
  try {
    if (window.__rmSpaceGlobeCoordsPopupPatch) return;
    window.__rmSpaceGlobeCoordsPopupPatch = true;
    function activeLayer() {
      try {
        if (window.layer_moon_globe && map && map.hasLayer && map.hasLayer(window.layer_moon_globe))
          return { layer: window.layer_moon_globe, cls: "rm-moon-globe-coords-popup" };
        if (window.layer_mars_globe && map && map.hasLayer && map.hasLayer(window.layer_mars_globe))
          return { layer: window.layer_mars_globe, cls: "rm-mars-globe-coords-popup" };
      } catch (e) {}
      return null;
    }
    function centerLayer(layer, lat, lng) {
      try {
        layer._rotY = (-Number(lng) * Math.PI) / 180;
        layer._rotX = Math.max(-1.35, Math.min(1.35, (Number(lat) * Math.PI) / 180));
        if (layer._group) {
          layer._group.rotation.x = layer._rotX;
          layer._group.rotation.y = layer._rotY;
          if (layer._group.updateMatrixWorld) layer._group.updateMatrixWorld(true);
        }
        if (layer._camera && layer._camera.updateMatrixWorld) layer._camera.updateMatrixWorld(true);
      } catch (e) {}
    }
    function positionCoordsPopup(layer) {
      try {
        if (!layer || !layer._popup || !layer._popup.__rmCoordsGlobe || !layer.__rmCoordsGlobeLatLng) return;
        var pll = layer.__rmCoordsGlobeLatLng;
        var pt = layer._projectLatLngToScreen ? layer._projectLatLngToScreen(pll.lat, pll.lng) : null;
        if (!pt) return;
        var rect = layer._container.getBoundingClientRect();
        var pop = layer._popup;
        var w = Math.min(320, Math.max(260, rect.width - 28));
        var left = rect.left + pt.x;
        var top = rect.top + pt.y;
        var half = w / 2;
        left = Math.max(14 + half, Math.min(window.innerWidth - 14 - half, left));
        top = Math.max(14 + pop.offsetHeight + 18, top);
        pop.style.position = "fixed";
        pop.style.left = Math.round(left) + "px";
        pop.style.top = Math.round(top) + "px";
        pop.style.width = w + "px";
        pop.style.transform = "translate(-50%, calc(-100% - 18px))";
        pop.style.display = "block";
        pop.style.visibility = "visible";
        pop.style.zIndex = "10020";
        if (layer.__rmCoordsGlobePoint) {
          layer.__rmCoordsGlobePoint.style.left = Math.round(pt.x) + "px";
          layer.__rmCoordsGlobePoint.style.top = Math.round(pt.y) + "px";
          layer.__rmCoordsGlobePoint.style.display = "block";
        }
      } catch (e) {}
    }
    function keepCoordsPopup(layer) {
      try {
        if (layer && layer._popup && layer._popup.__rmCoordsGlobe) positionCoordsPopup(layer);
      } catch (e) {}
    }
    function syncLayer(layer) {
      try {
        if (!layer || layer.__rmCoordsGlobeProjectPatched) return;
        layer.__rmCoordsGlobeProjectPatched = true;
        var oldProject = layer._projectMarkers;
        layer._projectMarkers = function () {
          var ret;
          try {
            if (oldProject) ret = oldProject.apply(this, arguments);
          } catch (e) {}
          try {
            keepCoordsPopup(this);
          } catch (e) {}
          return ret;
        };
      } catch (e) {}
    }
    window.rmSpaceGlobeShowCoordsPopup = function (ll) {
      try {
        var a = activeLayer();
        return !!(a && showCoords(a.layer, ll, a.cls));
      } catch (e) {
        return false;
      }
    };
    function showCoords(layer, ll, cls) {
      try {
        if (!layer || !ll || !layer._container || !layer._projectLatLngToScreen) return false;
        syncLayer(layer);
        var lat = Number(ll.lat),
          lng = Number(ll.lng);
        if (!isFinite(lat) || !isFinite(lng)) return false;
        var key = lat.toFixed(6) + "," + lng.toFixed(6);
        if (layer._popup && layer._popup.__rmCoordsGlobe && layer.__rmCoordsGlobeKey === key) {
          centerLayer(layer, lat, lng);
          keepCoordsPopup(layer);
          return true;
        }
        try {
          layer._closePopup && layer._closePopup();
        } catch (e) {}
        centerLayer(layer, lat, lng);
        var pop = RMCore.DomUtil.create(
          "div",
          "rm-countries-globe-popup rm-coords-popup rm-space-globe-coords-popup " + cls,
          document.body || layer._container,
        );
        try {
          pop.style.zIndex = "10020";
          pop.style.pointerEvents = "auto";
          pop.style.display = "block";
          pop.style.visibility = "visible";
        } catch (e) {}
        pop.__rmCoordsGlobe = true;
        var close = RMCore.DomUtil.create("button", "mm-popup-close-button rm-coords-close", pop);
        close.type = "button";
        close.setAttribute("aria-label", "Close");
        close.innerHTML = '<span aria-hidden="true">&times;</span>';
        var wrap = RMCore.DomUtil.create("div", "mm-popup-content-wrapper", pop);
        var content = RMCore.DomUtil.create("div", "mm-popup-content", wrap);
        try {
          content.innerHTML = window.rmCoordsBuildPopupHtml
            ? window.rmCoordsBuildPopupHtml({ lat: lat, lng: lng })
            : lat.toFixed(6) + ", " + lng.toFixed(6);
        } catch (e) {
          content.textContent = lat.toFixed(6) + ", " + lng.toFixed(6);
        }
        var tipc = RMCore.DomUtil.create("div", "mm-popup-tip-container", pop);
        RMCore.DomUtil.create("div", "mm-popup-tip", tipc);
        layer._popup = pop;
        layer.__rmCoordsGlobeLatLng = { lat: lat, lng: lng };
        layer.__rmCoordsGlobeKey = key;
        try {
          layer.__rmCoordsGlobePoint && layer.__rmCoordsGlobePoint.parentNode && layer.__rmCoordsGlobePoint.parentNode.removeChild(layer.__rmCoordsGlobePoint);
          layer.__rmCoordsGlobePoint = RMCore.DomUtil.create("div", "rm-countries-globe-coords-point rm-space-globe-coords-point", layer._container);
          layer.__rmCoordsGlobePoint.style.display = "block";
          layer.__rmCoordsGlobePoint.style.zIndex = "30";
        } catch (e) {}
        try {
          document.body && document.body.classList && (document.body.classList.remove("rm-coords-active"), document.body.classList.remove("rm-toptool-active"));
        } catch (e) {}
        var pt = layer._projectLatLngToScreen(lat, lng);
        if (!pt) {
          var rect = layer._container.getBoundingClientRect();
          pt = { x: rect.width / 2, y: rect.height / 2 };
        }
        positionCoordsPopup(layer);
        try {
          pop.style.display = "block";
          pop.style.visibility = "visible";
          pop.style.zIndex = "10020";
        } catch (e) {}
        function stop(ev) {
          try {
            ev.preventDefault();
            ev.stopPropagation();
            if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
          } catch (e) {}
        }
        function closePop(ev) {
          stop(ev);
          try {
            layer._closePopup && layer._closePopup();
          } catch (e) {}
          try {
            layer.__rmCoordsGlobeLatLng = null;
            layer.__rmCoordsGlobeKey = "";
            layer.__rmCoordsGlobePoint && layer.__rmCoordsGlobePoint.parentNode && layer.__rmCoordsGlobePoint.parentNode.removeChild(layer.__rmCoordsGlobePoint);
            layer.__rmCoordsGlobePoint = null;
          } catch (e) {}
          try {
            if (window.rmCoordsClear) window.rmCoordsClear();
          } catch (e) {}
        }
        close.addEventListener("pointerdown", closePop, true);
        close.addEventListener("mousedown", closePop, true);
        close.addEventListener("touchstart", closePop, true);
        close.addEventListener("click", closePop, true);
        pop.addEventListener("pointerdown", stop, true);
        pop.addEventListener("mousedown", stop, true);
        pop.addEventListener("touchstart", stop, true);
        pop.addEventListener(
          "click",
          function (ev) {
            try {
              if (ev && ev.target && ev.target.closest && ev.target.closest(".rm-coords-close")) return;
              ev.stopPropagation();
            } catch (e) {}
          },
          true,
        );
        try {
          if (layer._syncUrl) layer._syncUrl(false);
        } catch (e) {}
        return true;
      } catch (e) {
        return false;
      }
    }
    function wrap() {
      try {
        if (!window.rmCoordsPlaceLatLng || window.rmCoordsPlaceLatLng.__rmSpaceGlobeWrapped) return;
        var original = window.rmCoordsPlaceLatLng;
        var wrapped = function (latlng, opts) {
          var ret = original.apply(this, arguments);
          try {
            var a = activeLayer();
            if (ret && a) {
              showCoords(a.layer, latlng, a.cls);
              setTimeout(function () {
                try {
                  showCoords(a.layer, latlng, a.cls);
                } catch (e) {}
              }, 0);
              setTimeout(function () {
                try {
                  showCoords(a.layer, latlng, a.cls);
                } catch (e) {}
              }, 160);
              setTimeout(function () {
                try {
                  showCoords(a.layer, latlng, a.cls);
                } catch (e) {}
              }, 420);
            }
          } catch (e) {}
          return ret;
        };
        wrapped.__rmSpaceGlobeWrapped = true;
        window.rmCoordsPlaceLatLng = wrapped;
      } catch (e) {}
    }
    function tick() {
      try {
        var a = activeLayer();
        if (a) {
          syncLayer(a.layer);
          keepCoordsPopup(a.layer);
        }
      } catch (e) {}
    }
    wrap();
    tick();
    setTimeout(wrap, 0);
    setTimeout(tick, 0);
    setTimeout(wrap, 400);
    setTimeout(tick, 180);
    setTimeout(tick, 500);
    setTimeout(tick, 1000);
    try {
      var retryCount = 0,
        retryTimer = setInterval(function () {
          try {
            tick();
          } catch (e) {}
          if (++retryCount >= 40) clearInterval(retryTimer);
        }, 125);
    } catch (e) {}
  } catch (e) {}
})();

/* Moon/Mars: fit portrait view and reserve popup space; allow overlapping markers. */
(function(){
 function patch(layer,kind){
  if(!layer||layer.__rmResponsiveSpaceUI)return layer;
  layer.__rmResponsiveSpaceUI=true;
  layer.__rmMobileSpacePopupPatched=true;
  layer.getAttribution=function(){
   var base=window['layer_'+kind+'_base'];
   return base&&base.getAttribution?base.getAttribution():'';
  };
  var resize=layer._resize,position=layer._positionPopup,close=layer._closePopup;
  var restoreView=layer.openFeaturePopupBySlugAtCurrentView;
  if(restoreView)layer.openFeaturePopupBySlugAtCurrentView=function(){var result=restoreView.apply(this,arguments);if(result&&this._syncUrl)this._syncUrl(true);return result;};

  layer._resize=function(){
   var w=1,h=1;
   if(this._container){w=Math.max(1,this._container.clientWidth);h=Math.max(1,this._container.clientHeight);}
   if(this._camera&&this._container)this._camera.fov=2*Math.atan(Math.tan(19*Math.PI/180)*Math.max(1,h/w))*180/Math.PI;
   if(resize)resize.apply(this,arguments);
   if(this._popup)this._positionPopup(this._popup,w/2,h/2);
  };
  layer._positionPopup=function(pop,x,y){
   var closeButton=pop&&pop.querySelector('.rm-countries-globe-popup-close');
   if(closeButton)closeButton.setAttribute('aria-label','Close detail');
   if(!pop||!this._container)return;
   var w=this._container.clientWidth,h=this._container.clientHeight;
   var layout=window.rmCompactPopupCardLayout&&window.rmCompactPopupCardLayout(this._container,pop,{});
   if(!layout){if(this._camera&&this._camera.clearViewOffset)this._camera.clearViewOffset();return position.apply(this,arguments);}
   if(!pop.__rmCompactObserver&&typeof ResizeObserver==='function'){
    pop.__rmCompactObserver=new ResizeObserver(function(){if(layer._popup===pop&&pop.isConnected)requestAnimationFrame(function(){if(layer._popup===pop)layer._positionPopup(pop,0,0);});});
    pop.__rmCompactObserver.observe(pop);
   }
  };
  layer._closePopup=function(){if(this._popup&&this._popup.__rmCompactObserver){this._popup.__rmCompactObserver.disconnect();this._popup.__rmCompactObserver=null;}if(this._camera&&this._camera.clearViewOffset)this._camera.clearViewOffset();return close.apply(this,arguments);};
  return layer;
 }
 ['moon','mars'].forEach(function(kind){
  var name='rmInit_'+kind+'_globe',original=window[name];
  if(typeof original==='function')window[name]=function(){return patch(original.apply(this,arguments),kind);};
  patch(window['layer_'+kind+'_globe'],kind);
 });
})();
/* Keep globe detail navigation in the active projection, after the current click ends. */
(function(){
 var original=window.rmSpacePopupNav;
 if(typeof original!=='function')return;
 window.rmSpacePopupNav=function(kind,id,direction){
  var globe=window['layer_'+kind+'_globe'];
  if((kind!=='moon'&&kind!=='mars')||!globe||typeof map==='undefined'||!map.hasLayer(globe))return original.apply(this,arguments);
  var features=[],seen={};
  (globe._markers||[]).forEach(function(marker){var f=marker.__rmFeature;if(!f)return;var key=globe._featureId(f);if(!seen[key]){seen[key]=true;features.push(f);}});
  if(kind==='moon')features.sort(function(a,b){return new Date(a.properties.date)-new Date(b.properties.date);});
  var index=features.findIndex(function(f){return globe._featureId(f)===String(id);});
  if(index<0||!features.length)return;
  var next=features[(index+(direction<0?-1:1)+features.length)%features.length];
  setTimeout(function(){globe.openFeaturePopupById(globe._featureId(next));},0);
 };
})();


