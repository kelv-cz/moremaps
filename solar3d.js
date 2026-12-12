/* Shared heliocentric spacecraft overlay. Positions are published by the data workflow. */
(function(){
 if(window.rmSolarSatellites)return;
 var promise=null;
 function load(){if(!promise)promise=fetch('/data/solar-satellites.json',{cache:'no-cache'}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(function(d){if(d.version!==1||!Array.isArray(d.objects))throw Error('Invalid spacecraft catalogue');return Promise.all(d.objects.map(function(o){var names={'spacecraft-ace':'ace','spacecraft-aditya-l1':'aditya-l1','spacecraft-hayabusa2':'hayabusa2'};var name=names[o.id];if(!name)return;var url='images/space/spacecraft-'+name+'.jpg';return fetch('/'+url,{method:'HEAD',cache:'no-cache'}).then(function(r){if(r.ok&&/^image\//i.test(r.headers.get('content-type')||''))o.img=url;}).catch(function(){});})).then(function(){return d;});}).catch(function(e){promise=null;throw e;});return promise;}
 function props(o){return {id:o.id,name:o.name,slug:o.id,__rm_space:'solar',__rm_nav:'space',type:'Spacecraft',wiki:o.wiki,desc:'<p>'+o.desc+'</p><p>'+o.region+' · '+o.status+'<br>JPL Horizons position: '+o.epoch+'</p>',distance_km:Math.hypot.apply(Math,o.position_au)*149597870.7,spacecraft:true,img:o.img||undefined};}
 function valid(o){return Array.isArray(o.position_au)&&o.position_au.length===3&&o.position_au.every(Number.isFinite)&&typeof o.epoch==='string';}
 function mark(b,o){b.classList.add('rm-solar-spacecraft-marker');b.classList.toggle('rm-solar-spacecraft-inactive',o.status!=='active');b.title=o.name+' · '+o.status;var dot=document.createElement('span');dot.className='rm-solar-spacecraft-dot';b.appendChild(dot);}
 function mount(scene,tools,accept,focus){
  var cs=document.documentElement.lang==='cs',button=document.createElement('button'),arrow=document.createElement('button'),panel=document.createElement('div'),line=document.createElement('div'),gen=0;
  line.className='rm-solar-spacecraft-controls rm-solar-orbit-row';
  button.type='button';button.className='rm-solar-satellite-toggle';button.title=cs?'Družice':'Satellites';button.setAttribute('aria-label',button.title);
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><g transform="rotate(-25 12 12)"><path d="M7.5 3.5h9a4.5 4.5 0 0 1-9 0ZM12 8v2"/><rect x="9" y="10" width="6" height="9" rx="1"/><path d="M7 14.5h2m6 0h2"/><rect x="1.5" y="10.5" width="5.5" height="8" rx=".5"/><rect x="17" y="10.5" width="5.5" height="8" rx=".5"/><path d="M1.5 14.5H7m10 0h5.5"/></g></svg>';
  arrow.type='button';arrow.className='rm-solar-satellite-arrow';arrow.title=cs?'Nastavení družic':'Satellites settings';arrow.setAttribute('aria-label',arrow.title);arrow.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m9 6 6 6-6 6"/></svg>';
  panel.className='rm-satellite-filters rm-solar-satellite-list';panel.hidden=true;
  line.append(button,arrow,panel);
  var row=tools.querySelector('.rm-solar-orbit-row');row.after(line);
  var requestedPath=decodeURIComponent(location.pathname.split('/')[2]||'');var enabled=window.RMRouteIdentity.activeLayer('56')||requestedPath.startsWith('spacecraft-'),open=false,items=[],total=0,state='loading';
  function render(){button.classList.toggle('is-active',enabled);button.setAttribute('aria-pressed',String(enabled));arrow.hidden=!enabled;arrow.setAttribute('aria-expanded',String(enabled&&open));panel.hidden=!(enabled&&open);}
  function list(){
    panel.replaceChildren();
    var heading=document.createElement('div');heading.className='rm-solar-satellite-count';heading.textContent=state==='loading'?(cs?'Načítání…':'Loading…'):state==='error'?(cs?'Data nedostupná':'Data unavailable'):(cs?'Družice':'Satellites')+' ('+items.length+'/'+total+')';panel.appendChild(heading);
    items.forEach(function(o){var b=document.createElement('button');b.type='button';b.textContent=o.name+(o.status==='inactive'?' • '+(cs?'neaktivní':'inactive'):'');b.addEventListener('click',function(e){e.stopPropagation();open=false;render();focus(o.id,false);});panel.appendChild(b);});
  }
  function apply(){var token=++gen;render();if(!enabled){open=false;items=[];accept([]);render();return;}state='loading';list();load().then(function(d){if(token!==gen||!scene._container||!line.isConnected)return;items=d.objects.filter(valid);total=d.objects.length;state='ready';accept(items);list();var path=decodeURIComponent(location.pathname.split('/')[2]||'');var restore=items.find(function(o){return path===o.id||path===o.id.replace('spacecraft-','');});if(restore&&!scene._popup)focus(restore.id,true);}).catch(function(){if(token===gen){state='error';list();}});}
  button.addEventListener('click',function(e){e.stopPropagation();enabled=!enabled;window.RMRouteIdentity.writeLayer('56',enabled);apply();});
  arrow.addEventListener('click',function(e){e.stopPropagation();if(enabled){open=!open;render();}});
  scene.__rmSolarSatNav=function(id,dir){var i=items.findIndex(function(o){return o.id===id;});if(i<0||!enabled)return false;focus(items[(i+(dir<0?-1:1)+items.length)%items.length].id,false);return true;};
  if(enabled&&!window.RMRouteIdentity.activeLayer('56'))window.RMRouteIdentity.writeLayer('56',true);
  apply();
 }
 var style=document.createElement('style');style.textContent=`
 .rm-solar-spacecraft-controls{position:relative;display:flex;align-items:center;gap:0;pointer-events:auto}
 #map .rm-solar-spacecraft-controls>.rm-solar-satellite-toggle{width:26px;height:30px;padding:0}
 #map .rm-solar-spacecraft-controls>.rm-solar-satellite-arrow{position:absolute;top:7px;left:calc(100% + 6px);right:auto;display:flex;align-items:center;justify-content:center;box-sizing:border-box;width:18px;min-width:18px;height:18px;min-height:18px;padding:0;margin:0;color:#374139;background:#f5f2e9;border:1px solid rgba(54,65,51,.34);border-radius:4px;box-shadow:0 1px 4px #0003;cursor:pointer;pointer-events:auto;z-index:5}
 #map .rm-solar-spacecraft-controls>.rm-solar-satellite-arrow svg{width:12px;height:12px;fill:none;stroke:currentColor;stroke-width:2}
 #map .rm-solar-spacecraft-controls>.rm-solar-satellite-arrow[aria-expanded="true"]{background:#a8e69a;color:#17612a}
 #map .rm-solar-spacecraft-controls>.rm-solar-satellite-arrow[hidden],#map .rm-solar-satellite-list[hidden]{display:none!important}
 #map .rm-solar-satellite-list{position:absolute;bottom:0;left:calc(100% + 30px);width:190px;max-width:calc(100vw - 90px);max-height:min(340px,50vh);overflow-y:auto;padding:5px 7px;background:#f5f2e9;color:#292e28;border:1px solid #99978c;border-radius:6px;z-index:1002;font:11px/1.3 Arial,sans-serif;pointer-events:auto;box-sizing:border-box;box-shadow:0 2px 6px #0004}
 #map .rm-solar-satellite-list>button{display:block;width:100%;height:auto;min-height:24px;text-align:left;border:0;background:transparent;padding:5px;color:inherit;cursor:pointer;font:inherit;white-space:normal}
 #map .rm-solar-satellite-list>button:hover{background:#e8e5dc}
 .rm-solar-satellite-count{padding:5px;border-bottom:1px solid #ccc9bd;font-weight:bold}
 body.rm-ui-right #map .rm-solar-spacecraft-controls>.rm-solar-satellite-arrow{left:auto;right:calc(100% + 6px)}
 body.rm-ui-right #map .rm-solar-satellite-list{left:auto;right:calc(100% + 30px)}
 .rm-solar-spacecraft-marker{pointer-events:auto!important;cursor:pointer!important;z-index:2}.rm-solar-spacecraft-dot{position:absolute;left:50%;top:50%;width:9px;height:9px;transform:translate(-50%,-50%) rotate(45deg);background:#ffad43;border:1px solid #352109;box-shadow:0 0 0 1px #fff6;pointer-events:auto}.rm-solar-spacecraft-inactive .rm-solar-spacecraft-dot{background:#aaa}.rm-solar-spacecraft-marker .rm-stars3d-tip{bottom:15px!important}
 `;document.head.appendChild(style);
 window.rmSolarSatellites={mount:mount,props:props,mark:mark,flatFeatures:[]};
})();
/* Solar System sphere view. Uses the same docked Map/Sphere control pattern as Nearest Stars. */
(function () {
  "use strict";

  function retryBounded(fn, delay, limit) {
    fn.__rmRetryCount = (fn.__rmRetryCount || 0) + 1;
    if (fn.__rmRetryCount <= (limit || 60)) setTimeout(fn, delay);
  }
  if (window.__rmSolar3DInstalled) return;
  window.__rmSolar3DInstalled = true;

  var solarStyle=document.createElement('style');solarStyle.textContent=".rm-solar-au-grid{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}.rm-solar-au-grid[hidden],.rm-solar-orbit-controls [hidden]{display:none!important}.rm-solar-orbit-controls{position:absolute;left:10px;bottom:170px;z-index:1001;display:flex;flex-direction:column;align-items:flex-start;gap:4px;pointer-events:none;font:12px Arial,sans-serif}.rm-solar-orbit-row{display:flex;background:#f5f2e9;border:1px solid rgba(54,65,51,.34);border-radius:8px;padding:1px;box-shadow:0 2px 6px #0005;pointer-events:auto}.rm-solar-orbit-row button{display:flex;align-items:center;justify-content:center;width:26px;height:30px;padding:0;border:0;border-radius:6px;background:transparent;color:#374139;cursor:pointer}.rm-solar-orbit-row svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.rm-solar-orbit-row button.is-active{background:#a8e69a;color:#17612a}.rm-solar-orbit-row button:hover:not(.is-active){background:#e8e5dc}.rm-solar-orbit-speed{width:135px;box-sizing:border-box;padding:6px;background:#f5f2e9;border:1px solid #817969;border-radius:6px;pointer-events:auto;color:#202b34}.rm-solar-orbit-speed label{display:flex;justify-content:space-between;font-size:10px;font-weight:bold}.rm-solar-orbit-speed input{width:100%;margin:4px 0 0;accent-color:#159b2d}.rm-solar-grid-caption{color:#bad8e8;text-shadow:0 1px 3px #000;font-size:10px;pointer-events:none}body.rm-ui-right .rm-solar-orbit-controls{left:auto;right:10px;align-items:flex-end}body.rm-ui-hidden .rm-solar-orbit-controls,#map.rm-mobile-detail-sheet-open .rm-solar-orbit-controls{display:none!important}.rm-solar3d-orbit-controls{bottom:112px}.rm-solar3d-orbit-controls[hidden]{display:none!important}";document.head.appendChild(solarStyle);
  // Explicit selection style, identical to the Moon active label. Restore normal labels verbatim.
  function syncSolarActiveTip(marker,active){
    var tip=marker.querySelector('.rm-stars3d-tip');if(!tip)return;
    var rules={'background':'transparent','color':'#202b34','-webkit-text-fill-color':'#202b34','-webkit-text-stroke':'4px #ffff00','paint-order':'stroke fill','text-shadow':'none','font':'700 12px/1.2 Arial,Helvetica,sans-serif','border':'0','padding':'0','box-shadow':'none','opacity':'1','visibility':'visible'};
    if(active){
      if(!tip.__rmSolarOriginalStyle){tip.__rmSolarOriginalStyle={};Object.keys(rules).forEach(function(k){tip.__rmSolarOriginalStyle[k]=[tip.style.getPropertyValue(k),tip.style.getPropertyPriority(k)];});}
      Object.keys(rules).forEach(function(k){if(tip.style.getPropertyValue(k)!==rules[k]||tip.style.getPropertyPriority(k)!=='important')tip.style.setProperty(k,rules[k],'important');});
    }else if(tip.__rmSolarOriginalStyle){
      Object.keys(tip.__rmSolarOriginalStyle).forEach(function(k){var old=tip.__rmSolarOriginalStyle[k];if(old[0])tip.style.setProperty(k,old[0],old[1]);else tip.style.removeProperty(k);});delete tip.__rmSolarOriginalStyle;
    }
  }
  var THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
  var BOOT = (function () {
    try {
      var sp = new URLSearchParams(location.search || "");
      return { v: sp.get("v"), lat: sp.get("lat"), lng: sp.get("lng"), z: sp.get("z") };
    } catch (e) {
      return {};
    }
  })();

  function clamp(n, a, b) {
    n = Number(n);
    return isFinite(n) ? Math.max(a, Math.min(b, n)) : a;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function slug(s) {
    try {
      if (typeof rmBallsSlug === "function") return rmBallsSlug(s);
    } catch (e) {}
    return String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
  function distToZ(d) {
    return Math.round(10 * Math.log2(260 / Math.max(1e-8, d))) / 10;
  }
  function zToDist(z) {
    z = Number(z);
    if (!isFinite(z)) return 44;
    return Math.max(1e-8, Math.min(5000, 260 / Math.pow(2, z)));
  }
  var HOME_LAT = 41.82592;
  var HOME_LNG = 54.77477;
  var HOME_Z = 3;
  /* One linear length scale for heliocentric and satellite distances: 6 units/AU. */
  function auDisp(r) {
    return 6 * Math.max(0, Number(r) || 0);
  }
  var TEXTURE_BASE = "/images/space/textures/";
  var BODY_TEX = {
    Sun: "2k_sun.jpg",
    Mercury: "2k_mercury.jpg",
    Venus: "2k_venus_atmosphere.jpg",
    Earth: "2k_earth_daymap.jpg",
    Mars: "2k_mars.jpg",
    Jupiter: "2k_jupiter.jpg",
    Saturn: "2k_saturn.jpg",
    Uranus: "2k_uranus.jpg",
    Neptune: "2k_neptune.jpg",
    Moon: "2k_moon.jpg",
    Nereid: "icymoon.jpg",
    Charon: "../charon.jpg",
  };
  function texFor(name, kind) {
    if (BODY_TEX[name]) return BODY_TEX[name];
    if (kind === "moon") return String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "") + ".jpg";
    return null;
  }
  var BODY_TILT_DEG = { Sun: 7.25, Mercury: 0.03, Venus: 177.4, Earth: 23.4, Mars: 25.2, Jupiter: 3.1, Saturn: 26.7, Uranus: 97.8, Neptune: 28.3 };
  var BODY_SPIN = { Sun: 0.0012, Mercury: 0.0005, Venus: 0.0004, Earth: 0.005, Mars: 0.0048, Jupiter: 0.011, Saturn: 0.01, Uranus: 0.007, Neptune: 0.0065 };
  function spinFor(name, kind) {
    if (BODY_SPIN[name] != null) return BODY_SPIN[name];
    return kind === "moon" ? 0.002 : 0.003;
  }
  /* Real body radii in km (moons use diameter_km from RM_BALLS_DATA). Sun anchors the real-scale mode. */
  var REAL_RADIUS_KM = { Sun: 695700, Mercury: 2439.4, Venus: 6051.8, Earth: 6371, Mars: 3389.5, Jupiter: 69911, Saturn: 58232, Uranus: 25362, Neptune: 24622 };
  var SUN_DISPLAY_RADIUS = 1.6;
  var AU_KM = 149597870.7;
  /* Real scale is anchored to the distance mapping: auDisp compresses at 6 units/AU near the origin,
     so the Sun gets its true size relative to the orbits (~0.028 units) and bodies keep true ratios to it. */
  var SUN_REAL_DISPLAY_RADIUS = 6 * (REAL_RADIUS_KM.Sun / AU_KM);
  /* Glow sprite local scale (holder units, sphere radius = 1): wide halo when stylized, thin rim at real scale. */
  var SUN_GLOW_STYL = 3.6;
  var SUN_GLOW_REAL = 2.1;
  /* At real scale the disc is sub-pixel when zoomed out; keep the glow at least this many world units wide so the Sun reads as a star-like point. */
  var SUN_GLOW_MIN_WORLD = 0.5;
  function realSize(name, kind, diameterKm) {
    var data = window.RM_BALLS_DATA || {}, physical = (data.planets || {})[name] || (data.dwarfs || []).find(function (body) { return body.name === name; });
    var km = diameterKm > 0 ? Number(diameterKm) / 2 : physical && physical.diameter_km > 0 ? physical.diameter_km / 2 : REAL_RADIUS_KM[name];
    if (!(km > 0)) km = 100;
    return Math.max(1e-12, SUN_REAL_DISPLAY_RADIUS * (km / REAL_RADIUS_KM.Sun));
  }
  var SIZE_T_KEY = "rm_solar_size_t";
  function getSizeT() {
    try {
      var t = Number(localStorage.getItem(SIZE_T_KEY));
      return isFinite(t) ? Math.max(0, Math.min(1, t)) : 0;
    } catch (e) {
      return 0;
    }
  }
  var MOON_SIZE_BIG = ["ganymede", "titan", "callisto", "io", "moon", "europa", "triton"];
  var MOON_SIZE_MID = ["rhea", "iapetus", "dione", "enceladus", "tethys", "titania", "oberon", "umbriel", "ariel", "mimas", "miranda"];
  function bodySize(name, kind) {
    var n = String(name || "").toLowerCase();
    if (n === "sun") return SUN_DISPLAY_RADIUS;
    if (kind === "moon") {
      if (MOON_SIZE_BIG.indexOf(n) >= 0) return 0.21;
      if (MOON_SIZE_MID.indexOf(n) >= 0) return 0.16;
      return 0.12;
    }
    if (n === "jupiter") return 0.85;
    if (n === "saturn") return 0.78;
    if (n === "uranus") return 0.6;
    if (n === "neptune") return 0.58;
    if (n === "earth") return 0.42;
    if (n === "venus") return 0.4;
    if (n === "mars") return 0.34;
    if (n === "mercury") return 0.3;
    return 0.3;
  }
  function makeGlowTexture(inner, outer) {
    var c = document.createElement("canvas");
    c.width = c.height = 128;
    var x = c.getContext("2d"),
      g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner);
    g.addColorStop(0.28, outer);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    var t = new THREE.CanvasTexture(c);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }
  function bodyColor(name) {
    var n = String(name || "").toLowerCase();
    if (n === "sun") return "#ffd54a";
    if (n === "mercury") return "#b7b0a8";
    if (n === "venus") return "#e7c27c";
    if (n === "earth") return "#5aa7ff";
    if (n === "mars") return "#d96b45";
    if (n === "jupiter") return "#e6b07a";
    if (n === "saturn") return "#e2c07a";
    if (n === "uranus") return "#7ed6df";
    if (n === "neptune") return "#4f7dff";
    return "#dfe8ff";
  }
  function fmtAu(v) {
    v = Number(v);
    if (!isFinite(v)) return "";
    return (v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/\.0+$/, "") + " AU";
  }

  /* JPL approximate planetary elements (J2000; Table 2a) for a live, educational orbit clock. */
  var PLANET_ELEMENTS = {
    Mercury:[0.38709843,0,0.20563661,0.00002123,7.00559432,-0.00590158,252.25166724,149472.67486623,77.45771895,0.15940013,48.33961819,-0.12214182],
    Venus:[0.72332102,-0.00000026,0.00676399,-0.00005107,3.39777545,0.00043494,181.97970850,58517.81560260,131.76755713,0.05679648,76.67261496,-0.27274174],
    Earth:[1.00000018,-0.00000003,0.01673163,-0.00003661,-0.00054346,-0.01337178,100.46691572,35999.37306329,102.93005885,0.31795264,-5.11260389,-0.24123856],
    Mars:[1.52371243,0.00000097,0.09336511,0.00009149,1.85181869,-0.00724757,-4.56813164,19140.29934243,-23.91744784,0.45223625,49.71320984,-0.26852431],
    Jupiter:[5.20248019,-0.00002864,0.04853590,0.00018026,1.29861416,-0.00322699,34.33479152,3034.90371757,14.27495244,0.18199196,100.29282654,0.13024619],
    Saturn:[9.54149883,-0.00003065,0.05550825,-0.00032044,2.49424102,0.00451969,50.07571329,1222.11494724,92.86136063,0.54179478,113.63998702,-0.25015002],
    Uranus:[19.18797948,-0.00020455,0.04685740,-0.00001550,0.77298127,-0.00180155,314.20276625,428.49512595,172.43404441,0.09266985,73.96250215,0.05739699],
    Neptune:[30.06952752,0.00006447,0.00895439,0.00000818,1.77005520,0.00022400,304.22289287,218.46515314,46.68158724,0.01009938,131.78635853,-0.00606302]
  };
  var OUTER_MEAN_ANOMALY = {
    Jupiter:[-0.00012452,0.06064060,-0.35635438,38.35125],
    Saturn:[0.00025899,-0.13434469,0.87320147,38.35125],
    Uranus:[0.00058331,-0.97731848,0.17689245,7.67025],
    Neptune:[-0.00041348,0.68346318,-0.10162547,7.67025]
  };
  var DEG = Math.PI / 180;
  function livePlanetState(name, timeMs) {
    var el = PLANET_ELEMENTS[name];
    if (!el) return null;
    var jd = 2440587.5 + timeMs / 86400000,
      T = (jd - 2451545) / 36525,
      a = el[0] + el[1] * T,
      e = el[2] + el[3] * T,
      inc = (el[4] + el[5] * T) * DEG,
      L = el[6] + el[7] * T,
      peri = el[8] + el[9] * T,
      node = el[10] + el[11] * T,
      corr = OUTER_MEAN_ANOMALY[name],
      M = L - peri + (corr ? corr[0] * T * T + corr[1] * Math.cos(corr[3] * T * DEG) + corr[2] * Math.sin(corr[3] * T * DEG) : 0);
    M = ((M + 180) % 360 + 360) % 360 - 180;
    var Mr = M * DEG, E = Mr;
    for (var i = 0; i < 8; i++) {
      var dE = (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
      E -= dE;
      if (Math.abs(dE) < 1e-12) break;
    }
    var xp = a * (Math.cos(E) - e),
      yp = a * Math.sqrt(1 - e * e) * Math.sin(E),
      omega = (peri - node) * DEG,
      nr = node * DEG,
      cw = Math.cos(omega), sw = Math.sin(omega), cn = Math.cos(nr), sn = Math.sin(nr), ci = Math.cos(inc), si = Math.sin(inc),
      x = (cw * cn - sw * sn * ci) * xp + (-sw * cn - cw * sn * ci) * yp,
      y = (cw * sn + sw * cn * ci) * xp + (-sw * sn + cw * cn * ci) * yp,
      z = sw * si * xp + cw * si * yp;
    return { x_au:x, y_au:y, z_au:z, r_au:Math.sqrt(x*x+y*y+z*z) };
  }

  var Solar3D = RMCore.Layer.extend({
    onAdd: function (map) {
      this._map = map;
      this._container = RMCore.DomUtil.create("div", "rm-stars3d-layer rm-solar3d-layer");
      this._container.style.touchAction = "none";
      map.getContainer().appendChild(this._container);
      try { document.body && document.body.classList && document.body.classList.add("rm-solar3d-active"); } catch (e) {}
      RMCore.DomEvent.disableClickPropagation(this._container);
      RMCore.DomEvent.disableScrollPropagation(this._container);
      this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      this._renderer.setPixelRatio(Math.min((window.devicePixelRatio || 1), 1.5));
      this._renderer.setClearColor(0x01030a, 1);
      try { this._renderer.outputEncoding = THREE.sRGBEncoding; } catch (e) {}
      this._container.appendChild(this._renderer.domElement);
      this._markerLayer = RMCore.DomUtil.create("div", "rm-stars3d-markers rm-solar3d-markers", this._container);
      this._markers = [];
      this._ringLabels = [];
      this._popup = null;
      this._scene = new THREE.Scene();
      this._camera = new THREE.PerspectiveCamera(45, 1, 0.02, 12000);
      this._group = new THREE.Group();
      this._scene.add(this._group);
      this._rotX = HOME_LAT * Math.PI / 180;
      this._rotY = -HOME_LNG * Math.PI / 180;
      this._dist = zToDist(HOME_Z);
      this._focusBody = null;
      this._focusWorld = new THREE.Vector3(0, 0, 0);
      this._raycaster = new THREE.Raycaster();
      this._pointerNdc = new THREE.Vector2();
      this._lastUrlSync = 0;
      this._bodies = [];
      this._meshes = [];
      this._wallEpoch = Date.now();
      this._orbitEpoch = this._wallEpoch;
      this._orbitRate = 30;
      this._solarRotation = false;
      this._solarFollow=false;
      this._solarGridEnabled = window.RMRouteIdentity.activeLayer('53');
      this._lastOrbitUpdate=0;
      this._solarLastTick=0;
      this._solarElapsedDays=0;
      this._solarGridKey=null;
      this._buildScene();
      this._installSolarTools();
      this._applySizeT(getSizeT());
      this._readUrlState();
      this._drag = null;
      this._dragMoved = false;
      this._bindEvents();
      this.refreshMarkers();
      this._resize();
      map.on("resize", this._resize, this);
      this._animate();
      this._restorePopupSoon();
    },
    onRemove: function (map) {
      try {
        map.off("resize", this._resize, this);
      } catch (e) {}
      try {
        this._unbindEvents();
        this._closePopup();
      } catch (e) {}
      try {
        this._raf && cancelAnimationFrame(this._raf);
      } catch (e) {}
      try {
        this._container && this._container.parentNode && this._container.parentNode.removeChild(this._container);
      } catch (e) {}
      if(this._solarOrbitTools)this._solarOrbitTools.remove();
      this._solarOrbitTools=this._solarGridCaption=null;
      this._clearSolarGrid();
      window.rmReleaseAstroScene?.(this);
      this._container = null;
      try { document.body && document.body.classList && document.body.classList.remove("rm-solar3d-active"); } catch (e) {}
    },
    _data: function () {
      try {
        if (typeof RM_BALLS_DATA !== "undefined" && RM_BALLS_DATA) return RM_BALLS_DATA;
      } catch (e) {}
      return null;
    },
    _bodyFeature: function (p) {
      var base = {
        name: p.name,
        id: "balls-" + slug(p.name),
        __rm_space: "solar",
        __rm_nav: "space",
        distance_km: p.r_au && this._data() ? Number(p.r_au) * Number(this._data().AU_KM || 149597870.7) : 0,
        desc: p.name === "Sun" ? "<p>Center of the Solar System.</p>" : "<p>Distance from the Sun: " + esc(fmtAu(p.r_au)) + "</p>",
      };
      try {
        if (typeof rmBallsPropsByName === "function") return rmBallsPropsByName(p.name, base) || base;
      } catch (e) {}
      return base;
    },
    _loadTex: function (file, cb) {
      try {
        if (!this._texLoader) this._texLoader = new THREE.TextureLoader();
        var self = this, owner=this._container;
        this._texLoader.load(TEXTURE_BASE + file, function (tex) {
          if(self._container!==owner||!owner){tex.dispose();return;}
          try {
            tex.encoding = THREE.sRGBEncoding;
            tex.anisotropy = self._maxAniso || 1;
            cb(tex);
          } catch (e) {}
        });
      } catch (e) {}
    },
    _buildScene: function () {
      var data = this._data(),
        g = this._group;
      if (!data || !data.planets) return;
      try {
        this._maxAniso = Math.min(8, this._renderer.capabilities.getMaxAnisotropy() || 1);
      } catch (e) {
        this._maxAniso = 1;
      }
      this._scene.add(new THREE.AmbientLight(0xffffff, 0.4));
      var sunLight = new THREE.PointLight(0xfff2df, 1.25, 0);
      sunLight.position.set(0, 0, 0);
      this._scene.add(sunLight);
      var skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: 0x777d8f, depthWrite: false });
      var sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 48, 32), skyMat);
      sky.renderOrder = -2;
      g.add(sky);
      this._loadTex("2k_stars_milky_way.jpg", function (tex) {
        skyMat.map = tex;
        skyMat.color.set(0xc7ccda);
        skyMat.needsUpdate = true;
      });
      var bgPts = [],
        seed = 99;
      function rnd() {
        seed = (1103515245 * seed + 12345) % 2147483648;
        return seed / 2147483648;
      }
      for (var i = 0; i < 520; i++) {
        var u = 2 * rnd() - 1,
          ph = 2 * Math.PI * rnd(),
          rr = 220 + 90 * rnd(),
          sq = Math.sqrt(1 - u * u);
        bgPts.push(rr * sq * Math.cos(ph), rr * u, rr * sq * Math.sin(ph));
      }
      var bg = new THREE.BufferGeometry();
      bg.setAttribute("position", new THREE.Float32BufferAttribute(bgPts, 3));
      g.add(new THREE.Points(bg, new THREE.PointsMaterial({ color: 0x8d9aba, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.52, depthWrite: false })));

      var names = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"];
      for (i = 0; i < names.length; i++) {
        var bp = data.planets[names[i]] || {},
          rad = Math.max(0.2, Number(bp.r_au || 0));
        this._addOrbit(auDisp(rad), names[i] === "Neptune" ? 0.48 : 0.34, bp);
      }


      var planetBodies = {};
      for (var key in data.planets) {
        if (!Object.prototype.hasOwnProperty.call(data.planets, key)) continue;
        var p = data.planets[key] || {};
        p.name = p.name || key;
        planetBodies[p.name] = this._addBody(p, "planet", null);
      }
      (data.dwarfs || []).forEach(function (dwarf) {
        var angle = Number(dwarf.angle || 0) * Math.PI / 180;
        var body = Object.assign({}, dwarf, {r_au:dwarf.r, x_au:Math.cos(angle)*dwarf.r, y_au:Math.sin(angle)*dwarf.r, z_au:0});
        this._addOrbit(auDisp(dwarf.r),0.25,body);
        planetBodies[dwarf.name] = this._addBody(body,"dwarf",{diameter_km:dwarf.diameter_km});
      },this);
      var moons = data.moons || [],
        byParent = {};
      for (i = 0; i < moons.length; i++) {
        var m = moons[i] || {};
        if (!m.parent || !planetBodies[m.parent]) continue;
        (byParent[m.parent] = byParent[m.parent] || []).push(m);
      }
      for (var pn in byParent) {
        if (!Object.prototype.hasOwnProperty.call(byParent, pn)) continue;
        var list = byParent[pn].slice().sort(function (a, b) {
          return Number(a.orbit_km || 0) - Number(b.orbit_km || 0);
        });
        for (i = 0; i < list.length; i++) {
          this._addBody({ name: list[i].name, parent: pn, r_au: Number(planetBodies[pn].p.r_au || 0) }, "moon", {
            parentBody: planetBodies[pn],
            parentName: pn,
            rank: i,
            angle: Number(list[i].angle || 0),
            diameter_km: Number(list[i].diameter_km || 0),
            orbit_km: Number(list[i].orbit_km || 0),
          });
        }
      }
    },
    _addOrbit: function (r, opacity, body) {
      var pts = [];
      for (var i = 0; i <= 192; i++) {
        var t = (i / 192) * Math.PI * 2;
        var radius = r, angle = t;
        if (body && body.semi_major_au) {
          var a = body.semi_major_au, e = body.eccentricity || 0;
          var current = Math.hypot(body.x_au || 0,body.y_au || 0);
          var anomaly = e > 0 && current > 0 ? Math.acos(Math.max(-1,Math.min(1,(a*(1-e*e)/current-1)/e))) : 0;
          angle += Math.atan2(body.y_au || 0,body.x_au || 0)-anomaly;
          radius = auDisp(a*(1-e*e)/(1+e*Math.cos(t)));
        }
        pts.push(radius * Math.cos(angle), 0, -radius * Math.sin(angle));
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
      this._group.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x44547a, transparent: true, opacity: opacity || 0.35 })));
    },
    _addRingLabel: function (r) {
      var lab = document.createElement("div");
      lab.className = "rm-stars3d-ringlab rm-solar3d-ringlab";
      lab.textContent = Number(r.toPrecision(10)).toLocaleString('en-US',{maximumFractionDigits:12}) + " AU";
      var a=arguments[1]||0;
      lab.__rmP3 = [auDisp(r)*Math.cos(a), auDisp(r)*Math.sin(a), 0];
      lab.style.cssText='position:absolute;color:#bad8e8;font:11px Arial,sans-serif;pointer-events:none;text-shadow:0 0 3px #07121e,0 0 3px #07121e;white-space:nowrap';
      this._ringLabels.push(lab);
      this._markerLayer.appendChild(lab);
    },
    _installSolarTools:function(){
      var self=this,tools=document.createElement('div');
      tools.className='rm-solar-orbit-controls rm-solar3d-orbit-controls';
      tools.innerHTML='<div class="rm-solar-orbit-row"><button type="button" data-action="grid" title="Heliocentric distance grid (AU)" aria-label="Heliocentric distance grid" aria-pressed="false"><svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9 4.5v15m6-15v15M3.5 9.5h17m-17 5h17"/></svg></button><button type="button" data-action="rotation" title="Orbital motion" aria-label="Orbital motion" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M20 7v5h-5M20 12a8 8 0 0 0-14.5-4.7L4 8M4 17v-5h5M4 12a8 8 0 0 0 14.5 4.7L20 16"/></svg></button><button type="button" data-action="follow" title="Follow selected object (camera only)" aria-label="Follow selected object" aria-pressed="false" hidden><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button></div><div class="rm-solar-orbit-speed" hidden><label>Orbit speed <output>30 days/s</output></label><input type="range" min="0" max="4" step="0.05" value="1.47712125472" aria-label="Simulation days per second"></div><div class="rm-solar-grid-caption" hidden></div>';
      var grid=tools.querySelector('[data-action="grid"]'),rotation=tools.querySelector('[data-action="rotation"]'),speed=tools.querySelector('.rm-solar-orbit-speed'),slider=speed.querySelector('input'),out=speed.querySelector('output'),caption=tools.querySelector('.rm-solar-grid-caption');
      this._solarGridCaption=caption;
      function pressed(b,on){b.classList.toggle('is-active',on);b.setAttribute('aria-pressed',String(on));}
      caption.hidden=!self._solarGridEnabled;pressed(grid,self._solarGridEnabled);grid.addEventListener('click',function(){self._solarGridEnabled=!self._solarGridEnabled;window.RMRouteIdentity.writeLayer('53',self._solarGridEnabled);caption.hidden=!self._solarGridEnabled;pressed(grid,self._solarGridEnabled);if(!self._solarGridEnabled)self._clearSolarGrid();else self._updateSolarGrid();});
      rotation.addEventListener('click',function(){self._solarRotation=!self._solarRotation;self._solarFollow=false;if(self._solarRotation&&self._focusBody){self._focusBody=null;self._dist=Math.max(self._dist,zToDist(HOME_Z));}self._solarLastTick=0;speed.hidden=!self._solarRotation;pressed(rotation,self._solarRotation);});
      tools.querySelector('[data-action="follow"]').addEventListener('click',function(){if(!self._activeFeature)return;self._solarFollow=!self._solarFollow;if(self._solarFollow){self._solarOverviewDist=self._dist;self._setFocusBody(self._activeFeature,true);}else{self._focusBody=null;self._dist=Math.max(self._dist,self._solarOverviewDist||zToDist(HOME_Z));}});
      slider.addEventListener('input',function(){self._orbitRate=Math.round(Math.pow(10,Number(slider.value)));out.textContent=self._orbitRate.toLocaleString('en-US')+' days/s';slider.setAttribute('aria-valuetext',out.textContent);});
      ['pointerdown','pointerup','click','dblclick','wheel','keydown'].forEach(function(type){tools.addEventListener(type,function(e){e.stopPropagation();});});
      this._map.getContainer().appendChild(tools);this._solarOrbitTools=tools;
      window.rmSolarSatellites.mount(this,tools,function(items){
        if(self._activeFeature?.kind==='spacecraft'&&!items.some(function(o){return o.id===self._activeFeature.feature.properties.id;}))self._closePopupToBase();
        self._bodies=self._bodies.filter(function(b){return b.kind!=='spacecraft';});
        items.forEach(function(o){var p=o.position_au,v=new THREE.Vector3(p[0]*6,p[2]*6,-p[1]*6),props=window.rmSolarSatellites.props(o);props.p3=[v.x,-v.z,v.y];self._bodies.push({name:o.name,kind:'spacecraft',p:{name:o.name},v:v,feature:{type:'Feature',properties:props},spacecraft:o});});
        self.refreshMarkers();
      },function(id,restore){var body=self._bodies.find(function(b){return b.kind==='spacecraft'&&b.feature.properties.id===id;});if(!body)return;self._focusBody=body;self._dist=Math.max(.15,Math.min(self._dist,12));self._showFeaturePopup(body,0,0);});
    },
    _clearSolarGrid:function(){
      if(this._solarGridGroup){this._group.remove(this._solarGridGroup);this._solarGridGroup.children.forEach(function(line){line.geometry.dispose();line.material.dispose();});this._solarGridGroup=null;}
      (this._ringLabels||[]).forEach(function(el){el.remove();});this._ringLabels=[];this._solarGridKey=null;
    },
    _updateSolarGrid:function(){
      if(!this._solarGridEnabled||!this._container)return;
      var h=this._container.clientHeight||1,w=this._container.clientWidth||1,dist=this._dist,focus=this._focusBody?this._focusBody.v:null;
      var pixelsPerAU=6*h/(2*Math.tan(this._camera.fov*Math.PI/360)*Math.max(1e-8,dist)),raw=85/pixelsPerAU,power=Math.pow(10,Math.floor(Math.log10(Math.max(1e-14,raw)))),ratio=raw/power,step=power*(ratio<=1?1:ratio<=2?2:ratio<=5?5:10);
      var x=focus?focus.x/6:0,y=focus?-focus.z/6:0,rad=Math.hypot(x,y),span=Math.max(2*step,dist/6*2*Math.max(1,w/h)),angle=Math.atan2(y,x);
      var middle=Math.round(rad/step),reach=Math.min(35,Math.ceil(span/step)+3),first=Math.max(1,middle-reach),last=Math.max(first,middle+reach);
      var sector=rad>span*2?Math.min(Math.PI,Math.asin(Math.min(1,span/rad))*2):Math.PI;
      var angleStep=sector<Math.PI?sector/4:Math.PI*2,angleCenter=Math.round(angle/angleStep)*angleStep;
      var key=[step,first,last,angleCenter,Math.round(sector*1000),w,h].join('|');
      if(key===this._solarGridKey)return;
      this._clearSolarGrid();this._solarGridKey=key;
      var group=this._solarGridGroup=new THREE.Group(),minor=[],major=[],spokes=[];
      function point(r,a){return [6*r*Math.cos(a),0,-6*r*Math.sin(a)];}
      for(var n=first;n<=last;n++){
        var r=n*step,arr=n%5===0?major:minor,count=192;
        for(var i=0;i<count;i++){arr.push.apply(arr,point(r,angleCenter-sector+2*sector*i/count));arr.push.apply(arr,point(r,angleCenter-sector+2*sector*(i+1)/count));}
        this._addRingLabel(r,rad>span?angleCenter:Math.PI/4);
      }
      for(var i=0;i<12;i++){var a=i*Math.PI/6;spokes.push.apply(spokes,point(Math.max(0,(first-1)*step),a));spokes.push.apply(spokes,point(last*step,a));}
      function add(points,color,opacity){if(!points.length)return;var geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));var line=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:color,transparent:true,opacity:opacity,depthWrite:false}));group.add(line);}
      add(minor,0x6ea6c4,.34);add(major,0x82c0da,.65);add(spokes,0x72b4d3,.25);
      this._group.add(group);
      if(this._solarGridCaption)this._solarGridCaption.textContent='Heliocentric grid · '+Number(step.toPrecision(10)).toLocaleString('en-US',{maximumFractionDigits:12})+' AU / ring';
    },
    _bodyVector: function (p) {
      var x = Number(p.x_au || 0),
        y = Number(p.y_au || 0),
        ra = Math.hypot(x, y, Number(p.z_au || 0)),
        k = ra > 1e-9 ? auDisp(ra) / ra : 0;
      return new THREE.Vector3(x * k, Number(p.z_au || 0) * (k || 1), -(y * k));
    },
    _applySizeT: function (t) {
      /* Geometric interpolation between stylized and true-to-scale sizes (Sun anchored). */
      t = Math.max(0, Math.min(1, Number(t) || 0));
      this._sizeT = t;
      for (var i = 0; i < this._meshes.length; i++) {
        var e = this._meshes[i];
        e.cur = Math.exp(Math.log(e.styl) * (1 - t) + Math.log(e.real) * t);
        if (e.glow) {
          var gs = SUN_GLOW_STYL * (1 - t) + SUN_GLOW_REAL * t;
          gs = Math.max(gs, (SUN_GLOW_MIN_WORLD * t) / e.cur);
          e.glow.scale.set(gs, gs, 1);
        }
      }
    },
    _moonOffset: function (opts) {
      return 6 * Number(opts.orbit_km || 0) / AU_KM;
    },
    _addBody: function (p, kind, opts) {
      var name = String(p.name || ""),
        isSun = name.toLowerCase() === "sun",
        color = bodyColor(name),
        base = bodySize(name, kind),
        glowRef = null,
        v;
      if (kind === "moon" && opts && opts.parentBody) {
        var pv = opts.parentBody.v,
          off = this._moonOffset(opts),
          ang = (Number(opts.angle || 0) * Math.PI) / 180;
        v = new THREE.Vector3(pv.x + Math.cos(ang) * off, pv.y, pv.z - Math.sin(ang) * off);
      } else {
        v = this._bodyVector(p);
      }
      var holder = new THREE.Group();
      holder.position.copy(v);
      holder.rotation.z = ((Number(BODY_TILT_DEG[name] || 0) * Math.PI) / 180);
      if (!this._sphereGeo) this._sphereGeo = new THREE.SphereGeometry(1, 48, 24);
      var mat = isSun
        ? new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd54a") })
        : new THREE.MeshPhongMaterial({ color: new THREE.Color(color), shininess: 6 });
      var mesh = new THREE.Mesh(this._sphereGeo, mat);
      holder.add(mesh);
      var texFile = texFor(name, kind);
      if (texFile)
        this._loadTex(texFile, function (tex) {
          mat.map = tex;
          mat.color.set(0xffffff);
          mat.needsUpdate = true;
        });
      if (isSun) {
        var glowMat = new THREE.SpriteMaterial({
          map: makeGlowTexture("rgba(255,244,214,1)", "rgba(255,186,64,0.4)"),
          color: 0xffdf96,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        });
        var glow = new THREE.Sprite(glowMat);
        glow.scale.set(SUN_GLOW_STYL, SUN_GLOW_STYL, 1);
        holder.add(glow);
        glowRef = glow;
      }
      if (name === "Saturn") {
        var inner = 1.25,
          outer = 2.35,
          rg = new THREE.RingGeometry(inner, outer, 96, 1),
          rpos = rg.attributes.position,
          ruv = rg.attributes.uv,
          rv = new THREE.Vector3();
        for (var ri = 0; ri < rpos.count; ri++) {
          rv.fromBufferAttribute(rpos, ri);
          ruv.setXY(ri, (rv.length() - inner) / (outer - inner), 0.5);
        }
        var ringMat = new THREE.MeshBasicMaterial({ color: 0xbfb49a, side: THREE.DoubleSide, transparent: true, opacity: 0.96, depthWrite: false });
        this._loadTex("2k_saturn_ring_alpha.png", function (tex) {
          ringMat.map = tex;
          ringMat.color.set(0xffffff);
          ringMat.needsUpdate = true;
        });
        var ring = new THREE.Mesh(rg, ringMat);
        ring.rotation.x = Math.PI / 2;
        holder.add(ring);
      }
      this._group.add(holder);
      var entry = { holder: holder, mesh: mesh, glow: glowRef, styl: base, real: realSize(name, kind, opts && opts.diameter_km), cur: base, spin: spinFor(name, kind) };
      this._meshes.push(entry);
      if (kind !== "moon" && !isSun && Math.abs(v.y) > 0.03) {
        var sg = new THREE.BufferGeometry();
        sg.setAttribute("position", new THREE.Float32BufferAttribute([v.x, 0, v.z, v.x, v.y, v.z], 3));
        this._group.add(new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0x5a6a8c, transparent: true, opacity: 0.32 })));
      }
      var body = { name: name, kind: kind, p: p, v: v, feature: { type: "Feature", properties: this._bodyFeature(p) } };
      body.feature.properties.p3 = [v.x, -v.z, v.y];
      body.__mesh = entry;
      entry.body = body;
      mesh.__rmSolarBody = body;
      holder.__rmSolarBody = body;
      if (kind === "moon" && opts && opts.parentBody) {
        body.moon = { parentV: opts.parentBody.v, parentMesh: opts.parentBody.__mesh, off: this._moonOffset(opts), realOff: 6 * Number(opts.orbit_km || 0) / AU_KM, ang: (Number(opts.angle || 0) * Math.PI) / 180, holder: holder };
      }
      this._bodies.push(body);
      return body;
    },
    refreshMarkers: function () {
      try {
        if (!this._markerLayer) return;
        this._markerLayer.innerHTML = "";
        this._markers = [];
        for (var i = 0; i < this._bodies.length; i++) {
          var bdy = this._bodies[i];
          if (bdy.kind === "moon" && ["Moon", "Io", "Europa", "Ganymede", "Callisto", "Titan", "Triton"].indexOf(bdy.name) < 0) continue;
          var b = document.createElement("button");
          b.type = "button";
          b.className = "rm-stars3d-marker rm-solar3d-marker";
          b.innerHTML = '<span class="rm-stars3d-tip' + (bdy.name === "Sun" ? " rm-stars3d-tip-sun" : "") + '">' + esc(bdy.name) + "</span>";
          b.setAttribute("aria-label", esc(bdy.name));
          b.__rmP3 = bdy.feature.properties.p3;
          b.__rmBody = bdy;
          if(bdy.kind==="spacecraft")window.rmSolarSatellites.mark(b,bdy.spacecraft);
          var self = this;
          b.addEventListener("pointerdown", function (ev) {
            ev.stopPropagation();try{this.setPointerCapture(ev.pointerId);}catch(e){}
          });
          b.addEventListener("click", function (ev) {
            try {
              ev.preventDefault();
              ev.stopPropagation();
              self._setFocusBody(this.__rmBody, true);
              self._showFeaturePopup(this.__rmBody, this.offsetLeft || 0, this.offsetTop || 0);
            } catch (e) {}
          });
          this._markerLayer.appendChild(b);
          this._markers.push(b);
        }
        for (i = 0; i < this._ringLabels.length; i++) this._markerLayer.appendChild(this._ringLabels[i]);
        this._projectMarkers();
      } catch (e) {}
    },
    _projectOne: function (el, w, hgt, fade) {
      var p = el.__rmP3;
      var v = this.__rmProjectScratch||(this.__rmProjectScratch=new THREE.Vector3());
      v.set(Number(p[0]) || 0, Number(p[2]) || 0, -(Number(p[1]) || 0));
      v.applyMatrix4(this._group.matrixWorld);
      var dCam = fade ? v.distanceTo(this._camera.position) : 0;
      v.project(this._camera);
      var cx = (0.5 * v.x + 0.5) * w,
        cy = (0.5 * -v.y + 0.5) * hgt;
      if (v.z < -1 || v.z > 1 || cx < -90 || cx > w + 90 || cy < -60 || cy > hgt + 60) {if(el.style.display!=="none")el.style.display="none";}
      else {
        if(el.style.display!=="")el.style.display="";
        var transform="translate(" + Math.round(cx) + "px," + Math.round(cy) + "px) translate(-50%,-50%)";if(el.style.transform!==transform)el.style.transform=transform;
        if (fade) el.style.opacity = String(Math.max(0.42, Math.min(1, 1.04 - 0.42 * Math.max(0, Math.min(1, (dCam - (this._dist - 28)) / 55)))));
      }
    },
    _projectMarkers: function () {
      try {
        if (!this._camera || !this._group || !this._container) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        if(!this.__rmProjectedAfterRender){this._group.updateMatrixWorld(true);this._camera.updateMatrixWorld(true);}
        var moonLabelsVisible = distToZ(this._dist) >= 5.9;
        for (var i = 0; i < this._markers.length; i++) {
          var markerBody = this._markers[i].__rmBody,selected=!!this._activeFeature&&markerBody===this._activeFeature;
          this._markers[i].classList.toggle('rm-space3d-selected',selected);syncSolarActiveTip(this._markers[i],selected);
          if (markerBody && markerBody.kind === "moon" && !moonLabelsVisible && !selected) this._markers[i].style.display = "none";
          else this._projectOne(this._markers[i], w, h, true);
        }
        for (i = 0; i < this._ringLabels.length; i++) this._projectOne(this._ringLabels[i], w, h, false);
        if (this._locateEl) this._projectOne(this._locateEl, w, h, false);
      } catch (e) {}
    },
    _readUrlState: function () {
      try {
        var sp = new URLSearchParams(location.search || "");
        function pick(k) {
          if (sp.has(k)) return sp.get(k);
          return BOOT && BOOT[k] != null ? BOOT[k] : null;
        }
        var lat = Number(pick("lat")),
          lng = Number(pick("lng")),
          z = pick("z");
        pick("lng") != null && isFinite(lng) && (this._rotY = (-lng * Math.PI) / 180);
        pick("lat") != null && isFinite(lat) && (this._rotX = Math.max(-1.45, Math.min(1.45, (lat * Math.PI) / 180)));
        z != null && z !== "" && (this._dist = zToDist(z));
      } catch (e) {}
    },
    _syncUrl: function (force) {
      try {
        var now = Date.now();
        if (!force && now - this._lastUrlSync < 120) return;
        this._lastUrlSync = now;
        var sp = new URLSearchParams(location.search || ""),
          lng = (180 * -this._rotY) / Math.PI;
        while (lng > 180) lng -= 360;
        while (lng < -180) lng += 360;
        sp.set("lng", String(Math.round(1e5 * lng) / 1e5));
        sp.set("lat", String(Math.round(1e5 * Math.max(-83, Math.min(83, (180 * this._rotX) / Math.PI))) / 1e5));
        sp.set("z", String(distToZ(this._dist)));
        window.RMRouteIdentity.setLayer(sp,"2",true);
        var qs = typeof rmQsWithLb === "function" ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    setViewLatLng: function (lat, lng, z, writeUrl) {
      try {
        lat = Number(lat);
        lng = Number(lng);
        z = Number(z);
        if (!isFinite(lat) || !isFinite(lng) || !isFinite(z)) return false;
        this._rotX = clamp(lat, -83, 83) * Math.PI / 180;
        this._rotY = -lng * Math.PI / 180;
        this._dist = zToDist(z);
        this._focusBody = null;
        if (this._focusWorld && this._focusWorld.set) this._focusWorld.set(0, 0, 0);
        if (writeUrl !== false) this._syncUrl(true);
        return true;
      } catch (_setCameraError) { return false; }
    },
    _setFocusBody: function (body, zoomIn) {
      try {
        if (!body) return false;
        if(this._solarRotation&&!this._solarFollow&&body.kind!=="spacecraft")return true;
        this._focusBody = body;
        this._group.updateMatrixWorld(true);
        this._focusWorld.copy(body.v).applyMatrix4(this._group.matrixWorld);
        if (zoomIn&&body.kind==="spacecraft"){this._dist=Math.max(.15,Math.min(this._dist,12));return true;}
        if (zoomIn) {
          var size = body.__mesh ? Number(body.__mesh.cur) || 0 : 0,
            minDist = Math.max(1e-8, size * 1.3),
            targetDist = Math.max(minDist, size * 8);
          this._dist = Math.min(this._dist, targetDist);
        }
        return true;
      } catch (_eSetFocus) {}
      return false;
    },
    _bodyFromEvent: function (ev) {
      try {
        var marker = ev && ev.target && ev.target.closest ? ev.target.closest(".rm-solar3d-marker") : null;
        if (marker && marker.__rmBody) return marker.__rmBody;
        if (!this._renderer || !this._camera || !this._raycaster || !ev) return null;
        var rect = this._renderer.domElement.getBoundingClientRect();
        if (!rect.width || !rect.height) return null;
        this._pointerNdc.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
        this._raycaster.setFromCamera(this._pointerNdc, this._camera);
        var objects = [];
        for (var i = 0; i < this._meshes.length; i++) this._meshes[i].mesh && objects.push(this._meshes[i].mesh);
        var hits = this._raycaster.intersectObjects(objects, true);
        for (i = 0; i < hits.length; i++) {
          var obj = hits[i].object;
          while (obj && !obj.__rmSolarBody) obj = obj.parent;
          if (obj && obj.__rmSolarBody) return obj.__rmSolarBody;
        }
      } catch (_eBodyFromEvent) {}
      return null;
    },
    _bindEvents: function () {
      var self = this;
      this._touchPointers = Object.create(null);
      this._pinch = null;
      function touchDistance() {
        var ids = Object.keys(self._touchPointers);
        if (ids.length < 2) return 0;
        var a = self._touchPointers[ids[0]], b = self._touchPointers[ids[1]];
        return Math.hypot(a.x - b.x, a.y - b.y);
      }
      this._onDown = function (ev) {
        if (ev.pointerType === "touch") {
          self._touchPointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
          if (Object.keys(self._touchPointers).length >= 2) {
            self._pinch = { distance: Math.max(1, touchDistance()), dist: self._dist };
            self._drag = null;
            ev.preventDefault();
            return;
          }
        }
        self._solarPressBody=self._bodyFromEvent(ev);
        self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY };
        self._dragMoved = false;
        ev.preventDefault();
      };
      this._onMove = function (ev) {
        if (ev.pointerType === "touch" && self._touchPointers[ev.pointerId]) {
          self._touchPointers[ev.pointerId].x = ev.clientX;
          self._touchPointers[ev.pointerId].y = ev.clientY;
          if (self._pinch && Object.keys(self._touchPointers).length >= 2) {
            var size = self._focusBody && self._focusBody.__mesh ? Number(self._focusBody.__mesh.cur) || 0 : 0;
            self._dist = Math.max(Math.max(1e-8, size * 1.3), Math.min(5000, self._pinch.dist * self._pinch.distance / Math.max(1, touchDistance())));
            self._syncUrl(false);
            ev.preventDefault();
            return;
          }
        }
        if (!self._drag) return;
        if (Math.abs(ev.clientX - self._drag.x) + Math.abs(ev.clientY - self._drag.y) > 4) self._dragMoved = true;
        self._rotY = self._drag.ry + 0.006 * (ev.clientX - self._drag.x);
        self._rotX = Math.max(-1.45, Math.min(1.45, self._drag.rx + 0.006 * (ev.clientY - self._drag.y)));
        self._syncUrl(false);
      };
      this._onUp = function (ev) {
        var emptyMapClick = !!self._drag && !self._dragMoved && ev && ev.type !== "pointercancel" && self._container && self._container.contains(ev.target) && !(ev.target.closest && ev.target.closest(".rm-stars3d-marker,.rm-solar3d-marker,.rm-countries-globe-popup,.rm-stars3d-popup,button,a,input,select,.leaflet-control"));
        if (ev && ev.pointerType === "touch") delete self._touchPointers[ev.pointerId];
        if (self._pinch && Object.keys(self._touchPointers).length < 2) {
          self._pinch = null;
          var remaining = Object.keys(self._touchPointers);
          if (remaining.length) {
            var point = self._touchPointers[remaining[0]];
            self._drag = { x: point.x, y: point.y, rx: self._rotX, ry: self._rotY };
          }
        }
        if (self._drag || self._pinch) self._syncUrl(true);
        self._drag = null;
        var picked=self._solarPressBody;self._solarPressBody=null;
        if(emptyMapClick&&picked){self._setFocusBody(picked,true);self._showFeaturePopup(picked,0,0);}
        else if(emptyMapClick){self._focusBody=null;if(self._popup)self._closePopupToBase();self._solarFollow=false;}
      };
      this._onWheel = function (ev) {
        if (!self._container || !self._container.contains(ev.target) || !ev.deltaY) return;
        ev.preventDefault();
        var body = self._bodyFromEvent(ev);
        body && self._setFocusBody(body, false);
        var size = self._focusBody && self._focusBody.__mesh ? Number(self._focusBody.__mesh.cur) || 0 : 0,
          minDist = Math.max(1e-8, size * 1.3);
        self._dist = Math.max(minDist, Math.min(5000, self._dist * (ev.deltaY > 0 ? 1.22 : 1 / 1.22)));
        self._syncUrl(false);
        try {
          self._wheelSyncTimer && clearTimeout(self._wheelSyncTimer);
          self._wheelSyncTimer = setTimeout(function () { self._syncUrl(true); }, 180);
        } catch (_eWheelSync) {}
      };
      this._container.addEventListener("pointerdown", this._onDown);
      window.addEventListener("pointermove", this._onMove);
      window.addEventListener("pointerup", this._onUp);
      window.addEventListener("pointercancel", this._onUp);
      this._wheelTarget = this._map && this._map.getContainer ? this._map.getContainer() : this._container;
      this._wheelTarget.addEventListener("wheel", this._onWheel, { passive: false, capture: true });
    },
    _unbindEvents: function () {
      if (!this._container) return;
      this._container.removeEventListener("pointerdown", this._onDown);
      window.removeEventListener("pointermove", this._onMove);
      window.removeEventListener("pointerup", this._onUp);
      window.removeEventListener("pointercancel", this._onUp);
      (this._wheelTarget || this._container).removeEventListener("wheel", this._onWheel, true);
      this._wheelTarget = null;
    },
    _resize: function () {
      try {
        if (!this._container || !this._renderer || !this._camera) return;
        var w = this._container.clientWidth || 1,
          h = this._container.clientHeight || 1;
        this._renderer.setSize(w, h);
        this._camera.aspect = w / h;
        this._camera.updateProjectionMatrix();
      } catch (e) {}
    },
    _animate: function () {
      if(!this._container)return;
      var self = this;
      this._raf = requestAnimationFrame(function () {
        self._animate();
      });
      if(document.hidden)return;
      try {
        var wallNow = Date.now();
        var dt=this._solarLastTick?Math.min(.1,(wallNow-this._solarLastTick)/1000):0;
        this._solarLastTick=wallNow;
        if(this._solarRotation)this._solarElapsedDays+=dt*this._orbitRate;
        if (!this._lastOrbitUpdate || this._solarRotation && wallNow - this._lastOrbitUpdate >= 33) {
          this._lastOrbitUpdate = wallNow;
          var orbitTime = this._orbitEpoch + this._solarElapsedDays*86400000;
          for (var oi = 0; oi < this._bodies.length; oi++) {
            var ob = this._bodies[oi];
            if(ob.kind==="moon")continue;
            var state=ob.kind==="planet"?livePlanetState(ob.name,orbitTime):null;
            if(ob.kind==="dwarf"){
              var p=ob.p,a=Number(p.semi_major_au||p.r_au),e=Math.min(.95,Math.max(0,Number(p.eccentricity)||0)),r=Math.hypot(p.x_au,p.y_au);
              if(a>0&&r>0){if(!e)a=r;var nu=e?Math.acos(Math.max(-1,Math.min(1,(a*(1-e*e)/r-1)/e))):0,omega=Math.atan2(p.y_au,p.x_au)-nu,E0=2*Math.atan2(Math.sqrt(1-e)*Math.sin(nu/2),Math.sqrt(1+e)*Math.cos(nu/2)),M=E0-e*Math.sin(E0)+2*Math.PI*(this._solarElapsedDays/(365.256*Math.pow(a,1.5))%1),E=M;
              for(var k=0;k<8;k++)E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));var xx=a*(Math.cos(E)-e),yy=a*Math.sqrt(1-e*e)*Math.sin(E);state={x_au:xx*Math.cos(omega)-yy*Math.sin(omega),y_au:xx*Math.sin(omega)+yy*Math.cos(omega),z_au:0};}
            }
            if (!state) continue;
            ob.v.copy(this._bodyVector(state));
            ob.__mesh.holder.position.copy(ob.v);
            var op3 = ob.feature.properties.p3;
            op3[0] = ob.v.x;
            op3[1] = -ob.v.z;
            op3[2] = ob.v.y;
          }
        }
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        this._group.updateMatrixWorld(true);
        if (this._focusBody) this._focusWorld.copy(this._focusBody.v).applyMatrix4(this._group.matrixWorld);
        else this._focusWorld.set(0, 0, 0);
        this._camera.position.set(this._focusWorld.x, this._focusWorld.y, this._focusWorld.z + this._dist);
        this._camera.lookAt(this._focusWorld);
        var rawScale = Math.max(0.7, Math.min(3, this._dist / 44));
        var sc = rawScale * (1-this._sizeT) + this._sizeT;
        for (var i = 0; i < this._meshes.length; i++) {
          var mm = this._meshes[i];
          mm.holder.scale.setScalar(mm.cur * sc);
          if (mm.spin&&this._solarRotation) mm.mesh.rotation.y += mm.spin*dt*60*this._orbitRate/30;
        }
        for (i = 0; i < this._bodies.length; i++) {
          var bd = this._bodies[i];
          if (!bd.moon) continue;
          var off = bd.moon.realOff,
            pv = bd.moon.parentV;
          var parentMass={Earth:1,Mars:.107,Jupiter:317.83,Saturn:95.16,Uranus:14.54,Neptune:17.15,Pluto:.00218,Eris:.00278,Haumea:.00067,Makemake:.0005,Gonggong:.0003}[bd.p.parent]||1;
          var a=off/6,period=365.256*Math.sqrt(a*a*a/(parentMass*3.00349e-6)),theta=bd.moon.ang+(period>0?2*Math.PI*(this._solarElapsedDays%period)/period:0);
          bd.v.set(pv.x + Math.cos(theta) * off, pv.y, pv.z - Math.sin(theta) * off);
          bd.moon.holder.position.copy(bd.v);
          var p3 = bd.feature.properties.p3;
          p3[0] = bd.v.x;
          p3[1] = -bd.v.z;
          p3[2] = bd.v.y;
        }
        var near = Math.max(1e-10, Math.min(0.02,this._dist/1000));
        if (this._camera.near !== near) { this._camera.near=near; this._camera.updateProjectionMatrix(); }
        var followButton=this._solarOrbitTools?.querySelector('[data-action="follow"]');if(followButton){followButton.hidden=!this._solarRotation||!this._activeFeature;followButton.classList.toggle('is-active',this._solarFollow);followButton.setAttribute('aria-pressed',String(this._solarFollow));}
        this._updateSolarGrid();
        this._renderer.render(this._scene, this._camera);
        this.__rmProjectedAfterRender=true;try{this._projectMarkers();}finally{this.__rmProjectedAfterRender=false;}
      } catch (e) {}
    },
    _tiltFor: function (len) {
      try {
        var h = (this._container && this._container.clientHeight) || 800,
          tanAng = (90 / h) * Math.tan((this._camera.fov * Math.PI) / 360),
          d = Math.atan((tanAng * Math.max(1, this._dist - len)) / Math.max(0.5, len));
        return Math.max(0, Math.min(1.0, d));
      } catch (e) {
        return 0.05;
      }
    },
    _setActiveFeature: function (f) {
      try {
        this._activeFeature = f || null;
        var fp = f && f.feature && f.feature.properties ? f.feature.properties : f && f.properties ? f.properties : null;
        for (var i = 0; i < (this._markers || []).length; i++) {
          var marker = this._markers[i], item = marker.__rmFeature || marker.__rmBody || null,
            ip = item && item.feature && item.feature.properties ? item.feature.properties : item && item.properties ? item.properties : null,
            active = !!(f && item && (f === item || (fp && ip && fp.id != null && String(fp.id) === String(ip.id)) || (fp && ip && fp.name && String(fp.name) === String(ip.name))));
          marker.classList && marker.classList.toggle("rm-space3d-selected", active);
          marker.style.zIndex = active ? "3000" : "";
        }
      } catch (e) {}
    },
    _closePopup: function () {
      try {
        this._popup && this._popup.parentNode && this._popup.parentNode.removeChild(this._popup);
      } catch (e) {}
      this._popup = null;
      this._setActiveFeature(null);
    },
    _closePopupToBase: function () {
      if (!this._popup) return;
      this._closePopup();
      this._focusBody=null;
      if(this._solarFollow){this._solarFollow=false;this._dist=Math.max(this._dist,this._solarOverviewDist||zToDist(HOME_Z));}
        if (window.rmSetSpaceLayerTitle) window.rmSetSpaceLayerTitle("solar");
      try {
        var sp = new URLSearchParams(location.search || ""),
          qs = typeof rmQsWithLb === "function" ? rmQsWithLb(sp) : sp.toString();
        if (location.pathname !== "/solar") history.pushState(null, "", "/solar" + (qs ? "?" + qs : "") + (location.hash || ""));
      } catch (e) {}
    },
    _positionPopup: function (el, x, y) {
      try {
        if (!el || !this._container) return;
        if (window.rmUniversePopupLayout && window.rmUniversePopupLayout(this, el)) return;
        var rect = this._container.getBoundingClientRect(),
          w = Math.min(640, Math.max(260, rect.width - 28));
        rect.width <= 700 && (w = Math.max(260, rect.width - 24));
        el.offsetWidth && (w = el.offsetWidth);
        var minY = 12 + el.offsetHeight + 18;
        y < minY && (y = minY);
        var left = Math.max(12, Math.min(rect.width - w - 12, x - w / 2)),
          cx = left + w / 2,
          tip = Math.max(18, Math.min(w - 18, x - left));
        el.style.left = Math.round(cx) + "px";
        el.style.top = Math.round(y) + "px";
        el.style.setProperty("--rm-pop-tip-x", Math.round(tip) + "px");
      } catch (e) {}
    },
    _showFeaturePopup: function (body, x, y) {
      try {
        if (!body) return;
        this._closePopup();
        this._setActiveFeature(body);
        var props = (body.feature && body.feature.properties) || {},
          schema = props;
        try {
          if (typeof rmBallsPropsByName === "function") props = rmBallsPropsByName(body.name || props.name, props) || props;
          typeof rmSpacePopupSchema === "function" && (schema = rmSpacePopupSchema(props, "solar"));
        } catch (e) {}
        var html = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(schema) : "<b>" + esc(props.name || body.name) + "</b>";
        var pop = RMCore.DomUtil.create("div", "rm-countries-globe-popup rm-stars3d-popup rm-solar3d-popup rm-no-click-ring", this._container),
          close = RMCore.DomUtil.create("button", "rm-countries-globe-popup-close", pop);
        close.type = "button";
        close.innerHTML = "&times;";
        RMCore.DomUtil.create("div", "", pop).innerHTML = html;
        this._popup = pop;
        if (window.rmSetSpaceFeatureTitle) window.rmSetSpaceFeatureTitle("solar", props.name || props.title || props.ms_name || "");
        try {
          var v = body.v.clone(),
            len = v.length();
          this._group.rotation.x = this._rotX;
          this._group.rotation.y = this._rotY;
          this._group.updateMatrixWorld(true);
          if (this._focusBody) this._focusWorld.copy(this._focusBody.v).applyMatrix4(this._group.matrixWorld);
          this._camera.position.set(this._focusWorld.x, this._focusWorld.y, this._focusWorld.z + this._dist);
          this._camera.lookAt(this._focusWorld);
          this._camera.updateMatrixWorld(true);
          var w = this._container.clientWidth || 1,
            h = this._container.clientHeight || 1,
            vv = body.v.clone();
          vv.applyMatrix4(this._group.matrixWorld);
          vv.project(this._camera);
          x = (0.5 * vv.x + 0.5) * w;
          y = (0.5 * -vv.y + 0.5) * h;
          this._syncUrl(true);
        } catch (e) {}
        this._positionPopup(pop, Number(x) || 0, Number(y) || 0);
        try {
          window.rmUiOnPopupOpen && window.rmUiOnPopupOpen(pop);
        } catch (e) {}
        try {
          window.rmUniversePopupLayout && window.rmUniversePopupLayout(this, pop);
        } catch (e) {}
        try { window.rmSpace3dAddZoom && window.rmSpace3dAddZoom(this, pop, body); } catch (e) {}
        var self = this;
        close.addEventListener("click", function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          self._closePopupToBase();
        });
        pop.addEventListener("pointerdown", function (ev) {
          ev.stopPropagation();
        });
        try {
          var s = typeof rmSpaceFeatureSlug === "function" ? rmSpaceFeatureSlug("solar", props) : slug(props.name || body.name);
          if (s) {
            var path2 = "/solar/" + encodeURIComponent(s),
              sp2 = new URLSearchParams(location.search || "");
            window.RMRouteIdentity.setLayer(sp2,"2",true);
            var qs2 = typeof rmQsWithLb === "function" ? rmQsWithLb(sp2) : sp2.toString(),
              url2 = path2 + (qs2 ? "?" + qs2 : "") + (location.hash || "");
            if (location.pathname === path2) history.replaceState(null, "", url2);
            else history.pushState(null, "", url2);
          }
        } catch (e) {}
      } catch (e) {}
    },
    _restorePopupSoon: function () {
      var self = this;
      setTimeout(function () {
        try {
          if (self._popup || !self._container) return;
          var parts = String(location.pathname || "/").split("/").filter(Boolean);
          if (parts[0] !== "solar" || !parts[1]) return;
          var want = decodeURIComponent(String(parts[1]));
          for (var i = 0; i < self._bodies.length; i++) {
            var props = (self._bodies[i].feature && self._bodies[i].feature.properties) || {};
            var s = typeof rmSpaceFeatureSlug === "function" ? rmSpaceFeatureSlug("solar", props) : slug(props.name || self._bodies[i].name);
            if (s === want) {
              self._setFocusBody(self._bodies[i], false);
              return void self._showFeaturePopup(self._bodies[i], 0, 0);
            }
          }
        } catch (e) {}
      }, 180);
    },
    resetHome: function () {
      this._closePopupToBase();
      this._rotX = HOME_LAT * Math.PI / 180;
      this._rotY = -HOME_LNG * Math.PI / 180;
      this._dist = zToDist(HOME_Z);
      this._focusBody = null;
      this._focusWorld && this._focusWorld.set(0, 0, 0);
      this._syncUrl(true);
    },
    locateIsOn: function () {
      return !!this._locateEl;
    },
    locateClear: function () {
      try {
        this._locateEl && this._locateEl.parentNode && this._locateEl.parentNode.removeChild(this._locateEl);
      } catch (e) {}
      this._locateEl = null;
    },
    locateToggle: function () {
      if (this._locateEl) {
        this.locateClear();
        return false;
      }
      try {
        var el = RMCore.DomUtil.create("div", "rm-stars3d-locate", this._markerLayer);
        el.__rmP3 = [0, 0, 0];
        this._locateEl = el;
        this._projectMarkers();
        return true;
      } catch (e) {
        return false;
      }
    },
  });

  function solarGroupOnMap() {
    try {
      if (String(window.__rmLastBasemapName || "") === "Solar System") return true;
      if (document.body && document.body.classList && document.body.classList.contains("solar")) return true;
      if (/^\/solar(?:\/|$)/.test(String(location.pathname || ""))) return true;
      return !!(window.map && window.__rmGroups && window.__rmGroups.balls && window.map.hasLayer(window.__rmGroups.balls));
    } catch (e) {
      return false;
    }
  }
  function is3DActive() {
    try {
      return !!(window.layer_solar_3d && window.map && window.map.hasLayer(window.layer_solar_3d));
    } catch (e) {
      return false;
    }
  }
  function setBtns() {
    try {
      if (!pillEl) return;
      var on = is3DActive();
      var bm = pillEl.querySelector('[data-view="map"]'),
        bs = pillEl.querySelector('[data-view="sphere"]');
      bm && bm.classList.toggle("is-active", !on);
      bs && bs.classList.toggle("is-active", on);
    } catch (e) {}
  }
  var sizeControl = null;
  function ensureSizeControl() {
    try {
      if (sizeControl || !window.map || !window.RMCore || !RMCore.Control) return;
      var C = RMCore.Control.extend({
        options: { position: "bottomleft" },
        onAdd: function () {
          var d = RMCore.DomUtil.create("div", "mm-control-layers mm-control-layers-expanded rm-subcontrol rm-solar3d-size-control");
          d.innerHTML =
            '<div class="mm-control-layers-list"><div class="rm-solar3d-size-row" style="display:flex;align-items:center;gap:7px;white-space:nowrap;"><span class="rm-lbl" title="Stylized sizes">Size</span><input type="range" min="0" max="100" step="1" class="rm-solar3d-size-slider" style="width:75px;min-width:75px;max-width:75px;flex:0 0 75px;box-sizing:border-box;margin:0;" aria-label="Body sizes: stylized to real scale"><span class="rm-lbl" title="True relative sizes">Real</span></div></div>';
          RMCore.DomEvent.disableClickPropagation(d);
          RMCore.DomEvent.disableScrollPropagation(d);
          var inp = d.querySelector(".rm-solar3d-size-slider");
          inp.value = String(Math.round(100 * getSizeT()));
          inp.addEventListener("input", function () {
            var t = Math.max(0, Math.min(1, Number(this.value) / 100));
            try {
              localStorage.setItem(SIZE_T_KEY, String(t));
            } catch (e) {}
            try {
              window.layer_solar_3d && window.layer_solar_3d._applySizeT(t);
            } catch (e) {}
          });
          return d;
        },
      });
      sizeControl = new C();
      sizeControl.addTo(window.map);
    } catch (e) {}
  }
  function showSizeControl(on) {
    try {
      if (on) ensureSizeControl();
      if (sizeControl && sizeControl._container) sizeControl._container.style.display = on ? "" : "none";
    } catch (e) {}
  }
  // Only the current projection request may attach a scene after async loading.
  var rmEnterEpoch = 0, rmEnterUntil = 0;
  function rmCancel3DEnter() {
    rmEnterEpoch++;
    rmEnterUntil = 0;
  }
  function enter3D() {
    try {
      if (is3DActive() || rmEnterUntil > Date.now()) return;
      var epoch = ++rmEnterEpoch;
      rmEnterUntil = Date.now() + 20000;
      var boot = function () {
        try {
          if (epoch !== rmEnterEpoch) return;
          if (is3DActive() || !solarGroupOnMap() || Date.now() >= rmEnterUntil) { rmCancel3DEnter(); return; }
          if (typeof THREE === "undefined") return;
          rmEnterUntil = 0;
          if (!window.layer_solar_3d) window.layer_solar_3d = new Solar3D();
          if(window.rmMapViewStateIsolation?.cancelPendingProjection)window.rmMapViewStateIsolation.cancelPendingProjection('solar');
          if(window.rmIndependentSpaceViews)rmIndependentSpaceViews.enter('solar',BOOT);
          window.map.addLayer(window.layer_solar_3d);
          try {
            window.layer_solar_3d._syncUrl(true);
          } catch (e) {}
          showSizeControl(true);
          setBtns();
        } catch (e) {}
      };
      var withThree = function () {
        if (typeof THREE !== "undefined") return boot();
        if (typeof window.rmLoadScriptOnce === "function") window.rmLoadScriptOnce(THREE_URL, boot);
      };
      if (typeof window.rmEnsureBasemapData === "function") window.rmEnsureBasemapData("Solar System", withThree);
      else withThree();
    } catch (e) {}
  }
  function exit3D(skipUrl) {
    rmCancel3DEnter();
    try {
      BOOT && (BOOT.v = null);
      showSizeControl(false);
      if (window.layer_solar_3d && window.map && window.map.hasLayer(window.layer_solar_3d)) window.map.removeLayer(window.layer_solar_3d);
      if(!skipUrl&&window.rmMapViewStateIsolation?.cancelPendingProjection)window.rmMapViewStateIsolation.cancelPendingProjection('solar');
      if(window.rmIndependentSpaceViews)rmIndependentSpaceViews.leave('solar',skipUrl);
      if (!skipUrl) {
        var sp = new URLSearchParams(location.search || "");
        window.RMRouteIdentity.setLayer(sp,"2",false);
        var qs = typeof rmQsWithLb === "function" ? rmQsWithLb(sp) : sp.toString();
        history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
      }
      setBtns();
    } catch (e) {}
  }
  try {
    window.rmSolar3DEnter = enter3D;
    window.rmSolar3DExit = exit3D;
  } catch (e) {}

  var pillEl = null;
  var solarDockControl = null;
  function installControl() {
    try {
      if (pillEl || !document.body) return;
      var holder = document.createElement("div");
      holder.className = "rm-stars3d-pill-home rm-solar3d-pill-home";
      holder.style.display = "none";
      document.body.appendChild(holder);
      pillEl = document.createElement("div");
      pillEl.className = "rm-moon-mode rm-moon-projection-mode";
      pillEl.setAttribute("role", "tablist");
      pillEl.setAttribute("aria-label", "Solar System view");
      pillEl.innerHTML =
        '<button type="button" class="rm-moon-mode-btn is-active" data-view="map" title="Map View" aria-label="Map View"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M4.5 6.5l5-1.8 5 1.8 5-1.8v12.8l-5 1.8-5-1.8-5 1.8z"></path><path d="M9.5 4.7v12.8M14.5 6.5v12.8"></path></svg></span></button>' +
        '<button type="button" class="rm-moon-mode-btn" data-view="sphere" title="Sphere View" aria-label="Sphere View"><span class="rm-countries-mode-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="8"></circle><path d="M4 12h16"></path><path d="M12 4c2 2.1 3 4.8 3 8s-1 5.9-3 8"></path><path d="M12 4c-2 2.1-3 4.8-3 8s1 5.9 3 8"></path></svg></span></button>';
      pillEl.addEventListener("click", function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest("button[data-view]") : null;
        if (!b) return;
        ev.preventDefault();
        ev.stopPropagation();
        b.getAttribute("data-view") === "sphere" ? enter3D() : exit3D();
      });
      holder.appendChild(pillEl);
    } catch (e) {}
  }
  function dockPill() {
    try {
      if (!pillEl || !solarGroupOnMap()) return;
      var top = document.querySelector(".mm-top.mm-left");
      if (!top) return;
      var dock = top.querySelector(".rm-projection-docked");
      if (!dock) {
        dock = document.createElement("div");
        dock.className = "mm-control rm-projection-docked";
        dock.setAttribute("aria-label", "Projection view");
        var share = top.querySelector(".rm-share-control");
        if (share && share.parentNode === top) top.insertBefore(dock, share.nextSibling);
        else top.appendChild(dock);
      }
      if (pillEl.parentNode !== dock) {
        pillEl.__rmProjectionHome = { parent: pillEl.parentNode, next: pillEl.nextSibling };
        dock.appendChild(pillEl);
      }
      pillEl.style.display = "";
      dock.style.display = "";
    } catch (e) {}
  }
  function hideSolarDock() {
    try {
      if (solarDockControl && solarDockControl._container) solarDockControl._container.style.display = "none";
      if (pillEl) pillEl.style.display = "none";
    } catch (e) {}
  }
  function ensureHostDock() {
    try {
      if (!solarGroupOnMap() || !window.map || !window.RMCore || !RMCore.Control) return false;
      installControl();
      if (!pillEl) return false;
      var sharedDock = window.__rmEnsureProjectionDock
        ? window.__rmEnsureProjectionDock()
        : document.querySelector(".mm-top.mm-left .rm-projection-docked");
      if (sharedDock) {
        var placeholder = sharedDock.querySelector(".rm-projection-early-placeholder");
        if (placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);
        if (pillEl.parentNode !== sharedDock) {
          pillEl.__rmProjectionHome = { parent: pillEl.parentNode, next: pillEl.nextSibling };
          sharedDock.appendChild(pillEl);
        }
        pillEl.style.display = "";
        sharedDock.style.display = "";
        return true;
      }
      if (solarDockControl) {
        try {
          solarDockControl._container && solarDockControl._container.appendChild(pillEl);
          solarDockControl._container && (solarDockControl._container.style.display = "");
        } catch (e) {}
        return true;
      }
      var C = RMCore.Control.extend({
        options: { position: "topleft" },
        onAdd: function () {
          var dock = RMCore.DomUtil.create("div", "mm-control rm-projection-docked rm-solar-projection-docked");
          try {
            RMCore.DomEvent.disableClickPropagation(dock);
            RMCore.DomEvent.disableScrollPropagation(dock);
          } catch (e) {}
          dock.appendChild(pillEl);
          return dock;
        },
      });
      solarDockControl = new C();
      solarDockControl.addTo(window.map);
      return true;
    } catch (e) {
      return false;
    }
  }
  function syncControl() {
    try {
      if (!solarGroupOnMap()) {
        rmCancel3DEnter();
        if (is3DActive()) exit3D(true);
        hideSolarDock();
        return;
      }
      if (!ensureHostDock()) dockPill();
      setBtns();
    } catch (e) {}
  }
  function dockWhenReady(tries) {
    try {
      tries = tries || 0;
      syncControl();
      var docked = !!(pillEl && pillEl.parentNode && pillEl.parentNode.classList && pillEl.parentNode.classList.contains("rm-projection-docked"));
      if (!docked && tries < 30) setTimeout(function () { dockWhenReady(tries + 1); }, 200);
    } catch (e) {}
  }
  function autoEnterFromUrl() {
    try {
      if (!solarGroupOnMap()) return;
      var v = String(new URLSearchParams(location.search || "").get("v") || "");
      if (!v && BOOT && window.RMRouteIdentity.hasLayer(BOOT.v,"2")) v = "2";
      if (window.RMRouteIdentity.hasLayer(v,"2") && !is3DActive()) enter3D();
    } catch (e) {}
  }
  function patchPopupNav() {
    try {
      if (window.__rmSolar3DNavPatched) return;
      var orig = window.rmSpacePopupNav;
      if (typeof orig !== "function") { retryBounded(patchPopupNav, 400, 60); return; }
      window.__rmSolar3DNavPatched = true;
      window.rmSpacePopupNav = function (space, id, dir) {
        try {
          if (String(space || "").trim().toLowerCase() === "solar" && is3DActive()) {
            var features = typeof json_solar !== "undefined" && json_solar && json_solar.features || (typeof json_planet !== "undefined" && json_planet && json_planet.features) || [];
            var current = String(id || "").trim(), index = -1;
            for (var i = 0; i < features.length; i++) {
              var props = features[i] && features[i].properties || {};
              if (String(props.id || "").trim() === current) { index = i; break; }
            }
            if (index < 0 || !features.length) return;
            var next = (index + (Number(dir) < 0 ? 1 : -1) + features.length) % features.length;
            var nextProps = features[next] && features[next].properties || {};
            if (nextProps.id != null && window.rmOpenAstroDetail) window.rmOpenAstroDetail("solar", nextProps.id,true);
            return;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchZoomHome() {
    try {
      if (window.__rmSolar3DHomePatched) return;
      var orig = window.rmZoomHomeReset;
      if (typeof orig !== "function") { retryBounded(patchZoomHome, 400, 60); return; }
      window.__rmSolar3DHomePatched = true;
      window.rmZoomHomeReset = function () {
        try {
          if (is3DActive()) {
            window.layer_solar_3d.resetHome();
            return true;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function patchLocate() {
    try {
      if (window.__rmSolar3DLocatePatched) return;
      var lc = window.lc;
      if (!lc || typeof lc._onClick !== "function") { retryBounded(patchLocate, 400, 60); return; }
      window.__rmSolar3DLocatePatched = true;
      var orig = lc._onClick.bind(lc);
      lc._onClick = function () {
        try {
          if (is3DActive()) {
            var on = window.layer_solar_3d.locateToggle();
            try {
              on ? lc._setClasses && lc._setClasses("active") : lc._cleanClasses && lc._cleanClasses();
            } catch (e) {}
            return;
          }
        } catch (e) {}
        return orig.apply(this, arguments);
      };
    } catch (e) {}
  }
  function init() {
    try {
      if (!window.map || !window.RMCore) { retryBounded(init, 250, 80); return; }
      installControl();
      patchPopupNav();
      patchZoomHome();
      patchLocate();
      window.map.on("layeradd layerremove baselayerchange", function () {
        setTimeout(function () {
          syncControl();
          autoEnterFromUrl();
        }, 0);
      });
      syncControl();
      autoEnterFromUrl();
      dockWhenReady(0);
    } catch (e) {}
  }
  function bootDockOnly() {
    try {
      installControl();
      dockWhenReady(0);
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bootDockOnly);
  else bootDockOnly();
  try { window.addEventListener("load", bootDockOnly); } catch (e) {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();












