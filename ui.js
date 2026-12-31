/* Earth compact globe cards share the Universe pointer, including the legacy
   Earth detail class whose stylesheet used to hide its ::after tip. */
(function(){
 if(document.getElementById('rm-shared-compact-popup-tip'))return;
 var style=document.createElement('style');style.id='rm-shared-compact-popup-tip';
 style.textContent='#map#map#map#map#map#map#map#map .rm-countries-globe-popup.rm-universe-compact::after{content:""!important;display:block!important;position:absolute!important;left:50%!important;top:auto!important;bottom:-10px!important;width:20px!important;height:20px!important;background:#fff!important;border:0!important;border-radius:0!important;transform:translateX(-50%) rotate(45deg)!important;box-shadow:3px 3px 8px rgba(0,0,0,.12)!important;pointer-events:none!important;}';
 document.head.appendChild(style);
})();
/* One compact card layout for the Universe, Moon and Mars 3D feature popups. */
// Reserve the top toolbar plus a 10px gap in expanded mobile sheets.
window.rmMobileSheetTopGap=function(){
 var bottom=0;
 document.querySelectorAll('.mm-top.mm-left > .rm-maps-control > .mm-control-layers-toggle,.mm-top.mm-left > .rm-projection-docked,.mm-top.mm-left > .rm-tools-control > .rm-tools-toggle,.mm-control-zoomhome-home').forEach(function(el){
  var r=el.getBoundingClientRect();
  if(r.width && r.height && getComputedStyle(el).visibility!=='hidden') bottom=Math.max(bottom,r.bottom);
 });
 return Math.max(54,Math.ceil(bottom+10));
};
window.rmCompactPopupCardLayout=function(container,pop,options){
 options=options||{};
 if(!container||!pop)return null;
 var w=container.clientWidth||0,h=container.clientHeight||0,breakpoint=Number(options.breakpoint)||790;
 var body=pop.firstElementChild;
 if(body&&body.tagName==='BUTTON')body=body.nextElementSibling;
 if(w>breakpoint && !window.matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches){
  pop.classList.remove('rm-universe-compact','rm-space-mobile-popup','rm-mobile-detail-sheet','rm-mobile-detail-sheet-expanded');
  ['position','width','max-width','height','max-height','top','bottom','left','right','transform','overflow','overflow-y','box-sizing'].forEach(function(key){pop.style.removeProperty(key);});
  if(body){['max-height','overflow-y','box-sizing','padding-top'].forEach(function(key){body.style.removeProperty(key);});}
  return null;
 }
 pop.classList.remove('rm-space-mobile-popup');
 pop.classList.add('rm-universe-compact','rm-mobile-detail-sheet');
 var expanded=pop.classList.contains('rm-mobile-detail-sheet-expanded');
 pop.style.setProperty('--rm-sheet-top-gap',window.rmMobileSheetTopGap()+'px');
 var maxSheet='calc(100svh - var(--rm-sheet-top-gap, 54px))',maxBody='calc(100svh - var(--rm-sheet-top-gap, 54px) - 40px)';
 pop.style.setProperty('position','fixed','important');
 pop.style.setProperty('left','max(0px, calc((100vw - 460px) / 2))','important');pop.style.setProperty('right','auto','important');
 pop.style.setProperty('top','auto','important');pop.style.setProperty('bottom','0','important');
 pop.style.setProperty('transform','none','important');
 pop.style.setProperty('width','min(100vw, 460px)','important');pop.style.setProperty('max-width','460px','important');
 pop.style.setProperty('height',expanded?maxSheet:'var(--rm-compact-detail-height,150px)','important');
 pop.style.setProperty('max-height',expanded?maxSheet:'var(--rm-compact-detail-height,150px)','important');
 pop.style.setProperty('overflow','hidden','important');pop.style.setProperty('box-sizing','border-box','important');
 if(body){body.style.setProperty('max-height',expanded?maxBody:'var(--rm-compact-detail-height,150px)','important');body.style.setProperty('overflow-y',expanded?'auto':'hidden','important');body.style.setProperty('overscroll-behavior','contain','important');body.style.setProperty('box-sizing','border-box','important');body.style.setProperty('padding-top',expanded?'0px':'26px','important');}
 pop.style.setProperty('--rm-pop-tip-x','50%');
 var height=pop.offsetHeight;
 return{width:pop.offsetWidth,height:height,containerWidth:w,containerHeight:h};
};
// Escape belongs to the open lightbox before it belongs to the map detail.
document.addEventListener('keydown',function(event){
 var lightbox=document.querySelector('.rm-lightbox');
 if(event.key==='Escape'&&lightbox){
  event.preventDefault();event.stopImmediatePropagation();lightbox.click();
 }
},true);
/* Navigation anchor from the largest polygon, with longitudes unwrapped at the dateline. */
function rmNavigationPolygonAnchor(layer){
 var g=layer&&layer.feature&&layer.feature.geometry;if(!g||!['Polygon','MultiPolygon'].includes(g.type))return layer.getBounds().getCenter();
 var polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates,best=null,bestArea=-1;
 polygons.forEach(function(poly){var ring=poly&&poly[0];if(!ring||ring.length<3)return;
  var pts=[],prev=Number(ring[0][0]);ring.forEach(function(p){var x=Number(p[0]);while(x-prev>180)x-=360;while(x-prev<-180)x+=360;pts.push([x,Number(p[1])]);prev=x;});
  var a=0,cx=0,cy=0;for(var i=0;i<pts.length;i++){var p=pts[i],q=pts[(i+1)%pts.length],cross=p[0]*q[1]-q[0]*p[1];a+=cross;cx+=(p[0]+q[0])*cross;cy+=(p[1]+q[1])*cross;}
  if(Math.abs(a)<1e-10)return;cx/=3*a;cy/=3*a;var area=Math.abs(a)*Math.cos(cy*Math.PI/180);
  if(area>bestArea){bestArea=area;best=[cy,((cx+180)%360+360)%360-180];}
 });return best?RMCore.latLng(best[0],best[1]):layer.getBounds().getCenter();
}
/* Overlay placement is owned by the native scenes and host popup. */

(function () {
  function initial3dState() {
    try {
      var identity = window.RMRouteIdentity && window.RMRouteIdentity.resolve(location.href);
      return !!(identity && identity.projection === "3d");
    } catch (e) {
      return false;
    }
  }
  window.__rmEnsureProjectionDock = function () {
    try {
      var top = document.querySelector(".mm-top.mm-left");
      if (!top) return null;
      var dock = top.querySelector(".rm-projection-docked");
      if (!dock) {
        dock = document.createElement("div");
        dock.className = "mm-control rm-projection-docked";
        dock.setAttribute("aria-label", "Projection view");
        var share = top.querySelector(".rm-share-control");
        if (share && share.parentNode === top) top.insertBefore(dock, share.nextSibling);
        else top.appendChild(dock);
      }
      if (!dock.children.length) {
        var is3d = initial3dState();
        dock.innerHTML =
          '<div class="rm-moon-mode rm-projection-early-placeholder" role="tablist" aria-label="Projection view">' +
          '<button type="button" class="rm-moon-mode-btn' + (is3d ? '' : ' is-active') + '" title="Map" aria-label="Map" aria-pressed="' + (is3d ? 'false' : 'true') + '">' +
          '<span class="rm-countries-mode-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"/><path d="M9.5 4.7v12.8M14.5 6.5v12.8"/></svg></span></button>' +
          '<button type="button" class="rm-moon-mode-btn' + (is3d ? ' is-active' : '') + '" title="3D" aria-label="3D" aria-pressed="' + (is3d ? 'true' : 'false') + '">' +
          '<span class="rm-countries-mode-icon rm-countries-mode-icon-spheres"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"/></svg></span></button></div>';
      }
      return dock;
    } catch (e) {
      return null;
    }
  };
  window.__rmEnsureProjectionDock();
  // Never paint a placeholder and the actual projection control simultaneously.
  var projectionStyle = document.createElement('style');
  projectionStyle.textContent = '#map .rm-projection-docked:has(> .rm-moon-projection-mode, > .rm-countries-spheres-mode) > .rm-projection-early-placeholder{display:none!important;} #map .rm-projection-docked .rm-moon-mode-btn{transition:none!important;}';
  document.head.appendChild(projectionStyle);
})();

/* Compact, keyboard-accessible toolbar for the map utility controls. */
(function () {
  "use strict";
  if (window.__rmCompactToolsMenu) return;
  window.__rmCompactToolsMenu = true;

  var menu = null;
  var toggle = null;

  function closeMenu() {
    if (!menu || !toggle) return;
    menu.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
  }

  function controlFor(selector) {
    var node = document.querySelector(selector);
    return node && node.closest ? node.closest(".mm-control") : null;
  }

  // A website cannot invoke the browser's privileged Ctrl+F5 action.
  // Refresh the HTTP cache for loaded application code, then navigate to
  // a unique document URL. Keep the map state, storage and user preferences.
  async function hardReload(button) {
    if (button.disabled) return;
    button.disabled = true;
    button.setAttribute("aria-busy","true");
    button.querySelector("span").textContent = document.documentElement.lang === "cs" ? "Načítání…" : "Reloading…";
    var urls = new Set();
    function add(value) {
      try {
        var url = new URL(value,location.href);
        if (url.origin === location.origin && /\.(?:js|css|mjs)$/i.test(url.pathname)) {url.hash="";urls.add(url.href);}
      } catch (_) {}
    }
    document.querySelectorAll('script[src],link[rel="stylesheet"],link[as="script"],link[as="style"]').forEach(function(n){add(n.src||n.href);});
    try {performance.getEntriesByType("resource").forEach(function(r){add(r.name);});} catch (_) {}
    var controller = new AbortController();
    var timeout = setTimeout(function(){controller.abort();},4000);
    var queue=Array.from(urls),cursor=0;
    async function worker(){
      while(cursor<queue.length&&!controller.signal.aborted){
        var url=queue[cursor++];
        try{
          var r=await fetch(url,{cache:"reload",credentials:"same-origin",signal:controller.signal});
          if(r.ok)await r.arrayBuffer();
        }catch(_){}
      }
    }
    try{await Promise.all(Array.from({length:Math.min(8,queue.length)},worker));}
    finally{
      clearTimeout(timeout);
      var next=new URL(location.href);
      next.searchParams.set("__rm_reload",Date.now().toString(36));
      location.replace(next.href);
    }
  }

  function ensureHardReload(hideControl) {
    var button=menu.querySelector(".rm-hard-reload");
    if(!button){
      var cs=document.documentElement.lang==="cs";
      button=document.createElement("button");
      button.type="button";button.className="rm-hard-reload";
      button.title=cs?"Znovu načíst stránku a obnovit cache aplikace":"Reload the page and refresh cached app files";
      button.setAttribute("aria-label",cs?"Tvrdé obnovení":"Hard Reload");
      button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 5v6h-6M20 11a8 8 0 1 0-2 7"/></svg><span>'+(cs?"Tvrdé obnovení":"Hard Reload")+'</span>';
      button.addEventListener("click",function(event){event.preventDefault();event.stopPropagation();hardReload(button);});
      button.style.cssText="display:flex!important;position:relative!important;align-items:center!important;justify-content:flex-start!important;gap:11px!important;flex:0 0 36px!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;height:36px!important;padding:0 10px!important;margin:0!important;border:0!important;border-radius:4px!important;box-shadow:none!important;background:transparent;color:#202020!important;font:400 13px Arial,sans-serif!important;white-space:nowrap;cursor:pointer;";
      button.querySelector("svg").style.cssText="width:18px;height:18px;flex:0 0 18px;pointer-events:none;";
      button.addEventListener("pointerenter",function(){button.style.background="#e6e3d9";});
      button.addEventListener("pointerleave",function(){button.style.background="transparent";});
    }
    if(hideControl.nextElementSibling!==button)hideControl.insertAdjacentElement("afterend",button);
    ensureFullscreen(button);
  }

  // Full screen row under Hard Reload. Browsers without the API (iPhone) get no row.
  function ensureFullscreen(reloadButton) {
    var root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
    if(!request||!(document.fullscreenEnabled||document.webkitFullscreenEnabled))return;
    var button=menu.querySelector(".rm-fullscreen-toggle");
    if(!button){
      button=document.createElement("button");
      button.type="button";button.className="rm-fullscreen-toggle";
      button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path/></svg><span></span>';
      button.style.cssText=reloadButton.style.cssText;
      button.querySelector("svg").style.cssText=reloadButton.querySelector("svg").style.cssText;
      var active=function(){return !!(document.fullscreenElement||document.webkitFullscreenElement);};
      var sync=function(){
        var on=active(),cs=root.lang==="cs";
        var label=cs?(on?"Ukončit celou obrazovku":"Celá obrazovka"):(on?"Exit Full Screen":"Full Screen");
        // The menu is narrow: the visible text stays short, the icon shows the state.
        button.querySelector("span").textContent=cs?"Celá obrazovka":"Full Screen";
        button.title=label;button.setAttribute("aria-label",label);
        button.querySelector("path").setAttribute("d",on?"M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5":"M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5");
      };
      button.addEventListener("click",function(event){
        event.preventDefault();event.stopPropagation();
        var result=active()?(document.exitFullscreen||document.webkitExitFullscreen).call(document):request.call(root);
        if(result&&result.catch)result.catch(function(){});
        closeMenu();
      });
      button.addEventListener("pointerenter",function(){button.style.background="#e6e3d9";});
      button.addEventListener("pointerleave",function(){button.style.background="transparent";});
      document.addEventListener("fullscreenchange",sync);
      document.addEventListener("webkitfullscreenchange",sync);
      sync();
    }
    if(reloadButton.nextElementSibling!==button)reloadButton.insertAdjacentElement("afterend",button);
  }

  function install() {
    var top = document.querySelector(".mm-top.mm-left");
    if (!top) return false;
    var mapsControl = top.querySelector(".rm-maps-control");
    if (mapsControl && mapsControl.style) mapsControl.style.setProperty("margin-top", "0", "important");

    var locationControl = document.querySelector(".mm-control-locate");
    var search = document.querySelector(".rm-search-control");
    var share = top.querySelector(".rm-share-control");
    var controls = [
      { element: search, label: "Search" },
      { element: share, label: "Share URL" },
      { element: locationControl, label: "My location" },
      { element: top.querySelector(".rm-ui-bar-control"), label: "Show / hide UI" },
      { element: controlFor(".rm-topcoords"), label: "Make Point" },
      { element: controlFor(".rm-topmeasure"), label: "Measure" },
    ];
    if (controls.some(function (item) { return !item.element; })) return false;
    locationControl.classList.add('rm-location-search');
    locationControl.removeAttribute('data-rm-tool-label');
    var home = top.querySelector(".mm-control-zoomhome");
    if (!home) return false;
    home.classList.add("rm-home-standalone");
    if (home.parentNode !== top) top.appendChild(home);

    var wrap = top.querySelector(".rm-tools-control");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "mm-control rm-tools-control";
      wrap.innerHTML =
        '<button type="button" class="rm-tools-toggle" aria-label="More functions" title="More functions" aria-expanded="false" aria-controls="rm-tools-menu">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g fill="currentColor" stroke="none"><circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/></g></svg>' +
        '<span class="rm-visually-hidden">More functions</span></button>' +
        '<div class="rm-tools-panel" id="rm-tools-menu" role="group" aria-label="Map tools" hidden></div>';
      top.appendChild(wrap);
      toggle = wrap.querySelector(".rm-tools-toggle");
      menu = wrap.querySelector(".rm-tools-panel");
      toggle.addEventListener("click", function () {
        var open = menu.hidden;
        menu.hidden = !open;
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
        if (open && !toggle.__rmDwellActivating) {
          var first = menu.querySelector(".rm-search-input,button:not(.rm-search-mobile-toggle),a[href]");
          if (first) first.focus();
        }
      });
      wrap.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        closeMenu();
        toggle.focus();
      });
      menu.addEventListener("click", function (event) {
        if (!event.target || !event.target.closest) return;
        var action = event.target.closest("button,a[href]");
        if (!action || action.classList.contains("rm-search-mobile-toggle") || action.classList.contains("rm-search-submit") || action.__rmDwellActivating) return;
        setTimeout(closeMenu, 0);
      });
      /* Keep the menu open while the pointer moves between its trigger and items. */
      document.addEventListener("pointerdown", function (event) {
        if (wrap && !wrap.contains(event.target)) closeMenu();
      }, true);
      document.addEventListener("click", function (event) {
        if (!wrap.contains(event.target)) closeMenu();
      }, true);
      try {
        if (window.RMCore && RMCore.DomEvent) {
          RMCore.DomEvent.disableClickPropagation(wrap);
          RMCore.DomEvent.disableScrollPropagation(wrap);
        }
      } catch (_eLeaflet) {}
    } else {
      toggle = wrap.querySelector(".rm-tools-toggle");
      menu = wrap.querySelector(".rm-tools-panel");
    }

    controls.forEach(function (item) {
      if (item.label === "Search") item.element.removeAttribute("data-rm-tool-label");
      else item.element.setAttribute("data-rm-tool-label", item.label);
      if (item.element.parentNode !== menu) menu.appendChild(item.element);
    });
    top.classList.add("rm-tools-ready");
    var quickbar = top.querySelector(".rm-tools-quickbar");
    if (!quickbar) {
      quickbar = document.createElement("div");
      quickbar.className = "rm-tools-quickbar";
      quickbar.setAttribute("role", "toolbar");
      quickbar.setAttribute("aria-label", "Map tools");
      top.appendChild(quickbar);
    }
    var hideUiControl = controls[3].element;
    var quickControls = controls.filter(function (item) { return item.element !== hideUiControl; });
    var pointControl=controls[4], measureControl=controls[5];
    // Match the exact placeholder advance at the explicitly styled font size.
    var searchCanvas=document.createElement("canvas").getContext("2d");
    var searchLabel=search.querySelector(".rm-search-input")?.placeholder||"Search More Maps";
    if(searchCanvas)searchCanvas.font="13px Arial";
    var searchTextWidth=Math.ceil(searchCanvas?searchCanvas.measureText(searchLabel).width:110)+12+2;
    var searchFieldWidth=searchTextWidth+34+2;
    top.style.setProperty("--rm-search-text-width",searchTextWidth+"px");
    top.style.setProperty("--rm-search-exact-width",searchFieldWidth+"px");
    // Menu actions delegate to the original controls; their toolbar layout
    // and EasyButton state no longer depend on where the menu is rendered.
    function makeOverflowAction(item,kind){
      var original=item.element.querySelector("button");
      var button=document.createElement("button");
      button.type="button";button.className="rm-overflow-action rm-overflow-"+kind;
      button.hidden=true;
      var label=document.createElement("span");
      var cs=document.documentElement.lang==="cs";
      label.textContent=cs?(kind==="point"?"Vytvořit bod":"Měření"):item.label;
      var icon=document.createElement("span");icon.className="rm-overflow-icon";icon.setAttribute("aria-hidden","true");
      button.append(label,icon);
      function syncState(){
        var on=!!original?.classList.contains(kind==="point"?"rm-topcoords-on-active":"rm-topmeasure-on-active");
        button.classList.toggle("is-active",on);
        button.setAttribute("aria-pressed",String(on));
        button.disabled=!!original?.disabled;
      }
      button.addEventListener("click",function(event){event.preventDefault();event.stopPropagation();if(original&&!original.disabled){original.click();syncState();closeMenu();}});
      if(original&&window.MutationObserver)new MutationObserver(syncState).observe(original,{attributes:true,attributeFilter:["class","disabled"]});
      syncState();menu.insertBefore(button,hideUiControl);
      return button;
    }
    var pointAction=makeOverflowAction(pointControl,"point"),measureAction=makeOverflowAction(measureControl,"measure");
    // Hide/Show UI uses a real flat menu row, not legacy CSS pseudo-elements.
    var originalHide=hideUiControl.querySelector(".rm-ui-toggle");
    var hideAction=document.createElement("button");
    hideAction.type="button";hideAction.className="rm-menu-visibility";
    hideAction.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="rm-visibility-slash" d="M3 3l18 18"/></svg><span></span>';
    function syncHideAction(){
      var hidden=document.body.classList.contains("rm-ui-hidden"),cs=document.documentElement.lang==="cs";
      var label=cs?(hidden?"Zobrazit ovládání":"Skrýt ovládání"):(hidden?"Show UI":"Hide UI");
      var span=hideAction.querySelector("span");
      if(span.textContent!==label)span.textContent=label;
      hideAction.querySelector(".rm-visibility-slash").style.display=hidden?"none":"";
      hideAction.setAttribute("aria-label",label);
      hideAction.disabled=!originalHide||originalHide.disabled;
    }
    hideAction.addEventListener("click",function(event){event.preventDefault();event.stopPropagation();if(originalHide&&!originalHide.disabled){originalHide.click();syncHideAction();closeMenu();}});
    if(window.MutationObserver)new MutationObserver(syncHideAction).observe(document.body,{attributes:true,attributeFilter:["class"]});
    hideUiControl.classList.add("rm-menu-visibility-original");
    menu.insertBefore(hideAction,hideUiControl);
    syncHideAction();

    var lastOverflow=-1, resizeQueued=false;
    function syncWideMenu() {
      resizeQueued=false;
      var leftEdge=0;
      [mapsControl,home,top.querySelector(".rm-projection-docked")].forEach(function(el){
        if(!el)return;
        var face=el===mapsControl?(el.querySelector(".mm-control-layers-toggle")||el):el;
        var rect=face.getBoundingClientRect();
        if(rect.width&&rect.height)leftEdge=Math.max(leftEdge,rect.right);
      });
      var compact=window.matchMedia("(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)").matches;
      var gap=window.matchMedia("(max-width:480px)").matches?0:6;
      var mapsFace=mapsControl&&(mapsControl.querySelector(".mm-control-layers-toggle")||mapsControl);
      var mapsRect=mapsFace&&mapsFace.getBoundingClientRect();
      var edge=mapsRect&&mapsRect.width?Math.max(0,Math.round(mapsRect.left)):(compact?4:10);
      top.style.setProperty("--rm-tools-edge",edge+"px");
      var rightEdge=window.innerWidth-edge-34-gap;
      var available=rightEdge-leftEdge-2;
      var searchWidth=compact?34:searchFieldWidth;
      var overflow=0;
      if(searchWidth+4*34+4*gap>available)overflow=1;
      if(searchWidth+3*34+3*gap>available)overflow=2;
      var moved=overflow===2?[pointControl,measureControl]:overflow===1?[measureControl]:[];
      quickControls.forEach(function(item){
        item.element.classList.toggle("rm-toolbar-overflowed",moved.indexOf(item)!==-1);
        if(item.element.parentNode!==quickbar){
          var next=quickControls.slice(quickControls.indexOf(item)+1).find(function(candidate){return candidate.element.parentNode===quickbar;});
          quickbar.insertBefore(item.element,next?next.element:null);
        }
      });
      pointAction.hidden=overflow<2;measureAction.hidden=overflow<1;
      if(hideUiControl.parentNode!==menu)menu.appendChild(hideUiControl);
      quickbar.hidden=false;
      ensureHardReload(hideUiControl);
      if(lastOverflow!==overflow){closeMenu();lastOverflow=overflow;}
    }
    function scheduleToolbarFit(){if(!resizeQueued){resizeQueued=true;requestAnimationFrame(syncWideMenu);}}
    syncWideMenu();
    if (!wrap.__rmWideMenuListener) {
      window.addEventListener("resize",scheduleToolbarFit);
      if(window.ResizeObserver){
        var observer=new ResizeObserver(scheduleToolbarFit);
        [mapsControl,home,top.querySelector(".rm-projection-docked")].forEach(function(el){if(el)observer.observe(el);});
        wrap.__rmToolbarResizeObserver=observer;
      }
      wrap.__rmWideMenuListener = true;
    }
    return true;
  }

  var attempts = 0;
  var timer = setInterval(function () {
    attempts++;
    if (install() || attempts > 160) clearInterval(timer);
  }, 100);
  if (document.readyState !== "loading") install();
  else document.addEventListener("DOMContentLoaded", install, { once: true });
})();



(!(function () {
  function e(e) {
    try {
      e = e || {};
      var t = new URLSearchParams(location.search || ""),
        r = null;
      Object.keys(e).forEach(function (a) {
        var n = e[a];
        if ("lb" === a || "lbf" === a || "lbc" === a)
          return (t.delete("lb"), t.delete("lbf"), t.delete("lbc"), void (n && (r = a)));
        null != n && String(n) ? t.set(a, String(n)) : t.delete(a);
      });
      var a = t.toString();
      r && (a = a ? a + "&" + r : r);
      var n = "";
      try {
        n = location && location.hash ? String(location.hash) : "";
      } catch (e) {
        n = "";
      }
      history.replaceState(null, "", location.pathname + (a ? "?" + a : "") + n);
    } catch (e) {}
  }
  // A lightbox owns an exact detail identity, not a relative position in another list.
  function lbDetailPanel(item, earth, space) {
    function norm(v){return String(v==null?"":v).toLowerCase().trim();}
    function earthId(v){return norm(v).replace(/^(country|eez)-/,"");}
    if(!item||!item.id)return null;
    var wraps=document.querySelectorAll("#map .pop-wrap[data-rm-id]");
    for(var j=0;j<wraps.length;j++){
      var w=wraps[j],id=w.getAttribute("data-rm-id"),panel=w.closest(".mm-popup,.rm-countries-globe-popup");
      if(!panel||!panel.isConnected)continue;
      if(earth ? earthId(id)!==earthId(item.id) : norm(id)!==norm(item.id))continue;
      if(!earth&&space&&w.getAttribute("data-rm-space")!==space)continue;
      var r=panel.getBoundingClientRect(),cs=getComputedStyle(panel);
      if(r.width>0&&r.height>0&&r.right>0&&r.bottom>0&&r.left<innerWidth&&r.top<innerHeight&&cs.display!=="none"&&cs.visibility!=="hidden"&&Number(cs.opacity||1)>0)return panel;
    }
    return null;
  }
  var t = null;
  function a(a) {
    try {
      if (a && "object" == typeof a && a.type) {
        try {
          a.preventDefault && a.preventDefault();
          a.stopPropagation && a.stopPropagation();
        } catch (_eLightboxCloseEvent) {}
        a = !1;
      }
    } catch (e) {}
    var n = document.querySelector(".rm-lightbox");
    try {
      var i = n ? n.querySelector(".lb-frame") : null;
      i && i.__rmLbOnKey && (document.removeEventListener("keydown", i.__rmLbOnKey, !0), (i.__rmLbOnKey = null));
    } catch (e) {}
    if(n){
      try{if(n.__rmLbEnsureDetail)n.__rmLbEnsureDetail();}catch(_err){}
      n.__rmLbClosed=true;
      if(n.__rmLbWatch)clearInterval(n.__rmLbWatch);
      n.remove();
      if(window.__rmLbSelectedPolygon){var selectedPolygon=window.__rmLbSelectedPolygon;window.__rmLbSelectedPolygon=null;setTimeout(function(){try{if(window.rmSelectLayer)window.rmSelectLayer(selectedPolygon);}catch(_err){}},0);}
      if(!a&&n.__rmLbEnsureDetail){
        var closedPath=location.pathname, cancelled=false, until=Date.now()+2400;
        function cancelRecovery(ev){if(!ev||ev.isTrusted||ev.type==="popstate")cancelled=true;}
        document.addEventListener("pointerdown",cancelRecovery,true);
        document.addEventListener("keydown",cancelRecovery,true);
        window.addEventListener("popstate",cancelRecovery);
        function verifyPanelAfterClose(){
          if(cancelled||Date.now()>=until||location.pathname!==closedPath||document.querySelector(".rm-lightbox")){
            document.removeEventListener("pointerdown",cancelRecovery,true);document.removeEventListener("keydown",cancelRecovery,true);window.removeEventListener("popstate",cancelRecovery);return;
          }
          try{n.__rmLbEnsureDetail(true);closedPath=location.pathname;}catch(_err){}
          setTimeout(verifyPanelAfterClose,180);
        }
        setTimeout(verifyPanelAfterClose,180);
      }
    }
    if(!a)window.__rmLbRouteRestorePending=false;
    try {
      document && document.body && document.body.classList.remove("rm-lightbox-open");
    } catch (e) {}
    try {
      t && (document.removeEventListener("keydown", t), (t = null));
    } catch (e) {}
    if (!a)
      try {
        var o = new URLSearchParams(location.search || "");
        try {
          (o.delete("lb"), o.delete("lbf"), o.delete("lbc"));
        } catch (e) {}
        try {
          (o.delete("moon"),
            o.delete("mars"),
            o.delete("solar"),
            o.delete("stars"),
            o.delete("milkyway"),
            o.delete("milkyway"));
        } catch (e) {}
        var l = o.toString(),
          s = "";
        try {
          s = location && location.hash ? String(location.hash) : "";
        } catch (e) {
          s = "";
        }
        history.replaceState(null, "", location.pathname + (l ? "?" + l : "") + s);
      } catch (t) {
        try {
          !(function () {
            try {
              e({ lb: !1, lbf: !1, lbc: !1 });
            } catch (e) {}
          })();
        } catch (e) {}
      }
  }
  function n(e, n, i, o) {
    // Several startup restorers may reach the same lightbox. Do not reset its cursor.
    if(document.querySelector(".rm-lightbox")){window.__rmLbNavPending=null;return;}
    a(!0);
    var l = document.createElement("div");
    l.className = "rm-lightbox";
    var lightboxRoot=l,initialMode=new URLSearchParams(location.search||""),lbMapKey=location.pathname.split("/").filter(Boolean)[0];
    var lbMode=initialMode.has("lbf")?"lbf":initialMode.has("lbc")?"lbc":initialMode.has("lb")?"lb":"";
    document.body.classList.add("rm-lightbox-open");
    var lbSeed=window.__rmLbNavPending;window.__rmLbNavPending=null;
    var s = document.createElement("div");
    s.className = "lb-frame";
    try {
      var c = String(i || "").trim();
      if (c) {
        var u = document.createElement("div");
        ((u.className = "lb-title"), (u.textContent = c), s.appendChild(u));
      }
    } catch (e) {}
    var p = document.createElement("img");
    // Recalculate on every lightbox image change, including flag/coat arrows.
    p.addEventListener("load",function(){if(p.naturalWidth>0&&p.naturalHeight>0)p.style.setProperty("--rm-lb-aspect",String(p.naturalWidth/p.naturalHeight));});
    ((p.src = e), (p.alt = n || ""), s.appendChild(p));
    if(p.complete&&p.naturalWidth>0&&p.naturalHeight>0)p.style.setProperty("--rm-lb-aspect",String(p.naturalWidth/p.naturalHeight));
    var d = document.createElement("div");
    ((d.className = "lb-desc"), (d.style.display = "none"), s.appendChild(d));
    try {
      var m = String(o || "").trim();
      if (m) {
        try {
          var f = document.createElement("textarea");
          ((f.innerHTML = m), (m = f.value));
        } catch (e) {}
        ((d.innerHTML = m), (d.style.display = ""));
      }
    } catch (e) {}
    var attachLbNav;
    try {
      attachLbNav=function(t) {
        if(lightboxRoot.__rmLbClosed)return;
        null == t && (t = 250);
        var r = lbSeed;
        if(!r||!r.id)return;
        if (r && r.id) {
          var a = String(r.space || "")
            .trim()
            .toLowerCase();
          "milkyway" === a && (a = "milkyway");
          var n = String(r.nav || "")
              .trim()
              .toLowerCase(),
            i = String(r.kind || "img")
              .trim()
              .toLowerCase(),
            o = String(r.id || "").trim(),
            l = !!a,
            c = "countries" === n,
            __rmKeepPopup = false;
          if (
            (l || c) &&
            (!l ||
              "moon" === a ||
              "mars" === a ||
              "solar" === a ||
              "stars" === a ||
              "milkyway" === a ||
              "localgroup" === a ||
              "laniakea" === a ||
              "universe" === a ||
              "earth" === a)
          ) {
            try {
              if (s && s.querySelector && s.querySelector(".rm-lb-arrow")) {
                try {
                  lbSeed = null;
                } catch (e) {}
                return;
              }
            } catch (e) {}
            var u = [],
              p = null;
            if (l)
              u = (function () {
                var e = [];
                try {
                  if ("solar" === a || "mars" === a || "moon" === a) {
                    try {
                      for (
                        var t =
                            "solar" === a
                              ? "undefined" != typeof json_solar && json_solar && json_solar.features
                                ? json_solar.features
                                : "undefined" != typeof json_planet && json_planet && json_planet.features
                                  ? json_planet.features
                                  : []
                              : "moon"===a
                                ? (typeof json_moon!=="undefined"&&json_moon.features||[])
                                : (typeof json_mars!=="undefined"&&json_mars.features||[]),
                          r = 0;
                        r < t.length;
                        r++
                      ) {
                        var n = t[r],
                          i = n && n.properties ? n.properties : {},
                          o = k(i);
                        if (o) {
                          var l = "";
                          try {
                            l = null != i.img ? String(i.img) : "";
                          } catch (e) {
                            l = "";
                          }
                          if ((l = String(l || "").trim())) {
                            var s = RMCore(l),
                              c = "";
                            try {
                              c = null != i.name ? String(i.name) : null != i.ms_name ? String(i.ms_name) : "";
                            } catch (e) {
                              c = "";
                            }
                            c = String(c || "").trim();
                            var u = "";
                            try {
                              var p =
                                "function" == typeof rmSpacePopupSchema
                                  ? rmSpacePopupSchema(i, a)
                                  : i;
                              u = p
                                ? String(null != p.__rm_desc_full ? p.__rm_desc_full : null != p.desc ? p.desc : "")
                                : "";
                            } catch (e) {
                              try {
                                u = null != i.desc ? String(i.desc) : "";
                              } catch (e) {
                                u = "";
                              }
                            }
                            ((u = String(u || "").trim()), e.push({ id: o, time: r, src: s, title: c, desc: u }));
                          }
                        }
                      }
                    } catch (e) {}
                    return e;
                  }
                  if ("stars" === a) {
                    try {
                      for (
                        var d =
                            "undefined" != typeof json_stars && json_stars && json_stars.features
                              ? json_stars.features
                              : [],
                          m = 0;
                        m < d.length;
                        m++
                      ) {
                        var f = d[m],
                          y = f && f.properties ? f.properties : {},
                          g = k(y);
                        if (g) {
                          var v = "";
                          try {
                            v = null != y.img ? String(y.img) : "";
                          } catch (e) {
                            v = "";
                          }
                          if ((v = String(v || "").trim())) {
                            var h = RMCore(v),
                              w = "";
                            try {
                              w = null != y.name ? String(y.name) : "";
                            } catch (e) {
                              w = "";
                            }
                            w = String(w || "").trim();
                            var _ = "";
                            try {
                              var S = "function" == typeof rmSpacePopupSchema ? rmSpacePopupSchema(y, "stars") : y;
                              _ = S
                                ? String(null != S.__rm_desc_full ? S.__rm_desc_full : null != S.desc ? S.desc : "")
                                : "";
                            } catch (e) {
                              try {
                                _ = null != y.desc ? String(y.desc) : "";
                              } catch (e) {
                                _ = "";
                              }
                            }
                            ((_ = String(_ || "").trim()), e.push({ id: g, time: m, src: h, title: w, desc: _ }));
                          }
                        }
                      }
                    } catch (e) {}
                    return e;
                  }
                  if ("milkyway" === a) {
                    try {
                      for (
                        var b =
                            "undefined" != typeof json_milkyway_0 && json_milkyway_0 && json_milkyway_0.features
                              ? json_milkyway_0.features
                              : "undefined" != typeof json_milkyway && json_milkyway && json_milkyway.features
                                ? json_milkyway.features
                                : [],
                          C = 0;
                        C < b.length;
                        C++
                      ) {
                        var P = b[C],
                          N = P && P.properties ? P.properties : {},
                          j = k(N);
                        if (j) {
                          var x = "";
                          try {
                            x = null != N.img ? String(N.img) : "";
                          } catch (e) {
                            x = "";
                          }
                          if ((x = String(x || "").trim())) {
                            var A = RMCore(x),
                              z = "";
                            try {
                              z = null != N.name ? String(N.name) : "";
                            } catch (e) {
                              z = "";
                            }
                            z = String(z || "").trim();
                            var O = "";
                            try {
                              var D = "function" == typeof rmSpacePopupSchema ? rmSpacePopupSchema(N, "milkyway") : N;
                              O = D
                                ? String(null != D.__rm_desc_full ? D.__rm_desc_full : null != D.desc ? D.desc : "")
                                : "";
                            } catch (e) {
                              try {
                                O = null != N.desc ? String(N.desc) : "";
                              } catch (e) {
                                O = "";
                              }
                            }
                            ((O = String(O || "").trim()), e.push({ id: j, time: C, src: A, title: z, desc: O }));
                          }
                        }
                      }
                    } catch (e) {}
                    return e;
                  }
                  if ("localgroup" === a) {
                    try {
                      for (
                        var T =
                            "undefined" != typeof json_localgroup && json_localgroup && json_localgroup.features
                              ? json_localgroup.features
                              : [],
                          F = 0;
                        F < T.length;
                        F++
                      ) {
                        var E = T[F],
                          B = E && E.properties ? E.properties : {},
                          q = k(B);
                        if (q) {
                          var I = "";
                          try {
                            I = null != B.img ? String(B.img) : null != B.image ? String(B.image) : "";
                          } catch (e) {
                            I = "";
                          }
                          if ((I = String(I || "").trim())) {
                            var M = RMCore(I),
                              R = "";
                            try {
                              R = null != B.name ? String(B.name) : "";
                            } catch (e) {
                              R = "";
                            }
                            R = String(R || "").trim();
                            var U = "";
                            try {
                              var H =
                                "function" == typeof window.rmBuildLocalGroupPopupData
                                  ? window.rmBuildLocalGroupPopupData(B)
                                  : null;
                              U = H && null != H.desc ? String(H.desc) : null != B.desc ? String(B.desc) : "";
                            } catch (e) {
                              try {
                                U = null != B.desc ? String(B.desc) : "";
                              } catch (e) {
                                U = "";
                              }
                            }
                            U = String(U || "").trim();
                            var K = Number(B.distance_mly);
                            e.push({
                              id: q,
                              time: isFinite(K) ? K : Number.POSITIVE_INFINITY,
                              src: M,
                              title: R,
                              desc: U,
                              name: R,
                            });
                          }
                        }
                      }
                      e.sort(function (e, t) {
                        var r = Number(e && e.time),
                          a = Number(t && t.time);
                        if (isFinite(r) && isFinite(a) && r !== a) return r - a;
                        var n = String(e && null != e.name ? e.name : "").toLowerCase(),
                          i = String(t && null != t.name ? t.name : "").toLowerCase();
                        return n < i ? -1 : n > i ? 1 : 0;
                      });
                    } catch (e) {}
                    return e;
                  }
                  if ("laniakea" === a) {
                    try {
                      for (
                        var V =
                            "undefined" != typeof json_laniakea && json_laniakea && json_laniakea.features
                              ? json_laniakea.features
                              : [],
                          Z = 0;
                        Z < V.length;
                        Z++
                      ) {
                        var $ = V[Z],
                          G = $ && $.properties ? $.properties : {},
                          J = k(G);
                        if (J) {
                          var Y = "";
                          try {
                            Y = null != G.img ? String(G.img) : "";
                          } catch (e) {
                            Y = "";
                          }
                          if ((Y = String(Y || "").trim())) {
                            var W = RMCore(Y),
                              X = "";
                            try {
                              X = null != G.name ? String(G.name) : "";
                            } catch (e) {
                              X = "";
                            }
                            X = String(X || "").trim();
                            var Q = "";
                            try {
                              var ee =
                                "function" == typeof window.rmBuildLaniakeaPopupData
                                  ? window.rmBuildLaniakeaPopupData(G)
                                  : null;
                              Q = ee && null != ee.desc ? String(ee.desc) : null != G.desc ? String(G.desc) : "";
                            } catch (e) {
                              try {
                                Q = null != G.desc ? String(G.desc) : "";
                              } catch (e) {
                                Q = "";
                              }
                            }
                            ((Q = String(Q || "").trim()), e.push({ id: J, time: Z, src: W, title: X, desc: Q }));
                          }
                        }
                      }
                    } catch (e) {}
                    return e;
                  }
                  if ("universe" === a) {
                    try {
                      for (
                        var te =
                            "undefined" != typeof json_universe && json_universe && json_universe.features
                              ? json_universe.features
                              : [],
                          re = 0;
                        re < te.length;
                        re++
                      ) {
                        var ae = te[re],
                          ne = ae && ae.properties ? ae.properties : {},
                          ie = k(ne);
                        if (ie) {
                          var oe = "";
                          try {
                            oe = null != ne.img ? String(ne.img) : "";
                          } catch (e) {
                            oe = "";
                          }
                          if ((oe = String(oe || "").trim())) {
                            var le = RMCore(oe),
                              se = "";
                            try {
                              se = null != ne.name ? String(ne.name) : "";
                            } catch (e) {
                              se = "";
                            }
                            se = String(se || "").trim();
                            var ce = "";
                            try {
                              var ue =
                                "function" == typeof window.rmBuildUniversePopupData
                                  ? window.rmBuildUniversePopupData(ne)
                                  : null;
                              ce = ue && null != ue.desc ? String(ue.desc) : null != ne.desc ? String(ne.desc) : "";
                            } catch (e) {
                              try {
                                ce = null != ne.desc ? String(ne.desc) : "";
                              } catch (e) {
                                ce = "";
                              }
                            }
                            ((ce = String(ce || "").trim()),
                              e.push({ id: ie, time: re, src: le, title: se, desc: ce }));
                          }
                        }
                      }
                    } catch (e) {}
                    return e;
                  }
                  var pe = "mars" === a ? ".rm-mars-type-cb" : ".rm-moon-type-cb",
                    de = document.querySelectorAll(pe),
                    me = [];
                  if (de && de.length)
                    for (var fe = 0; fe < de.length; fe++) {
                      var ye = de[fe];
                      if (ye && ye.checked) {
                        var ge = String(ye.getAttribute("data-t") || "").trim();
                        ge && me.push(ge);
                      }
                    }
                  else {
                    var ve = "mars" === a ? window.layer_mars_types || null : window.layer_moon_types || null;
                    if (ve) for (var he in ve) Object.prototype.hasOwnProperty.call(ve, he) && me.push(String(he));
                  }
                  for (var we = 0; we < me.length; we++) {
                    var _e = String(me[we] || "").trim();
                    if (_e && "Rover tracks" !== _e && "Volcano" !== _e && "Pole" !== _e) {
                      var Se = null;
                      (Se =
                        "moon" === a
                          ? window.layer_moon_types
                            ? window.layer_moon_types[_e]
                            : null
                          : window.layer_mars_types
                            ? window.layer_mars_types[_e]
                            : null) &&
                        Se.eachLayer &&
                        Se.eachLayer(function (t) {
                          try {
                            var r = t && t.feature && t.feature.properties ? t.feature.properties : {},
                              n = r.date,
                              i = n ? new Date(n) : null;
                            if (!i || isNaN(i.getTime())) return;
                            var o = k(r);
                            if (!o) return;
                            var l = "";
                            try {
                              l = null != r.img ? String(r.img) : "";
                            } catch (e) {
                              l = "";
                            }
                            var s = RMCore((l = String(l || "").trim())),
                              c = "";
                            try {
                              c = null != r.name ? String(r.name) : null != r.ms_name ? String(r.ms_name) : "";
                            } catch (e) {
                              c = "";
                            }
                            c = String(c || "").trim();
                            var u = "";
                            try {
                              var p = "function" == typeof rmSpacePopupSchema ? rmSpacePopupSchema(r, a) : null;
                              u = p
                                ? String(null != p.__rm_desc_full ? p.__rm_desc_full : null != p.desc ? p.desc : "")
                                : "";
                            } catch (e) {
                              try {
                                u = null != r.desc ? String(r.desc) : "";
                              } catch (e) {
                                u = "";
                              }
                            }
                            ((u = String(u || "").trim()),
                              e.push({ id: o, time: i.getTime(), src: s, title: c, desc: u }));
                          } catch (e) {}
                        });
                    }
                  }
                } catch (e) {}
                return (
                  e.sort(function (e, t) {
                    return e.time - t.time;
                  }),
                  e
                );
              })();
            else if (
              c &&
              window.rmCountriesNavData &&
              "function" == typeof window.rmCountriesNavData.getRootLayer &&
              "function" == typeof window.rmCountriesNavData.collectItems
            ) {
              try {
                ((p = window.rmCountriesNavData.getRootLayer()), (u = window.rmCountriesNavData.collectItems(p, i)));
              } catch (e) {
                u = [];
              }
              if (o.indexOf("city-") === 0 && i === "img") {
                try {
                  var cityFeatures =
                      typeof json_cities !== "undefined" && json_cities && json_cities.features
                        ? json_cities.features
                        : [],
                    cityItems = [];
                  function cityNavSlug(value) {
                    return String(value == null ? "" : value)
                      .trim()
                      .toLowerCase()
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .replace(/[’']/g, "")
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-+|-+$/g, "");
                  }
                  for (var cityIndex = 0; cityIndex < cityFeatures.length; cityIndex++) {
                    var cityFeature = cityFeatures[cityIndex],
                      cityProps = cityFeature && cityFeature.properties ? cityFeature.properties : {},
                      cityId = String(cityProps.id || cityProps.name || "").trim(),
                      cityName = String(cityProps.name || "").trim(),
                      cityCountry = String(cityProps.country || "").trim();
                    if (!cityId || !cityName || !cityCountry) continue;
                    cityItems.push({
                      id: cityId,
                      name: cityName,
                      title: cityName,
                      desc: String(cityProps.__rm_desc_full || cityProps.desc || "").trim(),
                      src: RMCore(
                        "images/cities/" + cityNavSlug(cityName) + "-" + cityNavSlug(cityCountry) + ".jpg",
                      ),
                    });
                  }
                  cityItems.sort(function (left, right) {
                    var leftName = String(left.name || "").toLowerCase(),
                      rightName = String(right.name || "").toLowerCase();
                    if (leftName < rightName) return -1;
                    if (leftName > rightName) return 1;
                    return String(left.id || "").localeCompare(String(right.id || ""));
                  });
                  if (cityItems.length) u = cityItems;
                } catch (_eCityLightboxItems) {}
              }
              try {
                u = (u || []).filter(function (e) {
                  return e && String(e.src || "").trim();
                });
              } catch (e) {}
            }
            if (!u || !u.length)
              return t > 0
                ? setTimeout(function () {
                    attachLbNav(t - 1);
                  }, 120)
                : void 0;
            for (var d = -1, m = 0; m < u.length; m++)
              if (String(u[m].id) === o) {
                d = m;
                break;
              }
            if (d < 0 && c && o.indexOf("eez-") === 0) {
              var countryId = "country-" + o.slice(4);
              for (var countryIndex = 0; countryIndex < u.length; countryIndex++)
                if (String(u[countryIndex].id) === countryId) {
                  d = countryIndex;
                  break;
                }
            }
            if (d < 0)
              return t > 0
                ? setTimeout(function () {
                    attachLbNav(t - 1);
                  }, 120)
                : void 0;
            try {
              lbSeed = null;
            } catch (e) {}
            try {
              s.style.position = s.style.position || "relative";
            } catch (e) {}
            var f = -1,
              y = 1;
            if ((("solar" !== a && "stars" !== a) || ((f = 1), (y = -1)), "milkyway" === a))
              try {
                for (var g = -1, v = -1, h = 0; h < u.length; h++) {
                  var w = u[h] || {},
                    _ = String(w.id || "").toLowerCase(),
                    S = String(w.title || "").toLowerCase();
                  if (
                    (g < 0 && (-1 !== _.indexOf("earth") || -1 !== S.indexOf("earth") || "earth" === _) && (g = h),
                    v < 0 &&
                      (-1 !== _.indexOf("sag") ||
                        -1 !== S.indexOf("sag") ||
                        -1 !== _.indexOf("sgr") ||
                        -1 !== S.indexOf("sgr")) &&
                      (v = h),
                    g >= 0 && v >= 0)
                  )
                    break;
                }
                g >= 0 && v >= 0 ? (g < v ? ((f = 1), (y = -1)) : ((f = -1), (y = 1))) : ((f = 1), (y = -1));
              } catch (e) {
                ((f = 1), (y = -1));
              }
            (s.appendChild(P(-1, f)), s.appendChild(P(1, y)));
            try {
              var b = function (e) {
                if (e)
                  if ("ArrowLeft" === e.key) {
                    e.preventDefault();
                    try {
                      e.stopPropagation();
                    } catch (e) {}
                    try {
                      e.stopImmediatePropagation();
                    } catch (e) {}
                    C(d + f, __rmKeepPopup);
                  } else if ("ArrowRight" === e.key) {
                    e.preventDefault();
                    try {
                      e.stopPropagation();
                    } catch (e) {}
                    try {
                      e.stopImmediatePropagation();
                    } catch (e) {}
                    C(d + y, __rmKeepPopup);
                  }
              };
              (document.addEventListener("keydown", b, !0), (s.__rmLbOnKey = b));
            } catch (e) {}
            C(d, __rmKeepPopup);
          }
        }
        function RMCore(e) {
          return (e = String(null == e ? "" : e).trim()) ? (-1 !== e.indexOf("/") ? e : "images/space/" + e) : "";
        }
        function k(e) {
          try {
            var t = e && (null != e.id ? e.id : null != e.seq ? e.seq : "");
            return String(null == t ? "" : t).trim();
          } catch (e) {
            return "";
          }
        }
        function C(e, keepPopup) {
          try {
            var previousIndex = d,
              previousItem = u[previousIndex],
              previousId = String((previousItem && previousItem.id) || "").trim();
            e = (e + u.length) % u.length;
            var t = u[(d = e)];
            if(!t)return;
            var targetId = String((t && t.id) || "").trim(),
              isCityLightboxItem = c && targetId.indexOf("city-") === 0,
              cityDirection =
                e === (previousIndex + 1) % u.length
                  ? 1
                  : e === (previousIndex - 1 + u.length) % u.length
                    ? -1
                    : 0;
            try {
              if (!lbDetailPanel(t,c,a)) (function (e) {
                try {
                  if (!(e = String(null == e ? "" : e).trim())) return;
                  if (c) {
                    try {
                      if (window.rmOpenEarthDetail && window.rmOpenEarthDetail(e)) return;
                      if (window.rmOpenEarthGlobeDetail && window.rmOpenEarthGlobeDetail(e)) return;
                      if(isCityLightboxItem)return;
                    } catch (_eEarthLightboxSync) {}
                    try {
                      var t = p;
                      try {
                        !t &&
                          window.rmCountriesNavData &&
                          "function" == typeof window.rmCountriesNavData.getRootLayer &&
                          (t = window.rmCountriesNavData.getRootLayer());
                      } catch (P) {}
                      var r = null;
                      try {
                        window.rmCountriesNavData &&
                          "function" == typeof window.rmCountriesNavData.findLayerById &&
                          (r = window.rmCountriesNavData.findLayerById(t, e));
                      } catch (N) {
                        r = null;
                      }
                      if (!r) return;
                      var n = window.map || null,
                        i = null;
                      try {
                        r && r.getLatLng && (i = r.getLatLng());
                      } catch (j) {}
                      try {
                        !i && r && r.getBounds && (i = rmNavigationPolygonAnchor(r));
                      } catch (x) {}
                      var o = r && r.feature && r.feature.properties ? r.feature.properties : null,
                        l = "countries";
                      try {
                        r && r.__rmRouteKey
                          ? (l = String(r.__rmRouteKey))
                          : o && o.__rm_route
                            ? (l = String(o.__rm_route))
                            : t && t.options && "layer_eez_map" === String(t.options.layerName || "") && (l = "eez");
                      } catch (A) {}
                      var s = "earth",
                        u = "";
                      try {
                        "function" == typeof window.rmSlugForFeature &&
                          (u = String(window.rmSlugForFeature(l, o) || "").trim());
                      } catch (z) {}
                      (!u && o && (u = String(o.slug || o.id || o.s_id || o.name || o.title || "").trim()),
                        (u = (function (e) {
                          try {
                            var t = String(null == e ? "" : e)
                              .trim()
                              .toLowerCase();
                            if (!t) return "";
                            try {
                              t.normalize && (t = t.normalize("NFKD").replace(/[\u0300-\u036f]/g, ""));
                            } catch (e) {}
                            return t.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
                          } catch (e) {
                            return "";
                          }
                        })(u)));
                      try {
                        n && n.closePopup && n.closePopup();
                      } catch (O) {}
                      try {
                        (window.innerWidth || 0) <= 700 && i && n && n.panTo && n.panTo(i);
                      } catch (D) {}
                      try {
                        if (r && r.__rmEnsurePopup)
                          try {
                            r.__rmEnsurePopup();
                          } catch (T) {}
                        if (r && r.openPopup && i) r.openPopup(i);
                        else if (r && r.openPopup) r.openPopup();
                        else if (r && r._popup && n && i) {
                          try {
                            r._popup.setLatLng(i);
                          } catch (F) {}
                          r._popup.openOn(n);
                        }
                      } catch (E) {}
                      try {
                        var detail = r && r.getPopup && r.getPopup(), el = detail && detail.getElement && detail.getElement();
                        if ((l === "countries" || l === "eez" || l === "earth") && r.setStyle && window.rmSelectLayer) { window.__rmLbSelectedPolygon = r; window.rmSelectLayer(r); }
                      } catch (_selectionError) {}
                      if (u)
                        try {
                          var d = new URLSearchParams(location.search || ""),
                            m = "";
                          try {
                            (d.has("lb") ? (m = "lb") : d.has("lbf") ? (m = "lbf") : d.has("lbc") && (m = "lbc"),
                              d.delete("lb"),
                              d.delete("lbf"),
                              d.delete("lbc"));
                          } catch (B) {}
                          try {
                            n && n.getZoom && d.set("z", String(n.getZoom()));
                          } catch (q) {}
                          try {
                            var f = i || (n && n.getCenter ? n.getCenter() : null);
                            f && (d.set("lat", Number(f.lat).toFixed(6)), d.set("lng", Number(f.lng).toFixed(6)));
                          } catch (I) {}
                          try {
                            if ("eez" === l) {
                              var y = String(d.get("v") || "")
                                .split("-")
                                .map(function (e) {
                                  return String(e).trim();
                                })
                                .filter(Boolean);
                              (-1 === y.indexOf("3") && y.push("3"), d.set("v", y.join("-")));
                            }
                          } catch (M) {}
                          var g = d.toString();
                          m && (g = g ? g + "&" + m : m);
                          var v = "";
                          try {
                            v = location && location.hash ? String(location.hash) : "";
                          } catch (R) {
                            v = "";
                          }
                          history.replaceState(
                            null,
                            "",
                            "/" + s + "/" + encodeURIComponent(u) + (g ? "?" + g : "") + v,
                          );
                          try {
                            "function" == typeof window.rmStorePopupLatLng && i && window.rmStorePopupLatLng(s, u, i);
                          } catch (U) {}
                        } catch (H) {}
                    } catch (K) {}
                    return;
                  }
                  if (!a) return;
                  if(window.rmOpenAstroDetail&&window.rmOpenAstroDetail(a,e))return;
                  function h(t) {
                    var r = null;
                    try {
                      if (!t || !t.eachLayer) return null;
                      t.eachLayer(function (t) {
                        try {
                          if (r) return;
                          var a = (function (e) {
                            try {
                              var t = e && (null != e.id ? e.id : null != e.seq ? e.seq : "");
                              return String(null == t ? "" : t).trim();
                            } catch (e) {
                              return "";
                            }
                          })(t && t.feature && t.feature.properties ? t.feature.properties : {});
                          a && a === e && (r = t);
                        } catch (e) {}
                      });
                    } catch (e) {}
                    return r;
                  }
                  var w = null;
                  if ("moon" === a) {
                    var _ = window.layer_moon_types || null;
                    if (_) for (var S in _) if (Object.prototype.hasOwnProperty.call(_, S) && (w = h(_[S]))) break;
                    !w && window.layer_moon && window.layer_moon.eachLayer && (w = h(window.layer_moon));
                  } else if ("mars" === a) {
                    var b = window.layer_mars_types || null;
                    if (b) for (var RMCore in b) if (Object.prototype.hasOwnProperty.call(b, RMCore) && (w = h(b[RMCore]))) break;
                    !w && window.layer_mars && window.layer_mars.eachLayer && (w = h(window.layer_mars));
                  } else
                    "solar" === a
                      ? window.layer_balls && (w = h(window.layer_balls))
                      : "stars" === a
                        ? window.layer_stars && (w = h(window.layer_stars))
                        : "milkyway" === a
                          ? window.layer_milkyway_0 && (w = h(window.layer_milkyway_0))
                          : "laniakea" === a && window.layer_laniakea && (w = h(window.layer_laniakea));
                  if (!w) return;
                  var k = window.map || null;
                  try {
                    k && k.closePopup && k.closePopup();
                  } catch (V) {}
                  var C = null;
                  try {
                    w && w.getLatLng && (C = w.getLatLng());
                  } catch (Z) {}
                  try {
                    !C && w && w.getBounds && (C = rmNavigationPolygonAnchor(w));
                  } catch ($) {}
                  try {
                    (window.innerWidth || 0) <= 700 && C && k && k.panTo && k.panTo(C);
                  } catch (G) {}
                  try {
                    if (w && w.__rmEnsurePopup) w.__rmEnsurePopup();
                    
                    if (w && w.openPopup) w.openPopup();
                    else if (w && w._popup && k && C) {
                      try {
                        w._popup.setLatLng(C);
                      } catch (J) {}
                      w._popup.openOn(k);
                    }
                  } catch (Y) {}
                } catch (W) {}
              })(t && null != t.id ? t.id : "");
            } catch (e) {}
            if (isCityLightboxItem && !lbDetailPanel(t,c,a) && previousId && previousId !== targetId && cityDirection) {
              try {
                if (window.rmCountriesPopupNav) window.rmCountriesPopupNav(previousId, cityDirection);
              } catch (_eCityLightboxNav) {}
            }
            // The currently displayed item is the only one the repair loop may restore.
            lightboxRoot.__rmLbEnsureDetail=function(panelOnly){
              if((lightboxRoot.__rmLbClosed&&!panelOnly)||location.pathname.split("/").filter(Boolean)[0]!==lbMapKey)return;
              var item=u[d];if(!item)return;
              if(!lbDetailPanel(item,c,a)){
                try {
                  if(c){
                    if(!(window.rmOpenEarthDetail&&window.rmOpenEarthDetail(item.id))&&window.rmOpenEarthGlobeDetail)window.rmOpenEarthGlobeDetail(item.id);
                  }else if(window.rmOpenAstroDetail)window.rmOpenAstroDetail(a,item.id);
                }catch(_err){}
              }
              if(lbMode&&!panelOnly){
                var params=new URLSearchParams(location.search||"");
                if(!params.has(lbMode)) {params.delete("lb");params.delete("lbf");params.delete("lbc");params.set(lbMode,"");history.replaceState(history.state,"",location.pathname+"?"+params.toString().replace(new RegExp("(^|&)"+lbMode+"=(?=&|$)"),"$1"+lbMode)+location.hash);}
              }
              return !!lbDetailPanel(item,c,a);
            };
            lightboxRoot.__rmLbEnsureDetail();
            if(!lightboxRoot.__rmLbWatch)lightboxRoot.__rmLbWatch=setInterval(function(){
              if(lightboxRoot.__rmLbClosed||!lightboxRoot.isConnected){clearInterval(lightboxRoot.__rmLbWatch);return;}
              if(lightboxRoot.isConnected&&lightboxRoot.__rmLbEnsureDetail)lightboxRoot.__rmLbEnsureDetail();
            },300);
            try {
              var r = s.querySelector(".lb-title");
              r && (r.textContent = String(t.title || ""));
            } catch (e) {}
            try {
              var n = s.querySelector("img");
              n && ((n.src = String(t.src || "")), (n.alt = ""));
            } catch (e) {}
            try {
              var i = s.querySelector(".lb-desc");
              if (i) {
                var o = String(t.desc || "").trim();
                if (o) {
                  try {
                    var l = document.createElement("textarea");
                    ((l.innerHTML = o), (o = l.value));
                  } catch (e) {}
                  ((i.innerHTML = o), (i.style.display = ""));
                } else ((i.innerHTML = ""), (i.style.display = "none"));
              }
            } catch (e) {}
          } catch (e) {}
        }
        function P(e, t) {
          var r = document.createElement("button");
          return (
            (r.type = "button"),
            (r.className = "rm-lb-arrow rm-lb-" + (e < 0 ? "prev" : "next")),
            (r.textContent = e < 0 ? "‹" : "›"),
            (r.style.position = "absolute"),
            (r.style.top = "50%"),
            (r.style.transform = "translateY(-50%)"),
            (r.style.width = "44px"),
            (r.style.height = "44px"),
            (r.style.borderRadius = "22px"),
            (r.style.border = "0"),
            (r.style.cursor = "pointer"),
            (r.style.zIndex = "10000001"),
            (r.style.background = "rgba(0,0,0,0.45)"),
            (r.style.color = "#fff"),
            (r.style.fontSize = "34px"),
            (r.style.lineHeight = "44px"),
            (r.style.textAlign = "center"),
            (r.style.padding = "0"),
            (r.style.userSelect = "none"),
            (r.style.outline = "none"),
            e < 0 ? (r.style.left = "18px") : (r.style.right = "18px"),
            r.addEventListener("click", function (r) {
              try {
                (r && (r.preventDefault(), r.stopPropagation()), C(d + (null != t ? t : e), __rmKeepPopup));
              } catch (e) {}
            }),
            r.addEventListener("mousedown", function (e) {
              try {
                e && (e.preventDefault(), e.stopPropagation());
              } catch (e) {}
            }),
                        r
          );
        }
      }
    } catch (e) {}
    l.appendChild(s);
    try {
      document && document.body && document.body.classList.add("rm-lightbox-open");
      window.__rmLbRouteRestorePending = false;
    } catch (e) {}
    (l.addEventListener("click", a),
      (t = function (e) {
        "Escape" === e.key && a();
      }),
      document.addEventListener("keydown", t),
      document.body.appendChild(l));
    try {
      setTimeout(function () {
        try {
          if(!lightboxRoot.__rmLbClosed&&attachLbNav)attachLbNav();
        } catch (e) {}
      }, 0);
    } catch (e) {}
    requestAnimationFrame(function () {
      if(!lightboxRoot.__rmLbClosed)l.classList.add("show");
    });
  }
  try {
    ((window.openLightbox = n), (window.closeLightbox = a));
  } catch (e) {}
  (function restoreEarthLightboxFromPopup() {
    var isEarthPopup = /^\/earth\//.test(String(location.pathname || ""));
    var isAstronomicalPopup = /^\/(?:solar|moon|mars|stars|milkyway|local-group|laniakea|universe)(?:\/|$)/.test(String(location.pathname || ""));
    if (!isEarthPopup && !isAstronomicalPopup) return;
    var observer = null;
    var interval = null;
    var timeout = null;
    function stop() {
      if (observer) observer.disconnect();
      if (interval) clearInterval(interval);
      if (timeout) clearTimeout(timeout);
    }
    function restore() {
      try {
        var params = new URLSearchParams(location.search || "");
        var mode = params.has("lb") ? "lb" : params.has("lbf") ? "lbf" : params.has("lbc") ? "lbc" : "";
        if (document.querySelector(".rm-lightbox")) return stop();
        if (!mode) return;
        var selector = mode === "lb" ? ".rm-pop .rm-pop-photo" : mode === "lbf" ? ".rm-pop .rm-pop-flag" : ".rm-pop .rm-pop-coat";
        var photo = document.querySelector(selector);
        if (!photo && mode === "lb" && isEarthPopup) {
          var earthViewIds = String(params.get("v") || "").split("-");
          var fallbackSelector = earthViewIds.indexOf("6") !== -1
            ? ".rm-pop .rm-pop-coat"
            : earthViewIds.indexOf("5") !== -1
              ? ".rm-pop .rm-pop-flag"
              : "";
          if (fallbackSelector) photo = document.querySelector(fallbackSelector);
        }
        if (!photo) return;
        var detail=photo.closest(".pop-wrap"),routeParts=location.pathname.split("/").filter(Boolean),routeSlug=routeParts[1];
        if(!detail||!routeSlug)return;
        var detailId=detail.getAttribute("data-rm-id"),detailTitle=detail.querySelector(".pop-title");
        function slug(v){return String(v||"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"");}
        var actual=[slug(detailId),slug(detailTitle&&detailTitle.textContent),window.rmSlugForFeature&&window.rmSlugForFeature(routeParts[0],{id:detailId,name:detailTitle&&detailTitle.textContent})];
        if(actual.indexOf(slug(decodeURIComponent(routeSlug)))===-1)return;
        var src = String(photo.getAttribute("data-rm-full") || photo.getAttribute("src") || "").trim();
        if (!src || typeof window.openLightbox !== "function") return;
        var imageKind = String(photo.getAttribute("data-rm-kind") || "img").trim().toLowerCase();
        var popup = photo.closest(".rm-pop");
        var heading = popup && popup.querySelector("h1,h2,h3,h4,.rm-pop-title,.pop-title");
        var title = String((heading && heading.textContent) || "").trim();
        var content = photo.closest(".pop-wrap");
        var description = content && content.querySelector(".pop-desc,.rm-pop-desc");
        var wrap = photo.closest(".pop-wrap");
        var id = wrap && wrap.getAttribute("data-rm-id");
        var space = wrap && String(wrap.getAttribute("data-rm-space") || "").trim();
        if (isAstronomicalPopup && id && mode === "lb" && space)
          window.__rmLbNavPending = { space: space, id: String(id), kind: "img" };
        else if (id && wrap.getAttribute("data-rm-nav") === "countries")
          window.__rmLbNavPending = {
            nav: "countries",
            id: String(id),
            kind:
              imageKind === "flag" || mode === "lbf"
                ? "flag"
                : imageKind === "coat" || mode === "lbc"
                  ? "coat"
                  : "img",
            keepPopup: false,
          };
        window.openLightbox(
          new URL(src, location.origin + "/").href,
          title,
          title,
          String((description && description.textContent) || ""),
        );
        stop();
      } catch (_eRestoreEarthLb) {}
    }
    window.rmRestoreLightboxFromPopup=restore;
    var bootParams=new URLSearchParams(location.search||"");
    if(bootParams.has("lb")||bootParams.has("lbf")||bootParams.has("lbc")){
      observer = new MutationObserver(restore);
      observer.observe(document.documentElement, { childList: true, subtree: true });
      interval = setInterval(restore, 120);
      timeout = setTimeout(stop, 75000);
      restore();
    }
  })();
  document.addEventListener(
    "click",
    function (t) {
      var r = t.target && t.target.closest ? t.target.closest("img") : null;
      if (r) {
        var a = null;
        try {
          a = r.closest ? r.closest(".mm-popup, .mm-popup-content, .rm-countries-globe-popup") : null;
        } catch (e) {}
        if (a && (!r.classList || !r.classList.contains("mm-marker-icon"))) {
          (t.preventDefault(), t.stopPropagation());
          var i = "";
          try {
            i = String(r.getAttribute("data-rm-kind") || "")
              .trim()
              .toLowerCase();
          } catch (e) {
            i = "";
          }
          if (
            i &&
            ("photo" === i && (i = "img"), "space" === i && (i = "img"), "img" === i || "flag" === i || "coat" === i)
          ) {
            var o = (function (e) {
              try {
                if (!e) return "";
                var t = e.getAttribute && e.getAttribute("data-rm-full");
                return t ? String(t) : e.src || "";
              } catch (t) {
                return e && e.src ? e.src : "";
              }
            })(r);
            if (o) {
              var l = "",
                s = "";
              try {
                var c = r.closest ? r.closest(".mm-popup, .rm-countries-globe-popup") : null;
                c || (c = r.closest ? r.closest(".mm-popup-content") : null);
                try {
                  var u = r.closest ? r.closest(".pop-wrap") : null;
                  u && u.getAttribute && (s = String(u.getAttribute("data-rm-desc") || "").trim());
                } catch (e) {}
                var p = c ? c.querySelector(".pop-title") : null;
                if ((p && (l = String(p.textContent || "").trim()), !s)) {
                  var d = c ? c.querySelector(".pop-desc") : null;
                  d && (s = String(d.textContent || "").trim());
                }
                if (!s)
                  try {
                    var m = r.closest ? r.closest(".pop-wrap") : null,
                      f =
                        m && m.getAttribute
                          ? String(m.getAttribute("data-rm-space") || "")
                              .trim()
                              .toLowerCase()
                          : "",
                      y = m && m.getAttribute ? String(m.getAttribute("data-rm-id") || "").trim() : "";
                    if (f && y) {
                      var g = [];
                      if (
                        ("moon" === f
                          ? (g =
                              "undefined" != typeof json_moon && json_moon && json_moon.features
                                ? json_moon.features
                                : [])
                          : "mars" === f
                            ? (g =
                                "undefined" != typeof json_mars && json_mars && json_mars.features
                                  ? json_mars.features
                                  : [])
                            : "solar" === f
                              ? (g =
                                  "undefined" != typeof json_solar && json_solar && json_solar.features
                                    ? json_solar.features
                                    : [])
                              : "stars" === f
                                ? (g =
                                    "undefined" != typeof json_stars && json_stars && json_stars.features
                                      ? json_stars.features
                                      : [])
                                : "milkyway" === f || "milkyway" === f
                                  ? (g =
                                      "undefined" != typeof json_milkyway_0 &&
                                      json_milkyway_0 &&
                                      json_milkyway_0.features
                                        ? json_milkyway_0.features
                                        : "undefined" != typeof json_milkyway && json_milkyway && json_milkyway.features
                                          ? json_milkyway.features
                                          : [])
                                  : "localgroup" === f || "local-group" === f
                                    ? (g =
                                        "undefined" != typeof json_localgroup &&
                                        json_localgroup &&
                                        json_localgroup.features
                                          ? json_localgroup.features
                                          : [])
                                    : "laniakea" === f
                                      ? (g =
                                          "undefined" != typeof json_laniakea && json_laniakea && json_laniakea.features
                                            ? json_laniakea.features
                                            : [])
                                      : "universe" === f &&
                                        (g =
                                          "undefined" != typeof json_universe && json_universe && json_universe.features
                                            ? json_universe.features
                                            : []),
                        g && g.length)
                      )
                        for (var v = 0; v < g.length; v++) {
                          var h = g[v],
                            w = h && h.properties ? h.properties : {},
                            _ = "";
                          try {
                            _ = null != w.id ? String(w.id) : null != w.seq ? String(w.seq) : "";
                          } catch (e) {
                            _ = "";
                          }
                          if ((_ = String(_ || "").trim()) === y) {
                            try {
                              if (
                                ("localgroup" !== f && "local-group" !== f) ||
                                "function" != typeof window.rmBuildLocalGroupPopupData
                              )
                                if ("laniakea" === f && "function" == typeof window.rmBuildLaniakeaPopupData) {
                                  var S = window.rmBuildLaniakeaPopupData(w);
                                  s = S && null != S.desc ? String(S.desc) : "";
                                } else if ("universe" === f && "function" == typeof window.rmBuildUniversePopupData) {
                                  var b = window.rmBuildUniversePopupData(w);
                                  s = b && null != b.desc ? String(b.desc) : "";
                                } else {
                                  var RMCore =
                                    "function" != typeof rmSpacePopupSchema ||
                                    ("moon" !== f && "mars" !== f && "solar" !== f && "stars" !== f && "milkyway" !== f)
                                      ? null
                                      : rmSpacePopupSchema(w, f);
                                  s = String(
                                    RMCore &&
                                      null !=
                                        (null != RMCore.__rm_desc_full ? RMCore.__rm_desc_full : null != RMCore.desc ? RMCore.desc : null)
                                      ? null != RMCore.__rm_desc_full
                                        ? RMCore.__rm_desc_full
                                        : RMCore.desc
                                      : null != w.desc
                                        ? w.desc
                                        : null != w.s_desc
                                          ? w.s_desc
                                          : null != w.description
                                            ? w.description
                                            : null != w.s_description
                                              ? w.s_description
                                              : "",
                                  ).trim();
                                }
                              else {
                                var k = window.rmBuildLocalGroupPopupData(w);
                                s = k && null != k.desc ? String(k.desc) : "";
                              }
                            } catch (e) {}
                            break;
                          }
                        }
                    }
                  } catch (e) {}
              } catch (e) {}
              try {
                var C = (function () {
                  try {
                    var e = "undefined" != typeof window && window.baseMaps ? window.baseMaps : null,
                      t =
                        "undefined" != typeof window && window.map
                          ? window.map
                          : "undefined" != typeof map
                            ? map
                            : null;
                    if (e && t && t.hasLayer)
                      for (var r in e)
                        if (Object.prototype.hasOwnProperty.call(e, r) && e[r] && t.hasLayer(e[r])) return String(r);
                  } catch (e) {}
                  try {
                    if ("undefined" != typeof window && window.__rmLastBasemapName)
                      return String(window.__rmLastBasemapName || "");
                  } catch (e) {}
                  try {
                    return (
                      (r = (function () {
                        try {
                          var e = (location && location.pathname ? String(location.pathname) : "")
                              .replace(/^\/+/, "")
                              .split("/"),
                            t = e[0] || "";
                          return "layer" === String(t).toLowerCase() && e[1]
                            ? String(e[1] || "").toLowerCase()
                            : String(t || "").toLowerCase();
                        } catch (e) {
                          return "";
                        }
                      })()),
                      String(
                        {
                          earth: "Earth",
                          countries: "Countries",
                          eez: "Territories",
                          flags: "National Flags",
                          coats: "Coats of Arms",
                          measure: "Measure",
                          gallery: "Gallery",
                          moon: "Moon",
                          mars: "Mars © NASA MOLA",
                          solar: "Solar System",
                          stars: "Nearest Stars",
                          milkyway: "Milky Way",
                          laniakea: "Laniakea Supercluster",
                          universe: "Universe",
                        }[r] || "",
                      )
                    );
                  } catch (e) {}
                  return "";
                })();
                if (C && l) {
                  var P = " - " + C;
                  l.slice(-P.length) === P && (l = l.slice(0, -P.length).trim());
                }
              } catch (e) {}
              var N = r.closest ? r.closest(".pop-wrap") : null,
                j = N && N.getAttribute ? String(N.getAttribute("data-rm-id") || "") : "",
                T = N && N.getAttribute ? String(N.getAttribute("data-rm-type") || "").trim().toLowerCase() : "";
              if ((j = String(j || "").trim())) {
                if (("flag" === T && "flag" === i) || ("coat" === T && "coat" === i)) e({ lb: !0 });
                else "img" === i ? e({ lb: !0 }) : "flag" === i ? e({ lbf: !0 }) : "coat" === i && e({ lbc: !0 });
              }
              try {
                var x = null;
                try {
                  x = r.closest ? r.closest(".pop-wrap") : null;
                } catch (e) {
                  x = null;
                }
                if (x && x.getAttribute) {
                  var A = String(x.getAttribute("data-rm-space") || "").trim();
                  "milkyway" === String(A).toLowerCase() && (A = "milkyway");
                  var z = String(x.getAttribute("data-rm-nav") || "")
                      .trim()
                      .toLowerCase(),
                    O = String(x.getAttribute("data-rm-id") || "").trim();
                  A && O && "img" === i
                    ? (window.__rmLbNavPending = { space: A, id: O, kind: i })
                    : "countries" === z &&
                      O &&
                      (window.__rmLbNavPending = {
                        nav: z,
                        id: O,
                        kind: i,
                        keepPopup: false,
                      });
                }
              } catch (e) {}
              n(o, r.alt || "", l, s);
            }
          }
        }
      }
    },
    !0,
  );
})(),
  (function () {
    function e() { return; }
    "undefined" != typeof map &&
      map &&
      map.on &&
      ((window.rmCountriesNavData = window.rmCountriesNavData || {}),
      (window.rmCountriesNavData.pickId = function (e) {
        try {
          var t =
            e &&
            ((null != e.id ? e.id : null) ||
              (null != e.s_id ? e.s_id : null) ||
              (null != e.code2 ? e.code2 : null) ||
              (null != e.iso2 ? e.iso2 : null) ||
              (null != e.iso_a2 ? e.iso_a2 : null) ||
              (null != e.code ? e.code : null));
          return (
            !(t = String(null == t ? "" : t).trim()) && e && null != e.name && (t = String(e.name || "").trim()),
            t
          );
        } catch (e) {
          return "";
        }
      }),
      (window.rmCountriesNavData.pickName = function (e) {
        try {
          return String(e && null != e.name ? e.name : "").trim();
        } catch (e) {
          return "";
        }
      }),
      (window.rmCountriesNavData.pickDesc = function (e) {
        try {
          return String(
            e &&
              (null != e.desc
                ? e.desc
                : null != e.s_desc
                  ? e.s_desc
                  : null != e.description
                    ? e.description
                    : null != e.s_description
                      ? e.s_description
                      : ""),
          ).trim();
        } catch (e) {
          return "";
        }
      }),
      (window.rmCountriesNavData.pickCode = function (e, t) {
        try {
          t = String(t || "")
            .trim()
            .toLowerCase();
          var r;
          return (
            (r =
              "coat" === t
                ? e && (null != e.coat ? e.coat : null != e.s_coats ? e.s_coats : null != e.code2 ? e.code2 : e.s_kod)
                : "flag" === t
                  ? e && (null != e.flag ? e.flag : null != e.s_flags ? e.s_flags : null != e.code2 ? e.code2 : e.s_kod)
                  : e && (null != e.code2 ? e.code2 : null != e.flag ? e.flag : null != e.s_kod ? e.s_kod : e.s_flags)),
            String(null == r ? "" : r)
              .trim()
              .toLowerCase()
          );
        } catch (e) {
          return "";
        }
      }),
      (window.rmCountriesNavData.itemSrc = function (e, t) {
        try {
          if (
            "flag" ===
            (t = String(t || "")
              .trim()
              .toLowerCase())
          ) {
            var r = window.rmCountriesNavData.pickCode(e, "flag");
            return r ? "markers/flags/" + r + ".svg" : "";
          }
          if ("coat" === t) {
            var a = window.rmCountriesNavData.pickCode(e, "coat");
            return a ? "markers/coats/" + a + ".svg" : "";
          }
          var n = String(e && null != e.img ? e.img : "").trim();
          if (n) return -1 !== n.indexOf("/") ? n : "images/space/" + n;
          var i = window.rmCountriesNavData.pickCode(e, "img");
          return i ? "images/countries/" + i + ".jpg" : "";
        } catch (e) {
          return "";
        }
      }),
      (window.rmCountriesNavData.isNavRoot = function (e) {
        try {
          if (!e) return !1;
          if (e.collectNavItems && e.findFeatureById && e.openFeaturePopupById) return !0;
          if (!e._layers) return !1;
          var t = String((e.options && e.options.layerName) || "")
            .trim()
            .toLowerCase();
          if (
            "layer_staty_1" === t ||
            "layer_eez_map" === t ||
            "layer_capitals" === t ||
            "layer_capitals_spheres" === t ||
            "layer_centroids_map" === t ||
            "layer_centroids_spheres_flags" === t ||
            "layer_coaty_1" === t ||
            "layer_coaty_spheres" === t ||
            "layer_earth_src" === t
          )
            return !0;
          for (var r in e._layers)
            if (Object.prototype.hasOwnProperty.call(e._layers, r)) {
              var a = e._layers[r];
              if (a && a.feature && a.feature.properties) return !0;
            }
        } catch (e) {}
        return !1;
      }),
      (window.rmCountriesNavData.getRootLayer = function () {
        try {
          var ids=String(new URLSearchParams(location.search || "").get("v") || "").split("-");
          var area=ids.includes("3")?"eez":!ids.some(function(id){return /^(4|5|6)$/.test(id);})?"countries":"";
          if(area && /^\/(earth|countries|eez)(\/|$)/.test(location.pathname)){
            return (ids.includes("1")?(area==="eez"?window.layer_eez_globe:window.layer_countries_globe):(area==="eez"?window.layer_eez_map:window.layer_staty_1)) || null;
          }
        } catch (_eAreaRoot) {}
        try {
          for (
            var e = window.map || null,
              t = [
                "undefined" != typeof window ? window.layer_eez_globe : null,
                "undefined" != typeof window ? window.layer_countries_globe : null,
              ],
              r = 0;
            r < t.length;
            r++
          )
            try {
              if (t[r] && e && e.hasLayer && e.hasLayer(t[r])) return t[r];
            } catch (e) {}
        } catch (e) {}
        try {
          if (window.map && window.map._popup && window.map._popup._source) {
            var a = window.map._popup._source;
            try {
              if (a && a._eventParents)
                for (var n in a._eventParents)
                  if (Object.prototype.hasOwnProperty.call(a._eventParents, n)) {
                    var i = a._eventParents[n];
                    if (window.rmCountriesNavData.isNavRoot(i)) return i;
                  }
            } catch (e) {}
          }
        } catch (e) {}
        try {
          for (
            var o = [
                "undefined" != typeof layer_staty_1 ? layer_staty_1 : null,
                "undefined" != typeof layer_eez_map ? layer_eez_map : null,
                "undefined" != typeof layer_capitals ? layer_capitals : null,
                "undefined" != typeof layer_capitals_spheres ? layer_capitals_spheres : null,
                "undefined" != typeof layer_centroids_map ? layer_centroids_map : null,
                "undefined" != typeof layer_centroids_spheres_flags ? layer_centroids_spheres_flags : null,
                "undefined" != typeof layer_coaty_1 ? layer_coaty_1 : null,
                "undefined" != typeof layer_coaty_spheres ? layer_coaty_spheres : null,
                "undefined" != typeof layer_earth_src ? layer_earth_src : null,
                "undefined" != typeof window ? window.layer_staty_1 : null,
                "undefined" != typeof window ? window.layer_eez_map : null,
                "undefined" != typeof window ? window.layer_capitals : null,
                "undefined" != typeof window ? window.layer_capitals_spheres : null,
                "undefined" != typeof window ? window.layer_centroids_map : null,
                "undefined" != typeof window ? window.layer_centroids_spheres_flags : null,
                "undefined" != typeof window ? window.layer_coaty_1 : null,
                "undefined" != typeof window ? window.layer_coaty_spheres : null,
                "undefined" != typeof window ? window.layer_earth_src : null,
              ],
              l = 0;
            l < o.length;
            l++
          )
            if (window.rmCountriesNavData.isNavRoot(o[l])) return o[l];
        } catch (e) {}
        return null;
      }),
      (window.rmCountriesNavData.collectItems = function (e, t) {
        var r = [];
        try {
          if (e && "function" == typeof e.collectNavItems) return e.collectNavItems(t);
          if (!e || !e._layers) return r;
          for (var a in e._layers)
            if (Object.prototype.hasOwnProperty.call(e._layers, a)) {
              var n = e._layers[a],
                i = n && n.feature && n.feature.properties ? n.feature.properties : null,
                o = window.rmCountriesNavData.pickId(i);
              if (
                o &&
                (e._isEez || String((e.options && e.options.layerName) || "").trim().toLowerCase() === "layer_eez_map") &&
                /^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String((i && i.name) || ""))
              ) continue;
              o &&
                r.push({
                  id: o,
                  name: window.rmCountriesNavData.pickName(i),
                  title: window.rmCountriesNavData.pickName(i),
                  desc: window.rmCountriesNavData.pickDesc(i),
                  src: window.rmCountriesNavData.itemSrc(i, t),
                });
            }
          r.sort(function (e, t) {
            var r = String(e && null != e.name ? e.name : "").toLowerCase(),
              a = String(t && null != t.name ? t.name : "").toLowerCase();
            if (r < a) return -1;
            if (r > a) return 1;
            var n = String(e && null != e.id ? e.id : ""),
              i = String(t && null != t.id ? t.id : "");
            return n < i ? -1 : n > i ? 1 : 0;
          });
        } catch (e) {}
        return r;
      }),
      (window.rmCountriesNavData.findLayerById = function (e, t) {
        try {
          if (!(t = String(null == t ? "" : t).trim()) || !e) return null;
          if ("function" == typeof e.findFeatureById && "function" == typeof e.openFeaturePopupById) {
            var r = e.findFeatureById(t);
            return r
              ? {
                  feature: r,
                  _map: window.map || null,
                  getPopup: function () {
                    return !0;
                  },
                  getBounds: function () {
                    var t = e.getFeatureCenter ? e.getFeatureCenter(r) : null,
                      a =
                        RMCore && RMCore.latLng
                          ? RMCore.latLng((t && t.lat) || 0, (t && t.lon) || 0)
                          : { lat: (t && t.lat) || 0, lng: (t && t.lon) || 0 };
                    return {
                      getCenter: function () {
                        return a;
                      },
                    };
                  },
                  openPopup: function () {
                    e.openFeaturePopupById(t);
                  },
                }
              : null;
          }
          if (!e._layers) return null;
          for (var a in e._layers)
            if (Object.prototype.hasOwnProperty.call(e._layers, a)) {
              var n = e._layers[a],
                i = n && n.feature && n.feature.properties ? n.feature.properties : null,
                o = window.rmCountriesNavData.pickId(i);
              if (o && String(o) === t) return n;
            }
        } catch (e) {}
        return null;
      }),
      (window.rmLegacyCountriesPopupNav = function (e, t) {
        try {
          if (((e = String(null == e ? "" : e).trim()), (t = t < 0 ? -1 : 1), !e)) return;
          try {
            var r =
              window.rmCountriesNavData && window.rmCountriesNavData.getRootLayer
                ? window.rmCountriesNavData.getRootLayer()
                : null;
            if (r && "function" == typeof r.collectNavItems && "function" == typeof r.openFeaturePopupById) {
              for (var a = r.collectNavItems("img"), n = -1, i = 0; i < a.length; i++)
                if (String(a[i] && a[i].id) === e) {
                  n = i;
                  break;
                }
              if (n >= 0 && a.length) {
                var o = a[window.rmObjectNavigation.index(n,a.length,t)],
                  l = String((o && o.id) || "").trim();
                if (l) return void r.openFeaturePopupById(l);
              }
            }
          } catch (RMCore) {}
          try {
            if (
              String(e).indexOf("city-") === 0 &&
              window.layer_countries_globe &&
              "function" == typeof window.layer_countries_globe._openCapitalPopupForFeature &&
              document.querySelector(".rm-countries-globe-capital-popup")
            ) {
              var __cf = null;
              var __cfa =
                "undefined" != typeof json_cities && json_cities && json_cities.features ? json_cities.features : [];
              var __cn = [];
              for (var __ci = 0; __ci < __cfa.length; __ci++) {
                var __cp = __cfa[__ci] && __cfa[__ci].properties ? __cfa[__ci].properties : {};
                var __cid = String(__cp.id || __cp.name || "").trim();
                if (__cid) __cn.push({ id: __cid, name: String(__cp.name || ""), feature: __cfa[__ci] });
              }
              __cn.sort(function (a, b) {
                var an = a.name.toLowerCase(),
                  bn = b.name.toLowerCase();
                return an < bn ? -1 : an > bn ? 1 : 0;
              });
              var __ci2 = -1;
              for (var __ci3 = 0; __ci3 < __cn.length; __ci3++) {
                if (__cn[__ci3].id === e) {
                  __ci2 = __ci3;
                  break;
                }
              }
              if (__ci2 >= 0 && __cn.length) {
                var __cnx = __cn[window.rmObjectNavigation.index(__ci2,__cn.length,t)];
                if (__cnx && __cnx.feature) {
                  window.layer_countries_globe._openCapitalPopupForFeature(__cnx.feature);
                  return;
                }
              }
            }
          } catch (__ecap) {}
          function s(e) {
            try {
              var t =
                e &&
                ((null != e.id ? e.id : null) ||
                  (null != e.s_id ? e.s_id : null) ||
                  (null != e.code2 ? e.code2 : null) ||
                  (null != e.iso2 ? e.iso2 : null) ||
                  (null != e.iso_a2 ? e.iso_a2 : null) ||
                  (null != e.code ? e.code : null));
              return (
                !(t = String(null == t ? "" : t).trim()) && e && null != e.name && (t = String(e.name || "").trim()),
                t
              );
            } catch (e) {
              return "";
            }
          }
          function c(e) {
            try {
              return String(e && null != e.name ? e.name : "").trim();
            } catch (e) {
              return "";
            }
          }
          var u = (function () {
              var activeRoot=window.rmCountriesNavData.getRootLayer();
              if(activeRoot && activeRoot.__rmEarthKind && /^(eez|countries)$/.test(activeRoot.__rmEarthKind))return activeRoot;
              function e(e) {
                try {
                  if (!e || !e._layers) return !1;
                  var t = String((e.options && e.options.layerName) || "")
                    .trim()
                    .toLowerCase();
                  if (
                    "layer_staty_1" === t ||
                    "layer_eez_map" === t ||
                    "layer_capitals" === t ||
                    "layer_capitals_spheres" === t ||
                    "layer_centroids_map" === t ||
                    "layer_centroids_spheres_flags" === t ||
                    "layer_coaty_1" === t ||
                    "layer_coaty_spheres" === t
                  )
                    return !0;
                  for (var r in e._layers)
                    if (Object.prototype.hasOwnProperty.call(e._layers, r)) {
                      var a = e._layers[r];
                      if (a && a.feature && a.feature.properties) return !0;
                    }
                } catch (e) {}
                return !1;
              }
              try {
                if (window.map && window.map._popup && window.map._popup._source) {
                  var t = window.map._popup._source;
                  try {
                    if (t && t._eventParents)
                      for (var r in t._eventParents)
                        if (Object.prototype.hasOwnProperty.call(t._eventParents, r)) {
                          var a = t._eventParents[r];
                          if (e(a)) return a;
                        }
                  } catch (e) {}
                }
              } catch (e) {}
              try {
                for (
                  var n = [
                      "undefined" != typeof layer_staty_1 ? layer_staty_1 : null,
                      "undefined" != typeof layer_eez_map ? layer_eez_map : null,
                      "undefined" != typeof layer_capitals ? layer_capitals : null,
                      "undefined" != typeof layer_capitals_spheres ? layer_capitals_spheres : null,
                      "undefined" != typeof layer_centroids_map ? layer_centroids_map : null,
                      "undefined" != typeof layer_centroids_spheres_flags ? layer_centroids_spheres_flags : null,
                      "undefined" != typeof layer_coaty_1 ? layer_coaty_1 : null,
                      "undefined" != typeof layer_coaty_spheres ? layer_coaty_spheres : null,
                      "undefined" != typeof window ? window.layer_staty_1 : null,
                      "undefined" != typeof window ? window.layer_eez_map : null,
                      "undefined" != typeof window ? window.layer_capitals : null,
                      "undefined" != typeof window ? window.layer_capitals_spheres : null,
                      "undefined" != typeof window ? window.layer_centroids_map : null,
                      "undefined" != typeof window ? window.layer_centroids_spheres_flags : null,
                      "undefined" != typeof window ? window.layer_coaty_1 : null,
                      "undefined" != typeof window ? window.layer_coaty_spheres : null,
                    ],
                    i = 0;
                  i < n.length;
                  i++
                )
                  if (e(n[i])) return n[i];
              } catch (e) {}
              return null;
            })(),
            p = (function (e) {
              var t = [];
              try {
                if (!e || !e._layers) return t;
                var isEez = !!e._isEez || String((e.options && e.options.layerName) || "").trim().toLowerCase() === "layer_eez_map";
                for (var r in e._layers)
                  if (Object.prototype.hasOwnProperty.call(e._layers, r)) {
                    var a = e._layers[r],
                      n = a && a.feature && a.feature.properties ? a.feature.properties : null,
                      i = s(n);
                    if (isEez && /^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String((n && n.name) || ""))) continue;
                    i && !t.some(function (item) { return String(item.id) === String(i); }) && t.push({ id: i, name: c(n) });
                  }
                t.sort(function (e, t) {
                  var r = String(e && null != e.name ? e.name : "").toLowerCase(),
                    a = String(t && null != t.name ? t.name : "").toLowerCase();
                  if (r < a) return -1;
                  if (r > a) return 1;
                  var n = String(e && null != e.id ? e.id : ""),
                    i = String(t && null != t.id ? t.id : "");
                  return n < i ? -1 : n > i ? 1 : 0;
                });
              } catch (e) {}
              return t;
            })(u);
          if (!p || !p.length) return;
          for (var d = -1, m = 0; m < p.length; m++)
            if (String(p[m].id) === e) {
              d = m;
              break;
            }
          if (d < 0) return;
          var f = window.rmObjectNavigation.index(d,p.length,t),
            y = p[f];
          (y && null != y.id) || (y = p[(f = window.rmObjectNavigation.index(d,p.length,t))]);
          var g = String((y && y.id) || "").trim();
          if (!g) return;
          var v = (function (e, t) {
            try {
              if (!(t = String(null == t ? "" : t).trim())) return null;
              if (!e || !e._layers) return null;
              for (var r in e._layers)
                if (Object.prototype.hasOwnProperty.call(e._layers, r)) {
                  var a = e._layers[r],
                    n = s(a && a.feature && a.feature.properties ? a.feature.properties : null);
                  if (n && String(n) === t) return a;
                }
            } catch (e) {}
            return null;
          })(u, g);
          if (!v) return;
          try {
            if (window.rmSelectLayer) window.rmSelectLayer(v);
          } catch (_eSelectNav) {}
          var h = window.map || null,
            w = null;
          try {
            if (v && v.getLatLng) w = v.getLatLng();
            else if (v && v.getBounds) w = rmNavigationPolygonAnchor(v);
          } catch (k) {
            w = null;
          }
          function _() {
            try {
              var _gDone = false;
              try {
                var _vp = v && v.feature && v.feature.properties ? v.feature.properties : {};
                if (
                  String(_vp.id || "").indexOf("city-") === 0 &&
                  window.layer_earth_globe &&
                  "function" == typeof window.layer_earth_globe._openCapitalPopupForFeature &&
                  document.querySelector(".rm-countries-globe-capital-popup")
                ) {
                  var _cf = null;
                  try {
                    var _cfa =
                      "undefined" != typeof json_cities && json_cities && json_cities.features
                        ? json_cities.features
                        : [];
                    for (var _ci = 0; _ci < _cfa.length; _ci++) {
                      if (String((_cfa[_ci] && _cfa[_ci].properties ? _cfa[_ci].properties : {}).id || "") === g) {
                        _cf = _cfa[_ci];
                        break;
                      }
                    }
                  } catch (_ex) {}
                  if (_cf) {
                    window.layer_earth_globe._openCapitalPopupForFeature(_cf);
                    _gDone = true;
                  }
                }
              } catch (_eg) {}
              if (!_gDone) {
                if (v && v.__rmEnsurePopup)
                  try {
                    v.__rmEnsurePopup();
                  } catch (e) {}
                if (v && v.openPopup && w) v.openPopup(w);
                else if (v && v.openPopup) v.openPopup();
                else if (v && v._popup && h && w) {
                  try {
                    v._popup.setLatLng(w);
                  } catch (e) {}
                  v._popup.openOn(h);
                }
              }
            } catch (e) {}
            try {
              !(function (e) {
                try {
                  var t = v && v.feature && v.feature.properties ? v.feature.properties : null,
                    r = "";
                  try {
                    "function" == typeof window.rmSlugForFeature &&
                      (r = String(window.rmSlugForFeature(u && u.__rmEarthKind === "eez" ? "eez" : "countries", t) || "").trim());
                  } catch (e) {
                    r = "";
                  }
                  if (
                    (!r && t && (r = String(t.slug || t.id || t.name || t.title || "").trim()),
                    !(r = (function (e) {
                      try {
                        var t = String(null == e ? "" : e)
                          .trim()
                          .toLowerCase();
                        if (!t) return "";
                        try {
                          t.normalize && (t = t.normalize("NFKD"));
                        } catch (e) {}
                        return (t = t.replace(/[\u0300-\u036f]/g, ""))
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/^-+|-+$/g, "");
                      } catch (e) {
                        return "";
                      }
                    })(r)))
                  )
                    return;
                  var a = null;
                  try {
                    a = new URLSearchParams(location.search || "");
                  } catch (e) {
                    a = new URLSearchParams();
                  }
                  try {
                    a.set("z", String(h && h.getZoom ? h.getZoom() : 0));
                  } catch (e) {}
                  try {
                    var n = e || (h && h.getCenter ? h.getCenter() : null);
                    n && (a.set("lat", Number(n.lat).toFixed(6)), a.set("lng", Number(n.lng).toFixed(6)));
                  } catch (e) {}
                  var i = a.toString(),
                    o = "/earth/" + encodeURIComponent(r) + (i ? "?" + i : "") + (location.hash || "");
                  try {
                    history.pushState(null, "", o);
                  } catch (e) {}
                } catch (e) {}
              })(w);
            } catch (e) {}
          }
          try {
            h && h.closePopup && h.closePopup();
          } catch (C) {}
          try {
            if (w && h && h.panTo) {
              var S = !1,
                b = function () {
                  try {
                    if (S) return;
                    S = !0;
                  } catch (e) {}
                  _();
                };
              try {
                h.once && h.once("moveend", b);
              } catch (P) {}
              try {
                var navCenter = w;
                if ((window.innerWidth || 0) <= 700) {
                  var navZoom = h.getZoom ? h.getZoom() : 0;
                  var navPoint = h.project(w, navZoom);
                  navCenter = h.unproject(navPoint.add([0, 50]), navZoom);
                }
                h.panTo(navCenter);
              } catch (N) {
                b();
              }
              try {
                setTimeout(b, 220);
              } catch (j) {}
            } else _();
          } catch (x) {
            _();
          }
        } catch (A) {}
      }),
      (window.rmLegacySpacePopupNav = function (e, t, r) {
        try {
          if(e==='solar'&&String(t).startsWith('spacecraft-')){var scene=[window.layer_solar_2d,window.layer_solar_3d].find(function(s){return s&&s._container&&window.map?.hasLayer(s);});if(scene?.__rmSolarSatNav?.(String(t),r))return;}
          if (
            ("milkyway" ===
              (e = String(e || "")
                .trim()
                .toLowerCase()) && (e = "milkyway"),
            (t = String(null == t ? "" : t).trim()),
            (r = r < 0 ? -1 : 1),
            !e || !t)
          )
            return;
          function a(e) {
            try {
              var t = e && (null != e.id ? e.id : null != e.seq ? e.seq : "");
              return String(null == t ? "" : t).trim();
            } catch (e) {
              return "";
            }
          }
          var n = (function () {
            var t = [];
            try {
              if ("solar" === e) {
                for (
                  var r =
                      "undefined" != typeof json_solar && json_solar && json_solar.features
                        ? json_solar.features
                        : "undefined" != typeof json_planet && json_planet && json_planet.features
                          ? json_planet.features
                          : [],
                    n = 0;
                  n < r.length;
                  n++
                ) {
                  var i = a(r[n] && r[n].properties ? r[n].properties : {});
                  i && t.push({ id: i, time: n });
                }
                return t;
              }
              if ("stars" === e) {
                for (
                  var o =
                      "undefined" != typeof json_stars && json_stars && json_stars.features ? json_stars.features : [],
                    l = 0;
                  l < o.length;
                  l++
                ) {
                  var s = a(o[l] && o[l].properties ? o[l].properties : {});
                  s && t.push({ id: s, time: l });
                }
                return t;
              }
              if ("milkyway" === e) {
                for (
                  var c =
                      "undefined" != typeof json_milkyway_0 && json_milkyway_0 && json_milkyway_0.features
                        ? json_milkyway_0.features
                        : "undefined" != typeof json_milkyway && json_milkyway && json_milkyway.features
                          ? json_milkyway.features
                          : [],
                    u = 0;
                  u < c.length;
                  u++
                ) {
                  var p = a(c[u] && c[u].properties ? c[u].properties : {});
                  p && t.push({ id: p, time: u });
                }
                return t;
              }
              if ("laniakea" === e) {
                for (
                  var d =
                      "undefined" != typeof json_laniakea && json_laniakea && json_laniakea.features
                        ? json_laniakea.features
                        : [],
                    m = 0;
                  m < d.length;
                  m++
                ) {
                  var f = a(d[m] && d[m].properties ? d[m].properties : {});
                  f && t.push({ id: f, time: m });
                }
                return t;
              }
              if ("universe" === e) {
                for (
                  var uf =
                      "undefined" != typeof json_universe && json_universe && json_universe.features
                        ? json_universe.features
                        : [],
                    ui = 0;
                  ui < uf.length;
                  ui++
                ) {
                  var uj = a(uf[ui] && uf[ui].properties ? uf[ui].properties : {});
                  uj && t.push({ id: uj, time: ui });
                }
                return t;
              }
              if ("localgroup" === e) {
                for (
                  var y =
                      "undefined" != typeof json_localgroup && json_localgroup && json_localgroup.features
                        ? json_localgroup.features
                        : [],
                    g = 0;
                  g < y.length;
                  g++
                ) {
                  var v = y[g] && y[g].properties ? y[g].properties : {},
                    h = a(v);
                  if (h) {
                    var w = Number(v.distance_mly),
                      _ = String(v.name || "");
                    t.push({ id: h, time: isFinite(w) ? w : Number.POSITIVE_INFINITY, name: _ });
                  }
                }
                return (
                  t.sort(function (e, t) {
                    var r = Number(e && e.time),
                      a = Number(t && t.time);
                    if (isFinite(r) && isFinite(a) && r !== a) return r - a;
                    var n = String(e && null != e.name ? e.name : "").toLowerCase(),
                      i = String(t && null != t.name ? t.name : "").toLowerCase();
                    return n < i ? -1 : n > i ? 1 : 0;
                  }),
                  t
                );
              }
              if ("earth" === e) {
                var S = {},
                  b = window.layer_earth || null;
                return (
                  b &&
                    b.eachLayer &&
                    b.eachLayer(function (e) {
                      try {
                        if (!e || !e.eachLayer) return;
                        e.eachLayer(function (e) {
                          try {
                            if (!e || !e.eachLayer) return;
                            e.eachLayer(function (e) {
                              try {
                                var r = e && e.feature && e.feature.properties ? e.feature.properties : {},
                                  n = a(r);
                                if (!n || S[n]) return;
                                ((S[n] = 1), t.push({ id: n, name: String(r.name || "") }));
                              } catch (e) {}
                            });
                          } catch (e) {}
                        });
                      } catch (e) {}
                    }),
                  t.sort(function (e, t) {
                    var r = String(e && null != e.name ? e.name : "").toLowerCase(),
                      a = String(t && null != t.name ? t.name : "").toLowerCase();
                    if (r < a) return -1;
                    if (r > a) return 1;
                    var n = String(e && null != e.id ? e.id : ""),
                      i = String(t && null != t.id ? t.id : "");
                    return n < i ? -1 : n > i ? 1 : 0;
                  }),
                  t
                );
              }
              if ("solar" === e || "mars" === e || "moon" === e) {
                for (
                  var RMCore =
                      "solar" === e
                        ? "undefined" != typeof json_solar && json_solar && json_solar.features
                          ? json_solar.features
                          : "undefined" != typeof json_planet && json_planet && json_planet.features
                            ? json_planet.features
                            : []
                        : "moon" === e
                          ? "undefined" != typeof json_moon && json_moon && json_moon.features
                            ? json_moon.features
                            : []
                          : "undefined" != typeof json_mars && json_mars && json_mars.features
                            ? json_mars.features
                            : [],
                    k = 0;
                  k < RMCore.length;
                  k++
                ) {
                  var C = RMCore[k] && RMCore[k].properties ? RMCore[k].properties : {},
                    P = a(C);
                  P && String(null != C.img ? C.img : "").trim() && t.push({ id: P, time: k });
                }
                return t;
              }
            } catch (e) {}
            return t;
          })();
          if (!n || !n.length) return;
          for (var i = -1, o = 0; o < n.length; o++)
            if (String(n[o].id) === t) {
              i = o;
              break;
            }
          if (i < 0) return;
          var l = r;
          if ((("solar" !== e && "stars" !== e) || (l = -r), "milkyway" === e))
            try {
              for (
                var s = -1,
                  c = -1,
                  u =
                    "undefined" != typeof json_milkyway_0 && json_milkyway_0 && json_milkyway_0.features
                      ? json_milkyway_0.features
                      : "undefined" != typeof json_milkyway && json_milkyway && json_milkyway.features
                        ? json_milkyway.features
                        : [],
                  p = 0;
                p < u.length;
                p++
              ) {
                var d = u[p] && u[p].properties ? u[p].properties : {},
                  m = String(a(d) || "").toLowerCase(),
                  f = String(d.name || "").toLowerCase();
                if (
                  (s < 0 && (-1 !== m.indexOf("earth") || -1 !== f.indexOf("earth") || "earth" === m) && (s = p),
                  c < 0 &&
                    (-1 !== m.indexOf("sag") ||
                      -1 !== f.indexOf("sag") ||
                      -1 !== m.indexOf("sgr") ||
                      -1 !== f.indexOf("sgr")) &&
                    (c = p),
                  s >= 0 && c >= 0)
                )
                  break;
              }
              l = s >= 0 && c >= 0 ? (s < c ? (r < 0 ? 1 : -1) : r < 0 ? -1 : 1) : r < 0 ? 1 : -1;
            } catch (S) {
              l = r < 0 ? 1 : -1;
            }
          var y = window.rmObjectNavigation.index(i,n.length,l),
            g = n[y];
          (g && null != g.id) || (g = n[(y = window.rmObjectNavigation.index(i,n.length,r))]);
          var v = String((g && g.id) || "").trim();
          if (!v) return;
          try {
            if (
              "moon" === e &&
              window.layer_moon_globe &&
              window.map &&
              window.map.hasLayer &&
              window.map.hasLayer(window.layer_moon_globe) &&
              "function" == typeof window.layer_moon_globe.openFeaturePopupById
            )
              return void window.layer_moon_globe.openFeaturePopupById(v);
          } catch (b) {}
          var h = (function (t) {
            function r(e) {
              var r = null;
              try {
                !(function e(a) {
                  try {
                    if (!a || r) return;
                    var n = (function (e) {
                      try {
                        var t = e && (null != e.id ? e.id : null != e.seq ? e.seq : "");
                        return String(null == t ? "" : t).trim();
                      } catch (e) {
                        return "";
                      }
                    })((a && a.feature && a.feature.properties ? a.feature.properties : null) || {});
                    if (n && n === t) return void (r = a);
                    a.eachLayer &&
                      a.eachLayer(function (t) {
                        try {
                          if (r) return;
                          e(t);
                        } catch (e) {}
                      });
                  } catch (e) {}
                })(e);
              } catch (e) {}
              return r;
            }
            var a = null;
            if ("moon" === e) {
              var n = window.layer_moon_types || null;
              if (n) for (var i in n) if (Object.prototype.hasOwnProperty.call(n, i) && (a = r(n[i]))) break;
              !a && window.layer_moon && window.layer_moon.eachLayer && (a = r(window.layer_moon));
            } else if ("mars" === e) {
              var o = window.layer_mars_types || null;
              if (o) for (var l in o) if (Object.prototype.hasOwnProperty.call(o, l) && (a = r(o[l]))) break;
              !a && window.layer_mars && window.layer_mars.eachLayer && (a = r(window.layer_mars));
            } else if ("solar" === e) window.layer_balls && (a = r(window.layer_balls));
            else if ("stars" === e) window.layer_stars && (a = r(window.layer_stars));
            else if ("milkyway" === e) window.layer_milkyway_0 && (a = r(window.layer_milkyway_0));
            else if ("localgroup" === e) window.layer_localgroup && (a = r(window.layer_localgroup));
            else if ("laniakea" === e) window.layer_laniakea && (a = r(window.layer_laniakea));
            else if ("universe" === e) window.layer_universe && (a = r(window.layer_universe));
            else if ("earth" === e) {
              var s = window.layer_earth_types || null;
              if (s) for (var c in s) if (Object.prototype.hasOwnProperty.call(s, c) && (a = r(s[c]))) break;
              !a && window.layer_earth && window.layer_earth.eachLayer && (a = r(window.layer_earth));
            }
            return a;
          })(v);
          if (!h) return;
          var w = window.map || null;
          try {
            w && w.closePopup && w.closePopup();
          } catch (RMCore) {}
          var _ = null;
          try {
            h && h.getLatLng && (_ = h.getLatLng());
          } catch (k) {}
          try {
            !_ && h && h.getBounds && (_ = rmNavigationPolygonAnchor(h));
          } catch (C) {}
          try {
            (window.innerWidth || 0) <= 700 && _ && w && w.panTo && w.panTo(_);
          } catch (P) {}
          try {
            if (h && h.__rmEnsurePopup) h.__rmEnsurePopup();
            
            if (h && h.openPopup) h.openPopup();
            else if (h && h._popup && w && _) {
              try {
                h._popup.setLatLng(_);
              } catch (N) {}
              h._popup.openOn(w);
            }
          } catch (j) {}
        } catch (x) {}
      }),
      (function () {
        try {
          if (window.__rmPopArrowDelegationInstalled) return;
          ((window.__rmPopArrowDelegationInstalled = !0),
            document.addEventListener(
              "click",
              function (e) {
                try {
                  var t = e && e.target ? e.target : null;
                  if (!t) return;
                  var r = t.closest ? t.closest("button.rm-pop-arrow[data-rm-dir]") : null;
                  if (!r) return;
                  try {
                    (e.preventDefault(), e.stopImmediatePropagation());
                  } catch (e) {}
                  var a = 0;
                  try {
                    a = parseInt(String(r.getAttribute("data-rm-dir") || "0"), 10) || 0;
                  } catch (e) {
                    a = 0;
                  }
                  if (!a) return;
                  var n = r.closest ? r.closest(".pop-wrap") : null,
                    i = n && n.getAttribute ? String(n.getAttribute("data-rm-space") || "").trim() : "";
                  "milkyway" === String(i).toLowerCase() && (i = "milkyway");
                  var o =
                      n && n.getAttribute
                        ? String(n.getAttribute("data-rm-nav") || "")
                            .trim()
                            .toLowerCase()
                        : "",
                    l = n && n.getAttribute ? String(n.getAttribute("data-rm-id") || "").trim() : "";
                  try {
                    if (!l && n && n.id) {
                      var s = String(n.id || "")
                        .trim()
                        .match(/^country-([a-z]{2})$/i);
                      s && s[1] && (l = String(s[1]).toUpperCase());
                    }
                  } catch (e) {}
                  try {
                    if ((!i || !l || !o) && window.map && window.map._popup && window.map._popup._source) {
                      var c = window.map._popup._source,
                        u = c && c.feature && c.feature.properties ? c.feature.properties : null;
                      if (
                        (!i && u && u.__rm_space && (i = String(u.__rm_space || "").trim()),
                        !o &&
                          u &&
                          u.__rm_nav &&
                          (o = String(u.__rm_nav || "")
                            .trim()
                            .toLowerCase()),
                        !l && u)
                      ) {
                        var p =
                          null != u.id
                            ? u.id
                            : null != u.s_id
                              ? u.s_id
                              : null != u.seq
                                ? u.seq
                                : null != u.code2
                                  ? u.code2
                                  : null != u.iso2
                                    ? u.iso2
                                    : "";
                        l = String(null == p ? "" : p).trim();
                      }
                    }
                  } catch (e) {}
                  if (!l) return;
                  if(window.rmFlashPopupArrow)window.rmFlashPopupArrow(a);
                  window.rmObjectNavigation.dispatch(o,i,l,a);
                } catch (e) {}
              },
              !0,
            ));
          try {
            window.__rmPopArrowKeyInstalled ||
              ((window.__rmPopArrowKeyInstalled = !0),
              document.addEventListener(
                "keydown",
                function (e) {
                  try {
                    if (!e) return;
                    try {
                      if (
                        document.body &&
                        document.body.classList &&
                        document.body.classList.contains("rm-lightbox-open")
                      )
                        return;
                      if (document.querySelector && document.querySelector(".rm-lightbox")) return;
                    } catch (e) {}
                    if ("ArrowLeft" !== e.key && "ArrowRight" !== e.key) return;
                    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
                    try {
                      var t = e.target || null;
                      if (t) {
                        var r = (t.tagName || "").toUpperCase();
                        if ("INPUT" === r || "TEXTAREA" === r || "SELECT" === r) return;
                        if (t.isContentEditable) return;
                      }
                    } catch (e) {}
                    var a = null;
                    try {
                      a =
                        document.querySelector(".mm-popup .pop-wrap[data-rm-id]") ||
                        document.querySelector(".pop-wrap[data-rm-id]");
                    } catch (e) {
                      a = null;
                    }
                    if (!a) return;
                    var n = null;
                    try {
                      n = a.querySelector ? a.querySelector(".rm-pop-arrows") : null;
                    } catch (e) {
                      n = null;
                    }
                    if (!n) return;
                    var i = "",
                      o = "",
                      l = "";
                    try {
                      i = String(a.getAttribute("data-rm-space") || "").trim();
                    } catch (e) {
                      i = "";
                    }
                    try {
                      o = String(a.getAttribute("data-rm-nav") || "")
                        .trim()
                        .toLowerCase();
                    } catch (e) {
                      o = "";
                    }
                    try {
                      l = String(a.getAttribute("data-rm-id") || "").trim();
                    } catch (e) {
                      l = "";
                    }
                    if (("milkyway" === String(i).toLowerCase() && (i = "milkyway"), !l)) return;
                    if (!i && "countries" !== o && "satellites" !== o && !window.RMLayers.get(o)) return;
                    var s = "ArrowLeft" === e.key ? -1 : 1;
                    if (window.rmFlashPopupArrow) window.rmFlashPopupArrow(s);
                    try {
                      e.preventDefault();
                    } catch (e) {}
                    try {
                      e.stopPropagation();
                    } catch (e) {}
                    try {
                      e.stopImmediatePropagation();
                    } catch (e) {}
                    try {
                      window.rmObjectNavigation.dispatch(o,i,l,s);
                    } catch (e) {}
                  } catch (e) {}
                },
                !0,
              ));
          } catch (e) {}
        } catch (e) {}
      })(),
      (window.rmSetLightboxDesc = function (e) {
        try {
          var t = document.querySelector(".rm-lightbox");
          if (!t) return;
          var r = t.querySelector(".lb-frame") || t,
            a = t.querySelector(".lb-desc");
          a ||
            (((a = document.createElement("div")).className = "lb-desc"), (a.style.display = "none"), r.appendChild(a));
          var n = String(e || "").trim();
          if (!n) return;
          try {
            var i = document.createElement("textarea");
            ((i.innerHTML = n), (n = i.value));
          } catch (e) {}
          ((a.innerHTML = n), (a.style.display = ""));
        } catch (e) {}
      }),
      map.on("popupopen", function (t) {
        var r =
          (t && t.popup && (t.popup.getElement ? t.popup.getElement() : null)) ||
          (t && t.popup && t.popup._container) ||
          null;
        if (r) {
          try {
            var a = (f = t && t.popup ? t.popup : null) && f._source ? f._source : null,
              n = null;
            try {
              a &&
                a.feature &&
                a.feature.properties &&
                null != a.feature.properties.type &&
                (n = String(a.feature.properties.type || "").trim());
            } catch (e) {
              n = null;
            }
            var i = "";
            n &&
              (i = String(n)
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, ""));
            try {
              var o = r.__rmTypeClass || "";
              (o && r.classList.remove(o), (r.__rmTypeClass = ""), i && (r.classList.add(i), (r.__rmTypeClass = i)));
            } catch (e) {}
          } catch (e) {}
          try {
            window.rmUiOnPopupOpen && window.rmUiOnPopupOpen(r, t && t.popup);
          } catch (e) {}
          try {
            var l = r.querySelector ? r.querySelector(".pop-wrap") : null,
              s = l && l.getAttribute ? String(l.getAttribute("data-rm-space") || "").trim() : "";
            "milkyway" === String(s).toLowerCase() && (s = "milkyway");
            var c =
                l && l.getAttribute
                  ? String(l.getAttribute("data-rm-nav") || "")
                      .trim()
                      .toLowerCase()
                  : "",
              u = l && l.getAttribute ? String(l.getAttribute("data-rm-id") || "").trim() : "",
              p = r.querySelector ? r.querySelector(".rm-pop-arrows") : null;
            if (p && u && (s || "countries" === c))
              for (
                var d = p.querySelectorAll ? p.querySelectorAll("button[data-rm-dir]") : [], m = 0;
                m < (d ? d.length : 0);
                m++
              )
                (function (e) {
                  try {
                    if (!e || e.__rmBound) return;
                    ((e.__rmBound = !0),
                      e.addEventListener(
                        "click",
                        function (t) {
                          try {
                            t && (t.preventDefault(), t.stopPropagation());
                          } catch (e) {}
                          var r = 0;
                          try {
                            r = parseInt(String(e.getAttribute("data-rm-dir") || "0"), 10) || 0;
                          } catch (e) {
                            r = 0;
                          }
                          if (r)
                            try {
                              s
                                ? window.rmSpacePopupNav && window.rmSpacePopupNav(s, u, r)
                                : "countries" === c && window.rmCountriesPopupNav && window.rmCountriesPopupNav(u, r);
                            } catch (e) {}
                        },
                        { passive: !1 },
                      ),
                      e.addEventListener(
                        "mousedown",
                        function (e) {
                          try {
                            e && (e.preventDefault(), e.stopPropagation());
                          } catch (e) {}
                        },
                        { passive: !1 },
                      ));
                  } catch (e) {}
                })(d[m]);
          } catch (e) {}
          var f = t && t.popup ? t.popup : null;
          try {
            (setTimeout(w, 0), setTimeout(w, 120), setTimeout(w, 400));
          } catch (e) {}
          try {
            r.__rmCenterToken = Date.now();
          } catch (e) {}
          requestAnimationFrame(function () {
            e(r, { token: r.__rmCenterToken, attempt: 0 });
          });
          var y = 0,
            g = null;
          try {
            "undefined" != typeof ResizeObserver &&
              (g = new ResizeObserver(function () {
                _();
              })).observe(r);
          } catch (e) {
            g = null;
          }
          if (!g)
            try {
              for (var v = r.querySelectorAll("img"), h = 0; h < v.length; h++)
                v[h].complete ||
                  v[h].addEventListener(
                    "load",
                    function () {
                      _();
                    },
                    { once: !0 },
                  );
            } catch (e) {}
          setTimeout(function () {
            try {
              g && g.disconnect();
            } catch (e) {}
          }, 1800);
        }
        function w() {
          try {
            f && f.update && f.update();
          } catch (e) {}
        }
        function _() {
          (clearTimeout(y),
            (y = setTimeout(function () {
              try {
                w();
              } catch (e) {}
              e(r, { token: r.__rmCenterToken, attempt: 0 });
            }, 120)));
        }
      }));
  })(),
  (function () {
    var bodyClasses = ["rm-earth-point-selected", "rm-earth-point-selected-capital", "rm-earth-point-selected-flag", "rm-earth-point-selected-coat"];
    var selectedType = "";
    var selectedSrc = "";
    var zooming = false;
    var syncPending = false;
    var mapPointerStart = null;
    var mapPointerDragged = false;
    function typeOf(el) {
      if (!el) return "";
      if (el.classList && el.classList.contains("rm-countries-globe-capital")) return "capital";
      if (el.classList && el.classList.contains("rm-countries-globe-flag")) return "flag";
      if (el.classList && el.classList.contains("rm-countries-globe-coat")) return "coat";
      var src = el.getAttribute ? el.getAttribute("src") || "" : "";
      if (src.indexOf("markers/flags/") !== -1) return "flag";
      if (src.indexOf("markers/coats/") !== -1) return "coat";
      if (/markers\/gold\.svg(?:[?#]|$)/i.test(src)) return "capital";
      return "";
    }
    function targetOf(node) {
      if (!node || !node.closest) return null;
      var el = node.closest("img.mm-marker-icon,.rm-countries-globe-capital,.rm-countries-globe-flag,.rm-countries-globe-coat");
      return typeOf(el) ? el : null;
    }
    function iconSrc(el) {
      try {
        var img = el && el.matches && el.matches("img") ? el : el && el.querySelector ? el.querySelector("img") : null;
        return String((img && img.getAttribute("src")) || "").split(/[?#]/)[0];
      } catch (_e) {}
      return "";
    }
    function clear(keepIdentity) {
      document.querySelectorAll(".rm-earth-point-icon.rm-selected,.rm-earth-point-icon.rm-hovered").forEach(function (el) {
        el.classList.remove("rm-earth-point-icon", "rm-selected", "rm-hovered");
      });
      if (document.body) bodyClasses.forEach(function (name) { document.body.classList.remove(name); });
      if (!keepIdentity) {
        selectedType = "";
        selectedSrc = "";
      }
    }
    function select(el, forcedType) {
      var type = forcedType || typeOf(el);
      if (!el || !type) return false;
      clear(true);
      selectedType = type;
      selectedSrc = iconSrc(el);
      el.classList.add("rm-earth-point-icon", "rm-selected");
      if (document.body) document.body.classList.add("rm-earth-point-selected", "rm-earth-point-selected-" + type);
      return true;
    }
    function sync() {
      syncPending = false;
      if (!selectedType) return false;
      var el = null;
      try {
        if (window.map && map._popup && map._popup._source && typeOf(map._popup._source._icon) === selectedType)
          el = map._popup._source._icon;
      } catch (_ePopupSource) {}
      if (!el && selectedSrc && selectedType !== "capital") {
        document.querySelectorAll("img.mm-marker-icon,.rm-countries-globe-icon img").forEach(function (img) {
          if (!el && iconSrc(img) === selectedSrc) el = targetOf(img) || img;
        });
      }
      if (el) return select(el, selectedType);
      return false;
    }
    function syncSoon() {
      if (syncPending || !selectedType) return;
      syncPending = true;
      requestAnimationFrame(function () {
        sync();
        setTimeout(sync, 80);
      });
    }
    window.rmEarthPointSelection = { clear: clear, select: select, sync: syncSoon, typeOf: typeOf };
    document.addEventListener("pointerdown", function (ev) {
      try {
        if (!ev.target || !ev.target.closest || !ev.target.closest("#map")) return;
        if (ev.target.closest(".mm-popup,.rm-countries-globe-popup,.mm-control")) return;
        mapPointerStart = { x: Number(ev.clientX), y: Number(ev.clientY) };
        mapPointerDragged = false;
      } catch (_ePointerDown) {}
    }, true);
    document.addEventListener("pointermove", function (ev) {
      if (!mapPointerStart) return;
      if (Math.abs(Number(ev.clientX) - mapPointerStart.x) + Math.abs(Number(ev.clientY) - mapPointerStart.y) > 6)
        mapPointerDragged = true;
    }, true);
    document.addEventListener("pointerup", function () {
      mapPointerStart = null;
      setTimeout(function () { mapPointerDragged = false; }, 0);
    }, true);
    document.addEventListener("pointerover", function (ev) {
      var el = targetOf(ev.target);
      if (el && !el.classList.contains("rm-selected")) el.classList.add("rm-earth-point-icon", "rm-hovered");
    }, true);
    document.addEventListener("pointerout", function (ev) {
      var el = targetOf(ev.target);
      if (el) el.classList.remove("rm-hovered");
    }, true);
    document.addEventListener("click", function (ev) {
      /* The lightbox lives outside the popup, so closing it must not count as
         a click on the map that would drop the selected point and its popup. */
      try {
        if (document.body && document.body.classList.contains("rm-lightbox-open")) return;
        if (ev.target && ev.target.closest && ev.target.closest(".rm-lightbox")) return;
      } catch (_eLightbox) {}
      var el = targetOf(ev.target);
      if (el) select(el);
      else if (!(ev.target && ev.target.closest && ev.target.closest(".mm-popup,.rm-countries-globe-popup"))) {
        if (mapPointerDragged) {
          mapPointerDragged = false;
          syncSoon();
          return;
        }
        var pointWasSelected = !!selectedType;
        if (pointWasSelected) {
          try {
            if (typeof map !== "undefined" && map && map.closePopup) map.closePopup();
            else if (window.map && window.map.closePopup) window.map.closePopup();
          } catch (_eCloseMapPopup) {}
          try {
            [window.layer_countries_globe, window.layer_eez_globe].forEach(function (layer) {
              if (!layer || !layer._popup) return;
              if (layer._closePopupAndUrl) layer._closePopupAndUrl();
              else if (layer._closePopup) layer._closePopup();
            });
          } catch (_eCloseGlobePopup) {}
        }
        clear();
      }
    }, true);
    function bindMap() {
      if (!window.map || !map.on || map.__rmEarthPointSelectionBound) return false;
      map.__rmEarthPointSelectionBound = true;
      map.on("popupopen", function (ev) {
        var source = ev && ev.popup ? ev.popup._source : null;
        var icon = source && source._icon ? source._icon : null;
        if (typeOf(icon)) select(icon);
      });
      map.on("zoomstart", function () { zooming = true; });
      map.on("zoomanim", syncSoon);
      map.on("zoomend", function () { zooming = false; syncSoon(); });
      map.on("popupclose", function () { if (!zooming) clear(); });
      if (map._popup && map._popup._source && typeOf(map._popup._source._icon)) select(map._popup._source._icon);
      return true;
    }
    if (!bindMap()) {
      var tries = 80;
      var timer = setInterval(function () { if (bindMap() || --tries <= 0) clearInterval(timer); }, 100);
    }
    try {
      new MutationObserver(function () { syncSoon(); }).observe(document.getElementById("map") || document.body, {
        childList: true,
        subtree: true,
      });
    } catch (_eObserver) {}
  })());
var selectedLayer = null,
  hoverLayer = null;
function rmNowVectorStyleFromParents(e) {
  try {
    if (!e || !e._eventParents) return;
    for (var t in e._eventParents)
      try {
        e._eventParents[t].resetStyle(e);
      } catch (e) {}
  } catch (e) {}
}
function rmClearHover() {
  try {
    if (!hoverLayer) return;
    if (selectedLayer === hoverLayer) return void (hoverLayer = null);
    rmNowVectorStyleFromParents(hoverLayer);
  } catch (e) {}
  hoverLayer = null;
}
function hoverCountry(e) {
  var t = hoverLayer;
  hoverLayer = e.target;
  try {
    t && t !== hoverLayer && t !== selectedLayer && rmNowVectorStyleFromParents(t);
  } catch (e) {}
  selectedLayer !== hoverLayer &&
    (hoverLayer
      .setStyle({ color: "#FFC107", opacity: 1, weight: 5, lineCap: "round", lineJoin: "round" })
      .bringToFront(),
    selectedLayer && selectedLayer.bringToFront());
}
function resetHighlight(e) {
  var t = e.target;
  if (selectedLayer !== t) {
    for (var r in t._eventParents) t._eventParents[r].resetStyle(t);
    hoverLayer === t && (hoverLayer = null);
  }
}
function rmIsCountryProxyDom(e, t) {
  try {
    for (; e; e = e.parentNode) if (e.__rmCountryProxyLayer === t) return !0;
  } catch (e) {}
  return !1;
}
function calculateSize(e) {
  return { 0: 6, 1: 6, 2: 15, 3: 20, 4: 30, 5: 40, 6: 50, 7: 70, 8: 90, 9: 100, 10: 200 }[e] || 400;
}
function createCustomIcon(e, t) {
  return RMCore.icon({ iconUrl: e, iconSize: [null, t], iconAnchor: [16, 0.5 * t] });
}
(!(function () {
  var e = !1;
  function t() {
    try {
      if (e) return;
      if (!window.map || !window.map.on) return;
      ((e = !0),
        window.map.on("mousemove", function (e) {
          try {
            if (!hoverLayer || selectedLayer === hoverLayer) return;
            var t = e && e.originalEvent ? e.originalEvent.target : null;
            if (!t) return void rmClearHover();
            if (hoverLayer._path && t === hoverLayer._path) return;
            if (rmIsCountryProxyDom(t, hoverLayer)) return;
            rmClearHover();
          } catch (e) {}
        }),
        window.map.on("mouseout", function () {
          try {
            rmClearHover();
          } catch (e) {}
        }));
    } catch (e) {}
  }
  try {
    t();
    var r = 0,
      a = setInterval(function () {
        (r++, t(), (e || r > 40) && clearInterval(a));
      }, 100);
  } catch (e) {}
})(),
  (function () {
    function e(e) {
      try {
        return String(null == e ? "" : e)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;")
          .replace(/'/g, "&#39;");
      } catch (t) {
        return String(null == e ? "" : e);
      }
    }
    function t(e) {
      try {
        return String(e || "")
          .replace(/^https?:\/\/(www\.)?/i, "")
          .replace(/\/$/, "");
      } catch (t) {
        return String(e || "");
      }
    }
    function r(e) {
      try {
        if (null == e || "" === e) return "";
        var t = "number" == typeof e ? e : String(e).match(/^-?\d+(?:\.\d+)?$/) ? parseFloat(e) : null;
        return null != t && isFinite(t)
          ? "undefined" != typeof window && "function" == typeof window.formatNumber
            ? window.formatNumber(t)
            : t.toLocaleString("en-US")
          : String(e);
      } catch (t) {
        return String(null == e ? "" : e);
      }
    }
    var a = [
        "date",
        "country",
        "type",
        "year",
        "capital",
        "code2",
        "code3",
        "size",
        "galaxies",
        "mass",
        "area",
        "population",
        "eez",
        "areaeez",
        "web",
        "web_text",
      ],
      n = {
        desc: "",
        img: "",
        web: "Web",
        flag: "Flag",
        coat: "Coat",
        capital: "Capital",
        country: "Country",
        code2: "Code2",
        code3: "Code3",
        type: "Type",
        size: "Size",
        galaxies: "Galaxies",
        mass: "Mass",
        area: "Area",
        population: "Population",
        eez: "Exclusive Economic Zone",
        areaeez: "Exclusive Economic Zone area",
        date: "Date",
        year: "Year",
      },
      i = { area: " km²", eez: " km²", areaeez: " km²" };
    function o(e) {
      try {
        return String(null == e ? "" : e).replace(
          /(^|[^A-Za-z0-9])(~?-?\d+(?:\.\d+)?)(?=([^A-Za-z0-9]|$))/g,
          function (e, t, a) {
            var n = String(a || "").replace(/^~/, "");
            if (!/^-?\d+(?:\.\d+)?$/.test(n)) return e;
            var i = r(n);
            return t + ("~" === String(a).charAt(0) ? "~" : "") + i;
          },
        );
      } catch (t) {
        return String(null == e ? "" : e);
      }
    }
    window.rmUniversalPopupHtml = function (l) {
      var s = e(null != (l = l || {}).name ? String(l.name) : ""),
        c = (null != l.type ? String(l.type) : "").trim().toLowerCase();
      // Armenia: fill missing country facts without overriding valid dataset values.
      // Area: gov.am/en/geography/; permanent population: Armstat, 1 Oct 2026.
      if (["country","a","eez"].includes(c) && /^(armenia|arménie|armenie)$/i.test(String(l.name||"").trim())) {
        l = Object.assign({},l);
        function validCountryFact(value){return Number(String(value==null?"":value).replace(/[,\s]/g,""))>0;}
        if (!validCountryFact(l.area)) l.area=29743;
        if (!validCountryFact(l.population)) l.population=3111200;
      }
      function u(t) {
        var r,
          a = "",
          n = "";
        try {
          a =
            null != l.id
              ? String(l.id)
              : null != l.s_id
                ? String(l.s_id)
                : null != l.seq
                  ? String(l.seq)
                  : null != l.code2
                    ? String(l.code2)
                    : null != l.iso2
                      ? String(l.iso2)
                      : "";
        } catch (e) {
          a = "";
        }
        a = String(a || "").trim();
        try {
          n = null != l.__rm_desc_full ? String(l.__rm_desc_full) : null != l.desc ? String(l.desc) : "";
        } catch (e) {
          n = "";
        }
        var arrows = '<div class="arrows rm-pop-arrows'+((l.__rm_space||(["countries","satellites"].includes(String(l.__rm_nav||"").toLowerCase())||!!window.RMLayers.get(String(l.__rm_nav||"").toLowerCase())))?"":" rm-pop-share-only")+'" aria-hidden="false">'+
            ((l.__rm_space||(["countries","satellites"].includes(String(l.__rm_nav||"").toLowerCase())||!!window.RMLayers.get(String(l.__rm_nav||"").toLowerCase())))&&!l.__rm_skip_nav_arrows?
                '<button type="button" class="rm-pop-arrow rm-pop-prev" data-rm-dir="-1" aria-label="Previous">‹</button><button type="button" class="rm-pop-arrow rm-pop-next" data-rm-dir="1" aria-label="Next">›</button>':"")+
            '<button type="button" class="rm-pop-arrow rm-pop-share" aria-label="Share" title="Share"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/></svg></button></div>';
        var countryFlow=!!(t&&typeof t==="object");
        var content=countryFlow?t.media+t.heading+arrows+t.facts+t.extra+t.description:t+arrows;
        return (
          (n = String(n || "").trim()),
          '<div class="pop-wrap"' +
            (l && l.__rm_space ? ' data-rm-space="' + e(String(l.__rm_space)) + '"' : "") +
            (l && l.__rm_nav ? ' data-rm-nav="' + e(String(l.__rm_nav)) + '"' : "") +
            (c ? ' data-rm-type="' + e(c) + '"' : "") +
            (a ? ' data-rm-id="' + e(a) + '"' : "") +
            (n ? ' data-rm-desc="' + e(((r = n), String(null == r ? "" : r).replace(/'/g, "&#39;"))) + '"' : "") +
            '><div class="rm-pop'+(countryFlow?' rm-country-flow':'')+'">' +
            content +
            "</div></div>"
        );
      }
      // Drill down through our own cosmic address; never add links to unrelated objects.
      function rmRelatedMapLinks(item) {
        var space=String(item.__rm_space||'').toLowerCase();
        function norm(v){return String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();}
        var name=norm(item.name),id=norm(item.id),links=[];
        function matches(names,ids){return names.indexOf(name)!==-1||ids.indexOf(id)!==-1;}
        if(space==='universe'&&matches(['laniakea','laniakea supercluster','nadkupa laniakea'],['laniakea','universe laniakea','observable universe laniakea','laniakea supercluster','observable universe laniakea supercluster']))links.push(['laniakea','Laniakea Supercluster','Nadkupa Laniakea']);
        if(space==='laniakea'&&matches(['local galaxies','local group','local galaxy group','local group of galaxies','mistni skupina','mistni skupina galaxii'],['local group','local galaxies','laniakea local group','laniakea local galaxies']))links.push(['local-group','Local Galaxies','Místní galaxie']);
        if(space==='localgroup'&&matches(['milky way','milky way galaxy','mlecna draha'],['milky way','localgroup milky way','local group milky way']))links.push(['milkyway','Milky Way','Mléčná dráha']);
        if(space==='milkyway'&&matches(['sun','the sun','sol','solar system','slunce','slunecni soustava','solar neighbourhood','solar neighborhood','nearest stars'],['sun','solar system','milkyway sun','milkyway solar system','nearest stars','solar neighbourhood','solar neighborhood'])){links.push(['stars','Nearest Stars','Nejbližší hvězdy']);links.push(['solar','Solar System','Sluneční soustava']);}
        if(space==='stars'&&matches(['sun','the sun','sol','solar system','slunce','slunecni soustava'],['sun','stars sun','solar system','nearest stars sun']))links.push(['solar','Solar System','Sluneční soustava']);
        if(!links.length)return '';
        var cz=/^\/cz(?:\/|$)/i.test(location.pathname),prefix=cz?'/cz/':'/';
        return '<div class="rm-related-map-links">'+links.map(function(link){return '<a class="rm-related-map-link" href="'+prefix+link[0]+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></svg><span><small>'+(cz?'Otevřít mapu':'Explore map')+'</small><span>'+link[cz?2:1]+'</span></span><svg class="rm-related-map-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></a>';}).join('')+'</div>';
      }
      // One detail template: artwork and facts before the final description (with Wikipedia).
      function p(heading, textHtml, mediaHtml) {
        var facts = document.createElement('template'), media = document.createElement('template'), desc = document.createElement('template');
        facts.innerHTML = (textHtml || '') + (l.__rm_facts_html || '');
        media.innerHTML = (mediaHtml || '') + (l.__rm_media_html || '');
        // Compatibility with descriptions containing legacy inline pictures.
        facts.content.querySelectorAll('.rm-pop-inline-image,.rm-pop-photo,.rm-pop-img').forEach(function(node){
          if(node.parentElement && node.parentElement.closest('.rm-pop-inline-image'))return;
          if(!facts.content.contains(node))return;
          if(node.parentElement && node.parentElement.matches('a') && node.parentElement.children.length===1)node=node.parentElement;
          media.content.appendChild(node);
        });
        facts.content.querySelectorAll('.pop-desc,.rm-pop-desc').forEach(function(node){
          if(!facts.content.contains(node))return;
          desc.content.appendChild(node);
        });
        [facts,media].forEach(function(source){
          source.content.querySelectorAll('.pop-country-wiki-links,.pop-wiki-links,a[href*="wikipedia.org/"]').forEach(function(node){
            if(!source.content.contains(node))return;
            var wrapper=node.closest('.pop-country-wiki-links,.pop-wiki-links,.pop-row');
            desc.content.appendChild(wrapper&&source.content.contains(wrapper)?wrapper:node);
          });
        });
        // Legacy space facts use paragraphs; render them as the same rows as every other detail.
        Array.from(facts.content.children).forEach(function(node){if(node.tagName==='P'){var row=document.createElement('div');Array.from(node.attributes).forEach(function(attr){row.setAttribute(attr.name,attr.value);});row.classList.add('pop-row');while(node.firstChild)row.appendChild(node.firstChild);node.replaceWith(row);}});
        // The article ends the text: "… Wikipedia" in place of the last full stop.
        (function(){
          var link=Array.from(desc.content.querySelectorAll('a[href*="wikipedia.org/"]')).filter(function(a){return /^Wikiped(ia|ie)$/.test(a.textContent.trim());}).pop();
          var texts=desc.content.querySelectorAll('.pop-desc,.rm-pop-desc'),text=texts[texts.length-1];
          if(!link||!text)return;
          var wrapper=link.closest('.pop-country-wiki-links,.pop-wiki-links');
          if(wrapper&&wrapper.querySelectorAll('a').length>1)return;
          if(!text.contains(link)||wrapper){
            var paragraphs=text.querySelectorAll('p'),end=paragraphs[paragraphs.length-1]||text;
            if(!end.textContent.trim())return;
            end.appendChild(link);if(wrapper)wrapper.remove();
          }
          var walker=document.createTreeWalker(link.parentNode,NodeFilter.SHOW_TEXT),last=null,node;
          while((node=walker.nextNode())&&!link.contains(node))if(node.data.trim())last=node;else if(last)node.data='';
          if(!last)return;
          var kept=last.data.replace(/\s+$/,'');
          last.data=/[!?]["”’)]*$/.test(kept)?kept+' ':kept.replace(/[.…]+(["”’)]*)$/,'$1')+'… ';
        })();
        var related=rmRelatedMapLinks(l);if(related)desc.innerHTML+=related;
        return {
          heading:heading?'<div class="rm-pop-head">'+heading+'</div>':'',
          media:media.innerHTML.trim()?'<div class="rm-pop-col rm-pop-col-media">'+media.innerHTML+'</div>':'',
          facts:facts.innerHTML.trim()?'<div class="rm-pop-main rm-pop-col rm-pop-col-text rm-country-facts-flow">'+facts.innerHTML+'</div>':'',
          extra:'',description:desc.innerHTML.trim()?'<div class="rm-pop-description-block">'+desc.innerHTML+'</div>':''
        };
      }
      function d(t) {
        if (!t) return "";
        var r = e(String(t).trim().toLowerCase()),
          a = "markers/flags/" + r + ("flag" === c ? ".svg" : ".png");
        return (
          '<img class="rm-pop-flag" data-rm-kind="flag" data-rm-full="' +
          e("markers/flags/" + r + ".svg") +
          '" src="' +
          a +
          '" alt="" loading="lazy">'
        );
      }
      function m(t) {
        if (!t) return "";
        var r = e(String(t).trim().toLowerCase()),
          a = "markers/coats/" + r + ("coat" === c ? ".svg" : ".png");
        return (
          '<img class="rm-pop-coat" data-rm-kind="coat" data-rm-full="' +
          e("markers/coats/" + r + ".svg") +
          '" src="' +
          a +
          '" alt="" loading="lazy">'
        );
      }
      function f(e, t) {
        var r = "",
          a = d(e),
          n = m(t);
        return (
          (r += '<div class="rm-pop-ident' + (a || n ? "" : " rm-pop-ident-empty") + '">'),
          a && (r += a),
          n && (r += n),
          r + "</div>"
        );
      }
      function y(t, r, a, n) {
        if (!t) return "";
        n =
          String(n || "")
            .trim()
            .toLowerCase() || "img";
        var i = a ? ' data-rm-full="' + e(String(a)) + '"' : "";
        return (
          '<img class="' +
          (r || "rm-pop-img") +
          '" data-rm-kind="' +
          e(n) +
          '" src="' +
          e(String(t)) +
          '"' +
          i +
          ' alt="" loading="lazy">'
        );
      }
      function cityPhotoSlug(t) {
        return String(t == null ? "" : t)
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[’']/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
      }
      function g(t, r) {
        if (!t) return "";
        var a = r ? ' data-rm-full="' + e(String(r)) + '"' : "";
        return (
          '<img class="rm-pop-photo" data-rm-kind="img" src="' + e(String(t)) + '"' + a + ' alt="" loading="lazy">'
        );
      }
      function countryPhoto(path, code) {
        var full = String(path || "").trim();
        if (full) {
          if (full.indexOf("/") < 0) full = "images/countries/" + full;
          var thumb = full.replace(/^images\/countries\//, "images/countries/thumbs/");
          return g(thumb, full);
        }
        code = String(code || "").trim().toLowerCase();
        return code ? g("images/countries/thumbs/" + e(code) + ".jpg", "images/countries/" + e(code) + ".jpg") : "";
      }
      function v(r, a, n, countryLabels) {
        return (
          (n = !1 !== n),
          (r = (null != r ? String(r) : "").trim()),
          (a = (null != a ? String(a) : "").trim()),
          r || a
            ? (n ? '<div class="official">Official links</div>' : "") +
              '<div class="pop-links">' +
              (a
                ? '<a class="pop-link pop-link-tour" target="_blank" href="' +
                  e(a) +
                  '">' +
                  (countryLabels ? '<span class="pop-link-label">Tourism:</span>' : '<svg class="link-ico link-ico-tour" viewBox="0 0 24 24" aria-hidden="true"><path fill="#06b6d4" d="M12 2.2a7 7 0 0 0-7 7c0 5 7 12.6 7 12.6S19 14.2 19 9.2a7 7 0 0 0-7-7z"/><circle cx="12" cy="9.2" r="2.4" fill="#e0f2fe"/><path fill="#0ea5e9" d="M18.8 18.4l1.8 1.8-1.2 1.2-1.8-1.8z"/></svg>') +
                  '<span class="pop-link-value">' +
                  e(t(a)) +
                  "</span></a>"
                : "") +
              (r
                ? '<a class="pop-link pop-link-gov" target="_blank" href="' +
                  e(r) +
                  '">' +
                  (countryLabels ? '<span class="pop-link-label">Government:</span>' : '<svg class="link-ico link-ico-gov" viewBox="0 0 24 24" aria-hidden="true"><path fill="#f59e0b" d="M7.5 4.5h9l2.2 3.2v11.8H5.3V7.7z"/><path fill="#fff3c4" d="M9 8h6.2v1.8H9zm0 3.1h6.2v1.8H9zm0 3.1h4.2V16H9z"/><path fill="#b45309" d="M4 19.5h16v1.8H4z"/><path fill="#fde68a" d="M14.8 4.5l1.7-2h1.8l-1.9 2z"/></svg>') +
                  '<span class="pop-link-value">' +
                  e(t(r)) +
                  "</span></a>"
                : "") +
              "</div>"
            : ""
        );
      }
      if ("flag" === c || "coat" === c) {
        var h = "";
        if ("flag" === c) {
          if (l.flag) h += d(l.flag);
          else if (l.code2) h += d(l.code2);
          else if (l.img)
            try {
              var w = String(l.img)
                .split("/")
                .pop()
                .replace(/\.[a-z0-9]+$/i, "");
              w && (h += d(w));
            } catch (Oe) {
              h += y(l.img, "rm-pop-img");
            }
        } else if (l.coat) h += m(l.coat);
        else if (l.flag) h += m(l.flag);
        else if (l.code2) h += m(l.code2);
        else if (l.img)
          try {
            var _ = String(l.img)
              .split("/")
              .pop()
              .replace(/\.[a-z0-9]+$/i, "");
            _ && (h += m(_));
          } catch (De) {
            h += y(l.img, "rm-pop-img");
          }
        var S = '<div class="pop-title"><b>' + s + "</b></div>",
          b = "";
        try {
          b = (null != l.desc ? String(l.desc) : "").trim();
        } catch (Te) {
          b = "";
        }
        if (c === "flag" || b) {
          var symbolData = c === "flag" ? window.json_flags : window.json_coats;
          var symbolCode = c === "flag" ? l.flag : l.coat;
          var symbolField = c === "flag" ? "s_flags" : "s_coats";
          var symbolWiki = l.wiki;
          if (!symbolWiki && symbolData) {
            var symbolRecord = symbolData.features.find(function (feature) {
              return feature.properties.id === l.id || (symbolCode && feature.properties[symbolField] === symbolCode);
            });
            symbolWiki = symbolRecord && symbolRecord.properties.wiki;
          }
          if (typeof symbolWiki === "string" && /^https:\/\/en\.wikipedia\.org\/wiki\/[^\s]+$/.test(symbolWiki)) {
            var symbolLink = ' <a href="' + e(symbolWiki) + '" target="_blank" rel="noopener noreferrer">Wikipedia</a>';
            b = /<\/p>\s*$/i.test(b) ? b.replace(/<\/p>(\s*)$/i, function (end) { return symbolLink + end; }) : b + symbolLink;
          }
        }
        if (b) {
          return u(p(S, '<div class="pop-desc">' + b + "</div>", h));
        }
        return u(p(S, "", h));
      }
      var k =
          '<svg class="info-ico info-ico-capital" viewBox="0 0 24 24" aria-hidden="true"><path fill="#2563eb" d="M12 2L2 8h20z"/><path fill="#3b82f6" d="M4 9.4h16v1.8H4zm1.6 2.8h2v6.2h-2zm3.6 0h2v6.2h-2zm3.6 0h2v6.2h-2zm3.6 0h2v6.2h-2z"/><path fill="#1d4ed8" d="M3 19.3h18v2H3z"/></svg>',
        C =
          '<svg class="info-ico info-ico-population" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7.7" r="3.2" fill="#42a5f5"/><circle cx="16.6" cy="9.1" r="2.6" fill="#ab47bc"/><path fill="#26a69a" d="M4.2 19c.6-3 3.1-4.9 6.3-4.9s5.6 1.9 6.1 4.9v.8H4.2z"/><path fill="#ff7043" d="M13.1 18.9c.3-2.2 2.1-3.8 4.6-3.8 1.1 0 2.2.3 3.1 1 .6.4 1 .9 1 1.7v2.1h-8.7z"/></svg>';
      if ("country" === c || "a" === c) {
        var P = null != l.population ? l.population : null,
          N = null != l.capital ? l.capital : null,
          j = null != l.area ? l.area : null,
          x = (null != l.code2 ? String(l.code2) : "").trim().toLowerCase(),
          A = (null != l.flag ? String(l.flag) : "").trim().toLowerCase(),
          z = l.web,
          O = l.web_text,
          D =
            '<svg class="info-ico info-ico-area" viewBox="0 0 24 24" aria-hidden="true"><path fill="#16a34a" d="M3 4.5l6-2 6 2 6-2v16l-6 2-6-2-6 2z"/><path fill="#dcfce7" d="M5 6.8l3.2-1v11.3L5 18.2zm5.2-1l3.6 1.2v11.1l-3.6-1.2zm5.6 1.2L19 5.9v11.3L15.8 18z"/><path fill="#15803d" d="M8.2 5.8h2v11.3h-2zm5.6 1.2h2V18h-2z"/></svg>',
          T = "";
        if(P!=null&&P!=="")T+='<div class="pop-row pop-row-icon pop-row-population"><span class="pop-row-label">Population:</span><span class="pop-row-value">'+e(r(P))+'</span></div>';
        if(j!=null&&j!=="")T+='<div class="pop-row pop-row-icon pop-row-area"><span class="pop-row-label">Area:</span><span class="pop-row-value">'+e(r(j))+' km²</span></div>';
        if(N!=null&&String(N).trim())T+='<div class="pop-row pop-row-icon pop-row-capital"><span class="pop-row-label">Capital:</span><span class="pop-row-value">'+e(String(N).trim())+'</span></div>';
        var F = '<div class="pop-title"><b>' + s + "</b></div>",
          E = "";
        E = T+v(z,O,!1,!0)+f(A, l.coat || A);
        var countrySummary = "";
        try {
          if (x === "at" && typeof window.rmCountryExplorerSummaryHtml === "function")
            countrySummary = window.rmCountryExplorerSummaryHtml(l);
        } catch (_countrySummaryError) {}
        E += countrySummary;
        try {
          var B = (null != l.desc ? String(l.desc) : "").trim();
          var countryWikiUrl = String(l.wikipedia || "").trim();
          if (B && /^https:\/\/(?:[a-z-]+\.)?wikipedia\.org\//i.test(countryWikiUrl)) {
            var countryWikiLink = ' <a href="' + e(countryWikiUrl) + '" target="_blank" rel="noopener noreferrer">Wikipedia</a>';
            B = /<\/p>\s*$/i.test(B) ? B.replace(/<\/p>(\s*)$/i, function (end) { return countryWikiLink + end; }) : B + countryWikiLink;
          }
          B && (E += '<div class="pop-desc">' + B + "</div>");
        } catch (Fe) {}
        var q = "",
          countryExplorer = "";
        try {
          if (x === "at" && typeof window.rmCountryExplorerHtml === "function")
            countryExplorer = window.rmCountryExplorerHtml(l);
        } catch (_countryExplorerError) {}
        return (
          (q += countryPhoto(l.img, x)),
          (function(){var detail=p(F,E,q);detail.extra=countryExplorer;return u(detail);})()
        );
      }
      if ("eez" === c) {
        var I = (null != l.code2 ? String(l.code2) : "").trim().toLowerCase(),
          M = null != l.area ? l.area : null,
          R = null != l.eez ? l.eez : null,
          U = null != l.areaeez ? l.areaeez : null,
          H = null != l.population ? l.population : null,
          K = null != l.capital ? l.capital : null,
          V = (null != l.flag ? String(l.flag) : "").trim().toLowerCase(),
          Z = l.web,
          $ = l.web_text;
        function G(e) {
          try {
            var t = "number" == typeof e ? e : parseFloat(String(e).replace(/,/g, ""));
            return isFinite(t) ? t : 0;
          } catch (e) {
            return 0;
          }
        }
        var J = null != M && "" !== M ? G(M) : 0,
          Y = null != U && "" !== U ? G(U) : 0,
          W = null != R && "" !== R ? G(R) : 0,
          X = !1,
          Q = 0;
        (W > 0 ? ((X = !0), (Q = W)) : Y > 0 && (X = J > 0 && Y > J && (Q = Y - J) > 0),
          (D =
            '<svg class="info-ico info-ico-area" viewBox="0 0 24 24" aria-hidden="true"><path fill="#16a34a" d="M3 4.5l6-2 6 2 6-2v16l-6 2-6-2-6 2z"/><path fill="#dcfce7" d="M5 6.8l3.2-1v11.3L5 18.2zm5.2-1l3.6 1.2v11.1l-3.6-1.2zm5.6 1.2L19 5.9v11.3L15.8 18z"/><path fill="#15803d" d="M8.2 5.8h2v11.3h-2zm5.6 1.2h2V18h-2z"/></svg>'));
        var ee = "";
        if(H!=null&&String(H).trim())ee+='<div class="pop-row pop-row-icon pop-row-population"><span class="pop-row-label">Population:</span><span class="pop-row-value">'+e(r(H))+'</span></div>';
        if(J>0)ee+='<div class="pop-row pop-row-icon pop-row-area"><span class="pop-row-label">Area:</span><span class="pop-row-value">'+e(r(J))+' km²</span></div>';
        if(X)ee+='<div class="pop-row pop-row-icon pop-row-areaeez"><span class="pop-row-label">Exclusive Economic Zone area:</span><span class="pop-row-value">'+e(r(Q))+' km²</span></div>';
        if(K!=null&&String(K).trim())ee+='<div class="pop-row pop-row-icon pop-row-capital"><span class="pop-row-label">Capital:</span><span class="pop-row-value">'+e(String(K).trim())+'</span></div>';
        var te = '<div class="pop-title"><b>' + s + "</b></div>",
          re = "";
        re = ee+v(Z,$,!1,!0)+f(V, l.coat || V);
        try {
          var ae = (null != l.desc ? String(l.desc) : "").trim();
          if (ae && W > 0) {
            var eezWikiLink = ' <a href="https://en.wikipedia.org/wiki/Exclusive_economic_zone" target="_blank" rel="noopener noreferrer">Wikipedia</a>';
            ae = /<\/p>\s*$/i.test(ae) ? ae.replace(/<\/p>(\s*)$/i, function (end) { return eezWikiLink + end; }) : ae + eezWikiLink;
          }
          ae && (re += '<div class="pop-desc">' + ae + "</div>");
        } catch (Ee) {}
        var ne = "";
        return (
          ne += countryPhoto(l.img, I),
          u(p(te, re, ne))
        );
      }
      if ("night" === c || "world-at-night" === c || "world at night" === c) {
        var ie = (null != l.flag ? String(l.flag) : "").trim().toLowerCase(),
          oe = (null != l.code2 ? String(l.code2) : "").trim().toLowerCase(),
          le = l.web,
          se = l.web_text,
          ce = '<div class="pop-title"><b>' + s + "</b></div>",
          ue = "";
        ((ue += f(ie, l.coat || ie)),
          (ue +=
            v(le, se) +
            (function (e) {
              return e
                ? '<a class="pop-link" href="https://en.wikipedia.org/wiki/' +
                    encodeURIComponent(String(e).replace(/_/g, " ")) +
                    '" target="_blank" rel="noopener"><img class="link-ico" src="css/images/wiki.svg"><span>en.wikipedia.org</span></a>'
                : "";
            })(s)));
        var pe = "";
        return (
          l.img
            ? (pe += y(l.img, "rm-pop-img"))
            : oe && (pe += g("images/countries/thumbs/" + e(oe) + ".jpg", "images/countries/" + e(oe) + ".jpg")),
          u(p(ce, ue, pe))
        );
      }
      if ("capital" === c || "capitals" === c || "city" === c) {
        var de = null != l.country ? String(l.country) : "",
          me = null != l.population && "" !== l.population ? l.population : null,
          fe = l.web,
          ye = l.web_text,
          ge = '<div class="pop-title"><b>' + s + "</b></div>",
          ve = "",
          photo = "";
        null != me && (ve += '<div class="pop-row pop-row-capital-population"><span>Population: ' + e(r(me)) + "</span></div>");
          try {
            var cityDesc = (null != l.desc ? String(l.desc) : "").trim();
            var cityWiki = l.wiki;
            if (!cityWiki && window.json_cities) {
              var cityRecord = window.json_cities.features.find(function (feature) {
                return feature.properties.id === l.id || (feature.properties.name === l.name && feature.properties.country === l.country);
              });
              cityWiki = cityRecord && cityRecord.properties.wiki;
            }
            if (typeof cityWiki === "string" && /^https:\/\/en\.wikipedia\.org\/wiki\/[^\s]+$/.test(cityWiki)) {
              var cityLink = ' <a href="' + e(cityWiki) + '" target="_blank" rel="noopener noreferrer">Wikipedia</a>';
              cityDesc = /<\/p>\s*$/i.test(cityDesc) ? cityDesc.replace(/<\/p>(\s*)$/i, function (end) { return cityLink + end; }) : cityDesc + cityLink;
            }
            cityDesc && (ve += '<div class="pop-desc">' + cityDesc + "</div>");
          } catch (cityDescError) {}
        var he = "";
        if (de && l.name) {
          var photoName = cityPhotoSlug(l.name) + "-" + cityPhotoSlug(de) + ".jpg";
          photo = g("images/cities/thumbs/" + photoName, "images/cities/" + photoName);
        }
        var countryFlag = "";
        if (de && typeof rmCountryFeatureFromProps === "function") {
          try {
            var countryFeature = rmCountryFeatureFromProps({ name: de });
            var countryProps = countryFeature && countryFeature.properties;
            var countryFlagCode = String(countryProps && (countryProps.flag || countryProps.code2 || countryProps.iso_a2) || "").toLowerCase();
            if (/^[a-z0-9-]{2,12}$/.test(countryFlagCode)) countryFlag = '<img class="pop-country-flag" src="markers/flags/' + countryFlagCode + '.png" alt="" aria-hidden="true" onerror="this.remove()">';
          } catch (countryFlagError) {}
        }
        return ((he += f("", "")), u(p(ge, (he += ve + v(fe, ye, !1, !0) + (de ? '<div class="pop-row pop-row-capital-country pop-row-country"><span>Country:</span><span class="pop-country-value">' + countryFlag + '<span>' + e(de) + "</span></span></div>" : "")), photo)));
      }
      var we = "";
      function _e(a, l) {
        if (null != l && "" !== (l = "string" == typeof l ? l.trim() : l) && !1 !== l) {
          var s = n[a] || a,
            c =
              "date" === a
                ? e(
                    (function (e) {
                      try {
                        var t = String(null == e ? "" : e).trim();
                        if (!t) return "";
                        var r = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                        if (!r) return t;
                        var a = Number(r[1]),
                          n = Number(r[2]),
                          i = Number(r[3]);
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
                      } catch (t) {
                        return String(null == e ? "" : e);
                      }
                    })(l),
                  )
                : "area" === a ||
                    "eez" === a ||
                    "areaeez" === a ||
                    "population" === a ||
                    "radius_km" === a ||
                    "gravity_ms2" === a ||
                    "distance_ly" === a
                  ? r(l) + (i[a] || "")
                  : "size" === a
                    ? e(o(l)) + (/\blight years?\b/i.test(String(l)) ? "" : " light years")
                    : "galaxies" === a
                      ? e(o(l))
                      : "mass" === a
                        ? e(o(String(l))) + (/\bSuns\b/i.test(String(l)) ? "" : " Suns")
                        : e(String(l));
          if ("web" !== a) we += '<div class="pop-row"><span>' + e(s) + ": " + c + "</span></div>";
          else
            try {
              var u = String(l);
              we +=
                '<div class="pop-row"><span>' +
                e(s) +
                ': <a class="pop-link" target="_blank" href="' +
                e(u) +
                '">' +
                e(t(u)) +
                "</a></span></div>";
            } catch (t) {
              we += '<div class="pop-row"><span>' + e(s) + ": " + c + "</span></div>";
            }
        }
      }
      var Se = !1;
      try {
        var be = String(l.__rm_space || "").toLowerCase(),
          Le = String(l.desc || "") + String(l.__rm_facts_html || "");
        Se = ("solar" === be || "stars" === be || "milkyway" === be) && /(?:Distance|Size|Mass):/i.test(Le);
      } catch (Be) {}
      for (var ke = 0; ke < a.length; ke++) {
        var Ce = a[ke];
        (!l.__rm_photo_detail || Ce !== "type") &&
          "desc" !== Ce &&
          "img" !== Ce &&
          "flag" !== Ce &&
          "coat" !== Ce &&
          (("year" === Ce && null != l.date) ||
            ((!Se || ("size" !== Ce && "mass" !== Ce)) && null != l[Ce] && _e(Ce, l[Ce])));
      }
      var Pe = "";
      try {
        (b = (null != l.desc ? String(l.desc) : "").trim()) && (Pe = '<div class="pop-desc">' + b + "</div>");
      } catch (qe) {}
      var Ne = '<div class="pop-title"><b>' + s + "</b></div>",
        je = "";
      try {
        je += f(l.flag, l.coat);
      } catch (Ie) {}
      var isSpacePopup = /^(solar|stars|milkyway|moon|mars|localgroup|laniakea|universe)$/.test(String(l.__rm_space || "").toLowerCase());
      je += isSpacePopup ? Pe + we : we + Pe;
      var xe = "";
      try {
        if (l.img) {
          var Ae = String(l.img),
            ze = -1 !== Ae.indexOf("/") || -1 !== Ae.indexOf("\\") ? Ae : "images/space/" + Ae;
          xe += g(
            (function (e) {
              try {
                if (!(e = String(null == e ? "" : e).trim())) return "";
                if (/^images\/space\/thumbs\//i.test(e)) return e;
                if (/^images\/space\//i.test(e)) return e.replace(/^images\/space\//i, "images/space/thumbs/");
                if (-1 === e.indexOf("/") && -1 === e.indexOf("\\")) return "images/space/thumbs/" + e;
              } catch (e) {}
              return String(null == e ? "" : e);
            })(ze),
            ze,
          );
        }
      } catch (Me) {
        xe = "";
      }
      return u(p(Ne, je, xe));
    };
  })(),
  (function () {
    function e(e) {
      try {
        var t = Number(e);
        return isFinite(t) ? t.toFixed(6) : "";
      } catch (e) {
        return "";
      }
    }
    function t(e) {
      try {
        if (!(e = String(e || ""))) return;
        if (navigator && navigator.clipboard && "function" == typeof navigator.clipboard.writeText)
          return void navigator.clipboard.writeText(e).catch(function () {});
        var t = document.createElement("textarea");
        ((t.value = e),
          t.setAttribute("readonly", "readonly"),
          (t.style.position = "fixed"),
          (t.style.left = "-9999px"),
          (t.style.top = "0"),
          document.body.appendChild(t),
          t.select());
        try {
          document.execCommand("copy");
        } catch (e) {}
        document.body.removeChild(t);
      } catch (e) {}
    }
    var r = null,
      a = null,
      n = null,
      i = null,
      o = null,
      l = "",
      s = null,
      c = !1;
    function u() {
      try {
        if (!(c && r && s && map && "function" == typeof map.latLngToContainerPoint)) return;
        var e = map.latLngToContainerPoint(s),
          t = e.x,
          a = e.y;
        ((r.style.left = Math.round(t) + "px"), (r.style.top = Math.round(a) + "px"));
      } catch (e) {}
    }
    function p() {
      try {
        ((c = !1), r && (r.style.display = "none"), (l = ""), (s = null));
      } catch (e) {}
    }
    try {
      window.rmCoordsPanelHide = p;
    } catch (e) {}
  })(),
  (function () {
    function e(e) {
      try {
        if (!e || !e.classList) return null;
        for (var t = 0; t < e.classList.length; t++) {
          var r = String(e.classList[t] || "");
          if (
            /^rm-solar-/.test(r) &&
            "rm-solar-feature" !== r &&
            0 !== r.indexOf("rm-solar-type-") &&
            0 !== r.indexOf("rm-solar-size-")
          )
            return r.replace(/^rm-solar-/, "");
        }
      } catch (e) {}
      return null;
    }
    function t(t) {
      try {
        if (!t || "function" != typeof t.getBBox) return;
        var r = e(t);
        if (!r) return;
        try {
          if (!t.hasAttribute("data-rm-solar-fill")) {
            var a = t.getAttribute("fill");
            ((null != a && "" !== a) || (a = "#ffffff"), t.setAttribute("data-rm-solar-fill", a));
          }
        } catch (e) {}
        var n = t.ownerSVGElement,
          i = t.parentNode;
        if (!n || !i) return;
        var o = t.getAttribute("data-rm-center") || "",
          l = t.getAttribute("data-rm-edge") || "",
          s = null,
          c = null,
          u = null;
        if (o && l && map && "function" == typeof map.latLngToLayerPoint)
          try {
            var p = o.split(","),
              d = l.split(","),
              m = map.latLngToLayerPoint([Number(p[0]), Number(p[1])]),
              f = map.latLngToLayerPoint([Number(d[0]), Number(d[1])]),
              y = Math.hypot(Number(f.x) - Number(m.x), Number(f.y) - Number(m.y));
            isFinite(y) && y > 0 && ((s = 2 * y), (c = m.x - y), (u = m.y - y));
          } catch (e) {}
        if (!(isFinite(s) && isFinite(c) && isFinite(u) && s > 0)) {
          var g = t.getBBox();
          if (
            !g ||
            !isFinite(g.x) ||
            !isFinite(g.y) ||
            !isFinite(g.width) ||
            !isFinite(g.height) ||
            g.width <= 0 ||
            g.height <= 0
          )
            return;
          ((s = Math.max(g.width, g.height)), (c = g.x + (g.width - s) / 2), (u = g.y + (g.height - s) / 2));
        }
        var v = n.querySelector("defs");
        v ||
          ((v = document.createElementNS("http://www.w3.org/2000/svg", "defs")),
          n.insertBefore(v, n.firstChild || null));
        var h = "rm-clip-solar-" + r,
          w = "rm-img-solar-" + r,
          _ = "/images/solar/" + r + ".webp",
          S = n.querySelector("#" + h);
        for (
          S ||
          ((S = document.createElementNS("http://www.w3.org/2000/svg", "clipPath")).setAttribute("id", h),
          S.setAttribute("clipPathUnits", "userSpaceOnUse"),
          v.appendChild(S));
          S.firstChild;
        )
          S.removeChild(S.firstChild);
        var b = t.cloneNode(!1);
        (b.removeAttribute("class"),
          b.removeAttribute("style"),
          b.removeAttribute("fill"),
          b.removeAttribute("stroke"),
          S.appendChild(b));
        var RMCore = n.querySelector("#" + w);
        (RMCore
          ? (RMCore.setAttributeNS("http://www.w3.org/1999/xlink", "href", _),
            RMCore.setAttribute("href", _),
            RMCore.setAttribute("clip-path", "url(#" + h + ")"))
          : ((RMCore = document.createElementNS("http://www.w3.org/2000/svg", "image")).setAttribute("id", w),
            RMCore.setAttribute("class", "rm-solar-image rm-solar-image-" + r),
            RMCore.setAttributeNS("http://www.w3.org/1999/xlink", "href", _),
            RMCore.setAttribute("href", _),
            RMCore.setAttribute("preserveAspectRatio", "xMidYMid slice"),
            RMCore.setAttribute("clip-path", "url(#" + h + ")"),
            RMCore.setAttribute("pointer-events", "none")),
          RMCore.setAttribute("x", String(c)),
          RMCore.setAttribute("y", String(u)),
          RMCore.setAttribute("width", String(s)),
          RMCore.setAttribute("height", String(s)),
          (RMCore.parentNode !== i || RMCore.nextSibling !== t) && i.insertBefore(RMCore, t),
          t.setAttribute("fill", "transparent"));
      } catch (e) {}
    }
    function r() {
      try {
        for (var e = document.querySelectorAll("path.rm-solar-feature"), t = 0; t < e.length; t++)
          try {
            var r = e[t].getAttribute("data-rm-solar-fill");
            null != r && "" !== r && e[t].setAttribute("fill", r);
          } catch (e) {}
        for (var a = document.querySelectorAll("image.rm-solar-image"), n = 0; n < a.length; n++)
          try {
            a[n] && a[n].parentNode && a[n].parentNode.removeChild(a[n]);
          } catch (e) {}
        for (var i = document.querySelectorAll('clipPath[id^="rm-clip-solar-"]'), o = 0; o < i.length; o++)
          try {
            i[o] && i[o].parentNode && i[o].parentNode.removeChild(i[o]);
          } catch (e) {}
      } catch (e) {}
    }
    function a() {
      try {
        var a = "";
        try {
          a = String(location && location.pathname ? location.pathname : "").toLowerCase();
        } catch (e) {
          a = "";
        }
        if ("/solar" !== a && 0 !== a.indexOf("/solar/") && 0 !== a.indexOf("/layer/solar")) return void r();
        var n = document.querySelectorAll("path.rm-solar-feature");
        if (!n || !n.length) return void r();
        var i = null;
        try {
          i = map && "function" == typeof map.getZoom ? Number(map.getZoom()) : null;
        } catch (e) {
          i = null;
        }
        if (null == i && !map) return void r();
        for (var o = {}, l = 0; l < n.length; l++) {
          try {
            var s = e(n[l]);
            s && (o["rm-img-solar-" + s] = !0);
          } catch (e) {}
          t(n[l]);
        }
        try {
          for (var c = document.querySelectorAll("image.rm-solar-image"), u = 0; u < c.length; u++) {
            var p = "";
            try {
              p = String(c[u].id || "");
            } catch (e) {
              p = "";
            }
            if (p && !o[p])
              try {
                c[u] && c[u].parentNode && c[u].parentNode.removeChild(c[u]);
              } catch (e) {}
          }
          for (var d = document.querySelectorAll('clipPath[id^="rm-clip-solar-"]'), m = 0; m < d.length; m++) {
            var f = "";
            try {
              f = String(d[m].id || "").replace(/^rm-clip-solar-/, "rm-img-solar-");
            } catch (e) {
              f = "";
            }
            if (f && !o[f])
              try {
                d[m] && d[m].parentNode && d[m].parentNode.removeChild(d[m]);
              } catch (e) {}
          }
        } catch (e) {}
      } catch (e) {}
    }
    function n() {
      !(function (e) {
        try {
          requestAnimationFrame(function () {
            requestAnimationFrame(e);
          });
        } catch (t) {
          setTimeout(e, 0);
        }
      })(a);
    }
    try {
      (document.addEventListener("DOMContentLoaded", n),
        "undefined" != typeof map &&
          map &&
          "function" == typeof map.on &&
          (map.on("zoomstart movestart resize viewreset", n),
          map.on(
            "zoom move zoomend moveend resize viewreset layeradd overlayadd layerremove overlayremove baselayerchange",
            n,
          )));
      var i = null;
      function o() {
        try {
          var e = document.querySelector(".mm-pane_space_data-pane");
          if (!e || i) return;
          (i = new MutationObserver(function () {
            n();
          })).observe(e, { childList: !0, subtree: !0, attributes: !1 });
        } catch (e) {}
      }
      (o(), setTimeout(o, 500), setTimeout(n, 100), setTimeout(n, 300), setTimeout(n, 800));
    } catch (l) {}
  })());

/* Rawmaps UI integration: formerly index.patches.js. */
/* rm-final-panel-fixes-js */
(function () {
  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }
  function hasText(el, text) {
    return el && String(el.textContent || "").indexOf(text) !== -1;
  }
  function setImportant(el, prop, value) {
    try {
      if(el.style.getPropertyValue(prop)===String(value)&&el.style.getPropertyPriority(prop)==="important")return;
      el.style.setProperty(prop, value, "important");
    } catch (e) {}
  }
  function clearInline(el, props) {
    props.forEach(function (prop) {
      try {
        el.style.removeProperty(prop);
      } catch (e) {}
    });
  }
  function removeMoveUiButton() {
    qsa(".easy-button-button.rm-ui-sem").forEach(function (button) {
      try {
        if (button.parentNode) button.parentNode.removeChild(button);
      } catch (e) {}
    });
  }
  function currentProjectionMap() {
    var name = "";
    try {
      if (window.rmCurrentBasemapName) name = String(window.rmCurrentBasemapName() || "");
    } catch (e) {}
    try {
      if (!name) name = String(window.__rmLastBasemapName || "");
    } catch (e) {}
    if (name === "Countries" || name === "Earth") return "earth";
    if (name === "Moon") return "moon";
    if (name === "Mars") return "mars";
    if (name === "Solar System") return "solar";
    if (name === "Nearest Stars") return "stars";
    if (name === "Milky Way") return "milkyway";
    if (name === "Local Galaxies") return "local-group";
    if (name === "Laniakea Supercluster" || name === "Laniakea") return "laniakea";
    if (name === "Universe" || name === "Universe" || name === "Universe") return "universe";
    try {
      if (document.body.classList.contains("earth") || document.body.classList.contains("countries")) return "earth";
      if (document.body.classList.contains("moon")) return "moon";
      if (document.body.classList.contains("mars")) return "mars";
      if (document.body.classList.contains("solar")) return "solar";
      if (document.body.classList.contains("stars")) return "stars";
      if (document.body.classList.contains("milkyway")) return "milkyway";
      if (document.body.classList.contains("local-group")) return "local-group";
      if (document.body.classList.contains("laniakea")) return "laniakea";
      if (document.body.classList.contains("universe") || document.body.classList.contains("observable-universe")) return "universe";
    } catch (e) {}
    return "";
  }
  function dockProjectionSwitch() {
    var top = document.querySelector(".mm-top.mm-left");
    if (!top) return;
    var dock = window.__rmEnsureProjectionDock ? window.__rmEnsureProjectionDock() : top.querySelector(".rm-projection-docked");
    if (!dock) {
      dock = document.createElement("div");
      dock.className = "mm-control rm-projection-docked";
      dock.setAttribute("aria-label", "Projection view");
      var share = top.querySelector(".rm-share-control");
      if (share && share.parentNode === top) top.insertBefore(dock, share.nextSibling);
      else top.appendChild(dock);
    }
    var mapName = currentProjectionMap();
    var projectionMapLabels = {
      "Countries spheres mode":"earth", "Zobrazení států":"earth", "Earth projection mode":"earth", "Zobrazení Země":"earth",
      "Sea zones spheres mode":"eez", "Zobrazení států a mořských oblastí":"eez",
      "Moon projection":"moon", "Zobrazení Měsíce":"moon", "Mars projection mode":"mars", "Zobrazení Marsu":"mars",
      "Solar System view":"solar", "Sluneční soustava view":"solar", "Zobrazení Sluneční soustavy":"solar",
      "Nearest Stars view":"stars", "Zobrazení nejbližších hvězd":"stars", "Milky Way view":"milkyway", "Zobrazení Mléčné dráhy":"milkyway",
      "Local Galaxies view":"local-group", "Zobrazení místní skupiny galaxií":"local-group",
      "Laniakea Supercluster view":"laniakea", "Zobrazení nadkupy galaxií Laniakea":"laniakea",
      "Universe view":"universe", "Zobrazení pozorovatelného vesmíru":"universe"
    };
    qsa(".rm-countries-spheres-mode,.rm-moon-projection-mode").forEach(function (el) {
      if (el.hasAttribute("data-rm-projection-map")) return;
      var key = String(el.getAttribute("aria-label") || "").trim(), projectionMap = projectionMapLabels[key];
      if (projectionMap) el.setAttribute("data-rm-projection-map", projectionMap);
    });
    /* Countries is the real Earth map control. The older Earth projection
       control is a disconnected duplicate and must not be shown or docked. */
    qsa(".rm-earth-projection-mode").forEach(function (el) {
      try {
        if (el.parentNode) el.parentNode.removeChild(el);
      } catch (e) {}
    });
    var selector = mapName === "earth"
      ? '.rm-countries-spheres-mode[data-rm-projection-map="earth"]'
      : mapName && mapName !== "eez"
        ? '.rm-moon-projection-mode[data-rm-projection-map="' + mapName + '"]'
        : "";
    var wanted = selector ? document.querySelector(selector) : null;
    var current = dock.querySelector('.rm-countries-spheres-mode[data-rm-projection-map],.rm-moon-projection-mode[data-rm-projection-map]');
    if (current && current !== wanted) {
      var home = current.__rmProjectionHome;
      if (home && home.parent && document.documentElement.contains(home.parent)) {
        if (home.next && home.next.parentNode === home.parent) home.parent.insertBefore(current, home.next);
        else home.parent.appendChild(current);
      }
    }
    if (wanted && wanted.parentNode !== dock) {
      wanted.__rmProjectionHome = { parent: wanted.parentNode, next: wanted.nextSibling };
      var earlyPlaceholder = dock.querySelector(".rm-projection-early-placeholder");
      if (earlyPlaceholder && earlyPlaceholder.parentNode) earlyPlaceholder.parentNode.removeChild(earlyPlaceholder);
      dock.appendChild(wanted);
    }
    try {
      var placeholder = dock.querySelector(".rm-projection-early-placeholder");
      if (placeholder && dock.children.length > 1) placeholder.parentNode.removeChild(placeholder);
    } catch (e) {}
    dock.style.display = "";
  }
  function normalizeProjection3dLabels() {
    qsa(".rm-projection-docked > .rm-moon-mode").forEach(function (group) {
      var buttons = group.querySelectorAll(":scope > .rm-moon-mode-btn");
      if (buttons.length !== 2 || group.__rmViewBound) return;
      group.__rmViewBound = true;
      group.setAttribute("role", "group");
      var pending = window.RMRouteIdentity?.resolve(location.href)?.projection;
      function syncView() {
        var mode = buttons[1].classList.contains("is-active") ? "3d" :
          buttons[0].classList.contains("is-active") ? "2d" : null;
        if (mode === pending) pending = null;
        var selected = pending || mode;
        if (!selected) return;
        group.dataset.viewMode = selected;
        buttons.forEach(function (btn, i) {
          btn.setAttribute("aria-pressed", String(selected === (i ? "3d" : "2d")));
        });
      }
      var observer = new MutationObserver(syncView);
      buttons.forEach(function (btn, i) {
        btn.setAttribute("aria-label", i ? "3D" : "2D");
        observer.observe(btn, {attributes:true, attributeFilter:["class"]});
      });
      group.addEventListener("click", function (event) {
        var btn = event.target.closest(".rm-moon-mode-btn");
        if (!btn) return;
        if (btn.getAttribute("aria-pressed") === "true") {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        pending = null;
        group.classList.add("rm-view-animate");
      }, true);
      syncView();
    });
  }
  function syncEarthGlobeBaseLock() {
    var panel = document.querySelector(".rm-earth-basemaps-control");
    if (!panel) return;
    var locked = false;
    var wasLocked = panel.classList.contains("rm-globe-base-locked");
    if (locked && !wasLocked) {
      try {
        panel.dataset.rmRestoreBase = String(window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "physical");
      } catch (e) {}
    }
    panel.classList.toggle("rm-globe-base-locked", locked);
    qsa(".rm-earth-basemap-thumb", panel).forEach(function (button) {
      var isBlank = String(button.getAttribute("data-k") || "") === "blank";
      button.disabled = locked;
      button.tabIndex = locked ? -1 : 0;
      if (locked) {
        button.classList.toggle("is-active", isBlank);
        button.setAttribute("aria-pressed", isBlank ? "true" : "false");
      }
    });
    if (!locked) {
      if (wasLocked) {
        var restoreKey = String(
          panel.dataset.rmRestoreBase || window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "physical",
        ).toLowerCase();
        qsa(".rm-earth-basemap-thumb", panel).forEach(function (button) {
          var active = String(button.getAttribute("data-k") || "") === restoreKey;
          button.classList.toggle("is-active", active);
          button.setAttribute("aria-pressed", active ? "true" : "false");
        });
        try {
          if (window.rmSetCountriesBackgroundBase) window.rmSetCountriesBackgroundBase(restoreKey);
        } catch (e) {}
        try {
          if (window.rmSyncCountriesBackgroundVisibility) window.rmSyncCountriesBackgroundVisibility("Countries");
        } catch (e) {}
      }
      return;
    }
    try {
      var background = window.layer_countries_background_map;
      if (background && window.map && map.hasLayer && map.hasLayer(background)) map.removeLayer(background);
    } catch (e) {}
    try {
      if (window.layer_countries_globe && typeof window.layer_countries_globe.setBaseKey === "function") {
        window.layer_countries_globe.setBaseKey("blank");
      }
    } catch (e) {}
  }
  function isCustomPanel(el) {
    if (!el || !el.querySelector) return false;
    if (el.querySelector(".rm-ui-toggle,.rm-ui-sem")) return false;
    if (
      el.classList.contains("rm-maps-control") ||
      el.classList.contains("rm-subcontrol") ||
      el.classList.contains("rm-earth-basemaps-control") ||
      el.classList.contains("rm-support")
    )
      return true;
    return (
      hasText(el, "Countries") ||
      hasText(el, "Earth") ||
      hasText(el, "Territories") ||
      hasText(el, "Territories") ||
      hasText(el, "Labels")
    );
  }
  function fixPanels() {
    removeMoveUiButton();
    dockProjectionSwitch();
    normalizeProjection3dLabels();
    syncEarthGlobeBaseLock();
    var top = document.querySelector(".mm-top.mm-left");
    if (!top) return;
    var panels = qsa(".mm-control-layers, .rm-subcontrol, .rm-support", top)
      .filter(isCustomPanel)
      .filter(function (el) {
        var cs = window.getComputedStyle ? getComputedStyle(el) : null;
        return (
          !(cs && (cs.display === "none" || cs.visibility === "hidden")) &&
          !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length)
        );
      });
    panels.sort(function (a, b) {
      var ab = a && a.classList && a.classList.contains("rm-earth-basemaps-control") ? 1 : 0;
      var bb = b && b.classList && b.classList.contains("rm-earth-basemaps-control") ? 1 : 0;
      return ab - bb;
    });
    var rightMode = document.body && document.body.classList.contains("rm-ui-right");
    var y = 15;
    if (rightMode) {
      qsa(".mm-control", top)
        .filter(function (el) {
          return panels.indexOf(el) < 0;
        })
        .forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r && r.bottom > y) y = r.bottom;
        });
      y += 15;
    }
    var narrow = !!(window.matchMedia && window.matchMedia("(max-width: 480px)").matches);
    panels.forEach(function (panel, panelIndex) {
      if (panel.classList.contains("rm-maps-control")) {
        var mapsToggle = panel.querySelector(".mm-control-layers-toggle");
        var mapsList = panel.querySelector(".mm-control-layers-list");
        [panel, mapsToggle].forEach(function (el) {
          if (el) ["width", "min-width", "max-width"].forEach(function (prop) { el.style.removeProperty(prop); });
        });
        if (mapsList && mapsList.dataset.rmForcedCollapsed) {
          mapsList.style.removeProperty("display");
          delete mapsList.dataset.rmForcedCollapsed;
        }
        var mapsDockLeft = (panel.getBoundingClientRect().right + 6) + "px";
        if (document.documentElement.style.getPropertyValue("--rm-maps-dock-left") !== mapsDockLeft) document.documentElement.style.setProperty("--rm-maps-dock-left", mapsDockLeft);
        return;
      }
      if (panel.classList.contains("rm-subcontrol") && panel.closest(".mm-bottom")) {
        var layerTriggerWidth = window.innerWidth <= 700 ? "34px" : "160px";
        ["width", "min-width", "max-width"].forEach(function (key) { setImportant(panel, key, layerTriggerWidth); });
        ["height", "min-height", "max-height"].forEach(function (key) { setImportant(panel, key, window.innerWidth <= 700 ? "34px" : "36px"); });
        setImportant(panel, "margin-top", "0");
        var overlayToggle = panel.querySelector("a.mm-control-layers-toggle");
        if (overlayToggle) {
          if (window.rmSyncLayerButtonLabels) window.rmSyncLayerButtonLabels();
          ["width", "min-width", "max-width"].forEach(function (key) { setImportant(overlayToggle, key, layerTriggerWidth); });
          ["height", "min-height", "max-height"].forEach(function (key) { setImportant(overlayToggle, key, window.innerWidth <= 700 ? "34px" : "36px"); });
        }
        return;
      }
      var list = panel.querySelector(".mm-control-layers-list");
      var hasExpandedClass = !!(
        panel.classList && panel.classList.contains("mm-control-layers-expanded")
      );
      var panelRectBefore = panel.getBoundingClientRect ? panel.getBoundingClientRect() : null;
      var visuallyCollapsedMaps = !!(
        panel.classList &&
        panel.classList.contains("rm-maps-control") &&
        panelRectBefore &&
        panelRectBefore.height <= 50
      );
      if (list && hasExpandedClass && !visuallyCollapsedMaps && list.dataset.rmForcedCollapsed === "1") {
        list.style.removeProperty("display");
        delete list.dataset.rmForcedCollapsed;
      }
      var listHidden = !!(list && window.getComputedStyle && getComputedStyle(list).display === "none");
      var collapsed = visuallyCollapsedMaps || listHidden || !hasExpandedClass;
      if (collapsed && !hasExpandedClass && list) {
        setImportant(list, "display", "none");
        list.dataset.rmForcedCollapsed = "1";
      }
      var panelWidth = collapsed ? (narrow ? "34px" : "104px") : "210px";
      setImportant(panel, "width", panelWidth);
      setImportant(panel, "min-width", panelWidth);
      setImportant(panel, "max-width", panelWidth);
      setImportant(panel, "box-sizing", "border-box");
      setImportant(
        panel,
        "margin-top",
        rightMode
          ? "0"
          : panel.classList && panel.classList.contains("rm-earth-basemaps-control")
            ? "0"
            : panelIndex
              ? "10px"
              : "-10px",
      );
      if (rightMode) {
        setImportant(panel, "position", "fixed");
        setImportant(panel, "right", "10px");
        setImportant(panel, "left", "auto");
        setImportant(panel, "top", Math.round(y) + "px");
        setImportant(panel, "z-index", "10000");
        setImportant(panel, "margin-left", "0");
        setImportant(panel, "margin-right", "0");
        setImportant(panel, "flex", "0 0 " + panelWidth);
        y += panel.getBoundingClientRect().height + 15;
      } else {
        ["position", "right", "left", "top", "z-index", "margin-left", "margin-right"].forEach(function (prop) {
          try {
            panel.style.removeProperty(prop);
          } catch (e) {}
        });
        if (collapsed) {
          var toggle = panel.querySelector("a.mm-control-layers-toggle");
          if (toggle) {
            var toggleWidth = narrow ? "32px" : "102px";
            setImportant(toggle, "width", toggleWidth);
            setImportant(toggle, "max-width", toggleWidth);
            setImportant(toggle, "min-width", toggleWidth);
          }
        }
      }
      if (list) {
        setImportant(list, "padding-top", "8px");
        setImportant(list, "padding-bottom", "8px");
      }
    });
    var mapsPanel = panels.filter(function (el) {
      return el.classList.contains("rm-maps-control") || hasText(el, "Nearest Stars") || hasText(el, "Solar System");
    })[0];
    if (mapsPanel) {
      qsa(".rm-layer-section-title", mapsPanel).forEach(function (el) {
        setImportant(el, "display", "none");
      });
      qsa(".rm-map-row,label", mapsPanel).forEach(function (el) {
        Array.prototype.forEach.call(el.childNodes || [], function (node) {
          if (node && node.nodeType === 3) {
            var text = String(node.nodeValue || "").replace("Laniakea Supercluster", "Laniakea");
            if (text !== node.nodeValue) node.nodeValue = text;
          }
        });
        qsa("span", el).forEach(function (span) {
          if (span && span.childNodes && span.childNodes.length === 1 && span.firstChild.nodeType === 3) {
            var text = String(span.firstChild.nodeValue || "").replace("Laniakea Supercluster", "Laniakea");
            if (text !== span.firstChild.nodeValue) span.firstChild.nodeValue = text;
          }
        });
      });
      qsa(".mm-control-layers-base, .rm-map-row, label", mapsPanel).forEach(function (el) {
        setImportant(el, "border-top", "0");
        setImportant(el, "border-bottom", "0");
        setImportant(el, "border-left", "0");
      });
      qsa(".rm-map-row", mapsPanel).forEach(function (el) {
        setImportant(el, "min-height", "34px");
        setImportant(el, "padding-top", "4px");
        setImportant(el, "padding-bottom", "4px");
        setImportant(el, "gap", "8px");
        setImportant(el, "border-radius", "12px");
        if (el.classList && el.classList.contains("is-active")) {
          setImportant(el, "background", "transparent");
          setImportant(el, "background-color", "transparent");
          setImportant(el, "color", "green");
        } else {
          clearInline(el, ["background", "background-color", "color", "box-shadow", "font-weight"]);
        }
      });
      qsa(
        ".rm-map-row:nth-child(2),.rm-map-row:nth-child(3),.rm-map-row:nth-child(5),.rm-map-row:nth-child(6)",
        mapsPanel,
      ).forEach(function (el) {
        setImportant(el, "margin-top", "0");
        setImportant(el, "margin-bottom", "0");
      });
      qsa(
        'input[type="radio"], input[name="rm-custom-basemap"], input.mm-control-layers-selector',
        mapsPanel,
      ).forEach(function (input) {
        if (input.closest && input.closest(".rm-integrated-earth-layers")) return;
        setImportant(input, "position", "absolute");
        setImportant(input, "opacity", "0");
        setImportant(input, "width", "0");
        setImportant(input, "height", "0");
        setImportant(input, "margin", "0");
        setImportant(input, "padding", "0");
        setImportant(input, "border", "0");
        setImportant(input, "pointer-events", "none");
        try {
          input.style.setProperty("appearance", "none", "important");
          input.style.setProperty("-webkit-appearance", "none", "important");
        } catch (e) {}
      });
    }
    qsa(".mm-control-layers-overlays label, .mm-control-layers-base label", top).forEach(function (el) {
      if (!mapsPanel || !mapsPanel.contains(el)) {
        setImportant(el, "padding-top", "4px");
        setImportant(el, "padding-bottom", "4px");
        setImportant(el, "min-height", "26px");
        setImportant(el, "box-sizing", "border-box");
      }
    });
    qsa(".rm-moon-toprow", top).forEach(function (el) {
      setImportant(el, "margin-bottom", "6px");
    });
    qsa('.rm-moon-mode-btn[data-mode="flags"]', top).forEach(function (el) {
      setImportant(el, "color", "#111");
      setImportant(el, "-webkit-text-fill-color", "#111");
      qsa("*", el).forEach(function (child) {
        setImportant(child, "color", "#111");
        setImportant(child, "-webkit-text-fill-color", "#111");
        setImportant(child, "background", "transparent");
      });
    });
  }
  function boot() {
    fixPanels();
    setTimeout(fixPanels, 50);
    setTimeout(fixPanels, 250);
    setTimeout(fixPanels, 1000);
    try {
      if (window.map && map.on)
        map.on("baselayerchange rmroute", function () {
          setTimeout(function () {
            dockProjectionSwitch();
            syncEarthGlobeBaseLock();
          }, 0);
        });
      window.addEventListener("popstate", function () {
        setTimeout(function () {
          dockProjectionSwitch();
          syncEarthGlobeBaseLock();
        }, 0);
      });
      document.addEventListener("click", function (ev) {
        var target = ev && ev.target && ev.target.closest ? ev.target.closest(".rm-countries-mode-btn") : null;
        if (target) {
          setTimeout(syncEarthGlobeBaseLock, 0);
          setTimeout(syncEarthGlobeBaseLock, 80);
        }
      });
      document.addEventListener(
        "click",
        function (ev) {
          var target =
            ev && ev.target && ev.target.closest
              ? ev.target.closest(".mm-control-layers-toggle,.rm-ctl-close")
              : null;
          if (target) {
            setTimeout(fixPanels, 0);
            setTimeout(fixPanels, 80);
          }
        },
        true,
      );
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
  try {
    // Tile and marker insertions never change the projection/control panel.
    // Filter the DOM observer to relevant controls and coalesce bursts.
    var controlSelector=".mm-control,.mm-control-container,.rm-projection-docked,.rm-countries-spheres-mode,.rm-moon-projection-mode,.rm-earth-projection-mode,.rm-ui-sem,.rm-subcontrol,.rm-support";
    var fixQueued=false;
    new MutationObserver(function (records) {
      if(fixQueued||!rmUiMutationAffects(records,controlSelector))return;
      fixQueued=true;
      requestAnimationFrame(function(){fixQueued=false;fixPanels();});
    }).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {}
  try {
    window.addEventListener("resize", fixPanels);
  } catch (e) {}
})();

/* Focus each newly opened note once. Never steal focus during map redraws. */
(function(){
  var seen=new WeakSet();
  window.rmFocusPointNote=function(root){
    var input=root?.matches?.('.rm-coords-pop-text')?root:root?.querySelector?.('.rm-coords-pop-text');
    if(!input||!input.isConnected||!input.getClientRects().length||seen.has(input))return;
    if(!input.__rmNoteKeysBound){
      input.__rmNoteKeysBound=true;
      ['keydown','keyup','keypress','pointerdown','mousedown'].forEach(function(type){input.addEventListener(type,function(e){e.stopPropagation();});});
    }
    input.focus({preventScroll:true});
    if(document.activeElement===input){seen.add(input);input.setSelectionRange(input.value.length,input.value.length);}
  };
  // Legacy 2D and globe popups share the editor markup but not their lifecycle.
  new MutationObserver(function(records){
    records.forEach(function(record){record.addedNodes.forEach(function(node){
      if(node.nodeType!==1)return;
      if(node.matches('.rm-coords-pop-text')||node.querySelector('.rm-coords-pop-text'))window.rmFocusPointNote(node);
    });});
  }).observe(document.body,{childList:true,subtree:true});
})();
/* Keep Make Point's toolbar state in sync when the coordinates popup is closed. */
(function () {
  try {
    if (window.__rmCoordsCloseTopSync) return;
    window.__rmCoordsCloseTopSync = true;
    function turnMakePointOff() {
      try {
        if (typeof window.rmCoordsTopEnable === "function") window.rmCoordsTopEnable(false);
      } catch (e) {}
      try {
        if (typeof window.__rmTopToolsSyncButtons === "function") window.__rmTopToolsSyncButtons();
      } catch (e) {}
    }
    document.addEventListener(
      "click",
      function (ev) {
        try {
          var target = ev && ev.target && ev.target.closest ? ev.target.closest(".rm-coords-close") : null;
          if (!target) return;
          if (target.closest && target.closest(".rm-measure-tooltip,.rm-measure-tip,.rm-measure-popup")) return;
          if (target.closest && !target.closest(".rm-coords-panel")) return;
          setTimeout(turnMakePointOff, 0);
          setTimeout(turnMakePointOff, 80);
        } catch (e) {}
      },
      true,
    );
    try {
      if (window.map && map.on) {
        map.on("popupclose", function (ev) {
          try {
            try {
              if (!window.__rmCoordsUserPopupClose || Date.now() - window.__rmCoordsUserPopupClose > 800) return;
            } catch (_e) {
              return;
            }
            var source = ev && ev.popup && ev.popup._source;
            if (window.__rmCoordsMarker && source !== window.__rmCoordsMarker) return;
            if (
              !window.__rmCoordsMarker &&
              !(
                ev &&
                ev.popup &&
                ev.popup._container &&
                ev.popup._container.querySelector &&
                ev.popup._container.querySelector(".rm-coords-panel")
              )
            )
              return;
            setTimeout(turnMakePointOff, 0);
            setTimeout(turnMakePointOff, 80);
          } catch (e) {}
        });
      }
    } catch (e) {}
  } catch (e) {}
})();

/* Ignore tile/marker churn in observers that only manage controls and details.
   A changed subtree may contain a newly attached control or reused popup. */
function rmUiMutationAffects(records, selector) {
  for(var i=0;i<records.length;i++){
    var record=records[i],target=record.target;
    if(target.nodeType===1&&target.closest(selector))return true;
    var lists=[record.addedNodes,record.removedNodes];
    for(var j=0;j<lists.length;j++)for(var k=0;k<lists[j].length;k++){
      var node=lists[j][k];
      if(node.nodeType===1&&(node.matches(selector)||node.querySelector(selector)))return true;
    }
  }
  return false;
}

/* Leaflet controls live in a stacking context above popup panes. Hide only
   controls whose rectangles overlap the active popup, then restore them. */
(function () {
  try {
    if (!window.map || map.__rmPopupControlOcclusion) return;
    map.__rmPopupControlOcclusion = true;
    var queued = false;
    function visiblePopup() {
      var nodes = map.getContainer().querySelectorAll(".mm-popup,.rm-countries-globe-popup");
      for (var i = nodes.length - 1; i >= 0; i--) {
        var style = getComputedStyle(nodes[i]);
        if (style.display !== "none" && style.visibility !== "hidden" && nodes[i].getBoundingClientRect().width > 0)
          return nodes[i];
      }
      return null;
    }
    function sync() {
      queued = false;
      var controls = document.querySelectorAll("#map .mm-control,.rm-search-control");
      for (var i = 0; i < controls.length; i++) controls[i].classList.remove("rm-control-behind-popup");
      try {
        var size = map.getSize ? map.getSize() : null;
        if (size && size.x > 790) return;
      } catch (e) {}
      var popup = visiblePopup();
      if (!popup) return;
      var p = popup.getBoundingClientRect();
      for (var j = 0; j < controls.length; j++) {
        var control = controls[j];
        if (control.closest && control.closest(".rm-tools-panel")) continue;
        if (control.contains(popup) || popup.contains(control)) continue;
        var c = control.getBoundingClientRect();
        if (
          c.width > 0 &&
          c.height > 0 &&
          c.left < p.right &&
          c.right > p.left &&
          c.top < p.bottom &&
          c.bottom > p.top
        ) {
          control.classList.add("rm-control-behind-popup");
        }
      }
    }
    var settleTimer1 = 0,
      settleTimer2 = 0;
    function schedule() {
      if (!queued) {
        queued = true;
        requestAnimationFrame(sync);
      }
      clearTimeout(settleTimer1);
      clearTimeout(settleTimer2);
      settleTimer1 = setTimeout(sync, 60);
      settleTimer2 = setTimeout(sync, 260);
    }
    map.on("popupopen popupclose moveend zoomend", schedule);
    new MutationObserver(function(records){if(rmUiMutationAffects(records,'.mm-popup,.rm-countries-globe-popup,.mm-control,.rm-search-control'))schedule();}).observe(map.getContainer(), { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    schedule();
  } catch (e) {}
})();

/* Recalculate the map and the open detail after a phone orientation change. */
(function () {
  try {
    if (!window.map || map.__rmOrientationResizePatched) return;
    map.__rmOrientationResizePatched = true;
    var orientationTimer = 0;
    function refreshAfterOrientation() {
      clearTimeout(orientationTimer);
      orientationTimer = setTimeout(function () {
        try { map.invalidateSize({ animate: false, pan: false }); } catch (_eInvalidate) {}
        try {
          if (map._popup && map._popup.update) map._popup.update();
          map.fire("resize", { newSize: map.getSize ? map.getSize() : null });
        } catch (_ePopupUpdate) {}
        try {
          if (window.layer_countries_globe && window.layer_countries_globe._resize)
            window.layer_countries_globe._resize();
        } catch (_eGlobeResize) {}
      }, 120);
    }
    window.addEventListener("orientationchange", refreshAfterOrientation);
    if (window.visualViewport) window.visualViewport.addEventListener("resize", refreshAfterOrientation);
  } catch (_eOrientationPatch) {}
})();

/* Dock the actual popup outside Leaflet's moving map pane. */
(function () {
  if (!window.map || map.__rmWidePopupPanelDocked) return;
  map.__rmWidePopupPanelDocked = true;
  var root = map.getContainer();
  var queued = false;
  function sync() {
    queued = false;
    var wide = root.clientWidth > 790 && !window.matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches;
    root.querySelectorAll(".mm-popup,.rm-countries-globe-popup").forEach(function (popup) {
      // A docked popup is a direct map child: keep its selection gestures
      // away from Leaflet's drag handler without cancelling browser selection.
      if (!popup.__rmSelectionEventsBound) {
        popup.__rmSelectionEventsBound = true;
        ["pointerdown", "mousedown", "touchstart", "dblclick"].forEach(function (type) {
          popup.addEventListener(type, function (event) { event.stopPropagation(); });
        });
      }
      if (popup.matches(".rm-coords-popup,.rm-countries-globe-coords-popup,.rm-moon-globe-coords-popup,.rm-mars-globe-coords-popup,.rm-stars3d-coords")) return;
      var scrollPanel = popup.querySelector(".mm-popup-scrolled");
      if (!scrollPanel && popup.matches(".rm-countries-globe-popup")) {
        Array.prototype.some.call(popup.children, function (child) {
          if (!child.classList.contains("rm-countries-globe-popup-close")) { scrollPanel = child; return true; }
          return false;
        });
      }
      if (scrollPanel && !scrollPanel.__rmDockedScrollCloseBound) {
        scrollPanel.__rmDockedScrollCloseBound = true;
        var syncScrolledClose = function () { popup.classList.toggle("rm-popup-panel-scrolled", scrollPanel.scrollTop > 0.5); };
        scrollPanel.addEventListener("scroll", syncScrolledClose, { passive: true });
        syncScrolledClose();
      }
      if (popup.matches('.rm-countries-globe-popup') && (popup.querySelector('.pop-wrap[data-rm-type="country"],.pop-wrap[data-rm-type="eez"]') || (!popup.matches('.rm-earth-flat-popup') && popup.querySelector('.pop-wrap[data-rm-type="flag"],.pop-wrap[data-rm-type="coat"]')))) {
        popup.classList.toggle('rm-earth-compact-detail', !wide);
      }
      if (wide) {
        popup.classList.add("rm-popup-docked");
        // Leaflet can reinsert a reused popup into its moving pane.
        if (popup.parentNode !== root) {
          popup.__rmPopupHome = popup.parentNode;
          root.appendChild(popup);
        }
      } else if (popup.classList.contains("rm-popup-docked")) {
        popup.classList.remove("rm-popup-docked");
        var home = popup.__rmPopupHome;
        if (home && root.contains(home)) home.appendChild(popup);
        delete popup.__rmPopupHome;

      }
    });
  }
  function schedule() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }
  window.rmSyncWideDetailNow=sync;
  map.on("popupopen", sync);
  map.on("resize", schedule);
  new MutationObserver(function(records){if(rmUiMutationAffects(records,'.mm-popup,.rm-countries-globe-popup'))schedule();}).observe(root, { childList: true, subtree: true });
  window.addEventListener("resize", schedule);
  sync();
})();

/* A user switching maps or projection starts with no selected feature. */
(function () {
  function turnOffMeasurementForSwitch() {
    try { if (typeof window.rmMeasureTopEnable === "function") window.rmMeasureTopEnable(false); } catch (_e) {}
    try { if (typeof window.rmMeasureClearAll === "function") window.rmMeasureClearAll(); } catch (_e) {}
    try { if (typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff(); } catch (_e) {}
  }
  function clearSelectionForSwitch(destinationKey) {
    turnOffMeasurementForSwitch();
    try { if (window.rmCancelProjectionDetail) window.rmCancelProjectionDetail(); } catch (_) {}
    try { if (window.map && map.closePopup) map.closePopup(); } catch (_e) {}
    try {
      if (window.map && map.eachLayer) map.eachLayer(function (layer) {
        if (layer && typeof layer._closePopup === "function" && (destinationKey || !window.RMLayers.popupEntry(layer._popup))) layer._closePopup(true);
      });
    } catch (_eActivePopup) {}
    ["layer_countries_globe", "layer_eez_globe", "layer_earth_globe", "layer_moon_globe", "layer_mars_globe", "layer_stars_globe", "layer_localgroup_globe"].forEach(function (key) {
      try {
        var layer = window[key];
        if (layer && layer._closePopup && (destinationKey || !window.RMLayers.popupEntry(layer._popup))) layer._closePopup(true);
      } catch (_e) {}
    });
    try { if (window.rmClearSelected) window.rmClearSelected(); } catch (_e) {}
    try { if (window.rmEarthPointSelection) window.rmEarthPointSelection.clear(); } catch (_e) {}
    try { if (window.rmClearHover) window.rmClearHover(); } catch (_e) {}
    try {
      var parts = location.pathname.split("/").filter(Boolean);
      var root = destinationKey ? "/" + destinationKey : parts[0] === "layer" ? "/layer/" + (parts[1] || "earth") : "/" + (parts[0] || "earth");
      var params = new URLSearchParams(location.search || "");
      ["lb", "lbf", "lbc"].forEach(function (key) { params.delete(key); });
      var query = params.toString();
      history.replaceState(null, "", root + (query ? "?" + query : "") + (location.hash || ""));
    } catch (_e) {}
  }
  document.addEventListener("click", function (event) {
    var target = event.target && event.target.closest ? event.target : null;
    if (!target) return;
    if (target.closest(".rm-map-row, .rm-projection-docked .rm-moon-mode-btn, .rm-countries-mode-btn, .rm-eez-mode-btn, .rm-earth-projection-btn, [data-projection], [data-proj]")) {
      var row=target.closest('.rm-map-row'),input=row&&row.querySelector('[data-map-name]');
      var key=input&&({'Earth':'earth','Moon':'moon','Mars':'mars','Solar System':'solar','Nearest Stars':'stars','Milky Way':'milkyway','Local Galaxies':'local-group','Laniakea':'laniakea','Laniakea Supercluster':'laniakea','Universe':'universe','Universe':'universe'})[input.getAttribute('data-map-name')];
      window.__rmRequestedMapRoot=key||null;
      window.__rmWidePlanetHomePending=!!(key&&window.rmMapViewStateIsolation&&window.rmMapViewStateIsolation.shouldUseWidePlanetHome(key));
      clearSelectionForSwitch(key);
      // Layer activation can finish by restoring its remembered route. Clear
      // the previous detail after those synchronous activation handlers too.
      if (key) requestAnimationFrame(function () { clearSelectionForSwitch(key); });
    }
  }, true);
  try {
    if (window.map && map.on) map.on("baselayerchange rmroute", turnOffMeasurementForSwitch);
  } catch (_eMapEvents) {}
  // A removed 3D layer must not retain its detail when it is opened again.
  try {
    if (window.map && map.on) map.on("layerremove", function (event) {
      var layer = event && event.layer;
      if (layer && typeof layer._closePopup === "function") layer._closePopup(true);
    });
  } catch (_eLeavingPopup) {}
})();

/* Keep the layer trigger label visible and tied to the active map. */
(function () {
  function sync() {
    var name = "";
    try { name = String(window.rmCurrentBasemapName && window.rmCurrentBasemapName() || window.__rmLastBasemapName || ""); } catch (e) {}
    var path = location.pathname.split("/")[1];
    if (/^(Countries|Territories|Earth)$/.test(name)) name = "Earth";
    if (!name) name = ({earth:"Earth",countries:"Earth",moon:"Moon",mars:"Mars",solar:"Solar System",stars:"Nearest Stars"})[path] || "Earth";
    var label = name + " Layers";
    document.querySelectorAll(".mm-bottom .mm-control-layers-toggle").forEach(function (button) {
      if (button.closest(".rm-planet-lighting-control")) return;
      var buttonLabel = button.closest(".rm-earth-basemaps-control") ? "Map backgrounds" : label;
      if (button.textContent !== buttonLabel) button.textContent = buttonLabel;
      if (button.getAttribute("aria-label") !== buttonLabel) button.setAttribute("aria-label", buttonLabel);
      if (button.getAttribute("title") !== buttonLabel) button.setAttribute("title", buttonLabel);
    });
  }
  window.rmSyncLayerButtonLabels = sync;
  var pending = false;
  new MutationObserver(function (records) {
    if (pending || !rmUiMutationAffects(records,'.mm-control-layers-toggle,.mm-bottom,.mm-control-container')) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; sync(); });
  }).observe(document.body, {childList:true,subtree:true});
  if(window.map&&map.on)map.on('baselayerchange rmroute',sync);
  window.addEventListener("popstate", sync);
  sync();
})();

/* A touch tap activates an arrow exactly once, on release. Mouse and keyboard
   retain the ordinary click path. No global cooldown, no DOM replacement on down. */
(function(){
  var start=null;
  var selector='button.rm-pop-arrow[data-rm-dir],button.rm-lb-arrow';
  function target(event){return event.target&&event.target.closest?event.target.closest(selector):null;}
  document.addEventListener('touchstart',function(event){
    start=null;
    var button=target(event);
    if(!button||button.disabled||event.touches.length!==1)return;
    var touch=event.touches[0];
    start={button:button,id:touch.identifier,x:touch.clientX,y:touch.clientY};
    event.stopPropagation();
  },{capture:true,passive:true});
  document.addEventListener('touchend',function(event){
    var tap=start;start=null;
    if(!tap)return;
    var button=target(event);
    if(button!==tap.button||!button.isConnected||button.disabled)return;
    var touch=Array.prototype.find.call(event.changedTouches,function(t){return t.identifier===tap.id;});
    if(!touch||Math.hypot(touch.clientX-tap.x,touch.clientY-tap.y)>12)return;
    if(!event.cancelable)return;
    event.preventDefault();
    event.stopImmediatePropagation();
    button.click();
  },{capture:true,passive:false});
  document.addEventListener('touchcancel',function(){start=null;},{capture:true,passive:true});
})();

/* Feedback survives the replacement of the popup during navigation. */
(function () {
  var timer;
  window.rmFlashPopupArrow = function (direction) {
    clearTimeout(timer);
    document.documentElement.setAttribute("data-rm-arrow-flash", direction < 0 ? "prev" : "next");
    timer = setTimeout(function () {
      document.documentElement.removeAttribute("data-rm-arrow-flash");
    }, 300);
  };
})();

/* Synchronize country/EEZ selection for programmatic detail navigation. */ (function(){if(!window.map)return; map.on("popupopen",function(e){var p=e.popup,s=p&&p._source,el=p&&p.getElement&&p.getElement();if(s&&s.setStyle&&el&&el.querySelector(".pop-wrap[data-rm-type=country],.pop-wrap[data-rm-type=eez]")){window.__rmLbSelectedPolygon=s;setTimeout(function(){if(map._popup===p&&window.rmSelectLayer)window.rmSelectLayer(s);},0);}});})();

/* Universe 2D shares the glowing active-point ring with the 3D view. */
(function(){var ring=null,hiddenLabel=null;function clear(){if(hiddenLabel){hiddenLabel.classList.remove('rm-universe-name-replaced');hiddenLabel=null;}if(ring){map.removeLayer(ring);ring=null;}}function sync(event){
 var p=event&&event.popup||map._popup,source=p&&p._source,identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);if(!/^\/universe(?:\/|$)/.test(location.pathname)||(identity&&identity.projection==='3d')||!p||!map.hasLayer(p)||!source||!map.hasLayer(source)){clear();return;}
 var ll=source&&source.getLatLng?source.getLatLng():p.getLatLng();if(!ll){clear();return;}var pane=map.getPane('rmUniverseSelectionPane')||map.createPane('rmUniverseSelectionPane');pane.style.zIndex='690';pane.style.pointerEvents='none';
 if(!ring)ring=RMCore.marker(ll,{pane:'rmUniverseSelectionPane',interactive:false,keyboard:false,icon:RMCore.divIcon({className:'rm-universe2d-active-ring',html:'',iconSize:[21,21],iconAnchor:[10.5,10.5]})}).addTo(map);else ring.setLatLng(ll);
 var label=ring.getElement().querySelector('.rm-universe-active-name');if(!label){label=document.createElement('span');label.className='rm-universe-active-name';ring.getElement().appendChild(label);}var props=source&&source.feature&&source.feature.properties;label.textContent=props&&props.name||p.getElement().querySelector('.pop-title')?.textContent||''; if(hiddenLabel)hiddenLabel.classList.remove('rm-universe-name-replaced');hiddenLabel=Array.from(map.getContainer().querySelectorAll('.rm-universe-static-label')).find(function(el){return el.textContent===label.textContent;});if(hiddenLabel)hiddenLabel.classList.add('rm-universe-name-replaced');

}if(window.map){map.on('popupopen',sync);map.on('popupclose baselayerchange',clear);setTimeout(sync,0);}})();

/* Light up the selected 2D Laniakea cluster itself. */
(function(){var icon=null;function clear(){if(icon)icon.classList.remove('rm-laniakea-active-cluster');icon=null;}function sync(event){clear();var identity=window.RMRouteIdentity&&window.RMRouteIdentity.resolve(location.href);if(!/^\/laniakea(?:\/|$)/.test(location.pathname)||(identity&&identity.projection==='3d'))return;var p=event&&event.popup||map._popup,source=p&&p._source;icon=source&&source._icon;if(icon)icon.classList.add('rm-laniakea-active-cluster');}if(window.map){map.on('popupopen',sync);map.on('popupclose baselayerchange',clear);setTimeout(sync,0);}})();

/* Every astronomical lightbox selects through the active map's actual detail. */
// Popup arrows alone use this immediate camera move. Ordinary clicks, direct
// URLs, lightboxes and the separate magnifier retain their existing behavior.
window.rmCenterSpaceArrow=function(scene,feature,key){
  if(!scene||!feature||!scene._container)return false;
  if(scene._flat&&scene._flatCenter&&typeof scene._flatP3==='function'){
    var p=scene._flatP3(feature);
    if(!p||!Number.isFinite(Number(p[0]))||!Number.isFinite(Number(p[1])))return false;
    return window.rmObjectNavigation.centerFlat(scene,Number(p[0]),-Number(p[1]));
  }
  var props=feature.properties||{};
  var p3=typeof scene._p3==='function'?scene._p3(key==='localgroup'||key==='laniakea'?props:feature):props.p3;
  if(!p3||p3.length<3||!Array.from(p3).slice(0,3).every(function(n){return Number.isFinite(Number(n));}))return false;
  var x=Number(p3[0]),y=Number(p3[2]),z=-Number(p3[1]),len=Math.hypot(x,y,z);
  if(len>1e-8){
    scene._rotY=-Math.atan2(x,z);
    scene._rotX=Math.max(-1.45,Math.min(1.45,Math.atan2(y,Math.hypot(x,z))));
  }
  // At close zoom a more distant target could otherwise lie behind the
  // camera. Back away only as much as necessary to keep it in front.
  var near=Number(scene._camera&&scene._camera.near)||.01;
  if(Number.isFinite(scene._dist))scene._dist=Math.max(scene._dist,len+Math.max(near*2,len*.04,.01));
  if(scene._camera&&scene._camera.view&&scene._camera.view.enabled)scene._camera.clearViewOffset();
  window.rmObjectNavigation.rotate(scene,scene._rotX,scene._rotY);
  return true;
};
window.rmOpenAstroDetail=function(space,id,centerForNavigation){
 if(space==='solar'){
  var solarScene=window.layer_solar_3d,solarMap=window.map,requested=String(id||'').trim().replace(/^(?:solar|balls)-/,''),solarBody=null;
  if(!solarScene||!solarMap||!solarMap.hasLayer(solarScene))return false;
  function solarSlug(value){value=String(value||'').trim().toLowerCase();try{value=value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'');}catch(_solarNormalizeError){}return value.replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');}
  var requestedSlug=solarSlug(requested),solarBodies=solarScene._bodies||[];
  for(var si=0;si<solarBodies.length;si++){
   var candidate=solarBodies[si],candidateProps=candidate&&candidate.feature&&candidate.feature.properties||{},candidateId=String(candidateProps.id||candidate.id||'').replace(/^(?:solar|balls)-/,''),candidateName=candidateProps.name||candidate.name||'';
   if(solarSlug(candidateId)===requestedSlug||solarSlug(candidateName)===requestedSlug){solarBody=candidate;break;}
  }
  if(!solarBody)return false;
  if(centerForNavigation){
   if(solarScene._solarRotation)solarScene._solarFollow=true;
   if(solarScene._camera?.view?.enabled)solarScene._camera.clearViewOffset();
   var radius=Number(solarBody.__mesh?.cur)||0;
   var fov=Number(solarScene._camera?.fov)||45;
   solarScene._dist=Math.max(solarScene._dist,radius*(1+1/(.65*Math.tan(fov*Math.PI/360))));
   solarScene.__rmAstroRenderState=null;solarScene.__rm3dRenderState=null;
  }
  if(solarScene._setFocusBody)solarScene._setFocusBody(solarBody,false);
  if(solarScene._showFeaturePopup){solarScene._showFeaturePopup(solarBody,0,0);return true;}
  return false;
 }
 var layers={moon:['layer_moon_globe','layer_moon'],mars:['layer_mars_globe','layer_mars'],stars:['layer_stars_3d','layer_stars'],milkyway:['layer_milkyway_3d','layer_milkyway_0'],localgroup:['layer_localgroup_3d','layer_localgroup'],laniakea:['layer_laniakea_3d','layer_laniakea'],universe:['layer_universe_3d','layer_universe']};
 var keys=layers[space];if(!keys)return false;
 var scene=window[keys[0]],found=null;
 if(scene&&map.hasLayer(scene)){
  if(scene.openFeaturePopupById)return !!scene.openFeaturePopupById(id);
  (scene._markers||[]).some(function(marker){var item=marker.__rmFeature||marker.__rmBody,p=item&&item.feature?item.feature.properties:item&&item.properties;
   if(p&&String(p.id||p.seq||'')===String(id)){found=item;return true;}return false;});
  if(found&&scene._showFeaturePopup){scene._showFeaturePopup(found);return true;}
  return false;
 }
 function find(layer){if(!layer||found)return;var p=layer.feature&&layer.feature.properties;if(p&&String(p.id||p.seq||'')===String(id)){found=layer;return;}if(layer.eachLayer)layer.eachLayer(find);}
 find(window[keys[1]]);if(!found)return false;
 if(found.__rmEnsurePopup)found.__rmEnsurePopup();
 var ll=found.getLatLng?found.getLatLng():found.getBounds?rmNavigationPolygonAnchor(found):null;
 found.openPopup&&found.openPopup(ll);return true;
};

/* Space names use the exact click handler of their owning Leaflet feature. */
(function(){
 var names='.rm-moon-tip,.rm-mars-tip,.rm-stars-tip,.rm-milkyway-tip,.rm-localgroup-tip,.rm-laniakea-tip,.rm-universe-tip,.rm-universe-object-tip';
 function hit(event){
  if(!/^\/(moon|mars|stars|milkyway|local-group|laniakea|universe)(\/|$)/.test(location.pathname))return null;
  return event.target&&event.target.closest?event.target.closest('.mm-tooltip:is('+names+')'):null;
 }
 ['pointerdown','mousedown','dblclick'].forEach(function(type){document.addEventListener(type,function(event){if(hit(event))event.stopPropagation();},true);});
 document.addEventListener('click',function(event){
  var label=hit(event);if(!label||typeof map==='undefined')return;
  var source=null;
  map.eachLayer(function(layer){var tip=layer.getTooltip&&layer.getTooltip();if(tip&&tip.getElement()===label)source=layer;});
  if(!source)return;
  event.preventDefault();event.stopImmediatePropagation();
  source.fire('click',{latlng:source.getLatLng?source.getLatLng():source.getBounds().getCenter(),originalEvent:event});
 },true);
})();

/* Home is an action: flash briefly while preserving keyboard focus. */
(function () {
 var timer;
 document.addEventListener('click', function (event) {
  var home = event.target.closest && event.target.closest('.mm-control-zoomhome-home');
  if (!home) return;
  clearTimeout(timer);
  home.classList.add('rm-home-flash');
  timer = setTimeout(function () { home.classList.remove('rm-home-flash'); }, 300);
 }, true);
})();

/* Mobile bottom sheet controls and footer suppression for all detail popup roots. */
(function(){
  if(!window.map||map.__rmMobileDetailSheets)return;
  map.__rmMobileDetailSheets=true;
  var root=map.getContainer(),active=null,queued=false;
  var styleKeys=['position','left','right','top','bottom','transform','width','max-width','height','max-height','overflow','box-sizing'];
  function isDetail(p){return p&&!p.matches('.rm-coords-popup,.rm-countries-globe-coords-popup,.rm-moon-globe-coords-popup,.rm-mars-globe-coords-popup,.rm-space-globe-coords-popup,.rm-stars3d-coords')&&!p.querySelector('.rm-coords-panel');}
  function saveStyles(p){if(p.__rmMobileSheetStyles)return;p.__rmMobileSheetStyles={};styleKeys.forEach(function(k){p.__rmMobileSheetStyles[k]=[p.style.getPropertyValue(k),p.style.getPropertyPriority(k)];});var body=p.matches('.mm-popup')?p.querySelector('.mm-popup-content'):Array.prototype.find.call(p.children,function(n){return !n.classList.contains('rm-countries-globe-popup-close');});if(body){p.__rmMobileSheetBody=body;p.__rmMobileSheetBodyStyles={};['max-height','overflow-y','overscroll-behavior','box-sizing','padding-top'].forEach(function(k){p.__rmMobileSheetBodyStyles[k]=[body.style.getPropertyValue(k),body.style.getPropertyPriority(k)];});}var scrolled=p.querySelector('.mm-popup-scrolled');if(scrolled){p.__rmMobileSheetScrolled=scrolled;p.__rmMobileSheetScrolledStyles={};['max-height','overflow-y'].forEach(function(k){p.__rmMobileSheetScrolledStyles[k]=[scrolled.style.getPropertyValue(k),scrolled.style.getPropertyPriority(k)];});}}
  function mobileClose(p){return p&&p.querySelector('.rm-countries-globe-popup-close,.rm-moon-globe-popup-close,.rm-mars-globe-popup-close,.mm-popup-close-button');}
  function pinClose(p){var close=mobileClose(p),host=p&&p.querySelector('.rm-pop');if(!close||!host||close.parentNode===host)return;if(!close.__rmMobileCloseHome)close.__rmMobileCloseHome={parent:close.parentNode,next:close.nextSibling};host.insertBefore(close,host.firstChild);}
  function restoreClose(p){var close=mobileClose(p),home=close&&close.__rmMobileCloseHome;if(!home)return;var next=home.next&&home.next.parentNode===home.parent?home.next:null;home.parent.insertBefore(close,next);delete close.__rmMobileCloseHome;}  function restoreStyles(p){var saved=p.__rmMobileSheetStyles;if(saved)Object.keys(saved).forEach(function(k){var v=saved[k];if(v[0])p.style.setProperty(k,v[0],v[1]);else p.style.removeProperty(k);});var body=p.__rmMobileSheetBody,bs=p.__rmMobileSheetBodyStyles;if(body&&bs)Object.keys(bs).forEach(function(k){var v=bs[k];if(v[0])body.style.setProperty(k,v[0],v[1]);else body.style.removeProperty(k);});delete p.__rmMobileSheetStyles;delete p.__rmMobileSheetBody;delete p.__rmMobileSheetBodyStyles;}
  // Keep the native actions in their detail markup (navigation and zoom bind
  // there). A fixed header delegates to those same actions only while expanded.
  function countryOrderControl(type,p){
    var cs=/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
    var labels=cs?{name:'Název',population:'Obyvatelstvo',area:'Rozloha'}:{name:'Name',population:'Population',area:'Area'};
    if(type==='eez')labels.eez='EEZ';
    var box=document.createElement('span');
    box.className='rm-country-order';
    box.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h12M3 10h8M3 15h4M17 9v11m-4-4 4 4 4-4"/></svg><span class="rm-detail-action-label"></span><select></select>';
    var select=box.querySelector('select');
    select.setAttribute('aria-label',cs?'Řadit podle':'Sort by');
    for(var key in labels)select.add(new Option(labels[key],key));
    function reflect(){
      select.value=rmCountryOrder[type];
      box.querySelector('span').textContent=labels[select.value];
      box.title=select.getAttribute('aria-label')+' · '+labels[select.value];
      box.classList.toggle('is-numeric',select.value!=='name');
    }
    box.refreshOrder=reflect;
    reflect();
    select.addEventListener('change',function(){
      rmCountryOrder[type]=select.value;
      p.querySelectorAll('.rm-country-order').forEach(el=>el.refreshOrder());
    });
    ['pointerdown','click'].forEach(event=>select.addEventListener(event,e=>e.stopPropagation()));
    return box;
  }
  function syncExpandedHeader(p,expanded,desktop){
    var arrows=p.querySelector('.rm-pop-arrows');
    var type=arrows?.closest('.pop-wrap')?.dataset.rmType;
    var nextArrow=arrows?.querySelector('.rm-pop-next');
    var sortable=nextArrow&&(type==='country'||type==='eez');
    if(sortable&&!arrows.querySelector('.rm-country-order'))nextArrow.before(countryOrderControl(type,p));
    var header=p.querySelector(':scope > .rm-expanded-sheet-header');
    if(!expanded){if(header)header.remove();return;}
    if(!header){header=document.createElement('nav');header.className='rm-expanded-sheet-header';header.setAttribute('aria-label','Detail controls');p.insertBefore(header,p.firstChild);}
    var sources=arrows?Array.from(arrows.querySelectorAll('button,a')).filter(function(el){return !el.hidden&&!el.matches('.rm-pop-share')&&(desktop||(getComputedStyle(el).display!=='none'&&el.getClientRects().length));}):[];
    var close=mobileClose(p);if(close)sources.push(close);
    var old=header.__rmSources||[];
    if(old.length===sources.length&&sources.every(function(el,i){return el===old[i];}))return;
    header.__rmSources=sources;
    header.replaceChildren();
    sources.forEach(function(source){
      var b=document.createElement('button');b.type='button';b.className='rm-expanded-sheet-action';
      var isClose=source===close,prev=source.matches('.rm-pop-prev')||source.getAttribute('data-rm-dir')==='-1'||source.textContent.trim()==='‹',next=source.matches('.rm-pop-next')||source.getAttribute('data-rm-dir')==='1'||source.textContent.trim()==='›';
      var label=source.getAttribute('aria-label')||source.title||(isClose?'Close detail':prev?'Previous':next?'Next':'Detail action');
      b.setAttribute('aria-label',label);b.title=label;
      if(isClose||prev||next){
        var d=isClose?'M6 6l12 12M18 6L6 18':prev?'M15 5l-7 7 7 7':'M9 5l7 7-7 7';
        b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
      }else{var svg=source.querySelector('svg');if(svg)b.appendChild(svg.cloneNode(true));else b.textContent=source.textContent;}
      var cs=/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
      var text=document.createElement('span');text.className='rm-detail-action-label';
      text.textContent=isClose?(cs?'Zavřít':'Close'):prev?(cs?'Předchozí':'Previous'):next?(cs?'Další':'Next'):source.matches('.rm-pop-zoom-fit')?(cs?'Přiblížit':'Zoom'):label;
      b.appendChild(text);
      b.addEventListener('pointerdown',function(e){e.stopPropagation();});
      b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(source.isConnected&&!source.disabled)source.click();});
      if(sortable&&source===nextArrow)header.appendChild(countryOrderControl(type,p));
      header.appendChild(b);
    });
  }
  function applyLayout(p,expanded){p.style.setProperty('--rm-sheet-top-gap',window.rmMobileSheetTopGap()+'px');p.style.setProperty('position','fixed','important');p.style.setProperty('left','max(0px, calc((100vw - 460px) / 2))','important');p.style.setProperty('right','auto','important');p.style.setProperty('top','auto','important');p.style.setProperty('bottom','0','important');p.style.setProperty('transform','none','important');p.style.setProperty('width','min(100vw, 460px)','important');p.style.setProperty('max-width','460px','important');p.style.setProperty('height',expanded?'calc(100svh - var(--rm-sheet-top-gap, 54px))':'var(--rm-compact-detail-height,150px)','important');p.style.setProperty('max-height',expanded?'calc(100svh - var(--rm-sheet-top-gap, 54px))':'var(--rm-compact-detail-height,150px)','important');p.style.setProperty('overflow','hidden','important');
    var body=p.__rmMobileSheetBody;if(body){body.style.setProperty('max-height',expanded?'calc(100svh - var(--rm-sheet-top-gap, 54px) - 40px)':'var(--rm-compact-detail-height,150px)','important');body.classList.add('rm-sheet-scroll-body');body.style.setProperty('overflow-y',expanded&&!p.querySelector('.mm-popup-scrolled')?'auto':'hidden','important');body.style.setProperty('overscroll-behavior','contain','important');body.style.setProperty('box-sizing','border-box','important');body.style.setProperty('padding-top',expanded?'0px':'26px','important');}
    if(p.matches('.mm-popup')){var scrolled=p.querySelector('.mm-popup-scrolled');if(scrolled){scrolled.style.setProperty('max-height',expanded?'calc(100svh - var(--rm-sheet-top-gap, 54px) - 40px)':'var(--rm-compact-detail-height,150px)','important');scrolled.style.setProperty('overflow-y',expanded?'auto':'hidden','important');}}
    syncExpandedHeader(p,expanded);
  }
  function clear(p){if(!p||!p.__rmMobileSheetStyles)return;syncExpandedHeader(p,false);if(p.__rmMobileSheetBody)p.__rmMobileSheetBody.classList.remove('rm-sheet-scroll-body');restoreClose(p);p.classList.remove('rm-mobile-detail-sheet','rm-mobile-detail-sheet-expanded');var b=p.querySelector(':scope > .rm-mobile-sheet-toggle');if(b)b.remove();if(p.matches('.rm-countries-globe-popup')){styleKeys.forEach(function(k){p.style.removeProperty(k);});var body=p.__rmMobileSheetBody;if(body)['max-height','overflow-y','overscroll-behavior','box-sizing','padding-top'].forEach(function(k){body.style.removeProperty(k);});delete p.__rmMobileSheetStyles;delete p.__rmMobileSheetBody;delete p.__rmMobileSheetBodyStyles;}else restoreStyles(p);var scrolled=p.__rmMobileSheetScrolled,ss=p.__rmMobileSheetScrolledStyles;if(scrolled&&ss)Object.keys(ss).forEach(function(k){var v=ss[k];if(v[0])scrolled.style.setProperty(k,v[0],v[1]);else scrolled.style.removeProperty(k);});delete p.__rmMobileSheetScrolled;delete p.__rmMobileSheetScrolledStyles;}
  function apply(){queued=false;var narrow=root.clientWidth<=790||window.matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches,found=null;root.querySelectorAll('.mm-popup,.rm-countries-globe-popup').forEach(function(p){if(isDetail(p)&&getComputedStyle(p).display!=='none'&&p.getBoundingClientRect().width>0)found=p;});
    if(active&&active!==found){syncExpandedHeader(active,false);clear(active);}active=found;root.classList.toggle('rm-mobile-detail-sheet-open',!!(narrow&&found));document.body.classList.toggle('rm-mobile-detail-sheet-open',!!(narrow&&found));
    if(!found||!narrow){if(found){clear(found);syncExpandedHeader(found,true,true);}return;}
    saveStyles(found);found.classList.add('rm-mobile-detail-sheet');pinClose(found);
    var button=found.querySelector(':scope > .rm-mobile-sheet-toggle');
    if(!button){button=document.createElement('button');button.type='button';button.className='rm-mobile-sheet-toggle';button.setAttribute('aria-label','Rozbalit panel');button.setAttribute('aria-expanded','false');button.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();var panel=found,btn=button,expanded=panel.classList.toggle('rm-mobile-detail-sheet-expanded');btn.setAttribute('aria-expanded',expanded?'true':'false');btn.setAttribute('aria-label',expanded?'Sbalit panel':'Rozbalit panel');if(!expanded){var body=panel.__rmMobileSheetBody;if(body)body.scrollTop=0;var scrolled=panel.querySelector('.mm-popup-scrolled');if(scrolled)scrolled.scrollTop=0;}applyLayout(panel,expanded);});found.appendChild(button);}
    applyLayout(found,found.classList.contains('rm-mobile-detail-sheet-expanded'));
  }
  var swipe=null;
  root.addEventListener('touchstart',function(e){
    swipe=null;
    if(!active||!active.classList.contains('rm-mobile-detail-sheet')||e.touches.length!==1||!active.contains(e.target))return;
    if(e.target.closest('a,input,select,textarea,button:not(.rm-mobile-sheet-toggle)'))return;
    var expanded=active.classList.contains('rm-mobile-detail-sheet-expanded');
    var handle=!!e.target.closest('.rm-mobile-sheet-toggle');
    var body=active.__rmMobileSheetBody,scrolled=active.querySelector('.mm-popup-scrolled');
    if(expanded&&!handle&&((body&&body.scrollTop>1)||(scrolled&&scrolled.scrollTop>1)))return;
    swipe={panel:active,expanded:expanded,x:e.touches[0].clientX,y:e.touches[0].clientY};
  },{capture:true,passive:true});
  root.addEventListener('touchmove',function(e){
    if(!swipe||e.touches.length!==1||swipe.panel!==active){swipe=null;return;}
    var dx=e.touches[0].clientX-swipe.x,dy=e.touches[0].clientY-swipe.y;
    if(Math.abs(dx)>Math.abs(dy)&&Math.abs(dx)>12){swipe=null;return;}
    var distance=swipe.expanded?dy:-dy;
    if(distance<-12){swipe=null;return;}
    if(distance>8&&distance>Math.abs(dx)){
      if(e.cancelable)e.preventDefault();
      e.stopPropagation();
      if(distance>=28){
        var btn=swipe.panel.querySelector(':scope > .rm-mobile-sheet-toggle');
        swipe=null;
        if(btn)btn.click();
      }
    }
  },{capture:true,passive:false});
  root.addEventListener('touchend',function(){swipe=null;},{capture:true,passive:true});
  root.addEventListener('touchcancel',function(){swipe=null;},{capture:true,passive:true});
  window.rmSyncMobileDetailNow=apply;
  function schedule(){if(queued)return;queued=true;Promise.resolve().then(apply);}
  map.on('popupopen popupclose resize',schedule);new MutationObserver(function(records){if(rmUiMutationAffects(records,'.mm-popup,.rm-countries-globe-popup'))schedule();}).observe(root,{childList:true,subtree:true});window.addEventListener('resize',schedule);schedule();
})();







/* Add a polygon-only zoom-to-fit control to Earth country and EEZ details. */
(function () {
  "use strict";
  function normalized(value) {
    return String(value == null ? "" : value).trim().toLowerCase().normalize ? String(value == null ? "" : value).trim().toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : String(value == null ? "" : value).trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function geometryOf(feature) {
    var geometry = feature && feature.geometry;
    return geometry && ["Polygon","MultiPolygon","LineString","MultiLineString"].includes(geometry.type) ? geometry : null;
  }
  function pointOf(feature) {
    var geometry = feature && feature.geometry;
    return geometry && geometry.type === "Point" && Array.isArray(geometry.coordinates) && geometry.coordinates.length >= 2 ? geometry : null;
  }
  function supportedFeature(feature, type) {
    var registered=window.RMLayers.get(type);
    return type === "country" || type === "eez" || (registered&&registered.geometry!=="point") ? !!geometryOf(feature) : !!pointOf(feature);
  }
  function featureForPopup(root, popup, type) {
    var thematic=window.RMLayers.popupEntry(root)||window.RMLayers.get(type);if(thematic)return thematic.api?.fitFeature();
    var source = popup && popup._source;
    if (source && supportedFeature(source.feature, type)) return source.feature;
    var globe = type === "eez" ? window.layer_eez_globe : window.layer_countries_globe;
    var layers = [globe, window.layer_earth_2d];
    for (var i = 0; i < layers.length; i++) {
      var layer = layers[i];
      if (layer && layer._popup === root) {
        var active = layer._activeFeature || layer._selectedFeature;
        if (supportedFeature(active, type)) return active;
        var anchor = layer._popupGlobeAnchor;
        if (type !== "country" && type !== "eez" && anchor && isFinite(Number(anchor.lat)) && isFinite(Number(anchor.lng))) {
          return { type: "Feature", geometry: { type: "Point", coordinates: [Number(anchor.lng), Number(anchor.lat)] }, properties: {} };
        }
      }
    }
    var wrap = root.querySelector(".pop-wrap");
    var wanted = normalized(wrap && wrap.getAttribute("data-rm-id"));
    var title = normalized(wrap && wrap.querySelector(".pop-title") && wrap.querySelector(".pop-title").textContent);
    var data = type === "eez" ? window.json_eez : type === "capital" ? window.json_cities : type === "flag" ? window.json_flags : type === "coat" ? window.json_coats : window.json_countries;
    var features = data && data.features || [];
    for (var j = 0; j < features.length; j++) {
      var feature = features[j], properties = feature && feature.properties || {}, keys = [properties.id, properties.s_id, properties.code2, properties.iso2, properties.iso_a2, properties.s_kod, properties.code3, properties.s_kod3, properties.name, properties.tname].map(normalized);
      if (supportedFeature(feature, type) && ((wanted && keys.indexOf(wanted) !== -1) || (title && keys.indexOf(title) !== -1))) return feature;
    }
    return null;
  }
  function pointsFor(geometry) {
    var points = [];
    function collect(node) {
      if (!Array.isArray(node)) return;
      if (node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
        if (isFinite(node[0]) && isFinite(node[1])) points.push([node[0], node[1]]);
        return;
      }
      for (var i = 0; i < node.length; i++) collect(node[i]);
    }
    collect(geometry.coordinates || []);
    return points;
  }
  function longitudeBounds(points) {
    var values = points.map(function (p) { var x = p[0] % 360; return x < 0 ? x + 360 : x; }).sort(function (a, b) { return a - b; });
    var gap = -1, start = values[0];
    for (var i = 0; i < values.length; i++) {
      var next = i + 1 < values.length ? values[i + 1] : values[0] + 360;
      if (next - values[i] > gap) { gap = next - values[i]; start = next % 360; }
    }
    var span = Math.max(0, 360 - gap), center = start + span / 2;
    while (center > 180) center -= 360;
    while (center < -180) center += 360;
    return [center - span / 2, center + span / 2];
  }
  // Shared popup zoom area: horizontal center, upper golden section vertically.
  // Keep the historical name because Earth and Space renderers already use it.
  // Shared navigation viewport (full available rectangle).
  // Earth 3D polygon fit: the entire free rectangle, not the golden section.
  window.rmNavigationFitArea=function(container,panel){
    if(!container||!panel)return null;
    var cr=container.getBoundingClientRect(),pr=panel.getBoundingClientRect();
    if(!cr.width||!cr.height||!pr.width||!pr.height)return null;
    var pad=4,left=pad,right=pad,top=pad,bottom=pad;
    var narrow=panel.classList.contains('rm-mobile-detail-sheet')||cr.width<=790||window.matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches;
    var bottomSheet=narrow||(pr.bottom>=cr.bottom-8&&pr.top>cr.top+cr.height*.35);
    if(bottomSheet){
      bottom=Math.max(pad,cr.bottom-pr.top+pad);
    }else if((panel.classList.contains('rm-popup-docked')||pr.right>=cr.right-18)&&pr.left>cr.left+cr.width*.30){
      right=Math.max(pad,cr.right-pr.left+pad);
    }
    if(bottomSheet){
      // Earth globe canvas is a sibling of the map controls, not their parent.
      var toolbar=0, mapRoot=container.closest('#map')||document.getElementById('map')||document;
      mapRoot.querySelectorAll('.mm-top.mm-left > .rm-maps-control > .mm-control-layers-toggle,.mm-control-zoomhome-home,.mm-top.mm-left > .rm-home-standalone,.mm-top.mm-left > .rm-projection-docked,.mm-top.mm-left > .rm-tools-quickbar,.mm-top.mm-left > .rm-tools-control > .rm-tools-toggle').forEach(function(el){
        var r=el.getBoundingClientRect(),style=getComputedStyle(el);
        if(r.width&&r.height&&r.top<cr.top+100&&style.visibility!=='hidden'&&style.display!=='none')toolbar=Math.max(toolbar,r.bottom-cr.top);
      });
      // Always reserve the top 42px toolbar even before controls finish mounting.
      top=Math.max(42+pad,toolbar+pad);
    }else{
      top=bottom=10;
    }
    var w=cr.width-left-right,h=cr.height-top-bottom;
    if(w<16||h<16)return null;
    return {preciseFit:!bottomSheet,left:left,right:right,top:top,bottom:bottom,width:w,height:h,cx:left+w/2,cy:top+h/2};
  };
  window.rmMobileFitArea=window.rmEarthPolygonFitArea=window.rmNavigationFitArea;
  // Fit the actual projected Earth polygon, using the same free rectangle as 3D.
  function earthFlatFitValues(points,area,w,h,baseZoom,basePpu,minZoom,maxZoom){
    var minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    points.forEach(function(p){
      var y=-Math.log(Math.tan(Math.PI/4+Math.max(-85.0511287798066,Math.min(85.0511287798066,p[1]))*Math.PI/360))*180/Math.PI;
      minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    });
    // The Earth canvas clips to a single world (-180..180), so a polygon
    // straddling the date line must keep both of its rendered halves in view.
    var sx=Math.max(1e-10,maxX-minX),sy=Math.max(1e-10,maxY-minY);
    var exact=baseZoom+Math.log2(Math.min(area.width/sx,area.height/sy)/basePpu);
    var zoom=Math.max(minZoom,Math.min(maxZoom,area.preciseFit?exact:Math.floor(exact*10+1e-8)/10));
    var ppu=basePpu*Math.pow(2,zoom-baseZoom);
    return {zoom:zoom,x:(minX+maxX)/2-(area.cx-w/2)/ppu,y:(minY+maxY)/2-(area.cy-h/2)/ppu,ppu:ppu};
  }
  window.rmFitEarthFlatPolygon=function(scene,feature,root){
    if(!scene||!scene._container||!scene._flatCenter||!geometryOf(feature))return false;
    root=root||scene._popup;
    var area=window.rmEarthPolygonFitArea(scene._container,root);
    if(!area)return false;
    var points=pointsFor(geometryOf(feature));if(!points.length)return false;
    var w=scene._container.clientWidth,h=scene._container.clientHeight;
    var min=isFinite(scene._flatMinZoom)?scene._flatMinZoom:0,max=isFinite(scene._flatMaxZoom)?scene._flatMaxZoom:20;
    if(typeof scene._earthFitZoomLimit==='function')max=Math.min(max,scene._earthFitZoomLimit());
    var fit=earthFlatFitValues(points,area,w,h,scene._flatZoom,scene._ppu(),min,max);
    scene._popupFitFlight=null;scene._solarFlight=null;
    scene._flatZoom=fit.zoom;scene._flatCenter.set(fit.x,0,fit.y);
    scene._dirty=true;scene._syncUrl();
    return true;
  };
  function fitLeaflet(feature, root, scene, popup, type, maxNavigationZoom, requestedPointZoom) {
    var geometry = geometryOf(feature), point = pointOf(feature), points = geometry && pointsFor(geometry), map = window.map || popup && popup._source && popup._source._map;
    if (point) {
      var lon = Number(point.coordinates[0]), lat = Number(point.coordinates[1]);
      if (!isFinite(lon) || !isFinite(lat)) return false;
      var pointZoom = Number.isFinite(requestedPointZoom)?requestedPointZoom:type === "capital" ? 10 : 6;
      if (scene && scene._flatCenter && scene._container && typeof scene._ppu === "function") {
        try {
          var crPoint = scene._container.getBoundingClientRect(), prPoint = root.getBoundingClientRect();
          var leftPoint = 18, topPoint = 58, rightPoint = 18, bottomPoint = 24;
          if (prPoint.width && prPoint.right >= crPoint.right - 8 && prPoint.left > crPoint.left + crPoint.width * .45) rightPoint += Math.min(crPoint.width * .55, crPoint.right - prPoint.left + 18);
          else if (prPoint.height && prPoint.bottom >= crPoint.bottom - 8 && prPoint.top > crPoint.top + crPoint.height * .35) bottomPoint += Math.min(crPoint.height * .65, crPoint.bottom - prPoint.top + 18);
          pointZoom = Math.max(0, Math.min(scene.options && isFinite(scene.options.maxZoom) ? scene.options.maxZoom : 20, pointZoom));
          var mobilePoint=window.rmMobileFitArea(scene._container,root); if(mobilePoint){leftPoint=mobilePoint.left;topPoint=mobilePoint.top;rightPoint=mobilePoint.right;bottomPoint=mobilePoint.bottom;}
          var ppuPoint = scene._ppu()*Math.pow(2,pointZoom-scene._flatZoom), cxPoint = leftPoint + (crPoint.width - leftPoint - rightPoint) / 2, cyPoint = topPoint + (crPoint.height - topPoint - bottomPoint) / 2;
          var mercPoint = Math.log(Math.tan(Math.PI / 4 + Math.max(-85.051128, Math.min(85.051128, lat)) * Math.PI / 360)) * 180 / Math.PI;
          scene._fitFlatView(lon - (cxPoint - crPoint.width / 2) / ppuPoint, -mercPoint - (cyPoint - crPoint.height / 2) / ppuPoint, pointZoom);
          return true;
        } catch (_eFlatPoint) { return false; }
      }
      if (map && typeof map.setView === "function") {
        try {
          var mapRect = map.getContainer().getBoundingClientRect(), panelRect = root.getBoundingClientRect(), usableCenterX = mapRect.width / 2, usableCenterY = mapRect.height / 2;
          if (panelRect.width && panelRect.right >= mapRect.right - 8 && panelRect.left > mapRect.left + mapRect.width * .45) usableCenterX = (panelRect.left - mapRect.left - 18) / 2;
          else if (panelRect.height && panelRect.bottom >= mapRect.bottom - 8 && panelRect.top > mapRect.top + mapRect.height * .35) usableCenterY = (panelRect.top - mapRect.top - 18) / 2;
          var fitArea=window.rmMobileFitArea(map.getContainer(),root); if(fitArea){usableCenterX=fitArea.cx;usableCenterY=fitArea.cy;}
          map.setView([lat, lon], Math.min(pointZoom, Number(map.getMaxZoom && map.getMaxZoom()) || pointZoom), { animate: false });
          map.panBy([mapRect.width / 2 - usableCenterX, mapRect.height / 2 - usableCenterY], { animate: true, duration: .55 });
          return true;
        } catch (_eMapPoint) { return false; }
      }
      return false;
    }
    if (!points || !points.length) return false;
    if((type==='country'||type==='eez')&&scene&&scene._flatCenter&&scene._spaceKey==='earth')return window.rmFitEarthFlatPolygon(scene,feature,root);
    if (scene && scene._flatCenter && scene._container && typeof scene._ppu === "function") {
      try {
        var flat = points.map(function (p) { return [p[0], -Math.log(Math.tan(Math.PI / 4 + Math.max(-85.051128, Math.min(85.051128, p[1])) * Math.PI / 360)) * 180 / Math.PI]; });
        var lonBounds = longitudeBounds(points), minY = Infinity, maxY = -Infinity;
        flat.forEach(function (p) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
        var container = scene._container, cr = container.getBoundingClientRect(), pr = root.getBoundingClientRect();
        var left = 18, top = 58, right = 18, bottom = 24;
        if (pr.width && pr.right >= cr.right - 8 && pr.left > cr.left + cr.width * .45) right += Math.min(cr.width * .55, cr.right - pr.left + 18);
        else if (pr.height && pr.bottom >= cr.bottom - 8 && pr.top > cr.top + cr.height * .35) bottom += Math.min(cr.height * .65, cr.bottom - pr.top + 18);
        var mobileArea=window.rmMobileFitArea(container,root);
        if(mobileArea){left=mobileArea.left;top=mobileArea.top;right=mobileArea.right;bottom=mobileArea.bottom;}
        var usableW = mobileArea ? mobileArea.width : Math.max(40, cr.width - left - right), usableH = mobileArea ? mobileArea.height : Math.max(40, cr.height - top - bottom);
        var spanX = Math.max(.0001, lonBounds[1] - lonBounds[0]), spanY = Math.max(.0001, maxY - minY);
        var ppu = Math.min(usableW / spanX, usableH / spanY);
        var zoom = Math.floor(Math.log(ppu * 360 * (scene._K || 1) / 256) / Math.LN2 + 1e-9);
        zoom = Math.max(scene.options && isFinite(scene.options.minZoom) ? scene.options.minZoom : 0, Math.min(scene.options && isFinite(scene.options.maxZoom) ? scene.options.maxZoom : 20, zoom));
        ppu = 256 * Math.pow(2, zoom) / 360 / (scene._K || 1);
        if(mobileArea){
          zoom=Math.floor(scene._flatZoom+Math.log2(Math.min(usableW/spanX,usableH/spanY)/scene._ppu())+1e-9);
          zoom=Math.max(isFinite(scene._flatMinZoom)?scene._flatMinZoom:0,Math.min(isFinite(scene._flatMaxZoom)?scene._flatMaxZoom:20,zoom));
          ppu=scene._ppu()*Math.pow(2,zoom-scene._flatZoom);
        }
        if(Number.isFinite(maxNavigationZoom)){zoom=Math.min(zoom,maxNavigationZoom);ppu=scene._ppu()*Math.pow(2,zoom-scene._flatZoom);} else { zoom=Math.min(Number.isFinite(scene._flatMaxZoom)?scene._flatMaxZoom:(Number.isFinite(scene.options?.maxZoom)?scene.options.maxZoom:20),zoom+1); ppu=scene._ppu()*Math.pow(2,zoom-scene._flatZoom); }
        var usableCx = mobileArea ? mobileArea.cx : left + usableW / 2, usableCy = mobileArea ? mobileArea.cy : top + usableH / 2;
        var fitX=(lonBounds[0]+lonBounds[1])/2-(usableCx-cr.width/2)/ppu,fitY=(minY+maxY)/2-(usableCy-cr.height/2)/ppu;
        if(Number.isFinite(maxNavigationZoom)){
          // Arrow navigation is a single atomic camera change, not a flight
          // from a temporary centroid to the final panel-aware center.
          scene._popupFitFlight=null;scene._solarFlight=null;
          scene._flatZoom=zoom;scene._flatCenter.set(fitX,0,fitY);
          scene._dirty=true;scene._syncUrl();
        }else scene._fitFlatView(fitX,fitY,zoom);
        return true;
      } catch (_eFlatFit) { return false; }
    }
    if (!map || typeof map.fitBounds !== "function") return false;
    var longitudes = longitudeBounds(points), minLat = 90, maxLat = -90;
    points.forEach(function (p) { minLat = Math.min(minLat, p[1]); maxLat = Math.max(maxLat, p[1]); });
    minLat = Math.max(-85.051128, minLat); maxLat = Math.min(85.051128, maxLat);
    var rect = map.getContainer().getBoundingClientRect(), popupRect = root.getBoundingClientRect(), left = 16, top = 62, right = 16, bottom = 24;
    if (popupRect.width && popupRect.right >= rect.right - 8 && popupRect.left > rect.left + rect.width * .45) right += Math.min(rect.width * .48, rect.right - popupRect.left + 18);
    else if (popupRect.height && popupRect.bottom >= rect.bottom - 8 && popupRect.top > rect.top + rect.height * .35) bottom += Math.min(rect.height * .55, rect.bottom - popupRect.top + 18);
    var fitArea=window.rmMobileFitArea(map.getContainer(),root); if(fitArea){left=fitArea.left;top=fitArea.top;right=fitArea.right;bottom=fitArea.bottom;}
    try {
      map.fitBounds([[minLat, longitudes[0]], [maxLat, longitudes[1]]], {
        paddingTopLeft: [left, top], paddingBottomRight: [right, bottom],
        maxZoom: Math.min(20, Number(map.getMaxZoom && map.getMaxZoom()) || 20),
        animate: true, duration: .55
      });
      return true;
    } catch (_eFit) { return false; }
  }
  // Earth polygon arrows and magnifier share the same final fit.
  window.rmFitEarthRegisteredPoint=function(scene,feature,zoom){
    if(!scene||!pointOf(feature)||!scene._popup||!scene._popup.isConnected||!map.hasLayer(scene))return false;
    if(!window.rmObjectNavigation.prepare(scene,scene._popup))return false;
    window.rmMapViewStateIsolation?.cancelPendingProjection("earth");
    var c=pointOf(feature).coordinates,z=Number.isFinite(zoom)?zoom:6;
    if(!scene._flatCenter&&scene.zoomPointToFit)return scene.zoomPointToFit(c[1],c[0],z);
    return fitLeaflet(feature,scene._popup,scene,null,"point",undefined,z);
  };
  window.rmFitEarthArrowPolygon = function(scene, feature) {
    if(!scene||!geometryOf(feature)||!scene._popup)return;
    var root=scene._popup;
    if(!root.isConnected||!scene._container||!window.map||!map.hasLayer(scene))return;
    // Finish docking and sheet geometry synchronously, before the next paint.
    // The usual observers remain for ordinary popup/resize events.
    if(!window.rmObjectNavigation.prepare(scene,root))return;
    var fit=function(f){if(scene._flatCenter)return window.rmFitEarthFlatPolygon(scene,f,root);if(scene.zoomPolygonToFit)return scene.zoomPolygonToFit(f);};
    var lod=window.rmCountryDetailLOD;
    var country=scene._flatCenter?scene._earthKind==='countries':!scene._isEez&&scene.layerName==='layer_countries_globe'&&!scene._iconMode&&!scene._capitalsVisible;
    if(window.RMLayers.popupEntry(root)||window.RMLayers.get(feature.properties?.type)||!country||!lod)return fit(feature);
    var request=scene.__rmCountryFitRequest=(scene.__rmCountryFitRequest||0)+1;
    var selected=lod.original(scene._activeFeature||scene._selectedFeature||feature);
    lod.fitFeature(scene,selected).then(function(detail){
      if(scene.__rmCountryFitRequest!==request||scene._popup!==root||!root.isConnected||!map.hasLayer(scene)||lod.original(scene._activeFeature||scene._selectedFeature)!==selected)return;
      lod.pinFit(scene,detail);fit(detail);
    }).catch(function(){if(scene.__rmCountryFitRequest===request&&scene._popup===root&&root.isConnected&&map.hasLayer(scene)&&lod.original(scene._activeFeature||scene._selectedFeature)===selected)fit(feature);});
    return true;
  };
  function fitFlatSpaceFeature(feature, root, scene) {
    if (!feature || !scene || !scene._container || !scene._flatCenter || typeof scene._flatP3 !== "function" || typeof scene._ppu !== "function") return false;
    var mobileToggle = root.classList.contains("rm-mobile-detail-sheet-expanded") && root.querySelector(".rm-mobile-sheet-toggle");
    if (mobileToggle) { mobileToggle.click(); requestAnimationFrame(function () { fitFlatSpaceFeature(feature, root, scene); }); return true; }
    try {
      var p = scene._flatP3(feature), x = Number(p && p[0]), y = -Number(p && p[1]);
      if (!isFinite(x) || !isFinite(y)) return false;
      var key = String(scene._spaceKey || ""), featureRadius = Number(feature.solar && feature.solar.radius), starArt = null, zoom;
      if (key === "stars" && Array.isArray(window.rmStarsArtwork)) {
        var starId = String(feature.properties && feature.properties.id || "");
        starArt = window.rmStarsArtwork.find(function (item) { return String(item.id) === starId; }) || null;
      }
      var container = scene._container, cr = container.getBoundingClientRect(), pr = root.getBoundingClientRect();
      if (!cr.width || !cr.height) return false;
      var left = 18, top = 58, right = 18, bottom = 24;
      if (pr.width && pr.right >= cr.right - 8 && pr.left > cr.left + cr.width * .45) right += Math.min(cr.width * .55, cr.right - pr.left + 18);
      else if (pr.height && pr.bottom >= cr.bottom - 8 && pr.top > cr.top + cr.height * .35) bottom += Math.min(cr.height * .65, cr.bottom - pr.top + 18);
      var mobileArea=window.rmMobileFitArea(container,root);
      if(mobileArea){left=mobileArea.left;top=mobileArea.top;right=mobileArea.right;bottom=mobileArea.bottom;}
      var usableW = mobileArea ? mobileArea.width : Math.max(40, cr.width - left - right), usableH = mobileArea ? mobileArea.height : Math.max(40, cr.height - top - bottom);
      if (key === "universe" && feature.properties && feature.properties.type === "cosmic-microwave-background") {
        var cmbDiameterAtZoom0 = 256 * (2 * 85.523117 / 382.67);
        var cmbTargetDiameter = Math.max(40, Math.min(usableW, usableH) * .84);
        zoom = Math.floor(Math.log2(cmbTargetDiameter / cmbDiameterAtZoom0) * 100) / 100;
      } else if (key === "solar" && isFinite(featureRadius) && featureRadius > 0) {
        var scaleTarget = Math.max(12, Math.min(usableW, usableH) * .7);
        zoom = Math.log2((scaleTarget / (2 * featureRadius)) * 360 * (scene._flatK || 1) / 256) - 3;
      } else if (key === "stars" && starArt && Array.isArray(starArt.bounds) && starArt.bounds.length >= 4) {
        var starSpan = Math.max(starArt.bounds[2] - starArt.bounds[0], starArt.bounds[3] - starArt.bounds[1]) * (360 / 298);
        var starTarget = Math.max(120, Math.min(usableW, usableH) * .66);
        zoom = Math.floor(Math.log2((starTarget / Math.max(.001, starSpan)) * 360 / (256 * (scene._flatK || 1))));
      } else {
        zoom = /^(moon|mars)$/.test(key) ? 10 : key === "milkyway" ? Math.max(8, Number(feature.properties && feature.properties.lz) || 0) : 8;
      }
      var minZoom = isFinite(scene._flatMinZoom) ? Number(scene._flatMinZoom) : (key === "laniakea" ? -3 : 1);
      var maxZoom = isFinite(scene._flatMaxZoom) ? Number(scene._flatMaxZoom) : 12;
      zoom = Math.max(minZoom, Math.min(maxZoom, Math.round(zoom)));
      var ppu = scene._ppu()*Math.pow(2,zoom-scene._flatZoom), usableCx = mobileArea ? mobileArea.cx : left + usableW / 2, usableCy = mobileArea ? mobileArea.cy : top + usableH / 2;
      scene._fitFlatView(x - (usableCx - cr.width / 2) / ppu, y - (usableCy - cr.height / 2) / ppu, zoom);
      return true;
    } catch (_eSpaceFit) { return false; }
  }
  window.rmUiOnPopupOpen = function (root, popup, scene) {
    try {
      if (!root || !root.querySelector) return;
      var wrap = root.querySelector('.pop-wrap[data-rm-type="country"],.pop-wrap[data-rm-type="eez"],.pop-wrap[data-rm-type="capital"],.pop-wrap[data-rm-type="flag"],.pop-wrap[data-rm-type="coat"],.pop-wrap[data-rm-type="satellite"]'+window.RMLayers.all().map(e=>',.pop-wrap[data-rm-type="'+e.type+'"]').join(''));
      var isSpace = !wrap && !!(scene && scene._flat && scene._spaceKey && scene._spaceKey !== "earth" && scene._popup === root && root.querySelector('.pop-wrap[data-rm-space]'));
      if (isSpace) wrap = root.querySelector('.pop-wrap[data-rm-space]');
      if (!wrap) return;
      var type = isSpace ? "space" : String(wrap.getAttribute("data-rm-type") || "").toLowerCase();
      var arrows = wrap.querySelector(".rm-pop-arrows");
      if (!arrows) return;
      var registered=window.RMLayers.get(type);
      var isPolygon = type === "country" || type === "eez" || !!(registered&&registered.geometry!=="point");
      var label=(isSpace||type==="satellite")?"Zoom to object":registered?.geometry==="line"?"Zoom to line":isPolygon?"Zoom to polygon":"Zoom to feature";
      window.rmObjectNavigation.bindZoom(root,arrows,label,function(){
        if(type==="satellite"){window.rmEarthSatellites?.focus();return;}
        if (isSpace) {
          if (scene && scene._popup === root) fitFlatSpaceFeature(scene._activeFeature, root, scene);
          return;
        }
        var feature = featureForPopup(root, popup, type);
        // A link between two points of a layer.
        if(registered?.geometry==="point"&&geometryOf(feature)){window.rmFitEarthArrowPolygon(scene,feature);return;}
        if (!supportedFeature(feature, type)) return;
        if(registered?.geometry==="point"){window.rmFitEarthRegisteredPoint(scene,feature,registered.pointZoom);return;}
        var globeLayer = type === "eez" ? window.layer_eez_globe : window.layer_countries_globe;
        if(isPolygon){var polygonScene=scene&&scene._popup===root?scene:globeLayer&&globeLayer._popup===root?globeLayer:window.layer_earth_2d&&window.layer_earth_2d._popup===root?window.layer_earth_2d:null;if(window.RMLayers.get(type))window.rmMapViewStateIsolation?.cancelPendingProjection("earth");if(polygonScene&&window.rmFitEarthArrowPolygon(polygonScene,feature))return;}
        if (!isPolygon && globeLayer && globeLayer._popup === root && typeof globeLayer.zoomPointToFit === "function" && pointOf(feature)) {
          var coords = pointOf(feature).coordinates;
          if (globeLayer.zoomPointToFit(Number(coords[1]), Number(coords[0]), type === "capital" ? 10 : 6)) return;
        }
        fitLeaflet(feature, root, scene, popup, type);
      });
    } catch (_ePopupZoom) {}
  };
})();

/* Use the existing share implementation, including its current object URL. */
(function(){document.addEventListener('click',function(event){var b=event.target.closest&&event.target.closest('.rm-pop-share');if(!b)return;event.preventDefault();event.stopPropagation();if(typeof window.rmShareUrl==='function')window.rmShareUrl(location.href);},true);})();

// Shared collapse control for small map panels. Never changes the map layer,
// playback, filters, or the panel's own visibility lifecycle.
window.rmMakePanelMinimizable=function(panel,title,onChange){
  if(!panel||panel.__rmMinimize)return panel?.__rmMinimize;
  var header=document.createElement('div'),label=document.createElement('span'),toggle=document.createElement('button');
  header.className='rm-mini-panel-header';label.className='rm-mini-panel-title';label.textContent=title;
  toggle.type='button';toggle.className='rm-menu-minimize rm-mini-panel-toggle';
  header.append(label,toggle);panel.prepend(header);panel.classList.add('rm-mini-panel');
  var collapsed=false;
  function set(value){
    collapsed=!!value;panel.classList.toggle('rm-mini-panel-collapsed',collapsed);
    toggle.textContent=collapsed?'+':'−';toggle.setAttribute('aria-expanded',String(!collapsed));
    toggle.title=(document.documentElement.lang==='cs'?(collapsed?'Rozbalit ':'Minimalizovat '):(collapsed?'Expand ':'Minimize '))+label.textContent;
    toggle.setAttribute('aria-label',toggle.title);
    if(onChange)onChange();
  }
  ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','wheel','keydown'].forEach(function(type){header.addEventListener(type,function(e){e.stopPropagation();});});
  toggle.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();set(!collapsed);});
  panel.__rmMinimize={set:set,isCollapsed:function(){return collapsed;},setTitle:function(value){if(label.textContent!==value){label.textContent=value;toggle.title=(document.documentElement.lang==='cs'?(collapsed?'Rozbalit ':'Minimalizovat '):(collapsed?'Expand ':'Minimize '))+value;toggle.setAttribute('aria-label',toggle.title);}}};
  set(false);return panel.__rmMinimize;
};

/* Shared close-only header for transient settings panels, matching map legends. */
window.rmMakePanelClosable=function(panel,title,onClose){
  if(!panel||panel.__rmCloseHeader)return;
  var header=document.createElement('div'),label=document.createElement('span'),close=document.createElement('button');
  header.className='rm-mini-panel-header';label.className='rm-mini-panel-title';label.textContent=title;
  close.type='button';close.className='rm-menu-minimize rm-earth-legend-close';close.textContent='×';
  close.title=(document.documentElement.lang==='cs'?'Zavřít ':'Close ')+title;close.setAttribute('aria-label',close.title);
  header.append(label,close);panel.prepend(header);panel.classList.add('rm-mini-panel');
  panel.__rmCloseHeader=header;
  ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','wheel','keydown'].forEach(function(type){header.addEventListener(type,function(e){e.stopPropagation();});});
  close.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();onClose();});
};

/* A missing emblem must not reserve a place in the national symbol pair. */
document.addEventListener('error',function(event){
  var img=event.target;
  if(!img.matches||!img.matches('.rm-country-facts-flow>.rm-pop-ident>img'))return;
  var row=img.parentElement,full=img.getAttribute('data-rm-full');
  if(full&&!img.__rmIdentTriedFull&&img.getAttribute('src')!==full){img.__rmIdentTriedFull=true;img.src=full;return;}
  img.remove();row.classList.remove('rm-ident-ratio-ready');
  row.style.removeProperty('--rm-ident-max-aspect');
  if(!row.querySelector('img'))row.classList.add('rm-pop-ident-empty');
},true);
/* Fit the two national symbols to the thumbnail width without stretching. */
document.addEventListener('load',function(event){
  var img=event.target;
  if(!img.matches||!img.matches('.rm-country-facts-flow>.rm-pop-ident>img'))return;
  var row=img.parentElement,flag=row.querySelector('img.rm-pop-flag'),coat=row.querySelector('img.rm-pop-coat');
  if(img.naturalWidth&&img.naturalHeight)img.style.setProperty('--rm-ident-single-aspect',String(img.naturalWidth/img.naturalHeight));
  if(!flag||!coat||!flag.naturalWidth||!flag.naturalHeight||!coat.naturalWidth||!coat.naturalHeight)return;
  var a=flag.naturalWidth/flag.naturalHeight,b=coat.naturalWidth/coat.naturalHeight;
  if(!Number.isFinite(a+b)||a+b<=0)return;
  flag.style.setProperty('--rm-ident-share',String(a/(a+b)));
  coat.style.setProperty('--rm-ident-share',String(b/(a+b)));
  row.style.setProperty('--rm-ident-max-aspect',String(Math.max(a,b)));
  row.classList.add('rm-ident-ratio-ready');
},true);

// Standard object detail shell for all native map scenes.
window.rmCreateDetailPopup=function(scene,html,onClose,extraClass,exactClasses){
 var pop=document.createElement('div');pop.className=exactClasses||('rm-countries-globe-popup rm-no-click-ring'+(scene._flatCenter?' rm-earth-flat-popup':'')+(extraClass?' '+extraClass:''));
 pop.setAttribute('data-rm-shared-detail','1');
 var close=document.createElement('button');close.type='button';close.className='rm-countries-globe-popup-close';close.setAttribute('aria-label',/^cs(?:-|$)/i.test(document.documentElement.lang)?'Zavřít detail':'Close detail');close.textContent='×';
 var body=document.createElement('div');body.innerHTML=html||'';pop.append(close,body);scene._container.appendChild(pop);scene._popup=pop;
 var dismiss=function(e){e.preventDefault();e.stopImmediatePropagation();if(scene._popup===pop)onClose();};['pointerdown','mousedown','touchstart','click'].forEach(function(t){close.addEventListener(t,dismiss,true);});
 ['pointerdown','dblclick','wheel'].forEach(function(t){pop.addEventListener(t,function(e){e.stopPropagation();});});
 return {root:pop,body:body};
};

// Remove only the owned detail, including a docked panel and its observer.
window.rmRemoveDetailPopup=function(scene,root=scene?._popup){
 if(arguments.length===1&&scene)window.RMMapState.cancel(scene);
 if(!root)return false;
 window.rmObjectNavigation.releasePerspective(scene,root);
 root.__rmEarthCompactObserver?.disconnect();
 if(scene?._popup===root)scene._popup=null;
 if(root.parentNode)root.parentNode.removeChild(root);
 return true;
};
// Shared feature routing and restoration. Renderers retain their own camera and highlight adapters.
window.rmCloseSpaceDetailRoute=function(scene,key,afterClose){
 if(!scene._popup)return;
 scene._closePopup();
 if(afterClose)afterClose();
 window.rmSetSpaceLayerTitle?.(key);
 window.RMRouteIdentity.writeDetail(key,'',null,{close:true});
};
window.rmScheduleDetailRestore=function(scene,key,items,slugFor,open,delay){
 return window.RMMapState.schedule(scene,key,function(slug){
  var item=(items()||[]).find(function(f){return slugFor(f)===slug;});
  if(!item)return false;return open(item)!==false;
 },{delay:delay||120,retries:20,interval:120});
};
/* Shared object selection: the feature is authoritative, marker nodes are
   disposable render output. Keep projection-specific painting in adapters. */
window.rmObjectSelection=(function(){
 function props(item){return item?.feature?.properties||item?.properties||null;}
 function matches(a,b,options){
  if(!a||!b)return false;if(a===b)return true;
  options=options||{};var ap=props(a),bp=props(b);
  if(options.key){var ak=options.key(a),bk=options.key(b);if(ak!=null&&ak!==''&&bk!=null&&String(ak)===String(bk))return true;}
  if(!ap||!bp)return false;
  if(ap.id!=null&&bp.id!=null&&String(ap.id)===String(bp.id))return true;
  return !!(options.name&&ap.name&&bp.name&&String(ap.name)===String(bp.name));
 }
 function set(scene,feature,options){
  options=options||{};var slot=options.slot||'_activeFeature',old=scene[slot],value=feature||null;
  scene[slot]=value;
  if(options.invalidate&&old!==value)options.invalidate(scene,old,value);
  return old!==value;
 }
 function markerState(marker,active,options){
  options=options||{};active=!!active;
  marker.classList?.toggle(options.className||'rm-space3d-selected',active);
  if(options.globeClass)marker.classList?.toggle('rm-globe-selected',active);
  if(options.tip)options.tip(marker,active);
  if(options.zIndex&&marker.style)marker.style.zIndex=active?'3000':'';
  return active;
 }
 function isSelected(marker){return !!(marker?.classList&&(marker.classList.contains('rm-space3d-selected')||marker.classList.contains('rm-globe-selected')||marker.classList.contains('rm-earth-selected-label')||marker.classList.contains('rm-selected')));}
 function markerFeature(marker,options){return marker.__rmFeature||(options?.body?marker.__rmBody:null);}
 function syncMarker(marker,feature,options){
  return markerState(marker,matches(feature,markerFeature(marker,options),options),options);
 }
 function apply(scene,feature,options){
  options=options||{};set(scene,feature,options);
  for(var marker of scene._markers||[])syncMarker(marker,feature,options);
 }
 function clearPlanet(scene){
  for(var timer of scene.__rmSelectionTimers||[])clearTimeout(timer);
  scene.__rmSelectionTimers=[];scene._ensureSelectedMarker=null;
  if(scene._selectedMarker)scene._selectedMarker.classList?.remove('rm-globe-selected');
  scene._selectedMarker=null;set(scene,null,{slot:'_selectedFeature'});
 }
 function selectPlanet(scene,feature,preferred){
  clearPlanet(scene);set(scene,feature,{slot:'_selectedFeature'});
  var popup=scene._popup,options={className:'rm-globe-selected',key:f=>scene._featureId(f)};
  function sync(){
   if(scene._selectedFeature!==feature||scene._popup!==popup||!popup)return false;
   var markers=scene._markers||[];
   var marker=markers.find(m=>matches(m.__rmFeature,feature,options))||null;
   if(!marker)return false;
   if(scene._selectedMarker&&scene._selectedMarker!==marker)markerState(scene._selectedMarker,false,options);
   markerState(marker,true,options);scene._selectedMarker=marker;return true;
  }
  if(preferred&&matches(preferred.__rmFeature,feature,options)){markerState(preferred,true,options);scene._selectedMarker=preferred;}
  scene._ensureSelectedMarker=sync;sync();
  scene.__rmSelectionTimers=[150,350,700,1200,2200,4500,8000].map(delay=>setTimeout(sync,delay));
 }
 return {props,matches,set,markerState,isSelected,syncMarker,apply,clearPlanet,selectPlanet};
})();
window.rmApplySpaceMarkerSelection=function(scene,feature,options){
 window.rmObjectSelection.apply(scene,feature,{...options,zIndex:true});
};


/* Native object tooltip presentation. Projection code owns only anchors and
   picking; shared label code owns DOM creation and selection presentation. */
window.rmCreateMapTooltip=function(parent,text,className,tag){
 var el=document.createElement(tag||'div');el.className=className;el.textContent=String(text??'');if(parent)parent.appendChild(el);return el;
};
window.rmSyncSpaceActiveTip=function(marker,active){
    var tip=marker.querySelector('.rm-stars3d-tip');if(!tip)return;
    var rules={'background':'transparent','color':'#202b34','-webkit-text-fill-color':'#202b34','-webkit-text-stroke':'4px #ffff00','paint-order':'stroke fill','text-shadow':'none','font':'700 12px/1.2 Arial,Helvetica,sans-serif','border':'0','padding':'0','box-shadow':'none','opacity':'1','visibility':'visible'};
    if(active){
      if(!tip.__rmMapTooltipOriginalStyle){tip.__rmMapTooltipOriginalStyle={};Object.keys(rules).forEach(function(k){tip.__rmMapTooltipOriginalStyle[k]=[tip.style.getPropertyValue(k),tip.style.getPropertyPriority(k)];});}
      Object.keys(rules).forEach(function(k){if(tip.style.getPropertyValue(k)!==rules[k]||tip.style.getPropertyPriority(k)!=='important')tip.style.setProperty(k,rules[k],'important');});
    }else if(tip.__rmMapTooltipOriginalStyle){
      Object.keys(tip.__rmMapTooltipOriginalStyle).forEach(function(k){var old=tip.__rmMapTooltipOriginalStyle[k];if(old[0])tip.style.setProperty(k,old[0],old[1]);else tip.style.removeProperty(k);});delete tip.__rmMapTooltipOriginalStyle;
    }
  };
window.rmSyncEarthLabelActive=function(el,active,projection){
 el.classList.toggle('rm-earth-selected-label',active);
 if(projection==='globe'){
  el.style.transform=active?'translate(-50%,-50%) scale(1.1)':'';
  el.style.zIndex=active?'100000':'';
  el.style.setProperty('font-weight',active?'700':'','important');
  el.style.setProperty('font-size',active?'12px':'','important');
  el.style.color=active?'#111':'';
  el.style.backgroundColor=active?'#ffff00':'';
  el.style.padding=active?'1px 3px':'';
  el.style.borderRadius=active?'2px':'';
  el.style.textShadow=active?'none':'';
  return;
 }
 if(el.__rmEarthSelectedStyle===active)return;
 el.__rmEarthSelectedStyle=active;
 var rules={'font-weight':'700','font-size':'13px','letter-spacing':'.2px','word-spacing':'.35px','line-height':'1.15','color':'#111','background-color':'transparent','padding':'0','border-radius':'0','transform':'translate(-50%,-50%)'};
 Object.keys(rules).forEach(function(prop){if(active)el.style.setProperty(prop,rules[prop],'important');else el.style.removeProperty(prop);});
};
