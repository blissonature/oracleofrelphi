import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/drawing-board.html';
const browser=await chromium.launch();
try{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const mobile=viewport.width<700;
    const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference'});
    page.setDefaultTimeout(35000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const tap=loc=>mobile?loc.tap():loc.click();
    const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
    const dock=page.locator('.relphi-deck-control'),top=page.locator('#drawRandomRowCard'),left=page.locator('#relphiFanDeck'),bottom=page.locator('#relphiShuffleDeck');
    const stage=page.locator('[data-deck-stage]'),flights=page.locator('.relphi-deal-flight');
    const card=i=>page.locator('.card-row-item[data-row-index="'+i+'"] [data-row-card]');
    const ready=async()=>{await dock.waitFor();await page.waitForFunction(()=>!document.querySelector('#drawRandomRowCard').disabled);};
    const noOverlap=(a,b)=>a.x+a.width<=b.x+2||b.x+b.width<=a.x+2||a.y+a.height<=b.y+2||b.y+b.height<=a.y+2;
    const assertFitted=async()=>{
      const b=await stage.boundingBox(),w=await page.locator('.card-row-workspace').boundingBox();
      assert.ok(b.x>=w.x-1&&b.y>=w.y-1&&b.x+b.width<=w.x+w.width+1&&b.y+b.height<=w.y+w.height+1,'Stage stays inside felt');
      const faces=page.locator('.card-row-board .card-row-card-wrap,.card-row-board .card-row-drop-card');
      for(const face of await faces.all()){
        const r=await face.boundingBox();
        if(r)assert.ok(noOverlap(r,b),'Fitted spread must not be covered by deck stage: '+JSON.stringify({r,b}));
      }
    };
    try{
      await page.goto(url,{waitUntil:'domcontentloaded'});await ready();
      assert.equal(await page.locator('#drawRandomRowCard').count(),1);
      assert.equal(await page.locator('#relphiShuffleDeck').count(),1);
      assert.equal(await dock.locator('button').count(),3);
      assert.equal(await top.getAttribute('aria-label'),'Draw the top card');
      const boxes=await Promise.all([left,top,bottom].map(b=>b.boundingBox()));
      assert.ok(boxes.every(b=>b.width>=43&&b.height>=43),'All three surfaces remain touch-sized');
      assert.ok(boxes[0].x+boxes[0].width<=boxes[1].x+1);
      assert.ok(boxes[1].y+boxes[1].height<=boxes[2].y+1);
      const back=await page.evaluate(()=>new URL(window.RelphiDrawingBoardOptionsBridge.cardBackPath(),document.baseURI).href);
      assert.equal(await top.locator('img').evaluate(e=>e.src),back);
      // Drawing from the face on a fresh deck preserves the initial order.
      await tap(top);const attune=page.getByRole('dialog',{name:'Attune',exact:true});await attune.waitFor();
      assert.equal((await snap()).shortList.length,0,'Attune precedes dealing');
      await tap(attune.getByRole('button',{name:'Cancel',exact:true}));await attune.waitFor({state:'detached'});await ready();
      assert.equal((await snap()).shortList.length,0,'Cancel preserves deck');
      await tap(top);await attune.locator('textarea').fill('What needs attention?');await tap(attune.getByRole('button',{name:'Draw card',exact:true}));await flights.waitFor();await page.waitForFunction(()=>document.querySelectorAll('.relphi-deal-flight').length===1);
      assert.equal(await flights.first().evaluate(e=>e.src),back);
      await flights.waitFor({state:'detached'});await ready();
      const first=await snap();assert.equal(first.shortList.length,1);
      assert.equal(first.shortList[0],first.rowDrawAudit.initialDeck[0]);
      assert.equal(first.shortListPositionLabels[0],'What needs attention?');
      assert.equal(first.rowCardFaceDown[0],true);
      assert.equal(first.rowDrawAudit.events.at(-1).selectionMethod,'top');
      assert.equal(await stage.count(),0);
      assert.equal(await card(0).getAttribute('data-row-face-down'),'true');
      // Bottom edge riffles the actual remaining deck while the board stays visible.
      await tap(bottom);const shuffleCanvas=page.locator('[data-shuffle-on-felt]');await shuffleCanvas.waitFor();
      assert.equal(await stage.count(),0,'Shuffle never opens a separate picker');
      await shuffleCanvas.waitFor({state:'detached'});await ready();
      const shuffled=await snap();
      assert.equal(shuffled.shortList[0],first.shortList[0]);
      assert.equal(shuffled.rowShuffleCount,1);
      assert.equal(shuffled.rowDrawDeck.length,first.rowDrawDeck.length);
      assert.equal(await dock.isVisible(),true,'Automatic return to the three-zone deck');
      // Left edge opens an explicit fan; cancellation never consumes a card.
      await tap(left);await stage.waitFor();
      assert.equal(await stage.getAttribute('data-deck-stage'),'fan');
      await page.waitForFunction(()=>{const b=document.querySelector('[data-fan-index="0"]');return b&&!b.disabled;});
      await assertFitted();
      await tap(stage.getByRole('button',{name:'Cancel'}));await stage.waitFor({state:'detached'});await ready();
      assert.deepEqual((await snap()).rowDrawDeck,shuffled.rowDrawDeck);
      // Nonmonotonic pick order is the dealing order, but flights begin together.
      await tap(left);await stage.waitFor();
      const picks=[5,1,9];
      for(const i of picks){const b=stage.locator('[data-fan-index="'+i+'"]');await b.waitFor();await page.waitForFunction(i=>!document.querySelector('[data-fan-index="'+i+'"]').disabled,i);await b.press('Enter');}
      const beforeDeal=await snap();
      await tap(stage.getByRole('button',{name:'Deal',exact:true}));
      await page.waitForFunction(()=>document.querySelectorAll('.relphi-deal-flight').length===3);
      const simult=await page.evaluate(()=>[...document.querySelectorAll('.relphi-deal-flight')].map(n=>({src:n.src,a:n.getAnimations()[0]?.startTime,d:n.getAnimations()[0]?.effect.getTiming().delay})));
      assert.ok(simult.every(f=>f.src===back&&f.d===0),'Each simultaneous flight uses the concealed back and no stagger');
      const starts=simult.map(f=>f.a).filter(Number.isFinite);
      if(starts.length===3)assert.ok(Math.max(...starts)-Math.min(...starts)<=34);
      await stage.waitFor({state:'detached'});await ready();
      const after=await snap();
      assert.deepEqual(after.shortList,[first.shortList[0],...picks.map(i=>beforeDeal.rowDrawDeck[i].cardId)]);
      assert.deepEqual(after.rowCardFaceDown,[true,true,true,true]);
      assert.equal(await flights.count(),0);
      assert.equal(await page.locator('[data-row-face-down="true"]').count(),4);
      console.log('PASS physical deck surfaces, exact top, shuffle, fan cancellation, simultaneous ordered concealed deal '+viewport.width+'px');
      // The original 2D layout remains the authority for explicit placeholders.
      await page.evaluate(()=>localStorage.removeItem('relphiDrawingBoardDrawUI'));
    }finally{await page.close();}
    const p=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
    p.setDefaultTimeout(30000);
    try{
      await p.goto(url,{waitUntil:'domcontentloaded'});
      const act=loc=>mobile?loc.tap():loc.click();
      await p.locator('.relphi-deck-control').waitFor();
      await act(p.locator('[data-reading-method="bespoke"]'));
      for(let i=0;i<4;i++){
        if(i)await act(p.locator('#relphiAddPosition'));
        await p.locator('[data-position-label="'+i+'"]').fill('Question '+(i+1));
      }
      await act(p.locator('#relphiApplyOptions'));
      const slot=p.locator('.card-row-item[data-row-index="2"] .card-row-drop-card');
      await slot.waitFor();await act(slot);await act(p.locator('[data-attune-random]'));
      await p.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().shortList.length===1);
      let s=await p.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      assert.equal(s.shortListPositionLabels[0],'Question 3','Direct draw respects the selected physical placeholder');
      assert.equal(s.shortList[0],s.rowDrawAudit.initialDeck[0]);assert.equal(s.rowCardFaceDown[0],true);
      assert.equal(await p.locator('.relphi-deal-flight').count(),0,'Reduced motion has no travel animation');
      const top=p.locator('#drawRandomRowCard');
      await p.waitForFunction(()=>!document.querySelector('#drawRandomRowCard').disabled);
      await act(top);await act(p.locator('[data-attune-random]'));
      await p.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().shortList.length===2);
      s=await p.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      assert.equal(s.shortListPositionLabels[1],'Question 1','Top takes the next logical empty position');
      assert.deepEqual(s.rowCardFaceDown,[true,true]);
      console.log('PASS direct placeholder, next logical placeholder, reduced motion '+viewport.width+'px');
    }finally{await p.close();}
    assert.deepEqual(errors,[]);
  }
}finally{await browser.close();}
