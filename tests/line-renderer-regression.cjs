const fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../earth-globe-options.js'),'utf8');
const section=src.slice(src.indexOf('/* Standard Earth vector layer:'));
const code=section.slice(0,section.indexOf(' window.rmEarthMarine=window.rmRegisterLayer'))+'\n})();';
(async function(source){
 class Params{constructor(){this.m=new Map([["v","65"]])}get(k){return this.m.get(k)??null}set(k,v){this.m.set(k,v)}delete(k){this.m.delete(k)}}
 const checks=[],assert=(cond,msg)=>{if(!cond)throw Error(msg);checks.push(msg)},frames=new Map();let seq=0,painted=[],stroke=[],fits=[],mode="2d",param=new Params(),active=true,popup;
 const ctx={setTransform(){},clearRect(){painted=[]},beginPath(){stroke=[]},moveTo(x,y){stroke.push(["M",x,y])},lineTo(x,y){stroke.push(["L",x,y])},stroke(){painted.push({color:this.strokeStyle,width:this.lineWidth,segments:stroke.slice()})}};
 function element(){return {style:{},classList:{add(){},remove(){}},clientWidth:360,clientHeight:360,width:360,height:360,offsetWidth:30,offsetHeight:16,isConnected:true,setAttribute(){},appendChild(e){e.parentNode=this},remove(){this.isConnected=false;this.parentNode=null},getContext(){return ctx},getBoundingClientRect(){return {left:0,top:0,width:360,height:360}}}}
 const flat={_container:element(),_flatCenter:{x:0,z:0},_ppu:()=>1,_positionPopup(){}};
 const globe={_container:element(),_camera:{matrixWorld:{elements:[0]},projectionMatrix:{elements:[0]}},_group:{matrixWorld:{elements:[0]}},_positionPopup(){}};
 const doc={hidden:false,head:element(),documentElement:{lang:"en"},getElementById:()=>element(),createElement:()=>element(),addEventListener(){},querySelector(){return null}};
 const factories={},w={RMLayers:{registerRenderer:(k,f)=>factories[k]=f,isActive:()=>active},RMRouteIdentity:{resolve:()=>({key:"earth"})},RMMapState:{params:()=>param},rmEarthGlobeOptions:{isGlobe:()=>mode==="3d"},map:{hasLayer:g=>g===(mode==="2d"?flat:globe),on(){},attributionControl:{addAttribution(){},removeAttribution(){}}},layer_earth_2d:flat,layer_countries_globe:globe,addEventListener(){},rmEarthThematicProject:(g,lon,lat)=>lon<0?null:{x:180+lon,y:180-lat},rmCreateMapTooltip:(l,n)=>{let e=element();e.textContent=n;l.appendChild(e);return e},rmEarthWriteThematicSelection:(key,id)=>id?param.set(key,id):param.delete(key),rmRemoveDetailPopup:(g,p)=>{if(g._popup===p)g._popup=null;p.remove()},rmCreateDetailPopup:(g,html)=>{let el=element();g._popup=el;popup=html;return {root:el}},rmUniversalPopupHtml:p=>p,rmObjectNavigation:{index:(i,n,d)=>(i+d+n)%n},rmFitEarthArrowPolygon:(g,f)=>fits.push([g,f])};
 new Function("window","document","location","requestAnimationFrame","cancelAnimationFrame","devicePixelRatio","URLSearchParams",source)(w,doc,{href:"https://test/earth",pathname:"/earth",search:"?v=65"},f=>{frames.set(++seq,f);return seq},id=>frames.delete(id),1,Params);
 assert(!!factories.point&&!!factories.polygon&&!!factories.line,"all three renderers registered");
 const feat=(id,name,type,coordinates)=>({type:"Feature",properties:{id,name},geometry:{type,coordinates}});
 const data={type:"FeatureCollection",features:[feat("a","Alpha","LineString",[[-40,0],[40,0]]),feat("b","Beta","MultiLineString",[[[170,25],[-170,25]],[[20,40],[40,40]],[[180,45],[-180,55]]])]};
 const api=factories.line({geometry:"line",id:"65",key:"test",selectionParam:"test",type:"test",nav:"test",data,popupClass:"test-popup",lineWidth:2});
 async function tick(){for(let i=0;i<8;i++)await Promise.resolve();const batch=[...frames.values()];frames.clear();batch.forEach(f=>f());}
 await tick();assert(api.stats().ready&&api.stats().features===2,"LineString and MultiLineString loaded");
 assert(painted.length===2,"two line features drawn in 2D");
 assert(api.hit(flat,{clientX:180,clientY:180}),"segment midpoint pick");assert(!api.hit(flat,{clientX:180,clientY:154}),"no false hit across antimeridian");
 const beta=painted[1].segments;assert(beta.some((v,i)=>v[0]==="L"&&v[1]===360&&beta[i-1][1]===360&&Math.abs(v[2]-beta[i-1][2])>1),"line on 180 meridian preserved");assert(beta.every((v,i)=>v[0]!=="L"||Math.abs(v[1]-beta[i-1][1])<=20.000001),"seam split without world-spanning line");
 api.mapClick(flat,{clientX:180,clientY:180});assert(popup.name==="Alpha"&&param.get("test")==="a","shared popup and URL");
 await tick();assert(painted.at(-1).color==="#ffff00"&&painted.at(-1).width===5,"selected line drawn last in yellow");
 api.navigate(1);assert(param.get("test")==="b"&&fits[0][1].geometry.coordinates.length===4,"shared navigation fits all seam-split parts");
 mode="3d";await tick();assert(api.stats().projection==="3d"&&globe._popup&&api.stats().selected==="b","selection restored on globe");
 assert(!api.hit(globe,{clientX:160,clientY:180})&&api.hit(globe,{clientX:200,clientY:180}),"hidden portion not pickable");
 assert(painted.flatMap(p=>p.segments).every(p=>p[1]>=180),"visible globe segments only");
 api.mapClick(globe,{clientX:100,clientY:100});assert(!param.get("test")&&!globe._popup,"empty click closes");
 active=false;api.sync();assert(api.stats().projection===null&&frames.size===0,"deactivation detaches");
 return checks;
})(code).then(checks=>console.log(JSON.stringify({passed:checks.length,checks},null,2))).catch(e=>{console.error(e);process.exitCode=1;});
