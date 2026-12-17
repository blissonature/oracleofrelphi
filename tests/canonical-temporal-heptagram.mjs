import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const origin='http://127.0.0.1:4173';
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
function sample(name,instant,dateTime,offset){
 const asc=168+offset,cusps=Array.from({length:12},(_,i)=>(asc+i*30)%360);
 const raw={Sun:195,Moon:118,Mercury:206,Venus:169,Mars:167,Jupiter:307,Saturn:235,Uranus:254,Neptune:271,Pluto:213,Ascendant:168,Midheaven:76};
 return {name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{instant,dateTime,location:'Salt Lake City, Utah, United States',timeZone:'America/Denver',latitude:40.7608,longitude:-111.891,houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(raw).map(([k,v])=>{const longitude=(v+offset)%360;return[k,{name:k,longitude,sign:signs[Math.floor(longitude/30)],degree:longitude%30,minute:0,second:0}]}))};
}
const a=sample('Day sky','2026-12-14T19:00:00.000Z','2026-12-14T12:00',0);
const b=sample('Night sky','2026-12-15T04:00:00.000Z','2026-12-14T21:00',29);
const read=locator=>locator.evaluate(svg=>({day:svg.dataset.planetaryDay,hour:svg.dataset.planetaryHour,number:svg.dataset.hourNumber,half:svg.dataset.half,recurrence:svg.dataset.recurrence,total:svg.dataset.totalOccurrences,progress:Number(svg.dataset.halfProgress),bright:svg.querySelector('.relphi-time-half-bright')?.dataset.fraction,dark:svg.querySelector('.relphi-time-half-dark')?.dataset.fraction,guides:svg.querySelectorAll('.relphi-time-half-guide').length}));
const browser=await chromium.launch({headless:true});
try {
 for(const width of [1440,390]){
  const ctx=await browser.newContext({viewport:{width,height:900},isMobile:width===390,hasTouch:width===390,timezoneId:'America/Los_Angeles'});
  for(const [url,file] of [['https://unpkg.com/suncalc@1.9.0/suncalc.js','node_modules/suncalc/suncalc.js'],['https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js','node_modules/luxon/build/global/luxon.min.js'],['https://cdn.jsdelivr.net/gh/cosinekitty/astronomy@master/source/js/astronomy.browser.min.js','vendor/astronomy-engine/astronomy.browser.min.js']]) await ctx.route(url,route=>route.fulfill({path:path.resolve(file),contentType:'application/javascript'}));
  await ctx.addInitScript(({a,b})=>{
   if(!localStorage.getItem('relphiSkyChartA'))localStorage.setItem('relphiSkyChartA',JSON.stringify(a));
   if(!localStorage.getItem('relphiSkyChartB'))localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
   localStorage.setItem('relphiSkyChartLastModeV1','comparison');
  },{a,b});
  const page=await ctx.newPage();
  page.on('pageerror',e=>console.log('PAGEERROR',e.message));
  const href=origin+'/planetaryhours.html#phShare=1&lat=40.7608&lon=-111.891&tz=America%2FDenver&loc=Salt%20Lake%20City&dt='+encodeURIComponent(a.calcProfile.instant);
  await page.goto(href,{waitUntil:'domcontentloaded'});
  const full=page.locator('#heptagramSvg[data-temporal-heptagram="v1"]');
  await full.waitFor({timeout:45000});
  const day=await read(full);
  assert.equal(day.half,'bright');assert.equal(day.guides,7);assert.equal(day.day,'moon');assert.equal(day.dark,undefined);
  const boundaries=await page.evaluate(()=>{
    const t=window.RelphiPlanetaryTime,loc=[40.7608,-111.891,'America/Denver'];
    const m=t.at(new Date('2026-12-14T19:00:00Z'),...loc);
    const at=instant=>t.at(instant,...loc);
    const sunset=at(m.frame.sunset),next=at(m.frame.end),before=at(new Date(m.frame.sunset-1));
    const dst=t.at(new Date('2026-03-08T08:30:00Z'),...loc);
    const gaps=m.rows.slice(1).every((r,i)=>+r.start===+m.rows[i].end);
    const edges=new Set([1,2,3].flatMap(k=>t.ORDER.map(x=>[x,t.step(x,k)].sort().join(':'))));
    return {sunset:[sunset.hourNumber,sunset.hourKey,sunset.halfFraction,sunset.bright],before:[before.hourNumber,before.bright],next:[next.hourNumber,next.dayKey,next.bright],sunsetKey:m.sunsetKey,nextKey:m.nextDayKey,edges:edges.size,gaps,dst:dst?.dayKey,polar:t.at(new Date('2026-06-21T12:00:00Z'),89,0,'UTC')===null,counts:m.rows.map(r=>t.describe(m.frame,m.dayKey,m.rows,r.start).recurrence)};
  });
  assert.deepEqual(boundaries.sunset,[13,boundaries.sunsetKey,0,false]);assert.deepEqual(boundaries.before,[12,true]);assert.deepEqual(boundaries.next,[1,boundaries.nextKey,true]);assert.equal(boundaries.edges,21);assert.ok(boundaries.gaps&&boundaries.polar);assert.equal(boundaries.dst,'saturn');assert.deepEqual(boundaries.counts,Array.from({length:24},(_,i)=>Math.floor(i/7)+1));
  await page.locator('#heptagramHour').fill('13');
  assert.equal((await read(full)).half,'dark');assert.equal((await read(full)).number,'13');
  await page.locator('#heptagramHour').fill('24.50');
  const late=await read(full);assert.equal(late.number,'24');assert.ok(late.progress>0.95&&late.progress<1);
  console.log('PASS full-size hour interaction, 24th hour, exact sunset/sunrise, DST, polar, recurrence, geometry',width);
  await page.goto(origin+'/sky-chart.html',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
  await page.waitForFunction(()=>['A','B'].every(slot=>window.RelphiSkyCardShell?.get?.(slot)?.heptagram?.dataset.canonicalSourceReady==='true'),null,{timeout:45000});
  const models=await page.evaluate(()=>['A','B'].map(slot=>{const refs=window.RelphiSkyCardShell.get(slot),svg=refs.heptagram;return {half:svg.dataset.half,day:svg.dataset.planetaryDay,hour:svg.dataset.planetaryHour,number:svg.dataset.hourNumber,progress:Number(svg.dataset.halfProgress),recurrence:svg.dataset.recurrence,total:svg.dataset.totalOccurrences,guide:svg.querySelectorAll('.relphi-time-half-guide').length,glyphs:svg.querySelectorAll('.sky-ph-planet').length}}));
  assert.equal(models[0].half,'bright');assert.equal(models[1].half,'dark');assert.equal(models[0].day,day.day);assert.equal(models[0].hour,day.hour);assert.equal(models[0].number,day.number);assert.equal(models[0].progress,day.progress);assert.equal(models[0].recurrence,day.recurrence);assert.equal(models[0].total,day.total);assert.ok(models.every(m=>m.guide===7&&m.glyphs===7));
  await page.waitForFunction(()=>['A','B'].every(slot=>window.RelphiSkyCardShell.get(slot)?.whereFingerprint?.querySelector('.relphi-time-half-bright')),null,{timeout:15000});
  assert.equal(await page.locator('#skyFoundationB .sky-where-fingerprint-heptagram .relphi-time-half-dark').count(),1);
  console.log('PASS committed A/B and derived fingerprints, full/mini exact parity',width);
  const card=page.locator('#skyFoundationB');
  await card.locator('[data-sky-drawer-tab="where"]').click();
  const form=card.locator('.sky-where-when-editor');
  await form.waitFor({timeout:15000});
  const draft=form.locator('.sky-where-when-draft-heptagram[data-canonical-heptagram-ready="true"]');
  await draft.waitFor({timeout:30000});
  const draftState=await read(draft);
  assert.equal(draftState.half,'dark');assert.equal(draftState.number,models[1].number);
  const link=form.locator('[data-draft-where-when-link="true"]');
  const jump=new URL(await link.evaluate(a=>a.href));
  assert.equal(new URLSearchParams(jump.hash.slice(1)).get('dt'),b.calcProfile.instant);
  await form.locator('[data-ww-field="time-unknown"]').check();
  await draft.waitFor({state:'detached',timeout:10000});
  console.log('PASS draft B preview, exact instant handoff, unknown-time suppression',width);
  await page.goto(jump.href,{waitUntil:'domcontentloaded'});
  await full.waitFor({timeout:30000});const handoff=await read(full);
  assert.equal(handoff.half,'dark');assert.equal(handoff.number,models[1].number);assert.equal(handoff.progress,models[1].progress);
  console.log('PASS Sky Card to Planetary Hours handoff',width);
  await ctx.close();
 }
} finally {await browser.close()}
