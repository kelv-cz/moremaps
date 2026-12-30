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
  let b=data&&Buffer.from(data,'base64');
  if(!b){
   // Some SVG files cannot be read back from a canvas. Take their picture instead.
   const shot=await browser.newPage({viewport:{width:600,height:600}});
   try{
    await shot.goto('https://www.moremaps.org/robots.txt');
    await shot.evaluate(code=>new Promise((done,fail)=>{document.documentElement.innerHTML='<body style="margin:0;background:none"><img style="max-width:512px;max-height:512px;width:auto;height:512px;object-fit:contain"></body>';const i=document.querySelector('img');i.onload=done;i.onerror=()=>fail(Error('image'));i.src='/markers/coats/'+code+'.svg';}),code);
    const png=await shot.locator('img').screenshot({omitBackground:true});
    b=Buffer.from(await page.evaluate(async s=>{const i=new Image();i.src='data:image/png;base64,'+s;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;c.getContext('2d').drawImage(i,0,0);return c.toDataURL('image/webp',.86).split(',')[1];},png.toString('base64')),'base64');
   }catch(e){failed.push(code+' '+String(e).slice(0,120));}
   await shot.close();if(!b)continue;
  }
bytes+=b.length;fs.writeFileSync(out+'/'+code+'.webp',b);
 }
 console.log(codes.length,'coats',Math.round(bytes/1024),'kB failed',failed.join());await browser.close();
})();
