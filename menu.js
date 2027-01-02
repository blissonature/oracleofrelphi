// Oracle of Relphi navigation menu behavior.
// Safe to load before or after nav.html is injected.
(function () {
  if (window.__relphiMenuControllerInstalled) {
    window.RelphiInitMenu?.();
    return;
  }
  window.__relphiMenuControllerInstalled = true;

  function setOpen(container, button, isOpen) {
    container.classList.toggle('active', isOpen);
    if (button) button.setAttribute('aria-expanded', String(isOpen));
  }

  function initRelphiMenu() {
    document.querySelectorAll('.menu-container').forEach(function (container) {
      if (container.dataset.menuReady === 'true') return;
      const button = container.querySelector('.logo-btn, #menuButton');
      const menu = container.querySelector('.dropdown-menu, #dropdownMenu');
      if (!button || !menu) return;
      container.dataset.menuReady = 'true';
      button.setAttribute('type', 'button');
      button.setAttribute('aria-controls', menu.id || 'dropdownMenu');
      button.setAttribute('aria-expanded', 'false');
    });
  }

  function appendScript(src, onload) {
    const base = src.split('?')[0];
    const existing = document.querySelector('script[src^="' + base + '"]');
    if (existing) {
      if (onload) setTimeout(onload, 0);
      return existing;
    }
    const script = document.createElement('script');
    script.async = false;
    script.src = src;
    if (onload) script.addEventListener('load', onload, { once:true });
    document.body.appendChild(script);
    return script;
  }

  function loadAstrologyFoundationEnhancements() {
    if (!/(^|\/)astrology-foundations\.html$/.test(window.location.pathname)) return;
    // navloader.js owns the one canonical glyph runtime and study-glyph consumer.
    appendScript('astrology-foundations-mobile-signs.js?v=2');
    appendScript('astrology-foundations-consistency.js?v=1');
  }

  document.addEventListener('click', function (event) {
    const button = event.target.closest('.menu-container .logo-btn, .menu-container #menuButton');
    if (button) {
      event.preventDefault();
      const container = button.closest('.menu-container');
      if (container) setOpen(container, button, !container.classList.contains('active'));
      return;
    }
    const menuLink = event.target.closest('.menu-container .dropdown-menu a');
    if (menuLink) {
      const container = menuLink.closest('.menu-container');
      if (container) setOpen(container, container.querySelector('.logo-btn, #menuButton'), false);
      return;
    }
    document.querySelectorAll('.menu-container.active').forEach(function (container) {
      if (!container.contains(event.target)) setOpen(container, container.querySelector('.logo-btn, #menuButton'), false);
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') {
      document.querySelectorAll('.menu-container.active').forEach(function (container) {
        const button = container.querySelector('.logo-btn, #menuButton');
        setOpen(container, button, false);
        if (button) button.focus();
      });
    }
  });

  let searchEpoch=0;
  document.addEventListener('input',async function(event){
    const input=event.target.closest('#relphiUniversalSearch');if(!input)return;
    const epoch=++searchEpoch, menu=input.closest('nav'),links=menu.querySelector('[data-relphi-nav-links]'),results=menu.querySelector('[data-relphi-nav-results]'),status=menu.querySelector('[data-relphi-search-status]'),q=input.value.trim();
    links.hidden=!!q;results.hidden=!q;results.replaceChildren();status.textContent=q?'Searching…':'';if(!q)return;
    function group(label,items){
      if(!items.length)return;
      const head=document.createElement('h3');head.textContent=label;results.append(head);
      for(const item of items){const a=document.createElement('a');a.href=item.href;a.target='_blank';a.rel='noopener';a.textContent=item.name;a.setAttribute('aria-label',item.name+' (opens in a new tab)');results.append(a)}
    }
    const terms=q.toLowerCase().split(/\s+/);
    const tools=[...links.querySelectorAll('a')].filter(a=>terms.every(t=>a.textContent.toLowerCase().includes(t))).map(a=>({href:a.href,name:a.querySelector('span')?.textContent||a.textContent.trim()}));
    group('Tools and learning',tools);
    if(/^(now|here\s*(?:&|and)\s*now)$/i.test(q))group('Current moment',[{href:'sky-chart.html',name:'Sky Chart · Here & Now'},{href:'planetary-calendar.html?view=hour',name:'Planetary Calendar · Now'}]);
    try{
      const C=await window.RelphiLoadSymbolCatalog();if(epoch!==searchEpoch)return;
      const found=C.search(q);
      for(const g of C.grouped(found))group(g.label,g.items.slice(0,6).map(n=>({name:n.name,href:C.href(n.id)})));
      if(found.length)group('Browse all matches',[{href:C.bookHref({q}),name:'The Book of Symbols · '+found.length+' matches'}]);
      const hits=window.RelphiSkyConnector?.evidence(q)||[];group('Sky Connector',hits.slice(0,6).map(h=>({name:h.name,href:C.bookHref({q})})));
      status.textContent=results.childElementCount?'Results open in a new tab.':'No matches.';
    }catch(error){if(epoch!==searchEpoch)return;status.textContent='Symbol catalog unavailable. Try again.';console.error(error)}
  });
  window.RelphiInitMenu = initRelphiMenu;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initRelphiMenu();
      loadAstrologyFoundationEnhancements();
    });
  } else {
    initRelphiMenu();
    loadAstrologyFoundationEnhancements();
  }
})();
