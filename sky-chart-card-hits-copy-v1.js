// Load the structural Card Hits refinement. Visual styling lives in sky-chart-card-hits-visual-hierarchy-v1.js.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname))return;
  if(document.querySelector('script[data-card-hits-inplace-loader]'))return;
  const script=document.createElement('script');
  script.src='sky-chart-card-hits-inplace-v1.js?v=20261212-scheme-copy-stable';
  script.async=false;
  script.dataset.cardHitsInplaceLoader='true';
  document.head.appendChild(script);
})();

// Copy every Card Hit and its associated placements as clean Markdown.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyCardHitsCopyV1)return;
  window.__relphiSkyCardHitsCopyV1=true;

  const COPY_LABEL='Copy All';
  let observer=null;

  function installStyles(){
    if(document.getElementById('skyCardHitsCopyV1Styles'))return;
    const style=document.createElement('style');
    style.id='skyCardHitsCopyV1Styles';
    style.textContent=`
      .sky-card-hits-tab-header{flex-wrap:wrap!important}
      .sky-card-hits-structure-toolbar{display:flex;align-items:center;gap:.35rem;flex-wrap:wrap;min-width:0}
      .sky-card-hits-structure-toolbar .sky-card-hits-structure-tabs{flex:1 1 105px;width:auto;min-width:0;box-sizing:border-box}
      .sky-card-scheme-copy{appearance:none;flex:none;min-height:30px;padding:.28rem .55rem;border:1px solid rgba(31,27,24,.18);border-radius:999px;background:#fff;color:#241f1b;cursor:pointer;font:850 .65rem/1.1 system-ui,sans-serif;white-space:nowrap}
      .sky-card-scheme-copy:hover,.sky-card-scheme-copy:focus-visible{background:#fffdfa;border-color:#6b625a}
      .sky-card-scheme-copy[data-copy-state="done"]{border-color:var(--slot-color,#555);color:var(--slot-color,#555)}
      .sky-card-ruler-detail-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.35rem;padding:8px 9px}
      .sky-card-house-detail-header{display:flex;align-items:flex-start;justify-content:space-between;gap:.35rem;min-width:0}
      @media(pointer:coarse){.sky-card-scheme-copy{min-height:44px}}
      .sky-card-hits-copy-all{appearance:none;border:1px solid rgba(31,27,24,.18);border-radius:999px;background:#fff;color:#241f1b;padding:.4rem .62rem;font:850 .62rem/1 system-ui,sans-serif;white-space:nowrap;cursor:pointer}
      .sky-card-hits-copy-all:hover,.sky-card-hits-copy-all:focus-visible{background:#f4efe8;border-color:rgba(31,27,24,.38);outline:none}
      .sky-card-hits-copy-all[data-copy-state="done"]{border-color:color-mix(in srgb,var(--sky-hit-color,#555) 42%,rgba(31,27,24,.18));background:color-mix(in srgb,var(--sky-hit-color,#555) 8%,#fff);color:var(--sky-hit-color,#555)}
      @media(max-width:620px){.sky-card-hits-copy-all{padding:.38rem .55rem;font-size:.6rem}}
    `;
    document.head.appendChild(style);
  }

  function slotFor(section){
    return section?.dataset.cardHitsSlot || (section?.closest('#skyFoundationA')?'A':section?.closest('#skyFoundationB')?'B':'');
  }

  function cardGrid(section){return section?.querySelector('.sky-card-hits-grid')||null}

  function snapshotCards(section){
    return [...(cardGrid(section)?.querySelectorAll('.sky-card-hit[data-card-hit-id]')||[])].map(button=>({
      id:button.dataset.cardHitId||'',
      name:(button.querySelector('.sky-card-hit-name')?.textContent||'Card').replace(/\s+/g,' ').trim(),
      count:Number((button.querySelector('.sky-card-hit-chip')?.textContent||'').replace(/[^0-9]/g,''))||0
    })).filter(card=>card.id);
  }

  function escapeSelector(value){
    if(window.CSS?.escape)return CSS.escape(value);
    return String(value).replace(/["\\]/g,'\\$&');
  }

  function detailLines(section){
    return [...section.querySelectorAll('.sky-card-hit-placement')].map(item=>{
      const main=(item.querySelector('.sky-card-hit-placement-main')?.textContent||'').replace(/\s+/g,' ').trim();
      const meta=(item.querySelector('.sky-card-hit-placement-meta')?.textContent||'').replace(/\s+/g,' ').trim();
      const why=(item.querySelector('.sky-card-hit-placement-why')?.textContent||'').replace(/\s+/g,' ').trim();
      const placement=[main,meta].filter(Boolean).join(' ');
      return `- **${[placement,why].filter(Boolean).join(' · ')}**`;
    });
  }

  function sectionMarkdown(name,count,lines){
    const noun=count===1?'placement':'placements';
    const verb=count===1?'associates':'associate';
    return [`### ${name} ×${count}`,'',`**${count} ${noun} in this sky ${verb} with this card.**`,'',...lines].join('\n');
  }

  function markdownForAll(section){
    const cards=snapshotCards(section);
    if(!cards.length)return '';
    const chunks=[];
    for(const card of cards){
      const button=section.querySelector(`.sky-card-hit[data-card-hit-id="${escapeSelector(card.id)}"]`);
      if(!button)continue;
      button.click();
      const current=document.querySelector(`[data-card-hits-slot="${slotFor(section)}"]`);
      if(!current)continue;
      chunks.push(sectionMarkdown(card.name,card.count,detailLines(current)));
      current.querySelector('[data-card-hit-back]')?.click();
      section=document.querySelector(`[data-card-hits-slot="${slotFor(current)}"]`);
      if(!section)break;
    }
    return chunks.join('\n\n\n');
  }

  async function writeClipboard(text){
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return}
    const area=document.createElement('textarea');
    area.value=text;area.setAttribute('readonly','');area.style.position='fixed';area.style.opacity='0';area.style.pointerEvents='none';document.body.appendChild(area);area.select();
    const ok=document.execCommand('copy');area.remove();if(!ok)throw new Error('Copy command failed');
  }

  function setCopied(button){
    if(!button)return;
    button.dataset.copyState='done';button.textContent='Copied';
    window.setTimeout(()=>{if(!button.isConnected)return;button.dataset.copyState='';button.textContent=COPY_LABEL},1400);
  }

  async function copyAll(button){
    const section=button.closest('[data-card-hits-slot]');
    if(!section)return;
    const slot=slotFor(section);
    const markdown=markdownForAll(section);
    if(!markdown)return;
    try{
      await writeClipboard(markdown);
      hydrate();
      setCopied(document.querySelector(`[data-card-hits-slot="${slot}"] [data-copy-all-card-hits]`)||button);
    }catch(error){
      console.error('[Sky Chart] Card Hits copy failed',error);
      hydrate();
      const visible=document.querySelector(`[data-card-hits-slot="${slot}"] [data-copy-all-card-hits]`)||button;
      visible.textContent='Copy failed';window.setTimeout(()=>{if(visible.isConnected)visible.textContent=COPY_LABEL},1600);
    }
  }

  async function copyScheme(button){
    const root=button.closest('[data-card-hits-structure-slot]'),slot=root?.dataset.cardHitsStructureSlot;
    const markdown=window.RelphiSkyCardHitsStructure?.schemeMarkdown(slot,button.dataset.cardSchemeCopy,button.dataset.cardSchemeValue);
    if(!markdown)return;
    const label=button.dataset.cardSchemeValue==='all'?'Copy all':'Copy';
    try{await writeClipboard(markdown);button.dataset.copyState='done';button.textContent='Copied'}
    catch(error){console.error('[Sky Chart] Scheme copy failed',error);button.textContent='Copy failed'}
    window.setTimeout(()=>{if(button.isConnected){button.dataset.copyState='';button.textContent=label}},1400)
  }
  function installButton(section){
    const header=section.querySelector('.sky-card-hits-tab-header');
    if(!header||!cardGrid(section)||header.querySelector('[data-copy-all-card-hits]'))return;
    const button=document.createElement('button');
    button.type='button';button.className='sky-card-hits-copy-all';button.dataset.copyAllCardHits='true';button.textContent=COPY_LABEL;
    button.setAttribute('aria-label',`Copy all Card Hits and placements for Sky ${slotFor(section)}`);
    const total=header.querySelector('.sky-card-hits-tab-total');
    header.insertBefore(button,total||null);
  }

  function hydrate(){
    document.querySelectorAll('.sky-card-hits-tab[data-card-hits-slot]').forEach(installButton);
  }

  function start(){
    installStyles();hydrate();
    const root=document.getElementById('skyFoundationRoot')||document.body;
    observer=new MutationObserver(()=>hydrate());observer.observe(root,{childList:true,subtree:true});
    document.addEventListener('click',event=>{const scheme=event.target.closest('[data-card-scheme-copy]');if(scheme){event.preventDefault();event.stopPropagation();copyScheme(scheme);return}const button=event.target.closest('[data-copy-all-card-hits]');if(button){event.preventDefault();event.stopPropagation();copyAll(button)}},false);
  }

  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();