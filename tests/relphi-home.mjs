import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/index.html';
const browser=await chromium.launch();
try {
  for (const width of [1280,390,320]) {
    const page=await browser.newPage({viewport:{width,height:900},isMobile:width<700,hasTouch:width<700});
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.locator('#menuButton').waitFor();
    assert.equal(await page.title(),'Oracle of Relphi · Tarot, Astrology & Symbolic Study');
    assert.equal(await page.locator('.home-instrument').count(),4);
    assert.equal(await page.locator('.home-collections a').count(),9);
    assert.equal(await page.locator('.nav-edition-badge').count(),0);
    assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No page overflow at '+width);
    const links=await page.locator('.home-instrument').evaluateAll(a=>a.map(n=>new URL(n.href).pathname));
    assert.deepEqual(links,['/drawing-board.html','/tarot.html','/sky-chart.html','/planetaryhours.html']);
    await page.locator('#menuButton').click();
    assert.equal(await page.locator('#menuButton').getAttribute('aria-expanded'),'true');
    await page.locator('#menuButton').click();
    await page.getByRole('searchbox',{name:'Search the Book of Symbols'}).fill('Mutable');
    await page.getByRole('button',{name:'Search',exact:true}).click();
    await page.waitForURL(u=>u.pathname==='/tarot.html'&&u.searchParams.get('q')==='Mutable');
    await page.getByRole('heading',{name:'Results for Mutable'}).waitFor({timeout:30000});
    assert.ok(await page.getByRole('link',{name:'Mutable',exact:true}).isVisible());
    console.log('PASS home layout, navigation and canonical Book search '+width+'px');
    await page.close();
  }
} finally {await browser.close();}
