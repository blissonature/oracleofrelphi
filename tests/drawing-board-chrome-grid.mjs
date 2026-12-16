import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const base=process.env.RELPHI_BASE||'http://127.0.0.1:8765';
const url=process.env.RELPHI_PREVIEW||base+'/drawing-board.html';
const browser=await chromium.launch();
try {
  for(const width of [1440,1280,1024,960,768,600,390,320]){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:width<=600,reducedMotion:'reduce'});
    await page.goto(url);
    const chrome=page.locator('.relphi-board-commandbar');
    await chrome.waitFor({state:'visible'});
    // The hosted loader can reveal chrome before the felt completes native initialization.
    // Measure actual visible geometry, not a display:none workspace during startup.
    await page.locator('.card-row-workspace').waitFor({state:'visible'});
    await page.evaluate(async()=>{await document.fonts.ready;});
    const check=async label=>{
      const report=await page.waitForFunction(()=>{
        const bar=document.querySelector('.relphi-board-commandbar');if(!bar?.isConnected||!bar.getBoundingClientRect().width||!bar.querySelector('#drawRandomRowCard'))return false;
        const visible=n=>n&&!n.hidden&&getComputedStyle(n).display!=='none'&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0;
        const box=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height,center:(r.top+r.bottom)/2};};
        const groups=Object.fromEntries(['.relphi-board-command-title','.relphi-reading-methods','.relphi-board-command-left','.relphi-board-sky-row','.relphi-board-command-actions'].map(sel=>[sel,box(bar.querySelector(sel))]));
        const controls=[...bar.querySelectorAll('button,select')].filter(visible).map(n=>({id:n.id||n.getAttribute('aria-label')||n.dataset.readingMethod||n.textContent,...box(n)}));
        const nav=document.querySelector('#menuButton'),brand=document.querySelector('.drawing-board-brand-copy'),felt=document.querySelector('.card-row-workspace');
        return {bar:box(bar),felt:box(felt),groups,controls,nav:box(nav),brand:box(brand),columns:getComputedStyle(bar).gridTemplateColumns,areas:getComputedStyle(bar).gridTemplateAreas,scroll:bar.scrollWidth,client:bar.clientWidth};
      }).then(handle=>handle.jsonValue());
      const {bar,groups,controls}=report;
      const title=groups['.relphi-board-command-title'],methods=groups['.relphi-reading-methods'],settings=groups['.relphi-board-command-left'],sky=groups['.relphi-board-sky-row'],actions=groups['.relphi-board-command-actions'];
      const near=(a,b)=>Math.abs(a-b)<1.5;
      const rows=xs=>[...new Set(xs.map(c=>Math.round(c.center)))];
      assert.ok(report.scroll<=report.client+1,JSON.stringify(report));
      assert.ok(near(title.left,methods.left), 'Title and method left alignment '+JSON.stringify(report));
      assert.ok(near(sky.right,actions.right),'Sky Connector and actions share right edge '+JSON.stringify(report));
      assert.ok(report.brand.left>=report.nav.right-1,'Floating logo remains clear of wordmark');
      assert.ok(report.felt.left>=bar.left-1&&report.felt.right<=bar.right+1,'Felt stays inside chrome frame '+label+' '+width+' '+JSON.stringify(report));
      for(const c of controls){
        assert.ok(c.left>=bar.left-1&&c.right<=bar.right+1&&c.top>=bar.top-1&&c.bottom<=bar.bottom+1,'Control outside chrome '+JSON.stringify(c));
        assert.ok(near(c.height,36),'Unequal control height '+JSON.stringify(c));
      }
      for(let i=0;i<controls.length;i++)for(let j=i+1;j<controls.length;j++){
        const a=controls[i],b=controls[j];
        assert.ok(Math.min(a.right,b.right)-Math.max(a.left,b.left)<1||Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)<1,'Overlapping controls '+JSON.stringify([a,b]));
      }
      const actionControls=controls.filter(c=>c.left>=actions.left-1&&c.right<=actions.right+1&&c.top>=actions.top-1&&c.bottom<=actions.bottom+1);
      assert.ok(rows(actionControls).length<=2,'Actions occupy more than two rows '+JSON.stringify(report));
      const shuffle=controls.find(c=>c.id==='relphiShuffleDeck'),draw=controls.find(c=>c.id==='drawRandomRowCard');
      if(shuffle&&draw){assert.ok(near(shuffle.center,draw.center)&&shuffle.right<=draw.left+1&&draw.left-shuffle.right<12,'Shuffle and Draw are adjacent '+JSON.stringify(report));}
      if(width>960){
        assert.ok(near(title.center,sky.center)&&near(title.center,settings.center)&&near(methods.center,actions.center),'Two desktop baselines '+JSON.stringify(report));
        assert.equal(rows(actionControls).length,1);
      }
      console.log('PASS chrome '+width+' '+label+' '+JSON.stringify({areas:report.areas,controls:controls.map(({id,left,top,width,height})=>({id,left,top,width,height}))}));
    };
    await check('initial');
    const sky=page.locator('[data-sky-choice]');
    await sky.selectOption('__rising__');
    await page.locator('[data-sky-ascendant]').waitFor({state:'visible'});
    await check('connected sky');
    await page.locator('#relphiBoardSettingsButton').click();
    await page.locator('.relphi-board-settings-panel').waitFor({state:'visible'});
    await page.locator('#relphiConfirmFreeSettings').click();
    await page.locator('.relphi-board-settings-panel').waitFor({state:'hidden'});
    await page.locator('#drawRandomRowCard').click();
    await page.locator('[data-prepare="shuffle"]').click();
    const finish=page.getByRole('button',{name:'Finish shuffling'});
    await finish.waitFor({state:'visible'});
    const fanControl=await finish.evaluate(b=>({radius:getComputedStyle(b).borderRadius,height:b.getBoundingClientRect().height}));
    assert.equal(fanControl.radius,'8px');assert.ok(fanControl.height>=36);
    await finish.click();
    await page.locator('.relphi-deck-fan-dialog [data-fan-index]').first().press('Enter');
    await page.getByRole('button',{name:'Deal',exact:true}).click();
    await page.locator('.relphi-deck-fan-dialog').waitFor({state:'detached'});
    await page.locator('[data-row-face-down=true]').first().press('Enter');
    await check('active reading');
    const focus=page.locator('#relphiFocusConsult');
    assert.equal(await focus.getAttribute('aria-label'),'Focus View');
    assert.equal(await focus.isEnabled(),true);
    const icon=await focus.locator('svg.relphi-focus-icon').evaluate(svg=>{
      const frame=svg.querySelector('path'),target=svg.querySelector('circle'),bounds=svg.getBBox();
      return {frame:frame?.getAttribute('d'),cx:target?.getAttribute('cx'),cy:target?.getAttribute('cy'),r:target?.getAttribute('r'),bounds:[bounds.x,bounds.y,bounds.width,bounds.height],size:[svg.clientWidth,svg.clientHeight],stroke:getComputedStyle(frame).stroke};
    });
    assert.deepEqual(icon.bounds,[3,3,18,18]);assert.deepEqual(icon.size,[20,20]);
    assert.equal(icon.cx,'12');assert.equal(icon.cy,'12');assert.equal(icon.r,'3');
    assert.match(icon.frame,/M3 8V3h5/);assert.notEqual(icon.stroke,'none');
    await focus.click();
    await page.locator('.relphi-focus-shell').waitFor({state:'visible'});
    await page.locator('.relphi-focus-close').click();
    await page.locator('.relphi-focus-shell').waitFor({state:'hidden'});
    await check('after Focus View');

    await page.locator('#undoShortList').click();
    await page.locator('#redoShortList').click();
    await check('after history');
    await page.locator('#clearShortListCardsOnly').click();
    const gather=page.locator('#relphiGatherCards');await gather.waitFor({state:'visible'});
    const dialogStyle=await gather.evaluate(d=>({radius:getComputedStyle(d).borderRadius,background:getComputedStyle(d).backgroundColor,inside:d.getBoundingClientRect().width<=innerWidth}));
    assert.equal(dialogStyle.radius,'10px');assert.equal(dialogStyle.background,'rgb(255, 253, 248)');assert.ok(dialogStyle.inside);
    await gather.getByRole('button',{name:'Return to bottom',exact:true}).click();
    await page.locator('[data-reading-method="templates"]').click();
    await page.locator('.relphi-template-grid').waitFor({state:'visible'});
    await check('configuring');
    await page.close();
  }
}finally{await browser.close();}
