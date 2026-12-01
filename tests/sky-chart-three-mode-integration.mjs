import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 const mobile=viewport.width===390,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile,permissions:['geolocation'],geolocation:{latitude:40.728,longitude:-111.88}});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','learn')},{a:sky('A',0),b:sky('B',17)});
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 const mode=async value=>{await page.locator('[data-sky-experience="'+value+'"]').click();await page.waitForFunction(value=>window.RelphiSkyStartupMode?.readMode()===value&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false',value);};
 await page.waitForSelector('#skyFoundationLearnCore',{state:'visible'});
 await mode('single');
 await page.waitForSelector('#skyFoundationWheelMount svg[data-single-sky="A"]');
 await mode('comparison');
 await page.waitForSelector('#skyFoundationWheelMount svg[data-outer-sky="B"]');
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
