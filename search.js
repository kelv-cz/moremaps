(function () {
  "use strict";

  if (window.__rmSearchControlInstalled) return;
  window.__rmSearchControlInstalled = true;

  var MIN_CHARS = 1;
  var MAX_RESULTS = 12;
  var INDEX_URL = "data/search-index.js?v=20261020-universe-seven-1";
  var QUERY_STORAGE_KEY = "rm_search_query_v1";
  var FIELD = {
    name: 0,
    route: 1,
    slug: 2,
    map: 3,
    kind: 4,
    detail: 5,
    lat: 6,
    lng: 7,
    layer: 8,
    zoom: 9,
    aliases: 10,
  };
  var prepared = null;
  var loading = null;
  var matches = [];
  var activeIndex = -1;

  function normalize(value) {
    var text = String(value == null ? "" : value).toLowerCase();
    try {
      text = text.normalize("NFKD");
    } catch (_e) {}
    return text
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[\u2010-\u2015\u2212]/g, "-")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/^\s+|\s+$/g, "")
      .replace(/\s+/g, " ");
  }

  function words(value) {
    var text = normalize(value);
    return text ? text.split(" ") : [];
  }

  function readRememberedQuery() {
    try {
      return String(sessionStorage.getItem(QUERY_STORAGE_KEY) || "");
    } catch (_e) {}
    return "";
  }

  function rememberQuery(value) {
    value = String(value || "").trim();
    try {
      if (value) sessionStorage.setItem(QUERY_STORAGE_KEY, value);
      else sessionStorage.removeItem(QUERY_STORAGE_KEY);
    } catch (_e) {}
  }

  function editDistanceAtMostOne(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0;
    var j = 0;
    var edits = 0;
    while (i < a.length && j < b.length) {
      if (a.charAt(i) === b.charAt(j)) {
        i++;
        j++;
        continue;
      }
      edits++;
      if (edits > 1) return false;
      if (a.length > b.length) i++;
      else if (b.length > a.length) j++;
      else {
        i++;
        j++;
      }
    }
    if (i < a.length || j < b.length) edits++;
    return edits <= 1;
  }

  function tokenMatches(entry, token) {
    if (entry.haystack.indexOf(token) !== -1) return true;
    if (token.length < 5) return false;
    for (var i = 0; i < entry.words.length; i++) {
      if (editDistanceAtMostOne(entry.words[i], token)) return true;
    }
    return false;
  }

  function score(entry, query, tokens) {
    for (var i = 0; i < tokens.length; i++) {
      if (!tokenMatches(entry, tokens[i])) return null;
    }
    var name = entry.nameNorm;
    var rest = entry.restNorm;
    var value = 90;
    if (name === query) value = 0;
    else if (name.indexOf(query) === 0) value = 8;
    else if ((" " + name).indexOf(" " + query) !== -1) value = 16;
    else if (name.indexOf(query) !== -1) value = 24;
    else if (rest.indexOf(query) === 0 || (" " + rest).indexOf(" " + query) !== -1) value = 38;
    else if (rest.indexOf(query) !== -1) value = 50;
    else value = 70;
    for (var j = 0; j < tokens.length; j++) {
      if (name.indexOf(tokens[j]) === 0) value -= 3;
      else if ((" " + name).indexOf(" " + tokens[j]) !== -1) value -= 1;
    }
    return value + Math.min(5, name.length / 100);
  }

  function resultMeta(item) {
    var mapName = String(item[FIELD.map] || "");
    var kind = String(item[FIELD.kind] || "");
    var detail = String(item[FIELD.detail] || "");
    var menuSection = {
      Country: "Countries",
      EEZ: "Territories",
      Capital: "Capitals",
      "Tectonic plate": "Tectonic Plates",
      "Moon mission": "Missions",
      "Mars mission": "Missions",
      "Solar object": "",
      Star: "",
      "Milky Way object": "",
      Galaxy: "",
      "Large-scale structure": "",
      "Universe structure": "",
    }[kind];
    if (menuSection == null) menuSection = kind;
    if (kind === "EEZ") detail = "";
    var seen = {};
    return [mapName, menuSection, detail]
      .filter(function (value) {
        var key = normalize(value);
        if (!key || seen[key]) return false;
        seen[key] = true;
        return true;
      })
      .join(" · ");
  }

  function prepareIndex(extra) {
    var payload = window.RM_SEARCH_INDEX;
    if (!payload || !Array.isArray(payload.items)) throw new Error("Invalid More Maps search index");
    prepared = payload.items.concat(extra || [])
      .filter(function (item) {
        var name = normalize(item[FIELD.name]);
        return normalize(item[FIELD.kind]) !== "volcano" && name.indexOf("overlapping") !== 0;
      })
      .map(function (item) {
      var nameNorm = normalize(item[FIELD.name]);
      var restNorm = normalize(
        [item[FIELD.map], item[FIELD.kind], item[FIELD.detail], item[FIELD.aliases]].filter(Boolean).join(" "),
      );
      var haystack = (nameNorm + " " + restNorm).replace(/^\s+|\s+$/g, "");
      return {
        item: item,
        nameNorm: nameNorm,
        restNorm: restNorm,
        haystack: haystack,
        words: haystack ? haystack.split(" ") : [],
      };
      });
    return prepared;
  }

  function loadIndex() {
    if (prepared) return Promise.resolve(prepared);
    if (loading) return loading;
    var base = window.RM_SEARCH_INDEX ? Promise.resolve() : new Promise(function(resolve,reject){
      var script=document.createElement("script");script.src=INDEX_URL;script.async=true;script.onload=resolve;script.onerror=function(){reject(new Error("Search index unavailable"));};document.head.appendChild(script);
    });
    var probes=fetch("/data/solar-satellites.json",{cache:"no-cache"}).then(function(r){if(!r.ok)throw Error("HTTP "+r.status);return r.json();}).then(function(d){
      if(d.version!==1||!Array.isArray(d.objects))throw Error("Invalid spacecraft catalog");
      return d.objects.filter(function(o){return /^spacecraft-[a-z0-9-]+$/.test(o.id)&&Array.isArray(o.position_au)&&o.position_au.length===3&&o.position_au.every(Number.isFinite)&&typeof o.epoch==="string";}).map(function(o){
        var aliases={"spacecraft-ace":"Advanced Composition Explorer","spacecraft-aditya-l1":"Aditya Aditya L1 AdityaL1 Aditia","spacecraft-james-webb-space-telescope":"JWST Webb","spacecraft-bepicolombo-mpo":"MPO Mercury Planetary Orbiter","spacecraft-bepicolombo-mio":"Mio MMO Mercury Magnetospheric Orbiter"}[o.id]||"";
        return [o.name,"solar",o.id,"Solar System","Spacecraft",o.region,null,null,"56",null,aliases];
      });
    }).catch(function(){return null;});
    loading=Promise.all([base,probes]).then(function(v){var result=prepareIndex(v[1]||[]);if(v[1]===null)prepared=null;return result;}).finally(function(){loading=null;});
    return loading;
  }

  var control = document.createElement("section");
  control.className = "rm-search-control mm-control";
  control.setAttribute("role", "search");

  var form = document.createElement("form");
  form.className = "rm-search-form";
  form.setAttribute("novalidate", "novalidate");

  var input = document.createElement("input");
  input.className = "rm-search-input";
  input.type = "text";
  input.inputMode = "search";
  input.enterKeyHint = "search";
  input.placeholder = "Search More Maps";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Search More Maps");
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "false");
  input.setAttribute("aria-controls", "rm-search-results");
  input.value = readRememberedQuery();

  var submit = document.createElement("button");
  submit.className = "rm-search-submit";
  submit.type = "submit";
  submit.setAttribute("aria-label", "Search");
  submit.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"></circle><path d="m15.5 15.5 4.2 4.2"></path></svg>';

  var mobileToggle = document.createElement("button");
  mobileToggle.className = "rm-search-mobile-toggle";
  mobileToggle.type = "button";
  mobileToggle.setAttribute("aria-label", "Open search");
  mobileToggle.setAttribute("aria-expanded", "false");
  mobileToggle.innerHTML = submit.innerHTML;

  var panel = document.createElement("div");
  panel.className = "rm-search-panel";
  panel.hidden = true;

  var status = document.createElement("div");
  status.className = "rm-search-status";
  status.setAttribute("aria-live", "polite");

  var list = document.createElement("ul");
  list.className = "rm-search-results";
  list.id = "rm-search-results";
  list.setAttribute("role", "listbox");

  var help = document.createElement("div");
  help.className = "rm-search-help";
  help.textContent = "↑↓ navigate   Enter open   Esc close";

  form.appendChild(input);
  form.appendChild(submit);
  panel.appendChild(status);
  panel.appendChild(list);
  panel.appendChild(help);
  control.appendChild(mobileToggle);
  control.appendChild(form);
  control.appendChild(panel);
  document.body.appendChild(control);

  try {
    if (window.RMCore && RMCore.DomEvent) {
      RMCore.DomEvent.disableClickPropagation(control);
      RMCore.DomEvent.disableScrollPropagation(control);
    }
  } catch (_e) {}



  function setCompactSearchOpen(open) {
    var on = !!open;
    control.classList.toggle("is-mobile-open", on);
    mobileToggle.setAttribute("aria-expanded", on ? "true" : "false");
    mobileToggle.setAttribute("aria-label", on ? "Close search" : "Open search");
    if (on) setTimeout(function () { input.focus(); }, 0);
    else closePanel();
  }

  function openPanel() {
    panel.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function closePanel() {
    panel.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeIndex = -1;
  }

  function clearList() {
    while (list.firstChild) list.removeChild(list.firstChild);
  }

  function glyph(route) {
    if (route === "earth") return "◎";
    if (route === "moon") return "◔";
    if (route === "mars") return "●";
    if (route === "solar") return "☼";
    if (route === "stars") return "✦";
    if (route === "milkyway") return "◉";
    if (route === "local-group") return "✧";
    if (route === "laniakea") return "⌘";
    return "◌";
  }

  function appendHighlighted(parent, value, rawQuery) {
    var text = String(value || "");
    var needle = String(rawQuery || "").trim();
    var at = needle ? text.toLowerCase().indexOf(needle.toLowerCase()) : -1;
    if (at < 0) {
      parent.textContent = text;
      return;
    }
    parent.appendChild(document.createTextNode(text.slice(0, at)));
    var mark = document.createElement("mark");
    mark.textContent = text.slice(at, at + needle.length);
    parent.appendChild(mark);
    parent.appendChild(document.createTextNode(text.slice(at + needle.length)));
  }

  function render(rawQuery, total) {
    clearList();
    activeIndex = matches.length ? 0 : -1;
    if (!matches.length) {
      status.textContent = "No matches across More Maps";
      var empty = document.createElement("li");
      empty.className = "rm-search-empty";
      empty.textContent = "Try another name or a more general spelling.";
      list.appendChild(empty);
      openPanel();
      return;
    }
    status.textContent = total > matches.length ? matches.length + " of " + total + " matches" : total + (total === 1 ? " match" : " matches");
    matches.forEach(function (entry, index) {
      var item = entry.item;
      var row = document.createElement("li");
      row.className = "rm-search-result";
      row.setAttribute("role", "presentation");

      var button = document.createElement("button");
      button.type = "button";
      button.className = "rm-search-result-button" + (index === activeIndex ? " is-active" : "");
      button.id = "rm-search-option-" + index;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", index === activeIndex ? "true" : "false");
      button.setAttribute("data-route", item[FIELD.route]);

      var icon = document.createElement("span");
      icon.className = "rm-search-result-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = glyph(item[FIELD.route]);

      var copy = document.createElement("span");
      copy.className = "rm-search-result-copy";
      var name = document.createElement("span");
      name.className = "rm-search-result-name";
      appendHighlighted(name, item[FIELD.name], rawQuery);
      var meta = document.createElement("span");
      meta.className = "rm-search-result-meta";
      meta.textContent = resultMeta(item);
      copy.appendChild(name);
      copy.appendChild(meta);

      button.appendChild(icon);
      button.appendChild(copy);
      button.addEventListener("mouseenter", function () {
        setActive(index, false);
      });
      button.addEventListener("click", function () {
        openResult(index);
      });
      row.appendChild(button);
      list.appendChild(row);
    });
    setActive(activeIndex, false);
    openPanel();
  }

  function setActive(index, scroll) {
    if (!matches.length) {
      activeIndex = -1;
      return;
    }
    if (index < 0) index = matches.length - 1;
    if (index >= matches.length) index = 0;
    activeIndex = index;
    var buttons = list.querySelectorAll(".rm-search-result-button");
    for (var i = 0; i < buttons.length; i++) {
      var on = i === activeIndex;
      buttons[i].classList.toggle("is-active", on);
      buttons[i].setAttribute("aria-selected", on ? "true" : "false");
    }
    if (buttons[activeIndex]) {
      input.setAttribute("aria-activedescendant", buttons[activeIndex].id);
      if (scroll && buttons[activeIndex].scrollIntoView) buttons[activeIndex].scrollIntoView({ block: "nearest" });
    }
  }

  function runSearch(rawQuery) {
    var query = normalize(rawQuery);
    if (query.length < MIN_CHARS) {
      matches = [];
      closePanel();
      return;
    }
    openPanel();
    status.textContent = "Searching all maps…";
    clearList();
    loadIndex()
      .then(function (index) {
        if (normalize(input.value) !== query) return;
        var tokens = words(query);
        var scored = [];
        for (var i = 0; i < index.length; i++) {
          var value = score(index[i], query, tokens);
          if (value != null) scored.push({ entry: index[i], score: value });
        }
        scored.sort(function (a, b) {
          return a.score - b.score || String(a.entry.item[FIELD.name]).localeCompare(String(b.entry.item[FIELD.name]));
        });
        matches = scored.slice(0, MAX_RESULTS).map(function (hit) {
          return hit.entry;
        });
        render(rawQuery, scored.length);
      })
      .catch(function () {
        if (normalize(input.value) !== query) return;
        matches = [];
        clearList();
        status.textContent = "Search is temporarily unavailable";
        var item = document.createElement("li");
        item.className = "rm-search-empty";
        item.textContent = "Please try again.";
        list.appendChild(item);
        openPanel();
      });
  }

  function currentEarthBaseId() {
    var allowed = { "31": 1, "32": 1, "33": 1, "34": 1, "35": 1, "36": 1 };
    try {
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      for (var i = 0; i < ids.length; i++) if (allowed[ids[i]]) return ids[i];
    } catch (_e0) {}
    var key = "";
    try {
      key = String(localStorage.getItem("rm_earth_base_v2") || localStorage.getItem("rm_countries_bg_v1") || "");
    } catch (_e1) {}
    return { physical: "31", photo: "32", osm: "33", night: "34", dark: "35", blank: "36" }[key] || "36";
  }

  function resultUrl(item) {
    var route = String(item[FIELD.route] || "earth");
    var slug = String(item[FIELD.slug] || "");
    var path = "/" + route + (slug ? "/" + encodeURIComponent(slug) : "");
    var params = new URLSearchParams();
    var rawLat = item[FIELD.lat];
    var rawLng = item[FIELD.lng];
    var lat = Number(rawLat);
    var lng = Number(rawLng);
    var zoom = Number(item[FIELD.zoom]);
    if (rawLat != null && rawLng != null && isFinite(lat) && isFinite(lng)) {
      params.set("z", String(zoom > 0 ? Math.round(zoom) : 5));
      params.set("lat", lat.toFixed(6).replace(/\.?0+$/, ""));
      params.set("lng", lng.toFixed(6).replace(/\.?0+$/, ""));
    }
    if (route === "earth" && item[FIELD.layer]) params.set("v", currentEarthBaseId() + "-" + item[FIELD.layer]);
    if (route === "solar" && item[FIELD.layer] === "56") { var keep3d=location.pathname.split("/")[1]==="solar"&&String(new URLSearchParams(location.search).get("v")||"").split("-").includes("2");params.set("v",keep3d?"2-56":"56"); }
    var query = params.toString();
    return path + (query ? "?" + query : "");
  }

  function openResult(index) {
    if (index < 0 || !matches[index]) return;
    var item = matches[index].item;
    var selectedName = String(item[FIELD.name] || input.value);
    input.value = selectedName;
    rememberQuery(selectedName);
    closePanel();
    var url = resultUrl(item);
    openInPlace(item).then(function (ok) {
      if (!ok) location.assign(url);
      else if (window.rmFocusDetail) window.rmFocusDetail();
    });
  }

  /* An object on the open map needs no new page. It opens as the Previous and
     Next buttons do. Anything unusual returns false and loads the page. */
  var EARTH_LAYERS = {
    37: { box: ".rm-countries-base-cb", data: "json_countries" },
    3: { box: ".rm-countries-eez-cb", data: "json_eez" },
    4: { box: ".rm-countries-capitals-cb", data: "json_cities" },
  };

  function until(test, limit) {
    return new Promise(function (resolve) {
      var end = performance.now() + limit;
      (function look() {
        var value = null;
        try { value = test(); } catch (_e) {}
        if (value || performance.now() > end) resolve(value || null);
        else setTimeout(look, 50);
      })();
    });
  }

  function featureFor(item, features) {
    var slug = normalize(item[FIELD.slug]);
    var name = normalize(item[FIELD.name]);
    var byName = null;
    for (var i = 0; i < (features || []).length; i++) {
      var p = features[i] && features[i].properties;
      if (!p) continue;
      if (slug && normalize(p.id) === slug) return features[i];
      if (!byName && normalize(p.name) === name) byName = features[i];
    }
    return byName;
  }

  function openedDetail(name) {
    var wanted = normalize(name);
    return Array.prototype.some.call(document.querySelectorAll(".rm-countries-globe-popup,.mm-popup"), function (panel) {
      if (!panel.getClientRects().length) return false;
      var title = panel.querySelector(".pop-title,.rm-pop-head,h2,h3,b");
      var text = title && normalize(title.textContent);
      return !!text && (text.indexOf(wanted) !== -1 || wanted.indexOf(text) !== -1);
    });
  }

  // A layer is created when it is first switched on, some time after its box.
  function earthLayerShown(id, flat) {
    var on = function (name) { return !!(window[name] && window.map.hasLayer(window[name])); };
    if (!flat) {
      var globe = id === "3" ? window.layer_eez_globe : window.layer_countries_globe;
      return !!(globe && globe._container && !!globe._capitalsVisible === (id === "4") && !globe._iconMode);
    }
    if (id === "3") return on("layer_eez_map");
    if (id === "4") return on("layer_capitals") && !on("layer_eez_map");
    return !["layer_eez_map", "layer_capitals", "layer_centroids_map", "layer_coaty_1"].some(on);
  }

  async function openInPlace(item) {
    try {
      var route = String(item[FIELD.route] || "");
      var now = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
      var nav = window.rmObjectNavigation;
      if (!now || !nav || now.key !== route || !item[FIELD.slug] || /^spacecraft-/.test(item[FIELD.slug])) return false;
      var flat = now.projection === "2d";
      var short = route === "local-group" ? "localgroup" : route;
      var layer = null;
      if (route === "earth") {
        layer = EARTH_LAYERS[item[FIELD.layer]];
        if (!layer) return false;
        var box = document.querySelector(layer.box);
        if (!box) return false;
        if (!box.checked) {
          // An open detail of the previous layer would keep its own list.
          if (window.rmCloseAllPopups) window.rmCloseAllPopups();
          box.click();
        }
        var id = String(item[FIELD.layer]);
        var ready = await until(function () {
          var data = window[layer.data];
          return document.querySelector(layer.box).checked && data && data.features && data.features.length > 1 &&
            window.RMRouteIdentity.activeLayer(id) && earthLayerShown(id, flat);
        }, 5000);
        if (!ready) return false;
      }
      var source = window[layer ? layer.data : route === "solar" ? "json_planet" : "json_" + short];
      var feature = featureFor(item, source && source.features);
      if (!feature) return false;
      // Keep the present view one step back in the browser history.
      history.pushState(history.state, "", location.href);
      var scene = flat && window["layer_" + short + "_2d"];
      var zoom = Number(item[FIELD.zoom]);
      if (scene && item[FIELD.kind] !== "Country" && item[FIELD.kind] !== "EEZ" && zoom > scene._flatZoom) scene._flatZoom = zoom;
      var p = feature.properties;
      var pick = window.rmCountriesNavData && window.rmCountriesNavData.pickId;
      var ids = [p.id, route === "earth" && pick && pick(p), item[FIELD.slug]].filter(Boolean);
      if (scene && route === "earth") scene._earthKind = null;
      var cityOnGlobe = !flat && item[FIELD.kind] === "Capital";
      for (var i = 0; i < ids.length; i++) {
        if (cityOnGlobe) window.rmOpenEarthGlobeDetail("city-" + String(ids[i]).replace(/^city-/, ""));
        else nav.route(route === "earth" ? "countries" : route, String(ids[i]), 0);
        if (await until(function () { return openedDetail(item[FIELD.name]); }, i + 1 < ids.length ? 350 : 1200)) {
          input.blur();
          setCompactSearchOpen(false);
          return true;
        }
      }
    } catch (error) { console.warn("Search opens a new page", error); }
    return false;
  }

  mobileToggle.addEventListener("click", function () {
    setCompactSearchOpen(!control.classList.contains("is-mobile-open"));
  });



  input.addEventListener("input", function () {
    rememberQuery(input.value);
    runSearch(input.value);
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "ArrowDown" && matches.length) {
      event.preventDefault();
      setActive(activeIndex + 1, true);
    } else if (event.key === "ArrowUp" && matches.length) {
      event.preventDefault();
      setActive(activeIndex - 1, true);
    } else if (event.key === "Enter" && !panel.hidden && activeIndex >= 0) {
      event.preventDefault();
      openResult(activeIndex);
    } else if (event.key === "Escape") {
      closePanel();
      setCompactSearchOpen(false);
    }
  });

  input.addEventListener("focus", function () {
    if (normalize(input.value).length >= MIN_CHARS) runSearch(input.value);
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (normalize(input.value).length < MIN_CHARS) {
      input.focus();
      return;
    }
    if (!panel.hidden && activeIndex >= 0) openResult(activeIndex);
    else runSearch(input.value);
  });

  document.addEventListener("pointerdown", function (event) {
    if (!control.contains(event.target)) {
      closePanel();
      setCompactSearchOpen(false);
    }
  }, true);
})();
