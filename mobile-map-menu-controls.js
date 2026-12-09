(function () {
  'use strict';

  var breakpoint = window.matchMedia('(max-width: 499px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
  var orderByControl = new WeakMap();
  var basemapListDisplay = new WeakMap();
  var basemapControlState = new WeakMap();
  var basemapLayouts = new WeakMap();
  var basemapTiles = new WeakMap();
  var observedBasemapList = null;
  var queued = false;
  var observedBottom = null;
  var bottomObserver = new MutationObserver(queueSync);
  var basemapDisplayObserver = new MutationObserver(queueSync);

  function setCompactBasemapStyle(control, element, values) {
    if (!element) return;
    var saved = basemapLayouts.get(control);
    if (!saved) {
      saved = [];
      basemapLayouts.set(control, saved);
    }
    var entry = saved.find(function (item) { return item.element === element; });
    if (!entry) {
      entry = { element: element, properties: {} };
      Object.keys(values).forEach(function (property) {
        entry.properties[property] = {
          value: element.style.getPropertyValue(property),
          priority: element.style.getPropertyPriority(property)
        };
      });
      saved.push(entry);
    }
    Object.keys(values).forEach(function (property) {
      element.style.setProperty(property, values[property], 'important');
    });
  }

  function compactBasemaps(control) {
    var list = control.querySelector(':scope > .mm-control-layers-list');
    var overlays = control.querySelector('.rm-overlays-basemaps');
    var strip = control.querySelector('.rm-earth-basemap-strip');
    var grid = control.querySelector('.rm-earth-basemaps-grid');
    var tray = control.querySelector('.rm-earth-basemap-more-tray');
    var toggle = control.querySelector('.rm-earth-basemap-more-toggle');
    if (!list || !overlays || !strip || !grid || !tray) return;

    if (!basemapControlState.has(control)) {
      basemapControlState.set(control, {
        collapsed: control.classList.contains('mm-control-layers-collapsed'),
        expanded: control.classList.contains('mm-control-layers-expanded')
      });
    }
    control.classList.remove('mm-control-layers-collapsed');
    control.classList.add('mm-control-layers-expanded');

    if (!basemapListDisplay.has(control)) {
      basemapListDisplay.set(control, {
        value: list.style.getPropertyValue('display'),
        priority: list.style.getPropertyPriority('display')
      });
    }
    if (observedBasemapList !== list) {
      basemapDisplayObserver.disconnect();
      observedBasemapList = list;
      basemapDisplayObserver.observe(list, { attributes: true, attributeFilter: ['style'] });
    }
    if (list.style.getPropertyValue('display') !== 'block' || list.style.getPropertyPriority('display') !== 'important') {
      list.style.setProperty('display', 'block', 'important');
    }

    if (!basemapTiles.has(control)) {
      basemapTiles.set(control, Array.prototype.slice.call(tray.querySelectorAll(':scope > .rm-earth-basemap-thumb')));
    }
    basemapTiles.get(control).forEach(function (tile) { grid.appendChild(tile); });

    setCompactBasemapStyle(control, overlays, { display: 'block', position: 'static', width: '100%', 'max-width': '100%', height: 'auto', 'max-height': 'none', margin: '0', padding: '0', overflow: 'visible' });
    setCompactBasemapStyle(control, strip, { display: 'block', position: 'static', width: '100%', 'max-width': '100%', height: 'auto', 'min-height': '0', margin: '0', padding: '0', overflow: 'visible', transform: 'none', translate: 'none' });
    setCompactBasemapStyle(control, grid, { display: 'grid', position: 'static', width: '100%', 'min-width': '0', 'max-width': '100%', height: 'auto', 'min-height': '0', 'max-height': 'none', margin: '0', padding: '0', 'grid-template-columns': 'repeat(4,minmax(0,1fr))', 'grid-auto-flow': 'row', 'grid-auto-columns': 'auto', 'grid-auto-rows': '58px', gap: '4px', overflow: 'visible', transform: 'none', translate: 'none' });
    setCompactBasemapStyle(control, tray, { display: 'none', position: 'static', width: '100%', 'min-width': '0', 'max-width': '100%', height: 'auto', margin: '0', padding: '0', overflow: 'visible', transform: 'none', translate: 'none' });
    if (toggle) setCompactBasemapStyle(control, toggle, { display: 'none' });
    basemapTiles.get(control).concat(Array.prototype.slice.call(grid.querySelectorAll(':scope > .rm-earth-basemap-thumb'))).forEach(function (tile, index, all) {
      if (all.indexOf(tile) !== index) return;
      setCompactBasemapStyle(control, tile, { display: 'block', position: 'relative', 'box-sizing': 'border-box', flex: 'none', width: '100%', 'min-width': '0', 'max-width': '100%', height: '58px', 'min-height': '58px', 'max-height': '58px', margin: '0', 'aspect-ratio': 'auto', overflow: 'hidden' });
      var label = tile.querySelector('.rm-earth-basemap-thumb-label');
      if (label) setCompactBasemapStyle(control, label, { 'font-size': '9px', 'line-height': '10px', 'white-space': 'normal', 'overflow-wrap': 'anywhere', padding: '2px' });
    });
  }

  function restoreBasemaps(control) {
    var tray = control.querySelector('.rm-earth-basemap-more-tray');
    var tiles = basemapTiles.get(control);
    if (tray && tiles) tiles.forEach(function (tile) { tray.appendChild(tile); });
    basemapTiles.delete(control);

    var originalState = basemapControlState.get(control);
    control.classList.remove('mm-control-layers-collapsed', 'mm-control-layers-expanded');
    if (originalState) {
      if (originalState.collapsed) control.classList.add('mm-control-layers-collapsed');
      if (originalState.expanded) control.classList.add('mm-control-layers-expanded');
    }
    basemapControlState.delete(control);

    var saved = basemapLayouts.get(control) || [];
    saved.forEach(function (entry) {
      Object.keys(entry.properties).forEach(function (property) {
        var original = entry.properties[property];
        if (original.value) entry.element.style.setProperty(property, original.value, original.priority);
        else entry.element.style.removeProperty(property);
      });
    });
    basemapLayouts.delete(control);
  }

  function queueSync() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      syncControls();
      syncEarthFilterGap();
    });
  }

  function syncEarthFilterGap() {
    var map = document.getElementById('map');
    var list = map && map.querySelector('.rm-planet-lighting-control > .mm-control-layers-list');
    if (!list) return;
    if (breakpoint.matches || window.innerWidth < 1001 || !document.body.classList.contains('earth') || list.classList.contains('rm-mobile-menu-control')) {
      list.style.removeProperty('--rm-earth-filter-top');
      return;
    }
    var lastLayer = list.querySelector('.rm-earth-layer-choices > :last-child');
    var previews = map.querySelector('.rm-earth-basemaps-control .rm-earth-basemap-strip');
    if (!lastLayer || !previews) return;
    var listRect = list.getBoundingClientRect();
    var layerRect = lastLayer.getBoundingClientRect();
    var previewsRect = previews.getBoundingClientRect();
    if (!listRect.height || !layerRect.height || !previewsRect.height) return;
    var rowOffset = layerRect.bottom - listRect.top;
    list.style.setProperty('--rm-earth-filter-top', (previewsRect.top - 50 - rowOffset) + 'px');
  }
  function syncControls() {
    var map = document.getElementById('map');
    if (!map) return;

    var bottom = map.querySelector('.mm-bottom.mm-left');
    var list = map.querySelector('.mm-top.mm-left .rm-maps-control > .mm-control-layers-list');
    if (bottom !== observedBottom) {
      bottomObserver.disconnect();
      observedBottom = bottom;
      if (bottom) bottomObserver.observe(bottom, { childList: true });
    }
    if (!bottom || !list) return;

    // The compact bottom-controls section belongs to the Earth map only.
    // Other map pages keep their own bottom controls in place; their map
    // destinations already live in the main More Maps list.
    if (breakpoint.matches && !document.body.classList.contains('earth')) {
      document.body.classList.remove('rm-controls-in-maps-menu');
      var nonEarthMoved = Array.prototype.slice.call(map.querySelectorAll('.rm-mobile-menu-control'));
      nonEarthMoved.sort(function (a, b) {
        return (orderByControl.get(a) || 0) - (orderByControl.get(b) || 0);
      });
      var nonEarthAnchor = bottom.querySelector(':scope > .mm-control-scale, :scope > .mm-control-attribution');
      nonEarthMoved.forEach(function (control) {
        control.classList.remove('rm-mobile-menu-control');
        if (control.matches('.rm-earth-basemaps-control')) {
          var nonEarthBasemapList = control.querySelector(':scope > .mm-control-layers-list');
          var nonEarthOriginalDisplay = basemapListDisplay.get(control);
          if (nonEarthBasemapList && nonEarthOriginalDisplay) {
            restoreBasemaps(control);
            if (nonEarthOriginalDisplay.value) nonEarthBasemapList.style.setProperty('display', nonEarthOriginalDisplay.value, nonEarthOriginalDisplay.priority);
            else nonEarthBasemapList.style.removeProperty('display');
            basemapListDisplay.delete(control);
          }
        }
        bottom.insertBefore(control, nonEarthAnchor || null);
      });
      return;
    }

    if (breakpoint.matches) {
      Array.prototype.slice.call(bottom.children).forEach(function (control, index) {
        if (control.matches('.mm-control-scale, .mm-control-attribution')) return;
        if (!orderByControl.has(control)) orderByControl.set(control, index);
        control.classList.add('rm-mobile-menu-control');
        list.appendChild(control);
      });
      Array.prototype.slice.call(map.querySelectorAll('.rm-mobile-menu-control')).forEach(function (control) {
        if (control.parentElement !== list) list.appendChild(control);
        if (control.matches('.rm-earth-basemaps-control')) {
          compactBasemaps(control);
        }
      });
      document.body.classList.add('rm-controls-in-maps-menu');
      return;
    }

    document.body.classList.remove('rm-controls-in-maps-menu');
    basemapDisplayObserver.disconnect();
    observedBasemapList = null;
    var moved = Array.prototype.slice.call(map.querySelectorAll('.rm-mobile-menu-control'));
    moved.sort(function (a, b) {
      return (orderByControl.get(a) || 0) - (orderByControl.get(b) || 0);
    });
    var anchor = bottom.querySelector(':scope > .mm-control-scale, :scope > .mm-control-attribution');
    moved.forEach(function (control) {
      control.classList.remove('rm-mobile-menu-control');
      if (control.matches('.rm-earth-basemaps-control')) {
        var basemapList = control.querySelector(':scope > .mm-control-layers-list');
        var originalDisplay = basemapListDisplay.get(control);
        if (basemapList && originalDisplay) {
          restoreBasemaps(control);
          if (originalDisplay.value) basemapList.style.setProperty('display', originalDisplay.value, originalDisplay.priority);
          else basemapList.style.removeProperty('display');
          basemapListDisplay.delete(control);
        }
      }
      bottom.insertBefore(control, anchor || null);
    });
  }

  var map = document.getElementById('map');
  if (!map) return;
  var mapObserver = new MutationObserver(queueSync);
  mapObserver.observe(map, { childList: true });
  window.addEventListener('resize', queueSync, { passive: true });
  window.addEventListener('orientationchange', queueSync);
  if (breakpoint.addEventListener) breakpoint.addEventListener('change', queueSync);
  else if (breakpoint.addListener) breakpoint.addListener(queueSync);
  queueSync();
})();
