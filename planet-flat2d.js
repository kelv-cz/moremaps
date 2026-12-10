/* Shared native Mercator renderer for Moon and Mars. */
(function(){'use strict';window.rmRegisterPlanetFlat=function(options){
var kind=options.kind,cap=kind==='moon'?'Moon':'Mars';function handles(){return window['__rm'+cap+'FlatHandles'];}function markerVisible(feature){var h=handles()&&handles().get(feature),group=window['layer_'+kind],p=feature&&feature.properties||{},keys=window['__rm'+cap+'GlobeVisibleKeys'],type=String(p.type||''),code=window['rm'+cap+'CountryCode']&&window['rm'+cap+'CountryCode'](p.country);if(kind==='mars'&&(type==='Volcano'||type==='Pole'))return true;var filterKey=keys&&code&&Object.prototype.hasOwnProperty.call(keys,code)?code:keys&&type&&Object.prototype.hasOwnProperty.call(keys,type)?type:null;if(filterKey!==null&&!keys[filterKey])return false;var range=window['__rm'+cap+'GlobeYearRange'];if(range){var year=Number(p.year);if(!isFinite(year)&&p.date)year=new Date(p.date).getUTCFullYear();if(isFinite(year)&&(year<Number(range.from)||year>Number(range.to)))return false;}if(filterKey!==null)return true;return !!(h&&((map.hasLayer&&map.hasLayer(h))||(group&&group.hasLayer&&group.hasLayer(h))));}var D=Math.PI/180,R=options.radius,root=options.root;
function lat(z){return Math.atan(Math.sinh(-z*D));}
function updateNightCoverage(scene){var center=scene._flatCenter,container=scene._container,night=scene._night;if(!center||!container||!night)return;var p=scene._ppu(),span=(container.clientWidth||1)/p;if(!isFinite(span)||span<=0)return;var width=(Math.ceil(span/360)+2)*360;if(scene._nightCoverage!==width){var previous=night.geometry;night.geometry=new THREE.PlaneGeometry(width,360);scene._nightCoverage=width;if(previous)previous.dispose();}night.position.x=center.x;night.material.uniforms.longitudeOffset.value=((center.x+180)%360+360)%360-180;}
var surfaceDistance=window['rm'+cap+'SurfaceDistance']=function(a,b){var x=lat(a.z),y=lat(b.z),dl=(b.x-a.x)*D,q=Math.sin((y-x)/2)**2+Math.cos(x)*Math.cos(y)*Math.sin(dl/2)**2;return 2*R*Math.asin(Math.sqrt(Math.max(0,Math.min(1,q))));};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
rmRegisterSpaceFlat({key:kind,title:cap,api:'rm'+cap+'Flat',sphereName:'layer_'+kind+'_globe',resumeFromSphere:false,keepFilters:true,cx:0,cy:0,k:1,units:1,precision:options.precision||6,minZoom:0,maxZoom:options.maxZoom,attribution:options.attribution,isFlatWanted:function(){return window.__rmGroups?.[kind]?.hasLayer(window['layer_'+kind+'_map']);},position:function(f){var c=f.geometry.coordinates,lat=Number(c[1]),lng=Number(c[0]);lat=Math.max(-85.0511287798066,Math.min(85.0511287798066,lat));return[lng,Math.log(Math.tan(Math.PI/4+lat*D/2))*180/Math.PI,0];},popupBuilder:function(p){return rmSpacePopupSchema(p,kind);},
methods:{
_compactPopupBottomLimit:function(){var panel=document.querySelector('.rm-'+kind+'-types')?.closest('.mm-control-layers-list'),r=panel?.getBoundingClientRect(),root=this._container.getBoundingClientRect(),x=root.left+root.width/2;return r&&r.width&&r.left<x+18&&r.right>x-18?r.top-root.top-40:Infinity;},
setNight:function(on,sun){on=!!on;var changed=this._night.visible!==on;this._night.visible=on;if(!on){if(changed)this._dirty=true;return;}var direction=this._night.material.uniforms.sun.value;if(sun&&(Math.abs(direction.x-sun.x)>1e-8||Math.abs(direction.y-sun.y)>1e-8||Math.abs(direction.z-sun.z)>1e-8)){direction.set(sun.x,sun.y,sun.z);changed=true;}if(changed){updateNightCoverage(this);this._dirty=true;}},
navFrom:function(id,dir){var fs=this._features().filter(function(f){return markerVisible(f);}),i=fs.findIndex(function(f){return String(f.properties.id)===String(id);});if(i>=0)this._showFeaturePopup(fs[(i+(dir<0?-1:1)+fs.length)%fs.length],0,0);},
_planetTilesUpdate:function(){return rmNativeTilesUpdate.call(this,options);},
locateToggle:function(){return false;}
},
buildScene:function(){this._planetMode=String(window['rm'+cap+'IconMode']||'missions');this._planetFeatureCount=this._features().length;this.__rmPlanetLabelLayoutViewKey=null;this.__rmPlanetLabelInputKey=null;this._tiles=new Map();this._tileStamp=0;this._tileActive=0;this._tileZoom=null;this._track=null;this._trackSource=null;
var mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,uniforms:{sun:{value:new THREE.Vector3()},longitudeOffset:{value:0}},vertexShader:'uniform float longitudeOffset;varying vec2 geo;void main(){geo=vec2(position.x+longitudeOffset,-position.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'precision highp float;uniform vec3 sun;varying vec2 geo;void main(){float lon=geo.x*0.01745329252;float lat=atan(sinh(-geo.y*0.01745329252));vec3 s=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));gl_FragColor=vec4(0.0,0.0,0.0,(1.0-smoothstep(-0.1,0.1,dot(s,sun)))*0.94117647);}'});
// WebGL1 has no sinh: use the equivalent exponential expression.
mat.fragmentShader=mat.fragmentShader.replace('sinh(-geo.y*0.01745329252)','(exp(-geo.y*0.01745329252)-exp(geo.y*0.01745329252))*0.5');
var edges=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-180,0,-180),new THREE.Vector3(-180,0,180),new THREE.Vector3(180,0,-180),new THREE.Vector3(180,0,180)]),new THREE.LineBasicMaterial({color:0xffffff,opacity:.25,transparent:true,depthTest:false}));edges.renderOrder=22;this._group.add(edges);
this._night=new THREE.Mesh(new THREE.PlaneGeometry(360,360),mat);this._night.rotation.x=-Math.PI/2;this._night.renderOrder=20;this._night.visible=false;this._group.add(this._night);
},
updateSprites:function(){if(this._night.visible)updateNightCoverage(this);this._planetTilesUpdate();var source=kind==='mars'?window.__rmMarsTrackLatLngs:null;if(source&&this._trackSource!==source){if(this._track){this._group.remove(this._track);this._track.geometry.dispose();this._track.material.dispose();}this._trackSource=source;var pts=source.map(function(ll){return new THREE.Vector3(ll.lng,0,-Math.log(Math.tan(Math.PI/4+ll.lat*D/2))/D);});this._track=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x3388ff,transparent:true,opacity:.85,depthTest:false}));this._track.renderOrder=21;this._group.add(this._track);}if(this._track)this._track.visible=!!(window.layer_mars_traces&&map.hasLayer(layer_mars_traces));},
styleMarker:function(b){var f=b.__rmFeature,p=f.properties,coords=f.geometry&&f.geometry.coordinates,lat=coords&&Number(coords[1]),icon=window['rm'+cap+'MarkerIcon'](f).options,size=icon.iconSize||[35,35],tip=b.querySelector('.rm-stars3d-tip');tip.innerHTML=esc(p.name)+(p.year?'<br>'+esc(p.year):'');var image=document.createElement('span');image.className='rm-planet-flat-symbol rm-'+kind+'-flat-symbol';image.innerHTML=icon.html||'<img src="'+esc(icon.iconUrl)+'" width="'+size[0]+'" height="'+size[1]+'">';b.appendChild(image);b.style.width=size[0]+'px';b.style.height=size[1]+'px';b.classList.add('rm-planet-flat-marker','rm-'+kind+'-flat-marker');if(isFinite(lat)&&Math.abs(lat)>85.0511287798066)b.style.translate='0px '+(lat>0?'12px':'-12px');b.querySelector('.rm-universe2d-hit').remove();},
project:function(){
var scene=this,container=this._container;if(!container)return;
var w=container.clientWidth||1,h=container.clientHeight||1,small=w<=700;
var inputKey=[this._flatZoom,this._flatCenter.x,this._flatCenter.z,w,h,this._flatFilterRevision||0,window['rm'+cap+'IconMode']||'',this._activeFeature&&this._activeFeature.properties?.id,document.fonts?.status,this._markers?.length].join('|');
if(this.__rmPlanetLabelInputKey===inputKey&&this.__rmPlanetLabelMarkerList===this._markers){
  // The generic projector can restore display on a filtered marker. Reapply
  // the cheap visibility mask without repeating expensive layout reads.
  (this._markers||[]).forEach(function(marker){if(!markerVisible(marker.__rmFeature))marker.style.display='none';});return;
}
this.__rmPlanetLabelInputKey=inputKey;this.__rmPlanetLabelMarkerList=this._markers;
var safe={left:8,right:w-8,top:46,bottom:h-72},occupied=[],items=[];
(this._markers||[]).forEach(function(marker,index){
var feature=marker.__rmFeature||{},props=feature.properties||{},tip=marker.querySelector('.rm-stars3d-tip');
if(!markerVisible(feature)){marker.style.display='none';if(tip){tip.style.setProperty('visibility','hidden','important');tip.dataset.rmLabelSuppressed='1';}return;}
if(marker.style.display==='none')return;
var r=marker.getBoundingClientRect();marker.style.zIndex=marker.classList.contains('rm-space3d-selected')?'100000':String(Math.round(r.top)+(/^(Rover|Crewed Lander)$/.test(String(props.type||''))?1000:0));
if(!tip||!r.width||!r.height)return;
var t=tip.getBoundingClientRect();if(!t.width||!t.height)return;
items.push({marker:marker,tip:tip,index:index,name:String(props.name||''),type:String(props.type||''),selected:marker.classList.contains('rm-space3d-selected'),x:r.left+r.width/2,y:r.top+r.height/2,mw:r.width,mh:r.height,tw:t.width,th:t.height,layoutToken:[marker.style.transform,r.width,r.height,t.width,t.height].join(':')});
});
var layoutKey=[this._flatZoom,this._flatCenter&&this._flatCenter.x,this._flatCenter&&this._flatCenter.z,w,h,this._flatFilterRevision||0,window['rm'+cap+'IconMode']||'',items.map(function(item){return item.index+':'+item.selected+':'+item.layoutToken;}).join(';')].join('|');
if(scene.__rmPlanetLabelLayoutViewKey===layoutKey)return;
items.sort(function(a,b){if(a.selected!==b.selected)return a.selected?-1:1;var ap=/^(Rover|Crewed Lander)$/.test(a.type),bp=/^(Rover|Crewed Lander)$/.test(b.type);if(ap!==bp)return ap?-1:1;var d=Math.hypot(a.x-w/2,a.y-h/2)-Math.hypot(b.x-w/2,b.y-h/2);return d||a.index-b.index;});
items.forEach(function(item){
var tip=item.tip,marker=item.marker,gap=kind==='moon'?(item.selected?14:5):10,positions=[
[item.x-item.tw/2,item.y-item.mh/2-gap-item.th],
[item.x+item.mw/2+gap,item.y-item.th/2],
[item.x-item.mw/2-gap-item.tw,item.y-item.th/2],
[item.x-item.tw/2,item.y+item.mh/2+gap],
[item.x+item.mw/2+gap,item.y-item.mh/2-gap-item.th],
[item.x-item.mw/2-gap-item.tw,item.y-item.mh/2-gap-item.th],
[item.x+item.mw/2+gap,item.y+item.mh/2+gap],
[item.x-item.mw/2-gap-item.tw,item.y+item.mh/2+gap]
],chosen=null,limit=small?(kind==='moon'?9:11):40;
// The Moon basemap has baked-in landing names beneath the sites.
if(kind==='moon')positions=[3,6,7,1,2,0,4,5].map(function(i){return positions[i];});
if(!item.selected&&marker.matches(':hover,:focus-visible')){tip.style.setProperty('visibility','visible','important');delete tip.dataset.rmLabelSuppressed;return;}
if(item.selected)limit=40;
if(occupied.length<limit)for(var i=0;i<positions.length;i++){
var x=positions[i][0],y=positions[i][1],box={left:x,right:x+item.tw,top:y,bottom:y+item.th};
if(box.left<safe.left||box.right>safe.right||box.top<safe.top||box.bottom>safe.bottom)continue;
if(occupied.some(function(other){return box.left<other.right+5&&box.right>other.left-5&&box.top<other.bottom+4&&box.bottom>other.top-4;}))continue;
chosen={x:x,y:y,box:box};break;
}
if(!marker.__rmPlanetLabelDeclutterBound){marker.__rmPlanetLabelDeclutterBound=true;marker.addEventListener('pointerenter',function(){var label=this.querySelector('.rm-stars3d-tip');if(label&&label.dataset.rmLabelSuppressed)label.style.setProperty('visibility','visible','important');});marker.addEventListener('pointerleave',function(){var label=this.querySelector('.rm-stars3d-tip');if(label&&label.dataset.rmLabelSuppressed)label.style.setProperty('visibility','hidden','important');scene._dirty=true;});}
if(!chosen&&item.selected){var x=Math.max(safe.left,Math.min(safe.right-item.tw,item.x-item.tw/2)),y=Math.max(safe.top,Math.min(safe.bottom-item.th,(kind==='moon'?item.y+item.mh/2+gap:item.y-item.mh/2-gap-item.th)));chosen={x:x,y:y,box:{left:x,right:x+item.tw,top:y,bottom:y+item.th}};}
if(!chosen){tip.style.setProperty('visibility','hidden','important');tip.dataset.rmLabelSuppressed='1';return;}
tip.style.setProperty('visibility','visible','important');delete tip.dataset.rmLabelSuppressed;
tip.style.setProperty('left',(chosen.x-(item.x-item.mw/2))+'px','important');tip.style.setProperty('top',(chosen.y-(item.y-item.mh/2))+'px','important');
tip.style.setProperty('right','auto','important');tip.style.setProperty('bottom','auto','important');tip.style.setProperty('transform','none','important');occupied.push(chosen.box);
});
scene.__rmPlanetLabelLayoutViewKey=layoutKey;
},
tick:function(){var mode=String(window['rm'+cap+'IconMode']||'missions'),count=this._features().length,key=mode+'|'+count+'|'+(this._flatFilterRevision||0)+'|'+!!(window.layer_mars_traces&&map.hasLayer(layer_mars_traces));if(this._planetKey!==key){if(this._planetMode!==mode||this._planetFeatureCount!==count){this._planetMode=mode;this._planetFeatureCount=count;this.refreshMarkers();}this._planetKey=key;if(this._activeFeature&&!markerVisible(this._activeFeature))this._closePopupToBase();this._dirty=true;}},
onAdd:function(){this._container.classList.add('rm-planet-flat-scene');var owner=this._container,self=this;if(document.fonts?.ready)document.fonts.ready.then(function(){if(self._container===owner){self.__rmPlanetLabelInputKey=null;self._dirty=true;}});var state=window.rmPlanetLightingState&&rmPlanetLightingState(kind);if(state)this.setNight(state.on,state.direction);},
onRemove:function(){if(this._tiles)this._tiles.forEach(function(t){if(t.image){t.image.onload=t.image.onerror=null;t.image.src='';}});this._tiles=null;this._tileActive=0;},
updateScale:function(){var control=window.__rmScaleControl;if(!control?._mLine)return;var width=Math.min(control.options.maxWidth||195,this._container.clientWidth-24),meters=width/this._ppu()*(2*Math.PI*R*1000/360),power=10**Math.floor(Math.log10(meters)),ratio=meters/power,value=(ratio>=5?5:ratio>=3?3:ratio>=2?2:ratio>=1?1:.5)*power;control._mLine.style.width=width*value/meters+'px';control._mLine.textContent=value>=1000?value/1000+' km':value+' m';control._mLine.title=document.documentElement.lang==='cs'?'Měřítko na rovníku '+(kind==='moon'?'Měsíce':'Marsu'):'Equatorial scale on '+cap;}
});
window.rmPlanetFlatFiltersChanged=function(kind){var scene=window['layer_'+kind+'_2d'];if(!scene||!scene._container)return false;scene._flatFilterRevision=(scene._flatFilterRevision||0)+1;scene._dirty=true;return true;};
var css=document.createElement('style');css.textContent='.rm-planet-flat-scene canvas{filter:none!important;}.rm-planet-flat-scene .rm-planet-flat-marker{background:transparent!important;border:0!important;border-radius:0!important;box-shadow:none!important;pointer-events:auto!important;}.rm-planet-flat-scene .rm-planet-flat-marker .rm-stars3d-tip{bottom:calc(100% + 6px)!important;pointer-events:auto!important;line-height:15px!important;font-size:12px!important;}.rm-planet-flat-scene .rm-planet-flat-symbol{display:block;pointer-events:none;}.rm-planet-flat-scene .rm-stars3d-marker::after{display:none!important;}';document.head.appendChild(css);
};})();
