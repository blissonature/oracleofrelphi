import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs/promises';
const event=process.env.GITHUB_EVENT_PATH?JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8')):null;
const ref=event?.pull_request?.head?.sha||process.env.PREVIEW_REF;
const targets=[['local','http://127.0.0.1:4173/sky-chart.html']];
if(ref)targets.push(['hosted','https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+ref]);
const cases={sun:[null,4],moon:[3,null],mercury:[5,2],venus:[1,6],mars:[7,0],jupiter:[11,8],saturn:[9,10]};
const browser=await chromium.launch({headless:true});
try{
 for(const [target,url] of targets)for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390});
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.addInitScript(()=>{for(const storage of [localStorage,sessionStorage]){storage.setItem('relphiSkyChartLastModeV1','learn');storage.removeItem('relphiSkyChartA');storage.removeItem('relphiSkyChartB')}});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  if(target==='hosted')await page.waitForFunction(ref=>document.baseURI.includes(ref)&&!!document.querySelector('script[data-preview-js^="sky-chart-foundation-v2.js"]'),ref,{timeout:60000});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
  const core=page.locator('#skyFoundationLearnCore'),act=async locator=>width===390?locator.tap():locator.click(),index=core.locator('.sky-core-constituents');
  assert.deepEqual(await core.locator('.sky-core-tabs [data-core-tab]').evaluateAll(ns=>ns.map(n=>n.dataset.coreTab)),['constituents','houses','vocab']);
  const select=id=>index.locator('button.sky-foundation-row[data-core-constituent="'+id+'"]');
  const profile=id=>index.locator('#skyCoreConstituentProfile-'+id);
  for(const [id,signs] of Object.entries(cases)){
   await act(select(id));const current=profile(id);await current.waitFor();
   assert.equal(await index.locator('.sky-core-constituent-profile').count(),1);
   assert.equal(await current.locator('table').count(),0);
   const actual=await current.locator('.sky-core-hand[data-hand]').evaluateAll(ns=>ns.map(n=>{const s=n.querySelector('[data-core-hand-sign]');return s?Number(s.dataset.coreHandSign):null}));
   assert.deepEqual(actual,signs);
   assert.equal(await current.locator('img').count(),1+signs.filter(s=>s!==null).length);
   await page.waitForFunction(id=>[...document.querySelectorAll('#skyCoreConstituentProfile-'+id+' img')].every(img=>img.complete&&img.naturalWidth>0),id);
   const layout=await current.evaluate(el=>{
    const images=[...el.querySelectorAll('img')],widths=images.map(i=>i.getBoundingClientRect().width);
    return {fits:el.scrollWidth<=el.clientWidth+2,equal:Math.max(...widths)-Math.min(...widths)<1.5,units:[...el.querySelectorAll('[data-core-hand-sign]')].every(n=>n.querySelector('img')&&n.querySelector('.sky-core-hand-caption')&&!n.querySelector('.relphi-house-medallion'))};
   });
   assert.deepEqual(layout,{fits:true,equal:true,units:true});
   assert.equal(await current.locator('.sky-core-metathesis').count(),signs.filter(s=>s!==null).length);
   if(['mars','sun','moon','saturn'].includes(id))await current.screenshot({path:'test-results/mercury-consolidated-'+target+'-'+id+'-'+width+'.png'});
   if(id==='sun'){
    await act(current.locator('[data-core-luminary-partner="moon"]'));await profile('moon').waitFor();
    await act(profile('moon').locator('[data-core-luminary-partner="sun"]'));await profile('sun').waitFor();
   }
   if(id==='mars'){
    for(const hand of ['yin','yang']){
     await act(profile('mars').locator('[data-hand="'+hand+'"] [data-metathesis="exchange"]'));await profile('venus').waitFor();
     await act(profile('venus').locator('[data-hand="'+hand+'"] [data-metathesis="exchange"]'));await profile('mars').waitFor();
    }
   }
   if(id==='mercury'){
    await act(current.locator('[data-hand="yin"] [data-metathesis="repetition"]'));await profile('jupiter').waitFor();
    await act(profile('jupiter').locator('[data-hand="yin"] [data-metathesis="repetition"]'));await profile('mercury').waitFor();
   }
   if(id==='saturn'){
    const fill=current.locator('[data-metathesis="convergence"] svg g path').last();
    assert.equal(await fill.getAttribute('d'),'M46 32 A7 7 0 0 0 60 32 Z');
    await act(current.locator('[data-hand="yin"] [data-metathesis="convergence"]'));await profile('moon').waitFor();
    await act(profile('moon').locator('[data-metathesis="convergence"]'));await profile('saturn').waitFor();
    await act(profile('saturn').locator('[data-hand="yang"] [data-metathesis="convergence"]'));await profile('sun').waitFor();
    await act(profile('sun').locator('[data-metathesis="convergence"]'));await profile('saturn').waitFor();
    const before=await profile('saturn').locator('.relphi-house-medallion').evaluateAll(ns=>ns.map(n=>Number(n.dataset.house)));
    await act(core.locator('[data-ascendant-step="1"]'));
    await page.waitForFunction(before=>[...document.querySelectorAll('#skyCoreConstituentProfile-saturn .relphi-house-medallion')].map(n=>Number(n.dataset.house)).join(',')===before.map(h=>(h+10)%12+1).join(','),before);
    assert.deepEqual(await profile('saturn').locator('[data-core-hand-sign]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.coreHandSign))),[9,10]);
   }
   await act(select(id));assert.equal(await index.locator('.sky-core-constituent-profile').count(),0);
   console.log('PASS_METATHESIS',target,width,id);
  }
  await act(select('mars'));await act(profile('mars').locator('[data-hand="yin"] [data-core-hand-sign]'));await core.locator('[data-core-view="signs"]').waitFor();
  await act(core.locator('.sky-core-tabs [data-core-tab="constituents"]'));await index.waitFor();
  await act(select('mars'));await act(profile('mars').locator('[data-hand="yang"] .sky-core-hand-house'));await core.locator('[data-core-view="houses"]').waitFor();
  await page.close();
 }
}finally{await browser.close()}
