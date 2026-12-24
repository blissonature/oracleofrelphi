import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.RELPHI_PREVIEW||(process.env.RELPHI_BASE||'http://127.0.0.1:8765')+'/drawing-board.html';
const browser=await chromium.launch();
try{
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<700,reducedMotion:'reduce'});
  await page.addInitScript(()=>{localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([{id:'checkbox-fixture',name:'Checkbox test sky',placements:{Sun:{name:'Sun',longitude:15},Moon:{name:'Moon',longitude:95},Mercury:{name:'Mercury',longitude:28},Venus:{name:'Venus',longitude:45},Mars:{name:'Mars',longitude:130},Jupiter:{name:'Jupiter',longitude:310},Saturn:{name:'Saturn',longitude:280}}}]));});
  await page.goto(url);
  await page.locator('.relphi-board-commandbar').waitFor({state:'visible'});
  async function check(label){
   const boxes=await page.locator('input[type=checkbox]').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width&&r.height&&s.visibility==='visible'&&s.opacity!=='0'&&!n.closest('[hidden]')}).map(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return {id:n.id||n.getAttribute('aria-label')||n.outerHTML.slice(0,140),w:r.width,h:r.height,appearance:s.appearance,accent:s.accentColor,padding:s.padding,checked:n.checked};}));
   assert.ok(boxes.length,label+' has visible checkboxes');
   for(const b of boxes){
    assert.ok(Math.abs(b.w-16)<.6&&Math.abs(b.h-16)<.6,label+' dimensions '+JSON.stringify(b));
    assert.equal(b.accent,'rgb(78, 89, 85)',label+' neutral accent '+JSON.stringify(b));
    assert.equal(b.appearance,'auto',label+' native appearance '+JSON.stringify(b));
    assert.equal(b.padding,'0px',label+' zero padding '+JSON.stringify(b));
   }
   console.log('PASS checkbox '+width+' '+label+' '+boxes.length);
  }
  await page.locator('#relphiBoardSettingsButton').click();
  await page.locator('#relphiFreeReversals').waitFor({state:'visible'});
  await check('Free settings');
  await page.locator('#relphiCancelFreeSettings').click();
  for(const path of ['bespoke','surface','blocks']){
   await page.locator('[data-reading-method="'+path+'"]').click();
   await page.locator('.relphi-reading-options-drawer').waitFor({state:'visible'});
   if(await page.locator('.relphi-reading-options-drawer input[type=checkbox]:visible').count())await check(path);
   await page.locator('[data-reading-method="free"]').click();
  }
  await page.locator('[data-reading-method="astro"]').click();
  await page.locator('[data-astrology-sky-source="A"]').selectOption('saved:checkbox-fixture');
  await page.locator('#relphiConnectSky').click();
  const edit=page.locator('.relphi-astrology-own-question input[type=checkbox]');
  await edit.waitFor({state:'visible'});
  await check('Astrological suggested questions');
  const layout=await edit.evaluate(n=>{const r=n.getBoundingClientRect(),label=n.parentElement.getBoundingClientRect(),field=document.querySelector('[data-astrology-own-question]').getBoundingClientRect();return {box:r.toJSON(),label:label.toJSON(),field:field.toJSON()};});
  assert.ok(layout.label.width<100&&layout.box.right<layout.field.left,'Edit is compact and beside question '+JSON.stringify(layout));
  await edit.check();assert.equal(await edit.isChecked(),true);await check('Astrological Edit checked');
  await edit.uncheck();assert.equal(await edit.isChecked(),false);
  const master=page.locator('[data-astrology-category-master]');
  await master.check();await check('Astrological all categories checked');
  await master.uncheck();await check('Astrological all categories unchecked');
  await page.close();
 }
}finally{await browser.close();}
