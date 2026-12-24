import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const placement=(name,longitude)=>{const value=((longitude%360)+360)%360,sign=Math.floor(value/30),within=value-sign*30,degree=Math.floor(within),minute=Math.floor((within-degree)*60);return{name,longitude:value,sign:SIGNS[sign],degree,minute,second:0}};
function sample(name,offset,profile){
  const asc=(168.38+offset)%360,cusps=Array.from({length:12},(_,index)=>(asc+index*30)%360);
  const raw={Sun:0,Moon:120.5,Mercury:267.1,Venus:242.5,Mars:167.87,Jupiter:78.38,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:168.38,Descendant:348.38,Midheaven:76.28,IC:256.28,Chiron:26.3,"North Node":40.3,"South Node":220.3,Lilith:44.23,"Part of Fortune":244.97,Vertex:330.33};
  return{name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{...profile,houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,placement(key,value+offset)]))};
}
const skyA=sample('Alpha sky',0,{dateTime:'1985-10-08T04:37',instant:'1985-10-08T08:37:00.000Z',location:'Malden, Massachusetts, United States',locationQuery:'Malden, MA',timeZone:'America/New_York',latitude:42.4251,longitude:-71.0662});
const skyB=sample('Beta sky',29.27,{dateTime:'2026-09-09T21:00',instant:'2026-09-10T03:00:00.000Z',location:'Salt Lake City, Utah, United States',locationQuery:'Salt Lake City, UT',timeZone:'America/Denver',latitude:40.7608,longitude:-111.891});



const browser=await chromium.launch();
try{
 for(const width of [1440,390])for(const mode of ['single','comparison']){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:1});
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({mode,a,b})=>{
    localStorage.setItem('relphiSkyChartA',JSON.stringify(a));
    localStorage.setItem('relphiSkyChartLastModeV1',mode);
    localStorage.setItem('relphiSkyHarmonicWindowV1','12');
    if(mode==='comparison')localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
  },{mode,a:skyA,b:skyB});
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  await page.locator('#skyResultsConfigurationsTab').click();
  const panel=page.locator('#skyFoundationConfigurations'),selector=panel.locator('.sky-configuration-selector'),helper=panel.locator('[data-configuration-harmonic-show-more]');
  if(!(await selector.evaluate(n=>n.open)))await selector.locator('summary').click();
  const master=selector.locator('[data-configuration-row="all"] [data-configuration-scope="all"]');
  await master.check();
  await page.waitForFunction(()=>window.RelphiAspectConfigurations?.selectedPatterns().length>0);
  const read=()=>page.evaluate(()=>({current:window.RelphiHarmonicOrb.getWindow(),detectedWindow:window.RelphiAspectConfigurations.harmonicWindow,patterns:window.RelphiAspectConfigurations.selectedPatterns().map(p=>({key:p.key,phase:p.maxPhase})),inevitable:window.RelphiSkyAspectEligibility.inevitableEnabled(),controls:[...document.querySelectorAll('[data-harmonic-window-input]')].map(n=>n.value)}));
  const inevitable=panel.locator('.sky-configuration-inevitable-helper');
  await inevitable.waitFor({state:'visible'});
  assert.ok((await inevitable.textContent()).includes('Enable Inevitable'));
  const helperStyles=await inevitable.evaluate(n=>({border:getComputedStyle(n).borderTopStyle,width:n.getBoundingClientRect().width}));
  assert.equal(helperStyles.border,'dashed','Inevitable uses shared helper style');
  await inevitable.click();
  await page.waitForFunction(()=>window.RelphiSkyAspectEligibility.inevitableEnabled()&&document.querySelector('.sky-configuration-inevitable-helper').hidden);
  assert.equal(await page.locator('[data-aspect-inevitable]').isChecked(),true,'Aspects checkbox shares setting');
  await page.evaluate(()=>window.RelphiSkyAspectEligibility.setInevitable(false));
  await inevitable.waitFor({state:'visible'});
  const ceiling=await read();
  assert.equal(ceiling.current,12);
  assert.ok(ceiling.patterns.some(p=>p.phase>1.25),'Fixture must contain additional configurations');
  assert.equal(await helper.isVisible(),false,'No more at ceiling');
  await page.evaluate(()=>window.RelphiHarmonicOrb.setWindow(1.25));
  await page.waitForFunction(()=>window.RelphiAspectConfigurations?.harmonicWindow===1.25);
  // Each actual click must reveal at least one new configuration, exactly the
  // count from the canonical ceiling detection, while keeping Inevitable unchanged.
  let clicks=0;
  while(true){
    const before=await read(),remaining=ceiling.patterns.filter(p=>p.phase>before.current+1e-8);
    if(!remaining.length){assert.equal(await helper.isVisible(),false);break;}
    const next=Math.max(Math.floor(before.current)+1,Math.ceil(Math.min(...remaining.map(p=>p.phase))-1e-8));
    assert.ok(await helper.isVisible(),'Reveal helper visible for remaining matches');
    assert.ok(await helper.evaluate(n=>getComputedStyle(n).borderTopStyle===(n.matches(':hover,:focus-visible')?'solid':'dashed')),'Helper border follows its shared resting and interactive styles');
    assert.equal(await helper.textContent(),remaining.length+' more beyond '+Number(before.current.toFixed(2))+'° · Increase to '+next+'°');
    if(width===390){
      const bounds=await helper.boundingBox();assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1,'Helper fits mobile viewport');
    }
    await helper.click();
    await page.waitForFunction(next=>window.RelphiAspectConfigurations?.harmonicWindow===next,next);
    const after=await read();
    assert.equal(after.current,next);
    assert.ok(after.controls.every(v=>Number(v)===next),'Shared visible Harmonic Window controls update');
    assert.equal(after.inevitable,ceiling.inevitable);
    const expected=ceiling.patterns.filter(p=>p.phase<=next+1e-8).map(p=>p.key).sort();
    assert.deepEqual(after.patterns.map(p=>p.key).sort(),expected,'Only configurations inside the new window are revealed');
    assert.ok(after.patterns.length>before.patterns.length,'Every click reveals at least one match');
    assert.ok(++clicks<=12,'Reveal steps are strictly increasing and capped');
  }
  // Clear all configuration types at a small window: no helper for deselected patterns.
  await page.evaluate(()=>window.RelphiHarmonicOrb.setWindow(1.25));
  await page.waitForFunction(()=>window.RelphiAspectConfigurations?.harmonicWindow===1.25);
  await master.uncheck();assert.equal(await helper.isVisible(),false);
  // Select only grand trines and verify no other types inflate the count.
  const grand=selector.locator('[data-configuration-row="grand-trine"] [data-configuration-scope="all"]');
  await grand.check();
  const expectedGrand=ceiling.patterns.filter(p=>p.key.startsWith('grand-trine:')&&p.phase>1.25+1e-8);
  assert.ok(expectedGrand.length>0);
  assert.equal((await helper.textContent()).split(' more')[0],String(expectedGrand.length));
  await page.locator('#skyResultsRelationshipsTab').click();
  assert.equal(await helper.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log('CONFIGURATION_HARMONIC_HELPER',JSON.stringify({mode,width,ceiling:ceiling.patterns.length,clicks,selectedGrandTrines:expectedGrand.length}));
  await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:900},isMobile:true,hasTouch:true});
 await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 await page.locator('#skyResultsConfigurationsTab').click();
 assert.equal(await page.locator('[data-configuration-harmonic-show-more]').isVisible(),false,'Learn by Sign has no Harmonic Window helper');
 await page.close();
}finally{await browser.close()}
