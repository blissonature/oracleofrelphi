// Sky Chart coordinate precision contract.
// A finite longitude is the coordinate authority for geometry and presentation.
// Stored sign/degree/minute fields are fallback input only when longitude is absent.
// Corrections are event-driven: never watch the entire document for mutations.
(function () {
  'use strict';
  if (!/(^|\/)sky-chart\.html$/.test(location.pathname)) return;
  if (window.__relphiSkyCoordinatePrecisionV6) return;
  window.__relphiSkyCoordinatePrecisionV1 = true;
  window.__relphiSkyCoordinatePrecisionV2 = true;
  window.__relphiSkyCoordinatePrecisionV3 = true;
  window.__relphiSkyCoordinatePrecisionV4 = true;
  window.__relphiSkyCoordinatePrecisionV5 = true;
  window.__relphiSkyCoordinatePrecisionV6 = true;

  const KEYS = { A:'relphiSkyChartA', B:'relphiSkyChartB' };
  const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];
  const ALIASES = new Map([
    ['ascendant','asc'],['asc.','asc'],['asc','asc'],['rising','asc'],
    ['descendant','dsc'],['desc.','dsc'],['dsc','dsc'],
    ['midheaven','mc'],['mc','mc'],['imum coeli','ic'],['ic','ic'],
    ['north node','north-node'],['true node','north-node'],['mean node','north-node'],
    ['south node','south-node'],['part of fortune','part-of-fortune'],['fortune','part-of-fortune'],
    ['vertex','vertex'],['vx','vertex'],['lilith','lilith'],['black moon lilith','lilith'],['chiron','chiron']
  ]);

  function read(key) {
    try { return JSON.parse(window.RelphiSkyWorkingStorage.getItem(key) || 'null'); }
    catch (_) { return null; }
  }

  function source(payload) {
    if (!payload || typeof payload !== 'object') return [];
    const value = [payload.placements,payload.positions,payload.points,payload.bodies]
      .find(candidate => candidate && typeof candidate === 'object') || payload;
    return Array.isArray(value)
      ? value.map((item,index) => [String(item?.name || item?.id || index),item])
      : Object.entries(value);
  }

  function key(value) {
    const raw = String(value || '').trim().toLowerCase().replace(/\s+/g,' ');
    return ALIASES.get(raw) || raw.replace(/[.]/g,'').replace(/\s+/g,'-');
  }

  const norm = value => {const n=Number(value)%360;return n<0?n+360:n===0?0:n;};

  function longitude(item) {
    if (!item) return NaN;
    if (item.longitude != null && item.longitude !== '' && Number.isFinite(Number(item.longitude))) return norm(item.longitude);
    const sign = SIGNS.findIndex(name => name.toLowerCase() === String(item.sign || item.zodiac || '').trim().toLowerCase());
    const degree = Number(item.degree ?? item.degrees ?? 0);
    const minute = Number(item.minute ?? item.minutes ?? 0);
    const second = Number(item.second ?? item.seconds ?? 0);
    if (sign < 0 || !Number.isFinite(degree) || !Number.isFinite(minute)) return NaN;
    return norm(sign * 30 + degree + minute / 60 + (Number.isFinite(second) ? second : 0) / 3600);
  }

  // Round at arcsecond precision, preserving the actual zodiac sign and degree
  // at boundaries. Geometry and aspect arithmetic never use these display fields.
  function format(value) {
    value=norm(value);
    if(!Number.isFinite(value))return null;
    const signIndex=Math.floor(value/30), within=value-signIndex*30;
    const degree=Math.floor(within);
    const secondsInDegree=Math.min(3599,Math.round((within-degree)*3600));
    const minute=Math.floor(secondsInDegree/60),second=secondsInDegree%60;
    const text=`${degree}°${String(minute).padStart(2,'0')}′${String(second).padStart(2,'0')}″`;
    return {signIndex,degree,minute,second,text,sign:SIGNS[signIndex],full:text+' '+SIGNS[signIndex]};
  }
  function timePrecision(payload){
    const p=payload?.calcProfile||payload?.profile||payload||{},m=payload?.metadata||{};
    if(p.timeUnknown===true||p.timePrecision==='unknown')return 'unknown';
    if(['minute','second'].includes(p.timePrecision))return p.timePrecision;
    if((m.capturedNowAt||m.liveNowAt||p.liveNowAt)&&Number.isFinite(Date.parse(p.instant||m.capturedNowAt||m.liveNowAt||p.liveNowAt)))return 'second';
    const raw=String(p.dateTime||payload?.dateTime||'');
    if(/T\d\d:\d\d:\d\d/.test(raw))return 'second';
    if(/T\d\d:\d\d/.test(raw))return 'minute';
    return 'unknown';
  }
  function timeNote(payload){
    const precision=timePrecision(payload);
    return precision==='minute'?'Seconds unspecified. Calculated using zero seconds; arcseconds are calculated values, not evidence of exact observation time.':precision==='unknown'?'Time precision unavailable; displayed coordinates do not establish observation-time accuracy.':'Time recorded to the second; calculated arcseconds do not guarantee observational accuracy.';
  }
  window.RelphiSkyCoordinatePrecision=Object.freeze({format,longitude,timePrecision,timeNote});
  function exactCoordinate(item){return format(longitude(item));}

  // Presentation is deliberately read-only. Longitude is authoritative, but this
  // layer never rewrites persisted Sky records while the chart is rendering.
  function identityFor(sourceKey,item) {
    const registry = window.RelphiGlyphRegistry;
    for (const candidate of [item?.glyphId,item?.id,item?.name,item?.label,item?.body,item?.planet,item?.point,sourceKey]) {
      if (candidate == null) continue;
      const raw = String(candidate).trim();
      const normalized = key(raw);
      const entry = registry?.resolve?.(normalized) || registry?.get?.(normalized) || registry?.resolve?.(raw) || registry?.get?.(raw);
      if (entry?.id) return entry.id;
      if (normalized) return normalized;
    }
    return '';
  }

  function mapsFor(slot) {
    const byName = new Map();
    const byIdentity = new Map();
    const payload = read(KEYS[slot]);
    source(payload).forEach(([sourceKey,item]) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return;
      const coordinate = exactCoordinate(item);
      if (!coordinate) return;
      [sourceKey,item.name,item.label,item.body,item.planet,item.point,item.id]
        .filter(Boolean)
        .forEach(name => byName.set(key(name),coordinate));
      const identity = identityFor(sourceKey,item);
      if (identity) byIdentity.set(identity,coordinate);
    });
    return { byName, byIdentity };
  }

  function correctLedger(slot,maps) {
    const panel = document.getElementById(slot === 'A' ? 'skyFoundationA' : 'skyFoundationB');
    if (!panel || !maps.byName.size) return;
    panel.querySelectorAll('.sky-foundation-row').forEach(row => {
      const name = row.querySelector('.sky-foundation-row-name')?.textContent;
      const coordinate = maps.byName.get(key(name));
      const target = row.querySelector('.sky-foundation-coordinate');
      if (coordinate && target && target.textContent !== coordinate.full) target.textContent = coordinate.full;
    });
  }

  function relationshipCopy(row,side) {
    const group = row.querySelector(`.sky-foundation-relationship-placement--${side}`);
    if (group) return group.querySelector('.sky-foundation-relationship-copy small');
    const copies = Array.from(row.children).filter(node => node.classList?.contains('sky-foundation-relationship-copy'));
    return (side === 'left' ? copies[0] : copies[copies.length - 1])?.querySelector('small') || null;
  }

  function rowSky(row,side) {
    const explicit = String(row?.dataset?.[side === 'left' ? 'leftSky' : 'rightSky'] || '').toUpperCase();
    if (explicit === 'A' || explicit === 'B') return explicit;
    const mode = String(row?.dataset?.relationshipMode || '').toUpperCase();
    if (mode === 'A-A') return 'A';
    if (mode === 'B-B') return 'B';
    return side === 'left' ? 'A' : 'B';
  }

  function mapsForRowSide(row,side,mapsA,mapsB) {
    return rowSky(row,side) === 'B' ? mapsB : mapsA;
  }

  function preserveHouseCoordinate(small,coordinate,house,field) {
    if (!small) return;
    const n = Number(house);
    const api = window.RelphiHouseMedallion;
    if (Number.isFinite(n) && n >= 1 && n <= 12 && api?.decorateCoordinate) {
      api.decorateCoordinate(small,coordinate,n,field,false);
      return;
    }
    small.dataset.relationshipCoordinate = coordinate;
    if (small.textContent !== coordinate) small.textContent = coordinate;
  }

  function correctRelationships(mapsA,mapsB) {
    document.querySelectorAll('#skyFoundationRelationshipList .sky-foundation-relationship-row:not([data-learn-relationship="true"])').forEach(row => {
      const leftMaps = mapsForRowSide(row,'left',mapsA,mapsB);
      const rightMaps = mapsForRowSide(row,'right',mapsA,mapsB);
      const left = leftMaps.byIdentity.get(row.dataset.leftPlacement || '');
      const right = rightMaps.byIdentity.get(row.dataset.rightPlacement || '');
      if (left) {
        row.dataset.leftSign = String(left.signIndex);
        preserveHouseCoordinate(relationshipCopy(row,'left'),left.text,row.dataset.leftHouse,'left-house');
      }
      if (right) {
        row.dataset.rightSign = String(right.signIndex);
        preserveHouseCoordinate(relationshipCopy(row,'right'),right.text,row.dataset.rightHouse,'right-house');
      }
    });
  }

  function replaceCoordinateText(root, maps) {
    if (!root || !maps.byName.size) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      let text = node.nodeValue || '';
      maps.byName.forEach((coordinate,name) => {
        const visibleName = name.replace(/[-]/g,' ');
        if (!text.toLowerCase().includes(visibleName)) return;
        text = text.replace(/\b\d{1,2}°\d{2}[′'](?:\d{2}[″"])?\s+(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b/g, coordinate.full);
      });
      if (text !== node.nodeValue) node.nodeValue = text;
    });
  }

  function correctSelectedRelationship(mapsA,mapsB) {
    const selected = document.getElementById('skySelectedRelationship');
    if (!selected) return;
    replaceCoordinateText(selected.querySelector('[data-selected-card="A"]'),mapsA);
    replaceCoordinateText(selected.querySelector('[data-selected-card="B"]'),mapsB);
    const facts = selected.querySelectorAll('.sky-selected-facts span');
    replaceCoordinateText(facts[0],mapsA);
    replaceCoordinateText(facts[1],mapsB);
    selected.querySelectorAll('[data-progressive-sky="A"],[data-sky="A"]').forEach(node => replaceCoordinateText(node,mapsA));
    selected.querySelectorAll('[data-progressive-sky="B"],[data-sky="B"]').forEach(node => replaceCoordinateText(node,mapsB));
  }

  function apply() {
    const mapsA = mapsFor('A');
    const mapsB = mapsFor('B');
    correctLedger('A',mapsA);
    correctLedger('B',mapsB);
    correctRelationships(mapsA,mapsB);
    correctSelectedRelationship(mapsA,mapsB);
    document.documentElement.dataset.skyCoordinatePrecision = 'longitude-authoritative-by-row-sky';
  }

  function whereWhenEditing() {
    return document.documentElement.dataset.skyWhereWhenEditing === 'true';
  }

  let queued = false;
  function schedule() {
    if (queued || whereWhenEditing()) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      apply();
    });
  }

  function start() {
    ['relphi:sky-foundation-ready','relphi:sky-foundation-interactions-ready','relphi:selected-relationship-rendered','relphi:sky-progressive-symbols-ready']
      .forEach(name => window.addEventListener(name,schedule));
    window.addEventListener('storage',event => {
      if (!event.key || event.key === KEYS.A || event.key === KEYS.B) schedule();
    });
    schedule();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();