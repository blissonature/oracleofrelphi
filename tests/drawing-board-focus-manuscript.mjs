import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.RELPHI_PREVIEW||(process.env.RELPHI_BASE||'http://127.0.0.1:8765')+'/drawing-board.html';
const browser=await chromium.launch();
try{
for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:390,height:844},{width:320,height:568}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce',acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('#drawRandomRowCard').click();
 await page.getByRole('button',{name:'Finish shuffling'}).click();
 const fan=page.locator('.relphi-deck-fan-dialog [data-fan-index]');
 for(const i of [1,2,3])await fan.nth(i).press('Enter');
 await page.getByRole('button',{name:'Reveal',exact:true}).click();
 await page.locator('.relphi-deck-fan-dialog').waitFor({state:'detached'});
 await page.locator('#relphiFocusConsult').click();
 const reader=page.locator('.relphi-focus-reader');
 const shell=reader.locator('.relphi-focus-shell'),art=reader.locator('.relphi-focus-art');
 await shell.waitFor({state:'visible'});
 await page.evaluate(async()=>{await document.fonts.ready});
 await art.evaluate(img=>img.decode().catch(()=>{}));
 const inspect=()=>reader.evaluate(r=>{
   const box=sel=>{const n=r.querySelector(sel),b=n.getBoundingClientRect(),s=getComputedStyle(n);return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height,color:s.backgroundColor,scroll:n.scrollHeight,client:n.clientHeight}};
   const img=r.querySelector('.relphi-focus-art');
   return {shell:box('.relphi-focus-shell'),header:box('.relphi-focus-position-panel'),main:box('.relphi-focus-main'),pane:box('.relphi-focus-art-pane'),art:box('.relphi-focus-art'),entry:box('.relphi-focus-entry'),exports:box('.relphi-focus-export-actions'),footer:box('footer'),number:r.querySelector('.relphi-focus-chapter-number').textContent,title:r.querySelector('.full-entry-title-row h2')?.textContent,loaded:img.complete&&img.naturalWidth>0,orientation:img.classList.contains('is-reversed'),thumbs:r.querySelectorAll('.relphi-focus-strip button').length};
 });
 let a=await inspect();assert.ok(a.main.h>80,JSON.stringify(a));assert.ok(a.footer.bottom<=viewport.height+1,JSON.stringify(a));assert.ok(a.main.bottom<=a.exports.y+1,JSON.stringify(a));assert.ok(a.exports.bottom<=a.footer.y+1,JSON.stringify(a));assert.ok(a.art.w>70&&a.art.h>100,JSON.stringify(a));assert.ok(a.art.x>=a.pane.x-1&&a.art.right<=a.pane.right+1,JSON.stringify(a));assert.equal(a.pane.color,'rgb(49, 37, 33)');assert.equal(a.thumbs,3);assert.ok(a.title);assert.match(a.number,/\d\d \/ 03/);
 if(viewport.width<700){await reader.locator('.relphi-focus-main').evaluate(n=>n.scrollTop=n.scrollHeight);assert.ok(await reader.locator('.relphi-focus-main').evaluate(n=>n.scrollTop>0));}else{await reader.locator('.relphi-focus-entry').evaluate(n=>n.scrollTop=n.scrollHeight);assert.ok(await reader.locator('.relphi-focus-entry').evaluate(n=>n.scrollTop>0));}
 const first=reader.locator('.relphi-focus-strip button').first();await first.click();await page.waitForFunction(()=>document.querySelector('.relphi-focus-chapter-number')?.textContent==='01 / 03');
 await reader.locator('.relphi-focus-next').click();await page.waitForFunction(()=>document.querySelector('.relphi-focus-chapter-number')?.textContent==='02 / 03');
 await reader.locator('.relphi-focus-prev').click();await page.waitForFunction(()=>document.querySelector('.relphi-focus-chapter-number')?.textContent==='01 / 03');
 assert.ok(await reader.locator('.locked-ingredients').count()||await reader.locator('.uhn-panel').count());
 await reader.locator('.relphi-focus-close').click();await reader.waitFor({state:'detached'});
 assert.equal(await page.locator('#relphiFocusConsult').isEnabled(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS Focus manuscript '+viewport.width+'x'+viewport.height+' '+JSON.stringify(a));await page.close();
}
}finally{await browser.close();}
