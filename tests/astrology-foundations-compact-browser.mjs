import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader']});
try{
 for(const viewport of [{width:1536,height:684},{width:1366,height:768},{width:1280,height:900},{width:390,height:844}]){
  const mobile=viewport.width<600;
  const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
  const page=await context.newPage(),errors=[],layoutFailures=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:'node_modules/suncalc/suncalc.js',contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/three@0.180.0/+esm',r=>r.fulfill({body:'export * from "http://127.0.0.1:4173/node_modules/three/build/three.module.js";',contentType:'application/javascript',headers:{'access-control-allow-origin':'*'}}));
  await page.goto('http://127.0.0.1:4173/astrology-foundations.html',{waitUntil:'domcontentloaded'});
  await page.locator('[data-kind="angles"]').waitFor();
  await page.waitForFunction(()=>document.querySelector('#menuButton'));
  const grid=page.locator('#foundationGrid'),act=async l=>mobile?l.tap():l.click();
  async function tab(kind){await act(page.locator('.foundation-tabs [data-kind="'+kind+'"]'));await page.waitForFunction(kind=>document.querySelector('.foundation-page').dataset.foundationKind===kind,kind);}
  async function layout(kind){
    await page.evaluate(()=>scrollTo(0,0));
    const g=await page.evaluate(()=>({bottom:document.querySelector('#foundationGrid').getBoundingClientRect().bottom,width:document.documentElement.scrollWidth,viewport:innerWidth,gridWidth:document.querySelector('#foundationGrid').getBoundingClientRect().width,overflow:[...document.querySelectorAll('#foundationGrid *')].filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&r.height>0&&r.right>innerWidth+2&&getComputedStyle(n).position!=='absolute'&&n.tagName!=='path'}).slice(0,8).map(n=>n.className?.baseVal??n.className??n.tagName)}));
    console.log('Layout',kind,viewport.width,viewport.height,JSON.stringify(g));
    if(g.width>g.viewport+1)layoutFailures.push(kind+' horizontal page overflow');
    if(!mobile&&viewport.height>=768&&g.bottom>viewport.height+1)layoutFailures.push(kind+' below fold: '+g.bottom);
    if(viewport.height===684&&['houses','signs','planets'].includes(kind)&&g.bottom>viewport.height+1)layoutFailures.push(kind+' below short fold: '+g.bottom);
    if(kind==='systems'&&g.overflow.includes('hs-span-table'))layoutFailures.push('House cusp table clipped');
  }
  async function glyphBounds(kind,expected){
    await page.waitForFunction(({kind,expected})=>{
      const tiles=[...document.querySelectorAll('#foundationGrid .flip-tile')];
      return tiles.length===expected&&tiles.every(tile=>tile.querySelectorAll('.flip-front svg.foundation-tile-glyph .relphi-canonical-glyph[data-relphi-atomic-commit="true"]').length===1);
    },{kind,expected},{timeout:15000});
    const bounds=await page.evaluate(()=>[...document.querySelectorAll('#foundationGrid .flip-tile')].map(tile=>{
      const face=tile.querySelector('.flip-front'),svg=face.querySelector('svg.foundation-tile-glyph'),art=svg.querySelector('.relphi-canonical-glyph');
      const f=face.getBoundingClientRect(),s=svg.getBoundingClientRect(),a=art.getBoundingClientRect(),back=tile.querySelector('.flip-back');
      return {id:svg.dataset.canonicalGlyphId,face:[f.width,f.height],svg:[s.width,s.height],art:[a.width,a.height],margin:Math.min(s.left-f.left,f.right-s.right,s.top-f.top,f.bottom-s.bottom),artMargin:Math.min(a.left-s.left,s.right-a.right,a.top-s.top,s.bottom-a.bottom),backFits:back.scrollHeight<=back.clientHeight+1&&back.scrollWidth<=back.clientWidth+1,visible:getComputedStyle(art).visibility==='visible'};
    }));
    for(const b of bounds){
      assert.ok(b.visible&&Math.min(...b.art)>8,kind+' missing or tiny glyph '+JSON.stringify(b));
      assert.ok(Math.max(...b.svg)<=64&&b.margin>=2&&b.artMargin>=-0.75,kind+' clipped/oversize glyph '+JSON.stringify(b));
      assert.ok(b.backFits,kind+' clipped interpretation '+JSON.stringify(b));
    }
    console.log('PASS canonical glyph bounds',kind,viewport.width,JSON.stringify(bounds));
  }
  for(const kind of ['houses','signs','planets']){
    await tab(kind);
    const tiles=grid.locator('.flip-tile');assert.ok(await tiles.count()>=10);
    await act(tiles.first());assert.ok(await tiles.first().evaluate(n=>n.classList.contains('is-flipped')));
    await act(tiles.first());await page.waitForTimeout(500);if(kind!=='houses')await glyphBounds(kind,kind==='signs'?12:10);await layout(kind);
    if(kind==='signs'){
      await act(grid.locator('[data-element="Fire"]'));assert.equal(await grid.locator('.element-active').count(),3);await glyphBounds('signs-filtered',12);
      await act(grid.locator('[data-element="Fire"]'));await glyphBounds('signs-reset',12);
      if(!mobile){await act(grid.locator('[data-hemisphere-toggle]'));await glyphBounds('signs-south',12);await act(grid.locator('[data-hemisphere-toggle]'));await glyphBounds('signs-north',12);}
      const reference=grid.locator('.foundation-reference');await act(reference.locator('summary'));assert.equal(await reference.locator('.zodiac-sign-foundation').count(),12);await act(reference.locator('summary'));
    }
  }
  await tab('moon');await layout('moon');
  await grid.locator('#moonPhaseSlider').fill('500');assert.match(await grid.locator('#moonPhaseTitle').innerText(),/Full Moon/i);await act(grid.locator('#moonHemisphereToggle'));
  await act(grid.locator('.moon-calendar-drawer summary'));assert.ok(await grid.locator('#moonYearInput').isVisible());await act(grid.locator('.moon-calendar-drawer summary'));
  await tab('aspects');await act(grid.locator('[data-jump="3"]'));await layout('aspects');
  await act(grid.locator('[data-aspect-mode="left"]'));await grid.locator('#aspectStartInput').fill('120');await act(grid.locator('#aspectStartApply'));await grid.locator('#aspectOrbSize').fill('5');assert.match(await grid.locator('#aspectPointReadout').innerText(),/Leo/);await layout('aspects-left');
  await tab('tonic');await act(grid.locator('[data-tonic-jump="1"]'));await layout('tonic');
  await act(grid.locator('.foundation-reference summary'));assert.ok(await grid.locator('.tonic-card').count()>0);await act(grid.locator('.foundation-reference summary'));
  await tab('ancient');await layout('ancient');
  const drawers=grid.locator('.tool-drawer');assert.equal(await drawers.count(),5);
  for(let i=1;i<5;i++){await act(drawers.nth(i).locator('summary'));assert.equal(await grid.locator('.tool-drawer[open]').count(),1);await layout('ancient-'+i)}
  await grid.locator('#ropeUnit').fill('40');assert.match(await grid.locator('#ropeTotalOut').innerText(),/480/);
  await tab('orders');await layout('orders');
  await act(grid.locator('[data-order="2"]'));await act(grid.locator('[data-planet-next]'));await layout('orders-sidereal');
  await tab('wheel');await layout('wheel');await act(grid.locator('[data-wheel-filter="Fire"]').first());assert.equal(await grid.locator('.zw-mini-table tbody tr').count(),3);await layout('wheel-fire');await act(grid.locator('[data-wheel-ruler-filter="Venus"]'));assert.equal(await grid.locator('.zw-mini-table tbody tr').count(),2);
  await tab('angles');await grid.locator('#vaThreeStage canvas').waitFor({timeout:20000});await layout('angles');await act(grid.locator('[data-va-focus="meridian"]'));await grid.locator('#vaLatitude').fill('25');await act(grid.locator('[data-va-rotate="left"]'));await act(grid.locator('.va-family summary'));assert.equal(await grid.locator('.va-family-card').count(),3);await act(grid.locator('#vaOpenCampanus'));await grid.locator('[data-system="Campanus"][aria-pressed="true"]').waitFor();await layout('systems');
  assert.deepEqual(errors,[]);assert.deepEqual(layoutFailures,[]);console.log('PASS all eleven Foundations tabs, controls and references',viewport.width,viewport.height);
  await context.close();
 }
}finally{await browser.close()}
