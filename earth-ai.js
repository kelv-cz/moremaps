// AI: countries by the share of people who use it (scripts/build_ai_use.py), over them data centers,
// and firms (scripts/build_ai_places.py). Logos stand beside their place on a line.
(function(){
 'use strict';
 if(!window.rmRegisterLayer||window.rmEarthAiUse)return;
 const cs=()=>/^cs/i.test(document.documentElement.lang),number=(v,digits=0)=>v.toLocaleString(cs()?'cs-CZ':'en-US',{maximumFractionDigits:digits});
 const percent=v=>v.toLocaleString(cs()?'cs-CZ':'en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+(cs()?' %':'%');
 const power=mw=>mw>=1000?number(mw/1000,1)+' GW':number(mw)+' MW';
 const cuts=[10,20,30,40,50,Infinity],colors=['#d9eaf7','#a9cfee','#6fa5dc','#4470c6','#2f3f9e','#57207f'],missing='#bbc2cb';
 // Who computes in a data center. The owner counts where the user is not known.
 const TEAMS=[['OpenAI','#35e0d0',['OpenAI'],['openai']],['Anthropic','#ff9430',['Anthropic'],['anthropic']],['Google','#e3263c',['Google','Google DeepMind'],['google','deepmind']],['Meta','#f04fd6',['Meta'],['meta']],['xAI','#111111',['SpaceXSI','Cursor'],['xai']]],OTHER='#98a4b0';
 const team=name=>TEAMS.find(t=>t[2].includes(name))?.[1]||OTHER;
 const users=s=>[...new Set((s.u.length?s.u:s.o).map(([name])=>team(name)))].sort((a,b)=>(a===OTHER)-(b===OTHER));
 const parts=s=>{const list=users(s);return list.length?list.map(color=>[1/list.length,color]):[[1,OTHER]];};
 const brand=id=>TEAMS.find(t=>t[3].includes(id.replace(/^ai-/,'')))?.[1]||OTHER;
 const FIRM='#14293c';
 const rows=cuts.map((cut,i)=>{const text=i===5?'≥ 50':i?cuts[i-1]+'–'+cut:'< '+cut;return {name:text+'%',nameCs:text+' %',color:colors[i]};}).reverse();
 rows.push({name:'No data',nameCs:'Bez dat',color:missing});
 const period=p=>cs()?p.replace(/^Q(\d) /,'$1. čtvrtletí ').replace(/^H(\d) /,'$1. pololetí '):p;
 const json=async file=>{const answer=await fetch(file);if(!answer.ok)throw Error('HTTP '+answer.status);return answer.json();};
 let places=null;
 // ---- Logos. The layout depends on the zoom only, so they keep their places while the map moves.
 const merc=lat=>Math.asinh(Math.tan(lat*Math.PI/180))*180/Math.PI;
 const SIZE=26,GAP=3,pictures=new Map(),layouts=new Map();let badges=[],shown=[];
 const named=zoom=>zoom>=3;
 // On its colour a logo is in one shade.
 function tinted(image,ink){const c=document.createElement('canvas');c.width=c.height=72;const x=c.getContext('2d');x.drawImage(image,0,0,72,72);x.globalCompositeOperation='source-in';x.fillStyle=ink;x.fillRect(0,0,72,72);return c;}
 function picture(b,name,chosen){
  const key=b.id+name+chosen;let canvas=pictures.get(key);if(canvas)return canvas;
  const scale=Math.max(2,Math.ceil(devicePixelRatio||1)),w=width(b,name);canvas=document.createElement('canvas');canvas.width=(w+4)*scale;canvas.height=(SIZE+4)*scale;
  const x=canvas.getContext('2d');x.scale(scale,scale);x.translate(2,2);
  x.beginPath();x.roundRect(0,0,w,SIZE,7);const own=TEAMS.find(t=>t[3].includes(b.id.slice(3))),ink=own&&['#35e0d0','#ff9430'].includes(own[1])?'#0c1a26':own?'#fff':'#14293c';x.fillStyle=own?own[1]:'#fff';x.fill();x.lineWidth=1;x.strokeStyle='#1d2530';x.stroke();
  if(chosen){x.lineWidth=3;x.strokeStyle='#ffff00';x.stroke();}
  if(chosen){x.beginPath();x.roundRect(-1.5,-1.5,w+3,SIZE+3,8);x.lineWidth=1;x.strokeStyle='#1d2530';x.stroke();}
  if(b.image)x.drawImage(own?tinted(b.image,ink):b.image,4,4,18,18);
  if(name||!b.image){x.font=FONT;x.fillStyle=ink;x.textBaseline='middle';x.fillText(b.n,b.image?26:7,SIZE/2+.5);}
  pictures.set(key,canvas);return canvas;
 }
 const FONT='600 12px "Segoe UI",system-ui,sans-serif',ruler=document.createElement('canvas').getContext('2d');
 function width(b,name){
  if(b.image&&!name)return SIZE;
  if(!b.text){ruler.font=FONT;b.text=Math.ceil(ruler.measureText(b.n).width);}
  return b.text+(b.image?33:14);
 }
 const meets=(a,b)=>a.l<b.r+GAP&&a.r+GAP>b.l&&a.t<b.b+GAP&&a.b+GAP>b.t;
 const cross=(a,b)=>{const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);return side(a[0],a[1],b[0])*side(a[0],a[1],b[1])<0&&side(b[0],b[1],a[0])*side(b[0],b[1],a[1])<0;};
 // Does the line run through the box?
 const through=(line,box)=>{for(let i=1;i<8;i++){const x=line[0].x+(line[1].x-line[0].x)*i/8,y=line[0].y+(line[1].y-line[0].y)*i/8;if(x>box.l-1&&x<box.r+1&&y>box.t-1&&y<box.b+1)return true;}return false;};
 function layout(zoom){
  const level=Math.round(zoom),key=level+(named(zoom)?'n':'');if(layouts.has(key))return layouts.get(key);
  // A little less than the scale at this level, so that the logos fit in the whole step.
  const k=256*2**(level-.35)/360,at=p=>({x:p[0]*k,y:-(zoom<4?p[1]*1.1:merc(p[1]))*k}),name=named(zoom),out=new Map(),boxes=[],lines=[];
  const big=places.sites.filter(s=>s.mw>150).map(s=>at(s.p)),spots=places.firms.map(f=>at(f.p));
  for(const b of badges){
   if(b.z>zoom+.5)continue;
   const from=at(b.p),w=width(b,name);let best=null;
   for(const far of [26,38,52,68,86,106,128,152,178,206])for(let step=0;step<24;step++){
    const angle=step*15,turn=Math.abs((angle-b.a+540)%360-180),x=from.x+Math.cos(angle*Math.PI/180)*(far+(w-SIZE)/2),y=from.y-Math.sin(angle*Math.PI/180)*far;
    const box={l:x-w/2,r:x+w/2,t:y-SIZE/2,b:y+SIZE/2};let cost=far*1.3+turn*.35;
    if(best&&cost>=best.cost||boxes.some(o=>meets(box,o)))continue;
    const line=[from,{x,y}];
    for(const p of big)if(p.x>box.l-3&&p.x<box.r+3&&p.y>box.t-3&&p.y<box.b+3)cost+=14;
    for(const p of spots)if(p.x>box.l-3&&p.x<box.r+3&&p.y>box.t-3&&p.y<box.b+3)cost+=40;
    for(const o of lines){if(Math.hypot(from.x-o[0].x,from.y-o[0].y)>14&&cross(line,o))cost+=45;if(through(o,box))cost+=90;}
    for(const o of boxes)if(through(line,o))cost+=90;
    if(!best||cost<best.cost)best={cost,x:x-from.x,y:y-from.y,box,line};
   }
   if(!best)continue;
   out.set(b.id,{x:best.x,y:best.y,w});boxes.push(best.box);lines.push(best.line);
  }
  layouts.set(key,out);return out;
 }
 // All of one firm: its logo and its parts of the data centers. White under the mouse, yellow when chosen.
 let spots=[],fresh=true,surface=null,hovered='',pressed=null;
 const groups=s=>s.groups||(s.groups=users(s).map(color=>{
  const own=TEAMS.find(t=>t[1]===color);if(own)return 'ai-'+own[3][0];
  const names=(s.u.length?s.u:s.o).map(u=>u[0]);return places.firms.find(f=>!TEAMS.some(t=>'ai-'+t[3][0]===f.id)&&f.e.some(n=>names.includes(n)))?.id||'';
 }));
 function under(x,y){
  const logo=overlay.pick(x,y);if(logo)return logo;
  for(let i=spots.length-1;i>=0;i--){
   const {s,x:left,y:top,R}=spots[i],reach=Math.max(5,R);if(Math.abs(x-left)>reach||Math.abs(y-top)>reach)continue;
   const list=groups(s);return list[Math.max(0,Math.min(list.length-1,Math.floor((x-left+R)/(2*R)*list.length)))]||'';
  }
  return '';
 }
 // The firm of what is chosen; of a shared data center the part that was clicked.
 function chosen(id){
  if(!id||!places)return '';if(badges.some(b=>b.id===id))return id;
  const s=places.sites.find(s=>s.id===id);if(!s)return '';const list=groups(s);return list.includes(pressed)?pressed:list[0]||'';
 }
 function mark(ctx,group,color,thick){
  if(!group)return;ctx.strokeStyle=color;ctx.lineWidth=thick;
  for(const {s,x,y,R} of spots){const list=groups(s);list.forEach((g,i)=>{if(g===group)ctx.strokeRect(x-R+2*R*i/list.length,y-R,2*R/list.length,2*R);});}
 }
 const overlay={
  spot(f,x,y,R){if(fresh){spots=[];fresh=false;}if(f.properties.kind==='site')spots.push({s:f.properties.x,x,y,R});},
  draw(ctx,w,h,project,zoom,id){
   shown=[];if(fresh)spots=[];fresh=true;surface=ctx.canvas;if(!places)return;
   const name=named(zoom),where=layout(zoom),yellow=chosen(id);
   if(hovered!==yellow)mark(ctx,hovered,'#fff',2);mark(ctx,yellow,'#ffff00',2);
   for(const b of badges){
    const spot=where.get(b.id)||(b.id===id?{x:0,y:-30,w:width(b,name)}:null);if(!spot)continue;
    const q=project(b.p[0],b.p[1]);if(!q||q.x<-260||q.x>w+260||q.y<-260||q.y>h+260)continue;
    const x=Math.round(q.x+spot.x-spot.w/2),y=Math.round(q.y+spot.y-SIZE/2);
    shown.push({b,q,x,y,w:spot.w,l:x-2,r:x+spot.w+2,t:y-2,b2:y+SIZE+2});
   }
   ctx.lineCap='round';
   for(const [color,thick] of [['#fff',3.2],['#14293c',1.3]]){
    ctx.beginPath();for(const s of shown){ctx.moveTo(s.q.x,s.q.y);ctx.lineTo(s.x+s.w/2,s.y+SIZE/2);}
    ctx.strokeStyle=color;ctx.lineWidth=thick;ctx.stroke();
   }
   for(const s of shown){ctx.beginPath();ctx.arc(s.q.x,s.q.y,6.8,0,2*Math.PI);ctx.fillStyle=FIRM;ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=1.6;ctx.stroke();}
   for(const s of shown){
    ctx.drawImage(picture(s.b,name,s.b.id===yellow),s.x-2,s.y-2,s.w+4,SIZE+4);
    if(s.b.id===hovered&&hovered!==yellow){ctx.beginPath();ctx.roundRect(s.x,s.y,s.w,SIZE,7);ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();}
   }
  },
  pick(x,y){for(let i=shown.length-1;i>=0;i--){const s=shown[i];if(x>=s.l&&x<=s.r&&y>=s.t&&y<=s.b2)return s.b.id;}return '';},
  boxes:()=>shown.map(s=>({l:s.l,r:s.r,t:s.t,b:s.b2}))
 };
 const load=src=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=src;});
 async function data(){
  const [{p:periods,c:all},found]=await Promise.all([json('/data/ai-use.json?v=1'),json('/data/ai-map.json?v=1')]),now=periods.length-1;
  if(!window.json_countries?.features?.length)await new Promise(resolve=>window.rmEnsureCountriesData(resolve));
  const list=window.json_countries.features.map(({geometry,properties:p})=>{
   const code=String(p.code2||'').toUpperCase(),id=code.toLowerCase()||p.name.toLowerCase().replace(/[^a-z]+/g,'-').replace(/-$/,''),d=all[code]||null;
   const place=d&&!d.e?1+Object.values(all).filter(x=>x.v[now]>d.v[now]).length:0;
   return {type:'Feature',geometry,properties:{id,name:p.name,d,value:d?d.v[now]:null,periods,place}};
  });
  const point=(x,name,kind,radius,km,color,hollow)=>list.push({type:'Feature',geometry:{type:'Point',coordinates:x.p},properties:{id:x.id,name,kind,x,bubble:{radius,km,parts:kind==='site'?parts(x):[[1,color]],square:kind==='site',hollow}}});
  for(const s of found.sites){const size=Math.sqrt(s.mw/1000);if(s.mw)point(s,s.n,'site',Math.max(2.7,7.5*size),14.3*size);else point(s,s.n,'site',4.5,3.3,'',true);}
  badges=await Promise.all(found.firms.map(async f=>{const svg=found.icons[f.id];f.id='ai-'+f.id;return {...f,image:svg?await load('data:image/svg+xml,'+encodeURIComponent(svg)):null};}));
  for(const f of found.firms)point(f,f.n,'firm',3.2,.2,FIRM);
  places=found;layouts.clear();
  return {type:'FeatureCollection',features:list};
 }
 // The second part of the legend: the best model of each firm.
 const ranking=()=>places?{title:'Best AI models ('+day(places.scored,true)+')',titleCs:'Nejlepší modely AI ('+day(places.scored,true)+')',rows:[...badges].sort((a,b)=>b.s-a.s).map(b=>({name:b.n.replace(/ AI$| \(.*/,''),value:b.s,hint:b.m,color:brand(b.id)===OTHER?'#7d8a97':brand(b.id),
  icon(){const img=new Image();img.alt='';const c=picture(b,false,false),s=c.width/(SIZE+4),cut=document.createElement('canvas');cut.width=cut.height=SIZE*s;cut.getContext('2d').drawImage(c,-2*s,-2*s);img.src=cut.toDataURL();return img;},
  point(on){hover(on?b.id:'');}}))}:null;
 const row=(name,text)=>'<div class="pop-row"><span>'+name+': '+text+'</span></div>';
 const bar=(name,value,share,color)=>'<div class="rm-gdp-part"><div><span>'+name+'</span><b>'+value+'</b></div><i style="width:'+Math.min(100,share)+'%;background:'+color+'"></i></div>';
 const people=list=>list.map(([name,guess])=>name+(guess?cs()?' (nejspíš)':' (likely)':'')).join(', ');
 const day=(text,short)=>new Date(text+'T12:00').toLocaleDateString(cs()?'cs-CZ':'en-GB',{day:'numeric',month:short?cs()?'numeric':'short':'long',year:'numeric'});
 function site(s){
  const c=cs(),top=Math.max(...s.y.map(y=>y[1]),1),year=+places.until.slice(0,4)-1;
  return row(c?'Země':'Country',s.c)
   +row(c?'Příkon':'Power',s.mw?power(s.mw):c?'ještě neběží':'not running yet')
   +(s.max>s.mw*1.02?row(c?'V plánu do roku '+s.end:'Planned by '+s.end,power(s.max)):'')
   +(s.o.length?row(c?'Majitel':'Owner',people(s.o)):'')+(s.u.length?row(c?'Používá':'Used by',people(s.u)):'')
   +(s.h?row(c?'Výkon':'Computing',(c?'jako ':'as ')+number(Math.round(s.h/1000)*1000)+(c?' čipů NVIDIA H100':' NVIDIA H100 chips')):'')
   +(s.k.length?row(c?'Čipy':'Chips',s.k.join(', ')):'')+(s.usd?row(c?'Cena':'Cost',c?number(s.usd,1)+' mld. $':'$'+number(s.usd,1)+' billion'):'')
   +'<strong>'+(c?'Příkon na konci roku':'Power at the end of the year')+'</strong>'+s.y.map(([y,mw])=>bar(y+(y>year?c?' (plán)':' (plan)':''),power(mw),mw/top*100,parts(s)[0][1]+(y>year?'55':''))).join('')
   +'<small>'+(c?'Odhad Epoch AI podle družicových snímků a povolení, stav '+day(places.until)+'. Poloha je podle obce.':'Estimate by Epoch AI from satellite images and permits, as of '+day(places.until)+'. Placed by its town.')+'</small>';
 }
 function firm(f){
  const c=cs(),own=places.sites.filter(s=>[...s.o,...s.u].some(([name])=>f.e.includes(name))).sort((a,b)=>b.mw-a.mw||b.max-a.max),sum=own.reduce((a,s)=>a+s.mw,0),top=Math.max(...own.slice(0,8).map(s=>s.mw||s.max),1);
  return row(c?'Sídlo':'Based in',f.t)+row(c?'Co dělá':'Makes',f.d[c?1:0])
   +row(c?'Nejlepší model':'Best model',f.m)+row(c?'Body':'Score',f.s+' <small>('+(1+places.firms.filter(x=>x.s>f.s).length)+(c?'. z ':' of ')+places.firms.length+', Artificial Analysis, '+day(places.scored)+')</small>')
   +(f.f?row(c?'Vybrala od investorů':'Raised from investors',(c?number(f.f,1)+' mld. $':'$'+number(f.f,1)+' billion')+' <small>('+day(places.funded)+')</small>'):'')
   +(own.length?'<strong>'+(c?'Největší datacentra, která má nebo používá':'Largest data centers it owns or uses')+'</strong>'+own.slice(0,8).map(s=>bar(s.n+(s.mw?'':c?' (ve stavbě)':' (being built)'),power(s.mw||s.max),(s.mw||s.max)/top*100,brand(f.id)+(s.mw?'':'55'))).join('')
    +'<small>'+(c?'Celkem '+own.length+' na mapě, v provozu '+power(sum)+'. Některá sdílí s jinými firmami. Odhad Epoch AI, seznam není úplný.':own.length+' on the map, '+power(sum)+' running. Some are shared with other firms. Estimate by Epoch AI, the list is not complete.')+'</small>':'');
 }
 function country(f){
  const {d,value,periods,place,name}=f.properties,c=cs(),label=c?'Používá AI':'Use AI',own=places.sites.filter(s=>s.c===name),run=own.filter(s=>s.mw);
  let html=d?row(label,percent(value)+(place?' <small>('+(c?place+'. na světě':'no. '+place+' in the world')+')</small>':'')):row(label,c?'bez dat':'no data');
  if(own.length)html+=row(c?'Velká datacentra pro AI':'Large AI data centers',run.length+(run.length?', '+power(run.reduce((a,s)=>a+s.mw,0)):'')+(own.length>run.length?', '+(own.length-run.length)+(c?' ve stavbě':' being built'):''));
  if(!d)return html;
  if(d.e)html+='<small>'+(c?'Společný odhad pro '+d.e+' zemí v okolí, vlastní číslo země nemá.':'One estimate shared by '+d.e+' countries of the region; no figure of its own.')+'</small>';
  return html+'<strong>'+(c?'Vývoj':'Over time')+'</strong>'+periods.map((p,i)=>bar(period(p),percent(d.v[i]),d.v[i],'#4470c6')).join('')
   +'<small>'+(c?'Podíl lidí 15–64 let, kteří použili generativní AI. Odhad Microsoftu.':'Share of people aged 15–64 who used generative AI. Estimate by Microsoft.')+'</small>';
 }
 function panel(f){
  const {kind,x}=f.properties,c=cs();
  const html=kind==='site'?site(x):kind==='firm'?firm(x):country(f);
  return {__rm_facts_html:'<div class="rm-gdp">'+html+'</div>'};
 }
 window.rmEarthAiUse=window.rmRegisterLayer({
  id:'119',key:'ai-use',selectionParam:'aiuse',name:'AI',nameCs:'AI',priority:53.1,data,
  type:'country',geometry:'polygon',
  minFeatures:195,background:false,outline:'#52616d',outlineWidth:.65,
  color:f=>f.properties.kind?OTHER:f.properties.value==null?missing:colors[cuts.findIndex(cut=>f.properties.value<cut)],palette:colors,popup:panel,
  bubble:f=>f.properties.bubble,overlay,labelFilter:f=>!f.properties.kind||f.properties.kind==='site',
  legend:'note',legendTitle:'People using AI (Q2 2026)',legendTitleCs:'Lidé používající AI (2. čtvrtletí 2026)',legendRows:rows,legendDouble:true,legendMore:()=>ranking(),
  credit:'AI use: <a href="https://github.com/microsoft/ai-diffusion-report">Microsoft AI Economy Institute</a> (MIT) · Data centers: <a href="https://epoch.ai/data/ai-data-centers">Epoch AI</a> (CC BY 4.0) · Models: <a href="https://artificialanalysis.ai/leaderboards/models">Artificial Analysis</a> · Logos: <a href="https://github.com/lobehub/lobe-icons">LobeHub Icons</a> (MIT), Simple Icons (CC0)'
 });
 const at=e=>{
  if(!surface?.isConnected||!window.rmEarthAiUse.active()||e.target.closest?.('.mm-control,.rm-popup-docked,.rm-countries-globe-popup'))return '';
  const box=surface.getBoundingClientRect();return under(e.clientX-box.left,e.clientY-box.top);
 };
 const hover=group=>{if(group===hovered)return;hovered=group;window.rmEarthAiUse.setPointFilter(null);};
 const map=document.getElementById('map');
 map.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'&&!e.buttons&&!e.target.closest?.('.rm-earth-map-info'))hover(at(e));},{passive:true});
 map.addEventListener('pointerleave',()=>hover(''));
 map.addEventListener('click',e=>{pressed=at(e);},true);
})();
