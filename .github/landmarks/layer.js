document.getElementById('earth-thematic-script').addEventListener('load',function(){
 if(window.RMLayers.get('landmarks'))return;
 const artEscape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const regions=new Intl.DisplayNames(['cs'],{type:'region'});
 const countryName=f=>/^cs/i.test(document.documentElement.lang)?regions.of(f.properties.id.toUpperCase()):f.properties.name;
 const covers=new Map();
 const landmarkImage=/^\/data\/landmarks\/[a-f0-9]{24}\.webp$/;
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
 window.rmEarthLandmarks=window.rmRegisterLayer({
  id:'76',key:'landmarks',selectionParam:'landmark',geometry:'polygon',
  name:'Landmarks',nameCs:'Památky',priority:48,
  data:'/data/landmarks/current.geojson',minFeatures:200,validateData:d=>!!d.date,
  background:false,globeMode:'texture',color:()=>'#a9b5b8',
  artwork:f=>covers.get(f.properties.atlas),transformData:loadArtwork('atlas',landmarkImage),
  outline:'rgba(38,42,49,.7)',outlineWidth:1,featureName:countryName,
  popup:f=>{
   const p=f.properties,c=p.credit,cs=/^cs/i.test(document.documentElement.lang);
   const link=(url,label)=>/^https?:\/\//.test(url)?'<a href="'+artEscape(url)+'" target="_blank" rel="noopener noreferrer">'+artEscape(label)+'</a>':artEscape(label);
   const image=landmarkImage.test(p.art)?'<img alt="'+artEscape(p.landmark)+'" src="'+artEscape(p.art)+'" style="display:block;width:100%;aspect-ratio:3/2;object-fit:cover;margin:8px 0">':'';
   const credit=[link(c.source,'Wikimedia Commons'),artEscape(c.author||''),link(c.licenseUrl,c.license||''),cs?'výřez':'cropped'].filter(Boolean).join(' · ');
   const facts='<div class="pop-row"><span>'+(cs?'Stát':'Country')+': '+artEscape(countryName(f))+'</span></div>';
   return {name:p.landmark,desc:'',__rm_facts_html:'<div style="overflow-wrap:anywhere">'+image+facts+'<p><small>'+credit+'</small></p></div>'};
  },
  legend:'note',legendNote:'One selected landmark per country or territory, including natural sites. Select a country for the name and photo credit.',
  legendNoteCs:'Jedna vybraná památka nebo přírodní dominanta pro každou zemi či území. Kliknutím zobrazíte název a zdroj fotografie.',
  credit:'<a href="https://commons.wikimedia.org/" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a>'
 });
},{once:true});
