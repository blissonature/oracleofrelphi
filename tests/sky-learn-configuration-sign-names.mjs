import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [1440,390,320]){
  const mobile=width<600;
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
  await page.addInitScript(()=>{localStorage.setItem('relphiSkyChartLastModeV1','learn')});
  await page.goto('http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.RelphiAspectConfigurations?.patterns?.length===75,null,{timeout:30000});
  const act=locator=>mobile?locator.tap():locator.click();
  const display=page.locator('[data-relationship-display-value]');
  await act(display);
  const menu=page.locator('#skyRelationshipDisplayPopover');
  await menu.locator('[data-shared-display-layer="names"]').check();
  await menu.locator('[data-shared-display-layer="glyphs"]').uncheck();
  await act(display);
  await act(page.locator('#skyResultsConfigurationsTab'));
  for(const type of ['kite','grand-sextile']){
   const tile=page.locator('.sky-configuration-result-tile[data-configuration-type="'+type+'"]');
   await act(tile.locator('.sky-configuration-result-summary'));
   const rows=tile.locator('.sky-configuration-match-row');
   await rows.first().waitFor();
   const geometry=await rows.evaluateAll(rows=>rows.map(row=>{
    const container=row.querySelector('.sky-configuration-match-placements'),cr=container.getBoundingClientRect();
    const participants=[...container.children].map(node=>{
      const name=node.querySelector('.sky-configuration-sign-name'),rail=node.querySelector('.sky-configuration-match-rail-sign'),medal=node.querySelector('.relphi-house-medallion');
      const r=node.getBoundingClientRect(),a=rail.getBoundingClientRect(),m=medal.getBoundingClientRect();
      const range=document.createRange();range.selectNodeContents(name);
      const lines=[...range.getClientRects()].filter(rect=>rect.width>0);
      const text=lines[0];
      return {name:name.textContent,visible:!name.hidden,lines:lines.length,inside:text&&text.left>=r.left-.5&&text.right<=r.right+.5,
       contained:r.left>=cr.left-.5&&r.right<=cr.right+.5,aligned:Math.abs((a.left+a.right)/2-(m.left+m.right)/2)<1,top:r.top,width:r.width};
    });
    return {participants,overflow:container.scrollWidth>container.clientWidth+1};
   }));
   const all=geometry.flatMap(row=>row.participants);
   assert.ok(all.some(p=>p.name==='Sagittarius'),'Fixture includes Sagittarius');
   assert.ok(geometry.every(row=>!row.overflow),JSON.stringify(geometry));
   assert.ok(all.every(p=>p.visible&&p.lines===1&&p.inside&&p.contained&&p.aligned&&p.width>=59.5),JSON.stringify(all));
   if(type==='kite'&&width>=390)assert.ok(geometry.every(row=>new Set(row.participants.map(p=>p.top)).size===1),'Four signs fit one row at desktop and regular mobile widths');
   await act(rows.last());
   assert.equal(await rows.last().evaluate(n=>n.classList.contains('is-selected')),true);
   console.log('PASS',width,type,'names unbroken, rails/medallions centered, selectable, no overflow');
   await act(tile.locator('.sky-configuration-result-summary'));
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
