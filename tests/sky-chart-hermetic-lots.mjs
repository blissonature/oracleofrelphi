import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import path from 'node:path';
const cusps=[165,195,225,255,285,315,345,15,45,75,105,135];
const a={name:'Natal fixture',calcProfile:{instant:'1990-10-08T12:00:00Z',dateTime:'1990-10-08T12:00',latitude:40,longitude:170,location:'Birthplace',timeZone:'UTC',houseSystem:'porphyry',houseCusps:cusps},houseCusps:cusps,placements:Object.fromEntries(Object.entries({Ascendant:165,Midheaven:75,Sun:196,Moon:118,Mercury:185,Venus:170,Mars:169,Jupiter:307,Saturn:235}).map(([name,longitude])=>[name,{name,longitude}]))};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
try{
 for(const width of [1280,390]){
 const mobile=width===390,page=await browser.newPage({viewport:{width,height:900},isMobile:mobile,hasTouch:mobile});
 page.setDefaultTimeout(25000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://**/*',r=>r.request().url().includes('luxon')?r.fulfill({path:path.resolve('node_modules/luxon/build/global/luxon.min.js')}):r.request().url().includes('suncalc')?r.fulfill({path:path.resolve('node_modules/suncalc/suncalc.js')}):r.abort());
 await page.addInitScript(a=>{sessionStorage.setItem('relphiSkyChartLastModeV1','single');sessionStorage.setItem('relphiSkyChartA',JSON.stringify(a))},a);
 await page.goto(process.env.RELPHI_TEST_URL||'http://127.0.0.1:4173/sky-chart.html',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#skyFoundationRoot[aria-busy="false"]');
 const act=l=>mobile?l.tap():l.click();
 const card=page.locator('#skyFoundationA'),check=card.locator('[data-show-hermetic-lots="A"]');
 const glyphs={'part-of-spirit':'PS','part-of-eros':'PE','part-of-necessity':'PNc','part-of-courage':'PC','part-of-victory':'PV','part-of-nemesis':'PNm'};
 const placement=id=>page.locator('#skyFoundationWheelMount [data-layer=placements] [data-sky=A][data-placement="'+id+'"]');
 assert.equal(await placement('part-of-fortune').count(),1);
 assert.equal(await placement('part-of-spirit').count(),0);
 if(!await check.isVisible())await act(card.locator('[data-sky-drawer-tab=placements]'));
 await act(check);
 await placement('part-of-spirit').waitFor();
 const values=await page.evaluate(()=>{
  const sky=JSON.parse(sessionStorage.relphiSkyChartA),points=window.RelphiSkyCardHitsStructure.calculationPoints(sky);
  return window.RelphiSkyCalculations.lots(points).map(lot=>({id:lot.id,want:lot.longitude,actual:Object.values(sky.placements).find(p=>window.RelphiGlyphRegistry.resolve(p.glyphId||p.name)?.id===lot.id)?.longitude}));
 });
 for(const v of values)assert.ok(Math.abs(v.actual-v.want)<1e-7,JSON.stringify(v));
 const vertexFont=await placement('vertex').locator('text.relphi-canonical-glyph').evaluate(n=>getComputedStyle(n).fontSize);
 for(const [id,label] of Object.entries(glyphs)){
   const host=placement(id);assert.equal(await host.count(),1);
   const bounds=await host.evaluate(async n=>{
     const text=n.querySelector('text.relphi-canonical-glyph'),circle=n.querySelector('circle'),r=+circle.getAttribute('r')-(+circle.getAttribute('stroke-width')/2);
     // Measure visible ink, not the font's ascent/descent rectangle. Rendering
     // the actual canonical node at high resolution preserves its letter shapes.
     const size=704,units=44,svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
     svg.setAttribute('viewBox','-22 -22 44 44');svg.setAttribute('width',size);svg.setAttribute('height',size);
     const clone=text.cloneNode(true),computed=getComputedStyle(text);
     clone.style.fontFamily=computed.fontFamily;clone.style.fontSize=computed.fontSize;clone.style.fontWeight=computed.fontWeight;clone.style.letterSpacing=computed.letterSpacing;
     svg.append(clone);
     const image=new Image();image.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));await image.decode();
     const canvas=document.createElement('canvas');canvas.width=canvas.height=size;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
     const data=ctx.getImageData(0,0,size,size).data;
     let inkRadius=0,inkPixels=0;
     for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(data[(y*size+x)*4+3]>64){inkPixels++;inkRadius=Math.max(inkRadius,Math.hypot((x+.5-size/2)*units/size,(y+.5-size/2)*units/size))}
     return {text:text.textContent,font:text.style.fontFamily,weight:text.style.fontWeight,fontSize:computed.fontSize,tracking:computed.letterSpacing,compressed:text.hasAttribute('textLength')||text.getAttribute('transform')?.includes('scale'),inkRadius,inkPixels,r};
   });
   console.log(width,id,bounds);
   assert.equal(bounds.text,label);assert.match(bounds.font,/Arial/);assert.equal(bounds.weight,'700');assert.equal(bounds.fontSize,vertexFont);
   assert.ok(!bounds.compressed,'Letter outlines must not be compressed');
   assert.ok(bounds.inkPixels>0&&bounds.inkRadius<=bounds.r-.25,'Visible glyph ink must fit inside the circle: '+JSON.stringify(bounds));
 }
 // Every Lot uses the same wheel selection and nearest-corner Vocab label.
 for(const id of Object.keys(glyphs)){
   const host=placement(id);
   await host.scrollIntoViewIfNeeded();
   const expectedCorner=await host.evaluate(n=>{const b=n.getBoundingClientRect(),w=n.closest('svg').getBoundingClientRect();return ((b.top+b.bottom)/2<w.top+w.height/2?'top':'bottom')+'-'+((b.left+b.right)/2<w.left+w.width/2?'left':'right')});
   await act(host);
   const label=page.locator('#skyFoundationWheelMount > .sky-wheel-sector-description');
   await label.waitFor({state:'visible'});
   assert.equal(await label.locator('strong').textContent(),await page.evaluate(id=>window.RelphiGlyphRegistry.get(id).name,id));
   assert.equal(await label.getAttribute('data-corner'),expectedCorner);
   assert.ok((await label.locator('span').textContent()).length>0);
   await act(host);
   await label.waitFor({state:'hidden'});
 }
 const order=await card.locator('.sky-foundation-ledger').evaluate(n=>[...n.children].sort((a,b)=>Number(getComputedStyle(a).order)-Number(getComputedStyle(b).order)).map(x=>x.dataset.placementSection||x.dataset.canonicalLedgerIdentity));
 assert.ok(order.indexOf('hermetic-lots')>order.indexOf('ic'));
 assert.ok(order.indexOf('part-of-fortune')>order.indexOf('hermetic-lots'));
 assert.ok(order.indexOf('part-of-spirit')>order.indexOf('part-of-fortune'));
 await page.waitForFunction(()=>[...document.querySelectorAll('.sky-foundation-relationship-row')].some(n=>[n.dataset.leftPlacement,n.dataset.rightPlacement].includes('part-of-spirit')));
 // The same checkbox removes the six additional points and their relationships.
 await act(check);
 await placement('part-of-spirit').waitFor({state:'detached'});
 await page.waitForFunction(()=>![...document.querySelectorAll('.sky-foundation-relationship-row')].some(n=>[n.dataset.leftPlacement,n.dataset.rightPlacement].includes('part-of-spirit')));
 assert.equal(await placement('part-of-fortune').count(),1);
 const calc=page.locator('[data-calculate-invitation]');
 await act(calc.locator('summary'));await act(calc.locator('[data-method="lots"]'));
 await act(calc.locator('[type=submit]'));
 assert.equal(await calc.locator('.sky-calculation-row').count(),7);
 assert.equal(await calc.locator('[data-relphi-inline-glyph="part-of-fortune"]').count(),1);
 await act(calc.getByRole('button',{name:'Show on wheel'}));
 await placement('part-of-spirit').waitFor();
 assert.equal(await check.isChecked(),true);
 await act(calc.locator('summary'));
 const rows=page.locator('.sky-foundation-relationship-row');
 assert.ok(await rows.count()>0);
 const filter=page.locator('[data-placement-filter="combined"]');
 const filterToggle=filter.locator('button').first();
 await act(filterToggle);
 await page.locator('[data-placement-list-item="hermetic-lots"]').waitFor();
 assert.equal(await page.locator('[data-placement-list-item="part-of-spirit"]').count(),1);
 await act(filterToggle);
 assert.deepEqual(errors,[]);
 console.log('PASS',width);await page.close();
 }
}finally{await browser.close()}
