// Relationships clipboard serializer: copy the semantic relationship list, never raw SVG/DOM text.
// Filter context is emitted once per copied block; relationships are grouped by sky scope.
(function(){
  'use strict';
  if(!/(^|\/)sky-chart\.html$/.test(location.pathname))return;
  if(window.__relphiSkyRelationshipCopyV4)return;
  window.__relphiSkyRelationshipCopyV1=true;
  window.__relphiSkyRelationshipCopyV2=true;
  window.__relphiSkyRelationshipCopyV3=true;
  window.__relphiSkyRelationshipCopyV4=true;

  const PLACEMENT_SYMBOLS=Object.freeze({
    sun:'☉',moon:'☽',mercury:'☿',venus:'♀',mars:'♂',jupiter:'♃',saturn:'♄',uranus:'♅',neptune:'♆',pluto:'♇',
    chiron:'⚷','north-node':'☊','south-node':'☋',lilith:'⚸','part-of-fortune':'⊗',vertex:'Vx',asc:'Asc',dsc:'Dsc',mc:'MC',ic:'IC'
  });
  const SIGN_SYMBOLS=Object.freeze(['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓']);
  const ASPECT_SYMBOLS=Object.freeze({
    conjunction:'☌',opposition:'☍',trine:'△',square:'□',sextile:'✶','semi-sextile':'⚺',quincunx:'⚻',octile:'∠','tri-octile':'⚼',quintile:'Q','bi-quintile':'BQ'
  });
  const ALL_HOUSES=Object.freeze(Array.from({length:12},(_,index)=>String(index+1)));
  const GROUPS=Object.freeze([
    Object.freeze({mode:'A-A',title:'Sky A — Intrasky'}),
    Object.freeze({mode:'B-B',title:'Sky B — Intrasky'}),
    Object.freeze({mode:'A-B',title:'Sky A ↔ Sky B — Intersky'})
  ]);
  const LONG_PRESS_MS=430;
  const LONG_PRESS_MOVE_PX=12;
  let feedbackTimer=0;
  let longPress=null;
  let suppressClickUntil=0;
  let suppressClickRow=null;
  let selectedIsolation=null;
  let houseSelections={A:[...ALL_HOUSES],B:[...ALL_HOUSES]};
  // Export safety: unknown-time skies must never supply house data, even if
  // legacy rows still retain house medallions or stale house numbers.
  function includeExportHouse(slot){
    if(slot!=='A'&&slot!=='B')return false;
    let sky=null;try{sky=JSON.parse(window.RelphiSkyWorkingStorage.getItem('relphiSkyChart'+slot)||'null')}catch(_){}
    if(!sky)return false;
    const p=sky.calcProfile||{};
    return p.timeUnknown!==true&&sky.timeUnknown!==true&&String(p.houseSystem||sky.houseSystem||'').toLowerCase()!=='none';
  }
  window.RelphiRelationshipExportHouses=Object.freeze({include:includeExportHouse});

  function installStyles(){
    if(document.getElementById('skyRelationshipCopyStylesV4'))return;
    document.querySelectorAll('[id^="skyRelationshipCopyStylesV"]').forEach(node=>node.remove());
    const style=document.createElement('style');
    style.id='skyRelationshipCopyStylesV4';
    style.textContent=`
      .sky-relationship-copy-button{margin-left:auto;padding:.38rem .68rem;border:1px solid rgba(31,27,24,.18);border-radius:999px;background:#fff;color:#332e2a;font:800 .68rem/1 system-ui,sans-serif;cursor:pointer;white-space:nowrap}
      .sky-relationship-heading-actions .sky-relationship-copy-button{margin-left:0}
      .sky-relationship-copy-button:hover,.sky-relationship-copy-button:focus-visible{border-color:#6b625a;outline:0;background:#fffdfa}
      .sky-foundation-relationship-row{-webkit-touch-callout:none;touch-action:pan-y}
      .sky-foundation-relationship-row svg,.sky-foundation-relationship-glyph,.sky-foundation-relationship-sign{-webkit-user-select:none;user-select:none}
      .sky-foundation-relationship-copy,.sky-foundation-relationship-orb{-webkit-user-select:text;user-select:text}
    `;
    document.head.appendChild(style);
  }

  function ensureButton(){
    installStyles();
    const heading=document.querySelector('#skyFoundationRelationships .sky-foundation-relationships-heading');
    if(!heading)return null;
    const actions=heading.querySelector('.sky-relationship-heading-actions');
    let button=heading.querySelector('.sky-relationship-copy-button');
    if(button){
      if(actions&&button.parentElement!==actions)actions.insertBefore(button,actions.querySelector('#skyChartRelationshipsExport')||null);
      return button;
    }
    button=document.createElement('button');
    button.type='button';
    button.className='sky-relationship-copy-button';
    button.textContent='Copy';
    button.setAttribute('aria-label','Copy visible relationships grouped by sky scope with active filter context');
    button.title='Copy visible relationships';
    if(actions)actions.insertBefore(button,actions.querySelector('#skyChartRelationshipsExport')||null);
    else{
      const clear=heading.querySelector('#skyFoundationClearIsolation');
      heading.insertBefore(button,clear||null);
    }
    button.addEventListener('click',async event=>{
      event.preventDefault();event.stopPropagation();
      const rows=visibleRows();
      if(!rows.length)return;
      const text=serializeBlock(rows);
      if(!text)return;
      const copied=await writeClipboard(text);
      if(!copied)return;
      window.clearTimeout(feedbackTimer);
      button.textContent=`Copied ${rows.length}`;
      feedbackTimer=window.setTimeout(()=>{if(button.isConnected)button.textContent='Copy'},1400);
    });
    return button;
  }

  function visibleRows(){
    return Array.from(document.querySelectorAll('#skyFoundationRelationshipList .sky-foundation-relationship-row[data-relation-index]')).filter(row=>
      !row.hidden&&row.getAttribute('aria-hidden')!=='true'&&getComputedStyle(row).display!=='none'
    );
  }

  function coordinate(row,side){
    const group=row.querySelector(`.sky-foundation-relationship-placement--${side}`);
    const small=group?.querySelector('.sky-foundation-relationship-copy small')||(
      side==='left'
        ? row.querySelector(':scope > .sky-foundation-relationship-copy:nth-child(2) small')
        : row.querySelector(':scope > .sky-foundation-relationship-copy:nth-child(5) small')
    );
    const stored=small?.dataset?.relationshipCoordinate?.trim();
    if(stored)return stored;
    const match=String(small?.textContent||'').match(/\d{1,2}°\d{2}′(?:\d{2}″)?/);
    return match?.[0]||'';
  }

  function placementSymbol(id){return PLACEMENT_SYMBOLS[id]||window.RelphiGlyphRegistry?.get?.(id)?.fallback||id}
  function placementWithMotion(row,side,id){const sky=String(row.dataset[side+'Sky']||'').toUpperCase();return placementSymbol(id)+(sky&&id&&window.RelphiSkyRetrograde?.forPlacement?.(sky,id)?' Rx':'');}
  function endpointSlot(row,side){
    const direct=String(row.dataset[side+'Sky']||'').toUpperCase();
    if(direct==='A'||direct==='B')return direct;
    const scope=relationshipMode(row);
    return scope==='A-A'?'A':scope==='B-B'?'B':side==='left'?'A':'B';
  }
  function serializeRow(row){
    const leftId=row.dataset.leftPlacement||'',rightId=row.dataset.rightPlacement||'',aspect=row.dataset.aspect||'';
    const leftSign=SIGN_SYMBOLS[Number(row.dataset.leftSign)]||'',rightSign=SIGN_SYMBOLS[Number(row.dataset.rightSign)]||'';
    const leftCoordinate=coordinate(row,'left'),rightCoordinate=coordinate(row,'right');
    const leftHouse=Number(row.dataset.leftHouse),rightHouse=Number(row.dataset.rightHouse);
    const leftHouseToken=includeExportHouse(endpointSlot(row,'left'))&&Number.isInteger(leftHouse)&&leftHouse>=1&&leftHouse<=12?` H${leftHouse}`:'';
    const rightHouseToken=includeExportHouse(endpointSlot(row,'right'))&&Number.isInteger(rightHouse)&&rightHouse>=1&&rightHouse<=12?` H${rightHouse}`:'';
    const aspectSymbol=ASPECT_SYMBOLS[aspect]||aspect;
    if(!leftId||!rightId||!leftCoordinate||!rightCoordinate)return'';
    return `${placementWithMotion(row,'left',leftId)} in ${leftSign} ${leftCoordinate}${leftHouseToken}  ${aspectSymbol}  ${placementWithMotion(row,'right',rightId)} in ${rightSign} ${rightCoordinate}${rightHouseToken}`.replace(/\s+/g,' ').trim();
  }

  function relationshipMode(row){
    const explicit=String(row?.dataset?.relationshipMode||'').toUpperCase();
    if(explicit==='A-A'||explicit==='B-B'||explicit==='A-B'||explicit==='B-A')return explicit==='B-A'?'A-B':explicit;
    const left=String(row?.dataset?.leftSky||'A').toUpperCase(),right=String(row?.dataset?.rightSky||'B').toUpperCase();
    if(left===right&&left==='A')return'A-A';
    if(left===right&&left==='B')return'B-B';
    return'A-B';
  }
  function groupedRows(rows){
    const map=new Map(GROUPS.map(group=>[group.mode,[]]));
    rows.forEach(row=>map.get(relationshipMode(row))?.push(row));
    return GROUPS.map(group=>({group,rows:map.get(group.mode)||[]})).filter(section=>section.rows.length);
  }

  function normalizedHouses(values){
    return Array.from(new Set((Array.isArray(values)?values:[]).map(String).filter(value=>ALL_HOUSES.includes(value)))).sort((a,b)=>Number(a)-Number(b));
  }
  function housePhrase(slot,houses){
    if(!houses.length||houses.length===ALL_HOUSES.length)return'';
    const prefix=window.RelphiSkyStartupMode.compareMode()?'Sky '+slot+' · ':'';return prefix+(houses.length===1?'House '+houses[0]:'Houses '+houses.join(', '));
  }
  function copyContext(){
    if(selectedIsolation?.kind==='house'&&selectedIsolation?.mode==='selected'&&['A','B'].includes(selectedIsolation.sky)){
      return includeExportHouse(selectedIsolation.sky)?(window.RelphiSkyStartupMode.compareMode()?'Sky '+selectedIsolation.sky+' · ':'')+'House '+selectedIsolation.value:'';
    }
    const a=normalizedHouses(houseSelections.A),b=normalizedHouses(houseSelections.B);
    return [includeExportHouse('A')?housePhrase('A',a):'',includeExportHouse('B')?housePhrase('B',b):''].filter(Boolean).join(' · ');
  }
  function serializeBlock(rows){
    const sections=groupedRows(rows).map(({group,rows:sectionRows})=>{
      const lines=sectionRows.map(serializeRow).filter(Boolean);
      return lines.length?`${window.RelphiSkyStartupMode.scopeTitle(group.title)}\n${lines.join('\n')}`:'';
    }).filter(Boolean);
    if(!sections.length)return'';
    const context=copyContext(),heading=context?`Relationships — ${context}`:'Relationships';
    return `${heading}\n\n${sections.join('\n\n')}`;
  }

  async function writeClipboard(text,canWrite=()=>true){
    if(!canWrite())return false;
    try{
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true}
    }catch(_){}
    if(!canWrite())return false;
    const textarea=document.createElement('textarea');
    textarea.value=text;
    textarea.setAttribute('readonly','');
    Object.assign(textarea.style,{position:'fixed',left:'-10000px',top:'0',opacity:'0'});
    document.body.appendChild(textarea);textarea.select();
    let ok=false;try{ok=document.execCommand('copy')}catch(_){}textarea.remove();return ok;
  }

  function rowsIntersectingSelection(){
    const selection=window.getSelection?.();
    if(!selection||selection.isCollapsed||!selection.rangeCount)return[];
    const range=selection.getRangeAt(0),list=document.getElementById('skyFoundationRelationshipList');
    if(!list)return[];
    try{if(!range.intersectsNode(list))return[]}catch(_){return[]}
    return visibleRows().filter(row=>{try{return range.intersectsNode(row)}catch(_){return false}});
  }

  function relationshipRow(target){
    return target?.closest?.('#skyFoundationRelationshipList .sky-foundation-relationship-row[data-relation-index]')||null;
  }
  function clearLongPress(){
    if(!longPress)return;
    window.clearTimeout(longPress.timer);
    longPress=null;
  }
  async function commitLongPress(state,event){
    if(!state||state.copied||!state.row.isConnected||longPress!==state||document.hidden||!document.hasFocus())return false;
    if(state.copyPromise)return state.copyPromise;
    const text=serializeRow(state.row);
    if(!text)return false;
    suppressClickUntil=Date.now()+900;
    suppressClickRow=state.row;
    if(event){
      event.preventDefault();
      event.stopPropagation();
    }
    state.copyPromise=(async()=>{
      const copied=await writeClipboard(text,()=>longPress===state&&state.row.isConnected&&!document.hidden&&document.hasFocus());
      if(!copied)return false;
      state.copied=true;
      state.row.dataset.relationshipLongPressCopied='true';
      window.setTimeout(()=>{if(state.row.isConnected)delete state.row.dataset.relationshipLongPressCopied},900);
      try{window.getSelection?.()?.removeAllRanges()}catch(_){}
      return true;
    })();
    return state.copyPromise;
  }
  function beginLongPress(event){
    if(event.button!==0&&!['touch','pen'].includes(event.pointerType))return;
    if(document.hidden||!document.hasFocus())return;
    const row=relationshipRow(event.target);
    if(!row||row.hidden||row.getAttribute('aria-hidden')==='true'||getComputedStyle(row).display==='none')return;
    clearLongPress();
    const state={
      row,
      pointerId:event.pointerId,
      x:Number(event.clientX)||0,
      y:Number(event.clientY)||0,
      copied:false,
      timer:0
    };
    state.timer=window.setTimeout(()=>{
      if(longPress===state&&state.row.isConnected)void commitLongPress(state);
    },LONG_PRESS_MS);
    longPress=state;
  }
  function moveLongPress(event){
    if(!longPress||event.pointerId!==longPress.pointerId||longPress.copied)return;
    if(event.pointerType==='mouse'&&!(event.buttons&1)){clearLongPress();return}
    const dx=(Number(event.clientX)||0)-longPress.x,dy=(Number(event.clientY)||0)-longPress.y;
    if(Math.hypot(dx,dy)>LONG_PRESS_MOVE_PX)clearLongPress();
  }
  async function endLongPress(event){
    if(!longPress||event.pointerId!==longPress.pointerId)return;
    const state=longPress;
    window.clearTimeout(state.timer);
    if(!state.copied&&event.timeStamp-state.startedAt>=LONG_PRESS_MS)await commitLongPress(state,event);
    const copied=state.copied;
    if(longPress===state)longPress=null;
    if(copied){
      event.preventDefault();
      event.stopPropagation();
    }
  }
  function suppressLongPressClick(event){
    if(Date.now()>suppressClickUntil){suppressClickRow=null;return}
    const row=relationshipRow(event.target);
    if(row&&row===suppressClickRow){
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }

  document.addEventListener('pointerdown',event=>{
    beginLongPress(event);
    if(longPress)longPress.startedAt=event.timeStamp;
  },{capture:true});
  document.addEventListener('pointermove',moveLongPress,{capture:true});
  document.addEventListener('pointerup',endLongPress,{capture:true});
  document.addEventListener('pointercancel',event=>{
    if(longPress?.copied){
      window.clearTimeout(longPress.timer);
      longPress=null;
      return;
    }
    clearLongPress();
  },{capture:true});
  // A screen-capture overlay or another application may take the pointer without
  // delivering pointerup. Never let the abandoned gesture write to the clipboard.
  window.addEventListener('blur',clearLongPress);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearLongPress()});
  document.addEventListener('pointerout',event=>{
    if(longPress?.pointerId===event.pointerId&&event.relatedTarget===null)clearLongPress();
  },{capture:true});
  document.addEventListener('click',suppressLongPressClick,{capture:true});
  document.addEventListener('contextmenu',event=>{
    const row=relationshipRow(event.target);
    if(!row)return;
    if(longPress&&row===longPress.row){
      event.preventDefault();
      event.stopPropagation();
      window.clearTimeout(longPress.timer);
      void commitLongPress(longPress,event);
      return;
    }
    if(row===suppressClickRow&&Date.now()<=suppressClickUntil){
      event.preventDefault();
      event.stopPropagation();
    }
  },{capture:true});

  document.addEventListener('copy',event=>{
    const rows=rowsIntersectingSelection();
    if(!rows.length||!event.clipboardData)return;
    const text=serializeBlock(rows);
    if(!text)return;
    event.preventDefault();
    event.clipboardData.setData('text/plain',text);
  });

  window.addEventListener('relphi:sky-foundation-filter-changed',event=>{
    const state=event.detail?.state;
    selectedIsolation=state?.mode==='selected'?state:null;
    requestAnimationFrame(ensureButton);
  });
  window.addEventListener('relphi:sky-house-multiselect-changed',event=>{
    const detail=event.detail||{};
    houseSelections={A:normalizedHouses(detail.A),B:normalizedHouses(detail.B)};
    requestAnimationFrame(ensureButton);
  });

  function schedule(){requestAnimationFrame(ensureButton)}
  ['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready'].forEach(name=>window.addEventListener(name,schedule));
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
})();