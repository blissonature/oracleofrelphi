import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const placement=(name,longitude)=>{const value=((longitude%360)+360)%360,sign=Math.floor(value/30),within=value-sign*30,degree=Math.floor(within),minute=Math.floor((within-degree)*60);return{name,longitude:value,sign:SIGNS[sign],degree,minute,second:0}};
function sample(name,offset,profile){
  const asc=(168.38+offset)%360,cusps=Array.from({length:12},(_,index)=>(asc+index*30)%360);
  const raw={Sun:0,Moon:60,Mercury:267.1,Venus:210,Mars:167.87,Jupiter:146.8,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:168.38,Descendant:348.38,Midheaven:76.28,IC:256.28,Chiron:26.3,"North Node":40.3,"South Node":220.3,Lilith:44.23,"Part of Fortune":244.97,Vertex:330.33};
  return{name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{...profile,houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(raw).map(([key,value])=>[key,placement(key,value+offset)]))};
}
const skyA=sample('Alpha sky',0,{dateTime:'1985-10-08T04:37',instant:'1985-10-08T08:37:00.000Z',location:'Malden, Massachusetts, United States',locationQuery:'Malden, MA',timeZone:'America/New_York',latitude:42.4251,longitude:-71.0662});
const skyB=sample('Beta sky',29.27,{dateTime:'2026-09-09T21:00',instant:'2026-09-10T03:00:00.000Z',location:'Salt Lake City, Utah, United States',locationQuery:'Salt Lake City, UT',timeZone:'America/Denver',latitude:40.7608,longitude:-111.891});


const browser=await chromium.launch();
try {
 for(const width of [1440,390]) for(const mode of ['learn','single','comparison']){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,deviceScaleFactor:1});
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(({mode,a,b})=>{
   if(mode!=='learn'){localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartLastModeV1',mode);}
   if(mode==='comparison')localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
  },{mode,a:skyA,b:skyB});
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  const wheel=page.locator('#skyFoundationWheelMount>.sky-foundation-wheel');
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  await wheel.locator('[data-layer="aspects"]>.sky-foundation-aspect').first().waitFor({state:'attached'});
  const read=()=>wheel.evaluate(w=>{
   const ink=w.querySelector('[data-wheel-aspect-ink]');
   const native=w.querySelector('[data-layer="aspects"]');
   const config=w.querySelector('[data-layer="configurations"]');
   const visible=n=>getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden';
   const lines=[...native.querySelectorAll('.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')].filter(visible);
   const overlays=[...config?.querySelectorAll('.sky-chart-configuration-line')||[]].filter(visible);
   return {learn:w.dataset.skyExperience==='learn',opacity:ink&&Number(getComputedStyle(ink).opacity),focus:w.classList.contains('has-filter-focus'),isolated:w.classList.contains('has-isolation'),shared:native.parentNode===ink&&(!config||config.parentNode===ink),lines:lines.length,overlay:overlays.length,
    lineStyles:[...new Set(lines.map(n=>[getComputedStyle(n).opacity,getComputedStyle(n).strokeWidth].join('/')))],overlayStyles:[...new Set(overlays.map(n=>getComputedStyle(n).strokeWidth))]};
  });
  await page.waitForTimeout(1200);
  const initial=await read();
  const cap=mode==='learn'?1:width===390?.76:.80;
  console.log('ASPECT_INK',JSON.stringify({mode,width,initial}));
  assert.equal(initial.learn,mode==='learn');
  assert.equal(initial.opacity,cap,'Ordinary aspect ink uses the calibrated opacity budget');
  assert.ok(initial.shared&&initial.lines>0,'Native and configuration strokes share one compositing surface');
  assert.ok(initial.lineStyles.every(style=>style.endsWith('/2.1px')),'Existing line weight preserved');
  if(mode!=='learn'){
   await page.locator('#skyResultsConfigurationsTab').click();
   const selector=page.locator('#skyFoundationConfigurations .sky-configuration-selector');
   if(!(await selector.evaluate(n=>n.open)))await selector.locator('summary').click();
   const all=selector.locator('[data-configuration-row="all"] [data-configuration-scope="all"]');
   await all.check();
   await wheel.locator('[data-layer="configurations"] .sky-chart-configuration-line').first().waitFor({state:"attached",timeout:15000});
   await page.waitForTimeout(900);
   const config=await read();
   console.log('CONFIGURATION_INK',JSON.stringify({mode,width,config}));
   assert.ok(config.overlay>0&&config.shared,'Selected configurations share the ink surface');
   assert.equal(config.opacity,cap,'Overlapping configuration lines cannot exceed the resting ink budget');
   assert.ok(config.overlayStyles.every(s=>s==='2.1px'));
   await page.locator('#skyResultsRelationshipsTab').click();
   await page.locator('[data-aspect-filter-toggle]').click();
   const menu=page.locator('#skyChartAspectPopover');
   const group=id=>menu.locator('[data-aspect-matrix-scope="all"][data-aspect-matrix-aspect="group:'+id+'"]');
   for(const id of ['minor','harmonic']){if(!(await group(id).isChecked()))await group(id).check();await group(id).uncheck();}
   await page.locator('[data-aspect-filter-toggle]').click();
   await page.waitForTimeout(900);
   const focused=await read();console.log('FILTER_INK',JSON.stringify({mode,width,focused}));
   assert.equal(focused.opacity,cap,'Semantic Focus cannot restore harsh full opacity');
   assert.ok(focused.lines>0);
  }
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close()}
