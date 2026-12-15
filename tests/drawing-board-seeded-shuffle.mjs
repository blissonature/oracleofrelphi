import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base=process.env.RELPHI_BASE||'http://127.0.0.1:8765';
const preview=process.env.RELPHI_PREVIEW;
const clone=x=>structuredClone(x);
const rot=(x,k)=>((x<<k)|(x>>>(32-k)))>>>0;
// Independent replay from the recorded initial deck and seed, not the live
// generator's closure or its implementation helpers.
function verify(snapshot){
  const audit=snapshot.rowDrawAudit;
  assert.equal(audit.version,'xoshiro128ss-fy-packet-riffle-v1');
  let rng=audit.seed.slice(),deck=audit.initialDeck.map(cardId=>({cardId,reversed:false}));
  const states=[{rng:clone(rng),deck:clone(deck)}];
  function word(){
    const [a,b,c,d]=rng;
    const t=(b<<9)>>>0;
    rng=[(a^d^b)>>>0,(b^c^a)>>>0,(c^a^t)>>>0,rot(d^b,11)];
    return Math.imul(rot(Math.imul(b,5),7),9)>>>0;
  }
  function integer(max){
    if(max<=1)return 0;
    const cutoff=2**32-(2**32%max);let w;
    do{w=word();}while(w>=cutoff);
    return w%max;
  }
  for(const ev of audit.events){
    if(ev.type==='undo'||ev.type==='redo'){
      const target=states[ev.targetEventCount];assert.ok(target,'valid replay cursor');
      rng=clone(target.rng);deck=clone(target.deck);
    }else if(ev.type==='draw'){
      const available=deck.filter(e=>ev.eligible.includes(e.cardId));
      assert.deepEqual(available.map(e=>e.cardId),ev.eligible);
      const selected=ev.indices.map(i=>available[i]);
      assert.deepEqual(selected.map(e=>e.cardId),ev.ids);
      assert.deepEqual(selected.map(e=>e.reversed&&ev.reversals),ev.orientations);
      if(!ev.repeats)deck=deck.filter(e=>!ev.ids.includes(e.cardId));
    }else if(ev.type==='return-for-configured-repeats'){
      assert.ok(ev.entries.every(e=>!deck.some(x=>x.cardId===e.cardId)));deck.push(...clone(ev.entries));
    }else if(ev.type==='exclude-used')deck=deck.filter(e=>!ev.ids.includes(e.cardId));
    else if(ev.type==='rectify')deck.forEach(e=>e.reversed=false);
    else if(['initial','manual','replacement','configured-replacement'].includes(ev.type)){
      rng[0]=(rng[0]^ev.input)>>>0;
      if(!rng.some(Boolean))rng[0]=1;
      for(let i=0;i<4;i++)word();
      if(ev.fullShuffle)for(let i=deck.length-1;i>0;i--){let j=integer(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
      const n=deck.length,length=n>1?1+integer(n-1):n,offset=integer(n-length+1);
      assert.deepEqual({offset,length},ev.rotation);
      for(let i=offset;i<offset+length;i++)deck[i].reversed=!deck[i].reversed;
      const cut=n<2?n:Math.max(1,Math.min(n-1,Math.round(n/2)+integer(7)-3));
      assert.equal(cut,ev.cut);
      const order=[];let left=0,right=cut;
      while(left<cut||right<n){
        const l=cut-left,r=n-right;
        if(l&&(!r||integer(l+r)<l))order.push(left++);else order.push(right++);
      }
      assert.deepEqual(order,ev.order);
      deck=order.map(i=>deck[i]);
      if(!ev.reversals)deck.forEach(e=>e.reversed=false);
    }else assert.ok(['manual-record','reveal'].includes(ev.type),ev.type);
    states.push({rng:clone(rng),deck:clone(deck)});
  }
  assert.deepEqual(deck,snapshot.rowDrawDeck);
  assert.deepEqual(rng,audit.rng);
}
const browser=await chromium.launch();
try{
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
    const url=preview||base+'/drawing-board.html';
    await page.goto(url);
    const draw=page.locator('#drawRandomRowCard'),shuffle=page.locator('#relphiShuffleDeck');
    await draw.waitFor({state:'visible'});
    const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
    const dialog=page.locator('.relphi-deck-fan-dialog');
    const done=()=>dialog.getByRole('button',{name:'Finish shuffling'});
    const reveal=()=>dialog.getByRole('button',{name:'Deal',exact:true});
    const card=i=>dialog.locator('[data-fan-index="'+i+'"]');
    await draw.click();await done().waitFor({state:'visible'});
    let initial=await snap();
    assert.equal(initial.rowDrawDeck.length,78);assert.equal(initial.rowShuffleCount,1);
    assert.equal(new Set(initial.rowDrawDeck.map(e=>e.cardId)).size,78);
    assert.ok(initial.rowDrawDeck.some(e=>e.reversed)&&initial.rowDrawDeck.some(e=>!e.reversed));
    verify(initial);
    await dialog.getByRole('button',{name:'Shuffle again'}).click();
    await done().waitFor({state:'visible'});
    let shuffled=await snap();assert.equal(shuffled.rowShuffleCount,2);verify(shuffled);
    await done().click();await reveal().waitFor({state:'visible'});
    // Keyboard activation is a real accessible user action. On the compact
    // mobile fan it also avoids targeting an occluded overlap pixel.
    await card(8).press('Enter');await card(3).press('Enter');
    assert.equal(await card(8).getAttribute('aria-pressed'),'true');
    assert.equal(await card(3).getAttribute('aria-pressed'),'true');
    await reveal().click();await dialog.waitFor({state:'detached'});
    let first=await snap();assert.equal(first.shortList.length,2);assert.equal(first.rowShuffleCount,0);
    assert.deepEqual(first.shortList,[shuffled.rowDrawDeck[8].cardId,shuffled.rowDrawDeck[3].cardId]);
    assert.deepEqual(first.rowDrawDeck,shuffled.rowDrawDeck.filter((_,i)=>i!==8&&i!==3));
    assert.deepEqual(first.rowCardFaceDown,[true,true]);
    assert.equal(await page.locator('[data-row-face-down=true]').count(),2);
    assert.equal(await page.locator('#relphiFocusConsult').isDisabled(),true);
    verify(first);
    await page.locator('#undoShortList').click();let undone=await snap();
    assert.equal(undone.shortList.length,0);assert.deepEqual(undone.rowDrawDeck,shuffled.rowDrawDeck);assert.equal(undone.rowShuffleCount,2);verify(undone);
    await page.locator('#redoShortList').click();let redone=await snap();assert.deepEqual(redone.shortList,first.shortList);assert.deepEqual(redone.rowDrawDeck,first.rowDrawDeck);verify(redone);
    await page.locator('[data-row-face-down=true]').first().press('Enter');
    const turned=await snap();assert.deepEqual(turned.rowCardFaceDown,[false,true]);assert.deepEqual(turned.shortList,redone.shortList);assert.deepEqual(turned.rowDrawDeck,redone.rowDrawDeck);verify(turned);
    await draw.click();await reveal().waitFor({state:'visible'});await card(2).press('Enter');await dialog.getByRole('button',{name:'Cancel'}).click();await dialog.waitFor({state:'detached'});assert.deepEqual((await snap()).rowDrawDeck,redone.rowDrawDeck);
    await shuffle.click();await done().waitFor({state:'visible'});
    for(let i=1;i<22;i++){await dialog.getByRole('button',{name:'Shuffle again'}).click();await done().waitFor({state:'visible'});}
    assert.equal((await snap()).rowShuffleCount,22);assert.equal(await dialog.getByRole('button',{name:'Shuffle again'}).isDisabled(),true);
    await done().click();await dialog.waitFor({state:'detached'});assert.equal(await shuffle.isDisabled(),true);
    await draw.click();await reveal().waitFor({state:'visible'});await card(0).press('Enter');await reveal().click();await dialog.waitFor({state:'detached'});
    const after=await snap();assert.equal(after.rowShuffleCount,0);assert.equal(after.shortList.length,3);verify(after);
    await page.locator('#clearShortListCardsOnly').click();await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiFreeRepeats').check();await page.locator('#relphiFreeReversals').uncheck();
    assert.equal(await page.locator('#relphiFanPicker').isDisabled(),true);
    await page.locator('#relphiDrawAnimations').uncheck();
    await page.locator('#relphiConfirmFreeSettings').click();
    await draw.click();await done().waitFor({state:'visible'});await done().click();await dialog.waitFor({state:'detached'});
    let repeat=await snap();assert.equal(repeat.shortList.length,1);assert.equal(repeat.rowDrawDeck.length,78);assert.ok(repeat.rowDrawDeck.every(e=>!e.reversed));assert.equal(repeat.rowDrawAudit.events.at(-1).type,'replacement');verify(repeat);
    const top=repeat.rowDrawDeck[0].cardId;await draw.click();repeat=await snap();assert.equal(repeat.shortList.length,2);assert.equal(repeat.shortList[1],top);assert.equal(repeat.rowShuffleCount,0);assert.equal(await dialog.count(),0);verify(repeat);
    await page.reload();await page.getByRole('button',{name:'Resume Sacred-Reading Mode'}).click();
    assert.deepEqual((await snap()).rowDrawDeck,repeat.rowDrawDeck);assert.deepEqual((await snap()).rowDrawAudit,repeat.rowDrawAudit);
    await page.locator('#clearShortListCardsOnly').click();
    await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiFreeRepeats').uncheck();await page.locator('#relphiFreeReversals').check();
    assert.equal(await page.locator('#relphiFanPicker').isChecked(),true);
    await page.locator('#relphiConfirmFreeSettings').click();
    await draw.click();await done().waitFor({state:'visible'});await done().click();await reveal().waitFor({state:'visible'});
    const point=await dialog.locator('[data-deck-fan]').evaluate(fan=>{const r=fan.getBoundingClientRect();for(let y=r.top+2;y<r.bottom-2;y+=3)for(let x=r.left+2;x<r.right-2;x+=3){const b=document.elementFromPoint(x,y)?.closest('[data-fan-index]');if(b&&!b.disabled)return {x,y,i:Number(b.dataset.fanIndex)};}return null;});
    assert.ok(point,'visible card edge');
    if(viewport.width<700)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    assert.equal(await card(point.i).getAttribute('aria-pressed'),'true');
    for(let i=0;i<78;i++)if(i!==point.i)await card(i).press('Enter');
    assert.equal(await dialog.locator('[aria-pressed=true]').count(),77);await reveal().click();await dialog.waitFor({state:'detached'});
    const capped=await snap();assert.equal(capped.shortList.length,77);assert.equal(capped.rowDrawDeck.length,1);assert.equal(await draw.isDisabled(),true);verify(capped);
    assert.deepEqual(errors,[]);console.log('PASS seeded shuffle and replay '+viewport.width+'px '+url);await page.close();
  }
}finally{await browser.close();}
