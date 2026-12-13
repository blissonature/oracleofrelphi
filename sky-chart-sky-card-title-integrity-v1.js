// Persistent Sky-card title contract: every present Sky keeps the same Load/Save menu trigger.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname)||window.__relphiSkyCardTitleIntegrityV6)return;
  window.__relphiSkyCardTitleIntegrityV1=true;
  window.__relphiSkyCardTitleIntegrityV2=true;
  window.__relphiSkyCardTitleIntegrityV3=true;
  window.__relphiSkyCardTitleIntegrityV4=true;
  window.__relphiSkyCardTitleIntegrityV5=true;
  window.__relphiSkyCardTitleIntegrityV6=true;

  const KEYS={A:'relphiSkyChartA',B:'relphiSkyChartB'};
  const GENERIC=new Set(['','current sky','sky a','sky b','standalone sky','comparison','unnamed sky','untitled sky','new sky','where and when','build or load a sky','unsaved sky']);
  const STYLE_ID='skyCardStableTitleV5';
  const STEP_MS=5*60*1000;
  let queued=false,timer=0;

  function installStyle(){
    if(document.getElementById(STYLE_ID))return;
    document.querySelectorAll('[id^="skyCardStableTitleV"]').forEach(node=>node.remove());
    const style=document.createElement('style');style.id=STYLE_ID;
    style.textContent=`
      #skyFoundationA>.sky-foundation-heading>.sky-foundation-name,
      #skyFoundationB>.sky-foundation-heading>.sky-foundation-name{display:none!important}
      #skyFoundationA>.sky-foundation-heading>.sky-card-title-stable,
      #skyFoundationB>.sky-foundation-heading>.sky-card-title-stable{
        grid-column:2!important;grid-row:1!important;display:block!important;min-width:0!important;
        overflow:hidden!important;padding:0 .25rem 0 .8rem!important;margin:0!important
      }
      #skyFoundationA>.sky-foundation-heading>.sky-card-title-stable>.sky-saved-name-trigger,
      #skyFoundationB>.sky-foundation-heading>.sky-card-title-stable>.sky-saved-name-trigger{
        display:flex;width:100%;min-width:0;cursor:pointer
      }
    `;
    document.head.appendChild(style);
  }

  function read(slot){try{return JSON.parse(window.RelphiSkyWorkingStorage.getItem(KEYS[slot])||'null')}catch(_){return null}}
  function normalize(value){return String(value||'').trim().toLowerCase().replace(/\s+/g,' ')}
  function metadata(value){return value?.metadata&&typeof value.metadata==='object'?value.metadata:{}}
  function profile(value){return value?.calcProfile&&typeof value.calcProfile==='object'?value.calcProfile:{}}
  function saved(value){const m=metadata(value);return!!String(m.savedSkyId||m.savedSkyName||'').trim()}
  function hasPlacements(value){
    if(!value||typeof value!=='object')return false;
    const source=[value.placements,value.positions,value.points,value.bodies].find(candidate=>candidate&&typeof candidate==='object'&&!Array.isArray(candidate));
    return!!source&&Object.values(source).some(item=>item&&typeof item==='object'&&!Array.isArray(item)&&(Number.isFinite(Number(item.longitude))||String(item.sign||item.zodiac||'').trim()));
  }
  function liveOrigin(value){
    const m=metadata(value),p=profile(value),origin=String(m.liveNowOrigin||p.liveNowOrigin||'');
    if(['here-and-now','update-to-now','use-now'].includes(origin))return origin;
    return window.RelphiSkyLiveOriginMigration?.legacyOrigin?.(value)||'';
  }
  function liveAnchorMs(value){
    const m=metadata(value),p=profile(value);
    for(const raw of [m.liveAgeAnchorAt,m.liveNowAt,p.liveNowAt,p.instant,p.dateTime,value?.instant,value?.dateTime]){
      const ms=Date.parse(String(raw||''));if(Number.isFinite(ms))return ms;
    }
    return NaN;
  }
  function liveAgeLabel(value,now=Date.now()){
    const at=liveAnchorMs(value);if(!Number.isFinite(at))return'Now';
    const minutes=Math.floor(Math.max(0,Number(now)-at)/STEP_MS)*5;
    return minutes<5?'Now':`${minutes} mins. ago`;
  }
  function manualWhereWhen(value){
    const m=metadata(value),p=profile(value);
    return m.liveNowDisabled===true||m.liveNowDisabledReason==='custom-where-when'||String(p.source||'')==='where-when-v2';
  }
  function editingWhereWhen(slot){
    try{if(window.RelphiSkyWhereWhenTransaction?.slots?.().includes(slot))return true}catch(_){}
    const slots=String(document.documentElement.dataset.skyWhereWhenEditingSlots||'').split(',').map(value=>value.trim()).filter(Boolean);
    if(slots.includes(slot))return true;
    return!!document.querySelector(`#skyFoundation${slot} .sky-where-when-editor[data-slot="${slot}"]`);
  }
  function nearNow(value){
    const p=profile(value),raw=p.instant||p.dateTime||value?.instant||value?.dateTime;
    if(!raw)return false;const date=new Date(raw);return!Number.isNaN(date.getTime())&&Math.abs(Date.now()-date.getTime())<10*60*1000;
  }
  function resolvedSavedIdentity(slot){
    try{return window.RelphiSkySavedSkyIdentity?.identity?.(slot)||null}catch(_){return null}
  }

  // Describe a calculated working sky by the coordinates the user committed,
  // not by the label of the editor used to create it. Use its LOCAL date/time:
  // parsing it as a UTC instant would shift the title into the wrong day/zone.
  function settingsName(value){
    const p=profile(value),raw=String(p.dateTime||value?.dateTime||'').trim();
    const match=raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    let moment='';
    if(match){
      const year=Number(match[1]),month=Number(match[2]),day=Number(match[3]);
      const date=new Date(Date.UTC(year,month-1,day,12));
      if(date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day){
        moment=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(date);
        if(p.timeUnknown===true)moment+=' (time unknown)';
        else if(match[4]!=null){
          const hour=Number(match[4]),minute=Number(match[5]);
          if(hour<24&&minute<60)moment+=', '+String(hour%12||12)+':'+String(minute).padStart(2,'0')+' '+(hour>=12?'PM':'AM');
        }
      }
    }
    const place=String(p.location||value?.location||'').trim();
    return[moment,place].filter(Boolean).join(' · ');
  }
  function nameFor(slot,value){
    if(!hasPlacements(value))return slot==='A'?'Explore or compare real moments':'Build or load a sky';
    const matched=resolvedSavedIdentity(slot);
    if(matched?.saved&&matched.name)return matched.name;
    const m=metadata(value),p=profile(value),savedName=String(m.savedSkyName||'').trim();
    if(savedName)return savedName;
    if(liveOrigin(value))return liveAgeLabel(value);
    if(nearNow(value)&&!manualWhereWhen(value))return'Now';
    const named=[value?.name,value?.displayName,value?.skyName,value?.title,p.name,p.title,m.name,m.title]
      .map(item=>String(item||'').trim()).find(item=>item&&!GENERIC.has(normalize(item))&&normalize(item)!=='now');
    // A working Where/When result may have a deliberately supplied name; keep
    // that name, but never promote generic editor or empty-sky labels to identity.
    if(named)return named;
    return settingsName(value)||'Build or Load a Sky';
  }

  function heading(slot){return document.querySelector(`#skyFoundation${slot}>.sky-foundation-heading`)}
  function ensureHost(slot){
    const head=heading(slot),source=head?.querySelector(':scope > .sky-foundation-name');if(!head||!source)return null;
    let host=head.querySelector(':scope > .sky-card-title-stable');
    if(!host){host=document.createElement('span');host.className='sky-card-title-stable';head.insertBefore(host,source)}
    host.removeAttribute('data-live-header-owned');
    return host;
  }
  function ensureTrigger(slot){
    const host=ensureHost(slot);if(!host)return null;
    let button=host.querySelector(':scope > [data-saved-sky-trigger]');
    if(!button){
      host.replaceChildren();button=document.createElement('button');button.type='button';button.className='sky-saved-name-trigger';button.dataset.savedSkyTrigger=slot;
      button.addEventListener('click',()=>window.RelphiSkyCardShell?.toggleLibrary?.(slot));
      button.setAttribute('aria-controls','skyDrawerBody'+slot+'Where');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
      const label=document.createElement('span');label.className='sky-saved-name-label';const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('width','18');icon.setAttribute('height','18');icon.setAttribute('aria-hidden','true');icon.classList.add('sky-library-explore-icon');const use=document.createElementNS('http://www.w3.org/2000/svg','use');use.setAttribute('href',location.href.split('#')[0]+'#relphi-sky-single');icon.append(use);button.append(icon);
      const chevron=document.createElement('span');chevron.className='sky-saved-name-chevron';chevron.setAttribute('aria-hidden','true');button.append(label,chevron);host.appendChild(button);
    }
    return button;
  }
  function ensure(slot){
    const button=ensureTrigger(slot);if(!button)return;
    const value=read(slot),matched=resolvedSavedIdentity(slot),name=nameFor(slot,value),label=button.querySelector('.sky-saved-name-label');
    const isSaved=!editingWhereWhen(slot)&&((matched?.saved===true)||saved(value));
    if(label&&label.textContent!==name)label.textContent=name;
    button.setAttribute('aria-expanded',String(!!window.RelphiSkyCardShell?.get?.(slot)?.root.querySelector('[data-sky-drawer="where"][open]')));
    button.classList.toggle('is-saved',isSaved);const icon=button.querySelector('.sky-library-explore-icon');if(icon)icon.style.display=hasPlacements(value)?'none':'';
    button.classList.toggle('is-dirty',!!matched?.dirty);
    button.title=name;
  }
  function nextLiveDelay(){
    const now=Date.now();let soon=Infinity;
    for(const slot of ['A','B']){
      const value=read(slot),matched=resolvedSavedIdentity(slot);
      if(!value||editingWhereWhen(slot)||matched?.saved||saved(value)||manualWhereWhen(value)||!liveOrigin(value))continue;
      const at=liveAnchorMs(value);if(!Number.isFinite(at))continue;
      const elapsed=Math.max(0,now-at),next=(Math.floor(elapsed/STEP_MS)+1)*STEP_MS;
      soon=Math.min(soon,next-elapsed+40);
    }
    return Number.isFinite(soon)?Math.max(1000,Math.min(STEP_MS,soon)):0;
  }
  function plan(){clearTimeout(timer);const delay=nextLiveDelay();if(delay)timer=setTimeout(schedule,delay)}
  function run(){queued=false;installStyle();ensure('A');ensure('B');plan()}
  function schedule(){if(queued)return;queued=true;requestAnimationFrame(run)}
  function start(){
    run();
    const root=document.getElementById('skyFoundationRoot')||document.body;
    new MutationObserver(schedule).observe(root,{childList:true,subtree:true});
    window.addEventListener('storage',event=>{if(!event.key||Object.values(KEYS).includes(event.key)||event.key==='relphiSkyLibraryV1')schedule()});
    ['relphi:sky-foundation-ready','relphi:sky-name-updated','relphi:saved-sky-library-changed','relphi:saved-sky-active-changed','relphi:sky-live-origin-changed','relphi:sky-b-restored','relphi:sky-session-recovered','relphi:sky-where-when-edit-state-changed','relphi:sky-where-when-committed'].forEach(name=>window.addEventListener(name,schedule));
  }
  window.RelphiSkyCardTitle=Object.freeze({refresh:schedule,nameFor,liveAgeLabel});
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',start,{once:true}):start();
})();
