import {chromium} from 'playwright';
import path from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/sky-chart.html';
const duration=Number(process.env.RELPHI_IDLE_MS||5000);
const signs=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const raw={Sun:0,Moon:60,Mercury:267.1,Venus:210,Mars:167.87,Jupiter:146.8,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:168.38,Descendant:348.38,Midheaven:76.28,IC:256.28,Chiron:26.3,'North Node':40.3,'South Node':220.3,Lilith:44.23,'Part of Fortune':244.97,Vertex:330.33};
const cusps=Array.from({length:12},(_,i)=>(168.38+i*30)%360);
const sky={name:'Static test sky',houseSystem:'equal-house',houseCusps:cusps,calcProfile:{houseCusps:cusps,houseSystem:'equal-house',instant:'2026-10-17T12:00:00Z',dateTime:'2026-10-17T06:00',latitude:'40.7608',longitude:'-111.891',location:'Salt Lake City, Utah, United States',timeZone:'America/Denver',timePrecision:'minute',timeUnknown:false},placements:Object.fromEntries(Object.entries(raw).map(([name,longitude])=>[name,{name,longitude,sign:signs[Math.floor(longitude/30)],degree:Math.floor(longitude%30),minute:Math.floor(longitude%1*60),second:0}]))};
try{
 for(const [mode,width] of [['learn',390],['single',390],['single',1440]]){
  const page=await browser.newPage({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700,deviceScaleFactor:1});
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Test-only callback telemetry, no application modifications.
  await page.addInitScript(({mode,sky})=>{
   if(mode==='single'){localStorage.setItem('relphiSkyChartA',JSON.stringify(sky));localStorage.setItem('relphiSkyChartLastModeV1','single')}
   let counts={raf:{},observer:{},timeout:{},interval:{},event:{}};
   const site=()=>String(new Error().stack).split('\n').slice(3,5).map(x=>x.trim().replace(/https?:\/\/[^/]+\//g,'')).join(' <- ');
   const bump=(type,key)=>counts[type][key]=(counts[type][key]||0)+1;
   const raf=window.requestAnimationFrame;window.requestAnimationFrame=function(fn){const key=site();return raf.call(window,t=>{bump('raf',key);fn(t)})};
   const mo=window.MutationObserver;window.MutationObserver=class extends mo{constructor(fn){const key=site();super((rs,ob)=>{bump('observer',key);fn(rs,ob)})}};
   for(const [name,type] of [['setTimeout','timeout'],['setInterval','interval']]){const native=window[name];window[name]=function(fn,delay,...args){if(typeof fn!=='function')return native.call(window,fn,delay,...args);const key=site();return native.call(window,(...v)=>{bump(type,key);fn(...v)},delay,...args)}}
   const dispatch=window.dispatchEvent;window.dispatchEvent=function(ev){if(ev.type.startsWith('relphi:'))bump('event',ev.type);return dispatch.call(window,ev)};
   window.__idleProfile={reset(){counts={raf:{},observer:{},timeout:{},interval:{},event:{}}},report(){return counts}};
  },{mode,sky});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false'&&document.querySelector('#skyFoundationWheelMount svg'),{timeout:30000});
  const session=await page.context().newCDPSession(page);await session.send('Performance.enable');
  const metric=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(x=>[x.name,x.value]));
  const sample=async(label,ms=duration)=>{
   await page.waitForTimeout(3500);
   await page.evaluate(()=>window.__idleProfile.reset());
   const before=await metric();
   await page.waitForTimeout(ms);
   const after=await metric();
   const data=await page.evaluate(()=>window.__idleProfile.report());
   const top=Object.fromEntries(Object.entries(data).map(([key,values])=>[key,Object.entries(values).sort((a,b)=>b[1]-a[1]).slice(0,18)]));
   console.log('IDLE_PROFILE',JSON.stringify({mode,width,label,duration:ms,taskSeconds:after.TaskDuration-before.TaskDuration,scriptSeconds:after.ScriptDuration-before.ScriptDuration,layoutCount:after.LayoutCount-before.LayoutCount,top,errors}));
   const rafs=Object.values(data.raf).reduce((sum,n)=>sum+n,0);
   assert.ok(rafs<=2,`${mode} ${label}: static chart still schedules ${rafs} animation callbacks`);
   assert.ok(after.LayoutCount-before.LayoutCount<=2,`${mode} ${label}: repeated idle layout`);
   assert.ok(after.TaskDuration-before.TaskDuration<ms/1000*.05,`${mode} ${label}: idle main-thread work exceeds 5%`);
   assert.deepEqual(errors,[],'No uncaught application errors');
  };
  await sample('startup');
  const rows=page.locator('.sky-foundation-relationship-row:visible');
  if(await rows.count()){await rows.first().click({timeout:5000}).catch(e=>console.log('row interaction',e.message));await sample('relationship selected')}
  if(mode==='single'){
   await page.locator('#skyResultsConfigurationsTab').click();
   const panel=page.locator('#skyFoundationConfigurations');
   const selector=panel.locator('.sky-configuration-selector');
   if(!(await selector.evaluate(n=>n.open)))await selector.locator('summary').click();
   const master=panel.locator('[data-configuration-row="all"] [data-configuration-scope="all"]');
   await master.check();
   const yod=panel.locator('[data-configuration-type="yod"].sky-configuration-result-tile');
   await yod.waitFor({state:'visible'});
   await page.locator('#skyResultsRelationshipsTab').click();
   await page.locator('[data-aspect-filter-toggle]').click();
   const menu=page.locator('#skyChartAspectPopover');
   const group=id=>menu.locator('[data-aspect-matrix-scope="all"][data-aspect-matrix-aspect="group:'+id+'"]');
   for(const id of ['minor','harmonic'])if(await group(id).isChecked()||await group(id).evaluate(n=>n.indeterminate)){await group(id).check();await group(id).uncheck();}
   await group('major').uncheck();
   await group('major').check();
   assert.equal(await group('major').isChecked(),true);
   assert.equal(await group('minor').isChecked(),false);
   assert.equal(await group('harmonic').isChecked(),false);
   await page.locator('[data-aspect-filter-toggle]').click();
   await page.waitForTimeout(1000);
   console.log('FOCUS_STATE',JSON.stringify(await page.evaluate(()=>({mode:window.RelphiSkyStartupMode.readMode(),signs:window.RelphiSkyStartupMode.usesSignAspects(),editing:document.documentElement.dataset.skyWhereWhenEditing,selection:document.documentElement.dataset.skyAspectSelection,matrix:window.RelphiSkyWorkingStorage.getItem('relphiSkyAspectMatrixV1'),rows:[...document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row')].filter(row=>!['conjunction','opposition','trine','square','sextile'].includes(row.dataset.aspect)&&row.getClientRects().length).map(row=>({aspect:row.dataset.aspect,classes:row.className,hidden:row.hidden,display:getComputedStyle(row).display,scope:row.dataset.relationshipMode})),errors:[]}))));
   const nonMajor=await page.locator('#skyFoundationRelationshipList>.sky-foundation-relationship-row:visible').evaluateAll(rows=>rows.filter(row=>!['conjunction','opposition','trine','square','sextile'].includes(row.dataset.aspect)).map(row=>row.dataset.aspect));
   assert.deepEqual(nonMajor,[],'Major-only Focus must exclude all minor and harmonic native Aspects even with every configuration selected');
   await page.locator('#skyResultsConfigurationsTab').click();
   const summary=yod.locator('.sky-configuration-result-summary');
   await summary.click({timeout:15000});
   const minorConstituents=yod.locator('[data-configuration-aspect][data-aspect="quincunx"]:visible');
   assert.equal(await minorConstituents.count(),2,'Yod still shows both constituent quincunxes');
   const embedded=minorConstituents.first();
   await embedded.click();
   const strip=embedded.locator('.inline-rel-progressive-strip');
   await strip.waitFor({state:'visible'});
   const geometry=await strip.evaluate(n=>{
    const owner=n.closest('.sky-configuration-constituents'),a=n.querySelector('.inline-rel-progressive-side-a'),b=n.querySelector('.inline-rel-progressive-side-b'),aspect=n.querySelector('[data-inline-progressive-token="aspect"]');
    const r=n.getBoundingClientRect(),boxes=[a,aspect,b].map(e=>e.getBoundingClientRect());
    const tokens=[...n.querySelectorAll('.inline-rel-progressive-token:not([hidden])')];
    return {containerName:getComputedStyle(owner).containerName,width:owner.clientWidth,columns:getComputedStyle(n).gridTemplateColumns,stacked:boxes[0].bottom<=boxes[1].top&&boxes[1].bottom<=boxes[2].top,overflow:tokens.some(t=>t.scrollWidth>t.clientWidth+2),shown:tokens.length};
   });
   console.log('CONFIGURATION_LAYOUT',JSON.stringify({width,geometry}));
   assert.equal(geometry.containerName,'relphi-relationships');
   assert.ok(geometry.shown>=7,'All seven tokens visible');
   if(geometry.width<=560)assert.ok(geometry.stacked&&!geometry.overflow,'Embedded progressive strip must stack without overflow');
   await sample('configuration constituent expanded',width===390?60000:duration);
  }
  await page.close();
 }
}finally{await browser.close();}
