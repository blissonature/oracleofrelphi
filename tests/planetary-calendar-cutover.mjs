import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';

const browser=await chromium.launch({headless:true});
const origin='http://127.0.0.1:4173';
try {
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},timezoneId:'America/Denver'});
  for(const [url,file] of [
   ['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],
   ['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],
   ['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']
  ])await context.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  const page=await context.newPage();
  await page.goto(origin+'/index.html',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('a[href*="planetaryhours.html"]').count(),0);
  await page.locator('a[href="planetary-calendar.html"]').first().click();
  await page.locator('#calendarExploreView').waitFor();
  assert.equal(await page.locator('#calendarExploreView [data-explore]').count(),17);
  const hash='phShare=1&lat=40.7608&lon=-111.891&tz=America%2FDenver&loc=Salt%20Lake%20City&dt=1983-11-16T12%3A37%3A00.000Z';
  await page.goto(origin+'/planetaryhours.html?body=Saturn#'+hash,{waitUntil:'domcontentloaded'});
  await page.waitForURL('**/planetary-calendar.html?*');
  await page.locator('[data-sky-body="Saturn"][aria-expanded="true"]').waitFor();
  assert.equal(await page.locator('#datePick').inputValue(),'1983-11-16');
  assert.match(await page.locator('#timePick').inputValue(),/^05:37/);
  assert.match(await page.locator('#locationSearch').inputValue(),/Salt Lake City/);
  assert.match(await page.locator('#phCurrentWheelCard').getAttribute('href'),/1983-11-16T05%3A37/);
  assert.ok(await page.evaluate(()=>window.RelphiSect===window.RelphiPlanetaryHoursSect&&typeof window.RelphiSect.calculate==='function'));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.goto(origin+'/tarot.html?entry=planet%3Asaturn',{waitUntil:'domcontentloaded'});
  const link=page.locator('.book-tool-link a');
  await link.waitFor({timeout:60000});
  assert.match(await link.getAttribute('href'),/planetary-calendar\.html\?view=hour&body=Saturn$/);
  await link.click();
  await page.locator('[data-sky-body="Saturn"][aria-expanded="true"]').waitFor();
  await page.goto(origin+'/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>typeof window.RelphiSkyWhereWhen?.planetaryHoursHref==='function',null,{timeout:60000});
  const href=await page.evaluate(()=>RelphiSkyWhereWhen.planetaryHoursHref({latitude:40.7608,longitude:-111.891,timeZone:'America/Denver',location:'Salt Lake City',instant:'1983-11-16T12:37:00.000Z'}));
  assert.match(href,/planetary-calendar\.html\?view=hour#.*dt=1983-11-16T12%3A37/);
  await page.goto(href,{waitUntil:'domcontentloaded'});
  await page.locator('#heptagramSvg').waitFor();
  assert.equal(await page.locator('#datePick').inputValue(),'1983-11-16');
  console.log('PASS Planetary Calendar cutover: home, legacy exact time/location, Book of Symbols, Sky Chart',width);
  await context.close();
 }
} finally {await browser.close()}
