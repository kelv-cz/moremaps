/* Earth globe options in v=: 38 clouds, 40 day/night. Rotation has its own URL state. */
(function(){
 'use strict';
 function earth(){return /^\/(earth|countries|eez|flags|coats)(\/|$)/.test(location.pathname)||location.pathname==='/';}
 function ids(){return (new URLSearchParams(location.search).get('v')||'').split('-').filter(Boolean);}
 function globe(){var v=ids();return earth()&&(v.indexOf('1')!==-1||v.indexOf('8')!==-1);}
 window.rmEarthGlobeOptions={
  isGlobe:globe,
  get:function(id){return ['38','40'].indexOf(String(id))!==-1&&(String(id)==='40'||String(id)==='38'?earth():globe())&&ids().indexOf(String(id))!==-1;},
  set:function(id,on){
   if(!(String(id)==='40'||String(id)==='38'?earth():globe())||['38','40'].indexOf(String(id))===-1)return;
   var params=new URLSearchParams(location.search),v=ids().filter(function(value){return value!==String(id);});
   if(on)v.push(String(id));
   params.set('v',Array.from(new Set(v)).join('-'));
   history.replaceState(history.state,'',location.pathname+'?'+params.toString()+location.hash);
   // Notify map controls after updating the URL without reloading the page.
   window.dispatchEvent(new Event('rm-earth-globe-options'));
  }
 };
 window.addEventListener('popstate',function(){window.dispatchEvent(new Event('rm-earth-globe-options'));});
})();
