(function () {
  "use strict";
  var blockId = "rm-mars-object-html";
  var imageRoot = "https://www.moremaps.org/images/space/thumbs/";
  var timer = null;

  function slug(value) {
    return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function currentSlug() {
    var match = location.pathname.match(/^\/mars\/([^/]+)\/?$/i);
    if (!match) return "";
    try { return slug(decodeURIComponent(match[1])); }
    catch (_) { return slug(match[1]); }
  }

  function featureSlug(feature) {
    var props = feature && feature.properties || {};
    if (typeof window.rmSlugForFeature === "function") {
      try {
        var resolved = window.rmSlugForFeature("mars", props);
        if (resolved) return slug(resolved);
      } catch (_) {}
    }
    return slug(props.id || props.slug || props.name || props.title || "").replace(/^mars-/, "");
  }

  function addLine(article, label, value) {
    if (value == null || String(value).trim() === "") return;
    var row = document.createElement("div");
    row.appendChild(document.createTextNode(label + ": " + value));
    article.appendChild(row);
  }

  function plainDescription(value) {
    var holder = document.createElement("div");
    holder.innerHTML = String(value || "");
    return (holder.textContent || holder.innerText || "").replace(/\s+/g, " ").trim();
  }

  function render() {
    clearTimeout(timer);
    var old = document.getElementById(blockId);
    if (old) old.remove();
    var wanted = currentSlug();
    if (!wanted) return;

    var features = window.json_mars && Array.isArray(window.json_mars.features) ? window.json_mars.features : null;
    if (!features || features.length === 0) {
      timer = setTimeout(render, 100);
      return;
    }
    var feature = features.find(function (item) { return featureSlug(item) === wanted; });
    if (!feature) return;

    var p = feature.properties || {};
    var article = document.createElement("article");
    article.id = blockId;
    article.className = "rm-mars-object-html";
    article.setAttribute("aria-label", String(p.name || p.title || "Mars object details"));

    var title = document.createElement("strong");
    title.textContent = String(p.name || p.title || "Mars object");
    article.appendChild(title);
    article.appendChild(document.createElement("br"));

    var date = String(p.date || "").trim();
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      var parsed = new Date(date + "T00:00:00Z");
      if (!isNaN(parsed.getTime())) date = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(parsed);
    }
    addLine(article, "Date", date);
    addLine(article, "Country", p.country);
    addLine(article, "Type", p.type);
    var description = plainDescription(p.desc);
    if (description) {
      var desc = document.createElement("div");
      desc.textContent = description;
      article.appendChild(desc);
    }
    var image = String(p.img || "").trim().split(/[\\/]/).pop();
    if (image && /^[a-z0-9._-]+$/i.test(image)) {
      var link = document.createElement("a");
      link.href = imageRoot + encodeURIComponent(image);
      link.textContent = "image";
      article.appendChild(link);
    }
    document.body.insertBefore(article, document.body.firstChild);
  }

  function scheduleRender() { clearTimeout(timer); timer = setTimeout(render, 0); }
  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    if (typeof original !== "function") return;
    history[name] = function () {
      var result = original.apply(this, arguments);
      scheduleRender();
      return result;
    };
  });
  window.addEventListener("popstate", scheduleRender);
  render();
})();
