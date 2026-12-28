import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const sha=process.env.GITHUB_SHA;
const url='https://oracleofrelphi.com/drawing-board-preview/tarot.html?ref='+sha;
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});page.on('pageerror',e=>console.error('PREVIEW ERROR',e.message));
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 await page.locator('.book-index').waitFor({timeout:60000});
 assert.equal(await page.locator('.book-index > a').count(),9);
 await page.locator('.book-index > a').filter({hasText:'Planets'}).click();
 await page.locator('.book-symbol-list a').filter({hasText:/Jupiter/}).first().click();
 await page.locator('#bookContent h2').filter({hasText:'Jupiter'}).waitFor();
 assert.equal(new URL(page.url()).searchParams.get('ref'),sha);
 console.log('Exact hosted preview verified: '+url);
}finally{await browser.close()}
