import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const url=process.env.RELPHI_PREVIEW||'http://127.0.0.1:8765/drawing-board.html';
const browser=await chromium.launch();
const fixture={id:'synthesis-fixture',name:'Synthesis fixture',placements:{
 Venus:{longitude:169,sign:'Virgo',degree:19},
 Mars:{longitude:167,sign:'Virgo',degree:17},
 Mercury:{longitude:206,sign:'Libra',degree:26},
 Sun:{longitude:195,sign:'Libra',degree:15},
 Ascendant:{longitude:168,sign:'Virgo',degree:18}}};
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<700,reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000);
  await page.addInitScript(sky=>localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([sky])),fixture);
  await page.goto(url);await page.locator('body.relphi-dedicated-board').waitFor();
  await page.locator('[data-reading-method="astro"]').click();
  await page.locator('[data-astrology-sky-source="A"]').selectOption('saved:synthesis-fixture');
  await page.locator('#relphiConnectSky').click();
  const group=page.locator('[data-astrology-question-group="synthesis"]');
  await group.waitFor();
  const question=group.locator('label.relphi-astrology-question').filter({hasText:/affection and protection.*understanding.*Virgo/i});
  await question.waitFor();const text=await question.locator('strong').textContent();
  assert.ok(await question.locator('input').isChecked());
  // Toggle an actual underlying placement, not merely its display label.
  const venus=page.locator('[data-astrology-evidence="placement:a:placement:venus"]');
  await venus.uncheck();await question.waitFor({state:'detached'});
  await venus.check();await question.waitFor();
  assert.equal(await question.locator('strong').textContent(),text);
  const checkedIndices=await page.locator('[data-astrology-question]:checked').evaluateAll(nodes=>nodes.map(n=>n.dataset.astrologyQuestion));
  for(const index of checkedIndices)await page.locator('[data-astrology-question="'+index+'"]').uncheck();
  await question.locator('input').check();
  await page.locator('#relphiApplyOptions').click();
  await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.readingMethod()==='astro');
  const state=await page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
  assert.deepEqual(state.shortListPositionLabels,[text]);
  assert.equal(state.rowPositionMeta[0].drawScope,'full');
  assert.equal(state.shortList.length,0);
  assert.deepEqual(errors,[]);
  console.log('PASS existing Astrological Tarot UI, evidence filtering, one confirmed synthesized referent and correct pack at '+width+'px: '+text);
  await page.close();
 }
}finally{await browser.close();}
