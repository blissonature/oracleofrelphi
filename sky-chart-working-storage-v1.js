// Canonical storage boundary: working Sky Chart state is tab-scoped; the Saved Skies library remains browser-shared.
(function(){
  'use strict';
  if(window.RelphiSkyWorkingStorage)return;
  const keys=new Set(['relphiSkyChartA','relphiSkyChartB','relphiSkyChartLastModeV1','relphiSkyLiveAgeAnchorA','relphiSkyLiveAgeAnchorB','relphiTarotChart','relphiCurrentSky','relphiSkyChartV2:chart','relphiSkyChartV2:currentSky','relphiSkyChartV2:active']);
  const isWorking=key=>keys.has(String(key));
  const migration='relphiSkyTabMigrationV1';
  // Import the old single-browser workspace once; no other tab inherits live changes.
  // Keep old snapshots untouched for manual recovery if a user needs them.
  try{
    if(!sessionStorage.getItem(migration)){
      if(localStorage.getItem(migration)!=='done'){
        for(const key of keys){
          const old=localStorage.getItem(key);
          if(old!==null&&sessionStorage.getItem(key)===null)sessionStorage.setItem(key,old);
        }
        localStorage.setItem(migration,'done');
      }
      sessionStorage.setItem(migration,'done');
    }
  }catch(error){console.warn('Sky Chart workspace migration could not be completed',error)}
  const RECOVERY='relphiSkyRecoveryV1',CAPACITY=14;
  const ACTIVE_PREFIX=RECOVERY+':active:',activeKey=ACTIVE_PREFIX+(window.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  const SLOT_KEYS=['relphiSkyChartA','relphiSkyChartB'];
  const clean=x=>String(x==null?'':x).trim();
  function signature(sky){
    const p=sky?.calcProfile||sky?.profile||{},lat=Number(p.latitude??sky?.latitude),lon=Number(p.longitude??sky?.longitude),date=clean(p.dateTime||sky?.dateTime);
    return date&&Number.isFinite(lat)&&Number.isFinite(lon)?JSON.stringify([date,lat.toFixed(5),lon.toFixed(5),clean(p.timeZone||sky?.timeZone),!!p.timeUnknown]):'';
  }
  function isUnsavedSky(sky){
    if(!sky||sky?.metadata?.savedSkyId||!signature(sky))return false;
    const placements=sky.placements||sky.positions||sky.points||sky.bodies;
    return !!placements&&typeof placements==='object'&&Object.keys(placements).length>0;
  }
  // One persisted collection. Old recent/eviction arrays are imported intact;
  // eviction eligibility is calculated from rank and active use, not membership
  // in a second persisted collection.
  function readEntries(){
    const parsed=JSON.parse(localStorage.getItem(RECOVERY)||'{}');
    const source=Array.isArray(parsed.entries)?parsed.entries:[...(Array.isArray(parsed.recent)?parsed.recent:[]),...(Array.isArray(parsed.eviction)?parsed.eviction:[])];
    const bySignature=new Map();
    for(const entry of source){
      if(!entry||!entry.sky)continue;
      const key=entry.signature||signature(entry.sky)||entry.id;
      const previous=bySignature.get(key);
      if(!previous||String(entry.lastUsedAt||'')>String(previous.lastUsedAt||''))bySignature.set(key,{...entry,signature:key});
    }
    return [...bySignature.values()].sort((a,b)=>String(b.lastUsedAt||'').localeCompare(String(a.lastUsedAt||'')));
  }
  function localActive(){
    const result=new Set();
    for(const key of SLOT_KEYS){try{const sky=JSON.parse(sessionStorage.getItem(key)||'null');if(isUnsavedSky(sky))result.add(signature(sky))}catch(_){}}
    return result;
  }
  function activeSignatures(){
    const result=localActive();
    // Every open workspace publishes only its active unsaved signatures. A
    // stale registration errs on the side of preservation; no timeout/purge.
    try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(ACTIVE_PREFIX)||key===activeKey)continue;for(const value of JSON.parse(localStorage.getItem(key)||'[]'))result.add(value)}}catch(_){}
    return result;
  }
  function publishActive(){
    try{const next=JSON.stringify([...localActive()].sort());if(next==='[]')localStorage.removeItem(activeKey);else if(localStorage.getItem(activeKey)!==next)localStorage.setItem(activeKey,next)}catch(_){}
  }
  function recovery(){
    let entries=[];try{entries=readEntries()}catch(error){console.warn('Sky Recovery could not be read',error)}
    const active=activeSignatures(),protectedEntries=entries.filter(e=>active.has(e.signature)),room=Math.max(0,CAPACITY-protectedEntries.length);
    const retained=new Set([...protectedEntries,...entries.filter(e=>!active.has(e.signature)).slice(0,room)].map(e=>e.signature));
    return {capacity:CAPACITY,entries:entries.map(e=>({...e,loaded:active.has(e.signature),pendingEviction:!retained.has(e.signature)}))};
  }
  function saveRecovery(entries){
    try{localStorage.setItem(RECOVERY,JSON.stringify({version:2,entries}));window.dispatchEvent(new CustomEvent('relphi:sky-recovery-changed'));return true}
    catch(error){console.warn('Sky Recovery could not retain a working sky',error);window.dispatchEvent(new CustomEvent('relphi:sky-recovery-error',{detail:{message:'Browser storage is full; save this sky permanently.'}}));return false}
  }
  function remember(value){
    let sky;try{sky=typeof value==='string'?JSON.parse(value):value}catch(_){return}
    if(!isUnsavedSky(sky)||window.RelphiSkyLibraryRecords?.duplicate?.(sky))return;
    try{
      const key=signature(sky),entries=readEntries(),existing=entries.find(x=>x.signature===key);
      const next={id:existing?.id||'recover-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),signature:key,sky,lastUsedAt:new Date().toISOString(),firstSeenAt:existing?.firstSeenAt||new Date().toISOString()};
      saveRecovery([next,...entries.filter(x=>x.signature!==key)]);
    }catch(error){console.warn('Sky Recovery was not changed',error)}
  }
  function peekRecovery(id){
    try{const entry=readEntries().find(x=>x.id===id);return entry?JSON.parse(JSON.stringify(entry.sky)):null}catch(_){return null}
  }
  function loadRecovery(id){const sky=peekRecovery(id);if(sky)remember(sky);return sky}
  function releaseRecovery(sky){
    const key=signature(sky);if(!key)return;
    try{const entries=readEntries(),next=entries.filter(x=>x.signature!==key);if(next.length!==entries.length)saveRecovery(next)}catch(error){console.warn('Sky Recovery was not changed',error)}
  }
  // Convert the old shape once, without deleting any distinct sky snapshots.
  try{const raw=localStorage.getItem(RECOVERY);if(raw&&!Array.isArray(JSON.parse(raw).entries))saveRecovery(readEntries())}catch(_){}
  publishActive();
  window.addEventListener('pageshow',()=>{publishActive();window.dispatchEvent(new CustomEvent('relphi:sky-recovery-changed'))});
  window.addEventListener('pagehide',()=>{try{localStorage.removeItem(activeKey)}catch(_){}});
  window.addEventListener('storage',event=>{if(!event.key||event.key===RECOVERY||event.key.startsWith(ACTIVE_PREFIX))window.dispatchEvent(new CustomEvent('relphi:sky-recovery-changed'))});
  const area=key=>isWorking(key)?sessionStorage:localStorage;
  window.RelphiSkyWorkingStorage=Object.freeze({
    getItem(key){return area(key).getItem(key)},
    setItem(key,value){
      const skyKey=key==='relphiSkyChartA'||key==='relphiSkyChartB';
      if(skyKey&&window.RelphiSkyExtraPoints){
        let sky;try{sky=JSON.parse(value)}catch(_){}
        if(sky&&typeof sky==='object'){window.RelphiSkyExtraPoints.enrich(sky);value=JSON.stringify(sky)}
      }
      area(key).setItem(key,value);if(skyKey){publishActive();remember(value);window.dispatchEvent(new CustomEvent('relphi:sky-recovery-changed'))}
    },
    removeItem(key){area(key).removeItem(key);if(SLOT_KEYS.includes(key)){publishActive();window.dispatchEvent(new CustomEvent('relphi:sky-recovery-changed'))}},
    recovery,peekRecovery,loadRecovery,releaseRecovery,remember
  });
})();
