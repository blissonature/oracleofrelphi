import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(name,asc,mc,points)=>({name,calcProfile:{instant:'2026-12-12T18:00:00Z',dateTime:'2026-12-12T11:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:195,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:asc,Midheaven:mc, ...points}).map(([name,longitude])=>[name,{name,longitude}]))});
const a=sky('Taurus cusp',168+22/60,76+16/60,{Uranus:70.5,Jupiter:142});
const b=sky('Pisces wrap',75,330,{Uranus:4,Moon:120});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const mobile=viewport.width<620,context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack||e.message));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a,b});
  await page.goto(process.env.RELPHI_PREVIEW||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
  for(const slot of ['A','B']){
   const panel=page.locator('#skyFoundation'+slot);
   const drawer=panel.locator('[data-sky-drawer="card-hits"]');
   if(!await drawer.evaluate(n=>n.open))await panel.locator('[data-sky-drawer-tab="card-hits"]').click();
   const copied=async button=>{await page.evaluate(()=>navigator.clipboard.writeText(''));await button.click();await page.waitForFunction(()=>navigator.clipboard.readText().then(t=>t.length>0));return page.evaluate(()=>navigator.clipboard.readText())};
   await panel.locator('[data-card-hits-view="rulers"]').click();
   const allRulers=panel.locator('[data-card-scheme-copy="rulers"][data-card-scheme-value="all"]');
   const allText=await copied(allRulers);
   assert.equal((allText.match(/^## /gm)||[]).length,7);
   await panel.locator('[data-card-ruler="Venus"]').click();
   const detail=panel.locator('[data-card-ruler-detail="Venus"]');
   await detail.waitFor({state:'visible'});
   await page.waitForFunction(slot=>{const nodes=[...document.querySelectorAll('#skyFoundation'+slot+' [data-card-ruler-detail="Venus"] [data-relphi-card-sign]')];return nodes.length>0&&nodes.every(n=>n.dataset.relphiCardSignHydrated==='true'&&n.querySelector('svg'))},slot);
   const glyphs=await detail.locator('[data-relphi-card-sign]').evaluateAll(nodes=>nodes.map(n=>({host:n.getBoundingClientRect().width,svg:n.querySelector('svg')?.getBoundingClientRect().width})));
   assert.ok(glyphs.length>0&&glyphs.every(g=>g.host>=27&&g.svg>=27),JSON.stringify(glyphs));
   const singleRuler=await copied(detail.locator('[data-card-scheme-copy="rulers"][data-card-scheme-value="Venus"]'));
   assert.match(singleRuler,/## Venus/);assert.match(singleRuler,/Signs: Taurus, Libra/);
   assert.equal((singleRuler.match(/^## /gm)||[]).length,1);
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.skyCardRulerFocus),'Venus');
   assert.ok((await copied(allRulers)).includes(singleRuler.split('\n\n').slice(1).join('\n\n')));
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.skyCardRulerFocus),'Venus');
   console.log('PASS ruler glyphs, individual and complete clipboard, stable focus '+slot+' '+viewport.width);
   await panel.locator('[data-card-hits-view="houses"]').click();
   await panel.locator('[data-card-house-toggle="9"]').waitFor({state:'visible'});
   // Every expanded row must begin on the very same cusp as the wheel and its toggle.
   const rows=await panel.locator('.sky-card-house-row').evaluateAll((rows,slot)=>rows.map(row=>{
    const h=Number(row.dataset.houseNumber),wheel=document.querySelector('#skyFoundationWheelMount [data-layer="'+slot.toLowerCase()+'-houses"] [data-house="'+h+'"][data-house-cusp-start]'),first=row.querySelector('.sky-card-house-span');
    const cusp=Number(row.dataset.houseCusp),next=Number(row.dataset.houseNextCusp);
    return {h,cusp,next,wheel:wheel?Number(wheel.dataset.houseCuspStart):null,sign:first?.dataset.houseSignSpan,role:first?.querySelector('[data-card-house-detail-role="ruler"] .sky-card-house-progressive-name')?.textContent,first:first?.dataset.houseCuspSpan,rulers:row.querySelectorAll('[data-card-house-detail-role="ruler"]').length,range:row.querySelector('.sky-card-house-toggle-range')?.getAttribute('aria-label'),heading:first?.querySelector('.sky-card-house-span-heading')?.textContent};
   }),slot);
   const signs=['aries','taurus','gemini','cancer','leo','virgo','libra','scorpio','sagittarius','capricorn','aquarius','pisces'],rulers=['Mars','Venus','Mercury','Moon','Sun','Mercury','Venus','Mars','Jupiter','Saturn','Saturn','Jupiter'];
   assert.equal(rows.length,12);
   for(const row of rows){assert.ok(row.wheel!==null&&Math.abs(row.wheel-row.cusp)<1e-5,JSON.stringify(row));assert.equal(row.sign,signs[Math.floor(row.cusp/30)]);assert.equal(row.role,rulers[Math.floor(row.cusp/30)]);assert.equal(row.first,'true');assert.equal(row.rulers,1);assert.equal(row.heading.split(' → ')[0],row.range.split(' to ')[0]);}
   const allHouses=panel.locator('[data-card-scheme-copy="houses"][data-card-scheme-value="all"]');
   const allHouseText=await copied(allHouses);
   assert.equal((allHouseText.match(/^## House /gm)||[]).length,12);
   assert.equal(await panel.locator('[data-card-house-toggle][aria-expanded="true"]').count(),0);
   if(slot==='A'){
    const ninth=panel.locator('[data-house-number="9"]');
    await ninth.locator('[data-card-house-toggle="9"]').click();
    await ninth.locator('.sky-card-house-detail').waitFor({state:'visible'});
    const cusp=ninth.locator('[data-house-cusp-span="true"]'),gemini=ninth.locator('[data-house-sign-span="gemini"]');
    assert.match(await cusp.locator('.sky-card-house-span-heading').innerText(),/^16°58′ Taurus/);
    assert.equal(await cusp.locator('[data-card-house-detail-role="ruler"] .sky-card-house-progressive-name').innerText(),'Venus');
    assert.equal(await cusp.locator('[data-card-house-detail-role="sign"] .sky-card-house-progressive-name').innerText(),'Taurus');
    assert.match(await cusp.locator('[data-card-house-detail-role="ruler"] img').getAttribute('src'),/the_empress\.webp$/);
    assert.match(await cusp.locator('[data-card-house-detail-role="sign"] img').getAttribute('src'),/the_hierophant\.webp$/);
    assert.equal(await cusp.locator('.sky-card-house-no-placements').innerText(),'No placements');
    assert.equal(await gemini.locator('[data-card-house-detail-role="sign-ruler"] .sky-card-house-progressive-name').innerText(),'Mercury');
    assert.match(await gemini.locator('.sky-card-house-detail-row-decan').innerText(),/Nine of Swords/);
    assert.match(await gemini.locator('.sky-card-house-detail-row-decan').innerText(),/Mars/);
    const singleHouse=await copied(ninth.locator('[data-card-scheme-copy="houses"][data-card-scheme-value="9"]'));
    assert.match(singleHouse,/## House 9/);assert.match(singleHouse,/House ruler: Venus/);assert.match(singleHouse,/Cusp sign: Taurus/);assert.match(singleHouse,/Sign ruler: Mercury/);assert.match(singleHouse,/Nine of Swords/);assert.match(singleHouse,/Face lord: Mars/);
    assert.equal((singleHouse.match(/^## House /gm)||[]).length,1);
    assert.ok(allHouseText.includes(singleHouse.split('\n\n').slice(1).join('\n\n')));
    assert.equal(await ninth.locator('[data-card-house-toggle="9"]').getAttribute('aria-expanded'),'true');
    await copied(allHouses);
    assert.equal(await ninth.locator('[data-card-house-toggle="9"]').getAttribute('aria-expanded'),'true');
    console.log('PASS house individual and complete clipboard, stable disclosure '+viewport.width);
    await cusp.locator('[data-card-house-detail-role="ruler"] .sky-card-house-progressive-name').click();
    await cusp.locator('[data-card-house-detail-role="ruler"] .sky-card-house-progressive-referent').waitFor({state:'visible'});
    await ninth.locator('[data-card-house-toggle="9"]').click();
    await ninth.locator('.sky-card-house-detail').waitFor({state:'hidden'});
   }
   if(slot==='B'){
    const first=panel.locator('[data-house-number="1"]');
    await first.locator('[data-card-house-toggle="1"]').click();
    const single=await copied(first.locator('[data-card-scheme-copy="houses"][data-card-scheme-value="1"]'));
    assert.match(single,/^# Sky B/);assert.match(single,/## House 1/);
    assert.ok(allHouseText.includes(single.split('\n\n').slice(1).join('\n\n')));
    assert.equal(await first.locator('[data-card-house-toggle="1"]').getAttribute('aria-expanded'),'true');
   }
   console.log('PASS cusp ruler parity, all 12 houses, '+slot+' '+viewport.width);
  }
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
