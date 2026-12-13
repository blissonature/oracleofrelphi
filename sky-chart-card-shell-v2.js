// Sky-card structure owner. Drawers, persistent view chrome, and drawer transitions live here.
(function(){
'use strict';
if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyCardShellV2)return;
window.__relphiSkyCardShellV2=true;
window.__relphiSkyCardShellV1=true;

const iconDocumentHref=()=>location.href.split('#')[0].replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const PANELS={A:'skyFoundationA',B:'skyFoundationB'};
function installStyles(){
  if(document.getElementById('skyCardShellV2Styles'))return;
  const style=document.createElement('style');
  style.id='skyCardShellV2Styles';
  style.textContent=`
    .sky-where-library-controls{display:grid;gap:.33rem;padding:.5rem .62rem .25rem;border-bottom:1px solid rgba(31,27,24,.12)}
    .sky-where-library-heading{display:flex;align-items:center;justify-content:space-between;gap:.3rem}
    .sky-library-text-button{border:1px solid #c8bdb2;border-radius:7px;background:#fffdf8;color:inherit;padding:6px 8px;font:750 .7rem/1.2 system-ui,sans-serif;cursor:pointer}
    .sky-library-fingerprint-source{position:absolute;width:0;height:0;overflow:hidden}
    .sky-where-library-heading strong{font:850 .76rem/1.15 system-ui,sans-serif}
    .sky-library-inline-actions,.sky-loaded-actions,.sky-where-reference-actions{display:flex;align-items:center;gap:.25rem;flex:none}
    .sky-library-icon-button{appearance:none;display:grid;place-items:center;flex:none;width:var(--relphi-icon-control-size);height:var(--relphi-icon-control-size);padding:0;border:1px solid rgba(31,27,24,.2);border-radius:50%;background:#fff;color:#2d2824;box-sizing:border-box;cursor:pointer}
    .sky-library-icon-button svg{display:block;width:var(--relphi-icon-size);height:var(--relphi-icon-size)}
    .sky-library-icon-button:not(:disabled):is(:hover,:focus-visible){outline:none;border-color:#2462d0;box-shadow:0 0 0 2px rgba(36,98,208,.12)}
    .sky-library-icon-button:disabled{opacity:.45;cursor:default}
    .sky-library-icon-button[hidden]{display:none}
    .sky-loaded-caption{font:750 .62rem/1.1 system-ui,sans-serif;color:#514941}
    .sky-loaded-row{display:flex;align-items:center;gap:.35rem;min-height:30px;padding:.2rem 3px .2rem .4rem;border:1px solid rgba(31,27,24,.16);border-radius:7px}
    .sky-loaded-search{display:flex;align-items:center;gap:.35rem;flex:1;min-width:0}.sky-loaded-search svg{width:16px;height:16px;flex:none}.sky-loaded-search input{width:100%;min-width:0;border:0;background:transparent;color:inherit;font:inherit;padding:.3rem 0;outline:none}.sky-loaded-row:focus-within{border-color:#8b8177}.sky-quick-library{display:grid;gap:4px;padding:4px 0}.sky-quick-library[hidden]{display:none}.sky-quick-library button{width:100%;text-align:left;padding:8px;border:1px solid #d5cbc0;border-radius:7px;background:#fff;color:inherit;cursor:pointer}.sky-quick-library [data-quick-full]{text-align:center}
    .sky-loaded-row button[hidden]{display:none}
    .sky-where-reference{display:grid;gap:.25rem;font:.68rem/1.4 system-ui,sans-serif;color:#241f1b}
    .sky-where-reference-row{display:flex;align-items:start;gap:.4rem;justify-content:space-between;padding-right:4px}.sky-library-save-warning{color:#92630e;background:#fff7e3;border-color:#c9a65d}.sky-where-reference-value{appearance:none;background:none;border:0;padding:0;text-align:left;color:inherit;font:inherit;cursor:pointer}.sky-where-reference-value:focus-visible{outline:2px solid #2462d0;outline-offset:2px}.sky-where-reference-value:hover .sky-where-reference-date{text-decoration:underline}
    .sky-where-reference-value{display:grid;gap:3px;flex:1;min-width:0;overflow-wrap:anywhere}.sky-where-reference-date{font-weight:700;font-size:.76rem;line-height:1.35}.sky-where-reference-place{font-size:.72rem;line-height:1.4}.sky-where-reference-zone{font-size:.65rem;color:#6b625a;line-height:1.3}
    .sky-placement-copy-row{display:flex;justify-content:space-between;align-items:center;gap:.65rem;padding:.42rem .62rem .12rem}
    .sky-placement-copy-title{min-width:0;margin:0;color:#241f1b;font:900 .9rem/1.15 system-ui,sans-serif}
    @media(max-width:620px){.sky-placement-copy-row{gap:.5rem;padding:.38rem .56rem .08rem}.sky-placement-copy-title{font-size:.86rem}}
  `;
  document.head.appendChild(style);
}
function profile(payload){
  if(!payload||typeof payload!=='object')return{};
  const current=payload.calcProfile&&typeof payload.calcProfile==='object'?payload.calcProfile:{};
  const legacy=payload.profile&&typeof payload.profile==='object'?payload.profile:{};
  const metadata=payload.metadata&&typeof payload.metadata==='object'?payload.metadata:{};
  const notes=String(payload.notes||'');
  const noteInstant=notes.match(/Motion state sampled around\s+(\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?Z)/i)?.[1]||'';
  const noteCoordinates=notes.match(/latitude\s+(-?\d+(?:\.\d+)?)\s+and longitude\s+(-?\d+(?:\.\d+)?)/i);
  const noteTimeZone=notes.match(/Time zone:\s*([^\.]+)\./i)?.[1]?.trim()||'';
  const noteLocation=notes.match(/Location:\s*(.+?)\.\s*Time zone:/i)?.[1]?.trim()||'';
  return{
    ...legacy,...current,
    dateTime:current.dateTime||legacy.dateTime||payload.dateTime||metadata.dateTime||'',
    instant:current.instant||legacy.instant||payload.instant||metadata.instant||noteInstant||'',
    latitude:current.latitude??legacy.latitude??payload.latitude??metadata.latitude??noteCoordinates?.[1]??'',
    longitude:current.longitude??legacy.longitude??payload.longitude??metadata.longitude??noteCoordinates?.[2]??'',
    location:current.location||legacy.location||payload.location||metadata.location||noteLocation||'',
    locationQuery:current.locationQuery||legacy.locationQuery||payload.locationQuery||metadata.locationQuery||'',
    timeZone:current.timeZone||legacy.timeZone||payload.timeZone||metadata.timeZone||noteTimeZone||'',
    houseSystem:current.houseSystem||legacy.houseSystem||payload.houseSystem||'whole-sign',
    houseCusps:current.houseCusps||current.cusps||legacy.houseCusps||legacy.cusps||payload.houseCusps||payload.cusps||[]
  };
}
function complete(payload){const p=profile(payload);return!!(p&&(p.instant||p.dateTime)&&p.location&&p.timeZone&&Number.isFinite(Number(p.latitude))&&Number.isFinite(Number(p.longitude)))}
function panel(slot){return document.getElementById(PANELS[slot]||'')}
function body(slot){return panel(slot)?.querySelector(':scope > .sky-foundation-body')||null}
function fingerprint(slot,name,label){return `<span class="sky-drawer-fingerprint sky-drawer-fingerprint-${name}" data-sky-drawer-fingerprint="${name}" data-sky-slot="${slot}" role="img" aria-label="${label}" hidden></span>`}
function markup(slot,hasProfile){
  return `<div class="sky-card-drawers" data-sky-card-drawers="${slot}" data-sky-initial-drawer="${hasProfile?'placements':'where'}" data-where-editor-expanded="false">
    <details class="sky-card-drawer sky-library-popover" data-sky-drawer="where">
      <summary class="sky-card-drawer-summary" tabindex="-1" aria-hidden="true"><span>Sky Library</span></summary>
      <div class="sky-card-drawer-body" id="skyDrawerBody${slot}Where" data-sky-drawer-mount="where" role="dialog" aria-label="Sky Library" aria-modal="false">
        <div class="sky-where-library-controls">
          <div class="sky-where-library-heading"><strong>Sky Library</strong><div class="sky-library-inline-actions"><button type="button" data-sky-where-edit data-slot="${slot}" class="sky-library-text-button">Where &amp; When</button><button type="button" data-library-close class="sky-library-icon-button" aria-label="Close Sky Library">×</button></div></div><button type="button" class="sky-one-click-outer" data-sky-oneclick-external="${slot}">1-Click Here and Now</button><div class="sky-library-fingerprint-source" aria-hidden="true">${fingerprint(slot,'where','Where and When fingerprint')}</div>
          
          <div class="sky-loaded-row"><span class="sky-loaded-caption" data-sky-loaded-name></span><div class="sky-loaded-actions"><button type="button" class="sky-library-icon-button sky-library-save-warning" data-sky-library-save data-slot="${slot}" title="Unsaved sky — Save to Library" aria-label="Save Sky ${slot} to Library" hidden><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 22 20H2Z"/><path d="M12 9v5m0 3v.5"/></svg></button><button type="button" class="sky-library-icon-button" data-sky-loaded-detach data-slot="${slot}" title="Detach sky without deleting it" aria-label="Detach loaded sky from Sky ${slot}" hidden><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><use href="${iconDocumentHref()}#relphi-close"/></svg></button></div></div>
          <div class="sky-where-reference" data-sky-where-reference hidden><div class="sky-where-reference-row"><button type="button" class="sky-where-reference-value" data-sky-where-reference-value data-sky-where-edit data-slot="${slot}" title="Edit Where and When" aria-label="Edit Where and When"></button><div class="sky-where-reference-actions"><button type="button" class="sky-quick-copy-button sky-library-icon-button" data-copy-where-when aria-label="Copy Where and When" title="Copy Where and When">Copy</button></div></div></div>
        </div>
        <div data-sky-library-browser-mount></div>
        <section class="sky-where-when-summary" data-sky-where-summary="${slot}"${hasProfile?'':' hidden'}><a class="sky-ph-jump" aria-label="Open this time in Planetary Hours" data-sky-heptagram-frame="${slot}"><svg class="sky-ph-heptagram" data-sky-heptagram="${slot}" data-canonical-source-ready="pending" viewBox="8 8 344 344" role="img" aria-label="Planetary Hours heptagram for Sky ${slot}"></svg></a></section>
        <div class="sky-where-when-editor-mount" id="skyWhereWhenEditor${slot}" data-ww-editor-mount="${slot}" hidden></div>
      </div>
    </details>
    <div class="sky-card-fingerprint-tabs" data-sky-fingerprint-tabs="${slot}" role="tablist" aria-label="Sky ${slot} views">
      <button type="button" class="sky-card-fingerprint-tab" data-sky-drawer-tab="placements" role="tab" aria-controls="skyDrawerBody${slot}Placements">Planets &amp; Points</button>
      <button type="button" class="sky-card-fingerprint-tab" data-sky-drawer-tab="houses" role="tab" aria-controls="skyDrawerBody${slot}CardHits">Houses &amp; Signs</button>
      <button type="button" class="sky-card-fingerprint-tab" data-sky-drawer-tab="vocab" role="tab" aria-controls="skyDrawerBody${slot}Placements">Vocab</button>
    </div>
    <div class="sky-library-fingerprint-source" aria-hidden="true">${fingerprint(slot,'placements','Placements fingerprint')}${fingerprint(slot,'card-hits','Ruler fingerprint')}</div>
    <details class="sky-card-drawer" data-sky-drawer="placements" open>
      <summary class="sky-card-drawer-summary" tabindex="-1" aria-hidden="true"><span>Placements</span></summary>
      <div class="sky-card-drawer-body sky-where-when-placement-view" id="skyDrawerBody${slot}Placements" data-sky-drawer-mount="placements-view">
        <div class="sky-placement-copy-row"><strong class="sky-placement-copy-title">Placements</strong><button type="button" class="sky-quick-copy-button sky-placement-copy" data-copy-placements>Copy</button></div>
        <div data-sky-drawer-mount="placements"></div>
      </div>
    </details>
    <details class="sky-card-drawer" data-sky-drawer="card-hits">
      <summary class="sky-card-drawer-summary" tabindex="-1" aria-hidden="true"><span>Card Hits</span></summary>
      <div class="sky-card-drawer-body" id="skyDrawerBody${slot}CardHits" data-sky-drawer-mount="card-hits"></div>
    </details>
  </div>`;
}
function refs(slot){
  const root=body(slot)?.querySelector(':scope > .sky-card-drawers');if(!root)return null;
  return{
    root,
    where:root.querySelector('[data-sky-drawer-mount="where"]'),
    placements:root.querySelector('[data-sky-drawer-mount="placements"]'),
    placementsView:root.querySelector('[data-sky-drawer-mount="placements-view"]'),
    cardHits:root.querySelector('[data-sky-drawer-mount="card-hits"]'),
    whereFingerprint:root.querySelector('[data-sky-drawer-fingerprint="where"]'),
    placementFingerprint:root.querySelector('[data-sky-drawer-fingerprint="placements"]'),
    cardHitsFingerprint:root.querySelector('[data-sky-drawer-fingerprint="card-hits"]'),
    summary:root.querySelector('[data-sky-where-summary]'),
    heptagram:root.querySelector('[data-sky-heptagram]'),
    editor:root.querySelector('[data-ww-editor-mount]')
  };
}
function drawer(root,name){return root?.querySelector(`:scope > .sky-card-drawer[data-sky-drawer="${name}"]`)||null}
function drawerForView(root,view){return drawer(root,view==='houses'?'card-hits':view==='vocab'?'placements':view)}
// The drawer remains the sole owner of Library open state and of its
// editor/fingerprint mounts. Only its presentation is out of document flow.
function positionLibrary(slot){
  const target=drawer(refs(slot)?.root,'where');if(!target?.open)return;
  const anchor=panel(slot)?.querySelector('[data-saved-sky-trigger]');
  if(!anchor)return;
  const rect=anchor.getBoundingClientRect(),viewport=window.visualViewport;
  const leftEdge=viewport?.offsetLeft||0,topEdge=viewport?.offsetTop||0;
  const width=viewport?.width||innerWidth,height=viewport?.height||innerHeight;
  const gutter=8,w=Math.min(448,Math.max(0,width-gutter*2));
  const left=Math.max(leftEdge+gutter,Math.min(rect.left,leftEdge+width-w-gutter));
  const minHeight=Math.min(380,height-gutter*2);
  const top=Math.max(topEdge+gutter,Math.min(rect.bottom+6,topEdge+height-minHeight-gutter));
  target.style.left=left+'px';target.style.top=top+'px';
  target.style.width=w+'px';target.style.maxHeight=Math.max(0,topEdge+height-top-gutter)+'px';
}
function syncTabs(root){
  const slot=root.dataset.skyCardDrawers,library=drawer(root,'where'),trigger=panel(slot)?.querySelector('[data-saved-sky-trigger]');
  trigger?.setAttribute('aria-expanded',String(!!library?.open));
  root.querySelectorAll(':scope > .sky-card-fingerprint-tabs > [data-sky-drawer-tab]').forEach(button=>{
    const view=button.dataset.skyDrawerTab,target=drawerForView(root,view),current=view==='houses'?'houses':refs(slot)?.placementsView?.dataset.skyVocabView||'placements',active=!!target?.open&&view===current;
    button.dataset.active=String(active);button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;
  });
}
function closeOthers(root,target){if(target?.dataset.skyDrawer==='where')return;root.querySelectorAll(':scope > .sky-card-drawer[open]').forEach(other=>{if(other!==target)other.open=false})}
function activateDrawer(root,target){
  if(!target)return;if(target.open){closeOthers(root,target);syncTabs(root);return;}
  const slot=String(root.dataset.skyCardDrawers||''),name=String(target.dataset.skyDrawer||'');
  if(name==='where')window.dispatchEvent(new CustomEvent('relphi:sky-drawer-preparing',{detail:{slot,drawer:'where'}}));
  closeOthers(root,target);
  target.open=true;
  if(name==='where')positionLibrary(slot);
}
function installDrawerBehavior(slot,root){
  const save=root.querySelector('[data-sky-library-save]');
  if(save&&save.dataset.bound!=='true'){
    save.dataset.bound='true';
    save.addEventListener('click',()=>window.RelphiSkySaveNameDialog?.open?.(slot));
  }
  root.querySelectorAll(':scope > .sky-card-fingerprint-tabs > [data-sky-drawer-tab]').forEach(button=>{
    if(button.dataset.skyDrawerTabBound==='true')return;button.dataset.skyDrawerTabBound='true';
    button.addEventListener('click',()=>openDrawer(slot,button.dataset.skyDrawerTab));
  });
  root.querySelectorAll(':scope > .sky-card-drawer').forEach(details=>{
    details.removeAttribute('inert');details.removeAttribute('aria-disabled');
    const summary=details.querySelector(':scope > summary');summary?.removeAttribute('inert');summary?.removeAttribute('aria-disabled');
    if(details.dataset.skyDrawerBound==='true')return;details.dataset.skyDrawerBound='true';
    details.addEventListener('toggle',()=>{
      const name=details.dataset.skyDrawer||'';
      if(name==='where'&&details.open)positionLibrary(slot);
      syncTabs(root);
      window.dispatchEvent(new CustomEvent(details.open?'relphi:sky-drawer-opened':'relphi:sky-drawer-closed',{detail:{slot,drawer:name}}));
    });
  });
  syncTabs(root);
}
function sync(slot,payload){
  const current=refs(slot);if(!current)return null;
  const hasProfile=complete(payload),previous=current.root.dataset.whereWhenAvailable;
  current.summary.hidden=!hasProfile||profile(payload).timeUnknown===true;current.root.dataset.whereWhenAvailable=hasProfile?'true':'false';
  const metadata=payload?.metadata||{},savedName=String(metadata.savedSkyName||'').trim(),assigned=!!String(metadata.savedSkyId||'').trim();
  const loaded=current.root.querySelector('[data-sky-loaded-name]'),detach=current.root.querySelector('[data-sky-loaded-detach]');
  if(loaded)loaded.textContent=assigned?savedName||String(payload.name||'Saved sky'):hasProfile?String(payload?.name||'Working sky'):'No sky established';
  if(detach)detach.hidden=!(assigned||hasProfile);
  const save=current.root.querySelector('[data-sky-library-save]'),identity=window.RelphiSkySavedSkyIdentity?.identity?.(slot);
  if(save)save.hidden=!(window.RelphiSkyStartupMode?.[slot==='A'?'hasStoredSkyA':'hasStoredSkyB']?.()&&(!assigned||!identity?.saved||identity.dirty));
  const reference=current.root.querySelector('[data-sky-where-reference]'),referenceValue=current.root.querySelector('[data-sky-where-reference-value]');
  if(reference)reference.hidden=!hasProfile;
  if(referenceValue&&hasProfile){
    const editLabel=assigned?'Correct saved sky: '+(savedName||payload.name||'Saved sky'):'Edit Where and When';
    referenceValue.title=editLabel;referenceValue.setAttribute('aria-label',editLabel);
    const p=profile(payload),unknown=p.timeUnknown===true;
    const raw=String(p.dateTime||''),dt=window.luxon?.DateTime?.fromISO(raw,{zone:p.timeZone||'UTC',setZone:true});
    const date=dt?.isValid?dt.toFormat('LLLL d, yyyy',{locale:'en-US'}):raw.split('T')[0];
    const time=unknown?'Time unknown':dt?.isValid?dt.toFormat(raw.match(/T\\d{2}:\\d{2}:\\d{2}/)?'h:mm:ss a':'h:mm a',{locale:'en-US'}).replace(/AM|PM/g,v=>v==='AM'?'a.m.':'p.m.'):raw.split('T')[1]||'';
    const place=String(p.location||'').replace(/United States of America|United States$/i,'USA');
    referenceValue.replaceChildren();
    for(const [kind,value] of [['date',[date,time].filter(Boolean).join(' · ')],['place',place],['zone',p.timeZone||'']]){if(!value)continue;const line=document.createElement('span');line.className='sky-where-reference-'+kind;line.textContent=value;referenceValue.append(line)}
  }
  if(previous==='true'&&!hasProfile){current.editor.hidden=true;current.editor.replaceChildren();current.root.dataset.whereEditorExpanded='false';current.summary?.classList.remove('is-editor-expanded')}
  return current;
}
function ensure(slot,payload){
  installStyles();const host=body(slot);if(!host)return null;host.removeAttribute('inert');
  let current=refs(slot);
  if(!current){const holder=document.createElement('div');holder.innerHTML=markup(slot,complete(payload)).trim();host.replaceChildren(holder.firstElementChild);current=refs(slot)}
  installDrawerBehavior(slot,current.root);const result=sync(slot,payload);
  if(current.root.dataset.skyInitialDrawer==='where'&&!current.root.dataset.initialWhereOpened&&document.documentElement.dataset.skyLastMode!=='learn'&&(slot!=='B'||window.RelphiSkyStartupMode?.compareMode?.())&&!complete(payload)){
    current.root.dataset.initialWhereOpened='true';activateDrawer(current.root,drawer(current.root,'where'));
  }
  return result;
}
function setEditorExpanded(slot,expanded){const current=refs(slot);if(!current)return;current.editor.hidden=!expanded;current.summary?.classList.toggle('is-editor-expanded',!!expanded);current.root.dataset.whereEditorExpanded=expanded?'true':'false'}
function openDrawer(slot,name){const current=refs(slot);if(!current)return;const target=drawerForView(current.root,name);if(!target)return;activateDrawer(current.root,target);if(name==='placements'||name==='vocab')window.RelphiSkyVocab?.activate?.(slot,name);if(name==='houses')window.RelphiSkyCardHitsStructure?.activateView?.(slot,name);syncTabs(current.root)}
function closeLibrary(slot){const current=refs(slot);const target=drawer(current?.root,'where');if(target)target.open=false;if(current)syncTabs(current.root)}
function toggleLibrary(slot){const current=refs(slot),target=drawer(current?.root,'where');if(!target)return;if(target.open)closeLibrary(slot);else activateDrawer(current.root,target)}
function repair(){['A','B'].forEach(slot=>{const current=refs(slot);if(!current)return;installDrawerBehavior(slot,current.root);current.root.removeAttribute('inert');current.root.dataset.whereEditorExpanded=current.editor&&!current.editor.hidden?'true':'false'})}
window.RelphiSkyCardShell=Object.freeze({ensure,get:refs,sync,setEditorExpanded,openDrawer,closeLibrary,toggleLibrary,positionLibrary,syncNavigation:slot=>{const current=refs(slot);if(current)syncTabs(current.root)},profile,complete,repair});
window.addEventListener('relphi:sky-session-recovered',repair);
window.addEventListener('relphi:saved-sky-library-changed',()=>{for(const slot of ['A','B']){try{sync(slot,JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+slot)||'null'))}catch(_){}}});
installStyles();
})();
