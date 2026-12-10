const vm=require('node:vm');
const assert=require('node:assert/strict');
const origin=process.env.BASE_URL||'https://www.moremaps.org';
const files={countries:'data/countries.js?v=20261208-countries-en-1',eez:'data/zones.js?v=20261130-eez-wiki-link-1'};
const aliases={name:['name','s_name','title'],area:['area','s_area'],population:['population','s_population'],capital:['capital','s_capital'],description:['desc','s_desc'],flag:['flag','s_flags'],iso2:['code2','s_kod','iso2'],iso3:['code3','s_kod3','iso3'],web:['web','s_web'],web_text:['web_text','s_webt'],eez:['eez','s_eez'],areaeez:['areaeez','s_areaeez']};
function get(p,key){return (aliases[key]||[key]).map(k=>p[k]).find(x=>x!=null&&String(x).trim()!=='');}
function number(x){return Number(String(x??'').replace(/[,\s]/g,''));}
async function load(kind,path){
 const response=await fetch(origin+'/'+path);assert(response.ok,kind+' HTTP '+response.status);
 const source=await response.text(), sandbox={};sandbox.window=sandbox; sandbox.globalThis=sandbox;
 const context=vm.createContext(sandbox,{codeGeneration:{strings:false,wasm:false}});
 vm.runInContext(source,context,{timeout:15000});
 const data=vm.runInContext(kind==='countries'?'typeof json_countries!=="undefined"?json_countries:null':'typeof json_eez!=="undefined"?json_eez:null',context);
 assert(data&&Array.isArray(data.features)&&data.features.length>100,kind+' missing feature collection');
 return data.features.map(f=>f.properties||{});
}
(async()=>{
 const [countries,eez]=await Promise.all(Object.entries(files).map(([k,p])=>load(k,p)));
 const byCode=new Map(countries.filter(p=>get(p,'iso2')).map(p=>[String(get(p,'iso2')).toUpperCase(),p]));
 const byZone=new Map(eez.filter(p=>get(p,'iso2')&&!/^(overlapping claim|joint regime)/i.test(get(p,'name')||'')).map(p=>[String(get(p,'iso2')).toUpperCase(),p]));
 const brief=p=>p&&({name:get(p,'name'),code:get(p,'iso2'),id:p.id,area:get(p,'area'),population:get(p,'population'),capital:get(p,'capital'),hide:p.hideAreaPopulation,keys:Object.keys(p)});
 console.log('HIDDEN FACTS '+JSON.stringify(countries.filter(p=>p.hideAreaPopulation).map(p=>({country:brief(p),eez:brief(byZone.get(String(get(p,'iso2')).toUpperCase()))}))));
 console.log('FACT MISMATCHES '+JSON.stringify(countries.map(p=>({country:p,eez:byZone.get(String(get(p,'iso2')).toUpperCase())})).filter(({country:c,eez:e})=>e&&['area','population'].some(k=>get(c,k)!=null&&get(e,k)!=null&&number(get(c,k))!==number(get(e,k)))).map(({country:c,eez:e})=>({country:brief(c),eez:brief(e)}))));
 for(const [kind,rows] of [['countries',countries],['eez',eez]]){
  const issues=[],examples=[];let exceptions=0;
  for(const p of rows){
   const name=String(get(p,'name')||p.id||'?'),special=!!p.hideAreaPopulation||/^(overlapping claim|joint regime)/i.test(name);
   if(special){exceptions++;examples.push({name,reason:p.hideAreaPopulation?'hideAreaPopulation':'joint/overlap'});continue;}
   const missing=['name','description','capital','flag','iso2','web'].filter(k=>!get(p,k));
   for(const k of ['area','population'])if(get(p,k)==null||!Number.isFinite(number(get(p,k)))||number(get(p,k))<0||(k==='area'&&number(get(p,k))===0))missing.push(k);
   if(kind==='eez'&&!get(p,'eez')&&!get(p,'areaeez'))missing.push('eez/areaeez');
   if(missing.length){const match=byCode.get(String(get(p,'iso2')||'').toUpperCase());issues.push({name,id:p.id,code:get(p,'iso2'),missing,matchedCountry:match&&{name:get(match,'name'),area:get(match,'area'),population:get(match,'population'),capital:get(match,'capital')}});}
  }
  console.log(kind+' total='+rows.length+' exceptions='+exceptions+' issues='+issues.length);
  console.log(JSON.stringify({kind,issues,exceptions:examples}));
 }
})().catch(error=>{console.error(error);process.exitCode=1;});
