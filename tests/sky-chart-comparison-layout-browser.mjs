import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const viewport of [{width:1280,height:768},{width:1366,height:768},{width:1536,height:684},{width:1920,height:1080},{width:1024,height:768},{width:390,height:844}]){
 const wide=viewport.width>=1280,mobile=viewport.width<=620,context=await browser.newContext({viewport,hasTouch:mobile,isMobile:mobile});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a:sky('Natal',0),b:sky('Transit',17)});
 await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
 await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
 await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:30000});
 await page.waitForSelector('#skyFoundationWheelMount > svg.sky-foundation-wheel',{state:'visible',timeout:30000});
 const loc=id=>page.locator('#'+id),a=loc('skyFoundationA'),b=loc('skyFoundationB'),wheel=loc('skyFoundationWheelMount'),results=loc('skyFoundationResults'),list=loc('skyFoundationRelationshipList'),focus=loc('skyFoundationFocus');
 await results.waitFor({state:'visible'});await list.locator('.sky-foundation-relationship-row').first().waitFor({state:'visible'});
 const act=async l=>mobile?l.tap():l.click();
 const measure=()=>page.evaluate(()=>Object.fromEntries(['skyFoundationRoot','skyFoundationA','skyFoundationB','skyFoundationComparison','skyFoundationFocus','skyFoundationWheelMount','skyFoundationResults','skyFoundationRelationships','skyFoundationRelationshipList','skyFoundationConfigurations'].map(id=>{const n=document.getElementById(id),r=n.getBoundingClientRect();return [id,{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom,scrollHeight:n.scrollHeight,clientHeight:n.clientHeight,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth,overflowY:getComputedStyle(n).overflowY}]})));
 const verify=async()=>{
   const m=await measure(),{skyFoundationA:A,skyFoundationB:B,skyFoundationComparison:C,skyFoundationWheelMount:W,skyFoundationResults:R,skyFoundationFocus:F,skyFoundationRelationshipList:L}=m;
   console.log('Comparison geometry',viewport.width,viewport.height,JSON.stringify(m));
   assert.ok(Math.abs(A.width-B.width)<1,'Equal sky cards');
   assert.ok([A,B,W,R,F].every(n=>n.x>=-1&&n.right<=viewport.width+1),'All panels horizontally contained');
   if(wide){
     assert.ok(Math.abs(A.y-B.y)<1&&A.right<=B.x&&B.right<=C.x,'Sky A and B adjacent at left');
     assert.ok(Math.abs(W.y-R.y)<1&&W.right<=R.x&&F.x<=W.x+1&&F.right>=R.right-1,'Focus spans wheel and results, side by side');
     assert.ok(R.bottom<=viewport.height+1&&W.bottom<=viewport.height+1,'Results and wheel fully above fold');
     assert.ok(W.width>=300&&W.height>=250&&R.width>=320&&L.height>=100,'Useful wheel and results dimensions');
     assert.ok(L.scrollHeight>L.clientHeight&&L.overflowY==='auto','Independent scrollable relationships');
     assert.ok(L.scrollWidth<=L.clientWidth+1,'No horizontal relationship-list overflow');
   }else if(mobile){assert.ok(A.bottom<=B.y+1&&B.bottom<=F.y+1&&F.bottom<=W.y+1&&W.bottom<=R.y+1,'Mobile sky cards precede shared focus, wheel and results')}
   else{assert.ok(W.bottom<=R.y+1&&R.bottom<=A.y+1&&Math.abs(A.y-B.y)<1&&A.right<=B.x,'Tablet: comparison then paired cards')}
   return m;
 };
 const m=await verify();
 const tabs=results.locator('.sky-results-tabs');
 await act(tabs.getByRole('tab',{name:'Configurations'}));await loc('skyFoundationConfigurations').waitFor({state:'visible'});
 assert.equal(await loc('skyFoundationRelationships').isVisible(),false);
 if(wide){const after=await results.boundingBox();assert.ok(Math.abs(after.y-m.skyFoundationResults.y)<1&&Math.abs(after.height-m.skyFoundationResults.height)<1,'Results height stable switching tabs')}
 await act(tabs.getByRole('tab',{name:'Aspects',exact:true}));await list.waitFor({state:'visible'});
 if(wide){await list.evaluate(n=>{n.scrollTop=150});assert.ok(await list.evaluate(n=>n.scrollTop)>0,'Results scroll independently');await list.evaluate(n=>{n.scrollTop=0})}
 // A real placement click drives the same shared wheel; no duplicate cards.
 const row=a.locator('.sky-foundation-row[data-placement]').first();await row.waitFor({state:'visible'});await act(row);
 assert.equal(await a.count(),1);assert.equal(await b.count(),1);assert.equal(await results.count(),1);
 await act(page.locator('[data-sky-experience="single"]'));await page.waitForFunction(()=>window.RelphiSkyStartupMode.readMode()==='single');
 await b.waitFor({state:'hidden'});
 await act(page.locator('[data-compare-invitation] summary'));
 await act(page.locator('[data-card-compare-moment]'));await page.waitForFunction(()=>window.RelphiSkyStartupMode.readMode()==='comparison'&&document.querySelector('#skyFoundationRoot')?.getAttribute('aria-busy')==='false');
 await b.waitFor({state:'visible'});assert.equal(await page.evaluate(()=>window.RelphiSkyStartupMode.hasStoredSkyB()),true);
 assert.deepEqual(errors,[]);
 console.log('PASS Comparison layout and interactions',viewport.width,viewport.height);
 await context.close();
 }
}finally{await browser.close()}
