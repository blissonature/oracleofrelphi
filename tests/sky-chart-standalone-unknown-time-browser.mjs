import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const placement=(name,longitude)=>({name,longitude});
const unknownSky={
  name:'Unknown-time standalone',
  houseSystem:'none',
  houseCusps:[],
  calcProfile:{
    timeUnknown:true,
    houseSystem:'none',
    houseCusps:[],
    cusps:[],
    dateTime:'1940-04-15',
    moonRange:{
      start:{name:'Moon',longitude:100.5},
      end:{name:'Moon',longitude:113.25}
    }
  },
  placements:{
    Sun:placement('Sun',25),
    Mercury:placement('Mercury',62),
    Venus:placement('Venus',78),
    Mars:placement('Mars',347),
    Jupiter:placement('Jupiter',18),
    Saturn:placement('Saturn',95),
    Uranus:placement('Uranus',210),
    Neptune:placement('Neptune',258),
    Pluto:placement('Pluto',188),
    'North Node':placement('North Node',232),
    'South Node':placement('South Node',52),
    Chiron:placement('Chiron',7),
    Lilith:placement('Lilith',355)
  }
};

const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:1440,height:1000}});
const errors=[];
page.on('pageerror',error=>errors.push(error.message));
page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});

await page.addInitScript(sky=>{
  localStorage.setItem('relphiSkyChartA',JSON.stringify(sky));
  localStorage.removeItem('relphiSkyChartB');
  localStorage.setItem('relphiSkyChartLastModeV1','single');
},unknownSky);

await page.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'networkidle'});
await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]',{timeout:20000});
await page.waitForFunction(()=>document.querySelector('#skyFoundationWheelMount>svg[data-single-sky="A"]')?.dataset.wheelGeometry==='standalone-unknown-time',{timeout:20000});
await page.waitForTimeout(250);

const state=await page.evaluate(()=>{
  const wheel=document.querySelector('#skyFoundationWheelMount>svg[data-single-sky="A"]');
  const spec=window.RelphiSkyWheelSpec;
  const placements=[...wheel.querySelectorAll('[data-layer="placements"]>g[data-sky="A"][data-placement]:not([data-angle-axis="true"])')];
  const zodiacPaths=[...wheel.querySelectorAll('[data-layer="zodiac"] .sky-foundation-sign-sector')];
  const outlines=[...wheel.querySelectorAll('[data-layer="outlines"] .sky-foundation-ring')].map(node=>Number(node.getAttribute('r')));
  return{
    geometry:wheel.dataset.wheelGeometry,
    ringOrder:wheel.dataset.ringOrder,
    inner:Number(wheel.dataset.singleSkyInnerRadius),
    outer:Number(wheel.dataset.singleSkyOuterRadius),
    placementLane:Number(wheel.dataset.singleSkyPlacementLane),
    signGlyphLane:Number(wheel.dataset.singleSkySignGlyphLane),
    ordinaryZodiacInner:Number(spec.comparison.zodiac.inner),
    ordinaryZodiacOuter:Number(spec.comparison.zodiac.outer),
    placementBubbleRadius:Number(spec.comparison.placementBubbleRadius),
    houseSectors:wheel.querySelectorAll('[data-layer="a-houses"] .sky-foundation-house-sector').length,
    houseNumbers:wheel.querySelectorAll('[data-layer="a-houses"] .sky-foundation-house-number').length,
    anglePlacements:wheel.querySelectorAll('[data-layer="placements"] [data-angle-axis="true"]').length,
    signs:zodiacPaths.length,
    outlines,
    moonRange:wheel.querySelectorAll('.sky-foundation-moon-range').length,
    placementLanes:placements.map(node=>Number(node.dataset.placementLane)),
    placementMedallions:placements.map(node=>({present:!!node.querySelector('.relphi-glyph-bubble>circle'),radius:Number(node.querySelector('.relphi-glyph-bubble>circle')?.getAttribute('r')||0)})),
    placementCount:placements.length,
    background:[...wheel.children].filter(node=>node.tagName?.toLowerCase()==='circle'&&node.dataset?.wheelBackground).map(node=>({mode:node.dataset.wheelBackground,r:Number(node.getAttribute('r')),stroke:node.getAttribute('stroke')})),
    viewBox:wheel.getAttribute('viewBox')
  };
});

assert.equal(state.geometry,'standalone-unknown-time');
assert.equal(state.ringOrder,'A-zodiac-expanded-placements-inner-edge');
assert.equal(state.houseSectors,0,'Unknown-time standalone must not paint house sectors.');
assert.equal(state.houseNumbers,0,'Unknown-time standalone must not paint house numbers.');
assert.equal(state.anglePlacements,0,'Unknown-time standalone must not paint chart angles.');
assert.equal(state.signs,12,'Unknown-time standalone must keep all twelve zodiac sectors.');
assert.ok(state.inner<state.ordinaryZodiacInner,'The zodiac must expand inward into the unavailable house territory.');
assert.ok(state.outer>state.ordinaryZodiacOuter,'Unknown-time zodiac color must extend beyond the ordinary zodiac edge into the placement zone.');
assert.ok(Math.abs((state.outer-state.ordinaryZodiacOuter)-state.placementBubbleRadius)<1,'The colored extension should cover approximately one placement-bubble radius.');
assert.ok(state.placementLane<state.outer&&state.placementLane>state.signGlyphLane,'The primary placement lane must sit just inside the zodiac outer edge, beyond the sign glyph lane.');
assert.ok(Math.abs(state.signGlyphLane-(state.inner+state.outer)/2)<0.5,'Unknown-time sign glyphs must sit at the zodiac-band midpoint.');
assert.ok(state.placementCount>0,'The fixture must render planetary placements.');
assert.ok(state.placementLanes.every(value=>Number.isFinite(value)&&value<state.outer&&value>state.signGlyphLane),'The collision pass must preserve the inside-edge placement lane.');
assert.ok(state.placementMedallions.every(item=>item.present&&item.radius>0),'Unknown-time placements must retain the canonical inscribed placement circles for optical centering and scale.');
assert.ok(Math.abs((state.outer-state.placementLane)-36)<0.75,'Unknown-time placement lane must preserve the canonical 36-unit radial leader gap.');
assert.equal(state.outlines.length,2,'Unknown-time standalone should draw only the two zodiac boundaries.');
assert.deepEqual(state.background,[{mode:'unknown-time-center',r:state.inner,stroke:'none'}],'Unknown-time standalone must not paint a full white background rim outside the zodiac.');
assert.ok(state.moonRange>0,'Unknown-time standalone must keep the Moon range.');
const relevantErrors=errors.filter(text=>/Sky Chart foundation render failed|standalone unknown-time|unknown-time composition/i.test(text));
assert.deepEqual(relevantErrors,[]);

// The synthetic Moon range must participate in the same isolation as ordinary placements.
const moonFocus=await page.evaluate(()=>{
  const wheel=document.querySelector('#skyFoundationWheelMount>svg[data-single-sky="A"]');
  const moon=wheel.querySelector('[data-layer="placements"] [data-placement="moon-range"]');
  const fragments=[...wheel.querySelectorAll('[data-layer="leaders"] [data-placement="moon-range"]')];
  const api=window.RelphiSkyFoundationInteractions;
  const before={piece:moon?.dataset.focusPiece,fragments:fragments.map(n=>n.dataset.focusPiece)};
  api.toggleWheel({kind:'placement',sky:'A',value:'pluto'});
  const result={...before,dimmed:getComputedStyle(moon).opacity,fragmentOpacity:fragments.map(n=>getComputedStyle(n).opacity)};
  api.clearWheel();
  result.restored=getComputedStyle(moon).opacity;
  return result;
});
assert.equal(moonFocus.piece,'placement','Unknown-time Moon range must register as a focusable placement.');
assert.ok(moonFocus.fragments.every(x=>x==='leader'),'Unknown-time Moon range boundaries must be focus-controlled.');
assert.ok(Number(moonFocus.dimmed)<.2,'Unknown-time Moon must dim when unrelated Pluto is selected: '+JSON.stringify(moonFocus));
assert.ok(moonFocus.fragmentOpacity.every(x=>Number(x)<.2),'Unknown-time Moon range lines must dim with its symbol.');
assert.ok(Number(moonFocus.restored)>.9,'Unknown-time Moon must restore after clearing focus.');
await page.screenshot({path:'sky-chart-standalone-unknown-time.png',fullPage:true});
// Comparison regression: range boundaries are not ordinary placement leaders.
// Check actual SVG geometry, not just metadata, after interaction annotation.
for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  const compare=await browser.newPage({viewport});
  const second=structuredClone(unknownSky);
  second.name='Unknown-time B';
  second.calcProfile.moonRange={start:placement('Moon',354),end:placement('Moon',7)};
  await compare.addInitScript(({a,b})=>{
    localStorage.setItem('relphiSkyChartA',JSON.stringify(a));
    localStorage.setItem('relphiSkyChartB',JSON.stringify(b));
    sessionStorage.setItem('relphiSkyChartLastModeV1','comparison');
  },{a:unknownSky,b:second});
  await compare.goto('http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
  await compare.waitForFunction(()=>document.querySelector('#skyFoundationWheelMount>svg[data-house-geometry="none"]')?.querySelectorAll('.sky-foundation-moon-range').length===2);
  await compare.waitForTimeout(500);
  for(const focus of [false,true,false]){
    const result=await compare.evaluate(focus=>{
      const api=window.RelphiSkyFoundationInteractions;
      if(focus)api.toggleWheel({kind:'placement',sky:'A',value:'pluto'});else api.clearWheel();
      const w=document.querySelector('#skyFoundationWheelMount>svg'),c=window.RelphiSkyWheelSpec.comparison.center;
      const angle=(x,y)=>((Math.atan2(y-c.y,x-c.x)*180/Math.PI+180)%360+360)%360;
      const distance=(a,b)=>Math.abs(((a-b+540)%360)-180);
      return ['A','B'].map(slot=>{
        const select=(cls)=>[...w.querySelectorAll(cls+'[data-sky="'+slot+'"]')];
        const arcs=select('.sky-foundation-moon-range'),ticks=select('.sky-foundation-moon-range-boundary'),leaders=select('.sky-foundation-moon-range-leader');
        const expected=slot==='A'?[100.5,113.25]:[354,7];
        const mid=(expected[0]+((expected[1]-expected[0]+360)%360)/2)%360;
        const at=(n,k)=>angle(Number(n.getAttribute('x'+k)),Number(n.getAttribute('y'+k)));
        return {slot,counts:[arcs.length,ticks.length,leaders.length],identity:[...ticks,...leaders].every(n=>n.dataset.placement==='moon-range'),boundaries:ticks.map(n=>Math.min(...expected.map(e=>Math.max(distance(at(n,1),e),distance(at(n,2),e))))),midpoints:leaders.map(n=>distance(at(n,2),mid))};
      });
    },focus);
    for(const item of result){
      assert.deepEqual(item.counts,[1,2,1],JSON.stringify(item));
      assert.ok(item.identity,JSON.stringify(item));
      assert.ok([...item.boundaries,...item.midpoints].every(v=>v<.05),JSON.stringify(item));
    }
  }
  await compare.close();
}

await browser.close();
console.log('Standalone unknown-time composition passed.');
