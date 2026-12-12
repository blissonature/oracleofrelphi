import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function point(name,degree){const value=((degree%360)+360)%360;return{name,longitude:value,sign:signs[Math.floor(value/30)],degree:Math.floor(value%30),minute:Math.floor((value%1)*60)}}
function sky(name,offset,instant,location,lat,lon,tz){
 const asc=168.38+offset,cusps=Array.from({length:12},(_,i)=>(asc+i*30)%360);
 const points={Sun:195,Moon:118.42,Mercury:206.17,Venus:169.88,Mars:167.87,Jupiter:307.15,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:asc,Midheaven:76.28};
 return {name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{dateTime:instant.slice(0,16),instant,location,locationQuery:location,timeZone:tz,latitude:lat,longitude:lon,houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(points).map(([k,v])=>[k,point(k,v+offset)]))};
}
const a=sky('Test A',0,'1985-10-08T08:37:00Z','Malden, Massachusetts, United States',42.4251,-71.0662,'America/New_York');
const b=sky('Test B',29,'2026-10-17T12:00:00Z','Salt Lake City, Utah, United States',40.7608,-111.891,'America/Denver');



const expected={'grand-trine':4,kite:12,yod:12,'mystic-rectangle':6,'t-square':12,'grand-cross':3,'minor-grand-trine':12,'grand-sextile':2,cradle:12,'thors-hammer':0};
const browser=await chromium.launch();
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<700});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('relphiSkyChartLastModeV1','learn');localStorage.removeItem('relphiSkyChartA');localStorage.removeItem('relphiSkyChartB')});
  await page.goto('https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+process.env.GITHUB_SHA,{waitUntil:'domcontentloaded',timeout:60000});
  const nav=page.locator('#skyChartBrandPanel .sky-mode-icons');
  await nav.waitFor({state:'visible'});
  assert.equal(await nav.locator('button').count(),3);
  assert.equal(await page.locator('#skyChartBrandPanel button:not([data-sky-experience])').count(),0);
  const alignment=await nav.evaluate(n=>{const panel=n.parentElement,r=panel.getBoundingClientRect(),s=getComputedStyle(panel),b=n.getBoundingClientRect();return {inset:r.right-b.right-parseFloat(s.borderRightWidth)-parseFloat(s.paddingRight),left:b.left>=r.left,margin:parseFloat(getComputedStyle(n).marginInlineEnd)}});
  assert.ok(Math.abs(alignment.inset)<1&&alignment.left&&alignment.margin===0,'Mode controls must align with the brand content edge: '+JSON.stringify(alignment));
  await page.waitForFunction(()=>window.RelphiAspectConfigurations?.patterns?.length===75,null,{timeout:30000});
  const counts=await page.evaluate(()=>{const out=Object.fromEntries(window.RelphiAspectConfigurations.types.map(t=>[t.id,0]));for(const p of window.RelphiAspectConfigurations.patterns){out[p.type]++;if(!p.vertices.every(k=>k.startsWith('S:'))||p.maxPhase!==0)throw Error('Invalid sign graph');}return out});
  assert.deepEqual(counts,expected);
  assert.equal(await page.locator('#skyFoundationRelationshipList [data-learn-relationship="true"]').count(),66);
  await page.locator('#skyResultsConfigurationsTab').click();
  const panel=page.locator('#skyFoundationConfigurations');
  await panel.waitFor({state:'visible'});
  assert.equal(await panel.locator('h2').textContent(),'Configurations by Sign');
  assert.equal(await panel.locator('.sky-configuration-results-count').textContent(),'75 matches');
  assert.equal(await panel.locator('.sky-configuration-result-tile').count(),9);
  assert.equal(await panel.locator('[data-configuration-inevitable],[data-configuration-scope="A-A"],[data-configuration-scope="B-B"],[data-configuration-scope="A-B"]').count(),0);
  assert.equal(await page.locator('#skyChartAspectPopover [data-configuration-type]').count(),0);
  const selector=panel.locator('.sky-configuration-selector');
  if(!(await selector.evaluate(n=>n.open)))await selector.locator('summary').click();
  assert.equal(await panel.locator('[data-configuration-type="thors-hammer"][data-configuration-scope="all"]').isDisabled(),true);
  assert.match(await panel.locator('.sky-configuration-sign-lattice-note').textContent(),/135°/);
  await panel.locator('[data-configuration-row="all"] input').uncheck();
  await panel.locator('[data-configuration-row="grand-trine"] input').check();
  assert.equal(await panel.locator('.sky-configuration-results-count').textContent(),'4 matches');
  await selector.locator('summary').click();
  const tile=panel.locator('.sky-configuration-result-tile[data-configuration-type="grand-trine"]');
  await tile.locator('.sky-configuration-result-summary').click();
  await tile.locator('.sky-configuration-match-row').first().waitFor({state:'visible'});
  assert.equal(await tile.locator('.sky-configuration-match-row').count(),4);
  const wheel=page.locator('#skyFoundationWheelMount>.sky-foundation-wheel');
  await page.waitForFunction(()=>document.querySelectorAll('#skyFoundationWheelMount .sky-foundation-sign-sector.is-configuration-result-kept').length===3);
  assert.equal(await wheel.locator('.sky-foundation-house-sector.is-configuration-result-kept').count(),3);
  assert.equal(await wheel.locator('[data-layer="configurations"] .sky-chart-configuration-line.is-configuration-result-line').count(),3);
  assert.match(await tile.locator('.sky-configuration-result-interpretation').textContent(),/elemental triangle/);
  const row=tile.locator('.sky-configuration-match-row').nth(1);
  await row.click();
  assert.equal(await row.evaluate(n=>n.classList.contains('is-selected')),true);
  assert.equal(await tile.locator('.sky-configuration-result-structure,.sky-configuration-structure-toggle').count(),0);
  const before=await row.locator('.relphi-house-medallion').allTextContents();
  assert.equal(before.length,3);
  assert.ok(before.every(value=>/^\d+$/.test(value)));
  const verifyStack=async target=>{
    const checks=await target.locator('.sky-configuration-match-participant').evaluateAll(nodes=>nodes.map(n=>{
      const top=n.querySelector('.sky-configuration-match-rail-sign'),glyph=n.querySelector('.sky-configuration-match-glyph'),medal=n.querySelector('.relphi-house-medallion'),bottom=n.querySelector('.sky-configuration-match-rail-house');
      if(!top||!glyph||!medal||!bottom)return false;
      const a=top.getBoundingClientRect(),g=glyph.getBoundingClientRect(),m=medal.getBoundingClientRect(),b=bottom.getBoundingClientRect(),house=Number(n.dataset.house);
      const canonical=window.RelphiHouseMedallion.create(house);
      return top.compareDocumentPosition(glyph)&Node.DOCUMENT_POSITION_FOLLOWING
        &&g.bottom<=m.top+.5&&a.bottom<=g.top+.5&&m.bottom<=b.top+.5
        &&m.left>=a.left-.5&&m.right<=a.right+.5
        &&Math.abs((a.left+a.right)/2-(g.left+g.right)/2)<.6
        &&Math.abs((a.left+a.right)/2-(m.left+m.right)/2)<.6
        &&Math.abs((a.left+a.right)/2-(b.left+b.right)/2)<.6
        &&Math.abs((g.top+g.bottom)/2-(a.bottom+16+2))<.6
        &&Math.abs((m.top+m.bottom)/2-(b.top-16-2))<.6
        &&m.width===18&&m.height===18
        &&medal.dataset.house===n.dataset.house&&medal.textContent===String(house)
        &&medal.style.getPropertyValue('--house-color')===canonical.style.getPropertyValue('--house-color')
        &&medal.getAttribute('aria-label')===canonical.getAttribute('aria-label');
    }));
    assert.ok(checks.length>0&&checks.every(Boolean),'Every house must use the canonical medallion between the rails, below the glyph');
  };
  await verifyStack(row);
  await page.locator('[data-ascendant-step="1"]').click();
  await page.waitForFunction(previous=>{const row=document.querySelector('.sky-configuration-match-row.is-selected');return row&&JSON.stringify([...row.querySelectorAll('.relphi-house-medallion')].map(n=>n.textContent))!==JSON.stringify(previous)},before);
  assert.equal(await wheel.locator('.sky-foundation-house-sector.is-configuration-result-kept').count(),3);
  await verifyStack(tile.locator('.sky-configuration-match-row.is-selected'));
  await page.screenshot({path:'test-results/learn-configurations-'+viewport.width+'.png'});
  await selector.locator('summary').click();
  await panel.locator('[data-configuration-row="grand-trine"] input').uncheck();
  await panel.locator('[data-configuration-row="grand-sextile"] input').check();
  await selector.locator('summary').click();
  const sextile=panel.locator('.sky-configuration-result-tile[data-configuration-type="grand-sextile"]');
  await sextile.locator('.sky-configuration-result-summary').click();
  const sextileRows=sextile.locator('.sky-configuration-match-row');
  assert.equal(await sextileRows.count(),2);
  assert.equal(await sextileRows.locator('.relphi-house-medallion').count(),12);
  await verifyStack(sextileRows);
  assert.equal(await sextile.locator('.sky-configuration-result-structure,.sky-configuration-structure-toggle').count(),0);
  await sextileRows.last().scrollIntoViewIfNeeded();
  await page.screenshot({path:'test-results/grand-sextile-medallions-'+viewport.width+'.png'});
  const displayState=await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.getState());
  for(const glyphs of [true,false]){
    await page.evaluate(glyphs=>window.RelphiSkyRelationshipDisplay.setState({glyphs,names:true,referents:false}),glyphs);
    await page.waitForFunction(()=>document.querySelectorAll('.sky-configuration-match-row .sky-configuration-sign-name:not([hidden])').length===12);
    const names=await sextileRows.locator('.sky-configuration-sign-name').allTextContents();
    assert.deepEqual([...new Set(names)].sort(),[...signs].sort());
    const fits=await sextileRows.evaluateAll(rows=>rows.every(row=>{
      const placements=row.querySelector('.sky-configuration-match-placements');
      const bounds=placements.getBoundingClientRect();
      const meta=row.querySelector('.sky-configuration-match-meta').getBoundingClientRect();
      return [...placements.querySelectorAll('.sky-configuration-sign-name')].every(name=>{
        const participant=name.closest('.sky-configuration-match-participant').getBoundingClientRect();
        const range=document.createRange();range.selectNodeContents(name);
        const text=range.getBoundingClientRect();
        return range.getClientRects().length===1&&text.left>=participant.left-.5&&text.right<=participant.right+.5&&participant.right<=bounds.right+.5&&participant.right<=meta.left+.5;
      });
    }));
    assert.ok(fits,'All twelve sign names must fit on one line inside their columns, without overlapping the scope');
    await sextileRows.last().click();
    assert.ok(await sextileRows.last().evaluate(n=>n.classList.contains('is-selected')));
  }
  await page.screenshot({path:'test-results/grand-sextile-full-names-'+viewport.width+'.png'});
  await page.evaluate(state=>window.RelphiSkyRelationshipDisplay.setState(state),displayState);
  await page.locator('#skyResultsRelationshipsTab').click();
  assert.equal(await wheel.evaluate(n=>n.classList.contains('has-configuration-result-focus')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS hosted '+viewport.width+'px: exact 75 patterns, 9 types, 66 edges, no sky scope, Thor explanation, selection, 3 signs/houses/edges, Ascendant update, tab clear');
  await page.close();
 }
}finally{await browser.close()}
