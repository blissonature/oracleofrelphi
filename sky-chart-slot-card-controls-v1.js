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
    dispatchSkyBStorage(storedSkyBRaw());
    window.dispatchEvent(new CustomEvent('relphi:sky-b-restored'));
    dismissUndo();
    return true;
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
  function comparisonOrigin(sky){
    const p=window.RelphiSkyCardShell.profile(sky);
    const zone=p.timeZone||p.timezone;
    const DateTime=window.luxon?.DateTime;
    if(!DateTime)throw new Error('Date calculations are unavailable. Reload Sky Chart.');
    const birth=DateTime.fromISO(p.instant||p.dateTime||'',{zone});
    if(!zone||p.timeUnknown||!birth.isValid||!/[T ]\d{2}:\d{2}/.test(p.instant||p.dateTime))throw new Error('Choose a sky with a known date, time and time zone.');
    return {p,birth};
  }
  function coordinates(p){
    const lat=Number(p.latitude),lon=Number(p.longitude);
    if(!String(p.latitude??'').trim()||!String(p.longitude??'').trim()||!(Math.abs(lat)<=90&&Math.abs(lon)<=180))
      throw new Error('Both latitude and longitude are required.');
    return {lat,lon};
  }
  function davisonMoment(a,b){
    const first=coordinates(a.p),second=coordinates(b.p);
    // Uncorrected Davison. Average along the shorter longitude arc across ±180°.
    const arc=(second.lon-first.lon+540)%360-180;
    if(Math.abs(arc)===180)throw new Error('Opposite longitudes have no unique shortest midpoint.');
    const longitude=(first.lon+arc/2+540)%360-180;
    return {
      instant:new Date((a.birth.toMillis()+b.birth.toMillis())/2).toISOString(),
      place:{latitude:(first.lat+second.lat)/2,longitude,timezone:'UTC',canonical:'Davison midpoint',source:'davison'}
    };
  }
  function comparisonMenu(){
    const menu=document.createElement('details');
    menu.className='sky-sky-mode-selector';menu.dataset.compareInvitation='true';
    menu.hidden=true;
    menu.innerHTML=`<summary>Compare<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><use></use></svg></summary>
      <div class="sky-comparison-methods">
        <button type="button" data-card-compare-moment>Compare to Another Moment<small>Explore transits, synastry, or any two skies.</small></button>
        <button type="button" data-method="progression">Secondary Progressions<small>Advance one day for each year of life.</small></button>
        <button type="button" data-method="davison">Davison Relationship Chart<small>Find the midpoint in time and place between two births.</small></button>
        <form hidden>
          <strong></strong>
          <label>As of <input type="date" required></label>
          <label>Second birth sky<select required></select></label>
          <button type="submit">Calculate</button>
          <output aria-live="polite"></output>
        </form>
      </div>`;
    menu.querySelector('use').setAttribute('href',location.href.split('#')[0]+'#relphi-chevron-right');
    const form=menu.querySelector('form'),date=form.querySelector('input'),other=form.querySelector('select');
    const result=form.querySelector('output'),submit=form.querySelector('button');
    const actions=menu.querySelectorAll('[data-method]');
    const readA=()=>JSON.parse(window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY));
    let library=[],origin;
    function reset(){
      form.hidden=true;
      result.value='';
      actions.forEach(action=>action.setAttribute('aria-expanded','false'));
    }
    menu.querySelector('[data-card-compare-moment]').onclick=()=>{menu.open=false;startAddSkyB()};
    menu.ontoggle=()=>{if(!menu.open)reset();else{const calc=menu.parentElement?.querySelector('[data-calculate-invitation]');if(calc)calc.open=false}};
    form.oninput=()=>{result.value=''};
    for(const action of actions){
      action.setAttribute('aria-expanded','false');
      action.onclick=()=>{
        const close=action.getAttribute('aria-expanded')==='true';
        reset();
        if(close)return;
        action.setAttribute('aria-expanded','true');
        const method=form.dataset.method=action.dataset.method;
        const pair=method==='davison';
        form.querySelector('strong').textContent=action.firstChild.textContent;
        action.after(form);form.hidden=false;
        date.disabled=date.parentElement.hidden=pair;
        other.disabled=other.parentElement.hidden=!pair;
        submit.disabled=true;
        try{
          origin=readA();
          const {birth,p}=comparisonOrigin(origin);
          if(pair){
            const first=coordinates(p);
            library=window.RelphiSkySavedSkyIdentity.library().filter(sky=>{
              try{
                const candidate=comparisonOrigin(sky);
                const {lat,lon}=coordinates(candidate.p);
                return candidate.birth.toMillis()!==birth.toMillis() ||
                  lat!==first.lat || lon!==first.lon;
              }
              catch{return false}
            });
            other.replaceChildren(new Option('Choose from Sky Library',''));
            library.forEach((sky,i)=>other.add(new Option(sky.name,String(i))));
            if(!library.length)throw new Error('Save a second sky with a known birth time in Sky Library first.');
          }else{
            date.min=birth.toISODate();
            date.value=window.luxon.DateTime.now().setZone(birth.zoneName).toISODate();
            if(date.value<date.min)date.value=date.min;
          }
          submit.disabled=false;
          (pair?other:date).focus();
        }catch(error){result.value=error.message}
      };
    }
    form.onsubmit=async event=>{
      event.preventDefault();
      const method=form.dataset.method,sky=origin;
      submit.disabled=true;
      try{
        if(JSON.stringify(readA())!==JSON.stringify(sky))throw new Error('The sky changed. Reopen this technique to use the current sky.');
        const a=comparisonOrigin(sky);
        let instant,place,name;
        if(method==='davison'){
          const partner=library[other.value];
          ({instant,place}=davisonMoment(a,comparisonOrigin(partner)));
          name='Davison · '+partner.name;
        }else{
          const birth=a.birth;
          const target=window.luxon.DateTime.fromISO(date.value,{zone:birth.zoneName});
          const start=birth.startOf('day');
          if(!target.isValid||target<start)throw new Error('Choose a date on or after birth.');
          let age=target.year-start.year;
          if(start.plus({years:age})>target)age--;
          const birthday=start.plus({years:age}),next=start.plus({years:age+1});
          const {lat,lon}=coordinates(a.p);
          const years=age+target.diff(birthday,'days').days/next.diff(birthday,'days').days;
          instant=birth.toUTC().plus({milliseconds:Math.round(years*86400000)}).toISO();
          place={latitude:lat,longitude:lon,timezone:birth.zoneName,canonical:a.p.location||'Birthplace',source:'secondary-progression'};
          name='Progressed · '+date.value;
        }
        const prior=storedSkyBRaw();
        if(prior&&!window.confirm('Replace the current Sky B? Saved skies will stay in your Library.'))return;
        result.value='Calculating…';
        const requestValue=method==='davison'?other.value:date.value;
        const derived=await window.RelphiSkyWhereWhen.calculateComparison(place,instant,name,a.p.houseSystem);
        if(!menu.open||form.hidden||method!==form.dataset.method||origin!==sky||!menu.isConnected)return;
        if(requestValue!==(method==='davison'?other.value:date.value))return;
        if(JSON.stringify(readA())!==JSON.stringify(sky)||prior!==storedSkyBRaw()||window.RelphiSkyStartupMode.readMode()!=='single')
          throw new Error('The working sky changed. Reopen the comparison and try again.');
        const raw=JSON.stringify(derived);
        if(!restoreSkyB(raw))throw new Error('Sky B could not be opened.');
        menu.open=false;
        if(prior)offerUndo('B',prior,'Sky B replaced');
      }catch(error){result.value=error.message}
      finally{submit.disabled=false}
    };
    return menu;
  }
  // All within-sky calculations share the existing card-local action surface.
  // No derived result modifies Sky A, writes Sky B or creates a second wheel.
  function calculationMenu(){
    const menu=document.createElement('details');
    menu.className='sky-sky-mode-selector';menu.dataset.calculateInvitation='true';menu.hidden=true;
    menu.innerHTML=`<summary>Calculate<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><use></use></svg></summary>
      <div class="sky-comparison-methods">
        <button type="button" data-method="profection">Annual Profections<small>Activated house and Lord of the Year.</small></button>
        <button type="button" data-method="firdaria">Firdaria<small>Major and minor planetary time lords.</small></button>
        <button type="button" data-method="decennials">Decennials<small>Planetary decades and monthly subperiods.</small></button>
        <button type="button" data-method="releasing">Zodiacal Releasing<small>Major and minor periods from Fortune, Spirit or Eros.</small></button>
        <button type="button" data-method="lots">Hermetic Lots<small>Seven classical Lots, according to sect.</small></button>
        <button type="button" data-method="antiscia">Antiscia<small>Solstitial and equinoctial reflections.</small></button>
        <button type="button" data-method="twelfth">Twelfth Parts<small>Dodecatemoria of the placements.</small></button>
        <button type="button" data-method="midpoints">Midpoints<small>Near and far midpoints of two placements.</small></button>
        <form hidden>
          <strong></strong>
          <label data-calc-input="date">As of <input type="date" required></label>
          <label data-calc-input="nodes">Night-chart node order<select><option value="after-mars">After Mars</option><option value="last">After Mercury</option></select></label>
          <label data-calc-input="lot">Release from<select><option>Spirit</option><option>Fortune</option><option>Eros</option></select></label>
          <label data-calc-input="first">First placement<select required></select></label>
          <label data-calc-input="second">Second placement<select required></select></label>
          <button type="submit">Calculate</button>
          <output aria-live="polite"></output>
          <div data-calc-results></div>
        </form>
      </div>`;
    menu.querySelector('use').setAttribute('href',location.href.split('#')[0]+'#relphi-chevron-right');
    const form=menu.querySelector('form'),output=form.querySelector('output'),results=form.querySelector('[data-calc-results]'),submit=form.querySelector('[type=submit]');
    const field=name=>form.querySelector('[data-calc-input="'+name+'"]'),input=name=>field(name).querySelector('input,select');
    const techniques=menu.querySelectorAll('[data-method]'),engine=window.RelphiSkyCalculations,structure=window.RelphiSkyCardHitsStructure;
    let origin=null,originRaw=null,points=[];
    const timed=method=>['profection','firdaria','decennials','releasing'].includes(method);
    function clearResult(){output.value='';results.replaceChildren();structure.clearCalculatedLord()}
    function reset(){
      form.hidden=true;clearResult();techniques.forEach(b=>b.setAttribute('aria-expanded','false'));origin=null;originRaw=null;
    }
    function setInput(name,visible){field(name).hidden=!visible;input(name).disabled=!visible}
    function ageAt(birth,target){
      const start=birth.startOf('day');
      if(!target.isValid||target<start)throw new Error('Choose a date on or after birth.');
      let age=target.year-start.year;
      if(start.plus({years:age})>target)age--;
      const birthday=start.plus({years:age}),next=start.plus({years:age+1});
      return {age,birthday,next,fraction:age+target.diff(birthday,'days').days/next.diff(birthday,'days').days};
    }
    function dateAtAge(birth,age){
      const whole=Math.floor(age),start=birth.startOf('day').plus({years:whole}),end=birth.startOf('day').plus({years:whole+1});
      return start.plus({milliseconds:Math.round((end.toMillis()-start.toMillis())*(age-whole))});
    }
    const dates=(start,end)=>start.toLocaleString()+' – '+end.toLocaleString()+' (end exclusive)';
    function row(name,value,glyph){
      const item=document.createElement('div');item.className='sky-calculation-row';
      const label=document.createElement('span');
      if(glyph)label.innerHTML=window.RelphiGlyphComponent.inlineMarkup(glyph.toLowerCase(),18);
      label.append(document.createTextNode(name));const text=document.createElement('span');text.textContent=value;
      item.append(label,text);results.append(item);window.RelphiGlyphComponent.hydrateInline(item);
    }
    function coordinate(value){
      const position=window.RelphiSkyCoordinatePrecision.formatPlacement(value);
      const house=structure.calculationHouse(origin,value);
      return position.full+(house?' · H'+house:'')+' · '+engine.ruler(value);
    }
    function lord(label,name){
      const btn=document.createElement('button');btn.type='button';btn.dataset.calcLord=name;btn.setAttribute('aria-pressed','false');
      btn.innerHTML=window.RelphiGlyphComponent.inlineMarkup(name.toLowerCase().replace(/ /g,'-'),24);
      const span=document.createElement('span');span.textContent=label+' · '+name;btn.append(span);results.append(btn);
      window.RelphiGlyphComponent.hydrateInline(btn);
      btn.onclick=()=>{
        structure.toggleCalculatedLord('A',name);
      };
    }
    menu.ontoggle=()=>{if(!menu.open)reset();else{const compare=menu.parentElement?.querySelector('[data-compare-invitation]');if(compare)compare.open=false}};
    form.oninput=clearResult;
    for(const action of techniques){
      action.setAttribute('aria-expanded','false');
      action.onclick=()=>{
        const close=action.getAttribute('aria-expanded')==='true';reset();if(close)return;
        action.setAttribute('aria-expanded','true');
        const method=form.dataset.method=action.dataset.method;
        form.querySelector('strong').textContent=action.firstChild.textContent;
        action.after(form);form.hidden=false;submit.disabled=true;
        for(const key of ['date','nodes','lot','first','second'])setInput(key,false);
        try{
          originRaw=window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY);origin=JSON.parse(originRaw);points=structure.calculationPoints(origin);
          if(!points.length)throw new Error('Load a sky first.');
          if(timed(method)){
            const {birth}=comparisonOrigin(origin);
            setInput('date',true);input('date').min=birth.toISODate();
            input('date').value=window.luxon.DateTime.now().setZone(birth.zoneName).toISODate();
            if(input('date').value<input('date').min)input('date').value=input('date').min;
            if(method==='firdaria')setInput('nodes',engine.sect(points)==='night');
            if(method==='releasing')setInput('lot',true);
          }
          if(method==='lots'&&origin.calcProfile?.timeUnknown)throw new Error('Lots require a known Ascendant and sect.');
          if(method==='midpoints'){
            for(const key of ['first','second']){
              setInput(key,true);input(key).replaceChildren(...points.map(p=>new Option(p.name,p.id)));
            }
            input('second').selectedIndex=1;
          }
          submit.disabled=false;
        }catch(error){output.value=error.message}
      };
    }
    form.onsubmit=event=>{
      event.preventDefault();clearResult();
      try{
        if(window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY)!==originRaw)throw new Error('The sky changed. Reopen the technique.');
        const method=form.dataset.method;
        if(timed(method)){
          const {birth}=comparisonOrigin(origin),target=window.luxon.DateTime.fromISO(input('date').value,{zone:birth.zoneName});
          const {age,birthday,next,fraction}=ageAt(birth,target);
          if(method==='profection'){
            const {house,sign,lord:planet}=structure.annualProfection(origin,age);
            output.value=`Age ${age} · House ${house} · ${sign}\n${dates(birthday,next)}`;
            lord('Lord of the Year',planet);
          }else if(method==='firdaria'){
            const day=engine.sect(points)==='day',period=engine.firdaria(fraction,day,input('nodes').value);
            output.value=`Age ${age} · ${day?'Day':'Night'} chart\n${dates(dateAtAge(birth,period.start),dateAtAge(birth,period.end))}`;
            lord('Major lord',period.lord);
            if(period.sub){row('Subperiod',dates(dateAtAge(birth,period.subStart),dateAtAge(birth,period.subEnd)));lord('Minor lord',period.sub)}
          }else if(method==='decennials'){
            const start=birth.startOf('day'),period=engine.decennials(points,target.diff(start,'days').days);
            output.value=`Age ${age} · Sect luminary start\n${dates(start.plus({days:period.start}),start.plus({days:period.end}))}\n360-day years`;
            lord('Major lord',period.lord);
            row('Subperiod',dates(start.plus({days:period.subStart}),start.plus({days:period.subEnd})));
            lord('Minor lord',period.sub);
          }else{
            const lot=engine.lots(points).find(p=>p.name===input('lot').value);
            if(!lot)throw new Error('This Lot requires another placement.');
            const start=birth.startOf('day'),period=engine.releasing(lot.longitude,target.diff(start,'days').days);
            output.value=`Age ${age} · Level 1 · ${lot.name}\n${period.sign} · ${dates(start.plus({days:period.start}),start.plus({days:period.end}))}\n360-day years`;
            lord('Major lord',period.lord);
            row('Level 2 · '+period.subSign,dates(start.plus({days:period.subStart}),start.plus({days:period.subEnd})));
            if(period.loosing)row('Loosing of the Bond','Opposite-sign sequence');
            lord('Minor lord',period.subLord);
          }
        }else if(method==='lots'){
          output.value=engine.sect(points)==='day'?'Day formula · Paulus':'Night formula · Paulus';
          engine.lots(points).forEach(p=>row(p.name,coordinate(p.longitude),p.id));
          if(origin.calcProfile?.showHermeticLots!==true){
            const show=document.createElement('button');show.type='button';show.textContent='Show on wheel';
            show.onclick=()=>{
              if(!window.RelphiSkyExtraPoints.setHermeticLots('A',true))return;
              originRaw=window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY);origin=JSON.parse(originRaw);show.remove();
            };
            results.append(show);
          }
        }else if(method==='antiscia'){
          output.value='Antiscia · Contra-antiscia';
          points.forEach(p=>row(p.name,coordinate(engine.antiscia(p.longitude))+' / '+coordinate(engine.contraAntiscia(p.longitude)),p.id));
        }else if(method==='twelfth'){
          output.value='12 subdivisions per sign';
          points.forEach(p=>row(p.name,coordinate(engine.twelfth(p.longitude)),p.id));
        }else if(method==='midpoints'){
          const a=points.find(p=>p.id===input('first').value),b=points.find(p=>p.id===input('second').value);
          if(!a||!b||a===b)throw new Error('Choose two distinct placements.');
          const m=engine.midpoints(a.longitude,b.longitude);
          output.value=a.name+' / '+b.name;
          row(m.ambiguous?'Midpoint 1':'Near midpoint',coordinate(m.near));row(m.ambiguous?'Midpoint 2':'Far midpoint',coordinate(m.far));
        }
      }catch(error){output.value=error.message}
    };
    menu.refresh=()=>{if(originRaw!==null&&window.RelphiSkyWorkingStorage.getItem(SKY_A_KEY)!==originRaw){reset();menu.open=false}};
    return menu;
  }
  function ensureAddControl(){
    const refs=window.RelphiSkyCardShell?.get?.('A');
    const root=refs?.root;
    if(!root)return;
    let invitation=root.querySelector(':scope > [data-compare-invitation]');
    if(!invitation){
      invitation=comparisonMenu();
      root.append(invitation);
    }
    let calculate=root.querySelector(':scope > [data-calculate-invitation]');
    if(!calculate){calculate=calculationMenu();root.append(calculate)}
    const visible=window.RelphiSkyStartupMode?.readMode?.()==='single'&&window.RelphiSkyStartupMode?.hasStoredSkyA?.()===true&&!window.RelphiSkyWhereWhenTransaction?.active?.();
    // Avoid a mutation loop: the slot controller observes hidden attributes.
    if(invitation.hidden===visible)invitation.hidden=!visible;
    if(!visible&&invitation.open)invitation.open=false;
    calculate.refresh();
    if(calculate.hidden===visible)calculate.hidden=!visible;
    if(!visible&&calculate.open)calculate.open=false;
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
    window.addEventListener('relphi:sky-card-ruler-focus-changed',event=>{
      const detail=event.detail||{};
      document.querySelectorAll('[data-calc-lord]').forEach(b=>b.setAttribute('aria-pressed',String(detail.active===true&&detail.ruler===b.dataset.calcLord&&detail.slot==='A')));
    });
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
