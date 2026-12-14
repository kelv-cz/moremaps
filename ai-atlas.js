/* Interactive AI world atlas */
(function(){
'use strict';
const cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang),tr=(a,b)=>cs()?b:a;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const link=(txt,url)=>{const n=el('a','',txt);n.href=url;n.target='_blank';n.rel='noopener noreferrer';return n;};
const btn=(txt,fn,cls)=>{const n=el('button',cls,txt);n.type='button';n.addEventListener('click',fn);return n;};
const api=()=>window.rmEarthAI;
const tabs={overview:['Overview','Přehled'],labs:['Funding','Finance'],models:['Models','Modely'],history:['History','Historie'],places:['Places','Místa']};
const cats=[['all','All categories','Všechny kategorie'],['frontier','Models & platforms','Modely a platformy'],['hardware','Chips & compute','Čipy a výpočty'],['research','Research','Výzkum'],['applied','Applied AI','Aplikovaná AI'],['history','Historical sites','Historická místa']];
let root,launch,body,nav,query,category,year,d,active=false,tab='overview',open=!matchMedia('(max-width:740px)').matches;
function toggle(v){open=v;root.hidden=!v;launch.hidden=v;}
function matches(f){const p=f.properties,q=query.value.trim().toLowerCase();return(category.value==='all'||p.category===category.value)&&(year.value==='all'||d?.atlas?.history.some(h=>h.city===p.id&&h.year===Number(year.value)))&&(!q||[p.name,p.country,p.organizations,p.models,p.timeline].join(' ').toLowerCase().includes(q));}
function filter(){api()?.setPointFilter(matches);}
function select(id){query.value='';category.value=year.value='all';filter();if(api()?.selectPoint(id))toggle(false);render();}
function heading(t){body.append(el('h3','',t));}
function note(t,source,url){const n=el('p','ai-note',t);if(source)n.append(' ',link(source,url));body.append(n);}
function row(title,subtitle,value,id,width,color){const b=btn('',()=>select(id),'ai-row'),top=el('div','ai-row-top'),left=el('span','ai-row-label');left.append(el('strong','',title),el('small','',subtitle));top.append(left,el('b','ai-val',value));b.append(top);if(width!=null){const track=el('span','ai-track'),bar=el('i');bar.style.width=Math.max(2,Math.min(100,width))+'%';bar.style.background=color||'#e44c80';track.append(bar);b.append(track);}body.append(b);}
function change(k){tab=k;if(k!=='history'){year.value='all';filter();}render();}
function render(){
 body.replaceChildren();year.hidden=tab!=='history';
 for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
 if(!d?.atlas){note(tr('Loading the atlas…','Načítání atlasu…'));return;}
 const a=d.atlas,features=d.features.filter(matches),has=id=>features.some(f=>f.properties.id===id),place=id=>d.features.find(f=>f.properties.id===id)?.properties.name||id;
 const fmt=n=>Number(n).toLocaleString(cs()?'cs-CZ':'en-US',{maximumFractionDigits:1}),money=n=>'$'+fmt(n)+'B';
 body.append(el('p','ai-count',features.length+' / '+d.features.length+' '+tr('mapped cities','zobrazených měst')));
 if(tab==='overview'){
  const intro=el('div','ai-intro');intro.append(el('small','','1950 — 2026'),el('strong','',tr('The geography of intelligence','Geografie inteligence')),el('p','',tr('Explore the places building, powering and researching artificial intelligence.','Místa, kde vzniká umělá inteligence a její infrastruktura.')));body.append(intro);
  const cards=el('div','ai-stats');for(const [v,l] of [[d.features.length,tr('Cities','Měst')],[new Set(d.features.map(f=>f.properties.country)).size,tr('Countries / territories','Států / území')],[a.history.length,tr('Milestones','Milníků')]]){const c=el('div');c.append(el('b','',v),el('span','',l));cards.append(c);}body.append(cards);
  heading(tr('Private AI investment · 2025','Soukromé investice do AI · 2025'));
  for(const x of a.investments)row(tr(x.name,({'United States':'USA','Europe':'Evropa','China':'Čína'})[x.name]),tr('Region · USD billions','Region · mld. USD'),money(x.value),x.city,100*x.value/a.investments[0].value,'#46b7c4');
  note(tr('Not total spending: excludes public and state-backed capital.','Nejde o celkové výdaje: bez veřejného a státního kapitálu.'),'Stanford AI Index 2026',a.investmentSource);
  heading(tr('Explore the atlas','Prozkoumat atlas'));const actions=el('div','ai-actions');for(const k of ['labs','models','history','places'])actions.append(btn(tr(...tabs[k])+' →',()=>change(k)));body.append(actions);
 }else if(tab==='labs'){
  heading(tr('Most-funded selected labs','Nejvíce financované vybrané firmy'));note(tr('Cumulative reported funding, not market value or model quality. 28 Nov 2026.','Kumulativní zveřejněné financování, nikoliv tržní hodnota či kvalita modelů. 28. 11. 2026.'));
  for(const x of a.labs)if(has(x.city))row(x.name,place(x.city),money(x.funding),x.city,100*Math.sqrt(x.funding/a.labs[0].funding));
  note(tr('Map circles sum these selected labs by city. Missing funding is not zero. Bar lengths use square-root scaling.','Kruhy sčítají vybrané firmy ve městě. Neznámé financování není nula. Délky sloupců jsou odmocninové.'),'VC Maps',a.fundingSource);
 }else if(tab==='models'){
  heading(tr('Frontier model comparison','Porovnání špičkových modelů'));note(tr('One selected model per developer · LLM Bench overall index · 13 Dec 2026.','Jeden vybraný model od každého vývojáře · celkový index LLM Bench · 13. 12. 2026.'));
  for(const x of a.models)if(has(x.city))row(x.name,x.lab+' · '+place(x.city),fmt(x.score),x.city,x.score,'#46b7c4');
  note(tr('Dated benchmark snapshot, not live or universal intelligence ranking.','Datovaný snímek benchmarku, nikoli živý či univerzální žebříček inteligence.'),'LLM Bench',a.benchmarkSource);
 }else if(tab==='history'){
  heading(tr('From ideas to frontier models','Od myšlenek k špičkovým modelům'));note(tr('Choose a year to reveal its milestones on the map. Pins refer to associated development or research centers.','Vyberte rok a zobrazte milníky na mapě. Body odkazují na související výzkumná či vývojová centra.'));
  for(const h of a.history)if(has(h.city)&&(year.value==='all'||Number(year.value)===h.year)){const line=el('div','ai-event'),c=el('div');c.append(btn(h.title,()=>select(h.city),'ai-event-title'),el('small','',place(h.city)),link(tr('Source ↗','Zdroj ↗'),h.source));line.append(el('span','ai-year',h.year),c);body.append(line);}
 }else{
  heading(tr('World directory','Světový adresář'));for(const f of features.slice().sort((a,b)=>a.properties.name.localeCompare(b.properties.name))){const p=f.properties;row(p.name,p.country+' · '+p.organizations,'›',p.id);}
 }
 if(!features.length)note(tr('No matching locations. Clear the filters.','Žádná odpovídající místa. Zrušte filtry.'));
}
function mount(){
 const style=el('style');style.textContent=[
 '#rm-ai-atlas,#rm-ai-launch{font:13px/1.4 system-ui,sans-serif;box-sizing:border-box;color:#edf4fa;z-index:9000}',
 '#rm-ai-atlas[hidden],#rm-ai-launch[hidden],#rm-ai-atlas [hidden]{display:none!important}',
 '#rm-ai-atlas{position:fixed;right:14px;top:76px;width:min(350px,calc(100vw - 28px));max-height:calc(100dvh - 102px);display:flex;flex-direction:column;background:#17232ff5;border:1px solid #425568;border-radius:14px;box-shadow:0 12px 36px #0006;overflow:hidden;isolation:isolate}',
 '#rm-ai-atlas *{box-sizing:border-box}#rm-ai-atlas button,#rm-ai-launch{font:inherit;cursor:pointer}#rm-ai-atlas a{color:#75d9e3}',
 '#rm-ai-atlas button:focus-visible,#rm-ai-atlas a:focus-visible,#rm-ai-atlas input:focus-visible,#rm-ai-atlas select:focus-visible{outline:2px solid #5ddbe6;outline-offset:2px}',
 '#rm-ai-atlas p{margin:0}#rm-ai-atlas header{padding:13px 14px 9px;background:#1e3040;display:flex;justify-content:space-between;align-items:center;gap:10px}',
 '#rm-ai-atlas header small{color:#a9bacb;letter-spacing:.13em;font-size:10px;display:block}#rm-ai-atlas header strong{font-size:21px;letter-spacing:-.035em}',
 '#rm-ai-atlas .ai-close{background:transparent;border:1px solid #526575;border-radius:8px;color:inherit;font-size:21px;width:34px;height:34px}',
 '#rm-ai-atlas nav{display:flex;flex-wrap:wrap;gap:3px;padding:8px 10px;background:#1e3040}#rm-ai-atlas nav button{border:0;border-radius:7px;color:#b7c6d4;background:transparent;padding:6px 8px;font-size:12px}#rm-ai-atlas nav button[aria-pressed=true]{background:#e44c80;color:#fff;font-weight:700}',
 '#rm-ai-atlas .ai-filters{display:grid;gap:6px;padding:8px 12px;border-bottom:1px solid #354758}#rm-ai-atlas input,#rm-ai-atlas select{width:100%;min-width:0;border-radius:6px;background:#101c27;color:#edf4fa;border:1px solid #43576a;padding:7px;font:inherit}',
 '#rm-ai-atlas .ai-body{padding:12px;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}#rm-ai-atlas h3{font-size:14px;margin:15px 0 6px;color:#f6f9fb}#rm-ai-atlas .ai-count{font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#a9bacb;margin:0 0 8px}',
 '#rm-ai-atlas .ai-intro{background:linear-gradient(130deg,#253e52,#34273e);padding:13px;border-radius:10px;border:1px solid #506174}#rm-ai-atlas .ai-intro small{color:#7bdce1;letter-spacing:.15em}#rm-ai-atlas .ai-intro strong{display:block;font-size:23px;line-height:1.15;margin:7px 0}#rm-ai-atlas .ai-intro p{color:#cbd6e0;font-size:12px}',
 '#rm-ai-atlas .ai-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:9px 0}#rm-ai-atlas .ai-stats div{background:#223647;border-radius:7px;padding:8px 5px;text-align:center}#rm-ai-atlas .ai-stats b{display:block;font-size:21px;color:#78dce4}#rm-ai-atlas .ai-stats span{font-size:10px;color:#c1d0dc}',
 '#rm-ai-atlas .ai-row{display:block;text-align:left;width:100%;padding:8px 7px;border:0;border-bottom:1px solid #344657;background:transparent;color:inherit;border-radius:4px}#rm-ai-atlas .ai-row:hover,#rm-ai-atlas .ai-event-title:hover{background:#2b4355}',
 '#rm-ai-atlas .ai-row-top{display:flex;gap:7px;justify-content:space-between;align-items:center}#rm-ai-atlas .ai-row-label{min-width:0}#rm-ai-atlas .ai-row-label strong,#rm-ai-atlas .ai-row-label small{display:block;overflow-wrap:anywhere}#rm-ai-atlas .ai-row-label small{color:#a9bacb;font-size:11px}#rm-ai-atlas .ai-val{white-space:nowrap;color:#f5fbff;font-variant-numeric:tabular-nums}',
 '#rm-ai-atlas .ai-track{display:block;height:4px;background:#304454;border-radius:4px;margin-top:7px}#rm-ai-atlas .ai-track i{height:4px;display:block;border-radius:4px}',
 '#rm-ai-atlas .ai-note{color:#a9bacb;font-size:11px;margin:9px 0}#rm-ai-atlas .ai-actions{display:grid;grid-template-columns:1fr 1fr;gap:5px}#rm-ai-atlas .ai-actions button{border:1px solid #465e72;background:#223647;color:#e9f6ff;padding:8px;border-radius:7px;text-align:left}',
 '#rm-ai-atlas .ai-event{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #344657}#rm-ai-atlas .ai-year{min-width:43px;color:#83e4ea;font-weight:700}#rm-ai-atlas .ai-event-title{border:0;background:transparent;color:#fff;font-weight:700;text-align:left;padding:0}#rm-ai-atlas .ai-event small{display:block;color:#a9bacb}#rm-ai-atlas .ai-event a{font-size:11px}',
 '#rm-ai-launch{position:fixed;right:14px;top:76px;background:#1e3040;color:#fff;border:1px solid #526575;border-radius:9px;padding:9px 13px;box-shadow:0 4px 16px #0004;font-weight:700}',
 '@media(max-width:740px){#rm-ai-atlas{top:auto;bottom:12px;max-height:65dvh;right:8px;width:calc(100vw - 16px)}#rm-ai-launch{top:auto;bottom:78px;right:8px}}'
 ].join('\n');document.head.append(style);
 root=el('section');root.id='rm-ai-atlas';root.setAttribute('aria-label',tr('AI World Atlas','Světový atlas AI'));
 const header=el('header'),title=el('div');title.append(el('small','','MOREMAPS / EARTH'),el('strong','',tr('AI World Atlas','Světový atlas AI')));header.append(title,btn('×',()=>toggle(false),'ai-close'));header.lastChild.setAttribute('aria-label',tr('Minimize AI atlas','Minimalizovat atlas AI'));root.append(header);
 nav=el('nav');for(const k of Object.keys(tabs)){const b=btn(tr(...tabs[k]),()=>change(k));b.dataset.tab=k;nav.append(b);}root.append(nav);
 const filters=el('div','ai-filters');query=el('input');query.type='search';query.placeholder=tr('Search city, company or model…','Hledat město, firmu nebo model…');query.setAttribute('aria-label',query.placeholder);query.addEventListener('input',()=>{filter();if(query.value&&tab==='overview')tab='places';render();});
 category=el('select');category.setAttribute('aria-label',tr('Map category','Kategorie mapy'));for(const [value,en,cz] of cats){const o=el('option','',tr(en,cz));o.value=value;category.append(o);}category.addEventListener('change',()=>{filter();render();});
 year=el('select');year.setAttribute('aria-label',tr('Milestone year','Rok milníku'));const all=el('option','',tr('All years','Všechny roky'));all.value='all';year.append(all);year.hidden=true;year.addEventListener('change',()=>{filter();render();});filters.append(query,category,year);root.append(filters);
 body=el('div','ai-body');root.append(body);launch=btn(tr('AI Atlas','Atlas AI')+' ↗',()=>toggle(true));launch.id='rm-ai-launch';
 document.body.append(root,launch);for(const n of [root,launch])for(const ev of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click','dblclick','wheel'])n.addEventListener(ev,e=>e.stopPropagation());root.hidden=launch.hidden=true;
}
function sync(){const on=!!api()?.active();if(!on){if(active){active=false;api()?.setPointFilter(null);root.hidden=launch.hidden=true;}return;}
 if(!active){active=true;toggle(open);filter();render();}
 const data=api().getData();if(data&&data!==d){d=data;while(year.options.length>1)year.remove(1);for(const y of [...new Set(d.atlas?.history.map(h=>h.year)||[])]){const o=el('option','',y);o.value=y;year.append(o);}filter();render();}
}
function boot(){mount();sync();for(const ev of ['rmroute','popstate','rm-earth-globe-options','pageshow'])window.addEventListener(ev,sync);document.addEventListener('change',()=>queueMicrotask(sync));setInterval(sync,500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
