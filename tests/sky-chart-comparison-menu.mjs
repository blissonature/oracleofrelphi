import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(name,instant,latitude,longitude)=>({name,calcProfile:{instant,dateTime:instant.slice(0,16),latitude,longitude,location:'Birthplace',timeZone:'UTC',houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Ascendant:165,Midheaven:70,Sun:196,Moon:118,Mercury:185,Venus:170,Mars:169,Jupiter:307,Saturn:235}).map(([name,longitude])=>[name,{name,longitude}]))});
const a=sky('One','1990-10-08T12:00:00Z',40,170);
const b=sky('Two','1992-10-08T12:00:00Z',30,-170);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [1280,390]){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
  await page.addInitScript(({a,b})=>{
    sessionStorage.setItem('relphiSkyChartLastModeV1','single');
    sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));
    localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([a,b]));
  },{a,b});
  await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:40000});
  await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]');
  const act=async l=>mobile?l.tap():l.click();
  const menu=page.locator('[data-compare-invitation]');
  const launch=async method=>{
    await menu.waitFor();
    const bounds=await menu.boundingBox();
    assert.ok(bounds.x>=0&&bounds.x+bounds.width<=width+1);
    if(!await menu.evaluate(n=>n.open))await act(menu.locator('summary'));
    await act(menu.locator(method==='direct'?'[data-card-compare-moment]':'[data-method="'+method+'"]'));
  };
  const calculate=async()=>{
    await act(menu.locator('[type=submit]'));
    await page.waitForFunction(()=>window.RelphiSkyStartupMode.hasComparisonSky() ||
      document.querySelector('[data-compare-invitation] output')?.textContent.startsWith('Age '));
  };
  const close=async()=>{
    await act(page.locator('#skyFoundationB [data-remove-sky-b]'));
    await page.waitForFunction(()=>window.RelphiSkyStartupMode.readMode()==='single');
    assert.equal(await page.evaluate(()=>JSON.parse(sessionStorage.relphiSkyChartA).calcProfile.instant),a.calcProfile.instant);
  };
  console.log(width,await page.locator('[data-sky-experience]').evaluateAll(ns=>ns.map(n=>n.title)),await menu.isVisible());
  assert.equal(await page.locator('[data-sky-experience]').count(),2);
  assert.deepEqual(await page.locator('[data-sky-experience]').evaluateAll(ns=>ns.map(n=>n.title)),['Learn','Explore Real Moments']);
  await act(page.locator('[data-sky-experience="learn"]'));
  await menu.waitFor({state:'hidden'});
  await act(page.locator('[data-sky-experience="single"]'));
  const calc=page.locator('[data-calculate-invitation]');
  assert.equal(await menu.locator('[data-method="profection"]').count(),0);
  await act(calc.locator('summary'));
  const selectCalc=async method=>{await act(calc.locator('[data-method="'+method+'"]'));};
  const submitCalc=()=>act(calc.locator('[type=submit]'));
  const aBefore=await page.evaluate(()=>sessionStorage.relphiSkyChartA);
  await selectCalc('profection');
  for(const [date,expected] of [['2020-10-07','Age 29 · House 6 · Aquarius'],['2020-10-08','Age 30 · House 7 · Pisces']]){
    await calc.locator('input[type=date]').fill(date);
    await submitCalc();
    const output=await calc.locator('output').textContent();
    assert.ok(output.includes(expected));
    assert.equal(await calc.locator('[data-calc-lord]').getAttribute('data-calc-lord'),expected.includes('Pisces')?'Jupiter':'Saturn');
  }
  const lord=calc.locator('[data-calc-lord="Jupiter"]');
  await act(lord);
  await page.waitForFunction(()=>document.documentElement.dataset.skyCardRulerFocus==='Jupiter');
  assert.equal(await lord.getAttribute('aria-pressed'),'true');
  assert.ok(await page.locator('#skyFoundationWheelMount [data-placement="jupiter"].sky-card-ruler-kept').count()>0);
  await act(lord);
  await page.waitForFunction(()=>!document.documentElement.dataset.skyCardRulerFocus);
  await selectCalc('firdaria');
  await calc.locator('input[type=date]').fill('2020-10-08');
  await submitCalc();
  assert.match(await calc.locator('output').textContent(),/Age 30 · Night chart/);
  assert.equal(await calc.locator('[data-calc-lord]').first().getAttribute('data-calc-lord'),'Jupiter');
  assert.equal(await calc.locator('[data-calc-lord]').count(),2);
  await selectCalc('decennials');
  await calc.locator('input[type=date]').fill('2020-10-08');await submitCalc();
  assert.equal(await calc.locator('[data-calc-lord]').count(),2);
  await selectCalc('releasing');
  await calc.locator('input[type=date]').fill('2020-10-08');
  await submitCalc();
  assert.match(await calc.locator('output').textContent(),/Level 1 · Spirit/);
  assert.equal(await calc.locator('[data-calc-lord]').count(),2);
  await selectCalc('lots');await submitCalc();
  assert.equal(await calc.locator('.sky-calculation-row').count(),7);
  assert.match(await calc.locator('output').textContent(),/Night formula/);
  for(const method of ['antiscia','twelfth']){
    await selectCalc(method);await submitCalc();
    assert.ok(await calc.locator('.sky-calculation-row').count()>=7);
  }
  await selectCalc('midpoints');await submitCalc();
  assert.equal(await calc.locator('.sky-calculation-row').count(),2);
  assert.equal(await page.evaluate(()=>sessionStorage.relphiSkyChartA),aBefore);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('relphiSkyChartB')),null);
  assert.equal(await page.locator('#skyFoundationWheelMount svg[data-outer-sky="B"]').count(),0);
  const dims=await calc.locator('form').evaluate(n=>({width:n.clientWidth,scroll:n.scrollWidth}));
  assert.ok(dims.scroll<=dims.width+1,JSON.stringify(dims));
  await act(calc.locator('summary'));
  for(const method of ['progression','davison']){
    await launch(method);
    if(method==='progression')await menu.locator('input').fill('2020-10-08');
    else await menu.locator('select').selectOption('0');
    await calculate();
    await page.locator('#skyFoundationWheelMount svg[data-outer-sky="B"]').waitFor();
    assert.equal(await page.locator('[data-sky-experience="single"]').getAttribute('aria-pressed'),'true');
    const p=await page.evaluate(()=>JSON.parse(sessionStorage.relphiSkyChartB).calcProfile);
    console.log(width,method,p.instant,p.latitude,p.longitude);
    assert.equal(Date.parse(p.instant),method==='progression'?Date.parse(a.calcProfile.instant)+30*86400000:(Date.parse(a.calcProfile.instant)+Date.parse(b.calcProfile.instant))/2);
    if(method==='davison'){assert.equal(+p.latitude,35);assert.equal(+p.longitude,-180)}
    await close();
  }
  await launch('direct');
  await page.locator('#skyFoundationB .sky-where-when-editor').waitFor();
  await close();
  assert.deepEqual(errors,[]);
  console.log('PASS',width);await page.close();
 }
}finally{await browser.close()}
