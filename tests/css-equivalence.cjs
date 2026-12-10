const fs=require('node:fs');
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
(async()=>{
 const before=fs.readFileSync(process.argv[2],'utf8'),after=fs.readFileSync(process.argv[3],'utf8');
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage();
 const result=await page.evaluate(({before,after})=>{
   function split(s){let out=[],start=0,quote='',depth=0,brackets=0;for(let i=0;i<s.length;i++){let c=s[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='\\'){i++;continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='(')depth++;else if(c===')')depth--;else if(c==='[')brackets++;else if(c===']')brackets--;else if(c===','&&!depth&&!brackets){out.push(s.slice(start,i).trim());start=i+1;}}out.push(s.slice(start).trim());return out;}
   const canonical=new Map();
   function canon(s){if(canonical.has(s))return canonical.get(s);const sheet=new CSSStyleSheet();sheet.replaceSync(s+'{}');if(sheet.cssRules.length!==1)throw Error('Invalid expanded selector: '+s);const result=sheet.cssRules[0].selectorText;canonical.set(s,result);return result;}
   function flat(css){const sheet=new CSSStyleSheet();sheet.replaceSync(css);let out=[],nested=0;
    function walk(rules,parents,conditions){for(const rule of rules){
      if(rule instanceof CSSStyleRule){
        const selectors=split(rule.selectorText).flatMap(s=>parents?parents.map(p=>s.replace(/&/g,()=>p)):[s]);
        if(rule.style.length){out.push([conditions,selectors.map(canon).join(','),rule.style.cssText]);}
        if(rule.cssRules&&rule.cssRules.length){nested++;walk(rule.cssRules,selectors,conditions);}
      }else if(rule instanceof CSSMediaRule||rule instanceof CSSSupportsRule||rule.constructor.name==='CSSLayerBlockRule'){
        const context=rule.cssText.slice(0,rule.cssText.indexOf('{')).trim();walk(rule.cssRules,parents,conditions.concat(context));
      }else{out.push([conditions,'@',rule.cssText]);}
    }}
    walk(sheet.cssRules,null,[]);return {out,nested};}
   const a=flat(before),b=flat(after);let mismatch=-1;
   for(let i=0;i<Math.max(a.out.length,b.out.length);i++){if(JSON.stringify(a.out[i])!==JSON.stringify(b.out[i])){mismatch=i;break;}}
   return {beforeRules:a.out.length,afterRules:b.out.length,nestedGroups:b.nested,mismatch,oldRule:mismatch<0?null:a.out[mismatch],newRule:mismatch<0?null:b.out[mismatch]};
 },{before,after});
 console.log(JSON.stringify(result,null,2));
 assert.equal(result.mismatch,-1,'Expanded CSS rules must match exactly, including order and declarations');
 assert.ok(result.nestedGroups>50);
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
