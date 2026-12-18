document.getElementById('earth-thematic-script').addEventListener('load',function(){
 if(window.RMLayers.get('national-plants'))return;
 const artEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const regions=new Intl.DisplayNames(['cs'],{type:'region'});
 const countryName=f=>/^cs/i.test(document.documentElement.lang)?regions.of(f.properties.id.toUpperCase()):f.properties.name;
 const kinds={
  tree:['National tree','Národní strom'],flower:['National flower','Národní květina'],
  reported:['Reported floral symbol','Uváděný květinový symbol'],symbol:['Cultural symbol','Kulturní symbol'],
  arms:['Plant on the national emblem','Rostlina ve státním znaku'],flag:['Plant on the flag','Rostlina na vlajce'],
  historic:['Plant on a former flag','Rostlina na dřívější vlajce']
 };
 const covers=new Map();
 const plantImage=/^\/data\/national-plants\/[a-f0-9]{24}\.webp$/;
 function loadArtwork(field,allowed){return async d=>{
   const urls=[...new Set(d.features.map(f=>f.properties[field]))];
   await Promise.all(urls.map(async url=>{
    if(!url||!allowed.test(url))return;
    const image=new Image();image.crossOrigin='anonymous';image.referrerPolicy='no-referrer';
    const timeout=setTimeout(()=>image.removeAttribute('src'),8000);
    try{image.src=url;await image.decode();covers.set(url,image);}
    catch{ /* Keep the country selectable even when artwork is unavailable. */ }
    finally{clearTimeout(timeout);}
   }));
   return d;
  };}
 window.rmEarthNationalPlants=window.rmRegisterLayer({
  id:'77',key:'national-plants',selectionParam:'plant',geometry:'polygon',
  name:'National Plants',nameCs:'Národní rostliny',priority:49,
  data:'/data/national-plants/current.geojson',minFeatures:200,validateData:d=>!!d.date,
  background:false,globeMode:'texture',color:()=>'#a9b5b8',
  artwork:f=>covers.get(f.properties.atlas),transformData:loadArtwork('atlas',plantImage),
  outline:'rgba(38,42,49,.7)',outlineWidth:1,featureName:countryName,
  popup:f=>{
   const p=f.properties,c=p.credit,cs=/^cs/i.test(document.documentElement.lang);
   const link=(url,label)=>/^https?:\/\//.test(url)?'<a href="'+artEscape(url)+'" target="_blank" rel="noopener noreferrer">'+artEscape(label)+'</a>':artEscape(label);
   const image=plantImage.test(p.art)?'<img alt="'+artEscape(p.plant)+'" src="'+artEscape(p.art)+'" style="display:block;width:100%;aspect-ratio:3/2;object-fit:cover;margin:8px 0">':'';
   const credit=[link(c.source,'Wikimedia Commons'),artEscape(c.author||''),link(c.licenseUrl,c.license||''),cs?'výřez':'cropped'].filter(Boolean).join(' · ');
   const rows=[[cs?'Stát':'Country',countryName(f)],[cs?'Typ symbolu':'Type',kinds[p.kind][cs?1:0]],[cs?'Botanický název':'Botanical name',p.taxon]];
   const facts=rows.map(([k,v])=>'<div class="pop-row"><span>'+artEscape(k)+': '+artEscape(v)+'</span></div>').join('')+'<p>'+link(p.source,cs?'Zdroj údaje':'Data source')+'</p>';
   return {name:p.plant,desc:'',__rm_facts_html:'<div style="overflow-wrap:anywhere">'+image+facts+'<p><small>'+credit+'</small></p></div>'};
  },
  legend:'note',legendNote:'One plant per country or territory. Includes unofficial, cultural and historical symbols. Photos can illustrate a genus or family.',
  legendNoteCs:'Jedna rostlina pro každou zemi či území. Zahrnuje i neoficiální, kulturní a historické symboly. Fotografie mohou zastupovat celý rod nebo čeleď.',
  credit:'<a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>'
 });
},{once:true});
