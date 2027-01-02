import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,390]){
  const context=await browser.newContext({viewport:{width,height:900},timezoneId:'America/Denver'});
  for(const [url,file] of [
   ['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],
   ['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],
   ['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']
  ])await context.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/planetary-calendar.html',{waitUntil:'domcontentloaded'});
  await page.locator('#calendarEventsViewButton').click();
  await page.waitForFunction(()=>document.querySelector('#celestialPlacements').options.length>0);
  const status=page.locator('#celestialStatus'),results=page.locator('#celestialResults');
  const query=async text=>{
   await page.locator('#celestialQuery').fill(text);
   await page.locator('#celestialQueryForm').getByRole('button',{name:'Search',exact:true}).click();
  };
  const ready=async (start,end,kind='exact')=>{
   await page.waitForFunction(([a,b,k])=>{const text=document.querySelector('#celestialStatus').textContent;return text.includes(k)&&text.includes(' · '+a+' → '+b+' ·')&&!text.startsWith('Searching')&&!text.startsWith('Checking');},[start,end,kind],{timeout:180000});
  };
  await query('Jupiter conjunction Saturn 1595–1625');
  await page.locator('#celestialRarity').selectOption('10');
  await page.locator('#celestialOrder').selectOption('longest');
  await ready(1595,1625);
  assert.equal(await page.locator('#celestialDirection').inputValue(),'range');
  assert.equal(await page.locator('#celestialYear').inputValue(),'1595');
  assert.equal(await page.locator('#celestialEndYear').inputValue(),'1625');
  assert.match(await status.innerText(),/Historical estimate/);
  const times=await results.locator('time').evaluateAll(xs=>xs.map(x=>x.dateTime));
  const intervals=await results.locator('[data-interval-years]').evaluateAll(xs=>xs.map(x=>Number(x.dataset.intervalYears)));
  assert.ok(times.some(x=>x.startsWith('1603'))&&times.some(x=>x.startsWith('1623')),JSON.stringify(times));
  assert.ok(intervals.every((x,i)=>x>=10&&(i===0||intervals[i-1]>=x)));
  assert.ok((await results.locator('a').first().getAttribute('href')).includes('sky-chart.html'));
  await page.locator('#celestialNextYear').click();
  await ready(1596,1626);
  assert.equal(await page.locator('#celestialEndYear').inputValue(),'1626');
  assert.equal(await page.locator('#celestialRarity').inputValue(),'10');
  await page.locator('#celestialPrevYear').click();
  await ready(1595,1625);
  await page.locator('#celestialEndYear').fill('1590');
  await page.locator('#celestialEndYear').dispatchEvent('change');
  assert.match(await status.innerText(),/must not precede/);
  assert.equal(await results.locator('a').count(),0);
  await page.locator('#celestialRarity').selectOption('0');
  await page.locator('#celestialOrder').selectOption('date');
  await query('Sun conjunction Moon 1–2');
  await ready(1,2);
  const ancient=await results.locator('time').evaluateAll(xs=>xs.map(x=>x.dateTime));
  assert.ok(ancient.some(x=>x.startsWith('0001-'))&&ancient.some(x=>x.startsWith('0002-')));
  assert.ok(ancient.every(x=>/^000[12]-/.test(x)));
  assert.equal(await page.locator('#celestialPrevYear').isDisabled(),true);
  await page.locator('#celestialMode').selectOption('lunation');
  await ready(1,2,'events');
  assert.equal(await results.locator('time').count(),40);
  await results.getByRole('button',{name:'Show more events'}).click();
  assert.equal(await results.locator('time').count(),80);
  await results.getByRole('button',{name:'Show more events'}).click();
  assert.ok((await results.locator('time').allTextContents()).some(x=>x.startsWith('0002-')));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);
  console.log('PASS inclusive historical range, rarity, range navigation, 1 CE, special mode pagination',width);
  await context.close();
 }
}finally{await browser.close()}
