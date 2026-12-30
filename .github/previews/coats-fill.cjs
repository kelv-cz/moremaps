// Pictures for Coats of Arms · Fill: every /markers/coats/*.svg as WebP, 512 px at most.
// node coats-fill.cjs OUT    Run it again after coats of arms change, see build-coats-fill.yml.
const fs=require('fs'),{chromium}=require('playwright');
(async()=>{
 const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch(),page=await browser.newPage();
 await page.goto('https://www.moremaps.org/earth?lat=20&lng=10&z=3&v=6-36');
 await page.waitForFunction(()=>typeof json_coats!=='undefined'&&json_coats?.features?.length>200,null,{timeout:90000});
 const codes=await page.evaluate(()=>[...new Set(json_coats.features.map(f=>String(f.properties.s_coats||'').toLowerCase()).filter(c=>/^[a-z0-9_-]+$/.test(c)))]);
 await page.goto('https://www.moremaps.org/robots.txt');
 let bytes=0;const failed=[];
 for(const code of codes){
  const data=await page.evaluate(async code=>{
   const load=src=>new Promise(done=>{const i=new Image();i.onload=()=>done(i);i.onerror=()=>done(null);i.src=src;});
   const png=await load('/markers/coats/'+code+'.png'),image=await load('/markers/coats/'+code+'.svg')||png;if(!image)return null;
   const like=png||image,w=like.naturalWidth,h=like.naturalHeight,k=512/Math.max(w,h),c=document.createElement('canvas');
   c.width=Math.round(w*k);c.height=Math.round(h*k);const x=c.getContext('2d');x.imageSmoothingQuality='high';x.drawImage(image,0,0,c.width,c.height);
   return c.toDataURL('image/webp',.86).split(',')[1];
  },code).catch(e=>null);
  if(!data){failed.push(code);continue;}
  const b=Buffer.from(data,'base64');bytes+=b.length;fs.writeFileSync(out+'/'+code+'.webp',b);
 }
 console.log(codes.length,'coats',Math.round(bytes/1024),'kB failed',failed.join());await browser.close();
})();
