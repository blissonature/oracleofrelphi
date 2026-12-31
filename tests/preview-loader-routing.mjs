import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
const root='http://127.0.0.1:4173';
const sha='f132b8c9cacdd4aea41cd9b69d1a5b89fde086a6';
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try {
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390});
  const requests=[];
  await page.route('https://**/*',route=>{
   const url=route.request().url();
   if(url.includes('luxon'))return route.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')});
   if(url.includes('suncalc'))return route.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')});
   return route.abort();
  });
  await page.route('https://raw.githubusercontent.com/blissonature/oracleofrelphi/**',async route=>{
   const url=new URL(route.request().url());
   const [,owner,repo,revision,...segments]=url.pathname.split('/');
   assert.equal(revision,sha);
   const file=segments.join('/');requests.push(file);
   if(!existsSync(file)||!statSync(file).isFile())return route.abort();
   // Emulate a small per-request network delay rather than rely on runner speed.
   await new Promise(resolve=>setTimeout(resolve,100));
   return route.fulfill({path:path.resolve(file),headers:{'access-control-allow-origin':'*'}});
  });
  await page.route('**/sky-chart-preview/sky-chart.html?*',route=>route.fulfill({path:path.resolve(process.env.BASELINE_LOADER||'sky-chart-preview/sky-chart.html')}));
  const started=Date.now();
  await page.goto(root+'/sky-chart-preview/sky-chart.html?ref='+sha+'&view=glyph-canon#part-of-fortune',{waitUntil:'domcontentloaded'});
  const scope=process.env.BASELINE_LOADER?page.frameLocator('.ug-review iframe'):page;
  await scope.locator('#ugStatus').filter({hasText:'canonical glyph masters loaded'}).waitFor({timeout:90000});
  const elapsed=Date.now()-started;
  const assets=requests.filter(p=>/\.(?:js|css|html)$/.test(p));
  console.log(JSON.stringify({width,elapsed,dependencies:assets.length,rawRequests:requests.length}));
  assert.ok(await scope.locator('.ug-card').count()>=90);
  if(!process.env.BASELINE_LOADER){
   assert.equal(requests[0],'glyphs-unified-preview.html');
   assert.ok(!requests.includes('sky-chart.html'));
   assert.ok(!requests.some(p=>p.startsWith('sky-chart-')));
   assert.ok(assets.length<=7);
   assert.equal(await page.locator('iframe').count(),0);
   assert.equal(await page.locator('a').filter({hasText:'Return to Sky Chart'}).getAttribute('href'),root+'/sky-chart-preview/sky-chart.html?ref='+sha);
  }
  await scope.locator('[data-circle=false]').click();
  await scope.locator('.ug-card circle[style*="opacity: 0"]').first().waitFor({state:'attached'});
  if(!process.env.BASELINE_LOADER){
   requests.length=0;
   await page.locator('a').filter({hasText:'Return to Sky Chart'}).click();
   await page.locator('#skyFoundationRoot').waitFor({timeout:90000});
   assert.equal(requests[0],'sky-chart.html');
   assert.ok(requests.includes('sky-chart-foundation-v2.js'));
  }
  await page.close();
 }
}finally{await browser.close()}
