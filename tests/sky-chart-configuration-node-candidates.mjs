import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync,statSync} from 'node:fs';
const cusps=Array.from({length:12},(_,i)=>(15+i*30)%360);
const a={name:'Candidate fixture',houseCusps:cusps,calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry',houseCusps:cusps},placements:Object.fromEntries(Object.entries({Sun:90,Moon:90.9,Mars:180,Venus:180.6,Mercury:0,Jupiter:359.0,Ascendant:15,Descendant:195,'Medium Coeli':285,'Imum Coeli':105}).map(([name,longitude])=>[name,{name,longitude}]))};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [1280,390]){
  const mobile=width===390,context=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
  // Allows Chromium verification in restricted execution environments without a listening socket.
  if(process.env.RELPHI_TEST_LOCAL_FILES==='1')await page.route('http://127.0.0.1:8000/**',async route=>{
   const filename=path.resolve('.'+new URL(route.request().url()).pathname);
   if(!filename.startsWith(process.cwd()+path.sep)||!existsSync(filename)||!statSync(filename).isFile())return route.fulfill({status:404,body:''});
   const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'}[path.extname(filename)];
   return route.fulfill({path:filename,...(mime?{contentType:mime}:{})});
  });
  await page.addInitScript(a=>{
   sessionStorage.setItem('relphiSkyChartLastModeV1','single');
   sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));
   localStorage.setItem('relphiSkyConfigurationMatrixV1',JSON.stringify({'A-A':['t-square']}));
  },a);
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  const act=async l=>mobile?l.tap():l.click();
  if(!mobile){
   const count=page.locator('#skyFoundationRelationshipCount');
   await page.waitForFunction(()=>document.querySelector('#skyFoundationRelationshipCount')?.dataset.countLabel==='matches');
   const initialCount=await count.getAttribute('data-match-count'),planet=page.locator('#skyFoundationWheelMount [data-interactive="placement"][data-sky="A"][data-placement="sun"]').first();
   await planet.hover({force:true});
   await page.waitForFunction(()=>document.querySelector('#skyFoundationRelationshipList .is-wheel-dimmed'));
   assert.equal(await page.locator('#skyFoundationRelationshipList .is-wheel-selection-excluded').count(),0,'Hover dims but does not exclude rows');
   assert.equal(await count.getAttribute('data-match-count'),initialCount,'Hover preserves match count');
   await page.mouse.move(1,1);
   await page.waitForFunction(()=>!document.querySelector('#skyFoundationRelationshipList .is-wheel-dimmed'));
  }
  await act(page.locator('#skyResultsConfigurationsTab'));
  const tile=page.locator('.sky-configuration-result-tile[data-configuration-type="t-square"]');
  await act(tile.locator('.sky-configuration-result-summary'));
  const nodes=tile.locator('.sky-configuration-node-row');
  await nodes.first().waitFor();
  assert.equal(await nodes.count(),3);
  console.log(width,'nodes',await nodes.evaluateAll(rows=>rows.map(r=>[r.dataset.configurationNode,r.innerText,[...r.querySelectorAll('option')].map(o=>o.value)])));
  const apex=nodes.nth(0).locator('select');
  assert.equal(await apex.inputValue(),'A:sun','Tightest apex selected');
  const raw=await page.evaluate(()=>window.RelphiAspectConfigurations.selectedPatterns().filter(p=>p.type==='t-square').length);
  assert.ok(Number(await tile.getAttribute('data-configuration-count'))<raw,'Adjacent alternatives reduce the family count');
  assert.equal(await nodes.nth(2).locator('select option').count(),2,'Two candidates at C initially');
  // Native picker chrome is outside the document. Observe the activation
  // directly while keeping the real select control available to Playwright.
  await apex.evaluate(n=>{n.showPicker=()=>{n.dataset.pickerOpened='true'}});
  const nodeA=tile.locator('.sky-configuration-vertex-host[data-node-label="A"]');
  await act(nodeA);
  assert.equal(await apex.getAttribute('data-picker-opened'),'true','Diagram node invokes the existing picker');
  const before=await page.evaluate(()=>document.querySelector('.sky-foundation-wheel').dataset.configurationFocus);
  await apex.selectOption('A:moon');
  await page.waitForFunction(before=>document.querySelector('.sky-foundation-wheel').dataset.configurationFocus!==before,before);
  assert.equal(await nodes.nth(2).locator('select').count(),0,'Incompatible Jupiter drops off after choosing Moon');
  assert.match(await nodes.nth(2).innerText(),/Mercury/);
  const read=()=>page.evaluate(()=>{
    const w=document.querySelector('.sky-foundation-wheel');
    return {placements:[...w.querySelectorAll('[data-layer="placements"] [data-placement].is-configuration-result-kept')].map(n=>n.dataset.placement),aspects:[...w.querySelectorAll('[data-layer="aspects"] .sky-foundation-aspect:not(.sky-foundation-aspect-hit).is-configuration-result-kept')].map(n=>n.dataset.aspect),houses:w.querySelectorAll('.sky-foundation-house-sector.is-configuration-result-kept').length,signs:w.querySelectorAll('.sky-foundation-sign-sector.is-configuration-result-kept').length};
  });
  const full=await read();console.log(width,'full',full);assert.equal(full.aspects.length,3);assert.ok(full.placements.includes('moon'));assert.ok(!full.placements.includes('sun'));
  const edge=tile.locator('[data-configuration-aspect]').first();
  await act(edge);
  await page.waitForFunction(()=>document.querySelector('.sky-configuration-constituents .is-inline-expanded'));
  const narrow=await read();console.log(width,'narrow',narrow);
  await page.waitForTimeout(150);
  const opacity=await page.evaluate(()=>{
    const lines=[...document.querySelectorAll('.sky-foundation-wheel [data-layer="aspects"] .sky-foundation-aspect:not(.sky-foundation-aspect-hit)')].filter(n=>getComputedStyle(n).display!=='none');
    return {wheel:document.querySelector('.sky-foundation-wheel').getAttribute('class'),mounted:document.querySelector('#skyFoundationWheelMount>.sky-foundation-wheel')!==null,first:lines[0]?.outerHTML.slice(0,400),kept:lines.filter(n=>n.classList.contains('is-configuration-result-kept')).map(n=>Number(getComputedStyle(n).opacity)),dim:lines.filter(n=>!n.classList.contains('is-configuration-result-kept')).map(n=>Number(getComputedStyle(n).opacity))};
  });
  assert.ok(opacity.kept.every(x=>x>.9)&&opacity.dim.length&&opacity.dim.every(x=>x<.2),JSON.stringify(opacity));
  assert.equal(narrow.aspects.length,1);assert.equal(new Set(narrow.placements).size,2);assert.ok(narrow.houses<=2&&narrow.signs<=2);
  await act(edge);
  await page.waitForFunction(()=>!document.querySelector('.sky-configuration-constituents .is-inline-expanded')&&document.querySelector('.sky-configuration-result-tile.is-expanded')&&document.querySelectorAll('#skyFoundationWheelMount>.sky-foundation-wheel [data-layer="aspects"] .sky-foundation-aspect:not(.sky-foundation-aspect-hit).is-configuration-result-kept').length===3);
  assert.deepEqual(await read(),full);
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
