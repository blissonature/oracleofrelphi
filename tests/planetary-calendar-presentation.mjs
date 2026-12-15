import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({headless:true});
try {
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,timezoneId:'America/Denver'});
  for(const [url,file] of [
    ['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],
    ['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],
    ['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']
  ]) await context.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:4173/planetaryhours.html#phShare=1&lat=40.7608&lon=-111.8910&tz=America%2FDenver&loc=Salt%20Lake%20City&dt=2026-12-14T19%3A00%3A00.000Z',{waitUntil:'domcontentloaded'});
  const section=page.locator('#tableSection');
  await section.locator('.ph-calendar-hour').nth(23).waitFor({timeout:45000});
  assert.equal(await section.locator('.ph-calendar-hour').count(),24);
  const dims=await section.evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth,window:innerWidth,paper:getComputedStyle(e).backgroundColor}));
  assert.equal(dims.paper,'rgb(255, 253, 248)'); assert.ok(dims.scroll<=dims.width+2,JSON.stringify(dims));
  const month=page.locator('#calendarMonthViewButton'), day=page.locator('#calendarDayViewButton');
  const row=section.locator('.ph-calendar-hour').first();
  await row.locator('.ph-calendar-hour-reading summary').click();
  assert.equal(await row.locator('details.ph-calendar-hour-reading').getAttribute('open'),'');
  await row.locator('[data-calendar-note-add]').click();
  await row.locator('textarea').fill('Chromium calendar regression');
  await row.locator('[data-calendar-note-save]').click();
  assert.match(await row.locator('.ph-calendar-notes').innerText(),/Chromium calendar regression/);
  await page.reload({waitUntil:'domcontentloaded'});
  await row.locator('.ph-calendar-notes').waitFor();
  assert.match(await row.locator('.ph-calendar-notes').innerText(),/Chromium calendar regression/);
  await page.locator('#calendarDisplay summary').click();
  await page.locator('#calendarDisplayNames').uncheck();
  assert.equal(await section.getAttribute('data-calendar-names'),'false');
  await page.locator('#calendarDisplayNames').check();
  await page.locator('#calendarSkyCalendars summary').click();
  assert.equal(await page.locator('#calendarSkyCalendars').getAttribute('open'),'');
  await month.click();
  await section.locator('.ph-calendar-month-day').first().waitFor({timeout:45000});
  assert.equal(await month.getAttribute('aria-pressed'),'true');
  assert.ok(await section.locator('.ph-calendar-month-day').count()>=28);
  const scroll=await section.locator('.ph-calendar-month-scroll').evaluate(e=>({width:e.clientWidth,scroll:e.scrollWidth}));
  if(width===390) assert.ok(scroll.scroll>scroll.width,'Month should scroll inside its own region');
  assert.ok(await section.evaluate(e=>e.scrollWidth<=e.clientWidth+2),'Calendar does not overflow');
  await page.locator('#calendarNextDay').click();
  await section.locator('.ph-calendar-month-day:not(.is-outside)').first().click();
  assert.equal(await day.getAttribute('aria-pressed'),'true');
  assert.equal(await section.locator('.ph-calendar-hour').count(),24);
  assert.match(await row.locator('a').first().getAttribute('href'),/sky-chart\.html/);
  await page.locator('#calendarToday').click();
  console.log('PASS actual calendar day/month, date navigation, note persistence, display/sky controls and layout',width);
  await context.close();
 }
}finally{await browser.close();}
