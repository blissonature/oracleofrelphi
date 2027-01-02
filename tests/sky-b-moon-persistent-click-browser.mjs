import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const fixture=offset=>{
 const houseCusps=Array.from({length:12},(_,i)=>(168+offset+i*30)%360);
 return {name:offset?'Sky B':'Sky A',houseSystem:'porphyry',
 calcProfile:{instant:'2026-10-20T12:00:00.000Z',dateTime:'2026-10-20T06:00:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry',houseCusps},
 houseCusps,placements:{
 Moon:{name:'Moon',longitude:279+offset+(offset?0.75:0)},Sun:{name:'Sun',longitude:170+offset},
 Mercury:{name:'Mercury',longitude:195+offset},Venus:{name:'Venus',longitude:215+offset},
 Mars:{name:'Mars',longitude:118+offset},Jupiter:{name:'Jupiter',longitude:142+offset},
 Saturn:{name:'Saturn',longitude:13+offset},Uranus:{name:'Uranus',longitude:65+offset},
 Neptune:{name:'Neptune',longitude:3+offset},Pluto:{name:'Pluto',longitude:303+offset},
 Ascendant:{name:'Ascendant',longitude:168+offset},Descendant:{name:'Descendant',longitude:348+offset},
 'Medium Coeli':{name:'Medium Coeli',longitude:258+offset},
 'Imum Coeli':{name:'Imum Coeli',longitude:78+offset}}};
};
// Find a real pointer hit inside a sector, rather than using the center of
// its rectangular SVG bounding box (which can fall in another sector).
async function hitPoint(page,selector){
 return page.evaluate(selector=>{
  const target=document.querySelector(selector),rect=target?.getBoundingClientRect();
  if(!target||!rect)throw new Error('Missing wheel target '+selector);
  for(let y=Math.max(2,rect.top+2);y<Math.min(innerHeight-2,rect.bottom);y+=3){
   for(let x=Math.max(2,rect.left+2);x<Math.min(innerWidth-2,rect.right);x+=3){
    const hit=document.elementFromPoint(x,y)?.closest('[data-interactive]');
    if(hit===target)return{x,y};
   }
  }
  throw new Error('No real pointer hit for '+selector);
 },selector);
}
const aMoonSelector='#skyFoundationWheelMount [data-layer="placements"] > g[data-sky="A"][data-placement="moon"]';
const aMoonLeaders='#skyFoundationWheelMount [data-layer="leaders"] > line[data-sky="A"][data-placement="moon"]';
async function moonVisual(page,lit,locked){
 await page.waitForFunction(({selector,leaders,lit,locked})=>{
  const moon=document.querySelector(selector),lines=[...document.querySelectorAll(leaders)];
  if(!moon||!lines.length)return false;
  const opacity=Number(getComputedStyle(moon).opacity),expected=lit?1:0.1;
  return moon.classList.contains('is-selected')===locked&&
   moon.classList.contains('is-kept')===lit&&Math.abs(opacity-expected)<0.01&&
   lines.every(line=>line.classList.contains('is-kept')===lit&&
    Math.abs(Number(getComputedStyle(line).opacity)-opacity)<0.01&&
    getComputedStyle(line).visibility==='visible'&&getComputedStyle(line).display!=='none');
 },{selector:aMoonSelector,leaders:aMoonLeaders,lit,locked},{timeout:8000});
}
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:1280,height:880}});
 await page.addInitScript(({a,b})=>{
 localStorage.setItem('relphiSkyChartA',JSON.stringify(a));
 localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
 localStorage.setItem('relphiSkyChartLastModeV1','comparison');
 },{a:fixture(0),b:fixture(17)});
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 const moon=page.locator('#skyFoundationWheelMount [data-interactive="placement"][data-sky="B"][data-placement="moon"]').first();
 await moon.waitFor({timeout:15000});
 await page.evaluate(()=>{
   window.__moonTrace=[];
   for(const name of ['pointerdown','pointerup','click','pointerout']){
     document.addEventListener(name,e=>{
       const m=e.target.closest?.('[data-sky="B"][data-placement="moon"]');
       if(m)window.__moonTrace.push({name,phase:e.eventPhase,target:m.tagName,classes:m.getAttribute('class'),cancel:e.defaultPrevented});
     },true);
   }
 });
 // Hovering is preview-only: neither the visible list nor its match count changes.
 await page.waitForFunction(()=>document.querySelector('#skyFoundationRelationshipCount')?.dataset.countLabel==='matches');
 const hoverCountBefore=await page.locator('#skyFoundationRelationshipCount').getAttribute('data-match-count');
 await moon.hover({force:true});
 await page.waitForTimeout(100);
 assert.equal(await page.evaluate(()=>document.querySelectorAll('#skyFoundationRelationshipList > .is-wheel-selection-excluded').length),0,'Hover alone must not hide Relationships rows');
 assert.equal(await page.locator('#skyFoundationRelationshipCount').getAttribute('data-match-count'),hoverCountBefore,'Hover must not change the matching Relationships count');
 await moon.click({force:true});
 await page.waitForTimeout(100);
 const trace=await page.evaluate(()=>({
  events:window.__moonTrace,
  moon:document.querySelector('#skyFoundationWheelMount [data-interactive="placement"][data-sky="B"][data-placement="moon"]')?.outerHTML.slice(0,700),
  wheel:document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel')?.getAttribute('class'),
  root:document.getElementById('skyFoundationRoot')?.dataset
 }));
 console.log('MOON_CLICK_TRACE',JSON.stringify(trace));
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'Click locks Sky B Moon');
 await page.mouse.move(10,10);
 await page.waitForTimeout(100);
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'Pointer leave must preserve Sky B Moon lock');
 await page.evaluate(()=>{const list=document.getElementById('skyFoundationRelationshipList');if(list)list.scrollTop=200});
 await page.waitForTimeout(100);
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'Relationship panel scroll must preserve Sky B Moon lock');
 const ledger=page.locator('#skyFoundationB .sky-foundation-row[data-interactive="placement"][data-placement="moon"]').first();
 if(!await ledger.isVisible())await page.locator('#skyFoundationB [data-sky-drawer-tab="placements"]').click();
 await ledger.waitFor({timeout:15000});
 // Clear the existing wheel lock and select Moon B from the side panel.
 await page.evaluate(()=>document.getElementById('skyFoundationRoot').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
 assert.equal(await ledger.evaluate(node=>node.classList.contains('is-selected')),false,'Escape clears prior selection');
 await ledger.click({force:true});
 await page.mouse.move(10,10);
 await page.waitForTimeout(150);
 assert.equal(await ledger.evaluate(node=>node.classList.contains('is-selected')),true,'Sky B ledger Moon click must persist after mouse leave');
 // Regression for Harmonic Window model transition (the source of the user's report).
 await page.evaluate(()=>{
   document.getElementById('skyFoundationRoot').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
   window.RelphiHarmonicOrb.setWindow(2);
 });
 await page.waitForTimeout(300);
 await page.evaluate(()=>window.RelphiHarmonicOrb.setWindow(3));
 await page.waitForTimeout(800);
 await moon.click({force:true});
 await page.mouse.move(10,10);
 await page.waitForTimeout(150);
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'Moon B must lock after Harmonic Window increases from 2 to 3');
 // Exercise the actual helper dialog: one Moon B relationship is just outside HR 2.
 await page.evaluate(()=>window.RelphiHarmonicOrb.setWindow(2));
 await page.waitForTimeout(650);
 // A Mars at 118° and B Moon at 296.75° are 1.25° from opposition,
 // yielding harmonic phase 2.5°. Use the real aspect matrix, not synthetic
 // row classes, so the authoritative visibility controller owns this fixture.
 await page.evaluate(()=>document.getElementById('skyFoundationRoot').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
 await page.locator('[data-aspect-filter-toggle]').click();
 const all=page.locator('#skyChartAspectPopover [data-aspect-matrix-aspect="all"][data-aspect-matrix-scope="all"]');
 await all.evaluate(input=>{input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}))});
 const opposition=page.locator('#skyChartAspectPopover [data-aspect-matrix-row="opposition"] [data-aspect-matrix-scope="A-B"]');
 await opposition.check();
 await page.locator('[data-aspect-filter-toggle]').click();
 await page.waitForSelector('#skyFoundationWheelMount [data-sky="B"][data-placement="moon"].is-filter-intermediate',{timeout:10000});
 await moon.click({force:true});
 await page.waitForSelector('.sky-focus-hidden-aspect-popover',{timeout:5000});
 await page.getByRole('button',{name:'Increase to 3°'}).click();
 assert.equal(await page.evaluate(()=>window.RelphiHarmonicOrb.getWindow()),3);
 await page.waitForTimeout(300);
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'The advisory helper must preserve the existing Moon B lock when increasing the window');
 await page.evaluate(()=>document.getElementById('skyFoundationRoot').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));
 await page.locator('[data-aspect-filter-toggle]').click();
 await page.locator('#skyChartAspectPopover [data-aspect-category="major"] [data-aspect-matrix-scope="all"]').check();
 await page.locator('[data-aspect-filter-toggle]').click();
 await page.waitForTimeout(300);
 // Snapshot DOM identity, exact row order, and aspect geometry *before* selecting.
 // Temporarily narrowing Relationships must not rebuild data or redraw the wheel.
 const baseline=await page.evaluate(()=>{
   const list=document.getElementById('skyFoundationRelationshipList');
   window.__unfilteredRelationshipNodes=[...list.querySelectorAll(':scope > .sky-foundation-relationship-row')];
   const geometry=()=>[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')]
      .map(line=>['data-left-sky','data-left-placement','data-aspect','data-right-sky','data-right-placement','x1','y1','x2','y2'].map(name=>line.getAttribute(name)).join('|')).sort();
   window.__unfilteredWheelGeometry=geometry();
   const count=document.getElementById('skyFoundationRelationshipCount');
   return {rows:window.__unfilteredRelationshipNodes.length,aspectLines:window.__unfilteredWheelGeometry.length,
     shown:window.__unfilteredRelationshipNodes.filter(row=>getComputedStyle(row).display!=='none').length,
     count:Number(count?.dataset.matchCount)};
 });
 assert.ok(baseline.rows>1,'Fixture must contain multiple Relationships tiles');
 assert.ok(baseline.aspectLines>0,'Fixture must show aspect lines on the comparison wheel');
 assert.equal(baseline.count,baseline.shown,'Unselected count must match the tiles actually displayed');
 await moon.click({force:true});
 await page.mouse.move(10,10);
 await page.waitForTimeout(150);
 assert.equal(await moon.evaluate(node=>node.classList.contains('is-selected')),true,'Moon B persists after actual helper Increase to 3');
 const focusRows=await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row[data-relation-index]')];
   const excluded=rows.filter(row=>row.classList.contains('is-wheel-selection-excluded'));
   const count=document.getElementById('skyFoundationRelationshipCount');
   return {total:rows.length,excluded:excluded.length,
     incorrectlyVisible:excluded.filter(row=>getComputedStyle(row).display!=='none').length,
     matches:rows.filter(row=>!row.classList.contains('is-wheel-selection-excluded')).length,
     shown:rows.filter(row=>getComputedStyle(row).display!=='none').length,
     count:Number(count.dataset.matchCount),countLabel:count.dataset.countLabel,
     ariaLabel:count.getAttribute('aria-label')};
 });
 assert.ok(focusRows.excluded>0,'Locked Moon B selection must temporarily hide unrelated relationships');
 assert.ok(focusRows.matches>0,'Locked Moon B selection must keep matching relationships visible');
 assert.equal(focusRows.incorrectlyVisible,0,'Unrelated relationships must be display:none');
 assert.ok(focusRows.shown>0,'At least one matching relationship must remain displayed');
 assert.equal(focusRows.count,focusRows.shown,'Locked Moon B match count must reflect only displayed Relationships tiles');
 assert.equal(focusRows.countLabel,'matches','The displayed number must retain the matches label');
 assert.equal(focusRows.ariaLabel,focusRows.shown+' matching relationships','Accessible match count must update with the selection');
 // Harmonic Window may re-apply after selection. It must not restore the unfiltered count.
 await page.evaluate(()=>window.dispatchEvent(new Event('relphi:sky-harmonic-window-model-changed')));
 await page.waitForTimeout(200);
 const reappliedCount=await page.evaluate(()=>({
   count:Number(document.getElementById('skyFoundationRelationshipCount').dataset.matchCount),
   shown:[...document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row')].filter(row=>getComputedStyle(row).display!=='none').length
 }));
 assert.equal(reappliedCount.count,reappliedCount.shown,'Harmonic Window re-apply must respect the temporary selection count');
 const snapshot=await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row')];
   const lines=[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')]
     .map(line=>['data-left-sky','data-left-placement','data-aspect','data-right-sky','data-right-placement','x1','y1','x2','y2'].map(name=>line.getAttribute(name)).join('|')).sort();
   return {sameRows:rows.length===window.__unfilteredRelationshipNodes.length&&rows.every((row,i)=>row===window.__unfilteredRelationshipNodes[i]),
     sameGeometry:JSON.stringify(lines)===JSON.stringify(window.__unfilteredWheelGeometry),
     moonLocked:!!document.querySelector('#skyFoundationWheelMount [data-interactive="placement"][data-sky="B"][data-placement="moon"].is-selected')};
 });
 assert.equal(snapshot.sameRows,true,'Selection must not delete, rebuild, or reorder Relationships tiles');
 assert.equal(snapshot.sameGeometry,true,'Filtering Relationships must leave comparison-wheel aspect geometry untouched');
 assert.equal(snapshot.moonLocked,true,'Relationships filtering must preserve the Moon B wheel lock');
 // Use a REAL Chromium pointer click in the empty 8px list padding, not an artificial DOM click.
 // That blank surface is the promised way to clear the selection.
 await page.locator('#skyFoundationRelationshipList').click({position:{x:3,y:3}});
 await page.waitForTimeout(150);
 const restored=await page.evaluate(()=>{
   const rows=[...document.querySelectorAll('#skyFoundationRelationshipList > .sky-foundation-relationship-row')];
   const count=document.getElementById('skyFoundationRelationshipCount');
   return {excluded:rows.filter(row=>row.classList.contains('is-wheel-selection-excluded')).length,
     sameRows:rows.length===window.__unfilteredRelationshipNodes.length&&rows.every((row,i)=>row===window.__unfilteredRelationshipNodes[i]),
     moonLocked:!!document.querySelector('#skyFoundationWheelMount [data-interactive="placement"][data-sky="B"][data-placement="moon"].is-selected'),
     shown:rows.filter(row=>getComputedStyle(row).display!=='none').length,
     count:Number(count.dataset.matchCount),ariaLabel:count.getAttribute('aria-label')};
 });
 assert.equal(restored.excluded,0,'Real blank-area click restores temporarily hidden Relationships tiles');
 assert.equal(restored.sameRows,true,'Blank-area clear restores the full list in its original order without rebuilding');
 assert.equal(restored.moonLocked,false,'Blank-area clear also removes the Moon B wheel selection');
 assert.equal(restored.count,restored.shown,'Clearing Moon B restores the normal displayed match count');
 assert.equal(restored.count,baseline.count,'Clearing Moon B restores the original count');
 assert.equal(restored.ariaLabel,restored.shown+' matching relationships','Accessible count must restore after clear');
 console.log('PASS Moon B temporarily updates match count and restores it after real blank-area click');
 console.log('PASS locked Moon B shows matching Relationships only, clear restores all');
  console.log('PASS helper popup -> Increase to HR 3 -> select Moon B -> leave remains selected');
  console.log('PASS Moon B wheel and side-panel clicks persist, including after Harmonic Window 2→3 transition');
 // The original user case: lock A Moon, then preview an unrelated sector.
 // Sector membership, not the old locked glyph, owns brightness. Keep the
 // lock and list unchanged while both the marker and its leader dim.
 const aMoon=page.locator(aMoonSelector);
 await aMoon.click({force:true});
 await page.mouse.move(10,10);
 await moonVisual(page,true,true);
 const moonCount=await page.locator('#skyFoundationRelationshipCount').getAttribute('data-match-count');
 const sectors=[
  {selector:'#skyFoundationWheelMount [data-interactive="house"][data-sky="A"][data-house="2"]',lit:false},
  {selector:'#skyFoundationWheelMount [data-interactive="house"][data-sky="B"][data-house="2"]',lit:false},
  {selector:'#skyFoundationWheelMount [data-interactive="sign"][data-sign="3"]',lit:false},
  {selector:'#skyFoundationWheelMount [data-interactive="house"][data-sky="A"][data-house="4"]',lit:true},
  {selector:'#skyFoundationWheelMount [data-interactive="house"][data-sky="B"][data-house="4"]',lit:true},
  {selector:'#skyFoundationWheelMount [data-interactive="sign"][data-sign="9"]',lit:true}
 ];
 for(const sector of sectors){
  const point=await hitPoint(page,sector.selector);
  await page.mouse.move(point.x,point.y);
  await moonVisual(page,sector.lit,true);
  assert.equal(await page.locator('#skyFoundationRelationshipCount').getAttribute('data-match-count'),moonCount,'Sector hover cannot replace locked list selection');
  await page.mouse.move(10,10);
  await moonVisual(page,true,true);
 }
 console.log('PASS A Moon and its leader dim together on unrelated A/B house and sign hover, and restore on exit');
 const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await mobile.addInitScript(({a,b})=>{
  localStorage.setItem('relphiSkyChartA',JSON.stringify(a));
  localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
  localStorage.setItem('relphiSkyChartLastModeV1','comparison');
 },{a:fixture(0),b:fixture(17)});
 await mobile.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await mobile.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 await mobile.locator('#skyFoundationWheelMount').scrollIntoViewIfNeeded();
 await mobile.locator(aMoonSelector).tap({force:true});
 await moonVisual(mobile,true,true);
 for(const sector of [sectors[0],sectors[5]]){
  const point=await hitPoint(mobile,sector.selector);
  await mobile.touchscreen.tap(point.x,point.y);
  await moonVisual(mobile,sector.lit,false);
 }
 console.log('PASS mobile real taps preserve shared marker/leader brightness across sectors');
 await mobile.close();
}finally{await browser.close()}
