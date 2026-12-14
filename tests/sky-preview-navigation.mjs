import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');
const [nav, menu, loader, sky, style, foundation] = await Promise.all(
  ['nav.html','menu.js','navloader.js','sky-chart.html','style.css','sky-chart-foundation-v1.css'].map(read)
);
assert.match(sky, /<script src="menu\.js[^"]*"><\/script>\s*<script src="navloader\.js/);
const origin = 'https://oracleofrelphi.com';
const ref = 'a'.repeat(40);
const raw = 'https://raw.githubusercontent.com/blissonature/oracleofrelphi/' + ref + '/';
const cdn = 'https://cdn.statically.io/gh/blissonature/oracleofrelphi@' + ref + '/';
const escapeScript = source => source.replace(/<\/script/gi,'<\\/script');
const escapeStyle = source => source.replace(/<\/style/gi,'<\\/style');
const browser = await chromium.launch({headless:true});
try {
  for (const width of [390,1440]) for (const fallback of [false,true]) {
    const context = await browser.newContext({viewport:{width,height:844},hasTouch:width===390});
    const page = await context.newPage();
    let rawNavRequests=0, cdnNavRequests=0;
    await context.route('**/*', async route => {
      const url=route.request().url();
      if(url === origin+'/sky-chart-preview/sky-chart.html?ref='+ref) return route.fulfill({contentType:'text/html',body:
        '<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><base href="'+cdn+'"><style data-preview-css="style.css">'+escapeStyle(style)+'</style><style>'+escapeStyle(foundation)+'</style></head><body class="sky-chart-page"><main class="tarot-app-shell"><header id="skyChartBrandPanel" class="sky-foundation-panel"><div id="nav-placeholder"></div><div class="sky-chart-page-brand"><h1>Sky Chart</h1></div></header><section id="skyFoundationRoot"></section></main><script>'+escapeScript(menu)+'</script><script>'+escapeScript(loader)+'</script></body></html>'});
      if(url === raw+'nav.html') {
        rawNavRequests++;
        return route.fulfill({status:fallback?503:200,contentType:'text/html',headers:{'access-control-allow-origin':'*'},body:nav});
      }
      if(url === origin+'/planetaryhours.html') return route.fulfill({contentType:'text/html',body:'<h1>Planetary Hours</h1>'});
      if(url.startsWith(cdn)&&/\/(nav\.html|menu\.js)(\?|$)/.test(url)) cdnNavRequests++;
      return route.abort();
    });
    await page.goto(origin+'/sky-chart-preview/sky-chart.html?ref='+ref);
    const button=page.locator('#menuButton');
    await button.waitFor({state:'visible'});
    await button.click();
    assert.equal(await button.getAttribute('aria-expanded'),'true');
    const link=page.getByRole('link',{name:/Planetary Hours/});
    await link.waitFor({state:'visible'});
    assert.equal(await link.evaluate(a=>a.href),origin+'/planetaryhours.html');
    assert.equal(await page.locator('#relphi-nav-style').count(),0);
    assert.equal(rawNavRequests,1);
    assert.equal(cdnNavRequests,0);
    await link.click();
    await page.waitForURL(origin+'/planetaryhours.html');
    await page.getByRole('heading',{name:'Planetary Hours'}).waitFor();
    console.log('PASS',width,fallback?'fallback navigation':'exact navigation');
    await context.close();
  }
} finally { await browser.close(); }
