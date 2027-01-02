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
  await page.clock.setFixedTime(new Date('2027-01-01T19:00:00Z'));
  await page.addInitScript(()=>localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([{id:'test-return',name:'Reference fixture',pinned:true,calcProfile:{instant:'1990-01-01T12:00:00Z',dateTime:'1990-01-01T05:00',timeZone:'America/Denver'},placements:{Saturn:{name:'Saturn',longitude:285.6573660017122},Sun:{name:'Sun',longitude:195}}}])));
  await page.goto('http://127.0.0.1:4173/planetary-calendar.html',{waitUntil:'domcontentloaded'});
  const explore=page.locator('#calendarExploreView');
  await explore.waitFor();
  assert.equal(await explore.locator('[data-explore]').count(),17);
  assert.equal(await explore.locator('.calendar-explore-art > svg').count(),17,'Every exploration has artwork');
  await page.waitForFunction(()=>[...document.querySelectorAll('#calendarExploreView [data-relphi-inline-glyph]')].every(svg=>svg.childElementCount>0),null,{timeout:30000});
  assert.equal(await explore.locator('.calendar-explore-art[data-art="return"] [data-relphi-inline-glyph]').count(),8,'All returns use canonical glyphs');
  assert.ok(await explore.locator('.calendar-explore-art').evaluateAll(arts=>arts.every(el=>el.getBoundingClientRect().height>0&&el.scrollWidth<=el.clientWidth+1)),'Artwork fits the cards');
  const card=explore.locator('[data-explore]').first();
  const cardStyle=await card.evaluate(el=>{const s=getComputedStyle(el);const panel=getComputedStyle(el.closest('.relphi-panel'));return [s.borderTopWidth,s.borderTopColor,panel.borderTopColor,s.borderTopLeftRadius]});
  assert.deepEqual(cardStyle,['1px',cardStyle[2],cardStyle[2],'12px'],'Explore tiles use canonical Relphi card outlines');
  await card.focus();
  assert.notEqual(await card.evaluate(el=>getComputedStyle(el).boxShadow),'none','Keyboard focus remains visible');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await explore.locator('[data-explore="return"][data-body="Saturn"]').click();
  await page.waitForFunction(()=>document.querySelector('#celestialStatus').textContent.includes('Connect a sky'));
  const queryStyle=await page.locator('#celestialQuery').evaluate(el=>{const s=getComputedStyle(el);const compare=document.createElement('span');compare.style.color='var(--relphi-board-line-strong)';el.parentNode.append(compare);const expected=getComputedStyle(compare).color;compare.remove();return [s.borderTopWidth,s.borderTopColor,expected]});
  assert.deepEqual(queryStyle,['1px',queryStyle[2],queryStyle[2]],'Event fields use the Relphi line token');
  const connector=page.locator('#celestialConnector');
  assert.equal(await connector.locator('.connector-picker > summary.relphi-button--quiet').count(),1,'Calendar shares the Book of Symbols connector disclosure');
  assert.ok(await connector.evaluate(el=>{const b=el.getBoundingClientRect();return [...el.querySelectorAll('summary')].every(s=>{const r=s.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1})}),'Closed connector stays inside its card');
  const picker=connector.locator('details.connector-picker');
  if(await picker.count()&&!(await picker.getAttribute('open')!==null))await picker.locator('summary').click();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Expanded Sky Connector fits viewport');
  await connector.locator('[data-add-sky="test-return"]').click();
  await page.locator('#celestialResults a').first().waitFor({timeout:60000});
  assert.match(await page.locator('#celestialResults').innerText(),/Saturn return · Reference fixture/);
  const instant=await page.locator('#celestialResults time').first().getAttribute('datetime');
  const difference=await page.evaluate(iso=>Math.abs(Astronomy.Ecliptic(Astronomy.GeoVector('Saturn',new Date(iso),true)).elon-285.6573660017122),instant);
  assert.ok(difference<0.001,'Return at the reference longitude');
  assert.match(await page.locator('#celestialResults a').first().getAttribute('href'),/sky-chart\.html/);
  for(const mode of ['conjunction','ingress','station','lunation','eclipse','transit','eclipse-contact','rare']){
    await page.locator('#calendarExploreViewButton').click();
    await explore.locator('[data-explore="'+mode+'"]').click();
    await page.locator('#celestialResults a').first().waitFor({timeout:90000});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),mode+' layout');
  }
  // Browse annual long-cycle closures without resetting the focus.
  await page.locator('#celestialDirection').selectOption('year');
  await page.locator('#celestialYear').fill('2027');
  await page.locator('#celestialYear').dispatchEvent('change');
  await page.locator('#celestialRarity').selectOption('10');
  await page.locator('#celestialMaxRarity').selectOption('100');
  await page.locator('#celestialOrder').selectOption('longest');
  const yearly=async year=>{
    await page.waitForFunction(y=>document.querySelector('#celestialStatus').textContent.includes('exact ')&&document.querySelector('#celestialStatus').textContent.includes(' · '+y+' ·'),String(year),{timeout:180000});
    const values=await page.locator('#celestialResults [data-interval-years]').evaluateAll(els=>els.map(el=>Number(el.dataset.intervalYears)));
    assert.ok(values.length>0,'Annual rare events '+year);
    assert.ok(values.every(n=>n>=10&&n<=100),'Both interval limits applied');
    assert.ok(values.every((n,i)=>i===0||values[i-1]>=n),'Longest intervals first');
  };
  await yearly(2027);
  await page.locator('#celestialNextYear').click();
  await yearly(2028);
  assert.equal(await page.locator('#celestialRarity').inputValue(),'10');
  assert.equal(await page.locator('#celestialMaxRarity').inputValue(),'100');
  assert.equal(await page.locator('#celestialOrder').inputValue(),'longest');
  await page.locator('#celestialPrevYear').click();
  await yearly(2027);
  await page.locator('#celestialMaxRarity').selectOption('5');
  await page.waitForFunction(()=>document.querySelector('#celestialStatus').textContent.includes('must not exceed'));
  assert.equal(await page.locator('#celestialResults .event-result').count(),0);
  await page.locator('#calendarHourViewButton').click();
  await page.locator('#heptagramSvg').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS unlocked exploration cards, real Sky Connector selection, exact Saturn return, event searches and responsive layout',width);
  await context.close();
 }
}finally{await browser.close()}
