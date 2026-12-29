(function () {
  'use strict';

  var legacyBreakpoint = window.matchMedia('(max-width: 499px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
  var breakpoint = window.matchMedia('(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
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
    function run() {
      if (!queued) return;
      queued = false;
      syncControls();
      syncEarthFilterGap();
    }
    requestAnimationFrame(run);
    // A slow graphics card can hold frames back for seconds; the menu does not wait.
    setTimeout(run, 250);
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
  // Keep the original controls, including their handlers, in two compact Earth drawers.
  var dock = document.createElement('div'), activeDrawer = null, slots = {};
  dock.className = 'rm-mobile-earth-dock';
  dock.hidden = true;
  dock.setAttribute('role','group');
  dock.setAttribute('aria-label','Earth map controls');
  function setDrawer(key) {
    activeDrawer = activeDrawer === key ? null : key;
    Object.keys(slots).forEach(function(name){
      var slot=slots[name], open=activeDrawer===name;
      slot.panel.hidden=!open;
      slot.button.setAttribute('aria-expanded',String(open));
    });
  }
  [
    {key:'layers',label:'Map layers',path:'<path d="m3 8 9-5 9 5-9 5-9-5Zm0 4 9 5 9-5M3 16l9 5 9-5"/>'},
    {key:'basemaps',label:'Map backgrounds',path:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 6-5 4 4 3-3 5 5"/>'}
  ].forEach(function(item){
    var button=document.createElement('button'),panel=document.createElement('div');
    button.type='button';button.className='rm-mobile-earth-dock-toggle';
    button.title=item.label;button.setAttribute('aria-label',item.label);button.setAttribute('aria-expanded','false');
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+item.path+'</svg>';
    panel.className='rm-mobile-earth-drawer rm-mobile-earth-drawer-'+item.key;panel.hidden=true;
    button.addEventListener('click',function(event){event.preventDefault();event.stopPropagation();setDrawer(item.key);});
    dock.append(button,panel);slots[item.key]={button:button,panel:panel};
  });
  document.addEventListener('pointerdown',function(event){if(activeDrawer&&!dock.contains(event.target))setDrawer(null);},true);
  document.addEventListener('keydown',function(event){if(event.key==='Escape'&&activeDrawer)setDrawer(null);});
  ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','touchstart','touchend','wheel'].forEach(function(name){dock.addEventListener(name,function(event){event.stopPropagation();});});

  function putInDrawer(control, key) {
    if(!control)return;
    if(!orderByControl.has(control))orderByControl.set(control,Array.prototype.indexOf.call(control.parentElement.children,control));
    control.classList.remove('rm-mobile-menu-control');
    control.classList.add('rm-mobile-earth-docked-control');
    if(control.parentElement!==slots[key].panel)slots[key].panel.appendChild(control);
    if(key==='basemaps'&&!basemapControlState.has(control))compactBasemaps(control);
  }
  function restoreControl(control,bottom,anchor) {
    control.classList.remove('rm-mobile-menu-control','rm-mobile-earth-docked-control');
    if(control.matches('.rm-earth-basemaps-control')&&basemapControlState.has(control)){
      var list=control.querySelector(':scope > .mm-control-layers-list'),saved=basemapListDisplay.get(control);
      restoreBasemaps(control);
      if(list&&saved){
        if(saved.value)list.style.setProperty('display',saved.value,saved.priority);else list.style.removeProperty('display');
      }
      basemapListDisplay.delete(control);
    }
    if(control.parentElement!==bottom)bottom.insertBefore(control,anchor||null);
  }
  function syncControls() {
    var map=document.getElementById('map');
    if(!map)return;
    var bottom=map.querySelector('.mm-bottom.mm-left');
    var list=map.querySelector('.mm-top.mm-left .rm-maps-control > .mm-control-layers-list');
    if(bottom!==observedBottom){bottomObserver.disconnect();observedBottom=bottom;if(bottom)bottomObserver.observe(bottom,{childList:true});}
    if(!bottom||!list)return;
    var earth=document.body.classList.contains('earth'), compact=breakpoint.matches&&earth;
    var layers=map.querySelector('.rm-planet-lighting-control'),bases=map.querySelector('.rm-earth-basemaps-control');
    var anchor=bottom.querySelector(':scope > .mm-control-scale, :scope > .mm-control-attribution');
    if(compact&&layers&&bases){
      if(dock.parentNode!==map)map.appendChild(dock);
      putInDrawer(layers,'layers');putInDrawer(bases,'basemaps');
      dock.hidden=false;if(!map.classList.contains('rm-mobile-earth-dock-active')){map.classList.add('rm-mobile-earth-dock-active');map.dispatchEvent(new Event('rm-earth-dock-change'));}
    }else{
      basemapDisplayObserver.disconnect();observedBasemapList=null;
      Array.from(dock.querySelectorAll('.rm-mobile-earth-docked-control')).forEach(function(control){restoreControl(control,bottom,anchor);});
      dock.hidden=true;setDrawer(null);if(map.classList.contains('rm-mobile-earth-dock-active')){map.classList.remove('rm-mobile-earth-dock-active');map.dispatchEvent(new Event('rm-earth-dock-change'));}
    }
    // Preserve the existing narrow-screen behavior for any other bottom controls.
    var legacy=legacyBreakpoint.matches&&earth;
    if(legacy){
      Array.from(bottom.children).forEach(function(control,index){
        if(control.matches('.mm-control-scale,.mm-control-attribution,.rm-planet-lighting-control,.rm-earth-basemaps-control'))return;
        if(!orderByControl.has(control))orderByControl.set(control,index);
        control.classList.add('rm-mobile-menu-control');list.appendChild(control);
      });
    }else{
      Array.from(map.querySelectorAll('.rm-mobile-menu-control')).sort(function(a,b){return(orderByControl.get(a)||0)-(orderByControl.get(b)||0);}).forEach(function(control){restoreControl(control,bottom,anchor);});
    }
    if(document.body.classList.contains('rm-controls-in-maps-menu')!==legacy)document.body.classList.toggle('rm-controls-in-maps-menu',legacy);
    if(map.classList.contains('rm-mobile-detail-sheet-open')||document.body.classList.contains('rm-ui-hidden'))setDrawer(null);
  }

  var map = document.getElementById('map');
  if (!map) return;
  var mapObserver = new MutationObserver(queueSync);
  mapObserver.observe(map, { childList: true, attributes:true, attributeFilter:['class'] });
  new MutationObserver(queueSync).observe(document.body,{attributes:true,attributeFilter:['class']});
  if(window.map&&typeof window.map.on==='function')window.map.on('rmroute',queueSync);
  window.addEventListener('resize', queueSync, { passive: true });
  window.addEventListener('orientationchange', function(){setDrawer(null);queueSync();});
  if (breakpoint.addEventListener) breakpoint.addEventListener('change', queueSync);
  else if (breakpoint.addListener) breakpoint.addListener(queueSync);
  queueSync();
})();
