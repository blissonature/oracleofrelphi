import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1440,height:900},{width:1280,height:900},{width:1024,height:768},{width:390,height:844}]){
 const mobile=viewport.width===390,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
 const page=await context.newPage();
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a:sky('A',0),b:sky('B',17)});
 await page.goto(process.env.RELPHI_PREVIEW||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
 const check=async()=>{
 await page.waitForFunction(()=>window.RelphiSkyStartupMode?.readMode()==='comparison');
 await page.locator('#skyFoundationFocus .sky-chart-filter-bar').waitFor({state:'visible'});
 const [a,b,focus,wheel]=await Promise.all(['#skyFoundationA','#skyFoundationB','#skyFoundationFocus','#skyFoundationWheelMount'].map(s=>page.locator(s).boundingBox()));
 assert.ok(a&&b&&focus&&wheel,'Both cards, Focus and wheel visible');
 assert.ok(Math.max(a.y+a.height,b.y+b.height)<=focus.y+1,'Both Sky Cards precede Focus '+JSON.stringify({a,b,focus}));
 assert.ok(focus.y+focus.height<=wheel.y+1,'Focus precedes wheel');
 if(mobile)assert.ok(a.y+a.height<=b.y+1,'Sky A then Sky B on mobile');
 else assert.ok(Math.abs(a.y-b.y)<2&&Math.abs(a.width-b.width)<2&&a.x+a.width<=b.x+1,'Equal-width adjacent Sky Cards');
 assert.equal(await page.locator('#skyFoundationRoot').evaluate(root=>[...root.children].filter(n=>['skyFoundationA','skyFoundationB','skyFoundationComparison'].includes(n.id)).map(n=>n.id).join(',')),'skyFoundationA,skyFoundationB,skyFoundationComparison');
 console.log('PASS Sky Cards above Focus '+viewport.width+' '+JSON.stringify({a,b,focus,wheel}));
 };
 await check();
 const nav=page.locator('#skyChartBrandPanel');
 await nav.locator('[data-sky-experience="learn"]').click();
 await page.locator('#skyFoundationLearnCore').waitFor({state:'visible'});
 await nav.locator('[data-sky-experience="comparison"]').click();
 await check();
 const card=page.locator('#skyFoundationA'),where=card.locator('[data-sky-drawer="where"]');
 if(!await where.evaluate(el=>el.open))await card.locator('[data-sky-drawer-tab="where"]').click();
 await card.locator('[data-sky-card-swap]').click();
 await page.waitForFunction(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')).name==='B');
 await check();
 await context.close();
 }
}finally{await browser.close();}
