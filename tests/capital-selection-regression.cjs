// Regression: click -> popup -> actual globe label render frames.
// No network or tile downloads; DOM/camera adapters are deliberately minimal.
function runCapitalRegression(source) {
  const assert=(ok,message)=>{if(!ok)throw new Error(message);};
  function el(cls='') {
    const classes=new Set(cls.split(/\s+/).filter(Boolean)), children=[], events={};
    const style={setProperty(k,v){this[k]=v;},removeProperty(k){delete this[k];}};
    const node={style,children,dataset:{},offsetWidth:30,offsetHeight:15,events,
      classList:{contains:c=>classes.has(c),toggle(c,on){on?classes.add(c):classes.delete(c);},add:c=>classes.add(c),remove:c=>classes.delete(c)},
      setAttribute(k,v){if(k==='class'){classes.clear();String(v).split(/\s+/).forEach(c=>classes.add(c));}},
      appendChild(n){children.push(n);n.parentNode=this;return n;},
      removeChild(n){const i=children.indexOf(n);if(i>=0)children.splice(i,1);n.parentNode=null;},
      remove(){if(this.parentNode)this.parentNode.removeChild(this);},
      querySelector(q){for(const c of children){if(q.split(',').some(k=>c.classList.contains(k.trim().slice(1))))return c;const hit=c.querySelector(q);if(hit)return hit;}return null;},
      addEventListener(k,fn){events[k]=fn;},matches(){return false;},
      getBoundingClientRect(){return {width:1000,height:700,left:0,top:0};}
    };return node;
  }
  const features=[{properties:{name:'Madrid'},geometry:{coordinates:[-3.7,40.4]}},{properties:{name:'Paris'},geometry:{coordinates:[2.35,48.85]}}];
  const document={createElementNS(){return el();},createElement(){return {getContext(){return {measureText(){return {width:35};}};}};}};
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
  const isActive=item=>item.el.classList.contains('rm-capital-active')&&!!item.el.querySelector('.rm-capital-focus');
  const click=item=>item.el.events.click({preventDefault(){},stopPropagation(){},clientX:500,clientY:350});
  layer._updateCapitalLabels();
  assert(!isActive(madrid)&&!isActive(paris),'Initial state: no active marker');
  click(madrid);
  assert(layer._popup&&isActive(madrid),'Madrid must be selected on click');
  for(let i=0;i<100;i++){layer._updateCapitalLabels();assert(isActive(madrid)&&!isActive(paris),'Madrid selection lost after render frame '+i);}
  assert(madrid.labelEl.style['-webkit-text-stroke']==='4px #ffff00','Selected label must have the yellow stroke');
  click(paris);
  for(let i=0;i<100;i++){layer._updateCapitalLabels();assert(!isActive(madrid)&&isActive(paris),'Paris selection lost after render frame '+i);}
  layer._closePopup();layer._updateCapitalLabels();
  assert(!isActive(madrid)&&!isActive(paris),'Closing popup must remove both highlights');
  // Simulate restored popup whose temporary wrapper was made before labels existed.
  layer._showCapitalPopup({...madrid,el:undefined},500,350);layer._updateCapitalLabels();
  assert(isActive(madrid)&&!isActive(paris),'Restored popup must rebind to the rendered capital');
}
if(typeof require==='function'&&typeof module!=='undefined'&&require.main===module){
  const fs=require('node:fs');
  runCapitalRegression(fs.readFileSync(process.argv[2]||'world.js','utf8'));
  console.log('Capital click / render / switch / close / restore regression passed');
}
