/* Live aircraft of the Airports & Flights layer (v=99). One shared file, new each 100 seconds (.github/workflows/flights-cache.yml);
   the browser never contacts OpenSky. In between, aircraft move on by estimate: the last speed and course. */
(function(){
 'use strict';
 if(!window.rmRegisterLayer||!document.getElementById('map'))return;
 const FILE='/data/flights-live.json.gz',D=Math.PI/180,R=6371000,PARAM='flight',KEY='flights';
 const REFRESH=100000,RETRY=60000,STALE=1800000,EASE=4000;
 const COLOR='#37434b';
 const cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang),tr=(en,cz)=>cs()?cz:en;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 const number=n=>Math.round(n).toLocaleString(cs()?'cs-CZ':'en-US');
 const merc=lat=>Math.asinh(Math.tan(lat*D))/D;
 const active=()=>window.RMLayers.isActive(KEY);
 const airports=window.rmEarthAirports,airport=()=>!!window.RMMapState.params().get('airport');
 const selected=()=>active()?(window.RMMapState.params().get(PARAM)||''):'';
 const write=id=>window.rmEarthWriteThematicSelection(PARAM,id,active());
 let planes=[],byId=new Map(),updated=0,skew=0,state='loading',loading=null,next=0,generation=0;
 let owner=null,canvas=null,ctx=null,raf=0,frame='',moved=0,shown=[],panel=null,panelId='',credited=false;
 const now=()=>Date.now()+skew;
 const CREDIT='Flights: <a href="https://opensky-network.org/" target="_blank" rel="noopener">The OpenSky Network</a>';

 function scene(){
  const m=window.map;if(!m)return null;
  if(window.rmEarthGlobeOptions?.isGlobe())return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].find(g=>g&&m.hasLayer(g)&&g._container&&g._camera&&g._group)||null;
  const g=window.layer_earth_2d;return g&&m.hasLayer(g)&&g._container&&g._flatCenter&&g._earthProjection?g:null;
 }
 // Row: ICAO address, call sign, country index, longitude, latitude, altitude (m),
 // speed (m/s), track (degrees), climb (m/s), seconds between the position and the file.
 function accept(d){
  if(!d||!Number.isFinite(d.time)||!Array.isArray(d.rows)||!Array.isArray(d.countries))throw Error('Invalid flight file');
  const old=byId,t=now(),list=[];
  for(const r of d.rows){
   if(!Number.isFinite(r[3])||!Number.isFinite(r[4])||Math.abs(r[4])>89)continue;
   const p={id:r[0],name:r[1]||r[0].toUpperCase(),call:r[1],country:d.countries[r[2]]||'',lon0:r[3],lat0:r[4],alt:r[5],speed:r[6],track:r[7],climb:r[8],at:(d.time-(r[9]||0))*1000,
    sin:Math.sin(r[4]*D),cos:Math.cos(r[4]*D),ex:0,ey:0,since:t,lon:0,lat:0,course:r[7],gone:false};
   // Glide from the drawn place to the corrected one instead of jumping.
   const o=old.get(p.id);
   if(o&&!o.gone){place(o,t);place(p,t);const ex=((o.lon-p.lon+540)%360)-180,ey=o.lat-p.lat;if(Math.abs(ex)<1&&Math.abs(ey)<1){p.ex=ex;p.ey=ey;}}
   list.push(p);
  }
  planes=list;byId=new Map(list.map(p=>[p.id,p]));updated=d.time*1000;generation++;moved=0;
 }
 // On along the great circle. One that descends to the ground meanwhile has landed.
 function place(p,t){
  const s=Math.max(0,(t-p.at)/1000);
  p.gone=p.climb<-1&&p.alt!=null&&p.alt+p.climb*s<0;if(p.gone)return;
  const left=p.ex||p.ey?Math.max(0,1-(t-p.since)/EASE):0;
  let lon=p.lon0,lat=p.lat0;
  if(p.speed>0&&p.track!=null){
   const w=p.speed*s/R,sw=Math.sin(w),cw=Math.cos(w),a=p.track*D,sa=Math.sin(a),ca=Math.cos(a),y=p.sin*cw+p.cos*sw*ca;
   lat=Math.asin(Math.max(-1,Math.min(1,y)))/D;lon+=Math.atan2(sa*sw*p.cos,cw-p.sin*y)/D;
   p.course=(Math.atan2(sa*p.cos,cw*ca*p.cos-sw*p.sin)/D+360)%360;
  }
  p.lon=((lon+p.ex*left+540)%360+360)%360-180;p.lat=Math.max(-89.9,Math.min(89.9,lat+p.ey*left));
 }
 const fresh=()=>updated>0&&now()-updated<STALE;
 function load(){
  // The airports come first.
  if(loading||Date.now()<next||!airports.stats().ready&&!airports.stats().error)return;
  loading=(async()=>{
   try{
    const r=await fetch(FILE+'?t='+Math.floor(Date.now()/50000),{cache:'no-cache'});if(!r.ok)throw Error('HTTP '+r.status);
    const packed=r.headers.get('Content-Encoding')!=='gzip',d=await new Response(packed?r.body.pipeThrough(new DecompressionStream('gzip')):r.body).json();
    // A clock behind the file would show an aircraft before its last known place.
    skew=Math.max(0,d.time*1000-Date.now());
    if(d.time*1000!==updated)accept(d);
    state=fresh()?'live':'unavailable';next=Date.now()+(fresh()?REFRESH:RETRY);
   }catch(e){console.warn('Moremaps flights:',e.message);next=Date.now()+RETRY;if(!fresh())state='unavailable';}
  })().finally(()=>{loading=null;frame='';});
 }

 function projector(g,w,h){
  if(g._flatCenter){const view=g._earthProjection.view();return (lon,lat)=>Math.abs(lat)>85.05?null:g._earthProjection.screen(lon,-merc(lat),view);}
  const T=window.THREE;if(!T)return ()=>null;
  g._group.updateWorldMatrix(true,false);
  const m=new T.Matrix4().multiplyMatrices(g._camera.projectionMatrix,g._camera.matrixWorldInverse).multiply(g._group.matrixWorld).elements,eye=g._group.worldToLocal(g._camera.getWorldPosition(new T.Vector3()));
  return (lon,lat)=>{
   const c=Math.cos(lat*D),x=Math.cos(lon*D)*c,y=Math.sin(lat*D),z=-Math.sin(lon*D)*c;
   if(x*eye.x+y*eye.y+z*eye.z<=1.00001)return null;
   const q=m[3]*x+m[7]*y+m[11]*z+m[15];if(q<=0)return null;
   return {x:((m[0]*x+m[4]*y+m[8]*z+m[12])/q+1)*w/2,y:(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/q)*h/2};
  };
 }
 const outline=new Path2D('M0-9C1-9 1.4-7.6 1.4-6V-2.6L9 2.4V4.2L1.4 1.8V5.8L3.6 7.6V9L0 7.9L-3.6 9V7.6L-1.4 5.8V1.8L-9 4.2V2.4L-1.4-2.6V-6C-1.4-7.6-1-9 0-9Z');
 const sprites=new Map();
 function sprite(color,size,ratio){
  const key=color+size+'|'+ratio;let c=sprites.get(key);
  if(!c){
   if(sprites.size>60)sprites.clear();
   c=document.createElement('canvas');c.width=c.height=Math.ceil((size+4)*ratio);
   const x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.scale(size/18*ratio,size/18*ratio);
   x.lineJoin='round';x.lineWidth=3;x.strokeStyle='#fff';x.stroke(outline);x.fillStyle=color;x.fill(outline);sprites.set(key,c);
  }
  return c;
 }
 function draw(g,w,h,ratio){
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);shown=[];
  // A selected airport stands alone with its routes.
  if(!fresh()||airport())return;
  const project=projector(g,w,h),zoom=window.rmEarthLineZoom(g),icons=zoom>=5,id=selected(),size=Math.round(Math.min(22,10+(zoom-5)*2.4));
  for(const p of planes){
   if(p.gone)continue;
   const q=project(p.lon,p.lat);if(!q||!(q.x>-12&&q.x<w+12&&q.y>-12&&q.y<h+12))continue;
   shown.push({p,x:q.x,y:q.y});
  }
  if(!icons){
   const r=Math.max(1,Math.min(2.2,.6+zoom*.3));ctx.beginPath();
   for(const s of shown){ctx.moveTo(s.x+r,s.y);ctx.arc(s.x,s.y,r,0,2*Math.PI);}
   ctx.fillStyle=COLOR;ctx.fill();
  }
  const angled=s=>{
   // Direction on the screen, so that it is right on both maps and after turning them.
   const p=s.p,step=.02;let angle=0;
   if(p.course!=null){const q=project(p.lon+step*Math.sin(p.course*D)/Math.max(.02,Math.cos(p.lat*D)),p.lat+step*Math.cos(p.course*D));if(q)angle=Math.atan2(q.x-s.x,s.y-q.y);}
   const chosen=p.id===id,image=sprite(COLOR,chosen?Math.max(20,size+4):size,ratio),side=image.width/ratio;
   ctx.save();ctx.translate(s.x,s.y);ctx.rotate(angle);ctx.drawImage(image,-side/2,-side/2,side,side);ctx.restore();
  };
  if(icons)shown.forEach(angled);
  const chosen=shown.find(s=>s.p.id===id);
  if(chosen){
   if(!icons)angled(chosen);
   const {x,y}=chosen,r=15,text=chosen.p.name;
   ctx.lineWidth=2;ctx.strokeStyle='#ffdc00';ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.stroke();
   ctx.font='bold 12px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
   const width=ctx.measureText(text).width+8,top=y-r-23;
   ctx.fillStyle='#ffff00';ctx.fillRect(x-width/2,top,width,18);ctx.strokeStyle='#111';ctx.strokeRect(x-width/2,top,width,18);ctx.fillStyle='#111';ctx.fillText(text,x,top+9);
  }
 }

 function hidePanel(){
  if(!panel)return;if(owner?._popup===panel){owner._popupGlobeAnchor=null;owner._camera?.clearViewOffset?.();}
  window.rmRemoveDetailPopup(owner,panel);panel=null;panelId='';window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();
 }
 function close(){write('');hidePanel();frame='';if(owner)owner._dirty=true;}
 const compass=d=>(cs()?['S','SV','V','JV','J','JZ','Z','SZ']:['N','NE','E','SE','S','SW','W','NW'])[Math.round(d/45)%8];
 const facts=[
  ['call',tr('Call sign','Volací znak'),p=>p.call||'—'],
  ['country',tr('Registered in','Registrováno v'),p=>p.country||'—'],
  ['alt',tr('Altitude','Výška'),p=>p.alt==null?'—':number(p.alt)+' m'],
  ['speed',tr('Ground speed','Rychlost vůči zemi'),p=>p.speed==null?'—':number(p.speed*3.6)+' km/h'],
  ['track',tr('Heading','Směr letu'),p=>p.track==null?'—':Math.round(p.track)%360+'° '+compass(p.track)],
  ['climb',tr('Climb or descent','Stoupání nebo klesání'),p=>p.climb==null?'—':Math.abs(p.climb)<.5?tr('Level flight','Letí vodorovně'):(p.climb>0?'+':'−')+Math.abs(p.climb).toFixed(1)+' m/s'],
  ['icao',tr('ICAO address','Adresa ICAO'),p=>p.id.toUpperCase()],
  ['age',tr('Last known position','Poslední známá poloha'),p=>{const m=Math.max(0,Math.round((now()-p.at)/60000));return tr(m+' min ago','před '+m+' min')+tr(', estimated since',', dál odhad');}]
 ];
 function updatePanel(p){for(const [key,,value] of facts){const el=panel.querySelector('[data-flight="'+key+'"]'),text=value(p);if(el&&el.textContent!==text)el.textContent=text;}}
 function showPanel(){
  const id=selected();if(!owner||!id){hidePanel();return;}
  const p=byId.get(id);
  // The aircraft landed or is out of reach of the receivers.
  if(!p||p.gone||!fresh()){if(state!=='loading')close();return;}
  if(panel&&(!panel.isConnected||owner._popup!==panel)){close();return;}
  if(panel&&panelId===id){updatePanel(p);return;}
  hidePanel();window.rmEarthSatellites?.close();if(owner._popup)owner._closePopup?.();
  const html=window.rmUniversalPopupHtml({name:p.name,desc:'',type:'flight',id:p.id,__rm_nav:KEY,__rm_facts_html:facts.map(([key,label])=>'<div class="pop-row"><span>'+esc(label)+': <strong data-flight="'+key+'"></strong></span></div>').join('')});
  panel=window.rmCreateDetailPopup(owner,html,close,'rm-flights-popup').root;panelId=id;owner._popupGlobeAnchor=null;updatePanel(p);
  owner._positionPopup?.(panel,owner._container.clientWidth/2,owner._container.clientHeight/2);window.rmUiOnPopupOpen?.(panel,null,owner);window.rmSyncWideDetailNow?.();window.rmSyncMobileDetailNow?.();window.rmSetSpaceFeatureTitle?.('earth',p.name);
 }
 const feature=p=>p?{type:'Feature',properties:{id:p.id,name:p.name},geometry:{type:'Point',coordinates:[p.lon,p.lat]}}:null;
 function pick(g,e){
  if(g!==owner)return null;
  const box=g._container.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;let best=null,distance=airports.hit(g,e)?36:144;
  for(const s of shown){const d=(s.x-x)**2+(s.y-y)**2;if(d<distance){distance=d;best=s.p;}}
  return best;
 }
 function mapClick(g,e){
  if(!active()||g!==scene())return false;
  const p=pick(g,e);if(!p){close();return true;}
  if(panel&&(!panel.isConnected||g._popup!==panel))hidePanel();
  write(p.id);frame='';showPanel();return true;
 }
 function navigate(dir){
  const p=byId.get(selected());if(!p)return;
  const list=planes.filter(q=>!q.gone).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:a.id<b.id?-1:1),to=list[window.rmObjectNavigation.index(list.indexOf(p),list.length,dir)];if(!to)return;
  write(to.id);frame='';showPanel();window.rmMapViewStateIsolation?.cancelPendingProjection('earth');window.rmFitEarthRegisteredPoint?.(owner,feature(to),6);
 }

 function detach(){hidePanel();owner?._container?.classList.remove('rm-flights-on');canvas?.remove();canvas=ctx=owner=null;shown=[];frame='';}
 function attach(g){
  if(owner===g&&canvas?.parentNode===g._container)return;detach();owner=g;g._container.classList.add('rm-flights-on');
  canvas=document.createElement('canvas');canvas.className='rm-earth-flights';canvas.setAttribute('aria-hidden','true');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none';g._container.insertBefore(canvas,g._container.querySelector('canvas[data-rm-vector-layer="airports"]'));ctx=canvas.getContext('2d');
 }
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;detach();if(credited){window.map?.attributionControl?.removeAttribution(CREDIT);credited=false;}}
 function tick(){
  raf=0;if(!active()||document.hidden){stop();return;}
  raf=requestAnimationFrame(tick);load();
  if(state==='live'&&!fresh())state='unavailable';
  const g=scene();if(!g){if(owner)detach();return;}
  attach(g);if(!credited){window.map?.attributionControl?.addAttribution(CREDIT);credited=true;}
  const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2);if(!w||!h)return;
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);frame='';}
  // From afar an aircraft needs many seconds to cross one pixel.
  const clock=performance.now(),pause=window.rmEarthLineZoom(g)>=7?100:1000;
  if(!moved||clock-moved>=pause){moved=clock;const t=now();for(const p of planes)place(p,t);showPanel();}
  const key=[w,h,ratio,moved,generation,state,selected(),airport()].concat(g._flatCenter?[g._earthProjection.revision,g._flatCenter.x,g._flatCenter.z,g._ppu()]:[...g._group.matrixWorld.elements,...g._camera.matrixWorld.elements,...g._camera.projectionMatrix.elements]).join('|');
  if(key!==frame){frame=key;draw(g,w,h,ratio);}
 }
 function sync(){if(active()&&!document.hidden){if(!raf)raf=requestAnimationFrame(tick);}else if(raf||owner)stop();}
 // One more row in the legend of the airports.
 const legend=airports.legend;
 airports.legend=()=>{
  const list=legend(),time=fresh()?new Date(updated).toLocaleTimeString(cs()?'cs-CZ':'en-GB',{hour:'2-digit',minute:'2-digit'}):'';
  return list&&{...list,rows:[...list.rows,{color:COLOR,symbol:'point',name:time?'Aircraft, '+time:state==='loading'?'Aircraft…':'Aircraft: no data now',nameCs:time?'Letadla, '+time:state==='loading'?'Letadla…':'Letadla: teď bez dat'}]};
 };
 // Country names stay, but a click on an aircraft under a name must reach the aircraft.
 const style=document.createElement('style');style.textContent='.rm-flights-on .rm-country-label-clickable{pointer-events:none!important}';document.head.appendChild(style);
 window.rmEarthFlights=window.rmRegisterLayer({id:'99',detailOf:'airports',key:KEY,type:'flight',selectionParam:PARAM,geometry:'point',adapter:{
  borders:'below',active,legend:()=>null,sync,mapClick,hit:(g,e)=>!!pick(g,e),close,navigate,fitFeature:()=>feature(byId.get(selected())),
  stats:()=>({ready:fresh(),state,count:planes.length,drawn:shown.length,updated,selected:selected(),points:shown.slice(0,50).map(s=>({id:s.p.id,x:s.x,y:s.y}))})
 }});
 const flights=window.rmEarthFlights,click=window.rmEarthThematicPopupClick,hit=window.rmEarthThematicPopupHit;
 window.rmEarthThematicPopupClick=(g,e)=>{
  if(active()&&!window.rmMeasureTopIsOn?.()&&!window.rmCoordsTopIsOn?.()){
   if(flights.hit(g,e)){airports.close();return flights.mapClick(g,e);}
   if(selected())close();
  }
  return click(g,e);
 };
 window.rmEarthThematicPopupHit=(g,e)=>active()&&flights.hit(g,e)||hit(g,e);
 window.map?.on('layeradd layerremove baselayerchange rmroute',sync);
 ['rmroute','popstate','rm-earth-globe-options','pageshow','focus'].forEach(type=>window.addEventListener(type,sync));
 document.addEventListener('change',()=>queueMicrotask(sync));document.addEventListener('visibilitychange',sync);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel&&!document.querySelector('.rm-lightbox'))close();});
 sync();
})();
