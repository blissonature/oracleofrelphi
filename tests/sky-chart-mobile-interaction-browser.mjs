import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true});
/* Exercise the same Learn geometry model at desktop and mobile widths. */
for (const width of [1280,390,320]) {
  const mobile=width<500, learnPage=await browser.newPage({viewport:{width,height:844},hasTouch:mobile,isMobile:mobile});
  try {
    await learnPage.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
    const lab=learnPage.locator('[data-core-house-geometry]');
    await lab.waitFor({state:'visible',timeout:30000});
    const system=lab.locator('[data-learn-system]');
    assert.equal(await system.locator('option').count(),8);
    const waitForWheel=()=>learnPage.waitForFunction(()=>{const model=window.RelphiSkyStartupMode.readLearnGeometry(),paths=[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="a-houses"] path')];return paths.length===12&&paths.every((p,i)=>Number(p.dataset.houseCuspStart)===model.cusps[i])});
    const snapshot=async()=>{await waitForWheel();return learnPage.evaluate(()=>({model:window.RelphiSkyStartupMode.readLearnGeometry(),cusps:[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="a-houses"] path')].map(n=>Number(n.dataset.houseCuspStart)),aspects:[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')].map(n=>[n.getAttribute('x1'),n.getAttribute('y1'),n.getAttribute('x2'),n.getAttribute('y2')])}));}
    const before=await snapshot();
    const latitude=lab.locator('[data-learn-number="latitude"]'),mc=lab.locator('[data-learn-number="midheaven"]');
    assert.equal(await lab.locator('[data-learn-latitude]').getAttribute('max'),'66.5');
    await latitude.fill('-63.25');await latitude.press('Enter');
    assert.equal((await snapshot()).model.latitude,-63.25);
    await lab.locator('[data-learn-step="latitude"][data-direction="1"]').click();
    assert.equal((await snapshot()).model.latitude,-63.24);
    await latitude.fill('63.75');await latitude.press('Enter');
    assert.equal((await snapshot()).model.latitude,63.75);
    await latitude.fill('40');await latitude.press('Enter');
    await mc.fill('252.50');await mc.press('Enter');
    assert.ok(Math.abs((await snapshot()).model.midheaven-252.5)<.001);
    await lab.locator('[data-learn-step="midheaven"][data-direction="-1"]').click();
    assert.ok(Math.abs((await snapshot()).model.midheaven-252.49)<.001);
    await mc.press('ArrowUp');
    assert.ok(Math.abs((await snapshot()).model.midheaven-252.5)<.001);
    assert.equal(await lab.locator('[data-learn-angle-slider="midheaven"]').getAttribute('step'),'0.01');
    await lab.locator('[data-learn-angle-slider="midheaven"]').fill('230');
    for(const value of await system.locator('option').evaluateAll(nodes=>nodes.map(n=>n.value))){
      await system.selectOption(value);
      await learnPage.waitForFunction(v=>window.RelphiSkyStartupMode.readLearnGeometry().system===v,value);
      const current=await snapshot();
      assert.equal(current.cusps.length,12);
      assert.deepEqual(current.cusps,current.model.cusps);
      assert.deepEqual(current.aspects,before.aspects);
    }
    await system.selectOption('porphyry');
    await lab.locator('[data-learn-angle-slider="ascendant"]').fill('65');
    const final=await snapshot();
    assert.ok(Math.abs(final.model.ascendant-65)<.01);
    assert.notDeepEqual(final.cusps,before.cusps);
    assert.deepEqual(final.aspects,before.aspects);
    await learnPage.waitForFunction(()=>[...document.querySelectorAll('#skyFoundationRelationshipList>[data-learn-relationship="true"]')].every(n=>Number(n.dataset.leftHouse)===window.RelphiSkyStartupMode.readLearnHouse(Number(n.dataset.leftSign)*30+15)&&Number(n.dataset.rightHouse)===window.RelphiSkyStartupMode.readLearnHouse(Number(n.dataset.rightSign)*30+15)));
    const layout=await lab.evaluate(n=>{const r=n.getBoundingClientRect();return{left:r.left,right:r.right,viewport:innerWidth,scroll:n.scrollWidth,client:n.clientWidth}});
    assert.ok(layout.left>=-1&&layout.right<=layout.viewport+1&&layout.scroll<=layout.client+1,JSON.stringify(layout));
    assert.equal(await learnPage.locator('[data-learn-angle]').count(),2);
    await learnPage.waitForFunction(()=>[...document.querySelectorAll('[data-layer="learn-angles"] [data-angle-axis="true"]')].length===4&&[...document.querySelectorAll('[data-layer="learn-angles"] [data-angle-axis="true"]')].every(n=>n.querySelector('[data-canonical-fit="registry-component"]')&&!n.dataset.relphiGlyphError&&window.RelphiSkyWheelSpec.role('A').angle.includes(Number(n.dataset.angleLane))));
    await learnPage.getByRole('tab',{name:'Configurations',exact:true}).click();
    const config=learnPage.locator('.sky-configuration-selector');
    if(!await config.evaluate(n=>n.open))await config.locator('summary').click();
    const all=config.locator('input[data-configuration-type="all"]');
    if(await all.isChecked())await all.uncheck();
    await config.locator('input[data-configuration-type="grand-trine"]').check();
    await learnPage.waitForFunction(()=>document.querySelector('.sky-configuration-results-grid')?.children.length===1);
    await config.locator('input[data-configuration-type="kite"]').check();
    await learnPage.waitForFunction(()=>document.querySelector('.sky-configuration-results-grid')?.children.length===2);
    await learnPage.locator('.sky-configuration-results-grid [data-configuration-type="grand-trine"]').click();
    const selected=learnPage.locator('.sky-configuration-match-row.is-selected');
    await selected.waitFor({state:'visible'});
    const key=await selected.getAttribute('data-configuration-match'),prior=await selected.innerText();
    await lab.locator('[data-learn-angle-slider="midheaven"]').fill('100');
    await learnPage.waitForFunction(({key,prior})=>{const row=document.querySelector('.sky-configuration-match-row.is-selected');return row?.dataset.configurationMatch===key&&row.innerText!==prior},{key,prior});

    // Referents-only has no compact constituent referent in this stack.
    // Preserve the canonical sign identifier while respecting names-only.
    const detail=learnPage.locator('[data-configuration-type="grand-trine"] .sky-configuration-result-detail');
    const display=learnPage.getByRole('button',{name:'Choose display layers'}).first();
    const glyphs=learnPage.getByRole('checkbox',{name:'Glyphs',exact:true});
    const names=learnPage.getByRole('checkbox',{name:'Names',exact:true});
    const referents=learnPage.getByRole('checkbox',{name:'Referents',exact:true});
    await display.click();
    await referents.check();await names.uncheck();await glyphs.uncheck();
    await learnPage.waitForFunction(()=>{const hosts=[...document.querySelectorAll('[data-configuration-type="grand-trine"] .sky-configuration-match-glyph')];return hosts.length===12&&hosts.every(n=>!n.hidden&&n.dataset.canonicalGlyphReady==='true'&&n.querySelector('svg[data-canonical-glyph-id]')&&n.getBoundingClientRect().width>0)});
    assert.equal(await detail.locator('.sky-configuration-match-glyph:not([hidden])').count(),12);
    await names.check();await referents.uncheck();
    await learnPage.waitForFunction(()=>{const hosts=[...document.querySelectorAll('[data-configuration-type="grand-trine"] .sky-configuration-match-glyph')];return hosts.length===12&&hosts.every(n=>n.hidden&&!n.nextElementSibling.hidden)});
    await glyphs.check();await names.uncheck();
    await learnPage.waitForFunction(()=>{const hosts=[...document.querySelectorAll('[data-configuration-type="grand-trine"] .sky-configuration-match-glyph')];return hosts.length===12&&hosts.every(n=>!n.hidden&&n.dataset.canonicalGlyphReady==='true'&&n.nextElementSibling.hidden)});
    if(await detail.locator('.sky-configuration-match-glyph').count()!==12)throw new Error('Grand Trine sign identities lost');
    await learnPage.locator('[data-learn-angle-slider="midheaven"]').fill('252.5');
    await learnPage.waitForFunction(()=>{const hosts=[...document.querySelectorAll('[data-configuration-type="grand-trine"] .sky-configuration-match-glyph')];return hosts.length===12&&hosts.every(n=>!n.hidden&&n.dataset.canonicalGlyphReady==='true'&&n.querySelector('svg[data-canonical-glyph-id]'))});
    assert.deepEqual((await snapshot()).aspects,before.aspects);
    // The angle lesson uses the real antipodal axes, not displaced sign samples.
    const mode=lab.locator('[data-learn-relationship-mode]');
    await mode.selectOption('angles');
    const windowInput=learnPage.locator('[data-harmonic-window-input]');
    await windowInput.waitFor({state:'visible'});
    await lab.locator('[data-learn-number="latitude"]').fill('40');await lab.locator('[data-learn-number="latitude"]').press('Enter');
    await mc.fill('267');await mc.press('Enter');
    await learnPage.waitForFunction(()=>document.querySelector('[data-layer="aspects"] line[data-left-placement="asc"][data-aspect="square"]'));
    const grandCross=config.locator('input[data-configuration-type="grand-cross"]');
    await grandCross.check();
    await windowInput.fill('12');await windowInput.press('Tab');
    const angleTile=learnPage.locator('.sky-configuration-results-grid [data-configuration-type="grand-cross"]');
    await angleTile.waitFor({state:'visible'});
    const phase=await learnPage.evaluate(()=>Math.max(...window.RelphiSkyStartupMode.readLearnAngleRelationships().filter(r=>r.aspect.id==='square').map(r=>r.phaseError)));
    assert.ok(phase>10&&phase<11);
    await angleTile.click();
    await learnPage.waitForFunction(()=>document.querySelector('.sky-configuration-match-row.is-selected')?.querySelectorAll('[data-canonical-placement]').length>=4);
    await windowInput.fill('10');await windowInput.press('Tab');
    await angleTile.waitFor({state:'detached'});
    await learnPage.waitForFunction(()=>{const lines=[...document.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')];return lines.filter(n=>!n.classList.contains('sky-chart-orb-hidden')&&n.style.display!=='none').every(n=>n.dataset.aspect==='opposition')&&lines.filter(n=>n.dataset.aspect==='opposition'&&n.style.display!=='none').length===2});
    await windowInput.fill('12');await windowInput.press('Tab');
    await angleTile.waitFor({state:'visible'});
    await mc.fill('270');await mc.press('Enter');
    await windowInput.fill('0');await windowInput.press('Tab');
    await angleTile.waitFor({state:'visible'});
    await mode.selectOption('signs');
    await windowInput.waitFor({state:'detached'});
    await learnPage.waitForFunction(()=>document.querySelectorAll('#skyFoundationRelationshipList>[data-learn-relationship="true"]').length===66);
    console.log('LEARN_ANGLE_HARMONIC_WINDOW_PASS',width,phase);
    if(mobile)assert.equal(await lab.evaluate(n=>n.parentElement.id),'skyFoundationComparison');
    console.log('LEARN_HOUSE_GEOMETRY_PASS',width,JSON.stringify(layout));
  } finally { await learnPage.close(); }
}

const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
const SIGNS=['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
const placement=(name,longitude)=>{const value=((longitude%360)+360)%360,sign=Math.floor(value/30),within=value-sign*30;return{name,longitude:value,sign:SIGNS[sign],degree:Math.floor(within),minute:Math.floor((within%1)*60),second:0}};
function sky(name,offset){const asc=(168.38+offset)%360,cusps=Array.from({length:12},(_,i)=>(asc+i*30)%360),raw={Sun:195,Moon:118.42,Mercury:206.17,Venus:169.88,Mars:167.87,Jupiter:307.15,Saturn:235.57,Uranus:254.85,Neptune:271.02,Pluto:213.88,Ascendant:168.38,Descendant:348.38,Midheaven:76.28,IC:256.28,Chiron:74.48,'North Node':40.3,'South Node':220.3,Lilith:44.23,'Part of Fortune':244.97,Vertex:330.33};return{name,houseSystem:'equal-house',houseCusps:cusps,calcProfile:{houseCusps:cusps,houseSystem:'equal-house'},placements:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,placement(k,v+offset)]))}}
await page.addInitScript(({a,b})=>{localStorage.setItem('relphiSkyChartA',JSON.stringify(a));localStorage.setItem('relphiSkyChartB',JSON.stringify(b));localStorage.setItem('relphiSkyChartLastModeV1','comparison')},{a:sky('Sky A',0),b:sky('Sky B',6)});
await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
await page.waitForFunction(()=>document.getElementById('skyFoundationRoot')?.getAttribute('aria-busy')==='false',{timeout:30000});
await page.waitForFunction(()=>document.querySelectorAll('#skyFoundationWheelMount [data-interactive="aspect"]').length>0,{timeout:30000});
const lines=page.locator('#skyFoundationWheelMount [data-interactive="aspect"]:not(.sky-foundation-aspect-hit)');
const line=lines.first();
const identity=await line.evaluate(n=>[n.dataset.leftSky,n.dataset.leftPlacement,n.dataset.aspect,n.dataset.rightSky,n.dataset.rightPlacement].join(':'));
const bounds=await line.boundingBox();assert.ok(bounds,'Aspect line has geometry');
await line.dispatchEvent('click');
assert.equal(await page.locator('#skyFoundationWheelMount .sky-foundation-wheel.has-isolation').count(),1,'aspect click must isolate');
assert.ok(await page.locator('#skyFoundationWheelMount [data-focus-piece="aspect"].is-kept').count()>0,'an aspect must remain illuminated');
await line.dispatchEvent('click');
assert.equal(await page.locator('#skyFoundationWheelMount .sky-foundation-wheel.has-isolation').count(),0,'second click must clear');
const house=page.locator('#skyFoundationWheelMount [data-interactive="house"]').first();
await house.evaluate(node=>{node.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window}));});
assert.equal(await page.locator('#skyFoundationWheelMount .sky-foundation-wheel.has-isolation').count(),1,'house must isolate');
assert.ok(await page.locator('#skyFoundationWheelMount [data-focus-piece="house"].is-kept').count()>0,'house must stay lit');
await page.locator('#skyFoundationWheelMount .sky-foundation-wheel').evaluate(node=>node.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,view:window})));
assert.equal(await page.locator('#skyFoundationWheelMount .sky-foundation-wheel.has-isolation').count(),0,'empty wheel click must clear');

/* Physical touch, not dispatchEvent: detect tappable pixels from hit testing on
   the rendered SVG, then use Chromium's touchscreen on those pixels. */
await page.locator('#skyFoundationWheelMount .sky-foundation-wheel').scrollIntoViewIfNeeded();
await page.evaluate(()=>window.addEventListener('relphi:sky-foundation-filter-changed',e=>{window.__mobileTestLastFilter=e.detail?.state}));
const findTouchPoint=async(kind,scope=null)=>page.evaluate(({kind,scope})=>{
  const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel');
  const nodes=[...wheel.querySelectorAll('[data-interactive="'+kind+'"]')].filter(node=>node.getClientRects().length&&!node.classList.contains('sky-foundation-aspect-hit'));
  const width=window.innerWidth,height=window.innerHeight;
  const markers=[...wheel.querySelectorAll('[data-layer="placements"] [data-interactive="placement"]')].map(n=>n.getBoundingClientRect()).filter(r=>r.width>0&&r.height>0);
  for(const node of nodes){
    const rect=node.getBoundingClientRect(),minX=Math.max(2,rect.left),maxX=Math.min(width-2,rect.right),minY=Math.max(2,rect.top),maxY=Math.min(height-2,rect.bottom);
    if(minX>=maxX||minY>=maxY)continue;
    for(let iy=1;iy<=9;iy++)for(let ix=1;ix<=9;ix++){
      const x=minX+(maxX-minX)*ix/10,y=minY+(maxY-minY)*iy/10;
      const top=document.elementFromPoint(x,y)?.closest?.('[data-interactive]');
      if(top?.dataset.interactive!==kind)continue;
      if(kind==='aspect'&&scope&&top.dataset.relationshipMode!==scope)continue;
      if(kind==='house'){
        // Chromium intentionally touch-adjusts a finger toward nearby glyphs.
        // Do not call a glyph-targeting gesture a failed house-sector tap.
        const nearGlyph=markers.some(r=>x>=r.left-25&&x<=r.right+25&&y>=r.top-25&&y<=r.bottom+25);
        if(nearGlyph)continue;
        const slot=top.dataset.sky,h=top.dataset.house;
        const eligible=[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')]
          .some(line=>line.dataset.leftSky===slot&&line.dataset.leftHouse===h||line.dataset.rightSky===slot&&line.dataset.rightHouse===h);
        if(!eligible)continue;
      }
      if(kind==='sign'){
        const sign=top.dataset.sign;
        const eligible=[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')]
          .some(line=>(line.dataset.leftSign===sign||line.dataset.rightSign===sign)&&getComputedStyle(line).display!=='none');
        if(!eligible)continue;
      }
      if(kind==='aspect'&&(!top.dataset.leftPlacement||!top.dataset.rightPlacement))continue;
      return{x,y,sky:top.dataset.sky,house:top.dataset.house,sign:top.dataset.sign,
        leftSky:top.dataset.leftSky,left:top.dataset.leftPlacement,aspect:top.dataset.aspect,
        rightSky:top.dataset.rightSky,right:top.dataset.rightPlacement};
    }
  }
  return null;
},{kind,scope});
const focus=()=>page.evaluate(()=>{
 const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel');
 return{active:wheel?.classList.contains('has-isolation'),
 selected:[...wheel.querySelectorAll('[data-interactive].is-selected')].map(n=>({kind:n.dataset.interactive,sky:n.dataset.sky,house:n.dataset.house,sign:n.dataset.sign,aspect:n.dataset.aspect,left:n.dataset.leftPlacement,right:n.dataset.rightPlacement})),
 keptAspects:[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect.is-kept:not(.sky-foundation-aspect-hit)')].map(n=>({aspect:n.dataset.aspect,left:n.dataset.leftPlacement,right:n.dataset.rightPlacement,leftSky:n.dataset.leftSky,rightSky:n.dataset.rightSky,leftHouse:n.dataset.leftHouse,rightHouse:n.dataset.rightHouse,leftSign:n.dataset.leftSign,rightSign:n.dataset.rightSign,hidden:getComputedStyle(n).display==='none'})),
 keptEndpoints:[...wheel.querySelectorAll('[data-layer="placements"] > g.is-kept')].map(n=>n.dataset.sky+':'+n.dataset.placement),
 dimmedVisible:[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.is-kept):not(.sky-foundation-aspect-hit)')].filter(n=>getComputedStyle(n).display!=='none').length,
 eligibleHidden:[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.is-kept):not(.sky-foundation-aspect-hit)')].filter(n=>!['sky-chart-orb-hidden','sky-orb-filter-hidden','sky-chart-filter-hidden','sky-chart-multiselect-hidden','sky-chart-aspect-multiselect-hidden','sky-chart-house-multiselect-hidden','sky-chart-sign-filter-hidden','sky-chart-semantic-hidden'].some(c=>n.classList.contains(c))&&getComputedStyle(n).display==='none').length};
});
await page.evaluate(()=>{window.__focusTrace=[];window.addEventListener('relphi:sky-foundation-filter-changed',e=>{window.__focusTrace.push({event:'filter',state:e.detail?.state});});for(const type of ['click','pointerdown','pointerup','pointercancel'])window.addEventListener(type,e=>window.__focusTrace.push({event:type,kind:e.target.closest?.('[data-interactive]')?.dataset.interactive,what:e.target.closest?.('[data-interactive]')?.getAttribute('aria-label'),trusted:e.isTrusted,pointer:e.pointerType}),true);});
// Wheel exploration must not mutate the user's explicit House or Zodiac Signs
// checkbox selections. These are filters, not alternate owners of tap state.
await page.waitForFunction(()=>document.querySelectorAll('#skyChartHousePopover [data-house-choice]').length>=24,{timeout:10000});
await page.waitForFunction(()=>document.querySelectorAll('#skyChartZodiacFilterMenu .sky-chart-zodiac-filter-row input[type="checkbox"]').length===12,{timeout:10000});
const filterSnapshot=()=>page.evaluate(()=>({
  houses:[...document.querySelectorAll('#skyChartHousePopover [data-house-choice]')]
    .map(input=>[input.dataset.houseChoice,input.dataset.houseScope,input.dataset.houseTarget,String(input.checked)].join(':')).sort(),
  signs:[...document.querySelectorAll('#skyChartZodiacFilterMenu .sky-chart-zodiac-filter-row input[type="checkbox"]')]
    .map(input=>input.value+':'+String(input.checked)).sort()
}));
const initialFilters=await filterSnapshot();
assert.ok(initialFilters.houses.length>=24,'House filter checkboxes must be present before wheel taps');
assert.equal(initialFilters.signs.length,12,'all Zodiac Signs filter checkboxes must be present');

const touchAspect=await findTouchPoint('aspect');
assert.ok(touchAspect,'a real aspect stroke must be hit-testable on mobile');
await page.touchscreen.tap(touchAspect.x,touchAspect.y);
await page.waitForTimeout(850);
let state=await focus();
console.log('FIRST ASPECT TOUCH TRANSITIONS',touchAspect,state.selected,await page.evaluate(()=>window.__focusTrace.slice(-15)));
assert.ok(state.active,'touch aspect must persist after finger release and compatibility-click delay');
assert.ok(state.keptAspects.length>0,'touch aspect must keep an aspect line');
assert.ok(state.keptEndpoints.length>=2,'touch aspect must keep both endpoints');
assert.equal(state.eligibleHidden,0,'unmatched eligible lines must remain visible but dimmed (orb-excluded lines may stay hidden)');
console.log('Touch aspect: persistent selection and endpoints verified');
await page.touchscreen.tap(touchAspect.x,touchAspect.y);
await page.waitForTimeout(250);
state=await focus();
console.log('SECOND ASPECT TAP STATE',touchAspect,state.selected,state.keptAspects.slice(0,3));
assert.equal(state.active,false,'touching the selected aspect a second time clears');
await page.evaluate(()=>{window.__touchTrace=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>{if(e.clientX>240&&e.clientX<300&&e.clientY>380&&e.clientY<430)window.__touchTrace.push({type,phase:'capture',kind:e.target.closest?.('[data-interactive]')?.dataset.interactive,what:e.target.closest?.('[data-interactive]')?.getAttribute('aria-label'),trusted:e.isTrusted,pointer:e.pointerType,x:e.clientX,y:e.clientY})},true)});
const touchHouse=await findTouchPoint('house');
assert.ok(touchHouse,'a house sector with eligible aspects must be hit-testable on mobile');
await page.touchscreen.tap(touchHouse.x,touchHouse.y);
await page.waitForTimeout(850);
state=await focus();
assert.ok(state.active,'touch house must persist after release');
console.log('HOUSE COMPARE DEBUG',touchHouse,JSON.stringify({active:state.active,selected:state.selected,keptAspects:state.keptAspects.length}),await page.evaluate(({x,y})=>({last:window.__mobileTestLastFilter,hit:document.elementFromPoint(x,y)?.outerHTML.slice(0,220),trace:window.__touchTrace}),touchHouse));
assert.ok(state.selected.some(n=>n.kind==='house'&&n.sky===touchHouse.sky&&n.house===touchHouse.house),'correct house must be selected');
assert.deepEqual(await filterSnapshot(),initialFilters,'wheel House selection must not change explicit House or Zodiac Signs filters');
assert.ok(state.keptAspects.some(n=>n.leftSky===touchHouse.sky&&n.leftHouse===touchHouse.house||n.rightSky===touchHouse.sky&&n.rightHouse===touchHouse.house),'house must keep matching lines');
console.log('Touch house: matching lines including conjunctions verified');
const touchSign=await findTouchPoint('sign');
assert.ok(touchSign,'a sign sector must be hit-testable on mobile');
await page.touchscreen.tap(touchSign.x,touchSign.y);
await page.waitForTimeout(850);
state=await focus();
assert.ok(state.active,'touch sign must persist after release');
assert.ok(state.selected.some(n=>n.kind==='sign'&&n.sign===touchSign.sign),'touch sign replaces house selection');
assert.deepEqual(await filterSnapshot(),initialFilters,'wheel Sign selection must not change explicit House or Zodiac Signs filters');
assert.ok(state.keptAspects.some(n=>n.leftSign===touchSign.sign||n.rightSign===touchSign.sign),'sign must keep its matching aspect lines');
console.log('Touch sign: replacement and matching lines verified');
const whitespace=await page.evaluate(()=>{
 const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel'),svg=wheel.matches('svg')?wheel:wheel.querySelector('svg');
 const r=svg.getBoundingClientRect();
 for(let iy=2;iy<=18;iy++)for(let ix=2;ix<=18;ix++){
   const x=r.left+r.width*ix/20,y=r.top+r.height*iy/20;
   if(x<2||y<2||x>innerWidth-2||y>innerHeight-2)continue;
   const node=document.elementFromPoint(x,y);
   if(wheel.contains(node)&&!node.closest?.('[data-interactive]'))return{x,y};
 }
 return null;
});
assert.ok(whitespace,'a blank point within the wheel must exist');
await page.touchscreen.tap(whitespace.x,whitespace.y);
await page.waitForTimeout(250);
state=await focus();
assert.equal(state.active,false,'touching blank wheel space must clear isolation');
assert.equal(state.keptAspects.length,0,'blank wheel clear removes kept marks');
assert.deepEqual(await filterSnapshot(),initialFilters,'clearing wheel exploration must leave explicit filter selections unchanged');
console.log('Touch whitespace: cleared without hiding wheel verified');


/* Verify explicit replacements and toggle-off are exact, across all three
   relationship scopes, not just the A-A stroke first hit by the finger. */
const scopeCounts=await page.evaluate(()=>{
 const wheel=document.querySelector('#skyFoundationWheelMount .sky-foundation-wheel');
 return Object.fromEntries(['A-A','A-B','B-B'].map(mode=>[mode,[...wheel.querySelectorAll('[data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')].filter(n=>n.dataset.relationshipMode===mode).length]));
});
console.log('Rendered relationship scopes',scopeCounts);
assert.ok(scopeCounts['A-A']>0,'A-A wheel geometry must exist');
assert.ok(scopeCounts['A-B']>0,'A-B wheel geometry must exist with two skies');
assert.ok(scopeCounts['B-B']>0,'B-B wheel geometry must exist with two skies');

const activateScope=async(mode)=>{
  const hit=await findTouchPoint('aspect',mode);
  if(!hit)console.log('SCOPE HIT DIAGNOSTIC',mode,await page.evaluate(mode=>{const nodes=[...document.querySelectorAll('#skyFoundationWheelMount [data-layer="aspects"] > line.sky-foundation-aspect:not(.sky-foundation-aspect-hit)')].filter(n=>n.dataset.relationshipMode===mode);return {count:nodes.length,visible:nodes.filter(n=>getComputedStyle(n).display!=='none').length,clickable:nodes.filter(n=>getComputedStyle(n).pointerEvents!=='none').length,examples:nodes.slice(0,5).map(n=>({style:n.getAttribute('style'),class:n.getAttribute('class'),hidden:n.hidden,rect:n.getBoundingClientRect().toJSON(),index:n.dataset.relationIndex}))}},mode));
  assert.ok(hit,'a physical '+mode+' aspect stroke must be hit-testable on mobile');
  await page.touchscreen.tap(hit.x,hit.y);
  await page.waitForTimeout(850);
  const selection=await focus();
  const identity=[hit.leftSky,hit.left,hit.aspect,hit.rightSky,hit.right].join('|');
  assert.ok(selection.active,mode+' physical touch must lock isolation');
  assert.ok(selection.keptAspects.some(n=>[n.leftSky,n.left,n.aspect,n.rightSky,n.right].join('|')===identity),mode+' correct line must be kept');
  for(const endpoint of [hit.leftSky+':'+hit.left,hit.rightSky+':'+hit.right])assert.ok(selection.keptEndpoints.includes(endpoint),mode+' must keep '+endpoint);
  assert.ok(selection.keptAspects.every(n=>[n.leftSky,n.left,n.aspect,n.rightSky,n.right].join('|')===identity),mode+' touch must isolate exact relationship');
  console.log(mode+' physical relationship selection verified');
  return {id:identity,hit};
};
const aa=await activateScope('A-A');
const ab=await activateScope('A-B');
assert.notEqual(aa.id,ab.id,'A-B touch must replace A-A without residual endpoints');
const bb=await activateScope('B-B');
assert.notEqual(ab.id,bb.id,'B-B touch must replace A-B without residual endpoints');
console.log('Exact A-A, A-B and B-B replacement verified');

// Keyboard interaction must use the same authoritative lock and toggle logic.
const keyboardHouse=page.locator('#skyFoundationWheelMount [data-interactive="house"][data-sky="B"][data-house="2"]').first();
await keyboardHouse.focus();
await page.keyboard.press('Enter');
state=await focus();
assert.ok(state.active&&state.selected.some(n=>n.kind==='house'&&n.sky==='B'&&n.house==='2'),'Enter activates Sky B house');
await page.keyboard.press('Enter');
state=await focus();
assert.equal(state.active,false,'second Enter clears the same Sky B house');
console.log('Keyboard House activation and toggle-off verified');

// A dragged finger must not trigger click selection on pointerup.
const gesture=await findTouchPoint('house');
assert.ok(gesture,'touch drag needs an available house sector');
const session=await page.context().newCDPSession(page);
await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:gesture.x,y:gesture.y}]});
await session.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:gesture.x+30,y:gesture.y+34}]});
await session.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
await page.waitForTimeout(850);
state=await focus();
assert.equal(state.active,false,'a finger drag must not turn into a persistent wheel selection');
console.log('Touch pan threshold verified');

assert.deepEqual(errors,[],'no browser errors');
console.log('Sky Chart mobile interaction browser smoke test passed',identity);
await browser.close();
