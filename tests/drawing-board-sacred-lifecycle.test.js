const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/drawing-board.html';
const fixture={id:'sacred-lifecycle-fixture',pinned:true,name:'Lifecycle acceptance sky',placements:{Sun:{longitude:15,sign:'Aries',degree:15},Moon:{longitude:43,sign:'Taurus',degree:13},Mercury:{longitude:4,sign:'Aries',degree:4},Venus:{longitude:75,sign:'Gemini',degree:15},Mars:{longitude:95,sign:'Cancer',degree:5},Ascendant:{longitude:5,sign:'Aries',degree:5}}};
async function run(browser,viewport,mobile){
  const name=mobile?'mobile':'desktop',context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile});
  await context.addInitScript(sky=>{localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([sky]));localStorage.setItem('relphiDrawingBoardDrawUI',JSON.stringify({questions:false,animations:false}))},fixture);
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(12000);
  page.on('pageerror',e=>{errors.push(String(e));console.error('Browser page error:',e.stack||String(e));});
  const q=s=>page.locator(s),click=async s=>{await q(s).click({timeout:12000});};
  const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
  const method=async value=>{await page.waitForFunction(v=>window.RelphiDrawingBoardOptionsBridge.readingMethod()===v,value,{timeout:10000});};
  const visible=async s=>{await q(s).first().waitFor({state:'visible',timeout:12000});};
  const absent=async s=>assert.equal(await q(s).isVisible(),false,s+' must not be visible');
  const focusClose=async()=>{await q('[data-row-face-down=true]').first().press('Enter',{timeout:6000});await q('[data-summary-focus]').last().click();await visible('.relphi-focus-close');await click('.relphi-focus-close');};
  const conclude=async()=>{await click('#clearShortListCardsOnly');if(await q('[data-gather="original"]').isVisible())await click('[data-gather="original"]');await method('');if(await q('[data-record-dismiss]').isVisible())await click('[data-record-dismiss]');await visible('[data-reading-method="bespoke"]');const s=await snap();assert.equal(s.shortList.length,0);assert.equal(s.shortListPositionLabels.length,0);assert.equal(s.rowActiveLayout,null);assert.equal(await q('#undoShortList').isDisabled(),true);};
  const openCrafted=async()=>{await click('[data-reading-method="bespoke"]');await visible('#relphiPositionLabels [data-position-label="0"]');await absent('#drawRandomRowCard');assert.equal(await page.evaluate(()=>window.RelphiDrawingBoardFlow.canDraw()),false);await visible('.relphi-sky-connector');};
  const selectPath=async p=>{await click('[data-referent-path="'+p+'"]');await visible('[data-referent-path-panel="'+p+'"]');};
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>!!window.RelphiDrawingBoardFlow&&!!window.RelphiDrawingBoardOptionsBridge&&!!window.RelphiTarotLedgerBridge,null,{timeout:30000});
    if(!(await q('#shortListPanel').isVisible()))await click('#relphiOpenDrawingBoardCurrent');
    await visible('[data-reading-method="bespoke"]');
    await visible('#drawRandomRowCard');
    assert.equal(await q('[data-reading-method]').count(),6);assert.equal(await q('[data-reading-method="free"]').getAttribute('aria-pressed'),'true');
    const chrome=await page.evaluate(()=>{const rect=id=>document.getElementById(id).getBoundingClientRect();const u=rect('undoShortList'),r=rect('redoShortList'),d=rect('drawRandomRowCard'),c=document.querySelector('[data-reading-method="bespoke"]').getBoundingClientRect();return {gap:r.left-u.right,undo:u.width,redo:r.width,draw:d.width,crafted:c.width,craftedRadius:getComputedStyle(document.querySelector('[data-reading-method="bespoke"]')).borderRadius};});
    assert.ok(chrome.gap>=0&&chrome.gap<=10,JSON.stringify(chrome));
    assert.ok(chrome.draw<150&&chrome.crafted<150&&chrome.craftedRadius!=='0px',JSON.stringify(chrome));
    const rows=await page.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect();const methods=r('.relphi-reading-methods'),sky=r('.relphi-board-sky-row'),settings=r('.relphi-board-command-left'),actions=r('.relphi-board-command-actions');return {methods:methods.top,sky:sky.top,settings:settings.top,actions:actions.top,skyRight:sky.right,actionsRight:actions.right,methodsRight:methods.right,skyLeft:sky.left,settingsRight:settings.right,actionsLeft:actions.left};});
    assert.ok(rows.methods>rows.settings&&rows.actions>rows.sky,JSON.stringify(rows));
    if(!mobile)assert.ok(Math.abs(rows.methods-rows.actions)<8&&rows.methodsRight<=rows.actionsLeft&&Math.abs(rows.skyRight-rows.actionsRight)<5,JSON.stringify(rows));
    await absent('#relphiConcludeReading');assert.equal(await q('#drawingBoardBoardTab').count(),0);
    await click('.connector-picker summary');await click('[data-add-sky="sacred-lifecycle-fixture"]');await click('.connector-picker summary');
    await click('#relphiBoardSettingsButton');await visible('#relphiFreeRepeats');
    await q('#relphiFreeRepeats').check();await q('#relphiFreeReversals').uncheck();await click('#relphiConfirmFreeSettings');
    await click('#drawRandomRowCard');await method('free');assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);await visible('#clearShortListCardsOnly');
    await focusClose();
    await click('#undoShortList');assert.equal((await snap()).rowCardFaceDown[0],true);await click('#undoShortList');await method('free');assert.equal((await snap()).shortList.length,0);assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);
    await click('#drawRandomRowCard');await focusClose();await method('free');assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);
    await conclude();assert.equal((await snap()).rowAllowRepeats,true);assert.equal((await snap()).rowAllowReversals,false);
    await openCrafted();await q('[data-position-label="0"]').fill('Cancelled question');
    const rejected=await page.evaluate(()=>window.RelphiTarotLedgerBridge.drawCardForBoard('full'));assert.equal(rejected,null);assert.equal((await snap()).shortList.length,0);
    await click('#relphiCancelOptions');await method('');await visible('#drawRandomRowCard');
    await openCrafted();assert.equal(await q('[data-position-label="0"]').inputValue(),'');
    await q('[data-position-label="0"]').fill('First question, with punctuation');
    await click('[data-question-import]');await q('[data-import-text]').fill('Second question, with punctuation');await click('[data-import-confirm]');assert.equal(await q('[data-position-label="0"]').inputValue(),'First question, with punctuation');assert.equal(await q('[data-position-label="1"]').inputValue(),'Second question, with punctuation');assert.equal(await q('[data-position-label]').count(),2);
    await q('[data-question-select="0"]').check();await absent('#relphiQuestionSettingsPanel');await click('[data-question-settings-cog]');await visible('#relphiQuestionSettingsPanel');await q('#relphiQuestionControllerPack').selectOption('majors');await q('#relphiQuestionControllerCards').fill('2');await q('#relphiQuestionControllerCards').press('Tab');
    await q('[data-question-select="1"]').check();assert.equal(await q('#relphiQuestionControllerPack').inputValue(),'__mixed__');assert.equal(await q('#relphiQuestionControllerCards').inputValue(),'');
    await q('#relphiQuestionControllerRepeats').uncheck();await click('[data-question-settings-cog]');await absent('#relphiQuestionSettingsPanel');await click('[data-question-settings-cog]');assert.equal(await q('#relphiQuestionControllerPack').inputValue(),'__mixed__');await click('#relphiApplyOptions');await method('bespoke');assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);await visible('#clearShortListCardsOnly');await visible('.relphi-sky-connector');
    let s=await snap();assert.equal(s.shortListPositionLabels.length,3);assert.equal(s.rowPositionMeta[0].drawScope,'majors');assert.equal(s.rowPositionMeta[1].drawScope,'majors');assert.equal(s.rowPositionMeta[2].drawScope,'full');
    await click('#drawRandomRowCard');await visible('[data-attune-random]');await click('[data-attune-random]');await focusClose();
    for(let i=1;i<3;i++){
      await click('#drawRandomRowCard');await click('[data-attune-random]');await focusClose();
    }
    assert.equal(await q('#drawRandomRowCard').getAttribute('title'),'Draw a clarifier');
    await click('#drawRandomRowCard');assert.equal((await snap()).shortList.length,4);await conclude();
    console.log(name+' Free / Bespoke / history / cancellation / Clarifier passed');
    await selectPath('templates');assert.equal(await q('[data-template-id]').count(),11);await absent('[data-template-id="focus-1"]');await click('[data-template-id="celtic-cross-10"]');assert.equal(await q('[data-template-id="celtic-cross-10"]').getAttribute('aria-pressed'),'true');assert.equal(await q('.relphi-template-detail .relphi-template-preview li').count(),10);await click('#relphiApplyOptions');await method('templates');assert.equal((await snap()).shortListPositionLabels.length,10);assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);await visible('.relphi-sky-connector');await conclude();
    await selectPath('blocks');await click('[data-building-tile="need"]');await click('[data-building-palette="need"] [data-building-option="Identity"]');await click('#relphiBuildQuestions');await visible('[data-suggestion-use="0"]');await q('[data-question-select="0"]').check();await absent('#relphiQuestionSettingsPanel');await click('[data-question-settings-cog]');await visible('#relphiQuestionSettingsPanel');await q('#relphiQuestionControllerCards').fill('2');await q('#relphiQuestionControllerCards').press('Tab');await q('#relphiQuestionControllerPack').selectOption('majors');await click('#relphiApplyOptions');await method('blocks');assert.ok((await snap()).shortListPositionLabels.length>=4);await conclude();
    console.log(name+' Templates / Building Blocks passed');
    await selectPath('surface');await q('[data-surface-choice="primordial"]').check();await click('#relphiApplyOptions');await method('surface');await visible('[data-attune-random]');await click('[data-attune-random]');await click('[data-prepare="use"]');await q('[data-fan-index="0"]').press('Enter');await click('.relphi-deck-fan-dialog .primary');await focusClose();await page.evaluate(()=>{window.RelphiDrawingBoardFlow.drawNext()});await visible('.relphi-surface-question-composer');assert.equal(await q('.relphi-surface-question-composer .relphi-question-toolbar-settings').count(),1);assert.equal(await q('[data-surface-pack]').count(),0);await q('.relphi-surface-question-composer [data-question-select="0"]').check();await absent('.relphi-surface-question-composer #relphiQuestionSettingsPanel');await click('.relphi-surface-question-composer [data-question-settings-cog]');await q('.relphi-surface-question-composer #relphiQuestionControllerCards').fill('2');await q('.relphi-surface-question-composer #relphiQuestionControllerCards').press('Tab');await click('[data-surface-done]');await visible('.relphi-attune-reader');assert.equal((await snap()).shortListPositionLabels.length,3);await page.keyboard.press('Escape');await conclude();
    console.log(name+' See What Surfaces / shared follow-up settings passed');
    await selectPath('astro');await q('[data-astrology-sky-source="A"]').selectOption('saved:sacred-lifecycle-fixture');await click('#relphiConnectSky');await visible('[data-astrology-question]');const checked=await q('[data-astrology-question]:checked').evaluateAll(nodes=>nodes.map(node=>node.dataset.astrologyQuestion));for(const id of checked)await q('[data-astrology-question="'+id+'"]').uncheck();await q('[data-astrology-question="0"]').check();await q('[data-question-select="0"]').check();await absent('#relphiQuestionSettingsPanel');await click('[data-question-settings-cog]');await visible('#relphiQuestionSettingsPanel');await q('#relphiQuestionControllerCards').fill('2');await q('#relphiQuestionControllerCards').press('Tab');await q('#relphiQuestionControllerPack').selectOption('majors');await click('#relphiApplyOptions');await method('astro');s=await snap();assert.equal(s.shortListPositionLabels.length,2);assert.equal(s.rowPositionMeta[0].drawScope,'majors');await visible('.relphi-sky-connector');await conclude();
    console.log(name+' Astrological Tarot / shared settings / Sky Connector passed');
    await click('#drawRandomRowCard');await method('free');await focusClose();
    await page.reload({waitUntil:'domcontentloaded'});await visible('[data-sacred-reading-resume]');await click('[data-sacred-reading-resume]');await method('free');assert.equal(await q('[data-reading-method="bespoke"]').isDisabled(),true);await conclude();
    assert.deepEqual(errors,[]);
    console.log(name+' Sacred Reading resume passed');
  }catch(error){console.error(name,'failed; page errors:',errors);throw error;}finally{
    fs.mkdirSync('test-results',{recursive:true});await page.screenshot({path:'test-results/sacred-lifecycle-'+name+'.png',fullPage:true}).catch(()=>{});await context.close();
  }
}
(async()=>{const browser=await chromium.launch({headless:true});try{await run(browser,{width:1280,height:900},false);await run(browser,{width:390,height:844},true);}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
