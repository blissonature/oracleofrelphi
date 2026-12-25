import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const url=process.env.RELPHI_TEST_URL||'http://127.0.0.1:8000/glyphs.html';
const browser=await chromium.launch();
try{
 for(const width of [1280,390,320]){
  const page=await browser.newPage({viewport:{width,height:900},isMobile:width<700,hasTouch:width<700});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const assertRendered=async(selector)=>{
   await page.waitForFunction(sel=>{
    const svgs=[...document.querySelectorAll(sel)];
    return svgs.length>0&&svgs.every(s=>s.querySelector('[data-relphi-atomic-commit="true"]'));
   },selector,{timeout:45000});
   const failures=await page.locator(selector).evaluateAll(svgs=>svgs.flatMap(svg=>{
    const art=svg.querySelector('.relphi-canonical-glyph');
    const surround=getComputedStyle(svg.parentElement);
    if(surround.backgroundColor!=='rgba(0, 0, 0, 0)'||surround.borderRadius!=='0px'||parseFloat(surround.borderTopWidth)>0)
     return [{identity:svg.getAttribute('aria-label'),surround:'Unexpected outer frame'}];
    const bubble=svg.querySelector('.relphi-glyph-bubble>circle');
    const bg=getComputedStyle(bubble).fill;
    const nodes=art.matches('text')?[art]:[...art.querySelectorAll('path,circle,ellipse,rect,polygon,polyline,line,text')];
    const painted=nodes.some(n=>{
     const style=getComputedStyle(n);
     return style.visibility==='visible'&&style.display!=='none'&&Number(style.opacity)>0&&
       ((style.fill!=='none'&&style.fill!==bg&&Number(style.fillOpacity)>0)||
        (style.stroke!=='none'&&style.stroke!==bg&&Number(style.strokeOpacity)>0&&parseFloat(style.strokeWidth)>0));
    });
    const box=art.getBBox();
    return painted&&box.width>0&&box.height>0?[]:[{identity:svg.getAttribute('aria-label'),bg,color:getComputedStyle(art).color,painted,box:{width:box.width,height:box.height}}];
   }));
   assert.deepEqual(failures,[],'Every glyph must have visible, contrasting canonical ink');
  };
  await assertRendered('#glyphGrid .glyph-art svg');
  const count=await page.locator('#glyphGrid .glyph-art svg').count();
  assert.equal(count,await page.evaluate(()=>RelphiGlyphRegistry.entries.length));
  assert.ok(count>=100);
  await page.locator('#glyphCategory').selectOption('sign');
  await assertRendered('#glyphGrid .glyph-art svg');
  assert.equal(await page.locator('#glyphGrid .glyph-art svg').count(),12);
  await page.locator('#glyphSearch').fill('Virgo');
  await assertRendered('#glyphGrid .glyph-art svg');
  assert.equal(await page.locator('#glyphGrid .glyph-art svg').count(),1);
  await page.locator('#showFlash').click();
  await assertRendered('#flashArt svg');
  assert.equal(await page.locator('#flashName').textContent(),'Virgo');
  await page.locator('#glyphSearch').fill('');
  await page.locator('#glyphCategory').selectOption('hebrew');
  await assertRendered('#flashArt svg');
  const first=await page.locator('#flashName').textContent();
  await page.locator('#nextFlash').click();
  await assertRendered('#flashArt svg');
  assert.notEqual(await page.locator('#flashName').textContent(),first);
  await page.locator('#prevFlash').click();
  await assertRendered('#flashArt svg');
  assert.equal(await page.locator('#flashName').textContent(),first);
  await page.locator('#showBrowse').click();
  await assertRendered('#glyphGrid .glyph-art svg');
  assert.deepEqual(errors,[]);
  console.log('PASS '+width+'px: '+count+' contrasting canonical glyphs; filter, search and flashcard interactions');
  await page.close();
 }
}finally{await browser.close();}
