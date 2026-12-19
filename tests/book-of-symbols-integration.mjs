import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
const base=process.env.RELPHI_BASE||'http://127.0.0.1:8765/';
const errors=[];
try{
for(const width of [1280,390,320]){
 const context=await browser.newContext({viewport:{width,height:900},geolocation:{latitude:40.76,longitude:-111.89},permissions:['geolocation']});
 const page=await context.newPage();page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR',e.message)});
 await page.goto(base+'tarot.html',{waitUntil:'domcontentloaded'});await page.locator('.book-index').waitFor({timeout:10000}).catch(async e=>{console.error(await page.evaluate(()=>({url:location.href,book:document.getElementById('bookCatalog')?.innerHTML,hasCatalog:!!window.RelphiSymbolCatalog})));throw e});
 assert.equal(await page.locator('.book-index a').count(),9);
 assert.equal(await page.evaluate(()=>RelphiSymbolCatalog.list('tarot').length),78);
 assert.equal(await page.evaluate(()=>RelphiSymbolCatalog.list('decan').length),36);
 assert.equal(await page.evaluate(()=>RelphiSymbolCatalog.list('hebrew').length),22);
 assert.equal(await page.evaluate(()=>RelphiSymbolCatalog.related('modality:mutable').filter(r=>r.id.startsWith('sign:')).length),4);
 await page.locator('.book-index a').filter({hasText:'Modalities'}).click();
 await page.locator('.book-symbol-list a').filter({hasText:'Mutable'}).click();
 await page.locator('.book-correspondences a').filter({hasText:'Gemini'}).waitFor();
 await page.locator('.book-correspondences a').filter({hasText:'Yod'}).waitFor();
 const before=await page.evaluate(()=>RelphiSymbolCatalog.search('Jupiter').map(n=>n.id));
 await page.evaluate(()=>{localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([{id:'test-a',name:'Test sky',pinned:true,placements:{Jupiter:{name:'Jupiter',longitude:25},Sun:{name:'Sun',longitude:115}}},{id:'test-b',name:'Second sky',pinned:true,placements:{Mars:{name:'Mars',longitude:25}}},{id:'test-c',name:'Third sky',pinned:true,placements:{Moon:{name:'Moon',longitude:28}}}]));});
 await page.reload({waitUntil:'domcontentloaded'});
 await page.locator('.connector-picker summary').click();
 await page.locator('[data-add-sky="test-a"]').click();await page.locator('.connector-picker summary').click();
 await page.locator('[data-add-sky="test-b"]').click();await page.locator('.connector-picker summary').click();
 await page.locator('[data-add-sky="test-c"]').click();
 assert.equal(await page.evaluate(()=>RelphiSkyConnector.connected().length),3);
 assert.deepEqual(await page.evaluate(()=>RelphiSymbolCatalog.search('Jupiter').map(n=>n.id)),before);
 assert.ok(await page.evaluate(()=>RelphiSkyConnector.evidence('Jupiter').length>0));
 await page.locator('#menuButton').click();await page.locator('#relphiUniversalSearch').fill('Jupiter');
 const result=page.locator('[data-relphi-nav-results] a').filter({hasText:/^Jupiter$/}).first();await result.waitFor();
 assert.equal(await result.getAttribute('target'),'_blank');
 const popupPromise=page.waitForEvent('popup');await result.click();const popup=await popupPromise;
 await popup.locator('#bookContent h2').filter({hasText:'Jupiter'}).waitFor();assert.equal(await popup.evaluate(()=>RelphiSkyConnector.connected().length),3);await popup.close();
 await page.goto(base+'tarot.html?card=ace_of_wands',{waitUntil:'domcontentloaded'});await page.locator('#cardDetail').waitFor({state:'visible'});assert.ok((await page.locator('#cardDetail').innerText()).includes('Ace'));
 assert.equal(await page.evaluate(()=>RelphiTarotSearch.search('7D')[0]?.card_id),'seven_of_pentacles');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+5),'horizontal overflow at '+width);
 await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});await page.locator('#menuButton').waitFor();await page.locator('#menuButton').click();await page.locator('#relphiUniversalSearch').fill('Drawing Board');
 await page.locator('[data-relphi-nav-results] a').filter({hasText:'Drawing Board'}).first().waitFor();
 await page.goto(base+'drawing-board.html',{waitUntil:'domcontentloaded'});await page.locator('#shortListPanel').waitFor();await page.locator('.relphi-sky-connector').waitFor();
 assert.equal(await page.evaluate(()=>RelphiSkyConnector.connected().length),3);
 console.log('Passed: catalog, correspondences, three skies, independent results, new tab, legacy Tarot, home, board at '+width);
 await context.close();
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
