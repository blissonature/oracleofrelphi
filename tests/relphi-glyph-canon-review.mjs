import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
const root=process.env.RELPHI_TEST_ORIGIN||'http://127.0.0.1:4173';
const sha='e5c0ffd2f6af727b9ac7ca4b124e00743fd16cc0';
const lots={'part-of-spirit':'PS','part-of-eros':'PE','part-of-necessity':'PNc','part-of-courage':'PC','part-of-victory':'PV','part-of-nemesis':'PNm'};
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
  page.setDefaultTimeout(30000);
  await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
  // Exercise the hosted preview loader itself. Its revision-pinned requests
  // are served from this checkout so the test also runs before publication.
  await page.route('**/sky-chart-preview/**',r=>{
    const pathname=new URL(r.request().url()).pathname;
    const file=pathname.slice(1);
    if(!existsSync(file))return r.abort();
    return r.fulfill({path:path.resolve(file)});
  });
  await page.route('https://raw.githubusercontent.com/blissonature/oracleofrelphi/**',r=>{
    const file=new URL(r.request().url()).pathname.split('/').slice(4).join('/');
    return existsSync(file)?r.fulfill({path:path.resolve(file),headers:{'access-control-allow-origin':'*'}}):r.abort();
  });
  let expected;
  for(const url of [root+'/glyphs-unified-preview.html',root+'/sky-chart-preview/sky-chart.html?ref='+sha+'&view=glyph-canon#part-of-fortune']){
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const scope=url.includes('view=glyph-canon')?page.frameLocator('.ug-review iframe'):page;
    await scope.locator('#ugStatus').filter({hasText:'canonical glyph masters loaded'}).waitFor();
    assert.equal(await scope.locator('[data-canon-identity="part-of-fortune"]').count(),1);
    const sample=await scope.locator('[data-canon-identity]').evaluateAll(nodes=>nodes.map(n=>({id:n.dataset.canonIdentity,text:n.querySelector('text.relphi-canonical-glyph')?.textContent,transform:n.querySelector('.relphi-canonical-glyph')?.getAttribute('transform'),circle:n.querySelector('circle')?.getAttribute('r')})));
    for(const [id,text] of Object.entries(lots))assert.equal(sample.find(n=>n.id===id)?.text,text);
    if(expected)assert.deepEqual(sample,expected,'Revision review must render identical masters to canonical list');
    else expected=sample;
    await scope.locator('[data-circle="false"]').click();
    await scope.locator('[data-canon-identity="part-of-nemesis"] circle[style*="opacity: 0"]').waitFor({state:'attached'});
    assert.equal(await scope.locator('[data-canon-identity="part-of-nemesis"] text').textContent(),'PNm');
    console.log('PASS',width,url,'masters',sample.length);
  }
  await page.close();
 }
}finally{await browser.close()}
