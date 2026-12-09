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


const browser=await chromium.launch();
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport,hasTouch:viewport.width<700});
  await page.addInitScript(({a,b})=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));localStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a,b});
  await page.goto('https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+process.env.GITHUB_SHA,{waitUntil:'domcontentloaded',timeout:60000});
  const nav=page.locator('#skyChartBrandPanel .sky-mode-icons');
  await nav.waitFor({state:'visible'});
  assert.equal(await nav.locator('button').count(),3);
  assert.equal(await page.locator('#skyChartBrandPanel button:not([data-sky-experience])').count(),0);
  const alignment=await nav.evaluate(n=>{const panel=n.parentElement,r=panel.getBoundingClientRect(),s=getComputedStyle(panel),b=n.getBoundingClientRect();return {inset:r.right-b.right-parseFloat(s.borderRightWidth)-parseFloat(s.paddingRight),left:b.left>=r.left,margin:parseFloat(getComputedStyle(n).marginInlineEnd)}});
  assert.ok(Math.abs(alignment.inset)<1&&alignment.left&&alignment.margin===0,'Mode controls must align with the brand content edge: '+JSON.stringify(alignment));
  await page.locator('#skyFoundationRoot[aria-busy="false"]').waitFor({timeout:60000});
  const tab=page.locator('#skyResultsConfigurationsTab'),panel=page.locator('#skyFoundationConfigurations'),selector=panel.locator('.sky-configuration-selector');
  await tab.click();
  await selector.waitFor({state:'visible'});
  assert.equal(await selector.evaluate(n=>n.open),true);
  assert.equal(await panel.locator('[data-configuration-row]').count(),11);
  assert.equal(await panel.locator('[data-configuration-inevitable]').count(),1);
  assert.equal(await page.locator('#skyChartAspectPopover [data-configuration-type],#skyChartAspectPopover [data-configuration-inevitable]').count(),0);
  assert.equal(await page.locator('.sky-chart-configuration-section').count(),1);
  const choice=panel.locator('[data-configuration-row="grand-trine"] [data-configuration-scope="A-A"]');
  await choice.check();
  assert.ok(await page.evaluate(()=>window.RelphiAspectConfigurations.matrix()['A-A'].includes('grand-trine')));
  assert.equal(await page.evaluate(()=>window.RelphiAspectConfigurations.matrix()['B-B'].includes('grand-trine')),false);
  await selector.locator('summary').click();
  assert.equal(await selector.evaluate(n=>n.open),false);
  await page.locator('#skyResultsRelationshipsTab').click();
  await tab.click();
  assert.equal(await selector.evaluate(n=>n.open),false);
  await selector.locator('summary').click();
  assert.equal(await choice.isChecked(),true);
  const all=panel.locator('[data-configuration-row="all"] [data-configuration-scope="all"]');
  await all.check();
  assert.ok(await page.evaluate(()=>Object.values(window.RelphiAspectConfigurations.matrix()).every(items=>items.length===10)));
  await page.screenshot({path:'test-results/configurations-'+viewport.width+'.png'});
  await all.uncheck();
  assert.ok(await page.evaluate(()=>Object.values(window.RelphiAspectConfigurations.matrix()).every(items=>items.length===0)));
  assert.equal(await panel.locator('.sky-configuration-results-count').textContent(),'0 matches');
  assert.equal(await panel.locator('.sky-configuration-empty').count(),0);
  console.log('PASS hosted '+viewport.width+'px: sole configuration selector in own tab; ten types, scope independence, master selection, state persistence, no obsolete instruction');
  for(const mode of ['learn','single','comparison']){
    const button=nav.locator('[data-sky-experience="'+mode+'"]');
    await button.click();
    await page.waitForFunction(mode=>window.RelphiSkyStartupMode.readMode()===mode&&document.querySelector('#skyChartBrandPanel [aria-pressed="true"]')?.dataset.skyExperience===mode,mode);
    await page.locator('#skyFoundationRoot[aria-busy="false"]').waitFor({timeout:30000});
    const edge=await nav.evaluate(n=>{const r=n.parentElement.getBoundingClientRect(),s=getComputedStyle(n.parentElement);return r.right-n.getBoundingClientRect().right-parseFloat(s.borderRightWidth)-parseFloat(s.paddingRight)});
    assert.ok(Math.abs(edge)<1,'Mode control alignment after '+mode);
  }
  console.log('PASS hosted '+viewport.width+'px: right-aligned navigation and Learn → Explore → Compare');
  await page.close();
 }
}finally{await browser.close()}
