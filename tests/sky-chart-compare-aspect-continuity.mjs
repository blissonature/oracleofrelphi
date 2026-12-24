import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const sky=(id,name,offset)=>({id,name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true, ...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}: {})});
try{
 for(const width of [1280,390]){
  const mobile=width===390,context=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.addInitScript(records=>{sessionStorage.setItem('relphiSkyChartLastModeV1','learn');localStorage.setItem('relphiSkyLibraryV1',JSON.stringify(records))},[sky('fixture-a','Fixture Natal',0),sky('fixture-b','Fixture Transit',17)]);
  // Observe the real copy button's payload and the final PNG composition input.
  await page.addInitScript(()=>{
    const original=document.execCommand.bind(document);
    document.execCommand=function(command,...args){
      if(command==='copy'){window.__compareCopiedText=document.querySelector('textarea[aria-hidden="true"]')?.value||'';return true;}
      return original(command,...args);
    };
    // Observe the assembled export DOM without substituting the image renderer.
    new MutationObserver(()=>{
      const node=document.querySelector('.rex-sheet');
      if(node)window.__compareExportText=[...node.querySelectorAll('.rex-title,.rex-context,.rex-summary,.rex-concepts strong,.rex-card small')].map(n=>n.textContent).join(' ');
    }).observe(document,{childList:true,subtree:true});
  });
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  const act=async l=>mobile?l.tap():l.click();
  const ready=async mode=>page.waitForFunction(mode=>window.RelphiSkyStartupMode.readMode()===mode&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false',mode);
  const a=page.locator('#skyFoundationA'),b=page.locator('#skyFoundationB'),editorB=b.locator('.sky-where-when-editor');
  const invite=a.locator('[data-card-compare-moment]');
  const showInvite=async()=>{
    if(!(await invite.isVisible())){
      const whereTab=a.locator('[data-sky-drawer-tab="where"]');
      if(await whereTab.getAttribute('aria-expanded')!=='true')await act(whereTab);
      const cancel=a.locator('[data-ww-action="cancel"]');
      if(await cancel.isVisible())await act(cancel);
    }
    await invite.waitFor({state:'visible'});
  };
  const menu=page.locator('#skyChartAspectPopover'),toggle=page.locator('[data-aspect-filter-toggle]');
  const cell=(scope,type)=>menu.locator(`[data-aspect-matrix-scope="${scope}"][data-aspect-matrix-aspect="${type}"]`);
  const master=cell('all','all'),inevitable=menu.locator('[data-aspect-inevitable]');
  const read=()=>page.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"]>.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')];
    const fixed=n=>n.dataset.aspect==='opposition'&&n.dataset.relationshipMode!=='A-B'&&['asc|dsc','ic|mc','north-node|south-node','anti-vertex|vertex'].includes([n.dataset.leftPlacement,n.dataset.rightPlacement].sort().join('|'));
    const shown=nodes.filter(n=>getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden');
    return {total:nodes.length,fixed:nodes.filter(fixed).length,shown:shown.length,fixedShown:shown.filter(fixed).length,scopes:[...new Set(shown.map(n=>n.dataset.relationshipMode))],aspects:[...new Set(shown.map(n=>n.dataset.aspect))]};
  });
  const settled=async()=>page.waitForTimeout(700);
  const assertIdentity=async(compare)=>{
    const scopes=await page.evaluate(()=>({
      placement:document.querySelector('[data-placement-scope-count]')?.dataset.placementScopeCount,
      house:document.querySelector('[data-house-scope-count]')?.dataset.houseScopeCount,
      aspect:document.querySelector('[data-aspect-scope-count]')?.dataset.aspectScopeCount,
      configuration:document.querySelector('[data-configuration-scope-count]')?.dataset.configurationScopeCount,
    }));
    console.log(width,'scope columns',compare,JSON.stringify(scopes));
    assert.deepEqual(scopes,{placement:compare?'3':'1',house:compare?'3':'1',aspect:compare?'4':'1',configuration:compare?'4':'1'});
    const semantic=await page.evaluate(()=>{
      const row=[...document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row')].find(n=>getComputedStyle(n).display!=='none'&&!n.hidden);
      return window.RelphiRelationshipCopySerializer.serialize(row,{level:1,includeScope:true});
    });
    assert.ok(semantic);
    if(compare)assert.match(semantic,/Sky [AB]'s/);else assert.doesNotMatch(semantic,/Sky [AB]|A↔A/);
    await act(page.locator('.sky-relationship-copy-button'));
    const copy=await page.evaluate(()=>window.__compareCopiedText);
    assert.ok(copy?.includes('Focus'));
    if(compare){assert.match(copy,/Sky A:/);assert.match(copy,/Sky B:/);}else{assert.doesNotMatch(copy,/Sky [AB]|A↔A/);assert.match(copy,/Intrasky/);}
    const download=page.waitForEvent('download',{timeout:30000});
    await act(page.locator('#skyChartRelationshipsExport'));await download;
    const png=await page.evaluate(()=>window.__compareExportText);
    console.log(width,'PNG composition',compare,String(png||'').slice(0,400));
    assert.ok(png?.includes('Aspects'),'Assembled PNG composition captured');
    if(compare)assert.match(png,/Sky [AB]'s/);else assert.doesNotMatch(png,/Sky [AB]|A↔A/);
  };
  const hidden=async stage=>{await settled();const actual=await read();console.log(width,stage,JSON.stringify(actual));assert.ok(actual.total>0&&actual.fixed>0,'Non-vacuous wheel geometry and fixed oppositions');assert.equal(actual.shown,0,stage+' must have zero visible lines');};
  await ready('learn');
  await act(page.locator('button[data-sky-experience="single"]'));
  await a.locator('[data-sky-quick-search]').fill('Fixture Natal');
  await act(a.locator('[data-quick-sky="fixture-a"]'));
  await ready('single');await showInvite();
  await settled();assert.ok((await read()).shown>0,'Initially renders aspects');
  await act(toggle);await menu.waitFor({state:'visible'});
  await master.check();await master.uncheck();
  assert.equal(await inevitable.isChecked(),false);
  await act(toggle);await hidden('Explore/all off');
  const storedA=await page.evaluate(()=>window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA'));
  await act(invite);await ready('comparison');await editorB.waitFor({state:'visible'});
  await hidden('Compare/B editor/all off');
  assert.deepEqual(await page.evaluate(()=>window.RelphiSkyWhereWhenTransaction.slots()),['B']);
  await act(toggle);await menu.waitFor({state:'visible'});
  assert.equal(await menu.locator('[data-aspect-scope-count]').getAttribute('data-aspect-scope-count'),'1','Only committed Sky A has aspect scopes');
  assert.equal(await master.isChecked(),false);assert.equal(await inevitable.isChecked(),false);
  await inevitable.check();await settled();
  const withInevitable=await read();console.log(width,'Compare/B editor/Inevitable on',JSON.stringify(withInevitable));assert.ok(withInevitable.fixedShown>0);assert.equal(withInevitable.shown,withInevitable.fixedShown);
  await inevitable.uncheck();await hidden('Compare/B editor/Inevitable off');
  await master.check();await settled();assert.ok((await read()).shown>0);assert.equal((await read()).fixedShown,0);
  await act(toggle);await assertIdentity(false);await act(toggle);
  await master.uncheck();await hidden('Compare/B editor/all off again');
  await act(toggle);
  await act(page.locator('button[data-sky-experience="learn"]'));await ready('learn');await editorB.waitFor({state:'detached'});
  await act(page.locator('button[data-sky-experience="single"]'));await ready('single');await showInvite();await hidden('Cancel B');
  await act(invite);await ready('comparison');await editorB.waitFor({state:'visible'});await hidden('Reopen B');
  await b.locator('[data-sky-quick-search]').fill('Fixture Transit');await act(b.locator('[data-quick-sky="fixture-b"]'));
  await editorB.waitFor({state:'detached'});await page.waitForFunction(()=>window.RelphiSkyStartupMode.hasStoredSkyB()&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false');
  await settled();
  assert.equal(await page.evaluate(()=>window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')),storedA);
  const comparison=await read();console.log(width,'Compare/B committed',JSON.stringify(comparison));assert.ok(comparison.shown>0);assert.equal(comparison.fixedShown,0);assert.ok(!comparison.scopes.includes('A-A'),'Sky A remains hidden; independent B and intersky preferences preserved');
  await assertIdentity(true);
  await act(toggle);await menu.waitFor({state:'visible'});
  assert.equal(await menu.locator('[data-aspect-scope-count]').getAttribute('data-aspect-scope-count'),'4');
  assert.equal(await cell('A-A','all').isChecked(),false);
  await master.check();await master.uncheck();await hidden('Compare/both skies/all off');
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
