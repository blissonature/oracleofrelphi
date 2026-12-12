import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import path from 'node:path';
const make=(name,coords,asc)=>({name,houseCusps:Array.from({length:12},(_,i)=>(asc+i*30)%360),calcProfile:{houseSystem:'porphyry',timeUnknown:false},placements:Object.fromEntries(Object.entries(coords).map(([name,longitude])=>[name,{name,longitude}]))});
const a=make('Fixture A',{Sun:195,Moon:118,Mercury:205,Venus:169,Mars:167,Jupiter:307,Saturn:235,Ascendant:168,Midheaven:78},168);
const b=make('Fixture B',{Sun:285,Moon:208,Mercury:295,Venus:259,Mars:257,Jupiter:37,Saturn:325,Ascendant:258,Midheaven:168},258);
const browser=await chromium.launch({headless:true});
try{
 for(const width of [1440,390]){
  for(const mode of ['learn','comparison']){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:width===390,isMobile:width===390});
   await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
   await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
   await page.addInitScript(({a,b,mode})=>{
    for(const storage of [localStorage,sessionStorage]){
     storage.setItem('relphiSkyChartA',JSON.stringify(a));storage.setItem('relphiSkyChartB',JSON.stringify(b));
     storage.setItem('relphiSkyChartLastModeV1',mode);storage.setItem('relphiSkyRelationshipDisplayV1','glyphs');
    }
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__copiedRelationship=value}}});
   },{a,b,mode});
   await page.goto(process.env.RELPHI_EXACT_PREVIEW||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:45000});
   const selector=mode==='learn'?'[data-learn-relationship="true"][data-aspect="opposition"][data-left-sign="0"][data-right-sign="6"]':'[data-relationship-mode="A-B"][data-aspect="square"]';
   const row=page.locator('#skyFoundationRelationshipList > .sky-foundation-relationship-row'+selector+':visible').first();
   await row.waitFor({timeout:30000});
   if(width===390)await row.tap();else await row.click();
   const button=row.locator('.inline-rel-tile-copy');
   await button.waitFor({state:'visible'});
   await row.locator('.inline-rel-wheel-stage').waitFor();
   const geometry=await row.evaluate(el=>{
    const rect=node=>{if(!node)return null;const r=node.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height,cx:r.x+r.width/2}};
    const copy=el.querySelector('.inline-rel-tile-copy');
    return {copy:rect(copy),wheel:rect(el.querySelector('.inline-rel-wheel-stage')),aspect:rect(el.querySelector('.sky-foundation-relationship-glyph--aspect')),houses:[...el.querySelectorAll(':scope > .sky-foundation-relationship-placement .relphi-house-medallion')].map(rect),count:el.querySelectorAll('.inline-rel-tile-copy').length,parent:copy.parentElement.className,position:getComputedStyle(copy).position};
   });
   assert.equal(geometry.count,1);
   assert.equal(geometry.parent,'inline-rel-wheel');
   assert.notEqual(geometry.position,'absolute');
   assert.ok(Math.abs(geometry.copy.cx-geometry.wheel.cx)<=2,'Copy centered on mini wheel');
   assert.ok(geometry.copy.y>=geometry.aspect.bottom-1,'Copy below aspect');
   assert.ok(geometry.copy.bottom<=geometry.wheel.y+1,'Copy above mini wheel');
   assert.equal(geometry.houses.length,2,'both house medallions exist');
   for(const h of geometry.houses)assert.ok(h.width>0&&h.height>0&&(h.right<=geometry.copy.x||geometry.copy.right<=h.x||h.bottom<=geometry.copy.y||geometry.copy.bottom<=h.y),'house unobstructed');
   await button.click();
   await page.waitForFunction(()=>Boolean(window.__copiedRelationship));
   assert.ok(await row.evaluate(el=>el.classList.contains('is-inline-expanded')),'copy keeps tile open');
   await row.screenshot({path:'test-results/relationship-copy-'+(process.env.RELPHI_EXACT_PREVIEW?'hosted-':'local-')+mode+'-'+width+'.png'});
   console.log('PASS_CENTER_COPY',mode,width,JSON.stringify(geometry));
   await page.close();
  }
 }
}finally{await browser.close()}
