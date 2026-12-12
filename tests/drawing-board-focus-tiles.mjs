import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.RELPHI_PREVIEW||(process.env.RELPHI_BASE||'http://127.0.0.1:8765')+'/drawing-board.html';
const browser=await chromium.launch();
try{
for(const viewport of [{width:1440,height:900},{width:1280,height:720},{width:1536,height:840},{width:390,height:844},{width:320,height:568}]){
 const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce',acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 await page.locator('#drawRandomRowCard').click();
 await page.getByRole('button',{name:'Finish shuffling'}).click();
 const fan=page.locator('.relphi-deck-fan-dialog [data-fan-index]');
 const deck=await page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture().rowDrawDeck);
 for(const id of ['knight_of_disks','two_of_pentacles','the_fool']){
   const i=deck.findIndex(card=>card.cardId===id);assert.ok(i>=0,id);await fan.nth(i).press('Enter');
 }
 await page.getByRole('button',{name:'Reveal',exact:true}).click();
 await page.locator('.relphi-deck-fan-dialog').waitFor({state:'detached'});
 await page.locator('#relphiFocusConsult').click();
 const reader=page.locator('.relphi-focus-reader');
 await reader.locator('.relphi-focus-shell').waitFor({state:'visible'});
 await page.evaluate(async()=>{await document.fonts.ready});
 await reader.locator('.relphi-focus-art').evaluate(img=>img.decode().catch(()=>{}));
 const inspect=()=>reader.evaluate(r=>{
   const box=n=>{const b=n.getBoundingClientRect(),s=getComputedStyle(n);return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height,color:s.backgroundColor,cols:s.gridTemplateColumns,scroll:n.scrollHeight,client:n.clientHeight}};
   const sel=s=>box(r.querySelector(s));
   const img=r.querySelector('.relphi-focus-art');
   return {shell:sel('.relphi-focus-shell'),header:sel('.relphi-focus-position-panel'),main:sel('.relphi-focus-main'),art:sel('.relphi-focus-art'),entry:sel('.relphi-focus-entry'),exports:sel('.relphi-focus-export-actions'),footer:sel('footer'),title:sel('.relphi-focus-region--title'),regions:[...r.querySelectorAll('.relphi-focus-region')].map(n=>({name:n.className,...box(n)})),zodiac:sel('.relphi-focus-region--zodiac'),ingredients:r.querySelector('.locked-ingredients')?sel('.locked-ingredients'):null,tiles:[...r.querySelectorAll('.locked-ingredient-card')].map(box),current:sel('.relphi-focus-strip button.is-current'),loaded:img.complete&&img.naturalWidth>0,thumbs:r.querySelectorAll('.relphi-focus-strip button').length,red:getComputedStyle(r.querySelector('.relphi-focus-strip button.is-current')).borderTopColor,overflow:r.querySelector('.relphi-focus-entry').scrollWidth-r.querySelector('.relphi-focus-entry').clientWidth};
 });
 let a=await inspect();assert.ok(a.main.h>60,JSON.stringify(a));assert.ok(a.footer.bottom<=viewport.height+1,JSON.stringify(a));assert.ok(a.main.bottom<=a.exports.y+1,JSON.stringify(a));assert.ok(a.exports.bottom<=a.footer.y+1,JSON.stringify(a));assert.ok(a.art.w>60&&a.art.h>100,JSON.stringify(a));assert.equal(a.shell.color,'rgb(255, 253, 248)');assert.equal(a.red,'rgb(220, 31, 24)');assert.equal(a.thumbs,3);assert.ok(a.loaded);assert.ok(a.overflow<=2,JSON.stringify(a));
 if(viewport.width>=1000){assert.equal(a.regions.length,7);for(const b of a.regions){assert.ok(b.y>=a.entry.y-1&&b.bottom<=a.entry.bottom+1,JSON.stringify(b));assert.ok(b.w>40&&b.h>20,JSON.stringify(b));}assert.ok(a.zodiac.x>=a.title.right-1,JSON.stringify(a));assert.ok(a.entry.scroll<=a.entry.client+2,JSON.stringify(a));assert.ok(a.zodiac.h>100);assert.ok(a.zodiac.y<=a.title.y+1);assert.ok(a.zodiac.h>a.regions.find(r=>r.name.includes('--meaning')).h);assert.equal(await reader.locator('.zodiac-range-dial-ticks line').count(),36);assert.equal(await reader.locator('.zodiac-range-span-value').textContent(),'30°');assert.match(await reader.locator('.zodiac-range-readout').textContent(),/Leo 20°.*Virgo 20°/);const svg=await reader.locator('.zodiac-range-graphic > svg').boundingBox();assert.ok(svg&&svg.height>70&&svg.y>=a.zodiac.y-1&&svg.y+svg.height<=a.zodiac.bottom+1,JSON.stringify(svg));}
 if(viewport.width<700){await reader.locator('.relphi-focus-main').evaluate(n=>n.scrollTop=n.scrollHeight);assert.ok(await reader.locator('.relphi-focus-main').evaluate(n=>n.scrollTop>0));}
 const strip=reader.locator('.relphi-focus-strip button');await strip.first().click();assert.ok(await strip.first().evaluate(n=>n.classList.contains('is-current')));
 await reader.locator('.relphi-focus-next').click();assert.ok(await strip.nth(1).evaluate(n=>n.classList.contains('is-current')));if(viewport.width>=1000){const b=await inspect();assert.ok(Math.abs(b.zodiac.x-a.zodiac.x)<2);assert.ok(Math.abs(b.zodiac.y-a.zodiac.y)<2);assert.ok(b.zodiac.bottom<=b.entry.bottom+1);}
 await reader.locator('.relphi-focus-prev').click();assert.ok(await strip.first().evaluate(n=>n.classList.contains('is-current')));
 const notes=reader.locator('[data-card-note]');await notes.fill('Fixed region regression note');await notes.blur();
 await reader.locator('.relphi-focus-next').click();await reader.locator('.relphi-focus-prev').click();
 assert.equal(await reader.locator('[data-card-note]').inputValue(),'Fixed region regression note');
 console.log('PASS fixed Focus regions '+viewport.width+'x'+viewport.height+' '+JSON.stringify(a));
 const download=page.waitForEvent('download').catch(()=>null);await reader.getByRole('button',{name:'Download PNG'}).click();const file=await download;
 assert.ok(file,'Download PNG failed: '+await reader.locator('.relphi-focus-export-status').innerText());
 assert.match(file.suggestedFilename(),/\.png$/);
 await reader.locator('.relphi-focus-close').click();await reader.waitFor({state:'detached'});
 assert.equal(await page.locator('#relphiFocusConsult').isEnabled(),true);
 assert.deepEqual(errors,[]);console.log('PASS Focus tiles '+viewport.width+'x'+viewport.height+' '+JSON.stringify(a));await page.close();
}
}finally{await browser.close();}
