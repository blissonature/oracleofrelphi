// Present Sky B comparison presence as paired card-local icon controls.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkySlotCardControlsV3)return;
  window.__relphiSkySlotCardControlsV1=true;
  window.__relphiSkySlotCardControlsV2=true;
  window.__relphiSkySlotCardControlsV3=true;

  const SKY_A_KEY='relphiSkyChartA';
  const SKY_B_KEY='relphiSkyChartB';
  const LIVE_AGE_KEYS={A:'relphiSkyLiveAgeAnchorA',B:'relphiSkyLiveAgeAnchorB'};
  let queued=false;
  let undoTimer=0;
  let promoting=false;

  function icon(kind){
    const span=document.createElement('span');
    span.className=`sky-slot-card-icon sky-slot-card-icon--${kind}`;
    span.setAttribute('aria-hidden','true');
    return span;
  }
  function storedSkyBRaw(){
    try{return window.RelphiSkyWorkingStorage.getItem(SKY_B_KEY)}catch(_){return null}
  }
  function hasStoredSkyB(){
    try{
      const startup=window.RelphiSkyStartupMode;
      if(typeof startup?.hasStoredSkyB==='function')return startup.hasStoredSkyB();
      return !!startup?.read?.(SKY_B_KEY);
    }catch(_){return false}
  }

  function skyBPresent(){
    return document.documentElement.dataset.skyBPresent==='true';
  }

  function startAddSkyB(){
    const startup=window.RelphiSkyStartupMode;
    if(!startup?.hasStoredSkyA?.())return false;
    // A prior committed B belongs to the visitor. Re-enter comparison without
    // discarding it; only a genuinely empty B needs the builder.
    const hasB=hasStoredSkyB(),root=document.documentElement;
    const mode=startup.writeMode('comparison');
    if(!hasB){
      root.dataset.skyBEditing='true';
      const panel=document.getElementById('skyFoundationB');
      if(panel)panel.hidden=false;
      window.RelphiSkyCardShell?.ensure?.('B',null);
      window.RelphiSkyCardShell?.openDrawer?.('B','where');
      if(!window.RelphiSkyWhereWhenTransaction?.slots?.().includes('B'))window.RelphiSkyWhereWhen?.editSaved?.('B');
    }
    window.dispatchEvent(new CustomEvent('relphi:sky-experience-changed',{detail:{mode}}));
    schedule();
    return true;
  }
  function releaseSkyBWhereWhen(){
    const transaction=window.RelphiSkyWhereWhenTransaction;
    try{transaction?.cancel?.('B')}catch(_){}
    try{window.RelphiSkyCardShell?.setEditorExpanded?.('B',false)}catch(_){}
    document.querySelectorAll('.sky-where-when-editor[data-slot="B"]').forEach(form=>form.remove());
    try{
      if(transaction?.active?.()===false){
        document.documentElement.dataset.skyWhereWhenEditing='false';
        document.documentElement.dataset.skyWhereWhenEditingSlots='';
      }
    }catch(_){}
  }
  function removeSkyB(){
    releaseSkyBWhereWhen();
    try{window.RelphiSkyWorkingStorage.removeItem(SKY_B_KEY)}catch(_){return}
    window.dispatchEvent(new CustomEvent('relphi:sky-working-slot-cleared',{detail:{slot:'B',action:'remove'}}));
    delete document.documentElement.dataset.skyBEditing;
    const startup=window.RelphiSkyStartupMode;
    startup.writeMode('single');
    dispatchSkyBStorage(null);
    window.dispatchEvent(new CustomEvent('relphi:sky-b-removed'));
  }
  function ensureRemoveControl(){
    const heading=document.querySelector('#skyFoundationB > .sky-foundation-heading');
    if(!heading)return;
    const present=skyBPresent();
    let remove=heading.querySelector('[data-remove-sky-b]');
    if(present&&!remove){
      remove=document.createElement('button');
      remove.type='button';
      remove.className='sky-slot-presence-button sky-slot-remove';
      remove.dataset.removeSkyB='true';
      remove.textContent='Remove Sky B';
      remove.addEventListener('click',event=>{
        event.preventDefault();
        event.stopPropagation();
        removeSkyB();
      });
      heading.appendChild(remove);
    }
    if(remove&&remove.hidden===present)remove.hidden=!present;
  }

  function dismissUndo(){
    clearTimeout(undoTimer);
    undoTimer=0;
    document.querySelector('.sky-slot-undo-toast')?.remove();
  }
  function dispatchStorage(key,raw){
    try{
      window.dispatchEvent(new StorageEvent('storage',{key,newValue:raw,storageArea:localStorage}));
      return;
    }catch(_){}
    const event=new Event('storage');
    try{Object.defineProperty(event,'key',{value:key})}catch(_){}
    try{Object.defineProperty(event,'newValue',{value:raw})}catch(_){}
    window.dispatchEvent(event);
  }
  function dispatchSkyAStorage(raw){dispatchStorage(SKY_A_KEY,raw)}
  function dispatchSkyBStorage(raw){dispatchStorage(SKY_B_KEY,raw)}
  function restoreSkyB(raw){
    if(!raw||!window.RelphiSkyStartupMode.hasStoredSkyA())return;
    try{window.RelphiSkyWorkingStorage.setItem(SKY_B_KEY,raw)}catch(_){return}
    delete document.documentElement.dataset.skyBEditing;
    const startup=window.RelphiSkyStartupMode;
    startup.writeMode('comparison');
    dispatchSkyBStorage(raw);
    window.dispatchEvent(new CustomEvent('relphi:sky-b-restored'));
    dismissUndo();
  }
  function offerNotice(message){
    dismissUndo();
    const toast=document.createElement('div');toast.className='sky-slot-undo-toast';toast.setAttribute('role','status');toast.textContent=String(message||'Updated');
    document.body.appendChild(toast);undoTimer=window.setTimeout(dismissUndo,3500);
  }
  function offerUndo(slot,raw,label){
    if(!raw)return;
    dismissUndo();
    const toast=document.createElement('div');toast.className='sky-slot-undo-toast';toast.setAttribute('role','status');
    const message=document.createElement('span');message.textContent=label||'Sky changed';
    const undo=document.createElement('button');undo.type='button';undo.className='sky-slot-undo-button';undo.textContent='Undo';
    undo.addEventListener('click',event=>{
      event.preventDefault();event.stopPropagation();
      if(slot==='B'){restoreSkyB(raw);return}
      try{window.RelphiSkyWorkingStorage.setItem(SKY_A_KEY,raw)}catch(error){console.error(error);return}
      dispatchSkyAStorage(raw);try{window.RelphiSkyCardShell?.sync?.('A',JSON.parse(raw))}catch(_){}
      dismissUndo();
    });
    toast.append(message,undo);document.body.appendChild(toast);
    undoTimer=window.setTimeout(dismissUndo,6000);
  }
  function showUndo(raw){offerUndo('B',raw,'Sky B removed')}
  function bindRemoveUndo(remove){
    if(remove.dataset.cardUndoBound==='true')return;
    remove.dataset.cardUndoBound='true';
    remove.addEventListener('click',()=>{
      const snapshot=storedSkyBRaw();
      if(!snapshot)return;
      setTimeout(()=>{
        if(!hasStoredSkyB())showUndo(snapshot);
      },0);
    },true);
  }
  function styleRemove(){
    const remove=document.querySelector('#skyFoundationB > .sky-foundation-heading [data-remove-sky-b]');
    if(!remove)return;
    bindRemoveUndo(remove);
    if(remove.dataset.cardIconified==='close')return;
    remove.dataset.cardIconified='close';
    remove.classList.add('sky-slot-card-control','sky-slot-card-control--remove');
    remove.setAttribute('aria-label','Remove Sky B');
    remove.title='Remove Sky B';
    remove.replaceChildren(icon('close'));
  }

  function suppressInternalAdd(){
    const add=document.querySelector('#skyFoundationComparison > .sky-foundation-heading [data-add-sky-b]');
    if(add){
      add.classList.add('sky-slot-internal-add');
      add.setAttribute('aria-hidden','true');
      add.tabIndex=-1;
    }
  }

  // Keep slot identity canonical: when A is removed while B still exists,
  // the remaining sky becomes A and comparison mode collapses to standalone.
  function promoteSkyBToA(){
    if(promoting)return false;
    let rawB=null,activeA=null;
    try{
      activeA=window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY);
      rawB=window.RelphiSkyWorkingStorage.getItem(SKY_B_KEY);
    }catch(_){return false}
    if(activeA||!rawB||!hasStoredSkyB())return false;

    promoting=true;
    let promoted=null;
    try{
      window.RelphiSkyWorkingStorage.setItem(SKY_A_KEY,rawB);
      try{promoted=JSON.parse(rawB)}catch(_){}
      const ageB=window.RelphiSkyWorkingStorage.getItem(LIVE_AGE_KEYS.B);
      if(ageB===null)window.RelphiSkyWorkingStorage.removeItem(LIVE_AGE_KEYS.A);
      else window.RelphiSkyWorkingStorage.setItem(LIVE_AGE_KEYS.A,ageB);
      window.RelphiSkyWorkingStorage.removeItem(LIVE_AGE_KEYS.B);
    }catch(_){promoting=false;return false}

    removeSkyB();
    dispatchSkyAStorage(rawB);
    window.RelphiSkyCardShell?.sync?.('A',promoted);
    window.dispatchEvent(new CustomEvent('relphi:sky-b-promoted-to-a',{detail:{from:'B',to:'A'}}));
    promoting=false;schedule();return true;
  }
  function closeSkyA(){
    const storage=window.RelphiSkyWorkingStorage,startup=window.RelphiSkyStartupMode;
    const comparing=startup.compareMode(),old=storage.getItem(SKY_A_KEY);
    try{
      window.RelphiSkyWhereWhenTransaction?.cancel?.('A');
      window.RelphiSkyCardShell?.setEditorExpanded?.('A',false);
      window.RelphiSkyCardShell?.get?.('A')?.editor?.replaceChildren();
      storage.removeItem(SKY_A_KEY);
      if(comparing&&hasStoredSkyB())return promoteSkyBToA();
      if(comparing)removeSkyB();else startup.writeMode('single');
      dispatchSkyAStorage(null);
      window.RelphiSkyCardShell?.sync?.('A',null);
      window.dispatchEvent(new CustomEvent('relphi:sky-working-slot-cleared',{detail:{slot:'A',action:'close'}}));
      window.RelphiSkyCardShell?.openDrawer?.('A','where');
      window.dispatchEvent(new CustomEvent('relphi:sky-drawer-opened',{detail:{slot:'A',drawer:'where'}}));
      if(old&&!comparing)offerUndo('A',old,'Sky closed');
      return true;
    }catch(error){console.error('Close Sky A failed',error);return false}
  }

  function swapSkies(){
    let rawA=null,rawB=null,ageA=null,ageB=null;
    try{
      rawA=window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY);rawB=window.RelphiSkyWorkingStorage.getItem(SKY_B_KEY);
      ageA=window.RelphiSkyWorkingStorage.getItem(LIVE_AGE_KEYS.A);ageB=window.RelphiSkyWorkingStorage.getItem(LIVE_AGE_KEYS.B);
      if(!rawA||!rawB)return false;
      const skyA=JSON.parse(rawA),skyB=JSON.parse(rawB);
      if(!Object.keys(skyA?.placements||skyA?.positions||{}).length||!Object.keys(skyB?.placements||skyB?.positions||{}).length)return false;
      window.RelphiSkyWorkingStorage.setItem(SKY_A_KEY,rawB);window.RelphiSkyWorkingStorage.setItem(SKY_B_KEY,rawA);
      if(ageB===null)window.RelphiSkyWorkingStorage.removeItem(LIVE_AGE_KEYS.A);else window.RelphiSkyWorkingStorage.setItem(LIVE_AGE_KEYS.A,ageB);
      if(ageA===null)window.RelphiSkyWorkingStorage.removeItem(LIVE_AGE_KEYS.B);else window.RelphiSkyWorkingStorage.setItem(LIVE_AGE_KEYS.B,ageA);
    }catch(_){return false}
    dispatchSkyAStorage(rawB);dispatchSkyBStorage(rawA);
    let skyA=null,skyB=null;try{skyA=JSON.parse(rawB);skyB=JSON.parse(rawA)}catch(_){}
    try{window.RelphiSkyCardShell?.sync?.('A',skyA);window.RelphiSkyCardShell?.sync?.('B',skyB)}catch(_){}
    [['A',skyA],['B',skyB]].forEach(([slot,value])=>window.dispatchEvent(new CustomEvent('relphi:saved-sky-loaded',{detail:{slot,id:String(value?.metadata?.savedSkyId||''),name:String(value?.name||value?.displayName||value?.skyName||value?.title||''),source:'swap-skies'}})));
    window.dispatchEvent(new CustomEvent('relphi:sky-slots-swapped',{detail:{A:'B',B:'A'}}));
    [['A',skyA],['B',skyB]].forEach(([slot,value])=>{
      const name=String(value?.name||value?.displayName||value?.skyName||value?.title||'Where and When');
      window.dispatchEvent(new CustomEvent('relphi:sky-name-updated',{detail:{slot,name,source:'swap-skies'}}));
    });
    schedule();return true;
  }
  function ensureAddControl(){
    const refs=window.RelphiSkyCardShell?.get?.('A');
    const root=refs?.where;
    if(!root)return;
    let invitation=root.querySelector(':scope > [data-compare-invitation]');
    if(!invitation){
      invitation=document.createElement('nav');
      invitation.className='sky-sky-mode-selector';invitation.dataset.compareInvitation='true';
      invitation.setAttribute('aria-label','Compare Sky A');
      invitation.hidden=true;
      const button=document.createElement('button');button.type='button';button.dataset.cardCompareMoment='true';
      const label=document.createElement('span');label.textContent='Compare to another moment';
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 20 20');svg.setAttribute('width','20');svg.setAttribute('height','20');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
      const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href',location.href.split('#')[0]+'#relphi-chevron-right');svg.appendChild(use);button.append(label,svg);
      button.addEventListener('click',startAddSkyB);invitation.appendChild(button);root.append(invitation);
    }
    const visible=window.RelphiSkyStartupMode?.readMode?.()==='single'&&window.RelphiSkyStartupMode?.hasStoredSkyA?.()===true&&!window.RelphiSkyWhereWhenTransaction?.active?.();
    // Avoid a mutation loop: the slot controller observes hidden attributes.
    if(invitation.hidden===visible)invitation.hidden=!visible;
  }
  function ensureCloseAControl(){
    const heading=document.querySelector('#skyFoundationA > .sky-foundation-heading');
    if(!heading)return;
    let close=heading.querySelector('[data-close-sky-a]');
    if(!close){
      close=document.createElement('button');
      close.type='button';
      close.className='sky-slot-card-control sky-slot-card-control--remove';
      close.dataset.closeSkyA='true';
      close.setAttribute('aria-label','Close Sky A');
      close.title='Close Sky A';
      close.appendChild(icon('close'));
      close.addEventListener('click',event=>{
        event.preventDefault();
        event.stopPropagation();
        closeSkyA();
      });
      heading.appendChild(close);
    }
    const hidden=document.documentElement.dataset.skyLastMode==='learn';
    if(close.hidden!==hidden)close.hidden=hidden;
  }
  function syncSwap(){
    const button=document.getElementById('skyComparisonSwap');if(!button)return;
    const visible=skyBPresent()&&window.RelphiSkyStartupMode?.hasStoredSkyA?.()&&hasStoredSkyB();
    if(button.hidden===Boolean(visible))button.hidden=!visible;
    if(!button.dataset.bound){button.dataset.bound='true';button.addEventListener('click',()=>{if(!swapSkies())offerNotice('The skies could not be swapped.')})}
  }
  function sync(){
    queued=false;
    syncSwap();
    suppressInternalAdd();
    ensureAddControl();
    ensureCloseAControl();
    ensureRemoveControl();
    styleRemove();
  }
  function schedule(){if(queued)return;queued=true;requestAnimationFrame(sync)}
  function handleStorage(){schedule()}
  function start(){
    sync();
    const root=document.getElementById('skyFoundationRoot')||document.body;
    new MutationObserver(schedule).observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-sky-b-present','data-sky-b-editing','data-sky-last-mode']});
    window.addEventListener('storage',handleStorage);
    window.addEventListener('relphi:sky-foundation-ready',schedule);
    window.addEventListener('relphi:sky-session-recovered',schedule);
    window.addEventListener('relphi:sky-where-when-edit-state-changed',event=>{
      const slots=Array.isArray(event.detail?.slots)?event.detail.slots:[];
      if(slots.includes('B')||hasStoredSkyB()||document.documentElement.dataset.skyBEditing!=='true')return schedule();
      delete document.documentElement.dataset.skyBEditing;
      const startup=window.RelphiSkyStartupMode;
      startup?.syncRoot?.();
      schedule();
    });
  }
  window.RelphiSkySlotControls=Object.freeze({
    addSkyB:startAddSkyB,
    removeSkyB,
    promoteSkyBToA,
    closeSkyA,
    swapSkies,
    hasSkyB:skyBPresent,
    hasStoredSkyB,
    offerUndo,
    offerNotice
  });
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();
