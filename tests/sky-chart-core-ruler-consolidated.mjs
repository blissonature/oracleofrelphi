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
  await core.locator('.sky-core-tabs [data-core-tab="constituents"]').waitFor({state:'visible',timeout:45000});
  await index.waitFor({state:'visible',timeout:45000});
  assert.deepEqual(await core.locator('.sky-core-tabs [data-core-tab]').evaluateAll(ns=>ns.map(n=>n.dataset.coreTab)),['constituents','houses','vocab']);
  const select=id=>index.locator('button.sky-foundation-row[data-core-constituent="'+id+'"]');
  const profile=id=>index.locator('#skyCoreConstituentProfile-'+id);
  const tile=id=>index.locator('[data-constituent-tile="'+id+'"]');
  const mark=id=>tile(id).locator('.sky-core-constituent-header [data-metathesis]');
  assert.equal(await index.locator('[data-metathesis]').count(),0,'collapsed tiles have no family marks');
  const results=page.locator('#skyFoundationRelationshipList');
  const relationshipCount=page.locator('#skyFoundationRelationshipCount');
  const configurations=page.locator('#skyFoundationConfigurations');
  const configCount=page.locator('.sky-configuration-results-count');
  const expectedPatterns=async signs=>page.evaluate(signs=>{
    const names=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'];
    return window.RelphiAspectConfigurations.selectedPatterns().filter(p=>p.vertices.some(v=>signs.includes(names.indexOf(v.split(':')[1])))).length;
  },signs);
  async function verifyResults(signs){
    const expected=signs.length===1?11:21;
    try{await page.waitForFunction(expected=>document.querySelector('#skyFoundationRelationshipCount')?.textContent===String(expected),expected,{timeout:8000});}catch(error){
      console.log('RESULT_DIAGNOSTICS',JSON.stringify(await page.evaluate(()=>({
        count:document.querySelector('#skyFoundationRelationshipCount')?.outerHTML,
        focus:window.RelphiSkyFoundationInteractions?.captureFocus?.(),
        rows:[...document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row')].map(n=>({pair:[n.dataset.leftSign,n.dataset.rightSign],display:getComputedStyle(n).display,cls:n.className,aria:n.getAttribute('aria-hidden')})),
        mode:window.RelphiSkyStartupMode?.readMode?.()
      }))));throw error;
    }
    const visible=await results.locator('.sky-foundation-relationship-row').evaluateAll(ns=>ns.filter(n=>getComputedStyle(n).display!=='none').map(n=>[Number(n.dataset.leftSign),Number(n.dataset.rightSign)]));
    assert.equal(visible.length,expected);
    assert(visible.every(pair=>pair.some(sign=>signs.includes(sign))));
    const total=await expectedPatterns(signs);
    await act(page.locator('#skyResultsConfigurationsTab'));
    await configCount.waitFor({state:'visible'});
    await page.waitForFunction(total=>document.querySelector('.sky-configuration-results-count')?.textContent===total+' match'+(total===1?'':'es'),total);
    assert(await configurations.locator('.sky-configuration-result-tile').count()>0);
    await act(page.locator('#skyResultsRelationshipsTab'));
    assert.equal(await relationshipCount.textContent(),String(expected));
  }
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
   assert.equal(await current.locator('.sky-core-metathesis').count(),0,'no repeated hand marks');
   assert.equal(await mark(id).count(),1);
   assert(await mark(id).isVisible());
   assert.equal(await index.locator('[data-metathesis]').count(),1);
   assert.equal(await mark(id).getAttribute('role'),'img');
   assert.equal(await mark(id).locator('button,summary,a').count(),0);
   await verifyResults(signs.filter(sign=>sign!==null));
   const headerGeometry=await tile(id).evaluate(el=>{
    const header=el.querySelector('.sky-core-constituent-header'),row=header.querySelector('.sky-foundation-row'),mark=header.querySelector('[data-metathesis]'),referent=el.querySelector('.sky-core-constituent-referent');
    const h=header.getBoundingClientRect(),r=referent.getBoundingClientRect(),m=mark.getBoundingClientRect(),b=row.getBoundingClientRect();
    const name=row.querySelector('.sky-foundation-row-name').getBoundingClientRect();
    return {clearance:r.top-h.bottom,shadow:getComputedStyle(row).filter,headerRight:row.contains(mark)&&m.left>=name.right-1&&m.right<=b.right+1,aligned:Math.abs((m.top+m.bottom)-(b.top+b.bottom))<3,fullWidth:Math.abs(b.left-h.left)<1&&Math.abs(b.right-h.right)<1,oneBackground:getComputedStyle(row).backgroundColor!=='rgba(0, 0, 0, 0)'&&getComputedStyle(header).backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(mark).backgroundColor==='rgba(0, 0, 0, 0)'};
   });
   assert(headerGeometry.clearance>=9,'referent clear of header: '+JSON.stringify(headerGeometry));
   assert.equal(headerGeometry.shadow,'none');
   assert(headerGeometry.headerRight&&headerGeometry.aligned&&headerGeometry.fullWidth&&headerGeometry.oneBackground,JSON.stringify(headerGeometry));
   if(['mars','sun','moon','saturn'].includes(id))await tile(id).screenshot({path:'test-results/mercury-consolidated-'+target+'-'+id+'-'+width+'.png'});
   if(id==='sun'){
    await act(current.locator('[data-core-luminary-partner="moon"]'));await profile('moon').waitFor();
    await act(profile('moon').locator('[data-core-luminary-partner="sun"]'));await profile('sun').waitFor();
   }
   if(id==='saturn'){
    const fill=mark('saturn').locator('svg g path').last();
    assert.equal(await fill.getAttribute('d'),'M46 32 A7 7 0 0 0 60 32 Z');
    const before=await profile('saturn').locator('.relphi-house-medallion').evaluateAll(ns=>ns.map(n=>Number(n.dataset.house)));
    await act(core.locator('[data-ascendant-step="1"]'));
    await page.waitForFunction(before=>[...document.querySelectorAll('#skyCoreConstituentProfile-saturn .relphi-house-medallion')].map(n=>Number(n.dataset.house)).join(',')===before.map(h=>(h+10)%12+1).join(','),before);
    assert.deepEqual(await profile('saturn').locator('[data-core-hand-sign]').evaluateAll(ns=>ns.map(n=>Number(n.dataset.coreHandSign))),[9,10]);
   }
   await act(select(id));assert.equal(await index.locator('.sky-core-constituent-profile').count(),0);
   assert.equal(await index.locator('[data-metathesis]').count(),0);
   await page.waitForFunction(()=>document.querySelector('#skyFoundationRelationshipCount')?.textContent==='66');
   console.log('PASS_METATHESIS',target,width,id);
  }
  await act(select('mars'));await act(profile('mars').locator('[data-hand="yin"] [data-core-hand-sign]'));await core.locator('[data-core-view="signs"]').waitFor();
  await act(core.locator('.sky-core-tabs [data-core-tab="constituents"]'));await index.waitFor();
  await act(select('mars'));await act(profile('mars').locator('[data-hand="yang"] .sky-core-hand-house'));await core.locator('[data-core-view="houses"]').waitFor();
  const houseTile=core.locator('.sky-core-house-tile[aria-expanded="true"]');await houseTile.waitFor();
  const houseGeometry=await houseTile.evaluate(n=>({shadow:getComputedStyle(n).filter,clearance:n.parentElement.querySelector('[data-core-qualities]').getBoundingClientRect().top-n.getBoundingClientRect().bottom}));
  assert.equal(houseGeometry.shadow,'none');assert(houseGeometry.clearance>=9,JSON.stringify(houseGeometry));
  await verifyResults([0]);
  await page.close();
 }
}finally{await browser.close()}
