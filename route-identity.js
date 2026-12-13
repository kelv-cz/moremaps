/* One canonical parser for map/projection identity. Loaded before bootstrap and router. */
(function (window) {
  "use strict";
  var PATHS = Object.freeze({ earth:true, moon:true, mars:true, solar:true, stars:true, milkyway:true, "local-group":true, laniakea:true, universe:true });
  var EARTH_ALIASES = Object.freeze({ countries:true, flags:true, coats:true, eez:true });
  function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function ids(value){return Array.from(new Set(String(value||"").split("-").map(function(id){return id.trim();}).filter(Boolean)));}
  function hasLayer(value,id){return ids(value).includes(String(id));}
  function setLayer(params,id,on){id=String(id);var values=ids(params.get("v")).filter(function(v){return v!==id;});if(on)id==="2"?values.unshift(id):values.push(id);if(values.length)params.set("v",values.join("-"));else params.delete("v");return params;}
  function activeLayer(id){return hasLayer(new URLSearchParams(window.location.search).get("v"),id);}
  function writeLayer(id,on){var url=new URL(window.location.href);setLayer(url.searchParams,id,on);window.rmMapViewStateIsolation?.setPendingLayer?.(resolve(url)?.key,id,on);window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
  function resolve(input) {
    var url;
    try { url = input instanceof URL ? input : new URL(String(input || window.location.href), window.location.href); }
    catch (_) { return null; }
    var parts = String(url.pathname || "/").replace(/^\/cz(?=\/|$)/,"").split("/").filter(Boolean), segment = parts[0] || "earth";
    var key = hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "";
    if (!key) return null;
    var q = url.searchParams, mode = "2d", values = ids(q.get("v"));
    if (key === "earth") { if (values.indexOf("1") !== -1 || values.indexOf("8") !== -1) mode = "3d"; }
    else if (key === "moon" || key === "mars") { if (q.get("g") === "1") mode = "3d"; }
    else if (hasLayer(q.get("v"),"2")) mode = "3d";
    return { key:key, mode:mode, projection:mode, id:key+":"+mode, slug:parts[1] || "" };
  }
  function parsePath(pathname) {
    var p = String(pathname || "/").replace(/^\/cz(?=\/|$)/,"").replace(/\/+$/, "") || "/", parts=p.split("/").filter(Boolean), segment=parts[0] || "earth";
    var key=hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "earth";
    return { key:key, slug:parts[1] || "" };
  }
  // Object selection is a route, not a camera or a layer toggle.
  function detailSlug(key) {
    var route=resolve(window.location.href);
    if(!route&&key==="milkyway"){
      route=resolve(window.location.href.replace("/milky-way/","/milkyway/"));
    }
    if(!route||route.key!==key||!route.slug)return "";
    try{return decodeURIComponent(route.slug);}catch(_){return "";}
  }
  function writeDetail(key,slug,params,options){
    options=options||{};
    if(!hasOwn(PATHS,key))return false;
    var current=window.location, q=new URLSearchParams(params==null?current.search:params);
    if(options.close){
      ["lb","lbf","lbc"].forEach(function(k){q.delete(k);});
    }
    var prefix=/^\/cz(?:\/|$)/.test(current.pathname)?"/cz":"";
    var path=options.keepPath?current.pathname:prefix+"/"+key+(slug?"/"+encodeURIComponent(slug):"");
    var qs=typeof window.rmQsWithLb==="function"?window.rmQsWithLb(q):q.toString();
    var next=path+(qs?"?"+qs:"")+(current.hash||"");
    if(next===current.pathname+current.search+(current.hash||""))return false;
    if(options.replace||current.pathname===path)window.history.replaceState(window.history.state,"",next);
    else window.history.pushState(null,"",next);
    return true;
  }
  function writeDetailParam(key,value,options){
    options=options||{};
    var route=resolve(window.location.href);
    if(!route)return false;
    var q=new URLSearchParams(window.location.search);
    if(value==null||value===""){
      if(!q.has(key))return false;
      q.delete(key);
    }else q.set(key,String(value));
    return writeDetail(route.key,"",q,{keepPath:true,replace:true,close:value==null||value===""});
  }
  window.RMRouteIdentity=Object.freeze({ resolve:resolve, parsePath:parsePath, detailSlug:detailSlug, writeDetail:writeDetail, writeDetailParam:writeDetailParam, ids:ids, hasLayer:hasLayer, setLayer:setLayer, activeLayer:activeLayer, writeLayer:writeLayer, pathKeys:Object.freeze(Object.keys(PATHS)) });
})(window);


