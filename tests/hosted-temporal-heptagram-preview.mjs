import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
async function capture(page,ctx,svg,kind,width){
  await svg.scrollIntoViewIfNeeded();
  const session=await ctx.newCDPSession(page);
  const result=await session.send('Page.captureScreenshot',{format:'png'});
  await fs.writeFile('temporal-preview-'+kind+'-'+width+'.png',Buffer.from(result.data,'base64'));
  await session.detach();
}
const host='https://oracleofrelphi.com';
const hash='#phShare=1&lat=40.7608&lon=-111.891&tz=America%2FDenver&loc=Salt%20Lake%20City&dt=2026-12-14T19%3A00%3A00.000Z';
const urls=[
 ['hours',host+'/drawing-board-preview/tarot.html?ref=c955d3125b3c0ee130d0ab85029ab9c1e73ebba7'+hash],
 ['calendar',host+'/drawing-board-preview/tarot.html?ref=bddd985e9c11ad3fac6197b262e59cc526306124'+hash],
 ['sky',host+'/sky-chart-preview/sky-chart.html?ref=164144cfc31ec720ca0ea9a987d97f72226b385c']
];
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function sample(name,instant,dateTime,offset){
 const asc=168+offset,cusps=Array.from({length:12},(_,i)=>(asc+i*30)%360);
 const raw={Sun:195,Moon:118,Mercury:206,Venus:169,Mars:167,Jupiter:307,Saturn:235,Uranus:254,Neptune:271,Pluto:213,Ascendant:168,Midheaven:76};
 return {name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{instant,dateTime,location:'Salt Lake City, Utah, United States',timeZone:'America/Denver',latitude:40.7608,longitude:-111.891,houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(raw).map(([k,v])=>{const longitude=(v+offset)%360;return[k,{name:k,longitude,sign:signs[Math.floor(longitude/30)],degree:longitude%30,minute:0,second:0}]}))};
}
const a=sample('Day sky','2026-12-14T19:00:00.000Z','2026-12-14T12:00',0),b=sample('Night sky','2026-12-15T04:00:00.000Z','2026-12-14T21:00',29);
const browser=await chromium.launch({headless:true});
try{
 await Promise.all([1440,390].map(async width=>{
  const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390,timezoneId:'America/Denver',serviceWorkers:'block'});
  for(const [url,file] of [['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']]) await ctx.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  await ctx.addInitScript(({a,b})=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));localStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a,b});
  const page=await ctx.newPage();
  for(const [kind,url] of urls){
    try{
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
      if(kind==='calendar'){const hour=page.locator('#calendarHourViewButton');await hour.waitFor({timeout:90000});await hour.click();}
      if(kind!=='sky'){
        const svg=page.locator('#heptagramSvg[data-temporal-heptagram="v1"]');
        await svg.waitFor({timeout:90000});
        assert.equal(await svg.getAttribute('data-half'),'bright');
        assert.equal(await svg.locator('.relphi-time-half-guide').count(),7);
        await page.locator('#heptagramHour').fill('13');
        assert.equal(await svg.getAttribute('data-half'),'dark');
        assert.equal(await svg.locator('.relphi-time-half-dark').count(),1);
        await page.locator('#heptagramHour').fill('19.5');
        assert.equal(await svg.getAttribute('data-hour-number'),'19');
        assert.ok(await svg.evaluate(n=>n.getBoundingClientRect().width>100));
        await capture(page,ctx,svg,kind,width);
      }else{
        await page.waitForFunction(()=>window.RelphiSkyCardShell?.get?.('B')?.heptagram?.dataset.canonicalSourceReady==='true',null,{timeout:120000});
        const card=page.locator('#skyFoundationB');
        await card.locator('[data-sky-drawer-tab="where"]').click();
        const svg=card.locator('.sky-where-when-draft-heptagram[data-canonical-heptagram-ready="true"]');
        await svg.waitFor({timeout:30000});
        assert.equal(await svg.getAttribute('data-half'),'dark');
        assert.equal(await svg.locator('.relphi-time-half-guide').count(),7);
        assert.equal(await svg.locator('.relphi-time-half-dark').count(),1);
        await capture(page,ctx,svg,kind,width);
      }
      console.log('PASS hosted exact preview',kind,width,page.url());
    }catch(error){console.error('FAIL hosted',kind,width,await page.locator('body').innerText().catch(()=>''));throw error}
  }
  await ctx.close();
 }));
}finally{await browser.close()}
