// Stable save-name dialog. It is intentionally separate from the Saved Skies popover
// so mobile virtual-keyboard viewport changes cannot destroy or replace the focused input.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkySavedSkyNameDialogV1)return;
  window.__relphiSkySavedSkyNameDialogV1=true;

  const LIBRARY_KEY='relphiSkyLibraryV1';
  const SLOT_KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
  const GENERIC_NAMES=new Set(['','current sky','sky a','sky b','standalone sky','comparison','unnamed sky','untitled sky','unsaved sky','now']);
  let activeSlot=null;
  let overlay=null;
  let input=null;
  let status=null;
  let editingRecordId='',recoveryId='';
  let draft={owner:[],associate:[],groups:[]};
  let mergePending=null;
  let correctingSavedSky=false;
  let requiredName=false;
  const pendingNames=[];

  const normalize=value=>String(value||'').trim().toLowerCase().replace(/\s+/g,' ');
  const clone=value=>JSON.parse(JSON.stringify(value));
  function readJson(key,fallback){try{const raw=window.RelphiSkyWorkingStorage.getItem(key);return raw?JSON.parse(raw):fallback}catch(_){return fallback}}
  function writeJson(key,value){try{window.RelphiSkyWorkingStorage.setItem(key,JSON.stringify(value));return true}catch(_){return false}}
  function payload(slot){return readJson(SLOT_KEYS[slot],null)}
  function placementSource(value){
    if(!value||typeof value!=='object')return{};
    const source=[value.placements,value.positions,value.points,value.bodies].find(candidate=>candidate&&typeof candidate==='object'&&!Array.isArray(candidate))||value;
    return Object.fromEntries(Object.entries(source).filter(([key,item])=>item&&typeof item==='object'&&!Array.isArray(item)&&!/^(calcProfile|metadata|profile|location|notes|houseCusps|cusps|houses)$/i.test(key)&&(Number.isFinite(Number(item.longitude))||item.sign||item.zodiac)));
  }
  function hasPlacements(value){return Object.keys(placementSource(value)).length>0}
  function library(){const list=readJson(LIBRARY_KEY,[]);return Array.isArray(list)?list.filter(record=>record&&String(record.name||'').trim()&&hasPlacements(record)):[]}
  function recordRef(record){return String(record?.id||record?.savedSkyId||record?.metadata?.savedSkyId||`legacy:${normalize(record?.name)}`)}
  function newId(){return `sky-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`}
  function candidateName(value){
    for(const candidate of [value?.metadata?.savedSkyName,value?.name,value?.displayName,value?.skyName,value?.title,value?.calcProfile?.name,value?.calcProfile?.title]){
      const name=String(candidate||'').trim();
      if(!GENERIC_NAMES.has(normalize(name)))return name;
    }
    return '';
  }
  function applyNamedIdentity(value,name,id){
    const next=clone(value||{});
    next.name=name;next.title=name;next.displayName=name;next.skyName=name;
    next.metadata=next.metadata&&typeof next.metadata==='object'?next.metadata:{};
    next.metadata.savedSkyId=id;next.metadata.savedSkyName=name;next.metadata.savedSkyLoadedAt=new Date().toISOString();next.metadata.name=name;next.metadata.title=name;
    next.calcProfile=next.calcProfile&&typeof next.calcProfile==='object'?next.calcProfile:{};
    next.calcProfile.name=name;next.calcProfile.title=name;
    return next;
  }
  function announceName(slot,name,id){
    window.dispatchEvent(new CustomEvent('relphi:sky-name-updated',{detail:{slot,name,source:'saved-sky'}}));
    window.dispatchEvent(new CustomEvent('relphi:saved-sky-active-changed',{detail:{slot,name,id}}));
  }
  const records=()=>window.RelphiSkyLibraryRecords;
  const ehtml=x=>String(x==null?'':x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&quot;',"'":'&#39;'}[ch]));
  function activeSky(){return recoveryId?window.RelphiSkyWorkingStorage?.peekRecovery?.(recoveryId):activeSlot?payload(activeSlot):editingRecordId?records()?.library()?.find(r=>records().ref(r)===editingRecordId):null}
  function suggested(sky){return window.RelphiSkySuggestedName?.format?.(sky)||candidateName(sky)||''}
  function syncChosen(role){
    const host=overlay?.querySelector('[data-entity-picked="'+role+'"]');if(!host)return;
    host.replaceChildren();
    draft[role].forEach((entry,index)=>{
      const chip=document.createElement('span');chip.className='sky-save-entity-chip';
      const label=document.createElement('span');label.textContent=entry.name;
      const remove=document.createElement('button');remove.type='button';remove.textContent='×';
      remove.setAttribute('aria-label','Remove '+entry.name);remove.addEventListener('click',()=>{draft[role].splice(index,1);syncChosen(role)});
      chip.append(label,remove);host.appendChild(chip);
    });
  }
  function suggestEntities(role){
    const input=overlay?.querySelector('[data-entity-query="'+role+'"]'),host=overlay?.querySelector('[data-entity-options="'+role+'"]');
    if(!input||!host)return;
    const q=input.value.trim();host.replaceChildren();host.hidden=!q;if(!q)return;
    const people=records()?.entities()||[],matches=people.filter(x=>x.name.toLowerCase().includes(q.toLowerCase())).slice(0,8);
    const add=(label,data)=>{
      const button=document.createElement('button');button.type='button';button.className='sky-save-entity-option';button.textContent=label;
      button.addEventListener('click',()=>{if(!draft[role].some(x=>data.id?x.id===data.id:!x.id&&x.name===data.name))draft[role].push(data);input.value='';host.hidden=true;syncChosen(role)});
      host.appendChild(button);
    };
    matches.forEach(x=>add(x.name,{id:x.id,name:x.name}));
    add('Create Entity “'+q+'”',{name:q});
  }
  function syncGroups(){
    const host=overlay?.querySelector('[data-save-groups]');if(!host)return;host.replaceChildren();
    const names=[...new Set([...(records()?.groups()||[]),...draft.groups])];
    for(const name of names){
      const label=document.createElement('label');label.className='sky-save-group-item';
      const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=draft.groups.includes(name);
      checkbox.addEventListener('change',()=>{if(checkbox.checked)draft.groups.push(name);else draft.groups=draft.groups.filter(x=>x!==name)});
      label.append(checkbox,document.createTextNode(name));host.appendChild(label);
    }
  }
  function saveAs(slot,name){
    const sky=activeSky();if(!sky||!hasPlacements(sky))return{ok:false,message:'There is no sky to save.'};
    const defaultName=suggested(sky),chosen=String(name||'').trim()||defaultName;
    if(!chosen)return{ok:false,message:'No default sky name is available.'};
    const result=records()?.saveSky({sky,slot,name:chosen,defaultName,updateId:editingRecordId||undefined,owners:draft.owner,associates:draft.associate,groups:draft.groups,skyType:overlay.querySelector('[data-save-sky-type]')?.value||''});
    if(result?.duplicate)return{ok:false,duplicate:result.duplicate,message:'An identical sky already exists.'};
    if(!result?.ok)return result||{ok:false,message:'Sky Library is unavailable.'};
    window.RelphiSkyWorkingStorage?.releaseRecovery?.(sky);
    if(slot){
      const active=clone(result.record);delete active.savedAt;delete active.updatedAt;
      if(!writeJson(SLOT_KEYS[slot],active))return{ok:false,message:'Saved to Library, but the active slot could not be updated.'};
      try{window.dispatchEvent(new StorageEvent('storage',{key:SLOT_KEYS[slot],newValue:window.RelphiSkyWorkingStorage.getItem(SLOT_KEYS[slot]),storageArea:localStorage}))}catch(_){}
      announceName(slot,chosen,result.record.id);
    }
    if(!String(name||'').trim())window.dispatchEvent(new CustomEvent('relphi:sky-default-name-restored',{detail:{name:chosen}}));
    return{ok:true,message:'Sky saved.'};
  }
  function renderMerge(conflict){
    mergePending=conflict;
    const targetOwners=new Set(records().links(conflict,'owner')),targetAssociates=new Set(records().links(conflict,'associate')),targetGroups=new Set(records().groupList(conflict));
    const allPeople=records().entities();
    const extras=[];
    for(const role of ['owner','associate']){
      for(const item of draft[role]){
        const already=item.id&&(role==='owner'?targetOwners:targetAssociates).has(item.id);
        if(!already)extras.push({role,...item});
      }
    }
    for(const name of draft.groups){if(!targetGroups.has(name))extras.push({role:'group',name})}
    const dialog=overlay.querySelector('.sky-save-name-dialog');
    let review=dialog.querySelector('[data-save-merge-review]');if(review)review.remove();
    review=document.createElement('section');review.dataset.saveMergeReview='true';review.className='sky-save-merge-review';
    const title=document.createElement('h3');title.textContent='Identical Sky Found';review.appendChild(title);
    const description=document.createElement('p');description.textContent='Keep “'+conflict.name+'”. Select any Owner, Associate, or Group assignments to transfer. The existing sky keeps its name.';review.appendChild(description);
    for(const item of extras){
      const line=document.createElement('label');line.className='sky-save-merge-option';
      const check=document.createElement('input');check.type='checkbox';check.checked=true;check.dataset.mergeRole=item.role;check.__mergeItem=item;
      line.append(check,document.createTextNode((item.role==='group'?'Group':item.role==='owner'?'Owner':'Associate')+': '+(item.name||allPeople.find(x=>x.id===item.id)?.name||item.id)));
      review.appendChild(line);
    }
    if(!extras.length){const p=document.createElement('p');p.textContent='No additional assignments are needed.';review.appendChild(p)}
    const actions=document.createElement('div');actions.className='sky-save-name-actions';
    const back=document.createElement('button');back.type='button';back.textContent='Back';back.addEventListener('click',()=>{review.remove();if(correctingSavedSky){closeDialog();return}dialog.querySelector('[data-save-main-fields]').hidden=false;mergePending=null});
    const confirm=document.createElement('button');confirm.type='button';confirm.textContent='Merge Skies';
    confirm.addEventListener('click',()=>{
      const entries=[...review.querySelectorAll('[data-merge-role]:checked')].map(x=>x.__mergeItem);
      const merged=records().mergeSky({targetId:records().ref(conflict),sourceId:editingRecordId||'',owners:entries.filter(x=>x.role==='owner'),associates:entries.filter(x=>x.role==='associate'),groups:entries.filter(x=>x.role==='group').map(x=>x.name)});
      if(!merged.ok){status.textContent=merged.message||'Merge could not be completed.';return}
      if(activeSlot||recoveryId)window.RelphiSkyWorkingStorage?.releaseRecovery?.(activeSky());
      if(activeSlot){const active=clone(merged.record);delete active.savedAt;delete active.updatedAt;writeJson(SLOT_KEYS[activeSlot],active);
        window.dispatchEvent(new CustomEvent('relphi:sky-name-updated',{detail:{slot:activeSlot,name:active.name,source:'merge'}}));
        try{window.dispatchEvent(new StorageEvent('storage',{key:SLOT_KEYS[activeSlot],storageArea:localStorage}))}catch(_){}
      }
      const corrected=correctingSavedSky&&activeSlot?activeSlot:null;
      closeDialog();
      if(corrected)window.RelphiSkyWhereWhen?.finishExternalCommit?.(corrected,{source:'where-when-merge'});
    });
    actions.append(back,confirm);review.append(actions);
    dialog.querySelector('[data-save-main-fields]').hidden=true;dialog.append(review);
  }

  function installStyles(){
    if(document.getElementById('skySavedSkyNameDialogStyles'))return;
    const style=document.createElement('style');
    style.id='skySavedSkyNameDialogStyles';
    style.textContent=`
      .sky-save-name-overlay{position:fixed;inset:0;z-index:30000;display:grid;place-items:center;padding:16px;box-sizing:border-box;background:rgba(28,24,21,.35);overscroll-behavior:contain;overflow:auto}
      .sky-save-name-overlay[hidden],.sky-save-name-dialog [hidden]{display:none}
      .sky-save-name-dialog{width:min(480px,100%);max-height:calc(100dvh - 32px);overflow:auto;box-sizing:border-box;padding:0;border:1px solid #d9cfc3;border-radius:16px;background:#fffdf8;box-shadow:0 16px 48px rgba(31,27,24,.24);color:#211d19;text-align:left;font:500 .84rem/1.4 system-ui,sans-serif}
      .sky-save-name-header{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid #e7dfd5;background:#f8f4ed}
      .sky-save-name-emblem{display:grid;place-items:center;flex:none;width:36px;height:36px;border:1px solid #d7c5ac;border-radius:50%;color:#946419;background:#fff8e8}
      .sky-save-name-emblem svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
      .sky-save-name-dialog h2{margin:0;text-align:left;color:#211d19;font:800 1.1rem/1.2 system-ui,sans-serif}
      .sky-save-name-header p{margin:3px 0 0;text-align:left;color:#6d6257;font:500 .75rem/1.4 system-ui,sans-serif}
      .sky-save-name-dialog [data-save-main-fields]{display:grid;gap:12px;padding:16px 20px 18px}
      .sky-save-name-dialog .sky-save-field{display:grid;gap:5px;text-align:left;margin:0}
      .sky-save-name-dialog .sky-save-field>span,.sky-save-name-section>strong{font:750 .78rem/1.3 system-ui,sans-serif;text-align:left;color:#332a22}
      .sky-save-optional{font-weight:400;color:#817568}
      .sky-save-name-dialog input:not([type=checkbox]),.sky-save-name-dialog select{width:100%;min-width:0;min-height:40px;box-sizing:border-box;padding:8px 11px;border:1px solid #d8cfc3;border-radius:8px;background:#fff;color:#211d19;font:500 16px/1.25 system-ui,sans-serif;text-align:left}
      .sky-save-name-dialog input[data-save-sky-name-input]{font-weight:650;border-color:#b9aa97}
      .sky-save-name-dialog input::placeholder{color:#82796f;font-weight:400}
      .sky-save-name-dialog input:focus-visible,.sky-save-name-dialog select:focus-visible,.sky-save-name-dialog button:focus-visible{outline:2px solid #2462d0;outline-offset:2px}
      .sky-save-name-dialog input[type=checkbox]{width:15px;height:15px;margin:0;accent-color:#c9211e;flex:none}
      .sky-save-name-status{margin:0;color:#a32d28;font-size:.75rem;text-align:left}
      .sky-save-name-status:empty,.sky-save-entity-picked:empty,.sky-save-group-items:empty{display:none}
      .sky-save-name-section{display:grid;gap:5px;margin:0;text-align:left;min-width:0}
      .sky-save-entity-picked,.sky-save-group-items{display:flex;flex-wrap:wrap;gap:6px}
      .sky-save-entity-chip,.sky-save-group-item{display:inline-flex;align-items:center;gap:6px;border:1px solid #d8cfc3;background:#f6f1e9;border-radius:999px;padding:4px 9px;font-size:.75rem;text-align:left}
      .sky-save-entity-chip button{border:0;background:none;color:#5f5448;cursor:pointer;padding:0 2px;font-size:1rem}
      .sky-save-entity-options{display:grid;gap:4px;max-height:150px;overflow:auto}
      .sky-save-entity-option{text-align:left;padding:8px;border:1px solid #ded8d0;border-radius:6px;background:white;color:#29241f;cursor:pointer}
      .sky-save-new-group-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:7px}
      .sky-save-name-dialog [data-save-add-group]{padding:0 14px;border:1px solid #d8cfc3;border-radius:8px;background:#f8f4ed;color:#332a22;font:700 .78rem/1 system-ui,sans-serif;cursor:pointer}
      .sky-save-name-actions{display:flex;justify-content:flex-end;align-items:center;gap:8px;border-top:1px solid #e7dfd5;padding-top:13px;margin-top:1px}
      .sky-save-name-actions button{appearance:none;min-height:36px;padding:0 18px;border:1px solid #d5cabe;border-radius:999px;background:#fff;color:#332a22;cursor:pointer;font:750 .78rem/1 system-ui,sans-serif}
      .sky-save-name-actions button[type=submit],.sky-save-merge-review .sky-save-name-actions button:last-child{background:#c9211e;color:#fff;border-color:#c9211e}
      .sky-save-merge-review{display:grid;gap:10px;padding:16px 20px 18px;text-align:left}
      .sky-save-merge-review h3,.sky-save-merge-review p{margin:0;text-align:left}
      .sky-save-merge-option{display:flex;align-items:center;gap:8px;text-align:left}
      @media(max-width:620px){.sky-save-name-overlay{place-items:start center;padding:12px;padding-top:max(12px,env(safe-area-inset-top))}.sky-save-name-dialog{max-height:calc(100dvh - 24px)}.sky-save-name-header{padding:12px 14px}.sky-save-name-dialog [data-save-main-fields],.sky-save-merge-review{padding:12px 14px;gap:10px}}

    `;
    document.head.appendChild(style);
  }
  function ensureDialog(){
    if(overlay?.isConnected)return;
    overlay=document.createElement('div');overlay.className='sky-save-name-overlay';overlay.hidden=true;overlay.setAttribute('role','presentation');
    const dialog=document.createElement('form');dialog.className='sky-save-name-dialog';dialog.dataset.saveSkyNameDialog='true';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','skySaveNameTitle');
    dialog.innerHTML=`<header class="sky-save-name-header"><span class="sky-save-name-emblem" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4h14v16l-7-4-7 4z"/><path d="M9 9h6m-3-3v6"/></svg></span><div><h2 id="skySaveNameTitle">Save Sky</h2><p>Keep this moment in your Sky Library.</p></div></header><div data-save-main-fields><label class="sky-save-field"><span>Sky name</span><input type="text" maxlength="120" autocomplete="off" enterkeyhint="done" data-save-sky-name-input></label><label class="sky-save-field"><span>Sky Type <small class="sky-save-optional">(optional)</small></span><select data-save-sky-type><option value="">Not specified</option><option value="natal">Natal</option><option value="mortal">Mortal</option><option value="event">Event</option><option value="other">Other</option></select></label><div class="sky-save-name-section"><strong>Owners <small class="sky-save-optional">(optional)</small></strong><div class="sky-save-entity-picked" data-entity-picked="owner"></div><input type="search" data-entity-query="owner" aria-label="Find or create an Owner" placeholder="Find or create an Entity"><div class="sky-save-entity-options" data-entity-options="owner" hidden></div></div><div class="sky-save-name-section"><strong>Associates <small class="sky-save-optional">(optional)</small></strong><div class="sky-save-entity-picked" data-entity-picked="associate"></div><input type="search" data-entity-query="associate" aria-label="Find or create an Associate" placeholder="Find or create an Entity"><div class="sky-save-entity-options" data-entity-options="associate" hidden></div></div><div class="sky-save-name-section"><strong>Groups <small class="sky-save-optional">(optional)</small></strong><div class="sky-save-group-items" data-save-groups></div><div class="sky-save-new-group-row"><input type="text" data-save-new-group aria-label="New group" placeholder="New group"><button type="button" data-save-add-group>Add</button></div></div><p class="sky-save-name-status" data-save-sky-name-status aria-live="polite"></p><div class="sky-save-name-actions"><button type="button" data-save-sky-name-cancel>Cancel</button><button type="submit">Save Sky</button></div></div>`;
    overlay.appendChild(dialog);document.body.appendChild(overlay);
    input=dialog.querySelector('[data-save-sky-name-input]');status=dialog.querySelector('[data-save-sky-name-status]');
    dialog.addEventListener('submit',event=>{event.preventDefault();if(!activeSlot&&!editingRecordId&&!recoveryId)return;const result=saveAs(activeSlot,input.value);status.textContent=result.message||'';if(result.duplicate)renderMerge(result.duplicate);else if(result.ok)closeDialog()});
    dialog.querySelectorAll('[data-entity-query]').forEach(node=>node.addEventListener('input',()=>suggestEntities(node.dataset.entityQuery)));
    dialog.querySelector('[data-save-add-group]').addEventListener('click',()=>{const field=dialog.querySelector('[data-save-new-group]'),n=field.value.trim();if(n&&!draft.groups.includes(n))draft.groups.push(n);field.value='';syncGroups()});
    dialog.querySelector('[data-save-sky-name-cancel]').addEventListener('click',closeDialog);
    overlay.addEventListener('pointerdown',event=>{if(event.target===overlay)event.preventDefault()});
  }
  function draftFor(record){
    if(!record)return{owner:[],associate:[],groups:[]};
    const people=records().entities(),resolve=id=>{const person=people.find(p=>p.id===id);return person?{id:person.id,name:person.name}:null};
    return{owner:records().links(record,'owner').map(resolve).filter(Boolean),associate:records().links(record,'associate').map(resolve).filter(Boolean),groups:records().groupList(record)};
  }
  function openDialog(slot,required=false){
    if(!SLOT_KEYS[slot]||!hasPlacements(payload(slot)))return false;
    ensureDialog();if(!overlay.hidden)return false;
    const sky=payload(slot),id=String(sky?.metadata?.savedSkyId||'');
    const record=id?records()?.library()?.find(r=>records().ref(r)===id):null;
    activeSlot=slot;editingRecordId=record?records().ref(record):'';mergePending=null;correctingSavedSky=false;requiredName=required&&!record;status.textContent='';draft=draftFor(record);
    input.value=record?.name||window.RelphiSkySuggestedName?.preferred?.(sky)||suggested(sky);
    overlay.querySelector('[data-save-sky-type]').value=record?.metadata?.skyType||'';
    overlay.querySelector('[data-save-main-fields]').hidden=false;overlay.querySelector('[data-save-merge-review]')?.remove();
    overlay.querySelectorAll('[data-entity-query],[data-save-new-group]').forEach(node=>node.value='');
    overlay.querySelectorAll('[data-entity-options]').forEach(node=>{node.hidden=true;node.replaceChildren()});
    syncChosen('owner');syncChosen('associate');syncGroups();
    overlay.querySelector('[data-save-sky-name-cancel]').hidden=requiredName;
    document.body.appendChild(overlay);overlay.querySelector('form').setAttribute('aria-modal','true');overlay.hidden=false;document.documentElement.dataset.skySaveNameOpen='true';
    if(!matchMedia('(pointer:coarse)').matches)requestAnimationFrame(()=>input.focus({preventScroll:true}));
    return true;
  }
  function drainPendingNames(){
    if(window.RelphiSkyWhereWhenTransaction?.active?.()||!overlay?.hidden)return;
    while(pendingNames.length){
      const {slot,signature}=pendingNames.shift(),sky=payload(slot);
      if(!hasPlacements(sky)||sky?.metadata?.savedSkyId||records()?.identity(sky)!==signature)continue;
      const existing=records()?.duplicate(sky);
      if(existing){
        const active=clone(existing);delete active.savedAt;delete active.updatedAt;
        if(writeJson(SLOT_KEYS[slot],active)){
          window.RelphiSkyWorkingStorage?.releaseRecovery?.(sky);
          try{window.dispatchEvent(new StorageEvent('storage',{key:SLOT_KEYS[slot],newValue:window.RelphiSkyWorkingStorage.getItem(SLOT_KEYS[slot]),storageArea:localStorage}))}catch(_){}
          announceName(slot,active.name,records().ref(existing));continue;
        }
      }
      openDialog(slot,true);return;
    }
  }
  function resolveCommitted(slot){
    if(!SLOT_KEYS[slot])return;
    const sky=payload(slot),signature=records()?.identity(sky);
    if(!hasPlacements(sky)||sky?.metadata?.savedSkyId||!signature)return;
    if(activeSlot===slot&&!overlay?.hidden)return;
    if(!pendingNames.some(item=>item.slot===slot&&item.signature===signature))pendingNames.push({slot,signature});
    drainPendingNames();
  }
  function closeDialog(){
    if(!overlay)return;overlay.hidden=true;document.body.appendChild(overlay);overlay.querySelector('form').setAttribute('aria-modal','true');activeSlot=null;editingRecordId='';recoveryId='';mergePending=null;correctingSavedSky=false;requiredName=false;document.documentElement.removeAttribute('data-sky-save-name-open');
    const trigger=document.querySelector('[data-saved-sky-trigger][aria-expanded="true"]');trigger?.focus?.({preventScroll:true});
    queueMicrotask(drainPendingNames);
  }
  installStyles();ensureDialog();
  window.addEventListener('relphi:sky-where-when-committed',drainPendingNames);
  window.addEventListener('relphi:sky-where-when-edit-state-changed',drainPendingNames);
  document.addEventListener('keydown',event=>{
    if(event.key!=='Escape'||overlay.hidden)return;
    event.preventDefault();event.stopImmediatePropagation();
    if(!requiredName&&!correctingSavedSky)closeDialog();
  },true);
  function openRecovery(id){
    const sky=window.RelphiSkyWorkingStorage?.peekRecovery?.(id);if(!hasPlacements(sky))return false;
    ensureDialog();if(!overlay.hidden)return false;
    activeSlot=null;editingRecordId='';recoveryId=id;mergePending=null;correctingSavedSky=false;requiredName=false;status.textContent='';draft=draftFor(null);
    input.value=suggested(sky);overlay.querySelector('[data-save-sky-type]').value='';
    overlay.querySelector('[data-save-main-fields]').hidden=false;overlay.querySelector('[data-save-merge-review]')?.remove();
    overlay.querySelectorAll('[data-entity-query],[data-save-new-group]').forEach(node=>node.value='');
    overlay.querySelectorAll('[data-entity-options]').forEach(node=>{node.hidden=true;node.replaceChildren()});
    syncChosen('owner');syncChosen('associate');syncGroups();overlay.querySelector('[data-save-sky-name-cancel]').hidden=false;
    overlay.hidden=false;document.documentElement.dataset.skySaveNameOpen='true';
    if(!matchMedia('(pointer:coarse)').matches)requestAnimationFrame(()=>input.focus({preventScroll:true}));return true;
  }
  function openRecord(recordId){
    const record=records()?.library()?.find(x=>records().ref(x)===recordId);if(!record)return;
    ensureDialog();if(!overlay.hidden)return;editingRecordId=recordId;activeSlot=null;mergePending=null;correctingSavedSky=false;requiredName=false;status.textContent='';
    const people=records().entities(),resolve=id=>{const x=people.find(p=>p.id===id);return x?{id:x.id,name:x.name}:null};
    draft={owner:records().links(record,'owner').map(resolve).filter(Boolean),associate:records().links(record,'associate').map(resolve).filter(Boolean),groups:records().groupList(record)};
    input.value=record.name||'';overlay.querySelector('[data-save-sky-type]').value=record.metadata?.skyType||'';overlay.querySelector('[data-save-main-fields]').hidden=false;overlay.querySelector('[data-save-merge-review]')?.remove();
    syncChosen('owner');syncChosen('associate');syncGroups();overlay.querySelector('[data-save-sky-name-cancel]').hidden=false;overlay.hidden=false;
    document.documentElement.dataset.skySaveNameOpen='true';
  }
  function reviewDuplicateForEdit(slot,sourceId,target){
    const source=records()?.library()?.find(x=>records().ref(x)===sourceId);
    if(!source||!target)return false;
    ensureDialog();activeSlot=slot;editingRecordId=sourceId;correctingSavedSky=true;requiredName=false;status.textContent='';
    const people=records().entities(),resolve=id=>{const p=people.find(x=>x.id===id);return p?{id:p.id,name:p.name}:null};
    draft={owner:records().links(source,'owner').map(resolve).filter(Boolean),associate:records().links(source,'associate').map(resolve).filter(Boolean),groups:records().groupList(source)};
    input.value=source.name;overlay.hidden=false;document.documentElement.dataset.skySaveNameOpen='true';
    renderMerge(target);return true;
  }
  window.RelphiSkySaveNameDialog=Object.freeze({open:openDialog,openRecovery,resolveCommitted,openRecord,reviewDuplicateForEdit,close:closeDialog});
})();