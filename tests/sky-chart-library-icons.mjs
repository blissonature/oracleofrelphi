import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';

const base=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html';
const url=new URL(base);
for(const [key,value] of Object.entries({source:'planetary-hours',datetime:'2026-12-26T12:00',lat:'42.35843',lon:'-71.05977',tz:'America/New_York',loc:'Boston, Massachusetts',name:'Icon test'}))url.searchParams.set(key,value);
url.hash='sky-chart';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_EXECUTABLE?{executablePath:process.env.CHROMIUM_EXECUTABLE}:{})});
try {
  for(const width of [1280,390]){
    const mobile=width===390,context=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
    const page=await context.newPage();
    await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
    await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
    // Fresh slot: the detach button is hidden until after the handoff and its
    // URL cleanup. This is the rendering order that stranded the old SVG use.
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>!new URLSearchParams(location.search).has('source')&&document.querySelector('#skyFoundationA [data-sky-loaded-detach]')&&!document.querySelector('#skyFoundationA [data-sky-loaded-detach]').hidden,{timeout:30000});
    await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
    const card=page.locator('#skyFoundationA'),act=async loc=>mobile?loc.tap():loc.click();
    const where=card.locator('[data-sky-drawer-tab="where"]');
    if(await where.getAttribute('aria-expanded')!=='true')await act(where);
    const detach=card.locator('[data-sky-loaded-detach]'),search=card.locator('.sky-loaded-search input');
    await detach.waitFor({state:'visible',timeout:10000});
    await page.waitForSelector('#relphi-master-icon-sprite symbol#relphi-close',{state:'attached',timeout:10000});
    const symbols=await card.locator('.sky-loaded-row use').evaluateAll(uses=>uses.map(use=>({href:use.getAttribute('href'),width:use.getBBox().width,height:use.getBBox().height})));
    assert.deepEqual(symbols.map(s=>s.href),['#relphi-browse','#relphi-close'],'Both persistent controls must point at the current document, not the discarded handoff URL');
    for(const mark of symbols)assert.ok(mark.width>0&&mark.height>0,'Missing rendered '+mark.href);
    await act(search);
    assert.equal(await search.getAttribute('aria-expanded'),'true','Library search opens');
    await act(detach);
    await page.waitForFunction(()=>document.querySelector('#skyFoundationA [data-sky-loaded-detach]')?.hidden);
    console.log(width+'px: search and detach icons rendered after handoff URL cleanup; both actions work.');
    await context.close();
  }
} finally {await browser.close()}
