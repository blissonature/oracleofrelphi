import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const a=168+22/60, mc=76+16/60, ic=mc+180, dsc=a+180;
const cusp=[a,a+(ic-a)/3,a+2*(ic-a)/3,ic,ic+(dsc-ic)/3,ic+2*(dsc-ic)/3,dsc,(dsc+(mc+360-dsc)/3)%360,(dsc+2*(mc+360-dsc)/3)%360,mc,mc+(a-mc)/3,mc+2*(a-mc)/3];
const coords={Sun:195,Moon:118+25/60,Mercury:206+10/60,Venus:169+53/60,Mars:167+52/60,Jupiter:307+9/60,Saturn:235+34/60,Uranus:254+51/60,Neptune:271+1/60,Pluto:213+53/60,Ascendant:a,Midheaven:mc};
const sky={name:'Rulership fixture',metadata:{savedSkyId:'rulers-test',savedSkyName:'Rulership fixture'},calcProfile:{dateTime:'1985-10-08T04:37',instant:'1985-10-08T08:37:00.000Z',location:'Malden, Massachusetts',timeZone:'America/New_York',latitude:42.42,longitude:-71.07,houseSystem:'porphyry',timeUnknown:false},houseCusps:cusp,placements:Object.fromEntries(Object.entries(coords).map(([name,longitude])=>[name,{name,longitude}]))};
const unknown={...sky,name:'Unknown time',metadata:{savedSkyId:'unknown-rulers'},calcProfile:{...sky.calcProfile,timeUnknown:true,houseSystem:'none',instant:''},houseCusps:[],placements:Object.fromEntries(Object.entries(coords).filter(([name])=>!['Moon','Ascendant','Midheaven'].includes(name)).map(([name,longitude])=>[name,{name,longitude}]))};
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const mobile=viewport.width<620;
   const context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
   const page=await context.newPage();
   await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
   await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
   await page.addInitScript(({sky,unknown})=>{
     sessionStorage.setItem('relphiSkyChartA',JSON.stringify(sky));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(unknown));
     sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');
   },{sky,unknown});
   await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
   await page.waitForFunction(()=>document.querySelector('#skyFoundationA .sky-foundation-row[data-placement="mars"]'));
   const act=async locator=>mobile?locator.tap():locator.click();
   const A=page.locator('#skyFoundationA'), B=page.locator('#skyFoundationB');
   const open=async card=>{const drawer=card.locator('[data-sky-drawer="placements"]');if(!await drawer.evaluate(el=>el.open))await act(card.locator('[data-sky-drawer-tab="placements"]'));};
   await open(A);
   const ledger=A.locator('.sky-foundation-ledger');
   assert(await ledger.isVisible(),'original coordinates visible');
   await act(A.getByRole('button',{name:'Rulerships',exact:true}));
   const matrix=A.locator('.sky-rulership-matrix');
   await matrix.waitFor({state:'visible'});
   assert(!await ledger.isVisible(),'coordinate view hidden, not replaced');
   const row=matrix.locator('tr').filter({has:page.locator('[data-rulership-from="mars"][data-rulership-office=""]')});
   assert.deepEqual(await row.locator('[data-rulership-office]:not([data-rulership-office=""])').evaluateAll(ns=>ns.map(n=>n.dataset.rulershipTarget)),['sun','mercury','venus']);
   await act(row.locator('[data-rulership-office=""]'));
   const view=A.locator('.sky-rulership-view');
   await view.locator('.sky-rulership-hero').waitFor();
   assert(await page.locator('#skyFoundationWheelMount [data-sky="A"][data-placement="mars"].is-selected').count()>0,'Mars selected on wheel');
   const house=view.locator('[data-rulership-office="0"]');
   if(!mobile){await house.hover();await page.waitForFunction(()=>document.querySelector('#skyFoundationWheelMount [data-sky="A"][data-placement="sun"].is-hovered'));}
   await act(house);
   assert.equal(await view.locator('.sky-rulership-trail [aria-current="page"]').getAttribute('aria-label'),'Sun');
   await act(view.locator('[data-rulership-office="1"]'));
   assert.equal(await view.locator('.sky-rulership-trail [aria-current="page"]').getAttribute('aria-label'),'Venus');
   await act(view.locator('[data-rulership-office="1"]'));
   assert.equal(await view.locator('.sky-rulership-trail [aria-current="page"]').getAttribute('aria-label'),'Mercury');
   await act(view.locator('[data-rulership-office="1"]'));
   assert(await view.getByText('Returning circuit',{exact:false}).isVisible());
   await act(view.getByRole('button',{name:'← Back',exact:true}));
   assert.equal(await view.locator('.sky-rulership-trail [aria-current="page"]').getAttribute('aria-label'),'Mercury');
   await act(view.getByRole('button',{name:'Governs',exact:true}));
   assert(await view.locator('[data-rulership-from="mercury"][data-rulership-target="mars"][data-rulership-office="1"]').isVisible(),'inverse domicile edge');
   assert(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+2),'no profile overflow');
   await act(A.getByRole('button',{name:'Coordinates',exact:true}));
   assert(await ledger.isVisible(),'original view restored');
   await open(B);await act(B.getByRole('button',{name:'Rulerships',exact:true}));
   const unknownRow=B.locator('.sky-rulership-matrix tr').filter({has:page.locator('[data-rulership-from="mars"][data-rulership-office=""]')});
   assert.equal(await unknownRow.locator('td').nth(1).innerText(),'—');
   assert.equal(await unknownRow.locator('td').nth(2).locator('button').getAttribute('data-rulership-target'),'mercury');
   assert.equal(await unknownRow.locator('.sky-rulership-house').count(),0);
   assert(await B.locator('.sky-rulership-matrix').evaluate(el=>el.scrollWidth<=el.clientWidth+2),'no matrix overflow');
   console.log('PASS glyph matrix, profile navigation, recursive circuit, inverse offices, wheel selection, known/unknown sky isolation, '+viewport.width);
   await context.close();
 }
}finally{await browser.close()}
