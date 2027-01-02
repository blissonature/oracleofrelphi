import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:390,height:844},{width:320,height:568},{width:620,height:850},{width:621,height:850},{width:1024,height:768},{width:1280,height:900},{width:1440,height:900}]){
 const mobile=viewport.width<=620,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
 const page=await context.newPage();
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a:sky('A',0),b:sky('B',17)});
 await page.goto(process.env.RELPHI_PREVIEW||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
 const check=async()=>{
 await page.waitForFunction(()=>window.RelphiSkyStartupMode?.readMode()==='comparison');
 await page.locator('#skyFoundationFocus .sky-chart-filter-bar').waitFor({state:'visible'});
 const [a,b,focus,wheel,comparison,swap]=await Promise.all(['#skyFoundationA','#skyFoundationB','#skyFoundationFocus','#skyFoundationWheelMount','#skyFoundationComparison','#skyComparisonSwap'].map(s=>page.locator(s).boundingBox()));
 assert.ok(a&&b&&focus&&wheel&&comparison&&swap,'Both cards, Focus, wheel and swap visible');
 const areas=await page.locator('#skyFoundationRoot').evaluate(n=>getComputedStyle(n).gridTemplateAreas);
 assert.ok(focus.y+focus.height<=wheel.y+1,'Focus precedes wheel');
 if(mobile){
   assert.equal(areas,'"a" "swap" "b" "comparison"');
   assert.ok(a.y+a.height<=swap.y+1&&swap.y+swap.height<=b.y+1&&b.y+b.height<=focus.y+1,'Sky A, swap, Sky B, Focus');
   assert.ok(Math.abs(a.x-b.x)<2&&Math.abs(a.width-b.width)<2,'Mobile cards stacked');
 }else if(viewport.width>=1280){
   assert.equal(areas,'"a b comparison"');
   assert.ok(Math.abs(a.y-b.y)<2&&Math.abs(a.y-comparison.y)<2&&a.x+a.width<=b.x+1&&b.x+b.width<=comparison.x+1,'Original three-column desktop layout');
 }else{
   assert.equal(areas,'"comparison comparison" "a b"');
   assert.ok(comparison.y+comparison.height<=a.y+1&&Math.abs(a.y-b.y)<2&&a.x+a.width<=b.x+1,'Original narrower desktop/tablet layout');
 }
 console.log('PASS '+(mobile?'mobile cards first':'original desktop arrangement')+' '+viewport.width+' '+JSON.stringify({areas,a,b,focus,wheel,comparison}));
 };
 await check();
 const nav=page.locator('#skyChartBrandPanel');
 await nav.locator('[data-sky-experience="learn"]').click();
 await page.locator('#skyFoundationLearnCore').waitFor({state:'visible'});
 await nav.locator('[data-sky-experience="single"]').click();
 await page.locator('[data-compare-invitation] summary').click();
 await page.locator('[data-card-compare-moment]').click();
 await check();
 const swap=page.locator('#skyComparisonSwap');
 await swap.waitFor({state:'visible'});
 await swap.click();
 await page.waitForFunction(()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChartA')).name==='B');
 await check();
 await context.close();
 }
}finally{await browser.close();}
