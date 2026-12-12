import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs/promises';
const ref=process.env.RELPHI_PREVIEW_REF;
const hosted=process.env.RELPHI_HOSTED_PREVIEW==='1';
if(!/^[0-9a-f]{40}$/.test(ref||''))throw Error('Missing exact preview ref');
const origin=hosted?'https://oracleofrelphi.com':'http://127.0.0.1:4173';

const browser=await chromium.launch({headless:true});
try {
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  const context=await browser.newContext({viewport,isMobile:viewport.width===390,hasTouch:viewport.width===390,timezoneId:'America/Denver'});
  await context.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await context.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  if(!hosted){
    const serve=async route=>{
      const url=new URL(route.request().url());
      const prefix=url.hostname==='raw.githubusercontent.com'?'/blissonature/oracleofrelphi/'+ref+'/':'/gh/blissonature/oracleofrelphi@'+ref+'/';
      if(!url.pathname.startsWith(prefix))return route.continue();
      const file=path.resolve(decodeURIComponent(url.pathname.slice(prefix.length)));
      if(!file.startsWith(process.cwd()+path.sep))return route.abort();
      const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.ico':'image/x-icon'}[path.extname(file)]||'application/octet-stream';
      try{await route.fulfill({body:await fs.readFile(file),contentType:mime,headers:{'access-control-allow-origin':'*'}})}catch{await route.fulfill({status:404,body:'Not found',headers:{'access-control-allow-origin':'*'}})}
    };
    await context.route('https://raw.githubusercontent.com/blissonature/oracleofrelphi/**',serve);
    await context.route('https://cdn.statically.io/gh/blissonature/oracleofrelphi@*/**',serve);
  }
  const page=await context.newPage();
  await page.goto(origin+'/sky-chart-preview/sky-chart.html?ref='+ref+'#phShare=1&lat=40.7608&lon=-111.8910&tz=America%2FDenver&loc=Salt%20Lake%20City&dt=1983-11-16T12%3A37%3A00.000Z',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.planetary-page',{timeout:90000});
  assert.equal(new URL(page.url()).origin,origin);
  assert.equal(await page.locator('html').getAttribute('data-relphi-preview-page'),'planetaryhours');
  assert.equal(await page.locator('#skyFoundationRoot').count(),0);
  await page.waitForFunction(()=>window.RelphiPlanetaryHoursMoment?.read()?.instant);
  const clock=page.locator('#phPanelCurrentTime'),slider=page.locator('#heptagramHour');
  const check=async(date,time,expected)=>{
    assert.equal(await clock.textContent(),expected);
    const data=await page.evaluate(()=>({ctx:window.RelphiPlanetaryHoursMoment.read(),link:new URL(document.getElementById('phCurrentWheelCard').href).searchParams.get('datetime')}));
    assert.equal(data.link,date+'T'+time);
    assert.equal(data.ctx.preview,false);
    assert.equal(await page.evaluate(()=>new URL(document.getElementById('phCurrentWheelCard').href).searchParams.get('ref')),'d6dab66154a0d4ce59e7d8045dd71c8d2de07fab');
  };
  await check('1983-11-16','05:37','5:37 AM');
  const sect=page.locator('#phSectLine'),sectSummary=sect.locator('summary');
  await sect.locator('.ph-sect-planet').nth(6).waitFor({timeout:45000});
  assert.equal(await sect.locator('.ph-sect-planet').count(),7);
  assert.equal(await sect.locator('.ph-sect-guide-label').textContent(),'Key & guide');
  assert.ok(await sect.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Sect summary does not overflow');
  assert.ok(await sect.evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=12),'Legible font size');
  await sectSummary.click();
  assert.equal(await sect.getAttribute('open'),'');
  assert.equal(await sect.locator('.ph-sect-planet').count(),7,'No duplicate planet rows');
  assert.equal(await sect.locator('.ph-sect-planet-name:visible').count(),7);
  assert.equal(await sect.locator('.ph-sect-key dt').count(),9);
  assert.match(await sect.locator('.ph-sect-key').innerText(),/H — Halb/);
  assert.ok(await sect.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Expanded sect fits viewport');
  await sectSummary.click();
  assert.equal(await sect.getAttribute('open'),null);
  const serialized=await sect.evaluate(el=>{
    const selection=getSelection(),range=document.createRange();
    range.selectNodeContents(el.querySelector('.ph-sect-tokens'));selection.removeAllRanges();selection.addRange(range);
    const clipboardData=new DataTransfer();
    document.dispatchEvent(new ClipboardEvent('copy',{clipboardData,bubbles:true,cancelable:true}));
    selection.removeAllRanges();return clipboardData.getData('text/plain');
  });
  assert.match(serialized,/Night Sect.*Contrary.*Halb/);
  console.log('PASS responsive sect key, expanded full labels, preserved full copy',viewport.width);
  const span=(await page.locator('#ph-hour-row-24 td').nth(1).textContent()).split('–');
  assert.equal(span.length,2);
  const toMin=s=>{const m=s.match(/(\d+):(\d+)\s*(AM|PM)/i);return (+m[1]%12+(m[3].toUpperCase()==='PM'?12:0))*60+ +m[2]};
  const end=toMin(span[1]),start=toMin(span[0]),mid=(start+Math.floor(((end-start+1440)%1440)/2))%1440;
  const hh=String(Math.floor(mid/60)).padStart(2,'0'),mm=String(mid%60).padStart(2,'0');
  const fmt=(Math.floor(mid/60)%12||12)+':'+mm+(mid<720?' AM':' PM');
  await page.locator('#settingsDetails').evaluate(el=>el.open=true);
  await page.locator('#datePick').fill('1983-11-16');await page.locator('#timePick').fill(hh+':'+mm);await page.locator('#applyDT').click();
  await check('1983-11-16',hh+':'+mm,fmt);
  assert.match(await page.locator('#heptagramHourLabel').textContent(),/hour 24 of 24/);
  assert.ok(Number(await slider.inputValue())>=24);
  await slider.evaluate(el=>{el.value='24.5';el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.match(await page.locator('#heptagramHourLabel').textContent(),/^Previewing.*hour 24 of 24/);
  await page.locator('#timePick').fill('05:37');await page.locator('#applyDT').click();
  await check('1983-11-16','05:37','5:37 AM');
  await page.locator('#timeFormatToggle').click();await check('1983-11-16','05:37','05:37');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.RelphiPlanetaryHoursMoment?.read()?.instant);
  await check('1983-11-16','05:37','5:37 AM');
  console.log('PASS '+(hosted?'hosted':'local first-party loader')+' exact manual instant, final hour, preview reset, formatting, reload',viewport.width);
  await context.close();
 }
}finally{await browser.close();}
