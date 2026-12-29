import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const cusps=[168,196,225,257,288,316,348,16,45,77,108,136];
const sky=(name,placements)=>({name,houseCusps:cusps,calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry',houseCusps:cusps},placements:Object.fromEntries(Object.entries(placements).map(([name,longitude])=>[name,{name,longitude}]))});
const a=sky('Fixture A',{Sun:196,Moon:118,Ascendant:168,Venus:169.8,Mars:169.2,Mercury:185,Pluto:195.8,Jupiter:307,Saturn:235,Uranus:254,Neptune:271});
const b=sky('Fixture B',{Sun:169,Moon:195,Mercury:196,Ascendant:168,Venus:235,Mars:118,Jupiter:307,Saturn:254,Uranus:271,Neptune:285,Pluto:304});
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
try{
 for(const width of [1280,390]){
  const mobile=width===390,context=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.addInitScript(({a,b})=>{Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async text=>{window.__houseCopyTest=text}});sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));},{a,b});
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  const act=async l=>mobile?l.tap():l.click();
  const card=page.locator('#skyFoundationA');
  const tab=card.locator('[data-sky-drawer-tab="card-hits"]');
  await tab.waitFor({state:'visible'});await act(tab);
  const model=await page.evaluate(()=>{
    const api=window.RelphiSkyCardHitsStructure,fixture=o=>Object.entries(o).map(([body,signIndex])=>({body,canonical:body.toLowerCase(),signIndex}));
    const natal=api.dispositorModel(fixture({Sun:6,Moon:3,Mercury:6,Venus:5,Mars:5,Jupiter:10,Saturn:7,Pluto:7}));
    const long=api.dispositorModel(fixture({Sun:2,Mercury:1,Venus:4}));
    return {natal,long,labels:natal.chains.map(api.dispositorLabel),actual:api.rulerSnapshot('A')};
  });
  assert.equal(model.natal.chains.find(c=>c.name==='Moon').kind,'final');
  assert.equal(model.natal.chains.find(c=>c.name==='Mercury').kind,'mutual');
  assert.equal(model.labels[5],'Jupiter → Saturn → Mars → Mercury ⇄ Venus · Mutual reception');
  assert.equal(model.long.chains.find(c=>c.name==='Sun').kind,'cycle');
  assert.equal(model.long.chains.find(c=>c.name==='Moon').kind,'unavailable');
  const chain=model.actual.disposition.chains.find(c=>c.name==='Mercury');
  assert.ok(chain.placed);
  await act(card.locator('[data-card-ruler="Mercury"]').first());
  const detail=card.locator('[data-card-ruler-detail="Mercury"]');
  await detail.waitFor({state:'visible'});
  assert.match(await detail.textContent(),/Direct dispositor/);
  assert.equal(await detail.locator('[data-card-dispositor="mercury"]').count(),1);
  await act(detail.locator('[data-card-dispositor="mercury"]'));
  const network=card.locator('.sky-card-dispositor-network');
  await network.locator('[data-card-dispositor="mercury"][aria-pressed="true"]').waitFor({state:'visible'});
  assert.ok((await network.locator('.sky-card-dispositor-selected').textContent()).startsWith('Mercury'));
  const focus=await page.evaluate(()=>({ruler:document.documentElement.dataset.skyCardRulerFocus,slot:document.documentElement.dataset.skyCardRulerSlot,kept:[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="placements"] [data-sky="A"][data-placement].sky-card-ruler-kept')].map(n=>n.dataset.placement.toLowerCase())}));
  assert.equal(focus.ruler,'Mercury');assert.equal(focus.slot,'A');assert.ok(focus.kept.includes('mercury'));assert.ok(focus.kept.every(id=>chain.ids.includes(id)));
  await act(card.locator('[data-copy-card-hits-view="rulers"]'));
  await page.waitForFunction(()=>window.__houseCopyTest?.startsWith('# Rulers'));
  const copy=await page.evaluate(()=>window.__houseCopyTest);
  assert.equal((copy.match(/^- Direct dispositor:/gm)||[]).length,7);
  assert.equal((copy.match(/^- Dispositor chain:/gm)||[]).length,7);
  assert.equal((copy.match(/^- Placements in ruled houses:/gm)||[]).length,7);
  assert.equal((copy.match(/^- Placements in ruled signs:/gm)||[]).length,7);
  assert.ok(copy.includes('## Other placement dispositor chains'));
  assert.equal(await network.locator('[data-card-dispositor="mercury"]').getAttribute('aria-pressed'),'true');
  assert.equal(await network.evaluate(n=>n.scrollWidth>n.clientWidth+2),false);
  await act(network.locator('[data-card-ruler-clear]'));
  assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-sky-card-ruler-focus')),false);
  await act(card.locator('[data-card-hits-view="houses"]'));
  assert.equal(await card.locator('.sky-card-house-toggle').count(),12);
  assert.equal(await card.locator('.sky-card-house-detail').count(),0);
  await act(card.locator('[data-card-hits-view="rulers"]'));
  assert.equal(await card.locator('[data-card-ruler]').count(),7);
  console.log(width,'Rulers disposition, focus, copy, network overflow and tab regression passed');
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
