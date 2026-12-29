import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const cusps=[168,196,224,252,284,316,348,16,44,72,104,136];
const sky=(name,placements)=>({name,houseCusps:cusps,calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry',houseCusps:cusps},placements:Object.fromEntries(Object.entries({...placements,Descendant:348,'Medium Coeli':72,'Imum Coeli':252}).map(([name,longitude])=>[name,{name,longitude}]))});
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
  // Check the exact-cusp assignment and the same decan split across two houses.
  const bucket=await page.evaluate(a=>window.RelphiSkyCardHitsStructure.houseDecans(a).slice(0,2).map(h=>h.cards.filter(c=>c.count).map(c=>({key:c.key,count:c.count,placements:c.placements.map(r=>r.canonical)}))),a);
  assert.deepEqual(bucket[0].find(c=>c.key==='6:1').placements,['pluto']);
  assert.deepEqual(bucket[1].find(c=>c.key==='6:1').placements,['sun']);
  for(const slot of ['A','B']){
   const card=page.locator('#skyFoundation'+slot);
   const tab=card.locator('[data-sky-drawer-tab="card-hits"]');
   await tab.waitFor({state:'visible'});await act(tab);
   await act(card.locator('[data-card-hits-view="houses"]'));
   await card.locator('[data-copy-card-hits-view="houses"]').waitFor({state:'visible'});
   assert.equal(await card.locator('.sky-card-house-toggle').count(),12);
   assert.equal(await card.locator('.sky-card-house-detail').count(),0,'No collapsed detail construction');
   assert.equal(await card.locator('.sky-card-house-row img').count(),0,'No collapsed house art');
   await act(card.locator('[data-copy-card-hits-view="houses"]'));
   await page.waitForFunction(()=>window.__houseCopyTest?.startsWith('# Houses'));
   const copy=await page.evaluate(()=>window.__houseCopyTest);
   assert.equal((copy.match(/^## House /gm)||[]).length,12);
   assert.equal((copy.match(/^- House ruler:/gm)||[]).length,12);
   assert.equal(await card.locator('.sky-card-house-detail').count(),0,'Copy must not create detail DOM');
   const house=number=>card.locator('.sky-card-house-row[data-house-number="'+number+'"]');
   const open=async number=>{const toggle=house(number).locator('[data-card-house-toggle]');if(await toggle.getAttribute('aria-expanded')!=='true')await act(toggle);await house(number).locator('.sky-card-house-detail').waitFor({state:'visible'});};
   await open(1);
   assert.equal(await card.locator('.sky-card-house-detail').count(),1,'Only the expanded house is mounted');
   const getRows=number=>house(number).locator('.sky-card-house-detail-row-decan').evaluateAll(rows=>rows.map(row=>({range:row.querySelector('.sky-card-house-decan-meta').textContent.replace(/\s+/g,' ').trim(),placements:[...row.querySelectorAll('[data-house-decan-placement]')].map(p=>({id:p.dataset.houseDecanPlacement,name:p.querySelector('.sky-card-house-decan-placement-name').textContent,coordinate:p.querySelector('.sky-card-house-decan-placement-coordinate').textContent,overflow:p.scrollWidth>p.clientWidth+1}))})));
   const rows=await getRows(1);
   console.log(width,slot,'House 1',JSON.stringify(rows));
   const virgo=rows.find(r=>r.range.startsWith('10–20° Virgo')),libra=rows.find(r=>r.range.startsWith('10–20° Libra'));
   assert.ok(virgo&&libra);
   for(const name of slot==='A'?['ascendant','venus','mars']:['ascendant','sun'])assert.ok(virgo.placements.some(p=>p.id===name),name+' is listed in its decan');
   assert.ok(libra.placements.some(p=>p.id===(slot==='A'?'pluto':'moon')));
   assert.ok(!libra.placements.some(p=>p.id===(slot==='A'?'sun':'mercury')));
   for(const r of rows)for(const p of r.placements){assert.ok(p.name);assert.match(p.coordinate,/^\d+°\d{2}′$/);assert.equal(p.overflow,false);}
   assert.equal(rows.reduce((n,r)=>n+r.placements.length,0),Number(await house(1).locator('.sky-card-house-hit-count').textContent()));
   await house(1).locator('[data-house-decan-placement] [data-relphi-house-glyph] svg').first().waitFor({state:'visible'});
   await open(2);
   assert.equal(await card.locator('.sky-card-house-detail').count(),1,'Previous detail detaches on switching houses');
   const second=await getRows(2);
   assert.ok(second.find(r=>r.range.startsWith('10–20° Libra')).placements.some(p=>p.id===(slot==='A'?'sun':'mercury')));
   // Each angle must render the registry's letter glyph, not just a populated row.
   for(const [number,id] of [[1,'asc'],[4,'ic'],[7,'dsc'],[10,'mc']]){
    await open(number);
    const glyph=house(number).locator('[data-house-decan-placement] .relphi-glyph-'+id);
    await glyph.waitFor({state:'visible'});
    const ink=await glyph.evaluate(node=>({text:node.textContent,visible:getComputedStyle(node).visibility==='visible',opacity:Number(getComputedStyle(node).opacity),width:node.getBoundingClientRect().width,height:node.getBoundingClientRect().height}));
    assert.equal(ink.text,{asc:'Asc',ic:'IC',dsc:'Dsc',mc:'MC'}[id]);
    assert.ok(ink.visible&&ink.opacity>0&&ink.width>0&&ink.height>0,slot+' '+id+' has visible canonical glyph ink');
    console.log(width,slot,'House '+number,id,JSON.stringify(ink));
   }
   await open(1);
   assert.deepEqual(await getRows(1),rows,'Reopening restores identical hit identities');
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
