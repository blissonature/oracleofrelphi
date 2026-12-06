import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const url='http://127.0.0.1:4173/astrology-foundations.html';
try{
 for(const viewport of [{width:1280,height:900},{width:1366,height:768},{width:390,height:844}]){
  const mobile=viewport.width<600;
  const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:'node_modules/suncalc/suncalc.js',contentType:'application/javascript'}));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const act=async l=>mobile?l.tap():l.click();
  await act(page.locator('[data-kind="systems"]'));
  const results=page.locator('#houseSystemResults'),rows=results.locator('.hs-span-table tbody tr');
  const latitude=page.locator('#houseTeachLatitude'),sidereal=page.locator('#houseTeachSidereal');
  await rows.first().waitFor({state:'visible'});
  assert.equal(await page.locator('script[src*="relphi-house-systems.js"]').count(),1);
  assert.equal(await results.locator('[data-system]').count(),8);
  const getAngles=()=>results.locator('.hs-angle-list span').allTextContents();
  const assertLayout=async(name)=>{const geometry=await page.evaluate(()=>{const selectors=['.house-engine-panel','.house-system-buttons','.house-system-stage','.house-system-data','.house-system-sidebar'];return {viewport:innerHeight,scrollWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,rects:selectors.map(s=>document.querySelector(s).getBoundingClientRect().toJSON())}});assert.ok(geometry.scrollWidth<=geometry.viewportWidth+1,'No horizontal page overflow');if(!mobile){const bottom=Math.max(...geometry.rects.map(r=>r.bottom));console.log('Layout',viewport.width,viewport.height,name,Math.round(bottom),JSON.stringify(geometry.rects.map(r=>[Math.round(r.top),Math.round(r.bottom),Math.round(r.width)])));assert.ok(bottom<=viewport.height+1,'All house-system panels above fold: '+bottom+' > '+viewport.height);assert.ok(Math.abs(geometry.rects[2].top-geometry.rects[3].top)<2&&Math.abs(geometry.rects[3].top-geometry.rects[4].top)<2,'Wheel, table and explanations share a row')}else{assert.ok(geometry.rects.every(r=>r.left>=-1&&r.right<=geometry.viewportWidth+1),'Mobile panels fit viewport')}};
  const initial=await getAngles();
  await act(page.locator('[data-house-example="split"]'));
  for(const name of ['Whole Sign','Equal House','Porphyry','Placidus','Regiomontanus','Campanus','Alcabitius','Koch']){
   await act(results.locator('[data-system="'+name+'"]'));
   assert.equal(await rows.count(),12,name);
   const actual=await rows.locator('td:nth-child(2)').allTextContents();
   const expected=await page.evaluate(name=>{
    const latitude=Number(document.querySelector('#houseTeachLatitude').value),siderealDegrees=Number(document.querySelector('#houseTeachSidereal').value),obliquityDegrees=23.4367;
    const input={latitude,siderealDegrees,obliquityDegrees};
    const model=RelphiHouseSystems.calculateCusps({...input,...RelphiHouseSystems.anglesFromSidereal(input),system:name});
    const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
    return model.cusps.map(v=>{const m=Math.round(v*60)%21600,n=m/60;return signs[Math.floor(n/30)]+' '+Math.floor(n%30)+'°'+String(m%60).padStart(2,'0')+'′'});
   },name);
   assert.deepEqual(actual,expected,name+' table must use actual shared calculation');
   assert.equal(await results.locator('svg .hs-cusp-line').count(),12);
   assert.equal(await results.locator('.hs-width-bar').count(),12);
   await page.evaluate(()=>scrollTo(0,0));await assertLayout(name);
   assert.ok((await results.locator('svg').first().boundingBox()).width<=viewport.width+1);
   if(name!=='Whole Sign'){
    const overlay=results.locator('[data-house-overlay]');
    await overlay.uncheck();assert.equal(await results.locator('.hs-house-overlay').count(),0);
    await overlay.check();assert.equal(await results.locator('.hs-house-overlay').count(),12);
   }
  }
  assert.deepEqual(await getAngles(),initial,'Switching methods must preserve the same sky');
  await latitude.fill('-40');const changed=await getAngles();
  assert.notEqual(changed[0],initial[0]);assert.equal(changed[2],initial[2],'MC must not vary with latitude');
  await sidereal.fill('45');assert.notEqual((await getAngles())[2],changed[2],'MC must vary with sidereal angle');
  await act(page.locator('[data-house-example="mc9"]'));
  assert.match(await results.locator('.hs-angle-list').innerText(),/MC.*Aries 0°00′/s);
  assert.match(await rows.nth(8).innerText(),/Aries 0°00′/);
  await act(page.locator('[data-kind="houses"]'));await act(page.locator('[data-kind="systems"]'));await rows.first().waitFor();
  assert.deepEqual(errors,[]);console.log('PASS Foundations: all eight systems, exact cusp table, overlay, latitude and sidereal geometry, tabs, '+viewport.width);
  await context.close();
 }
}finally{await browser.close()}
