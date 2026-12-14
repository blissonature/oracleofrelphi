import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs/promises';
const event=process.env.GITHUB_EVENT_PATH?JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH,'utf8')):null;
const ref=event?.pull_request?.head?.sha||process.env.PREVIEW_REF;
const targets=[['local','http://127.0.0.1:4173/sky-chart.html']];
if(ref)targets.push(['hosted','https://oracleofrelphi.com/sky-chart-preview/sky-chart.html?ref='+ref]);
const sky=(name,offset)=>({name,houseCusps:Array.from({length:12},(_,i)=>(168+offset+i*30)%360),calcProfile:{instant:'2026-10-20T12:00:00Z',dateTime:'2026-10-20T06:00',timeZone:'America/Denver',location:'Salt Lake City, Utah, United States',latitude:40.76,longitude:-111.89,houseSystem:'porphyry'},placements:Object.fromEntries(Object.entries({Sun:170,Moon:279,Mercury:195,Venus:215,Mars:118,Jupiter:142,Saturn:13,Uranus:65,Neptune:3,Pluto:303,Ascendant:168,Descendant:348,'Medium Coeli':258,'Imum Coeli':78}).map(([name,value])=>[name,{name,longitude:(value+offset)%360}]))});
const browser=await chromium.launch({headless:true});
try{
 for(const [target,url] of targets)for(const width of [320,390,1440]){
  const mobile=width<620,context=await browser.newContext({viewport:{width,height:844},hasTouch:mobile,isMobile:mobile});
  const page=await context.newPage();
  await page.route('https://cdn.jsdelivr.net/npm/luxon@3/build/global/luxon.min.js',r=>r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js'),contentType:'application/javascript'}));
  await page.route('https://unpkg.com/suncalc@1.9.0/suncalc.js',r=>r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js'),contentType:'application/javascript'}));
  await page.addInitScript(({a,b})=>{sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a));sessionStorage.setItem('relphiSkyChartB',JSON.stringify(b));sessionStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a:sky('A',0),b:sky('B',17)});
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
  if(target==='hosted')await page.waitForFunction(ref=>document.baseURI.includes(ref),ref,{timeout:60000});
  const header=page.locator('#skyChartBrandPanel'),menu=header.locator('#menuButton'),dropdown=header.locator('#dropdownMenu');
  await menu.waitFor({state:'visible',timeout:45000});
  await header.locator('[data-sky-experience="comparison"]').waitFor({state:'visible',timeout:45000});
  await page.waitForFunction(()=>document.querySelector('#menuButton img')?.naturalWidth>0&&document.querySelector('#menuContainer')?.dataset.menuReady==='true');
  const act=async locator=>mobile?locator.tap():locator.click();
  const geometry=async mode=>{
   await page.waitForFunction(mode=>window.RelphiSkyStartupMode?.readMode()===mode,mode);
   await page.waitForFunction(mode=>document.querySelector('#skyChartBrandPanel [data-sky-experience="'+mode+'"]')?.getAttribute('aria-pressed')==='true',mode);
   const g=await header.evaluate(h=>{const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}};const logo=h.querySelector('#menuButton'),brand=h.querySelector('.sky-chart-page-brand'),modeButtons=[...h.querySelectorAll('[data-sky-experience]')];return {order:[...h.children].map(n=>n.id||n.className),header:rect(h),logo:rect(logo),position:getComputedStyle(logo.parentElement).position,brand:rect(brand),wordmark:rect(brand.querySelector('p')),buttons:modeButtons.map(rect),overflow:brand.scrollWidth>brand.clientWidth+1}});
   assert.deepEqual(g.order,['nav-placeholder','sky-mode-icons','sky-chart-page-brand']);
   assert.equal(g.position,'relative');assert(g.logo.width>=47&&g.logo.height>=47);
   const ordered=[g.logo,...g.buttons,g.brand];assert(ordered.every((r,i)=>i===0||ordered[i-1].right<=r.left+.5),JSON.stringify(g));
   assert(g.brand.right<=g.header.right&&g.wordmark.right<=g.brand.right+1&&!g.overflow,JSON.stringify(g));
   assert(ordered.every(r=>r.top>=g.header.top&&r.bottom<=g.header.bottom),JSON.stringify(g));
   assert.equal(await page.locator('#menuButton').count(),1);
   await header.screenshot({path:'test-results/brand-'+target+'-'+width+'-'+mode+'.png'});
   console.log('PASS_BRAND',target,width,mode,JSON.stringify(g));
  };
  await geometry('comparison');
  await act(menu);await dropdown.waitFor({state:'visible'});
  assert.equal(await menu.getAttribute('aria-expanded'),'true');
  const menuRect=await dropdown.boundingBox();assert(menuRect.x>=0&&menuRect.x+menuRect.width<=width+1,JSON.stringify(menuRect));
  await page.keyboard.press('Escape');await dropdown.waitFor({state:'hidden'});
  assert.equal(await menu.getAttribute('aria-expanded'),'false');
  await act(header.locator('[data-sky-experience="learn"]'));await geometry('learn');
  await act(header.locator('[data-sky-experience="single"]'));await geometry('single');
  await act(header.locator('[data-sky-experience="comparison"]'));await geometry('comparison');
  // Check the actual first-party destination, not only that the dropdown opens.
  await act(menu);
  const planetary=dropdown.getByRole('link',{name:/Planetary Hours/});
  await planetary.waitFor({state:'visible'});
  const expectedOrigin=new URL(url).origin;
  const destination=await planetary.evaluate(a=>a.href);
  assert.equal(destination,expectedOrigin+'/planetaryhours.html');
  await act(planetary);
  await page.waitForURL(expectedOrigin+'/planetaryhours.html',{timeout:45000});
  await page.locator('body').waitFor({state:'visible'});
  console.log('PASS_PLANETARY_NAVIGATION',target,width,page.url());
  await context.close();
 }
}finally{await browser.close()}
