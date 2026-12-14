/* Critical Minerals atlas: mineral and site-type filters, dated supply facts, shared map selection. */
(function(){
'use strict';
const cs=()=>/^cs(?:-|$)/i.test(document.documentElement.lang),tr=(en,cz)=>cs()?cz:en;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!=null)n.textContent=txt;return n;};
const btn=(t,fn,cls)=>{const b=el('button',cls,t);b.type='button';b.addEventListener('click',fn);return b;};
const link=(t,url)=>{const a=el('a','',t);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
let root,launch,body,query,kind,grid,nav,d,active=false,open=!matchMedia('(max-width:740px)').matches,chosen='all',tab='overview';
const api=()=>window.rmEarthMinerals;
const categories=()=>d?.atlas?.categories||[];
function matches(f){const p=f.properties,q=query.value.trim().toLowerCase();return(chosen==='all'||p.category===chosen)&&(kind.value==='all'||p.kind===kind.value)&&(!q||[p.name,p.country,p.commodity,p.category].join(' ').toLowerCase().includes(q));}
function toggle(v){open=v;root.hidden=!v;launch.hidden=v;}
function filter(){api()?.setPointFilter(matches);render();}
function choose(v){chosen=v;filter();}
function badge(c){const b=el('span','ma-badge',c.value);b.style.background=c.color;return b;}
function text(t){body.append(el('p','ma-note',t));}
function heading(t){body.append(el('h3','',t));}
function render(){
 body.replaceChildren();grid.replaceChildren();
 for(const b of nav.children)b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
 if(!d){text(tr('Loading atlas…','Načítání atlasu…'));return;}
 const all=btn(tr('All','Vše'),()=>choose('all'));all.setAttribute('aria-pressed',String(chosen==='all'));grid.append(all);
 for(const c of categories()){const b=btn('',()=>choose(c.value));b.append(badge(c));b.title=tr(c.name,c.nameCs);b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(chosen===c.value));grid.append(b);}
 const fs=d.features.filter(matches),a=d.atlas;
 body.append(el('p','ma-count',fs.length+' / '+d.features.length+' '+tr('mapped sites','zobrazených lokalit')));
 if(tab==='overview'){
  const intro=el('div','ma-intro');intro.append(el('small','','MOREMAPS / EARTH'),el('strong','',tr('The materials behind modern life','Suroviny moderního světa')),el('p','',tr('From battery metals to nuclear energy. Explore where resources occur and where they are processed.','Od bateriových kovů po jadernou energetiku. Prozkoumejte ložiska, těžbu a zpracování.')));body.append(intro);
  const stats=el('div','ma-stats');for(const [v,l] of [[d.features.length,tr('Sites','Lokality')],[categories().length,tr('Materials','Suroviny')],[new Set(d.features.map(f=>f.properties.country)).size,tr('Territories','Území')]]){const c=el('div');c.append(el('b','',v),el('small','',l));stats.append(c);}body.append(stats);
  heading(tr('Read the map','Jak číst mapu'));text(tr('● Extraction site   ⬢ District   ◇ Deposit   ◈ Development project   ■ Processing','● Těžba   ⬢ Oblast   ◇ Ložisko   ◈ Projekt   ■ Zpracování'));
  text(tr('Symbols have equal size: they do not represent output, value or reserve size. Locations are approximate and selected, not exhaustive. A mine symbol does not certify current operating status.','Velikosti symbolů nevyjadřují těžbu, hodnotu ani zásoby. Polohy jsou přibližné a výběrové. Symbol dolu nepotvrzuje aktuální provoz.'));
 }
 if(tab==='overview'||tab==='supply'){
  heading(tr('Leading producers · 2025','Největší producenti · 2025'));
  for(const c of categories().filter(c=>c.share!=null&&(chosen==='all'||chosen===c.value))){
   const b=btn('',()=>{chosen=c.value;tab='supply';filter();},'ma-row');const top=el('div','ma-top');top.append(badge(c),el('strong','',tr(c.name,c.nameCs)+' · '+c.leader),el('b','',c.share+'%'));const track=el('span','ma-track'),bar=el('i');bar.style.width=c.share+'%';bar.style.background=c.color;track.append(bar);b.append(top,track,el('small','',c.metric==='primary'?tr('Primary production','Primární produkce'):c.metric==='platinum'?tr('Platinum mine output only','Pouze těžba platiny'):tr('Share of global mine production','Podíl na světové těžbě')));body.append(b);
  }
  text(tr('USGS 2026 estimates, shares rounded by Cobalis; lithium total excludes withheld US output. Uranium: WNA, 8 Dec 2026.','Odhady USGS 2026, podíly zaokrouhlené Cobalis; u lithia bez nezveřejněné těžby USA. Uran: WNA, 8. 12. 2026.'));
 }
 if(tab==='supply'){
  heading(tr('Processing is a different geography','Zpracování má jinou geografii'));text(tr('In 2025 China accounted for 48% of refined copper production. It is also a major center for processing graphite, lithium, cobalt and rare earths. Indonesia is a major nickel processing hub.','V roce 2025 Čína zajišťovala 48 % rafinované mědi. Je rovněž centrem zpracování grafitu, lithia, kobaltu a vzácných zemin. Indonésie je významným centrem zpracování niklu.'));text(tr('Site markers do not show trade routes or facility-level volumes.','Body neznázorňují obchodní toky ani objemy jednotlivých závodů.'));
 }
 if(tab==='sites'||query.value||chosen!=='all'||kind.value!=='all'){
  heading(tr('Explore locations','Prozkoumat lokality'));
  for(const f of fs.slice().sort((a,b)=>a.properties.name.localeCompare(b.properties.name))){const p=f.properties,c=categories().find(c=>c.value===p.category);const b=btn('',()=>{if(api()?.selectPoint(p.id))toggle(false);},'ma-row');const top=el('div','ma-top');top.append(badge(c),el('strong','',p.name),el('b','','›'));b.append(top,el('small','',p.country+' · '+tr(p.stage,p.stageCs)));body.append(b);}
  if(!fs.length)text(tr('No matching sites.','Žádné odpovídající lokality.'));
 }
 if(tab==='sources'||tab==='overview'){heading(tr('Sources & methods','Zdroje a metodika'));for(const [label,url] of Object.entries(a.sources)){const p=el('p','ma-note');p.append(link(({production:'USGS / Cobalis production tables',usgs:'USGS Mineral Commodity Summaries 2026',iea:'IEA Global Critical Minerals Outlook 2026',wna:'World Nuclear Association',locations:'Battery World Monitor',deposits:'USGS mineral deposits database'})[label],url));body.append(p);}text(tr('Editorial selection; site coordinates are approximate, not certified survey points. Production shares are national, not site-level. No reserves or trade volumes are inferred.','Výběr lokalit, přibližné souřadnice. Produkční podíly jsou údaje států, ne jednotlivých dolů. Zásoby ani obchodní objemy nejsou odhadovány.'));}
}
function mount(){
 const s=el('style');s.textContent=`
 #rm-mineral-atlas,#rm-mineral-launch{font:13px/1.4 system-ui,sans-serif;box-sizing:border-box;color:#eef5f1;z-index:9000}
 #rm-mineral-atlas[hidden],#rm-mineral-launch[hidden]{display:none!important}
 #rm-mineral-atlas{position:fixed;right:14px;top:76px;width:min(350px,calc(100vw - 28px));max-height:calc(100dvh - 102px);display:flex;flex-direction:column;background:#192a2bf7;border:1px solid #526866;border-radius:14px;box-shadow:0 12px 32px #0006;overflow:hidden;isolation:isolate}
 #rm-mineral-atlas *{box-sizing:border-box}#rm-mineral-atlas button,#rm-mineral-launch{font:inherit;cursor:pointer}#rm-mineral-atlas a{color:#e6c78b}#rm-mineral-atlas header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:#263d3a}
 #rm-mineral-atlas header strong{font-size:21px;letter-spacing:-.035em}#rm-mineral-atlas header button{background:#354c48;border:1px solid #6b807b;color:#fff;border-radius:7px;width:34px;height:34px;font-size:20px}
 #rm-mineral-atlas nav{display:flex;gap:4px;padding:7px 10px;background:#263d3a}#rm-mineral-atlas nav button{background:transparent;border:0;color:#dae5df;border-radius:6px;padding:6px 8px}#rm-mineral-atlas nav button[aria-pressed=true]{background:#e5bd78;color:#222;font-weight:700}
 #rm-mineral-atlas .ma-filter{padding:8px 10px;display:grid;gap:6px;border-bottom:1px solid #405b56}#rm-mineral-atlas input,#rm-mineral-atlas select{min-width:0;width:100%;color:#eef5f1;background:#122321;border:1px solid #536d67;border-radius:6px;padding:7px;font:inherit}
 #rm-mineral-atlas .ma-grid{display:flex;gap:3px;flex-wrap:wrap}#rm-mineral-atlas .ma-grid button{border:1px solid #526966;border-radius:6px;background:#263c39;color:#fff;padding:3px;min-height:28px}#rm-mineral-atlas .ma-grid button[aria-pressed=true]{outline:2px solid #efce86;outline-offset:1px}
 #rm-mineral-atlas .ma-badge{min-width:25px;height:22px;padding:3px;display:inline-flex;align-items:center;justify-content:center;border-radius:5px;color:#fff;font-size:11px;font-weight:800;flex:none;text-shadow:0 1px 2px #000}
 #rm-mineral-atlas .ma-body{overflow:auto;min-height:0;padding:12px;overscroll-behavior:contain}#rm-mineral-atlas h3{font-size:14px;margin:13px 0 7px;color:#f4e7cd}#rm-mineral-atlas p{margin:0}#rm-mineral-atlas .ma-count{font-size:10px;letter-spacing:.08em;color:#aec2ba;text-transform:uppercase;margin:0 0 8px}
 #rm-mineral-atlas .ma-intro{background:linear-gradient(140deg,#365047,#534334);padding:13px;border-radius:10px;border:1px solid #61796b}#rm-mineral-atlas .ma-intro small{color:#efce86;letter-spacing:.1em}#rm-mineral-atlas .ma-intro strong{display:block;font-size:23px;line-height:1.13;margin:6px 0}#rm-mineral-atlas .ma-intro p{color:#e0e5dd;font-size:12px}
 #rm-mineral-atlas .ma-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin:8px 0}#rm-mineral-atlas .ma-stats div{background:#2b4540;padding:8px 4px;border-radius:7px;text-align:center}#rm-mineral-atlas .ma-stats b{display:block;color:#efce86;font-size:21px}#rm-mineral-atlas .ma-stats small{color:#c1d3ca}
 #rm-mineral-atlas .ma-row{display:block;width:100%;text-align:left;background:transparent;color:inherit;border:0;border-bottom:1px solid #3c5550;border-radius:4px;padding:8px 4px}#rm-mineral-atlas .ma-row:hover{background:#2e4942}#rm-mineral-atlas .ma-top{display:flex;align-items:center;gap:7px}#rm-mineral-atlas .ma-top strong{flex:1;min-width:0;overflow-wrap:anywhere}#rm-mineral-atlas .ma-top b{color:#efce86}#rm-mineral-atlas .ma-row small{color:#b3c9bf;display:block;margin-top:3px;font-size:11px}
 #rm-mineral-atlas .ma-track{height:5px;display:block;background:#354e48;border-radius:4px;margin:6px 0}#rm-mineral-atlas .ma-track i{display:block;height:5px;border-radius:4px}#rm-mineral-atlas .ma-note{color:#b8c9c0;font-size:11px;margin:7px 0}#rm-mineral-atlas :focus-visible{outline:2px solid #efce86;outline-offset:1px}
 #rm-mineral-launch{position:fixed;right:14px;top:76px;border:1px solid #647b70;background:#263d3a;color:#fff;border-radius:9px;padding:9px 13px;box-shadow:0 4px 16px #0004;font-weight:700}
 @media(max-width:740px){#rm-mineral-atlas{top:auto;bottom:12px;right:8px;width:calc(100vw - 16px);max-height:70dvh}#rm-mineral-launch{top:auto;bottom:78px;right:8px}}
 `;document.head.append(s);
 root=el('section');root.id='rm-mineral-atlas';root.setAttribute('aria-label',tr('Critical Minerals atlas','Atlas strategických surovin'));const header=el('header');header.append(el('strong','',tr('Critical Minerals','Strategické suroviny')),btn('×',()=>toggle(false)));header.lastChild.setAttribute('aria-label',tr('Minimize atlas','Minimalizovat atlas'));root.append(header);
 nav=el('nav');for(const [k,en,cz] of [['overview','Overview','Přehled'],['supply','Supply','Produkce'],['sites','Sites','Lokality'],['sources','Sources','Zdroje']]){const b=btn(tr(en,cz),()=>{tab=k;render();});b.dataset.tab=k;nav.append(b);}root.append(nav);
 const filters=el('div','ma-filter');query=el('input');query.type='search';query.placeholder=tr('Search mine, country or material…','Hledat důl, zemi nebo surovinu…');query.setAttribute('aria-label',query.placeholder);query.addEventListener('input',()=>{tab='sites';filter();});kind=el('select');kind.setAttribute('aria-label',tr('Site type','Typ lokality'));for(const [v,en,cz] of [['all','All site types','Všechny typy'],['mine','Extraction sites','Těžební lokality'],['district','Mining districts','Těžební oblasti'],['project','Development projects','Rozvojové projekty'],['deposit','Deposits','Ložiska'],['processing','Processing','Zpracování']]){const o=el('option','',tr(en,cz));o.value=v;kind.append(o);}kind.addEventListener('change',filter);grid=el('div','ma-grid');filters.append(query,kind,grid);root.append(filters);
 body=el('div','ma-body');root.append(body);launch=btn(tr('Mineral Atlas','Atlas surovin')+' ↗',()=>toggle(true));launch.id='rm-mineral-launch';document.body.append(root,launch);
 for(const n of [root,launch])for(const ev of ['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','click','dblclick','wheel','keydown'])n.addEventListener(ev,e=>e.stopPropagation());root.hidden=launch.hidden=true;
}
function sync(){const a=api(),on=!!a?.active();if(!on){if(active){active=false;a?.setPointFilter(null);root.hidden=launch.hidden=true;}return;}if(!active){active=true;toggle(open);a.setPointFilter(matches);render();}const next=a.getData();if(next&&next!==d){d=next;filter();}}
function boot(){mount();sync();for(const ev of ['rmroute','popstate','rm-earth-globe-options','pageshow'])window.addEventListener(ev,sync);document.addEventListener('change',()=>queueMicrotask(sync));setInterval(sync,500);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
