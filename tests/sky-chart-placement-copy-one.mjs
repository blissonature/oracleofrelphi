import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';

const cusps=[168,196,225,257,288,316,348,16,45,77,108,136];
const sky=(name,placements)=>({name,houseCusps:cusps,calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry',houseCusps:cusps},placements:Object.fromEntries(Object.entries(placements).map(([name,longitude])=>[name,{name,longitude}]))});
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
  await page.addInitScript(({a,b})=>{Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async text=>{window.__placementCopyTest=text}});sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));},{a,b});
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
  const act=async l=>mobile?l.tap():l.click();
  const card=page.locator('#skyFoundationA');
  const tab=card.locator('[data-sky-drawer-tab="placements"]');
  await tab.waitFor({state:'visible'});
  const ledger=card.locator('.sky-where-when-placement-view .sky-foundation-ledger');
  if(!await ledger.isVisible())await act(tab);
  await ledger.waitFor({state:'visible'});
  const row=ledger.locator('[data-canonical-ledger-identity="mercury"]');
  await act(row);
  const detail=ledger.locator('[data-placement-detail="mercury"]'),button=detail.locator('[data-copy-placement]');
  await button.waitFor({state:'visible'});
  await button.locator('svg.relphi-copy-icon use').waitFor({state:'attached'});
  assert.equal(await button.locator('svg').count(),1);
  const art=detail.locator('.sky-placement-card-link');
  await art.locator('img').waitFor({state:'visible'});
  await page.waitForFunction(()=>{const img=document.querySelector('#skyFoundationA [data-placement-detail="mercury"] .sky-placement-card-link img');return img?.complete&&img.naturalWidth>0;});
  const geometry=await detail.evaluate(n=>{
    const art=n.querySelector('.sky-placement-card-link').getBoundingClientRect(),copy=n.querySelector('[data-copy-placement]').getBoundingClientRect(),referents=n.querySelector('.sky-placement-referents').getBoundingClientRect(),panel=n.querySelector('[data-referent-kind="placement"]').getBoundingClientRect(),header=n.querySelector('[data-referent-kind="placement"] small').getBoundingClientRect(),name=n.querySelector('[data-referent-kind="placement"] strong').getBoundingClientRect(),meaning=n.querySelector('[data-referent-kind="placement"] span').getBoundingClientRect(),tile=n.getBoundingClientRect();
    return {artTop:art.top,artBottom:art.bottom,copyTop:copy.top,copyBottom:copy.bottom,copyLeft:copy.left,copyRight:copy.right,referentsTop:referents.top,referentsBottom:referents.bottom,panelRight:panel.right,headerTop:header.top,headerRight:header.right,nameRight:name.right,meaningTop:meaning.top,tileBottom:tile.bottom};
  });
  assert.ok(Math.abs(geometry.artTop-geometry.referentsTop)<2,'Art and referents start at same height');
  assert.ok(Math.abs(geometry.copyTop-geometry.headerTop)<2,'Copy shares the Placement header row');
  assert.ok(geometry.copyLeft>=Math.max(geometry.headerRight,geometry.nameRight),'No overlap with title or name');
  assert.ok(geometry.panelRight-geometry.copyRight<=9&&geometry.panelRight>=geometry.copyRight,'Copy aligned to panel corner');
  assert.ok(geometry.meaningTop>=geometry.copyBottom,'Description uses full width below control');
  assert.ok(geometry.tileBottom-Math.max(geometry.artBottom,geometry.referentsBottom)<18,'No extra tile-height row');
  const expected=await row.evaluate(n=>({coordinate:n.querySelector('.sky-foundation-coordinate').textContent.trim(),house:n.querySelector('.sky-foundation-house')?.dataset.house}));
  const copy=async b=>{await page.evaluate(()=>window.__placementCopyTest='');await act(b);await page.waitForFunction(()=>!!window.__placementCopyTest);return page.evaluate(()=>window.__placementCopyTest)};
  await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.setState({glyphs:true,names:true,referents:true}));
  let result=await copy(button);
  assert.match(result,/### Fixture A — Placement\n\n\*\*☿ Mercury/);
  assert.ok(result.includes(expected.coordinate.split(' ')[0]));
  if(expected.house)assert.ok(result.includes('H'+expected.house));
  for(const label of ['Placement','Sign','Decan','House'])assert.ok(result.includes('- '+label+':'),label);
  assert.doesNotMatch(result,/<(?:svg|img)|https?:\/\/|\*\*Moon|\*\*Sun/);
  assert.equal(await row.getAttribute('aria-expanded'),'true');
  assert.equal(await detail.isVisible(),true);
  await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.setState({glyphs:false,names:true,referents:false}));
  result=await copy(button);
  assert.match(result,/\*\*Mercury(?: Rx)?\*\*/);
  assert.ok(result.includes(expected.coordinate));assert.doesNotMatch(result,/☿|^- Placement:/m);
  await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.setState({glyphs:true,names:false,referents:false}));
  result=await copy(button);assert.match(result,/\*\*☿(?: Rx)?\*\*/);assert.doesNotMatch(result,/Mercury|^- Placement:/m);
  await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.setState({glyphs:false,names:false,referents:true}));
  result=await copy(button);assert.match(result,/- Placement:/);assert.match(result,/\*\*Mercury(?: Rx)?\*\*/);assert.doesNotMatch(result,/☿/);
  await page.evaluate(()=>window.RelphiSkyRelationshipDisplay.setState({glyphs:true,names:true,referents:true}));
  const rx=ledger.locator('.sky-foundation-row:has(.sky-placement-rx)').first();
  if(await rx.count()){
    const id=await rx.getAttribute('data-canonical-ledger-identity');
    if(id!=='mercury')await act(rx);
    const rxButton=ledger.locator('[data-placement-detail="'+id+'"] [data-copy-placement]');
    result=await copy(rxButton);assert.match(result,/ Rx\*\*/);
    assert.equal(await rx.getAttribute('aria-expanded'),'true');
  }
  result=await copy(card.locator('[data-copy-placements]'));
  assert.match(result,/### Fixture A — Placements/);assert.match(result,/\*\*Sun\*\*/);assert.match(result,/\*\*Moon\*\*/);
  assert.equal(await ledger.evaluate(n=>n.scrollWidth>n.clientWidth+2),false);
  console.log(width,'Expanded placement copy: canonical icon, one placement, display options, retrograde, copy all, expansion and layout passed');
  assert.deepEqual(errors,[]);
  await context.close();
 }
}finally{await browser.close()}
