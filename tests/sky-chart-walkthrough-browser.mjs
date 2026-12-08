import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const fixture=(name,offset=0)=>{
 const houseCusps=Array.from({length:12},(_,i)=>(150+i*30+offset)%360);
 const values={Sun:195,Moon:105,Saturn:195,Mercury:210,Venus:165,Mars:60,Jupiter:300,Ascendant:150,Midheaven:60};
 return {name,houseSystem:'whole-sign',houseCusps,calcProfile:{houseSystem:'whole-sign',houseCusps},placements:Object.fromEntries(Object.entries(values).map(([name,longitude])=>[name,{name,longitude:(longitude+offset)%360}]))};
};
const browser=await chromium.launch({headless:true});
try{
 for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000},hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference'});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',route=>route.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',route=>route.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.addInitScript(a=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.removeItem('relphiSkyChartB');localStorage.setItem('relphiSkyChartLastModeV1','standalone');localStorage.setItem('relphiSkyHarmonicWindowV1','12')},fixture('Friendship example'));
  await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  const selector='#skyFoundationRelationshipList > .sky-foundation-relationship-row[data-aspect="square"][data-left-placement="moon"][data-right-placement="saturn"],#skyFoundationRelationshipList > .sky-foundation-relationship-row[data-aspect="square"][data-left-placement="saturn"][data-right-placement="moon"]';
  const row=page.locator(selector+':visible').first();
  // Restrict to the eligible square rather than assuming the relationship sort.
  await row.waitFor({timeout:30000});
  const tap=async locator=>{if(mobile)await locator.tap();else await locator.click()};
  await tap(row);
  const start=row.locator('[data-inline-walk="start"]');
  await start.waitFor();
  await page.evaluate(()=>{window.__walkRow=document.querySelector('.sky-foundation-relationship-row.is-inline-expanded');window.dispatchEvent(new Event('relphi:sky-foundation-interactions-ready'))});
  await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>window.__walkRow===document.querySelector('.sky-foundation-relationship-row.is-inline-expanded')),true,'unchanged intrasky refresh must preserve the selected row');
  await page.evaluate(()=>{window.__walkWheel=document.querySelector('#skyFoundationWheelMount > svg')});
  await tap(start);
  const panel=row.locator('[data-inline-walk-content]');
  await page.evaluate(()=>{window.__walkTrace=[];for(const type of ['pointerdown','pointerup','click','relphi:sky-foundation-clear-selection','relphi:sky-foundation-interactions-ready'])window.addEventListener(type,e=>{const row=document.querySelector('.sky-foundation-relationship-row.is-inline-expanded');window.__walkTrace.push({type,action:e.target?.closest?.('[data-inline-walk]')?.dataset.inlineWalk,tag:e.target?.tagName,detail:e.detail,step:row&&window.RelphiSkyFoundationInteractions.relationshipWalkthroughStep(row),expanded:!!row,classes:row?.className})},true)});
  await panel.waitFor();
  const count=row.locator('[data-inline-walk-count]'),description=row.locator('[data-inline-walk-description]');
  assert.equal(await count.textContent(),'1 / 4');
  await tap(row.locator('[data-inline-walk-description]'));
  assert.equal(await row.getAttribute('aria-expanded'),'true','guide text must never collapse the tile');
  assert.equal(await count.textContent(),'1 / 4');
  const kept=()=>page.evaluate(()=>[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="placements"] > [data-focus-piece="placement"].is-kept')].map(n=>n.dataset.sky+':'+n.dataset.placement));
  assert.equal((await kept()).length,1,'one endpoint on first step');
  assert.equal(await page.locator('#skyFoundationWheelMount [data-layer="aspects"] > .is-kept:not(.sky-foundation-aspect-hit)').count(),0);
  await tap(row.locator('[data-inline-walk="next"]'));
  assert.equal(await count.textContent(),'2 / 4');assert.equal((await kept()).length,1);
  await tap(row.locator('[data-inline-walk="next"]'));
  assert.equal(await count.textContent(),'3 / 4');assert.match(await description.textContent(),/90\.00°/);
  assert.ok(await page.locator('#skyFoundationWheelMount [data-layer="walkthrough"] path').count()>=2,'real arc and rays');
  assert.equal((await kept()).length,2);
  await tap(row.locator('[data-inline-walk="next"]'));
  assert.match(await description.textContent(),/ruler of XI/);
  assert.equal(await page.evaluate(()=>window.__walkWheel===document.querySelector('#skyFoundationWheelMount > svg')),true,'reuse exact wheel');
  await tap(row.locator('[data-inline-walk="back"]'));assert.equal(await count.textContent(),'3 / 4');
  await page.waitForTimeout(250);
  try{await tap(row.locator('[data-inline-walk="exit"]'));await start.waitFor()}catch(error){console.log('GUIDE TRACE',JSON.stringify(await page.evaluate(()=>({trace:window.__walkTrace.slice(-30),focus:window.RelphiSkyFoundationInteractions.captureFocus(),selected:window.RelphiInlineRelationship.selected()?.outerHTML.slice(0,700)}))));throw error}
  assert.equal(await page.locator('#skyFoundationWheelMount [data-layer="walkthrough"]').count(),0);
  assert.equal(await row.getAttribute('aria-expanded'),'true','exit returns to normal tile');
  assert.equal(await page.locator('#skyFoundationWheelMount > svg').count(),1);
  assert.deepEqual(errors,[]);
  console.log((mobile?'Mobile touch / animation enabled':'Desktop mouse')+': walkthrough, real geometry, dynamic XI ruler, back/exit passed');
  await context.close();
 }
}finally{await browser.close()}
