import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';

const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const placement=(name,value)=>({name,longitude:value,sign:signs[Math.floor(value/30)%12],degree:Math.floor(value%30),minute:Math.floor((value%1)*60)});
function makeSky(kind){
 const p={dateTime:kind==='unknown'?'2026-10-27':'2026-10-27T04:05',instant:kind==='unknown'?'':'2026-10-27T10:05:00.000Z',
  timeZone:'America/Denver',location:'South Jordan, Utah, United States',latitude:40.56,longitude:-111.93,
  timeUnknown:kind==='unknown',houseSystem:'equal-house'};
 const name=kind==='custom'?'Meditation with Mars':kind==='timestamp'?'4:05 AM 10/27/2026':'Sky A';
 return{name,calcProfile:p,placements:{
  Sun:placement('Sun',215),Moon:placement('Moon',43),Venus:placement('Venus',195),
  Mars:placement('Mars',133),Mercury:placement('Mercury',220),Jupiter:placement('Jupiter',145),
  Saturn:placement('Saturn',8),Uranus:placement('Uranus',77),Neptune:placement('Neptune',3)
 }};
}
const browser=await chromium.launch({headless:true});
async function pageFor(width,kind){
 const page=await browser.newPage({viewport:{width,height:940},hasTouch:width===390,isMobile:width===390});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({status:200,contentType:'application/json',body:'[]'}));
 await page.addInitScript(sky=>{
  sessionStorage.setItem('relphiSkyChartA',JSON.stringify(sky));
  sessionStorage.removeItem('relphiSkyChartB');
  localStorage.setItem('relphiSkyLibraryV1','[]');
  sessionStorage.setItem('relphiSkyChartLastModeV1','single');
 },makeSky(kind));
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 await page.waitForFunction(()=>!!window.RelphiSkySaveNameDialog?.resolveCommitted&&!!window.RelphiSkySuggestedName?.preferred,{timeout:20000});
 return{page,errors};
}
async function readStorage(page){
 return page.evaluate(()=>({
  lib:JSON.parse(localStorage.getItem('relphiSkyLibraryV1')||'[]'),
  sky:JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')||'null'),
  entities:JSON.parse(localStorage.getItem('relphiSkyEntitiesV1')||'[]')
 }));
}
const overlay=page=>page.locator('.sky-save-name-overlay');
async function assertOnlyDialog(page){
 assert.equal(await page.locator('.sky-save-name-overlay:not([hidden])').count(),1);
 assert.equal(await page.locator('#skyWhereWhenNamePrompt').count(),0,'The legacy name-only dialog must not exist.');
 assert.equal(await page.locator('[data-sky-command-save-form]').count(),0,'No separate naming form may exist.');
}
async function finishName(page,name,withEntity=false){
 const dialog=overlay(page);await dialog.waitFor({state:'visible'});await assertOnlyDialog(page);
 assert.equal(await dialog.locator('[data-save-sky-name-cancel]').isHidden(),true,'A newly created sky requires naming.');
 if(name)await dialog.locator('[data-save-sky-name-input]').fill(name);
 if(withEntity){
  await dialog.locator('[data-save-sky-type]').selectOption('event');
  await dialog.locator('[data-entity-query="owner"]').fill('Test Owner');
  await dialog.locator('[data-entity-options="owner"] button').filter({hasText:'Create Entity'}).click();
  await dialog.locator('[data-entity-query="associate"]').fill('Test Associate');
  await dialog.locator('[data-entity-options="associate"] button').filter({hasText:'Create Entity'}).click();
  await dialog.locator('[data-save-new-group]').fill('Research');
  await dialog.locator('[data-save-add-group]').click();
 }
 await dialog.locator('button[type="submit"]').click();
 await dialog.waitFor({state:'hidden'});
 // Allow any deferred legacy prompt, queued transaction event, or rerender to run.
 await page.waitForTimeout(900);
 assert.equal(await page.locator('.sky-save-name-overlay:not([hidden]), #skyWhereWhenNamePrompt:not([hidden]), [data-sky-command-save-form]').count(),0,'No second save prompt may appear.');
}
try{
 for(const width of [390,1280]){
  for(const kind of ['standard','unknown']){
   const {page,errors}=await pageFor(width,kind);
   try{
    await page.locator('#skyFoundationA [data-sky-drawer-tab="where"]').click();
    const form=page.locator('#skyFoundationA .sky-where-when-editor');await form.waitFor({state:'visible'});
    await form.locator('[data-ww-field="date"]').fill('2026-10-28');
    await form.locator('button[type="submit"]').click();
    await overlay(page).waitFor({state:'visible',timeout:30000});
    const suggestion=await overlay(page).locator('[data-save-sky-name-input]').inputValue();
    assert.ok(suggestion.includes('10/28/2026'),suggestion);
    if(kind==='unknown')assert.ok(suggestion.startsWith('Time unknown'),suggestion);
    await finishName(page,'Saved exactly once',true);
    const saved=await readStorage(page);
    assert.equal(saved.lib.length,1);
    assert.equal(saved.lib[0].name,'Saved exactly once');
    assert.equal(saved.sky.metadata.savedSkyId,saved.lib[0].id);
    assert.equal(saved.sky.name,saved.lib[0].name);
    assert.equal(saved.lib[0].metadata.skyType,'event');
    assert.equal(saved.lib[0].metadata.skyOwners.length,1);
    assert.equal(saved.lib[0].metadata.skyAssociates.length,1);
    assert.deepEqual(saved.lib[0].metadata.skyGroups,['Research']);
    assert.equal(saved.entities.length,2);
    await page.evaluate(()=>window.RelphiSkySaveNameDialog.resolveCommitted('A'));
    assert.equal(await overlay(page).isHidden(),true,'An already saved slot must not request another name.');
    assert.equal((await readStorage(page)).lib.length,1);
    assert.deepEqual(errors,[]);
    console.log('PASS_SINGLE_ENTITY_AWARE_SAVE',width,kind,JSON.stringify({suggestion,name:saved.sky.name,owners:1,associates:1,groups:1}));
   }finally{await page.close()}
  }
  for(const [kind,expected]of [['custom','Meditation with Mars'],['timestamp','4:05 AM 10/27/2026 · South Jordan, Utah']]){
   const{page,errors}=await pageFor(width,kind);
   try{
    await page.evaluate(()=>window.RelphiSkySaveNameDialog.resolveCommitted('A'));
    await overlay(page).waitFor({state:'visible'});
    assert.equal(await overlay(page).locator('[data-save-sky-name-input]').inputValue(),expected);
    await finishName(page);
    assert.equal((await readStorage(page)).lib.length,1);
    assert.deepEqual(errors,[]);
    console.log('PASS_SKY_NAME_SUGGESTION',width,kind,JSON.stringify(expected));
   }finally{await page.close()}
  }
 }
}finally{await browser.close()}
