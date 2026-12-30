/* Shared GPU tile scheduling/cache/fallback, used by Earth, Moon and Mars. */
(function(){'use strict';
// CPU-side LRU survives scene disposal without retaining WebGL resources.
var cache=window.__rmNativeRasterCache||(window.__rmNativeRasterCache={entries:new Map(),bytes:0});
function remember(key,raster,depth){var bytes=raster.width*raster.height*4,old=cache.entries.get(key);if(old)cache.bytes-=old.bytes;cache.entries.delete(key);cache.entries.set(key,{raster:raster,depth:depth,bytes:bytes,at:Date.now()});cache.bytes+=bytes;while(cache.entries.size>192||cache.bytes>48*1024*1024){var first=cache.entries.keys().next().value,item=cache.entries.get(first);cache.entries.delete(first);cache.bytes-=item.bytes;}}
function recall(key){var item=cache.entries.get(key);if(item){cache.entries.delete(key);if(item.depth&&Date.now()-item.at>120000){cache.bytes-=item.bytes;return null;}cache.entries.set(key,item);}return item;}
window.rmNativeTilesUpdate=function(options){var kind=options.kind,root=options.root;
  var self=this,p=this._ppu(),container=this._container,center=this._flatCenter,w=container.clientWidth,h=container.clientHeight,z=Math.max(0,Math.min(options.nativeZoom,Math.round(this._flatZoom))),count=2**z,size=360/count,left=center.x-w/p/2,right=center.x+w/p/2,top=center.z-h/p/2,bottom=center.z+h/p/2,stamp=++this._tileStamp,targets=[],complete=true,wrapX=kind==='moon'||kind==='mars'||kind==='earth';
  // Leaflet requests the rounded target zoom directly, not every intervening level.
  if(this._tileZoom!==z){this._tiles.forEach(function(t){if(t.state==='loading'&&t.z!==z){t.image.onload=t.image.onerror=null;t.image.src='';t.image=null;t.state='queued';self._tileActive--;}});this._tileZoom=z;}
  var x0=wrapX?Math.floor((left+180)/size):Math.max(0,Math.floor((left+180)/size)),x1=wrapX?Math.floor((right+180)/size):Math.min(count-1,Math.floor((right+180)/size)),y0=Math.max(0,Math.floor((top+180)/size)),y1=Math.min(count-1,Math.floor((bottom+180)/size));
  for(var y=y0;y<=y1;y++)for(var x=x0;x<=x1;x++){var key=z+'/'+x+'/'+y,t=this._tiles.get(key);if(!t){t={key:key,z:z,x:x,y:y,size:size,last:stamp,state:'queued'};this._tiles.set(key,t);}else if(t.state==='failed'&&Date.now()-(t.failedAt||0)>30000)t.state='queued';t.last=stamp;if(t.state!=='ready')complete=false;if(t.state==='queued')targets.push(t);}
  // Ready and in-flight tiles need visibility checks only, no priority sort.
  this._tiles.forEach(function(t){if(t.mesh){var tx=-180+t.x*t.size,ty=-180+t.y*t.size;t.mesh.visible=t.last===stamp||(!complete&&tx<right&&tx+t.size>left&&ty<bottom&&ty+t.size>top);t.mesh.renderOrder=t.last===stamp?10:t.z/10;}
    if(t.last!==stamp&&self._tiles.size>160&&t.state!=='loading'&&!t.mesh?.visible){if(t.mesh){self._group.remove(t.mesh);t.mesh.geometry.dispose();t.mesh.material.map.dispose();t.mesh.material.dispose();}self._tiles.delete(t.key);}});
  if(!targets.length)return;
  var cx=(center.x+180)/size-.5,cy=(center.z+180)/size-.5;
  targets.sort(function(a,b){return (a.x-cx)**2+(a.y-cy)**2-((b.x-cx)**2+(b.y-cy)**2);});
  // The browser schedules network concurrency, as it does for Leaflet's image tiles.
  targets.forEach(function(t){if(t.state!=='queued')return;t.state='loading';self._tileActive++;var generation=self._tiles;function tileUrl(z,x,y,depth){return options.url?options.url(z,x,y):kind==='moon'&&z===2&&x===2&&y===1&&depth===1?'/moon-fallback-2-2-1.png?v=20261014-1':root+z+'/'+x+'/'+y+'.png';}
    var targetX=wrapX?((t.x%count)+count)%count:t.x,cacheKey=kind+'|'+(options.filter||'')+'|'+tileUrl(t.z,targetX,t.y,0);
    function valid(){return self._tiles===generation&&generation.get(t.key)===t&&!!self._container&&t.state==='loading';}
    function ready(raster,depth){if(!valid())return;t.fallbackDepth=depth;self._tileActive--;t.image=null;var texture=new THREE.CanvasTexture(raster);texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.generateMipmaps=false;var mesh=new THREE.Mesh(new THREE.PlaneGeometry(t.size,t.size),options.material?options.material(texture,t):new THREE.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.set(-180+(t.x+.5)*t.size,-1,-180+(t.y+.5)*t.size);mesh.frustumCulled=false;t.mesh=mesh;t.state='ready';self._group.add(mesh);self._dirty=true;window.rmWarmTerrestrialNeighbors?.(kind);}
    var cached=recall(cacheKey);if(cached){ready(cached.raster,cached.depth);return;}
    function load(depth){var image=new Image(),factor=2**depth,sourceZoom=t.z-depth,sourceCount=2**sourceZoom,rawSourceX=Math.floor(t.x/factor),sourceX=wrapX?((rawSourceX%sourceCount)+sourceCount)%sourceCount:rawSourceX,sourceY=Math.floor(t.y/factor),localX=wrapX?((t.x%factor)+factor)%factor:t.x%factor;t.image=image;image.crossOrigin='anonymous';
    // A grey relief tile is multiplied into the colours. Without it the colours show alone.
    var reliefUrl=options.relief?options.relief(sourceZoom,sourceX,sourceY):'',relief=null,waiting=reliefUrl?2:1;
    if(reliefUrl){relief=new Image();relief.crossOrigin='anonymous';relief.onload=function(){part();};relief.onerror=function(){relief=null;part();};relief.src=reliefUrl;}
    function part(){if(!--waiting)paint();}
    image.onload=part;
    function paint(){if(!valid()||t.image!==image)return;var raster=document.createElement('canvas');raster.width=image.width;raster.height=image.height;var ctx=raster.getContext('2d');if(options.filter)ctx.filter=options.filter;ctx.drawImage(image,0,0);if(relief){ctx.globalCompositeOperation='multiply';ctx.drawImage(relief,0,0,raster.width,raster.height);ctx.globalCompositeOperation='source-over';}
      if(kind==='moon'&&sourceZoom>0){var blank=false;try{var pixels=ctx.getImageData(0,0,raster.width,raster.height).data,r=pixels[0],g=pixels[1],b=pixels[2],same=0;blank=Math.abs(r-g)<2&&Math.abs(g-b)<2;for(var i=0;blank&&i<pixels.length;i+=4)if(Math.abs(pixels[i]-r)<=2&&Math.abs(pixels[i+1]-g)<=2&&Math.abs(pixels[i+2]-b)<=2)same++;blank=blank&&same>pixels.length/4*.98;}catch(e){blank=sourceZoom===3&&sourceX===4&&sourceY===2&&depth===0;}if(blank){load(depth+1);return;}}
      if(depth){var sw=image.width/factor,sh=image.height/factor;ctx.clearRect(0,0,raster.width,raster.height);ctx.drawImage(image,localX*sw,(t.y%factor)*sh,sw,sh,0,0,raster.width,raster.height);}if(!reliefUrl||relief)remember(cacheKey,raster,depth);ready(raster,depth);}
    image.onerror=function(){if(!valid()||t.image!==image)return;if(kind==='moon'&&sourceZoom>0){load(depth+1);return;}self._tileActive--;t.image=null;t.state='failed';t.failedAt=Date.now();self._dirty=true;};image.src=tileUrl(sourceZoom,sourceX,sourceY,depth);}load(0);
  });

};})();
