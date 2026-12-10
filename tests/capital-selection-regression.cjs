// Regression: click -> popup -> actual globe label render frames.
// No network or tile downloads; DOM/camera adapters are deliberately minimal.
function runCapitalRegression(source,flatSource) {
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  function el(cls='') {
    const classes=new Set(cls.split(/\s+/).filter(Boolean)), children=[], events={};
    const style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
    const node={style,children,dataset:{},offsetWidth:30,offsetHeight:15,events,attrs:{},
      classList:{contains:c=>classes.has(c),toggle(c,on){on?classes.add(c):classes.delete(c);},add:c=>classes.add(c),remove:c=>classes.delete(c)},
      setAttribute(k,v){this.attrs[k]=String(v);if(k==='class'){classes.clear();String(v).split(/\s+/).forEach(c=>classes.add(c));}},
      appendChild(n){children.push(n);n.parentNode=this;return n;},
      insertBefore(n,b){const i=children.indexOf(b);if(i<0)throw Error('Missing reference');children.splice(i,0,n);n.parentNode=this;return n;},
      removeChild(n){const i=children.indexOf(n);if(i>=0)children.splice(i,1);n.parentNode=null;},
      remove(){if(this.parentNode)this.parentNode.removeChild(this);},
      querySelector(q){for(const c of children){if(q.split(',').some(k=>k.trim()==='svg'?c.tagName==='svg':c.classList.contains(k.trim().slice(1))))return c;const hit=c.querySelector(q);if(hit)return hit;}return null;},
      addEventListener(k,fn){events[k]=fn;},matches(){return false;},
      getBoundingClientRect(){return {width:1000,height:700,left:0,top:0};}
    };return node;
  }
  const features=[{properties:{name:'Madrid'},geometry:{coordinates:[-3.7,40.4]}},{properties:{name:'Paris'},geometry:{coordinates:[2.35,48.85]}}];
  const document={createElementNS(ns,tag){const n=el();n.tagName=tag;return n;},createElement(){return {getContext(){return {measureText(){return {width:35};}};}};}};
  const window={innerWidth:1000,rmEarthPointSelection:{select(){},clear(){}}};
  const RMCore={DomUtil:{create(tag,cls,parent){const n=el(cls);if(parent)parent.appendChild(n);return n;}}};
  const methods=[['_makeCapitalLabels','_ensureCapitalLabels'],['_updateCapitalLabels','_updateIconLabels'],['_showCapitalPopup','collectNavItems'],['_closePopup','_closePopupAndUrl']];
  const code=methods.map(([start,end])=>{const a=source.indexOf('      '+start+':'),b=source.indexOf('      '+end+':',a+1);assert(a>=0&&b>a,'Missing production method '+start);return source.slice(a,b);}).join('\n');
  const helper=source.slice(0,source.indexOf('const __icePulse'));
  const layer=new Function('window','document','RMCore','json_cities','location','sessionStorage','history','cameraToUrlZoom',helper+'\nreturn ({'+code+'});')(window,document,RMCore,{features},{search:'',hash:''},{setItem(){}},{pushState(){}},()=>5);
  Object.assign(layer,{_labelLayer:el(),_container:el(),_camera:{},_group:{updateMatrixWorld(){}},_renderer:{domElement:el()},_capitalsVisible:true,_equivalentFlatZoom(){return 4;},_labelVector(lon){return {x:lon/30,y:0,applyMatrix4(){return this;},project(){return this;}};},_isGlobeLabelFront(){return true;},_setHoverFeature(){},_setSelectedFeature(){},_positionPopup(){},_capitalSlug(p){return p.name.toLowerCase();}});
  const labels=layer._capitalLabels=layer._makeCapitalLabels(0,2);
  assert(labels.length===2,'Two capital labels must be built');
  const [madrid,paris]=labels;
  const casing=(marker,active)=>{
    const svg=marker.querySelector('svg'),dot=marker.querySelector('.rm-capital-dot'),a=dot.attrs;
    const outer=svg.querySelector('.rm-capital-halo-outer'),yellow=svg.querySelector('.rm-capital-halo-yellow');
    const base=a.fill==='#fff'&&a.stroke===(active?window.rmEarthActiveAreaStyle.dark:'#26343d')&&a['stroke-width']===(active?'2':'3')&&a['vector-effect']===(active?'non-scaling-stroke':'none')&&a['paint-order']===(active?'stroke fill':'normal');
    if(!active)return base&&!outer&&!yellow&&svg.children.length===1;
    return base&&svg.children.length===3&&svg.children[0]===outer&&svg.children[1]===yellow&&svg.children[2]===dot&&outer.attrs.stroke===window.rmEarthActiveAreaStyle.dark&&yellow.attrs.stroke===window.rmEarthActiveAreaStyle.yellow&&outer.attrs['stroke-width']==='18'&&yellow.attrs['stroke-width']==='16'&&[outer,yellow].every(r=>r.attrs['vector-effect']==='non-scaling-stroke'&&r.attrs.r===a.r&&r.attrs.fill==='none')&&svg.style.overflow==='visible';
  };
  const isActive=item=>item.el.classList.contains('rm-capital-active')&&casing(item.el,true);
  const isWhite=item=>!item.el.classList.contains('rm-capital-active')&&casing(item.el,false);
  const noCorners=item=>!item.el.querySelector('.rm-capital-focus');
  const slot=item=>layer._capitalLabelSlots.get(window.rmEarthCapitalLabelKey(item.feature));
  const click=item=>item.el.events.click({preventDefault(){},stopPropagation(){},clientX:500,clientY:350});
  layer._updateCapitalLabels();
  assert(isWhite(madrid)&&isWhite(paris)&&noCorners(madrid)&&noCorners(paris),'Initial state: white circles only');
  const originalSlots=labels.map(slot);assert(originalSlots.every(Number.isInteger),'Initial labels must be admitted');
  click(madrid);
  assert(layer._popup&&isActive(madrid)&&noCorners(madrid),'Madrid must have a separate yellow halo');
  for(let i=0;i<100;i++){layer._equivalentFlatZoom=()=>i%21;layer._updateCapitalLabels();assert(isActive(madrid)&&isWhite(paris)&&noCorners(madrid),'Madrid selection lost after render frame '+i);assert(labels.every((item,j)=>slot(item)===originalSlots[j]&&item.labelEl.style.visibility==='visible'),'Globe label jumped or disappeared at frame '+i);}
  assert(madrid.labelEl.style['-webkit-text-stroke']==='4px #ffff00','Selected label must have the yellow stroke');
  click(paris);
  for(let i=0;i<100;i++){layer._updateCapitalLabels();assert(!isActive(madrid)&&isActive(paris),'Paris selection lost after render frame '+i);}
  layer._closePopup();layer._updateCapitalLabels();
  assert(isWhite(madrid)&&isWhite(paris),'Closing popup must restore both white circles');
  // Simulate restored popup whose temporary wrapper was made before labels existed.
  layer._showCapitalPopup({...madrid,el:undefined},500,350);layer._updateCapitalLabels();
  assert(isActive(madrid)&&isWhite(paris),'Restored popup must rebind to the rendered capital');
  // Exercise the real 2D layout, projection and selection methods as well.
  const la=flatSource.indexOf('function layoutCityLabels(scene){'),lb=flatSource.indexOf('window.rmEarthSurfaceDistance=',la);
  assert(la>=0&&lb>la,'Missing flat layout');
  const flatMethod=name=>{const a=flatSource.indexOf(name+':function()'),b=flatSource.indexOf('\n',a);assert(a>=0,'Missing flat method '+name);return flatSource.slice(a,b).trim().replace(/,$/,'');};
  const flat=new Function('window','getComputedStyle','kind','id','scheduleCityLabelLayout',flatSource.slice(la,lb)+'\nreturn ({'+flatMethod('_projectMarkers')+','+flatMethod('project')+',layoutCityLabels});')(window,n=>n.style,()=> 'capitals',f=>f.properties.name,()=>{});
  const markers=features.map((feature,i)=>{const marker=el('rm-city-marker');marker.__rmFeature=feature;marker.__rmP3=[i*4,0,0];const svg=window.rmEarthCapitalSymbol(32),label=el('rm-city-label');marker.appendChild(svg);marker.appendChild(label);svg.getBoundingClientRect=()=>({width:Number(svg.attrs.width),height:Number(svg.attrs.height),left:parseFloat(marker.style.left)-Number(svg.attrs.width)/2,top:parseFloat(marker.style.top)-Number(svg.attrs.height)/2});label.getBoundingClientRect=()=>({width:35,height:15});return marker;});
  const container=el();container.clientWidth=1000;container.clientHeight=700;
  Object.assign(flat,{_container:container,_markers:markers,_flatCenter:{x:0,z:0},_flatZoom:4,_ppu(){return 30;}});
  flat._projectMarkers();flat.project();flat.layoutCityLabels(flat);
  const flatSlots=features.map(f=>flat._capitalLabelSlots.get(window.rmEarthCapitalLabelKey(f)));assert(flatSlots.every(Number.isInteger),'Flat labels must be admitted');
  for(let i=0;i<100;i++){flat._flatZoom=i%21;flat._activeFeature=features[i%2];flat._projectMarkers();flat.project();flat.layoutCityLabels(flat);markers.forEach((m,j)=>{assert(flat._capitalLabelSlots.get(window.rmEarthCapitalLabelKey(m.__rmFeature))===flatSlots[j]&&m.querySelector('.rm-city-label').style.visibility==='visible','Flat label moved or vanished');assert(m.querySelector('.rm-capital-dot').attrs.fill==='#fff','Original disk must remain white');assert(casing(m,j===i%2),'Flat halo must have 1/7/1 CSS pixel widths at every zoom');assert(!m.querySelector('.rm-capital-focus'),'Obsolete corners');});}
  flat._activeFeature=null;flat.project();assert(markers.every(m=>m.querySelector('.rm-capital-dot').attrs.fill==='#fff'&&casing(m,false)),'Flat close must restore white');
  // Central Europe: Vienna always west, Bratislava east where clear,
  // Berlin on the vertical axis where clear. No diagonal placements.
  const eu=[['Vienna',480,340],['Bratislava',503,340],['Berlin',440,170],['Prague',460,255],['Budapest',560,365],['Warsaw',630,160],['Ljubljana',425,425],['Zagreb',485,465],['Bern',290,350],['Paris',150,250],['Rome',380,565]];
  const entries=eu.map(([name,x,y],index)=>({key:name,name,label:el(),x,y,tw:Math.max(30,name.length*6),th:15,radius:9,size:32,selected:false,index}));
  const scene={};
  window.rmEarthLayoutCapitalLabels(scene,entries,1000,700);
  assert(scene._capitalLabelSlots.get('Vienna')===2,'Vienna must be west');
  assert(scene._capitalLabelSlots.get('Bratislava')===1,'Bratislava must be east when clear');
  assert(scene._capitalLabelSlots.get('Berlin')===0,'Berlin must be above when clear');
  const snapshot=new Map(scene._capitalLabelSlots);
  assert(snapshot.size===entries.length,'All fixture labels should be visible');
  for(let i=0;i<100;i++){
    entries.forEach((entry,j)=>{entry.selected=i%entries.length===j;entry.size=[32,48,64][i%3];entry.radius=entry.size*18/64;entry.x=500+(eu[j][1]-500)*(1+i/100);entry.y=350+(eu[j][2]-350)*(1+i/100);});
    window.rmEarthLayoutCapitalLabels(scene,entries,1000,700);
    entries.forEach(entry=>{const slot=scene._capitalLabelSlots.get(entry.key);assert(slot===snapshot.get(entry.key)&&slot>=0&&slot<4,'Cardinal anchor must persist: '+entry.name);assert(entry.label.style.visibility==='visible','Label lost: '+entry.name);});
  }

}
if(typeof require==='function'&&typeof module!=='undefined'&&require.main===module){
  const fs=require('node:fs');
  runCapitalRegression(fs.readFileSync(process.argv[2]||'world.js','utf8'),fs.readFileSync(process.argv[3]||'earth-flat2d.js','utf8'));
  console.log('Capital click / render / switch / close / restore regression passed');
}
