(function () {
  'use strict';

  const id = '53';
  const radians = Math.PI / 180;
  const mercator = lat => Math.asinh(Math.tan(lat * radians)) / radians;
  const latitude = y => Math.atan(Math.sinh(y * radians)) / radians;
  const steps = [0.0001, 0.0002, 0.0005, 0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 20, 30, 45, 90, 180];
  const czech = /^cs(?:-|$)/i.test(document.documentElement.lang) || /^\/cz(?:\/|$)/.test(location.pathname);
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
    window.rmMapViewStateIsolation?.setPendingLayer?.(bodyKind(),id,on);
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
    drawSeasonGuides(scene,false);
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
    const projection=kind==='earth'?scene._earthProjection:null,view=projection?.view();
    const key = [w, h, p, lng, centerY, ratio, scene._earthBase,kind,projection?.revision].join('|');
    if (canvas._drawKey === key) return;
    canvas._drawKey = key;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    const dark = kind!=='earth'||['blank', 'photo', 'dark', 'night', 'rail'].includes(scene._earthBase);
    const lunar=kind==='moon';
    const ink = lunar ? '#e8c88d' : dark ? '#e5f5ff' : '#173951';
    const halo = lunar ? '#30271c' : dark ? '#071a2b' : '#fff';
    const major = lunar ? '#ffda8b' : dark ? '#bceaff' : '#11577a';

    function line(x1, y1, x2, y2, special = false, dashed = false) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      strokeGrid(special,dashed);
    }
    function strokeGrid(special,dashed){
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
      if(!view?.source&&(py<top+10||py>bottom-10||px<xMin+width/2+margin||px>xMax-width/2-margin))return;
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

    // Sample the same source rectangle and screen transform as the Earth renderer.
    if (view?.source) {
      const s=view.source, west=Math.max(-180,s.x-s.width/2), east=Math.min(180,s.x+s.width/2);
      const north=Math.max(-180,s.z-s.height/2), south=Math.min(180,s.z+s.height/2);
      if(west>=east||north>=south)return;
      const project=(x,z)=>projection.screen(x,z,view);
      const occupied=[], names=[];
      function trace(vertical,value,caption,special=false,dashed=false){
        const lo=vertical?north:west, hi=vertical?south:east;
        const n=Math.max(2,Math.ceil((hi-lo)*p/9));
        const points=[];
        for(let i=0;i<=n;i++){
          const a=lo+(hi-lo)*i/n;
          points.push(vertical?project(value,a):project(a,value));
        }
        ctx.beginPath();
        ctx.moveTo(points[0].x,points[0].y);
        for(let i=1;i<=n;i++)ctx.lineTo(points[i].x,points[i].y);
        strokeGrid(special,dashed);
        if(caption)names.push({points,vertical,caption,special});
      }
      const spacing=steps.find(v=>v*p>=(w<600?62:70))||180;
      // Move the two date-line captions inward from the curved map edge.
      for(const edge of [-180,180]){
        if(edge<west||edge>east)continue;
        const points=[],n=Math.ceil((south-north)*p/9);
        for(let i=0;i<=n;i++){
          const z=north+(south-north)*i/n;
          const a=project(edge,z),b=project(edge-Math.sign(edge)*.01,z);
          const f=27/Math.hypot(b.x-a.x,b.y-a.y);
          points.push({x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y)});
        }
        names.push({points,vertical:true,caption:'180°'});
      }
      for(let i=Math.ceil(west/spacing);i<=Math.floor(east/spacing);i++){
        const lon=i*spacing;
        if(i&&Math.abs(lon)<180)trace(true,lon,degrees(lon,'E','W'));
      }
      for(let i=Math.ceil(latitude(-south)/spacing);i<=Math.floor(latitude(-north)/spacing);i++){
        const lat=i*spacing;
        if(!parallels.some(([v])=>Math.abs(lat-v)*p<14))trace(false,-mercator(lat),degrees(lat,'N','S'));
      }
      if(west<=0&&east>=0)trace(true,0,meridian+' · 0°',true);
      for(const [lat,name] of parallels){
        const z=-mercator(lat);
        if(z>=north&&z<=south)trace(false,z,name+' · '+degrees(lat,'N','S',2),true,lat!==0);
      }
      // Anchor every caption on its curve, keeping its entire box inside the world.
      for(const {points,vertical,caption,special} of names.reverse()){
        ctx.font=(special?'600 12px':'11px')+' system-ui, sans-serif';
        const rx=ctx.measureText(caption).width/2+(special?9:4),ry=special?11:9;
        const candidates=[];
        for(const pt of points){
          const {x,y}=pt;
          if(x<rx+3||x>w-rx-3||y<ry+45||y>h-ry-6)continue;
          const cost=vertical?Math.abs(y-(special?95:68)):Math.abs(x-(special?w*.26:w-30));
          if(occupied.some(b=>Math.abs(x-b.x)<rx+b.rx+4&&Math.abs(y-b.y)<ry+b.ry+3))continue;
          candidates.push({x,y,cost});
        }
        candidates.sort((a,b)=>a.cost-b.cost);
        for(const {x,y} of candidates){
          if(!projection.pick(x-rx,y-ry,view)||!projection.pick(x+rx,y-ry,view)||
             !projection.pick(x-rx,y+ry,view)||!projection.pick(x+rx,y+ry,view))continue;
          occupied.push({x,y,rx,ry});label(caption,x,y,special);break;
        }

      }
      return;
    }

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

  // Beck et al. (2023), official GloH2O legend.txt, CC BY 4.0.
  const climateClasses=[["Af","Tropical, rainforest",[0,0,255]],["Am","Tropical, monsoon",[0,120,255]],["Aw","Tropical, savannah",[70,170,250]],["BWh","Arid, desert, hot",[255,0,0]],["BWk","Arid, desert, cold",[255,150,150]],["BSh","Arid, steppe, hot",[245,165,0]],["BSk","Arid, steppe, cold",[255,220,100]],["Csa","Temperate, dry summer, hot summer",[255,255,0]],["Csb","Temperate, dry summer, warm summer",[200,200,0]],["Csc","Temperate, dry summer, cold summer",[150,150,0]],["Cwa","Temperate, dry winter, hot summer",[150,255,150]],["Cwb","Temperate, dry winter, warm summer",[100,200,100]],["Cwc","Temperate, dry winter, cold summer",[50,150,50]],["Cfa","Temperate, no dry season, hot summer",[200,255,80]],["Cfb","Temperate, no dry season, warm summer",[100,255,80]],["Cfc","Temperate, no dry season, cold summer",[50,200,0]],["Dsa","Cold, dry summer, hot summer",[255,0,255]],["Dsb","Cold, dry summer, warm summer",[200,0,200]],["Dsc","Cold, dry summer, cold summer",[150,50,150]],["Dsd","Cold, dry summer, very cold winter",[150,100,150]],["Dwa","Cold, dry winter, hot summer",[170,175,255]],["Dwb","Cold, dry winter, warm summer",[90,120,220]],["Dwc","Cold, dry winter, cold summer",[75,80,180]],["Dwd","Cold, dry winter, very cold winter",[50,0,135]],["Dfa","Cold, no dry season, hot summer",[0,255,255]],["Dfb","Cold, no dry season, warm summer",[55,200,255]],["Dfc","Cold, no dry season, cold summer",[0,125,125]],["Dfd","Cold, no dry season, very cold winter",[0,70,95]],["ET","Polar, tundra",[178,178,178]],["EF","Polar, frost",[102,102,102]]];
  let earthInfo=null,infoOpen=false,climateQuery=null,climateEnabled=false,soilEnabled=false,landEnabled=false,geologyEnabled=false,tempEnabled=false,terrainEnabled=false,nightEnabled=false,extraBase='';
  const infoCompact=window.matchMedia('(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px)');
  infoOpen=!infoCompact.matches;
  function climateActive(){
    if(climateQuery!==location.search){climateQuery=location.search;const ids=(new URLSearchParams(climateQuery).get('v')||'').split('-');climateEnabled=ids.includes('49')&&!ids.includes('50');soilEnabled=ids.includes('48')&&!ids.includes('49')&&!ids.includes('50');landEnabled=ids.includes('50');geologyEnabled=ids.includes('46')&&!ids.some(id=>['47','48','49','50'].includes(id));tempEnabled=ids.includes('42')&&!ids.some(id=>['45','46','47','48','49','50'].includes(id));terrainEnabled=ids.includes('31')&&!ids.some(id=>['32','33','34','35','36','39','41','42','45','46','47','48','49','50'].includes(id));nightEnabled=ids.includes('34')&&!ids.some(id=>['32','33','39','41','42','45','46','47','48','49','50'].includes(id));const selected=['62','50','49','48','47','46','45','42','41','39','32','33','34','35','36','31'].find(id=>ids.includes(id));extraBase=({'39':'rail','32':'photo','33':'basic','35':'dark','62':'light','36':'blank'})[selected]||'';}
    return climateEnabled;
  }
  function soilActive(){climateActive();return soilEnabled;}
  function landActive(){climateActive();return landEnabled;}
  function geologyActive(){climateActive();return geologyEnabled;}
  function tempActive(){climateActive();return tempEnabled;}
  function terrainActive(){climateActive();return terrainEnabled;}
  function nightActive(){climateActive();return nightEnabled;}
  function extraActive(){climateActive();return ['basic','blank','dark','photo','light'].includes(extraBase)?'':extraBase;}
  function makeEarthInfo(root){
    const wrapper=document.createElement('div');wrapper.className='rm-earth-map-info';
    const panel=document.createElement('section');panel.className='rm-earth-map-info-panel';panel.id='rm-earth-map-info-panel';panel.hidden=true;
    const legend=document.createElement('section');legend.className='rm-earth-climate-legend';
    const heading=document.createElement('h3');heading.textContent=czech?'Klimatické zóny':'Climate Zones';legend.appendChild(heading);
    const groups=czech?['Tropické','Suché','Mírné','Chladné','Polární']:['Tropical','Arid','Temperate','Cold','Polar'];
    const namesCs=["Deštný les","Monzun","Savana","Horká poušť","Studená poušť","Horká step","Studená step","Suché, horké léto","Suché, teplé léto","Suché, chladné léto","Suchá zima, horké léto","Suchá zima, teplé léto","Suchá zima, chladné léto","Bez období sucha, horké léto","Bez období sucha, teplé léto","Bez období sucha, chladné léto","Suché, horké léto","Suché, teplé léto","Suché, chladné léto","Suché léto, velmi chladná zima","Suchá zima, horké léto","Suchá zima, teplé léto","Suchá zima, chladné léto","Suchá, velmi chladná zima","Bez období sucha, horké léto","Bez období sucha, teplé léto","Bez období sucha, chladné léto","Bez období sucha, velmi chladná zima","Tundra","Trvalý mráz"];
    let last='',group;
    climateClasses.forEach(([code,description,rgb],i)=>{
      if(code[0]!==last){last=code[0];group=document.createElement('div');group.className='rm-earth-climate-group';const title=document.createElement('h4');title.textContent=last+' · '+groups['ABCDE'.indexOf(last)];group.appendChild(title);legend.appendChild(group);}
      const row=document.createElement('div');row.className='rm-earth-climate-row';
      const swatch=document.createElement('span');swatch.className='rm-earth-climate-swatch';swatch.style.backgroundColor='rgb('+rgb.join(',')+')';
      const key=document.createElement('b');key.textContent=code;
      const label=document.createElement('span');label.textContent=(czech&&namesCs[i])||description.split(', ').slice(1).join(', ');
      row.append(swatch,key,label);group.appendChild(row);
    });
    const facts=document.createElement('section');facts.className='rm-earth-info-dimensions';
    const title=document.createElement('h3');title.textContent=bodies.earth.title;facts.appendChild(title);
    const r=bodies.earth.radius,labels=czech?['r · Poloměr','⌀ · Průměr','C · Obvod']:['r · Radius','⌀ · Diameter','C · Equator'];
    labels.forEach((name,i)=>{const row=document.createElement('div'),k=document.createElement('span'),v=document.createElement('b');row.className='rm-earth-info-fact';k.textContent=name;v.textContent=Math.round([r,2*r,2*Math.PI*r][i]).toLocaleString(czech?'cs-CZ':'en-US')+' km';row.append(k,v);facts.appendChild(row);});
    const soil=document.createElement('section');soil.className='rm-earth-soil-legend';soil.hidden=true;
    const soilTitle=document.createElement('h3');soilTitle.textContent=czech?'Půdní typy':'Soil Types';soil.appendChild(soilTitle);
    // Colors sampled from the provider legend previously displayed in this panel.
    const soilNames='Acrisols Albeluvisols Alisols Andosols Arenosols Calcisols Cambisols Chernozems Cryosols Durisols Ferralsols Fluvisols Gleysols Gypsisols Histosols Kastanozems Leptosols Lixisols Luvisols Nitisols Phaeozems Planosols Plinthosols Podzols Regosols Solonchaks Solonetz Stagnosols Umbrisols Vertisols'.split(' ');
    const soilColors='f89d2c 99a163 fbf9ca e53d3a f5dab1 fdee0b fdd26f e2cb41 736e8d e9e6c3 f28e37 08b2ef 9793b9 f9faae 8c898f cd9483 d5d7d6 f8c0c5 ef8589 f3a284 b66754 f38f56 6e0f3f 11ae5d fbe3b2 e33d90 f4cee6 41bde1 648c81 9a5779'.split(' ');
    const soilNamesCs='Akrisoly Albeluvisoly Alisoly Andosoly Arenosoly Kalcisoly Kambisoly Černozemě Kryosoly Durisoly Ferralsoly Fluvizoly Glejsoly Gypsisoly Histosoly Kastanozemy Leptosoly Lixisoly Luvisoly Nitisoly Feozemy Planosoly Plinthosoly Podzoly Regosoly Solončaky Soloněce Stagnosoly Umbrisoly Vertisoly'.split(' ');
    soilNames.forEach((name,i)=>{
      const row=document.createElement('div');row.className='rm-earth-climate-row rm-earth-land-row';
      const swatch=document.createElement('span');swatch.className='rm-earth-climate-swatch';swatch.style.backgroundColor='#'+soilColors[i];
      const label=document.createElement('span');label.textContent=czech?soilNamesCs[i]:name;row.append(swatch,label);soil.appendChild(row);
    });
    // ESA WorldCover 2021 v200, standard 11-class palette (CC BY 4.0).
    const land=document.createElement('section');land.className='rm-earth-land-legend';land.hidden=true;
    const landTitle=document.createElement('h3');landTitle.textContent=czech?'Krajinný pokryv':'Land Cover';land.appendChild(landTitle);
    const landClasses=[
      ['#006400','Tree cover','Stromový porost'],['#ffbb22','Shrubland','Keře'],
      ['#ffff4c','Grassland','Travní porost'],['#f096ff','Cropland','Orná půda'],
      ['#fa0000','Built-up','Zástavba'],['#b4b4b4','Bare / sparse vegetation','Holý povrch / řídká vegetace'],
      ['#f0f0f0','Snow and ice','Sníh a led'],['#0064c8','Permanent water bodies','Stálé vodní plochy'],
      ['#0096a0','Herbaceous wetlands','Bylinné mokřady'],['#00cf75','Mangroves','Mangrovy'],
      ['#fae6a0','Moss and lichen','Mechy a lišejníky']
    ];
    landClasses.forEach(([color,en,cs])=>{
      const row=document.createElement('div');row.className='rm-earth-climate-row rm-earth-land-row';
      const swatch=document.createElement('span');swatch.className='rm-earth-climate-swatch';swatch.style.backgroundColor=color;
      const label=document.createElement('span');label.textContent=czech?cs:en;row.append(swatch,label);land.appendChild(row);
    });
    // Macrostrat API: international periods and Archean eon, CC BY 4.0.
    // Carto uses best containing intervals, including finer subdivisions.
    const geology=document.createElement('section');geology.className='rm-earth-geology-legend';geology.hidden=true;
    const geoTitle=document.createElement('h3');geoTitle.textContent=czech?'Geologie – stáří (Ma)':'Geology – Age (Ma)';geology.appendChild(geoTitle);
    const geoRows=[
      ['#F9F97F','Quaternary','Kvartér',0,2.58],['#FFE619','Neogene','Neogén',2.58,23.04],['#FD9A52','Paleogene','Paleogén',23.04,66],
      ['#7FC64E','Cretaceous','Křída',66,143.1],['#34B2C9','Jurassic','Jura',143.1,201.4],['#812B92','Triassic','Trias',201.4,251.902],
      ['#F04028','Permian','Perm',251.902,298.9],['#67A599','Carboniferous','Karbon',298.9,358.86],['#CB8C37','Devonian','Devon',358.86,419.62],
      ['#B3E1B6','Silurian','Silur',419.62,443.1],['#009270','Ordovician','Ordovik',443.1,486.85],['#7FA056','Cambrian','Kambrium',486.85,538.8],
      ['#FF70B8','Proterozoic','Proterozoikum',538.8,2500],['#FF3399','Archean','Archaikum',2500,4031]
    ];
    const formatAge=n=>Number(n.toFixed(2)).toLocaleString(czech?'cs-CZ':'en-US',{maximumFractionDigits:2});
    geoRows.forEach(([color,en,cs,young,old])=>{
      const row=document.createElement('div');row.className='rm-earth-climate-row rm-earth-geology-row';
      const swatch=document.createElement('span');swatch.className='rm-earth-climate-swatch';swatch.style.backgroundColor=color;
      const label=document.createElement('span');label.textContent=czech?cs:en;
      const ages=document.createElement('span');ages.className='rm-earth-geology-age';ages.textContent=formatAge(young)+'–'+formatAge(old);
      row.append(swatch,label,ages);geology.appendChild(row);
    });
    // Official temperature gradient used in WeatherAPI's own tmp2m demo.
    const temp=document.createElement('section');temp.className='rm-earth-temp-legend';temp.hidden=true;
    const tempTitle=document.createElement('h3');tempTitle.textContent=czech?'Teplota (°C, přibl.)':'Temperature (°C, approx.)';temp.appendChild(tempTitle);
    // Rebuild the provider's horizontal color ramp as a readable vertical key.
    // Tick values are approximate, inferred from the previous raster legend.
    const tempScale=document.createElement('div');tempScale.className='rm-earth-relief-layout rm-earth-temp-layout';
    const tempBar=document.createElement('div');tempBar.className='rm-earth-relief-scale';
    tempBar.style.background='linear-gradient(to top,#08046a 0%,#0038bc 15%,#0070f4 30%,#4bbaff 45%,#7be6ff 52%,#8fffD7 59%,#7cff83 67%,#cffd2a 74%,#fbe600 81%,#f8a303 89%,#f63f00 96%,#df0000 100%)';
    const tempTicks=document.createElement('div');tempTicks.className='rm-earth-relief-ticks rm-earth-temp-ticks';
    [40,30,20,10,0,-10,-20,-30,-40,-50].forEach((value,i)=>{const tick=document.createElement('span');tick.textContent=(value>0?'+':'')+String(value).replace('-','−');tick.style.top=(i/9*100)+'%';tempTicks.appendChild(tick);});
    tempScale.append(tempBar,tempTicks);temp.appendChild(tempScale);
    // OpenTopoMap mapnik/relief_color_text_file.txt, CC BY-SA.
    const terrain=document.createElement('section');terrain.className='rm-earth-terrain-legend';terrain.hidden=true;
    const terrainTitle=document.createElement('h3');terrainTitle.textContent=czech?'Výška (m)':'Elevation (m)';terrain.appendChild(terrainTitle);
    const reliefStops=[[-8000,'#062455'],[-6000,'#07336e'],[-4000,'#07529c'],[-2000,'#147bb4'],[-200,'#77c3df'],[0,'#117803'],[100,'#48a245'],[300,'#e7da9e'],[1500,'#a14300'],[3000,'#821e1e'],[4000,'#6e6e6e'],[5000,'#ffffff'],[6000,'#ffffff']];
    const relief=document.createElement('div');relief.className='rm-earth-relief-scale';
    relief.style.background='linear-gradient(to top,'+reliefStops.map(([m,c],i)=>c+' '+(i/(reliefStops.length-1)*100)+'%').join(',')+')';
    const scale=document.createElement('div');scale.className='rm-earth-relief-layout';scale.appendChild(relief);
    const ticks=document.createElement('div');ticks.className='rm-earth-relief-ticks rm-earth-terrain-ticks';
    reliefStops.slice().reverse().forEach(([m])=>{const tick=document.createElement('span');tick.textContent=m.toLocaleString(czech?'cs-CZ':'en-US')+(m===6000?'+':'');if(m<0){tick.textContent='≈ '+tick.textContent;tick.title=czech?'Orientační hloubka':'Approximate depth';}ticks.appendChild(tick);});
    scale.appendChild(ticks);terrain.appendChild(scale);
    // The rendered NASA night imagery is not a calibrated radiance layer.
    // Explain visible light qualitatively, without inventing numerical thresholds.
    const night=document.createElement('section');night.className='rm-earth-night-legend';night.hidden=true;
    const nightTitle=document.createElement('h3');nightTitle.textContent=czech?'Země v noci':'Earth at Night';night.appendChild(nightTitle);
    const nightGraphic=document.createElement('div');nightGraphic.className='rm-earth-night-graphic';
    nightGraphic.setAttribute('aria-hidden','true');
    // Compact illustrative coastal scene: dark sea, blue land and warm city lights.
    // This is a qualitative legend, not a calibrated radiance measurement.
    const ns='http://www.w3.org/2000/svg',sky=document.createElementNS(ns,'svg');
    sky.setAttribute('viewBox','0 0 180 92');sky.setAttribute('width','180');sky.setAttribute('height','92');
    const coast='M76 0 L180 0 180 92 62 92 Q69 80 82 75 Q92 69 83 61 Q72 54 88 47 Q99 40 86 31 Q66 24 76 16 Q85 8 76 0Z';
    sky.innerHTML='<defs><linearGradient id="rmNightLand" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#1b304f"/><stop offset="1" stop-color="#10213a"/></linearGradient><radialGradient id="rmNightCity"><stop stop-color="#ffecb3" stop-opacity=".85"/><stop offset=".32" stop-color="#e2b65d" stop-opacity=".4"/><stop offset="1" stop-color="#b58d45" stop-opacity="0"/></radialGradient><clipPath id="rmNightCoast"><path d="'+coast+'"/></clipPath></defs><rect width="180" height="92" fill="#060b20"/><path d="'+coast+'" fill="url(#rmNightLand)" stroke="#34506b" stroke-width=".6"/><g clip-path="url(#rmNightCoast)"><ellipse cx="104" cy="39" rx="26" ry="24" fill="url(#rmNightCity)"/><ellipse cx="145" cy="69" rx="13" ry="11" fill="url(#rmNightCity)"/><path d="M92 29 Q114 40 140 16 M103 40 Q121 52 146 69 M108 38 Q136 36 178 45 M105 44 Q105 66 83 91" stroke="#dfbd79" stroke-width=".65" opacity=".48" fill="none"/></g>';
    const lights=document.createElementNS(ns,'g');lights.setAttribute('clip-path','url(#rmNightCoast)');
    let seed=137;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
    for(let i=0;i<145;i++){
      const city=i<100,cx=city?104:145,cy=city?39:69,angle=rand()*Math.PI*2,r=Math.sqrt(rand())*(city?22:10);
      const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',(cx+Math.cos(angle)*r).toFixed(2));dot.setAttribute('cy',(cy+Math.sin(angle)*r*.8).toFixed(2));dot.setAttribute('r',(.25+rand()*.65).toFixed(2));dot.setAttribute('fill',rand()>.42?'#fff1c8':'#d7ad62');dot.setAttribute('opacity',(.45+rand()*.55).toFixed(2));lights.appendChild(dot);
    }
    for(let i=0;i<32;i++){const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',(102+rand()*76).toFixed(2));dot.setAttribute('cy',(rand()*92).toFixed(2));dot.setAttribute('r','.38');dot.setAttribute('fill','#bfa97e');dot.setAttribute('opacity','.55');lights.appendChild(dot);}
    sky.appendChild(lights);nightGraphic.appendChild(sky);night.appendChild(nightGraphic);
    const nightLabels=document.createElement('div');nightLabels.className='rm-earth-night-labels';
    (czech?['Moře','Město','Pevnina']:['Sea','City','Land']).forEach(name=>{const el=document.createElement('span');el.textContent=name;nightLabels.appendChild(el);});night.appendChild(nightLabels);
    // Railway colors from OpenRailwayMap-CartoCSS standard.mss.
    // The other basemaps are illustrative keys, not classified raster data.
    const extra=document.createElement('section');extra.className='rm-earth-extra-legend';extra.hidden=true;
    const extraData={
      rail:{title:['Railways','Železnice'],rows:[
        ['#ff0c00','High-speed line','Vysokorychlostní trať','line'],
        ['#ff8100','Main line','Hlavní trať','line'],
        ['#c4b600','Branch line','Vedlejší trať','line'],
        ['#000000','Unclassified railway','Nespecifikovaná trať','line'],
        ['#c0da00','Narrow gauge','Úzkokolejka','line'],
        ['#87491d','Industrial line','Průmyslová trať','line'],
        ['#70584d','Disused track','Nepoužívaná trať','line'],
        ['#7f6a62','Abandoned track','Opuštěná trať','dash'],
        ['#000000','Under construction','Ve výstavbě','dash'],
        ['#d877b8','Tram','Tramvaj','line'],
        ['#0300c3','Subway','Metro','line'],
        ['#00bd14','Light rail','Lehká železnice','line']
      ],note:['Track types and usage. More details appear as you zoom in.','Druhy a využití tratí. Další podrobnosti při přiblížení.'],credit:['OpenRailwayMap / OpenStreetMap','https://github.com/OpenRailwayMap/OpenRailwayMap-CartoCSS/blob/master/standard.mss']},
      basic:{title:['Basic Map','Základní mapa'],rows:[
        ['#aad3df','Water','Voda','area'],['#cdebb0','Woodland and vegetation','Lesy a vegetace','area'],['#e8e5e1','Built-up areas','Zástavba','area'],['#f7cd83','Major roads','Hlavní silnice','line'],['#ffffff','Local roads','Místní silnice','road'],['#777777','Railways','Železnice','dash']
      ],note:['Typical map symbols; detail and colors vary with zoom.','Typické mapové značky; podrobnosti a barvy závisí na přiblížení.'],credit:['OpenStreetMap contributors','https://www.openstreetmap.org/copyright']},      dark:{title:['Dark Map','Tmavá mapa'],rows:[
        ['#111e29','Water','Voda','area'],['#304035','Vegetation','Vegetace','area'],['#45454b','Built-up areas','Zástavba','area'],['#a8a6a0','Road network','Silniční síť','line'],['#bcbcbc','Place names','Místní názvy','text']
      ],note:['Illustrative tones for low-light viewing; the 2D and 3D styles differ.','Orientační odstíny pro tmavé zobrazení; styly 2D a 3D se liší.'],credit:['OpenStreetMap / CARTO / Protomaps','https://www.openstreetmap.org/copyright']},
      photo:{title:['Satellite','Satelitní mapa'],rows:[
        ['linear-gradient(135deg,#102f47,#24678b,#4d9196)','Water','Vodní plochy','area'],
        ['linear-gradient(135deg,#223d24,#54753d,#9caa61)','Vegetation','Vegetace','area'],
        ['linear-gradient(135deg,#ae976a,#dec68b,#927d68)','Bare ground and desert','Holý povrch a pouště','area'],
        ['repeating-linear-gradient(45deg,#a4a39c 0 3px,#6c6d6c 3px 5px,#d2ccbd 5px 8px)','Built-up surfaces','Zastavěné plochy','area'],
        ['linear-gradient(135deg,#b7d1dc,#ffffff)','Snow and ice','Sníh a led','area']
      ],note:['Typical natural-color appearance, not a land-cover classification.','Typické přirozené barvy, nikoli klasifikace krajinného pokryvu.'],credit:['Esri World Imagery','https://www.esri.com/']},
      blank:{title:['Blank Map','Prázdná mapa'],rows:[
        ['#071a2b','No basemap imagery','Bez podkladové mapy','area'],
        ['#ffff00','Selected feature','Vybraný objekt','selection']
      ],note:['A clean canvas for your chosen map layers. Only enabled overlays are shown.','Čistý podklad pro vybrané mapové vrstvy. Zobrazují se jen zapnuté vrstvy.']}
    };
    const thematic=document.createElement('section');thematic.className='rm-earth-thematic-legend';thematic.hidden=true;
    let thematicKey='';
    function updateThematic(data){
      const key=data?JSON.stringify(data):'';if(key===thematicKey)return;thematicKey=key;thematic.replaceChildren();
      if(!data)return;
      const title=document.createElement('h3');title.textContent=czech?data.titleCs||data.title:data.title;thematic.appendChild(title);
      for(const rowData of data.rows){
        const row=document.createElement('div');row.className='rm-earth-extra-row';
        const symbols=document.createElement('span');symbols.className='rm-earth-thematic-symbols';
        for(const color of rowData.colors||[rowData.color]){
          const symbol=document.createElement('span'),type=rowData.symbol;
          symbol.className='rm-earth-extra-symbol rm-earth-extra-'+type;
          if(type==='line')symbol.style.borderTopColor=color;
          else if(type==='outline'||type==='selection')symbol.style.borderColor=color;
          else symbol.style.backgroundColor=color;
          symbols.appendChild(symbol);
        }
        const label=document.createElement('span');label.textContent=czech?rowData.nameCs||rowData.name:rowData.name;row.append(symbols,label);thematic.appendChild(row);
      }
      const note=czech?data.noteCs:data.note;
      if(note){const el=document.createElement('div');el.className='rm-earth-geology-note';el.textContent=note;thematic.appendChild(el);}
    }
    let extraKind='';
    function updateExtra(kind){
      if(kind===extraKind)return;extraKind=kind;extra.replaceChildren();if(!extraData[kind])return;
      const data=extraData[kind],h=document.createElement('h3');h.textContent=data.title[czech?1:0];extra.appendChild(h);
      data.rows.forEach(([color,en,cs,type])=>{
        const row=document.createElement('div');row.className='rm-earth-extra-row';
        const symbol=document.createElement('span');symbol.className='rm-earth-extra-symbol rm-earth-extra-'+type;
        if(type==='text'){symbol.textContent='Aa';symbol.style.color='#555';}
        else if(type==='line'||type==='dash'||type==='road'){symbol.style.borderTopColor=color;}
        else if(type==='selection'){symbol.style.borderColor=color;}
        else symbol.style.background=color;
        const label=document.createElement('span');label.textContent=czech?cs:en;row.append(symbol,label);extra.appendChild(row);
      });
      if(!['photo','rail'].includes(kind)){const note=document.createElement('div');note.className='rm-earth-geology-note';note.textContent=data.note[czech?1:0];extra.appendChild(note);}
      if(!['photo','rail'].includes(kind)&&data.credit){const a=document.createElement('a');a.className='rm-earth-climate-credit';a.textContent=data.credit[0];a.href=data.credit[1];a.target='_blank';a.rel='noopener';extra.appendChild(a);}
    }
    panel.append(thematic,legend,soil,land,geology,temp,terrain,night,extra,facts);
    const header=document.createElement('div'), label=document.createElement('span'), close=document.createElement('button');
    header.className='rm-mini-panel-header';label.className='rm-mini-panel-title';label.textContent=czech?'Legenda':'Legend';
    close.type='button';close.className='rm-menu-minimize rm-earth-legend-close';close.textContent='×';close.title=czech?'Skrýt legendu':'Hide legend';close.setAttribute('aria-label',close.title);
    header.append(label,close);panel.prepend(header);panel.classList.add('rm-mini-panel');
    const button=document.createElement('button');button.type='button';button.className='rm-earth-map-info-toggle';button.title=czech?'Legenda a rozměry Země':'Map legend and Earth dimensions';button.setAttribute('aria-label',button.title);button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
    button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="4" height="4" rx=".5"/><rect x="3" y="10" width="4" height="4" rx=".5"/><rect x="3" y="16" width="4" height="4" rx=".5"/><path d="M11 6h10M11 12h10M11 18h10"/></svg>';
    function show(open){infoOpen=!!open;panel.hidden=!infoOpen;button.hidden=infoOpen;button.setAttribute('aria-expanded',String(infoOpen));button.classList.toggle('is-active',infoOpen);}
    button.addEventListener('click',e=>{e.stopPropagation();show(true);close.focus({preventScroll:true});});
    close.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();show(false);button.focus({preventScroll:true});});
    wrapper.addEventListener('keydown',e=>{if(e.key==='Escape'&&infoOpen){e.stopPropagation();show(false);button.focus();}});
    ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','dblclick','wheel','click'].forEach(type=>wrapper.addEventListener(type,e=>e.stopPropagation(),{passive:true}));
    wrapper.append(panel,button);root.appendChild(wrapper);show(infoOpen);
    return {wrapper,panel,thematic,updateThematic,legend,soil,land,geology,temp,terrain,night,extra,updateExtra,facts,show,setTitle(value){if(label.textContent!==value)label.textContent=value;}};
  }
  infoCompact.addEventListener('change',()=>{infoOpen=!infoCompact.matches;earthInfo?.show(infoOpen);});
  document.addEventListener('pointerdown',event=>{if(infoCompact.matches&&infoOpen&&earthInfo&&!earthInfo.wrapper.contains(event.target))earthInfo.show(false);},true);
  function syncEarthInfo(kind,on){
    const theme=kind==='earth'?window.RMLayers?.activeEntry()?.api?.legend?.():null;
    const base=kind==='earth'&&!theme?.coversBasemap,climate=base&&climateActive(),soil=base&&soilActive(),land=base&&landActive(),geology=base&&geologyActive(),temp=base&&tempActive(),terrain=base&&terrainActive(),night=base&&nightActive(),extra=base?extraActive():'',dimensions=kind==='earth'&&on&&!!currentGlobe(),wanted=theme||climate||soil||land||geology||temp||terrain||night||extra||dimensions,root=window.map?.getContainer?.();
    if(!wanted||!root){if(earthInfo){earthInfo.wrapper.remove();earthInfo=null;}infoOpen=!infoCompact.matches;return;}
    if(!earthInfo||earthInfo.wrapper.parentNode!==root){earthInfo?.wrapper.remove();earthInfo=makeEarthInfo(root);}
    earthInfo.panel.classList.toggle('rm-opaque-theme',!!theme?.coversBasemap&&!infoCompact.matches);
    earthInfo.thematic.hidden=!theme;earthInfo.updateThematic(theme);
    if(earthInfo.legend.hidden===climate)earthInfo.legend.hidden=!climate;
    if(earthInfo.soil.hidden===soil)earthInfo.soil.hidden=!soil;
    if(earthInfo.land.hidden===land)earthInfo.land.hidden=!land;
    if(earthInfo.geology.hidden===geology)earthInfo.geology.hidden=!geology;
    if(earthInfo.temp.hidden===temp)earthInfo.temp.hidden=!temp;
    if(earthInfo.terrain.hidden===terrain)earthInfo.terrain.hidden=!terrain;
    if(earthInfo.night.hidden===night)earthInfo.night.hidden=!night;
    if(earthInfo.extra.hidden===!!extra)earthInfo.extra.hidden=!extra;
    earthInfo.updateExtra(extra);
    const compactLegend=theme?'thematic':terrain?'terrain':night?'night':temp?'temp':geology?'geology':soil?'soil':land?'land':climate?'climate':extra==='rail'?'rail':dimensions&&!extra?'dimensions':'';
    if(earthInfo.panel.dataset.compactLegend!==compactLegend)earthInfo.panel.dataset.compactLegend=compactLegend;

    if(earthInfo.facts.hidden===dimensions)earthInfo.facts.hidden=!dimensions;
    const section=[earthInfo.thematic,earthInfo.legend,earthInfo.soil,earthInfo.land,earthInfo.geology,earthInfo.temp,earthInfo.terrain,earthInfo.night,earthInfo.extra,earthInfo.facts].find(el=>!el.hidden);
    const heading=section?.querySelector('h3');if(heading){earthInfo.setTitle(heading.textContent);for(const el of earthInfo.panel.querySelectorAll('section>h3'))el.classList.toggle('rm-mini-panel-replaced-title',el===heading);}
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
      earthFacts.style.cssText='position:absolute;right:12px;bottom:68px;z-index:6;pointer-events:auto;box-sizing:border-box;width:190px;padding:10px 12px;color:#24322d;background:#f8f6f0;border:1px solid #0004;border-radius:7px;font:11px/1.45 Arial,sans-serif;box-shadow:0 3px 14px #0004';
      const title=document.createElement('div');
      title.textContent=body.title;
      title.style.cssText='font-size:10px;font-weight:650;letter-spacing:1.2px;color:#24322d;margin-bottom:6px';
      earthFacts.appendChild(title);
      const format=n=>Math.round(n).toLocaleString(czech?'cs-CZ':'en-US')+' km';
      const names=czech?['r · Poloměr','⌀ · Průměr','C · Obvod']:['r · Radius','⌀ · Diameter','C · Equator'];
      const rows=names.map((name,i)=>[name,format([body.radius,2*body.radius,2*Math.PI*body.radius][i])]);
      for(const [name,value] of rows){
        const row=document.createElement('div');
        row.style.cssText='display:flex;justify-content:space-between;align-items:baseline;gap:7px;white-space:nowrap;margin-top:3px';
        const k=document.createElement('span'),v=document.createElement('span');
        k.textContent=name;k.style.color='inherit';
        v.textContent=value;v.style.cssText='font-weight:600;font-variant-numeric:tabular-nums';
        row.append(k,v);earthFacts.appendChild(row);
      }
      layer._container.appendChild(earthFacts);window.rmMakePanelMinimizable(earthFacts,body.title);title.remove();['click','pointerdown','pointerup','mousedown','touchstart','wheel','dblclick'].forEach(type=>earthFacts.addEventListener(type,e=>e.stopPropagation()));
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
    if(solarCanvas&&(kind!=='earth'||!window.rmEarthNightDayPlayback?.getGuides?.()))clearSeasonGuides();
    const layer=on?currentGlobe():null;
    const flat=on&&(kind==='moon'||kind==='mars')?currentFlat():null;
    if(lastPlanetFlat&&lastPlanetFlat!==flat){
      lastPlanetFlat._graticuleCanvas?.remove();
      lastPlanetFlat._graticuleCanvas=null;
    }
    lastPlanetFlat=flat;
    if(flat)draw(flat);
    syncEarthFacts(kind==='earth'?null:layer);
    syncEarthInfo(kind,on);
    if (!layer) {
      if (globeCanvas) globeCanvas.remove();
      globeCanvas=null;globeOwner=null;globeKey='';
      return;
    }
    // Only bootstrap an idle globe when enabling the grid. Subsequent frames
    // are drawn synchronously by the actual WebGL renderers below.
    if (window.THREE && globeOwner!==layer) drawGlobe(layer);
  }

  // Independent solar overlay: existing equator/tropics/grid are untouched.
  let solarCanvas=null,solarOwner=null,solarKey='';
  function clearSeasonGuides(){if(solarCanvas)solarCanvas.remove();solarCanvas=null;solarOwner=null;solarKey='';}
  function drawSeasonGuides(layer,globe){
    const data=bodyKind()==='earth'&&window.rmEarthNightDayPlayback?.getGuides?.();
    if(!data){clearSeasonGuides();return;}
    if(!layer?._container)return;
    if(solarOwner!==layer||!solarCanvas?.isConnected){
      clearSeasonGuides();solarOwner=layer;solarCanvas=document.createElement('canvas');
      solarCanvas.className='rm-earth-season-guides';solarCanvas.setAttribute('aria-hidden','true');
      solarCanvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';
      layer._container.appendChild(solarCanvas);
    }
    const w=solarCanvas.clientWidth,h=solarCanvas.clientHeight,ratio=Math.min(window.devicePixelRatio||1,2);
    if(!w||!h)return;
    let project;
    let key=[w,h,ratio,data.declination.toFixed(5),data.longitude.toFixed(4)];
    if(globe){
      const camera=layer._camera,group=layer._group;
      if(!camera||!group)return;
      key.push(...group.matrixWorld.elements,...camera.matrixWorld.elements,...camera.projectionMatrix.elements);
      const cam=group.worldToLocal(camera.getWorldPosition(new THREE.Vector3()));
      const m=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(group.matrixWorld).elements;
      project=(lon,lat)=>{const a=lon*radians,b=lat*radians,c=Math.cos(b),x=Math.cos(a)*c,y=Math.sin(b),z=-Math.sin(a)*c;if(cam.x*x+cam.y*y+cam.z*z<1.00001)return null;const t=m[3]*x+m[7]*y+m[11]*z+m[15];if(t<=0)return null;const zz=(m[2]*x+m[6]*y+m[10]*z+m[14])/t;if(zz< -1||zz>1)return null;return {x:((m[0]*x+m[4]*y+m[8]*z+m[12])/t+1)*w/2,y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/t)*h/2};};
    }else{
      const p=layer._ppu?.(),c=layer._flatCenter;if(!p||!c)return;key.push(p,c.x,c.z);
      project=(lon,lat)=>Math.abs(lat)>85.05112878?null:{x:w/2+(lon-c.x)*p,y:h/2+(-mercator(lat)-c.z)*p};
    }
    key=key.join('|');if(solarKey===key)return;solarKey=key;
    const pw=Math.round(w*ratio),ph=Math.round(h*ratio);if(solarCanvas.width!==pw)solarCanvas.width=pw;if(solarCanvas.height!==ph)solarCanvas.height=ph;
    const ctx=solarCanvas.getContext('2d');ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const gold='#ffd05a',blue='#6ddcff',halo='#10212b';
    function parallel(lat,color,dashed){
      if(Math.abs(lat)>89.999)return;
      ctx.beginPath();let pen=false;
      for(let lon=-180;lon<=180;lon+=globe?1:180){const p=project(lon,lat);if(!p){pen=false;continue;}if(pen)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);pen=true;}
      ctx.save();ctx.lineJoin='round';ctx.setLineDash(dashed?[5,5]:[]);ctx.strokeStyle=halo;ctx.lineWidth=3.1;ctx.globalAlpha=.88;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=1.6;ctx.globalAlpha=.95;ctx.stroke();ctx.restore();
    }
    function marker(lon,lat,color,label){
      const p=project(lon,lat);if(!p||p.x<0||p.x>w||p.y<0||p.y>h)return;
      ctx.save();ctx.translate(p.x,p.y);ctx.strokeStyle=halo;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=color;ctx.beginPath();ctx.arc(0,0,2.4,0,Math.PI*2);ctx.fill();
      ctx.font='600 11px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign=p.x>w-95?'right':'left';const x=p.x>w-95?-12:12;ctx.lineJoin='round';ctx.strokeStyle=halo;ctx.lineWidth=3;ctx.strokeText(label,x,-12);ctx.fillText(label,x,-12);ctx.restore();
    }
    parallel(data.declination,gold,false);
    if(Math.abs(data.declination)>.05){
      const sign=Math.sign(data.declination);
      parallel(sign*data.polarLimit,gold,true);parallel(-sign*data.polarLimit,blue,true);
    }
    marker(data.longitude,data.declination,gold,czech?'Slunce v zenitu':'Sun overhead');
  }
  window.addEventListener('rm-earth-night-day-playback',()=>{if(!window.rmEarthNightDayPlayback?.getGuides?.())clearSeasonGuides();else{const g=currentGlobe(),f=currentFlat();if(g)drawSeasonGuides(g,true);else if(f)drawSeasonGuides(f,false);}});

  function afterGlobeRender(layer){
    if(window.THREE&&currentGlobe()===layer)drawSeasonGuides(layer,true);
    if(!active()||!window.THREE||currentGlobe()!==layer)return;
    try{drawGlobe(layer);}catch(error){
      if(!afterGlobeRender.warned){afterGlobeRender.warned=true;console.warn('Globe graticule:',error);}
    }
  }

  // RAF only manages visibility, the dimensions panel and flat planet grids.
  // The 3D overlay is painted in the same frame as the globe itself.
  let lastInfoFrame=-Infinity, lastInfoPath='', lastInfoSearch='', infoFrame=0;
  function globeFrame(now) {
    infoFrame=0;if(document.hidden)return;
    infoFrame=requestAnimationFrame(globeFrame);
    // The WebGL grid is painted in afterGlobeRender. Only flat planet grids
    // require per-frame polling. Static legends need work on URL changes,
    // or a low-frequency check for a newly attached scene.
    const path=location.pathname,search=location.search;
    if(!lastPlanetFlat && path===lastInfoPath && search===lastInfoSearch && now-lastInfoFrame<100)return;
    lastInfoFrame=now;lastInfoPath=path;lastInfoSearch=search;
    if(!active()&&!globeCanvas&&!earthFacts&&!lastPlanetFlat&&!earthInfo&&!(bodyKind()==='earth'&&(climateActive()||soilActive()||landActive()||geologyActive()||tempActive()||terrainActive()||nightActive()||extraActive()||window.RMLayers?.activeEntry()?.api?.legend?.())))return;
    try { syncGlobe(); } catch (error) {
      if (!globeFrame.warned) { globeFrame.warned=true; console.warn('Earth graticule:',error); }
    }
  }
  const infoStyle=document.createElement('style');infoStyle.textContent=`
#map>.rm-earth-map-info .rm-earth-map-info-panel.rm-opaque-theme{margin-right:56px}
#map>.rm-earth-map-info{position:absolute;right:12px;bottom:68px;z-index:850;display:flex;flex-direction:column;align-items:flex-end;gap:8px;pointer-events:none;font:12px/1.35 Arial,sans-serif;color:#24322d}
#map>.rm-earth-map-info .rm-earth-map-info-toggle{pointer-events:auto;display:grid;place-items:center;box-sizing:border-box;width:36px;height:36px;min-width:36px;min-height:36px;padding:0;margin:0;border:1px solid rgba(0,0,0,.3);border-radius:6px;background:#f4f1e8;color:#111;box-shadow:0 1px 5px rgba(0,0,0,.4);cursor:pointer;touch-action:manipulation}
#map>.rm-earth-map-info .rm-earth-map-info-toggle.is-active{background:#a8e69a;color:#17612a}
#map>.rm-earth-map-info .rm-earth-map-info-toggle svg{width:18px;height:18px;display:block;fill:none;stroke:currentColor}
#map>.rm-earth-map-info .rm-earth-map-info-toggle:hover{background:#e8e2d4}
@media(max-width:790px), (orientation:landscape) and (max-height:520px) and (max-width:1100px){#map>.rm-earth-map-info .rm-earth-map-info-toggle{width:34px;height:34px;min-width:34px;min-height:34px}}
#map>.rm-earth-map-info .rm-earth-map-info-panel{pointer-events:auto;box-sizing:border-box;width:min(290px,calc(100vw - 24px));max-height:calc(100dvh - 180px);overflow:auto;overscroll-behavior:contain;background:#f8f6f0;border:1px solid #0004;border-radius:7px;box-shadow:0 3px 14px #0004;padding:12px}
#map>.rm-earth-map-info .rm-earth-map-info-panel:is([data-compact-legend='terrain'],[data-compact-legend='rail'],[data-compact-legend='temp'],[data-compact-legend='geology'],[data-compact-legend='soil'],[data-compact-legend='land'],[data-compact-legend='climate']){width:max-content;max-width:calc(100vw - 24px);padding:10px}
/* Planet dimensions share the existing compact Moon/Mars footprint. */
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='dimensions']{width:min(178px,calc(100vw - 24px));padding:10px 12px;font:11px/1.45 Arial,sans-serif}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='dimensions'] .rm-earth-info-fact{margin:3px 0 0;gap:7px;align-items:baseline;white-space:nowrap}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='dimensions'] .rm-earth-info-fact b{font-weight:600}
#map#map#map#map#map :is(.rm-earth-graticule-facts,.rm-earth-map-info-panel[data-compact-legend='dimensions'])>.rm-mini-panel-header{margin-bottom:0;text-transform:uppercase;letter-spacing:.5px}
@media(max-width:599px){#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='dimensions']{width:min(158px,calc(100vw - 24px));padding:7px 8px;font-size:10px}}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='night']{width:min(180px,calc(100vw - 24px));padding:10px}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='rail'] .rm-earth-extra-row{grid-template-columns:26px max-content;gap:6px;margin:4px 0}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='terrain'] h3{white-space:nowrap}
#map>.rm-earth-map-info .rm-earth-geology-age{text-align:right}
#map>.rm-earth-map-info :is(.rm-earth-soil-legend,.rm-earth-land-legend) .rm-earth-land-row{grid-template-columns:12px max-content;gap:5px}
#map>.rm-earth-map-info .rm-earth-climate-group .rm-earth-climate-row{grid-template-columns:12px 26px max-content;gap:4px}
#map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='terrain']{padding:6px 8px}
#map>.rm-earth-map-info .rm-earth-terrain-legend .rm-earth-relief-layout{padding:2px 0}
#map>.rm-earth-map-info .rm-earth-terrain-legend .rm-earth-relief-scale{width:12px}
#map>.rm-earth-map-info .rm-earth-relief-ticks.rm-earth-terrain-ticks{height:146px;font-size:10px}
#map>.rm-earth-map-info .rm-earth-temp-layout{padding:9px 0}
#map>.rm-earth-map-info .rm-earth-relief-ticks.rm-earth-temp-ticks{position:relative;width:28px;height:176px}
#map>.rm-earth-map-info .rm-earth-relief-ticks.rm-earth-temp-ticks span{position:absolute;transform:translateY(-50%);white-space:nowrap}
#map>.rm-earth-map-info [hidden]{display:none!important}
#map>.rm-earth-map-info h3{margin:0 0 9px;font:700 12px/1.3 Arial,sans-serif;letter-spacing:.5px;text-transform:uppercase}
#map>.rm-earth-map-info h4{margin:8px 0 4px;font:700 11px/1.3 Arial,sans-serif}
#map>.rm-earth-map-info .rm-earth-climate-row{display:grid;grid-template-columns:12px 30px 1fr;gap:5px;align-items:center;margin:3px 0;font-size:11px}
#map>.rm-earth-map-info .rm-earth-climate-swatch{display:block;width:11px;height:11px;border:1px solid #0003;border-radius:2px;box-sizing:border-box}
#map>.rm-earth-map-info .rm-earth-climate-credit{display:block;font-size:10px;color:#52735e;margin-top:8px}
#map>.rm-earth-map-info .rm-earth-map-info-panel:has(:is(.rm-earth-climate-legend,.rm-earth-soil-legend,.rm-earth-land-legend,.rm-earth-geology-legend,.rm-earth-temp-legend,.rm-earth-terrain-legend,.rm-earth-night-legend,.rm-earth-extra-legend,.rm-earth-thematic-legend):not([hidden]))>.rm-earth-info-dimensions{border-top:1px solid #0002;margin-top:12px;padding-top:12px}
#map>.rm-earth-map-info .rm-earth-extra-row{display:grid;grid-template-columns:28px 1fr;gap:8px;align-items:center;margin:5px 0;font-size:11px}
#map>.rm-earth-map-info .rm-earth-extra-symbol{display:block;width:26px;height:13px;box-sizing:border-box}
 #map>.rm-earth-map-info .rm-earth-map-info-panel[data-compact-legend='thematic']{width:min(235px,calc(100vw - 24px));padding:10px}
#map>.rm-earth-map-info .rm-earth-thematic-legend:not(:first-child){margin-bottom:8px}
#map>.rm-earth-map-info .rm-earth-thematic-legend .rm-earth-extra-row{grid-template-columns:58px 1fr;gap:6px}
#map>.rm-earth-map-info .rm-earth-thematic-symbols{display:flex;flex-wrap:wrap;gap:2px;align-items:center}
#map>.rm-earth-map-info .rm-earth-thematic-symbols .rm-earth-extra-symbol{width:12px;height:12px;flex:none;margin:0}
#map>.rm-earth-map-info .rm-earth-thematic-symbols .rm-earth-extra-line{height:0;border-top-width:3px}
#map>.rm-earth-map-info .rm-earth-thematic-symbols .rm-earth-extra-point{width:10px;height:10px;border:1px solid #26343c;border-radius:50%}
#map>.rm-earth-map-info .rm-earth-thematic-symbols .rm-earth-extra-outline{border:2px solid;border-radius:2px}
#map>.rm-earth-map-info .rm-earth-thematic-symbols .rm-earth-extra-selection{border-width:3px;border-radius:50%}
#map>.rm-earth-map-info .rm-earth-extra-area{border:1px solid #0003;border-radius:2px}
#map>.rm-earth-map-info :is(.rm-earth-extra-line,.rm-earth-extra-dash,.rm-earth-extra-road){height:0;border-top:3px solid;margin:6px 0}
#map>.rm-earth-map-info .rm-earth-extra-dash{border-top-style:dashed}
#map>.rm-earth-map-info .rm-earth-extra-road{outline:1px solid #888}
#map>.rm-earth-map-info .rm-earth-extra-text{font-weight:bold;text-align:center}
#map>.rm-earth-map-info .rm-earth-extra-selection{width:17px;height:17px;border:4px solid;border-radius:50%;box-shadow:0 0 0 1px #65634d,inset 0 0 0 1px #65634d;margin-left:4px}
#map>.rm-earth-map-info .rm-earth-night-graphic{background:#080e21;border-radius:4px;overflow:hidden;border:1px solid #0003}
#map>.rm-earth-map-info .rm-earth-night-graphic svg{display:block;width:100%;height:auto}
#map>.rm-earth-map-info .rm-earth-night-labels{display:flex;justify-content:space-between;gap:4px;margin-top:5px;font-size:10px;font-weight:600}
#map>.rm-earth-map-info .rm-earth-relief-layout{display:flex;gap:8px;align-items:stretch;padding:5px 0}
#map>.rm-earth-map-info .rm-earth-relief-scale{width:24px;border:1px solid #0003;border-radius:3px;box-sizing:border-box}
#map>.rm-earth-map-info .rm-earth-relief-ticks{display:flex;flex-direction:column;justify-content:space-between;font-size:11px;line-height:1;height:142px;font-variant-numeric:tabular-nums}
#map>.rm-earth-map-info .rm-earth-relief-ticks span{position:relative}
#map>.rm-earth-map-info .rm-earth-relief-ticks span:before{content:'';position:absolute;left:-8px;top:50%;width:5px;border-top:1px solid #657067}
#map>.rm-earth-map-info .rm-earth-land-row{grid-template-columns:12px 1fr}
#map>.rm-earth-map-info .rm-earth-geology-legend{display:grid;grid-template-columns:12px max-content max-content;column-gap:6px}
#map>.rm-earth-map-info .rm-earth-geology-legend h3{grid-column:1/-1}
#map>.rm-earth-map-info .rm-earth-geology-row{grid-column:1/-1;grid-template-columns:subgrid;gap:6px}
#map>.rm-earth-map-info .rm-earth-geology-age{color:#5c6861;font-size:10px;font-variant-numeric:tabular-nums;white-space:nowrap}
#map>.rm-earth-map-info .rm-earth-geology-note{font-size:10px;margin-top:8px;color:#5c6861}
#map>.rm-earth-map-info :is(.rm-earth-soil-legend,.rm-earth-temp-legend) img{display:block;max-width:100%;height:auto;background:#fff;border-radius:3px}
#map>.rm-earth-map-info .rm-earth-soil-status{font-size:11px}
#map>.rm-earth-map-info .rm-earth-soil-fallback{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:8px}
#map>.rm-earth-map-info .rm-earth-info-fact{display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-variant-numeric:tabular-nums}
body.rm-ui-hidden #map>.rm-earth-map-info,#map:has(>.rm-popup-docked)>.rm-earth-map-info,#map.rm-mobile-detail-sheet-open>.rm-earth-map-info{display:none!important}
@media (min-width:791px) and (min-height:521px),(min-width:1101px){body.earth:not(.rm-ui-right) #map>.rm-earth-map-info{right:10px;bottom:54px}body.earth #map>.rm-earth-map-info .rm-earth-map-info-panel{margin-right:0;max-height:calc(100dvh - 320px)}}
@media(max-width:600px){#map>.rm-earth-map-info{right:8px;bottom:56px}#map>.rm-earth-map-info .rm-earth-map-info-panel{max-height:calc(100dvh - 160px)}}
`;document.head.appendChild(infoStyle);
  function syncInfoFrame(){if(document.hidden){if(infoFrame)cancelAnimationFrame(infoFrame);infoFrame=0;}else if(!infoFrame){lastInfoFrame=-Infinity;infoFrame=requestAnimationFrame(globeFrame);}}
  document.addEventListener('visibilitychange',syncInfoFrame);syncInfoFrame();

  window.rmEarthGraticule = {active, available, toggle, draw, afterGlobeRender};
})();

