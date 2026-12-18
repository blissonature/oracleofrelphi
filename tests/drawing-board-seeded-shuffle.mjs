import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import { chromium } from 'playwright';

const base=process.env.RELPHI_BASE||'http://127.0.0.1:8765';
const preview=process.env.RELPHI_PREVIEW;
const motionOnly=process.env.RELPHI_SHUFFLE_MOTION_ONLY==='1';
const evidenceDir=process.env.RELPHI_SHUFFLE_EVIDENCE_DIR;
const clone=x=>structuredClone(x);
const rot=(x,k)=>((x<<k)|(x>>>(32-k)))>>>0;
// Independent replay from the recorded initial deck and seed, not the live
// generator's closure or its implementation helpers.
function verify(snapshot){
  const audit=snapshot.rowDrawAudit;
  assert.ok(['xoshiro128ss-physical-riffle-v2','xoshiro128ss-fy-packet-riffle-v1'].includes(audit.version));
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
    }else if(ev.type==='return-replacement'){
      deck=deck.filter(e=>!ev.entries.some(x=>x.cardId===e.cardId));deck.push(...clone(ev.entries));
    }else if(ev.type==='gather'){
      assert.ok(ev.entries.every(e=>!deck.some(x=>x.cardId===e.cardId)));deck.splice(ev.index,0,...clone(ev.entries));
    }else if(ev.type==='surrender')deck=ev.ids.map(cardId=>({cardId,reversed:false}));
    else if(ev.type==='exclude-used')deck=deck.filter(e=>!ev.ids.includes(e.cardId));
    else if(ev.type==='rectify')deck.forEach(e=>e.reversed=false);
    else if(['initial','manual','replacement','configured-replacement'].includes(ev.type)){
      rng[0]=(rng[0]^ev.input)>>>0;
      if(!rng.some(Boolean))rng[0]=1;
      for(let i=0;i<4;i++)word();
      const n=deck.length;let cut,offset,length;
      if(ev.algorithm==='xoshiro128ss-physical-riffle-v2'){
        assert.equal(ev.fullShuffle,undefined);
        cut=n<2?n:Math.max(1,Math.min(n-1,Math.round(n/2)+integer(7)-3));
        const right=n>1&&integer(2)===1;offset=right?cut:0;length=ev.reversals?(right?n-cut:cut):0;
      }else{
        if(ev.fullShuffle)for(let i=deck.length-1;i>0;i--){let j=integer(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}
        length=n>1?1+integer(n-1):n;offset=integer(n-length+1);
        cut=n<2?n:Math.max(1,Math.min(n-1,Math.round(n/2)+integer(7)-3));
      }
      assert.deepEqual({offset,length},ev.rotation);
      for(let i=offset;i<offset+length;i++)deck[i].reversed=!deck[i].reversed;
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
  // Full-motion acceptance uses the actual dedicated Drawing Board and
  // observes every phase of its single canvas timeline at desktop/mobile.
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'no-preference'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000);
    try{
      await page.goto(preview||base+'/drawing-board.html');
      const shuffle=page.locator('#relphiShuffleDeck'),dialog=page.locator('.relphi-deck-fan-dialog');
      await shuffle.waitFor();
      assert.equal(await page.locator('body.relphi-dedicated-board').count(),1);
      const settings=page.locator('#relphiBoardSettingsButton'),backChoice=page.getByLabel('Card Back',{exact:true});
      await settings.click();await backChoice.waitFor();
      assert.equal(await backChoice.inputValue(),'classic');
      const design=await backChoice.evaluate(el=>{
        const css=getComputedStyle(el),rect=el.getBoundingClientRect();
        return {canonical:el.classList.contains('relphi-select')&&el.closest('label').classList.contains('relphi-field'),radius:parseFloat(css.borderTopLeftRadius),height:rect.height,width:rect.width};
      });
      assert.ok(design.canonical&&design.radius>=6&&design.height>=32&&design.width>=100,'Card Back uses the responsive Relphi select');
      await backChoice.selectOption('emblem');
      await page.locator('#relphiCancelFreeSettings').click();
      await settings.click();assert.equal(await backChoice.inputValue(),'classic');
      await backChoice.selectOption('emblem');
      await page.locator('#relphiConfirmFreeSettings').click();
      await page.reload();await shuffle.waitFor();
      await settings.click();assert.equal(await backChoice.inputValue(),'emblem');
      await page.locator('#relphiCancelFreeSettings').click();
      // Arm the observer before the user action so hosted asset-loading and
      // locator polling cannot skip the acceleration portion of the split.
      await page.evaluate(({saveFrames})=>{
        window.__relphiShuffleObservation=new Promise(resolve=>{
          let canvas=null,details=null;
          const frames=[],images={};
          const tick=timestamp=>{
            if(!canvas){
              canvas=document.querySelector('[data-flexible-shuffle]');
              if(!canvas){requestAnimationFrame(tick);return;}
              const fan=canvas.parentElement,cards=[...fan.querySelectorAll('[data-fan-index]')];
              const back=new URL(window.RelphiDrawingBoardOptionsBridge.cardBackPath(),document.baseURI).href;
              details={count:cards.length,concealed:cards.every(card=>card.disabled&&getComputedStyle(card).visibility==='hidden'&&card.querySelector('img').src===back),blocked:fan.parentElement.querySelector('[data-fan-cancel]').disabled};
            }
            if(!canvas.isConnected){resolve({...details,frames,images});return;}
            const f={timestamp,phase:canvas.dataset.shufflePhase,bend:Number(canvas.dataset.shuffleBend),roll:Number(canvas.dataset.shuffleRoll),left:Number(canvas.dataset.leftPacketRoll),right:Number(canvas.dataset.rightPacketRoll),elapsed:Number(canvas.dataset.shuffleTime),spread:Number(canvas.dataset.shuffleSpread),minOverlap:Number(canvas.dataset.shuffleMinOverlap),maxOverlap:Number(canvas.dataset.shuffleMaxOverlap),pitch:Number(canvas.dataset.shufflePitch),contact:Number(canvas.dataset.shuffleContact)};
            frames.push(f);
            if(saveFrames){
              // Capture actual rendered canvas frames, not a synthetic model.
              const names=[];
              if(f.phase==='riffle'&&f.minOverlap>=.09&&f.maxOverlap>=.48&&!images.riffle)names.push('riffle');
              if(f.phase==='bridge'&&f.bend>.86&&!images.bridge)names.push('bridge');
              if(f.phase==='settle'&&Math.abs(f.roll)<5&&!images.loose)names.push('loose');
              if(f.phase==='tap'&&f.pitch<.24&&f.spread<.001&&!images.tap)names.push('tap');
              if(f.phase==='set-down'&&f.pitch>.96&&!images.rest)names.push('rest');
              for(const name of names)images[name]=canvas.toDataURL('image/png');
            }
            requestAnimationFrame(tick);
          };requestAnimationFrame(tick);
        });
      },{saveFrames:!!evidenceDir});
      await shuffle.click();
      const canvas=dialog.locator('[data-flexible-shuffle]');
      const speed=dialog.getByRole('slider',{name:'Shuffle speed'});
      await speed.waitFor();assert.equal(await speed.inputValue(),'2');
      await canvas.waitFor();
      const observation=await page.evaluate(()=>Promise.race([window.__relphiShuffleObservation,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Timed out observing the complete shuffle canvas timeline')),25000))]));
      assert.equal(observation.count,78);assert.equal(observation.concealed,true);assert.equal(observation.blocked,true);
      const frames=observation.frames;
      const timed=frames.filter(f=>Number.isFinite(f.elapsed));
      const measuredRate=(timed.at(-1).elapsed-timed[0].elapsed)/(timed.at(-1).timestamp-timed[0].timestamp);
      assert.ok(Math.abs(measuredRate-2)<.15,'Default animation clock runs at twice the original speed: '+measuredRate);
      assert.deepEqual([...new Set(frames.map(f=>f.phase))],['split','riffle','bridge','cascade','settle','tap','set-down']);
      const splitting=frames.filter(f=>f.phase==='split');
      const direction=Math.sign(splitting.at(-1).roll);
      assert.ok(splitting.some(f=>Math.abs(f.roll)>20&&Math.abs(f.roll)<70),'Packet turns while moving apart');
      assert.ok(splitting.every((f,i)=>!i||direction*(f.roll-splitting[i-1].roll)>=-.1),'One uninterrupted quarter-turn establishes orientation');
      assert.ok(Math.abs(splitting.at(-1).roll)>75,'Split ends lengthwise before the riffle');
      assert.ok(splitting.some(f=>f.left<-20&&f.right>20),'Both packets turn outward while separating');
      assert.ok(splitting.at(-1).left<-75&&splitting.at(-1).right>75,'Opposed quarter-turns end lengthwise');
      const riffle=frames.filter(f=>f.phase==='riffle'),bridge=frames.filter(f=>f.phase==='bridge'),cascade=frames.filter(f=>f.phase==='cascade'),settle=frames.filter(f=>f.phase==='settle'),tap=frames.filter(f=>f.phase==='tap'),setDown=frames.filter(f=>f.phase==='set-down');
      assert.ok(riffle.some(f=>f.bend>.15&&f.bend<.8),'Riffle must flex before releasing');
      assert.ok(riffle.every(f=>Math.abs(Math.abs(f.roll)-90)<.1),'Riffle remains lengthwise, from left to right');
      assert.ok(bridge.some(f=>f.bend>.85),'Bridge reaches a pronounced arch');
      assert.ok(cascade.some(f=>f.bend>.1&&f.bend<.7),'Arch progressively releases');
      assert.ok(settle.some(f=>Math.abs(f.roll)>25&&Math.abs(f.roll)<65),'Final turn has intermediate frames');
      assert.ok(Math.abs(settle.at(-1).roll)<10,'Deck turns upright before the table tap');
      const endRiffle=riffle.at(-1);
      assert.ok(endRiffle.minOverlap>=.08&&endRiffle.minOverlap<=.13,'Smallest insertion is about a tenth of a card: '+endRiffle.minOverlap);
      assert.ok(endRiffle.maxOverlap>=.47&&endRiffle.maxOverlap<=.501,'Largest insertion is no more than half a card: '+endRiffle.maxOverlap);
      assert.ok(endRiffle.maxOverlap-endRiffle.minOverlap>.34,'Visible layers have variable insertion rather than a single overlap');
      const loose=cascade.at(-1).spread;
      assert.ok(loose>.15&&loose<.30&&loose<endRiffle.spread*.35,'Bridge partly aligns the deck, retaining loose corners: '+loose);
      assert.ok(settle.every(f=>f.spread>.15),'Turning the gathered deck must not prematurely square it');
      assert.ok(tap.some(f=>f.pitch<.27&&f.spread>.02&&f.contact<.48),'Deck lifts onto short edge while still loose');
      assert.ok(tap.some(f=>f.pitch<.24&&f.spread<.001&&f.contact>.475),'Deck fully squares at the table tap');
      assert.ok(setDown.every(f=>f.spread<.001&&Math.abs(f.contact-.5)<.001),'Deck stays square while lowering onto the same contact edge');
      assert.ok(setDown.some(f=>f.pitch>.4&&f.pitch<.8)&&setDown.at(-1).pitch>.96,'Squared deck visibly lowers flat before renderer handoff');
      if(evidenceDir){
        const {writeFile}=await import('node:fs/promises');
        await mkdir(evidenceDir,{recursive:true});
        for(const name of ['riffle','bridge','loose','tap','rest']){
          assert.ok(observation.images[name],'Rendered evidence frame exists: '+name);
          await writeFile(evidenceDir+'/'+viewport.width+'-'+name+'.png',Buffer.from(observation.images[name].split(',')[1],'base64'));
        }
      }
      console.log('PASS variable insertion, partial bridge alignment, short-edge table tap, squared set-down '+viewport.width+'px');
      // Sample actual frame velocities: a linear turn would fail this test.
      // Compare average speed over the central portion with the endpoints.
      const easedTurn=(samples,label)=>{
        const duration=samples.at(-1).timestamp-samples[0].timestamp;
        const at=q=>samples.reduce((a,b)=>Math.abs(b.timestamp-samples[0].timestamp-q*duration)<Math.abs(a.timestamp-samples[0].timestamp-q*duration)?b:a);
        const speed=(a,b)=>{const x=at(a),y=at(b);return Math.abs(y.roll-x.roll)/Math.max(1,y.timestamp-x.timestamp);};
        const center=speed(.35,.65);
        assert.ok(center>2*speed(0,.2)&&center>2*speed(.8,1),label+' accelerates and decelerates smoothly');
      };
      easedTurn(splitting,'Split');easedTurn(settle,'Final settling turn');
      assert.ok(riffle.length>=12&&cascade.length>=12&&settle.length>=5,'Motion needs multiple presented frames per phase');
      const gaps=frames.slice(1).map((f,i)=>f.timestamp-frames[i].timestamp).sort((a,b)=>a-b);
      console.log('Full-motion '+viewport.width+'×'+viewport.height+': '+frames.length+' frames, median '+gaps[Math.floor(gaps.length/2)].toFixed(1)+'ms, p95 '+gaps[Math.floor(gaps.length*.95)].toFixed(1)+'ms');
      const done=dialog.getByRole('button',{name:'Finish shuffling'});
      await done.waitFor();await page.waitForFunction(()=>!document.querySelector('[data-flexible-shuffle]')&&!document.querySelector('[data-fan-cancel]').disabled);
      const top=dialog.getByRole('button',{name:'Riffle the deck again'});
      assert.equal(await top.locator('img').evaluate(img=>getComputedStyle(img).visibility),'visible');
      const before=await page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      verify(before);assert.equal(before.rowShuffleCount,1);
      if(viewport.width<700)await top.tap();else await top.click();
      await canvas.waitFor();assert.equal(await speed.inputValue(),'2');
      await page.waitForFunction(()=>Number(document.querySelector('[data-flexible-shuffle]')?.dataset.shuffleTime)>100);
      const clock=()=>canvas.evaluate(c=>({time:Number(c.dataset.shuffleTime),wall:performance.now()}));
      const prior=await clock();
      const rect=await speed.boundingBox();assert.ok(rect&&rect.width>=60);
      const y=rect.y+rect.height/2, x=q=>rect.x+8+(rect.width-16)*q;
      const isTouch=viewport.width<700;
      const cdp=isTouch?await page.context().newCDPSession(page):null;
      const touch=(type,px)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:px,y,id:1}]});
      // Keep a single pointer down while crossing several slider stops.
      if(isTouch)await touch('touchStart',x(1.5/3.5));else{await page.mouse.move(x(1.5/3.5),y);await page.mouse.down();}
      const move=async q=>{if(isTouch)await touch('touchMove',x(q));else await page.mouse.move(x(q),y,{steps:3});return Number(await speed.inputValue());};
      const low=await move(.02),middle=await move(.35),lower=await move(.14);
      assert.ok(low<middle&&lower<middle,'A single continuous drag tracks each movement');
      const afterDrag=await speed.boundingBox();
      assert.ok(Math.abs(afterDrag.x-rect.x)<1&&Math.abs(afterDrag.width-rect.width)<1,'The slider track stays still while its value changes');
      if(isTouch){await touch('touchEnd');await cdp.detach();}else await page.mouse.up();
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('relphiDrawingBoardDrawUI')).shuffleSpeed),lower);
      await speed.fill('1');
      assert.equal(await speed.getAttribute('aria-valuetext'),'1 times speed');
      const next=await clock();
      assert.ok(next.time>=prior.time&&next.time-prior.time<=2*(next.wall-prior.wall)+100,'Speed change preserves the current pose');
      const rate=await canvas.evaluate(c=>new Promise(resolve=>{const start=Number(c.dataset.shuffleTime),wall=performance.now();const tick=()=>{const elapsed=performance.now()-wall;if(elapsed>=200)resolve((Number(c.dataset.shuffleTime)-start)/elapsed);else requestAnimationFrame(tick);};requestAnimationFrame(tick);}));
      assert.ok(Math.abs(rate-1)<.25,'Slider adjusts the running animation clock: '+rate);
      await page.waitForFunction(()=>!document.querySelector('[data-flexible-shuffle]')&&!document.querySelector('[data-fan-cancel]').disabled);
      await done.click();
      const after=await page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      verify(after);assert.equal(after.rowShuffleCount,2);assert.equal(await dialog.count(),0);
      await page.reload();await shuffle.waitFor();
      const resume=page.locator('[data-sacred-reading-resume]');if(await resume.isVisible())await resume.click();
      await shuffle.click();await speed.waitFor();assert.equal(await speed.inputValue(),'1');
      await speed.fill('2');await done.click();
      console.log('PASS default 2×, live speed adjustment, no clock jump, persistence '+viewport.width);
      assert.deepEqual(errors,[]);
      console.log('Continuous flexible riffle, bridge and settle verified at '+viewport.width+'×'+viewport.height);
    }finally{await page.close();}
  }
  // Portrait mode is the same physical timeline on the other card axis.
  // Set the preference through the real Settings UI, then tap the deck to
  // repeat: neither the audited deck nor the renderer may rotate a packet.
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const mobile=viewport.width<700;
    const page=await browser.newPage({viewport,hasTouch:mobile,reducedMotion:'no-preference'});
    page.setDefaultTimeout(45000);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const act=locator=>mobile?locator.tap():locator.click();
    const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
    try{
      await page.goto(preview||base+'/drawing-board.html');
      const shuffle=page.locator('#relphiShuffleDeck'),dialog=page.locator('.relphi-deck-fan-dialog');
      await shuffle.waitFor();
      await act(page.locator('#relphiBoardSettingsButton'));
      const reversals=page.locator('#relphiFreeReversals');
      assert.equal(await reversals.isChecked(),true);
      await reversals.uncheck();
      await act(page.locator('#relphiConfirmFreeSettings'));
      assert.equal((await snap()).rowAllowReversals,false);
      for(let round=1;round<=2;round++){
        await page.evaluate(({saveFrames})=>{
          window.__portraitObservation=new Promise(resolve=>{
            let canvas=null,details=null;
            const frames=[],images={};
            const tick=()=>{
              canvas ||= document.querySelector('[data-flexible-shuffle]');
              if(!canvas){requestAnimationFrame(tick);return;}
              if(!canvas.isConnected){resolve({frames,images,details});return;}
              if(!details){
                const cards=[...canvas.parentElement.querySelectorAll('[data-fan-index]')];
                const back=new URL(window.RelphiDrawingBoardOptionsBridge.cardBackPath(),document.baseURI).href;
                details={count:cards.length,concealed:cards.every(c=>c.disabled&&getComputedStyle(c).visibility==='hidden'&&c.querySelector('img').src===back)};
              }
              const d=canvas.dataset;
              const f={phase:d.shufflePhase,roll:Number(d.shuffleRoll),left:Number(d.leftPacketRoll),right:Number(d.rightPacketRoll),bend:Number(d.shuffleBend),min:Number(d.shuffleMinOverlap),max:Number(d.shuffleMaxOverlap),spread:Number(d.shuffleSpread),pitch:Number(d.shufflePitch)};
              frames.push(f);
              if(saveFrames&&f.phase==='split'&&!images.split&&f.spread>.98){
                // Inspect actual opaque pixels in each half of the canvas.
                // A false telemetry value cannot make landscape cards pass.
                const {width:w,height:h}=canvas;
                const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
                details.packetBounds=[0,1].map(side=>{
                  let x0=w,y0=h,x1=-1,y1=-1;
                  for(let y=0;y<h;y++)for(let x=Math.floor(side*w/2);x<Math.floor((side+1)*w/2);x++){
                    if(pixels[(y*w+x)*4+3]<128)continue;
                    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
                  }
                  return {w:x1-x0+1,h:y1-y0+1};
                });
                images.split=canvas.toDataURL('image/png');
              }
              if(saveFrames&&f.phase==='bridge'&&f.bend>.85&&!images.bridge)images.bridge=canvas.toDataURL('image/png');
              requestAnimationFrame(tick);
            };requestAnimationFrame(tick);
          });
        },{saveFrames:!!evidenceDir});
        await act(round===1?shuffle:dialog.getByRole('button',{name:'Riffle the deck again'}));
        const observation=await page.evaluate(()=>Promise.race([window.__portraitObservation,new Promise((_,reject)=>setTimeout(()=>reject(new Error('Portrait shuffle canvas timeout')),30000))]));
        const {frames,details,images}=observation;
        assert.equal(details.count,78);assert.equal(details.concealed,true);
        assert.deepEqual([...new Set(frames.map(f=>f.phase))],['split','riffle','bridge','cascade','tap','set-down']);
        assert.ok(frames.every(f=>Math.abs(f.roll)<.01),'Portrait cards never turn');
        assert.ok(frames.filter(f=>f.phase==='split').every(f=>f.left===0&&f.right===0),'Both packets remain upright as they separate');
        const rf=frames.filter(f=>f.phase==='riffle');
        assert.ok(rf.some(f=>f.bend>.15&&f.bend<.8),'Portrait long edges visibly flex');
        assert.ok(rf.at(-1).min>=.08&&rf.at(-1).min<=.13&&rf.at(-1).max>=.47&&rf.at(-1).max<=.501,'Insertion is relative to portrait card width, not height');
        assert.ok(frames.some(f=>f.phase==='bridge'&&f.bend>.85));
        assert.ok(frames.some(f=>f.phase==='tap'&&f.pitch<.24&&f.spread<.001));
        assert.ok(frames.filter(f=>f.phase==='set-down').every(f=>f.spread<.001));
        if(evidenceDir){
          assert.ok(details.packetBounds?.every(b=>b.w>0&&b.h>b.w*1.3),'Actual painted packets are portrait: '+JSON.stringify(details.packetBounds));
          const {writeFile}=await import('node:fs/promises');
          await mkdir(evidenceDir,{recursive:true});
          for(const name of ['split','bridge']){
            assert.ok(images[name],'Rendered portrait evidence frame exists: '+name);
            await writeFile(evidenceDir+'/'+viewport.width+'-portrait-'+round+'-'+name+'.png',Buffer.from(images[name].split(',')[1],'base64'));
          }
        }
        const state=await snap();verify(state);
        assert.equal(state.rowShuffleCount,round);
        assert.equal(state.rowDrawAudit.events.at(-1).reversals,false);
        assert.equal(state.rowDrawAudit.events.at(-1).rotation.length,0);
        assert.ok(state.rowDrawDeck.every(card=>!card.reversed));
      }
      await act(dialog.getByRole('button',{name:'Finish shuffling'}));
      await dialog.waitFor({state:'detached'});
      assert.deepEqual(errors,[]);
      console.log('PASS portrait riffle and repeated riffle, upright cards, bridge, table tap, replay '+viewport.width+'px');
    }finally{await page.close();}
  }
  if(!motionOnly){
  // Real picker preference: opting out never closes or changes the current fan.
  for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
    const page=await browser.newPage({viewport,hasTouch:viewport.width<700,reducedMotion:'reduce'});
    page.setDefaultTimeout(45000);
    try{
      await page.goto(preview||base+'/drawing-board.html');
      const draw=page.locator('#drawRandomRowCard'),dialog=page.locator('.relphi-deck-fan-dialog');
      const snap=()=>page.evaluate(()=>window.RelphiDrawingBoardOptionsBridge.capture());
      const settings=page.locator('#relphiBoardSettingsButton');
      await draw.click();await page.locator('[data-prepare="use"]').click();
      const choice=dialog.getByRole('checkbox',{name:'Show next time'});
      await choice.waitFor();assert.equal(await choice.isChecked(),true);
      const card=dialog.locator('[data-fan-index="0"]');await card.press('Enter');
      await choice.uncheck();
      const toast=page.locator('.relphi-board-toast');
      await toast.waitFor();assert.match(await toast.textContent(),/Re-enable in Settings/);
      assert.equal(await card.getAttribute('aria-pressed'),'true');
      await dialog.locator('[data-fan-index="1"]').press('Enter');
      await dialog.getByRole('button',{name:'Deal',exact:true}).click();
      await dialog.waitFor({state:'detached'});
      assert.equal((await snap()).shortList.length,2);
      await draw.click();await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().shortList.length===3);
      assert.equal(await choice.count(),0);
      await page.reload();await page.getByRole('button',{name:'Resume Sacred-Reading Mode'}).click();
      await settings.click();const toggle=page.locator('#relphiFanPicker');assert.equal(await toggle.isChecked(),false);
      await toggle.check();await page.locator('#relphiConfirmFreeSettings').click();
      await draw.click();await choice.waitFor();assert.equal(await choice.isChecked(),true);
      await dialog.getByRole('button',{name:'Cancel'}).click();await dialog.waitFor({state:'detached'});
      console.log('PASS Fan Picker opt-out preserves current picks, next draw skips fan, settings re-enable '+viewport.width);
    }finally{await page.close();}
  }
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
    const prepare=async(choice='use')=>{await page.locator('[data-prepare="'+choice+'"]').click();};
    const attune=page.getByRole('dialog',{name:'Attune to the Referent'});
    const acceptAttune=async()=>{
      await attune.waitFor();
      assert.equal(await attune.evaluate(el=>el.parentElement.classList.contains('card-row-workspace')&&el.classList.contains('relphi-felt-prompt')),true);
      assert.equal(await page.locator('[data-fan-index]').count(),0,'Attune must precede the fan');
      await attune.getByRole('button',{name:'Draw Card'}).click();await attune.waitFor({state:'detached'});
    };
    const startDraw=async()=>{const state=await snap(),needs=!state.rowDeckPrepared;await draw.click();if(state.rowSacredMethod)await acceptAttune();if(needs)await prepare();};
    const gather=async(destination='bottom',cut=0,remember=false)=>{
      const before=await snap();
      const toggle=page.locator('[data-conclude-menu]');
      const chevron=toggle.locator('svg use');
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      assert.equal(await chevron.count(),1);
      assert.ok((await chevron.getAttribute('href')).endsWith('#relphi-chevron-down'));
      await page.waitForFunction(()=>!!document.querySelector('#relphi-canonical-icon-sprite #relphi-chevron-down'));
      await toggle.click();
      const menu=page.locator('#relphiGatherCards');await menu.waitFor();
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await menu.locator('[data-gather="top"]').press('Escape');
      await menu.waitFor({state:'detached'});
      assert.equal(await toggle.getAttribute('aria-expanded'),'false');
      await toggle.click();await menu.waitFor();
      await menu.locator('[data-gather-remember]').setChecked(remember);
      await menu.locator('[data-gather="'+destination+'"]').click();
      if(destination==='cut'){await menu.getByRole('slider',{name:'Cut position'}).fill(String(cut));await menu.locator('[data-confirm-cut]').click();}
      await menu.waitFor({state:'detached'});
      const after=await snap();
      assert.equal(after.shortList.length,0);assert.equal(after.rowDeckPrepared,false);assert.equal(after.rowDrawDeck.length,78);assert.equal(new Set(after.rowDrawDeck.map(x=>x.cardId)).size,78);
      const missing=before.shortList.map((cardId,i)=>({cardId,reversed:!!before.rowCardReversals[i]})).filter(e=>!before.rowDrawDeck.some(x=>x.cardId===e.cardId));
      const index=destination==='top'?0:destination==='bottom'?before.rowDrawDeck.length:cut;
      assert.deepEqual(after.rowDrawDeck,destination==='original'?before.rowDrawAudit.initialDeck.map(cardId=>({cardId,reversed:false})):[...before.rowDrawDeck.slice(0,index),...missing,...before.rowDrawDeck.slice(index)]);
      verify(after);
      const record=page.locator('[data-reading-record-prompt]');
      await record.waitFor();
      assert.equal(await page.locator('.relphi-board-toast').count(),0);
      const placement=await record.evaluate(stage=>{
        const felt=stage.parentElement.getBoundingClientRect(),heading=stage.querySelector('h2').getBoundingClientRect(),footer=stage.querySelector('.relphi-fan-footer').getBoundingClientRect();
        return {centerX:Math.abs((heading.left+heading.right)/2-(felt.left+felt.right)/2),centerY:Math.abs((heading.top+footer.bottom)/2-(felt.top+felt.bottom)/2),shared:stage.classList.contains('relphi-felt-prompt')};
      });
      assert.ok(placement.shared&&placement.centerX<2&&placement.centerY<8,'Reading record shares centered felt layout');
      return after;
    };
    await draw.click();await prepare('shuffle');await done().waitFor({state:'visible'});
    let initial=await snap();
    assert.equal(initial.rowDrawDeck.length,78);assert.equal(initial.rowShuffleCount,1);
    assert.equal(new Set(initial.rowDrawDeck.map(e=>e.cardId)).size,78);
    assert.ok(initial.rowDrawDeck.some(e=>e.reversed)&&initial.rowDrawDeck.some(e=>!e.reversed));
    verify(initial);
    assert.equal(await dialog.getByRole('button',{name:'Shuffle again'}).count(),0);
    await shuffle.click();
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
    await page.locator('.relphi-summary-art').waitFor();assert.equal(await page.locator('.relphi-summary-art').count(),1);const turned=await snap();assert.deepEqual(turned.rowCardFaceDown,[false,true]);assert.deepEqual(turned.shortList,redone.shortList);assert.deepEqual(turned.rowDrawDeck,redone.rowDrawDeck);verify(turned);
    await startDraw();await reveal().waitFor({state:'visible'});await card(2).press('Enter');await dialog.getByRole('button',{name:'Cancel'}).click();await dialog.waitFor({state:'detached'});assert.deepEqual((await snap()).rowDrawDeck,redone.rowDrawDeck);
    await shuffle.click();await done().waitFor({state:'visible'});
    for(let i=1;i<22;i++){if(i===1){const deck=dialog.getByRole('button',{name:'Riffle the deck again'});if(viewport.width<700)await deck.tap();else await deck.click();}else await shuffle.click();await done().waitFor({state:'visible'});}
    assert.equal((await snap()).rowShuffleCount,22);assert.equal(await shuffle.isDisabled(),true);
    await done().click();await dialog.waitFor({state:'detached'});assert.equal(await shuffle.isDisabled(),true);
    await startDraw();await reveal().waitFor({state:'visible'});await card(0).press('Enter');await reveal().click();await dialog.waitFor({state:'detached'});
    const after=await snap();assert.equal(after.rowShuffleCount,0);assert.equal(after.shortList.length,3);verify(after);
    const gathered=await gather('cut',7);
    const [recordDownload]=await Promise.all([page.waitForEvent('download'),page.locator('[data-record-download]').click()]);
    assert.match(recordDownload.suggestedFilename(),/^relphi-reading-.*\.json$/);
    const recordData=JSON.parse(await readFile(await recordDownload.path(),'utf8'));
    assert.ok(recordData.concludedAt&&recordData.cards.length===after.shortList.length);
    assert.deepEqual(recordData.audit.finalDeck,gathered.rowDrawDeck);
    await page.locator('[data-reading-record-prompt]').waitFor({state:'detached'});await page.reload();await draw.waitFor();assert.deepEqual((await snap()).rowDrawDeck,gathered.rowDrawDeck);await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiFreeRepeats').check();await page.locator('#relphiFreeReversals').uncheck();
    assert.equal(await page.locator('#relphiFanPicker').isDisabled(),true);
    await page.locator('#relphiDrawAnimations').uncheck();
    await page.locator('#relphiConfirmFreeSettings').click();
    await startDraw();await dialog.waitFor({state:'detached'});
    let repeat=await snap();assert.equal(repeat.shortList.length,1);assert.equal(repeat.rowDrawDeck.length,78);assert.ok(repeat.rowDrawDeck.every(e=>!e.reversed));assert.equal(repeat.rowDrawAudit.events.at(-1).type,'replacement');verify(repeat);
    const top=repeat.rowDrawDeck[0].cardId;await startDraw();repeat=await snap();assert.equal(repeat.shortList.length,2);assert.equal(repeat.shortList[1],top);assert.equal(repeat.rowShuffleCount,0);assert.equal(await dialog.count(),0);verify(repeat);
    await page.reload();await page.getByRole('button',{name:'Resume Sacred-Reading Mode'}).click();
    assert.deepEqual((await snap()).rowDrawDeck,repeat.rowDrawDeck);assert.deepEqual((await snap()).rowDrawAudit,repeat.rowDrawAudit);
    await gather();
    await page.locator('[data-record-dismiss]').click();
    await page.locator('[data-reading-record-prompt]').waitFor({state:'detached'});
    await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiFreeRepeats').uncheck();await page.locator('#relphiFreeReversals').check();
    assert.equal(await page.locator('#relphiFanPicker').isChecked(),true);
    await page.locator('#relphiConfirmFreeSettings').click();
    await startDraw();await reveal().waitFor({state:'visible'});
    assert.ok(!(await dialog.locator('[data-fan-instruction]').textContent()).includes('in order'));
    for(const i of [8,3,12,0,9,16,2,11,7,20])await card(i).press('Enter');
    await reveal().click();await dialog.waitFor({state:'detached'});
    // Check maximal equal-card width against every possible rectangular grid.
    // The actual felt, not the outer browser viewport, is the constraint.
    const packed=async count=>{
      const layout=await page.evaluate(()=>{
        const felt=document.querySelector('.card-row-workspace'), toolbar=felt.querySelector('.relphi-board-controller');
        const rect=felt.getBoundingClientRect(), width=felt.clientWidth-8;
        const height=felt.clientHeight-(toolbar&&getComputedStyle(toolbar).display!=='none'?toolbar.offsetHeight:0)-8;
        const items=[...felt.querySelectorAll('.card-row-board>.card-row-item')].map(el=>{
          const r=el.querySelector('.card-row-card-wrap').getBoundingClientRect();
          return {x:r.left,y:r.top,w:r.width,h:r.height,right:r.right,bottom:r.bottom};
        });
        return {width,height,left:rect.left+felt.clientLeft,top:rect.top+felt.clientTop,items};
      });
      const {width,height,left,top,items}=layout;
      assert.equal(items.length,count);
      const optimal=Math.max(...Array.from({length:count},(_,i)=>Math.min(width/(i+1),height/(Math.ceil(count/(i+1))*866/500))));
      const minWidth=Math.min(...items.map(p=>p.w));
      assert.ok(minWidth>=optimal-2,'Cards must reach theoretical maximum width: '+JSON.stringify({count,width,height,optimal,minWidth}));
      for(const p of items)assert.ok(p.x>=left-1&&p.y>=top-1&&p.right<=left+width+9&&p.bottom<=top+height+9,'Card outside usable felt '+JSON.stringify(p));
      for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){const a=items[i],b=items[j];assert.ok(Math.min(a.right,b.right)-Math.max(a.x,b.x)<1.5||Math.min(a.bottom,b.bottom)-Math.max(a.y,b.y)<1.5,'Overlapping cards');}
      console.log('PASS maximum free card width '+JSON.stringify({viewport,count,width,height,optimal,minWidth,rows:new Set(items.map(p=>Math.round(p.y))).size}));
      return items;
    };
    await packed(10);
    const firstTen=(await snap()).shortList.slice();
    await startDraw();await reveal().waitFor({state:'visible'});
    for(const i of [9,2,15,4,13,16,1,7,11,0])await card(i).press('Enter');
    await reveal().click();await dialog.waitFor({state:'detached'});
    await packed(20);
    assert.deepEqual((await snap()).shortList.slice(0,10),firstTen);
    const view=page.locator('.relphi-viewport-toggle');
    assert.equal(await view.getAttribute('aria-expanded'),'false');
    assert.equal(await page.evaluate(()=>window.RelphiDrawingBoardFlow.viewportGesturesAllowed()),false);
    const zoomBefore=(await snap()).rowZoom;
    await page.locator('.card-row-workspace').dispatchEvent('wheel',{ctrlKey:true,deltaY:-100,bubbles:true,cancelable:true});
    assert.equal((await snap()).rowZoom,zoomBefore);
    await view.click();assert.equal(await view.getAttribute('aria-expanded'),'true');
    assert.equal(await page.evaluate(()=>window.RelphiDrawingBoardFlow.viewportGesturesAllowed()),true);
    await page.getByRole('button',{name:'Zoom out',exact:true}).click();
    assert.ok((await snap()).rowZoom<zoomBefore);
    await page.getByRole('button',{name:'Zoom Extents',exact:true}).click();
    await view.click();assert.equal(await page.evaluate(()=>window.RelphiDrawingBoardFlow.viewportGesturesAllowed()),false);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{const key='relphiDrawingBoardDrawUI',p=JSON.parse(localStorage.getItem(key)||'{}');localStorage.setItem(key,JSON.stringify({...p,animations:true}));});
    const face=page.locator('[data-row-index="9"] [data-row-face-down]');
    const originalWidth=await face.evaluate(el=>el.closest('.card-row-card-wrap').getBoundingClientRect().width);
    if(viewport.width>=700)await face.click();else await face.press('Enter');
    // Measure the actual visible compression, not merely the existence of an animation object.
    await page.waitForFunction(w=>{const el=document.querySelector('[data-row-index="9"] .card-row-card-wrap');return el&&el.getBoundingClientRect().width<w*.85&&el.querySelector('[data-row-face-down=true]');},originalWidth);
    await page.waitForFunction(w=>{const el=document.querySelector('[data-row-index="9"] .card-row-card-wrap');return el&&el.getBoundingClientRect().width<w*.85&&el.querySelector('[data-row-card]:not([data-row-face-down])');},originalWidth);
    await page.waitForFunction(w=>{const el=document.querySelector('[data-row-index="9"] .card-row-card-wrap');return el&&Math.abs(el.getBoundingClientRect().width-w)<1&&!el.getAnimations().length;},originalWidth);
    console.log('PASS animated back-to-edge-to-face turnover '+viewport.width);
    const revealed=page.locator('[data-row-index="9"] .card-row-card');
    const layerVisible=(index,shown)=>page.waitForFunction(({index,shown})=>{
      const layer=document.querySelector('[data-row-index="'+index+'"] .relphi-info-layer');
      return layer && (shown?Number(getComputedStyle(layer).opacity)>.95&&!layer.inert:Number(getComputedStyle(layer).opacity)<.01&&layer.inert);
    },{index,shown});
    await layerVisible(9,false);
    if(viewport.width>=700){
      await page.mouse.move(1,1);
      await revealed.hover();
      await layerVisible(9,true);
      await page.mouse.move(1,1);
      await layerVisible(9,false);
    }
    if(viewport.width>=700)await revealed.click();else await revealed.tap();
    await layerVisible(9,true);
    await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiDescriptionLayers').uncheck();
    await page.locator('#relphiConfirmFreeSettings').click();
    await layerVisible(9,false);
    if(viewport.width>=700){await revealed.hover();await revealed.click();}else await revealed.tap();
    await layerVisible(9,false);
    await page.reload();
    await page.getByRole('button',{name:'Resume Sacred-Reading Mode'}).click();
    await page.locator('#relphiBoardSettingsButton').click();
    assert.equal(await page.locator('#relphiDescriptionLayers').isChecked(),false);
    await page.locator('#relphiDescriptionLayers').check();
    await page.locator('#relphiConfirmFreeSettings').click();
    if(viewport.width>=700)await revealed.click();else await revealed.tap();
    await layerVisible(9,true);
    console.log('PASS art-first reveal, explicit descriptions, preference persistence '+viewport.width);
    // Verify the actual disabled preference as well.
    await page.evaluate(()=>{const key='relphiDrawingBoardDrawUI',p=JSON.parse(localStorage.getItem(key)||'{}');localStorage.setItem(key,JSON.stringify({...p,animations:false}));});
    await page.locator('[data-row-index="8"] [data-row-face-down]').press('Enter');
    await page.locator('[data-row-index="8"] [data-row-card]:not([data-row-face-down])').waitFor();
    assert.equal(await page.locator('[data-row-index="8"] .card-row-card-wrap').evaluate(el=>el.getAnimations().length),0);
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('[data-summary-focus="9"]').click();await page.locator('.relphi-focus-ledger-link').waitFor();
    assert.equal(await page.locator('.relphi-focus-entry .locked-ingredients').count(),0);
    const fullLink=page.locator('.relphi-focus-ledger-link');
    const fullUrl=new URL(await fullLink.getAttribute('href'));
    assert.equal(fullUrl.searchParams.get('card'),(await snap()).shortList[9]);
    // The hosted preview alias intentionally substitutes Drawing Board for tarot.html.
    // Its local server therefore cannot serve Ledger; the hosted pass can and does.
    if(preview || !process.env.GITHUB_REF_NAME?.startsWith('drawing-board-seeded-shuffle-preview')){
      const popupPromise=page.waitForEvent('popup');await fullLink.click();const ledger=await popupPromise;
      await ledger.locator('#cardDetail .full-entry-title-row h2').waitFor({state:'visible',timeout:60000});
      assert.equal(await ledger.locator('#cardDetail .full-entry-row-button, [data-shortlist], [data-add-results-to-row], [data-drag-card]').count(),0);
      assert.equal(await ledger.locator('#cardDetail .locked-ingredient-reference[open]').count(),0);
      await ledger.close();
    }
    await page.locator('.relphi-focus-close').click();
    await gather('bottom');
    await startDraw();await reveal().waitFor({state:'visible'});
    const point=await dialog.locator('[data-deck-fan]').evaluate(fan=>{const r=fan.getBoundingClientRect();for(let y=r.top+2;y<r.bottom-2;y+=3)for(let x=r.left+2;x<r.right-2;x+=3){const b=document.elementFromPoint(x,y)?.closest('[data-fan-index]');if(b&&!b.disabled)return {x,y,i:Number(b.dataset.fanIndex)};}return null;});
    assert.ok(point,'visible card edge');
    if(viewport.width<700)await page.touchscreen.tap(point.x,point.y);else await page.mouse.click(point.x,point.y);
    assert.equal(await card(point.i).getAttribute('aria-pressed'),'true');
    for(let i=0;i<78;i++)if(i!==point.i)await card(i).press('Enter');
    assert.equal(await dialog.locator('[aria-pressed=true]').count(),77);await reveal().click();await dialog.waitFor({state:'detached'});
    const capped=await snap();assert.equal(capped.shortList.length,77);assert.equal(capped.rowDrawDeck.length,1);assert.equal(await draw.isDisabled(),true);verify(capped);

    // Real shipped Celtic Cross: ten picks in one fan, ten hidden positions.
    await gather('top');
    await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('#relphiDrawAnimations').check();
    await page.locator('#relphiConfirmFreeSettings').click();
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.locator('[data-reading-method="templates"]').click();
    await page.locator('[data-template-id="celtic-cross-10"]').click();
    await page.locator('#relphiApplyOptions').click();
    await page.locator('.relphi-board-toast-action').click();
    await acceptAttune();await prepare();
    const picks=[8,3,12,0,9,16,2,11,7,20];
    await card(picks[0]).waitFor({state:'visible'});
    await page.waitForFunction(()=>!document.querySelector('[data-fan-index="8"]')?.disabled);
    const celticDeck=(await snap()).rowDrawDeck;
    for(const i of picks)await card(i).press('Enter');
    await card(21).press('Enter');
    assert.equal(await dialog.locator('[aria-pressed=true]').count(),10);
    assert.equal(await card(21).getAttribute('aria-pressed'),'false');
    await reveal().click();await dialog.waitFor({state:'detached'});
    const celtic=await snap();
    assert.equal(celtic.rowActiveLayout.id,'celtic-cross-10');
    assert.deepEqual(celtic.shortList,picks.map(i=>celticDeck[i].cardId));
    assert.deepEqual(celtic.rowCardFaceDown,Array(10).fill(true));
    assert.equal(await page.locator('[data-row-face-down=true]').count(),10);
    assert.equal(await page.locator('.card-row-board [data-row-card]:not([data-row-face-down])').count(),0);
    assert.equal(await page.locator('#relphiFocusConsult').isDisabled(),true);
    assert.deepEqual(await page.evaluate(()=>window.RelphiTarotLedgerBridge.drawingBoardReadingEntries()),[]);
    verify(celtic);
    await page.locator('[data-row-index="0"] [data-row-face-down]').press('Enter');
    await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().rowCardFaceDown[0]===false);
    await page.locator('[data-row-index="0"] [data-row-card]:not([data-row-face-down])').waitFor();
    assert.equal(await page.locator('[data-row-face-down=true]').count(),9);
    await page.waitForFunction(()=>document.querySelector('[data-row-index="0"] .card-row-card-wrap')?.getAnimations().every(a=>a.playState!=='running'));
    await page.locator('[data-row-index="2"] [data-row-face-down]').press('Enter');
    await page.waitForFunction(()=>window.RelphiDrawingBoardOptionsBridge.capture().rowCardFaceDown[2]===false);
    const celticTurned=await snap();
    assert.deepEqual(celticTurned.rowDrawDeck,celtic.rowDrawDeck);
    assert.deepEqual(celticTurned.shortList,celtic.shortList);
    assert.equal(celticTurned.rowCardFaceDown.filter(Boolean).length,8);
    assert.deepEqual((await page.evaluate(()=>window.RelphiTarotLedgerBridge.drawingBoardReadingEntries())).map(entry=>entry.index),[0,2]);
    verify(celticTurned);
    await page.reload();await page.getByRole('button',{name:'Resume Sacred-Reading Mode'}).click();
    assert.deepEqual((await snap()).rowCardFaceDown,celticTurned.rowCardFaceDown);
    assert.equal(await page.locator('[data-row-face-down=true]').count(),8);

    // Bespoke uses the actual question count instead of the free 77-card cap.
    await gather('bottom');
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.locator('[data-reading-method="bespoke"]').click();
    await page.locator('[data-position-label="0"]').fill('First question');
    await page.locator('#relphiAddPosition').click();
    await page.locator('[data-position-label="1"]').fill('Second question');
    await page.locator('#relphiAddPosition').click();
    await page.locator('[data-position-label="2"]').fill('Third question');
    await page.locator('#relphiApplyOptions').click();
    await page.locator('.relphi-board-toast-action').click();
    await attune.waitFor();
    assert.equal(await attune.locator('h2').textContent(),'First question');
    const beforeAttune=await snap();
    await attune.getByRole('button',{name:'Cancel'}).click();
    await attune.waitFor({state:'detached'});
    assert.deepEqual((await snap()).rowDrawDeck,beforeAttune.rowDrawDeck);
    assert.equal((await snap()).shortList.length,0);
    await draw.click();await acceptAttune();await prepare();
    await reveal().waitFor();
    for(const i of [2,5,1,0])await card(i).press('Enter');
    assert.equal(await dialog.locator('[aria-pressed=true]').count(),3);
    await reveal().click();await dialog.waitFor({state:'detached'});
    const bespoke=await snap();
    assert.equal(bespoke.rowSacredMethod,'bespoke');
    assert.deepEqual(bespoke.rowCardFaceDown,[true,true,true]);
    assert.equal(await page.locator('[data-row-face-down=true]').count(),3);
    verify(bespoke);
    await gather('bottom');
    // Zodiac polarity axis geometry, pair selection, art-first reveal, and single-click Conclude.
    await page.locator('[data-reading-method="templates"]').click();
    await page.locator('[data-template-id="six-polarities-houses-12"]').click();
    await page.locator('#relphiApplyOptions').click();
    await page.locator('.relphi-board-toast-action').click();
    await acceptAttune();await prepare();
    const polar=(await snap());
    assert.equal(polar.rowDeckPrepared,true);
    assert.equal(await page.locator('.relphi-polarity-axes line').count(),6);
    const geometry=await page.locator('.card-row-board>.card-row-item').evaluateAll(items=>items.map(item=>{const r=item.querySelector('.card-row-drop-card,.card-row-card-wrap').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height}}));
    assert.ok(geometry[0].x<geometry[1].x&&geometry[0].y<geometry[1].y,'Aries above the left horizon; Libra below the right');
    assert.ok(geometry[6].y<geometry[7].y,'Cancer above Capricorn');
    assert.match(await dialog.locator('[data-fan-title]').textContent(),/Aries/);
    await card(8).press('Enter');assert.match(await dialog.locator('[data-fan-title]').textContent(),/Libra/);
    await card(3).press('Enter');await card(2).press('Enter');
    assert.equal(await dialog.locator('[aria-pressed=true]').count(),2);
    assert.equal(await card(8).evaluate(b=>getComputedStyle(b).opacity),'1');
    assert.ok((await card(8).locator('img').getAttribute('src')).includes('card-back'));
    await reveal().click();await dialog.waitFor({state:'detached'});
    assert.deepEqual((await snap()).rowCardFaceDown,[true,true]);
    await startDraw();assert.match(await dialog.locator('[data-fan-title]').textContent(),/Taurus/);
    await card(0).press('Enter');assert.match(await dialog.locator('[data-fan-title]').textContent(),/Scorpio/);await card(1).press('Enter');await reveal().click();await dialog.waitFor({state:'detached'});
    assert.deepEqual((await snap()).rowCardFaceDown,[true,true,true,true]);
    await gather('original',0,true);
    await startDraw();await card(0).press('Enter');await reveal().click();await dialog.waitFor({state:'detached'});
    await page.locator('#clearShortListCardsOnly').click();
    assert.equal(await page.locator('#relphiGatherCards').count(),0);
    assert.equal((await snap()).shortList.length,0);
    assert.deepEqual((await snap()).rowDrawDeck,(await snap()).rowDrawAudit.initialDeck.map(cardId=>({cardId,reversed:false})));
    console.log('PASS polarity pair order, opaque face-down deal, original order, remembered single-click Conclude '+viewport.width);
    await page.locator('#relphiBoardSettingsButton').click();page.once('dialog',d=>d.accept());await page.locator('#relphiSurrenderDeck').click();const surrendered=await snap();assert.deepEqual(surrendered.rowDrawDeck,surrendered.rowDrawAudit.initialDeck.map(cardId=>({cardId,reversed:false})));assert.equal(surrendered.rowDrawAudit.events.at(-1).type,'surrender');verify(surrendered);await page.reload();await draw.waitFor();assert.deepEqual((await snap()).rowDrawDeck,surrendered.rowDrawDeck);console.log('PASS Gather Top/Bottom/Cut, persistence, Surrender',viewport.width);
    assert.deepEqual(errors,[]);console.log('PASS seeded shuffle and replay '+viewport.width+'px '+url);await page.close();
  }
  }
}finally{await browser.close();}
