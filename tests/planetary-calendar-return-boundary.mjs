import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},timezoneId:'America/Denver'});
  for(const [url,file] of [
   ['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],
   ['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],
   ['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']
  ])await context.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.clock.setFixedTime(new Date('2027-01-01T19:00:00Z'));
  // Synthetic date and position at +30 seconds to exercise the reference precision guard.
  await page.addInitScript(()=>{
   const placements={Saturn:{name:'Saturn',longitude:285.6574070665357}};
   localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([
    {id:'dated',name:'Dated fixture',pinned:true,placements,calcProfile:{dateTime:'1990-01-01T05:00',timeZone:'America/Denver',timePrecision:'minute'}},
    {id:'date-only',name:'Date only fixture',pinned:true,placements,calcProfile:{dateTime:'1990-01-01',timeZone:'America/Denver',timeUnknown:true}},
    {id:'undated',name:'Undated fixture',pinned:true,placements}
   ]));
   localStorage.setItem('relphiDrawingBoardSkyConnectorV1',JSON.stringify({enabled:true,source:'saved',savedSkyId:'dated',skyIds:['dated','date-only','undated']}));
  });
  await page.goto('http://127.0.0.1:4173/planetary-calendar.html',{waitUntil:'domcontentloaded'});
  await page.locator('#calendarExploreView [data-explore="return"][data-body="Saturn"]').click();
  const toggle=page.locator('#celestialIncludeEarlier'),status=page.locator('#celestialStatus'),results=page.locator('#celestialResults');
  assert.equal(await toggle.isChecked(),false);
  const style=await toggle.evaluate(el=>{const s=getComputedStyle(el);return [s.width,s.height,s.accentColor]});
  assert.deepEqual(style,['16px','16px','rgb(78, 89, 85)']);
  const ready=async marker=>page.waitForFunction(m=>{const s=document.querySelector('#celestialStatus').textContent;return /^\d+ events? ·/.test(s)&&s.includes(m)&&document.querySelector('#eventStop').hidden;},marker,{timeout:120000});
  const dates=()=>results.locator('time').evaluateAll(xs=>xs.map(x=>Date.parse(x.dateTime)));
  const reference=Date.parse('1990-01-01T12:00:00Z');
  await page.locator('#celestialDirection').selectOption('last');
  await ready('After reference sky');
  let rows=await dates();
  assert.ok(rows.length>0&&rows.length<5);
  assert.ok(rows.every(t=>t>reference+60000));
  assert.doesNotMatch(await results.innerText(),/prior occurrence/);
  await toggle.check();
  await ready('Earlier occurrences included');
  rows=await dates();
  assert.equal(rows.length,5);
  assert.ok(rows.some(t=>t<reference-60000));
  assert.ok(rows.every(t=>Math.abs(t-reference)>60000));
  assert.match(await results.innerText(),/Saturn prior occurrence/);
  await toggle.uncheck();
  await ready('After reference sky');
  assert.ok((await dates()).every(t=>t>reference+60000));
  // Explicit range before the reference should be empty without walking every preceding year.
  await page.locator('#celestialDirection').selectOption('range');
  await page.locator('#celestialYear').fill('1955');
  await page.locator('#celestialYear').dispatchEvent('change');
  await page.locator('#celestialEndYear').fill('1989');
  await page.locator('#celestialEndYear').dispatchEvent('change');
  await ready('After reference sky');
  assert.match(await status.innerText(),/^0 events · 1955 → 1989/);
  await toggle.check();
  await ready('Earlier occurrences included');
  assert.ok((await dates()).length>0);
  assert.ok((await dates()).every(t=>t<reference));
  // Test the same local day as a date-only reference: exclude throughout the local day.
  await page.locator('#celestialReference').selectOption('date-only');
  await page.locator('#celestialDirection').selectOption('year');
  await page.locator('#celestialYear').fill('1990');
  await page.locator('#celestialYear').dispatchEvent('change');
  await ready('reference day excluded');
  const start=Date.parse('1990-01-01T07:00:00Z'),end=Date.parse('1990-01-02T07:00:00Z');
  assert.ok((await dates()).every(t=>t<start||t>=end));
  await page.locator('#celestialReference').selectOption('undated');
  await ready('longitude matches only');
  assert.equal(await toggle.isDisabled(),true);
  assert.match(await results.innerText(),/Saturn longitude match/);
  await page.locator('#celestialMode').selectOption('lunation');
  assert.equal(await toggle.isVisible(),false);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS default return cutoff, historical opt-in, original exclusion, date-only and undated references',width);
  await context.close();
 }
}finally{await browser.close()}
