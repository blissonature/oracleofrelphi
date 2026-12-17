import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/drawing-board.html';
const method=process.env.RELPHI_TEST_METHOD||'free';
const browser=await chromium.launch();
try{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const mobile=viewport.width<700;
    const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
    page.setDefaultTimeout(30000);
    try{
      await page.goto(url,{waitUntil:'domcontentloaded'});
      await page.locator('.relphi-board-commandbar').waitFor();
      assert.equal(await page.locator('body.relphi-dedicated-board').count(),1);
      const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      const click=locator=>mobile?locator.tap():locator.click();
      const count=6;
      if(method==='bespoke'){
        await click(page.locator('[data-reading-method="bespoke"]'));
        for(let i=0;i<count;i++){
          if(i)await click(page.locator('#relphiAddPosition'));
          await page.locator('[data-position-label="'+i+'"]').fill('Question '+(i+1));
        }
        await click(page.locator('#relphiApplyOptions'));
        await click(page.locator('.relphi-board-toast-action'));
        await click(page.locator('.relphi-attune-reader').getByRole('button',{name:'Draw Card'}));
      }else await click(page.locator('#drawRandomRowCard'));
      await click(page.locator('[data-prepare="use"]'));
      const fan=page.locator('.relphi-deck-fan-dialog');
      await fan.waitFor();
      for(let i=0;i<count;i++)await fan.locator('[data-fan-index="'+i+'"]').press('Enter');
      await click(fan.getByRole('button',{name:'Deal',exact:true}));
      await fan.waitFor({state:'detached'});
      const dealt=await snap();
      assert.equal(dealt.shortList.length,count);
      assert.deepEqual(dealt.rowCardFaceDown,Array(count).fill(true));
      const boardCard=i=>page.locator('.card-row-item[data-row-index="'+i+'"] [data-row-card]');
      await click(boardCard(0));
      await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().rowCardFaceDown[0]===false);
      await click(page.locator('#relphiFocusConsult'));
      const reader=page.locator('.relphi-focus-reader');
      await reader.waitFor();
      await page.evaluate(()=>{window.__focusReaderFixture=document.querySelector('.relphi-focus-reader');});
      const next=reader.locator('.relphi-focus-next'),prev=reader.locator('.relphi-focus-prev');
      const thumb=i=>reader.locator('[data-focus-position="'+i+'"]');
      const assertState=async(index,revealed)=>{
        await page.waitForFunction(i=>Number(document.querySelector('.relphi-focus-reader')?.dataset.focusIndex)===i,index);
        assert.equal(await page.evaluate(()=>document.querySelector('.relphi-focus-reader')===window.__focusReaderFixture),true,'Keep the original Focus dialog mounted');
        const state=await snap();
        assert.deepEqual(state.rowCardFaceDown,Array.from({length:count},(_,i)=>!revealed.includes(i)));
        assert.deepEqual(state.shortList,dealt.shortList,'Never replace or draw another card');
        assert.deepEqual(state.rowDrawDeck,dealt.rowDrawDeck,'Turning must not consume deck entries');
        assert.deepEqual(state.rowCardReversals,dealt.rowCardReversals,'Preserve orientation');
        assert.deepEqual(state.rowDrawAudit.events.filter(e=>e.type==='reveal').map(e=>e.index),revealed,'One audit event per explicit reveal');
        assert.equal(await reader.locator('.relphi-focus-strip .is-current').getAttribute('data-focus-position'),String(index));
        if(method==='bespoke')assert.equal(await reader.locator('.relphi-focus-position').textContent(),'Question '+(index+1));
        const face=await boardCard(index).locator('img.or-card-art').evaluate(img=>img.dataset.relphiFullSrc||img.currentSrc||img.src);
        const focused=await reader.locator('.relphi-focus-art-frame img').getAttribute('src');
        assert.equal(new URL(focused,url).href,new URL(face,url).href,'Focus art matches the card turned on the board');
      };
      await assertState(0,[0]);
      if(!mobile)await page.emulateMedia({reducedMotion:'no-preference'});
      await click(next);await assertState(1,[0,1]);
      await click(prev);await assertState(0,[0,1]);
      await click(next);await assertState(1,[0,1]);
      await page.keyboard.press('ArrowRight');await assertState(2,[0,1,2]);
      await click(thumb(4));await assertState(4,[0,1,2,4]);
      if(!mobile){
        const a=await thumb(4).boundingBox(),b=await thumb(2).boundingBox();
        await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
        await page.mouse.down();
        await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:16});
        await page.mouse.up();
        await assertState(2,[0,1,2,4]);
        await page.waitForTimeout(300);
      }
      await click(thumb(3));await assertState(3,[0,1,2,4,3]);
      await click(reader.locator('.relphi-focus-close'));
      await reader.waitFor({state:'detached'});
      assert.deepEqual((await snap()).rowCardFaceDown,[false,false,false,false,false,true]);
      assert.equal(await boardCard(5).getAttribute('data-row-face-down'),'true');
      console.log('PASS '+method+' Focus sequential reveal, original dialog, prior/next, keyboard, filmstrip, audit and deck invariants '+viewport.width+'px '+url);
    }finally{await page.close();}
  }
}finally{await browser.close();}
