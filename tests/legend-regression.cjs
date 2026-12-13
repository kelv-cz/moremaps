const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../earth-globe-options.js'),'utf8');
const section=src.slice(src.indexOf('/* Standard Earth vector layer:'));
const code=section.slice(0,section.indexOf(' window.rmEarthMarine=window.rmRegisterLayer'))+'\n})();';
(async function(source){
 class Params{constructor(s){this.m=new Map(s.replace(/^\?/,'').split('&').filter(Boolean).map(x=>x.split('=')))}get(k){return this.m.get(k)??null}set(k,v){this.m.set(k,v)}delete(k){this.m.delete(k)}has(k){return this.m.has(k)}}
 const assert=(cond,msg)=>{if(!cond)throw Error(msg);checks.push(msg)},checks=[],frames=new Map();let seq=0,painted=[],fits=[],popup=null,mode="2d",param=new Params("v=64"),active=true;
 const ctx={setTransform(){},clearRect(){},beginPath(){},arc(x,y){painted.push({x,y,color:this.fillStyle})},fill(){painted.at(-1).color=this.fillStyle},stroke(){}};
 function element(){const obj={style:{},classList:{add(){},remove(){}},clientWidth:360,clientHeight:360,width:360,height:360,offsetWidth:30,offsetHeight:16,isConnected:true,setAttribute(){},appendChild(e){e.parentNode=this;},remove(){this.isConnected=false;this.parentNode=null;},getContext(){return ctx},getBoundingClientRect(){return {left:0,top:0,width:360,height:360}}};return obj}
 const flat={_container:element(),_flatCenter:{x:0,z:0},_ppu:()=>1,_positionPopup(){},_dirty:false};
 const globe={_container:element(),_camera:{matrixWorld:{elements:[0]},projectionMatrix:{elements:[0]}},_group:{matrixWorld:{elements:[0]}},_positionPopup(){}};
 const doc={hidden:false,head:element(),documentElement:{lang:"en"},getElementById:()=>element(),createElement:()=>element(),addEventListener(){},querySelector(){return null}};
 const factories={},w={RMLayers:{registerRenderer:(k,f)=>factories[k]=f,isActive:()=>active},RMRouteIdentity:{resolve:()=>({key:"earth"})},RMMapState:{params:()=>param},rmEarthGlobeOptions:{isGlobe:()=>mode==="3d"},map:{hasLayer:g=>g===(mode==="2d"?flat:globe),on(){},attributionControl:{addAttribution(){},removeAttribution(){}}},layer_earth_2d:flat,layer_countries_globe:globe,addEventListener(){},rmEarthThematicProject:(g,lon,lat)=>lon<0?null:{x:180+lon,y:180-lat},rmCreateMapTooltip:(l,n)=>{let e=element();e.textContent=n;l.appendChild(e);return e},rmEarthWriteThematicSelection:(key,id)=>id?param.set(key,id):param.delete(key),rmRemoveDetailPopup:(g,p)=>{if(g._popup===p)g._popup=null;p.remove()},rmCreateDetailPopup:(g,html)=>{let el=element();g._popup=el;popup=html;return {root:el}},rmUniversalPopupHtml:p=>p,rmObjectNavigation:{index:(i,n,d)=>(i+d+n)%n},rmFitEarthRegisteredPoint:(g,f,z)=>fits.push([g,f.properties.id,z])};
 new Function("window","document","location","requestAnimationFrame","cancelAnimationFrame","devicePixelRatio","URLSearchParams",source)(w,doc,{href:"https://test/earth",pathname:"/earth",search:"?v=64"},f=>{frames.set(++seq,f);return seq},id=>frames.delete(id),1,Params);
 assert(!!factories.point&&!!factories.polygon,"both geometry factories registered");
 const data={type:"FeatureCollection",features:[["a","Alpha",30,0],["b","Beta",-30,0]].map(([id,name,x,y])=>({type:"Feature",properties:{id,name,kind:id==="a"?"volcano":"other"},geometry:{type:"Point",coordinates:[x,y]}}))};
 const api=factories.point({geometry:"point",id:"64",key:"test",selectionParam:"test",type:"test",nav:"test",data,popupClass:"test-popup",pointZoom:8,name:"Volcanoes",nameCs:"Sopky",categoryField:"kind",categories:[{value:"volcano",color:"#c02020",name:"Volcano",nameCs:"Sopka"}],otherColor:"#88949b"});
 async function tick(){for(let i=0;i<8;i++)await Promise.resolve();const batch=[...frames.values()];frames.clear();batch.forEach(f=>f());}
 await tick();assert(api.stats().ready&&api.stats().features===2,"GeoJSON points loaded");
 assert(api.stats().projection==="2d"&&painted.length===2,"two flat points drawn");const legend=api.legend();assert(legend.titleCs==="Sopky"&&legend.rows[0].nameCs==="Sopka","localized legend");assert(legend.rows[0].color===painted[0].color&&legend.rows[1].color===painted[1].color,"legend and actual renderer use identical category colors");assert(legend.rows[0].symbol==="point"&&legend.rows[2].symbol==="selection"&&legend.rows[2].color==="#ffff00","geometry-specific legend symbols");assert(api.hit(flat,{clientX:210,clientY:180}),"flat hit test");assert(!api.hit(flat,{clientX:180,clientY:180}),"flat empty hit test");
 api.mapClick(flat,{clientX:210,clientY:180});assert(param.get("test")==="a"&&popup.name==="Alpha"&&api.fitFeature().properties.id==="a","selection, shared popup and URL");
 api.navigate(1);assert(param.get("test")==="b"&&fits[0][1]==="b"&&fits[0][2]===8,"navigation shares point fit");
 mode="3d";await tick();assert(api.stats().projection==="3d"&&api.stats().selected==="b"&&globe._popup,"projection restores selection");
 assert(!api.hit(globe,{clientX:150,clientY:180})&&api.hit(globe,{clientX:210,clientY:180}),"globe back-side point not pickable");
 api.mapClick(globe,{clientX:180,clientY:180});assert(!param.has("test")&&!globe._popup,"empty click closes and clears URL");
 active=false;api.sync();assert(api.stats().projection===null&&frames.size===0,"deactivation detaches");
 return checks;
})(code).then(checks=>console.log(JSON.stringify({passed:checks.length,checks},null,2))).catch(e=>{console.error(e);process.exitCode=1;});
