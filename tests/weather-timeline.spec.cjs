const { test, expect } = require('@playwright/test');
const base = process.env.BASE_URL || 'https://www.moremaps.org';
const version = '20261210-cloud-cache-1';
const H = 3600000;
test('live GFS weather: 2D and 3D, desktop and narrow, history and forecast', async ({page},info) => {
  test.setTimeout(900000);
  const logs=[],errors=[];
  page.on('console',m=>{if(/Moremaps (GFS|weather)/.test(m.text()))logs.push(m.text())});
  page.on('pageerror',e=>errors.push(e.message));
  const frame=()=>page.evaluate(()=>{
    const w=window.rmEarthWeather, f=w?.getFrame(), c=f?.cloud, r=f?.rain;
    if(!f||!f.wind||!c||!r)return null;
    const hash=arr=>{let h=2166136261;for(let i=0;i<arr.length;i+=7)h=Math.imul(h^arr[i],16777619);return h>>>0;};
    return {time:f.time,clock:+w.getDate(),wind:hash(f.wind),cloud:hash(c.getContext('2d').getImageData(0,0,c.width,c.height).data),rain:hash(r.getContext('2d').getImageData(0,0,r.width,r.height).data),attribution:document.querySelector('.mm-control-attribution')?.textContent||'',sun:window.rmEarthSolarDirection?.()};
  });
  const button=page.locator('.rm-lighting-icon-day');
  const panel=page.locator('.rm-weather-timeline');
  async function ready(){await expect.poll(async()=>page.evaluate(()=>!!window.rmEarthWeather&&!!window.rmEarthWind&&!!window.rmEarthNightDayPlayback),{timeout:30000}).toBe(true);}
  async function loaded(){await expect.poll(async()=>!!await frame(),{timeout:85000}).toBe(true);return frame();}
  async function setTime(i){await panel.locator('[data-slider]').evaluate((e,i)=>{e.value=String(i);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},i);}
  async function verifyPanel(){await expect(panel).toBeVisible();const p=await panel.boundingBox(),dock=await page.locator('.rm-lighting-icon-group').boundingBox();expect(p.width).toBeLessThan(180);expect(Math.abs(p.x-(dock.x+dock.width))).toBeLessThan(20);expect(p.y).toBeGreaterThanOrEqual(0);}
  try{
    await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes(version)}catch{return false}},{timeout:120000,intervals:[3000]}).toBe(true);
    await page.setViewportSize({width:1440,height:900});
    await expect.poll(async()=>{try{const r=await page.request.get('https://raw.githubusercontent.com/kelv-cz/moremaps/moremaps-weather-cloud-cache/manifest.json',{headers:{'Cache-Control':'no-cache'}});if(!r.ok())return false;const m=await r.json();return m.frames.length>=65&&Date.now()-Date.parse(m.anchor)<12*H;}catch{return false;}},{timeout:420000,intervals:[5000]}).toBe(true);
    await page.goto(base+'/earth?z=4&lat=48&lng=14&v=33-37-38-40-52-54',{waitUntil:'domcontentloaded'});
    await ready();await expect(page.locator('.rm-lighting-icon-weather')).toHaveCount(0);await expect(button).toBeVisible();await button.click();await verifyPanel();
    const now=await loaded();expect(now.clock).toBe(now.time);await info.attach('weather-2d-desktop',{body:await page.screenshot(),contentType:'image/png'});
    await setTime(0);await expect.poll(async()=>(await frame())?.time,{timeout:85000}).toBe(now.time-24*H);
    const past=await frame();for(const k of ['wind','cloud','rain'])expect(past[k]).not.toBe(now[k]);
    await setTime(64);await expect.poll(async()=>(await frame())?.time,{timeout:85000}).toBe(now.time+168*H);
    const future=await frame();for(const k of ['wind','cloud','rain'])expect(future[k]).not.toBe(now[k]);expect(future.sun).not.toEqual(now.sun);
    // Test actual playback from a cached frame, then stop.
    await setTime(8);await expect.poll(async()=>(await frame())?.time).toBe(now.time);
    await panel.locator('[data-play]').click();await expect.poll(async()=>(await frame())?.time,{timeout:85000}).toBe(now.time+3*H);
    await panel.locator('[data-play]').click();
    // Projection and viewport transitions must not discard the shared weather date.
    const toggle=page.locator('#map .rm-projection-docked button[aria-label="3D View"]:visible').last();
    await toggle.click();await expect.poll(async()=>page.evaluate(()=>window.rmEarthGlobeOptions.isGlobe()),{timeout:30000}).toBe(true);
    await verifyPanel();expect((await frame()).time).toBe(now.time+3*H);await info.attach('weather-3d-desktop',{body:await page.screenshot(),contentType:'image/png'});
    await page.setViewportSize({width:390,height:844});await verifyPanel();expect((await frame()).time).toBe(now.time+3*H);await info.attach('weather-3d-mobile',{body:await page.screenshot(),contentType:'image/png'});
    await toggle.click();await expect.poll(async()=>page.evaluate(()=>!window.rmEarthGlobeOptions.isGlobe()),{timeout:30000}).toBe(true);
    await verifyPanel();expect((await frame()).time).toBe(now.time+3*H);
    await info.attach('weather-2d-mobile',{body:await page.screenshot(),contentType:'image/png'});await panel.locator('[data-close]').click();await expect(panel).toBeHidden();expect(await frame()).toBeNull();
    expect(errors).toEqual([]);
  } finally {console.log('Weather diagnostics',JSON.stringify({errors,logs}));await info.attach('weather-errors',{body:JSON.stringify({errors,logs},null,2),contentType:'application/json'});}
});

test('shared time button preserves Night-only playback',async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await expect.poll(async()=>{try{return (await (await page.request.get(base+'/earth',{headers:{'Cache-Control':'no-cache'}})).text()).includes(version)}catch{return false}},{timeout:120000}).toBe(true);
  await page.goto(base+'/earth?v=33-37-40',{waitUntil:'domcontentloaded'});
  const time=page.locator('.rm-lighting-icon-day');
  await expect(time).toBeVisible({timeout:30000});
  await expect(page.locator('.rm-lighting-icon-weather')).toHaveCount(0);
  await time.click();
  await expect(page.locator('button[data-period="current"]')).toBeVisible();
  await expect(page.locator('button[data-period="interval"]')).toBeVisible();
});