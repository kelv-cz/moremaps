/* Keyboard and screen reader support for every map.
   The controls are created by many scripts in any order. This file only puts
   them in reading order, keeps the focus when a panel is replaced, and gives
   the 3D maps the same keys as the 2D ones. */
(function(){
'use strict';
var root=document.getElementById('map');if(!root)return;
var czech=/^cs/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
function tr(en,cs){return czech?cs:en;}
function shown(el){return !!(el&&el.isConnected&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');}
function name(el){
 if(!el)return '';
 var label=el.getAttribute('aria-label')||(el.labels&&el.labels[0]&&el.labels[0].textContent)||el.textContent||el.title||'';
 return label.replace(/\s+/g,' ').trim();
}
function focus(el){if(el){el.focus({preventScroll:true});return document.activeElement===el;}return false;}

// ---- Reading order: left to right along the top bar, then the layers.
var order=['.rm-maps-control','.mm-control-zoomhome','.rm-projection-docked','.rm-tools-quickbar','.rm-tools-control'];
function arrange(){
 var corner=root.querySelector('.mm-control-container>.mm-top.mm-left');if(!corner)return;
 var wanted=order.map(function(s){return corner.querySelector(':scope>'+s);}).filter(Boolean);
 var now=Array.prototype.filter.call(corner.children,function(el){return wanted.indexOf(el)!==-1;});
 if(wanted.some(function(el,i){return el!==now[i];})){
  // Moving a node drops its focus, so put it back.
  var active=document.activeElement,before=corner.firstChild;
  wanted.forEach(function(el){if(el===before){before=el.nextSibling;return;}corner.insertBefore(el,before);});
  if(active!==document.activeElement&&corner.contains(active))focus(active);
 }
 // The button that opens the list comes before the list.
 var maps=corner.querySelector(':scope>.rm-maps-control'),toggle=maps&&maps.querySelector(':scope>.mm-control-layers-toggle');
 if(toggle&&maps.firstElementChild!==toggle){var had=document.activeElement===toggle;maps.insertBefore(toggle,maps.firstChild);if(had)focus(toggle);}
 if(toggle){
  if(!toggle.hasAttribute('role'))toggle.setAttribute('role','button');
  var open=String(maps.classList.contains('mm-control-layers-expanded'));
  if(toggle.getAttribute('aria-expanded')!==open)toggle.setAttribute('aria-expanded',open);
 }
}

// Icon pairs on the right edge are mirrored by the style sheet. Keep their
// look, but let Tab go through each pair from left to right.
function arrangeIcons(){
 var group=root.querySelector(':scope>.rm-lighting-icon-group');if(!group)return;
 var mirrored=!document.body.classList.contains('rm-ui-right')&&group.classList.contains('rm-earth-side-icons');
 function sort(row,keys){
  var items=keys.map(function(k){var b=row.querySelector('.rm-lighting-icon-'+k);return b&&b.parentNode;}).filter(function(i){return i&&i.parentNode===row;});
  if(items.length<2)return;
  if(mirrored)items.reverse();
  var active=document.activeElement;
  if(items.some(function(item,i){return i&&!(items[i-1].compareDocumentPosition(item)&4);})){
   items.forEach(function(item){row.insertBefore(item,null);});if(row.contains(active))focus(active);
  }
 }
 group.querySelectorAll(':scope>.rm-lighting-real-row:not(.rm-lighting-weather-block)').forEach(function(row){
  sort(row,['graticule','satellite']);sort(row,['bearing','rotation']);row.classList.toggle('rm-left-to-right',mirrored);
 });
 var weather=group.querySelector('.rm-lighting-weather-block');
 if(weather){sort(weather,mirrored?['wind','temperature','clouds','precipitation']:['clouds','precipitation','wind','temperature']);var arrow=weather.querySelector(':scope>.rm-lighting-weather-arrow');if(arrow&&weather.lastElementChild!==arrow)weather.appendChild(arrow);}
}

// ---- Map surfaces. 2D scenes handle their own keys; 3D scenes get them here.
var globes=['countries_globe','eez_globe','earth_globe','moon_globe','mars_globe','solar_3d','stars_3d','milkyway_3d','localgroup_3d','laniakea_3d','universe_3d'];
function globe(){
 for(var i=0;i<globes.length;i++){var g=window['layer_'+globes[i]];if(g&&g._container&&shown(g._container)&&isFinite(g._rotX)&&g._rotX!==null)return g;}
 return null;
}
function surface(){var g=globe();return g?g._container:Array.prototype.find.call(root.querySelectorAll('.rm-universe-scene'),shown)||null;}
function describe(){
 var el=surface();if(!el)return null;
 var title=(document.querySelector('.rm-maps-control .rm-map-row.is-active .rm-map-name')||document.querySelector('.rm-maps-control .rm-map-row.is-active')||{}).textContent;
 title=(title||'').trim();
 var is3d=!!globe(),label=(title?title+' ':'')+tr(is3d?'3D map. Arrow keys turn it, plus and minus zoom, Enter opens the place in the centre.':'map. Arrow keys move it, plus and minus zoom, Enter opens the place in the centre.',
  is3d?'– 3D mapa. Šipkami otáčíš, plus a minus přibližuje, Enter otevře místo uprostřed.':'– mapa. Šipkami posouváš, plus a minus přibližuje, Enter otevře místo uprostřed.');
 if(el.tabIndex!==0)el.tabIndex=0;
 // A screen reader passes the arrow keys on only to an application.
 if(el.getAttribute('role')!=='application')el.setAttribute('role','application');
 if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
 return el;
}
function turn(g,x,y){
 var rate=.006;
 if(/globe/.test(String(g._container.className))&&typeof window.rmEarthGlobeDragRate==='function')try{rate=window.rmEarthGlobeDragRate(g)||rate;}catch(e){}
 g._rotY+=x*rate;g._rotX=Math.max(-1.35,Math.min(1.35,g._rotX+y*rate));
 g.__rmGlobeTilesDirty=true;g._dirty=true;if(g._syncUrl)g._syncUrl(false);
}
function centre(el){var r=el.getBoundingClientRect(),p=panel(),right=r.right;if(p){var q=p.getBoundingClientRect();if(q.height>r.height*.6&&q.left>r.left+r.width*.3)right=q.left;}return {x:(r.left+right)/2,y:r.top+r.height/2};}
function send(el,type,Kind,extra){
 var c=centre(el),target=el.querySelector('canvas')||el;
 target.dispatchEvent(new Kind(type,Object.assign({bubbles:true,cancelable:true,composed:true,view:window,clientX:c.x,clientY:c.y},extra)));
}
function openCentre(el){
 // Space objects are small marks. Take the nearest one inside a short reach.
 var c=centre(el),best=null,reach=48;
 el.querySelectorAll('.rm-stars3d-marker,.rm-planet-flat-marker,.rm-moon-globe-marker,.rm-mars-globe-marker,.rm-earth-flat-marker').forEach(function(mark){
  if(!shown(mark))return;
  var r=mark.getBoundingClientRect(),d=Math.hypot(r.left+r.width/2-c.x,r.top+r.height/2-c.y);
  if(r.width<120&&d<reach&&getComputedStyle(mark).pointerEvents!=='none'){reach=d;best=mark;}
 });
 if(best){best.click();return;}
 var press={pointerId:1,pointerType:'mouse',isPrimary:true,button:0};
 send(el,'pointerdown',PointerEvent,Object.assign({buttons:1},press));
 send(el,'pointerup',PointerEvent,press);send(el,'click',MouseEvent,{button:0,detail:1});
}
var arrows={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
root.addEventListener('keydown',function(e){
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 var el=surface();if(!el||e.target!==el)return;
 if(e.key==='Enter'){e.preventDefault();openCentre(el);return;}
 var g=globe();if(!g)return;
 if(arrows[e.key]){e.preventDefault();turn(g,arrows[e.key][0],arrows[e.key][1]);}
 else if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();send(el,'wheel',WheelEvent,{deltaY:e.key==='-'?100:-100});}
});
// A small cross shows which place Enter opens.
var cross=document.createElement('div');cross.className='rm-key-cross';cross.hidden=true;cross.setAttribute('aria-hidden','true');root.appendChild(cross);
// Returning to the window with Alt+Tab also makes the browser report keyboard
// focus. Only keys that really steer the map or move between controls count.
var steering=false;
function aim(){
 var el=surface(),on=steering&&!!el&&document.activeElement===el&&el.matches(':focus-visible');
 if(el)el.style.outline=on?'':'none';
 cross.hidden=!on;if(!on)return;
 var c=centre(el),r=root.getBoundingClientRect();cross.style.left=c.x-r.left+'px';cross.style.top=c.y-r.top+'px';
}

window.addEventListener('keydown',function(e){
 if(e.altKey||e.ctrlKey||e.metaKey||!/^(Tab|Enter|Arrow(Left|Right|Up|Down)|[-+=])$/.test(e.key)||/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&e.key!=='Tab')return;
 if(!steering){steering=true;aim();}
},true);
function rest(){if(steering){steering=false;aim();}}
window.addEventListener('pointerdown',rest,true);window.addEventListener('blur',rest);

// ---- Focus. Panels and buttons are rebuilt often, which drops the focus.
function panel(){
 var all=document.querySelectorAll('.rm-popup-docked,.rm-mobile-detail-sheet,.rm-countries-globe-popup,.mm-popup');
 for(var i=all.length-1;i>=0;i--)if(shown(all[i])&&all[i].tagName!=='BUTTON')return all[i];
 return null;
}
function enter(p){
 var title=p.querySelector('.pop-title,.rm-pop-head,h2,h3,b');
 p.tabIndex=-1;p.setAttribute('role','dialog');p.setAttribute('aria-label',title&&title.textContent.trim()||tr('Detail','Detail'));
 focus(p);
}
var keys=false;
window.addEventListener('keydown',function(){keys=true;},true);window.addEventListener('pointerdown',function(){keys=false;},true);
// The search opens a detail without a new page. Follow it only from the keyboard.
window.rmFocusDetail=function(){var p=panel();if(keys&&p)enter(p);};
function twin(text,within){
 if(!text)return null;
 return Array.prototype.find.call(within.querySelectorAll('button,a[href],select,input,[role="button"]'),function(el){return el.tabIndex>=0&&shown(el)&&!el.disabled&&name(el)===text;})||null;
}
var opener=null,timer=0;
function follow(from,had){
 clearInterval(timer);
 var text=name(from),inPanel=!!(had&&had.contains(from)),inMaps=!!from.closest('.rm-maps-control'),end=performance.now()+3000;
 if(!had&&!inPanel)opener=from;
 timer=setInterval(function(){
  if(performance.now()>end){clearInterval(timer);timer=0;}
  var p=panel(),at=document.activeElement,lost=!at||at===document.body||at===root||!shown(at)&&at.type!=='checkbox';
  if(p&&!had){had=p;if(!p.contains(at))enter(p);return;}
  if(!p&&had){had=null;if(lost||inPanel){focus(shown(opener)?opener:describe());}return;}
  if(!lost)return;
  if(p&&inPanel){if(!focus(twin(text,p)))enter(p);return;}
  if(!focus(twin(text,document))&&inMaps)focus(root.querySelector('.rm-maps-control>.mm-control-layers-toggle'));
 },110);
}
function stop(){clearInterval(timer);timer=0;}
document.addEventListener('pointerdown',function(e){if(e.isTrusted)stop();},true);
// On the window, so that it runs before Escape has closed the panel.
window.addEventListener('keydown',function(e){
 var el=e.target;if(!e.isTrusted||!el||!el.closest)return;
 if(e.key==='Tab'){stop();return;}
 if(e.key===' '&&el.matches('a[role="button"],a.mm-control-layers-toggle')){e.preventDefault();el.click();}
 if(e.key==='Escape'){
  var maps=el.closest('.rm-maps-control.mm-control-layers-expanded');
  if(maps){var toggle=maps.querySelector(':scope>.mm-control-layers-toggle');if(toggle){toggle.click();focus(toggle);}return;}
 }
 if((e.key==='Enter'||e.key===' '||e.key==='Escape')&&!el.matches('.rm-search-input'))follow(el,panel());
},true);
// A search result opens a new page. Continue in its detail, not at the top.
(function(){
 var tries=0,first=setInterval(function(){
  var at=document.activeElement,p;
  if(++tries>40){clearInterval(first);return;}
  // The panel can be built twice while the page starts.
  if((!at||at===document.body||at===root)&&(p=panel()))enter(p);
 },200);
 function end(e){if(e.isTrusted)clearInterval(first);}
 window.addEventListener('pointerdown',end,{capture:true,once:true});window.addEventListener('keydown',end,{capture:true,once:true});
})();

// ---- Say what changed: the title holds the map and the open object.
var live=document.createElement('div');live.className='rm-visually-hidden';live.setAttribute('role','status');document.body.appendChild(live);
var said=document.title,talk=0;
new MutationObserver(function(){
 clearTimeout(talk);talk=setTimeout(function(){
  var text=document.title.replace(/\s*[-–]\s*More Maps\s*$/,'');if(document.title===said)return;said=document.title;
  var p=panel();if(!(p&&document.activeElement===p))live.textContent=text;
 },700);
}).observe(document.querySelector('title')||document.head,{childList:true,characterData:true,subtree:true});

// ---- Skip link, and names for the bare © links.
var skip=document.createElement('a');skip.className='rm-skip-link';skip.href='#map';skip.textContent=tr('Skip to map','Přeskočit na mapu');
skip.addEventListener('click',function(e){e.preventDefault();focus(describe());});
// The map takes the focus at start, so the link has to be inside it.
root.insertBefore(skip,root.firstChild);
function credits(){
 root.querySelectorAll('.mm-control-attribution a').forEach(function(a){
  if(a.hasAttribute('aria-label')||a.textContent.trim()!=='©')return;
  a.setAttribute('aria-label',tr('Copyright, ','Autorská práva, ')+a.hostname.replace(/^www\./,''));
 });
}
if(!root.hasAttribute('role'))root.setAttribute('role','main');

var frame=0;
function refresh(){frame=0;arrange();arrangeIcons();describe();credits();aim();}
function schedule(){if(!frame&&!document.hidden)frame=setTimeout(refresh,60);}
var controls=root.querySelector('.mm-control-container');
if(controls)new MutationObserver(schedule).observe(controls,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
if(window.map&&map.on)map.on('layeradd layerremove baselayerchange rmroute',schedule);
document.addEventListener('focusin',function(){schedule();aim();});window.addEventListener('resize',schedule);
refresh();
})();
