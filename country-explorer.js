(function () {
  "use strict";

  function detailsFor(country) {
    var code = String((country && country.code2) || "").trim().toUpperCase();
    if (!country || String(country.type || "").toLowerCase() !== "country" || code !== "AT") return null;
    return window.rmCountryWikidata && window.rmCountryWikidata.AT ? window.rmCountryWikidata.AT : null;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[character];
    });
  }

  function focusAttributes(place) {
    if (!place || !isFinite(Number(place.lat)) || !isFinite(Number(place.lng))) return "";
    return (
      ' data-rm-country-focus="1" data-lat="' +
      escapeHtml(place.lat) +
      '" data-lng="' +
      escapeHtml(place.lng) +
      '" data-zoom="' +
      escapeHtml(place.zoom || 6) +
      '"'
    );
  }

  window.rmCountryExplorerSummaryHtml = function (country) {
    var data = detailsFor(country);
    if (!data) return "";
    var summary = data.summary;
    var high = data.geography[0];
    return (
      '<div class="rm-country-summary">' +
      '<div class="rm-country-summary-row"><span class="rm-country-summary-icon" aria-hidden="true">文</span><span>' +
      escapeHtml(summary.languageCurrency) +
      "</span></div>" +
      '<button type="button" class="rm-country-summary-row"' +
      focusAttributes(high) +
      ' aria-label="Show Großglockner on the map"><span class="rm-country-summary-icon" aria-hidden="true">▲</span><span>' +
      escapeHtml(summary.highestPoint) +
      '</span><span class="rm-country-summary-icon" aria-hidden="true">⌖</span></button>' +
      '<div class="rm-country-summary-row"><span class="rm-country-summary-icon" aria-hidden="true">◷</span><span>' +
      escapeHtml(summary.timezone) +
      "</span></div>" +
      '<hr class="rm-country-summary-divider">' +
      '<div class="rm-country-summary-counts">' +
      escapeHtml(summary.neighbors) +
      " bordering countries · " +
      escapeHtml(summary.federalStates) +
      " federal states</div>" +
      '<div class="rm-country-membership-chips" aria-label="Memberships">' +
      summary.memberships
        .map(function (membership) {
          return '<span class="rm-country-membership-chip">' + escapeHtml(membership) + "</span>";
        })
        .join("") +
      "</div></div>"
    );
  };

  function geographyMarkup(items) {
    return items
      .map(function (place) {
        var name = place.name ? escapeHtml(place.name) : escapeHtml(place.value);
        var value = place.name ? escapeHtml(place.value) : "";
        return (
          '<button type="button" class="rm-country-explorer-place"' +
          focusAttributes(place) +
          ' aria-label="Show ' +
          escapeHtml(place.label + (place.name ? " · " + place.name : "")) +
          ' on the map"><span class="rm-country-explorer-place-label">' +
          escapeHtml(place.label) +
          '</span><span class="rm-country-explorer-place-value">' +
          name +
          (value ? " · " + value : "") +
          '<span class="rm-country-explorer-map-icon" aria-hidden="true">⌖</span></span></button>'
        );
      })
      .join("");
  }

  function factsMarkup(items) {
    return items
      .map(function (fact) {
        return (
          '<div class="rm-country-explorer-fact"><span class="rm-country-explorer-fact-label">' +
          escapeHtml(fact.label) +
          '</span><span class="rm-country-explorer-fact-value">' +
          escapeHtml(fact.value) +
          "</span></div>"
        );
      })
      .join("");
  }

  function historyMarkup(items) {
    return items
      .map(function (event) {
        return (
          '<div class="rm-country-history-item"><span class="rm-country-history-year">' +
          escapeHtml(event.year) +
          '</span><span>' +
          escapeHtml(event.label) +
          "</span></div>"
        );
      })
      .join("");
  }

  window.rmCountryExplorerHtml = function (country) {
    var data = detailsFor(country);
    if (!data) return "";
    return (
      '<section class="rm-country-explorer" data-country-id="AT">' +
      '<button type="button" class="rm-country-explorer-toggle" data-rm-country-explorer-toggle="1" aria-expanded="false" aria-controls="rm-country-explorer-at">' +
      "<span>Explore country</span><span class=\"rm-country-explorer-chevron\" aria-hidden=\"true\">⌄</span></button>" +
      '<div class="rm-country-explorer-content" id="rm-country-explorer-at" hidden>' +
      '<div class="rm-country-explorer-tabs" role="tablist" aria-label="Explore Austria">' +
      '<button type="button" class="rm-country-explorer-tab" role="tab" id="rm-country-tab-geography" aria-controls="rm-country-panel-geography" aria-selected="true" tabindex="0" data-rm-country-tab="geography">Geography</button>' +
      '<button type="button" class="rm-country-explorer-tab" role="tab" id="rm-country-tab-facts" aria-controls="rm-country-panel-facts" aria-selected="false" tabindex="-1" data-rm-country-tab="facts">Facts</button>' +
      '<button type="button" class="rm-country-explorer-tab" role="tab" id="rm-country-tab-history" aria-controls="rm-country-panel-history" aria-selected="false" tabindex="-1" data-rm-country-tab="history">History</button></div>' +
      '<div class="rm-country-explorer-panel" role="tabpanel" id="rm-country-panel-geography" aria-labelledby="rm-country-tab-geography">' +
      geographyMarkup(data.geography) +
      '</div><div class="rm-country-explorer-panel" role="tabpanel" id="rm-country-panel-facts" aria-labelledby="rm-country-tab-facts" hidden>' +
      factsMarkup(data.facts) +
      '</div><div class="rm-country-explorer-panel" role="tabpanel" id="rm-country-panel-history" aria-labelledby="rm-country-tab-history" hidden>' +
      historyMarkup(data.history) +
      '</div><div class="rm-country-explorer-source">Data from <a href="' +
      escapeHtml(data.source) +
      '" target="_blank" rel="noopener noreferrer">Wikidata ' +
      escapeHtml(data.wikidata) +
      "</a> · Retrieved " +
      escapeHtml(data.retrieved) +
      "</div></div></section>"
    );
  };

  function focusCountryPoint(button) {
    var lat = Number(button.getAttribute("data-lat"));
    var lng = Number(button.getAttribute("data-lng"));
    var zoom = Number(button.getAttribute("data-zoom")) || 6;
    if (!isFinite(lat) || !isFinite(lng)) return;

    var viewIds = [];
    try {
      viewIds = String(new URLSearchParams(window.location.search || "").get("v") || "").split("-");
    } catch (_eViewIds) {}

    if (viewIds.indexOf("1") !== -1) {
      var globe = window.layer_countries_globe;
      if (globe && typeof globe.setViewLatLng === "function") {
        globe.setViewLatLng(lat, lng, zoom, true);
        return;
      }
    }

    if (window.map && typeof window.map.setView === "function") {
      window.map.setView([lat, lng], zoom, { animate: false });
    }
  }

  function onExplorerClick(event) {
    var target = event.target && event.target.closest ? event.target : null;
    if (!target) return;

    var toggle = target.closest("[data-rm-country-explorer-toggle]");
    if (toggle) {
      var content = document.getElementById(toggle.getAttribute("aria-controls"));
      if (!content) return;
      event.preventDefault();
      event.stopPropagation();
      var expanded = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", expanded ? "false" : "true");
      content.hidden = expanded;
      return;
    }

    var tab = target.closest("[data-rm-country-tab]");
    if (tab) {
      var root = tab.closest(".rm-country-explorer");
      if (!root) return;
      event.preventDefault();
      event.stopPropagation();
      root.querySelectorAll("[role=tab]").forEach(function (button) {
        var selected = button === tab;
        button.setAttribute("aria-selected", selected ? "true" : "false");
        button.setAttribute("tabindex", selected ? "0" : "-1");
      });
      root.querySelectorAll("[role=tabpanel]").forEach(function (panel) {
        panel.hidden = panel.id !== tab.getAttribute("aria-controls");
      });
      return;
    }

    var focus = target.closest("[data-rm-country-focus]");
    if (focus) {
      event.preventDefault();
      event.stopPropagation();
      focusCountryPoint(focus);
    }
  }

  if (!window.__rmCountryExplorerClickBound && document && document.addEventListener) {
    window.__rmCountryExplorerClickBound = true;
    document.addEventListener("click", onExplorerClick, true);
  }
})();
