import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const coreNoteOnly=process.argv.includes('--core-note-only');
const brandingOnly=process.argv.includes('--branding-only');
const browser=await chromium.launch({headless:true});
try{
 for(const initialMode of brandingOnly?['learn','single','comparison']:['learn'])for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const mobile=viewport.width===390,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,permissions:['geolocation'],geolocation:{latitude:40.728,longitude:-111.88}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.addInitScript(({a,b,coreNoteOnly,brandingOnly,initialMode})=>{if(!coreNoteOnly&&(!brandingOnly||initialMode!=='learn')){sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));if(!brandingOnly||initialMode==='comparison')sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));}sessionStorage.setItem('relphiSkyChartLastModeV1',initialMode)},{a:sky('A',0),b:sky('B',17),coreNoteOnly,brandingOnly,initialMode});
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 const mode=async value=>{await page.locator('[data-sky-experience="'+value+'"]').click();await page.waitForFunction(value=>window.RelphiSkyStartupMode?.readMode()===value&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false',value);};
 if(brandingOnly){
   const brand=page.locator('#skyChartBrandPanel'),focus=page.locator('#skyFoundationFocus'),workspace=page.locator('#chartPanel'),wheel=page.locator('#skyFoundationWheelMount svg.sky-foundation-wheel'),display=focus.locator('[data-relationship-display-value]');
   const activate=async locator=>mobile?locator.tap():locator.click();
   await wheel.waitFor({state:'visible'});
   await display.waitFor({state:'visible'});
   const assertStructure=async()=>{
     assert.equal(await page.locator('.sky-chart-page-brand').count(),1,'One branding owner');
     assert.equal(await brand.getByRole('heading',{name:'Sky Chart'}).count(),1);
     assert.match(await brand.innerText(),/by Oracle of Relphi/);
     const nav=brand.locator('.sky-mode-icons'),buttons=nav.locator('[data-sky-experience]');
     await nav.waitFor({state:'visible'});assert.equal(await buttons.count(),3);
     assert.equal(await brand.locator('button:not([data-sky-experience]),input,select,a').count(),0,'No account controls');
     assert.equal(await focus.locator('[data-sky-experience]').count(),0,'Mode navigation is outside Focus');
     assert.equal(await nav.locator('[aria-pressed="true"]').getAttribute('data-sky-experience'),initialMode);
     const names=await buttons.evaluateAll(nodes=>nodes.map(n=>({label:n.getAttribute('aria-label'),text:n.textContent.trim(),icons:n.querySelectorAll('svg use').length,rect:n.getBoundingClientRect().toJSON()})));
     assert.deepEqual(names.map(n=>n.label),['Learn','Standalone Intrasky','Comparison']);
     assert.ok(names.every(n=>n.text===''&&n.icons===1&&n.rect.width>=44&&n.rect.height>=44),'Icon-only touch controls');
     const brandBox=await brand.locator('.sky-chart-page-brand').boundingBox(),navBox=await nav.boundingBox();
     assert.ok(Math.abs(brandBox.y+brandBox.height/2-navBox.y-navBox.height/2)<2&&brandBox.x+brandBox.width<=navBox.x+1,'Brand and mode icons share one row');
     await page.waitForFunction(()=>['learn','single','comparison'].every(id=>document.getElementById('relphi-sky-'+id)&&document.querySelector('[data-sky-experience="'+id+'"] svg use')?.getBBox().width>0));
     assert.equal(await page.locator('#relphi-sky-comparison path').count(),3,'Comparison master contains A, bidirectional arrow and B');
     assert.equal(await page.locator('#relphi-sky-comparison circle').count(),0,'No old double-circle mark');
     assert.equal(await nav.locator('[data-sky-experience="comparison"] svg').getAttribute('viewBox'),'0 0 34 24');
     assert.equal(await focus.locator('.sky-chart-page-brand').count(),0);
     assert.equal(await brand.evaluate(el=>el.parentElement.matches('main.tarot-app-shell')&&el.nextElementSibling?.id==='chartPanel'),true,'Brand panel precedes the workspace as its own sibling');
     assert.equal(await focus.locator('.sky-chart-filter-bar').count(),1);
     assert.equal(await page.evaluate(()=>window.RelphiSkyStartupMode.readMode()),initialMode);
     const [b,c,f]=await Promise.all([brand.boundingBox(),workspace.boundingBox(),focus.boundingBox()]);
     assert.ok(b&&c&&f&&b.y+b.height<=c.y&&c.y<=f.y,'Brand panel is above Focus and workspace');
     assert.ok(Math.abs(b.x-c.x)<2&&Math.abs(b.width-c.width)<2,'Brand panel spans workspace width');
     assert.ok(b.x>=-1&&b.x+b.width<=viewport.width+1,'Brand panel fits viewport');
   };
   await assertStructure();
   const copy=focus.getByRole('button',{name:'Copy Zodiac Wheel snapshot'}),download=focus.getByRole('button',{name:'Download wheel snapshot'});
   await copy.waitFor({state:'visible'});await download.waitFor({state:'visible'});
   const measure=async()=>focus.evaluate(el=>{
     const visible=selector=>[...el.querySelectorAll(selector)].filter(n=>n.getBoundingClientRect().width>0&&getComputedStyle(n).display!=='none');
     const filter=visible('.sky-chart-aspect-filter-value,.sky-chart-house-summary-choices,.sky-chart-placement-summary-choices,.sky-chart-zodiac-filter-value,[data-house-system-filter]');
     const presentation=visible('[data-relationship-display-value],#skyChartWheelCopy,#skyChartWheelExport');
     return {panel:el.getBoundingClientRect().toJSON(),filters:filter.map(n=>n.getBoundingClientRect().toJSON()),actions:presentation.map(n=>n.getBoundingClientRect().toJSON())};
   });
   const [d,c,x]=await Promise.all([display.boundingBox(),copy.boundingBox(),download.boundingBox()]);
   assert.ok(d.x+d.width<=c.x+1&&c.x+c.width<=x.x+1,'Display, Copy and Download are adjacent in order');
   assert.ok(Math.abs(d.y+d.height-c.y-c.height)<3&&Math.abs(d.y+d.height-x.y-x.height)<3,'Presentation controls share their baseline');
   const geometry=await measure();
   console.log('Focus layout',initialMode,viewport.width,JSON.stringify(geometry));
   if(!mobile&&initialMode==='learn'){
     const fields=await focus.locator('.sky-chart-filter-bar > .sky-chart-aspect-filter,.sky-chart-filter-bar > .sky-chart-house-filter,.sky-chart-filter-bar > .sky-chart-zodiac-filter').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()));
     assert.equal(fields.length,3);
     assert.ok(fields.every(b=>b.width<=120&&Math.abs(b.bottom-(d.y+d.height))<3),'Learn selectors and presentation controls share one compact row');
   }
   assert.ok(geometry.filters.every(b=>b.x>=geometry.panel.x-1&&b.right<=geometry.panel.right+1),'Selectors fit panel');
   await activate(display);
   await page.locator('#skyRelationshipDisplayPopover').waitFor({state:'visible'});
   await activate(display);
   await page.locator('#skyRelationshipDisplayPopover').waitFor({state:'hidden'});
   const results=page.locator('#skyFoundationResults'),relationships=page.locator('#skyFoundationRelationships'),configurations=page.locator('#skyFoundationConfigurations');
   const relTab=results.getByRole('tab',{name:'Relationships'}),configTab=results.getByRole('tab',{name:'Configurations'});
   await configurations.waitFor({state:'attached'});
   assert.equal(await results.count(),1);
   await activate(configTab);await configurations.waitFor({state:'visible'});assert.equal(await relationships.isHidden(),true);
   assert.equal(await configTab.getAttribute('aria-selected'),'true');
   await activate(relTab);await relationships.waitFor({state:'visible'});assert.equal(await configurations.isHidden(),true);
   assert.equal(await relTab.getAttribute('aria-selected'),'true');
   const toolbar=relationships.locator('.sky-relationship-heading-actions'),sortSelect=toolbar.locator('[data-relationship-sort]'),matchCount=toolbar.locator('#skyFoundationRelationshipCount'),relCopy=toolbar.locator('.sky-relationship-copy-button'),relDownload=toolbar.locator('#skyChartRelationshipsExport'),max=toolbar.locator('[data-relationship-limit-preset]');
   assert.equal(await relationships.locator('.sky-foundation-relationships-heading h2').count(),0);
   await Promise.all([sortSelect,matchCount,relCopy,relDownload,max].map(n=>n.waitFor({state:'visible'})));
   const bounds=await Promise.all([sortSelect,matchCount,relCopy,relDownload].map(n=>n.boundingBox()));
   const bar=await toolbar.boundingBox();
   assert.ok(bounds[0].width<=149,'Sort has a compact width');
   assert.ok(bounds.every((b,i)=>i===0||b.x>=bounds[i-1].x+bounds[i-1].width-1),'Sort, count, Copy and Download appear in order without overlap');
   assert.ok(bounds.every(b=>Math.abs(b.y+b.height/2-(bounds[0].y+bounds[0].height/2))<2),'Four primary controls share one row');
   assert.ok(bounds.every(b=>b.x>=bar.x-1&&b.x+b.width<=bar.x+bar.width+1),'Toolbar fits panel');
   const original=await sortSelect.inputValue(),alternate=await sortSelect.locator('option').evaluateAll((opts,original)=>opts.find(o=>o.value!==original).value,original);
   await sortSelect.selectOption(alternate);assert.equal(await sortSelect.inputValue(),alternate);await sortSelect.selectOption(original);
   console.log('PASS compact relationship toolbar',initialMode,viewport.width,JSON.stringify(bounds));
   const houseFilter=focus.locator('[data-house-filter="combined"]');
   await activate(houseFilter.locator('[data-house-filter-toggle]'));
   const houseMenu=page.locator('#skyChartHousePopover');await houseMenu.waitFor({state:'visible'});
   const houseInputs=houseMenu.locator('[data-house-target="1"]');
   assert.equal(await houseInputs.count(),initialMode==='comparison'?3:1);
   if(initialMode==='comparison'){
     const a1=houseMenu.locator('[data-house-target="1"][data-house-choice="a"]'),b1=houseMenu.locator('[data-house-target="1"][data-house-choice="b"]');
     const a2=houseMenu.locator('[data-house-target="2"][data-house-choice="a"]');
     await a1.uncheck();await a2.uncheck();assert.equal(await a1.isChecked(),false);assert.equal(await a2.isChecked(),false);assert.equal(await b1.isChecked(),true);
     await a1.check();await a2.check();
   }
   await activate(houseFilter.locator('[data-house-filter-toggle]'));await houseMenu.waitFor({state:'hidden'});
   if(initialMode==='learn'){
     const aspect=focus.locator('[data-aspect-filter="combined"]'),menu=page.locator('#skyChartAspectPopover');
     await activate(aspect.locator('[data-aspect-filter-toggle]'));await menu.waitFor({state:'visible'});
     const step=menu.locator('[data-learn-aspect-step-toggle]');await step.check();
     await activate(aspect.locator('[data-aspect-filter-toggle]'));await menu.waitFor({state:'hidden'});
     const label=aspect.locator('[data-learn-aspect-step-label]');
     assert.match(await label.innerText(),/Semi-Sextile/);
     const verifyAspect=async id=>{await page.waitForFunction(id=>{const rows=[...document.querySelectorAll('#skyFoundationRelationshipList [data-learn-relationship="true"]')];const visible=rows.filter(r=>!r.classList.contains('sky-chart-aspect-multiselect-hidden'));return visible.length>0&&visible.every(r=>r.dataset.aspect===id)},id)};
     await verifyAspect('semi-sextile');await page.waitForFunction(()=>[...document.querySelectorAll('[data-learn-aspect-step] use')].length===2&&[...document.querySelectorAll('[data-learn-aspect-step] use')].every(n=>n.getBBox().width>0));assert.deepEqual(await aspect.locator('[data-learn-aspect-step] use').evaluateAll(ns=>ns.map(n=>n.getAttribute('href').split('#')[1])),['relphi-chevron-left','relphi-chevron-right']);await activate(aspect.locator('[data-learn-aspect-step="1"]'));await verifyAspect('sextile');assert.match(await label.innerText(),/Sextile · 60/);
     await activate(aspect.locator('[data-learn-aspect-step="-1"]'));await verifyAspect('semi-sextile');
     await activate(aspect.locator('[data-aspect-filter-toggle]'));await menu.waitFor({state:'visible'});await step.uncheck();await menu.locator('[data-aspect-matrix-aspect="all"][data-aspect-matrix-scope="all"]').check();await activate(aspect.locator('[data-aspect-filter-toggle]'));
     assert.equal(await page.locator('#skyFoundationLearnCore .sky-foundation-slot').innerText(),'Sky Card');
     // Observe real oscillator starts without replacing any application controller.
     await page.evaluate(()=>{window.__testToneStarts=0;const start=OscillatorNode.prototype.start;OscillatorNode.prototype.start=function(...args){window.__testToneStarts++;return start.apply(this,args)}});
     const sound=page.locator('#skyFoundationLearnCore [data-core-sound]'),tile=page.locator('#skyFoundationLearnCore [data-core-select-sign]').first();
     await activate(sound);await page.waitForFunction(()=>window.RelphiSkyCoreTones?.enabled===true);
     await activate(tile);await page.waitForFunction(()=>window.__testToneStarts>0);
     assert.equal(await tile.getAttribute('aria-expanded'),'true');
     const starts=await page.evaluate(()=>window.__testToneStarts);
     await activate(tile);await page.waitForFunction(()=>document.querySelector('#skyFoundationLearnCore [data-core-select-sign]')?.getAttribute('aria-expanded')==='false');
     await page.waitForTimeout(100);
     assert.equal(await page.evaluate(()=>window.__testToneStarts),starts,'Collapse must not restart tones');
     await activate(sound);
     const core=page.locator('#skyFoundationLearnCore'),editor=page.locator('#skyFoundationA .sky-where-when-editor');
     await activate(brand.locator('[data-sky-experience="single"]'));
     await editor.waitFor({state:'visible'});
     assert.match(await page.locator('#skyFoundationA .sky-saved-name-label').innerText(),/Build or Load a Sky/);
     await assertStructure();
     const learn=brand.locator('[data-sky-experience="learn"]');
     const initial=await page.evaluate(()=>['A','B'].map(s=>window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+s)));
     const cancelWithLearn=async()=>{
       const oldForm=await editor.elementHandle();
       await editor.locator('[data-ww-field="location-query"]').fill('Uncommitted draft');
       await activate(learn);
       await editor.waitFor({state:'detached'});
       await core.waitFor({state:'visible'});
       await page.waitForFunction(()=>!window.RelphiSkyWhereWhenTransaction.active()&&document.documentElement.dataset.skyWhereWhenEditing==='false'&&window.RelphiSkyStartupMode.readMode()==='learn');
       assert.equal(await oldForm.evaluate(n=>n.isConnected),false);
       assert.deepEqual(await page.evaluate(()=>['A','B'].map(s=>window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+s))),initial,'Learn must not save or clear either sky');
       await assertStructure();
     };
     await cancelWithLearn();
     await activate(brand.locator('[data-sky-experience="comparison"]'));
     await editor.waitFor({state:'visible'});
     assert.notEqual(await editor.locator('[data-ww-field="location-query"]').inputValue(),'Uncommitted draft');
     await cancelWithLearn();
     // Both mode buttons remain usable after backing out.
     await activate(brand.locator('[data-sky-experience="single"]'));await editor.waitFor({state:'visible'});await cancelWithLearn();
     console.log('PASS Learn cancels Explore and Compare Build or Load drafts',viewport.width);
   }else{
     const nav=brand.locator('.sky-mode-icons');await activate(nav.locator('[data-sky-experience="learn"]'));await page.waitForFunction(()=>window.RelphiSkyStartupMode.readMode()==='learn');await page.locator('#skyFoundationLearnCore').waitFor({state:'visible'});
     await activate(nav.locator('[data-sky-experience="'+initialMode+'"]'));await page.waitForFunction(mode=>window.RelphiSkyStartupMode.readMode()===mode,initialMode);await page.waitForFunction(mode=>document.querySelector('#skyChartBrandPanel [aria-pressed="true"]')?.dataset.skyExperience===mode,initialMode);
   }
   assert.deepEqual(errors,[]);
   console.log('PASS standalone branding, Focus display interaction and mode layout',initialMode,viewport.width);
   await context.close();
   continue;
 }
 await page.waitForSelector('#skyFoundationLearnCore',{state:'visible'});
 const asc=page.locator('#skyLearnAscendantSelect'),prev=page.locator('[data-ascendant-step="-1"]'),next=page.locator('[data-ascendant-step="1"]'),desc=page.locator('.sky-learn-descendant');
 const layout=async()=>{const [a,l,r]=await Promise.all([asc.boundingBox(),prev.boundingBox(),next.boundingBox()]);assert.ok(l.x+l.width<=a.x&&a.x+a.width<=r.x,'Steppers flank the Ascendant');assert.ok(Math.abs(l.y+l.height/2-a.y-a.height/2)<2&&Math.abs(r.y+r.height/2-a.y-a.height/2)<2,'All three controls are on the same row');};
 if(coreNoteOnly){
   const core=page.locator('#skyFoundationLearnCore'),note=core.locator('[data-core-ascendant-instruction]'),dismiss=note.getByRole('button',{name:'Dismiss Ascendant note'}),invite=core.locator('[data-core-explore]');
   const activate=async locator=>mobile?locator.tap():locator.click();
   await note.waitFor({state:'visible'});
   assert.match(await note.innerText(),/Changing the Ascendant changes the Whole Sign house assignments/);
   const n=await note.boundingBox(),d=await dismiss.boundingBox(),a=await asc.boundingBox();
   assert.ok(d.width>=44&&d.height>=44&&d.x+d.width<=n.x+n.width+1,'Dismiss button fits the note with a touch-sized hit area');
   assert.ok(n.y+n.height<=a.y+1,'Note is above the Ascendant control');
   await activate(dismiss);
   await note.waitFor({state:'hidden'});
   assert.equal(await note.evaluate(el=>getComputedStyle(el).display),'none','Dismissal removes the layout box');
   const before=Number(await asc.getAttribute('data-selected-sign'));
   await activate(next);
   await page.waitForFunction(n=>Number(document.querySelector('#skyLearnAscendantSelect')?.dataset.selectedSign)===(n+1)%12,before);
   assert.equal(await note.isHidden(),true,'Ascendant changes must not restore dismissed guidance');
   await activate(invite);
   const editor=page.locator('#skyFoundationA .sky-where-when-editor');
   await editor.waitFor({state:'visible'});
   assert.equal(await page.evaluate(()=>window.RelphiSkyStartupMode.readMode()),'learn','Opening Where and When stays in Learn');
   await activate(editor.locator('[data-ww-action="cancel"]'));
   await core.waitFor({state:'visible'});
   assert.equal(await note.isHidden(),true,'Back to Core retains dismissal');
   await page.reload({waitUntil:'domcontentloaded'});
   await core.waitFor({state:'visible'});
   await asc.waitFor({state:'visible'});
   assert.equal(await note.isHidden(),true,'Dismissal persists across reload');
   assert.equal(await note.count(),1,'There is one note owner');
   assert.deepEqual(errors,[]);
   console.log('PASS dismissible Ascendant note, stepper, Where and When Back, reload',viewport.width);
   await context.close();
   continue;
 }
 await layout();
 assert.equal(await asc.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
 assert.equal(await asc.locator('.sky-foundation-house').getAttribute('data-house'),'1');
 assert.equal(await desc.locator('.sky-foundation-house').getAttribute('data-house'),'7');
 const initial=Number(await asc.getAttribute('data-selected-sign'));
 await next.click();
 await page.waitForFunction(n=>Number(document.querySelector('#skyLearnAscendantSelect')?.dataset.selectedSign)===(n+1)%12,initial);
 assert.equal(Number(await desc.getAttribute('data-sign')),(initial+7)%12);
 await prev.click();
 await page.waitForFunction(n=>Number(document.querySelector('#skyLearnAscendantSelect')?.dataset.selectedSign)===n,initial);
 await asc.click();
 await page.locator('#skyLearnAscendantMenu [data-ascendant-option="5"]').click();
 await page.waitForFunction(()=>document.querySelector('.sky-learn-descendant .sky-chart-sign-list-label')?.textContent==='Pisces');
 assert.equal(await asc.locator('.sky-chart-sign-list-label').textContent(),'Virgo');
 assert.equal(await asc.locator('.sky-chart-sign-list-figure').textContent(),'Maiden');
 assert.equal(await desc.locator('.sky-chart-sign-list-figure').textContent(),'Fishes');
 for(const row of [asc,desc]){assert.equal(await row.locator('.sky-chart-zodiac-filter-glyph svg').count(),1);const boxes=await Promise.all([row.locator('.sky-foundation-row-name').boundingBox(),row.locator('.sky-chart-sign-list-label').boundingBox(),row.locator('.sky-chart-sign-list-figure').boundingBox()]);assert.ok(Math.max(...boxes.map(b=>b.y+b.height/2))-Math.min(...boxes.map(b=>b.y+b.height/2))<3,'Placement, sign and figure stay on one line');}
 await layout();
 console.log('PASS Learn Ascendant/Descendant placement rows and stepper alignment',viewport.width);
 if(!mobile){
   const core=page.locator('#skyFoundationLearnCore'),sound=core.locator('[data-core-sound]');
   assert.equal(await core.evaluate(el=>getComputedStyle(el).overflowY),'scroll');
   assert.equal(await core.evaluate(el=>getComputedStyle(el).scrollbarGutter),'stable');
   const initialX=(await sound.boundingBox()).x;
   const width=await core.evaluate(el=>el.clientWidth);
   for(const tab of ['vocab','rulers','signs','houses']){
     await core.locator('[data-core-tab="'+tab+'"]').click();
     await page.waitForFunction(t=>document.querySelector('#skyFoundationLearnCore [data-core-tab="'+t+'"]')?.getAttribute('aria-selected')==='true',tab);
     assert.equal(await core.evaluate(el=>el.clientWidth),width,'Core width is invariant across tabs');
     assert.ok(Math.abs((await sound.boundingBox()).x-initialX)<1,'Sound control does not move');
   }
 }
 // Core's collapsed ruler rows contain no card images. Jurisdictions stay visible.
 const coreRulers=page.locator('#skyFoundationLearnCore');
 await coreRulers.locator('[data-core-tab="rulers"]').click();
 const rulerButtons=coreRulers.locator('[data-core-ruler]');
 assert.equal(await rulerButtons.count(),7);
 assert.equal(await coreRulers.locator('.sky-core-ruler-list img').count(),0);
 assert.equal(await coreRulers.locator('.sky-core-ruler-trigger .relphi-house-medallion').count(),12);
 const mercury=coreRulers.locator('[data-core-ruler="Mercury"]');
 assert.match(await mercury.textContent(),/Chart Ruler/);
 await mercury.click();
 await page.waitForSelector('#skyFoundationLearnCore .sky-core-ruler-expanded[data-card-ruler-detail="Mercury"]');
 assert.equal(await coreRulers.locator('.sky-core-ruler-list img').count(),3);
 assert.equal(await coreRulers.locator('.sky-core-ruler-major').textContent(),'','No redundant planetary Tarot caption');
 assert.ok(!(await coreRulers.locator('.sky-core-ruler-expanded').textContent()).match(/The Magician|The Lovers|The Hermit/),'No redundant zodiacal Tarot captions');
 await page.waitForFunction(()=>document.querySelector('#skyFoundationLearnCore .sky-core-ruler-trigger>.sky-card-inline-glyph svg'));
 const rulerDimensions=await mercury.evaluate(el=>{
   const planet=el.querySelector(':scope>.sky-card-inline-glyph svg'),sign=el.querySelector('.sky-core-ruler-jurisdiction .sky-card-inline-glyph svg'),house=el.querySelector('.sky-core-ruler-jurisdiction .relphi-house-medallion');
   return {planet:planet?.getBoundingClientRect().width,sign:sign?.getBoundingClientRect().width,house:house?.getBoundingClientRect().width};
 });
 assert.ok(rulerDimensions.planet>=40,'Planet glyph artboard must be prominent');
 assert.ok(Math.abs(rulerDimensions.sign-rulerDimensions.house)<1,'Sign glyph artboard matches house medallion');

 assert.equal(await coreRulers.locator('.sky-core-ruler-item:not(.is-active) img').count(),0);
 await mercury.click();
 assert.equal(await coreRulers.locator('.sky-core-ruler-list img').count(),0);
 await coreRulers.locator('[data-core-tab="houses"]').click();
 console.log('PASS Core ruler jurisdiction and expanded-only artwork',viewport.width);
 // Production source and exact preview share the canonical card handoff.
 // Exercise the external asset-base contract rather than a same-origin-only fixture.
 const revision='0123456789abcdef0123456789abcdef01234567';
 const fixture=await context.newPage(),handoffErrors=[];
 fixture.on('pageerror',e=>handoffErrors.push(e.message));
 const serve=async route=>{
   const url=new URL(route.request().url()),prefix=url.hostname==='raw.githubusercontent.com'
     ?'/blissonature/oracleofrelphi/'+revision+'/'
     :url.hostname==='cdn.statically.io'?'/gh/blissonature/oracleofrelphi@'+revision+'/':'/gh/blissonature/oracleofrelphi@'+revision+'/';
   if(!url.pathname.startsWith(prefix))return route.continue();
   const name=decodeURIComponent(url.pathname.slice(prefix.length));
   const file=path.resolve(name);
   if(!file.startsWith(process.cwd()+path.sep))return route.abort();
   const mime={'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'}[path.extname(file)]||'application/octet-stream';
   try{await route.fulfill({body:await fs.readFile(file),contentType:mime,headers:{'access-control-allow-origin':'*'}})}catch{await route.fulfill({status:404,body:'Not found',headers:{'access-control-allow-origin':'*'}})}
 };
 await fixture.route('https://raw.githubusercontent.com/blissonature/oracleofrelphi/**',serve);
 await fixture.route('https://cdn.statically.io/gh/blissonature/oracleofrelphi@*/**',serve);
 await fixture.route('https://cdn.jsdelivr.net/gh/blissonature/oracleofrelphi@*/**',serve);
 await fixture.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await fixture.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 const origin='http://127.0.0.1:4173/sky-chart-preview/sky-chart.html?ref='+revision;
 await fixture.goto(origin,{waitUntil:'domcontentloaded'});
 await fixture.waitForSelector('#skyFoundationLearnCore',{state:'visible',timeout:45000});
 const tile=fixture.locator('#skyFoundationLearnCore [data-core-select-sign]').first();
 await tile.click();
 const art=fixture.locator('#skyFoundationLearnCore [data-core-card] img');
 await art.waitFor({state:'visible'});
 const cardId=await art.locator('..').getAttribute('data-inline-ledger');
 assert.ok(cardId);
 const cardName=await fixture.evaluate(id=>window.RELPHI_TAROT_CARDS.find(c=>c.card_id===id).name,cardId);
 const length=await fixture.evaluate(()=>history.length);
 await art.click();
 await fixture.waitForSelector('body.tarot-ledger-page #browsePanel:not([hidden])',{timeout:45000});
 await fixture.waitForFunction(({id,name})=>document.getElementById('oracleCommand')?.value===name&&Array.from(document.querySelectorAll('#cardList .or-card[data-id]')).some(card=>card.dataset.id===id)&&document.getElementById('cardDetail')?.textContent.trim(),{id:cardId,name:cardName});
 assert.equal(await fixture.evaluate(()=>history.length),length+1,'One navigation must create only one history entry');
 await fixture.goBack({waitUntil:'domcontentloaded'});
 await fixture.waitForSelector('#skyFoundationLearnCore',{state:'visible',timeout:45000});
 assert.equal(new URL(fixture.url()).searchParams.get('view'),null,'Back must restore Sky Chart rather than reload Tarot Ledger');
 assert.equal(new URL(fixture.url()).searchParams.get('ref'),revision);
 assert.ok(!handoffErrors.some(e=>/SecurityError|history state|history\.replaceState|history\.pushState/i.test(e)),handoffErrors.join('; '));
 // The Ledger command must navigate to the actual Sky Chart document.
 const ledger=await context.newPage();
 await ledger.goto('http://127.0.0.1:4173/tarot.html',{waitUntil:'domcontentloaded'});
 await ledger.locator('#oracleCommand').fill('/chart');
 await ledger.locator('#oracleCommand').press('Enter');
 await ledger.waitForURL('**/sky-chart.html*');
 await ledger.waitForSelector('body.sky-chart-page #skyFoundationRoot[aria-busy="false"]',{timeout:45000});
 assert.equal(await ledger.locator('[data-sky-experience]').count(),3);
 await ledger.goBack({waitUntil:'domcontentloaded'});
 await ledger.waitForSelector('body.tarot-ledger-page #oracleCommand');
 await ledger.close();
 console.log('PASS /chart dedicated navigation and browser Back',viewport.width);
 await fixture.close();
 console.log('PASS exact-preview card handoff and browser Back',viewport.width);
 if(!mobile){
   const learnRow=page.locator('#skyFoundationRelationshipList .sky-foundation-relationship-row:visible').first();
   await learnRow.hover();
   await page.waitForFunction(()=>document.querySelector('.sky-foundation-relationship-row.is-row-hovered'));
   await page.mouse.move(1,1);
   await page.waitForFunction(()=>!document.querySelector('.sky-foundation-relationship-row.is-row-hovered,.sky-foundation-relationship-row.is-wheel-related'));
   assert.equal(await page.locator('#skyFoundationRelationshipList [aria-current="true"],#skyFoundationRelationshipList .is-selected').count(),0,'Learn hover must not lock a relationship');
 }
 await mode('single');
 const draft=page.locator('#skyFoundationA .sky-where-when-editor');
 if(await draft.isVisible())await draft.locator('[data-ww-action="cancel"]').click();
 const housesMenu=page.locator('#skyChartHousePopover');
 const housesControl=page.locator('#skyFoundationFocus [data-house-filter="combined"]');
 const assertHouseMenu=async(expected)=>{
   assert.equal(await page.locator('#skyFoundationFocus [data-filter="houseA"],#skyFoundationFocus [data-filter="houseB"]').count(),0,'No legacy house selectors');
   await housesControl.locator('[data-house-filter-toggle]').click();
   await housesMenu.waitFor({state:'visible'});
   await page.waitForFunction(n=>document.querySelector('#skyChartHousePopover [data-house-list]')?.dataset.houseScopeCount===String(n),expected);
   const rows=await housesMenu.locator('.sky-chart-house-list-item').evaluateAll(rows=>rows.map(row=>{
     const last=row.querySelector('.sky-chart-house-list-choices')?.lastElementChild;
     return {count:row.querySelectorAll('input[type="checkbox"]').length,gap:row.getBoundingClientRect().right-last.getBoundingClientRect().right};
   }));
   assert.ok(rows.every(r=>r.count===expected&&Math.abs(r.gap)<2),'Every house row ends at the last real checkbox column');
   await page.keyboard.press('Escape');
   await housesMenu.waitFor({state:'hidden'});
 };
 await assertHouseMenu(1);
 const checkTransientHover=async()=>{
   if(mobile)return;
   const list=page.locator('#skyFoundationRelationshipList');
   const row=list.locator('.sky-foundation-relationship-row:visible').first();
   await row.waitFor({state:'visible'});
   await row.hover();
   await page.waitForFunction(()=>document.querySelectorAll('.sky-foundation-relationship-row.is-row-hovered').length===1);
   await page.mouse.move(2,2);
   await page.waitForFunction(()=>!document.querySelector('.is-row-hovered'));
   assert.equal(await list.locator('[aria-current="true"],.is-selected,.is-wheel-target').count(),0,'Hover does not create a persistent selection');
   await row.hover();
   await row.dispatchEvent('pointerout',{pointerType:'mouse',relatedTarget:null});
   await page.waitForFunction(()=>!document.querySelector('.is-row-hovered'));
   console.log('PASS transient row hover including external exit',viewport.width);
 };
 await checkTransientHover();
 await page.waitForSelector('#skyFoundationWheelMount svg[data-single-sky="A"]');
 await mode('comparison');
 await page.waitForSelector('#skyFoundationWheelMount svg[data-outer-sky="B"]');
 await checkTransientHover();
 // Both cards must retain their natural panel geometry; the taller center
 // workspace must not stretch either side card to its bottom edge.
 const sideCards=page.locator('#skyFoundationA,#skyFoundationB');
 const geometry=await sideCards.evaluateAll(cards=>cards.map(card=>{
   const rect=card.getBoundingClientRect();
   return {width:rect.width,alignSelf:getComputedStyle(card).alignSelf,
     parentAlignment:getComputedStyle(card.parentElement).alignItems};
 }));
 assert.equal(geometry.length,2);
 assert.ok(Math.abs(geometry[0].width-geometry[1].width)<2,'Compare cards have equal widths');
 for(const card of geometry)assert.ok(card.alignSelf==='start'||(card.alignSelf==='auto'&&card.parentAlignment==='start'),'Side cards must retain natural height rather than stretch to the center workspace');
 for(const slot of ['A','B']){
 const panel=page.locator('#skyFoundation'+slot),tab=panel.locator('[data-sky-drawer-tab="placements"]');
 if(!await panel.locator('.sky-foundation-ledger').isVisible())await tab.click();
 for(const id of ['asc','dsc','mc','ic']){
 const row=panel.locator('.sky-foundation-row[data-placement="'+id+'"][data-interactive="placement"]');
 await row.waitFor({state:'visible'});
 const mark=page.locator('#skyFoundationWheelMount [data-interactive="placement"][data-sky="'+slot+'"][data-placement="'+id+'"]').first();
 if(!mobile){await row.hover();await page.waitForFunction(({slot,id})=>document.querySelector('#skyFoundationWheelMount [data-interactive="placement"][data-sky="'+slot+'"][data-placement="'+id+'"]')?.classList.contains('is-hovered'),{slot,id});await page.mouse.move(5,5);}
 else {await row.tap();await page.waitForFunction(({slot,id})=>document.querySelector('#skyFoundationWheelMount [data-interactive="placement"][data-sky="'+slot+'"][data-placement="'+id+'"]')?.classList.contains('is-selected'),{slot,id});await row.tap();}
 console.log('PASS',viewport.width,slot,id);
 }}
 await mode('learn');await page.waitForSelector('#skyFoundationLearnCore',{state:'visible'});
 await mode('comparison');await page.waitForSelector('#skyFoundationWheelMount svg[data-outer-sky="B"]');
 assert.equal(await page.evaluate(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')).name),'A');
 assert.equal(await page.evaluate(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartB')).name),'B');
 assert.deepEqual(errors,[]);
 await context.close();
 }
}finally{await browser.close()}
