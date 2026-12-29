import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const browser=await chromium.launch();
const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/drawing-board.html';
try{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce'});
    page.setDefaultTimeout(30000);
    try{
      await page.addInitScript(()=>{
        localStorage.setItem('relphiSkyLibraryV1',JSON.stringify([
          {id:'rainbow-a',name:'Rainbow A',placements:{Mars:{longitude:167},Venus:{longitude:167}}},
          {id:'rainbow-b',name:'Rainbow B',placements:{Mars:{longitude:192}}}
        ]));
      });
      await page.goto(url,{waitUntil:'domcontentloaded'});
      const selectSky=async id=>{
        const connector=page.locator('.relphi-sky-connector');
        await connector.waitFor();
        for(const button of await connector.locator('[data-remove-sky]').all())await button.click();
        if(id){await connector.locator('.connector-picker summary').click();await connector.locator('[data-sky-library]').click();await connector.locator('[data-add-sky="'+id+'"]').click();}
      };
      await selectSky('rainbow-a');
      const matches=()=>page.evaluate(()=>window.RelphiSkyConnector.tarotActivations().filter(e=>e.hits.some(h=>h.kind==='decan-card')).map(e=>e.cardId));
      const first=await matches();
      assert.equal(first.length,1);
      await selectSky('rainbow-b');
      const second=await matches();
      assert.equal(second.length,1);
      assert.notEqual(first[0],second[0]);
      await selectSky('rainbow-a');
      await page.locator('#relphiFanDeck').click();
      const fan=page.locator('.relphi-deck-fan-dialog');
      await fan.waitFor();
      const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      const deck=(await snap()).rowDrawDeck;
      const ids=[first[0],second[0],deck.find(e=>!first.includes(e.cardId)&&!second.includes(e.cardId)).cardId];
      for(const id of ids){
        const i=deck.findIndex(e=>e.cardId===id);
        assert.ok(i>=0);
        await fan.locator('[data-fan-index="'+i+'"]').press('Enter');
      }
      await fan.getByRole('button',{name:'Deal',exact:true}).click();
      await fan.waitFor({state:'detached'});
      assert.deepEqual((await snap()).shortList,ids);
      const summary=page.locator('#drawing-board-reading-text');
      const markers=summary.locator('.relphi-connected-sky-mark');
      assert.equal(await markers.count(),0,'Do not expose any concealed match');
      const row=i=>page.locator('.card-row-item[data-row-index="'+i+'"] [data-row-card]');
      const entry=i=>summary.locator('.relphi-reading-text-card').filter({has:summary.locator('[data-summary-focus="'+i+'"]')});
      await row(0).press('Enter');
      await markers.first().waitFor();
      assert.equal(await markers.count(),1);
      assert.equal(await markers.first().getAttribute('data-connected-sky-card'),first[0]);
      assert.match(await markers.first().getAttribute('aria-label'),/^2 connected sky activations$/);
      const expected=await row(0).locator('.relphi-connected-sky-mark svg').innerHTML();
      assert.equal(await markers.first().locator('svg').innerHTML(),expected,'One identical rainbow glyph in both contexts');
      for(const i of [1,2])await row(i).press('Enter');
      await page.waitForFunction(()=>document.querySelectorAll('#drawing-board-reading-text .relphi-reading-text-card').length===3);
      assert.equal(await markers.count(),1);
      const geometry=await markers.first().evaluate(el=>{const r=el.getBoundingClientRect(),h=el.parentElement.getBoundingClientRect(),wheel=el.querySelector('svg').getBoundingClientRect(),chip=el.querySelector('.sky-activation-count').getBoundingClientRect();return {wheelWidth:wheel.width,wheelHeight:wheel.height,inside:r.left>=h.left&&r.right<=h.right+1,align:Math.abs(r.right-h.right)<1,chipFits:chip.left>=wheel.left&&chip.right<=wheel.right&&Math.abs(chip.left+chip.right-wheel.left-wheel.right)<2&&Math.abs(wheel.right-r.right)<1};});
      assert.deepEqual(geometry,{wheelWidth:24,wheelHeight:24,inside:true,align:true,chipFits:true});
      assert.equal(await markers.first().locator('.sky-activation-count').textContent(),'2');
      assert.equal(await row(0).locator('.relphi-connected-sky-mark .sky-activation-count').textContent(),'2');
      const exported=await page.evaluate(()=>window.RelphiTarotLedgerBridge.serializeDrawingBoardReading());
      assert.ok(exported.includes('Sky Connector:'));
      assert.ok(!exported.includes('connected sky activation')&&!exported.includes('<svg'));
      await selectSky('rainbow-b');
      await page.waitForFunction(id=>document.querySelector('#drawing-board-reading-text .relphi-connected-sky-mark')?.dataset.connectedSkyCard===id,second[0]);
      assert.equal(await markers.count(),1);
      assert.equal(await markers.first().getAttribute('aria-label'),'1 connected sky activation');
      assert.equal(await markers.first().locator('.sky-activation-count').count(),0);
      assert.equal(await row(0).locator('.relphi-connected-sky-mark').count(),0);
      await selectSky('');
      await page.waitForFunction(()=>!document.querySelector('#drawing-board-reading-text .relphi-connected-sky-mark'));
      assert.equal(await page.locator('.card-row-board .relphi-connected-sky-mark').count(),0);
      await selectSky('rainbow-a');
      await markers.first().waitFor();
      await summary.locator('[data-summary-focus="0"]').click();
      await page.locator('.relphi-focus-reader').waitFor();
      assert.equal(await page.locator('.relphi-focus-reader').getAttribute('data-focus-index'),'0');
      assert.deepEqual((await snap()).shortList,ids);
      console.log('PASS summary rainbow: exact shared SVG, matched/unmatched, concealed cards, sky switching, text-only export, Focus navigation '+viewport.width+'px '+url);
    }finally{await page.close();}
  }
}finally{await browser.close();}
