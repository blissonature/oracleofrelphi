import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(id,name,offset)=>({id,name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
  for(const source of ['build','load']){
   const mobile=viewport.width===390,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const recordA=sky('fixture-a','Fixture Natal',0),recordB=sky('fixture-b','Fixture Transit',17);
   await page.addInitScript(({records})=>{sessionStorage.setItem('relphiSkyChartLastModeV1','learn');localStorage.setItem('relphiSkyLibraryV1',JSON.stringify(records))},{records:[recordA,recordB]});
   await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
   await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
   await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
   await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
   const act=async l=>mobile?l.tap():l.click(),button=page.locator('#skyFoundationA [data-compare-invitation] summary'),a=page.locator('#skyFoundationA'),b=page.locator('#skyFoundationB'),editorA=a.locator('.sky-where-when-editor'),editorB=b.locator('.sky-where-when-editor');
   const raw=slot=>page.evaluate(slot=>window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+slot),slot);
   const mode=async m=>{await page.waitForFunction(m=>window.RelphiSkyStartupMode.readMode()===m&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false',m)};
   assert.equal(await button.isVisible(),false);
   // Compare real computed styles and panel-relative geometry, not merely CSS class names.
   const visual=async(selector,panel)=>page.evaluate(({selector,panel})=>{
     const button=document.querySelector(selector),parent=document.querySelector(panel),s=getComputedStyle(button),r=button.getBoundingClientRect(),p=parent.getBoundingClientRect(),svg=button.querySelector('svg'),g=svg.getBoundingClientRect(),style=getComputedStyle(svg);
     const properties=['fontFamily','fontSize','fontWeight','lineHeight','paddingTop','paddingRight','paddingBottom','paddingLeft','borderTopWidth','borderTopStyle','borderTopLeftRadius','backgroundColor','color','textAlign','display','alignItems','justifyContent','gap','boxSizing','minHeight'];
     return {style:Object.fromEntries(properties.map(k=>[k,s[k]])),token:s.getPropertyValue('--sky-filter-control-font').trim(),left:r.left-p.left-parent.clientLeft,right:p.left+parent.clientLeft+parent.clientWidth-r.right,height:r.height,icon:[g.width,g.height,style.display],iconRight:r.right-g.right};
   },{selector,panel});
   await page.mouse.move(0,0);
   if(!await page.locator("[data-core-explore]").isVisible())await act(page.locator('[data-core-tab="where"]'));
   const learnVisual=await visual('[data-core-explore]','#skyFoundationLearnCore');
   assert.ok(learnVisual.token,'Learn uses the shared font token');
   await act(page.locator('[data-core-explore]'));await editorA.waitFor({state:'visible'});
   assert.equal(await button.isVisible(),false);
   if(source==='load'){
     await a.locator('[data-sky-quick-search]').fill('Fixture Natal');
     await act(a.locator('[data-quick-sky="fixture-a"]'));
   }else{
     // Supply the canonical location packet as a deterministic test fixture.
     await page.evaluate(()=>window.RelphiSkyWhereWhen.selectPacket('A',{source:'search',query:'Salt Lake City',canonical:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,timezone:'America/Denver'}));
     await editorA.locator('[data-ww-field="date"]').fill('2026-10-20');
     await editorA.locator('[data-sky-time-entry]').fill('6:00:00 a.m.');
     await editorA.locator('[data-sky-time-entry]').press('Tab');
     await page.waitForFunction(()=>document.querySelector('#skyFoundationA [data-ww-field="time"]')?.value==='06:00:00');
     await act(editorA.locator('button[type="submit"]'));
   }
   await mode('single');await button.waitFor({state:'visible',timeout:30000});
   await page.waitForFunction(()=>document.querySelector('[data-compare-invitation] summary use')?.getBBox().width>0);
   assert.equal(await button.count(),1);assert.equal(await b.locator('[data-compare-invitation] summary').count(),0);
   const bounds=await button.boundingBox();assert.ok(bounds.width>100&&bounds.height>=36&&bounds.x>=0&&bounds.x+bounds.width<=viewport.width+1,'Compare invitation fits the viewport');
   await page.mouse.move(0,0);
   const compareVisual=await visual('[data-compare-invitation] summary','#skyFoundationA');
   assert.deepEqual(compareVisual.style,learnVisual.style,'Invitations have identical computed typography, surface, border and padding');
   assert.equal(compareVisual.token,learnVisual.token,'Same inherited font token');
   assert.deepEqual(compareVisual.icon,learnVisual.icon,'Identical chevron size');
   for(const prop of ['left','right','height','iconRight'])assert.ok(Math.abs(compareVisual[prop]-learnVisual[prop])<=1.5,prop+' invitation geometry: '+JSON.stringify({learn:learnVisual[prop],compare:compareVisual[prop]}));
   console.log('PASS invitation visual parity',viewport.width,source,JSON.stringify(compareVisual));
   const before=await raw('A');assert.ok(before);assert.equal(await raw('B'),null);
   await act(button);await act(a.locator('[data-card-compare-moment]'));await mode('comparison');await editorB.waitFor({state:'visible'});
   await button.waitFor({state:'hidden'});
   assert.equal(await raw('A'),before);assert.equal(await raw('B'),null);
   assert.deepEqual(await page.evaluate(()=>window.RelphiSkyWhereWhenTransaction.slots()),['B']);
   await act(page.locator('[data-sky-experience="learn"]'));await mode('learn');await editorB.waitFor({state:'detached'});
   assert.equal(await raw('A'),before);
   await act(page.locator('[data-sky-experience="single"]'));await mode('single');await button.waitFor({state:'visible'});
   await act(button);await act(a.locator('[data-card-compare-moment]'));await mode('comparison');await editorB.waitFor({state:'visible'});
   await b.locator('[data-sky-quick-search]').fill('Fixture Transit');await act(b.locator('[data-quick-sky="fixture-b"]'));
   await editorB.waitFor({state:'detached'});await page.waitForFunction(()=>window.RelphiSkyStartupMode.hasStoredSkyB()&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false');
   assert.equal(await raw('A'),before);const priorB=await raw('B');assert.ok(priorB);assert.equal(await button.isVisible(),false);
   await act(page.locator('[data-sky-experience="single"]'));await mode('single');await button.waitFor({state:'visible'});
   await act(button);await act(a.locator('[data-card-compare-moment]'));await mode('comparison');assert.equal(await raw('B'),priorB,'Existing second sky is retained');assert.equal(await editorB.count(),0);
   await act(b.locator('[data-remove-sky-b]'));await mode('single');await button.waitFor({state:'visible'});assert.equal(await raw('A'),before);assert.equal(await raw('B'),null);
   await act(button);await act(a.locator('[data-card-compare-moment]'));await mode('comparison');await editorB.waitFor({state:'visible'});
   assert.equal(await raw('A'),before);assert.equal(await button.isVisible(),false);
   assert.deepEqual(errors,[]);
   console.log('PASS Compare invitation after '+source+', cancel, reopen, load B, retain B, remove B, rebuild B',viewport.width);
   await context.close();
  }
 }
}finally{await browser.close()}
