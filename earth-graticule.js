(function () {
  'use strict';

  const id = '53';
  const radians = Math.PI / 180;
  const mercator = lat => Math.asinh(Math.tan(lat * radians)) / radians;
  const latitude = y => Math.atan(Math.sinh(y * radians)) / radians;
  const steps = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 20, 30, 45, 90, 180];
  const czech = document.documentElement.lang === 'cs';
  const parallels = [
    [66.562, czech ? 'Severní polární kruh' : 'Arctic Circle'],
    [23.438, czech ? 'Obratník Raka' : 'Tropic of Cancer'],
    [0, czech ? 'Rovník' : 'Equator'],
    [-23.438, czech ? 'Obratník Kozoroha' : 'Tropic of Capricorn'],
    [-66.562, czech ? 'Jižní polární kruh' : 'Antarctic Circle']
  ];
  const meridian = czech ? 'Nultý poledník' : 'Prime Meridian';
  let lastSearch;
  let enabled = false;

  function active() {
    if (location.search !== lastSearch) {
      lastSearch = location.search;
      enabled = (new URLSearchParams(lastSearch).get('v') || '').split('-').includes(id);
    }
    return enabled;
  }

  function currentGlobe() {
    if (!window.rmEarthGlobeOptions?.isGlobe()) return null;
    const map = window.map;
    return [window.layer_countries_globe, window.layer_eez_globe, window.layer_earth_globe]
      .find(g => g && map?.hasLayer(g) && g._container && g._camera && g._group) || null;
  }

  function available() {
    const map = window.map;
    return !!currentGlobe() || !!(map && window.layer_earth_2d && map.hasLayer(window.layer_earth_2d) &&
      !window.rmEarthGlobeOptions?.isGlobe());
  }

  function toggle() {
    const on = !active();
    const url = new URL(location.href);
    const ids = (url.searchParams.get('v') || '').split('-').filter(value => value && value !== id);
    if (on) ids.push(id);
    if (ids.length) url.searchParams.set('v', ids.join('-'));
    else url.searchParams.delete('v');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }

  function degrees(value, positive, negative, precision = 4) {
    const rounded = Number(Math.abs(value).toFixed(precision));
    return rounded + '°' + (rounded ? ' ' + (value > 0 ? positive : negative) : '');
  }

  function draw(scene) {
    let canvas = scene._graticuleCanvas;
    if (!active() || window.rmEarthGlobeOptions?.isGlobe()) {
      if (canvas) canvas.style.display = "none";
      return;
    }
    if (!canvas || canvas.parentNode !== scene._container) {
      canvas = scene._graticuleCanvas = document.createElement('canvas');
      canvas.className = 'rm-earth-graticule';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
      scene._container.appendChild(canvas);
    }
    canvas.style.display = "";
    const w = canvas.clientWidth, h = canvas.clientHeight, p = scene._ppu();
    if (!w || !h || !p) return;
    const {x: lng, z: centerY} = scene._flatCenter;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const key = [w, h, p, lng, centerY, ratio, scene._earthBase].join('|');
    if (canvas._drawKey === key) return;
    canvas._drawKey = key;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const x = lon => w / 2 + (lon - lng) * p;
    const y = lat => h / 2 + (-mercator(lat) - centerY) * p;
    const blank = scene._earthBase === 'blank';
    const west = lng - w / (2 * p), east = lng + w / (2 * p);
    const left = blank ? Math.max(-180, west) : west;
    const right = blank ? Math.min(180, east) : east;
    if (left >= right) return;
    const xMin = Math.max(0, x(left)), xMax = Math.min(w, x(right));
    const top = Math.max(0, y(85.05112878)), bottom = Math.min(h, y(-85.05112878));
    if (top >= bottom) return;
    const step = steps.find(value => value * p >= (w < 600 ? 62 : 70)) || 180;
    const labelY = Math.max(w < 600 ? 120 : 68, top + 13);
    const labelX = Math.min(w - 26, xMax - 30);
    const dark = ['blank', 'photo', 'dark', 'night', 'rail'].includes(scene._earthBase);
    const ink = dark ? '#e5f5ff' : '#173951';
    const halo = dark ? '#071a2b' : '#fff';
    const major = dark ? '#bceaff' : '#11577a';

    function line(x1, y1, x2, y2, special = false, dashed = false) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = special ? major : ink;
      ctx.globalAlpha = special ? 0.85 : 0.29;
      ctx.lineWidth = special ? 1.4 : 1;
      ctx.setLineDash(dashed ? [7, 5] : []);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function label(value, px, py, special = false) {
      ctx.font = (special ? '600 12px' : '11px') + ' system-ui, sans-serif';
      const width = ctx.measureText(value).width;
      if (py < 12 || py > h - 12 || px < width / 2 + 8 || px > w - width / 2 - 8) return;
      if (special) {
        ctx.beginPath();
        ctx.roundRect(px - width / 2 - 7, py - 10, width + 14, 20, 10);
        ctx.fillStyle = halo;
        ctx.fill();
      }
      ctx.fillStyle = special ? major : ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = halo;
      ctx.lineWidth = 3;
      ctx.strokeText(value, px, py);
      ctx.fillText(value, px, py);
    }

    for (let index = Math.ceil(left / step); index <= Math.floor(right / step); index++) {
      const lon = index * step;
      const wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
      if (Math.abs(wrapped) < 1e-8) continue;
      line(x(lon), top, x(lon), bottom);
      if (labelY < bottom) label(Math.abs(wrapped) === 180 ? '180°' : degrees(wrapped, 'E', 'W'), x(lon), labelY);
    }
    const north = latitude(-centerY + h / (2 * p));
    const south = latitude(-centerY - h / (2 * p));
    for (let index = Math.ceil(south / step); index <= Math.floor(north / step); index++) {
      const lat = index * step;
      if (Math.abs(lat) > 85.051129 || parallels.some(([special]) => Math.abs(y(lat) - y(special)) < 14)) continue;
      line(xMin, y(lat), xMax, y(lat));
      if (Math.abs(y(lat) - labelY) > 16) label(degrees(lat, 'N', 'S'), labelX, y(lat));
    }

    for (let lon = Math.ceil(left / 360) * 360; lon <= right; lon += 360) {
      line(x(lon), top, x(lon), bottom, true);
      label(meridian + ' · 0°', Math.max(67, Math.min(w - 67, x(lon))), Math.min(bottom - 12, labelY + 23), true);
    }
    parallels.forEach(([lat, name]) => {
      const py = y(lat);
      if (py < top || py > bottom) return;
      line(xMin, py, xMax, py, true, lat !== 0);
      label(name + ' · ' + degrees(lat, 'N', 'S', 2), xMin + (xMax - xMin) * (w < 600 ? 0.38 : 0.23), py, true);
    });
  }


  // Project geographic curves and the translucent polar cylinder using the actual
  // globe camera. Analytic occlusion is necessary because some Earth base meshes
  // deliberately do not write to the WebGL depth buffer.
  let globeCanvas = null;
  let globeOwner = null;
  let globeKey = '';

  function drawGlobe(layer) {
    if (globeOwner !== layer || !globeCanvas || !globeCanvas.isConnected) {
      globeCanvas?.remove();
      globeOwner = layer;
      globeCanvas = document.createElement('canvas');
      globeCanvas.className = 'rm-earth-graticule-globe';
      globeCanvas.setAttribute('aria-hidden', 'true');
      globeCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none';
      layer._container.appendChild(globeCanvas);
      globeKey = '';
    }
    const w = globeCanvas.clientWidth, h = globeCanvas.clientHeight;
    if (!w || !h) return;
    const camera = layer._camera, group = layer._group;
    camera.updateMatrixWorld(true);
    group.updateMatrixWorld(true);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const key = [w,h,ratio,layer._baseKey,layer._emptyBaseVisible,
      ...group.matrixWorld.elements,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join('|');
    if (key === globeKey) return;
    globeKey = key;
    globeCanvas.width = Math.round(w * ratio);
    globeCanvas.height = Math.round(h * ratio);
    const ctx = globeCanvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const cam = group.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
    const distance = cam.length();
    const dark = ['blank','photo','dark','night','rail'].includes(layer._baseKey) || layer._emptyBaseVisible;
    const colors = dark ? {
      minor:'#a6cde3', major:'#b8e3f7', equator:'#f0d285', prime:'#8ce4ff',
      special:'#b9e8ff', text:'#eaf8ff', plate:'rgba(7,26,43,.86)', edge:'rgba(165,218,244,.48)',
      axis:'rgba(154,220,246,.32)'
    } : {
      minor:'#244d65', major:'#22546d', equator:'#a66a13', prime:'#087c9d',
      special:'#236e91', text:'#173d53', plate:'rgba(248,252,253,.91)', edge:'rgba(53,109,137,.40)',
      axis:'rgba(112,191,222,.38)'
    };
    const position = (lon,lat) => {
      const a = lon*radians, b = lat*radians, c = Math.cos(b);
      // Countries/EEZ and the older standalone Earth globe use different
      // longitude origins (see world.js _labelVector and _syncUrl).
      return layer._baseGlobeMaterial
        ? new THREE.Vector3(Math.cos(a)*c,Math.sin(b),-Math.sin(a)*c)
        : new THREE.Vector3(Math.sin(a)*c,Math.sin(b),Math.cos(a)*c);
    };
    function project(point) {
      const p = point.clone().applyMatrix4(group.matrixWorld).project(camera);
      return {x:(p.x+1)*w/2,y:(1-p.y)*h/2,z:p.z};
    }
    function visible(point) {
      const ray = point.clone().sub(cam);
      const length2 = ray.lengthSq();
      if (!length2) return false;
      const t = -cam.dot(ray)/length2;
      if (t <= 0 || t >= 1) return true;
      return cam.clone().addScaledVector(ray,t).lengthSq() >= 0.99995;
    }
    function front(point) { return cam.dot(point) >= 1.00001; }
    function curve(points,color,alpha,width,dashed) {
      ctx.beginPath();
      let pen = false;
      for (const point of points) {
        if (!front(point)) { pen = false; continue; }
        const p = project(point);
        if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.z < -1 || p.z > 1) { pen=false; continue; }
        if (pen) ctx.lineTo(p.x,p.y); else ctx.moveTo(p.x,p.y);
        pen = true;
      }
      ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=width;
      ctx.setLineDash(dashed ? [5,4] : []);ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
    }
    const parallel = lat => Array.from({length:361},(_,i)=>position(i-180,lat));
    const longitude = lon => Array.from({length:181},(_,i)=>position(lon,i-90));
    const step = distance < 1.12 ? 2 : distance < 1.5 ? 5 : distance < 2.2 ? 10 : 15;
    // At very close zoom, avoid producing a dense global set of lines.
    const spacing = Math.max(5,step);
    const centerLat = Math.asin(Math.max(-1,Math.min(1,cam.y/distance)))/radians;
    const centerLon = (layer._baseGlobeMaterial ? Math.atan2(-cam.z,cam.x) : Math.atan2(cam.x,cam.z))/radians;
    const angularReach = Math.acos(Math.min(1,1/distance))/radians;
    for(let lon=-180;lon<180;lon+=spacing) {
      if(lon===0)continue;
      if(Math.abs(centerLat)<65 && Math.abs(((lon-centerLon+540)%360)-180)>Math.min(180,angularReach/Math.max(.25,Math.cos(centerLat*radians))+spacing*2))continue;
      curve(longitude(lon),colors.minor,dark?.30:.23,.85,false);
    }
    for(let lat=-90+spacing;lat<90;lat+=spacing) {
      if(lat===0||Math.abs(lat-centerLat)>angularReach+spacing)continue;
      if(parallels.some(([v])=>Math.abs(v-lat)<spacing*.17))continue;
      curve(parallel(lat),colors.minor,dark?.30:.23,.85,false);
    }
    curve(longitude(0),colors.prime,.91,1.7,false);
    parallels.forEach(([lat])=>curve(parallel(lat),lat===0?colors.equator:colors.special,.92,lat===0?1.9:1.35,lat!==0));

    // The axis is a straight, glass-like cylinder, without decorative balls or
    // metallic caps. Its interior is hidden by the planet; exposed sections
    // are shortened/hidden automatically by perspective and occultation.
    function drawAxis(sign) {
      const end=1.30, radius=.021, points=[];
      for(let i=0;i<=60;i++){
        const point=new THREE.Vector3(0,sign*(1+i*(end-1)/60),0);
        if(visible(point))points.push({p:project(point),point});
      }
      if(points.length<2)return null;
      const a=points[0].p,b=points[points.length-1].p;
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(!Number.isFinite(len)||len<4||a.z< -1||b.z>1)return null;
      const nx=-dy/len,ny=dx/len;
      const focal=h/(2*Math.tan(camera.fov*radians/2));
      const size=point=>Math.max(1.7,Math.min(11,radius*focal/Math.max(.05,point.distanceTo(cam))));
      const ra=size(points[0].point),rb=size(points[points.length-1].point);
      const grad=ctx.createLinearGradient(a.x-nx*ra,a.y-ny*ra,a.x+nx*ra,a.y+ny*ra);
      grad.addColorStop(0,dark?'rgba(181,231,249,.72)':'rgba(55,128,165,.65)');
      grad.addColorStop(.21,colors.axis);
      grad.addColorStop(.52,dark?'rgba(231,251,255,.18)':'rgba(236,251,255,.26)');
      grad.addColorStop(.83,colors.axis);
      grad.addColorStop(1,dark?'rgba(201,239,253,.76)':'rgba(55,128,165,.65)');
      ctx.beginPath();ctx.moveTo(a.x+nx*ra,a.y+ny*ra);ctx.lineTo(b.x+nx*rb,b.y+ny*rb);
      ctx.lineTo(b.x-nx*rb,b.y-ny*rb);ctx.lineTo(a.x-nx*ra,a.y-ny*ra);ctx.closePath();
      ctx.fillStyle=grad;ctx.fill();ctx.strokeStyle=colors.edge;ctx.lineWidth=.8;ctx.stroke();
      ctx.save();ctx.translate(b.x,b.y);ctx.rotate(Math.atan2(ny,nx));
      ctx.beginPath();ctx.ellipse(0,0,rb,Math.max(1,rb*.28),0,0,Math.PI*2);
      ctx.fillStyle=colors.axis;ctx.fill();ctx.stroke();ctx.restore();
      return {x:b.x+dx/len*13,y:b.y+dy/len*13};
    }
    const north=drawAxis(1),south=drawAxis(-1);

    // Label each visible special parallel once; dynamically pick a front-facing
    // anchor rather than fixing all captions to one longitude.
    const occupied=[];
    ctx.font='600 11px system-ui,sans-serif';
    function label(value,p,color) {
      if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))return false;
      const ww=ctx.measureText(value).width+14, hh=18;
      const box={x:p.x-ww/2,y:p.y-hh/2,w:ww,h:hh};
      if(box.x<6||box.x+ww>w-6||box.y<48||box.y+hh>h-34||
        occupied.some(b=>box.x<b.x+b.w+5&&box.x+ww+5>b.x&&box.y<b.y+b.h+4&&box.y+hh+4>b.y))return false;
      occupied.push(box);ctx.beginPath();ctx.roundRect(box.x,box.y,ww,hh,7);
      ctx.fillStyle=colors.plate;ctx.fill();ctx.strokeStyle=colors.edge;ctx.lineWidth=.75;ctx.stroke();
      ctx.fillStyle=color||colors.text;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(value,p.x,p.y);return true;
    }
    label(czech?'Severní pól':'North Pole',north,colors.text);
    label(czech?'Jižní pól':'South Pole',south,colors.text);
    const ordered=[parallels[2],parallels[1],parallels[3],parallels[0],parallels[4]];
    for(const [lat,name] of ordered){
      const text=name+' · '+degrees(lat,'N','S',2);
      for(const offset of [-23,23,-8,8,0,-38,38]){
        const v=position(centerLon+offset,lat);
        if(front(v)&&label(text,project(v),lat===0?colors.equator:colors.text))break;
      }
    }
    for(const offset of [28,42,12,-16,0]){
      const v=position(0,Math.max(-80,Math.min(80,centerLat+offset)));
      if(front(v)&&label(meridian+' · 0°',project(v),colors.text))break;
    }
  }

  function syncGlobe() {
    const layer = active() ? currentGlobe() : null;
    if (!layer) {
      if (globeCanvas) globeCanvas.remove();
      globeCanvas=null;globeOwner=null;globeKey='';
      return;
    }
    if (window.THREE) drawGlobe(layer);
  }

  // The overlay follows the current camera even when the globe renderer idles.
  // Cache unchanged frames and do no geometry work when the layer is off.
  function globeFrame() {
    requestAnimationFrame(globeFrame);
    try { syncGlobe(); } catch (error) {
      if (!globeFrame.warned) { globeFrame.warned=true; console.warn('Earth graticule:',error); }
    }
  }
  requestAnimationFrame(globeFrame);

  window.rmEarthGraticule = {active, available, toggle, draw};
})();

