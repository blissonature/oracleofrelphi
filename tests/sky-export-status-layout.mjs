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

const browser=await chromium.launch({headless:true});
try {
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
  const page=await context.newPage();
  await page.addInitScript(({a,b})=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));localStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a,b});
  await page.goto('https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+process.env.GITHUB_SHA,{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#skyFoundationWheelMount .sky-foundation-wheel').waitFor({state:'visible',timeout:60000});
  const copy=page.locator('#skyChartWheelCopy'),download=page.locator('#skyChartWheelExport'),status=page.locator('#skyChartExportStatus');
  await copy.waitFor({state:'visible'});
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(1000);
  const geometry=()=>page.evaluate(()=>[...document.querySelectorAll('#skyFoundationFocus,#skyFoundationFocus > .sky-chart-filter-bar,#skyFoundationFocus .sky-focus-heading-controls,#skyFoundationFocus .sky-focus-presentation,#skyChartWheelCopy,#skyChartWheelExport')].map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)}));
  const before=await geometry();
  assert.equal(await status.evaluate(n=>n.parentElement===document.body),true);
  await page.evaluate(()=>{const nodes=[...document.querySelectorAll('#skyFoundationFocus,#skyFoundationFocus > .sky-chart-filter-bar,#skyFoundationFocus .sky-focus-heading-controls,#skyFoundationFocus .sky-focus-presentation,#skyChartWheelCopy,#skyChartWheelExport')];const measure=()=>nodes.map(n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)});window.exportLayoutFrames=[];const tick=()=>{window.exportLayoutFrames.push(measure());window.exportLayoutFrameId=requestAnimationFrame(tick)};tick()});
  await copy.click();
  await status.locator('.sky-export-factoid').waitFor({state:'visible',timeout:15000});
  await page.screenshot({path:'test-results/export-factoid-'+viewport.width+'.png'});
  await page.waitForFunction(()=>document.querySelector('#skyChartExportStatus')?.textContent.includes('Wheel copied to clipboard.'),null,{timeout:90000});
  assert.deepEqual(await geometry(),before);
  await status.waitFor({state:'hidden',timeout:10000});
  const event=page.waitForEvent('download',{timeout:90000});
  await download.click();
  const file=await event;assert.match(file.suggestedFilename(),/\.png$/);
  await page.waitForFunction(()=>document.querySelector('#skyChartExportStatus')?.textContent.includes('PNG download started.'));
  assert.deepEqual(await geometry(),before);
  const frames=await page.evaluate(()=>{cancelAnimationFrame(window.exportLayoutFrameId);return window.exportLayoutFrames});
  for(const frame of frames)assert.deepEqual(frame,before,'Focus geometry changed during export');
  await page.screenshot({path:'test-results/export-download-'+viewport.width+'.png'});
  console.log('PASS hosted '+viewport.width+'px: real copy, factoid, confirmation, dismissal, PNG download, '+frames.length+' stable animation frames');
  // Test the same committed focus paths as wheel clicks, with a nonzero prior scroll.
  const list=page.locator('#skyFoundationRelationshipList');
  const bounds=()=>page.evaluate(()=>{const r=document.querySelector('#skyFoundationRelationshipList').getBoundingClientRect(),h=document.querySelector('.sky-foundation-relationships-heading').getBoundingClientRect();return [r.x,r.y,h.x,h.y,h.width,h.height].map(v=>Math.round(v*10)/10)});
  const selectors=['[data-interactive="sign"][data-sign="4"]','[data-interactive="placement"][data-placement="mercury"][data-sky="B"]','[data-interactive="house"][data-house="11"][data-sky="B"]'];
  const target=page.locator('#skyFoundationWheelMount');
  for(const selector of selectors){
    const node=target.locator(selector).first();
    await node.waitFor({state:'visible'});
    await node.scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    const before=await bounds();
    await node.press('Enter');
    await page.waitForTimeout(450);
    assert.deepEqual(await bounds(),before,'Relationship header/list shifted on '+selector);
    assert.equal(await list.evaluate(n=>n.scrollTop),0);
    const top=await list.evaluate(n=>{const row=[...n.querySelectorAll(':scope>.sky-foundation-relationship-row')].find(r=>r.getBoundingClientRect().height>0);return row?Math.round(row.getBoundingClientRect().top-n.getBoundingClientRect().top):null});
    if(top!==null)assert.ok(top>=0&&top<=12,'First matching tile must start at top: '+top);
    await page.waitForTimeout(300);
    assert.deepEqual(await bounds(),before);
    await node.press('Enter');
    await page.waitForTimeout(300);
    assert.deepEqual(await bounds(),before,'Clearing focus moved list');
  }
  console.log('PASS hosted '+viewport.width+'px: Leo, Mercury and House XI focus and clear keep relationship list anchored');
  await context.close();
 }
}finally{await browser.close()}
