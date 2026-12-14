import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
const event=process.env.GITHUB_EVENT_PATH?JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8')):null;
const ref=event?.pull_request?.head?.sha||process.env.PREVIEW_REF;
const targets=[['local','http://127.0.0.1:4173/sky-chart.html']];
if(ref)targets.push(['hosted','https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+ref]);
const natal={id:'natal-original',name:'Natal fixture',title:'Natal fixture',metadata:{savedSkyId:'natal-original',savedSkyName:'Natal fixture',skyOwners:['person-1'],skyAssociates:['person-2'],skyGroups:['Family'],skyType:'Natal',pinned:true},calcProfile:{dateTime:'1985-10-08T04:37',instant:'1985-10-08T08:37:00.000Z',location:'Malden, Massachusetts, United States',locationQuery:'Malden',latitude:42.4251,longitude:-71.0662,timeZone:'America/New_York',houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:195,Moon:118,Mercury:206,Venus:169,Mars:167,Jupiter:307,Saturn:235,Uranus:254,Neptune:271,Pluto:213,Ascendant:168,Midheaven:76}).map(([name,longitude])=>[name,{name,longitude}]))};
const packet={source:'search',query:'Denver',canonical:'Denver, Colorado, United States',latitude:39.7392,longitude:-104.9903,timezone:'America/Denver'};
const browser=await chromium.launch({headless:true});
try{
for(const [target,url] of targets)for(const width of [390,1440]){
 const context=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390});
 const page=await context.newPage();
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.addInitScript(n=>{localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([n]));localStorage.setItem('relphiSkyEntitiesV1',JSON.stringify([{id:'person-1',name:'Owner'},{id:'person-2',name:'Associate'}]));localStorage.setItem('relphiSkyGroupsV1',JSON.stringify(['Family']));sessionStorage.setItem('relphiSkyChartA',JSON.stringify(n));sessionStorage.setItem('relphiSkyChartLastModeV1','single')},natal);
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 if(target==='hosted')await page.waitForFunction(ref=>document.baseURI.includes(ref),ref,{timeout:60000});
 const card=page.locator('#skyFoundationA'),form=card.locator('.sky-where-when-editor');
 const act=async n=>width===390?n.tap():n.click();
 await card.locator('[data-sky-drawer-tab="placements"]').waitFor({state:'visible',timeout:45000});
 const library=async()=>page.evaluate(()=>localStorage.getItem('relphiSkyLibraryV1'));
 const original=await library();
 const read=()=>page.evaluate(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')));
 const openLibrary=async()=>{const trigger=card.locator('[data-sky-drawer-tab="where"]');await act(trigger);await card.locator('.sky-where-library-heading').waitFor({state:'visible'})};
 const openNew=async()=>{await openLibrary();await act(card.locator('.sky-where-library-heading [data-sky-where-edit]'));await form.waitFor({state:'visible'});assert.equal(await form.locator('button[type="submit"]').textContent(),'Use This Where and When')};
 const edit=async(date,time,unknown=false)=>{await page.evaluate(p=>window.RelphiSkyWhereWhen.selectPacket('A',p),packet);await form.locator('[data-ww-field="date"]').fill(date);if(unknown)await form.locator('[data-ww-field="time-unknown"]').check();else {const entry=form.locator('[data-sky-time-entry]');const [h,m]=time.split(':').map(Number);await entry.fill((h%12||12)+':'+String(m).padStart(2,'0')+(h>=12?' p.m.':' a.m.'));await entry.press('Tab');assert.equal(await form.locator('[data-ww-field="time"]').inputValue(),time)}};
 const waitCommitted=async date=>{await page.waitForFunction(date=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')||'null')?.calcProfile?.dateTime?.startsWith(date),date,{timeout:45000});await form.waitFor({state:'hidden'})};
 const assertNew=async date=>{const n=await read();assert(n.calcProfile.dateTime.startsWith(date));assert.equal(n.calcProfile.location,packet.canonical);assert.equal(n.id,undefined);assert.equal(n.metadata.savedSkyId,undefined);for(const key of ['skyOwners','skyAssociates','skyGroups','skyType','pinned'])assert.equal(n.metadata[key],undefined);assert.equal(await library(),original,'Permanent library byte-for-byte unchanged');assert(await page.evaluate(date=>window.RelphiSkyWorkingStorage.recovery().entries.some(r=>!r.pendingEviction&&r.sky.calcProfile.dateTime.startsWith(date)),date));};
 // Exact reported workflow; cancel must also leave the loaded sky intact.
 await openNew();await edit('2026-12-10','10:15');await act(form.locator('[data-ww-action="cancel"]'));assert.equal(await library(),original);assert.equal((await read()).metadata.savedSkyId,natal.id);
 await act(card.locator('.sky-where-library-heading [data-sky-where-edit]'));await form.waitFor();await edit('2026-12-10','10:15');await act(form.locator('button[type="submit"]'));await waitCommitted('2026-12-10');await assertNew('2026-12-10');
 console.log('PASS_NEW_SKY',target,width);
 // Reload the original through the real picker and repeat with unknown time.
 const loadNatal=async()=>{await openLibrary();await act(card.locator('[data-sky-quick-toggle]'));await act(card.locator('[data-quick-full]'));const item=page.locator('[data-saved-sky-ref="natal-original"]');await item.waitFor({state:'visible'});await act(item);await page.waitForFunction(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA'))?.metadata?.savedSkyId==='natal-original');await card.locator('[data-sky-drawer="placements"][open]').waitFor({state:'visible'})};
 await loadNatal();await openNew();await edit('2026-12-11','',true);await act(form.locator('button[type="submit"]'));await waitCommitted('2026-12-11');await assertNew('2026-12-11');assert.equal((await read()).calcProfile.timeUnknown,true);
 console.log('PASS_UNKNOWN_TIME',target,width);
 await loadNatal();await openNew();await edit('2026-12-12','10:30');await act(form.locator('.sky-where-when-advanced>summary'));
 await form.locator('[data-ww-paste-placements]').fill(['Sun Sagittarius 20° 00′','Moon Aries 12° 00′','Mercury Sagittarius 15° 00′','Venus Scorpio 18° 00′','Mars Virgo 5° 00′','Ascendant Pisces 10° 00′','Midheaven Sagittarius 15° 00′'].join('\n'));
 await act(form.locator('button[type="submit"]'));await waitCommitted('2026-12-12');await assertNew('2026-12-12');
 assert.equal((await read()).metadata.placementSource,'astroseek-paste');
 console.log('PASS_PASTED_SKY',target,width);
 // Explicit correction still works and preserves the record ID/associations.
 await loadNatal();await openLibrary();await act(card.locator('[data-sky-where-reference-value]'));await form.waitFor();assert.match(await form.locator('button[type="submit"]').textContent(),/Update saved sky: Natal fixture/);
 await edit('1985-10-09','04:37');await act(form.locator('button[type="submit"]'));await waitCommitted('1985-10-09');
 const records=JSON.parse(await library());assert.equal(records.length,1);assert.equal(records[0].id,natal.id);assert(records[0].calcProfile.dateTime.startsWith('1985-10-09'));assert.deepEqual(records[0].metadata.skyOwners,['person-1']);assert.deepEqual(records[0].metadata.skyGroups,['Family']);assert.equal(records[0].metadata.pinned,true);
 console.log('PASS_EXPLICIT_CORRECTION',target,width);
 await context.close();
}
}finally{await browser.close()}
