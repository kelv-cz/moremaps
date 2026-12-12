/* Earth Time Zones (v=61). Lazy, shared IANA polygon layer for the flat map and globe.
   Boundaries: timezone-boundary-builder / OpenStreetMap (ODbL).
   Current civil offsets are computed from the browser's IANA timezone rules. */
(function(){
 'use strict';
 const ID='61', DEG=Math.PI/180, DATA='/data/timezones.geojson', CREDIT='Time zone boundaries © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> (ODbL)';
 const COLORS=['#96bdce','#e4ba98','#a8c9a6','#c9b9de','#e0d29e','#9dcac2','#dbaebc','#adbfdf','#d4c3a9','#b5cda0','#c8acd2'];
 const root=document.getElementById('map');if(!root)return;
 const cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang)||/^\/cz(?:\/|$)/.test(location.pathname);
 const tr=(en,cz)=>cs()?cz:en;
 const earth=()=>window.RMRouteIdentity?.resolve(location.href)?.key==='earth'||/^\/(?:cz\/)?(?:earth|countries|eez|flags|coats)(?:\/|$)/.test(location.pathname)||location.pathname==='/';
 const ids=()=>String(new URLSearchParams(location.search).get('v')||'').split('-');
 const active=()=>earth()&&ids().includes(ID);
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const merc=lat=>Math.asinh(Math.tan(clamp(lat,-85.05112878,85.05112878)*DEG))/DEG;
 const wrap=lon=>((lon+180)%360+360)%360-180;
 const oceanId=h=>h===0?'Etc/UTC':'Etc/GMT'+(h>0?'-':'+')+Math.abs(h);
 const oceanOffset=id=>id==='Etc/UTC'?0:/^Etc\/GMT[+-]\d+$/.test(id)?-Number(id.slice(7))*60:null;
 const stamp=()=>Math.floor(Date.now()/60000);
 const offsetText=m=>Number.isFinite(m)?'UTC'+(m<0?'−':'+')+String(Math.floor(Math.abs(m)/60)).padStart(2,'0')+':'+String(Math.abs(m)%60).padStart(2,'0'):'UTC ?';
 const timeText=(m,minute=stamp())=>Number.isFinite(m)?new Date((minute+m)*60000).toISOString().slice(11,16):'—';
 let data=null,source=null,load=null,loadError='',retryAt=0,polygons=[],zones=new Map(),formats=new Map(),offsets=new Map(),colors=new Map(),minute=-1,revision=0;
 let owner=null,canvas=null,ctx=null,mesh=null,texture=null,atlas=null,atlasKey='',frameKey='',raf=0,card=null,cardKey='',selected='',down=null,creditOn=false,hover=null,hoverStamp=0;
 const hit=document.createElement('canvas').getContext('2d');
 function readOffset(id,date){
  const n=oceanOffset(id);if(n!==null)return n;
  try{
   let f=formats.get(id);if(!f){f=new Intl.DateTimeFormat('en-GB',{timeZone:id,hour:'2-digit',minute:'2-digit',timeZoneName:'longOffset'});formats.set(id,f);}
   const z=f.formatToParts(date).find(p=>p.type==='timeZoneName')?.value||'';
   if(z==='GMT'||z==='UTC')return 0;
   const m=/^(?:GMT|UTC)([+\u2212-])(\d{1,2})(?::(\d{2}))?$/.exec(z);
   return m?(m[1]==='+'?1:-1)*(Number(m[2])*60+Number(m[3]||0)):null;
  }catch(e){return null;}
 }
 function refreshOffsets(){
  const now=stamp();if(now===minute)return;
  minute=now;const date=new Date(now*60000),next=new Map();
  zones.forEach((v,id)=>next.set(id,readOffset(id,date)));
  const changed=next.size!==offsets.size||[...next].some(([id,m])=>offsets.get(id)!==m);
  if(changed){
   offsets=next;const values=[...new Set([...next.values()].filter(Number.isFinite))].sort((a,b)=>a-b);
   colors=new Map(values.map((m,i)=>[m,COLORS[i%COLORS.length]]));revision++;
  }
 }
 function color(id){return colors.get(offsets.get(id))||'#b9bdbb';}
 function normalizeRing(ring,anchor){
  let prev=anchor,prevLat=ring[0]?.[1]||0;
  return ring.map(p=>{
   let x=Number(p[0]),y=clamp(Number(p[1]),-90,90);
   // Preserve the deliberately global edge along a pole; unwrap only seam jumps.
   const pole=Math.abs(x-prev)>359&&Math.abs(y)>85&&Math.abs(prevLat)>85;
   if(!pole){while(x-prev>180)x-=360;while(x-prev< -180)x+=360;}
   prev=x;prevLat=y;return [x,y];
  });
 }
 function polygon(id,rings,nautical=false){
  if(!rings?.[0]||rings[0].length<4)return null;
  let min=Infinity,max=-Infinity,south=Infinity,north=-Infinity,area=0;
  const anchor=Number(rings[0][0][0]),rr=rings.filter(r=>r.length>=4).map(r=>normalizeRing(r,anchor));
  const flat=new Path2D(),sphere=new Path2D();
  rr.forEach((r,ri)=>{
   let a=0;
   r.forEach(([x,y],i)=>{
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    if(!ri){min=Math.min(min,x);max=Math.max(max,x);south=Math.min(south,y);north=Math.max(north,y);const n=r[(i+1)%r.length];a+=x*n[1]-n[0]*y;}
    if(i){flat.lineTo(x,-merc(y));sphere.lineTo(x,-y);}
    else{flat.moveTo(x,-merc(y));sphere.moveTo(x,-y);}
   });
   flat.closePath();sphere.closePath();if(!ri)area=Math.abs(a)/2;
  });
  if(!Number.isFinite(min)||max<=min||north<=south)return null;
  // Find a genuinely interior label position via even-odd scanline intervals.
  // This avoids ocean labels on land and centroids outside concave polygons.
  let label=null,best=0;
  for(let i=1;i<=9;i++){
   const y=south+(north-south)*i/10,xx=[];
   for(const r of rr)for(let j=0,k=r.length-1;j<r.length;k=j++){
    const a=r[k],b=r[j];if((a[1]>y)!==(b[1]>y))xx.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
   }
   xx.sort((a,b)=>a-b);
   for(let j=0;j+1<xx.length;j+=2){
    const span=xx[j+1]-xx[j],score=span*Math.max(.12,Math.cos(y*DEG))*(.8+.2*Math.sin(i*Math.PI/10));
    if(score>best){best=score;label={lon:(xx[j]+xx[j+1])/2,lat:y,span};}
   }
  }
  return {id,flat,sphere,min,max,south,north,top:-merc(north),bottom:-merc(south),area,label,nautical};
 }
 function prepare(d){
  if(d?.type!=='FeatureCollection'||!Array.isArray(d.features)||d.features.length<50)throw Error('Invalid timezone dataset');
  const ps=[],zs=new Map();
  function add(id,rings,nautical=false){
   const p=polygon(id,rings,nautical);if(!p)return;
   ps.push(p);if(!zs.has(id))zs.set(id,{id,nautical,polygons:[]});const z=zs.get(id);z.polygons.push(p);if(!nautical)z.nautical=false;
  }
  // The compact 2023 starter data is land-only. Its open-ocean bands are
  // expressly schematic nautical offsets, never represented as civil borders.
  if(!d.source?.oceans)for(let h=-12;h<=12;h++){
   const left=Math.max(-180,h*15-7.5),right=Math.min(180,h*15+7.5);
   add(oceanId(h),[[[left,-90],[right,-90],[right,90],[left,90],[left,-90]]],true);
  }
  for(const f of d.features){
   const id=f.properties?.tzid,g=f.geometry;if(typeof id!=='string'||!g)continue;
   if(g.type==='Polygon')add(id,g.coordinates);
   else if(g.type==='MultiPolygon')for(const p of g.coordinates)add(id,p);
  }
  if(zs.size<50||!ps.length)throw Error('Incomplete timezone polygons');
  ps.sort((a,b)=>Number(b.nautical)-Number(a.nautical)||b.area-a.area);
  polygons=ps;zones=zs;source=d.source||{name:'Timezone Boundary Builder',version:'unknown',oceans:true};
  data=d;minute=-1;revision++;refreshOffsets();
 }
 function ensure(){
  if(data||load||Date.now()<retryAt)return;
  loadError='';load=fetch(DATA,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json();}).then(prepare).catch(e=>{loadError=String(e.message||e);retryAt=Date.now()+15000;console.warn('Moremaps time zones:',e);}).finally(()=>{load=null;cardKey='';if(active())start();});
 }
 function scene(){
  const m=window.map;if(!m)return null;
  if(window.rmEarthGlobeOptions?.isGlobe()||ids().includes('1')||ids().includes('8')){
   return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&m.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
  }
  const f=window.layer_earth_2d;
  return f&&m.hasLayer(f)&&f._container&&f._flatCenter&&typeof f._ppu==='function'?f:null;
 }
 const globe=g=>!g?false:!g._flatCenter;
 function clearMesh(){
  if(mesh){mesh.parent?.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();texture?.dispose();if(owner)owner.__rmGlobeTilesDirty=true;}
  mesh=null;texture=null;
 }
 function detach(){
  clearMesh();
  if(owner){owner._container?.removeEventListener('pointerdown',onDown,true);owner._container?.removeEventListener('pointerup',onUp,true);owner._container?.removeEventListener('pointercancel',onCancel,true);owner._container?.removeEventListener('pointermove',onMove,true);owner._container?.removeEventListener('pointerleave',hideHover,true);}
  canvas?.remove();hover?.remove();hover=null;canvas=null;ctx=null;owner=null;down=null;frameKey='';
 }
 function attach(g){
  if(owner===g&&canvas?.parentNode===g._container)return;
  detach();owner=g;canvas=document.createElement('canvas');canvas.className='rm-earth-timezones-canvas';canvas.setAttribute('aria-hidden','true');
  canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;';
  g._container.appendChild(canvas);ctx=canvas.getContext('2d');
  g._container.addEventListener('pointerdown',onDown,true);g._container.addEventListener('pointerup',onUp,true);g._container.addEventListener('pointercancel',onCancel,true);g._container.addEventListener('pointermove',onMove,true);g._container.addEventListener('pointerleave',hideHover,true);
 }
 function canvasSize(){
  const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(devicePixelRatio||1,2);
  if(!w||!h)return null;
  const pw=Math.round(w*r),ph=Math.round(h*r);
  if(canvas.width!==pw)canvas.width=pw;if(canvas.height!==ph)canvas.height=ph;
  ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h);return {w,h,r};
 }
 function drawShape(c,p,path,dx,scale,selectedZone){
  c.save();c.translate(dx,0);c.fillStyle=color(p.id);
  c.globalAlpha=p.nautical?.23:selectedZone?.84:.68;c.fill(path,'evenodd');
  c.globalAlpha=selectedZone?1:p.nautical?.25:.45;c.strokeStyle=selectedZone?'#ffeb00':'#526560';c.lineWidth=(selectedZone?2.3:p.nautical?.65:.7)/scale;c.lineJoin='round';c.stroke(path);c.restore();
 }
 function drawFlat(g,s){
  const {w,h,r}=s,p=g._ppu(),cx=g._flatCenter.x,cy=g._flatCenter.z;
  if(!p)return;
  ctx.save();ctx.setTransform(p*r,0,0,p*r,(w/2-cx*p)*r,(h/2-cy*p)*r);
  ctx.beginPath();ctx.rect(-180,-180,360,360);ctx.clip();
  const west=cx-w/(2*p),east=cx+w/(2*p),top=cy-h/(2*p),bottom=cy+h/(2*p);
  function paint(z){
   if(z.bottom<top||z.top>bottom)return;
   for(const dx of [-360,0,360])if(z.max+dx>=west&&z.min+dx<=east)drawShape(ctx,z,z.flat,dx,p,z.id===selected);
  }
  for(const z of polygons)if(z.id!==selected)paint(z);
  for(const z of zones.get(selected)?.polygons||[])paint(z);
  ctx.restore();ctx.setTransform(r,0,0,r,0,0);
  labels(s,z=>{
   const a=z.label;if(!a)return null;const lon=wrap(a.lon);
   return {x:w/2+(lon-cx)*p,y:h/2+(-merc(a.lat)-cy)*p,span:a.span*p,priority:z.area};
  });
 }
 function makeAtlas(width){
  const c=document.createElement('canvas');c.width=width;c.height=width/2;const x=c.getContext('2d');
  const p=width/360;x.setTransform(p,0,0,p,width/2,c.height/2);
  function paint(z){for(const dx of [-360,0,360])if(z.max+dx>=-180&&z.min+dx<=180)drawShape(x,z,z.sphere,dx,p,z.id===selected);}
  for(const z of polygons)if(z.id!==selected)paint(z);
  for(const z of zones.get(selected)?.polygons||[])paint(z);
  return c;
 }
 function globeMesh(g){
  if(!window.THREE||!g._group||!g._renderer)return;
  const width=Math.min(g._renderer.capabilities?.maxTextureSize||4096,innerWidth<800?2048:4096);
  const key=[width,revision,selected].join('|');
  if(atlasKey!==key||!atlas){atlas=makeAtlas(width);atlasKey=key;}
  if(mesh?.parent!==g._group)clearMesh();
  if(!mesh){
   texture=new THREE.CanvasTexture(atlas);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;
   mesh=new THREE.Mesh(new THREE.SphereGeometry(1.002,160,96),new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.FrontSide,depthWrite:false,alphaTest:.005}));
   mesh.name='rmTimeZonesSphere';mesh.renderOrder=3.6;mesh.raycast=function(){};g._group.add(mesh);g.__rmGlobeTilesDirty=true;
  }else if(texture.image!==atlas){texture.image=atlas;texture.needsUpdate=true;g.__rmGlobeTilesDirty=true;}
 }
 function vector(lon,lat){
  const a=(lon+180)*DEG,b=lat*DEG;return new THREE.Vector3(-Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b));
 }
 function drawGlobe(g,s){
  if(!window.THREE)return;
  const cam=g._group.worldToLocal(g._camera.getWorldPosition(new THREE.Vector3())),{w,h}=s;
  function project(v){
   if(v.dot(cam)<=1.00001)return null;
   const q=g._group.localToWorld(v.clone()).project(g._camera);
   return {x:(q.x+1)*w/2,y:(1-q.y)*h/2};
  }
  labels(s,z=>{
   const a=z.label;if(!a)return null;const p=project(vector(a.lon,a.lat));if(!p)return null;
   const end=project(vector(a.lon+Math.min(15,a.span/2),a.lat));
   return {...p,span:end?Math.hypot(end.x-p.x,end.y-p.y)*2:0,priority:z.area};
  });
 }
 function labels(s,project){
  const {w,h}=s,placed=[],seen=new Set(),candidates=[];
  for(const z of polygons){
   if(!z.label||z.area<.04&&z.id!==selected)continue;
   const p=project(z);if(!p||p.x<35||p.y<45||p.x>w-35||p.y>h-35)continue;
   if(p.span<38&&z.id!==selected)continue;
   // Ocean fallback labels are not placed over a civil zone.
   if(z.nautical&&pick(z.label.lon,z.label.lat,false)?.id!==z.id)continue;
   candidates.push({z,p});
  }
  candidates.sort((a,b)=>Number(b.z.id===selected)-Number(a.z.id===selected)||b.p.span-a.p.span||b.z.area-a.z.area);
  for(const {z,p} of candidates){
   if(placed.length>=Math.min(46,Math.max(8,Math.floor(w*h/15000))))break;
   if(seen.has(z.id))continue;
   const m=offsets.get(z.id),label=offsetText(m),local=timeText(m),sel=z.id===selected,small=p.span<75&&!sel;
   ctx.font='600 11px Arial,Helvetica,sans-serif';const width=Math.max(54,ctx.measureText(label).width+14),height=small?19:33;
   const x=p.x-width/2,y=p.y-height/2;
   if(placed.some(b=>x<b.x+b.w+5&&x+width+5>b.x&&y<b.y+b.h+4&&y+height+4>b.y))continue;
   seen.add(z.id);placed.push({x,y,w:width,h:height});ctx.save();
   ctx.beginPath();if(ctx.roundRect)ctx.roundRect(x,y,width,height,4);else ctx.rect(x,y,width,height);
   ctx.fillStyle=sel?'#fff000':'rgba(255,255,255,.92)';ctx.fill();ctx.strokeStyle=sel?'#655b23':'rgba(49,72,72,.25)';ctx.lineWidth=sel?1.5:.65;ctx.stroke();
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#24342f';ctx.fillText(label,p.x,small?p.y:y+10);
   if(!small){ctx.font='11px Arial,Helvetica,sans-serif';ctx.fillStyle='#4b5957';ctx.fillText(local,p.x,y+24);}
   ctx.restore();
  }
 }
 function pick(lon,lat,civilOnly=false){
  lon=wrap(lon);if(!hit)return null;
  for(let i=polygons.length-1;i>=0;i--){
   const z=polygons[i];if(civilOnly&&z.nautical||lat<z.south||lat>z.north)continue;
   for(const dx of [-360,0,360])if(lon+dx>=z.min&&lon+dx<=z.max&&hit.isPointInPath(z.sphere,lon+dx,-lat,'evenodd'))return z;
  }
  return null;
 }
 function point(e){
  if(!owner)return null;
  if(!globe(owner)){
   const r=owner._container.getBoundingClientRect(),p=owner._ppu(),x=owner._flatCenter.x+(e.clientX-r.left-r.width/2)/p,y=owner._flatCenter.z+(e.clientY-r.top-r.height/2)/p;
   if(x< -180||x>180||y< -180||y>180)return null;
   return {lng:x,lat:Math.atan(Math.sinh(-y*DEG))/DEG};
  }
  if(typeof owner._latLngFromEvent==='function')return owner._latLngFromEvent(e);
  if(!window.THREE)return null;
  const r=owner._renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),owner._camera);
  const p=ray.ray.clone().applyMatrix4(new THREE.Matrix4().copy(owner._group.matrixWorld).invert()).intersectSphere(new THREE.Sphere(new THREE.Vector3(),1),new THREE.Vector3());
  return p?{lat:Math.asin(clamp(p.y,-1,1))/DEG,lng:wrap(Math.atan2(p.z,-p.x)/DEG-180)}:null;
 }
 function mapGesture(e){
  return !active()||!data||e.button>0||window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.()||e.target.closest?.('button,a,input,label,.mm-control,.rm-popup-docked,.rm-mobile-detail-sheet,.rm-timezones-card,.rm-lightbox,.rm-earth-satellite-popup');
 }
 function hideHover(){if(hover)hover.hidden=true;}
 function onDown(e){hideHover();down=mapGesture(e)?null:{id:e.pointerId,x:e.clientX,y:e.clientY};}
 function onMove(e){
  if(down&&e.pointerId===down.id&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down=null;
  if(e.pointerType==='touch'||e.buttons||down||mapGesture(e)){hideHover();return;}
  if(performance.now()-hoverStamp<65)return;hoverStamp=performance.now();
  const ll=point(e),z=ll&&pick(ll.lng,ll.lat);if(!z){hideHover();return;}
  if(!hover){hover=document.createElement('span');hover.className='rm-tz-hover';owner._container.appendChild(hover);}
  const rect=owner._container.getBoundingClientRect(),m=offsets.get(z.id);
  hover.textContent=offsetText(m)+' · '+timeText(m);hover.hidden=false;
  hover.style.left=clamp(e.clientX-rect.left+13,4,Math.max(4,rect.width-hover.offsetWidth-4))+'px';
  hover.style.top=clamp(e.clientY-rect.top+16,4,Math.max(4,rect.height-hover.offsetHeight-4))+'px';
 }
 function onCancel(){down=null;hideHover();}
 function writeSelection(id){
  const q=new URLSearchParams(location.search);if(id)q.set('tz',id);else q.delete('tz');
  history.replaceState(history.state,'',location.pathname+(q.size?'?'+q.toString():'')+location.hash);
 }
 function onUp(e){
  const d=down;down=null;if(!d||d.id!==e.pointerId||mapGesture(e)||Math.hypot(e.clientX-d.x,e.clientY-d.y)>6)return;
  const ll=point(e),z=ll&&pick(ll.lng,ll.lat);if(!z)return;
  selected=z.id;writeSelection(selected);frameKey='';cardKey='';
 }
 function ensureCard(){
  if(card?.isConnected)return;
  card=document.createElement('section');card.className='rm-timezones-card';card.setAttribute('aria-label',tr('Time zones','Časová pásma'));root.appendChild(card);
  card.addEventListener('pointerdown',e=>e.stopPropagation());card.addEventListener('click',e=>e.stopPropagation());card.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
 }
 function renderCard(){
  ensureCard();const key=[selected,minute,revision,loadError,!!data,cs()].join('|');if(cardKey===key)return;cardKey=key;
  card.replaceChildren();
  const make=(tag,cls,value)=>{const e=document.createElement(tag);e.className=cls;if(value!==undefined)e.textContent=value;return e;};
  const header=make('div','rm-tz-head');header.append(make('strong','',tr('Time Zones','Časová pásma')));
  header.append(make('span','rm-tz-utc',timeText(0)+' UTC'));card.append(header);
  if(!data){card.append(make('p','',loadError?tr('Data unavailable · retrying','Data nedostupná · opakuji načtení'):tr('Loading boundaries…','Načítání hranic…')));return;}
  if(selected&&zones.has(selected)){
   const z=zones.get(selected),m=offsets.get(selected),row=make('div','rm-tz-selected');
   const dot=make('span','rm-tz-dot');dot.style.background=color(selected);row.append(dot,make('span','',offsetText(m)),make('strong','',timeText(m)));
   const close=make('button','rm-tz-close','×');close.type='button';close.title=tr('Clear selection','Zrušit výběr');close.setAttribute('aria-label',close.title);close.onclick=()=>{selected='';writeSelection('');frameKey='';cardKey='';};row.append(close);card.append(row);
   card.append(make('div','rm-tz-name',z.nautical?tr('Nominal ocean time zone','Orientační námořní pásmo'):tr('Representative IANA group: ','Reprezentativní skupina IANA: ')+selected));
  }else{
   const row=make('div','rm-tz-palette');
   const values=[...colors.keys()].sort((a,b)=>a-b);
   values.forEach(m=>{const e=make('span','');e.style.background=colors.get(m);e.title=offsetText(m);row.append(e);});card.append(row);
   card.append(make('div','rm-tz-range',offsetText(values[0])+'  —  '+offsetText(values.at(-1))));
   card.append(make('p','',tr('Current UTC offsets · includes daylight saving','Aktuální posuny UTC · včetně letního času')));
   if(!source?.oceans)card.append(make('p','rm-tz-note',tr('Ocean bands are schematic.','Pásma na oceánech jsou orientační.')));
  }
  const link=make('a','rm-tz-credit',tr('OSM boundaries','Hranice OSM')+' · '+String(source?.version||''));link.href=source?.url?.startsWith('https://github.com/evansiroky/timezone-boundary-builder')?source.url:'https://github.com/evansiroky/timezone-boundary-builder';link.target='_blank';link.rel='noopener';card.append(link);
 }
 function attribute(on){
  if(creditOn===on)return;creditOn=on;
  if(on)window.map?.attributionControl?.addAttribution(CREDIT);else window.map?.attributionControl?.removeAttribution(CREDIT);
 }
 function stop(){
  if(raf)cancelAnimationFrame(raf);raf=0;detach();card?.remove();card=null;cardKey='';atlas=null;atlasKey='';attribute(false);
 }
 function tick(){
  raf=0;if(!active()||document.hidden){stop();return;}
  raf=requestAnimationFrame(tick);
  ensure();refreshOffsets();const sel=new URLSearchParams(location.search).get('tz')||'';
  if(sel!==selected){selected=sel;frameKey='';cardKey='';}
  renderCard();const g=scene();if(!g||!data){if(owner)detach();return;}
  attach(g);attribute(true);if(globe(g))globeMesh(g);
  const key=globe(g)?[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements].join('|'):[canvas.clientWidth,canvas.clientHeight,devicePixelRatio,revision,minute,selected,g._flatCenter.x,g._flatCenter.z,g._ppu()].join('|');
  if(key===frameKey)return;frameKey=key;const s=canvasSize();if(!s)return;
  if(globe(g))drawGlobe(g,s);else drawFlat(g,s);
 }
 function start(){if(!active()||document.hidden){stop();return;}if(!raf)raf=requestAnimationFrame(tick);}
 function sync(){
  if(active()){ensure();start();}
  else{if(owner||card||raf)stop();if(earth()&&new URLSearchParams(location.search).has('tz'))writeSelection('');selected='';}
 }
 const style=document.createElement('style');style.textContent=String.raw`
.rm-tz-hover{position:absolute;z-index:5;pointer-events:none;padding:5px 8px;border-radius:4px;background:rgba(255,255,253,.97);border:1px solid rgba(58,70,62,.3);box-shadow:0 1px 5px rgba(18,30,35,.18);color:#24342f;font:12px/1.2 Arial,sans-serif;white-space:nowrap;font-variant-numeric:tabular-nums}.rm-tz-hover[hidden],body.rm-ui-hidden .rm-tz-hover{display:none!important}
#map>.rm-timezones-card{position:absolute;right:10px;bottom:67px;z-index:840;box-sizing:border-box;width:235px;max-width:calc(100vw - 20px);padding:10px 12px;border:1px solid rgba(58,70,62,.24);border-radius:8px;background:rgba(255,255,253,.97);box-shadow:0 2px 9px rgba(18,30,35,.18);color:#24342f;font:12px/1.35 Arial,Helvetica,sans-serif;pointer-events:auto}
#map>.rm-timezones-card .rm-tz-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
#map>.rm-timezones-card .rm-tz-head strong{font-size:13px;font-weight:600}
#map>.rm-timezones-card .rm-tz-utc{font-size:11px;font-variant-numeric:tabular-nums;color:#586762}
#map>.rm-timezones-card .rm-tz-palette{display:flex;overflow:hidden;border-radius:4px;height:12px;border:1px solid #adbcb5}
#map>.rm-timezones-card .rm-tz-palette span{flex:1}
#map>.rm-timezones-card .rm-tz-range{font-size:10px;color:#586762;margin-top:4px}
#map>.rm-timezones-card p{margin:5px 0 0;font-size:11px}
#map>.rm-timezones-card .rm-tz-note{color:#65736e;font-size:10px}
#map>.rm-timezones-card .rm-tz-credit{display:inline-block;margin-top:7px;color:#38645f;font-size:10px;text-decoration:none}
#map>.rm-timezones-card .rm-tz-selected{display:flex;align-items:center;gap:6px;min-height:26px;font-variant-numeric:tabular-nums}
#map>.rm-timezones-card .rm-tz-selected strong{font-size:19px;font-weight:600;margin-left:auto}
#map>.rm-timezones-card .rm-tz-dot{width:12px;height:12px;border-radius:3px;border:1px solid #83928b;flex:none}
#map>.rm-timezones-card .rm-tz-close{width:24px;height:24px;border:0;border-radius:4px;background:transparent;color:#43534c;font:20px/24px Arial;cursor:pointer;padding:0}
#map>.rm-timezones-card .rm-tz-close:hover{background:#e7eae4}
#map>.rm-timezones-card .rm-tz-name{margin-top:5px;overflow-wrap:anywhere;color:#53625b}
body.rm-ui-hidden #map>.rm-timezones-card,#map:has(>.rm-popup-docked)>.rm-timezones-card,#map.rm-mobile-detail-sheet-open>.rm-timezones-card{display:none!important}
@media(max-width:790px){#map>.rm-timezones-card{bottom:54px;right:8px;width:190px;padding:8px 9px;font-size:11px}}
`;document.head.appendChild(style);
 window.rmEarthTimeZones={active,available:earth,stats:()=>({ready:!!data,features:data?.features.length||0,polygons:polygons.length,zones:zones.size,source,offsets:colors.size,selected,projection:owner?(globe(owner)?'3d':'2d'):null,error:loadError}),offset:(id)=>readOffset(id,new Date()),pick:(lat,lng)=>pick(lng,lat)?.id||null,sync};
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);
 window.addEventListener('rmroute',sync);window.addEventListener('popstate',sync);window.addEventListener('rm-earth-globe-options',sync);
 document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);
 window.addEventListener('pageshow',sync);window.addEventListener('focus',sync);sync();
})();
