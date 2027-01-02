/* Adjustable eastward Earth rotation, persisted separately from v= layer IDs. */
(function () {
 'use strict';
 var map=window.map;if(!map||!window.RMCore)return;
 var enabled=false,speed=200,last=performance.now(),nextId=0;
 var rate=2*Math.PI/(86164.0905*1000);
 function readState(){
  var params=new URLSearchParams(location.search||''),raw=parseInt(params.get('earthRotationSpeed'),10);
  enabled=params.get('earthRotation')==='1';
  speed=isFinite(raw)?Math.max(1,Math.min(2000,raw)):200;
 }
 function writeState(){
  var params=new URLSearchParams(location.search||'');
  if(enabled)params.set('earthRotation','1');else params.delete('earthRotation');
  if(speed===200)params.delete('earthRotationSpeed');else params.set('earthRotationSpeed',String(speed));
  var query=params.toString(),next=location.pathname+(query?'?'+query:'')+(location.hash||'');
  if(next!==location.pathname+location.search+(location.hash||''))history.replaceState(history.state,'',next);
 }
 readState();
 function globes(){
  var p=location.pathname.replace(/^\/cz(?=\/|$)/,'')||'/';if(!/^\/(earth|countries|eez|flags|coats)(\/|$)/.test(p)&&p!=='/')return [];
  return [window.layer_countries_globe,window.layer_eez_globe,window.layer_earth_globe].filter(function(g,i,a){return g&&a.indexOf(g)===i&&map.hasLayer(g)&&g._group;});
 }
 function controls(){
  if(document.hidden)return;
  // Projection intent stays stable while Countries/EEZ swap their scene layers.
  var visible=!!(window.rmEarthGlobeOptions&&window.rmEarthGlobeOptions.isGlobe());
  document.querySelectorAll('.rm-clouds-row').forEach(function(cloud){
   var row=cloud.parentNode.querySelector('.rm-rotation-row');
   if(row&&!row.querySelector('.rm-rotation-slider-tray')){row.remove();row=null;}
   if(!row){
    row=document.createElement('div');row.className='rm-rotation-row';
    var label=document.createElement('label');label.textContent='Rotation';
    var slider=document.createElement('input');slider.type='range';slider.min='1';slider.max='2000';slider.step='1';slider.value=String(Math.max(1,speed));slider.className='rm-rotation-speed';slider.setAttribute('aria-label','Rotation speed');
    var valueBox=document.createElement('span');valueBox.className='rm-rotation-slider-value';
    var value=document.createElement('input');value.type='text';value.inputMode='numeric';value.className='rm-rotation-value';value.setAttribute('aria-label','Rotation multiplier');value.setAttribute('maxlength','5');value.value=String(speed);
    var times=document.createElement('span');times.textContent='×';valueBox.append(value,times);
    var input=document.createElement('input');input.type='checkbox';input.className='rm-rotation-toggle';input.setAttribute('aria-label','Rotation');input.id='rm-rotation-'+(++nextId);label.htmlFor=input.id;
    var tray=document.createElement('div');tray.className='rm-rotation-slider-tray';tray.setAttribute('aria-label','Rotation speed controls');tray.append(slider,valueBox);
    row.append(label,input,tray);cloud.insertAdjacentElement('afterend',row);
    RMCore.DomEvent.disableClickPropagation(row);RMCore.DomEvent.disableScrollPropagation(row);
    input.addEventListener('change',function(){enabled=input.checked;writeState();last=performance.now();controls();updateTick();});
    slider.addEventListener('input',function(){tick();speed=Math.max(1,Math.min(2000,Number(slider.value)));writeState();controls();});
    value.addEventListener('input',function(){if(!/^\d+$/.test(value.value))return;tick();speed=Math.max(1,Math.min(2000,Number(value.value)));writeState();controls();});
    value.addEventListener('blur',function(){value.value=String(speed);controls();});
    value.addEventListener('keydown',function(event){event.stopPropagation();if(event.key==='Enter')value.blur();});
   }
   row.hidden=!visible;row.style.display=visible?'contents':'none';
   row.querySelector('.rm-rotation-toggle').checked=enabled;
   var tray=row.querySelector('.rm-rotation-slider-tray');tray.classList.toggle('is-open',enabled);tray.setAttribute('aria-hidden',enabled?'false':'true');
   row.querySelector('.rm-rotation-speed').min='1';
   row.querySelector('.rm-rotation-speed').value=String(Math.max(1,speed));
   row.querySelector('.rm-rotation-speed').setAttribute('aria-valuetext',speed+' times real speed');
   var value=row.querySelector('.rm-rotation-value');
   if(document.activeElement!==value)value.value=String(speed);
   value.style.setProperty('width',Math.max(1,Math.min(5,value.value.length))+'ch','important');
  });
 }
 function tick(){
  var now=performance.now(),elapsed=Math.max(0,Math.min(100,now-last));last=now;
  if(!enabled||document.hidden)return;
  globes().forEach(function(g){
   if(g._drag||!isFinite(g._rotY))return;
   // Increasing the sphere's Y angle moves its surface west-to-east.
   g._rotY+=speed*rate*elapsed;g.__rmGlobeTilesDirty=true;
  });
 }
 var tickTimer=0,controlsTimer=0;
 function frame(){tickTimer=0;if(!enabled||document.hidden||!globes().length)return;tick();tickTimer=requestAnimationFrame(frame);}
 function updateTick(){if(tickTimer){cancelAnimationFrame(tickTimer);tickTimer=0;}last=performance.now();if(enabled&&!document.hidden&&globes().length)tickTimer=requestAnimationFrame(frame);}
 function syncTick(){if(!enabled||document.hidden||!globes().length){if(tickTimer)cancelAnimationFrame(tickTimer);tickTimer=0;}else if(!tickTimer)updateTick();}
 function stopTimers(){if(tickTimer)cancelAnimationFrame(tickTimer);if(controlsTimer)clearInterval(controlsTimer);tickTimer=controlsTimer=0;}
 function startTimers(){if(document.hidden)return;if(!tickTimer&&enabled)updateTick();if(!controlsTimer)controlsTimer=setInterval(function(){controls();syncTick();},500);}
 map.on('layeradd layerremove baselayerchange rmroute',function(){controls();syncTick();});window.addEventListener('rm-earth-globe-options',function(){controls();syncTick();});window.addEventListener('popstate',function(){readState();last=performance.now();controls();updateTick();});
 document.addEventListener('visibilitychange',function(){last=performance.now();if(document.hidden)stopTimers();else{startTimers();controls();}});
 startTimers();controls();
})();

;(function(){
 window.rmEarthPlateTectonics=window.rmRegisterLayer({
  id:'72',key:'plate-tectonics',selectionParam:'plate',geometry:'polygon',name:'Tectonic',nameCs:'Tektonika',priority:35,
  data:'/data/tectonic-plates.geojson?v=20261229-tectonic-details-2',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/tectonic-plates.geojson?v=20261229-tectonic-details-2',
  minFeatures:52,background:false,fillOpacityControl:true,globeMode:'texture',color:f=>f.properties.color,outline:'#665d68',outlineWidth:.8,
  featureName:f=>f.properties.name+' Plate',
  fields:[{key:'Code',name:'Plate code',nameCs:'Kód desky'}],
  credit:'Tectonic plates: <a href="https://doi.org/10.1029/2001GC000252">Peter Bird (2003), PB2002</a>; <a href="https://github.com/fraxen/tectonicplates">Hugo Ahlenius / Nordpil</a> (ODC Attribution).',
  legend:'note',legendRows:[{colors:['#e9ad83','#96c7a2','#b9a2d9','#e7d17c','#83c5d5','#e6a0ad'],symbol:'area',name:'Tectonic plates',nameCs:'Tektonické desky'},{color:'#d32f2f',symbol:'point',name:'Volcanoes',nameCs:'Sopky'},{color:'#26343c',symbol:'outline',name:'Earthquakes M7.5+ (1750–)',nameCs:'Zemětřesení M7.5+ (1750–)'},{color:'#a51c45',symbol:'line',name:'Subduction',nameCs:'Subdukce'},{color:'#d45b23',symbol:'line',name:'Convergence',nameCs:'Konvergence'},{color:'#008b9d',symbol:'line',name:'Divergence',nameCs:'Divergence'},{color:'#7649a4',symbol:'line',name:'Transform fault',nameCs:'Transformní zlom'},{color:'#243645',symbol:'line',name:'Relative motion',nameCs:'Relativní pohyb'},{color:'#ffff00',symbol:'area',name:'Selected plate',nameCs:'Vybraná deska'}]
 });
 window.rmEarthPlateTectonics.setFillOpacity(0.5);
 window.rmEarthVolcanoes=window.rmRegisterLayer({
  popup:({properties:p})=>{
   if(!["221101","221113","222120","223030","224010","234000","234010","241130","242005","242030","242050","243030","243040","243060",
       "211040","372020","372070","373010","373030","373050","373060","373080","376010","382010"].includes(String(p.id)))return {};
   const file=p.id+'.jpg',cs=/^cs/i.test(document.documentElement.lang);
   return {__rm_photo_detail:true,__rm_media_html:'<img class="rm-pop-photo" data-rm-kind="img" src="/images/volcanoes/thumbs/'+file+'" data-rm-full="/images/volcanoes/'+file+'" alt="'+p.name.replace(/"/g,'&quot;')+' (AI)" style="aspect-ratio:3/2!important;width:100%;height:auto!important"><small style="display:block;text-align:center;padding:4px;font:13px/1.5 var(--ui-font);color:#444">'+(cs?'Ilustrace AI':'AI illustration')+'</small>'};
  },
  id:'72',detailOf:'plate-tectonics',key:'volcanoes',selectionParam:'volcano',geometry:'point',name:'Volcanoes',nameCs:'Sopky',
  data:'/data/volcanoes.geojson?v=20261229-tectonic-details-2',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/volcanoes.geojson?v=20261229-tectonic-details-2',
  minFeatures:350,background:false,radius:4,pointZoom:8,labels:false,color:()=> '#d32f2f',
  fields:[{key:'Country',name:'Country',nameCs:'Stát'},{key:'Elevation (m)',name:'Elevation (m)',nameCs:'Nadmořská výška (m)'},{key:'Primary Volcano Type',name:'Volcano type',nameCs:'Typ sopky'},{key:'Last Known Eruption',name:'Last known eruption',nameCs:'Poslední známá erupce'},{key:'Activity Evidence',name:'Activity evidence',nameCs:'Doklad aktivity'},{key:'Tectonic Setting',name:'Tectonic setting',nameCs:'Tektonické prostředí'}]
 });
 window.rmEarthEarthquakes=window.rmRegisterLayer({
  id:'72',detailOf:'plate-tectonics',key:'earthquakes',selectionParam:'quake',geometry:'point',name:'Earthquakes',nameCs:'Zemětřesení',
  data:'/data/earthquakes-m75.geojson',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/earthquakes-m75.geojson',
  minFeatures:863,background:false,radius:7,pointZoom:7,labels:false,
  pointRadius:f=>3+8*(f.properties.magnitude-7),color:()=> 'rgba(0,0,0,0)',
  fields:[{key:'magnitude',name:'Magnitude',nameCs:'Magnitudo'},{key:'date',name:'Date',nameCs:'Datum'},{key:'depth',name:'Depth (km)',nameCs:'Hloubka (km)'}],
  credit:'Earthquakes: NOAA/NCEI Global Significant Earthquake Database.'
 });
 const boundaryColors={SUB:'#a51c45',CCB:'#d45b23',OCB:'#d45b23',CRB:'#008b9d',OSR:'#008b9d',CTF:'#7649a4',OTF:'#7649a4',motion:'#243645'};
 window.rmEarthTectonicBoundaries=window.rmRegisterLayer({
  id:'72',detailOf:'plate-tectonics',key:'tectonic-boundaries',selectionParam:'tectonicboundary',geometry:'line',
  data:'/data/tectonic-boundaries.geojson',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/tectonic-boundaries.geojson',
  minFeatures:1700,background:false,labels:false,lineWidth:1.6,color:f=>boundaryColors[f.properties.kind]||'#243645',
  featureLineWidth:f=>f.properties.kind==='motion'?1.5:f.properties.kind==='SUB'?2.4:1.6,
  fields:[{key:'plates',name:'Plate pair',nameCs:'Dvojice desek'},{key:'speed',name:'Relative velocity (mm/year)',nameCs:'Relativní rychlost (mm/rok)'},{key:'azimuth',name:'Left plate relative azimuth (°)',nameCs:'Relativní azimut levé desky (°)'}],
  credit:'Plate boundaries and relative velocities: Peter Bird (2003), PB2002; Nordpil (ODC Attribution).'
 });
 const originalClick=window.rmEarthThematicPopupClick,originalHit=window.rmEarthThematicPopupHit;
 window.rmEarthThematicPopupClick=function(scene,event){
  const v=window.rmEarthVolcanoes,p=window.rmEarthPlateTectonics,q=window.rmEarthEarthquakes,b=window.rmEarthTectonicBoundaries;
  if(v.active()&&!window.rmMeasureTopIsOn?.()&&!window.rmCoordsTopIsOn?.()){
   if(v.hit(scene,event)){b.close();p.close();q.close();return v.mapClick(scene,event);}
   if(q.hit(scene,event)){b.close();p.close();v.close();return q.mapClick(scene,event);}
   v.close();q.close();if(b.hit(scene,event)){p.close();return b.mapClick(scene,event);}b.close();
  }
  return originalClick(scene,event);
 };
 window.rmEarthThematicPopupHit=function(scene,event){return (window.rmEarthVolcanoes.active()&&window.rmEarthVolcanoes.hit(scene,event))||(window.rmEarthEarthquakes.active()&&window.rmEarthEarthquakes.hit(scene,event))||(window.rmEarthTectonicBoundaries.active()&&window.rmEarthTectonicBoundaries.hit(scene,event))||originalHit(scene,event);};

 const fixLabel=()=>{const row=document.querySelector('.rm-plate-tectonics-row');const label=row?.querySelector('.rm-lbl');if(label){const name=/^cs/i.test(document.documentElement.lang)?'Tektonika':'Tectonic';if(label.textContent!==name)label.textContent=name;}};
 fixLabel();new MutationObserver(fixLabel).observe(document.body,{childList:true,subtree:true});
})();

/* Rivers lake detail: shared polygon renderer, matching drainage colors. */
(function(){
 'use strict';
 const parent=window.rmEarthRivers,under=window.rmEarthRiversBasinUnderlay;
 if(!parent||!under||!window.rmRegisterLayer||window.rmEarthRiverLakes)return;
 const lake=window.rmEarthRiverLakes=window.rmRegisterLayer({
 id:'69',detailOf:'rivers',key:'river-lakes',selectionParam:'riverlake',geometry:'polygon',
 name:'Lakes',nameCs:'Jezera',data:'/data/river-lakes-ready.geojson?v=1',fallback:'https://raw.githubusercontent.com/kelv-cz/moremaps/main/data/river-lakes-ready.geojson',
 minFeatures:1355,background:false,labels:false,globeMode:'texture',outlineWidth:.5,outline:'rgba(0,0,0,0)',
 color:f=>f.properties.lakeColor||'#687880',fields:[],
 credit:'Lakes: Natural Earth (public domain)'
 });
 const lakeStyle=document.createElement('style');lakeStyle.textContent='canvas[data-rm-vector-layer="river-lakes"]{z-index:4!important}';document.head.appendChild(lakeStyle);
 const click=window.rmEarthThematicPopupClick,hit=window.rmEarthThematicPopupHit;
 window.rmEarthThematicPopupClick=function(g,e){if(lake.active()&&!window.rmMeasureTopIsOn?.()&&!window.rmCoordsTopIsOn?.()){if(lake.hit(g,e)){parent.close();under.close();return lake.mapClick(g,e);}lake.close();}return click(g,e);};
 window.rmEarthThematicPopupHit=function(g,e){return (lake.active()&&lake.hit(g,e))||hit(g,e);};
})();

// GitHub write test: comment only.
