// Deterministic regression of production helpers, without external services.
const fs=require('node:fs'),path=require('node:path');
const src=Object.fromEntries(["route-identity.js","view-state-isolation.js","router.js","scene-contract.js"].map(p=>[p,fs.readFileSync(path.join(__dirname,'..',p),'utf8')]));
const base='https://www.moremaps.org',maps=['earth','moon','mars','solar','stars','milkyway','local-group','laniakea','universe'],errors=[],counts={};
function check(group,name,cond){counts[group]=(counts[group]||0)+1;if(!cond)errors.push({group,name});}
const location=new URL(base+'/earth?v=33-37'),window={location,addEventListener(){},innerWidth:800},document={addEventListener(){},querySelector(){return null},body:{classList:{contains(){return false}}}},history={state:null,replaceState(a,b,u){location.href=new URL(u,location.href).href},pushState(a,b,u){location.href=new URL(u,location.href).href}},map={getZoom:()=>9,getCenter:()=>({lat:3,lng:4})};
window.history=history;window.map=map;class Storage{constructor(){this.data=new Map()}getItem(k){return this.data.get(String(k))??null}setItem(k,v){this.data.set(String(k),String(v))}removeItem(k){this.data.delete(String(k))}key(i){return [...this.data.keys()][i]??null}clear(){this.data.clear()}get length(){return this.data.size}}
const localStorage=new Storage();function exec(code,ret=''){return new Function('window','location','document','history','Storage','localStorage','map','setTimeout','clearTimeout',code+'\n'+ret)(window,location,document,history,Storage,localStorage,map,()=>1,()=>{})}
exec(src['route-identity.js']);const api=window.RMRouteIdentity;
// Exercise the actual shared selection writer, including locale and lightbox cleanup.
for(const key of maps)for(const locale of ["","/cz"])for(const projection of ["2d","3d"]){
 const v=key==="earth"?(projection==="3d"?"1-33-37":"33-37"):(projection==="3d"?"2-53":"53");
 const g=["moon","mars"].includes(key)?(projection==="3d"?"&g=1":"&g=0"):"";
 location.href=base+locale+"/"+key+"?v="+v+g+"&lat=12&lng=34&z=5#test";
 api.writeDetail(key,"object with space");
 check("shared-detail",key+locale+projection+" open",api.detailSlug(key)==="object with space"&&location.pathname===locale+"/"+key+"/object%20with%20space"&&location.searchParams.get("v")===v&&location.searchParams.get("lat")==="12"&&location.hash==="#test");
 check("shared-detail",key+locale+projection+" no duplicate",api.writeDetail(key,"object with space")===false);
 location.searchParams.set("lb","");location.searchParams.set("lbf","");location.searchParams.set("lbc","");
 api.writeDetail(key,"",null,{close:true});
 check("shared-detail",key+locale+projection+" close",location.pathname===locale+"/"+key&&!api.detailSlug(key)&&!["lb","lbf","lbc"].some(k=>location.searchParams.has(k))&&location.searchParams.get("v")===v&&location.hash==="#test");
}
for(const [key,param] of [["earth","sat"],["moon","lsat"],["mars","msat"]]){
 location.href=base+"/cz/"+key+"?v=33&z=3#test";api.writeDetailParam(param,"mission");
 check("shared-detail",param+" open",location.searchParams.get(param)==="mission"&&location.pathname==="/cz/"+key);
 location.searchParams.set("lb","");api.writeDetailParam(param,null);
 check("shared-detail",param+" close",!location.searchParams.has(param)&&!location.searchParams.has("lb")&&location.searchParams.get("v")==="33");
}
location.href=base+"/cz/milky-way/orion";check("shared-detail","legacy alias",api.detailSlug("milkyway")==="orion");
location.href=base+"/stars/%E0%A4%A";check("shared-detail","malformed slug",api.detailSlug("stars")==="");
location.href=base+"/earth?v=33-37";
const link=(key,mode)=>'/'+key+(mode===2?'':key==='earth'?'?v=1':key==='moon'||key==='mars'?'?g=1':'?v=2');
for(const k of maps)for(const mode of [2,3])for(const locale of ['','/cz']){const u=locale+link(k,mode);check('route',u,api.resolve(u)?.id===k+':'+mode+'d')}
for(const alias of ['countries','eez','flags','coats'])for(const v of ['1','8'])check('route',alias+v,api.resolve('/'+alias+'?v='+v)?.id==='earth:3d');
check('route','whitespace Earth v',api.resolve('/earth?v=33-%201%20-37')?.id==='earth:3d');check('route','unknown',api.resolve('/nonsense')===null);check('route','prototype key',api.resolve('/constructor')===null);
const aux=['38','40','52','53','54','55','56','57'];
for(let mask=0;mask<256;mask++)for(const id of aux){const ids=aux.filter((_,i)=>mask&(1<<i)),q=new URLSearchParams({v:['33','37',...ids].join('-'),p:'hello'});api.setLayer(q,id,true);check('toggle','on '+mask+' '+id,api.hasLayer(q.get('v'),id)&&ids.every(x=>api.hasLayer(q.get('v'),x))&&q.get('p')==='hello');api.setLayer(q,id,false);check('toggle','off '+mask+' '+id,!api.hasLayer(q.get('v'),id)&&ids.filter(x=>x!==id).every(x=>api.hasLayer(q.get('v'),x))&&api.hasLayer(q.get('v'),'37'));}
const isolation=src['view-state-isolation.js'].replace(/\}\)\(\);\s*$/, 'window.__test={mergeEarthProjectionLayers,normalizeQuery};})();');exec(isolation);const iso=window.rmMapViewStateIsolation;
for(const k of maps)for(const mode of [2,3]){location.href=base+link(k,mode);localStorage.setItem('test',k+mode);window.__rmBasemapViews.test=k+mode;}
for(const k of maps)for(const mode of [2,3]){location.href=base+link(k,mode);check('isolation',k+mode,localStorage.getItem('test')===k+mode&&window.__rmBasemapViews.test===k+mode);const d=iso.defaultQuery(k,mode+'d');check('default',k+mode,api.resolve('/'+k+'?'+d)?.id===k+':'+mode+'d');}
location.href=base+'/moon';localStorage.clear();location.href=base+'/earth';check('isolation','clear only own',localStorage.getItem('test')==='earth2');
for(const theme of ['37','3','4','5','6','0'])for(let mask=0;mask<256;mask++)for(const mode of ['2d','3d']){const ids=aux.filter((_,i)=>mask&(1<<i)),source=new URLSearchParams({v:['33',theme,...ids].join('-')}),target=new URLSearchParams({v:'1-31-37-38-40-52-53-54-55-56-57',sat:'stale'});window.__test.mergeEarthProjectionLayers(source,new URLSearchParams(),target,mode);const out=api.ids(target.get('v'));check('projection',theme+mask+mode,aux.every(x=>out.includes(x)===ids.includes(x))&&out.includes(theme)&&out.includes('1')===(mode==='3d')&&!target.has('sat'));}
for(const [theme,key,id] of [['61','tz','Europe/Prague'],['63','sea','1159115399'],['69','basin','gap-atlantic-529'],['69','river','river-474']])for(const mode of ['2d','3d']){
 const source=new URLSearchParams({v:'33-'+theme,[key]:id}),target=new URLSearchParams({v:'1-33-'+theme,[key]:'stale'});
 const snapshot=window.__test.normalizeQuery(new URLSearchParams(target),'earth',mode);
 check('thematic','saved selection removed '+theme+mode,!snapshot.has(key));
 window.__test.mergeEarthProjectionLayers(source,new URLSearchParams(),target,mode);
 check('thematic','live selection retained '+theme+mode,target.get(key)===id&&api.hasLayer(target.get('v'),theme));
 source.delete(key);window.__test.mergeEarthProjectionLayers(source,new URLSearchParams(),target,mode);
 check('thematic','closed selection stays closed '+theme+mode,!target.has(key));
}
const router=src['router.js'];const extract=(a,b)=>{const start=router.indexOf(a),end=router.indexOf(b,start);if(start<0||end<0)throw Error('Missing helper '+a);return router.slice(start,end)};
const routerFns=exec(extract('  function clamp(', '  function rmLog(')+extract('  function parseQuery(', '  function rmApplySpaceModeToQuery(')+extract('  function parsePath(', '  function rmPublicRouteKey(')+'\nvar VALID_PATHS='+JSON.stringify([...maps,'countries','eez','flags','coats'])+';','return {parseQuery,formatQueryFromMap,parsePath};');
for(const k of maps.slice(1))for(const locale of ['','/cz']){location.href=base+locale+'/'+k+'?z=3.25&lat=12&lng=34';check('camera',locale+'/'+k+' fractional zoom',routerFns.parseQuery(location.search).z===3.25);}
for(const key of ['1','8']){location.href=base+'/earth?v='+key+'-33-37&lat=12&lng=34&z=4';const q=new URLSearchParams(routerFns.formatQueryFromMap({}));check('camera','Earth legacy globe '+key,q.get('lat')==='12.000000'&&q.get('lng')==='34.000000'&&q.get('z')==='4');}
for(const k of maps){location.href=base+'/cz/'+k+'/test';const p=routerFns.parsePath(location.pathname);check('router','cz '+k,p.key===k&&p.slug==='test');}
location.href=base+'/earth?v=33-37&p=hello&lb&lbf';const q=new URLSearchParams(routerFns.formatQueryFromMap({}));check('query','closed lightbox and point',!q.has('lb')&&!q.has('lbf')&&q.get('p')==='hello'&&q.get('v')==='33-37');
const scene=src['scene-contract.js'].slice(0,src['scene-contract.js'].indexOf('  function solarSlug'))+'})(window);';exec(scene);const host=window.RMSceneHost;const owner={mapKey:'test',projection:'flat'};check('scene','register',host.register({...owner,view:{apply(){return true},capture(){return {center:[0,0],zoom:3}}}}));check('scene','duplicate',!host.register({...owner,view:{}}));check('scene','valid',host.applyView(owner,{center:[0,0],zoom:0}).status==='applied');check('scene','invalid NaN',host.applyView(owner,{center:[NaN,0],zoom:1}).status==='error');check('scene','invalid null',host.applyView(owner,{center:[null,0],zoom:1}).status==='error');check('scene','invalid empty',host.applyView(owner,{center:[0,0],zoom:''}).status==='error');

// Audit shared state, navigation, selection and tooltip lifecycle.
const state=window.RMMapState,nav=window.rmObjectNavigation;
for(const k of maps)for(const mode of [2,3]){
 location.href=base+link(k,mode);
 const identity=state.identity();
 const q=state.params();q.set('lat','1.25');q.set('lng','-179.75');q.set('z','3.125');q.set('lb','');q.set('p','point');
 check('core-state',k+mode+' valid camera',state.camera(q)?.z===3.125);
 check('core-state',k+mode+' current identity',state.sameRoute(identity));
 check('core-state',k+mode+' no cross-map write',state.writeCamera({lat:0,lng:0,z:1},{key:k==='earth'?'mars':'earth'})===false);
}
for(let n=1;n<=40;n++)for(let i=0;i<n;i++)for(const d of [-1,1]){
 check('core-nav',n+':'+i+':'+d,nav.index(i,n,d)===(i+d+n)%n);
}
check('core-nav','invalid index',nav.index(-1,4,1)===-1);
const ui=fs.readFileSync(path.join(__dirname,'..','ui.js'),'utf8');
const selection=ui.slice(ui.indexOf('window.rmObjectSelection=(function(){'),ui.indexOf('/* Native object tooltip presentation.'));
const tooltip=ui.slice(ui.indexOf('window.rmSyncSpaceActiveTip=function'),ui.indexOf('window.rmSyncEarthLabelActive=function'));
let timers=new Map(),seq=0;
new Function('window','setTimeout','clearTimeout',selection+tooltip)(window,fn=>{timers.set(++seq,fn);return seq;},id=>timers.delete(id));
const sel=window.rmObjectSelection;
function marker(f){const c=new Set(),styles=new Map([['color',['red','']]]);const style={getPropertyValue:k=>styles.get(k)?.[0]||'',getPropertyPriority:k=>styles.get(k)?.[1]||'',setProperty:(k,v,p)=>styles.set(k,[v,p]),removeProperty:k=>styles.delete(k)};return {__rmFeature:f,style,classList:{contains:k=>c.has(k),toggle:(k,on)=>on?c.add(k):c.delete(k),remove:k=>c.delete(k)},querySelector:()=>({style}),styles};}
const fa={properties:{id:'a',name:'A'}},fb={properties:{id:'b',name:'B'}},ma=marker(fa),mb=marker(fb),selectionScene={_markers:[ma,mb],_featureId:f=>f.properties.id,_popup:{}};
sel.apply(selectionScene,fa,{});check('core-selection','select A',sel.isSelected(ma)&&!sel.isSelected(mb));
sel.apply(selectionScene,{properties:{id:'b'}},{});check('core-selection','select rebuilt B',!sel.isSelected(ma)&&sel.isSelected(mb));
sel.apply(selectionScene,null,{});check('core-selection','clear',!sel.isSelected(ma)&&!sel.isSelected(mb));
sel.selectPlanet(selectionScene,fa,ma);const stale=[...timers.values()];sel.selectPlanet(selectionScene,fb,mb);stale.forEach(fn=>fn());
check('core-selection','old callbacks cannot replace selection',selectionScene._selectedMarker===mb&&!sel.isSelected(ma)&&sel.isSelected(mb));
sel.clearPlanet(selectionScene);check('core-selection','clear cancels all timers',timers.size===0&&!sel.isSelected(mb));
const tip={style:ma.style},tipMarker={querySelector:()=>tip};
window.rmSyncSpaceActiveTip(tipMarker,true);check('core-tooltip','active',ma.styles.get('visibility')?.[0]==='visible');
window.rmSyncSpaceActiveTip(tipMarker,false);check('core-tooltip','restores old style',ma.styles.get('color')?.[0]==='red'&&!ma.styles.has('visibility'));


const registry=window.RMLayers;
check('registry','existing thematic choices',registry.choiceIds().includes('61')&&registry.choiceIds().includes('63')&&registry.choiceIds().filter(id=>id==='69').length===1&&!registry.choiceIds().includes('64'));
const basin=registry.get('river-basins');
check('registry','basin detail belongs to Rivers',basin?.detailOf==='rivers'&&basin.id===registry.get('rivers').id&&basin.selectionParam==='basin'&&basin.geometry==='polygon');
check('registry','shared basin popup lookup',registry.popupEntry({classList:{contains:c=>c==='rm-rivers-basin-underlay-popup'}})===basin);
const adapter={active:()=>true,mapClick:()=>true,hit:()=>true,close:()=>{},navigate:()=>true,fitFeature:()=>null,sync:()=>{}};
window.rmRegisterLayer({id:'999',key:'test-layer',selectionParam:'testlayer',name:'Test',adapter});
check('registry','new layer choice',registry.choiceIds().includes('999')&&registry.get('test-layer').api===adapter);
let testQ=new URLSearchParams('v=999&tz=old&sea=old&basin=old&testlayer=abc');
registry.clearSelections(testQ,'999');check('registry','selection isolation',testQ.get('testlayer')==='abc'&&!testQ.has('tz')&&!testQ.has('sea')&&!testQ.has('basin'));
let destQ=new URLSearchParams('v=1&sea=old');window.__test.mergeEarthProjectionLayers(testQ,new URLSearchParams(),destQ,'3d');
check('registry','projection preserves registered layer',api.hasLayer(destQ.get('v'),'999')&&destQ.get('testlayer')==='abc'&&!destQ.has('sea'));
let duplicate=false;try{window.rmRegisterLayer({id:'999',key:'duplicate',selectionParam:'duplicate',adapter});}catch(e){duplicate=true;}check('registry','duplicate ID rejected',duplicate);

const result={total:Object.values(counts).reduce((a,b)=>a+b,0),counts,errors};console.log(JSON.stringify(result,null,2));if(errors.length)process.exitCode=1;
