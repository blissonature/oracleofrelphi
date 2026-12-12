import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390});
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.addInitScript(()=>{for(const storage of [localStorage,sessionStorage]){storage.setItem('relphiSkyChartLastModeV1','learn');storage.removeItem('relphiSkyChartA');storage.removeItem('relphiSkyChartB')}});
  await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
  const core=page.locator('#skyFoundationLearnCore'),act=async locator=>width===390?locator.tap():locator.click();
  await act(core.locator('[data-core-tab="rulers"]'));
  const list=core.locator('.sky-core-ruler-list');
  await list.waitFor();
  assert.equal(await list.locator('.sky-core-ruler-jurisdiction').count(),12);
  assert.equal(await list.locator('img').count(),0);
  for(const [ruler,signs] of [['Mercury',['Gemini','Virgo']],['Moon',['Cancer']],['Venus',['Taurus','Libra']],['Jupiter',['Sagittarius','Pisces']],['Saturn',['Capricorn','Aquarius']]]){
   const row=list.locator('[data-core-ruler="'+ruler+'"]');
   await act(row);
   await row.locator('.sky-core-ruler-major img').waitFor();
   assert.equal(await row.getAttribute('aria-expanded'),'true');
   assert.equal(await list.locator('.sky-core-ruler-expanded').count(),1);
   assert.equal(await list.locator('.sky-core-ruler-jurisdiction').count(),12);
   assert.equal(await list.locator('.relphi-house-medallion').count(),12);
   assert.equal(await row.locator('.sky-core-ruler-title').count(),1);
   assert.deepEqual((await row.locator('.sky-core-ruler-sign-name').allTextContents()).sort(),signs.slice().sort());
   assert.equal(await row.locator('.sky-core-ruler-jurisdiction>img').count(),signs.length);
   assert.equal(await list.locator('img').count(),signs.length+1);
   await page.waitForFunction(ruler=>[...document.querySelectorAll('[data-core-ruler="'+ruler+'"] img')].every(img=>img.complete&&img.naturalWidth>0),ruler);
   const layout=await row.evaluate(el=>{
    const title=el.querySelector('.sky-core-ruler-title').getBoundingClientRect(),major=el.querySelector('.sky-core-ruler-major').getBoundingClientRect(),jur=el.querySelector('.sky-core-ruler-jurisdictions').getBoundingClientRect();
    return {fits:el.scrollWidth<=el.clientWidth+1,headerAbove:title.bottom<=Math.min(major.top,jur.top)+1,artLeft:major.right<=jur.left+1};
   });
   assert.deepEqual(layout,{fits:true,headerAbove:true,artLeft:true});
   if(ruler==='Mercury')await row.screenshot({path:'test-results/mercury-consolidated-'+width+'.png'});
   console.log('PASS_CONSOLIDATED_RULER',width,ruler,JSON.stringify(layout));
  }
  await act(list.locator('[data-core-ruler="Saturn"]'));
  assert.equal(await list.locator('img').count(),0);
  assert.equal(await list.locator('.sky-core-ruler-jurisdiction').count(),12);
  await page.close();
 }
}finally{await browser.close()}
