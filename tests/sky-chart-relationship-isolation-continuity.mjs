import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
const event=process.env.GITHUB_EVENT_PATH?JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8')):null;
const ref=event?.pull_request?.head?.sha||process.env.PREVIEW_REF;
const targets=[['local','http://127.0.0.1:4173/sky-chart.html']];
if(ref)targets.push(['hosted','https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+ref]);
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(15+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:0,Moon:60,Mercury:90,Venus:120,Mars:180,Jupiter:30,Saturn:150,Uranus:240,Neptune:270,Pluto:300,Ascendant:15,Midheaven:285}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
for(const [target,url] of targets)for(const width of [390,1440])for(const mode of ['learn','single','comparison']){
 const mobile=width===390,context=await browser.newContext({viewport:{width,height:900},hasTouch:mobile,isMobile:mobile});
 const page=await context.newPage();
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.addInitScript(({mode,a,b})=>{sessionStorage.setItem('relphiSkyChartLastModeV1',mode);if(mode!=='learn')sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));if(mode==='comparison')sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b))},{mode,a:sky('A',0),b:sky('B',.5)});
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
 if(target==='hosted')await page.waitForFunction(ref=>document.baseURI.includes(ref),ref,{timeout:60000});
 const list=page.locator('#skyFoundationRelationshipList'),visible=list.locator(':scope>.sky-foundation-relationship-row:visible'),wheel=page.locator('#skyFoundationWheelMount>.sky-foundation-wheel');
 await page.waitForFunction(mode=>window.RelphiSkyStartupMode?.readMode()===mode&&document.querySelectorAll('#skyFoundationRelationshipList>.sky-foundation-relationship-row').length>8,mode,{timeout:45000});
 const act=async (n,position)=>mobile?n.tap(position?{position}:{}):n.click(position?{position}:{});
 const focus=()=>page.evaluate(()=>window.RelphiSkyFoundationInteractions.captureFocus());
 const rows=()=>visible.evaluateAll(ns=>ns.map(n=>[n.dataset.relationshipMode,n.dataset.leftPlacement,n.dataset.aspect,n.dataset.rightPlacement].join('|')));
 if(mode==='learn')await act(page.locator('#skyFoundationLearnCore button[data-core-constituent="mars"]'));
 else await act(page.locator('#skyFoundationA .sky-foundation-row[data-placement="sun"]').first());
 await page.waitForFunction(mode=>window.RelphiSkyFoundationInteractions.captureFocus().lockedState?.kind===(mode==='learn'?'ruler':'placement'),mode);
 await page.waitForFunction(()=>{const n=document.querySelector('#skyFoundationRelationshipList');return n&&[...n.children].filter(r=>r.matches('.sky-foundation-relationship-row')&&getComputedStyle(r).display!=='none').length>=5&&n.querySelector('.is-wheel-selection-excluded')});
 await page.waitForTimeout(250);
 const parent=await focus(),isolated=await rows();
 const count=await page.locator('#skyFoundationRelationshipCount').textContent();
 const identity=async n=>n.evaluate(r=>[r.dataset.relationshipMode,r.dataset.leftPlacement,r.dataset.aspect,r.dataset.rightPlacement].join('|'));
 const at=async n=>n.evaluate(r=>r.getBoundingClientRect().top);
 async function positionRow(row){
   await row.evaluate(r=>{const list=r.parentElement,rect=r.getBoundingClientRect();if(matchMedia('(max-width:620px)').matches)document.scrollingElement.scrollTop+=rect.top-180;else list.scrollTop+=rect.top-list.getBoundingClientRect().top-95});
   await page.waitForTimeout(100);
 }
 async function inspect(row,expanded,top){
   await page.waitForTimeout(250);
   assert.equal(await row.getAttribute('aria-expanded'),String(expanded),'same tile remains available');
   assert.deepEqual(await rows(),isolated,'isolated list and order remain identical');
   assert.equal(await page.locator('#skyFoundationRelationshipCount').textContent(),count);
   const state=await focus();assert.deepEqual(state.lockedState,parent.lockedState);assert.deepEqual(state.selectionOrigin,parent.selectionOrigin);
   assert.equal(!!state.rowLockedState,expanded);
   assert(await wheel.evaluate(w=>w.classList.contains('has-locked-isolation')));
   if(expanded)assert.equal(await list.locator('.is-inline-expanded').count(),1);
   const geometry=await row.evaluate(r=>{const list=r.parentElement,scroller=matchMedia('(max-width:620px)').matches?document.scrollingElement:list,b=r.getBoundingClientRect(),v=scroller===list?list.getBoundingClientRect():{top:0,bottom:innerHeight};return {after:b.top,scrollTop:scroller.scrollTop,maxScroll:Math.max(0,scroller.scrollHeight-scroller.clientHeight),visible:b.top>=Math.max(0,v.top)-2&&b.top+30<=Math.min(innerHeight,v.bottom)+2}});
   const delta=geometry.after-top;
   // A shorter grid can exhaust the available scroll range when the previous
   // tile collapses. Do not require moving the whole page to match an impossible
   // scroll offset; the activated header must remain visible at the boundary.
   const clamped=delta<0&&geometry.scrollTop<=2||delta>0&&geometry.scrollTop>=geometry.maxScroll-2;
   assert(Math.abs(delta)<=4||(clamped&&geometry.visible),JSON.stringify({target,width,mode,expanded,top,...geometry,id:await identity(row)}));
 }
 const first=visible.nth(3),second=visible.nth(Math.min(6,isolated.length-2));
 await positionRow(first);let top=await at(first);await act(first,{x:8,y:12});await inspect(first,true,top);
 await positionRow(second);top=await at(second);await act(second,{x:8,y:12});await inspect(second,true,top);
 assert.equal(await first.getAttribute('aria-expanded'),'false');
 await page.evaluate(()=>window.dispatchEvent(new Event('relphi:sky-foundation-ready')));
 await page.waitForTimeout(250);await inspect(second,true,top);
 await act(second,{x:8,y:12});await inspect(second,false,top);
 if(mode==='learn')await act(page.locator('#skyFoundationLearnCore button[data-core-constituent="mars"]'));
 else await act(page.locator('#skyFoundationA .sky-foundation-row[data-placement="sun"]').first());
 await page.waitForFunction(()=>!window.RelphiSkyFoundationInteractions.captureFocus().lockedState);
 const all=await rows();assert(all.length>isolated.length);
 const plain=visible.nth(3);await positionRow(plain);await act(plain,{x:8,y:12});
 await page.waitForFunction(()=>!!window.RelphiSkyFoundationInteractions.captureFocus().rowLockedState);
 assert.deepEqual(await rows(),all);
 await act(plain,{x:8,y:12});await page.waitForFunction(()=>!window.RelphiSkyFoundationInteractions.captureFocus().rowLockedState);
 console.log('PASS_ISOLATION_CONTINUITY',target,width,mode,JSON.stringify({isolated:isolated.length,all:all.length}));
 await context.close();
}
}finally{await browser.close()}
