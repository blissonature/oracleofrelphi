const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const ref=process.env.PREVIEW_REF;
assert.match(ref||'',/^[0-9a-f]{40}$/i);
const url='https://www.oracleofrelphi.com/drawing-board-preview/tarot.html?ref='+ref+'&board=workflow-v2&standaloneDrawingBoard=1#tarot';
(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
      const page=await browser.newPage({viewport,hasTouch:viewport.width<760});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const snapshot=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      const count=()=>page.locator('#shortListPanel .card-row-board [data-row-card]').count();
      const depths=page.locator('.relphi-recursion-board-depth [data-recursion-depth]');
      const portal=page.locator('.relphi-recursion-board-portal');
      const activeSlots=page.locator('.card-row-board>.card-row-item.is-recursion-level-active');
      await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
      await page.locator('[data-reading-method="templates"]').waitFor({state:'visible',timeout:60000});
      await page.locator('[data-reading-method="templates"]').click();
      const tile=page.locator('[data-template-id="relphi-recursion-13"]');
      assert.equal(await page.locator('[data-template-id="relphi-recursion-22"]').count(),0);
      assert.ok((await tile.innerText()).includes('13 cards'));
      assert.equal(await tile.locator('[data-recursion-preview-level]').count(),4);
      assert.equal(await tile.locator('[data-template-referent]').count(),13);
      await tile.click();
      assert.ok((await page.locator('.relphi-recursion-template-note').innerText()).includes('Level 4'));
      await page.locator('#relphiApplyOptions').click();
      await page.locator('.relphi-recursion-board-depth').waitFor({state:'visible'});
      const initial=await snapshot();
      assert.equal(initial.rowActiveLayout.cardCount,13);
      assert.equal(initial.rowActiveLayout.virtualPositionCount,3);
      assert.equal(initial.rowActiveLayout.positions.length,13);
      assert.deepEqual(initial.rowActiveLayout.positions.map(p=>p.recursionLevel),[1,1,1,2,2,2,3,3,3,4,4,4,4]);
      assert.equal(initial.rowActiveLayout.positions[12].recursionElement,'earth');
      assert.equal(await depths.count(),4);
      assert.equal(await depths.filter({hasText:'4'}).isDisabled(),true);
      assert.equal(await activeSlots.count(),3);
      assert.equal(await portal.isDisabled(),true);
      await page.waitForFunction(()=>Number(document.querySelector('#rowZoom')?.min)>.02);
      const ladder=await page.locator('.relphi-recursion-board-depth').evaluate(n=>({rows:getComputedStyle(n).gridTemplateRows.split(' ').length,w:n.clientWidth,h:n.clientHeight}));
      assert.equal(ladder.rows,4);
      await page.locator('.relphi-board-toast-action').click();
      async function draw(level,element){
        await page.locator('.relphi-attune-reader').waitFor({state:'visible'});
        await page.locator('[data-attune-random]').click();
        const focus=page.locator('.relphi-focus-reader');
        await focus.waitFor({state:'visible'});
        const index=Number(await focus.getAttribute('data-focus-index'));
        const s=await snapshot();
        assert.equal(s.rowActiveLayout.positions[index].recursionLevel,level);
        assert.equal(s.rowActiveLayout.positions[index].recursionElement,element);
        assert.equal(await page.locator('.relphi-recursion-depth [data-recursion-depth]').count(),4);
        assert.equal(await page.locator('.relphi-focus-strip [data-focus-position]').count(),0);
      }
      for(let level=1;level<=4;level++){
        assert.equal(await activeSlots.count(),level===4?4:3);
        assert.equal(await portal.isDisabled(),true);
        for(const [index,element] of ['mem','aleph','shin'].entries()){
          await draw(level,element);
          if(index<2)await page.locator('.relphi-focus-next').click();
        }
        assert.equal(await count(),level*3);
        assert.equal(await portal.isDisabled(),false);
        if(level<4){
          await page.locator('.relphi-focus-next').click();
          await page.locator('[data-recursion-descend]').waitFor({state:'visible'});
          assert.equal(await count(),level*3,'Earth portals do not draw a card');
          await page.locator('[data-recursion-descend]').click();
        }else{
          assert.ok((await portal.innerText()).includes('Draw card 13'));
          await page.locator('.relphi-focus-next').click();
          await draw(4,'earth');
        }
      }
      assert.equal(await count(),13);
      const final=await snapshot();
      assert.equal(new Set(final.shortList).size,13);
      await page.waitForFunction(()=>document.querySelector('.relphi-recursion-complete-mark')?.textContent.includes('13 / 13'));
      assert.equal(await portal.count(),0);
      assert.equal(await page.locator('.relphi-recursion-depth [data-recursion-depth]:not(:disabled)').count(),4);
      await page.locator('.relphi-recursion-depth [data-recursion-depth="1"]').click();
      assert.equal(await activeSlots.count(),3);
      await page.locator('.relphi-recursion-depth [data-recursion-depth="4"]').click();
      assert.equal(await activeSlots.count(),4);
      assert.equal(await count(),13,'Depth navigation must preserve the entire reading');
      assert.deepEqual(errors,[]);
      console.log('Recursive Reading: four depths, 13 cards, 3 virtual portals, terminal Earth and navigation verified at '+viewport.width+'px');
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
