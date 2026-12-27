// Load the structural Card Hits refinement. Visual styling lives in sky-chart-card-hits-visual-hierarchy-v1.js.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname))return;
  if(document.querySelector('script[data-card-hits-inplace-loader]'))return;
  const script=document.createElement('script');
  script.src='sky-chart-card-hits-inplace-v1.js?v=20261226-house-ruler';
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

  function field(node,selector){return (node?.querySelector(selector)?.textContent||'').replace(/\s+/g,' ').trim()}
  function majorLine(detail,label){
    const card=field(detail,'.sky-card-house-detail-card-name'),name=field(detail,'[data-card-house-progressive-name]'),meaning=field(detail,'[data-card-house-progressive-referent]');
    return '- '+label+': '+name+(card?' · '+card:'')+(meaning?' — '+meaning:'');
  }
  function markdownForHouses(section){
    const lines=['# Houses',''];
    for(const row of section.querySelectorAll('.sky-card-house-row[data-house-number]')){
      const toggle=row.querySelector(':scope > .sky-card-house-toggle');
      if(!toggle)continue;
      const range=toggle.querySelector('.sky-card-house-toggle-range')?.getAttribute('aria-label')||'';
      const count=Number(row.dataset.houseHitCount)||0;
      lines.push('## House '+row.dataset.houseNumber+' — '+range+' · '+count+' '+(count===1?'hit':'hits'),'');
      const meaning=field(row,'.sky-card-house-meaning [data-card-house-progressive-referent]');
      if(meaning)lines.push(meaning,'');
      const houseRuler=row.querySelector('[data-card-house-detail-role="house-ruler"]');
      if(houseRuler)lines.push(majorLine(houseRuler,'House ruler'),'');
      for(const span of row.querySelectorAll('.sky-card-house-span')){
        const heading=span.getAttribute('aria-label')?.split(': ')[0]||span.dataset.houseSignSpan;
        lines.push('### '+heading);
        for(const detail of span.querySelectorAll('.sky-card-house-detail-row')){
          const role=detail.dataset.cardHouseDetailRole;
          const card=field(detail,'.sky-card-house-detail-card-name');
          if(role==='house-ruler')continue;
          if(role==='decan'){
            const meta=field(detail,'.sky-card-house-decan-meta');
            const range=meta.match(/\d+\s*[–-]\s*\d+°/)?.[0]||'';
            const sign=span.dataset.houseSignSpan||'';
            const placements=[...detail.querySelectorAll('.sky-card-house-decan-placement')];
            lines.push('- Decan: '+card+' · '+range+' '+sign.replace(/^./,c=>c.toUpperCase())+' · '+placements.length+' '+(placements.length===1?'hit':'hits'));
            for(const p of placements)lines.push('  - '+field(p,'.sky-card-house-decan-placement-name')+' · '+field(p,'.sky-card-house-decan-placement-coordinate'));
            const lord=field(detail,'.sky-card-house-face-name'),meaning=field(detail,'[data-card-house-progressive-referent]');
            if(lord)lines.push('  - Face lord: '+lord+(meaning?' — '+meaning:''));
          }else{
            lines.push(majorLine(detail,role==='sign-ruler'?'Sign ruler':'Sign'));
          }
        }
        if(span.querySelector('.sky-card-house-no-placements'))lines.push('- Decan hits: No placements');
        lines.push('');
      }
    }
    return lines.join('\n').trim();
  }
  function markdownForRulers(section){
    const data=window.RelphiSkyCardHitsStructure?.rulerSnapshot(section.dataset.cardHitsStructureSlot);
    if(!data)return '';
    const lines=['# Rulers','',data.chart?'Chart ruler: '+data.chart:'Chart ruler: Unknown (exact time required)',''];
    const position=p=>p.coordinate+(p.house?' · House '+p.house:'');
    for(const entry of data.rulers){
      lines.push('## '+entry.ruler+' · '+entry.card+(entry.ruler===data.chart?' (Chart ruler)':''),'');
      lines.push('- Placement: '+(entry.position?position(entry.position):'Not placed'));
      lines.push('- Signs ruled: '+entry.signs.join(', '));
      lines.push('- Houses ruled: '+(data.unknown?'Unavailable (exact time required)':entry.houses.map(h=>'House '+h.house+' ('+h.sign+' cusp)').join(', ')||'None'));
      lines.push('- Placements in ruled signs:');
      if(entry.placements.length)for(const p of entry.placements)lines.push('  - '+p.name+' · '+position(p));else lines.push('  - None');
      lines.push('');
    }
    return lines.join('\n').trim();
  }
  async function copyStructure(button){
    const root=button.closest('.sky-card-hits-structure'),view=button.dataset.copyCardHitsView;
    if(!root)return;
    const text=view==='houses'?markdownForHouses(root):markdownForRulers(root);
    if(!text)return;
    try{await writeClipboard(text);setCopied(button)}catch(error){console.error('[Sky Chart] '+view+' copy failed',error);button.textContent='Copy failed';setTimeout(()=>{if(button.isConnected)button.textContent=COPY_LABEL},1600)}
  }
  function installStructureButton(section){
    const header=section.querySelector(':scope > .sky-card-hits-structure-toolbar');
    if(!header||header.querySelector('[data-copy-card-hits-view]'))return;
    const view=header.querySelector('[data-card-hits-view][aria-selected="true"]')?.dataset.cardHitsView;
    if(view==='houses'&&!section.querySelector('.sky-card-house-toggle'))return;
    if(view!=='houses'&&view!=='rulers')return;
    const label=view==='houses'?'Copy all Houses and decan hits':'Copy all Rulers and their rulerships';
    const button=document.createElement('button');button.type='button';button.className='sky-card-hits-copy-all';button.dataset.copyCardHitsView=view;button.textContent=COPY_LABEL;button.setAttribute('aria-label',label);button.title=label;header.append(button);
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
    document.querySelectorAll('.sky-card-hits-structure').forEach(installStructureButton);
  }

  function start(){
    installStyles();hydrate();
    const root=document.getElementById('skyFoundationRoot')||document.body;
    observer=new MutationObserver(()=>hydrate());observer.observe(root,{childList:true,subtree:true});
    document.addEventListener('click',event=>{const structure=event.target.closest('[data-copy-card-hits-view]');if(structure){event.preventDefault();event.stopPropagation();void copyStructure(structure);return}const button=event.target.closest('[data-copy-all-card-hits]');if(button){event.preventDefault();event.stopPropagation();copyAll(button)}},false);
  }

  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();