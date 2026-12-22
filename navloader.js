// Loads shared navigation and page-specific enhancements.
(function () {
  'use strict';

  function appendScript(src, onload, onerror) {
    const base = src.split('?')[0];
    const existing = document.querySelector('script[src^="' + base + '"],script[data-preview-source^="' + base + '"]');
    if (existing) {
      if (onload) setTimeout(onload, 0);
      return existing;
    }
    const script = document.createElement('script');
    script.async = false;
    const revision = new URLSearchParams(location.search).get('ref');
    const preview = /^\/drawing-board-preview\/(?:tarot|drawing-board)\.html$/.test(location.pathname) && /^[0-9a-f]{40}$/i.test(revision || '');
    if (!preview) script.src = src;
    if (onload) script.addEventListener('load', onload, { once:true });
    if (onerror) script.addEventListener('error', onerror, { once:true });
    if (preview) {
      script.dataset.previewSource = src;
      fetch('https://raw.githubusercontent.com/blissonature/oracleofrelphi/'+revision+'/'+src).then(response=>{if(!response.ok)throw new Error(src+' '+response.status);return response.text();}).then(source=>{script.src=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));document.body.appendChild(script);}).catch(error=>{console.error(error);if(onerror)onerror(error);});
    } else document.body.appendChild(script);
    return script;
  }

  function isTarotPreviewDocument() {
    return window.__relphiTarotPreviewDocument === true && new URLSearchParams(location.search).get('view') === 'tarot';
  }

  function isDrawingBoardContext() { return document.body?.classList.contains('relphi-dedicated-board'); }
  function isTarotContext() {
    return !isDrawingBoardContext() && (/(^|\/)tarot\.html$/.test(location.pathname) || isTarotPreviewDocument());
  }

  function isSkyChartContext() {
    return /(^|\/)sky-chart\.html$/.test(location.pathname) && !isTarotPreviewDocument();
  }

  function isPlanetaryHoursContext() {
    return /(^|\/)planetaryhours\.html$/.test(location.pathname);
  }

  function initAnalytics() {
    const id = 'G-PNWZP2MW64';
    if (!/(^|\.)oracleofrelphi\.com$/i.test(location.hostname) || document.getElementById('relphi-google-tag')) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', id);
    const script = document.createElement('script');
    script.id = 'relphi-google-tag';
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    document.head.appendChild(script);
  }

  function ensureNavStyles() {
    if (document.getElementById('relphi-nav-style') || document.querySelector('link[href*="style.css"]')) return;
    const style = document.createElement('style');
    style.id = 'relphi-nav-style';
    style.textContent = '.menu-container{position:absolute;top:1rem;left:1rem;z-index:999}.logo-btn{background:none;border:0;cursor:pointer;padding:0;width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center}.logo-btn img{width:44px;height:44px}.dropdown-menu{display:none;position:absolute;top:56px;left:0;min-width:180px;background:#111;border:2px solid #fff;border-radius:1.25em;box-shadow:0 8px 32px rgba(0,0,0,.26);padding:.7em 0}.dropdown-menu a,.dropdown-menu summary{display:block;color:#fff;text-decoration:none;padding:1em 1.5em;font-size:1.05em;white-space:nowrap}.dropdown-menu a:hover,.dropdown-menu a:focus{background:#dc1f18}.menu-container.active .dropdown-menu a{padding-left:2.25em}@media(max-width:600px){.dropdown-menu{min-width:130px;left:-10px}}';
    document.head.appendChild(style);
  }

  function ensureCanonicalCopyIcon(){
    // Site-wide clipboard action rendering. All pages share one SVG path.
    if(!document.querySelector('link[href^="relphi-copy-icon-convention-v1.css"]')){
      const link=document.createElement('link');
      link.rel='stylesheet';
      link.href='relphi-copy-icon-convention-v1.css?v=4';
      document.head.appendChild(link);
    }
    appendScript('relphi-copy-icon-convention-v1.js?v=3');
  }

  function initMenu() {
    if (window.RelphiInitMenu) return window.RelphiInitMenu();
    appendScript('menu.js?v=7');
  }

  function injectNav(html) {
    const placeholder = document.getElementById('nav-placeholder');
    if (placeholder && !placeholder.querySelector('.menu-container')) placeholder.innerHTML = html;
    else if (!document.querySelector('.menu-container')) {
      const holder = document.createElement('div');
      holder.innerHTML = html;
      document.body.insertBefore(holder, document.body.firstChild);
    }
    ensureNavStyles();
    initMenu();
  }

  function fallbackNav() {
    injectNav('<div class="menu-container" id="menuContainer"><button class="logo-btn" id="menuButton" type="button" aria-label="Open navigation menu" aria-controls="dropdownMenu" aria-expanded="false"><img src="logo.png" alt="Oracle of Relphi logo"></button><nav class="dropdown-menu" id="dropdownMenu" aria-label="Main navigation"><a href="index.html">Home</a><a href="tarot.html">Tarot Ledger</a><a href="drawing-board.html">Drawing Board</a><a href="sky-chart.html">Sky Chart</a><a href="planetaryhours.html">Planetary Hours</a><a href="glyphs.html">Glyph Trainer</a><details class="nav-tool-group"><summary>Study</summary><a href="astrology-foundations.html">Astrology Foundations</a><a href="constellations.html">Constellation Trainer</a><a href="mythic-atlas.html">Mythic Atlas</a><a href="ancient-measures.html">Ancient Measures</a><a href="rainbow-brand.html">Rainbow Brand</a></details><a href="guide.html">Guide</a><a href="about.html">About</a><a href="services.html">Services</a><a href="forsacreduseonly.html">For Sacred Use Only</a><a href="https://ko-fi.com/oracleofrelphi" target="_blank" rel="noopener">Support</a></nav></div>');
  }

  function showPreviewLoadFailure() {
    if (document.getElementById('relphiPreviewLoadFailure') || document.getElementById('relphiSkyBuilderV4')) return;
    const hero = document.querySelector('.sky-chart-hero-panel');
    if (!hero) return;
    const note = document.createElement('div');
    note.id = 'relphiPreviewLoadFailure';
    note.className = 'generated-note';
    note.setAttribute('role', 'alert');
    note.innerHTML = '<strong>The Sky Builder preview did not finish loading.</strong> <button type="button" id="relphiRetryPreview" class="relphi-preview-retry">Retry preview</button>';
    hero.insertAdjacentElement('afterend', note);
    const retryButton = document.getElementById('relphiRetryPreview');
    if (retryButton) Object.assign(retryButton.style, {appearance:'none',border:'1px solid rgba(220,31,24,.45)',borderRadius:'999px',background:'#fff',color:'#111',font:'inherit',fontWeight:'800',marginLeft:'.5rem',padding:'.55rem .9rem',cursor:'pointer'});
    retryButton?.addEventListener('click', function () {
      const url = new URL(location.href);
      url.searchParams.set('previewRetry', String(Date.now()));
      location.replace(url.toString());
    });
  }

  function finishSkyBuilderLoad() {
    if (!document.getElementById('relphiSkyBuilderV4') || window.__relphiSkyBuilderEnhancementsLoaded) return false;
    window.__relphiSkyBuilderEnhancementsLoaded = true;
    document.getElementById('relphiPreviewLoadFailure')?.remove();
    window.dispatchEvent(new Event('relphi:sky-builder-v4-loaded'));
    appendScript('sky-chart-builder-v4-defaults.js?v=1');
    appendScript('sky-chart-language-cleanup.js?v=6');
    appendScript('sky-chart-aspect-keyboard.js?v=1');
    return true;
  }

  function waitForSkyBuilder(started, onTimeout) {
    if (finishSkyBuilderLoad()) return;
    if (Date.now() - started < 8000) { setTimeout(function () { waitForSkyBuilder(started, onTimeout); }, 50); return; }
    onTimeout();
  }

  function loadSkyBuilder(attempt) {
    const retry = Number(attempt) || 0;
    const suffix = retry ? '&retry=' + Date.now() : '';
    const retryOrFail = function () {
      const failed = document.querySelector('script[src^="sky-chart-builder-v4.js"]');
      if (failed) failed.remove();
      if (retry < 2) { setTimeout(function () { loadSkyBuilder(retry + 1); }, 250); return; }
      showPreviewLoadFailure();
    };
    appendScript('sky-chart-builder-v4.js?v=19' + suffix, function () { waitForSkyBuilder(Date.now(), retryOrFail); }, retryOrFail);
  }

  function ensureCanonicalSkyBootStyle() {
    if (document.getElementById('relphi-canonical-sky-boot-style')) return;
    const style = document.createElement('style');
    style.id = 'relphi-canonical-sky-boot-style';
    style.textContent = ['.sky-chart-page .unified-sky-wheel svg:not(.relphi-canonical-ready):not(.relphi-canonical-fallback),','.sky-chart-page #chartOutput svg:not(.relphi-canonical-ready):not(.relphi-canonical-fallback),','.sky-chart-page #currentSkyOutput svg:not(.relphi-canonical-ready):not(.relphi-canonical-fallback),','.sky-chart-page .sky-output-box svg:not(.relphi-canonical-ready):not(.relphi-canonical-fallback){visibility:hidden!important}','.sky-chart-page svg.relphi-canonical-ready,.sky-chart-page svg.relphi-canonical-fallback{visibility:visible!important}'].join('');
    document.head.appendChild(style);
  }

  function loadCanonicalGlyphRuntime(onready) {
    ensureCanonicalSkyBootStyle();
    appendScript('relphi-glyph-registry-v1.js?v=30', function () {
      appendScript('relphi-glyph-component-v1.js?v=33', function () {
        appendScript('relphi-glyph-source-integrity-v1.js?v=2', onready);
      });
    });
  }

  function refreshDrawingBoardControlAssets() {
    // The Tarot document owns its versioned Drawing Board stylesheet.
    if (!document.getElementById('relphi-drawing-board-collapse-contract')) {
      const style = document.createElement('style');
      style.id = 'relphi-drawing-board-collapse-contract';
      style.textContent = '#shortListPanel .card-row-drawing-board:not([open])>summary>:not(strong){display:none!important}body.relphi-focus-open .relphi-focus-reader .relphi-focus-card-host>.relphi-focused-card .or-card-add,body.relphi-focus-open .relphi-focus-reader .relphi-focus-card-host>.relphi-focused-card .card-row-reverse-toggle,body.relphi-focus-open .relphi-focus-reader .relphi-focus-card-host>.relphi-focused-card .card-row-transform-box{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important}';
      document.head.appendChild(style);
    }
  }

  // The canonical SVG file owns all icon geometry. Mount its symbols locally
  // because cross-origin SVG <use> is forbidden by browsers in commit previews.
  let iconSpritePromise;
  function ensureCanonicalIconSprite() {
    if(iconSpritePromise)return iconSpritePromise;
    const ref=new URLSearchParams(location.search).get('ref');
    const preview=/^\/drawing-board-preview\/(?:tarot|drawing-board)\.html$/.test(location.pathname)&&/^[0-9a-f]{40}$/i.test(ref||'');
    const source=preview?'https://raw.githubusercontent.com/blissonature/oracleofrelphi/'+ref+'/relphi-icons.svg':'relphi-icons.svg';
    iconSpritePromise=fetch(source).then(response=>{
      if(!response.ok)throw new Error('Canonical icons '+response.status);
      return response.text();
    }).then(markup=>{
      const svg=new DOMParser().parseFromString(markup,'image/svg+xml').documentElement;
      if(svg.localName!=='svg')throw new Error('Invalid canonical icon sprite');
      const root=document.importNode(svg,true);
      root.id='relphi-canonical-icon-sprite';
      root.setAttribute('aria-hidden','true');
      Object.assign(root.style,{position:'absolute',width:'0',height:'0',overflow:'hidden',pointerEvents:'none'});
      document.body.prepend(root);
      return root;
    }).catch(error=>{iconSpritePromise=null;console.error(error);});
    return iconSpritePromise;
  }

  function loadEnhancements() {
    if (isTarotContext() || isDrawingBoardContext()) {
      ensureCanonicalIconSprite();
      loadCanonicalGlyphRuntime();
      appendScript('sky-chart-house-medallion-v1.js?v=10');
      refreshDrawingBoardControlAssets();
      if (isTarotContext()) {
        appendScript('tarot-date-sky-bridge-v1.js?v=4');
        appendScript('tarot-search-list-v1.js?v=1');
      }
      appendScript('tarot-reversed-copy-v1.js?v=3');
      appendScript('tarot-custom-subpacks-v1.js?v=2');
      if (isTarotContext()) appendScript('tarot-card-selection-scroll-v1.js?v=2', function () {
        requestAnimationFrame(function () { window.RelphiTarotCardSelectionScroll?.scrollFromLocation(); });
      });
      if (isTarotContext() && !isDrawingBoardContext()) appendScript('relphi-sky-connector-v1.js?v=7');
      if (isDrawingBoardContext()) appendScript('drawing-board-workflow-v2.js?v=20261222-conclude', function () {
        appendScript('relphi-sky-connector-v1.js?v=7');
        appendScript('drawing-board-crowley-harmonic-v1.js?v=19', function () {
          window.dispatchEvent(new Event('relphi:tarot-enhancements-ready'));
        });
      });
    }
    if (isPlanetaryHoursContext()) {
      loadCanonicalGlyphRuntime(function () {
        appendScript('standardize-zodiac-wheels.js?v=7');
        appendScript('relphi-inline-glyph-consumer-v1.js?v=3');
        appendScript('planetary-hours-sect-v1.js?v=4');
      });
      appendScript('planetary-hours-location-prompt.js?v=4');
      appendScript('planetary-hours-moon-position-v1.js?v=1');
      appendScript('planetary-hours-active-time-integrity-v1.js?v=3');
    }
    if (/(^|\/)astrology-foundations\.html$/.test(location.pathname)) {
      loadCanonicalGlyphRuntime(function () {
        appendScript('astrology-foundations-canonical-glyphs-v1.js?v=2');
        appendScript('relphi-inline-glyph-consumer-v1.js?v=2');
      });
    }
    if (/(^|\/)(mythic-atlas|constellations)\.html$/.test(location.pathname)) {
      loadCanonicalGlyphRuntime(function () { appendScript('relphi-inline-glyph-consumer-v1.js?v=2'); });
    }
    if (isSkyChartContext() && document.getElementById('skyFoundationRoot')) appendScript('sky-chart-page-stability-v1.js?v=1');
    if (isSkyChartContext() && !document.getElementById('skyFoundationRoot')) {
      const preview = new URLSearchParams(location.search).get('preview');
      ['sky-chart-stability-hotfix.js?v=1','sky-chart-static-dynamic.js?v=2','sky-chart-aspect-duration-fix.js?v=2','sky-chart-relationship-language.js?v=5','sky-chart-related-relationships-v2.js?v=2','sky-chart-sign-cusps-v1.js?v=1','sky-chart-provenance-fix.js?v=1','sky-chart-calculated-points-v1.js?v=4'].forEach(function (src) { appendScript(src); });
      loadCanonicalGlyphRuntime();
      appendScript('sky-chart-builder-v4-unlock.js?v=1');
      loadSkyBuilder(0);
      appendScript(preview === 'pr22' ? 'sky-chart-relationship-color-hints-pr22.js?v=1' : 'sky-chart-relationship-color-hints.js?v=3');
    }
  }

  function start() {
    if (window.__relphiTarotPreviewPending && !window.__relphiTarotPreviewDocument) return;
    initAnalytics();
    ensureNavStyles();
    ensureCanonicalCopyIcon();
    loadEnhancements();
    if (document.querySelector('.menu-container')) return initMenu();
    const revision=new URLSearchParams(location.search).get('ref');
    const boardPreview=/^\/drawing-board-preview\/(?:tarot|drawing-board)\.html$/.test(location.pathname)&&/^[0-9a-f]{40}$/i.test(revision||'');
    const navSource=boardPreview?'https://raw.githubusercontent.com/blissonature/oracleofrelphi/'+revision+'/nav.html':'nav.html?v=15';
    fetch(navSource).then(function (response) { if (!response.ok) throw new Error('Could not load nav.html'); return response.text(); }).then(injectNav).catch(fallbackNav);
  }

  if (isDrawingBoardContext()) refreshDrawingBoardControlAssets();

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
