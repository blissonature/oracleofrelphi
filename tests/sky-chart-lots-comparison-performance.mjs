import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const raw={Sun:195,Moon:118.42,Mercury:206.17,Venus:169.88,Mars:167.87,Jupiter:307.15,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:168.38,Descendant:348.38,Midheaven:76.28,IC:256.28,Chiron:74.48,'North Node':40.3,'South Node':220.3,Lilith:44.23,'Part of Fortune':244.97,Vertex:330.33};
function sky(slot,offset){
 const asc=168.38+offset,cusps=Array.from({length:12},(_,i)=>(asc+i*30)%360);
 return {name:'Fixture '+slot,calcProfile:{source:'where-when-v3',dateTime:'1990-10-08T12:00',instant:'1990-10-08T12:00:00Z',latitude:40,longitude:170,location:'Birthplace',timeZone:'UTC',houseSystem:'porphyry',houseCusps:cusps},houseCusps:cusps,placements:Object.fromEntries(Object.entries(raw).map(([name,longitude])=>[name,{name,longitude:(longitude+offset)%360}]))};
}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [1280,390]){
  const mobile=width===390,page=await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(60000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
  await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b))},{a:sky('A',0),b:sky('B',6)});
  await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy=false]');
  const act=l=>mobile?l.tap():l.click();
  const rowSelector='#skyFoundationRelationshipList>.sky-foundation-relationship-row';
  await page.locator(rowSelector).first().waitFor({state:'attached'});
  const timings=[];
  for(const slot of ['A','B']){
   const card=page.locator('#skyFoundation'+slot),check=card.locator('[data-show-hermetic-lots="'+slot+'"]');
   if(!await check.isVisible())await act(card.locator('[data-sky-drawer-tab=placements]'));
   const start=Date.now();await act(check);
   await page.waitForFunction(slot=>!!document.querySelector('#skyFoundationWheelMount [data-layer=placements] [data-sky="'+slot+'"][data-placement="part-of-spirit"]')&&[...document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row')].some(row=>['left','right'].some(side=>row.dataset[side+'Sky']===slot&&row.dataset[side+'Placement']==='part-of-spirit')),slot);
   timings.push(Date.now()-start);
  }
  await page.waitForTimeout(600);
  const stats=await page.evaluate(sel=>{const rows=[...document.querySelectorAll(sel)];return{total:rows.length,painted:rows.filter(r=>r.querySelector('[data-relationship-glyph-owner]')).length}},rowSelector);
  assert.ok(stats.total>400);assert.ok(stats.painted<stats.total/2,'Offscreen relationship glyphs must stay unpainted: '+JSON.stringify(stats));
  // The shared painter must still hydrate scrolled-in glyphs in their own sky color.
  const target=page.locator(rowSelector+':not([hidden])[data-relationship-mode="B-B"]').filter({visible:true}).last();
  await target.scrollIntoViewIfNeeded();
  await target.locator('.sky-foundation-relationship-glyph--left [data-relationship-canonical-host]').waitFor({state:'attached'});
  assert.match(await target.locator('.sky-foundation-relationship-glyph--left').getAttribute('data-template-key'),/#2462d0/);
  const host=page.locator('#skyFoundationWheelMount [data-layer=placements] [data-sky=A][data-placement="part-of-victory"]');
  await act(host);
  await page.locator('.sky-wheel-sector-description').filter({hasText:'Part of Victory'}).waitFor({state:'visible'});
  assert.deepEqual(errors,[]);
  console.log(JSON.stringify({width,lotToggleMs:timings,...stats}));
  await page.close();
 }
}finally{await browser.close()}
