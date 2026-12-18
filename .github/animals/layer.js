document.getElementById('earth-thematic-script').addEventListener('load',function(){
 if(window.RMLayers.get('national-animals'))return;
 const artEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const regions=new Intl.DisplayNames(['cs'],{type:'region'});
 const countryName=f=>/^cs/i.test(document.documentElement.lang)?regions.of(f.properties.id.toUpperCase()):f.properties.name;
 const animalRoles={
  n:{name:'National animal',nameCs:'Národní zvíře'},
  b:{name:'National bird',nameCs:'Národní pták'},
  f:{name:'National fish',nameCs:'Národní ryba'},
  h:{name:'Heraldic or mythical animal',nameCs:'Heraldické či bájné zvíře'},
  s:{name:'Other animal symbol',nameCs:'Jiný zvířecí symbol'}
 };
 const animalSource='https://en.wikipedia.org/wiki/List_of_national_animals';
 const covers=new Map();
 const animalImage=/^\/data\/national-animals\/[a-f0-9]{24}\.webp$/;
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
 window.rmEarthNationalAnimals=window.rmRegisterLayer({
  id:'75',key:'national-animals',selectionParam:'animal',geometry:'polygon',
  name:'National Animals',nameCs:'Národní zvířata',priority:47,
  data:'/data/national-animals/current.geojson',minFeatures:165,validateData:d=>!!d.date,
  background:false,globeMode:'texture',color:()=>'#dedfd8',
  artwork:f=>covers.get(f.properties.atlas),
  transformData:loadArtwork('atlas',animalImage),
  outline:'rgba(38,42,49,.7)',outlineWidth:1,
  featureName:countryName,
  popup:f=>{
   const p=f.properties,cs=/^cs/i.test(document.documentElement.lang);
   const name=cs&&p.animalCs?p.animalCs:p.animal,role=animalRoles[p.role];
   const rows=[[cs?'Stát':'Country',countryName(f)],[cs?'Typ symbolu':'Type',cs?role.nameCs:role.name]];
   if(p.scientific)rows.push([cs?'Vědecký název':'Scientific name',p.scientific]);
   const facts=rows.map(([key,value])=>'<div class="pop-row"><span>'+artEscape(key)+': '+artEscape(value)+'</span></div>').join('');
   const media=/^[a-f0-9]\/[a-f0-9]{2}\/[A-Za-z0-9%_.,()'-]+$/.test(p.image)?p.image:null;
   const file=media?.split('/').pop();
   const image=animalImage.test(p.art)?'<img alt="'+artEscape(name)+'" src="'+artEscape(p.art)+'" style="display:block;width:100%;aspect-ratio:3/2;object-fit:cover;margin:8px 0">':'';
   const reference={wpr:'https://worldpopulationreview.com/country-rankings/national-animals',sz:'https://gov.sz/index.php/national-symbols'}[p.source]||animalSource;
   const source='<a href="'+reference+'" target="_blank" rel="noopener noreferrer">'+(cs?'Zdroj údajů':'Data source')+'</a>';
   const photoCredit=media?' · <a href="https://commons.wikimedia.org/wiki/File:'+artEscape(file)+'" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>':'';
   return {name,desc:'',__rm_facts_html:'<div style="overflow-wrap:anywhere">'+image+facts+'<p>'+source+photoCredit+'</p></div>'};
  },
  legend:'note',
  legendNote:'One documented animal symbol per country, including national birds and heraldic animals.',
  legendNoteCs:'Jeden doložený zvířecí symbol na zemi, včetně národních ptáků a heraldických zvířat.',
  credit:'<a href="'+animalSource+'" target="_blank" rel="noopener noreferrer">Wikipedia contributors · CC BY-SA 4.0</a>'
 });
},{once:true});
