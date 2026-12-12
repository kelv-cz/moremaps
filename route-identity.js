/* One canonical parser for map/projection identity. Loaded before bootstrap and router. */
(function (window) {
  "use strict";
  var PATHS = Object.freeze({ earth:true, moon:true, mars:true, solar:true, stars:true, milkyway:true, "local-group":true, laniakea:true, universe:true });
  var EARTH_ALIASES = Object.freeze({ countries:true, flags:true, coats:true, eez:true });
  function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function resolve(input) {
    var url;
    try { url = input instanceof URL ? input : new URL(String(input || window.location.href), window.location.href); }
    catch (_) { return null; }
    var parts = String(url.pathname || "/").replace(/^\/cz(?=\/|$)/,"").split("/").filter(Boolean), segment = parts[0] || "earth";
    var key = hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "";
    if (!key) return null;
    var q = url.searchParams, mode = "2d", values = String(q.get("v") || "").split("-");
    if (key === "earth") { if (values.indexOf("1") !== -1 || values.indexOf("8") !== -1) mode = "3d"; }
    else if (key === "moon" || key === "mars") { if (q.get("g") === "1") mode = "3d"; }
    else if (q.get("v") === "2") mode = "3d";
    return { key:key, mode:mode, projection:mode, id:key+":"+mode, slug:parts[1] || "" };
  }
  function parsePath(pathname) {
    var p = String(pathname || "/").replace(/^\/cz(?=\/|$)/,"").replace(/\/+$/, "") || "/", parts=p.split("/").filter(Boolean), segment=parts[0] || "earth";
    var key=hasOwn(EARTH_ALIASES, segment) ? "earth" : hasOwn(PATHS, segment) ? segment : "earth";
    return { key:key, slug:parts[1] || "" };
  }
  window.RMRouteIdentity=Object.freeze({ resolve:resolve, parsePath:parsePath, pathKeys:Object.freeze(Object.keys(PATHS)) });
})(window);


