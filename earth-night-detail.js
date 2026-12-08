/* View-sized original NASA tiles: retain city-light detail instead of enlarging a world thumbnail. */
(function(){
 'use strict';
 var cache=new Map(),url='/tiles/nasanight/';
 function tile(z,x,y){
  var n=Math.pow(2,z);x=((x%n)+n)%n;
  var key=z+'/'+y+'/'+x;
  if(cache.has(key))return cache.get(key);
  var promise=new Promise(function(resolve,reject){var image=new Image();image.crossOrigin='anonymous';image.onload=function(){resolve(image);};image.onerror=function(){cache.delete(key);reject(Error('Night tile unavailable'));};image.src=url+key+'.jpg';});
  cache.set(key,promise);if(cache.size>240)cache.delete(cache.keys().next().value);return promise;
 }
 function merc(lat){return (1-Math.asinh(Math.tan(Math.max(-85,Math.min(85,lat))*Math.PI/180))/Math.PI)/2;}
 window.rmEarthNightDetail=function(g,T){
  var state=g.__nightDetail||(g.__nightDetail={texture:null,bounds:new T.Vector4(0,0,1,1),pending:false,retry:0});
  var rect=g._renderer.domElement.getBoundingClientRect(),distance=Math.max(.03,(g._zoom||3)-1);
  var span=Math.min(360,Math.max(2,2*Math.atan(distance*Math.tan(19*Math.PI/180))*180/Math.PI*Math.max(1,rect.width/rect.height)*1.6));
  var lon=(-g._rotY*180/Math.PI-90),lat=Math.max(-84,Math.min(84,g._rotX*180/Math.PI));
  var x=((lon/360+.5)%1+1)%1,y=merc(lat);
  var z=Math.max(3,Math.min(8,Math.ceil(Math.log2(Math.max(1,rect.width)*360/(span/1.6*256))))),n=Math.pow(2,z);
  var halfX=Math.min(.5,span/720),halfY=Math.min(.5,halfX/Math.max(.2,Math.cos(lat*Math.PI/180)));
  var x0=Math.floor((x-halfX)*n),x1=Math.ceil((x+halfX)*n),y0=Math.max(0,Math.floor((y-halfY)*n)),y1=Math.min(n,Math.ceil((y+halfY)*n));
  // Bound memory and requests on unusually wide viewports or near the poles.
  while((x1-x0)*(y1-y0)>144&&z>2){z--;n/=2;x0=Math.floor((x-halfX)*n);x1=Math.ceil((x+halfX)*n);y0=Math.max(0,Math.floor((y-halfY)*n));y1=Math.min(n,Math.ceil((y+halfY)*n));}
  var key=[z,x0,x1,y0,y1].join(':');
  if(state.key===key||state.pending||g._drag||Date.now()<state.retry)return state;
  state.pending=true;
  var width=x1-x0,height=y1-y0,canvas=document.createElement('canvas');canvas.width=width*256;canvas.height=height*256;
  var ctx=canvas.getContext('2d'),jobs=[];
  for(var ty=y0;ty<y1;ty++)for(var tx=x0;tx<x1;tx++)jobs.push({x:tx,y:ty});
  var cursor=0,failed=false,group=g._group;
  async function worker(){while(cursor<jobs.length){var job=jobs[cursor++];try{var image=await tile(z,job.x,job.y);ctx.drawImage(image,(job.x-x0)*256,(job.y-y0)*256);}catch(_){failed=true;}}}
  Promise.all(Array.from({length:6},worker)).then(function(){
   state.pending=false;
   if(failed||g._group!==group){state.retry=Date.now()+30000;return;}
   var texture=new T.CanvasTexture(canvas);texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=false;texture.anisotropy=8;
   var old=state.texture;state.texture=texture;state.bounds.set(x0/n,y0/n,width/n,height/n);state.key=key;
   if(old)old.dispose();
  });
  return state;
 };
})();
