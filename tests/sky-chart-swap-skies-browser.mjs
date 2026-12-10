import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const known={name:'Known Time',metadata:{savedSkyId:'known-1',savedSkyName:'Known Time'},calcProfile:{dateTime:'2026-10-20T12:00',instant:'2026-10-20T18:00:00.000Z',location:'Salt Lake City, Utah',timeZone:'America/Denver',latitude:40.76,longitude:-111.89,houseSystem:'whole-sign',timeUnknown:false},houseCusps:Array.from({length:12},(_,i)=>(150+30*i)%360),placements:Object.fromEntries(Object.entries({Sun:195,Moon:118,Mercury:208,Venus:167,Mars:225,Jupiter:330,Saturn:255,Uranus:288,Neptune:310,Pluto:270,Ascendant:165,Midheaven:75}).map(([name,longitude])=>[name,{name,longitude}]))};
const unknown={name:'Unknown Time',metadata:{savedSkyId:'unknown-1',savedSkyName:'Unknown Time'},calcProfile:{dateTime:'2026-10-21',instant:'',location:'Boston, Massachusetts',timeZone:'America/New_York',latitude:42.36,longitude:-71.06,houseSystem:'none',timeUnknown:true,moonRange:{start:{longitude:120},end:{longitude:133}}},houseCusps:[],placements:{Sun:{name:'Sun',longitude:196},Mercury:{name:'Mercury',longitude:209},Venus:{name:'Venus',longitude:168},Mars:{name:'Mars',longitude:226}}};
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:1280,height:900},{width:1024,height:768},{width:390,height:844}]){
  const mobile=viewport.width===390;
  const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage();
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.addInitScript(({known,unknown})=>{
    sessionStorage.setItem('relphiSkyChartA',JSON.stringify(known));
    sessionStorage.setItem('relphiSkyChartB',JSON.stringify(unknown));
    sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');
    localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([known,unknown]));
  },{known,unknown});
  await page.goto(process.env.RELPHI_PREVIEW||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
  await page.waitForFunction(()=>document.querySelector('#skyFoundationB .sky-foundation-row[data-placement="moon-range"]'));
  const assertCardsFirst=async()=>{
    await page.waitForSelector('#skyFoundationFocus .sky-chart-filter-bar',{state:'visible'});
    const [a,b,focus,wheel]=await Promise.all(['#skyFoundationA','#skyFoundationB','#skyFoundationFocus','#skyFoundationWheelMount'].map(s=>page.locator(s).boundingBox()));
    assert.ok(a&&b&&focus&&wheel,'Both cards, Focus and wheel visible');
    assert.ok(Math.max(a.y+a.height,b.y+b.height)<=focus.y+1,'Both Sky Cards precede Focus '+JSON.stringify({a,b,focus}));
    assert.ok(focus.y+focus.height<=wheel.y+1,'Focus precedes wheel');
    if(mobile)assert.ok(a.y+a.height<=b.y+1,'Sky A then Sky B on mobile');
    else assert.ok(Math.abs(a.y-b.y)<2&&Math.abs(a.width-b.width)<2&&a.x+a.width<=b.x+1,'Equal-width adjacent Sky Cards');
    assert.equal(await page.locator('#skyFoundationRoot').evaluate(root=>[...root.children].filter(n=>['skyFoundationA','skyFoundationB','skyFoundationComparison'].includes(n.id)).map(n=>n.id).join(',')),'skyFoundationA,skyFoundationB,skyFoundationComparison');
    console.log('PASS Sky Cards above Focus '+viewport.width+' '+JSON.stringify({a,b,focus,wheel}));
  };
  await assertCardsFirst();
  const library=await page.evaluate(()=>localStorage.getItem('relphiSkyLibraryV1'));
  const readIds=()=>page.evaluate(()=>['A','B'].map(slot=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+slot)).metadata.savedSkyId));
  assert.deepEqual(await readIds(),['known-1','unknown-1']);
  for(const slot of ['A','B']){
    const card=page.locator('#skyFoundation'+slot),where=card.locator('[data-sky-drawer="where"]'),tab=card.locator('[data-sky-drawer-tab="where"]');
    if(!await where.evaluate(el=>el.open))await tab.click();
    const swap=card.locator('[data-sky-card-swap]');
    assert.equal(await swap.isEnabled(),true);
    if(mobile)await swap.tap();else await swap.click();
    const expected=slot==='A'?['unknown-1','known-1']:['known-1','unknown-1'];
    await page.waitForFunction(ids=>['A','B'].every((slot,i)=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+slot)).metadata.savedSkyId===ids[i]),expected);
    const unknownSlot=slot==='A'?'A':'B',knownSlot=unknownSlot==='A'?'B':'A';
    await page.waitForFunction(({u,k})=>document.querySelector('#skyFoundation'+u+' .sky-foundation-row[data-placement="moon-range"]')&&document.querySelector('#skyFoundation'+k+' .sky-foundation-row[data-placement="vertex"]')&&!document.querySelector('#skyFoundation'+u+' .sky-foundation-row[data-placement="vertex"]'),{u:unknownSlot,k:knownSlot});
    await page.waitForFunction(({u,k})=>document.querySelector('#skyFoundationWheelMount [data-placement="moon-range"][data-sky="'+u+'"]')&&document.querySelector('#skyFoundationWheelMount [data-placement="vertex"][data-sky="'+k+'"]'),{u:unknownSlot,k:knownSlot});
    assert.deepEqual(await readIds(),expected,'Exactly one swap per activation');
    assert.equal(await page.evaluate(()=>localStorage.getItem('relphiSkyLibraryV1')),library,'Saved library is unchanged');
    await assertCardsFirst();
  }
  console.log('PASS card-local swap and swap back, known/unknown placements, wheel, saved identities, '+viewport.width);
  await context.close();
 }
}finally{await browser.close()}
