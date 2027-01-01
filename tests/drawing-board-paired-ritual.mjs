import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch();
const url=process.env.RELPHI_PREVIEW||(process.env.RELPHI_BASE||'http://127.0.0.1:8765')+'/drawing-board.html';
try{
 for(const width of [1280,390]){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<700,reducedMotion:'reduce'});
  page.setDefaultTimeout(15000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([{id:'pair-sky',pinned:true,name:'Polarity fixture',placements:{Rising:{sign:'Virgo',longitude:168},MC:{sign:'Gemini',longitude:76},Sun:{sign:'Libra',longitude:195}}}]));});
  await page.goto(url);await page.locator('.relphi-board-commandbar').waitFor();
  const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
  const fan=page.locator('.relphi-deck-fan-dialog');
  const draw=page.locator('#drawRandomRowCard');
  const start=async id=>{await page.locator('[data-reading-method="templates"]').click();await page.locator('[data-template-id="'+id+'"]').click();await page.locator('#relphiApplyOptions').click();await page.locator('.relphi-board-toast-action').click();await page.locator('[data-attune-random]').click();await page.locator('[data-prepare="use"]').waitFor();};
  const pick=async n=>fan.locator('[data-fan-index="'+n+'"]').press('Enter');
  const deal=async()=>{await fan.getByRole('button',{name:'Deal',exact:true}).click();await fan.waitFor({state:'detached'});};
  await start('six-polarities-houses-12');
  assert.equal((await snap()).shortList.length,0);assert.equal((await snap()).rowDeckPrepared,false);
  await page.locator('[data-prepare="use"]').click();
  await fan.locator('[data-fan-index="8"]').waitFor();
  assert.match(await fan.locator('[data-fan-title]').textContent(),/Aries/);
  await pick(8);assert.match(await fan.locator('[data-fan-title]').textContent(),/Libra/);
  await pick(3);await pick(2);assert.equal(await fan.locator('[aria-pressed=true]').count(),2);
  assert.equal(await fan.locator('[data-fan-index="8"]').evaluate(b=>getComputedStyle(b).opacity),'1');
  assert.ok((await fan.locator('[data-fan-index="8"] img').getAttribute('src')).includes('card-back'));
  await deal();let state=await snap();assert.deepEqual(state.rowCardFaceDown,[true,true]);assert.equal(state.rowShuffleCount,0);
  const geometry=await page.locator('.card-row-board>.card-row-item').evaluateAll(items=>items.map(el=>{const r=el.querySelector('.card-row-card-wrap,.card-row-drop-card').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}}));
  assert.ok(geometry[0].x<geometry[1].x&&geometry[0].y<geometry[1].y);assert.ok(geometry[6].y<geometry[7].y);assert.equal(await page.locator('.relphi-polarity-axes line').count(),6);
  await page.locator('#relphiFanDeck').click();assert.match(await fan.locator('[data-fan-title]').textContent(),/Taurus/);
  await pick(0);assert.match(await fan.locator('[data-fan-title]').textContent(),/Scorpio/);await pick(1);await deal();assert.deepEqual((await snap()).rowCardFaceDown,[true,true,true,true]);
  await page.locator('[data-conclude-menu]').click();await page.locator('[data-gather-remember]').check();await page.locator('[data-gather="original"]').click();
  state=await snap();assert.equal(state.rowDeckPrepared,false);assert.deepEqual(state.rowDrawDeck,state.rowDrawAudit.initialDeck.map(cardId=>({cardId,reversed:false})));
  await page.locator('[data-record-dismiss]').click();await page.locator('#relphiFanDeck').click();await pick(0);await deal();
  await page.locator('#clearShortListCardsOnly').click();assert.equal(await page.locator('#relphiGatherCards').count(),0);assert.equal((await snap()).shortList.length,0);
  await page.locator('[data-record-dismiss]').click();await page.locator('.connector-picker summary').click();await page.locator('[data-add-sky="pair-sky"]').click();await page.locator('.connector-picker summary').click();await page.locator('[data-sky-house-system]').selectOption('porphyry');
  const context=await page.evaluate(()=>window.RelphiSkyConnector.context());assert.equal(context.houseSystem,'porphyry');assert.equal(context.cusps.length,12);assert.equal(context.cusps[0],168);assert.equal(context.cusps[9],76);
  await start('six-polarities-connected-houses-12');await page.locator('[data-prepare="use"]').click();assert.match(await fan.locator('[data-fan-title]').textContent(),/House 1/);
  await pick(0);assert.match(await fan.locator('[data-fan-title]').textContent(),/House 7/);await pick(1);await deal();state=await snap();assert.equal(state.rowActiveLayout.houseSystem,'porphyry');assert.deepEqual(state.rowCardFaceDown,[true,true]);
  assert.deepEqual(errors,[]);console.log('PASS paired ritual and connected Porphyry houses '+width+' '+url);await page.close();
 }
}finally{await browser.close();}
