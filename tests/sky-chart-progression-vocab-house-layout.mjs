import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const a={name:'Natal fixture',calcProfile:{instant:'1990-10-08T12:00:00Z',dateTime:'1990-10-08T12:00',latitude:40,longitude:170,location:'Birthplace',timeZone:'UTC',houseSystem:'porphyry'},houseCusps:[165,195,225,255,285,315,345,15,45,75,105,135],placements:Object.fromEntries(Object.entries({Ascendant:165,Midheaven:70,Sun:196,Moon:118,Mercury:185,Venus:170,Mars:169,Jupiter:307,Saturn:235}).map(([name,longitude])=>[name,{name,longitude}]))};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
for(const width of [1440,1280,1024,390,320]){
 const mobile=width<600, page=await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile});
 page.setDefaultTimeout(20000);
 await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
 await page.addInitScript(({a,mobile})=>{
   sessionStorage.setItem('relphiSkyChartLastModeV1','single');
   sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));
   const stale={...a,name:'Stale legacy sky',placements:{...a.placements,Sun:{name:'Sun',longitude:12}}};
   localStorage.setItem('relphiSkyChartA',JSON.stringify(stale));
   if(mobile)localStorage.setItem('relphiSkyChartB',JSON.stringify(stale));
   localStorage.setItem('relphiSkyTabMigrationV1','done');
 },{a,mobile});
 await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]');
 const act=l=>mobile?l.tap():l.click();
 const menu=page.locator('[data-compare-invitation]');
 await act(menu.locator('summary'));
 await act(menu.locator('[data-method="progression"]'));
 await menu.locator('input').fill('2020-10-08');
 await act(menu.locator('[type=submit]'));
 await page.locator('#skyFoundationWheelMount svg[data-outer-sky="B"]').waitFor();
 const b=page.locator('#skyFoundationB');
 if(!await b.locator('[data-sky-vocab-view-button="vocab"]').isVisible())await act(b.locator('[data-sky-drawer-tab="placements"]'));
 await act(b.locator('[data-sky-vocab-view-button="vocab"]'));
 const token=b.locator('[data-vocab-kind="placement"][data-vocab-id="sun"][data-vocab-longitude]').first();
 await token.waitFor({state:'attached'});
 const current=await page.evaluate(()=>JSON.parse(sessionStorage.relphiSkyChartB).placements.Sun.longitude);
 assert.ok(Math.abs(Number(await token.getAttribute('data-vocab-longitude'))-current)<1e-6,'Vocab must read the actual computed progression, not the absent/stale legacy sky.');
 assert.notEqual(current,12);
 assert.equal(await b.locator('[data-sky-vocab-view-button="vocab"]').getAttribute('aria-selected'),'true');
 assert.equal(await b.locator('[data-sky-vocab-panel="B"]').evaluate(n=>n.hidden),false);
 await act(b.locator('[data-sky-drawer-tab="card-hits"]'));
 await act(b.locator('[data-card-hits-view="houses"]'));
 await b.locator('.sky-card-house-toggle').first().waitFor();
 const rows=await b.locator('.sky-card-house-toggle').evaluateAll(nodes=>nodes.map(n=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,w:r.width}};
  const range=n.querySelector('.sky-card-house-toggle-range'),count=n.querySelector('.sky-card-house-hit-count');
  return {row:rect(n),clip:rect(n.parentElement),range:rect(range),last:rect(range.lastElementChild),count:rect(count),grid:getComputedStyle(n).gridTemplateColumns,box:getComputedStyle(n).boxSizing};
 }));
 assert.equal(rows.length,12);
 for(const row of rows){
   assert.ok(row.count.r<=row.clip.r-3, `Tally must have right padding at ${width}: ${JSON.stringify(row)}`);
   assert.ok(row.last.r<=row.count.l, `Range must not overlap tally at ${width}: ${JSON.stringify(row)}`);
   assert.ok(row.count.w>=30,'Tally must reserve room for all 15 strokes.');
 }
 assert.ok(rows.every(r=>Math.abs(r.count.r-rows[0].count.r)<1),'Tally column must stay aligned.');
 console.log('PASS',width,'progressed Sun',current,'house rows',rows.length,'right inset',rows[0].clip.r-rows[0].count.r);
 await page.close();
}
}finally{await browser.close()}
