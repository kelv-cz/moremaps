(function () {
  var SUPPORT_URL = "https://buymeacoffee.com/moremaps";
  function openSupport(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    window.open(SUPPORT_URL, "_blank", "noopener,noreferrer");
  }
  function getPanel() {
    return document.querySelector(".rm-support");
  }
  function buildPanel() {
    var panel = document.createElement("div");
    panel.className = "rm-support";
    panel.setAttribute("role", "complementary");
    panel.setAttribute("aria-label", "Buy me a coffee");
    panel.innerHTML =
      "" +
      '<a class="rm-support-link" href="' +
      SUPPORT_URL +
      '" target="_blank" rel="noopener noreferrer" title="Buy me a coffee" aria-label="Buy me a coffee">' +
      '<img class="rm-support-img" src="images/support/coffee-button.png" alt="Buy me a coffee">' +
      "</a>";
    try {
      if (typeof RMCore !== "undefined" && RMCore.DomEvent) {
        RMCore.DomEvent.disableClickPropagation(panel);
        RMCore.DomEvent.disableScrollPropagation(panel);
      }
    } catch (_e) {}
    var link = panel.querySelector(".rm-support-link");
    if (link) link.addEventListener("click", openSupport);
    return panel;
  }
  function ensureSupport() {
    try {
      var panel = getPanel();
      if (!panel) panel = buildPanel();
      if (panel.parentNode !== document.body) document.body.appendChild(panel);
    } catch (_e) {}
  }
  function handleRouteChange() {
    setTimeout(ensureSupport, 0);
    setTimeout(ensureSupport, 250);
  }
  function rmNormalizeLightboxUrlArg(url) {
    try {
      if (url == null) return url;
      var s = String(url);
      if (!s) return url;
      if (s.indexOf("lb=") === -1 && s.indexOf("lbf=") === -1 && s.indexOf("lbc=") === -1) return url;
      s = s.replace(/([?&])(lb|lbf|lbc)=(&|$)/g, "$1$2$3");
      s = s.replace(/\?&/, "?");
      s = s.replace(/&&+/g, "&");
      s = s.replace(/\?$/, "");
      s = s.replace(/&$/, "");
      return s;
    } catch (_e) {
      return url;
    }
  }
  function patchHistoryMethod(name) {
    var original = history[name];
    if (typeof original !== "function") return;
    history[name] = function () {
      try {
        if (arguments.length >= 3) arguments[2] = rmNormalizeLightboxUrlArg(arguments[2]);
      } catch (_eNorm) {}
      var result = original.apply(this, arguments);
      handleRouteChange();
      return result;
    };
  }
  patchHistoryMethod("pushState");
  patchHistoryMethod("replaceState");
  window.addEventListener("hashchange", handleRouteChange);
  window.addEventListener("popstate", handleRouteChange);
  window.addEventListener("resize", ensureSupport);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) ensureSupport();
  });
  setInterval(ensureSupport, 10000);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureSupport, { once: true });
  } else {
    ensureSupport();
  }
})();
