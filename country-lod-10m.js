/* Natural Earth 1:10m country LOD. Existing feature identities/metadata remain canonical. */
(function(){'use strict';
const ROOT='/data/countries-10m/', MIN=9;
let index=null,indexRequest=null,indexRetry=0;
const cache=new Map(), pending=new Map(), failures=new Map(), states=new WeakMap(), originals=new WeakMap(), lookup=new WeakMap(), mappings=new WeakMap();
const norm=v=>String(v??'').trim().toUpperCase();
const name=v=>norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'');
const valid=v=>v&&v!=='-99'&&v!=='99';
function wake(scene){scene._dirty=true;scene.__rmGlobeTilesDirty=true;}
function loadIndex(scene){
 if(index)return;
 if(indexRequest){indexRequest.then(()=>wake(scene));return;}
 if(Date.now()<indexRetry)return;
 indexRequest=fetch(ROOT+'index.json',{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(j=>{
  if(!Array.isArray(j.countries))throw Error('Invalid country index');
  index=j.countries.filter(x=>/^[A-Z0-9_-]+\.geojson$/i.test(x.file)&&Array.isArray(x.bbox));
 }).catch(()=>{indexRetry=Date.now()+60000;}).finally(()=>{indexRequest=null;wake(scene);});
}
function mapRows(source){
 if(mappings.has(source))return mappings.get(source);
 const fs=source.features||[], rows=new Map(), used=new Map();
 function one(list){return list.length===1?list[0]:null;}
 for(const f of fs){
  const p=f.properties||{}, a3=[p.code3,p.ISO_A3,p.iso_a3,p.ADM0_A3,p.id].map(norm).filter(v=>valid(v)&&/^[A-Z]{3}$/.test(v)),a2=[p.code2,p.ISO_A2,p.iso_a2,p.id].map(norm).filter(v=>valid(v)&&/^[A-Z]{2}$/.test(v));
  let r=one(index.filter(x=>a3.includes(norm(x.ADM0_A3))||a3.includes(norm(x.ISO_A3))));
  if(!r)r=one(index.filter(x=>a2.includes(norm(x.ISO_A2))));
  if(!r){const n=name(p.name);if(n)r=one(index.filter(x=>name(x.ADMIN)===n||name(x.NAME)===n));}
  if(r){rows.set(f,r);used.set(r.id,(used.get(r.id)||0)+1);}
 }
 for(const [f,r] of rows)if(used.get(r.id)!==1)rows.delete(f);
 mappings.set(source,rows);return rows;
}
function overlaps(b,v){
 if(!b||b[3]<v[1]||b[1]>v[3])return false;
 for(const offset of [-720,-360,0,360,720])if(b[2]+offset>=v[0]&&b[0]+offset<=v[2])return true;
 return false;
}
function load(row){
 if(cache.has(row.id))return Promise.resolve();
 if(pending.has(row.id))return pending.get(row.id);
 if((failures.get(row.id)||0)>Date.now())return Promise.resolve();
 const request=fetch(ROOT+row.file).then(r=>{if(!r.ok)throw Error(r.status);return r.json();}).then(f=>{
  if(f.id!==row.id||!['Polygon','MultiPolygon'].includes(f.geometry?.type)||!Array.isArray(f.geometry.coordinates))throw Error('Invalid geometry');
  cache.set(row.id,f.geometry);failures.delete(row.id);
 }).catch(()=>failures.set(row.id,Date.now()+60000)).finally(()=>pending.delete(row.id));
 pending.set(row.id,request);return request;
}
function view(scene,source,z,bounds,selected){
 if(!source?.features?.length||!(z>=MIN)){states.delete(scene);return source;}
 if(!index){loadIndex(scene);return source;}
 const rows=mapRows(source), wanted=[];
 for(const [f,row] of rows)if(f===selected||(row.parts?.length?row.parts:[row.bbox]).some(b=>overlaps(b,bounds)))wanted.push([f,row]);
 const key=wanted.map(x=>x[1].id).join('|');
 let state=states.get(scene);
 if(!state||state.source!==source){state={source,key:null,view:source,readyKey:null,pendingKey:null};states.set(scene,state);}
 state.key=key;
 const missing=wanted.filter(x=>!cache.has(x[1].id)&&(failures.get(x[1].id)||0)<=Date.now());
 if(missing.length&&state.pendingKey!==key){
  state.pendingKey=key;
  // Small parallel batches prevent a high-latitude view flooding the network.
  (async()=>{for(let i=0;i<missing.length;i+=4){if(states.get(scene)!==state||state.key!==key)break;await Promise.all(missing.slice(i,i+4).map(x=>load(x[1])));}})().finally(()=>{if(state.pendingKey===key)state.pendingKey=null;wake(scene);});
 }
 if(missing.length)return state.view;
 const ready=wanted.filter(x=>cache.has(x[1].id)), readyKey=ready.map(x=>x[1].id).join('|');
 if(state.readyKey===readyKey)return state.view;
 state.readyKey=readyKey;
 if(!ready.length){state.view=source;return source;}
 const replacements=new Map(ready.map(([f,r])=>{const detail={...f,geometry:cache.get(r.id)};originals.set(detail,f);return [f,detail];}));
 const derived={...source,features:source.features.map(f=>replacements.get(f)||f)};
 lookup.set(derived,replacements);state.view=derived;return derived;
}
function feature(data,f){if(!f)return f;const base=originals.get(f)||f;return lookup.get(data)?.get(base)||base;}
function flat(s,source){
 const p=s._ppu(),c=s._flatCenter,w=s._container.clientWidth,h=s._container.clientHeight;
 const lat=y=>Math.atan(Math.sinh(-y*Math.PI/180))*180/Math.PI;
 return view(s,source,s._flatZoom,[c.x-w/p,lat(c.z+h/p),c.x+w/p,lat(c.z-h/p)],s._activeFeature);
}
function globe(g,source,z){
 const lon=((-g._rotY*180/Math.PI-90+180)%360+360)%360-180,lat=Math.max(-90,Math.min(90,g._rotX*180/Math.PI));
 const span=Math.max(2,360/Math.pow(2,z)*Math.max(g._container.clientWidth,g._container.clientHeight)/128);
 const dx=Math.min(180,span/Math.max(.05,Math.cos(lat*Math.PI/180)));
 return view(g,source,z,[lon-dx,Math.max(-90,lat-span),lon+dx,Math.min(90,lat+span)],g._selectedFeature);
}
window.rmCountryDetailLOD={flat,globe,feature,original:f=>originals.get(f)||f};
})();
