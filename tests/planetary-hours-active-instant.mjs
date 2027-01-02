import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';

const browser=await chromium.launch({headless:true});
try {
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,timezoneId:'America/Denver'});
  await context.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await context.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  const page=await context.newPage();
  await page.goto('http://127.0.0.1:4173/planetary-calendar.html?view=hour#phShare=1&lat=40.7608&lon=-111.8910&tz=America%2FDenver&loc=Salt%20Lake%20City&dt=1983-11-16T12%3A37%3A00.000Z',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.RelphiPlanetaryHoursMoment?.read()?.instant);
  const clock=page.locator('#phPanelCurrentTime'),slider=page.locator('#heptagramHour');
  const check=async(date,time,expected)=>{
    assert.equal(await clock.textContent(),expected);
    const data=await page.evaluate(()=>({ctx:window.RelphiPlanetaryHoursMoment.read(),link:new URL(document.getElementById('phCurrentWheelCard').href).searchParams.get('datetime')}));
    assert.equal(data.link,date+'T'+time+':00');
    assert.equal(data.ctx.preview,false);
  };
  await check('1983-11-16','05:37','5:37 AM');
  const sect=page.locator('#phSectLine'),cards=page.locator('#wandererGrid [data-sky-body]');
  await cards.first().waitFor({timeout:45000});
  assert.equal(await page.locator('.ph-wanderer-sect').count(),0,'Sect details are not shown on unexpanded tiles');
  for(const name of ['Sun','Moon','Mercury','Venus','Mars','Jupiter','Saturn']){
    const tile=page.locator('#wandererGrid [data-sky-body="'+name+'"]');
    await tile.click();
    assert.equal(await tile.locator('.ph-wanderer-sect').count(),1,name+' expanded sect');
    assert.equal(await page.locator('.ph-wanderer-sect').count(),1,'Only the expanded tile has sect');
    assert.ok(await tile.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Tile fits viewport');
    await tile.click();
  }
  assert.match(await sect.getAttribute('data-copy'),/Night Sect.*Contrary.*Halb/);
  console.log('PASS responsive expanded sect details and preserved full copy',viewport.width);
  const span=await page.locator('#ph-hour-row-24 .ph-calendar-hour-time span').allTextContents();
  assert.equal(span.length,2);
  const toMin=s=>{const m=s.match(/(\d+):(\d+)\s*(AM|PM)/i);return (+m[1]%12+(m[3].toUpperCase()==='PM'?12:0))*60+ +m[2]};
  const end=toMin(span[1]),start=toMin(span[0]),mid=(start+Math.floor(((end-start+1440)%1440)/2))%1440;
  const hh=String(Math.floor(mid/60)).padStart(2,'0'),mm=String(mid%60).padStart(2,'0');
  const fmt=(Math.floor(mid/60)%12||12)+':'+mm+(mid<720?' AM':' PM');
  
  await page.locator('#datePick').fill('1983-11-16');await page.locator('#timePick').fill(hh+':'+mm);await page.locator('#timePick').dispatchEvent('change');
  await check('1983-11-16',hh+':'+mm,fmt);
  assert.match(await page.locator('#heptagramHourLabel').textContent(),/hour 24 of 24/i);
  assert.ok(Number(await slider.inputValue())>=24);
  await slider.evaluate(el=>{el.value='24.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await page.locator('#heptagramHourLabel').textContent(),/^Previewing.*hour 24 of 24/i);
  await page.locator('#timePick').fill('05:37');await page.locator('#timePick').dispatchEvent('change');
  await check('1983-11-16','05:37','5:37 AM');
  await page.locator('#timeFormatToggle').click();await check('1983-11-16','05:37','05:37');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.RelphiPlanetaryHoursMoment?.read()?.instant);
  await check('1983-11-16','05:37','5:37 AM');
  console.log('PASS exact manual instant, final hour, preview reset, formatting, reload',viewport.width);
  await context.close();
 }
}finally{await browser.close();}
