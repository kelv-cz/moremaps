(function () {
  'use strict';

  const id = '53';
  const radians = Math.PI / 180;
  const mercator = lat => Math.asinh(Math.tan(lat * radians)) / radians;
  const latitude = y => Math.atan(Math.sinh(y * radians)) / radians;
  const steps = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 20, 30, 45, 90, 180];
  const czech = document.documentElement.lang === 'cs';
  const earthParallels = [
    [66.562, czech ? 'Severní polární kruh' : 'Arctic Circle'],
    [23.438, czech ? 'Obratník Raka' : 'Tropic of Cancer'],
    [0, czech ? 'Rovník' : 'Equator'],
    [-23.438, czech ? 'Obratník Kozoroha' : 'Tropic of Capricorn'],
    [-66.562, czech ? 'Jižní polární kruh' : 'Antarctic Circle']
  ];
  const meridian = czech ? 'Nultý poledník' : 'Prime Meridian';
  const equator=earthParallels[2];
  const bodies={
    earth:{radius:6378.137,title:czech?'ROZMĚRY ZEMĚ':'EARTH DIMENSIONS',parallels:earthParallels},
    moon:{radius:1738.1,title:czech?'ROZMĚRY MĚSÍCE':'MOON DIMENSIONS',parallels:[equator]},
    mars:{radius:3396.2,title:czech?'ROZMĚRY MARSU':'MARS DIMENSIONS',parallels:[
      [64.81,czech?'Severní polární kruh':'North Polar Circle'],
      [25.19,czech?'Severní obratník':'Northern Tropic'],equator,
      [-25.19,czech?'Jižní obratník':'Southern Tropic'],
      [-64.81,czech?'Jižní polární kruh':'South Polar Circle']]}
  };
  function bodyKind(){
    const path=location.pathname.replace(/^\/cz(?=\/|$)/,'');
    if(/^\/moon(?:\/|$)/.test(path))return 'moon';
    if(/^\/mars(?:\/|$)/.test(path))return 'mars';
    if(/^\/(earth|countries|eez|flags|coats)(?:\/|$)/.test(path)||path==='/')return 'earth';
    return null;
  }
  function globeMode(kind){return kind==='earth'?window.rmEarthGlobeOptions?.isGlobe():new URLSearchParams(location.search).get('g')==='1';}
  let lastSearch;
  let enabled = false;

  function active() {
    if (location.search !== lastSearch) {
      lastSearch = location.search;
      enabled = (new URLSearchParams(lastSearch).get('v') || '').split('-').includes(id);
    }
    return enabled;
  }

  function currentGlobe(){
    const kind=bodyKind(),map=window.map;
    if(!kind||!map||!globeMode(kind))return null;
    const candidates=kind==='earth'?[window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe]:[window['layer_'+kind+'_globe']];
    return candidates.find(g=>g&&map.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
  }
  function currentFlat(){
    const kind=bodyKind(),map=window.map;
    if(!kind||!map||globeMode(kind))return null;
    const scene=window['layer_'+kind+'_2d'];
    return scene&&map.hasLayer(scene)&&scene._container&&scene._flatCenter&&typeof scene._ppu==='function'?scene:null;
  }
  function available(){return !!(currentGlobe()||currentFlat());}

  function toggle() {
    const on = !active();
    const url = new URL(location.href);
    const ids = (url.searchParams.get('v') || '').split('-').filter(value => value && value !== id);
    if (on) ids.push(id);
    if (ids.length) url.searchParams.set('v', ids.join('-'));
    else url.searchParams.delete('v');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    const flat=currentFlat();if(flat){flat._dirty=true;draw(flat);}
    const globe=currentGlobe();if(globe)globe.__rmGlobeTilesDirty=true;
    syncGlobe();
  }

  function degrees(value, positive, negative, precision = 4) {
    const rounded = Number(Math.abs(value).toFixed(precision));
    return rounded + '°' + (rounded ? ' ' + (value > 0 ? positive : negative) : '');
  }

  function draw(scene) {
    const kind=bodyKind(),body=bodies[kind],parallels=body?.parallels||earthParallels;
    let canvas = scene._graticuleCanvas;
    if (!active() || !body || globeMode(kind)) {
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
    const key = [w, h, p, lng, centerY, ratio, scene._earthBase,kind].join('|');
    if (canvas._drawKey === key) return;
    canvas._drawKey = key;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const x = lon => w / 2 + (lon - lng) * p;
    const y = lat => h / 2 + (-mercator(lat) - centerY) * p;
    // Restrict the grid to the canonical Mercator world.
    const west = lng - w / (2 * p), east = lng + w / (2 * p);
    const left = Math.max(-180, west);
    const right = Math.min(180, east);
    if (left >= right) return;
    const xMin = Math.max(0, x(left)), xMax = Math.min(w, x(right));
    const top = Math.max(0, y(85.05112878)), bottom = Math.min(h, y(-85.05112878));
    if (top >= bottom) return;
    const step = steps.find(value => value * p >= (w < 600 ? 62 : 70)) || 180;
    const labelY = Math.max(w < 600 ? 120 : 68, top + 13);
    const labelX = Math.min(w - 26, xMax - 30);
    ctx.save();ctx.beginPath();ctx.rect(xMin,top,xMax-xMin,bottom-top);ctx.clip();
    const dark = kind!=='earth'||['blank', 'photo', 'dark', 'night', 'rail'].includes(scene._earthBase);
    const lunar=kind==='moon';
    const ink = lunar ? '#e8c88d' : dark ? '#e5f5ff' : '#173951';
    const halo = lunar ? '#30271c' : dark ? '#071a2b' : '#fff';
    const major = lunar ? '#ffda8b' : dark ? '#bceaff' : '#11577a';

    function line(x1, y1, x2, y2, special = false, dashed = false) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      if(kind!=='earth'){
        ctx.setLineDash(dashed?[7,5]:[]);
        ctx.strokeStyle=lunar?'#282219':'#101d28';ctx.globalAlpha=special?.8:.55;ctx.lineWidth=special?3:2;
        ctx.stroke();
      }
      ctx.strokeStyle = special ? major : ink;
      ctx.globalAlpha = special ? (lunar?.93:.85) : lunar ? .76 : kind==='earth'?0.29:.60;
      ctx.lineWidth = special ? 1.4 : 1;
      ctx.setLineDash(dashed ? [7, 5] : []);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    function label(value, px, py, special = false) {
      ctx.font = (special ? '600 12px' : '11px') + ' system-ui, sans-serif';
      const width = ctx.measureText(value).width;
      const margin=special?9:4;
      if(py<top+10||py>bottom-10||px<xMin+width/2+margin||px>xMax-width/2-margin)return;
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
    // The antimeridian labels must sit inside the canonical world clip.
    if (kind === 'earth' && labelY < bottom) {
      ctx.font = '11px system-ui, sans-serif';
      const inset = ctx.measureText('180°').width / 2 + 6;
      if (west <= -180) label('180°', x(-180) + inset, labelY);
      if (east >= 180) label('180°', x(180) - inset, labelY);
    }
    const north = latitude(-centerY + h / (2 * p));
    const south = latitude(-centerY - h / (2 * p));
    for (let index = Math.ceil(south / step); index <= Math.floor(north / step); index++) {
      const lat = index * step;
      if (Math.abs(lat) > 85.051129 || parallels.some(([special]) => Math.abs(y(lat) - y(special)) < 14)) continue;
      line(xMin, y(lat), xMax, y(lat));
      if (Math.abs(y(lat) - labelY) > 16) label(degrees(lat, 'N', 'S'), labelX, y(lat));
    }

    if(left<=0&&right>=0){
      line(x(0),top,x(0),bottom,true);
      const caption=meridian+' · 0°';
      ctx.font='600 12px system-ui, sans-serif';
      const margin=ctx.measureText(caption).width/2+9;
      label(caption,Math.max(xMin+margin,Math.min(xMax-margin,x(0))),Math.min(bottom-12,labelY+23),true);
    }
    parallels.forEach(([lat, name]) => {
      const py = y(lat);
      if (py < top || py > bottom) return;
      line(xMin, py, xMax, py, true, lat !== 0);
      const caption=name+' · '+degrees(lat,'N','S',2);
      ctx.font='600 12px system-ui, sans-serif';
      const margin=ctx.measureText(caption).width/2+9;
      label(caption,Math.max(xMin+margin,Math.min(xMax-margin,xMin+(xMax-xMin)*(w<600?.38:.23))),py,true);
    });
    ctx.restore();
  }


  // Project geographic curves and the polar axis using the actual
  // globe camera. Analytic occlusion is necessary because some Earth base meshes
  // deliberately do not write to the WebGL depth buffer.
  let globeCanvas = null;
  let globeOwner = null;
  let globeKey = '';
  let earthFacts = null;
  // Reuse geographic samples across frames; rotation only changes projection.
  const curveCache = new Map();

  function drawGlobe(layer) {
    const kind=bodyKind(),parallels=bodies[kind].parallels;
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
    // Matrices come from the just-rendered WebGL frame. Never advance them
    // independently of the visible globe.
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const key = [w,h,ratio,layer._baseKey,layer._emptyBaseVisible,
      ...group.matrixWorld.elements,...camera.matrixWorld.elements,...camera.projectionMatrix.elements].join('|');
    if (key === globeKey) return;
    globeKey = key;
    const pw=Math.round(w*ratio),ph=Math.round(h*ratio);
    if(globeCanvas.width!==pw)globeCanvas.width=pw;
    if(globeCanvas.height!==ph)globeCanvas.height=ph;
    const ctx = globeCanvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    ctx.clearRect(0,0,w,h);
    const cam = group.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
    const distance = cam.length();
    // _emptyBaseVisible controls country overlays, not the basemap brightness.
    const dark = kind!=='earth'||['blank','photo','dark','night','rail'].includes(layer._baseKey);
    const colors = kind==='moon' ? {
      minor:'#e8c88d', major:'#e8c88d', equator:'#ffda8b', prime:'#ffda8b',
      special:'#ffda8b', text:'#fff1d2', plate:'rgba(48,39,28,.94)', edge:'rgba(255,218,139,.55)',
      axis:'rgba(255,218,139,.35)'
    } : dark ? {
      minor:'#d0e8f4', major:'#b8e3f7', equator:'#91e7ff', prime:'#91e7ff',
      special:'#b9e8ff', text:'#eaf8ff', plate:'rgba(7,26,43,.86)', edge:'rgba(165,218,244,.48)',
      axis:'rgba(154,220,246,.32)'
    } : {
      minor:'#345266', major:'#22546d', equator:'#075477', prime:'#075477',
      special:'#185b79', text:'#173d53', plate:'rgba(248,252,253,.91)', edge:'rgba(53,109,137,.40)',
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
    const m=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld).elements;
    function project(point) {
      const {x,y,z}=point;
      const inv=1/(m[3]*x+m[7]*y+m[11]*z+m[15]);
      return {x:((m[0]*x+m[4]*y+m[8]*z+m[12])*inv+1)*w/2,
        y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])*inv)*h/2,
        z:(m[2]*x+m[6]*y+m[10]*z+m[14])*inv};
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
      // Opposite-luminance casing preserves the grid over oceans, ice,
      // borders, satellite imagery and thematic maps without heavy lines.
      const major=width>1.1;
      ctx.save();
      ctx.lineJoin='round';ctx.lineCap='butt';
      ctx.setLineDash(dashed ? [5,4] : []);
      ctx.strokeStyle=kind==='moon'?'#282219':dark?'#061522':'#ffffff';
      ctx.globalAlpha=major?.78:.48;
      ctx.lineWidth=width+(major?1.7:1.15);ctx.stroke();
      ctx.strokeStyle=color;ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.stroke();
      ctx.restore();
    }
    function samples(type,value){
      const key=(layer._baseGlobeMaterial?'country':'planet')+'|'+type+'|'+value;
      let points=curveCache.get(key);
      if(!points){
        points=type==='p'?Array.from({length:361},(_,i)=>position(i-180,value)):
          Array.from({length:181},(_,i)=>position(value,i-90));
        curveCache.set(key,points);
      }
      return points;
    }
    const parallel=lat=>samples('p',lat);
    const longitude=lon=>samples('m',lon);
    const step = distance < 1.12 ? 2 : distance < 1.5 ? 5 : distance < 2.2 ? 10 : 15;
    // At very close zoom, avoid producing a dense global set of lines.
    const spacing = Math.max(5,step);
    const centerLat = Math.asin(Math.max(-1,Math.min(1,cam.y/distance)))/radians;
    const centerLon = (layer._baseGlobeMaterial ? Math.atan2(-cam.z,cam.x) : Math.atan2(cam.x,cam.z))/radians;
    const angularReach = Math.acos(Math.min(1,1/distance))/radians;
    const gridMeridians=[], gridParallels=[];
    for(let lon=-180;lon<180;lon+=spacing) {
      if(lon===0)continue;
      if(Math.abs(centerLat)<65 && Math.abs(((lon-centerLon+540)%360)-180)>Math.min(180,angularReach/Math.max(.25,Math.cos(centerLat*radians))+spacing*2))continue;
      curve(longitude(lon),colors.minor,kind==='moon'?.76:dark?.53:.57,.9,false);
      gridMeridians.push(lon);
    }
    for(let lat=-90+spacing;lat<90;lat+=spacing) {
      if(lat===0||Math.abs(lat-centerLat)>angularReach+spacing)continue;
      if(parallels.some(([v])=>Math.abs(v-lat)<spacing*.17))continue;
      curve(parallel(lat),colors.minor,kind==='moon'?.76:dark?.53:.57,.9,false);
      gridParallels.push(lat);
    }
    curve(longitude(0),colors.prime,.92,1.7,false);
    parallels.forEach(([lat])=>curve(parallel(lat),lat===0?colors.equator:colors.special,.92,lat===0?1.7:1.35,lat!==0));

    // A restrained cartographic axis: a fine constant-width line, fading
    // towards its tip. Only the portions not occulted by Earth are drawn.
    function drawAxis(sign) {
      const points=[];
      for(let i=0;i<=60;i++){
        const point=new THREE.Vector3(0,sign*(1+i*.24/60),0);
        if(visible(point)) {
          const p=project(point);
          if(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.z>=-1&&p.z<=1)points.push(p);
        }
      }
      if(points.length<2)return null;
      const a=points[0], b=points[points.length-1];
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(!Number.isFinite(len)||len<4)return null;
      const tint=kind==='moon'?'255,218,139':dark?'187,230,248':'37,97,128';
      const gradient=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
      gradient.addColorStop(0,'rgba('+tint+',.90)');
      gradient.addColorStop(.7,'rgba('+tint+',.85)');
      gradient.addColorStop(1,'rgba('+tint+',.28)');
      ctx.save();
      ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
      ctx.strokeStyle=dark?'rgba(5,20,34,.55)':'rgba(255,255,255,.62)';
      ctx.lineWidth=2.8;ctx.lineCap='round';ctx.stroke();
      ctx.strokeStyle=gradient;ctx.lineWidth=1.35;ctx.stroke();
      ctx.restore();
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
    const ordered=parallels.slice().sort((a,b)=>Math.abs(a[0])-Math.abs(b[0]));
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

    // Traditional globe annotation: longitude is read along the equator,
    // latitude along the prime meridian (or one visible reference meridian
    // when Greenwich is on the far side). Never move longitude to the poles.
    ctx.save();
    ctx.font='500 10px system-ui,sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineJoin='round';
    function degreeLabel(value,point,dx=0,dy=0) {
      if(!front(point))return false;
      const p=project(point);
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.z< -1||p.z>1)return false;
      p.x+=dx;p.y+=dy;
      const ww=ctx.measureText(value).width+8,hh=15;
      const box={x:p.x-ww/2,y:p.y-hh/2,w:ww,h:hh};
      if(box.x<10||box.x+ww>w-10||box.y<65||box.y+hh>h-44||
        occupied.some(b=>box.x<b.x+b.w+7&&box.x+ww+7>b.x&&box.y<b.y+b.h+7&&box.y+hh+7>b.y))return false;
      occupied.push(box);
      ctx.strokeStyle=kind==='moon'?'rgba(48,39,28,.95)':dark?'rgba(7,26,43,.90)':'rgba(255,255,255,.94)';
      ctx.lineWidth=3.1;ctx.strokeText(value,p.x,p.y);
      ctx.fillStyle=colors.text;ctx.fillText(value,p.x,p.y);return true;
    }
    const wrapAngle=v=>((v+180)%360+360)%360-180;
    const maxLabels=w<600?8:20;
    let count=0;
    const meridianOrder=gridMeridians.slice().sort((a,b)=>Math.abs(wrapAngle(a-centerLon))-Math.abs(wrapAngle(b-centerLon)));
    // Label the actual equator crossings, with a small gap below the line.
    for(const lon of meridianOrder){
      if(count>=Math.ceil(maxLabels*.6))break;
      const value=Math.abs(lon)===180?'180°':degrees(lon,'E','W',2);
      const point=position(lon,0);
      if(degreeLabel(value,point,0,10)||degreeLabel(value,point,0,-10))count++;
    }
    // Choose one common meridian for the latitude scale. Prefer Greenwich
    // when enough intersections are visible; otherwise use the central grid line.
    const latOrder=gridParallels.slice().sort((a,b)=>Math.abs(a-centerLat)-Math.abs(b-centerLat));
    function inView(point){
      if(!front(point))return false;
      const p=project(point);
      return p.z>=-1&&p.z<=1&&p.x>30&&p.x<w-30&&p.y>65&&p.y<h-44;
    }
    const zeroCount=latOrder.filter(lat=>inView(position(0,lat))).length;
    const reference=zeroCount>=Math.min(2,latOrder.length)&&zeroCount>0?0:Math.round(centerLon/spacing)*spacing;
    for(const lat of latOrder){
      if(count>=maxLabels)break;
      const value=degrees(lat,'N','S',2),point=position(reference,lat);
      const dx=ctx.measureText(value).width/2+5;
      if(degreeLabel(value,point,dx,0)||degreeLabel(value,point,-dx,0))count++;
    }
    ctx.restore();
  }

  function syncEarthFacts(layer) {
    if (!layer) { earthFacts?.remove(); earthFacts=null; return; }
    const kind=bodyKind(),body=bodies[kind];
    if(!body)return;
    if (!earthFacts || !earthFacts.isConnected || earthFacts.parentNode!==layer._container || earthFacts.dataset.body!==kind) {
      earthFacts?.remove();
      earthFacts=document.createElement('aside');
      earthFacts.className='rm-earth-graticule-facts';
      earthFacts.dataset.body=kind;
      earthFacts.setAttribute('aria-label',body.title);
      earthFacts.style.cssText='position:absolute;right:12px;bottom:68px;z-index:6;pointer-events:none;box-sizing:border-box;width:190px;padding:10px 12px;color:#e5f1f8;background:#091d2c;border:1px solid rgba(161,208,233,.34);border-radius:8px;font:11px/1.45 system-ui,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.14)';
      const title=document.createElement('div');
      title.textContent=body.title;
      title.style.cssText='font-size:10px;font-weight:650;letter-spacing:1.2px;color:#a8d7e9;margin-bottom:6px';
      earthFacts.appendChild(title);
      const format=n=>Math.round(n).toLocaleString(czech?'cs-CZ':'en-US')+' km';
      const names=czech?['r · Poloměr','⌀ · Průměr','C · Obvod']:['r · Radius','⌀ · Diameter','C · Equator'];
      const rows=names.map((name,i)=>[name,format([body.radius,2*body.radius,2*Math.PI*body.radius][i])]);
      for(const [name,value] of rows){
        const row=document.createElement('div');
        row.style.cssText='display:flex;justify-content:space-between;align-items:baseline;gap:7px;white-space:nowrap;margin-top:3px';
        const k=document.createElement('span'),v=document.createElement('span');
        k.textContent=name;k.style.color='#c0d3de';
        v.textContent=value;v.style.cssText='font-weight:600;font-variant-numeric:tabular-nums';
        row.append(k,v);earthFacts.appendChild(row);
      }
      layer._container.appendChild(earthFacts);
    }
    const narrow=layer._container.clientWidth<600;
    earthFacts.style.width=narrow?'158px':'178px';
    earthFacts.style.right=narrow?'8px':'12px';
    earthFacts.style.bottom=narrow?'56px':'68px';
    earthFacts.style.padding=narrow?'7px 8px':'10px 12px';
    earthFacts.style.fontSize=narrow?'10px':'11px';
    // Avoid the docked feature panel and respect the map's hide-UI switch.
    const hidden=document.body.classList.contains('rm-ui-hidden')||!!(layer._popup&&layer._popup.isConnected&&layer._popup.getBoundingClientRect().width>0);
    earthFacts.hidden=hidden;
  }

  let lastPlanetFlat=null;
  function syncGlobe(){
    const kind=bodyKind(),on=active();
    const layer=on?currentGlobe():null;
    const flat=on&&(kind==='moon'||kind==='mars')?currentFlat():null;
    if(lastPlanetFlat&&lastPlanetFlat!==flat){
      lastPlanetFlat._graticuleCanvas?.remove();
      lastPlanetFlat._graticuleCanvas=null;
    }
    lastPlanetFlat=flat;
    if(flat)draw(flat);
    syncEarthFacts(layer);
    if (!layer) {
      if (globeCanvas) globeCanvas.remove();
      globeCanvas=null;globeOwner=null;globeKey='';
      return;
    }
    // Only bootstrap an idle globe when enabling the grid. Subsequent frames
    // are drawn synchronously by the actual WebGL renderers below.
    if (window.THREE && globeOwner!==layer) drawGlobe(layer);
  }

  function afterGlobeRender(layer){
    if(!active()||!window.THREE||currentGlobe()!==layer)return;
    try{drawGlobe(layer);}catch(error){
      if(!afterGlobeRender.warned){afterGlobeRender.warned=true;console.warn('Globe graticule:',error);}
    }
  }

  // RAF only manages visibility, the dimensions panel and flat planet grids.
  // The 3D overlay is painted in the same frame as the globe itself.
  function globeFrame() {
    requestAnimationFrame(globeFrame);
    if(document.hidden||(!active()&&!globeCanvas&&!earthFacts&&!lastPlanetFlat))return;
    try { syncGlobe(); } catch (error) {
      if (!globeFrame.warned) { globeFrame.warned=true; console.warn('Earth graticule:',error); }
    }
  }
  requestAnimationFrame(globeFrame);

  window.rmEarthGraticule = {active, available, toggle, draw, afterGlobeRender};
})();

