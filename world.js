/* OSM High spatial country LOD. Canonical Moremaps IDs and metadata. */
(function(){'use strict';
const ROOT='/data/countries-osm/', MIN=7, STEP=1.40625;
let index=null,catalog=null,indexRequest=null,retryAt=0,cacheVertices=0;
const cache=new Map(),states=new WeakMap(),originals=new WeakMap(),lookups=new WeakMap(),sourceMaps=new WeakMap(),waiting=new Set(),failed=new Map();
const id=f=>String(f?.properties?.id||'');
const original=f=>originals.get(f)||f;
function wake(s){s._dirty=true;s.__rmGlobeTilesDirty=true;}
async function json(url,signal){
 const r=await fetch(ROOT+url,{signal});
 if(!r.ok)throw Error(url+' HTTP '+r.status);
 const bytes=new Uint8Array(await r.arrayBuffer());
 if(bytes[0]===31&&bytes[1]===139){
  if(typeof DecompressionStream!=='function')throw Error('Gzip decompression unavailable');
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
 }
 return JSON.parse(new TextDecoder().decode(bytes));
}
function loadIndex(scene){
 if(index&&catalog)return Promise.resolve(true);
 if(Date.now()<retryAt)return Promise.resolve(false);
 waiting.add(scene);
 if(indexRequest)return indexRequest;
 indexRequest=(async()=>{
  const i=await json('index.json');
  if(i.version!==2||i.grid?.step!==STEP||i.cells!=='cells.json.gz'||!i.countries)throw Error('Invalid OSM index');
  const c=await json(i.cells);
  if(!c||Array.isArray(c)||typeof c!=='object')throw Error('Invalid OSM tile catalog');
  index=i;catalog=c;return true;
 })().catch(e=>{retryAt=Date.now()+30000;console.warn('Moremaps OSM country data unavailable',e);return false;}).finally(()=>{indexRequest=null;waiting.forEach(wake);waiting.clear();});
 return indexRequest;
}
function sourceMap(source){
 let m=sourceMaps.get(source);
 if(!m||m.features!==source.features||m.length!==source.features.length){
  m={features:source.features,length:source.features.length,map:new Map(source.features.map(f=>[id(f),f]))};sourceMaps.set(source,m);
 }
 return m.map;
}
function intersects(b,v){return b[0]<=v[2]&&b[2]>=v[0]&&b[1]<=v[3]&&b[3]>=v[1];}
function longitudeWindows(b){
 const width=b[2]-b[0];if(width>=360)return [[-180,b[1],180,b[3]]];
 const a=((b[0]+180)%360+360)%360-180,e=a+width;
 return e<=180?[[a,b[1],e,b[3]]]:[[a,b[1],180,b[3]],[-180,b[1],e-360,b[3]]];
}
function collect(bounds,base,budget){
 const rows=new Map();let vertices=0;
 const gx=x=>Math.max(0,Math.min(255,Math.floor((x+180)/STEP)));
 const gy=y=>Math.max(0,Math.min(127,Math.floor((y+90)/STEP)));
 for(const b of longitudeWindows(bounds)){
  const x0=Math.max(0,gx(b[0])-1),x1=Math.min(255,gx(b[2])+1),y0=Math.max(0,gy(b[1])-1),y1=Math.min(127,gy(b[3])+1);
  if((x1-x0+1)*(y1-y0+1)>budget.cells)return null;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   for(const e of catalog[x+'/'+y]||[]){
    if(!base.has(e[0])||rows.has(e[1])||!intersects(e[2],b))continue;
    if(!/^tiles\/[0-9]+\/[0-9]+\/[A-Za-z0-9_.-]+\.json\.gz$/.test(e[1]))continue;
    vertices+=e[3];rows.set(e[1],e);
    if(vertices>budget.vertices||rows.size>budget.tiles)return null;
   }
  }
 }
 return rows;
}
function cached(key){
 const item=cache.get(key);if(!item)return null;
 cache.delete(key);cache.set(key,item);return item;
}
function trim(protectedRows){
 for(const [key,item] of cache){
  if(cacheVertices<=650000&&cache.size<=800)break;
  if(protectedRows.has(key))continue;
  cache.delete(key);cacheVertices-=item.vertices;
 }
}
async function tile(row,signal){
 const key=row[1];if(cached(key))return;
 const f=await json(key,signal);
 if(signal.aborted)return;
 if(f?.properties?.id!==row[0]||f.geometry?.type!=='MultiPolygon'||!Array.isArray(f.geometry.coordinates)||!Array.isArray(f.cuts))throw Error('Invalid tile '+key);
 if(!cache.has(key)){cache.set(key,{f,vertices:row[3]});cacheVertices+=row[3];}
 failed.delete(key);
}
function cancel(scene){const s=states.get(scene);if(s?.controller)s.controller.abort();states.delete(scene);waiting.delete(scene);}
function covered(old,current){if(!old)return false;for(const k of current.keys())if(!old.has(k))return false;return true;}
function assemble(source,rows){
 const groups=new Map(),map=new Map();
 for(const [key,row] of rows){
  const item=cached(key);if(!item)throw Error('Missing OSM tile');
  const f=item.f;let g=groups.get(row[0]);
  if(!g){g={polys:[],cuts:[],rings:0};groups.set(row[0],g);}
  for(const cut of f.cuts)g.cuts.push([g.rings+cut[0],cut[1]]);
  for(const poly of f.geometry.coordinates){g.polys.push(poly);g.rings+=poly.length;}
 }
 const features=[];
 for(const f of source.features){
  const g=groups.get(id(f));
  if(!g){if(!index.countries[id(f)])features.push(f);continue;}
  const d={...f,geometry:{type:'MultiPolygon',coordinates:g.polys},__rmOSMCuts:g.cuts};
  features.push(d);map.set(f,d);originals.set(d,f);
 }
 const derived={...source,features,__rmOSMTiled:true};lookups.set(derived,{map,empty:new WeakMap()});return derived;
}
function feature(data,f){
 if(!f)return f;const base=original(f),l=lookups.get(data);
 if(!l)return base;
 if(l.map.has(base))return l.map.get(base);
 if(!l.marine&&!index?.countries[id(base)])return base;
 if(!l.empty.has(base)){const e={...base,geometry:{type:'MultiPolygon',coordinates:[]},__rmOSMCuts:[]};l.empty.set(base,e);originals.set(e,base);}
 return l.empty.get(base);
}
// Indexed bundles of gzip-compressed cells. A single cell carries matching
// national outlines, merged land + sea areas and marine-only polygons.
const EEZ_ROOT='/data/eez-osm/', eeCache=new Map(), eeExtras=new Map();
let eeIndex, eeRequest, eeRetry=0, eeSize=0;
function eeLoad(scene){
 waiting.add(scene);
 if(eeRequest||Date.now()<eeRetry)return;
 eeRequest=fetch(EEZ_ROOT+'index.json?v=1').then(r=>r.json()).then(i=>{
  if(i.version!==1||i.step!==STEP||!i.cells||!i.blocks)throw Error('EEZ index');
  eeIndex=i;
 }).catch(e=>{eeRetry=Date.now()+15000;console.warn('EEZ detail index unavailable',e);})
 .finally(()=>{eeRequest=null;waiting.forEach(wake);waiting.clear();});
}
function eeCells(bounds,regional=false){
 const set=new Set();
 for(const b of longitudeWindows(bounds)){
  const x0=Math.max(0,Math.floor((b[0]+180-3.7e-8)/STEP)),x1=Math.min(255,Math.floor((b[2]+180)/STEP));
  const y0=Math.max(0,Math.floor((b[1]+90-3.7e-8)/STEP)),y1=Math.min(127,Math.floor((b[3]+90)/STEP));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const k=regional?'m'+(x-x%4)+'/'+(y-y%4):x+'/'+y;if(eeIndex.cells[k])set.add(k);
  }
 }
 return set;
}
function eeDecode(bytes){
 let pos=0;
 function uint(){
  let n=0,factor=1;
  for(let i=0;i<5&&pos<bytes.length;i++){
   const b=bytes[pos++];n+=(b&127)*factor;if(b<128)return n;factor*=128;
  }
  throw Error('Invalid EEZ cell');
 }
 function delta(){const v=uint();return v%2?-(v+1)/2:v/2;}
 const points=[],count=uint(),decoder=new TextDecoder();
 let x=0,y=0;
 for(let i=0;i<count;i++)points.push([(x+=delta())/1e7,(y+=delta())/1e7]);
 function layer(){
  const features=[];
  for(let n=uint();n;n--){
   const len=uint(),key=decoder.decode(bytes.subarray(pos,pos+len));pos+=len;
   const polys=[];
   for(let p=uint();p;p--){
    const poly=[];
    for(let r=uint();r;r--){
     const ring=[];let j=0;
     for(let q=uint();q;q--){j+=delta();if(!points[j])throw Error('Invalid EEZ vertex');ring.push(points[j]);}
     ring.push(ring[0]);poly.push(ring);
    }
    polys.push(poly);
   }
   features.push([key,polys]);
  }
  return features;
 }
 const result=[layer(),layer(),layer()];
 if(pos!==bytes.length)throw Error('EEZ trailing data');
 return result;
}
async function eeFetch(block,keys,signal){
 const rows=keys.map(k=>eeIndex.cells[k]);
 const start=Math.min(...rows.map(r=>r[1])),end=Math.max(...rows.map(r=>r[1]+r[2]));
 const r=await fetch(EEZ_ROOT+eeIndex.blocks[block],{signal,headers:{Range:'bytes='+start+'-'+(end-1)}});
 if(!r.ok)throw Error('EEZ HTTP '+r.status);
 const buffer=await r.arrayBuffer(),offset=r.status===206?start:0;
 for(const k of keys){
  if(signal.aborted)return;
  const [,at,len,size]=eeIndex.cells[k];
  const blob=new Blob([buffer.slice(at-offset,at-offset+len)]);
  const bytes=await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const cell=eeDecode(new Uint8Array(bytes));
  if(!eeCache.has(k)){eeSize+=size;eeCache.set(k,cell);}
 }
}
// Full marine cells can contain tens of thousands of island holes.
 // Cull only outside a padded globe footprint; never discard an enclosing ring.
function eeAssemble(source,keys,extent){
 const windows=extent&&longitudeWindows(extent);
 function visible(ring){
  let west=180,east=-180,south=90,north=-90;
  for(const [x,y] of ring){west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}
  return windows.some(b=>intersects([west,south,east,north],b));
 }
 const groups=new Map(),land=new Map(),map=new Map();
 function add(target,rows){
  for(const [key,polys] of rows){
   let g=target.get(key);
   if(!g){g={geometry:{type:'MultiPolygon',coordinates:[]},__rmOSMCuts:[],rings:0};target.set(key,g);}
   for(const raw of polys){
    if(windows&&!visible(raw[0]))continue;
    const poly=windows&&raw.length>1?raw.filter((ring,i)=>!i||visible(ring)):raw;
    g.geometry.coordinates.push(poly);
    for(const ring of poly){
     for(let i=0;i<ring.length-1;i++){
      const a=ring[i],b=ring[i+1];
      for(let d=0;d<2;d++)if(a[d]===b[d]&&Math.abs(a[d]-Math.round(a[d]/STEP)*STEP)<1e-7){g.__rmOSMCuts.push([g.rings,i]);break;}
     }
     g.rings++;
    }
   }
  }
 }
 for(const k of keys){
  const cell=eeCache.get(k);add(land,cell[0]);add(groups,cell[source.marineOnly?2:1]);
 }
 const base=sourceMap(source),all=sourceMap(window.rmCombinedEezSource||source),features=[];
 for(const [key,g] of groups){
  if(!g.rings)continue;
  let f=base.get(key)||all.get(key);
  if(!f&&eeIndex.names[key]){
   if(!eeExtras.has(key))eeExtras.set(key,{type:'Feature',properties:{id:key,name:eeIndex.names[key],color:'#bbbbbb'},geometry:g.geometry});
   f=eeExtras.get(key);
  }
  if(!f)continue;
  const feature={...f,...g};features.push(feature);map.set(f,feature);originals.set(feature,f);
 }
 const data={...source,features,__rmOSMTiled:true,__rmRegional:[...keys][0]?.startsWith('m')||false,__rmLand:{features:[...land.values()]}};
 lookups.set(data,{map,empty:new WeakMap(),marine:true});return data;
}
function eeView(scene,source,z,bounds,budget,forceRegional=false){
 // 2D uses XYZ zoom. Globe zoom is a camera state: use the same lens
 // footprint, spatial catalog and limits as Countries on that projection.
 let regional=false;
 if(!window.DecompressionStream){cancel(scene);return source;}
 if(scene._isEez){
  if(z<MIN||((bounds[2]-bounds[0])/STEP)*((bounds[3]-bounds[1])/STEP)>budget.cells){
   cancel(scene);return source;
  }
  if(!catalog){loadIndex(scene);return source;}
  const countries=window.json_countries;
  if(!countries?.features?.length)return source;
  const full=collect(bounds,sourceMap(countries),budget);
  if(!full||forceRegional)regional=true;
  const dense=states.get(scene)?.dense;
  if(dense&&dense.source===source&&bounds[2]-bounds[0]>=dense.width*.85&&
     bounds[0]>=dense.box[0]&&bounds[1]>=dense.box[1]&&bounds[2]<=dense.box[2]&&bounds[3]<=dense.box[3])regional=true;
 }else if(z<8){cancel(scene);return source;}
 if(!eeIndex){eeLoad(scene);return source;}
 let state=states.get(scene);
 if(!state||state.source!==source){cancel(scene);state={source};states.set(scene,state);}
 const actual=eeCells(bounds,regional);
 const prev=state.extent;
 if(state.view&&covered(state.readyRows,actual)&&(!prev||
    (bounds[0]>=prev[0]&&bounds[1]>=prev[1]&&bounds[2]<=prev[2]&&bounds[3]<=prev[3])))return state.view;
 const dx=(bounds[2]-bounds[0])*.18,dy=(bounds[3]-bounds[1])*.18;
 const padded=[bounds[0]-dx,bounds[1]-dy,bounds[2]+dx,bounds[3]+dy];
 const keys=eeCells(padded,regional);
 const key=[...keys].join(',');
 if(state.key!==key){state.controller?.abort();state.key=key;state.controller=null;state.failedUntil=0;}
 if(state.controller||Date.now()<state.failedUntil)return source;
 const missing=new Map();
 for(const k of keys){
  if(eeCache.has(k))continue;
  const block=eeIndex.cells[k][0];
  if(!missing.has(block))missing.set(block,[]);
  missing.get(block).push(k);
 }
 if(!missing.size){
  state.readyRows=keys;state.extent=scene._isEez?padded:null;
  state.view=eeAssemble(source,keys,state.extent);
  // Very dense archipelagos can exceed the triangulation budget even
  // when the land catalog contains only a few small intersecting parts.
  if(scene._isEez&&!regional&&state.view.features.some(f=>f.geometry.coordinates.some(p=>p.length>2048))){
   state.dense={source,box:padded,width:bounds[2]-bounds[0]};
   state.view=null;
   return eeView(scene,source,z,bounds,budget,true);
  }
  for(const k of eeCache.keys()){
   if(eeSize<800000&&eeCache.size<650)break;
   if(!keys.has(k)){eeCache.delete(k);eeSize-=eeIndex.cells[k][3];}
  }
  return state.view;
 }
 const ctrl=state.controller=new AbortController(),queue=[...missing];
 async function worker(){while(queue.length&&!ctrl.signal.aborted)await eeFetch(...queue.pop(),ctrl.signal);}
 Promise.all(Array.from({length:Math.min(4,queue.length)},worker)).catch(e=>{
  if(!ctrl.signal.aborted){ctrl.abort();state.failedUntil=Date.now()+15000;console.warn('EEZ detail unavailable',e);}
 }).finally(()=>{if(state.controller===ctrl){state.controller=null;wake(scene);}});
 return source;
}
// Middle level: the same OSM shapes simplified to about a kilometre, one small file for the
// world (scripts/build_country_borders_mid.py). It stands in until the full cells are
// loaded, and wherever the view is too wide for them.
let middleData=null,middleRequest=null,middleRetry=0;
const middleViews=new WeakMap();
function middleLoad(scene){
 waiting.add(scene);
 if(middleRequest||Date.now()<middleRetry)return;
 middleRequest=fetch('/data/countries-mid.json.gz?v=1').then(async r=>{
  if(!r.ok||!r.body)throw Error('Middle borders HTTP '+r.status);
  const d=await new Response(r.headers.get('Content-Encoding')==='gzip'?r.body:r.body.pipeThrough(new DecompressionStream('gzip'))).json(),s=d.scale,all=new Map();
  for(const [key,polys] of Object.entries(d.countries))all.set(key,polys.map(poly=>{
   const rings=poly.map(flat=>{const ring=[];let x=0,y=0;for(let i=0;i<flat.length;i+=2)ring.push([(x+=flat[i])/s,(y+=flat[i+1])/s]);ring.push(ring[0]);return ring;});
   let west=180,east=-180,south=90,north=-90;
   for(const [x,y] of rings[0]){west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);}
   // Edges on the date line and at the pole are not borders.
   const cuts=[];rings.forEach((ring,r)=>{for(let i=0;i<ring.length-1;i++){const a=ring[i],b=ring[i+1];if(Math.abs(a[0])===180&&a[0]===b[0]||a[1]<-89.9&&b[1]<-89.9)cuts.push([r,i]);}});
   return {rings,cuts,box:[west,south,east,north]};
  }));
  middleData=all;
 }).catch(e=>{middleRetry=Date.now()+30000;console.warn('Middle borders unavailable',e);}).finally(()=>{middleRequest=null;waiting.forEach(wake);waiting.clear();});
}
function middle(scene,source,bounds){
 if(typeof DecompressionStream!=='function')return source;
 if(!middleData){middleLoad(scene);return source;}
 const old=middleViews.get(scene),width=bounds[2]-bounds[0];
 if(old&&old.source===source&&old.features===source.features&&width>old.width/4&&
    bounds[0]>=old.box[0]&&bounds[1]>=old.box[1]&&bounds[2]<=old.box[2]&&bounds[3]<=old.box[3])return old.view;
 const dx=width*.4,dy=(bounds[3]-bounds[1])*.4,box=[bounds[0]-dx,bounds[1]-dy,bounds[2]+dx,bounds[3]+dy],windows=longitudeWindows(box),features=[],map=new Map();
 for(const f of source.features){
  const parts=middleData.get(id(f));if(!parts){features.push(f);map.set(f,f);continue;}
  const seen=parts.filter(p=>windows.some(b=>intersects(p.box,b)));if(!seen.length)continue;
  const cuts=[];let rings=0;for(const p of seen){for(const c of p.cuts)cuts.push([rings+c[0],c[1]]);rings+=p.rings.length;}
  const d={...f,geometry:{type:'MultiPolygon',coordinates:seen.map(p=>p.rings)},__rmOSMCuts:cuts};
  features.push(d);map.set(f,d);originals.set(d,f);
 }
 const data={...source,features,__rmMiddle:true};lookups.set(data,{map,empty:new WeakMap()});
 middleViews.set(scene,{source,features:source.features,box,width,view:data});return data;
}
function view(scene,source,z,bounds,budget){
 const data=fineView(scene,source,z,bounds,budget);
 return data===source&&source&&source===window.json_countries&&source.features?.length&&z>=(scene._flatCenter?5:9)?middle(scene,source,bounds):data;
}
function fineView(scene,source,z,bounds,budget){
 if(source&&source===window.json_eez)return eeView(scene,source,z,bounds,budget);
 if(!source?.features?.length||!(z>=MIN)){cancel(scene);return source;}
 if(!catalog){loadIndex(scene);return source;}
 const base=sourceMap(source),actual=collect(bounds,base,budget);
 if(!actual){cancel(scene);return source;}
 let state=states.get(scene);
 if(!state||state.source!==source||state.sourceFeatures!==source.features||state.length!==source.features.length){cancel(scene);state={source,sourceFeatures:source.features,length:source.features.length};states.set(scene,state);}
 if(covered(state.readyRows,actual)&&state.view)return state.view;
 const dx=(bounds[2]-bounds[0])*.25+.015,dy=(bounds[3]-bounds[1])*.25+.015;
 const padded=[bounds[0]-dx,Math.max(-90,bounds[1]-dy),bounds[2]+dx,Math.min(90,bounds[3]+dy)];
 const rows=collect(padded,base,budget)||actual;
 const key=[...rows.keys()].sort().join('|');
 if(state.key!==key){state.controller?.abort();state.key=key;state.controller=null;}
 const missing=[...rows.values()].filter(e=>!cache.has(e[1]));
 if(!missing.length){
  try{const d=assemble(source,rows);state.readyRows=rows;state.view=d;trim(rows);return d;}catch(e){console.warn(e);return source;}
 }
 if(!state.controller&&missing.every(e=>(failed.get(e[1])||0)<=Date.now())){
  const ctrl=new AbortController();state.controller=ctrl;
  let next=0;
  async function worker(){
   while(!ctrl.signal.aborted&&next<missing.length){
    const row=missing[next++];
    try{await tile(row,ctrl.signal);}
    catch(e){if(!ctrl.signal.aborted){failed.set(row[1],Date.now()+15000);console.warn('Moremaps OSM tile unavailable',row[1],e);}}
   }
  }
  Promise.all(Array.from({length:Math.min(4,missing.length)},worker)).finally(()=>{
   if(state.controller===ctrl){state.controller=null;trim(rows);if(states.get(scene)===state)wake(scene);}
  });
 }
 return source;
}
function flat(s,source){
 const p=s._ppu(),c=s._flatCenter,w=s._container.clientWidth,h=s._container.clientHeight;
 const lat=y=>Math.atan(Math.sinh(-y*Math.PI/180))*180/Math.PI;
 return view(s,source,s._flatZoom,[c.x-w/(2*p),lat(c.z+h/(2*p)),c.x+w/(2*p),lat(c.z-h/(2*p))],{vertices:180000,tiles:220,cells:600});
}
function canPaintFlat(s,data,w,h){
 const state=states.get(s);
 if(!data?.__rmOSMTiled||state?.view!==data||!state.readyRows||(!data.__rmLand&&!catalog))return false;
 const p=s._ppu(),c=s._flatCenter,lat=y=>Math.atan(Math.sinh(-y*Math.PI/180))*180/Math.PI;
 if(data.__rmLand)return covered(state.readyRows,eeCells([c.x-w/(2*p),lat(c.z+h/(2*p)),c.x+w/(2*p),lat(c.z-h/(2*p))]));
 const needed=collect([c.x-w/(2*p),lat(c.z+h/(2*p)),c.x+w/(2*p),lat(c.z-h/(2*p))],sourceMap(state.source),{vertices:180000,tiles:220,cells:600});
 return !!needed&&covered(state.readyRows,needed);
}
function globe(g,source,z){
 if(!g._renderer||!(g._renderer.capabilities.isWebGL2||g._renderer.extensions.has('ANGLE_instanced_arrays'))){cancel(g);return source;}
 const D=Math.PI/180,lon=((-g._rotY/D-90+180)%360+360)%360-180,lat=Math.max(-90,Math.min(90,g._rotX/D));
 const lens=rmEarthGlobeDetailLens(g,g._zoom),d=lens.distance,aspect=g._container.clientWidth/Math.max(1,g._container.clientHeight);
 const a=Math.atan(Math.tan(lens.fov*D/2)*Math.hypot(1,aspect)),horizon=Math.acos(1/d);
 let r=Math.min(horizon,d*Math.sin(a)>=1?horizon:Math.asin(d*Math.sin(a))-a)*1.12;
 // A leaning camera sees further ahead.
 if(window.rmEarthMountains?.leaning(g))r=Math.min(Math.max(r,.02)*3,1.2);
 const dy=r/D,dx=Math.abs(lat)+dy>=90?180:Math.asin(Math.min(1,Math.sin(r)/Math.max(.0001,Math.cos(lat*D))))/D;
 return view(g,source,z,[lon-dx,Math.max(-90,lat-dy),lon+dx,Math.min(90,lat+dy)],{vertices:85000,tiles:120,cells:300});
}
async function fitFeature(scene,f){
 const base=original(f);
 if(!await loadIndex(scene))return base;
 const row=index.countries[id(base)];
 if(!row?.fitPoints?.length)return base;
 const detail={...base,geometry:{type:'MultiPolygon',coordinates:row.fitPoints.map(p=>[[p,p,p,p]])}};
 originals.set(detail,base);return detail;
}
function cutSet(f){
 if(!f.__rmOSMCuts)return null;
 const result=new Map();for(const [r,e] of f.__rmOSMCuts){let a=result.get(r);if(!a){a=new Set();result.set(r,a);}a.add(e);}return result;
}
window.rmCountryDetailLOD={flat,globe,feature,fitFeature,pinFit(){},original,cutSet,cancel,canPaintFlat};
})();

/* Shared area-selection casing: 1px / 5px / 1px, entirely inside polygon. */
window.rmEarthActiveAreaStyle=Object.freeze({band:5,edge:1,dark:'#65634d',yellow:'#ffff00'});
window.rmEarthStrokeActiveArea=function(ctx,stroke,scale){
 var s=window.rmEarthActiveAreaStyle;
 ctx.globalAlpha=1;ctx.lineJoin='round';ctx.lineCap='round';
 [[s.dark,s.band+2*s.edge],[s.yellow,s.band+s.edge],[s.dark,s.edge]].forEach(function(pass){ctx.strokeStyle=pass[0];ctx.lineWidth=2*pass[1]*scale;stroke();});
};
/* Earth marker sizing: one artwork and one CSS-pixel size table for both views. */
window.rmEarthMarkerSize=function(kind,z){
 z=Math.max(0,Math.floor(Number(z)||0));
 return kind==='capitals'?(z>=8?64:z>=6?48:32):calculateSize(z);
};
window.rmEarthResizeCapitalSymbol=function(svg,size){
 svg.setAttribute('width',size);svg.setAttribute('height',size);
 ['width','height','min-width','min-height','max-width','max-height'].forEach(function(prop){svg.style.setProperty(prop,size+'px','important');});
};
window.rmEarthCapitalSymbol=function(size){
 var svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 64 64');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('class','rm-capital-vector-symbol');
 var dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
 var attrs={class:'rm-capital-dot',cx:32,cy:32,r:16.5,fill:'#fff',stroke:'#26343d','stroke-width':3};
 Object.keys(attrs).forEach(function(k){dot.setAttribute(k,attrs[k]);});svg.appendChild(dot);
 svg.style.cssText='display:block;pointer-events:none;flex:none';
 window.rmEarthResizeCapitalSymbol(svg,size);return svg;
};
/* Shared selection and sticky label placement for both Earth projections. */
window.rmEarthCapitalSelection=function(marker,selected){
 if(!marker)return;
 var svg=marker.querySelector('.rm-capital-vector-symbol');
 var label=marker.querySelector('.rm-city-label,.rm-countries-globe-capital-name');
 if(!svg||!label)return;
 selected=!!selected;
 if(marker.__rmCapitalVisualSelected===selected)return;
 marker.__rmCapitalVisualSelected=selected;
 marker.classList.toggle('rm-capital-active',selected);
 var dot=svg.querySelector('.rm-capital-dot');
 if(dot){
  var areaStyle={...window.rmEarthActiveAreaStyle,band:7};
  // Preserve the original white disk. Add a separate, fixed-width halo
  // outside its radius: dark 1px / yellow 7px / dark 1px.
  ['rm-capital-halo-outer','rm-capital-halo-yellow'].forEach(function(cls,i){
   var ring=svg.querySelector('.'+cls);
   if(!selected){if(ring)ring.remove();return;}
   if(!ring){
    ring=document.createElementNS('http://www.w3.org/2000/svg','circle');
    var attrs={class:cls,cx:32,cy:32,r:16.5,fill:'none','vector-effect':'non-scaling-stroke'};
    Object.keys(attrs).forEach(function(k){ring.setAttribute(k,attrs[k]);});
    svg.insertBefore(ring,dot);
   }
   var color=i?areaStyle.yellow:areaStyle.dark,width=2*(areaStyle.band+(i?1:2)*areaStyle.edge);
   ring.setAttribute('stroke',color);ring.setAttribute('stroke-width',width);
   ring.style.setProperty('fill','none','important');ring.style.setProperty('stroke',color,'important');
   ring.style.setProperty('stroke-width',String(width),'important');ring.style.setProperty('vector-effect','non-scaling-stroke','important');
  });
  var outline={fill:'#fff',stroke:selected?areaStyle.dark:'#26343d','stroke-width':selected?2*areaStyle.edge:3,'vector-effect':selected?'non-scaling-stroke':'none','paint-order':selected?'stroke fill':'normal'};
  Object.keys(outline).forEach(function(prop){dot.setAttribute(prop,outline[prop]);dot.style.setProperty(prop,String(outline[prop]),'important');});
  svg.style.setProperty('overflow','visible','important');
  marker.style.setProperty('overflow','visible','important');
 }
 [marker,svg].forEach(function(el){['filter','box-shadow','animation'].forEach(function(prop){el.style.setProperty(prop,'none','important');});});
 marker.style.setProperty('background','transparent','important');
 var style=label.style;
 var values={'font-weight':selected?'700':'400','color':'#202b34','-webkit-text-stroke':selected?'4px #ffff00':'0 transparent','paint-order':'stroke fill','text-shadow':selected?'none':'-1px 0 #fff,1px 0 #fff,0 -1px #fff,0 1px #fff','background':'transparent'};
 Object.keys(values).forEach(function(prop){style.setProperty(prop,values[prop],'important');});
 window.rmEarthCapitalFootprints?.selection(marker,selected);
};
window.rmEarthCapitalLabelKey=function(feature){
 var p=feature.properties||{},c=feature.geometry?.coordinates||[];
 return String(p.id||p.name||'')+'|'+c[0]+'|'+c[1];
};
// Once a label has been admitted, remember its anchor direction. Never
// suppress or relocate an admitted label to make room for a different one.
window.rmEarthCapitalLabelAnchor=function(label,slot,size){
 var dir=[[0,-1],[1,0],[-1,0],[0,1]][slot];
 var r=size*18/64+4,dx=dir[0],dy=dir[1],style=label.style;
 style.setProperty('left',(size/2+dx*r)+'px','important');
 style.setProperty('top',(size/2+dy*r)+'px','important');
 style.setProperty('right','auto','important');style.setProperty('bottom','auto','important');
 style.setProperty('transform','translate('+(dx<0?-100:dx>0?0:-50)+'%,'+(dy<0?-100:dy>0?0:-50)+'%)','important');
 style.setProperty('visibility','visible','important');
 delete label.dataset.rmCityLabelSuppressed;
};
window.rmEarthLayoutCapitalLabels=function(scene,items,w,h){
 var slots=scene._capitalLabelSlots||(scene._capitalLabelSlots=new Map());
 var occupied=[],symbols=items.map(function(e){return {left:e.x-e.radius,right:e.x+e.radius,top:e.y-e.radius,bottom:e.y+e.radius};});
 var dirs=[[0,-1],[1,0],[-1,0],[0,1]];
 function name(e){return String(e.name||e.label.textContent||'').trim().toLowerCase();}
 function order(e){switch(name(e)){case 'vienna':case 'wien':return [2];case 'bratislava':return [1,0,3,2];case 'berlin':return [0,3,1,2];default:return [0,1,2,3];}}
 function fixed(e){return order(e).length===1;}
 function box(e,slot){
  var d=dirs[slot],r=e.radius+4,x=e.x+d[0]*r-(d[0]<0?e.tw:d[0]===0?e.tw/2:0),y=e.y+d[1]*r-(d[1]<0?e.th:d[1]===0?e.th/2:0);
  return {left:x,right:x+e.tw,top:y,bottom:y+e.th};
 }
 function overlaps(a,b,gx,gy){return a.left<b.right+gx&&a.right>b.left-gx&&a.top<b.bottom+gy&&a.bottom>b.top-gy;}
 function show(e,slot){slots.set(e.key,slot);window.rmEarthCapitalLabelAnchor(e.label,slot,e.size);occupied.push(box(e,slot));}
 // Reserve every previously visible label before admitting newcomers.
 var fresh=[];
 items.forEach(function(e){var slot=slots.get(e.key);if(Number.isInteger(slot)&&slot>=0&&slot<4&&(!fixed(e)||slot===order(e)[0]))show(e,slot);else{slots.delete(e.key);fresh.push(e);}});
 fresh.sort(function(a,b){if(fixed(a)!==fixed(b))return fixed(a)?-1:1;if(a.selected!==b.selected)return a.selected?-1:1;return Math.hypot(a.x-w/2,a.y-h/2)-Math.hypot(b.x-w/2,b.y-h/2)||a.tw-b.tw||a.index-b.index;});
 fresh.forEach(function(e){
  var slot=-1;
  var preferred=order(e);
  for(var i=0;i<preferred.length;i++){
   var candidate=preferred[i],b=box(e,candidate);
   if(b.left<4||b.right>w-4||b.top<4||b.bottom>h-4)continue;
   if(symbols.some(function(s){return overlaps(b,s,4,4);})||occupied.some(function(s){return overlaps(b,s,5,4);}))continue;
   slot=candidate;break;
  }
  if(slot<0&&e.selected)slot=preferred[0];
  if(slot>=0)show(e,slot);
  else{e.label.style.setProperty('visibility','hidden','important');e.label.dataset.rmCityLabelSuppressed='1';}
 });
};
const __icePulse = () => {
  const p = document.querySelector(".mm-pane.mm-pane_ice-pane");
  if (!p) return;
  p.classList.add("ice-pulse");
  setTimeout(() => p.classList.remove("ice-pulse"), 1000);
};
function rmAstroNowHoverStyle(layer) {
  if (!layer || typeof layer.setStyle !== "function") return;
  var base = layer.__rmAstroBaseStyle || { fillColor: "#ccc", fillOpacity: 1 };
  layer.setStyle({
    fillColor: base.fillColor || "#333",
    fillOpacity: base.fillOpacity != null && isFinite(base.fillOpacity) ? base.fillOpacity : 1,
    color: "transparent",
    opacity: 0,
    weight: 0,
  });
}
function rmAstroBindHover(layer, baseStyle) {
  if (!layer) return;
  layer.__rmAstroBaseStyle = baseStyle || { fillColor: "#333", fillOpacity: 1 };
  layer.on({
    mouseout: function (e) {
      rmAstroNowHoverStyle(e.target);
    },
  });
  rmAstroNowHoverStyle(layer);
}
(function () {
  function ensurePane(name, z) {
    try {
      if (!map || !map.getPane) return;
      if (!map.getPane(name)) map.createPane(name);
      map.getPane(name).style.zIndex = z;
    } catch (_e) {}
  }
  ensurePane("pane_world_bg", 190);
  ensurePane("pane_world_hs", 191);
  ensurePane("pane_ice", 192);
  ensurePane("pane_ice_hs", 193);
  ensurePane("pane_hemisphere", 205);
  ensurePane("pane_world_plates", 194);
  ensurePane("pane_world_volcanos", 199);
  ensurePane("pane_world_bg2", 195);
  ensurePane("pane_world", 200);
  ensurePane("pane_world_lines", 210);
  ensurePane("pane_world_labels", 220);
  try {
    if (map && map.getPane) {
      var p = map.getPane("pane_world_bg2");
      if (p && p.style) p.style.pointerEvents = "none";
    }
  } catch (_e2) {}
  ensurePane("pane_night", 190);
  ensurePane("pane_staty_11", 200);
  ensurePane("pane_night_caps", 230);
})();
var RM_COLOR_CLASS = { 1: "prvni", 2: "druhy", 3: "treti", 4: "ctvrty", 5: "paty", 6: "sesty" };
function rmColorClassFromFeature(feature, prop) {
  try {
    var v = feature && feature.properties ? feature.properties[prop || "color"] : null;
    var k = String(v);
    return RM_COLOR_CLASS[k] || "sedmy";
  } catch (_e) {
    return "sedmy";
  }
}
function rmNowStyleFromParents(target) {
  try {
    for (var i in target._eventParents) {
      if (selectedLayer !== target) target._eventParents[i].resetStyle(target);
    }
  } catch (_e) {}
}
var rmSelectedClipSeq = 0;
function rmClearSelectedInnerClip(layer) {
  try {
    if (!layer) return;
    if (layer.__rmSelectedClipObserver) layer.__rmSelectedClipObserver.disconnect();
    if (layer._path && layer._path.style) layer._path.style.removeProperty("clip-path");
    if (layer._path) layer._path.removeAttribute("clip-path");
    if (layer.__rmSelectedClipEl && layer.__rmSelectedClipEl.parentNode)
      layer.__rmSelectedClipEl.parentNode.removeChild(layer.__rmSelectedClipEl);
  } catch (_e) {}
  try {
    delete layer.__rmSelectedClipObserver;
    delete layer.__rmSelectedClipEl;
  } catch (_eDelete) {}
}
function rmApplySelectedInnerClip(layer) {
  try {
    rmClearSelectedInnerClip(layer);
    var path = layer && layer._path;
    var svg = path && path.ownerSVGElement;
    if (!path || !svg) return;
    var ns = "http://www.w3.org/2000/svg";
    var defs = svg.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS(ns, "defs");
      svg.insertBefore(defs, svg.firstChild);
    }
    var clip = document.createElementNS(ns, "clipPath");
    var shape = document.createElementNS(ns, "path");
    var clipId = "rm-selected-inner-" + ++rmSelectedClipSeq;
    clip.setAttribute("id", clipId);
    clip.setAttribute("clipPathUnits", "userSpaceOnUse");
    shape.setAttribute("fill", "#fff");
    shape.setAttribute("stroke", "none");
    shape.setAttribute("fill-rule", "evenodd");
    shape.setAttribute("clip-rule", "evenodd");
    function syncShape() {
      try {
        shape.setAttribute("d", path.getAttribute("d") || "");
      } catch (_eSync) {}
    }
    syncShape();
    clip.appendChild(shape);
    defs.appendChild(clip);
    path.style.setProperty("clip-path", "url(#" + clipId + ")", "important");
    path.setAttribute("clip-path", "url(#" + clipId + ")");
    layer.__rmSelectedClipEl = clip;
    if (typeof MutationObserver !== "undefined") {
      layer.__rmSelectedClipObserver = new MutationObserver(syncShape);
      layer.__rmSelectedClipObserver.observe(path, { attributes: true, attributeFilter: ["d"] });
    }
  } catch (_e) {}
}
function rmClearSelected() {
  try {
    if (!selectedLayer) return;
    var previousSelectedLayer = selectedLayer;
    rmSyncSelectedCityLabel(previousSelectedLayer, false);
    rmClearSelectedInnerClip(selectedLayer);
    try {
      if (selectedLayer._path && selectedLayer._path.style) {
        selectedLayer._path.style.removeProperty("fill");
        selectedLayer._path.style.removeProperty("fill-opacity");
      }
    } catch (_eSelectedFill) {}
    for (var i in selectedLayer._eventParents) {
      selectedLayer._eventParents[i].resetStyle(selectedLayer);
    }
    if (previousSelectedLayer.__rmSphereEdgeClip) rmApplySelectedInnerClip(previousSelectedLayer);
  } catch (_e) {}
  selectedLayer = null;
  rmSyncSelectedCountryNames();
}
function rmLayerAllowsSelectedOutline(layer) {
  try {
    if (!layer) return false;
    var route = "";
    try {
      if (layer.__rmRouteKey) route = String(layer.__rmRouteKey);
    } catch (_eRoute) {}
    try {
      var props = layer.feature && layer.feature.properties ? layer.feature.properties : null;
      if (!route && props && props.__rm_route) route = String(props.__rm_route);
    } catch (_eProps) {}
    route = String(route || "").toLowerCase();
    if (route)
      return (
        route === "earth" ||
        route === "countries" ||
        route === "country" ||
        route === "eez" ||
        route === "flags" ||
        route === "coats" ||
        route === "flag" ||
        route === "coat"
      );
    try {
      for (var i in layer._eventParents) {
        var p = layer._eventParents[i];
        var ln = p && p.options ? String(p.options.layerName || p.options.name || "") : "";
        if (/layer_(staty|countries|eez|flags|coats|capitals)/i.test(ln)) return true;
      }
    } catch (_eParents) {}
  } catch (_e) {}
  return false;
}
function rmSelectLayer(layer) {
  rmClearSelected();
  if (!rmLayerAllowsSelectedOutline(layer)) return;
  selectedLayer = layer;
  rmSyncSelectedCityLabel(selectedLayer, true);
  rmSyncSelectedCountryNames();
  try {
    var selectedFillOpacity = selectedLayer.__rmSphereEdgeClip ? 0 : rmCountriesMercatorFillOpacity();
    selectedLayer.setStyle({
      fillColor: "#FFFF00",
      fillOpacity: selectedFillOpacity,
      color: "#FFD700",
      weight: selectedLayer.__rmSphereEdgeClip ? 4 : 10,
      opacity: 1,
      lineCap: "round",
      lineJoin: "round",
    });
    try {
      if (selectedLayer._path && selectedLayer._path.style) {
        selectedLayer._path.style.setProperty("fill", "#FFFF00", "important");
        selectedLayer._path.style.setProperty("fill-opacity", String(selectedFillOpacity), "important");
      }
    } catch (_eSelectedFill) {}
    if (selectedLayer.bringToFront) selectedLayer.bringToFront();
    rmApplySelectedInnerClip(selectedLayer);
  } catch (_e) {}
}
try {
  window.rmSelectLayer = rmSelectLayer;
  window.rmClearSelected = rmClearSelected;
} catch (_eSelectExport) {}
function rmCloseAllPopups() {
  try {
    try {
      if (typeof window !== "undefined" && typeof window.rmCloseLightbox === "function") window.rmCloseLightbox();
    } catch (_eLb) {}
    try {
      if (typeof window !== "undefined" && typeof window.rmCoordsPanelHide === "function") window.rmCoordsPanelHide();
    } catch (_eCoords) {}
    try {
      if (typeof window !== "undefined" && typeof window.rmMeasureHardOff === "function") window.rmMeasureHardOff();
    } catch (_eMeasure) {}
    try {
      if (typeof map !== "undefined" && map && typeof map.closePopup === "function") map.closePopup();
    } catch (_eMap) {}
    var names = ["layer_countries_globe", "layer_moon_globe", "layer_mars_globe"];
    for (var i = 0; i < names.length; i++) {
      try {
        var layer = typeof window !== "undefined" ? window[names[i]] : null;
        if (!layer) continue;
        if (typeof layer._closePopupAndUrl === "function") layer._closePopupAndUrl();
        else if (typeof layer._closePopup === "function") layer._closePopup();
      } catch (_eLayer) {}
    }
    try {
      var custom = document.querySelectorAll(".rm-countries-globe-popup,.rm-moon-globe-popup,.rm-mars-globe-popup");
      for (var j = 0; j < custom.length; j++) {
        try {
          if (custom[j] && custom[j].parentNode) custom[j].parentNode.removeChild(custom[j]);
        } catch (_eDom) {}
      }
    } catch (_eCustom) {}
  } catch (_e) {}
}
try {
  window.rmCloseAllPopups = rmCloseAllPopups;
  if (!window.__rmCloseAllPopupsEscBound) {
    window.__rmCloseAllPopupsEscBound = true;
    document.addEventListener(
      "keydown",
      function (ev) {
        try {
          if (!ev || ev.key !== "Escape") return;
          rmCloseAllPopups();
        } catch (_eEsc) {}
      },
      true,
    );
  }
} catch (_eCloseAllExport) {}
function rmBindWorldPopup(layer, popupContent, hoverFn, opts) {
  function getContent() {
    try {
      return typeof popupContent === "function" ? popupContent() : popupContent;
    } catch (_e) {
      return typeof popupContent === "string" ? popupContent : "";
    }
  }
  opts = opts || {};
  var __rmTouch = false;
  try {
    __rmTouch = !!(typeof RMCore !== "undefined" && RMCore.Browser && RMCore.Browser.touch);
  } catch (_eTch) {
    __rmTouch = false;
  }
  try {
    if (!layer.__rmEnsurePopup) {
      layer.__rmEnsurePopup = function () {
        try {
          if (layer.getPopup && layer.getPopup()) return;
          var __o = window.rmPopupOpts
            ? window.rmPopupOpts({ maxWidth: 540, maxHeight: 460 })
            : { maxWidth: 540, maxHeight: 460, autoPan: false };
          if (opts.hideWideAnchor)
            __o.className = ((__o.className ? String(__o.className) + " " : "") + "rm-no-click-ring").trim();
          if (typeof window.rmBindPopup === "function") window.rmBindPopup(layer, getContent(), __o);
          else layer.bindPopup(getContent(), __o);
        } catch (_e0) {}
      };
    }
  } catch (_eE) {}
  function __rmWorldDoOpenPopup(e, synthTag) {
    try {
      try {
        if (layer) layer.__rmDownToken = 0;
      } catch (_eTok0) {}
      try {
        if (
          (typeof window !== "undefined" && typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn()) ||
          (typeof window !== "undefined" && typeof window.rmMeasureTopIsOn === "function" && window.rmMeasureTopIsOn())
        ) {
          return;
        }
      } catch (_eT) {}

      try {
        if (typeof map !== "undefined" && map && typeof map.closePopup === "function") map.closePopup();
      } catch (_eCP) {}
      try {
        if (layer.getPopup && layer.getPopup()) layer.setPopupContent(getContent());
        else if (layer.__rmEnsurePopup) layer.__rmEnsurePopup();
        else {
          var __o = window.rmPopupOpts
            ? window.rmPopupOpts({ maxWidth: 540, maxHeight: 460 })
            : { maxWidth: 540, maxHeight: 460, autoPan: false };
          if (opts.hideWideAnchor)
            __o.className = ((__o.className ? String(__o.className) + " " : "") + "rm-no-click-ring").trim();
          if (typeof window.rmBindPopup === "function") window.rmBindPopup(layer, getContent(), __o);
          else layer.bindPopup(getContent(), __o);
        }
      } catch (_e0) {}
      try {
        if (e && e.latlng) layer.openPopup(e.latlng);
        else if (typeof layer.openPopup === "function") layer.openPopup();
      } catch (_e1) {}
      if (opts.hideWideAnchor) {
        try {
          var popup = layer.getPopup ? layer.getPopup() : null;
          var el = popup && popup.getElement ? popup.getElement() : null;
          if (el && el.classList) el.classList.add("rm-no-click-ring");
        } catch (_eRing) {}
      }
      try {
        layer.__rmLastOpenAt = Date.now();
        layer.__rmLastOpenTag = synthTag || "";
      } catch (_eLO) {}
      try {
        if (selectedLayer && selectedLayer !== e.target) rmClearSelected();
      } catch (_e2) {}
      rmSelectLayer(e.target);
    } catch (_e) {}
  }
  layer.on({
    mouseout: function (e) {
      try {
        if (layer.__rmHoverTimer) {
          clearTimeout(layer.__rmHoverTimer);
          layer.__rmHoverTimer = 0;
        }
      } catch (_eT) {}
      rmNowStyleFromParents(e.target);
    },
    mouseover: function (e) {
      if (!hoverFn) return;
      try {
        if (layer.__rmHoverTimer) {
          clearTimeout(layer.__rmHoverTimer);
        }
      } catch (_e0) {}
      try {
        layer.__rmHoverTimer = setTimeout(function () {
          try {
            hoverFn(e);
          } catch (_e1) {}
        }, 80);
      } catch (_e2) {
        try {
          hoverFn(e);
        } catch (_e3) {}
      }
    },
    click: function (e) {
      __rmWorldDoOpenPopup(e, "click");
    },
  });
  layer.on("popupclose", function () {
    try {
      if (selectedLayer === layer) rmClearSelected();
    } catch (_e) {}
  });
}

// Country and EEZ records are maintained separately. This audit snapshot only
// harmonizes identically named entities with equal land area, never parent states
// or combined realms (e.g. Denmark versus Kingdom of Denmark).
var rmEarthAuditedCountryFacts = {"ZW":["Zimbabwe",390757,16634373,"Harare"],"KP":["North Korea",120540,26498823,"Pyongyang"],"SY":["Syria",185180,24672760,"Damascus"],"BR":["Brazil",8515767,211998573,"Brasilia"],"ER":["Eritrea",124330,3535603,"Asmara"],"NE":["Niger",1267000,27032412,"Niamey"],"MW":["Malawi",118484,21655286,"Lilongwe"],"MZ":["Mozambique",801590,34631766,"Maputo"],"LR":["Liberia",111369,5612817,"Monrovia"],"SS":["South Sudan",644329,11943408,"Juba"],"SL":["Sierra Leone",71740,8642022,"Freetown"],"MG":["Madagascar",587041,31964956,"Antananarivo"],"TG":["Togo",57000,9515236,"Lome"],"HT":["Haiti",27750,11772557,"Port-au-Prince"],"PH":["Philippines",300000,115843670,"Manila"],"BT":["Bhutan",38394,791524,"Thimphu"],"SG":["Singapore",728,6036860,"Singapore"],"SZ":["Eswatini",17364,1242822,"Mbabane"],"NA":["Namibia",825615,3030131,"Windhoek"],"AM":["Armenia",29743,3033500,"Yerevan"],"EC":["Ecuador",283561,18135478,"Quito"],"LU":["Luxembourg",2586,677012,"Luxembourg"],"FJ":["Fiji",18274,928784,"Suva"],"DM":["Dominica",751,66205,"Roseau"],"VC":["Saint Vincent and the Grenadines",389,100616,"Kingstown"],"XK":["Kosovo",10887,1594353,"Pristina"],"TN":["Tunisia",163610,12277109,"Tunis"],"GE":["Georgia",69700,3699557,"Tbilisi"],"PY":["Paraguay",406752,6929153,"Asuncion"],"ZA":["South Africa",1221037,64007187,"Pretoria"],"QA":["Qatar",11586,2857822,"Doha"],"LK":["Sri Lanka",65610,21916000,"Colombo"],"EG":["Egypt",1010408,116538258,"Cairo"],"ID":["Indonesia",1904569,283487931,"Jakarta"],"AL":["Albania",28748,2377128,"Tirana"],"BA":["Bosnia and Herzegovina",51209,3164253,"Sarajevo"],"MN":["Mongolia",1564116,3524788,"Ulaanbaatar"],"LC":["Saint Lucia",616,179744,"Castries"],"PE":["Peru",1285216,34217848,"Lima"],"LB":["Lebanon",10452,5805962,"Beirut"],"SR":["Suriname",163820,634431,"Paramaribo"],"DZ":["Algeria",2381741,46814308,"Algiers"],"CO":["Colombia",1141748,52886363,"Bogota"],"PW":["Palau",459,17695,"Ngerulmud"],"GY":["Guyana",214969,831087,"Georgetown"],"MK":["North Macedonia",25713,1824359,"Skopje"],"GD":["Grenada",344,117207,"St. George's"],"IR":["Iran",1648195,91567738,"Tehran"],"CR":["Costa Rica",51100,5129910,"San Jose"],"IQ":["Iraq",438317,46042015,"Baghdad"],"AZ":["Azerbaijan",86600,10202830,"Baku"],"BB":["Barbados",431,282467,"Bridgetown"],"BW":["Botswana",581730,2521139,"Gaborone"],"RS":["Serbia",88361,6586476,"Belgrade"],"GA":["Gabon",267668,2538952,"Libreville"],"GQ":["Equatorial Guinea",28051,1892516,"Ciudad de la Paz"],"AR":["Argentina",2780400,45696159,"Buenos Aires"],"GW":["Guinea-Bissau",36125,2201352,"Bissau"],"BF":["Burkina Faso",274222,23548781,"Ouagadougou"],"AF":["Afghanistan",652867,42647492,"Kabul"],"KI":["Kiribati",811,134518,"Tarawa"],"YE":["Yemen",527968,40583164,"Sanaa"],"SB":["Solomon Islands",29000,819198,"Honiara"],"ML":["Mali",1241238,24478595,"Bamako"],"GN":["Guinea",245857,14754785,"Conakry"],"TD":["Chad",1284000,20299123,"N'Djamena"],"RW":["Rwanda",26338,14256567,"Kigali"],"ET":["Ethiopia",1112000,132059767,"Addis Ababa"],"UG":["Uganda",241038,50015092,"Kampala"],"GM":["Gambia",11295,2759988,"Banjul"],"KM":["Comoros",1862,866628,"Moroni"],"DO":["Dominican Republic",48671,11427557,"Santo Domingo"],"CN":["China",9596961,1408975000,"Beijing"],"BY":["Belarus",207600,9132629,"Minsk"],"TH":["Thailand",513120,71668011,"Bangkok"],"MX":["Mexico",1972550,130861007,"Mexico City"],"TM":["Turkmenistan",491210,7494498,"Ashgabat"],"ME":["Montenegro",13812,623525,"Podgorica"],"UY":["Uruguay",176215,3386588,"Montevideo"],"MV":["Maldives",300,527799,"Male"],"BG":["Bulgaria",110994,6441421,"Sofia"],"VE":["Venezuela",916445,28405543,"Caracas"],"PA":["Panama",75417,4515577,"Panama City"],"MT":["Malta",316,568847,"Valletta"],"RO":["Romania",238397,19051804,"Bucharest"],"VU":["Vanuatu",12189,327777,"Port Vila"],"ST":["Sao Tome and Principe",964,235536,"Sao Tome"],"NP":["Nepal",147516,29651054,"Kathmandu"],"BJ":["Benin",114763,14462724,"Porto-Novo"],"TZ":["Tanzania",947303,68560157,"Dodoma"],"LS":["Lesotho",30355,2337423,"Maseru"],"FM":["Micronesia",702,113160,"Palikir"],"TJ":["Tajikistan",142326,10590927,"Dushanbe"],"MH":["Marshall Islands",181,37548,"Majuro"],"SD":["Sudan",1886068,50448963,"Khartoum"],"KZ":["Kazakhstan",2724900,20592571,"Astana"],"AG":["Antigua and Barbuda",442,93772,"St. John's"],"RU":["Russia",17098246,143533851,"Moscow"],"IT":["Italy",301339,58952704,"Rome"],"KN":["Saint Kitts and Nevis",261,46843,"Basseterre"],"LV":["Latvia",64589,1866124,"Riga"],"SC":["Seychelles",452,121354,"Victoria"],"TT":["Trinidad and Tobago",5130,1368333,"Port of Spain"],"MY":["Malaysia",330803,35557673,"Kuala Lumpur"],"PT":["Portugal",92226,10694681,"Lisbon"],"PL":["Poland",312696,36559233,"Warsaw"],"HU":["Hungary",93028,9562065,"Budapest"],"EE":["Estonia",45339,1372341,"Tallinn"],"SK":["Slovakia",49037,5422069,"Bratislava"],"LT":["Lithuania",65300,2888278,"Vilnius"],"KE":["Kenya",580367,56432944,"Nairobi"],"SN":["Senegal",196722,18501984,"Dakar"],"PG":["Papua New Guinea",462840,10576502,"Port Moresby"],"CM":["Cameroon",475442,29123744,"Yaounde"],"ZM":["Zambia",752617,21314956,"Lusaka"],"KG":["Kyrgyzstan",199951,7221868,"Bishkek"],"TV":["Tuvalu",26,9646,"Funafuti"],"CI":["Ivory Coast",322463,31934230,"Yamoussoukro"],"IL":["Israel",20770,9974400,"Jerusalem"],"SI":["Slovenia",20271,2127400,"Ljubljana"],"CZ":["Czechia",78871,10905028,"Prague"],"GR":["Greece",131957,10405134,"Athens"],"CY":["Cyprus",9251,1358282,"Nicosia"],"ES":["Spain",505992,48848840,"Madrid"],"KR":["South Korea",100410,51751065,"Seoul"],"JP":["Japan",377976,123975371,"Tokyo"],"CV":["Cape Verde",4033,524877,"Praia"],"OM":["Oman",309500,5281538,"Muscat"],"UA":["Ukraine",603628,37860221,"Kyiv"],"KH":["Cambodia",181035,17638801,"Phnom Penh"],"MR":["Mauritania",1030000,5169395,"Nouakchott"],"NI":["Nicaragua",130373,6916140,"Managua"],"TL":["East Timor",14874,1400638,"Dili"],"BD":["Bangladesh",148460,173562364,"Dhaka"],"HN":["Honduras",112492,10825703,"Tegucigalpa"],"DJ":["Djibouti",23200,1168722,"Djibouti"],"BE":["Belgium",30689,11858610,"Brussels"],"BH":["Bahrain",786,1588670,"Manama"],"CA":["Canada",9984670,41288599,"Ottawa"],"MU":["Mauritius",2040,1245779,"Port Louis"],"AT":["Austria",83871,9177982,"Vienna"],"DE":["Germany",357600,83516593,"Berlin"],"HR":["Croatia",56594,3866200,"Zagreb"],"SE":["Sweden",447425,10569709,"Stockholm"],"SA":["Saudi Arabia",2149690,35300280,"Riyadh"],"IS":["Iceland",103125,386506,"Reykjavik"],"PK":["Pakistan",881913,251269164,"Islamabad"],"NG":["Nigeria",923768,232679478,"Abuja"],"WS":["Samoa",2831,218019,"Apia"],"AO":["Angola",1246700,37885849,"Luanda"],"TO":["Tonga",747,104175,"Nuku?alofa"],"SM":["San Marino",61,33977,"San Marino"],"TR":["Turkey",783562,85518661,"Ankara"],"CH":["Switzerland",41277,9005582,"Bern"],"KW":["Kuwait",17818,4897263,"Kuwait City"],"MM":["Myanmar",676570,54500091,"Naypyidaw"],"CG":["Congo",342000,6332961,"Brazzaville"],"GH":["Ghana",239567,34427414,"Accra"],"AE":["United Arab Emirates",83600,10986400,"Abu Dhabi"],"BI":["Burundi",27834,14047786,"Gitega"],"MD":["Moldova",33846,2402306,"Chisinau"],"BO":["Bolivia",1098581,12413315,"Sucre"],"SV":["El Salvador",21041,6338193,"San Salvador"],"VN":["Vietnam",331212,100987686,"Hanoi"],"LA":["Laos",236800,7769819,"Vientiane"],"BZ":["Belize",22966,417072,"Belmopan"],"BN":["Brunei",5765,462721,"Bandar Seri Begawan"],"IE":["Ireland",70273,5395790,"Dublin"],"CF":["Central African Republic",622984,5330690,"Bangui"],"CD":["DR Congo",2345409,109276265,"Kinshasa"],"GT":["Guatemala",108889,18406359,"Guatemala City"],"IN":["India",3287263,1450935791,"New Delhi"],"NR":["Nauru",21,11947,"Yaren"],"LY":["Libya",1759541,7381023,"Tripoli"],"UZ":["Uzbekistan",448978,36361859,"Tashkent"],"MA":["Morocco",712550,38081173,"Rabat"],"JM":["Jamaica",10991,2839175,"Kingston"],"JO":["Jordan",89342,11552876,"Amman"],"AD":["Andorra",468,81938,"Andorra la Vella"],"CU":["Cuba",109884,10979783,"Havana"],"LI":["Liechtenstein",160,40450,"Vaduz"],"MC":["Monaco",2,38631,"Monaco"],"SO":["Somalia",637657,19009151,"Mogadishu"],"PS":["Palestine",6220,5289152,"Ramallah"],"BS":["Bahamas",13943,401283,"Nassau"],"FI":["Finland",338145,5619911,"Helsinki"],"NZ":["New Zealand",270467,5287500,"Wellington"],"GB":["United Kingdom",243610,69226000,"London"],"US":["United States",9833520,340110988,"Washington, D.C."],"NL":["Netherlands",41865,17993485,"Amsterdam"],"CL":["Chile",756949,19764771,"Santiago"],"AU":["Australia",7692024,27196812,"Canberra"],"FR":["France",543940,68551653,"Paris"],"NO":["Norway",385207,5572279,"Oslo"]};
var rmEarthAdministrativeCenters = {"GP":"Basse-Terre","GF":"Cayenne","MQ":"Fort-de-France","RE":"Saint-Denis","YT":"Mamoudzou"};
var rmEarthFactSource=null,rmEarthFactIndex=null;
function rmEarthNormalizePopupFacts(q, p, withEEZ) {
  if (/^(overlapping claim|joint regime)/i.test(q.name)) return q;
  var code=String(q.code2||"").toUpperCase(),same=rmEarthAuditedCountryFacts[code];
  function num(v){return Number(String(v==null?"":v).replace(/[,\s]/g,""));}
  // Prefer the live Countries dataset when it is loaded. The audited snapshot
  // is only a fallback for fast EEZ deep links before that data arrives.
  if(withEEZ && window.json_countries && window.json_countries.features && window.json_countries.features.length){
    var source=window.json_countries;
    if(rmEarthFactSource!==source||!rmEarthFactIndex){
      rmEarthFactSource=source;rmEarthFactIndex=new Map();
      source.features.forEach(function(feature){
        var p=feature.properties||{},key=String(p.code2||p.s_kod||"").toUpperCase();
        if(!key)return;
        var name=String(p.name||""),area=num(p.area!=null?p.area:p.s_area),pop=p.population!=null?p.population:p.s_population;
        if(name&&area>0&&pop!=null&&String(pop).trim()!==""&&num(pop)>=0)rmEarthFactIndex.set(key+"|"+name,[name,area,num(pop),p.capital||p.s_capital]);
      });
    }
    var live=rmEarthFactIndex.get(code+"|"+q.name);
    if(live)same=live;
  }
  if (withEEZ && same && q.name===same[0] && num(q.area)===same[1]) {
    q.population=same[2];
    if(same[3])q.capital=same[3];
  }
  if (!q.capital && rmEarthAdministrativeCenters[code] && /\(France\)$/.test(q.name)) q.capital=rmEarthAdministrativeCenters[code];
  if (!q.capital && /^Easter Island \(Chile\)$/i.test(q.name)) q.capital="Hanga Roa";
  // Mayotte country record has area and population swapped. INSEE 2026 census.
  if(code==="YT" && /^Mayotte(?: \(France\))?$/i.test(q.name)){q.area=374;q.population=323153;q.capital="Mamoudzou";}
  // Armstat 1 October 2026, permanent population; both map modes must agree.
  if(code==="AM" && q.name==="Armenia"){q.area=29743;q.population=3111200;}
  return q;
}
// Sort a navigation list without changing the map's feature collection.
var rmCountryOrder = {country:"name", eez:"name"};
function rmSortCountryNav(items, isEez) {
  var key = rmCountryOrder[isEez ? "eez" : "country"];
  function number(value) {
    var raw = String(value ?? "").replace(/[,\s]/g, "");
    return raw && Number.isFinite(+raw) ? +raw : -Infinity;
  }
  var rows = items.map(function(item) {
    var p = item.properties, value = 0;
    if (key !== "name") {
      var facts = rmEarthNormalizePopupFacts({
        name:p.name, code2:p.code2 ?? p.s_kod,
        area:p.area ?? p.s_area, population:p.population ?? p.s_population
      }, p, isEez);
      value = number(facts[key]);
      if (key === "eez") {
        var zone = number(p.eez ?? p.s_eez), total = number(p.areaeez ?? p.s_areaeez), area = number(facts.area);
        value = zone > 0 ? zone : area > 0 && total > area ? total - area : -Infinity;
      }
    }
    return {item, value, name:String(p.name || ""), id:String(p.id ?? p.s_id ?? "")};
  });
  rows.sort((a,b) => b.value - a.value || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  return rows.map(row => row.item);
}
function rmCountryPopupHtml(p, withEEZ, withLinks, navigation) {
  p = p || {};
  try {
    var q = { id: p.id != null ? String(p.id) : "", name: p.name != null ? String(p.name) : "" };
    q.type = withEEZ ? "eez" : "country";
    q.__rm_nav = navigation || "countries";
    q.__rm_skip_nav_arrows = !!(withEEZ && /^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String(p.name || "")));
    q.code2 = p.code2 != null ? String(p.code2) : p.s_kod != null ? String(p.s_kod) : "";
    q.code3 = p.code3 != null ? String(p.code3) : p.s_kod3 != null ? String(p.s_kod3) : "";
    if (!withEEZ) {
      if (p.wikipedia != null) q.wikipedia = String(p.wikipedia);
      if (p.wikidata != null) q.wikidata = String(p.wikidata);
      if (p.britannica != null) q.britannica = String(p.britannica);
      if (p.ciaFactbook != null) q.ciaFactbook = String(p.ciaFactbook);
      if (p.worldBank != null) q.worldBank = String(p.worldBank);
      if (p.unData != null) q.unData = String(p.unData);
    }
    // The audit found the flag on 20 normal country records with valid values.
    // Keep disputed/joint areas exempt, but do not suppress actual country facts.
    var showAreaPopulation = !p.hideAreaPopulation || !/^\s*(overlapping claim|joint regime)/i.test(q.name);
    if (showAreaPopulation) {
      if (p.area != null) q.area = p.area;
      else if (p.s_area != null) q.area = p.s_area;
      if (p.population != null) q.population = p.population;
      else if (p.s_population != null) q.population = p.s_population;
    }
    if (p.capital != null) q.capital = p.capital;
    else if (p.s_capital != null) q.capital = p.s_capital;
    if (withEEZ && showAreaPopulation) {
      if (p.eez != null) q.eez = p.eez;
      else if (p.s_eez != null) q.eez = p.s_eez;
      if (p.areaeez != null) q.areaeez = p.areaeez;
      else if (p.s_areaeez != null) q.areaeez = p.s_areaeez;
    }
    if (withLinks) {
      if (p.web != null) q.web = p.web;
      else if (p.s_web != null) q.web = p.s_web;
      if (p.web_text != null) q.web_text = p.web_text;
      else if (p.s_webt != null) q.web_text = p.s_webt;
    }
    q.flag = p.flag != null ? String(p.flag) : p.s_flags != null ? String(p.s_flags) : "";
    var eezDescription = p.desc != null ? String(p.desc) : p.s_desc != null ? String(p.s_desc) : null;
    if (eezDescription != null) q.desc = withEEZ ? eezDescription.replace(/\bEEZs?\b/gi, function (term) { return /s$/i.test(term) ? "Exclusive Economic Zones" : "Exclusive Economic Zone"; }) : eezDescription;
    if (p.img != null) q.img = String(p.img);
    return window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(rmEarthNormalizePopupFacts(q,p,withEEZ)) : "<b>" + q.name + "</b>";
  } catch (_e) {
    return "<b>" + String((p || {}).name || "") + "</b>";
  }
}

function rmCountriesMercatorFillOpacity() {
  try {
    var key = String(window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "physical").toLowerCase();
    return key === "blank" ? 1 : 0.5;
  } catch (_e) {
    return 1;
  }
}
function rmRefreshCountriesMercatorFillOpacity() {
  try {
    var fillOpacity = rmCountriesMercatorFillOpacity();
    function apply(layer, strokeOpacity) {
      try {
        if (!layer || !layer.eachLayer) return;
        layer.eachLayer(function (child) {
          try {
            if (child && child.setStyle) {
              if (selectedLayer === child) {
                child.setStyle({
                  fillOpacity: fillOpacity,
                  color: "#FFD700",
                  weight: 10,
                  opacity: 1,
                  lineCap: "round",
                  lineJoin: "round",
                });
                try {
                  if (child._path && child._path.style)
                    child._path.style.setProperty("fill-opacity", String(fillOpacity), "important");
                } catch (_eSelectedOpacity) {}
              } else child.setStyle({ fillOpacity: fillOpacity, opacity: strokeOpacity });
            }
          } catch (_eChild) {}
        });
      } catch (_eApply) {}
    }
    apply(window.layer_staty_1, 1);
    apply(window.layer_eez_map, 0);
  } catch (_e) {}
}
function style_statyeez_0_0(feature) {
  return {
    fillOpacity: rmCountriesMercatorFillOpacity(),
    opacity: 0,
    interactive: true,
    className: rmColorClassFromFeature(feature, "color"),
  };
}
function pop_statyeez_0(feature, layer) {
  try {
    layer.__rmRouteKey = "eez";
  } catch (_eRoute0) {}
  try {
    if (feature && feature.properties) feature.properties.__rm_route = "eez";
  } catch (_eRoute1) {}
  var p = feature && feature.properties ? feature.properties : {};
  var popupContent = rmCountryPopupHtml(p, true, true);
  rmBindWorldPopup(layer, popupContent, typeof hoverCountry === "function" ? hoverCountry : null, {
    touchNoSynth: true,
    hideWideAnchor: true,
    
  });
}
window.rmInit_eez=function(){if(!window.layer_eez_map&&window.json_eez)window.layer_eez_map=rmEarthFlatGroup(json_eez,'eez');};
function rmKeepPointPopupOpen(layer) {
  try {
    if (!layer || !layer.on || layer.__rmKeepPointPopupOpen) return;
    layer.__rmKeepPointPopupOpen = true;
    try {
      layer.__rmRouteKey = "countries";
    } catch (_eR) {}
    layer.on("click", function (e) {
      try {
        if (e && e.originalEvent && typeof RMCore !== "undefined" && RMCore.DomEvent) RMCore.DomEvent.stop(e.originalEvent);
      } catch (_e0) {}
      try {
        setTimeout(function () {
          try {
            if (layer && layer.openPopup) layer.openPopup();
          } catch (_e1) {}
        }, 40);
      } catch (_e2) {}
    });
  } catch (_e) {}
}
window.rmInit_capitals=function(){if(!window.layer_capitals&&window.json_cities)window.layer_capitals=rmEarthFlatGroup(json_cities,'capitals');};
function rmProjectCountriesSpheresLatLng(lon, lat) {
  try {
    lon = Number(lon);
    lat = Number(lat);
    if (!isFinite(lon) || !isFinite(lat)) return null;
    var svgW = 230;
    var svgH = 230;
    var mercMax = Math.PI;
    var cxNorth = 70.383912;
    var cxSouth = 176.21658;
    var cy = 95.917122;
    var r = 52.289097;
    var globalYOffset = -0.0233;
    var globalLngOffset = -0.138;
    var globalLatOffset = -0.418;
    var rad = Math.PI / 180;
    var cx = lat >= 0 ? cxNorth : cxSouth;
    var rr = lat >= 0 ? (r * (90 - lat)) / 90 : (r * (90 + lat)) / 90;
    var angle = lat >= 0 ? lon : 180 - lon;
    var sx = cx + rr * Math.sin(angle * rad);
    var sy = cy + rr * Math.cos(angle * rad) + globalYOffset;
    var outLng = -180 + (360 * sx) / svgW + globalLngOffset;
    var mercY = mercMax - (2 * mercMax * sy) / svgH;
    var outLat = ((2 * Math.atan(Math.exp(mercY)) - Math.PI / 2) * 180) / Math.PI + globalLatOffset;
    return RMCore.latLng(Math.round(outLat * 100000000) / 100000000, Math.round(outLng * 100000000) / 100000000);
  } catch (_e) {}
  return null;
}
try {
  window.rmProjectCountriesSpheresLatLng = rmProjectCountriesSpheresLatLng;
} catch (_eProjSpheres) {}
function rmUnprojectCountriesSpheresLatLng(latlng) {
  try {
    if (!latlng) return null;
    var outLat = Number(latlng.lat);
    var outLng = Number(latlng.lng);
    if (!isFinite(outLat) || !isFinite(outLng)) return null;
    var svgW = 230;
    var svgH = 230;
    var mercMax = Math.PI;
    var cxNorth = 70.383912;
    var cxSouth = 176.21658;
    var cy = 95.917122;
    var r = 52.289097;
    var globalYOffset = -0.0233;
    var globalLngOffset = -0.138;
    var globalLatOffset = -0.418;
    var sx = ((outLng - globalLngOffset + 180) / 360) * svgW;
    var rawLat = outLat - globalLatOffset;
    var mercY = Math.log(Math.tan(Math.PI / 4 + (rawLat * Math.PI) / 180 / 2));
    var sy = ((mercMax - mercY) / (2 * mercMax)) * svgH;
    function normLng(lng) {
      lng = Number(lng);
      while (lng > 180) lng -= 360;
      while (lng < -180) lng += 360;
      return lng;
    }
    function fromHemisphere(cx, north) {
      var dx = sx - cx;
      var dy = sy - cy - globalYOffset;
      var rr = Math.sqrt(dx * dx + dy * dy);
      if (!isFinite(rr) || rr > r) return null;
      var angle = (Math.atan2(dx, dy) * 180) / Math.PI;
      var lat = north ? 90 - (rr / r) * 90 : -90 + (rr / r) * 90;
      var lng = north ? angle : 180 - angle;
      return {
        lat: Math.round(lat * 1000000) / 1000000,
        lng: Math.round(normLng(lng) * 1000000) / 1000000,
        rr: rr,
      };
    }
    var n = fromHemisphere(cxNorth, true);
    var s = fromHemisphere(cxSouth, false);
    var best = n && s ? (n.rr <= s.rr ? n : s) : n || s;
    return best ? RMCore.latLng(best.lat, best.lng) : null;
  } catch (_e) {}
  return null;
}
try {
  window.rmUnprojectCountriesSpheresLatLng = rmUnprojectCountriesSpheresLatLng;
} catch (_eUnprojSpheres) {}
function __rmEnsureCitiesSpheresData() {
  try {
    if (typeof json_cities === "undefined" || !json_cities || !json_cities.features) return;
    if (window.__rmCitiesSpheresRuntime === true && typeof json_cities_spheres !== "undefined") return;
    function projectCity(lon, lat) {
      var ll = rmProjectCountriesSpheresLatLng(lon, lat);
      return ll ? [ll.lng, ll.lat] : [0, 0];
    }
    var fc = {
      type: json_cities.type || "FeatureCollection",
      name: json_cities.name || "cities_spheres_runtime",
      crs: json_cities.crs,
      features: json_cities.features.map(function (feature) {
        var coords = feature && feature.geometry && feature.geometry.coordinates ? feature.geometry.coordinates : null;
        var lon = coords ? Number(coords[0]) : 0;
        var lat = coords ? Number(coords[1]) : 0;
        return {
          type: feature.type || "Feature",
          properties: feature.properties || {},
          geometry: {
            type: "Point",
            coordinates: projectCity(lon, lat),
          },
        };
      }),
    };
    window.json_cities_spheres = fc;
    try {
      json_cities_spheres = fc;
    } catch (_e1) {}
    window.__rmCitiesSpheresRuntime = true;
  } catch (_e0) {}
}
window.rmInit_capitals_spheres = function () {
  try {
    if (window.layer_capitals_spheres) return;
    __rmEnsureCitiesSpheresData();
    if (typeof json_cities_spheres === "undefined") return;
    function pop_capitals_spheres_0(feature, layer) {
      var p = feature && feature.properties ? feature.properties : {};
      var q = Object.assign({}, p, { type: "capital" });
      try {
        q.__rm_nav = "countries";
      } catch (_eN) {}
      var html = "";
      try {
        html = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>";
      } catch (_e) {
        html = "<b>" + String(q.name || "") + "</b>";
      }
      try {
        rmBindPopup(layer, html, { maxWidth: 540, autoPan: false, closeButton: true, closeOnClick: false });
      } catch (_e2) {
        try {
          if (typeof window.rmBindPopup === "function")
            window.rmBindPopup(layer, html, { maxWidth: 540, autoPan: false, closeButton: true, closeOnClick: false });
          else layer.bindPopup(html, { maxWidth: 540, autoPan: false, closeButton: true, closeOnClick: false });
        } catch (_e3) {}
      }
      try {
        rmKeepPointPopupOpen(layer);
      } catch (_e4) {}
    }
    function __rmCapitalsSpheresSizeForZoom(z) {
      if (z >= 8) return 64;
      if (z >= 6) return 48;
      return 32;
    }
    function __rmCapitalsSpheresLabelAnchorForZoom(z) {
      if (z >= 8) return [-25, 8];
      if (z >= 6) return [-17, 8];
      return [-9, 8];
    }
    function __rmCapitalsSpheresMakeIco(s) {
      return RMCore.icon({
        iconUrl: "markers/gold.svg",
        iconSize: [s, s],
        iconAnchor: [Math.round(s / 2), Math.round(s / 2)],
      });
    }
    function __rmCapitalsSpheresUpdateIcons() {
      try {
        if (!map || !map.getZoom || !window.layer_capitals_spheres) return;
        var z = map.getZoom();
        var s = __rmCapitalsSpheresSizeForZoom(z);
        var ico = __rmCapitalsSpheresMakeIco(s);
        var anch = __rmCapitalsSpheresLabelAnchorForZoom(z);
        window.layer_capitals_spheres.eachLayer(function (m) {
          try {
            if (m && m.setIcon) m.setIcon(ico);
          } catch (_e1) {}
          try {
            var lab = m && m.__rmLabel ? m.__rmLabel : null;
            if (lab && lab.setIcon) {
              var nm = String(lab.__rmName || "");
              if (nm)
                lab.setIcon(RMCore.divIcon({ className: "rm-city-label", html: nm, iconSize: null, iconAnchor: anch }));
            }
          } catch (_e2) {}
        });
      } catch (_e0) {}
    }
    var ico = __rmCapitalsSpheresMakeIco(__rmCapitalsSpheresSizeForZoom(map && map.getZoom ? map.getZoom() : 0));
    window.layer_capitals_spheres = RMCore.geoJson(json_cities_spheres, {
      attribution: "",
      interactive: true,
      layerName: "layer_capitals_spheres",
      pane: "pane_night_caps",
      onEachFeature: pop_capitals_spheres_0,
      pointToLayer: function (f, ll) {
        var p = f && f.properties ? f.properties : {};
        var m = RMCore.marker(ll, { icon: ico, interactive: true, keyboard: false, bubblingMouseEvents: false });
        try {
          var nm = String(p.name || "");
          if (nm) {
            var lab = RMCore.marker(ll, {
              interactive: false,
              keyboard: false,
              pane: "pane_night_caps",
              icon: RMCore.divIcon({
                className: "rm-city-label",
                html: nm,
                iconSize: null,
                iconAnchor: __rmCapitalsSpheresLabelAnchorForZoom(map && map.getZoom ? map.getZoom() : 0),
              }),
            });
            lab.__rmName = nm;
            m.__rmLabel = lab;
            m.on("add", function () {
              try {
                if (m._map) lab.addTo(m._map);
              } catch (_e) {}
            });
            m.on("remove", function () {
              try {
                if (lab) lab.remove();
              } catch (_e2) {}
            });
          }
        } catch (_e3) {}
        return m;
      },
    });
    try {
      if (map && map.on) {
        if (!map.__rmCapitalsSpheresZoomHook) {
          map.__rmCapitalsSpheresZoomHook = true;
          map.on("zoomend", function () {
            try {
              __rmCapitalsSpheresUpdateIcons();
            } catch (_e1) {}
          });
        }
        __rmCapitalsSpheresUpdateIcons();
      }
    } catch (_e5) {}
  } catch (_e) {}
};
function pop_staty_11(feature, layer) {
  rmBindWorldPopup(
    layer,
    function () {
      try {
        var props = layer && layer.feature && layer.feature.properties ? layer.feature.properties : {};
        return rmCountryPopupHtml(props, false, true);
      } catch (_e) {
        return "";
      }
    },
    null,
    { touchNoSynth: true, hideWideAnchor: true },
  );
}

var CartoDB_PositronOnlyLabels = rmEarthTileHandle("https://{s}.basemaps.cartocdn.com/light_only_labels/{z}/{x}/{y}{r}.png", {
  attribution: '© OSM © CARTO | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  subdomains: "abcd",
  maxZoom: 20,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_labels",
});
var layer_staty_11=rmEarthFlatGroup(json_countries,'outline');
try {
  window.layer_staty_11 = layer_staty_11;
  window.layer_countries_spheres_lines = layer_countries_spheres_lines;
  window.CartoDB_PositronOnlyLabels = CartoDB_PositronOnlyLabels;
} catch (_e) {}
try {
  if (map && map.on && layer_staty_11 && layer_staty_11.setStyle) {
    map.on("zoomend", function () {
      try {
        layer_staty_11.setStyle(layer_staty_11.options.style);
      } catch (_e1) {}
    });
  }
} catch (_e0) {}
var layer_staty_10 = rmEarthTileHandle("/tiles/countries/{z}/{x}/{y}.png", {
  attribution: "",
  interactive: false,
  layerName: "layer_staty_10",
  className: "rm-country-lines-tiles",
  pane: "pane_world_lines",
  opacity: 1,
  minZoom: 0,
  maxZoom: 20,
  maxNativeZoom: 7,
  tileSize: 256,
  noWrap: true,
  bounds: [
    [-85.05112878, -180],
    [85.05112878, 180],
  ],
  crossOrigin: false,
});
var layer_staty_10_caps = rmEarthTileHandle("/tiles/countries/{z}/{x}/{y}.png", {
  attribution: "",
  interactive: false,
  layerName: "layer_staty_10_caps",
  className: "rm-country-lines-tiles",
  pane: "pane_world_lines",
  opacity: 1,
  minZoom: 0,
  maxZoom: 20,
  maxNativeZoom: 7,
  tileSize: 256,
  noWrap: true,
  bounds: [
    [-85.05112878, -180],
    [85.05112878, 180],
  ],
  crossOrigin: false,
});
try {
  window.layer_staty_10_caps = layer_staty_10_caps;
} catch (_e) {}
var layer_countries_spheres_lines = rmEarthTileHandle("/tiles/countries_spheres_lines/{z}/{x}/{y}.png", {
  attribution: "",
  interactive: false,
  layerName: "layer_countries_spheres_lines",
  className: "rm-countries-spheres-lines-tiles",
  pane: "pane_world_lines",
  opacity: 1,
  minZoom: 0,
  maxZoom: 20,
  maxNativeZoom: 4,
  tileSize: 256,
  noWrap: true,
  bounds: [
    [-85.05112878, -180],
    [85.05112878, 180],
  ],
  crossOrigin: false,
});
function rmBindSphereEdgeClip(layer) {
  try {
    if (!layer || !layer.on || layer.__rmSphereEdgeClip) return;
    layer.__rmSphereEdgeClip = true;
    layer.on("add", function () {
      requestAnimationFrame(function () { if (layer._path) rmApplySelectedInnerClip(layer); });
    });
    layer.on("remove", function () { rmClearSelectedInnerClip(layer); });
    if (layer._map && layer._path) rmApplySelectedInnerClip(layer);
  } catch (_e) {}
}
function pop_staty_1(feature, layer) {
  rmBindSphereEdgeClip(layer);
  var p = feature && feature.properties ? feature.properties : {};
  var popupContent = rmCountryPopupHtml(p, false, true);
  rmBindWorldPopup(layer, popupContent, typeof hoverCountry === "function" ? hoverCountry : null, {
    touchNoSynth: true,
    hideWideAnchor: true,
    
  });
}
function rmCountryLookupNorm(v) {
  return String(v == null ? "" : v)
    .trim()
    .toLowerCase();
}
function rmCountryLookupAdd(index, key, feature) {
  key = rmCountryLookupNorm(key);
  if (key && !index[key]) index[key] = feature;
}
function rmCountryLookupPair(prefix, value) {
  if (value == null || value === "") return "";
  return prefix + ":" + value;
}
function rmCountryFeatureIndex() {
  try {
    if (window.__rmCountryFeatureIndex) return window.__rmCountryFeatureIndex;
  } catch (_e0) {}
  var index = {};
  try {
    var features =
      typeof json_countries !== "undefined" && json_countries && json_countries.features ? json_countries.features : [];
    for (var i = 0; i < features.length; i++) {
      var feature = features[i] || {};
      var p = feature.properties || {};
      rmCountryLookupAdd(index, p.id, feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("id", p.id), feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("code2", p.code2), feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("code3", p.code3), feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("flag", p.flag), feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("coat", p.coat), feature);
      rmCountryLookupAdd(index, rmCountryLookupPair("name", p.name), feature);
    }
  } catch (_e1) {}
  try {
    window.__rmCountryFeatureIndex = index;
  } catch (_e2) {}
  return index;
}
function rmCountryFeatureFromProps(props) {
  try {
    props = props || {};
    var index = rmCountryFeatureIndex();
    var keys = [
      props.id,
      rmCountryLookupPair("id", props.id),
      rmCountryLookupPair("code2", props.code2 != null ? props.code2 : props.s_kod),
      rmCountryLookupPair("code3", props.code3 != null ? props.code3 : props.s_kod3),
      rmCountryLookupPair("flag", props.flag != null ? props.flag : props.s_flags),
      rmCountryLookupPair("coat", props.coat != null ? props.coat : props.s_coats),
      rmCountryLookupPair("name", props.name != null ? props.name : props.tname),
      rmCountryLookupPair("name", props.tname),
    ];
    for (var i = 0; i < keys.length; i++) {
      var f = index[rmCountryLookupNorm(keys[i])];
      if (f) return f;
    }
  } catch (_e) {}
  return null;
}
function rmCountryFeatureKey(feature) {
  try {
    var p = feature && feature.properties ? feature.properties : {};
    var f = rmCountryFeatureFromProps(p);
    var q = f && f.properties ? f.properties : p;
    return rmCountryLookupNorm(q.id || q.code3 || q.code2 || q.name || "");
  } catch (_e) {}
  return "";
}
function rmFindCountryPopupLayer(countryFeature) {
  var wanted = rmCountryFeatureKey(countryFeature);
  if (!wanted) return null;
  function walk(node) {
    var found = null;
    try {
      if (!node) return null;
      if (node.feature && rmCountryFeatureKey(node.feature) === wanted) return node;
      if (node.eachLayer) {
        node.eachLayer(function (child) {
          if (found) return;
          found = walk(child);
        });
      }
    } catch (_e) {}
    return found;
  }
  try {
    var candidates = [window.layer_countries_spheres, window.layer_staty_1];
    var roots = [];
    var m = window.map || null;
    for (var r = 0; r < candidates.length; r++) {
      try {
        if (candidates[r] && m && m.hasLayer && m.hasLayer(candidates[r])) roots.push(candidates[r]);
      } catch (_eA) {}
    }
    for (var rr = 0; rr < candidates.length; rr++) {
      if (candidates[rr] && roots.indexOf(candidates[rr]) === -1) roots.push(candidates[rr]);
    }
    for (var i = 0; i < roots.length; i++) {
      if (!roots[i]) continue;
      var hit = walk(roots[i]);
      if (hit) return hit;
    }
  } catch (_e2) {}
  return null;
}
function rmOpenCountryPopupForProps(props, latlng) {
  try {
    var countryFeature = rmCountryFeatureFromProps(props);
    if (!countryFeature) return false;
    var layer = rmFindCountryPopupLayer(countryFeature);
    var m = window.map || (layer && layer._map) || null;
    // Raster/SVG Countries backgrounds may keep the popup polygon off the map.
    // Mount that country's geometry before dispatching its normal selection click.
    if (layer && m && !layer._map && m.addLayer) {
      m.addLayer(layer);
      if (layer.once) layer.once("popupclose", function () {
        if (m.hasLayer(layer)) m.removeLayer(layer);
      });
    }
    if (layer && layer.fire) {
      layer.fire("click", { latlng: latlng, target: layer, sourceTarget: layer }, true);
      return true;
    }
    if (layer && layer.openPopup) {
      try {
        if (layer.__rmEnsurePopup) layer.__rmEnsurePopup();
      } catch (_eEns) {}
      try {
        if (latlng && layer.getPopup && layer.getPopup()) layer.getPopup().setLatLng(latlng);
      } catch (_eLat) {}
      try {
        layer.openPopup(latlng);
      } catch (_eOpen) {
        layer.openPopup();
      }
      return true;
    }
    if (m && RMCore && RMCore.popup) {
      var p = countryFeature.properties || {};
      var popup = RMCore.popup(
        window.rmPopupOpts
          ? window.rmPopupOpts({ maxWidth: 540, maxHeight: 460 })
          : { maxWidth: 540, maxHeight: 460, autoPan: true },
      )
        .setLatLng(latlng || (m.getCenter ? m.getCenter() : [0, 0]))
        .setContent(rmCountryPopupHtml(p, false, true));
      popup.openOn(m);
      setTimeout(function () {
        try {
          var el = popup.getElement ? popup.getElement() : null;
          if (window.rmUiOnPopupOpen) window.rmUiOnPopupOpen(el);
        } catch (_eUi) {}
      }, 0);
      return true;
    }
  } catch (_e) {}
  return false;
}
function rmBindCountryTooltipClick(marker, feature, latlng) {
  var props = feature && feature.properties ? feature.properties : {};
  var open = function (ev) {
    try {
      if (ev) {
        if (ev.preventDefault) ev.preventDefault();
        if (ev.stopPropagation) ev.stopPropagation();
        if (ev.originalEvent && ev.originalEvent.stopPropagation) ev.originalEvent.stopPropagation();
        if (ev.originalEvent && ev.originalEvent.preventDefault) ev.originalEvent.preventDefault();
      }
    } catch (_e0) {}
    var clickedLatLng = null;
    try {
      if (ev && ev.originalEvent && ev.originalEvent.clientX != null && map && map.mouseEventToLatLng)
        clickedLatLng = map.mouseEventToLatLng(ev.originalEvent);
      else if (ev && ev.clientX != null && map && map.mouseEventToLatLng)
        clickedLatLng = map.mouseEventToLatLng(ev);
      else if (ev && ev.latlng) clickedLatLng = ev.latlng;
    } catch (_eClickLatLng) {}
    rmOpenCountryPopupForProps(props, clickedLatLng || latlng);
  };
  try {
    marker.on("click", open);
  } catch (_e1) {}
  var bindElement = function () {
    try {
      var tip = marker.getTooltip ? marker.getTooltip() : null;
      var el = tip && tip.getElement ? tip.getElement() : null;
      if (!el || el.__rmCountryLabelClickBound) return;
      el.__rmCountryLabelClickBound = true;
      el.addEventListener(
        "pointerdown",
        function (ev) {
          try {
            ev.stopPropagation();
          } catch (_e2) {}
        },
        true,
      );
      el.addEventListener(
        "mousedown",
        function (ev) {
          try {
            ev.stopPropagation();
          } catch (_e3) {}
        },
        true,
      );
      el.addEventListener("click", open, true);
    } catch (_e4) {}
  };
  try {
    marker.on("add tooltipopen", bindElement);
  } catch (_e5) {}
  setTimeout(bindElement, 0);
  setTimeout(bindElement, 80);
}
function style_staty_1(feature) {
  return {
    fillOpacity: rmCountriesMercatorFillOpacity(),
    color: "gray",
    opacity: 1,
    dashArray: "",
    lineCap: "round",
    lineJoin: "round",
    weight: 1.0,
    interactive: true,
    className: rmColorClassFromFeature(feature, "color") + " rm-countries-base-feature",
    smoothFactor: 0.1,
    pane: "pane_world",
  };
}
function rmSolidColorFromFeature(feature, prop) {
  try {
    var v = feature && feature.properties ? feature.properties[prop || "color"] : null;
    var k = String(v);
    if (k === "1") return "#fab393";
    if (k === "2") return "#9b8fc4";
    if (k === "3") return "BurlyWood";
    if (k === "4") return "#89c764";
    if (k === "5") return "#F4CB69";
    if (k === "6") return "#c66953";
    return "gray";
  } catch (_e) {
    return "gray";
  }
}
function style_staty_spheres_1(feature) {
  return {
    fillColor: "transparent",
    fillOpacity: 0,
    color: rmSolidColorFromFeature(feature, "color"),
    opacity: 0.8,
    dashArray: "",
    lineCap: "round",
    lineJoin: "round",
    weight: 8,
    interactive: true,
    smoothFactor: 0.1,
    pane: "pane_world",
  };
}
var layer_staty_1=rmEarthFlatGroup(json_countries,'countries');
var layer_countries_spheres = null;
function rmInit_countries_spheres() {
  try {
    if (window.layer_countries_spheres) return window.layer_countries_spheres;
    if (typeof json_countries_spheres === "undefined" || !json_countries_spheres) return null;
    window.layer_countries_spheres = new RMCore.geoJson(json_countries_spheres, {
      attribution: 'Natural Earth | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
      interactive: true,
      layerName: "layer_countries_spheres",
      onEachFeature: pop_staty_1,
      style: style_staty_spheres_1,
      pane: "pane_world",
    });
    try {
      layer_countries_spheres = window.layer_countries_spheres;
    } catch (_e1) {}
    return window.layer_countries_spheres;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_countries_spheres = rmInit_countries_spheres;
  window.layer_countries_spheres = layer_countries_spheres;
} catch (_e) {}
// Extended Earth camera range for the live satellite overlay (v=56).
function rmEarthSatelliteZoomActive(){return /(?:^|-)(?:56|118)(?:-|$)/.test(new URLSearchParams(location.search).get('v')||'');}
function rmEarthSatelliteFar(){return rmEarthSatelliteZoomActive()?5.2*Math.pow(2,2.5):5.2;}
function rmEarthSatelliteCamera(z){return 5.2*Math.pow(2,-Math.max(-5,z)/2);}
function rmEarthSatelliteZoom(distance){return Math.max(-5,Math.min(0,Math.round(-2*Math.log2(distance/5.2))));}
// Zoom 1–14 keeps the existing globe distances. Beyond 14 use the
// existing spherical XYZ renderer with a narrower lens, not a second map.
var RM_EARTH_DETAIL_START=1.1,RM_EARTH_DETAIL_MIN=.35;
// A single integer zoom is encoded by the existing Earth camera state.
function rmEarthGlobeZoomToState(z){
  z=Number(z);if(!isFinite(z))return 3.1;
  if(z<=0&&rmEarthSatelliteZoomActive())return rmEarthSatelliteCamera(Math.round(z));
  z=Math.max(1,Math.min(19,z));
  return z<=10?5.2-z*.35:Math.max(RM_EARTH_DETAIL_MIN,1.7-(z-10)*.15);
}
function rmEarthGlobeStateToZoom(d){
  d=Number(d);if(!isFinite(d))return 3;
  if(d>=5.025&&rmEarthSatelliteZoomActive())return rmEarthSatelliteZoom(d);
  return d>=1.7?Math.max(1,Math.min(10,Math.round((5.2-d)/.35))):Math.max(11,Math.min(19,10+Math.round((1.7-d)/.15)));
}
// Camera geometry is independent of the selected Earth background.
function rmEarthGlobeDetailLens(layer,distance,latitude){
  var h=Math.max(1,layer._container?.clientHeight||720),w=Math.max(1,layer._container?.clientWidth||h);
  var tangent=Math.tan(19*Math.PI/180)*Math.max(1,h/w);
  var cosLat=Math.max(.087,Math.abs(Math.cos(latitude??layer._rotX??0)));
  var startPixels=2*Math.PI*(h/(2*tangent))*cosLat/(256*(RM_EARTH_DETAIL_START-1));
  var factor=Math.max(1,Math.pow(2,19)/startPixels);
  var progress=Math.max(0,Math.min(1,(RM_EARTH_DETAIL_START-distance)/(RM_EARTH_DETAIL_START-RM_EARTH_DETAIL_MIN)));
  return {distance:Math.max(RM_EARTH_DETAIL_START,distance),fov:2*Math.atan(tangent/Math.pow(factor,progress))*180/Math.PI,factor:factor};
}
// Match the simplified rings to the shared +/-180 crossings in the detailed
// EEZ/land cells (columns 0 and 255). Preserve the two map edges for Mercator.
const rmJoinedRussianRings=new WeakSet();
function rmJoinRussianRings(data,eez){
  if(!data?.features?.length||data.marineOnly||data.__rmOSMTiled||rmJoinedRussianRings.has(data))return;
  const spans=eez?[[59.7879767,74.9184315]]:[[65.0388028,68.9770235],[70.9754588,71.5313269]];
  for(const f of data.features){
    const p=f.properties||{},g=f.geometry;
    if(!g||!(p.name==='Russia'||p.code2==='RU'||p.s_kod==='RU'||/^(country|eez)-ru$/.test(p.id)))continue;
    const polys=g.type==='MultiPolygon'?g.coordinates:g.type==='Polygon'?[g.coordinates]:[];
    // The merged Russian zone also has narrow inland notches and holes
    // left by the two land pieces. This strip is wholly inside the zone.
    if(eez){
      const inside=([x,y])=>Math.abs(x)>=179&&y>=61&&y<=74;
      for(const poly of polys){
        for(let i=poly.length-1;i>0;i--)if(poly[i].every(inside))poly.splice(i,1);
        for(const ring of poly){
          for(let i=0;i<ring.length;i++){
            const p=ring[i];
            if(inside(p))ring[i]=[p[0]<0?-180:180,p[1]];
          }
        }
      }
    }
    for(const [south,north] of spans){
      const pair=new Map();
      for(const poly of polys){
        const ring=poly[0];
        if(!ring||ring.length<4)continue;
        const last=ring[ring.length-1],closed=last[0]===ring[0][0]&&last[1]===ring[0][1];
        const n=ring.length-(closed?1:0),tolerance=Math.min(.55,(north-south)*.3);
        // Follow only a continuous, north/south cut between the two crossings.
        for(let start=0;start<n;start++){
          const a=ring[start],edge=a[0]<0?-180:180;
          if(Math.abs(a[0]-edge)>.85||Math.abs(a[1]-south)>tolerance)continue;
          for(const dir of [-1,1]){
            let prev=a;
            for(let step=1;step<n-1;step++){
              const b=ring[(start+dir*step+n)%n];
              if(Math.abs(b[0]-edge)>.85||b[1]<prev[1]-1e-6||b[1]>north+tolerance)break;
              prev=b;
              if(b[1]<north-tolerance)continue;
              const score=Math.abs(a[0]-edge)+Math.abs(b[0]-edge)+Math.abs(a[1]-south)+Math.abs(b[1]-north);
              if(!pair.has(edge)||score<pair.get(edge).score)pair.set(edge,{ring,n,closed,start,dir,step,score});
            }
          }
        }
      }
      if(pair.size!==2)continue;
      for(const [edge,{ring,n,closed,start,dir,step}] of pair){
        for(let j=0;j<=step;j++){
          const i=(start+dir*j+n)%n;
          ring[i]=[edge,j===0?south:j===step?north:Math.max(south,Math.min(north,ring[i][1]))];
        }
        if(closed)ring[n]=ring[0].slice();
      }
    }
  }
  rmJoinedRussianRings.add(data);
}
// GeoJSON polygons split at +/-180 need closed fills but no border along the cut.
function rmGlobeDateLineCut(a,b){
  return Math.abs(Math.abs(a[0])-180)<1e-5 && Math.abs(Math.abs(b[0])-180)<1e-5;
}
function rmGlobeBorderPath(ctx,rings,xOf,yOf){
  // Keep the existing canvas path for ordinary polygons.
  if(!rings.some(r=>r.some((p,i)=>rmGlobeDateLineCut(p,r[(i+1)%r.length]))))return;
  ctx.beginPath();
  for(const ring of rings){
    if(ring.length<2)continue;
    ctx.moveTo(xOf(ring[0][0]),yOf(ring[0][1]));
    for(let i=1;i<ring.length;i++){
      const p=ring[i],x=xOf(p[0]),y=yOf(p[1]);
      if(rmGlobeDateLineCut(ring[i-1],p))ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    const first=ring[0],last=ring[ring.length-1];
    if(!rmGlobeDateLineCut(last,first))ctx.lineTo(xOf(first[0]),yOf(first[1]));
  }
}
// Polygon fitting works in screen pixels. The globe
// itself stays fixed at the renderer center; only its orientation/lens change.
function rmEarthPolygonScreenFit(layer,points,area,lon,lat){
  var w=layer._container.clientWidth,h=layer._container.clientHeight;
  var rad=Math.PI/180,limit=78*rad, clampPitch=function(v){return Math.max(-limit,Math.min(limit,v));};
  var v=new Float64Array(points.length*3);
  for(var i=0;i<points.length;i++){
    var lng=points[i][0]*rad,phi=points[i][1]*rad,cp=Math.cos(phi);
    v[3*i]=cp*Math.cos(lng);v[3*i+1]=Math.sin(phi);v[3*i+2]=-cp*Math.sin(lng);
  }
  var targetX=area.cx,targetY=area.cy;
  function bounds(yaw,pitch,d,f){
    var sy=Math.sin(yaw),cy=Math.cos(yaw),sx=Math.sin(pitch),cx=Math.cos(pitch);
    var l=Infinity,r=-Infinity,t=Infinity,b=-Infinity,visible=true;
    for(var i=0;i<v.length;i+=3){
      var x=cy*v[i]+sy*v[i+2],z0=-sy*v[i]+cy*v[i+2];
      var y=cx*v[i+1]-sx*z0,z=sx*v[i+1]+cx*z0;
      if(z<1/d-1e-8)visible=false;
      var scale=f/(d-z),px=w/2+x*scale,py=h/2-y*scale;
      if(px<l)l=px;if(px>r)r=px;if(py<t)t=py;if(py>b)b=py;
    }
    return {l:l,r:r,t:t,b:b,x:(l+r)/2,y:(t+b)/2,visible:visible};
  }
  function evaluate(z){
    var state=rmEarthGlobeZoomToState(z),pitch=clampPitch(lat*rad),yaw=-Math.PI/2-lon*rad;
    var lens=rmEarthGlobeDetailLens(layer,state,pitch),d=lens.distance,f=h/(2*Math.tan(lens.fov*rad/2));
    var dx=(targetX-w/2)/f,dy=(h/2-targetY)/f,q=dx*dx+dy*dy;
    var disc=1-(d*d-1)*q;
    if(disc>=0){
      var t=(d*d-1)/(d+Math.sqrt(disc)),tx=t*dx,ty=t*dy,tz=d-t;
      var yawDelta=Math.asin(Math.max(-1,Math.min(1,tx/Math.max(.000001,Math.cos(lat*rad)))));
      yaw+=yawDelta;
      pitch=clampPitch(Math.atan2(Math.sin(lat*rad),Math.cos(lat*rad)*Math.cos(yawDelta))-Math.atan2(ty,tz));
    }
    var box;
    for(var j=0;j<9;j++){
      lens=rmEarthGlobeDetailLens(layer,state,pitch);d=lens.distance;f=h/(2*Math.tan(lens.fov*rad/2));
      box=bounds(yaw,pitch,d,f);
      var ex=targetX-box.x,ey=targetY-box.y;
      if(Math.max(Math.abs(ex),Math.abs(ey))<.2)break;
      var step=1e-5,by=bounds(yaw+step,pitch,d,f),bp=bounds(yaw,pitch+step,d,f);
      var a=(by.x-box.x)/step,b=(bp.x-box.x)/step,c=(by.y-box.y)/step,e=(bp.y-box.y)/step,det=a*e-b*c;
      if(!isFinite(det)||Math.abs(det)<1e-8)break;
      var dyaw=(ex*e-b*ey)/det,dpitch=(a*ey-ex*c)/det;
      var scale=Math.min(1,.18/Math.max(.18,Math.abs(dyaw),Math.abs(dpitch)));
      yaw+=dyaw*scale;pitch=clampPitch(pitch+dpitch*scale);
    }
    lens=rmEarthGlobeDetailLens(layer,state,pitch);d=lens.distance;f=h/(2*Math.tan(lens.fov*rad/2));box=bounds(yaw,pitch,d,f);
    var error=Math.max(Math.abs(box.x-targetX),Math.abs(box.y-targetY));
    var fit=box.visible&&error<=1&&box.l>=area.left-.01&&box.r<=w-area.right+.01&&box.t>=area.top-.01&&box.b<=h-area.bottom+.01;
    return {z:z,state:state,yaw:yaw,pitch:pitch,box:box,error:error,fit:fit};
  }
  // Descend by full steps, then test the nine tenths immediately above the
  // first successful step. Every accepted view checks the complete geometry.
  var best=null,partial=null;
  function consider(result){
    if(result.box.visible){var box=result.box,overflow=Math.max(0,area.left-box.l)+Math.max(0,box.r-(w-area.right))+Math.max(0,area.top-box.t)+Math.max(0,box.b-(h-area.bottom));result.penalty=overflow*10+result.error;if(!partial||result.penalty<partial.penalty)partial=result;}
    return result;
  }
  for(var z=19;z>=1;z--){
    var candidate=consider(evaluate(z));
    if(candidate.fit){best=candidate;for(var tenth=9;tenth>=1;tenth--){if(z===19)break;var finer=consider(evaluate(z+tenth/10));if(finer.fit){best=finer;break;}}break;}
  }
  // Refine the last tenth on desktop to avoid extra space around the polygon.
  if(area.preciseFit&&best&&best.z<19){
    var high=Math.min(19,best.z+.1);
    for(var step=0;step<8;step++){
      var trial=evaluate((best.z+high)/2);
      if(trial.fit)best=trial;
      else high=trial.z;
    }
  }
  // Some polar or scattered territories cannot be fully seen in the target
  // rectangle without translating the globe. Prefer a visible overview.
  // It never shrinks below a globe that fills the free part of the map.
  var whole=window.rmEarthWholeGlobeZoom?window.rmEarthWholeGlobeZoom(layer,area):1,result=best||partial;
  if(result&&result.z>=whole)return result;
  if(!result){
    // Parts all around the globe: turn to the side with most of them.
    var parts=window.rmEarthProjectionSwitch?window.rmEarthProjectionSwitch.parts(layer.__rmFitFeature):[],top=-1;
    parts.filter(function(_,i){return i%Math.ceil(parts.length/60)===0;}).forEach(function(c){
      var sum=parts.reduce(function(n,p){return n+p.area*Math.max(0,Math.sin(c.lat*rad)*Math.sin(p.lat*rad)+Math.cos(c.lat*rad)*Math.cos(p.lat*rad)*Math.cos((c.lng-p.lng)*rad)-.2);},0);
      if(sum>top){top=sum;lon=c.lng;lat=c.lat;}
    });
  }
  return {z:whole,state:rmEarthGlobeZoomToState(whole),yaw:result?result.yaw:-Math.PI/2-lon*rad,pitch:result?result.pitch:clampPitch(lat*rad),fit:false};
}
function rmEarthZoomPolygonToFit(feature) {
        try {
          var geometry = feature && feature.geometry;
          if (!geometry || !["Polygon","MultiPolygon","LineString","MultiLineString"].includes(geometry.type)) return false;
          function collect(node, out) {
            if (!Array.isArray(node)) return;
            if (node.length >= 2 && typeof node[0] === "number" && typeof node[1] === "number") {
              if (isFinite(node[0]) && isFinite(node[1])) out.push([node[0], node[1]]);
              return;
            }
            for (var i = 0; i < node.length; i++) collect(node[i], out);
          }
          var components = geometry.type === "Polygon" ? [geometry.coordinates || []] : geometry.coordinates || [];
          var componentPoints = components.map(function (component) { var out = []; collect(component, out); return out; });
          var points = componentPoints.reduce(function (all, part) { return all.concat(part); }, []);
          if (!points.length) return false;
          var longitudes = points.map(function (p) { var x = p[0] % 360; return x < 0 ? x + 360 : x; }).sort(function (a, b) { return a - b; });
          var gap = -1, start = longitudes[0];
          for (var i = 0; i < longitudes.length; i++) {
            var next = i + 1 < longitudes.length ? longitudes[i + 1] : longitudes[0] + 360;
            if (next - longitudes[i] > gap) { gap = next - longitudes[i]; start = next % 360; }
          }
          var span = Math.max(0, 360 - gap), lon = start + span / 2;
          while (lon > 180) lon -= 360;
          while (lon < -180) lon += 360;
          var minLat = 90, maxLat = -90;
          points.forEach(function (p) { minLat = Math.min(minLat, p[1]); maxLat = Math.max(maxLat, p[1]); });
          var lat = (minLat + maxLat) / 2;
          var width=this._container.clientWidth,height=this._container.clientHeight;
          var area=window.rmEarthPolygonFitArea&&window.rmEarthPolygonFitArea(this._container,this._popup);
          if(!area)area={left:8,right:8,top:50,bottom:8,width:width-16,height:height-58,cx:width/2,cy:(height+42)/2};
          this.__rmFitFeature=feature;
          var fitted=rmEarthPolygonScreenFit(this,points,area,lon,lat);
          this.__rmFitFeature=null;
          this._zoom=fitted.state;
          this._rotY=fitted.yaw;this._rotX=fitted.pitch;
          if (this._group) {
            this._group.rotation.x = this._rotX;
            this._group.rotation.y = this._rotY;
            if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
          }
          if(this._camera&&this._camera.view&&this._camera.view.enabled)this._camera.clearViewOffset();
          this.__rmLabelFrameState=null;this.__rmGlobeTilesDirty=true;
          if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
          this._syncUrl(true);
          return true;
        } catch (_eZoomPolygon) { return false; }
}
function rmEarthGlobeSavedZoom(d){
  d=Number(d);if(!isFinite(d))return 3;
  if(d>=5.025&&rmEarthSatelliteZoomActive())return rmEarthSatelliteZoom(d);
  return Math.round(Math.max(1,Math.min(19,d>=1.7?(5.2-d)/.35:10+(1.7-d)/.15))*10)/10;
}
// Lean and heading of the camera in radians (rmEarthMountains). From far away the globe is seen from above.
function rmEarthGlobeTilt(layer,distance){
  var want=layer.__rmTilt;if(!want)return {tilt:0,heading:0};
  return {tilt:want.tilt*Math.max(0,Math.min(1,(4.5-distance)/2.1)),heading:want.heading};
}
window.rmEarthGlobeTiltNow=function(layer){return rmEarthGlobeTilt(layer,layer._camera.position.z).tilt;};
function rmEarthGlobeApplyLens(layer){
  var camera=layer._camera,lens=rmEarthGlobeDetailLens(layer,layer._zoom),view=rmEarthGlobeTilt(layer,lens.distance),near=view.tilt?.001:lens.distance<1.175?.01:.1;
  camera.position.z=lens.distance;
  // The camera keeps its own place above the globe; the frame around it leans and turns
  // it about the point of the surface in the middle of the map.
  var rig=layer.__rmRig;
  if(!rig&&(view.tilt||view.heading)&&layer._scene){rig=layer.__rmRig=new THREE.Group();rig.matrixAutoUpdate=false;layer._scene.add(rig);rig.add(camera);}
  if(rig){
    // Above mountains the camera looks at their top and never sinks into them.
    var roll=camera.rotation.z,stand=view.tilt&&window.rmEarthMountains?.stand(layer,view.tilt,view.heading+roll,lens.distance)||null,key=[view.tilt,view.heading,roll,...(stand||[])].join('|');
    if(rig.userData.key!==key){
      rig.userData.key=key;layer.__rmLabelFrameState=null;
      rig.matrix.makeTranslation(stand?stand[0]:0,stand?stand[1]:0,1+(stand?stand[2]:0)).multiply(new THREE.Matrix4().makeRotationZ(view.heading+roll)).multiply(new THREE.Matrix4().makeRotationX(view.tilt)).multiply(new THREE.Matrix4().makeRotationZ(-roll)).multiply(new THREE.Matrix4().makeTranslation(0,0,-1));
    }
    rig.updateMatrixWorld(true);
  }
  if(camera.fov!==lens.fov||camera.near!==near){camera.fov=lens.fov;camera.near=near;camera.updateProjectionMatrix();}
}
function rmEarthGlobeDragRate(layer){
  if(layer._zoom>=1.7)return .006;
  var lens=rmEarthGlobeDetailLens(layer,layer._zoom),h=Math.max(1,layer._container.clientHeight);
  return Math.min(.006,2*Math.tan(lens.fov*Math.PI/360)*(lens.distance-1)/h);
}
function rmEarthGlobePinch(layer,start,ratio){
  var lens=rmEarthGlobeDetailLens(layer,start);
  if(start>RM_EARTH_DETAIL_START){
    var d=1+(start-1)/ratio;
    if(d>=RM_EARTH_DETAIL_START)return d;
    ratio=(RM_EARTH_DETAIL_START-1)/(d-1);start=RM_EARTH_DETAIL_START;
  }
  var d=start-(RM_EARTH_DETAIL_START-RM_EARTH_DETAIL_MIN)*Math.log(ratio)/Math.log(lens.factor);
  return d>RM_EARTH_DETAIL_START?1+(RM_EARTH_DETAIL_START-1)*Math.pow(lens.factor,(d-RM_EARTH_DETAIL_START)/(RM_EARTH_DETAIL_START-RM_EARTH_DETAIL_MIN)):d;
}
// Zoom so that the place under the pointer stays there. The globe has no roll, so its
// two angles follow exactly from that place and the sight line through the pointer.
// Beside the globe, or when the smaller globe no longer reaches it, the centre stays.
function rmEarthGlobeZoomAt(layer,state,clientX,clientY){
  // A leaning camera zooms to the middle of the map.
  if(layer.__rmTilt&&(layer.__rmTilt.tilt||layer.__rmTilt.heading)){layer._zoom=state;return;}
  var camera=layer._camera,rect=layer._renderer.domElement.getBoundingClientRect(),roll=camera.rotation.z;
  var sx=(clientX-rect.left)/Math.max(1,rect.width)*2-1,sy=1-(clientY-rect.top)/Math.max(1,rect.height)*2;
  function hit(zoom,pitch){
    var lens=rmEarthGlobeDetailLens(layer,zoom,pitch),d=lens.distance,t=Math.tan(lens.fov*Math.PI/360);
    var a=sx*t*rect.width/Math.max(1,rect.height),b=sy*t,x=a*Math.cos(roll)-b*Math.sin(roll),y=a*Math.sin(roll)+b*Math.cos(roll);
    var k=x*x+y*y+1,q=d*d-k*(d*d-1);
    if(q<0)return null;
    var s=(d-Math.sqrt(q))/k;
    return {x:x*s,y:y*s,z:d-s};
  }
  // Undo the pitch only, leaving the yaw.
  function upright(p,pitch){var c=Math.cos(pitch),s=Math.sin(pitch);return {x:p.x,y:p.y*c+p.z*s,z:p.z*c-p.y*s};}
  var from=hit(layer._zoom,layer._rotX);
  if(from){
    var place=upright(from,layer._rotX),pitch=layer._rotX,to=null;
    // The lens depends a little on the latitude, hence the repetition.
    for(var i=0;i<6;i++){
      to=hit(state,pitch);if(!to)break;
      var r=Math.hypot(to.y,to.z),turn=Math.acos(Math.max(-1,Math.min(1,place.y/r))),middle=Math.atan2(to.z,to.y);
      var one=middle-turn,two=middle+turn;
      pitch=Math.max(-1.35,Math.min(1.35,Math.abs(one-layer._rotX)<Math.abs(two-layer._rotX)?one:two));
    }
    if(to){
      var now=upright(to,pitch),yaw=Math.atan2(now.x,now.z)-Math.atan2(place.x,place.z);
      layer._rotX=pitch;layer._rotY+=Math.atan2(Math.sin(yaw),Math.cos(yaw));
    }
  }
  layer._zoom=state;
}
function rmEarthManualZoomState(distance){
  var z=rmEarthGlobeSavedZoom(distance);
  return rmEarthGlobeZoomToState(Math.round(z));
}
function rmEarthSatelliteWheel(distance,delta){
  var z=rmEarthGlobeSavedZoom(distance),out=delta>0;
  var next=out?Math.ceil(z-1e-8)-1:Math.floor(z+1e-8)+1;
  return rmEarthGlobeZoomToState(Math.max(rmEarthSatelliteZoomActive()?-5:1,Math.min(19,next)));
}
var layer_countries_globe = null;
var layer_eez_globe = null;
function rmInit_countries_globe() {
  try {
    if (window.layer_countries_globe) return window.layer_countries_globe;
    if (typeof THREE === "undefined" || typeof json_countries === "undefined" || !json_countries) return null;
    var GLOBE_ZOOM_MIN = 1;
    var GLOBE_ZOOM_MAX = 19;
    var GLOBE_CAMERA_FAR = 5.2;
    var GLOBE_CAMERA_Z10 = 1.7;
    var GLOBE_CAMERA_NEAR = RM_EARTH_DETAIL_MIN;
    var urlZoomToCamera=rmEarthGlobeZoomToState,cameraToUrlZoom=rmEarthGlobeStateToZoom;
    var rmGlobeBaseQuery = null, rmGlobeBaseCached = "";
    function countriesGlobeBaseFromUrl() {
      // The URL's overlay IDs are the only input to explicit basemap selection.
      // Avoid reparsing the complete camera query during every drag/render.
      try {
        var match = /(?:^|[?&])v=([^&]*)/.exec(location.search || "");
        var raw = match ? decodeURIComponent(match[1]) : "";
        if (raw === rmGlobeBaseQuery && rmGlobeBaseCached) return rmGlobeBaseCached;
        rmGlobeBaseQuery = raw;
        rmGlobeBaseCached = "";
        var ids = raw.split("-");
        if (ids.indexOf("32") !== -1) return rmGlobeBaseCached = "photo";
        if (ids.indexOf("33") !== -1) return rmGlobeBaseCached = "osm";
        if (ids.indexOf("34") !== -1) return rmGlobeBaseCached = "night";
        if (ids.indexOf("35") !== -1) return rmGlobeBaseCached = "dark";
        if (ids.indexOf("62") !== -1) return rmGlobeBaseCached = "light";
        if (ids.indexOf("36") !== -1) return rmGlobeBaseCached = "blank";
        if (ids.indexOf("39") !== -1) return rmGlobeBaseCached = "rail";
        if (ids.indexOf("41") !== -1) return rmGlobeBaseCached = "hot";
        if (ids.indexOf("46") !== -1) return rmGlobeBaseCached = "macrostrat";
        if (ids.indexOf("47") !== -1) return rmGlobeBaseCached = "openinframap";
        if (ids.indexOf("48") !== -1) return rmGlobeBaseCached = "soilgrids";

        if (ids.indexOf("49") !== -1) return rmGlobeBaseCached = "koppen";
        if (ids.indexOf("45") !== -1) return rmGlobeBaseCached = "openfreemap";
        if (ids.indexOf("43") !== -1 || ids.indexOf("51") !== -1) return rmGlobeBaseCached = "osm";
        if (ids.indexOf("42") !== -1) return rmGlobeBaseCached = "weather";
        if (ids.indexOf("31") !== -1) return rmGlobeBaseCached = "physical";
      } catch (_eUrlBase) {}
      try {
        var saved = String(localStorage.getItem("rm_countries_bg_v1") || "");
        if (saved) return saved;
      } catch (_eSavedBase) {}
      try {
        return String(window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "physical");
      } catch (_eBase) {}
      return "physical";
    }
    function makeTextureWithBase(baseKey, sourceData, sourceZoom, cb, globeLayer) {
      var w = 8192;
      var h = 4096;
      var globeCountryLayer = !!(globeLayer && (globeLayer.layerName === "layer_countries_globe" || globeLayer.layerName === "layer_eez_globe"));
      var isEezData = !!(globeLayer && globeLayer._isEez) || (typeof json_eez !== "undefined" && sourceData === json_eez) || (typeof json_eez_spheres !== "undefined" && sourceData === json_eez_spheres);
      var isCountryData = globeCountryLayer && !isEezData || (typeof json_countries !== "undefined" && sourceData === json_countries) || (typeof json_countries_spheres !== "undefined" && sourceData === json_countries_spheres);
      var outlineOnly = String(baseKey || "").toLowerCase() !== "blank" && (globeCountryLayer || isCountryData || isEezData);
      var countryOutlineWidth = 1.6;
      var countryCenterWidth = 0.8;
      function updateOutlineWidths() {
        if (!outlineOnly) return;
        try {
          var viewportHeight = Number(globeLayer && globeLayer._container && globeLayer._container.clientHeight) || window.innerHeight || 720;
          var cameraDistance = Number(globeLayer && globeLayer._camera && globeLayer._camera.position && globeLayer._camera.position.length()) || 3.1;
          var fov = (Number(globeLayer && globeLayer._camera && globeLayer._camera.fov) || 38) * Math.PI / 180;
          var apparentDiameter = viewportHeight * Math.tan(Math.asin(1 / Math.max(1.001, cameraDistance))) / Math.tan(fov / 2);
          var texturePerScreenPixel = w / (Math.PI * apparentDiameter);
          if (isCountryData || isEezData) {
            /* Match Earth 2D: eight CSS pixels for the color band and one for
               the center line, recalculated as the globe camera zooms. */
            countryOutlineWidth = Math.max(0.01, Math.min(512, 8 * texturePerScreenPixel));
            countryCenterWidth = Math.max(0.01, Math.min(64, texturePerScreenPixel));
          } else {
            countryOutlineWidth = Math.max(0.01, Math.min(256, 4 * texturePerScreenPixel));
            countryCenterWidth = Math.max(0.01, Math.min(32, texturePerScreenPixel));
          }
        } catch (_eOutlineWidth) {}
      }
      updateOutlineWidths();
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      var texture = new THREE.CanvasTexture(canvas);
      try {
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      } catch (_eCS) {}
      texture.anisotropy = 4;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      var paintedWidth=null;
      function paint(baseTexture) {
        try {
          updateOutlineWidths();
          var widthKey=outlineOnly?countryOutlineWidth+'|'+countryCenterWidth:'fill';
          if(paintedWidth===widthKey)return;
          ctx.clearRect(0, 0, w, h);
          /* Countries are an overlay. Keep the ocean transparent so the selected
   background texture on the base sphere remains visible. */
          ctx.lineWidth = outlineOnly ? countryOutlineWidth : typeof json_eez !== "undefined" && sourceData === json_eez ? 0.6 : 1.6;
          ctx.strokeStyle = "rgba(95,95,95,0.9)";
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          function xOf(lon) {
            return ((Number(lon) + 180) / 360) * w;
          }
          function yOf(lat) {
            return ((90 - Number(lat)) / 180) * h;
          }
          function drawRing(ring) {
            if (!ring || ring.length < 2) return;
            for (var i = 0; i < ring.length; i++) {
              var p = ring[i];
              var x = xOf(p[0]);
              var y = yOf(p[1]);
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
          }
          function drawPolygon(poly, featureColor) {
            if (!poly || !poly.length) return;
            ctx.beginPath();
            for (var r0 = 0; r0 < poly.length; r0++) drawRing(poly[r0]);
            if (outlineOnly) {
              ctx.save();
              try { ctx.clip("evenodd"); } catch (_eClip) { ctx.clip(); }
              rmGlobeBorderPath(ctx,poly,xOf,yOf);
              ctx.strokeStyle = featureColor || "#808080";
              ctx.globalAlpha = 0.8;
              ctx.lineWidth = countryOutlineWidth;
              ctx.stroke();
              ctx.globalAlpha = 1;
              ctx.strokeStyle = "#808080";
              ctx.lineWidth = countryCenterWidth;
              ctx.stroke();
              ctx.restore();
            } else {
              try {
                ctx.fill("evenodd");
              } catch (_eFill) {
                ctx.fill();
              }
              // Country borders come from rmUpdateEarthBorders.
              if (isEezData) { rmGlobeBorderPath(ctx,poly,xOf,yOf); ctx.stroke(); }
            }
          }
          var features = (sourceData && sourceData.features) || [];
          for (var f = 0; f < features.length; f++) {
            var feature = features[f] || {};
            var geom = feature.geometry || {};
            var featureColor = rmSolidColorFromFeature(feature, "color");
            ctx.fillStyle = featureColor;
            if (geom.type === "Polygon") drawPolygon(geom.coordinates, featureColor);
            else if (geom.type === "MultiPolygon") {
              var polys = geom.coordinates || [];
              for (var p0 = 0; p0 < polys.length; p0++) drawPolygon(polys[p0], featureColor);
            }
          }
          paintedWidth=widthKey;
          texture.needsUpdate = true;
          if (cb) cb(texture);
        } catch (_ePaint) {}
      }
      texture.__rmUpdateBorderWidth = function () { paint(null); };
      try {
        baseKey =
          typeof rmEarthGlobeNormBaseKey === "function"
            ? rmEarthGlobeNormBaseKey(baseKey)
            : String(baseKey || "physical").toLowerCase();
        if (baseKey === "topo") baseKey = "physical";
        paint(null);
      } catch (_eBase) {
        paint(null);
      }
      return texture;
    }
    function makeGlobeCountryLinesTexture(globeLayer) {
      var w = 4096;
      var h = 2048;
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.strokeStyle = "#7a7a7a";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      function updateLineWidth() {
        try {
          var viewportHeight = Number(globeLayer && globeLayer._container && globeLayer._container.clientHeight) || window.innerHeight || 720;
          var cameraDistance = Number(globeLayer && globeLayer._camera && globeLayer._camera.position && globeLayer._camera.position.length()) || 3.1;
          var fov = (Number(globeLayer && globeLayer._camera && globeLayer._camera.fov) || 38) * Math.PI / 180;
          var apparentDiameter = viewportHeight * Math.tan(Math.asin(1 / Math.max(1.001, cameraDistance))) / Math.tan(fov / 2);
          ctx.lineWidth = Math.max(0.01, Math.min(64, w / (Math.PI * apparentDiameter)));
        } catch (_eCountryLineWidth) { ctx.lineWidth = 0.65; }
      }
      function xOf(lon) {
        return ((Number(lon) + 180) / 360) * w;
      }
      function yOf(lat) {
        return ((90 - Number(lat)) / 180) * h;
      }
      function drawRing(ring) {
        if (!ring || ring.length < 2) return;
        ctx.beginPath();
        for (var i = 0; i < ring.length; i++) {
          var p = ring[i] || [];
          var x = xOf(p[0]);
          var y = yOf(p[1]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        rmGlobeBorderPath(ctx,[ring],xOf,yOf);
        ctx.stroke();
      }
      function drawPoly(poly) {
        if (!poly || !poly.length) return;
        for (var r0 = 0; r0 < poly.length; r0++) drawRing(poly[r0]);
      }
      function paint() {
        ctx.clearRect(0, 0, w, h);
        updateLineWidth();
        try {
          var features = (json_countries && json_countries.features) || [];
          for (var f = 0; f < features.length; f++) {
            var geom = (features[f] || {}).geometry || {};
            if (geom.type === "Polygon") drawPoly(geom.coordinates);
            else if (geom.type === "MultiPolygon") {
              var polys = geom.coordinates || [];
              for (var p0 = 0; p0 < polys.length; p0++) drawPoly(polys[p0]);
            }
          }
        } catch (_e) {}
      }
      paint();
      var texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      texture.anisotropy = 4;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      texture.__rmUpdateBorderWidth = function () { paint(); texture.needsUpdate = true; };
      return texture;
    }
    function makeGlobeBlackCountriesTexture() {
      var w = 4096;
      var h = 2048;
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#050505";
      ctx.strokeStyle = "rgba(150,150,150,0.95)";
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      function xOf(lon) {
        return ((Number(lon) + 180) / 360) * w;
      }
      function yOf(lat) {
        return ((90 - Number(lat)) / 180) * h;
      }
      function drawRing(ring) {
        if (!ring || ring.length < 2) return;
        for (var i = 0; i < ring.length; i++) {
          var p = ring[i] || [];
          var x = xOf(p[0]);
          var y = yOf(p[1]);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      function drawPoly(poly) {
        if (!poly || !poly.length) return;
        ctx.beginPath();
        for (var r0 = 0; r0 < poly.length; r0++) drawRing(poly[r0]);
        try {
          ctx.fill("evenodd");
        } catch (_eFill) {
          ctx.fill();
        }
        rmGlobeBorderPath(ctx,poly,xOf,yOf);
        ctx.stroke();
      }
      try {
        var features = (json_countries && json_countries.features) || [];
        for (var f = 0; f < features.length; f++) {
          var geom = (features[f] || {}).geometry || {};
          if (geom.type === "Polygon") drawPoly(geom.coordinates);
          else if (geom.type === "MultiPolygon") {
            var polys = geom.coordinates || [];
            for (var p0 = 0; p0 < polys.length; p0++) drawPoly(polys[p0]);
          }
        }
      } catch (_e) {}
      var texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      texture.anisotropy = 4;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return texture;
    }
    function makeGlobeHighlightTexture(maxWidth) {
      var canvas = document.createElement("canvas");
      canvas.width = maxWidth || 8192;
      canvas.height = canvas.width / 2;
      var ctx = canvas.getContext("2d");
      var texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      texture.anisotropy = 8;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      return { canvas: canvas, ctx: ctx, texture: texture };
    }
    function drawGlobeHighlightFeature(ctx, feature, color, width, fillColor, fillOnly) {
      try {
        if (!ctx || !feature || !feature.geometry) return;
        var w = ctx.canvas.width;
        var h = ctx.canvas.height;
        function xOf(lon) {
          return ((Number(lon) + 180) / 360) * w;
        }
        function yOf(lat) {
          return ((90 - Number(lat)) / 180) * h;
        }
        function traceRing(ring) {
          if (!ring || ring.length < 2) return;
          for (var i = 0; i < ring.length; i++) {
            var p = ring[i] || [];
            var x = xOf(p[0]);
            var y = yOf(p[1]);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
        }
        function drawRing(ring) {
          if (!ring || ring.length < 2) return;
          ctx.beginPath();
          traceRing(ring);
          rmGlobeBorderPath(ctx,[ring],xOf,yOf);
          ctx.stroke();
        }
        function fillPoly(poly) {
          if (!poly || !poly.length) return;
          ctx.beginPath();
          for (var r0 = 0; r0 < poly.length; r0++) traceRing(poly[r0]);
          try {
            ctx.fill("evenodd");
          } catch (_eFillHighlight) {
            ctx.fill();
          }
        }
        function traceGeometry(geometry) {
          ctx.beginPath();
          if (geometry.type === "Polygon") {
            var rings = geometry.coordinates || [];
            for (var rg = 0; rg < rings.length; rg++) traceRing(rings[rg]);
          } else if (geometry.type === "MultiPolygon") {
            var multi = geometry.coordinates || [];
            for (var mp = 0; mp < multi.length; mp++) {
              var polyRings = multi[mp] || [];
              for (var mr = 0; mr < polyRings.length; mr++) traceRing(polyRings[mr]);
            }
          }
        }
        function drawPoly(poly) {
          if (!poly || !poly.length) return;
          drawRing(poly[0]);
          for (var h0 = 1; h0 < poly.length; h0++) drawRing(poly[h0]);
        }
        ctx.save();
        var geom = feature.geometry || {};
        if (fillColor) {
          ctx.fillStyle = fillColor;
          if (geom.type === "Polygon") fillPoly(geom.coordinates);
          else if (geom.type === "MultiPolygon") {
            var fillPolys = geom.coordinates || [];
            for (var fp = 0; fp < fillPolys.length; fp++) fillPoly(fillPolys[fp]);
          }
        }
        if(fillOnly){ctx.restore();return;}
        ctx.strokeStyle = color;
        ctx.lineWidth = width || 7;
        ctx.lineCap = "round";
        ctx.lineJoin = "miter";
        ctx.miterLimit = 2;
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        if (fillColor) {
          ctx.save();
          // Stroke across the actual boundary so the underlying border is covered.
          if (geom.type === "Polygon") drawPoly(geom.coordinates);
          else if (geom.type === "MultiPolygon") {
            var clippedPolys = geom.coordinates || [];
            for (var cp = 0; cp < clippedPolys.length; cp++) drawPoly(clippedPolys[cp]);
          }
          ctx.restore();
        } else {
          // The selected band's full stroke is clipped to its interior.
          // Leave the non-selection highlight behavior unchanged.
          function strokeGeometry(){
            if (geom.type === "Polygon") drawPoly(geom.coordinates);
            else if (geom.type === "MultiPolygon") {
              var polys = geom.coordinates || [];
              for (var p0 = 0; p0 < polys.length; p0++) drawPoly(polys[p0]);
            }
          }
          if (String(color).toUpperCase() === "#FFFF00") {
            traceGeometry(geom);ctx.clip("evenodd");
            window.rmEarthStrokeActiveArea(ctx,strokeGeometry,ctx.lineWidth/(2*window.rmEarthActiveAreaStyle.band));
          } else strokeGeometry();
        }
        ctx.restore();
      } catch (_e) {}
    }
    function globeFeatureKey(feature) {
      try {
        var p = feature && feature.properties ? feature.properties : {};
        return String(p.id || p.code3 || p.code2 || p.name || "");
      } catch (_e) {
        return "";
      }
    }
    function slugifyGlobe(v) {
      try {
        return String(v == null ? "" : v)
          .trim()
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
      } catch (_e) {
        return "";
      }
    }
    // Index individual polygons into 10-degree cells. Preserve source/overlap order.
    function buildHitIndex(sourceData) {
      var cells=Array.from({length:36*18},function(){return [];});
      var features=(sourceData&&sourceData.features)||[];
      function cellX(x){return Math.max(0,Math.min(35,Math.floor((x+180)/10)));}
      function cellY(y){return Math.max(0,Math.min(17,Math.floor((y+90)/10)));}
      function add(feature,poly){
        if(!poly||!poly.length)return;
        var b={minLng:Infinity,maxLng:-Infinity,minLat:Infinity,maxLat:-Infinity};
        for(var r=0;r<poly.length;r++){
          var ring=poly[r]||[];
          for(var i=0;i<ring.length;i++){var p=ring[i],x=Number(p[0]),y=Number(p[1]);if(!isFinite(x)||!isFinite(y))continue;
            b.minLng=Math.min(b.minLng,x);b.maxLng=Math.max(b.maxLng,x);b.minLat=Math.min(b.minLat,y);b.maxLat=Math.max(b.maxLat,y);}
        }
        if(b.minLng>b.maxLng||b.minLat>b.maxLat)return;
        var item={feature:feature,poly:poly,bbox:b};
        for(var y=cellY(b.minLat);y<=cellY(b.maxLat);y++)for(var x=cellX(b.minLng);x<=cellX(b.maxLng);x++)cells[y*36+x].push(item);
      }
      features.forEach(function(feature){var g=feature.geometry||{};if(g.type==="Polygon")add(feature,g.coordinates);else if(g.type==="MultiPolygon")(g.coordinates||[]).forEach(function(poly){add(feature,poly);});});
      return cells;
    }
    function inRing(lon, lat, ring) {
      var inside = false;
      var j = ring.length - 1;
      for (var i = 0; i < ring.length; i++) {
        var pi = ring[i] || [];
        var pj = ring[j] || [];
        var xi = Number(pi[0]);
        var yi = Number(pi[1]);
        var xj = Number(pj[0]);
        var yj = Number(pj[1]);
        if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
        j = i;
      }
      return inside;
    }
    function inPoly(lon, lat, poly) {
      if (!poly || !poly.length || !inRing(lon, lat, poly[0])) return false;
      for (var h0 = 1; h0 < poly.length; h0++) {
        if (inRing(lon, lat, poly[h0])) return false;
      }
      return true;
    }
    function findCountryAt(hitIndex, lon, lat) {
      if(!hitIndex||!isFinite(lon)||!isFinite(lat))return null;
      var x=Math.max(0,Math.min(35,Math.floor((lon+180)/10))),y=Math.max(0,Math.min(17,Math.floor((lat+90)/10)));
      var candidates=hitIndex[y*36+x]||[];
      for(var i=candidates.length-1;i>=0;i--){
        var item=candidates[i],b=item.bbox;
        if(lon<b.minLng||lon>b.maxLng||lat<b.minLat||lat>b.maxLat)continue;
        if(inPoly(lon,lat,item.poly))return item.feature;
      }
      return null;
    }
    var GlobeLayer = RMCore.Layer.extend({
      initialize: function (opts) {
        opts = opts || {};
        this._sourceData = opts.data || json_countries;
        this._isEez = !!opts.eez;
        rmJoinRussianRings(this._sourceData,this._isEez);
        this._emptyBaseVisible = !this._isEez;
        this._countriesVisible = false;
        this.layerName = opts.layerName || (this._isEez ? "layer_eez_globe" : "layer_countries_globe");
        this._iconLabelsByMode = { flags: [], coats: [] };
        this._iconLabelBuilds = { flags: false, coats: false };
        this._iconLabelsBuilt = { flags: false, coats: false };
        this._capitalLabelBuild = false;
        this._capitalLabelsBuilt = false;
      },
      onAdd: function (map) {
        if (this._rmSuspended && this._container && this._renderer && this._scene) {
          this._map = map;
          this._rmSuspended = false;
          this._readIncomingGlobeView();
          this._lastRenderAt = 0;
          this.__rmLabelFrameState=null;
          this.__rmGlobeTilesDirty=true;
          map.getContainer().appendChild(this._container);
          this._bindEvents();
          this._resize();
          map.on("resize", this._resize, this);
          this._animate();
          return;
        }
        this._map = map;
        this._container = RMCore.DomUtil.create("div", "rm-countries-globe-layer");
        map.getContainer().appendChild(this._container);
        RMCore.DomEvent.disableClickPropagation(this._container);
        RMCore.DomEvent.disableScrollPropagation(this._container);
        this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, stencil: true, powerPreference: "low-power" });
        try { window.__rmEarthGlobeMaxTextureSize = this._renderer.capabilities.maxTextureSize || 4096; } catch (_eTextureLimit) {}
        this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this._renderer.setClearColor(0x071a2b, 1);
        this._container.appendChild(this._renderer.domElement);
        this._scene = new THREE.Scene();
        this._camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
        this._camera.position.set(0, 0, 3.1);
        this._group = new THREE.Group();
        this._scene.add(this._group);
        var globeGeometry = new THREE.SphereGeometry(1, 256, 192);
        this._baseKey = countriesGlobeBaseFromUrl();
        try {
          var initialOverlayIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
          this._emptyBaseVisible = !this._isEez && initialOverlayIds.indexOf("37") === -1;
        } catch (_eInitialOverlayState) {}
        try {
          this._baseKey =
            typeof rmEarthGlobeNormBaseKey === "function"
              ? rmEarthGlobeNormBaseKey(this._baseKey)
              : String(this._baseKey || "physical").toLowerCase();
          if (this._baseKey === "topo") this._baseKey = "physical";
        } catch (_eBaseKey) {
          this._baseKey = "physical";
        }
        try {
          window.__rmCountriesBaseKey = this._baseKey;
        } catch (_eBaseKeyStore) {}
        var baseTexture = null;
        try {
          var initialViewZoom = Number(new URLSearchParams(location.search || "").get("z"));
          if (!isFinite(initialViewZoom)) initialViewZoom = cameraToUrlZoom(this._zoom || 3.1);
          var baseZoom =
            typeof rmEarthGlobeSourceZoomFor === "function"
              ? rmEarthGlobeSourceZoomFor(this._baseKey, initialViewZoom)
              : 3;
          this._rmBaseTextureSourceZoom = baseZoom;
          baseTexture =
            this._baseKey !== "blank" && typeof window.rmEarthGlobeMakeTextureV2 === "function"
              ? window.rmEarthGlobeMakeTextureV2(this._baseKey, baseZoom)
              : null;
        } catch (_eBaseTexture) {
          baseTexture = null;
        }
        this._baseGlobeMaterial = new THREE.MeshBasicMaterial({
          map: baseTexture,
          color: baseTexture ? 0xffffff : 0x071014,
          side: THREE.FrontSide,
          depthWrite: false,
          depthTest: false,
        });
        var baseSphere = new THREE.Mesh(globeGeometry, this._baseGlobeMaterial);
        baseSphere.raycast = function () {};
        baseSphere.renderOrder = 0;
        baseSphere.scale.setScalar(1);
        this._group.add(baseSphere);
        // Create the full-resolution country raster only when visible.
        var globeTexture = null;
        this._frontGlobeOverlayStyleKey = this._baseKey === "blank" ? "blank" : "outline";
        var backSphere = new THREE.Mesh(
          globeGeometry,
          new THREE.MeshBasicMaterial({
            map: globeTexture,
            transparent: true,
            alphaTest: 0.01,
            opacity: this._emptyBaseVisible ? 0 : 0.1,
            side: THREE.BackSide,
            depthWrite: false,
          }),
        );
        backSphere.raycast = function () {};
        backSphere.renderOrder = 1;
        this._backGlobeMaterial = backSphere.material;
        this._group.add(backSphere);
        // A selected-only mask on the inner surface. Render it over the faint
        // far-side polygons, but beneath every near-side country and border.
        this._rearSelection = null;
        this._rearSelectionFeature = null;
        this._rearSelectionSphere = new THREE.Mesh(globeGeometry, new THREE.MeshBasicMaterial({
          map: null, color: 0xffffff, transparent: true, opacity: 1,
          side: THREE.BackSide, depthWrite: false, depthTest: false, alphaTest: 0.01
        }));
        this._rearSelectionSphere.renderOrder = 1.5;
        this._rearSelectionSphere.raycast = function () {};
        this._rearSelectionSphere.visible = false;
        this._group.add(this._rearSelectionSphere);
        var sphere = new THREE.Mesh(
          globeGeometry,
          new THREE.MeshBasicMaterial({
            map: globeTexture,
            transparent: true,
            alphaTest: 0.01,
            opacity: this._emptyBaseVisible ? 0 : this._globeFillOpacity(),
            side: THREE.FrontSide,
            depthWrite: false,
          }),
        );
        sphere.renderOrder = 2;
        this._frontGlobeMaterial = sphere.material;
        this._group.add(sphere);
        this._iconOpaqueMaterial = new THREE.MeshBasicMaterial({
          color: 0x000000,
          transparent: true,
          opacity: 0,
          side: THREE.FrontSide,
          depthWrite: false,
        });
        var iconOpaqueSphere = new THREE.Mesh(globeGeometry, this._iconOpaqueMaterial);
        iconOpaqueSphere.raycast = function () {};
        iconOpaqueSphere.renderOrder = 2.25;
        iconOpaqueSphere.scale.setScalar(1.0005);
        this._group.add(iconOpaqueSphere);
        this._blackCountriesMaterial = new THREE.MeshBasicMaterial({
          /* Build this large country texture only for the one blank-map state that displays it. */
          map: null,
          transparent: true,
          opacity: 0,
          side: THREE.FrontSide,
          depthWrite: false,
        });
        var blackCountriesSphere = new THREE.Mesh(globeGeometry, this._blackCountriesMaterial);
        blackCountriesSphere.raycast = function () {};
        blackCountriesSphere.renderOrder = 2.35;
        blackCountriesSphere.scale.setScalar(1.001);
        this._group.add(blackCountriesSphere);
        if (this._isEez) {
          var countryLinesSphere = new THREE.Mesh(
            globeGeometry,
            new THREE.MeshBasicMaterial({
              map: makeGlobeCountryLinesTexture(this),
              transparent: true,
              opacity: 1,
              side: THREE.FrontSide,
              depthWrite: false,
              depthTest: false,
            }),
          );
          countryLinesSphere.raycast = function () {};
          countryLinesSphere.renderOrder = 5.1;
          this._group.add(countryLinesSphere);
          this._countryLinesSphere = countryLinesSphere;
        }
        this._highlight = null;
        var highlightSphere = new THREE.Mesh(
          globeGeometry,
          new THREE.MeshBasicMaterial({
            map: null,
            transparent: true,
            opacity: 1,
            side: THREE.FrontSide,
            depthWrite: false,
            depthTest: false,
          }),
        );
        highlightSphere.raycast = function () {};
        highlightSphere.renderOrder = 5;
        highlightSphere.scale.setScalar(1);
        this._highlightSphere = highlightSphere;
        highlightSphere.material.visible=false;
        this._group.add(highlightSphere);
        this._rotX = (26 * Math.PI) / 180;
        this._rotY = -Math.PI / 2 + (-11 * Math.PI) / 180;
        this._zoom = 3.1;
        this._raycaster = new THREE.Raycaster();
        this._pointer = new THREE.Vector2();
        this._hoverFeature = null;
        this._selectedFeature = null;
        this._highlightHoverKey = "";
        this._highlightSelectedKey = "";
        this._tooltip = RMCore.DomUtil.create("div", "rm-countries-globe-tooltip", this._container);
        this._labelLayer = RMCore.DomUtil.create("div", "rm-countries-globe-label-layer", this._container);
        this._toolLayer = RMCore.DomUtil.create("div", "rm-countries-globe-tool-layer", this._container);
        this._toolSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        this._toolSvg.setAttribute("class", "rm-countries-globe-measure-svg");
        this._toolLayer.appendChild(this._toolSvg);
        this._measureTooltipEl = RMCore.DomUtil.create(
          "div",
          "mm-tooltip rm-measure-tooltip rm-globe-measure-tooltip",
          this._toolLayer,
        );
        this._measureTooltipEl.style.display = "none";
        var measureSelf = this;
        var stopMeasureTooltipPointer = function (ev) {
          try {
            ev.stopPropagation();
          } catch (_eStop) {}
        };
        this._measureTooltipEl.addEventListener("pointerdown", stopMeasureTooltipPointer);
        this._measureTooltipEl.addEventListener("mousedown", stopMeasureTooltipPointer);
        this._measureTooltipEl.addEventListener("touchstart", stopMeasureTooltipPointer, { passive: true });
        this._measureTooltipEl.addEventListener("dblclick", stopMeasureTooltipPointer);
        this._measureTooltipEl.addEventListener("wheel", stopMeasureTooltipPointer, { passive: true });
        this._measureTooltipEl.addEventListener("click", function (ev) {
          try {
            var target = ev && ev.target && ev.target.closest ? ev.target.closest("button") : null;
            if (!target) return;
            ev.preventDefault();
            ev.stopPropagation();
            if (target.classList.contains("rm-measure-close") && typeof window.rmMeasureHardOff === "function")
              window.rmMeasureHardOff();
            if (target.classList.contains("rm-measure-share") && typeof window.rmShareUrl === "function")
              window.rmShareUrl(location.href);
            measureSelf._updateToolOverlay();
          } catch (_eMeasureTip) {}
        });
        this._toolSvg.addEventListener("pointerdown", function (ev) {
          try {
            var node =
              ev && ev.target && ev.target.closest ? ev.target.closest(".rm-countries-globe-measure-point") : null;
            if (!node) return;
            ev.preventDefault();
            ev.stopPropagation();
            measureSelf._measureNodeDrag = {
              index: parseInt(node.getAttribute("data-index"), 10),
              x: ev.clientX,
              y: ev.clientY,
              moved: false,
            };
          } catch (_eNodeDown) {}
        });
        this._toolSvg.addEventListener("click", function (ev) {
          try {
            if (ev && ev.target && ev.target.closest && ev.target.closest(".rm-countries-globe-measure-point")) {
              ev.preventDefault();
              ev.stopPropagation();
            }
          } catch (_eNodeClick) {}
        });
        window.addEventListener(
          "pointermove",
          function (ev) {
            try {
              var drag = measureSelf._measureNodeDrag;
              if (!drag) return;
              if (Math.abs(ev.clientX - drag.x) + Math.abs(ev.clientY - drag.y) > 3) drag.moved = true;
              if (!drag.moved) return;
              var ll = measureSelf._latLngFromEvent(ev);
              var points = typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
              if (!ll || drag.index < 0 || drag.index >= points.length) return;
              points[drag.index] = { lat: ll.lat, lng: ll.lng };
              if (typeof window.rmMeasureSetPoints === "function") window.rmMeasureSetPoints(points);
              ev.preventDefault();
              ev.stopPropagation();
            } catch (_eNodeMove) {}
          },
          true,
        );
        window.addEventListener(
          "pointerup",
          function (ev) {
            try {
              var drag = measureSelf._measureNodeDrag;
              if (!drag) return;
              measureSelf._measureNodeDrag = null;
              if (!drag.moved) {
                var points = typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
                if (drag.index >= 0 && drag.index < points.length) points.splice(drag.index, 1);
                if (typeof window.rmMeasureSetPoints === "function") window.rmMeasureSetPoints(points);
              }
              ev.preventDefault();
              ev.stopPropagation();
            } catch (_eNodeUp) {}
          },
          true,
        );
        this._coordsToolEl = RMCore.DomUtil.create("div", "rm-countries-globe-coords-point", this._toolLayer);
        this._coordsPopupEl = RMCore.DomUtil.create(
          "div",
          "rm-coords-popup rm-countries-globe-coords-popup",
          document.body || this._toolLayer,
        );
        this._coordsPopupEl.style.display = "none";
        this._coordsPopupKey = "";
        this._bindCoordsPopupEvents();
        this._locateToolEl = RMCore.DomUtil.create("div", "rm-countries-globe-locate-point", this._toolLayer);
        this._locateLatLng = null;
        this._labels = this._makeLabels();
        this._capitalLabels = [];
        this._capitalsVisible = false;
        this._iconLabels = [];
        this._iconMode = "";
        this._popup = null;
        this._lastUrlSync = 0;
        this._hitIndex = null;this._hitIndexSourceData=null;
        this._readIncomingGlobeView();
        this._drag = null;
        this._dragMoved = false;
        this._bindEvents();
        this._resize();
        map.on("resize", this._resize, this);
        this._animate();
        this._restoreFromUrlSoon();
        try {
          this.setBaseKey(
            this._baseKey ||
              (typeof rmEarthGlobeCurrentBaseKey === "function" ? rmEarthGlobeCurrentBaseKey() : "physical"),
          );
        } catch (_eBaseInit) {}
      },
      _ensureHitIndex: function () {
        var data=this.__rmCountryLODData||this._sourceData;
        if(!this._hitIndex||this._hitIndexSourceData!==data){this._hitIndex=buildHitIndex(data);this._hitIndexSourceData=data;}
        return this._hitIndex;
      },
      _syncRearSelection: function () {
        var mesh = this._rearSelectionSphere, feature = this._selectedFeature;
        if (!mesh) return;
        // Only Blank already exposes the reverse side; opaque maps stay opaque.
        var show = !!(feature && this._globeBackOpacity() > 0 && this._globeFillOpacity() > 0);
        if (!show) { mesh.visible = false; return; }
        if (!this._rearSelection) {
          var maxWidth = Math.min(4096, this._renderer.capabilities.maxTextureSize || 4096);
          this._rearSelection = makeGlobeHighlightTexture(maxWidth);
          mesh.material.map = this._rearSelection.texture;
          mesh.material.needsUpdate = true;
        }
        if (this._rearSelectionFeature !== feature) {
          var ctx = this._rearSelection.ctx;
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          // Bake a soft neon halo into the selected-only texture once per selection.
          // No animated render loop, bloom pass, or extra geometry is needed.
          var unit = ctx.canvas.width / 4096;
          ctx.save();
          ctx.filter = 'blur(' + (7 * unit) + 'px)';
          drawGlobeHighlightFeature(ctx, feature, 'rgba(255,215,35,0.65)', 19 * unit);
          ctx.restore();
          drawGlobeHighlightFeature(ctx, feature, '#FFE66B', 0, 'rgba(255,220,72,0.25)', true);
          drawGlobeHighlightFeature(ctx, feature, 'rgba(255,221,45,0.38)', 8 * unit);
          drawGlobeHighlightFeature(ctx, feature, 'rgba(255,246,157,0.96)', 3.5 * unit);
          this._rearSelection.texture.needsUpdate = true;
          this._rearSelectionFeature = feature;
        }
        mesh.visible = true;
      },
      _syncCountryRaster: function () {
        this._syncRearSelection();
        var front=this._frontGlobeMaterial,back=this._backGlobeMaterial;
        if(!front||!back)return;
        if(window.rmEarthFlagFill?.on(this._iconMode)&&window.rmEarthFlagFill?.ready()){
          front.visible=back.visible=false;
          if(this._countryLinesSphere)this._countryLinesSphere.visible=false;
          if(this._highlightSphere)this._highlightSphere.material.visible=false;
          return;
        }
        var style=this._baseKey==="blank"?"blank":"outline",visible=!this._emptyBaseVisible&&this._globeFillOpacity()>0;
        var backOpacity=this._globeBackOpacity();
        if(style==="outline"&&this.__rmVectorBordersActive){
          var previous=front.map;
          front.map=back.map=null;
          front.visible=back.visible=false;
          front.opacity=visible?this._globeFillOpacity():0;
          back.opacity=0;
          if(previous){previous.dispose();front.needsUpdate=back.needsUpdate=true;}
          this._frontGlobeOverlayStyleKey=style;
          if(this._blackCountriesMaterial)this._blackCountriesMaterial.visible=false;
          if(this._iconOpaqueMaterial)this._iconOpaqueMaterial.visible=this._iconOpaqueMaterial.opacity>0;
          if(this._highlightSphere)this._highlightSphere.material.visible=false;
          return;
        }
        // Before the country data arrives this picture would be 8192x4096 of nothing.
        if((visible||backOpacity>0)&&this._sourceData?.features?.length&&(!front.map||this._frontGlobeOverlayStyleKey!==style)){
          var previous=front.map;
          var tex=makeTextureWithBase(this._baseKey,this._sourceData,this._rmBaseTextureSourceZoom,null,this);
          front.map=back.map=tex;front.needsUpdate=back.needsUpdate=true;
          this._frontGlobeOverlayStyleKey=style;
          this._lastCountryBorderZoom=cameraToUrlZoom(this._zoom);
          if(previous&&previous!==tex)previous.dispose();
        }
        front.opacity=visible?this._globeFillOpacity():0;
        back.opacity=backOpacity;
        front.visible=front.opacity>0&&!!front.map&&!(style==='blank'&&this.__rmVectorBordersActive&&this.__rmCountryLODData&&this.__rmCountryLODData!==this._sourceData);
        back.visible=back.opacity>0&&!!back.map;
        if(this._blackCountriesMaterial)this._blackCountriesMaterial.visible=this._blackCountriesMaterial.opacity>0&&!!this._blackCountriesMaterial.map;
        if(this._iconOpaqueMaterial)this._iconOpaqueMaterial.visible=this._iconOpaqueMaterial.opacity>0;
        if(this._highlightSphere)this._highlightSphere.material.visible=!!this._highlight&&!!(this._hoverFeature||(this._selectedFeature&&(!this.__rmVectorSelectionActive||(this._isEez&&!this.__rmCountryLODData?.__rmLand))));
      },
      _applyBaseTexture: function () {
        try {
          if (!this._frontGlobeMaterial || !this._baseGlobeMaterial || typeof makeTextureWithBase !== "function") {
            return;
          }
          var key = this._baseKey || "physical";
          try {
            key =
              typeof rmEarthGlobeNormBaseKey === "function"
                ? rmEarthGlobeNormBaseKey(key)
                : String(key || "physical").toLowerCase();
          } catch (_eKey) {
            key = "physical";
          }
          if (key === "topo") key = "physical";
          var viewZoom = cameraToUrlZoom(this._zoom || 3.1);
          var sourceZoom =
            typeof rmEarthGlobeSourceZoomFor === "function" ? rmEarthGlobeSourceZoomFor(key, viewZoom) : 3;
          var material=this._baseGlobeMaterial;
          // Do not start the same asynchronous Basic Map request twice.
          if(key==="osm"&&this._rmOsmBaseRequest?.material===material&&this._rmOsmBaseRequest.zoom===sourceZoom)return;
          this._rmBaseTextureSourceZoom = sourceZoom;
          var request=key==="osm"?{material:material,zoom:sourceZoom}:null;
          this._rmOsmBaseRequest=request;
          var self = this;
          var baseTextureFactory = window.rmEarthGlobeMakeTextureV2 || window.rmEarthGlobeMakeTexture || rmEarthGlobeMakeTexture;
          var baseTex =
            key === "blank"
              ? null
              : baseTextureFactory(key, sourceZoom, function (readyTex) {
                  try {
                    if (self._baseKey !== key || !readyTex || self._baseGlobeMaterial!==material) return;
                    if(key==="osm"&&(self._rmOsmBaseRequest!==request||!readyTex.__rmOsmReady||rmEarthGlobeSourceZoomFor(key,cameraToUrlZoom(self._zoom||3.1))!==sourceZoom))return;
                    if (self._baseGlobeMaterial) {
                      self._baseGlobeMaterial.map = readyTex;
                      self._baseGlobeMaterial.color.setHex(0xffffff);
                      self._baseGlobeMaterial.needsUpdate = true;
                    }
                    self._render();
                  } catch (_eReady) {}
                });
          // Keep the last complete texture during the 0/1/3 source-zoom swap.
          if(key!=="osm"||!material.map||baseTex?.__rmOsmReady)material.map=baseTex;
          this._baseGlobeMaterial.color.setHex(key === "blank" ? 0x000000 : 0xffffff);
          this._baseGlobeMaterial.needsUpdate = true;
          this._syncCountryRaster();
          if (this._blackCountriesMaterial) {
            var showBlackCountries =
              !this._isEez &&
              key === "blank" &&
              !this._countriesVisible;
            if (showBlackCountries) this._ensureBlackCountriesTexture();
            this._blackCountriesMaterial.opacity = showBlackCountries ? 1 : 0;
            this._blackCountriesMaterial.needsUpdate = true;
          }
          this._syncCountryRaster();
          this._render();
        } catch (_e) {}
      },
      _globeFillOpacity: function () {
        try {
          var key = String(this._baseKey || "physical").toLowerCase();
          if (!this._isEez && key === "blank" && !this._countriesVisible) return 0;
          /* Thematic markers use this globe as a carrier; keep the Countries
             overlay hidden unless the Countries layer is enabled separately. */
          if (!this._isEez && (this._capitalsVisible || this._iconMode) && !this._countriesVisible) return 0;
          return 1;
        } catch (_e) {
          return 1;
        }
      },
      _globeBackOpacity: function () {
        try {
          if (this._emptyBaseVisible || this._capitalsVisible || this._iconMode) return 0;
          return this._baseKey === "blank" ? 0.1 : 0;
        } catch (_e) {
          return 0;
        }
      },
      setBaseKey: function (key) {
        try {
          key =
            typeof rmEarthGlobeNormBaseKey === "function"
              ? rmEarthGlobeNormBaseKey(key)
              : String(key || "physical").toLowerCase();
          if (key === "topo") key = "physical";
          var expectedOverlayStyleKey = key === "blank" ? "blank" : "outline";
          if (this._baseKey === key && this._frontGlobeMaterial && (this._frontGlobeMaterial.map||this._emptyBaseVisible||this.__rmVectorBordersActive) &&
              this._baseGlobeMaterial && this._baseGlobeMaterial.map &&
              this._frontGlobeOverlayStyleKey === expectedOverlayStyleKey &&
              (key === "blank" || key === "osm" || (window.__rmEarthGlobeStaticReady && window.__rmEarthGlobeStaticReady[key]))) return;
          this._baseKey = key || "physical";
          this._applyBaseTexture();
          if (this._emptyBaseVisible) this.setEmptyBaseVisible(true);
        } catch (_e) {}
      },
      setCountriesVisible: function (on) {
        try {
          this._countriesVisible = !!on;
          if (this._frontGlobeMaterial) {
            this._frontGlobeMaterial.opacity = this._emptyBaseVisible ? 0 : this._globeFillOpacity();
            this._frontGlobeMaterial.needsUpdate = true;
          }
          if (this._blackCountriesMaterial) {
            var showBlackCountries = !this._isEez && this._baseKey === "blank" && !this._countriesVisible;
            if (showBlackCountries) this._ensureBlackCountriesTexture();
            this._blackCountriesMaterial.opacity = showBlackCountries ? 1 : 0;
            this._blackCountriesMaterial.needsUpdate = true;
          }
          if (this._backGlobeMaterial) {
            this._backGlobeMaterial.opacity = this._globeBackOpacity();
            this._backGlobeMaterial.needsUpdate = true;
          }
          this._render();
        } catch (_e) {}
      },
      setSourceData: function (data, eez) {
        try {
          if (this._isEez !== !!eez || !data || !data.features || !data.features.length) return;
          rmJoinRussianRings(data,this._isEez);
          if (this._sourceData === data) return;
          this._sourceData = data;
          this.__rmCountryLODData=null;
          this._hitIndex = null;
          this._hitIndexSourceData = null;
          if (!this._frontGlobeMaterial || !this._backGlobeMaterial) return;
          var oldTexture=this._frontGlobeMaterial.map;
          this._frontGlobeMaterial.map=this._backGlobeMaterial.map=null;
          this._frontGlobeMaterial.needsUpdate=this._backGlobeMaterial.needsUpdate=true;
          if(oldTexture)oldTexture.dispose();
          this.__rmGlobeTilesDirty=true;
          if (this._blackCountriesMaterial && this._blackCountriesMaterial.map) {
            var oldBlackTexture = this._blackCountriesMaterial.map;
            this._blackCountriesMaterial.map = makeGlobeBlackCountriesTexture();
            this._blackCountriesMaterial.needsUpdate = true;
            if (oldBlackTexture && oldBlackTexture !== this._blackCountriesMaterial.map && oldBlackTexture.dispose)
              oldBlackTexture.dispose();
          }
          if (this._labels) {
            for (var i = 0; i < this._labels.length; i++) {
              var label = this._labels[i];
              if (label && label.el && label.el.parentNode) label.el.parentNode.removeChild(label.el);
            }
            this._labels = this._makeLabels();
          }
        } catch (_e) {}
      },
      _ensureBlackCountriesTexture: function () {
        try {
          if (this._isEez || !this._blackCountriesMaterial || this._blackCountriesMaterial.map) return;
          this._blackCountriesMaterial.map = makeGlobeBlackCountriesTexture();
          this._blackCountriesMaterial.needsUpdate = true;
        } catch (_e) {}
      },
      onRemove: function (map) {
        /* Suspend instead of rebuilding the 8192x4096 vector texture on every
   Earth/Moon/Mars switch. No RAF or input handlers run while detached. */
        if (this._container && this._renderer && this._scene) {
          try {
            map.off("resize", this._resize, this);
          } catch (_eSuspend0) {}
          try {
            cancelAnimationFrame(this._raf);
          } catch (_eSuspend1) {}
          this._raf = 0;
          try {
            if (this._pendingTextureTimer) clearTimeout(this._pendingTextureTimer);
          } catch (_eSuspend2) {}
          this._pendingTextureTimer = 0;
          try {
            this._unbindEvents();
          } catch (_eSuspend3) {}
          try {
            this._hideCoordsPopup();
          } catch (_eSuspend4) {}
          try {
            this._closePopup();
          } catch (_eSuspend5) {}
          try {
            if (this._container.parentNode) this._container.parentNode.removeChild(this._container);
          } catch (_eSuspend6) {}
          this._map = null;
          this._rmSuspended = true;
          return;
        }
        try {
          map.off("resize", this._resize, this);
        } catch (_e0) {}
        try {
          cancelAnimationFrame(this._raf);
        } catch (_e1) {}
        try {
          if (this._pendingTextureTimer) clearTimeout(this._pendingTextureTimer);
        } catch (_e1b) {}
        try {
          this._unbindEvents();
        } catch (_e2) {}
        try {
          var disposedGeometries = [];
          var disposedMaterials = [];
          var disposedTextures = [];
          if (this._scene && this._scene.traverse)
            this._scene.traverse(function (obj) {
              try {
                if (obj.geometry && disposedGeometries.indexOf(obj.geometry) === -1) {
                  disposedGeometries.push(obj.geometry);
                  obj.geometry.dispose && obj.geometry.dispose();
                }
                var materials = obj.material ? (Array.isArray(obj.material) ? obj.material : [obj.material]) : [];
                for (var mi = 0; mi < materials.length; mi++) {
                  var material = materials[mi];
                  if (!material || disposedMaterials.indexOf(material) !== -1) continue;
                  disposedMaterials.push(material);
                  if (material.map && disposedTextures.indexOf(material.map) === -1) {
                    disposedTextures.push(material.map);
                    material.map.dispose && material.map.dispose();
                  }
                  material.dispose && material.dispose();
                }
              } catch (_eDisposeObject) {}
            });
        } catch (_eDisposeScene) {}
        try {
          if (this._renderer && this._renderer.renderLists) this._renderer.renderLists.dispose();
        } catch (_eRenderLists) {}
        try {
          if (this._renderer) this._renderer.dispose();
        } catch (_e3) {}
        try {
          if (this._renderer && this._renderer.forceContextLoss) this._renderer.forceContextLoss();
        } catch (_e3c) {}
        try {
          if (this._coordsPopupEl && this._coordsPopupEl.parentNode)
            this._coordsPopupEl.parentNode.removeChild(this._coordsPopupEl);
        } catch (_e3b) {}
        try {
          if (this._container && this._container.parentNode) this._container.parentNode.removeChild(this._container);
        } catch (_e4) {}
        this._container = null;
      },
      _bindEvents: function () {
        var self = this;
        this._touchPointers = new Map();
        var isPopupEvent = function (ev) {
          try {
            return !!(
              ev &&
              ev.target &&
              ev.target.closest &&
              ev.target.closest(
                ".rm-countries-globe-popup, .rm-countries-globe-coords-popup, .rm-coords-popup, .rm-globe-measure-tooltip",
              )
            );
          } catch (_e) {
            return false;
          }
        };
        this._onDown = function (ev) {
          if (isPopupEvent(ev)) return;
          if (ev.pointerType === "touch") {
            self._touchPointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
            try { self._container.setPointerCapture(ev.pointerId); } catch (_eCapture) {}
            if (self._touchPointers.size >= 2) {
              var touchPair = Array.from(self._touchPointers.values()).slice(0, 2);
              self._pinchDistance = Math.hypot(touchPair[1].x - touchPair[0].x, touchPair[1].y - touchPair[0].y);
              self._pinchZoom = self._zoom;
              self._drag = null;
              self._dragMoved = true;
              ev.preventDefault();
              return;
            }
          }
          if(ev.pointerType!=="touch"&&ev.button!==0)return;
          self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY, pointerId:ev.pointerId };
          self._dragMoved = false;
          try{self._container.setPointerCapture(ev.pointerId);}catch(_eCapture){}
          ev.preventDefault();
        };
        this._onMove = function (ev) {
          if (ev.pointerType === "touch" && self._touchPointers.has(ev.pointerId)) {
            self._touchPointers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
            if (self._touchPointers.size >= 2) {
              var pair = Array.from(self._touchPointers.values()).slice(0, 2);
              var distance = Math.max(1, Math.hypot(pair[1].x - pair[0].x, pair[1].y - pair[0].y));
              if (!self._pinchDistance) {
                self._pinchDistance = distance;
                self._pinchZoom = self._zoom;
              }
              if(window.rmEarthMountains?.touch(self,pair)){self._dragMoved=true;ev.preventDefault();return;}
              rmEarthGlobeZoomAt(self, Math.max(
                GLOBE_CAMERA_NEAR,
                Math.min(rmEarthSatelliteFar(), rmEarthManualZoomState(rmEarthGlobePinch(self,self._pinchZoom,distance/self._pinchDistance))),
              ), (pair[0].x + pair[1].x) / 2, (pair[0].y + pair[1].y) / 2);
              self._dragMoved = true;
              self.__rmGlobeTilesDirty=true;
              self._syncUrl(false);
              ev.preventDefault();
              return;
            }
          }
          if (!self._drag) return;
          if (Math.abs(ev.clientX - self._drag.x) + Math.abs(ev.clientY - self._drag.y) > 4) {
            self._dragMoved = true;
          }
          var dragRate=rmEarthGlobeDragRate(self);
          var lonRate=(self._zoom<1.7)?dragRate/Math.max(.087,Math.abs(Math.cos(self._drag.rx))):dragRate;
          var dragX=ev.clientX-self._drag.x,dragY=ev.clientY-self._drag.y,lean=rmEarthGlobeTilt(self,self._camera.position.z);
          if(lean.tilt||lean.heading){
            var up=-dragY/Math.max(.4,Math.cos(lean.tilt)),hc=Math.cos(lean.heading),hs=Math.sin(lean.heading),side=dragX;
            dragX=side*hc-up*hs;dragY=-(side*hs+up*hc);
            // The place stays under the hand.
            dragRate=2*Math.tan(self._camera.fov*Math.PI/360)*(self._camera.position.z-1)/Math.max(1,self._container.clientHeight);
            lonRate=dragRate/Math.max(.2,Math.cos(self._drag.rx));
          }
          self._rotY = self._drag.ry + dragX * lonRate;
          self._rotX = Math.max(-1.35, Math.min(1.35, self._drag.rx + dragY * dragRate));
          self.__rmGlobeTilesDirty=true;
          self._syncUrl(false);
        };
        this._onUp = function (ev) {
          if (ev && ev.pointerType === "touch") {
            self._touchPointers.delete(ev.pointerId);
            if (self._touchPointers.size < 2) {
              self._pinchDistance = 0;
              self._pinchZoom = self._zoom;
              self.__rmTwoFingers=null;
            }
            if (self._touchPointers.size === 1) {
              var remaining = Array.from(self._touchPointers.values())[0];
              self._drag = { x: remaining.x, y: remaining.y, rx: self._rotX, ry: self._rotY };
              return;
            }
          }
          if (self._drag) self._syncUrl(true);
          if(ev)try{if(self._container.hasPointerCapture(ev.pointerId))self._container.releasePointerCapture(ev.pointerId);}catch(_eRelease){}
          self._drag = null;
        };
        this._onWheel = function (ev) {
          if (isPopupEvent(ev)) return;
          rmEarthGlobeZoomAt(self, Math.max(GLOBE_CAMERA_NEAR, rmEarthSatelliteWheel(self._zoom, ev.deltaY)), ev.clientX, ev.clientY);
          self.__rmGlobeTilesDirty=true;
          self._syncUrl(false);
          ev.preventDefault();
        };
        this._onClick = function (ev) {
          if (isPopupEvent(ev)) return;
          if (self._dragMoved) {
            self._dragMoved = false;
            return;
          }
          if (self._handleTopToolClick(ev)) {
            try {
              ev.preventDefault();
              ev.stopPropagation();
            } catch (_eTopClick) {}
            return;
          }
          if(window.rmEarthThematicPopupClick?.(self,ev))return;
          var hit = self._hitTest(ev);
          if (hit && hit.feature) {
            if(window.rmEarthFlagFill?.on(self._iconMode)&&window.rmEarthFlagFill?.ready()){
              var flag=window.rmEarthFlagFill.flagFeature(hit.feature);if(flag){self._openIconPopupForFeature(flag,false,{x:ev.clientX,y:ev.clientY});self.__rmGlobeTilesDirty=true;}return;
            }
            // Rear hits refer to the actual clicked territory, not its centroid.
            // Keep the globe at its current angle even on narrow displays.
            if (hit.rear) {
              self._showPopup(hit.feature, ev.clientX, ev.clientY, hit.lon, hit.lat, false, true);
              return;
            }
            var selectedCenter = self._featureCenter ? self._featureCenter(hit.feature) : null;
            var selectedLat = selectedCenter && isFinite(Number(selectedCenter.lat)) ? Number(selectedCenter.lat) : hit.lat;
            var selectedLon = selectedCenter && isFinite(Number(selectedCenter.lon)) ? Number(selectedCenter.lon) : hit.lon;
            self._showPopup(hit.feature, ev.clientX, ev.clientY, selectedLon, selectedLat);
          } else self._closePopupAndUrl();
        };
        // Cursor feedback only; never change the selected or hover feature.
        function resetCountryCursor() {
          self._container.style.removeProperty("cursor");
          self._renderer.domElement.style.removeProperty("cursor");
        }
        this._onCountryCursor = function (ev) {
          if (ev.pointerType === "touch" || self._drag || isPopupEvent(ev) ||
              window.rmMeasureTopIsOn?.() || window.rmCoordsTopIsOn?.()) {
            resetCountryCursor(); return;
          }
          var thematic=window.rmEarthThematicPopupHit?.(self,ev);
          var hit=thematic==null?self._hitTest(ev):null;
          var cursor=thematic===true||hit&&hit.feature?"pointer":"";
          if(self._container.style.cursor!==cursor)self._container.style.cursor=cursor;
          if(self._renderer.domElement.style.cursor!==cursor)self._renderer.domElement.style.cursor=cursor;
        };
        this._onCountryCursorLeave = resetCountryCursor;
        resetCountryCursor();
        this._tooltip.style.display = "none";
        this._container.addEventListener("pointerdown", this._onDown);
        window.addEventListener("pointermove", this._onMove);
        window.addEventListener("pointerup", this._onUp);
        window.addEventListener("pointercancel", this._onUp);
        this._container.addEventListener("wheel", this._onWheel, { passive: false });
        this._container.addEventListener("click", this._onClick);
        this._container.addEventListener("pointermove", this._onCountryCursor);
        this._container.addEventListener("pointerleave", this._onCountryCursorLeave);
        this._container.addEventListener("pointerdown", this._onCountryCursorLeave);


      },
      _unbindEvents: function () {
        if (!this._container) return;
        this._container.removeEventListener("pointerdown", this._onDown);
        window.removeEventListener("pointermove", this._onMove);
        window.removeEventListener("pointerup", this._onUp);
        window.removeEventListener("pointercancel", this._onUp);
        this._container.removeEventListener("wheel", this._onWheel);
        this._container.removeEventListener("click", this._onClick);
        this._container.removeEventListener("pointermove", this._onCountryCursor);
        this._container.removeEventListener("pointerleave", this._onCountryCursorLeave);
        this._container.removeEventListener("pointerdown", this._onCountryCursorLeave);
        if(this._onCountryCursorLeave)this._onCountryCursorLeave();


      },
      setBase: function (key) {
        try {
          key = rmEarthGlobeNormBaseKey(key);
          if (this._baseKey === key && this._sphereMaterial && this._sphereMaterial.map) return;
          this._baseKey = key;
          var self = this;
          var tex = rmEarthGlobeMakeTexture(key, function (readyTex) {
            try {
              if (self._baseKey !== key) return;
              if (self._sphereMaterial) {
                self._sphereMaterial.map = readyTex;
                self._sphereMaterial.needsUpdate = true;
              }
              if (self._backMaterial) {
                self._backMaterial.map = readyTex;
                self._backMaterial.needsUpdate = true;
              }
            } catch (_eCb) {}
          });
          try {
            if (this._sphereMaterial) {
              this._sphereMaterial.map = tex;
              this._sphereMaterial.needsUpdate = true;
            }
          } catch (_e1) {}
          try {
            if (this._backMaterial) {
              this._backMaterial.map = tex;
              this._backMaterial.needsUpdate = true;
            }
          } catch (_e2) {}
        } catch (_e) {}
      },
      _readIncomingGlobeView: function () {
        var incoming=this.__rmIncomingGlobeView;
        delete this.__rmIncomingGlobeView;
        if(!incoming){this._readUrlState();return;}
        this._rotX=incoming.rotX;
        this._rotY=incoming.rotY;
        this._zoom=incoming.zoom;
      },
      _readUrlState: function () {
        try {
          var sp = new URLSearchParams(location.search || "");
          var lat = sp.has("lat") ? Number(sp.get("lat")) : NaN;
          var lng = sp.has("lng") ? Number(sp.get("lng")) : NaN;
          var z = sp.has("z") ? Number(sp.get("z")) : NaN;
          if (isFinite(lng)) this._rotY = -Math.PI / 2 + (-lng * Math.PI) / 180;
          if (isFinite(lat)) this._rotX = (lat * Math.PI) / 180;
          if (isFinite(z)) this._zoom = urlZoomToCamera(z);
        } catch (_e) {}
      },
      _syncUrl: function(force){return window.RMMapState.syncGlobe(this,force,{key:'earth',latitudeLimit:78,longitudeOffset:-90,zoom:s=>rmEarthGlobeSavedZoom(s._zoom),layers:function(q){var ids=String(q.get('v')||'').split('-').filter(Boolean);if(!ids.includes('1'))ids.unshift('1');q.set('v',ids.filter((id,i)=>id!=='2'&&ids.indexOf(id)===i).join('-'));}});},
      _routeSlugFromUrl: function () {
        try {
          var parts = String(location.pathname || "")
            .split("/")
            .filter(Boolean);
          var key = String(parts[0] || "").toLowerCase();
          if (key === "layer" && parts[1]) key = String(parts[1] || "").toLowerCase();
          if (key === "earth") {
            var earthSp = new URLSearchParams(location.search || "");
            var earthIds = String(earthSp.get("v") || "").split("-");
            var earthIsEez = earthIds.indexOf("3") !== -1;
            if (earthIsEez !== !!this._isEez) return "";
            return parts[1] ? decodeURIComponent(parts[1]) : "";
          }
          if (key !== "countries" && key !== "eez") return "";
          if ((key === "eez") !== !!this._isEez) {
            var sp0 = new URLSearchParams(location.search || "");
            var ids0 = String(sp0.get("v") || "").split("-");
            if (!(key === "countries" && this._isEez && ids0.indexOf("3") !== -1)) return "";
          }
          return parts[1] ? decodeURIComponent(parts[1]) : "";
        } catch (_e) {}
        return "";
      },
      _lightboxKeyFromUrl: function () {
        try {
          var sp = new URLSearchParams(location.search || "");
          if (sp.has("lb")) return "lb";
          if (sp.has("lbf")) return "lbf";
          if (sp.has("lbc")) return "lbc";
        } catch (_e) {}
        return "";
      },
      _openLightboxForFeature: function (feature, lbKey) {
        try {
          if (!feature || !lbKey || typeof window.openLightbox !== "function") return false;
          var p = feature.properties || {};
          var src = "";
          var iconKind = this._iconMode === "flags" ? "flag" : this._iconMode === "coats" ? "coat" : "";
          if (lbKey === "lb") {
            if (iconKind === "flag") {
              var f0 = String(p.flag || p.s_flags || p.code2 || p.s_kod || "")
                .trim()
                .toLowerCase();
              if (f0) src = "markers/flags/" + f0 + ".svg";
            } else if (iconKind === "coat") {
              var c0 = String(p.coat || p.s_coats || p.code2 || p.s_kod || "")
                .trim()
                .toLowerCase();
              if (c0) src = "markers/coats/" + c0 + ".svg";
            } else {
              var c2 = String(p.code2 || p.s_kod || p.flag || "")
                .trim()
                .toLowerCase();
              if (c2) src = "images/countries/" + c2 + ".jpg";
            }
          } else if (lbKey === "lbf") {
            var f = String(p.flag || p.s_flags || p.code2 || p.s_kod || "")
              .trim()
              .toLowerCase();
            if (f) src = "markers/flags/" + f + ".svg";
          } else if (lbKey === "lbc") {
            var c = String(p.coat || p.s_coats || p.code2 || p.s_kod || "")
              .trim()
              .toLowerCase();
            if (c) src = "markers/coats/" + c + ".svg";
          }
          if (!src) return false;
          var id =
            window.rmCountriesNavData && window.rmCountriesNavData.pickId ? window.rmCountriesNavData.pickId(p) : "";
          if (id)
            window.__rmLbNavPending = {
              nav: "countries",
              id: id,
              kind: lbKey === "lbf" ? "flag" : lbKey === "lbc" ? "coat" : iconKind || "img",
              keepPopup: lbKey === "lb" && !!iconKind,
            };
          var desc =
            window.rmCountriesNavData && window.rmCountriesNavData.pickDesc
              ? window.rmCountriesNavData.pickDesc(p)
              : "";
          window.openLightbox(src, String(p.name || ""), String(p.name || ""), desc || "");
          return true;
        } catch (_e) {}
        return false;
      },
      _restoreFromUrlSoon: function () {
        var self = this;
        try {
          // On an uncached reload both globe datasets can finish after the route itself.
          // Keep retrying long enough for Countries as well as EEZ so the saved camera,
          // popup anchor and optional lightbox can be restored instead of recentering.
          var tries=180,expected=window.RMRouteIdentity.resolve(location.href),generation=self.__rmEarthRestoreGeneration=(self.__rmEarthRestoreGeneration||0)+1;
          if(!expected||!expected.slug)return;
          var run = function () {
            try {
              var current=window.RMRouteIdentity.resolve(location.href);
              if(generation!==self.__rmEarthRestoreGeneration||!current||current.id!==expected.id||current.slug!==expected.slug)return;
              var sceneMap = self._map || window.map;
              var sceneReady = !!(
                self._container &&
                self._container.isConnected &&
                self._renderer &&
                self._camera &&
                self._group &&
                sceneMap &&
                typeof sceneMap.hasLayer === "function" &&
                sceneMap.hasLayer(self)
              );
              if (!sceneReady) {
                if (tries-- > 0) setTimeout(run, 120);
                return;
              }
              var slug = self._routeSlugFromUrl();
              if (!slug) return;
              var sp = new URLSearchParams(location.search || "");
              var ids = String(sp.get("v") || "").split("-");
              var wantsThisLayer = ids.indexOf("1") !== -1 && !!self._isEez === (ids.indexOf("3") !== -1);
              if (!wantsThisLayer) return;
              var wantsIcon = ids.indexOf("5") !== -1 || ids.indexOf("6") !== -1;
              var wantsCapital = ids.indexOf("4") !== -1;
              if (wantsCapital) {
                /* Direct Earth 3D capitals routes are owned by router.js.
                   Its route waits for the asynchronous Countries layer pass;
                   this early globe restore would otherwise open and then be
                   closed when the layer controller re-applies its groups. */
                if (window.__rmEarthCapitalRouteOwned) return;
                var capital = self._findCapitalBySlug ? self._findCapitalBySlug(slug) : null;
                if (!capital && tries-- > 0) {
                  setTimeout(run, 120);
                  return;
                }
                if (!capital) return;
                if (self._openCapitalPopupForFeature) self._openCapitalPopupForFeature(capital, true);
                return;
              }
              if (wantsIcon && !self._iconMode && tries-- > 0) {
                setTimeout(run, 120);
                return;
              }
              // Area routes are restored by router.js after the thematic layer settles.
              if (!wantsIcon) return;
              var routeKey = self._isEez ? "eez" : "countries";
              var feature = self.findFeatureBySlug(slug, routeKey);
              if (!feature && tries-- > 0) {
                setTimeout(run, 120);
                return;
              }
              if (!feature) return;
              var popupOpened = false;
              var popupOwner = self;
              var popupFeature = feature;
              if (self._iconMode) popupOpened = !!self._openIconPopupForFeature(feature);
              else if (window.RMSceneHost && typeof window.RMSceneHost.openDetail === "function") {
                var detailResult = window.RMSceneHost.openDetail(
                  { mapKey: "earth", projection: "3d" },
                  { id: slug, slug: slug },
                  { source: "route" }
                );
                popupOpened = !!(detailResult && detailResult.status === "opened");
                var activePopupOwner = routeKey === "eez" ? window.layer_eez_globe : window.layer_countries_globe;
                if (activePopupOwner && sceneMap.hasLayer(activePopupOwner)) {
                  popupOwner = activePopupOwner;
                  popupFeature = activePopupOwner.findFeatureBySlug(slug, routeKey) || feature;
                }
              } else {
                popupOpened = !!(
                  self.openFeaturePopupBySlugAtView &&
                  self.openFeaturePopupBySlugAtView(slug, routeKey)
                );
                if (!popupOpened || !self._popup || self._popup.parentNode !== self._container)
                  popupOpened = !!self._openFeaturePopup(feature, {});
              }
              if (
                !popupOpened ||
                !popupOwner._popup ||
                !popupOwner._popup.isConnected
              ) {
                if (tries-- > 0) setTimeout(run, 120);
                return;
              }
              var lbKey = self._lightboxKeyFromUrl();
              if (lbKey)
                setTimeout(function () {
                  if (window.RMRouteIdentity.resolve(location.href)?.id===expected.id&&window.RMRouteIdentity.resolve(location.href)?.slug===expected.slug&&self._lightboxKeyFromUrl()===lbKey&&popupOwner._popup&&popupOwner._popup.isConnected&&!document.querySelector(".rm-lightbox")) {
                    if(window.rmRestoreLightboxFromPopup)window.rmRestoreLightboxFromPopup();
                    else self._openLightboxForFeature(popupFeature, lbKey);
                  }
                }, 80);
            } catch (_eRun) {}
          };
          setTimeout(run, 180);
        } catch (_e) {}
      },
      _hitTest: function (ev) {
        try {
          var flagFill=window.rmEarthFlagFill?.on(this._iconMode)&&window.rmEarthFlagFill?.ready();
          if (this._emptyBaseVisible&&!flagFill) return null;
          if ((this._iconMode&&!flagFill) || this._capitalsVisible) return null;
          var ll = this._latLngFromEvent(ev);
          if (!ll) return null;
          var lon = ll.lng;
          var lat = ll.lat;
          var index = this._ensureHitIndex();
          var f = findCountryAt(index, lon, lat);
          if (f) return { feature: window.rmCountryDetailLOD?.original(f)||f, lon: lon, lat: lat };
          // Transparent oceans expose the far surface on Blank only.
          // An opaque front polygon always wins the hit test.
          if (this._globeBackOpacity() > 0) {
            var rear = this._latLngFromEvent(ev, true);
            if (rear) {
              // The luminous selected area is painted over other rear polygons.
              var selected = this._selectedFeature;
              var geometry = selected && selected.geometry;
              var polys = geometry && (geometry.type === "Polygon" ? [geometry.coordinates] : geometry.type === "MultiPolygon" ? geometry.coordinates : []);
              if (this._rearSelectionSphere && this._rearSelectionSphere.visible &&
                  polys && polys.some(function(poly){return inPoly(rear.lng,rear.lat,poly);})) f = selected;
              else f = null; // Non-selected rear polygons are decorative and never interactive.
              if (f) return { feature: f, lon: rear.lng, lat: rear.lat, rear: true };
            }
          }
        } catch (_e) {}
        return null;
      },
      _latLngFromEvent: function (ev, rear) {
        try {
          if (!this._renderer || !this._camera || !this._group || !ev) return null;
          var rect = this._renderer.domElement.getBoundingClientRect();
          var x = (ev.clientX - rect.left) / Math.max(1, rect.width);
          var y = (ev.clientY - rect.top) / Math.max(1, rect.height);
          this._pointer.set(x * 2 - 1, -(y * 2 - 1));
          this._raycaster.setFromCamera(this._pointer, this._camera);
          // Analytic ray/unit-sphere intersection, independent of mesh tessellation.
          // Avoid testing ~98,000 triangles for every cursor/measure event.
          var pick=this.__rmSpherePick||(this.__rmSpherePick={inverse:new THREE.Matrix4(),ray:new THREE.Ray(),sphere:new THREE.Sphere(new THREE.Vector3(),1),point:new THREE.Vector3()});
          pick.inverse.copy(this._group.matrixWorld).invert();
          pick.ray.copy(this._raycaster.ray).applyMatrix4(pick.inverse);
          var point=(!rear&&window.rmEarthMountains?.pick(pick.ray.origin,pick.ray.direction))||pick.ray.intersectSphere(pick.sphere,pick.point);
          if(!point)return null;
          if (rear) {
            // Reflect the near intersection across the midpoint of the chord.
            // The ray is normalized in globe-local space; no extra mesh raycast.
            var origin = pick.ray.origin, direction = pick.ray.direction;
            var nearT = (point.x-origin.x)*direction.x + (point.y-origin.y)*direction.y + (point.z-origin.z)*direction.z;
            var farT = -2 * origin.dot(direction) - nearT;
            if (farT < nearT - 1e-8) return null;
            pick.ray.at(farT, point);
          }
          var phi=Math.atan2(point.z,-point.x);
          if(phi<0)phi+=2*Math.PI;
          var lng=phi*180/Math.PI-180;
          var lat=Math.asin(Math.max(-1,Math.min(1,point.y)))*180/Math.PI;
          if (!isFinite(lat) || !isFinite(lng)) return null;
          return RMCore.latLng(lat, lng);
        } catch (_e) {}
        return null;
      },
      _handleTopToolClick: function (ev) {
        try {
          var ll = this._latLngFromEvent(ev);
          if (!ll) return false;
          if (
            typeof window !== "undefined" &&
            typeof window.rmCoordsTopIsOn === "function" &&
            window.rmCoordsTopIsOn()
          ) {
            if (typeof window.rmCoordsPlaceLatLng === "function") {
              var placed = !!window.rmCoordsPlaceLatLng(ll, { noHostPopup: true });
              if (placed) {
                this._rotY = -Math.PI / 2 - (Number(ll.lng || 0) * Math.PI) / 180;
                this._rotX = Math.max(-1.35, Math.min(1.35, (Number(ll.lat || 0) * Math.PI) / 180));
                try {
                  if (this._group) {
                    this._group.rotation.x = this._rotX;
                    this._group.rotation.y = this._rotY;
                    if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
                  }
                  if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
                } catch (_eCoordsRot) {}
                try {
                  if (this._syncUrl) this._syncUrl(false);
                } catch (_eCoordsSync) {}
                try {
                  this.__rmCoordsCenteredKey = Number(ll.lat).toFixed(6) + "," + Number(ll.lng).toFixed(6);
                } catch (_eCoordsKey) {}
                this._updateToolOverlay();
              }
              return placed;
            }
          }
          if (
            typeof window !== "undefined" &&
            typeof window.rmMeasureTopIsOn === "function" &&
            window.rmMeasureTopIsOn()
          ) {
            if (typeof window.rmMeasureAddLatLng === "function") return !!window.rmMeasureAddLatLng(ll);
          }
        } catch (_e) {}
        return false;
      },
      _bindCoordsPopupEvents: function () {
        try {
          var el = this._coordsPopupEl;
          if (!el || el.__rmCoordsGlobeBound) return;
          el.__rmCoordsGlobeBound = 1;
          var stop = function (ev) {
            try {
              ev.stopPropagation();
            } catch (_eStop) {}
          };
          el.addEventListener("pointerdown", stop);
          el.addEventListener("mousedown", stop);
          el.addEventListener("dblclick", stop);
          el.addEventListener("wheel", stop, { passive: false });
          el.addEventListener("click", function (ev) {
            try {
              var t = ev && ev.target ? ev.target : null;
              var close = t && t.closest ? t.closest(".mm-popup-close-button") : null;
              if (close) {
                ev.preventDefault();
                ev.stopPropagation();
                if (typeof window !== "undefined" && typeof window.rmCoordsHardOff === "function") {
                  window.rmCoordsHardOff();
                } else {
                  try {
                    if (typeof window.rmCoordsTopEnable === "function") window.rmCoordsTopEnable(false);
                  } catch (_eTop) {}
                  try {
                    if (typeof window.rmCoordsClear === "function") window.rmCoordsClear();
                  } catch (_eClear) {}
                }
                el.style.display = "none";
                return;
              }
              stop(ev);
            } catch (_eClick) {}
          });
        } catch (_e) {}
      },
      _escapeCoordsAttr: function (s) {
        try {
          return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
        } catch (_e) {
          return "";
        }
      },
      _coordsPopupContent: function (latlng) {
        try {
          if (typeof window !== "undefined" && typeof window.rmCoordsBuildPopupHtml === "function") {
            return window.rmCoordsBuildPopupHtml(latlng);
          }
        } catch (_eBuilder) {}
        var txt = "";
        try {
          txt = Number(latlng.lat).toFixed(6) + ", " + Number(latlng.lng).toFixed(6);
        } catch (_eTxt) {}
        return (
          '<div class="rm-coords-pop"><div class="rm-coords-pop-coords">' +
          txt +
          "</div>" +
          '<div class="rm-coords-pop-textwrap"><textarea class="rm-coords-pop-text" maxlength="200" rows="3" placeholder="Type a note..."></textarea><span class="rm-coords-pop-cursor">|</span></div>' +
          '<div class="rm-coords-pop-actions"><button type="button" class="rm-coords-pop-btn rm-coords-pop-copy" data-act="copy" aria-label="Copy Coordinates"><span>Copy Coordinates</span></button>' +
          '<button type="button" class="rm-coords-pop-btn rm-coords-pop-share" data-act="share" aria-label="Share"><span>Share</span></button></div></div>'
        );
      },
      _updateCoordsPopup: function (latlng, pt) {
        try {
          var el = this._coordsPopupEl;
          if (!el || !latlng || !pt) return;
          var key = Number(latlng.lat).toFixed(6) + "," + Number(latlng.lng).toFixed(6);
          if (key !== this._coordsPopupKey) {
            this._coordsPopupKey = key;
            el.innerHTML =
              '<a class="mm-popup-close-button" href="#" role="button" aria-label="Close"><span aria-hidden="true">&#215;</span></a>' +
              '<div class="mm-popup-content-wrapper"><div class="mm-popup-content">' +
              this._coordsPopupContent(latlng) +
              '</div></div><div class="mm-popup-tip-container"><div class="mm-popup-tip"></div></div>';
          }
          try {
            var content = el.querySelector ? el.querySelector(".mm-popup-content") : null;
            if (content && !content.innerHTML) {
              content.innerHTML = this._coordsPopupContent(latlng);
            }
          } catch (_eContent) {}
          el.style.display = "block";
          el.style.visibility = "visible";
          var rect =
            this._renderer && this._renderer.domElement ? this._renderer.domElement.getBoundingClientRect() : null;
          el.style.left = Math.round((rect ? rect.left : 0) + pt.x) + "px";
          el.style.top = Math.round((rect ? rect.top : 0) + pt.y) + "px";
          try {
            el.style.zIndex = "20";
            if (this._toolLayer) this._toolLayer.style.zIndex = "10";
          } catch (_eZ) {}
        } catch (_e) {}
      },
      _hideCoordsPopup: function () {
        try {
          if (this._coordsPopupEl) this._coordsPopupEl.style.display = "none";
          this._coordsPopupKey = "";
        } catch (_e) {}
      },
      _setHoverFeature: function () {
        var feature=null;
        try {
          var nextKey = globeFeatureKey(feature);
          if (nextKey === this._highlightHoverKey) {
            this._hoverFeature = feature;
            return;
          }
          this._hoverFeature = feature;
          this._updateHighlight();
        } catch (_e) {}
      },
      _setSelectedFeature: function (feature) {
        try {
          var nextKey = globeFeatureKey(feature);
          window.rmObjectSelection.set(this,feature,{slot:'_selectedFeature'});
          if(nextKey!==this._highlightSelectedKey)this._updateHighlight();
        } catch (_e) {}
      },
      _selectionTextureWidth: function () {
        var height = this._container ? this._container.clientHeight : 800;
        var fov = this._camera ? this._camera.fov : 38;
        var pixelsPerRadian = height / (2 * Math.tan(fov * Math.PI / 360) * Math.max(.05, this._zoom - 1));
        return 2 * window.rmEarthActiveAreaStyle.band * this._highlight.canvas.width / (2 * Math.PI * pixelsPerRadian);
      },
      _updateHighlight: function () {
        try {
          this._syncRearSelection();
          if(!this._selectedFeature&&!this._hoverFeature){
            this._highlightSelectedKey=this._highlightHoverKey="";
            if(this._highlightSphere)this._highlightSphere.material.visible=false;
            this.__rmGlobeTilesDirty=true;return;
          }
          if(this._selectedFeature&&(!this._isEez||this.__rmCountryLODData?.__rmLand)&&!this._hoverFeature&&this._renderer&&window.rmUpdateEarthCountryVector){
            this.__rmVectorBordersActive=!!window.rmUpdateEarthCountryVector(this);
            if(this.__rmVectorSelectionActive){
              this._highlightSelectedKey=globeFeatureKey(this._selectedFeature);
              this._highlightHoverKey="";
              if(this._highlightSphere)this._highlightSphere.material.visible=false;
              this.__rmGlobeTilesDirty=true;return;
            }
          }
          if(!this._highlight){this._highlight=makeGlobeHighlightTexture();if(this._highlightSphere){this._highlightSphere.material.map=this._highlight.texture;this._highlightSphere.material.needsUpdate=true;}}
          if(this._highlightSphere)this._highlightSphere.material.visible=true;
          this.__rmGlobeTilesDirty=true;
          var ctx = this._highlight.ctx;
          ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
          this._highlightSelectedKey = globeFeatureKey(this._selectedFeature);
          this._highlightHoverKey = globeFeatureKey(this._hoverFeature);
          this.__rmHighlightBlank = this._baseKey === 'blank';
          if (this._selectedFeature) {
            // Blank uses a solid yellow area; other bases retain the screen-space band.
            if (this.__rmHighlightBlank) drawGlobeHighlightFeature(ctx, this.__rmCountryLODData?window.rmCountryDetailLOD.feature(this.__rmCountryLODData,this._selectedFeature):this._selectedFeature, '#FFFF00', 0, '#FFFF00', true);
            else if (!this.__rmVectorSelectionActive) drawGlobeHighlightFeature(ctx, this.__rmCountryLODData?window.rmCountryDetailLOD.feature(this.__rmCountryLODData,this._selectedFeature):this._selectedFeature, "#FFFF00", this._selectionTextureWidth());
            // Draw national borders only inside the selected EEZ feature.
            // This keeps the internal borders visible without outlining every country.
            var lineImage = this._countryLinesSphere && this._countryLinesSphere.material && this._countryLinesSphere.material.map && this._countryLinesSphere.material.map.image;
            var geometry = this._selectedFeature.geometry || {};
            if (!this.__rmHighlightBlank && !this.__rmVectorBordersActive && lineImage && (geometry.type === "Polygon" || geometry.type === "MultiPolygon")) {
              var w = ctx.canvas.width;
              var h = ctx.canvas.height;
              function traceLineRing(ring) {
                if (!ring || ring.length < 2) return;
                for (var i = 0; i < ring.length; i++) {
                  var point = ring[i] || [];
                  var x = ((Number(point[0]) + 180) / 360) * w;
                  var y = ((90 - Number(point[1])) / 180) * h;
                  if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                }
                ctx.closePath();
              }
              ctx.save();
              ctx.beginPath();
              var polygons = geometry.type === "Polygon" ? [geometry.coordinates || []] : (geometry.coordinates || []);
              for (var pi = 0; pi < polygons.length; pi++) {
                var rings = polygons[pi] || [];
                for (var ri = 0; ri < rings.length; ri++) traceLineRing(rings[ri]);
              }
              try { ctx.clip("evenodd"); } catch (_eClip) { ctx.clip(); }
              ctx.globalAlpha = 0.72;
              ctx.drawImage(lineImage, 0, 0, w, h);
              ctx.restore();
            }
          }
          if (this._hoverFeature && this._highlightHoverKey !== this._highlightSelectedKey) {
            drawGlobeHighlightFeature(ctx, this.__rmCountryLODData?window.rmCountryDetailLOD.feature(this.__rmCountryLODData,this._hoverFeature):this._hoverFeature, "#FFD54A", 5);
          }
          this._highlight.texture.needsUpdate = true;
        } catch (_e) {}
      },
      _showPopup: function (feature, clientX, clientY, lon, lat, routeRestore, preserveCamera) {
        try {
          window.rmEarthSatellites?.close();
          this._closePopup(false);
          this._setSelectedFeature(feature);
          var popupFeatureCenter = (!isFinite(Number(lon)) || !isFinite(Number(lat))) && this._featureCenter ? this._featureCenter(feature) : null;
          this._popupGlobeAnchor = {
            lat:
              isFinite(Number(lat))
                ? Number(lat)
                : popupFeatureCenter && isFinite(Number(popupFeatureCenter.lat))
                  ? Number(popupFeatureCenter.lat)
                  : 0,
            lng:
              isFinite(Number(lon))
                ? Number(lon)
                : popupFeatureCenter && isFinite(Number(popupFeatureCenter.lon))
                  ? Number(popupFeatureCenter.lon)
                  : 0,
          };
          var p = feature && feature.properties ? feature.properties : {};
          var html = "";
          try {
            html = rmCountryPopupHtml(p, !!this._isEez, true);
          } catch (_eHtml) {
            html = "<b>" + String(p.name || "") + "</b>";
          }
          var rect = this._container.getBoundingClientRect();
          var self=this;
          var pop=window.rmCreateDetailPopup(this,html,function(){self._closePopupAndUrl();}).root;
          this._positionPopup(pop,clientX-rect.left,clientY-rect.top);
          try{window.rmUiOnPopupOpen?.(pop,null,this);}catch(_eUi){}
          var slug = "";
          var routeKey = this._isEez ? "eez" : "countries";
          try {
            if (typeof window.rmSetSpaceFeatureTitle === "function") window.rmSetSpaceFeatureTitle("earth", p.name || p.title || "");
          } catch (_eTitle) {}
          try {
            if (typeof window.rmSlugForFeature === "function")
              slug = String(window.rmSlugForFeature(routeKey, p) || "");
          } catch (_eSlug0) {}
          if (!slug) slug = slugifyGlobe(p.slug || p.id || p.name || "");
          if (slug) {
            try {
              var viewLng = (-this._rotY * 180) / Math.PI - 90;
              while (viewLng > 180) viewLng -= 360;
              while (viewLng < -180) viewLng += 360;
              var viewLat = Math.max(-78, Math.min(78, (this._rotX * 180) / Math.PI));
              var anchorX = rect && rect.width ? (Number(clientX) - rect.left) / rect.width : 0.5;
              var anchorY = rect && rect.height ? (Number(clientY) - rect.top) / rect.height : 0.5;
              window.RMMapState.saveDetail(
                "rm_globe_view:" + routeKey + ":" + slug,{
                  lat: viewLat,
                  lng: viewLng,
                  z: rmEarthGlobeSavedZoom(this._zoom),
                  anchorX: anchorX,
                  anchorY: anchorY,
                  geoLon: this._popupGlobeAnchor ? Number(this._popupGlobeAnchor.lng) : Number(lon),
                  geoLat: this._popupGlobeAnchor ? Number(this._popupGlobeAnchor.lat) : Number(lat),
                  t: Date.now(),
                });
            } catch (_eStoreView) {}
            var sp = new URLSearchParams(location.search || "");
            var keepWideView = routeRestore || preserveCamera || rect && rect.width > 700;
            sp.set("lng", String(Math.round((keepWideView ? viewLng : lon) * 100000) / 100000));
            sp.set("lat", String(Math.round((keepWideView ? viewLat : lat) * 100000) / 100000));
                        var currentIds = String(sp.get("v") || "").split("-").filter(Boolean);
            var countriesWasVisible = currentIds.indexOf("37") !== -1;
            var detailIds = currentIds.filter(function (id) {
              return !/^(1|2|3|4|5|6|37)$/.test(id);
            });
            if (this._isEez) detailIds.push("3");
            else if (countriesWasVisible) detailIds.push("37");
            detailIds.push("1");
            sp.set('v',detailIds.join('-'));
            if(routeRestore)sp.set("z",String(rmEarthGlobeSavedZoom(this._zoom)));
            window.RMRouteIdentity.writeDetail("earth",slug,sp,{replace:!!routeRestore,keepPath:!!routeRestore});
          }
        } catch (_e) {}
      },
      _featureCenter: function (feature) {
        try {
          if (feature && feature.geometry && feature.geometry.type === "Point") {
            var c0 = feature.geometry.coordinates || [];
            return { lon: Number(c0[0]) || 0, lat: Number(c0[1]) || 0 };
          }
          if (!this._isEez && typeof json_centroids !== "undefined" && json_centroids && json_centroids.features) {
            try {
              var props0 = feature && feature.properties ? feature.properties : null;
              function normCountryKey(v) {
                try {
                  var s = String(v == null ? "" : v)
                    .trim()
                    .toLowerCase();
                  if (!s) return "";
                  try {
                    if (s.normalize) s = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
                  } catch (_eNorm) {}
                  return s
                    .replace(/^country-/, "")
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, "");
                } catch (_eKey) {
                  return "";
                }
              }
              function countryKeys(p) {
                return [
                  p && p.id,
                  p && p.s_id,
                  p && p.code2,
                  p && p.iso2,
                  p && p.iso_a2,
                  p && p.s_kod,
                  p && p.s_kod3,
                  p && p.s_flags,
                  p && p.name,
                  p && p.tname,
                ]
                  .map(normCountryKey)
                  .filter(Boolean);
              }
              var keys0 = countryKeys(props0);
              for (var ci = 0; ci < json_centroids.features.length; ci++) {
                var cf = json_centroids.features[ci];
                var cp = cf && cf.properties ? cf.properties : null;
                var ck = countryKeys(cp);
                var same = false;
                for (var a = 0; a < keys0.length && !same; a++) {
                  for (var b0 = 0; b0 < ck.length; b0++) {
                    if (keys0[a] === ck[b0]) {
                      same = true;
                      break;
                    }
                  }
                }
                if (!same || !cf || !cf.geometry || cf.geometry.type !== "Point") continue;
                var cc = cf.geometry.coordinates || [];
                var lon0 = Number(cc[0]);
                var lat0 = Number(cc[1]);
                if (isFinite(lon0) && isFinite(lat0)) return { lon: lon0, lat: lat0 };
              }
            } catch (_eCentroid) {}
          }
          // The spatial hit index is an array of cells, not a feature list.
          // Compute only this geometry's largest component, without indexing
          // the entire world or falling back to the erroneous 0,0.
          if(!this.__rmFeatureCenters)this.__rmFeatureCenters=new WeakMap();
          if(feature&&this.__rmFeatureCenters.has(feature))return this.__rmFeatureCenters.get(feature);
          var g=feature&&feature.geometry,polys=g&&(g.type==="Polygon"?[g.coordinates]:g.type==="MultiPolygon"?g.coordinates:[])||[];
          var best=null,bestSize=-1;
          for(var pi=0;pi<polys.length;pi++){
            var ring=polys[pi]&&polys[pi][0]||[],minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
            for(var ri=0;ri<ring.length;ri++){var x=Number(ring[ri][0]),y=Number(ring[ri][1]);if(!isFinite(x)||!isFinite(y))continue;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
            if(minX>maxX||minY>maxY)continue;
            var size=(maxX-minX)*(maxY-minY)*Math.max(.01,Math.cos((minY+maxY)*Math.PI/360));
            if(size>bestSize){bestSize=size;best={lon:(minX+maxX)/2,lat:(minY+maxY)/2};}
          }
          if(best){this.__rmFeatureCenters.set(feature,best);return best;}
        } catch (_e) {}
        return { lon: 0, lat: 0 };
      },
      getFeatureCenter: function (feature) {
        return this._featureCenter(feature);
      },
      zoomPolygonToFit: rmEarthZoomPolygonToFit,
      zoomPointToFit: function (lat, lon, targetZoom) {
        try {
          if(this._camera&&this._camera.view&&this._camera.view.enabled)this._camera.clearViewOffset();
          lat = Number(lat); lon = Number(lon); targetZoom = Number(targetZoom);
          if (!isFinite(lat) || !isFinite(lon)) return false;
          lat = Math.max(-85.051128, Math.min(85.051128, lat));
          var rad = Math.PI / 180;
          targetZoom = Math.max(GLOBE_ZOOM_MIN, Math.min(GLOBE_ZOOM_MAX, isFinite(targetZoom) ? targetZoom : 8));
          var width = this._container ? this._container.clientWidth : 800;
          var height = this._container ? this._container.clientHeight : 600;
          var rect = this._container && this._container.getBoundingClientRect ? this._container.getBoundingClientRect() : { left: 0, top: 0, right: width, bottom: height };
          var popupRect = this._popup && this._popup.getBoundingClientRect ? this._popup.getBoundingClientRect() : null;
          var usableWidth = width, usableHeight = height, targetX = width / 2, targetY = height / 2;
          if (popupRect && popupRect.width && popupRect.right >= rect.right - 8 && popupRect.left > rect.left + rect.width * .45) {
            usableWidth = Math.max(48, popupRect.left - rect.left - 18); targetX = usableWidth / 2;
          } else if (popupRect && popupRect.height && popupRect.bottom >= rect.bottom - 8 && popupRect.top > rect.top + rect.height * .35) {
            usableHeight = Math.max(48, popupRect.top - rect.top - 18); targetY = usableHeight / 2;
          }
          var mobileArea = window.rmMobileFitArea && window.rmMobileFitArea(this._container, this._popup);
          if (mobileArea) { usableWidth=mobileArea.width; usableHeight=mobileArea.height; targetX=mobileArea.cx; targetY=mobileArea.cy; }
          var state=urlZoomToCamera(targetZoom),focal = height / (2 * Math.tan(38 * Math.PI / 360)), distance = state;
          var lens=rmEarthGlobeDetailLens(this,state,lat*rad);distance=lens.distance;focal=height/(2*Math.tan(lens.fov*Math.PI/360));
          function offsetAngle(pixels, vertical) {
            if (Math.abs(pixels) < 1) return 0;
            var lo = -Math.PI / 2 + .001, hi = Math.PI / 2 - .001;
            for (var n = 0; n < 36; n++) {
              var mid = (lo + hi) / 2, denom = Math.max(.0001, distance - Math.cos(mid));
              var projected = focal * Math.sin(mid) / denom * (vertical ? -1 : 1);
              if ((projected < pixels) === !vertical) lo = mid; else hi = mid;
            }
            return (lo + hi) / 2;
          }
          var deltaLon = offsetAngle(targetX - width / 2, false) / rad;
          var deltaLat = offsetAngle(targetY - height / 2, true) / rad;
          var viewLon = lon - deltaLon, viewLat = Math.max(-78, Math.min(78, lat - deltaLat));
          this._zoom = state;
          this._rotY = -Math.PI / 2 - viewLon * rad;
          this._rotX = viewLat * rad;
          if (this._group) { this._group.rotation.x = this._rotX; this._group.rotation.y = this._rotY; if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true); }
          if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
          this._syncUrl(true);
          return true;
        } catch (_eZoomPoint) { return false; }
      },
      setViewLatLng: function (lat, lng, z, writeUrl) {
        try {
          lat = Number(lat);
          lng = Number(lng);
          z = Number(z);
          if (isFinite(lng)) this._rotY = -Math.PI / 2 + (-lng * Math.PI) / 180;
          if (isFinite(lat)) this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          if (isFinite(z)) this._zoom = urlZoomToCamera(z);
          if (writeUrl !== false) this._syncUrl(true);
        } catch (_e) {}
      },
      _openFeaturePopup: function (feature, opts) {
        try {
          opts = opts || {};
          if (!feature) return false;
          var c = this._featureCenter(feature);
          var lon = Number(c.lon) || 0;
          var lat = Number(c.lat) || 0;
          this._rotY = -Math.PI / 2 - (lon * Math.PI) / 180;
          this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          try {
            if (this._group) {
              this._group.rotation.x = this._rotX;
              this._group.rotation.y = this._rotY;
              if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
            }
            if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
          } catch (_eRot) {}
          this._syncUrl(false);
          var rect = this._container ? this._container.getBoundingClientRect() : null;
          var x = rect ? rect.left + rect.width / 2 : (window.innerWidth || 800) / 2;
          var y = rect ? rect.top + rect.height / 2 - 50 : (window.innerHeight || 600) / 2 - 50;
          this._showPopup(feature, x, y, lon, lat);
          return true;
        } catch (_e) {}
        return false;
      },
      _openIconPopupForFeature: function (feature, centerForNavigation, clickPosition) {
        try {
          if (!feature || !this._iconMode) return false;
          var p = feature.properties || {};
          var pid =
            window.rmCountriesNavData && window.rmCountriesNavData.pickId ? window.rmCountriesNavData.pickId(p) : "";
          var item = null;
          for (var i = 0; i < (this._iconLabels || []).length; i++) {
            var it = this._iconLabels[i];
            var ip = it && it.properties ? it.properties : null;
            var iid =
              window.rmCountriesNavData && window.rmCountriesNavData.pickId ? window.rmCountriesNavData.pickId(ip) : "";
            if (iid && pid && String(iid) === String(pid)) {
              item = it;
              break;
            }
          }
          if (!item && window.rmEarthFlagFill?.on(this._iconMode) && feature.geometry?.type==="Point") {
            item={properties:p,mode:this._iconMode,id:String((this._iconMode==="coats"?p.s_coats||p.coat:p.s_flags||p.flag)||p.code2||"").toLowerCase(),lon:Number(feature.geometry.coordinates[0]),lat:Number(feature.geometry.coordinates[1])};
          }
          if (!item) return false;
          // A filled country click selects the area without moving the camera.
          if(window.rmEarthFlagFill?.on(this._iconMode)&&!centerForNavigation){
            delete item.__rmStoredView;item.__rmGeoLon=Number(item.lon);item.__rmGeoLat=Number(item.lat);
            var clickRect=this._container.getBoundingClientRect();
            this._showIconPopup(item,clickPosition?clickPosition.x:clickRect.left+clickRect.width/2,clickPosition?clickPosition.y:clickRect.top+clickRect.height/2);
            return true;
          }
          var slug = "";
          try {
            if (typeof window.rmSlugForFeature === "function")
              slug = String(window.rmSlugForFeature("countries", p) || "");
          } catch (_eSlugStored) {}
          if (!slug) slug = slugifyGlobe(p.slug || p.id || p.s_id || p.name || "");
          var stored=!centerForNavigation&&slug?window.RMMapState.loadDetail("rm_globe_view:countries:"+slugifyGlobe(slug)):null;
          if (stored && isFinite(Number(stored.lat)) && isFinite(Number(stored.lng))) {
            try {
              item.__rmStoredView = stored;
            } catch (_eStoredViewItem) {}
            this._rotX = Math.max(-1.35, Math.min(1.35, (Number(stored.lat) * Math.PI) / 180));
            this._rotY = -Math.PI / 2 + (-Number(stored.lng) * Math.PI) / 180;
            if (isFinite(Number(stored.z))) this._zoom = urlZoomToCamera(Number(stored.z));
            try {
              item.__rmGeoLon = isFinite(Number(stored.geoLon)) ? Number(stored.geoLon) : Number(item.lon || 0);
              item.__rmGeoLat = isFinite(Number(stored.geoLat)) ? Number(stored.geoLat) : Number(item.lat || 0);
            } catch (_eStoredGeo) {}
            var storedRect = this._container ? this._container.getBoundingClientRect() : null;
            var anchorX = isFinite(Number(stored.anchorX)) ? Math.max(0, Math.min(1, Number(stored.anchorX))) : 0.5;
            var anchorY = isFinite(Number(stored.anchorY)) ? Math.max(0, Math.min(1, Number(stored.anchorY))) : 0.5;
            var storedX = storedRect ? storedRect.left + storedRect.width * anchorX : (window.innerWidth || 800) / 2;
            var storedY = storedRect ? storedRect.top + storedRect.height * anchorY : (window.innerHeight || 600) / 2;
            this._showIconPopup(item, storedX, storedY);
            this._rotX = Math.max(-1.35, Math.min(1.35, (Number(stored.lat) * Math.PI) / 180));
            this._rotY = -Math.PI / 2 + (-Number(stored.lng) * Math.PI) / 180;
            if (isFinite(Number(stored.z))) this._zoom = urlZoomToCamera(Number(stored.z));
            return true;
          }
          if(centerForNavigation)delete item.__rmStoredView;
          var center = centerForNavigation ? {lon:item.lon,lat:item.lat} : this._featureCenter ? this._featureCenter(feature) : null;
          var lon = center && isFinite(Number(center.lon)) ? Number(center.lon) : Number(item.lon || 0);
          var lat = center && isFinite(Number(center.lat)) ? Number(center.lat) : Number(item.lat || 0);
          try {
            item.__rmGeoLon = lon;
            item.__rmGeoLat = lat;
          } catch (_eGeoItem) {}
          this._rotY = -Math.PI / 2 - (lon * Math.PI) / 180;
          this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          try {
            if (this._group) {
              this._group.rotation.x = this._rotX;
              this._group.rotation.y = this._rotY;
              if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
            }
            if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
          } catch (_eRot) {}
          this._syncUrl(false);
          var rect = this._container ? this._container.getBoundingClientRect() : null;
          var x = rect ? rect.left + rect.width / 2 : (window.innerWidth || 800) / 2;
          var y = rect ? rect.top + rect.height / 2 - 50 : (window.innerHeight || 600) / 2 - 50;
          this._showIconPopup(item, x, y);
          return true;
        } catch (_e) {}
        return false;
      },
      _positionPopup: function (pop, x, y) {
        try {
          if (!pop || !this._container) return;
          var rect = this._container.getBoundingClientRect();
          var isIconPopup=!!pop.querySelector('.pop-wrap[data-rm-type="flag"],.pop-wrap[data-rm-type="coat"]');
          var layout=window.rmCompactPopupCardLayout&&window.rmCompactPopupCardLayout(this._container,pop,{width:isIconPopup?255:340});
          if(layout){
            if(!pop.__rmEarthCompactObserver&&typeof ResizeObserver==='function'){
              var self=this;
              pop.__rmEarthCompactObserver=new ResizeObserver(function(){
                if(self._popup===pop&&pop.isConnected)requestAnimationFrame(function(){if(self._popup===pop)self._positionPopup(pop,x,y);});
              });
              pop.__rmEarthCompactObserver.observe(pop);
            }
            return;
          }
          ['bottom','transform','max-height','overflow-y'].forEach(function(key){pop.style.removeProperty(key);});
          var margin = 12;
          pop.style.left = Math.round(x) + "px";
          pop.style.top = Math.round(y) + "px";
          pop.style.setProperty("--rm-pop-tip-x", "50%");
          var w = Math.min(pop.querySelector('.pop-wrap[data-rm-type="flag"],.pop-wrap[data-rm-type="coat"]') ? 255 : 340, rect.width - 28);
          var minAnchorY = margin + pop.offsetHeight + 18;
          /* On narrow screens the globe has no Leaflet auto-pan. Keep its popup at the
   same usable vertical clearance as the Mercator popup instead of allowing
   the transformed panel to start above the viewport. */
          if (rect.width <= 700) minAnchorY = Math.max(minAnchorY, pop.offsetHeight + 178);
          if (rect.width <= 700 && y < minAnchorY) {
            y = minAnchorY;
          }
          var left = x - w / 2;
          var clampedLeft = Math.max(margin, Math.min(rect.width - w - margin, left));
          var center = clampedLeft + w / 2;
          var tipX = Math.max(18, Math.min(w - 18, x - clampedLeft));
          pop.style.left = Math.round(center) + "px";
          pop.style.top = Math.round(y) + "px";
          pop.style.setProperty("--rm-pop-tip-x", Math.round(tipX) + "px");
        } catch (_e) {}
      },
      _showIconPopup: function (item, clientX, clientY) {
        try {
          window.rmEarthSatellites?.close();
          this._closePopup();
          try {
            if (window.rmEarthPointSelection && item && item.el)
              window.rmEarthPointSelection.select(item.el, item.mode === "coats" ? "coat" : "flag");
          } catch (_eSelection) {}
          this._setHoverFeature(null);
          this._popupGlobeAnchor = {
            lat: Number(item && item.__rmGeoLat != null ? item.__rmGeoLat : item && item.lat),
            lng: Number(item && item.__rmGeoLon != null ? item.__rmGeoLon : item && item.lon),
          };
          var p = item && item.properties ? item.properties : {};
          var mode = item && item.mode === "coats" ? "coats" : "flags";
          this.__rmFlagFillSelected=mode==="flags"||window.rmEarthFlagFill?.on(mode)?(window.rmEarthFlagFill?.countryFeature(p)||null):null;
          this.__rmGlobeTilesDirty=true;
          var type = mode === "coats" ? "coat" : "flag";
          var q = Object.assign({}, p, {
            type: type,
            img: item && item.id ? "markers/" + mode + "/" + item.id + ".svg" : "",
            __rm_nav: "countries",
          });
          var html = "";
          try {
            html = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>";
          } catch (_eHtml) {
            html = "<b>" + String(q.name || "") + "</b>";
          }
          var rect = this._container.getBoundingClientRect();
          var self=this;
          var pop=window.rmCreateDetailPopup(this,html,function(){self._closePopupAndUrl();},'',"rm-countries-globe-popup").root;
          try {
            if (typeof window.rmSetSpaceFeatureTitle === "function") window.rmSetSpaceFeatureTitle("earth", q.name || q.title || q.tname || "");
          } catch (_eTitle) {}
          this._positionPopup(pop, clientX - rect.left, clientY - rect.top);
          try {
            if (window.rmUiOnPopupOpen) window.rmUiOnPopupOpen(pop);
          } catch (_eUi) {}
          var slug = "";
          try {
            if (typeof window.rmSlugForFeature === "function")
              slug = String(window.rmSlugForFeature("countries", p) || "");
          } catch (_eSlug0) {}
          if (!slug) slug = slugifyGlobe(p.slug || p.id || p.s_id || p.name || "");
          if (slug) {
            try {
              var c = {
                lon: isFinite(Number(item && item.__rmGeoLon))
                  ? Number(item.__rmGeoLon)
                  : Number(item && item.lon) || 0,
                lat: isFinite(Number(item && item.__rmGeoLat))
                  ? Number(item.__rmGeoLat)
                  : Number(item && item.lat) || 0,
              };
              var savedView = item && item.__rmStoredView ? item.__rmStoredView : null;
              var viewLng =
                savedView && isFinite(Number(savedView.lng)) ? Number(savedView.lng) : (-this._rotY * 180) / Math.PI - 90;
              while (viewLng > 180) viewLng -= 360;
              while (viewLng < -180) viewLng += 360;
              var viewLat =
                savedView && isFinite(Number(savedView.lat))
                  ? Number(savedView.lat)
                  : Math.max(-78, Math.min(78, (this._rotX * 180) / Math.PI));
              var anchorX =
                savedView && isFinite(Number(savedView.anchorX))
                  ? Number(savedView.anchorX)
                  : rect && rect.width
                    ? (Number(clientX) - rect.left) / rect.width
                    : 0.5;
              var anchorY =
                savedView && isFinite(Number(savedView.anchorY))
                  ? Number(savedView.anchorY)
                  : rect && rect.height
                    ? (Number(clientY) - rect.top) / rect.height
                    : 0.5;
              window.RMMapState.saveDetail(
                "rm_globe_view:countries:" + slugifyGlobe(slug),{
                  lat: viewLat,
                  lng: viewLng,
                  z: savedView && isFinite(Number(savedView.z)) ? Number(savedView.z) : rmEarthGlobeSavedZoom(this._zoom),
                  anchorX: Math.max(0, Math.min(1, anchorX)),
                  anchorY: Math.max(0, Math.min(1, anchorY)),
                  geoLon: c.lon,
                  geoLat: c.lat,
                  t: Date.now(),
                });
              var sp = new URLSearchParams(location.search || "");
              var fillView=window.rmEarthFlagFill?.on(mode);
              sp.set("lng", String(Math.round((fillView?viewLng:c.lon) * 100000) / 100000));
              sp.set("lat", String(Math.round((fillView?viewLat:c.lat) * 100000) / 100000));
              if(fillView)sp.set("z",String(cameraToUrlZoom(this._zoom)));
              var ids = String(sp.get("v") || "1")
                .split("-")
                .filter(Boolean);
              if (ids.indexOf("1") === -1) ids.unshift("1");
              ids = ids.filter(function (id) {
                return id !== "2" && id !== "5" && id !== "6";
              });
              ids.push(mode === "coats" ? "6" : "5");
              sp.set("v", ids.join("-"));
              window.RMRouteIdentity.writeDetail("earth",slug,sp);
            } catch (_eUrl) {}
          }
        } catch (_e) {}
      },
      _capitalSlug: function (properties) {
        try {
          var p = properties || {};
          return slugifyGlobe(p.name || p.slug || p.id || p.s_id || p.title || "");
        } catch (_e) {}
        return "";
      },
      _findCapitalBySlug: function (slug) {
        try {
          slug = slugifyGlobe(slug);
          if (!slug || typeof json_cities === "undefined" || !json_cities) return null;
          var features = json_cities.features || [];
          for (var i = 0; i < features.length; i++) {
            var feature = features[i] || {};
            if (this._capitalSlug(feature.properties || {}) === slug) return feature;
          }
        } catch (_e) {}
        return null;
      },
      _openCapitalPopupForFeature: function (feature, restoreStoredView) {
        try {
          if (!feature || !this._capitalsVisible) return false;
          var p = feature.properties || {};
          var geom = feature.geometry || {};
          var coords = geom.coordinates || [];
          var lon = Number(coords[0]);
          var lat = Number(coords[1]);
          if (!isFinite(lon) || !isFinite(lat)) return false;
          var slug = this._capitalSlug(p);
          var item = { feature: feature, properties: p, lon: lon, lat: lat };
          try {
            for (var ci = 0; ci < (this._capitalLabels || []).length; ci++) {
              var candidate = this._capitalLabels[ci];
              if (candidate && this._capitalSlug(candidate.properties || {}) === slug) { item = candidate; break; }
            }
          } catch (_eCapitalItem) {}
          var stored=restoreStoredView&&slug?window.RMMapState.loadDetail("rm_globe_capital_view:"+slug):null;
          var rect = this._container ? this._container.getBoundingClientRect() : null;
          var x = rect ? rect.left + rect.width / 2 : (window.innerWidth || 800) / 2;
          var y = rect ? rect.top + rect.height / 2 - 50 : (window.innerHeight || 600) / 2 - 50;
          if (stored && isFinite(Number(stored.lat)) && isFinite(Number(stored.lng))) {
            item.__rmStoredView = stored;
            this._rotX = Math.max(-1.35, Math.min(1.35, (Number(stored.lat) * Math.PI) / 180));
            this._rotY = -Math.PI / 2 + (-Number(stored.lng) * Math.PI) / 180;
            if (isFinite(Number(stored.z))) this._zoom = urlZoomToCamera(Number(stored.z));
            var anchorX = isFinite(Number(stored.anchorX)) ? Math.max(0, Math.min(1, Number(stored.anchorX))) : 0.5;
            var anchorY = isFinite(Number(stored.anchorY)) ? Math.max(0, Math.min(1, Number(stored.anchorY))) : 0.5;
            if (rect) {
              x = rect.left + rect.width * anchorX;
              y = rect.top + rect.height * anchorY;
            }
          } else {
            this._rotY = -Math.PI / 2 - (lon * Math.PI) / 180;
            this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          }
          try {
            if (this._group) {
              this._group.rotation.x = this._rotX;
              this._group.rotation.y = this._rotY;
              if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
            }
            if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
          } catch (_eRotCapital) {}
          this._showCapitalPopup(item, x, y);
          if (stored && isFinite(Number(stored.lat)) && isFinite(Number(stored.lng))) {
            this._rotX = Math.max(-1.35, Math.min(1.35, (Number(stored.lat) * Math.PI) / 180));
            this._rotY = -Math.PI / 2 + (-Number(stored.lng) * Math.PI) / 180;
            if (isFinite(Number(stored.z))) this._zoom = urlZoomToCamera(Number(stored.z));
          }
          return true;
        } catch (_e) {}
        return false;
      },
      _showCapitalPopup: function (item, clientX, clientY) {
        try {
          window.rmEarthSatellites?.close();
          this._closePopup();
          this._activeCapitalItem=item;
          if(item&&item.el)window.rmEarthCapitalSelection(item.el,true);
          try {
            if (window.rmEarthPointSelection && item && item.el)
              window.rmEarthPointSelection.select(item.el, "capital");
          } catch (_eSelection) {}
          this._popupGlobeAnchor = {
            lat: Number(item && item.lat),
            lng: Number(item && item.lon),
          };
          this._setHoverFeature(null);
          this._setSelectedFeature(null);
          var p = item && item.properties ? item.properties : {};
          var q = Object.assign({}, p, { type: "capital" });
          try {
            q.__rm_nav = "countries";
          } catch (_eN) {}
          var html = "";
          try {
            html = window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>";
          } catch (_eHtml) {
            html = "<b>" + String(q.name || "") + "</b>";
          }
          var rect = this._container.getBoundingClientRect();
          var self=this;
          var pop=window.rmCreateDetailPopup(this,html,function(){self._closePopupAndUrl();},'',"rm-countries-globe-popup rm-countries-globe-capital-popup").root;
          try {
            if (typeof window.rmSetSpaceFeatureTitle === "function") window.rmSetSpaceFeatureTitle("earth", q.name || q.title || q.tname || "");
          } catch (_eTitle) {}
          this._positionPopup(pop, clientX - rect.left, clientY - rect.top);
          try {
            if (window.rmUiOnPopupOpen) window.rmUiOnPopupOpen(pop);
          } catch (_eUi) {}
          var slug = this._capitalSlug(p);
          if (slug) {
            try {
              var savedView = item && item.__rmStoredView ? item.__rmStoredView : null;
              var viewLng =
                savedView && isFinite(Number(savedView.lng)) ? Number(savedView.lng) : (-this._rotY * 180) / Math.PI - 90;
              while (viewLng > 180) viewLng -= 360;
              while (viewLng < -180) viewLng += 360;
              var viewLat =
                savedView && isFinite(Number(savedView.lat))
                  ? Number(savedView.lat)
                  : Math.max(-78, Math.min(78, (this._rotX * 180) / Math.PI));
              var anchorX =
                savedView && isFinite(Number(savedView.anchorX))
                  ? Number(savedView.anchorX)
                  : rect.width
                    ? (Number(clientX) - rect.left) / rect.width
                    : 0.5;
              var anchorY =
                savedView && isFinite(Number(savedView.anchorY))
                  ? Number(savedView.anchorY)
                  : rect.height
                    ? (Number(clientY) - rect.top) / rect.height
                    : 0.5;
              window.RMMapState.saveDetail(
                "rm_globe_capital_view:" + slug,{
                  lat: viewLat,
                  lng: viewLng,
                  z: savedView && isFinite(Number(savedView.z)) ? Number(savedView.z) : rmEarthGlobeSavedZoom(this._zoom),
                  anchorX: Math.max(0, Math.min(1, anchorX)),
                  anchorY: Math.max(0, Math.min(1, anchorY)),
                  t: Date.now(),
                });
              var sp = new URLSearchParams(location.search || "");
              sp.set("lng", String(Math.round(Number(item.lon) * 100000) / 100000));
              sp.set("lat", String(Math.round(Number(item.lat) * 100000) / 100000));
              var ids = String(sp.get("v") || "1")
                .split("-")
                .filter(Boolean);
              if (ids.indexOf("1") === -1) ids.unshift("1");
              ids = ids.filter(function (id) {
                return id !== "2" && id !== "3" && id !== "4" && id !== "5" && id !== "6";
              });
              ids.push("4");
              sp.set("v", ids.join("-"));
              window.RMRouteIdentity.writeDetail("earth",slug,sp);
            } catch (_eUrl) {}
          }
        } catch (_e) {}
      },
      collectNavItems: function (kind) {
        var out = [];
        try {
          var features = (this._sourceData && this._sourceData.features) || [];
          for (var i = 0; i < features.length; i++) {
            var pp = features[i] && features[i].properties ? features[i].properties : null;
            if (this._isEez && /^\s*(?:overlapping\s+claim|joint\s+regime)\b/i.test(String((pp && pp.name) || ""))) continue;
            var pid =
              window.rmCountriesNavData && window.rmCountriesNavData.pickId ? window.rmCountriesNavData.pickId(pp) : "";
            if (!pid) continue;
            out.push({
              id: pid,
              properties: pp,
              name:
                window.rmCountriesNavData && window.rmCountriesNavData.pickName
                  ? window.rmCountriesNavData.pickName(pp)
                  : String((pp && pp.name) || ""),
              title:
                window.rmCountriesNavData && window.rmCountriesNavData.pickName
                  ? window.rmCountriesNavData.pickName(pp)
                  : String((pp && pp.name) || ""),
              desc:
                window.rmCountriesNavData && window.rmCountriesNavData.pickDesc
                  ? window.rmCountriesNavData.pickDesc(pp)
                  : "",
              src:
                window.rmCountriesNavData && window.rmCountriesNavData.itemSrc
                  ? window.rmCountriesNavData.itemSrc(pp, kind)
                  : "",
            });
          }
          out.sort(function (a, b) {
            var an = String(a && a.name != null ? a.name : "").toLowerCase();
            var bn = String(b && b.name != null ? b.name : "").toLowerCase();
            if (an < bn) return -1;
            if (an > bn) return 1;
            var ai = String(a && a.id != null ? a.id : "");
            var bi = String(b && b.id != null ? b.id : "");
            return ai < bi ? -1 : ai > bi ? 1 : 0;
          });
        } catch (_e) {}
        return out;
      },
      findFeatureById: function (id) {
        try {
          id = String(id == null ? "" : id).trim();
          if (!id) return null;
          var features = (this._sourceData && this._sourceData.features) || [];
          for (var i = 0; i < features.length; i++) {
            var pp = features[i] && features[i].properties ? features[i].properties : null;
            var pid =
              window.rmCountriesNavData && window.rmCountriesNavData.pickId ? window.rmCountriesNavData.pickId(pp) : "";
            if (pid && String(pid) === id) return features[i];
          }
        } catch (_e) {}
        return null;
      },
      findFeatureBySlug: function (slug, routeKey) {
        try {
          slug = slugifyGlobe(slug);
          if (!slug) return null;
          routeKey = routeKey || (this._isEez ? "eez" : "countries");
          var features = (this._sourceData && this._sourceData.features) || [];
          for (var i = 0; i < features.length; i++) {
            var pp = features[i] && features[i].properties ? features[i].properties : null;
            var s = "";
            try {
              if (window.rmSlugForFeature) s = String(window.rmSlugForFeature(routeKey, pp) || "");
            } catch (_eS0) {}
            if (!s) s = slugifyGlobe(pp && (pp.slug || pp.id || pp.s_id || pp.name || pp.title));
            if (slugifyGlobe(s) === slug) return features[i];
          }
        } catch (_e) {}
        return null;
      },
      openFeaturePopupById: function (id) {
        var f = this.findFeatureById(id);
        if (this._iconMode && this._openIconPopupForFeature(f)) return true;
        return this._openFeaturePopup(f);
      },
      openFeaturePopupBySlug: function (slug, routeKey) {
        var f = this.findFeatureBySlug(slug, routeKey);
        if (this._iconMode && this._openIconPopupForFeature(f)) return true;
        return this._openFeaturePopup(f, {});
      },
      // URL view is authoritative for a deep link, never a saved click or polygon centroid.
      openAreaRouteAtView: function (slug, routeKey, view) {
        try {
          if (!this._container || !this._container.isConnected || !this._camera || !view ||
              view.lat == null || view.lng == null || view.z == null ||
              ![view.lat, view.lng, view.z].every(function(n){return isFinite(Number(n));})) return false;
          var feature = this.findFeatureBySlug(slug, routeKey);
          if (!feature) return false;
          this.setViewLatLng(view.lat, view.lng, view.z, false);
          if (this._group) {
            this._group.rotation.x = this._rotX;
            this._group.rotation.y = this._rotY;
            this._group.updateMatrixWorld(true);
          }
          this._camera.position.z = this._zoom;
          this._camera.updateMatrixWorld(true);
          if (!this._popup || !this._popup.isConnected || this._selectedFeature !== feature) {
            var rect = this._container.getBoundingClientRect();
            this._showPopup(feature, rect.left + rect.width / 2, rect.top + rect.height / 2,
              Number(view.lng), Number(view.lat), true);
          }
          this._syncUrl(true);
          this.__rmGlobeTilesDirty = true;
          return !!(this._popup && this._popup.isConnected && this._selectedFeature === feature);
        } catch (_eRouteView) { return false; }
      },
      openFeaturePopupBySlugAtView: function (slug, routeKey, latlng) {
        try {
          var f = this.findFeatureBySlug(slug, routeKey);
          if (!f) return false;
          if (this._iconMode && this._openIconPopupForFeature(f)) return true;
          var stored=window.RMMapState.loadDetail("rm_globe_view:"+(routeKey||(this._isEez?"eez":"countries"))+":"+slugifyGlobe(slug));
          if (!stored || stored.lat == null || stored.lng == null) return false;
          var storedLat = Number(stored.lat);
          var storedLng = Number(stored.lng);
          var storedZ = Number(stored.z);
          if (!isFinite(storedLat) || !isFinite(storedLng)) return false;
          this._rotX = Math.max(-1.35, Math.min(1.35, (storedLat * Math.PI) / 180));
          this._rotY = -Math.PI / 2 + (-storedLng * Math.PI) / 180;
          if (isFinite(storedZ)) this._zoom = urlZoomToCamera(storedZ);
          var rect = this._container ? this._container.getBoundingClientRect() : null;
          var anchorX = Number(stored.anchorX);
          var anchorY = Number(stored.anchorY);
          if (!isFinite(anchorX)) anchorX = 0.5;
          if (!isFinite(anchorY)) anchorY = 0.5;
          anchorX = Math.max(0, Math.min(1, anchorX));
          anchorY = Math.max(0, Math.min(1, anchorY));
          var x = rect ? rect.left + rect.width * anchorX : (window.innerWidth || 800) / 2;
          var y = rect ? rect.top + rect.height * anchorY : (window.innerHeight || 600) / 2;
          var featureCenter = this._featureCenter ? this._featureCenter(f) : null;
          var anchorLng = isFinite(Number(stored.geoLon))
            ? Number(stored.geoLon)
            : featureCenter && isFinite(Number(featureCenter.lon))
              ? Number(featureCenter.lon)
              : storedLng;
          var anchorLat = isFinite(Number(stored.geoLat))
            ? Number(stored.geoLat)
            : featureCenter && isFinite(Number(featureCenter.lat))
              ? Number(featureCenter.lat)
              : storedLat;
          this._showPopup(f, x, y, anchorLng, anchorLat);
          return true;
        } catch (_eAtView) {}
        return false;
      },
      _closePopup: function (clearSelected) {
        if(this.__rmFlagFillSelected){this.__rmFlagFillSelected=null;this.__rmGlobeTilesDirty=true;}
        if(this._activeCapitalItem){window.rmEarthCapitalSelection(this._activeCapitalItem.el,false);this._activeCapitalItem=null;}
        window.rmRemoveDetailPopup(this);
        this._popupGlobeAnchor = null;
        this.__rmLabelFrameState=null;this.__rmGlobeTilesDirty=true;
        if (this._camera && this._camera.clearViewOffset) this._camera.clearViewOffset();
        try {
          if (window.rmEarthPointSelection) window.rmEarthPointSelection.clear();
        } catch (_ePointSelection) {}
        if (clearSelected !== false) this._setSelectedFeature(null);
      },
      _closePopupAndUrl: function () {
        if(window.rmEarthThematicPopupClose?.(this))return;
        try {
          this._closePopup();
        } catch (_eClose) {}
        try {
          window.RMRouteIdentity.writeDetail("earth","",null,{close:true});
          try {
            if (typeof rmSetTitleLayer === "function") rmSetTitleLayer(this._isEez ? "Territories" : "Countries");
          } catch (_eTitle) {}
        } catch (_eUrl) {}
      },
      _makeLabels: function () {
        var out = [];
        try {
          if (!this._labelLayer || typeof json_flags === "undefined" || !json_flags) return out;
          var features = json_flags.features || [];
          var self = this;
          for (var i = 0; i < features.length; i++) {
            var feature = features[i] || {};
            var p = feature.properties || {};
            var geom = feature.geometry || {};
            var coords = geom.coordinates || [];
            var lon = Number(coords[0]);
            var lat = Number(coords[1]);
            if (!p.tname || !isFinite(lon) || !isFinite(lat)) continue;
            var el = window.rmCreateMapTooltip(this._labelLayer,p.tname,"rm-countries-globe-label");
            var countryFeature = this._isEez ? null : rmCountryFeatureFromProps(p);
            if (countryFeature) {
              RMCore.DomUtil.addClass(el, "rm-country-label-clickable");
              (function (labelFeature, labelEl, labelLon, labelLat) {
                labelEl.addEventListener(
                  "pointerdown",
                  function (ev) {
                    try {
                      ev.stopPropagation();
                    } catch (_e1) {}
                  },
                  true,
                );
                labelEl.addEventListener(
                  "click",
                  function (ev) {
                    try {
                      ev.preventDefault();
                      ev.stopPropagation();
                    } catch (_e2) {}
                    if((window.rmEarthThematicActive?.()))return;
                    try {
                      var rect = self._container ? self._container.getBoundingClientRect() : null;
                      var x =
                        ev && isFinite(ev.clientX)
                          ? ev.clientX
                          : rect
                            ? rect.left + rect.width / 2
                            : (window.innerWidth || 800) / 2;
                      var y =
                        ev && isFinite(ev.clientY)
                          ? ev.clientY
                          : rect
                            ? rect.top + rect.height / 2
                            : (window.innerHeight || 600) / 2;
                      self._showPopup(labelFeature, x, y, labelLon, labelLat);
                    } catch (_e3) {}
                  },
                  true,
                );
              })(countryFeature, el, lon, lat);
            }
            out.push({
              el: el,
              lon: lon,
              lat: lat,
              pri: String(p.priorita || "d"),
              feature: countryFeature,
              name: String(p.name || ""),
            });
          }
        } catch (_e) {}
        return out;
      },
      _makeCapitalLabels: function (startIndex, batchSize) {
        var out = [];
        try {
          if (!this._labelLayer || typeof json_cities === "undefined" || !json_cities) return out;
          var features = json_cities.features || [];
          var self = this;
          var start = Math.max(0, Number(startIndex) || 0);
          var end = batchSize > 0 ? Math.min(features.length, start + batchSize) : features.length;
          for (var i = start; i < end; i++) {
            var feature = features[i] || {};
            var p = feature.properties || {};
            var geom = feature.geometry || {};
            var coords = geom.coordinates || [];
            var lon = Number(coords[0]);
            var lat = Number(coords[1]);
            var name = String(p.name || "").trim();
            if (!name || !isFinite(lon) || !isFinite(lat)) continue;
            var el = RMCore.DomUtil.create("div", "rm-countries-globe-capital rm-capital-vector", this._labelLayer);
            var symbol=window.rmEarthCapitalSymbol(32);
            symbol.style.position="absolute";symbol.style.left="0";symbol.style.top="0";
            el.appendChild(symbol);
            var nameEl = RMCore.DomUtil.create("span", "rm-countries-globe-capital-name", el);
            nameEl.textContent = name;
            nameEl.style.setProperty("visibility","hidden","important");
            el.style.display = "none";
            var item = {
              el: el,
              labelEl: nameEl,
              lon: lon,
              lat: lat,
              feature: feature,
              properties: p,
            };
            (function (capitalItem) {
              el.addEventListener(
                "pointerdown",
                function (ev) {
                  try {
                    ev.stopPropagation();
                  } catch (_e1) {}
                },
                true,
              );
              el.addEventListener(
                "click",
                function (ev) {
                  try {
                    ev.preventDefault();
                    ev.stopPropagation();
                  } catch (_e2) {}
                  try {
                    if ((window.innerWidth || 0) <= 700) {
                      self._openCapitalPopupForFeature(capitalItem.feature);
                    } else {
                      self._showCapitalPopup(capitalItem, ev.clientX, ev.clientY);
                    }
                  } catch (_e3) {}
                },
                true,
              );
            })(item);
            // Keep the exact item used by the click handler, not a shallow copy.
            out.push(item);
          }
        } catch (_e) {}
        return out;
      },
      _ensureCapitalLabels: function () {
        try {
          if (this._capitalLabelsBuilt || this._capitalLabelBuild) return;
          if (typeof json_cities === "undefined" || !json_cities || !json_cities.features) return;
          var features = json_cities.features;
          if (!features.length) return;
          var self = this;
          var cursor = 0;
          this._capitalLabelBuild = true;
          if (!this._capitalLabels) this._capitalLabels = [];
          function buildBatch() {
            try {
              if (!self._container || !self._labelLayer) {
                self._capitalLabelBuild = false;
                return;
              }
              var created = self._makeCapitalLabels(cursor, 24);
              for (var i = 0; i < created.length; i++) self._capitalLabels.push(created[i]);
              cursor += 24;
              if (self._capitalsVisible) self._updateCapitalLabels();
              if (cursor < features.length) requestAnimationFrame(buildBatch);
              else {
                self._capitalLabelBuild = false;
                self._capitalLabelsBuilt = true;
              }
            } catch (_eBatch) {
              self._capitalLabelBuild = false;
            }
          }
          requestAnimationFrame(buildBatch);
        } catch (_e) {}
      },
      setEmptyBaseVisible: function (on) {
        try {
          var wasEmptyBaseVisible = !!this._emptyBaseVisible;
          if (this._isEez) return;
          this._emptyBaseVisible = !!on;
          if (this._emptyBaseVisible && !wasEmptyBaseVisible) {
            try {
              this._setHoverFeature(null);
            } catch (_eHover) {}
            try {
              this._closePopup();
            } catch (_ePopup) {}
            try {
              if (this._tooltip) this._tooltip.style.display = "none";
            } catch (_eTip) {}
            try {
              if (this._container) this._container.style.cursor = "";
            } catch (_eCursor) {}
          }
          if (this._frontGlobeMaterial) {
            this._frontGlobeMaterial.opacity = this._emptyBaseVisible ? 0 : this._globeFillOpacity();
            this._frontGlobeMaterial.needsUpdate = true;
          }
          if (this._backGlobeMaterial) {
            this._backGlobeMaterial.opacity = this._globeBackOpacity();
            this._backGlobeMaterial.needsUpdate = true;
          }
          if (this._blackCountriesMaterial) {
            /* The blank-base outline is a basemap, so keep it under Capitals, Flags, and Coats. */
            var showBlackCountries = !this._isEez && this._baseKey === "blank" && !this._countriesVisible;
            if (showBlackCountries) this._ensureBlackCountriesTexture();
            this._blackCountriesMaterial.opacity = showBlackCountries ? 1 : 0;
            this._blackCountriesMaterial.needsUpdate = true;
          }
          if (this._iconOpaqueMaterial) {
            this._iconOpaqueMaterial.opacity =
              0;
            this._iconOpaqueMaterial.needsUpdate = true;
          }
          if (this._baseGlobeMaterial && this._emptyBaseVisible && this._baseKey === "blank") {
            this._baseGlobeMaterial.color.setHex(0x000000);
            this._baseGlobeMaterial.needsUpdate = true;
          }
          this._updateLabels();
          this._render();
        } catch (_e) {}
      },
      setCapitalsVisible: function (on) {
        try {
          this._capitalsVisible = !!on;
          if (this._capitalsVisible) this._ensureCapitalLabels();
          var monochrome = !!this._capitalsVisible || !!this._iconMode;
          if (this._blackCountriesMaterial) {
            var showBlackCountries = !this._isEez && this._baseKey === "blank" && !this._countriesVisible;
            if (showBlackCountries) this._ensureBlackCountriesTexture();
            this._blackCountriesMaterial.opacity = showBlackCountries ? 1 : 0;
            this._blackCountriesMaterial.needsUpdate = true;
          }
          if (this._iconOpaqueMaterial) {
            this._iconOpaqueMaterial.opacity = 0;
            this._iconOpaqueMaterial.needsUpdate = true;
          }
          if (this._frontGlobeMaterial) {
            this._frontGlobeMaterial.opacity = this._emptyBaseVisible ? 0 : this._globeFillOpacity();
            this._frontGlobeMaterial.needsUpdate = true;
          }
          if (this._backGlobeMaterial) {
            this._backGlobeMaterial.opacity = this._globeBackOpacity();
            this._backGlobeMaterial.needsUpdate = true;
          }
          this._updateCapitalLabels();
        } catch (_e) {}
      },
      _clearIconLabels: function () {
        try {
          if (!this._iconLabels) this._iconLabels = [];
          for (var i = 0; i < this._iconLabels.length; i++) {
            var el = this._iconLabels[i] && this._iconLabels[i].el;
            try {
              if (el) el.style.display = "none";
            } catch (_e1) {}
          }
        } catch (_e) {}
        this._iconLabels = [];
      },
      _makeIconLabels: function (mode, startIndex, batchSize) {
        var out = [];
        try {
          if (!this._labelLayer) return out;
          mode = mode === "coats" ? "coats" : mode === "flags" ? "flags" : "";
          if (!mode) return out;
          var source =
            mode === "coats"
              ? typeof json_coats !== "undefined"
                ? json_coats
                : null
              : typeof json_flags !== "undefined"
                ? json_flags
                : null;
          var features = source && source.features ? source.features : [];
          var prop = mode === "coats" ? "s_coats" : "s_flags";
          var start = Math.max(0, Number(startIndex) || 0);
          var end = batchSize > 0 ? Math.min(features.length, start + batchSize) : features.length;
          for (var i = start; i < end; i++) {
            var feature = features[i] || {};
            var p = feature.properties || {};
            var geom = feature.geometry || {};
            var coords = geom.coordinates || [];
            var lon = Number(coords[0]);
            var lat = Number(coords[1]);
            var id = p[prop] != null ? String(p[prop]).toLowerCase() : "";
            if (!id || !isFinite(lon) || !isFinite(lat)) continue;
            var el = RMCore.DomUtil.create(
              "span",
              "rm-countries-globe-icon rm-countries-globe-" + (mode === "coats" ? "coat" : "flag"),
              this._labelLayer,
            );
            var img = document.createElement("img");
            // The picture is set when the icon first faces the viewer. Until
            // it is there, the name would show instead of it.
            img.onload = (function (name) { return function () { this.alt = name; }; })(String(p.name || ""));
            el.appendChild(img);
            el.style.display = "none";
            el.style.transform = "translate(-50%,-50%)";
            var item = { el: el, lon: lon, lat: lat, properties: p, mode: mode, id: id };
            var self = this;
            (function (iconItem) {
              el.addEventListener("pointerdown", function (ev) {
                try {
                  ev.stopPropagation();
                } catch (_e1) {}
              });
              el.addEventListener("click", function (ev) {
                try {
                  ev.preventDefault();
                  ev.stopPropagation();
                } catch (_e2) {}
                var rect = self._container ? self._container.getBoundingClientRect() : null;
                var x = rect ? rect.left + rect.width / 2 : ev.clientX;
                var y = rect ? rect.top + rect.height / 2 - 50 : ev.clientY;
                self._showIconPopup(iconItem, x, y);
              });
            })(item);
            out.push(item);
          }
        } catch (_e) {}
        return out;
      },
      _ensureIconLabels: function (mode) {
        try {
          mode = mode === "coats" ? "coats" : mode === "flags" ? "flags" : "";
          if (!mode || !this._iconLabelsByMode) return;
          var source =
            mode === "coats"
              ? typeof json_coats !== "undefined"
                ? json_coats
                : null
              : typeof json_flags !== "undefined"
                ? json_flags
                : null;
          var features = source && source.features ? source.features : [];
          var items = this._iconLabelsByMode[mode] || (this._iconLabelsByMode[mode] = []);
          this._iconLabels = items;
          if (!features.length || this._iconLabelsBuilt[mode] || this._iconLabelBuilds[mode]) return;
          this._iconLabelBuilds[mode] = true;
          var self = this;
          var cursor = 0;
          function buildBatch() {
            try {
              if (!self._container || !self._labelLayer) {
                self._iconLabelBuilds[mode] = false;
                return;
              }
              var created = self._makeIconLabels(mode, cursor, 24);
              for (var i = 0; i < created.length; i++) items.push(created[i]);
              cursor += 24;
              if (self._iconMode === mode) {
                self._iconLabels = items;
                self._updateIconLabels();
              }
              if (cursor < features.length) requestAnimationFrame(buildBatch);
              else {
                self._iconLabelBuilds[mode] = false;
                self._iconLabelsBuilt[mode] = true;
              }
            } catch (_eBatch) {
              self._iconLabelBuilds[mode] = false;
            }
          }
          requestAnimationFrame(buildBatch);
        } catch (_e) {}
      },
      setIconMode: function (mode) {
        try {
          mode = mode === "coats" ? "coats" : mode === "flags" ? "flags" : "";
          if (mode === this._iconMode) {
            if (mode) this._ensureIconLabels(mode);
            this._updateIconLabels();
            return;
          }
          this._iconMode = mode;
          this._clearIconLabels();
          var monochrome = !!mode || !!this._capitalsVisible;
          if (this._blackCountriesMaterial) {
            var showBlackCountries = !this._isEez && this._baseKey === "blank" && !this._countriesVisible;
            if (showBlackCountries) this._ensureBlackCountriesTexture();
            this._blackCountriesMaterial.opacity = showBlackCountries ? 1 : 0;
            this._blackCountriesMaterial.needsUpdate = true;
          }
          if (this._iconOpaqueMaterial) {
            this._iconOpaqueMaterial.opacity = 0;
            this._iconOpaqueMaterial.needsUpdate = true;
          }
          if (this._frontGlobeMaterial) {
            this._frontGlobeMaterial.opacity = this._emptyBaseVisible ? 0 : this._globeFillOpacity();
            this._frontGlobeMaterial.needsUpdate = true;
          }
          if (this._backGlobeMaterial) {
            this._backGlobeMaterial.opacity = this._globeBackOpacity();
            this._backGlobeMaterial.needsUpdate = true;
          }
          if (mode) {
            this._iconLabels = this._iconLabelsByMode[mode] || (this._iconLabelsByMode[mode] = []);
            this._ensureIconLabels(mode);
          }
          this._updateLabels();
          this._updateIconLabels();
        } catch (_e) {}
      },
      _wantLabel: function (pri, z, feature) {
        if (this._isEez) return z <= 2 ? pri === "a1" : z <= 3 ? pri === "a1" || pri === "a" : z <= 4 ? ["a1","a","b"].indexOf(pri) !== -1 : z <= 5 ? pri !== "d" : true;
        var minimum = ({a1:1,a:3,b:7,c:9,d:11})[pri] || 11;
        var area = Number(feature && feature.properties && feature.properties.area);
        if (area > 0 && area < 100) minimum = Math.max(minimum, 13);
        else if (area >= 100 && area < 1000) minimum = Math.max(minimum, 11);
        return z >= minimum;
      },
      _isGlobeLabelFront: function (v) {
        // Perspective visibility: a surface point is visible only when the
        // camera lies above its tangent plane, not merely in its hemisphere.
        var d=Number(this._camera && this._camera.position.z)||3.1;
        if(v && this.__rmRig){
          var m=this._camera.matrixWorld.elements;
          return m[12]*v.x+m[13]*v.y+m[14]*v.z > v.length()+1e-6;
        }
        return !!(v && d*v.z > v.lengthSq()+1e-6);
      },
      _equivalentFlatZoom: function (height) {
        // Compare actual Mercator pixels per radian at the globe view center.
        // Earth flat uses a 256px world at z0; globe URL zoom is unrelated.
        var d=Number(this._camera && this._camera.position.z)||3.1;
        var fov=Number(this._camera && this._camera.fov)||38;
        var focal=Math.max(1,height)/(2*Math.tan(fov*Math.PI/360));
        var latitudeScale=Math.max(.087,Math.abs(Math.cos(this._rotX||0)));
        var worldPixels=2*Math.PI*focal*latitudeScale/Math.max(.000001,d-1);
        return Math.max(0,Math.floor(Math.log2(worldPixels/256)+1e-8));
      },
      _labelVector: function (lon, lat) {
        var phi = ((Number(lon) + 180) * Math.PI) / 180;
        var theta = ((90 - Number(lat)) * Math.PI) / 180;
        var sinTheta = Math.sin(theta);
        return new THREE.Vector3(-Math.cos(phi) * sinTheta, Math.cos(theta), Math.sin(phi) * sinTheta);
      },
      _projectLatLngToGlobePoint: function (lat, lng) {
        try {
          if (!this._camera || !this._group || !this._renderer) return null;
          var rect = this._renderer.domElement.getBoundingClientRect();
          var w = Math.max(1, rect.width);
          var h = Math.max(1, rect.height);
          this._group.updateMatrixWorld(true);
          var v = this._labelVector(lng, lat);
          v.applyMatrix4(this._group.matrixWorld);
          if (v.z <= 0.025) return null;
          v.project(this._camera);
          if (!isFinite(v.x) || !isFinite(v.y) || v.x < -1.15 || v.x > 1.15 || v.y < -1.15 || v.y > 1.15) return null;
          return { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h };
        } catch (_e) {}
        return null;
      },
      _greatCircleMeasurePoints: function (points) {
        var out = [];
        try {
          points = points || [];
          for (var i = 0; i < points.length; i++) {
            var end = points[i] || {};
            if (i === 0) {
              out.push({ lat: Number(end.lat), lng: Number(end.lng) });
              continue;
            }
            var start = points[i - 1] || {};
            var lat1 = (Number(start.lat) * Math.PI) / 180;
            var lon1 = (Number(start.lng) * Math.PI) / 180;
            var lat2 = (Number(end.lat) * Math.PI) / 180;
            var lon2 = (Number(end.lng) * Math.PI) / 180;
            var a = [Math.cos(lat1) * Math.sin(lon1), Math.sin(lat1), Math.cos(lat1) * Math.cos(lon1)];
            var b = [Math.cos(lat2) * Math.sin(lon2), Math.sin(lat2), Math.cos(lat2) * Math.cos(lon2)];
            var dot = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
            var angle = Math.acos(dot);
            var steps = Math.max(8, Math.min(128, Math.ceil((angle * 180) / Math.PI / 2)));
            var sinAngle = Math.sin(angle);
            for (var j = 1; j <= steps; j++) {
              var f = j / steps;
              var x, y, z;
              if (angle < 1e-8 || Math.abs(sinAngle) < 1e-8) {
                x = a[0] + (b[0] - a[0]) * f;
                y = a[1] + (b[1] - a[1]) * f;
                z = a[2] + (b[2] - a[2]) * f;
              } else {
                var wa = Math.sin((1 - f) * angle) / sinAngle;
                var wb = Math.sin(f * angle) / sinAngle;
                x = wa * a[0] + wb * b[0];
                y = wa * a[1] + wb * b[1];
                z = wa * a[2] + wb * b[2];
              }
              var len = Math.sqrt(x * x + y * y + z * z) || 1;
              x /= len;
              y /= len;
              z /= len;
              out.push({
                lat: (Math.asin(Math.max(-1, Math.min(1, y))) * 180) / Math.PI,
                lng: (Math.atan2(x, z) * 180) / Math.PI,
              });
            }
          }
        } catch (_e) {}
        return out;
      },
      _measureSurfaceDistance: function (a, b) {
        try {
          var lat1 = (Number(a.lat) * Math.PI) / 180,
            lat2 = (Number(b.lat) * Math.PI) / 180;
          var dLat = lat2 - lat1,
            dLon = ((Number(b.lng) - Number(a.lng)) * Math.PI) / 180;
          var h =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
          return 2 * 6371000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))));
        } catch (_e) {
          return 0;
        }
      },
      _formatMeasureDistance: function (meters) {
        var km = Math.max(0, Number(meters) || 0) / 1000;
        if (km >= 1000) return String(Math.round(km)).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " km";
        if (km >= 100) return km.toFixed(0) + " km";
        if (km >= 10) return km.toFixed(1) + " km";
        return km.toFixed(2) + " km";
      },
      _setTopToolExclusive: function (active) {
        try {
          active = !!active;
          this._container.classList.toggle("rm-globe-tool-exclusive", active);
          if (this._labelLayer) {
            if (active) this._labelLayer.setAttribute("inert", "");
            else this._labelLayer.removeAttribute("inert");
          }
          if (active) {
            try {
              if (document.activeElement && this._labelLayer && this._labelLayer.contains(document.activeElement))
                document.activeElement.blur();
            } catch (_eFocus) {}
            this._setHoverFeature(null);
            this._container.style.cursor = "";
            if (this._tooltip) this._tooltip.style.display = "none";
            try {
              this._closePopup();
            } catch (_ePopup) {}
          }
        } catch (_e) {}
      },
      _updateToolOverlay: function () {
        try {
          if (!this._toolLayer || !this._toolSvg || !this._coordsToolEl) return;
          var coordsOn = false;
          try {
            coordsOn = typeof window.rmCoordsTopIsOn === "function" && window.rmCoordsTopIsOn();
          } catch (_eC0) {}
          var measureOn = false;
          try {
            measureOn = typeof window.rmMeasureTopIsOn === "function" && window.rmMeasureTopIsOn();
          } catch (_eM0) {}
          // No SVG layout reads, attribute writes, geometry or tooltip work
          // when all tools are off. Run cleanup once after an active tool.
          var toolsIdle = !coordsOn && !measureOn && !this._locateLatLng;
          if(toolsIdle && this.__rmIdleToolLayer === this._toolLayer) return;
          this.__rmIdleToolLayer = null;
          var rect = this._renderer && this._renderer.domElement ? this._renderer.domElement.getBoundingClientRect() : null;
          var w = rect ? Math.max(1, rect.width) : 1, h = rect ? Math.max(1, rect.height) : 1;
          if(this.__rmToolSvgW!==w||this.__rmToolSvgH!==h||this.__rmToolSvgOwner!==this._toolSvg){
            this.__rmToolSvgW=w;this.__rmToolSvgH=h;this.__rmToolSvgOwner=this._toolSvg;
            this._toolSvg.setAttribute("viewBox", "0 0 " + w + " " + h);
            this._toolSvg.setAttribute("width", String(w));
            this._toolSvg.setAttribute("height", String(h));
          }
          this._setTopToolExclusive(coordsOn || measureOn);
          var coordsLl = null;
          try {
            coordsLl = coordsOn && typeof window.rmCoordsGetLatLng === "function" ? window.rmCoordsGetLatLng() : null;
          } catch (_eC1) {}
          if (coordsLl) {
            try {
              var coordsKey = Number(coordsLl.lat).toFixed(6) + "," + Number(coordsLl.lng).toFixed(6);
              var coordsParams = new URLSearchParams(location.search || "");
              if (String(coordsParams.get("p") || "") === "1" && this.__rmCoordsCenteredKey !== coordsKey) {
                this._rotY = -Math.PI / 2 - (Number(coordsLl.lng || 0) * Math.PI) / 180;
                this._rotX = Math.max(-1.35, Math.min(1.35, (Number(coordsLl.lat || 0) * Math.PI) / 180));
                if (this._group) {
                  this._group.rotation.x = this._rotX;
                  this._group.rotation.y = this._rotY;
                  if (this._group.updateMatrixWorld) this._group.updateMatrixWorld(true);
                }
                if (this._camera && this._camera.updateMatrixWorld) this._camera.updateMatrixWorld(true);
                try {
                  if (this._syncUrl) this._syncUrl(false);
                } catch (_eCoordsSync2) {}
                this.__rmCoordsCenteredKey = coordsKey;
              }
            } catch (_eCenterCoords) {}
          }
          var coordsPt = coordsLl ? this._projectLatLngToGlobePoint(coordsLl.lat, coordsLl.lng) : null;
          if (coordsPt) {
            this._coordsToolEl.style.display = "block";
            this._coordsToolEl.style.left = Math.round(coordsPt.x) + "px";
            this._coordsToolEl.style.top = Math.round(coordsPt.y) + "px";
            this._updateCoordsPopup(coordsLl, coordsPt);
          } else {
            this._coordsToolEl.style.display = "none";
            this._hideCoordsPopup();
          }
          if (this._locateToolEl) {
            var locatePt = this._locateLatLng
              ? this._projectLatLngToGlobePoint(this._locateLatLng.lat, this._locateLatLng.lng)
              : null;
            if (locatePt) {
              this._locateToolEl.style.display = "block";
              this._locateToolEl.style.left = Math.round(locatePt.x) + "px";
              this._locateToolEl.style.top = Math.round(locatePt.y) + "px";
            } else {
              this._locateToolEl.style.display = "none";
            }
          }
          var pts = [];
          try {
            pts = measureOn && typeof window.rmMeasureGetPoints === "function" ? window.rmMeasureGetPoints() : [];
          } catch (_eM1) {
            pts = [];
          }
          var svg = "";
          var surface = this._greatCircleMeasurePoints(pts);
          var screen = [];
          for (var i = 0; i < surface.length; i++) {
            var p = surface[i] || {};
            screen.push(this._projectLatLngToGlobePoint(p.lat, p.lng));
          }
          var d = "";
          var drawing = false;
          for (var j = 0; j < screen.length; j++) {
            var q = screen[j];
            if (!q) {
              drawing = false;
              continue;
            }
            d += (drawing ? "L" : "M") + q.x.toFixed(1) + " " + q.y.toFixed(1) + " ";
            drawing = true;
          }
          if (d) {
            svg += '<path class="rm-countries-globe-measure-outline" d="' + d + '"/>';
            svg += '<path class="rm-countries-globe-measure-line" d="' + d + '"/>';
          }
          var totalDistance = 0;
          for (var si = 1; si < pts.length; si++) {
            var segmentDistance = this._measureSurfaceDistance(pts[si - 1], pts[si]);
            totalDistance += segmentDistance;
            var segmentSurface = this._greatCircleMeasurePoints([pts[si - 1], pts[si]]);
            var midIndex = Math.floor((segmentSurface.length - 1) / 2);
            var mid = segmentSurface[midIndex];
            var before = segmentSurface[Math.max(0, midIndex - 1)];
            var after = segmentSurface[Math.min(segmentSurface.length - 1, midIndex + 1)];
            var mp = mid ? this._projectLatLngToGlobePoint(mid.lat, mid.lng) : null;
            var bp = before ? this._projectLatLngToGlobePoint(before.lat, before.lng) : null;
            var ap = after ? this._projectLatLngToGlobePoint(after.lat, after.lng) : null;
            if (mp && bp && ap) {
              var angleDeg = (Math.atan2(ap.y - bp.y, ap.x - bp.x) * 180) / Math.PI;
              if (angleDeg > 90 || angleDeg < -90) angleDeg += 180;
              svg +=
                '<text class="rm-globe-measure-seg-label" x="' +
                mp.x.toFixed(1) +
                '" y="' +
                mp.y.toFixed(1) +
                '" transform="rotate(' +
                angleDeg.toFixed(1) +
                " " +
                mp.x.toFixed(1) +
                " " +
                mp.y.toFixed(1) +
                ')">' +
                this._formatMeasureDistance(segmentDistance) +
                "</text>";
            }
          }
          for (var k = 0; k < pts.length; k++) {
            var hp = pts[k] || {};
            var r = this._projectLatLngToGlobePoint(hp.lat, hp.lng);
            if (!r) continue;
            svg +=
              '<circle class="rm-countries-globe-measure-point" data-index="' +
              k +
              '" cx="' +
              r.x.toFixed(1) +
              '" cy="' +
              r.y.toFixed(1) +
              '" r="5"/>';
          }
          if (this._toolSvg.innerHTML !== svg) this._toolSvg.innerHTML = svg;
          if (this._measureTooltipEl) {
            var last = pts.length ? pts[pts.length - 1] : null;
            var lastPoint = last ? this._projectLatLngToGlobePoint(last.lat, last.lng) : null;
            if (measureOn && lastPoint) {
              this._measureTooltipEl.style.display = "block";
              this._measureTooltipEl.style.left = Math.round(lastPoint.x) + "px";
              this._measureTooltipEl.style.top = Math.round(lastPoint.y) + "px";
              var tooltipHtml =
                '<div class="rm-measure-tip"><span class="rm-measure-len">' +
                this._formatMeasureDistance(totalDistance) +
                '</span><button type="button" class="rm-coords-pop-btn rm-measure-share" aria-label="Share">↗</button><button type="button" class="rm-coords-close rm-measure-close" aria-label="Clear measurement">×</button></div>';
              if (this._measureTooltipEl.innerHTML !== tooltipHtml) this._measureTooltipEl.innerHTML = tooltipHtml;
            } else this._measureTooltipEl.style.display = "none";
          }
          if(toolsIdle)this.__rmIdleToolLayer=this._toolLayer;
        } catch (_e) {}
      },
      setLocateLatLng: function (latlng) {
        try {
          if (!latlng) {
            this._locateLatLng = null;
            return;
          }
          var lat = Number(latlng.lat);
          var lng = Number(latlng.lng);
          if (!isFinite(lat) || !isFinite(lng)) return;
          this._locateLatLng = { lat: lat, lng: lng };
          this._updateToolOverlay();
        } catch (_e) {}
      },
      focusLocateLatLng: function (latlng, z, writeUrl) {
        try {
          if (!latlng) return false;
          var lat = Number(latlng.lat);
          var lng = Number(latlng.lng);
          z = Number(z);
          if (!isFinite(lat) || !isFinite(lng)) return false;
          this._locateLatLng = { lat: lat, lng: lng };
          this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          this._rotY = ((-90 - lng) * Math.PI) / 180;
          if (isFinite(z)) this._zoom = urlZoomToCamera(z);
          if (writeUrl !== false) {
            try {
              var sp = new URLSearchParams(location.search || "");
              sp.set("lng", String(Math.round(lng * 100000) / 100000));
              sp.set("lat", String(Math.round(lat * 100000) / 100000));
              sp.set("z", String(isFinite(z) ? z : cameraToUrlZoom(this._zoom)));
              var ids = String(sp.get("v") || "")
                .split("-")
                .filter(Boolean);
              if (ids.indexOf("1") === -1) ids.unshift("1");
              ids = ids.filter(function (id, idx) {
                return id !== "2" && ids.indexOf(id) === idx;
              });
              sp.set("v", ids.join("-"));
              var qs = typeof rmQsWithLb === "function" ? rmQsWithLb(sp) : sp.toString();
              history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (location.hash || ""));
            } catch (_eUrl) {}
          }
          this._updateToolOverlay();
          return true;
        } catch (_e) {}
        return false;
      },
      // Only the globe layout positions these nodes. Hiding a marker for
      // another layer leaves its last rounded coordinates intact.
      // Same rule as the flat Earth: moving labels are painted from pictures and
      // return to HTML when the globe settles. The selected one stays HTML.
      _labelsMoving: function () {
        var key=[this._rotX,this._rotY,this._camera.position.z,this._camera.fov].join('|'),now=performance.now();
        if(this.__rmLabelViewKey===undefined)this.__rmLabelMovedAt=-1e9;
        else if(this.__rmLabelViewKey!==key){
          // On a slow computer one frame can outlast the usual pause.
          var gap=now-this.__rmLabelMovedAt;
          this.__rmLabelPause=gap<600?Math.max(180,gap*1.5):180;
          this.__rmLabelMovedAt=now;
        }
        this.__rmLabelViewKey=key;
        return now-this.__rmLabelMovedAt<(this.__rmLabelPause||180);
      },
      _beginLabelPaint: function (rect) {
        var self=this,painter=this._labelPainter;
        this.__rmLabelQueue=null;
        if(!window.rmEarthLabelPainter||!this._labelLayer)return;
        if(!painter||this.__rmLabelPainterLayer!==this._labelLayer){painter?.dispose();painter=this._labelPainter=window.rmEarthLabelPainter(this._labelLayer);this.__rmLabelPainterLayer=this._labelLayer;}
        var items=(this._iconMode?this._iconLabels:this._capitalsVisible?this._capitalLabels:this._labels)||[];
        function plain(item){return !/\brm-(earth-selected-label|selected)\b/.test(item.el.className);}
        if(!this._labelsMoving()||(this._capitalsVisible&&cameraToUrlZoom(this._zoom)>=8)){
          painter.end();
          var pick=function(shown){return items.filter(function(item){return (item.el.style.display==='block')===shown&&plain(item);}).map(function(item){return item.el;});};
          painter.prepare(function(){return pick(true);},function(){return pick(false);});
          return;
        }
        for(var item of items){
          if(painter.has(item.el)||!plain(item))continue;
          if(item.el.style.display==='block')painter.add(item.el);else painter.recall(item.el);
        }
        painter.begin(Math.max(1,rect.width),Math.max(1,rect.height));
        this.__rmLabelQueue=[];
      },
      _endLabelPaint: function () {
        var queue=this.__rmLabelQueue,painter=this._labelPainter;this.__rmLabelQueue=null;if(!queue)return;
        if(this._capitalsVisible)queue.sort(function(a,b){return a.y-b.y;});
        queue.forEach(function(q){painter.draw(q.el,q.x,q.y);});
      },
      _hideGlobeMarker: function (item) {
        if(this._labelPainter?.has(item.el))return;
        if(item.el.style.display!=="none")item.el.style.display="none";
      },
      _placeGlobeMarker: function (item, x, y) {
        if(this._labelPainter?.has(item.el)){this.__rmLabelQueue?.push({el:item.el,x:Math.round(x),y:Math.round(y)});return;}
        var style = item.el.style;
        if (style.display !== "block") style.display = "block";
        x = Math.round(x); y = Math.round(y);
        if (item._rmLeft !== x) { style.left = x + "px"; item._rmLeft = x; }
        if (item._rmTop !== y) { style.top = y + "px"; item._rmTop = y; }
      },
      _updateLabels: function (frameRect) {
        try {
          if (!this._labels || !this._labels.length || !this._camera || !this._group || !this._renderer) return;
          var rect = frameRect || this._renderer.domElement.getBoundingClientRect();
          var w = Math.max(1, rect.width);
          var h = Math.max(1, rect.height);
          var z = cameraToUrlZoom(this._zoom);
          if (window.rmUpdateEarthCountryDetail) window.rmUpdateEarthCountryDetail(this, z);
          var passive=!!(window.rmEarthThematicActive?.());
          if((this._emptyBaseVisible&&!passive)||this._iconMode||this._capitalsVisible||this._container.classList.contains('rm-marine-country-labels')){
            if(this.__rmHiddenCountryLabels!==this._labels){
              this._labels.forEach(function(item){item.el.style.display="none";});
              this.__rmHiddenCountryLabels=this._labels;
            }
            return;
          }
          this.__rmHiddenCountryLabels=null;
          var occupied = [], candidates = [];
          var selectedKey=this._selectedFeature?rmCountryFeatureKey(this._selectedFeature):"";
          var selectedName=String(this._selectedFeature?.properties?.name||"");
          if(!frameRect)this._group.updateWorldMatrix(true,false);
          for (var i = 0; i < this._labels.length; i++) {
            var item = this._labels[i];
            if(item._rmPassive!==passive){item.el.classList.toggle('rm-timezones-country-label',passive);item._rmPassive=passive;}
            var nameSelected = !passive && !!this._selectedFeature && (!!item.feature && (item._rmFeatureKey||(item._rmFeatureKey=rmCountryFeatureKey(item.feature))) === selectedKey || this._isEez && String(item.name || "") === selectedName);
            if(item._rmNameSelected!==nameSelected){
            item._rmNameSelected=nameSelected;
            window.rmSyncEarthLabelActive(item.el,nameSelected,"globe");
            }
            if ((this._emptyBaseVisible&&!passive) || this._iconMode || this._capitalsVisible || (!nameSelected && !(passive?(z<=2?item.pri==='a1':z<=3?['a1','a'].includes(item.pri):z<=4?['a1','a','b'].includes(item.pri):z<=5?item.pri!=='d':true):this._wantLabel(item.pri,z,item.feature)))) {
              this._hideGlobeMarker(item);
              continue;
            }
            var original=item._rmUnitVector||(item._rmUnitVector=this._labelVector(item.lon,item.lat));
            var v=this._rmLabelScratch||(this._rmLabelScratch=new THREE.Vector3());
            v.copy(original).multiplyScalar(window.rmEarthMountains?.lift(item.lon,item.lat)||1).applyMatrix4(this._group.matrixWorld);
            if (!this._isGlobeLabelFront(v)) {
              this._hideGlobeMarker(item);
              continue;
            }
            v.project(this._camera);
            if (!isFinite(v.x) || !isFinite(v.y) || v.x < -1.15 || v.x > 1.15 || v.y < -1.15 || v.y > 1.15) {
              this._hideGlobeMarker(item);
              continue;
            }
            // Batch new label measurements before collision writes. Preserve source priority.
            if((!item.width||!item.height)&&!this._labelPainter?.has(item.el))item.el.style.display="block";
            candidates.push({item:item,selected:nameSelected,x:(v.x*.5+.5)*w,y:(-.5*v.y+.5)*h});
          }
          for(var candidate of candidates){
            var item=candidate.item;
            if(!item.width)item.width=item.el.offsetWidth||28;
            if(!item.height)item.height=item.el.offsetHeight||22;
          }
          for(var candidate of candidates){
            var item=candidate.item,x=candidate.x,y=candidate.y,nameSelected=candidate.selected;
            var ew=item.width,eh=item.height;
            var left = x - ew / 2;
            var box = {left:left - 3, top:y - eh / 2 - 3, right:left + ew + 3, bottom:y + eh / 2 + 3};
            var hidden = box.left < 0 || box.top < 0 || box.right > w || box.bottom > h || occupied.some(function(other) {return box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;});
            if(hidden&&!nameSelected){
              this._hideGlobeMarker(item);
              continue;
            }
            occupied.push(box);
            this._placeGlobeMarker(item, x, y);
          }
        } catch (_e) {}
      },
      _updateCapitalLabels: function (frameRect) {
        try {
          if (!this._capitalLabels || !this._capitalLabels.length || !this._camera || !this._group || !this._renderer)
            return;
          var rect = frameRect || this._renderer.domElement.getBoundingClientRect();
          var w = Math.max(1, rect.width);
          var h = Math.max(1, rect.height);
          if(!this._capitalsVisible){
            if(this.__rmHiddenCapitalLabels!==this._capitalLabels||this.__rmHiddenCapitalCount!==this._capitalLabels.length){
              this._capitalLabels.forEach(function(item){item.el.style.display="none";if(item.labelEl)item.labelEl.style.setProperty("visibility","hidden","important");});
              this.__rmHiddenCapitalLabels=this._capitalLabels;this.__rmHiddenCapitalCount=this._capitalLabels.length;
            }
            return;
          }
          this.__rmHiddenCapitalLabels=null;
          var cityZoom = this._equivalentFlatZoom(h);
          var cityIconSize = window.rmEarthMarkerSize('capitals',cityZoom);
          var cityScale = cityIconSize / 64;
          var cityRingRadius = 18 * cityScale;
          var cityGap = 4;
          var safe = {left:4,right:w-4,top:4,bottom:h-4};
          var items = [];
          var measureContext = this._capitalLabelMeasureContext;
          if (!measureContext) {
            try {
              var measureCanvas = document.createElement("canvas");
              measureContext = measureCanvas.getContext("2d");
              if (measureContext) {
                measureContext.font = "12px Arial, Helvetica, sans-serif";
                this._capitalLabelMeasureContext = measureContext;
              }
            } catch (_eMeasure) {}
          }
          if(!frameRect)this._group.updateWorldMatrix(true,false);
          var footprintZoom=cameraToUrlZoom(this._zoom), self=this;
          var footprintKey=footprintZoom>=8?[w,h,cityIconSize,cityZoom,this._group.matrixWorld.elements.join(','),this._camera.projectionMatrix.elements.join(','),this._camera.position.z].join('|'):null;
          function projectFootprint(lon,lat){
            var v=self._labelVector(lon,lat).applyMatrix4(self._group.matrixWorld);
            if(!self._isGlobeLabelFront(v))return null;
            v.project(self._camera);
            return isFinite(v.x)&&isFinite(v.y)?{x:(v.x*.5+.5)*w,y:(-.5*v.y+.5)*h}:null;
          }
          for (var i = 0; i < this._capitalLabels.length; i++) {
            var item = this._capitalLabels[i];
            if (!this._capitalsVisible) {
              item.el.style.display = "none";
              if (item.labelEl) item.labelEl.style.setProperty("visibility", "hidden", "important");
              continue;
            }
            if (this._labelPainter?.has(item.el)) {
              var p=(this._rmLabelScratch||(this._rmLabelScratch=new THREE.Vector3())).copy(item._rmUnitVector||(item._rmUnitVector=this._labelVector(item.lon,item.lat))).applyMatrix4(this._group.matrixWorld);
              if(!this._isGlobeLabelFront(p))continue;
              p.project(this._camera);
              if(Math.abs(p.x)<=1.15&&Math.abs(p.y)<=1.15)this._placeGlobeMarker(item,(p.x*.5+.5)*w,(-.5*p.y+.5)*h);
              continue;
            }
            if (item._cityIconSize !== cityIconSize) {
              item._cityIconSize = cityIconSize;
              item.el.style.setProperty("--rm-city-icon-size", cityIconSize + "px");
              item.el.style.setProperty("--rm-city-label-offset", cityIconSize / 2 + cityRingRadius + 4 + "px");
              item.el.style.setProperty("--rm-city-anchor-offset", -cityIconSize / 2 + "px");
              var symbol = item.el.querySelector(".rm-capital-vector-symbol");
              item.el.style.setProperty("width",cityIconSize+"px","important");
              item.el.style.setProperty("height",cityIconSize+"px","important");
              if(symbol)window.rmEarthResizeCapitalSymbol(symbol,cityIconSize);
            }
            var original=item._rmUnitVector||(item._rmUnitVector=this._labelVector(item.lon,item.lat));
            var v=this._rmLabelScratch||(this._rmLabelScratch=new THREE.Vector3());
            v.copy(original).applyMatrix4(this._group.matrixWorld);
            if (!this._isGlobeLabelFront(v)) {
              item.el.style.display = "none";
              if (item.labelEl) item.labelEl.style.setProperty("visibility", "hidden", "important");
              continue;
            }
            v.project(this._camera);
            var activeCapital=this._activeCapitalItem;
            var selected=!!this._popup && !!activeCapital &&
              (window.rmObjectSelection.matches(activeCapital.feature,item.feature) ||
               (activeCapital.lon===item.lon && activeCapital.lat===item.lat &&
                this._capitalSlug(activeCapital.properties)===this._capitalSlug(item.properties)));
            var footprint=window.rmEarthCapitalFootprints?.draw(item.el,item.feature,footprintZoom,cityZoom,cityIconSize,
              {x:(v.x*.5+.5)*w,y:(-.5*v.y+.5)*h},w,h,projectFootprint,footprintKey,selected);
            if (!isFinite(v.x) || !isFinite(v.y) || footprint===false || (footprint!==true&&(v.x < -1.15 || v.x > 1.15 || v.y < -1.15 || v.y > 1.15))) {
              item.el.style.display = "none";
              if (item.labelEl) item.labelEl.style.setProperty("visibility", "hidden", "important");
              continue;
            }
            item.el.style.display = "block";
            item.el.style.left = Math.round((v.x * 0.5 + 0.5) * w) + "px";
            item.el.style.top = Math.round((-v.y * 0.5 + 0.5) * h) + "px";
            var label = item.labelEl || item.el.querySelector(".rm-countries-globe-capital-name");
            if (!label) continue;
            item.labelEl = label;
            var x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h;
            // A popup can be restored before the asynchronous label batches
            // finish; its temporary item may differ from the rendered item.
            // Compare catalogue features, not wrapper object identity.
            if(selected && activeCapital!==item)this._activeCapitalItem=item;
            window.rmEarthCapitalSelection(item.el,selected);
            item.el.style.zIndex=selected?"100000":String(Math.round(y));
            if (!item._capitalLabelWidth || item._capitalLabelSelected!==selected) {
              if(measureContext)measureContext.font=(selected?"700 ":"400 ")+"12px Arial, Helvetica, sans-serif";
              var measuredWidth = measureContext ? measureContext.measureText(label.textContent || "").width : 0;
              item._capitalLabelWidth = measuredWidth > 0 ? Math.ceil(measuredWidth) : 0;
              item._capitalLabelHeight = 15;
              item._capitalLabelSelected=selected;
            }
            var tw = item._capitalLabelWidth || label.offsetWidth || 28, th = item._capitalLabelHeight || 16;
            items.push({key:window.rmEarthCapitalLabelKey(item.feature),name:item.properties.name,label:label,x:Math.round(x),y:Math.round(y),tw:tw,th:th,radius:cityRingRadius,size:cityIconSize,selected:selected,index:i});
          }
          if(!this._labelPainter?.active)window.rmEarthLayoutCapitalLabels(this,items,w,h);

        } catch (_e) {}
      },
      _setIconPicture: function (item, picture) {
        var image=item.el.querySelector("img"),file=rmIconUrl(item.mode,item.id,".png");
        item._rmPicture=picture;
        if(!image)return;
        if(picture==="large"){image.src=file;return;}
        window.rmIconPicture(item.mode,item.id).then(function(url){if(item._rmPicture==="small")image.src=url||file;});
      },
      _updateIconLabels: function (frameRect) {
        try {
          if (!this._iconLabels || !this._iconLabels.length || !this._camera || !this._group || !this._renderer) return;
          var rect = frameRect || this._renderer.domElement.getBoundingClientRect();
          var w = Math.max(1, rect.width);
          var h = Math.max(1, rect.height);
          var z = this._equivalentFlatZoom(h);
          if(!this._iconMode||(window.rmEarthFlagFill?.on(this._iconMode))){
            if(this.__rmHiddenIconLabels!==this._iconLabels||this.__rmHiddenIconCount!==this._iconLabels.length){
              this._iconLabels.forEach(function(item){item.el.style.display="none";});
              this.__rmHiddenIconLabels=this._iconLabels;this.__rmHiddenIconCount=this._iconLabels.length;
            }
            return;
          }
          this.__rmHiddenIconLabels=null;
          var size=window.rmEarthMarkerSize(this._iconMode,z);
          var picture=size*Math.min(2,window.devicePixelRatio||1)<=60?"small":"large";
          if(!frameRect)this._group.updateWorldMatrix(true,false);
          for (var i = 0; i < this._iconLabels.length; i++) {
            var item = this._iconLabels[i];
            var original=item._rmUnitVector||(item._rmUnitVector=this._labelVector(item.lon,item.lat));
            var v=this._rmLabelScratch||(this._rmLabelScratch=new THREE.Vector3());
            v.copy(original).applyMatrix4(this._group.matrixWorld);
            if (!this._isGlobeLabelFront(v)) {
              this._hideGlobeMarker(item);
              continue;
            }
            v.project(this._camera);
            if (!isFinite(v.x) || !isFinite(v.y) || v.x < -1.15 || v.x > 1.15 || v.y < -1.15 || v.y > 1.15) {
              this._hideGlobeMarker(item);
              continue;
            }
            this._placeGlobeMarker(item, (v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h);
            if(item._rmPicture!=="large"&&item._rmPicture!==picture)this._setIconPicture(item,picture);
            if(item._rmSize!==size&&!this._labelPainter?.has(item.el)){
              item._rmSize=size;
              var image=item.el.querySelector("img");
              if(image){image.style.setProperty("height",size+"px","important");image.style.setProperty("width","auto","important");}
            }
          }
        } catch (_e) {}
      },
      _resize: function () {
        if (!this._map || !this._renderer || !this._camera) return;
        var size = this._map.getSize();
        var w = Math.max(1, size.x);
        var h = Math.max(1, size.y);
        this._renderer.setSize(w, h, false);
        this.__rmLabelFrameState=null;
        this.__rmGlobeTilesDirty=true;
        this._camera.aspect = w / h;
        this._camera.fov = rmEarthGlobeDetailLens(this,this._zoom).fov;
        this._camera.updateProjectionMatrix();
        if (this._popup) this._positionPopup(this._popup, w / 2, h / 2);
      },
      _animate: function (now) {
        var self = this;
        this._raf = requestAnimationFrame(function (nextNow) {
          self._animate(nextNow);
        });
        if (!this._renderer || !this._scene || !this._camera || !this._group) return;
        // A globe moved by hand is not held to the frame rate of idle effects.
        if (now && this._lastRenderAt && now - this._lastRenderAt < (this._drag||this._labelPainter?.active?12:33)) return;
        this._lastRenderAt = now || 0;
        if(this._labelPainter?.active&&performance.now()-this.__rmLabelMovedAt>=(this.__rmLabelPause||180)){this.__rmGlobeTilesDirty=true;this.__rmLabelFrameState=null;}
        if (this.layerName === "layer_countries_globe" || this.layerName === "layer_eez_globe") {
          var earthEffectActive = false;
          try {
            var lightingOptions = window.rmEarthGlobeOptions;
            var nightInput = document.querySelector(".rm-day-night-row input[type=checkbox]");
            // Cloud imagery is static; rotation changes are tracked by rm3dNeedsRender.
            earthEffectActive = !!(
              (lightingOptions && typeof lightingOptions.get === "function" && lightingOptions.get(40)) ||
              (nightInput && nightInput.checked)
            );
          } catch (_eEarthEffects) {}
          try {
            if (!this.__rmGlobeTilesDirty && !this._drag && !earthEffectActive && window.rm3dNeedsRender && !window.rm3dNeedsRender(this)) return;
            this.__rmGlobeTilesDirty = false;
          } catch (_eIdleRenderGate) {}
        }
        window.rmEarthMountains?.check();
        rmEarthGlobeApplyLens(this);
        var lod=(!this._iconMode&&!this._capitalsVisible&&!this._emptyBaseVisible)?window.rmCountryDetailLOD?.globe(this,this._sourceData,cameraToUrlZoom(this._zoom)):null;
        // Other layers get detailed borders without becoming a country map.
        this.__rmBordersData=lod?null:window.rmEarthBorders.on()&&window.rmCountryDetailLOD&&window.json_countries?window.rmCountryDetailLOD.globe(this,window.json_countries,cameraToUrlZoom(this._zoom)):(window.rmCountryDetailLOD?.cancel(this),null);
        if(this.__rmCountryLODData!==lod){this.__rmCountryLODData=lod;this._hitIndex=null;this.__rmGlobeTilesDirty=true;if(this._selectedFeature||this._hoverFeature)this._updateHighlight();}
        if (this._selectedFeature && this._highlight && !this.__rmVectorSelectionActive && this._baseKey !== 'blank') {
          var outlineWidth = this._selectionTextureWidth();
          if (!this._lastSelectionWidth || Math.abs(outlineWidth / this._lastSelectionWidth - 1) > .025) {
            this._lastSelectionWidth = outlineWidth;
            this._updateHighlight();
          }
        }
        this._group.rotation.x = this._rotX;
        this._group.rotation.y = this._rotY;
        try {
          var urlBaseKey = countriesGlobeBaseFromUrl();
          if (urlBaseKey && urlBaseKey !== this._baseKey) {
            this._baseKey = urlBaseKey;
            this._applyBaseTexture();
          }
        } catch (_eBaseSync) {}
        try {
          if (String(this._baseKey || "").toLowerCase() === "osm") {
            var desiredOsmSourceZoom = rmEarthGlobeSourceZoomFor("osm", cameraToUrlZoom(this._zoom));
            if (desiredOsmSourceZoom !== this._rmBaseTextureSourceZoom) this._applyBaseTexture();
          }
        } catch (_eOsmSourceZoom) {}
        try {
          var previousVectorSelection=!!this.__rmVectorSelectionActive;
          this.__rmVectorBordersActive=!!window.rmUpdateEarthCountryVector?.(this);
          window.rmUpdateEarthBorders?.(this);
          if(previousVectorSelection!==!!this.__rmVectorSelectionActive||(this._selectedFeature&&this.__rmHighlightBlank!==(this._baseKey==='blank')&&!this.__rmVectorSelectionActive))this._updateHighlight();
          this._syncCountryRaster();
          if(this._countryLinesSphere)this._countryLinesSphere.visible=!!(window.rmEarthBorders.on()&&this._isEez&&!this._emptyBaseVisible&&this._globeFillOpacity()>0&&!this.__rmVectorBordersActive&&!this.__rmBlankEezBorderActive);
          var wantedOverlayOpacity = this._emptyBaseVisible ? 0 : this._globeFillOpacity();
          if (this._frontGlobeMaterial && this._frontGlobeMaterial.opacity !== wantedOverlayOpacity) {
            this._frontGlobeMaterial.opacity = wantedOverlayOpacity;
            this._frontGlobeMaterial.needsUpdate = true;
          }
          var borderZoom = cameraToUrlZoom(this._zoom);
          if (!this.__rmVectorBordersActive && this._lastCountryBorderZoom !== borderZoom && (this._isEez||this._frontGlobeMaterial?.visible)) {
            this._lastCountryBorderZoom = borderZoom;
            var borderTexture = this._frontGlobeMaterial && this._frontGlobeMaterial.map;
            if (borderTexture && this._frontGlobeMaterial.visible && typeof borderTexture.__rmUpdateBorderWidth === "function") {
              borderTexture.__rmUpdateBorderWidth();
            }
            var countryLinesTexture = this._countryLinesSphere && this._countryLinesSphere.material && this._countryLinesSphere.material.map;
            if (countryLinesTexture && typeof countryLinesTexture.__rmUpdateBorderWidth === "function") {
              countryLinesTexture.__rmUpdateBorderWidth();
            }
          }
        } catch (_eOsmZoomStyle) {}
        // A fully transparent sphere still costs a full pass over the globe.
        var clear=this._group.children.filter(function(o){return o.visible&&o.material&&o.material.transparent&&o.material.opacity===0&&!o.material.isShaderMaterial;});
        clear.forEach(function(o){o.visible=false;});
        try{if(!window.rmEarthMountains?.render(this))this._renderer.render(this._scene, this._camera);}finally{clear.forEach(function(o){o.visible=true;});}
        window.rmEarthGraticule?.afterGlobeRender(this);
        // A lighting/texture-only frame must not reproject every DOM marker.
        var labelState=[this._rotX,this._rotY,this._camera.position.z,this._camera.fov,this._camera.aspect,
          this._container.clientWidth,this._container.clientHeight,this._baseKey,this._emptyBaseVisible,this._capitalsVisible,this._iconMode,!!(window.rmEarthThematicActive?.()),
          this._selectedFeature,this._activeCapitalItem,!!(window.rmEarthFlagFill?.active()&&window.rmEarthFlagFill?.ready()),this._labels,this._labels?.length,this._capitalLabels?.length,this._iconLabels,this._iconLabels?.length];
        var previousLabels=this.__rmLabelFrameState;
        if(!previousLabels||labelState.some(function(value,i){return value!==previousLabels[i];})){
          this.__rmLabelFrameState=labelState;
          var frameRect=this._renderer.domElement.getBoundingClientRect();
          this._beginLabelPaint(frameRect);
          this._updateLabels(frameRect);
          this._updateCapitalLabels(frameRect);
          this._updateIconLabels(frameRect);
          this._endLabelPaint();
        }
        this._updateToolOverlay();
        try {
          /* Country/territory panels are docked by ui.js on wide screens. Moving
             their hidden globe anchor on every render fights that docking and
             makes the right panel flicker while the globe is dragged or zoomed. */
          if (
            this._popup &&
            this._popupGlobeAnchor &&
            !this._popup.classList.contains("rm-no-click-ring") &&
            (!this._container || this._container.clientWidth > 700)
          ) {
            var popupPoint = this._projectLatLngToGlobePoint(this._popupGlobeAnchor.lat, this._popupGlobeAnchor.lng);
            if (popupPoint) this._positionPopup(this._popup, popupPoint.x, popupPoint.y);
          }
        } catch (_ePopupTrack) {}
      },
    });
    try {
      window.__rmCreateCountriesGlobeLayer = function (opts) {
        return new GlobeLayer(opts || {});
      };
    } catch (_eFactory) {}
    window.layer_countries_globe = new GlobeLayer({
      data: json_countries,
      eez: false,
      layerName: "layer_countries_globe",
    });
    try {
      layer_countries_globe = window.layer_countries_globe;
    } catch (_e1) {}
    return window.layer_countries_globe;
  } catch (_e) {}
  return null;
}
function rmInit_eez_globe() {
  try {
    if (window.layer_eez_globe) return window.layer_eez_globe;
    if (typeof THREE === "undefined" || typeof json_eez === "undefined" || !json_eez) return null;
    if (typeof window.__rmCreateCountriesGlobeLayer !== "function") {
      try {
        rmInit_countries_globe();
      } catch (_eInit) {}
    }
    if (typeof window.__rmCreateCountriesGlobeLayer !== "function") return null;
    window.layer_eez_globe = window.__rmCreateCountriesGlobeLayer({
      data: json_eez,
      eez: true,
      layerName: "layer_eez_globe",
    });
    try {
      layer_eez_globe = window.layer_eez_globe;
    } catch (_e1) {}
    return window.layer_eez_globe;
  } catch (_e) {}
  return null;
}
function rmCountriesGlobeSetBase(key) {
  try {
    var k =
      typeof rmEarthGlobeNormBaseKey === "function"
        ? rmEarthGlobeNormBaseKey(key)
        : String(key || "physical").toLowerCase();
    if (k === "topo") k = "physical";
    var seen = [];
    function apply(layer) {
      try {
        if (!layer || typeof layer.setBaseKey !== "function") return;
        if (seen.indexOf(layer) !== -1) return;
        seen.push(layer);
        layer.setBaseKey(k);
      } catch (_eApply) {}
    }
    try {
      apply(window.layer_countries_globe);
    } catch (_eW1) {}
    try {
      apply(window.layer_eez_globe);
    } catch (_eW2) {}
    try {
      if (typeof map !== "undefined" && map && map._layers) {
        for (var id in map._layers) if (Object.prototype.hasOwnProperty.call(map._layers, id)) apply(map._layers[id]);
      }
    } catch (_eMap) {}
  } catch (_e) {}
}
try {
  window.rmInit_countries_globe = rmInit_countries_globe;
  window.rmInit_eez_globe = rmInit_eez_globe;
  window.rmCountriesGlobeSetBase = rmCountriesGlobeSetBase;
  window.layer_countries_globe = layer_countries_globe;
  window.layer_eez_globe = layer_eez_globe;
} catch (_e) {}
var layer_zones_spheres = null;
function rmInit_zones_spheres() {
  try {
    if (window.layer_zones_spheres) return window.layer_zones_spheres;
    if (typeof json_eez_spheres === "undefined" || !json_eez_spheres) return null;
    var zonesColorLayer = new RMCore.geoJson(json_eez_spheres, {
      attribution: '© VLIZ (MarineRegions.org) | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
      interactive: true,
      layerName: "layer_zones_spheres",
      onEachFeature: function (feature, layer) { pop_statyeez_0(feature, layer); rmBindSphereEdgeClip(layer); },
      style: style_staty_spheres_1,
      pane: "pane_world",
      smoothFactor: 0.01,
    });
    var zonesCenterLines = new RMCore.geoJson(json_eez_spheres, {
      interactive: false,
      layerName: "layer_zones_spheres_lines",
      style: function () { return { fill: false, fillOpacity: 0, color: "#808080", opacity: 1, weight: 1, lineCap: "round", lineJoin: "round", interactive: false, smoothFactor: 0.01, pane: "pane_world_lines" }; },
      pane: "pane_world_lines",
      smoothFactor: 0.01,
    });
    window.layer_zones_spheres = RMCore.featureGroup([zonesColorLayer, zonesCenterLines]);
    try {
      layer_zones_spheres = window.layer_zones_spheres;
    } catch (_e1) {}
    return window.layer_zones_spheres;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_zones_spheres = rmInit_zones_spheres;
  window.layer_zones_spheres = layer_zones_spheres;
} catch (_e) {}
var layer_countries_spheres_svg = rmEarthImageHandle(
  "./images/countries_spheres.svg",
  [
    [-85.05112878, -180],
    [85.05112878, 180],
  ],
  {
    attribution: "",
    interactive: false,
    opacity: 1,
    pane: "pane_world_bg",
    className: "rm-countries-spheres-svg",
  },
);
try {
  window.layer_countries_spheres_svg = layer_countries_spheres_svg;
} catch (_e) {}
var layer_centroids_spheres = null;
function rmInit_centroids_spheres() {
  try {
    if (window.layer_centroids_spheres) return window.layer_centroids_spheres;
    if (typeof json_centroids_spheres === "undefined" || !json_centroids_spheres) return null;
    function makePriLayer(pri) {
      return new RMCore.geoJson(json_centroids_spheres, {
        attribution: "",
        interactive: true,
        layerName: "layer_centroids_spheres_" + pri,
        pane: "pane_world_labels",
        filter: function (feature) {
          try {
            var q = feature && feature.properties ? feature.properties : null;
            if (!q || q.priorita == null) return false;
            return String(q.priorita) === pri;
          } catch (_e) {
            return false;
          }
        },
        pointToLayer: function (feature, latlng) {
          var m = RMCore.circleMarker(latlng, {
            pane: "pane_world_labels",
            radius: 8.0,
            opacity: 0,
            fillOpacity: 0,
            interactive: true,
          });
          try {
            var q = feature && feature.properties ? feature.properties : null;
            if (q && q.tname) {
              var c = "";
              if (q.priorita != null) c = String(q.priorita).replace(/[^a-zA-Z0-9-_]/g, "");
              m.bindTooltip(String(q.tname), {
                permanent: true,
                interactive: true,
                direction: "center",
                offset: [0, 0],
                opacity: 0.7,
                className: (c ? c + " " : "") + "rm-country-label-clickable rm-sphere-country-label",
              });
              bindCountryTooltipClick(m, feature, latlng);
            }
          } catch (_e2) {}
          return m;
        },
      });
    }
    var priLayers = {
      a1: makePriLayer("a1"),
      a: makePriLayer("a"),
      b: makePriLayer("b"),
      c: makePriLayer("c"),
      d: makePriLayer("d"),
    };
    var RMZoomTipGroup = RMCore.Layer.extend({
      initialize: function (layers) {
        this._layers = layers || {};
        this.layerName = "layer_centroids_spheres";
      },
      onAdd: function (map) {
        this._map = map;
        this._update();
        map.on("zoomend", this._update, this);
      },
      onRemove: function (map) {
        map.off("zoomend", this._update, this);
        try {
          for (var k in this._layers) {
            if (this._layers[k] && map.hasLayer(this._layers[k])) map.removeLayer(this._layers[k]);
          }
        } catch (_e) {}
        this._map = null;
      },
      _want: function (pri, z) {
        if (z <= 2) return pri === "a1";
        if (z === 3) return pri === "a1" || pri === "a";
        if (z === 4) return pri === "a1" || pri === "a" || pri === "b";
        if (z === 5) return pri === "a1" || pri === "a" || pri === "b" || pri === "c";
        return true;
      },
      _update: function () {
        if (!this._map) return;
        var z = 0;
        try {
          z = this._map.getZoom();
        } catch (_e) {}
        try {
          for (var k in this._layers) {
            var ly = this._layers[k];
            if (!ly) continue;
            var should = this._want(k, z);
            if (should) {
              if (!this._map.hasLayer(ly)) this._map.addLayer(ly);
            } else {
              if (this._map.hasLayer(ly)) this._map.removeLayer(ly);
            }
          }
        } catch (_e2) {}
      },
    });
    window.layer_centroids_spheres = new RMZoomTipGroup(priLayers);
    try {
      layer_centroids_spheres = window.layer_centroids_spheres;
    } catch (_e1) {}
    return window.layer_centroids_spheres;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_centroids_spheres = rmInit_centroids_spheres;
  window.layer_centroids_spheres = layer_centroids_spheres;
} catch (_e) {}
function style_staty_2() {
  return {
    fillColor: "#3a3a3a",
    fillOpacity: 0.25,
    color: "#8a8a8a",
    opacity: 0.9,
    dashArray: "",
    lineCap: "round",
    lineJoin: "round",
    weight: 1.5,
    interactive: false,
    smoothFactor: 0.1,
    pane: "pane_world_bg",
  };
}
var layer_staty_2=rmEarthFlatGroup(json_countries,'background');
function pop_stredy_1(feature, layer) {
  var p = feature && feature.properties ? feature.properties : {};
  try {
    rmKeepPointPopupOpen(layer);
  } catch (_eKeep) {}
  try {
    var id = (
      p.flag != null
        ? String(p.flag)
        : p.code2 != null
          ? String(p.code2)
          : p.s_flags != null
            ? String(p.s_flags)
            : p.s_kod != null
              ? String(p.s_kod)
              : ""
    ).toLowerCase();
    var q = Object.assign({}, p, { type: "flag", img: id ? "markers/flags/" + id + ".svg" : "" });
    try {
      q.__rm_nav = "countries";
    } catch (_eNav0) {}
    try {
      q.id = String(
        (p &&
          (p.id != null
            ? p.id
            : p.code2 != null
              ? p.code2
              : p.s_kod != null
                ? p.s_kod
                : p.name != null
                  ? p.name
                  : "")) ||
          "",
      ).trim();
    } catch (_eId0) {}
    if (typeof window.rmBindPopup === "function")
      window.rmBindPopup(
        layer,
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
    else
      layer.bindPopup(
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
  } catch (_e) {
    if (typeof window.rmBindPopup === "function")
      window.rmBindPopup(
        layer,
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(p) : "<b>" + String(p.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
    else
      layer.bindPopup(
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(p) : "<b>" + String(p.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
  }
}
function pop_coaty_1(feature, layer) {
  var p = feature && feature.properties ? feature.properties : {};
  try {
    rmKeepPointPopupOpen(layer);
  } catch (_eKeep) {}
  try {
    var id = (
      p.coat != null
        ? String(p.coat)
        : p.code2 != null
          ? String(p.code2)
          : p.s_coats != null
            ? String(p.s_coats)
            : p.s_kod != null
              ? String(p.s_kod)
              : ""
    ).toLowerCase();
    var q = Object.assign({}, p, { type: "coat", img: id ? "markers/coats/" + id + ".svg" : "" });
    try {
      q.__rm_nav = "countries";
    } catch (_eNav1) {}
    try {
      q.id = String(
        (p &&
          (p.id != null
            ? p.id
            : p.code2 != null
              ? p.code2
              : p.s_kod != null
                ? p.s_kod
                : p.name != null
                  ? p.name
                  : "")) ||
          "",
      ).trim();
    } catch (_eId1) {}
    if (typeof window.rmBindPopup === "function")
      window.rmBindPopup(
        layer,
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
    else
      layer.bindPopup(
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(q) : "<b>" + String(q.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
  } catch (_e) {
    if (typeof window.rmBindPopup === "function")
      window.rmBindPopup(
        layer,
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(p) : "<b>" + String(p.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
    else
      layer.bindPopup(
        window.rmUniversalPopupHtml ? window.rmUniversalPopupHtml(p) : "<b>" + String(p.name || "") + "</b>",
        { maxWidth: 360, autoPan: false, closeButton: true, closeOnClick: false },
      );
  }
}
function style_stredy_1_0() {
  return { pane: "pane_stredy_1", interactive: true };
}
function style_coaty_1_0() {
  return { pane: "pane_coaty_1", interactive: true };
}
/* Small flags and coats of arms come from one ready-made sheet per kind, not
   from some 250 files. Both Earth projections share it. The separate, larger
   pictures are only for a closer view. */
window.rmIconSheet=(function(){
 var version='?v=20261229-1',sheets={};
 return function(kind,changed){
  var s=sheets[kind];
  if(!s){
   s=sheets[kind]={image:new Image(),items:null,done:false,height:60,waiting:[]};
   var left=2,failed=false,step=function(ok){
    failed=failed||!ok;if(--left)return;
    s.done=true;if(!failed)s.items=window.rmIconSheets&&window.rmIconSheets[kind]||null;
    s.waiting.splice(0).forEach(function(call){call();});
   };
   s.image.onload=function(){step(true);};s.image.onerror=function(){step(false);};s.image.src=kind+'-icons.webp'+version;
   window.rmLoadScriptOnce('icon-sheets.js'+version,function(ok){step(ok!==false);});
  }
  if(changed&&!s.done)s.waiting.push(changed);
  return s;
 };
})();
// One icon cut from the sheet as an address for an <img>, or null without one.
window.rmIconPicture=(function(){
 var pictures=new Map();
 return function(kind,name){
  var key=kind+'/'+name;
  if(!pictures.has(key))pictures.set(key,new Promise(function(resolve){
   function cut(){
    var s=window.rmIconSheet(kind),at=s.items&&s.items[name];if(!at)return resolve(null);
    var c=document.createElement('canvas');c.width=at[2];c.height=at[3];
    c.getContext('2d').drawImage(s.image,at[0],at[1],at[2],at[3],0,0,at[2],at[3]);
    c.toBlob(function(blob){resolve(blob?URL.createObjectURL(blob):null);});
   }
   if(window.rmIconSheet(kind,cut).done)cut();
  }));
  return pictures.get(key);
 };
})();
function rmIconUrl(folder, id, ext) {
  if (!id) return "";
  try {
    id = String(id).toLowerCase();
  } catch (_e) {}
  var u = "markers/" + folder + "/" + id;
  if (!/\.png$/i.test(u) && ext) u += ext;
  return u;
}
function rmBindZoomIconLayers() {
  if (rmBindZoomIconLayers._bound) return;
  rmBindZoomIconLayers._bound = true;
  try {
    map.on("zoomend", function () {
      try {
        var zoom = map.getZoom();
        var size = calculateSize(zoom);
        function upd(geo, prop, folder, ext) {
          if (!geo || !geo.eachLayer) return;
          geo.eachLayer(function (l) {
            try {
              var id = l && l.feature && l.feature.properties ? l.feature.properties[prop] : null;
              try {
                if (id != null) id = String(id).toLowerCase();
              } catch (_e) {}
              if (!id) return;
              var iconUrl = rmIconUrl(folder, id, ext);
              var ico = createCustomIcon(iconUrl, size);
              if (l.setIcon) l.setIcon(ico);
            } catch (_e2) {}
          });
        }
        upd(window.layer_centroids_map, "s_flags", "flags", ".png");
        upd(window.layer_coaty_1, "s_coats", "coats", ".png");
        upd(window.layer_centroids_spheres_flags, "s_flags", "flags", ".png");
        upd(window.layer_coaty_spheres, "s_coats", "coats", ".png");
      } catch (_e1) {}
    });
  } catch (_e0) {}
}
var layer_centroids_map=rmEarthFlatGroup(json_flags,'flags');
var layer_coaty_1=rmEarthFlatGroup(json_coats,'coats');
var layer_centroids_spheres_flags = null;
function rmInit_centroids_spheres_flags() {
  try {
    if (window.layer_centroids_spheres_flags) return window.layer_centroids_spheres_flags;
    if (typeof json_centroids_spheres === "undefined" || !json_centroids_spheres) return null;
    window.layer_centroids_spheres_flags = new RMCore.geoJson(json_centroids_spheres, {
      attribution: 'Natural Earth | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
      interactive: true,
      layerName: "layer_centroids_spheres_flags",
      onEachFeature: pop_stredy_1,
      pointToLayer: function (feature, latlng) {
        var id = feature && feature.properties ? feature.properties.s_flags : null;
        try {
          if (id != null) id = String(id).toLowerCase();
        } catch (_e) {}
        if (!id) return null;
        var iconUrl = rmIconUrl("flags", id, ".png");
        var size = calculateSize(map.getZoom());
        return RMCore.marker(latlng, { icon: createCustomIcon(iconUrl, size), keyboard: false, bubblingMouseEvents: false });
      },
    });
    try {
      layer_centroids_spheres_flags = window.layer_centroids_spheres_flags;
    } catch (_e1) {}
    rmBindZoomIconLayers();
    return window.layer_centroids_spheres_flags;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_centroids_spheres_flags = rmInit_centroids_spheres_flags;
  window.layer_centroids_spheres_flags = layer_centroids_spheres_flags;
} catch (_e) {}
var layer_coaty_spheres = null;
function rmInit_coaty_spheres() {
  try {
    if (window.layer_coaty_spheres) return window.layer_coaty_spheres;
    if (typeof json_centroids_spheres === "undefined" || !json_centroids_spheres) return null;
    window.layer_coaty_spheres = new RMCore.geoJson(json_centroids_spheres, {
      attribution: 'Natural Earth | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
      interactive: true,
      layerName: "layer_coaty_spheres",
      onEachFeature: pop_coaty_1,
      pointToLayer: function (feature, latlng) {
        var id = feature && feature.properties ? feature.properties.s_coats : null;
        try {
          if (id != null) id = String(id).toLowerCase();
        } catch (_e) {}
        if (!id) return null;
        var iconUrl = rmIconUrl("coats", id, ".png");
        var size = calculateSize(map.getZoom());
        return RMCore.marker(latlng, { icon: createCustomIcon(iconUrl, size), keyboard: false, bubblingMouseEvents: false });
      },
    });
    try {
      layer_coaty_spheres = window.layer_coaty_spheres;
    } catch (_e1) {}
    rmBindZoomIconLayers();
    return window.layer_coaty_spheres;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_coaty_spheres = rmInit_coaty_spheres;
  window.layer_coaty_spheres = layer_coaty_spheres;
} catch (_e) {}
var layer_country_codes = new RMCore.geoJson(json_flags, {
  attribution: "",
  interactive: false,
  layerName: "layer_country_codes",
  pane: "pane_world_labels",
  pointToLayer: function (feature, latlng) {
    var m = RMCore.circleMarker(latlng, {
      pane: "pane_world_labels",
      radius: 1.0,
      opacity: 0,
      fillOpacity: 0,
      interactive: false,
    });
    try {
      var code = feature && feature.properties ? feature.properties.s_kod : "";
      if (code)
        m.bindTooltip(String(code), {
          permanent: true,
          direction: "center",
          offset: [0, 0],
          opacity: 1,
          className: "rm-country-codes-tip",
        });
    } catch (_e) {}
    return m;
  },
});
try {
  window.layer_country_codes = layer_country_codes;
} catch (_e) {}
var rmCountryNameMarkers = [];
function rmSyncSelectedCountryNames() {
  var selectedKey = selectedLayer && selectedLayer.feature ? rmCountryFeatureKey(selectedLayer.feature) : "";
  for (var ni = 0; ni < rmCountryNameMarkers.length; ni++) {
    var marker = rmCountryNameMarkers[ni];
    var tip = marker.getTooltip && marker.getTooltip();
    var el = tip && tip.getElement && tip.getElement();
    if (!el) continue;
    var active = !!selectedKey && rmCountryFeatureKey(marker.feature) === selectedKey;
    el.classList.toggle("rm-earth-selected-label", active);
  }
}
function rmSyncSelectedCityLabel(layer, active) {
  try {
    var label = layer && layer.__rmLabel;
    var el = label && label.getElement && label.getElement();
    if (el && el.classList) el.classList.toggle("rm-earth-selected-label", !!active);
  } catch (_e) {}
}
function rmMakeStredy2(layerName){return RMCore.layerGroup();}
function rmMakeCodeLabels(propName, layerName) {
  return new RMCore.geoJson(json_flags, {
    attribution: "",
    interactive: false,
    layerName: layerName,
    pane: "pane_world_labels",
    pointToLayer: function (feature, latlng) {
      var m = RMCore.circleMarker(latlng, {
        pane: "pane_world_labels",
        radius: 1.0,
        opacity: 0,
        fillOpacity: 0,
        interactive: false,
      });
      try {
        var p = feature && feature.properties ? feature.properties : {};
        var v = "";
        if (propName === "code2") {
          if (p.code2 != null) v = String(p.code2);
          else if (p.s_kod != null) v = String(p.s_kod);
        } else if (propName === "code3") {
          if (p.code3 != null) v = String(p.code3);
          else if (p.s_kod3 != null) v = String(p.s_kod3);
        } else {
          if (p[propName] != null) v = String(p[propName]);
        }
        v = String(v || "").trim();
        if (v) {
          if (propName === "code2")
            m.bindTooltip(v, {
              permanent: true,
              direction: "center",
              offset: [0, -8],
              opacity: 1,
              className: "rm-code-tip rm-code2",
            });
          else if (propName === "code3")
            m.bindTooltip(v, {
              permanent: true,
              direction: "center",
              offset: [0, 8],
              opacity: 1,
              className: "rm-code-tip rm-code3",
            });
          else
            m.bindTooltip(v, {
              permanent: true,
              direction: "center",
              offset: [0, 0],
              opacity: 1,
              className: "rm-code-tip",
            });
        }
      } catch (_e) {}
      return m;
    },
  });
}
var layer_codes_code2 = rmMakeCodeLabels("code2", "layer_codes_code2");
var layer_codes_code3 = rmMakeCodeLabels("code3", "layer_codes_code3");
try {
  window.layer_codes_code2 = layer_codes_code2;
  window.layer_codes_code3 = layer_codes_code3;
} catch (_e) {}
var layer_stredy_2_countries = rmMakeStredy2("layer_stredy_2_countries");
var layer_stredy_2_eez = rmMakeStredy2("layer_stredy_2_eez");
try {
  window.layer_stredy_2_countries = layer_stredy_2_countries;
  window.layer_stredy_2_eez = layer_stredy_2_eez;
} catch (_e) {}
var rmIceBounds = RMCore.latLngBounds(
  RMCore.latLng(-85.05112877996991, -179.99166666676328),
  RMCore.latLng(83.65121126604203, 179.99166666676334),
);
var layer_earth_hs = rmEarthTileHandle("/tiles/earth_hs/{z}/{x}/{y}.png", {
  className: "earth_hs",
  maxNativeZoom: 7,
  maxZoom: 20,
  noWrap: true,
  pane: "pane_world_hs",
  attribution: "",
});
try {
  window.layer_earth_hs = layer_earth_hs;
} catch (_e) {}
var layer_earth_ice_hs = rmEarthTileHandle("/tiles/ice_hs/{z}/{x}/{y}.png", {
  className: "ice_hs",
  maxNativeZoom: 8,
  maxZoom: 20,
  noWrap: true,
  bounds: rmIceBounds,
  pane: "pane_ice_hs",
  zIndex: 11,
  attribution: "",
});
try {
  window.layer_earth_ice_hs = layer_earth_ice_hs;
} catch (_e) {}
var layer_earth_ice = (function () {
  var urlWebp = "/tiles/ice/{z}/{x}/{y}.webp";
  var urlPng = "/tiles/ice/{z}/{x}/{y}.png";
  var usedFallback = false;
  var ly = rmEarthTileHandle(urlWebp, {
    maxNativeZoom: 9,
    maxZoom: 20,
    noWrap: true,
    bounds: rmIceBounds,
    pane: "pane_ice",
    attribution: "",
  });
  try {
    ly.on("tileerror", function (ev) {
      try {
        if (usedFallback) return;
        usedFallback = true;
        var tile = ev && ev.tile ? ev.tile : null;
        if (tile && tile.src && tile.src.indexOf("/tiles/ice/") !== -1 && tile.src.endsWith(".webp")) {
          tile.src = tile.src.slice(0, -5) + ".png";
        }
        try {
          if (ly && ly.setUrl) ly.setUrl(urlPng);
        } catch (_e0) {}
      } catch (_e1) {}
    });
  } catch (_e2) {}
  return ly;
})();
try {
  if (window.layer_earth_ice && window.layer_earth_ice.on) window.layer_earth_ice.on("add", __icePulse);
} catch (_e) {}
try {
  window.layer_earth_ice = layer_earth_ice;
} catch (_e) {}
var layer_earth_plates = RMCore.geoJSON(null, {
  interactive: false,
  pane: "pane_world_plates",
  style: function () {
    return {
      color: "#888",
      weight: 3,
      opacity: 1,
      fill: false,
      fillOpacity: 0,
    };
  },
});
try {
  window.layer_earth_plates = layer_earth_plates;
} catch (_e) {}
var __rmEarthPlatesLoaded = false;
function rmEnsureEarthPlates(cb) {
  try {
    if (__rmEarthPlatesLoaded && window.json_plates) {
      if (cb) cb(true);
      return;
    }
    if (window.json_plates) {
      __rmEarthPlatesLoaded = true;
      if (cb) cb(true);
      return;
    }
    if (typeof window.rmLoadScriptOnce === "function") {
      window.rmLoadScriptOnce("data/plates.js", function () {
        try {
          if (window.json_plates) __rmEarthPlatesLoaded = true;
        } catch (_e0) {}
        if (cb) cb(!!window.json_plates);
      });
      return;
    }
    if (cb) cb(false);
  } catch (_e) {
    if (cb) cb(false);
  }
}
function rmEarthPlatesSet(on) {
  try {
    on = !!on;
    if (!window.__rmGroups || !window.__rmGroups.earth || !window.layer_earth_plates) return;
    if (!on) {
      try {
        window.__rmGroups.earth.removeLayer(window.layer_earth_plates);
      } catch (_e0) {}
      return;
    }
    rmEnsureEarthPlates(function (ok) {
      try {
        if (!ok || !window.json_plates) return;
        try {
          window.layer_earth_plates.clearLayers();
        } catch (_e1) {}
        try {
          window.layer_earth_plates.addData(window.json_plates);
        } catch (_e2) {}
        try {
          window.__rmGroups.earth.addLayer(window.layer_earth_plates);
        } catch (_e3) {}
      } catch (_e4) {}
    });
  } catch (_e) {}
}
try {
  window.rmEarthPlatesSet = rmEarthPlatesSet;
} catch (_e) {}
var layer_earth_volcanos = RMCore.geoJSON(null, {
  attribution: "",
  interactive: true,
  pane: "pane_world_volcanos",
  pointToLayer: function (_f, ll) {
    try {
      var size = 28;
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">' +
        '<path d="M12 52 L28 18 L36 18 L52 52 Z" fill="#d35c2a" stroke="#111" stroke-width="3" />' +
        '<path d="M26 26 C30 22 34 22 38 26" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" />' +
        '<path d="M34 10 C38 8 42 12 40 16 C38 20 44 22 44 26" fill="none" stroke="#444" stroke-width="3" stroke-linecap="round" />' +
        "</svg>";
      return RMCore.marker(ll, {
        icon: RMCore.divIcon({
          html: svg,
          className: "rm-earth-svg rm-volcano",
          iconSize: [size, size],
          iconAnchor: [size / 2, size],
        }),
      });
    } catch (_e) {
      return RMCore.marker(ll);
    }
  },
});
try {
  window.layer_earth_volcanos = layer_earth_volcanos;
} catch (_e) {}
var __rmEarthVolcanosLoaded = false;
function rmEnsureEarthVolcanos(cb) {
  try {
    if (__rmEarthVolcanosLoaded && window.json_volcanos) {
      if (cb) cb(true);
      return;
    }
    if (window.json_volcanos) {
      __rmEarthVolcanosLoaded = true;
      if (cb) cb(true);
      return;
    }
    if (typeof window.rmLoadScriptOnce === "function") {
      window.rmLoadScriptOnce("data/volcanos.js", function () {
        try {
          if (window.json_volcanos) __rmEarthVolcanosLoaded = true;
        } catch (_e0) {}
        if (cb) cb(!!window.json_volcanos);
      });
      return;
    }
    if (cb) cb(false);
  } catch (_e) {
    if (cb) cb(false);
  }
}
function rmEarthVolcanosSet(on) {
  try {
    on = !!on;
    if (!window.__rmGroups || !window.__rmGroups.earth || !window.layer_earth_volcanos) return;
    if (!on) {
      try {
        window.__rmGroups.earth.removeLayer(window.layer_earth_volcanos);
      } catch (_e0) {}
      return;
    }
    rmEnsureEarthVolcanos(function (ok) {
      try {
        if (!ok || !window.json_volcanos) return;
        try {
          window.layer_earth_volcanos.clearLayers();
        } catch (_e1) {}
        try {
          window.layer_earth_volcanos.addData(window.json_volcanos);
        } catch (_e2) {}
        try {
          window.__rmGroups.earth.addLayer(window.layer_earth_volcanos);
        } catch (_e3) {}
      } catch (_e4) {}
    });
  } catch (_e) {}
}
try {
  window.rmEarthVolcanosSet = rmEarthVolcanosSet;
} catch (_e) {}
var layer_earth_hemi_black = rmEarthImageHandle(
  "./images/hemisphere_black.svg",
  [
    [-85.05112878, -180],
    [85.05112878, 180],
  ],
  {
    attribution: "",
    opacity: 1,
    interactive: false,
    pane: "pane_hemisphere",
  },
);
var layer_earth_labels_svg = RMCore.layerGroup([]);
var layer_earth_labels = RMCore.layerGroup([]);
try {
  if (typeof CartoDB_PositronOnlyLabels !== "undefined" && CartoDB_PositronOnlyLabels)
    layer_earth_labels.addLayer(CartoDB_PositronOnlyLabels);
} catch (_e1) {}
try {
  window.layer_earth_labels_svg = layer_earth_labels_svg;
} catch (_e3) {}
try {
  window.layer_earth_labels = layer_earth_labels;
} catch (_e4) {}
window.rmEarthLabelsUpdate = function () {
  try {
    if (window.layer_earth_labels_svg && typeof window.layer_earth_labels_svg.clearLayers === "function")
      window.layer_earth_labels_svg.clearLayers();
  } catch (_e) {}
};
var layer_earth_base = rmEarthTileHandle("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
  maxNativeZoom: 17,
  maxZoom: 17,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
  attribution:
    'Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap (CC-BY-SA) | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
});
try {
  window.layer_earth_base = layer_earth_base;
} catch (_e0) {}
var layer_earth_map = RMCore.layerGroup([layer_earth_base, layer_earth_hemi_black]);
try {
  window.layer_earth_map = layer_earth_map;
} catch (_e) {}
var layer_earth_base_photo = rmEarthTileHandle(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxNativeZoom: 19,
    maxZoom: 19,
    noWrap: true,
    bounds: [
      [-85.0511, -180],
      [85.0511, 180],
    ],
    pane: "pane_world_bg",
    attribution:
      'Imagery © Esri, Maxar, Earthstar Geographics | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  },
);
var layer_earth_base_osm = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxNativeZoom: 19,
  maxZoom: 19,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
  attribution: '© OSM | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
});
var layer_earth_base_night = rmEarthTileHandle(
  "/tiles/nasanight/{z}/{y}/{x}.jpg",
  {
    attribution: '© NASA | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
    minZoom: 1,
    maxZoom: 9,
    maxNativeZoom: 8,
    noWrap: true,
    format: "jpg",
    time: "",
    tilematrixset: "GoogleMapsCompatible_Level",
    bounds: [
      [-85.0511, -180],
      [85.0511, 180],
    ],
    pane: "pane_world_bg",
  },
);
var layer_earth_base_light = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {attribution:'© OpenStreetMap contributors',className:'rm-earth-light-tiles',maxNativeZoom:19,maxZoom:19,noWrap:true,pane:"pane_world_bg"});
var layer_earth_base_dark = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution:
    '© OpenStreetMap contributors | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  className: "rm-earth-dark-tiles",
  maxNativeZoom: 19,
  maxZoom: 19,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
});
var layer_earth_base_topo = rmEarthTileHandle("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
  maxZoom: 17,
  maxNativeZoom: 17,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
  attribution:
    'Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap (CC-BY-SA) | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
});
var layer_earth_base_rail = rmEarthTileHandle("https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png", { maxNativeZoom: 19, maxZoom: 19, noWrap: true, pane: "pane_world_bg", attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Map style: &copy; <a href="https://www.openrailwaymap.org">OpenRailwayMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)' });
var layer_earth_base_hot = rmEarthTileHandle("https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", { maxNativeZoom: 19, maxZoom: 19, noWrap: true, pane: "pane_world_bg", attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a> hosted by <a href="https://openstreetmap.fr/">OpenStreetMap France</a>' });
function rmWeatherMapTime() { var d = new Date(); return d.toISOString().slice(0, 13).replace(/[-T:]/g, ""); }
function rmWeatherMapUrl(z, x, y) { return "https://weathermaps.weatherapi.com/tmp2m/tiles/" + rmWeatherMapTime() + "/" + z + "/" + x + "/" + y + ".png"; }
var layer_earth_base_weather = rmEarthTileHandle(rmWeatherMapUrl("{z}", "{x}", "{y}"), { maxNativeZoom: 8, maxZoom: 16, noWrap: true, pane: "pane_world_bg", opacity: 0.75, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.weatherapi.com/">WeatherAPI.com</a>' });
var rmWeatherMapRefreshStamp = rmWeatherMapTime();
setInterval(function () { var stamp = rmWeatherMapTime(); if (stamp === rmWeatherMapRefreshStamp) return; rmWeatherMapRefreshStamp = stamp; try { layer_earth_base_weather.setUrl(rmWeatherMapUrl("{z}", "{x}", "{y}")); layer_countries_base_weather.setUrl(rmWeatherMapUrl("{z}", "{x}", "{y}")); if (window.__rmEarthBaseKey === "weather" && typeof window.rmEarthGlobeSetBase === "function") window.rmEarthGlobeSetBase("weather"); } catch (_eWeatherRefresh) {} }, 30000);
var layer_earth_base_openfreemap = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: 'OpenFreeMap &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
var layer_earth_base_macrostrat = rmEarthTileHandle("https://tiles.macrostrat.org/carto/{z}/{x}/{y}.png", { minZoom: 0, maxNativeZoom: 22, maxZoom: 22, noWrap: true, pane: "pane_world_bg", attribution: 'Geological map: <a href="https://macrostrat.org/" target="_blank" rel="noopener">Macrostrat</a> (CC BY 4.0); original data sources' });
var layer_earth_base_openinframap = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="https://openinframap.org/copyright">OpenInfraMap</a>' });
var rmKoppenAttribution = 'Climate data: <a href="https://www.gloh2o.org/koppen/" target="_blank" rel="noopener">GloH2O / Beck et al. (2023)</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)';
var layer_earth_base_koppen = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: rmKoppenAttribution });
var rmWorldcoverAttribution = 'Land cover: &copy; ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021); <a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noopener">ESA WorldCover</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)';
function rmWorldcoverTileUrl(z, x, y) {
  z = Math.max(0, Math.min(14, Math.round(Number(z) || 0))); x = Math.round(Number(x) || 0); y = Math.round(Number(y) || 0);
  if (z >= 6) return "https://wmts.terrascope.be/?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=esa-worldcover-map-10m-2021-v2_map&STYLE=default&FORMAT=image/png&TILEMATRIXSET=EPSG:3857&TILEMATRIX=" + z + "&TILEROW=" + y + "&TILECOL=" + x + "&TIME=2021-01-01&assets=Map&colormap_name=worldcover";
  var n = Math.pow(2, z), size = 20037508.342789244, west = x / n * 2 * size - size, east = (x + 1) / n * 2 * size - size, north = size - y / n * 2 * size, south = size - (y + 1) / n * 2 * size;
  return "https://titiler.terrascope.be/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=esa-worldcover-map-10m-2021-v2_map&STYLES=&CRS=EPSG:3857&BBOX=" + [west, south, east, north].join(",") + "&WIDTH=256&HEIGHT=256&FORMAT=image/png&TIME=2021-01-01&assets=Map&colormap_name=worldcover";
}
var layer_earth_base_worldcover = rmEarthTileHandle(null, { maxNativeZoom: 14, maxZoom: 14, noWrap: true, pane: "pane_world_bg", attribution: rmWorldcoverAttribution });
layer_earth_base_worldcover.createTile = function (coords, done) { var tile = document.createElement("img"); tile.alt = ""; tile.setAttribute("role", "presentation"); tile.onload = function(){ if(done) done(null,tile); }; tile.onerror = function(e){ if(done) done(e,tile); }; tile.src = rmWorldcoverTileUrl(coords.z,coords.x,coords.y); return tile; };
try { window.rmWorldcoverTileUrl = rmWorldcoverTileUrl; } catch (_eWorldcoverUrl) {}
var rmSoilgridsAttribution = 'Soil data: <a href="https://www.isric.org/explore/soilgrids/" target="_blank" rel="noopener">ISRIC SoilGrids</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>)';
function rmSoilgridsWmsTileUrl(z, x, y) { var n = Math.pow(2, z), size = 20037508.342789244, west = x / n * 2 * size - size, east = (x + 1) / n * 2 * size - size, north = size - y / n * 2 * size, south = size - (y + 1) / n * 2 * size; return "https://maps.isric.org/mapserv?map=/map/wrb.map&SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=MostProbable&STYLES=&SRS=EPSG:3857&BBOX=" + [west, south, east, north].join(",") + "&WIDTH=256&HEIGHT=256&FORMAT=image/png&TRANSPARENT=FALSE"; }
// SoilGrids tiles are generated per XYZ tile in the Earth renderers below;
// do not call Leaflet's WMS factory here (the More Maps scene uses RMCore.Layer).
var layer_earth_base_soilgrids = rmEarthTileHandle(null, { maxNativeZoom: 12, maxZoom: 14, noWrap: true, pane: "pane_world_bg", attribution: rmSoilgridsAttribution });
var layer_earth_base_blank = rmEarthTileHandle(null,{
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
});
layer_earth_base_blank.createTile = function () {
  var tile = document.createElement("div");
  tile.style.width = "256px";
  tile.style.height = "256px";
  tile.style.background = "#071a2b";
  return tile;
};
var layer_earth_base_physical = RMCore.layerGroup([layer_earth_base]);
try {
  window.layer_earth_base_physical = layer_earth_base_physical;
} catch (_e1) {}
var layer_countries_base_physical = RMCore.layerGroup([
  rmEarthTileHandle("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxNativeZoom: 17,
    maxZoom: 17,
    noWrap: true,
    bounds: [
      [-85.0511, -180],
      [85.0511, 180],
    ],
    pane: "pane_world_bg",
    attribution:
      'Map data: © OpenStreetMap contributors, SRTM | Map style: © OpenTopoMap (CC-BY-SA) | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  }),
]);
var layer_countries_base_photo = rmEarthTileHandle(
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  {
    maxNativeZoom: 19,
    maxZoom: 19,
    noWrap: true,
    bounds: [
      [-85.0511, -180],
      [85.0511, 180],
    ],
    pane: "pane_world_bg",
    attribution:
      'Imagery © Esri, Maxar, Earthstar Geographics | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  },
);
var layer_countries_base_osm = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxNativeZoom: 19,
  maxZoom: 19,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
  attribution: '© OSM | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
});
var layer_countries_base_rail = rmEarthTileHandle("https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png", { maxNativeZoom: 19, maxZoom: 19, noWrap: true, pane: "pane_world_bg", attribution: 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Map style: &copy; <a href="https://www.openrailwaymap.org">OpenRailwayMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)' });
var layer_countries_base_hot = rmEarthTileHandle("https://a.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png", { maxNativeZoom: 19, maxZoom: 19, noWrap: true, pane: "pane_world_bg", attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, Tiles style by <a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a> hosted by <a href="https://openstreetmap.fr/">OpenStreetMap France</a>' });
var layer_countries_base_weather = rmEarthTileHandle(rmWeatherMapUrl("{z}", "{x}", "{y}"), { maxNativeZoom: 8, maxZoom: 16, noWrap: true, pane: "pane_world_bg", opacity: 0.75, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="https://www.weatherapi.com/">WeatherAPI.com</a>' });
var layer_countries_base_openfreemap = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: 'OpenFreeMap &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
var layer_countries_base_macrostrat = rmEarthTileHandle("https://tiles.macrostrat.org/carto/{z}/{x}/{y}.png", { minZoom: 0, maxNativeZoom: 22, maxZoom: 22, noWrap: true, pane: "pane_world_bg", attribution: 'Geological map: <a href="https://macrostrat.org/" target="_blank" rel="noopener">Macrostrat</a> (CC BY 4.0); original data sources' });
var layer_countries_base_openinframap = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="https://openinframap.org/copyright">OpenInfraMap</a>' });
var layer_countries_base_koppen = rmEarthTileHandle(null, { noWrap: true, pane: "pane_world_bg", attribution: rmKoppenAttribution });
var layer_countries_base_worldcover = rmEarthTileHandle(null, { maxNativeZoom: 14, maxZoom: 14, noWrap: true, pane: "pane_world_bg", attribution: rmWorldcoverAttribution });
layer_countries_base_worldcover.createTile = layer_earth_base_worldcover.createTile;
var layer_countries_base_soilgrids = rmEarthTileHandle(null, { maxNativeZoom: 12, maxZoom: 14, noWrap: true, pane: "pane_world_bg", attribution: rmSoilgridsAttribution });
var layer_countries_base_night = rmEarthTileHandle(
  "/tiles/nasanight/{z}/{y}/{x}.jpg",
  {
    attribution: '© NASA | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
    minZoom: 1,
    maxZoom: 9,
    maxNativeZoom: 8,
    noWrap: true,
    format: "jpg",
    time: "",
    tilematrixset: "GoogleMapsCompatible_Level",
    bounds: [
      [-85.0511, -180],
      [85.0511, 180],
    ],
    pane: "pane_world_bg",
  },
);
var layer_countries_base_light = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {attribution:'© OpenStreetMap contributors',className:'rm-earth-light-tiles',maxNativeZoom:19,maxZoom:19,noWrap:true,pane:"pane_world_bg"});
var layer_countries_base_dark = rmEarthTileHandle("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution:
    '© OpenStreetMap contributors | <a href="/credits.html" target="_blank" rel="noopener">&copy;</a>',
  className: "rm-earth-dark-tiles",
  maxNativeZoom: 19,
  maxZoom: 19,
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
});
var layer_countries_base_blank = rmEarthTileHandle(null,{
  noWrap: true,
  bounds: [
    [-85.0511, -180],
    [85.0511, 180],
  ],
  pane: "pane_world_bg",
});
layer_countries_base_blank.createTile = function () {
  var tile = document.createElement("div");
  tile.style.width = "256px";
  tile.style.height = "256px";
  tile.style.background = "#071a2b";
  return tile;
};
var layer_countries_background_map = RMCore.layerGroup([]);
try {
  window.layer_countries_background_map = layer_countries_background_map;
} catch (_eCountriesBg0) {}
function rmSetCountriesBackgroundBase(key) {
  try {
    try {
      var activeEarthViewIds = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      if (activeEarthViewIds.indexOf("1") !== -1 || activeEarthViewIds.indexOf("8") !== -1) return;
    } catch (_eCountriesMode) {}
    key = String(key || "physical").toLowerCase();
    if (key === "natgeo" || key === "tourist") key = "osm";
    if (key !== "photo" && key !== "osm" && key !== "night" && key !== "dark" && key !== "light" && key !== "blank" && key !== "rail" && key !== "hot" && key !== "weather" && key !== "openfreemap" && key !== "macrostrat" && key !== "openinframap" && key !== "soilgrids" && key !== "koppen" && key !== "worldcover") key = "physical";
    var base =
      key === "photo"
        ? layer_countries_base_photo
        : key === "osm"
          ? layer_countries_base_osm
          : key === "rail"
            ? layer_countries_base_rail
            : key === "hot"
              ? layer_countries_base_hot
              : key === "weather"
                ? layer_countries_base_weather
                  
                    : key === "openfreemap"
                      ? layer_countries_base_openfreemap
                      : key === "macrostrat"
                        ? layer_countries_base_macrostrat
                        : key === "openinframap"
                          ? layer_countries_base_openinframap
                          : key === "soilgrids"
                            ? layer_countries_base_soilgrids
                            : key === "koppen"
                              ? layer_countries_base_koppen
                              : key === "worldcover"
                                ? layer_countries_base_worldcover
                : key === "night"
                  ? layer_countries_base_night
            : key === "dark"
              ? layer_countries_base_dark : key === "light" ? layer_countries_base_light
              : key === "blank"
                ? layer_countries_base_blank
                : layer_countries_base_physical;
    try {
      if (
        window.__rmCountriesBaseKey === key &&
        layer_countries_background_map.hasLayer &&
        layer_countries_background_map.hasLayer(base)
      ) {
        if (key === "rail") {
          try { if (!layer_countries_background_map.hasLayer(layer_countries_base_dark)) layer_countries_background_map.addLayer(layer_countries_base_dark); } catch (_eRailDarkSame) {}
          try { if (!layer_countries_background_map.hasLayer(layer_countries_base_rail)) layer_countries_background_map.addLayer(layer_countries_base_rail); } catch (_eRailSame) {}
        }
        if (key === "weather") {
          try { if (!layer_countries_background_map.hasLayer(layer_countries_base_osm)) layer_countries_background_map.addLayer(layer_countries_base_osm); } catch (_eWeatherOsmSame) {}
          try { if (layer_countries_background_map.hasLayer(layer_countries_base_weather)) layer_countries_background_map.removeLayer(layer_countries_base_weather); layer_countries_background_map.addLayer(layer_countries_base_weather); } catch (_eWeatherTopSame) {}
        }
        try {
          rmRefreshCountriesMercatorFillOpacity();
        } catch (_eRefreshSame) {}
        return;
      }
    } catch (_eSame) {}
    try {
      layer_countries_background_map.clearLayers();
    } catch (_e0) {}
    if (key === "weather") {
      try { layer_countries_background_map.addLayer(layer_countries_base_osm); layer_countries_background_map.addLayer(base); } catch (_eWeatherOsm) {}
    } else if (key === "rail") {
      try { layer_countries_background_map.addLayer(layer_countries_base_dark); layer_countries_background_map.addLayer(layer_countries_base_rail); } catch (_eRailBase) {}
    } else {
      try { layer_countries_background_map.addLayer(base); } catch (_e1) {}
    }
    try {
      window.__rmCountriesBaseKey = key;
    } catch (_e2) {}
    try {
      rmRefreshCountriesMercatorFillOpacity();
    } catch (_e4) {}
  } catch (_e) {}
}
function rmSyncCountriesBackgroundVisibility(name) {
  try {
    name =
      name || (typeof window !== "undefined" && window.__rmLastBasemapName ? String(window.__rmLastBasemapName) : "");
    var globeOn = false;
    try {
      globeOn =
        String(new URLSearchParams(location.search || "").get("v") || "")
          .split("-")
          .indexOf("1") !== -1;
    } catch (_eG) {
      globeOn = false;
    }
    var on = String(name || "") === "Countries" && !globeOn;
    if (on) {
      try {
        if (typeof window.rmSetCountriesBackgroundBase === "function")
          window.rmSetCountriesBackgroundBase(window.__rmCountriesBaseKey || window.__rmEarthBaseKey || "physical");
      } catch (_eB) {}
      if (map && !map.hasLayer(layer_countries_background_map)) map.addLayer(layer_countries_background_map);
    } else if (map && map.hasLayer(layer_countries_background_map)) map.removeLayer(layer_countries_background_map);
  } catch (_e) {}
}
try {
  window.rmSetCountriesBackgroundBase = rmSetCountriesBackgroundBase;
  window.rmSyncCountriesBackgroundVisibility = rmSyncCountriesBackgroundVisibility;
  rmSetCountriesBackgroundBase("osm");
} catch (_eCountriesBg1) {}
try {
  map &&
    map.on &&
    map.on("baselayerchange", function (ev) {
      try {
        rmSyncCountriesBackgroundVisibility(ev && ev.name);
      } catch (_e) {}
    });
} catch (_eCountriesBg2) {}
try {
  setTimeout(function () {
    try {
      rmSyncCountriesBackgroundVisibility();
    } catch (_e) {}
  }, 0);
} catch (_eCountriesBg3) {}
function rmSyncEarthHillshade() {
  try {
    if (!layer_earth_hs || !layer_earth_base_physical) return;
    try {
      var root = window.__rmGroups && window.__rmGroups.earth ? window.__rmGroups.earth : null;
      if (root && root.hasLayer && root.hasLayer(layer_earth_hs)) root.removeLayer(layer_earth_hs);
    } catch (_eRoot) {}
    var key = "physical";
    try {
      key = String(window.__rmEarthBaseKey || __rmEarthBaseKey || "physical").toLowerCase();
    } catch (_eKey) {}
    var usesEarthTiles = false;
    try {
      usesEarthTiles = !!(layer_earth_base_physical.hasLayer && layer_earth_base_physical.hasLayer(layer_earth_base));
    } catch (_eHas) {}
    var shouldShow = false;
    if (shouldShow) {
      try {
        if (!layer_earth_base_physical.hasLayer(layer_earth_hs)) layer_earth_base_physical.addLayer(layer_earth_hs);
      } catch (_eAdd) {}
    } else {
      try {
        if (layer_earth_base_physical.hasLayer(layer_earth_hs)) layer_earth_base_physical.removeLayer(layer_earth_hs);
      } catch (_eRem) {}
    }
  } catch (_e) {}
}
try {
  window.rmSyncEarthHillshade = rmSyncEarthHillshade;
} catch (_eHs) {}
function rmEarthPhysicalZoomUpdate(z) {
  try {
    if (typeof z !== "number") {
      try {
        if (window.map && typeof window.map.getZoom === "function") z = window.map.getZoom();
      } catch (_eZ0) {}
    }
    var useTopo = true;
    if (!layer_earth_base_physical) return;
    if (useTopo) {
      try {
        if (layer_earth_base_physical.hasLayer(layer_earth_base))
          layer_earth_base_physical.removeLayer(layer_earth_base);
      } catch (_eA0) {}
      try {
        if (!layer_earth_base_physical.hasLayer(layer_earth_base_topo))
          layer_earth_base_physical.addLayer(layer_earth_base_topo);
      } catch (_eA1) {}
    } else {
      try {
        if (layer_earth_base_physical.hasLayer(layer_earth_base_topo))
          layer_earth_base_physical.removeLayer(layer_earth_base_topo);
      } catch (_eB0) {}
      try {
        if (!layer_earth_base_physical.hasLayer(layer_earth_base)) layer_earth_base_physical.addLayer(layer_earth_base);
      } catch (_eB1) {}
    }
    try {
      rmSyncEarthHillshade();
    } catch (_eHs0) {}
  } catch (_e) {}
}
try {
  window.rmEarthPhysicalZoomUpdate = rmEarthPhysicalZoomUpdate;
} catch (_e2) {}
var __rmEarthBaseKey = null;
function rmEarthGlobeIsActive() {
  try {
    var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
    if (ids.indexOf("1") !== -1 || ids.indexOf("8") !== -1) return true;
    var group = window.__rmGroups && window.__rmGroups.earth;
    var layers = [window.layer_earth_globe, window.layer_countries_globe, window.layer_eez_globe];
    for (var i = 0; i < layers.length; i++) {
      if (layers[i] && group && typeof group.hasLayer === "function" && group.hasLayer(layers[i])) return true;
    }
  } catch (_eEarthGlobeActive) {}
  return false;
}
try { window.rmEarthGlobeIsActive = rmEarthGlobeIsActive; } catch (_eEarthGlobeActiveExport) {}
function rmSetEarthBase(key) {
  try {
    key = String(key || "physical").toLowerCase();
    if (key === "natgeo" || key === "tourist") key = "osm";
    if (key !== "photo" && key !== "osm" && key !== "night" && key !== "dark" && key !== "light" && key !== "topo" && key !== "blank" && key !== "rail" && key !== "hot" && key !== "weather" && key !== "openfreemap" && key !== "macrostrat" && key !== "openinframap" && key !== "soilgrids" && key !== "koppen" && key !== "worldcover")
      key = "physical";
    var base =
      key === "photo"
        ? layer_earth_base_photo
        : key === "osm"
          ? layer_earth_base_osm
          : key === "night"
            ? layer_earth_base_night
            : key === "dark"
              ? layer_earth_base_dark : key === "light" ? layer_earth_base_light
              : key === "topo"
                ? layer_earth_base_topo
                : key === "rail"
                  ? layer_earth_base_rail
                  : key === "hot"
                    ? layer_earth_base_hot
                    : key === "weather"
                      ? layer_earth_base_weather
                        
                          : key === "openfreemap"
                            ? layer_earth_base_openfreemap
                            : key === "macrostrat"
                              ? layer_earth_base_macrostrat
                              : key === "openinframap"
                                ? layer_earth_base_openinframap
                                : key === "soilgrids"
                                  ? layer_earth_base_soilgrids
                                  : key === "koppen"
                                    ? layer_earth_base_koppen
                                    : key === "worldcover"
                                      ? layer_earth_base_worldcover
                      : key === "blank"
                  ? layer_earth_base_blank
                  : layer_earth_base_physical;
    var earthGlobeMode = rmEarthGlobeIsActive();
    if (earthGlobeMode) {
      if (key === "worldcover") { key = "physical"; base = layer_earth_base_physical; }
      __rmEarthBaseKey = key;
      try { window.__rmEarthBaseKey = key; } catch (_eEarthGlobal) {}
      try { if (typeof window.rmEarthGlobeSetBase === "function") window.rmEarthGlobeSetBase(key); } catch (_eEarthGlobe) {}
      // Countries and Countries and Seas use separate globe layers, each with
      // its own base sphere. Keep both in sync or the EEZ sphere can keep
      // drawing the previous (often black Blank) texture over the new base.
      try {
        if (typeof window.rmCountriesGlobeSetBase === "function") window.rmCountriesGlobeSetBase(key);
        else {
          if (window.layer_countries_globe && typeof window.layer_countries_globe.setBaseKey === "function")
            window.layer_countries_globe.setBaseKey(key);
          if (window.layer_eez_globe && typeof window.layer_eez_globe.setBaseKey === "function")
            window.layer_eez_globe.setBaseKey(key);
        }
      } catch (_eCountriesGlobe) {}
      // The basemap picker writes its URL state just after this function runs.
      // Reapply from the settled URL as well, so the active globe renderer cannot
      // keep a stale texture if another view-state sync races the click handler.
      try {
        [0, 120, 500].forEach(function (delay) {
          setTimeout(function () {
            try {
              var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
              var baseIds = { "31": "physical", "32": "photo", "33": "osm", "34": "night", "35": "dark", "62": "light", "36": "blank", "39": "rail", "41": "hot", "42": "weather", "45": "openfreemap", "46": "macrostrat", "47": "openinframap", "48": "soilgrids", "49": "koppen" };
              var urlKey = "";
              for (var idIndex = 0; idIndex < ids.length; idIndex++) if (baseIds[ids[idIndex]]) { urlKey = baseIds[ids[idIndex]]; break; }
              if (!urlKey || !rmEarthGlobeIsActive()) return;
              window.__rmEarthBaseKey = urlKey;
              window.__rmCountriesBaseKey = urlKey;
              if (window.layer_earth_globe && typeof window.layer_earth_globe.setBase === "function")
                window.layer_earth_globe.setBase(urlKey);
              if (typeof window.rmCountriesGlobeSetBase === "function") window.rmCountriesGlobeSetBase(urlKey);
              else {
                if (window.layer_countries_globe && typeof window.layer_countries_globe.setBaseKey === "function")
                  window.layer_countries_globe.setBaseKey(urlKey);
                if (window.layer_eez_globe && typeof window.layer_eez_globe.setBaseKey === "function")
                  window.layer_eez_globe.setBaseKey(urlKey);
              }
            } catch (_eSettledGlobeBase) {}
          }, delay);
        });
      } catch (_eScheduleGlobeBase) {}
      return;
    }
    var sameBase = false;
    try {
      sameBase =
        __rmEarthBaseKey === key &&
        window.layer_earth_map &&
        window.layer_earth_map.hasLayer &&
        window.layer_earth_map.hasLayer(base);
    } catch (_eSame) {
      sameBase = false;
    }
    if (sameBase) {
      if (key === "rail") {
        try { if (!window.layer_earth_map.hasLayer(layer_earth_base_dark)) window.layer_earth_map.addLayer(layer_earth_base_dark); } catch (_eRailDarkSame) {}
        try { if (!window.layer_earth_map.hasLayer(layer_earth_base_rail)) window.layer_earth_map.addLayer(layer_earth_base_rail); } catch (_eRailSame) {}
      }
      if (key === "weather") {
        try { if (!window.layer_earth_map.hasLayer(layer_earth_base_osm)) window.layer_earth_map.addLayer(layer_earth_base_osm); } catch (_eWeatherOsmSame) {}
        try { if (window.layer_earth_map.hasLayer(layer_earth_base_weather)) window.layer_earth_map.removeLayer(layer_earth_base_weather); window.layer_earth_map.addLayer(layer_earth_base_weather); } catch (_eWeatherTopSame) {}
      }
      try {
        if (key === "physical" && typeof window.rmEarthPhysicalZoomUpdate === "function")
          window.rmEarthPhysicalZoomUpdate(window.map && window.map.getZoom ? window.map.getZoom() : undefined);
      } catch (_eSamePZ) {}
      try {
        rmSyncEarthHillshade();
      } catch (_eSameHs) {}
      try {
        if (typeof window.rmSetCountriesBackgroundBase === "function") window.rmSetCountriesBackgroundBase(key);
      } catch (_eSameCB) {}
      try {
        if (typeof window.rmSyncCountriesOutlineTiles === "function") window.rmSyncCountriesOutlineTiles();
      } catch (_eSameCountryTiles) {}
      return;
    }
    try {
      if (window.layer_earth_map && typeof window.layer_earth_map.clearLayers === "function")
        window.layer_earth_map.clearLayers();
    } catch (_e0) {}
    if (key === "weather") {
      try { window.layer_earth_map.addLayer(layer_earth_base_osm); window.layer_earth_map.addLayer(base); } catch (_eWeatherOsm) {}
    } else if (key === "rail") {
      try { window.layer_earth_map.addLayer(layer_earth_base_dark); window.layer_earth_map.addLayer(layer_earth_base_rail); } catch (_eRailBase) {}
    } else {
      try { window.layer_earth_map.addLayer(base); } catch (_e1) {}
    }
    try {
      window.layer_earth_map.addLayer(layer_earth_hemi_black);
    } catch (_e2) {}
    __rmEarthBaseKey = key;
    try {
      if (typeof window.rmEarthPhysicalZoomUpdate === "function")
        window.rmEarthPhysicalZoomUpdate(window.map && window.map.getZoom ? window.map.getZoom() : undefined);
    } catch (_ePZ) {}
    try {
      rmSyncEarthHillshade();
    } catch (_eHs1) {}
    try {
      window.__rmEarthBaseKey = __rmEarthBaseKey;
    } catch (_e3) {}
    try {
      if (typeof window.rmSetCountriesBackgroundBase === "function") window.rmSetCountriesBackgroundBase(key);
    } catch (_eCB) {}
    try {
      if (typeof window.rmSyncCountriesOutlineTiles === "function") window.rmSyncCountriesOutlineTiles();
    } catch (_eCountryTiles) {}
  } catch (_e) {}
}
try {
  window.rmSetEarthBase = rmSetEarthBase;
} catch (_e) {}
try {
  rmSetEarthBase("osm");
} catch (_eInitBase) {}
var layer_earth_globe = null;
function rmInit_earth_globe() {
  try {
    /* Initialize this before exposing rmEarthGlobeMakeTexture: globe layer
       creation can request a static base texture immediately. */
    var __rmEarthGlobeStaticStates = {};
    // Basic Map: the whole Earth is one picture (.github/previews/earth.py), a
    // small one at once and a sharper one later in the same texture. The tiles
    // of globe.js take over only when a closer view needs more than that.
    var rmEarthPicture = (window.rmEarthPicture = window.rmEarthPicture || {
      width: 0, failed: false, texture: null, waiting: [], sharpAsked: false,
      show: function (image) {
        this.width = image.width;
        this.texture.image = image;
        this.texture.needsUpdate = true;
        this.texture.__rmOsmReady = true;
      },
      get: function (z, cb) {
        var self = this;
        if (!this.texture) {
          var blank = document.createElement("canvas");
          blank.width = 2; blank.height = 1;
          var paint = blank.getContext("2d");
          paint.fillStyle = "#001428"; paint.fillRect(0, 0, 2, 1);
          var texture = this.texture = new THREE.Texture(blank);
          texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
          texture.anisotropy = 8;
          texture.generateMipmaps = true;
          texture.minFilter = THREE.LinearMipmapLinearFilter;
          texture.magFilter = THREE.LinearFilter;
          texture.needsUpdate = true;
          var image = new Image();
          image.decoding = "async";
          image.onload = function () {
            self.show(image);
            self.waiting.splice(0).forEach(function (item) { item[1](texture); });
          };
          image.onerror = function () {
            // Without the picture the globe is put together from tiles as before.
            self.failed = true;
            self.waiting.splice(0).forEach(function (item) { rmEarthGlobeMakeTexture("osm", item[0], item[1]); });
          };
          image.src = "/earth-map-2048.webp?v=1";
        }
        if (cb && this.width) setTimeout(function () { cb(self.texture); }, 0);
        else if (cb) this.waiting.push([z, cb]);
        return this.texture;
      },
      sharpen: function (done) {
        if (this.sharpAsked || !this.width) return;
        this.sharpAsked = true;
        var self = this, image = new Image();
        image.decoding = "async";
        image.onload = function () { self.show(image); done(); };
        image.src = "/earth-map-4096.webp?v=1";
      }
    });
    try {
      window.rmEarthGlobeNormBaseKey = rmEarthGlobeNormBaseKey;
      window.rmEarthGlobeSourceZoomFor = rmEarthGlobeSourceZoomFor;
      window.rmEarthGlobeMakeTexture = rmEarthGlobeMakeTexture;
      window.rmEarthGlobeMakeTextureV2 = function () { return rmEarthGlobeMakeTexture.apply(null, arguments); };
    } catch (_eExposeExistingBaseTexture) {}
    __rmEarthGlobeTextureCache = __rmEarthGlobeTextureCache || {};
    __rmEarthGlobeTextureRequests = __rmEarthGlobeTextureRequests || {};
    __rmEarthGlobeOverlayTextureCache = __rmEarthGlobeOverlayTextureCache || {};
    __rmEarthGlobeOverlayTextureRequests = __rmEarthGlobeOverlayTextureRequests || {};
    if (window.layer_earth_globe) return window.layer_earth_globe;
    if (typeof THREE === "undefined") return null;
    var rmEarthGlobeUrlZoomToCamera=rmEarthGlobeZoomToState,rmEarthGlobeCameraToUrlZoom=rmEarthGlobeStateToZoom;
    function rmEarthGlobeBaseId(key) {
      key = String(key || "physical").toLowerCase();
      if (key === "photo") return "2";
      if (key === "rail") return "39";
      if (key === "hot") return "41";
      if (key === "weather") return "42";
      if (key === "openfreemap") return "45";
      if (key === "macrostrat") return "46";
      if (key === "openinframap") return "47";
      if (key === "soilgrids") return "48";
      if (key === "koppen") return "49";
      if (key === "osm") return "3";
      if (key === "night") return "4";
      if (key === "dark") return "5";
      if (key === "light") return "62";
      if (key === "topo") return "6";
      if (key === "blank") return "7";
      return "1";
    }
    function rmEarthGlobeNormBaseKey(key) {
      key = String(key || "physical").toLowerCase();
    if (key === "natgeo" || key === "tourist") key = "osm";
    if (key !== "photo" && key !== "osm" && key !== "night" && key !== "dark" && key !== "light" && key !== "topo" && key !== "blank" && key !== "rail" && key !== "hot" && key !== "weather" && key !== "openfreemap" && key !== "macrostrat" && key !== "openinframap" && key !== "soilgrids" && key !== "koppen")
        key = "physical";
      return key;
    }
    function rmEarthGlobeCurrentBaseKey() {
      try {
        if (typeof window.rmGetEarthBaseKey === "function") return rmEarthGlobeNormBaseKey(window.rmGetEarthBaseKey());
        if (window.__rmEarthBaseKey) return rmEarthGlobeNormBaseKey(window.__rmEarthBaseKey);
      } catch (_e) {}
      return "physical";
    }
    function rmEarthGlobeTileUrl(key, z, x, y) {
      key = rmEarthGlobeNormBaseKey(key);
      if (key === "blank") return "";
      if (key === "photo")
        return (
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/" + z + "/" + y + "/" + x
        );
      if (key === "osm")
        // The coloured regional tiles of globe.js cover this from zoom 2.
        return z <= 3
          ? "/tiles/osmblank-webp-20261208/" + z + "/" + x + "/" + y + ".webp"
          : "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png";
      if (key === "rail") return "https://" + ["a", "b", "c"][Math.abs(x + y) % 3] + ".tiles.openrailwaymap.org/standard/" + z + "/" + x + "/" + y + ".png";
      if (key === "hot") return "https://a.tile.openstreetmap.fr/hot/" + z + "/" + x + "/" + y + ".png";
      if (key === "weather") return rmWeatherMapUrl(z, x, y);
      if (key === "openfreemap") return "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png";
      if (key === "macrostrat") return "https://tiles.macrostrat.org/carto/" + z + "/" + x + "/" + y + ".png";
      if (key === "openinframap") return "https://tile.openstreetmap.org/" + z + "/" + x + "/" + y + ".png";
      if (key === "soilgrids") return rmSoilgridsWmsTileUrl(z, x, y);
      if (key === "koppen") return "/tiles/koppen/" + z + "/" + x + "/" + y + ".png";
      if (key === "night")
        return (
          "/tiles/nasanight/" +
          z +
          "/" +
          y +
          "/" +
          x +
          ".jpg"
        );
      if (key === "light") return "https://tile.openstreetmap.org/"+z+"/"+x+"/"+y+".png";
      if (key === "dark")
        return (
          "https://" +
          ["a", "b", "c", "d"][Math.abs(x + y) % 4] +
          ".basemaps.cartocdn.com/dark_all/" +
          z +
          "/" +
          x +
          "/" +
          y +
          ".png"
        );
      if (key === "physical" || key === "topo")
        return (
          "https://" + ["a", "b", "c"][Math.abs(x + y) % 3] + ".tile.opentopomap.org/" + z + "/" + x + "/" + y + ".png"
        );
      return (
        "https://" + ["a", "b", "c"][Math.abs(x + y) % 3] + ".tile.opentopomap.org/" + z + "/" + x + "/" + y + ".png"
      );
    }
    var __rmEarthGlobeTextureCache = {};
    var __rmEarthGlobeTextureRequests = {};
    var __rmEarthGlobeOverlayTextureCache = {};
    var __rmEarthGlobeOverlayTextureRequests = {};
    function rmEarthGlobeSourceZoomFor(baseKey, viewZoom) {
      baseKey = rmEarthGlobeNormBaseKey(baseKey);
      viewZoom = Number(viewZoom);
      if (!isFinite(viewZoom)) viewZoom = 6;
      if (baseKey === "blank") return 0;
      if (baseKey === "physical") return viewZoom >= 4 ? 4 : viewZoom >= 2 ? 1 : 0;
      if (baseKey === "rail") return viewZoom >= 7 ? 4 : 3;
      if (baseKey === "osm") return viewZoom >= 3 ? 3 : viewZoom >= 2 ? 2 : 0;
      if (baseKey === "photo" || baseKey === "dark" || baseKey === "light" || baseKey === "topo" || baseKey === "hot" || baseKey === "weather" || baseKey === "openfreemap" || baseKey === "macrostrat" || baseKey === "openinframap" || baseKey === "soilgrids" || baseKey === "koppen")
        return viewZoom >= 8 ? 4 : 3;
      if (baseKey === "night") return viewZoom >= 8 ? 4 : 3;
      return 4;
    }
    function rmEarthGlobeMakeTexture(baseKey, sourceZoom, cb) {
      baseKey = rmEarthGlobeNormBaseKey(baseKey);
      if (typeof sourceZoom === "function") {
        cb = sourceZoom;
        sourceZoom = null;
      }
      var z = Number(sourceZoom);
      if (!isFinite(z)) z = rmEarthGlobeSourceZoomFor(baseKey, 6);
      z = Math.max(0, Math.min(6, Math.round(z)));
      if (baseKey !== "physical" && z > 4) z = 4;
      if (baseKey === "blank") z = 0;
      if (baseKey === "osm") z = Math.min(3, z);
      // Keep prepared globe textures for the established basemaps and SoilGrids.
      // Railway must use the live OpenRailwayMap tiles below, matching Earth 2D.
      var packagedOverview = /^(rail|weather|macrostrat|soilgrids|koppen)$/.test(baseKey);
      if (packagedOverview || /^(physical|photo|night|dark|light|topo)$/.test(baseKey)) {
        var staticKey = baseKey === "topo" ? "physical" : baseKey;
        var staticRoot = baseKey === "rail" ? "/tiles/rail-native-20261208/" : packagedOverview ? "/tiles/globe-bases-20261208/" : "/images/earth/basemaps/";
        var staticVersion = "";
        if (staticKey === "physical") { staticRoot = "/"; staticVersion = "?v=1"; }
        var staticDetailSize = packagedOverview && baseKey !== "rail" ? 2048 : 4096;
        var staticCacheKey = staticKey + ":static";
        var staticAssetKey = baseKey === "light" ? "dark" : staticKey === "physical" ? "earth-terrain" : staticKey;
        function staticPixels(img) {
          if(baseKey !== "light") return img;
          var c=document.createElement("canvas");c.width=img.width;c.height=img.height;
          var cx=c.getContext("2d");cx.filter="invert(1) grayscale(1) brightness(1.05)";cx.drawImage(img,0,0);return c;
        }
        var staticState = __rmEarthGlobeStaticStates[staticCacheKey];
        if (staticState) {
          if (cb && staticState.callbacks.indexOf(cb) === -1) staticState.callbacks.push(cb);
          if (staticState.ready && cb)
            setTimeout(function () {
              try {
                cb(staticState.texture);
              } catch (_eStaticCached) {}
            }, 0);
          return staticState.texture;
        }
        var placeholder = document.createElement("canvas");
        placeholder.width = 2;
        placeholder.height = 1;
        var placeholderCtx = placeholder.getContext("2d");
        placeholderCtx.fillStyle = baseKey === "light" ? "#e5e9e9" : "#001428";
        placeholderCtx.fillRect(0, 0, 2, 1);
        var staticTexture = new THREE.CanvasTexture(placeholder);
        try {
          staticTexture.colorSpace = THREE.SRGBColorSpace || staticTexture.colorSpace;
        } catch (_eStaticCS) {}
        staticTexture.wrapS = THREE.RepeatWrapping;
        staticTexture.offset.x = 0;
        staticTexture.anisotropy = 16;
        staticTexture.generateMipmaps = false;
        staticTexture.minFilter = THREE.LinearFilter;
        staticTexture.magFilter = THREE.LinearFilter;
        staticTexture.needsUpdate = true;
        staticState = __rmEarthGlobeStaticStates[staticCacheKey] = {
          texture: staticTexture,
          callbacks: cb ? [cb] : [],
          ready: false,
          detailStarted: false,
        };
        __rmEarthGlobeTextureCache[staticCacheKey] = staticTexture;
        function notifyStatic() {
          try {
            window.__rmEarthGlobeStaticReady = window.__rmEarthGlobeStaticReady || {};
            window.__rmEarthGlobeStaticReady[staticKey] = true;
          } catch (_eStaticReady) {}
          var callbacks = staticState.callbacks.slice();
          for (var callbackIndex = 0; callbackIndex < callbacks.length; callbackIndex++) {
            try {
              callbacks[callbackIndex](staticTexture);
            } catch (_eStaticCallback) {}
          }
        }
        function loadStaticDetail() {
          if (staticState.detailStarted) return;
          if (staticDetailSize <= 2048) return;
          staticState.detailStarted = true;
          var detail = new Image();
          detail.decoding = "async";
          detail.onload = function () {
            staticTexture.image = staticPixels(detail);
            staticTexture.needsUpdate = true;
            staticState.ready = true;
            notifyStatic();
          };
          detail.src = staticRoot + staticAssetKey + "-" + staticDetailSize + ".webp" + staticVersion;
        }
        var preview = new Image();
        preview.decoding = "async";
        preview.onload = function () {
          staticTexture.image = staticPixels(preview);
          staticTexture.needsUpdate = true;
          staticState.ready = true;
          notifyStatic();
          setTimeout(function () { window.rmAfterTail ? window.rmAfterTail(loadStaticDetail) : loadStaticDetail(); }, 800);
        };
        preview.onerror = function () {
          if (staticDetailSize > 2048) loadStaticDetail();
          else {
            staticState.ready = true;
            notifyStatic();
          }
        };
        preview.src = staticRoot + staticAssetKey + "-2048.webp" + staticVersion;
        return staticTexture;
      }
      if (baseKey === "osm" && !rmEarthPicture.failed) return rmEarthPicture.get(z, cb);
      var cacheKey = baseKey + ":" + z + (baseKey === "weather" ? ":" + rmWeatherMapTime() : "");
      if (__rmEarthGlobeTextureCache[cacheKey]) {
        var cached=__rmEarthGlobeTextureCache[cacheKey];
        if(cb&&__rmEarthGlobeTextureRequests[cacheKey])__rmEarthGlobeTextureRequests[cacheKey].push(cb);
        else if(cb)setTimeout(function(){try{cb(cached);}catch(_eCb0){}},0);
        return cached;
      }
      var n = Math.pow(2, z);
      var tileSize = 256;
      var srcCanvas = document.createElement("canvas");
      srcCanvas.width = Math.max(tileSize, n * tileSize);
      srcCanvas.height = Math.max(tileSize, n * tileSize);
      var srcCtx = srcCanvas.getContext("2d");
      srcCtx.fillStyle = baseKey === "light" ? "#e5e9e9" : baseKey === "blank" ? "#071a2b" : "#001428";
      srcCtx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);
      var canvas = document.createElement("canvas");
      canvas.width = srcCanvas.width;
      canvas.height = Math.round(srcCanvas.width / 2);
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = baseKey === "light" ? "#e5e9e9" : baseKey === "blank" ? "#071a2b" : "#001428";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      var texture = new THREE.CanvasTexture(canvas);
      try {
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      } catch (_eCS) {}
      texture.anisotropy = 16;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      __rmEarthGlobeTextureCache[cacheKey] = texture;
      function repaintEquirectangular(notifyCallbacks) {
        try {
          var w = canvas.width;
          var h = canvas.height;
          var sh = srcCanvas.height;
          var maxLat = (85.0511287798066 * Math.PI) / 180;
          ctx.clearRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          for (var yy = 0; yy < h; yy++) {
            var v = (yy + 0.5) / h;
            var lat = (0.5 - v) * Math.PI;
            if (lat > maxLat) lat = maxLat;
            if (lat < -maxLat) lat = -maxLat;
            var merc = 0.5 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / (2 * Math.PI);
            var sy = Math.max(0, Math.min(sh - 1, merc * sh));
            ctx.drawImage(srcCanvas, 0, sy, srcCanvas.width, 1, 0, yy, w, 1);
          }
          texture.needsUpdate = true;
          if (cb && notifyCallbacks !== false) cb(texture);
        } catch (_eR) {
          try {
            ctx.drawImage(srcCanvas, 0, 0, srcCanvas.width, srcCanvas.height, 0, 0, canvas.width, canvas.height);
            texture.needsUpdate = true;
            if (cb && notifyCallbacks !== false) cb(texture);
          } catch (_eFallback) {}
        }
      }
      if (baseKey === "blank") {
        try {
          repaintEquirectangular();
        } catch (_eBlank) {}
        return texture;
      }
      if (__rmEarthGlobeTextureRequests[cacheKey]) {
        __rmEarthGlobeTextureRequests[cacheKey].push(cb);
        return texture;
      }
      __rmEarthGlobeTextureRequests[cacheKey] = [cb];
      var left = n * n;
      var pendingImages = [];
      var completedRows = {},failedOsmTiles=0;
      function done(tileRow) {
        left--;
        if (baseKey === "rail" && tileRow !== undefined) {
          completedRows[tileRow] = (completedRows[tileRow] || 0) + 1;
          if (completedRows[tileRow] === n) repaintEquirectangular(false);
        }
        if (left <= 0) {
          if(baseKey==="osm"&&failedOsmTiles){
            delete __rmEarthGlobeTextureCache[cacheKey];
            delete __rmEarthGlobeTextureRequests[cacheKey];
            pendingImages.length=0;
            return;
          }
          if(baseKey==="osm"){texture.__rmOsmReady=true;texture.__rmOsmSourceZoom=z;}
          repaintEquirectangular();
          pendingImages.length = 0;
          try {
            var cbs = __rmEarthGlobeTextureRequests[cacheKey] || [];
            delete __rmEarthGlobeTextureRequests[cacheKey];
            for (var i = 0; i < cbs.length; i++) if (cbs[i] && cbs[i] !== cb) cbs[i](texture);
          } catch (_eDone) {}
        }
      }
      for (var y = 0; y < n; y++) {
        for (var x = 0; x < n; x++) {
          (function (tx, ty) {
            function loadTile(url, onload) {
              var tileImg = new Image();
              pendingImages.push(tileImg);
              try { tileImg.crossOrigin = "anonymous"; } catch (_eC) {}
              tileImg.onload = function () { onload(tileImg); };
              tileImg.onerror = function () { onload(null); };
              tileImg.src = url;
            }
            function drawTile(img) {
              if(baseKey==="osm"&&window.rmBasicGlobeIceTile)img=window.rmBasicGlobeIceTile(img,z,tx,ty);
              if (img) try { srcCtx.drawImage(img, tx * tileSize, ty * tileSize, tileSize, tileSize); } catch (_eD) {}
            }
            function drawDarkTile(img) {
              if (!img) return;
              var saved = false;
              try {
                srcCtx.save();
                saved = true;
                srcCtx.filter = "invert(1) hue-rotate(180deg) brightness(.65) saturate(.6)";
                srcCtx.drawImage(img, tx * tileSize, ty * tileSize, tileSize, tileSize);
              } catch (_eDarkTile) {}
              finally { if (saved) try { srcCtx.restore(); } catch (_eRestoreDarkTile) {} }
            }
            function loadBaseTile() {
              loadTile("https://tile.openstreetmap.org/" + z + "/" + tx + "/" + ty + ".png", function (baseImg) {
                drawTile(baseImg);
                loadTile(rmEarthGlobeTileUrl(baseKey, z, tx, ty), function (overlayImg) {
                  drawTile(overlayImg);
                  done();
                });
              });
            }
            if (baseKey === "weather") {
              loadBaseTile();
              return;
            }
            if (baseKey === "rail") {
              loadTile(rmEarthGlobeTileUrl("osm", z, tx, ty), function (darkImg) {
                drawDarkTile(darkImg);
                loadTile(rmEarthGlobeTileUrl("rail", z, tx, ty), function (railImg) {
                  drawTile(railImg);
                  done(ty);
                });
              });
            } else {
              loadTile(rmEarthGlobeTileUrl(baseKey, z, tx, ty), function (img) {
                if(baseKey==="osm"&&!img&&z>=2&&z<=3){
                  loadTile("https://tile.openstreetmap.org/"+z+"/"+tx+"/"+ty+".png",function(fallback){if(!fallback)failedOsmTiles++;drawTile(fallback);done();});
                  return;
                }
                if(baseKey==="osm"&&!img)failedOsmTiles++;
                drawTile(img);
                done();
              });
            }
          })(x, y);
        }
      }
      return texture;
    }
    function rmEarthGlobeOverlayTileUrl(kind, z, x, y, fallback) {
      kind = String(kind || "").toLowerCase();
      if (kind === "labels")
        return (
          "https://" +
          ["a", "b", "c", "d"][Math.abs(x + y) % 4] +
          ".basemaps.cartocdn.com/light_only_labels/" +
          z +
          "/" +
          x +
          "/" +
          y +
          ".png"
        );
      if (kind === "ice") return "/tiles/ice/" + z + "/" + x + "/" + y + (fallback ? ".png" : ".webp");
      return "";
    }
    function rmEarthGlobeMakeOverlayTexture(kind, sourceZoom, cb) {
      kind = String(kind || "").toLowerCase();
      var z = Number(sourceZoom);
      if (!isFinite(z)) z = kind === "ice" ? 4 : 3;
      z = Math.max(0, Math.min(kind === "ice" ? 5 : 4, Math.round(z)));
      var cacheKey = kind + ":" + z;
      if (__rmEarthGlobeOverlayTextureCache[cacheKey]) {
        if (cb)
          setTimeout(function () {
            try {
              cb(__rmEarthGlobeOverlayTextureCache[cacheKey]);
            } catch (_eCb0) {}
          }, 0);
        return __rmEarthGlobeOverlayTextureCache[cacheKey];
      }
      var n = Math.pow(2, z);
      var tileSize = 256;
      var srcCanvas = document.createElement("canvas");
      srcCanvas.width = Math.max(tileSize, n * tileSize);
      srcCanvas.height = Math.max(tileSize, n * tileSize);
      var srcCtx = srcCanvas.getContext("2d");
      srcCtx.clearRect(0, 0, srcCanvas.width, srcCanvas.height);
      var canvas = document.createElement("canvas");
      canvas.width = srcCanvas.width;
      canvas.height = Math.round(srcCanvas.width / 2);
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      var texture = new THREE.CanvasTexture(canvas);
      try {
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      } catch (_eCS) {}
      texture.anisotropy = 16;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      __rmEarthGlobeOverlayTextureCache[cacheKey] = texture;
      function repaintEquirectangular() {
        try {
          var w = canvas.width;
          var h = canvas.height;
          var sh = srcCanvas.height;
          var maxLat = (85.0511287798066 * Math.PI) / 180;
          ctx.clearRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          for (var yy = 0; yy < h; yy++) {
            var v = (yy + 0.5) / h;
            var lat = (0.5 - v) * Math.PI;
            if (lat > maxLat) lat = maxLat;
            if (lat < -maxLat) lat = -maxLat;
            var merc = 0.5 - Math.log(Math.tan(Math.PI / 4 + lat / 2)) / (2 * Math.PI);
            var sy = Math.max(0, Math.min(sh - 1, merc * sh));
            ctx.drawImage(srcCanvas, 0, sy, srcCanvas.width, 1, 0, yy, w, 1);
          }
          texture.needsUpdate = true;
          if (cb) cb(texture);
        } catch (_eR) {}
      }
      if (__rmEarthGlobeOverlayTextureRequests[cacheKey]) {
        __rmEarthGlobeOverlayTextureRequests[cacheKey].push(cb);
        return texture;
      }
      __rmEarthGlobeOverlayTextureRequests[cacheKey] = [cb];
      var left = n * n;
      function done() {
        left--;
        if (left <= 0) {
          repaintEquirectangular();
          try {
            var cbs = __rmEarthGlobeOverlayTextureRequests[cacheKey] || [];
            delete __rmEarthGlobeOverlayTextureRequests[cacheKey];
            for (var i = 0; i < cbs.length; i++) if (cbs[i] && cbs[i] !== cb) cbs[i](texture);
          } catch (_eDone) {}
        }
      }
      function loadTile(tx, ty, fallback) {
        var img = new Image();
        try {
          img.crossOrigin = "anonymous";
        } catch (_eC) {}
        img.onload = function () {
          try {
            srcCtx.drawImage(img, tx * tileSize, ty * tileSize, tileSize, tileSize);
          } catch (_eD) {}
          done();
        };
        img.onerror = function () {
          if (kind === "ice" && !fallback) {
            try {
              loadTile(tx, ty, true);
            } catch (_eF) {
              done();
            }
            return;
          }
          done();
        };
        img.src = rmEarthGlobeOverlayTileUrl(kind, z, tx, ty, fallback);
      }
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) loadTile(x, y, false);
      return texture;
    }
    var __rmEarthGlobeCountriesTexture = null;
    function rmEarthGlobeMakeCountriesTexture() {
      if (__rmEarthGlobeCountriesTexture) return __rmEarthGlobeCountriesTexture;
      var features =
        typeof json_countries !== "undefined" && json_countries && json_countries.features
          ? json_countries.features
          : [];
      /* Earth data is lazy-loaded. Never cache an empty transparent texture before
   countries.js is ready, otherwise the blank globe stays completely black. */
      if (!features.length) return null;
      var w = 4096;
      var h = 2048;
      var canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(95,95,95,0.95)";
      ctx.lineWidth = 1.6;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      function xOf(lon) {
        return ((Number(lon) + 180) / 360) * w;
      }
      function yOf(lat) {
        return ((90 - Number(lat)) / 180) * h;
      }
      function drawRing(ring) {
        if (!ring || ring.length < 2) return;
        ctx.beginPath();
        var started = false;
        var prevX = 0;
        for (var i = 0; i < ring.length; i++) {
          var p = ring[i] || [];
          var x = xOf(p[0]);
          var y = yOf(p[1]);
          if (!started || Math.abs(x - prevX) > w * 0.5) {
            if (started) ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
          prevX = x;
        }
        ctx.stroke();
      }
      function drawPoly(poly) {
        if (!poly || !poly.length) return;
        for (var r = 0; r < poly.length; r++) drawRing(poly[r]);
      }
      try {
        for (var f = 0; f < features.length; f++) {
          var geom = (features[f] || {}).geometry || {};
          if (geom.type === "Polygon") drawPoly(geom.coordinates);
          else if (geom.type === "MultiPolygon") {
            var polys = geom.coordinates || [];
            for (var p0 = 0; p0 < polys.length; p0++) drawPoly(polys[p0]);
          }
        }
      } catch (_eDraw) {}
      var texture = new THREE.CanvasTexture(canvas);
      try {
        texture.colorSpace = THREE.SRGBColorSpace || texture.colorSpace;
      } catch (_eCS) {}
      texture.anisotropy = 16;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      __rmEarthGlobeCountriesTexture = texture;
      return texture;
    }
    function earthGlobeLighting(){return{night:!!document.querySelector('.rm-day-night-row input')?.checked,clouds:!!document.querySelector('.rm-clouds-row input')?.checked};}
    function applyEarthGlobeLighting(state){if(!state)return;[['.rm-day-night-row input',state.night],['.rm-clouds-row input',state.clouds]].forEach(function(pair){var el=document.querySelector(pair[0]);if(el&&el.checked!==!!pair[1]){el.checked=!!pair[1];el.dispatchEvent(new Event('change',{bubbles:true}));}});}
    var EarthGlobeLayer = RMCore.Layer.extend({
      onAdd: function (map) {
        this._map = map;
        this._container = RMCore.DomUtil.create("div", "rm-earth-globe-layer");
        map.getContainer().appendChild(this._container);
        RMCore.DomEvent.disableClickPropagation(this._container);
        RMCore.DomEvent.disableScrollPropagation(this._container);
        this._renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        try { window.__rmEarthGlobeMaxTextureSize = this._renderer.capabilities.maxTextureSize || 4096; } catch (_eTextureLimit) {}
        this._renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this._renderer.setClearColor(0x071a2b, 1);
        this._container.appendChild(this._renderer.domElement);
        this._scene = new THREE.Scene();
        this._camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
        this._camera.position.set(0, 0, 3.1);
        this._group = new THREE.Group();
        this._scene.add(this._group);
        var geom = new THREE.SphereGeometry(1, 256, 192);
        this._baseKey = rmEarthGlobeCurrentBaseKey();
        this._textureZoom = rmEarthGlobeSourceZoomFor(this._baseKey, rmEarthGlobeCameraToUrlZoom(this._zoom));
        this._pendingTextureTimer = 0;
        var tex = rmEarthGlobeMakeTexture(this._baseKey, this._textureZoom);
        var sphere = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide }));
        this._sphereMaterial = sphere.material;
        this._group.add(sphere);
        var back = new THREE.Mesh(
          geom,
          new THREE.MeshBasicMaterial({
            map: tex,
            transparent: true,
            opacity: 0.16,
            side: THREE.BackSide,
            depthWrite: false,
          }),
        );
        this._backMaterial = back.material;
        this._group.add(back);
        var ice = new THREE.Mesh(
          geom,
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.FrontSide, depthWrite: false }),
        );
        ice.scale.setScalar(1.002);
        this._iceMaterial = ice.material;
        this._group.add(ice);
        var labels = new THREE.Mesh(
          geom,
          new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.FrontSide, depthWrite: false }),
        );
        labels.scale.setScalar(1.004);
        this._labelsMaterial = labels.material;
        this._group.add(labels);
        var countries = new THREE.Mesh(
          geom,
          new THREE.MeshBasicMaterial({
            map: this._baseKey==='blank'?rmEarthGlobeMakeCountriesTexture():null,
            transparent: true,
            opacity: this._baseKey === "blank" ? 1 : 0,
            side: THREE.FrontSide,
            depthWrite: false,
          }),
        );
        countries.scale.setScalar(1.006);
        this._countriesMaterial = countries.material;
        this._countriesVisible = false;
        this._group.add(countries);
        this._rotX = -0.18;
        this._rotY = -0.45;
        this._zoom = 3.1;
        this._lastUrlSync = 0;
        var savedEarthView=window.__rmEarth3DState;
        if(savedEarthView){this._rotX=savedEarthView.rotX;this._rotY=savedEarthView.rotY;this._zoom=savedEarthView.zoom;applyEarthGlobeLighting(savedEarthView.lighting);}
        else this._readUrlState();
        this._drag = null;
        this._dragMoved = false;
        this._bindEvents();
        this._resize();
        map.on("resize", this._resize, this);
        this._animate();
      },
      onRemove: function (map) {
        window.__rmEarth3DState={rotX:this._rotX,rotY:this._rotY,zoom:this._zoom,lighting:earthGlobeLighting()};
        if(!window.__rmEarth2DState)window.__rmEarth2DState={lng:0,lat:0,zoom:3,lighting:{night:false,clouds:false}};
        try {
          map.off("resize", this._resize, this);
        } catch (_e0) {}
        try {
          cancelAnimationFrame(this._raf);
        } catch (_e1) {}
        try {
          if (this._pendingTextureTimer) clearTimeout(this._pendingTextureTimer);
        } catch (_e1b) {}
        try {
          this._unbindEvents();
        } catch (_e2) {}
        try {
          if (this._renderer) this._renderer.dispose();
        } catch (_e3) {}
        try {
          if (this._container && this._container.parentNode) this._container.parentNode.removeChild(this._container);
        } catch (_e4) {}
        this._container = null;
      },
      setBase: function (key) {
        try {
          key = rmEarthGlobeNormBaseKey(key);
          this._baseKey = key;
          this._textureZoom = null;
          this._syncCountriesMaterialVisibility();
          this._applyTextureForView(true);
        } catch (_e) {}
      },
      setLabelsVisible: function (on) {
        try {
          this._labelsVisible = !!on;
          if (!this._labelsMaterial) return;
          this._labelsMaterial.opacity = this._labelsVisible ? 1 : 0;
          this._labelsMaterial.needsUpdate = true;
          if (this._labelsVisible) this._applyOverlayTexture("labels", true);
        } catch (_e) {}
      },
      setIceVisible: function (on) {
        try {
          this._iceVisible = !!on;
          if (!this._iceMaterial) return;
          this._iceMaterial.opacity = this._iceVisible ? 1 : 0;
          this._iceMaterial.needsUpdate = true;
          if (this._iceVisible) this._applyOverlayTexture("ice", true);
        } catch (_e) {}
      },
      setCountriesVisible: function (on) {
        try {
          this._countriesVisible = !!on;
          this._syncCountriesMaterialVisibility();
        } catch (_e) {}
      },
      setThematicOverlayVisible: function (on) {
        try {
          this._thematicOverlayVisible = !!on;
          this._syncCountriesMaterialVisibility();
        } catch (_e) {}
      },
      _syncCountriesMaterialVisibility: function () {
        try {
          if (!this._countriesMaterial) return;
          /* Match Mercator: the tiles/countries-style outline is the empty-state
   background of the first black basemap only. */
          this._countriesMaterial.opacity = this._thematicOverlayVisible
            ? 0
            : this._countriesVisible || this._baseKey === "blank"
              ? 1
              : 0;
          if (this._countriesMaterial.opacity>0 && !this._countriesMaterial.map) {
            var countriesTexture = rmEarthGlobeMakeCountriesTexture();
            if (countriesTexture) {
              this._countriesMaterial.map = countriesTexture;
              this._countriesTextureTries = 0;
            } else if (!this._countriesTextureTimer && (this._countriesTextureTries || 0) < 100) {
              var self = this;
              this._countriesTextureTries = (this._countriesTextureTries || 0) + 1;
              this._countriesTextureTimer = setTimeout(function () {
                self._countriesTextureTimer = 0;
                self._syncCountriesMaterialVisibility();
              }, 100);
            }
          }
          this._countriesMaterial.visible=this._countriesMaterial.opacity>0&&!!this._countriesMaterial.map;
          this._countriesMaterial.needsUpdate = true;
        } catch (_e) {}
      },
      _applyOverlayTexture: function (kind, immediate) {
        try {
          var material = kind === "labels" ? this._labelsMaterial : kind === "ice" ? this._iceMaterial : null;
          if (!material) return;
          var viewZoom = rmEarthGlobeCameraToUrlZoom(this._zoom);
          var sourceZoom = kind === "ice" ? (viewZoom >= 8 ? 5 : 4) : viewZoom >= 8 ? 4 : 3;
          var tex = rmEarthGlobeMakeOverlayTexture(kind, sourceZoom, function (readyTex) {
            try {
              material.map = readyTex;
              material.needsUpdate = true;
            } catch (_eCb) {}
          });
          material.map = tex;
          material.needsUpdate = true;
        } catch (_e) {}
      },
      _applyTextureForView: function (immediate) {
        try {
          if (!this._sphereMaterial || !this._backMaterial) return;
          var self = this;
          var viewZoom = rmEarthGlobeCameraToUrlZoom(this._zoom);
          var sourceZoom = rmEarthGlobeSourceZoomFor(this._baseKey, viewZoom);
          if (this._textureZoom === sourceZoom && this._sphereMaterial.map) return;
          function run() {
            try {
              self._pendingTextureTimer = 0;
              var wantedBase = self._baseKey;
              var wantedZoom = sourceZoom;
              var tex = rmEarthGlobeMakeTexture(wantedBase, wantedZoom, function (readyTex) {
                try {
                  if (self._baseKey !== wantedBase || (wantedBase==="osm"&&!readyTex?.__rmOsmReady)) return;
                  if (rmEarthGlobeSourceZoomFor(self._baseKey, rmEarthGlobeCameraToUrlZoom(self._zoom)) !== wantedZoom)
                    return;
                  self._textureZoom = wantedZoom;
                  self._sphereMaterial.map = readyTex;
                  self._sphereMaterial.needsUpdate = true;
                  self._backMaterial.map = readyTex;
                  self._backMaterial.needsUpdate = true;
                } catch (_eCb) {}
              });
              self._textureZoom = wantedZoom;
              if(wantedBase!=="osm"||!self._sphereMaterial.map||tex?.__rmOsmReady){
                self._sphereMaterial.map = tex;
                self._sphereMaterial.needsUpdate = true;
                self._backMaterial.map = tex;
                self._backMaterial.needsUpdate = true;
              }
            } catch (_eRun) {}
          }
          if (this._pendingTextureTimer) clearTimeout(this._pendingTextureTimer);
          this._pendingTextureTimer = setTimeout(run, immediate ? 0 : 450);
        } catch (_e) {}
      },
      _readUrlState: function () {
        try {
          var sp = new URLSearchParams(location.search || "");
          var lat = Number(sp.get("lat"));
          var lng = Number(sp.get("lng"));
          var z = Number(sp.get("z"));
          if (isFinite(lng)) this._rotY = (-lng * Math.PI) / 180;
          if (isFinite(lat)) this._rotX = (lat * Math.PI) / 180;
          if (isFinite(z)) this._zoom = rmEarthGlobeUrlZoomToCamera(z);
        } catch (_e) {}
      },
      zoomPolygonToFit: rmEarthZoomPolygonToFit,
      setViewLatLng: function (lat, lng, z, writeUrl) {
        try {
          lat = Number(lat);
          lng = Number(lng);
          z = Number(z);
          if (isFinite(lng)) this._rotY = (-lng * Math.PI) / 180;
          if (isFinite(lat)) this._rotX = Math.max(-1.35, Math.min(1.35, (lat * Math.PI) / 180));
          if (isFinite(z)) this._zoom = rmEarthGlobeUrlZoomToCamera(z);
          if (writeUrl !== false) this._syncUrl(true);
          try {
            this._applyTextureForView(true);
          } catch (_eT) {}
        } catch (_e) {}
      },
      _syncUrl: function(force){var self=this;return window.RMMapState.syncGlobe(this,force,{key:'earth',latitudeLimit:78,zoom:s=>rmEarthGlobeCameraToUrlZoom(s._zoom),layers:function(q){var ids=window.RMRouteIdentity.ids(q.get('v')).filter(id=>!(/^[1-8]$/.test(id)));ids.unshift(rmEarthGlobeBaseId(self._baseKey||rmEarthGlobeCurrentBaseKey()));ids.unshift('8');q.set('v',ids.join('-'));}});},
      _bindEvents: function () {
        var self = this;
        this._onDown = function (ev) {
          self._drag = { x: ev.clientX, y: ev.clientY, rx: self._rotX, ry: self._rotY };
          self._dragMoved = false;
          ev.preventDefault();
        };
        this._onMove = function (ev) {
          if (!self._drag) return;
          if (Math.abs(ev.clientX - self._drag.x) + Math.abs(ev.clientY - self._drag.y) > 4) self._dragMoved = true;
          var dragRate=rmEarthGlobeDragRate(self);
          var lonRate=(self._zoom<1.7)?dragRate/Math.max(.087,Math.abs(Math.cos(self._drag.rx))):dragRate;
          self._rotY = self._drag.ry + (ev.clientX - self._drag.x) * lonRate;
          self._rotX = Math.max(-1.35, Math.min(1.35, self._drag.rx + (ev.clientY - self._drag.y) * dragRate));
          self._syncUrl(false);
        };
        this._onUp = function () {
          if (self._drag) self._syncUrl(true);
          self._drag = null;
          try {
            self._applyTextureForView(false);
          } catch (_eT) {}
        };
        this._onWheel = function (ev) {
          rmEarthGlobeZoomAt(self, Math.max(RM_EARTH_DETAIL_MIN, rmEarthSatelliteWheel(self._zoom, ev.deltaY)), ev.clientX, ev.clientY);
          self._syncUrl(false);
          try {
            self._applyTextureForView(false);
          } catch (_eT) {}
          try {
            if (self._labelsVisible) self._applyOverlayTexture("labels", false);
          } catch (_eL) {}
          try {
            if (self._iceVisible) self._applyOverlayTexture("ice", false);
          } catch (_eI) {}
          ev.preventDefault();
        };
        this._onThematicClick=function(ev){if(self._dragMoved||ev.target.closest?.('button,a,input,select,label,.rm-countries-globe-popup,.mm-control,.rm-lightbox')||window.rmMeasureTopIsOn?.()||window.rmCoordsTopIsOn?.())return;window.rmEarthThematicPopupClick?.(self,ev);};
        this._container.addEventListener('click',this._onThematicClick);
        this._container.addEventListener("pointerdown", this._onDown);
        window.addEventListener("pointermove", this._onMove);
        window.addEventListener("pointerup", this._onUp);
        this._container.addEventListener("wheel", this._onWheel, { passive: false });
      },
      _unbindEvents: function () {
        if (!this._container) return;
        this._container.removeEventListener('click',this._onThematicClick);
        this._container.removeEventListener("pointerdown", this._onDown);
        window.removeEventListener("pointermove", this._onMove);
        window.removeEventListener("pointerup", this._onUp);
        this._container.removeEventListener("wheel", this._onWheel);
      },
      _resize: function () {
        try {
          if (!this._container || !this._renderer || !this._camera) return;
          var w = this._container.clientWidth || 1;
          var h = this._container.clientHeight || 1;
          this._renderer.setSize(w, h, false);
          this._camera.aspect = w / h;
          this._camera.updateProjectionMatrix();
        } catch (_e) {}
      },
      _animate: function () {
        var self = this;
        self._raf = requestAnimationFrame(function () {
          self._animate();
        });
        try {
          rmEarthGlobeApplyLens(this);
          this._group.rotation.x = this._rotX;
          this._group.rotation.y = this._rotY;
          [this._iceMaterial,this._labelsMaterial,this._countriesMaterial,this._backMaterial].forEach(function(m){if(m)m.visible=m.opacity>0&&!!m.map;});
          this._renderer.render(this._scene, this._camera);
        window.rmEarthGraticule?.afterGlobeRender(this);
        } catch (_e) {}
      },
    });
    try {
      window.rmEarthGlobeNormBaseKey = rmEarthGlobeNormBaseKey;
      window.rmEarthGlobeSourceZoomFor = rmEarthGlobeSourceZoomFor;
      window.rmEarthGlobeMakeTexture = rmEarthGlobeMakeTexture;
    } catch (_eExposeBaseTexture) {}
    window.layer_earth_globe = new EarthGlobeLayer();
    try {
      window.rmEarthGlobeSetBase = function (key) {
        try {
          if (window.layer_earth_globe && typeof window.layer_earth_globe.setBase === "function")
            window.layer_earth_globe.setBase(key);
        } catch (_e) {}
      };
    } catch (_eSet) {}
    try {
      layer_earth_globe = window.layer_earth_globe;
    } catch (_eL) {}
    return window.layer_earth_globe;
  } catch (_e) {}
  return null;
}
try {
  window.rmInit_earth_globe = rmInit_earth_globe;
  window.layer_earth_globe = layer_earth_globe;
} catch (_e) {}
try {
  rmInit_earth_globe();
  if (window.layer_countries_globe && typeof window.layer_countries_globe.setBaseKey === "function") {
    window.layer_countries_globe.setBaseKey(window.__rmCountriesBaseKey || "physical");
  }
} catch (_eInitEarthGlobeBaseLoader) {}
try {
  if (!window.__rmEarthPhysicalZoomHooked && window.map && window.map.on) {
    window.__rmEarthPhysicalZoomHooked = true;
    window.map.on("zoomend", function () {
      try {
        if (typeof window.rmEarthPhysicalZoomUpdate === "function")
          window.rmEarthPhysicalZoomUpdate(window.map.getZoom());
      } catch (_eZ) {}
    });
  }
} catch (_eH) {}
try {
  if (typeof window.rmGetEarthBaseKey !== "function") {
    window.rmGetEarthBaseKey = function () {
      try {
        var k = String(window.__rmEarthBaseKey || __rmEarthBaseKey || "physical").toLowerCase();
        if (k !== "photo" && k !== "osm" && k !== "night" && k !== "dark" && k !== "light" && k !== "topo" && k !== "blank" && k !== "rail" && k !== "hot" && k !== "weather" && k !== "openfreemap" && k !== "macrostrat" && k !== "openinframap" && k !== "soilgrids" && k !== "koppen")
          k = "physical";
        return k;
      } catch (_e) {
        return "physical";
      }
    };
  }
} catch (_eG) {}

/* Rawmaps globe and universe integration: formerly index.patches.js. */
/* Earth globe catalogue adapter for shared object navigation. */
(function () {
  window.rmObjectNavigation.register('countries','earth:3d',function(){return window.rmObjectNavigation.activeScene(window.layer_countries_globe)||window.rmObjectNavigation.activeScene(window.layer_eez_globe);},function(id,dir){
    try {
      var popup = document.querySelector(
        ".rm-countries-globe-popup:not(.rm-moon-globe-popup):not(.rm-mars-globe-popup)",
      );
      var ids = String(new URLSearchParams(location.search || "").get("v") || "").split("-");
      var layer = ids.includes("3") ? window.layer_eez_globe : window.layer_countries_globe;
      // Popup arrows select the next actual marker in the active icon layer.
      if(popup && layer && window.map && map.hasLayer(layer) && layer._iconMode){
        var iconSource=layer._iconMode==="coats"?window.json_coats:window.json_flags;
        var iconItems=(iconSource&&iconSource.features||[]).filter(function(f){return f.geometry&&f.geometry.type==="Point";}).map(function(f){var p=f.properties||{};return {feature:f,id:String(window.rmCountriesNavData.pickId(p)||""),name:String(window.rmCountriesNavData.pickName(p)||p.name||"")};}).filter(function(x){return x.id;});
        iconItems.sort(function(a,b){return a.name.toLowerCase().localeCompare(b.name.toLowerCase())||a.id.localeCompare(b.id);});
        var iconIndex=iconItems.findIndex(function(x){return x.id===String(id);});
        if(iconIndex>=0){var nextIcon=iconItems[window.rmObjectNavigation.index(iconIndex,iconItems.length,dir)];if(layer._openIconPopupForFeature(nextIcon.feature,true)){layer._syncUrl(true);layer.__rmGlobeTilesDirty=true;return;}}
      }
      // Capital navigation uses the actual city point, not a stored camera.
      if (
        popup &&
        layer && window.map && map.hasLayer(layer) &&
        String(id || "").indexOf("city-") === 0 &&
        document.querySelector(".rm-countries-globe-capital-popup") &&
        layer._openCapitalPopupForFeature &&
        typeof json_cities !== "undefined" &&
        json_cities &&
        json_cities.features
      ) {
        var cFeats = json_cities.features,
          cNav = [],
          ci,
          cp,
          cid;
        for (ci = 0; ci < cFeats.length; ci++) {
          cp = cFeats[ci] && cFeats[ci].properties ? cFeats[ci].properties : {};
          cid = String(cp.id || cp.name || "").trim();
          if (cid) cNav.push({ id: cid, name: String(cp.name || ""), feature: cFeats[ci] });
        }
        cNav.sort(function (a, b) {
          var an = a.name.toLowerCase(),
            bn = b.name.toLowerCase();
          return an < bn ? -1 : an > bn ? 1 : 0;
        });
        var cIdx = -1;
        for (ci = 0; ci < cNav.length; ci++) {
          if (cNav[ci].id === String(id || "")) {
            cIdx = ci;
            break;
          }
        }
        if (cIdx >= 0 && cNav.length) {
          var nxt = cNav[window.rmObjectNavigation.index(cIdx,cNav.length,dir)];
          if (nxt && nxt.feature) {
            var coords =
              nxt.feature.geometry && nxt.feature.geometry.coordinates ? nxt.feature.geometry.coordinates : [];
            var cLon = Number(coords[0]) || 0,
              cLat = Number(coords[1]) || 0;
            if(!layer._openCapitalPopupForFeature(nxt.feature,false))return;
            // Preserve the city center and publish the exact camera.
            window.rmObjectNavigation.rotate(layer,Math.max(-1.35,Math.min(1.35,cLat*Math.PI/180)),-Math.PI/2-cLon*Math.PI/180);
            if(layer.zoomPointToFit&&layer._popup)layer.zoomPointToFit(cLat,cLon,rmEarthGlobeSavedZoom(layer._zoom));
            layer._syncUrl(true);layer.__rmGlobeTilesDirty=true;
            return;
          }
        }
      }
      if (
        popup &&
        layer &&
        window.map &&
        map.hasLayer &&
        map.hasLayer(layer) &&
        layer.collectNavItems &&
        layer.findFeatureById
      ) {
        var items = rmSortCountryNav(layer.collectNavItems("img") || [], !!layer._isEez),
          index = -1;
        for (var i = 0; i < items.length; i++)
          if (String((items[i] && items[i].id) || "") === String(id || "")) {
            index = i;
            break;
          }
        if (index >= 0 && items.length) {
          var nextId = String(items[window.rmObjectNavigation.index(index,items.length,dir)].id || "");
          var feature = layer.findFeatureById(nextId);
          if (feature) {
            var center = layer._featureCenter ? layer._featureCenter(feature) : null;
            if (center) {
              layer._rotY = -Math.PI / 2 - (Number(center.lon || 0) * Math.PI) / 180;
              layer._rotX = Math.max(-1.35, Math.min(1.35, (Number(center.lat || 0) * Math.PI) / 180));
              if (layer._group) {
                layer._group.rotation.x = layer._rotX;
                layer._group.rotation.y = layer._rotY;
                layer._group.updateMatrixWorld && layer._group.updateMatrixWorld(true);
              }
            }
            if (layer._iconMode && layer._openIconPopupForFeature) layer._openIconPopupForFeature(feature,true);
            else if (layer._openFeaturePopup) {
              if(layer._openFeaturePopup(feature, {}) && window.rmFitEarthArrowPolygon)window.rmFitEarthArrowPolygon(layer,feature);
            }
            layer._syncUrl(true);layer.__rmGlobeTilesDirty=true;
            return;
          }
        }
      }
    } catch (e) {}
    return false;
  },10);
})();

/* Keep the Earth globe detail in step with photo/flag/coat lightbox arrows. */
window.rmOpenEarthGlobeDetail = function (requested) {
  try {
    if (!window.map || !map.hasLayer) return false;
    var popup = document.querySelector(".rm-countries-globe-popup:not(.rm-moon-globe-popup):not(.rm-mars-globe-popup)");
    var ids = String(new URLSearchParams(location.search||"").get("v")||"").split("-");
    if(ids.indexOf("1")===-1)return false;
    var eez = ids.indexOf("3")!==-1;
    var activeLayer = eez ? window.layer_eez_globe : window.layer_countries_globe;
    if(!activeLayer||!activeLayer._container||!map.hasLayer(activeLayer))return false;
    // The popup is docked under #map, not necessarily a descendant of the scene.
    popup=activeLayer._popup||popup;
    if (!activeLayer) return false;
    eez = !!activeLayer._isEez;
    var raw = String(requested == null ? "" : requested).trim();
    if (!raw) return false;
    var key = raw.replace(/^(?:country|eez|city)-/i, "");
    if (/^(?:city-)/i.test(raw) || (popup && popup.classList.contains("rm-countries-globe-capital-popup"))) {
      var cityKey = raw.replace(/^city-/i, "");
      var cities = typeof json_cities !== "undefined" && json_cities && json_cities.features ? json_cities.features : [];
      var city = null;
      for (var ci = 0; ci < cities.length && !city; ci++) {
        var cp = cities[ci] && cities[ci].properties ? cities[ci].properties : {};
        var cityIds = [cp.id, cp.name].map(function (v) { return String(v == null ? "" : v).trim().toLowerCase(); });
        if (cityIds.indexOf(cityKey.toLowerCase()) !== -1 || cityIds.indexOf(raw.toLowerCase()) !== -1) city = cities[ci];
      }
      return !!(city && activeLayer._capitalsVisible && activeLayer._openCapitalPopupForFeature && activeLayer._openCapitalPopupForFeature(city, false));
    }
    var feature = activeLayer.findFeatureById && activeLayer.findFeatureById(key);
    if (!feature && activeLayer._sourceData && activeLayer._sourceData.features) {
      var norm = key.toLowerCase();
      for (var i = 0; i < activeLayer._sourceData.features.length && !feature; i++) {
        var p = activeLayer._sourceData.features[i] && activeLayer._sourceData.features[i].properties || {};
        var ids = [p.id, p.s_id, p.code2, p.iso2, p.iso_a2, p.code, p.name].map(function (v) { return String(v == null ? "" : v).trim().toLowerCase(); });
        if (ids.indexOf(norm) !== -1) feature = activeLayer._sourceData.features[i];
      }
    }
    if (!feature) return false;
    if (activeLayer._iconMode && activeLayer._openIconPopupForFeature)
      return !!activeLayer._openIconPopupForFeature(feature);
    if (activeLayer.openFeaturePopupById) return !!activeLayer.openFeaturePopupById(key);
    return !!(activeLayer._openFeaturePopup && activeLayer._openFeaturePopup(feature, {}));
  } catch (_eEarthGlobeDetail) {
    return false;
  }
};

/* Keep popup controls from initiating a Moon/Mars globe drag. */
(function(){
 function patchLayer(layer,kind){
  try{
   if(!layer||layer.__rmMobileSpacePopupPatched||typeof layer._showFeaturePopup!=="function")return;
   if(layer._container&&typeof layer._onDown==="function"){
    var oldDown=layer._onDown;
    layer._onDown=function(ev){try{var target=ev&&ev.target,selector=kind==="moon"?".rm-moon-globe-popup":".rm-mars-globe-popup";if(target&&target.closest&&target.closest(selector))return;}catch(e){}return oldDown.apply(this,arguments);};
    try{layer._container.removeEventListener("pointerdown",oldDown);layer._container.addEventListener("pointerdown",layer._onDown);}catch(e){}
   }
   layer.__rmMobileSpacePopupPatched=true;
  }catch(e){}
 }
 function install(){patchLayer(window.layer_moon_globe,"moon");patchLayer(window.layer_mars_globe,"mars");}
 install();try{if(window.map&&map.on)map.on("layeradd",install);}catch(e){}document.addEventListener("pointerdown",install,true);
})();
(function () {
 var pending=false;
 function declutter() {
   pending=false;
   if(typeof map==='undefined'||!window.layer_capitals||!map.hasLayer(window.layer_capitals))return;
   var boxes=[], size=map.getSize();
   window.layer_capitals.eachLayer(function(marker){
     var label=marker.__rmLabel, el=label&&label.getElement();
     if(!el)return;
     el.style.display='block';
     var p=map.latLngToContainerPoint(marker.getLatLng()), w=el.offsetWidth||70;
     var b={l:p.x+12,r:p.x+12+w,t:p.y-8,b:p.y+8};
     var hide=b.l<0||b.r>size.x||b.t<0||b.b>size.y||boxes.some(function(o){return b.l<o.r&&b.r>o.l&&b.t<o.b&&b.b>o.t;});
     el.style.display=hide?'none':'block'; if(!hide)boxes.push(b);
   });
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(declutter);}}
 if(typeof map!=='undefined')map.on('moveend zoomend resize layeradd',schedule);
})();



/* Source credit belongs to the rendered globe, like the 2D overlay. */
(function(){
 var init=window.rmInit_countries_globe;
 function patch(layer){if(!layer||layer.__rmCreditPatched)return layer;layer.__rmCreditPatched=true;layer.getAttribution=function(){return (this._isEez?'VLIZ (MarineRegions.org)':'Natural Earth')+' | <a href="/credits.html">©</a>';};return layer;}
 if(typeof init==='function')window.rmInit_countries_globe=function(){var result=init.apply(this,arguments);patch(window.layer_countries_globe);patch(window.layer_eez_globe);return result;};
 var initEez=window.rmInit_eez_globe;if(typeof initEez==="function")window.rmInit_eez_globe=function(){return patch(initEez.apply(this,arguments));};
 patch(window.layer_countries_globe);patch(window.layer_eez_globe);
})();

/* Stop globe RAF work while this page is in a background tab, then draw the
   active globe immediately when it becomes visible again. */
(function () {
  if (window.__rmGlobeVisibilityHooked) return;
  window.__rmGlobeVisibilityHooked = true;
  var names = ["layer_countries_globe", "layer_eez_globe", "layer_earth_globe", "layer_moon_globe", "layer_mars_globe"];
  document.addEventListener("visibilitychange", function () {
    var hidden = !!document.hidden;
    names.forEach(function (name) {
      var layer = window[name];
      if (!layer) return;
      if (hidden) {
        if (layer._raf) cancelAnimationFrame(layer._raf);
        layer._raf = 0;
        return;
      }
      if (!layer._container || !layer._container.isConnected || !layer._renderer || typeof layer._animate !== "function") return;
      if (layer._raf) cancelAnimationFrame(layer._raf);
      layer._raf = 0;
      layer._lastRenderAt = 0;
      layer.__rm3dRenderState = null;
      layer.__rm3dLastRenderAt = 0;
      layer._animate();
    });
  });
})();



