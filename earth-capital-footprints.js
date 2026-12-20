/* MoreMaps Capitals: actual GUB 2025 urban footprints, shared by flat/globe.
 * Geographic polygon data is loaded only when zoom reaches 8.
 * The existing city marker, tooltip, selection, popup and route remain owners.
 */
(function () {
  'use strict';
  var features = null, loading = false;
  var ns = 'http://www.w3.org/2000/svg';
  function polygons(g) { return g.type === 'Polygon' ? [g.coordinates] : g.coordinates; }
  function prepare(f) {
    var rings = polygons(f.geometry), b = [Infinity, Infinity, -Infinity, -Infinity];
    for (var p of rings) for (var r of p) for (var c of r) {
      b[0] = Math.min(b[0], c[0]); b[1] = Math.min(b[1], c[1]);
      b[2] = Math.max(b[2], c[0]); b[3] = Math.max(b[3], c[1]);
    }
    return { full: rings, coarse: polygons(f.coarse || f.geometry), overview: polygons(f.overview || f.geometry), bounds: b };
  }
  function install(collection) {
    features = new Map(collection.features.map(function (f) { return [String(f.properties.id), prepare(f)]; }));
    // Two capital points can belong to the same morphological agglomeration.
    // Paint it just once, but keep both names selectable; the secondary city
    // can still highlight the common footprint when its existing popup opens.
    (collection.shared_polygons || []).forEach(function (ids) {
      var owner = ids.find(function (id) { return /-rome$|-jerusalem$/.test(id); }) || ids[0];
      ids.forEach(function (id) { if (id !== owner && features.has(id)) features.get(id).secondary = true; });
    });
    // The existing flat view already invalidates its render on this event.
    window.dispatchEvent(new Event('rm-earth-globe-options'));
  }
  async function load() {
    if (features || loading) return;
    loading = true;
    try {
      // The deploy bundles the payload with its GUB attribution.
      var response = await fetch('/credits.html?v=20261220-gub-3');
      if (!response.ok) throw new Error('HTTP ' + response.status);
      var match = (await response.text()).match(/<script type="application\/octet-stream" id="capital-gub">([A-Za-z0-9+/=]+)<\/script>/);
      if (!match) throw new Error('GUB payload missing');
      var gzip = Uint8Array.from(atob(match[1]), function (c) { return c.charCodeAt(0); });
      var stream = new Blob([gzip]).stream().pipeThrough(new DecompressionStream('gzip'));
      install(await new Response(stream).json());
    } catch (e) {
      console.warn('Capital footprints unavailable', e);
      setTimeout(function () { loading = false; }, 30000);
    }
  }
  function state(marker, enabled) {
    if (!marker || Boolean(marker.__rmFootprintActive) === enabled) return;
    var svg = marker.querySelector('.rm-capital-vector-symbol');
    if (!svg) return;
    var label = marker.querySelector('.rm-city-label,.rm-countries-globe-capital-name');
    var path = marker.__rmFootprintPath;
    marker.__rmFootprintActive = enabled;
    if (enabled) {
      if (!path) {
        path = document.createElementNS(ns, 'path');
        path.setAttribute('class', 'rm-capital-footprint');
        path.setAttribute('fill-rule', 'evenodd');
        path.setAttribute('vector-effect', 'non-scaling-stroke');
        path.style.setProperty('pointer-events', 'visiblePainted', 'important');
        path.style.setProperty('cursor', 'pointer', 'important');
        svg.appendChild(path);
        marker.__rmFootprintPath = path;
      }
      marker.__rmFootprintPointer = [marker.style.getPropertyValue('pointer-events'), marker.style.getPropertyPriority('pointer-events')];
      marker.__rmFootprintLabelPointer = label ? [label.style.getPropertyValue('pointer-events'), label.style.getPropertyPriority('pointer-events')] : null;
      marker.style.setProperty('pointer-events', 'none', 'important');
      if (label) label.style.setProperty('pointer-events', 'auto', 'important');
      svg.style.setProperty('overflow', 'visible', 'important');
      marker.style.setProperty('overflow', 'visible', 'important');
      path.style.removeProperty('display');
    } else {
      var prev = marker.__rmFootprintPointer || ['', ''];
      if (prev[0]) marker.style.setProperty('pointer-events', prev[0], prev[1]); else marker.style.removeProperty('pointer-events');
      prev = marker.__rmFootprintLabelPointer || ['', ''];
      if (label) { if (prev[0]) label.style.setProperty('pointer-events', prev[0], prev[1]); else label.style.removeProperty('pointer-events'); }
      if (path) path.style.setProperty('display', 'none', 'important');
      marker.__rmFootprintFrame = null;
    }
    selection(marker, marker.__rmCapitalVisualSelected);
  }
  function selection(marker, selected) {
    var svg = marker && marker.querySelector('.rm-capital-vector-symbol');
    if (!svg) return;
    var active = marker.__rmFootprintActive === true;
    svg.querySelectorAll('.rm-capital-dot,.rm-capital-halo-outer,.rm-capital-halo-yellow').forEach(function (circle) {
      if (active) circle.style.setProperty('display', 'none', 'important');
      else circle.style.removeProperty('display');
    });
    var path = marker.__rmFootprintPath;
    if (!path || !active) return;
    path.setAttribute('fill', selected ? '#ffff00' : '#fff');
    path.setAttribute('fill-opacity', selected ? '.75' : '.66');
    path.setAttribute('stroke', '#26343d');
    path.setAttribute('stroke-width', selected ? '1.8' : '1.15');
    path.setAttribute('stroke-linejoin', 'round');
  }
  function draw(marker, feature, zoom, lodZoom, size, center, width, height, project, key, selectedState) {
    if (zoom < 8) { state(marker, false); return null; }
    if (!features) { load(); state(marker, false); return null; }
    var item = features.get(String(feature && feature.properties && feature.properties.id));
    if (!item) { state(marker, false); return null; }
    state(marker, true);
    if (!marker.__rmFootprintPath) return null;
    var selected = selectedState == null ? !!marker.__rmCapitalVisualSelected : !!selectedState;
    selection(marker, selected);
    if (key) key += '|' + selected;
    if (key && marker.__rmFootprintFrame === key) return marker.__rmFootprintVisible;
    var path = marker.__rmFootprintPath;
    if (item.secondary && !selected) {
      path.setAttribute('d', '');
      marker.__rmFootprintFrame = key || null;
      return marker.__rmFootprintVisible = !!center && center.x >= -100 && center.x <= width+100 && center.y >= -100 && center.y <= height+100;
    }
    var b = item.bounds;
    var corners = [[b[0],b[1]], [b[0],b[3]], [b[2],b[1]], [b[2],b[3]]].map(function (p) { return project(p[0],p[1]); }).filter(Boolean);
    var valid = corners.length && center && isFinite(center.x) && isFinite(center.y);
    if (valid && corners.length === 4) {
      var xs = corners.map(function (p) { return p.x; }), ys = corners.map(function (p) { return p.y; });
      // Pad for the weak non-linearity of the globe projection and its stroke.
      valid = !(Math.max.apply(null,xs) < -16 || Math.min.apply(null,xs) > width+16 || Math.max.apply(null,ys) < -16 || Math.min.apply(null,ys) > height+16);
    }
    var parts = [], scale = 64 / size;
    if (valid) for (var poly of (lodZoom < 6 ? item.overview : lodZoom < 11 ? item.coarse : item.full)) {
      var rings = [], outer = true;
      for (var ring of poly) {
        var commands = [], complete = true;
        for (var i = 0; i < ring.length; i++) {
          var point = project(ring[i][0], ring[i][1]);
          if (!point || !isFinite(point.x) || !isFinite(point.y)) { complete = false; break; }
          var x = (point.x - center.x) * scale + 32, y = (point.y - center.y) * scale + 32;
          commands.push((i ? 'L' : 'M') + x.toFixed(2) + ',' + y.toFixed(2));
        }
        if (complete && commands.length >= 4) rings.push(commands.join('') + 'Z');
        else if (outer) { rings = []; break; }
        outer = false;
      }
      if (rings.length) parts.push(rings.join(''));
    }
    path.setAttribute('d', parts.join(''));
    marker.__rmFootprintFrame = key || null;
    marker.__rmFootprintVisible = parts.length > 0;
    return marker.__rmFootprintVisible;
  }
  window.rmEarthCapitalFootprints = { draw: draw, selection: selection };
})();
