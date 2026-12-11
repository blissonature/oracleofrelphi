import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const fixture={name:'Porphyry governance',houseSystem:'porphyry',calcProfile:{houseSystem:'porphyry',dateTime:'1985-10-08T04:37:00',instant:'1985-10-08T08:37:00Z',latitude:42.425,longitude:-71.067,timeZone:'America/New_York'},placements:Object.fromEntries(Object.entries({Ascendant:168.367,Midheaven:76.267,Sun:195,Moon:118.42,Mercury:206.17,Venus:169.88,Mars:167.88,Jupiter:307.15,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,'South Node':220.3}).map(([name,longitude])=>[name,{name,longitude}]))};
const browser=await chromium.launch({headless:true});
try{
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const page=await browser.newPage({viewport});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(f=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(f));localStorage.removeItem('relphiSkyChartB')},fixture);
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.RelphiSkyCardHitsStructure?.governanceFor&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false',{timeout:30000});
 const result=await page.evaluate(f=>{
  const api=window.RelphiSkyCardHitsStructure,m=api.governanceFor(f);
  const unknown=api.governanceFor({...f,calcProfile:{...f.calcProfile,timeUnknown:true}});
  const missing=api.governanceFor({...f,placements:{Mars:f.placements.Mars},calcProfile:{houseSystem:'porphyry'}});
  return {mars:m.nodes.Mars,sign:m.trace('Mars','dispositor'),house:m.trace('Mars','houseRuler'),receptions:m.receptions,unknown:unknown.nodes.Mars.houseRuler,missing:missing.nodes.Mars.houseRuler};
 },fixture);
 assert.equal(result.mars.record.house,12);assert.equal(result.mars.dispositor,'Mercury');assert.equal(result.mars.houseRuler,'Sun');
 assert.deepEqual(result.mars.ruledHouses.map(x=>x.house),[3,8]);
 assert.deepEqual(result.sign.path,['Mars','Mercury','Venus','Mercury']);
 assert.deepEqual(result.house.path,['Mars','Sun','Mercury','Venus','Mercury']);
 assert.ok(result.receptions.some(r=>r.planets.includes('Mercury')&&r.planets.includes('Venus')&&r.sign&&r.house));
 assert.equal(result.unknown,null);assert.equal(result.missing,null);
 await page.locator('#skyFoundationA [data-sky-drawer-tab="card-hits"]').click({force:true});
 await page.locator('#skyFoundationA [data-card-ruler="Mars"]').click();
 const detail=page.locator('#skyFoundationA [data-card-ruler-detail="Mars"]');
 await detail.waitFor({state:'visible'});
 assert.match(await detail.locator('[data-ruler-upstream]').innerText(),/Dispositor: Mercury/);
 assert.match(await detail.locator('[data-ruler-upstream]').innerText(),/House cusp ruler: Sun/);
 assert.match(await detail.locator('[data-ruler-chains]').innerText(),/Mars → Sun → Mercury → Venus → Mercury/);
 assert.match(await detail.locator('[data-ruler-receptions]').innerText(),/Sign and house/);
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.skyCardRulerFocus),'Mars');
 await detail.locator('[data-card-ruler-clear]').click();
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.skyCardRulerFocus||''),'');
 assert.deepEqual(errors,[]);
 console.log('PASS',viewport.width,'Porphyry cusps, chains, reception, unknown-time, ruler focus and clear');
 await page.close();
}
}finally{await browser.close()}
