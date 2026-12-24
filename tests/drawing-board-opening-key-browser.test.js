const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {mkdir}=require('node:fs/promises');
const evidence=process.env.RELPHI_OPENING_EVIDENCE;
const ref=process.env.PREVIEW_REF;
assert.match(ref||'',/^[0-9a-f]{40}$/i,'Run against an exact preview commit');
const url=process.env.RELPHI_TEST_URL||'https://www.oracleofrelphi.com/drawing-board-preview/drawing-board.html?ref='+ref+'&standaloneDrawingBoard=1';
const domains=['Yod','Heh','Vav','Heh-final'];

(async()=>{
  const browser=await chromium.launch({headless:true});
  try{
    for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
      const page=await browser.newPage({viewport});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      // Test-only deterministic entropy. Production continues to use crypto.
      await page.addInitScript(()=>Object.defineProperty(Crypto.prototype,'getRandomValues',{configurable:true,value(array){array.fill(0);return array;}}));
      const session=()=>page.evaluate(()=>window.RelphiTarotLedgerBridge.openingKeySession());
      const board=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      const waitPhase=async(phase,operation)=>page.waitForFunction(({phase,operation})=>{const s=window.RelphiTarotLedgerBridge?.openingKeySession?.();return s?.phase===phase&&(operation==null||s.operation===operation);},{phase,operation});
      async function assertNarrativeOnly(){
        const summary=page.locator('#drawing-board-reading-text');
        assert.equal(await summary.isVisible(),false,'Generic Reading Summary must not appear for Opening of the Key');
        assert.equal(await summary.locator('.relphi-reading-text-card').count(),0);
        assert.equal(await page.locator('.card-row-board .or-card-layer').count(),0,'Packet artwork has no individual interpretation layers');
        assert.equal(await page.locator('.card-row-stats').count(),0,'Generic whole-packet statistics do not precede story work');
        assert.equal(await page.locator('#relphiFocusConsult').isVisible(),false,'The ritual Guide owns consultation');
        assert.equal(await page.locator('#crowleyCompletedOperations').isVisible(),false,'Final narrative summary is deferred');
      }
      async function noExposure(){assert.equal((await board()).shortList.length,0,'No face-up cards before explicit reveal');assert.equal(await page.locator('.card-row-board [data-row-card]').count(),0);}
      async function launch(manual=false){
        await page.waitForFunction(()=>!!window.RelphiCrowleyHarmonicBridge);
        await page.locator('[data-reading-method="templates"]').click();
        await page.locator('[data-template-id="crowley-harmonic-divination-12"]').click();
        await page.locator('#relphiApplyOptions').click();
        await page.locator('#crowleyHarmonicGuide').waitFor({state:'visible'});
        await waitPhase('domain',1);
        if(manual){
          if(await page.locator('#crowleyChangeSignificator').isVisible())await page.locator('#crowleyChangeSignificator').click();
          await page.locator('#crowleySignificatorSearch').fill('Ace of Wands');
          await page.locator('[data-crowley-significator="ace_of_wands"]').click();
          await page.waitForFunction(()=>window.RelphiTarotLedgerBridge.openingKeySession()?.significatorId==='ace_of_wands');
        }else if(await page.locator('#crowleyDrawSignificator').isVisible())await page.locator('#crowleyDrawSignificator').click();
        await page.locator('#crowleyDomainStep').waitFor({state:'visible'});
        assert.ok((await session()).significatorId);
        await noExposure();
        const bypass=await page.evaluate(()=>{const l=window.RelphiTarotLedgerBridge,s=l.openingKeySession(),d=l.openingKeyFreshDeck(s.significatorId).deck;return l.showOpeningPacket([s.significatorId,...l.openingKeyRing36(d,s.significatorId).ring],{operation:4,significatorId:s.significatorId,field:'bypass'});});
        assert.equal(bypass,false,'Operation IV cannot be exposed before Operations I–III pass');
        await noExposure();
        assert.equal(await page.locator('#drawRandomRowCard').isVisible(),false);
        assert.equal(await page.locator('#clearShortListCardsOnly').getAttribute('aria-label'),'Conclude the sacred reading');
        assert.equal(await page.locator('#relphiShuffleDeck').isVisible(),false);
      }
      const predictedFirst=()=>page.evaluate(()=>{const l=window.RelphiTarotLedgerBridge,s=l.openingKeySession();return l.openingKeyFirstPackets(l.openingKeyDeck(s.significatorId).deck,39,s.significatorId);});
      async function openFirst(correct=true){
        const prediction=await predictedFirst();
        const selected=correct?prediction.packet:domains.find(id=>id!==prediction.packet);
        await page.locator('[data-crowley-domain="'+selected+'"]').click();await noExposure();
        await page.locator('#crowleyLockDomain').click();await noExposure();
        await page.locator('#crowleyInvoke').click();await noExposure();
        await waitPhase('cut',1);
        assert.equal((await session()).operationDeck.length,78);
        await verifyCutControls(page.locator('#crowleyCutStep'));
        await page.locator('#crowleyMakeCut').click();
        await verifyCutAnimation(1);
        await waitPhase('domain-test',1);await noExposure();
        assert.equal(await page.locator('.crowley-facedown-pile').count(),4);
        const pretest=await session();
        const cutDeck=pretest.operationDeck.slice(39).concat(pretest.operationDeck.slice(0,39));
        const {firstCut,rightCut,leftCut,packets,querentCut}=pretest.operationStackResult;
        const left=cutDeck.slice(0,firstCut),right=cutDeck.slice(firstCut);
        assert.ok(Math.abs(firstCut-39)<=7,'Reader first cut must be half ±7');
        assert.ok(Math.abs(rightCut-Math.floor(right.length/2))<=3,'Reader right cut must be half ±3');
        assert.ok(Math.abs(leftCut-Math.floor(left.length/2))<=3,'Reader left cut must be half ±3');
        assert.equal(firstCut,32,'Deterministic zero entropy selects the lower bounded endpoint');
        assert.equal(rightCut,20);
        assert.equal(leftCut,13);
        assert.equal(querentCut,39);
        assert.deepEqual(packets,[right.slice(rightCut),left.slice(leftCut),right.slice(0,rightCut),left.slice(0,leftCut)],'Reader cuts must move each lifted portion to the far left of all piles');
        assert.equal(new Set(packets.flat()).size,78);
        const fixture=await page.evaluate(()=>window.RelphiTarotLedgerBridge.openingKeyCut(['A1','A2','A3','A4','B1','B2','B3','B4'],4,2,2));
        assert.deepEqual(fixture,[['B3','B4'],['A3','A4'],['B1','B2'],['A1','A2']],'Exact far-left transfer fixture, right to left');
        const x=await page.locator('.crowley-facedown-pile').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().x));
        assert.ok(x.every((v,i)=>i===0||v<x[i-1]),'IHVH packets must display right to left');
        assert.equal(await page.locator('#crowleyRevealPacket').count(),0);
        if(correct){await resume('domain-test',1);await noExposure();}
        await page.locator('#crowleyTestDomain').click();
        await waitPhase(correct?'validated':'failed',1);await noExposure();
        if(correct){
          await page.locator('#crowleyRevealPacket').click();
          await waitPhase('packet',1);
          const s=await session();
          assert.deepEqual(s.activePacket,prediction.packets[prediction.packetIndex]);
          assert.deepEqual((await board()).shortList,s.activePacket);
          assert.equal(s.anchor,s.activePacket.indexOf(s.significatorId));
          await assertNarrativeOnly();
          await page.locator('#crowleyBeginStory').click();
          await waitPhase('reading',1);
        }else{
          assert.equal((await board()).shortList.length,0);
          assert.equal(await page.locator('#crowleyFailureStep').isVisible(),true);
          assert.equal(await page.locator('#crowleyMechanics').isVisible(),false);
        }
      }
      async function readPacket(op){
        await waitPhase('reading',op);
        const s=await session();
        assert.deepEqual((await board()).shortList,s.activePacket);
        assert.equal(s.anchor,s.significatorAnchor);
        await assertNarrativeOnly();
        await page.waitForFunction(()=>Array.from(document.querySelectorAll('.crowley-focus-modes article:not([hidden]) figure img')).every(img=>img.complete&&img.naturalWidth>0&&img.getBoundingClientRect().height>0));
        const geometry=await page.evaluate(()=>{
          const rect=selector=>document.querySelector(selector).getBoundingClientRect();
          const guide=rect('#crowleyHarmonicGuide'),felt=rect('.card-row-workspace'),focus=rect('.crowley-focus-modes article:not([hidden]) .crowley-focus-heading'),cards=rect('.crowley-focus-modes article:not([hidden]) .crowley-story-layout'),art=rect('.crowley-focus-modes article:not([hidden]) .crowley-story-layout img'),actions=rect('#drawing-board-document-actions');
          return {guideTop:guide.top+scrollY,focusTop:focus.top+scrollY,focusBottom:focus.bottom+scrollY,cardsTop:cards.top+scrollY,artTop:art.top+scrollY,artHeight:art.height,guideLeft:guide.left,feltRight:felt.right,feltTop:felt.top,guideBottom:guide.bottom,actionsTop:actions.top,feltBottom:felt.bottom,innerHeight,overflow:document.documentElement.scrollWidth>innerWidth+1};
        });
        assert.ok(geometry.guideTop<geometry.innerHeight&&geometry.focusBottom<geometry.innerHeight&&geometry.cardsTop<geometry.innerHeight,'Guide, Story Focus, and card art begin above the fold: '+JSON.stringify(geometry));
        assert.ok(geometry.artTop+geometry.artHeight*(viewport.width>850?1:.75)<=geometry.innerHeight,'Desktop art fully visible and most mobile art visible above fold: '+JSON.stringify(geometry));
        assert.ok(viewport.width>850?geometry.guideLeft>=geometry.feltRight-2:geometry.feltTop>=geometry.guideBottom-2,'Guide beside felt on desktop and first on mobile');
        assert.ok(geometry.actionsTop>=geometry.feltBottom-2,'Document tools follow the board');
        assert.equal(geometry.overflow,false);
        console.log('PASS narrative-first above-fold layout '+viewport.width+'px operation '+op+' '+JSON.stringify(geometry));
        const expectedCount=await page.evaluate(id=>window.RelphiTarotLedgerBridge.openingKeyCountForCard(id),s.significatorId);
        assert.equal(s.countValue,expectedCount);
        assert.equal(await page.locator('#crowleyMainLinesCorrect').isEnabled(),false);
        assert.ok(await page.locator('.crowley-crafted-focus [data-opening-card-id]').count()>=2);
        const story=page.locator('.crowley-focus-modes .crowley-story-layout');
        const pair=page.locator('.crowley-focus-modes .crowley-pair-layout');
        assert.equal(await story.locator('img').count(),2);
        assert.equal(await pair.locator('img').count(),3);
        assert.equal(await pair.locator('figure').nth(1).getAttribute('data-opening-card-id'),s.significatorId);
        await page.waitForFunction(()=>Array.from(document.querySelectorAll('.crowley-focus-modes article:not([hidden]) figure img')).every(img=>img.complete&&img.naturalWidth>0));
        assert.equal(await page.locator('#crowleyAdvance').count(),1);
        assert.equal(await page.locator('#crowleyRecordPair').count(),1);
        assert.equal(await page.locator('#crowleyReadingReference,#crowleyHarmonicStatus').count(),0);
        assert.equal(await page.locator('.crowley-focus-modes').evaluate(n=>n.scrollWidth>n.clientWidth+1),false);
        assert.equal(await page.locator('.crowley-crafted-focus').getAttribute('data-narrative-stage'),'story');
        if(evidence&&(op===1||op===4)){await mkdir(evidence,{recursive:true});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:evidence+'/'+viewport.width+'-operation-'+op+'-story.png'});}
        assert.equal(await page.locator('#crowleyMainLinesCorrect').isVisible(),false);
        await story.locator('.crowley-aspect-disclosure summary').click();
        assert.equal(await story.locator('.crowley-aspect-disclosure').evaluate(n=>n.open),true);
        await page.locator('.crowley-focus-modes [data-crowley-note="story"]').fill('First observation');
        assert.match(await page.locator('#crowleyAdvance').innerText(),/Next/);
        assert.equal(await page.locator('.crowley-felt-marker[data-crowley-felt-role^="count-"]').count()>0,true);
        assert.equal(await page.locator('.crowley-felt-marker[data-crowley-felt-role^="pair-"]').count(),0);
        await page.locator('#crowleyAdvance').click();
        const progress=(await session()).storySteps.length;
        if(await page.locator('#crowleyStoryPrevious').isEnabled()){
          await page.locator('#crowleyStoryPrevious').click();
          assert.equal((await session()).storySteps.length,progress);
          assert.equal((await session()).storyCursor,0);
          assert.equal(await page.locator('.crowley-focus-modes [data-crowley-note="story"]').inputValue(),'First observation');
          await page.locator('#crowleyAdvance').click();
        }
        for(let i=0;i<=s.activePacket.length+2&&await page.locator('#crowleyAdvance').isVisible();i++)await page.locator('#crowleyAdvance').click();
        assert.equal((await session()).storyNotes[0],'First observation');
        if(s.activePacket.length>=3){
          assert.equal(await page.locator('.crowley-crafted-focus').getAttribute('data-narrative-stage'),'pairs');
          assert.equal(await page.locator('.crowley-felt-marker[data-crowley-felt-role^="count-"]').count(),0);
          assert.equal(await page.locator('.crowley-felt-marker[data-crowley-felt-role^="pair-"]').count(),2);
          await page.locator('.crowley-focus-modes [data-crowley-note="pair"]').fill('Pair observation');
        }
        for(let i=0;i<=s.activePacket.length+2&&await page.locator('#crowleyRecordPair').isVisible();i++)await page.locator('#crowleyRecordPair').click();
        assert.equal(await page.locator('.crowley-crafted-focus').getAttribute('data-narrative-stage'),'review');
        await assertNarrativeOnly();
        assert.equal(await page.locator('.crowley-focus-summary').evaluate(n=>n.open),false,'Review is available without filling the stage');
        assert.ok(await page.locator('.crowley-main-lines').isVisible());
        if(evidence&&op===4){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:evidence+'/'+viewport.width+'-operation-'+op+'-main-lines.png'});}
        assert.equal(await page.locator('.crowley-story-sequence [data-crowley-cycle-return]').count(),1);
        const storyIds=await page.locator('.crowley-story-sequence [data-opening-card-id]').evaluateAll(nodes=>nodes.map(n=>n.dataset.openingCardId));
        assert.equal(new Set(storyIds).size,storyIds.length);
        if(s.activePacket.length>=3){
          assert.equal(await page.locator('.crowley-pair-rail [data-opening-card-id="'+s.significatorId+'"]').count(),1);
          assert.equal((await session()).pairNotes[1],'Pair observation');
        }
        await page.locator('[data-crowley-note="main"]').fill('My central account');
        assert.equal((await session()).mainLines,'My central account');
        const done=await session();
        assert.equal(done.pairSteps.length,Math.floor((s.activePacket.length-1)/2));
        assert.ok(done.storySteps.length>0);
        assert.equal(await page.locator('#crowleyMainLinesCorrect').isEnabled(),false,'Accuracy verdict must be chosen explicitly');
        await page.locator('input[name="crowleyAccuracy"][value="correct"]').check();
        assert.equal(await page.locator('#crowleyMainLinesCorrect').isEnabled(),true);
        await page.locator('#crowleyMainLinesCorrect').click();
        await waitPhase(op===5?'complete':'stage',op===5?5:op+1);
        assert.equal((await session()).completedOperations.at(-1).mainLines,'My central account');
      }
      async function verifyCutAnimation(op){
        const surface=page.locator('.crowley-cut-presentation');
        await surface.waitFor({state:'visible'});
        const before=await session();
        await page.waitForFunction(()=>{const b=document.querySelector('[data-crowley-finish-cut]');return b&&!b.disabled;},null,{timeout:12000});
        assert.deepEqual(await session(),before,'Animation must not change the committed result');
        if(op===1){
          const labels=await surface.locator('svg text').allTextContents();
          assert.deepEqual(labels,before.operationStackResult.packets.slice().reverse().map((p,i)=>['h','V','H','Y'][i]+' · '+p.length));
        }
        await page.locator('[data-crowley-finish-cut]').click();
        await surface.waitFor({state:'detached'});
      }
      async function verifyCutControls(scope){
        const range=scope.locator('[data-crowley-cut-range]'),number=scope.locator('[data-crowley-cut-number]');
        assert.equal(await range.getAttribute('type'),'range');
        assert.equal(await range.getAttribute('min'),'1');
        assert.equal(await range.getAttribute('max'),'77');
        await range.fill('23');
        assert.equal(await number.inputValue(),'23');
        assert.equal((await session()).cutPosition,23);
        await number.fill('61');
        await number.blur();
        assert.equal(await range.inputValue(),'61');
        assert.equal((await session()).cutPosition,61);
        await range.fill('39');
        assert.equal(await number.inputValue(),'39');
        assert.equal((await session()).cutPosition,39);
      }
      async function dealStack(op,miss,secondMiss=false){
        const expected=await page.evaluate(op=>{const l=window.RelphiTarotLedgerBridge,s=l.openingKeySession(),d=l.openingKeyFreshDeck(s.significatorId).deck;return l.openingKeyDealStacks(l.openingKeyQuerentCut(d,39),op===5?10:12,s.significatorId);},op);
        const count=op===5?10:12;
        await page.locator('[data-crowley-expected-stack]').selectOption(String(miss?(expected.stackIndex+1)%count:expected.stackIndex));
        await page.locator('[data-crowley-fresh-deck]').click();
        assert.equal(await page.locator('[data-crowley-expected-stack]').isEnabled(),false);
        await verifyCutControls(page.locator('.crowley-stage-cut'));
        await page.locator('[data-crowley-deal-stacks]').click();await verifyCutAnimation(op);await noExposure();
        assert.equal(await page.locator('.crowley-facedown-pile').count(),count);
        await page.locator('[data-crowley-test-first]').click();await noExposure();
        if(miss&&op!==5){
          await page.locator('[data-crowley-second-stack]').selectOption(String(secondMiss?(expected.stackIndex+2)%count:expected.stackIndex));
          await page.locator('[data-crowley-test-second]').click();await noExposure();
          if(secondMiss){await waitPhase('failed',op);assert.equal(await page.locator('#crowleyRevealPacket').count(),0);return;}
        }
        if(miss&&op===5)await page.locator('[data-crowley-use-actual]').click();
        await waitPhase('validated',op);await noExposure();
        await page.locator('#crowleyRevealPacket').click();
        await waitPhase('reading',op);
        const s=await session();
        assert.deepEqual(s.activePacket,expected.stacks[expected.stackIndex]);
        assert.equal(s.fieldIndex,expected.stackIndex);
      }
      async function resume(expectedPhase,op){
        const before=await session();
        await page.waitForFunction(({expectedPhase,op})=>{const stored=JSON.parse(localStorage.getItem('relphiDrawingBoardSessionV1')||'null');const s=stored?.rowActiveLayout?.openingKeySession;return s?.phase===expectedPhase&&s.operation===op;},{expectedPhase,op},{timeout:10000});
        console.log('Saved '+expectedPhase+' operation '+op+' before reload');
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>!!window.RelphiCrowleyHarmonicBridge);
        const gate=page.locator('[data-sacred-reading-resume]');
        try{await gate.waitFor({state:'visible',timeout:10000});}catch(error){
          console.log('Resume diagnostics',await page.evaluate(()=>({readyState:document.readyState,method:window.RelphiDrawingBoardOptionsBridge?.readingMethod?.(),saved:!!localStorage.getItem('relphiDrawingBoardSessionV1'),savedPhase:JSON.parse(localStorage.getItem('relphiDrawingBoardSessionV1')||'null')?.rowActiveLayout?.openingKeySession?.phase,session:window.RelphiTarotLedgerBridge?.openingKeySession?.()?.phase,canDraw:window.RelphiDrawingBoardFlow?.canDraw?.(),panelHidden:document.getElementById('shortListPanel')?.hidden,trigger:document.getElementById('relphiOpenDrawingBoardCurrent')?.getAttribute('aria-expanded'),gate:!!document.querySelector('[data-sacred-reading-resume]'),guide:!!document.getElementById('crowleyHarmonicGuide')})),errors);
          throw error;
        }
        await gate.click();
        await page.locator('#crowleyHarmonicGuide').waitFor({state:'visible'});
        await waitPhase(expectedPhase,op);
        assert.deepEqual(await session(),before,'Reload must retain the exact ritual state, including locked deck and operation');
      }

      await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
      await page.locator('[data-reading-method="templates"]').waitFor({state:'visible',timeout:60000});
      await launch(true);
      const counts=await page.evaluate(()=>{const l=window.RelphiTarotLedgerBridge,s=l.openingKeySession(),d=l.openingKeyDeck(s.significatorId).deck;return d.map(id=>l.openingKeyCountForCard(id));});
      assert.equal(counts.length,78);assert.ok(counts.every(Number.isFinite),'Every card has a prescribed count');
      await openFirst();
      await readPacket(1);
      console.log('Operation I verified at '+viewport.width+'px');
      await dealStack(2,true);
      await readPacket(2);
      console.log('Operation II verified at '+viewport.width+'px');
      await dealStack(3,false);
      await readPacket(3);
      console.log('Operation III verified at '+viewport.width+'px');
      await page.locator('[data-crowley-fresh-deck]').click();
      await verifyCutControls(page.locator('.crowley-stage-cut'));
      await page.locator('[data-crowley-build-ring]').click();
      await verifyCutAnimation(4);
      await waitPhase('validated',4);await noExposure();
      await page.locator('#crowleyRevealPacket').click();
      await waitPhase('reading',4);
      const ring=await session(),geometry=await board();
      assert.equal(ring.activePacket.length,37);
      assert.equal(ring.activePacket[0],ring.significatorId);
      assert.equal(new Set(ring.activePacket).size,37);
      const center=geometry.rowEnvelopeLayout[0];
      for(let i=1;i<37;i++){const p=geometry.rowEnvelopeLayout[i];assert.ok(Math.abs(Math.hypot(p.x-center.x,p.y-center.y)-2200)<.01);}
      assert.equal(await page.locator('.card-row-board > .card-row-item').count(),37);
      await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().rowZoom<1);
      const rects=await page.locator('.card-row-board > .card-row-item').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};}));
      const radius=Math.hypot(rects[1].x-rects[0].x,rects[1].y-rects[0].y);
      assert.ok(radius>10);
      const ringErrors=rects.slice(1).map(p=>Math.abs(Math.hypot(p.x-rects[0].x,p.y-rects[0].y)-radius));
      assert.ok(Math.max(...ringErrors)<2,'Actual rendered cards must form a ring: '+JSON.stringify({radius,maxError:Math.max(...ringErrors),center:rects[0],rects}));
      const layout=await page.evaluate(()=>{
        const felt=document.querySelector('.card-row-workspace').getBoundingClientRect();
        const guide=document.querySelector('#crowleyHarmonicGuide').getBoundingClientRect();
        const cards=[...document.querySelectorAll('.card-row-board > .card-row-item')].map(n=>n.getBoundingClientRect());
        return {fitted:cards.every(r=>r.left>=felt.left-2&&r.right<=felt.right+2&&r.top>=felt.top-2&&r.bottom<=felt.bottom+2),beside:guide.left>=felt.right-2,above:felt.top>=guide.bottom-2};
      });
      assert.ok(layout.fitted,'All 37 cards fit within the felt');
      assert.ok(viewport.width>850?layout.beside:layout.above,'Readable consultation must not occlude any of the ring');
      await readPacket(4);
      console.log('Operation IV verified at '+viewport.width+'px');
      await dealStack(5,true);
      await readPacket(5);
      const complete=await session();
      assert.equal(complete.completedOperations.length,5);
      assert.equal(await page.locator('#crowleyCompletedOperations').isVisible(),true);
      assert.equal(await page.locator('#crowleyCompletedOperations .crowley-completed-main-lines').count(),5);
      assert.equal(await page.locator('#crowleyCompletedOperations .crowley-completed-main-lines>p').allTextContents().then(x=>x.every(v=>v==='My central account')),true);
      assert.equal(await page.locator('#drawing-board-reading-text').isVisible(),false);
      assert.equal(await page.locator('.card-row-board .or-card-layer').count(),0);
      if(evidence){await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:evidence+'/'+viewport.width+'-completed-summary.png',fullPage:true});}
      console.log('All five operations verified at '+viewport.width+'px');
      assert.equal(await page.locator('#crowleyMechanics').isVisible(),false);
      await page.locator('#relphiConcludeReading').click();
      await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.readingMethod()==='');
      await launch();
      await openFirst(false);
      const abandoned=await session();
      await page.locator('#crowleyTryAgain').click();
      await waitPhase('invocation',1);
      const retry=await session();
      assert.equal(retry.significatorId,abandoned.significatorId);
      assert.equal(retry.expectedDomain,abandoned.expectedDomain);
      assert.equal(retry.domainLocked,true);
      assert.equal(retry.operationDeck,null);
      assert.equal(retry.operationStackResult,null);
      assert.equal(retry.revealedDomain,'');
      assert.equal(retry.attemptFailed,false);
      assert.deepEqual(retry.completedOperations,[]);
      await noExposure();
      assert.equal(await page.locator('#crowleyInvocationStep').isVisible(),true);
      assert.equal(await page.locator('#crowleyCutStep').isVisible(),false);
      await resume('invocation',1);
      await page.locator('#crowleyInvoke').click();
      await waitPhase('cut',1);
      await page.locator('#crowleyMakeCut').click();
      await verifyCutAnimation(1);
      await waitPhase('domain-test',1);
      await page.locator('#crowleyTestDomain').click();
      await waitPhase('failed',1);
      await page.locator('#relphiConcludeReading').click();
      assert.equal(await page.evaluate(()=>localStorage.getItem('relphiOpeningKeySignificatorV1')),null);
      await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.readingMethod()==='');
      await launch();
      await openFirst();
      await resume('reading',1);
      await readPacket(1);
      await dealStack(2,true,true);
      await page.locator('#relphiConcludeReading').click();
      await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.readingMethod()==='');
      assert.ok(!errors.some(error=>/crowley|openingKey|fitCardRowToViewport|Cannot read properties of null/i.test(error)),errors.join('\n'));
      console.log('Opening of the Key: manual Significator, explicit tests, no premature exposure, all five operations, resume, ring, and first/cognate failure verified at '+viewport.width+'px');
      await page.close();
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
